import type {
  AuthUser,
  OperationalShell,
  Organization,
  PermissionScope,
  RegisteredModule,
  Workspace,
} from '../types';
import {
  hasVerifiedPermission,
  resolveShellFromRoute,
  toPersianDigits,
} from '../logic/platformRules';
import { REGISTERED_MODULES_CATALOG } from '../api/devFixtureAdapter';

export type NavIconKey =
  | 'activity'
  | 'barChart'
  | 'bookOpen'
  | 'briefcase'
  | 'building'
  | 'calendar'
  | 'clipboard'
  | 'compass'
  | 'creditCard'
  | 'fileImage'
  | 'fileText'
  | 'flame'
  | 'folderCog'
  | 'folderKanban'
  | 'gitBranch'
  | 'handshake'
  | 'inbox'
  | 'layers'
  | 'layoutDashboard'
  | 'layoutGrid'
  | 'messageSquare'
  | 'package'
  | 'receipt'
  | 'settings'
  | 'shieldCheck'
  | 'shoppingBag'
  | 'shoppingCart'
  | 'sliders'
  | 'target'
  | 'userCog'
  | 'users'
  | 'video'
  | 'wallet'
  | 'warehouse';

export interface RegistryNavItem {
  label: string;
  to: string;
  end?: boolean;
  iconKey?: NavIconKey;
  moduleKey?: string;
  requiredPermission?: string;
  permissionScope?: PermissionScope;
  keywords?: string[];
  description?: string;
  targetShell?: OperationalShell;
  targetWorkspaceId?: string;
  targetOrganizationId?: string;
}

export interface RegistryNavGroup {
  id: string;
  label: string;
  environment: OperationalShell;
  sectionId: string;
  sectionLabel: string;
  iconKey: NavIconKey;
  defaultPath: string;
  moduleKey?: string;
  items: RegistryNavItem[];
}

export interface RegistryNavSection {
  id: string;
  label: string;
  groups: RegistryNavGroup[];
}

export interface ContextualPrimaryCta {
  label: string;
  to: string;
  iconKey: NavIconKey;
  menuTitle: string;
  menuSubtitle: string;
  targetShell?: OperationalShell;
  targetOrganizationId?: string;
  targetWorkspaceId?: string;
}

export interface ContextualQuickAction {
  id: string;
  label: string;
  description: string;
  to: string;
  iconKey: NavIconKey;
  targetShell?: OperationalShell;
  targetOrganizationId?: string;
  targetWorkspaceId?: string;
}

export interface ContextualNavigationModel {
  environment: OperationalShell;
  environmentLabelFa: string;
  activeOrganization: Organization | null;
  sections: RegistryNavSection[];
  groups: RegistryNavGroup[];
  primaryCta: ContextualPrimaryCta;
  quickActions: ContextualQuickAction[];
  commerceEnabledInWorkspace: boolean;
  canManageWorkspaceModules: boolean;
  activeModuleCount: number;
  entitledModuleCount: number;
  inactiveEntitledCount: number;
  lockedByPlanCount: number;
}

export interface ContextualBreadcrumb {
  label: string;
  to?: string;
}

export interface ContextualSearchItem {
  id: string;
  category: 'current_env' | 'workspace' | 'organization' | 'cross_env';
  label: string;
  subtitle: string;
  to: string;
  iconKey: NavIconKey;
  badge?: string;
  badgeTone?: 'primary' | 'success' | 'warning' | 'neutral';
  targetShell?: OperationalShell;
  targetWorkspaceId?: string;
  targetOrganizationId?: string;
}

export interface ContextualSearchResult {
  currentEnv: ContextualSearchItem[];
  workspaces: ContextualSearchItem[];
  organizations: ContextualSearchItem[];
  crossEnv: ContextualSearchItem[];
  totalCount: number;
}

export interface ResolvedPinnedDestination {
  to: string;
  label: string;
  groupLabel: string;
  end?: boolean;
}

export interface NavigationContextInput {
  pathname: string;
  user: AuthUser;
  workspaces: readonly Workspace[];
  organizations: readonly Organization[];
  activeWorkspace: Workspace;
  activeOrganizationId: string | null;
  registeredModules?: readonly RegisteredModule[];
}

const PERSIAN_TO_LATIN_DIGITS: Record<string, string> = {
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

export function normalizeSearchText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[\u200c\u064B-\u065F]/g, ' ')
    .replace(/[۰-۹٠-٩]/g, (ch) => PERSIAN_TO_LATIN_DIGITS[ch] ?? ch)
    .replace(/\s+/g, ' ');
}

export function resolveOperationalEnvironment(pathname: string): OperationalShell {
  const clean = pathname.trim() || '/';
  if (clean.startsWith('/invitations/')) {
    return 'organization';
  }
  return resolveShellFromRoute(clean);
}

export function extractOrganizationIdFromPath(pathname: string): string | null {
  const match = /^\/organizations\/([^/]+)/.exec(pathname);
  return match ? match[1] : null;
}

export function extractWorkspaceIdFromPath(pathname: string): string | null {
  const match = /^\/workspaces\/([^/]+)/.exec(pathname);
  return match ? match[1] : null;
}

export function resolveWorkspaceById(
  workspaces: readonly Workspace[],
  workspaceId: string | undefined
): Workspace | null {
  if (!workspaceId) return null;
  return workspaces.find((w) => w.id === workspaceId) ?? null;
}

export function resolveActiveOrganizationForContext(params: {
  pathname: string;
  organizations: readonly Organization[];
  activeOrganizationId: string | null;
  activeWorkspace: Workspace;
}): Organization | null {
  const { pathname, organizations, activeOrganizationId, activeWorkspace } = params;
  const routeOrgId = extractOrganizationIdFromPath(pathname);
  if (routeOrgId) {
    // Explicit URL org ID must never silently fall back to organizations[0]
    return organizations.find((o) => o.id === routeOrgId) ?? null;
  }
  if (activeOrganizationId) {
    const matched = organizations.find((o) => o.id === activeOrganizationId);
    if (matched) return matched;
  }
  if (activeWorkspace.ownerType === 'organization') {
    const ownerOrg = organizations.find((o) => o.id === activeWorkspace.ownerId);
    if (ownerOrg) return ownerOrg;
  }
  return organizations[0] ?? null;
}

export function hasAnyPlatformPermission(user: AuthUser): boolean {
  return user.platformPermissions.some((p) => p.startsWith('platform.'));
}

export function isModuleAvailableInWorkspace(params: {
  moduleKey: string;
  workspace: Workspace;
  registeredModules?: readonly RegisteredModule[];
}): boolean {
  const { moduleKey, workspace, registeredModules = REGISTERED_MODULES_CATALOG } = params;
  const normalizedKey = moduleKey === 'operational_records' ? 'operational-records' : moduleKey;
  const mod = registeredModules.find((m) => m.key === normalizedKey);
  if (!mod || !mod.backendActivationSupported) return false;
  if (!workspace.entitledModuleKeys.includes(normalizedKey)) return false;
  if (!workspace.activatedModuleKeys.includes(normalizedKey)) return false;
  return hasVerifiedPermission(workspace.myWorkspacePermissions, 'workspace', mod.requiredPermission);
}

/**
 * Legacy commerce/ERP operational routes do not yet have a dedicated backend module key.
 * Until backend module registration is added for commerce/storefront ERP, expose them only
 * in organizational workspaces where both CRM and Finance are active and workspace settings
 * management is verified (never in personal accounts or restricted member workspaces).
 */
export function isCommerceSuiteEnabledForWorkspace(params: {
  workspace: Workspace;
  registeredModules?: readonly RegisteredModule[];
}): boolean {
  const { workspace, registeredModules = REGISTERED_MODULES_CATALOG } = params;
  if (workspace.ownerType !== 'organization') return false;
  const commerceKeys = ['sales', 'catalog', 'inventory', 'purchasing', 'parties'];
  if (
    commerceKeys.some((key) =>
      isModuleAvailableInWorkspace({ moduleKey: key, workspace, registeredModules })
    )
  ) {
    return true;
  }
  if (!hasVerifiedPermission(workspace.myWorkspacePermissions, 'workspace', 'workspace.settings.manage')) {
    return false;
  }
  return (
    isModuleAvailableInWorkspace({ moduleKey: 'crm', workspace, registeredModules }) &&
    isModuleAvailableInWorkspace({ moduleKey: 'finance', workspace, registeredModules })
  );
}

export function resolveModuleKeyForPath(pathname: string): string | null {
  if (pathname === '/store-overview' || pathname === '/sales' || pathname.startsWith('/sales/')) {
    return 'sales';
  }
  if (
    pathname === '/products' ||
    pathname.startsWith('/products/') ||
    pathname === '/categories' ||
    pathname.startsWith('/categories/') ||
    pathname === '/pricing'
  ) {
    return 'catalog';
  }
  if (pathname === '/inventory' || pathname.startsWith('/inventory/')) return 'inventory';
  if (pathname === '/purchasing' || pathname.startsWith('/purchasing/')) return 'purchasing';
  if (pathname === '/parties' || pathname.startsWith('/parties/')) return 'parties';
  if (pathname === '/cms' || pathname.startsWith('/cms/') || pathname === '/media') {
    return 'store-cms';
  }
  if (pathname === '/reports' || pathname.startsWith('/reports/')) return 'reports-bi';
  if (
    pathname === '/operations' ||
    pathname.startsWith('/operations/') ||
    pathname === '/notifications' ||
    pathname === '/settings/staff' ||
    pathname.startsWith('/settings/staff/') ||
    pathname === '/settings/roles' ||
    pathname === '/settings/business'
  ) {
    return 'store-ops';
  }
  if (pathname === '/projects' || pathname.startsWith('/projects/')) return 'projects';
  if (pathname === '/tasks') return 'tasks';
  if (pathname === '/calendar' || pathname.startsWith('/calendar/')) return 'calendar';
  if (pathname === '/meetings' || pathname.startsWith('/meetings/')) return 'meetings';
  if (pathname === '/goals' || pathname.startsWith('/goals/')) return 'goals';
  if (pathname === '/habits' || pathname.startsWith('/habits/')) return 'habits';
  if (pathname === '/notes' || pathname.startsWith('/notes/')) return 'notes';
  if (pathname === '/dam' || pathname.startsWith('/dam/')) return 'dam';
  if (pathname === '/content' || pathname.startsWith('/content/')) return 'content';
  if (pathname === '/crm' || pathname.startsWith('/crm/')) return 'crm';
  if (pathname === '/hrm' || pathname.startsWith('/hrm/')) return 'hrm';
  if (pathname === '/workflows' || pathname.startsWith('/workflows/')) return 'workflows';
  if (pathname === '/chat' || pathname.startsWith('/chat/')) return 'chat';
  if (pathname === '/operational-records' || pathname.startsWith('/operational-records/')) {
    return 'operational-records';
  }
  if (pathname === '/finance' || pathname.startsWith('/finance/')) return 'finance';
  if (pathname === '/procurement' || pathname.startsWith('/procurement/')) return 'procurement';
  if (pathname === '/forms' || pathname.startsWith('/forms/') || pathname === '/registrations') {
    return 'forms';
  }
  if (pathname === '/surveys') return 'surveys';
  if (pathname === '/events') return 'events';
  if (pathname === '/competitions') return 'competitions';
  if (pathname === '/challenges') return 'challenges';
  if (pathname === '/campaigns') return 'campaigns';
  return null;
}

export function isLegacyCommercePath(pathname: string): boolean {
  return (
    pathname === '/store-overview' ||
    pathname.startsWith('/sales') ||
    pathname.startsWith('/products') ||
    pathname.startsWith('/categories') ||
    pathname === '/pricing' ||
    pathname.startsWith('/inventory') ||
    pathname.startsWith('/purchasing') ||
    pathname.startsWith('/parties') ||
    pathname.startsWith('/cms') ||
    pathname === '/media' ||
    pathname.startsWith('/reports') ||
    pathname.startsWith('/operations') ||
    pathname === '/notifications' ||
    pathname.startsWith('/settings/staff') ||
    pathname === '/settings/roles' ||
    pathname === '/settings/business'
  );
}

/**
 * Determines the safest target path when switching from one workspace to another
 * so URL parameters and active module context never go out of sync.
 */
export function resolveTargetPathAfterWorkspaceSwitch(params: {
  currentPathname: string;
  targetWorkspace: Workspace;
  registeredModules?: readonly RegisteredModule[];
}): { targetPath: string; fallbackNotice?: string } {
  const { currentPathname, targetWorkspace, registeredModules = REGISTERED_MODULES_CATALOG } = params;
  const currentEnv = resolveOperationalEnvironment(currentPathname);

  if (currentEnv === 'platform' || currentEnv === 'organization') {
    return { targetPath: '/dashboard' };
  }

  if (currentPathname === '/dashboard') {
    return { targetPath: '/dashboard' };
  }

  const wsModuleMatch = /^\/workspaces\/[^/]+\/modules\/([^/]+)/.exec(currentPathname);
  if (wsModuleMatch) {
    const slug = wsModuleMatch[1];
    const mod = registeredModules.find((m) => m.routeSlug === slug);
    if (mod && isModuleAvailableInWorkspace({ moduleKey: mod.key, workspace: targetWorkspace, registeredModules })) {
      return { targetPath: `/workspaces/${targetWorkspace.id}/modules/${slug}` };
    }
    return {
      targetPath: `/workspaces/${targetWorkspace.id}`,
      fallbackNotice: mod
        ? `ماژول «${mod.titleFa}» در «${targetWorkspace.name}» فعال نیست؛ به کنسول فضای کاری هدایت شدید.`
        : undefined,
    };
  }

  if (/^\/workspaces\/[^/]+$/.test(currentPathname)) {
    return { targetPath: `/workspaces/${targetWorkspace.id}` };
  }

  if (currentPathname === '/personal' && targetWorkspace.ownerType !== 'personal') {
    return { targetPath: '/' };
  }

  const activeRouteModuleKey = resolveModuleKeyForPath(currentPathname);
  if (activeRouteModuleKey) {
    if (
      isModuleAvailableInWorkspace({
        moduleKey: activeRouteModuleKey,
        workspace: targetWorkspace,
        registeredModules,
      })
    ) {
      return { targetPath: currentPathname };
    }
    const mod = registeredModules.find((m) => m.key === activeRouteModuleKey);
    return {
      targetPath: `/workspaces/${targetWorkspace.id}`,
      fallbackNotice: mod
        ? `ماژول «${mod.titleFa}» در «${targetWorkspace.name}» فعال یا در دسترس نیست؛ به کنسول فضا هدایت شدید.`
        : undefined,
    };
  }

  if (isLegacyCommercePath(currentPathname)) {
    if (isCommerceSuiteEnabledForWorkspace({ workspace: targetWorkspace, registeredModules })) {
      return { targetPath: currentPathname };
    }
    return {
      targetPath: '/',
      fallbackNotice: `بخش عملیات فروشگاهی برای «${targetWorkspace.name}» فعال نیست؛ به نمای فضای کاری منتقل شدید.`,
    };
  }

  return { targetPath: currentPathname };
}

function buildPlatformSections(user: AuthUser): RegistryNavSection[] {
  const can = (perm: string) => hasVerifiedPermission(user.platformPermissions, 'platform', perm);
  const coreGroups: RegistryNavGroup[] = [];

  if (can('platform.overview.view')) {
    coreGroups.push({
      id: 'platform_overview',
      label: 'نمای کلی پلتفرم',
      environment: 'platform',
      sectionId: 'platform_core',
      sectionLabel: 'کنسول مدیریت پلتفرم',
      iconKey: 'shieldCheck',
      defaultPath: '/platform',
      items: [
        {
          label: 'نمای کلی پلتفرم',
          to: '/platform',
          end: true,
          iconKey: 'layoutDashboard',
          requiredPermission: 'platform.overview.view',
          permissionScope: 'platform',
          keywords: ['platform', 'پلتفرم', 'داشبورد', 'نمای کلی'],
        },
      ],
    });
  }

  const tenantItems: RegistryNavItem[] = [];
  if (can('platform.users.view')) {
    tenantItems.push({
      label: 'کاربران پلتفرم',
      to: '/platform/users',
      iconKey: 'users',
      requiredPermission: 'platform.users.view',
      permissionScope: 'platform',
      keywords: ['users', 'کاربران', 'پلتفرم'],
    });
  }
  if (can('platform.organizations.view')) {
    tenantItems.push({
      label: 'سازمان‌های پلتفرم',
      to: '/platform/organizations',
      iconKey: 'building',
      requiredPermission: 'platform.organizations.view',
      permissionScope: 'platform',
      keywords: ['organizations', 'tenants', 'سازمان‌ها', 'پلتفرم'],
    });
  }
  if (tenantItems.length > 0) {
    coreGroups.push({
      id: 'platform_tenants',
      label: 'کاربران و سازمان‌ها',
      environment: 'platform',
      sectionId: 'platform_core',
      sectionLabel: 'کنسول مدیریت پلتفرم',
      iconKey: 'users',
      defaultPath: tenantItems[0].to,
      items: tenantItems,
    });
  }

  if (can('platform.billing.view')) {
    coreGroups.push({
      id: 'platform_commercial',
      label: 'طرح‌ها، تعرفه و مالی',
      environment: 'platform',
      sectionId: 'platform_core',
      sectionLabel: 'کنسول مدیریت پلتفرم',
      iconKey: 'creditCard',
      defaultPath: '/platform/plans',
      items: [
        {
          label: 'طرح‌ها و قیمت‌گذاری',
          to: '/platform/plans',
          iconKey: 'layers',
          requiredPermission: 'platform.billing.view',
          permissionScope: 'platform',
          keywords: ['plans', 'pricing', 'طرح‌ها', 'قیمت‌گذاری'],
        },
        {
          label: 'مالیات و کدهای تخفیف',
          to: '/platform/tax-promotions',
          iconKey: 'receipt',
          requiredPermission: 'platform.billing.view',
          permissionScope: 'platform',
          keywords: ['tax', 'promo', 'مالیات', 'تخفیف'],
        },
        {
          label: 'مالی و تطبیق پرداخت',
          to: '/platform/billing',
          iconKey: 'creditCard',
          requiredPermission: 'platform.billing.view',
          permissionScope: 'platform',
          keywords: ['billing', 'reconciliation', 'پرداخت', 'تطبیق'],
        },
      ],
    });
  }

  const commsItems: RegistryNavItem[] = [];
  if (can('platform.messages.manage')) {
    commsItems.push({
      label: 'پیام‌رسان سراسری',
      to: '/platform/messages',
      iconKey: 'messageSquare',
      requiredPermission: 'platform.messages.manage',
      permissionScope: 'platform',
      keywords: ['messages', 'sys-msg', 'پیام سراسری', 'اطلاع‌رسانی'],
    });
  }
  if (can('platform.support.manage')) {
    commsItems.push({
      label: 'پشتیبانی پلتفرم',
      to: '/platform/support',
      iconKey: 'inbox',
      requiredPermission: 'platform.support.manage',
      permissionScope: 'platform',
      keywords: ['support', 'tickets', 'پشتیبانی', 'تیکت'],
    });
  }
  if (commsItems.length > 0) {
    coreGroups.push({
      id: 'platform_comms',
      label: 'اطلاع‌رسانی و پشتیبانی',
      environment: 'platform',
      sectionId: 'platform_core',
      sectionLabel: 'کنسول مدیریت پلتفرم',
      iconKey: 'messageSquare',
      defaultPath: commsItems[0].to,
      items: commsItems,
    });
  }

  const opsItems: RegistryNavItem[] = [];
  if (can('platform.security.view')) {
    opsItems.push({
      label: 'امنیت و نشست‌ها',
      to: '/platform/security',
      iconKey: 'shieldCheck',
      requiredPermission: 'platform.security.view',
      permissionScope: 'platform',
      keywords: ['security', 'sessions', 'mfa', 'امنیت', 'نشست‌ها'],
    });
  }
  if (can('platform.operations.view')) {
    opsItems.push(
      {
        label: 'عملیات و پشتیبان‌گیری',
        to: '/platform/operations',
        iconKey: 'activity',
        requiredPermission: 'platform.operations.view',
        permissionScope: 'platform',
        keywords: ['operations', 'backup', 'incident', 'عملیات', 'رخداد', 'پشتیبان'],
      },
      {
        label: 'سلامت داده و یکپارچگی',
        to: '/platform/integrity',
        iconKey: 'clipboard',
        requiredPermission: 'platform.operations.view',
        permissionScope: 'platform',
        keywords: ['integrity', 'health', 'یکپارچگی', 'سلامت داده'],
      }
    );
  }
  if (opsItems.length > 0) {
    coreGroups.push({
      id: 'platform_ops',
      label: 'امنیت، عملیات و سلامت',
      environment: 'platform',
      sectionId: 'platform_core',
      sectionLabel: 'کنسول مدیریت پلتفرم',
      iconKey: 'activity',
      defaultPath: opsItems[0].to,
      items: opsItems,
    });
  }

  const configItems: RegistryNavItem[] = [];
  if (can('platform.overview.view') || can('platform.operations.view')) {
    configItems.push({
      label: 'ماژول‌ها و مصرف منابع',
      to: '/platform/modules',
      iconKey: 'layers',
      requiredPermission: 'platform.overview.view',
      permissionScope: 'platform',
      keywords: ['modules', 'resources', 'quotas', 'ماژول‌ها', 'مصرف منابع', 'سهمیه', 'فعال‌سازی'],
    });
  }
  if (can('platform.overview.view') || can('platform.messages.manage')) {
    configItems.push({
      label: 'محتوا و صفحات سامانه',
      to: '/platform/cms',
      iconKey: 'fileText',
      requiredPermission: 'platform.overview.view',
      permissionScope: 'platform',
      keywords: ['cms', 'pages', 'content', 'seo', 'محتوا', 'صفحات سامانه', 'سئو', 'راهنما'],
    });
  }
  if (can('platform.overview.view') || can('platform.operations.view')) {
    configItems.push({
      label: 'تنظیمات پلتفرم',
      to: '/platform/settings',
      end: true,
      iconKey: 'settings',
      requiredPermission: 'platform.overview.view',
      permissionScope: 'platform',
      keywords: ['settings', 'config', 'maintenance', 'تنظیمات پلتفرم', 'پیکربندی'],
    });
  }
  if (configItems.length > 0) {
    coreGroups.push({
      id: 'platform_config',
      label: 'ماژول‌ها، محتوا و تنظیمات',
      environment: 'platform',
      sectionId: 'platform_core',
      sectionLabel: 'کنسول مدیریت پلتفرم',
      iconKey: 'settings',
      defaultPath: configItems[0].to,
      items: configItems,
    });
  }

  const sections: RegistryNavSection[] = [];
  if (coreGroups.length > 0) {
    sections.push({
      id: 'platform_core',
      label: 'کنسول مدیریت پلتفرم',
      groups: coreGroups,
    });
  }

  return sections;
}

function buildOrganizationSections(params: {
  activeOrganization: Organization | null;
  workspaces: readonly Workspace[];
}): RegistryNavSection[] {
  const { activeOrganization, workspaces } = params;
  const sections: RegistryNavSection[] = [];

  const orgGroups: RegistryNavGroup[] = [
    {
      id: 'org_directory',
      label: 'فهرست سازمان‌های من',
      environment: 'organization',
      sectionId: 'org_governance',
      sectionLabel: 'مدیریت سازمان',
      iconKey: 'building',
      defaultPath: '/organizations',
      items: [
        {
          label: 'فهرست سازمان‌های من',
          to: '/organizations',
          end: true,
          keywords: ['organizations', 'سازمان‌ها', 'فهرست'],
        },
      ],
    },
  ];

  if (activeOrganization) {
    const canOrg = (perm: string) =>
      hasVerifiedPermission(activeOrganization.myPermissions, 'organization', perm);

    if (canOrg('organization.view')) {
      orgGroups.push({
        id: 'org_overview',
        label: 'نمای کلی سازمان',
        environment: 'organization',
        sectionId: 'org_governance',
        sectionLabel: 'مدیریت سازمان',
        iconKey: 'layoutGrid',
        defaultPath: `/organizations/${activeOrganization.id}`,
        items: [
          {
            label: 'نمای کلی سازمان',
            to: `/organizations/${activeOrganization.id}`,
            end: true,
            requiredPermission: 'organization.view',
            permissionScope: 'organization',
            keywords: ['overview', 'نمای کلی سازمان', activeOrganization.name],
          },
        ],
      });
    }

    const accessItems: RegistryNavItem[] = [];
    if (canOrg('organization.members.view')) {
      accessItems.push({
        label: 'اعضای سازمان',
        to: `/organizations/${activeOrganization.id}/members`,
        requiredPermission: 'organization.members.view',
        permissionScope: 'organization',
        keywords: ['members', 'اعضا', 'کاربران سازمان'],
      });
    }
    if (canOrg('organization.invitations.manage')) {
      accessItems.push({
        label: 'دعوت‌نامه‌های سازمان',
        to: `/organizations/${activeOrganization.id}/invitations`,
        requiredPermission: 'organization.invitations.manage',
        permissionScope: 'organization',
        keywords: ['invitations', 'دعوت‌نامه', 'دعوت عضو'],
      });
    }
    if (canOrg('organization.roles.view')) {
      accessItems.push({
        label: 'نقش‌ها و مجوزها',
        to: `/organizations/${activeOrganization.id}/roles`,
        requiredPermission: 'organization.roles.view',
        permissionScope: 'organization',
        keywords: ['roles', 'permissions', 'rbac', 'نقش‌ها', 'مجوزها'],
      });
    }
    if (accessItems.length > 0) {
      orgGroups.push({
        id: 'org_access',
        label: 'اعضا و دسترسی‌ها',
        environment: 'organization',
        sectionId: 'org_governance',
        sectionLabel: 'مدیریت سازمان',
        iconKey: 'users',
        defaultPath: accessItems[0].to,
        items: accessItems,
      });
    }

    if (canOrg('organization.billing.view')) {
      orgGroups.push({
        id: 'org_billing',
        label: 'اشتراک و مالی سازمان',
        environment: 'organization',
        sectionId: 'org_governance',
        sectionLabel: 'مدیریت سازمان',
        iconKey: 'creditCard',
        defaultPath: `/organizations/${activeOrganization.id}/billing`,
        items: [
          {
            label: 'اشتراک و سهمیه سازمان',
            to: `/organizations/${activeOrganization.id}/billing`,
            end: true,
            requiredPermission: 'organization.billing.view',
            permissionScope: 'organization',
            keywords: ['billing', 'quota', 'اشتراک', 'سهمیه سازمان'],
          },
          {
            label: 'طرح‌ها و ارتقای سازمان',
            to: `/organizations/${activeOrganization.id}/billing/plans`,
            requiredPermission: 'organization.billing.view',
            permissionScope: 'organization',
            keywords: ['plans', 'upgrade', 'طرح‌ها', 'ارتقا'],
          },
          {
            label: 'پیش‌فاکتور، سفارش و پرداخت',
            to: `/organizations/${activeOrganization.id}/billing/checkout`,
            requiredPermission: 'organization.billing.view',
            permissionScope: 'organization',
            keywords: ['checkout', 'order', 'پیش‌فاکتور', 'پرداخت'],
          },
          {
            label: 'سوابق مالی سازمان',
            to: `/organizations/${activeOrganization.id}/billing/history`,
            requiredPermission: 'organization.billing.view',
            permissionScope: 'organization',
            keywords: ['history', 'invoices', 'سوابق مالی', 'صورت‌حساب'],
          },
        ],
      });
    }

    if (canOrg('organization.settings.manage')) {
      orgGroups.push({
        id: 'org_settings',
        label: 'تنظیمات سازمان',
        environment: 'organization',
        sectionId: 'org_governance',
        sectionLabel: 'مدیریت سازمان',
        iconKey: 'settings',
        defaultPath: `/organizations/${activeOrganization.id}/settings`,
        items: [
          {
            label: 'تنظیمات سازمان',
            to: `/organizations/${activeOrganization.id}/settings`,
            requiredPermission: 'organization.settings.manage',
            permissionScope: 'organization',
            keywords: ['settings', 'تنظیمات سازمان'],
          },
        ],
      });
    }
  }

  sections.push({
    id: 'org_governance',
    label: activeOrganization ? `مدیریت ${activeOrganization.name}` : 'مدیریت سازمان‌ها',
    groups: orgGroups,
  });

  // Organization's Workspaces quick jump section
  const orgWorkspaces = activeOrganization
    ? workspaces.filter(
        (w) => w.ownerType === 'organization' && w.ownerId === activeOrganization.id
      )
    : [];
  const wsItems: RegistryNavItem[] = [
    ...(activeOrganization
      ? [
          {
            label: 'مدیریت فضاهای کاری سازمان',
            to: `/organizations/${activeOrganization.id}/workspaces`,
            end: true,
            keywords: ['organization workspaces', 'فضاهای کاری سازمان', 'مدیریت فضاها'],
          } as RegistryNavItem,
        ]
      : []),
    ...orgWorkspaces.map((ws) => ({
      label: ws.name,
      to: `/workspaces/${ws.id}`,
      end: true,
      targetShell: 'workspace' as OperationalShell,
      targetWorkspaceId: ws.id,
      keywords: ['workspace', 'فضای کاری', ws.name],
    })),
    {
      label: 'فهرست همه فضاهای کاری',
      to: '/workspaces',
      end: true,
      targetShell: 'workspace' as OperationalShell,
      keywords: ['workspaces', 'فضاهای کاری'],
    },
  ];
  sections.push({
    id: 'org_workspaces',
    label: 'فضاهای کاری سازمان',
    groups: [
      {
        id: 'org_workspaces_list',
        label: 'فضاهای کاری',
        environment: 'organization',
        sectionId: 'org_workspaces',
        sectionLabel: 'فضاهای کاری سازمان',
        iconKey: 'layers',
        defaultPath: wsItems[0]?.to ?? '/workspaces',
        items: wsItems,
      },
    ],
  });

  sections.push({
    id: 'org_account_services',
    label: 'خدمات مشترک حساب',
    groups: [
      {
        id: 'account_services',
        label: 'حساب و خدمات مشترک',
        environment: 'organization',
        sectionId: 'org_account_services',
        sectionLabel: 'خدمات مشترک حساب',
        iconKey: 'userCog',
        defaultPath: '/inbox',
        items: [
          { label: 'صندوق اقدامات و دعوت‌ها', to: '/inbox', targetShell: 'workspace' },
          { label: 'پیام‌های سیستمی', to: '/messages', targetShell: 'workspace' },
          { label: 'پشتیبانی و تیکت‌ها', to: '/support', targetShell: 'workspace' },
          { label: 'پروفایل و امنیت حساب', to: '/account/settings', targetShell: 'workspace' },
        ],
      },
    ],
  });

  return sections;
}

function buildWorkspaceSections(params: {
  activeWorkspace: Workspace;
  organizations: readonly Organization[];
  registeredModules: readonly RegisteredModule[];
  commerceEnabled: boolean;
}): RegistryNavSection[] {
  const { activeWorkspace, organizations, registeredModules, commerceEnabled } = params;
  const hasMod = (key: string) =>
    isModuleAvailableInWorkspace({
      moduleKey: key,
      workspace: activeWorkspace,
      registeredModules,
    });

  const sections: RegistryNavSection[] = [];

  // 1. Workspace Home & Directory
  const homeItems: RegistryNavItem[] = [
    {
      label: 'کنسول و مدیریت ماژول‌ها',
      to: `/workspaces/${activeWorkspace.id}`,
      end: true,
      keywords: ['modules', 'workspace', 'ماژول‌ها', 'کنسول فضا'],
    },
    {
      label: 'میز یکپارچه برنامه‌ها',
      to: '/programs',
      keywords: ['programs', 'event hub', 'میز یکپارچه', 'برنامه', 'رویداد یکپارچه'],
    },
    {
      label: 'فهرست همه فضاهای کاری',
      to: '/workspaces',
      end: true,
      keywords: ['workspaces', 'فضاهای کاری'],
    },
  ];
  if (activeWorkspace.ownerType === 'personal') {
    homeItems.push({
      label: 'داشبورد حساب شخصی',
      to: '/personal',
      end: true,
      keywords: ['personal', 'حساب شخصی'],
    });
  }

  sections.push({
    id: 'ws_home',
    label: 'فضای کاری فعال',
    groups: [
      {
        id: 'workspace_home',
        label: 'خانه فضای کاری',
        environment: 'workspace',
        sectionId: 'ws_home',
        sectionLabel: 'فضای کاری فعال',
        iconKey: 'layoutDashboard',
        defaultPath: '/dashboard',
        items: [
          {
            label: 'خانه فضای کاری',
            to: '/dashboard',
            end: true,
            keywords: ['home', 'dashboard', 'خانه', 'داشبورد', 'میز کار روزانه'],
          },
        ],
      },
      {
        id: 'workspace_hub',
        label: 'مرکز حساب و فضاها',
        environment: 'workspace',
        sectionId: 'ws_home',
        sectionLabel: 'فضای کاری فعال',
        iconKey: 'layoutGrid',
        defaultPath: '/',
        items: [
          {
            label: 'مرکز حساب و فضاها',
            to: '/',
            end: true,
            keywords: ['hub', 'accounts', 'workspaces', 'مرکز فضاها', 'مدیریت حساب'],
          },
        ],
      },
      {
        id: 'workspaces_account',
        label: 'فضا و ماژول‌ها',
        environment: 'workspace',
        sectionId: 'ws_home',
        sectionLabel: 'فضای کاری فعال',
        iconKey: 'layers',
        defaultPath: `/workspaces/${activeWorkspace.id}`,
        items: homeItems,
      },
    ],
  });

  // 2. Planning & Execution
  const planningGroups: RegistryNavGroup[] = [];
  const pmItems: RegistryNavItem[] = [];
  if (hasMod('projects')) {
    pmItems.push(
      { label: 'پورتفولیو و نمای کلی پروژه‌ها', to: '/projects', end: true, moduleKey: 'projects', keywords: ['pm', 'projects', 'پروژه‌ها'] },
      { label: 'فهرست پروژه‌ها و الگوها', to: '/projects/list', end: true, moduleKey: 'projects', keywords: ['projects list', 'فهرست پروژه‌ها'] }
    );
  }
  if (hasMod('tasks')) {
    pmItems.push({
      label: 'کارتابل جامع وظایف',
      to: '/tasks',
      end: true,
      moduleKey: 'tasks',
      keywords: ['tasks', 'todo', 'وظایف', 'کارتابل'],
    });
  }
  if (hasMod('projects')) {
    pmItems.push(
      { label: 'برنامه‌ریزی، گانت و مسیر بحرانی', to: '/projects/planning', end: true, moduleKey: 'projects', keywords: ['gantt', 'wbs', 'برنامه‌ریزی', 'گانت'] },
      { label: 'منابع، ظرفیت و بار کاری', to: '/projects/resources', end: true, moduleKey: 'projects', keywords: ['resources', 'منابع', 'ظرفیت'] },
      { label: 'کنترل مالی و تدارکات پروژه‌ها', to: '/projects/financials', end: true, moduleKey: 'projects', keywords: ['project budget', 'مالی پروژه'] },
      { label: 'ریسک‌ها، موانع و تغییرات', to: '/projects/risks', end: true, moduleKey: 'projects', keywords: ['risks', 'cr', 'ریسک', 'تغییرات'] },
      { label: 'گزارش‌ها و پیش‌بینی تحویل', to: '/projects/reports', end: true, moduleKey: 'projects', keywords: ['pm reports', 'گزارش پروژه'] },
      { label: 'تنظیمات و الگوهای پروژه', to: '/projects/admin', end: true, moduleKey: 'projects', keywords: ['pm admin', 'تنظیمات پروژه'] }
    );
  }
  if (pmItems.length > 0) {
    planningGroups.push({
      id: 'projects_module',
      label: hasMod('projects') && hasMod('tasks') ? 'پروژه‌ها و وظایف' : hasMod('projects') ? 'مدیریت پروژه‌ها' : 'کارتابل وظایف',
      environment: 'workspace',
      sectionId: 'ws_planning',
      sectionLabel: 'برنامه‌ریزی و اجرا',
      iconKey: 'folderKanban',
      defaultPath: pmItems[0].to,
      moduleKey: hasMod('projects') ? 'projects' : 'tasks',
      items: pmItems,
    });
  }

  if (hasMod('calendar')) {
    planningGroups.push({
      id: 'calendar_module',
      label: 'تقویم و رزرواسیون',
      environment: 'workspace',
      sectionId: 'ws_planning',
      sectionLabel: 'برنامه‌ریزی و اجرا',
      iconKey: 'calendar',
      defaultPath: '/calendar',
      moduleKey: 'calendar',
      items: [
        { label: 'نمای اصلی تقویم و رویدادها', to: '/calendar', end: true, moduleKey: 'calendar', keywords: ['calendar', 'تقویم'] },
        { label: 'تقویم‌ها و استثنای تکرارها', to: '/calendar/calendars', end: true, moduleKey: 'calendar', keywords: ['calendars', 'تقویم‌ها'] },
        { label: 'برنامه‌ریزی تیم و تداخل', to: '/calendar/team', end: true, moduleKey: 'calendar', keywords: ['team calendar', 'برنامه‌ریزی تیم'] },
        { label: 'اتاق‌ها و رزرو منابع', to: '/calendar/resources', end: true, moduleKey: 'calendar', keywords: ['rooms', 'booking', 'رزرو اتاق'] },
        { label: 'تحلیل زمان و اشغال منابع', to: '/calendar/reports', end: true, moduleKey: 'calendar', keywords: ['calendar analytics', 'تحلیل زمان'] },
        { label: 'تنظیمات تقویم و خروجی', to: '/calendar/admin', end: true, moduleKey: 'calendar', keywords: ['ics', 'تنظیمات تقویم'] },
      ],
    });
  }

  if (hasMod('meetings')) {
    planningGroups.push({
      id: 'meetings_module',
      label: 'جلسات و مصوبات',
      environment: 'workspace',
      sectionId: 'ws_planning',
      sectionLabel: 'برنامه‌ریزی و اجرا',
      iconKey: 'video',
      defaultPath: '/meetings',
      moduleKey: 'meetings',
      items: [
        { label: 'میز کار تخصصی جلسات', to: '/meetings', end: true, moduleKey: 'meetings', keywords: ['meetings', 'جلسات'] },
        { label: 'فهرست جلسات و سری‌ها', to: '/meetings/list', end: true, moduleKey: 'meetings', keywords: ['meetings list', 'فهرست جلسات'] },
        { label: 'دفتر مصوبات و پیگیری‌ها', to: '/meetings/decisions', end: true, moduleKey: 'meetings', keywords: ['decisions', 'مصوبات'] },
        { label: 'گزارش اثربخشی جلسات', to: '/meetings/reports', end: true, moduleKey: 'meetings', keywords: ['meeting reports', 'گزارش جلسات'] },
        { label: 'انواع، حدنصاب و الگوها', to: '/meetings/admin', end: true, moduleKey: 'meetings', keywords: ['meeting admin', 'تنظیمات جلسات'] },
      ],
    });
  }

  if (hasMod('goals')) {
    planningGroups.push({
      id: 'goals_module',
      label: 'اهداف و نتایج کلیدی',
      environment: 'workspace',
      sectionId: 'ws_planning',
      sectionLabel: 'برنامه‌ریزی و اجرا',
      iconKey: 'target',
      defaultPath: '/goals',
      moduleKey: 'goals',
      items: [
        { label: 'نمای کلی اهداف', to: '/goals', end: true, moduleKey: 'goals', keywords: ['goals', 'okr', 'اهداف'] },
        { label: 'برنامه‌ریزی و سلسله‌مراتب', to: '/goals/planning', end: true, moduleKey: 'goals', keywords: ['goals planning', 'برنامه‌ریزی اهداف'] },
        { label: 'چرخه‌ها و نتایج کلیدی', to: '/goals/okrs', end: true, moduleKey: 'goals', keywords: ['okr', 'key results', 'نتایج کلیدی'] },
        { label: 'چک‌این، ابتکارات و بازبینی‌ها', to: '/goals/execution', end: true, moduleKey: 'goals', keywords: ['check-in', 'بازبینی اهداف'] },
        { label: 'گزارش‌ها و تحلیل اهداف', to: '/goals/reports', end: true, moduleKey: 'goals', keywords: ['goals reports', 'تحلیل اهداف'] },
        { label: 'تنظیمات و پشتیبان اهداف', to: '/goals/admin', end: true, moduleKey: 'goals', keywords: ['goals admin', 'تنظیمات اهداف'] },
      ],
    });
  }

  if (hasMod('habits')) {
    planningGroups.push({
      id: 'habits_module',
      label: 'عادت‌ها و بهره‌وری',
      environment: 'workspace',
      sectionId: 'ws_planning',
      sectionLabel: 'برنامه‌ریزی و اجرا',
      iconKey: 'flame',
      defaultPath: '/habits',
      moduleKey: 'habits',
      items: [
        { label: 'میز امروز و ثبت عادت‌ها', to: '/habits', end: true, moduleKey: 'habits', keywords: ['habits', 'عادت‌ها'] },
        { label: 'فهرست، برنامه و الگوها', to: '/habits/directory', end: true, moduleKey: 'habits', keywords: ['habits directory', 'فهرست عادت‌ها'] },
        { label: 'شبکه پیگیری و ژورنال', to: '/habits/tracking', end: true, moduleKey: 'habits', keywords: ['tracking', 'پیگیری عادت'] },
        { label: 'روتین‌ها و دستاوردها', to: '/habits/programs', end: true, moduleKey: 'habits', keywords: ['routines', 'روتین‌ها'] },
        { label: 'گزارش ثبات و تداوم', to: '/habits/reports', end: true, moduleKey: 'habits', keywords: ['streaks', 'گزارش ثبات'] },
        { label: 'تنظیمات و ممیزی عادت‌ها', to: '/habits/admin', end: true, moduleKey: 'habits', keywords: ['habits admin', 'تنظیمات عادت‌ها'] },
      ],
    });
  }

  if (planningGroups.length > 0) {
    sections.push({
      id: 'ws_planning',
      label: 'برنامه‌ریزی و اجرا',
      groups: planningGroups,
    });
  }

  // 3. Knowledge, Assets & Content
  const knowledgeGroups: RegistryNavGroup[] = [];
  if (hasMod('notes')) {
    knowledgeGroups.push({
      id: 'notes_module',
      label: 'یادداشت و پایگاه دانش',
      environment: 'workspace',
      sectionId: 'ws_knowledge',
      sectionLabel: 'دانش، دارایی و محتوا',
      iconKey: 'bookOpen',
      defaultPath: '/notes',
      moduleKey: 'notes',
      items: [
        { label: 'میز کار و ویرایشگر یادداشت', to: '/notes', end: true, moduleKey: 'notes', keywords: ['notes', 'wiki', 'یادداشت', 'دانش'] },
        { label: 'دفترچه‌ها و فضای دانش', to: '/notes/notebooks', end: true, moduleKey: 'notes', keywords: ['notebooks', 'دفترچه‌ها'] },
        { label: 'کشف، برچسب‌ها و گراف پیوند', to: '/notes/discovery', end: true, moduleKey: 'notes', keywords: ['tags', 'backlinks', 'گراف پیوند'] },
        { label: 'الگوهای آماده یادداشت', to: '/notes/templates', end: true, moduleKey: 'notes', keywords: ['templates', 'الگوهای یادداشت'] },
        { label: 'گزارش‌ها و سلامت دانش', to: '/notes/reports', end: true, moduleKey: 'notes', keywords: ['notes reports', 'سلامت دانش'] },
      ],
    });
  }

  if (hasMod('dam')) {
    knowledgeGroups.push({
      id: 'dam_module',
      label: 'دارایی‌های دیجیتال',
      environment: 'workspace',
      sectionId: 'ws_knowledge',
      sectionLabel: 'دانش، دارایی و محتوا',
      iconKey: 'fileImage',
      defaultPath: '/dam',
      moduleKey: 'dam',
      items: [
        { label: 'کتابخانه دارایی‌های رسانه‌ای', to: '/dam', end: true, moduleKey: 'dam', keywords: ['dam', 'assets', 'رسانه', 'فایل'] },
        { label: 'پوشه‌ها، مجموعه‌ها و تاکسونومی', to: '/dam/organize', end: true, moduleKey: 'dam', keywords: ['collections', 'پوشه‌ها'] },
        { label: 'حقوق استفاده، تأیید و انقضا', to: '/dam/governance', end: true, moduleKey: 'dam', keywords: ['rights', 'حقوق استفاده'] },
        { label: 'ردیابی استفاده در ماژول‌ها', to: '/dam/usage', end: true, moduleKey: 'dam', keywords: ['usage', 'ردیابی استفاده'] },
        { label: 'گزارش‌ها و حاکمیت دارایی‌ها', to: '/dam/reports', end: true, moduleKey: 'dam', keywords: ['dam reports', 'گزارش دارایی'] },
      ],
    });
  }

  if (hasMod('content')) {
    knowledgeGroups.push({
      id: 'content_module',
      label: 'عملیات محتوا',
      environment: 'workspace',
      sectionId: 'ws_knowledge',
      sectionLabel: 'دانش، دارایی و محتوا',
      iconKey: 'fileText',
      defaultPath: '/content',
      moduleKey: 'content',
      items: [
        { label: 'میز تحریریه و اقلام محتوا', to: '/content', end: true, moduleKey: 'content', keywords: ['content', 'editorial', 'تحریریه', 'محتوا'] },
        { label: 'ایده‌ها و بریف محتوایی', to: '/content/ideas', end: true, moduleKey: 'content', keywords: ['ideas', 'brief', 'بریف'] },
        { label: 'چرخه‌بازبینی و دروازه کیفیت', to: '/content/workflow', end: true, moduleKey: 'content', keywords: ['review', 'کیفیت محتوا'] },
        { label: 'تقویم تحریریه و زمان‌بندی', to: '/content/calendar', end: true, moduleKey: 'content', keywords: ['editorial calendar', 'تقویم تحریریه'] },
        { label: 'انتشار و کانال‌های محتوا', to: '/content/publications', end: true, moduleKey: 'content', keywords: ['publications', 'انتشار'] },
        { label: 'گزارش‌های تحریریه', to: '/content/reports', end: true, moduleKey: 'content', keywords: ['content reports', 'گزارش تحریریه'] },
      ],
    });
  }

  if (knowledgeGroups.length > 0) {
    sections.push({
      id: 'ws_knowledge',
      label: 'دانش، دارایی و محتوا',
      groups: knowledgeGroups,
    });
  }

  // 4. Customers & Engagement
  const growthGroups: RegistryNavGroup[] = [];
  if (hasMod('crm')) {
    growthGroups.push({
      id: 'crm_module',
      label: 'ارتباط با مشتریان',
      environment: 'workspace',
      sectionId: 'ws_growth',
      sectionLabel: 'مشتریان و تعامل',
      iconKey: 'handshake',
      defaultPath: '/crm',
      moduleKey: 'crm',
      items: [
        { label: 'نمای کلی', to: '/crm', end: true, moduleKey: 'crm', keywords: ['crm', 'مشتریان', 'فروش', 'کارتابل فروش', 'نمای کلی'] },
        { label: 'مخاطبان و شرکت‌ها', to: '/crm/customers', end: true, moduleKey: 'crm', keywords: ['contacts', 'accounts', 'customer', 'مشتری', 'مشتریان', 'مخاطبان', 'شرکت‌ها', 'ادغام'] },
        { label: 'سرنخ‌ها', to: '/crm/leads', end: true, moduleKey: 'crm', keywords: ['leads', 'qualification', 'سرنخ‌ها', 'صلاحیت‌سنجی'] },
        { label: 'فرصت‌های فروش', to: '/crm/opportunities', end: true, moduleKey: 'crm', keywords: ['pipeline', 'opportunities', 'deals', 'پایپ‌لاین', 'فرصت‌های فروش', 'جریان فروش'] },
        { label: 'پیشنهادهای فروش', to: '/crm/proposals', end: true, moduleKey: 'crm', keywords: ['proposals', 'quotes', 'پیشنهاد فروش', 'پیش‌فاکتور', 'بازنگری'] },
        { label: 'فعالیت‌ها و پیگیری‌ها', to: '/crm/activities', end: true, moduleKey: 'crm', keywords: ['activities', 'follow-up', 'فعالیت‌ها', 'پیگیری', 'ارتباطات', 'تماس'] },
        { label: 'بازاریابی', to: '/crm/marketing', end: true, moduleKey: 'crm', keywords: ['marketing', 'segments', 'بازاریابی', 'دسته‌بندی مخاطبان'] },
        { label: 'خدمات مشتری', to: '/crm/service-cases', end: true, moduleKey: 'crm', keywords: ['cases', 'service', 'خدمات مشتری', 'پرونده'] },
        { label: 'گزارش‌ها و اهداف', to: '/crm/reports', end: true, moduleKey: 'crm', keywords: ['crm reports', 'targets', 'گزارش فروش', 'اهداف فروش'] },
        { label: 'تنظیمات CRM', to: '/crm/admin', end: true, moduleKey: 'crm', keywords: ['crm admin', 'تنظیمات crm', 'قواعد', 'ممیزی'] },
      ],
    });
  }

  const engagementItems: RegistryNavItem[] = [];
  if (hasMod('forms')) {
    engagementItems.push(
      { label: 'فرم‌ساز', to: '/forms', moduleKey: 'forms', keywords: ['forms', 'فرم‌ساز'] },
      { label: 'ثبت‌نام‌ها، شرکت‌کنندگان و تیم‌ها', to: '/registrations', moduleKey: 'forms', keywords: ['registrations', 'ثبت‌نام‌ها'] }
    );
  }
  if (hasMod('surveys')) {
    engagementItems.push({ label: 'نظرسنجی و تحلیل آمار', to: '/surveys', moduleKey: 'surveys', keywords: ['surveys', 'نظرسنجی'] });
  }
  if (hasMod('events')) {
    engagementItems.push(
      { label: 'مدیریت رویدادها', to: '/events', moduleKey: 'events', keywords: ['events', 'رویدادها'] },
      { label: 'میز یکپارچه برنامه‌ها', to: '/programs', moduleKey: 'events', keywords: ['programs', 'میز یکپارچه', 'برنامه'] }
    );
  }
  if (hasMod('competitions')) {
    engagementItems.push({ label: 'مدیریت مسابقات و داوری', to: '/competitions', moduleKey: 'competitions', keywords: ['competitions', 'مسابقات'] });
  }
  if (hasMod('challenges')) {
    engagementItems.push({ label: 'مدیریت چالش‌ها و پیشرفت', to: '/challenges', moduleKey: 'challenges', keywords: ['challenges', 'چالش‌ها'] });
  }
  if (hasMod('campaigns')) {
    engagementItems.push({ label: 'مدیریت کمپین‌ها', to: '/campaigns', moduleKey: 'campaigns', keywords: ['campaigns', 'کمپین‌ها'] });
  }
  if (engagementItems.length > 0) {
    growthGroups.push({
      id: 'engagement_modules',
      label: 'فرم، رویداد و کمپین',
      environment: 'workspace',
      sectionId: 'ws_growth',
      sectionLabel: 'مشتریان و تعامل',
      iconKey: 'clipboard',
      defaultPath: engagementItems[0].to,
      items: engagementItems,
    });
  }

  if (growthGroups.length > 0) {
    sections.push({
      id: 'ws_growth',
      label: 'مشتریان و تعامل',
      groups: growthGroups,
    });
  }

  // 5. Operations, Finance, HRM & Collaboration
  const opsGroups: RegistryNavGroup[] = [];
  if (hasMod('finance')) {
    opsGroups.push({
      id: 'finance',
      label: 'مالی و حسابداری',
      environment: 'workspace',
      sectionId: 'ws_operations',
      sectionLabel: 'عملیات، مالی و همکاری',
      iconKey: 'wallet',
      defaultPath: '/finance',
      moduleKey: 'finance',
      items: [
        { label: 'نمای کلی مالی', to: '/finance', end: true, moduleKey: 'finance', keywords: ['finance', 'مالی', 'حسابداری'] },
        { label: 'حسابداری، اسناد و دفتر کل', to: '/finance/accounting', moduleKey: 'finance', keywords: ['accounting', 'ledger', 'دفتر کل'] },
        { label: 'ثبت سند حسابداری جدید', to: '/finance/journals/new', end: true, moduleKey: 'finance', keywords: ['journal', 'سند حسابداری'] },
        { label: 'حساب‌های دریافتنی و فروش', to: '/finance/receivables', moduleKey: 'finance', keywords: ['ar', 'receivables', 'invoice', 'invoices', 'فاکتور', 'فاکتور فروش', 'دریافتنی'] },
        { label: 'حساب‌های پرداختنی و خرید', to: '/finance/payables', moduleKey: 'finance', keywords: ['ap', 'payables', 'bill', 'invoice', 'فاکتور خرید', 'پرداختنی'] },
        { label: 'خزانه‌داری، بانک و تطبیق', to: '/finance/treasury', moduleKey: 'finance', keywords: ['treasury', 'bank', 'خزانه‌داری'] },
        { label: 'درآمدها، هزینه‌ها و تکرارشونده', to: '/finance/income-expenses', moduleKey: 'finance', keywords: ['expenses', 'درآمد', 'هزینه'] },
        { label: 'بودجه، مراکز هزینه و پروژه‌ها', to: '/finance/budgets', moduleKey: 'finance', keywords: ['budgets', 'بودجه', 'مراکز هزینه'] },
        { label: 'گزارش‌های مالی رسمی', to: '/finance/reports', moduleKey: 'finance', keywords: ['financial reports', 'گزارش مالی'] },
        { label: 'تقویم سررسیدها و جریان نقد', to: '/finance/due-calendar', moduleKey: 'finance', keywords: ['cashflow', 'سررسید'] },
        { label: 'تنظیمات مالی، مالیات و ممیزی', to: '/finance/admin', moduleKey: 'finance', keywords: ['finance admin', 'تنظیمات مالی'] },
      ],
    });
  }

  if (hasMod('procurement')) {
    opsGroups.push({
      id: 'procurement_module',
      label: 'تدارکات و خرید',
      environment: 'workspace',
      sectionId: 'ws_operations',
      sectionLabel: 'عملیات، مالی و همکاری',
      iconKey: 'shoppingCart',
      defaultPath: '/procurement',
      moduleKey: 'procurement',
      items: [
        {
          label: 'تدارکات و خرید',
          to: '/procurement',
          end: true,
          moduleKey: 'procurement',
          keywords: ['procurement', 'p2p', 'تدارکات', 'خرید'],
        },
      ],
    });
  }

  if (hasMod('hrm')) {
    opsGroups.push({
      id: 'hrm_module',
      label: 'منابع انسانی',
      environment: 'workspace',
      sectionId: 'ws_operations',
      sectionLabel: 'عملیات، مالی و همکاری',
      iconKey: 'briefcase',
      defaultPath: '/hrm',
      moduleKey: 'hrm',
      items: [
        { label: 'نمای کلی منابع انسانی', to: '/hrm', end: true, moduleKey: 'hrm', keywords: ['hrm', 'hr', 'منابع انسانی'] },
        { label: 'کارکنان و پرونده‌ها', to: '/hrm/employees', end: true, moduleKey: 'hrm', keywords: ['employees', 'کارکنان'] },
        { label: 'ثبت کارمند جدید', to: '/hrm/employees/new', end: true, moduleKey: 'hrm', keywords: ['new employee', 'ثبت کارمند'] },
        { label: 'ساختار سازمانی و سمت‌ها', to: '/hrm/organization', end: true, moduleKey: 'hrm', keywords: ['org chart', 'ساختار سازمانی'] },
        { label: 'جذب و استخدام', to: '/hrm/recruitment', end: true, moduleKey: 'hrm', keywords: ['ats', 'recruitment', 'استخدام'] },
        { label: 'آغاز و خاتمه همکاری', to: '/hrm/lifecycle', end: true, moduleKey: 'hrm', keywords: ['onboarding', 'همکاری'] },
        { label: 'قراردادها و سوابق حکمی', to: '/hrm/contracts', end: true, moduleKey: 'hrm', keywords: ['contracts', 'قراردادها'] },
        { label: 'حضور، شیفت و کارکرد', to: '/hrm/attendance', end: true, moduleKey: 'hrm', keywords: ['attendance', 'timesheet', 'حضور و غیاب'] },
        { label: 'مرخصی و مانده استحقاقی', to: '/hrm/leave', end: true, moduleKey: 'hrm', keywords: ['leave', 'مرخصی'] },
        { label: 'عملکرد، اهداف و توسعه', to: '/hrm/performance', end: true, moduleKey: 'hrm', keywords: ['performance', 'ارزیابی عملکرد'] },
        { label: 'آموزش و شکاف مهارتی', to: '/hrm/training', end: true, moduleKey: 'hrm', keywords: ['training', 'آموزش'] },
        { label: 'سلف‌سرویس و درخواست‌ها', to: '/hrm/self-service', end: true, moduleKey: 'hrm', keywords: ['self-service', 'سلف‌سرویس'] },
        { label: 'گزارش‌های منابع انسانی', to: '/hrm/reports', end: true, moduleKey: 'hrm', keywords: ['hr reports', 'گزارش منابع انسانی'] },
        { label: 'تنظیمات و ممیزی منابع انسانی', to: '/hrm/admin', end: true, moduleKey: 'hrm', keywords: ['hr admin', 'تنظیمات منابع انسانی'] },
      ],
    });
  }

  if (hasMod('workflows')) {
    opsGroups.push({
      id: 'workflows_module',
      label: 'گردش کار و تأییدها',
      environment: 'workspace',
      sectionId: 'ws_operations',
      sectionLabel: 'عملیات، مالی و همکاری',
      iconKey: 'gitBranch',
      defaultPath: '/workflows',
      moduleKey: 'workflows',
      items: [
        { label: 'مرکز گردش کار و اجراها', to: '/workflows', end: true, moduleKey: 'workflows', keywords: ['workflows', 'approvals', 'approval', 'گردش کار', 'تأیید', 'تأییدیه', 'تایید'] },
        { label: 'طراحی گردش کار جدید', to: '/workflows/new', end: true, moduleKey: 'workflows', keywords: ['workflow designer', 'طراحی گردش کار'] },
      ],
    });
  }

  if (hasMod('chat')) {
    opsGroups.push({
      id: 'chat_module',
      label: 'گفتگو و همکاری',
      environment: 'workspace',
      sectionId: 'ws_operations',
      sectionLabel: 'عملیات، مالی و همکاری',
      iconKey: 'messageSquare',
      defaultPath: '/chat',
      moduleKey: 'chat',
      items: [
        { label: 'میز کار گفتگوها و کانال‌ها', to: '/chat', end: true, moduleKey: 'chat', keywords: ['chat', 'channels', 'گفتگو', 'چت'] },
        { label: 'مدیریت کانال‌ها و اعضا', to: '/chat/channels', end: true, moduleKey: 'chat', keywords: ['chat channels', 'کانال‌ها'] },
        { label: 'جستجو و پیام‌های ذخیره‌شده', to: '/chat/search', end: true, moduleKey: 'chat', keywords: ['chat search', 'پیام ذخیره‌شده'] },
        { label: 'گزارش‌ها و نظارت گفتگو', to: '/chat/admin', end: true, moduleKey: 'chat', keywords: ['chat admin', 'نظارت چت'] },
      ],
    });
  }

  if (hasMod('operational-records')) {
    opsGroups.push({
      id: 'operational_records_module',
      label: 'سوابق عملیاتی',
      environment: 'workspace',
      sectionId: 'ws_operations',
      sectionLabel: 'عملیات، مالی و همکاری',
      iconKey: 'folderCog',
      defaultPath: '/operational-records',
      moduleKey: 'operational-records',
      items: [
        { label: 'فهرست و داشبورد سوابق', to: '/operational-records', end: true, moduleKey: 'operational-records', keywords: ['records', 'سوابق عملیاتی'] },
        { label: 'دفاتر ثبت و ساختار فیلدها', to: '/operational-records/registries', end: true, moduleKey: 'operational-records', keywords: ['registries', 'schema', 'دفاتر ثبت'] },
        { label: 'ورودی فرم‌ها، الگوها و تصاعد', to: '/operational-records/intake', end: true, moduleKey: 'operational-records', keywords: ['intake', 'escalation', 'تصاعد'] },
        { label: 'گزارش‌ها و ممیزی سوابق', to: '/operational-records/reports', end: true, moduleKey: 'operational-records', keywords: ['records reports', 'گزارش سوابق'] },
      ],
    });
  }

  if (opsGroups.length > 0) {
    sections.push({
      id: 'ws_operations',
      label: 'عملیات، مالی و همکاری',
      groups: opsGroups,
    });
  }

  // 6. Storefront & Commerce Operations (First-class commerce & retail modules)
  const commerceGroups: RegistryNavGroup[] = [];
  if (hasMod('sales') || commerceEnabled) {
    commerceGroups.push({
      id: 'sales',
      label: 'فروش و فاکتورها',
      environment: 'workspace',
      sectionId: 'ws_commerce',
      sectionLabel: 'فروش، کالا و بازرگانی',
      iconKey: 'receipt',
      defaultPath: '/sales/invoices',
      moduleKey: 'sales',
      items: [
        { label: 'داشبورد مدیریت فروش', to: '/store-overview', end: true, moduleKey: 'sales', keywords: ['store', 'sales dashboard', 'داشبورد فروش'] },
        { label: 'فاکتورها و اسناد فروش', to: '/sales/invoices', end: true, moduleKey: 'sales', keywords: ['invoices', 'فاکتور', 'فاکتور فروش'] },
        { label: 'صدور فاکتور جدید', to: '/sales/invoices/new', moduleKey: 'sales', keywords: ['new invoice', 'صدور فاکتور', 'فاکتور جدید'] },
        { label: 'فروش عمده و همکاران', to: '/sales/wholesale', moduleKey: 'sales', keywords: ['wholesale', 'عمده'] },
        { label: 'پیش‌فاکتورهای رسمی', to: '/sales/proformas', moduleKey: 'sales', keywords: ['proforma', 'پیش‌فاکتور'] },
        { label: 'برگشت از فروش', to: '/sales/returns', moduleKey: 'sales', keywords: ['returns', 'مرجوعی'] },
        { label: 'قیف مذاکرات عمده', to: '/sales/b2b-pipeline', moduleKey: 'sales', keywords: ['b2b', 'قیف مذاکرات'] },
        { label: 'پورتال سفارش همکار', to: '/sales/b2b-portal', moduleKey: 'sales', keywords: ['b2b portal', 'پورتال همکار'] },
        { label: 'یادآور خرید مجدد', to: '/sales/restock-reminders', moduleKey: 'sales', keywords: ['restock', 'یادآور خرید'] },
        { label: 'حسابداری امانی', to: '/sales/consignment', moduleKey: 'sales', keywords: ['consignment', 'امانی'] },
      ],
    });
  }
  if (hasMod('catalog') || commerceEnabled) {
    commerceGroups.push({
      id: 'catalog',
      label: 'محصولات و قیمت‌گذاری',
      environment: 'workspace',
      sectionId: 'ws_commerce',
      sectionLabel: 'فروش، کالا و بازرگانی',
      iconKey: 'package',
      defaultPath: '/products',
      moduleKey: 'catalog',
      items: [
        { label: 'فهرست محصولات', to: '/products', end: true, moduleKey: 'catalog', keywords: ['products', 'محصولات', 'کالا'] },
        { label: 'افزودن محصول جدید', to: '/products/new', end: true, moduleKey: 'catalog', keywords: ['new product', 'افزودن محصول'] },
        { label: 'دسته‌بندی‌ها', to: '/categories', moduleKey: 'catalog', keywords: ['categories', 'دسته‌بندی'] },
        { label: 'بسته‌های محصول', to: '/products/bundles', moduleKey: 'catalog', keywords: ['bundles', 'بسته محصول'] },
        { label: 'کاتالوگ همکاران', to: '/products/catalogs', moduleKey: 'catalog', keywords: ['catalogs', 'کاتالوگ'] },
        { label: 'کیفیت کاتالوگ و نسخه‌ها', to: '/products/quality-audit', moduleKey: 'catalog', keywords: ['catalog quality', 'کیفیت کاتالوگ'] },
        { label: 'قیمت‌گذاری و تخفیف', to: '/pricing', moduleKey: 'catalog', keywords: ['pricing', 'قیمت‌گذاری'] },
      ],
    });
  }
  if (hasMod('inventory') || commerceEnabled) {
    commerceGroups.push({
      id: 'inventory',
      label: 'انبار و موجودی',
      environment: 'workspace',
      sectionId: 'ws_commerce',
      sectionLabel: 'فروش، کالا و بازرگانی',
      iconKey: 'warehouse',
      defaultPath: '/inventory',
      moduleKey: 'inventory',
      items: [
        { label: 'موجودی و کاردکس', to: '/inventory', end: true, moduleKey: 'inventory', keywords: ['inventory', 'موجودی', 'انبار', 'کاردکس'] },
        { label: 'مدیریت انبارها', to: '/inventory/warehouses', moduleKey: 'inventory', keywords: ['warehouses', 'انبارها'] },
        { label: 'برنامه‌ریزی نقطه سفارش', to: '/inventory/reorder', moduleKey: 'inventory', keywords: ['rop', 'reorder', 'نقطه سفارش'] },
        { label: 'انتقال بین انبارها', to: '/inventory/transfers', moduleKey: 'inventory', keywords: ['transfers', 'انتقال انبار'] },
        { label: 'قرنطینه و آسیب‌دیدگی', to: '/inventory/quality', moduleKey: 'inventory', keywords: ['quarantine', 'قرنطینه'] },
      ],
    });
  }
  if (hasMod('purchasing') || commerceEnabled) {
    commerceGroups.push({
      id: 'purchasing',
      label: 'خرید و تأمین کالا',
      environment: 'workspace',
      sectionId: 'ws_commerce',
      sectionLabel: 'فروش، کالا و بازرگانی',
      iconKey: 'shoppingBag',
      defaultPath: '/purchasing/orders',
      moduleKey: 'purchasing',
      items: [
        { label: 'سفارش‌های خرید', to: '/purchasing/orders', moduleKey: 'purchasing', keywords: ['purchase orders', 'سفارش خرید'] },
        { label: 'فاکتورهای خرید', to: '/purchasing/invoices', moduleKey: 'purchasing', keywords: ['purchase invoices', 'فاکتور خرید'] },
        { label: 'ثبت سند خرید جدید', to: '/purchasing/new', moduleKey: 'purchasing', keywords: ['new purchase', 'سند خرید'] },
        { label: 'مقایسه تأمین‌کنندگان', to: '/purchasing/suppliers-compare', moduleKey: 'purchasing', keywords: ['suppliers', 'مقایسه تأمین‌کنندگان'] },
      ],
    });
  }
  if (hasMod('parties') || commerceEnabled) {
    commerceGroups.push({
      id: 'parties',
      label: 'اشخاص و طرف‌های حساب',
      environment: 'workspace',
      sectionId: 'ws_commerce',
      sectionLabel: 'فروش، کالا و بازرگانی',
      iconKey: 'users',
      defaultPath: '/parties',
      moduleKey: 'parties',
      items: [
        { label: 'همه اشخاص', to: '/parties', end: true, moduleKey: 'parties', keywords: ['parties', 'اشخاص', 'طرف حساب'] },
        { label: 'مشتریان خرد', to: '/parties/customers', moduleKey: 'parties', keywords: ['customers', 'مشتریان خرد'] },
        { label: 'فروشگاه‌های همکار', to: '/parties/partners', moduleKey: 'parties', keywords: ['partners', 'همکاران'] },
        { label: 'تأمین‌کنندگان', to: '/parties/suppliers', moduleKey: 'parties', keywords: ['suppliers', 'تأمین‌کنندگان'] },
        { label: 'ثبت شخص جدید', to: '/parties/new', moduleKey: 'parties', keywords: ['new party', 'شخص جدید'] },
      ],
    });
  }
  if (hasMod('store-cms') || commerceEnabled) {
    commerceGroups.push({
      id: 'cms_media',
      label: 'فروشگاه و رسانه',
      environment: 'workspace',
      sectionId: 'ws_commerce',
      sectionLabel: 'فروش، کالا و بازرگانی',
      iconKey: 'fileText',
      defaultPath: '/cms',
      moduleKey: 'store-cms',
      items: [
        { label: 'مدیریت صفحات', to: '/cms', end: true, moduleKey: 'store-cms', keywords: ['cms', 'صفحات'] },
        { label: 'استودیو محتوا', to: '/cms/content-studio', moduleKey: 'store-cms', keywords: ['content studio', 'استودیو محتوا'] },
        { label: 'بنرها و اسلایدر', to: '/cms/banners', moduleKey: 'store-cms', keywords: ['banners', 'بنرها'] },
        { label: 'منوهای سایت', to: '/cms/menus', moduleKey: 'store-cms', keywords: ['menus', 'منوهای سایت'] },
        { label: 'مقالات و وبلاگ', to: '/cms/articles', moduleKey: 'store-cms', keywords: ['articles', 'مقالات'] },
        { label: 'کتابخانه فایل و رسانه', to: '/media', moduleKey: 'store-cms', keywords: ['media', 'رسانه'] },
      ],
    });
  }
  if (hasMod('reports-bi') || commerceEnabled) {
    commerceGroups.push({
      id: 'reports_bi',
      label: 'گزارش‌ها و هوش تجاری',
      environment: 'workspace',
      sectionId: 'ws_commerce',
      sectionLabel: 'فروش، کالا و بازرگانی',
      iconKey: 'barChart',
      defaultPath: '/reports/sales',
      moduleKey: 'reports-bi',
      items: [
        { label: 'گزارش پیشرفته فروش', to: '/reports/sales', moduleKey: 'reports-bi', keywords: ['sales report', 'گزارش فروش'] },
        { label: 'تحلیل سودآوری', to: '/reports/profitability', moduleKey: 'reports-bi', keywords: ['profitability', 'سودآوری'] },
        { label: 'تحلیل سبد خرید', to: '/reports/basket', moduleKey: 'reports-bi', keywords: ['basket', 'سبد خرید'] },
        { label: 'شبیه‌ساز سناریو', to: '/reports/simulator', moduleKey: 'reports-bi', keywords: ['what-if', 'شبیه‌ساز'] },
        { label: 'گزارش انبار', to: '/reports/inventory', moduleKey: 'reports-bi', keywords: ['inventory report', 'گزارش انبار'] },
        { label: 'گزارش مالی فروش', to: '/reports/finance', moduleKey: 'reports-bi', keywords: ['finance report', 'گزارش مالی'] },
      ],
    });
  }
  if (hasMod('store-ops') || commerceEnabled) {
    commerceGroups.push({
      id: 'operations_store',
      label: 'عملیات و تنظیمات کسب‌وکار',
      environment: 'workspace',
      sectionId: 'ws_commerce',
      sectionLabel: 'فروش، کالا و بازرگانی',
      iconKey: 'activity',
      defaultPath: '/operations/tasks',
      moduleKey: 'store-ops',
      items: [
        { label: 'کارتابل عملیات و وظایف', to: '/operations/tasks', moduleKey: 'store-ops', keywords: ['ops tasks', 'عملیات'] },
        { label: 'پایش ناهنجاری‌ها', to: '/operations/anomalies', moduleKey: 'store-ops', keywords: ['anomalies', 'ناهنجاری'] },
        { label: 'بهره‌وری تیم', to: '/operations/productivity', moduleKey: 'store-ops', keywords: ['productivity', 'بهره‌وری'] },
        { label: 'اتوماسیون فرآیند', to: '/operations/automation', moduleKey: 'store-ops', keywords: ['automation', 'اتوماسیون'] },
        { label: 'اعلان‌های عملیاتی', to: '/notifications', moduleKey: 'store-ops', keywords: ['notifications', 'اعلان‌ها'] },
        { label: 'کاربران و پرسنل', to: '/settings/staff', moduleKey: 'store-ops', keywords: ['staff', 'پرسنل'] },
        { label: 'نقش‌ها و مجوزها', to: '/settings/roles', moduleKey: 'store-ops', keywords: ['roles', 'نقش‌ها'] },
        { label: 'تنظیمات کسب‌وکار', to: '/settings/business', moduleKey: 'store-ops', keywords: ['business settings', 'تنظیمات کسب‌وکار'] },
      ],
    });
  }
  if (commerceGroups.length > 0) {
    sections.push({
      id: 'ws_commerce',
      label: 'فروش، کالا و بازرگانی',
      groups: commerceGroups,
    });
  }

  // 7. Account, Billing & Shared Services (Strictly scoped to workspace owner)
  const accountGroups: RegistryNavGroup[] = [];
  if (activeWorkspace.ownerType === 'personal') {
    accountGroups.push({
      id: 'subscriptions',
      label: 'اشتراک و سهمیه شخصی',
      environment: 'workspace',
      sectionId: 'ws_account',
      sectionLabel: 'اشتراک و خدمات حساب',
      iconKey: 'creditCard',
      defaultPath: '/billing',
      items: [
        { label: 'اشتراک و مصرف منابع', to: '/billing', end: true, keywords: ['billing', 'اشتراک', 'سهمیه'] },
        { label: 'طرح‌ها و مقایسه پلن‌ها', to: '/billing/plans', keywords: ['plans', 'طرح‌ها'] },
        { label: 'پیش‌فاکتور، سفارش و پرداخت', to: '/billing/checkout', keywords: ['checkout', 'پرداخت'] },
        { label: 'صورت‌حساب و سوابق مالی', to: '/billing/history', keywords: ['history', 'صورت‌حساب'] },
      ],
    });
  } else {
    const ownerOrg = organizations.find((o) => o.id === activeWorkspace.ownerId);
    if (
      ownerOrg &&
      hasVerifiedPermission(ownerOrg.myPermissions, 'organization', 'organization.billing.view')
    ) {
      accountGroups.push({
        id: 'subscriptions',
        label: 'اشتراک و سهمیه سازمان',
        environment: 'workspace',
        sectionId: 'ws_account',
        sectionLabel: 'اشتراک و خدمات حساب',
        iconKey: 'creditCard',
        defaultPath: `/organizations/${ownerOrg.id}/billing`,
        items: [
          {
            label: `اشتراک و سهمیه ${ownerOrg.name}`,
            to: `/organizations/${ownerOrg.id}/billing`,
            end: true,
            targetShell: 'organization',
            targetOrganizationId: ownerOrg.id,
            keywords: ['billing', 'org billing', 'اشتراک سازمان'],
          },
          {
            label: 'طرح‌ها و ارتقای سازمان',
            to: `/organizations/${ownerOrg.id}/billing/plans`,
            targetShell: 'organization',
            targetOrganizationId: ownerOrg.id,
            keywords: ['plans', 'ارتقای سازمان'],
          },
        ],
      });
    }
  }

  accountGroups.push({
    id: 'account_services',
    label: 'خدمات و حساب کاربری',
    environment: 'workspace',
    sectionId: 'ws_account',
    sectionLabel: 'اشتراک و خدمات حساب',
    iconKey: 'userCog',
    defaultPath: '/inbox',
    items: [
      { label: 'صندوق اقدامات و دعوت‌ها', to: '/inbox', keywords: ['inbox', 'core-req', 'approvals', 'approval', 'صندوق اقدامات', 'دعوت‌ها', 'تأیید', 'تأییدیه', 'تایید'] },
      { label: 'پیام‌های سیستمی', to: '/messages', keywords: ['messages', 'sys-msg', 'پیام‌های سیستمی'] },
      { label: 'پشتیبانی و تیکت‌ها', to: '/support', keywords: ['support', 'sup', 'پشتیبانی', 'تیکت'] },
      { label: 'پروفایل، امنیت و نشست‌ها', to: '/account/settings', keywords: ['profile', 'account', 'پروفایل', 'امنیت'] },
      { label: 'گزارش‌های خطا و باگ', to: '/settings/bug-reports', keywords: ['bugs', 'گزارش خطا'] },
    ],
  });

  sections.push({
    id: 'ws_account',
    label: 'اشتراک و خدمات حساب',
    groups: accountGroups,
  });

  return sections;
}

export function buildContextualPrimaryCtaAndActions(params: {
  environment: OperationalShell;
  user: AuthUser;
  activeWorkspace: Workspace;
  activeOrganization: Organization | null;
  organizations: readonly Organization[];
  registeredModules: readonly RegisteredModule[];
  commerceEnabled: boolean;
  canManageWorkspaceModules: boolean;
  activeModuleCount: number;
}): { primaryCta: ContextualPrimaryCta; quickActions: ContextualQuickAction[] } {
  const {
    environment,
    user,
    activeWorkspace,
    activeOrganization,
    organizations,
    registeredModules,
    commerceEnabled,
    canManageWorkspaceModules,
    activeModuleCount,
  } = params;

  if (environment === 'platform') {
    const can = (perm: string) => hasVerifiedPermission(user.platformPermissions, 'platform', perm);
    const actions: ContextualQuickAction[] = [];
    if (can('platform.users.view')) {
      actions.push({
        id: 'qa-plat-users',
        label: 'مدیریت کاربران پلتفرم',
        description: 'مشاهده وضعیت حساب‌ها، نشست‌ها و کنترل‌های دسترسی',
        to: '/platform/users',
        iconKey: 'users',
      });
    }
    if (can('platform.organizations.view')) {
      actions.push({
        id: 'qa-plat-orgs',
        label: 'سازمان‌ها و مستأجران سامانه',
        description: 'بررسی سهمیه، اشتراک و وضعیت فعال‌سازی سازمان‌ها',
        to: '/platform/organizations',
        iconKey: 'building',
      });
    }
    if (can('platform.billing.view')) {
      actions.push({
        id: 'qa-plat-plans',
        label: 'مدیریت طرح‌ها و قیمت‌گذاری',
        description: 'تنظیم سقف منابع و ماژول‌های مجاز هر طرح اشتراک',
        to: '/platform/plans',
        iconKey: 'creditCard',
      });
    }
    if (can('platform.support.manage')) {
      actions.push({
        id: 'qa-plat-support',
        label: 'صف پشتیبانی پلتفرم',
        description: 'رسیدگی و ارجاع تیکت‌های باز کاربران و سازمان‌ها',
        to: '/platform/support',
        iconKey: 'messageSquare',
      });
    }
    if (can('platform.operations.view')) {
      actions.push({
        id: 'qa-plat-settings',
        label: 'تنظیمات و سیاست‌های پلتفرم',
        description: 'هویت سامانه، سیاست‌های امنیتی، مالیات و حالت نگهداری',
        to: '/platform/settings',
        iconKey: 'settings',
      });
    }
    actions.push({
      id: 'qa-plat-return-ws',
      label: `بازگشت به «${activeWorkspace.name}»`,
      description: 'خروج از کنسول راهبری و ادامه کار در فضای کاری فعال',
      to: '/dashboard',
      iconKey: 'layers',
      targetShell: 'workspace',
      targetWorkspaceId: activeWorkspace.id,
    });

    return {
      primaryCta: can('platform.operations.view')
        ? {
            label: 'پایش عملیات و سلامت',
            to: '/platform/operations',
            iconKey: 'shieldCheck',
            menuTitle: 'اقدامات سریع پلتفرم',
            menuSubtitle: 'راهبری سامانه',
          }
        : {
            label: 'نمای کلی پلتفرم',
            to: '/platform',
            iconKey: 'shieldCheck',
            menuTitle: 'اقدامات سریع پلتفرم',
            menuSubtitle: 'راهبری سامانه',
          },
      quickActions: actions,
    };
  }

  if (environment === 'organization') {
    const canOrg = (perm: string) =>
      activeOrganization
        ? hasVerifiedPermission(activeOrganization.myPermissions, 'organization', perm)
        : false;
    const actions: ContextualQuickAction[] = [];

    if (activeOrganization && canOrg('organization.invitations.manage')) {
      actions.push({
        id: 'qa-org-invite',
        label: 'ارسال دعوت‌نامه عضویت',
        description: `افزودن عضو جدید به ${activeOrganization.name} بر اساس سهمیه`,
        to: `/organizations/${activeOrganization.id}/invitations`,
        iconKey: 'users',
      });
    }
    if (activeOrganization && canOrg('organization.roles.view')) {
      actions.push({
        id: 'qa-org-roles',
        label: 'بررسی نقش‌ها و مجوزها',
        description: 'مشاهده ماتریس دسترسی‌های سازمانی و فضای کاری',
        to: `/organizations/${activeOrganization.id}/roles`,
        iconKey: 'shieldCheck',
      });
    }
    if (activeOrganization && canOrg('organization.billing.view')) {
      actions.push({
        id: 'qa-org-plans',
        label: 'مقایسه و ارتقای اشتراک سازمان',
        description: `مدیریت طرح و سهمیه منابع ${activeOrganization.name}`,
        to: `/organizations/${activeOrganization.id}/billing/plans`,
        iconKey: 'creditCard',
      });
    }
    if (activeOrganization && canOrg('organization.settings.manage')) {
      actions.push({
        id: 'qa-org-settings',
        label: 'تنظیمات و مشخصات سازمان',
        description: 'ویرایش نام، شناسه و سیاست‌های کلی سازمان',
        to: `/organizations/${activeOrganization.id}/settings`,
        iconKey: 'settings',
      });
    }
    actions.push({
      id: 'qa-org-workspaces',
      label: 'مشاهده فضاهای کاری',
      description: 'ورود به فضاهای عملیاتی شخصی یا سازمانی',
      to: '/workspaces',
      iconKey: 'layers',
      targetShell: 'workspace',
    });

    const primaryCta: ContextualPrimaryCta =
      activeOrganization && canOrg('organization.invitations.manage')
        ? {
            label: 'دعوت عضو به سازمان',
            to: `/organizations/${activeOrganization.id}/invitations`,
            iconKey: 'users',
            menuTitle: `مدیریت ${activeOrganization.name}`,
            menuSubtitle: 'اقدامات سازمان',
          }
        : {
            label: 'فهرست سازمان‌های من',
            to: '/organizations',
            iconKey: 'building',
            menuTitle: 'مدیریت سازمان‌ها',
            menuSubtitle: 'اقدامات سازمان',
          };

    return { primaryCta, quickActions: actions };
  }

  // Workspace environment — strictly scoped to activeWorkspace entitlements, activation & permissions
  const hasMod = (key: string) =>
    isModuleAvailableInWorkspace({
      moduleKey: key,
      workspace: activeWorkspace,
      registeredModules,
    });
  const isReadOnlyOverQuota = activeWorkspace.status === 'read_only_over_quota';
  const actions: ContextualQuickAction[] = [];

  if (canManageWorkspaceModules) {
    actions.push({
      id: 'qa-ws-modules',
      label: `مدیریت ماژول‌های «${activeWorkspace.name}»`,
      description: `${toPersianDigits(activeModuleCount)} ماژول فعال از ${toPersianDigits(activeWorkspace.entitledModuleKeys.length)} ماژول مجاز`,
      to: `/workspaces/${activeWorkspace.id}`,
      iconKey: 'sliders',
    });
  } else {
    actions.push({
      id: 'qa-ws-console',
      label: `نمای کلی «${activeWorkspace.name}»`,
      description: `${toPersianDigits(activeModuleCount)} ماژول در دسترس برای نقش شما`,
      to: `/workspaces/${activeWorkspace.id}`,
      iconKey: 'layers',
    });
  }

  if (commerceEnabled && !isReadOnlyOverQuota) {
    actions.push({
      id: 'qa-invoice',
      label: 'صدور فاکتور فروش جدید',
      description: 'ثبت فاکتور فروش خرده یا عمده با محاسبه خودکار موجودی',
      to: '/sales/invoices/new',
      iconKey: 'receipt',
    });
  }

  if (hasMod('tasks') && !isReadOnlyOverQuota) {
    actions.push({
      id: 'qa-tasks',
      label: 'کارتابل و ثبت وظیفه جدید',
      description: 'پیگیری و ایجاد وظایف در فضای کاری فعال',
      to: '/tasks',
      iconKey: 'folderKanban',
    });
  }

  if (hasMod('finance') && !isReadOnlyOverQuota) {
    actions.push({
      id: 'qa-journal',
      label: 'ثبت سند حسابداری جدید',
      description: 'ایجاد سند مالی در دفتر کل فضای کاری فعال',
      to: '/finance/journals/new',
      iconKey: 'wallet',
    });
  }

  if (hasMod('notes') && !isReadOnlyOverQuota) {
    actions.push({
      id: 'qa-notes',
      label: 'یادداشت و پایگاه دانش',
      description: 'ایجاد یا مرور یادداشت‌های فضای کاری فعلی',
      to: '/notes',
      iconKey: 'bookOpen',
    });
  }

  // Subscription/plan action scoped to the workspace owner & verified billing permission
  if (activeWorkspace.ownerType === 'personal') {
    actions.push({
      id: 'qa-plans-personal',
      label: 'مقایسه و ارتقای اشتراک شخصی',
      description: 'بررسی سقف فضاها، پروژه‌ها و ماژول‌های حساب شخصی',
      to: '/billing/plans',
      iconKey: 'creditCard',
    });
  } else {
    const ownerOrg = organizations.find((o) => o.id === activeWorkspace.ownerId);
    if (
      ownerOrg &&
      hasVerifiedPermission(ownerOrg.myPermissions, 'organization', 'organization.billing.view')
    ) {
      actions.push({
        id: 'qa-plans-org',
        label: isReadOnlyOverQuota ? 'رفع محدودیت سهمیه و ارتقای طرح' : 'طرح‌ها و اشتراک سازمان',
        description: `مدیریت اشتراک ${ownerOrg.name}`,
        to: `/organizations/${ownerOrg.id}/billing/plans`,
        iconKey: 'creditCard',
        targetShell: 'organization',
        targetOrganizationId: ownerOrg.id,
      });
    }
  }

  actions.push({
    id: 'qa-account',
    label: 'تنظیمات حساب و امنیت',
    description: 'پروفایل، نشست‌های فعال و تراکم نمایش',
    to: '/account/settings',
    iconKey: 'settings',
  });

  const primaryCta: ContextualPrimaryCta = isReadOnlyOverQuota
    ? {
        label: 'بررسی وضعیت سهمیه فضا',
        to:
          activeWorkspace.ownerType === 'organization'
            ? `/organizations/${activeWorkspace.ownerId}/billing/plans`
            : '/billing/plans',
        iconKey: 'creditCard',
        menuTitle: 'اقدامات فضای کاری',
        menuSubtitle: 'حالت فقط‌خواندنی',
        targetShell: activeWorkspace.ownerType === 'organization' ? 'organization' : 'workspace',
        targetOrganizationId:
          activeWorkspace.ownerType === 'organization' ? activeWorkspace.ownerId : undefined,
      }
    : canManageWorkspaceModules
      ? {
          label: 'مدیریت ماژول‌های فضا',
          to: `/workspaces/${activeWorkspace.id}`,
          iconKey: 'sliders',
          menuTitle: 'اقدامات سریع فضا',
          menuSubtitle: activeWorkspace.name,
        }
      : {
          label: hasMod('tasks') ? 'کارتابل وظایف فضا' : 'کنسول فضای کاری',
          to: hasMod('tasks') ? '/tasks' : `/workspaces/${activeWorkspace.id}`,
          iconKey: hasMod('tasks') ? 'folderKanban' : 'layers',
          menuTitle: 'اقدامات سریع فضا',
          menuSubtitle: activeWorkspace.name,
        };

  return { primaryCta, quickActions: actions.slice(0, 6) };
}

export function buildContextualNavigation(input: NavigationContextInput): ContextualNavigationModel {
  const {
    pathname,
    user,
    workspaces,
    organizations,
    activeWorkspace,
    activeOrganizationId,
    registeredModules = REGISTERED_MODULES_CATALOG,
  } = input;

  const environment = resolveOperationalEnvironment(pathname);
  const activeOrganization = resolveActiveOrganizationForContext({
    pathname,
    organizations,
    activeOrganizationId,
    activeWorkspace,
  });

  const canManageWorkspaceModules = hasVerifiedPermission(
    activeWorkspace.myWorkspacePermissions,
    'workspace',
    'workspace.modules.manage'
  );

  const commerceEnabledInWorkspace = isCommerceSuiteEnabledForWorkspace({
    workspace: activeWorkspace,
    registeredModules,
  });

  let activeModuleCount = 0;
  let inactiveEntitledCount = 0;
  let lockedByPlanCount = 0;
  for (const mod of registeredModules) {
    const isEntitled = activeWorkspace.entitledModuleKeys.includes(mod.key);
    const isActivated = activeWorkspace.activatedModuleKeys.includes(mod.key);
    const hasPerm = hasVerifiedPermission(
      activeWorkspace.myWorkspacePermissions,
      'workspace',
      mod.requiredPermission
    );
    if (!isEntitled) {
      lockedByPlanCount += 1;
    } else if (isActivated && hasPerm) {
      activeModuleCount += 1;
    } else if (!isActivated && (hasPerm || canManageWorkspaceModules)) {
      inactiveEntitledCount += 1;
    }
  }

  let sections: RegistryNavSection[];
  let environmentLabelFa: string;

  if (environment === 'platform') {
    sections = buildPlatformSections(user);
    environmentLabelFa = 'محیط مدیریت پلتفرم';
  } else if (environment === 'organization') {
    sections = buildOrganizationSections({ activeOrganization, workspaces });
    environmentLabelFa = 'محیط مدیریت سازمان';
  } else {
    sections = buildWorkspaceSections({
      activeWorkspace,
      organizations,
      registeredModules,
      commerceEnabled: commerceEnabledInWorkspace,
    });
    environmentLabelFa =
      activeWorkspace.ownerType === 'personal' ? 'فضای کاری شخصی' : 'فضای کاری سازمانی';
  }

  const groups = sections.flatMap((s) => s.groups);
  const { primaryCta, quickActions } = buildContextualPrimaryCtaAndActions({
    environment,
    user,
    activeWorkspace,
    activeOrganization,
    organizations,
    registeredModules,
    commerceEnabled: commerceEnabledInWorkspace,
    canManageWorkspaceModules,
    activeModuleCount,
  });

  return {
    environment,
    environmentLabelFa,
    activeOrganization,
    sections,
    groups,
    primaryCta,
    quickActions,
    commerceEnabledInWorkspace,
    canManageWorkspaceModules,
    activeModuleCount,
    entitledModuleCount: activeWorkspace.entitledModuleKeys.length,
    inactiveEntitledCount,
    lockedByPlanCount,
  };
}

export function findContextualGroupForPath(
  pathname: string,
  groups: readonly RegistryNavGroup[]
): string | null {
  // Exact item match first
  for (const g of groups) {
    for (const item of g.items) {
      if (item.to === pathname) return g.id;
    }
  }
  // Longest prefix match next (ignoring '/')
  let bestGroupId: string | null = null;
  let bestLen = 0;
  for (const g of groups) {
    for (const item of g.items) {
      if (item.to === '/') continue;
      if (
        (pathname === item.to || pathname.startsWith(`${item.to}/`)) &&
        item.to.length > bestLen
      ) {
        bestLen = item.to.length;
        bestGroupId = g.id;
      }
    }
  }
  if (bestGroupId) return bestGroupId;
  return groups[0]?.id ?? null;
}

export function resolveValidPinnedDestinations(
  pinnedPaths: readonly string[],
  groups: readonly RegistryNavGroup[]
): { visible: ResolvedPinnedDestination[]; hiddenCount: number } {
  const itemMap = new Map<string, ResolvedPinnedDestination>();
  for (const g of groups) {
    for (const item of g.items) {
      if (!itemMap.has(item.to)) {
        itemMap.set(item.to, {
          to: item.to,
          label: item.label,
          groupLabel: g.label,
          end: item.end,
        });
      }
    }
  }

  const visible: ResolvedPinnedDestination[] = [];
  let hiddenCount = 0;
  const seen = new Set<string>();
  for (const path of pinnedPaths) {
    if (seen.has(path)) continue;
    seen.add(path);
    const meta = itemMap.get(path);
    if (meta) {
      visible.push(meta);
    } else {
      hiddenCount += 1;
    }
  }
  return { visible, hiddenCount };
}

export function searchContextualDestinations(params: {
  query: string;
  model: ContextualNavigationModel;
  user: AuthUser;
  workspaces: readonly Workspace[];
  organizations: readonly Organization[];
  activeWorkspace: Workspace;
}): ContextualSearchResult {
  const { query, model, user, workspaces, organizations, activeWorkspace } = params;
  const q = normalizeSearchText(query);

  const currentEnv: ContextualSearchItem[] = [];
  const seenRoutes = new Set<string>();

  for (const g of model.groups) {
    for (const item of g.items) {
      if (seenRoutes.has(item.to)) continue;
      const haystack = normalizeSearchText(
        [item.label, g.label, g.sectionLabel, item.to, ...(item.keywords ?? [])].join(' ')
      );
      if (!q || haystack.includes(q)) {
        seenRoutes.add(item.to);
        currentEnv.push({
          id: `env:${item.to}`,
          category: 'current_env',
          label: item.label,
          subtitle: `${g.label} · ${g.sectionLabel}`,
          to: item.to,
          iconKey: g.iconKey,
          targetShell: item.targetShell,
          targetWorkspaceId: item.targetWorkspaceId,
          targetOrganizationId: item.targetOrganizationId,
        });
      }
    }
  }

  const workspaceResults: ContextualSearchItem[] = [];
  for (const ws of workspaces) {
    const haystack = normalizeSearchText(
      [ws.name, ws.ownerName, ws.description, ws.slug, ws.myWorkspaceRoleTitle].join(' ')
    );
    if (!q || haystack.includes(q)) {
      const isActiveWs = model.environment === 'workspace' && ws.id === activeWorkspace.id;
      workspaceResults.push({
        id: `ws:${ws.id}`,
        category: 'workspace',
        label: ws.name,
        subtitle: `${ws.ownerType === 'personal' ? 'حساب شخصی' : ws.ownerName} · ${toPersianDigits(ws.activatedModuleKeys.length)} ماژول فعال`,
        to: `/workspaces/${ws.id}`,
        iconKey: ws.ownerType === 'personal' ? 'userCog' : 'layers',
        badge: isActiveWs
          ? 'فعال فعلی'
          : ws.status === 'read_only_over_quota'
            ? 'عبور از سهمیه'
            : 'تغییر فضا',
        badgeTone: isActiveWs
          ? 'success'
          : ws.status === 'read_only_over_quota'
            ? 'warning'
            : 'primary',
        targetShell: 'workspace',
        targetWorkspaceId: ws.id,
      });
    }
  }

  const organizationResults: ContextualSearchItem[] = [];
  for (const org of organizations) {
    const haystack = normalizeSearchText(
      [org.name, org.slug, org.subscriptionPlanName, org.myRoleTitle, 'سازمان', 'organization'].join(' ')
    );
    if (!q || haystack.includes(q)) {
      const isCurrentOrg =
        model.environment === 'organization' && model.activeOrganization?.id === org.id;
      organizationResults.push({
        id: `org:${org.id}`,
        category: 'organization',
        label: org.name,
        subtitle: `${org.subscriptionPlanName} · ${toPersianDigits(org.workspaceCount)} فضای کاری · ${org.myRoleTitle}`,
        to: `/organizations/${org.id}`,
        iconKey: 'building',
        badge: isCurrentOrg ? 'محیط فعلی' : 'مدیریت سازمان',
        badgeTone: isCurrentOrg ? 'success' : 'neutral',
        targetShell: 'organization',
        targetOrganizationId: org.id,
      });
    }
  }

  const crossEnv: ContextualSearchItem[] = [];

  // Platform console transition — ONLY if user holds verified platform permissions
  if (model.environment !== 'platform' && hasAnyPlatformPermission(user)) {
    const platformEntries: Array<{
      perm: string;
      label: string;
      to: string;
      keywords: string[];
    }> = [
      {
        perm: 'platform.overview.view',
        label: 'کنسول مدیریت پلتفرم',
        to: '/platform',
        keywords: ['platform', 'admin', 'مدیریت پلتفرم', 'پلتفرم'],
      },
      {
        perm: 'platform.users.view',
        label: 'کاربران پلتفرم',
        to: '/platform/users',
        keywords: ['platform users', 'کاربران پلتفرم'],
      },
      {
        perm: 'platform.organizations.view',
        label: 'سازمان‌های پلتفرم',
        to: '/platform/organizations',
        keywords: ['platform organizations', 'سازمان‌های پلتفرم'],
      },
      {
        perm: 'platform.billing.view',
        label: 'طرح‌ها و مالی پلتفرم',
        to: '/platform/plans',
        keywords: ['platform plans', 'طرح‌های پلتفرم'],
      },
      {
        perm: 'platform.operations.view',
        label: 'عملیات و یکپارچگی پلتفرم',
        to: '/platform/integrity',
        keywords: ['platform operations', 'integrity', 'یکپارچگی پلتفرم'],
      },
      {
        perm: 'platform.overview.view',
        label: 'تنظیمات پلتفرم',
        to: '/platform/settings',
        keywords: ['platform settings', 'تنظیمات پلتفرم', 'حالت نگهداری'],
      },
    ];
    for (const entry of platformEntries) {
      if (!hasVerifiedPermission(user.platformPermissions, 'platform', entry.perm)) continue;
      const haystack = normalizeSearchText([entry.label, ...entry.keywords].join(' '));
      if (!q ? entry.to === '/platform' : haystack.includes(q)) {
        crossEnv.push({
          id: `cross:${entry.to}`,
          category: 'cross_env',
          label: entry.label,
          subtitle: 'انتقال به محیط مدیریت پلتفرم',
          to: entry.to,
          iconKey: 'shieldCheck',
          badge: 'محیط پلتفرم',
          badgeTone: 'warning',
          targetShell: 'platform',
        });
      }
    }
  }

  // Return to workspace hub when currently in org or platform shell
  if (model.environment !== 'workspace') {
    const haystack = normalizeSearchText(
      ['فضای کاری', 'مرکز فضاها', 'workspace', 'hub', activeWorkspace.name].join(' ')
    );
    if (!q || haystack.includes(q)) {
      crossEnv.push({
        id: `cross:ws-return:${activeWorkspace.id}`,
        category: 'cross_env',
        label: `ورود به خانه «${activeWorkspace.name}»`,
        subtitle: 'بازگشت به میز کار روزانه فضای کاری فعال',
        to: '/dashboard',
        iconKey: 'layoutDashboard',
        badge: 'محیط فضای کاری',
        badgeTone: 'primary',
        targetShell: 'workspace',
        targetWorkspaceId: activeWorkspace.id,
      });
    }
  }

  const slicedCurrent = currentEnv.slice(0, q ? 8 : 6);
  const slicedWs = workspaceResults.slice(0, q ? 5 : 4);
  const slicedOrgs = organizationResults.slice(0, q ? 4 : 2);
  const slicedCross = crossEnv.slice(0, 4);

  return {
    currentEnv: slicedCurrent,
    workspaces: slicedWs,
    organizations: slicedOrgs,
    crossEnv: slicedCross,
    totalCount:
      slicedCurrent.length + slicedWs.length + slicedOrgs.length + slicedCross.length,
  };
}

export function resolveContextualBreadcrumbs(params: {
  pathname: string;
  activeWorkspace?: Workspace;
  activeOrganization?: Organization | null;
  workspaces?: readonly Workspace[];
  registeredModules?: readonly RegisteredModule[];
}): ContextualBreadcrumb[] {
  const {
    pathname,
    activeWorkspace,
    activeOrganization,
    workspaces = [],
    registeredModules = REGISTERED_MODULES_CATALOG,
  } = params;

  if (pathname === '/dashboard') {
    return [
      { label: activeWorkspace?.name ?? 'فضای کاری فعال', to: '/dashboard' },
      { label: 'خانه فضای کاری' },
    ];
  }

  if (pathname === '/') {
    return [
      { label: 'مرکز حساب و فضاها', to: '/' },
      { label: 'حساب‌ها و فضاها' },
    ];
  }

  if (pathname.startsWith('/platform')) {
    if (pathname.startsWith('/platform/users/')) {
      return [
        { label: 'مدیریت پلتفرم', to: '/platform' },
        { label: 'کاربران پلتفرم', to: '/platform/users' },
        { label: 'پرونده کاربر' },
      ];
    }
    if (pathname.startsWith('/platform/organizations/')) {
      return [
        { label: 'مدیریت پلتفرم', to: '/platform' },
        { label: 'سازمان‌های پلتفرم', to: '/platform/organizations' },
        { label: 'جزئیات سازمان' },
      ];
    }
    if (pathname === '/platform/plans/new') {
      return [
        { label: 'مدیریت پلتفرم', to: '/platform' },
        { label: 'طرح‌ها و قیمت‌گذاری', to: '/platform/plans' },
        { label: 'تعریف طرح جدید' },
      ];
    }
    if (pathname.startsWith('/platform/plans/') && pathname.endsWith('/edit')) {
      return [
        { label: 'مدیریت پلتفرم', to: '/platform' },
        { label: 'طرح‌ها و قیمت‌گذاری', to: '/platform/plans' },
        { label: 'ویرایش پیشرفته طرح' },
      ];
    }
    if (pathname.startsWith('/platform/plans/')) {
      return [
        { label: 'مدیریت پلتفرم', to: '/platform' },
        { label: 'طرح‌ها و قیمت‌گذاری', to: '/platform/plans' },
        { label: 'جزئیات و آمار فروش طرح' },
      ];
    }
    if (pathname.startsWith('/platform/support/')) {
      return [
        { label: 'مدیریت پلتفرم', to: '/platform' },
        { label: 'صف پشتیبانی', to: '/platform/support' },
        { label: 'میز رسیدگی به تیکت' },
      ];
    }
    if (pathname === '/platform/cms/pages/new') {
      return [
        { label: 'مدیریت پلتفرم', to: '/platform' },
        { label: 'محتوا و صفحات سامانه', to: '/platform/cms' },
        { label: 'ایجاد صفحه جدید' },
      ];
    }
    if (pathname.startsWith('/platform/cms/pages/') && pathname.endsWith('/edit')) {
      return [
        { label: 'مدیریت پلتفرم', to: '/platform' },
        { label: 'محتوا و صفحات سامانه', to: '/platform/cms' },
        { label: 'ویرایش صفحه سامانه' },
      ];
    }
    if (pathname === '/platform/cms/contents/new') {
      return [
        { label: 'مدیریت پلتفرم', to: '/platform' },
        { label: 'محتوا و صفحات سامانه', to: '/platform/cms' },
        { label: 'ایجاد محتوای جدید' },
      ];
    }
    if (pathname.startsWith('/platform/cms/contents/') && pathname.endsWith('/edit')) {
      return [
        { label: 'مدیریت پلتفرم', to: '/platform' },
        { label: 'محتوا و صفحات سامانه', to: '/platform/cms' },
        { label: 'ویرایش محتوای سامانه' },
      ];
    }
    if (pathname.startsWith('/platform/modules/') && pathname.endsWith('/edit')) {
      return [
        { label: 'مدیریت پلتفرم', to: '/platform' },
        { label: 'ماژول‌ها و مصرف منابع', to: '/platform/modules' },
        { label: 'تنظیمات و منابع ماژول' },
      ];
    }
    const labelMap: Record<string, string> = {
      '/platform': 'نمای کلی پلتفرم',
      '/platform/users': 'کاربران پلتفرم',
      '/platform/organizations': 'سازمان‌های پلتفرم',
      '/platform/plans': 'طرح‌ها و قیمت‌گذاری',
      '/platform/tax-promotions': 'مالیات و کدهای تخفیف',
      '/platform/billing': 'عملیات مالی و مغایرت‌ها',
      '/platform/messages': 'پیام‌های سراسری',
      '/platform/support': 'صف پشتیبانی',
      '/platform/security': 'امنیت و نشست‌ها',
      '/platform/operations': 'عملیات و پشتیبان‌گیری',
      '/platform/integrity': 'سلامت داده و یکپارچگی',
      '/platform/cms': 'محتوا و صفحات سامانه',
      '/platform/modules': 'ماژول‌ها و مصرف منابع',
      '/platform/settings': 'تنظیمات پلتفرم',
    };
    return [
      { label: 'مدیریت پلتفرم', to: '/platform' },
      { label: labelMap[pathname] ?? 'کنسول پلتفرم' },
    ];
  }

  if (pathname === '/organizations') {
    return [{ label: 'مدیریت سازمان‌ها' }, { label: 'فهرست سازمان‌های من' }];
  }

  if (pathname.startsWith('/organizations/')) {
    const orgId = extractOrganizationIdFromPath(pathname);
    const orgRoot = activeOrganization
      ? { label: activeOrganization.name, to: `/organizations/${activeOrganization.id}` }
      : { label: 'مدیریت سازمان‌ها', to: '/organizations' };

    if (!activeOrganization && orgId) {
      return [{ label: 'مدیریت سازمان‌ها', to: '/organizations' }, { label: 'سازمان نامعتبر' }];
    }
    if (pathname.endsWith('/workspaces')) return [orgRoot, { label: 'فضاهای کاری سازمان' }];
    if (pathname.endsWith('/members')) return [orgRoot, { label: 'اعضای سازمان' }];
    if (pathname.endsWith('/invitations')) return [orgRoot, { label: 'دعوت‌نامه‌های سازمان' }];
    if (pathname.endsWith('/roles')) return [orgRoot, { label: 'نقش‌ها و مجوزها' }];
    if (pathname.endsWith('/settings')) return [orgRoot, { label: 'تنظیمات سازمان' }];
    if (pathname.includes('/billing/plans')) return [orgRoot, { label: 'طرح‌ها و ارتقای سازمان' }];
    if (pathname.includes('/billing/checkout')) return [orgRoot, { label: 'پیش‌فاکتور و پرداخت سازمان' }];
    if (pathname.includes('/billing/history')) return [orgRoot, { label: 'سوابق مالی سازمان' }];
    if (pathname.endsWith('/billing')) return [orgRoot, { label: 'اشتراک و سهمیه سازمان' }];
    return [{ label: 'مدیریت سازمان‌ها', to: '/organizations' }, { label: activeOrganization?.name ?? 'نمای کلی سازمان' }];
  }

  if (pathname.startsWith('/invitations/')) {
    return [{ label: 'مدیریت سازمان‌ها', to: '/organizations' }, { label: 'پذیرش دعوت‌نامه' }];
  }

  if (pathname === '/workspaces') {
    return [{ label: 'فضاهای کاری من' }, { label: 'فهرست همه فضاهای کاری' }];
  }

  if (pathname.startsWith('/workspaces/')) {
    const wsId = extractWorkspaceIdFromPath(pathname);
    const matchedWs = workspaces.find((w) => w.id === wsId) ?? null;
    if (!matchedWs) {
      return [{ label: 'فضاهای کاری من', to: '/workspaces' }, { label: 'فضای کاری یافت نشد' }];
    }
    if (pathname.includes('/modules/')) {
      const slug = pathname.split('/')[4];
      const mod = registeredModules.find((m) => m.routeSlug === slug);
      return [
        { label: matchedWs.name, to: `/workspaces/${matchedWs.id}` },
        { label: mod ? mod.titleFa : 'ماژول فضای کاری' },
      ];
    }
    return [
      { label: 'فضاهای کاری من', to: '/workspaces' },
      { label: matchedWs.name },
    ];
  }

  if (pathname === '/personal') {
    return [{ label: 'فضای کاری شخصی', to: '/' }, { label: 'داشبورد حساب شخصی' }];
  }
  if (pathname.startsWith('/account')) {
    return [{ label: 'حساب کاربری', to: '/account/settings' }, { label: 'پروفایل و امنیت' }];
  }
  if (pathname.startsWith('/billing')) {
    const labelMap: Record<string, string> = {
      '/billing': 'اشتراک و مصرف منابع',
      '/billing/plans': 'طرح‌ها و مقایسه پلن‌ها',
      '/billing/checkout': 'پیش‌فاکتور، سفارش و پرداخت',
      '/billing/history': 'صورت‌حساب و سوابق مالی',
    };
    return [
      { label: 'اشتراک و سهمیه', to: '/billing' },
      { label: labelMap[pathname] ?? 'اشتراک و صورت‌حساب' },
    ];
  }
  if (pathname === '/inbox') return [{ label: 'خدمات حساب', to: '/inbox' }, { label: 'صندوق اقدامات و دعوت‌ها' }];
  if (pathname === '/messages') return [{ label: 'خدمات حساب', to: '/messages' }, { label: 'پیام‌های سیستمی' }];
  if (pathname === '/support') return [{ label: 'خدمات حساب', to: '/support' }, { label: 'پشتیبانی و تیکت‌ها' }];
  if (pathname === '/settings/bug-reports') return [{ label: 'خدمات حساب', to: '/account/settings' }, { label: 'گزارش‌های خطا و باگ' }];

  // Clean natural Persian breadcrumbs for workspace modules
  if (pathname === '/tasks') return [{ label: 'پروژه‌ها و وظایف', to: '/projects' }, { label: 'کارتابل جامع وظایف' }];
  if (pathname.startsWith('/projects')) {
    const map: Record<string, string> = {
      '/projects': 'پورتفولیو و نمای کلی پروژه‌ها',
      '/projects/list': 'فهرست پروژه‌ها و الگوها',
      '/projects/planning': 'برنامه‌ریزی، گانت و مسیر بحرانی',
      '/projects/resources': 'منابع، ظرفیت و بار کاری',
      '/projects/financials': 'کنترل مالی و تدارکات پروژه‌ها',
      '/projects/risks': 'ریسک‌ها، موانع و تغییرات',
      '/projects/reports': 'گزارش‌ها و پیش‌بینی تحویل',
      '/projects/admin': 'تنظیمات و الگوهای پروژه',
    };
    return [{ label: 'پروژه‌ها و وظایف', to: '/projects' }, { label: map[pathname] ?? 'جزئیات پروژه' }];
  }
  if (pathname.startsWith('/calendar')) {
    const map: Record<string, string> = {
      '/calendar': 'نمای اصلی تقویم و رویدادها',
      '/calendar/calendars': 'تقویم‌ها و استثنای تکرارها',
      '/calendar/team': 'برنامه‌ریزی تیم و تداخل',
      '/calendar/resources': 'اتاق‌ها و رزرو منابع',
      '/calendar/reports': 'تحلیل زمان و اشغال منابع',
      '/calendar/admin': 'تنظیمات تقویم و خروجی',
    };
    return [{ label: 'تقویم و رزرواسیون', to: '/calendar' }, { label: map[pathname] ?? 'تقویم' }];
  }
  if (pathname.startsWith('/meetings')) {
    const map: Record<string, string> = {
      '/meetings': 'میز کار تخصصی جلسات',
      '/meetings/list': 'فهرست جلسات و سری‌ها',
      '/meetings/decisions': 'دفتر مصوبات و پیگیری‌ها',
      '/meetings/reports': 'گزارش اثربخشی جلسات',
      '/meetings/admin': 'انواع، حدنصاب و الگوها',
    };
    return [{ label: 'جلسات و مصوبات', to: '/meetings' }, { label: map[pathname] ?? 'جزئیات جلسه' }];
  }
  if (pathname.startsWith('/goals')) {
    const map: Record<string, string> = {
      '/goals': 'نمای کلی اهداف',
      '/goals/planning': 'برنامه‌ریزی و سلسله‌مراتب',
      '/goals/okrs': 'چرخه‌ها و نتایج کلیدی',
      '/goals/execution': 'چک‌این، ابتکارات و بازبینی‌ها',
      '/goals/reports': 'گزارش‌ها و تحلیل اهداف',
      '/goals/admin': 'تنظیمات و پشتیبان اهداف',
    };
    return [{ label: 'اهداف و نتایج کلیدی', to: '/goals' }, { label: map[pathname] ?? 'جزئیات هدف' }];
  }
  if (pathname.startsWith('/habits')) {
    const map: Record<string, string> = {
      '/habits': 'میز امروز و ثبت عادت‌ها',
      '/habits/directory': 'فهرست، برنامه و الگوها',
      '/habits/tracking': 'شبکه پیگیری و ژورنال',
      '/habits/programs': 'روتین‌ها و دستاوردها',
      '/habits/reports': 'گزارش ثبات و تداوم',
      '/habits/admin': 'تنظیمات و ممیزی عادت‌ها',
    };
    return [{ label: 'عادت‌ها و بهره‌وری', to: '/habits' }, { label: map[pathname] ?? 'عادت‌ها' }];
  }
  if (pathname.startsWith('/notes')) {
    const map: Record<string, string> = {
      '/notes': 'میز کار و ویرایشگر یادداشت',
      '/notes/notebooks': 'دفترچه‌ها و فضای دانش',
      '/notes/discovery': 'کشف، برچسب‌ها و گراف پیوند',
      '/notes/templates': 'الگوهای آماده یادداشت',
      '/notes/reports': 'گزارش‌ها و سلامت دانش',
    };
    return [{ label: 'یادداشت و پایگاه دانش', to: '/notes' }, { label: map[pathname] ?? 'یادداشت‌ها' }];
  }
  if (pathname.startsWith('/dam')) {
    const map: Record<string, string> = {
      '/dam': 'کتابخانه دارایی‌های رسانه‌ای',
      '/dam/organize': 'پوشه‌ها، مجموعه‌ها و تاکسونومی',
      '/dam/governance': 'حقوق استفاده، تأیید و انقضا',
      '/dam/usage': 'ردیابی استفاده در ماژول‌ها',
      '/dam/reports': 'گزارش‌ها و حاکمیت دارایی‌ها',
    };
    return [{ label: 'دارایی‌های دیجیتال', to: '/dam' }, { label: map[pathname] ?? 'دارایی‌های دیجیتال' }];
  }
  if (pathname.startsWith('/content')) {
    const map: Record<string, string> = {
      '/content': 'میز تحریریه و اقلام محتوا',
      '/content/ideas': 'ایده‌ها و بریف محتوایی',
      '/content/workflow': 'چرخه‌بازبینی و دروازه کیفیت',
      '/content/calendar': 'تقویم تحریریه و زمان‌بندی',
      '/content/publications': 'انتشار و کانال‌های محتوا',
      '/content/reports': 'گزارش‌های تحریریه',
    };
    return [{ label: 'عملیات محتوا', to: '/content' }, { label: map[pathname] ?? 'عملیات محتوا' }];
  }
  if (pathname.startsWith('/procurement')) {
    return [{ label: 'تدارکات و خرید', to: '/procurement' }, { label: 'چرخه تدارکات تا پرداخت' }];
  }
  if (pathname.startsWith('/crm')) {
    const map: Record<string, string> = {
      '/crm': 'نمای کلی',
      '/crm/customers': 'مخاطبان و شرکت‌ها',
      '/crm/leads': 'سرنخ‌ها',
      '/crm/opportunities': 'فرصت‌های فروش',
      '/crm/proposals': 'پیشنهادهای فروش',
      '/crm/activities': 'فعالیت‌ها و پیگیری‌ها',
      '/crm/marketing': 'بازاریابی',
      '/crm/service-cases': 'خدمات مشتری',
      '/crm/reports': 'گزارش‌ها و اهداف',
      '/crm/admin': 'تنظیمات CRM',
    };
    return [{ label: 'ارتباط با مشتریان', to: '/crm' }, { label: map[pathname] ?? 'ارتباط با مشتریان' }];
  }
  if (pathname.startsWith('/hrm')) {
    const map: Record<string, string> = {
      '/hrm': 'نمای کلی منابع انسانی',
      '/hrm/employees': 'کارکنان و پرونده‌ها',
      '/hrm/employees/new': 'ثبت کارمند جدید',
      '/hrm/organization': 'ساختار سازمانی و سمت‌ها',
      '/hrm/recruitment': 'جذب و استخدام',
      '/hrm/recruitment/new': 'ایجاد موقعیت شغلی جدید',
      '/hrm/lifecycle': 'آغاز و خاتمه همکاری',
      '/hrm/contracts': 'قراردادها و سوابق حکمی',
      '/hrm/contracts/new': 'ایجاد قرارداد جدید',
      '/hrm/attendance': 'حضور، شیفت و کارکرد',
      '/hrm/leave': 'مرخصی و مانده استحقاقی',
      '/hrm/performance': 'عملکرد، اهداف و توسعه',
      '/hrm/performance/new': 'ثبت ارزیابی عملکرد جدید',
      '/hrm/training': 'آموزش و شکاف مهارتی',
      '/hrm/self-service': 'سلف‌سرویس و درخواست‌ها',
      '/hrm/reports': 'گزارش‌های منابع انسانی',
      '/hrm/admin': 'تنظیمات و ممیزی منابع انسانی',
    };
    const leaf =
      map[pathname] ??
      (pathname.startsWith('/hrm/employees/') && pathname.endsWith('/edit')
        ? 'ویرایش پرونده کارمند'
        : pathname.startsWith('/hrm/employees/')
          ? 'پرونده جامع کارمند'
          : pathname.startsWith('/hrm/contracts/')
            ? 'ویرایش قرارداد همکاری'
            : pathname.startsWith('/hrm/recruitment/')
              ? 'ویرایش موقعیت شغلی'
              : pathname.startsWith('/hrm/performance/')
                ? 'فرم ارزیابی عملکرد'
                : 'منابع انسانی');
    return [{ label: 'منابع انسانی', to: '/hrm' }, { label: leaf }];
  }
  if (pathname.startsWith('/workflows')) {
    const leaf =
      pathname === '/workflows'
        ? 'مرکز گردش کار و اجراها'
        : pathname === '/workflows/new'
          ? 'طراحی گردش کار جدید'
          : pathname.startsWith('/workflows/instances/')
            ? 'جزئیات اجرای گردش کار'
            : 'ویرایش گردش کار';
    return [{ label: 'گردش کار و تأییدها', to: '/workflows' }, { label: leaf }];
  }
  if (pathname.startsWith('/chat')) {
    const map: Record<string, string> = {
      '/chat': 'میز کار گفتگوها و کانال‌ها',
      '/chat/channels': 'مدیریت کانال‌ها و اعضا',
      '/chat/search': 'جستجو و پیام‌های ذخیره‌شده',
      '/chat/admin': 'گزارش‌ها و نظارت گفتگو',
    };
    return [{ label: 'گفتگو و همکاری', to: '/chat' }, { label: map[pathname] ?? 'گفتگو' }];
  }
  if (pathname.startsWith('/operational-records')) {
    const map: Record<string, string> = {
      '/operational-records': 'فهرست و داشبورد سوابق',
      '/operational-records/registries': 'دفاتر ثبت و ساختار فیلدها',
      '/operational-records/intake': 'ورودی فرم‌ها، الگوها و تصاعد',
      '/operational-records/reports': 'گزارش‌ها و ممیزی سوابق',
    };
    return [{ label: 'سوابق عملیاتی', to: '/operational-records' }, { label: map[pathname] ?? 'جزئیات سابقه عملیاتی' }];
  }
  if (pathname.startsWith('/finance')) {
    const map: Record<string, string> = {
      '/finance': 'نمای کلی مالی',
      '/finance/accounting': 'حسابداری، اسناد و دفتر کل',
      '/finance/journals/new': 'ثبت سند حسابداری جدید',
      '/finance/receivables': 'حساب‌های دریافتنی و فروش',
      '/finance/receivables/invoices/new': 'صدور فاکتور فروش جدید',
      '/finance/payables': 'حساب‌های پرداختنی و خرید',
      '/finance/payables/invoices/new': 'ثبت فاکتور خرید جدید',
      '/finance/treasury': 'خزانه‌داری، بانک و تطبیق',
      '/finance/income-expenses': 'درآمدها، هزینه‌ها و تکرارشونده',
      '/finance/budgets': 'بودجه، مراکز هزینه و پروژه‌ها',
      '/finance/reports': 'گزارش‌های مالی رسمی',
      '/finance/admin': 'تنظیمات مالی، مالیات و ممیزی',
      '/finance/transactions': 'تراکنش‌های خزانه',
      '/finance/receipts': 'دریافت‌ها و دریافتنی‌ها',
      '/finance/payments': 'پرداخت‌ها و پرداختنی‌ها',
      '/finance/expenses': 'مدیریت هزینه‌ها',
      '/finance/accounts': 'حساب‌های خزانه و بانک',
      '/finance/cost-centers': 'مراکز هزینه و بودجه',
      '/finance/payroll': 'حقوق و دستمزد',
      '/finance/due-calendar': 'تقویم سررسیدها',
      '/finance/cashflow': 'پیش‌بینی جریان نقد',
    };
    const leaf =
      map[pathname] ??
      (pathname.startsWith('/finance/journals/')
        ? 'ویرایش سند حسابداری'
        : pathname.startsWith('/finance/accounts/')
          ? 'گردش حساب خزانه'
          : 'مالی و حسابداری');
    return [{ label: 'مالی و حسابداری', to: '/finance' }, { label: leaf }];
  }
  if (
    pathname.startsWith('/forms') ||
    pathname === '/registrations' ||
    pathname === '/surveys' ||
    pathname === '/events' ||
    pathname === '/competitions' ||
    pathname === '/challenges' ||
    pathname === '/campaigns'
  ) {
    const map: Record<string, string> = {
      '/forms': 'فرم‌ساز',
      '/registrations': 'ثبت‌نام‌ها، شرکت‌کنندگان و تیم‌ها',
      '/surveys': 'نظرسنجی و تحلیل آمار',
      '/events': 'مدیریت رویدادها',
      '/competitions': 'مدیریت مسابقات و داوری',
      '/challenges': 'مدیریت چالش‌ها و پیشرفت',
      '/campaigns': 'مدیریت کمپین‌ها',
    };
    const leaf = /^\/forms\/[^/]+\/studio/.test(pathname)
      ? 'استودیو طراحی فرم'
      : map[pathname] ?? 'فرم، رویداد و کمپین';
    return [{ label: 'فرم، رویداد و کمپین', to: '/forms' }, { label: leaf }];
  }
  if (pathname === '/programs') {
    return [{ label: 'فضای کاری فعال', to: '/dashboard' }, { label: 'میز یکپارچه برنامه‌ها' }];
  }
  if (pathname.startsWith('/programs/')) {
    const parts = pathname.split('/').filter(Boolean);
    const sectionKey = parts[2] ?? 'overview';
    const sectionLabels: Record<string, string> = {
      overview: 'نمای کلی و کنداکتور',
      form: 'فرم ثبت‌نام و تنظیمات',
      audience: 'مخاطبان و اعضای اجرایی',
      tasks: 'کارها و وضعیت اجرا',
      finance: 'مالی، بودجه و پرداخت‌ها',
      procurement: 'خریدها و تدارکات',
      content: 'محتوا و اطلاع‌رسانی',
      survey: 'اختتامیه و نظرسنجی',
      modules: 'ماژول‌ها و امکانات فعال',
    };
    return [
      { label: 'میز یکپارچه برنامه‌ها', to: '/programs' },
      { label: sectionLabels[sectionKey] ?? 'جزئیات برنامه' },
    ];
  }

  // Legacy storefront/commerce routes
  if (pathname === '/store-overview') return [{ label: 'عملیات فروشگاهی' }, { label: 'داشبورد مدیریت فروش' }];
  if (pathname.startsWith('/sales')) {
    const map: Record<string, string> = {
      '/sales/invoices': 'فاکتورها و اسناد فروش',
      '/sales/invoices/new': 'صدور فاکتور جدید',
      '/sales/orders': 'سفارش‌ها و فاکتورها',
      '/sales/wholesale': 'فروش عمده و همکاران',
      '/sales/proformas': 'پیش‌فاکتورهای رسمی',
      '/sales/returns': 'برگشت از فروش',
      '/sales/b2b-pipeline': 'قیف مذاکرات عمده',
      '/sales/b2b-portal': 'پورتال سفارش همکار',
      '/sales/restock-reminders': 'یادآور خرید مجدد',
      '/sales/consignment': 'حسابداری امانی',
    };
    return [{ label: 'فروش و اسناد', to: '/sales/invoices' }, { label: map[pathname] ?? 'جزئیات سند فروش' }];
  }
  if (pathname.startsWith('/products') || pathname.startsWith('/categories') || pathname === '/pricing') {
    const map: Record<string, string> = {
      '/products': 'فهرست محصولات',
      '/products/new': 'افزودن محصول جدید',
      '/products/bundles': 'بسته‌های محصول',
      '/products/catalogs': 'کاتالوگ همکاران',
      '/products/quality-audit': 'کیفیت کاتالوگ',
      '/products/revisions': 'نسخه‌های کاتالوگ',
      '/categories': 'دسته‌بندی‌ها',
      '/pricing': 'قیمت‌گذاری و تخفیف',
    };
    return [{ label: 'محصولات و قیمت‌گذاری', to: '/products' }, { label: map[pathname] ?? 'جزئیات محصول' }];
  }
  if (pathname.startsWith('/inventory')) {
    const map: Record<string, string> = {
      '/inventory': 'موجودی و کاردکس',
      '/inventory/warehouses': 'مدیریت انبارها',
      '/inventory/reorder': 'برنامه‌ریزی نقطه سفارش',
      '/inventory/transfers': 'انتقال بین انبارها',
      '/inventory/quality': 'قرنطینه و آسیب‌دیدگی',
    };
    return [{ label: 'انبار و موجودی', to: '/inventory' }, { label: map[pathname] ?? 'مدیریت انبار' }];
  }
  if (pathname.startsWith('/purchasing')) {
    const map: Record<string, string> = {
      '/purchasing/orders': 'سفارش‌های خرید',
      '/purchasing/invoices': 'فاکتورهای خرید',
      '/purchasing/new': 'ثبت سند خرید جدید',
      '/purchasing/suppliers': 'تأمین‌کنندگان',
      '/purchasing/suppliers-compare': 'مقایسه تأمین‌کنندگان',
    };
    return [{ label: 'خرید و تأمین', to: '/purchasing/orders' }, { label: map[pathname] ?? 'جزئیات سند خرید' }];
  }
  if (pathname.startsWith('/parties')) {
    const map: Record<string, string> = {
      '/parties': 'همه اشخاص',
      '/parties/customers': 'مشتریان خرد',
      '/parties/partners': 'فروشگاه‌های همکار',
      '/parties/suppliers': 'تأمین‌کنندگان',
      '/parties/new': 'ثبت شخص جدید',
    };
    return [{ label: 'اشخاص و مشتریان', to: '/parties' }, { label: map[pathname] ?? 'پرونده شخص' }];
  }
  if (pathname.startsWith('/cms') || pathname === '/media') {
    const map: Record<string, string> = {
      '/cms': 'مدیریت صفحات',
      '/cms/content-studio': 'استودیو محتوا',
      '/cms/banners': 'بنرها و اسلایدر',
      '/cms/menus': 'منوهای سایت',
      '/cms/articles': 'مقالات و وبلاگ',
      '/media': 'کتابخانه فایل و رسانه',
    };
    return [{ label: 'محتوا و رسانه فروشگاه', to: '/cms' }, { label: map[pathname] ?? 'ویرایشگر محتوا' }];
  }
  if (pathname.startsWith('/reports')) {
    const map: Record<string, string> = {
      '/reports/sales': 'گزارش پیشرفته فروش',
      '/reports/profitability': 'تحلیل سودآوری',
      '/reports/basket': 'تحلیل سبد خرید',
      '/reports/simulator': 'شبیه‌ساز سناریو',
      '/reports/inventory': 'گزارش انبار',
      '/reports/finance': 'گزارش مالی فروش',
    };
    return [{ label: 'گزارش‌ها و تحلیل فروش', to: '/reports/sales' }, { label: map[pathname] ?? 'گزارش تحلیلی' }];
  }
  if (
    pathname.startsWith('/operations') ||
    pathname === '/notifications' ||
    pathname.startsWith('/settings/staff') ||
    pathname === '/settings/roles' ||
    pathname === '/settings/business'
  ) {
    const map: Record<string, string> = {
      '/operations/anomalies': 'پایش ناهنجاری‌ها',
      '/operations/tasks': 'کارتابل عملیات و وظایف',
      '/operations/productivity': 'بهره‌وری تیم',
      '/operations/automation': 'اتوماسیون فرآیند',
      '/notifications': 'اعلان‌های عملیاتی',
      '/settings/staff': 'کاربران و پرسنل',
      '/settings/roles': 'نقش‌ها و مجوزها',
      '/settings/business': 'تنظیمات کسب‌وکار',
    };
    return [{ label: 'عملیات و تنظیمات فروش', to: '/operations/tasks' }, { label: map[pathname] ?? 'جزئیات عملیات' }];
  }

  return [{ label: activeWorkspace?.name ?? 'OceanHub', to: '/' }, { label: 'صفحه جاری' }];
}
