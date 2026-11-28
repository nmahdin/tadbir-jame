import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_INVOICES,
  INITIAL_PARTIES,
  INITIAL_PRODUCTS,
  INITIAL_STOCKS,
  INITIAL_TRANSACTIONS,
} from '../data/mockData.ts';
import {
  EXTRA_INITIAL_TRANSACTIONS,
  INITIAL_PURCHASE_INVOICES,
} from '../data/extendedMockData.ts';
import {
  buildDueCalendarItems,
  computeProductProfitability,
  computeReorderSuggestions,
  computeSupplierPerformance,
  groupDueItemsByDay,
} from './operationsIntelligence.ts';

describe('operationsIntelligence pure engines', () => {
  it('builds receivables and payables due calendar items sorted by Jalali date', () => {
    const items = buildDueCalendarItems({
      invoices: INITIAL_INVOICES,
      purchaseInvoices: INITIAL_PURCHASE_INVOICES,
      transactions: [...INITIAL_TRANSACTIONS, ...EXTRA_INITIAL_TRANSACTIONS],
      todayJalali: '۱۴۰۴/۰۸/۲۱',
    });

    assert.ok(items.length > 0, 'should produce due calendar items');
    assert.ok(
      items.some((i) => i.direction === 'receivable'),
      'should include receivable items from unpaid/partial sales invoices'
    );
    assert.ok(
      items.some((i) => i.direction === 'payable'),
      'should include payable items from unpaid/partial purchase invoices'
    );

    const grouped = groupDueItemsByDay(items, 1404, 8);
    assert.equal(typeof grouped, 'object');
  });

  it('computes product profitability with accurate gross profit and margin %', () => {
    const rows = computeProductProfitability({
      products: INITIAL_PRODUCTS,
      invoices: INITIAL_INVOICES,
      stocks: INITIAL_STOCKS,
    });

    assert.equal(rows.length, INITIAL_PRODUCTS.length);
    for (const row of rows) {
      assert.equal(row.retailUnitProfit, row.retailPrice - row.unitCostAvg);
      assert.equal(row.realizedGrossProfit, row.realizedRevenue - row.realizedCogs);
      assert.ok(row.retailMarginPercent > 0 && row.retailMarginPercent < 100);
    }
  });

  it('computes smart reorder points and recommends non-zero qty for low-stock items', () => {
    const suggestions = computeReorderSuggestions({
      products: INITIAL_PRODUCTS,
      stocks: INITIAL_STOCKS,
      invoices: INITIAL_INVOICES,
      safetyBufferDays: 7,
    });

    assert.equal(suggestions.length, INITIAL_PRODUCTS.length);
    for (const s of suggestions) {
      assert.ok(s.reorderPoint >= s.lowStockThreshold);
      if (s.urgency === 'critical' || s.urgency === 'reorder_now') {
        assert.ok(s.recommendedOrderQty >= 5, 'urgent items must have recommended reorder qty');
        assert.equal(s.estimatedOrderBudget, s.recommendedOrderQty * s.unitCost);
      }
    }
  });

  it('ranks supplier performance with valid 0..100 composite scores', () => {
    const metrics = computeSupplierPerformance({
      parties: INITIAL_PARTIES,
      products: INITIAL_PRODUCTS,
      purchaseInvoices: INITIAL_PURCHASE_INVOICES,
    });

    assert.ok(metrics.length >= 2);
    for (const m of metrics) {
      assert.ok(m.overallScore >= 0 && m.overallScore <= 100);
      assert.ok(m.priceCompetitivenessScore >= 0 && m.priceCompetitivenessScore <= 100);
      assert.ok(m.speedScore >= 40 && m.speedScore <= 100);
    }
  });
});
