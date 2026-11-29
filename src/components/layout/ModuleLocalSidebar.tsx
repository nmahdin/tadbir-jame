import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  Home,
  Link2,
  X,
} from 'lucide-react';
import type { ActiveModuleShellModel } from '../../core/navigation/moduleShellRegistry';
import type { RegistryNavGroup, RegistryNavItem } from '../../core/navigation/navigationRegistry';
import type { Workspace } from '../../core/types';
import { getNavIcon } from './navIcons';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import { SOFT_SPRING } from '../ui/motionPresets';

interface ModuleLocalSidebarProps {
  shell: ActiveModuleShellModel;
  activeWorkspace: Workspace;
  isCollapsed: boolean;
  isMobile: boolean;
  activeGroupId: string | null;
  openGroups: Record<string, boolean>;
  flyoutGroupId: string | null;
  quickActionOpen: boolean;
  quickActionTriggerRef?: React.RefObject<HTMLDivElement | null>;
  onToggleGroup: (group: RegistryNavGroup, el?: HTMLElement | null) => void;
  onOpenGroupFlyout: (group: RegistryNavGroup, el: HTMLElement) => void;
  onScheduleFlyoutClose: () => void;
  onClearFlyout: () => void;
  onOpenQuickActionMenu: () => void;
  onPrimaryCtaClick: () => void;
  onNavItemClick: (item: RegistryNavItem) => void;
  onMobileClose?: () => void;
  onMobileSwitchToModules?: () => void;
}

/**
 * Level 3 — Reusable Active Module Local Navigation Shell
 * Displays ONLY the active module's task-grouped internal destinations (e.g., CRM pilot),
 * plus legitimate workspace-authorized cross-module shortcuts and clear back navigation.
 * Designed once so future modules (Finance, HRM, Projects, Inventory) adopt the exact same chrome.
 */
export const ModuleLocalSidebar: React.FC<ModuleLocalSidebarProps> = ({
  shell,
  activeWorkspace,
  isCollapsed,
  isMobile,
  activeGroupId,
  openGroups,
  flyoutGroupId,
  quickActionOpen,
  quickActionTriggerRef,
  onToggleGroup,
  onOpenGroupFlyout,
  onScheduleFlyoutClose,
  onClearFlyout,
  onOpenQuickActionMenu,
  onPrimaryCtaClick,
  onNavItemClick,
  onMobileClose,
  onMobileSwitchToModules,
}) => {
  const ModuleIcon = getNavIcon(shell.iconKey);
  const PrimaryCtaIcon = getNavIcon(shell.primaryCta.iconKey);

  return (
    <div
      data-testid={`module-local-sidebar-${shell.moduleKey}`}
      className={`floating-sidebar-rich flex flex-col h-full text-[#0F172A] dark:text-slate-100 overflow-hidden ${
        isMobile ? 'rounded-l-[26px]' : 'rounded-[26px]'
      }`}
    >
      {/* Level 1 Workspace Switcher + Mobile Close */}
      <div
        className={`min-h-[64px] py-2 flex items-center border-b border-[#E6ECF8] dark:border-white/10 shrink-0 ${
          isCollapsed ? 'justify-center px-1.5' : 'justify-between gap-1.5 px-2.5'
        }`}
      >
        <div className="min-w-0 flex-1">
          <WorkspaceSwitcher
            collapsed={isCollapsed}
            isMobile={isMobile}
            onAfterSelect={onMobileClose}
          />
        </div>

        {isMobile && onMobileClose && (
          <button
            type="button"
            onClick={onMobileClose}
            aria-label="بستن منوی ناوبری"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#EFF4FD] dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Active Module Identity Header + Back Navigation */}
      <div
        className={`border-b border-[#E6ECF8] dark:border-white/10 bg-[#F8FAFF]/80 dark:bg-white/[0.03] shrink-0 ${
          isCollapsed ? 'px-2 py-2.5 flex justify-center' : 'px-3 py-2.5 space-y-2'
        }`}
      >
        {isCollapsed ? (
          <Link
            to={shell.rootPath}
            title={`${shell.titleFa} — ${shell.subtitleFa}`}
            aria-label={shell.titleFa}
            className="w-10 h-10 rounded-2xl bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-300 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <ModuleIcon className="w-4.5 h-4.5" />
          </Link>
        ) : (
          <>
            {isMobile && onMobileSwitchToModules && (
              <button
                type="button"
                onClick={onMobileSwitchToModules}
                className="w-full min-h-[38px] px-2.5 rounded-xl bg-white dark:bg-white/8 border border-[#DCE5F5] dark:border-white/10 text-[12px] font-semibold text-[#2563EB] dark:text-blue-300 hover:bg-[#EFF6FF] dark:hover:bg-white/12 flex items-center justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">بازگشت به همه ماژول‌ها و فضای کاری</span>
                </span>
              </button>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8.5 h-8.5 rounded-xl bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-300 flex items-center justify-center shrink-0">
                  <ModuleIcon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-[#0F172A] dark:text-white truncate">
                    {shell.titleFa}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                    {shell.subtitleFa}
                  </p>
                </div>
              </div>
              {!isMobile && (
                <Link
                  to="/dashboard"
                  title="بازگشت به خانه فضای کاری"
                  aria-label="بازگشت به خانه فضای کاری"
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-[#64748B] dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-blue-300 hover:bg-[#EFF4FD] dark:hover:bg-white/10 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <Home className="w-4 h-4" />
                </Link>
              )}
            </div>
          </>
        )}
      </div>

      {/* Module-Scoped Primary Split CTA */}
      <div
        ref={!isMobile ? quickActionTriggerRef : undefined}
        className={`px-3 pt-3 pb-2 shrink-0 ${isCollapsed ? 'flex justify-center' : ''}`}
      >
        {isCollapsed ? (
          <button
            type="button"
            onClick={onOpenQuickActionMenu}
            title={shell.primaryCta.menuTitle}
            aria-label={shell.primaryCta.menuTitle}
            aria-expanded={quickActionOpen}
            aria-haspopup="menu"
            className="btn-brand-primary w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-150 active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <PrimaryCtaIcon className="w-4 h-4" />
          </button>
        ) : (
          <div className="flex items-stretch rounded-2xl overflow-hidden btn-brand-primary">
            <Link
              to={shell.primaryCta.to}
              onClick={onPrimaryCtaClick}
              className="flex-1 h-9.5 px-3 flex items-center justify-center gap-2 text-[12.5px] font-semibold whitespace-nowrap text-white hover:bg-white/10 transition-colors min-w-0"
            >
              <PrimaryCtaIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">{shell.primaryCta.label}</span>
            </Link>
            <button
              type="button"
              onClick={onOpenQuickActionMenu}
              aria-label={`اقدامات سریع ${shell.titleFa}`}
              aria-expanded={quickActionOpen}
              aria-haspopup="menu"
              title={shell.primaryCta.menuTitle}
              className="w-9 h-9.5 flex items-center justify-center border-r border-white/20 text-white/95 hover:bg-white/14 transition-colors cursor-pointer shrink-0"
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

      {/* Read-only Over-Quota Notice (Always preserved!) */}
      {!isCollapsed && activeWorkspace.status === 'read_only_over_quota' && (
        <div className="mx-3 mb-2 px-3 py-2 rounded-xl bg-amber-50/90 dark:bg-amber-500/12 border border-amber-200/80 dark:border-amber-500/30 flex items-start gap-2 shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
          <div className="min-w-0 text-[11px] leading-snug text-amber-900 dark:text-amber-200">
            <span className="font-semibold block">حالت فقط‌خواندنی (عبور از سهمیه)</span>
            <span className="opacity-85">داده‌ها محفوظ هستند؛ ثبت رکورد جدید محدود است.</span>
          </div>
        </div>
      )}

      {/* Focused Module Navigation (Strictly ONLY this module's destinations) */}
      <nav
        aria-label={`ناوبری داخلی ${shell.titleFa}`}
        className="sidebar-scroll flex-1 overflow-y-auto px-2.5 py-2 space-y-1.5"
      >
        {shell.groups.map((group) => {
          const GroupIcon = getNavIcon(group.iconKey);
          const isSingle = group.items.length === 1;
          const isGroupActive = activeGroupId === group.id;
          const isExpanded = Boolean(openGroups[group.id]);
          const isFlyoutOpen = flyoutGroupId === group.id;

          if (isSingle) {
            const singleItem = group.items[0];
            return (
              <NavLink
                key={group.id}
                to={singleItem.to}
                end={singleItem.end}
                onClick={() => onNavItemClick(singleItem)}
                title={isCollapsed ? singleItem.label : undefined}
                aria-label={isCollapsed ? singleItem.label : undefined}
                onMouseEnter={() => {
                  if (isCollapsed) onClearFlyout();
                }}
                className={({ isActive }) =>
                  `relative flex items-center gap-2.5 min-h-[40px] rounded-2xl px-2.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                    isCollapsed ? 'justify-center px-0' : ''
                  } ${
                    isActive
                      ? 'text-[#1D4ED8] dark:text-blue-200 font-semibold'
                      : 'text-[#334155] dark:text-slate-200/90 sidebar-nav-hover'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId={
                          isMobile ? 'module-local-active-mobile' : 'module-local-active'
                        }
                        transition={SOFT_SPRING}
                        className="absolute inset-0 rounded-2xl bg-[#EFF6FF] dark:bg-[#2563EB]/20 ring-1 ring-[#BFDBFE]/80 dark:ring-blue-400/30 pointer-events-none"
                      />
                    )}
                    <span
                      className={`relative z-10 w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[#2563EB] text-white shadow-[0_6px_14px_-6px_rgba(37,99,235,0.65)]'
                          : 'bg-[#EFF4FD] dark:bg-white/8 text-[#475569] dark:text-slate-300'
                      }`}
                    >
                      <GroupIcon className="w-[15px] h-[15px]" />
                    </span>
                    {!isCollapsed && (
                      <span className="relative z-10 truncate">{singleItem.label}</span>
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
                if (isCollapsed) onOpenGroupFlyout(group, e.currentTarget);
              }}
              onMouseLeave={() => {
                if (isCollapsed) onScheduleFlyoutClose();
              }}
            >
              <button
                type="button"
                onClick={(e) => onToggleGroup(group, e.currentTarget)}
                aria-expanded={isCollapsed ? isFlyoutOpen : isExpanded}
                aria-haspopup={isCollapsed ? 'menu' : undefined}
                aria-label={group.label}
                title={isCollapsed ? group.label : undefined}
                className={`relative w-full flex items-center min-h-[40px] rounded-2xl px-2.5 text-[12.5px] font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  isCollapsed ? 'justify-center px-0' : 'justify-between'
                } ${
                  isGroupActive || isFlyoutOpen
                    ? 'text-[#0F172A] bg-[#EFF4FD] dark:text-white dark:bg-white/10'
                    : 'text-[#334155] dark:text-slate-200/90 sidebar-nav-hover'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                      isGroupActive || isFlyoutOpen
                        ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-300'
                        : 'bg-[#EFF4FD] dark:bg-white/8 text-[#64748B] dark:text-slate-300'
                    }`}
                  >
                    <GroupIcon className="w-[15px] h-[15px]" />
                  </span>
                  {!isCollapsed && <span className="truncate">{group.label}</span>}
                </span>
                {!isCollapsed && (
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#94A3B8] dark:text-slate-400 transition-transform duration-200 shrink-0 ${
                      isExpanded ? 'rotate-180 text-[#2563EB] dark:text-blue-300' : ''
                    }`}
                  />
                )}
              </button>

              <AnimatePresence initial={false}>
                {!isCollapsed && isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="mr-4 pr-2.5 pl-0.5 py-0.5 space-y-0.5 border-r border-[#DCE5F5] dark:border-white/12">
                      {group.items.map((item) => (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.end}
                          onClick={() => onNavItemClick(item)}
                          className={({ isActive }) =>
                            `relative flex items-center justify-between gap-2 min-h-[36px] px-2.5 rounded-xl text-[12.5px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                              isActive
                                ? 'text-[#1D4ED8] dark:text-blue-200 font-semibold'
                                : 'text-[#475569] dark:text-slate-300/90 sidebar-nav-hover'
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive && (
                                <motion.span
                                  layoutId={
                                    isMobile ? 'module-local-active-mobile' : 'module-local-active'
                                  }
                                  transition={SOFT_SPRING}
                                  className="absolute inset-0 rounded-xl bg-[#EFF6FF] dark:bg-[#2563EB]/20 ring-1 ring-[#BFDBFE]/80 dark:ring-blue-400/30 pointer-events-none"
                                />
                              )}
                              <span className="relative z-10 flex items-center gap-2 min-w-0">
                                {isActive && (
                                  <span
                                    aria-hidden="true"
                                    className="w-1 h-3.5 rounded-full bg-[#2563EB] dark:bg-blue-400 shrink-0"
                                  />
                                )}
                                <span className="truncate">{item.label}</span>
                              </span>
                            </>
                          )}
                        </NavLink>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}

        {/* Authorized Cross-Module Relationships (Strictly gated by workspace activation & permission) */}
        {!isCollapsed && shell.crossModuleLinks.length > 0 && (
          <div className="pt-3 mt-2 border-t border-[#E6ECF8] dark:border-white/10 space-y-1">
            <p className="px-2.5 text-[10.5px] font-semibold text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
              <Link2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>پیوندهای مرتبط در این فضا</span>
            </p>
            <div className="space-y-0.5">
              {shell.crossModuleLinks.map((link) => {
                const CrossIcon = getNavIcon(link.iconKey);
                return (
                  <Link
                    key={link.id}
                    to={link.to}
                    onClick={onMobileClose}
                    title={link.description}
                    className="flex items-center gap-2 min-h-[34px] px-2.5 rounded-xl text-[12px] text-[#475569] dark:text-slate-300 hover:bg-[#EFF4FD] dark:hover:bg-white/8 hover:text-[#1D4ED8] dark:hover:text-blue-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  >
                    <CrossIcon className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400 shrink-0" />
                    <span className="truncate">{link.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>
    </div>
  );
};
