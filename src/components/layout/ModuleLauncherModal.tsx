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

const DOMAIN_ICON_TONES: Record<
  ModuleCapabilityCategoryId,
  {
    well: string;
    activeWell: string;
  }
> = {
  commerce: {
    well: 'bg-blue-500/12 text-blue-600 group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-500/18 dark:text-blue-400 dark:group-hover:bg-blue-500 dark:group-hover:text-white',
    activeWell: 'bg-blue-600 text-white shadow-[0_4px_14px_-4px_rgba(37,99,235,0.45)] dark:bg-blue-500',
  },
  operations_finance: {
    well: 'bg-teal-500/12 text-teal-600 group-hover:bg-teal-600 group-hover:text-white dark:bg-teal-500/18 dark:text-teal-400 dark:group-hover:bg-teal-500 dark:group-hover:text-white',
    activeWell: 'bg-teal-600 text-white shadow-[0_4px_14px_-4px_rgba(13,148,136,0.45)] dark:bg-teal-500',
  },
  customers_growth: {
    well: 'bg-violet-500/12 text-violet-600 group-hover:bg-violet-600 group-hover:text-white dark:bg-violet-500/18 dark:text-violet-400 dark:group-hover:bg-violet-500 dark:group-hover:text-white',
    activeWell: 'bg-violet-600 text-white shadow-[0_4px_14px_-4px_rgba(124,58,237,0.45)] dark:bg-violet-500',
  },
  planning: {
    well: 'bg-amber-500/14 text-amber-600 group-hover:bg-amber-500 group-hover:text-white dark:bg-amber-500/18 dark:text-amber-400 dark:group-hover:bg-amber-500 dark:group-hover:text-white',
    activeWell: 'bg-amber-500 text-white shadow-[0_4px_14px_-4px_rgba(245,158,11,0.45)]',
  },
  knowledge_content: {
    well: 'bg-rose-500/12 text-rose-600 group-hover:bg-rose-600 group-hover:text-white dark:bg-rose-500/18 dark:text-rose-400 dark:group-hover:bg-rose-500 dark:group-hover:text-white',
    activeWell: 'bg-rose-600 text-white shadow-[0_4px_14px_-4px_rgba(225,29,72,0.45)] dark:bg-rose-500',
  },
};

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
        <div
          dir="rtl"
          className="fixed inset-0 z-[90] flex items-start justify-center p-4 sm:p-6 pt-[6vh] sm:pt-[7vh]"
        >
          <motion.div
            {...OCEAN_DIALOG_BACKDROP_MOTION}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/35 dark:bg-black/65 backdrop-blur-[4px]"
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="مرکز همه ماژول‌های فضای کاری"
            {...COMMAND_PANEL_MOTION}
            className="relative z-10 w-full max-w-4xl max-h-[84vh] flex flex-col rounded-[24px] bg-white/97 dark:bg-[#111520]/96 text-[#18181B] dark:text-slate-100 backdrop-blur-2xl border border-slate-200/85 dark:border-white/10 shadow-[0_28px_72px_-18px_rgba(15,23,42,0.22)] dark:shadow-[0_28px_72px_-18px_rgba(0,0,0,0.72)] overflow-hidden"
          >
            {/* Header & Search */}
            <div className="px-6 pt-5 pb-4 border-b border-slate-200/75 dark:border-white/10 space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[17px] font-bold text-[#18181B] dark:text-white">
                    همه ماژول‌های {activeWorkspace.name}
                  </h2>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {toPersianDigits(model.counts.active)} ماژول فعال · حداکثر{' '}
                    {toPersianDigits(MAX_RAIL_PINNED_MODULES)} ماژول قابل سنجاق در نوار کناری
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="بستن"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:text-[#18181B] hover:bg-slate-900/[0.06] dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 transition-all active:scale-90 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Search + Availability Switch */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 dark:text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="جستجوی ماژول (مثلاً فاکتور، محصولات، انبار، خرید، مالی، CRM، پروژه...)"
                    className="w-full h-10 pr-10 pl-9 rounded-[12px] bg-slate-100/85 dark:bg-white/[0.06] border border-slate-200/85 dark:border-white/10 text-[13px] text-[#18181B] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#18181B]/35 focus:bg-white dark:focus:border-white/30 dark:focus:bg-white/[0.09] transition-all"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="پاک کردن جستجو"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#18181B] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="inline-flex items-center p-1 rounded-full bg-slate-100/90 dark:bg-white/[0.06] border border-slate-200/75 dark:border-white/10 shrink-0">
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
                            ? 'text-white dark:text-[#111318] font-semibold'
                            : 'text-slate-600 hover:text-[#18181B] dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="launcher-availability-pill"
                            transition={SPRING_NAV_INDICATOR}
                            className="absolute inset-0 rounded-full bg-[#18181B] dark:bg-white shadow-xs"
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

              {/* Domain Filter Bar — Monochrome Charcoal in Light / Crisp White in Dark */}
              {!query.trim() && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('all')}
                    className={`relative px-3.5 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      activeCategory === 'all'
                        ? 'text-white dark:text-[#111318] font-semibold'
                        : 'text-slate-600 hover:text-[#18181B] hover:bg-slate-900/[0.05] dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    {activeCategory === 'all' && (
                      <motion.span
                        layoutId="launcher-domain-tab"
                        transition={SPRING_NAV_INDICATOR}
                        className="absolute inset-0 rounded-full bg-[#18181B] dark:bg-white shadow-xs"
                      />
                    )}
                    <span className="relative z-10">همه حوزه‌ها</span>
                  </button>

                  {MODULE_CAPABILITY_CATEGORIES.map((cat) => {
                    const selected = activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id)}
                        className={`relative px-3.5 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          selected
                            ? 'text-white dark:text-[#111318] font-semibold'
                            : 'text-slate-600 hover:text-[#18181B] hover:bg-slate-900/[0.05] dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.08]'
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="launcher-domain-tab"
                            transition={SPRING_NAV_INDICATOR}
                            className="absolute inset-0 rounded-full bg-[#18181B] dark:bg-white shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{cat.labelFa}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modules Grid — Adaptive Light/Dark Monochrome Cards with Domain-Colored Icons */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6 sidebar-scroll">
              {visibleGroups.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-[14px] font-semibold text-[#18181B] dark:text-white">
                    ماژولی با این مشخصات یافت نشد
                  </p>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-1">
                    عبارت جستجو را تغییر دهید یا فیلتر دسترسی را روی «در دسترس» قرار دهید.
                  </p>
                </div>
              ) : (
                visibleGroups.map((group) => (
                  <section key={group.category.id}>
                    <div className="flex items-baseline justify-between gap-2 mb-3">
                      <div>
                        <h3 className="text-[13.5px] font-bold text-[#18181B] dark:text-white">
                          {group.category.labelFa}
                        </h3>
                        <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                          {group.category.descriptionFa}
                        </p>
                      </div>
                      <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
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
                        const iconTone =
                          DOMAIN_ICON_TONES[group.category.id] ?? DOMAIN_ICON_TONES.commerce;
                        return (
                          <motion.div
                            key={item.moduleKey}
                            variants={STAGGER_ITEM_MOTION}
                            className={`group relative rounded-[15px] p-3.5 transition-all duration-200 ${
                              item.isActiveRoute
                                ? 'bg-slate-900/[0.045] ring-1 ring-[#18181B]/25 border border-[#18181B]/15 dark:bg-white/[0.1] dark:ring-white/30 dark:border-white/15'
                                : item.canOpen
                                  ? 'bg-slate-50/85 hover:bg-slate-100/90 hover:-translate-y-0.5 border border-slate-200/70 hover:border-slate-300/90 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:border-white/[0.07] dark:hover:border-white/15'
                                  : 'bg-slate-50/50 border border-slate-200/50 dark:bg-white/[0.025] dark:border-white/[0.04] opacity-70'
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
                                  className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 transition-all duration-200 ${
                                    item.isActiveRoute
                                      ? iconTone.activeWell
                                      : item.canOpen
                                        ? iconTone.well
                                        : 'bg-slate-200/70 text-slate-400 dark:bg-white/[0.06] dark:text-slate-500'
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
                                    <span className="text-[13px] font-bold text-[#18181B] dark:text-white truncate">
                                      {item.titleFa}
                                    </span>
                                  </div>
                                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-relaxed">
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
                                  className={`w-7.5 h-7.5 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer active:scale-90 ${
                                    item.isPinned
                                      ? 'bg-[#18181B] text-white dark:bg-white dark:text-[#111318] shadow-xs'
                                      : 'text-slate-400 hover:text-[#18181B] hover:bg-slate-900/[0.07] dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 opacity-70 group-hover:opacity-100'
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
                              <div className="mt-2.5 pt-2 border-t border-slate-200/75 dark:border-white/8 flex items-center justify-between text-[11.5px]">
                                <span className="text-slate-500 dark:text-slate-400">{item.statusLabelFa}</span>
                                <button
                                  type="button"
                                  onClick={() => handleOpenItem(item)}
                                  className="inline-flex items-center gap-1 font-semibold text-[#18181B] dark:text-white hover:underline cursor-pointer"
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
              <div className="px-5 py-3 border-t border-slate-200/75 dark:border-white/10 bg-slate-50/85 dark:bg-white/[0.03] flex items-center justify-between gap-3 text-[12px]">
                <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <Sparkles className="w-3.5 h-3.5 text-[#18181B] dark:text-white" />
                  برای دسترسی یک‌کلیکی، ماژول‌های پرکاربرد را در نوار سمت راست سنجاق کنید.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSelectDestination({ to: `/workspaces/${activeWorkspace.id}`, targetShell: 'workspace' });
                    onClose();
                  }}
                  className="px-3.5 py-1.5 rounded-[10px] bg-[#18181B] text-white hover:bg-[#27272A] dark:bg-white dark:text-[#111318] dark:hover:bg-slate-200 font-semibold text-[11.5px] transition-colors shrink-0 cursor-pointer"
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
