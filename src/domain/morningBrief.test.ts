import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMorningBriefPayload, normalizeMorningBriefResponse } from './morningBrief';
import type { B2BPreOrder, Product, SalesInvoice, WarehouseStock } from './types';

test('buildMorningBriefPayload aggregates pending B2B orders, low stock, and overdue payments', () => {
  const b2bPreOrders = [
    {
      id: 'b2b-1',
      orderCode: 'B2B-101',
      partnerId: 'p1',
      partnerName: 'فروشگاه رنگین‌کمان',
      status: 'pending_approval',
      submittedDateJalali: '۱۴۰۴/۰۸/۲۰',
      totalAmount: 12500000,
      items: [{ productId: 'prod-1', qty: 10 }],
    },
    {
      id: 'b2b-2',
      orderCode: 'B2B-102',
      partnerId: 'p2',
      partnerName: 'کتاب‌سرای باران',
      status: 'approved_invoiced',
      submittedDateJalali: '۱۴۰۴/۰۸/۱۸',
      totalAmount: 8000000,
      items: [],
    },
  ] as unknown as B2BPreOrder[];

  const products = [
    { id: 'prod-1', name: 'تخته تعادل چوبی', sku: 'WT-106', lowStockThreshold: 8 },
    { id: 'prod-2', name: 'برج هانوی', sku: 'WT-109', lowStockThreshold: 5 },
  ] as unknown as Product[];

  const stocks = [
    { productId: 'prod-1', warehouseId: 'wh-1', physicalQty: 6, reservedQty: 2 },
    { productId: 'prod-2', warehouseId: 'wh-1', physicalQty: 25, reservedQty: 0 },
  ] as unknown as WarehouseStock[];

  const invoices = [
    {
      id: 'inv-1',
      invoiceNumber: 'INV-1404-1041',
      partyName: 'فروشگاه دارکوب',
      status: 'issued',
      remainingAmount: 4200000,
      dueDateJalali: '۱۴۰۴/۰۸/۱۵',
    },
    {
      id: 'inv-2',
      invoiceNumber: 'INV-1404-1040',
      partyName: 'سارا رضایی',
      status: 'issued',
      remainingAmount: 0,
      dueDateJalali: '۱۴۰۴/۰۸/۱۰',
    },
  ] as unknown as SalesInvoice[];

  const payload = buildMorningBriefPayload({
    todayJalali: '۱۴۰۴/۰۸/۲۱',
    b2bPreOrders,
    products,
    stocks,
    invoices,
  });

  assert.equal(payload.counts.b2b, 1);
  assert.equal(payload.counts.stock, 1);
  assert.equal(payload.counts.payment, 1);
  assert.equal(payload.counts.total, 3);
  assert.equal(payload.overduePayments[0].daysOverdue, 6);
  assert.equal(payload.urgentStockIssues[0].id, 'prod-1');
});

test('normalizeMorningBriefResponse sanitizes categories, priorities, and routes safely', () => {
  const normalized = normalizeMorningBriefResponse({
    headline: 'اولویت‌های صبحگاهی امروز',
    executiveSummary: 'سه اقدام فوری در بخش فروش عمده، انبار و وصول مطالبات در انتظار تصمیم شماست.',
    items: [
      {
        sourceId: 'b2b-1',
        category: 'b2b',
        priority: 'critical',
        title: 'تأیید سفارش عمده',
        reason: 'آماده تبدیل به فاکتور',
        metricBadge: '۱۲٬۵۰۰٬۰۰۰ تومان',
        actionLabel: 'تأیید سفارش',
        route: '/sales/b2b-portal',
      },
      {
        sourceId: 'bad-1',
        category: 'unknown',
        priority: 'super',
        title: 'آیتم نامعتبر',
        reason: 'توضیح',
        metricBadge: '۱',
        actionLabel: 'بررسی',
        route: 'javascript:alert(1)',
      },
    ],
  });

  assert.ok(normalized);
  assert.equal(normalized.items.length, 2);
  assert.equal(normalized.items[0].priority, 'critical');
  assert.equal(normalized.items[1].category, 'payment');
  assert.equal(normalized.items[1].priority, 'medium');
  assert.equal(normalized.items[1].route, '/');
});
