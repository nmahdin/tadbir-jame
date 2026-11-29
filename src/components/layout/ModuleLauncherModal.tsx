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
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--tadbir-success-fg)]">
          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tadbir-success-icon)] shrink-0" aria-hidden="true" />
          <span>{item.isActiveRoute ? 'ماژول فعلی' : item.statusLabelFa}</span>
        </span>
      );
    }
    if (item.lifecycle === 'inactive_entitled') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--tadbir-info-fg)]">
          <Power className="w-3.5 h-3.5 text-[var(--tadbir-info-icon)] shrink-0" aria-hidden="true" />
          <span>{item.statusLabelFa}</span>
        </span>
      );
    }
    if (item.lifecycle === 'locked_by_plan') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--tadbir-warning-fg)]">
          <Lock className="w-3.5 h-3.5 text-[var(--tadbir-warning-icon)] shrink-0" aria-hidden="true" />
          <span>{item.statusLabelFa}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--tadbir-neutral-fg)]">
        <ShieldAlert className="w-3.5 h-3.5 text-[var(--tadbir-neutral-icon)] shrink-0" aria-hidden="true" />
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
              className="w-4 h-4 text-[var(--tadbir-text-muted)] absolute right-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="جستجو در ماژول‌های فضای کاری"
              placeholder="جستجوی ماژول (مثلاً: مشتریان، پروژه‌ها، مالی، وظایف)..."
              className="w-full h-10 bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border)] rounded-xl pr-10 pl-3.5 text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:bg-[var(--tadbir-surface)] focus:border-[var(--tadbir-primary)] focus:outline-none transition-colors"
            />
          </div>

          <div
            role="tablist"
            aria-label="فیلتر وضعیت ماژول‌ها"
            className="flex items-center gap-1 p-1 rounded-xl bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] shrink-0 overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'available'}
              onClick={() => setFilterMode('available')}
              className={`h-8 px-2.5 rounded-lg text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filterMode === 'available'
                  ? 'bg-[var(--tadbir-surface)] text-[var(--tadbir-text-primary)] shadow-xs font-semibold'
                  : 'text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)]'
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
                  ? 'bg-[var(--tadbir-surface)] text-[var(--tadbir-text-primary)] shadow-xs font-semibold'
                  : 'text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)]'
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
                    ? 'bg-[var(--tadbir-surface)] text-[var(--tadbir-text-primary)] shadow-xs font-semibold'
                    : 'text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)]'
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
                <h3 className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)]">
                  {group.category.labelFa}
                </h3>
                <span className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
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
                          ? 'border-[var(--tadbir-primary)] bg-[var(--tadbir-surface-selected)]'
                          : item.canOpen
                            ? 'border-[var(--tadbir-border)] bg-[var(--tadbir-surface)] hover:border-[var(--tadbir-primary-border)]'
                            : 'border-[var(--tadbir-disabled-border)] bg-[var(--tadbir-disabled-bg)]'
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
                            className="flex-1 min-w-0 flex items-start gap-2.5 text-right cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] rounded-xl"
                          >
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                isActiveCard
                                  ? 'bg-[var(--tadbir-primary)] text-[var(--tadbir-text-on-primary)]'
                                  : 'bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] group-hover:bg-[var(--tadbir-primary)] group-hover:text-[var(--tadbir-text-on-primary)]'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)] group-hover:text-[var(--tadbir-primary-text)] transition-colors truncate">
                                {item.titleFa}
                              </p>
                              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] line-clamp-2 mt-0.5 leading-relaxed">
                                {item.summary}
                              </p>
                            </div>
                          </button>
                        ) : (
                          <div className="flex-1 min-w-0 flex items-start gap-2.5 text-right">
                            <span className="w-9 h-9 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-disabled-border)] text-[var(--tadbir-disabled-icon)] flex items-center justify-center shrink-0">
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-semibold text-[var(--tadbir-text-secondary)] truncate">
                                {item.titleFa}
                              </p>
                              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] line-clamp-2 mt-0.5 leading-relaxed">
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
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
                              item.isPinned
                                ? 'bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)]'
                                : 'text-[var(--tadbir-text-muted)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-primary-text)]'
                            }`}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--tadbir-border-subtle)]">
                        {renderStatusIndicator(item)}

                        {item.canOpen ? (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectModule(item);
                              handleClose();
                            }}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--tadbir-link)] hover:underline cursor-pointer"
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
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--tadbir-link)] hover:underline cursor-pointer"
                          >
                            <span>{item.actionLabelFa}</span>
                            <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-[var(--tadbir-disabled-fg)]">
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
              <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-secondary)]">
                ماژولی با عبارت «{query}» در این بخش یافت نشد.
              </p>
              <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                فهرست ماژول‌ها بر اساس اشتراک، وضعیت فعال‌سازی و مجوز نقش شما در «{activeWorkspace.name}» نمایش داده می‌شود.
              </p>
            </div>
          )}
        </div>

        {/* Footer: Pin budget + Workspace Module Console Link */}
        <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--tadbir-text-muted)]">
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
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--tadbir-link)] hover:underline cursor-pointer"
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
