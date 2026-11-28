import type { InvoicePayment, PaymentStatus } from './types';
import { calculatePaymentState } from './invoice';

export interface PaymentMutationValidation {
  ok: boolean;
  error?: string;
}

export interface PaymentEditResult extends PaymentMutationValidation {
  payments?: InvoicePayment[];
  paidAmount?: number;
  remainingAmount?: number;
  paymentStatus?: PaymentStatus;
  /** Signed delta = newAmount - oldAmount (positive means more paid) */
  amountDelta?: number;
  oldPayment?: InvoicePayment;
  updatedPayment?: InvoicePayment;
}

export interface PaymentDeleteResult extends PaymentMutationValidation {
  payments?: InvoicePayment[];
  paidAmount?: number;
  remainingAmount?: number;
  paymentStatus?: PaymentStatus;
  removedPayment?: InvoicePayment;
}

/**
 * Pure domain calculation for editing an existing payment record on a sales or purchase document.
 */
export function applyPaymentEdit(params: {
  documentTotal: number;
  payments: InvoicePayment[];
  paymentId: string;
  patch: Pick<
    InvoicePayment,
    'amount' | 'dateJalali' | 'method' | 'methodLabel' | 'accountName' | 'referenceNumber' | 'note'
  >;
}): PaymentEditResult {
  const { documentTotal, payments, paymentId, patch } = params;
  const oldPayment = payments.find((p) => p.id === paymentId);
  if (!oldPayment) {
    return { ok: false, error: 'سابقه پرداخت مورد نظر یافت نشد.' };
  }

  const nextAmount = Math.round(patch.amount);
  if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
    return { ok: false, error: 'مبلغ پرداخت باید بزرگ‌تر از صفر باشد.' };
  }

  const otherPaymentsTotal = payments
    .filter((p) => p.id !== paymentId)
    .reduce((sum, p) => sum + p.amount, 0);

  if (otherPaymentsTotal + nextAmount > documentTotal) {
    return {
      ok: false,
      error: 'مجموع پرداخت‌ها نمی‌تواند از مبلغ کل فاکتور بیشتر شود.',
    };
  }

  const updatedPayment: InvoicePayment = {
    ...oldPayment,
    ...patch,
    amount: nextAmount,
    referenceNumber: patch.referenceNumber.trim() || oldPayment.referenceNumber,
    note: patch.note?.trim() || undefined,
  };

  const nextPayments = payments.map((p) => (p.id === paymentId ? updatedPayment : p));
  const state = calculatePaymentState(documentTotal, nextPayments);

  return {
    ok: true,
    payments: nextPayments,
    paidAmount: state.paidAmount,
    remainingAmount: state.remainingAmount,
    paymentStatus: state.paymentStatus,
    amountDelta: nextAmount - oldPayment.amount,
    oldPayment,
    updatedPayment,
  };
}

/**
 * Pure domain calculation for deleting a recorded payment from a sales or purchase document.
 */
export function applyPaymentDelete(params: {
  documentTotal: number;
  payments: InvoicePayment[];
  paymentId: string;
}): PaymentDeleteResult {
  const { documentTotal, payments, paymentId } = params;
  const removedPayment = payments.find((p) => p.id === paymentId);
  if (!removedPayment) {
    return { ok: false, error: 'سابقه پرداخت مورد نظر یافت نشد.' };
  }

  const nextPayments = payments.filter((p) => p.id !== paymentId);
  const state = calculatePaymentState(documentTotal, nextPayments);

  return {
    ok: true,
    payments: nextPayments,
    paidAmount: state.paidAmount,
    remainingAmount: state.remainingAmount,
    paymentStatus: state.paymentStatus,
    removedPayment,
  };
}
