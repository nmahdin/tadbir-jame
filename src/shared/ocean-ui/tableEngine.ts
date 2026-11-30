import type { DensityMode, SavedTableView } from '../../core/types';
import { normalizeSearchText } from '../../core/navigation/navigationRegistry';

export type TableDensity = 'compact' | 'normal' | 'comfortable';

export interface TableDensityMeta {
  tableDensity: TableDensity;
  densityMode: DensityMode;
  minRowHeightPx: 44 | 56 | 68;
  labelFa: string;
  rowMinHeightClass: string;
  cellPaddingClass: string;
}

const DENSITY_META_MAP: Record<TableDensity, TableDensityMeta> = {
  compact: {
    tableDensity: 'compact',
    densityMode: 'professional',
    minRowHeightPx: 44,
    labelFa: 'حرفه‌ای (فشرده)',
    rowMinHeightClass: 'min-h-[44px]',
    cellPaddingClass: 'py-1.5 px-3 text-[12.5px]',
  },
  normal: {
    tableDensity: 'normal',
    densityMode: 'balanced',
    minRowHeightPx: 56,
    labelFa: 'متعادل',
    rowMinHeightClass: 'min-h-[56px]',
    cellPaddingClass: 'py-2.5 px-3.5 text-[13px]',
  },
  comfortable: {
    tableDensity: 'comfortable',
    densityMode: 'simple',
    minRowHeightPx: 68,
    labelFa: 'ساده (راحت)',
    rowMinHeightClass: 'min-h-[68px]',
    cellPaddingClass: 'py-3.5 px-4 text-[13.5px]',
  },
};

export function normalizeTableDensity(density?: DensityMode | TableDensity | null): TableDensity {
  if (density === 'professional' || density === 'compact') return 'compact';
  if (density === 'simple' || density === 'comfortable') return 'comfortable';
  return 'normal';
}

export function getTableDensityMeta(density?: DensityMode | TableDensity | null): TableDensityMeta {
  return DENSITY_META_MAP[normalizeTableDensity(density)];
}

export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 20;

export function matchesNormalizedQuery(
  haystacks: ReadonlyArray<string | number | boolean | null | undefined>,
  rawQuery: string
): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;
  const combined = haystacks
    .filter((item) => item !== null && item !== undefined && item !== false)
    .map((item) => normalizeSearchText(String(item)))
    .join(' ');
  return combined.includes(q);
}

export type SortValue = string | number | null | undefined;

function isEmptySortValue(val: SortValue): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return Number.isNaN(val);
  return String(val).trim() === '';
}

export function compareSortValues(a: SortValue, b: SortValue): number {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  return String(a).localeCompare(String(b), 'fa', { numeric: true, sensitivity: 'base' });
}

export function sortTableRows<T>(params: {
  rows: readonly T[];
  sortKey: string | null;
  sortDir: 'asc' | 'desc';
  getSortValue?: (row: T) => SortValue;
  getRowId: (row: T) => string;
  nullsLast?: boolean;
}): T[] {
  const { rows, sortKey, sortDir, getSortValue, getRowId, nullsLast = true } = params;
  if (!sortKey || !getSortValue) return [...rows];

  const factor = sortDir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = getSortValue(a);
    const bv = getSortValue(b);
    const aEmpty = isEmptySortValue(av);
    const bEmpty = isEmptySortValue(bv);

    if (nullsLast) {
      if (aEmpty && !bEmpty) return 1;
      if (!aEmpty && bEmpty) return -1;
      if (aEmpty && bEmpty) return getRowId(a).localeCompare(getRowId(b), 'en');
    }

    const cmp = compareSortValues(av, bv) * factor;
    if (cmp !== 0) return cmp;
    return getRowId(a).localeCompare(getRowId(b), 'en');
  });
}

export interface GroupedBucket<T> {
  groupLabel: string | null;
  items: T[];
}

export function groupTableRows<T>(params: {
  rows: readonly T[];
  groupByKey: string | null;
  getGroupValue?: (row: T) => string | null | undefined;
  fallbackLabel?: string;
}): GroupedBucket<T>[] {
  const { rows, groupByKey, getGroupValue, fallbackLabel = 'سایر' } = params;
  if (!groupByKey || !getGroupValue) {
    return [{ groupLabel: null, items: [...rows] }];
  }

  const buckets = new Map<string, T[]>();
  for (const row of rows) {
    const raw = getGroupValue(row);
    const key = raw && raw.trim() ? raw.trim() : fallbackLabel;
    const list = buckets.get(key);
    if (list) {
      list.push(row);
    } else {
      buckets.set(key, [row]);
    }
  }
  return Array.from(buckets.entries()).map(([groupLabel, items]) => ({ groupLabel, items }));
}

export interface PaginatedResult<T> {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  items: T[];
}

export function paginateRows<T>(params: {
  rows: readonly T[];
  page: number;
  pageSize: number;
}): PaginatedResult<T> {
  const totalItems = params.rows.length;
  const safePageSize = Math.max(1, Math.floor(params.pageSize) || DEFAULT_PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(Math.max(1, Math.floor(params.page) || 1), totalPages);

  if (totalItems === 0) {
    return {
      page: 1,
      pageSize: safePageSize,
      totalItems: 0,
      totalPages: 1,
      startIndex: 0,
      endIndex: 0,
      items: [],
    };
  }

  const zeroStart = (safePage - 1) * safePageSize;
  const items = params.rows.slice(zeroStart, zeroStart + safePageSize);
  return {
    page: safePage,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    startIndex: zeroStart + 1,
    endIndex: Math.min(totalItems, zeroStart + safePageSize),
    items,
  };
}

export function reconcileSelection(params: {
  selectedIds: readonly string[];
  validRowIds: ReadonlySet<string> | readonly string[];
  previousWorkspaceKey?: string | null;
  nextWorkspaceKey?: string | null;
}): string[] {
  const { selectedIds, validRowIds, previousWorkspaceKey, nextWorkspaceKey } = params;
  if (
    previousWorkspaceKey !== undefined &&
    nextWorkspaceKey !== undefined &&
    previousWorkspaceKey !== nextWorkspaceKey
  ) {
    return [];
  }
  const validSet = validRowIds instanceof Set ? validRowIds : new Set(validRowIds);
  const seen = new Set<string>();
  const next: string[] = [];
  for (const id of selectedIds) {
    if (validSet.has(id) && !seen.has(id)) {
      seen.add(id);
      next.push(id);
    }
  }
  return next;
}

export interface PageSelectionState {
  allOnPageSelected: boolean;
  someOnPageSelected: boolean;
  pageSelectedCount: number;
  totalSelectedCount: number;
}

export function computePageSelectionState(
  pageRowIds: readonly string[],
  selectedIds: readonly string[]
): PageSelectionState {
  const selectedSet = new Set(selectedIds);
  let pageSelectedCount = 0;
  for (const id of pageRowIds) {
    if (selectedSet.has(id)) pageSelectedCount += 1;
  }
  return {
    allOnPageSelected: pageRowIds.length > 0 && pageSelectedCount === pageRowIds.length,
    someOnPageSelected: pageSelectedCount > 0 && pageSelectedCount < pageRowIds.length,
    pageSelectedCount,
    totalSelectedCount: selectedSet.size,
  };
}

export function togglePageSelection(
  pageRowIds: readonly string[],
  selectedIds: readonly string[]
): string[] {
  const state = computePageSelectionState(pageRowIds, selectedIds);
  if (state.allOnPageSelected) {
    const pageSet = new Set(pageRowIds);
    return selectedIds.filter((id) => !pageSet.has(id));
  }
  const next = new Set(selectedIds);
  for (const id of pageRowIds) {
    next.add(id);
  }
  return Array.from(next);
}

export interface ColumnDescriptor {
  id: string;
  mandatory?: boolean;
  defaultHidden?: boolean;
  hideInSimple?: boolean;
}

export interface SanitizedColumnPreferences {
  columnOrder: string[];
  hiddenColumnIds: string[];
  visibleColumnIds: string[];
}

export function sanitizeColumnPreferences(params: {
  columns: readonly ColumnDescriptor[];
  columnOrder?: readonly string[];
  hiddenColumnIds?: readonly string[];
  mandatoryColumnIds?: readonly string[];
  minVisibleColumns?: number;
  density?: DensityMode | TableDensity;
}): SanitizedColumnPreferences {
  const {
    columns,
    columnOrder = [],
    hiddenColumnIds = [],
    mandatoryColumnIds = [],
    minVisibleColumns = 1,
    density,
  } = params;

  const colMap = new Map(columns.map((c) => [c.id, c]));
  const allIds = columns.map((c) => c.id);

  const validOrder: string[] = [];
  const seenOrder = new Set<string>();
  for (const id of columnOrder) {
    if (colMap.has(id) && !seenOrder.has(id)) {
      seenOrder.add(id);
      validOrder.push(id);
    }
  }
  for (const id of allIds) {
    if (!seenOrder.has(id)) {
      seenOrder.add(id);
      validOrder.push(id);
    }
  }

  const mandatorySet = new Set<string>(mandatoryColumnIds.filter((id) => colMap.has(id)));
  for (const col of columns) {
    if (col.mandatory) mandatorySet.add(col.id);
  }
  if (mandatorySet.size === 0 && validOrder.length > 0) {
    mandatorySet.add(validOrder[0]);
  }

  const normalizedDensity = normalizeTableDensity(density);
  const hiddenSet = new Set<string>(
    hiddenColumnIds.filter((id) => colMap.has(id) && !mandatorySet.has(id))
  );

  // Respect hideInSimple only when density is simple/comfortable and enough columns remain
  const effectiveVisibleIds = () =>
    validOrder.filter((id) => {
      if (hiddenSet.has(id)) return false;
      const col = colMap.get(id)!;
      if (normalizedDensity === 'comfortable' && col.hideInSimple && !mandatorySet.has(id)) {
        return false;
      }
      return true;
    });

  let visibleColumnIds = effectiveVisibleIds();
  const minRequired = Math.min(Math.max(1, minVisibleColumns), validOrder.length);

  // Restore hidden columns from order if count drops below minRequired
  if (visibleColumnIds.length < minRequired) {
    for (const id of validOrder) {
      if (hiddenSet.has(id)) {
        hiddenSet.delete(id);
        visibleColumnIds = effectiveVisibleIds();
        if (visibleColumnIds.length >= minRequired) break;
      }
    }
  }

  // Final safeguard if hideInSimple hid too many columns
  if (visibleColumnIds.length < minRequired) {
    visibleColumnIds = validOrder.filter((id) => !hiddenSet.has(id));
  }

  return {
    columnOrder: validOrder,
    hiddenColumnIds: validOrder.filter((id) => hiddenSet.has(id)),
    visibleColumnIds,
  };
}

export function resetColumnPreferences(columns: readonly ColumnDescriptor[]): SanitizedColumnPreferences {
  const defaultHidden = columns
    .filter((c) => c.defaultHidden && !c.mandatory)
    .map((c) => c.id);
  return sanitizeColumnPreferences({
    columns,
    columnOrder: columns.map((c) => c.id),
    hiddenColumnIds: defaultHidden,
  });
}

export function filterAccessibleSavedViews(params: {
  views: readonly SavedTableView[];
  tableId: string;
  workspaceId?: string;
  availableColumnIds: readonly string[];
  canUseView?: (view: SavedTableView) => boolean;
}): SavedTableView[] {
  const { views, tableId, workspaceId, availableColumnIds, canUseView } = params;
  const colSet = new Set(availableColumnIds);

  return views
    .filter((v) => v.tableId === tableId)
    .filter((v) => {
      if (workspaceId && v.workspaceId && v.workspaceId !== workspaceId) {
        return false;
      }
      if (canUseView && !canUseView(v)) return false;
      return true;
    })
    .map((v) => ({
      ...v,
      columnOrder: v.columnOrder.filter((id) => colSet.has(id)),
      visibleColumnIds: v.visibleColumnIds.filter((id) => colSet.has(id)),
    }))
    .filter((v) => v.visibleColumnIds.length > 0 || availableColumnIds.length === 0);
}

export function getSavedViewScopeLabelFa(visibility: SavedTableView['visibility']): string {
  if (visibility === 'personal') return 'شخصی · ذخیره محلی مرورگر';
  if (visibility === 'team') return 'ذخیره محلی (بدون همگام‌سازی سرور)';
  return 'پیش‌فرض محلی همین مرورگر';
}

export type ResolvedDataState =
  | 'restricted'
  | 'error'
  | 'temporarily_unavailable'
  | 'initial_loading'
  | 'empty_catalog'
  | 'empty_filtered'
  | 'ready';

export function resolveDataPresentationState(params: {
  restricted?: boolean;
  error?: boolean;
  unavailable?: boolean;
  loading?: boolean;
  visibleCount: number;
  totalUnfilteredCount: number;
  hasActiveFilters?: boolean;
}): ResolvedDataState {
  if (params.restricted) return 'restricted';
  if (params.error) return 'error';
  if (params.unavailable) return 'temporarily_unavailable';
  if (params.loading && params.totalUnfilteredCount === 0 && params.visibleCount === 0) {
    return 'initial_loading';
  }
  if (params.loading && params.visibleCount === 0 && !params.hasActiveFilters) {
    return 'initial_loading';
  }
  if (params.visibleCount === 0) {
    if (params.totalUnfilteredCount === 0 && !params.hasActiveFilters) {
      return 'empty_catalog';
    }
    return 'empty_filtered';
  }
  return 'ready';
}

export interface ActiveFilterChip {
  id: string;
  label: string;
  valueLabel: string;
  onRemove: () => void;
}
