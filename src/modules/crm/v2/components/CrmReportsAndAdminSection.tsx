import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  FileJson,
  History,
  Lock,
  Plus,
  Settings,
  ShieldCheck,
  Sliders,
  Target,
  Upload,
  Wallet,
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
import { OceanDataTable, type OceanColumn } from '../../../../shared/ocean-ui/OceanDataTable';
import { Checkbox } from '../../../../components/ui/Checkbox';
import { ToggleSwitch } from '../../../../components/ui/ToggleSwitch';
import type { CRMAuditEvent, CRMCustomFieldType, CRMEntityType } from '../../types';
import {
  CRM_PERMISSION_LABELS,
  type CRMAssignmentStrategy,
  type CRMPermissionKey,
  type CRMSalesTargetMetric,
  type CRMSalesTargetScope,
} from '../types';
import type { UseCrmV2Return } from '../useCrmV2';
import {
  CrmCustomReportBuilderPanel,
  CrmReportExportAndSharePanel,
} from './CrmCustomReportsAndSharePanels';
import {
  CrmApiWebhooksQueuePanel,
  CrmAutomationRulesPanel,
  CrmFormLayoutDesignerPanel,
  CrmTemplatesManagerPanel,
} from './CrmAutomationTemplatesLayoutApiPanels';

/* =================================================================================
 * GROUP H — COMPREHENSIVE 19-METRIC REPORTS, ANALYTICS & SALES TARGETS
 * ================================================================================= */

export const CrmReportsSection: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext, targetProgressList } = v2;
  const [reportTab, setReportTab] = useState<'overview_reports' | 'custom_builder' | 'export_share'>('overview_reports');
  const [ownerFilter, setOwnerFilter] = useState<string>('');
  const [pipelineFilter, setPipelineFilter] = useState<string>('');

  // Create Sales Target form
  const [showTargetForm, setShowTargetForm] = useState(false);
  const [tName, setTName] = useState('');
  const [tScope, setTScope] = useState<CRMSalesTargetScope>('workspace');
  const [tOwnerId, setTOwnerId] = useState('');
  const [tMetric, setTMetric] = useState<CRMSalesTargetMetric>('won_deal_value');
  const [tPeriod, setTPeriod] = useState('2026-Q4');
  const [tValue, setTValue] = useState('200000000');

  const rep = useMemo(
    () =>
      v2.computeFilteredReport({
        ownerUserId: ownerFilter || undefined,
        pipelineId: pipelineFilter || undefined,
      }),
    [v2, ownerFilter, pipelineFilter]
  );

  return (
    <div className="space-y-5">
      <OceanSegmentedTabs
        wrap
        activeId={reportTab}
        onChange={(id) => setReportTab(id as typeof reportTab)}
        tabs={[
          { id: 'overview_reports', label: 'تحلیل عملکرد، پیش‌بینی و اهداف' },
          { id: 'custom_builder', label: 'گزارش‌ساز سفارشی', count: ext.customReports.length },
          { id: 'export_share', label: 'خروجی CSV/JSON و اشتراک‌گذاری', count: ext.sharedReportLinks.length },
        ]}
      />

      {reportTab === 'custom_builder' && <CrmCustomReportBuilderPanel v2={v2} />}
      {reportTab === 'export_share' && <CrmReportExportAndSharePanel v2={v2} />}

      {reportTab === 'overview_reports' && (
        <>
      {/* Custom Report Filters Bar */}
      <OceanPanel className="p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-56">
            <OceanField label="فیلتر بر اساس کارشناس / مالک">
              <OceanSelect
                value={ownerFilter}
                onValueChange={setOwnerFilter}
                options={[
                  { value: '', label: 'همه اعضای فضای کاری' },
                  ...crm.eligibleUsers.map((u) => ({ value: u.userId, label: u.fullName })),
                ]}
              />
            </OceanField>
          </div>
          <div className="w-56">
            <OceanField label="فیلتر بر اساس پایپ‌لاین فروش">
              <OceanSelect
                value={pipelineFilter}
                onValueChange={setPipelineFilter}
                options={[
                  { value: '', label: 'همه پایپ‌لاین‌ها' },
                  ...crm.wsPipelines.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
            </OceanField>
          </div>
          {(ownerFilter || pipelineFilter) && (
            <OceanButton
              size="sm"
              variant="secondary"
              onClick={() => {
                setOwnerFilter('');
                setPipelineFilter('');
              }}
            >
              پاک‌کردن فیلترها
            </OceanButton>
          )}
        </div>
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!v2.hasPermission('manage_crm_settings')}
          onClick={() => setShowTargetForm((s) => !s)}
        >
          <Target className="w-3.5 h-3.5" />
          <span>{showTargetForm ? 'بستن فرم هدف فروش' : 'تعریف هدف فروش (Sales Target)'}</span>
        </OceanButton>
      </OceanPanel>

      {/* Finance vs CRM Commercial Boundary Card */}
      <OceanPanel className="p-4 space-y-3 border-indigo-200/80 dark:border-indigo-900/70 bg-indigo-50/30 dark:bg-indigo-950/20">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-indigo-600" />
            <span>مقایسه شفاف پیش‌بینی فروش CRM با درآمد و وصول واقعی ماژول مالی (فقط خواندنی)</span>
          </h3>
          <OceanStatusBadge tone="info" label="ماژول مالی مرجع نهایی حسابداری است" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3">
          <OceanWidget className="p-3">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">پایپ‌لاین باز CRM</p>
            <p className="text-[14.5px] font-bold tabular-nums mt-1">{formatToman(rep.openPipelineValueToman)}</p>
          </OceanWidget>
          <OceanWidget className="p-3">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">پیش‌بینی وزنی CRM</p>
            <p className="text-[14.5px] font-bold tabular-nums text-[#2563EB] mt-1">
              {formatToman(rep.weightedForecastToman)}
            </p>
          </OceanWidget>
          <OceanWidget className="p-3">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">ارزش معاملات برنده‌شده</p>
            <p className="text-[14.5px] font-bold tabular-nums text-[var(--tadbir-success-fg)] mt-1">
              {formatToman(rep.wonDealValueToman)}
            </p>
          </OceanWidget>
          <OceanWidget className="p-3">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">پیشنهادهای پذیرفته‌شده</p>
            <p className="text-[14.5px] font-bold tabular-nums mt-1">{formatToman(rep.acceptedProposalTotalToman)}</p>
          </OceanWidget>
          <OceanWidget className="p-3 border-emerald-200 dark:border-emerald-800">
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">درآمد شناسایی‌شده (مالی)</p>
            <p className="text-[14.5px] font-bold tabular-nums mt-1">{formatToman(rep.financeRecognizedRevenueToman)}</p>
          </OceanWidget>
          <OceanWidget className="p-3 border-emerald-200 dark:border-emerald-800">
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">وصول نقدی (مالی)</p>
            <p className="text-[14.5px] font-bold tabular-nums mt-1">{formatToman(rep.financeCashCollectedToman)}</p>
          </OceanWidget>
        </div>
      </OceanPanel>

      {/* Core Ratios & Cycle KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <OceanWidget className="p-3">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">نرخ صلاحیت‌سنجی سرنخ</p>
          <p className="text-[18px] font-bold tabular-nums mt-1">
            {rep.qualificationRatePercent !== null ? `${toPersianDigits(rep.qualificationRatePercent)}٪` : '—'}
          </p>
        </OceanWidget>
        <OceanWidget className="p-3">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">نرخ تبدیل سرنخ به فرصت</p>
          <p className="text-[18px] font-bold tabular-nums text-[#2563EB] mt-1">
            {rep.leadConversionRatePercent !== null ? `${toPersianDigits(rep.leadConversionRatePercent)}٪` : '—'}
          </p>
        </OceanWidget>
        <OceanWidget className="p-3">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">نرخ برد / شکست</p>
          <p className="text-[16px] font-bold tabular-nums mt-1">
            <span className="text-emerald-600">{rep.winRatePercent !== null ? `${toPersianDigits(rep.winRatePercent)}٪` : '—'}</span>
            {' / '}
            <span className="text-rose-600">{rep.lossRatePercent !== null ? `${toPersianDigits(rep.lossRatePercent)}٪` : '—'}</span>
          </p>
        </OceanWidget>
        <OceanWidget className="p-3">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">میانگین چرخه فروش</p>
          <p className="text-[18px] font-bold tabular-nums mt-1">
            {rep.averageSalesCycleDays !== null ? `${toPersianDigits(rep.averageSalesCycleDays)} روز` : '—'}
          </p>
        </OceanWidget>
        <OceanWidget className="p-3">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">نرخ پذیرش پیشنهاد فروش</p>
          <p className="text-[18px] font-bold tabular-nums mt-1">
            {rep.proposalAcceptanceRatePercent !== null ? `${toPersianDigits(rep.proposalAcceptanceRatePercent)}٪` : '—'}
          </p>
        </OceanWidget>
        <OceanWidget className="p-3">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">نرخ ماندگاری مشتریان</p>
          <p className="text-[18px] font-bold tabular-nums text-emerald-600 mt-1">
            {rep.customerRetention.retentionRatePercent !== null
              ? `${toPersianDigits(rep.customerRetention.retentionRatePercent)}٪`
              : '—'}
          </p>
        </OceanWidget>
      </div>

      {/* Extended Commercial, Service CSAT/NPS & Contracts Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <OceanWidget className="p-3">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">قراردادهای فعال و در آستانه انقضا</p>
          <p className="text-[16px] font-bold tabular-nums mt-1">
            {toPersianDigits(ext.contracts.filter((c) => c.status === 'active').length)} فعال ·{' '}
            <span className="text-amber-600">
              {toPersianDigits(ext.contracts.filter((c) => c.status === 'expiring_soon').length)} نزدیک به انقضا
            </span>
          </p>
        </OceanWidget>
        <OceanWidget className="p-3">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">ارزش سفارش‌های فروش ثبت‌شده</p>
          <p className="text-[16px] font-bold tabular-nums text-[#2563EB] mt-1">
            {formatToman(ext.salesOrders.reduce((acc, o) => acc + (o.status !== 'cancelled' ? o.totalToman : 0), 0))}
          </p>
        </OceanWidget>
        <OceanWidget className="p-3">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">شاخص رضایت خدمات مشتری (CSAT / NPS)</p>
          <p className="text-[16px] font-bold tabular-nums text-emerald-600 mt-1">
            {ext.caseSatisfactionSummary.avgCsat !== null
              ? `CSAT ${toPersianDigits(ext.caseSatisfactionSummary.avgCsat)} از ۵ · NPS ${toPersianDigits(ext.caseSatisfactionSummary.npsScore ?? 0)}`
              : 'بدون نظر ثبت‌شده'}
          </p>
        </OceanWidget>
      </div>

      {/* Create Sales Target Inline Workbench */}
      {showTargetForm && (
        <OceanPanel className="p-4 space-y-3 border-[#2563EB]/40 bg-blue-50/20 dark:bg-blue-950/10">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">تعریف هدف فروش جدید</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <OceanField label="عنوان هدف" required>
              <OceanInput value={tName} onChange={(e) => setTName(e.target.value)} placeholder="مثلاً هدف فروش فصل زمستان" />
            </OceanField>
            <OceanField label="دامنه هدف">
              <OceanSelect
                value={tScope}
                onValueChange={(v) => setTScope(v as CRMSalesTargetScope)}
                options={[
                  { value: 'workspace', label: 'کل فضای کاری' },
                  { value: 'individual', label: 'فردی (کارشناس فروش)' },
                  { value: 'team', label: 'تیمی' },
                ]}
              />
            </OceanField>
            <OceanField label="سنجه هدف (Metric)">
              <OceanSelect
                value={tMetric}
                onValueChange={(v) => setTMetric(v as CRMSalesTargetMetric)}
                options={[
                  { value: 'won_deal_value', label: 'ارزش معاملات برنده‌شده (تومان)' },
                  { value: 'open_pipeline_value', label: 'ارزش پایپ‌لاین باز (تومان)' },
                  { value: 'lead_conversions', label: 'تعداد سرنخ‌های تبدیل‌شده' },
                  { value: 'completed_activities', label: 'تعداد فعالیت‌های تکمیل‌شده' },
                ]}
              />
            </OceanField>
            {tScope === 'individual' && (
              <OceanField label="کارشناس هدف">
                <OceanSelect
                  value={tOwnerId}
                  onValueChange={setTOwnerId}
                  options={crm.eligibleUsers.map((u) => ({ value: u.userId, label: u.fullName }))}
                />
              </OceanField>
            )}
            <OceanField label="دوره زمانی">
              <OceanInput value={tPeriod} onChange={(e) => setTPeriod(e.target.value)} placeholder="2026-Q4" dir="ltr" />
            </OceanField>
            <OceanField label="مقدار هدف">
              <OceanInput type="number" value={tValue} onChange={(e) => setTValue(e.target.value)} dir="ltr" />
            </OceanField>
          </div>
          <div className="flex justify-end gap-2">
            <OceanButton size="sm" variant="secondary" onClick={() => setShowTargetForm(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              size="sm"
              variant="primary"
              onClick={() => {
                const r = v2.createSalesTarget({
                  name: tName,
                  scope: tScope,
                  ownerUserId: tScope === 'individual' ? tOwnerId || crm.eligibleUsers[0]?.userId : null,
                  metric: tMetric,
                  periodLabel: tPeriod,
                  periodStart: '2026-01-01',
                  periodEnd: '2026-12-31',
                  targetValue: Number(tValue) || 0,
                });
                if (r.ok) {
                  setTName('');
                  setShowTargetForm(false);
                }
              }}
            >
              ثبت هدف فروش
            </OceanButton>
          </div>
        </OceanPanel>
      )}

      {/* Stage Aging & Loss Reasons */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <OceanPanel className="xl:col-span-7 p-4 space-y-3">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-[#2563EB]" />
            <span>تحلیل قیف فروش، ارزش وزنی و عمر ماندگاری مراحل (Stage Aging)</span>
          </h3>
          <div className="overflow-x-auto rounded-xl border border-[var(--ocean-border-subtle)]">
            <table className="w-full text-[12px] text-right">
              <thead className="bg-[var(--ocean-surface-muted)] text-[var(--ocean-ink-muted)]">
                <tr>
                  <th className="px-3 py-2 font-semibold">مرحله</th>
                  <th className="px-3 py-2 font-semibold">تعداد</th>
                  <th className="px-3 py-2 font-semibold">ارزش کل</th>
                  <th className="px-3 py-2 font-semibold">ارزش وزنی</th>
                  <th className="px-3 py-2 font-semibold">میانگین ماندگاری</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
                {rep.opportunitiesByStage.map((st) => (
                  <tr key={st.stageId} className="bg-[var(--tadbir-glass-surface)]">
                    <td className="px-3 py-2 font-semibold text-[var(--ocean-ink)]">
                      {formatCrmStageDisplayName(st.stageName)}
                    </td>
                    <td className="px-3 py-2 tabular-nums">{toPersianDigits(st.count)}</td>
                    <td className="px-3 py-2 tabular-nums">{formatToman(st.valueToman)}</td>
                    <td className="px-3 py-2 tabular-nums font-bold text-[#2563EB]">{formatToman(st.weightedValueToman)}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {st.avgAgingDays !== null ? `${toPersianDigits(st.avgAgingDays)} روز` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </OceanPanel>

        <OceanPanel className="xl:col-span-5 p-4 space-y-4">
          <div className="space-y-2">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">تحلیل دلایل شکست معاملات (Loss Reasons)</h3>
            {rep.lossReasonsBreakdown.length === 0 ? (
              <p className="text-[12px] text-[var(--ocean-ink-muted)]">معامله ازدست‌رفته‌ای در این بازه ثبت نشده است.</p>
            ) : (
              <div className="space-y-1.5">
                {rep.lossReasonsBreakdown.map((lr) => (
                  <div
                    key={lr.reason}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2 text-[12px]"
                  >
                    <span className="font-medium text-[var(--ocean-ink)]">{lr.reason}</span>
                    <span className="tabular-nums text-rose-600 font-bold">
                      {toPersianDigits(lr.count)} معامله ({formatToman(lr.valueToman)})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-3 border-t border-[var(--ocean-border-subtle)]">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">تحقق اهداف فروش</h3>
            {targetProgressList.map(({ target, actualValue, attainmentPercent }) => (
              <div key={target.id} className="space-y-1 text-[12px]">
                <div className="flex justify-between">
                  <span className="font-semibold">{target.name}</span>
                  <span className="font-bold tabular-nums text-[#2563EB]">
                    {attainmentPercent !== null ? `${toPersianDigits(attainmentPercent)}٪` : '—'}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--ocean-surface-muted)] overflow-hidden">
                  <div className="h-full bg-[#2563EB] rounded-full" style={{ width: `${Math.min(100, attainmentPercent ?? 0)}%` }} />
                </div>
                <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                  فعلی: {toPersianDigits(actualValue.toLocaleString('en-US'))} / هدف: {toPersianDigits(target.targetValue.toLocaleString('en-US'))}
                </p>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>

      {/* Salesperson Performance Leaderboard */}
      <OceanPanel className="p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">عملکرد کارشناسان فروش (Salesperson Performance)</h3>
        <div className="overflow-x-auto rounded-xl border border-[var(--ocean-border-subtle)]">
          <table className="w-full text-[12px] text-right">
            <thead className="bg-[var(--ocean-surface-muted)] text-[var(--ocean-ink-muted)]">
              <tr>
                <th className="px-3 py-2 font-semibold">کارشناس</th>
                <th className="px-3 py-2 font-semibold">سرنخ‌ها</th>
                <th className="px-3 py-2 font-semibold">فرصت‌های باز</th>
                <th className="px-3 py-2 font-semibold">پایپ‌لاین وزنی</th>
                <th className="px-3 py-2 font-semibold">ارزش برنده‌شده</th>
                <th className="px-3 py-2 font-semibold">فعالیت تکمیل‌شده</th>
                <th className="px-3 py-2 font-semibold">معوق</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
              {rep.salespersonPerformance.map((sp) => (
                <tr key={sp.ownerUserId} className="bg-[var(--tadbir-glass-surface)]">
                  <td className="px-3 py-2 font-semibold text-[var(--ocean-ink)]">{sp.ownerName}</td>
                  <td className="px-3 py-2 tabular-nums">{toPersianDigits(sp.leadsCount)}</td>
                  <td className="px-3 py-2 tabular-nums">{toPersianDigits(sp.openOppsCount)}</td>
                  <td className="px-3 py-2 tabular-nums text-[#2563EB] font-bold">{formatToman(sp.weightedPipelineToman)}</td>
                  <td className="px-3 py-2 tabular-nums text-emerald-600 font-bold">{formatToman(sp.wonValueToman)}</td>
                  <td className="px-3 py-2 tabular-nums">{toPersianDigits(sp.completedActivities)}</td>
                  <td className="px-3 py-2 tabular-nums text-rose-600">{toPersianDigits(sp.overdueActivities)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </OceanPanel>
        </>
      )}
    </div>
  );
};

/* =================================================================================
 * GROUP I — CRM ADMINISTRATION, RULES, PERMISSIONS, IMPORT/EXPORT & MIGRATION AUDIT
 * ================================================================================= */

export const CrmAdminSection: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, settings, migrationReport } = v2;
  const [subTab, setSubTab] = useState<string>('settings_rules');

  // Assignment Rule form
  const [arName, setArName] = useState('');
  const [arEntity, setArEntity] = useState<'lead' | 'opportunity' | 'service_case'>('lead');
  const [arStrategy, setArStrategy] = useState<CRMAssignmentStrategy>('round_robin');
  const [arUserIds, setArUserIds] = useState<string[]>(crm.eligibleUsers.map((u) => u.userId));
  const [arRespectLock, setArRespectLock] = useState(true);

  // Qualification Criterion form
  const [qcCode, setQcCode] = useState('');
  const [qcLabel, setQcLabel] = useState('');
  const [qcWeight, setQcWeight] = useState('15');
  const [qcRequired, setQcRequired] = useState(false);

  // Custom Field form
  const [cfEntity, setCfEntity] = useState<CRMEntityType>('contact');
  const [cfKey, setCfKey] = useState('');
  const [cfLabel, setCfLabel] = useState('');
  const [cfType, setCfType] = useState<CRMCustomFieldType>('text');

  // Import/Export state
  const [importText, setImportText] = useState(
    'firstName,lastName,email,phone,jobTitle,companyName\nسارا,محمودی,sara.mahmoudi@demo.ir,09120007788,مدیر بازاریابی,نوین پردازش'
  );
  const [importPreview, setImportPreview] = useState<ReturnType<typeof crm.previewContactsImport> | null>(null);
  const [exportJson, setExportJson] = useState('');

  const auditColumns: OceanColumn<CRMAuditEvent>[] = [
    {
      id: 'time',
      label: 'تاریخ',
      render: (e) => <span className="text-[11.5px] tabular-nums">{e.timestamp}</span>,
    },
    {
      id: 'actor',
      label: 'کاربر',
      render: (e) => <span className="font-semibold text-[12px]">{e.actorName}</span>,
    },
    {
      id: 'action',
      label: 'عملیات',
      render: (e) => <OceanStatusBadge tone="info" label={`${e.entityType} / ${e.action}`} />,
    },
    {
      id: 'summary',
      label: 'شرح رویداد',
      render: (e) => <span className="text-[12px] text-[var(--ocean-ink-secondary)]">{e.summary}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <OceanSegmentedTabs
        wrap
        activeId={subTab}
        onChange={setSubTab}
        tabs={[
          { id: 'settings_rules', label: 'تنظیمات و قواعد تخصیص' },
          { id: 'automation_notifications', label: 'اتوماسیون و اعلان‌ها', count: v2.ext.automationRules.length },
          { id: 'templates', label: 'قالب‌های پیام و اسناد', count: v2.ext.messageTemplates.length },
          { id: 'form_layouts', label: 'طراح چیدمان فرم‌ها' },
          { id: 'fields_catalogs', label: 'فیلدهای سفارشی و کاتالوگ‌ها', count: crm.wsCustomFieldDefs.length },
          { id: 'api_webhooks_queue', label: 'API، وب‌هوک و صف پیام' },
          { id: 'permissions', label: 'مجوزهای CRM' },
          { id: 'import_export', label: 'ورود و برون‌ریزی' },
          { id: 'migration_audit', label: 'مهاجرت و ممیزی', count: crm.wsAuditEvents.length },
        ]}
      />

      {subTab === 'automation_notifications' && <CrmAutomationRulesPanel v2={v2} />}
      {subTab === 'templates' && <CrmTemplatesManagerPanel v2={v2} />}
      {subTab === 'form_layouts' && <CrmFormLayoutDesignerPanel v2={v2} />}
      {subTab === 'api_webhooks_queue' && <CrmApiWebhooksQueuePanel v2={v2} />}

      {/* Sub-tab 1: Core Settings, Assignment Rules & Qualification Criteria */}
      {subTab === 'settings_rules' && (
        <div className="space-y-4">
          <OceanPanel className="p-4 space-y-4">
            <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <Settings className="w-4 h-4 text-[#2563EB]" />
              <span>تنظیمات حاکمیتی CRM فضای کاری</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              <div className="flex items-center justify-between rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2.5">
                <span className="text-[12px]">الزام ثبت دلیل شکست</span>
                <ToggleSwitch
                  checked={settings.requireLossReasonOnLost}
                  onChange={(next) => v2.updateCrmSettings({ requireLossReasonOnLost: next })}
                  ariaLabel="الزام ثبت دلیل شکست"
                />
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2.5">
                <span className="text-[12px]">مجاز بودن بازگشایی معامله بسته</span>
                <ToggleSwitch
                  checked={settings.allowReopenClosedOpportunity}
                  onChange={(next) => v2.updateCrmSettings({ allowReopenClosedOpportunity: next })}
                  ariaLabel="مجاز بودن بازگشایی معامله بسته"
                />
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2.5">
                <span className="text-[12px]">تخصیص خودکار سرنخ‌های جدید</span>
                <ToggleSwitch
                  checked={settings.autoAssignNewLeads}
                  onChange={(next) => v2.updateCrmSettings({ autoAssignNewLeads: next })}
                  ariaLabel="تخصیص خودکار سرنخ‌های جدید"
                />
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2.5">
                <span className="text-[12px]">احترام به قفل مالک دستی</span>
                <ToggleSwitch
                  checked={settings.enforceManualOwnerLock}
                  onChange={(next) => v2.updateCrmSettings({ enforceManualOwnerLock: next })}
                  ariaLabel="احترام به قفل مالک دستی"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <OceanField label="حد نصاب قبولی صلاحیت‌سنجی سرنخ (از ۱۰۰)">
                <OceanInput
                  type="number"
                  value={String(settings.defaultQualificationPassScore)}
                  onChange={(e) =>
                    v2.updateCrmSettings({ defaultQualificationPassScore: Math.max(10, Math.min(100, Number(e.target.value) || 65)) })
                  }
                  dir="ltr"
                />
              </OceanField>
              <OceanField label="مدت اعتبار پیش‌فرض پیشنهاد فروش (روز)">
                <OceanInput
                  type="number"
                  value={String(settings.proposalDefaultValidityDays)}
                  onChange={(e) =>
                    v2.updateCrmSettings({ proposalDefaultValidityDays: Math.max(1, Number(e.target.value) || 30) })
                  }
                  dir="ltr"
                />
              </OceanField>
              <OceanField label="نرخ مالیات پیش‌فرض پیشنهاد (درصد)">
                <OceanInput
                  type="number"
                  value={String(settings.proposalDefaultTaxPercent)}
                  onChange={(e) =>
                    v2.updateCrmSettings({ proposalDefaultTaxPercent: Math.max(0, Number(e.target.value) || 10) })
                  }
                  dir="ltr"
                />
              </OceanField>
            </div>
          </OceanPanel>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Assignment Rules */}
            <OceanPanel className="xl:col-span-6 p-4 space-y-3">
              <h4 className="text-[14px] font-bold text-[var(--ocean-ink)]">قواعد تخصیص خودکار (Assignment Rules)</h4>
              <div className="space-y-2">
                {v2.assignmentRules.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 text-[12px] flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-[var(--ocean-ink)]">{r.name}</p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                        موجودیت: {r.entityType} · استراتژی: {r.strategy} · کاربران مجاز: {toPersianDigits(r.eligibleUserIds.length)}
                      </p>
                    </div>
                    <OceanStatusBadge tone={r.respectManualOwnerLock ? 'success' : 'warning'} label={r.respectManualOwnerLock ? 'حافظ قفل مالک' : 'عادی'} />
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-2.5">
                <p className="text-[12px] font-bold">تعریف قاعده تخصیص جدید</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <OceanInput value={arName} onChange={(e) => setArName(e.target.value)} placeholder="عنوان قاعده..." />
                  <OceanSelect
                    value={arEntity}
                    onValueChange={(v) => setArEntity(v as 'lead' | 'opportunity' | 'service_case')}
                    options={[
                      { value: 'lead', label: 'سرنخ‌ها (Lead)' },
                      { value: 'opportunity', label: 'فرصت‌ها (Opportunity)' },
                      { value: 'service_case', label: 'پرونده خدمات (Case)' },
                    ]}
                  />
                  <OceanSelect
                    value={arStrategy}
                    onValueChange={(v) => setArStrategy(v as CRMAssignmentStrategy)}
                    options={[
                      { value: 'round_robin', label: 'چرخشی عادلانه (Round Robin)' },
                      { value: 'source_based', label: 'بر اساس منبع' },
                      { value: 'priority_based', label: 'بر اساس اولویت' },
                    ]}
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  {crm.eligibleUsers.map((u) => (
                    <Checkbox
                      key={u.userId}
                      size="sm"
                      label={u.fullName}
                      checked={arUserIds.includes(u.userId)}
                      onChange={(checked) =>
                        setArUserIds((prev) =>
                          checked ? [...prev.filter((x) => x !== u.userId), u.userId] : prev.filter((x) => x !== u.userId)
                        )
                      }
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <Checkbox size="sm" label="احترام به قفل مالک دستی" checked={arRespectLock} onChange={setArRespectLock} />
                  <OceanButton
                    size="sm"
                    variant="primary"
                    disabled={!arName.trim() || arUserIds.length === 0}
                    onClick={() => {
                      const r = v2.createAssignmentRule({
                        name: arName,
                        entityType: arEntity,
                        strategy: arStrategy,
                        matchSourceTypes: [],
                        eligibleUserIds: arUserIds,
                        respectManualOwnerLock: arRespectLock,
                      });
                      if (r.ok) setArName('');
                    }}
                  >
                    افزودن قاعده
                  </OceanButton>
                </div>
              </div>
            </OceanPanel>

            {/* Qualification Criteria Builder */}
            <OceanPanel className="xl:col-span-6 p-4 space-y-3">
              <h4 className="text-[14px] font-bold text-[var(--ocean-ink)]">معیارهای وزنی صلاحیت‌سنجی سرنخ (Qualification Criteria)</h4>
              <div className="space-y-2">
                {v2.qualificationCriteria.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div>
                      <p className="font-bold text-[var(--ocean-ink)]">
                        {c.label} <span className="font-mono text-[11px] text-[var(--ocean-ink-muted)]">({c.code})</span>
                      </p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">وزن: {toPersianDigits(c.weightPercent)}٪</p>
                    </div>
                    <OceanStatusBadge
                      tone={c.requiredForQualification ? 'warning' : 'neutral'}
                      label={c.requiredForQualification ? 'الزامی' : 'اختیاری'}
                    />
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-2.5">
                <p className="text-[12px] font-bold">افزودن معیار صلاحیت‌سنجی جدید</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <OceanInput value={qcCode} onChange={(e) => setQcCode(e.target.value)} placeholder="کد (FIT)" dir="ltr" />
                  <OceanInput value={qcLabel} onChange={(e) => setQcLabel(e.target.value)} placeholder="عنوان معیار" />
                  <OceanInput type="number" value={qcWeight} onChange={(e) => setQcWeight(e.target.value)} placeholder="وزن ٪" dir="ltr" />
                </div>
                <div className="flex items-center justify-between">
                  <Checkbox size="sm" label="الزامی برای احراز صلاحیت" checked={qcRequired} onChange={setQcRequired} />
                  <OceanButton
                    size="sm"
                    variant="primary"
                    disabled={!qcLabel.trim()}
                    onClick={() => {
                      const r = v2.createQualificationCriterion({
                        code: qcCode,
                        label: qcLabel,
                        weightPercent: Number(qcWeight) || 15,
                        requiredForQualification: qcRequired,
                      });
                      if (r.ok) {
                        setQcCode('');
                        setQcLabel('');
                      }
                    }}
                  >
                    افزودن معیار
                  </OceanButton>
                </div>
              </div>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* Sub-tab 2: Custom Fields & Catalogs */}
      {subTab === 'fields_catalogs' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <OceanPanel className="xl:col-span-7 p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-[#2563EB]" />
              <span>فیلدهای سفارشی فضای کاری (با محافظت عدم تخریب مقادیر تاریخی)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <OceanSelect
                value={cfEntity}
                onValueChange={(v) => setCfEntity(v as CRMEntityType)}
                options={[
                  { value: 'contact', label: 'مخاطب' },
                  { value: 'company', label: 'شرکت' },
                  { value: 'lead', label: 'سرنخ' },
                  { value: 'opportunity', label: 'فرصت فروش' },
                ]}
              />
              <OceanInput value={cfKey} onChange={(e) => setCfKey(e.target.value)} placeholder="key_en" dir="ltr" />
              <OceanInput value={cfLabel} onChange={(e) => setCfLabel(e.target.value)} placeholder="برچسب فارسی" />
              <OceanSelect
                value={cfType}
                onValueChange={(v) => setCfType(v as CRMCustomFieldType)}
                options={[
                  { value: 'text', label: 'متنی (Text)' },
                  { value: 'number', label: 'عددی (Number)' },
                  { value: 'date', label: 'تاریخ (Date)' },
                  { value: 'boolean', label: 'بله/خیر (Boolean)' },
                ]}
              />
            </div>
            <OceanButton
              size="sm"
              variant="primary"
              disabled={!cfKey.trim() || !cfLabel.trim()}
              onClick={() => {
                const r = crm.createCustomField({ entityType: cfEntity, key: cfKey, label: cfLabel, fieldType: cfType });
                if (r.ok) {
                  setCfKey('');
                  setCfLabel('');
                }
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>تعریف فیلد سفارشی</span>
            </OceanButton>

            <div className="space-y-2 pt-2">
              {crm.wsCustomFieldDefs.map((def) => {
                const usedCount = crm.wsCustomFieldValues.filter((v) => v.fieldDefinitionId === def.id).length;
                return (
                  <div
                    key={def.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] px-3 py-2 text-[12px]"
                  >
                    <div>
                      <span className="font-bold text-[var(--ocean-ink)]">{def.label}</span>{' '}
                      <span className="font-mono text-[11px] text-[var(--ocean-ink-muted)]">
                        ({def.entityType}.{def.key})
                      </span>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                        نوع: {def.fieldType} · {toPersianDigits(usedCount)} مقدار تاریخی ثبت‌شده
                      </p>
                    </div>
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      onClick={() => crm.updateCustomFieldType(def.id, def.fieldType === 'text' ? 'number' : 'text')}
                    >
                      تغییر نوع ({def.fieldType === 'text' ? 'به عدد' : 'به متن'})
                    </OceanButton>
                  </div>
                );
              })}
            </div>
          </OceanPanel>

          <OceanPanel className="xl:col-span-5 p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">کاتالوگ دلایل شکست و انواع فعالیت</h3>
            <div className="space-y-1.5">
              <p className="text-[12px] font-semibold text-[var(--ocean-ink-muted)]">دلایل شکست معاملات (Loss Reasons)</p>
              {v2.lossReasons.map((lr) => (
                <div key={lr.id} className="rounded-lg bg-[var(--ocean-surface-muted)] px-3 py-1.5 text-[12px] flex justify-between">
                  <span>{lr.label}</span>
                  <span className="font-mono text-[11px] text-[var(--ocean-ink-muted)]">{lr.code}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1.5 pt-2 border-t border-[var(--ocean-border-subtle)]">
              <p className="text-[12px] font-semibold text-[var(--ocean-ink-muted)]">قواعد تشخیص تکراری (Duplicate Rules)</p>
              {v2.duplicateRules.map((dr) => (
                <div key={dr.id} className="rounded-lg bg-[var(--ocean-surface-muted)] px-3 py-2 text-[11.5px]">
                  <p className="font-bold text-[var(--ocean-ink)]">
                    موجودیت: {dr.entityType === 'contact' ? 'مخاطب' : 'شرکت'}
                  </p>
                  <p className="text-[var(--ocean-ink-muted)]">
                    تطابق ایمیل: {dr.matchEmailExact ? 'فعال' : 'خاموش'} · تطابق تلفن: {dr.matchPhoneExact ? 'فعال' : 'خاموش'} ·
                    ممنوعیت ادغام خودکار صرفاً با نام: {dr.neverAutoMergeNameOnly ? 'قفل‌شده (ایمن)' : 'خیر'}
                  </p>
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>
      )}

      {/* Sub-tab 3: CRM Functional Permissions Matrix (Local Simulator) */}
      {subTab === 'permissions' && (
        <OceanPanel className="p-4 space-y-4">
          <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20 px-4 py-2.5 text-[12px] text-amber-800 dark:text-amber-200">
            <strong>شفافیت امنیتی نمونه اولیه محلی:</strong> این ماتریس دسترسی صرفاً برای شبیه‌سازی مجوزهای نقش‌های فضای کاری در مرورگر (بر اساس نقش نمایشی فعلی: <strong>{v2.demoRole}</strong>) است و جایگزین کنترل دسترسی سمت سرور در نسخه تولیدی نیست.
          </div>
          <div className="overflow-x-auto rounded-xl border border-[var(--ocean-border-subtle)]">
            <table className="w-full text-[12px] text-right">
              <thead className="bg-[var(--ocean-surface-muted)] text-[var(--ocean-ink-muted)]">
                <tr>
                  <th className="px-3 py-2 font-semibold">مجوز عملیاتی CRM</th>
                  {v2.permissionRoles.map((role) => (
                    <th key={role.id} className="px-3 py-2 font-semibold text-center">
                      {role.roleLabelFa}
                      {role.roleKey === v2.demoRole && (
                        <span className="block text-[10px] text-[#2563EB]">(نقش فعال)</span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
                {(Object.keys(CRM_PERMISSION_LABELS) as CRMPermissionKey[]).map((permKey) => (
                  <tr key={permKey} className="bg-[var(--tadbir-glass-surface)]">
                    <td className="px-3 py-2 font-medium text-[var(--ocean-ink)]">{CRM_PERMISSION_LABELS[permKey]}</td>
                    {v2.permissionRoles.map((role) => (
                      <td key={role.id} className="px-3 py-2 text-center">
                        <div className="inline-flex justify-center">
                          <ToggleSwitch
                            checked={Boolean(role.permissions[permKey])}
                            onChange={() => v2.togglePermissionFlag(role.id, permKey)}
                            ariaLabel={`${role.roleLabelFa} - ${CRM_PERMISSION_LABELS[permKey]}`}
                          />
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </OceanPanel>
      )}

      {/* Sub-tab 4: Safe Import & Workspace Recovery Export */}
      {subTab === 'import_export' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <OceanPanel className="xl:col-span-6 p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <Upload className="w-4 h-4 text-[#2563EB]" />
              <span>ورود گروهی مخاطبان (CSV / JSON با پیش‌نمایش و تشخیص تکراری)</span>
            </h3>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={5}
              dir="ltr"
              className="w-full rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 text-[12px] font-mono text-[var(--ocean-ink)] focus:outline-none focus:border-[#2563EB]"
            />
            <div className="flex flex-wrap gap-2">
              <OceanButton
                size="sm"
                variant="secondary"
                onClick={() => setImportPreview(crm.previewContactsImport(importText))}
              >
                پیش‌نمایش و اعتبارسنجی
              </OceanButton>
              <OceanButton
                size="sm"
                variant="primary"
                disabled={!v2.hasPermission('manage_contacts')}
                onClick={() => {
                  const r = crm.confirmContactsImport(importText);
                  if (r.ok) setImportPreview(null);
                }}
              >
                اجرای ورود رکوردهای معتبر
              </OceanButton>
            </div>
            {importPreview && (
              <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 text-[12px] space-y-1">
                <p className="font-bold text-[var(--ocean-ink)]">
                  نتیجه پیش‌نمایش: {toPersianDigits(importPreview.readyCount)} آماده ورود ·{' '}
                  {toPersianDigits(importPreview.duplicateCount)} تکراری ردشده ·{' '}
                  {toPersianDigits(importPreview.rejectedCount)} نامعتبر
                </p>
              </div>
            )}
          </OceanPanel>

          <OceanPanel className="xl:col-span-6 p-4 space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <Download className="w-4 h-4 text-[#2563EB]" />
              <span>برون‌ریزی مجاز و خروجی بازیابی کامل CRM (Schema v{toPersianDigits(v2.schemaVersion)})</span>
            </h3>
            <p className="text-[12px] text-[var(--ocean-ink-muted)]">
              خروجی صرفاً محدود به فضای کاری فعال ({crm.activeWorkspace.name}) است و شامل تمام رکوردهای CRM 1.0 و CRM 2.0 می‌باشد.
            </p>
            <div className="flex flex-wrap gap-2">
              <OceanButton
                size="sm"
                variant="primary"
                disabled={!v2.hasPermission('export_crm')}
                onClick={() => setExportJson(v2.exportFullRecoveryJson())}
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>تولید JSON کامل بازیابی CRM 2.0</span>
              </OceanButton>
              <OceanButton
                size="sm"
                variant="secondary"
                disabled={!v2.hasPermission('export_crm')}
                onClick={() => setExportJson(crm.exportAuthorizedCrmJson('all'))}
              >
                خروجی فشرده استاندارد
              </OceanButton>
            </div>
            {exportJson && (
              <textarea
                readOnly
                value={exportJson}
                rows={7}
                dir="ltr"
                className="w-full rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] p-3 text-[11px] font-mono text-[var(--ocean-ink)]"
              />
            )}
          </OceanPanel>
        </div>
      )}

      {/* Sub-tab 5: Schema v9 Migration Report & Audit Trail */}
      {subTab === 'migration_audit' && (
        <div className="space-y-4">
          <OceanPanel className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>گزارش مهاجرت غیرتخریبی مخزن مشترک (Schema v{toPersianDigits(v2.schemaVersion)})</span>
              </h3>
              <OceanStatusBadge tone="success" label="مهاجرت ایمن و تکرارپذیر (Idempotent)" />
            </div>
            {migrationReport ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
                <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3">
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">نسخه مبدأ ← مقصد</p>
                  <p className="font-bold tabular-nums mt-0.5">
                    v{toPersianDigits(migrationReport.fromSchemaVersion)} ← v{toPersianDigits(migrationReport.toSchemaVersion)}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3">
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">مخاطبان / شرکت‌های حفظ‌شده</p>
                  <p className="font-bold tabular-nums mt-0.5">
                    {toPersianDigits(migrationReport.preservedCounts.contacts)} /{' '}
                    {toPersianDigits(migrationReport.preservedCounts.companies)}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3">
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">پرونده‌های تکمیل‌شده (Backfill)</p>
                  <p className="font-bold tabular-nums mt-0.5">
                    {toPersianDigits(migrationReport.backfilledCounts.contactProfiles)} مخاطب ·{' '}
                    {toPersianDigits(migrationReport.backfilledCounts.contactMethodsV2)} راه ارتباطی
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3">
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">موارد ناهنجاری ثبت‌شده</p>
                  <p className="font-bold tabular-nums mt-0.5">
                    {toPersianDigits(migrationReport.issues.length)} مورد (بدون حذف رکورد)
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                مخزن فعلی مستقیماً با نسخه Schema v{toPersianDigits(v2.schemaVersion)} مقداردهی شده است.
              </p>
            )}
          </OceanPanel>

          <OceanDataTable<CRMAuditEvent>
            tableId="crm2-audit-table"
            rows={crm.wsAuditEvents}
            columns={auditColumns}
            searchPlaceholder="جستجو در رویدادهای ممیزی CRM..."
            searchPredicate={(e, q) => `${e.actorName} ${e.action} ${e.summary}`.toLowerCase().includes(q.toLowerCase())}
            emptyTitle="رویداد ممیزی ثبت نشده است"
            emptyDescription="تمامی عملیات‌های حساس CRM به‌صورت خودکار در این جدول ثبت می‌شوند."
          />
        </div>
      )}
    </div>
  );
};
