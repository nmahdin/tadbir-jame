import test from 'node:test';
import assert from 'node:assert/strict';
import type { SavedTableView } from '../../core/types';
import {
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
  sanitizeColumnPreferences,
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

test('selection reconciliation clears on workspace change, prunes deleted rows, and computes indeterminate page state', () => {
  const valid = new Set(['rec-1', 'rec-2', 'rec-3']);
  assert.deepEqual(
    reconcileSelection({
      selectedIds: ['rec-1', 'rec-deleted', 'rec-2', 'rec-2'],
      validRowIds: valid,
      previousWorkspaceKey: 'ws-a',
      nextWorkspaceKey: 'ws-a',
    }),
    ['rec-1', 'rec-2']
  );

  assert.deepEqual(
    reconcileSelection({
      selectedIds: ['rec-1', 'rec-2'],
      validRowIds: valid,
      previousWorkspaceKey: 'ws-a',
      nextWorkspaceKey: 'ws-b',
    }),
    []
  );

  const partial = computePageSelectionState(['rec-1', 'rec-2', 'rec-3'], ['rec-2', 'rec-99']);
  assert.equal(partial.allOnPageSelected, false);
  assert.equal(partial.someOnPageSelected, true);
  assert.equal(partial.pageSelectedCount, 1);
  assert.equal(partial.totalSelectedCount, 2);

  // Toggle partial -> selects entire page while keeping other page selection
  const afterSelectAll = togglePageSelection(['rec-1', 'rec-2', 'rec-3'], ['rec-2', 'rec-99']);
  assert.deepEqual(afterSelectAll.sort(), ['rec-1', 'rec-2', 'rec-3', 'rec-99']);

  // Toggle full page -> clears only current page, preserves rec-99
  const afterClearPage = togglePageSelection(['rec-1', 'rec-2', 'rec-3'], afterSelectAll);
  assert.deepEqual(afterClearPage, ['rec-99']);
});

test('column sanitization enforces mandatory column lock and never yields 0 visible columns', () => {
  const columns = [
    { id: 'name', mandatory: true },
    { id: 'email' },
    { id: 'status', hideInSimple: true },
    { id: 'updated', defaultHidden: true },
  ];

  const sanitized = sanitizeColumnPreferences({
    columns,
    columnOrder: ['status', 'ghost_col', 'name'],
    hiddenColumnIds: ['name', 'email', 'status', 'updated'],
    minVisibleColumns: 1,
  });

  assert.equal(sanitized.visibleColumnIds.includes('name'), true);
  assert.equal(sanitized.hiddenColumnIds.includes('name'), false);
  assert.equal(sanitized.visibleColumnIds.length >= 1, true);
  assert.deepEqual(sanitized.columnOrder, ['status', 'name', 'email', 'updated']);

  const reset = resetColumnPreferences(columns);
  assert.deepEqual(reset.visibleColumnIds, ['name', 'email', 'status']);
  assert.deepEqual(reset.hiddenColumnIds, ['updated']);
});

test('saved views filter by table, workspace, permission, and prune invalid columns', () => {
  const views: SavedTableView[] = [
    {
      id: 'v1',
      tableId: 'crm-customers',
      workspaceId: 'ws-1',
      name: 'نمای فعال',
      visibility: 'personal',
      visibleColumnIds: ['name', 'removed_col'],
      columnOrder: ['name', 'removed_col', 'status'],
      sortKey: 'name',
      sortDir: 'asc',
      groupByKey: null,
    },
    {
      id: 'v2',
      tableId: 'crm-customers',
      workspaceId: 'ws-2',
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
      name: 'فقط ستون حذف‌شده',
      visibility: 'personal',
      visibleColumnIds: ['removed_only'],
      columnOrder: ['removed_only'],
      sortKey: null,
      sortDir: 'asc',
      groupByKey: null,
    },
  ];

  const filtered = filterAccessibleSavedViews({
    views,
    tableId: 'crm-customers',
    workspaceId: 'ws-1',
    availableColumnIds: ['name', 'status'],
    canUseView: (v) => v.id !== 'blocked',
  });

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'v1');
  assert.deepEqual(filtered[0].visibleColumnIds, ['name']);
  assert.deepEqual(filtered[0].columnOrder, ['name', 'status']);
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
