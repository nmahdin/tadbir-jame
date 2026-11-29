import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  ChevronDown,
  ChevronLeft,
  HelpCircle,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Pin,
  PinOff,
  Search,
  Sun,
  User,
  X,
} from 'lucide-react';
import {
  buildContextualNavigation,
  findContextualGroupForPath,
  resolveContextualBreadcrumbs,
  resolveValidPinnedDestinations,
  type ContextualSearchItem,
  type RegistryNavGroup,
  type RegistryNavItem,
} from '../../core/navigation/navigationRegistry';
import {
  buildModuleRailModel,
  MODULE_LAST_ROUTE_STORAGE_KEY,
  PINNED_MODULES_STORAGE_KEY,
  recordValidModuleRoute,
  resolveActiveModuleShell,
  resolveModularBreadcrumbs,
  togglePinnedModuleKey,
  type ModuleLauncherItem,
} from '../../core/navigation/moduleShellRegistry';
import { getNavIcon, SIDEBAR_GROUP_ICON_TONES } from './navIcons';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import { GlobalSearchModal } from './GlobalSearchModal';
import { ModuleRail } from './ModuleRail';
import { ModuleLauncherModal } from './ModuleLauncherModal';
import { ModuleLocalSidebar } from './ModuleLocalSidebar';
import { FloatingBugReporter } from './FloatingBugReporter';
import { useAdminStore } from '../../services/store';
import { useTadbir } from '../../core/context/TadbirContext';
import { toPersianDigits } from '../../core/logic/platformRules';
import type { DensityMode, OperationalShell } from '../../core/types';
import { Button } from '../ui/Button';
import { ToastStack, TopProgressBar } from '../ui/StateViews';
import { OceanToastViewport } from '../../shared/ocean-ui/OceanOverlays';
import {
  PAGE_TRANSITION,
  POPOVER_TRANSITION,
  SILK_EASE,
  SOFT_SPRING,
} from '../ui/motionPresets';

const DEFAULT_PINNED_PATHS = ['/workspaces', '/projects', '/notes'];
const PINNED_STORAGE_KEY = 'tadbir_sidebar_pinned_v2';

type NotifTabId = 'inbox' | 'quotas' | 'messages';

interface FlyoutState {
  group: RegistryNavGroup;
  top: number;
  right: number;
}

const DENSITY_OPTIONS: Array<{ id: DensityMode; label: string }> = [
  { id: 'simple', label: 'ساده' },
  { id: 'balanced', label: 'متعادل' },
  { id: 'professional', label: 'حرفه‌ای' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();

  const { toasts, dismissToast } = useAdminStore();
  const {
    user,
    organizations,
    workspaces,
    registeredModules,
    activeWorkspace,
    activeOrganizationId,
    actionInbox,
    systemMessages,
    density,
    setDensity,
    theme,
    toggleTheme,
    sidebarCollapsed,
    setSidebarCollapsed,
    switchEnvironment,
    toasts: tadbirToasts,
    dismissToast: dismissTadbirToast,
    pushToast: pushTadbirToast,
  } = useTadbir();

  const navModel = useMemo(
    () =>
      buildContextualNavigation({
        pathname: location.pathname,
        user,
        workspaces,
        organizations,
        activeWorkspace,
        activeOrganizationId,
        registeredModules,
      }),
    [
      location.pathname,
      user,
      workspaces,
      organizations,
      activeWorkspace,
      activeOrganizationId,
      registeredModules,
    ]
  );

  const activeGroupId = useMemo(
    () => findContextualGroupForPath(location.pathname, navModel.groups),
    [location.pathname, navModel.groups]
  );

  // Level 2 & Level 3 Modular Workspace State (Persisted cleanly without touching existing keys)
  const [pinnedModuleKeys, setPinnedModuleKeys] = useState<string[] | null>(() => {
    try {
      const raw = window.localStorage.getItem(PINNED_MODULES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((k): k is string => typeof k === 'string');
      }
    } catch {
      // ignore storage errors
    }
    return null;
  });

  const [lastVisitedModuleRoutes, setLastVisitedModuleRoutes] = useState<Record<string, string>>(
    () => {
      try {
        const raw = window.localStorage.getItem(MODULE_LAST_ROUTE_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed as Record<string, string>;
          }
        }
      } catch {
        // ignore storage errors
      }
      return {};
    }
  );

  const activeModuleShell = useMemo(
    () =>
      resolveActiveModuleShell({
        pathname: location.pathname,
        activeWorkspace,
        registeredModules,
      }),
    [location.pathname, activeWorkspace, registeredModules]
  );

  const moduleRailModel = useMemo(
    () =>
      buildModuleRailModel({
        pathname: location.pathname,
        activeWorkspace,
        registeredModules,
        pinnedModuleKeys,
        lastVisitedMap: lastVisitedModuleRoutes,
      }),
    [
      location.pathname,
      activeWorkspace,
      registeredModules,
      pinnedModuleKeys,
      lastVisitedModuleRoutes,
    ]
  );

  const activeModuleGroupId = useMemo(
    () =>
      activeModuleShell
        ? findContextualGroupForPath(activeModuleShell.activeItemPath, activeModuleShell.groups)
        : null,
    [activeModuleShell]
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileDrawerLevel, setMobileDrawerLevel] = useState<'module' | 'workspace'>('module');
  const [launcherOpen, setLauncherOpen] = useState(false);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial = findContextualGroupForPath(location.pathname, navModel.groups);
    return initial ? { [initial]: true } : {};
  });

  const [moduleOpenGroups, setModuleOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (activeModuleShell) {
      for (const g of activeModuleShell.groups) {
        initial[g.id] = true;
      }
    }
    return initial;
  });

  const [searchOpen, setSearchOpen] = useState(false);
  const [pinnedPaths, setPinnedPaths] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(PINNED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.slice(0, 8);
      }
    } catch {
      // ignore
    }
    return DEFAULT_PINNED_PATHS;
  });

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<NotifTabId>('inbox');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const [quickActionPos, setQuickActionPos] = useState<{ top: number; right: number } | null>(null);
  const [flyout, setFlyout] = useState<FlyoutState | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const quickActionTriggerRef = useRef<HTMLDivElement>(null);
  const quickActionMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const desktopSearchTriggerRef = useRef<HTMLButtonElement>(null);
  const launcherTriggerRef = useRef<HTMLButtonElement>(null);
  const flyoutTriggerElRef = useRef<HTMLElement | null>(null);
  const flyoutMenuRef = useRef<HTMLDivElement | null>(null);
  const flyoutTimerRef = useRef<number | null>(null);
  const flyoutPinnedRef = useRef(false);

  // Sync persisted theme into documentElement on initial mount if needed
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Remember last visited valid route per (workspaceId, moduleKey) — strictly revalidated
  useEffect(() => {
    setLastVisitedModuleRoutes((prev) => {
      const next = recordValidModuleRoute({
        pathname: location.pathname,
        workspace: activeWorkspace,
        registeredModules,
        currentMap: prev,
      });
      if (next === prev) return prev;
      try {
        window.localStorage.setItem(MODULE_LAST_ROUTE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, [location.pathname, activeWorkspace, registeredModules]);

  // Keep active pilot module's task groups open by default when entering a module
  useEffect(() => {
    if (!activeModuleShell) return;
    setModuleOpenGroups((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const g of activeModuleShell.groups) {
        if (next[g.id] === undefined) {
          next[g.id] = true;
          changed = true;
        }
      }
      if (activeModuleGroupId && !next[activeModuleGroupId]) {
        next[activeModuleGroupId] = true;
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [activeModuleShell?.moduleKey, activeModuleGroupId]);

  const handleTogglePinModule = useCallback(
    (moduleKey: string) => {
      const result = togglePinnedModuleKey({
        moduleKey,
        currentPinnedKeys: pinnedModuleKeys,
        activeWorkspace,
        registeredModules,
      });
      if (!result.changed) {
        if (result.reason) {
          pushTadbirToast({
            tone: 'info',
            title: 'محدودیت سنجاق ماژول‌ها',
            description: result.reason,
          });
        }
        return;
      }
      setPinnedModuleKeys(result.nextPinnedKeys);
      try {
        window.localStorage.setItem(
          PINNED_MODULES_STORAGE_KEY,
          JSON.stringify(result.nextPinnedKeys)
        );
      } catch {
        // ignore storage errors
      }
    },
    [pinnedModuleKeys, activeWorkspace, registeredModules, pushTadbirToast]
  );

  const handleSelectLauncherModule = useCallback(
    (item: ModuleLauncherItem) => {
      if (!item.canOpen || !item.targetPath) return;
      navigate(item.targetPath);
    },
    [navigate]
  );

  const handleLauncherSecondaryAction = useCallback(
    (item: ModuleLauncherItem) => {
      if (!item.actionPath) return;
      if (item.actionTargetShell === 'organization' && item.actionTargetOrganizationId) {
        const res = switchEnvironment({
          targetShell: 'organization',
          targetOrganizationId: item.actionTargetOrganizationId,
        });
        if (!res.allowed) return;
      }
      navigate(item.actionPath);
    },
    [navigate, switchEnvironment]
  );

  const togglePinPath = (to: string) => {
    setPinnedPaths((prev) => {
      const exists = prev.includes(to);
      const next = exists ? prev.filter((p) => p !== to) : [...prev, to].slice(0, 8);
      try {
        window.localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const cancelFlyoutClose = useCallback(() => {
    if (flyoutTimerRef.current !== null) {
      window.clearTimeout(flyoutTimerRef.current);
      flyoutTimerRef.current = null;
    }
  }, []);

  const scheduleFlyoutClose = useCallback(() => {
    if (flyoutPinnedRef.current) return;
    cancelFlyoutClose();
    flyoutTimerRef.current = window.setTimeout(() => {
      if (!flyoutPinnedRef.current) {
        setFlyout(null);
      }
    }, 150);
  }, [cancelFlyoutClose]);

  const openGroupFlyout = useCallback(
    (group: RegistryNavGroup, el: HTMLElement, pinned = false) => {
      cancelFlyoutClose();
      flyoutTriggerElRef.current = el;
      flyoutPinnedRef.current = pinned;
      const rect = el.getBoundingClientRect();
      const estimatedHeight = Math.min(440, 62 + group.items.length * 38);
      const clampedTop = Math.min(
        Math.max(14, rect.top - 6),
        Math.max(14, window.innerHeight - estimatedHeight - 16)
      );
      const dynamicRight = Math.max(16, window.innerWidth - rect.left + 10);
      setFlyout({ group, top: clampedTop, right: dynamicRight });
    },
    [cancelFlyoutClose]
  );

  const openQuickActionMenu = useCallback(() => {
    setQuickActionOpen((prev) => {
      if (prev) return false;
      const rect = quickActionTriggerRef.current?.getBoundingClientRect();
      if (rect) {
        const isMini = sidebarCollapsed && !mobileMenuOpen;
        setQuickActionPos({
          top: isMini ? Math.max(14, rect.top) : rect.bottom + 8,
          right: isMini
            ? Math.max(16, window.innerWidth - rect.left + 10)
            : Math.max(12, window.innerWidth - rect.right),
        });
      }
      return true;
    });
  }, [sidebarCollapsed, mobileMenuOpen]);

  const navigateWithEnvironment = useCallback(
    (params: {
      to: string;
      targetShell?: OperationalShell;
      targetWorkspaceId?: string;
      targetOrganizationId?: string;
    }) => {
      if (params.targetShell) {
        const res = switchEnvironment({
          targetShell: params.targetShell,
          targetWorkspaceId: params.targetWorkspaceId,
          targetOrganizationId: params.targetOrganizationId,
        });
        if (!res.allowed) return;
      }
      navigate(params.to);
    },
    [navigate, switchEnvironment]
  );

  const handleSelectSearchItem = useCallback(
    (item: ContextualSearchItem) => {
      navigateWithEnvironment({
        to: item.to,
        targetShell: item.targetShell,
        targetWorkspaceId: item.targetWorkspaceId,
        targetOrganizationId: item.targetOrganizationId,
      });
    },
    [navigateWithEnvironment]
  );

  useEffect(() => {
    const matchedGroup = findContextualGroupForPath(location.pathname, navModel.groups);
    setOpenGroups((prev) => {
      if (!matchedGroup) return prev;
      if (matchedGroup === 'workspace_hub') {
        return Object.keys(prev).length > 0 ? prev : { workspaces_account: true };
      }
      return { [matchedGroup]: true };
    });
    setMobileMenuOpen(false);
    setQuickActionOpen(false);
    flyoutPinnedRef.current = false;
    setFlyout(null);
    setLauncherOpen(false);

    setRouteLoading(true);
    const timer = window.setTimeout(() => setRouteLoading(false), 200);
    return () => window.clearTimeout(timer);
  }, [location.pathname, navModel.environment, activeWorkspace.id]);

  useEffect(() => {
    if (!sidebarCollapsed) {
      flyoutPinnedRef.current = false;
      setFlyout(null);
    }
    setQuickActionOpen(false);
  }, [sidebarCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
          window.setTimeout(() => mobileMenuTriggerRef.current?.focus(), 0);
        }
        if (flyout) {
          flyoutPinnedRef.current = false;
          setFlyout(null);
          window.setTimeout(() => flyoutTriggerElRef.current?.focus(), 0);
        }
        setQuickActionOpen(false);
        setNotifOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, flyout]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
      if (
        quickActionOpen &&
        quickActionTriggerRef.current &&
        !quickActionTriggerRef.current.contains(target) &&
        (!quickActionMenuRef.current || !quickActionMenuRef.current.contains(target))
      ) {
        setQuickActionOpen(false);
      }
      if (
        flyout &&
        (!flyoutMenuRef.current || !flyoutMenuRef.current.contains(target)) &&
        (!flyoutTriggerElRef.current || !flyoutTriggerElRef.current.contains(target))
      ) {
        flyoutPinnedRef.current = false;
        setFlyout(null);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [quickActionOpen, flyout]);

  useEffect(() => {
    return () => cancelFlyoutClose();
  }, [cancelFlyoutClose]);

  const fallbackBreadcrumbs = useMemo(
    () =>
      resolveContextualBreadcrumbs({
        pathname: location.pathname,
        activeWorkspace,
        activeOrganization: navModel.activeOrganization,
        workspaces,
        registeredModules,
      }),
    [location.pathname, activeWorkspace, navModel.activeOrganization, workspaces, registeredModules]
  );

  const breadcrumbs = useMemo(
    () =>
      resolveModularBreadcrumbs({
        pathname: location.pathname,
        activeWorkspace,
        activeModuleShell,
        fallbackBreadcrumbs,
        registeredModules,
      }),
    [location.pathname, activeWorkspace, activeModuleShell, fallbackBreadcrumbs, registeredModules]
  );

  const resolvedPins = useMemo(
    () => resolveValidPinnedDestinations(pinnedPaths, navModel.groups),
    [pinnedPaths, navModel.groups]
  );

  // Categorized platform notifications (Action Inbox + Over-Quota Workspaces + System Messages)
  const categorizedNotifications = useMemo(() => {
    const pendingInbox = actionInbox.filter((i) => i.status === 'pending');
    const overQuotaWorkspaces = workspaces.filter((w) => w.status === 'read_only_over_quota');
    const unreadMessages = systemMessages.filter((m) => !m.readAtJalali);
    return {
      inbox: pendingInbox,
      quotas: overQuotaWorkspaces,
      messages: unreadMessages,
      totalCount: pendingInbox.length + overQuotaWorkspaces.length + unreadMessages.length,
    };
  }, [actionInbox, workspaces, systemMessages]);

  const liveCounters = useMemo<Record<string, number>>(() => {
    const pendingInbox = actionInbox.filter((i) => i.status === 'pending').length;
    const unreadMsgs = systemMessages.filter((m) => !m.readAtJalali).length;
    const overQuotaCount = workspaces.filter((w) => w.status === 'read_only_over_quota').length;
    return {
      '/inbox': pendingInbox,
      '/messages': unreadMsgs,
      '/workspaces': overQuotaCount,
    };
  }, [actionInbox, systemMessages, workspaces]);

  const getGroupCounterSum = useCallback(
    (group: RegistryNavGroup) =>
      group.items.reduce((sum, item) => sum + (liveCounters[item.to] ?? 0), 0),
    [liveCounters]
  );

  const toggleGroup = (group: RegistryNavGroup, el?: HTMLElement | null) => {
    if (sidebarCollapsed && !mobileMenuOpen) {
      if (flyout?.group.id === group.id && flyoutPinnedRef.current) {
        flyoutPinnedRef.current = false;
        setFlyout(null);
      } else if (el) {
        openGroupFlyout(group, el, true);
      }
      return;
    }
    setOpenGroups((prev) => {
      const isCurrentlyOpen = Boolean(prev[group.id]);
      if (isCurrentlyOpen) {
        const next: Record<string, boolean> = {};
        if (activeGroupId && group.id !== activeGroupId && activeGroupId !== 'workspace_hub') {
          next[activeGroupId] = true;
        }
        return next;
      }
      const next: Record<string, boolean> = { [group.id]: true };
      if (activeGroupId && activeGroupId !== 'workspace_hub' && activeGroupId !== group.id) {
        next[activeGroupId] = true;
      }
      return next;
    });
  };

  const openNotificationPopover = () => {
    setNotifOpen((prev) => {
      const next = !prev;
      if (next) {
        if (categorizedNotifications.inbox.length > 0) setNotifTab('inbox');
        else if (categorizedNotifications.quotas.length > 0) setNotifTab('quotas');
        else setNotifTab('messages');
      }
      return next;
    });
    setUserMenuOpen(false);
    setQuickActionOpen(false);
  };

  const toggleModuleGroup = (group: RegistryNavGroup, el?: HTMLElement | null) => {
    if (sidebarCollapsed && !mobileMenuOpen) {
      if (flyout?.group.id === group.id && flyoutPinnedRef.current) {
        flyoutPinnedRef.current = false;
        setFlyout(null);
      } else if (el) {
        openGroupFlyout(group, el, true);
      }
      return;
    }
    setModuleOpenGroups((prev) => ({
      ...prev,
      [group.id]: !prev[group.id],
    }));
  };

  const effectivePrimaryCta = activeModuleShell ? activeModuleShell.primaryCta : navModel.primaryCta;
  const effectiveQuickActions = activeModuleShell
    ? activeModuleShell.quickActions
    : navModel.quickActions;

  const contextualRoleTitle =
    navModel.environment === 'platform'
      ? 'مدیر پلتفرم'
      : navModel.environment === 'organization'
        ? navModel.activeOrganization?.myRoleTitle ?? 'مدیریت سازمان'
        : activeWorkspace.myWorkspaceRoleTitle;

  const PrimaryCtaIcon = getNavIcon(navModel.primaryCta.iconKey);

  const handleNavItemClick = (item: RegistryNavItem, isMobile: boolean) => {
    if (item.targetShell) {
      switchEnvironment({
        targetShell: item.targetShell,
        targetWorkspaceId: item.targetWorkspaceId,
        targetOrganizationId: item.targetOrganizationId,
      });
    }
    if (isMobile) setMobileMenuOpen(false);
  };

  const renderSidebarContent = (isMobile = false) => {
    const isCollapsed = !isMobile && sidebarCollapsed;

    return (
      <div
        className={`floating-sidebar-rich flex flex-col h-full text-[#0F172A] dark:text-slate-100 overflow-hidden ${
          isMobile ? 'rounded-l-[26px]' : 'rounded-[26px]'
        }`}
      >
        {/* Top Interactive Environment, Organization & Workspace Switcher */}
        <div
          className={`min-h-[68px] py-2 flex items-center border-b border-[#E6ECF8] dark:border-white/10 shrink-0 ${
            isCollapsed ? 'justify-center px-2' : 'justify-between gap-1.5 px-2.5'
          }`}
        >
          <div className="min-w-0 flex-1">
            <WorkspaceSwitcher
              collapsed={isCollapsed}
              isMobile={isMobile}
              onAfterSelect={() => setMobileMenuOpen(false)}
            />
          </div>

          {isMobile && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                window.setTimeout(() => mobileMenuTriggerRef.current?.focus(), 0);
              }}
              aria-label="بستن منوی ناوبری"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#EFF4FD] dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Contextual Primary Split CTA */}
        <div
          ref={!isMobile ? quickActionTriggerRef : undefined}
          className={`px-3 pt-3.5 pb-2.5 ${isCollapsed ? 'flex justify-center' : ''}`}
        >
          {isCollapsed ? (
            <button
              type="button"
              onClick={openQuickActionMenu}
              title={navModel.primaryCta.menuTitle}
              aria-label="منوی اقدام سریع"
              aria-expanded={quickActionOpen}
              aria-haspopup="menu"
              className="btn-brand-primary w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-150 active:scale-[0.97] cursor-pointer"
            >
              <PrimaryCtaIcon className="w-4 h-4" />
            </button>
          ) : (
            <div className="flex items-stretch rounded-2xl overflow-hidden btn-brand-primary">
              <Link
                to={navModel.primaryCta.to}
                onClick={() => {
                  if (navModel.primaryCta.targetShell) {
                    switchEnvironment({
                      targetShell: navModel.primaryCta.targetShell,
                      targetOrganizationId: navModel.primaryCta.targetOrganizationId,
                      targetWorkspaceId: navModel.primaryCta.targetWorkspaceId,
                    });
                  }
                  setQuickActionOpen(false);
                  if (isMobile) setMobileMenuOpen(false);
                }}
                className="flex-1 h-10 px-3 flex items-center justify-center gap-2 text-[13px] font-semibold whitespace-nowrap text-white hover:bg-white/10 transition-colors min-w-0"
              >
                <PrimaryCtaIcon className="w-4 h-4 shrink-0" />
                <span className="truncate">{navModel.primaryCta.label}</span>
              </Link>
              <button
                type="button"
                onClick={openQuickActionMenu}
                aria-label="اقدامات سریع محیط فعلی"
                aria-expanded={quickActionOpen}
                aria-haspopup="menu"
                title={navModel.primaryCta.menuTitle}
                className="w-9 h-10 flex items-center justify-center border-r border-white/20 text-white/95 hover:bg-white/14 transition-colors cursor-pointer shrink-0"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    quickActionOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>
          )}
        </div>

        {/* Read-only Over-Quota Notice in Workspace Shell */}
        {!isCollapsed &&
          navModel.environment === 'workspace' &&
          activeWorkspace.status === 'read_only_over_quota' && (
            <div className="mx-3 mb-2 px-3 py-2 rounded-xl bg-amber-50/90 dark:bg-amber-500/12 border border-amber-200/80 dark:border-amber-500/30 flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
              <div className="min-w-0 text-[11px] leading-snug text-amber-900 dark:text-amber-200">
                <span className="font-semibold block">حالت فقط‌خواندنی (عبور از سهمیه)</span>
                <span className="opacity-85">داده‌ها محفوظ هستند؛ ثبت رکورد جدید محدود است.</span>
              </div>
            </div>
          )}

        {/* Scrollable Contextual Navigation */}
        <nav
          aria-label="منوی اصلی ناوبری"
          className="sidebar-scroll flex-1 overflow-y-auto px-2.5 py-2"
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--shell-section-gap)' }}
        >
          {/* Mobile Unified Multi-Level Switcher Banner (Level 2 inside mobile drawer) */}
          {isMobile && navModel.environment === 'workspace' && moduleRailModel && (
            <div className="space-y-2 pb-3 border-b border-[#E6ECF8] dark:border-white/10">
              {activeModuleShell && (
                <button
                  type="button"
                  onClick={() => setMobileDrawerLevel('module')}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-200 text-[12px] font-semibold flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate">ادامه در {activeModuleShell.titleFa}</span>
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              )}

              <div className="flex items-center justify-between px-1">
                <span className="text-[10.5px] font-semibold text-[#64748B] dark:text-slate-400">
                  ماژول‌های سریع این فضا
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setLauncherOpen(true);
                  }}
                  className="text-[11px] font-semibold text-[#2563EB] dark:text-blue-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <LayoutGrid className="w-3 h-3" aria-hidden="true" />
                  <span>همه ماژول‌ها</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {moduleRailModel.pinnedModules.map((mod) => {
                  const ModIcon = getNavIcon(mod.iconKey);
                  return (
                    <Link
                      key={`mob-rail-${mod.moduleKey}`}
                      to={mod.targetPath}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`min-h-[38px] px-2.5 rounded-xl text-[12px] font-medium flex items-center gap-2 transition-colors ${
                        mod.isActive
                          ? 'bg-[#2563EB] text-white font-semibold'
                          : 'bg-[#F4F7FE] dark:bg-white/8 text-[#334155] dark:text-slate-200 hover:bg-[#EBF2FF]'
                      }`}
                    >
                      <ModIcon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{mod.shortLabelFa}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Contextually Filtered Pinned Shortcuts */}
          {!isCollapsed && resolvedPins.visible.length > 0 && (
            <div className="space-y-1 pb-3 border-b border-[#E6ECF8] dark:border-white/10">
              <div className="px-3 pb-1 flex items-center justify-between">
                <span className="text-[10.5px] font-semibold tracking-wide text-[#64748B] dark:text-blue-200/75 flex items-center gap-1.5">
                  <Pin className="w-3 h-3 text-amber-500 dark:text-amber-300" />
                  پین‌شده‌های این محیط
                </span>
                <span className="text-[10px] text-[#94A3B8] dark:text-slate-400 tabular-nums">
                  {toPersianDigits(resolvedPins.visible.length)}
                  {resolvedPins.hiddenCount > 0
                    ? ` (+${toPersianDigits(resolvedPins.hiddenCount)} در محیط دیگر)`
                    : ''}
                </span>
              </div>
              <div className="space-y-0.5">
                {resolvedPins.visible.map((meta) => {
                  const count = liveCounters[meta.to] ?? 0;
                  return (
                    <div key={`pin-${meta.to}`} className="group/pin flex items-center gap-1">
                      <NavLink
                        to={meta.to}
                        end={meta.end}
                        className={({ isActive }) =>
                          `relative flex-1 min-w-0 flex items-center justify-between gap-2 shell-subnav-row px-2.5 rounded-xl text-[12.5px] transition-colors duration-150 ${
                            isActive
                              ? 'text-white font-semibold'
                              : 'text-[#42506B] dark:text-slate-300 sidebar-nav-hover'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && (
                              <motion.span
                                layoutId={
                                  isMobile ? 'sidebar-pinned-pill-mobile' : 'sidebar-pinned-pill'
                                }
                                transition={SOFT_SPRING}
                                className="absolute inset-0 rounded-xl sidebar-nav-active pointer-events-none"
                              />
                            )}
                            <span className="relative z-10 truncate">{meta.label}</span>
                            {count > 0 && (
                              <span
                                className={`relative z-10 text-[10.5px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md shrink-0 ${
                                  isActive
                                    ? 'text-white bg-white/20'
                                    : 'text-[#2563EB] dark:text-blue-100 bg-[#EFF6FF] dark:bg-white/12'
                                }`}
                              >
                                {toPersianDigits(count)}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                      <button
                        type="button"
                        onClick={() => togglePinPath(meta.to)}
                        title="برداشتن سنجاق"
                        aria-label={`برداشتن سنجاق ${meta.label}`}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#94A3B8] dark:text-slate-400 opacity-70 lg:opacity-0 lg:group-hover/pin:opacity-100 focus-visible:opacity-100 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/20 transition-all shrink-0 cursor-pointer"
                      >
                        <PinOff className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Contextual Navigation Sections */}
          {navModel.sections.map((section, sectionIdx) => (
            <div key={section.id} className="space-y-1">
              {!isCollapsed && (
                <p className="px-3 pb-1 text-[10.5px] font-semibold tracking-wide text-[#94A3B8] dark:text-blue-200/55 truncate">
                  {section.label}
                </p>
              )}
              {isCollapsed && sectionIdx > 0 && (
                <div className="mx-2.5 my-2 border-t border-[#E6ECF8] dark:border-white/10" />
              )}

              {section.groups.map((group) => {
                const GroupIcon = getNavIcon(group.iconKey);
                const isGroupActive = activeGroupId === group.id;
                const isSingle = group.items.length === 1;
                const isExpanded = Boolean(openGroups[group.id]);
                const groupAlertCount = getGroupCounterSum(group);
                const isFlyoutOpen = flyout?.group.id === group.id;
                const iconToneClass =
                  SIDEBAR_GROUP_ICON_TONES[group.id] ??
                  'bg-blue-50/85 text-blue-600 dark:bg-blue-500/18 dark:text-blue-300';

                if (isSingle) {
                  const singleItem = group.items[0];
                  return (
                    <NavLink
                      key={group.id}
                      to={singleItem.to}
                      end={singleItem.end}
                      onClick={() => handleNavItemClick(singleItem, isMobile)}
                      title={isCollapsed ? group.label : undefined}
                      onMouseEnter={() => {
                        if (isCollapsed) setFlyout(null);
                      }}
                      className={({ isActive }) =>
                        `relative flex items-center gap-2.5 shell-nav-row rounded-2xl px-2.5 text-[13px] font-medium transition-colors duration-150 ${
                          isCollapsed ? 'justify-center px-0' : ''
                        } ${
                          isActive
                            ? 'text-white font-semibold'
                            : 'text-[#334155] dark:text-slate-200/90 sidebar-nav-hover'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId={
                                isMobile ? 'sidebar-active-pill-mobile' : 'sidebar-active-pill'
                              }
                              transition={SOFT_SPRING}
                              className="absolute inset-0 rounded-2xl sidebar-nav-active pointer-events-none"
                            />
                          )}
                          <span
                            className={`relative z-10 w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-150 ${
                              isActive ? 'bg-white/20 text-white' : iconToneClass
                            }`}
                          >
                            <GroupIcon className="w-[15px] h-[15px]" />
                          </span>
                          {!isCollapsed && (
                            <span className="relative z-10 truncate">{group.label}</span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                }

                return (
                  <div
                    key={group.id}
                    className="space-y-0.5"
                    onMouseEnter={(e) => {
                      if (isCollapsed) openGroupFlyout(group, e.currentTarget);
                    }}
                    onMouseLeave={() => {
                      if (isCollapsed) scheduleFlyoutClose();
                    }}
                  >
                    <button
                      type="button"
                      onClick={(e) => toggleGroup(group, e.currentTarget)}
                      aria-expanded={isCollapsed ? isFlyoutOpen : isExpanded}
                      aria-haspopup={isCollapsed ? 'menu' : undefined}
                      aria-label={group.label}
                      title={isCollapsed ? group.label : undefined}
                      className={`relative w-full flex items-center shell-nav-row rounded-2xl px-2.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                        isCollapsed ? 'justify-center px-0' : 'justify-between'
                      } ${
                        isGroupActive || isFlyoutOpen
                          ? 'text-[#0F172A] bg-[#EFF4FD] dark:text-white dark:bg-white/10'
                          : 'text-[#334155] dark:text-slate-200/90 sidebar-nav-hover'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${iconToneClass}`}
                        >
                          <GroupIcon className="w-[15px] h-[15px]" />
                        </span>
                        {!isCollapsed && <span className="truncate">{group.label}</span>}
                      </span>
                      {!isCollapsed ? (
                        <span className="flex items-center gap-1.5 shrink-0">
                          {groupAlertCount > 0 && !isExpanded && (
                            <span className="text-[10px] font-semibold tabular-nums text-[#2563EB] bg-[#EFF6FF] dark:text-blue-100 dark:bg-blue-500/35 px-1.5 py-0.5 rounded-md">
                              {toPersianDigits(groupAlertCount)}
                            </span>
                          )}
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-[#94A3B8] dark:text-slate-400 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 ${
                              isExpanded ? 'rotate-180 text-[#2563EB] dark:text-blue-200' : ''
                            }`}
                          />
                        </span>
                      ) : groupAlertCount > 0 ? (
                        <span
                          aria-hidden="true"
                          className="absolute top-1.5 left-2 w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400"
                        />
                      ) : null}
                    </button>

                    <AnimatePresence initial={false}>
                      {!isCollapsed && isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="mr-5 pr-3 pl-1 py-1 space-y-0.5 border-r border-[#DCE5F5] dark:border-white/12">
                            {group.items.map((item, itemIdx) => {
                              const count = liveCounters[item.to] ?? 0;
                              const isPinned = pinnedPaths.includes(item.to);
                              return (
                                <motion.div
                                  key={item.to}
                                  initial={{ opacity: 0, x: 6 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: 4 }}
                                  transition={{
                                    duration: 0.16,
                                    delay: Math.min(itemIdx * 0.015, 0.12),
                                    ease: [0.22, 1, 0.36, 1],
                                  }}
                                  className="group/item flex items-center gap-0.5"
                                >
                                  <NavLink
                                    to={item.to}
                                    end={item.end}
                                    onClick={() => handleNavItemClick(item, isMobile)}
                                    className={({ isActive }) =>
                                      `relative flex-1 min-w-0 flex items-center justify-between gap-2 shell-subnav-row px-2.5 rounded-xl text-[12.5px] transition-colors duration-150 ${
                                        isActive
                                          ? 'text-white font-semibold'
                                          : 'text-[#475569] dark:text-slate-300/90 sidebar-nav-hover'
                                      }`
                                    }
                                  >
                                    {({ isActive }) => (
                                      <>
                                        {isActive && (
                                          <motion.span
                                            layoutId={
                                              isMobile
                                                ? 'sidebar-active-pill-mobile'
                                                : 'sidebar-active-pill'
                                            }
                                            transition={SOFT_SPRING}
                                            className="absolute inset-0 rounded-xl sidebar-nav-active pointer-events-none"
                                          />
                                        )}
                                        <span className="relative z-10 truncate">{item.label}</span>
                                        {count > 0 && (
                                          <span
                                            className={`relative z-10 text-[10.5px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md shrink-0 ${
                                              isActive
                                                ? 'text-white bg-white/20'
                                                : 'text-[#2563EB] dark:text-white bg-[#EFF6FF] dark:bg-white/15'
                                            }`}
                                          >
                                            {toPersianDigits(count)}
                                          </span>
                                        )}
                                      </>
                                    )}
                                  </NavLink>
                                  <button
                                    type="button"
                                    onClick={() => togglePinPath(item.to)}
                                    title={isPinned ? 'برداشتن از پین‌شده‌ها' : 'سنجاق به پرکاربردها'}
                                    aria-label={
                                      isPinned
                                        ? `برداشتن سنجاق ${item.label}`
                                        : `سنجاق کردن ${item.label}`
                                    }
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all shrink-0 cursor-pointer ${
                                      isPinned
                                        ? 'text-amber-500 dark:text-amber-300 opacity-90 hover:opacity-100'
                                        : 'text-[#94A3B8] dark:text-slate-400 opacity-65 lg:opacity-0 lg:group-hover/item:opacity-100 focus-visible:opacity-100 hover:text-amber-500 dark:hover:text-amber-300 hover:bg-[#EFF4FD] dark:hover:bg-white/10'
                                    }`}
                                  >
                                    <Pin className="w-3.5 h-3.5" />
                                  </button>
                                </motion.div>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          ))}

          {/* Unified All Modules Launcher Trigger (Single Module Discovery System) */}
          {!isCollapsed && navModel.environment === 'workspace' && (
            <div className="pt-2 border-t border-[#E6ECF8] dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  if (isMobile) setMobileMenuOpen(false);
                  setLauncherOpen(true);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#F4F7FE] dark:bg-white/6 hover:bg-[#EBF2FF] dark:hover:bg-white/10 text-[#334155] dark:text-slate-200 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <LayoutGrid className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
                  <span className="text-[12px] font-medium truncate">
                    همه ماژول‌های این فضای کاری
                  </span>
                </span>
                <span className="text-[10.5px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-800 text-[#2563EB] dark:text-blue-300 shrink-0">
                  {toPersianDigits(navModel.activeModuleCount)}
                </span>
              </button>
            </div>
          )}
        </nav>
      </div>
    );
  };

  // Portal: Accessible Collapsed Mini-Sidebar Flyout
  const collapsedFlyoutPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {sidebarCollapsed && !mobileMenuOpen && flyout && (
              <motion.div
                ref={flyoutMenuRef}
                key={flyout.group.id}
                dir="rtl"
                initial={{ opacity: 0, x: 10, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 8, scale: 0.97 }}
                transition={{ duration: 0.17, ease: SILK_EASE }}
                onMouseEnter={cancelFlyoutClose}
                onMouseLeave={scheduleFlyoutClose}
                style={{
                  position: 'fixed',
                  top: flyout.top,
                  right: flyout.right,
                  zIndex: 80,
                }}
                role="menu"
                aria-label={`زیرمنوهای ${flyout.group.label}`}
                className="w-64 bg-white/96 dark:bg-[#131F3B]/96 backdrop-blur-xl border border-white/95 dark:border-slate-700/80 rounded-[20px] shadow-[0_18px_40px_-14px_rgba(30,58,138,0.18)] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.68)] overflow-hidden"
              >
                <div className="px-3.5 py-2.5 bg-[#F4F7FE]/90 dark:bg-[#0E172C]/90 border-b border-[#DCE4F5] dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {React.createElement(getNavIcon(flyout.group.iconKey), {
                      className: 'w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0',
                    })}
                    <span className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                      {flyout.group.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      flyoutPinnedRef.current = false;
                      setFlyout(null);
                      window.setTimeout(() => flyoutTriggerElRef.current?.focus(), 0);
                    }}
                    aria-label="بستن زیرمنو"
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="p-1.5 space-y-0.5 max-h-[380px] overflow-y-auto sidebar-scroll">
                  {flyout.group.items.map((item) => {
                    const count = liveCounters[item.to] ?? 0;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        role="menuitem"
                        onClick={() => {
                          handleNavItemClick(item, false);
                          flyoutPinnedRef.current = false;
                          setFlyout(null);
                        }}
                        className={({ isActive }) =>
                          `flex items-center justify-between gap-2 h-8.5 px-2.5 rounded-xl text-[12.5px] transition-colors duration-150 ${
                            isActive
                              ? 'app-active-nav'
                              : 'text-[#42506B] dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-[#EFF4FD] dark:hover:bg-slate-800/70'
                          }`
                        }
                      >
                        <span className="truncate">{item.label}</span>
                        {count > 0 && (
                          <span className="text-[10.5px] font-semibold tabular-nums text-[#2563EB] dark:text-blue-200 bg-[#EFF6FF] dark:bg-blue-500/25 px-1.5 py-0.5 rounded-md shrink-0">
                            {toPersianDigits(count)}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  // Portal: Contextual Quick-Action Dropdown Menu
  const quickActionPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {quickActionOpen && quickActionPos && (
              <motion.div
                ref={quickActionMenuRef}
                dir="rtl"
                {...POPOVER_TRANSITION}
                style={{
                  position: 'fixed',
                  top: quickActionPos.top,
                  right: quickActionPos.right,
                  zIndex: 90,
                }}
                role="menu"
                aria-label={effectivePrimaryCta.menuTitle}
                className="w-76 max-w-[calc(100vw-24px)] bg-white/95 dark:bg-[#131F3B]/95 backdrop-blur-xl border border-white/90 dark:border-slate-700/80 rounded-[20px] shadow-[0_22px_48px_-12px_rgba(30,58,138,0.24)] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.68)] overflow-hidden"
              >
                <div className="px-3.5 py-2.5 bg-[#F4F7FE]/90 dark:bg-[#0E172C]/90 border-b border-[#DCE4F5] dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                    {effectivePrimaryCta.menuTitle}
                  </span>
                  <span className="text-[11px] text-[#64748B] dark:text-slate-400 shrink-0">
                    {effectivePrimaryCta.menuSubtitle}
                  </span>
                </div>
                <div className="p-1.5 space-y-0.5">
                  {effectiveQuickActions.map((qa) => {
                    const Icon = getNavIcon(qa.iconKey);
                    return (
                      <button
                        key={qa.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setQuickActionOpen(false);
                          navigateWithEnvironment({
                            to: qa.to,
                            targetShell: qa.targetShell,
                            targetOrganizationId: qa.targetOrganizationId,
                            targetWorkspaceId: qa.targetWorkspaceId,
                          });
                        }}
                        className="w-full text-right px-2.5 py-2 rounded-xl hover:bg-[#EFF4FD] dark:hover:bg-slate-800/70 transition-colors flex items-start gap-2.5 cursor-pointer group"
                      >
                        <span className="w-7.5 h-7.5 rounded-xl bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-300 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-[#DBEAFE] dark:group-hover:bg-blue-500/35 transition-colors">
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[12.5px] font-medium text-[#0F172A] dark:text-slate-100 truncate">
                            {qa.label}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                            {qa.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex bg-transparent text-[#0F172A] dark:text-slate-100 transition-colors duration-200">
        {/* Level 2: Compact Right-Side Module Navigation Rail (Workspace Environment Only, md+) */}
        {moduleRailModel && (
          <ModuleRail
            model={moduleRailModel}
            launcherOpen={launcherOpen}
            onOpenLauncher={() => setLauncherOpen(true)}
            launcherTriggerRef={launcherTriggerRef}
            pendingInboxCount={categorizedNotifications.inbox.length}
            isInboxActive={location.pathname === '/inbox'}
          />
        )}

        {/* Level 3: Desktop Contextual Sidebar (Active Module Local Shell OR Existing Workspace/Org/Platform Sidebar) */}
        <aside
          aria-label={
            activeModuleShell
              ? `ناوبری ماژول ${activeModuleShell.titleFa}`
              : 'نوار ناوبری اصلی'
          }
          className={`no-print hidden lg:block shrink-0 sticky top-3 h-[calc(100vh-24px)] ${
            moduleRailModel ? 'mr-2.5' : 'mr-3'
          } my-3 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sidebarCollapsed
              ? activeModuleShell
                ? 'w-[74px]'
                : 'w-[80px]'
              : activeModuleShell
                ? 'w-[252px]'
                : 'w-[272px]'
          }`}
        >
          {activeModuleShell ? (
            <ModuleLocalSidebar
              shell={activeModuleShell}
              activeWorkspace={activeWorkspace}
              isCollapsed={sidebarCollapsed}
              isMobile={false}
              activeGroupId={activeModuleGroupId}
              openGroups={moduleOpenGroups}
              flyoutGroupId={flyout?.group.id ?? null}
              quickActionOpen={quickActionOpen}
              quickActionTriggerRef={quickActionTriggerRef}
              onToggleGroup={toggleModuleGroup}
              onOpenGroupFlyout={openGroupFlyout}
              onScheduleFlyoutClose={scheduleFlyoutClose}
              onClearFlyout={() => setFlyout(null)}
              onOpenQuickActionMenu={openQuickActionMenu}
              onPrimaryCtaClick={() => {
                if (activeModuleShell.primaryCta.targetShell) {
                  switchEnvironment({
                    targetShell: activeModuleShell.primaryCta.targetShell,
                    targetOrganizationId: activeModuleShell.primaryCta.targetOrganizationId,
                    targetWorkspaceId: activeModuleShell.primaryCta.targetWorkspaceId,
                  });
                }
                setQuickActionOpen(false);
              }}
              onNavItemClick={(item) => handleNavItemClick(item, false)}
            />
          ) : (
            renderSidebarContent(false)
          )}
        </aside>

        {/* Unified Mobile / Tablet RTL Drawer (Supports Level 3 Module Nav & Level 2 Workspace Switcher) */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              role="dialog"
              aria-modal="true"
              aria-label={
                activeModuleShell && mobileDrawerLevel === 'module'
                  ? `منوی ناوبری ${activeModuleShell.titleFa}`
                  : 'منوی ناوبری اصلی'
              }
              className="fixed inset-0 z-50 lg:hidden flex bg-[#0F172A]/45 dark:bg-black/65 backdrop-blur-xs"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                  setMobileMenuOpen(false);
                  window.setTimeout(() => mobileMenuTriggerRef.current?.focus(), 0);
                }
              }}
            >
              <motion.aside
                initial={{ x: 280 }}
                animate={{ x: 0 }}
                exit={{ x: 280 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="w-[292px] max-w-[86vw] h-full shadow-2xl"
              >
                {activeModuleShell && mobileDrawerLevel === 'module' ? (
                  <ModuleLocalSidebar
                    shell={activeModuleShell}
                    activeWorkspace={activeWorkspace}
                    isCollapsed={false}
                    isMobile={true}
                    activeGroupId={activeModuleGroupId}
                    openGroups={moduleOpenGroups}
                    flyoutGroupId={null}
                    quickActionOpen={quickActionOpen}
                    onToggleGroup={toggleModuleGroup}
                    onOpenGroupFlyout={openGroupFlyout}
                    onScheduleFlyoutClose={scheduleFlyoutClose}
                    onClearFlyout={() => setFlyout(null)}
                    onOpenQuickActionMenu={openQuickActionMenu}
                    onPrimaryCtaClick={() => {
                      if (activeModuleShell.primaryCta.targetShell) {
                        switchEnvironment({
                          targetShell: activeModuleShell.primaryCta.targetShell,
                          targetOrganizationId: activeModuleShell.primaryCta.targetOrganizationId,
                          targetWorkspaceId: activeModuleShell.primaryCta.targetWorkspaceId,
                        });
                      }
                      setQuickActionOpen(false);
                      setMobileMenuOpen(false);
                    }}
                    onNavItemClick={(item) => handleNavItemClick(item, true)}
                    onMobileClose={() => {
                      setMobileMenuOpen(false);
                      window.setTimeout(() => mobileMenuTriggerRef.current?.focus(), 0);
                    }}
                    onMobileSwitchToModules={() => setMobileDrawerLevel('workspace')}
                  />
                ) : (
                  renderSidebarContent(true)
                )}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Floating Frosted Glass Capsule Header */}
          <header className="no-print floating-glass-header sticky top-2 sm:top-3 z-30 mx-2.5 sm:mx-4 lg:mx-5 mt-2 sm:mt-3 rounded-[18px] sm:rounded-[22px]">
            <div className="h-[54px] sm:h-[60px] px-2.5 sm:px-4 lg:px-5 flex items-center justify-between gap-2 sm:gap-3 lg:gap-4">
              {/* Right Zone (RTL Start): Mobile Drawer + Desktop Sidebar Toggle + Contextual Breadcrumbs */}
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                <button
                  ref={mobileMenuTriggerRef}
                  type="button"
                  onClick={() => {
                    setMobileDrawerLevel(activeModuleShell ? 'module' : 'workspace');
                    setMobileMenuOpen(true);
                  }}
                  aria-label={
                    activeModuleShell
                      ? `باز کردن منوی ${activeModuleShell.titleFa}`
                      : 'باز کردن منوی ناوبری'
                  }
                  aria-expanded={mobileMenuOpen}
                  className="lg:hidden min-w-[38px] h-9 px-2.5 rounded-xl bg-[#EFF4FD]/75 dark:bg-white/8 hover:bg-[#E4EDFC] dark:hover:bg-white/14 active:scale-95 flex items-center justify-center gap-1.5 text-[#42506B] dark:text-slate-200 transition-all cursor-pointer shrink-0"
                >
                  <Menu className="w-[18px] h-[18px]" />
                  {activeModuleShell && (
                    <span className="hidden sm:inline text-[12px] font-semibold text-[#2563EB] dark:text-blue-300 whitespace-nowrap">
                      منوی {activeModuleShell.shortLabelFa}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                  aria-label={sidebarCollapsed ? 'باز کردن نوار کناری' : 'جمع کردن نوار کناری'}
                  title={sidebarCollapsed ? 'باز کردن نوار کناری' : 'جمع کردن نوار کناری'}
                  className="hidden lg:flex w-9 h-9 rounded-xl bg-transparent hover:bg-[#EFF4FD] dark:hover:bg-white/10 active:scale-95 items-center justify-center text-[#42506B] dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-blue-400 transition-all cursor-pointer shrink-0"
                >
                  {sidebarCollapsed ? (
                    <PanelRightOpen className="w-[18px] h-[18px]" />
                  ) : (
                    <PanelRightClose className="w-[18px] h-[18px]" />
                  )}
                </button>

                <nav
                  aria-label="مسیر صفحه"
                  className={`${
                    activeModuleShell ? 'hidden lg:flex' : 'flex'
                  } items-center gap-1.5 text-[12.5px] sm:text-[13px] min-w-0`}
                >
                  {breadcrumbs.map((seg, idx) => {
                    const isLast = idx === breadcrumbs.length - 1;
                    return (
                      <React.Fragment key={`${seg.label}-${idx}`}>
                        {idx > 0 && (
                          <ChevronLeft
                            className="hidden lg:inline w-3.5 h-3.5 text-[#94A3B8] dark:text-slate-600 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        {seg.to && !isLast ? (
                          <Link
                            to={seg.to}
                            className="hidden lg:inline text-[#64748B] dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors whitespace-nowrap truncate max-w-[190px]"
                          >
                            {seg.label}
                          </Link>
                        ) : (
                          <span
                            className={`whitespace-nowrap truncate ${
                              isLast
                                ? 'font-semibold text-[#0F172A] dark:text-slate-100 max-w-[240px]'
                                : 'hidden lg:inline text-[#64748B] dark:text-slate-400 max-w-[180px]'
                            }`}
                          >
                            {seg.label}
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </nav>
              </div>

              {/* Center Zone: Contextual Global Search Trigger */}
              <div className="hidden md:flex justify-center w-[230px] lg:w-[250px] xl:w-[290px] shrink-0">
                <button
                  ref={desktopSearchTriggerRef}
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="جستجوی سریع در محیط فعال، فضاها و سازمان‌ها"
                  className="w-full h-9.5 px-3 rounded-2xl bg-[#EFF4FD]/85 dark:bg-white/8 hover:bg-[#E4EDFC] dark:hover:bg-white/14 text-[#475569] dark:text-slate-300 flex items-center justify-between gap-2 text-[12.5px] transition-all duration-150 cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Search className="w-4 h-4 shrink-0 text-[#2563EB] dark:text-blue-400" />
                    <span className="truncate text-[#64748B] dark:text-slate-400">
                      {activeModuleShell
                        ? `جستجو در ${activeModuleShell.titleFa}...`
                        : `جستجو در ${navModel.environmentLabelFa}...`}
                    </span>
                  </span>
                  <kbd className="hidden xl:inline text-[11px] font-mono text-[#64748B] dark:text-slate-300 bg-white/80 dark:bg-white/10 rounded-lg px-1.5 py-0.5 shrink-0">
                    Ctrl K
                  </kbd>
                </button>
              </div>

              {/* Left Zone (RTL End): Mobile Search + Theme Toggle + Notifications + Clean User Menu */}
              <div className="flex items-center justify-end gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="جستجوی سریع"
                  className="md:hidden w-9 h-9 rounded-xl bg-transparent hover:bg-[#EFF4FD] dark:hover:bg-white/10 text-[#42506B] dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Search className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
                  title={theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}
                  className="h-9 w-9 rounded-xl bg-transparent hover:bg-[#EFF4FD] dark:hover:bg-white/10 text-[#42506B] dark:text-amber-300 flex items-center justify-center transition-colors cursor-pointer"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4" />
                  ) : (
                    <Moon className="w-4 h-4 text-[#2563EB]" />
                  )}
                </button>

                {/* Notification Center */}
                <div ref={notifRef} className="relative">
                  <button
                    type="button"
                    onClick={openNotificationPopover}
                    aria-label="اعلان‌ها، دعوت‌ها و هشدارهای سهمیه"
                    aria-expanded={notifOpen}
                    className="relative h-9 w-9 rounded-xl bg-transparent hover:bg-[#EFF4FD] dark:hover:bg-white/10 text-[#42506B] dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Bell className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
                    {categorizedNotifications.totalCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#E11D48] ring-2 ring-white dark:ring-[#111B31]"
                      />
                    )}
                  </button>

                  <AnimatePresence>
                    {notifOpen && (
                      <motion.div
                        {...POPOVER_TRANSITION}
                        className="fixed inset-x-3 top-[68px] sm:absolute sm:inset-x-auto sm:top-auto sm:left-0 sm:mt-2 sm:w-[400px] bg-white dark:bg-[#151F33] border border-[#DCE2EE] dark:border-slate-700/80 rounded-2xl shadow-[0_22px_48px_-12px_rgba(23,31,46,0.2)] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.65)] overflow-hidden z-40"
                      >
                        <div className="px-4 py-3 border-b border-[#E6EAF3] dark:border-slate-800 bg-[#F8FAFD] dark:bg-[#111A2B] flex items-center justify-between">
                          <div>
                            <span className="text-[13.5px] font-semibold text-[#171F2E] dark:text-slate-100">
                              اعلان‌ها و هشدارهای حساب
                            </span>
                            <p className="text-[11.5px] text-[#6F7A90] dark:text-slate-400 mt-0.5">
                              دعوت‌نامه‌ها، وضعیت سهمیه و پیام‌های سیستمی
                            </p>
                          </div>
                          <span className="text-[11.5px] font-semibold text-[#2563EB] dark:text-blue-400 tabular-nums">
                            {toPersianDigits(categorizedNotifications.totalCount)} مورد
                          </span>
                        </div>

                        <div
                          role="tablist"
                          aria-label="دسته‌بندی اعلان‌ها"
                          className="grid grid-cols-3 gap-1 p-1.5 bg-[#EFF3FA] dark:bg-[#0E1627] border-b border-[#E3E7F0] dark:border-slate-800"
                        >
                          {(
                            [
                              {
                                id: 'inbox' as const,
                                label: 'اقدامات',
                                count: categorizedNotifications.inbox.length,
                              },
                              {
                                id: 'quotas' as const,
                                label: 'سهمیه‌ها',
                                count: categorizedNotifications.quotas.length,
                              },
                              {
                                id: 'messages' as const,
                                label: 'پیام‌ها',
                                count: categorizedNotifications.messages.length,
                              },
                            ] as const
                          ).map((tab) => {
                            const active = notifTab === tab.id;
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setNotifTab(tab.id)}
                                className={`h-8 px-2 rounded-xl text-[12px] font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                  active
                                    ? 'bg-white dark:bg-[#1B2740] text-[#24365E] dark:text-slate-100 shadow-[0_1px_4px_rgba(23,31,46,0.08)]'
                                    : 'text-[#5B657A] dark:text-slate-400 hover:text-[#171F2E] dark:hover:text-slate-200'
                                }`}
                              >
                                <span>{tab.label}</span>
                                <span
                                  className={`text-[10.5px] tabular-nums px-1.5 rounded-md ${
                                    active
                                      ? 'bg-[#EFF6FF] dark:bg-blue-500/25 text-[#2563EB] dark:text-blue-200'
                                      : 'bg-[#E1E6F2]/80 dark:bg-slate-800 text-[#6F7A90] dark:text-slate-400'
                                  }`}
                                >
                                  {toPersianDigits(tab.count)}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="divide-y divide-[#EDF0F6] dark:divide-slate-800/80 max-h-80 overflow-y-auto">
                          {notifTab === 'inbox' &&
                            (categorizedNotifications.inbox.length === 0 ? (
                              <p className="px-4 py-8 text-center text-[13px] text-[#6F7A90] dark:text-slate-400">
                                اقدام باز یا دعوت‌نامه معلقی وجود ندارد.
                              </p>
                            ) : (
                              categorizedNotifications.inbox.map((item) => (
                                <div key={item.id} className="px-4 py-3 hover:bg-[#F8FAFD] dark:hover:bg-slate-800/40 space-y-2">
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-[12.5px] font-semibold text-[#171F2E] dark:text-slate-100">
                                      {item.title}
                                    </p>
                                    <span className="text-[11px] text-[#64748B] dark:text-slate-400 shrink-0 tabular-nums">
                                      {item.createdAtJalali}
                                    </span>
                                  </div>
                                  <p className="text-[11.5px] text-[#6F7A90] dark:text-slate-400 leading-relaxed">
                                    {item.summary}
                                  </p>
                                  <div className="flex justify-end">
                                    <Button
                                      variant="subtle"
                                      size="sm"
                                      onClick={() => {
                                        setNotifOpen(false);
                                        navigate(item.targetRoute);
                                      }}
                                    >
                                      مشاهده و پیگیری
                                    </Button>
                                  </div>
                                </div>
                              ))
                            ))}

                          {notifTab === 'quotas' &&
                            (categorizedNotifications.quotas.length === 0 ? (
                              <p className="px-4 py-8 text-center text-[13px] text-[#6F7A90] dark:text-slate-400">
                                تمام فضاهای کاری در محدوده مجاز اشتراک قرار دارند.
                              </p>
                            ) : (
                              categorizedNotifications.quotas.map((ws) => (
                                <div key={ws.id} className="px-4 py-3 hover:bg-[#F8FAFD] dark:hover:bg-slate-800/40 flex items-center justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="text-[12.5px] font-semibold text-[#171F2E] dark:text-slate-100 flex items-center gap-1.5">
                                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                      <span className="truncate">{ws.name}</span>
                                    </p>
                                    <p className="text-[11.5px] text-[#6F7A90] dark:text-slate-400 mt-0.5">
                                      مالک: {ws.ownerName} · عبور از سهمیه (داده‌ها محفوظ)
                                    </p>
                                  </div>
                                  <Button
                                    variant="subtle"
                                    size="sm"
                                    onClick={() => {
                                      setNotifOpen(false);
                                      if (ws.ownerType === 'organization') {
                                        switchEnvironment({
                                          targetShell: 'organization',
                                          targetOrganizationId: ws.ownerId,
                                        });
                                        navigate(`/organizations/${ws.ownerId}/billing/plans`);
                                      } else {
                                        switchEnvironment({
                                          targetShell: 'workspace',
                                          targetWorkspaceId: ws.id,
                                        });
                                        navigate('/billing/plans');
                                      }
                                    }}
                                  >
                                    ارتقای طرح
                                  </Button>
                                </div>
                              ))
                            ))}

                          {notifTab === 'messages' &&
                            (categorizedNotifications.messages.length === 0 ? (
                              <p className="px-4 py-8 text-center text-[13px] text-[#6F7A90] dark:text-slate-400">
                                پیام خوانده‌نشده‌ای وجود ندارد.
                              </p>
                            ) : (
                              categorizedNotifications.messages.map((msg) => (
                                <div key={msg.id} className="px-4 py-3 hover:bg-[#F8FAFD] dark:hover:bg-slate-800/40 space-y-1">
                                  <p className="text-[12.5px] font-semibold text-[#171F2E] dark:text-slate-100">
                                    {msg.title}
                                  </p>
                                  <p className="text-[11.5px] text-[#6F7A90] dark:text-slate-400 leading-relaxed">
                                    {msg.body}
                                  </p>
                                </div>
                              ))
                            ))}
                        </div>

                        <div className="px-4 py-2.5 bg-[#F8FAFD] dark:bg-[#111A2B] border-t border-[#E6EAF3] dark:border-slate-800 flex items-center justify-between gap-2 text-[12px]">
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              navigate('/inbox');
                            }}
                            className="text-[#2563EB] dark:text-blue-400 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>صندوق اقدامات</span>
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              navigate('/messages');
                            }}
                            className="text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 hover:underline cursor-pointer"
                          >
                            پیام‌های سیستمی
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* User Account & Display Density Menu */}
                <div ref={userMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen((v) => !v);
                      setNotifOpen(false);
                      setQuickActionOpen(false);
                    }}
                    aria-label="منوی حساب کاربری"
                    aria-expanded={userMenuOpen}
                    className={`h-10 px-2 rounded-2xl flex items-center gap-2.5 transition-colors cursor-pointer ${
                      userMenuOpen
                        ? 'bg-[#EBF2FF] dark:bg-white/12'
                        : 'bg-transparent hover:bg-[#EFF4FD] dark:hover:bg-white/10'
                    }`}
                  >
                    <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#6366F1] text-white text-[12px] font-bold flex items-center justify-center shrink-0">
                      {user.avatarInitials}
                    </span>
                    <div className="hidden sm:block text-right leading-tight">
                      <span className="block text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100 whitespace-nowrap">
                        {user.fullName}
                      </span>
                      <span className="block text-[10.5px] text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                        {contextualRoleTitle}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#64748B] dark:text-slate-400 transition-transform duration-150 ${
                        userMenuOpen ? 'rotate-180 text-[#2563EB] dark:text-blue-400' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence>
                    {userMenuOpen && (
                      <motion.div
                        {...POPOVER_TRANSITION}
                        className="fixed inset-x-3 top-[68px] sm:absolute sm:inset-x-auto sm:top-auto sm:left-0 sm:mt-2.5 sm:w-[280px] bg-white/97 dark:bg-[#131F3B]/97 backdrop-blur-xl border border-[#DCE5F5] dark:border-slate-700/80 rounded-[22px] shadow-[0_20px_48px_-14px_rgba(30,58,138,0.22)] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.72)] overflow-hidden z-40"
                      >
                        <div className="px-4 py-3.5 bg-gradient-to-l from-[#EFF6FF]/90 via-[#F8FAFF] to-white dark:from-blue-500/12 dark:via-indigo-500/8 dark:to-transparent border-b border-[#E6ECF8] dark:border-slate-800">
                          <div className="flex items-center gap-3">
                            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#6366F1] text-white text-[14px] font-bold flex items-center justify-center shrink-0">
                              {user.avatarInitials}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[13.5px] font-bold text-[#0F172A] dark:text-white truncate">
                                {user.fullName}
                              </p>
                              <p className="text-[11.5px] text-[#475569] dark:text-slate-300 truncate mt-0.5">
                                {contextualRoleTitle}
                              </p>
                              <p
                                dir="ltr"
                                className="text-[11px] font-mono text-[#64748B] dark:text-slate-400 text-right truncate mt-0.5"
                              >
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Visual Display Density Preference (Never Restricts Permissions or Features) */}
                        <div className="px-3 py-2.5 border-b border-[#EDF1F8] dark:border-slate-800 space-y-1.5">
                          <span className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                            تراکم نمایش رابط کاربری
                          </span>
                          <div
                            role="radiogroup"
                            aria-label="انتخاب تراکم نمایش"
                            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F4F7FE] dark:bg-[#0E172C]"
                          >
                            {DENSITY_OPTIONS.map((opt) => {
                              const active = density === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  role="radio"
                                  aria-checked={active}
                                  onClick={() => setDensity(opt.id)}
                                  className={`h-7 rounded-lg text-[11.5px] font-medium transition-all cursor-pointer ${
                                    active
                                      ? 'bg-white dark:bg-[#1B2A4A] text-[#2563EB] dark:text-blue-300 shadow-[0_1px_3px_rgba(15,23,42,0.08)] font-semibold'
                                      : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="p-2 space-y-1">
                          <button
                            type="button"
                            onClick={() => {
                              setUserMenuOpen(false);
                              navigate('/account/settings');
                            }}
                            className="w-full text-right px-3 py-2 rounded-xl text-[12.5px] font-medium text-[#334155] dark:text-slate-200 hover:bg-[#EFF4FD] dark:hover:bg-white/8 hover:text-[#1D4ED8] dark:hover:text-blue-300 transition-colors flex items-center gap-2.5 cursor-pointer"
                          >
                            <User className="w-4 h-4 text-[#64748B] dark:text-slate-400 shrink-0" />
                            <span className="flex-1 truncate">پروفایل و امنیت حساب</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setUserMenuOpen(false);
                              navigate('/support');
                            }}
                            className="w-full text-right px-3 py-2 rounded-xl text-[12.5px] font-medium text-[#334155] dark:text-slate-200 hover:bg-[#EFF4FD] dark:hover:bg-white/8 hover:text-[#1D4ED8] dark:hover:text-blue-300 transition-colors flex items-center gap-2.5 cursor-pointer"
                          >
                            <HelpCircle className="w-4 h-4 text-[#64748B] dark:text-slate-400 shrink-0" />
                            <span className="flex-1 truncate">راهنما و پشتیبانی</span>
                          </button>

                          <div className="my-1 border-t border-[#EDF1F8] dark:border-slate-800" />

                          <button
                            type="button"
                            onClick={() => {
                              setUserMenuOpen(false);
                              pushTadbirToast({
                                tone: 'info',
                                title: 'خروج از حساب کاربری',
                                description: `نشست فعلی ${user.fullName} با موفقیت بسته شد.`,
                              });
                            }}
                            className="w-full text-right px-3 py-2 rounded-xl text-[12.5px] font-semibold text-[#E11D48] dark:text-rose-300 hover:bg-[#FFF1F2] dark:hover:bg-rose-500/18 transition-colors flex items-center gap-2.5 cursor-pointer"
                          >
                            <LogOut className="w-4 h-4 shrink-0" />
                            <span className="flex-1 truncate">خروج از حساب کاربری</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </header>

          {/* Animated Route Viewport aligned with Floating Glass Header */}
          <main
            className="flex-1 w-full max-w-[1440px] mx-auto px-2.5 sm:px-5 lg:px-6 pb-20 sm:pb-8"
            style={{ paddingTop: 'var(--shell-main-py)' }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={location.pathname} {...PAGE_TRANSITION}>
                {children}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Floating Portals */}
        {collapsedFlyoutPortal}
        {quickActionPortal}

        {/* Contextual Keyboard-Accessible Global Search Modal */}
        <GlobalSearchModal
          open={searchOpen}
          onClose={() => {
            setSearchOpen(false);
            window.setTimeout(() => desktopSearchTriggerRef.current?.focus(), 0);
          }}
          model={navModel}
          user={user}
          workspaces={workspaces}
          organizations={organizations}
          activeWorkspace={activeWorkspace}
          onSelectItem={handleSelectSearchItem}
        />

        {/* Level 2: Unified All Modules Launcher Modal (Workspace Environment Only) */}
        {navModel.environment === 'workspace' && (
          <ModuleLauncherModal
            open={launcherOpen}
            onClose={() => {
              setLauncherOpen(false);
              window.setTimeout(() => {
                if (launcherTriggerRef.current && launcherTriggerRef.current.offsetParent !== null) {
                  launcherTriggerRef.current.focus();
                } else {
                  mobileMenuTriggerRef.current?.focus();
                }
              }, 0);
            }}
            pathname={location.pathname}
            activeWorkspace={activeWorkspace}
            organizations={organizations}
            registeredModules={registeredModules}
            pinnedModuleKeys={pinnedModuleKeys}
            lastVisitedMap={lastVisitedModuleRoutes}
            onSelectModule={handleSelectLauncherModule}
            onTogglePin={handleTogglePinModule}
            onOpenManageConsole={() => navigate(`/workspaces/${activeWorkspace.id}`)}
            onNavigateAction={handleLauncherSecondaryAction}
          />
        )}

        <TopProgressBar active={routeLoading} />
        <FloatingBugReporter themeMode={theme} />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
        <OceanToastViewport toasts={tadbirToasts} onDismiss={dismissTadbirToast} />
      </div>
    </MotionConfig>
  );
}
