import {
  Activity,
  Bell,
  Building2,
  CreditCard,
  FileText,
  FolderKanban,
  Headphones,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Layers,
  MailPlus,
  Package,
  Percent,
  Receipt,
  Settings,
  Shield,
  Sliders,
  User,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { OperationalShell, Organization, RegisteredModule, Workspace } from '../core/types';
import { hasVerifiedPermission } from '../core/logic/platformRules';

export interface NavItem {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
  badgeCount?: number;
  exact?: boolean;
}

export interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

export function buildShellNavigation(params: {
  shell: OperationalShell;
  activeOrganization: Organization | null;
  activeWorkspace: Workspace;
  registeredModules: readonly RegisteredModule[];
  platformPermissions: readonly string[];
  pendingInboxCount: number;
  unackMessagesCount: number;
  openSupportTicketsCount: number;
}): NavSection[] {
  const {
    shell,
    activeOrganization,
    activeWorkspace,
    registeredModules,
    platformPermissions,
    pendingInboxCount,
    unackMessagesCount,
    openSupportTicketsCount,
  } = params;

  if (shell === 'platform') {
    const sections: NavSection[] = [
      {
        id: 'plat-core',
        title: 'مدیریت پلتفرم تدبیر',
        items: [
          { id: 'plat-overview', label: 'نمای کلی پلتفرم', to: '/platform', icon: LayoutDashboard, exact: true },
          ...(hasVerifiedPermission(platformPermissions, 'platform', 'platform.users.view') ||
          hasVerifiedPermission(platformPermissions, 'platform', 'platform.users.manage')
            ? [{ id: 'plat-users', label: 'کاربران پلتفرم', to: '/platform/users', icon: Users }]
            : []),
          ...(hasVerifiedPermission(platformPermissions, 'platform', 'platform.organizations.view') ||
          hasVerifiedPermission(platformPermissions, 'platform', 'platform.organizations.manage')
            ? [{ id: 'plat-orgs', label: 'سازمان‌ها', to: '/platform/organizations', icon: Building2 }]
            : []),
        ],
      },
    ];

    if (
      hasVerifiedPermission(platformPermissions, 'platform', 'platform.billing.view') ||
      hasVerifiedPermission(platformPermissions, 'platform', 'platform.billing.manage')
    ) {
      sections.push({
        id: 'plat-commercial',
        title: 'تجاری و عملیات مالی',
        items: [
          { id: 'plat-plans', label: 'طرح‌ها و قیمت‌گذاری', to: '/platform/plans', icon: Package },
          { id: 'plat-tax', label: 'مالیات و کدهای تخفیف', to: '/platform/tax-promotions', icon: Percent },
          { id: 'plat-billing', label: 'عملیات مالی و مغایرت', to: '/platform/billing', icon: Receipt },
        ],
      });
    }

    const coreOpsItems: NavItem[] = [];
    if (hasVerifiedPermission(platformPermissions, 'platform', 'platform.messages.manage')) {
      coreOpsItems.push({
        id: 'plat-msgs',
        label: 'پیام‌های سیستمی',
        to: '/platform/messages',
        icon: Bell,
      });
    }
    if (hasVerifiedPermission(platformPermissions, 'platform', 'platform.support.manage')) {
      coreOpsItems.push({
        id: 'plat-support',
        label: 'پشتیبانی پلتفرم',
        to: '/platform/support',
        icon: Headphones,
        badgeCount: openSupportTicketsCount,
      });
    }
    if (hasVerifiedPermission(platformPermissions, 'platform', 'platform.security.view')) {
      coreOpsItems.push({
        id: 'plat-security',
        label: 'امنیت و نشست‌ها',
        to: '/platform/security',
        icon: Shield,
      });
    }
    if (hasVerifiedPermission(platformPermissions, 'platform', 'platform.operations.view')) {
      coreOpsItems.push({
        id: 'plat-ops',
        label: 'سلامت و عملیات سیستم',
        to: '/platform/operations',
        icon: Activity,
      });
    }
    if (coreOpsItems.length > 0) {
      sections.push({
        id: 'plat-services',
        title: 'خدمات هسته و عملیات',
        items: coreOpsItems,
      });
    }

    return sections;
  }

  if (shell === 'organization') {
    const orgId = activeOrganization?.id;
    const perms = activeOrganization?.myPermissions ?? [];

    const sections: NavSection[] = [
      {
        id: 'org-directory',
        title: 'سازمان‌های من',
        items: [
          { id: 'org-list', label: 'فهرست سازمان‌ها', to: '/organizations', icon: Building2, exact: true },
        ],
      },
    ];

    if (orgId) {
      const manageItems: NavItem[] = [
        { id: 'org-overview', label: 'نمای کلی سازمان', to: `/organizations/${orgId}`, icon: LayoutDashboard, exact: true },
      ];
      if (hasVerifiedPermission(perms, 'organization', 'organization.members.view')) {
        manageItems.push({ id: 'org-members', label: 'اعضای سازمان', to: `/organizations/${orgId}/members`, icon: Users });
      }
      if (hasVerifiedPermission(perms, 'organization', 'organization.invitations.manage')) {
        manageItems.push({ id: 'org-invites', label: 'دعوت‌نامه‌ها', to: `/organizations/${orgId}/invitations`, icon: MailPlus });
      }
      if (hasVerifiedPermission(perms, 'organization', 'organization.roles.view')) {
        manageItems.push({ id: 'org-roles', label: 'نقش‌ها و مجوزها', to: `/organizations/${orgId}/roles`, icon: KeyRound });
      }
      if (hasVerifiedPermission(perms, 'organization', 'organization.workspaces.view')) {
        manageItems.push({ id: 'org-ws', label: 'فضاهای کاری سازمان', to: `/organizations/${orgId}/workspaces`, icon: Layers });
      }
      if (hasVerifiedPermission(perms, 'organization', 'organization.billing.view')) {
        manageItems.push({ id: 'org-billing', label: 'اشتراک و مالی سازمان', to: `/organizations/${orgId}/billing`, icon: CreditCard });
      }
      manageItems.push({ id: 'org-settings', label: 'تنظیمات سازمان', to: `/organizations/${orgId}/settings`, icon: Settings });

      sections.push({
        id: 'org-context',
        title: activeOrganization.name,
        items: manageItems,
      });
    }

    return sections;
  }

  // Workspace Shell (handles BOTH Personal Account daily operations AND Organization Workspaces)
  const enabledModules = registeredModules.filter(
    (m) =>
      activeWorkspace.activatedModuleKeys.includes(m.key) &&
      activeWorkspace.entitledModuleKeys.includes(m.key) &&
      activeWorkspace.myWorkspacePermissions.includes(m.requiredPermission)
  );

  const sections: NavSection[] = [
    {
      id: 'ws-main',
      title: activeWorkspace.ownerType === 'personal' ? 'حساب و فضای کاری شخصی' : `فضای کاری · ${activeWorkspace.ownerName}`,
      items: [
        { id: 'ws-home', label: 'نمای کلی روزانه', to: '/', icon: LayoutDashboard, exact: true },
        { id: 'ws-list', label: 'فضاهای کاری من', to: '/workspaces', icon: Layers, exact: true },
        {
          id: 'ws-current',
          label: 'تنظیمات و ماژول‌های فضا',
          to: `/workspaces/${activeWorkspace.id}`,
          icon: Sliders,
        },
      ],
    },
  ];

  if (enabledModules.length > 0) {
    sections.push({
      id: 'ws-modules',
      title: 'ماژول‌های فعال فضا',
      items: enabledModules.map((mod) => ({
        id: `mod-${mod.key}`,
        label: mod.titleFa,
        to: `/workspaces/${activeWorkspace.id}/modules/${mod.routeSlug}`,
        icon: FolderKanban,
      })),
    });
  }

  sections.push(
    {
      id: 'ws-core-services',
      title: 'خدمات هسته پلتفرم',
      items: [
        { id: 'svc-inbox', label: 'صندوق اقدامات (CORE-REQ)', to: '/inbox', icon: Inbox, badgeCount: pendingInboxCount },
        { id: 'svc-sysmsg', label: 'پیام‌های سیستمی', to: '/messages', icon: Bell, badgeCount: unackMessagesCount },
        { id: 'svc-support', label: 'پشتیبانی پلتفرم', to: '/support', icon: Headphones },
      ],
    },
    {
      id: 'ws-account-billing',
      title: 'حساب شخصی و اشتراک',
      items: [
        { id: 'acc-settings', label: 'تنظیمات حساب و پروفایل', to: '/account/settings', icon: User },
        { id: 'acc-billing', label: 'اشتراک و خرید طرح', to: '/billing', icon: CreditCard },
        { id: 'acc-docs', label: 'اسناد مالی و رسیدها', to: '/billing/history', icon: FileText },
      ],
    }
  );

  return sections;
}

export function resolveBreadcrumbs(
  pathname: string,
  shell: OperationalShell,
  activeOrganization: Organization | null,
  activeWorkspace: Workspace
): Array<{ label: string; to?: string }> {
  if (shell === 'platform') {
    const base = [{ label: 'مدیریت پلتفرم', to: '/platform' }];
    if (pathname === '/platform') return [{ label: 'مدیریت پلتفرم' }, { label: 'نمای کلی' }];
    const map: Record<string, string> = {
      '/platform/users': 'کاربران پلتفرم',
      '/platform/organizations': 'سازمان‌ها',
      '/platform/plans': 'طرح‌ها و قیمت‌گذاری',
      '/platform/tax-promotions': 'مالیات و کدهای تخفیف',
      '/platform/billing': 'عملیات مالی و مغایرت',
      '/platform/messages': 'پیام‌های سیستمی (SYS-MSG)',
      '/platform/support': 'صف پشتیبانی پلتفرم (SUP)',
      '/platform/security': 'امنیت و نشست‌ها',
      '/platform/operations': 'سلامت، رخدادها و پشتیبان‌گیری',
    };
    return [...base, { label: map[pathname] ?? 'جزئیات پلتفرم' }];
  }

  if (shell === 'organization') {
    if (pathname === '/organizations') return [{ label: 'سازمان‌ها' }, { label: 'فهرست سازمان‌های مجاز' }];
    if (pathname === '/organizations/new') return [{ label: 'سازمان‌ها', to: '/organizations' }, { label: 'ایجاد سازمان جدید' }];
    const orgLabel = activeOrganization?.name ?? 'مدیریت سازمان';
    const orgHome = activeOrganization ? `/organizations/${activeOrganization.id}` : '/organizations';
    const base = [
      { label: 'سازمان‌ها', to: '/organizations' },
      { label: orgLabel, to: orgHome },
    ];
    if (pathname.endsWith('/members')) return [...base, { label: 'اعضای سازمان' }];
    if (pathname.endsWith('/invitations')) return [...base, { label: 'دعوت‌نامه‌ها' }];
    if (pathname.endsWith('/roles')) return [...base, { label: 'نقش‌ها و مجوزها' }];
    if (pathname.endsWith('/workspaces')) return [...base, { label: 'فضاهای کاری سازمان' }];
    if (pathname.includes('/billing/plans')) return [...base, { label: 'اشتراک سازمان', to: `${orgHome}/billing` }, { label: 'کاتالوگ طرح‌ها' }];
    if (pathname.includes('/billing/checkout')) return [...base, { label: 'اشتراک سازمان', to: `${orgHome}/billing` }, { label: 'پیش‌فاکتور، سفارش و پرداخت' }];
    if (pathname.includes('/billing/history')) return [...base, { label: 'اشتراک سازمان', to: `${orgHome}/billing` }, { label: 'تاریخچه مالی و اسناد' }];
    if (pathname.includes('/billing')) return [...base, { label: 'اشتراک و مالی سازمان' }];
    if (pathname.endsWith('/settings')) return [...base, { label: 'تنظیمات سازمان' }];
    return [{ label: 'سازمان‌ها', to: '/organizations' }, { label: orgLabel }];
  }

  // Workspace Shell
  if (pathname === '/') return [{ label: activeWorkspace.name }, { label: 'نمای کلی' }];
  if (pathname === '/workspaces') return [{ label: 'فضاهای کاری' }, { label: 'فهرست فضاهای کاری' }];
  if (pathname.startsWith('/workspaces/')) {
    return [{ label: 'فضاهای کاری', to: '/workspaces' }, { label: activeWorkspace.name }];
  }
  if (pathname.startsWith('/account')) return [{ label: 'حساب شخصی' }, { label: 'پروفایل و تنظیمات' }];
  if (pathname === '/billing') return [{ label: 'اشتراک شخصی' }, { label: 'نمای کلی اشتراک' }];
  if (pathname === '/billing/plans') return [{ label: 'اشتراک شخصی', to: '/billing' }, { label: 'کاتالوگ طرح‌ها' }];
  if (pathname === '/billing/checkout') return [{ label: 'اشتراک شخصی', to: '/billing' }, { label: 'پیش‌فاکتور، سفارش و پرداخت' }];
  if (pathname === '/billing/history') return [{ label: 'اشتراک شخصی', to: '/billing' }, { label: 'اسناد مالی و رسیدها' }];
  if (pathname === '/inbox') return [{ label: 'خدمات هسته' }, { label: 'صندوق اقدامات (CORE-REQ)' }];
  if (pathname === '/messages') return [{ label: 'خدمات هسته' }, { label: 'پیام‌های سیستمی (SYS-MSG)' }];
  if (pathname === '/support') return [{ label: 'خدمات هسته' }, { label: 'پشتیبانی پلتفرم (SUP)' }];
  return [{ label: activeWorkspace.name }];
}
