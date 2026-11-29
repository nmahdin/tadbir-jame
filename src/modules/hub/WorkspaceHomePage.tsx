import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
  Pin,
  ShieldAlert,
  Sparkles,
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
import { toPersianDigits } from '../../core/logic/platformRules';
import { CampaignsDashboardWidget } from '../engagement/components/CampaignsDashboardWidget';

const PINNED_STORAGE_KEY = 'tadbir_ocean_pinned_nav_v2';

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
      ? 'bg-rose-50/95 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-100'
      : alert.severity === 'warning'
        ? 'bg-amber-50/95 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-100'
        : 'bg-[#F8FAFD] dark:bg-slate-900/70 border-[#D9E3F5] dark:border-slate-700/80 text-[#334155] dark:text-slate-200';

  const icon =
    alert.severity === 'critical' ? (
      <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
    ) : alert.severity === 'warning' ? (
      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
    ) : (
      <Info className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0 mt-0.5" />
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
          <p className="text-[12px] opacity-85 mt-0.5 leading-relaxed">{alert.description}</p>
        </div>
      </div>
      {alert.actionLabel && alert.actionTo && (
        <Link
          to={alert.actionTo}
          className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 rounded-xl text-[12.5px] font-semibold bg-white/90 dark:bg-slate-900 border border-current/20 hover:bg-white dark:hover:bg-slate-800 transition-colors motion-reduce:transition-none shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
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
  const pinnedPaths = useMemo(() => readStoredPins(), [strictActiveWorkspace?.id]);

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
      projects: (repo.pmProjects ?? []).filter((p) => p.workspaceId === wsId).map((p) => ({
        id: p.id,
        workspaceId: p.workspaceId,
        name: p.name,
        status: p.status,
        health: p.health,
      })),
      tasks: (repo.pmTasks ?? []).filter((t) => t.workspaceId === wsId).map((t) => ({
        id: t.id,
        workspaceId: t.workspaceId,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate,
        assigneeName: t.assigneeName,
        updatedAt: t.updatedAt,
      })),
      workflowTasks: (repo.workflowTasks ?? []).filter((wt) => wt.workspaceId === wsId).map((wt) => ({
        id: wt.id,
        workspaceId: wt.workspaceId,
        title: wt.title,
        stepType: wt.stepType,
        status: wt.status,
        dueAt: wt.dueAt,
        createdAt: wt.createdAt,
      })),
      calendarEntries: (repo.calEntries ?? []).filter((e) => e.workspaceId === wsId).map((e) => ({
        id: e.id,
        workspaceId: e.workspaceId,
        title: e.title,
        startAt: e.startAt,
        status: e.status,
      })),
      meetings: (repo.mtgMeetings ?? []).filter((m) => m.workspaceId === wsId).map((m) => ({
        id: m.id,
        workspaceId: m.workspaceId,
        title: m.title,
        scheduledStartAt: m.scheduledStartAt,
        status: m.status,
      })),
      operationalRecords: (repo.opsRecords ?? []).filter((r) => r.workspaceId === wsId).map((r) => ({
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
        pinnedPaths,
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
      pinnedPaths,
      isBackendConnected,
      workSnapshot,
    ]
  );

  // Separate priority operational/security alerts from the quiet dev-fixture disclosure
  const priorityAlerts = model.alerts.filter((a) => a.kind !== 'dev_fixture_notice');
  const devFixtureAlert = model.alerts.find((a) => a.kind === 'dev_fixture_notice') ?? null;

  if (model.status === 'invalid_workspace' || !model.workspace) {
    return (
      <div className="max-w-3xl mx-auto py-8 space-y-4">
        {priorityAlerts.map((alert) => (
          <AlertBanner key={alert.id} alert={alert} />
        ))}
        <div className="rounded-2xl bg-white dark:bg-[#111C33] border border-[#E2E8F0] dark:border-slate-800 p-6 text-center space-y-3">
          <h1 className="text-[18px] font-bold text-[#0F172A] dark:text-slate-100">
            فضای کاری معتبری انتخاب نشده است
          </h1>
          <p className="text-[13px] text-[#475569] dark:text-slate-400 max-w-md mx-auto">
            برای جلوگیری از نمایش داده‌های اشتباه، فضای کاری پیش‌فرض به‌صورت خودکار جایگزین نشد. لطفاً یکی از فضاهای کاری مجاز خود را انتخاب کنید.
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold transition-colors"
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
    <div key={ws.id} className="flex flex-col gap-5 pb-8">
      {/* 1. Mandatory operational/security alerts (always top on desktop & mobile) */}
      {priorityAlerts.length > 0 && (
        <section aria-label="هشدارهای مهم فضای کاری" className="order-1 space-y-2.5">
          {priorityAlerts.map((alert) => (
            <AlertBanner key={alert.id} alert={alert} />
          ))}
        </section>
      )}

      {/* 2. Compact Workspace Identity & Single Dominant Daily Primary Action */}
      <header className="order-2 rounded-2xl bg-white dark:bg-[#111C33] border border-[#E2E8F0] dark:border-slate-800/80 px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="min-w-0 space-y-1">
          <p className="text-[12px] font-medium text-[#64748B] dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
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
          <h1 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-[#0F172A] dark:text-slate-50 truncate">
            {ws.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {model.primaryAction && (
            <Link
              to={model.primaryAction.to}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold shadow-sm transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#111C33]"
            >
              {renderPrimaryActionIcon(model.primaryAction.iconKey)}
              <span>{model.primaryAction.label}</span>
            </Link>
          )}
          {model.canManageModules && (
            <Link
              to={`/workspaces/${ws.id}`}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFD] dark:bg-slate-800/70 hover:bg-[#EEF4FC] dark:hover:bg-slate-800 border border-[#D9E3F5] dark:border-slate-700 text-[#1E293B] dark:text-slate-200 text-[12.5px] font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <Layers className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
              <span>مدیریت ماژول‌ها</span>
            </Link>
          )}
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-xl text-[#475569] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800/60 text-[12.5px] font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>همه فضاها</span>
          </Link>
        </div>
      </header>

      {/* 3. Actionable Compact Indicators (order-4 on mobile so pending work appears first; order-3 on desktop) */}
      {model.indicators.length > 0 && (
        <section
          aria-label="شاخص‌های خلاصه فضای کاری"
          className={`order-4 lg:order-3 grid gap-3.5 ${
            model.indicators.length === 3
              ? 'grid-cols-1 sm:grid-cols-3'
              : model.indicators.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {model.indicators.map((ind) => (
            <Link
              key={ind.id}
              to={ind.to}
              className="group rounded-2xl bg-white dark:bg-[#111C33] border border-[#E2E8F0] dark:border-slate-800/80 hover:border-[#93C5FD] dark:hover:border-blue-500/50 p-4 flex flex-col justify-between gap-2 transition-colors motion-reduce:transition-none shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[#475569] dark:text-slate-400">
                  {ind.label}
                </span>
                <ArrowUpLeft className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors motion-reduce:transition-none shrink-0" />
              </div>
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-[24px] font-bold tabular-nums leading-none ${
                    ind.value === null
                      ? 'text-[16px] text-[#64748B] dark:text-slate-400'
                      : ind.tone === 'attention'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-[#0F172A] dark:text-slate-50'
                  }`}
                >
                  {toPersianDigits(ind.valueDisplay)}
                </span>
              </div>
              <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 truncate">
                {toPersianDigits(ind.helper)}
              </p>
            </Link>
          ))}
        </section>
      )}

      {/* 4. Core Daily Work Grid: Pending Actions (primary) + Quick Access (secondary) */}
      <div className="order-3 lg:order-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Pending Actions & Upcoming Work (8 cols on desktop, top priority on mobile) */}
        <section
          aria-labelledby="ws-home-pending-heading"
          className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#111C33] border border-[#E2E8F0] dark:border-slate-800/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[#F1F5F9] dark:border-slate-800/80 flex items-center justify-between gap-3">
            <div>
              <h2
                id="ws-home-pending-heading"
                className="text-[15px] font-bold text-[#0F172A] dark:text-slate-100"
              >
                اقدامات در انتظار و کارهای پیش‌رو
              </h2>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400 mt-0.5">
                موارد فعال و نیازمند پیگیری در همین فضای کاری
              </p>
            </div>
            <Link
              to={model.primaryAction?.to ?? '/tasks'}
              className="text-[12.5px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
            >
              مشاهده کارتابل
            </Link>
          </div>

          {model.pendingItems.length === 0 ? (
            <div className="px-5 py-8 text-center space-y-2">
              <p className="text-[13.5px] font-semibold text-[#334155] dark:text-slate-200">
                صف پیگیری این فضای کاری خلوت است
              </p>
              <p className="text-[12.5px] text-[#64748B] dark:text-slate-400 max-w-md mx-auto">
                در حال حاضر مورد باز یا دارای تأخیری در ماژول‌های فعال شما ثبت نشده است.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9] dark:divide-slate-800/80">
              {model.pendingItems.map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    className="group px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8FAFD] dark:hover:bg-slate-800/40 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:bg-[#F8FAFD] dark:focus-visible:bg-slate-800/50"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            item.urgency === 'high'
                              ? 'bg-amber-500'
                              : 'bg-[#2563EB]/70 dark:bg-blue-400/70'
                          }`}
                        />
                        <p className="text-[13.5px] font-semibold text-[#0F172A] dark:text-slate-100 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 truncate transition-colors">
                          {item.title}
                        </p>
                      </div>
                      <div className="text-[12px] text-[#64748B] dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 pr-4">
                        <span className="font-medium text-[#475569] dark:text-slate-300 shrink-0">
                          {item.sourceLabel}
                        </span>
                        <span aria-hidden="true" className="shrink-0">·</span>
                        <span className="truncate max-w-full sm:max-w-[360px]">{item.meta}</span>
                        {item.dueLabel && (
                          <span className="inline-flex items-center gap-1 tabular-nums text-[#64748B] dark:text-slate-400 shrink-0">
                            <Clock className="w-3 h-3" />
                            {toPersianDigits(item.dueLabel)}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-[12px] font-medium text-[#2563EB] dark:text-blue-400 inline-flex items-center gap-1 shrink-0">
                      <span>بررسی</span>
                      <ArrowUpLeft className="w-3.5 h-3.5" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Authorized Quick Access Destinations (4 cols on desktop) */}
        <section
          aria-labelledby="ws-home-quick-heading"
          className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#111C33] border border-[#E2E8F0] dark:border-slate-800/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[#F1F5F9] dark:border-slate-800/80 flex items-center justify-between gap-2">
            <div>
              <h2
                id="ws-home-quick-heading"
                className="text-[15px] font-bold text-[#0F172A] dark:text-slate-100"
              >
                دسترسی سریع به ابزارها
              </h2>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400 mt-0.5">
                {toPersianDigits(model.activeModuleCount)} ماژول فعال و مجاز در این فضا
              </p>
            </div>
          </div>

          {model.quickAccess.length === 0 ? (
            <div className="px-5 py-6 text-center space-y-2">
              <p className="text-[13px] text-[#475569] dark:text-slate-400">
                هنوز ماژول فعالی برای نمایش در دسترسی سریع وجود ندارد.
              </p>
              {model.canManageModules && (
                <Link
                  to={`/workspaces/${ws.id}`}
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                >
                  <span>فعال‌سازی ماژول‌ها</span>
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          ) : (
            <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
              {model.quickAccess.map((dest) => (
                <Link
                  key={dest.id}
                  to={dest.to}
                  className="group rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] dark:hover:bg-slate-800/50 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 truncate">
                        {dest.label}
                      </span>
                      {dest.isPinned && (
                        <Pin
                          className="w-3 h-3 text-[#2563EB] dark:text-blue-400 shrink-0"
                          aria-label="سنجاق‌شده"
                        />
                      )}
                    </div>
                    <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                      {dest.description}
                    </p>
                  </div>
                  <ArrowUpLeft className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#2563EB] dark:group-hover:text-blue-400 shrink-0" />
                </Link>
              ))}
            </div>
          )}

          {model.canManageModules && model.inactiveEntitledCount > 0 && (
            <div className="px-4 py-3 bg-[#F8FAFD] dark:bg-slate-900/50 border-t border-[#F1F5F9] dark:border-slate-800/80 flex items-center justify-between gap-2">
              <span className="text-[12px] text-[#475569] dark:text-slate-400">
                {toPersianDigits(model.inactiveEntitledCount)} ماژول مجاز دیگر آماده فعال‌سازی
              </span>
              <Link
                to={`/workspaces/${ws.id}`}
                className="text-[12px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline shrink-0"
              >
                کنسول فضا
              </Link>
            </div>
          )}
        </section>
      </div>

      {/* 5. Recent Activity & Optional Module Summary (Secondary priority on mobile) */}
      <div className="order-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section
          aria-labelledby="ws-home-activity-heading"
          className={`${
            campaignsWidget?.eligible ? 'lg:col-span-5' : 'lg:col-span-12'
          } rounded-2xl bg-white dark:bg-[#111C33] border border-[#E2E8F0] dark:border-slate-800/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden`}
        >
          <div className="px-5 py-4 border-b border-[#F1F5F9] dark:border-slate-800/80 flex items-center justify-between gap-2">
            <div>
              <h2
                id="ws-home-activity-heading"
                className="text-[15px] font-bold text-[#0F172A] dark:text-slate-100"
              >
                فعالیت‌های اخیر این فضا
              </h2>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400 mt-0.5">
                گزارش رویدادهای ثبت‌شده در ماژول‌های فعال همین فضای کاری
              </p>
            </div>
          </div>

          {model.recentActivity.length === 0 ? (
            <div className="px-5 py-6 text-center text-[12.5px] text-[#64748B] dark:text-slate-400">
              فعالیت تازه‌ای در ماژول‌های فعال این فضای کاری ثبت نشده است.
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9] dark:divide-slate-800/80">
              {model.recentActivity.map((act) => (
                <li key={act.id}>
                  <Link
                    to={act.to}
                    className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-[#F8FAFD] dark:hover:bg-slate-800/40 transition-colors motion-reduce:transition-none"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[13px] font-medium text-[#0F172A] dark:text-slate-100 truncate">
                        {act.title}
                      </p>
                      <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 line-clamp-1">
                        {act.moduleLabel} · {act.detail}
                      </p>
                    </div>
                    <span className="text-[11px] text-[#94A3B8] dark:text-slate-500 tabular-nums shrink-0 mt-0.5">
                      {toPersianDigits(act.timestamp.slice(0, 10))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Optional Module-Specific Summary: Campaigns (ONLY mounted when campaigns is active & permitted!) */}
        {campaignsWidget && campaignsWidget.eligible && (
          <section
            aria-labelledby="ws-home-campaigns-heading"
            className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#111C33] border border-[#E2E8F0] dark:border-slate-800/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden"
          >
            <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-[#F1F5F9] dark:border-slate-800/80">
              <div className="flex items-center gap-2.5 min-w-0">
                <Megaphone className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
                <div className="min-w-0">
                  <h2
                    id="ws-home-campaigns-heading"
                    className="text-[15px] font-bold text-[#0F172A] dark:text-slate-100 truncate"
                  >
                    {campaignsWidget.title}
                  </h2>
                  <p className="text-[12px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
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
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[#F8FAFD] dark:bg-slate-800/70 hover:bg-[#EEF4FC] dark:hover:bg-slate-800 border border-[#D9E3F5] dark:border-slate-700 text-[12px] font-medium text-[#334155] dark:text-slate-200 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <span>{isCampaignsExpanded ? 'بستن جزئیات' : 'نمایش جزئیات'}</span>
                {isCampaignsExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {isCampaignsExpanded ? (
              <div className="p-4">
                <CampaignsDashboardWidget />
              </div>
            ) : (
              <div className="px-5 py-4 flex items-center justify-between gap-3 text-[12.5px] text-[#475569] dark:text-slate-400">
                <span>جزئیات پایش کمپین‌ها برای حفظ تمرکز روزانه جمع شده است.</span>
                <Link
                  to="/campaigns"
                  className="font-semibold text-[#2563EB] dark:text-blue-400 hover:underline shrink-0"
                >
                  ورود به ماژول کمپین‌ها
                </Link>
              </div>
            )}
          </section>
        )}
      </div>

      {/* 6. Truthful Development Fixture Mode Footnote (only when backend is not connected) */}
      {devFixtureAlert && (
        <footer className="order-6 rounded-xl bg-[#F8FAFD] dark:bg-slate-900/50 border border-[#E2E8F0] dark:border-slate-800/80 px-4 py-2.5 flex items-center gap-2.5 text-[12px] text-[#64748B] dark:text-slate-400">
          <Sparkles className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
          <span>
            <strong className="font-semibold text-[#334155] dark:text-slate-200">
              {devFixtureAlert.title}:
            </strong>{' '}
            {devFixtureAlert.description}
          </span>
        </footer>
      )}
    </div>
  );
}

export default WorkspaceHomePage;
