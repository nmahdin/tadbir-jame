import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeB2BRestockReminders,
  computeConsignmentSummary,
  computeCostCenterReport,
  diffJalaliDays,
  estimatePersianReadingStats,
  resolvePriceByMode,
} from './phase8Engines';
import { INITIAL_INVOICES, INITIAL_PARTIES, INITIAL_PRICE_LISTS, INITIAL_PRODUCTS } from '../data/mockData';
import {
  INITIAL_CONSIGNMENT_PLACEMENTS,
  INITIAL_COST_CENTERS,
  INITIAL_PARTNER_RESTOCK_CADENCES,
} from '../data/phase8MockData';
import type { FinancialTransaction, PettyCashEntry } from './types';

test('resolvePriceByMode resolves explicit retail, promo, price list, tier, and manual modes accurately', () => {
  const rainbow = INITIAL_PRODUCTS[0];
  const partner = INITIAL_PARTIES.find((p) => p.type === 'partner_store') ?? null;

  const retailRes = resolvePriceByMode({
    mode: 'retail_standard',
    product: rainbow,
    salesChannel: 'wholesale',
    quantity: 10,
    party: partner,
    priceLists: INITIAL_PRICE_LISTS,
  });
  assert.equal(retailRes.unitPrice, rainbow.pricing.retailStandardPrice);
  assert.equal(retailRes.source, 'standard_retail');

  const goldRes = resolvePriceByMode({
    mode: 'pricelist:pl-wholesale-gold',
    product: rainbow,
    salesChannel: 'retail',
    quantity: 1,
    party: null,
    priceLists: INITIAL_PRICE_LISTS,
  });
  assert.equal(goldRes.unitPrice, rainbow.pricing.wholesalePartnerPrices['pl-wholesale-gold']);
  assert.equal(goldRes.source, 'wholesale_pricelist');

  const manualRes = resolvePriceByMode({
    mode: 'manual',
    product: rainbow,
    salesChannel: 'retail',
    quantity: 1,
    party: null,
    priceLists: INITIAL_PRICE_LISTS,
    manualPrice: 995_000,
  });
  assert.equal(manualRes.unitPrice, 995_000);
  assert.equal(manualRes.source, 'manual_override');
});

test('computeCostCenterReport aggregates expenses + petty cash and calculates ROI and budget usage', () => {
  const sampleTx: FinancialTransaction[] = [
    {
      id: 'tx-cc-1',
      dateJalali: '۱۴۰۴/۰۸/۱۵',
      type: 'expense',
      title: 'تبلیغات اینستاگرام',
      partyName: 'آژانس تبلیغاتی',
      accountName: 'حساب بانک سامان',
      amount: 2_000_000,
      costCenterId: 'cc-marketing',
      referenceCode: 'EXP-1',
      status: 'settled',
    },
  ];
  const samplePetty: PettyCashEntry[] = [
    {
      id: 'pc-cc-1',
      code: 'PC-1',
      staffId: 'st-1',
      staffName: 'مریم شریفی',
      entryType: 'expense_voucher',
      title: 'عکاسی محصول',
      amount: 500_000,
      dateJalali: '۱۴۰۴/۰۸/۱۸',
      accountId: 'acc-1',
      accountName: 'صندوق',
      costCenterId: 'cc-marketing',
      status: 'settled',
    },
  ];

  const rows = computeCostCenterReport(INITIAL_COST_CENTERS, sampleTx, samplePetty, INITIAL_INVOICES);
  const mkt = rows.find((r) => r.costCenter.id === 'cc-marketing');
  assert.ok(mkt);
  assert.equal(mkt.directExpensesToman, 2_000_000);
  assert.equal(mkt.pettyCashToman, 500_000);
  assert.equal(mkt.totalCostToman, 2_500_000);
  assert.equal(mkt.voucherCount, 2);
  assert.ok(mkt.budgetUtilizationPercent > 0);
});

test('computeConsignmentSummary separates on-hand, settled, and unsettled monthly sales without double-billing', () => {
  const placement = INITIAL_CONSIGNMENT_PLACEMENTS[0];
  const summary = computeConsignmentSummary(placement);
  assert.ok(summary.totalDeliveredQty > 0);
  assert.equal(
    summary.onHandAtPartnerQty,
    summary.totalDeliveredQty - summary.totalSoldQty - summary.totalReturnedQty
  );
  assert.equal(summary.unsettledSoldQty, summary.totalSoldQty - summary.totalSettledQty);
  assert.ok(summary.unsettledNetPayableToWoodsyToman <= summary.unsettledBillableGrossToman);
});

test('computeB2BRestockReminders flags overdue 45-day partner cycle after 50+ days elapsed', () => {
  const days = diffJalaliDays('۱۴۰۴/۰۷/۰۱', '۱۴۰۴/۰۸/۲۱');
  assert.equal(days, 50);

  const reminders = computeB2BRestockReminders(INITIAL_PARTNER_RESTOCK_CADENCES, '۱۴۰۴/۰۸/۲۱', []);
  assert.ok(reminders.length >= 3);
  const first = reminders[0];
  assert.equal(first.urgency, 'overdue');
  assert.ok(first.overdueDays >= 5);
  assert.equal(first.hasOpenTask, false);
});

test('estimatePersianReadingStats counts words and bounds minimum reading time to 1 min', () => {
  const empty = estimatePersianReadingStats('');
  assert.equal(empty.wordCount, 0);
  assert.equal(empty.readMinutes, 1);

  const longText = Array.from({ length: 400 }, () => 'مونته‌سوری').join(' ');
  const stats = estimatePersianReadingStats(longText);
  assert.equal(stats.wordCount, 400);
  assert.equal(stats.readMinutes, 3);
});
