import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Boxes,
  Briefcase,
  Building2,
  CheckCircle2,
  CreditCard,
  Crown,
  HardDrive,
  Layers,
  Lock,
  Plus,
  Settings,
  ShieldAlert,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  computeOwnerUsageSummary,
  computeWorkspaceModuleBreakdown,
  formatToman,
  getMinimumPlanForModule,
  hasVerifiedPermission,
  resolveModuleLifecycleState,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type { BillingOwnerType, Workspace } from '../../core/types';
import { OceanQuotaBar, OceanStatusBadge } from '../../shared/ocean-ui/OceanPrimitives';
import { CampaignsDashboardWidget } from '../engagement/components/CampaignsDashboardWidget';

type ModuleFilterTab = 'all' | 'activated' | 'entitled' | 'locked' | 'unavailable';

function WorkspaceBadgeIcon({
  iconKey,
  className = 'w-4 h-4',
}: {
  iconKey: Workspace['iconKey'];
  className?: string;
}) {
  if (iconKey === 'user') return <User className={className} />;
  if (iconKey === 'briefcase') return <Briefcase className={className} />;
  if (iconKey === 'building') return <Building2 className={className} />;
  return <Layers className={className} />;
}

export function WorkspaceHubPage() {
  const navigate = useNavigate();
  const {
    user,
    organizations,
    workspaces,
    orgMembers,
    subscriptions,
    plans,
    registeredModules,
    activeWorkspace,
    activeOwnerSubscription,
    switchEnvironment,
    toggleWorkspaceModule,
    createWorkspace,
    createOrganization,
    changeOwnerSubscriptionPlan,
  } = useTadbir();

  // Filter accounts tab: 'all' | 'personal' | `org:${orgId}`
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [moduleFilter, setModuleFilter] = useState<ModuleFilterTab>('all');

  // Create Workspace Modal
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [wsName, setWsName] = useState('');
  const [wsDesc, setWsDesc] = useState('');
  const [wsOwnerChoice, setWsOwnerChoice] = useState<string>('personal');
  const [wsFormError, setWsFormError] = useState<string | null>(null);

  // Create Organization Modal
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgDesc, setOrgDesc] = useState('');
  const [orgFormError, setOrgFormError] = useState<string | null>(null);

  // Active workspace owner usage & breakdown
  const activeOwnerUsage = useMemo(
    () =>
      computeOwnerUsageSummary({
        ownerType: activeWorkspace.ownerType,
        ownerId: activeWorkspace.ownerId,
        workspaces,
        orgMembers,
        subscription: activeOwnerSubscription,
        plans,
      }),
    [activeWorkspace, workspaces, orgMembers, activeOwnerSubscription, plans]
  );

  const canManageActiveWsModules = hasVerifiedPermission(
    activeWorkspace.myWorkspacePermissions,
    'workspace',
    'workspace.modules.manage'
  );

  const activeModuleBreakdown = useMemo(
    () =>
      computeWorkspaceModuleBreakdown(
        activeWorkspace,
        registeredModules,
        canManageActiveWsModules
      ),
    [activeWorkspace, registeredModules, canManageActiveWsModules]
  );

  // Owner selected in Explorer Strip (defaults to active workspace's owner when 'all' is selected)
  const inspectedOwner = useMemo(() => {
    if (ownerFilter === 'personal') {
      return {
        ownerType: 'personal' as BillingOwnerType,
        ownerId: user.id,
        ownerName: `حساب شخصی (${user.fullName})`,
      };
    }
    if (ownerFilter.startsWith('org:')) {
      const orgId = ownerFilter.replace('org:', '');
      const org = organizations.find((o) => o.id === orgId);
      if (org) {
        return {
          ownerType: 'organization' as BillingOwnerType,
          ownerId: org.id,
          ownerName: org.name,
        };
      }
    }
    return {
      ownerType: activeWorkspace.ownerType,
      ownerId: activeWorkspace.ownerId,
      ownerName: activeWorkspace.ownerName,
    };
  }, [ownerFilter, user.id, user.fullName, organizations, activeWorkspace]);

  const inspectedSub = useMemo(
    () =>
      subscriptions.find(
        (s) => s.ownerType === inspectedOwner.ownerType && s.ownerId === inspectedOwner.ownerId
      ),
    [subscriptions, inspectedOwner]
  );

  const inspectedUsage = useMemo(
    () =>
      computeOwnerUsageSummary({
        ownerType: inspectedOwner.ownerType,
        ownerId: inspectedOwner.ownerId,
        workspaces,
        orgMembers,
        subscription: inspectedSub,
        plans,
      }),
    [inspectedOwner, workspaces, orgMembers, inspectedSub, plans]
  );

  const inspectedPublishedPlans = useMemo(
    () =>
      plans.filter(
        (p) => p.targetOwner === inspectedOwner.ownerType && p.versionStatus === 'published'
      ),
    [plans, inspectedOwner.ownerType]
  );

  const filteredWorkspaces = useMemo(() => {
    if (ownerFilter === 'all') return workspaces;
    if (ownerFilter === 'personal') return workspaces.filter((w) => w.ownerType === 'personal');
    const orgId = ownerFilter.replace('org:', '');
    return workspaces.filter((w) => w.ownerType === 'organization' && w.ownerId === orgId);
  }, [ownerFilter, workspaces]);

  const visibleModules = useMemo(() => {
    if (moduleFilter === 'activated') return activeModuleBreakdown.activated;
    if (moduleFilter === 'entitled') return activeModuleBreakdown.entitledInactive;
    if (moduleFilter === 'locked') return activeModuleBreakdown.lockedByPlan;
    if (moduleFilter === 'unavailable') {
      return [...activeModuleBreakdown.unavailable, ...activeModuleBreakdown.permissionDenied];
    }
    return registeredModules;
  }, [moduleFilter, activeModuleBreakdown, registeredModules]);

  const modalOwnerQuota = useMemo(() => {
    const ownerType: BillingOwnerType = wsOwnerChoice === 'personal' ? 'personal' : 'organization';
    const ownerId = wsOwnerChoice === 'personal' ? user.id : wsOwnerChoice.replace('org:', '');
    const sub = subscriptions.find((s) => s.ownerType === ownerType && s.ownerId === ownerId);
    return computeOwnerUsageSummary({
      ownerType,
      ownerId,
      workspaces,
      orgMembers,
      subscription: sub,
      plans,
    });
  }, [wsOwnerChoice, user.id, subscriptions, workspaces, orgMembers, plans]);

  const openCreateWsModal = (defaultOwner?: string) => {
    setWsOwnerChoice(
      defaultOwner ??
        (inspectedOwner.ownerType === 'organization'
          ? `org:${inspectedOwner.ownerId}`
          : 'personal')
    );
    setWsFormError(null);
    setCreateWsOpen(true);
  };

  const handleCreateWs = (e: React.FormEvent) => {
    e.preventDefault();
    const ownerType: BillingOwnerType = wsOwnerChoice === 'personal' ? 'personal' : 'organization';
    const ownerId = wsOwnerChoice === 'personal' ? user.id : wsOwnerChoice.replace('org:', '');
    const res = createWorkspace({
      name: wsName,
      description: wsDesc,
      ownerType,
      ownerId,
    });
    if (!res.ok) {
      setWsFormError(res.message);
      return;
    }
    setCreateWsOpen(false);
    setWsName('');
    setWsDesc('');
    setWsFormError(null);
  };

  const handleCreateOrg = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createOrganization({
      name: orgName,
      slug: orgSlug,
      description: orgDesc,
    });
    if (!res.ok) {
      setOrgFormError(res.message);
      return;
    }
    setCreateOrgOpen(false);
    setOrgName('');
    setOrgSlug('');
    setOrgDesc('');
    setOrgFormError(null);
    if (res.createdId) {
      setOwnerFilter(`org:${res.createdId}`);
    }
  };

  const ownerTabs = useMemo(
    () => [
      { id: 'all', label: 'همه فضاها', count: workspaces.length },
      {
        id: 'personal',
        label: 'حساب شخصی',
        count: workspaces.filter((w) => w.ownerType === 'personal').length,
      },
      ...organizations.map((org) => ({
        id: `org:${org.id}`,
        label: org.name,
        count: workspaces.filter((w) => w.ownerType === 'organization' && w.ownerId === org.id)
          .length,
      })),
    ],
    [workspaces, organizations]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="معماری چندحسابی و فضاهای کاری"
        title="مرکز حساب‌ها، فضاهای کاری و اشتراک‌ها"
        subtitle="هر کاربر می‌تواند هم‌زمان دارای حساب شخصی و عضو چندین سازمان باشد. هر حساب اشتراک، سهمیه و ماژول‌های مجاز مستقل دارد و در هر فضای کاری می‌توان ماژول‌های مجاز را به‌دلخواه فعال یا غیرفعال کرد."
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Building2 className="w-4 h-4" />}
              onClick={() => {
                setOrgFormError(null);
                setCreateOrgOpen(true);
              }}
            >
              سازمان جدید
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => openCreateWsModal()}
            >
              فضای کاری جدید
            </Button>
          </>
        }
      />

      {/* Row 1: 4 Bento KPI Cards matching exact previous Dashboard grid */}
      <section aria-label="خلاصه فضای کاری و سهمیه فعال" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Royal-Blue Bento Hero Card — Active Workspace */}
        <div className="bento-hero-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12px] text-white/80 font-medium">فضای کاری فعال فعلی</p>
              <h2 className="text-[17px] font-bold text-white mt-1 truncate">
                {activeWorkspace.name}
              </h2>
              <p className="text-[11.5px] text-white/80 mt-0.5 truncate">
                {activeWorkspace.ownerType === 'personal' ? 'مالکیت: حساب شخصی' : `سازمان: ${activeWorkspace.ownerName}`}
              </p>
            </div>
            <span className="w-10 h-10 rounded-2xl bg-white/18 text-white flex items-center justify-center shrink-0">
              <WorkspaceBadgeIcon iconKey={activeWorkspace.iconKey} className="w-5 h-5" />
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15">
            <span className="text-[11.5px] font-medium text-white/90 truncate">
              {activeWorkspace.myWorkspaceRoleTitle}
            </span>
            <Link
              to={`/workspaces/${activeWorkspace.id}`}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-white bg-white/18 hover:bg-white/28 px-2.5 py-1 rounded-xl transition-colors shrink-0"
            >
              <span>کنسول فضا</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Card 2: Active vs Available vs Locked Modules */}
        <div className="woodsy-card p-5 flex flex-col justify-between gap-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400 font-medium">
                ماژول‌های این فضای کاری
              </p>
              <p className="text-[22px] font-bold text-[#0F172A] dark:text-white mt-1 tabular-nums">
                {toPersianDigits(activeModuleBreakdown.activated.length)}{' '}
                <span className="text-[13px] font-medium text-[#64748B] dark:text-slate-400">
                  فعال از {toPersianDigits(activeWorkspace.entitledModuleKeys.length)} مجاز
                </span>
              </p>
            </div>
            <span className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-500/18 text-[#2563EB] dark:text-blue-300 flex items-center justify-center shrink-0">
              <Boxes className="w-5 h-5" />
            </span>
          </div>
          <div className="flex items-center justify-between text-[11.5px] pt-2 border-t border-[#E6ECF8] dark:border-slate-800">
            <span className="text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
              {toPersianDigits(activeModuleBreakdown.entitledInactive.length)} قابل فعال‌سازی
            </span>
            <span className="text-amber-600 dark:text-amber-400 font-medium tabular-nums">
              {toPersianDigits(activeModuleBreakdown.lockedByPlan.length)} قفل در طرح
            </span>
          </div>
        </div>

        {/* Card 3: Owner Workspaces & Members Quota */}
        <div className="woodsy-card p-5 flex flex-col justify-between gap-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400 font-medium">
                سهمیه فضاها و اعضای مالک
              </p>
              <p className="text-[22px] font-bold text-[#0F172A] dark:text-white mt-1 tabular-nums">
                {toPersianDigits(activeOwnerUsage.workspacesUsed)} از{' '}
                {toPersianDigits(activeOwnerUsage.limits.workspaces)}{' '}
                <span className="text-[13px] font-medium text-[#64748B] dark:text-slate-400">
                  فضا
                </span>
              </p>
            </div>
            <span className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-500/18 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </span>
          </div>
          <div className="flex items-center justify-between text-[11.5px] pt-2 border-t border-[#E6ECF8] dark:border-slate-800">
            <span className="text-[#475569] dark:text-slate-300 tabular-nums">
              اعضا: {toPersianDigits(activeOwnerUsage.membersUsed)} از{' '}
              {toPersianDigits(activeOwnerUsage.limits.members)} نفر
            </span>
            <span
              className={`font-semibold ${
                activeOwnerUsage.canCreateWorkspace
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {activeOwnerUsage.canCreateWorkspace ? 'ظرفیت باز' : 'در سقف سهمیه'}
            </span>
          </div>
        </div>

        {/* Card 4: Active Owner Subscription & Storage */}
        <div className="woodsy-card p-5 flex flex-col justify-between gap-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12px] text-[#64748B] dark:text-slate-400 font-medium">
                اشتراک مالک فعال
              </p>
              <p className="text-[18px] font-bold text-[#0F172A] dark:text-white mt-1 truncate">
                {activeOwnerSubscription?.planName ?? 'طرح رایگان'}
              </p>
            </div>
            <span
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                activeOwnerUsage.isAnyOverQuota
                  ? 'bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300'
                  : 'bg-emerald-50 dark:bg-emerald-500/18 text-emerald-600 dark:text-emerald-300'
              }`}
            >
              <CreditCard className="w-5 h-5" />
            </span>
          </div>
          <div className="flex items-center justify-between text-[11.5px] pt-2 border-t border-[#E6ECF8] dark:border-slate-800">
            <span className="text-[#475569] dark:text-slate-300 tabular-nums flex items-center gap-1">
              <HardDrive className="w-3.5 h-3.5 text-[#64748B]" />
              {toPersianDigits(activeOwnerUsage.storageUsedMb)} /{' '}
              {toPersianDigits(activeOwnerUsage.limits.storageMb)} MB
            </span>
            <Link
              to={
                activeWorkspace.ownerType === 'organization'
                  ? `/organizations/${activeWorkspace.ownerId}/billing/plans`
                  : '/billing/plans'
              }
              className="text-[#2563EB] dark:text-blue-400 font-semibold hover:underline"
            >
              مدیریت طرح
            </Link>
          </div>
        </div>
      </section>

      {/* Campaigns Dashboard Widget: Active Campaigns, Live Goal Progress & Recent Activities */}
      <CampaignsDashboardWidget />

      {/* Row 2: Accounts, Subscriptions & Workspaces Explorer */}
      <section aria-label="مدیریت حساب‌ها و فضاهای کاری" className="woodsy-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div>
            <h2 className="text-[16.5px] font-bold text-[#0F172A] dark:text-white">
              حساب‌ها، سازمان‌ها و فضاهای کاری من
            </h2>
            <p className="text-[12.5px] text-[#64748B] dark:text-slate-400 mt-0.5">
              بین حساب شخصی و سازمان‌ها فیلتر کنید، روی هر فضا کلیک کنید تا فوراً محیط فعال و منوی سایدبار تغییر کند.
            </p>
          </div>
          <AnimatedTabs
            layoutId="hub-owner-filter-tabs"
            size="sm"
            ariaLabel="فیلتر بر اساس مالک حساب"
            activeId={ownerFilter}
            onChange={setOwnerFilter}
            tabs={ownerTabs}
          />
        </div>

        {/* Selected Owner Subscription, Live Quotas & Instant Plan Switcher */}
        <div className="rounded-2xl bg-[#F8FAFD] dark:bg-[#0F172A]/80 border border-[#E6ECF8] dark:border-slate-800 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  inspectedOwner.ownerType === 'personal'
                    ? 'bg-blue-100/80 dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-300'
                    : 'bg-indigo-100/80 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300'
                }`}
              >
                {inspectedOwner.ownerType === 'personal' ? (
                  <User className="w-5 h-5" />
                ) : (
                  <Building2 className="w-5 h-5" />
                )}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[14.5px] font-bold text-[#0F172A] dark:text-white">
                    {inspectedOwner.ownerName}
                  </h3>
                  <OceanStatusBadge
                    tone={
                      inspectedUsage.isAnyOverQuota
                        ? 'warning'
                        : inspectedSub?.planTier === 'free'
                          ? 'neutral'
                          : 'success'
                    }
                    label={
                      inspectedUsage.isAnyOverQuota
                        ? `${inspectedSub?.planName ?? 'رایگان'} · عبور از سهمیه`
                        : inspectedSub?.planName ?? 'طرح رایگان'
                    }
                  />
                </div>
                <p className="text-[12px] text-[#64748B] dark:text-slate-400 mt-1">
                  {inspectedOwner.ownerType === 'personal'
                    ? 'حساب شخصی تک‌کاربره است و سهمیه فضا، پروژه و ماژول‌های آن مستقل از سازمان‌ها محاسبه می‌شود.'
                    : 'سازمان یک مالک تیمی مستقل با اعضا، نقش‌ها، اشتراک و فضاهای کاری مجزا است.'}
                </p>
              </div>
            </div>

            {/* Interactive Plan Simulator / Switcher */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11.5px] text-[#64748B] dark:text-slate-400 ml-1">
                تست تغییر اشتراک:
              </span>
              {inspectedPublishedPlans.map((plan) => {
                const isCurrent = inspectedSub?.planCode === plan.code;
                return (
                  <button
                    key={plan.code}
                    type="button"
                    disabled={isCurrent}
                    onClick={() =>
                      changeOwnerSubscriptionPlan({
                        ownerType: inspectedOwner.ownerType,
                        ownerId: inspectedOwner.ownerId,
                        planCode: plan.code,
                      })
                    }
                    className={`h-8 px-3 rounded-xl text-[12px] font-medium transition-colors cursor-pointer disabled:cursor-default ${
                      isCurrent
                        ? 'bg-[#2563EB] text-white font-semibold'
                        : 'bg-white dark:bg-[#17233D] border border-[#D4DFF2] dark:border-slate-700 text-[#334155] dark:text-slate-200 hover:bg-[#EBF2FF] hover:text-[#1D4ED8] dark:hover:bg-blue-500/20'
                    }`}
                  >
                    {plan.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 Live Quota Bars for the Inspected Owner */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-[#E6ECF8] dark:border-slate-800">
            {inspectedUsage.metrics.map((metric) => (
              <OceanQuotaBar key={metric.key} metric={metric} />
            ))}
          </div>

          {inspectedUsage.isAnyOverQuota && (
            <div className="rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/90 dark:border-amber-800/60 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px] text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  مصرف فعلی «{inspectedOwner.ownerName}» بالاتر از سقف طرح فعلی است. داده‌های موجود شما کاملاً حفظ می‌شوند، اما ساخت فضای کاری یا پروژه جدید تا زمان ارتقای طرح مسدود است.
                </span>
              </div>
              <Button
                variant="subtle"
                size="sm"
                onClick={() => {
                  const nextPaid = inspectedPublishedPlans.find((p) => p.tier !== 'free');
                  if (nextPaid) {
                    changeOwnerSubscriptionPlan({
                      ownerType: inspectedOwner.ownerType,
                      ownerId: inspectedOwner.ownerId,
                      planCode: nextPaid.code,
                    });
                  }
                }}
              >
                ارتقای سریع طرح
              </Button>
            </div>
          )}
        </div>

        {/* Workspace Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredWorkspaces.map((ws) => {
            const isActive = ws.id === activeWorkspace.id;
            const wsSub = subscriptions.find(
              (s) => s.ownerType === ws.ownerType && s.ownerId === ws.ownerId
            );
            const wsOver = ws.status === 'read_only_over_quota';
            const activeMods = registeredModules.filter((m) =>
              ws.activatedModuleKeys.includes(m.key)
            );
            const inactiveEntitledCount = ws.entitledModuleKeys.filter(
              (k) => !ws.activatedModuleKeys.includes(k)
            ).length;

            return (
              <article
                key={ws.id}
                className={`rounded-[20px] p-4.5 border transition-all duration-200 flex flex-col justify-between gap-4 ${
                  isActive
                    ? 'bg-[#F6F9FF] dark:bg-blue-950/25 border-[#2563EB] dark:border-blue-500/70 ring-1 ring-[#2563EB]/20'
                    : 'bg-white dark:bg-[#131F3B]/85 border-[#DCE5F5] dark:border-slate-700/70 hover:border-[#93C5FD] dark:hover:border-blue-500/45'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Row: Icon, Name, Owner, Status */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-[#2563EB] text-white'
                            : ws.ownerType === 'personal'
                              ? 'bg-blue-50 dark:bg-blue-500/18 text-[#2563EB] dark:text-blue-300'
                              : 'bg-indigo-50 dark:bg-indigo-500/18 text-indigo-600 dark:text-indigo-300'
                        }`}
                      >
                        <WorkspaceBadgeIcon iconKey={ws.iconKey} className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[14.5px] font-bold text-[#0F172A] dark:text-white truncate">
                          {ws.name}
                        </h3>
                        <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                          {ws.ownerType === 'personal' ? 'حساب شخصی' : ws.ownerName} ·{' '}
                          <span className="text-[#2563EB] dark:text-blue-300 font-medium">
                            {wsSub?.planName ?? 'رایگان'}
                          </span>
                        </p>
                      </div>
                    </div>

                    {isActive ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#2563EB] text-white text-[11px] font-semibold shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        فعال فعلی
                      </span>
                    ) : wsOver ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-medium shrink-0">
                        <AlertTriangle className="w-3 h-3" />
                        عبور سهمیه
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#64748B] dark:text-slate-400 bg-[#F4F7FE] dark:bg-slate-800 px-2 py-0.5 rounded-lg shrink-0">
                        {ws.ownerType === 'personal' ? 'شخصی' : 'سازمانی'}
                      </span>
                    )}
                  </div>

                  <p className="text-[12px] text-[#475569] dark:text-slate-300 leading-relaxed line-clamp-2">
                    {ws.description}
                  </p>

                  {/* Metrics Row */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F8FAFD] dark:bg-[#0F172A]/70 border border-[#E6ECF8] dark:border-slate-800 p-2.5 text-center">
                    <div>
                      <p className="text-[10.5px] text-[#64748B] dark:text-slate-400">اعضا</p>
                      <p className="text-[12.5px] font-bold text-[#0F172A] dark:text-white tabular-nums mt-0.5">
                        {toPersianDigits(ws.memberCount)} نفر
                      </p>
                    </div>
                    <div className="border-x border-[#E6ECF8] dark:border-slate-800">
                      <p className="text-[10.5px] text-[#64748B] dark:text-slate-400">پروژه‌ها</p>
                      <p className="text-[12.5px] font-bold text-[#0F172A] dark:text-white tabular-nums mt-0.5">
                        {toPersianDigits(ws.activeProjectsCount ?? 0)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10.5px] text-[#64748B] dark:text-slate-400">حافظه</p>
                      <p className="text-[12.5px] font-bold text-[#0F172A] dark:text-white tabular-nums mt-0.5">
                        {toPersianDigits(ws.storageUsedMb ?? 0)} MB
                      </p>
                    </div>
                  </div>

                  {/* Active Modules Preview */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#475569] dark:text-slate-300">
                        ماژول‌های فعال ({toPersianDigits(activeMods.length)})
                      </span>
                      <span className="text-[#64748B] dark:text-slate-400 tabular-nums">
                        +{toPersianDigits(inactiveEntitledCount)} قابل فعال‌سازی
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeMods.slice(0, 5).map((m) => (
                        <span
                          key={m.key}
                          className="text-[11px] font-medium px-2 py-0.5 rounded-lg bg-[#EFF6FF] dark:bg-blue-500/18 text-[#1D4ED8] dark:text-blue-200 border border-[#BFDBFE]/70 dark:border-blue-400/25"
                        >
                          {m.titleFa}
                        </span>
                      ))}
                      {activeMods.length > 5 && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-lg bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300 tabular-nums">
                          +{toPersianDigits(activeMods.length - 5)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-3 border-t border-[#E6ECF8] dark:border-slate-800 flex items-center justify-between gap-2">
                  {isActive ? (
                    <Button
                      variant="subtle"
                      size="sm"
                      className="flex-1"
                      icon={<Settings className="w-3.5 h-3.5" />}
                      onClick={() => navigate(`/workspaces/${ws.id}`)}
                    >
                      تنظیمات و ۲۲ ماژول
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="primary"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          switchEnvironment({ targetShell: 'workspace', targetWorkspaceId: ws.id });
                        }}
                      >
                        جابه‌جایی به این فضا
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`تنظیمات ${ws.name}`}
                        icon={<Settings className="w-3.5 h-3.5" />}
                        onClick={() => {
                          switchEnvironment({ targetShell: 'workspace', targetWorkspaceId: ws.id });
                          navigate(`/workspaces/${ws.id}`);
                        }}
                      >
                        جزئیات
                      </Button>
                    </>
                  )}
                </div>
              </article>
            );
          })}

          {/* Create Workspace Action Card */}
          <button
            type="button"
            onClick={() => openCreateWsModal()}
            className="rounded-[20px] p-5 border border-dashed border-[#BFD1EE] dark:border-slate-700 bg-[#F8FAFD]/70 dark:bg-[#0F172A]/45 hover:bg-[#EFF6FF]/75 dark:hover:bg-blue-950/25 hover:border-[#2563EB] transition-all flex flex-col items-center justify-center text-center gap-2.5 min-h-[220px] cursor-pointer group"
          >
            <span className="w-11 h-11 rounded-2xl bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-300 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Plus className="w-5 h-5" />
            </span>
            <div>
              <p className="text-[14px] font-bold text-[#0F172A] dark:text-white">
                ایجاد فضای کاری جدید
              </p>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400 mt-1 max-w-[240px]">
                {inspectedUsage.canCreateWorkspace
                  ? `ظرفیت مجاز برای «${inspectedOwner.ownerName}»: ${toPersianDigits(
                      inspectedUsage.workspacesUsed
                    )} از ${toPersianDigits(inspectedUsage.limits.workspaces)} فضا`
                  : `سقف فضاهای کاری «${inspectedOwner.ownerName}» پر است (${toPersianDigits(
                      inspectedUsage.workspacesUsed
                    )}/${toPersianDigits(inspectedUsage.limits.workspaces)})`}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Row 3: Live Active Workspace Module Availability & Access Matrix */}
      <section aria-label="مدیریت زنده ماژول‌های فضای کاری فعال" className="woodsy-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[16.5px] font-bold text-[#0F172A] dark:text-white">
                دسترسی و فعال‌سازی ماژول‌ها در «{activeWorkspace.name}»
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-300">
                {activeOwnerSubscription?.planName ?? 'طرح رایگان'}
              </span>
            </div>
            <p className="text-[12.5px] text-[#64748B] dark:text-slate-400 mt-0.5">
              با فعال یا غیرفعال کردن هر ماژول مجاز، منوی «ماژول‌های فعال این فضا» در سایدبار به‌صورت آنی بروزرسانی می‌شود.
            </p>
          </div>

          <AnimatedTabs
            layoutId="hub-module-filter-tabs"
            size="sm"
            ariaLabel="فیلتر وضعیت ماژول‌ها"
            activeId={moduleFilter}
            onChange={(id) => setModuleFilter(id as ModuleFilterTab)}
            tabs={[
              { id: 'all', label: 'همه', count: registeredModules.length },
              { id: 'activated', label: 'فعال', count: activeModuleBreakdown.activated.length },
              {
                id: 'entitled',
                label: 'قابل فعال‌سازی',
                count: activeModuleBreakdown.entitledInactive.length,
              },
              {
                id: 'locked',
                label: 'قفل در طرح',
                count: activeModuleBreakdown.lockedByPlan.length,
              },
              {
                id: 'unavailable',
                label: 'غیرقابل دسترس',
                count:
                  activeModuleBreakdown.unavailable.length +
                  activeModuleBreakdown.permissionDenied.length,
              },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {visibleModules.map((mod) => {
            const lifecycle = resolveModuleLifecycleState({
              module: mod,
              workspace: activeWorkspace,
              canManageModules: canManageActiveWsModules,
            });
            const minPlan =
              lifecycle.state === 'not_entitled'
                ? getMinimumPlanForModule(mod.key, activeWorkspace.ownerType, plans)
                : null;

            const badgeTone =
              lifecycle.state === 'activated'
                ? 'success'
                : lifecycle.state === 'entitled'
                  ? 'info'
                  : lifecycle.state === 'not_entitled'
                    ? 'warning'
                    : lifecycle.state === 'permission_denied'
                      ? 'danger'
                      : 'neutral';

            return (
              <div
                key={mod.key}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                  lifecycle.state === 'activated'
                    ? 'bg-[#F8FBFF] dark:bg-blue-950/20 border-[#BFDBFE] dark:border-blue-500/40'
                    : lifecycle.state === 'not_entitled'
                      ? 'bg-[#FFFCF5] dark:bg-amber-950/12 border-[#FDE68A]/80 dark:border-amber-800/45'
                      : 'bg-white dark:bg-[#131F3B]/80 border-[#E6ECF8] dark:border-slate-800'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold text-[#0F172A] dark:text-white truncate">
                        {mod.titleFa}
                      </p>
                      <p
                        dir="ltr"
                        className="text-[10.5px] font-mono text-[#64748B] dark:text-slate-400 text-right"
                      >
                        {mod.titleEn} · {mod.category === 'shared' ? 'اشتراکی' : 'تخصصی'}
                      </p>
                    </div>
                    <OceanStatusBadge tone={badgeTone} label={lifecycle.statusLabelFa} />
                  </div>
                  <p className="text-[12px] text-[#475569] dark:text-slate-300 leading-relaxed">
                    {mod.summary}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#E6ECF8] dark:border-slate-800/80 flex items-center justify-between gap-2">
                  {lifecycle.state === 'activated' ? (
                    <>
                      <Link
                        to={`/workspaces/${activeWorkspace.id}/modules/${mod.routeSlug}`}
                        className="text-[12px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                      >
                        <span>ورود به ماژول</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </Link>
                      {lifecycle.canToggleActivation && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => toggleWorkspaceModule(activeWorkspace.id, mod.key)}
                        >
                          غیرفعال‌سازی
                        </Button>
                      )}
                    </>
                  ) : lifecycle.state === 'entitled' && lifecycle.canToggleActivation ? (
                    <>
                      <span className="text-[11.5px] text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        مجاز در اشتراک فعلی
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => toggleWorkspaceModule(activeWorkspace.id, mod.key)}
                      >
                        فعال‌سازی
                      </Button>
                    </>
                  ) : lifecycle.state === 'not_entitled' ? (
                    <>
                      <span className="text-[11px] text-amber-700 dark:text-amber-300 font-medium inline-flex items-center gap-1 truncate">
                        <Crown className="w-3.5 h-3.5 shrink-0" />
                        {minPlan
                          ? `در طرح ${minPlan.planName} (${formatToman(minPlan.monthlyPriceToman)}/ماه)`
                          : 'خارج از طرح‌های این نوع مالک'}
                      </span>
                      {minPlan && (
                        <Button
                          variant="subtle"
                          size="sm"
                          onClick={() =>
                            changeOwnerSubscriptionPlan({
                              ownerType: activeWorkspace.ownerType,
                              ownerId: activeWorkspace.ownerId,
                              planCode: minPlan.planCode,
                            })
                          }
                        >
                          ارتقا
                        </Button>
                      )}
                    </>
                  ) : lifecycle.state === 'permission_denied' ? (
                    <span className="text-[11.5px] text-rose-600 dark:text-rose-300 inline-flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      نقش «{activeWorkspace.myWorkspaceRoleTitle}» مجوز ندارد
                    </span>
                  ) : (
                    <span className="text-[11.5px] text-[#64748B] dark:text-slate-400 inline-flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      ماژول تخصصی — در نسخه آینده فعال می‌شود
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Create Workspace Modal */}
      <Modal
        open={createWsOpen}
        onClose={() => setCreateWsOpen(false)}
        title="ایجاد فضای کاری جدید"
        subtitle="مالکیت فضای کاری (حساب شخصی یا سازمان) سقف فضاها، اعضا و ماژول‌های مجاز را مشخص می‌کند."
        size="md"
      >
        <form onSubmit={handleCreateWs} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="hub-ws-owner" className="block text-[12.5px] font-medium text-[#334155] dark:text-slate-200">
              بستر مالکیت فضای کاری
            </label>
            <select
              id="hub-ws-owner"
              value={wsOwnerChoice}
              onChange={(e) => {
                setWsOwnerChoice(e.target.value);
                setWsFormError(null);
              }}
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#0F172A] border border-[#D4DFF2] dark:border-slate-700 text-[13px] text-[#0F172A] dark:text-slate-100 focus:border-[#2563EB] focus:outline-none"
            >
              <option value="personal">حساب شخصی ({user.fullName})</option>
              {organizations.map((org) => (
                <option key={org.id} value={`org:${org.id}`}>
                  سازمان: {org.name} ({org.subscriptionPlanName})
                </option>
              ))}
            </select>
          </div>

          <div
            className={`rounded-xl p-3 text-[12px] border flex items-center justify-between gap-3 ${
              !modalOwnerQuota.canCreateWorkspace
                ? 'bg-rose-50/90 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200'
                : 'bg-[#F8FAFD] dark:bg-[#0F172A] border-[#E6ECF8] dark:border-slate-800 text-[#475569] dark:text-slate-300'
            }`}
          >
            <div>
              <p className="font-semibold">
                سهمیه فضاهای کاری:{' '}
                <span className="tabular-nums">
                  {toPersianDigits(modalOwnerQuota.workspacesUsed)} از{' '}
                  {toPersianDigits(modalOwnerQuota.limits.workspaces)}
                </span>
              </p>
              {!modalOwnerQuota.canCreateWorkspace && (
                <p className="mt-1 text-[11.5px]">
                  سقف فضاهای کاری پر شده یا حساب در وضعیت عبور از سهمیه است.
                </p>
              )}
            </div>
            {!modalOwnerQuota.canCreateWorkspace && (
              <Button
                variant="subtle"
                size="sm"
                onClick={() => {
                  const targetOwnerType: BillingOwnerType =
                    wsOwnerChoice === 'personal' ? 'personal' : 'organization';
                  const targetOwnerId =
                    wsOwnerChoice === 'personal' ? user.id : wsOwnerChoice.replace('org:', '');
                  const paidPlan = plans.find(
                    (p) =>
                      p.targetOwner === targetOwnerType &&
                      p.versionStatus === 'published' &&
                      p.tier !== 'free'
                  );
                  if (paidPlan) {
                    changeOwnerSubscriptionPlan({
                      ownerType: targetOwnerType,
                      ownerId: targetOwnerId,
                      planCode: paidPlan.code,
                    });
                  }
                }}
              >
                ارتقای سریع
              </Button>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="hub-ws-name" className="block text-[12.5px] font-medium text-[#334155] dark:text-slate-200">
              نام فضای کاری <span className="text-rose-500">*</span>
            </label>
            <input
              id="hub-ws-name"
              type="text"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="مثلاً: فضای کاری محصول و طراحی"
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#0F172A] border border-[#D4DFF2] dark:border-slate-700 text-[13px] text-[#0F172A] dark:text-slate-100 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="hub-ws-desc" className="block text-[12.5px] font-medium text-[#334155] dark:text-slate-200">
              توضیحات کوتاه
            </label>
            <textarea
              id="hub-ws-desc"
              rows={2}
              value={wsDesc}
              onChange={(e) => setWsDesc(e.target.value)}
              placeholder="محدوده کار و تیم این فضای کاری..."
              className="w-full p-3 rounded-xl bg-white dark:bg-[#0F172A] border border-[#D4DFF2] dark:border-slate-700 text-[13px] text-[#0F172A] dark:text-slate-100 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          {wsFormError && (
            <p className="text-[12px] text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/35 px-3 py-2 rounded-xl">
              {wsFormError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateWsOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={!modalOwnerQuota.canCreateWorkspace}
              icon={<Plus className="w-4 h-4" />}
            >
              ساخت و فعال‌سازی فضا
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Organization Modal */}
      <Modal
        open={createOrgOpen}
        onClose={() => setCreateOrgOpen(false)}
        title="ساخت سازمان جدید"
        subtitle="سازمان جدید با طرح پایه رایگان سازمانی (۱ فضا، ۳ عضو، ۵ پروژه و ۱۰۰ مگابایت فضا) ایجاد می‌شود."
        size="md"
      >
        <form onSubmit={handleCreateOrg} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="hub-org-name" className="block text-[12.5px] font-medium text-[#334155] dark:text-slate-200">
              نام سازمان <span className="text-rose-500">*</span>
            </label>
            <input
              id="hub-org-name"
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="مثلاً: گروه نرم‌افزاری سپهر"
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#0F172A] border border-[#D4DFF2] dark:border-slate-700 text-[13px] text-[#0F172A] dark:text-slate-100 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="hub-org-slug" className="block text-[12.5px] font-medium text-[#334155] dark:text-slate-200">
              شناسه یکتا (Slug) <span className="text-rose-500">*</span>
            </label>
            <input
              id="hub-org-slug"
              type="text"
              dir="ltr"
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
              placeholder="sepehr-software"
              className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#0F172A] border border-[#D4DFF2] dark:border-slate-700 text-[13px] font-mono text-[#0F172A] dark:text-slate-100 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="hub-org-desc" className="block text-[12.5px] font-medium text-[#334155] dark:text-slate-200">
              توضیحات کوتاه
            </label>
            <textarea
              id="hub-org-desc"
              rows={2}
              value={orgDesc}
              onChange={(e) => setOrgDesc(e.target.value)}
              placeholder="حوزه فعالیت سازمان..."
              className="w-full p-3 rounded-xl bg-white dark:bg-[#0F172A] border border-[#D4DFF2] dark:border-slate-700 text-[13px] text-[#0F172A] dark:text-slate-100 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          {orgFormError && (
            <p className="text-[12px] text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/35 px-3 py-2 rounded-xl">
              {orgFormError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOrgOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" type="submit" icon={<Building2 className="w-4 h-4" />}>
              ایجاد سازمان و فضای اولیه
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
