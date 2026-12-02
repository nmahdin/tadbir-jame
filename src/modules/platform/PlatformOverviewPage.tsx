import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bell,
  Boxes,
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  Headphones,
  Package,
  Receipt,
  Settings,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { hasVerifiedPermission, toPersianDigits } from '../../core/logic/platformRules';
import {
  OceanButton,
  OceanPanel,
  OceanStatusBadge,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';
import {
  computePlatformOverviewSummary,
  getDiscrepancyTypeLabel,
  getSecurityEventTypeLabel,
  getTicketStatusPresentation,
} from './platformModel';

export const PlatformOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    platformUsers,
    organizations,
    subscriptions,
    supportTickets,
    reconciliationFindings,
    opsIncidents,
    opsHealth,
    securityEvents,
    platformSettings,
  } = useTadbir();

  const canView = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.overview.view');
  if (!canView) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به محیط مدیریت پلتفرم مجاز نیست"
          permissionKey="platform.overview.view"
        />
      </PageSurface>
    );
  }

  const summary = useMemo(
    () =>
      computePlatformOverviewSummary({
        platformUsers,
        organizations,
        subscriptions,
        supportTickets,
        reconciliationFindings,
        opsIncidents,
        opsHealth,
      }),
    [
      platformUsers,
      organizations,
      subscriptions,
      supportTickets,
      reconciliationFindings,
      opsIncidents,
      opsHealth,
    ]
  );

  const openTickets = useMemo(
    () =>
      supportTickets
        .filter((t) => t.status !== 'resolved' && t.status !== 'closed')
        .slice(0, 4),
    [supportTickets]
  );

  const openRecons = useMemo(
    () => reconciliationFindings.filter((r) => r.status !== 'resolved').slice(0, 3),
    [reconciliationFindings]
  );

  const recentSecurityEvents = useMemo(() => securityEvents.slice(0, 4), [securityEvents]);

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="کنسول مدیریت پلتفرم"
        title="نمای کلی عملیات و راهبری پلتفرم"
        subtitle="پایش یکپارچه کاربران، سازمان‌ها، وضعیت مالی، صف پشتیبانی، امنیت و سلامت سرویس‌های سامانه."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<Settings className="w-4 h-4" />}
              onClick={() => navigate('/platform/settings')}
            >
              تنظیمات پلتفرم
            </OceanButton>
            <OceanButton
              variant="primary"
              size="sm"
              icon={<Users className="w-4 h-4" />}
              onClick={() => navigate('/platform/users')}
            >
              مدیریت کاربران
            </OceanButton>
          </div>
        }
      />

      {platformSettings.maintenanceModeEnabled && (
        <div className="rounded-[16px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[var(--tadbir-error-fg)]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="font-semibold">
              حالت نگهداری سراسری فعال است: {platformSettings.maintenanceMessage}
            </span>
          </div>
          <OceanButton
            variant="secondary"
            size="xs"
            onClick={() => navigate('/platform/settings')}
          >
            مدیریت حالت نگهداری
          </OceanButton>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <OceanWidget className="space-y-3">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>کاربران و سازمان‌های فعال</span>
            <Building2 className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <div>
            <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
              {toPersianDigits(summary.activeUsers)} کاربر · {toPersianDigits(summary.activeOrganizations)} سازمان
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
              پوشش تأیید دومرحله‌ای: {toPersianDigits(summary.mfaCoveragePercent)}٪ ·{' '}
              {toPersianDigits(summary.activeSubscriptions)} اشتراک فعال
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <OceanButton variant="secondary" size="xs" onClick={() => navigate('/platform/users')}>
              کاربران
            </OceanButton>
            <OceanButton variant="secondary" size="xs" onClick={() => navigate('/platform/organizations')}>
              سازمان‌ها
            </OceanButton>
          </div>
        </OceanWidget>

        <OceanWidget className="space-y-3">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>صف پشتیبانی پلتفرم</span>
            <Headphones className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <div>
            <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
              {toPersianDigits(summary.openSupportTickets)} تیکت باز
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
              {summary.unassignedTickets > 0
                ? `${toPersianDigits(summary.unassignedTickets)} تیکت در انتظار تخصیص کارشناس`
                : 'همه تیکت‌های باز دارای کارشناس مسئول هستند'}
            </p>
          </div>
          <div className="pt-1">
            <OceanButton variant="secondary" size="xs" onClick={() => navigate('/platform/support')}>
              ورود به صف پشتیبانی
            </OceanButton>
          </div>
        </OceanWidget>

        <OceanWidget className="space-y-3">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>مغایرت‌های مالی باز</span>
            <Receipt className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <div>
            <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
              {toPersianDigits(summary.openReconciliationCount)} مورد در دست بررسی
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
              نرخ مالیات پیش‌فرض: {toPersianDigits(platformSettings.defaultVatPercent)}٪
            </p>
          </div>
          <div className="pt-1">
            <OceanButton variant="secondary" size="xs" onClick={() => navigate('/platform/billing')}>
              عملیات مالی و تطبیق
            </OceanButton>
          </div>
        </OceanWidget>

        <OceanWidget className="space-y-3">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>سلامت سرویس‌ها و رخدادها</span>
            <Activity className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <div>
            <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
              {toPersianDigits(summary.healthyServicesCount)} از {toPersianDigits(summary.totalServicesCount)} سرویس سالم
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
              {summary.activeIncidentsCount > 0
                ? `${toPersianDigits(summary.activeIncidentsCount)} رخداد فعال تحت پایش`
                : 'هیچ رخداد بحرانی فعالی ثبت نشده است'}
            </p>
          </div>
          <div className="pt-1">
            <OceanButton variant="secondary" size="xs" onClick={() => navigate('/platform/operations')}>
              عملیات و پشتیبان‌گیری
            </OceanButton>
          </div>
        </OceanWidget>
      </div>

      {/* Quick Access Strip */}
      <OceanPanel className="flex flex-wrap items-center gap-2">
        <OceanButton variant="secondary" size="sm" icon={<Package className="w-3.5 h-3.5" />} onClick={() => navigate('/platform/plans')}>
          طرح‌ها و قیمت‌گذاری
        </OceanButton>
        <OceanButton variant="secondary" size="sm" icon={<CreditCard className="w-3.5 h-3.5" />} onClick={() => navigate('/platform/tax-promotions')}>
          مالیات و کدهای تخفیف
        </OceanButton>
        <OceanButton variant="secondary" size="sm" icon={<Boxes className="w-3.5 h-3.5" />} onClick={() => navigate('/platform/modules')}>
          ماژول‌ها و مصرف منابع
        </OceanButton>
        <OceanButton variant="secondary" size="sm" icon={<FileText className="w-3.5 h-3.5" />} onClick={() => navigate('/platform/cms')}>
          محتوا و صفحات سامانه
        </OceanButton>
        <OceanButton variant="secondary" size="sm" icon={<Bell className="w-3.5 h-3.5" />} onClick={() => navigate('/platform/messages')}>
          پیام‌های سراسری
        </OceanButton>
        <OceanButton variant="secondary" size="sm" icon={<Shield className="w-3.5 h-3.5" />} onClick={() => navigate('/platform/security')}>
          امنیت و نشست‌ها
        </OceanButton>
        <OceanButton variant="secondary" size="sm" icon={<ShieldCheck className="w-3.5 h-3.5" />} onClick={() => navigate('/platform/integrity')}>
          سلامت داده و یکپارچگی
        </OceanButton>
      </OceanPanel>

      {/* Operational Queues & Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <OceanPanel
          title="تیکت‌های پشتیبانی در انتظار اقدام"
          subtitle="آخرین درخواست‌های باز کاربران و سازمان‌ها"
          actions={
            <OceanButton
              variant="ghost"
              size="xs"
              trailingIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={() => navigate('/platform/support')}
            >
              مشاهده همه
            </OceanButton>
          }
        >
          {openTickets.length === 0 ? (
            <div className="rounded-[14px] bg-[var(--tadbir-success-bg)]/70 p-4 flex items-center gap-2.5 text-[12.5px] text-[var(--tadbir-success-fg)]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>تمام تیکت‌های پشتیبانی رسیدگی و بسته شده‌اند.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {openTickets.map((ticket) => {
                const st = getTicketStatusPresentation(ticket.status);
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => navigate(`/platform/support/${ticket.id}`)}
                    className="w-full text-right rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 hover:bg-[var(--tadbir-surface-hover)] p-3.5 transition-colors flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                        {ticket.subject}
                      </p>
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                        {ticket.requesterName}
                        {ticket.organizationName ? ` · ${ticket.organizationName}` : ' · حساب شخصی'}
                        {ticket.assignedAgentName ? ` · مسئول: ${ticket.assignedAgentName}` : ' · تخصیص‌نیافته'}
                      </p>
                    </div>
                    <OceanStatusBadge tone={st.tone} label={st.label} />
                  </button>
                );
              })}
            </div>
          )}
        </OceanPanel>

        <OceanPanel
          title="وضعیت سرویس‌ها و مغایرت‌های مالی"
          subtitle="نمای زنده سرویس‌های زیرساخت و موارد نیازمند بررسی مالی"
          actions={
            <OceanButton
              variant="ghost"
              size="xs"
              trailingIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={() => navigate('/platform/operations')}
            >
              جزئیات عملیات
            </OceanButton>
          }
        >
          <div className="space-y-3">
            <div className="space-y-2">
              {opsHealth.map((svc) => (
                <div
                  key={svc.id}
                  className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">{svc.name}</p>
                    <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">{svc.detail}</p>
                  </div>
                  <OceanStatusBadge
                    tone={svc.status === 'healthy' ? 'success' : svc.status === 'degraded' ? 'warning' : 'neutral'}
                    label={svc.status === 'healthy' ? 'سالم' : svc.status === 'degraded' ? 'کاهش کارایی' : 'نامشخص'}
                  />
                </div>
              ))}
            </div>

            {openRecons.length > 0 && (
              <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] space-y-2">
                <p className="text-[12px] font-semibold text-[var(--tadbir-text-secondary)]">
                  مغایرت‌های مالی باز
                </p>
                {openRecons.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => navigate('/platform/billing')}
                    className="w-full text-right rounded-[14px] border border-[var(--tadbir-warning-border)] bg-[var(--tadbir-warning-bg)]/60 hover:bg-[var(--tadbir-warning-bg)] px-3.5 py-2.5 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                        {getDiscrepancyTypeLabel(rec.discrepancyType)} · {rec.orderNumber}
                      </p>
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">{rec.summary}</p>
                    </div>
                    <OceanStatusBadge
                      tone={rec.severity === 'critical' ? 'danger' : 'warning'}
                      label={rec.severity === 'critical' ? 'بحرانی' : 'هشدار'}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </OceanPanel>
      </div>

      {/* Security & Global Policy Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <OceanPanel
          className="lg:col-span-2"
          title="آخرین رویدادهای امنیتی و ممیزی"
          actions={
            <OceanButton
              variant="ghost"
              size="xs"
              trailingIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={() => navigate('/platform/security')}
            >
              مرکز امنیت
            </OceanButton>
          }
        >
          <div className="space-y-2">
            {recentSecurityEvents.map((ev) => (
              <div
                key={ev.id}
                className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--tadbir-text-primary)]">
                    {getSecurityEventTypeLabel(ev.eventType)}
                  </p>
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                    {ev.scope} · <span dir="ltr" className="font-mono">{ev.actorEmail}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-[var(--tadbir-text-muted)]">{ev.createdAtJalali}</span>
                  <OceanStatusBadge
                    tone={ev.outcome === 'allowed' ? 'success' : ev.outcome === 'challenged' ? 'warning' : 'danger'}
                    label={ev.outcome === 'allowed' ? 'مجاز' : ev.outcome === 'challenged' ? 'نیازمند تأیید' : 'مسدود'}
                  />
                </div>
              </div>
            ))}
          </div>
        </OceanPanel>

        <OceanPanel
          title="وضعیت سیاست‌های پلتفرم"
          actions={
            <OceanButton variant="ghost" size="xs" onClick={() => navigate('/platform/settings')}>
              ویرایش
            </OceanButton>
          }
        >
          <div className="space-y-3 text-[12.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--tadbir-text-muted)]">نام سامانه</span>
              <strong className="text-[var(--tadbir-text-primary)]">{platformSettings.platformName}</strong>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--tadbir-text-muted)]">ثبت‌نام آزاد</span>
              <OceanStatusBadge
                tone={platformSettings.allowSelfSignup ? 'success' : 'neutral'}
                label={platformSettings.allowSelfSignup ? 'فعال' : 'محدود'}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--tadbir-text-muted)]">الزام MFA مدیران</span>
              <OceanStatusBadge
                tone={platformSettings.requireAdminMfa ? 'success' : 'warning'}
                label={platformSettings.requireAdminMfa ? 'الزامی' : 'اختیاری'}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--tadbir-text-muted)]">انقضای نشست</span>
              <strong className="tabular-nums text-[var(--tadbir-text-primary)]">
                {toPersianDigits(platformSettings.sessionIdleTimeoutMinutes)} دقیقه
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--tadbir-text-muted)]">حالت نگهداری</span>
              <OceanStatusBadge
                tone={platformSettings.maintenanceModeEnabled ? 'danger' : 'success'}
                label={platformSettings.maintenanceModeEnabled ? 'فعال' : 'غیرفعال'}
              />
            </div>
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};
