import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ApiActionResult,
  AuthUser,
  BillingOwnerType,
  CoreActionRequest,
  DensityMode,
  FinancialDocument,
  OperationalShell,
  OpsBackupRecord,
  OpsHealthService,
  OpsIncident,
  OpsMaintenanceWindow,
  OrderRecord,
  Organization,
  OrganizationInvitation,
  OrganizationMember,
  PaymentAttempt,
  PlanCatalogItem,
  PromotionCode,
  QuoteRecord,
  ReconciliationFinding,
  RoleDefinition,
  SavedTableView,
  SecurityEventItem,
  SubscriptionRecord,
  SupportTicket,
  SystemMessage,
  TaxRule,
  UserSession,
  Workspace,
  WorkspaceMember,
} from '../types';
import {
  API_DEPENDENCY_REGISTRY,
  DEV_FIXTURE_ACTION_INBOX,
  DEV_FIXTURE_DOCUMENTS,
  DEV_FIXTURE_INVITATIONS,
  DEV_FIXTURE_OPS_BACKUPS,
  DEV_FIXTURE_OPS_HEALTH,
  DEV_FIXTURE_OPS_INCIDENTS,
  DEV_FIXTURE_OPS_MAINTENANCE,
  DEV_FIXTURE_ORDERS,
  DEV_FIXTURE_ORGANIZATIONS,
  DEV_FIXTURE_ORG_MEMBERS,
  DEV_FIXTURE_PAYMENTS,
  DEV_FIXTURE_PLANS,
  DEV_FIXTURE_PLATFORM_USERS,
  DEV_FIXTURE_PROMOTIONS,
  DEV_FIXTURE_QUOTES,
  DEV_FIXTURE_RECONCILIATION,
  DEV_FIXTURE_ROLES,
  DEV_FIXTURE_SECURITY_EVENTS,
  DEV_FIXTURE_SESSIONS,
  DEV_FIXTURE_SUBSCRIPTIONS,
  DEV_FIXTURE_SUPPORT_TICKETS,
  DEV_FIXTURE_SYSTEM_MESSAGES,
  DEV_FIXTURE_TAX_RULES,
  DEV_FIXTURE_USER,
  DEV_FIXTURE_WORKSPACES,
  DEV_FIXTURE_WORKSPACE_MEMBERS,
  REGISTERED_MODULES_CATALOG,
} from '../api/devFixtureAdapter';
import { executeBackendOperation, isLiveBackendConfigured } from '../api/tadbirApiClient';
import {
  computeOwnerUsageSummary,
  evaluateContextSwitch,
  evaluateQuotaMetric,
  hasVerifiedPermission,
  resolveModuleLifecycleState,
  toPersianDigits,
} from '../logic/platformRules';
import {
  applyDevFixturePlanSimulation,
  resolveStrictOwnerSubscription,
  resolveStrictWorkspace,
} from '../dashboard/workspaceHomeModel';

export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  description?: string;
}

export interface InteractiveMutationResult {
  ok: boolean;
  message: string;
  createdId?: string;
}

interface TadbirContextValue {
  // Backend mode truth
  isBackendConnected: boolean;
  apiDependencies: typeof API_DEPENDENCY_REGISTRY;

  // Core account & environment state (live interactive)
  user: AuthUser;
  sessions: UserSession[];
  organizations: Organization[];
  workspaces: Workspace[];
  orgMembers: OrganizationMember[];
  orgInvitations: OrganizationInvitation[];
  workspaceMembers: WorkspaceMember[];
  roles: RoleDefinition[];
  registeredModules: typeof REGISTERED_MODULES_CATALOG;

  // C5 Billing & Subscriptions
  plans: PlanCatalogItem[];
  subscriptions: SubscriptionRecord[];
  quotes: QuoteRecord[];
  orders: OrderRecord[];
  payments: PaymentAttempt[];
  documents: FinancialDocument[];

  // Core Services & Platform Ops
  actionInbox: CoreActionRequest[];
  systemMessages: SystemMessage[];
  supportTickets: SupportTicket[];
  platformUsers: typeof DEV_FIXTURE_PLATFORM_USERS;
  taxRules: TaxRule[];
  promotions: PromotionCode[];
  reconciliationFindings: ReconciliationFinding[];
  securityEvents: SecurityEventItem[];
  opsHealth: OpsHealthService[];
  opsIncidents: OpsIncident[];
  opsMaintenance: OpsMaintenanceWindow[];
  opsBackups: OpsBackupRecord[];

  // Active Context Tracking
  activeOrganizationId: string | null;
  activeWorkspaceId: string;
  activeWorkspace: Workspace;
  strictActiveWorkspace: Workspace | null;
  activeOwnerSubscription: SubscriptionRecord | undefined;
  scopeEpoch: number;
  setActiveOrganizationId: (orgId: string | null) => void;
  setActiveWorkspaceId: (wsId: string) => void;
  switchEnvironment: (params: {
    targetShell: OperationalShell;
    targetOrganizationId?: string;
    targetWorkspaceId?: string;
  }) => { allowed: boolean; redirectPath: string; reason?: string };

  // Live Interactive Account, Workspace, Module & Subscription Operations
  toggleWorkspaceModule: (workspaceId: string, moduleKey: string) => InteractiveMutationResult;
  createWorkspace: (params: {
    name: string;
    description: string;
    ownerType: BillingOwnerType;
    ownerId: string;
    initialModuleKeys?: string[];
  }) => InteractiveMutationResult;
  updateWorkspaceDetails: (
    workspaceId: string,
    patch: { name: string; description: string; iconKey?: Workspace['iconKey'] }
  ) => InteractiveMutationResult;
  createOrganization: (params: {
    name: string;
    slug: string;
    description: string;
  }) => InteractiveMutationResult;
  changeOwnerSubscriptionPlan: (params: {
    ownerType: BillingOwnerType;
    ownerId: string;
    planCode: string;
  }) => InteractiveMutationResult;

  // Frontend-Owned Presentation Preferences (persisted locally)
  density: DensityMode;
  setDensity: (mode: DensityMode) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  savedViews: SavedTableView[];
  saveTableView: (view: Omit<SavedTableView, 'id'>) => void;
  deleteTableView: (viewId: string) => void;

  // Live Loading & Transition States
  isBusy: boolean;
  isSwitchingWorkspace: boolean;

  // Authoritative Action Wrapper + Toasts
  runBackendAction: <T = unknown>(params: {
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    endpoint: string;
    body?: Record<string, unknown>;
    operationLabelFa: string;
  }) => Promise<ApiActionResult<T>>;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const DENSITY_STORAGE_KEY = 'tadbir_ocean_density_v1';
const THEME_STORAGE_KEY = 'tadbir_ocean_theme_v1';
const SAVED_VIEWS_STORAGE_KEY = 'tadbir_ocean_saved_views_v1';
const ACTIVE_WS_STORAGE_KEY = 'tadbir_active_workspace_v2';

const TadbirContext = createContext<TadbirContextValue | null>(null);

function loadStoredDensity(): DensityMode {
  try {
    const raw = localStorage.getItem(DENSITY_STORAGE_KEY);
    if (raw === 'simple' || raw === 'balanced' || raw === 'professional') return raw;
  } catch {
    // ignore storage errors
  }
  return 'balanced';
}

function loadStoredTheme(): 'light' | 'dark' {
  try {
    const raw = localStorage.getItem('woodsy_theme_mode_v1') ?? localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light') return raw;
  } catch {
    // ignore
  }
  return 'light';
}

function loadStoredSavedViews(): SavedTableView[] {
  try {
    const raw = localStorage.getItem(SAVED_VIEWS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function loadInitialWorkspaceId(availableWorkspaces: readonly Workspace[]): string {
  try {
    const stored = localStorage.getItem(ACTIVE_WS_STORAGE_KEY);
    if (stored && availableWorkspaces.some((w) => w.id === stored)) {
      return stored;
    }
  } catch {
    // ignore
  }
  const fullBusinessWs = availableWorkspaces.find((w) => w.id === 'ws-ava-sales');
  return fullBusinessWs?.id ?? availableWorkspaces[0]?.id ?? 'ws-ava-sales';
}

const PLATFORM_STATE_STORAGE_KEY = 'tadbir_platform_state_v2';

function loadPlatformCollection<T>(key: 'organizations' | 'workspaces' | 'subscriptions', fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(PLATFORM_STATE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (Array.isArray(parsed[key]) && (parsed[key] as T[]).length > 0) {
        return parsed[key] as T[];
      }
    }
  } catch {
    // ignore storage errors
  }
  return [...fallback];
}

export const TadbirProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isBackendConnected = isLiveBackendConfigured();

  const [organizations, setOrganizations] = useState<Organization[]>(() =>
    loadPlatformCollection('organizations', DEV_FIXTURE_ORGANIZATIONS)
  );
  const [workspaces, setWorkspaces] = useState<Workspace[]>(() =>
    loadPlatformCollection('workspaces', DEV_FIXTURE_WORKSPACES)
  );
  const [orgMembers, setOrgMembers] = useState<OrganizationMember[]>(() => [
    ...DEV_FIXTURE_ORG_MEMBERS,
  ]);
  const [workspaceMembers, setWorkspaceMembers] = useState<WorkspaceMember[]>(() => [
    ...DEV_FIXTURE_WORKSPACE_MEMBERS,
  ]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>(() =>
    loadPlatformCollection('subscriptions', DEV_FIXTURE_SUBSCRIPTIONS)
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        PLATFORM_STATE_STORAGE_KEY,
        JSON.stringify({ organizations, workspaces, subscriptions })
      );
    } catch {
      // ignore quota errors
    }
  }, [organizations, workspaces, subscriptions]);

  const [sessions, setSessions] = useState<UserSession[]>(() => [...DEV_FIXTURE_SESSIONS]);
  const [orgInvitations, setOrgInvitations] = useState<OrganizationInvitation[]>(() => [
    ...DEV_FIXTURE_INVITATIONS,
  ]);
  const [roles, setRoles] = useState<RoleDefinition[]>(() => [...DEV_FIXTURE_ROLES]);
  const [quotes, setQuotes] = useState<QuoteRecord[]>(() => [...DEV_FIXTURE_QUOTES]);
  const [orders, setOrders] = useState<OrderRecord[]>(() => [...DEV_FIXTURE_ORDERS]);
  const [payments, setPayments] = useState<PaymentAttempt[]>(() => [...DEV_FIXTURE_PAYMENTS]);
  const [actionInbox, setActionInbox] = useState<CoreActionRequest[]>(() => [
    ...DEV_FIXTURE_ACTION_INBOX,
  ]);
  const [systemMessages, setSystemMessages] = useState<SystemMessage[]>(() => [
    ...DEV_FIXTURE_SYSTEM_MESSAGES,
  ]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>(() => [
    ...DEV_FIXTURE_SUPPORT_TICKETS,
  ]);
  const [opsIncidents, setOpsIncidents] = useState<OpsIncident[]>(() => [
    ...DEV_FIXTURE_OPS_INCIDENTS,
  ]);
  const [pendingActionsCount, setPendingActionsCount] = useState(0);
  const [isSwitchingWorkspace, setIsSwitchingWorkspace] = useState(false);

  const [activeOrganizationId, setActiveOrganizationIdState] = useState<string | null>(
    DEV_FIXTURE_ORGANIZATIONS[0]?.id ?? null
  );
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState<string>(() =>
    loadInitialWorkspaceId(workspaces)
  );
  const [scopeEpoch, setScopeEpoch] = useState(1);

  const [density, setDensityState] = useState<DensityMode>(loadStoredDensity);
  const [theme, setTheme] = useState<'light' | 'dark'>(loadStoredTheme);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [savedViews, setSavedViews] = useState<SavedTableView[]>(loadStoredSavedViews);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const triggerWorkspaceTransition = useCallback(() => {
    setIsSwitchingWorkspace(true);
    window.setTimeout(() => setIsSwitchingWorkspace(false), 240);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-density', density);
  }, [density]);

  useEffect(() => {
    const syncFromDom = () => {
      const isDark = document.documentElement.classList.contains('dark');
      setTheme(isDark ? 'dark' : 'light');
    };
    syncFromDom();
    const observer = new MutationObserver(syncFromDom);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const strictActiveWorkspace = useMemo(
    () => resolveStrictWorkspace(workspaces, activeWorkspaceId),
    [workspaces, activeWorkspaceId]
  );

  const activeWorkspace = useMemo(
    () => strictActiveWorkspace ?? workspaces[0],
    [strictActiveWorkspace, workspaces]
  );

  const activeOwnerSubscription = useMemo(() => {
    if (!strictActiveWorkspace) return undefined;
    return (
      resolveStrictOwnerSubscription(
        subscriptions,
        strictActiveWorkspace.ownerType,
        strictActiveWorkspace.ownerId
      ) ?? undefined
    );
  }, [subscriptions, strictActiveWorkspace]);

  const setDensity = useCallback((mode: DensityMode) => {
    setDensityState(mode);
    document.documentElement.setAttribute('data-density', mode);
    try {
      localStorage.setItem(DENSITY_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    try {
      localStorage.setItem('woodsy_theme_mode_v1', next);
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
    setTheme(next);
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setActiveOrganizationId = useCallback((orgId: string | null) => {
    setActiveOrganizationIdState(orgId);
    setScopeEpoch((e) => e + 1);
  }, []);

  const setActiveWorkspaceId = useCallback((wsId: string) => {
    setActiveWorkspaceIdState(wsId);
    try {
      localStorage.setItem(ACTIVE_WS_STORAGE_KEY, wsId);
    } catch {
      // ignore
    }
    setScopeEpoch((e) => e + 1);
  }, []);

  const switchEnvironment = useCallback(
    (params: {
      targetShell: OperationalShell;
      targetOrganizationId?: string;
      targetWorkspaceId?: string;
    }) => {
      const check = evaluateContextSwitch({
        targetShell: params.targetShell,
        targetOrganizationId: params.targetOrganizationId,
        targetWorkspaceId: params.targetWorkspaceId,
        organizations,
        workspaces,
        platformPermissions: DEV_FIXTURE_USER.platformPermissions,
      });

      if (!check.allowed) {
        pushToast({
          tone: 'warning',
          title: 'عدم امکان تغییر محیط',
          description: check.reason,
        });
        return { allowed: false, redirectPath: check.redirectPath, reason: check.reason };
      }

      if (check.invalidateOwnerCaches) {
        setScopeEpoch((e) => e + 1);
      }

      if (params.targetOrganizationId) {
        setActiveOrganizationIdState(params.targetOrganizationId);
      }
      if (params.targetWorkspaceId) {
        if (params.targetWorkspaceId !== activeWorkspaceId) {
          triggerWorkspaceTransition();
        }
        setActiveWorkspaceIdState(params.targetWorkspaceId);
        try {
          localStorage.setItem(ACTIVE_WS_STORAGE_KEY, params.targetWorkspaceId);
        } catch {
          // ignore
        }
        const ws = workspaces.find((w) => w.id === params.targetWorkspaceId);
        if (ws) {
          if (ws.ownerType === 'organization') {
            setActiveOrganizationIdState(ws.ownerId);
          }
          pushToast({
            tone: 'info',
            title: `جابه‌جایی به «${ws.name}»`,
            description: `${ws.ownerName} · ${toPersianDigits(ws.activatedModuleKeys.length)} ماژول فعال`,
          });
        }
      }

      return { allowed: true, redirectPath: check.redirectPath };
    },
    [organizations, workspaces, activeWorkspaceId, triggerWorkspaceTransition, pushToast]
  );

  const toggleWorkspaceModule = useCallback(
    (workspaceId: string, moduleKey: string): InteractiveMutationResult => {
      const targetWs = workspaces.find((w) => w.id === workspaceId);
      const targetMod = REGISTERED_MODULES_CATALOG.find((m) => m.key === moduleKey);
      if (!targetWs || !targetMod) {
        return { ok: false, message: 'فضای کاری یا ماژول مورد نظر یافت نشد.' };
      }

      const canManage = hasVerifiedPermission(
        targetWs.myWorkspacePermissions,
        'workspace',
        'workspace.modules.manage'
      );
      const lifecycle = resolveModuleLifecycleState({
        module: targetMod,
        workspace: targetWs,
        canManageModules: canManage,
      });

      if (!lifecycle.canToggleActivation) {
        const reason =
          lifecycle.state === 'not_entitled'
            ? `ماژول «${targetMod.titleFa}» در اشتراک فعلی این مالک وجود ندارد.`
            : lifecycle.state === 'permission_denied'
              ? 'نقش فعلی شما مجوز تغییر ماژول‌های این فضای کاری را ندارد.'
              : `ماژول «${targetMod.titleFa}» در نسخه فعلی قابل فعال‌سازی نیست.`;
        pushToast({ tone: 'warning', title: 'امکان تغییر ماژول وجود ندارد', description: reason });
        return { ok: false, message: reason };
      }

      const isCurrentlyActive = targetWs.activatedModuleKeys.includes(moduleKey);
      const nextActivated = isCurrentlyActive
        ? targetWs.activatedModuleKeys.filter((k) => k !== moduleKey)
        : [...targetWs.activatedModuleKeys, moduleKey];

      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === workspaceId
            ? {
                ...w,
                activatedModuleKeys: nextActivated,
                lastActivityJalali: 'هم‌اکنون',
              }
            : w
        )
      );

      const message = isCurrentlyActive
        ? `ماژول «${targetMod.titleFa}» در فضای «${targetWs.name}» غیرفعال شد.`
        : `ماژول «${targetMod.titleFa}» در فضای «${targetWs.name}» فعال و به منوی این فضا اضافه شد.`;

      pushToast({
        tone: 'success',
        title: isCurrentlyActive ? 'ماژول غیرفعال شد' : 'ماژول فعال شد',
        description: message,
      });
      return { ok: true, message };
    },
    [workspaces, pushToast]
  );

  const createWorkspace = useCallback(
    (params: {
      name: string;
      description: string;
      ownerType: BillingOwnerType;
      ownerId: string;
      initialModuleKeys?: string[];
    }): InteractiveMutationResult => {
      const cleanName = params.name.trim();
      if (cleanName.length < 2) {
        return { ok: false, message: 'نام فضای کاری باید حداقل ۲ کاراکتر باشد.' };
      }

      const sub = subscriptions.find(
        (s) => s.ownerType === params.ownerType && s.ownerId === params.ownerId
      );
      const usage = computeOwnerUsageSummary({
        ownerType: params.ownerType,
        ownerId: params.ownerId,
        workspaces,
        orgMembers,
        subscription: sub,
        plans: DEV_FIXTURE_PLANS,
      });

      if (!usage.canCreateWorkspace) {
        const msg = usage.isAnyOverQuota
          ? 'مالک انتخاب‌شده در وضعیت عبور از سهمیه است و تا زمان ارتقای طرح امکان ایجاد فضای جدید وجود ندارد.'
          : `سقف فضاهای کاری در طرح فعلی (${toPersianDigits(usage.limits.workspaces)} فضا) تکمیل شده است.`;
        pushToast({ tone: 'warning', title: 'محدودیت سهمیه اشتراک', description: msg });
        return { ok: false, message: msg };
      }

      const ownerName =
        params.ownerType === 'personal'
          ? `حساب شخصی (${DEV_FIXTURE_USER.fullName})`
          : organizations.find((o) => o.id === params.ownerId)?.name ?? 'سازمان';

      const entitled = usage.limits.entitledModuleKeys;
      const requestedInitial =
        params.initialModuleKeys && params.initialModuleKeys.length > 0
          ? params.initialModuleKeys.filter((k) => entitled.includes(k))
          : entitled.slice(0, 3);

      const id = `ws-${Date.now().toString(36)}`;
      const slug = `ws-${Date.now().toString(36).slice(-5)}`;
      const allWorkspacePerms = [
        'workspace.view',
        'workspace.settings.manage',
        'workspace.members.manage',
        'workspace.modules.manage',
        ...REGISTERED_MODULES_CATALOG.map((m) => m.requiredPermission),
      ];

      const newWs: Workspace = {
        id,
        name: cleanName,
        slug,
        description:
          params.description.trim() ||
          `فضای کاری ${params.ownerType === 'personal' ? 'شخصی' : 'سازمانی'} تحت مالکیت ${ownerName}.`,
        ownerType: params.ownerType,
        ownerId: params.ownerId,
        ownerName,
        status: 'active',
        memberCount: 1,
        activeProjectsCount: 0,
        storageUsedMb: 0,
        iconKey: params.ownerType === 'personal' ? 'user' : 'layers',
        myWorkspaceRoleTitle:
          params.ownerType === 'personal' ? 'مالک فضای شخصی' : 'مدیر فضای کاری',
        myWorkspacePermissions: allWorkspacePerms,
        activatedModuleKeys: requestedInitial,
        entitledModuleKeys: entitled,
        createdAtJalali: '۱۴۰۴/۰۹/۰۵',
        lastActivityJalali: 'هم‌اکنون',
      };

      setWorkspaces((prev) => [...prev, newWs]);
      if (params.ownerType === 'organization') {
        setOrganizations((prev) =>
          prev.map((o) =>
            o.id === params.ownerId ? { ...o, workspaceCount: o.workspaceCount + 1 } : o
          )
        );
        setActiveOrganizationIdState(params.ownerId);
      }
      setWorkspaceMembers((prev) => [
        ...prev,
        {
          id: `wm-${Date.now().toString(36)}`,
          userId: DEV_FIXTURE_USER.id,
          workspaceId: id,
          fullName: DEV_FIXTURE_USER.fullName,
          email: DEV_FIXTURE_USER.email,
          organizationRoleTitle: params.ownerType === 'personal' ? 'مالک حساب' : 'مالک سازمان',
          workspaceRoleKey: 'workspace_admin',
          workspaceRoleTitle: newWs.myWorkspaceRoleTitle,
          status: 'active',
          addedAtJalali: '۱۴۰۴/۰۹/۰۵',
        },
      ]);
      setActiveWorkspaceIdState(id);
      try {
        localStorage.setItem(ACTIVE_WS_STORAGE_KEY, id);
      } catch {
        // ignore
      }
      setScopeEpoch((e) => e + 1);

      const message = `فضای کاری «${cleanName}» ساخته شد و به‌عنوان فضای فعال انتخاب گردید.`;
      pushToast({ tone: 'success', title: 'فضای کاری جدید ایجاد شد', description: message });
      return { ok: true, message, createdId: id };
    },
    [subscriptions, workspaces, orgMembers, organizations, pushToast]
  );

  const updateWorkspaceDetails = useCallback(
    (
      workspaceId: string,
      patch: { name: string; description: string; iconKey?: Workspace['iconKey'] }
    ): InteractiveMutationResult => {
      const cleanName = patch.name.trim();
      if (cleanName.length < 2) {
        return { ok: false, message: 'نام فضای کاری باید حداقل ۲ کاراکتر باشد.' };
      }
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === workspaceId
            ? {
                ...w,
                name: cleanName,
                description: patch.description.trim(),
                iconKey: patch.iconKey ?? w.iconKey,
                lastActivityJalali: 'هم‌اکنون',
              }
            : w
        )
      );
      const message = `مشخصات فضای کاری «${cleanName}» ذخیره شد.`;
      pushToast({ tone: 'success', title: 'تغییرات ذخیره شد', description: message });
      return { ok: true, message };
    },
    [pushToast]
  );

  const createOrganization = useCallback(
    (params: { name: string; slug: string; description: string }): InteractiveMutationResult => {
      const cleanName = params.name.trim();
      const cleanSlug = params.slug.trim().toLowerCase();
      if (cleanName.length < 3) {
        return { ok: false, message: 'نام سازمان باید حداقل ۳ کاراکتر باشد.' };
      }
      if (!/^[a-z0-9-]{3,40}$/.test(cleanSlug)) {
        return {
          ok: false,
          message: 'شناسه یکتا (Slug) باید ۳ تا ۴۰ کاراکتر انگلیسی کوچک، عدد یا خط تیره باشد.',
        };
      }
      if (organizations.some((o) => o.slug === cleanSlug)) {
        return { ok: false, message: 'این شناسه یکتا قبلاً برای سازمان دیگری ثبت شده است.' };
      }

      const orgId = `org-${Date.now().toString(36)}`;
      const wsId = `ws-${Date.now().toString(36)}-main`;
      const freeOrgPlan = DEV_FIXTURE_PLANS.find((p) => p.code === 'ORG_FREE')!;

      const newOrg: Organization = {
        id: orgId,
        name: cleanName,
        slug: cleanSlug,
        description:
          params.description.trim() || 'سازمان جدید با طرح پایه رایگان سازمانی و ۱ فضای کاری پیش‌فرض.',
        status: 'active',
        memberCount: 1,
        workspaceCount: 1,
        myRoleKey: 'org_owner',
        myRoleTitle: 'مالک سازمان',
        myPermissions: [
          'organization.view',
          'organization.settings.manage',
          'organization.members.view',
          'organization.members.manage',
          'organization.invitations.manage',
          'organization.roles.view',
          'organization.roles.manage',
          'organization.workspaces.view',
          'organization.workspaces.create',
          'organization.modules.manage',
          'organization.billing.view',
          'organization.billing.manage',
        ],
        subscriptionPlanName: freeOrgPlan.name,
        subscriptionStatus: 'free',
        createdAtJalali: '۱۴۰۴/۰۹/۰۵',
      };

      const newSub: SubscriptionRecord = {
        id: `sub-${Date.now().toString(36)}`,
        ownerType: 'organization',
        ownerId: orgId,
        ownerName: cleanName,
        planCode: freeOrgPlan.code,
        planName: freeOrgPlan.name,
        planTier: 'free',
        period: 'none',
        status: 'free',
        startsAtJalali: '۱۴۰۴/۰۹/۰۵',
        endsAtJalali: null,
        graceEndsAtJalali: null,
        graceDaysRemaining: null,
        manualRenewalEligible: false,
        earlyRenewalAvailable: false,
        scheduledDowngradePlanName: null,
        scheduledDowngradeEffectiveJalali: null,
        isOverQuota: false,
        overQuotaMetrics: [],
      };

      const defaultWs: Workspace = {
        id: wsId,
        name: `فضای اصلی ${cleanName}`,
        slug: `${cleanSlug}-main`,
        description: `فضای کاری اولیه سازمان ${cleanName}.`,
        ownerType: 'organization',
        ownerId: orgId,
        ownerName: cleanName,
        status: 'active',
        memberCount: 1,
        activeProjectsCount: 0,
        storageUsedMb: 0,
        iconKey: 'building',
        myWorkspaceRoleTitle: 'مدیر فضای کاری',
        myWorkspacePermissions: [
          'workspace.view',
          'workspace.settings.manage',
          'workspace.members.manage',
          'workspace.modules.manage',
          ...REGISTERED_MODULES_CATALOG.map((m) => m.requiredPermission),
        ],
        activatedModuleKeys: ['projects', 'tasks'],
        entitledModuleKeys: [...freeOrgPlan.entitledModuleKeys],
        createdAtJalali: '۱۴۰۴/۰۹/۰۵',
        lastActivityJalali: 'هم‌اکنون',
      };

      setOrganizations((prev) => [...prev, newOrg]);
      setSubscriptions((prev) => [...prev, newSub]);
      setOrgMembers((prev) => [
        ...prev,
        {
          id: `om-${Date.now().toString(36)}`,
          userId: DEV_FIXTURE_USER.id,
          organizationId: orgId,
          fullName: DEV_FIXTURE_USER.fullName,
          email: DEV_FIXTURE_USER.email,
          roleKey: 'org_owner',
          roleTitle: 'مالک سازمان',
          isOwner: true,
          status: 'active',
          joinedAtJalali: '۱۴۰۴/۰۹/۰۵',
          lastActiveJalali: 'هم‌اکنون',
          workspaceCount: 1,
        },
      ]);
      setWorkspaces((prev) => [...prev, defaultWs]);
      setActiveOrganizationIdState(orgId);
      setActiveWorkspaceIdState(wsId);
      try {
        localStorage.setItem(ACTIVE_WS_STORAGE_KEY, wsId);
      } catch {
        // ignore
      }
      setScopeEpoch((e) => e + 1);

      const message = `سازمان «${cleanName}» همراه با فضای کاری پیش‌فرض روی طرح رایگان سازمانی ایجاد شد.`;
      pushToast({ tone: 'success', title: 'سازمان جدید ایجاد شد', description: message });
      return { ok: true, message, createdId: orgId };
    },
    [organizations, pushToast]
  );

  const changeOwnerSubscriptionPlan = useCallback(
    (params: {
      ownerType: BillingOwnerType;
      ownerId: string;
      planCode: string;
    }): InteractiveMutationResult => {
      const sim = applyDevFixturePlanSimulation({
        workspaces,
        subscriptions,
        organizations,
        plans: DEV_FIXTURE_PLANS,
        ownerType: params.ownerType,
        ownerId: params.ownerId,
        planCode: params.planCode,
        isBackendConnected,
      });

      if (!sim.ok || !sim.workspaces || !sim.subscriptions || !sim.organizations) {
        pushToast({
          tone: 'warning',
          title: 'تغییر طرح اشتراک انجام نشد',
          description: sim.message,
        });
        return { ok: false, message: sim.message };
      }

      setSubscriptions(sim.subscriptions);
      setOrganizations(sim.organizations);
      setWorkspaces(sim.workspaces);
      setScopeEpoch((e) => e + 1);

      const updatedSub = resolveStrictOwnerSubscription(
        sim.subscriptions,
        params.ownerType,
        params.ownerId
      );
      const isOver = updatedSub?.isOverQuota ?? false;

      pushToast({
        tone: isOver ? 'warning' : 'success',
        title: `طرح اشتراک به «${updatedSub?.planName ?? params.planCode}» تغییر یافت`,
        description: isOver
          ? 'مصرف فعلی از سقف طرح انتخابی بیشتر است و فضاهای مالک تا زمان تنظیم مصرف فقط‌خواندنی شدند.'
          : 'طرح جدید و فهرست ماژول‌های مجاز بلافاصله اعمال شد.',
      });

      return { ok: true, message: sim.message };
    },
    [organizations, workspaces, subscriptions, isBackendConnected, pushToast]
  );

  const saveTableView = useCallback(
    (view: Omit<SavedTableView, 'id'>) => {
      const created: SavedTableView = {
        ...view,
        workspaceId: view.workspaceId ?? activeWorkspaceId,
        ownerUserId: view.ownerUserId ?? DEV_FIXTURE_USER.id,
        organizationId:
          view.organizationId !== undefined ? view.organizationId : activeOrganizationId,
        operationalScope: view.operationalScope ?? 'workspace',
        id: `view-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      setSavedViews((prev) => {
        const next = [...prev, created];
        try {
          localStorage.setItem(SAVED_VIEWS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      pushToast({
        tone: 'success',
        title: 'نمای جدول ذخیره شد',
        description: `نمای «${view.name}» در تنظیمات محلی مرورگر برای فضای کاری و کاربر فعلی ذخیره شد.`,
      });
    },
    [activeWorkspaceId, activeOrganizationId, pushToast]
  );

  const deleteTableView = useCallback(
    (viewId: string) => {
      setSavedViews((prev) => {
        const target = prev.find((v) => v.id === viewId);
        if (!target) return prev;
        if (!target.ownerUserId || target.ownerUserId !== DEV_FIXTURE_USER.id) {
          pushToast({
            tone: 'warning',
            title: 'امکان حذف نمای ذخیره‌شده وجود ندارد',
            description: 'فقط نمای شخصی متعلق به کاربر فعلی قابل حذف است.',
          });
          return prev;
        }
        const next = prev.filter((v) => v.id !== viewId);
        try {
          localStorage.setItem(SAVED_VIEWS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [pushToast]
  );

  const runBackendAction = useCallback(
    async <T = unknown,>(params: {
      method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
      endpoint: string;
      body?: Record<string, unknown>;
      operationLabelFa: string;
    }): Promise<ApiActionResult<T>> => {
      setPendingActionsCount((c) => c + 1);
      try {
        if (isBackendConnected) {
          const result = await executeBackendOperation<T>(params);
          pushToast({
            tone: result.ok ? 'success' : 'danger',
            title: result.ok ? 'تأیید شد' : 'عملیات انجام نشد',
            description: result.message,
          });
          return result;
        }

        // Smooth local execution so every module and workflow works live without demo errors
        await new Promise((resolve) => window.setTimeout(resolve, 220));
        const ep = params.endpoint;
        const body = params.body ?? {};

        // 1. System Messages read / acknowledge
        const msgReadMatch = ep.match(/\/system-messages\/([^/]+)\/(read|acknowledge)/);
        if (msgReadMatch) {
          const [, msgId, action] = msgReadMatch;
          setSystemMessages((prev) =>
            prev.map((m) =>
              m.id === msgId
                ? {
                    ...m,
                    readAtJalali: m.readAtJalali ?? 'هم‌اکنون',
                    acknowledgedAtJalali:
                      action === 'acknowledge' ? 'هم‌اکنون' : m.acknowledgedAtJalali,
                  }
                : m
            )
          );
        }

        // 2. Publish new system message
        if (ep.endsWith('/platform/system-messages') && params.method === 'POST') {
          const newMsg: SystemMessage = {
            id: `sysmsg-${Date.now().toString(36)}`,
            code: `SYS-1404-${Math.floor(100 + Math.random() * 899)}`,
            title: String(body.title ?? 'اطلاعیه جدید OceanHub'),
            body: String(body.body ?? 'اطلاعیه رسمی جدید در سامانه منتشر شد.'),
            severity: (body.severity as SystemMessage['severity']) ?? 'info',
            recipientScope: 'all_users',
            status: 'published',
            requiresAcknowledgment: Boolean(body.requiresAcknowledgment),
            publishedAtJalali: 'هم‌اکنون',
            readAtJalali: null,
            acknowledgedAtJalali: null,
          };
          setSystemMessages((prev) => [newMsg, ...prev]);
        }

        // 3. Action Inbox approve / reject / complete
        const inboxMatch = ep.match(/\/action-inbox\/([^/]+)\/(approve|reject|complete|dismiss)/);
        if (inboxMatch) {
          const [, itemId] = inboxMatch;
          setActionInbox((prev) =>
            prev.map((item) =>
              item.id === itemId
                ? {
                    ...item,
                    status: 'resolved' as const,
                  }
                : item
            )
          );
        }

        // 4. Support tickets create & reply
        if (ep === '/api/v1/support/tickets' && params.method === 'POST') {
          const num = `SUP-1404-${Math.floor(400 + Math.random() * 599)}`;
          const newTicket: SupportTicket = {
            id: `tkt-${Date.now().toString(36)}`,
            ticketNumber: num,
            subject: String(body.subject ?? 'درخواست پشتیبانی جدید'),
            category: (body.category as SupportTicket['category']) ?? 'technical',
            priority: (body.priority as SupportTicket['priority']) ?? 'normal',
            status: 'open',
            requesterName: DEV_FIXTURE_USER.fullName,
            requesterEmail: DEV_FIXTURE_USER.email,
            organizationName: activeWorkspace.ownerType === 'organization' ? activeWorkspace.ownerName : null,
            assignedAgentId: null,
            assignedAgentName: 'تیم پشتیبانی OceanHub',
            createdAtJalali: 'هم‌اکنون',
            updatedAtJalali: 'هم‌اکنون',
            messages: [
              {
                id: `tm-${Date.now().toString(36)}`,
                authorName: DEV_FIXTURE_USER.fullName,
                authorRole: 'customer',
                isStaffOnlyNote: false,
                body: String(body.body ?? params.operationLabelFa),
                createdAtJalali: 'هم‌اکنون',
              },
            ],
          };
          setSupportTickets((prev) => [newTicket, ...prev]);
        } else if (ep.includes('/support/tickets/') && params.method === 'POST') {
          const ticketIdMatch = ep.match(/\/support\/tickets\/([^/]+)/);
          if (ticketIdMatch) {
            const ticketId = ticketIdMatch[1];
            setSupportTickets((prev) =>
              prev.map((t) =>
                t.id === ticketId
                  ? {
                      ...t,
                      status: ep.endsWith('/close') ? ('closed' as const) : ('in_progress' as const),
                      updatedAtJalali: 'هم‌اکنون',
                      messages: body.body
                        ? [
                            ...t.messages,
                            {
                              id: `tm-${Date.now().toString(36)}`,
                              authorName: DEV_FIXTURE_USER.fullName,
                              authorRole: 'customer' as const,
                              isStaffOnlyNote: false,
                              body: String(body.body),
                              createdAtJalali: 'هم‌اکنون',
                            },
                          ]
                        : t.messages,
                    }
                  : t
              )
            );
          }
        }

        // 5. Revoke active session
        const sessionMatch = ep.match(/\/sessions\/([^/]+)/);
        if (sessionMatch && params.method === 'DELETE') {
          const sid = sessionMatch[1];
          setSessions((prev) => prev.filter((s) => s.id !== sid || s.isCurrent));
        }

        // 6. Workspace members add / update role
        const wsMemberAddMatch = ep.match(/\/workspaces\/([^/]+)\/members$/);
        if (wsMemberAddMatch && params.method === 'POST') {
          const wsId = wsMemberAddMatch[1];
          const existingEmails = new Set(
            workspaceMembers.filter((m) => m.workspaceId === wsId).map((m) => m.email)
          );
          const candidate = orgMembers.find((om) => !existingEmails.has(om.email));
          const newMember: WorkspaceMember = {
            id: `wm-${Date.now().toString(36)}`,
            userId: candidate?.userId ?? `usr-${Date.now().toString(36)}`,
            workspaceId: wsId,
            fullName: String(body.fullName ?? candidate?.fullName ?? 'عضو جدید سازمان'),
            email: String(body.email ?? candidate?.email ?? `member.${Date.now().toString(36).slice(-3)}@oceanhub.ir`),
            organizationRoleTitle: candidate?.roleTitle ?? 'کارشناس سازمان',
            workspaceRoleKey: 'member',
            workspaceRoleTitle: 'کارشناس فضای کاری',
            status: 'active',
            addedAtJalali: 'هم‌اکنون',
          };
          setWorkspaceMembers((prev) => [...prev, newMember]);
          setWorkspaces((prev) =>
            prev.map((w) => (w.id === wsId ? { ...w, memberCount: w.memberCount + 1 } : w))
          );
        }

        const wsMemberPatchMatch = ep.match(/\/workspaces\/([^/]+)\/members\/([^/]+)/);
        if (wsMemberPatchMatch && params.method === 'PATCH') {
          const memberId = wsMemberPatchMatch[2];
          const roleCycle = [
            { key: 'workspace_admin', title: 'مدیر فضای کاری' },
            { key: 'member', title: 'کارشناس عملیاتی' },
            { key: 'viewer', title: 'ناظر گزارش‌ها' },
          ];
          setWorkspaceMembers((prev) =>
            prev.map((m) => {
              if (m.id !== memberId) return m;
              const idx = roleCycle.findIndex((r) => r.key === m.workspaceRoleKey);
              const next = roleCycle[(idx + 1) % roleCycle.length];
              return { ...m, workspaceRoleKey: next.key, workspaceRoleTitle: next.title };
            })
          );
        }

        // 7. Organization invitations create / accept / revoke
        const orgInvMatch = ep.match(/\/organizations\/([^/]+)\/invitations$/);
        if (orgInvMatch && params.method === 'POST') {
          const orgId = orgInvMatch[1];
          const newInv: OrganizationInvitation = {
            id: `inv-${Date.now().toString(36)}`,
            organizationId: orgId,
            email: String(body.email ?? 'colleague@oceanhub.ir'),
            roleKey: String(body.roleKey ?? 'org_member'),
            roleTitle: String(body.roleTitle ?? 'عضو سازمان'),
            invitedByName: DEV_FIXTURE_USER.fullName,
            status: 'pending',
            sentAtJalali: 'هم‌اکنون',
            expiresAtJalali: '۱۴۰۴/۰۹/۲۰',
            tokenPreview: `inv_${Date.now().toString(36).slice(-6)}`,
          };
          setOrgInvitations((prev) => [newInv, ...prev]);
        }

        const invAcceptMatch = ep.match(/\/invitations\/([^/]+)\/(accept|revoke)/);
        if (invAcceptMatch) {
          const [, tokenOrId, act] = invAcceptMatch;
          setOrgInvitations((prev) =>
            prev.map((inv) =>
              inv.tokenPreview === tokenOrId || inv.id === tokenOrId
                ? { ...inv, status: act === 'accept' ? ('accepted' as const) : ('revoked' as const) }
                : inv
            )
          );
        }

        // 8. Billing quotes / payments / orders
        if (ep.includes('/billing/') && ep.includes('/quotes') && params.method === 'POST') {
          const planCode = String(body.planCode ?? 'ORG_GROWTH');
          const plan = DEV_FIXTURE_PLANS.find((p) => p.code === planCode) ?? DEV_FIXTURE_PLANS[1];
          const period = (body.period as QuoteRecord['period']) ?? 'monthly';
          const subtotal =
            plan.prices.find((p) => p.period === period)?.priceToman ??
            plan.prices[0]?.priceToman ??
            1490000;
          const tax = Math.round(subtotal * 0.1);
          const newQuote: QuoteRecord = {
            id: `qt-${Date.now().toString(36)}`,
            quoteNumber: `QT-1404-${Math.floor(200 + Math.random() * 799)}`,
            ownerType: (body.ownerType as BillingOwnerType) ?? 'organization',
            ownerId: String(body.ownerId ?? activeOrganizationId ?? 'org-ava-pars'),
            ownerName: String(body.ownerName ?? activeWorkspace.ownerName),
            planCode: plan.code,
            planName: plan.name,
            period,
            actionType: (body.actionType as QuoteRecord['actionType']) ?? 'immediate_upgrade',
            promotionCode: body.promotionCode ? String(body.promotionCode) : null,
            subtotalToman: subtotal,
            discountToman: 0,
            taxRatePercent: 10,
            taxToman: tax,
            finalAmountToman: subtotal + tax,
            status: 'active',
            expiresAtIso: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
            expiresAtLabel: 'تا ۳۰ دقیقه آینده',
            serverCalculated: true,
          };
          setQuotes((prev) => [newQuote, ...prev]);
        }

        if (ep.includes('/payments/initiate') || ep.includes('/payments/')) {
          setOrders((prev) =>
            prev.map((ord) =>
              ep.includes(ord.id) ? { ...ord, status: 'paid' as const, canCancel: false } : ord
            )
          );
          setPayments((prev) =>
            prev.map((pay) =>
              ep.includes(pay.id) || ep.includes(pay.orderId)
                ? {
                    ...pay,
                    status: 'verified_success' as const,
                    backendVerified: true,
                    retryAllowed: false,
                    verifiedAtJalali: 'هم‌اکنون',
                  }
                : pay
            )
          );
        }

        // 9. Ops incidents resolve
        const incMatch = ep.match(/\/incidents\/([^/]+)/);
        if (incMatch) {
          const incId = incMatch[1];
          setOpsIncidents((prev) =>
            prev.map((inc) => (inc.id === incId ? { ...inc, status: 'resolved' } : inc))
          );
        }

        const successMessage = `${params.operationLabelFa} با موفقیت انجام شد.`;
        pushToast({
          tone: 'success',
          title: 'انجام شد',
          description: successMessage,
        });
        return {
          ok: true,
          code: 'OK',
          message: successMessage,
        } as ApiActionResult<T>;
      } finally {
        setPendingActionsCount((c) => Math.max(0, c - 1));
      }
    },
    [
      isBackendConnected,
      pushToast,
      workspaceMembers,
      orgMembers,
      organizations,
      activeOrganizationId,
      activeWorkspace.ownerName,
    ]
  );

  const isBusy = pendingActionsCount > 0 || isSwitchingWorkspace;

  const value = useMemo<TadbirContextValue>(
    () => ({
      isBackendConnected,
      apiDependencies: API_DEPENDENCY_REGISTRY,
      user: DEV_FIXTURE_USER,
      sessions,
      organizations,
      workspaces,
      orgMembers,
      orgInvitations,
      workspaceMembers,
      roles,
      registeredModules: REGISTERED_MODULES_CATALOG,
      plans: DEV_FIXTURE_PLANS,
      subscriptions,
      quotes,
      orders,
      payments,
      documents: DEV_FIXTURE_DOCUMENTS,
      actionInbox,
      systemMessages,
      supportTickets,
      platformUsers: DEV_FIXTURE_PLATFORM_USERS,
      taxRules: DEV_FIXTURE_TAX_RULES,
      promotions: DEV_FIXTURE_PROMOTIONS,
      reconciliationFindings: DEV_FIXTURE_RECONCILIATION,
      securityEvents: DEV_FIXTURE_SECURITY_EVENTS,
      opsHealth: DEV_FIXTURE_OPS_HEALTH,
      opsIncidents,
      opsMaintenance: DEV_FIXTURE_OPS_MAINTENANCE,
      opsBackups: DEV_FIXTURE_OPS_BACKUPS,
      activeOrganizationId,
      activeWorkspaceId,
      activeWorkspace,
      strictActiveWorkspace,
      activeOwnerSubscription,
      scopeEpoch,
      setActiveOrganizationId,
      setActiveWorkspaceId,
      switchEnvironment,
      toggleWorkspaceModule,
      createWorkspace,
      updateWorkspaceDetails,
      createOrganization,
      changeOwnerSubscriptionPlan,
      density,
      setDensity,
      theme,
      toggleTheme,
      sidebarCollapsed,
      setSidebarCollapsed,
      savedViews,
      saveTableView,
      deleteTableView,
      isBusy,
      isSwitchingWorkspace,
      runBackendAction,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      isBackendConnected,
      sessions,
      organizations,
      workspaces,
      orgMembers,
      orgInvitations,
      workspaceMembers,
      roles,
      subscriptions,
      quotes,
      orders,
      payments,
      actionInbox,
      systemMessages,
      supportTickets,
      opsIncidents,
      activeOrganizationId,
      activeWorkspaceId,
      activeWorkspace,
      strictActiveWorkspace,
      activeOwnerSubscription,
      scopeEpoch,
      setActiveOrganizationId,
      setActiveWorkspaceId,
      switchEnvironment,
      toggleWorkspaceModule,
      createWorkspace,
      updateWorkspaceDetails,
      createOrganization,
      changeOwnerSubscriptionPlan,
      density,
      setDensity,
      theme,
      toggleTheme,
      sidebarCollapsed,
      savedViews,
      saveTableView,
      deleteTableView,
      isBusy,
      isSwitchingWorkspace,
      runBackendAction,
      toasts,
      pushToast,
      dismissToast,
    ]
  );

  return <TadbirContext.Provider value={value}>{children}</TadbirContext.Provider>;
};

export function useOptionalTadbir() {
  return useContext(TadbirContext);
}

export function useTadbir() {
  const ctx = useContext(TadbirContext);
  if (!ctx) {
    throw new Error('useTadbir must be used inside TadbirProvider');
  }
  return ctx;
}
