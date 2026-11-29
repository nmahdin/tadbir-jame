import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Building2,
  CreditCard,
  Inbox,
  LayoutDashboard,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { toPersianDigits } from '../../core/logic/platformRules';
import {
  canAccessOwnerBilling,
  computeStrictOwnerUsage,
} from '../../core/dashboard/workspaceHomeModel';
import {
  OceanButton,
  OceanPanel,
  OceanQuotaBar,
  OceanStatusBadge,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanBackendNotice } from '../../shared/ocean-ui/OceanOverlays';

export const PersonalDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    workspaces,
    organizations,
    subscriptions,
    plans,
    actionInbox,
    systemMessages,
    isBackendConnected,
    switchEnvironment,
  } = useTadbir();

  // Strict lookup — NEVER fall back to workspaces[0] or subscriptions[0]
  const personalWorkspace = useMemo(
    () =>
      workspaces.find(
        (w) => w.ownerType === 'personal' && w.ownerId === user.id && w.status !== 'archived'
      ) ?? null,
    [workspaces, user.id]
  );

  const personalUsage = useMemo(
    () =>
      computeStrictOwnerUsage({
        ownerType: 'personal',
        ownerId: user.id,
        workspaces,
        subscriptions,
        plans,
      }),
    [user.id, workspaces, subscriptions, plans]
  );

  const personalBilling = useMemo(
    () =>
      canAccessOwnerBilling({
        ownerType: 'personal',
        ownerId: user.id,
        user,
        organizations,
      }),
    [user, organizations]
  );

  // Filter inbox items strictly to personal account / personal workspace / system notices
  const personalPendingInbox = useMemo(
    () =>
      actionInbox.filter((item) => {
        if (item.status !== 'pending') return false;
        if (item.ownerScope === 'personal') return item.ownerId === user.id;
        if (item.ownerScope === 'workspace') {
          return Boolean(personalWorkspace && item.ownerId === personalWorkspace.id);
        }
        return item.targetRoute === '/messages';
      }),
    [actionInbox, user.id, personalWorkspace]
  );

  const unackedMessages = useMemo(
    () =>
      systemMessages.filter(
        (m) => m.status === 'published' && m.requiresAcknowledgment && !m.acknowledgedAtJalali
      ),
    [systemMessages]
  );

  return (
    <PageSurface className="space-y-5">
      {!isBackendConnected && (
        <OceanBackendNotice endpoint="/api/v1/workspaces/overview" />
      )}

      <PageHeader
        eyebrow="حساب شخصی · تنظیمات، اشتراک و دسترسی‌ها"
        title={`حساب شخصی ${user.fullName}`}
        subtitle="مدیریت اشتراک شخصی، مصرف سهمیه و اتصال به فضاهای کاری شخصی و سازمانی. برای پیگیری کارهای روزانه، از خانه فضای کاری استفاده کنید."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {personalWorkspace && (
              <OceanButton
                variant="primary"
                icon={<LayoutDashboard className="w-4 h-4" />}
                onClick={() => {
                  switchEnvironment({
                    targetShell: 'workspace',
                    targetWorkspaceId: personalWorkspace.id,
                  });
                  navigate('/dashboard');
                }}
              >
                ورود به خانه فضای شخصی
              </OceanButton>
            )}
            {personalWorkspace && (
              <OceanButton
                variant="secondary"
                icon={<Layers className="w-4 h-4" />}
                onClick={() => navigate(`/workspaces/${personalWorkspace.id}`)}
              >
                ماژول‌های فضای شخصی
              </OceanButton>
            )}
            <OceanButton variant="ghost" onClick={() => navigate('/')}>
              مرکز حساب و فضاها
            </OceanButton>
          </div>
        }
      />

      {/* Personal Workspace Unavailable Truthful Notice */}
      {!personalWorkspace && (
        <div
          role="status"
          className="rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 flex items-start gap-2.5 text-amber-950 dark:text-amber-100"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-[12.5px] leading-relaxed">
            <p className="font-semibold">فضای کاری شخصی فعالی یافت نشد</p>
            <p className="opacity-85 mt-0.5">
              برای جلوگیری از تداخل داده‌ها، هیچ فضای سازمانی جایگزین فضای شخصی نشده است. می‌توانید از مرکز حساب و فضاها یک فضای شخصی جدید بسازید.
            </p>
          </div>
        </div>
      )}

      {/* Personal Subscription + Strict Resource Usage (Zero Hard-Coded Quotas) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <OceanWidget className="lg:col-span-5 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] text-[var(--ocean-ink-muted)]">اشتراک حساب شخصی</p>
              <h2 className="text-[18px] font-bold text-[var(--ocean-ink)] mt-0.5">
                {personalUsage.subscriptionStatus === 'matched' && personalUsage.subscription
                  ? personalUsage.subscription.planName
                  : 'وضعیت اشتراک نامشخص'}
              </h2>
            </div>
            {personalUsage.subscription ? (
              <OceanStatusBadge
                tone={
                  personalUsage.isOverQuota
                    ? 'danger'
                    : personalUsage.subscription.status === 'active'
                      ? 'success'
                      : 'info'
                }
                label={
                  personalUsage.isOverQuota
                    ? 'عبور از سهمیه'
                    : personalUsage.subscription.status === 'free'
                      ? 'طرح رایگان'
                      : 'اشتراک فعال'
                }
              />
            ) : (
              <OceanStatusBadge tone="warning" label="در دسترس نیست" />
            )}
          </div>

          <div className="space-y-2 text-[12.5px]">
            <div className="flex items-center justify-between py-1.5 border-b border-[var(--ocean-border-subtle)]">
              <span className="text-[var(--ocean-ink-muted)]">مالک اشتراک</span>
              <span className="font-medium text-[var(--ocean-ink)]">{user.fullName}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[var(--ocean-border-subtle)]">
              <span className="text-[var(--ocean-ink-muted)]">فضای شخصی فعال</span>
              <span className="font-medium text-[var(--ocean-ink)]">
                {personalWorkspace ? personalWorkspace.name : 'ثبت نشده'}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-[var(--ocean-ink-muted)]">ماژول‌های فعال</span>
              <span className="font-medium text-[var(--ocean-ink)] tabular-nums">
                {personalWorkspace
                  ? `${toPersianDigits(personalWorkspace.activatedModuleKeys.length)} از ${toPersianDigits(
                      personalWorkspace.entitledModuleKeys.length
                    )} ماژول مجاز`
                  : 'نامشخص'}
              </span>
            </div>
          </div>

          {personalBilling.billingPath && (
            <OceanButton
              variant="secondary"
              icon={<CreditCard className="w-4 h-4" />}
              onClick={() => navigate(personalBilling.billingPath!)}
            >
              مدیریت اشتراک و صورت‌حساب شخصی
            </OceanButton>
          )}
        </OceanWidget>

        <OceanWidget className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-[var(--ocean-ink)]">
                مصرف منابع و سهمیه طرح شخصی
              </h2>
              <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                محاسبه‌شده مستقیم از اشتراک ثبت‌شده برای حساب شخصی شما
              </p>
            </div>
            {personalBilling.plansPath && (
              <Link
                to={personalBilling.plansPath}
                className="text-[12px] font-medium text-[var(--ocean-primary)] hover:underline"
              >
                مقایسه طرح‌ها
              </Link>
            )}
          </div>

          {personalUsage.subscriptionStatus !== 'matched' || !personalUsage.limits ? (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 text-[12.5px] text-amber-900 dark:text-amber-200 space-y-1">
              <p className="font-semibold">اطلاعات سهمیه حساب شخصی در دسترس نیست</p>
              <p className="opacity-85">{personalUsage.unavailableReasonFa}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <OceanQuotaBar
                metric={{
                  key: 'workspaces',
                  label: 'فضاهای کاری',
                  unit: 'فضا',
                  used: personalUsage.workspacesUsed,
                  limit: personalUsage.limits.workspaces,
                }}
              />
              <OceanQuotaBar
                metric={{
                  key: 'members',
                  label: 'اعضای مجاز',
                  unit: 'نفر',
                  used: personalUsage.membersUsed,
                  limit: personalUsage.limits.members,
                }}
              />
              <OceanQuotaBar
                metric={{
                  key: 'active_projects',
                  label: 'پروژه‌های فعال',
                  unit: 'پروژه',
                  used: personalUsage.activeProjectsUsed,
                  limit: personalUsage.limits.activeProjects,
                }}
              />
              <OceanQuotaBar
                metric={{
                  key: 'storage_mb',
                  label: 'فضای ذخیره‌سازی',
                  unit: 'مگابایت',
                  used: personalUsage.storageUsedMb,
                  limit: personalUsage.limits.storageMb,
                }}
              />
            </div>
          )}
        </OceanWidget>
      </div>

      {/* Personal Action Inbox & Official Platform Messages (Clean Persian headings, zero acronyms) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <OceanPanel className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Inbox className="w-4 h-4 text-[var(--ocean-primary)]" />
              <h2 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                اقدامات نیازمند پیگیری حساب شخصی
              </h2>
            </div>
            <Link to="/inbox" className="text-[12px] text-[var(--ocean-primary)] hover:underline">
              صندوق کامل اقدامات
            </Link>
          </div>

          {personalPendingInbox.length === 0 ? (
            <p className="text-[12.5px] text-[var(--ocean-ink-muted)] py-3">
              مورد باز یا معوقی برای حساب شخصی شما ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-2">
              {personalPendingInbox.map((req) => (
                <div
                  key={req.id}
                  className="p-3 rounded-[var(--ocean-radius-md)] border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--ocean-ink)] truncate">
                      {req.title}
                    </p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                      {req.sourceModule.replace(/\s*\([A-Z-]+\)\s*/g, '').trim()} ·{' '}
                      {req.createdAtJalali}
                    </p>
                  </div>
                  <Link
                    to={req.targetRoute}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ocean-primary)] shrink-0 hover:underline"
                  >
                    بررسی
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </OceanPanel>

        <OceanPanel className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--ocean-primary)]" />
              <h2 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                اطلاعیه‌های رسمی پلتفرم
              </h2>
            </div>
            <Link to="/messages" className="text-[12px] text-[var(--ocean-primary)] hover:underline">
              همه اطلاعیه‌ها
            </Link>
          </div>

          <div className="space-y-2">
            {systemMessages
              .filter((m) => m.status === 'published')
              .slice(0, 3)
              .map((msg) => (
                <Link
                  key={msg.id}
                  to="/messages"
                  className="p-3 rounded-[var(--ocean-radius-md)] border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] hover:border-[#93C5FD] transition-colors flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--ocean-ink)] truncate">
                      {msg.title}
                    </p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                      {msg.acknowledgedAtJalali
                        ? 'خوانده و تأییدشده'
                        : msg.readAtJalali
                          ? 'خوانده‌شده · در انتظار تأیید'
                          : 'خوانده‌نشده'}
                    </p>
                  </div>
                  {msg.requiresAcknowledgment && !msg.acknowledgedAtJalali ? (
                    <OceanStatusBadge tone="warning" label="نیاز به تأیید" />
                  ) : (
                    <OceanStatusBadge tone="success" label="تأییدشده" />
                  )}
                </Link>
              ))}
          </div>

          {unackedMessages.length > 0 && (
            <p className="text-[11.5px] text-amber-700 dark:text-amber-300">
              {toPersianDigits(unackedMessages.length)} اطلاعیه رسمی نیازمند تأیید شما است.
            </p>
          )}
        </OceanPanel>
      </div>

      {/* Security Summary & Connected Organizations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <OceanPanel className="lg:col-span-5 space-y-2.5">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[var(--ocean-ink)]">
            <ShieldCheck className="w-4 h-4 text-[var(--ocean-primary)]" />
            امنیت و پروفایل کاربری
          </div>
          <p className="text-[13px] font-medium text-[var(--ocean-ink)]">{user.fullName}</p>
          <p className="text-[12px] text-[var(--ocean-ink-muted)]">{user.email}</p>
          <p className="text-[12px] text-[var(--ocean-ink-secondary)]">
            احراز هویت دومرحله‌ای: {user.mfaEnabled ? 'فعال' : 'غیرفعال'} · آخرین ورود:{' '}
            {user.lastLoginAtJalali}
          </p>
          <div className="pt-1">
            <Link
              to="/account/settings"
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--ocean-primary)] hover:underline"
            >
              ویرایش پروفایل و تنظیمات امنیتی
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </OceanPanel>

        <OceanPanel className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[14px] font-bold text-[var(--ocean-ink)]">
              <Building2 className="w-4 h-4 text-[var(--ocean-primary)]" />
              سازمان‌های متصل به حساب شما
            </div>
            <Link
              to="/organizations"
              className="text-[12px] text-[var(--ocean-primary)] hover:underline"
            >
              مدیریت سازمان‌ها
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {organizations.map((org) => (
              <div
                key={org.id}
                className="p-3 rounded-[var(--ocean-radius-md)] border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[var(--ocean-ink)] truncate">
                    {org.name}
                  </p>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                    {org.myRoleTitle} · {toPersianDigits(org.workspaceCount)} فضای کاری ·{' '}
                    {org.subscriptionPlanName}
                  </p>
                </div>
                <OceanButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    switchEnvironment({
                      targetShell: 'organization',
                      targetOrganizationId: org.id,
                    });
                    navigate(`/organizations/${org.id}`);
                  }}
                >
                  ورود
                </OceanButton>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};
