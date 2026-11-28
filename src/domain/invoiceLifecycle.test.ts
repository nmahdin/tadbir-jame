import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDashboardUrgentActions,
  computeDashboardKpiTrends,
  deriveInvoiceLifecycle,
} from './invoiceLifecycle';
import type { DailySalesPoint, Product, SalesInvoice, WarehouseStock } from './types';

function makeInvoice(overrides: Partial<SalesInvoice> = {}): SalesInvoice {
  return {
    id: 'inv-test-1',
    invoiceNumber: 'INV-1404-9001',
    salesChannel: 'wholesale',
    status: 'issued',
    paymentStatus: 'unpaid',
    partyId: 'party-1',
    partyName: 'فروشگاه کودک‌شهر',
    partyPhone: '09120000000',
    priceListName: 'عمده طلایی',
    warehouseId: 'wh-1',
    warehouseName: 'انبار مرکزی',
    issueDateJalali: '۱۴۰۴/۱۱/۱۵',
    dueDateJalali: '۱۴۰۴/۱۱/۲۸',
    items: [],
    invoiceDiscountMode: 'amount',
    invoiceDiscountValue: 0,
    subtotal: 10_000_000,
    itemDiscountsTotal: 0,
    invoiceDiscountAmount: 0,
    netTotal: 10_000_000,
    paidAmount: 0,
    remainingAmount: 10_000_000,
    payments: [],
    notes: '',
    stockDeducted: true,
    createdBy: 'سعید محمدی',
    priceSnapshotLocked: true,
    ...overrides,
  };
}

describe('deriveInvoiceLifecycle', () => {
  const TODAY = '۱۴۰۴/۱۱/۲۵';

  it('classifies draft and cancelled documents accurately', () => {
    const draft = deriveInvoiceLifecycle(makeInvoice({ status: 'draft', stockDeducted: false }), TODAY);
    assert.equal(draft.stage, 'draft');
    assert.equal(draft.stepIndex, 1);
    assert.equal(draft.nextAction.type, 'complete_draft');

    const cancelled = deriveInvoiceLifecycle(makeInvoice({ status: 'cancelled' }), TODAY);
    assert.equal(cancelled.stage, 'cancelled');
    assert.equal(cancelled.stepIndex, 0);
    assert.equal(cancelled.nextAction.type, 'none');
  });

  it('distinguishes active vs expired formal proforma invoices', () => {
    const validProforma = deriveInvoiceLifecycle(
      makeInvoice({ status: 'proforma', proformaValidUntilJalali: '۱۴۰۴/۱۱/۳۰', stockDeducted: false }),
      TODAY
    );
    assert.equal(validProforma.stage, 'proforma_pending');
    assert.equal(validProforma.stepIndex, 1);
    assert.equal(validProforma.isOverdue, false);
    assert.equal(validProforma.nextAction.type, 'convert_proforma');

    const expiredProforma = deriveInvoiceLifecycle(
      makeInvoice({ status: 'proforma', proformaValidUntilJalali: '۱۴۰۴/۱۱/۲۰', stockDeducted: false }),
      TODAY
    );
    assert.equal(expiredProforma.stage, 'proforma_expired');
    assert.equal(expiredProforma.tone, 'danger');
    assert.equal(expiredProforma.isOverdue, true);
    assert.equal(expiredProforma.overdueDays, 5);
  });

  it('tracks fulfillment stages through packing, transit, delivery, and settlement', () => {
    const awaiting = deriveInvoiceLifecycle(
      makeInvoice({ shipment: undefined, paymentStatus: 'unpaid' }),
      TODAY
    );
    assert.equal(awaiting.stage, 'awaiting_packing');
    assert.equal(awaiting.stepIndex, 2);
    assert.equal(awaiting.nextAction.type, 'start_packing');

    const packing = deriveInvoiceLifecycle(
      makeInvoice({
        shipment: {
          status: 'packing',
          carrierType: 'tipax',
          carrierName: 'تیپاکس',
          trackingCode: '',
          shippingCostToman: 0,
        },
      }),
      TODAY
    );
    assert.equal(packing.stage, 'packing');
    assert.equal(packing.stepIndex, 3);
    assert.equal(packing.nextAction.type, 'hand_to_carrier');

    const inTransit = deriveInvoiceLifecycle(
      makeInvoice({
        shipment: {
          status: 'handed_to_carrier',
          carrierType: 'tipax',
          carrierName: 'تیپاکس',
          trackingCode: 'TPX-9911',
          shippingCostToman: 120_000,
        },
      }),
      TODAY
    );
    assert.equal(inTransit.stage, 'in_transit');
    assert.equal(inTransit.stepIndex, 4);
    assert.equal(inTransit.nextAction.type, 'mark_delivered');

    const deliveredUnpaid = deriveInvoiceLifecycle(
      makeInvoice({
        dueDateJalali: '۱۴۰۴/۱۱/۳۰',
        shipment: {
          status: 'delivered',
          carrierType: 'tipax',
          carrierName: 'تیپاکس',
          trackingCode: 'TPX-9911',
          shippingCostToman: 120_000,
        },
      }),
      TODAY
    );
    assert.equal(deliveredUnpaid.stage, 'delivered_unpaid');
    assert.equal(deliveredUnpaid.nextAction.type, 'record_payment');

    const overdue = deriveInvoiceLifecycle(
      makeInvoice({
        dueDateJalali: '۱۴۰۴/۱۱/۲۰',
        shipment: {
          status: 'delivered',
          carrierType: 'tipax',
          carrierName: 'تیپاکس',
          trackingCode: 'TPX-9911',
          shippingCostToman: 120_000,
        },
      }),
      TODAY
    );
    assert.equal(overdue.stage, 'payment_overdue');
    assert.equal(overdue.isOverdue, true);
    assert.equal(overdue.overdueDays, 5);
    assert.equal(overdue.nextAction.type, 'record_payment');

    const completedWithReturn = deriveInvoiceLifecycle(
      makeInvoice({
        paymentStatus: 'paid',
        paidAmount: 8_000_000,
        remainingAmount: 0,
        returnedTotalToman: 2_000_000,
        shipment: {
          status: 'delivered',
          carrierType: 'tipax',
          carrierName: 'تیپاکس',
          trackingCode: 'TPX-9911',
          shippingCostToman: 120_000,
        },
      }),
      TODAY
    );
    assert.equal(completedWithReturn.stage, 'completed');
    assert.equal(completedWithReturn.stepIndex, 5);
    assert.equal(completedWithReturn.hasReturns, true);
    assert.match(completedWithReturn.label, /مرجوعی/);
  });
});

describe('buildDashboardUrgentActions & computeDashboardKpiTrends', () => {
  const TODAY = '۱۴۰۴/۱۱/۲۵';

  it('orders overdue invoices above non-overdue items and tallies categories', () => {
    const overdueInv = makeInvoice({
      id: 'inv-overdue',
      dueDateJalali: '۱۴۰۴/۱۱/۲۰',
      remainingAmount: 5_000_000,
    });
    const activeProforma = makeInvoice({
      id: 'inv-prof',
      status: 'proforma',
      proformaValidUntilJalali: '۱۴۰۴/۱۱/۲۶',
      remainingAmount: 0,
    });
    const lowProd = {
      id: 'p-1',
      sku: 'WT-101',
      name: 'رنگین‌کمان چوبی',
      lowStockThreshold: 5,
    } as Product;
    const stocks: WarehouseStock[] = [
      { productId: 'p-1', warehouseId: 'wh-1', physicalQty: 2, reservedQty: 0 },
    ];

    const summary = buildDashboardUrgentActions({
      invoices: [activeProforma, overdueInv],
      products: [lowProd],
      stocks,
      todayJalali: TODAY,
    });

    assert.equal(summary.counts.all, 3);
    assert.equal(summary.counts.finance, 1);
    assert.equal(summary.counts.proforma, 1);
    assert.equal(summary.counts.inventory, 1);
    assert.equal(summary.items[0].id, 'urg-fin-inv-overdue');
    assert.equal(summary.items[0].severity, 'critical');
  });

  it('computes sparkline arrays and positive revenue trend cleanly', () => {
    const daily: DailySalesPoint[] = [
      { dateJalali: '۱۴۰۴/۱۱/۱۹', shortLabel: '۱۹ بهمن', retailSales: 100, wholesaleSales: 100, totalSales: 200, invoiceCount: 1 },
      { dateJalali: '۱۴۰۴/۱۱/۲۰', shortLabel: '۲۰ بهمن', retailSales: 150, wholesaleSales: 100, totalSales: 250, invoiceCount: 1 },
      { dateJalali: '۱۴۰۴/۱۱/۲۱', shortLabel: '۲۱ بهمن', retailSales: 200, wholesaleSales: 200, totalSales: 400, invoiceCount: 2 },
      { dateJalali: '۱۴۰۴/۱۱/۲۲', shortLabel: '۲۲ بهمن', retailSales: 300, wholesaleSales: 300, totalSales: 600, invoiceCount: 3 },
    ];
    const trends = computeDashboardKpiTrends(daily, [makeInvoice()], [], []);
    assert.equal(trends.revenue.direction, 'up');
    assert.ok(trends.revenue.deltaPercent > 0);
    assert.deepEqual(trends.revenue.sparkline, [200, 250, 400, 600]);
  });
});
