import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  GitMerge,
  History,
  Kanban,
  Layers,
  LifeBuoy,
  Link2,
  Lock,
  Mail,
  Network,
  Phone,
  Plus,
  ShieldAlert,
  Sparkles,
  Tag,
  Target,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatToman, toPersianDigits } from '../../../../core/logic/platformRules';
import { formatCrmStageDisplayName } from '../../displayFormatters';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanWidget,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog, OceanEmptyState } from '../../../../shared/ocean-ui/OceanOverlays';
import {
  OceanDataTable,
  type OceanBulkAction,
  type OceanColumn,
} from '../../../../shared/ocean-ui/OceanDataTable';
import {
  OceanRecordCard,
  OceanRowActionsMenu,
} from '../../../../shared/ocean-ui/OceanPresentationPrimitives';
import {
  matchesNormalizedQuery,
  type ActiveFilterChip,
} from '../../../../shared/ocean-ui/tableEngine';
import { Checkbox } from '../../../../components/ui/Checkbox';
import { ToggleSwitch } from '../../../../components/ui/ToggleSwitch';
import { findContactMergeConflicts, isActivityOverdue } from '../../rules';
import type {
  CRMCompany,
  CRMCompanyType,
  CRMContact,
  CRMContactType,
  CRMFieldConflictChoice,
} from '../../types';
import {
  COMPANY_RELATION_LABELS,
  LIFECYCLE_STATUS_LABELS,
  SERVICE_CASE_STATUS_META,
  type CRMAllowedContactPurpose,
  type CRMCompanyProfileExtension,
  type CRMCompanyRelationKind,
  type CRMContactLifecycleStatus,
  type CRMContactMethodKind,
  type CRMContactMethodVerification,
} from '../types';
import type { UseCrmV2Return } from '../useCrmV2';

const CONTACT_TYPE_LABELS: Record<CRMContactType, string> = {
  prospect: 'مشتری بالقوه',
  customer: 'مشتری',
  partner: 'شریک تجاری',
  supplier_contact: 'نماینده تأمین‌کننده',
  event_participant: 'شرکت‌کننده رویداد',
  competition_participant: 'شرکت‌کننده مسابقه',
  other: 'سایر',
};

const COMPANY_CLASS_LABELS: Record<CRMCompanyProfileExtension['classification'], string> = {
  strategic: 'استراتژیک (Strategic)',
  enterprise: 'سازمانی بزرگ (Enterprise)',
  mid_market: 'میان‌رده (Mid-Market)',
  smb: 'کسب‌وکار کوچک و متوسط (SMB)',
  partner: 'شریک تجاری',
  prospect: 'مشتری بالقوه',
};

const COMPANY_STATUS_LABELS: Record<CRMCompanyProfileExtension['customerStatus'], string> = {
  prospect: 'در حال مذاکره / بالقوه',
  active_customer: 'مشتری فعال',
  at_risk: 'در معرض ریزش',
  churned: 'ازدست‌رفته / متوقف',
  partner: 'شریک فعال',
};

const METHOD_KIND_LABELS: Record<CRMContactMethodKind, string> = {
  email: 'ایمیل',
  mobile: 'موبایل',
  phone: 'تلفن ثابت',
  whatsapp: 'واتساپ',
  telegram: 'تلگرام',
  linkedin: 'لینکدین',
  website: 'وب‌سایت',
  address: 'نشانی',
  other: 'سایر',
};

const METHOD_VERIFICATION_LABELS: Record<CRMContactMethodVerification, string> = {
  unverified: 'تأییدنشده',
  verified: 'تأییدشده',
  bounced: 'برگشت‌خورده',
  invalid: 'نامعتبر',
};

const METHOD_PURPOSE_LABELS: Record<CRMAllowedContactPurpose, string> = {
  general: 'ارتباط عمومی',
  sales: 'فروش و پیشنهاد',
  service: 'خدمات مشتری',
  billing: 'مالی و صورت‌حساب',
  marketing_opt_in: 'بازاریابی با رضایت صریح',
};

/* =================================================================================
 * GROUP A — CRM OVERVIEW SECTION (My Work, Today's Follow-Ups, Overdue, Alerts)
 * ================================================================================= */

export const CrmOverviewSection: React.FC<{
  v2: UseCrmV2Return;
  onNavigateSection: (section: string) => void;
}> = ({ v2, onNavigateSection }) => {
  const { crm, comprehensiveReport: rep, myWorkSummary, targetProgressList, serviceCases, today } = v2;
  const unassignedLeads = useMemo(
    () => crm.wsLeads.filter((l) => !l.assignedUserId && l.status !== 'converted' && l.status !== 'closed'),
    [crm.wsLeads]
  );
  const escalatedCases = useMemo(
    () => serviceCases.filter((c) => c.status === 'escalated'),
    [serviceCases]
  );

  return (
    <div className="space-y-5">
      {/* Top 4 Executive KPI Widgets — Calm neutral surfaces; semantic warning only for real overdue items */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <OceanWidget className="p-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[12px] text-[var(--tadbir-text-muted)] font-medium">مخاطبان و شرکت‌های فعال</p>
            <p className="text-[22px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
              {toPersianDigits(rep.totalActiveContacts)}{' '}
              <span className="text-[13px] font-medium text-[var(--tadbir-text-muted)]">
                / {toPersianDigits(rep.totalActiveCompanies)} شرکت
              </span>
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
              {toPersianDigits(crm.contactDuplicates.length)} جفت تکراری برای بررسی ادغام
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-secondary)] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </span>
        </OceanWidget>

        <OceanWidget className="p-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[12px] text-[var(--tadbir-text-muted)] font-medium">سرنخ‌ها و نرخ تبدیل</p>
            <p className="text-[22px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
              {toPersianDigits(rep.totalLeads)}{' '}
              <span className="text-[13px] font-medium text-[var(--tadbir-success-fg)]">
                ({rep.leadConversionRatePercent !== null ? `${toPersianDigits(rep.leadConversionRatePercent)}٪ تبدیل` : 'بدون تبدیل'})
              </span>
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
              صلاحیت‌سنجی موفق:{' '}
              {rep.qualificationRatePercent !== null ? `${toPersianDigits(rep.qualificationRatePercent)}٪` : '—'} ·{' '}
              {toPersianDigits(unassignedLeads.length)} بدون مسئول
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-secondary)] flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </span>
        </OceanWidget>

        <OceanWidget className="p-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[12px] text-[var(--tadbir-text-muted)] font-medium">پیش‌بینی وزنی پایپ‌لاین باز</p>
            <p className="text-[18px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
              {formatToman(rep.weightedForecastToman)}
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
              کل باز: {formatToman(rep.openPipelineValueToman)} ({toPersianDigits(rep.openOpportunitiesCount)} فرصت)
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-secondary)] flex items-center justify-center shrink-0">
            <Kanban className="w-5 h-5" />
          </span>
        </OceanWidget>

        <OceanWidget className="p-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[12px] text-[var(--tadbir-text-muted)] font-medium">پیگیری معوق و پرونده‌های خدمات</p>
            <p className="text-[22px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
              {toPersianDigits(myWorkSummary.overdueActivities.length)}{' '}
              <span
                className={`text-[13px] font-medium ${
                  myWorkSummary.overdueActivities.length > 0
                    ? 'text-[var(--tadbir-warning-fg)]'
                    : 'text-[var(--tadbir-text-muted)]'
                }`}
              >
                معوق
              </span>{' '}
              <span className="text-[13px] font-medium text-[var(--tadbir-text-muted)]">
                / {toPersianDigits(rep.serviceCaseSummary.openCount)} پرونده باز
              </span>
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
              نرخ برد معاملات: {rep.winRatePercent !== null ? `${toPersianDigits(rep.winRatePercent)}٪` : 'نامشخص'}
            </p>
          </div>
          <span
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              myWorkSummary.overdueActivities.length > 0
                ? 'bg-[var(--tadbir-warning-bg)] border-[var(--tadbir-warning-border)] text-[var(--tadbir-warning-icon)]'
                : 'bg-[var(--tadbir-surface-subtle)] border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-secondary)]'
            }`}
          >
            <CalendarClock className="w-5 h-5" />
          </span>
        </OceanWidget>
      </div>

      {/* Attention-Required Alerts Strip */}
      {(crm.contactDuplicates.length > 0 ||
        myWorkSummary.overdueActivities.length > 0 ||
        escalatedCases.length > 0 ||
        unassignedLeads.length > 0) && (
        <OceanPanel className="p-4 !border-[var(--tadbir-warning-border)] !bg-[var(--tadbir-warning-bg)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--tadbir-warning-fg)]">
              <AlertTriangle className="w-4 h-4 text-[var(--tadbir-warning-icon)] shrink-0" />
              <span>موارد نیازمند توجه فوری در فضای کاری {crm.activeWorkspace.name}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {myWorkSummary.overdueActivities.length > 0 && (
                <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('activities')}>
                  {toPersianDigits(myWorkSummary.overdueActivities.length)} فعالیت معوق
                </OceanButton>
              )}
              {unassignedLeads.length > 0 && (
                <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('leads')}>
                  {toPersianDigits(unassignedLeads.length)} سرنخ بدون مسئول
                </OceanButton>
              )}
              {escalatedCases.length > 0 && (
                <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('service-cases')}>
                  {toPersianDigits(escalatedCases.length)} پرونده خدمات تشدیدشده
                </OceanButton>
              )}
              {crm.contactDuplicates.length > 0 && (
                <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('customers')}>
                  {toPersianDigits(crm.contactDuplicates.length)} تکراری احتمالی
                </OceanButton>
              )}
            </div>
          </div>
        </OceanPanel>
      )}

      {/* My Work & Today's Follow-Ups + Overdue Activities */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <OceanPanel className="xl:col-span-7 p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--tadbir-border-subtle)]">
            <div>
              <h3 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">
                کارتابل من — {v2.user.fullName}
              </h3>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                خلاصه پیگیری‌های امروز ({today})، فعالیت‌های معوق و پرونده‌های جاری شما
              </p>
            </div>
            <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('activities')}>
              همه فعالیت‌ها
            </OceanButton>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] p-3 text-center">
              <p className="text-[18px] font-bold tabular-nums text-[var(--tadbir-text-primary)]">
                {toPersianDigits(myWorkSummary.myOpenLeads.length)}
              </p>
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">سرنخ‌های باز من</p>
            </div>
            <div className="rounded-xl bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] p-3 text-center">
              <p className="text-[18px] font-bold tabular-nums text-[var(--tadbir-text-primary)]">
                {toPersianDigits(myWorkSummary.myOpenOpps.length)}
              </p>
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">فرصت‌های فعال من</p>
            </div>
            <div className="rounded-xl bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] p-3 text-center">
              <p className="text-[18px] font-bold tabular-nums text-[var(--tadbir-text-primary)]">
                {toPersianDigits(myWorkSummary.todayFollowUps.length)}
              </p>
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">پیگیری امروز</p>
            </div>
            <div className="rounded-xl bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] p-3 text-center">
              <p className="text-[18px] font-bold tabular-nums text-[var(--tadbir-text-primary)]">
                {toPersianDigits(myWorkSummary.myOpenCases.length)}
              </p>
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">پرونده خدمات من</p>
            </div>
          </div>

          {/* Overdue & Today Actionable Queue */}
          <div className="space-y-2">
            <p className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[var(--tadbir-warning-icon)]" />
              <span>فعالیت‌های معوق و پیگیری‌های فوری</span>
            </p>
            {myWorkSummary.overdueActivities.length === 0 && myWorkSummary.todayFollowUps.length === 0 ? (
              <p className="text-[12px] text-[var(--tadbir-text-muted)] rounded-xl bg-[var(--tadbir-surface-subtle)] p-3">
                فعالیت معوق یا پیگیری فوری بازی برای امروز ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2">
                {[...myWorkSummary.overdueActivities, ...myWorkSummary.todayFollowUps]
                  .filter((a, i, arr) => arr.findIndex((x) => x.id === a.id) === i)
                  .slice(0, 6)
                  .map((act) => {
                    const overdue = isActivityOverdue(act, today);
                    return (
                      <div
                        key={act.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface)] px-3 py-2.5 text-[12px]"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-[var(--tadbir-text-primary)]">{act.title}</span>
                            <OceanStatusBadge
                              tone={overdue ? 'error' : 'info'}
                              label={overdue ? 'معوق' : 'پیگیری امروز'}
                            />
                          </div>
                          <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                            سررسید: {act.scheduledAt ?? 'نامشخص'} · مسئول: {act.assignedUserName ?? 'تخصیص‌نیافته'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <OceanButton
                            size="sm"
                            variant="secondary"
                            disabled={!v2.hasPermission('manage_activities')}
                            onClick={() => crm.completeActivity(act.id, 'completed', 'تکمیل سریع از نمای کلی ارتباط با مشتریان')}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تکمیل</span>
                          </OceanButton>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </OceanPanel>

        {/* Pipeline Summary & Sales Targets */}
        <div className="xl:col-span-5 space-y-4">
          <OceanPanel className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">خلاصه پایپ‌لاین فروش</h3>
              <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('opportunities')}>
                ورود به پایپ‌لاین
              </OceanButton>
            </div>
            <div className="space-y-2">
              {rep.opportunitiesByStage.slice(0, 6).map((st) => (
                <div
                  key={st.stageId}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[var(--tadbir-surface-subtle)] px-3 py-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[var(--tadbir-text-primary)]">
                      {formatCrmStageDisplayName(st.stageName)}
                    </span>
                    <span className="mr-2 text-[11px] text-[var(--tadbir-text-muted)]">
                      ({toPersianDigits(st.count)} فرصت)
                    </span>
                  </div>
                  <div className="text-left tabular-nums">
                    <div className="font-bold text-[var(--tadbir-text-primary)]">{formatToman(st.weightedValueToman)}</div>
                    <div className="text-[10.5px] text-[var(--tadbir-text-muted)]">
                      کل: {formatToman(st.valueToman)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </OceanPanel>

          <OceanPanel className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">اهداف فروش و میزان تحقق</h3>
              <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('reports')}>
                گزارش کامل
              </OceanButton>
            </div>
            {targetProgressList.length === 0 ? (
              <p className="text-[12px] text-[var(--tadbir-text-muted)]">هدف فروشی در این فضای کاری تعریف نشده است.</p>
            ) : (
              <div className="space-y-3">
                {targetProgressList.slice(0, 4).map(({ target, actualValue, attainmentPercent }) => (
                  <div key={target.id} className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-[var(--tadbir-text-primary)]">{target.name}</span>
                      <span className="font-bold tabular-nums text-[var(--tadbir-primary-text)]">
                        {attainmentPercent !== null ? `${toPersianDigits(attainmentPercent)}٪` : '—'}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--tadbir-surface-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--tadbir-primary)] transition-all"
                        style={{ width: `${Math.min(100, attainmentPercent ?? 0)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
                      محقق‌شده:{' '}
                      {target.metric === 'won_deal_value' || target.metric === 'open_pipeline_value'
                        ? `${formatToman(actualValue)} از ${formatToman(target.targetValue)}`
                        : `${toPersianDigits(actualValue)} از ${toPersianDigits(target.targetValue)}`}{' '}
                      · دوره {target.periodLabel}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </OceanPanel>
        </div>
      </div>

      {/* Recent Interactions & Open Service Cases */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <OceanPanel className="xl:col-span-7 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">آخرین تعاملات مشتریان</h3>
            <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('activities')}>
              ثبت تعامل جدید
            </OceanButton>
          </div>
          <div className="space-y-2">
            {crm.wsInteractions.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface)] px-3 py-2 text-[12px]"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="font-medium text-[var(--tadbir-text-primary)]">{item.summary}</p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                    ثبت توسط {item.recordedByName} · تاریخ {item.occurredAt}
                  </p>
                </div>
                <OceanStatusBadge
                  tone={item.communicationMode === 'recorded_manual' ? 'success' : 'neutral'}
                  label={
                    item.communicationMode === 'recorded_manual'
                      ? 'ثبت دستی'
                      : item.communicationMode === 'planned'
                        ? 'برنامه‌ریزی‌شده'
                        : item.communicationMode === 'simulated'
                          ? 'شبیه‌سازی‌شده'
                          : 'رویداد تأییدشده'
                  }
                />
              </div>
            ))}
          </div>
        </OceanPanel>

        <OceanPanel className="xl:col-span-5 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] inline-flex items-center gap-1.5">
              <LifeBuoy className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              <span>پرونده‌های اخیر خدمات مشتری</span>
            </h3>
            <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('service-cases')}>
              مدیریت پرونده‌ها
            </OceanButton>
          </div>
          {serviceCases.length === 0 ? (
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">پرونده خدماتی در این فضای کاری ثبت نشده است.</p>
          ) : (
            <div className="space-y-2">
              {serviceCases.slice(0, 4).map((sc) => (
                <div
                  key={sc.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface)] px-3 py-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--tadbir-text-primary)] truncate">
                      {sc.caseNumber} · {sc.subject}
                    </p>
                    <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                      مسئول: {sc.assignedUserName ?? 'تخصیص‌نیافته'} · بازشده: {sc.openedAt}
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={SERVICE_CASE_STATUS_META[sc.status].tone}
                    label={SERVICE_CASE_STATUS_META[sc.status].label}
                  />
                </div>
              ))}
            </div>
          )}
        </OceanPanel>
      </div>

      {/* Notifications, Due Reminders, Expiring Contracts & Open Orders Strip */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <OceanPanel className="xl:col-span-6 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">
              اعلان‌های سیستمی و یادآورهای CRM ({toPersianDigits(v2.ext.unreadNotificationsCount)} خوانده‌نشده)
            </h3>
            <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('admin')}>
              مدیریت اتوماسیون و اعلان
            </OceanButton>
          </div>
          {v2.ext.systemNotifications.length === 0 && v2.ext.reminders.length === 0 ? (
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">اعلان یا یادآور فعالی ثبت نشده است.</p>
          ) : (
            <div className="space-y-2">
              {v2.ext.systemNotifications.slice(0, 3).map((notif) => (
                <div
                  key={notif.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface)] px-3 py-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--tadbir-text-primary)] truncate">{notif.title}</p>
                    <p className="text-[11px] text-[var(--tadbir-text-muted)] truncate">{notif.message}</p>
                  </div>
                  {!notif.read ? (
                    <OceanButton size="sm" variant="ghost" onClick={() => v2.ext.markNotificationRead(notif.id)}>
                      خواندم
                    </OceanButton>
                  ) : (
                    <OceanStatusBadge tone="neutral" label="خوانده‌شده" />
                  )}
                </div>
              ))}
              {v2.ext.reminders
                .filter((r) => r.status === 'pending')
                .slice(0, 2)
                .map((rem) => (
                  <div
                    key={rem.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)] px-3 py-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--tadbir-text-primary)] truncate">یادآور: {rem.title}</p>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">موعد: {toPersianDigits(rem.dueAt)}</p>
                    </div>
                    <OceanButton size="sm" variant="secondary" onClick={() => v2.ext.updateReminderStatus(rem.id, 'completed')}>
                      انجام شد
                    </OceanButton>
                  </div>
                ))}
            </div>
          )}
        </OceanPanel>

        <OceanPanel className="xl:col-span-6 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">
              قراردادها و سفارش‌های فروش فعال
            </h3>
            <OceanButton size="sm" variant="secondary" onClick={() => onNavigateSection('proposals')}>
              فروش، سفارش و قرارداد
            </OceanButton>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] p-3">
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">سفارش‌های فروش</p>
              <p className="text-[18px] font-bold tabular-nums text-[var(--tadbir-text-primary)]">
                {toPersianDigits(v2.ext.salesOrders.length)} سفارش
              </p>
            </div>
            <div className="rounded-xl bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] p-3">
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">قراردادهای فعال / در آستانه انقضا</p>
              <p className="text-[18px] font-bold tabular-nums text-[var(--tadbir-text-primary)]">
                {toPersianDigits(v2.ext.contracts.filter((c) => c.status === 'active' || c.status === 'expiring_soon').length)} قرارداد
              </p>
            </div>
          </div>
          {v2.ext.contracts.slice(0, 3).map((ctr) => (
            <div
              key={ctr.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface)] px-3 py-2 text-[12px]"
            >
              <div className="min-w-0">
                <p className="font-semibold text-[var(--tadbir-text-primary)] truncate">
                  {ctr.contractNumber} · {ctr.title}
                </p>
                <p className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
                  انقضا: {ctr.endDate} · {formatToman(ctr.contractValueToman)}
                </p>
              </div>
              <OceanStatusBadge
                tone={ctr.status === 'active' ? 'success' : ctr.status === 'expiring_soon' ? 'warning' : 'neutral'}
                label={ctr.status === 'active' ? 'فعال' : ctr.status === 'expiring_soon' ? 'نزدیک به انقضا' : ctr.status}
              />
            </div>
          ))}
        </OceanPanel>
      </div>
    </div>
  );
};

/* =================================================================================
 * GROUP B — CUSTOMERS, COMPANIES, RELATIONSHIPS, GROUPS & MERGE SECTION
 * ================================================================================= */

export const CrmCustomersSection: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm } = v2;
  const [subTab, setSubTab] = useState<string>('contacts');
  const [selectedContactId, setSelectedContactId] = useState<string>(crm.wsActiveContacts[0]?.id ?? '');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(crm.wsActiveCompanies[0]?.id ?? '');

  // Bulk selection & actions
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([]);
  const [bulkOwnerId, setBulkOwnerId] = useState<string>(crm.eligibleUsers[0]?.userId ?? '');
  const [bulkTagName, setBulkTagName] = useState('');

  // Filters for Contacts & Companies
  const [contactLifecycleFilter, setContactLifecycleFilter] = useState<string>('all');
  const [contactOwnerFilter, setContactOwnerFilter] = useState<string>('all');
  const [includeArchivedContacts, setIncludeArchivedContacts] = useState<boolean>(true);
  const [companyClassFilter, setCompanyClassFilter] = useState<string>('all');
  const [companyStatusFilter, setCompanyStatusFilter] = useState<string>('all');

  // Inline Create Contact Workbench (rich multi-field editor)
  const [showCreateContact, setShowCreateContact] = useState(false);
  const [ncFirst, setNcFirst] = useState('');
  const [ncLast, setNcLast] = useState('');
  const [ncEmail, setNcEmail] = useState('');
  const [ncPhone, setNcPhone] = useState('');
  const [ncJob, setNcJob] = useState('');
  const [ncType, setNcType] = useState<CRMContactType>('prospect');
  const [ncCompanyId, setNcCompanyId] = useState('');
  const [ncCampaignId, setNcCampaignId] = useState('');
  const [ncDesc, setNcDesc] = useState('');

  // Inline Create Company Workbench
  const [showCreateCompany, setShowCreateCompany] = useState(false);
  const [ncoName, setNcoName] = useState('');
  const [ncoLegal, setNcoLegal] = useState('');
  const [ncoIndustry, setNcoIndustry] = useState('');
  const [ncoWebsite, setNcoWebsite] = useState('');
  const [ncoLocation, setNcoLocation] = useState('');
  const [ncoType, setNcoType] = useState<CRMCompanyType>('prospect');

  const selectedContact = useMemo(
    () => crm.wsContacts.find((c) => c.id === selectedContactId) ?? crm.wsActiveContacts[0] ?? null,
    [crm.wsContacts, crm.wsActiveContacts, selectedContactId]
  );
  const selectedContactProfile = useMemo(
    () => (selectedContact ? v2.contactProfiles.find((p) => p.contactId === selectedContact.id) ?? null : null),
    [selectedContact, v2.contactProfiles]
  );

  // Contact 360 Edit Form state
  const [editContactMode, setEditContactMode] = useState(false);
  const [ecFirst, setEcFirst] = useState('');
  const [ecLast, setEcLast] = useState('');
  const [ecJob, setEcJob] = useState('');
  const [ecDesc, setEcDesc] = useState('');
  const [ecLifecycle, setEcLifecycle] = useState<CRMContactLifecycleStatus>('lead');
  const [ecCatIds, setEcCatIds] = useState<string[]>([]);
  const [ecPrefChannel, setEcPrefChannel] = useState<CRMContactMethodKind>('phone');
  const [ecBestTime, setEcBestTime] = useState('۰۹:۰۰ تا ۱۶:۰۰');
  const [ecDnc, setEcDnc] = useState(false);
  const [ecDne, setEcDne] = useState(false);
  const [ecOwnerLocked, setEcOwnerLocked] = useState(false);

  const openContactEditor = (c: CRMContact) => {
    const prof = v2.contactProfiles.find((p) => p.contactId === c.id);
    setEcFirst(c.firstName);
    setEcLast(c.lastName);
    setEcJob(c.jobTitle);
    setEcDesc(c.description);
    setEcLifecycle(prof?.lifecycleStatus ?? 'lead');
    setEcCatIds(prof?.categoryIds ?? []);
    setEcPrefChannel(prof?.contactPreferences.preferredChannel ?? 'phone');
    setEcBestTime(prof?.contactPreferences.bestTimeToReach ?? '۰۹:۰۰ تا ۱۶:۰۰');
    setEcDnc(prof?.contactPreferences.doNotCall ?? false);
    setEcDne(prof?.contactPreferences.doNotEmail ?? false);
    setEcOwnerLocked(prof?.ownerLocked ?? false);
    setEditContactMode(true);
  };

  // Contact Method V2 form
  const [mKind, setMKind] = useState<CRMContactMethodKind>('mobile');
  const [mVal, setMVal] = useState('');
  const [mLabel, setMLabel] = useState('موبایل کاری');
  const [mVerify, setMVerify] = useState<CRMContactMethodVerification>('unverified');
  const [mPurpose, setMPurpose] = useState<CRMAllowedContactPurpose>('sales');
  const [mPrimary, setMPrimary] = useState(false);

  // Contact-Company Relationship & Tags
  const [relCompanyId, setRelCompanyId] = useState('');
  const [relRole, setRelRole] = useState('');
  const [relPrimary, setRelPrimary] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');

  // Selected Company 360
  const selectedCompany = useMemo(
    () => crm.wsCompanies.find((c) => c.id === selectedCompanyId) ?? crm.wsActiveCompanies[0] ?? null,
    [crm.wsCompanies, crm.wsActiveCompanies, selectedCompanyId]
  );
  const selectedCompanyProfile = useMemo(
    () => (selectedCompany ? v2.companyProfiles.find((p) => p.companyId === selectedCompany.id) ?? null : null),
    [selectedCompany, v2.companyProfiles]
  );
  const [editCompanyMode, setEditCompanyMode] = useState(false);
  const [ecoName, setEcoName] = useState('');
  const [ecoIndustry, setEcoIndustry] = useState('');
  const [ecoWebsite, setEcoWebsite] = useState('');
  const [ecoLocation, setEcoLocation] = useState('');
  const [ecoClass, setEcoClass] = useState<CRMCompanyProfileExtension['classification']>('mid_market');
  const [ecoStatus, setEcoStatus] = useState<CRMCompanyProfileExtension['customerStatus']>('prospect');
  const [ecoOwnerId, setEcoOwnerId] = useState('');
  const [ecoFinPartyId, setEcoFinPartyId] = useState('');
  const [ecoOwnerLocked, setEcoOwnerLocked] = useState(false);

  const openCompanyEditor = (co: CRMCompany) => {
    const prof = v2.companyProfiles.find((p) => p.companyId === co.id);
    setEcoName(co.name);
    setEcoIndustry(co.industry ?? '');
    setEcoWebsite(co.website ?? '');
    setEcoLocation(co.location ?? '');
    setEcoClass(prof?.classification ?? 'mid_market');
    setEcoStatus(prof?.customerStatus ?? 'prospect');
    setEcoOwnerId(co.ownerUserId ?? crm.eligibleUsers[0]?.userId ?? '');
    setEcoFinPartyId(prof?.financialPartyId ?? '');
    setEcoOwnerLocked(prof?.ownerLocked ?? false);
    setEditCompanyMode(true);
  };

  // Company-Company Relationship form
  const [coRelTargetId, setCoRelTargetId] = useState('');
  const [coRelKind, setCoRelKind] = useState<CRMCompanyRelationKind>('subsidiary');
  const [coRelNotes, setCoRelNotes] = useState('');

  // Groups & Categories forms
  const [grpName, setGrpName] = useState('');
  const [grpDesc, setGrpDesc] = useState('');
  const [grpContactIds, setGrpContactIds] = useState<string[]>([]);
  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catScope, setCatScope] = useState<'contact' | 'company' | 'both'>('both');
  const [catDesc, setCatDesc] = useState('');

  // Merge Review Dialog
  const [mergePair, setMergePair] = useState<{ primaryId: string; duplicateId: string } | null>(null);
  const [mergeChoices, setMergeChoices] = useState<Record<string, 'surviving' | 'merged'>>({});

  const mergeData = useMemo(() => {
    if (!mergePair) return null;
    const surviving = crm.wsContacts.find((c) => c.id === mergePair.primaryId);
    const merged = crm.wsContacts.find((c) => c.id === mergePair.duplicateId);
    if (!surviving || !merged) return null;
    return { surviving, merged, conflicts: findContactMergeConflicts(surviving, merged) };
  }, [mergePair, crm.wsContacts]);

  const contactTimeline = useMemo(
    () => (selectedContact ? v2.buildUnifiedTimeline({ contactId: selectedContact.id }) : []),
    [selectedContact, v2]
  );

  const companyTimeline = useMemo(
    () => (selectedCompany ? v2.buildUnifiedTimeline({ companyId: selectedCompany.id }) : []),
    [selectedCompany, v2]
  );

  const filteredContactRows = useMemo(() => {
    return crm.wsContacts.filter((c) => {
      if (c.status === 'merged') return false;
      if (!includeArchivedContacts && c.status === 'archived') return false;
      if (contactLifecycleFilter !== 'all') {
        const prof = v2.contactProfiles.find((p) => p.contactId === c.id);
        if ((prof?.lifecycleStatus ?? 'lead') !== contactLifecycleFilter) return false;
      }
      if (contactOwnerFilter !== 'all' && (c.ownerUserId ?? '') !== contactOwnerFilter) {
        return false;
      }
      return true;
    });
  }, [
    crm.wsContacts,
    includeArchivedContacts,
    contactLifecycleFilter,
    contactOwnerFilter,
    v2.contactProfiles,
  ]);

  const contactFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (contactLifecycleFilter !== 'all') {
      chips.push({
        id: 'lifecycle',
        label: 'چرخه عمر',
        valueLabel:
          LIFECYCLE_STATUS_LABELS[contactLifecycleFilter as CRMContactLifecycleStatus] ??
          contactLifecycleFilter,
        onRemove: () => setContactLifecycleFilter('all'),
      });
    }
    if (contactOwnerFilter !== 'all') {
      const ownerLabel =
        crm.eligibleUsers.find((u) => u.userId === contactOwnerFilter)?.fullName ??
        contactOwnerFilter;
      chips.push({
        id: 'owner',
        label: 'مالک',
        valueLabel: ownerLabel,
        onRemove: () => setContactOwnerFilter('all'),
      });
    }
    if (!includeArchivedContacts) {
      chips.push({
        id: 'archived',
        label: 'وضعیت',
        valueLabel: 'فقط مخاطبان فعال',
        onRemove: () => setIncludeArchivedContacts(true),
      });
    }
    return chips;
  }, [contactLifecycleFilter, contactOwnerFilter, includeArchivedContacts, crm.eligibleUsers]);

  const contactBulkActions: OceanBulkAction<CRMContact>[] = useMemo(() => {
    const canManage = v2.hasPermission('manage_contacts');
    const selectedOwnerName =
      crm.eligibleUsers.find((u) => u.userId === bulkOwnerId)?.fullName ?? 'مالک منتخب';
    return [
      {
        id: 'reassign-owner',
        label: `تخصیص به ${selectedOwnerName}`,
        variant: 'secondary',
        disabled: !canManage || !bulkOwnerId,
        onClick: (selectedRows, clear) => {
          const res = v2.bulkReassignContacts(
            selectedRows.map((r) => r.id),
            bulkOwnerId
          );
          if (res.ok) clear();
        },
      },
      {
        id: 'apply-tag',
        label: bulkTagName.trim() ? `افزودن برچسب «${bulkTagName.trim()}»` : 'افزودن برچسب گروهی',
        variant: 'primary',
        disabled: !canManage || !bulkTagName.trim(),
        onClick: (selectedRows, clear) => {
          const res = v2.bulkTagContacts(
            selectedRows.map((r) => r.id),
            bulkTagName
          );
          if (res.ok) {
            setBulkTagName('');
            clear();
          }
        },
      },
    ];
  }, [v2, crm.eligibleUsers, bulkOwnerId, bulkTagName]);

  const contactColumns: OceanColumn<CRMContact>[] = [
    {
      id: 'name',
      label: 'نام، کد و چرخه عمر',
      mandatory: true,
      sortable: true,
      sortValue: (c) => c.displayName,
      render: (c) => {
        const prof = v2.contactProfiles.find((p) => p.contactId === c.id);
        return (
          <div className="space-y-0.5">
            <div className="font-semibold text-[var(--ocean-ink)] flex items-center gap-1.5 flex-wrap">
              <span>{c.displayName}</span>
              {prof?.contactCode && (
                <span className="text-[10.5px] font-mono text-[var(--ocean-ink-muted)]">{prof.contactCode}</span>
              )}
              {prof?.ownerLocked && (
                <span title="قفل مالک دستی فعال است">
                  <Lock className="w-3 h-3 text-[var(--tadbir-warning-icon)]" />
                </span>
              )}
              {c.status === 'archived' && <OceanStatusBadge tone="neutral" label="بایگانی" />}
            </div>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              {c.jobTitle || 'بدون سمت'} ·{' '}
              {c.companyId ? crm.wsCompanies.find((co) => co.id === c.companyId)?.name ?? 'شرکت' : 'مخاطب مستقل'}
            </p>
          </div>
        );
      },
    },
    {
      id: 'lifecycle',
      label: 'وضعیت چرخه عمر',
      sortable: true,
      sortValue: (c) => {
        const prof = v2.contactProfiles.find((p) => p.contactId === c.id);
        return LIFECYCLE_STATUS_LABELS[prof?.lifecycleStatus ?? 'lead'];
      },
      groupValue: (c) => {
        const prof = v2.contactProfiles.find((p) => p.contactId === c.id);
        return LIFECYCLE_STATUS_LABELS[prof?.lifecycleStatus ?? 'lead'];
      },
      render: (c) => {
        const prof = v2.contactProfiles.find((p) => p.contactId === c.id);
        const st = prof?.lifecycleStatus ?? 'lead';
        return (
          <OceanStatusBadge
            tone={st === 'customer' || st === 'evangelist' ? 'success' : st === 'inactive' ? 'neutral' : 'info'}
            label={LIFECYCLE_STATUS_LABELS[st]}
          />
        );
      },
    },
    {
      id: 'channels',
      label: 'راه‌های ارتباطی',
      hideInSimple: true,
      render: (c) => (
        <div className="text-[11.5px] text-[var(--ocean-ink-secondary)] space-y-0.5 tabular-nums" dir="ltr">
          <div>{c.emailAddresses[0]?.value ?? '—'}</div>
          <div className="text-[var(--ocean-ink-muted)]">{c.phoneNumbers[0]?.value ?? '—'}</div>
        </div>
      ),
    },
    {
      id: 'owner',
      label: 'مالک',
      sortable: true,
      sortValue: (c) => c.ownerName ?? '',
      groupValue: (c) => c.ownerName ?? 'بدون مالک',
      render: (c) => <span className="text-[12px]">{c.ownerName ?? 'بدون مالک'}</span>,
    },
    {
      id: 'open',
      label: 'اقدامات',
      align: 'left',
      render: (c) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <OceanButton
            size="sm"
            variant={selectedContact?.id === c.id ? 'primary' : 'secondary'}
            onClick={() => {
              setSelectedContactId(c.id);
              setEditContactMode(false);
            }}
          >
            {selectedContact?.id === c.id ? 'پرونده فعال' : 'نمایش پرونده'}
          </OceanButton>
          <OceanRowActionsMenu
            label={`عملیات ${c.displayName}`}
            items={[
              {
                id: 'edit',
                label: 'ویرایش پرونده ۳۶۰',
                disabled: !v2.hasPermission('manage_contacts'),
                onSelect: () => {
                  setSelectedContactId(c.id);
                  openContactEditor(c);
                },
              },
              {
                id: 'archive',
                label: c.status === 'active' ? 'بایگانی مخاطب' : 'بازیابی مخاطب',
                disabled: !v2.hasPermission('manage_contacts'),
                onSelect: () =>
                  crm.updateContactStatus(c.id, c.status === 'active' ? 'archived' : 'active'),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  const filteredCompanyRows = useMemo(() => {
    return crm.wsCompanies.filter((co) => {
      if (co.status === 'merged') return false;
      const prof = v2.companyProfiles.find((p) => p.companyId === co.id);
      if (companyClassFilter !== 'all' && (prof?.classification ?? 'mid_market') !== companyClassFilter) {
        return false;
      }
      if (companyStatusFilter !== 'all' && (prof?.customerStatus ?? 'prospect') !== companyStatusFilter) {
        return false;
      }
      return true;
    });
  }, [crm.wsCompanies, companyClassFilter, companyStatusFilter, v2.companyProfiles]);

  const companyFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (companyClassFilter !== 'all') {
      chips.push({
        id: 'class',
        label: 'رده‌بندی',
        valueLabel:
          COMPANY_CLASS_LABELS[companyClassFilter as CRMCompanyProfileExtension['classification']] ??
          companyClassFilter,
        onRemove: () => setCompanyClassFilter('all'),
      });
    }
    if (companyStatusFilter !== 'all') {
      chips.push({
        id: 'status',
        label: 'وضعیت مشتری',
        valueLabel:
          COMPANY_STATUS_LABELS[companyStatusFilter as CRMCompanyProfileExtension['customerStatus']] ??
          companyStatusFilter,
        onRemove: () => setCompanyStatusFilter('all'),
      });
    }
    return chips;
  }, [companyClassFilter, companyStatusFilter]);

  const companyColumns: OceanColumn<CRMCompany>[] = [
    {
      id: 'name',
      label: 'نام شرکت و کد حساب',
      mandatory: true,
      sortable: true,
      sortValue: (co) => co.name,
      render: (co) => {
        const prof = v2.companyProfiles.find((p) => p.companyId === co.id);
        return (
          <div className="space-y-0.5">
            <div className="font-semibold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <span>{co.name}</span>
              {prof?.accountCode && (
                <span className="text-[10.5px] font-mono text-[var(--ocean-ink-muted)]">{prof.accountCode}</span>
              )}
            </div>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              {co.industry || 'صنعت ثبت‌نشده'} · {co.location || 'موقعیت ثبت‌نشده'}
            </p>
          </div>
        );
      },
    },
    {
      id: 'class',
      label: 'رده‌بندی و وضعیت',
      groupValue: (co) => {
        const prof = v2.companyProfiles.find((p) => p.companyId === co.id);
        return COMPANY_CLASS_LABELS[prof?.classification ?? 'mid_market'];
      },
      render: (co) => {
        const prof = v2.companyProfiles.find((p) => p.companyId === co.id);
        return (
          <div className="flex flex-wrap gap-1.5">
            <OceanStatusBadge
              tone="info"
              label={COMPANY_CLASS_LABELS[prof?.classification ?? 'mid_market']}
            />
            <OceanStatusBadge
              tone={
                prof?.customerStatus === 'active_customer'
                  ? 'success'
                  : prof?.customerStatus === 'at_risk'
                    ? 'warning'
                    : 'neutral'
              }
              label={COMPANY_STATUS_LABELS[prof?.customerStatus ?? 'prospect']}
            />
          </div>
        );
      },
    },
    {
      id: 'stats',
      label: 'مخاطبان / فرصت‌ها',
      sortable: true,
      sortValue: (co) =>
        crm.wsContacts.filter((c) => c.companyId === co.id && c.status !== 'merged').length,
      hideInSimple: true,
      render: (co) => {
        const ctCount = crm.wsContacts.filter((c) => c.companyId === co.id && c.status !== 'merged').length;
        const oppCount = crm.wsOpportunities.filter((o) => o.companyId === co.id).length;
        return (
          <span className="text-[12px] tabular-nums">
            {toPersianDigits(ctCount)} مخاطب · {toPersianDigits(oppCount)} فرصت
          </span>
        );
      },
    },
    {
      id: 'open',
      label: 'اقدامات',
      align: 'left',
      render: (co) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <OceanButton
            size="sm"
            variant={selectedCompany?.id === co.id ? 'primary' : 'secondary'}
            onClick={() => {
              setSelectedCompanyId(co.id);
              setEditCompanyMode(false);
            }}
          >
            {selectedCompany?.id === co.id ? 'حساب فعال' : 'پرونده شرکت'}
          </OceanButton>
          <OceanRowActionsMenu
            label={`عملیات ${co.name}`}
            items={[
              {
                id: 'edit-co',
                label: 'ویرایش مشخصات حساب',
                disabled: !v2.hasPermission('manage_companies'),
                onSelect: () => {
                  setSelectedCompanyId(co.id);
                  openCompanyEditor(co);
                },
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Strict Identity Boundary Callout */}
      <div className="rounded-2xl border border-[var(--tadbir-info-border)] bg-[var(--tadbir-info-bg)] px-4 py-3 text-[12px] text-[var(--tadbir-text-secondary)] flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong className="text-[var(--tadbir-text-primary)]">مرز هویتی فضای کاری:</strong> مخاطبان این بخش کاربر تدبیر نیستند، شرکت‌ها سازمان تدبیر نیستند و شرکت‌کنندگان رویداد تنها با اتصال صریح به مخاطب پیوند می‌خورند.
        </span>
        <div className="flex items-center gap-2">
          <OceanButton
            size="sm"
            variant="secondary"
            disabled={!v2.hasPermission('manage_companies')}
            onClick={() => {
              setSubTab('companies');
              setShowCreateCompany((s) => !s);
            }}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{showCreateCompany ? 'بستن فرم شرکت' : 'شرکت / حساب جدید'}</span>
          </OceanButton>
          <OceanButton
            size="sm"
            variant="primary"
            disabled={!v2.hasPermission('manage_contacts')}
            onClick={() => {
              setSubTab('contacts');
              setShowCreateContact((s) => !s);
            }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{showCreateContact ? 'بستن فرم مخاطب' : 'ثبت مخاطب جدید'}</span>
          </OceanButton>
        </div>
      </div>

      {/* Legitimate In-Page Sub-View Switcher inside /crm/customers (Preserved!) */}
      <OceanSegmentedTabs
        activeId={subTab}
        onChange={setSubTab}
        ariaLabel="زیربخش‌های مخاطبان و شرکت‌ها"
        tabs={[
          { id: 'contacts', label: 'مخاطبان و پرونده ۳۶۰', count: crm.wsActiveContacts.length },
          { id: 'companies', label: 'شرکت‌ها و ساختار حساب‌ها', count: crm.wsActiveCompanies.length },
          { id: 'groups_categories', label: 'گروه‌ها، دسته‌بندی و برچسب‌ها', count: v2.contactGroups.length },
          {
            id: 'duplicates_merge',
            label: 'تکراری‌ها و بررسی ادغام',
            count: crm.contactDuplicates.length + crm.companyDuplicates.length,
          },
        ]}
      />

      {/* ==================== SUB-TAB 1: CONTACTS + 360 WORKBENCH ==================== */}
      {subTab === 'contacts' && (
        <div className="space-y-4">
          {showCreateContact && (
            <OceanPanel className="p-4 space-y-4 !border-[var(--tadbir-primary-border)] !bg-[var(--tadbir-info-bg)]">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">فرم ثبت مخاطب جدید</h3>
                <OceanButton size="sm" variant="secondary" onClick={() => setShowCreateContact(false)}>
                  بستن
                </OceanButton>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <OceanField label="نام" required>
                  <OceanInput value={ncFirst} onChange={(e) => setNcFirst(e.target.value)} placeholder="مثلاً آرش" />
                </OceanField>
                <OceanField label="نام خانوادگی" required>
                  <OceanInput value={ncLast} onChange={(e) => setNcLast(e.target.value)} placeholder="مثلاً محمدی" />
                </OceanField>
                <OceanField label="سمت شغلی">
                  <OceanInput value={ncJob} onChange={(e) => setNcJob(e.target.value)} placeholder="مثلاً مدیر فنی" />
                </OceanField>
                <OceanField label="ایمیل اصلی">
                  <OceanInput value={ncEmail} onChange={(e) => setNcEmail(e.target.value)} placeholder="arash@demo.ir" dir="ltr" />
                </OceanField>
                <OceanField label="تلفن همراه اصلی">
                  <OceanInput value={ncPhone} onChange={(e) => setNcPhone(e.target.value)} placeholder="09120001234" dir="ltr" />
                </OceanField>
                <OceanField label="نوع مخاطب">
                  <OceanSelect
                    value={ncType}
                    onValueChange={(v) => setNcType(v as CRMContactType)}
                    options={(Object.keys(CONTACT_TYPE_LABELS) as CRMContactType[]).map((k) => ({
                      value: k,
                      label: CONTACT_TYPE_LABELS[k],
                    }))}
                  />
                </OceanField>
                <OceanField label="شرکت اصلی (اختیاری)">
                  <OceanSelect
                    value={ncCompanyId}
                    onValueChange={setNcCompanyId}
                    options={[
                      { value: '', label: 'مخاطب مستقل (بدون شرکت)' },
                      ...crm.wsActiveCompanies.map((co) => ({ value: co.id, label: co.name })),
                    ]}
                  />
                </OceanField>
                <OceanField label="کمپین مبدأ (اختیاری)">
                  <OceanSelect
                    value={ncCampaignId}
                    onValueChange={setNcCampaignId}
                    options={[
                      { value: '', label: 'بدون انتساب به کمپین' },
                      ...crm.wsCampaigns.map((cp) => ({ value: cp.id, label: cp.name })),
                    ]}
                  />
                </OceanField>
                <OceanField label="توضیحات تکمیلی">
                  <OceanInput value={ncDesc} onChange={(e) => setNcDesc(e.target.value)} placeholder="زمینه آشنایی یا نیاز مشتری..." />
                </OceanField>
              </div>
              <div className="flex justify-end gap-2">
                <OceanButton variant="secondary" onClick={() => setShowCreateContact(false)}>
                  انصراف
                </OceanButton>
                <OceanButton
                  variant="primary"
                  onClick={() => {
                    const r = crm.createContact({
                      firstName: ncFirst,
                      lastName: ncLast,
                      email: ncEmail,
                      phone: ncPhone,
                      jobTitle: ncJob,
                      contactTypes: [ncType],
                      companyId: ncCompanyId || null,
                      sourceCampaignId: ncCampaignId || null,
                      description: ncDesc,
                    });
                    if (r.ok && r.id) {
                      setSelectedContactId(r.id);
                      setNcFirst('');
                      setNcLast('');
                      setNcEmail('');
                      setNcPhone('');
                      setNcJob('');
                      setNcDesc('');
                      setShowCreateContact(false);
                    }
                  }}
                >
                  ثبت قطعی مخاطب
                </OceanButton>
              </div>
            </OceanPanel>
          )}

          {/* Bulk Parameter Selector (shown when rows selected so table bulkActions can execute cleanly) */}
          {bulkSelectedIds.length > 0 && (
            <OceanPanel className="p-3 flex flex-wrap items-center gap-2.5">
              <span className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">
                تنظیمات عملیات گروهی:
              </span>
              <OceanSelect
                size="sm"
                fullWidth={false}
                aria-label="مالک مقصد عملیات گروهی"
                value={bulkOwnerId}
                onValueChange={setBulkOwnerId}
                className="w-44"
                options={crm.eligibleUsers.map((u) => ({ value: u.userId, label: u.fullName }))}
              />
              <div className="w-full sm:w-56">
                <OceanInput
                  controlSize="sm"
                  value={bulkTagName}
                  onChange={(e) => setBulkTagName(e.target.value)}
                  placeholder="برچسب گروهی دلخواه..."
                  aria-label="برچسب گروهی مخاطبان"
                />
              </div>
            </OceanPanel>
          )}

          <OceanDataTable<CRMContact>
            tableId="crm2-contacts-table"
            rows={filteredContactRows}
            totalUnfilteredCount={crm.wsContacts.filter((c) => c.status !== 'merged').length}
            columns={contactColumns}
            selectable
            selectedIds={bulkSelectedIds}
            onSelectedIdsChange={setBulkSelectedIds}
            bulkActions={contactBulkActions}
            viewModes={['table', 'cards']}
            renderCard={(c, { selected, onToggleSelect }) => {
              const prof = v2.contactProfiles.find((p) => p.contactId === c.id);
              const st = prof?.lifecycleStatus ?? 'lead';
              const companyName = c.companyId
                ? crm.wsCompanies.find((co) => co.id === c.companyId)?.name ?? 'شرکت'
                : 'مخاطب مستقل';
              return (
                <OceanRecordCard
                  title={c.displayName}
                  subtitle={`${c.jobTitle || 'بدون سمت'} · ${companyName}`}
                  selected={selected}
                  onSelectChange={onToggleSelect}
                  status={{
                    tone: st === 'customer' || st === 'evangelist' ? 'success' : st === 'inactive' ? 'neutral' : 'info',
                    label: LIFECYCLE_STATUS_LABELS[st],
                  }}
                  metadata={[
                    { label: 'کد مخاطب', value: prof?.contactCode ?? '—', ltr: true },
                    { label: 'مالک', value: c.ownerName ?? 'بدون مالک' },
                    { label: 'ایمیل', value: c.emailAddresses[0]?.value ?? '—', ltr: true },
                    { label: 'تلفن', value: c.phoneNumbers[0]?.value ?? '—', ltr: true },
                  ]}
                  primaryAction={{
                    label: selectedContact?.id === c.id ? 'پرونده فعال' : 'نمایش پرونده ۳۶۰',
                    onClick: () => {
                      setSelectedContactId(c.id);
                      setEditContactMode(false);
                    },
                  }}
                  overflowActions={[
                    {
                      id: 'edit-card',
                      label: 'ویرایش پرونده',
                      disabled: !v2.hasPermission('manage_contacts'),
                      onSelect: () => {
                        setSelectedContactId(c.id);
                        openContactEditor(c);
                      },
                    },
                    {
                      id: 'archive-card',
                      label: c.status === 'active' ? 'بایگانی مخاطب' : 'بازیابی مخاطب',
                      disabled: !v2.hasPermission('manage_contacts'),
                      onSelect: () =>
                        crm.updateContactStatus(c.id, c.status === 'active' ? 'archived' : 'active'),
                    },
                  ]}
                />
              );
            }}
            searchPlaceholder="جستجو بر اساس نام، ایمیل، تلفن، سمت یا برچسب مخاطب..."
            searchPredicate={(c, q) =>
              matchesNormalizedQuery(
                [
                  c.displayName,
                  c.jobTitle,
                  ...c.emailAddresses.map((e) => e.value),
                  ...c.phoneNumbers.map((p) => p.value),
                  ...c.tags,
                ],
                q
              )
            }
            progressiveFilters={
              <>
                <OceanSelect
                  size="sm"
                  fullWidth={false}
                  aria-label="فیلتر وضعیت چرخه عمر"
                  value={contactLifecycleFilter}
                  onValueChange={setContactLifecycleFilter}
                  options={[
                    { value: 'all', label: 'همه مراحل چرخه عمر' },
                    ...(Object.keys(LIFECYCLE_STATUS_LABELS) as CRMContactLifecycleStatus[]).map((k) => ({
                      value: k,
                      label: LIFECYCLE_STATUS_LABELS[k],
                    })),
                  ]}
                />
                <OceanSelect
                  size="sm"
                  fullWidth={false}
                  aria-label="فیلتر مالک مخاطب"
                  value={contactOwnerFilter}
                  onValueChange={setContactOwnerFilter}
                  options={[
                    { value: 'all', label: 'همه مالکان' },
                    ...crm.eligibleUsers.map((u) => ({ value: u.userId, label: u.fullName })),
                  ]}
                />
                <OceanSelect
                  size="sm"
                  fullWidth={false}
                  aria-label="نمایش بایگانی‌شده‌ها"
                  value={includeArchivedContacts ? 'with_archived' : 'active_only'}
                  onValueChange={(v) => setIncludeArchivedContacts(v === 'with_archived')}
                  options={[
                    { value: 'with_archived', label: 'شامل مخاطبان بایگانی‌شده' },
                    { value: 'active_only', label: 'فقط مخاطبان فعال' },
                  ]}
                />
              </>
            }
            activeFilterChips={contactFilterChips}
            onResetFilters={() => {
              setContactLifecycleFilter('all');
              setContactOwnerFilter('all');
              setIncludeArchivedContacts(true);
            }}
            onRowClick={(c) => {
              setSelectedContactId(c.id);
              setEditContactMode(false);
            }}
            emptyTitle="مخاطبی مطابق معیارها یافت نشد"
            emptyDescription="فیلترها را تغییر دهید یا اولین مخاطب خود را در این فضای کاری ثبت کنید."
          />

          {/* Selected Contact Full 360 Workbench */}
          {selectedContact && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <OceanPanel className="xl:col-span-7 p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--ocean-border-subtle)]">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[15.5px] font-bold text-[var(--ocean-ink)]">
                        پرونده ۳۶۰ مخاطب: {selectedContact.displayName}
                      </h3>
                      {selectedContactProfile && (
                        <OceanStatusBadge
                          tone="info"
                          label={LIFECYCLE_STATUS_LABELS[selectedContactProfile.lifecycleStatus]}
                        />
                      )}
                      {selectedContactProfile?.ownerLocked && (
                        <OceanStatusBadge tone="warning" label="مالک قفل دستی" />
                      )}
                    </div>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-1">
                      کد: {selectedContactProfile?.contactCode ?? '—'} · سمت: {selectedContact.jobTitle || 'ثبت‌نشده'} · مالک:{' '}
                      {selectedContact.ownerName ?? 'بدون مالک'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <OceanButton
                      size="sm"
                      variant={editContactMode ? 'primary' : 'secondary'}
                      disabled={!v2.hasPermission('manage_contacts')}
                      onClick={() => (editContactMode ? setEditContactMode(false) : openContactEditor(selectedContact))}
                    >
                      {editContactMode ? 'بستن ویرایشگر' : 'ویرایش کامل پرونده'}
                    </OceanButton>
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      disabled={!v2.hasPermission('manage_contacts')}
                      onClick={() =>
                        crm.updateContactStatus(
                          selectedContact.id,
                          selectedContact.status === 'active' ? 'archived' : 'active'
                        )
                      }
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>{selectedContact.status === 'active' ? 'بایگانی' : 'بازیابی'}</span>
                    </OceanButton>
                  </div>
                </div>

                {/* Rich Inline Contact 360 Editor */}
                {editContactMode && (
                  <div className="rounded-2xl border border-[#2563EB]/30 bg-blue-50/30 dark:bg-blue-950/15 p-4 space-y-3">
                    <p className="text-[13px] font-bold text-[var(--ocean-ink)]">
                      ویرایش جامع اطلاعات، چرخه عمر، ترجیحات ارتباطی و دسته‌بندی
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <OceanField label="نام">
                        <OceanInput value={ecFirst} onChange={(e) => setEcFirst(e.target.value)} />
                      </OceanField>
                      <OceanField label="نام خانوادگی">
                        <OceanInput value={ecLast} onChange={(e) => setEcLast(e.target.value)} />
                      </OceanField>
                      <OceanField label="سمت شغلی">
                        <OceanInput value={ecJob} onChange={(e) => setEcJob(e.target.value)} />
                      </OceanField>
                      <OceanField label="وضعیت چرخه عمر (Lifecycle)">
                        <OceanSelect
                          value={ecLifecycle}
                          onValueChange={(v) => setEcLifecycle(v as CRMContactLifecycleStatus)}
                          options={(Object.keys(LIFECYCLE_STATUS_LABELS) as CRMContactLifecycleStatus[]).map((k) => ({
                            value: k,
                            label: LIFECYCLE_STATUS_LABELS[k],
                          }))}
                        />
                      </OceanField>
                      <OceanField label="کانال ارتباطی ترجیحی">
                        <OceanSelect
                          value={ecPrefChannel}
                          onValueChange={(v) => setEcPrefChannel(v as CRMContactMethodKind)}
                          options={(Object.keys(METHOD_KIND_LABELS) as CRMContactMethodKind[]).map((k) => ({
                            value: k,
                            label: METHOD_KIND_LABELS[k],
                          }))}
                        />
                      </OceanField>
                      <OceanField label="بهترین زمان تماس">
                        <OceanInput value={ecBestTime} onChange={(e) => setEcBestTime(e.target.value)} />
                      </OceanField>
                    </div>
                    <OceanField label="توضیحات پرونده">
                      <OceanInput value={ecDesc} onChange={(e) => setEcDesc(e.target.value)} />
                    </OceanField>

                    {v2.customerCategories.filter((cat) => cat.entityScope !== 'company').length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[12px] font-semibold text-[var(--ocean-ink)]">دسته‌بندی‌های مشتری</p>
                        <div className="flex flex-wrap gap-3">
                          {v2.customerCategories
                            .filter((cat) => cat.entityScope !== 'company')
                            .map((cat) => (
                              <Checkbox
                                key={cat.id}
                                size="sm"
                                label={cat.name}
                                checked={ecCatIds.includes(cat.id)}
                                onChange={(checked) =>
                                  setEcCatIds((prev) =>
                                    checked ? [...prev.filter((x) => x !== cat.id), cat.id] : prev.filter((x) => x !== cat.id)
                                  )
                                }
                              />
                            ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div className="flex items-center justify-between rounded-xl bg-[var(--tadbir-glass-surface)] px-3 py-2 border border-[var(--ocean-border-subtle)]">
                        <span className="text-[12px]">عدم تماس تلفنی (DNC)</span>
                        <ToggleSwitch checked={ecDnc} onChange={setEcDnc} ariaLabel="عدم تماس تلفنی" />
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-[var(--tadbir-glass-surface)] px-3 py-2 border border-[var(--ocean-border-subtle)]">
                        <span className="text-[12px]">عدم ارسال ایمیل</span>
                        <ToggleSwitch checked={ecDne} onChange={setEcDne} ariaLabel="عدم ارسال ایمیل" />
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-[var(--tadbir-glass-surface)] px-3 py-2 border border-[var(--ocean-border-subtle)]">
                        <span className="text-[12px]">قفل مالک دستی</span>
                        <ToggleSwitch checked={ecOwnerLocked} onChange={setEcOwnerLocked} ariaLabel="قفل مالک دستی" />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      <OceanButton size="sm" variant="secondary" onClick={() => setEditContactMode(false)}>
                        انصراف
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          const r = v2.updateContactProfile({
                            contactId: selectedContact.id,
                            firstName: ecFirst,
                            lastName: ecLast,
                            jobTitle: ecJob,
                            description: ecDesc,
                            lifecycleStatus: ecLifecycle,
                            categoryIds: ecCatIds,
                            preferredChannel: ecPrefChannel,
                            bestTimeToReach: ecBestTime,
                            doNotCall: ecDnc,
                            doNotEmail: ecDne,
                            ownerLocked: ecOwnerLocked,
                          });
                          if (r.ok) setEditContactMode(false);
                        }}
                      >
                        ذخیره تغییرات پرونده
                      </OceanButton>
                    </div>
                  </div>
                )}

                {/* Normalized ContactMethodsV2 */}
                <div className="rounded-xl bg-[var(--tadbir-glass-surface)] border border-[var(--ocean-border-subtle)] p-3 space-y-2.5">
                  <p className="text-[12.5px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>راه‌های ارتباطی استانداردشده (ContactMethods V2)</span>
                  </p>
                  <div className="space-y-1.5">
                    {v2.contactMethodsV2
                      .filter((m) => m.ownerEntityType === 'contact' && m.ownerEntityId === selectedContact.id)
                      .map((m) => (
                        <div
                          key={m.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--ocean-surface-muted)] px-2.5 py-1.5 text-[12px]"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-[var(--ocean-ink)]">
                              {METHOD_KIND_LABELS[m.methodType]} ({m.label}):
                            </span>
                            <span dir="ltr" className="font-mono text-[11.5px]">
                              {m.value}
                            </span>
                            {m.isPrimary && <OceanStatusBadge tone="info" label="اصلی" />}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <OceanStatusBadge
                              tone={m.verificationStatus === 'verified' ? 'success' : m.verificationStatus === 'invalid' ? 'danger' : 'neutral'}
                              label={METHOD_VERIFICATION_LABELS[m.verificationStatus]}
                            />
                            <span className="text-[var(--ocean-ink-muted)]">
                              {METHOD_PURPOSE_LABELS[m.allowedContactPurpose]}
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 pt-1">
                    <OceanSelect
                      value={mKind}
                      onValueChange={(v) => setMKind(v as CRMContactMethodKind)}
                      options={(Object.keys(METHOD_KIND_LABELS) as CRMContactMethodKind[]).map((k) => ({
                        value: k,
                        label: METHOD_KIND_LABELS[k],
                      }))}
                    />
                    <OceanInput
                      value={mVal}
                      onChange={(e) => setMVal(e.target.value)}
                      placeholder="شماره، ایمیل یا نشانی..."
                      className="sm:col-span-2"
                      dir="ltr"
                    />
                    <OceanSelect
                      value={mVerify}
                      onValueChange={(v) => setMVerify(v as CRMContactMethodVerification)}
                      options={(Object.keys(METHOD_VERIFICATION_LABELS) as CRMContactMethodVerification[]).map((k) => ({
                        value: k,
                        label: METHOD_VERIFICATION_LABELS[k],
                      }))}
                    />
                    <OceanSelect
                      value={mPurpose}
                      onValueChange={(v) => setMPurpose(v as CRMAllowedContactPurpose)}
                      options={(Object.keys(METHOD_PURPOSE_LABELS) as CRMAllowedContactPurpose[]).map((k) => ({
                        value: k,
                        label: METHOD_PURPOSE_LABELS[k],
                      }))}
                    />
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      disabled={!v2.hasPermission('manage_contacts') || !mVal.trim()}
                      onClick={() => {
                        const r = v2.addContactMethodV2({
                          ownerEntityType: 'contact',
                          ownerEntityId: selectedContact.id,
                          methodType: mKind,
                          value: mVal,
                          label: mLabel || METHOD_KIND_LABELS[mKind],
                          verificationStatus: mVerify,
                          allowedContactPurpose: mPurpose,
                          isPrimary: mPrimary,
                        });
                        if (r.ok) {
                          setMVal('');
                          setMPrimary(false);
                        }
                      }}
                    >
                      افزودن
                    </OceanButton>
                  </div>
                  <div className="flex items-center gap-4 pt-1">
                    <OceanInput
                      value={mLabel}
                      onChange={(e) => setMLabel(e.target.value)}
                      placeholder="برچسب (مثلاً واتساپ فروش)"
                      className="max-w-48"
                    />
                    <Checkbox size="sm" checked={mPrimary} onChange={setMPrimary} label="ثبت به‌عنوان راه ارتباطی اصلی" />
                  </div>
                </div>

                {/* Multi-Company Relationships & Tags */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[var(--tadbir-glass-surface)] border border-[var(--ocean-border-subtle)] p-3 space-y-2">
                    <p className="text-[12px] font-bold text-[var(--ocean-ink)]">روابط چندشرکتی (با سابقه تاریخی)</p>
                    <div className="space-y-1.5">
                      {crm.wsContactCompanyRelations
                        .filter((r) => r.contactId === selectedContact.id)
                        .map((rel) => {
                          const co = crm.wsCompanies.find((c) => c.id === rel.companyId);
                          return (
                            <div
                              key={rel.id}
                              className="flex items-center justify-between gap-2 rounded-lg bg-[var(--ocean-surface-muted)] px-2.5 py-1.5 text-[11.5px]"
                            >
                              <div>
                                <span className="font-semibold">{co?.name ?? rel.companyId}</span> · {rel.roleTitle}
                                {rel.isPrimary && <span className="mr-1.5 text-[#2563EB] font-bold">(اصلی)</span>}
                                {rel.relationshipStatus === 'ended' && (
                                  <span className="mr-1 text-[var(--ocean-ink-muted)]">(خاتمه: {rel.endedAt})</span>
                                )}
                              </div>
                              {rel.relationshipStatus === 'active' && (
                                <OceanButton
                                  size="sm"
                                  variant="secondary"
                                  disabled={!v2.hasPermission('manage_contacts')}
                                  onClick={() => crm.endContactCompanyRelationship(rel.id)}
                                >
                                  خاتمه
                                </OceanButton>
                              )}
                            </div>
                          );
                        })}
                    </div>
                    <div className="space-y-2 pt-1">
                      <OceanSelect
                        value={relCompanyId}
                        onValueChange={setRelCompanyId}
                        options={[
                          { value: '', label: 'انتخاب شرکت برای ارتباط...' },
                          ...crm.wsActiveCompanies.map((co) => ({ value: co.id, label: co.name })),
                        ]}
                      />
                      <div className="flex items-center gap-2">
                        <OceanInput
                          value={relRole}
                          onChange={(e) => setRelRole(e.target.value)}
                          placeholder="نقش / سمت در شرکت"
                        />
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          disabled={!v2.hasPermission('manage_contacts') || !relCompanyId}
                          onClick={() => {
                            const r = crm.addContactCompanyRelationship({
                              contactId: selectedContact.id,
                              companyId: relCompanyId,
                              roleTitle: relRole || 'نماینده',
                              isPrimary: relPrimary,
                            });
                            if (r.ok) {
                              setRelCompanyId('');
                              setRelRole('');
                              setRelPrimary(false);
                            }
                          }}
                        >
                          ثبت
                        </OceanButton>
                      </div>
                      <Checkbox size="sm" checked={relPrimary} onChange={setRelPrimary} label="تنظیم به‌عنوان شرکت اصلی مخاطب" />
                    </div>
                  </div>

                  <div className="rounded-xl bg-[var(--tadbir-glass-surface)] border border-[var(--ocean-border-subtle)] p-3 space-y-2">
                    <p className="text-[12px] font-bold text-[var(--ocean-ink)]">برچسب‌ها و فیلدهای سفارشی</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedContact.tags.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => crm.toggleContactTag(selectedContact.id, t)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 text-[11px] font-medium text-[#2563EB] dark:text-blue-300 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Tag className="w-3 h-3" />
                          <span>{t}</span>
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <OceanInput
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        placeholder="افزودن برچسب..."
                      />
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        disabled={!newTagInput.trim()}
                        onClick={() => {
                          crm.toggleContactTag(selectedContact.id, newTagInput);
                          setNewTagInput('');
                        }}
                      >
                        افزودن
                      </OceanButton>
                    </div>
                    {crm.wsCustomFieldDefs.filter((d) => d.entityType === 'contact' && d.active).length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-[var(--ocean-border-subtle)]">
                        <p className="text-[11px] font-semibold text-[var(--ocean-ink-muted)]">فیلدهای سفارشی مخاطب</p>
                        {crm.wsCustomFieldDefs
                          .filter((d) => d.entityType === 'contact' && d.active)
                          .map((def) => {
                            const valObj = crm.wsCustomFieldValues.find(
                              (v) => v.fieldDefinitionId === def.id && v.entityId === selectedContact.id
                            );
                            return (
                              <div key={def.id} className="flex items-center gap-2 text-[11.5px]">
                                <span className="text-[var(--ocean-ink-muted)] shrink-0">{def.label}:</span>
                                <OceanInput
                                  defaultValue={valObj?.value !== null && valObj?.value !== undefined ? String(valObj.value) : ''}
                                  onBlur={(e) =>
                                    crm.setCustomFieldValue(def.id, 'contact', selectedContact.id, e.target.value)
                                  }
                                  placeholder="مقدار..."
                                />
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                </div>
              </OceanPanel>

              {/* Unified 360 Chronological Timeline */}
              <OceanPanel className="xl:col-span-5 p-4 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--ocean-border-subtle)]">
                  <h4 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                    <History className="w-4 h-4 text-[#2563EB]" />
                    <span>خط زمانی یکپارچه ۳۶۰ مخاطب</span>
                  </h4>
                  <OceanStatusBadge tone="info" label={`${toPersianDigits(contactTimeline.length)} رویداد`} />
                </div>
                <p className="text-[11px] text-[var(--ocean-ink-muted)] leading-relaxed">
                  ترکیب فعالیت‌ها، تعاملات، سرنخ‌ها، فرصت‌ها، پیشنهادهای فروش، پرونده‌های خدمات و رویدادها/نظرسنجی‌های باهویت (نظرسنجی‌های ناشناس هرگز نمایش داده نمی‌شوند).
                </p>
                {contactTimeline.length === 0 ? (
                  <p className="text-[12px] text-[var(--ocean-ink-muted)] py-6 text-center">
                    هنوز رویدادی در خط زمانی این مخاطب ثبت نشده است.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[540px] overflow-y-auto pl-1">
                    {contactTimeline.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 space-y-1 text-[12px]"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-bold text-[var(--ocean-ink)]">{entry.title}</span>
                          <OceanStatusBadge
                            tone={
                              entry.modeLabel === 'رویداد تأییدشده منبع'
                                ? 'info'
                                : entry.modeLabel === 'ثبت دستی'
                                  ? 'success'
                                  : 'neutral'
                            }
                            label={entry.modeLabel}
                          />
                        </div>
                        <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">{entry.detail}</p>
                        <p className="text-[10.5px] text-[var(--ocean-ink-muted)]">
                          {entry.sourceModule} · {entry.actorName} · {entry.occurredAt}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </OceanPanel>
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 2: COMPANIES / ACCOUNTS + HIERARCHY ==================== */}
      {subTab === 'companies' && (
        <div className="space-y-4">
          {showCreateCompany && (
            <OceanPanel className="p-4 space-y-4 !border-[var(--tadbir-primary-border)] !bg-[var(--tadbir-info-bg)]">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                  ثبت شرکت / حساب جدید (مستقل از سازمان تدبیر)
                </h3>
                <OceanButton size="sm" variant="secondary" onClick={() => setShowCreateCompany(false)}>
                  بستن
                </OceanButton>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <OceanField label="نام تجاری شرکت" required>
                  <OceanInput value={ncoName} onChange={(e) => setNcoName(e.target.value)} placeholder="مثلاً گروه صنعتی سپهر" />
                </OceanField>
                <OceanField label="نام حقوقی">
                  <OceanInput value={ncoLegal} onChange={(e) => setNcoLegal(e.target.value)} placeholder="شرکت سهامی خاص..." />
                </OceanField>
                <OceanField label="نوع ارتباط">
                  <OceanSelect
                    value={ncoType}
                    onValueChange={(v) => setNcoType(v as CRMCompanyType)}
                    options={[
                      { value: 'prospect', label: 'مشتری بالقوه' },
                      { value: 'customer', label: 'مشتری' },
                      { value: 'partner', label: 'شریک تجاری' },
                      { value: 'supplier', label: 'تأمین‌کننده' },
                      { value: 'other', label: 'سایر' },
                    ]}
                  />
                </OceanField>
                <OceanField label="صنعت">
                  <OceanInput value={ncoIndustry} onChange={(e) => setNcoIndustry(e.target.value)} placeholder="فناوری اطلاعات، آموزش..." />
                </OceanField>
                <OceanField label="وب‌سایت">
                  <OceanInput value={ncoWebsite} onChange={(e) => setNcoWebsite(e.target.value)} placeholder="https://example.ir" dir="ltr" />
                </OceanField>
                <OceanField label="شهر / موقعیت">
                  <OceanInput value={ncoLocation} onChange={(e) => setNcoLocation(e.target.value)} placeholder="تهران" />
                </OceanField>
              </div>
              <div className="flex justify-end gap-2">
                <OceanButton variant="secondary" onClick={() => setShowCreateCompany(false)}>
                  انصراف
                </OceanButton>
                <OceanButton
                  variant="primary"
                  onClick={() => {
                    const r = crm.createCompany({
                      name: ncoName,
                      legalName: ncoLegal,
                      industry: ncoIndustry,
                      website: ncoWebsite,
                      location: ncoLocation,
                      companyType: ncoType,
                    });
                    if (r.ok && r.id) {
                      setSelectedCompanyId(r.id);
                      setNcoName('');
                      setNcoLegal('');
                      setNcoIndustry('');
                      setNcoWebsite('');
                      setNcoLocation('');
                      setShowCreateCompany(false);
                    }
                  }}
                >
                  ثبت شرکت
                </OceanButton>
              </div>
            </OceanPanel>
          )}

          <OceanDataTable<CRMCompany>
            tableId="crm2-companies-table"
            rows={filteredCompanyRows}
            totalUnfilteredCount={crm.wsCompanies.filter((c) => c.status !== 'merged').length}
            columns={companyColumns}
            viewModes={['table', 'cards']}
            renderCard={(co) => {
              const prof = v2.companyProfiles.find((p) => p.companyId === co.id);
              const ctCount = crm.wsContacts.filter((c) => c.companyId === co.id && c.status !== 'merged').length;
              const oppCount = crm.wsOpportunities.filter((o) => o.companyId === co.id).length;
              return (
                <OceanRecordCard
                  title={co.name}
                  subtitle={`${co.industry || 'صنعت ثبت‌نشده'} · ${co.location || 'موقعیت ثبت‌نشده'}`}
                  status={{
                    tone:
                      prof?.customerStatus === 'active_customer'
                        ? 'success'
                        : prof?.customerStatus === 'at_risk'
                          ? 'warning'
                          : 'neutral',
                    label: COMPANY_STATUS_LABELS[prof?.customerStatus ?? 'prospect'],
                  }}
                  metadata={[
                    { label: 'کد حساب', value: prof?.accountCode ?? '—', ltr: true },
                    {
                      label: 'رده‌بندی',
                      value: COMPANY_CLASS_LABELS[prof?.classification ?? 'mid_market'],
                    },
                    { label: 'مخاطبان', value: `${toPersianDigits(ctCount)} نفر` },
                    { label: 'فرصت‌ها', value: `${toPersianDigits(oppCount)} مورد` },
                  ]}
                  primaryAction={{
                    label: selectedCompany?.id === co.id ? 'حساب فعال' : 'پرونده ۳۶۰ شرکت',
                    onClick: () => {
                      setSelectedCompanyId(co.id);
                      setEditCompanyMode(false);
                    },
                  }}
                  overflowActions={[
                    {
                      id: 'edit-co-card',
                      label: 'ویرایش مشخصات حساب',
                      disabled: !v2.hasPermission('manage_companies'),
                      onSelect: () => {
                        setSelectedCompanyId(co.id);
                        openCompanyEditor(co);
                      },
                    },
                  ]}
                />
              );
            }}
            searchPlaceholder="جستجو بر اساس نام شرکت، صنعت یا شهر..."
            searchPredicate={(co, q) =>
              matchesNormalizedQuery([co.name, co.industry, co.location, co.website], q)
            }
            progressiveFilters={
              <>
                <OceanSelect
                  size="sm"
                  fullWidth={false}
                  aria-label="فیلتر رده‌بندی حساب"
                  value={companyClassFilter}
                  onValueChange={setCompanyClassFilter}
                  options={[
                    { value: 'all', label: 'همه رده‌ها' },
                    ...(Object.keys(COMPANY_CLASS_LABELS) as Array<
                      CRMCompanyProfileExtension['classification']
                    >).map((k) => ({
                      value: k,
                      label: COMPANY_CLASS_LABELS[k],
                    })),
                  ]}
                />
                <OceanSelect
                  size="sm"
                  fullWidth={false}
                  aria-label="فیلتر وضعیت مشتری"
                  value={companyStatusFilter}
                  onValueChange={setCompanyStatusFilter}
                  options={[
                    { value: 'all', label: 'همه وضعیت‌ها' },
                    ...(Object.keys(COMPANY_STATUS_LABELS) as Array<
                      CRMCompanyProfileExtension['customerStatus']
                    >).map((k) => ({
                      value: k,
                      label: COMPANY_STATUS_LABELS[k],
                    })),
                  ]}
                />
              </>
            }
            activeFilterChips={companyFilterChips}
            onResetFilters={() => {
              setCompanyClassFilter('all');
              setCompanyStatusFilter('all');
            }}
            onRowClick={(co) => {
              setSelectedCompanyId(co.id);
              setEditCompanyMode(false);
            }}
            emptyTitle="شرکتی در این فیلتر یافت نشد"
            emptyDescription="فیلترها را تغییر دهید یا حساب شرکتی جدید ثبت کنید."
          />

          {selectedCompany && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <OceanPanel className="xl:col-span-7 p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--ocean-border-subtle)]">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[15.5px] font-bold text-[var(--ocean-ink)]">
                        حساب شرکتی ۳۶۰: {selectedCompany.name}
                      </h3>
                      <OceanStatusBadge
                        tone="info"
                        label={COMPANY_CLASS_LABELS[selectedCompanyProfile?.classification ?? 'mid_market']}
                      />
                    </div>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-1">
                      کد حساب: {selectedCompanyProfile?.accountCode ?? '—'} · مالک: {selectedCompany.ownerName ?? 'بدون مالک'}
                      {selectedCompanyProfile?.financialPartyId
                        ? ` · طرف حساب مالی متصل: ${v2.financeParties.find((fp) => fp.id === selectedCompanyProfile.financialPartyId)?.displayName ?? selectedCompanyProfile.financialPartyId}`
                        : ''}
                    </p>
                  </div>
                  <OceanButton
                    size="sm"
                    variant={editCompanyMode ? 'primary' : 'secondary'}
                    disabled={!v2.hasPermission('manage_companies')}
                    onClick={() => (editCompanyMode ? setEditCompanyMode(false) : openCompanyEditor(selectedCompany))}
                  >
                    {editCompanyMode ? 'بستن ویرایشگر' : 'ویرایش مشخصات شرکت'}
                  </OceanButton>
                </div>

                {editCompanyMode && (
                  <div className="rounded-2xl border border-[#2563EB]/30 bg-blue-50/30 dark:bg-blue-950/15 p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <OceanField label="نام شرکت">
                        <OceanInput value={ecoName} onChange={(e) => setEcoName(e.target.value)} />
                      </OceanField>
                      <OceanField label="صنعت">
                        <OceanInput value={ecoIndustry} onChange={(e) => setEcoIndustry(e.target.value)} />
                      </OceanField>
                      <OceanField label="وب‌سایت">
                        <OceanInput value={ecoWebsite} onChange={(e) => setEcoWebsite(e.target.value)} dir="ltr" />
                      </OceanField>
                      <OceanField label="موقعیت">
                        <OceanInput value={ecoLocation} onChange={(e) => setEcoLocation(e.target.value)} />
                      </OceanField>
                      <OceanField label="رده‌بندی حساب (Classification)">
                        <OceanSelect
                          value={ecoClass}
                          onValueChange={(v) => setEcoClass(v as CRMCompanyProfileExtension['classification'])}
                          options={(Object.keys(COMPANY_CLASS_LABELS) as CRMCompanyProfileExtension['classification'][]).map(
                            (k) => ({ value: k, label: COMPANY_CLASS_LABELS[k] })
                          )}
                        />
                      </OceanField>
                      <OceanField label="وضعیت مشتری (Customer Status)">
                        <OceanSelect
                          value={ecoStatus}
                          onValueChange={(v) => setEcoStatus(v as CRMCompanyProfileExtension['customerStatus'])}
                          options={(Object.keys(COMPANY_STATUS_LABELS) as CRMCompanyProfileExtension['customerStatus'][]).map(
                            (k) => ({ value: k, label: COMPANY_STATUS_LABELS[k] })
                          )}
                        />
                      </OceanField>
                      <OceanField label="مالک حساب">
                        <OceanSelect
                          value={ecoOwnerId}
                          onValueChange={setEcoOwnerId}
                          options={crm.eligibleUsers.map((u) => ({ value: u.userId, label: u.fullName }))}
                        />
                      </OceanField>
                      <OceanField label="ارجاع اختیاری به طرف حساب مالی (FinancialParty)">
                        <OceanSelect
                          value={ecoFinPartyId}
                          onValueChange={setEcoFinPartyId}
                          options={[
                            { value: '', label: 'بدون اتصال به طرف حساب مالی' },
                            ...v2.financeParties.map((fp) => ({ value: fp.id, label: fp.displayName })),
                          ]}
                        />
                      </OceanField>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[var(--tadbir-glass-surface)] px-3 py-2 border border-[var(--ocean-border-subtle)]">
                      <span className="text-[12px]">قفل مالک دستی (جلوگیری از بازنویسی توسط قواعد خودکار)</span>
                      <ToggleSwitch checked={ecoOwnerLocked} onChange={setEcoOwnerLocked} ariaLabel="قفل مالک شرکت" />
                    </div>
                    <div className="flex justify-end gap-2">
                      <OceanButton size="sm" variant="secondary" onClick={() => setEditCompanyMode(false)}>
                        انصراف
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          const r = v2.updateCompanyProfile({
                            companyId: selectedCompany.id,
                            name: ecoName,
                            industry: ecoIndustry,
                            website: ecoWebsite,
                            location: ecoLocation,
                            classification: ecoClass,
                            customerStatus: ecoStatus,
                            ownerUserId: ecoOwnerId,
                            financialPartyId: ecoFinPartyId || null,
                            ownerLocked: ecoOwnerLocked,
                          });
                          if (r.ok) setEditCompanyMode(false);
                        }}
                      >
                        ذخیره اطلاعات حساب
                      </OceanButton>
                    </div>
                  </div>
                )}

                {/* Company-to-Company Relationships with Cycle Prevention */}
                <div className="rounded-xl bg-[var(--tadbir-glass-surface)] border border-[var(--ocean-border-subtle)] p-3 space-y-2.5">
                  <p className="text-[12.5px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                    <Network className="w-4 h-4 text-[#2563EB]" />
                    <span>روابط سلسله‌مراتبی و تجاری بین شرکت‌ها (با محافظت ضد چرخه)</span>
                  </p>
                  <div className="space-y-1.5">
                    {v2.companyRelationships
                      .filter((r) => r.fromCompanyId === selectedCompany.id || r.toCompanyId === selectedCompany.id)
                      .map((rel) => {
                        const fromCo = crm.wsCompanies.find((c) => c.id === rel.fromCompanyId);
                        const toCo = crm.wsCompanies.find((c) => c.id === rel.toCompanyId);
                        return (
                          <div
                            key={rel.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--ocean-surface-muted)] px-3 py-1.5 text-[12px]"
                          >
                            <span>
                              <strong>{fromCo?.name ?? rel.fromCompanyId}</strong> →{' '}
                              <span className="text-[#2563EB] font-semibold">
                                {COMPANY_RELATION_LABELS[rel.relationType]}
                              </span>{' '}
                              → <strong>{toCo?.name ?? rel.toCompanyId}</strong>
                            </span>
                            {rel.notes && <span className="text-[11px] text-[var(--ocean-ink-muted)]">{rel.notes}</span>}
                          </div>
                        );
                      })}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                    <OceanSelect
                      value={coRelKind}
                      onValueChange={(v) => setCoRelKind(v as CRMCompanyRelationKind)}
                      options={(Object.keys(COMPANY_RELATION_LABELS) as CRMCompanyRelationKind[]).map((k) => ({
                        value: k,
                        label: COMPANY_RELATION_LABELS[k],
                      }))}
                    />
                    <OceanSelect
                      value={coRelTargetId}
                      onValueChange={setCoRelTargetId}
                      options={[
                        { value: '', label: 'شرکت مرتبط...' },
                        ...crm.wsActiveCompanies
                          .filter((c) => c.id !== selectedCompany.id)
                          .map((c) => ({ value: c.id, label: c.name })),
                      ]}
                    />
                    <OceanInput
                      value={coRelNotes}
                      onChange={(e) => setCoRelNotes(e.target.value)}
                      placeholder="توضیح رابطه..."
                    />
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      disabled={!v2.hasPermission('manage_companies') || !coRelTargetId}
                      onClick={() => {
                        const r = v2.addCompanyRelationship({
                          fromCompanyId: selectedCompany.id,
                          toCompanyId: coRelTargetId,
                          relationType: coRelKind,
                          notes: coRelNotes,
                        });
                        if (r.ok) {
                          setCoRelTargetId('');
                          setCoRelNotes('');
                        }
                      }}
                    >
                      ثبت رابطه شرکتی
                    </OceanButton>
                  </div>
                </div>
              </OceanPanel>

              <OceanPanel className="xl:col-span-5 p-4 space-y-3">
                <h4 className="text-[14px] font-bold text-[var(--ocean-ink)]">خط زمانی ۳۶۰ شرکت</h4>
                {companyTimeline.length === 0 ? (
                  <p className="text-[12px] text-[var(--ocean-ink-muted)] py-6 text-center">
                    هنوز رویدادی برای این شرکت ثبت نشده است.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[460px] overflow-y-auto pl-1">
                    {companyTimeline.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 space-y-1 text-[12px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--ocean-ink)]">{entry.title}</span>
                          <span className="text-[10.5px] text-[var(--ocean-ink-muted)]">{entry.occurredAt}</span>
                        </div>
                        <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">{entry.detail}</p>
                      </div>
                    ))}
                  </div>
                )}
              </OceanPanel>
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 3: GROUPS, CATEGORIES & TAGS ==================== */}
      {subTab === 'groups_categories' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <OceanPanel className="xl:col-span-6 p-4 space-y-4">
            <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#2563EB]" />
              <span>گروه‌های مخاطبان (Contact Groups)</span>
            </h3>
            <div className="space-y-2">
              {v2.contactGroups.map((g) => (
                <div
                  key={g.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex items-center justify-between gap-2 text-[12px]"
                >
                  <div>
                    <p className="font-bold text-[var(--ocean-ink)]">{g.name}</p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)]">{g.description || 'بدون توضیح'}</p>
                  </div>
                  <OceanStatusBadge tone="info" label={`${toPersianDigits(g.contactIds.length)} عضو`} />
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-2.5">
              <p className="text-[12.5px] font-bold text-[var(--ocean-ink)]">ساخت گروه مخاطب جدید</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <OceanInput value={grpName} onChange={(e) => setGrpName(e.target.value)} placeholder="نام گروه (مثلاً مشتریان کلیدی تهران)" />
                <OceanInput value={grpDesc} onChange={(e) => setGrpDesc(e.target.value)} placeholder="توضیح کاربرد گروه..." />
              </div>
              <div className="flex flex-wrap gap-3 max-h-28 overflow-y-auto py-1">
                {crm.wsActiveContacts.map((c) => (
                  <Checkbox
                    key={c.id}
                    size="sm"
                    label={c.displayName}
                    checked={grpContactIds.includes(c.id)}
                    onChange={(checked) =>
                      setGrpContactIds((prev) =>
                        checked ? [...prev.filter((x) => x !== c.id), c.id] : prev.filter((x) => x !== c.id)
                      )
                    }
                  />
                ))}
              </div>
              <OceanButton
                size="sm"
                variant="primary"
                disabled={!grpName.trim()}
                onClick={() => {
                  const r = v2.createContactGroup({ name: grpName, description: grpDesc, contactIds: grpContactIds });
                  if (r.ok) {
                    setGrpName('');
                    setGrpDesc('');
                    setGrpContactIds([]);
                  }
                }}
              >
                ایجاد گروه مخاطب
              </OceanButton>
            </div>
          </OceanPanel>

          <OceanPanel className="xl:col-span-6 p-4 space-y-4">
            <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-[#2563EB]" />
              <span>دسته‌بندی‌های مشتری (Customer Categories)</span>
            </h3>
            <div className="space-y-2">
              {v2.customerCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex items-center justify-between gap-2 text-[12px]"
                >
                  <div>
                    <p className="font-bold text-[var(--ocean-ink)]">
                      {cat.name} <span className="font-mono text-[11px] text-[var(--ocean-ink-muted)]">({cat.code})</span>
                    </p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)]">{cat.description}</p>
                  </div>
                  <OceanStatusBadge
                    tone="neutral"
                    label={cat.entityScope === 'both' ? 'مخاطب و شرکت' : cat.entityScope === 'contact' ? 'مخاطب' : 'شرکت'}
                  />
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-2.5">
              <p className="text-[12.5px] font-bold text-[var(--ocean-ink)]">تعریف دسته‌بندی مشتری جدید</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <OceanInput value={catCode} onChange={(e) => setCatCode(e.target.value)} placeholder="کد (مثلاً VIP)" dir="ltr" />
                <OceanInput value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="نام دسته‌بندی" />
                <OceanSelect
                  value={catScope}
                  onValueChange={(v) => setCatScope(v as 'contact' | 'company' | 'both')}
                  options={[
                    { value: 'both', label: 'مخاطب و شرکت' },
                    { value: 'contact', label: 'فقط مخاطبان' },
                    { value: 'company', label: 'فقط شرکت‌ها' },
                  ]}
                />
              </div>
              <OceanInput value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="توضیحات..." />
              <OceanButton
                size="sm"
                variant="primary"
                disabled={!catName.trim()}
                onClick={() => {
                  const r = v2.createCustomerCategory({ code: catCode, name: catName, entityScope: catScope, description: catDesc });
                  if (r.ok) {
                    setCatCode('');
                    setCatName('');
                    setCatDesc('');
                  }
                }}
              >
                ثبت دسته‌بندی
              </OceanButton>
            </div>
          </OceanPanel>
        </div>
      )}

      {/* ==================== SUB-TAB 4: DUPLICATES & MERGE REVIEW ==================== */}
      {subTab === 'duplicates_merge' && (
        <OceanPanel className="p-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                <GitMerge className="w-4 h-4 text-amber-600" />
                <span>شناسایی رکوردهای تکراری و بررسی صریح ادغام (CRM 2.0 Merge)</span>
              </h3>
              <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-1">
                ادغام هرگز به‌صورت خودکار صرفاً بر اساس تشابه نام انجام نمی‌شود. پس از تعیین رکورد ماندگار و حل تعارض فیلدها، تمامی سرنخ‌ها، فرصت‌ها، ذی‌نفعان، راه‌های ارتباطی، فعالیت‌ها، پرونده‌های خدمات و یادداشت‌ها بدون یتیم‌شدن منتقل می‌شوند.
              </p>
            </div>
          </div>

          {crm.contactDuplicates.length === 0 ? (
            <OceanEmptyState
              title="رکورد مخاطب تکراری شناسایی نشد"
              description="داده‌های مخاطبان این فضای کاری در حال حاضر فاقد تکراری دقیق یا مشابه هستند."
            />
          ) : (
            <div className="space-y-2.5">
              {crm.contactDuplicates.map((dup) => {
                const a = crm.wsContacts.find((c) => c.id === dup.primaryId);
                const b = crm.wsContacts.find((c) => c.id === dup.duplicateId);
                if (!a || !b) return null;
                return (
                  <div
                    key={dup.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 p-3.5 text-[12.5px]"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-[var(--ocean-ink)]">
                        {a.displayName} ↔ {b.displayName}
                      </div>
                      <p className="text-[11.5px] text-amber-800 dark:text-amber-300">
                        {dup.strength === 'exact_match' ? 'تطابق دقیق' : 'تشابه احتمالی (نیازمند بررسی انسانی)'}:{' '}
                        {dup.reasons.join(' · ')}
                      </p>
                    </div>
                    <OceanButton
                      size="sm"
                      variant="primary"
                      disabled={!v2.hasPermission('merge_contacts')}
                      onClick={() => {
                        setMergeChoices({});
                        setMergePair({ primaryId: a.id, duplicateId: b.id });
                      }}
                    >
                      بررسی تعارض‌ها و ادغام امن
                    </OceanButton>
                  </div>
                );
              })}
            </div>
          )}

          {crm.companyDuplicates.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-[var(--ocean-border-subtle)]">
              <p className="text-[13px] font-bold text-[var(--ocean-ink)]">شرکت‌های تکراری احتمالی</p>
              {crm.companyDuplicates.map((dup) => {
                const a = crm.wsCompanies.find((c) => c.id === dup.primaryId);
                const b = crm.wsCompanies.find((c) => c.id === dup.duplicateId);
                if (!a || !b) return null;
                return (
                  <div
                    key={dup.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ocean-border-subtle)] px-3 py-2 text-[12px]"
                  >
                    <span>
                      <strong>{a.name}</strong> ↔ <strong>{b.name}</strong> ({dup.reasons.join(' · ')})
                    </span>
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      disabled={!v2.hasPermission('merge_contacts')}
                      onClick={() => crm.mergeCompanies(a.id, b.id)}
                    >
                      ادغام شرکت در «{a.name}»
                    </OceanButton>
                  </div>
                );
              })}
            </div>
          )}
        </OceanPanel>
      )}

      {/* Conflict-Resolved Contact Merge Dialog */}
      <OceanDialog
        open={Boolean(mergeData)}
        onClose={() => setMergePair(null)}
        title="بررسی صریح تعارض‌ها و ادغام مخاطبان (CRM 2.0)"
        description="رکورد اول به‌عنوان مخاطب ماندگار (Surviving) حفظ و رکورد دوم به وضعیت ادغام‌شده (Merged) منتقل می‌شود."
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setMergePair(null)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              onClick={() => {
                if (!mergeData) return;
                const choices: CRMFieldConflictChoice[] = mergeData.conflicts.map((c) => ({
                  field: c.field,
                  chosenSource: mergeChoices[c.field] ?? 'surviving',
                }));
                const r = v2.mergeContactsV2(mergeData.surviving.id, mergeData.merged.id, choices);
                if (r.ok) {
                  setMergePair(null);
                  setMergeChoices({});
                  setSelectedContactId(mergeData.surviving.id);
                }
              }}
            >
              تأیید و اجرای ادغام کامل
            </OceanButton>
          </>
        }
      >
        {mergeData && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
              <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3">
                <p className="font-bold text-emerald-700 dark:text-emerald-300">رکورد ماندگار (Surviving)</p>
                <p className="font-semibold mt-1">{mergeData.surviving.displayName}</p>
                <p className="text-[11px] text-[var(--ocean-ink-muted)]">{mergeData.surviving.jobTitle || 'بدون سمت'}</p>
              </div>
              <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3">
                <p className="font-bold text-amber-700 dark:text-amber-300">رکورد ادغام‌شونده (Merged)</p>
                <p className="font-semibold mt-1">{mergeData.merged.displayName}</p>
                <p className="text-[11px] text-[var(--ocean-ink-muted)]">{mergeData.merged.jobTitle || 'بدون سمت'}</p>
              </div>
            </div>
            {mergeData.conflicts.length === 0 ? (
              <p className="text-[12.5px] text-emerald-700 dark:text-emerald-300">
                هیچ تعارض مقداری بین فیلدهای اصلی وجود ندارد؛ تمامی روابط و سوابق به‌صورت امن تجمیع می‌شوند.
              </p>
            ) : (
              <div className="space-y-2">
                <p className="text-[12.5px] font-bold text-[var(--ocean-ink)]">انتخاب مقدار معتبر برای فیلدهای متعارض:</p>
                {mergeData.conflicts.map((cf) => (
                  <div
                    key={cf.field}
                    className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2 rounded-xl border border-[var(--ocean-border-subtle)] p-2.5 text-[12px]"
                  >
                    <span className="font-semibold">{cf.label}</span>
                    <OceanSelect
                      className="sm:col-span-2"
                      value={mergeChoices[cf.field] ?? 'surviving'}
                      onValueChange={(v) =>
                        setMergeChoices((prev) => ({ ...prev, [cf.field]: v as 'surviving' | 'merged' }))
                      }
                      options={[
                        { value: 'surviving', label: `حفظ رکورد ماندگار: ${cf.survivingValue || '—'}` },
                        { value: 'merged', label: `جایگزینی از رکورد دوم: ${cf.mergedValue || '—'}` },
                      ]}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </OceanDialog>
    </div>
  );
};
