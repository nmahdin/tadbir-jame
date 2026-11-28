import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CreditCard,
  FileText,
  Package,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  evaluateSubscriptionPolicyNotices,
  FREE_PLAN_LIMITS,
  hasVerifiedPermission,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type { BillingOwnerType, ResourceQuotaMetric } from '../../core/types';
import {
  OceanButton,
  OceanPanel,
  OceanQuotaBar,
  OceanStatusBadge,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import {
  OceanBackendNotice,
  OceanConfirmDialog,
  OceanForbiddenState,
} from '../../shared/ocean-ui/OceanOverlays';

function statusBadge(status: string) {
  if (status === 'active') return <OceanStatusBadge tone="success" label="فعال" />;
  if (status === 'grace_period') return <OceanStatusBadge tone="warning" label="دوره تنفس ۷ روزه" />;
  if (status === 'scheduled_downgrade') return <OceanStatusBadge tone="info" label="کاهش طرح زمان‌بندی‌شده" />;
  if (status === 'expired') return <OceanStatusBadge tone="danger" label="منقضی‌شده" />;
  return <OceanStatusBadge tone="neutral" label="طرح رایگان" />;
}

export const BillingOverviewPage: React.FC<{ ownerScope: BillingOwnerType }> = ({ ownerScope }) => {
  const { organizationId } = useParams<{ organizationId?: string }>();
  const navigate = useNavigate();
  const {
    user,
    organizations,
    workspaces,
    orgMembers,
    subscriptions,
    plans,
    isBackendConnected,
    runBackendAction,
  } = useTadbir();

  const [downgradeConfirmOpen, setDowngradeConfirmOpen] = useState(false);

  const org = useMemo(
    () => (ownerScope === 'organization' ? organizations.find((o) => o.id === organizationId) ?? null : null),
    [ownerScope, organizations, organizationId]
  );

  if (ownerScope === 'organization') {
    if (!org) {
      return (
        <PageSurface>
          <OceanForbiddenState title="سازمان انتخاب‌شده یافت نشد" />
        </PageSurface>
      );
    }
    const canViewBilling = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.billing.view');
    if (!canViewBilling) {
      return (
        <PageSurface>
          <OceanForbiddenState
            title="دسترسی به اشتراک و امور مالی سازمان مجاز نیست"
            permissionKey="organization.billing.view"
          />
        </PageSurface>
      );
    }
  }

  const canManageBilling =
    ownerScope === 'personal'
      ? true
      : hasVerifiedPermission(org?.myPermissions ?? [], 'organization', 'organization.billing.manage');

  const ownerId = ownerScope === 'organization' ? org!.id : user.id;
  const ownerName = ownerScope === 'organization' ? org!.name : `حساب شخصی (${user.fullName})`;
  const basePath = ownerScope === 'organization' ? `/organizations/${org!.id}/billing` : '/billing';

  const currentSub =
    subscriptions.find((s) => s.ownerType === ownerScope && s.ownerId === ownerId) ??
    subscriptions.find((s) => s.ownerType === ownerScope)!;

  const planSpec = plans.find((p) => p.code === currentSub.planCode);
  const limits = planSpec?.limits ?? FREE_PLAN_LIMITS[ownerScope];

  const scopedWorkspaces = workspaces.filter((w) => w.ownerType === ownerScope && w.ownerId === ownerId);
  const memberCount =
    ownerScope === 'personal'
      ? 1
      : orgMembers.filter((m) => m.organizationId === ownerId && m.status === 'active').length;

  const totalProjects = scopedWorkspaces.every((w) => w.activeProjectsCount !== null)
    ? scopedWorkspaces.reduce((acc, w) => acc + (w.activeProjectsCount ?? 0), 0)
    : null;
  const totalStorage = scopedWorkspaces.every((w) => w.storageUsedMb !== null)
    ? scopedWorkspaces.reduce((acc, w) => acc + (w.storageUsedMb ?? 0), 0)
    : null;

  const quotaMetrics: ResourceQuotaMetric[] = [
    { key: 'workspaces', label: 'فضاهای کاری', unit: 'فضا', used: scopedWorkspaces.length, limit: limits.workspaces },
    { key: 'members', label: 'اعضای مجاز', unit: 'نفر', used: memberCount, limit: limits.members },
    { key: 'active_projects', label: 'پروژه‌های فعال', unit: 'پروژه', used: totalProjects, limit: limits.activeProjects },
    { key: 'storage_mb', label: 'حجم ذخیره‌سازی', unit: 'مگابایت', used: totalStorage, limit: limits.storageMb },
  ];

  const policyNotices = evaluateSubscriptionPolicyNotices(currentSub);

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={ownerScope === 'organization' ? `مالی سازمان · ${ownerName}` : 'مالی و اشتراک شخصی'}
        title="اشتراک و وضعیت سهمیه‌ها"
        subtitle="تمدید اشتراک‌های پولی به‌صورت دستی انجام می‌شود، ارتقا بدون بازگشت وجه/تعدیل زمانی (Proration) فوری اعمال می‌شود و کاهش طرح برای پایان دوره زمان‌بندی می‌گردد."
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<FileText className="w-3.5 h-3.5" />}
              onClick={() => navigate(`${basePath}/history`)}
            >
              اسناد مالی و رسیدها
            </OceanButton>
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<CreditCard className="w-3.5 h-3.5" />}
              onClick={() => navigate(`${basePath}/checkout`)}
            >
              پیش‌فاکتور و پرداخت
            </OceanButton>
            {canManageBilling && (
              <OceanButton
                variant="primary"
                size="sm"
                icon={<Package className="w-3.5 h-3.5" />}
                onClick={() => navigate(`${basePath}/plans`)}
              >
                مشاهده کاتالوگ طرح‌ها
              </OceanButton>
            )}
          </div>
        }
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint={`GET /api/v1/billing/${ownerScope}/subscription`} compact />
      )}

      {/* Grace Period or Over-Quota Critical Banner */}
      {currentSub.status === 'grace_period' && (
        <div className="rounded-[16px] border border-[#F2D9AE] dark:border-amber-800/60 bg-[#FDF5E7] dark:bg-amber-950/30 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#9A5809] dark:text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-1 text-[13px]">
            <p className="font-bold text-[#9A5809] dark:text-amber-200">
              اشتراک در دوره تنفس ۷ روزه قرار دارد
              {currentSub.graceDaysRemaining !== null &&
                ` (${toPersianDigits(currentSub.graceDaysRemaining)} روز باقیمانده تا ${currentSub.graceEndsAtJalali})`}
            </p>
            <p className="text-[var(--ocean-ink-secondary)]">
              در صورت عدم تمدید دستی تا پایان دوره تنفس، اشتراک به‌صورت خودکار به طرح رایگان منتقل می‌شود. داده‌های موجود شما هرگز حذف نمی‌شوند.
            </p>
          </div>
        </div>
      )}

      {currentSub.isOverQuota && (
        <div className="rounded-[16px] border border-[#F2C6CB] dark:border-rose-900/60 bg-[#FCEEEF] dark:bg-rose-950/30 p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#A92B3A] dark:text-rose-300 shrink-0 mt-0.5" />
          <div className="space-y-1 text-[13px]">
            <p className="font-bold text-[#A92B3A] dark:text-rose-200">
              وضعیت عبور از سهمیه طرح فعلی (حفظ کامل داده‌های موجود)
            </p>
            <p className="text-[var(--ocean-ink-secondary)]">
              مصرف فعلی در معیارهای ({currentSub.overQuotaMetrics.join('، ')}) بیشتر از سقف طرح است. تمام سوابق و فایل‌های موجود حفظ می‌شوند، اما تا زمان ارتقای طرح یا کاهش مصرف، ایجاد مورد جدید مجاز نیست.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Subscription Detail & Lifecycle Actions */}
        <OceanWidget className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[12px] text-[var(--ocean-ink-muted)]">طرح فعال برای {ownerName}</p>
              <h2 className="text-[20px] font-bold text-[var(--ocean-ink)] mt-0.5">
                {currentSub.planName}
              </h2>
            </div>
            {statusBadge(currentSub.status)}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">
            <OceanPanel className="space-y-1">
              <span className="text-[var(--ocean-ink-muted)] block">دوره صورت‌حساب</span>
              <strong className="text-[var(--ocean-ink)]">
                {currentSub.period === 'monthly'
                  ? 'ماهانه'
                  : currentSub.period === 'quarterly'
                    ? 'سه‌ماهه'
                    : currentSub.period === 'annual'
                      ? 'سالانه'
                      : 'رایگان'}
              </strong>
            </OceanPanel>
            <OceanPanel className="space-y-1">
              <span className="text-[var(--ocean-ink-muted)] block">تاریخ شروع</span>
              <strong className="text-[var(--ocean-ink)]">{currentSub.startsAtJalali}</strong>
            </OceanPanel>
            <OceanPanel className="space-y-1">
              <span className="text-[var(--ocean-ink-muted)] block">تاریخ پایان دوره</span>
              <strong className="text-[var(--ocean-ink)]">
                {currentSub.endsAtJalali ?? 'بدون انقضا'}
              </strong>
            </OceanPanel>
          </div>

          {/* Policy Rules Notices */}
          <div className="space-y-2">
            <h3 className="text-[13px] font-semibold text-[var(--ocean-ink)]">
              قوانین چرخه عمر اشتراک
            </h3>
            <ul className="space-y-1.5 text-[12.5px] text-[var(--ocean-ink-secondary)] list-disc pr-5 leading-relaxed">
              {policyNotices.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
              <li>
                ارتقای طرح بلافاصله پس از تأیید پرداخت اعمال می‌شود و محاسبه تعدیل/بازگشت وجه (Proration/Refund) ندارد.
              </li>
            </ul>
          </div>

          {/* Lifecycle Action Bar */}
          {canManageBilling ? (
            <div className="flex items-center flex-wrap gap-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
              {currentSub.manualRenewalEligible && (
                <OceanButton
                  variant="primary"
                  size="sm"
                  icon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={() =>
                    runBackendAction({
                      method: 'POST',
                      endpoint: '/api/v1/billing/quotes',
                      body: {
                        ownerType: ownerScope,
                        ownerId,
                        planCode: currentSub.planCode,
                        period: currentSub.period === 'none' ? 'monthly' : currentSub.period,
                        actionType: 'manual_renewal',
                      },
                      operationLabelFa: 'درخواست پیش‌فاکتور تمدید دستی اشتراک',
                    })
                  }
                >
                  {currentSub.earlyRenewalAvailable ? 'تمدید زودهنگام (افزودن به انتهای دوره)' : 'تمدید دستی اشتراک'}
                </OceanButton>
              )}

              <OceanButton
                variant="secondary"
                size="sm"
                icon={<ArrowUpRight className="w-3.5 h-3.5" />}
                onClick={() => navigate(`${basePath}/plans`)}
              >
                ارتقا یا تغییر طرح
              </OceanButton>

              {currentSub.planTier !== 'free' && !currentSub.scheduledDowngradePlanName && (
                <OceanButton
                  variant="ghost"
                  size="sm"
                  icon={<CalendarClock className="w-3.5 h-3.5" />}
                  onClick={() => setDowngradeConfirmOpen(true)}
                >
                  زمان‌بندی کاهش به طرح رایگان
                </OceanButton>
              )}
            </div>
          ) : (
            <OceanPanel className="text-[12px] text-[var(--ocean-ink-muted)]">
              شما مجوز مشاهده اشتراک را دارید اما برای تمدید یا تغییر طرح، مجوز{' '}
              <code dir="ltr" className="font-mono">organization.billing.manage</code> لازم است.
            </OceanPanel>
          )}
        </OceanWidget>

        {/* Resource Quotas Widget */}
        <OceanWidget className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-[var(--ocean-ink)]">مصرف و سقف منابع</h2>
            <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">مبتنی بر مالک {ownerScope === 'organization' ? 'سازمان' : 'شخصی'}</span>
          </div>
          <div className="space-y-4">
            {quotaMetrics.map((metric) => (
              <OceanQuotaBar key={metric.key} metric={metric} />
            ))}
          </div>
        </OceanWidget>
      </div>

      <OceanConfirmDialog
        open={downgradeConfirmOpen}
        onClose={() => setDowngradeConfirmOpen(false)}
        onConfirm={() =>
          runBackendAction({
            method: 'POST',
            endpoint: `/api/v1/billing/${ownerScope}/subscription/schedule-downgrade`,
            body: { ownerId, targetPlanCode: ownerScope === 'organization' ? 'org-free' : 'personal-free' },
            operationLabelFa: 'زمان‌بندی کاهش اشتراک به طرح رایگان در پایان دوره',
          })
        }
        title="زمان‌بندی کاهش طرح برای پایان دوره"
        message={`کاهش اشتراک بلافاصله اعمال نمی‌شود و در پایان دوره فعلی (${currentSub.endsAtJalali ?? 'انتهای دوره'}) اجرا خواهد شد. در صورت بیشتر بودن مصرف از سقف طرح رایگان، داده‌های شما حفظ می‌شوند.`}
        confirmLabel="ثبت زمان‌بندی کاهش طرح"
      />
    </PageSurface>
  );
};
