import { calculatePaymentState } from './invoice';
import type { InvoiceLineItem, PaymentStatus, SalesInvoice } from './types';

export interface StockDeltaItem {
  warehouseId: string;
  productId: string;
  productName: string;
  sku: string;
  /** Positive means deduct more from stock; negative means restore back to stock. */
  netDeductionDelta: number;
}

/**
 * Computes exact inventory stock deltas when editing an already-issued invoice.
 * Positive `netDeductionDelta` => subtract from physicalQty (extra units sold).
 * Negative `netDeductionDelta` => add back to physicalQty (units reduced or removed).
 */
export function computeIssuedInvoiceStockDeltas(
  oldItems: InvoiceLineItem[],
  newItems: InvoiceLineItem[],
  oldStockDeducted: boolean,
  newStockDeducted: boolean
): StockDeltaItem[] {
  const map = new Map<
    string,
    { warehouseId: string; productId: string; productName: string; sku: string; delta: number }
  >();

  const makeKey = (warehouseId: string, productId: string) => `${warehouseId}::${productId}`;

  if (oldStockDeducted) {
    for (const item of oldItems) {
      const key = makeKey(item.warehouseId, item.productId);
      const existing = map.get(key);
      if (existing) {
        existing.delta -= item.quantity;
      } else {
        map.set(key, {
          warehouseId: item.warehouseId,
          productId: item.productId,
          productName: item.productName,
          sku: item.sku,
          delta: -item.quantity,
        });
      }
    }
  }

  if (newStockDeducted) {
    for (const item of newItems) {
      const key = makeKey(item.warehouseId, item.productId);
      const existing = map.get(key);
      if (existing) {
        existing.delta += item.quantity;
      } else {
        map.set(key, {
          warehouseId: item.warehouseId,
          productId: item.productId,
          productName: item.productName,
          sku: item.sku,
          delta: item.quantity,
        });
      }
    }
  }

  const deltas: StockDeltaItem[] = [];
  for (const entry of map.values()) {
    if (entry.delta !== 0) {
      deltas.push({
        warehouseId: entry.warehouseId,
        productId: entry.productId,
        productName: entry.productName,
        sku: entry.sku,
        netDeductionDelta: entry.delta,
      });
    }
  }
  return deltas;
}

export interface EditedInvoiceFinancialReconciliation {
  ok: boolean;
  error?: string;
  paidAmount: number;
  remainingAmount: number;
  paymentStatus: PaymentStatus;
  /** Change to apply to the party's open balance (newRemaining - oldRemaining). */
  partyBalanceDelta: number;
}

/**
 * Reconciles an edited issued invoice's new netTotal against already-recorded payments.
 * Rejects edits that push netTotal below payments already collected on the invoice.
 */
export function reconcileEditedInvoiceFinancials(
  existingInvoice: Pick<SalesInvoice, 'paidAmount' | 'remainingAmount' | 'payments'>,
  newNetTotal: number
): EditedInvoiceFinancialReconciliation {
  const safeNetTotal = Math.max(0, Math.round(newNetTotal));
  const alreadyPaid = existingInvoice.payments.reduce((sum, p) => sum + p.amount, 0);

  if (safeNetTotal < alreadyPaid) {
    return {
      ok: false,
      error: `مبلغ جدید فاکتور (${safeNetTotal.toLocaleString('fa-IR')} تومان) نمی‌تواند کمتر از مجموع دریافتی‌های ثبت‌شده (${alreadyPaid.toLocaleString('fa-IR')} تومان) باشد. ابتدا سوابق پرداخت را اصلاح کنید.`,
      paidAmount: alreadyPaid,
      remainingAmount: 0,
      paymentStatus: 'paid',
      partyBalanceDelta: 0,
    };
  }

  const payState = calculatePaymentState(safeNetTotal, existingInvoice.payments);
  const partyBalanceDelta = payState.remainingAmount - existingInvoice.remainingAmount;

  return {
    ok: true,
    paidAmount: payState.paidAmount,
    remainingAmount: payState.remainingAmount,
    paymentStatus: payState.paymentStatus,
    partyBalanceDelta,
  };
}
