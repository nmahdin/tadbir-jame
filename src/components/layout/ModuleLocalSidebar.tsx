import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  ChevronDown,
  Plus,
  Sliders,
} from 'lucide-react';
import type { TierFilteredModuleShell } from '../../core/navigation/moduleTierFilter';
import { getTierPresentation } from '../../core/templates/workspaceTemplates';
import { getDomainAccentForModule } from '../../core/theme/domainAccents';
import { renderNavIcon } from './navIcons';
import { OCEAN_ACCORDION_MOTION, SPRING_NAV_INDICATOR } from '../ui/motionPresets';
import { toPersianDigits } from '../../core/logic/platformRules';

export interface ModuleLocalSidebarProps {
  shell: TierFilteredModuleShell;
  workspaceId: string;
  workspaceName: string;
  onNavigate?: () => void;
  layoutScope?: string;
}

export const ModuleLocalSidebar: React.FC<ModuleLocalSidebarProps> = ({
  shell,
  workspaceId,
  onNavigate,
  layoutScope = 'desktop',
}) => {
  const accent = getDomainAccentForModule(shell.moduleKey);
  const tierMeta = getTierPresentation(shell.activeTier);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    shell.groups.forEach((group, idx) => {
      const containsActive = group.items.some((item) => item.to === shell.activeItemPath);
      initial[group.id] = shell.groups.length === 1 || containsActive || idx === 0;
    });
    return initial;
  });

  // Always ensure the group containing the active route opens smoothly when route changes
  useEffect(() => {
    const activeGroup = shell.groups.find((g) =>
      g.items.some((item) => item.to === shell.activeItemPath)
    );
    if (activeGroup) {
      setOpenGroups((prev) => (prev[activeGroup.id] ? prev : { ...prev, [activeGroup.id]: true }));
    }
  }, [shell.groups, shell.activeItemPath]);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 select-none">
      {/* Focused Active Module Header with Domain Color Accent */}
      <div className="px-3.5 pt-3.5 pb-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-10 h-10 rounded-[13px] ${accent.softBgClass} ${accent.textClass} flex items-center justify-center shrink-0`}
          >
            {renderNavIcon(shell.iconKey, 'w-[18px] h-[18px]')}
          </div>
          <div className="min-w-0">
            <h2 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] truncate leading-snug">
              {shell.titleFa}
            </h2>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate mt-0.5">
              {shell.subtitleFa}
            </p>
          </div>
        </div>

        {/* Single Clear Capsule Primary CTA tinted with Domain Accent */}
        <Link
          to={shell.primaryCta.to}
          onClick={onNavigate}
          className={`mt-3 w-full h-9.5 px-4 rounded-full ${accent.activeGradientClass} ${accent.activeShadowClass} text-white hover:brightness-105 flex items-center justify-center gap-1.5 text-[12.5px] font-semibold transition-all active:scale-[0.975]`}
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span className="truncate">{shell.primaryCta.label}</span>
        </Link>
      </div>

      {/* Organized Collapsible Submenu Groups with Domain-Colored Sliding Active Capsule */}
      <LayoutGroup id={`module-local-${layoutScope}-${shell.moduleKey}`}>
        <nav
          aria-label={`ناوبری ${shell.titleFa}`}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-3 pb-4 space-y-2 sidebar-scroll"
        >
          {shell.groups.map((group) => {
            const isSingleGroup = shell.groups.length === 1;
            const isOpen = isSingleGroup || Boolean(openGroups[group.id]);
            const hasActiveItem = group.items.some((item) => item.to === shell.activeItemPath);

            return (
              <div
                key={group.id}
                className="rounded-[14px] bg-[var(--tadbir-glass-subtle)]/75 p-1.5"
              >
                {!isSingleGroup && (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleGroup(group.id)}
                    className={`w-full px-3 py-1.5 rounded-full flex items-center justify-between gap-2 text-[12px] font-semibold transition-colors cursor-pointer ${
                      hasActiveItem
                        ? accent.textClass
                        : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]/75'
                    }`}
                  >
                    <span className="truncate">{group.label}</span>
                    <span className="flex items-center gap-1.5 shrink-0 text-[var(--tadbir-text-muted)]">
                      <span className="text-[10.5px] tabular-nums">
                        {toPersianDigits(group.items.length)}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>
                )}

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.ul
                      {...OCEAN_ACCORDION_MOTION}
                      className={`overflow-hidden space-y-1 ${!isSingleGroup ? 'pt-1' : ''}`}
                    >
                      {group.items.map((item) => {
                        const isActive = shell.activeItemPath === item.to;
                        return (
                          <li key={item.to}>
                            <Link
                              to={item.to}
                              onClick={onNavigate}
                              aria-current={isActive ? 'page' : undefined}
                              className={`relative flex items-center justify-between gap-2 px-3.5 py-2 rounded-full text-[12.5px] transition-colors duration-150 active:scale-[0.98] ${
                                isActive
                                  ? 'font-semibold text-white'
                                  : 'font-medium text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]/80'
                              }`}
                            >
                              {isActive && (
                                <motion.span
                                  layoutId="local-nav-active-capsule"
                                  transition={SPRING_NAV_INDICATOR}
                                  className={`absolute inset-0 rounded-full ${accent.activeGradientClass} ${accent.activeShadowClass}`}
                                />
                              )}
                              <span className="relative z-10 truncate">{item.label}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>
      </LayoutGroup>

      {/* Active Capability Tier Indicator Footer */}
      <div className="shrink-0 px-3 py-2.5 border-t border-[var(--tadbir-border-subtle)]/90 flex items-center justify-between gap-2 text-[11.5px]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`inline-block w-2 h-2 rounded-full shrink-0 ${
              shell.activeTier === 'simple'
                ? 'bg-emerald-500'
                : shell.activeTier === 'advanced'
                  ? 'bg-indigo-500'
                  : 'bg-[#2563EB]'
            }`}
          />
          <span className="font-semibold text-[var(--tadbir-text-secondary)] truncate">
            سطح {tierMeta.label}
          </span>
        </div>
        <Link
          to={`/workspaces/${workspaceId}?module=${encodeURIComponent(shell.moduleKey)}`}
          onClick={onNavigate}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--tadbir-primary-text)] hover:underline shrink-0"
        >
          <Sliders className="w-3 h-3" />
          <span>تنظیم سطح</span>
        </Link>
      </div>
    </div>
  );
};

