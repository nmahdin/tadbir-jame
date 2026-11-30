import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpLeft,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  FolderKanban,
  GitBranch,
  Info,
  Layers,
  LayoutGrid,
  Megaphone,
  Plus,
  ShieldAlert,
  StickyNote,
  Users,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { useEngagement } from '../engagement/EngagementContext';
import {
  buildWorkspaceHomeModel,
  type WorkspaceHomeAction,
  type WorkspaceHomeAlert,
} from '../../core/dashboard/workspaceHomeModel';
import {
  buildModuleLauncherModel,
  MODULE_CAPABILITY_CATEGORIES,
  type ModuleCapabilityCategoryId,
} from '../../core/navigation/moduleShellRegistry';
import { renderNavIcon } from '../../components/layout/navIcons';
import { toPersianDigits } from '../../core/logic/platformRules';
import {
  DOMAIN_ACCENTS,
  getDomainAccentByCategory,
  getDomainAccentForModule,
} from '../../core/theme/domainAccents';
import { CampaignsDashboardWidget } from '../engagement/components/CampaignsDashboardWidget';
import {
  SPRING_NAV_INDICATOR,
  STAGGER_CONTAINER_MOTION,
  STAGGER_ITEM_MOTION,
} from '../../components/ui/motionPresets';

const KPI_CARD_ACCENTS = [
  DOMAIN_ACCENTS.commerce,
  DOMAIN_ACCENTS.planning,
  DOMAIN_ACCENTS.customers_growth,
  DOMAIN_ACCENTS.operations_finance,
] as const;

const PINNED_STORAGE_KEY = 'tadbir_pinned_modules_v2';

function readStoredPins(): string[] {
  try {
    const raw = localStorage.getItem(PINNED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function renderPrimaryActionIcon(iconKey: WorkspaceHomeAction['iconKey']) {
  const cls = 'w-4 h-4 shrink-0';
  switch (iconKey) {
    case 'tasks':
      return <CheckSquare className={cls} />;
    case 'projects':
      return <FolderKanban className={cls} />;
    case 'modules':
      return <Layers className={cls} />;
    case 'billing':
      return <CreditCard className={cls} />;
    case 'notes':
      return <StickyNote className={cls} />;
    case 'crm':
      return <Users className={cls} />;
    case 'workflows':
      return <GitBranch className={cls} />;
    default:
      return <LayoutGrid className={cls} />;
  }
}

function AlertBanner({ alert }: { alert: WorkspaceHomeAlert }) {
  const styles =
    alert.severity === 'critical'
      ? 'bg-[var(--tadbir-error-bg)] border-[var(--tadbir-error-border)] text-[var(--tadbir-error-fg)]'
      : alert.severity === 'warning'
        ? 'bg-[var(--tadbir-warning-bg)] border-[var(--tadbir-warning-border)] text-[var(--tadbir-warning-fg)]'
        : 'bg-[var(--tadbir-info-bg)] border-[var(--tadbir-info-border)] text-[var(--tadbir-info-fg)]';

  const icon =
    alert.severity === 'critical' ? (
      <ShieldAlert className="w-4 h-4 text-[var(--tadbir-error-icon)] shrink-0 mt-0.5" />
    ) : alert.severity === 'warning' ? (
      <AlertTriangle className="w-4 h-4 text-[var(--tadbir-warning-icon)] shrink-0 mt-0.5" />
    ) : (
      <Info className="w-4 h-4 text-[var(--tadbir-info-icon)] shrink-0 mt-0.5" />
    );

  return (
    <div
      role={alert.severity === 'critical' ? 'alert' : 'status'}
      className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${styles}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {icon}
        <div className="min-w-0">
          <p className="text-[13px] font-semibold leading-snug">{alert.title}</p>
          <p className="text-[12px] opacity-90 mt-0.5 leading-relaxed">{alert.description}</p>
        </div>
      </div>
      {alert.actionLabel && alert.actionTo && (
        <Link
          to={alert.actionTo}
          className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 rounded-xl text-[12.5px] font-semibold bg-[var(--tadbir-surface)] border border-current/20 hover:bg-[var(--tadbir-surface-hover)] transition-colors shrink-0"
        >
          <span>{alert.actionLabel}</span>
          <ArrowUpLeft className="w-3.5 h-3.5" />
        </Link>
      )}
    </div>
  );
}

export function WorkspaceHomePage() {
  const {
    user,
    strictActiveWorkspace,
    organizations,
    subscriptions,
    plans,
    registeredModules,
    actionInbox,
    systemMessages,
    isBackendConnected,
  } = useTadbir();

  const { repo, wsActivities, wsCampaigns } = useEngagement();

  const [expandedWidgets, setExpandedWidgets] = useState<Record<string, boolean>>({});
  const [selectedDomain, setSelectedDomain] = useState<ModuleCapabilityCategoryId>('commerce');
  const pinnedKeys = useMemo(() => readStoredPins(), [strictActiveWorkspace?.id]);

  const workSnapshot = useMemo(() => {
    const wsId = strictActiveWorkspace?.id;
    if (!wsId) {
      return {
        projects: [],
        tasks: [],
        workflowTasks: [],
        calendarEntries: [],
        meetings: [],
        operationalRecords: [],
        recentActivities: [],
        campaignsCount: 0,
        activeCampaignsCount: 0,
      };
    }

    return {
      projects: (repo.pmProjects ?? [])
        .filter((p) => p.workspaceId === wsId)
        .map((p) => ({
          id: p.id,
          workspaceId: p.workspaceId,
          name: p.name,
          status: p.status,
          health: p.health,
        })),
      tasks: (repo.pmTasks ?? [])
        .filter((t) => t.workspaceId === wsId)
        .map((t) => ({
          id: t.id,
          workspaceId: t.workspaceId,
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate,
          assigneeName: t.assigneeName,
          updatedAt: t.updatedAt,
        })),
      workflowTasks: (repo.workflowTasks ?? [])
        .filter((wt) => wt.workspaceId === wsId)
        .map((wt) => ({
          id: wt.id,
          workspaceId: wt.workspaceId,
          title: wt.title,
          stepType: wt.stepType,
          status: wt.status,
          dueAt: wt.dueAt,
          createdAt: wt.createdAt,
        })),
      calendarEntries: (repo.calEntries ?? [])
        .filter((e) => e.workspaceId === wsId)
        .map((e) => ({
          id: e.id,
          workspaceId: e.workspaceId,
          title: e.title,
          startAt: e.startAt,
          status: e.status,
        })),
      meetings: (repo.mtgMeetings ?? [])
        .filter((m) => m.workspaceId === wsId)
        .map((m) => ({
          id: m.id,
          workspaceId: m.workspaceId,
          title: m.title,
          scheduledStartAt: m.scheduledStartAt,
          status: m.status,
        })),
      operationalRecords: (repo.opsRecords ?? [])
        .filter((r) => r.workspaceId === wsId)
        .map((r) => ({
          id: r.id,
          workspaceId: r.workspaceId,
          code: r.recordNumber,
          title: r.title,
          status: r.status,
          priority: r.priority,
          updatedAt: r.updatedAt,
        })),
      recentActivities: wsActivities
        .filter((a) => a.workspaceId === wsId)
        .map((a) => ({
          id: a.id,
          workspaceId: a.workspaceId,
          module: a.module,
          title: a.title,
          detail: a.detail,
          createdAt: a.createdAt,
          actorName: a.actorName,
        })),
      campaignsCount: wsCampaigns.filter((c) => c.workspaceId === wsId).length,
      activeCampaignsCount: wsCampaigns.filter(
        (c) => c.workspaceId === wsId && c.status === 'active'
      ).length,
    };
  }, [strictActiveWorkspace?.id, repo, wsActivities, wsCampaigns]);

  const model = useMemo(
    () =>
      buildWorkspaceHomeModel({
        workspace: strictActiveWorkspace,
        user,
        organizations,
        subscriptions,
        plans,
        registeredModules,
        actionInbox,
        systemMessages,
        pinnedPaths: [],
        isBackendConnected,
        workSnapshot,
      }),
    [
      strictActiveWorkspace,
      user,
      organizations,
      subscriptions,
      plans,
      registeredModules,
      actionInbox,
      systemMessages,
      isBackendConnected,
      workSnapshot,
    ]
  );

  // Domain-grouped active modules for the focused Workspace Launchpad
  const launcherModel = useMemo(() => {
    if (!strictActiveWorkspace) return null;
    return buildModuleLauncherModel({
      pathname: '/dashboard',
      query: '',
      activeWorkspace: strictActiveWorkspace,
      organizations,
      registeredModules,
      pinnedModuleKeys: pinnedKeys.length > 0 ? pinnedKeys : null,
      lastVisitedMap: {},
      filterMode: 'available',
    });
  }, [strictActiveWorkspace, organizations, registeredModules, pinnedKeys]);

  const availableDomainTabs = useMemo(() => {
    if (!launcherModel) return [];
    return MODULE_CAPABILITY_CATEGORIES.map((cat) => {
      const items = (
        launcherModel.groups.find((g) => g.category.id === cat.id)?.items ?? []
      ).filter((m) => m.canOpen && m.targetPath);
      return { ...cat, items };
    }).filter((cat) => cat.items.length > 0);
  }, [launcherModel]);

  const activeDomainTab =
    availableDomainTabs.find((d) => d.id === selectedDomain) ?? availableDomainTabs[0] ?? null;

  const priorityAlerts = model.alerts.filter((a) => a.kind !== 'dev_fixture_notice');

  if (model.status === 'invalid_workspace' || !model.workspace) {
    return (
      <div className="max-w-3xl mx-auto py-8 space-y-4">
        {priorityAlerts.map((alert) => (
          <AlertBanner key={alert.id} alert={alert} />
        ))}
        <div className="rounded-2xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] p-6 text-center space-y-3">
          <h1 className="text-[18px] font-bold text-[var(--tadbir-text-primary)]">
            فضای کاری معتبری انتخاب نشده است
          </h1>
          <p className="text-[13px] text-[var(--tadbir-text-secondary)] max-w-md mx-auto">
            لطفاً یکی از فضاهای کاری مجاز خود را انتخاب کنید تا ماژول‌ها و گزارش‌ها نمایش داده شوند.
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-[var(--tadbir-primary)] hover:bg-[var(--tadbir-primary-hover)] text-[var(--tadbir-text-on-primary)] text-[13px] font-semibold transition-colors"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>بازگشت به مرکز حساب و فضاها</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const ws = model.workspace;
  const hasSalesActive = ws.activatedModuleKeys.includes('sales');
  const campaignsWidget = model.optionalWidgets.find((w) => w.id === 'campaigns_summary');
  const isCampaignsExpanded =
    campaignsWidget && campaignsWidget.eligible
      ? (expandedWidgets[campaignsWidget.id] ?? campaignsWidget.defaultExpanded)
      : false;

  const profileFramingLabel =
    model.profileMode === 'individual'
      ? 'فضای کار شخصی'
      : model.profileMode === 'team'
        ? 'فضای کار تیمی'
        : 'فضای کار سازمانی';

  return (
    <div key={ws.id} className="space-y-6 pb-8">
      {/* 1. Priority Operational Alerts */}
      {priorityAlerts.length > 0 && (
        <section aria-label="هشدارهای مهم فضای کاری" className="space-y-2.5">
          {priorityAlerts.map((alert) => (
            <AlertBanner key={alert.id} alert={alert} />
          ))}
        </section>
      )}

      {/* 2. Serene Daily Workspace Header */}
      <header className="rounded-[18px] bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-glass-border)] backdrop-blur-xl px-5 py-4.5 sm:px-6 sm:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[var(--tadbir-shadow-card)]">
        <div className="min-w-0 space-y-1">
          <p className="text-[12px] font-medium text-[var(--tadbir-text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{profileFramingLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{model.ownerLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{ws.myWorkspaceRoleTitle}</span>
            {model.usage?.subscription && (
              <>
                <span aria-hidden="true">·</span>
                <span>طرح {model.usage.subscription.planName}</span>
              </>
            )}
          </p>
          <h1 className="text-[21px] sm:text-[24px] font-bold tracking-tight text-[var(--tadbir-text-primary)] truncate">
            {ws.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {hasSalesActive ? (
            <Link
              to="/sales/invoices/new"
              className="btn-brand-primary inline-flex items-center justify-center gap-2 h-10 px-5 rounded-[14px] text-[13px] font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>صدور فاکتور جدید</span>
            </Link>
          ) : (
            model.primaryAction && (
              <Link
                to={model.primaryAction.to}
                className="btn-brand-primary inline-flex items-center justify-center gap-2 h-10 px-5 rounded-[14px] text-[13px] font-semibold"
              >
                {renderPrimaryActionIcon(model.primaryAction.iconKey)}
                <span>{model.primaryAction.label}</span>
              </Link>
            )
          )}
          {model.canManageModules && (
            <Link
              to={`/workspaces/${ws.id}`}
              className="ocean-btn-secondary inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-[14px] text-[12.5px] font-medium"
            >
              <Layers className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
              <span>مدیریت ماژول‌ها</span>
            </Link>
          )}
        </div>
      </header>

      {/* 3. Staggered KPI Summary Row */}
      {model.indicators.length > 0 && (
        <motion.section
          aria-label="شاخص‌های خلاصه فضای کاری"
          variants={STAGGER_CONTAINER_MOTION}
          initial="hidden"
          animate="visible"
          className={`grid gap-4 ${
            model.indicators.length === 3
              ? 'grid-cols-1 sm:grid-cols-3'
              : model.indicators.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {model.indicators.map((ind, idx) => {
            const kpiAccent = KPI_CARD_ACCENTS[idx % KPI_CARD_ACCENTS.length];
            return (
              <motion.div key={ind.id} variants={STAGGER_ITEM_MOTION}>
                <Link
                  to={ind.to}
                  className="group h-full rounded-[18px] bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-glass-border)] backdrop-blur-xl p-5 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-1 shadow-[var(--tadbir-shadow-card)] hover:shadow-[var(--tadbir-shadow-elevated)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${kpiAccent.activeGradientClass}`}
                        aria-hidden="true"
                      />
                      <span className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)] truncate">
                        {ind.label}
                      </span>
                    </span>
                    <span
                      className={`w-7.5 h-7.5 rounded-full flex items-center justify-center transition-all shrink-0 ${kpiAccent.softBgClass} ${kpiAccent.textClass} ${kpiAccent.hoverSoftBgClass}`}
                    >
                      <ArrowUpLeft className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span
                      className={`text-[28px] font-bold tabular-nums leading-none ${
                        ind.value === null
                          ? 'text-[16px] text-[var(--tadbir-text-muted)]'
                          : ind.tone === 'attention'
                            ? 'text-[var(--tadbir-warning-fg)]'
                            : 'text-[var(--tadbir-text-primary)]'
                      }`}
                    >
                      {toPersianDigits(ind.valueDisplay)}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">
                    {toPersianDigits(ind.helper)}
                  </p>
                </Link>
              </motion.div>
            );
          })}
        </motion.section>
      )}

      {/* 4. Focused Domain-Organized Module Launchpad */}
      {availableDomainTabs.length > 0 && activeDomainTab && (
        <section
          aria-labelledby="ws-home-domains-heading"
          className="rounded-[18px] bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-glass-border)] backdrop-blur-xl shadow-[var(--tadbir-shadow-card)] overflow-hidden"
        >
          <div className="px-5 pt-5 pb-4 border-b border-[var(--tadbir-border-subtle)]/70 flex flex-col gap-3.5">
            <div>
              <h2
                id="ws-home-domains-heading"
                className="text-[16px] font-bold text-[var(--tadbir-text-primary)]"
              >
                میز کار ماژول‌ها بر اساس حوزه
              </h2>
              <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                {toPersianDigits(model.activeModuleCount)} ماژول فعال و دسته‌بندی‌شده برای دسترسی بدون سردرگمی
              </p>
            </div>

            {/* Filled Domain-Colored Capsule Tabs */}
            <div
              role="tablist"
              aria-label="دسته‌بندی حوزه‌های ماژول"
              className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-[16px] sm:rounded-full bg-[var(--tadbir-glass-subtle)] backdrop-blur-md self-start"
            >
              {availableDomainTabs.map((tab) => {
                const isSelected = tab.id === activeDomainTab.id;
                const tabAccent = getDomainAccentByCategory(tab.id);
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedDomain(tab.id)}
                    className={`relative px-3.5 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      isSelected
                        ? 'text-white font-semibold'
                        : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="home-domain-tab-indicator"
                        transition={SPRING_NAV_INDICATOR}
                        className={`absolute inset-0 rounded-full ${tabAccent.activeGradientClass} ${tabAccent.activeShadowClass}`}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      {!isSelected && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${tabAccent.activeGradientClass}`}
                          aria-hidden="true"
                        />
                      )}
                      <span>{tab.labelFa}</span>
                      <span
                        className={`text-[10.5px] tabular-nums ${
                          isSelected ? 'text-white/85' : 'text-[var(--tadbir-text-muted)]'
                        }`}
                      >
                        {toPersianDigits(tab.items.length)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <motion.div
            key={activeDomainTab.id}
            variants={STAGGER_CONTAINER_MOTION}
            initial="hidden"
            animate="visible"
            className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
          >
            {activeDomainTab.items.map((mod) => {
              const modAccent = getDomainAccentForModule(mod.moduleKey);
              return (
                <motion.div key={mod.moduleKey} variants={STAGGER_ITEM_MOTION}>
                  <Link
                    to={mod.targetPath!}
                    className="group h-full rounded-2xl p-4 bg-[var(--tadbir-glass-subtle)]/80 hover:bg-[var(--tadbir-surface)] flex items-start gap-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--tadbir-shadow-card)]"
                  >
                    <span
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all shadow-xs ${modAccent.softBgClass} ${modAccent.textClass} ${modAccent.hoverSoftBgClass}`}
                    >
                      {renderNavIcon(mod.iconKey, 'w-5 h-5')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] truncate transition-colors">
                          {mod.titleFa}
                        </h3>
                        <ArrowUpLeft
                          className={`w-3.5 h-3.5 text-[var(--tadbir-text-muted)] shrink-0 transition-transform group-hover:-translate-x-0.5 ${modAccent.textClass}`}
                        />
                      </div>
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)] line-clamp-2 mt-1 leading-relaxed">
                        {mod.summary}
                      </p>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>
        </section>
      )}

      {/* 5. Daily Work Row: Pending Actions + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section
          aria-labelledby="ws-home-pending-heading"
          className="lg:col-span-7 rounded-[18px] bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-glass-border)] backdrop-blur-xl shadow-[var(--tadbir-shadow-card)] overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)]/70 flex items-center justify-between gap-3">
            <div>
              <h2
                id="ws-home-pending-heading"
                className="text-[15px] font-bold text-[var(--tadbir-text-primary)]"
              >
                اقدامات در انتظار و کارهای پیش‌رو
              </h2>
              <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                موارد فعال و نیازمند پیگیری در همین فضای کاری
              </p>
            </div>
            <Link
              to={model.primaryAction?.to ?? '/tasks'}
              className="px-3.5 py-1.5 rounded-full bg-[var(--tadbir-primary-subtle)] text-[12px] font-semibold text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-surface-hover)] transition-colors shrink-0"
            >
              مشاهده کارتابل
            </Link>
          </div>

          {model.pendingItems.length === 0 ? (
            <div className="px-5 py-8 text-center space-y-1.5">
              <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-secondary)]">
                صف پیگیری این فضای کاری خلوت است
              </p>
              <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                مورد باز یا دارای تأخیری در ماژول‌های فعال ثبت نشده است.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--tadbir-border-subtle)]/60">
              {model.pendingItems.slice(0, 6).map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    className="group px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--tadbir-surface-hover)] transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)] group-hover:text-[var(--tadbir-primary-text)] truncate transition-colors">
                          {item.title}
                        </p>
                        {item.urgency === 'high' && (
                          <span className="shrink-0 text-[11px] font-semibold text-[var(--tadbir-warning-fg)]">
                            · اولویت بالا
                          </span>
                        )}
                      </div>
                      <div className="text-[12px] text-[var(--tadbir-text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-medium text-[var(--tadbir-text-secondary)] shrink-0">
                          {item.sourceLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-full sm:max-w-[320px]">{item.meta}</span>
                        {item.dueLabel && (
                          <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                            <Clock className="w-3 h-3" />
                            {toPersianDigits(item.dueLabel)}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-[12px] font-medium text-[var(--tadbir-link)] inline-flex items-center gap-1 shrink-0">
                      <span>بررسی</span>
                      <ArrowUpLeft className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="ws-home-activity-heading"
          className="lg:col-span-5 rounded-[18px] bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-glass-border)] backdrop-blur-xl shadow-[var(--tadbir-shadow-card)] overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)]">
            <h2
              id="ws-home-activity-heading"
              className="text-[15px] font-bold text-[var(--tadbir-text-primary)]"
            >
              فعالیت‌های اخیر
            </h2>
            <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
              آخرین رویدادهای ثبت‌شده در ماژول‌های این فضا
            </p>
          </div>

          {model.recentActivity.length === 0 ? (
            <div className="px-5 py-8 text-center text-[12.5px] text-[var(--tadbir-text-muted)]">
              فعالیت تازه‌ای در ماژول‌های فعال ثبت نشده است.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--tadbir-border-subtle)]">
              {model.recentActivity.slice(0, 6).map((act) => (
                <li key={act.id}>
                  <Link
                    to={act.to}
                    className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-[var(--tadbir-surface-hover)] transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)] truncate">
                        {act.title}
                      </p>
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)] line-clamp-1">
                        {act.moduleLabel} · {act.detail}
                      </p>
                    </div>
                    <span className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums shrink-0 mt-0.5">
                      {toPersianDigits(act.timestamp.slice(0, 10))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* 6. Optional Campaigns Summary (Collapsed by default) */}
      {campaignsWidget && campaignsWidget.eligible && (
        <section
          aria-labelledby="ws-home-campaigns-heading"
          className="rounded-2xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden"
        >
          <div className="px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Megaphone className="w-4 h-4 text-[var(--tadbir-primary)] shrink-0" />
              <div className="min-w-0">
                <h2
                  id="ws-home-campaigns-heading"
                  className="text-[14px] font-bold text-[var(--tadbir-text-primary)] truncate"
                >
                  {campaignsWidget.title}
                </h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] truncate">
                  {toPersianDigits(campaignsWidget.summary)}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-expanded={isCampaignsExpanded}
              onClick={() =>
                setExpandedWidgets((prev) => ({
                  ...prev,
                  [campaignsWidget.id]: !isCampaignsExpanded,
                }))
              }
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[var(--tadbir-surface-subtle)] hover:bg-[var(--tadbir-surface-hover)] border border-[var(--tadbir-border)] text-[12px] font-medium text-[var(--tadbir-text-secondary)] transition-colors shrink-0 cursor-pointer"
            >
              <span>{isCampaignsExpanded ? 'بستن جزئیات' : 'نمایش جزئیات'}</span>
              {isCampaignsExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
          {isCampaignsExpanded && (
            <div className="p-4 border-t border-[var(--tadbir-border-subtle)]">
              <CampaignsDashboardWidget />
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default WorkspaceHomePage;
