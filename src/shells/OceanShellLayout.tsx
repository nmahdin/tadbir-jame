import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  Compass,
  Layers,
  LogOut,
  Menu,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Shield,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useTadbir } from '../core/context/TadbirContext';
import { resolveShellFromRoute, toPersianDigits } from '../core/logic/platformRules';
import type { DensityMode, OperationalShell } from '../core/types';
import { buildShellNavigation, resolveBreadcrumbs } from './navigationMap';
import { OceanToastViewport } from '../shared/ocean-ui/OceanOverlays';

const SHELL_META: Record<OperationalShell, { title: string; shortLabel: string }> = {
  workspace: { title: 'محیط فضای کاری', shortLabel: 'فضای کاری' },
  organization: { title: 'مدیریت سازمان', shortLabel: 'مدیریت سازمان' },
  platform: { title: 'مدیریت پلتفرم تدبیر', shortLabel: 'مدیریت پلتفرم' },
};

const DENSITY_OPTIONS: Array<{ id: DensityMode; label: string }> = [
  { id: 'simple', label: 'ساده' },
  { id: 'balanced', label: 'متعادل' },
  { id: 'professional', label: 'حرفه‌ای' },
];

export const OceanShellLayout: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    user,
    organizations,
    workspaces,
    registeredModules,
    actionInbox,
    systemMessages,
    supportTickets,
    activeOrganizationId,
    activeWorkspaceId,
    setActiveOrganizationId,
    setActiveWorkspaceId,
    switchEnvironment,
    density,
    setDensity,
    theme,
    toggleTheme,
    sidebarCollapsed,
    setSidebarCollapsed,
    toasts,
    dismissToast,
    runBackendAction,
  } = useTadbir();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [envMenuOpen, setEnvMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const envRef = useRef<HTMLDivElement | null>(null);
  const userRef = useRef<HTMLDivElement | null>(null);

  const activeShell = useMemo(() => resolveShellFromRoute(location.pathname), [location.pathname]);

  // Synchronize URL params for organizationId / workspaceId into centralized context
  useEffect(() => {
    const orgMatch = location.pathname.match(/^\/organizations\/([^/]+)/);
    if (orgMatch && orgMatch[1] !== 'new' && orgMatch[1] !== activeOrganizationId) {
      if (organizations.some((o) => o.id === orgMatch[1])) {
        setActiveOrganizationId(orgMatch[1]);
      }
    }
    const wsMatch = location.pathname.match(/^\/workspaces\/([^/]+)/);
    if (wsMatch && wsMatch[1] !== activeWorkspaceId) {
      if (workspaces.some((w) => w.id === wsMatch[1])) {
        setActiveWorkspaceId(wsMatch[1]);
      }
    }
  }, [location.pathname, activeOrganizationId, activeWorkspaceId, organizations, workspaces, setActiveOrganizationId, setActiveWorkspaceId]);

  useEffect(() => {
    setMobileOpen(false);
    setEnvMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (envRef.current && !envRef.current.contains(e.target as Node)) setEnvMenuOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEnvMenuOpen(false);
        setUserMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const activeOrganization = useMemo(
    () => organizations.find((o) => o.id === activeOrganizationId) ?? organizations[0] ?? null,
    [organizations, activeOrganizationId]
  );

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0],
    [workspaces, activeWorkspaceId]
  );

  const hasPlatformAccess = user.platformPermissions.some((p) => p.startsWith('platform.'));

  const navSections = useMemo(
    () =>
      buildShellNavigation({
        shell: activeShell,
        activeOrganization,
        activeWorkspace,
        registeredModules,
        platformPermissions: user.platformPermissions,
        pendingInboxCount: actionInbox.filter((i) => i.status === 'pending').length,
        unackMessagesCount: systemMessages.filter(
          (m) => m.status === 'published' && m.requiresAcknowledgment && !m.acknowledgedAtJalali
        ).length,
        openSupportTicketsCount: supportTickets.filter(
          (t) => t.status === 'open' || t.status === 'in_progress'
        ).length,
      }),
    [
      activeShell,
      activeOrganization,
      activeWorkspace,
      registeredModules,
      user.platformPermissions,
      actionInbox,
      systemMessages,
      supportTickets,
    ]
  );

  const breadcrumbs = useMemo(
    () => resolveBreadcrumbs(location.pathname, activeShell, activeOrganization, activeWorkspace),
    [location.pathname, activeShell, activeOrganization, activeWorkspace]
  );

  const handleSwitchEnv = (params: {
    targetShell: OperationalShell;
    targetOrganizationId?: string;
    targetWorkspaceId?: string;
  }) => {
    const res = switchEnvironment(params);
    setEnvMenuOpen(false);
    navigate(res.redirectPath);
  };

  const renderSidebarBody = (collapsed: boolean, isMobile = false) => (
    <div className="flex flex-col h-full">
      {/* Brand + Environment Indicator */}
      <div
        className={`h-16 flex items-center border-b border-[var(--ocean-border-subtle)] shrink-0 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <Link
          to={activeShell === 'platform' ? '/platform' : activeShell === 'organization' ? '/organizations' : '/'}
          className="flex items-center gap-2.5 min-w-0"
          aria-label="تدبیر جامع — صفحه اصلی"
        >
          <span className="w-9 h-9 rounded-[12px] bg-[#39677C] text-white flex items-center justify-center shrink-0">
            <Compass className="w-4.5 h-4.5" />
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <span className="block text-[15px] font-bold text-[var(--ocean-ink)] truncate">
                تدبیر جامع
              </span>
              <span className="block text-[11px] text-[var(--ocean-ink-muted)] truncate">
                {SHELL_META[activeShell].shortLabel}
              </span>
            </div>
          )}
        </Link>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="بستن منوی ناوبری"
            className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[var(--ocean-ink-muted)] hover:bg-[var(--ocean-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <nav aria-label="منوی اصلی ناوبری" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {navSections.map((section) => (
          <div key={section.id} className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[11px] font-semibold text-[var(--ocean-ink-muted)] truncate">
                {section.title}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.exact
                  ? location.pathname === item.to
                  : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center rounded-[12px] transition-colors duration-140 ${
                      collapsed ? 'justify-center h-10 w-10 mx-auto' : 'gap-2.5 px-2.5 py-2'
                    } ${
                      isActive
                        ? 'bg-[#39677C] text-white font-semibold'
                        : 'text-[var(--ocean-ink-secondary)] hover:bg-[var(--ocean-hover)] hover:text-[var(--ocean-ink)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && (
                      <>
                        <span className="text-[13px] truncate flex-1">{item.label}</span>
                        {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                          <span
                            className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-[8px] ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-[var(--ocean-primary-soft)] text-[var(--ocean-primary)] font-semibold'
                            }`}
                          >
                            {toPersianDigits(item.badgeCount)}
                          </span>
                        )}
                      </>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Subtle Shell Footer Shortcut */}
      {!collapsed && (
        <div className="p-3 border-t border-[var(--ocean-border-subtle)] text-[11.5px] text-[var(--ocean-ink-muted)]">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate">{SHELL_META[activeShell].title}</span>
            <span className="font-mono text-[10.5px]">Ocean UI</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--ocean-canvas)] text-[var(--ocean-ink)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-[var(--ocean-surface)] border-l border-[var(--ocean-border)] transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[264px]'
        }`}
      >
        {renderSidebarBody(sidebarCollapsed, false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <aside className="w-[276px] max-w-[84vw] h-full bg-[var(--ocean-surface)] border-l border-[var(--ocean-border)] shadow-2xl">
            {renderSidebarBody(false, true)}
          </aside>
          <div
            className="flex-1 bg-[#10242E]/45 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-[var(--ocean-surface)]/95 backdrop-blur-md border-b border-[var(--ocean-border)] px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-3">
          {/* Right Zone (RTL start): Sidebar Toggle + Environment Switcher + Breadcrumbs */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="باز کردن منوی ناوبری"
              className="lg:hidden w-9 h-9 rounded-[12px] flex items-center justify-center text-[var(--ocean-ink-secondary)] hover:bg-[var(--ocean-hover)] cursor-pointer shrink-0"
            >
              <Menu className="w-4.5 h-4.5" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label={sidebarCollapsed ? 'باز کردن نوار کناری' : 'جمع کردن نوار کناری'}
              className="hidden lg:flex w-9 h-9 rounded-[12px] items-center justify-center text-[var(--ocean-ink-secondary)] hover:bg-[var(--ocean-hover)] cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? (
                <PanelRightOpen className="w-4.5 h-4.5" />
              ) : (
                <PanelRightClose className="w-4.5 h-4.5" />
              )}
            </button>

            {/* Environment / Context Switcher */}
            <div ref={envRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEnvMenuOpen((v) => !v);
                  setUserMenuOpen(false);
                }}
                aria-expanded={envMenuOpen}
                aria-label="انتخاب محیط کاری و سازمان"
                className="h-9 px-3 rounded-[12px] border border-[var(--ocean-border)] bg-[var(--ocean-panel)] hover:bg-[var(--ocean-hover)] flex items-center gap-2 text-[12.5px] font-medium text-[var(--ocean-ink)] cursor-pointer max-w-[200px] sm:max-w-[240px]"
              >
                {activeShell === 'platform' ? (
                  <Shield className="w-4 h-4 text-[var(--ocean-primary)] shrink-0" />
                ) : activeShell === 'organization' ? (
                  <Building2 className="w-4 h-4 text-[var(--ocean-primary)] shrink-0" />
                ) : (
                  <Layers className="w-4 h-4 text-[var(--ocean-primary)] shrink-0" />
                )}
                <span className="truncate">
                  {activeShell === 'platform'
                    ? 'مدیریت پلتفرم'
                    : activeShell === 'organization'
                      ? activeOrganization?.name ?? 'سازمان‌ها'
                      : activeWorkspace.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--ocean-ink-muted)] shrink-0" />
              </button>

              {envMenuOpen && (
                <div
                  role="menu"
                  aria-label="تغییر محیط عملیاتی"
                  className="absolute right-0 mt-2 w-[310px] max-w-[calc(100vw-2rem)] rounded-[16px] bg-[var(--ocean-surface)] border border-[var(--ocean-border)] shadow-xl p-2 z-40 space-y-2"
                >
                  {/* Personal Workspace */}
                  <div>
                    <p className="px-2.5 py-1 text-[11px] font-semibold text-[var(--ocean-ink-muted)]">
                      فضای کاری شخصی
                    </p>
                    {workspaces
                      .filter((w) => w.ownerType === 'personal')
                      .map((ws) => {
                        const selected = activeShell === 'workspace' && activeWorkspace.id === ws.id;
                        return (
                          <button
                            key={ws.id}
                            type="button"
                            onClick={() =>
                              handleSwitchEnv({ targetShell: 'workspace', targetWorkspaceId: ws.id })
                            }
                            className={`w-full text-right px-2.5 py-2 rounded-[10px] text-[12.5px] flex items-center justify-between gap-2 cursor-pointer ${
                              selected
                                ? 'bg-[var(--ocean-primary-soft)] text-[var(--ocean-primary)] font-semibold'
                                : 'hover:bg-[var(--ocean-hover)] text-[var(--ocean-ink)]'
                            }`}
                          >
                            <span className="truncate">{ws.name}</span>
                            {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                  </div>

                  {/* Organizations & Org Workspaces */}
                  <div className="border-t border-[var(--ocean-border-subtle)] pt-2">
                    <p className="px-2.5 py-1 text-[11px] font-semibold text-[var(--ocean-ink-muted)]">
                      مدیریت سازمان‌ها و فضاهای کاری سازمانی
                    </p>
                    <div className="space-y-1 max-h-[240px] overflow-y-auto">
                      {organizations.map((org) => {
                        const orgSelected =
                          activeShell === 'organization' && activeOrganization?.id === org.id;
                        const orgWsList = workspaces.filter(
                          (w) => w.ownerType === 'organization' && w.ownerId === org.id
                        );
                        return (
                          <div key={org.id} className="space-y-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleSwitchEnv({
                                  targetShell: 'organization',
                                  targetOrganizationId: org.id,
                                })
                              }
                              className={`w-full text-right px-2.5 py-2 rounded-[10px] text-[12.5px] flex items-center justify-between gap-2 cursor-pointer ${
                                orgSelected
                                  ? 'bg-[var(--ocean-primary-soft)] text-[var(--ocean-primary)] font-semibold'
                                  : 'hover:bg-[var(--ocean-hover)] text-[var(--ocean-ink)]'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <Building2 className="w-3.5 h-3.5 shrink-0 text-[var(--ocean-primary)]" />
                                <span className="truncate">{org.name}</span>
                              </span>
                              <span className="text-[11px] text-[var(--ocean-ink-muted)] shrink-0">
                                مدیریت سازمان
                              </span>
                            </button>
                            {orgWsList.map((ws) => {
                              const wsSelected =
                                activeShell === 'workspace' && activeWorkspace.id === ws.id;
                              return (
                                <button
                                  key={ws.id}
                                  type="button"
                                  onClick={() =>
                                    handleSwitchEnv({
                                      targetShell: 'workspace',
                                      targetWorkspaceId: ws.id,
                                    })
                                  }
                                  className={`w-full text-right pr-7 pl-2.5 py-1.5 rounded-[10px] text-[12px] flex items-center justify-between gap-2 cursor-pointer ${
                                    wsSelected
                                      ? 'bg-[var(--ocean-primary-soft)] text-[var(--ocean-primary)] font-semibold'
                                      : 'hover:bg-[var(--ocean-hover)] text-[var(--ocean-ink-secondary)]'
                                  }`}
                                >
                                  <span className="truncate">↳ {ws.name}</span>
                                  {wsSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Platform Management (Authorized Only) */}
                  {hasPlatformAccess && (
                    <div className="border-t border-[var(--ocean-border-subtle)] pt-2">
                      <button
                        type="button"
                        onClick={() => handleSwitchEnv({ targetShell: 'platform' })}
                        className={`w-full text-right px-2.5 py-2 rounded-[10px] text-[12.5px] flex items-center justify-between gap-2 cursor-pointer ${
                          activeShell === 'platform'
                            ? 'bg-[#39677C] text-white font-semibold'
                            : 'hover:bg-[var(--ocean-hover)] text-[var(--ocean-ink)]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Shield className="w-4 h-4 shrink-0" />
                          <span>مدیریت پلتفرم تدبیر</span>
                        </span>
                        {activeShell === 'platform' && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Breadcrumbs (Desktop) */}
            <nav
              aria-label="مسیر صفحه"
              className="hidden xl:flex items-center gap-1.5 text-[12.5px] text-[var(--ocean-ink-muted)] min-w-0"
            >
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={`${crumb.label}-${idx}`}>
                  {idx > 0 && <ChevronLeft className="w-3.5 h-3.5 shrink-0 opacity-60" />}
                  {crumb.to ? (
                    <Link
                      to={crumb.to}
                      className="hover:text-[var(--ocean-primary)] transition-colors truncate"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="font-semibold text-[var(--ocean-ink)] truncate">
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          {/* Left Zone (RTL end): Adaptive Density Switcher + Theme + Account */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Global Adaptive Display Density */}
            <div
              role="group"
              aria-label="چگالی نمایش اطلاعات"
              className="hidden md:inline-flex items-center p-0.5 rounded-[12px] bg-[var(--ocean-panel)] border border-[var(--ocean-border)]"
            >
              {DENSITY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDensity(opt.id)}
                  aria-pressed={density === opt.id}
                  className={`h-7 px-2.5 rounded-[10px] text-[11.5px] transition-colors duration-140 cursor-pointer whitespace-nowrap ${
                    density === opt.id
                      ? 'bg-[var(--ocean-surface)] text-[var(--ocean-primary)] font-semibold border border-[var(--ocean-border)]'
                      : 'text-[var(--ocean-ink-muted)] hover:text-[var(--ocean-ink)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'فعال‌سازی حالت تاریک' : 'فعال‌سازی حالت روشن'}
              className="w-9 h-9 rounded-[12px] flex items-center justify-center text-[var(--ocean-ink-secondary)] hover:bg-[var(--ocean-hover)] cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* User Account Menu */}
            <div ref={userRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((v) => !v);
                  setEnvMenuOpen(false);
                }}
                aria-expanded={userMenuOpen}
                aria-label="منوی حساب کاربری"
                className="h-9 px-2 rounded-[12px] hover:bg-[var(--ocean-hover)] flex items-center gap-2 cursor-pointer"
              >
                <span className="w-7 h-7 rounded-[10px] bg-[#39677C] text-white text-[11.5px] font-bold flex items-center justify-center shrink-0">
                  {user.avatarInitials}
                </span>
                <span className="hidden sm:inline text-[12.5px] font-medium text-[var(--ocean-ink)] max-w-[110px] truncate">
                  {user.fullName}
                </span>
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 mt-2 w-[250px] rounded-[16px] bg-[var(--ocean-surface)] border border-[var(--ocean-border)] shadow-xl overflow-hidden z-40"
                >
                  <div className="px-4 py-3 bg-[var(--ocean-panel)] border-b border-[var(--ocean-border-subtle)]">
                    <p className="text-[13px] font-bold text-[var(--ocean-ink)] truncate">
                      {user.fullName}
                    </p>
                    <p
                      dir="ltr"
                      className="text-[11.5px] font-mono text-[var(--ocean-ink-muted)] text-right truncate mt-0.5"
                    >
                      {user.email}
                    </p>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/account/settings');
                      }}
                      className="w-full text-right px-3 py-2 rounded-[10px] text-[12.5px] text-[var(--ocean-ink-secondary)] hover:bg-[var(--ocean-hover)] hover:text-[var(--ocean-ink)] flex items-center gap-2 cursor-pointer"
                    >
                      <User className="w-4 h-4" />
                      <span>پروفایل و تنظیمات حساب</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        runBackendAction({
                          method: 'POST',
                          endpoint: '/api/v1/auth/logout',
                          operationLabelFa: 'خروج از حساب کاربری',
                        });
                      }}
                      className="w-full text-right px-3 py-2 rounded-[10px] text-[12.5px] font-medium text-[#A92B3A] dark:text-rose-300 hover:bg-[#FCEEEF] dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>خروج از حساب</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-3 sm:px-5 lg:px-6 py-5">
          {children ?? <Outlet />}
        </main>
      </div>

      <OceanToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
