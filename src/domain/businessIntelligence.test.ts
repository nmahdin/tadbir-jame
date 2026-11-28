import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_INVOICES,
  INITIAL_PRODUCTS,
  INITIAL_STOCKS,
  INITIAL_TRANSACTIONS,
} from '../data/mockData.ts';
import {
  EXTRA_INITIAL_TRANSACTIONS,
  INITIAL_FINANCIAL_ACCOUNTS,
  INITIAL_PURCHASE_INVOICES,
} from '../data/extendedMockData.ts';
import {
  analyzeBasketAffinity,
  auditCatalogQuality,
  computeCashflowForecast,
  detectOperationalAnomalies,
  diffProductSnapshots,
  evaluateProductBundle,
  evaluateSupplierOffers,
  simulateBulkPurchase,
  simulatePartnerDiscount,
  simulatePriceChange,
} from './businessIntelligence.ts';

describe('businessIntelligence pure engines', () => {
  it('simulates price changes, bulk purchase cashflow, and partner discounts accurately', () => {
    const priceSim = simulatePriceChange({
      currentPrice: 1_000_000,
      unitCost: 500_000,
      monthlyUnitsBaseline: 20,
      priceChangePercent: 10,
      demandElasticity: 0,
    });
    assert.equal(priceSim.simulatedPrice, 1_100_000);
    assert.equal(priceSim.currentMarginPercent, 50);
    assert.ok(priceSim.simulatedMarginPercent > 54);
    assert.equal(priceSim.monthlyProfitDelta, 2_000_000);

    const buySim = simulateBulkPurchase({
      orderQty: 50,
      unitCost: 400_000,
      upfrontPercent: 50,
      currentStockQty: 10,
      currentAvgCost: 500_000,
      retailPrice: 1_000_000,
      currentLiquidCash: 30_000_000,
    });
    assert.equal(buySim.totalPurchaseCost, 20_000_000);
    assert.equal(buySim.immediateCashNeeded, 10_000_000);
    assert.equal(buySim.postPurchaseLiquidCash, 20_000_000);
    assert.equal(buySim.breakEvenUnitsAtRetail, 20);

    const discSim = simulatePartnerDiscount({
      baseUnitPrice: 1_000_000,
      unitCost: 700_000,
      quantity: 10,
      discountPercent: 15,
      safeMarginFloorPercent: 20,
    });
    assert.equal(discSim.netOrderRevenue, 8_500_000);
    assert.equal(discSim.netGrossProfit, 1_500_000);
    assert.equal(discSim.isBelowSafeMargin, true);
  });

  it('projects cashflow forecast over 30 days from starting account balances', () => {
    const forecast = computeCashflowForecast({
      financialAccounts: INITIAL_FINANCIAL_ACCOUNTS,
      invoices: INITIAL_INVOICES,
      purchaseInvoices: INITIAL_PURCHASE_INVOICES,
      transactions: [...INITIAL_TRANSACTIONS, ...EXTRA_INITIAL_TRANSACTIONS],
      horizonDays: 30,
      todayJalali: '۱۴۰۴/۰۸/۲۱',
    });
    assert.ok(forecast.startingBalance > 0);
    assert.ok(forecast.points.length >= 5);
    assert.equal(
      forecast.endingBalance,
      forecast.startingBalance + forecast.totalExpectedInflow - forecast.totalExpectedOutflow
    );
  });

  it('evaluates bundle available stock strictly as minimum across components without duplicating stock', () => {
    const p1 = INITIAL_PRODUCTS[0];
    const p2 = INITIAL_PRODUCTS[1];
    const res = evaluateProductBundle(
      {
        id: 'bnd-test',
        code: 'BND-01',
        name: 'بسته تست',
        description: 'تست',
        imageUrl: p1.imageUrl,
        bundlePrice: 1_500_000,
        components: [
          { productId: p1.id, quantity: 1 },
          { productId: p2.id, quantity: 2 },
        ],
        active: true,
        updatedAtJalali: '۱۴۰۴/۰۸/۲۱',
      },
      INITIAL_PRODUCTS,
      INITIAL_STOCKS
    );
    assert.equal(res.componentDetails.length, 2);
    assert.equal(
      res.availableBundleUnits,
      Math.min(
        res.componentDetails[0].maxBundlesFromThisComponent,
        res.componentDetails[1].maxBundlesFromThisComponent
      )
    );
  });

  it('ranks effective supplier offers accounting for credit term financing & shipping', () => {
    const ranked = evaluateSupplierOffers(
      [
        {
          supplierId: 's1',
          supplierName: 'کارگاه الف',
          unitPrice: 500_000,
          leadTimeDays: 10,
          shippingPerUnit: 25_000,
          paymentTermDays: 0,
          minOrderQty: 10,
          reliabilityScore: 85,
        },
        {
          supplierId: 's2',
          supplierName: 'کارگاه ب',
          unitPrice: 510_000,
          leadTimeDays: 4,
          shippingPerUnit: 5_000,
          paymentTermDays: 30,
          minOrderQty: 10,
          reliabilityScore: 92,
        },
      ],
      20
    );
    assert.equal(ranked[0].supplierId, 's2');
    assert.equal(ranked[0].isRecommended, true);
  });

  it('runs catalog quality audit, anomaly detection, basket affinity, and revision diffs cleanly', () => {
    const audit = auditCatalogQuality(INITIAL_PRODUCTS);
    assert.equal(audit.length, INITIAL_PRODUCTS.length);

    const anomalies = detectOperationalAnomalies({
      products: INITIAL_PRODUCTS,
      invoices: INITIAL_INVOICES,
      stocks: INITIAL_STOCKS,
      transactions: [...INITIAL_TRANSACTIONS, ...EXTRA_INITIAL_TRANSACTIONS],
    });
    assert.ok(Array.isArray(anomalies));

    const pairs = analyzeBasketAffinity(INITIAL_INVOICES, INITIAL_PRODUCTS);
    assert.ok(pairs.length >= 1, 'should find co-purchased product pairs from multi-line invoices');

    const diffs = diffProductSnapshots(
      {
        name: 'قدیمی',
        sku: 'WT-101',
        status: 'draft',
        retailStandardPrice: 900_000,
        promotionalPrice: null,
        description: 'متن قدیم',
        imageUrl: '',
        attributesCount: 2,
      },
      {
        name: 'جدید',
        sku: 'WT-101',
        status: 'published',
        retailStandardPrice: 1_000_000,
        promotionalPrice: null,
        description: 'متن قدیم',
        imageUrl: '',
        attributesCount: 3,
      }
    );
    assert.equal(diffs.length, 4);
  });
});
