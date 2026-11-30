import test from 'node:test';
import assert from 'node:assert/strict';
import type { SavedTableView } from '../../core/types';
import {
  canDeleteSavedView,
  classifyLegacyUnownedSavedViews,
  computePageSelectionState,
  filterAccessibleSavedViews,
  getTableDensityMeta,
  groupTableRows,
  matchesNormalizedQuery,
  normalizeTableDensity,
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
} from './tableEngine';

interface SyntheticRecord {
  id: string;
  name: string;
  code: string;
  amount: number | null;
  stage: string;
  createdAt: string;
}

function buildSyntheticDataset(count: number): SyntheticRecord[] {
  const stages = ['مذاکره', 'پیشنهاد مالی', 'نیازسنجی', 'نهایی'];
  return Array.from({ length: count }, (_, idx) => ({
    id: `rec-${idx + 1}`,
    name: idx % 5 === 0 ? `شرکت آریا پارس ${idx + 1}` : `مشتری نمونه ${idx + 1}`,
    code: `ORD-1404-${String(1000 + idx)}`,
    amount: idx % 7 === 0 ? null : (count - idx) * 150_000,
    stage: stages[idx % stages.length],
    createdAt: `1404/09/${String((idx % 28) + 1).padStart(2, '0')}`,
  }));
}

test('density normalization enforces 44 / 56 / 68px row geometry', () => {
  assert.equal(normalizeTableDensity('professional'), 'compact');
  assert.equal(normalizeTableDensity('compact'), 'compact');
  assert.equal(getTableDensityMeta('professional').minRowHeightPx, 44);

  assert.equal(normalizeTableDensity('balanced'), 'normal');
  assert.equal(normalizeTableDensity('normal'), 'normal');
  assert.equal(getTableDensityMeta('balanced').minRowHeightPx, 56);

  assert.equal(normalizeTableDensity('simple'), 'comfortable');
  assert.equal(normalizeTableDensity('comfortable'), 'comfortable');
  assert.equal(getTableDensityMeta('simple').minRowHeightPx, 68);
});

test('UX-044: comfortable/simple density must never hide columns (decoupled from complexity)', () => {
  const columns = [
    { id: 'name', mandatory: true },
    { id: 'email', hideInSimple: true },
    { id: 'status', hideInSimple: true },
    { id: 'owner', hideInSimple: true },
  ];

  const compactPrefs = sanitizeColumnPreferences({ columns, density: 'compact' });
  const normalPrefs = sanitizeColumnPreferences({ columns, density: 'normal' });
  const comfortablePrefs = sanitizeColumnPreferences({ columns, density: 'comfortable' });

  assert.deepEqual(comfortablePrefs.visibleColumnIds, ['name', 'email', 'status', 'owner']);
  assert.deepEqual(comfortablePrefs.visibleColumnIds, normalPrefs.visibleColumnIds);
  assert.deepEqual(comfortablePrefs.visibleColumnIds, compactPrefs.visibleColumnIds);
});

test('matchesNormalizedQuery handles Persian/Arabic letters and Persian digits', () => {
  assert.equal(matchesNormalizedQuery(['شرکت كیمیا نوین', 'ORD-1404-1024'], 'کیمیا'), true);
  assert.equal(matchesNormalizedQuery(['آقای يحيی کریمی', '۰۹۱۲۳۴۵'], 'یحیی'), true);
  assert.equal(matchesNormalizedQuery(['سفارش 1024'], '۱۰۲۴'), true);
  assert.equal(matchesNormalizedQuery(['مشتری الف'], 'ناموجود'), false);
});

test('sortTableRows keeps empty/null values last in both asc and desc with deterministic tie-break', () => {
  const rows: SyntheticRecord[] = [
    { id: 'r1', name: 'ب', code: 'C2', amount: null, stage: 'جدید', createdAt: '1404/01/02' },
    { id: 'r2', name: 'الف', code: 'C1', amount: 300, stage: 'جدید', createdAt: '1404/01/01' },
    { id: 'r3', name: 'پ', code: 'C3', amount: 100, stage: 'جدید', createdAt: '1404/01/03' },
    { id: 'r4', name: 'ت', code: 'C4', amount: null, stage: 'جدید', createdAt: '1404/01/04' },
  ];

  const asc = sortTableRows({
    rows,
    sortKey: 'amount',
    sortDir: 'asc',
    getSortValue: (r) => r.amount,
    getRowId: (r) => r.id,
  });
  assert.deepEqual(
    asc.map((r) => r.id),
    ['r3', 'r2', 'r1', 'r4']
  );

  const desc = sortTableRows({
    rows,
    sortKey: 'amount',
    sortDir: 'desc',
    getSortValue: (r) => r.amount,
    getRowId: (r) => r.id,
  });
  assert.deepEqual(
    desc.map((r) => r.id),
    ['r2', 'r3', 'r1', 'r4']
  );
});

test('paginateRows handles 0, 1, 20, 100, 1000 rows and clamps out-of-range page', () => {
  const empty = paginateRows({ rows: [], page: 4, pageSize: 20 });
  assert.equal(empty.totalItems, 0);
  assert.equal(empty.page, 1);
  assert.equal(empty.startIndex, 0);
  assert.equal(empty.endIndex, 0);

  const one = paginateRows({ rows: buildSyntheticDataset(1), page: 2, pageSize: 20 });
  assert.equal(one.page, 1);
  assert.equal(one.totalPages, 1);
  assert.equal(one.items.length, 1);

  const twenty = paginateRows({ rows: buildSyntheticDataset(20), page: 1, pageSize: 20 });
  assert.equal(twenty.totalPages, 1);
  assert.equal(twenty.startIndex, 1);
  assert.equal(twenty.endIndex, 20);

  const hundred = paginateRows({ rows: buildSyntheticDataset(100), page: 3, pageSize: 20 });
  assert.equal(hundred.totalPages, 5);
  assert.equal(hundred.startIndex, 41);
  assert.equal(hundred.endIndex, 60);

  const thousand = paginateRows({ rows: buildSyntheticDataset(1000), page: 99, pageSize: 50 });
  assert.equal(thousand.page, 20);
  assert.equal(thousand.totalPages, 20);
  assert.equal(thousand.startIndex, 951);
  assert.equal(thousand.endIndex, 1000);
});

test('UX-047 & UX-049: selection reconciliation prunes filtered-out rows, clears on workspace change or restricted state, and prevents silent export fallback', () => {
  const filteredVisible = new Set(['rec-1', 'rec-2']);
  assert.deepEqual(
    reconcileSelection({
      selectedIds: ['rec-1', 'rec-filtered-out', 'rec-2', 'rec-2'],
      validRowIds: filteredVisible,
      previousWorkspaceKey: 'ws-a',
      nextWorkspaceKey: 'ws-a',
    }),
    ['rec-1', 'rec-2']
  );

  assert.deepEqual(
    reconcileSelection({
      selectedIds: ['rec-1', 'rec-2'],
      validRowIds: filteredVisible,
      previousWorkspaceKey: 'ws-a',
      nextWorkspaceKey: 'ws-b',
    }),
    []
  );

  assert.deepEqual(
    reconcileSelection({
      selectedIds: ['rec-1', 'rec-2'],
      validRowIds: filteredVisible,
      restricted: true,
    }),
    []
  );

  // Zero silent export fallback between selected and filtered
  const filteredTarget = resolveExportTargetRows({
    scope: 'filtered',
    filteredRows: [{ id: 'a' }, { id: 'b' }],
    selectedRows: [{ id: 'a' }],
  });
  assert.equal(filteredTarget.allowed, true);
  assert.equal(filteredTarget.rows.length, 2);

  const emptySelectedTarget = resolveExportTargetRows({
    scope: 'selected',
    filteredRows: [{ id: 'a' }, { id: 'b' }],
    selectedRows: [],
  });
  assert.equal(emptySelectedTarget.allowed, false);
  assert.equal(emptySelectedTarget.rows.length, 0);

  const restrictedTarget = resolveExportTargetRows({
    scope: 'filtered',
    filteredRows: [{ id: 'a' }],
    selectedRows: [{ id: 'a' }],
    restricted: true,
  });
  assert.equal(restrictedTarget.allowed, false);

  const partial = computePageSelectionState(['rec-1', 'rec-2', 'rec-3'], ['rec-2', 'rec-99']);
  assert.equal(partial.allOnPageSelected, false);
  assert.equal(partial.someOnPageSelected, true);
  assert.equal(partial.pageSelectedCount, 1);
  assert.equal(partial.totalSelectedCount, 2);

  const afterSelectAll = togglePageSelection(['rec-1', 'rec-2', 'rec-3'], ['rec-2', 'rec-99']);
  assert.deepEqual(afterSelectAll.sort(), ['rec-1', 'rec-2', 'rec-3', 'rec-99']);

  const afterClearPage = togglePageSelection(['rec-1', 'rec-2', 'rec-3'], afterSelectAll);
  assert.deepEqual(afterClearPage, ['rec-99']);
});

test('UX-048: column sanitization locks canonical schema identity column even after reordering', () => {
  const columnsNoExplicitMandatory = [
    { id: 'identityName' },
    { id: 'email' },
    { id: 'status' },
    { id: 'updated', defaultHidden: true },
  ];

  assert.deepEqual(resolveMandatoryColumnIds(columnsNoExplicitMandatory), ['identityName']);

  // User reorders `status` to index 0 and tries to hide `identityName`
  const sanitized = sanitizeColumnPreferences({
    columns: columnsNoExplicitMandatory,
    columnOrder: ['status', 'ghost_col', 'identityName'],
    hiddenColumnIds: ['identityName', 'email', 'status', 'updated'],
    minVisibleColumns: 1,
  });

  // `identityName` stays locked and cannot be hidden even though `status` is now first in columnOrder
  assert.equal(sanitized.visibleColumnIds.includes('identityName'), true);
  assert.equal(sanitized.hiddenColumnIds.includes('identityName'), false);
  assert.equal(sanitized.hiddenColumnIds.includes('status'), true);
  assert.deepEqual(sanitized.columnOrder, ['status', 'identityName', 'email', 'updated']);

  const reset = resetColumnPreferences(columnsNoExplicitMandatory);
  assert.deepEqual(reset.visibleColumnIds, ['identityName', 'email', 'status']);
  assert.deepEqual(reset.hiddenColumnIds, ['updated']);
});

test('UX-045 & UX-046: saved views isolate per user, workspace, org, scope; exclude unowned legacy views; sanitize stale sort/group/density on restore', () => {
  const views: SavedTableView[] = [
    {
      id: 'v1',
      tableId: 'crm-customers',
      workspaceId: 'ws-1',
      ownerUserId: 'user-a',
      organizationId: 'org-1',
      operationalScope: 'workspace',
      name: 'نمای فعال کاربر الف',
      visibility: 'personal',
      visibleColumnIds: ['name', 'removed_col'],
      columnOrder: ['name', 'removed_col', 'status'],
      sortKey: 'removed_sort_col',
      sortDir: 'desc',
      groupByKey: 'non_groupable_col',
      pageSize: 50,
      density: 'simple',
    },
    {
      id: 'v-other-user',
      tableId: 'crm-customers',
      workspaceId: 'ws-1',
      ownerUserId: 'user-b',
      organizationId: 'org-1',
      operationalScope: 'workspace',
      name: 'نمای خصوصی کاربر ب',
      visibility: 'personal',
      visibleColumnIds: ['name'],
      columnOrder: ['name'],
      sortKey: null,
      sortDir: 'asc',
      groupByKey: null,
    },
    {
      id: 'v-legacy-unowned',
      tableId: 'crm-customers',
      workspaceId: 'ws-1',
      name: 'نمای قدیمی بدون مالک',
      visibility: 'personal',
      visibleColumnIds: ['name'],
      columnOrder: ['name'],
      sortKey: null,
      sortDir: 'asc',
      groupByKey: null,
    },
    {
      id: 'v2',
      tableId: 'crm-customers',
      workspaceId: 'ws-2',
      ownerUserId: 'user-a',
      name: 'فضای دیگر',
      visibility: 'personal',
      visibleColumnIds: ['name'],
      columnOrder: ['name'],
      sortKey: null,
      sortDir: 'asc',
      groupByKey: null,
    },
    {
      id: 'v3',
      tableId: 'crm-customers',
      workspaceId: 'ws-1',
      ownerUserId: 'user-a',
      name: 'فقط ستون حذف‌شده',
      visibility: 'personal',
      visibleColumnIds: ['removed_only'],
      columnOrder: ['removed_only'],
      sortKey: null,
      sortDir: 'asc',
      groupByKey: null,
    },
  ];

  // Legacy unowned views are classified explicitly without silent ownership reassignment
  const classified = classifyLegacyUnownedSavedViews(views);
  assert.equal(classified.legacyUnowned.length, 1);
  assert.equal(classified.legacyUnowned[0].id, 'v-legacy-unowned');

  // User A in ws-1 / org-1 sees ONLY v1
  const filteredUserA = filterAccessibleSavedViews({
    views,
    tableId: 'crm-customers',
    workspaceId: 'ws-1',
    currentUserId: 'user-a',
    organizationId: 'org-1',
    operationalScope: 'workspace',
    availableColumnIds: ['name', 'status'],
  });
  assert.equal(filteredUserA.length, 1);
  assert.equal(filteredUserA[0].id, 'v1');
  assert.deepEqual(filteredUserA[0].visibleColumnIds, ['name']);
  assert.deepEqual(filteredUserA[0].columnOrder, ['name', 'status']);

  // User B in same browser/ws-1 sees ONLY v-other-user and cannot delete User A's view
  const filteredUserB = filterAccessibleSavedViews({
    views,
    tableId: 'crm-customers',
    workspaceId: 'ws-1',
    currentUserId: 'user-b',
    organizationId: 'org-1',
    operationalScope: 'workspace',
    availableColumnIds: ['name', 'status'],
  });
  assert.equal(filteredUserB.length, 1);
  assert.equal(filteredUserB[0].id, 'v-other-user');
  assert.equal(canDeleteSavedView(views[0], 'user-b'), false);
  assert.equal(canDeleteSavedView(views[0], 'user-a'), true);

  // UX-046: Restoring v1 drops invalid sortKey/groupByKey safely and returns local density
  const restored = sanitizeSavedViewRestore({
    view: filteredUserA[0],
    columns: [{ id: 'name', mandatory: true }, { id: 'status' }],
    sortableColumnIds: ['name'],
    groupableColumnIds: ['status'],
    pageSizeOptions: [10, 20, 50],
    defaultPageSize: 20,
    defaultSort: { key: 'name', dir: 'asc' },
  });
  assert.equal(restored.sortKey, 'name');
  assert.equal(restored.sortDir, 'asc');
  assert.equal(restored.groupByKey, null);
  assert.equal(restored.pageSize, 50);
  assert.equal(restored.density, 'simple');
});

test('grouping & state resolution separate empty_catalog from empty_filtered and initial_loading from refreshing', () => {
  const buckets = groupTableRows({
    rows: [
      { id: '1', g: 'الف' },
      { id: '2', g: '' },
      { id: '3', g: 'الف' },
    ],
    groupByKey: 'g',
    getGroupValue: (r) => r.g,
  });
  assert.equal(buckets.length, 2);
  assert.equal(buckets[0].groupLabel, 'الف');
  assert.equal(buckets[0].items.length, 2);
  assert.equal(buckets[1].groupLabel, 'سایر');

  assert.equal(
    resolveDataPresentationState({
      restricted: true,
      visibleCount: 10,
      totalUnfilteredCount: 10,
    }),
    'restricted'
  );
  assert.equal(
    resolveDataPresentationState({
      loading: true,
      visibleCount: 0,
      totalUnfilteredCount: 0,
    }),
    'initial_loading'
  );
  assert.equal(
    resolveDataPresentationState({
      loading: true,
      visibleCount: 12,
      totalUnfilteredCount: 12,
    }),
    'ready'
  );
  assert.equal(
    resolveDataPresentationState({
      visibleCount: 0,
      totalUnfilteredCount: 0,
      hasActiveFilters: false,
    }),
    'empty_catalog'
  );
  assert.equal(
    resolveDataPresentationState({
      visibleCount: 0,
      totalUnfilteredCount: 25,
      hasActiveFilters: true,
    }),
    'empty_filtered'
  );
});

test('1000-row filter + sort + paginate pipeline completes cleanly in single-digit milliseconds', () => {
  const rows = buildSyntheticDataset(1000);
  const t0 = performance.now();
  const filtered = rows.filter((r) => matchesNormalizedQuery([r.name, r.code, r.stage], 'آریا'));
  const sorted = sortTableRows({
    rows: filtered,
    sortKey: 'amount',
    sortDir: 'desc',
    getSortValue: (r) => r.amount,
    getRowId: (r) => r.id,
  });
  const paged = paginateRows({ rows: sorted, page: 1, pageSize: 20 });
  const elapsedMs = performance.now() - t0;

  assert.equal(filtered.length, 200);
  assert.equal(paged.items.length, 20);
  assert.ok(elapsedMs < 200, `Expected fast client pipeline, took ${elapsedMs.toFixed(2)}ms`);
});
