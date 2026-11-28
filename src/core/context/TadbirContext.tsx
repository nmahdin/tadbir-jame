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

  // Authoritative Backend Action Wrapper + Toasts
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
const ACTIVE_WS_STORAGE_KEY = 'tadbir_active_workspace_v1';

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
  return availableWorkspaces[0]?.id ?? 'ws-personal-main';
}

const PLATFORM_STATE_STORAGE_KEY = 'tadbir_platform_state_v1';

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

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0],
    [workspaces, activeWorkspaceId]
  );

  const activeOwnerSubscription = useMemo(
    () =>
      subscriptions.find(
        (s) =>
          s.ownerType === activeWorkspace.ownerType && s.ownerId === activeWorkspace.ownerId
      ),
    [subscriptions, activeWorkspace]
  );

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
    [organizations, workspaces, pushToast]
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
      const targetPlan = DEV_FIXTURE_PLANS.find(
        (p) => p.code === params.planCode && p.targetOwner === params.ownerType
      );
      if (!targetPlan) {
        return { ok: false, message: 'طرح انتخاب‌شده برای این نوع مالکیت معتبر نیست.' };
      }

      const nextSubBase: SubscriptionRecord = {
        id: `sub-${params.ownerId}`,
        ownerType: params.ownerType,
        ownerId: params.ownerId,
        ownerName:
          params.ownerType === 'personal'
            ? `حساب شخصی (${DEV_FIXTURE_USER.fullName})`
            : organizations.find((o) => o.id === params.ownerId)?.name ?? 'سازمان',
        planCode: targetPlan.code,
        planName: targetPlan.name,
        planTier: targetPlan.tier,
        period: targetPlan.tier === 'free' ? 'none' : 'quarterly',
        status: targetPlan.tier === 'free' ? 'free' : 'active',
        startsAtJalali: '۱۴۰۴/۰۹/۰۵',
        endsAtJalali: targetPlan.tier === 'free' ? null : '۱۴۰۴/۱۲/۰۵',
        graceEndsAtJalali: null,
        graceDaysRemaining: null,
        manualRenewalEligible: targetPlan.tier !== 'free',
        earlyRenewalAvailable: targetPlan.tier !== 'free',
        scheduledDowngradePlanName: null,
        scheduledDowngradeEffectiveJalali: null,
        isOverQuota: false,
        overQuotaMetrics: [],
      };

      const usageAfterChange = computeOwnerUsageSummary({
        ownerType: params.ownerType,
        ownerId: params.ownerId,
        workspaces,
        orgMembers,
        subscription: nextSubBase,
        plans: DEV_FIXTURE_PLANS,
      });

      const finalSub: SubscriptionRecord = {
        ...nextSubBase,
        isOverQuota: usageAfterChange.isAnyOverQuota,
        overQuotaMetrics: usageAfterChange.metrics
          .filter((m) => evaluateQuotaMetric(m).isOverQuota)
          .map((m) => m.label),
      };

      setSubscriptions((prev) => {
        const exists = prev.some(
          (s) => s.ownerType === params.ownerType && s.ownerId === params.ownerId
        );
        if (!exists) return [...prev, finalSub];
        return prev.map((s) =>
          s.ownerType === params.ownerType && s.ownerId === params.ownerId
            ? { ...s, ...finalSub, id: s.id }
            : s
        );
      });

      if (params.ownerType === 'organization') {
        setOrganizations((prev) =>
          prev.map((o) =>
            o.id === params.ownerId
              ? {
                  ...o,
                  subscriptionPlanName: targetPlan.name,
                  subscriptionStatus: finalSub.status,
                }
              : o
          )
        );
      }

      // Propagate new plan entitlements & over-quota status to all workspaces owned by this owner
      setWorkspaces((prev) =>
        prev.map((w) => {
          if (w.ownerType !== params.ownerType || w.ownerId !== params.ownerId) return w;
          const entitled = [...targetPlan.entitledModuleKeys];
          const keptActive = w.activatedModuleKeys.filter((k) => entitled.includes(k));
          const allPermissions = Array.from(
            new Set([
              ...w.myWorkspacePermissions,
              ...REGISTERED_MODULES_CATALOG.filter((m) => entitled.includes(m.key)).map(
                (m) => m.requiredPermission
              ),
            ])
          );
          return {
            ...w,
            entitledModuleKeys: entitled,
            activatedModuleKeys: keptActive,
            myWorkspacePermissions: allPermissions,
            status: usageAfterChange.isAnyOverQuota ? 'read_only_over_quota' : 'active',
          };
        })
      );

      setScopeEpoch((e) => e + 1);

      const message = usageAfterChange.isAnyOverQuota
        ? `طرح به «${targetPlan.name}» تغییر کرد. مصرف فعلی بیش از سقف طرح جدید است (داده‌ها محفوظ، ایجاد مورد جدید محدود).`
        : `طرح اشتراک به «${targetPlan.name}» بروزرسانی شد (${toPersianDigits(
            targetPlan.limits.workspaces
          )} فضا، ${toPersianDigits(targetPlan.entitledModuleKeys.length)} ماژول مجاز).`;

      pushToast({
        tone: usageAfterChange.isAnyOverQuota ? 'warning' : 'success',
        title: `طرح فعال: ${targetPlan.name}`,
        description: message,
      });

      return { ok: true, message };
    },
    [organizations, workspaces, orgMembers, pushToast]
  );

  const saveTableView = useCallback(
    (view: Omit<SavedTableView, 'id'>) => {
      const created: SavedTableView = {
        ...view,
        id: `view-${Date.now()}`,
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
        description: `نمای «${view.name}» در تنظیمات نمایش مرورگر ذخیره شد.`,
      });
    },
    [pushToast]
  );

  const deleteTableView = useCallback((viewId: string) => {
    setSavedViews((prev) => {
      const next = prev.filter((v) => v.id !== viewId);
      try {
        localStorage.setItem(SAVED_VIEWS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const runBackendAction = useCallback(
    async <T = unknown,>(params: {
      method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
      endpoint: string;
      body?: Record<string, unknown>;
      operationLabelFa: string;
    }): Promise<ApiActionResult<T>> => {
      const result = await executeBackendOperation<T>(params);
      if (result.ok) {
        pushToast({
          tone: 'success',
          title: 'تأیید شد',
          description: result.message,
        });
      } else {
        pushToast({
          tone: result.code === 'BACKEND_UNAVAILABLE' ? 'warning' : 'danger',
          title:
            result.code === 'BACKEND_UNAVAILABLE'
              ? 'اتصال بک‌اند در دسترس نیست'
              : 'عملیات انجام نشد',
          description: result.message,
        });
      }
      return result;
    },
    [pushToast]
  );

  const value = useMemo<TadbirContextValue>(
    () => ({
      isBackendConnected,
      apiDependencies: API_DEPENDENCY_REGISTRY,
      user: DEV_FIXTURE_USER,
      sessions: DEV_FIXTURE_SESSIONS,
      organizations,
      workspaces,
      orgMembers,
      orgInvitations: DEV_FIXTURE_INVITATIONS,
      workspaceMembers,
      roles: DEV_FIXTURE_ROLES,
      registeredModules: REGISTERED_MODULES_CATALOG,
      plans: DEV_FIXTURE_PLANS,
      subscriptions,
      quotes: DEV_FIXTURE_QUOTES,
      orders: DEV_FIXTURE_ORDERS,
      payments: DEV_FIXTURE_PAYMENTS,
      documents: DEV_FIXTURE_DOCUMENTS,
      actionInbox: DEV_FIXTURE_ACTION_INBOX,
      systemMessages: DEV_FIXTURE_SYSTEM_MESSAGES,
      supportTickets: DEV_FIXTURE_SUPPORT_TICKETS,
      platformUsers: DEV_FIXTURE_PLATFORM_USERS,
      taxRules: DEV_FIXTURE_TAX_RULES,
      promotions: DEV_FIXTURE_PROMOTIONS,
      reconciliationFindings: DEV_FIXTURE_RECONCILIATION,
      securityEvents: DEV_FIXTURE_SECURITY_EVENTS,
      opsHealth: DEV_FIXTURE_OPS_HEALTH,
      opsIncidents: DEV_FIXTURE_OPS_INCIDENTS,
      opsMaintenance: DEV_FIXTURE_OPS_MAINTENANCE,
      opsBackups: DEV_FIXTURE_OPS_BACKUPS,
      activeOrganizationId,
      activeWorkspaceId,
      activeWorkspace,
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
      runBackendAction,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      isBackendConnected,
      organizations,
      workspaces,
      orgMembers,
      workspaceMembers,
      subscriptions,
      activeOrganizationId,
      activeWorkspaceId,
      activeWorkspace,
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
      runBackendAction,
      toasts,
      pushToast,
      dismissToast,
    ]
  );

  return <TadbirContext.Provider value={value}>{children}</TadbirContext.Provider>;
};

export function useTadbir() {
  const ctx = useContext(TadbirContext);
  if (!ctx) {
    throw new Error('useTadbir must be used inside TadbirProvider');
  }
  return ctx;
}
