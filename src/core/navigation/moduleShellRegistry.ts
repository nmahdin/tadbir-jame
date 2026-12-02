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
 * Unified Modular Workspace Navigation Registry (All 30 Modules)
 * --------------------------------------------------------------
 * Single reusable module-shell architecture layered directly on top of
 * `navigationRegistry.ts`. Every registered module across Commerce, Finance,
 * CRM, Planning, Knowledge, and Engagement uses the exact same calm,
 * low-cognitive-load local shell with strict permission & entitlement gating.
 */

export type ModuleShellTier = 'full' | 'lightweight' | 'shared_service';

export type ModuleCapabilityCategoryId =
  | 'commerce'
  | 'operations_finance'
  | 'customers_growth'
  | 'planning'
  | 'knowledge_content';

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

export const MAX_RAIL_PINNED_MODULES = 7;
export const DEFAULT_RAIL_VISIBLE_COUNT = 6;
export const PINNED_MODULES_STORAGE_KEY = 'tadbir_pinned_modules_v2';
export const MODULE_LAST_ROUTE_STORAGE_KEY = 'tadbir_module_last_route_v2';

export const MODULE_CAPABILITY_CATEGORIES: readonly ModuleCapabilityCategory[] = [
  {
    id: 'commerce',
    labelFa: 'فروش، کالا و انبار',
    descriptionFa: 'فاکتورها، محصولات، قیمت‌گذاری، موجودی انبار، خرید و اشخاص',
  },
  {
    id: 'operations_finance',
    labelFa: 'مالی، منابع انسانی و عملیات',
    descriptionFa: 'حسابداری، خزانه، تدارکات، منابع انسانی، گردش کار و عملیات کسب‌وکار',
  },
  {
    id: 'customers_growth',
    labelFa: 'مشتریان، رشد و تحلیل',
    descriptionFa: 'ارتباط با مشتریان، هوش تجاری، کمپین‌ها، فرم‌ها، رویدادها و نظرسنجی‌ها',
  },
  {
    id: 'planning',
    labelFa: 'برنامه‌ریزی و اجرا',
    descriptionFa: 'پروژه‌ها، وظایف، تقویم، جلسات، اهداف و عادت‌ها',
  },
  {
    id: 'knowledge_content',
    labelFa: 'محتوا، رسانه و گفتگو',
    descriptionFa: 'فروشگاه و رسانه، استودیو محتوا، دارایی دیجیتال، یادداشت‌ها و گفتگو',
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
  // Commerce & Storefront ERP (First-class)
  sales: {
    moduleKey: 'sales',
    shortLabelFa: 'فروش و فاکتور',
    iconKey: 'receipt',
    rootPath: '/sales/invoices',
    capabilityCategory: 'commerce',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 1,
    knownRoutes: [
      '/store-overview',
      '/sales/invoices',
      '/sales/invoices/new',
      '/sales/orders',
      '/sales/wholesale',
      '/sales/proformas',
      '/sales/returns',
      '/sales/b2b-pipeline',
      '/sales/b2b-portal',
      '/sales/restock-reminders',
      '/sales/consignment',
    ],
  },
  catalog: {
    moduleKey: 'catalog',
    shortLabelFa: 'محصولات',
    iconKey: 'package',
    rootPath: '/products',
    capabilityCategory: 'commerce',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 2,
    knownRoutes: [
      '/products',
      '/products/new',
      '/categories',
      '/products/bundles',
      '/products/catalogs',
      '/products/quality-audit',
      '/products/revisions',
      '/pricing',
    ],
  },
  inventory: {
    moduleKey: 'inventory',
    shortLabelFa: 'انبار و موجودی',
    iconKey: 'warehouse',
    rootPath: '/inventory',
    capabilityCategory: 'commerce',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 3,
    knownRoutes: [
      '/inventory',
      '/inventory/warehouses',
      '/inventory/reorder',
      '/inventory/transfers',
      '/inventory/quality',
    ],
  },
  finance: {
    moduleKey: 'finance',
    shortLabelFa: 'مالی',
    iconKey: 'wallet',
    rootPath: '/finance',
    capabilityCategory: 'operations_finance',
    shellTier: 'full',
    pilotMigrated: true,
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
      '/finance/cost-centers',
      '/finance/payroll',
      '/finance/due-calendar',
      '/finance/reports',
      '/finance/admin',
    ],
  },
  crm: {
    moduleKey: 'crm',
    shortLabelFa: 'ارتباط با مشتریان',
    iconKey: 'handshake',
    rootPath: '/crm',
    capabilityCategory: 'customers_growth',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 5,
    knownRoutes: CRM_VERIFIED_ROUTES,
  },
  projects: {
    moduleKey: 'projects',
    shortLabelFa: 'پروژه‌ها',
    iconKey: 'folderKanban',
    rootPath: '/projects',
    capabilityCategory: 'planning',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 6,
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
    pilotMigrated: true,
    defaultRailPriority: 7,
    knownRoutes: ['/tasks'],
  },
  purchasing: {
    moduleKey: 'purchasing',
    shortLabelFa: 'خرید و تأمین',
    iconKey: 'shoppingBag',
    rootPath: '/purchasing/orders',
    capabilityCategory: 'commerce',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 8,
    knownRoutes: [
      '/purchasing/orders',
      '/purchasing/invoices',
      '/purchasing/new',
      '/purchasing/suppliers',
      '/purchasing/suppliers-compare',
    ],
  },
  parties: {
    moduleKey: 'parties',
    shortLabelFa: 'اشخاص',
    iconKey: 'users',
    rootPath: '/parties',
    capabilityCategory: 'commerce',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 9,
    knownRoutes: [
      '/parties',
      '/parties/customers',
      '/parties/partners',
      '/parties/suppliers',
      '/parties/new',
    ],
  },
  'reports-bi': {
    moduleKey: 'reports-bi',
    shortLabelFa: 'گزارش و تحلیل',
    iconKey: 'barChart',
    rootPath: '/reports/sales',
    capabilityCategory: 'customers_growth',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 10,
    knownRoutes: [
      '/reports/sales',
      '/reports/profitability',
      '/reports/basket',
      '/reports/simulator',
      '/reports/inventory',
      '/reports/finance',
    ],
  },
  hrm: {
    moduleKey: 'hrm',
    shortLabelFa: 'منابع انسانی',
    iconKey: 'briefcase',
    rootPath: '/hrm',
    capabilityCategory: 'operations_finance',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 11,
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
  'store-cms': {
    moduleKey: 'store-cms',
    shortLabelFa: 'فروشگاه و رسانه',
    iconKey: 'fileImage',
    rootPath: '/cms',
    capabilityCategory: 'knowledge_content',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 12,
    knownRoutes: [
      '/cms',
      '/cms/content-studio',
      '/cms/banners',
      '/cms/menus',
      '/cms/articles',
      '/media',
    ],
  },
  'store-ops': {
    moduleKey: 'store-ops',
    shortLabelFa: 'عملیات کسب‌وکار',
    iconKey: 'sliders',
    rootPath: '/operations/tasks',
    capabilityCategory: 'operations_finance',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 13,
    knownRoutes: [
      '/operations/tasks',
      '/operations/anomalies',
      '/operations/productivity',
      '/operations/automation',
      '/notifications',
      '/settings/staff',
      '/settings/roles',
      '/settings/business',
    ],
  },
  calendar: {
    moduleKey: 'calendar',
    shortLabelFa: 'تقویم',
    iconKey: 'calendar',
    rootPath: '/calendar',
    capabilityCategory: 'planning',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 14,
    knownRoutes: [
      '/calendar',
      '/calendar/calendars',
      '/calendar/team',
      '/calendar/resources',
      '/calendar/reports',
      '/calendar/admin',
    ],
  },
  meetings: {
    moduleKey: 'meetings',
    shortLabelFa: 'جلسات',
    iconKey: 'video',
    rootPath: '/meetings',
    capabilityCategory: 'planning',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 15,
    knownRoutes: [
      '/meetings',
      '/meetings/list',
      '/meetings/decisions',
      '/meetings/reports',
      '/meetings/admin',
    ],
  },
  notes: {
    moduleKey: 'notes',
    shortLabelFa: 'یادداشت‌ها',
    iconKey: 'bookOpen',
    rootPath: '/notes',
    capabilityCategory: 'knowledge_content',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 16,
    knownRoutes: [
      '/notes',
      '/notes/notebooks',
      '/notes/discovery',
      '/notes/templates',
      '/notes/reports',
    ],
  },
  workflows: {
    moduleKey: 'workflows',
    shortLabelFa: 'گردش کار',
    iconKey: 'gitBranch',
    rootPath: '/workflows',
    capabilityCategory: 'operations_finance',
    shellTier: 'lightweight',
    pilotMigrated: true,
    defaultRailPriority: 17,
    knownRoutes: ['/workflows', '/workflows/new'],
  },
  chat: {
    moduleKey: 'chat',
    shortLabelFa: 'گفتگو',
    iconKey: 'messageSquare',
    rootPath: '/chat',
    capabilityCategory: 'knowledge_content',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 18,
    knownRoutes: ['/chat', '/chat/channels', '/chat/search', '/chat/admin'],
  },
  'operational-records': {
    moduleKey: 'operational-records',
    shortLabelFa: 'سوابق عملیاتی',
    iconKey: 'folderCog',
    rootPath: '/operational-records',
    capabilityCategory: 'operations_finance',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 19,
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
    pilotMigrated: true,
    defaultRailPriority: 20,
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
    pilotMigrated: true,
    defaultRailPriority: 21,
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
    pilotMigrated: true,
    defaultRailPriority: 22,
    knownRoutes: ['/dam', '/dam/organize', '/dam/governance', '/dam/usage', '/dam/reports'],
  },
  content: {
    moduleKey: 'content',
    shortLabelFa: 'محتوا',
    iconKey: 'fileText',
    rootPath: '/content',
    capabilityCategory: 'knowledge_content',
    shellTier: 'full',
    pilotMigrated: true,
    defaultRailPriority: 23,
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
    pilotMigrated: true,
    defaultRailPriority: 24,
    knownRoutes: ['/procurement'],
  },
  campaigns: {
    moduleKey: 'campaigns',
    shortLabelFa: 'کمپین‌ها',
    iconKey: 'target',
    rootPath: '/campaigns',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: true,
    defaultRailPriority: 25,
    knownRoutes: ['/campaigns'],
  },
  forms: {
    moduleKey: 'forms',
    shortLabelFa: 'فرم‌ساز',
    iconKey: 'clipboard',
    rootPath: '/forms',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: true,
    defaultRailPriority: 26,
    knownRoutes: ['/forms', '/registrations'],
  },
  surveys: {
    moduleKey: 'surveys',
    shortLabelFa: 'نظرسنجی‌ها',
    iconKey: 'barChart',
    rootPath: '/surveys',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: true,
    defaultRailPriority: 27,
    knownRoutes: ['/surveys'],
  },
  events: {
    moduleKey: 'events',
    shortLabelFa: 'رویدادها',
    iconKey: 'calendar',
    rootPath: '/events',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: true,
    defaultRailPriority: 28,
    knownRoutes: ['/events'],
  },
  competitions: {
    moduleKey: 'competitions',
    shortLabelFa: 'مسابقات',
    iconKey: 'flame',
    rootPath: '/competitions',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: true,
    defaultRailPriority: 29,
    knownRoutes: ['/competitions'],
  },
  challenges: {
    moduleKey: 'challenges',
    shortLabelFa: 'چالش‌ها',
    iconKey: 'activity',
    rootPath: '/challenges',
    capabilityCategory: 'customers_growth',
    shellTier: 'lightweight',
    pilotMigrated: true,
    defaultRailPriority: 30,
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

/* ==================== Unified Per-Module Local Shell Definitions ==================== */

interface LocalModuleSpec {
  subtitleFa: string;
  primaryCtaLabel: string;
  primaryCtaTo: string;
  primaryCtaIcon: NavIconKey;
  groups: Array<{
    id: string;
    label: string;
    iconKey: NavIconKey;
    items: Array<{ label: string; to: string; end?: boolean; keywords?: string[] }>;
  }>;
  crossLinks: Array<{
    moduleKey: string;
    label: string;
    description: string;
    to: string;
    iconKey: NavIconKey;
  }>;
}

const LOCAL_MODULE_SPECS: Record<string, LocalModuleSpec> = {
  sales: {
    subtitleFa: 'فاکتورها، فروش عمده و پیگیری سفارش',
    primaryCtaLabel: 'صدور فاکتور جدید',
    primaryCtaTo: '/sales/invoices/new',
    primaryCtaIcon: 'receipt',
    groups: [
      {
        id: 'sales_overview',
        label: 'نمای کلی و اسناد',
        iconKey: 'receipt',
        items: [
          { label: 'داشبورد مدیریت فروش', to: '/store-overview', end: true },
          { label: 'فاکتورها و اسناد فروش', to: '/sales/invoices', end: true },
          { label: 'صدور فاکتور جدید', to: '/sales/invoices/new', end: true },
          { label: 'پیش‌فاکتورهای رسمی', to: '/sales/proformas', end: true },
          { label: 'برگشت از فروش', to: '/sales/returns', end: true },
        ],
      },
      {
        id: 'sales_wholesale',
        label: 'فروش عمده و همکاران',
        iconKey: 'handshake',
        items: [
          { label: 'فروش عمده و همکاران', to: '/sales/wholesale', end: true },
          { label: 'قیف مذاکرات عمده', to: '/sales/b2b-pipeline', end: true },
          { label: 'پورتال سفارش همکار', to: '/sales/b2b-portal', end: true },
          { label: 'یادآور خرید مجدد', to: '/sales/restock-reminders', end: true },
          { label: 'حسابداری امانی', to: '/sales/consignment', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'catalog', label: 'محصولات و قیمت‌گذاری', description: 'بررسی قیمت‌ها و موجودی کاتالوگ', to: '/products', iconKey: 'package' },
      { moduleKey: 'inventory', label: 'انبار و موجودی', description: 'کنترل موجودی کالا پیش از ارسال', to: '/inventory', iconKey: 'warehouse' },
      { moduleKey: 'parties', label: 'اشخاص و طرف‌های حساب', description: 'مشاهده مانده حساب مشتریان و همکاران', to: '/parties', iconKey: 'users' },
      { moduleKey: 'finance', label: 'دریافتنی‌ها و خزانه', description: 'تطبیق تسویه و وصول مطالبات', to: '/finance/receivables', iconKey: 'wallet' },
    ],
  },
  catalog: {
    subtitleFa: 'کالاها، دسته‌بندی‌ها و لیست قیمت',
    primaryCtaLabel: 'افزودن محصول جدید',
    primaryCtaTo: '/products/new',
    primaryCtaIcon: 'package',
    groups: [
      {
        id: 'catalog_core',
        label: 'مدیریت کاتالوگ',
        iconKey: 'package',
        items: [
          { label: 'فهرست محصولات', to: '/products', end: true },
          { label: 'افزودن محصول جدید', to: '/products/new', end: true },
          { label: 'دسته‌بندی‌ها', to: '/categories', end: true },
          { label: 'بسته‌های محصول', to: '/products/bundles', end: true },
        ],
      },
      {
        id: 'catalog_pricing_quality',
        label: 'قیمت‌گذاری و کیفیت',
        iconKey: 'sliders',
        items: [
          { label: 'قیمت‌گذاری و تخفیف', to: '/pricing', end: true },
          { label: 'کاتالوگ همکاران', to: '/products/catalogs', end: true },
          { label: 'کیفیت کاتالوگ و نسخه‌ها', to: '/products/quality-audit', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'inventory', label: 'موجودی و انبارها', description: 'بررسی سطح موجودی هر محصول', to: '/inventory', iconKey: 'warehouse' },
      { moduleKey: 'sales', label: 'فاکتورهای فروش', description: 'صدور فاکتور برای محصولات فعال', to: '/sales/invoices', iconKey: 'receipt' },
      { moduleKey: 'reports-bi', label: 'تحلیل سودآوری', description: 'بررسی حاشیه سود محصولات', to: '/reports/profitability', iconKey: 'barChart' },
    ],
  },
  inventory: {
    subtitleFa: 'موجودی، کاردکس و انبارگردانی',
    primaryCtaLabel: 'برنامه نقطه سفارش',
    primaryCtaTo: '/inventory/reorder',
    primaryCtaIcon: 'warehouse',
    groups: [
      {
        id: 'inventory_stock',
        label: 'موجودی و انبارها',
        iconKey: 'warehouse',
        items: [
          { label: 'موجودی و کاردکس', to: '/inventory', end: true },
          { label: 'مدیریت انبارها', to: '/inventory/warehouses', end: true },
          { label: 'برنامه‌ریزی نقطه سفارش', to: '/inventory/reorder', end: true },
        ],
      },
      {
        id: 'inventory_ops',
        label: 'عملیات و کنترل کیفیت',
        iconKey: 'activity',
        items: [
          { label: 'انتقال بین انبارها', to: '/inventory/transfers', end: true },
          { label: 'قرنطینه و آسیب‌دیدگی', to: '/inventory/quality', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'catalog', label: 'محصولات و دسته‌ها', description: 'ویرایش مشخصات و تنوع کالا', to: '/products', iconKey: 'package' },
      { moduleKey: 'purchasing', label: 'سفارش خرید کالا', description: 'تأمین کسری موجودی از تأمین‌کنندگان', to: '/purchasing/new', iconKey: 'shoppingBag' },
      { moduleKey: 'reports-bi', label: 'گزارش تحلیلی انبار', description: 'گردش کالا و اقلام کم‌تحرک', to: '/reports/inventory', iconKey: 'barChart' },
    ],
  },
  purchasing: {
    subtitleFa: 'سفارش خرید، فاکتورها و تأمین‌کنندگان',
    primaryCtaLabel: 'ثبت سند خرید جدید',
    primaryCtaTo: '/purchasing/new',
    primaryCtaIcon: 'shoppingBag',
    groups: [
      {
        id: 'purchasing_docs',
        label: 'اسناد خرید',
        iconKey: 'shoppingBag',
        items: [
          { label: 'سفارش‌های خرید', to: '/purchasing/orders', end: true },
          { label: 'فاکتورهای خرید', to: '/purchasing/invoices', end: true },
          { label: 'ثبت سند خرید جدید', to: '/purchasing/new', end: true },
        ],
      },
      {
        id: 'purchasing_suppliers',
        label: 'تأمین‌کنندگان',
        iconKey: 'users',
        items: [
          { label: 'تأمین‌کنندگان', to: '/purchasing/suppliers', end: true },
          { label: 'مقایسه تأمین‌کنندگان', to: '/purchasing/suppliers-compare', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'inventory', label: 'انبار و رسید موجودی', description: 'به‌روزرسانی موجودی پس از خرید', to: '/inventory', iconKey: 'warehouse' },
      { moduleKey: 'finance', label: 'پرداختنی‌ها و تسویه', description: 'مدیریت پرداخت به تأمین‌کنندگان', to: '/finance/payables', iconKey: 'wallet' },
      { moduleKey: 'procurement', label: 'چرخه تدارکات سازمانی', description: 'استعلام و تطبیق سه‌جانبه', to: '/procurement', iconKey: 'shoppingCart' },
    ],
  },
  parties: {
    subtitleFa: 'مشتریان، همکاران و تأمین‌کنندگان',
    primaryCtaLabel: 'ثبت شخص جدید',
    primaryCtaTo: '/parties/new',
    primaryCtaIcon: 'users',
    groups: [
      {
        id: 'parties_directory',
        label: 'دفترچه اشخاص',
        iconKey: 'users',
        items: [
          { label: 'همه اشخاص', to: '/parties', end: true },
          { label: 'مشتریان خرد', to: '/parties/customers', end: true },
          { label: 'فروشگاه‌های همکار', to: '/parties/partners', end: true },
          { label: 'تأمین‌کنندگان', to: '/parties/suppliers', end: true },
          { label: 'ثبت شخص جدید', to: '/parties/new', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'sales', label: 'فاکتورهای فروش', description: 'صدور فاکتور و پیگیری سفارش', to: '/sales/invoices', iconKey: 'receipt' },
      { moduleKey: 'crm', label: 'ارتباط با مشتریان', description: 'پیگیری سرنخ‌ها و فرصت‌های فروش', to: '/crm/customers', iconKey: 'handshake' },
      { moduleKey: 'finance', label: 'حساب‌های دریافتنی', description: 'گردش حساب و مطالبات اشخاص', to: '/finance/receivables', iconKey: 'wallet' },
    ],
  },
  'store-cms': {
    subtitleFa: 'صفحات فروشگاه، مقالات و فایل‌ها',
    primaryCtaLabel: 'استودیو محتوا',
    primaryCtaTo: '/cms/content-studio',
    primaryCtaIcon: 'fileText',
    groups: [
      {
        id: 'store_cms_pages',
        label: 'ساختار و صفحات فروشگاه',
        iconKey: 'fileText',
        items: [
          { label: 'مدیریت صفحات', to: '/cms', end: true },
          { label: 'استودیو محتوا', to: '/cms/content-studio', end: true },
          { label: 'بنرها و اسلایدر', to: '/cms/banners', end: true },
          { label: 'منوهای سایت', to: '/cms/menus', end: true },
          { label: 'مقالات و وبلاگ', to: '/cms/articles', end: true },
        ],
      },
      {
        id: 'store_cms_media',
        label: 'رسانه و فایل‌ها',
        iconKey: 'fileImage',
        items: [{ label: 'کتابخانه فایل و رسانه', to: '/media', end: true }],
      },
    ],
    crossLinks: [
      { moduleKey: 'catalog', label: 'کاتالوگ محصولات', description: 'مدیریت تصاویر و معرفی کالاها', to: '/products', iconKey: 'package' },
      { moduleKey: 'dam', label: 'دارایی‌های دیجیتال', description: 'آرشیو مرکزی و حق نشر فایل‌ها', to: '/dam', iconKey: 'fileImage' },
    ],
  },
  'reports-bi': {
    subtitleFa: 'تحلیل فروش، سودآوری و شبیه‌سازی',
    primaryCtaLabel: 'شبیه‌ساز سناریو',
    primaryCtaTo: '/reports/simulator',
    primaryCtaIcon: 'barChart',
    groups: [
      {
        id: 'bi_sales',
        label: 'تحلیل فروش و سودآوری',
        iconKey: 'barChart',
        items: [
          { label: 'گزارش پیشرفته فروش', to: '/reports/sales', end: true },
          { label: 'تحلیل سودآوری', to: '/reports/profitability', end: true },
          { label: 'تحلیل سبد خرید', to: '/reports/basket', end: true },
          { label: 'شبیه‌ساز سناریو', to: '/reports/simulator', end: true },
        ],
      },
      {
        id: 'bi_ops',
        label: 'گزارش‌های انبار و مالی',
        iconKey: 'activity',
        items: [
          { label: 'گزارش انبار', to: '/reports/inventory', end: true },
          { label: 'گزارش مالی فروش', to: '/reports/finance', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'sales', label: 'داشبورد مدیریت فروش', description: 'بررسی وضعیت روزانه فروش', to: '/store-overview', iconKey: 'receipt' },
      { moduleKey: 'finance', label: 'گزارش‌های مالی رسمی', description: 'ترازنامه، سود و زیان و دفتر کل', to: '/finance/reports', iconKey: 'wallet' },
    ],
  },
  'store-ops': {
    subtitleFa: 'عملیات روزانه، اتوماسیون و تیم',
    primaryCtaLabel: 'کارتابل عملیات',
    primaryCtaTo: '/operations/tasks',
    primaryCtaIcon: 'activity',
    groups: [
      {
        id: 'ops_center',
        label: 'مرکز عملیات و هوشمندی',
        iconKey: 'activity',
        items: [
          { label: 'کارتابل عملیات و وظایف', to: '/operations/tasks', end: true },
          { label: 'پایش ناهنجاری‌ها', to: '/operations/anomalies', end: true },
          { label: 'بهره‌وری تیم', to: '/operations/productivity', end: true },
          { label: 'اتوماسیون فرآیند', to: '/operations/automation', end: true },
          { label: 'اعلان‌های عملیاتی', to: '/notifications', end: true },
        ],
      },
      {
        id: 'ops_settings',
        label: 'تیم و پیکربندی کسب‌وکار',
        iconKey: 'settings',
        items: [
          { label: 'کاربران و پرسنل', to: '/settings/staff', end: true },
          { label: 'نقش‌ها و مجوزها', to: '/settings/roles', end: true },
          { label: 'تنظیمات کسب‌وکار', to: '/settings/business', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'workflows', label: 'گردش کار و تأییدیه‌ها', description: 'مدیریت فرآیندهای تأیید', to: '/workflows', iconKey: 'gitBranch' },
      { moduleKey: 'tasks', label: 'کارتابل وظایف فضا', description: 'مشاهده وظایف تیمی', to: '/tasks', iconKey: 'clipboard' },
    ],
  },
  finance: {
    subtitleFa: 'حسابداری، خزانه، دریافتنی و گزارش',
    primaryCtaLabel: 'ثبت سند حسابداری',
    primaryCtaTo: '/finance/journals/new',
    primaryCtaIcon: 'wallet',
    groups: [
      {
        id: 'finance_core',
        label: 'حسابداری و خزانه',
        iconKey: 'wallet',
        items: [
          { label: 'نمای کلی مالی', to: '/finance', end: true },
          { label: 'حسابداری و دفتر کل', to: '/finance/accounting', end: true },
          { label: 'ثبت سند حسابداری جدید', to: '/finance/journals/new', end: true },
          { label: 'خزانه‌داری و بانک', to: '/finance/treasury', end: true },
        ],
      },
      {
        id: 'finance_ar_ap',
        label: 'دریافتنی، پرداختنی و بودجه',
        iconKey: 'receipt',
        items: [
          { label: 'حساب‌های دریافتنی', to: '/finance/receivables', end: true },
          { label: 'حساب‌های پرداختنی', to: '/finance/payables', end: true },
          { label: 'درآمدها و هزینه‌ها', to: '/finance/income-expenses', end: true },
          { label: 'بودجه و مراکز هزینه', to: '/finance/budgets', end: true },
          { label: 'تقویم سررسیدها', to: '/finance/due-calendar', end: true },
        ],
      },
      {
        id: 'finance_reports',
        label: 'گزارش و تنظیمات',
        iconKey: 'barChart',
        items: [
          { label: 'گزارش‌های مالی رسمی', to: '/finance/reports', end: true },
          { label: 'حقوق و دستمزد', to: '/finance/payroll', end: true },
          { label: 'تنظیمات مالی و مالیات', to: '/finance/admin', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'sales', label: 'فاکتورهای فروش', description: 'بررسی اسناد فروش و تسویه مشتریان', to: '/sales/invoices', iconKey: 'receipt' },
      { moduleKey: 'purchasing', label: 'اسناد خرید و تأمین', description: 'مطابقت فاکتورهای خرید', to: '/purchasing/invoices', iconKey: 'shoppingBag' },
      { moduleKey: 'hrm', label: 'منابع انسانی', description: 'هماهنگی کارکرد و فیش حقوقی', to: '/hrm', iconKey: 'briefcase' },
    ],
  },
  hrm: {
    subtitleFa: 'کارکنان، حضور و غیاب و عملکرد',
    primaryCtaLabel: 'ثبت کارمند جدید',
    primaryCtaTo: '/hrm/employees/new',
    primaryCtaIcon: 'briefcase',
    groups: [
      {
        id: 'hrm_people',
        label: 'کارکنان و سازمان',
        iconKey: 'users',
        items: [
          { label: 'نمای کلی منابع انسانی', to: '/hrm', end: true },
          { label: 'کارکنان و پرونده‌ها', to: '/hrm/employees', end: true },
          { label: 'ساختار سازمانی و سمت‌ها', to: '/hrm/organization', end: true },
          { label: 'جذب و استخدام', to: '/hrm/recruitment', end: true },
          { label: 'آغاز و خاتمه همکاری', to: '/hrm/lifecycle', end: true },
          { label: 'قراردادها و سوابق', to: '/hrm/contracts', end: true },
        ],
      },
      {
        id: 'hrm_ops',
        label: 'حضور، عملکرد و آموزش',
        iconKey: 'activity',
        items: [
          { label: 'حضور، شیفت و کارکرد', to: '/hrm/attendance', end: true },
          { label: 'مرخصی و مانده استحقاقی', to: '/hrm/leave', end: true },
          { label: 'عملکرد، اهداف و توسعه', to: '/hrm/performance', end: true },
          { label: 'آموزش و مهارت‌ها', to: '/hrm/training', end: true },
          { label: 'سلف‌سرویس کارکنان', to: '/hrm/self-service', end: true },
        ],
      },
      {
        id: 'hrm_admin',
        label: 'گزارش و تنظیمات',
        iconKey: 'settings',
        items: [
          { label: 'گزارش‌های منابع انسانی', to: '/hrm/reports', end: true },
          { label: 'تنظیمات منابع انسانی', to: '/hrm/admin', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'finance', label: 'حقوق و دستمزد', description: 'پرداخت و سند مالی حقوق', to: '/finance/payroll', iconKey: 'wallet' },
      { moduleKey: 'workflows', label: 'تأییدیه‌های اداری', description: 'مسیر تأیید درخواست‌ها و مرخصی', to: '/workflows', iconKey: 'gitBranch' },
    ],
  },
  projects: {
    subtitleFa: 'پورتفولیو، زمان‌بندی و منابع',
    primaryCtaLabel: 'فهرست پروژه‌ها',
    primaryCtaTo: '/projects/list',
    primaryCtaIcon: 'folderKanban',
    groups: [
      {
        id: 'projects_core',
        label: 'مدیریت پورتفولیو',
        iconKey: 'folderKanban',
        items: [
          { label: 'نمای کلی پروژه‌ها', to: '/projects', end: true },
          { label: 'فهرست پروژه‌ها و الگوها', to: '/projects/list', end: true },
          { label: 'برنامه‌ریزی و گانت', to: '/projects/planning', end: true },
          { label: 'منابع و ظرفیت تیم', to: '/projects/resources', end: true },
        ],
      },
      {
        id: 'projects_control',
        label: 'کنترل، ریسک و گزارش',
        iconKey: 'barChart',
        items: [
          { label: 'کنترل مالی پروژه‌ها', to: '/projects/financials', end: true },
          { label: 'ریسک‌ها و تغییرات', to: '/projects/risks', end: true },
          { label: 'گزارش‌های تحویل', to: '/projects/reports', end: true },
          { label: 'تنظیمات پروژه', to: '/projects/admin', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'tasks', label: 'کارتابل وظایف', description: 'اجرای روزانه وظایف پروژه‌ها', to: '/tasks', iconKey: 'clipboard' },
      { moduleKey: 'calendar', label: 'تقویم تیمی', description: 'زمان‌بندی جلسات و نقاط عطف', to: '/calendar', iconKey: 'calendar' },
      { moduleKey: 'finance', label: 'بودجه پروژه‌ها', description: 'پایش هزینه‌ها و بودجه مالی', to: '/finance/budgets', iconKey: 'wallet' },
    ],
  },
  tasks: {
    subtitleFa: 'کارتابل متمرکز وظایف روزانه',
    primaryCtaLabel: 'کارتابل وظایف',
    primaryCtaTo: '/tasks',
    primaryCtaIcon: 'clipboard',
    groups: [
      {
        id: 'tasks_main',
        label: 'وظایف و اجرا',
        iconKey: 'clipboard',
        items: [{ label: 'کارتابل جامع وظایف', to: '/tasks', end: true }],
      },
    ],
    crossLinks: [
      { moduleKey: 'projects', label: 'پروژه‌ها', description: 'بازگشت به ساختار پروژه‌ها', to: '/projects', iconKey: 'folderKanban' },
      { moduleKey: 'calendar', label: 'تقویم', description: 'نمای تقویمی سررسیدها', to: '/calendar', iconKey: 'calendar' },
      { moduleKey: 'meetings', label: 'مصوبات جلسات', description: 'وظایف ایجادشده از جلسات', to: '/meetings/decisions', iconKey: 'video' },
    ],
  },
  calendar: {
    subtitleFa: 'زمان‌بندی، تیم و رزرو منابع',
    primaryCtaLabel: 'نمای اصلی تقویم',
    primaryCtaTo: '/calendar',
    primaryCtaIcon: 'calendar',
    groups: [
      {
        id: 'calendar_main',
        label: 'تقویم و برنامه‌ریزی',
        iconKey: 'calendar',
        items: [
          { label: 'نمای اصلی تقویم', to: '/calendar', end: true },
          { label: 'تقویم‌ها و تکرارها', to: '/calendar/calendars', end: true },
          { label: 'برنامه‌ریزی تیم و تداخل', to: '/calendar/team', end: true },
          { label: 'اتاق‌ها و رزرو منابع', to: '/calendar/resources', end: true },
          { label: 'تحلیل زمان و اشغال', to: '/calendar/reports', end: true },
          { label: 'تنظیمات تقویم', to: '/calendar/admin', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'meetings', label: 'جلسات و مصوبات', description: 'مدیریت صورتجلسه و دستور کار', to: '/meetings', iconKey: 'video' },
      { moduleKey: 'tasks', label: 'کارتابل وظایف', description: 'پیگیری کارهای زمان‌بندی‌شده', to: '/tasks', iconKey: 'clipboard' },
    ],
  },
  meetings: {
    subtitleFa: 'جلسات، صورتجلسات و مصوبات',
    primaryCtaLabel: 'فهرست جلسات',
    primaryCtaTo: '/meetings/list',
    primaryCtaIcon: 'video',
    groups: [
      {
        id: 'meetings_main',
        label: 'مدیریت جلسات',
        iconKey: 'video',
        items: [
          { label: 'میز کار جلسات', to: '/meetings', end: true },
          { label: 'فهرست جلسات و سری‌ها', to: '/meetings/list', end: true },
          { label: 'دفتر مصوبات و پیگیری‌ها', to: '/meetings/decisions', end: true },
          { label: 'گزارش اثربخشی جلسات', to: '/meetings/reports', end: true },
          { label: 'الگوها و تنظیمات', to: '/meetings/admin', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'calendar', label: 'تقویم', description: 'هماهنگی زمان جلسات در تقویم', to: '/calendar', iconKey: 'calendar' },
      { moduleKey: 'tasks', label: 'وظایف', description: 'پیگیری مصوبات تبدیل‌شده به وظیفه', to: '/tasks', iconKey: 'clipboard' },
    ],
  },
  goals: {
    subtitleFa: 'اهداف کلان و نتایج کلیدی',
    primaryCtaLabel: 'چرخه‌ها و نتایج کلیدی',
    primaryCtaTo: '/goals/okrs',
    primaryCtaIcon: 'target',
    groups: [
      {
        id: 'goals_main',
        label: 'مدیریت اهداف',
        iconKey: 'target',
        items: [
          { label: 'نمای کلی اهداف', to: '/goals', end: true },
          { label: 'برنامه‌ریزی و سلسله‌مراتب', to: '/goals/planning', end: true },
          { label: 'چرخه‌ها و نتایج کلیدی', to: '/goals/okrs', end: true },
          { label: 'چک‌این و بازبینی‌ها', to: '/goals/execution', end: true },
          { label: 'گزارش‌ها و تحلیل اهداف', to: '/goals/reports', end: true },
          { label: 'تنظیمات اهداف', to: '/goals/admin', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'projects', label: 'پروژه‌ها', description: 'پروژه‌های هم‌راستا با اهداف', to: '/projects', iconKey: 'folderKanban' },
      { moduleKey: 'habits', label: 'عادت‌ها', description: 'روتین‌های روزانه تحقق هدف', to: '/habits', iconKey: 'flame' },
    ],
  },
  habits: {
    subtitleFa: 'روتین‌ها، پیگیری روزانه و ثبات',
    primaryCtaLabel: 'ثبت عادت‌های امروز',
    primaryCtaTo: '/habits',
    primaryCtaIcon: 'flame',
    groups: [
      {
        id: 'habits_main',
        label: 'عادت‌ها و بهره‌وری',
        iconKey: 'flame',
        items: [
          { label: 'میز امروز و ثبت عادت‌ها', to: '/habits', end: true },
          { label: 'فهرست و الگوها', to: '/habits/directory', end: true },
          { label: 'شبکه پیگیری و ژورنال', to: '/habits/tracking', end: true },
          { label: 'روتین‌ها و دستاوردها', to: '/habits/programs', end: true },
          { label: 'گزارش ثبات و تداوم', to: '/habits/reports', end: true },
          { label: 'تنظیمات عادت‌ها', to: '/habits/admin', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'goals', label: 'اهداف', description: 'اتصال عادت‌ها به اهداف کلیدی', to: '/goals', iconKey: 'target' },
      { moduleKey: 'tasks', label: 'وظایف', description: 'کارهای امروز فضای کاری', to: '/tasks', iconKey: 'clipboard' },
    ],
  },
  notes: {
    subtitleFa: 'دفترچه‌ها، مستندات و پایگاه دانش',
    primaryCtaLabel: 'میز کار یادداشت‌ها',
    primaryCtaTo: '/notes',
    primaryCtaIcon: 'bookOpen',
    groups: [
      {
        id: 'notes_main',
        label: 'یادداشت و دانش',
        iconKey: 'bookOpen',
        items: [
          { label: 'میز کار و ویرایشگر', to: '/notes', end: true },
          { label: 'دفترچه‌ها و فضای دانش', to: '/notes/notebooks', end: true },
          { label: 'کشف و گراف پیوند', to: '/notes/discovery', end: true },
          { label: 'الگوهای آماده', to: '/notes/templates', end: true },
          { label: 'گزارش سلامت دانش', to: '/notes/reports', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'content', label: 'عملیات محتوا', description: 'تبدیل یادداشت‌ها به محتوای رسمی', to: '/content', iconKey: 'fileText' },
      { moduleKey: 'projects', label: 'پروژه‌ها', description: 'مستندات مرتبط با پروژه‌ها', to: '/projects', iconKey: 'folderKanban' },
    ],
  },
  dam: {
    subtitleFa: 'کتابخانه فایل‌ها، حقوق نشر و مصرف',
    primaryCtaLabel: 'کتابخانه دارایی‌ها',
    primaryCtaTo: '/dam',
    primaryCtaIcon: 'fileImage',
    groups: [
      {
        id: 'dam_main',
        label: 'دارایی‌های دیجیتال',
        iconKey: 'fileImage',
        items: [
          { label: 'کتابخانه رسانه‌ای', to: '/dam', end: true },
          { label: 'پوشه‌ها و مجموعه‌ها', to: '/dam/organize', end: true },
          { label: 'حقوق استفاده و تأیید', to: '/dam/governance', end: true },
          { label: 'ردیابی مصرف در ماژول‌ها', to: '/dam/usage', end: true },
          { label: 'گزارش‌های حاکمیت', to: '/dam/reports', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'store-cms', label: 'فروشگاه و رسانه', description: 'استفاده از فایل‌ها در صفحات فروشگاه', to: '/media', iconKey: 'fileText' },
      { moduleKey: 'content', label: 'عملیات محتوا', description: 'اتصال دارایی به تقویم انتشار', to: '/content', iconKey: 'fileText' },
    ],
  },
  content: {
    subtitleFa: 'ایده‌ها، تحریریه و تقویم انتشار',
    primaryCtaLabel: 'میز تحریریه محتوا',
    primaryCtaTo: '/content',
    primaryCtaIcon: 'fileText',
    groups: [
      {
        id: 'content_main',
        label: 'عملیات محتوا',
        iconKey: 'fileText',
        items: [
          { label: 'میز تحریریه و اقلام', to: '/content', end: true },
          { label: 'ایده‌ها و بریف محتوایی', to: '/content/ideas', end: true },
          { label: 'چرخه‌بازبینی و کیفیت', to: '/content/workflow', end: true },
          { label: 'تقویم تحریریه', to: '/content/calendar', end: true },
          { label: 'انتشار و کانال‌ها', to: '/content/publications', end: true },
          { label: 'گزارش‌های تحریریه', to: '/content/reports', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'dam', label: 'دارایی‌های دیجیتال', description: 'انتخاب تصاویر و فایل‌های تاییدشده', to: '/dam', iconKey: 'fileImage' },
      { moduleKey: 'campaigns', label: 'کمپین‌ها', description: 'اتصال محتوا به کمپین‌های بازاریابی', to: '/campaigns', iconKey: 'target' },
    ],
  },
  workflows: {
    subtitleFa: 'فرآیندها، اجراها و تأییدیه‌ها',
    primaryCtaLabel: 'طراحی گردش کار جدید',
    primaryCtaTo: '/workflows/new',
    primaryCtaIcon: 'gitBranch',
    groups: [
      {
        id: 'workflows_main',
        label: 'گردش کار',
        iconKey: 'gitBranch',
        items: [
          { label: 'مرکز گردش کار و اجراها', to: '/workflows', end: true },
          { label: 'طراحی گردش کار جدید', to: '/workflows/new', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'operational-records', label: 'سوابق عملیاتی', description: 'فرم‌ها و سوابق متصل به فرآیندها', to: '/operational-records', iconKey: 'folderCog' },
      { moduleKey: 'store-ops', label: 'اتوماسیون عملیات', description: 'قواعد خودکارسازی کسب‌وکار', to: '/operations/automation', iconKey: 'activity' },
    ],
  },
  chat: {
    subtitleFa: 'کانال‌ها، پیام‌های تیمی و جستجو',
    primaryCtaLabel: 'میز کار گفتگوها',
    primaryCtaTo: '/chat',
    primaryCtaIcon: 'messageSquare',
    groups: [
      {
        id: 'chat_main',
        label: 'گفتگو و همکاری',
        iconKey: 'messageSquare',
        items: [
          { label: 'میز کار گفتگوها و کانال‌ها', to: '/chat', end: true },
          { label: 'مدیریت کانال‌ها و اعضا', to: '/chat/channels', end: true },
          { label: 'جستجو و پیام‌های ذخیره‌شده', to: '/chat/search', end: true },
          { label: 'گزارش‌ها و نظارت گفتگو', to: '/chat/admin', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'meetings', label: 'جلسات', description: 'تبدیل گفتگو به جلسه هماهنگی', to: '/meetings', iconKey: 'video' },
      { moduleKey: 'tasks', label: 'وظایف', description: 'پیگیری کارهای ارجاع‌شده در گفتگو', to: '/tasks', iconKey: 'clipboard' },
    ],
  },
  'operational-records': {
    subtitleFa: 'دفاتر ثبت، ورودی فرم و ممیزی',
    primaryCtaLabel: 'داشبورد سوابق',
    primaryCtaTo: '/operational-records',
    primaryCtaIcon: 'folderCog',
    groups: [
      {
        id: 'records_main',
        label: 'سوابق عملیاتی',
        iconKey: 'folderCog',
        items: [
          { label: 'فهرست و داشبورد سوابق', to: '/operational-records', end: true },
          { label: 'دفاتر ثبت و ساختار فیلدها', to: '/operational-records/registries', end: true },
          { label: 'ورودی فرم‌ها و تصاعد', to: '/operational-records/intake', end: true },
          { label: 'گزارش‌ها و ممیزی', to: '/operational-records/reports', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'workflows', label: 'گردش کار', description: 'اجرای خودکار فرآیند روی سوابق', to: '/workflows', iconKey: 'gitBranch' },
      { moduleKey: 'forms', label: 'فرم‌ساز', description: 'جمع‌آوری داده از طریق فرم‌های آنلاین', to: '/forms', iconKey: 'clipboard' },
    ],
  },
  procurement: {
    subtitleFa: 'درخواست خرید، استعلام و تطبیق',
    primaryCtaLabel: 'چرخه تدارکات',
    primaryCtaTo: '/procurement',
    primaryCtaIcon: 'shoppingCart',
    groups: [
      {
        id: 'procurement_main',
        label: 'تدارکات و خرید',
        iconKey: 'shoppingCart',
        items: [{ label: 'چرخه تدارکات تا پرداخت', to: '/procurement', end: true }],
      },
    ],
    crossLinks: [
      { moduleKey: 'purchasing', label: 'اسناد خرید کالا', description: 'سفارش‌ها و فاکتورهای خرید فروشگاهی', to: '/purchasing/orders', iconKey: 'shoppingBag' },
      { moduleKey: 'finance', label: 'حساب‌های پرداختنی', description: 'تسویه اسناد تدارکات در مالی', to: '/finance/payables', iconKey: 'wallet' },
    ],
  },
  campaigns: {
    subtitleFa: 'کمپین‌های بازاریابی و مخاطبان',
    primaryCtaLabel: 'مدیریت کمپین‌ها',
    primaryCtaTo: '/campaigns',
    primaryCtaIcon: 'target',
    groups: [
      {
        id: 'campaigns_main',
        label: 'کمپین‌ها',
        iconKey: 'target',
        items: [{ label: 'مدیریت کمپین‌ها', to: '/campaigns', end: true }],
      },
    ],
    crossLinks: [
      { moduleKey: 'crm', label: 'ارتباط با مشتریان', description: 'اتصال سرنخ‌های کمپین به فروش', to: '/crm/marketing', iconKey: 'handshake' },
      { moduleKey: 'content', label: 'عملیات محتوا', description: 'تقویم انتشار محتوای کمپین', to: '/content/calendar', iconKey: 'fileText' },
    ],
  },
  forms: {
    subtitleFa: 'طراحی فرم، ثبت‌نام‌ها و پاسخ‌ها',
    primaryCtaLabel: 'فرم‌ساز',
    primaryCtaTo: '/forms',
    primaryCtaIcon: 'clipboard',
    groups: [
      {
        id: 'forms_main',
        label: 'فرم‌ها و ثبت‌نام‌ها',
        iconKey: 'clipboard',
        items: [
          { label: 'فرم‌ساز', to: '/forms', end: true },
          { label: 'ثبت‌نام‌ها و شرکت‌کنندگان', to: '/registrations', end: true },
        ],
      },
    ],
    crossLinks: [
      { moduleKey: 'surveys', label: 'نظرسنجی‌ها', description: 'سنجش رضایت و تحلیل آمار', to: '/surveys', iconKey: 'barChart' },
      { moduleKey: 'events', label: 'رویدادها', description: 'اتصال ثبت‌نام به رویدادها', to: '/events', iconKey: 'calendar' },
    ],
  },
  surveys: {
    subtitleFa: 'اجرای نظرسنجی و تحلیل آمار',
    primaryCtaLabel: 'نظرسنجی‌ها',
    primaryCtaTo: '/surveys',
    primaryCtaIcon: 'barChart',
    groups: [
      {
        id: 'surveys_main',
        label: 'نظرسنجی‌ها',
        iconKey: 'barChart',
        items: [{ label: 'نظرسنجی و تحلیل آمار', to: '/surveys', end: true }],
      },
    ],
    crossLinks: [
      { moduleKey: 'forms', label: 'فرم‌ساز', description: 'ساخت فرم‌های جمع‌آوری اطلاعات', to: '/forms', iconKey: 'clipboard' },
      { moduleKey: 'crm', label: 'خدمات مشتری', description: 'پایش رضایت مشتریان', to: '/crm/service-cases', iconKey: 'handshake' },
    ],
  },
  events: {
    subtitleFa: 'برنامه‌ریزی و مدیریت رویدادها',
    primaryCtaLabel: 'مدیریت رویدادها',
    primaryCtaTo: '/events',
    primaryCtaIcon: 'calendar',
    groups: [
      {
        id: 'events_main',
        label: 'رویدادها',
        iconKey: 'calendar',
        items: [{ label: 'مدیریت رویدادها', to: '/events', end: true }],
      },
    ],
    crossLinks: [
      { moduleKey: 'forms', label: 'ثبت‌نام‌ها', description: 'مدیریت شرکت‌کنندگان رویداد', to: '/registrations', iconKey: 'clipboard' },
      { moduleKey: 'campaigns', label: 'کمپین‌ها', description: 'اطلاع‌رسانی و ترویج رویداد', to: '/campaigns', iconKey: 'target' },
    ],
  },
  competitions: {
    subtitleFa: 'اجرای مسابقات، داوری و امتیازات',
    primaryCtaLabel: 'مدیریت مسابقات',
    primaryCtaTo: '/competitions',
    primaryCtaIcon: 'flame',
    groups: [
      {
        id: 'competitions_main',
        label: 'مسابقات',
        iconKey: 'flame',
        items: [{ label: 'مدیریت مسابقات و داوری', to: '/competitions', end: true }],
      },
    ],
    crossLinks: [
      { moduleKey: 'challenges', label: 'چالش‌ها', description: 'چالش‌های مشارکتی و مرحله‌ای', to: '/challenges', iconKey: 'activity' },
      { moduleKey: 'events', label: 'رویدادها', description: 'هماهنگی مراسم و رویدادها', to: '/events', iconKey: 'calendar' },
    ],
  },
  challenges: {
    subtitleFa: 'چالش‌های مشارکتی و پیگیری پیشرفت',
    primaryCtaLabel: 'مدیریت چالش‌ها',
    primaryCtaTo: '/challenges',
    primaryCtaIcon: 'activity',
    groups: [
      {
        id: 'challenges_main',
        label: 'چالش‌ها',
        iconKey: 'activity',
        items: [{ label: 'مدیریت چالش‌ها و پیشرفت', to: '/challenges', end: true }],
      },
    ],
    crossLinks: [
      { moduleKey: 'competitions', label: 'مسابقات', description: 'مسابقات و داوری', to: '/competitions', iconKey: 'flame' },
      { moduleKey: 'habits', label: 'عادت‌ها', description: 'تبدیل چالش به روتین مستمر', to: '/habits', iconKey: 'flame' },
    ],
  },
};

/**
 * Exact CRM local navigation (preserves 100% 1:1 parity with CRM_VERIFIED_ROUTES & CrmModulePage).
 */
function buildCrmPilotGroups(): RegistryNavGroup[] {
  return [
    {
      id: 'crm_overview_group',
      label: 'نمای کلی',
      environment: 'workspace',
      sectionId: 'crm_local',
      sectionLabel: 'ارتباط با مشتریان',
      iconKey: 'layoutDashboard',
      defaultPath: '/crm',
      moduleKey: 'crm',
      items: [
        {
          label: 'نمای کلی',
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
          label: 'خدمات مشتری',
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
          label: 'سرنخ‌ها',
          to: '/crm/leads',
          end: true,
          moduleKey: 'crm',
          keywords: ['leads', 'qualification', 'سرنخ‌ها', 'صلاحیت‌سنجی'],
        },
        {
          label: 'فرصت‌های فروش',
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
      label: 'بازاریابی',
      environment: 'workspace',
      sectionId: 'crm_local',
      sectionLabel: 'ارتباط با مشتریان',
      iconKey: 'target',
      defaultPath: '/crm/marketing',
      moduleKey: 'crm',
      items: [
        {
          label: 'بازاریابی',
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
          label: 'گزارش‌ها و اهداف',
          to: '/crm/reports',
          end: true,
          moduleKey: 'crm',
          keywords: ['reports', 'targets', 'forecast', 'گزارش فروش', 'اهداف فروش'],
        },
        {
          label: 'تنظیمات CRM',
          to: '/crm/admin',
          end: true,
          moduleKey: 'crm',
          keywords: ['settings', 'rules', 'audit', 'تنظیمات', 'قواعد', 'ممیزی', 'تنظیمات crm'],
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
  if (hasMod('sales')) {
    links.push({
      id: 'crm-cross-sales',
      label: 'فروش و فاکتورها',
      description: 'صدور و پیگیری فاکتورهای فروش متصل به مشتریان',
      to: '/sales/invoices',
      iconKey: 'receipt',
      moduleKey: 'sales',
    });
  }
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
      label: 'سرنخ‌ها',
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
      label: 'فعالیت‌ها و پیگیری‌ها',
      description: 'ثبت تماس، جلسه و پیگیری‌های امروز',
      to: '/crm/activities',
      iconKey: 'activity',
    },
    {
      id: 'crm-qa-cases',
      label: 'خدمات مشتری',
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
        label: 'فرصت‌های فروش',
        to: '/crm/opportunities',
        iconKey: 'handshake',
        menuTitle: 'اقدامات سریع ارتباط با مشتریان',
        menuSubtitle: workspace.name,
      };

  return { primaryCta, quickActions: actions.slice(0, 6) };
}

/**
 * Resolves the unified Level 3 Active Module Shell for ANY authorized, entitled,
 * and active module inside `activeWorkspace`.
 * Returns `null` on Workspace Home (`/dashboard`), Account Center (`/`),
 * Platform/Organization shells, or unauthorized/inactive modules.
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

  if (
    !isModuleAvailableInWorkspace({
      moduleKey,
      workspace: activeWorkspace,
      registeredModules,
    })
  ) {
    return null;
  }

  // Canonical CRM shell (strict 1:1 parity)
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
      shortLabelFa: 'ارتباط با مشتریان',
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

  const regMod = registeredModules.find((m) => normalizeModuleKey(m.key) === moduleKey);
  const spec = LOCAL_MODULE_SPECS[moduleKey];
  if (!regMod || !spec) return null;

  const groups: RegistryNavGroup[] = spec.groups.map((g) => ({
    id: g.id,
    label: g.label,
    environment: 'workspace',
    sectionId: `${moduleKey}_local`,
    sectionLabel: regMod.titleFa,
    iconKey: g.iconKey,
    defaultPath: g.items[0]?.to ?? descriptor.rootPath,
    moduleKey,
    items: g.items.map((item) => ({
      label: item.label,
      to: item.to,
      end: item.end,
      moduleKey,
      keywords: item.keywords,
    })),
  }));

  const allItems = groups.flatMap((g) => g.items);
  const normalizedPath = pathname.startsWith('/workspaces/') ? descriptor.rootPath : pathname;
  let matchedItem = allItems.find((i) => i.to === normalizedPath);
  if (!matchedItem) {
    // Longest prefix match for detail/edit routes (e.g. /sales/invoices/123, /products/5)
    let bestLen = -1;
    for (const item of allItems) {
      if (normalizedPath.startsWith(`${item.to}/`) && item.to.length > bestLen) {
        bestLen = item.to.length;
        matchedItem = item;
      }
    }
  }
  const resolvedActive = matchedItem ?? allItems[0];

  const isReadOnlyOverQuota = activeWorkspace.status === 'read_only_over_quota';
  const primaryCta: ContextualPrimaryCta = isReadOnlyOverQuota
    ? {
        label: 'بررسی وضعیت سهمیه فضا',
        to:
          activeWorkspace.ownerType === 'organization'
            ? `/organizations/${activeWorkspace.ownerId}/billing/plans`
            : '/billing/plans',
        iconKey: 'creditCard',
        menuTitle: `اقدامات ${regMod.titleFa}`,
        menuSubtitle: 'حالت فقط‌خواندنی',
        targetShell: activeWorkspace.ownerType === 'organization' ? 'organization' : 'workspace',
        targetOrganizationId:
          activeWorkspace.ownerType === 'organization' ? activeWorkspace.ownerId : undefined,
      }
    : {
        label: spec.primaryCtaLabel,
        to: spec.primaryCtaTo,
        iconKey: spec.primaryCtaIcon,
        menuTitle: `اقدامات سریع ${regMod.titleFa}`,
        menuSubtitle: activeWorkspace.name,
      };

  const quickActions: ContextualQuickAction[] = allItems.slice(0, 5).map((item, idx) => ({
    id: `${moduleKey}-qa-${idx}`,
    label: item.label,
    description: regMod.titleFa,
    to: item.to,
    iconKey: descriptor.iconKey,
  }));

  const crossModuleLinks: ModuleCrossLink[] = spec.crossLinks
    .filter((link) =>
      isModuleAvailableInWorkspace({
        moduleKey: link.moduleKey,
        workspace: activeWorkspace,
        registeredModules,
      })
    )
    .map((link) => ({
      id: `${moduleKey}-cross-${link.moduleKey}`,
      label: link.label,
      description: link.description,
      to: link.to,
      iconKey: link.iconKey,
      moduleKey: link.moduleKey,
    }));

  return {
    moduleKey,
    titleFa: regMod.titleFa,
    shortLabelFa: descriptor.shortLabelFa,
    subtitleFa: spec.subtitleFa,
    iconKey: descriptor.iconKey,
    rootPath: descriptor.rootPath,
    shellTier: descriptor.shellTier,
    groups,
    primaryCta,
    quickActions,
    crossModuleLinks,
    activeItemPath: resolvedActive?.to ?? descriptor.rootPath,
    activeItemLabel: resolvedActive?.label ?? regMod.titleFa,
  };
}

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

export function buildModuleLauncherModel(params: {
  pathname: string;
  query?: string;
  filterMode: ModuleLauncherFilterMode;
  activeWorkspace: Workspace;
  organizations: readonly Organization[];
  registeredModules?: readonly RegisteredModule[];
  pinnedModuleKeys: readonly string[] | null;
  lastVisitedMap?: Readonly<Record<string, string>>;
}): ModuleLauncherModel {
  const {
    pathname,
    query = '',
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

  const railModel = buildModuleRailModel({
    pathname: '/dashboard',
    activeWorkspace,
    registeredModules,
    pinnedModuleKeys,
    lastVisitedMap,
  });
  const effectivePinnedSet = new Set(railModel?.pinnedModules.map((m) => m.moduleKey) ?? []);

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
    const wsIdInPath = extractWorkspaceIdFromPath(pathname);
    if (wsIdInPath && wsIdInPath !== activeWorkspace.id) {
      return [...fallbackBreadcrumbs];
    }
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
