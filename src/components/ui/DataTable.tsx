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
    triggerCsvDownload(headers, rows, csvFilename || 'woodsy-export.csv');
  };

  const toggleColumn = (id: string) => {
    setHiddenColumns((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (columns.length - prev.length <= 2) return prev; // Keep at least 2 columns
      return [...prev, id];
    });
  };

  return (
    <section className="woodsy-card overflow-hidden">
      {/* Top Toolbar */}
      <div className="p-4 border-b border-[#EDF0F6] dark:border-slate-800 flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {onSearchChange && (
              <div className="relative flex-1 min-w-0 w-full sm:min-w-[220px] sm:max-w-sm">
                <Search className="w-4 h-4 text-[#7B869B] dark:text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchValue ?? ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full h-9 bg-[#F4F7FE] hover:bg-white focus:bg-white border border-[#D4DFF2] focus:border-[#2563EB] focus:ring-3 focus:ring-[#2563EB]/14 rounded-xl pr-9 pl-8 text-[13px] text-[#0F172A] placeholder:text-[#96A0B5] transition-all focus:outline-none dark:bg-[#111B31] dark:hover:bg-[#142038] dark:focus:bg-[#142038] dark:border-slate-700/80 dark:focus:border-[#3B82F6] dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                {searchValue && (
                  <button
                    type="button"
                    aria-label="پاک کردن جستجو"
                    onClick={() => onSearchChange('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8A94A8] hover:text-[#0F172A] dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {toolbarFilters && (
              <Button
                variant={filtersOpen || (activeFiltersCount ?? 0) > 0 ? 'subtle' : 'secondary'}
                size="sm"
                icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((o) => !o)}
              >
                <span>فیلترها</span>
                {activeFiltersCount ? (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md bg-[#2563EB] text-white text-[11px] font-semibold tabular-nums">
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
                icon={<Columns3 className="w-3.5 h-3.5" />}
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
                    className="absolute left-0 mt-1.5 w-52 bg-white dark:bg-[#131F3B] border border-[#D4DFF2] dark:border-slate-700/80 rounded-2xl shadow-[0_14px_32px_-8px_rgba(30,58,138,0.16)] dark:shadow-[0_16px_38px_-8px_rgba(0,0,0,0.55)] p-1.5 z-40"
                  >
                    <p className="px-2.5 py-1.5 text-[11.5px] font-medium text-[#7A8499] dark:text-slate-400 border-b border-[#EDF0F6] dark:border-slate-800 mb-1">
                      نمایش ستون‌های جدول
                    </p>
                    {columns.map((col) => {
                      const visible = !hiddenColumns.includes(col.id);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => toggleColumn(col.id)}
                          className="w-full text-right px-2.5 py-1.5 rounded-xl text-[12.5px] flex items-center justify-between text-[#2A3447] hover:bg-[#F4F7FE] dark:text-slate-200 dark:hover:bg-slate-800/70 cursor-pointer"
                        >
                          <span className="truncate">{col.header}</span>
                          <span
                            className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                              visible
                                ? 'bg-[#2563EB] border-[#2563EB] text-white'
                                : 'border-[#CBD5E7] bg-white dark:border-slate-600 dark:bg-slate-900'
                            }`}
                          >
                            {visible && <Check className="w-3 h-3" />}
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
                icon={<Download className="w-3.5 h-3.5" />}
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
              <div className="pt-3 border-t border-[#EDF0F6] dark:border-slate-800 flex flex-wrap items-center gap-2.5">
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
              className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-[#EFF6FF] dark:bg-blue-500/15 border border-[#BFDBFE] dark:border-blue-500/30 rounded-xl"
            >
              <div className="flex items-center gap-2.5 text-[12.5px]">
                <span className="font-semibold text-[#1D4ED8] dark:text-blue-200 tabular-nums">
                  {formatPersianNumber(selectedIds.length)} مورد انتخاب شده
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-[#5B657A] hover:text-[#171F2E] dark:text-slate-300 dark:hover:text-white underline underline-offset-4 cursor-pointer"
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
                    icon={<Download className="w-3.5 h-3.5" />}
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
            <thead className="bg-[#F7F9FC] dark:bg-[#111A2B] border-b border-[#E3E7F0] dark:border-slate-800 text-[12px] text-[#5B657A] dark:text-slate-400">
              <tr>
                {selectable && (
                  <th className="w-11 py-3 pr-4 pl-2 text-center">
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
                            isSorted ? 'text-[#2563EB] dark:text-blue-400 font-semibold' : 'hover:text-[#0F172A] dark:hover:text-slate-200'
                          }`}
                        >
                          <span>{col.header}</span>
                          <ArrowUpDown className="w-3.5 h-3.5 opacity-75" />
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF0F6] dark:divide-slate-800/80">
              {pagedRows.map((row) => {
                const id = getRowId(row);
                const isSelected = selectedIds.includes(id);
                return (
                  <tr
                    key={id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`transition-colors duration-100 ${
                      isSelected
                        ? 'bg-[#EFF6FF]/70 dark:bg-blue-500/12'
                        : 'hover:bg-[#F4F7FE]/70 dark:hover:bg-slate-800/45'
                    } ${onRowClick ? 'cursor-pointer' : ''}`}
                  >
                    {selectable && (
                      <td
                        className="pr-4 pl-2 text-center"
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
        <div className="px-4 py-3 border-t border-[#EDF0F6] dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#111A2B] flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#5B657A] dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="tabular-nums">
              نمایش {formatPersianNumber((safePage - 1) * defaultPageSize + 1)} تا{' '}
              {formatPersianNumber(Math.min(safePage * defaultPageSize, sortedData.length))} از{' '}
              {formatPersianNumber(sortedData.length)} مورد
            </span>
            {footerSummary && (
              <>
                <span aria-hidden="true" className="text-[#CBD3E3] dark:text-slate-600">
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
            <span className="tabular-nums px-2 text-[#171F2E] dark:text-slate-200 font-medium">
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
