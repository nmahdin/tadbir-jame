import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPaymentDelete, applyPaymentEdit } from './paymentReconciliation';
import type { InvoicePayment } from './types';

const samplePayments: InvoicePayment[] = [
  {
    id: 'pay-1',
    dateJalali: '۱۴۰۴/۰۸/۱۸',
    amount: 5_000_000,
    method: 'bank_transfer',
    methodLabel: 'انتقال بانکی',
    accountName: 'حساب بانک سامان',
    referenceNumber: 'SH-100',
  },
  {
    id: 'pay-2',
    dateJalali: '۱۴۰۴/۰۸/۲۰',
    amount: 3_000_000,
    method: 'pos_card',
    methodLabel: 'کارت‌خوان',
    accountName: 'کارت‌خوان شعبه غرب',
    referenceNumber: 'POS-200',
  },
];

test('applyPaymentEdit recalculates totals, delta, and transitions status to paid', () => {
  const res = applyPaymentEdit({
    documentTotal: 10_000_000,
    payments: samplePayments,
    paymentId: 'pay-2',
    patch: {
      amount: 5_000_000,
      dateJalali: '۱۴۰۴/۰۸/۲۱',
      method: 'bank_transfer',
      methodLabel: 'انتقال بانکی',
      accountName: 'حساب بانک سامان',
      referenceNumber: 'SH-201',
      note: 'اصلاح مبلغ تسویه',
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.paidAmount, 10_000_000);
  assert.equal(res.remainingAmount, 0);
  assert.equal(res.paymentStatus, 'paid');
  assert.equal(res.amountDelta, 2_000_000);
});

test('applyPaymentEdit rejects amounts exceeding document total', () => {
  const res = applyPaymentEdit({
    documentTotal: 10_000_000,
    payments: samplePayments,
    paymentId: 'pay-1',
    patch: {
      amount: 8_000_000,
      dateJalali: '۱۴۰۴/۰۸/۱۸',
      method: 'bank_transfer',
      methodLabel: 'انتقال بانکی',
      accountName: 'حساب بانک سامان',
      referenceNumber: 'SH-100',
    },
  });
  assert.equal(res.ok, false);
  assert.ok(res.error);
});

test('applyPaymentDelete removes payment and transitions status cleanly back to unpaid/partial', () => {
  const res1 = applyPaymentDelete({
    documentTotal: 10_000_000,
    payments: samplePayments,
    paymentId: 'pay-2',
  });
  assert.equal(res1.ok, true);
  assert.equal(res1.paidAmount, 5_000_000);
  assert.equal(res1.remainingAmount, 5_000_000);
  assert.equal(res1.paymentStatus, 'partial');

  const res2 = applyPaymentDelete({
    documentTotal: 10_000_000,
    payments: res1.payments!,
    paymentId: 'pay-1',
  });
  assert.equal(res2.ok, true);
  assert.equal(res2.paidAmount, 0);
  assert.equal(res2.remainingAmount, 10_000_000);
  assert.equal(res2.paymentStatus, 'unpaid');
});
