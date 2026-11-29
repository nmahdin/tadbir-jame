import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  Columns3,
  Layers,
  Search,
  Trash2,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { toPersianDigits } from '../../core/logic/platformRules';
import { OceanButton, OceanInput, OceanSelect } from './OceanPrimitives';
import { OceanEmptyState } from './OceanOverlays';

export interface OceanColumn<T> {
  id: string;
  label: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  groupValue?: (row: T) => string;
  render: (row: T) => React.ReactNode;
  hideInSimple?: boolean;
  align?: 'right' | 'left';
}

interface OceanDataTableProps<T extends { id: string }> {
  tableId: string;
  rows: T[];
  columns: OceanColumn<T>[];
  searchPlaceholder?: string;
  searchPredicate?: (row: T, q: string) => boolean;
  filters?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  enableViewConfig?: boolean;
}

export function OceanDataTable<T extends { id: string }>({
  tableId,
  rows,
  columns,
  searchPlaceholder = 'جستجو در جدول...',
  searchPredicate,
  filters,
  emptyTitle = 'موردی برای نمایش وجود ندارد',
  emptyDescription = 'با معیارهای فیلتر فعلی رکوردی یافت نشد.',
  onRowClick,
  enableViewConfig = true,
}: OceanDataTableProps<T>) {
  const { density, savedViews, saveTableView, deleteTableView } = useTadbir();

  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [groupByKey, setGroupByKey] = useState<string | null>(null);
  const [columnOrder, setColumnOrder] = useState<string[]>(() => columns.map((c) => c.id));
  const [hiddenColumnIds, setHiddenColumnIds] = useState<string[]>([]);
  const [configOpen, setConfigOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [newViewVisibility, setNewViewVisibility] = useState<'personal' | 'team' | 'workspace_default'>('personal');

  const tableSavedViews = useMemo(
    () => savedViews.filter((v) => v.tableId === tableId),
    [savedViews, tableId]
  );

  const orderedVisibleColumns = useMemo(() => {
    const map = new Map(columns.map((c) => [c.id, c]));
    const fullOrder = [
      ...columnOrder.filter((id) => map.has(id)),
      ...columns.map((c) => c.id).filter((id) => !columnOrder.includes(id)),
    ];
    return fullOrder
      .map((id) => map.get(id)!)
      .filter((col) => {
        if (hiddenColumnIds.includes(col.id)) return false;
        if (density === 'simple' && col.hideInSimple) return false;
        return true;
      });
  }, [columns, columnOrder, hiddenColumnIds, density]);

  const groupableColumns = useMemo(
    () => columns.filter((c) => typeof c.groupValue === 'function'),
    [columns]
  );

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows;
    if (q && searchPredicate) {
      list = rows.filter((r) => searchPredicate(r, q));
    }
    if (sortKey) {
      const col = columns.find((c) => c.id === sortKey);
      if (col?.sortValue) {
        list = [...list].sort((a, b) => {
          const av = col.sortValue!(a);
          const bv = col.sortValue!(b);
          const cmp =
            typeof av === 'number' && typeof bv === 'number'
              ? av - bv
              : String(av).localeCompare(String(bv), 'fa');
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
    }
    return list;
  }, [rows, query, searchPredicate, sortKey, sortDir, columns]);

  const groupedRows = useMemo(() => {
    if (!groupByKey) return [{ groupLabel: null as string | null, items: filteredAndSorted }];
    const col = columns.find((c) => c.id === groupByKey);
    if (!col?.groupValue) return [{ groupLabel: null as string | null, items: filteredAndSorted }];
    const buckets = new Map<string, T[]>();
    for (const r of filteredAndSorted) {
      const key = col.groupValue(r) || 'سایر';
      const arr = buckets.get(key) ?? [];
      arr.push(r);
      buckets.set(key, arr);
    }
    return Array.from(buckets.entries()).map(([groupLabel, items]) => ({ groupLabel, items }));
  }, [filteredAndSorted, groupByKey, columns]);

  const rowPadClass =
    density === 'professional'
      ? 'py-2 px-3 text-[12.5px]'
      : density === 'simple'
        ? 'py-3.5 px-4 text-[13.5px]'
        : 'py-2.5 px-3.5 text-[13px]';

  const handleSort = (colId: string) => {
    if (sortKey === colId) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(colId);
      setSortDir('asc');
    }
  };

  const toggleColumnVisibility = (colId: string) => {
    setHiddenColumnIds((prev) =>
      prev.includes(colId) ? prev.filter((id) => id !== colId) : [...prev, colId]
    );
  };

  const moveColumn = (colId: string, dir: -1 | 1) => {
    setColumnOrder((prev) => {
      const idx = prev.indexOf(colId);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const applySavedView = (viewId: string) => {
    const found = tableSavedViews.find((v) => v.id === viewId);
    if (!found) return;
    setColumnOrder(found.columnOrder);
    setHiddenColumnIds(columns.map((c) => c.id).filter((id) => !found.visibleColumnIds.includes(id)));
    setSortKey(found.sortKey);
    setSortDir(found.sortDir);
    setGroupByKey(found.groupByKey);
  };

  const handleSaveView = () => {
    const trimmed = newViewName.trim();
    if (!trimmed) return;
    saveTableView({
      tableId,
      name: trimmed,
      visibility: newViewVisibility,
      visibleColumnIds: orderedVisibleColumns.map((c) => c.id),
      columnOrder,
      sortKey,
      sortDir,
      groupByKey,
    });
    setNewViewName('');
  };

  return (
    <div className="woodsy-card ocean-data-table p-4 sm:p-5 space-y-3.5">
      {/* Toolbar */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
          {searchPredicate && (
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[var(--ocean-ink-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <OceanInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="pr-9 h-9"
              />
            </div>
          )}
          {filters && <div className="flex items-center flex-wrap gap-2">{filters}</div>}
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {enableViewConfig && groupableColumns.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[var(--ocean-ink-muted)]" />
              <select
                aria-label="گروه‌بندی جدول"
                value={groupByKey ?? ''}
                onChange={(e) => setGroupByKey(e.target.value || null)}
                className="h-9 px-2.5 rounded-[12px] bg-[var(--ocean-surface)] border border-[var(--ocean-border)] text-[12px] text-[var(--ocean-ink-secondary)] cursor-pointer"
              >
                <option value="">بدون گروه‌بندی</option>
                {groupableColumns.map((col) => (
                  <option key={col.id} value={col.id}>
                    گروه‌بندی بر اساس {col.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {enableViewConfig && (
            <OceanButton
              variant={configOpen ? 'primary' : 'secondary'}
              size="sm"
              icon={<Columns3 className="w-3.5 h-3.5" />}
              onClick={() => setConfigOpen((v) => !v)}
              aria-expanded={configOpen}
            >
              تنظیم نما ({toPersianDigits(orderedVisibleColumns.length)})
            </OceanButton>
          )}
        </div>
      </div>

      {/* Saved Views Strip */}
      {enableViewConfig && tableSavedViews.length > 0 && (
        <div className="flex items-center flex-wrap gap-1.5 text-[12px]">
          <span className="text-[var(--ocean-ink-muted)] flex items-center gap-1">
            <Bookmark className="w-3.5 h-3.5" />
            نماهای ذخیره‌شده:
          </span>
          {tableSavedViews.map((v) => (
            <span
              key={v.id}
              className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--ocean-border)] bg-[var(--ocean-panel)] px-2 py-0.5"
            >
              <button
                type="button"
                onClick={() => applySavedView(v.id)}
                className="text-[var(--ocean-ink)] hover:text-[var(--ocean-primary)] font-medium cursor-pointer"
              >
                {v.name}
              </button>
              <span className="text-[10.5px] text-[var(--ocean-ink-muted)]">
                ({v.visibility === 'personal' ? 'شخصی' : v.visibility === 'team' ? 'تیمی' : 'پیش‌فرض'})
              </span>
              <button
                type="button"
                onClick={() => deleteTableView(v.id)}
                aria-label={`حذف نمای ${v.name}`}
                className="text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-error-fg)] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Controlled View Customization Panel (Columns, Order, Save View) */}
      {enableViewConfig && configOpen && (
        <div className="ocean-panel p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-[12.5px] font-semibold text-[var(--ocean-ink)]">
                ستون‌های قابل نمایش و ترتیب آن‌ها
              </p>
              <div className="space-y-1.5">
                {columnOrder
                  .filter((id) => columns.some((c) => c.id === id))
                  .map((colId, idx) => {
                    const col = columns.find((c) => c.id === colId)!;
                    const visible = !hiddenColumnIds.includes(col.id);
                    return (
                      <div
                        key={col.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[10px] bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)] text-[12px]"
                      >
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={visible}
                            onChange={() => toggleColumnVisibility(col.id)}
                            className="accent-[var(--tadbir-primary)]"
                          />
                          <span className="text-[var(--ocean-ink)]">{col.label}</span>
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveColumn(col.id, -1)}
                            aria-label={`انتقال ستون ${col.label} به بالا`}
                            className="p-1 rounded hover:bg-[var(--ocean-hover)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === columnOrder.length - 1}
                            onClick={() => moveColumn(col.id, 1)}
                            aria-label={`انتقال ستون ${col.label} به پایین`}
                            className="p-1 rounded hover:bg-[var(--ocean-hover)] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-[12.5px] font-semibold text-[var(--ocean-ink)]">
                ذخیره نمای سفارشی (بدون تغییر در مجوزهای دسترسی)
              </p>
              <OceanInput
                value={newViewName}
                onChange={(e) => setNewViewName(e.target.value)}
                placeholder="نام نما (مثلاً: نمای مالی فشرده)"
                aria-label="نام نمای جدید"
              />
              <OceanSelect
                aria-label="سطح اشتراک‌گذاری نما"
                value={newViewVisibility}
                onChange={(e) =>
                  setNewViewVisibility(e.target.value as 'personal' | 'team' | 'workspace_default')
                }
                options={[
                  { value: 'personal', label: 'نمای شخصی من' },
                  { value: 'team', label: 'نمای اشتراکی تیم' },
                  { value: 'workspace_default', label: 'نمای پیش‌فرض فضای کاری' },
                ]}
              />
              <OceanButton
                variant="primary"
                size="sm"
                onClick={handleSaveView}
                disabled={!newViewName.trim()}
              >
                ذخیره نمای فعلی
              </OceanButton>
            </div>
          </div>
        </div>
      )}

      {/* Results Area */}
      {filteredAndSorted.length === 0 ? (
        <OceanEmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="space-y-4">
          {groupedRows.map((group) => (
            <div key={group.groupLabel ?? '__all__'} className="space-y-2">
              {group.groupLabel && (
                <div className="flex items-center justify-between text-[12px] font-semibold text-[var(--ocean-primary)] px-1">
                  <span>{group.groupLabel}</span>
                  <span className="tabular-nums text-[var(--ocean-ink-muted)]">
                    {toPersianDigits(group.items.length)} مورد
                  </span>
                </div>
              )}

              {/* Desktop / Tablet Data Table */}
              <div className="hidden sm:block rounded-[16px] border border-[var(--ocean-border)] overflow-x-auto bg-[var(--ocean-surface)]">
                <table className="w-full border-collapse text-right">
                  <thead>
                    <tr className="border-b border-[var(--ocean-border)] bg-[var(--ocean-panel)]">
                      {orderedVisibleColumns.map((col) => (
                        <th
                          key={col.id}
                          scope="col"
                          className={`py-2.5 px-3.5 text-[12px] font-semibold text-[var(--ocean-ink-secondary)] whitespace-nowrap ${
                            col.align === 'left' ? 'text-left' : 'text-right'
                          }`}
                        >
                          {col.sortable && col.sortValue ? (
                            <button
                              type="button"
                              onClick={() => handleSort(col.id)}
                              className="inline-flex items-center gap-1 hover:text-[var(--ocean-primary)] cursor-pointer"
                            >
                              <span>{col.label}</span>
                              <ArrowUpDown className="w-3.5 h-3.5 opacity-60" />
                            </button>
                          ) : (
                            col.label
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
                    {group.items.map((row) => (
                      <tr
                        key={row.id}
                        onClick={onRowClick ? () => onRowClick(row) : undefined}
                        className={`transition-colors duration-120 ${
                          onRowClick
                            ? 'hover:bg-[var(--ocean-hover)] cursor-pointer'
                            : 'hover:bg-[var(--ocean-panel)]/70'
                        }`}
                      >
                        {orderedVisibleColumns.map((col) => (
                          <td
                            key={col.id}
                            className={`${rowPadClass} text-[var(--ocean-ink)] align-middle ${
                              col.align === 'left' ? 'text-left' : 'text-right'
                            }`}
                          >
                            {col.render(row)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards (<640px — Zero horizontal page overflow) */}
              <div className="sm:hidden space-y-2.5">
                {group.items.map((row) => (
                  <div
                    key={row.id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`rounded-[16px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-3.5 space-y-2 ${
                      onRowClick ? 'cursor-pointer active:bg-[var(--ocean-hover)]' : ''
                    }`}
                  >
                    {orderedVisibleColumns.map((col) => (
                      <div key={col.id} className="flex items-start justify-between gap-3 text-[12.5px]">
                        <span className="text-[var(--ocean-ink-muted)] shrink-0">{col.label}</span>
                        <div className="text-left min-w-0 text-[var(--ocean-ink)]">{col.render(row)}</div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Quiet Footer Count */}
      <div className="flex items-center justify-between text-[12px] text-[var(--ocean-ink-muted)] px-1 tabular-nums">
        <span>
          نمایش {toPersianDigits(filteredAndSorted.length)} از {toPersianDigits(rows.length)} رکورد
        </span>
        <span>
          چگالی نمایش:{' '}
          {density === 'simple' ? 'ساده' : density === 'balanced' ? 'متعادل' : 'حرفه‌ای'}
        </span>
      </div>
    </div>
  );
}
