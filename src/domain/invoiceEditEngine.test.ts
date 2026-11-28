import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeIssuedInvoiceStockDeltas,
  reconcileEditedInvoiceFinancials,
} from './invoiceEditEngine';
import type { InvoiceLineItem } from './types';

const makeLine = (
  productId: string,
  warehouseId: string,
  quantity: number
): InvoiceLineItem => ({
  id: `li-${productId}`,
  productId,
  sku: productId.toUpperCase(),
  productName: `کالا ${productId}`,
  imageUrl: '',
  warehouseId,
  quantity,
  unitPrice: 500_000,
  autoResolvedPrice: 500_000,
  priceSource: 'standard_retail',
  priceSourceLabel: 'پایه',
  priceExplanation: 'پایه',
  isPriceOverridden: false,
  discountMode: 'amount',
  discountValue: 0,
});

test('computeIssuedInvoiceStockDeltas calculates exact deltas for qty changes, removals, and additions', () => {
  const oldItems = [makeLine('p1', 'wh-1', 5), makeLine('p2', 'wh-1', 3)];
  const newItems = [makeLine('p1', 'wh-1', 8), makeLine('p3', 'wh-1', 2)];

  const deltas = computeIssuedInvoiceStockDeltas(oldItems, newItems, true, true);
  const byProd = new Map(deltas.map((d) => [d.productId, d.netDeductionDelta]));

  assert.equal(byProd.get('p1'), 3); // increased 5 -> 8 => deduct 3 more
  assert.equal(byProd.get('p2'), -3); // removed 3 => restore 3
  assert.equal(byProd.get('p3'), 2); // newly added 2 => deduct 2
});

test('computeIssuedInvoiceStockDeltas handles warehouse transfer within an edited invoice', () => {
  const oldItems = [makeLine('p1', 'wh-1', 4)];
  const newItems = [makeLine('p1', 'wh-2', 4)];

  const deltas = computeIssuedInvoiceStockDeltas(oldItems, newItems, true, true);
  assert.equal(deltas.length, 2);
  const wh1 = deltas.find((d) => d.warehouseId === 'wh-1');
  const wh2 = deltas.find((d) => d.warehouseId === 'wh-2');
  assert.equal(wh1?.netDeductionDelta, -4);
  assert.equal(wh2?.netDeductionDelta, 4);
});

test('reconcileEditedInvoiceFinancials rejects netTotal below already-collected payments', () => {
  const res = reconcileEditedInvoiceFinancials(
    {
      paidAmount: 5_000_000,
      remainingAmount: 2_000_000,
      payments: [
        {
          id: 'p1',
          dateJalali: '۱۴۰۴/۰۸/۲۰',
          amount: 5_000_000,
          method: 'bank_transfer',
          methodLabel: 'انتقال بانکی',
          accountName: 'بانک سامان',
          referenceNumber: '123',
        },
      ],
    },
    4_000_000
  );
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /کمتر از مجموع دریافتی/);
});

test('reconcileEditedInvoiceFinancials computes exact remaining amount, status, and partyBalanceDelta', () => {
  const res = reconcileEditedInvoiceFinancials(
    {
      paidAmount: 5_000_000,
      remainingAmount: 2_000_000,
      payments: [
        {
          id: 'p1',
          dateJalali: '۱۴۰۴/۰۸/۲۰',
          amount: 5_000_000,
          method: 'bank_transfer',
          methodLabel: 'انتقال بانکی',
          accountName: 'بانک سامان',
          referenceNumber: '123',
        },
      ],
    },
    5_000_000
  );
  assert.equal(res.ok, true);
  assert.equal(res.remainingAmount, 0);
  assert.equal(res.paymentStatus, 'paid');
  assert.equal(res.partyBalanceDelta, -2_000_000);
});
