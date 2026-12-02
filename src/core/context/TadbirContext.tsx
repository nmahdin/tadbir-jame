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
  PlatformCmsItem,
  PlatformModuleGovernanceRecord,
  PlatformModulesGlobalConfig,
  PlatformModuleStatus,
  PlatformPagesGlobalConfig,
  PlatformSettings,
  PlatformSystemPage,
  PlatformUserRecord,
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
  DEV_FIXTURE_PLATFORM_CMS_ITEMS,
  DEV_FIXTURE_PLATFORM_PAGES_CONFIG,
  DEV_FIXTURE_PLATFORM_SETTINGS,
  DEV_FIXTURE_PLATFORM_SYSTEM_PAGES,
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
import {
  buildDefaultPlatformModuleConfigs,
  DEFAULT_PLATFORM_MODULES_GLOBAL_CONFIG,
  validatePlatformModuleConfigPatch,
} from '../../modules/platform/platformModulesModel';
import {
  resolveTemplateEntitledModules,
  resolveWorkspaceTemplateById,
  type WorkspaceModuleProfile,
  type WorkspaceTemplateDefinition,
} from '../templates/workspaceTemplates';
import {
  buildDefaultIntegratedPrograms,
  buildDefaultProgramModules,
  createFinanceEntryFromProcurement,
  type IntegratedProgram,
  type ProgramModuleSetting,
} from '../../modules/programs/programHubModel';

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
  platformUsers: PlatformUserRecord[];
  taxRules: TaxRule[];
  promotions: PromotionCode[];
  reconciliationFindings: ReconciliationFinding[];
  securityEvents: SecurityEventItem[];
  opsHealth: OpsHealthService[];
  opsIncidents: OpsIncident[];
  opsMaintenance: OpsMaintenanceWindow[];
  opsBackups: OpsBackupRecord[];
  platformSettings: PlatformSettings;
  platformSystemPages: PlatformSystemPage[];
  platformCmsItems: PlatformCmsItem[];
  platformPagesConfig: PlatformPagesGlobalConfig;
  platformModuleConfigs: PlatformModuleGovernanceRecord[];
  platformModulesGlobalConfig: PlatformModulesGlobalConfig;
  workspaceModuleProfiles: Record<string, Record<string, WorkspaceModuleProfile>>;
  integratedPrograms: IntegratedProgram[];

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
  applyWorkspaceTemplate: (
    workspaceId: string,
    templateId: WorkspaceTemplateDefinition['id']
  ) => InteractiveMutationResult;
  updateWorkspaceModuleProfile: (
    workspaceId: string,
    moduleKey: string,
    profile: WorkspaceModuleProfile
  ) => InteractiveMutationResult;
  createWorkspace: (params: {
    name: string;
    description: string;
    ownerType: BillingOwnerType;
    ownerId: string;
    initialModuleKeys?: string[];
    templateId?: WorkspaceTemplateDefinition['id'];
  }) => InteractiveMutationResult;
  createIntegratedProgram: (params: {
    title: string;
    subtitle: string;
    category: string;
    startDateJalali: string;
    endDateJalali: string;
    location: string;
    budgetToman: number;
    enabledSections?: ProgramModuleSetting['sectionKey'][];
  }) => InteractiveMutationResult;
  updateIntegratedProgram: (
    programId: string,
    updater: (prev: IntegratedProgram) => IntegratedProgram,
    toastTitle?: string
  ) => InteractiveMutationResult;
  syncProcurementToProgramFinance: (
    programId: string,
    procurementId: string
  ) => InteractiveMutationResult;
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

  // Platform Management Live Operations
  createPlatformUser: (params: {
    fullName: string;
    email: string;
    phone?: string;
    jobTitle?: string;
    roleLabel?: string;
    personalPlan: string;
    mfaEnabled: boolean;
  }) => InteractiveMutationResult;
  updatePlatformUser: (
    userId: string,
    patch: Partial<Omit<PlatformUserRecord, 'id'>>
  ) => InteractiveMutationResult;
  togglePlatformUserStatus: (userId: string) => InteractiveMutationResult;
  togglePlatformUserMfa: (userId: string) => InteractiveMutationResult;
  revokePlatformUserSessions: (userId: string) => InteractiveMutationResult;
  updatePlatformOrganization: (
    orgId: string,
    patch: { name: string; slug: string; description: string; subscriptionPlanCode?: string }
  ) => InteractiveMutationResult;
  togglePlatformOrganizationStatus: (orgId: string) => InteractiveMutationResult;
  createPlatformPlan: (params: {
    name: string;
    code: string;
    targetOwner: 'personal' | 'organization';
    summary: string;
    tier?: PlanCatalogItem['tier'];
    limits: PlanCatalogItem['limits'];
    entitledModuleKeys?: string[];
    monthlyPriceToman: number;
    quarterlyPriceToman: number;
    annualPriceToman: number;
  }) => InteractiveMutationResult;
  updatePlatformPlan: (
    planId: string,
    patch: {
      name: string;
      summary: string;
      tier?: PlanCatalogItem['tier'];
      limits: PlanCatalogItem['limits'];
      entitledModuleKeys?: string[];
      monthlyPriceToman: number;
      quarterlyPriceToman: number;
      annualPriceToman: number;
    }
  ) => InteractiveMutationResult;
  publishPlatformPlan: (planId: string) => InteractiveMutationResult;
  clonePlatformPlanDraft: (planId: string) => InteractiveMutationResult;
  deletePlatformPlanDraft: (planId: string) => InteractiveMutationResult;
  createTaxRule: (params: {
    code: string;
    title: string;
    ratePercent: number;
    effectiveFromJalali: string;
    isActive: boolean;
  }) => InteractiveMutationResult;
  updateTaxRule: (id: string, patch: Partial<Omit<TaxRule, 'id'>>) => InteractiveMutationResult;
  deleteTaxRule: (id: string) => InteractiveMutationResult;
  createPromotionCode: (params: {
    code: string;
    title: string;
    discountType: 'percent' | 'fixed_toman';
    discountValue: number;
    applicableOwner: 'all' | BillingOwnerType;
    maxRedemptions: number;
    expiresAtJalali: string;
    isActive: boolean;
  }) => InteractiveMutationResult;
  updatePromotionCode: (
    id: string,
    patch: Partial<Omit<PromotionCode, 'id'>>
  ) => InteractiveMutationResult;
  deletePromotionCode: (id: string) => InteractiveMutationResult;
  resolveReconciliationFinding: (findingId: string) => InteractiveMutationResult;
  createSystemMessage: (params: {
    title: string;
    body: string;
    severity: 'info' | 'warning' | 'critical';
    recipientScope: SystemMessage['recipientScope'];
    requiresAcknowledgment: boolean;
  }) => InteractiveMutationResult;
  updateSystemMessage: (
    msgId: string,
    patch: Partial<Pick<SystemMessage, 'title' | 'body' | 'severity' | 'recipientScope' | 'requiresAcknowledgment'>>
  ) => InteractiveMutationResult;
  publishSystemMessage: (msgId: string) => InteractiveMutationResult;
  deleteSystemMessage: (msgId: string) => InteractiveMutationResult;
  claimSupportTicket: (ticketId: string) => InteractiveMutationResult;
  reassignSupportTicket: (
    ticketId: string,
    agentId: string,
    agentName: string
  ) => InteractiveMutationResult;
  replySupportTicket: (
    ticketId: string,
    body: string,
    isStaffOnlyNote: boolean
  ) => InteractiveMutationResult;
  updateSupportTicketStatus: (
    ticketId: string,
    status: SupportTicket['status']
  ) => InteractiveMutationResult;
  updateSupportTicketPriority: (
    ticketId: string,
    priority: SupportTicket['priority']
  ) => InteractiveMutationResult;
  updateSupportTicketCategory: (
    ticketId: string,
    category: SupportTicket['category']
  ) => InteractiveMutationResult;
  revokeSessionById: (sessionId: string) => InteractiveMutationResult;
  runStepUpChallenge: () => InteractiveMutationResult;
  createOpsIncident: (params: {
    title: string;
    severity: OpsIncident['severity'];
  }) => InteractiveMutationResult;
  resolveOpsIncident: (incidentId: string) => InteractiveMutationResult;
  createOpsMaintenance: (params: {
    title: string;
    scheduledWindowJalali: string;
    impact: string;
  }) => InteractiveMutationResult;
  completeOpsMaintenance: (maintenanceId: string) => InteractiveMutationResult;
  createOpsBackup: () => InteractiveMutationResult;
  verifyOpsBackup: (backupId: string) => InteractiveMutationResult;
  runBackupRestorePreflight: (backupId: string) => InteractiveMutationResult;
  updatePlatformSettings: (next: PlatformSettings) => InteractiveMutationResult;
  createPlatformSystemPage: (
    input: Omit<PlatformSystemPage, 'id' | 'updatedAtJalali' | 'updatedBy'>
  ) => InteractiveMutationResult;
  updatePlatformSystemPage: (
    pageId: string,
    patch: Partial<Omit<PlatformSystemPage, 'id'>>
  ) => InteractiveMutationResult;
  togglePlatformSystemPageStatus: (pageId: string) => InteractiveMutationResult;
  deletePlatformSystemPage: (pageId: string) => InteractiveMutationResult;
  createPlatformCmsItem: (
    input: Omit<PlatformCmsItem, 'id' | 'updatedAtJalali' | 'viewsCount'>
  ) => InteractiveMutationResult;
  updatePlatformCmsItem: (
    itemId: string,
    patch: Partial<Omit<PlatformCmsItem, 'id'>>
  ) => InteractiveMutationResult;
  togglePlatformCmsItemStatus: (itemId: string) => InteractiveMutationResult;
  deletePlatformCmsItem: (itemId: string) => InteractiveMutationResult;
  updatePlatformPagesConfig: (next: PlatformPagesGlobalConfig) => InteractiveMutationResult;
  togglePlatformModuleStatus: (
    moduleKey: string,
    targetStatus?: PlatformModuleStatus
  ) => InteractiveMutationResult;
  updatePlatformModuleConfig: (
    moduleKey: string,
    patch: Partial<Omit<PlatformModuleGovernanceRecord, 'moduleKey'>>
  ) => InteractiveMutationResult;
  updatePlatformModulesGlobalConfig: (
    next: PlatformModulesGlobalConfig
  ) => InteractiveMutationResult;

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
  const [plans, setPlans] = useState<PlanCatalogItem[]>(() => [...DEV_FIXTURE_PLANS]);
  const [platformUsers, setPlatformUsers] = useState<PlatformUserRecord[]>(() => [
    ...DEV_FIXTURE_PLATFORM_USERS,
  ]);
  const [taxRules, setTaxRules] = useState<TaxRule[]>(() => [...DEV_FIXTURE_TAX_RULES]);
  const [promotions, setPromotions] = useState<PromotionCode[]>(() => [...DEV_FIXTURE_PROMOTIONS]);
  const [reconciliationFindings, setReconciliationFindings] = useState<ReconciliationFinding[]>(
    () => [...DEV_FIXTURE_RECONCILIATION]
  );
  const [securityEvents, setSecurityEvents] = useState<SecurityEventItem[]>(() => [
    ...DEV_FIXTURE_SECURITY_EVENTS,
  ]);
  const [opsHealth] = useState<OpsHealthService[]>(() => [...DEV_FIXTURE_OPS_HEALTH]);
  const [opsIncidents, setOpsIncidents] = useState<OpsIncident[]>(() => [
    ...DEV_FIXTURE_OPS_INCIDENTS,
  ]);
  const [opsMaintenance, setOpsMaintenance] = useState<OpsMaintenanceWindow[]>(() => [
    ...DEV_FIXTURE_OPS_MAINTENANCE,
  ]);
  const [opsBackups, setOpsBackups] = useState<OpsBackupRecord[]>(() => [
    ...DEV_FIXTURE_OPS_BACKUPS,
  ]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(() => {
    try {
      const raw = localStorage.getItem('oceanhub_platform_settings_v1');
      if (raw) {
        return { ...DEV_FIXTURE_PLATFORM_SETTINGS, ...(JSON.parse(raw) as Partial<PlatformSettings>) };
      }
    } catch {
      // ignore storage errors
    }
    return { ...DEV_FIXTURE_PLATFORM_SETTINGS };
  });
  const [platformSystemPages, setPlatformSystemPages] = useState<PlatformSystemPage[]>(() => {
    try {
      const raw = localStorage.getItem('oceanhub_platform_sys_pages_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as PlatformSystemPage[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [...DEV_FIXTURE_PLATFORM_SYSTEM_PAGES];
  });
  const [platformCmsItems, setPlatformCmsItems] = useState<PlatformCmsItem[]>(() => {
    try {
      const raw = localStorage.getItem('oceanhub_platform_cms_items_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as PlatformCmsItem[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [...DEV_FIXTURE_PLATFORM_CMS_ITEMS];
  });
  const [platformPagesConfig, setPlatformPagesConfig] = useState<PlatformPagesGlobalConfig>(() => {
    try {
      const raw = localStorage.getItem('oceanhub_platform_pages_cfg_v1');
      if (raw) {
        return {
          ...DEV_FIXTURE_PLATFORM_PAGES_CONFIG,
          ...(JSON.parse(raw) as Partial<PlatformPagesGlobalConfig>),
        };
      }
    } catch {
      // ignore storage errors
    }
    return { ...DEV_FIXTURE_PLATFORM_PAGES_CONFIG };
  });
  const [platformModuleConfigs, setPlatformModuleConfigs] = useState<
    PlatformModuleGovernanceRecord[]
  >(() => {
    const defaults = buildDefaultPlatformModuleConfigs(
      REGISTERED_MODULES_CATALOG,
      DEV_FIXTURE_WORKSPACES
    );
    try {
      const raw = localStorage.getItem('oceanhub_platform_module_configs_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as PlatformModuleGovernanceRecord[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const map = new Map(parsed.map((item) => [item.moduleKey, item]));
          return defaults.map((def) => ({ ...def, ...(map.get(def.moduleKey) ?? {}) }));
        }
      }
    } catch {
      // ignore storage errors
    }
    return defaults;
  });
  const [platformModulesGlobalConfig, setPlatformModulesGlobalConfig] =
    useState<PlatformModulesGlobalConfig>(() => {
      try {
        const raw = localStorage.getItem('oceanhub_platform_modules_global_cfg_v1');
        if (raw) {
          return {
            ...DEFAULT_PLATFORM_MODULES_GLOBAL_CONFIG,
            ...(JSON.parse(raw) as Partial<PlatformModulesGlobalConfig>),
          };
        }
      } catch {
        // ignore storage errors
      }
      return { ...DEFAULT_PLATFORM_MODULES_GLOBAL_CONFIG };
    });
  const [workspaceModuleProfiles, setWorkspaceModuleProfiles] = useState<
    Record<string, Record<string, WorkspaceModuleProfile>>
  >(() => {
    try {
      const raw = localStorage.getItem('oceanhub_ws_module_profiles_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, Record<string, WorkspaceModuleProfile>>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });
  const [integratedPrograms, setIntegratedPrograms] = useState<IntegratedProgram[]>(() => {
    try {
      const raw = localStorage.getItem('oceanhub_integrated_programs_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as IntegratedProgram[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return buildDefaultIntegratedPrograms(DEV_FIXTURE_WORKSPACES[0]?.id ?? 'ws-ava-sales');
  });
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
      templateId?: WorkspaceTemplateDefinition['id'];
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
      const resolvedTemplate = params.templateId
        ? resolveTemplateEntitledModules(params.templateId, entitled)
        : null;
      const requestedInitial =
        params.initialModuleKeys && params.initialModuleKeys.length > 0
          ? params.initialModuleKeys.filter((k) => entitled.includes(k))
          : resolvedTemplate
            ? resolvedTemplate.activatedKeys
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
      if (resolvedTemplate) {
        setWorkspaceModuleProfiles((prev) => {
          const next = { ...prev, [id]: resolvedTemplate.profiles };
          try {
            localStorage.setItem('oceanhub_ws_module_profiles_v1', JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
          return next;
        });
      }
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

  // ==================== Platform Management Live Operations ====================

  const createPlatformUser = useCallback(
    (params: {
      fullName: string;
      email: string;
      phone?: string;
      jobTitle?: string;
      roleLabel?: string;
      personalPlan: string;
      mfaEnabled: boolean;
    }): InteractiveMutationResult => {
      const email = params.email.trim().toLowerCase();
      if (platformUsers.some((u) => u.email.toLowerCase() === email)) {
        const msg = 'کاربری با این نشانی ایمیل از قبل ثبت شده است.';
        pushToast({ tone: 'warning', title: 'ایمیل تکراری', description: msg });
        return { ok: false, message: msg };
      }
      const createdId = `usr-${Date.now().toString(36)}`;
      const created: PlatformUserRecord = {
        id: createdId,
        fullName: params.fullName.trim(),
        email,
        phone: params.phone?.trim() || '—',
        jobTitle: params.jobTitle?.trim() || 'کاربر سامانه',
        roleLabel: params.roleLabel?.trim() || 'کاربر عادی',
        status: 'active',
        mfaEnabled: params.mfaEnabled,
        organizationsCount: 0,
        personalPlan: params.personalPlan,
        lastLoginJalali: 'هنوز وارد نشده',
        createdAtJalali: '۱۴۰۴/۰۹/۰۵',
      };
      setPlatformUsers((prev) => [created, ...prev]);
      const msg = `حساب کاربری «${created.fullName}» با موفقیت ایجاد شد.`;
      pushToast({ tone: 'success', title: 'کاربر جدید ثبت شد', description: msg });
      return { ok: true, message: msg, createdId };
    },
    [platformUsers, pushToast]
  );

  const updatePlatformUser = useCallback(
    (userId: string, patch: Partial<Omit<PlatformUserRecord, 'id'>>): InteractiveMutationResult => {
      setPlatformUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...patch } : u)));
      const msg = 'اطلاعات حساب کاربری با موفقیت به‌روزرسانی شد.';
      pushToast({ tone: 'success', title: 'تغییرات ذخیره شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const togglePlatformUserStatus = useCallback(
    (userId: string): InteractiveMutationResult => {
      const target = platformUsers.find((u) => u.id === userId);
      if (!target) return { ok: false, message: 'کاربر یافت نشد.' };
      const nextStatus: PlatformUserRecord['status'] =
        target.status === 'active' ? 'suspended' : 'active';
      setPlatformUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u))
      );
      setSecurityEvents((prev) => [
        {
          id: `sec-${Date.now().toString(36)}`,
          eventType: 'mfa_policy_check',
          actorEmail: DEV_FIXTURE_USER.email,
          scope: `${nextStatus === 'suspended' ? 'تعلیق' : 'رفع تعلیق'} حساب ${target.email}`,
          ipAddress: '185.120.44.12',
          createdAtJalali: 'هم‌اکنون',
          outcome: 'allowed',
        },
        ...prev,
      ]);
      const msg =
        nextStatus === 'suspended'
          ? `حساب کاربری «${target.fullName}» تعلیق شد.`
          : `حساب کاربری «${target.fullName}» مجدداً فعال شد.`;
      pushToast({ tone: nextStatus === 'suspended' ? 'warning' : 'success', title: 'وضعیت حساب تغییر کرد', description: msg });
      return { ok: true, message: msg };
    },
    [platformUsers, pushToast]
  );

  const togglePlatformUserMfa = useCallback(
    (userId: string): InteractiveMutationResult => {
      const target = platformUsers.find((u) => u.id === userId);
      if (!target) return { ok: false, message: 'کاربر یافت نشد.' };
      const next = !target.mfaEnabled;
      setPlatformUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, mfaEnabled: next } : u))
      );
      const msg = next
        ? `تأیید دومرحله‌ای برای «${target.fullName}» فعال شد.`
        : `تأیید دومرحله‌ای برای «${target.fullName}» غیرفعال شد.`;
      pushToast({ tone: 'success', title: 'تنظیم امنیتی به‌روز شد', description: msg });
      return { ok: true, message: msg };
    },
    [platformUsers, pushToast]
  );

  const revokePlatformUserSessions = useCallback(
    (userId: string): InteractiveMutationResult => {
      const target = platformUsers.find((u) => u.id === userId);
      if (!target) return { ok: false, message: 'کاربر یافت نشد.' };
      setSecurityEvents((prev) => [
        {
          id: `sec-${Date.now().toString(36)}`,
          eventType: 'session_revoked',
          actorEmail: target.email,
          scope: 'لغو سراسری نشست‌ها توسط مدیر پلتفرم',
          ipAddress: '185.120.44.12',
          createdAtJalali: 'هم‌اکنون',
          outcome: 'allowed',
        },
        ...prev,
      ]);
      const msg = `تمامی نشست‌های فعال «${target.fullName}» با موفقیت خاتمه یافت.`;
      pushToast({ tone: 'success', title: 'نشست‌ها خاتمه یافت', description: msg });
      return { ok: true, message: msg };
    },
    [platformUsers, pushToast]
  );

  const updatePlatformOrganization = useCallback(
    (
      orgId: string,
      patch: { name: string; slug: string; description: string; subscriptionPlanCode?: string }
    ): InteractiveMutationResult => {
      const matchedPlan = patch.subscriptionPlanCode
        ? plans.find((p) => p.code === patch.subscriptionPlanCode)
        : undefined;
      setOrganizations((prev) =>
        prev.map((org) =>
          org.id === orgId
            ? {
                ...org,
                name: patch.name.trim(),
                slug: patch.slug.trim().toLowerCase(),
                description: patch.description.trim(),
                subscriptionPlanName: matchedPlan?.name ?? org.subscriptionPlanName,
              }
            : org
        )
      );
      if (matchedPlan) {
        setSubscriptions((prev) =>
          prev.map((sub) =>
            sub.ownerType === 'organization' && sub.ownerId === orgId
              ? {
                  ...sub,
                  ownerName: patch.name.trim(),
                  planCode: matchedPlan.code,
                  planName: matchedPlan.name,
                  limits: { ...matchedPlan.limits },
                }
              : sub
          )
        );
      }
      const msg = `اطلاعات سازمان «${patch.name.trim()}» با موفقیت ذخیره شد.`;
      pushToast({ tone: 'success', title: 'سازمان به‌روزرسانی شد', description: msg });
      return { ok: true, message: msg };
    },
    [plans, pushToast]
  );

  const togglePlatformOrganizationStatus = useCallback(
    (orgId: string): InteractiveMutationResult => {
      const target = organizations.find((o) => o.id === orgId);
      if (!target) return { ok: false, message: 'سازمان یافت نشد.' };
      const nextStatus: Organization['status'] =
        target.status === 'active' ? 'suspended' : 'active';
      setOrganizations((prev) =>
        prev.map((o) => (o.id === orgId ? { ...o, status: nextStatus } : o))
      );
      const msg =
        nextStatus === 'suspended'
          ? `سازمان «${target.name}» به حالت تعلیق درآمد.`
          : `سازمان «${target.name}» مجدداً فعال شد.`;
      pushToast({
        tone: nextStatus === 'suspended' ? 'warning' : 'success',
        title: 'وضعیت سازمان تغییر کرد',
        description: msg,
      });
      return { ok: true, message: msg };
    },
    [organizations, pushToast]
  );

  const createPlatformPlan = useCallback(
    (params: {
      name: string;
      code: string;
      targetOwner: 'personal' | 'organization';
      summary: string;
      tier?: PlanCatalogItem['tier'];
      limits: PlanCatalogItem['limits'];
      entitledModuleKeys?: string[];
      monthlyPriceToman: number;
      quarterlyPriceToman: number;
      annualPriceToman: number;
    }): InteractiveMutationResult => {
      const cleanCode = params.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
      const createdId = `plan-${Date.now().toString(36)}`;
      const created: PlanCatalogItem = {
        id: createdId,
        code: cleanCode || `PLAN_${Date.now().toString(36).toUpperCase()}`,
        name: params.name.trim(),
        targetOwner: params.targetOwner,
        tier: params.tier ?? (params.monthlyPriceToman === 0 ? 'free' : 'growth'),
        versionNumber: 1,
        versionStatus: 'draft',
        summary: params.summary.trim() || 'نسخه پیش‌نویس طرح اشتراک',
        limits: { ...params.limits },
        entitledModuleKeys:
          params.entitledModuleKeys && params.entitledModuleKeys.length > 0
            ? [...params.entitledModuleKeys]
            : params.targetOwner === 'organization'
              ? ['sales', 'catalog', 'inventory', 'parties', 'projects', 'tasks', 'crm', 'finance']
              : ['projects', 'tasks', 'calendar', 'notes', 'goals', 'habits'],
        prices: [
          { period: 'monthly', periodLabel: 'ماهانه', durationMonths: 1, priceToman: params.monthlyPriceToman, published: false },
          { period: 'quarterly', periodLabel: 'فصلی (۳ ماهه)', durationMonths: 3, priceToman: params.quarterlyPriceToman, published: false },
          { period: 'annual', periodLabel: 'سالانه', durationMonths: 12, priceToman: params.annualPriceToman, published: false },
        ],
        availableForPurchase: false,
      };
      setPlans((prev) => [created, ...prev]);
      const msg = `پیش‌نویس طرح «${created.name}» ایجاد شد.`;
      pushToast({ tone: 'success', title: 'پیش‌نویس طرح ثبت شد', description: msg });
      return { ok: true, message: msg, createdId };
    },
    [pushToast]
  );

  const updatePlatformPlan = useCallback(
    (
      planId: string,
      patch: {
        name: string;
        summary: string;
        tier?: PlanCatalogItem['tier'];
        limits: PlanCatalogItem['limits'];
        entitledModuleKeys?: string[];
        monthlyPriceToman: number;
        quarterlyPriceToman: number;
        annualPriceToman: number;
      }
    ): InteractiveMutationResult => {
      const target = plans.find((p) => p.id === planId);
      if (!target) return { ok: false, message: 'طرح یافت نشد.' };
      if (target.versionStatus === 'published') {
        const msg = 'نسخه منتشرشده قابل ویرایش مستقیم نیست؛ ابتدا یک پیش‌نویس نسخه جدید بسازید.';
        pushToast({ tone: 'warning', title: 'نسخه قفل است', description: msg });
        return { ok: false, message: msg };
      }
      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId
            ? {
                ...p,
                name: patch.name.trim(),
                summary: patch.summary.trim(),
                tier: patch.tier ?? p.tier,
                limits: { ...patch.limits },
                entitledModuleKeys: patch.entitledModuleKeys
                  ? [...patch.entitledModuleKeys]
                  : p.entitledModuleKeys,
                prices: [
                  { period: 'monthly', periodLabel: 'ماهانه', durationMonths: 1, priceToman: patch.monthlyPriceToman, published: false },
                  { period: 'quarterly', periodLabel: 'فصلی (۳ ماهه)', durationMonths: 3, priceToman: patch.quarterlyPriceToman, published: false },
                  { period: 'annual', periodLabel: 'سالانه', durationMonths: 12, priceToman: patch.annualPriceToman, published: false },
                ],
              }
            : p
        )
      );
      const msg = `تغییرات پیش‌نویس طرح «${patch.name.trim()}» ذخیره شد.`;
      pushToast({ tone: 'success', title: 'طرح به‌روزرسانی شد', description: msg });
      return { ok: true, message: msg };
    },
    [plans, pushToast]
  );

  const publishPlatformPlan = useCallback(
    (planId: string): InteractiveMutationResult => {
      const target = plans.find((p) => p.id === planId);
      if (!target) return { ok: false, message: 'طرح یافت نشد.' };
      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId
            ? {
                ...p,
                versionStatus: 'published',
                availableForPurchase: p.prices.some((pr) => pr.priceToman > 0),
                prices: p.prices.map((pr) => ({ ...pr, published: true })),
              }
            : p
        )
      );
      const msg = `نسخه ${toPersianDigits(target.versionNumber)} طرح «${target.name}» منتشر شد.`;
      pushToast({ tone: 'success', title: 'طرح منتشر شد', description: msg });
      return { ok: true, message: msg };
    },
    [plans, pushToast]
  );

  const clonePlatformPlanDraft = useCallback(
    (planId: string): InteractiveMutationResult => {
      const source = plans.find((p) => p.id === planId);
      if (!source) return { ok: false, message: 'طرح مرجع یافت نشد.' };
      const createdId = `plan-${Date.now().toString(36)}`;
      const maxVer = plans
        .filter((p) => p.code === source.code)
        .reduce((acc, cur) => Math.max(acc, cur.versionNumber), source.versionNumber);
      const cloned: PlanCatalogItem = {
        ...source,
        id: createdId,
        versionNumber: maxVer + 1,
        versionStatus: 'draft',
        availableForPurchase: false,
        prices: source.prices.map((pr) => ({ ...pr, published: false })),
      };
      setPlans((prev) => [cloned, ...prev]);
      const msg = `پیش‌نویس نسخه ${toPersianDigits(cloned.versionNumber)} از طرح «${source.name}» ایجاد شد.`;
      pushToast({ tone: 'success', title: 'نسخه پیش‌نویس ساخته شد', description: msg });
      return { ok: true, message: msg, createdId };
    },
    [plans, pushToast]
  );

  const deletePlatformPlanDraft = useCallback(
    (planId: string): InteractiveMutationResult => {
      const target = plans.find((p) => p.id === planId);
      if (!target || target.versionStatus !== 'draft') {
        return { ok: false, message: 'فقط نسخه‌های پیش‌نویس قابل حذف هستند.' };
      }
      setPlans((prev) => prev.filter((p) => p.id !== planId));
      const msg = `پیش‌نویس طرح «${target.name}» حذف شد.`;
      pushToast({ tone: 'info', title: 'پیش‌نویس حذف شد', description: msg });
      return { ok: true, message: msg };
    },
    [plans, pushToast]
  );

  const createTaxRule = useCallback(
    (params: {
      code: string;
      title: string;
      ratePercent: number;
      effectiveFromJalali: string;
      isActive: boolean;
    }): InteractiveMutationResult => {
      const createdId = `tax-${Date.now().toString(36)}`;
      const created: TaxRule = {
        id: createdId,
        code: params.code.trim().toUpperCase(),
        title: params.title.trim(),
        ratePercent: params.ratePercent,
        effectiveFromJalali: params.effectiveFromJalali.trim() || '۱۴۰۴/۰۹/۰۵',
        isActive: params.isActive,
      };
      setTaxRules((prev) => [created, ...prev]);
      const msg = `قانون مالیاتی «${created.title}» ثبت شد.`;
      pushToast({ tone: 'success', title: 'قانون مالیاتی اضافه شد', description: msg });
      return { ok: true, message: msg, createdId };
    },
    [pushToast]
  );

  const updateTaxRule = useCallback(
    (id: string, patch: Partial<Omit<TaxRule, 'id'>>): InteractiveMutationResult => {
      setTaxRules((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
      const msg = 'قانون مالیاتی به‌روزرسانی شد.';
      pushToast({ tone: 'success', title: 'ذخیره شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const deleteTaxRule = useCallback(
    (id: string): InteractiveMutationResult => {
      setTaxRules((prev) => prev.filter((t) => t.id !== id));
      const msg = 'قانون مالیاتی حذف شد.';
      pushToast({ tone: 'info', title: 'حذف شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const createPromotionCode = useCallback(
    (params: {
      code: string;
      title: string;
      discountType: 'percent' | 'fixed_toman';
      discountValue: number;
      applicableOwner: 'all' | BillingOwnerType;
      maxRedemptions: number;
      expiresAtJalali: string;
      isActive: boolean;
    }): InteractiveMutationResult => {
      const createdId = `promo-${Date.now().toString(36)}`;
      const created: PromotionCode = {
        id: createdId,
        code: params.code.trim().toUpperCase(),
        title: params.title.trim(),
        discountType: params.discountType,
        discountValue: params.discountValue,
        applicableOwner: params.applicableOwner,
        maxRedemptions: params.maxRedemptions,
        redeemedCount: 0,
        isActive: params.isActive,
        expiresAtJalali: params.expiresAtJalali.trim() || '۱۴۰۴/۱۲/۲۹',
      };
      setPromotions((prev) => [created, ...prev]);
      const msg = `کد تخفیف «${created.code}» ایجاد شد.`;
      pushToast({ tone: 'success', title: 'کد تخفیف ثبت شد', description: msg });
      return { ok: true, message: msg, createdId };
    },
    [pushToast]
  );

  const updatePromotionCode = useCallback(
    (id: string, patch: Partial<Omit<PromotionCode, 'id'>>): InteractiveMutationResult => {
      setPromotions((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      const msg = 'کد تخفیف به‌روزرسانی شد.';
      pushToast({ tone: 'success', title: 'ذخیره شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const deletePromotionCode = useCallback(
    (id: string): InteractiveMutationResult => {
      setPromotions((prev) => prev.filter((p) => p.id !== id));
      const msg = 'کد تخفیف حذف شد.';
      pushToast({ tone: 'info', title: 'حذف شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const resolveReconciliationFinding = useCallback(
    (findingId: string): InteractiveMutationResult => {
      const target = reconciliationFindings.find((r) => r.id === findingId);
      if (!target) return { ok: false, message: 'مغایرت یافت نشد.' };
      setReconciliationFindings((prev) =>
        prev.map((r) => (r.id === findingId ? { ...r, status: 'resolved' } : r))
      );
      setPayments((prev) =>
        prev.map((p) =>
          p.referenceCode === target.paymentReference
            ? { ...p, status: 'verified_success', backendVerified: true, verifiedAtJalali: 'هم‌اکنون' }
            : p
        )
      );
      setOrders((prev) =>
        prev.map((o) => (o.orderNumber === target.orderNumber ? { ...o, status: 'paid', canCancel: false } : o))
      );
      const msg = `مغایرت ${target.code} تطبیق و رفع شد.`;
      pushToast({ tone: 'success', title: 'تطبیق مالی انجام شد', description: msg });
      return { ok: true, message: msg };
    },
    [reconciliationFindings, pushToast]
  );

  const createSystemMessage = useCallback(
    (params: {
      title: string;
      body: string;
      severity: 'info' | 'warning' | 'critical';
      recipientScope: SystemMessage['recipientScope'];
      requiresAcknowledgment: boolean;
    }): InteractiveMutationResult => {
      const createdId = `msg-${Date.now().toString(36)}`;
      const created: SystemMessage = {
        id: createdId,
        code: `MSG-1404-${Math.floor(10 + Math.random() * 89)}`,
        title: params.title.trim(),
        body: params.body.trim(),
        severity: params.severity,
        recipientScope: params.recipientScope,
        status: 'draft',
        requiresAcknowledgment: params.requiresAcknowledgment,
        publishedAtJalali: null,
        readAtJalali: null,
        acknowledgedAtJalali: null,
        readCount: 0,
        acknowledgedCount: 0,
        targetRecipientCount:
          params.recipientScope === 'all_users' ? platformUsers.length : organizations.length,
      };
      setSystemMessages((prev) => [created, ...prev]);
      const msg = `پیش‌نویس پیام «${created.title}» ذخیره شد.`;
      pushToast({ tone: 'success', title: 'پیش‌نویس ثبت شد', description: msg });
      return { ok: true, message: msg, createdId };
    },
    [platformUsers.length, organizations.length, pushToast]
  );

  const updateSystemMessage = useCallback(
    (
      msgId: string,
      patch: Partial<Pick<SystemMessage, 'title' | 'body' | 'severity' | 'recipientScope' | 'requiresAcknowledgment'>>
    ): InteractiveMutationResult => {
      setSystemMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, ...patch } : m)));
      const msg = 'تغییرات پیام سیستمی ذخیره شد.';
      pushToast({ tone: 'success', title: 'پیام ویرایش شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const publishSystemMessage = useCallback(
    (msgId: string): InteractiveMutationResult => {
      const target = systemMessages.find((m) => m.id === msgId);
      if (!target) return { ok: false, message: 'پیام یافت نشد.' };
      setSystemMessages((prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, status: 'published', publishedAtJalali: '۱۴۰۴/۰۹/۰۵ · هم‌اکنون' } : m
        )
      );
      const msg = `پیام «${target.title}» به‌صورت سراسری منتشر شد.`;
      pushToast({ tone: 'success', title: 'پیام منتشر شد', description: msg });
      return { ok: true, message: msg };
    },
    [systemMessages, pushToast]
  );

  const deleteSystemMessage = useCallback(
    (msgId: string): InteractiveMutationResult => {
      setSystemMessages((prev) => prev.filter((m) => m.id !== msgId));
      const msg = 'پیش‌نویس پیام حذف شد.';
      pushToast({ tone: 'info', title: 'حذف شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const claimSupportTicket = useCallback(
    (ticketId: string): InteractiveMutationResult => {
      setSupportTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                assignedAgentId: DEV_FIXTURE_USER.id,
                assignedAgentName: DEV_FIXTURE_USER.fullName,
                status: t.status === 'open' ? 'in_progress' : t.status,
                updatedAtJalali: 'هم‌اکنون',
              }
            : t
        )
      );
      const msg = 'تیکت با موفقیت به شما تخصیص یافت.';
      pushToast({ tone: 'success', title: 'تیکت پذیرفته شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const reassignSupportTicket = useCallback(
    (ticketId: string, agentId: string, agentName: string): InteractiveMutationResult => {
      setSupportTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                assignedAgentId: agentId,
                assignedAgentName: agentName,
                status: t.status === 'open' ? 'in_progress' : t.status,
                updatedAtJalali: 'هم‌اکنون',
              }
            : t
        )
      );
      const msg = `تیکت به «${agentName}» ارجاع داده شد.`;
      pushToast({ tone: 'success', title: 'ارجاع انجام شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const replySupportTicket = useCallback(
    (ticketId: string, body: string, isStaffOnlyNote: boolean): InteractiveMutationResult => {
      const clean = body.trim();
      if (!clean) return { ok: false, message: 'متن پیام نمی‌تواند خالی باشد.' };
      setSupportTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                updatedAtJalali: 'هم‌اکنون',
                status: !isStaffOnlyNote && t.status === 'open' ? 'waiting_customer' : t.status,
                messages: [
                  ...t.messages,
                  {
                    id: `tmsg-${Date.now().toString(36)}`,
                    authorName: DEV_FIXTURE_USER.fullName,
                    authorRole: 'support_manager',
                    isStaffOnlyNote,
                    body: clean,
                    createdAtJalali: 'هم‌اکنون',
                  },
                ],
              }
            : t
        )
      );
      const msg = isStaffOnlyNote ? 'یادداشت داخلی کارشناسان ثبت شد.' : 'پاسخ رسمی برای کاربر ارسال شد.';
      pushToast({ tone: 'success', title: isStaffOnlyNote ? 'یادداشت ثبت شد' : 'پاسخ ارسال شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const updateSupportTicketStatus = useCallback(
    (ticketId: string, status: SupportTicket['status']): InteractiveMutationResult => {
      setSupportTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, status, updatedAtJalali: 'هم‌اکنون' } : t))
      );
      const msg = 'وضعیت تیکت پشتیبانی به‌روزرسانی شد.';
      pushToast({ tone: 'success', title: 'وضعیت تغییر کرد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const updateSupportTicketPriority = useCallback(
    (ticketId: string, priority: SupportTicket['priority']): InteractiveMutationResult => {
      setSupportTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, priority, updatedAtJalali: 'هم‌اکنون' } : t))
      );
      const msg = 'اولویت تیکت پشتیبانی به‌روزرسانی شد.';
      pushToast({ tone: 'success', title: 'اولویت تغییر کرد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const updateSupportTicketCategory = useCallback(
    (ticketId: string, category: SupportTicket['category']): InteractiveMutationResult => {
      setSupportTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, category, updatedAtJalali: 'هم‌اکنون' } : t))
      );
      const msg = 'دسته‌بندی تیکت پشتیبانی به‌روزرسانی شد.';
      pushToast({ tone: 'success', title: 'دسته‌بندی تغییر کرد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const revokeSessionById = useCallback(
    (sessionId: string): InteractiveMutationResult => {
      const target = sessions.find((s) => s.id === sessionId);
      if (!target) return { ok: false, message: 'نشست یافت نشد.' };
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setSecurityEvents((prev) => [
        {
          id: `sec-${Date.now().toString(36)}`,
          eventType: 'session_revoked',
          actorEmail: DEV_FIXTURE_USER.email,
          scope: `لغو نشست ${target.device}`,
          ipAddress: target.ipAddress,
          createdAtJalali: 'هم‌اکنون',
          outcome: 'allowed',
        },
        ...prev,
      ]);
      const msg = `نشست «${target.device}» با موفقیت لغو شد.`;
      pushToast({ tone: 'success', title: 'نشست لغو شد', description: msg });
      return { ok: true, message: msg };
    },
    [sessions, pushToast]
  );

  const runStepUpChallenge = useCallback((): InteractiveMutationResult => {
    setSecurityEvents((prev) => [
      {
        id: `sec-${Date.now().toString(36)}`,
        eventType: 'step_up_required',
        actorEmail: DEV_FIXTURE_USER.email,
        scope: 'آزمون سیاست احراز هویت مجدد مدیران',
        ipAddress: '185.120.44.12',
        createdAtJalali: 'هم‌اکنون',
        outcome: 'allowed',
      },
      ...prev,
    ]);
    const msg = 'چالش احراز هویت مجدد با موفقیت تأیید و در گزارش امنیتی ثبت شد.';
    pushToast({ tone: 'success', title: 'تأیید امنیتی موفق', description: msg });
    return { ok: true, message: msg };
  }, [pushToast]);

  const createOpsIncident = useCallback(
    (params: { title: string; severity: OpsIncident['severity'] }): InteractiveMutationResult => {
      const createdId = `inc-${Date.now().toString(36)}`;
      const created: OpsIncident = {
        id: createdId,
        code: `INC-1404-${Math.floor(10 + Math.random() * 89)}`,
        title: params.title.trim(),
        severity: params.severity,
        status: 'investigating',
        startedAtJalali: '۱۴۰۴/۰۹/۰۵ · هم‌اکنون',
      };
      setOpsIncidents((prev) => [created, ...prev]);
      const msg = `رخداد عملیاتی «${created.title}» ثبت شد.`;
      pushToast({ tone: 'warning', title: 'رخداد جدید ثبت شد', description: msg });
      return { ok: true, message: msg, createdId };
    },
    [pushToast]
  );

  const resolveOpsIncident = useCallback(
    (incidentId: string): InteractiveMutationResult => {
      setOpsIncidents((prev) =>
        prev.map((inc) => (inc.id === incidentId ? { ...inc, status: 'resolved' } : inc))
      );
      const msg = 'وضعیت رخداد عملیاتی به «برطرف‌شده» تغییر یافت.';
      pushToast({ tone: 'success', title: 'رخداد بسته شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const createOpsMaintenance = useCallback(
    (params: {
      title: string;
      scheduledWindowJalali: string;
      impact: string;
    }): InteractiveMutationResult => {
      const createdId = `mnt-${Date.now().toString(36)}`;
      const created: OpsMaintenanceWindow = {
        id: createdId,
        title: params.title.trim(),
        scheduledWindowJalali: params.scheduledWindowJalali.trim(),
        status: 'scheduled',
        impact: params.impact.trim(),
      };
      setOpsMaintenance((prev) => [created, ...prev]);
      const msg = `پنجره نگهداری «${created.title}» زمان‌بندی شد.`;
      pushToast({ tone: 'success', title: 'زمان‌بندی ثبت شد', description: msg });
      return { ok: true, message: msg, createdId };
    },
    [pushToast]
  );

  const completeOpsMaintenance = useCallback(
    (maintenanceId: string): InteractiveMutationResult => {
      setOpsMaintenance((prev) =>
        prev.map((m) => (m.id === maintenanceId ? { ...m, status: 'completed' } : m))
      );
      const msg = 'پنجره نگهداری به‌عنوان «تکمیل‌شده» ثبت شد.';
      pushToast({ tone: 'success', title: 'نگهداری تکمیل شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const createOpsBackup = useCallback((): InteractiveMutationResult => {
    const nowCode = `BKP-14040905-${String(Math.floor(1000 + Math.random() * 8999))}`;
    const created: OpsBackupRecord = {
      id: `bkp-${Date.now().toString(36)}`,
      backupCode: nowCode,
      createdAtJalali: '۱۴۰۴/۰۹/۰۵ · هم‌اکنون',
      sizeLabel: '۱.۸۶ گیگابایت',
      verificationStatus: 'pending_verification',
      restorePreflightStatus: 'ready',
    };
    setOpsBackups((prev) => [created, ...prev]);
    const msg = `نسخه پشتیبان ${nowCode} ایجاد شد و آماده بررسی یکپارچگی است.`;
    pushToast({ tone: 'success', title: 'پشتیبان جدید ایجاد شد', description: msg });
    return { ok: true, message: msg, createdId: created.id };
  }, [pushToast]);

  const verifyOpsBackup = useCallback(
    (backupId: string): InteractiveMutationResult => {
      setOpsBackups((prev) =>
        prev.map((b) =>
          b.id === backupId
            ? { ...b, verificationStatus: 'verified', restorePreflightStatus: 'ready' }
            : b
        )
      );
      const msg = 'یکپارچگی فایل پشتیبان تأیید شد.';
      pushToast({ tone: 'success', title: 'یکپارچگی تأیید شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const runBackupRestorePreflight = useCallback(
    (backupId: string): InteractiveMutationResult => {
      const target = opsBackups.find((b) => b.id === backupId);
      if (!target) return { ok: false, message: 'نسخه پشتیبان یافت نشد.' };
      setOpsBackups((prev) =>
        prev.map((b) => (b.id === backupId ? { ...b, restorePreflightStatus: 'ready' } : b))
      );
      const msg = `پیش‌بررسی بازیابی نسخه ${target.backupCode} با موفقیت انجام شد و هیچ ناسازگاری ساختاری یافت نشد.`;
      pushToast({ tone: 'success', title: 'پیش‌بررسی بازیابی موفق', description: msg });
      return { ok: true, message: msg };
    },
    [opsBackups, pushToast]
  );

  const updatePlatformSettings = useCallback(
    (next: PlatformSettings): InteractiveMutationResult => {
      setPlatformSettings(next);
      try {
        localStorage.setItem('oceanhub_platform_settings_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      const msg = 'تنظیمات عمومی و سیاست‌های پلتفرم با موفقیت ذخیره شد.';
      pushToast({ tone: 'success', title: 'تنظیمات ذخیره شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const persistSystemPages = (next: PlatformSystemPage[]) => {
    try {
      localStorage.setItem('oceanhub_platform_sys_pages_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const persistCmsItems = (next: PlatformCmsItem[]) => {
    try {
      localStorage.setItem('oceanhub_platform_cms_items_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const createPlatformSystemPage = useCallback(
    (
      input: Omit<PlatformSystemPage, 'id' | 'updatedAtJalali' | 'updatedBy'>
    ): InteractiveMutationResult => {
      const created: PlatformSystemPage = {
        ...input,
        id: `sys-page-${Date.now()}`,
        updatedAtJalali: '۱۴۰۴/۰۹/۰۵',
        updatedBy: DEV_FIXTURE_USER.fullName,
      };
      setPlatformSystemPages((prev) => {
        const next = [created, ...prev];
        persistSystemPages(next);
        return next;
      });
      const msg = `صفحه «${created.title}» با موفقیت در سامانه ایجاد شد.`;
      pushToast({ tone: 'success', title: 'صفحه جدید ثبت شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const updatePlatformSystemPage = useCallback(
    (
      pageId: string,
      patch: Partial<Omit<PlatformSystemPage, 'id'>>
    ): InteractiveMutationResult => {
      const target = platformSystemPages.find((p) => p.id === pageId);
      if (!target) return { ok: false, message: 'صفحه مورد نظر یافت نشد.' };
      setPlatformSystemPages((prev) => {
        const next = prev.map((p) =>
          p.id === pageId
            ? {
                ...p,
                ...patch,
                updatedAtJalali: '۱۴۰۴/۰۹/۰۵',
                updatedBy: DEV_FIXTURE_USER.fullName,
              }
            : p
        );
        persistSystemPages(next);
        return next;
      });
      const msg = `تنظیمات و محتوای صفحه «${patch.title ?? target.title}» به‌روزرسانی شد.`;
      pushToast({ tone: 'success', title: 'صفحه ذخیره شد', description: msg });
      return { ok: true, message: msg };
    },
    [platformSystemPages, pushToast]
  );

  const togglePlatformSystemPageStatus = useCallback(
    (pageId: string): InteractiveMutationResult => {
      const target = platformSystemPages.find((p) => p.id === pageId);
      if (!target) return { ok: false, message: 'صفحه مورد نظر یافت نشد.' };
      const nextStatus: PlatformSystemPage['status'] =
        target.status === 'published' ? 'draft' : 'published';
      setPlatformSystemPages((prev) => {
        const next = prev.map((p) =>
          p.id === pageId
            ? {
                ...p,
                status: nextStatus,
                updatedAtJalali: '۱۴۰۴/۰۹/۰۵',
                updatedBy: DEV_FIXTURE_USER.fullName,
              }
            : p
        );
        persistSystemPages(next);
        return next;
      });
      const msg =
        nextStatus === 'published'
          ? `صفحه «${target.title}» منتشر شد.`
          : `صفحه «${target.title}» به حالت پیش‌نویس منتقل شد.`;
      pushToast({ tone: 'info', title: 'وضعیت صفحه تغییر کرد', description: msg });
      return { ok: true, message: msg };
    },
    [platformSystemPages, pushToast]
  );

  const deletePlatformSystemPage = useCallback(
    (pageId: string): InteractiveMutationResult => {
      const target = platformSystemPages.find((p) => p.id === pageId);
      if (!target) return { ok: false, message: 'صفحه مورد نظر یافت نشد.' };
      setPlatformSystemPages((prev) => {
        const next = prev.filter((p) => p.id !== pageId);
        persistSystemPages(next);
        return next;
      });
      const msg = `صفحه «${target.title}» حذف شد.`;
      pushToast({ tone: 'warning', title: 'صفحه حذف شد', description: msg });
      return { ok: true, message: msg };
    },
    [platformSystemPages, pushToast]
  );

  const createPlatformCmsItem = useCallback(
    (
      input: Omit<PlatformCmsItem, 'id' | 'updatedAtJalali' | 'viewsCount'>
    ): InteractiveMutationResult => {
      const created: PlatformCmsItem = {
        ...input,
        id: `cms-item-${Date.now()}`,
        updatedAtJalali: '۱۴۰۴/۰۹/۰۵',
        viewsCount: 0,
      };
      setPlatformCmsItems((prev) => {
        const next = [created, ...prev];
        persistCmsItems(next);
        return next;
      });
      const msg = `محتوای «${created.title}» با موفقیت ثبت شد.`;
      pushToast({ tone: 'success', title: 'محتوا ایجاد شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const updatePlatformCmsItem = useCallback(
    (
      itemId: string,
      patch: Partial<Omit<PlatformCmsItem, 'id'>>
    ): InteractiveMutationResult => {
      const target = platformCmsItems.find((i) => i.id === itemId);
      if (!target) return { ok: false, message: 'محتوای مورد نظر یافت نشد.' };
      setPlatformCmsItems((prev) => {
        const next = prev.map((i) =>
          i.id === itemId ? { ...i, ...patch, updatedAtJalali: '۱۴۰۴/۰۹/۰۵' } : i
        );
        persistCmsItems(next);
        return next;
      });
      const msg = `محتوای «${patch.title ?? target.title}» ذخیره شد.`;
      pushToast({ tone: 'success', title: 'تغییرات محتوا ذخیره شد', description: msg });
      return { ok: true, message: msg };
    },
    [platformCmsItems, pushToast]
  );

  const togglePlatformCmsItemStatus = useCallback(
    (itemId: string): InteractiveMutationResult => {
      const target = platformCmsItems.find((i) => i.id === itemId);
      if (!target) return { ok: false, message: 'محتوای مورد نظر یافت نشد.' };
      const nextStatus: PlatformCmsItem['status'] =
        target.status === 'published' ? 'draft' : 'published';
      setPlatformCmsItems((prev) => {
        const next = prev.map((i) =>
          i.id === itemId ? { ...i, status: nextStatus, updatedAtJalali: '۱۴۰۴/۰۹/۰۵' } : i
        );
        persistCmsItems(next);
        return next;
      });
      const msg =
        nextStatus === 'published'
          ? `محتوای «${target.title}» منتشر شد.`
          : `محتوای «${target.title}» به پیش‌نویس تغییر یافت.`;
      pushToast({ tone: 'info', title: 'وضعیت انتشار تغییر کرد', description: msg });
      return { ok: true, message: msg };
    },
    [platformCmsItems, pushToast]
  );

  const deletePlatformCmsItem = useCallback(
    (itemId: string): InteractiveMutationResult => {
      const target = platformCmsItems.find((i) => i.id === itemId);
      if (!target) return { ok: false, message: 'محتوای مورد نظر یافت نشد.' };
      setPlatformCmsItems((prev) => {
        const next = prev.filter((i) => i.id !== itemId);
        persistCmsItems(next);
        return next;
      });
      const msg = `محتوای «${target.title}» حذف شد.`;
      pushToast({ tone: 'warning', title: 'محتوا حذف شد', description: msg });
      return { ok: true, message: msg };
    },
    [platformCmsItems, pushToast]
  );

  const updatePlatformPagesConfig = useCallback(
    (next: PlatformPagesGlobalConfig): InteractiveMutationResult => {
      setPlatformPagesConfig(next);
      try {
        localStorage.setItem('oceanhub_platform_pages_cfg_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      const msg = 'تنظیمات عمومی صفحات و سئوی پیش‌فرض سامانه ذخیره شد.';
      pushToast({ tone: 'success', title: 'تنظیمات صفحات ذخیره شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const persistPlatformModuleConfigs = (items: PlatformModuleGovernanceRecord[]) => {
    try {
      localStorage.setItem('oceanhub_platform_module_configs_v1', JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  };

  const togglePlatformModuleStatus = useCallback(
    (moduleKey: string, targetStatus?: PlatformModuleStatus): InteractiveMutationResult => {
      const mod = REGISTERED_MODULES_CATALOG.find((m) => m.key === moduleKey);
      const current = platformModuleConfigs.find((c) => c.moduleKey === moduleKey);
      if (!mod || !current) {
        return { ok: false, message: 'ماژول مورد نظر در فهرست سامانه یافت نشد.' };
      }
      const nextStatus: PlatformModuleStatus =
        targetStatus ?? (current.status === 'active' ? 'disabled' : 'active');
      setPlatformModuleConfigs((prev) => {
        const next = prev.map((c) =>
          c.moduleKey === moduleKey
            ? {
                ...c,
                status: nextStatus,
                maintenanceMessage:
                  nextStatus === 'maintenance' && !c.maintenanceMessage.trim()
                    ? 'این ماژول به‌طور موقت در حال به‌روزرسانی و نگهداری فنی است.'
                    : c.maintenanceMessage,
                updatedAtJalali: 'هم‌اکنون',
                updatedBy: DEV_FIXTURE_USER.fullName,
              }
            : c
        );
        persistPlatformModuleConfigs(next);
        return next;
      });
      const statusLabel =
        nextStatus === 'active'
          ? 'فعال'
          : nextStatus === 'maintenance'
            ? 'حالت نگهداری'
            : 'غیرفعال';
      const msg = `وضعیت ماژول «${mod.titleFa}» به «${statusLabel}» تغییر یافت.`;
      pushToast({
        tone: nextStatus === 'active' ? 'success' : nextStatus === 'maintenance' ? 'warning' : 'info',
        title: 'وضعیت ماژول به‌روزرسانی شد',
        description: msg,
      });
      return { ok: true, message: msg };
    },
    [platformModuleConfigs, pushToast]
  );

  const updatePlatformModuleConfig = useCallback(
    (
      moduleKey: string,
      patch: Partial<Omit<PlatformModuleGovernanceRecord, 'moduleKey'>>
    ): InteractiveMutationResult => {
      const mod = REGISTERED_MODULES_CATALOG.find((m) => m.key === moduleKey);
      const current = platformModuleConfigs.find((c) => c.moduleKey === moduleKey);
      if (!mod || !current) {
        return { ok: false, message: 'ماژول مورد نظر یافت نشد.' };
      }
      const err = validatePlatformModuleConfigPatch({
        maxStorageMbPerWorkspace: patch.maxStorageMbPerWorkspace,
        rateLimitPerMinute: patch.rateLimitPerMinute,
        status: patch.status ?? current.status,
        maintenanceMessage:
          patch.maintenanceMessage !== undefined
            ? patch.maintenanceMessage
            : current.maintenanceMessage,
      });
      if (err) {
        return { ok: false, message: err };
      }
      setPlatformModuleConfigs((prev) => {
        const next = prev.map((c) =>
          c.moduleKey === moduleKey
            ? {
                ...c,
                ...patch,
                updatedAtJalali: 'هم‌اکنون',
                updatedBy: DEV_FIXTURE_USER.fullName,
              }
            : c
        );
        persistPlatformModuleConfigs(next);
        return next;
      });
      const msg = `تنظیمات و سهمیه منابع ماژول «${mod.titleFa}» ذخیره شد.`;
      pushToast({
        tone: 'success',
        title: 'تنظیمات ماژول ذخیره شد',
        description: msg,
      });
      return { ok: true, message: msg };
    },
    [platformModuleConfigs, pushToast]
  );

  const updatePlatformModulesGlobalConfig = useCallback(
    (next: PlatformModulesGlobalConfig): InteractiveMutationResult => {
      if (next.globalRateLimitPerMinute < 60) {
        return { ok: false, message: 'سقف سراسری درخواست باید حداقل ۶۰ در دقیقه باشد.' };
      }
      if (next.alertThresholdPercent < 40 || next.alertThresholdPercent > 99) {
        return { ok: false, message: 'آستانه هشدار مصرف منابع باید بین ۴۰ تا ۹۹ درصد باشد.' };
      }
      if (next.defaultMaxStorageMbPerWorkspace < 128) {
        return { ok: false, message: 'سهمیه پیش‌فرض ذخیره‌سازی باید حداقل ۱۲۸ مگابایت باشد.' };
      }
      setPlatformModulesGlobalConfig(next);
      try {
        localStorage.setItem('oceanhub_platform_modules_global_cfg_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      const msg = 'سیاست‌های سراسری ماژول‌ها و آستانه هشدار منابع ذخیره شد.';
      pushToast({
        tone: 'success',
        title: 'سیاست‌های سراسری ذخیره شد',
        description: msg,
      });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const applyWorkspaceTemplate = useCallback(
    (
      workspaceId: string,
      templateId: WorkspaceTemplateDefinition['id']
    ): InteractiveMutationResult => {
      const target = workspaces.find((w) => w.id === workspaceId);
      if (!target) {
        return { ok: false, message: 'فضای کاری مورد نظر یافت نشد.' };
      }
      const tpl = resolveWorkspaceTemplateById(templateId);
      const resolved = resolveTemplateEntitledModules(templateId, target.entitledModuleKeys);
      setWorkspaces((prev) =>
        prev.map((w) =>
          w.id === workspaceId
            ? {
                ...w,
                activatedModuleKeys: resolved.activatedKeys,
                lastActivityJalali: 'هم‌اکنون',
              }
            : w
        )
      );
      setWorkspaceModuleProfiles((prev) => {
        const next = {
          ...prev,
          [workspaceId]: { ...(prev[workspaceId] ?? {}), ...resolved.profiles },
        };
        try {
          localStorage.setItem('oceanhub_ws_module_profiles_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      const msg = `قالب «${tpl.titleFa}» با ${toPersianDigits(resolved.activatedKeys.length)} ماژول و سطح امکانات متناسب روی این فضای کاری اعمال شد.`;
      pushToast({
        tone: 'success',
        title: 'قالب فضای کاری اعمال شد',
        description: msg,
      });
      return { ok: true, message: msg };
    },
    [workspaces, pushToast]
  );

  const updateWorkspaceModuleProfile = useCallback(
    (
      workspaceId: string,
      moduleKey: string,
      profile: WorkspaceModuleProfile
    ): InteractiveMutationResult => {
      setWorkspaceModuleProfiles((prev) => {
        const next = {
          ...prev,
          [workspaceId]: {
            ...(prev[workspaceId] ?? {}),
            [moduleKey]: profile,
          },
        };
        try {
          localStorage.setItem('oceanhub_ws_module_profiles_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      const mod = REGISTERED_MODULES_CATALOG.find((m) => m.key === moduleKey);
      const msg = `سطح امکانات ماژول «${mod?.titleFa ?? moduleKey}» به‌روزرسانی شد.`;
      pushToast({ tone: 'success', title: 'تنظیمات امکانات ماژول ذخیره شد', description: msg });
      return { ok: true, message: msg };
    },
    [pushToast]
  );

  const persistIntegratedPrograms = (items: IntegratedProgram[]) => {
    try {
      localStorage.setItem('oceanhub_integrated_programs_v1', JSON.stringify(items));
    } catch {
      // ignore
    }
  };

  const createIntegratedProgram = useCallback(
    (params: {
      title: string;
      subtitle: string;
      category: string;
      startDateJalali: string;
      endDateJalali: string;
      location: string;
      budgetToman: number;
      enabledSections?: ProgramModuleSetting['sectionKey'][];
    }): InteractiveMutationResult => {
      const cleanTitle = params.title.trim();
      if (cleanTitle.length < 3) {
        return { ok: false, message: 'عنوان برنامه باید حداقل ۳ کاراکتر باشد.' };
      }
      const id = `prg-${Date.now().toString(36)}`;
      const modules = buildDefaultProgramModules().map((m) =>
        params.enabledSections
          ? { ...m, enabled: params.enabledSections.includes(m.sectionKey) }
          : m
      );
      const created: IntegratedProgram = {
        id,
        workspaceId: activeWorkspaceId,
        title: cleanTitle,
        subtitle: params.subtitle.trim() || 'میز یکپارچه برنامه‌ریزی، اجرا، ثبت‌نام، مالی و اختتامیه برنامه.',
        category: params.category.trim() || 'رویداد و برنامه اجرایی',
        status: 'planning',
        startDateJalali: params.startDateJalali || '۱۴۰۵/۱۰/۲۰',
        endDateJalali: params.endDateJalali || params.startDateJalali || '۱۴۰۵/۱۰/۲۰',
        location: params.location.trim() || 'تهران — دفتر مرکزی',
        budgetToman: Math.max(0, Number(params.budgetToman) || 0),
        modules,
        timeline: [
          {
            id: `tl-${Date.now().toString(36)}-1`,
            phase: 'pre_event',
            title: 'آماده‌سازی فرم ثبت‌نام و اطلاع‌رسانی اولیه',
            dateJalali: params.startDateJalali || '۱۴۰۵/۱۰/۲۰',
            timeRange: '۱۰:۰۰ تا ۱۲:۰۰',
            ownerName: DEV_FIXTURE_USER.fullName,
            done: false,
          },
        ],
        registrationForm: {
          formTitle: `فرم ثبت‌نام ${cleanTitle}`,
          description: 'مشخصات شرکت‌کنندگان را برای ثبت‌نام در این برنامه دریافت کنید.',
          isOpen: true,
          capacity: 80,
          requiresApproval: false,
          registrationFeeToman: 0,
          openDateJalali: '۱۴۰۵/۱۰/۰۱',
          closeDateJalali: params.startDateJalali || '۱۴۰۵/۱۰/۲۰',
          confirmationMessage: 'ثبت‌نام شما با موفقیت ثبت شد.',
          publicSlug: `program-${Date.now().toString(36).slice(-4)}`,
          fields: [
            { id: 'f-1', label: 'نام و نام خانوادگی', type: 'text', required: true },
            { id: 'f-2', label: 'شماره تماس', type: 'phone', required: true },
            { id: 'f-3', label: 'ایمیل', type: 'email', required: false },
          ],
        },
        audiences: [],
        teamMembers: [
          {
            id: `tm-${Date.now().toString(36)}`,
            fullName: DEV_FIXTURE_USER.fullName,
            role: 'مدیر برنامه',
            responsibility: 'هدایت و هماهنگی بخش‌های برنامه',
            phone: DEV_FIXTURE_USER.phone,
          },
        ],
        tasks: [],
        financeEntries: [],
        procurementItems: [],
        contentItems: [
          {
            id: `cnt-${Date.now().toString(36)}`,
            kind: 'landing',
            title: `معرفی ${cleanTitle}`,
            body: params.subtitle.trim() || 'شرح کامل برنامه و جزئیات برگزاری.',
            published: false,
            updatedAtJalali: 'هم‌اکنون',
          },
        ],
        survey: {
          title: `فرم نظرسنجی پایان ${cleanTitle}`,
          isActive: false,
          thankYouMessage: 'از ثبت دیدگاه شما سپاسگزاریم.',
          questions: [
            {
              id: 'sq-default-1',
              text: 'میزان رضایت کلی شما از برگزاری برنامه چقدر بود؟',
              type: 'rating',
              required: true,
            },
          ],
          responses: [],
          wrapUpChecklist: [
            { id: 'wu-def-1', label: 'تسویه حساب مالی و بستن هزینه‌های برنامه', done: false },
            { id: 'wu-def-2', label: 'ارسال فرم نظرسنجی به شرکت‌کنندگان', done: false },
          ],
        },
      };
      setIntegratedPrograms((prev) => {
        const next = [created, ...prev];
        persistIntegratedPrograms(next);
        return next;
      });
      const msg = `میز یکپارچه «${cleanTitle}» با سایدبار اختصاصی ایجاد شد.`;
      pushToast({ tone: 'success', title: 'میز یکپارچه برنامه ساخته شد', description: msg });
      return { ok: true, message: msg, createdId: id };
    },
    [activeWorkspaceId, pushToast]
  );

  const updateIntegratedProgram = useCallback(
    (
      programId: string,
      updater: (prev: IntegratedProgram) => IntegratedProgram,
      toastTitle?: string
    ): InteractiveMutationResult => {
      const exists = integratedPrograms.some((p) => p.id === programId);
      if (!exists) return { ok: false, message: 'برنامه مورد نظر یافت نشد.' };
      setIntegratedPrograms((prev) => {
        const next = prev.map((p) => (p.id === programId ? updater(p) : p));
        persistIntegratedPrograms(next);
        return next;
      });
      if (toastTitle) {
        pushToast({ tone: 'success', title: toastTitle });
      }
      return { ok: true, message: toastTitle ?? 'تغییرات ذخیره شد.' };
    },
    [integratedPrograms, pushToast]
  );

  const syncProcurementToProgramFinance = useCallback(
    (programId: string, procurementId: string): InteractiveMutationResult => {
      const program = integratedPrograms.find((p) => p.id === programId);
      const item = program?.procurementItems.find((i) => i.id === procurementId);
      if (!program || !item) {
        return { ok: false, message: 'قلم تدارکات مورد نظر یافت نشد.' };
      }
      if (item.paidInFinance) {
        return { ok: false, message: 'پرداخت این قلم پیش‌تر در بخش مالی ثبت شده است.' };
      }
      const finEntry = createFinanceEntryFromProcurement(item, '۱۴۰۵/۱۰/۱۰');
      setIntegratedPrograms((prev) => {
        const next = prev.map((p) => {
          if (p.id !== programId) return p;
          return {
            ...p,
            procurementItems: p.procurementItems.map((pi) =>
              pi.id === procurementId
                ? {
                    ...pi,
                    paidInFinance: true,
                    actualToman: pi.actualToman > 0 ? pi.actualToman : pi.estimatedToman,
                    status: pi.status === 'requested' ? 'purchased' : pi.status,
                  }
                : pi
            ),
            financeEntries: [finEntry, ...p.financeEntries],
          };
        });
        persistIntegratedPrograms(next);
        return next;
      });
      const msg = `پرداخت «${item.title}» با موفقیت در بخش مالی برنامه ثبت شد.`;
      pushToast({ tone: 'success', title: 'ثبت یکپارچه در مالی انجام شد', description: msg });
      return { ok: true, message: msg };
    },
    [integratedPrograms, pushToast]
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
      plans,
      subscriptions,
      quotes,
      orders,
      payments,
      documents: DEV_FIXTURE_DOCUMENTS,
      actionInbox,
      systemMessages,
      supportTickets,
      platformUsers,
      taxRules,
      promotions,
      reconciliationFindings,
      securityEvents,
      opsHealth,
      opsIncidents,
      opsMaintenance,
      opsBackups,
      platformSettings,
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
      createPlatformUser,
      updatePlatformUser,
      togglePlatformUserStatus,
      togglePlatformUserMfa,
      revokePlatformUserSessions,
      updatePlatformOrganization,
      togglePlatformOrganizationStatus,
      createPlatformPlan,
      updatePlatformPlan,
      publishPlatformPlan,
      clonePlatformPlanDraft,
      deletePlatformPlanDraft,
      createTaxRule,
      updateTaxRule,
      deleteTaxRule,
      createPromotionCode,
      updatePromotionCode,
      deletePromotionCode,
      resolveReconciliationFinding,
      createSystemMessage,
      updateSystemMessage,
      publishSystemMessage,
      deleteSystemMessage,
      claimSupportTicket,
      reassignSupportTicket,
      replySupportTicket,
      updateSupportTicketStatus,
      updateSupportTicketPriority,
      updateSupportTicketCategory,
      revokeSessionById,
      runStepUpChallenge,
      createOpsIncident,
      resolveOpsIncident,
      createOpsMaintenance,
      completeOpsMaintenance,
      createOpsBackup,
      verifyOpsBackup,
      runBackupRestorePreflight,
      updatePlatformSettings,
      platformSystemPages,
      platformCmsItems,
      platformPagesConfig,
      createPlatformSystemPage,
      updatePlatformSystemPage,
      togglePlatformSystemPageStatus,
      deletePlatformSystemPage,
      createPlatformCmsItem,
      updatePlatformCmsItem,
      togglePlatformCmsItemStatus,
      deletePlatformCmsItem,
      updatePlatformPagesConfig,
      platformModuleConfigs,
      platformModulesGlobalConfig,
      togglePlatformModuleStatus,
      updatePlatformModuleConfig,
      updatePlatformModulesGlobalConfig,
      workspaceModuleProfiles,
      applyWorkspaceTemplate,
      updateWorkspaceModuleProfile,
      integratedPrograms,
      createIntegratedProgram,
      updateIntegratedProgram,
      syncProcurementToProgramFinance,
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
      plans,
      subscriptions,
      quotes,
      orders,
      payments,
      actionInbox,
      systemMessages,
      supportTickets,
      platformUsers,
      taxRules,
      promotions,
      reconciliationFindings,
      securityEvents,
      opsHealth,
      opsIncidents,
      opsMaintenance,
      opsBackups,
      platformSettings,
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
      createPlatformUser,
      updatePlatformUser,
      togglePlatformUserStatus,
      togglePlatformUserMfa,
      revokePlatformUserSessions,
      updatePlatformOrganization,
      togglePlatformOrganizationStatus,
      createPlatformPlan,
      updatePlatformPlan,
      publishPlatformPlan,
      clonePlatformPlanDraft,
      deletePlatformPlanDraft,
      createTaxRule,
      updateTaxRule,
      deleteTaxRule,
      createPromotionCode,
      updatePromotionCode,
      deletePromotionCode,
      resolveReconciliationFinding,
      createSystemMessage,
      updateSystemMessage,
      publishSystemMessage,
      deleteSystemMessage,
      claimSupportTicket,
      reassignSupportTicket,
      replySupportTicket,
      updateSupportTicketStatus,
      updateSupportTicketPriority,
      updateSupportTicketCategory,
      revokeSessionById,
      runStepUpChallenge,
      createOpsIncident,
      resolveOpsIncident,
      createOpsMaintenance,
      completeOpsMaintenance,
      createOpsBackup,
      verifyOpsBackup,
      runBackupRestorePreflight,
      updatePlatformSettings,
      platformSystemPages,
      platformCmsItems,
      platformPagesConfig,
      createPlatformSystemPage,
      updatePlatformSystemPage,
      togglePlatformSystemPageStatus,
      deletePlatformSystemPage,
      createPlatformCmsItem,
      updatePlatformCmsItem,
      togglePlatformCmsItemStatus,
      deletePlatformCmsItem,
      updatePlatformPagesConfig,
      platformModuleConfigs,
      platformModulesGlobalConfig,
      togglePlatformModuleStatus,
      updatePlatformModuleConfig,
      updatePlatformModulesGlobalConfig,
      workspaceModuleProfiles,
      applyWorkspaceTemplate,
      updateWorkspaceModuleProfile,
      integratedPrograms,
      createIntegratedProgram,
      updateIntegratedProgram,
      syncProcurementToProgramFinance,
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
