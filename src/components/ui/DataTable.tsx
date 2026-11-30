import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpDown,
  Check,
  Columns3,
  Download,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { EmptyState, TableSkeleton } from './StateViews';
import { formatPersianNumber } from '../../domain/formatters';
import { triggerCsvDownload } from '../../domain/analytics';
import { POPOVER_TRANSITION, SILK_EASE } from './motionPresets';

export type TableDensity = 'compact' | 'normal' | 'comfortable';

export interface DataTableColumn<T> {
  id: string;
  header: string;
  align?: 'right' | 'left' | 'center';
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  csvValue?: (row: T) => string | number;
  defaultHidden?: boolean;
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T) => React.ReactNode;
}

export interface BulkAction<T> {
  id: string;
  label: string;
  icon?: React.ReactNode;
  variant?: 'secondary' | 'danger' | 'subtle';
  onClick: (selectedRows: T[], clearSelection: () => void) => void;
}

export interface AdvancedDataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;
  loading?: boolean;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (q: string) => void;
  toolbarFilters?: React.ReactNode;
  activeFiltersCount?: number;
  bulkActions?: BulkAction<T>[];
  csvFilename?: string;
  defaultPageSize?: number;
  defaultSort?: { columnId: string; dir: 'asc' | 'desc' };
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  footerSummary?: React.ReactNode;
}

const DENSITY_ROW_HEIGHT: Record<TableDensity, string> = {
  compact: 'h-[44px] py-1.5',
  normal: 'h-[56px] py-2.5',
  comfortable: 'h-[68px] py-3.5',
};

export function AdvancedDataTable<T>({
  data,
  columns,
  getRowId,
  loading = false,
  searchPlaceholder = 'جستجو در جدول...',
  searchValue,
  onSearchChange,
  toolbarFilters,
  activeFiltersCount,
  bulkActions = [],
  csvFilename,
  defaultPageSize = 8,
  defaultSort,
  emptyTitle = 'موردی یافت نشد',
  emptyDescription = 'با تغییر فیلترها یا عبارت جستجو دوباره بررسی کنید.',
  emptyAction,
  onRowClick,
  selectable = true,
  footerSummary,
}: AdvancedDataTableProps<T>) {
  const [sortColumnId, setSortColumnId] = useState<string | null>(defaultSort?.columnId ?? null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(defaultSort?.dir ?? 'desc');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>(() =>
    columns.filter((c) => c.defaultHidden).map((c) => c.id)
  );
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const colMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPage(1);
  }, [data.length, searchValue]);

  useEffect(() => {
    const valid = new Set(data.map(getRowId));
    setSelectedIds((prev) => prev.filter((id) => valid.has(id)));
  }, [data, getRowId]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target as Node)) {
        setColMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenColumns.includes(c.id)),
    [columns, hiddenColumns]
  );

  const sortedData = useMemo(() => {
    if (!sortColumnId) return data;
    const col = columns.find((c) => c.id === sortColumnId);
    if (!col || !col.sortValue) return data;
    const arr = [...data];
    arr.sort((a, b) => {
      const va = col.sortValue!(a);
      const vb = col.sortValue!(b);
      let cmp = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), 'fa');
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [columns, data, sortColumnId, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / defaultPageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(
    () => sortedData.slice((safePage - 1) * defaultPageSize, safePage * defaultPageSize),
    [sortedData, safePage, defaultPageSize]
  );

  const selectedRows = useMemo(() => {
    const idSet = new Set(selectedIds);
    return sortedData.filter((row) => idSet.has(getRowId(row)));
  }, [sortedData, selectedIds, getRowId]);

  const allOnPageSelected =
    pagedRows.length > 0 && pagedRows.every((row) => selectedIds.includes(getRowId(row)));

  const toggleAllOnPage = () => {
    if (allOnPageSelected) {
      const pageIds = new Set(pagedRows.map(getRowId));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const next = new Set(selectedIds);
      pagedRows.forEach((row) => next.add(getRowId(row)));
      setSelectedIds(Array.from(next));
    }
  };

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

  const handleExportCsv = (rowsToExport: T[]) => {
    const exportCols = visibleColumns.filter((c) => c.csvValue);
    if (!exportCols.length) return;
    const headers = exportCols.map((c) => c.header);
    const rows = rowsToExport.map((row) => exportCols.map((c) => c.csvValue!(row)));
    triggerCsvDownload(headers, rows, csvFilename || 'tadbir-export.csv');
  };

  const toggleColumn = (id: string) => {
    setHiddenColumns((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (columns.length - prev.length <= 2) return prev;
      return [...prev, id];
    });
  };

  return (
    <section className="woodsy-card overflow-hidden">
      {/* Top Toolbar */}
      <div className="p-4 border-b border-[var(--tadbir-border-subtle)] flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {onSearchChange && (
              <div className="relative flex-1 min-w-0 w-full sm:min-w-[220px] sm:max-w-sm">
                <Search
                  aria-hidden="true"
                  className="w-4 h-4 text-[var(--tadbir-text-muted)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchValue ?? ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full h-9 bg-[var(--tadbir-control-bg)] hover:border-[var(--tadbir-control-border-hover)] border border-[var(--tadbir-control-border)] shadow-[0_1px_2px_rgba(15,23,42,0.025)] dark:shadow-none outline-none focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 rounded-[10px] ps-9 pe-8 text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none focus:outline-none"
                />
                {searchValue && (
                  <button
                    type="button"
                    aria-label="پاک کردن جستجو"
                    onClick={() => onSearchChange('')}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] cursor-pointer p-0.5 rounded-[6px]"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {toolbarFilters && (
              <Button
                variant={filtersOpen || (activeFiltersCount ?? 0) > 0 ? 'subtle' : 'secondary'}
                size="sm"
                icon={<SlidersHorizontal className="w-4 h-4" />}
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((o) => !o)}
              >
                <span>فیلترها</span>
                {activeFiltersCount ? (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-[6px] bg-[var(--tadbir-primary)] text-[var(--tadbir-primary-fg)] text-[11px] font-semibold tabular-nums">
                    {formatPersianNumber(activeFiltersCount)}
                  </span>
                ) : null}
              </Button>
            )}
          </div>

          {/* Table Controls: Columns, Export CSV */}
          <div className="flex items-center gap-2 shrink-0 self-end lg:self-auto">
            {/* Column Visibility Menu */}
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
                    {...POPOVER_TRANSITION}
                    className="absolute left-0 mt-1.5 w-52 bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] rounded-[16px] shadow-[0_14px_32px_-8px_rgba(15,23,42,0.16)] dark:shadow-[0_16px_38px_-8px_rgba(0,0,0,0.6)] p-1.5 z-40"
                  >
                    <p className="px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--tadbir-text-muted)] border-b border-[var(--tadbir-border-subtle)] mb-1">
                      نمایش ستون‌های جدول
                    </p>
                    {columns.map((col) => {
                      const visible = !hiddenColumns.includes(col.id);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => toggleColumn(col.id)}
                          className="w-full text-right px-2.5 py-1.5 rounded-[10px] text-[12.5px] flex items-center justify-between text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] cursor-pointer"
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

            {csvFilename && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Download className="w-4 h-4" />}
                onClick={() =>
                  handleExportCsv(selectedRows.length > 0 ? selectedRows : sortedData)
                }
              >
                خروجی CSV
              </Button>
            )}
          </div>
        </div>

        {/* Collapsible Filter Panel — Hidden by Default */}
        <AnimatePresence initial={false}>
          {toolbarFilters && filtersOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: SILK_EASE }}
              className="overflow-hidden"
            >
              <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] flex flex-wrap items-center gap-2.5">
                {toolbarFilters}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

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
              <div className="flex items-center gap-2.5 text-[12.5px]">
                <span className="font-semibold text-[var(--tadbir-primary-text)] tabular-nums">
                  {formatPersianNumber(selectedIds.length)} مورد انتخاب شده
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] underline underline-offset-4 cursor-pointer"
                >
                  لغو انتخاب
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {bulkActions.map((act) => (
                  <Button
                    key={act.id}
                    variant={act.variant ?? 'secondary'}
                    size="sm"
                    icon={act.icon}
                    onClick={() => act.onClick(selectedRows, () => setSelectedIds([]))}
                  >
                    {act.label}
                  </Button>
                ))}
                {csvFilename && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Download className="w-4 h-4" />}
                    onClick={() => handleExportCsv(selectedRows)}
                  >
                    خروجی انتخاب‌شده‌ها
                  </Button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Table Body */}
      {loading ? (
        <TableSkeleton rows={Math.min(defaultPageSize, 6)} columns={visibleColumns.length} />
      ) : sortedData.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-[var(--tadbir-surface-subtle)] border-b border-[var(--tadbir-border)] text-[12px] text-[var(--tadbir-text-secondary)]">
              <tr>
                {selectable && (
                  <th className="w-11 py-3 ps-4 pe-2 text-center">
                    <Checkbox
                      size="sm"
                      ariaLabel="انتخاب همه سطرهای این صفحه"
                      checked={allOnPageSelected}
                      onChange={toggleAllOnPage}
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
                  return (
                    <th
                      key={col.id}
                      className={`py-3 px-4 font-medium whitespace-nowrap ${alignCls} ${col.headerClassName ?? ''}`}
                    >
                      {col.sortable && col.sortValue ? (
                        <button
                          type="button"
                          onClick={() => handleSort(col)}
                          className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isSorted
                              ? 'text-[var(--tadbir-primary-text)] font-semibold'
                              : 'hover:text-[var(--tadbir-text-primary)]'
                          }`}
                        >
                          <span>{col.header}</span>
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
              {pagedRows.map((row) => {
                const id = getRowId(row);
                const isSelected = selectedIds.includes(id);
                return (
                  <tr
                    key={id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`transition-colors duration-100 motion-reduce:transition-none ${
                      isSelected
                        ? 'bg-[var(--tadbir-surface-selected)]/70'
                        : 'hover:bg-[var(--tadbir-surface-hover)]/70'
                    } ${onRowClick ? 'cursor-pointer' : ''}`}
                  >
                    {selectable && (
                      <td
                        className="ps-4 pe-2 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Checkbox
                          size="sm"
                          ariaLabel={`انتخاب سطر ${id}`}
                          checked={isSelected}
                          onChange={() => toggleRow(id)}
                        />
                      </td>
                    )}
                    {visibleColumns.map((col) => {
                      const alignCls =
                        col.align === 'left'
                          ? 'text-left'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-right';
                      return (
                        <td
                          key={col.id}
                          className={`px-4 ${DENSITY_ROW_HEIGHT.normal} ${alignCls} ${col.cellClassName ?? ''}`}
                        >
                          {col.render(row)}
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
        <div className="px-4 py-3 border-t border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)] flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[var(--tadbir-text-secondary)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="tabular-nums">
              نمایش {formatPersianNumber((safePage - 1) * defaultPageSize + 1)} تا{' '}
              {formatPersianNumber(Math.min(safePage * defaultPageSize, sortedData.length))} از{' '}
              {formatPersianNumber(sortedData.length)} مورد
            </span>
            {footerSummary && (
              <>
                <span aria-hidden="true" className="text-[var(--tadbir-border-strong)]">
                  ·
                </span>
                {footerSummary}
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              قبلی
            </Button>
            <span className="tabular-nums px-2 text-[var(--tadbir-text-primary)] font-medium">
              صفحه {formatPersianNumber(safePage)} از {formatPersianNumber(totalPages)}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              بعدی
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
