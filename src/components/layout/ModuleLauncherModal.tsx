import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Lock,
  Pin,
  PinOff,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { Organization, Workspace } from '../../core/types';
import {
  buildModuleLauncherModel,
  MAX_RAIL_PINNED_MODULES,
  MODULE_CAPABILITY_CATEGORIES,
  type ModuleCapabilityCategoryId,
  type ModuleLauncherFilterMode,
  type ModuleLauncherItem,
} from '../../core/navigation/moduleShellRegistry';
import { renderNavIcon } from './navIcons';
import { getDomainAccentByCategory } from '../../core/theme/domainAccents';
import { toPersianDigits } from '../../core/logic/platformRules';
import {
  COMMAND_PANEL_MOTION,
  OCEAN_DIALOG_BACKDROP_MOTION,
  SPRING_NAV_INDICATOR,
  STAGGER_CONTAINER_MOTION,
  STAGGER_ITEM_MOTION,
} from '../ui/motionPresets';
import { useDialogFocus } from '../ui/useDialogFocus';

export interface ModuleLauncherModalProps {
  open: boolean;
  onClose: () => void;
  pathname: string;
  activeWorkspace: Workspace;
  organizations: readonly Organization[];
  pinnedModuleKeys: readonly string[] | null;
  lastVisitedMap: Readonly<Record<string, string>>;
  onSelectDestination: (params: {
    to: string;
    targetShell?: 'workspace' | 'organization';
    targetOrganizationId?: string;
  }) => void;
  onTogglePin: (moduleKey: string) => void;
}

export const ModuleLauncherModal: React.FC<ModuleLauncherModalProps> = ({
  open,
  onClose,
  pathname,
  activeWorkspace,
  organizations,
  pinnedModuleKeys,
  lastVisitedMap,
  onSelectDestination,
  onTogglePin,
}) => {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<ModuleLauncherFilterMode>('available');
  const [activeCategory, setActiveCategory] = useState<ModuleCapabilityCategoryId | 'all'>('all');
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialogFocus({
    open,
    containerRef: dialogRef,
    onClose,
  });

  useEffect(() => {
    if (open) {
      setQuery('');
      setFilterMode('available');
      setActiveCategory('all');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const model = useMemo(
    () =>
      buildModuleLauncherModel({
        pathname,
        query,
        filterMode,
        activeWorkspace,
        organizations,
        pinnedModuleKeys,
        lastVisitedMap,
      }),
    [pathname, query, filterMode, activeWorkspace, organizations, pinnedModuleKeys, lastVisitedMap]
  );

  const visibleGroups = useMemo(() => {
    if (activeCategory === 'all' || query.trim().length > 0) return model.groups;
    return model.groups.filter((g) => g.category.id === activeCategory);
  }, [model.groups, activeCategory, query]);

  const handleOpenItem = (item: ModuleLauncherItem) => {
    if (item.canOpen && item.targetPath) {
      onSelectDestination({ to: item.targetPath, targetShell: 'workspace' });
      onClose();
      return;
    }
    if (item.actionPath) {
      onSelectDestination({
        to: item.actionPath,
        targetShell: item.actionTargetShell,
        targetOrganizationId: item.actionTargetOrganizationId,
      });
      onClose();
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-start justify-center p-4 sm:p-6 pt-[6vh] sm:pt-[7vh]">
          <motion.div
            {...OCEAN_DIALOG_BACKDROP_MOTION}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[3px]"
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="مرکز همه ماژول‌های فضای کاری"
            {...COMMAND_PANEL_MOTION}
            className="relative z-10 w-full max-w-4xl max-h-[84vh] flex flex-col rounded-[22px] ocean-modal-surface overflow-hidden"
          >
            {/* Header & Search */}
            <div className="px-6 pt-5 pb-4 border-b border-[var(--tadbir-border-subtle)]/70 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[17px] font-bold text-[var(--tadbir-text-primary)]">
                    همه ماژول‌های {activeWorkspace.name}
                  </h2>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                    {toPersianDigits(model.counts.active)} ماژول فعال · حداکثر{' '}
                    {toPersianDigits(MAX_RAIL_PINNED_MODULES)} ماژول قابل سنجاق در نوار کناری
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="بستن"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Search + Availability Switch */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[var(--tadbir-text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="جستجوی ماژول (مثلاً فاکتور، محصولات، انبار، خرید، مالی، CRM، پروژه...)"
                    className="w-full h-10 pr-10 pl-9 rounded-full bg-[var(--tadbir-glass-subtle)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--tadbir-focus-ring)] transition-all"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="پاک کردن جستجو"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="inline-flex items-center p-1 rounded-full bg-[var(--tadbir-glass-subtle)] shrink-0">
                  {(
                    [
                      { id: 'available', label: 'در دسترس', count: model.counts.availableTotal },
                      { id: 'active', label: 'فعال', count: model.counts.active },
                      { id: 'unavailable', label: 'محدود', count: model.counts.unavailableTotal },
                    ] as const
                  ).map((tab) => {
                    const selected = filterMode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilterMode(tab.id)}
                        className={`relative px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors tabular-nums cursor-pointer ${
                          selected
                            ? 'text-white font-semibold'
                            : 'text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)]'
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="launcher-availability-pill"
                            transition={SPRING_NAV_INDICATOR}
                            className="absolute inset-0 rounded-full bg-gradient-to-l from-[#2563EB] to-[#3B82F6] shadow-[0_2px_7px_-2px_rgba(37,99,235,0.26)]"
                          />
                        )}
                        <span className="relative z-10">
                          {tab.label} ({toPersianDigits(tab.count)})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Domain Filter Bar */}
              {!query.trim() && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('all')}
                    className={`relative px-3.5 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      activeCategory === 'all'
                        ? 'text-white font-semibold'
                        : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)]'
                    }`}
                  >
                    {activeCategory === 'all' && (
                      <motion.span
                        layoutId="launcher-domain-tab"
                        transition={SPRING_NAV_INDICATOR}
                        className="absolute inset-0 rounded-full bg-gradient-to-l from-[#2563EB] to-[#3B82F6] shadow-[0_2px_7px_-2px_rgba(37,99,235,0.26)]"
                      />
                    )}
                    <span className="relative z-10">همه حوزه‌ها</span>
                  </button>

                  {MODULE_CAPABILITY_CATEGORIES.map((cat) => {
                    const selected = activeCategory === cat.id;
                    const catAccent = getDomainAccentByCategory(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id)}
                        className={`relative px-3.5 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          selected
                            ? 'text-white font-semibold'
                            : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)]'
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="launcher-domain-tab"
                            transition={SPRING_NAV_INDICATOR}
                            className={`absolute inset-0 rounded-full ${catAccent.activeGradientClass} ${catAccent.activeShadowClass}`}
                          />
                        )}
                        <span className="relative z-10">{cat.labelFa}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modules Grid */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
              {visibleGroups.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-[14px] font-semibold text-[var(--tadbir-text-primary)]">
                    ماژولی با این مشخصات یافت نشد
                  </p>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
                    عبارت جستجو را تغییر دهید یا فیلتر دسترسی را روی «در دسترس» قرار دهید.
                  </p>
                </div>
              ) : (
                visibleGroups.map((group) => (
                  <section key={group.category.id}>
                    <div className="flex items-baseline justify-between gap-2 mb-3">
                      <div>
                        <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)]">
                          {group.category.labelFa}
                        </h3>
                        <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                          {group.category.descriptionFa}
                        </p>
                      </div>
                      <span className="text-[11px] font-medium text-[var(--tadbir-text-muted)] tabular-nums">
                        {toPersianDigits(group.items.length)} ماژول
                      </span>
                    </div>

                    <motion.div
                      variants={STAGGER_CONTAINER_MOTION}
                      initial="hidden"
                      animate="visible"
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
                    >
                      {group.items.map((item) => {
                        const cardAccent = getDomainAccentByCategory(group.category.id);
                        return (
                        <motion.div
                          key={item.moduleKey}
                          variants={STAGGER_ITEM_MOTION}
                          className={`group relative rounded-[14px] p-3.5 transition-all duration-200 ${
                            item.isActiveRoute
                              ? `${cardAccent.softBgClass} ring-1 ${cardAccent.activeRingClass}`
                              : item.canOpen
                                ? 'bg-[var(--tadbir-glass-subtle)]/75 hover:bg-[var(--tadbir-surface)] hover:-translate-y-0.5 hover:shadow-[var(--tadbir-shadow-card)]'
                                : 'bg-[var(--tadbir-surface-subtle)]/70 opacity-80'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenItem(item)}
                              disabled={!item.canOpen && !item.actionPath}
                              className="flex items-start gap-3 text-right flex-1 min-w-0 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <div
                                className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 transition-all ${
                                  item.isActiveRoute
                                    ? `${cardAccent.activeGradientClass} text-white shadow-xs`
                                    : item.canOpen
                                      ? `${cardAccent.softBgClass} ${cardAccent.textClass} ${cardAccent.hoverSoftBgClass}`
                                      : 'bg-[var(--tadbir-surface-disabled)] text-[var(--tadbir-text-muted)]'
                                }`}
                              >
                                {item.canOpen ? (
                                  renderNavIcon(item.iconKey, 'w-[18px] h-[18px]')
                                ) : (
                                  <Lock className="w-4 h-4" />
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[13px] font-bold text-[var(--tadbir-text-primary)] truncate">
                                    {item.titleFa}
                                  </span>
                                </div>
                                <p className="text-[11.5px] text-[var(--tadbir-text-muted)] line-clamp-2 mt-0.5 leading-relaxed">
                                  {item.summary}
                                </p>
                              </div>
                            </button>

                            {item.canPin && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onTogglePin(item.moduleKey);
                                }}
                                title={item.isPinned ? 'حذف از نوار سریع' : 'سنجاق در نوار سریع'}
                                aria-label={item.isPinned ? `حذف سنجاق ${item.titleFa}` : `سنجاق ${item.titleFa}`}
                                className={`w-7.5 h-7.5 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                                  item.isPinned
                                    ? 'bg-gradient-to-l from-[#2563EB] to-[#3B82F6] text-white shadow-xs'
                                    : 'text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] opacity-60 group-hover:opacity-100'
                                }`}
                              >
                                {item.isPinned ? (
                                  <PinOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Pin className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>

                          {!item.canOpen && item.actionLabelFa && item.actionPath && (
                            <div className="mt-2.5 pt-2 border-t border-[var(--tadbir-border-subtle)] flex items-center justify-between text-[11.5px]">
                              <span className="text-[var(--tadbir-text-muted)]">{item.statusLabelFa}</span>
                              <button
                                type="button"
                                onClick={() => handleOpenItem(item)}
                                className="inline-flex items-center gap-1 font-semibold text-[var(--tadbir-primary-text)] hover:underline"
                              >
                                <span>{item.actionLabelFa}</span>
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </motion.div>
                        );
                      })}
                    </motion.div>
                  </section>
                ))
              )}
            </div>

            {/* Footer */}
            {model.canManageModules && (
              <div className="px-5 py-3 border-t border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/70 flex items-center justify-between gap-3 text-[12px]">
                <span className="inline-flex items-center gap-1.5 text-[var(--tadbir-text-muted)]">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                  برای دسترسی یک‌کلیکی، ماژول‌های پرکاربرد را در نوار سمت راست سنجاق کنید.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSelectDestination({ to: `/workspaces/${activeWorkspace.id}`, targetShell: 'workspace' });
                    onClose();
                  }}
                  className="font-semibold text-[var(--tadbir-primary-text)] hover:underline shrink-0"
                >
                  تنظیمات ماژول‌های فضا
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
