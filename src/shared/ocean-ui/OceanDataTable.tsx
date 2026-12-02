import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  Columns3,
  Download,
  Layers,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { normalizeSearchText } from '../../core/navigation/navigationRegistry';
import { toPersianDigits } from '../../core/logic/platformRules';
import type { DensityMode, SavedTableView } from '../../core/types';
import { triggerCsvDownload } from '../../domain/analytics';
import { OceanButton, OceanInput, OceanSelect } from './OceanPrimitives';
import {
  OceanActiveFilterChips,
  OceanCompactList,
  OceanDataStateShell,
  OceanPaginationFooter,
  OceanPartialPermissionBanner,
  OceanProgressiveFilters,
  OceanViewSwitcher,
  type OceanCompactListRow,
  type OceanDataViewMode,
} from './OceanPresentationPrimitives';
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGE_SIZE_OPTIONS,
  canDeleteSavedView,
  computePageSelectionState,
  filterAccessibleSavedViews,
  getSavedViewScopeLabelFa,
  getTableDensityMeta,
  groupTableRows,
  paginateRows,
  reconcileSelection,
  resetColumnPreferences,
  resolveDataPresentationState,
  resolveExportTargetRows,
  resolveMandatoryColumnIds,
  sanitizeColumnPreferences,
  sanitizeSavedViewRestore,
  sortTableRows,
  togglePageSelection,
  type ActiveFilterChip,
  type SortValue,
} from './tableEngine';
import { Checkbox } from '../../components/ui/Checkbox';

export interface OceanColumn<T> {
  id: string;
  label: string;
  sortable?: boolean;
  sortValue?: (row: T) => SortValue;
  groupValue?: (row: T) => string;
  csvValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  hideInSimple?: boolean;
  mandatory?: boolean;
  defaultHidden?: boolean;
  align?: 'right' | 'left' | 'center';
  headerClassName?: string;
  cellClassName?: string;
}

export interface OceanBulkAction<T> {
  id: string;
  label: string;
  icon?: React.ReactNode;
  variant?: 'secondary' | 'danger' | 'subtle' | 'primary';
  disabled?: boolean;
  hidden?: boolean;
  onClick: (selectedRows: T[], clearSelection: () => void) => void;
}

export interface OceanDataTableProps<T extends { id: string }> {
  tableId: string;
  rows: T[];
  columns: OceanColumn<T>[];
  workspaceKey?: string;
  densityOverride?: DensityMode;
  searchPlaceholder?: string;
  searchPredicate?: (row: T, q: string) => boolean;
  searchValue?: string;
  onSearchChange?: (q: string) => void;
  filters?: React.ReactNode;
  progressiveFilters?: React.ReactNode;
  activeFilterChips?: ActiveFilterChip[];
  onResetFilters?: () => void;
  hasUnappliedFilterDraft?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyCatalogAction?: React.ReactNode;
  onRowClick?: (row: T) => void;
  enableViewConfig?: boolean;
  mandatoryColumnIds?: string[];
  minVisibleColumns?: number;
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
  nullsLast?: boolean;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectedIdsChange?: (ids: string[]) => void;
  bulkActions?: OceanBulkAction<T>[];
  defaultPageSize?: number;
  pageSizeOptions?: readonly number[];
  enablePagination?: boolean;
  csvFilename?: string;
  canExport?: boolean;
  footerSummary?: React.ReactNode;
  loading?: boolean;
  refreshing?: boolean;
  error?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  unavailable?: boolean;
  restricted?: boolean;
  restrictedReason?: string;
  restrictedPermissionKey?: string;
  totalUnfilteredCount?: number;
  partialAccessNotice?: string;
  viewModes?: OceanDataViewMode[];
  defaultViewMode?: OceanDataViewMode;
  viewMode?: OceanDataViewMode;
  onViewModeChange?: (mode: OceanDataViewMode) => void;
  renderCard?: (
    row: T,
    helpers: { selected: boolean; onToggleSelect: () => void }
  ) => React.ReactNode;
  renderCompactItem?: (row: T) => OceanCompactListRow;
  canUseSavedView?: (view: SavedTableView) => boolean;
}

export function OceanDataTable<T extends { id: string }>({
  tableId,
  rows,
  columns,
  workspaceKey,
  densityOverride,
  searchPlaceholder = 'جستجو در جدول...',
  searchPredicate,
  searchValue,
  onSearchChange,
  filters,
  progressiveFilters,
  activeFilterChips = [],
  onResetFilters,
  hasUnappliedFilterDraft = false,
  emptyTitle = 'موردی برای نمایش وجود ندارد',
  emptyDescription = 'با معیارهای فیلتر فعلی رکوردی یافت نشد.',
  emptyCatalogAction,
  onRowClick,
  enableViewConfig = true,
  mandatoryColumnIds = [],
  minVisibleColumns = 1,
  defaultSort,
  nullsLast = true,
  selectable = false,
  selectedIds: controlledSelectedIds,
  onSelectedIdsChange,
  bulkActions = [],
  defaultPageSize = DEFAULT_PAGE_SIZE,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  enablePagination = true,
  csvFilename,
  canExport = true,
  footerSummary,
  loading = false,
  refreshing = false,
  error = false,
  errorMessage,
  onRetry,
  unavailable = false,
  restricted = false,
  restrictedReason,
  restrictedPermissionKey,
  totalUnfilteredCount,
  partialAccessNotice,
  viewModes,
  defaultViewMode = 'table',
  viewMode: controlledViewMode,
  onViewModeChange,
  renderCard,
  renderCompactItem,
  canUseSavedView,
}: OceanDataTableProps<T>) {
  const {
    user,
    density: contextDensity,
    activeOrganizationId,
    activeWorkspaceId,
    savedViews,
    saveTableView,
    deleteTableView,
  } = useTadbir();

  const [viewDensityOverride, setViewDensityOverride] = useState<DensityMode | null>(null);
  const effectiveDensity = densityOverride ?? viewDensityOverride ?? contextDensity;
  const densityMeta = getTableDensityMeta(effectiveDensity);
  const resolvedWorkspaceKey = workspaceKey ?? activeWorkspaceId;

  const [internalQuery, setInternalQuery] = useState('');
  const isControlledSearch = searchValue !== undefined && onSearchChange !== undefined;
  const query = isControlledSearch ? searchValue : internalQuery;
  const setQuery = (next: string) => {
    if (isControlledSearch) onSearchChange(next);
    else setInternalQuery(next);
  };

  const [sortKey, setSortKey] = useState<string | null>(defaultSort?.key ?? null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(defaultSort?.dir ?? 'asc');
  const [groupByKey, setGroupByKey] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const [internalSelectedIds, setInternalSelectedIds] = useState<string[]>([]);
  const isControlledSelection =
    controlledSelectedIds !== undefined && onSelectedIdsChange !== undefined;
  const selectedIds = isControlledSelection ? controlledSelectedIds : internalSelectedIds;
  const setSelectedIds = (updater: string[] | ((prev: string[]) => string[])) => {
    const next = typeof updater === 'function' ? updater(selectedIds) : updater;
    if (isControlledSelection) onSelectedIdsChange(next);
    else setInternalSelectedIds(next);
  };

  const [internalViewMode, setInternalViewMode] = useState<OceanDataViewMode>(defaultViewMode);
  const activeViewMode = controlledViewMode ?? internalViewMode;
  const setActiveViewMode = (next: OceanDataViewMode) => {
    if (onViewModeChange) onViewModeChange(next);
    else setInternalViewMode(next);
  };

  const [columnOrder, setColumnOrder] = useState<string[]>(() => columns.map((c) => c.id));
  const [hiddenColumnIds, setHiddenColumnIds] = useState<string[]>(() =>
    columns.filter((c) => c.defaultHidden && !c.mandatory).map((c) => c.id)
  );
  const [configOpen, setConfigOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');

  const configPanelRef = useRef<HTMLDivElement>(null);
  const prevWorkspaceRef = useRef<string>(resolvedWorkspaceKey);

  // Escape key & outside-click close for view configuration panel
  useEffect(() => {
    if (!configOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfigOpen(false);
      }
    };
    const handlePointer = (e: MouseEvent) => {
      if (configPanelRef.current && !configPanelRef.current.contains(e.target as Node)) {
        setConfigOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handlePointer);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handlePointer);
    };
  }, [configOpen]);

  const tableSavedViews = useMemo(
    () =>
      restricted
        ? []
        : filterAccessibleSavedViews({
            views: savedViews,
            tableId,
            workspaceId: resolvedWorkspaceKey,
            currentUserId: user.id,
            organizationId: activeOrganizationId,
            operationalScope: 'workspace',
            availableColumnIds: columns.map((c) => c.id),
            canUseView: canUseSavedView,
          }),
    [
      restricted,
      savedViews,
      tableId,
      resolvedWorkspaceKey,
      user.id,
      activeOrganizationId,
      columns,
      canUseSavedView,
    ]
  );

  const sanitizedCols = useMemo(
    () =>
      sanitizeColumnPreferences({
        columns,
        columnOrder,
        hiddenColumnIds,
        mandatoryColumnIds,
        minVisibleColumns,
        density: effectiveDensity,
      }),
    [columns, columnOrder, hiddenColumnIds, mandatoryColumnIds, minVisibleColumns, effectiveDensity]
  );

  const orderedVisibleColumns = useMemo(() => {
    const colMap = new Map(columns.map((c) => [c.id, c]));
    return sanitizedCols.visibleColumnIds.map((id) => colMap.get(id)!).filter(Boolean);
  }, [columns, sanitizedCols.visibleColumnIds]);

  // UX-048: Canonical mandatory column resolution independent of columnOrder
  const mandatorySet = useMemo(
    () => new Set(resolveMandatoryColumnIds(columns, mandatoryColumnIds)),
    [columns, mandatoryColumnIds]
  );

  const groupableColumns = useMemo(
    () => columns.filter((c) => typeof c.groupValue === 'function'),
    [columns]
  );

  const filteredAndSorted = useMemo(() => {
    const qLower = query.trim().toLowerCase();
    const qNorm = normalizeSearchText(query);
    let list = rows;
    if ((qLower || qNorm) && searchPredicate) {
      list = rows.filter((r) => {
        if (qLower && searchPredicate(r, qLower)) return true;
        if (qNorm && qNorm !== qLower && searchPredicate(r, qNorm)) return true;
        return false;
      });
    }
    if (sortKey) {
      const col = columns.find((c) => c.id === sortKey);
      if (col?.sortValue) {
        list = sortTableRows({
          rows: list,
          sortKey,
          sortDir,
          getSortValue: col.sortValue,
          getRowId: (r) => r.id,
          nullsLast,
        });
      }
    }
    return list;
  }, [rows, query, searchPredicate, sortKey, sortDir, columns, nullsLast]);

  // UX-047 & UX-049: Reconcile selection against currently visible/filtered accessible rows,
  // and clear stale selection & popovers when workspace changes or access becomes restricted/errored.
  useEffect(() => {
    const prevWs = prevWorkspaceRef.current;
    const isBlockedState = restricted || error || unavailable;
    if (isBlockedState && configOpen) {
      setConfigOpen(false);
    }
    if (prevWs !== resolvedWorkspaceKey) {
      prevWorkspaceRef.current = resolvedWorkspaceKey;
      setPage(1);
      setViewDensityOverride(null);
      if (selectedIds.length > 0) {
        setSelectedIds([]);
      }
      return;
    }
    const reconciled = reconcileSelection({
      selectedIds,
      validRowIds: filteredAndSorted.map((r) => r.id),
      restricted: isBlockedState,
    });
    if (reconciled.length !== selectedIds.length) {
      setSelectedIds(reconciled);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredAndSorted, resolvedWorkspaceKey, restricted, error, unavailable]);

  // Reset to page 1 when query or sort changes
  useEffect(() => {
    setPage(1);
  }, [query, sortKey, sortDir, groupByKey]);

  const pagination = useMemo(() => {
    if (!enablePagination) {
      return {
        page: 1,
        pageSize: Math.max(1, filteredAndSorted.length),
        totalItems: filteredAndSorted.length,
        totalPages: 1,
        startIndex: filteredAndSorted.length === 0 ? 0 : 1,
        endIndex: filteredAndSorted.length,
        items: filteredAndSorted,
      };
    }
    return paginateRows({
      rows: filteredAndSorted,
      page,
      pageSize,
    });
  }, [enablePagination, filteredAndSorted, page, pageSize]);

  const groupedRows = useMemo(() => {
    const col = groupByKey ? columns.find((c) => c.id === groupByKey) : undefined;
    return groupTableRows({
      rows: pagination.items,
      groupByKey,
      getGroupValue: col?.groupValue,
    });
  }, [pagination.items, groupByKey, columns]);

  const pageRowIds = useMemo(() => pagination.items.map((r) => r.id), [pagination.items]);
  const pageSelection = useMemo(
    () => computePageSelectionState(pageRowIds, selectedIds),
    [pageRowIds, selectedIds]
  );

  const selectedRows = useMemo(() => {
    const idSet = new Set(selectedIds);
    return filteredAndSorted.filter((r) => idSet.has(r.id));
  }, [filteredAndSorted, selectedIds]);

  const visibleBulkActions = useMemo(
    () => bulkActions.filter((a) => !a.hidden),
    [bulkActions]
  );

  const effectiveTotalUnfiltered = totalUnfilteredCount ?? rows.length;
  const hasSearchQuery = query.trim().length > 0;
  const combinedFilterChips: ActiveFilterChip[] = useMemo(() => {
    const list: ActiveFilterChip[] = [];
    if (hasSearchQuery) {
      list.push({
        id: '__search__',
        label: 'جستجو',
        valueLabel: query.trim(),
        onRemove: () => setQuery(''),
      });
    }
    return [...list, ...activeFilterChips];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSearchQuery, query, activeFilterChips]);

  const handleResetAllFilters = () => {
    if (hasSearchQuery) setQuery('');
    onResetFilters?.();
  };

  const presentationState = resolveDataPresentationState({
    restricted,
    error,
    unavailable,
    loading,
    visibleCount: filteredAndSorted.length,
    totalUnfilteredCount: effectiveTotalUnfiltered,
    hasActiveFilters: combinedFilterChips.length > 0,
  });

  const handleSort = (colId: string) => {
    if (sortKey === colId) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(colId);
      setSortDir('asc');
    }
  };

  const toggleColumnVisibility = (colId: string) => {
    if (mandatorySet.has(colId)) return;
    setHiddenColumnIds((prev) => {
      const next = prev.includes(colId) ? prev.filter((id) => id !== colId) : [...prev, colId];
      const checked = sanitizeColumnPreferences({
        columns,
        columnOrder: sanitizedCols.columnOrder,
        hiddenColumnIds: next,
        mandatoryColumnIds,
        minVisibleColumns,
        density: effectiveDensity,
      });
      return checked.hiddenColumnIds;
    });
  };

  const moveColumn = (colId: string, dir: -1 | 1) => {
    setColumnOrder((prev) => {
      const order = sanitizeColumnPreferences({
        columns,
        columnOrder: prev,
        hiddenColumnIds,
        mandatoryColumnIds,
        minVisibleColumns,
        density: effectiveDensity,
      }).columnOrder;
      const idx = order.indexOf(colId);
      if (idx < 0) return order;
      const target = idx + dir;
      if (target < 0 || target >= order.length) return order;
      const next = [...order];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleRestoreDefaultView = () => {
    const defaults = resetColumnPreferences(columns, mandatoryColumnIds);
    setColumnOrder(defaults.columnOrder);
    setHiddenColumnIds(defaults.hiddenColumnIds);
    setSortKey(defaultSort?.key ?? null);
    setSortDir(defaultSort?.dir ?? 'asc');
    setGroupByKey(null);
    setPageSize(defaultPageSize);
    setViewDensityOverride(null);
    setPage(1);
  };

  const applySavedView = (viewId: string) => {
    if (restricted) return;
    const found = tableSavedViews.find((v) => v.id === viewId);
    if (!found) return;
    const restored = sanitizeSavedViewRestore({
      view: found,
      columns,
      sortableColumnIds: columns
        .filter((c) => c.sortable && typeof c.sortValue === 'function')
        .map((c) => c.id),
      groupableColumnIds: groupableColumns.map((c) => c.id),
      mandatoryColumnIds,
      minVisibleColumns,
      pageSizeOptions,
      defaultPageSize,
      defaultSort,
    });
    setColumnOrder(restored.columns.columnOrder);
    setHiddenColumnIds(restored.columns.hiddenColumnIds);
    setSortKey(restored.sortKey);
    setSortDir(restored.sortDir);
    setGroupByKey(restored.groupByKey);
    setPageSize(restored.pageSize);
    setViewDensityOverride(restored.density);
    setPage(1);
  };

  const handleSaveView = () => {
    if (restricted) return;
    const trimmed = newViewName.trim();
    if (!trimmed) return;
    saveTableView({
      tableId,
      workspaceId: resolvedWorkspaceKey,
      ownerUserId: user.id,
      organizationId: activeOrganizationId,
      operationalScope: 'workspace',
      name: trimmed,
      visibility: 'personal',
      visibleColumnIds: orderedVisibleColumns.map((c) => c.id),
      columnOrder: sanitizedCols.columnOrder,
      sortKey,
      sortDir,
      groupByKey,
      pageSize,
      density: effectiveDensity,
    });
    setNewViewName('');
  };

  const handleExportCsv = (scope: 'filtered' | 'selected') => {
    const exportCols = orderedVisibleColumns.filter((c) => c.csvValue);
    if (!exportCols.length) return;
    const target = resolveExportTargetRows({
      scope,
      filteredRows: filteredAndSorted,
      selectedRows,
      restricted,
      canExport,
    });
    if (!target.allowed) return;
    const headers = exportCols.map((c) => c.label);
    const dataRows = target.rows.map((row) => exportCols.map((c) => c.csvValue!(row)));
    triggerCsvDownload(headers, dataRows, csvFilename || `${tableId}-export.csv`);
  };

  const toggleRow = (id: string) => {
    if (restricted) return;
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const hasCsvExport = Boolean(
    csvFilename && canExport && !restricted && orderedVisibleColumns.some((c) => c.csvValue)
  );
  const canManipulateToolbar = !restricted && !error && !unavailable;

  return (
    <div ref={configPanelRef} className="woodsy-card ocean-data-table overflow-hidden">
      <div className="p-4 sm:px-5 sm:py-4 border-b border-[var(--tadbir-border-subtle)]/80 bg-[var(--tadbir-surface)]/65 space-y-3">
        {partialAccessNotice && <OceanPartialPermissionBanner message={partialAccessNotice} />}

        {/* Toolbar */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            {(searchPredicate || onSearchChange) && (
              <div className="flex-1 min-w-[210px] max-w-sm">
              <OceanInput
                controlSize="sm"
                leadingIcon={<Search className="w-4 h-4" />}
                clearable
                disabled={restricted}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
              />
            </div>
          )}
          {filters && !restricted && <div className="flex items-center flex-wrap gap-2">{filters}</div>}
          {progressiveFilters && !restricted && (
            <OceanProgressiveFilters
              activeCount={activeFilterChips.length}
              onResetFilters={handleResetAllFilters}
            >
              {progressiveFilters}
            </OceanProgressiveFilters>
          )}
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {viewModes && viewModes.length > 1 && !restricted && (
            <OceanViewSwitcher
              modes={viewModes}
              value={activeViewMode}
              onChange={setActiveViewMode}
            />
          )}

          {enableViewConfig &&
            canManipulateToolbar &&
            groupableColumns.length > 0 &&
            activeViewMode === 'table' && (
              <div className="flex items-center gap-1.5">
                <Layers
                  className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)] shrink-0"
                  aria-hidden="true"
                />
                <OceanSelect
                  size="sm"
                  fullWidth={false}
                  aria-label="گروه‌بندی جدول"
                  value={groupByKey ?? ''}
                  onChange={(e) => setGroupByKey(e.target.value || null)}
                  options={[
                    { value: '', label: 'بدون گروه‌بندی' },
                    ...groupableColumns.map((col) => ({
                      value: col.id,
                      label: `گروه‌بندی: ${col.label}`,
                    })),
                  ]}
                />
              </div>
            )}

          {enableViewConfig && canManipulateToolbar && (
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

          {hasCsvExport && (
            <OceanButton
              variant="secondary"
              size="sm"
              disabled={filteredAndSorted.length === 0}
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() => handleExportCsv('filtered')}
            >
              خروجی فیلترشده ({toPersianDigits(filteredAndSorted.length)})
            </OceanButton>
          )}
        </div>
      </div>

      {/* Active Filter Chips */}
      {!restricted && (
        <OceanActiveFilterChips
          chips={combinedFilterChips}
          onResetAll={combinedFilterChips.length > 0 ? handleResetAllFilters : undefined}
          hasUnappliedDraft={hasUnappliedFilterDraft}
        />
      )}

      {/* Saved Views Strip */}
      {enableViewConfig && !restricted && tableSavedViews.length > 0 && (
        <div className="flex items-center flex-wrap gap-1.5 text-[12px]">
          <span className="text-[var(--ocean-ink-muted)] flex items-center gap-1">
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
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
                className="text-[var(--ocean-ink)] hover:text-[var(--ocean-primary)] font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] rounded"
              >
                {v.name}
              </button>
              <span className="text-[10.5px] text-[var(--ocean-ink-muted)]">
                ({getSavedViewScopeLabelFa(v.visibility)})
              </span>
              {canDeleteSavedView(v, user.id) && (
                <button
                  type="button"
                  onClick={() => deleteTableView(v.id)}
                  aria-label={`حذف نمای ${v.name}`}
                  className="text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-error-fg)] cursor-pointer p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {/* Controlled View Customization Panel */}
      {enableViewConfig && configOpen && (
        <div className="ocean-panel p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--tadbir-border-subtle)]">
            <p className="text-[12.5px] font-bold text-[var(--ocean-ink)]">
              شخصی‌سازی ستون‌ها و نمای ذخیره محلی
            </p>
            <OceanButton
              variant="ghost"
              size="xs"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleRestoreDefaultView}
            >
              بازیابی نمای پیش‌فرض
            </OceanButton>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-[12px] font-semibold text-[var(--ocean-ink-secondary)]">
                ستون‌های قابل نمایش و ترتیب آن‌ها
              </p>
              <div className="space-y-1.5">
                {sanitizedCols.columnOrder.map((colId, idx) => {
                  const col = columns.find((c) => c.id === colId)!;
                  const visible = !sanitizedCols.hiddenColumnIds.includes(col.id);
                  const isMandatory = mandatorySet.has(col.id);
                  const isLastAllowed =
                    visible &&
                    orderedVisibleColumns.length <= Math.min(minVisibleColumns, columns.length);
                  return (
                    <div
                      key={col.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[10px] bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)] text-[12px]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Checkbox
                          size="sm"
                          checked={visible}
                          disabled={isMandatory || isLastAllowed}
                          onChange={() => toggleColumnVisibility(col.id)}
                          label={col.label}
                        />
                        {isMandatory && (
                          <span className="text-[10.5px] text-[var(--tadbir-text-muted)] shrink-0">
                            (الزامی)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveColumn(col.id, -1)}
                          aria-label={`انتقال ستون ${col.label} به بالا`}
                          className="p-1 rounded hover:bg-[var(--ocean-hover)] disabled:opacity-30 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
                        >
                          <ArrowUp className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sanitizedCols.columnOrder.length - 1}
                          onClick={() => moveColumn(col.id, 1)}
                          aria-label={`انتقال ستون ${col.label} به پایین`}
                          className="p-1 rounded hover:bg-[var(--ocean-hover)] disabled:opacity-30 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
                        >
                          <ArrowDown className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-[12px] font-semibold text-[var(--ocean-ink-secondary)]">
                ذخیره نمای شخصی
              </p>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] leading-relaxed">
                این نما فقط در مرورگر فعلی شما برای همین فضای کاری ذخیره می‌شود، بین کاربران دیگر همگام‌سازی نمی‌شود و تغییری در مجوزهای دسترسی ایجاد نمی‌کند.
              </p>
              <OceanInput
                value={newViewName}
                onChange={(e) => setNewViewName(e.target.value)}
                placeholder="نام نما (مثلاً: نمای پیگیری فروش)"
                aria-label="نام نمای جدید"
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

      {/* Contextual Selection & Bulk Actions Toolbar */}
      {selectable && selectedIds.length > 0 && presentationState === 'ready' && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-[14px] bg-[var(--tadbir-surface-selected)]/90 border border-[var(--tadbir-primary-border)]/70">
          <div className="flex flex-wrap items-center gap-2.5 text-[12.5px]">
            <span className="font-semibold text-[var(--tadbir-primary-text)] tabular-nums">
              {toPersianDigits(selectedIds.length)} مورد انتخاب شده
            </span>
            {pagination.totalPages > 1 && (
              <span className="text-[11.5px] text-[var(--tadbir-text-secondary)] tabular-nums">
                ({toPersianDigits(pageSelection.pageSelectedCount)} مورد در این صفحه)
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
              <OceanButton
                key={act.id}
                variant={act.variant ?? 'secondary'}
                size="sm"
                icon={act.icon}
                disabled={act.disabled}
                onClick={() => act.onClick(selectedRows, () => setSelectedIds([]))}
              >
                {act.label}
              </OceanButton>
            ))}
            {hasCsvExport && (
              <OceanButton
                variant="secondary"
                size="sm"
                disabled={selectedRows.length === 0}
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={() => handleExportCsv('selected')}
              >
                خروجی انتخاب‌شده‌ها ({toPersianDigits(selectedRows.length)})
              </OceanButton>
            )}
          </div>
        </div>
      )}
      </div>

      {/* Unified Results Area */}
      <OceanDataStateShell
        state={presentationState}
        refreshing={refreshing}
        emptyCatalogTitle={emptyTitle}
        emptyCatalogDescription={emptyDescription}
        emptyCatalogAction={emptyCatalogAction}
        emptyFilteredTitle={emptyTitle}
        emptyFilteredDescription={emptyDescription}
        onResetFilters={combinedFilterChips.length > 0 ? handleResetAllFilters : undefined}
        errorMessage={errorMessage}
        onRetry={onRetry}
        restrictedDescription={restrictedReason}
        restrictedPermissionKey={restrictedPermissionKey}
        skeletonColumns={Math.max(3, orderedVisibleColumns.length)}
        skeletonRows={Math.min(pageSize, 6)}
      >
        {activeViewMode === 'cards' && renderCard ? (
          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {pagination.items.map((row) => (
              <React.Fragment key={row.id}>
                {renderCard(row, {
                  selected: selectedIds.includes(row.id),
                  onToggleSelect: () => toggleRow(row.id),
                })}
              </React.Fragment>
            ))}
          </div>
        ) : activeViewMode === 'list' && renderCompactItem ? (
          <div className="p-4 sm:p-5">
            <OceanCompactList items={pagination.items.map(renderCompactItem)} />
          </div>
        ) : (
          <div className="space-y-4">
            {groupedRows.map((group) => (
              <div key={group.groupLabel ?? '__all__'}>
                {group.groupLabel && (
                  <div className="flex items-center justify-between text-[12px] font-semibold text-[var(--tadbir-primary-text)] bg-[var(--tadbir-primary-subtle)]/55 px-4 sm:px-5 py-2 border-b border-[var(--tadbir-border-subtle)]/75">
                    <span>{group.groupLabel}</span>
                    <span className="tabular-nums text-[var(--tadbir-text-muted)]">
                      {toPersianDigits(group.items.length)} مورد
                    </span>
                  </div>
                )}

                {/* Desktop / Tablet Data Table — Sticky Frosted Header & Crisp Row Rhythm */}
                <div className="hidden sm:block overflow-x-auto max-h-[70vh] overflow-y-auto sidebar-scroll">
                  <table className="w-full border-separate border-spacing-0 text-right">
                    <thead className="sticky top-0 z-10 bg-[var(--tadbir-surface-subtle)]/95 backdrop-blur-md shadow-[0_1px_0_var(--tadbir-border)]">
                      <tr>
                        {selectable && (
                          <th scope="col" className="w-11 py-3 ps-4 pe-2 text-center">
                            <Checkbox
                              size="sm"
                              ariaLabel="انتخاب همه سطرهای این صفحه"
                              checked={pageSelection.allOnPageSelected}
                              indeterminate={
                                pageSelection.someOnPageSelected &&
                                !pageSelection.allOnPageSelected
                              }
                              onChange={() =>
                                setSelectedIds((prev) => togglePageSelection(pageRowIds, prev))
                              }
                            />
                          </th>
                        )}
                        {orderedVisibleColumns.map((col) => {
                          const isSorted = sortKey === col.id;
                          const ariaSortValue = col.sortable && col.sortValue
                            ? isSorted
                              ? sortDir === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : 'none'
                            : undefined;
                          const alignCls =
                            col.align === 'left'
                              ? 'text-left'
                              : col.align === 'center'
                                ? 'text-center'
                                : 'text-right';
                          return (
                            <th
                              key={col.id}
                              scope="col"
                              aria-sort={ariaSortValue}
                              className={`py-2.5 px-3.5 text-[12px] font-semibold text-[var(--ocean-ink-secondary)] whitespace-nowrap ${alignCls} ${col.headerClassName ?? ''}`}
                            >
                              {col.sortable && col.sortValue ? (
                                <button
                                  type="button"
                                  onClick={() => handleSort(col.id)}
                                  className={`inline-flex items-center gap-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] rounded ${
                                    isSorted
                                      ? 'text-[var(--tadbir-primary-text)] font-bold'
                                      : 'hover:text-[var(--ocean-primary)]'
                                  }`}
                                >
                                  <span>{col.label}</span>
                                  {isSorted ? (
                                    sortDir === 'asc' ? (
                                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                                    ) : (
                                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                                    )
                                  ) : (
                                    <ArrowUpDown
                                      className="w-3.5 h-3.5 opacity-55"
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>
                              ) : (
                                col.label
                              )}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--tadbir-border-subtle)]/75">
                      {group.items.map((row) => {
                        const isSelected = selectedIds.includes(row.id);
                        return (
                          <tr
                            key={row.id}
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
                            className={`transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tadbir-focus-ring)] ${
                              isSelected
                                ? 'bg-[var(--tadbir-surface-selected)]/90 shadow-[inset_-3px_0_0_var(--tadbir-primary)]'
                                : 'even:bg-[var(--tadbir-surface-subtle)]/35 hover:bg-[var(--tadbir-accent-wash)]'
                            } ${onRowClick ? 'cursor-pointer' : ''}`}
                          >
                            {selectable && (
                              <td
                                className="ps-3.5 pe-2 text-center align-middle"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div
                                  className={`${densityMeta.rowMinHeightClass} flex items-center justify-center`}
                                >
                                  <Checkbox
                                    size="sm"
                                    ariaLabel={`انتخاب سطر ${row.id}`}
                                    checked={isSelected}
                                    onChange={() => toggleRow(row.id)}
                                  />
                                </div>
                              </td>
                            )}
                            {orderedVisibleColumns.map((col) => {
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
                                  className={`${densityMeta.cellPaddingClass} text-[var(--ocean-ink)] align-middle ${alignCls} ${col.cellClassName ?? ''}`}
                                >
                                  <div
                                    className={`${densityMeta.rowMinHeightClass} flex items-center ${justifyCls} min-w-0`}
                                  >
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

                {/* Mobile Stacked Cards (<640px — Zero horizontal page overflow) */}
                <div className="sm:hidden p-3.5 space-y-2.5">
                  {group.items.map((row) => {
                    const isSelected = selectedIds.includes(row.id);
                    return (
                      <div
                        key={row.id}
                        onClick={onRowClick ? () => onRowClick(row) : undefined}
                        className={`rounded-[16px] border p-3.5 space-y-2 ${
                          isSelected
                            ? 'border-[var(--tadbir-info-border)] bg-[var(--tadbir-surface-selected)]/65'
                            : 'border-[var(--ocean-border)] bg-[var(--ocean-surface)]'
                        } ${onRowClick ? 'cursor-pointer active:bg-[var(--ocean-hover)]' : ''}`}
                      >
                        {selectable && (
                          <div
                            className="flex items-center justify-between pb-2 border-b border-[var(--ocean-border-subtle)]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Checkbox
                              size="sm"
                              checked={isSelected}
                              onChange={() => toggleRow(row.id)}
                              label="انتخاب این مورد"
                            />
                          </div>
                        )}
                        {orderedVisibleColumns.map((col) => (
                          <div
                            key={col.id}
                            className="flex items-start justify-between gap-3 text-[12.5px]"
                          >
                            <span className="text-[var(--ocean-ink-muted)] shrink-0">
                              {col.label}
                            </span>
                            <div className="text-left min-w-0 text-[var(--ocean-ink)]">
                              {col.render(row)}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </OceanDataStateShell>

      {/* Pagination & Summary Footer */}
      {presentationState === 'ready' && (
        <div className="px-4 sm:px-5 py-3 border-t border-[var(--tadbir-border-subtle)]/80 bg-[var(--tadbir-surface-subtle)]/55">
          <OceanPaginationFooter
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalPages={pagination.totalPages}
            totalFilteredItems={filteredAndSorted.length}
            totalUnfilteredItems={effectiveTotalUnfiltered}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={setPage}
            onPageSizeChange={enablePagination ? (sz) => { setPageSize(sz); setPage(1); } : undefined}
            pageSizeOptions={pageSizeOptions}
            footerSummary={footerSummary}
          />
        </div>
      )}
    </div>
  );
}
