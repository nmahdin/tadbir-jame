import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Kanban,
  LayoutGrid,
  List,
  MoreHorizontal,
  RefreshCw,
  RotateCcw,
  ServerOff,
  SlidersHorizontal,
  Table2,
  X,
} from 'lucide-react';
import { toPersianDigits } from '../../core/logic/platformRules';
import {
  OceanButton,
  OceanSelect,
  OceanStatusBadge,
  type OceanStatusTone,
} from './OceanPrimitives';
import {
  OceanDrawer,
  OceanEmptyState,
  OceanForbiddenState,
  OceanSkeleton,
} from './OceanOverlays';
import { ErrorBanner, InlineLoadingBar, TableSkeleton } from '../../components/ui/StateViews';
import { Checkbox } from '../../components/ui/Checkbox';
import {
  DEFAULT_PAGE_SIZE_OPTIONS,
  type ActiveFilterChip,
  type ResolvedDataState,
} from './tableEngine';

/* ==================== Summary KPI Cards & Strip ==================== */

export interface OceanKpiItem {
  id: string;
  label: string;
  value: string | number;
  helper?: string;
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
  icon?: React.ReactNode;
  onClick?: () => void;
}

const KPI_TONE_ACCENT: Record<NonNullable<OceanKpiItem['tone']>, string> = {
  neutral: 'text-[var(--tadbir-text-primary)]',
  info: 'text-[var(--tadbir-info-fg)]',
  success: 'text-[var(--tadbir-success-fg)]',
  warning: 'text-[var(--tadbir-warning-fg)]',
  danger: 'text-[var(--tadbir-error-fg)]',
};

export const OceanKpiCard: React.FC<{ item: OceanKpiItem }> = ({ item }) => {
  const toneClass = KPI_TONE_ACCENT[item.tone ?? 'neutral'];
  const formattedVal =
    typeof item.value === 'number' ? toPersianDigits(item.value) : item.value;

  const content = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <p className="text-[12px] font-medium text-[var(--tadbir-text-muted)] truncate">
          {item.label}
        </p>
        <p className={`text-[20px] sm:text-[22px] font-bold tabular-nums leading-tight ${toneClass}`}>
          {formattedVal}
        </p>
        {item.helper && (
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">{item.helper}</p>
        )}
      </div>
      {item.icon && (
        <span
          aria-hidden="true"
          className="w-9 h-9 rounded-[12px] bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-secondary)] flex items-center justify-center shrink-0"
        >
          {item.icon}
        </span>
      )}
    </div>
  );

  if (item.onClick) {
    return (
      <button
        type="button"
        onClick={item.onClick}
        className="w-full text-right ocean-panel p-4 transition-colors duration-150 hover:bg-[var(--tadbir-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] cursor-pointer"
      >
        {content}
      </button>
    );
  }

  return <div className="ocean-panel p-4">{content}</div>;
};

export const OceanKpiStrip: React.FC<{
  items: OceanKpiItem[];
  columnsClassName?: string;
}> = ({
  items,
  columnsClassName = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
}) => (
  <div className={`grid ${columnsClassName} gap-3`}>
    {items.map((item) => (
      <OceanKpiCard key={item.id} item={item} />
    ))}
  </div>
);

/* ==================== View Mode Switcher ==================== */

export type OceanDataViewMode = 'table' | 'cards' | 'list' | 'board';

const VIEW_MODE_META: Record<
  OceanDataViewMode,
  { label: string; icon: React.ReactNode }
> = {
  table: { label: 'جدول', icon: <Table2 className="w-3.5 h-3.5" aria-hidden="true" /> },
  cards: { label: 'کارت‌ها', icon: <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" /> },
  list: { label: 'فهرست فشرده', icon: <List className="w-3.5 h-3.5" aria-hidden="true" /> },
  board: { label: 'بورد مراحل', icon: <Kanban className="w-3.5 h-3.5" aria-hidden="true" /> },
};

export const OceanViewSwitcher: React.FC<{
  modes: OceanDataViewMode[];
  value: OceanDataViewMode;
  onChange: (mode: OceanDataViewMode) => void;
  ariaLabel?: string;
}> = ({ modes, value, onChange, ariaLabel = 'حالت نمایش اطلاعات' }) => {
  if (modes.length <= 1) return null;
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center gap-1 p-1 rounded-[12px] bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border)] shrink-0"
    >
      {modes.map((mode) => {
        const meta = VIEW_MODE_META[mode];
        const active = value === mode;
        return (
          <button
            key={mode}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(mode)}
            className={`h-8 px-2.5 rounded-[9px] text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-120 motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
              active
                ? 'bg-[var(--tadbir-surface)] dark:bg-[var(--tadbir-primary)] text-[var(--tadbir-primary-text)] dark:text-white border border-[var(--tadbir-border-subtle)] dark:border-transparent shadow-xs font-semibold'
                : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]'
            }`}
          >
            {meta.icon}
            <span>{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
};

/* ==================== Row Overflow Actions Menu (Keyboard Accessible) ==================== */

export interface OceanRowActionItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export const OceanRowActionsMenu: React.FC<{
  label?: string;
  items: OceanRowActionItem[];
}> = ({ label = 'عملیات بیشتر', items }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const handlePointer = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div
      ref={rootRef}
      className="relative inline-block"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className="w-8 h-8 rounded-[10px] inline-flex items-center justify-center text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] border border-transparent hover:border-[var(--tadbir-border)] transition-colors duration-120 motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
      >
        <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute left-0 mt-1.5 min-w-[180px] ocean-glass-overlay rounded-[14px] p-1.5 z-40 space-y-0.5"
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                if (item.disabled) return;
                setOpen(false);
                item.onSelect();
              }}
              className={`w-full text-right px-2.5 py-2 rounded-[10px] text-[12.5px] flex items-center gap-2 transition-colors duration-100 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
                item.danger
                  ? 'text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)]'
                  : 'text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]'
              }`}
            >
              {item.icon && <span className="shrink-0 opacity-85">{item.icon}</span>}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/* ==================== Record Card ==================== */

export interface OceanRecordCardMeta {
  label: string;
  value: React.ReactNode;
  ltr?: boolean;
}

export const OceanRecordCard: React.FC<{
  title: string;
  subtitle?: string;
  status?: { tone: OceanStatusTone; label: string };
  metadata?: OceanRecordCardMeta[];
  primaryAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
  overflowActions?: OceanRowActionItem[];
  selected?: boolean;
  onSelectChange?: (checked: boolean) => void;
}> = ({
  title,
  subtitle,
  status,
  metadata = [],
  primaryAction,
  overflowActions = [],
  selected,
  onSelectChange,
}) => (
  <article
    className={`rounded-[18px] border p-4 flex flex-col justify-between gap-3.5 transition-colors duration-150 ${
      selected
        ? 'border-[var(--tadbir-info-border)] bg-[var(--tadbir-surface-selected)]/65'
        : 'border-[var(--tadbir-border)] bg-[var(--tadbir-surface)] hover:border-[var(--tadbir-control-border-hover)]'
    }`}
  >
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-2 min-w-0">
            {onSelectChange && (
              <Checkbox
                size="sm"
                checked={Boolean(selected)}
                onChange={(next) => onSelectChange(next)}
                ariaLabel={`انتخاب ${title}`}
              />
            )}
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] truncate">
              {title}
            </h3>
          </div>
          {subtitle && (
            <p className="text-[12px] text-[var(--tadbir-text-muted)] truncate">{subtitle}</p>
          )}
        </div>
        {status && <OceanStatusBadge tone={status.tone} label={status.label} />}
      </div>

      {metadata.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2.5 border-t border-[var(--tadbir-border-subtle)] text-[12px]">
          {metadata.slice(0, 4).map((m) => (
            <div key={m.label} className="min-w-0">
              <dt className="text-[11px] text-[var(--tadbir-text-muted)] truncate">{m.label}</dt>
              <dd
                dir={m.ltr ? 'ltr' : undefined}
                className={`font-medium text-[var(--tadbir-text-primary)] truncate tabular-nums ${
                  m.ltr ? 'text-right' : ''
                }`}
              >
                {m.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>

    {(primaryAction || overflowActions.length > 0) && (
      <div className="pt-2.5 border-t border-[var(--tadbir-border-subtle)] flex items-center justify-between gap-2">
        {primaryAction ? (
          <OceanButton
            variant="secondary"
            size="sm"
            disabled={primaryAction.disabled}
            onClick={primaryAction.onClick}
          >
            {primaryAction.label}
          </OceanButton>
        ) : (
          <span />
        )}
        <OceanRowActionsMenu label={`عملیات ${title}`} items={overflowActions} />
      </div>
    )}
  </article>
);

/* ==================== Compact List & Timeline ==================== */

export interface OceanCompactListRow {
  id: string;
  title: string;
  subtitle?: string;
  metaText?: string;
  status?: { tone: OceanStatusTone; label: string };
  primaryAction?: {
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'secondary' | 'ghost';
    disabled?: boolean;
  };
  overflowActions?: OceanRowActionItem[];
}

export const OceanCompactList: React.FC<{
  items: OceanCompactListRow[];
  ariaLabel?: string;
}> = ({ items, ariaLabel = 'فهرست موارد' }) => (
  <ul
    aria-label={ariaLabel}
    className="divide-y divide-[var(--tadbir-border-subtle)] rounded-[16px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface)] overflow-hidden"
  >
    {items.map((item) => (
      <li
        key={item.id}
        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--tadbir-surface-hover)]/60 transition-colors duration-120"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)] truncate">
              {item.title}
            </span>
            {item.status && <OceanStatusBadge tone={item.status.tone} label={item.status.label} />}
          </div>
          {(item.subtitle || item.metaText) && (
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--tadbir-text-muted)]">
              {item.subtitle && <span className="truncate">{item.subtitle}</span>}
              {item.subtitle && item.metaText && <span aria-hidden="true">·</span>}
              {item.metaText && <span className="tabular-nums">{item.metaText}</span>}
            </div>
          )}
        </div>

        {(item.primaryAction || (item.overflowActions && item.overflowActions.length > 0)) && (
          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
            {item.primaryAction && (
              <OceanButton
                variant={item.primaryAction.variant ?? 'secondary'}
                size="sm"
                disabled={item.primaryAction.disabled}
                onClick={item.primaryAction.onClick}
              >
                {item.primaryAction.label}
              </OceanButton>
            )}
            {item.overflowActions && item.overflowActions.length > 0 && (
              <OceanRowActionsMenu label={`عملیات ${item.title}`} items={item.overflowActions} />
            )}
          </div>
        )}
      </li>
    ))}
  </ul>
);

export interface OceanTimelineItem {
  id: string;
  title: string;
  body?: string;
  actor?: string;
  timestamp: string;
  categoryLabel?: string;
  status?: { tone: OceanStatusTone; label: string };
  action?: React.ReactNode;
}

export const OceanTimelineList: React.FC<{ items: OceanTimelineItem[] }> = ({ items }) => (
  <ol className="space-y-2.5">
    {items.map((entry) => (
      <li
        key={entry.id}
        className="rounded-[16px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface)] px-4 py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">
              {entry.title}
            </span>
            {entry.status && (
              <OceanStatusBadge tone={entry.status.tone} label={entry.status.label} />
            )}
          </div>
          {entry.body && (
            <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] leading-relaxed">
              {entry.body}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
            {entry.categoryLabel && <span>{entry.categoryLabel}</span>}
            {entry.categoryLabel && entry.actor && <span aria-hidden="true">·</span>}
            {entry.actor && <span>{entry.actor}</span>}
            <span aria-hidden="true">·</span>
            <span>{entry.timestamp}</span>
          </div>
        </div>
        {entry.action && <div className="shrink-0">{entry.action}</div>}
      </li>
    ))}
  </ol>
);

/* ==================== Active Filter Chips & Responsive Filter Disclosure ==================== */

export const OceanActiveFilterChips: React.FC<{
  chips: ActiveFilterChip[];
  onResetAll?: () => void;
  hasUnappliedDraft?: boolean;
}> = ({ chips, onResetAll, hasUnappliedDraft = false }) => {
  if (chips.length === 0 && !hasUnappliedDraft) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 pt-1 text-[12px]">
      {chips.map((chip) => (
        <span
          key={chip.id}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--tadbir-info-border)] bg-[var(--tadbir-info-bg)] text-[var(--tadbir-info-fg)] ps-2.5 pe-1.5 py-1"
        >
          <span className="text-[var(--tadbir-text-muted)]">{chip.label}:</span>
          <span className="font-semibold">{chip.valueLabel}</span>
          <button
            type="button"
            onClick={chip.onRemove}
            aria-label={`حذف فیلتر ${chip.label}`}
            className="w-5 h-5 rounded-[6px] inline-flex items-center justify-center hover:bg-[var(--tadbir-surface-hover)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </button>
        </span>
      ))}

      {hasUnappliedDraft && (
        <span className="text-[11.5px] text-[var(--tadbir-warning-fg)]">
          تغییرات پیش‌نویس فیلتر هنوز اعمال نشده است
        </span>
      )}

      {onResetAll && chips.length > 0 && (
        <button
          type="button"
          onClick={onResetAll}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline underline-offset-4 px-1.5 py-1 rounded-[8px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>پاک کردن همه فیلترها</span>
        </button>
      )}
    </div>
  );
};

export const OceanProgressiveFilters: React.FC<{
  children: React.ReactNode;
  activeCount?: number;
  onResetFilters?: () => void;
  title?: string;
}> = ({ children, activeCount = 0, onResetFilters, title = 'فیلترهای پیشرفته' }) => {
  const [desktopOpen, setDesktopOpen] = useState(activeCount > 0);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  return (
    <>
      {/* Desktop progressive toggle */}
      <div className="hidden sm:inline-flex items-center">
        <OceanButton
          variant={desktopOpen || activeCount > 0 ? 'subtle' : 'secondary'}
          size="sm"
          icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
          aria-expanded={desktopOpen}
          onClick={() => setDesktopOpen((v) => !v)}
        >
          <span>فیلترها</span>
          {activeCount > 0 && (
            <span className="tabular-nums font-semibold text-[var(--tadbir-primary-text)]">
              ({toPersianDigits(activeCount)})
            </span>
          )}
        </OceanButton>
      </div>

      {/* Mobile drawer trigger */}
      <div className="sm:hidden inline-flex items-center">
        <OceanButton
          variant={activeCount > 0 ? 'subtle' : 'secondary'}
          size="sm"
          icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
          aria-expanded={mobileDrawerOpen}
          onClick={() => setMobileDrawerOpen(true)}
        >
          <span>فیلترها</span>
          {activeCount > 0 && (
            <span className="tabular-nums font-semibold">({toPersianDigits(activeCount)})</span>
          )}
        </OceanButton>
      </div>

      {/* Desktop expandable tray */}
      {desktopOpen && (
        <div className="hidden sm:flex basis-full flex-wrap items-center gap-2.5 pt-2.5 mt-1 border-t border-[var(--tadbir-border-subtle)]">
          {children}
          {activeCount > 0 && onResetFilters && (
            <OceanButton
              variant="ghost"
              size="sm"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={onResetFilters}
            >
              بازنشانی فیلترها
            </OceanButton>
          )}
        </div>
      )}

      {/* Mobile bottom/slide-over filter drawer */}
      <OceanDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        title={title}
        subtitle="فیلترهای فعال فقط روی نمای فعلی اعمال می‌شوند"
        footer={
          <>
            {onResetFilters && (
              <OceanButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  onResetFilters();
                  setMobileDrawerOpen(false);
                }}
              >
                پاک کردن فیلترها
              </OceanButton>
            )}
            <OceanButton
              variant="primary"
              size="sm"
              onClick={() => setMobileDrawerOpen(false)}
            >
              بستن و مشاهده نتایج
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3 flex flex-col">{children}</div>
      </OceanDrawer>
    </>
  );
};

/* ==================== Pagination & Summary Footer ==================== */

export const OceanPaginationFooter: React.FC<{
  page: number;
  pageSize: number;
  totalPages: number;
  totalFilteredItems: number;
  totalUnfilteredItems: number;
  startIndex: number;
  endIndex: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
  pageSizeOptions?: readonly number[];
  footerSummary?: React.ReactNode;
  densityLabel?: string;
}> = ({
  page,
  pageSize,
  totalPages,
  totalFilteredItems,
  totalUnfilteredItems,
  startIndex,
  endIndex,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  footerSummary,
  densityLabel,
}) => {
  const showPagingButtons = totalFilteredItems > pageSize || totalPages > 1;
  const isFiltered = totalFilteredItems !== totalUnfilteredItems;

  return (
    <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-[12px] text-[var(--tadbir-text-muted)]">
      <div className="flex flex-wrap items-center gap-2.5 tabular-nums">
        <span>
          {totalFilteredItems === 0 ? (
            '۰ رکورد'
          ) : (
            <>
              نمایش {toPersianDigits(startIndex)} تا {toPersianDigits(endIndex)} از{' '}
              {toPersianDigits(totalFilteredItems)} {isFiltered ? 'رکورد فیلترشده' : 'رکورد'}
            </>
          )}
          {isFiltered && (
            <span className="ms-1.5 text-[var(--tadbir-text-muted)]">
              (کل مجموعه: {toPersianDigits(totalUnfilteredItems)})
            </span>
          )}
        </span>
        {footerSummary && (
          <>
            <span aria-hidden="true" className="text-[var(--tadbir-border-strong)]">
              ·
            </span>
            <span className="text-[var(--tadbir-text-primary)] font-medium">{footerSummary}</span>
          </>
        )}
        {densityLabel && (
          <>
            <span aria-hidden="true" className="text-[var(--tadbir-border-strong)]">
              ·
            </span>
            <span>چگالی: {densityLabel}</span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5">
        {onPageSizeChange && totalUnfilteredItems > 0 && (
          <div className="flex items-center gap-1.5">
            <span className="whitespace-nowrap">تعداد در صفحه:</span>
            <OceanSelect
              size="xs"
              fullWidth={false}
              aria-label="تعداد رکورد در هر صفحه"
              value={String(pageSize)}
              onValueChange={(val) => onPageSizeChange(Number(val))}
              options={pageSizeOptions.map((n) => ({
                value: String(n),
                label: toPersianDigits(n),
              }))}
              className="min-w-[78px]"
            />
          </div>
        )}

        {showPagingButtons && (
          <div className="flex items-center gap-1.5">
            <OceanButton
              variant="secondary"
              size="xs"
              disabled={page <= 1}
              icon={<ChevronRight className="w-3.5 h-3.5" />}
              onClick={() => onPageChange(Math.max(1, page - 1))}
            >
              قبلی
            </OceanButton>
            <span className="tabular-nums px-2 text-[var(--tadbir-text-primary)] font-medium whitespace-nowrap">
              صفحه {toPersianDigits(page)} از {toPersianDigits(totalPages)}
            </span>
            <OceanButton
              variant="secondary"
              size="xs"
              disabled={page >= totalPages}
              trailingIcon={<ChevronLeft className="w-3.5 h-3.5" />}
              onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            >
              بعدی
            </OceanButton>
          </div>
        )}
      </div>
    </div>
  );
};

/* ==================== Unified State Shell ==================== */

export const OceanDataStateShell: React.FC<{
  state: ResolvedDataState;
  refreshing?: boolean;
  emptyCatalogTitle?: string;
  emptyCatalogDescription?: string;
  emptyCatalogAction?: React.ReactNode;
  emptyFilteredTitle?: string;
  emptyFilteredDescription?: string;
  onResetFilters?: () => void;
  errorTitle?: string;
  errorMessage?: string;
  onRetry?: () => void;
  unavailableTitle?: string;
  unavailableDescription?: string;
  restrictedTitle?: string;
  restrictedDescription?: string;
  restrictedPermissionKey?: string;
  skeletonColumns?: number;
  skeletonRows?: number;
  skeletonVariant?: 'table' | 'cards';
  children: React.ReactNode;
}> = ({
  state,
  refreshing = false,
  emptyCatalogTitle = 'هنوز رکوردی ثبت نشده است',
  emptyCatalogDescription = 'با ایجاد اولین مورد، اطلاعات این بخش نمایش داده می‌شود.',
  emptyCatalogAction,
  emptyFilteredTitle = 'موردی با فیلترهای فعلی یافت نشد',
  emptyFilteredDescription = 'جستجو یا فیلترهای انتخاب‌شده را تغییر دهید یا پاک کنید تا رکوردها نمایش داده شوند.',
  onResetFilters,
  errorTitle = 'خطا در دریافت اطلاعات',
  errorMessage = 'ارتباط با سرویس داده برقرار نشد. لطفاً دوباره تلاش کنید.',
  onRetry,
  unavailableTitle = 'این نما موقتاً در دسترس نیست',
  unavailableDescription = 'سرویس مرتبط یا همگام‌سازی پس‌زمینه موقتاً در دسترس نیست؛ لطفاً دقایقی بعد دوباره بررسی کنید.',
  restrictedTitle,
  restrictedDescription,
  restrictedPermissionKey,
  skeletonColumns = 5,
  skeletonRows = 5,
  skeletonVariant = 'table',
  children,
}) => {
  if (state === 'restricted') {
    return (
      <OceanForbiddenState
        title={restrictedTitle}
        description={restrictedDescription}
        permissionKey={restrictedPermissionKey}
      />
    );
  }

  if (state === 'error') {
    return <ErrorBanner title={errorTitle} message={errorMessage} onRetry={onRetry} />;
  }

  if (state === 'temporarily_unavailable') {
    return (
      <div className="rounded-[18px] border border-[var(--tadbir-warning-border)] bg-[var(--tadbir-warning-bg)] px-5 py-6 text-center space-y-2.5">
        <div className="w-10 h-10 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-warning-border)] text-[var(--tadbir-warning-icon)] flex items-center justify-center mx-auto">
          <ServerOff className="w-5 h-5" aria-hidden="true" />
        </div>
        <p className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">{unavailableTitle}</p>
        <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] max-w-md mx-auto leading-relaxed">
          {unavailableDescription}
        </p>
        {onRetry && (
          <div className="pt-1">
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={onRetry}
            >
              بررسی مجدد
            </OceanButton>
          </div>
        )}
      </div>
    );
  }

  if (state === 'initial_loading') {
    if (skeletonVariant === 'cards') {
      return <OceanSkeleton rows={skeletonRows} />;
    }
    return (
      <div className="rounded-[16px] border border-[var(--tadbir-border)] overflow-hidden bg-[var(--tadbir-surface)]">
        <TableSkeleton rows={skeletonRows} columns={skeletonColumns} />
      </div>
    );
  }

  if (state === 'empty_catalog') {
    return (
      <OceanEmptyState
        title={emptyCatalogTitle}
        description={emptyCatalogDescription}
        action={emptyCatalogAction}
      />
    );
  }

  if (state === 'empty_filtered') {
    return (
      <OceanEmptyState
        title={emptyFilteredTitle}
        description={emptyFilteredDescription}
        action={
          onResetFilters ? (
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={onResetFilters}
            >
              پاک کردن همه فیلترها
            </OceanButton>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="space-y-2.5">
      {refreshing && (
        <div className="flex items-center justify-between gap-2">
          <InlineLoadingBar label="در حال به‌روزرسانی فهرست با حفظ داده‌های فعلی..." />
        </div>
      )}
      {children}
    </div>
  );
};

/* ==================== Subtle Partial-Access Banner ==================== */

export const OceanPartialPermissionBanner: React.FC<{
  message: string;
}> = ({ message }) => (
  <div className="rounded-[12px] border border-[var(--tadbir-warning-border)] bg-[var(--tadbir-warning-bg)] px-3.5 py-2 text-[12px] text-[var(--tadbir-warning-fg)] flex items-center gap-2">
    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
    <span>{message}</span>
  </div>
);
