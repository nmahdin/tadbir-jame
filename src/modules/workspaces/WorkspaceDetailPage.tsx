import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FormsModulePage } from '../engagement/pages/FormsModulePage';
import { SurveysModulePage } from '../engagement/pages/SurveysModulePage';
import { EventsModulePage } from '../engagement/pages/EventsModulePage';
import { CompetitionsModulePage } from '../engagement/pages/CompetitionsModulePage';
import { ChallengesModulePage } from '../engagement/pages/ChallengesModulePage';
import { CampaignsModulePage } from '../engagement/pages/CampaignsModulePage';
import { CrmModulePage } from '../crm/pages/CrmModulePage';
import { HrmModulePage } from '../hrm/pages/HrmModulePage';
import { WorkflowsModulePage } from '../workflows/pages/WorkflowsModulePage';
import { FinanceOverviewPage } from '../finance/pages/FinanceOverviewPage';
import { ProjectsPortfolioOverviewPage } from '../projects/pages/ProjectsPortfolioAndPlanningPages';
import { TasksMasterHubPage } from '../projects/pages/TasksMasterHubPage';
import { CalendarOverviewPage } from '../calendar-meetings/pages/CalendarPages';
import { MeetingsOverviewPage } from '../calendar-meetings/pages/MeetingsPages';
import { GoalsOverviewPage } from '../goals-habits/pages/GoalsPages';
import { HabitsOverviewPage } from '../goals-habits/pages/HabitsPages';
import { ChatWorkspacePage } from '../chat-ops/pages/ChatPages';
import { OperationalRecordsDashboardPage } from '../chat-ops/pages/OperationalRecordsPages';
import { NotesWorkspacePage } from '../knowledge-ops/pages/NotesPages';
import { DamLibraryPage } from '../knowledge-ops/pages/DamPages';
import { ContentDashboardPage } from '../knowledge-ops/pages/ContentPages';
import { ProcurementWorkspacePage } from '../platform-core/pages/ProcurementPage';
import {
  ArrowLeft,
  Boxes,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldAlert,
  Sliders,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  computeOwnerUsageSummary,
  computeWorkspaceModuleBreakdown,
  getMinimumPlanForModule,
  hasVerifiedPermission,
  resolveModuleLifecycleState,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type { ModuleCategory } from '../../core/types';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanQuotaBar,
  OceanSegmentedTabs,
  OceanStatusBadge,
  OceanTextarea,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanBackendNotice, OceanEmptyState, OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';
import { resolveWorkspaceById } from '../../core/navigation/navigationRegistry';
import { canAccessOwnerBilling } from '../../core/dashboard/workspaceHomeModel';
import {
  WORKSPACE_TEMPLATES,
  getCapabilitiesForModule,
  getDefaultModuleProfile,
  getTierPresentation,
  type ModuleCapabilityTier,
} from '../../core/templates/workspaceTemplates';
import { Checkbox } from '../../components/ui/Checkbox';

export const WorkspaceDetailPage: React.FC = () => {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    user,
    organizations,
    isBackendConnected,
    workspaces,
    workspaceMembers,
    orgMembers,
    registeredModules,
    subscriptions,
    plans,
    density,
    setDensity,
    activeWorkspaceId,
    switchEnvironment,
    toggleWorkspaceModule,
    updateWorkspaceDetails,
    workspaceModuleProfiles,
    applyWorkspaceTemplate,
    updateWorkspaceModuleProfile,
    runBackendAction,
  } = useTadbir();

  const workspace = useMemo(
    () => resolveWorkspaceById(workspaces, workspaceId),
    [workspaces, workspaceId]
  );

  // Sync active workspace context ONLY when URL workspaceId matches a valid accessible workspace
  useEffect(() => {
    if (workspace && workspace.id !== activeWorkspaceId) {
      switchEnvironment({ targetShell: 'workspace', targetWorkspaceId: workspace.id });
    }
  }, [workspace, activeWorkspaceId, switchEnvironment]);

  const requestedModuleParam = searchParams.get('module');
  const [activeTab, setActiveTab] = useState<'overview' | 'modules' | 'members'>('modules');
  const [editSettingsMode, setEditSettingsMode] = useState(false);
  const [moduleCategory, setModuleCategory] = useState<'all' | ModuleCategory>('all');
  const [expandedProfileModuleKey, setExpandedProfileModuleKey] = useState<string | null>(
    requestedModuleParam
  );
  const [wsName, setWsName] = useState(workspace?.name ?? '');
  const [wsDesc, setWsDesc] = useState(workspace?.description ?? '');

  useEffect(() => {
    if (requestedModuleParam) {
      setActiveTab('modules');
      setExpandedProfileModuleKey(requestedModuleParam);
    }
  }, [requestedModuleParam]);

  useEffect(() => {
    if (!workspace) return;
    setWsName(workspace.name);
    setWsDesc(workspace.description);
    setEditSettingsMode(false);
  }, [workspace]);

  const canManageSettings = workspace
    ? hasVerifiedPermission(
        workspace.myWorkspacePermissions,
        'workspace',
        'workspace.settings.manage'
      )
    : false;
  const canManageModules = workspace
    ? hasVerifiedPermission(
        workspace.myWorkspacePermissions,
        'workspace',
        'workspace.modules.manage'
      )
    : false;

  const sub = workspace
    ? subscriptions.find(
        (s) => s.ownerType === workspace.ownerType && s.ownerId === workspace.ownerId
      )
    : undefined;

  const ownerUsage = useMemo(
    () =>
      workspace
        ? computeOwnerUsageSummary({
            ownerType: workspace.ownerType,
            ownerId: workspace.ownerId,
            workspaces,
            orgMembers,
            subscription: sub,
            plans,
          })
        : null,
    [workspace, workspaces, orgMembers, sub, plans]
  );

  const breakdown = useMemo(
    () =>
      workspace
        ? computeWorkspaceModuleBreakdown(workspace, registeredModules, canManageModules)
        : null,
    [registeredModules, workspace, canManageModules]
  );

  const ownerBilling = useMemo(
    () =>
      workspace
        ? canAccessOwnerBilling({
            ownerType: workspace.ownerType,
            ownerId: workspace.ownerId,
            user,
            organizations,
          })
        : null,
    [workspace, user, organizations]
  );

  if (!workspace || !ownerUsage || !breakdown) {
    return (
      <PageSurface className="space-y-4">
        <OceanForbiddenState
          title="فضای کاری مورد نظر یافت نشد یا دسترسی شما مجاز نیست"
          description="شناسه فضای کاری در نشانی صفحه نامعتبر است یا عضویت شما در این فضا وجود ندارد. فضای کاری فعال فعلی شما بدون تغییر حفظ شده است."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <OceanButton variant="primary" onClick={() => navigate('/workspaces')}>
                مشاهده فهرست فضاهای کاری
              </OceanButton>
              <OceanButton variant="secondary" onClick={() => navigate('/')}>
                بازگشت به مرکز فضاها
              </OceanButton>
            </div>
          }
        />
      </PageSurface>
    );
  }

  const members = workspaceMembers.filter((m) => m.workspaceId === workspace.id);
  const sharedModuleCount = registeredModules.filter((m) => m.category === 'shared').length;
  const specializedModuleCount = registeredModules.filter((m) => m.category === 'specialized').length;
  const filteredModules = registeredModules.filter(
    (m) => moduleCategory === 'all' || m.category === moduleCategory
  );

  const billingPlansPath =
    workspace.ownerType === 'organization'
      ? `/organizations/${workspace.ownerId}/billing/plans`
      : '/billing/plans';

  if (editSettingsMode) {
    return (
      <div className="space-y-5">
        <PageSurface className="space-y-5">
          <PageHeader
            eyebrow={`${workspace.ownerType === 'personal' ? 'فضای کاری شخصی' : 'فضای کاری سازمانی'} · ${workspace.ownerName}`}
            title={`ویرایش تنظیمات «${workspace.name}»`}
            subtitle="تغییر نام، توضیحات و ترجیح چگالی نمایش این فضای کاری در یک صفحه مستقل."
            onBack={() => setEditSettingsMode(false)}
            backLabel="بازگشت به مدیریت فضا"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateWorkspaceDetails(workspace.id, { name: wsName, description: wsDesc });
                setEditSettingsMode(false);
              }}
              className="ocean-panel p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[var(--ocean-primary)]" />
                  <span>مشخصات عمومی فضای کاری</span>
                </h2>
                {!canManageSettings && <OceanStatusBadge tone="warning" label="فقط خواندنی" />}
              </div>
              <OceanField label="نام فضای کاری" htmlFor="wsd-name">
                <OceanInput
                  id="wsd-name"
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                  disabled={!canManageSettings}
                />
              </OceanField>
              <OceanField label="توضیحات" htmlFor="wsd-desc">
                <OceanTextarea
                  id="wsd-desc"
                  rows={4}
                  value={wsDesc}
                  onChange={(e) => setWsDesc(e.target.value)}
                  disabled={!canManageSettings}
                />
              </OceanField>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <OceanButton
                  type="button"
                  variant="secondary"
                  onClick={() => setEditSettingsMode(false)}
                >
                  انصراف
                </OceanButton>
                <OceanButton type="submit" variant="primary" disabled={!canManageSettings}>
                  ذخیره تغییرات
                </OceanButton>
              </div>
            </form>

            <OceanPanel className="space-y-4">
              <h2 className="text-[15px] font-bold text-[var(--ocean-ink)]">چگالی نمایش پیش‌فرض شما</h2>
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)] leading-relaxed">
                ترجیح نمایش جداول و فهرست‌ها در این مرورگر بدون تغییر در داده‌ها و مجوزها:
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {(['simple', 'balanced', 'professional'] as const).map((mode) => (
                  <OceanButton
                    key={mode}
                    size="sm"
                    variant={density === mode ? 'primary' : 'secondary'}
                    onClick={() => setDensity(mode)}
                  >
                    {mode === 'simple' ? 'ساده' : mode === 'balanced' ? 'متعادل' : 'حرفه‌ای'}
                  </OceanButton>
                ))}
              </div>
              <div className="pt-4 border-t border-[var(--ocean-border-subtle)] text-[12px] text-[var(--ocean-ink-muted)] flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-[var(--ocean-primary)] shrink-0 mt-0.5" />
                <span>
                  بایگانی یا حذف فضای کاری فقط توسط مالک اصلی فضا و پس از تأیید هویت انجام می‌شود.
                </span>
              </div>
            </OceanPanel>
          </div>
        </PageSurface>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!isBackendConnected && (
        <OceanBackendNotice endpoint={`/api/v1/workspaces/${workspace.id}`} compact />
      )}

      <PageSurface className="space-y-5">
        <PageHeader
          eyebrow={`${workspace.ownerType === 'personal' ? 'فضای کاری شخصی' : 'فضای کاری سازمانی'} · ${workspace.ownerName} · طرح ${sub?.planName ?? 'رایگان'}`}
          title={workspace.name}
          subtitle={workspace.description}
          backTo="/workspaces"
          backLabel="بازگشت به فضاهای کاری"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <OceanStatusBadge
                tone={workspace.status === 'active' ? 'success' : 'warning'}
                label={workspace.status === 'active' ? 'فعال' : 'عبور از سهمیه (داده‌ها محفوظ)'}
              />
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<Sliders className="w-3.5 h-3.5" />}
                onClick={() => setEditSettingsMode(true)}
              >
                ویرایش تنظیمات فضا
              </OceanButton>
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<CreditCard className="w-3.5 h-3.5" />}
                onClick={() => navigate(billingPlansPath)}
              >
                طرح و سهمیه مالک
              </OceanButton>
            </div>
          }
        />

        {/* Quick Module Lifecycle Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <OceanPanel className="py-3.5 px-4">
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">فعال در این فضا</p>
            <p className="text-[19px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
              {toPersianDigits(breakdown.activated.length)} ماژول
            </p>
          </OceanPanel>
          <OceanPanel className="py-3.5 px-4">
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">مجاز ولی غیرفعال</p>
            <p className="text-[19px] font-bold text-[#2563EB] dark:text-blue-400 tabular-nums mt-0.5">
              {toPersianDigits(breakdown.entitledInactive.length)} ماژول
            </p>
          </OceanPanel>
          <OceanPanel className="py-3.5 px-4">
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">قفل‌شده (نیازمند ارتقا)</p>
            <p className="text-[19px] font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
              {toPersianDigits(breakdown.lockedByPlan.length)} ماژول
            </p>
          </OceanPanel>
          <OceanPanel className="py-3.5 px-4">
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">محدود با مجوز / غیرفعال</p>
            <p className="text-[19px] font-bold text-[var(--ocean-ink-secondary)] tabular-nums mt-0.5">
              {toPersianDigits(breakdown.permissionDenied.length + breakdown.unavailable.length)} ماژول
            </p>
          </OceanPanel>
        </div>

        <OceanSegmentedTabs
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as typeof activeTab)}
          tabs={[
            { id: 'modules', label: 'ماژول‌های فضا', count: registeredModules.length },
            { id: 'overview', label: 'نمای کلی و سهمیه‌ها' },
            { id: 'members', label: 'اعضا و دسترسی فضا', count: members.length },
          ]}
        />

        {activeTab === 'modules' && (
          <div className="space-y-4">
            {/* Workspace Templates Selector */}
            <OceanPanel className="space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#2563EB]" />
                    <span>قالب‌های آماده فضای کاری</span>
                  </h2>
                  <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                    با یک کلیک چیدمان ماژول‌ها و سطح امکانات (ساده، استاندارد یا پیشرفته) را متناسب با مدل کاری تیم خود تنظیم کنید.
                  </p>
                </div>
                <OceanButton
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate('/programs')}
                >
                  ورود به میز یکپارچه برنامه‌ها
                </OceanButton>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
                {WORKSPACE_TEMPLATES.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-[16px] bg-white dark:bg-[var(--tadbir-surface)] border border-[var(--ocean-border)] p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <span className="inline-block px-2 py-0.5 rounded-[7px] bg-[var(--tadbir-surface-subtle)] text-[10.5px] font-medium text-[var(--ocean-ink-muted)]">
                        {tpl.audienceTagFa}
                      </span>
                      <p className="text-[13px] font-bold text-[var(--ocean-ink)] leading-snug">
                        {tpl.titleFa}
                      </p>
                      <p className="text-[11.5px] text-[var(--ocean-ink-secondary)] leading-relaxed line-clamp-2">
                        {tpl.subtitleFa}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                        {toPersianDigits(tpl.moduleKeys.length)} ماژول
                      </span>
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        disabled={!canManageModules}
                        onClick={() => applyWorkspaceTemplate(workspace.id, tpl.id)}
                      >
                        اعمال قالب
                      </OceanButton>
                    </div>
                  </div>
                ))}
              </div>
            </OceanPanel>

            <OceanPanel className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="text-[12.5px] text-[var(--ocean-ink-secondary)] leading-relaxed min-w-0">
                تغییر وضعیت و سطح امکانات هر ماژول بلافاصله در همین فضای کاری اعمال می‌شود. وضعیت‌ها:{' '}
                <strong className="text-[var(--ocean-ink)]">فعال</strong> ·{' '}
                <strong className="text-[var(--ocean-ink)]">مجاز در اشتراک</strong> ·{' '}
                <strong className="text-[var(--ocean-ink)]">قفل‌شده در طرح</strong> ·{' '}
                <strong className="text-[var(--ocean-ink)]">محدود به مجوز نقش</strong>.
              </div>
              <div className="shrink-0">
                <OceanSegmentedTabs
                  activeId={moduleCategory}
                  onChange={(id) => setModuleCategory(id as 'all' | ModuleCategory)}
                  tabs={[
                    { id: 'all', label: 'همه', count: registeredModules.length },
                    { id: 'shared', label: 'اشتراکی', count: sharedModuleCount },
                    { id: 'specialized', label: 'تخصصی', count: specializedModuleCount },
                  ]}
                />
              </div>
            </OceanPanel>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredModules.map((mod) => {
                const lifecycle = resolveModuleLifecycleState({
                  module: mod,
                  workspace,
                  canManageModules,
                });

                const minPlan =
                  lifecycle.state === 'not_entitled'
                    ? getMinimumPlanForModule(mod.key, workspace.ownerType, plans)
                    : null;

                const tone =
                  lifecycle.state === 'activated'
                    ? 'success'
                    : lifecycle.state === 'entitled'
                      ? 'info'
                      : lifecycle.state === 'permission_denied'
                        ? 'danger'
                        : lifecycle.state === 'not_entitled'
                          ? 'warning'
                          : 'neutral';

                const currentProfile =
                  workspaceModuleProfiles[workspace.id]?.[mod.key] ??
                  getDefaultModuleProfile(mod.key, 'standard');
                const tierMeta = getTierPresentation(currentProfile.tier);
                const moduleCapabilities = getCapabilitiesForModule(mod.key);
                const isProfileOpen = expandedProfileModuleKey === mod.key;

                return (
                  <div
                    key={mod.key}
                    className={`rounded-[20px] p-4.5 flex flex-col justify-between gap-3.5 border transition-all duration-200 shadow-[var(--tadbir-shadow-card)] ${
                      lifecycle.state === 'activated'
                        ? 'bg-white dark:bg-[var(--tadbir-surface)] border-emerald-200/80 dark:border-emerald-800/50'
                        : 'bg-white/80 dark:bg-[var(--tadbir-surface)]/80 border-[var(--ocean-border)]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[14px] font-bold text-[var(--ocean-ink)]">{mod.titleFa}</p>
                          <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
                            {mod.category === 'shared' ? 'ماژول اشتراکی' : 'ماژول تخصصی'}
                          </p>
                        </div>
                        <OceanStatusBadge tone={tone} label={lifecycle.statusLabelFa} />
                      </div>
                      <p className="text-[12px] text-[var(--ocean-ink-secondary)] leading-relaxed">
                        {mod.summary}
                      </p>

                      {lifecycle.state === 'activated' && (
                        <div className="pt-1 space-y-2">
                          <div className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--tadbir-surface-subtle)]/80 border border-[var(--ocean-border-subtle)] px-3 py-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <OceanStatusBadge tone={tierMeta.tone} label={`حالت ${tierMeta.label}`} />
                              <span className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums truncate">
                                {toPersianDigits(currentProfile.enabledCapabilities.length)} از{' '}
                                {toPersianDigits(moduleCapabilities.length)} امکان
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedProfileModuleKey((prev) =>
                                  prev === mod.key ? null : mod.key
                                )
                              }
                              className="text-[11.5px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                            >
                              {isProfileOpen ? 'بستن تنظیم' : 'تنظیم سطح'}
                            </button>
                          </div>

                          {isProfileOpen && (
                            <div className="rounded-[14px] bg-[var(--tadbir-surface-subtle)]/60 border border-[var(--ocean-border)] p-3 space-y-3">
                              <div className="grid grid-cols-3 gap-1 bg-white dark:bg-[var(--tadbir-surface)] p-1 rounded-[10px] border border-[var(--ocean-border-subtle)]">
                                {(['simple', 'standard', 'advanced'] as ModuleCapabilityTier[]).map(
                                  (tier) => {
                                    const active = currentProfile.tier === tier;
                                    return (
                                      <button
                                        key={tier}
                                        type="button"
                                        disabled={!canManageModules}
                                        onClick={() =>
                                          updateWorkspaceModuleProfile(
                                            workspace.id,
                                            mod.key,
                                            getDefaultModuleProfile(mod.key, tier)
                                          )
                                        }
                                        className={`py-1.5 px-1.5 rounded-[8px] text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                                          active
                                            ? 'bg-[#2563EB] text-white'
                                            : 'text-[var(--ocean-ink-secondary)] hover:bg-[var(--tadbir-surface-hover)]'
                                        }`}
                                      >
                                        {getTierPresentation(tier).label}
                                      </button>
                                    );
                                  }
                                )}
                              </div>

                              <div className="flex flex-col items-start gap-2">
                                {moduleCapabilities.map((cap) => {
                                  const checked = currentProfile.enabledCapabilities.includes(cap.key);
                                  return (
                                    <Checkbox
                                      key={cap.key}
                                      checked={checked}
                                      disabled={!canManageModules}
                                      label={cap.label}
                                      onChange={() => {
                                        const nextCaps = checked
                                          ? currentProfile.enabledCapabilities.filter(
                                              (k) => k !== cap.key
                                            )
                                          : [...currentProfile.enabledCapabilities, cap.key];
                                        updateWorkspaceModuleProfile(workspace.id, mod.key, {
                                          tier: currentProfile.tier,
                                          enabledCapabilities: nextCaps,
                                        });
                                      }}
                                    />
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {minPlan && (
                        <p className="text-[11.5px] text-amber-700 dark:text-amber-300 flex items-center gap-1 pt-0.5">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>قابل دسترس از طرح «{minPlan.planName}» به بالا</span>
                        </p>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2 flex-wrap">
                      {lifecycle.state === 'activated' ? (
                        <Link
                          to={`/workspaces/${workspace.id}/modules/${mod.routeSlug}`}
                          className="text-[12px] font-semibold text-[#2563EB] dark:text-blue-300 hover:underline inline-flex items-center gap-1"
                        >
                          <span>ورود به ماژول</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </Link>
                      ) : (
                        <span dir="ltr" className="text-[10.5px] font-mono text-[var(--ocean-ink-muted)] truncate">
                          {mod.requiredPermission}
                        </span>
                      )}

                      {lifecycle.canToggleActivation ? (
                        <OceanButton
                          size="sm"
                          variant={lifecycle.state === 'activated' ? 'secondary' : 'primary'}
                          onClick={() => toggleWorkspaceModule(workspace.id, mod.key)}
                        >
                          {lifecycle.state === 'activated' ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                        </OceanButton>
                      ) : lifecycle.state === 'not_entitled' ? (
                        ownerBilling?.plansPath ? (
                          <Link
                            to={ownerBilling.plansPath}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8FAFD] dark:bg-slate-800/80 border border-[#D9E3F5] dark:border-slate-700 text-[12px] font-semibold text-[#2563EB] dark:text-blue-400 hover:bg-[#EEF4FC] transition-colors whitespace-nowrap"
                          >
                            <span>{minPlan ? `بررسی ارتقا (${minPlan.planName})` : 'مشاهده طرح‌ها'}</span>
                          </Link>
                        ) : (
                          <span className="text-[11.5px] text-[var(--ocean-ink-muted)] inline-flex items-center gap-1 whitespace-nowrap">
                            <Lock className="w-3 h-3" />
                            نیازمند ارتقای طرح توسط مدیر مالی
                          </span>
                        )
                      ) : (
                        <span className="text-[11.5px] text-[var(--ocean-ink-muted)] inline-flex items-center gap-1 whitespace-nowrap">
                          <Lock className="w-3 h-3" />
                          {lifecycle.state === 'permission_denied' ? 'نیازمند مجوز نقش' : 'غیرقابل تغییر'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <OceanPanel className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">
                  سهمیه و مصرف منابع ({workspace.ownerName})
                </h2>
                <span className="text-[11.5px] font-medium text-[#2563EB] dark:text-blue-300">
                  طرح {sub?.planName ?? 'رایگان'}
                </span>
              </div>
              <div className="space-y-3.5">
                {ownerUsage.metrics.map((m) => (
                  <OceanQuotaBar key={m.key} metric={m} />
                ))}
              </div>
            </OceanPanel>

            <OceanPanel className="space-y-2.5 text-[13px]">
              <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">خلاصه هویت و ایزوله‌سازی</h2>
              <div className="flex justify-between py-1 border-b border-[var(--ocean-border-subtle)]">
                <span className="text-[var(--ocean-ink-muted)]">شناسه فضا (Slug)</span>
                <span dir="ltr" className="font-mono">{workspace.slug}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--ocean-border-subtle)]">
                <span className="text-[var(--ocean-ink-muted)]">نوع و مالک اشتراک</span>
                <span className="inline-flex items-center gap-1.5">
                  {workspace.ownerType === 'personal' ? (
                    <User className="w-3.5 h-3.5 text-[#2563EB]" />
                  ) : (
                    <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                  )}
                  <span>{workspace.ownerName}</span>
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--ocean-border-subtle)]">
                <span className="text-[var(--ocean-ink-muted)]">نقش شما در فضا</span>
                <span>{workspace.myWorkspaceRoleTitle}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--ocean-border-subtle)]">
                <span className="text-[var(--ocean-ink-muted)]">مجوز مدیریت ماژول‌ها</span>
                <span>{canManageModules ? 'دارد (قابل فعال/غیرفعال‌سازی)' : 'ندارد (فقط مشاهده)'}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[var(--ocean-ink-muted)]">تاریخ ایجاد</span>
                <span className="tabular-nums">{workspace.createdAtJalali}</span>
              </div>
            </OceanPanel>
          </div>
        )}

        {activeTab === 'members' && (
          <div className="space-y-4">
            <OceanPanel className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-[12.5px] text-[var(--ocean-ink-secondary)]">
                <Users className="w-4 h-4 text-[var(--ocean-primary)] shrink-0 mt-0.5" />
                <p>
                  عضویت در سازمان به‌تنهایی دسترسی به این فضای کاری ایجاد نمی‌کند؛ هر عضو باید به‌صورت مستقل در این فضای کاری عضو و دارای نقش فضای کاری باشد.
                </p>
              </div>
              {workspace.ownerType === 'organization' && (
                <OceanButton
                  size="sm"
                  variant="primary"
                  onClick={() =>
                    runBackendAction({
                      method: 'POST',
                      endpoint: `/api/v1/workspaces/${workspace.id}/members`,
                      operationLabelFa: 'افزودن عضو سازمان به فضای کاری',
                    })
                  }
                >
                  افزودن عضو از سازمان
                </OceanButton>
              )}
            </OceanPanel>

            {members.length === 0 ? (
              <OceanEmptyState
                title={workspace.ownerType === 'personal' ? 'فضای کاری شخصی تک‌کاربره' : 'عضوی ثبت نشده است'}
                description={
                  workspace.ownerType === 'personal'
                    ? 'فضای کاری شخصی فقط در اختیار مالک حساب کاربری است.'
                    : 'اعضای مجاز سازمان پس از افزوده‌شدن در این فهرست نمایش داده می‌شوند.'
                }
              />
            ) : (
              <div className="divide-y divide-[var(--ocean-border-subtle)] rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)]">
                {members.map((m) => (
                  <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-[13.5px] font-semibold text-[var(--ocean-ink)]">{m.fullName}</p>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                        <span dir="ltr" className="font-mono">{m.email}</span>
                        {m.organizationRoleTitle && ` · نقش سازمانی: ${m.organizationRoleTitle}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <OceanStatusBadge tone="info" label={m.workspaceRoleTitle} />
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          runBackendAction({
                            method: 'PATCH',
                            endpoint: `/api/v1/workspaces/${workspace.id}/members/${m.id}`,
                            operationLabelFa: `تغییر نقش فضای کاری ${m.fullName}`,
                          })
                        }
                      >
                        تغییر نقش
                      </OceanButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </PageSurface>
    </div>
  );
};

/**
 * Clean workspace-isolated module shell boundary screen.
 * Keeps focus on account/workspace/subscription architecture until domain modules are built later.
 */
export const WorkspaceModuleBoundaryPage: React.FC = () => {
  const { workspaceId, moduleSlug } = useParams<{ workspaceId: string; moduleSlug: string }>();
  const navigate = useNavigate();
  const { workspaces, registeredModules, subscriptions, activeWorkspaceId, switchEnvironment } = useTadbir();

  const workspace = resolveWorkspaceById(workspaces, workspaceId);
  const mod = registeredModules.find((m) => m.routeSlug === moduleSlug);
  const sub = workspace
    ? subscriptions.find(
        (s) => s.ownerType === workspace.ownerType && s.ownerId === workspace.ownerId
      )
    : undefined;

  useEffect(() => {
    if (workspace && workspace.id !== activeWorkspaceId) {
      switchEnvironment({ targetShell: 'workspace', targetWorkspaceId: workspace.id });
    }
  }, [workspace, activeWorkspaceId, switchEnvironment]);

  if (!workspace) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="فضای کاری مورد نظر یافت نشد یا دسترسی شما مجاز نیست"
          description="امکان باز کردن این ماژول برای شناسه فضای کاری واردشده وجود ندارد. فضای کاری فعال فعلی شما بدون تغییر حفظ شده است."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <OceanButton variant="primary" onClick={() => navigate('/workspaces')}>
                مشاهده فضاهای کاری مجاز
              </OceanButton>
              <OceanButton variant="secondary" onClick={() => navigate('/')}>
                بازگشت به مرکز فضاها
              </OceanButton>
            </div>
          }
        />
      </PageSurface>
    );
  }

  if (!mod) {
    return (
      <PageSurface>
        <OceanEmptyState
          title="ماژول درخواستی در فهرست ثبت‌شده یافت نشد"
          description="لطفاً از منوی مدیریت ماژول‌های فضای کاری، وضعیت ماژول‌های ثبت‌شده و فعال را بررسی کنید."
        />
      </PageSurface>
    );
  }

  const isActivated = workspace.activatedModuleKeys.includes(mod.key);
  const isEntitled = workspace.entitledModuleKeys.includes(mod.key);
  const hasPermission = hasVerifiedPermission(
    workspace.myWorkspacePermissions,
    'workspace',
    mod.requiredPermission
  );

  if (isActivated && isEntitled && hasPermission) {
    if (mod.key === 'forms') return <FormsModulePage />;
    if (mod.key === 'surveys') return <SurveysModulePage />;
    if (mod.key === 'events') return <EventsModulePage />;
    if (mod.key === 'competitions') return <CompetitionsModulePage />;
    if (mod.key === 'challenges') return <ChallengesModulePage />;
    if (mod.key === 'campaigns') return <CampaignsModulePage />;
    if (mod.key === 'crm') return <CrmModulePage />;
    if (mod.key === 'hrm') return <HrmModulePage />;
    if (mod.key === 'workflows') return <WorkflowsModulePage />;
    if (mod.key === 'finance') return <FinanceOverviewPage />;
    if (mod.key === 'projects') return <ProjectsPortfolioOverviewPage />;
    if (mod.key === 'tasks') return <TasksMasterHubPage />;
    if (mod.key === 'calendar') return <CalendarOverviewPage />;
    if (mod.key === 'meetings') return <MeetingsOverviewPage />;
    if (mod.key === 'goals') return <GoalsOverviewPage />;
    if (mod.key === 'habits') return <HabitsOverviewPage />;
    if (mod.key === 'chat') return <ChatWorkspacePage />;
    if (mod.key === 'operational-records' || mod.key === 'operational_records') {
      return <OperationalRecordsDashboardPage />;
    }
    if (mod.key === 'notes') return <NotesWorkspacePage />;
    if (mod.key === 'dam') return <DamLibraryPage />;
    if (mod.key === 'content') return <ContentDashboardPage />;
    if (mod.key === 'procurement') return <ProcurementWorkspacePage />;
  }

  const linkedModuleRoute: { label: string; to: string } | null =
    mod.key === 'projects'
      ? { label: 'ورود به مدیریت تخصصی پروژه‌ها', to: '/projects' }
      : mod.key === 'tasks'
        ? { label: 'ورود به کارتابل جامع وظایف', to: '/tasks' }
        : mod.key === 'calendar'
          ? { label: 'ورود به سامانه تقویم و رزرواسیون', to: '/calendar' }
          : mod.key === 'meetings'
            ? { label: 'ورود به سامانه جلسات و مصوبات', to: '/meetings' }
            : mod.key === 'goals'
              ? { label: 'ورود به سامانه مدیریت اهداف', to: '/goals' }
              : mod.key === 'habits'
                ? { label: 'ورود به سامانه مدیریت عادت‌ها', to: '/habits' }
                : mod.key === 'chat'
                  ? { label: 'ورود به سامانه گفتگو و همکاری', to: '/chat' }
                  : mod.key === 'operational-records' || mod.key === 'operational_records'
                    ? { label: 'ورود به سامانه سوابق عملیاتی', to: '/operational-records' }
                    : mod.key === 'notes'
                      ? { label: 'ورود به سامانه یادداشت و پایگاه دانش', to: '/notes' }
                      : mod.key === 'crm'
                        ? { label: 'ورود به مدیریت ارتباط با مشتریان', to: '/crm' }
                        : mod.key === 'hrm'
                          ? { label: 'ورود به مدیریت منابع انسانی', to: '/hrm' }
                          : mod.key === 'workflows'
                            ? { label: 'ورود به مدیریت گردش کار', to: '/workflows' }
                            : mod.key === 'finance'
                              ? { label: 'ورود به مدیریت مالی و حسابداری', to: '/finance' }
                              : mod.key === 'content'
                                ? { label: 'ورود به سامانه عملیات محتوا', to: '/content' }
                                : mod.key === 'dam'
                                  ? { label: 'ورود به سامانه دارایی‌های دیجیتال', to: '/dam' }
                                  : mod.key === 'procurement'
                                    ? { label: 'ورود به سامانه تدارکات و خرید', to: '/procurement' }
                                    : null;

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow={`${workspace.name} · ${workspace.ownerName} · طرح ${sub?.planName ?? 'رایگان'}`}
        title={mod.titleFa}
        subtitle={mod.summary}
        actions={
          <OceanStatusBadge
            tone={isActivated && isEntitled ? 'success' : 'warning'}
            label={isActivated && isEntitled ? 'فعال در این فضای کاری' : 'غیرفعال یا خارج از اشتراک'}
          />
        }
      />

      <OceanPanel className="space-y-3">
        <div className="flex items-start gap-3">
          <Boxes className="w-5 h-5 text-[var(--ocean-primary)] shrink-0 mt-0.5" />
          <div className="space-y-2 text-[13px] text-[var(--ocean-ink-secondary)] leading-relaxed">
            <p className="font-semibold text-[var(--ocean-ink)]">
              بستر آماده و ایزوله ماژول در فضای کاری «{workspace.name}»
            </p>
            <p>
              این ماژول به‌صورت مجزا در این فضای کاری متصل است و داده‌ها، مجوزها و دسترسی‌های آن فقط به همین فضای کاری محدود می‌شود.
            </p>
            {linkedModuleRoute && isActivated && isEntitled && (
              <div className="pt-1">
                <Link
                  to={linkedModuleRoute.to}
                  className="btn-brand-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold"
                >
                  <span>{linkedModuleRoute.label}</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
            <div className="pt-2 flex flex-wrap items-center gap-4 text-[12px] text-[var(--ocean-ink-muted)]">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                دسته: {mod.category === 'shared' ? 'ماژول پایه / اشتراکی' : 'ماژول تخصصی'}
              </span>
              <span>نقش شما در فضا: {workspace.myWorkspaceRoleTitle}</span>
              <span dir="ltr" className="font-mono">
                Permission: {mod.requiredPermission}
              </span>
            </div>
          </div>
        </div>
      </OceanPanel>

      <div className="flex flex-wrap items-center gap-4">
        <Link
          to={`/workspaces/${workspace.id}`}
          className="text-[13px] font-semibold text-[var(--ocean-primary)] hover:underline inline-flex items-center gap-1.5"
        >
          <span>مدیریت ماژول‌ها و تنظیمات «{workspace.name}»</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </Link>
        <Link
          to="/"
          className="text-[13px] font-medium text-[var(--ocean-ink-secondary)] hover:text-[var(--ocean-primary)] hover:underline"
        >
          بازگشت به مرکز حساب و فضاها
        </Link>
      </div>
    </PageSurface>
  );
};
