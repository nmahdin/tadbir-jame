import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateInvoiceTotals,
  calculateLineItem,
  calculatePaymentState,
  computeProductStockSummary,
  validateStockTransfer,
} from './invoice';
import type { WarehouseStock } from './types';

test('calculates line item discounts accurately for both fixed Toman and percentage', () => {
  const fixedLine = calculateLineItem({
    quantity: 3,
    unitPrice: 400_000,
    discountMode: 'amount',
    discountValue: 50_000,
  });
  assert.equal(fixedLine.grossTotal, 1_200_000);
  assert.equal(fixedLine.discountAmount, 50_000);
  assert.equal(fixedLine.netTotal, 1_150_000);

  const pctLine = calculateLineItem({
    quantity: 2,
    unitPrice: 500_000,
    discountMode: 'percent',
    discountValue: 10,
  });
  assert.equal(pctLine.grossTotal, 1_000_000);
  assert.equal(pctLine.discountAmount, 100_000);
  assert.equal(pctLine.netTotal, 900_000);
});

test('calculates invoice totals with both line discounts and invoice-level discount', () => {
  const totals = calculateInvoiceTotals(
    [
      { quantity: 2, unitPrice: 1_000_000, discountMode: 'amount', discountValue: 100_000 },
      { quantity: 4, unitPrice: 500_000, discountMode: 'percent', discountValue: 5 },
    ],
    'percent',
    10
  );
  // Line 1: 2,000,000 - 100,000 = 1,900,000
  // Line 2: 2,000,000 - 100,000 = 1,900,000
  // After item discounts: 3,800,000 -> 10% invoice discount = 380,000 -> net 3,420,000
  assert.equal(totals.subtotal, 4_000_000);
  assert.equal(totals.itemDiscountsTotal, 200_000);
  assert.equal(totals.invoiceDiscountAmount, 380_000);
  assert.equal(totals.netTotal, 3_420_000);
  assert.equal(totals.totalQuantity, 6);
});

test('computes payment state transitions (unpaid -> partial -> paid)', () => {
  const unpaid = calculatePaymentState(2_000_000, []);
  assert.equal(unpaid.paymentStatus, 'unpaid');
  assert.equal(unpaid.remainingAmount, 2_000_000);

  const partial = calculatePaymentState(2_000_000, [{ amount: 750_000 }]);
  assert.equal(partial.paymentStatus, 'partial');
  assert.equal(partial.paidAmount, 750_000);
  assert.equal(partial.remainingAmount, 1_250_000);

  const paid = calculatePaymentState(2_000_000, [{ amount: 750_000 }, { amount: 1_250_000 }]);
  assert.equal(paid.paymentStatus, 'paid');
  assert.equal(paid.remainingAmount, 0);
});

test('distinguishes physical, reserved, and available stock and validates transfers', () => {
  const stocks: WarehouseStock[] = [
    { productId: 'p1', warehouseId: 'wh-central', physicalQty: 25, reservedQty: 7 },
    { productId: 'p1', warehouseId: 'wh-west', physicalQty: 5, reservedQty: 1 },
  ];

  const summary = computeProductStockSummary(stocks, 'p1');
  assert.deepEqual(summary, { physicalQty: 30, reservedQty: 8, availableQty: 22 });

  const overTransfer = validateStockTransfer(
    {
      productId: 'p1',
      fromWarehouseId: 'wh-central',
      toWarehouseId: 'wh-west',
      quantity: 19, // only 18 available (25 - 7)
      note: '',
    },
    stocks
  );
  assert.equal(overTransfer.valid, false);
  assert.equal(overTransfer.availableInSource, 18);

  const okTransfer = validateStockTransfer(
    {
      productId: 'p1',
      fromWarehouseId: 'wh-central',
      toWarehouseId: 'wh-west',
      quantity: 10,
      note: 'تأمین شعبه غرب',
    },
    stocks
  );
  assert.equal(okTransfer.valid, true);
});
