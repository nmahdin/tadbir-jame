import type {
  Organization,
  RegisteredModule,
  Workspace,
} from '../types';
import { hasVerifiedPermission, toPersianDigits } from '../logic/platformRules';
import { REGISTERED_MODULES_CATALOG } from '../api/devFixtureAdapter';
import {
  extractWorkspaceIdFromPath,
  isModuleAvailableInWorkspace,
  normalizeSearchText,
  resolveModuleKeyForPath,
  resolveOperationalEnvironment,
  type ContextualBreadcrumb,
  type ContextualPrimaryCta,
  type ContextualQuickAction,
  type NavIconKey,
  type RegistryNavGroup,
  type RegistryNavItem,
} from './navigationRegistry';

/**
 * Shared Modular Workspace Navigation Registry (TADBIR-UX-P02B)
 * -------------------------------------------------------------
 * Single reusable module-shell architecture layered directly on top of
 * `navigationRegistry.ts`. Never duplicates permission or entitlement checks.
 *
 * Pilot status (P02B):
 * - ONLY `crm` has `pilotMigrated: true`.
 * - All other 21 modules remain on existing Phase 01/02 workspace navigation
 *   until their individual migrations are reviewed and approved.
 */

export type ModuleShellTier = 'full' | 'lightweight' | 'shared_service';

export type ModuleCapabilityCategoryId =
  | 'planning'
  | 'customers_growth'
  | 'knowledge_content'
  | 'operations_finance';

export type ModuleLauncherLifecycle =
  | 'active'
  | 'inactive_entitled'
  | 'locked_by_plan'
  | 'permission_denied';

export type ModuleLauncherFilterMode = 'available' | 'active' | 'unavailable';

export interface ModuleCapabilityCategory {
  id: ModuleCapabilityCategoryId;
  labelFa: string;
  descriptionFa: string;
}

export interface ModuleShellDescriptor {
  moduleKey: string;
  shortLabelFa: string;
  iconKey: NavIconKey;
  rootPath: string;
  capabilityCategory: ModuleCapabilityCategoryId;
  shellTier: Exclude<ModuleShellTier, 'shared_service'>;
  pilotMigrated: boolean;
  defaultRailPriority: number;
  knownRoutes: readonly string[];
}

export interface SharedPlatformServiceDescriptor {
  id: string;
  labelFa: string;
  to: string;
  iconKey: NavIconKey;
  shellTier: 'shared_service';
}

export interface ModuleRailItem {
  moduleKey: string;
  titleFa: string;
  shortLabelFa: string;
  iconKey: NavIconKey;
  targetPath: string;
  rootPath: string;
  isActive: boolean;
  isPinned: boolean;
  isTransient: boolean;
  pilotMigrated: boolean;
  shellTier: Exclude<ModuleShellTier, 'shared_service'>;
}

export interface ModuleRailModel {
  workspaceId: string;
  workspaceName: string;
  homeItem: {
    id: 'workspace-home';
    label: string;
    to: '/dashboard';
    iconKey: NavIconKey;
    isActive: boolean;
  };
  pinnedModules: ModuleRailItem[];
  transientActiveModule: ModuleRailItem | null;
  totalActiveModules: number;
  totalEntitledModules: number;
  canManageModules: boolean;
}

export interface ModuleLauncherItem {
  moduleKey: string;
  titleFa: string;
  shortLabelFa: string;
  titleEn: string;
  summary: string;
  iconKey: NavIconKey;
  capabilityCategory: ModuleCapabilityCategoryId;
  shellTier: Exclude<ModuleShellTier, 'shared_service'>;
  pilotMigrated: boolean;
  lifecycle: ModuleLauncherLifecycle;
  statusLabelFa: string;
  canOpen: boolean;
  canPin: boolean;
  isPinned: boolean;
  isActiveRoute: boolean;
  targetPath: string | null;
  actionLabelFa?: string;
  actionPath?: string;
  actionTargetShell?: 'workspace' | 'organization';
  actionTargetOrganizationId?: string;
}

export interface ModuleLauncherCategoryGroup {
  category: ModuleCapabilityCategory;
  items: ModuleLauncherItem[];
}

export interface ModuleLauncherModel {
  workspaceId: string;
  workspaceName: string;
  canManageModules: boolean;
  groups: ModuleLauncherCategoryGroup[];
  counts: {
    active: number;
    inactiveEntitled: number;
    lockedByPlan: number;
    permissionDenied: number;
    availableTotal: number;
    unavailableTotal: number;
  };
  totalMatched: number;
}

export interface ModuleCrossLink {
  id: string;
  label: string;
  description: string;
  to: string;
  iconKey: NavIconKey;
  moduleKey: string;
}

export interface ActiveModuleShellModel {
  moduleKey: string;
  titleFa: string;
  shortLabelFa: string;
  subtitleFa: string;
  iconKey: NavIconKey;
  rootPath: string;
  shellTier: Exclude<ModuleShellTier, 'shared_service'>;
  groups: RegistryNavGroup[];
  primaryCta: ContextualPrimaryCta;
  quickActions: ContextualQuickAction[];
  crossModuleLinks: ModuleCrossLink[];
  activeItemPath: string;
  activeItemLabel: string;
}

export const MAX_RAIL_PINNED_MODULES = 6;
export const DEFAULT_RAIL_VISIBLE_COUNT = 5;
export const PINNED_MODULES_STORAGE_KEY = 'tadbir_pinned_modules_v1';
export const MODULE_LAST_ROUTE_STORAGE_KEY = 'tadbir_module_last_route_v1';

export const MODULE_CAPABILITY_CATEGORIES: readonly ModuleCapabilityCategory[] = [
  {
    id: 'customers_growth',
    labelFa: 'مشتریان، فروش و تعامل',
    descriptionFa: 'ارتباط با مشتریان، کمپین‌ها، فرم‌ها، رویدادها و نظرسنجی‌ها',
  },
  {
    id: 'planning',
    labelFa: 'برنامه‌ریزی و اجرا',
    descriptionFa: 'پروژه‌ها، وظایف، تقویم، جلسات، اهداف و عادت‌ها',
  },
  {
    id: 'knowledge_content',
    labelFa: 'دانش، دارایی و محتوا',
    descriptionFa: 'یادداشت‌ها، دارایی‌های دیجیتال و عملیات محتوا',
  },
  {
    id: 'operations_finance',
    labelFa: 'مالی، منابع انسانی و عملیات',
    descriptionFa: 'حسابداری، تدارکات، منابع انسانی، گردش کار، گفتگو و سوابق',
  },
];

export const SHARED_PLATFORM_SERVICES: readonly SharedPlatformServiceDescriptor[] = [
  {
    id: 'inbox',
    labelFa: 'صندوق اقدامات و دعوت‌ها',
    to: '/inbox',
    iconKey: 'inbox',
    shellTier: 'shared_service',
  },
  {
    id: 'messages',
    labelFa: 'پیام‌های سیستمی',
    to: '/messages',
    iconKey: 'messageSquare',
    shellTier: 'shared_service',
  },
  {
    id: 'support',
    labelFa: 'پشتیبانی و راهنما',
    to: '/support',
    iconKey: 'shieldCheck',
    shellTier: 'shared_service',
  },
  {
    id: 'account',
    labelFa: 'پروفایل و تنظیمات حساب',
    to: '/account/settings',
    iconKey: 'userCog',
    shellTier: 'shared_service',
  },
];

export const CRM_VERIFIED_ROUTES: readonly string[] = [
  '/crm',
  '/crm/customers',
  '/crm/leads',
  '/crm/opportunities',
  '/crm/proposals',
  '/crm/activities',
  '/crm/marketing',
  '/crm/service-cases',
  '/crm/reports',
  '/crm/admin',
];

export const MODULE_SHELL_CATALOG: Record<string, ModuleShellDescriptor> = {
  crm: {
    moduleKey: 'crm',
    shortLabelFa: 'مشتریان و فروش',
    iconKey: 'handshake',
    rootPath: '/crm',
    capabilityCategory: 'customers_growth',
    shellTier: 'full',
    pilotMigrated: true, // P02B Pilot Module ONLY
    defaultRailPriority: 1,
    knownRoutes: CRM_VERIFIED_ROUTES,
  },
  projects: {
    moduleKey: 'projects',
    shortLabelFa: 'پروژه‌ها',
    iconKey: 'folderKanban',
    rootPath: '/projects',
    capabilityCategory: 'planning',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 2,
    knownRoutes: [
      '/projects',
      '/projects/list',
      '/projects/planning',
      '/projects/resources',
      '/projects/financials',
      '/projects/risks',
      '/projects/reports',
      '/projects/admin',
    ],
  },
  tasks: {
    moduleKey: 'tasks',
    shortLabelFa: 'وظایف',
    iconKey: 'clipboard',
    rootPath: '/tasks',
    capabilityCategory: 'planning',
    shellTier: 'lightweight',
    pilotMigrated: false,
    defaultRailPriority: 3,
    knownRoutes: ['/tasks'],
  },
  finance: {
    moduleKey: 'finance',
    shortLabelFa: 'مالی',
    iconKey: 'wallet',
    rootPath: '/finance',
    capabilityCategory: 'operations_finance',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 4,
    knownRoutes: [
      '/finance',
      '/finance/accounting',
      '/finance/journals/new',
      '/finance/receivables',
      '/finance/payables',
      '/finance/treasury',
      '/finance/income-expenses',
      '/finance/budgets',
      '/finance/reports',
      '/finance/due-calendar',
      '/finance/admin',
    ],
  },
  notes: {
    moduleKey: 'notes',
    shortLabelFa: 'یادداشت‌ها',
    iconKey: 'bookOpen',
    rootPath: '/notes',
    capabilityCategory: 'knowledge_content',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 5,
    knownRoutes: [
      '/notes',
      '/notes/notebooks',
      '/notes/discovery',
      '/notes/templates',
      '/notes/reports',
    ],
  },
  calendar: {
    moduleKey: 'calendar',
    shortLabelFa: 'تقویم',
    iconKey: 'calendar',
    rootPath: '/calendar',
    capabilityCategory: 'planning',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 6,
    knownRoutes: [
      '/calendar',
      '/calendar/calendars',
      '/calendar/team',
      '/calendar/resources',
      '/calendar/reports',
      '/calendar/admin',
    ],
  },
  hrm: {
    moduleKey: 'hrm',
    shortLabelFa: 'منابع انسانی',
    iconKey: 'briefcase',
    rootPath: '/hrm',
    capabilityCategory: 'operations_finance',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 7,
    knownRoutes: [
      '/hrm',
      '/hrm/employees',
      '/hrm/employees/new',
      '/hrm/organization',
      '/hrm/recruitment',
      '/hrm/lifecycle',
      '/hrm/contracts',
      '/hrm/attendance',
      '/hrm/leave',
      '/hrm/performance',
      '/hrm/training',
      '/hrm/self-service',
      '/hrm/reports',
      '/hrm/admin',
    ],
  },
  meetings: {
    moduleKey: 'meetings',
    shortLabelFa: 'جلسات',
    iconKey: 'video',
    rootPath: '/meetings',
    capabilityCategory: 'planning',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 8,
    knownRoutes: [
      '/meetings',
      '/meetings/list',
      '/meetings/decisions',
      '/meetings/reports',
      '/meetings/admin',
    ],
  },
  workflows: {
    moduleKey: 'workflows',
    shortLabelFa: 'گردش کار',
    iconKey: 'gitBranch',
    rootPath: '/workflows',
    capabilityCategory: 'operations_finance',
    shellTier: 'lightweight',
    pilotMigrated: false,
    defaultRailPriority: 9,
    knownRoutes: ['/workflows', '/workflows/new'],
  },
  chat: {
    moduleKey: 'chat',
    shortLabelFa: 'گفتگو',
    iconKey: 'messageSquare',
    rootPath: '/chat',
    capabilityCategory: 'operations_finance',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 10,
    knownRoutes: ['/chat', '/chat/channels', '/chat/search', '/chat/admin'],
  },
  'operational-records': {
    moduleKey: 'operational-records',
    shortLabelFa: 'سوابق عملیاتی',
    iconKey: 'folderCog',
    rootPath: '/operational-records',
    capabilityCategory: 'operations_finance',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 11,
    knownRoutes: [
      '/operational-records',
      '/operational-records/registries',
      '/operational-records/intake',
      '/operational-records/reports',
    ],
  },
  goals: {
    moduleKey: 'goals',
    shortLabelFa: 'اهداف',
    iconKey: 'target',
    rootPath: '/goals',
    capabilityCategory: 'planning',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 12,
    knownRoutes: [
      '/goals',
      '/goals/planning',
      '/goals/okrs',
      '/goals/execution',
      '/goals/reports',
      '/goals/admin',
    ],
  },
  habits: {
    moduleKey: 'habits',
    shortLabelFa: 'عادت‌ها',
    iconKey: 'flame',
    rootPath: '/habits',
    capabilityCategory: 'planning',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 13,
    knownRoutes: [
      '/habits',
      '/habits/directory',
      '/habits/tracking',
      '/habits/programs',
      '/habits/reports',
      '/habits/admin',
    ],
  },
  dam: {
    moduleKey: 'dam',
    shortLabelFa: 'دارایی دیجیتال',
    iconKey: 'fileImage',
    rootPath: '/dam',
    capabilityCategory: 'knowledge_content',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 14,
    knownRoutes: ['/dam', '/dam/organize', '/dam/governance', '/dam/usage', '/dam/reports'],
  },
  content: {
    moduleKey: 'content',
    shortLabelFa: 'محتوا',
    iconKey: 'fileText',
    rootPath: '/content',
    capabilityCategory: 'knowledge_content',
    shellTier: 'full',
    pilotMigrated: false,
    defaultRailPriority: 15,
    knownRoutes: [
      '/content',
      '/content/ideas',
      '/content/workflow',
      '/content/calendar',
      '/content/publications',
      '/content/reports',
    ],
  },
  procurement: {
    moduleKey: 'procurement',
    shortLabelFa: 'تدارکات',
    iconKey: 'shoppingCart',
    rootPath: '/procurement',
    capabilityCategory: 'operations_finance',
    shellTier: 'lightweight',
    pilotMigrated: false,
    defaultRailPriority: 16,
    knownRoutes: ['/procurement'],
  },
  campaigns: {
    moduleKey: 'campaigns',
    shortLabelFa: 'کمپین‌ها',
    iconKey: 'target',
    rootPath: '/campaigns',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: false,
    defaultRailPriority: 17,
    knownRoutes: ['/campaigns'],
  },
  forms: {
    moduleKey: 'forms',
    shortLabelFa: 'فرم‌ساز',
    iconKey: 'clipboard',
    rootPath: '/forms',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: false,
    defaultRailPriority: 18,
    knownRoutes: ['/forms', '/registrations'],
  },
  surveys: {
    moduleKey: 'surveys',
    shortLabelFa: 'نظرسنجی‌ها',
    iconKey: 'barChart',
    rootPath: '/surveys',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: false,
    defaultRailPriority: 19,
    knownRoutes: ['/surveys'],
  },
  events: {
    moduleKey: 'events',
    shortLabelFa: 'رویدادها',
    iconKey: 'calendar',
    rootPath: '/events',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: false,
    defaultRailPriority: 20,
    knownRoutes: ['/events'],
  },
  competitions: {
    moduleKey: 'competitions',
    shortLabelFa: 'مسابقات',
    iconKey: 'flame',
    rootPath: '/competitions',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: false,
    defaultRailPriority: 21,
    knownRoutes: ['/competitions'],
  },
  challenges: {
    moduleKey: 'challenges',
    shortLabelFa: 'چالش‌ها',
    iconKey: 'activity',
    rootPath: '/challenges',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: false,
    defaultRailPriority: 22,
    knownRoutes: ['/challenges'],
  },
};

export function normalizeModuleKey(moduleKey: string): string {
  return moduleKey === 'operational_records' ? 'operational-records' : moduleKey;
}

export function getModuleShellDescriptor(moduleKey: string): ModuleShellDescriptor | null {
  const normalized = normalizeModuleKey(moduleKey);
  return MODULE_SHELL_CATALOG[normalized] ?? null;
}

/**
 * Resolves the active module key for a given pathname inside the Workspace environment.
 * Supports both canonical module routes (`/crm/*`) and workspace-scoped module URLs
 * (`/workspaces/:workspaceId/modules/:moduleSlug`) ONLY when `:workspaceId` matches
 * the active workspace.
 */
export function resolveActiveWorkspaceModuleKey(params: {
  pathname: string;
  activeWorkspace: Workspace;
  registeredModules?: readonly RegisteredModule[];
}): string | null {
  const { pathname, activeWorkspace, registeredModules = REGISTERED_MODULES_CATALOG } = params;
  if (resolveOperationalEnvironment(pathname) !== 'workspace') {
    return null;
  }

  const directKey = resolveModuleKeyForPath(pathname);
  if (directKey) return normalizeModuleKey(directKey);

  const wsModuleMatch = /^\/workspaces\/([^/]+)\/modules\/([^/]+)/.exec(pathname);
  if (wsModuleMatch) {
    const [, routeWsId, slug] = wsModuleMatch;
    if (routeWsId !== activeWorkspace.id) return null;
    const mod = registeredModules.find((m) => m.routeSlug === slug);
    return mod ? normalizeModuleKey(mod.key) : null;
  }

  return null;
}

export function makeModuleMemoryKey(workspaceId: string, moduleKey: string): string {
  return `${workspaceId}:${normalizeModuleKey(moduleKey)}`;
}

/**
 * Validates whether a pathname is a safe, authorized destination for `moduleKey`
 * inside `workspace`. Always revalidates entitlement, activation, and permission.
 */
export function isAuthorizedRouteForModule(params: {
  moduleKey: string;
  pathname: string;
  workspace: Workspace;
  registeredModules?: readonly RegisteredModule[];
}): boolean {
  const {
    moduleKey,
    pathname,
    workspace,
    registeredModules = REGISTERED_MODULES_CATALOG,
  } = params;
  const normalized = normalizeModuleKey(moduleKey);
  if (
    !isModuleAvailableInWorkspace({
      moduleKey: normalized,
      workspace,
      registeredModules,
    })
  ) {
    return false;
  }
  const desc = getModuleShellDescriptor(normalized);
  if (!desc) return false;
  return desc.knownRoutes.includes(pathname);
}

/**
 * Records a visited route for `(workspaceId, moduleKey)` ONLY if the route is a
 * verified authorized destination for that module in that workspace.
 */
export function recordValidModuleRoute(params: {
  pathname: string;
  workspace: Workspace;
  registeredModules?: readonly RegisteredModule[];
  currentMap: Record<string, string>;
}): Record<string, string> {
  const {
    pathname,
    workspace,
    registeredModules = REGISTERED_MODULES_CATALOG,
    currentMap,
  } = params;

  const moduleKey = resolveModuleKeyForPath(pathname);
  if (!moduleKey) return currentMap;
  const normalized = normalizeModuleKey(moduleKey);

  if (
    !isAuthorizedRouteForModule({
      moduleKey: normalized,
      pathname,
      workspace,
      registeredModules,
    })
  ) {
    return currentMap;
  }

  const key = makeModuleMemoryKey(workspace.id, normalized);
  if (currentMap[key] === pathname) return currentMap;
  return {
    ...currentMap,
    [key]: pathname,
  };
}

/**
 * Resolves the safest entry path for entering `moduleKey` in `workspace`:
 * 1. Revalidates module availability (entitled + activated + verified permission).
 *    Returns `null` if unavailable/unauthorized.
 * 2. Restores last visited route ONLY if it still belongs to `moduleKey` and passes
 *    strict revalidation for this workspace.
 * 3. Falls back cleanly to the module's canonical rootPath.
 */
export function resolveSafeModuleEntryPath(params: {
  moduleKey: string;
  workspace: Workspace;
  registeredModules?: readonly RegisteredModule[];
  lastVisitedMap?: Readonly<Record<string, string>>;
}): string | null {
  const {
    moduleKey,
    workspace,
    registeredModules = REGISTERED_MODULES_CATALOG,
    lastVisitedMap = {},
  } = params;
  const normalized = normalizeModuleKey(moduleKey);
  const desc = getModuleShellDescriptor(normalized);
  if (!desc) return null;

  if (
    !isModuleAvailableInWorkspace({
      moduleKey: normalized,
      workspace,
      registeredModules,
    })
  ) {
    return null;
  }

  const remembered = lastVisitedMap[makeModuleMemoryKey(workspace.id, normalized)];
  if (
    remembered &&
    isAuthorizedRouteForModule({
      moduleKey: normalized,
      pathname: remembered,
      workspace,
      registeredModules,
    })
  ) {
    return remembered;
  }

  return desc.rootPath;
}

/**
 * Builds the task-oriented Level 3 local navigation model for the CRM pilot module.
 * Grounded strictly in the 10 verified real CRM routes in `src/App.tsx`.
 * Zero invented pages, zero non-CRM modules, natural Persian labels without English acronyms.
 */
function buildCrmPilotGroups(): RegistryNavGroup[] {
  return [
    {
      id: 'crm_overview_group',
      label: 'نمای کلی و کارتابل',
      environment: 'workspace',
      sectionId: 'crm_local',
      sectionLabel: 'ارتباط با مشتریان',
      iconKey: 'layoutDashboard',
      defaultPath: '/crm',
      moduleKey: 'crm',
      items: [
        {
          label: 'نمای کلی و کارتابل فروش',
          to: '/crm',
          end: true,
          moduleKey: 'crm',
          keywords: ['crm', 'نمای کلی', 'کارتابل فروش', 'داشبورد مشتری'],
        },
      ],
    },
    {
      id: 'crm_customers_group',
      label: 'مشتریان و ارتباطات',
      environment: 'workspace',
      sectionId: 'crm_local',
      sectionLabel: 'ارتباط با مشتریان',
      iconKey: 'users',
      defaultPath: '/crm/customers',
      moduleKey: 'crm',
      items: [
        {
          label: 'مخاطبان و شرکت‌ها',
          to: '/crm/customers',
          end: true,
          moduleKey: 'crm',
          keywords: ['contacts', 'accounts', 'customer', 'مشتری', 'مشتریان', 'مخاطبان', 'شرکت‌ها', 'ادغام'],
        },
        {
          label: 'فعالیت‌ها و پیگیری‌ها',
          to: '/crm/activities',
          end: true,
          moduleKey: 'crm',
          keywords: ['activities', 'follow-up', 'فعالیت‌ها', 'پیگیری', 'تماس'],
        },
        {
          label: 'پرونده‌های خدمات مشتری',
          to: '/crm/service-cases',
          end: true,
          moduleKey: 'crm',
          keywords: ['cases', 'service', 'خدمات مشتری', 'پرونده', 'شکایات'],
        },
      ],
    },
    {
      id: 'crm_sales_group',
      label: 'فروش و معاملات',
      environment: 'workspace',
      sectionId: 'crm_local',
      sectionLabel: 'ارتباط با مشتریان',
      iconKey: 'handshake',
      defaultPath: '/crm/leads',
      moduleKey: 'crm',
      items: [
        {
          label: 'سرنخ‌ها و صلاحیت‌سنجی',
          to: '/crm/leads',
          end: true,
          moduleKey: 'crm',
          keywords: ['leads', 'qualification', 'سرنخ‌ها', 'صلاحیت‌سنجی'],
        },
        {
          label: 'فرصت‌ها و جریان فروش',
          to: '/crm/opportunities',
          end: true,
          moduleKey: 'crm',
          keywords: ['pipeline', 'opportunities', 'deals', 'پایپ‌لاین', 'فرصت‌های فروش', 'جریان فروش'],
        },
        {
          label: 'پیشنهادهای فروش',
          to: '/crm/proposals',
          end: true,
          moduleKey: 'crm',
          keywords: ['proposals', 'quotes', 'پیشنهاد فروش', 'پیش‌فاکتور'],
        },
      ],
    },
    {
      id: 'crm_marketing_group',
      label: 'بازاریابی و جذب',
      environment: 'workspace',
      sectionId: 'crm_local',
      sectionLabel: 'ارتباط با مشتریان',
      iconKey: 'target',
      defaultPath: '/crm/marketing',
      moduleKey: 'crm',
      items: [
        {
          label: 'بازاریابی و دسته‌بندی مخاطبان',
          to: '/crm/marketing',
          end: true,
          moduleKey: 'crm',
          keywords: ['marketing', 'segments', 'بازاریابی', 'دسته‌بندی مخاطبان'],
        },
      ],
    },
    {
      id: 'crm_analytics_admin_group',
      label: 'گزارش‌ها و تنظیمات',
      environment: 'workspace',
      sectionId: 'crm_local',
      sectionLabel: 'ارتباط با مشتریان',
      iconKey: 'barChart',
      defaultPath: '/crm/reports',
      moduleKey: 'crm',
      items: [
        {
          label: 'گزارش‌ها و اهداف فروش',
          to: '/crm/reports',
          end: true,
          moduleKey: 'crm',
          keywords: ['reports', 'targets', 'forecast', 'گزارش فروش', 'اهداف فروش'],
        },
        {
          label: 'تنظیمات و قواعد ارتباط با مشتریان',
          to: '/crm/admin',
          end: true,
          moduleKey: 'crm',
          keywords: ['settings', 'rules', 'audit', 'تنظیمات', 'قواعد', 'ممیزی'],
        },
      ],
    },
  ];
}

function buildCrmCrossModuleLinks(params: {
  workspace: Workspace;
  registeredModules: readonly RegisteredModule[];
}): ModuleCrossLink[] {
  const { workspace, registeredModules } = params;
  const hasMod = (key: string) =>
    isModuleAvailableInWorkspace({ moduleKey: key, workspace, registeredModules });

  const links: ModuleCrossLink[] = [];
  if (hasMod('finance')) {
    links.push({
      id: 'crm-cross-finance',
      label: 'حساب‌های دریافتنی و فاکتورها',
      description: 'پیگیری فاکتورهای درخواست‌شده از پیشنهادهای تأییدشده',
      to: '/finance/receivables',
      iconKey: 'wallet',
      moduleKey: 'finance',
    });
  }
  if (hasMod('tasks')) {
    links.push({
      id: 'crm-cross-tasks',
      label: 'کارتابل وظایف فضا',
      description: 'هماهنگی پیگیری‌های فروش و اجرایی در کارتابل تیم',
      to: '/tasks',
      iconKey: 'clipboard',
      moduleKey: 'tasks',
    });
  }
  if (hasMod('campaigns')) {
    links.push({
      id: 'crm-cross-campaigns',
      label: 'مدیریت کمپین‌ها',
      description: 'مشاهده کمپین‌ها و ورودی‌های متصل به مخاطبان',
      to: '/campaigns',
      iconKey: 'target',
      moduleKey: 'campaigns',
    });
  }
  return links;
}

function buildCrmPrimaryCtaAndActions(params: {
  workspace: Workspace;
  registeredModules: readonly RegisteredModule[];
}): { primaryCta: ContextualPrimaryCta; quickActions: ContextualQuickAction[] } {
  const { workspace, registeredModules } = params;
  const isReadOnlyOverQuota = workspace.status === 'read_only_over_quota';
  const hasMod = (key: string) =>
    isModuleAvailableInWorkspace({ moduleKey: key, workspace, registeredModules });

  const actions: ContextualQuickAction[] = [
    {
      id: 'crm-qa-customers',
      label: 'مخاطبان و شرکت‌ها',
      description: 'جستجو، ثبت یا بررسی پرونده ۳۶۰ مشتریان',
      to: '/crm/customers',
      iconKey: 'users',
    },
    {
      id: 'crm-qa-leads',
      label: 'سرنخ‌ها و صلاحیت‌سنجی',
      description: 'بررسی سرنخ‌های جدید و تبدیل به فرصت فروش',
      to: '/crm/leads',
      iconKey: 'target',
    },
    {
      id: 'crm-qa-proposals',
      label: 'پیشنهادهای فروش',
      description: 'تنظیم پیشنهاد قیمت، بازنگری و ارسال به مالی',
      to: '/crm/proposals',
      iconKey: 'fileText',
    },
    {
      id: 'crm-qa-activities',
      label: 'فعالیت‌ها و پیگیری‌های معوق',
      description: 'ثبت تماس، جلسه و پیگیری‌های امروز',
      to: '/crm/activities',
      iconKey: 'activity',
    },
    {
      id: 'crm-qa-cases',
      label: 'پرونده‌های خدمات مشتری',
      description: 'پیگیری درخواست‌ها و شکایات مشتریان',
      to: '/crm/service-cases',
      iconKey: 'inbox',
    },
  ];

  if (hasMod('finance') && !isReadOnlyOverQuota) {
    actions.push({
      id: 'crm-qa-finance-receivables',
      label: 'دریافتنی‌ها و فاکتورهای مالی',
      description: 'رفتن به بخش مالی برای فاکتورهای فروش متصل',
      to: '/finance/receivables',
      iconKey: 'wallet',
    });
  }

  const primaryCta: ContextualPrimaryCta = isReadOnlyOverQuota
    ? {
        label: 'بررسی وضعیت سهمیه فضا',
        to:
          workspace.ownerType === 'organization'
            ? `/organizations/${workspace.ownerId}/billing/plans`
            : '/billing/plans',
        iconKey: 'creditCard',
        menuTitle: 'اقدامات ارتباط با مشتریان',
        menuSubtitle: 'حالت فقط‌خواندنی',
        targetShell: workspace.ownerType === 'organization' ? 'organization' : 'workspace',
        targetOrganizationId:
          workspace.ownerType === 'organization' ? workspace.ownerId : undefined,
      }
    : {
        label: 'فرصت‌ها و جریان فروش',
        to: '/crm/opportunities',
        iconKey: 'handshake',
        menuTitle: 'اقدامات سریع ارتباط با مشتریان',
        menuSubtitle: workspace.name,
      };

  return { primaryCta, quickActions: actions.slice(0, 6) };
}

/**
 * Resolves the Level 3 Active Module Shell when the user is inside a pilot-migrated
 * module (currently ONLY `crm`) AND that module is authorized, entitled, and active
 * in `activeWorkspace`.
 *
 * Returns `null` when:
 * - In Platform or Organization environments
 * - In non-pilot modules (Projects, Finance, HRM, etc. keep existing Phase 01/02 navigation)
 * - In Workspace Home (`/dashboard`), Account Center (`/`), or workspace settings
 * - When CRM is inactive, unentitled, or permission-denied (so route guard takes over cleanly!)
 */
export function resolveActiveModuleShell(params: {
  pathname: string;
  activeWorkspace: Workspace;
  registeredModules?: readonly RegisteredModule[];
}): ActiveModuleShellModel | null {
  const {
    pathname,
    activeWorkspace,
    registeredModules = REGISTERED_MODULES_CATALOG,
  } = params;

  const moduleKey = resolveActiveWorkspaceModuleKey({
    pathname,
    activeWorkspace,
    registeredModules,
  });
  if (!moduleKey) return null;

  const descriptor = getModuleShellDescriptor(moduleKey);
  if (!descriptor || !descriptor.pilotMigrated) return null;

  // CRITICAL SECURITY CHECK: reuse single authoritative availability guard
  if (
    !isModuleAvailableInWorkspace({
      moduleKey,
      workspace: activeWorkspace,
      registeredModules,
    })
  ) {
    return null;
  }

  // Pilot implementation: CRM
  if (moduleKey === 'crm') {
    const groups = buildCrmPilotGroups();
    const { primaryCta, quickActions } = buildCrmPrimaryCtaAndActions({
      workspace: activeWorkspace,
      registeredModules,
    });
    const crossModuleLinks = buildCrmCrossModuleLinks({
      workspace: activeWorkspace,
      registeredModules,
    });

    const allItems: RegistryNavItem[] = groups.flatMap((g) => g.items);
    const normalizedPath = pathname.startsWith('/workspaces/') ? '/crm' : pathname;
    const matchedItem =
      allItems.find((i) => i.to === normalizedPath) ??
      allItems.find((i) => i.to === '/crm')!;

    return {
      moduleKey: 'crm',
      titleFa: 'ارتباط با مشتریان',
      shortLabelFa: 'مشتریان و فروش',
      subtitleFa: 'فروش، مخاطبان و خدمات',
      iconKey: 'handshake',
      rootPath: '/crm',
      shellTier: 'full',
      groups,
      primaryCta,
      quickActions,
      crossModuleLinks,
      activeItemPath: matchedItem.to,
      activeItemLabel: matchedItem.label,
    };
  }

  return null;
}

/**
 * Builds the Level 2 compact right-side Module Rail model inside the Workspace environment.
 * Returns `null` in Platform and Organization operational environments.
 */
export function buildModuleRailModel(params: {
  pathname: string;
  activeWorkspace: Workspace;
  registeredModules?: readonly RegisteredModule[];
  pinnedModuleKeys: readonly string[] | null;
  lastVisitedMap?: Readonly<Record<string, string>>;
}): ModuleRailModel | null {
  const {
    pathname,
    activeWorkspace,
    registeredModules = REGISTERED_MODULES_CATALOG,
    pinnedModuleKeys,
    lastVisitedMap = {},
  } = params;

  if (resolveOperationalEnvironment(pathname) !== 'workspace') {
    return null;
  }

  const activeModuleKey = resolveActiveWorkspaceModuleKey({
    pathname,
    activeWorkspace,
    registeredModules,
  });

  const activeAvailableModules = registeredModules
    .filter((mod) =>
      isModuleAvailableInWorkspace({
        moduleKey: mod.key,
        workspace: activeWorkspace,
        registeredModules,
      })
    )
    .map((mod) => ({
      mod,
      desc: getModuleShellDescriptor(mod.key),
    }))
    .filter(
      (entry): entry is { mod: RegisteredModule; desc: ModuleShellDescriptor } =>
        entry.desc !== null
    )
    .sort((a, b) => a.desc.defaultRailPriority - b.desc.defaultRailPriority);

  const availableByKey = new Map(activeAvailableModules.map((e) => [e.mod.key, e]));

  let selectedKeys: string[];
  if (pinnedModuleKeys !== null) {
    selectedKeys = [];
    const seen = new Set<string>();
    for (const rawKey of pinnedModuleKeys) {
      const key = normalizeModuleKey(rawKey);
      if (seen.has(key) || !availableByKey.has(key)) continue;
      seen.add(key);
      selectedKeys.push(key);
      if (selectedKeys.length >= MAX_RAIL_PINNED_MODULES) break;
    }
  } else {
    selectedKeys = activeAvailableModules
      .slice(0, DEFAULT_RAIL_VISIBLE_COUNT)
      .map((e) => e.mod.key);
  }

  const toRailItem = (key: string, isPinned: boolean, isTransient: boolean): ModuleRailItem | null => {
    const entry = availableByKey.get(key);
    if (!entry) return null;
    const targetPath =
      resolveSafeModuleEntryPath({
        moduleKey: key,
        workspace: activeWorkspace,
        registeredModules,
        lastVisitedMap,
      }) ?? entry.desc.rootPath;

    return {
      moduleKey: key,
      titleFa: entry.mod.titleFa,
      shortLabelFa: entry.desc.shortLabelFa,
      iconKey: entry.desc.iconKey,
      targetPath,
      rootPath: entry.desc.rootPath,
      isActive: activeModuleKey === key,
      isPinned,
      isTransient,
      pilotMigrated: entry.desc.pilotMigrated,
      shellTier: entry.desc.shellTier,
    };
  };

  const pinnedModules = selectedKeys
    .map((key) => toRailItem(key, true, false))
    .filter((item): item is ModuleRailItem => item !== null);

  const isActiveAlreadyPinned =
    activeModuleKey !== null && pinnedModules.some((m) => m.moduleKey === activeModuleKey);

  const transientActiveModule =
    activeModuleKey && !isActiveAlreadyPinned && availableByKey.has(activeModuleKey)
      ? toRailItem(activeModuleKey, false, true)
      : null;

  const canManageModules = hasVerifiedPermission(
    activeWorkspace.myWorkspacePermissions,
    'workspace',
    'workspace.modules.manage'
  );

  return {
    workspaceId: activeWorkspace.id,
    workspaceName: activeWorkspace.name,
    homeItem: {
      id: 'workspace-home',
      label: 'خانه فضای کاری',
      to: '/dashboard',
      iconKey: 'layoutDashboard',
      isActive: pathname === '/dashboard',
    },
    pinnedModules,
    transientActiveModule,
    totalActiveModules: activeAvailableModules.length,
    totalEntitledModules: activeWorkspace.entitledModuleKeys.length,
    canManageModules,
  };
}

/**
 * Builds the unified Level 2 All Modules Launcher model for the active workspace.
 * - Reuses centralized permission, activation, and subscription entitlement checks.
 * - Never generates clickable module entry paths for inactive, plan-locked, or
 *   permission-denied modules.
 */
export function buildModuleLauncherModel(params: {
  pathname: string;
  query: string;
  filterMode: ModuleLauncherFilterMode;
  activeWorkspace: Workspace;
  organizations: readonly Organization[];
  registeredModules?: readonly RegisteredModule[];
  pinnedModuleKeys: readonly string[] | null;
  lastVisitedMap?: Readonly<Record<string, string>>;
}): ModuleLauncherModel {
  const {
    pathname,
    query,
    filterMode,
    activeWorkspace,
    organizations,
    registeredModules = REGISTERED_MODULES_CATALOG,
    pinnedModuleKeys,
    lastVisitedMap = {},
  } = params;

  const canManageModules = hasVerifiedPermission(
    activeWorkspace.myWorkspacePermissions,
    'workspace',
    'workspace.modules.manage'
  );

  const activeModuleKey = resolveActiveWorkspaceModuleKey({
    pathname,
    activeWorkspace,
    registeredModules,
  });

  // Determine effective pinned set (consistent with rail)
  const railModel = buildModuleRailModel({
    pathname: '/dashboard',
    activeWorkspace,
    registeredModules,
    pinnedModuleKeys,
    lastVisitedMap,
  });
  const effectivePinnedSet = new Set(railModel?.pinnedModules.map((m) => m.moduleKey) ?? []);

  // Determine whether user can open billing plans for locked modules
  let upgradePlansAction: {
    path: string;
    targetShell: 'workspace' | 'organization';
    targetOrgId?: string;
  } | null = null;
  if (activeWorkspace.ownerType === 'personal') {
    upgradePlansAction = {
      path: '/billing/plans',
      targetShell: 'workspace',
    };
  } else {
    const ownerOrg = organizations.find((o) => o.id === activeWorkspace.ownerId);
    if (
      ownerOrg &&
      hasVerifiedPermission(ownerOrg.myPermissions, 'organization', 'organization.billing.view')
    ) {
      upgradePlansAction = {
        path: `/organizations/${ownerOrg.id}/billing/plans`,
        targetShell: 'organization',
        targetOrgId: ownerOrg.id,
      };
    }
  }

  const counts = {
    active: 0,
    inactiveEntitled: 0,
    lockedByPlan: 0,
    permissionDenied: 0,
    availableTotal: 0,
    unavailableTotal: 0,
  };

  const q = normalizeSearchText(query);
  const allItems: ModuleLauncherItem[] = [];

  for (const mod of registeredModules) {
    const desc = getModuleShellDescriptor(mod.key);
    if (!desc) continue;

    const isEntitled = activeWorkspace.entitledModuleKeys.includes(mod.key);
    const isActivated = activeWorkspace.activatedModuleKeys.includes(mod.key);
    const hasPerm = hasVerifiedPermission(
      activeWorkspace.myWorkspacePermissions,
      'workspace',
      mod.requiredPermission
    );

    let lifecycle: ModuleLauncherLifecycle;
    let statusLabelFa: string;
    let canOpen = false;
    let canPin = false;
    let targetPath: string | null = null;
    let actionLabelFa: string | undefined;
    let actionPath: string | undefined;
    let actionTargetShell: 'workspace' | 'organization' | undefined;
    let actionTargetOrganizationId: string | undefined;

    if (!isEntitled) {
      lifecycle = 'locked_by_plan';
      statusLabelFa = 'خارج از طرح اشتراک';
      counts.lockedByPlan += 1;
      counts.unavailableTotal += 1;
      if (upgradePlansAction) {
        actionLabelFa = 'بررسی طرح‌ها';
        actionPath = upgradePlansAction.path;
        actionTargetShell = upgradePlansAction.targetShell;
        actionTargetOrganizationId = upgradePlansAction.targetOrgId;
      }
    } else if (!hasPerm) {
      lifecycle = 'permission_denied';
      statusLabelFa = 'محدود به مجوز نقش';
      counts.permissionDenied += 1;
      counts.unavailableTotal += 1;
    } else if (!isActivated) {
      lifecycle = 'inactive_entitled';
      statusLabelFa = 'آماده فعال‌سازی';
      counts.inactiveEntitled += 1;
      counts.availableTotal += 1;
      if (canManageModules) {
        actionLabelFa = 'فعال‌سازی در کنسول فضا';
        actionPath = `/workspaces/${activeWorkspace.id}`;
        actionTargetShell = 'workspace';
      }
    } else {
      lifecycle = 'active';
      statusLabelFa = 'فعال';
      canOpen = true;
      canPin = true;
      targetPath = resolveSafeModuleEntryPath({
        moduleKey: mod.key,
        workspace: activeWorkspace,
        registeredModules,
        lastVisitedMap,
      });
      counts.active += 1;
      counts.availableTotal += 1;
    }

    const matchesFilter =
      filterMode === 'active'
        ? lifecycle === 'active'
        : filterMode === 'available'
          ? lifecycle === 'active' || lifecycle === 'inactive_entitled'
          : lifecycle === 'locked_by_plan' || lifecycle === 'permission_denied';

    if (!matchesFilter) continue;

    const catMeta = MODULE_CAPABILITY_CATEGORIES.find((c) => c.id === desc.capabilityCategory);
    if (q) {
      const haystack = normalizeSearchText(
        [
          mod.titleFa,
          desc.shortLabelFa,
          mod.titleEn,
          mod.summary,
          catMeta?.labelFa ?? '',
          statusLabelFa,
        ].join(' ')
      );
      if (!haystack.includes(q)) continue;
    }

    allItems.push({
      moduleKey: mod.key,
      titleFa: mod.titleFa,
      shortLabelFa: desc.shortLabelFa,
      titleEn: mod.titleEn,
      summary: mod.summary,
      iconKey: desc.iconKey,
      capabilityCategory: desc.capabilityCategory,
      shellTier: desc.shellTier,
      pilotMigrated: desc.pilotMigrated,
      lifecycle,
      statusLabelFa,
      canOpen,
      canPin,
      isPinned: canPin && effectivePinnedSet.has(mod.key),
      isActiveRoute: canOpen && activeModuleKey === mod.key,
      targetPath,
      actionLabelFa,
      actionPath,
      actionTargetShell,
      actionTargetOrganizationId,
    });
  }

  const groups: ModuleLauncherCategoryGroup[] = MODULE_CAPABILITY_CATEGORIES.map((category) => ({
    category,
    items: allItems
      .filter((item) => item.capabilityCategory === category.id)
      .sort((a, b) => {
        // Active first, then inactive_entitled, then default priority
        const rank = (l: ModuleLauncherLifecycle) =>
          l === 'active' ? 0 : l === 'inactive_entitled' ? 1 : l === 'locked_by_plan' ? 2 : 3;
        const diff = rank(a.lifecycle) - rank(b.lifecycle);
        if (diff !== 0) return diff;
        const da = getModuleShellDescriptor(a.moduleKey)?.defaultRailPriority ?? 99;
        const db = getModuleShellDescriptor(b.moduleKey)?.defaultRailPriority ?? 99;
        return da - db;
      }),
  })).filter((g) => g.items.length > 0);

  return {
    workspaceId: activeWorkspace.id,
    workspaceName: activeWorkspace.name,
    canManageModules,
    groups,
    counts,
    totalMatched: allItems.length,
  };
}

/**
 * Toggles pinning of an authorized active module on the Level 2 rail.
 * Enforces MAX_RAIL_PINNED_MODULES cap and prevents pinning unauthorized modules.
 */
export function togglePinnedModuleKey(params: {
  moduleKey: string;
  currentPinnedKeys: readonly string[] | null;
  activeWorkspace: Workspace;
  registeredModules?: readonly RegisteredModule[];
}): { nextPinnedKeys: string[]; changed: boolean; reason?: string } {
  const {
    moduleKey,
    currentPinnedKeys,
    activeWorkspace,
    registeredModules = REGISTERED_MODULES_CATALOG,
  } = params;

  const normalized = normalizeModuleKey(moduleKey);
  if (
    !isModuleAvailableInWorkspace({
      moduleKey: normalized,
      workspace: activeWorkspace,
      registeredModules,
    })
  ) {
    return {
      nextPinnedKeys: [...(currentPinnedKeys ?? [])],
      changed: false,
      reason: 'فقط ماژول‌های فعال و مجاز در این فضای کاری قابل سنجاق کردن هستند.',
    };
  }

  // Materialize current effective list if still using defaults
  const baseRail = buildModuleRailModel({
    pathname: '/dashboard',
    activeWorkspace,
    registeredModules,
    pinnedModuleKeys: currentPinnedKeys,
  });
  const baseList =
    currentPinnedKeys !== null
      ? currentPinnedKeys.map(normalizeModuleKey)
      : (baseRail?.pinnedModules.map((m) => m.moduleKey) ?? []);

  if (baseList.includes(normalized)) {
    return {
      nextPinnedKeys: baseList.filter((k) => k !== normalized),
      changed: true,
    };
  }

  // Count how many pins are visible in this workspace to enforce clean rail cap
  const visibleCountInWorkspace = baseList.filter((k) =>
    isModuleAvailableInWorkspace({
      moduleKey: k,
      workspace: activeWorkspace,
      registeredModules,
    })
  ).length;

  if (visibleCountInWorkspace >= MAX_RAIL_PINNED_MODULES) {
    return {
      nextPinnedKeys: baseList,
      changed: false,
      reason: `حداکثر ${toPersianDigits(MAX_RAIL_PINNED_MODULES)} ماژول هم‌زمان می‌تواند در نوار کناری سنجاق شود.`,
    };
  }

  return {
    nextPinnedKeys: [...baseList, normalized],
    changed: true,
  };
}

/**
 * Produces contextual 3-level breadcrumbs when inside an active pilot module shell:
 * Workspace (/dashboard) > Active Module (/crm) > Active Page
 * Otherwise preserves the existing Phase 01/02 breadcrumbs unchanged.
 */
export function resolveModularBreadcrumbs(params: {
  pathname: string;
  activeWorkspace: Workspace;
  activeModuleShell: ActiveModuleShellModel | null;
  fallbackBreadcrumbs: readonly ContextualBreadcrumb[];
  registeredModules?: readonly RegisteredModule[];
}): ContextualBreadcrumb[] {
  const {
    pathname,
    activeWorkspace,
    activeModuleShell,
    fallbackBreadcrumbs,
    registeredModules = REGISTERED_MODULES_CATALOG,
  } = params;

  if (!activeModuleShell) {
    // Ensure invalid workspace URLs stay explicit
    const wsIdInPath = extractWorkspaceIdFromPath(pathname);
    if (wsIdInPath && wsIdInPath !== activeWorkspace.id) {
      return [...fallbackBreadcrumbs];
    }
    // If user deep-links into an inactive/unauthorized module route, anchor breadcrumbs
    // to the active workspace and avoid leaking internal admin sub-page titles.
    const rawModuleKey = resolveActiveWorkspaceModuleKey({
      pathname,
      activeWorkspace,
      registeredModules,
    });
    if (
      rawModuleKey &&
      !isModuleAvailableInWorkspace({
        moduleKey: rawModuleKey,
        workspace: activeWorkspace,
        registeredModules,
      })
    ) {
      const regMod = registeredModules.find((m) => normalizeModuleKey(m.key) === rawModuleKey);
      return [
        { label: activeWorkspace.name, to: '/dashboard' },
        { label: regMod?.titleFa ?? 'دسترسی محدودشده' },
      ];
    }
    return [...fallbackBreadcrumbs];
  }

  return [
    { label: activeWorkspace.name, to: '/dashboard' },
    { label: activeModuleShell.titleFa, to: activeModuleShell.rootPath },
    { label: activeModuleShell.activeItemLabel },
  ];
}
