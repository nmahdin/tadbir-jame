import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, MotionConfig } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  ChevronDown,
  ChevronLeft,
  Compass,
  CreditCard,
  HelpCircle,
  Inbox,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import {
  buildContextualNavigation,
  resolveContextualBreadcrumbs,
  type ContextualSearchItem,
} from '../../core/navigation/navigationRegistry';
import {
  buildModuleLauncherModel,
  buildModuleRailModel,
  MODULE_CAPABILITY_CATEGORIES,
  MODULE_LAST_ROUTE_STORAGE_KEY,
  PINNED_MODULES_STORAGE_KEY,
  recordValidModuleRoute,
  resolveActiveModuleShell,
  resolveModularBreadcrumbs,
  togglePinnedModuleKey,
  type ModuleCapabilityCategoryId,
} from '../../core/navigation/moduleShellRegistry';
import { filterModuleShellByProfile } from '../../core/navigation/moduleTierFilter';
import { renderNavIcon } from './navIcons';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import { GlobalSearchModal } from './GlobalSearchModal';
import { ModuleRail } from './ModuleRail';
import { ModuleLauncherModal } from './ModuleLauncherModal';
import { ModuleLocalSidebar } from './ModuleLocalSidebar';
import { OceanHubLogo } from './OceanHubLogo';
import { FloatingBugReporter } from './FloatingBugReporter';
import { useAdminStore } from '../../services/store';
import { useTadbir } from '../../core/context/TadbirContext';
import { toPersianDigits } from '../../core/logic/platformRules';
import {
  DOMAIN_ACCENTS,
  getDomainAccentByCategory,
  getDomainAccentForModule,
} from '../../core/theme/domainAccents';
import { ToastStack } from '../ui/StateViews';
import { OceanToastViewport } from '../../shared/ocean-ui/OceanOverlays';
import {
  OCEAN_ACCORDION_MOTION,
  OCEAN_DIALOG_BACKDROP_MOTION,
  OCEAN_DRAWER_RTL_START_MOTION,
  OCEAN_POPOVER_MOTION,
  ROUTE_STAGE_MOTION,
  SPRING_NAV_INDICATOR,
} from '../ui/motionPresets';
import { useDialogFocus } from '../ui/useDialogFocus';

type NotifTabId = 'inbox' | 'quotas' | 'messages';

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
    workspaceModuleProfiles,
    actionInbox,
    systemMessages,
    density,
    theme,
    toggleTheme,
    sidebarCollapsed,
    setSidebarCollapsed,
    switchEnvironment,
    isBusy,
    isSwitchingWorkspace,
    toasts: tadbirToasts,
    dismissToast: dismissTadbirToast,
    pushToast: pushTadbirToast,
  } = useTadbir();

  // Brief route-transition progress indicator for snappy live feedback
  const [routeLoading, setRouteLoading] = useState(false);
  useEffect(() => {
    setRouteLoading(true);
    const t = window.setTimeout(() => setRouteLoading(false), 260);
    return () => window.clearTimeout(t);
  }, [location.pathname]);

  const showTopProgress = routeLoading || isBusy;

  // Contextual navigation model (workspace / organization / platform)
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

  // Persisted pinned rail modules & last visited routes per module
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

  // Active focused module shell (unified across ALL 30 modules, governed by workspace capability tier)
  const activeModuleShell = useMemo(() => {
    if (navModel.environment !== 'workspace') return null;
    const rawShell = resolveActiveModuleShell({
      pathname: location.pathname,
      activeWorkspace,
      registeredModules,
    });
    if (!rawShell) return null;
    const profile = workspaceModuleProfiles[activeWorkspace.id]?.[rawShell.moduleKey] ?? null;
    return filterModuleShellByProfile(rawShell, profile);
  }, [
    navModel.environment,
    location.pathname,
    activeWorkspace,
    registeredModules,
    workspaceModuleProfiles,
  ]);

  // Left/Right Rail model
  const moduleRailModel = useMemo(
    () =>
      buildModuleRailModel({
        pathname: location.pathname,
        activeWorkspace,
        registeredModules,
        pinnedModuleKeys,
        lastVisitedMap: lastVisitedModuleRoutes,
      }),
    [location.pathname, activeWorkspace, registeredModules, pinnedModuleKeys, lastVisitedModuleRoutes]
  );

  // Domain-grouped active modules for the Overview Sidebar (Home / Hub / Account / Inbox)
  const overviewLauncherModel = useMemo(
    () =>
      buildModuleLauncherModel({
        pathname: location.pathname,
        query: '',
        activeWorkspace,
        organizations,
        registeredModules,
        pinnedModuleKeys,
        lastVisitedMap: lastVisitedModuleRoutes,
        filterMode: 'available',
      }),
    [
      location.pathname,
      activeWorkspace,
      organizations,
      registeredModules,
      pinnedModuleKeys,
      lastVisitedModuleRoutes,
    ]
  );

  // Breadcrumbs (modular when inside a module, contextual otherwise)
  const breadcrumbs = useMemo(() => {
    const fallbackBreadcrumbs = resolveContextualBreadcrumbs({
      pathname: location.pathname,
      workspaces,
      activeWorkspace,
      activeOrganization: navModel.activeOrganization,
      registeredModules,
    });
    if (navModel.environment === 'workspace') {
      return resolveModularBreadcrumbs({
        pathname: location.pathname,
        activeWorkspace,
        activeModuleShell,
        fallbackBreadcrumbs,
        registeredModules,
      });
    }
    return fallbackBreadcrumbs;
  }, [
    location.pathname,
    workspaces,
    activeWorkspace,
    navModel.activeOrganization,
    navModel.environment,
    activeModuleShell,
    registeredModules,
  ]);

  // UI Popovers & Modals
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Lock background page scroll while mobile drawer is open so touch scrolling stays strictly inside the sidebar
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<NotifTabId>('inbox');
  const [notifPos, setNotifPos] = useState<{ top: number; left: number } | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [userMenuPos, setUserMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [openDomains, setOpenDomains] = useState<Record<ModuleCapabilityCategoryId, boolean>>({
    commerce: true,
    operations_finance: true,
    customers_growth: false,
    planning: false,
    knowledge_content: false,
  });

  // Compact Org/Platform collapsed mini-rail hover flyout state
  const [hoveredEnvGroup, setHoveredEnvGroup] = useState<{
    groupId: string;
    anchorTop: number;
    top: number;
    right: number;
    maxHeight: number;
  } | null>(null);
  const envFlyoutOpenTimerRef = useRef<number | null>(null);
  const envFlyoutTimerRef = useRef<number | null>(null);
  const envFlyoutRef = useRef<HTMLDivElement>(null);

  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);
  const desktopSearchTriggerRef = useRef<HTMLButtonElement>(null);
  const notifTriggerRef = useRef<HTMLButtonElement>(null);
  const notifPopoverRef = useRef<HTMLDivElement>(null);
  const userMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const userMenuPopoverRef = useRef<HTMLDivElement>(null);

  const computePopoverPos = useCallback((el: HTMLElement | null, width: number) => {
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const effectiveWidth = Math.min(width, window.innerWidth - 24);
    const maxLeft = Math.max(12, window.innerWidth - effectiveWidth - 12);
    const left = Math.min(Math.max(12, rect.left), maxLeft);
    return { top: rect.bottom + 10, left };
  }, []);

  const clearEnvFlyoutTimer = useCallback(() => {
    if (envFlyoutOpenTimerRef.current !== null) {
      window.clearTimeout(envFlyoutOpenTimerRef.current);
      envFlyoutOpenTimerRef.current = null;
    }
    if (envFlyoutTimerRef.current !== null) {
      window.clearTimeout(envFlyoutTimerRef.current);
      envFlyoutTimerRef.current = null;
    }
  }, []);

  const scheduleCloseEnvFlyout = useCallback(() => {
    clearEnvFlyoutTimer();
    envFlyoutTimerRef.current = window.setTimeout(() => {
      setHoveredEnvGroup(null);
    }, 150);
  }, [clearEnvFlyoutTimer]);

  const openEnvGroupFlyout = useCallback(
    (groupId: string, anchor: HTMLElement) => {
      clearEnvFlyoutTimer();
      const rect = anchor.getBoundingClientRect();
      const margin = 12;
      const viewportH = window.innerHeight;
      const group = navModel.groups.find((g) => g.id === groupId);
      const estimatedH = Math.min(
        viewportH - margin * 2,
        66 + (group?.items.length ?? 4) * 38
      );
      const clampedTop = Math.max(
        margin,
        Math.min(rect.top - 8, viewportH - estimatedH - margin)
      );
      const computedRight = Math.max(margin, window.innerWidth - rect.left + 12);
      const computedMaxHeight = Math.max(180, viewportH - margin * 2);
      envFlyoutOpenTimerRef.current = window.setTimeout(() => {
        setHoveredEnvGroup({
          groupId,
          anchorTop: rect.top,
          top: clampedTop,
          right: computedRight,
          maxHeight: computedMaxHeight,
        });
      }, 200);
    },
    [clearEnvFlyoutTimer, navModel.groups]
  );

  useLayoutEffect(() => {
    if (!hoveredEnvGroup || !envFlyoutRef.current) return;
    const margin = 12;
    const viewportH = window.innerHeight;
    const measuredH = Math.min(envFlyoutRef.current.scrollHeight, viewportH - margin * 2);
    const idealTop = Math.max(
      margin,
      Math.min(hoveredEnvGroup.anchorTop - 8, viewportH - measuredH - margin)
    );
    const nextMaxHeight = Math.max(180, viewportH - idealTop - margin);
    if (
      Math.abs(idealTop - hoveredEnvGroup.top) > 1 ||
      Math.abs(nextMaxHeight - hoveredEnvGroup.maxHeight) > 1
    ) {
      setHoveredEnvGroup((prev) =>
        prev && prev.groupId === hoveredEnvGroup.groupId
          ? { ...prev, top: idealTop, maxHeight: nextMaxHeight }
          : prev
      );
    }
  }, [hoveredEnvGroup]);

  useEffect(() => {
    return () => clearEnvFlyoutTimer();
  }, [clearEnvFlyoutTimer]);

  useEffect(() => {
    setHoveredEnvGroup(null);
  }, [location.pathname, sidebarCollapsed, navModel.environment]);

  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
  useDialogFocus({
    open: mobileMenuOpen,
    onClose: closeMobileMenu,
    containerRef: mobileDrawerRef,
    returnFocusRef: mobileMenuTriggerRef,
  });

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Remember last valid route per module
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

  // Global keyboard shortcuts: Ctrl/Cmd+K for Search, Alt+M for All Modules
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setLauncherOpen(false);
        setNotifOpen(false);
        setUserMenuOpen(false);
        setSearchOpen((prev) => !prev);
      }
      if (e.altKey && e.key.toLowerCase() === 'm' && navModel.environment === 'workspace') {
        e.preventDefault();
        setSearchOpen(false);
        setLauncherOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navModel.environment]);

  // Outside click, Escape & live reposition for Portal-rendered header popovers
  useEffect(() => {
    if (!notifOpen && !userMenuOpen) return;
    const syncPositions = () => {
      if (notifOpen) setNotifPos(computePopoverPos(notifTriggerRef.current, 340));
      if (userMenuOpen) setUserMenuPos(computePopoverPos(userMenuTriggerRef.current, 276));
    };
    syncPositions();

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        notifOpen &&
        !notifTriggerRef.current?.contains(target) &&
        !notifPopoverRef.current?.contains(target)
      ) {
        setNotifOpen(false);
      }
      if (
        userMenuOpen &&
        !userMenuTriggerRef.current?.contains(target) &&
        !userMenuPopoverRef.current?.contains(target)
      ) {
        setUserMenuOpen(false);
      }
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onEscape);
    window.addEventListener('resize', syncPositions);
    window.addEventListener('scroll', syncPositions, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onEscape);
      window.removeEventListener('resize', syncPositions);
      window.removeEventListener('scroll', syncPositions, true);
    };
  }, [notifOpen, userMenuOpen, computePopoverPos]);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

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

  const handleSelectSearchItem = useCallback(
    (item: ContextualSearchItem) => {
      setSearchOpen(false);
      if (item.targetShell && item.targetShell !== navModel.environment) {
        const res = switchEnvironment({
          targetShell: item.targetShell,
          targetOrganizationId: item.targetOrganizationId,
          targetWorkspaceId: item.targetWorkspaceId,
        });
        if (!res.allowed) {
          pushTadbirToast({
            tone: 'warning',
            title: 'محدودیت تغییر محیط',
            description: res.reason ?? 'دسترسی به این بخش مجاز نیست.',
          });
          return;
        }
      } else if (item.targetWorkspaceId && item.targetWorkspaceId !== activeWorkspace.id) {
        switchEnvironment({
          targetShell: 'workspace',
          targetWorkspaceId: item.targetWorkspaceId,
        });
      }
      navigate(item.to);
    },
    [navModel.environment, activeWorkspace.id, switchEnvironment, pushTadbirToast, navigate]
  );

  const handleLauncherDestination = useCallback(
    (params: {
      to: string;
      targetShell?: 'workspace' | 'organization';
      targetOrganizationId?: string;
    }) => {
      setLauncherOpen(false);
      if (params.targetShell === 'organization') {
        const res = switchEnvironment({
          targetShell: 'organization',
          targetOrganizationId: params.targetOrganizationId,
        });
        if (!res.allowed) {
          pushTadbirToast({
            tone: 'warning',
            title: 'عدم دسترسی سازمانی',
            description: res.reason ?? 'شما مجوز ورود به پنل این سازمان را ندارید.',
          });
          return;
        }
      }
      navigate(params.to);
    },
    [switchEnvironment, pushTadbirToast, navigate]
  );

  // Pending inbox & unread notifications counters
  const pendingInboxItems = useMemo(
    () => actionInbox.filter((item) => item.status === 'pending'),
    [actionInbox]
  );
  const unreadMessages = useMemo(
    () => systemMessages.filter((msg) => !msg.readAtJalali),
    [systemMessages]
  );
  const quotaAlerts = useMemo(
    () => workspaces.filter((ws) => ws.status === 'read_only_over_quota'),
    [workspaces]
  );
  const totalBadgeCount = pendingInboxItems.length + unreadMessages.length + quotaAlerts.length;

  // Sidebar Content Renderer (shared between Desktop Sidebar & Mobile Drawer)
  const renderContextSidebarContent = (isMobile = false) => {
    const closeIfMobile = isMobile ? closeMobileMenu : undefined;

    // 1. Focused Module Local Sidebar (ALL 30 modules!) — WorkspaceSwitcher ALWAYS pinned on top
    if (navModel.environment === 'workspace' && activeModuleShell) {
      return (
        <div className="flex flex-col flex-1 h-full min-h-0 select-none">
          <div className="px-3 pt-3 pb-2.5 border-b border-[var(--tadbir-border-subtle)]/90 shrink-0">
            <WorkspaceSwitcher
              collapsed={false}
              isMobile={isMobile}
              onAfterSelect={closeIfMobile}
            />
          </div>
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <ModuleLocalSidebar
              key={activeModuleShell.moduleKey}
              shell={activeModuleShell}
              workspaceId={activeWorkspace.id}
              workspaceName={activeWorkspace.name}
              onNavigate={closeIfMobile}
              layoutScope={isMobile ? 'mobile' : 'desktop'}
            />
          </div>
        </div>
      );
    }

    // 2. Workspace Environment Overview Sidebar (Home, Hub, Workspaces, Account, Billing, Inbox, Support)
    if (navModel.environment === 'workspace') {
      const hasOrgAccess = organizations.length > 0;

      return (
        <div className="flex flex-col flex-1 h-full min-h-0 select-none">
          {/* Clean Workspace Switcher Directly at Top (No repetitive branding text) */}
          <div className="px-3 pt-3 pb-2.5 border-b border-[var(--tadbir-border-subtle)]/90 shrink-0">
            <WorkspaceSwitcher
              collapsed={false}
              isMobile={isMobile}
              onAfterSelect={closeIfMobile}
            />
          </div>

          <LayoutGroup id={isMobile ? 'mobile-overview-nav' : 'desktop-overview-nav'}>
            <nav
              aria-label="ناوبری فضای کاری"
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-3 py-3 space-y-4 sidebar-scroll"
            >
              {/* Primary 3 Core Destinations — Sliding Active Capsule */}
              <div className="space-y-1">
                {[
                  {
                    to: '/',
                    label: 'مرکز حساب و فضاها',
                    icon: <Compass className="w-4 h-4 shrink-0" />,
                    exact: true,
                  },
                  {
                    to: '/dashboard',
                    label: 'خانه فضای کاری',
                    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
                    exact: true,
                  },
                  {
                    to: '/inbox',
                    label: 'کارتابل اقدامات',
                    icon: <Inbox className="w-4 h-4 shrink-0" />,
                    badge: pendingInboxItems.length > 0 ? pendingInboxItems.length : undefined,
                    exact: false,
                  },
                  {
                    to: '/programs',
                    label: 'میز یکپارچه برنامه‌ها',
                    icon: <Layers className="w-4 h-4 shrink-0" />,
                    exact: false,
                  },
                ].map((item) => {
                  const isActive = item.exact
                    ? location.pathname === item.to
                    : location.pathname.startsWith(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={closeIfMobile}
                      aria-current={isActive ? 'page' : undefined}
                      className={`relative flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-full text-[13px] transition-colors duration-150 active:scale-[0.98] ${
                        isActive
                          ? 'text-white font-semibold'
                          : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]/80 font-medium'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="overview-sidebar-active"
                          transition={SPRING_NAV_INDICATOR}
                          className="absolute inset-0 rounded-full bg-gradient-to-l from-[#2563EB] to-[#3B82F6] shadow-[0_2px_7px_-2px_rgba(37,99,235,0.28)]"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                        <span
                          className={
                            isActive
                              ? 'text-white'
                              : 'text-[var(--tadbir-text-muted)]'
                          }
                        >
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={`relative z-10 min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums flex items-center justify-center ${
                            isActive
                              ? 'bg-white/25 text-white'
                              : 'bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)]'
                          }`}
                        >
                          {toPersianDigits(item.badge)}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>

              {/* Domain-Grouped Active Modules (Collapsible, Clean, Zero Duplicate Launcher) */}
              <div className="space-y-2">
                <div className="px-3 text-[11px] font-semibold text-[var(--tadbir-text-muted)]">
                  دسته‌بندی ماژول‌های فضا
                </div>

              {MODULE_CAPABILITY_CATEGORIES.map((cat) => {
                const items = (
                  overviewLauncherModel.groups.find((g) => g.category.id === cat.id)?.items ?? []
                ).filter((mod) => mod.canOpen && mod.targetPath);
                if (items.length === 0) return null;
                const isOpen = openDomains[cat.id];
                const domainAccent = getDomainAccentByCategory(cat.id);

                return (
                  <div
                    key={cat.id}
                    className="rounded-[14px] bg-[var(--tadbir-glass-subtle)]/75 p-1"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenDomains((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))
                      }
                      className="w-full px-3 py-1.5 rounded-full flex items-center justify-between gap-2 text-[12px] font-semibold text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]/75 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${domainAccent.activeGradientClass}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{cat.labelFa}</span>
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0 text-[var(--tadbir-text-muted)]">
                        <span className="text-[10.5px] tabular-nums">
                          {toPersianDigits(items.length)}
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.ul
                          {...OCEAN_ACCORDION_MOTION}
                          className="overflow-hidden pt-1 space-y-0.5"
                        >
                          {items.map((mod) => (
                            <li key={mod.moduleKey}>
                              <Link
                                to={mod.targetPath!}
                                onClick={closeIfMobile}
                                className="group flex items-center gap-2.5 px-2.5 py-1.5 rounded-full text-[12.5px] font-medium text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface)]/95 transition-all active:scale-[0.98]"
                              >
                                <span
                                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${domainAccent.softBgClass} ${domainAccent.textClass} ${domainAccent.hoverSoftBgClass}`}
                                >
                                  {renderNavIcon(mod.iconKey, 'w-[13.5px] h-[13.5px]')}
                                </span>
                                <span className="truncate">{mod.titleFa}</span>
                              </Link>
                            </li>
                          ))}
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </nav>
          </LayoutGroup>

          {/* Contextual Workspace Footer: Personal Management & Subscription OR Organization Governance */}
          <div className="p-3 border-t border-[var(--tadbir-border-subtle)]/70 space-y-1.5 shrink-0">
            {activeWorkspace.ownerType === 'personal' ? (
              <>
                <Link
                  to="/personal"
                  onClick={closeIfMobile}
                  className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-full text-[12px] font-medium transition-all active:scale-95 ${
                    location.pathname === '/personal'
                      ? 'bg-gradient-to-l from-[#2563EB] to-[#3B82F6] text-white font-semibold shadow-xs'
                      : 'text-[var(--tadbir-text-secondary)] bg-[var(--tadbir-glass-subtle)] hover:text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-surface-hover)]'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">مدیریت فضای کاری شخصی</span>
                </Link>
                <Link
                  to="/billing"
                  onClick={closeIfMobile}
                  className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-full text-[12px] font-medium transition-all active:scale-95 ${
                    location.pathname.startsWith('/billing')
                      ? 'bg-gradient-to-l from-[#0D9488] to-[#14B8A6] text-white font-semibold shadow-xs'
                      : 'text-[var(--tadbir-text-secondary)] bg-[var(--tadbir-glass-subtle)] hover:text-teal-700 dark:hover:text-teal-300 hover:bg-teal-50/90 dark:hover:bg-teal-500/15'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                  <span className="truncate">اشتراک فضای شخصی</span>
                </Link>
              </>
            ) : (
              hasOrgAccess && (
                <button
                  type="button"
                  onClick={() => {
                    const targetOrgId =
                      activeWorkspace.ownerType === 'organization'
                        ? activeWorkspace.ownerId
                        : organizations[0]?.id;
                    const res = switchEnvironment({
                      targetShell: 'organization',
                      targetOrganizationId: targetOrgId,
                    });
                    if (res.allowed) {
                      navigate(res.redirectPath);
                      closeIfMobile?.();
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-full text-[12px] font-medium text-[var(--tadbir-text-secondary)] bg-[var(--tadbir-glass-subtle)] hover:text-sky-700 dark:hover:text-sky-300 hover:bg-sky-50/90 dark:hover:bg-sky-500/15 transition-all active:scale-95 cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span className="truncate">پنل حاکمیت سازمان</span>
                </button>
              )
            )}
          </div>
        </div>
      );
    }

    // 3. Completely Isolated Organization or Platform Admin Sidebar (with Distinct Accent & Sliding Capsule)
    const isPlatformEnv = navModel.environment === 'platform';
    const envAccent = isPlatformEnv ? DOMAIN_ACCENTS.platform : DOMAIN_ACCENTS.organization;

    return (
      <div className="flex flex-col flex-1 h-full min-h-0 select-none">
        <div className="px-3.5 pt-3.5 pb-3 border-b border-[var(--tadbir-border-subtle)]/90 space-y-2.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-8 h-8 flex items-center justify-center shrink-0 bg-transparent ${envAccent.textClass}`}
            >
              {isPlatformEnv ? (
                <ShieldCheck className="w-[21px] h-[21px]" />
              ) : (
                <Building2 className="w-[21px] h-[21px]" />
              )}
            </span>
            <div className="min-w-0">
              <p className={`text-[11px] font-semibold ${envAccent.textClass}`}>
                {isPlatformEnv ? 'کنسول مستقل پلتفرم' : 'پنل حاکمیت سازمان'}
              </p>
              <h2 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] truncate">
                {navModel.environmentLabelFa}
              </h2>
            </div>
          </div>
        </div>

        <LayoutGroup id={`${isMobile ? 'mobile' : 'desktop'}-env-${navModel.environment}`}>
          <nav
            aria-label={navModel.environmentLabelFa}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-3 py-3 space-y-3.5 sidebar-scroll"
          >
            {navModel.groups.map((group) => (
              <div key={group.id} className="space-y-1">
                <div className="px-3 text-[11px] font-semibold text-[var(--tadbir-text-muted)]">
                  {group.label}
                </div>
                <ul className="space-y-1">
                  {group.items.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={closeIfMobile}
                        className={({ isActive }) =>
                          `relative flex items-center gap-2.5 px-3.5 py-2.5 rounded-full text-[12.5px] transition-colors duration-150 active:scale-[0.98] ${
                            isActive
                              ? 'text-white font-semibold'
                              : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]/80 font-medium'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && (
                              <motion.span
                                layoutId="env-sidebar-active-capsule"
                                transition={SPRING_NAV_INDICATOR}
                                className={`absolute inset-0 rounded-full ${envAccent.activeGradientClass} ${envAccent.activeShadowClass}`}
                              />
                            )}
                            <span
                              className={`relative z-10 shrink-0 ${
                                isActive ? 'text-white' : envAccent.textClass
                              }`}
                            >
                              {renderNavIcon(item.iconKey ?? group.iconKey, 'w-4 h-4')}
                            </span>
                            <span className="relative z-10 truncate">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </LayoutGroup>

        {/* Clean Footer Return Action (Strictly separated from workspace menus) */}
        <div className="p-3 border-t border-[var(--tadbir-border-subtle)]/90 shrink-0">
          <button
            type="button"
            onClick={() => {
              const res = switchEnvironment({
                targetShell: 'workspace',
                targetWorkspaceId: activeWorkspace.id,
              });
              if (res.allowed) {
                navigate('/dashboard');
                closeIfMobile?.();
              }
            }}
            className="w-full h-9.5 px-3.5 rounded-full bg-[var(--tadbir-glass-subtle)] hover:bg-[var(--tadbir-surface-hover)] text-[12px] font-medium text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-primary-text)] inline-flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            <span>خروج به فضای کاری</span>
          </button>
        </div>
      </div>
    );
  };

  // Compact Mini-Rail for Organization / Platform Consoles when Collapsed (Hover opens submenu flyout)
  const renderCollapsedEnvMiniRail = () => {
    const isPlatformEnv = navModel.environment === 'platform';
    const envAccent = isPlatformEnv ? DOMAIN_ACCENTS.platform : DOMAIN_ACCENTS.organization;

    return (
      <div className="flex flex-col items-center h-full py-3.5 select-none">
        {/* Top Environment Emblem — Background-Free Icon */}
        <button
          type="button"
          onClick={() => setSidebarCollapsed(false)}
          title={`${navModel.environmentLabelFa} — باز کردن نوار کناری`}
          aria-label={`باز کردن منوی ${navModel.environmentLabelFa}`}
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 mb-2.5 bg-transparent ${envAccent.textClass} hover:opacity-80 transition-all duration-150 hover:scale-105 active:scale-95 cursor-pointer`}
        >
          {isPlatformEnv ? (
            <ShieldCheck className="w-[21px] h-[21px]" />
          ) : (
            <Building2 className="w-[21px] h-[21px]" />
          )}
        </button>

        <div className="w-7 h-px bg-[var(--tadbir-border-subtle)] mb-2.5" />

        <LayoutGroup id={`collapsed-env-rail-${navModel.environment}`}>
          <nav
            aria-label={`نوار فشرده ${navModel.environmentLabelFa}`}
            className="flex-1 w-full flex flex-col items-center gap-1.5 overflow-y-auto px-1.5 py-0.5 sidebar-scroll"
          >
            {navModel.groups.map((group) => {
              const isGroupActive = group.items.some((item) =>
                item.end
                  ? location.pathname === item.to
                  : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
              );
              const firstTarget = group.items[0]?.to ?? (isPlatformEnv ? '/platform' : '/');
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => {
                    setHoveredEnvGroup(null);
                    navigate(firstTarget);
                  }}
                  onMouseEnter={(e) => openEnvGroupFlyout(group.id, e.currentTarget)}
                  onMouseLeave={scheduleCloseEnvFlyout}
                  aria-label={group.label}
                  className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-150 active:scale-95 cursor-pointer ${
                    isGroupActive
                      ? 'text-white'
                      : `${envAccent.textClass} hover:bg-[var(--tadbir-surface-hover)]`
                  }`}
                >
                  {isGroupActive && (
                    <motion.span
                      layoutId="collapsed-env-active-capsule"
                      transition={SPRING_NAV_INDICATOR}
                      className={`absolute inset-0 rounded-full ${envAccent.activeGradientClass} ${envAccent.activeShadowClass}`}
                    />
                  )}
                  <span className="relative z-10 flex items-center justify-center">
                    {renderNavIcon(group.iconKey, 'w-[18px] h-[18px]')}
                  </span>
                </button>
              );
            })}
          </nav>
        </LayoutGroup>

        <div className="w-7 h-px bg-[var(--tadbir-border-subtle)] my-2" />

        <button
          type="button"
          title="خروج به فضای کاری"
          aria-label="خروج به فضای کاری"
          onClick={() => {
            const res = switchEnvironment({
              targetShell: 'workspace',
              targetWorkspaceId: activeWorkspace.id,
            });
            if (res.allowed) {
              navigate('/dashboard');
            }
          }}
          className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--tadbir-glass-subtle)] text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-primary-text)] transition-all active:scale-95 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  };

  const hasDesktopRail = navModel.environment === 'workspace' && moduleRailModel !== null;
  const isDedicatedProgramRoute = /^\/programs\/[^/]+/.test(location.pathname);
  const effectiveSidebarCollapsed = sidebarCollapsed || isDedicatedProgramRoute;
  const desktopContentOffsetClass = hasDesktopRail
    ? effectiveSidebarCollapsed
      ? 'lg:mr-[84px]'
      : 'lg:mr-[348px]'
    : effectiveSidebarCollapsed
      ? 'lg:mr-[84px]'
      : 'lg:mr-[272px]';

  const desktopHeaderRightClass = hasDesktopRail
    ? effectiveSidebarCollapsed
      ? 'lg:right-[108px]'
      : 'lg:right-[372px]'
    : effectiveSidebarCollapsed
      ? 'lg:right-[108px]'
      : 'lg:right-[296px]';

  const activeDomainId =
    navModel.environment === 'platform'
      ? 'platform'
      : navModel.environment === 'organization'
        ? 'organization'
        : activeModuleShell
          ? getDomainAccentForModule(activeModuleShell.moduleKey).id
          : 'commerce';

  useEffect(() => {
    document.body.dataset.domain = activeDomainId;
    return () => {
      delete document.body.dataset.domain;
    };
  }, [activeDomainId]);

  const activeHoveredEnvGroup = hoveredEnvGroup
    ? navModel.groups.find((g) => g.id === hoveredEnvGroup.groupId) ?? null
    : null;
  const hoveredEnvAccent =
    navModel.environment === 'platform' ? DOMAIN_ACCENTS.platform : DOMAIN_ACCENTS.organization;

  return (
    <MotionConfig reducedMotion="user">
      <div
        dir="rtl"
        data-density={density}
        data-domain={activeDomainId}
        className="min-h-screen bg-transparent text-[var(--tadbir-text-primary)]"
      >
        {/* Global Silky Top Progress Bar (Adapts to Active Module Domain Gradient) */}
        <AnimatePresence>
          {showTopProgress && (
            <motion.div
              key="oceanhub-top-progress"
              initial={{ opacity: 0, scaleX: 0.12 }}
              animate={{ opacity: 1, scaleX: 0.88 }}
              exit={{ opacity: 0, scaleX: 1 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              style={{
                transformOrigin: 'right center',
                backgroundImage:
                  'linear-gradient(270deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
              }}
              className="fixed top-0 inset-x-0 z-[100] h-[2.5px] pointer-events-none"
            />
          )}
        </AnimatePresence>

        {/* 1. Desktop Primary Module Rail (Floating Capsule Dock — Hover opens submenu flyouts when collapsed) */}
        {hasDesktopRail && moduleRailModel && (
          <ModuleRail
            model={moduleRailModel}
            activeWorkspace={activeWorkspace}
            sidebarCollapsed={effectiveSidebarCollapsed}
            launcherOpen={launcherOpen}
            onOpenLauncher={() => setLauncherOpen(true)}
            pendingInboxCount={pendingInboxItems.length}
            currentPathname={location.pathname}
          />
        )}

        {/* 2. Desktop Context Sidebar (Smooth ease-in-out width transition + graceful label fade without clipping) */}
        <aside
          aria-label="منوی ناوبری"
          aria-hidden={hasDesktopRail && effectiveSidebarCollapsed}
          className={`hidden lg:flex flex-col fixed top-3 bottom-3 z-40 bg-[var(--tadbir-glass-surface)] backdrop-blur-2xl border border-[var(--tadbir-glass-border)] shadow-[0_8px_24px_-12px_rgba(15,23,42,0.11)] transition-[width,border-radius,opacity,border-color,box-shadow] duration-300 ease-in-out motion-reduce:transition-none overflow-hidden ${
            hasDesktopRail
              ? effectiveSidebarCollapsed
                ? 'right-[88px] w-0 rounded-[22px] border-transparent shadow-none opacity-0 pointer-events-none'
                : 'right-[88px] w-[252px] rounded-[22px] opacity-100'
              : effectiveSidebarCollapsed
                ? 'right-3 w-[64px] rounded-[26px] opacity-100'
                : 'right-3 w-[252px] rounded-[22px] opacity-100'
          }`}
        >
          {hasDesktopRail ? (
            <div
              className={`w-[252px] h-full min-h-0 flex flex-col shrink-0 transition-[opacity,transform] duration-200 ease-in-out motion-reduce:transition-none ${
                effectiveSidebarCollapsed
                  ? 'opacity-0 translate-x-2 pointer-events-none'
                  : 'opacity-100 translate-x-0 delay-75'
              }`}
            >
              {renderContextSidebarContent(false)}
            </div>
          ) : (
            <div className="relative w-full h-full flex-1 min-h-0">
              <div
                aria-hidden={effectiveSidebarCollapsed}
                className={`w-[252px] h-full min-h-0 flex flex-col shrink-0 transition-[opacity,transform] duration-200 ease-in-out motion-reduce:transition-none ${
                  effectiveSidebarCollapsed
                    ? 'opacity-0 translate-x-2 pointer-events-none'
                    : 'opacity-100 translate-x-0 delay-75'
                }`}
              >
                {renderContextSidebarContent(false)}
              </div>
              <div
                aria-hidden={!effectiveSidebarCollapsed}
                className={`absolute inset-y-0 right-0 w-[64px] flex flex-col transition-[opacity,transform] duration-200 ease-in-out motion-reduce:transition-none ${
                  effectiveSidebarCollapsed
                    ? 'opacity-100 scale-100 delay-75'
                    : 'opacity-0 scale-95 pointer-events-none'
                }`}
              >
                {renderCollapsedEnvMiniRail()}
              </div>
            </div>
          )}
        </aside>

        {/* Portal Hover Submenu Flyout for Collapsed Org / Platform Mini-Rail */}
        {typeof document !== 'undefined' &&
          !hasDesktopRail &&
          sidebarCollapsed &&
          createPortal(
            <AnimatePresence>
              {hoveredEnvGroup && activeHoveredEnvGroup && (
                <motion.div
                  ref={envFlyoutRef}
                  key={`env-flyout-${activeHoveredEnvGroup.id}`}
                  dir="rtl"
                  initial={{ opacity: 0, x: 8, scale: 0.97 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 6, scale: 0.97 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    position: 'fixed',
                    top: hoveredEnvGroup.top,
                    right: hoveredEnvGroup.right,
                    maxHeight: hoveredEnvGroup.maxHeight,
                  }}
                  onMouseEnter={clearEnvFlyoutTimer}
                  onMouseLeave={scheduleCloseEnvFlyout}
                  className="z-[90] w-[248px] rounded-[20px] ocean-glass-overlay p-2.5 select-none flex flex-col overflow-hidden"
                >
                  <div className="px-2.5 pb-2 mb-1.5 border-b border-[var(--tadbir-border-subtle)]/75 flex items-center gap-2 shrink-0">
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${hoveredEnvAccent.softBgClass} ${hoveredEnvAccent.textClass}`}
                    >
                      {renderNavIcon(activeHoveredEnvGroup.iconKey, 'w-3.5 h-3.5')}
                    </span>
                    <span className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)] truncate">
                      {activeHoveredEnvGroup.label}
                    </span>
                  </div>
                  <ul className="space-y-0.5 overflow-y-auto sidebar-scroll min-h-0">
                    {activeHoveredEnvGroup.items.map((item) => (
                      <li key={item.to}>
                        <NavLink
                          to={item.to}
                          end={item.end}
                          onClick={() => setHoveredEnvGroup(null)}
                          className={({ isActive }) =>
                            `flex items-center justify-between gap-2 px-3 py-2 rounded-full text-[12px] transition-all ${
                              isActive
                                ? `${hoveredEnvAccent.activeGradientClass} ${hoveredEnvAccent.activeShadowClass} text-white font-semibold`
                                : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)] font-medium'
                            }`
                          }
                        >
                          <span className="truncate">{item.label}</span>
                          <ChevronLeft className="w-3.5 h-3.5 opacity-60 shrink-0" />
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>,
            document.body
          )}

        {/* 3. Mobile Off-Canvas Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <motion.div
                {...OCEAN_DIALOG_BACKDROP_MOTION}
                onClick={closeMobileMenu}
                className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm"
              />
              <motion.aside
                ref={mobileDrawerRef}
                role="dialog"
                aria-modal="true"
                aria-label="منوی ناوبری موبایل"
                {...OCEAN_DRAWER_RTL_START_MOTION}
                className="relative z-10 w-[304px] max-w-[86vw] h-dvh max-h-full bg-white dark:bg-[var(--tadbir-surface)] border-l border-[var(--tadbir-border-subtle)] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)] flex flex-col overflow-hidden"
              >
                <div className="px-4 py-3.5 bg-white dark:bg-[var(--tadbir-surface)] border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between gap-2 shrink-0">
                  <Link
                    to={navModel.environment === 'platform' ? '/platform' : '/'}
                    onClick={closeMobileMenu}
                    className="flex items-center gap-2.5 text-[var(--tadbir-text-primary)]"
                  >
                    <span className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#2563EB] to-[#3B82F6] text-white flex items-center justify-center shadow-[0_2px_6px_-2px_rgba(37,99,235,0.28)] shrink-0">
                      <OceanHubLogo className="w-4.5 h-4.5" />
                    </span>
                    <span className="text-[13.5px] font-bold tracking-tight">
                      {navModel.environment === 'platform'
                        ? 'مدیریت پلتفرم'
                        : navModel.environment === 'organization'
                          ? 'مدیریت سازمان'
                          : 'OceanHub'}
                    </span>
                  </Link>
                  <div className="flex items-center gap-1.5">
                    {navModel.environment === 'workspace' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          setLauncherOpen(true);
                        }}
                        aria-label="همه ماژول‌ها"
                        className="h-8 px-3 rounded-[10px] bg-black/[0.06] hover:bg-black/[0.11] text-black dark:bg-white/[0.12] dark:hover:bg-white/[0.18] dark:text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors active:scale-95 cursor-pointer"
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span>ماژول‌ها</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={closeMobileMenu}
                      aria-label="بستن منو"
                      className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[var(--tadbir-text-muted)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)] active:scale-95"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white dark:bg-[var(--tadbir-surface)]">
                  {renderContextSidebarContent(true)}
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* 4. Main Column: Offset from Floating Capsule Sidebars + Floating Capsule Topbar */}
        <div
          className={`min-w-0 flex flex-col min-h-screen transition-[margin] duration-300 ease-in-out motion-reduce:transition-none ${desktopContentOffsetClass}`}
        >
          <header
            className={`no-print fixed top-3 left-3 sm:left-5 lg:left-6 right-3 sm:right-5 ${desktopHeaderRightClass} z-30 h-[54px] px-3 sm:px-4.5 rounded-full bg-[var(--tadbir-glass-elevated)] backdrop-blur-2xl border border-[var(--tadbir-glass-border)] shadow-[0_6px_20px_-12px_rgba(15,23,42,0.1)] flex items-center justify-between gap-3 transition-[right] duration-300 ease-in-out motion-reduce:transition-none`}
          >
            {/* Right: Menu / Sidebar Toggle + Clean Breadcrumbs */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                ref={mobileMenuTriggerRef}
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="باز کردن منوی ناوبری"
                className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)] transition-all active:scale-95 cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                aria-label={sidebarCollapsed ? 'نمایش نوار کناری' : 'جمع کردن نوار کناری'}
                title={sidebarCollapsed ? 'نمایش نوار کناری' : 'جمع کردن نوار کناری'}
                className="hidden lg:inline-flex w-9 h-9 rounded-full items-center justify-center text-[var(--tadbir-text-muted)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)] transition-all active:scale-95 cursor-pointer"
              >
                {sidebarCollapsed ? (
                  <PanelRightOpen className="w-4 h-4" />
                ) : (
                  <PanelRightClose className="w-4 h-4" />
                )}
              </button>

              <nav aria-label="مسیر فعلی" className="flex items-center gap-1.5 min-w-0 text-[12.5px]">
                {breadcrumbs.slice(-3).map((crumb, idx, arr) => {
                  const isLast = idx === arr.length - 1;
                  return (
                    <React.Fragment key={`${crumb.label}-${idx}`}>
                      {idx > 0 && (
                        <ChevronLeft className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)] shrink-0" />
                      )}
                      {isLast || !crumb.to ? (
                        <span className="font-semibold text-[var(--tadbir-text-primary)] truncate">
                          {crumb.label}
                        </span>
                      ) : (
                        <Link
                          to={crumb.to}
                          className="text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] transition-colors truncate hidden sm:inline"
                        >
                          {crumb.label}
                        </Link>
                      )}
                    </React.Fragment>
                  );
                })}
              </nav>
            </div>

            {/* Left: Capsule Command Search + Theme + Inbox + Profile (No duplicate Modules button) */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Capsule Command Palette Search Trigger */}
              <button
                ref={desktopSearchTriggerRef}
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="جستجوی سریع"
                className="h-9.5 px-3 sm:px-4 rounded-full bg-[var(--tadbir-glass-subtle)] hover:bg-[var(--tadbir-surface-hover)] text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] flex items-center gap-2.5 transition-all duration-150 active:scale-[0.98] cursor-pointer shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)]"
              >
                <Search className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline text-[12px] w-40 text-right truncate">
                  جستجو در OceanHub...
                </span>
                <kbd className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--tadbir-surface)]/90 text-[10px] font-mono text-[var(--tadbir-text-muted)]">
                  Ctrl K
                </kbd>
              </button>

              {/* Theme Toggle with smooth icon animation */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
                title={theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}
                className="w-9.5 h-9.5 rounded-full flex items-center justify-center text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)] transition-all active:scale-95 cursor-pointer"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={theme}
                    initial={{ opacity: 0, rotate: -30, scale: 0.8 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: 30, scale: 0.8 }}
                    transition={{ duration: 0.16 }}
                    className="flex items-center justify-center"
                  >
                    {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </motion.span>
                </AnimatePresence>
              </button>

              {/* Notifications & Action Inbox Trigger (Popover rendered via Portal for true frosted blur) */}
              <div className="relative">
                <button
                  ref={notifTriggerRef}
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    setNotifOpen((v) => {
                      const next = !v;
                      if (next) setNotifPos(computePopoverPos(notifTriggerRef.current, 340));
                      return next;
                    });
                  }}
                  aria-label="اعلان‌ها و کارتابل"
                  aria-expanded={notifOpen}
                  className="relative w-9.5 h-9.5 rounded-full flex items-center justify-center text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)] transition-all active:scale-95 cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {totalBadgeCount > 0 && (
                    <span className="absolute top-0 left-0 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--tadbir-error-icon)] text-white text-[10px] font-bold tabular-nums flex items-center justify-center shadow-sm">
                      {toPersianDigits(totalBadgeCount)}
                    </span>
                  )}
                </button>
              </div>

              {/* User Profile Trigger (Popover rendered via Portal for true frosted blur) */}
              <div className="relative">
                <button
                  ref={userMenuTriggerRef}
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    setUserMenuOpen((v) => {
                      const next = !v;
                      if (next) setUserMenuPos(computePopoverPos(userMenuTriggerRef.current, 276));
                      return next;
                    });
                  }}
                  aria-label="منوی حساب کاربری"
                  aria-expanded={userMenuOpen}
                  className="h-9.5 pl-3 pr-1.5 rounded-full flex items-center gap-2 bg-[var(--tadbir-glass-subtle)] hover:bg-[var(--tadbir-surface-hover)] transition-all active:scale-[0.98] cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#2563EB] to-[#3B82F6] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    {user.avatarInitials}
                  </span>
                  <span className="hidden sm:inline text-[12.5px] font-semibold text-[var(--tadbir-text-primary)] max-w-[110px] truncate">
                    {user.fullName}
                  </span>
                </button>
              </div>
            </div>
          </header>

          {/* Portal-Rendered Topbar Frosted Glass Popovers (Escapes header backdrop-filter stacking isolation!) */}
          {typeof document !== 'undefined' &&
            createPortal(
              <>
                <AnimatePresence>
                  {notifOpen && notifPos && (
                    <motion.div
                      ref={notifPopoverRef}
                      dir="rtl"
                      {...OCEAN_POPOVER_MOTION}
                      style={{ position: 'fixed', top: notifPos.top, left: notifPos.left }}
                      className="w-[340px] max-w-[calc(100vw-24px)] rounded-[20px] ocean-glass-overlay overflow-hidden z-[85]"
                    >
                      <div className="px-4 py-3 border-b border-[var(--tadbir-border-subtle)]/70 flex items-center justify-between">
                        <span className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)]">
                          اعلان‌ها و اقدامات
                        </span>
                        <Link
                          to="/inbox"
                          onClick={() => setNotifOpen(false)}
                          className="text-[11.5px] font-semibold text-[var(--tadbir-primary-text)] hover:underline"
                        >
                          مشاهده کارتابل
                        </Link>
                      </div>

                      <div className="p-2 flex items-center gap-1 border-b border-[var(--tadbir-border-subtle)]/60">
                        {[
                          { id: 'inbox' as const, label: 'اقدامات', count: pendingInboxItems.length },
                          { id: 'quotas' as const, label: 'سهمیه‌ها', count: quotaAlerts.length },
                          { id: 'messages' as const, label: 'پیام‌ها', count: unreadMessages.length },
                        ].map((tab) => {
                          const active = notifTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setNotifTab(tab.id)}
                              className={`flex-1 py-1.5 rounded-full text-[11.5px] font-semibold transition-all cursor-pointer ${
                                active
                                  ? 'bg-gradient-to-l from-[#2563EB] to-[#3B82F6] text-white shadow-xs'
                                  : 'text-[var(--tadbir-text-muted)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)]'
                              }`}
                            >
                              {tab.label} ({toPersianDigits(tab.count)})
                            </button>
                          );
                        })}
                      </div>

                      <div className="max-h-64 overflow-y-auto divide-y divide-[var(--tadbir-border-subtle)]">
                        {notifTab === 'inbox' &&
                          (pendingInboxItems.length === 0 ? (
                            <p className="p-5 text-center text-[12px] text-[var(--tadbir-text-muted)]">
                              اقدام در انتظاری وجود ندارد.
                            </p>
                          ) : (
                            pendingInboxItems.slice(0, 5).map((item) => (
                              <Link
                                key={item.id}
                                to="/inbox"
                                onClick={() => setNotifOpen(false)}
                                className="block px-3.5 py-2.5 hover:bg-[var(--tadbir-surface-hover)] transition-colors"
                              >
                                <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                                  {item.title}
                                </p>
                                <p className="text-[11.5px] text-[var(--tadbir-text-muted)] line-clamp-1 mt-0.5">
                                  {item.summary}
                                </p>
                              </Link>
                            ))
                          ))}

                        {notifTab === 'quotas' &&
                          (quotaAlerts.length === 0 ? (
                            <p className="p-5 text-center text-[12px] text-[var(--tadbir-text-muted)]">
                              تمامی فضاها در وضعیت نرمال سهمیه هستند.
                            </p>
                          ) : (
                            quotaAlerts.map((ws) => (
                              <Link
                                key={ws.id}
                                to={`/workspaces/${ws.id}`}
                                onClick={() => setNotifOpen(false)}
                                className="flex items-start gap-2.5 px-3.5 py-2.5 hover:bg-[var(--tadbir-surface-hover)] transition-colors"
                              >
                                <AlertTriangle className="w-4 h-4 text-[var(--tadbir-warning-icon)] shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                  <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                                    {ws.name}
                                  </p>
                                  <p className="text-[11px] text-[var(--tadbir-warning-fg)]">
                                    عبور از سهمیه — حالت فقط‌خواندنی
                                  </p>
                                </div>
                              </Link>
                            ))
                          ))}

                        {notifTab === 'messages' &&
                          (systemMessages.length === 0 ? (
                            <p className="p-5 text-center text-[12px] text-[var(--tadbir-text-muted)]">
                              پیام سیستمی ثبت نشده است.
                            </p>
                          ) : (
                            systemMessages.slice(0, 5).map((msg) => (
                              <Link
                                key={msg.id}
                                to="/messages"
                                onClick={() => setNotifOpen(false)}
                                className="block px-3.5 py-2.5 hover:bg-[var(--tadbir-surface-hover)] transition-colors"
                              >
                                <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                                  {msg.title}
                                </p>
                                <p className="text-[11.5px] text-[var(--tadbir-text-muted)] line-clamp-1 mt-0.5">
                                  {msg.body}
                                </p>
                              </Link>
                            ))
                          ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {userMenuOpen && userMenuPos && (
                    <motion.div
                      ref={userMenuPopoverRef}
                      dir="rtl"
                      {...OCEAN_POPOVER_MOTION}
                      style={{ position: 'fixed', top: userMenuPos.top, left: userMenuPos.left }}
                      className="w-[276px] max-w-[calc(100vw-24px)] rounded-[20px] ocean-glass-overlay overflow-hidden z-[85]"
                    >
                      <div className="px-4 py-3.5 border-b border-[var(--tadbir-border-subtle)]/70">
                        <p className="text-[13px] font-bold text-[var(--tadbir-text-primary)] truncate">
                          {user.fullName}
                        </p>
                        <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate mt-0.5">
                          {user.email}
                        </p>
                      </div>

                      <div className="p-2.5 space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            navigate('/account/settings');
                          }}
                          className="group w-full text-right px-3.5 py-2.5 rounded-full text-[12.5px] font-medium text-[#475569] dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] hover:text-[#1E293B] dark:hover:text-slate-100 transition-colors duration-150 flex items-center gap-2.5 cursor-pointer"
                        >
                          <User className="w-4 h-4 text-slate-400 group-hover:text-[#334155] dark:group-hover:text-slate-200 transition-colors shrink-0" />
                          <span className="truncate">پروفایل و امنیت حساب</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            navigate('/support');
                          }}
                          className="group w-full text-right px-3.5 py-2.5 rounded-full text-[12.5px] font-medium text-[#475569] dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] hover:text-[#1E293B] dark:hover:text-slate-100 transition-colors duration-150 flex items-center gap-2.5 cursor-pointer"
                        >
                          <HelpCircle className="w-4 h-4 text-slate-400 group-hover:text-[#334155] dark:group-hover:text-slate-200 transition-colors shrink-0" />
                          <span className="truncate">راهنما و پشتیبانی</span>
                        </button>

                        <div className="my-1 border-t border-[var(--tadbir-border-subtle)]/70" />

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
                          className="group w-full text-right px-3.5 py-2.5 rounded-full text-[12.5px] font-semibold text-[#B91C1C] dark:text-rose-400 hover:bg-rose-500/[0.08] dark:hover:bg-rose-500/[0.14] hover:text-[#991B1B] dark:hover:text-rose-300 transition-colors duration-150 flex items-center gap-2.5 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 shrink-0" />
                          <span className="truncate">خروج از حساب کاربری</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>,
              document.body
            )}

          {/* Smooth Route Viewport with Generous Margins & Live Workspace Skeleton */}
          <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-[84px] sm:pt-[88px] pb-20 sm:pb-10">
            {isSwitchingWorkspace ? (
              <div className="space-y-5" aria-busy="true" aria-label="در حال بارگذاری فضای کاری">
                <div className="h-24 rounded-[18px] ocean-skeleton" />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="h-28 rounded-[18px] ocean-skeleton" />
                  <div className="h-28 rounded-[18px] ocean-skeleton" />
                  <div className="h-28 rounded-[18px] ocean-skeleton" />
                  <div className="h-28 rounded-[18px] ocean-skeleton" />
                </div>
                <div className="h-64 rounded-[18px] ocean-skeleton" />
              </div>
            ) : (
              <motion.div key={location.pathname} {...ROUTE_STAGE_MOTION}>
                {children}
              </motion.div>
            )}
          </main>
        </div>

        {/* Global Command Search Modal */}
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
          onSelect={handleSelectSearchItem}
        />

        {/* Unified All-30 Modules Launcher Modal */}
        {navModel.environment === 'workspace' && (
          <ModuleLauncherModal
            open={launcherOpen}
            onClose={() => setLauncherOpen(false)}
            pathname={location.pathname}
            activeWorkspace={activeWorkspace}
            organizations={organizations}
            pinnedModuleKeys={pinnedModuleKeys}
            lastVisitedMap={lastVisitedModuleRoutes}
            onSelectDestination={handleLauncherDestination}
            onTogglePin={handleTogglePinModule}
          />
        )}

        <FloatingBugReporter themeMode={theme} />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
        <OceanToastViewport toasts={tadbirToasts} onDismiss={dismissTadbirToast} />
      </div>
    </MotionConfig>
  );
}
