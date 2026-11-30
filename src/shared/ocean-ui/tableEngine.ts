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
  restricted?: boolean;
}): string[] {
  const {
    selectedIds,
    validRowIds,
    previousWorkspaceKey,
    nextWorkspaceKey,
    restricted = false,
  } = params;
  if (restricted) {
    return [];
  }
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

export function resolveExportTargetRows<T>(params: {
  scope: 'filtered' | 'selected';
  filteredRows: readonly T[];
  selectedRows: readonly T[];
  restricted?: boolean;
  canExport?: boolean;
}): { allowed: boolean; rows: T[]; reason?: string } {
  const { scope, filteredRows, selectedRows, restricted = false, canExport = true } = params;
  if (restricted || !canExport) {
    return { allowed: false, rows: [], reason: 'دسترسی خروجی گرفتن برای نقش فعلی مجاز نیست.' };
  }
  if (scope === 'selected') {
    if (selectedRows.length === 0) {
      return { allowed: false, rows: [], reason: 'هیچ سطری انتخاب نشده است.' };
    }
    return { allowed: true, rows: [...selectedRows] };
  }
  if (filteredRows.length === 0) {
    return { allowed: false, rows: [], reason: 'سطری برای خروجی وجود ندارد.' };
  }
  return { allowed: true, rows: [...filteredRows] };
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

/**
 * UX-048: Resolve canonical mandatory/identity columns from schema order (`columns[0]`),
 * never from user-reordered `columnOrder[0]`.
 */
export function resolveMandatoryColumnIds(
  columns: readonly ColumnDescriptor[],
  mandatoryColumnIds: readonly string[] = [],
  identityColumnIds: readonly string[] = []
): string[] {
  const colIds = new Set(columns.map((c) => c.id));
  const result: string[] = [];
  const seen = new Set<string>();
  const addId = (id: string) => {
    if (colIds.has(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  };

  for (const id of identityColumnIds) addId(id);
  for (const id of mandatoryColumnIds) addId(id);
  for (const col of columns) {
    if (col.mandatory) addId(col.id);
  }
  if (result.length === 0 && columns.length > 0) {
    addId(columns[0].id);
  }
  return result;
}

export function sanitizeColumnPreferences(params: {
  columns: readonly ColumnDescriptor[];
  columnOrder?: readonly string[];
  hiddenColumnIds?: readonly string[];
  mandatoryColumnIds?: readonly string[];
  identityColumnIds?: readonly string[];
  minVisibleColumns?: number;
  density?: DensityMode | TableDensity;
}): SanitizedColumnPreferences {
  const {
    columns,
    columnOrder = [],
    hiddenColumnIds = [],
    mandatoryColumnIds = [],
    identityColumnIds = [],
    minVisibleColumns = 1,
  } = params;
  // UX-044: density strictly controls spacing/readability and must never hide columns.
  void params.density;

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

  // UX-048: Mandatory identity column stays tied to canonical schema definition, not validOrder[0]
  const mandatorySet = new Set<string>(
    resolveMandatoryColumnIds(columns, mandatoryColumnIds, identityColumnIds)
  );

  const hiddenSet = new Set<string>(
    hiddenColumnIds.filter((id) => colMap.has(id) && !mandatorySet.has(id))
  );

  let visibleColumnIds = validOrder.filter((id) => !hiddenSet.has(id));
  const minRequired = Math.min(Math.max(1, minVisibleColumns), validOrder.length);

  if (visibleColumnIds.length < minRequired) {
    for (const id of validOrder) {
      if (hiddenSet.has(id)) {
        hiddenSet.delete(id);
        visibleColumnIds = validOrder.filter((x) => !hiddenSet.has(x));
        if (visibleColumnIds.length >= minRequired) break;
      }
    }
  }

  return {
    columnOrder: validOrder,
    hiddenColumnIds: validOrder.filter((id) => hiddenSet.has(id)),
    visibleColumnIds,
  };
}

export function resetColumnPreferences(
  columns: readonly ColumnDescriptor[],
  mandatoryColumnIds: readonly string[] = []
): SanitizedColumnPreferences {
  const mandatorySet = new Set(resolveMandatoryColumnIds(columns, mandatoryColumnIds));
  const defaultHidden = columns
    .filter((c) => c.defaultHidden && !mandatorySet.has(c.id))
    .map((c) => c.id);
  return sanitizeColumnPreferences({
    columns,
    columnOrder: columns.map((c) => c.id),
    hiddenColumnIds: defaultHidden,
    mandatoryColumnIds,
  });
}

export function classifyLegacyUnownedSavedViews(views: readonly SavedTableView[]): {
  ownedOrScoped: SavedTableView[];
  legacyUnowned: SavedTableView[];
} {
  const ownedOrScoped: SavedTableView[] = [];
  const legacyUnowned: SavedTableView[] = [];
  for (const v of views) {
    const missingWorkspace = !v.workspaceId;
    const missingPersonalOwner = v.visibility === 'personal' && !v.ownerUserId;
    if (missingWorkspace || missingPersonalOwner) {
      legacyUnowned.push(v);
    } else {
      ownedOrScoped.push(v);
    }
  }
  return { ownedOrScoped, legacyUnowned };
}

export function canDeleteSavedView(view: SavedTableView, currentUserId?: string): boolean {
  if (!currentUserId || !view.ownerUserId) return false;
  return view.ownerUserId === currentUserId;
}

export function filterAccessibleSavedViews(params: {
  views: readonly SavedTableView[];
  tableId: string;
  workspaceId?: string;
  currentUserId?: string;
  organizationId?: string | null;
  operationalScope?: SavedTableView['operationalScope'];
  availableColumnIds: readonly string[];
  canUseView?: (view: SavedTableView) => boolean;
}): SavedTableView[] {
  const {
    views,
    tableId,
    workspaceId,
    currentUserId,
    organizationId,
    operationalScope,
    availableColumnIds,
    canUseView,
  } = params;
  const colSet = new Set(availableColumnIds);

  return views
    .filter((v) => v.tableId === tableId)
    .filter((v) => {
      // UX-045: Strictly isolate workspace & user ownership; never leak unowned legacy views
      if (!v.workspaceId) return false;
      if (workspaceId && v.workspaceId !== workspaceId) {
        return false;
      }
      if (
        organizationId !== undefined &&
        v.organizationId !== undefined &&
        v.organizationId !== organizationId
      ) {
        return false;
      }
      if (
        operationalScope !== undefined &&
        v.operationalScope !== undefined &&
        v.operationalScope !== operationalScope
      ) {
        return false;
      }
      if (v.visibility === 'personal') {
        if (!currentUserId || !v.ownerUserId || v.ownerUserId !== currentUserId) {
          return false;
        }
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

export interface SanitizedSavedViewRestore {
  columns: SanitizedColumnPreferences;
  sortKey: string | null;
  sortDir: 'asc' | 'desc';
  groupByKey: string | null;
  pageSize: number;
  density: DensityMode | null;
}

export function sanitizeSavedViewRestore(params: {
  view: SavedTableView;
  columns: readonly ColumnDescriptor[];
  sortableColumnIds: readonly string[];
  groupableColumnIds: readonly string[];
  mandatoryColumnIds?: readonly string[];
  minVisibleColumns?: number;
  pageSizeOptions: readonly number[];
  defaultPageSize: number;
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
}): SanitizedSavedViewRestore {
  const {
    view,
    columns,
    sortableColumnIds,
    groupableColumnIds,
    mandatoryColumnIds = [],
    minVisibleColumns = 1,
    pageSizeOptions,
    defaultPageSize,
    defaultSort,
  } = params;

  const colIds = columns.map((c) => c.id);
  const sanitizedCols = sanitizeColumnPreferences({
    columns,
    columnOrder: view.columnOrder,
    hiddenColumnIds: colIds.filter((id) => !view.visibleColumnIds.includes(id)),
    mandatoryColumnIds,
    minVisibleColumns,
  });

  const sortableSet = new Set(sortableColumnIds);
  const groupableSet = new Set(groupableColumnIds);

  const sortKey =
    view.sortKey && sortableSet.has(view.sortKey)
      ? view.sortKey
      : defaultSort && sortableSet.has(defaultSort.key)
        ? defaultSort.key
        : null;

  const sortDir: 'asc' | 'desc' =
    view.sortKey && sortableSet.has(view.sortKey)
      ? view.sortDir === 'desc'
        ? 'desc'
        : 'asc'
      : defaultSort?.dir ?? 'asc';

  const groupByKey =
    view.groupByKey && groupableSet.has(view.groupByKey) ? view.groupByKey : null;

  const pageSize =
    view.pageSize && pageSizeOptions.includes(view.pageSize)
      ? view.pageSize
      : defaultPageSize;

  const density: DensityMode | null =
    view.density === 'simple' || view.density === 'balanced' || view.density === 'professional'
      ? view.density
      : null;

  return {
    columns: sanitizedCols,
    sortKey,
    sortDir,
    groupByKey,
    pageSize,
    density,
  };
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
