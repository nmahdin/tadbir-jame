import React, { useEffect, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CreditCard,
  KeyRound,
  Layers,
  MailPlus,
  Settings,
  Users,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  FREE_PLAN_LIMITS,
  hasVerifiedPermission,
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
import { OceanBackendNotice, OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';

export const OrganizationOverviewPage: React.FC = () => {
  const { organizationId } = useParams<{ organizationId: string }>();
  const navigate = useNavigate();
  const {
    organizations,
    workspaces,
    orgMembers,
    orgInvitations,
    subscriptions,
    plans,
    isBackendConnected,
    activeOrganizationId,
    setActiveOrganizationId,
    switchEnvironment,
  } = useTadbir();

  const org = useMemo(
    () => organizations.find((o) => o.id === organizationId) ?? null,
    [organizations, organizationId]
  );

  useEffect(() => {
    if (org && activeOrganizationId !== org.id) {
      setActiveOrganizationId(org.id);
    }
  }, [org, activeOrganizationId, setActiveOrganizationId]);

  if (!org) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="سازمان مورد نظر یافت نشد یا دسترسی شما لغو شده است"
          description="ممکن است عضویت شما در این سازمان پایان یافته یا شناسه سازمان معتبر نباشد."
        />
      </PageSurface>
    );
  }

  const orgWorkspaces = workspaces.filter((w) => w.ownerType === 'organization' && w.ownerId === org.id);
  const members = orgMembers.filter((m) => m.organizationId === org.id);
  const activeMembers = members.filter((m) => m.status === 'active');
  const pendingInvites = orgInvitations.filter(
    (i) => i.organizationId === org.id && i.status === 'pending'
  );
  const orgSub = subscriptions.find((s) => s.ownerType === 'organization' && s.ownerId === org.id);
  const planSpec = plans.find((p) => p.code === orgSub?.planCode);

  const limits = planSpec?.limits ?? FREE_PLAN_LIMITS.organization;
  const totalActiveProjects = orgWorkspaces.every((w) => w.activeProjectsCount !== null)
    ? orgWorkspaces.reduce((acc, w) => acc + (w.activeProjectsCount ?? 0), 0)
    : null;
  const totalStorageMb = orgWorkspaces.every((w) => w.storageUsedMb !== null)
    ? orgWorkspaces.reduce((acc, w) => acc + (w.storageUsedMb ?? 0), 0)
    : null;

  const quotas: ResourceQuotaMetric[] = [
    { key: 'workspaces', label: 'فضاهای کاری سازمان', unit: 'فضا', used: orgWorkspaces.length, limit: limits.workspaces },
    { key: 'members', label: 'اعضای فعال سازمان', unit: 'نفر', used: activeMembers.length, limit: limits.members },
    { key: 'active_projects', label: 'پروژه‌های فعال مجموع فضاها', unit: 'پروژه', used: totalActiveProjects, limit: limits.activeProjects },
    { key: 'storage_mb', label: 'فضای ذخیره‌سازی سازمان', unit: 'مگابایت', used: totalStorageMb, limit: limits.storageMb },
  ];

  const canManageMembers = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.members.view');
  const canManageInvites = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.invitations.manage');
  const canViewBilling = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.billing.view');
  const canViewRoles = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.roles.view');

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`محیط مدیریت سازمان · /${org.slug}`}
        title={org.name}
        subtitle={org.description}
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <OceanStatusBadge
              tone={org.status === 'active' ? 'success' : 'danger'}
              label={org.status === 'active' ? 'سازمان فعال' : 'تعلیق‌شده'}
            />
            {canManageInvites && (
              <OceanButton
                variant="primary"
                size="sm"
                icon={<MailPlus className="w-3.5 h-3.5" />}
                onClick={() => navigate(`/organizations/${org.id}/invitations`)}
              >
                دعوت عضو جدید
              </OceanButton>
            )}
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<Settings className="w-3.5 h-3.5" />}
              onClick={() => navigate(`/organizations/${org.id}/settings`)}
            >
              تنظیمات سازمان
            </OceanButton>
          </div>
        }
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint={`GET /api/v1/organizations/${org.id}`} compact />
      )}

      {/* Key Organizational Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>اعضای سازمان</span>
            <Users className="w-4 h-4 text-[var(--tadbir-text-muted)]" />
          </div>
          <p className="text-[22px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(activeMembers.length)} فعال
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
            {toPersianDigits(pendingInvites.length)} دعوت‌نامه در انتظار پاسخ
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>فضاهای کاری</span>
            <Layers className="w-4 h-4 text-[var(--tadbir-text-muted)]" />
          </div>
          <p className="text-[22px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(orgWorkspaces.length)} فضای کاری
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">
            سقف طرح فعلی: {toPersianDigits(limits.workspaces)} فضا
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>اشتراک سازمان</span>
            <CreditCard className="w-4 h-4 text-[var(--tadbir-text-muted)]" />
          </div>
          <p className="text-[18px] font-bold text-[var(--tadbir-text-primary)]">
            {orgSub?.planName ?? org.subscriptionPlanName}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">
            {orgSub?.endsAtJalali ? `اعتبار تا ${orgSub.endsAtJalali}` : 'طرح رایگان بدون تاریخ انقضا'}
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>نقش تاییدشده من</span>
            <Building2 className="w-4 h-4 text-[var(--tadbir-text-muted)]" />
          </div>
          <p className="text-[18px] font-bold text-[var(--tadbir-text-primary)]">{org.myRoleTitle}</p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
            {toPersianDigits(org.myPermissions.length)} مجوز سازمانی تأییدشده
          </p>
        </OceanWidget>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Workspaces Owned by this Organization */}
        <OceanWidget className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">فضاهای کاری سازمان</h2>
              <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                عملیات روزانه تیم‌ها در محیط فضای کاری انجام می‌شود.
              </p>
            </div>
            <OceanButton
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/organizations/${org.id}/workspaces`)}
            >
              مدیریت فضاها
            </OceanButton>
          </div>

          <div className="space-y-2.5">
            {orgWorkspaces.map((ws) => (
              <OceanPanel
                key={ws.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">{ws.name}</p>
                    {ws.status === 'read_only_over_quota' && (
                      <OceanStatusBadge tone="error" label="عبور از سهمیه" />
                    )}
                  </div>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                    {toPersianDigits(ws.activatedModuleKeys.length)} ماژول فعال ·{' '}
                    {toPersianDigits(ws.memberCount)} عضو دارای دسترسی · آخرین فعالیت: {ws.lastActivityJalali}
                  </p>
                </div>
                <OceanButton
                  variant="secondary"
                  size="sm"
                  icon={<ArrowLeft className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const res = switchEnvironment({
                      targetShell: 'workspace',
                      targetWorkspaceId: ws.id,
                    });
                    if (res.allowed) navigate(res.redirectPath);
                  }}
                >
                  ورود به فضا
                </OceanButton>
              </OceanPanel>
            ))}
          </div>
        </OceanWidget>

        {/* Quotas & Quick Management Links */}
        <div className="lg:col-span-5 space-y-5">
          <OceanWidget className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">سهمیه منابع سازمان</h2>
              {canViewBilling && (
                <Link
                  to={`/organizations/${org.id}/billing`}
                  className="text-[12px] font-medium text-[var(--tadbir-link)] hover:underline"
                >
                  مدیریت اشتراک
                </Link>
              )}
            </div>
            <div className="space-y-3.5">
              {quotas.map((metric) => (
                <OceanQuotaBar key={metric.key} metric={metric} />
              ))}
            </div>
          </OceanWidget>

          <OceanWidget className="space-y-3">
            <h2 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">دسترسی سریع مدیریت سازمان</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {canManageMembers && (
                <OceanButton
                  variant="secondary"
                  size="sm"
                  icon={<Users className="w-3.5 h-3.5" />}
                  onClick={() => navigate(`/organizations/${org.id}/members`)}
                  className="justify-start"
                >
                  اعضای سازمان
                </OceanButton>
              )}
              {canViewRoles && (
                <OceanButton
                  variant="secondary"
                  size="sm"
                  icon={<KeyRound className="w-3.5 h-3.5" />}
                  onClick={() => navigate(`/organizations/${org.id}/roles`)}
                  className="justify-start"
                >
                  نقش‌ها و مجوزها
                </OceanButton>
              )}
              {canViewBilling && (
                <OceanButton
                  variant="secondary"
                  size="sm"
                  icon={<CreditCard className="w-3.5 h-3.5" />}
                  onClick={() => navigate(`/organizations/${org.id}/billing`)}
                  className="justify-start"
                >
                  اشتراک و مالی سازمان
                </OceanButton>
              )}
              <OceanButton
                variant="secondary"
                size="sm"
                icon={<Settings className="w-3.5 h-3.5" />}
                onClick={() => navigate(`/organizations/${org.id}/settings`)}
                className="justify-start"
              >
                مشخصات و تنظیمات
              </OceanButton>
            </div>
          </OceanWidget>
        </div>
      </div>
    </PageSurface>
  );
};
