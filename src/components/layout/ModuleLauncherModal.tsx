import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Pin,
  Power,
  Search,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { getNavIcon } from './navIcons';
import {
  buildModuleLauncherModel,
  MAX_RAIL_PINNED_MODULES,
  type ModuleLauncherFilterMode,
  type ModuleLauncherItem,
} from '../../core/navigation/moduleShellRegistry';
import type { Organization, RegisteredModule, Workspace } from '../../core/types';
import { toPersianDigits } from '../../core/logic/platformRules';

interface ModuleLauncherModalProps {
  open: boolean;
  onClose: () => void;
  pathname: string;
  activeWorkspace: Workspace;
  organizations: readonly Organization[];
  registeredModules: readonly RegisteredModule[];
  pinnedModuleKeys: readonly string[] | null;
  lastVisitedMap: Readonly<Record<string, string>>;
  onSelectModule: (item: ModuleLauncherItem) => void;
  onTogglePin: (moduleKey: string) => void;
  onOpenManageConsole: () => void;
  onNavigateAction: (item: ModuleLauncherItem) => void;
}

/**
 * Level 2 — Unified All Modules Launcher
 * Single module-discovery dialog inside the Workspace environment.
 * Reuses centralized permissions, activation, and subscription entitlements.
 * Never exposes clickable destinations for restricted, inactive, or locked modules.
 */
export const ModuleLauncherModal: React.FC<ModuleLauncherModalProps> = ({
  open,
  onClose,
  pathname,
  activeWorkspace,
  organizations,
  registeredModules,
  pinnedModuleKeys,
  lastVisitedMap,
  onSelectModule,
  onTogglePin,
  onOpenManageConsole,
  onNavigateAction,
}) => {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<ModuleLauncherFilterMode>('available');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setFilterMode('available');
      const t = window.setTimeout(() => inputRef.current?.focus(), 35);
      return () => window.clearTimeout(t);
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
        registeredModules,
        pinnedModuleKeys,
        lastVisitedMap,
      }),
    [
      pathname,
      query,
      filterMode,
      activeWorkspace,
      organizations,
      registeredModules,
      pinnedModuleKeys,
      lastVisitedMap,
    ]
  );

  const pinnedActiveCount = useMemo(() => {
    const activeModel = buildModuleLauncherModel({
      pathname,
      query: '',
      filterMode: 'active',
      activeWorkspace,
      organizations,
      registeredModules,
      pinnedModuleKeys,
      lastVisitedMap,
    });
    return activeModel.groups
      .flatMap((g) => g.items)
      .filter((i) => i.isPinned).length;
  }, [
    pathname,
    activeWorkspace,
    organizations,
    registeredModules,
    pinnedModuleKeys,
    lastVisitedMap,
  ]);

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  const renderStatusIndicator = (item: ModuleLauncherItem) => {
    if (item.lifecycle === 'active') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{item.isActiveRoute ? 'ماژول فعلی' : item.statusLabelFa}</span>
        </span>
      );
    }
    if (item.lifecycle === 'inactive_entitled') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] dark:text-blue-300">
          <Power className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{item.statusLabelFa}</span>
        </span>
      );
    }
    if (item.lifecycle === 'locked_by_plan') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{item.statusLabelFa}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{item.statusLabelFa}</span>
      </span>
    );
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="همه ماژول‌های فضای کاری"
      subtitle={`فضای کاری فعال: ${activeWorkspace.name} · ${toPersianDigits(model.counts.active)} ماژول فعال از ${toPersianDigits(activeWorkspace.entitledModuleKeys.length)} ماژول مجاز در اشتراک`}
      size="lg"
    >
      <div className="space-y-4" data-testid="module-launcher-dialog-body">
        {/* Search + Segmented Lifecycle Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 flex items-center">
            <Search
              className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute right-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="جستجو در ماژول‌های فضای کاری"
              placeholder="جستجوی ماژول (مثلاً: مشتریان، پروژه‌ها، مالی، وظایف)..."
              className="w-full h-10 bg-[#F4F7FE] dark:bg-[#0F172A] border border-[#D4DFF2] dark:border-slate-700/80 rounded-xl pr-10 pl-3.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-[#8A94A8] dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#111B31] focus:border-[#2563EB] focus:outline-none transition-colors"
            />
          </div>

          <div
            role="tablist"
            aria-label="فیلتر وضعیت ماژول‌ها"
            className="flex items-center gap-1 p-1 rounded-xl bg-[#EFF3FA] dark:bg-[#0E1627] shrink-0 overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'available'}
              onClick={() => setFilterMode('available')}
              className={`h-8 px-2.5 rounded-lg text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filterMode === 'available'
                  ? 'bg-white dark:bg-[#1B2740] text-[#0F172A] dark:text-white shadow-xs font-semibold'
                  : 'text-[#5B657A] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
              }`}
            >
              در دسترس ({toPersianDigits(model.counts.availableTotal)})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'active'}
              onClick={() => setFilterMode('active')}
              className={`h-8 px-2.5 rounded-lg text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filterMode === 'active'
                  ? 'bg-white dark:bg-[#1B2740] text-[#0F172A] dark:text-white shadow-xs font-semibold'
                  : 'text-[#5B657A] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
              }`}
            >
              فعال ({toPersianDigits(model.counts.active)})
            </button>
            {model.counts.unavailableTotal > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={filterMode === 'unavailable'}
                onClick={() => setFilterMode('unavailable')}
                className={`h-8 px-2.5 rounded-lg text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  filterMode === 'unavailable'
                    ? 'bg-white dark:bg-[#1B2740] text-[#0F172A] dark:text-white shadow-xs font-semibold'
                    : 'text-[#5B657A] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                }`}
              >
                محدود یا خارج از طرح ({toPersianDigits(model.counts.unavailableTotal)})
              </button>
            )}
          </div>
        </div>

        {/* Categorized Module Grid */}
        <div className="space-y-5 max-h-[54vh] overflow-y-auto sidebar-scroll pl-1">
          {model.groups.map((group) => (
            <section key={group.category.id} aria-label={group.category.labelFa} className="space-y-2">
              <div className="flex items-baseline justify-between gap-2 px-0.5">
                <h3 className="text-[12.5px] font-bold text-[#0F172A] dark:text-slate-100">
                  {group.category.labelFa}
                </h3>
                <span className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                  {toPersianDigits(group.items.length)} ماژول
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {group.items.map((item) => {
                  const Icon = getNavIcon(item.iconKey);
                  const isActiveCard = item.isActiveRoute;
                  return (
                    <div
                      key={item.moduleKey}
                      data-testid={`launcher-item-${item.moduleKey}`}
                      className={`rounded-2xl border p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                        isActiveCard
                          ? 'border-[#2563EB] bg-[#EFF6FF]/65 dark:bg-blue-500/12 dark:border-blue-500/60'
                          : item.canOpen
                            ? 'border-[#E3E7F0] dark:border-slate-800 bg-white dark:bg-[#151F33] hover:border-[#BFDBFE] dark:hover:border-blue-500/40'
                            : 'border-[#E6ECF8] dark:border-slate-800/80 bg-[#F8FAFD] dark:bg-[#11192B]/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        {item.canOpen ? (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectModule(item);
                              handleClose();
                            }}
                            className="flex-1 min-w-0 flex items-start gap-2.5 text-right cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xl"
                          >
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                isActiveCard
                                  ? 'bg-[#2563EB] text-white'
                                  : 'bg-[#EFF6FF] dark:bg-blue-500/18 text-[#2563EB] dark:text-blue-300 group-hover:bg-[#2563EB] group-hover:text-white'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 group-hover:text-[#2563EB] dark:group-hover:text-blue-300 transition-colors truncate">
                                {item.titleFa}
                              </p>
                              <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 line-clamp-2 mt-0.5 leading-relaxed">
                                {item.summary}
                              </p>
                            </div>
                          </button>
                        ) : (
                          <div className="flex-1 min-w-0 flex items-start gap-2.5 text-right opacity-85">
                            <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#64748B] dark:text-slate-400 flex items-center justify-center shrink-0">
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-semibold text-[#334155] dark:text-slate-200 truncate">
                                {item.titleFa}
                              </p>
                              <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 line-clamp-2 mt-0.5 leading-relaxed">
                                {item.summary}
                              </p>
                            </div>
                          </div>
                        )}

                        {item.canPin && (
                          <button
                            type="button"
                            onClick={() => onTogglePin(item.moduleKey)}
                            aria-pressed={item.isPinned}
                            aria-label={
                              item.isPinned
                                ? `برداشتن سنجاق ${item.titleFa} از نوار ماژول‌ها`
                                : `سنجاق کردن ${item.titleFa} به نوار ماژول‌ها`
                            }
                            title={
                              item.isPinned
                                ? 'برداشتن از نوار کناری'
                                : 'سنجاق به نوار ماژول‌ها'
                            }
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                              item.isPinned
                                ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-300'
                                : 'text-[#94A3B8] dark:text-slate-400 hover:bg-[#EFF4FD] dark:hover:bg-white/10 hover:text-[#2563EB] dark:hover:text-blue-300'
                            }`}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EDF1F8] dark:border-slate-800/80">
                        {renderStatusIndicator(item)}

                        {item.canOpen ? (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectModule(item);
                              handleClose();
                            }}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            <span>{isActiveCard ? 'ادامه کار' : 'ورود'}</span>
                            <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                          </button>
                        ) : item.actionPath && item.actionLabelFa ? (
                          <button
                            type="button"
                            onClick={() => {
                              onNavigateAction(item);
                              handleClose();
                            }}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            <span>{item.actionLabelFa}</span>
                            <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#94A3B8] dark:text-slate-500">
                            غیرقابل ورود
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          {model.totalMatched === 0 && (
            <div className="py-10 text-center space-y-1.5">
              <p className="text-[13.5px] font-semibold text-[#334155] dark:text-slate-200">
                ماژولی با عبارت «{query}» در این بخش یافت نشد.
              </p>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400">
                فهرست ماژول‌ها بر اساس اشتراک، وضعیت فعال‌سازی و مجوز نقش شما در «{activeWorkspace.name}» نمایش داده می‌شود.
              </p>
            </div>
          )}
        </div>

        {/* Footer: Pin budget + Workspace Module Console Link */}
        <div className="pt-3 border-t border-[#E6ECF8] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B] dark:text-slate-400">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="tabular-nums">
              سنجاق‌شده در نوار کناری: {toPersianDigits(pinnedActiveCount)} از{' '}
              {toPersianDigits(MAX_RAIL_PINNED_MODULES)}
            </span>
            {model.counts.inactiveEntitled > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {toPersianDigits(model.counts.inactiveEntitled)} ماژول آماده فعال‌سازی
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            {model.canManageModules && (
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onOpenManageConsole();
                }}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>کنسول مدیریت ماژول‌های فضا</span>
              </button>
            )}
            <span className="font-mono text-[11px] hidden sm:inline">Esc بستن</span>
          </div>
        </div>
      </div>
    </Modal>
  );
};
