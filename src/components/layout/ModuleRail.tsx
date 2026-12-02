import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  ChevronLeft,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  Plus,
  Settings,
} from 'lucide-react';
import type { Workspace } from '../../core/types';
import {
  resolveActiveModuleShell,
  type ActiveModuleShellModel,
  type ModuleRailItem,
  type ModuleRailModel,
} from '../../core/navigation/moduleShellRegistry';
import { getDomainAccentForModule } from '../../core/theme/domainAccents';
import { renderNavIcon } from './navIcons';
import { OceanHubLogo } from './OceanHubLogo';
import { Tooltip } from '../ui/Tooltip';
import { OCEAN_POPOVER_MOTION, SPRING_NAV_INDICATOR } from '../ui/motionPresets';
import { toPersianDigits } from '../../core/logic/platformRules';

export interface ModuleRailProps {
  model: ModuleRailModel;
  activeWorkspace: Workspace;
  sidebarCollapsed: boolean;
  launcherOpen?: boolean;
  onOpenLauncher: () => void;
  onNavigate?: () => void;
  pendingInboxCount?: number;
  currentPathname?: string;
}

interface HoveredModuleState {
  item: ModuleRailItem;
  anchorTop: number;
  anchorLeft: number;
}

const DEFAULT_ACTIVE_CAPSULE =
  'absolute inset-0 rounded-full bg-gradient-to-br from-[#2563EB] to-[#3B82F6] shadow-[0_2px_7px_-2px_rgba(37,99,235,0.3)]';

export const ModuleRail: React.FC<ModuleRailProps> = ({
  model,
  activeWorkspace,
  sidebarCollapsed,
  launcherOpen = false,
  onOpenLauncher,
  onNavigate,
  pendingInboxCount = 0,
  currentPathname = '',
}) => {
  const isMainHomeActive = currentPathname === '/';
  const isDashboardActive = currentPathname === '/dashboard';
  const isInboxActive = currentPathname === '/inbox';
  const isAccountActive = currentPathname.startsWith('/account');

  const [hoveredModule, setHoveredModule] = useState<HoveredModuleState | null>(null);
  const [measuredFlyoutHeight, setMeasuredFlyoutHeight] = useState<number | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);

  const cancelOpenTimer = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  };

  const cancelCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleCloseFlyout = () => {
    cancelOpenTimer();
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setHoveredModule(null);
    }, 150);
  };

  useEffect(() => {
    if (!sidebarCollapsed) {
      cancelOpenTimer();
      setHoveredModule(null);
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    cancelOpenTimer();
    setHoveredModule(null);
  }, [currentPathname]);

  useEffect(
    () => () => {
      cancelOpenTimer();
      cancelCloseTimer();
    },
    []
  );

  const hoveredShell: ActiveModuleShellModel | null = useMemo(() => {
    if (!hoveredModule || !sidebarCollapsed) return null;
    return resolveActiveModuleShell({
      pathname: hoveredModule.item.rootPath,
      activeWorkspace,
    });
  }, [hoveredModule, sidebarCollapsed, activeWorkspace]);

  const handleModuleMouseEnter = (
    item: ModuleRailItem,
    e: React.MouseEvent<HTMLElement>
  ) => {
    if (!sidebarCollapsed) return;
    cancelCloseTimer();
    cancelOpenTimer();
    const rect = e.currentTarget.getBoundingClientRect();
    openTimerRef.current = window.setTimeout(() => {
      setHoveredModule({
        item,
        anchorTop: rect.top,
        anchorLeft: rect.left,
      });
    }, 200);
  };

  const renderModuleLink = (item: ModuleRailItem, isTransient = false) => {
    const accent = getDomainAccentForModule(item.moduleKey);
    const linkEl = (
      <Link
        key={item.moduleKey}
        to={item.targetPath}
        onClick={() => {
          cancelOpenTimer();
          setHoveredModule(null);
          onNavigate?.();
        }}
        onMouseEnter={(e) => handleModuleMouseEnter(item, e)}
        onMouseLeave={scheduleCloseFlyout}
        aria-label={item.titleFa}
        aria-current={item.isActive ? 'page' : undefined}
        className={`group relative w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-150 active:scale-95 ${
          item.isActive
            ? 'text-white'
            : `${accent.textClass} opacity-80 hover:opacity-100 hover:${accent.softBgClass}`
        }`}
      >
        {item.isActive && (
          <motion.span
            layoutId="rail-active-capsule"
            transition={SPRING_NAV_INDICATOR}
            className={`absolute inset-0 rounded-full ${accent.activeGradientClass} ${accent.activeShadowClass}`}
          />
        )}
        <span className="relative z-10 transition-transform duration-150 group-hover:scale-105">
          {renderNavIcon(item.iconKey, 'w-[18px] h-[18px]')}
        </span>
      </Link>
    );

    if (sidebarCollapsed) {
      return <React.Fragment key={item.moduleKey}>{linkEl}</React.Fragment>;
    }

    return (
      <Tooltip
        key={item.moduleKey}
        content={isTransient ? `${item.titleFa} (فعال)` : item.titleFa}
        side="left"
      >
        {linkEl}
      </Tooltip>
    );
  };

  // Measure actual flyout height after render so viewport clamping is pixel-exact
  useLayoutEffect(() => {
    if (!sidebarCollapsed || !hoveredModule || !hoveredShell || !flyoutRef.current) {
      setMeasuredFlyoutHeight(null);
      return;
    }
    const margin = 12;
    const viewportH = window.innerHeight;
    const naturalHeight = flyoutRef.current.scrollHeight;
    const clampedHeight = Math.min(naturalHeight, viewportH - margin * 2);
    setMeasuredFlyoutHeight((prev) =>
      prev !== null && Math.abs(prev - clampedHeight) <= 1 ? prev : clampedHeight
    );
  }, [sidebarCollapsed, hoveredModule?.item.moduleKey, hoveredShell]);

  // Clamp hover flyout vertically so it NEVER overflows top or bottom of viewport
  const flyoutPosition = useMemo(() => {
    if (!hoveredModule || !hoveredShell || typeof window === 'undefined') return null;
    const panelWidth = 268;
    const margin = 12;
    const viewportH = window.innerHeight;
    const maxViewportHeight = Math.max(220, viewportH - margin * 2);
    const totalItems = hoveredShell.groups.reduce((sum, g) => sum + g.items.length, 0);
    const groupHeaders = hoveredShell.groups.length > 1 ? hoveredShell.groups.length : 0;
    const estimatedHeight = Math.min(
      maxViewportHeight,
      138 + groupHeaders * 24 + totalItems * 38
    );
    const effectiveHeight =
      measuredFlyoutHeight !== null
        ? Math.min(measuredFlyoutHeight, maxViewportHeight)
        : estimatedHeight;
    const left = Math.max(margin, hoveredModule.anchorLeft - panelWidth - 14);
    const top = Math.max(
      margin,
      Math.min(hoveredModule.anchorTop - 10, viewportH - effectiveHeight - margin)
    );
    const maxHeight = Math.max(200, viewportH - top - margin);
    return { top, left, width: panelWidth, maxHeight };
  }, [hoveredModule, hoveredShell, measuredFlyoutHeight]);

  return (
    <>
      <LayoutGroup id="oceanhub-module-rail">
        <aside
          aria-label="نوار سریع ماژول‌ها"
          className="hidden lg:flex flex-col items-center w-[64px] fixed top-3 bottom-3 right-3 z-40 py-3 px-2 rounded-[26px] bg-[var(--tadbir-glass-surface)] backdrop-blur-2xl border border-[var(--tadbir-glass-border)] shadow-[0_8px_24px_-12px_rgba(15,23,42,0.12)] select-none"
        >
          {/* OceanHub Custom SVG Logo -> Main Home (/) */}
          <Tooltip content="صفحه اصلی OceanHub" side="left">
            <Link
              to="/"
              onClick={onNavigate}
              aria-label="صفحه اصلی OceanHub"
              aria-current={isMainHomeActive ? 'page' : undefined}
              className={`group relative w-11 h-11 rounded-full flex items-center justify-center mb-2 transition-colors duration-150 active:scale-95 ${
                isMainHomeActive
                  ? 'text-white'
                  : 'text-[var(--tadbir-primary-text)] bg-[var(--tadbir-primary-subtle)]/85 hover:bg-[var(--tadbir-primary-subtle)]'
              }`}
            >
              {isMainHomeActive && (
                <motion.span
                  layoutId="rail-active-capsule"
                  transition={SPRING_NAV_INDICATOR}
                  className={DEFAULT_ACTIVE_CAPSULE}
                />
              )}
              <OceanHubLogo className="relative z-10 w-[23px] h-[23px] transition-transform duration-200 group-hover:scale-105" />
            </Link>
          </Tooltip>

          {/* THE SINGLE Canonical All-Modules Launcher Button — Hollow Icon (Black in Light / White in Dark), Filled when Open */}
          <Tooltip
            content={`فهرست همه ماژول‌ها (${toPersianDigits(model.totalActiveModules)} فعال)`}
            side="left"
          >
            <button
              type="button"
              onClick={onOpenLauncher}
              aria-label="باز کردن فهرست همه ماژول‌ها"
              aria-pressed={launcherOpen}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-150 hover:scale-[1.04] active:scale-95 cursor-pointer mb-2.5 ${
                launcherOpen
                  ? 'bg-[#18181B] text-white dark:bg-white dark:text-[#0F1115] shadow-[0_3px_10px_-3px_rgba(0,0,0,0.3)]'
                  : 'bg-transparent text-[#18181B] hover:bg-slate-900/[0.06] dark:text-white dark:hover:bg-white/[0.1]'
              }`}
            >
              <LayoutGrid className="w-[18px] h-[18px]" />
            </button>
          </Tooltip>

          <div className="w-6 h-px bg-[var(--tadbir-border)]/75 mb-2.5" />

          {/* Pinned Modules with Multi-Hue Accents & Hover Submenu Flyout when Collapsed */}
          <nav
            aria-label="ماژول‌های سنجاق‌شده"
            className="flex-1 flex flex-col items-center gap-1.5 w-full overflow-y-auto no-scrollbar py-0.5"
          >
            {model.pinnedModules.map((item) => renderModuleLink(item, false))}

            {model.transientActiveModule && (
              <>
                <div className="w-5 h-px bg-[var(--tadbir-border)]/75 my-1" />
                {renderModuleLink(model.transientActiveModule, true)}
              </>
            )}
          </nav>

          {/* Bottom Utility Dock (Shares the same sliding active capsule) */}
          <div className="pt-2.5 mt-2 border-t border-[var(--tadbir-border)]/75 flex flex-col items-center gap-1.5 w-full">
            <Tooltip content={`خانه فضای کاری · ${model.workspaceName}`} side="left">
              <Link
                to="/dashboard"
                onClick={onNavigate}
                aria-label="خانه فضای کاری"
                aria-current={isDashboardActive ? 'page' : undefined}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-150 active:scale-95 ${
                  isDashboardActive
                    ? 'text-white'
                    : 'text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]/85'
                }`}
              >
                {isDashboardActive && (
                  <motion.span
                    layoutId="rail-active-capsule"
                    transition={SPRING_NAV_INDICATOR}
                    className={DEFAULT_ACTIVE_CAPSULE}
                  />
                )}
                <LayoutDashboard className="relative z-10 w-[18px] h-[18px]" />
              </Link>
            </Tooltip>

            <Tooltip content="کارتابل اقدامات و دعوت‌ها" side="left">
              <Link
                to="/inbox"
                onClick={onNavigate}
                aria-label="کارتابل اقدامات"
                aria-current={isInboxActive ? 'page' : undefined}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-150 active:scale-95 ${
                  isInboxActive
                    ? 'text-white'
                    : 'text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]/85'
                }`}
              >
                {isInboxActive && (
                  <motion.span
                    layoutId="rail-active-capsule"
                    transition={SPRING_NAV_INDICATOR}
                    className={DEFAULT_ACTIVE_CAPSULE}
                  />
                )}
                <Inbox className="relative z-10 w-[18px] h-[18px]" />
                {pendingInboxCount > 0 && (
                  <span className="absolute -top-0.5 -left-0.5 z-20 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--tadbir-error-icon)] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {toPersianDigits(pendingInboxCount)}
                  </span>
                )}
              </Link>
            </Tooltip>

            <Tooltip content="تنظیمات حساب و ظاهر" side="left">
              <Link
                to="/account/settings"
                onClick={onNavigate}
                aria-label="تنظیمات حساب"
                aria-current={isAccountActive ? 'page' : undefined}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-150 active:scale-95 ${
                  isAccountActive
                    ? 'text-white'
                    : 'text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]/85'
                }`}
              >
                {isAccountActive && (
                  <motion.span
                    layoutId="rail-active-capsule"
                    transition={SPRING_NAV_INDICATOR}
                    className={DEFAULT_ACTIVE_CAPSULE}
                  />
                )}
                <Settings className="relative z-10 w-[18px] h-[18px]" />
              </Link>
            </Tooltip>
          </div>
        </aside>
      </LayoutGroup>

      {/* Portal-rendered Frosted Hover Flyout Submenu when Sidebar is Collapsed */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {sidebarCollapsed && hoveredModule && hoveredShell && flyoutPosition && (
              <motion.div
                ref={flyoutRef}
                key={`rail-flyout-${hoveredModule.item.moduleKey}`}
                {...OCEAN_POPOVER_MOTION}
                dir="rtl"
                onMouseEnter={cancelCloseTimer}
                onMouseLeave={scheduleCloseFlyout}
                style={{
                  position: 'fixed',
                  top: flyoutPosition.top,
                  left: flyoutPosition.left,
                  width: flyoutPosition.width,
                  maxHeight: flyoutPosition.maxHeight,
                  zIndex: 75,
                }}
                className="rounded-[20px] ocean-glass-overlay overflow-hidden flex flex-col"
              >
                {(() => {
                  const accent = getDomainAccentForModule(hoveredShell.moduleKey);
                  return (
                    <>
                      {/* Module Header */}
                      <div className="px-4 py-3.5 border-b border-[var(--tadbir-border-subtle)]/90 space-y-2.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-9 h-9 rounded-[11px] ${accent.softBgClass} ${accent.textClass} flex items-center justify-center shrink-0`}
                          >
                            {renderNavIcon(hoveredShell.iconKey, 'w-[18px] h-[18px]')}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] truncate">
                              {hoveredShell.titleFa}
                            </p>
                            <p className="text-[11px] text-[var(--tadbir-text-muted)] truncate">
                              {hoveredShell.subtitleFa}
                            </p>
                          </div>
                        </div>

                        <Link
                          to={hoveredShell.primaryCta.to}
                          onClick={() => {
                            setHoveredModule(null);
                            onNavigate?.();
                          }}
                          className={`w-full h-8.5 px-3.5 rounded-full ${accent.activeGradientClass} ${accent.activeShadowClass} text-white text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-all hover:brightness-105 active:scale-[0.98]`}
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{hoveredShell.primaryCta.label}</span>
                        </Link>
                      </div>

                      {/* Submenu Links */}
                      <div className="overflow-y-auto p-2.5 space-y-2.5 sidebar-scroll">
                        {hoveredShell.groups.map((group) => (
                          <div key={group.id} className="space-y-1">
                            {hoveredShell.groups.length > 1 && (
                              <div className="px-2.5 text-[10.5px] font-bold text-[var(--tadbir-text-muted)]">
                                {group.label}
                              </div>
                            )}
                            <ul className="space-y-0.5">
                              {group.items.map((sub) => {
                                const isActiveSub = currentPathname === sub.to;
                                return (
                                  <li key={sub.to}>
                                    <Link
                                      to={sub.to}
                                      onClick={() => {
                                        setHoveredModule(null);
                                        onNavigate?.();
                                      }}
                                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-full text-[12.5px] transition-colors ${
                                        isActiveSub
                                          ? `${accent.activeGradientClass} text-white font-semibold ${accent.activeShadowClass}`
                                          : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] font-medium'
                                      }`}
                                    >
                                      <span className="truncate">{sub.label}</span>
                                      <ChevronLeft
                                        className={`w-3.5 h-3.5 shrink-0 ${
                                          isActiveSub ? 'text-white/90' : 'opacity-40'
                                        }`}
                                      />
                                    </Link>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
