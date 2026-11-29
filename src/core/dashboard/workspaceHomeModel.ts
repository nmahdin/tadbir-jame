import type {
  AuthUser,
  BillingOwnerType,
  CoreActionRequest,
  Organization,
  PlanCatalogItem,
  RegisteredModule,
  SubscriptionRecord,
  SystemMessage,
  Workspace,
} from '../types';
import {
  isModuleAvailableInWorkspace,
  normalizeSearchText,
} from '../navigation/navigationRegistry';

/* ==================== Strict Resolution & Isolation ==================== */

export function resolveStrictWorkspace(
  workspaces: Workspace[],
  workspaceId: string | null | undefined
): Workspace | null {
  if (!workspaceId) return null;
  return workspaces.find((w) => w.id === workspaceId) ?? null;
}

export function resolveStrictOwnerSubscription(
  subscriptions: SubscriptionRecord[],
  ownerType: BillingOwnerType,
  ownerId: string | null | undefined
): SubscriptionRecord | null {
  if (!ownerId) return null;
  return (
    subscriptions.find(
      (sub) => sub.ownerType === ownerType && sub.ownerId === ownerId
    ) ?? null
  );
}

export interface StrictOwnerUsageSummary {
  ownerType: BillingOwnerType;
  ownerId: string;
  subscriptionStatus: 'matched' | 'missing' | 'plan_unmatched';
  subscription: SubscriptionRecord | null;
  matchedPlan: PlanCatalogItem | null;
  limits: PlanCatalogItem['limits'] | null;
  workspacesUsed: number;
  membersUsed: number;
  activeProjectsUsed: number | null;
  storageUsedMb: number | null;
  hasUnknownQuotaMetrics: boolean;
  isOverQuota: boolean;
  canCreateWorkspace: boolean;
  unavailableReasonFa: string | null;
}

export function computeStrictOwnerUsage(params: {
  ownerType: BillingOwnerType;
  ownerId: string;
  workspaces: Workspace[];
  subscriptions: SubscriptionRecord[];
  plans: PlanCatalogItem[];
}): StrictOwnerUsageSummary {
  const { ownerType, ownerId, workspaces, subscriptions, plans } = params;
  const ownerWorkspaces = workspaces.filter(
    (w) =>
      w.ownerType === ownerType &&
      w.ownerId === ownerId &&
      w.status !== 'archived'
  );

  const workspacesUsed = ownerWorkspaces.length;
  const membersUsed =
    ownerType === 'personal'
      ? 1
      : ownerWorkspaces.reduce(
          (maxMembers, w) => Math.max(maxMembers, w.memberCount),
          0
        );

  const hasUnknownProjects = ownerWorkspaces.some(
    (w) =>
      w.activeProjectsCount === null || w.activeProjectsCount === undefined
  );
  const activeProjectsUsed = hasUnknownProjects
    ? null
    : ownerWorkspaces.reduce(
        (sum, w) => sum + (w.activeProjectsCount as number),
        0
      );

  const hasUnknownStorage = ownerWorkspaces.some(
    (w) => w.storageUsedMb === null || w.storageUsedMb === undefined
  );
  const storageUsedMb = hasUnknownStorage
    ? null
    : ownerWorkspaces.reduce((sum, w) => sum + (w.storageUsedMb as number), 0);

  const hasUnknownQuotaMetrics = hasUnknownProjects || hasUnknownStorage;

  const subscription = resolveStrictOwnerSubscription(
    subscriptions,
    ownerType,
    ownerId
  );

  if (!subscription) {
    return {
      ownerType,
      ownerId,
      subscriptionStatus: 'missing',
      subscription: null,
      matchedPlan: null,
      limits: null,
      workspacesUsed,
      membersUsed,
      activeProjectsUsed,
      storageUsedMb,
      hasUnknownQuotaMetrics,
      isOverQuota: false,
      canCreateWorkspace: false,
      unavailableReasonFa:
        'اطلاعات اشتراک این مالک در دسترس نیست. برای جلوگیری از خطای سهمیه، مقادیر پیش‌فرض جایگزین نشده‌اند.',
    };
  }

  const matchedPlan =
    plans.find((p) => p.code === subscription.planCode) ?? null;

  if (!matchedPlan) {
    return {
      ownerType,
      ownerId,
      subscriptionStatus: 'plan_unmatched',
      subscription,
      matchedPlan: null,
      limits: null,
      workspacesUsed,
      membersUsed,
      activeProjectsUsed,
      storageUsedMb,
      hasUnknownQuotaMetrics,
      isOverQuota: subscription.isOverQuota,
      canCreateWorkspace: false,
      unavailableReasonFa:
        'سقف منابع طرح فعال این مالک با کاتالوگ طرح‌ها تطبیق نیافت. برای بررسی وضعیت، به صفحه اشتراک مراجعه کنید.',
    };
  }

  const limits = matchedPlan.limits;
  const isOverQuota =
    subscription.isOverQuota ||
    workspacesUsed > limits.workspaces ||
    membersUsed > limits.members ||
    (activeProjectsUsed !== null &&
      activeProjectsUsed > limits.activeProjects) ||
    (storageUsedMb !== null && storageUsedMb > limits.storageMb);

  const canCreateWorkspace =
    !isOverQuota && workspacesUsed < limits.workspaces;

  return {
    ownerType,
    ownerId,
    subscriptionStatus: 'matched',
    subscription,
    matchedPlan,
    limits,
    workspacesUsed,
    membersUsed,
    activeProjectsUsed,
    storageUsedMb,
    hasUnknownQuotaMetrics,
    isOverQuota,
    canCreateWorkspace,
    unavailableReasonFa: null,
  };
}

/* ==================== Billing Access Resolution ==================== */

export interface OwnerBillingAccess {
  canViewBilling: boolean;
  canManageBilling: boolean;
  billingPath: string | null;
  plansPath: string | null;
  deniedReasonFa: string | null;
}

export function canAccessOwnerBilling(params: {
  ownerType: BillingOwnerType;
  ownerId: string;
  user: AuthUser;
  organizations: Organization[];
}): OwnerBillingAccess {
  const { ownerType, ownerId, user, organizations } = params;

  if (ownerType === 'personal') {
    if (ownerId === user.id) {
      return {
        canViewBilling: true,
        canManageBilling: true,
        billingPath: '/billing',
        plansPath: '/billing/plans',
        deniedReasonFa: null,
      };
    }
    return {
      canViewBilling: false,
      canManageBilling: false,
      billingPath: null,
      plansPath: null,
      deniedReasonFa: 'دسترسی به اشتراک و صورت‌حساب این حساب شخصی مجاز نیست.',
    };
  }

  const org = organizations.find((o) => o.id === ownerId) ?? null;
  if (!org) {
    return {
      canViewBilling: false,
      canManageBilling: false,
      billingPath: null,
      plansPath: null,
      deniedReasonFa: 'سازمان مالک این فضای کاری یافت نشد.',
    };
  }

  const canManageBilling = org.myPermissions.includes(
    'organization.billing.manage'
  );
  const canViewBilling =
    canManageBilling || org.myPermissions.includes('organization.billing.view');

  return {
    canViewBilling,
    canManageBilling,
    billingPath: canViewBilling ? `/organizations/${org.id}/billing` : null,
    plansPath: canViewBilling ? `/organizations/${org.id}/billing/plans` : null,
    deniedReasonFa: canManageBilling
      ? null
      : canViewBilling
        ? 'شما فقط مجوز مشاهده اشتراک سازمان را دارید؛ تغییر یا ارتقای طرح نیازمند مجوز مدیریت مالی سازمان است.'
        : 'مدیریت یا مشاهده اشتراک این سازمان فقط برای مدیران دارای مجوز مالی سازمان فعال است.',
  };
}

/* ==================== RBAC-Safe Dev Fixture Plan Simulation ==================== */

export interface DevFixturePlanSimulationResult {
  ok: boolean;
  code: 'OK' | 'FORBIDDEN' | 'VALIDATION_ERROR';
  message: string;
  subscriptions?: SubscriptionRecord[];
  organizations?: Organization[];
  workspaces?: Workspace[];
}

/**
 * Pure simulation helper used ONLY when the app runs in local development fixture mode
 * (`isBackendConnected === false`).
 *
 * CRITICAL SECURITY INVARIANT:
 * Changing a subscription plan updates `entitledModuleKeys` and trims unentitled
 * `activatedModuleKeys`, and updates over-quota read-only status — it MUST NEVER
 * grant or expand `myWorkspacePermissions`.
 */
export function applyDevFixturePlanSimulation(params: {
  workspaces: Workspace[];
  subscriptions: SubscriptionRecord[];
  organizations: Organization[];
  plans: PlanCatalogItem[];
  ownerType: BillingOwnerType;
  ownerId: string;
  planCode: string;
  isBackendConnected: boolean;
}): DevFixturePlanSimulationResult {
  const {
    workspaces,
    subscriptions,
    organizations,
    plans,
    ownerType,
    ownerId,
    planCode,
    isBackendConnected,
  } = params;

  if (isBackendConnected) {
    return {
      ok: false,
      code: 'FORBIDDEN',
      message:
        'تغییر آزمایشی طرح در حالت اتصال به سرور مجاز نیست. لطفاً از فرآیند رسمی صورت‌حساب استفاده کنید.',
    };
  }

  const plan = plans.find((p) => p.code === planCode);
  if (!plan || plan.targetOwner !== ownerType) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'طرح انتخاب‌شده معتبر نیست یا با نوع مالکیت هم‌خوانی ندارد.',
    };
  }

  const ownerWorkspaces = workspaces.filter(
    (w) => w.ownerType === ownerType && w.ownerId === ownerId
  );
  const wsUsed = ownerWorkspaces.filter((w) => w.status !== 'archived').length;
  const maxMembers =
    ownerType === 'personal'
      ? 1
      : ownerWorkspaces.reduce((m, w) => Math.max(m, w.memberCount), 0);
  const projUsed = ownerWorkspaces.reduce(
    (s, w) => s + (w.activeProjectsCount ?? 0),
    0
  );
  const storageUsed = ownerWorkspaces.reduce(
    (s, w) => s + (w.storageUsedMb ?? 0),
    0
  );

  const overMetrics: string[] = [];
  if (wsUsed > plan.limits.workspaces) {
    overMetrics.push(
      `تعداد فضاهای کاری (${wsUsed} از ${plan.limits.workspaces})`
    );
  }
  if (maxMembers > plan.limits.members) {
    overMetrics.push(`تعداد اعضا (${maxMembers} از ${plan.limits.members})`);
  }
  if (projUsed > plan.limits.activeProjects) {
    overMetrics.push(
      `پروژه‌های فعال (${projUsed} از ${plan.limits.activeProjects})`
    );
  }
  if (storageUsed > plan.limits.storageMb) {
    overMetrics.push(
      `فضای ذخیره‌سازی (${storageUsed} از ${plan.limits.storageMb} مگابایت)`
    );
  }

  const isOver = overMetrics.length > 0;
  const nextStatus: SubscriptionRecord['status'] =
    plan.tier === 'free' ? 'free' : 'active';

  const existingSub = resolveStrictOwnerSubscription(
    subscriptions,
    ownerType,
    ownerId
  );

  const nextSubscriptions: SubscriptionRecord[] = existingSub
    ? subscriptions.map((sub) => {
        if (sub.ownerType !== ownerType || sub.ownerId !== ownerId) return sub;
        return {
          ...sub,
          planCode: plan.code,
          planName: plan.name,
          planTier: plan.tier,
          period: plan.tier === 'free' ? 'none' : 'annual',
          status: nextStatus,
          endsAtJalali: plan.tier === 'free' ? null : '۱۴۰۵/۰۹/۰۵',
          graceEndsAtJalali: null,
          graceDaysRemaining: null,
          scheduledDowngradePlanName: null,
          scheduledDowngradeEffectiveJalali: null,
          isOverQuota: isOver,
          overQuotaMetrics: overMetrics,
        };
      })
    : subscriptions;

  const nextOrganizations =
    ownerType === 'organization'
      ? organizations.map((o) =>
          o.id === ownerId
            ? {
                ...o,
                subscriptionPlanName: plan.name,
                subscriptionStatus: nextStatus,
              }
            : o
        )
      : organizations;

  const entitled = [...plan.entitledModuleKeys];
  const nextWorkspaces = workspaces.map((w) => {
    if (w.ownerType !== ownerType || w.ownerId !== ownerId) return w;
    const stillValidActivated = w.activatedModuleKeys.filter((k) =>
      entitled.includes(k)
    );
    return {
      ...w,
      entitledModuleKeys: entitled,
      activatedModuleKeys: stillValidActivated,
      // RBAC INVARIANT: Never expand or synthesize `myWorkspacePermissions` from plan entitlements!
      myWorkspacePermissions: [...w.myWorkspacePermissions],
      status: isOver
        ? ('read_only_over_quota' as const)
        : w.status === 'read_only_over_quota'
          ? ('active' as const)
          : w.status,
    };
  });

  return {
    ok: true,
    code: 'OK',
    message: `شبیه‌سازی توسعه: طرح «${plan.name}» روی داده‌های آزمایشی اعمال شد (بدون ثبت پرداخت و بدون تغییر نقش‌های RBAC).`,
    subscriptions: nextSubscriptions,
    organizations: nextOrganizations,
    workspaces: nextWorkspaces,
  };
}

/* ==================== Workspace Home Model (Daily Work) ==================== */

export interface WorkspaceHomeTaskInput {
  id: string;
  workspaceId: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string;
  assigneeName?: string;
  updatedAt?: string;
}

export interface WorkspaceHomeProjectInput {
  id: string;
  workspaceId: string;
  name: string;
  status: string;
  health?: string;
}

export interface WorkspaceHomeWorkflowTaskInput {
  id: string;
  workspaceId: string;
  title: string;
  stepType: 'human_task' | 'approval';
  status: string;
  dueAt: string | null;
  createdAt: string;
}

export interface WorkspaceHomeCalendarInput {
  id: string;
  workspaceId: string;
  title: string;
  startAt: string;
  status: string;
}

export interface WorkspaceHomeMeetingInput {
  id: string;
  workspaceId: string;
  title: string;
  scheduledStartAt: string;
  status: string;
}

export interface WorkspaceHomeOpsRecordInput {
  id: string;
  workspaceId: string;
  code?: string;
  title: string;
  status: string;
  priority?: string;
  updatedAt?: string;
}

export interface WorkspaceHomeActivityInput {
  id: string;
  workspaceId: string;
  module: string;
  title: string;
  detail: string;
  createdAt: string;
  actorName?: string;
}

export interface WorkspaceHomeWorkSnapshot {
  projects: WorkspaceHomeProjectInput[];
  tasks: WorkspaceHomeTaskInput[];
  workflowTasks: WorkspaceHomeWorkflowTaskInput[];
  calendarEntries: WorkspaceHomeCalendarInput[];
  meetings: WorkspaceHomeMeetingInput[];
  operationalRecords: WorkspaceHomeOpsRecordInput[];
  recentActivities: WorkspaceHomeActivityInput[];
  campaignsCount: number;
  activeCampaignsCount: number;
}

export type WorkspaceHomeAlertSeverity = 'critical' | 'warning' | 'info';

export interface WorkspaceHomeAlert {
  id: string;
  kind:
    | 'over_quota_read_only'
    | 'missing_subscription'
    | 'grace_period'
    | 'scheduled_downgrade'
    | 'mandatory_system_message'
    | 'dev_fixture_notice';
  severity: WorkspaceHomeAlertSeverity;
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  nonSuppressible: boolean;
}

export interface WorkspaceHomeAction {
  label: string;
  to: string;
  description: string;
  iconKey:
    | 'tasks'
    | 'projects'
    | 'modules'
    | 'billing'
    | 'notes'
    | 'crm'
    | 'workflows'
    | 'workspace';
}

export interface WorkspaceHomeIndicator {
  id: string;
  label: string;
  value: number | null;
  valueDisplay: string;
  helper: string;
  to: string;
  tone: 'default' | 'attention' | 'positive';
  moduleKey?: string;
}

export interface WorkspaceHomePendingItem {
  id: string;
  title: string;
  meta: string;
  sourceLabel: string;
  urgency: 'high' | 'normal';
  to: string;
  dueLabel?: string;
}

export interface WorkspaceHomeActivityItem {
  id: string;
  title: string;
  detail: string;
  moduleLabel: string;
  timestamp: string;
  to: string;
}

export interface WorkspaceHomeQuickAccessItem {
  id: string;
  label: string;
  description: string;
  to: string;
  moduleKey?: string;
  isPinned: boolean;
}

/**
 * Extensible widget descriptor designed so future organization defaults
 * and per-user dashboard customization can reference stable widget IDs
 * without rewriting the layout architecture.
 */
export interface WorkspaceHomeWidgetDescriptor {
  id: string;
  moduleKey: string;
  title: string;
  summary: string;
  eligible: boolean;
  defaultExpanded: boolean;
  customizable: boolean;
  to: string;
}

export interface WorkspaceHomeModel {
  status: 'ready' | 'invalid_workspace';
  profileMode: 'individual' | 'team' | 'organization';
  workspace: Workspace | null;
  ownerLabel: string;
  canManageModules: boolean;
  isReadOnlyOverQuota: boolean;
  activeModuleCount: number;
  entitledModuleCount: number;
  inactiveEntitledCount: number;
  lockedByPlanCount: number;
  usage: StrictOwnerUsageSummary | null;
  billingAccess: OwnerBillingAccess | null;
  alerts: WorkspaceHomeAlert[];
  primaryAction: WorkspaceHomeAction | null;
  indicators: WorkspaceHomeIndicator[];
  pendingItems: WorkspaceHomePendingItem[];
  recentActivity: WorkspaceHomeActivityItem[];
  quickAccess: WorkspaceHomeQuickAccessItem[];
  optionalWidgets: WorkspaceHomeWidgetDescriptor[];
}

const MODULE_ROUTE_MAP: Record<
  string,
  { to: string; label: string; summary: string }
> = {
  projects: {
    to: '/projects',
    label: 'پروژه‌ها',
    summary: 'پیگیری پورتفولیو و پیشرفت پروژه‌ها',
  },
  tasks: {
    to: '/tasks',
    label: 'وظایف',
    summary: 'فهرست کارهای روزانه و اولویت‌ها',
  },
  notes: {
    to: '/notes',
    label: 'یادداشت و دانش',
    summary: 'اسناد و یادداشت‌های فضای کاری',
  },
  crm: {
    to: '/crm',
    label: 'ارتباط با مشتریان',
    summary: 'مخاطبین، سرنخ‌ها و فرصت‌های فروش',
  },
  calendar: {
    to: '/calendar',
    label: 'تقویم',
    summary: 'برنامه روزانه و رویدادها',
  },
  meetings: {
    to: '/meetings',
    label: 'جلسات',
    summary: 'دستور جلسات و صورت‌جلسات',
  },
  workflows: {
    to: '/workflows',
    label: 'گردش کار',
    summary: 'تأییدیه‌ها و فرآیندهای اجرایی',
  },
  operational_records: {
    to: '/operational-records',
    label: 'سوابق عملیاتی',
    summary: 'پرونده‌ها و ثبت‌های عملیاتی',
  },
  chat: {
    to: '/chat',
    label: 'گفتگو و همکاری',
    summary: 'کانال‌ها و پیام‌های تیمی',
  },
  campaigns: {
    to: '/campaigns',
    label: 'کمپین‌ها',
    summary: 'پایش کمپین‌های فعال و اهداف',
  },
  forms: {
    to: '/forms',
    label: 'فرم‌ها',
    summary: 'فرم‌ها و پاسخ‌های دریافتی',
  },
  events: {
    to: '/events',
    label: 'رویدادها',
    summary: 'برنامه‌ریزی و حضور در رویدادها',
  },
  finance: {
    to: '/finance',
    label: 'مالی و حسابداری',
    summary: 'اسناد، دریافت و پرداخت',
  },
  hrm: {
    to: '/hrm',
    label: 'منابع انسانی',
    summary: 'پرسنل، مرخصی و حضور و غیاب',
  },
  goals: {
    to: '/goals',
    label: 'اهداف',
    summary: 'اهداف کلیدی و پیشرفت دوره‌ای',
  },
  habits: {
    to: '/habits',
    label: 'عادت‌ها',
    summary: 'پیگیری روتین‌های روزانه',
  },
  dam: {
    to: '/dam',
    label: 'دارایی‌های دیجیتال',
    summary: 'مدیریت فایل‌ها و رسانه‌ها',
  },
  content: {
    to: '/content',
    label: 'محتوا',
    summary: 'تولید و انتشار محتوا',
  },
  procurement: {
    to: '/procurement',
    label: 'تدارکات',
    summary: 'درخواست‌های خرید و تأمین‌کنندگان',
  },
  surveys: {
    to: '/surveys',
    label: 'نظرسنجی‌ها',
    summary: 'پرسشنامه‌ها و نتایج بازخورد',
  },
  competitions: {
    to: '/competitions',
    label: 'مسابقات',
    summary: 'آثار و داوری مسابقات',
  },
  challenges: {
    to: '/challenges',
    label: 'چالش‌ها',
    summary: 'پایش پیشرفت چالش‌ها',
  },
  registrations: {
    to: '/registrations',
    label: 'ثبت‌نام‌ها',
    summary: 'برنامه‌ها و وضعیت ثبت‌نام',
  },
};

const ACTIVITY_MODULE_LABELS: Record<string, string> = {
  forms: 'فرم‌ها',
  registrations: 'ثبت‌نام‌ها',
  surveys: 'نظرسنجی‌ها',
  events: 'رویدادها',
  competitions: 'مسابقات',
  challenges: 'چالش‌ها',
  campaigns: 'کمپین‌ها',
  crm: 'ارتباط با مشتریان',
  hrm: 'منابع انسانی',
  workflows: 'گردش کار',
  finance: 'مالی',
  calendar: 'تقویم',
  meetings: 'جلسات',
  goals: 'اهداف',
  habits: 'عادت‌ها',
  notes: 'یادداشت‌ها',
  dam: 'دارایی دیجیتال',
  content: 'محتوا',
  chat: 'گفتگو',
  operational_records: 'سوابق عملیاتی',
  procurement: 'تدارکات',
  projects: 'پروژه‌ها',
  tasks: 'وظایف',
};

function isClosedTaskStatus(status: string): boolean {
  return (
    status === 'done' ||
    status === 'completed' ||
    status === 'cancelled' ||
    status === 'archived'
  );
}

function isActionInboxRelevantToWorkspace(
  item: CoreActionRequest,
  workspace: Workspace,
  billingAccess: OwnerBillingAccess
): boolean {
  if (item.status !== 'pending') return false;
  if (item.ownerScope === 'workspace') {
    return item.ownerId === workspace.id;
  }
  if (item.ownerScope === 'personal') {
    return (
      workspace.ownerType === 'personal' && item.ownerId === workspace.ownerId
    );
  }
  if (item.ownerScope === 'organization') {
    if (
      workspace.ownerType !== 'organization' ||
      item.ownerId !== workspace.ownerId
    ) {
      return false;
    }
    // Do not expose org billing links to users lacking billing view permission
    if (item.targetRoute.includes('/billing') && !billingAccess.canViewBilling) {
      return false;
    }
    return true;
  }
  // Platform-wide system notices (e.g., /messages) are relevant to all users
  return item.targetRoute === '/messages';
}

export function buildWorkspaceHomeModel(params: {
  workspace: Workspace | null;
  user: AuthUser;
  organizations: Organization[];
  subscriptions: SubscriptionRecord[];
  plans: PlanCatalogItem[];
  registeredModules: RegisteredModule[];
  actionInbox: CoreActionRequest[];
  systemMessages: SystemMessage[];
  pinnedPaths: string[];
  isBackendConnected: boolean;
  workSnapshot: WorkspaceHomeWorkSnapshot;
  todayIso?: string;
}): WorkspaceHomeModel {
  const {
    workspace,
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
    todayIso = new Date().toISOString().slice(0, 10),
  } = params;

  if (!workspace) {
    return {
      status: 'invalid_workspace',
      profileMode: 'individual',
      workspace: null,
      ownerLabel: 'نامشخص',
      canManageModules: false,
      isReadOnlyOverQuota: false,
      activeModuleCount: 0,
      entitledModuleCount: 0,
      inactiveEntitledCount: 0,
      lockedByPlanCount: 0,
      usage: null,
      billingAccess: null,
      alerts: [
        {
          id: 'invalid-ws',
          kind: 'missing_subscription',
          severity: 'warning',
          title: 'فضای کاری فعال معتبر نیست',
          description:
            'شناسه فضای کاری در دسترس نیست یا حذف شده است. برای ادامه کار، یکی از فضاهای کاری مجاز را از مرکز حساب و فضاها انتخاب کنید.',
          actionLabel: 'انتخاب فضای کاری',
          actionTo: '/',
          nonSuppressible: true,
        },
      ],
      primaryAction: {
        label: 'مرکز حساب و فضاها',
        to: '/',
        description: 'انتخاب یا ایجاد فضای کاری معتبر',
        iconKey: 'workspace',
      },
      indicators: [],
      pendingItems: [],
      recentActivity: [],
      quickAccess: [],
      optionalWidgets: [],
    };
  }

  const wsId = workspace.id;
  const usage = computeStrictOwnerUsage({
    ownerType: workspace.ownerType,
    ownerId: workspace.ownerId,
    workspaces: [workspace],
    subscriptions,
    plans,
  });

  const billingAccess = canAccessOwnerBilling({
    ownerType: workspace.ownerType,
    ownerId: workspace.ownerId,
    user,
    organizations,
  });

  const canManageModules = workspace.myWorkspacePermissions.includes(
    'workspace.modules.manage'
  );
  const isReadOnlyOverQuota =
    workspace.status === 'read_only_over_quota' || usage.isOverQuota;

  const profileMode: WorkspaceHomeModel['profileMode'] =
    workspace.ownerType === 'personal'
      ? 'individual'
      : workspace.activatedModuleKeys.length >= 10 || workspace.memberCount > 10
        ? 'organization'
        : 'team';

  const ownerLabel =
    workspace.ownerType === 'personal'
      ? `حساب شخصی (${user.fullName})`
      : workspace.ownerName;

  const isAvail = (moduleKey: string) =>
    isModuleAvailableInWorkspace({
      moduleKey,
      workspace,
      registeredModules,
    });

  // Strict module counts
  const availableModules = registeredModules.filter((m) => isAvail(m.key));
  const inactiveEntitledCount = registeredModules.filter(
    (m) =>
      workspace.entitledModuleKeys.includes(m.key) &&
      !workspace.activatedModuleKeys.includes(m.key)
  ).length;
  const lockedByPlanCount = registeredModules.filter(
    (m) => !workspace.entitledModuleKeys.includes(m.key)
  ).length;

  /* ---- 1. Mandatory, non-suppressible alerts ---- */
  const alerts: WorkspaceHomeAlert[] = [];

  if (isReadOnlyOverQuota) {
    alerts.push({
      id: 'alert-over-quota',
      kind: 'over_quota_read_only',
      severity: 'critical',
      title: 'این فضای کاری به دلیل عبور از سهمیه در حالت فقط‌خواندنی قرار دارد',
      description: billingAccess.canManageBilling
        ? 'ایجاد رکورد جدید و برخی عملیات ویرایشی تا زمان ارتقای طرح یا آزادسازی منابع متوقف است.'
        : 'ایجاد رکورد جدید متوقف شده است. برای رفع محدودیت سهمیه با مدیر مالی سازمان هماهنگ کنید.',
      actionLabel: billingAccess.canViewBilling ? 'بررسی اشتراک و سهمیه' : undefined,
      actionTo: billingAccess.plansPath ?? undefined,
      nonSuppressible: true,
    });
  }

  if (usage.subscriptionStatus === 'missing') {
    alerts.push({
      id: 'alert-missing-sub',
      kind: 'missing_subscription',
      severity: 'warning',
      title: 'وضعیت اشتراک مالک فضای کاری در دسترس نیست',
      description:
        usage.unavailableReasonFa ??
        'اطلاعات سهمیه و اشتراک برای این مالک یافت نشد.',
      actionLabel: billingAccess.canViewBilling ? 'مشاهده اشتراک' : undefined,
      actionTo: billingAccess.billingPath ?? undefined,
      nonSuppressible: true,
    });
  } else if (usage.subscription?.status === 'grace_period') {
    alerts.push({
      id: 'alert-grace',
      kind: 'grace_period',
      severity: 'warning',
      title: 'اشتراک در دوره تنفس تمدید قرار دارد',
      description: usage.subscription.graceEndsAtJalali
        ? `مهلت تمدید اشتراک تا تاریخ ${usage.subscription.graceEndsAtJalali} فعال است.`
        : 'برای جلوگیری از محدودیت دسترسی، وضعیت تمدید اشتراک را بررسی کنید.',
      actionLabel: billingAccess.canViewBilling ? 'بررسی تمدید' : undefined,
      actionTo: billingAccess.billingPath ?? undefined,
      nonSuppressible: true,
    });
  } else if (usage.subscription?.scheduledDowngradePlanName) {
    alerts.push({
      id: 'alert-downgrade',
      kind: 'scheduled_downgrade',
      severity: 'info',
      title: `تغییر زمان‌بندی‌شده به طرح «${usage.subscription.scheduledDowngradePlanName}»`,
      description: usage.subscription.scheduledDowngradeEffectiveJalali
        ? `این تغییر در تاریخ ${usage.subscription.scheduledDowngradeEffectiveJalali} اعمال خواهد شد.`
        : 'در پایان دوره فعلی، سقف منابع مطابق طرح جدید تنظیم می‌شود.',
      actionLabel: billingAccess.canViewBilling ? 'مدیریت اشتراک' : undefined,
      actionTo: billingAccess.billingPath ?? undefined,
      nonSuppressible: true,
    });
  }

  const unackedSystemMessages = systemMessages.filter(
    (m) =>
      m.status === 'published' &&
      m.requiresAcknowledgment &&
      !m.acknowledgedAtJalali
  );
  if (unackedSystemMessages.length > 0) {
    const firstMsg = unackedSystemMessages[0];
    alerts.push({
      id: `alert-sysmsg-${firstMsg.id}`,
      kind: 'mandatory_system_message',
      severity: firstMsg.severity === 'critical' ? 'critical' : 'warning',
      title: `اطلاعیه رسمی نیازمند تأیید: ${firstMsg.title}`,
      description:
        unackedSystemMessages.length > 1
          ? `${unackedSystemMessages.length} اطلاعیه رسمی در انتظار مطالعه و تأیید شما است.`
          : 'این اطلاعیه سیستمی نیازمند تأیید رسمی شما است.',
      actionLabel: 'مشاهده و تأیید',
      actionTo: '/messages',
      nonSuppressible: true,
    });
  }

  if (!isBackendConnected) {
    alerts.push({
      id: 'alert-dev-fixture',
      kind: 'dev_fixture_notice',
      severity: 'info',
      title: 'داده‌های محیط توسعه (آزمایشی)',
      description:
        'سرویس بک‌اند متصل نیست؛ شاخص‌های کاری از مخزن محلی همین فضای کاری نمایش داده می‌شوند و تغییرات تجاری فقط پس از اتصال رسمی ثبت می‌گردند.',
      nonSuppressible: true,
    });
  }

  /* ---- 2. Strictly workspace-scoped records (defense-in-depth filtering) ---- */
  const tasksAvail = isAvail('tasks');
  const projectsAvail = isAvail('projects');
  const workflowsAvail = isAvail('workflows');
  const calendarAvail = isAvail('calendar');
  const meetingsAvail = isAvail('meetings');
  const opsAvail = isAvail('operational_records');
  const notesAvail = isAvail('notes');
  const crmAvail = isAvail('crm');
  const campaignsAvail = isAvail('campaigns');

  const wsTasks = tasksAvail
    ? workSnapshot.tasks.filter((t) => t.workspaceId === wsId)
    : [];
  const openTasks = wsTasks.filter((t) => !isClosedTaskStatus(t.status));
  const overdueTasks = openTasks.filter(
    (t) => Boolean(t.dueDate) && t.dueDate < todayIso
  );

  const wsProjects = projectsAvail
    ? workSnapshot.projects.filter(
        (p) =>
          p.workspaceId === wsId &&
          p.status !== 'completed' &&
          p.status !== 'cancelled' &&
          p.status !== 'archived'
      )
    : [];

  const wsWorkflowTasks = workflowsAvail
    ? workSnapshot.workflowTasks.filter(
        (wt) =>
          wt.workspaceId === wsId &&
          (wt.status === 'pending' ||
            wt.status === 'in_progress' ||
            wt.status === 'claimed')
      )
    : [];

  const wsCalendarEntries = calendarAvail
    ? workSnapshot.calendarEntries.filter(
        (e) =>
          e.workspaceId === wsId &&
          e.status !== 'cancelled' &&
          e.startAt.slice(0, 10) >= todayIso
      )
    : [];

  const wsMeetings = meetingsAvail
    ? workSnapshot.meetings.filter(
        (m) =>
          m.workspaceId === wsId &&
          (m.status === 'scheduled' || m.status === 'in_progress')
      )
    : [];

  const wsOpsRecords = opsAvail
    ? workSnapshot.operationalRecords.filter(
        (r) =>
          r.workspaceId === wsId &&
          r.status !== 'closed' &&
          r.status !== 'archived' &&
          r.status !== 'resolved'
      )
    : [];

  /* ---- 3. Primary Action (1 dominant authorized daily action) ---- */
  let primaryAction: WorkspaceHomeAction;
  if (isReadOnlyOverQuota && billingAccess.plansPath) {
    primaryAction = {
      label: 'رفع محدودیت سهمیه',
      to: billingAccess.plansPath,
      description: 'مشاهده طرح‌ها و آزادسازی حالت فقط‌خواندنی',
      iconKey: 'billing',
    };
  } else if (tasksAvail && !isReadOnlyOverQuota) {
    primaryAction = {
      label: 'مشاهده وظایف من',
      to: '/tasks',
      description: 'مدیریت کارهای روزانه و اولویت‌های این فضا',
      iconKey: 'tasks',
    };
  } else if (projectsAvail) {
    primaryAction = {
      label: 'ادامه پروژه‌های فعال',
      to: '/projects',
      description: 'بررسی وضعیت پروژه‌ها و فازهای اجرایی',
      iconKey: 'projects',
    };
  } else if (workflowsAvail) {
    primaryAction = {
      label: 'کارتابل گردش کار',
      to: '/workflows',
      description: 'پیگیری وظایف و تأییدیه‌های در انتظار',
      iconKey: 'workflows',
    };
  } else if (crmAvail) {
    primaryAction = {
      label: 'ورود به ارتباط با مشتریان',
      to: '/crm',
      description: 'پیگیری سرنخ‌ها و فرصت‌های فروش',
      iconKey: 'crm',
    };
  } else if (notesAvail) {
    primaryAction = {
      label: 'یادداشت‌ها و دانش',
      to: '/notes',
      description: 'دسترسی به اسناد فضای کاری',
      iconKey: 'notes',
    };
  } else if (canManageModules) {
    primaryAction = {
      label: 'مدیریت ماژول‌های فضا',
      to: `/workspaces/${workspace.id}`,
      description: 'فعال‌سازی ابزارهای موردنیاز برای این فضای کاری',
      iconKey: 'modules',
    };
  } else {
    primaryAction = {
      label: 'نمای فضای کاری',
      to: `/workspaces/${workspace.id}`,
      description: 'مشاهده جزئیات و ابزارهای فعال فضا',
      iconKey: 'workspace',
    };
  }

  /* ---- 4. Compact Actionable Indicators (max 4, never fabricated zeros) ---- */
  const indicators: WorkspaceHomeIndicator[] = [];

  if (tasksAvail) {
    indicators.push({
      id: 'ind-open-tasks',
      label: 'وظایف باز',
      value: openTasks.length,
      valueDisplay: String(openTasks.length),
      helper:
        overdueTasks.length > 0
          ? `${overdueTasks.length} مورد دارای تأخیر`
          : 'بدون وظیفه دارای تأخیر',
      to: '/tasks',
      tone: overdueTasks.length > 0 ? 'attention' : 'default',
      moduleKey: 'tasks',
    });
  }

  if (projectsAvail) {
    const projectCount =
      wsProjects.length > 0
        ? wsProjects.length
        : workspace.activeProjectsCount;
    indicators.push({
      id: 'ind-active-projects',
      label: 'پروژه‌های فعال',
      value: projectCount,
      valueDisplay: projectCount === null ? 'نامشخص' : String(projectCount),
      helper:
        projectCount === null
          ? 'در انتظار همگام‌سازی تعداد پروژه'
          : 'در حال اجرا در این فضا',
      to: '/projects',
      tone: 'default',
      moduleKey: 'projects',
    });
  }

  if (workflowsAvail) {
    indicators.push({
      id: 'ind-workflow-pending',
      label: 'تأییدیه و گردش کار',
      value: wsWorkflowTasks.length,
      valueDisplay: String(wsWorkflowTasks.length),
      helper:
        wsWorkflowTasks.length > 0
          ? 'در انتظار بررسی یا تصمیم'
          : 'صف بررسی خلوت است',
      to: '/workflows',
      tone: wsWorkflowTasks.length > 0 ? 'attention' : 'positive',
      moduleKey: 'workflows',
    });
  }

  if (meetingsAvail && indicators.length < 4) {
    indicators.push({
      id: 'ind-upcoming-meetings',
      label: 'جلسات پیش‌رو',
      value: wsMeetings.length,
      valueDisplay: String(wsMeetings.length),
      helper: 'زمان‌بندی‌شده در این فضا',
      to: '/meetings',
      tone: 'default',
      moduleKey: 'meetings',
    });
  } else if (calendarAvail && indicators.length < 4) {
    indicators.push({
      id: 'ind-calendar-events',
      label: 'رویدادهای پیش‌رو',
      value: wsCalendarEntries.length,
      valueDisplay: String(wsCalendarEntries.length),
      helper: 'ثبت‌شده در تقویم فضا',
      to: '/calendar',
      tone: 'default',
      moduleKey: 'calendar',
    });
  }

  if (opsAvail && indicators.length < 4) {
    indicators.push({
      id: 'ind-ops-records',
      label: 'سوابق باز عملیاتی',
      value: wsOpsRecords.length,
      valueDisplay: String(wsOpsRecords.length),
      helper: 'پرونده‌های نیازمند پیگیری',
      to: '/operational-records',
      tone: wsOpsRecords.length > 0 ? 'attention' : 'default',
      moduleKey: 'operational_records',
    });
  }

  if (indicators.length < 4) {
    indicators.push({
      id: 'ind-active-modules',
      label: 'ماژول‌های فعال',
      value: availableModules.length,
      valueDisplay: `${availableModules.length} از ${workspace.entitledModuleKeys.length}`,
      helper:
        inactiveEntitledCount > 0 && canManageModules
          ? `${inactiveEntitledCount} ماژول مجاز آماده فعال‌سازی`
          : 'ابزارهای در دسترس شما',
      to: `/workspaces/${workspace.id}`,
      tone: 'positive',
    });
  }

  /* ---- 5. Pending Actions & Upcoming Work (strictly scoped) ---- */
  const pendingItems: WorkspaceHomePendingItem[] = [];

  for (const item of actionInbox) {
    if (!isActionInboxRelevantToWorkspace(item, workspace, billingAccess)) {
      continue;
    }
    pendingItems.push({
      id: `inbox-${item.id}`,
      title: item.title,
      meta: item.summary.replace(/\s*\([A-Za-z0-9_-]+\)\s*/g, ' ').replace(/\s{2,}/g, ' ').trim(),
      sourceLabel: item.sourceModule.replace(/\s*\([A-Z-]+\)\s*/g, '').trim(),
      urgency: item.priority === 'high' ? 'high' : 'normal',
      to: item.targetRoute,
      dueLabel: item.createdAtJalali,
    });
  }

  for (const wt of wsWorkflowTasks.slice(0, 3)) {
    pendingItems.push({
      id: `wf-${wt.id}`,
      title: wt.title,
      meta:
        wt.stepType === 'approval'
          ? 'مرحله تأیید در گردش کار'
          : 'وظیفه اجرایی گردش کار',
      sourceLabel: 'گردش کار',
      urgency: wt.stepType === 'approval' ? 'high' : 'normal',
      to: '/workflows',
      dueLabel: wt.dueAt ? wt.dueAt.slice(0, 10) : undefined,
    });
  }

  const prioritizedTasks = [...openTasks].sort((a, b) => {
    const aOver = a.dueDate && a.dueDate < todayIso ? 0 : 1;
    const bOver = b.dueDate && b.dueDate < todayIso ? 0 : 1;
    if (aOver !== bOver) return aOver - bOver;
    const aHigh = a.priority === 'urgent' || a.priority === 'high' ? 0 : 1;
    const bHigh = b.priority === 'urgent' || b.priority === 'high' ? 0 : 1;
    if (aHigh !== bHigh) return aHigh - bHigh;
    return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
  });

  for (const task of prioritizedTasks.slice(0, 4)) {
    const isOverdue = Boolean(task.dueDate) && task.dueDate < todayIso;
    pendingItems.push({
      id: `task-${task.id}`,
      title: task.title,
      meta: task.assigneeName ? `مسئول: ${task.assigneeName}` : 'وظیفه فضای کاری',
      sourceLabel: isOverdue ? 'وظیفه دارای تأخیر' : 'وظایف',
      urgency:
        isOverdue || task.priority === 'urgent' || task.priority === 'high'
          ? 'high'
          : 'normal',
      to: '/tasks',
      dueLabel: task.dueDate || undefined,
    });
  }

  for (const mtg of wsMeetings.slice(0, 2)) {
    pendingItems.push({
      id: `mtg-${mtg.id}`,
      title: mtg.title,
      meta: 'جلسه برنامه‌ریزی‌شده',
      sourceLabel: 'جلسات',
      urgency: 'normal',
      to: '/meetings',
      dueLabel: mtg.scheduledStartAt.slice(0, 10),
    });
  }

  for (const rec of wsOpsRecords.slice(0, 2)) {
    pendingItems.push({
      id: `ops-${rec.id}`,
      title: rec.title,
      meta: rec.code ? `کد سابقه: ${rec.code}` : 'سابقه عملیاتی باز',
      sourceLabel: 'سوابق عملیاتی',
      urgency:
        rec.priority === 'critical' || rec.priority === 'high'
          ? 'high'
          : 'normal',
      to: '/operational-records',
    });
  }

  /* ---- 6. Recent Activity (strictly scoped to activeWorkspace.id) ---- */
  const recentActivity: WorkspaceHomeActivityItem[] = workSnapshot.recentActivities
    .filter((act) => {
      if (act.workspaceId !== wsId) return false;
      // Only surface activity for modules currently active & permitted in this workspace
      if (MODULE_ROUTE_MAP[act.module]) {
        return isAvail(act.module);
      }
      return true;
    })
    .slice(0, 6)
    .map((act) => ({
      id: act.id,
      title: act.title,
      detail: act.detail,
      moduleLabel: ACTIVITY_MODULE_LABELS[act.module] ?? 'فعالیت فضا',
      timestamp: act.createdAt,
      to: MODULE_ROUTE_MAP[act.module]?.to ?? `/workspaces/${workspace.id}`,
    }));

  /* ---- 7. Authorized Quick Access (pinned + top active modules) ---- */
  const quickAccess: WorkspaceHomeQuickAccessItem[] = [];
  const seenPaths = new Set<string>();

  const preferredOrder = [
    'tasks',
    'projects',
    'notes',
    'crm',
    'workflows',
    'operational_records',
    'calendar',
    'meetings',
    'chat',
    'campaigns',
    'finance',
    'hrm',
    'forms',
    'events',
    'goals',
    'habits',
    'dam',
    'content',
    'procurement',
  ];

  // Add pinned workspace modules first
  for (const modKey of preferredOrder) {
    if (!isAvail(modKey)) continue;
    const def = MODULE_ROUTE_MAP[modKey];
    if (!def || seenPaths.has(def.to)) continue;
    if (pinnedPaths.includes(def.to)) {
      seenPaths.add(def.to);
      quickAccess.push({
        id: `qa-${modKey}`,
        label: def.label,
        description: def.summary,
        to: def.to,
        moduleKey: modKey,
        isPinned: true,
      });
    }
  }

  // Fill up to 6 with top active authorized modules
  for (const modKey of preferredOrder) {
    if (quickAccess.length >= 6) break;
    if (!isAvail(modKey)) continue;
    const def = MODULE_ROUTE_MAP[modKey];
    if (!def || seenPaths.has(def.to)) continue;
    seenPaths.add(def.to);
    quickAccess.push({
      id: `qa-${modKey}`,
      label: def.label,
      description: def.summary,
      to: def.to,
      moduleKey: modKey,
      isPinned: false,
    });
  }

  /* ---- 8. Optional Module-Specific Summaries (Progressive Disclosure) ---- */
  const optionalWidgets: WorkspaceHomeWidgetDescriptor[] = [
    {
      id: 'campaigns_summary',
      moduleKey: 'campaigns',
      title: 'خلاصه کمپین‌ها و پیشرفت اهداف',
      summary:
        workSnapshot.activeCampaignsCount > 0
          ? `${workSnapshot.activeCampaignsCount} کمپین فعال از ${workSnapshot.campaignsCount} کمپین ثبت‌شده در این فضا`
          : 'پایش زنده کمپین‌ها و فعالیت‌های مرتبط در همین فضای کاری',
      eligible: campaignsAvail,
      defaultExpanded: campaignsAvail && workSnapshot.activeCampaignsCount > 0,
      customizable: true,
      to: '/campaigns',
    },
  ];

  return {
    status: 'ready',
    profileMode,
    workspace,
    ownerLabel,
    canManageModules,
    isReadOnlyOverQuota,
    activeModuleCount: availableModules.length,
    entitledModuleCount: workspace.entitledModuleKeys.length,
    inactiveEntitledCount,
    lockedByPlanCount,
    usage,
    billingAccess,
    alerts,
    primaryAction,
    indicators: indicators.slice(0, 4),
    pendingItems: pendingItems.slice(0, 6),
    recentActivity,
    quickAccess,
    optionalWidgets,
  };
}

/* ==================== Scalable Owner & Workspace Directory Helpers ==================== */

export interface OwnerFilterOption {
  value: string; // 'all' | 'personal' | `org:${id}`
  ownerType: 'all' | BillingOwnerType;
  ownerId: string | null;
  label: string;
  subtitle: string;
  workspaceCount: number;
  subscriptionPlanName?: string;
  isOverQuota?: boolean;
}

export function buildOwnerFilterOptions(params: {
  user: AuthUser;
  organizations: Organization[];
  workspaces: Workspace[];
  subscriptions: SubscriptionRecord[];
}): OwnerFilterOption[] {
  const { user, organizations, workspaces, subscriptions } = params;
  const activeWorkspaces = workspaces.filter((w) => w.status !== 'archived');
  const personalCount = activeWorkspaces.filter(
    (w) => w.ownerType === 'personal' && w.ownerId === user.id
  ).length;
  const personalSub = resolveStrictOwnerSubscription(
    subscriptions,
    'personal',
    user.id
  );

  const options: OwnerFilterOption[] = [
    {
      value: 'all',
      ownerType: 'all',
      ownerId: null,
      label: 'همه حساب‌ها و سازمان‌ها',
      subtitle: `${activeWorkspaces.length} فضای کاری در دسترس`,
      workspaceCount: activeWorkspaces.length,
    },
    {
      value: 'personal',
      ownerType: 'personal',
      ownerId: user.id,
      label: `حساب شخصی (${user.fullName})`,
      subtitle: personalSub ? personalSub.planName : 'اطلاعات اشتراک نامشخص',
      workspaceCount: personalCount,
      subscriptionPlanName: personalSub?.planName,
      isOverQuota: personalSub?.isOverQuota ?? false,
    },
  ];

  for (const org of organizations) {
    const count = activeWorkspaces.filter(
      (w) => w.ownerType === 'organization' && w.ownerId === org.id
    ).length;
    const orgSub = resolveStrictOwnerSubscription(
      subscriptions,
      'organization',
      org.id
    );
    options.push({
      value: `org:${org.id}`,
      ownerType: 'organization',
      ownerId: org.id,
      label: org.name,
      subtitle: `${org.myRoleTitle} · ${orgSub ? orgSub.planName : 'اشتراک نامشخص'}`,
      workspaceCount: count,
      subscriptionPlanName: orgSub?.planName,
      isOverQuota: orgSub?.isOverQuota ?? false,
    });
  }

  return options;
}

export function filterOwnerOptions(
  options: OwnerFilterOption[],
  query: string
): OwnerFilterOption[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return options;
  return options.filter((opt) => {
    const haystack = normalizeSearchText(`${opt.label} ${opt.subtitle}`);
    return haystack.includes(normalized);
  });
}

export function filterAndSearchWorkspaces(params: {
  workspaces: Workspace[];
  ownerFilter: string; // 'all' | 'personal' | `org:${id}`
  searchQuery: string;
  statusFilter?: 'all' | 'active' | 'read_only_over_quota';
}): Workspace[] {
  const {
    workspaces,
    ownerFilter,
    searchQuery,
    statusFilter = 'all',
  } = params;
  const normalized = normalizeSearchText(searchQuery);

  return workspaces.filter((ws) => {
    if (ws.status === 'archived') return false;

    if (ownerFilter === 'personal') {
      if (ws.ownerType !== 'personal') return false;
    } else if (ownerFilter.startsWith('org:')) {
      const targetOrgId = ownerFilter.slice(4);
      if (ws.ownerType !== 'organization' || ws.ownerId !== targetOrgId) {
        return false;
      }
    }

    if (statusFilter !== 'all' && ws.status !== statusFilter) {
      return false;
    }

    if (!normalized) return true;

    const haystack = normalizeSearchText(
      `${ws.name} ${ws.description} ${ws.ownerName} ${ws.slug} ${ws.myWorkspaceRoleTitle}`
    );
    return haystack.includes(normalized);
  });
}
