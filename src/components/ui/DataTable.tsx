import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Columns3,
  Download,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { EmptyState, InlineLoadingBar, TableSkeleton } from './StateViews';
import { formatPersianNumber } from '../../domain/formatters';
import { triggerCsvDownload } from '../../domain/analytics';
import { OCEAN_ACCORDION_MOTION, OCEAN_POPOVER_MOTION } from './motionPresets';
import { useOptionalTadbir } from '../../core/context/TadbirContext';
import { OceanDrawer } from '../../shared/ocean-ui/OceanOverlays';
import {
  OceanActiveFilterChips,
  OceanPaginationFooter,
} from '../../shared/ocean-ui/OceanPresentationPrimitives';
import {
  DEFAULT_PAGE_SIZE_OPTIONS,
  computePageSelectionState,
  getTableDensityMeta,
  paginateRows,
  reconcileSelection,
  resetColumnPreferences,
  resolveExportTargetRows,
  resolveMandatoryColumnIds,
  sanitizeColumnPreferences,
  sortTableRows,
  togglePageSelection,
  type ActiveFilterChip,
  type TableDensity,
} from '../../shared/ocean-ui/tableEngine';

export type { TableDensity };

export interface DataTableColumn<T> {
  id: string;
  header: string;
  align?: 'right' | 'left' | 'center';
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  csvValue?: (row: T) => string | number;
  defaultHidden?: boolean;
  mandatory?: boolean;
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T) => React.ReactNode;
}

export interface BulkAction<T> {
  id: string;
  label: string;
  icon?: React.ReactNode;
  variant?: 'secondary' | 'danger' | 'subtle';
  disabled?: boolean;
  hidden?: boolean;
  onClick: (selectedRows: T[], clearSelection: () => void) => void;
}

export interface AdvancedDataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;
  loading?: boolean;
  refreshing?: boolean;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (q: string) => void;
  toolbarFilters?: React.ReactNode;
  activeFiltersCount?: number;
  activeFilterChips?: ActiveFilterChip[];
  onResetFilters?: () => void;
  bulkActions?: BulkAction<T>[];
  csvFilename?: string;
  defaultPageSize?: number;
  pageSizeOptions?: readonly number[];
  defaultSort?: { columnId: string; dir: 'asc' | 'desc' };
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  footerSummary?: React.ReactNode;
  density?: TableDensity;
  workspaceKey?: string;
  totalUnfilteredCount?: number;
  restricted?: boolean;
  canExport?: boolean;
}

export function AdvancedDataTable<T>({
  data,
  columns,
  getRowId,
  loading = false,
  refreshing = false,
  searchPlaceholder = 'جستجو در جدول...',
  searchValue,
  onSearchChange,
  toolbarFilters,
  activeFiltersCount,
  activeFilterChips = [],
  onResetFilters,
  bulkActions = [],
  csvFilename,
  defaultPageSize = 20,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  defaultSort,
  emptyTitle = 'موردی یافت نشد',
  emptyDescription = 'با تغییر فیلترها یا عبارت جستجو دوباره بررسی کنید.',
  emptyAction,
  onRowClick,
  selectable = true,
  footerSummary,
  density: densityOverride,
  workspaceKey,
  totalUnfilteredCount,
  restricted = false,
  canExport = true,
}: AdvancedDataTableProps<T>) {
  const tadbir = useOptionalTadbir();
  const densityMeta = getTableDensityMeta(densityOverride ?? tadbir?.density);
  const resolvedWorkspaceKey = workspaceKey ?? tadbir?.activeWorkspaceId ?? 'default';

  const [sortColumnId, setSortColumnId] = useState<string | null>(defaultSort?.columnId ?? null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(defaultSort?.dir ?? 'desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>(() =>
    columns.filter((c) => c.defaultHidden && !c.mandatory).map((c) => c.id)
  );
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [mobileFilterDrawerOpen, setMobileFilterDrawerOpen] = useState(false);

  const colMenuRef = useRef<HTMLDivElement>(null);
  const prevWorkspaceRef = useRef<string>(resolvedWorkspaceKey);

  useEffect(() => {
    setPage(1);
  }, [data.length, searchValue, sortColumnId, sortDir]);

  useEffect(() => {
    if (restricted && colMenuOpen) {
      setColMenuOpen(false);
    }
    const validIds = data.map(getRowId);
    const prevWs = prevWorkspaceRef.current;
    if (prevWs !== resolvedWorkspaceKey) {
      prevWorkspaceRef.current = resolvedWorkspaceKey;
      setSelectedIds([]);
      setPage(1);
      return;
    }
    setSelectedIds((prev) =>
      reconcileSelection({
        selectedIds: prev,
        validRowIds: validIds,
        restricted,
      })
    );
  }, [data, getRowId, resolvedWorkspaceKey, restricted, colMenuOpen]);

  useEffect(() => {
    if (!colMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target as Node)) {
        setColMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setColMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [colMenuOpen]);

  const sanitizedCols = useMemo(
    () =>
      sanitizeColumnPreferences({
        columns,
        columnOrder: columns.map((c) => c.id),
        hiddenColumnIds: hiddenColumns,
        minVisibleColumns: Math.min(2, columns.length),
      }),
    [columns, hiddenColumns]
  );

  const visibleColumns = useMemo(() => {
    const set = new Set(sanitizedCols.visibleColumnIds);
    return columns.filter((c) => set.has(c.id));
  }, [columns, sanitizedCols.visibleColumnIds]);

  const sortedData = useMemo(() => {
    const col = sortColumnId ? columns.find((c) => c.id === sortColumnId) : undefined;
    if (!col?.sortValue) return data;
    return sortTableRows({
      rows: data,
      sortKey: sortColumnId,
      sortDir,
      getSortValue: col.sortValue,
      getRowId,
      nullsLast: true,
    });
  }, [columns, data, sortColumnId, sortDir, getRowId]);

  const pagination = useMemo(
    () => paginateRows({ rows: sortedData, page, pageSize }),
    [sortedData, page, pageSize]
  );

  const pageRowIds = useMemo(() => pagination.items.map(getRowId), [pagination.items, getRowId]);
  const pageSelection = useMemo(
    () => computePageSelectionState(pageRowIds, selectedIds),
    [pageRowIds, selectedIds]
  );

  const selectedRows = useMemo(() => {
    const idSet = new Set(selectedIds);
    return sortedData.filter((row) => idSet.has(getRowId(row)));
  }, [sortedData, selectedIds, getRowId]);

  const visibleBulkActions = useMemo(
    () => bulkActions.filter((a) => !a.hidden),
    [bulkActions]
  );

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSort = (col: DataTableColumn<T>) => {
    if (!col.sortable || !col.sortValue) return;
    if (sortColumnId === col.id) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumnId(col.id);
      setSortDir('desc');
    }
  };

  const handleExportCsv = (scope: 'filtered' | 'selected') => {
    const exportCols = visibleColumns.filter((c) => c.csvValue);
    if (!exportCols.length) return;
    const target = resolveExportTargetRows({
      scope,
      filteredRows: sortedData,
      selectedRows,
      restricted,
      canExport,
    });
    if (!target.allowed) return;
    const headers = exportCols.map((c) => c.header);
    const rows = target.rows.map((row) => exportCols.map((c) => c.csvValue!(row)));
    triggerCsvDownload(headers, rows, csvFilename || 'tadbir-export.csv');
  };

  const toggleColumn = (id: string) => {
    const targetCol = columns.find((c) => c.id === id);
    if (targetCol?.mandatory) return;
    setHiddenColumns((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      const next = [...prev, id];
      const checked = sanitizeColumnPreferences({
        columns,
        columnOrder: columns.map((c) => c.id),
        hiddenColumnIds: next,
        minVisibleColumns: Math.min(2, columns.length),
      });
      return checked.hiddenColumnIds;
    });
  };

  const restoreDefaultColumns = () => {
    const defaults = resetColumnPreferences(columns);
    setHiddenColumns(defaults.hiddenColumnIds);
    setSortColumnId(defaultSort?.columnId ?? null);
    setSortDir(defaultSort?.dir ?? 'desc');
    setPageSize(defaultPageSize);
    setPage(1);
  };

  const combinedChips: ActiveFilterChip[] = useMemo(() => {
    const list: ActiveFilterChip[] = [];
    if (searchValue && searchValue.trim() && onSearchChange) {
      list.push({
        id: '__search__',
        label: 'جستجو',
        valueLabel: searchValue.trim(),
        onRemove: () => onSearchChange(''),
      });
    }
    return [...list, ...activeFilterChips];
  }, [searchValue, onSearchChange, activeFilterChips]);

  const effectiveTotal = totalUnfilteredCount ?? sortedData.length;

  return (
    <section className="woodsy-card overflow-hidden">
      {/* Top Toolbar */}
      <div className="p-4 border-b border-[var(--tadbir-border-subtle)]/85 flex flex-col gap-3 bg-[var(--tadbir-surface)]/55">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {onSearchChange && (
              <div className="relative flex-1 min-w-0 w-full sm:min-w-[230px] sm:max-w-sm">
                <Search
                  aria-hidden="true"
                  className="w-4 h-4 text-[var(--tadbir-text-muted)] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchValue ?? ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full h-9.5 bg-[var(--tadbir-glass-surface)] backdrop-blur-md hover:border-[var(--tadbir-control-border-hover)] border border-[var(--tadbir-control-border)]/80 shadow-[0_1px_2px_rgba(15,23,42,0.025)] dark:shadow-none outline-none focus:bg-[var(--tadbir-surface)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 rounded-[12px] ps-10 pe-8 text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none focus:outline-none"
                />
                {searchValue && (
                  <button
                    type="button"
                    aria-label="پاک کردن جستجو"
                    onClick={() => onSearchChange('')}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] cursor-pointer p-1 rounded-full transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {toolbarFilters && (
              <>
                <Button
                  variant={filtersOpen || (activeFiltersCount ?? 0) > 0 ? 'subtle' : 'secondary'}
                  size="sm"
                  icon={<SlidersHorizontal className="w-4 h-4" />}
                  aria-expanded={filtersOpen}
                  className="hidden sm:inline-flex"
                  onClick={() => setFiltersOpen((o) => !o)}
                >
                  <span>فیلترها</span>
                  {activeFiltersCount ? (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-[6px] bg-[var(--tadbir-primary)] text-[var(--tadbir-primary-fg)] text-[11px] font-semibold tabular-nums">
                      {formatPersianNumber(activeFiltersCount)}
                    </span>
                  ) : null}
                </Button>

                <Button
                  variant={(activeFiltersCount ?? 0) > 0 ? 'subtle' : 'secondary'}
                  size="sm"
                  icon={<SlidersHorizontal className="w-4 h-4" />}
                  aria-expanded={mobileFilterDrawerOpen}
                  className="sm:hidden"
                  onClick={() => setMobileFilterDrawerOpen(true)}
                >
                  <span>فیلترها</span>
                  {activeFiltersCount ? (
                    <span className="tabular-nums font-semibold">
                      ({formatPersianNumber(activeFiltersCount)})
                    </span>
                  ) : null}
                </Button>
              </>
            )}
          </div>

          {/* Table Controls: Columns, Export CSV */}
          <div className="flex items-center gap-2 shrink-0 self-end lg:self-auto">
            <div ref={colMenuRef} className="relative">
              <Button
                variant="secondary"
                size="sm"
                icon={<Columns3 className="w-4 h-4" />}
                aria-expanded={colMenuOpen}
                onClick={() => {
                  setColMenuOpen((o) => !o);
                }}
              >
                ستون‌ها
              </Button>
              <AnimatePresence>
                {colMenuOpen && (
                  <motion.div
                    {...OCEAN_POPOVER_MOTION}
                    className="absolute left-0 mt-1.5 w-56 ocean-glass-overlay rounded-[16px] p-1.5 z-40"
                  >
                    <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 border-b border-[var(--tadbir-border-subtle)] mb-1">
                      <p className="text-[11.5px] font-medium text-[var(--tadbir-text-muted)]">
                        نمایش ستون‌ها
                      </p>
                      <button
                        type="button"
                        onClick={restoreDefaultColumns}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>پیش‌فرض</span>
                      </button>
                    </div>
                    {columns.map((col) => {
                      const visible = visibleColumns.some((v) => v.id === col.id);
                      const mandatoryIds = resolveMandatoryColumnIds(columns);
                      const isLocked = Boolean(
                        mandatoryIds.includes(col.id) ||
                          (visible && visibleColumns.length <= Math.min(2, columns.length))
                      );
                      return (
                        <button
                          key={col.id}
                          type="button"
                          disabled={isLocked}
                          onClick={() => toggleColumn(col.id)}
                          className="w-full text-right px-2.5 py-1.5 rounded-[10px] text-[12.5px] flex items-center justify-between text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <span className="truncate">{col.header}</span>
                          <span
                            className={`w-4 h-4 rounded-[5px] border flex items-center justify-center shrink-0 ${
                              visible
                                ? 'bg-[var(--tadbir-primary)] border-[var(--tadbir-primary)] text-[var(--tadbir-primary-fg)]'
                                : 'border-[var(--tadbir-border-strong)] bg-[var(--tadbir-control-bg)]'
                            }`}
                          >
                            {visible && <Check className="w-3 h-3" aria-hidden="true" />}
                          </span>
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {csvFilename && canExport && !restricted && (
              <Button
                variant="secondary"
                size="sm"
                disabled={sortedData.length === 0}
                icon={<Download className="w-4 h-4" />}
                onClick={() => handleExportCsv('filtered')}
              >
                خروجی فیلترشده ({formatPersianNumber(sortedData.length)})
              </Button>
            )}
          </div>
        </div>

        {/* Collapsible Filter Panel — Desktop */}
        <AnimatePresence initial={false}>
          {toolbarFilters && filtersOpen && (
            <motion.div
              {...OCEAN_ACCORDION_MOTION}
              className="hidden sm:block overflow-hidden"
            >
              <div className="mt-1 p-3 rounded-[16px] bg-[var(--tadbir-glass-subtle)]/80 backdrop-blur-md flex flex-wrap items-center gap-2.5">
                {toolbarFilters}
                {onResetFilters && (activeFiltersCount ?? 0) > 0 && (
                  <Button
                    variant="subtle"
                    size="sm"
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={onResetFilters}
                  >
                    بازنشانی فیلترها
                  </Button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Filter Drawer */}
        {toolbarFilters && (
          <OceanDrawer
            open={mobileFilterDrawerOpen}
            onClose={() => setMobileFilterDrawerOpen(false)}
            title="فیلترهای جدول"
            footer={
              <>
                {onResetFilters && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onResetFilters();
                      setMobileFilterDrawerOpen(false);
                    }}
                  >
                    پاک کردن فیلترها
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setMobileFilterDrawerOpen(false)}
                >
                  مشاهده نتایج
                </Button>
              </>
            }
          >
            <div className="space-y-3 flex flex-col">{toolbarFilters}</div>
          </OceanDrawer>
        )}

        <OceanActiveFilterChips
          chips={combinedChips}
          onResetAll={
            combinedChips.length > 0
              ? () => {
                  onSearchChange?.('');
                  onResetFilters?.();
                }
              : undefined
          }
        />

        {refreshing && !loading && (
          <div>
            <InlineLoadingBar />
          </div>
        )}

        {/* Contextual Bulk Action Bar */}
        <AnimatePresence>
          {selectable && selectedIds.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-[var(--tadbir-surface-selected)] border border-[var(--tadbir-info-border)] rounded-[12px]"
            >
              <div className="flex flex-wrap items-center gap-2.5 text-[12.5px]">
                <span className="font-semibold text-[var(--tadbir-primary-text)] tabular-nums">
                  {formatPersianNumber(selectedIds.length)} مورد انتخاب شده
                </span>
                {pagination.totalPages > 1 && (
                  <span className="text-[11.5px] text-[var(--tadbir-text-secondary)] tabular-nums">
                    ({formatPersianNumber(pageSelection.pageSelectedCount)} مورد در این صفحه)
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] underline underline-offset-4 cursor-pointer"
                >
                  لغو انتخاب
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {visibleBulkActions.map((act) => (
                  <Button
                    key={act.id}
                    variant={act.variant ?? 'secondary'}
                    size="sm"
                    disabled={act.disabled}
                    icon={act.icon}
                    onClick={() => act.onClick(selectedRows, () => setSelectedIds([]))}
                  >
                    {act.label}
                  </Button>
                ))}
                {csvFilename && canExport && !restricted && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={selectedRows.length === 0}
                    icon={<Download className="w-4 h-4" />}
                    onClick={() => handleExportCsv('selected')}
                  >
                    خروجی انتخاب‌شده‌ها ({formatPersianNumber(selectedRows.length)})
                  </Button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Table Body */}
      {loading && sortedData.length === 0 ? (
        <TableSkeleton rows={Math.min(pageSize, 6)} columns={visibleColumns.length} />
      ) : sortedData.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      ) : (
        <div className="overflow-x-auto max-h-[72vh] overflow-y-auto sidebar-scroll">
          <table className="w-full text-[13px] border-separate border-spacing-0">
            <thead className="sticky top-0 z-10 bg-[var(--tadbir-surface-subtle)]/92 backdrop-blur-md text-[12px] text-[var(--tadbir-text-secondary)] shadow-[0_1px_0_var(--tadbir-border-subtle)]">
              <tr>
                {selectable && (
                  <th scope="col" className="w-11 py-3 ps-4 pe-2 text-center">
                    <Checkbox
                      size="sm"
                      ariaLabel="انتخاب همه سطرهای این صفحه"
                      checked={pageSelection.allOnPageSelected}
                      indeterminate={
                        pageSelection.someOnPageSelected && !pageSelection.allOnPageSelected
                      }
                      onChange={() =>
                        setSelectedIds((prev) => togglePageSelection(pageRowIds, prev))
                      }
                    />
                  </th>
                )}
                {visibleColumns.map((col) => {
                  const alignCls =
                    col.align === 'left'
                      ? 'text-left'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-right';
                  const isSorted = sortColumnId === col.id;
                  const ariaSortValue =
                    col.sortable && col.sortValue
                      ? isSorted
                        ? sortDir === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                      : undefined;
                  return (
                    <th
                      key={col.id}
                      scope="col"
                      aria-sort={ariaSortValue}
                      className={`py-3 px-4 font-medium whitespace-nowrap ${alignCls} ${col.headerClassName ?? ''}`}
                    >
                      {col.sortable && col.sortValue ? (
                        <button
                          type="button"
                          onClick={() => handleSort(col)}
                          className={`inline-flex items-center gap-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] rounded ${
                            isSorted
                              ? 'text-[var(--tadbir-primary-text)] font-semibold'
                              : 'hover:text-[var(--tadbir-text-primary)]'
                          }`}
                        >
                          <span>{col.header}</span>
                          {isSorted ? (
                            sortDir === 'asc' ? (
                              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                            )
                          ) : (
                            <ArrowUpDown className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
                          )}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tadbir-border-subtle)]/75">
              {pagination.items.map((row) => {
                const id = getRowId(row);
                const isSelected = selectedIds.includes(id);
                return (
                  <tr
                    key={id}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (e) => {
                            if (e.key === 'Enter' && e.target === e.currentTarget) {
                              e.preventDefault();
                              onRowClick(row);
                            }
                          }
                        : undefined
                    }
                    className={`group/row transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tadbir-focus-ring)] ${
                      isSelected
                        ? 'bg-[var(--tadbir-surface-selected)]/90 shadow-[inset_-3px_0_0_var(--tadbir-primary)]'
                        : 'even:bg-[var(--tadbir-surface-subtle)]/35 hover:bg-[var(--tadbir-accent-wash)]'
                    } ${onRowClick ? 'cursor-pointer' : ''}`}
                  >
                    {selectable && (
                      <td
                        className="ps-4 pe-2 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className={`${densityMeta.rowMinHeightClass} flex items-center justify-center`}>
                          <Checkbox
                            size="sm"
                            ariaLabel={`انتخاب سطر ${id}`}
                            checked={isSelected}
                            onChange={() => toggleRow(id)}
                          />
                        </div>
                      </td>
                    )}
                    {visibleColumns.map((col) => {
                      const alignCls =
                        col.align === 'left'
                          ? 'text-left'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-right';
                      const justifyCls =
                        col.align === 'left'
                          ? 'justify-end'
                          : col.align === 'center'
                            ? 'justify-center'
                            : 'justify-start';
                      return (
                        <td
                          key={col.id}
                          className={`px-4 ${densityMeta.cellPaddingClass} ${alignCls} ${col.cellClassName ?? ''}`}
                        >
                          <div className={`${densityMeta.rowMinHeightClass} flex items-center ${justifyCls} min-w-0`}>
                            <div className="min-w-0 w-full">{col.render(row)}</div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination & Summary Footer */}
      {!loading && sortedData.length > 0 && (
        <div className="px-4 py-3 border-t border-[var(--tadbir-border-subtle)]/75 bg-[var(--tadbir-glass-subtle)]/70">
          <OceanPaginationFooter
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalPages={pagination.totalPages}
            totalFilteredItems={sortedData.length}
            totalUnfilteredItems={effectiveTotal}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={setPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setPage(1);
            }}
            pageSizeOptions={pageSizeOptions}
            footerSummary={footerSummary}
          />
        </div>
      )}
    </section>
  );
}
