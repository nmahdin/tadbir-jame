import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Building2,
  CreditCard,
  Inbox,
  Layers,
  Sliders,
  User,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  FREE_PLAN_LIMITS,
  getSystemMessageReceiptState,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type { ResourceQuotaMetric } from '../../core/types';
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
    isBackendConnected,
    user,
    workspaces,
    organizations,
    subscriptions,
    actionInbox,
    systemMessages,
    activeWorkspaceId,
    switchEnvironment,
  } = useTadbir();

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0],
    [workspaces, activeWorkspaceId]
  );

  const activeSubscription = useMemo(() => {
    if (activeWorkspace.ownerType === 'organization') {
      return (
        subscriptions.find(
          (s) => s.ownerType === 'organization' && s.ownerId === activeWorkspace.ownerId
        ) ?? subscriptions[0]
      );
    }
    return subscriptions.find((s) => s.ownerType === 'personal') ?? subscriptions[0];
  }, [activeWorkspace, subscriptions]);

  const ownerLimits =
    activeSubscription.planTier === 'free'
      ? FREE_PLAN_LIMITS[activeWorkspace.ownerType]
      : activeWorkspace.ownerType === 'personal'
        ? { workspaces: 3, members: 1, activeProjects: 25, storageMb: 2048 }
        : { workspaces: 5, members: 25, activeProjects: 60, storageMb: 10240 };

  const ownerWorkspacesCount = workspaces.filter(
    (w) => w.ownerType === activeWorkspace.ownerType && w.ownerId === activeWorkspace.ownerId
  ).length;

  const quotaMetrics: ResourceQuotaMetric[] = [
    {
      key: 'workspaces',
      label: 'فضاهای کاری',
      unit: 'فضا',
      used: ownerWorkspacesCount,
      limit: ownerLimits.workspaces,
    },
    {
      key: 'members',
      label: 'اعضای مجاز',
      unit: 'نفر',
      used: activeWorkspace.memberCount,
      limit: ownerLimits.members,
    },
    {
      key: 'active_projects',
      label: 'پروژه‌های فعال',
      unit: 'پروژه',
      used: activeWorkspace.activeProjectsCount,
      limit: ownerLimits.activeProjects,
    },
    {
      key: 'storage_mb',
      label: 'فضای ذخیره‌سازی',
      unit: 'مگابایت',
      used: activeWorkspace.storageUsedMb,
      limit: ownerLimits.storageMb,
    },
  ];

  const pendingActions = actionInbox.filter((i) => i.status === 'pending');
  const publishedMessages = systemMessages.filter((m) => m.status === 'published');

  return (
    <div className="space-y-5">
      {!isBackendConnected && <OceanBackendNotice endpoint="/api/v1/workspaces/overview" compact />}

      <PageSurface className="space-y-6">
        <PageHeader
          eyebrow={
            activeWorkspace.ownerType === 'personal'
              ? 'حساب شخصی · محیط فضای کاری'
              : `فضای کاری سازمانی · ${activeWorkspace.ownerName}`
          }
          title={activeWorkspace.name}
          subtitle={activeWorkspace.description}
          actions={
            <>
              <OceanButton
                variant="secondary"
                icon={<Sliders className="w-4 h-4" />}
                onClick={() => navigate(`/workspaces/${activeWorkspace.id}`)}
              >
                مدیریت ماژول‌ها و تنظیمات
              </OceanButton>
              <OceanButton
                variant="primary"
                icon={<Layers className="w-4 h-4" />}
                onClick={() => navigate('/workspaces')}
              >
                فضاهای کاری
              </OceanButton>
            </>
          }
        />

        {/* Operational Summary Row (Calm, Functional — No Giant Vanity Stats) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Current Workspace & Subscription Context */}
          <OceanWidget className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[12px] text-[var(--ocean-ink-muted)]">اشتراک مالک فضای کاری</p>
                <h2 className="text-[16px] font-bold text-[var(--ocean-ink)] mt-0.5">
                  {activeSubscription.planName}
                </h2>
              </div>
              <OceanStatusBadge
                tone={
                  activeSubscription.status === 'active'
                    ? 'success'
                    : activeSubscription.status === 'grace_period'
                      ? 'warning'
                      : 'info'
                }
                label={
                  activeSubscription.status === 'active'
                    ? 'فعال'
                    : activeSubscription.status === 'grace_period'
                      ? 'دوره تنفس ۷ روزه'
                      : 'طرح رایگان'
                }
              />
            </div>

            <div className="text-[12.5px] text-[var(--ocean-ink-secondary)] space-y-1.5 border-t border-[var(--ocean-border-subtle)] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">مالک اشتراک</span>
                <span className="font-medium text-[var(--ocean-ink)]">{activeSubscription.ownerName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">نقش شما در این فضا</span>
                <span className="font-medium text-[var(--ocean-ink)]">{activeWorkspace.myWorkspaceRoleTitle}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ocean-ink-muted)]">ماژول‌های فعال</span>
                <span className="tabular-nums font-medium text-[var(--ocean-ink)]">
                  {toPersianDigits(activeWorkspace.activatedModuleKeys.length)} از{' '}
                  {toPersianDigits(activeWorkspace.entitledModuleKeys.length)} ماژول مجاز
                </span>
              </div>
            </div>

            <div className="pt-1 flex items-center gap-2">
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<CreditCard className="w-3.5 h-3.5" />}
                onClick={() =>
                  navigate(
                    activeWorkspace.ownerType === 'organization'
                      ? `/organizations/${activeWorkspace.ownerId}/billing`
                      : '/billing'
                  )
                }
              >
                جزئیات اشتراک و صورت‌حساب
              </OceanButton>
            </div>
          </OceanWidget>

          {/* Resource Limits & Quotas */}
          <OceanWidget className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-bold text-[var(--ocean-ink)]">
                  مصرف منابع و سهمیه طرح
                </h2>
                <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                  محدودیت‌های مصوب بر اساس مالک اشتراک ({activeWorkspace.ownerType === 'personal' ? 'شخصی' : 'سازمانی'})
                </p>
              </div>
              <Link
                to={
                  activeWorkspace.ownerType === 'organization'
                    ? `/organizations/${activeWorkspace.ownerId}/billing/plans`
                    : '/billing/plans'
                }
                className="text-[12.5px] font-medium text-[var(--ocean-primary)] hover:underline whitespace-nowrap"
              >
                مقایسه طرح‌ها
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {quotaMetrics.map((metric) => (
                <OceanQuotaBar key={metric.key} metric={metric} />
              ))}
            </div>
          </OceanWidget>
        </div>

        {/* Pending Actions (CORE-REQ) & System Messages (SYS-MSG) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <OceanPanel className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                <Inbox className="w-4 h-4 text-[var(--ocean-primary)]" />
                <span>صندوق اقدامات نیازمند پیگیری (CORE-REQ)</span>
              </h2>
              <Link to="/inbox" className="text-[12px] font-medium text-[var(--ocean-primary)] hover:underline">
                مشاهده همه ({toPersianDigits(pendingActions.length)})
              </Link>
            </div>

            <div className="divide-y divide-[var(--ocean-border-subtle)] bg-[var(--ocean-surface)] rounded-[12px] border border-[var(--ocean-border-subtle)]">
              {pendingActions.map((req) => (
                <div key={req.id} className="p-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--ocean-ink)] truncate">
                      {req.title}
                    </p>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5 line-clamp-1">
                      {req.sourceModule} · {req.createdAtJalali}
                    </p>
                  </div>
                  <Link
                    to={req.targetRoute}
                    className="text-[12px] font-medium text-[var(--ocean-primary)] hover:underline shrink-0 flex items-center gap-1"
                  >
                    <span>بررسی</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </OceanPanel>

          <OceanPanel className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[var(--ocean-primary)]" />
                <span>پیام‌های رسمی پلتفرم (SYS-MSG)</span>
              </h2>
              <Link to="/messages" className="text-[12px] font-medium text-[var(--ocean-primary)] hover:underline">
                همه پیام‌ها
              </Link>
            </div>

            <div className="divide-y divide-[var(--ocean-border-subtle)] bg-[var(--ocean-surface)] rounded-[12px] border border-[var(--ocean-border-subtle)]">
              {publishedMessages.map((msg) => {
                const receipt = getSystemMessageReceiptState(msg);
                return (
                  <div key={msg.id} className="p-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[var(--ocean-ink)] truncate">
                        {msg.title}
                      </p>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                        {msg.code} · {receipt.labelFa}
                      </p>
                    </div>
                    <OceanStatusBadge
                      tone={
                        receipt.state === 'acknowledged'
                          ? 'success'
                          : receipt.state === 'read_only'
                            ? 'warning'
                            : 'info'
                      }
                      label={receipt.state === 'acknowledged' ? 'تأییدشده' : 'نیاز به تأیید'}
                    />
                  </div>
                );
              })}
            </div>
          </OceanPanel>
        </div>

        {/* Account Quick Context & Authorized Organizations */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
          <OceanPanel className="space-y-2.5">
            <div className="flex items-center gap-2 text-[13.5px] font-bold text-[var(--ocean-ink)]">
              <User className="w-4 h-4 text-[var(--ocean-primary)]" />
              <span>اطلاعات حساب کاربری</span>
            </div>
            <p className="text-[13px] font-medium text-[var(--ocean-ink)]">{user.fullName}</p>
            <p dir="ltr" className="text-[12px] font-mono text-[var(--ocean-ink-muted)] text-right">
              {user.email}
            </p>
            <p className="text-[12px] text-[var(--ocean-ink-muted)]">
              احراز هویت دومرحله‌ای: {user.mfaEnabled ? 'فعال' : 'غیرفعال'} · آخرین ورود:{' '}
              {user.lastLoginAtJalali}
            </p>
            <Link
              to="/account/settings"
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--ocean-primary)] hover:underline pt-1"
            >
              <span>ویرایش پروفایل و تنظیمات امنیتی</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </OceanPanel>

          <OceanPanel className="lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[13.5px] font-bold text-[var(--ocean-ink)]">
                <Building2 className="w-4 h-4 text-[var(--ocean-primary)]" />
                <span>سازمان‌های متصل به حساب شما</span>
              </div>
              <Link
                to="/organizations"
                className="text-[12px] font-medium text-[var(--ocean-primary)] hover:underline"
              >
                مدیریت سازمان‌ها
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {organizations.map((org) => (
                <div
                  key={org.id}
                  className="rounded-[12px] bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)] p-3 flex items-center justify-between gap-2"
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
                    variant="secondary"
                    onClick={() => {
                      const res = switchEnvironment({
                        targetShell: 'organization',
                        targetOrganizationId: org.id,
                      });
                      navigate(res.redirectPath);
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
    </div>
  );
};
