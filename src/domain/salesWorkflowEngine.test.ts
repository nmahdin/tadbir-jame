import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePipelineMetrics,
  computeTaskWorkloadByAssignee,
  evaluateProformaValidity,
  getShipmentStepIndex,
  getTaskSubtaskProgress,
  isTaskOverdue,
  validateAndComputeSalesReturn,
} from './salesWorkflowEngine';
import type { B2BPipelineLead, OperationalTask, SalesInvoice, SalesReturn } from './types';

function makeIssuedInvoice(): SalesInvoice {
  return {
    id: 'inv-test-1',
    invoiceNumber: 'INV-1404-9001',
    salesChannel: 'wholesale',
    status: 'issued',
    paymentStatus: 'partial',
    partyId: 'party-1',
    partyName: 'فروشگاه بازی‌کده سپهر',
    partyPhone: '09121112233',
    priceListName: 'همکار سطح طلایی',
    warehouseId: 'wh-central',
    warehouseName: 'انبار مرکزی تهران',
    issueDateJalali: '۱۴۰۴/۰۸/۱۵',
    dueDateJalali: '۱۴۰۴/۰۸/۳۰',
    items: [
      {
        id: 'line-1',
        productId: 'prod-rainbow',
        sku: 'WT-101',
        productName: 'رنگین‌کمان چوبی',
        imageUrl: '',
        warehouseId: 'wh-central',
        quantity: 10,
        unitPrice: 1_000_000,
        autoResolvedPrice: 1_000_000,
        priceSource: 'wholesale_pricelist',
        priceSourceLabel: 'همکار طلایی',
        priceExplanation: '',
        isPriceOverridden: false,
        discountMode: 'amount',
        discountValue: 0,
      },
      {
        id: 'line-2',
        productId: 'prod-train',
        sku: 'WT-202',
        productName: 'قطار چوبی',
        imageUrl: '',
        warehouseId: 'wh-central',
        quantity: 5,
        unitPrice: 500_000,
        autoResolvedPrice: 500_000,
        priceSource: 'wholesale_pricelist',
        priceSourceLabel: 'همکار طلایی',
        priceExplanation: '',
        isPriceOverridden: false,
        discountMode: 'percent',
        discountValue: 10,
      },
    ],
    invoiceDiscountMode: 'amount',
    invoiceDiscountValue: 0,
    subtotal: 12_500_000,
    itemDiscountsTotal: 250_000,
    invoiceDiscountAmount: 0,
    netTotal: 12_250_000,
    paidAmount: 5_000_000,
    remainingAmount: 7_250_000,
    payments: [
      {
        id: 'pay-1',
        dateJalali: '۱۴۰۴/۰۸/۱۶',
        amount: 5_000_000,
        method: 'bank_transfer',
        methodLabel: 'انتقال بانکی',
        accountName: 'ملت',
        referenceNumber: 'TR-1',
      },
    ],
    notes: '',
    stockDeducted: true,
    createdBy: 'سعید محمدی',
    priceSnapshotLocked: true,
  };
}

test('evaluateProformaValidity detects active, expiring soon, and expired proformas', () => {
  const active = evaluateProformaValidity('۱۴۰۴/۰۸/۲۸', '۱۴۰۴/۰۸/۲۱');
  assert.equal(active.isExpired, false);
  assert.equal(active.daysRemaining, 7);
  assert.equal(active.tone, 'success');

  const soon = evaluateProformaValidity('۱۴۰۴/۰۸/۲۳', '۱۴۰۴/۰۸/۲۱');
  assert.equal(soon.isExpired, false);
  assert.equal(soon.daysRemaining, 2);
  assert.equal(soon.tone, 'warning');

  const expired = evaluateProformaValidity('۱۴۰۴/۰۸/۱۸', '۱۴۰۴/۰۸/۲۱');
  assert.equal(expired.isExpired, true);
  assert.equal(expired.daysRemaining, -3);
  assert.equal(expired.tone, 'danger');
});

test('validateAndComputeSalesReturn splits healthy restock vs damaged quarantine and deducts party balance', () => {
  const inv = makeIssuedInvoice();
  const res = validateAndComputeSalesReturn(inv, [], [
    { invoiceLineId: 'line-1', quantity: 2, condition: 'healthy', reason: 'مازاد سفارش' },
    { invoiceLineId: 'line-2', quantity: 1, condition: 'damaged', reason: 'شکستگی چرخ در حمل' },
  ]);

  assert.equal(res.ok, true);
  assert.equal(res.healthyUnitsCount, 2);
  assert.equal(res.damagedUnitsCount, 1);
  assert.equal(res.healthyRestockDeltas.length, 1);
  assert.equal(res.healthyRestockDeltas[0].quantity, 2);
  assert.equal(res.damagedQuarantineItems.length, 1);
  assert.equal(res.damagedQuarantineItems[0].quantity, 1);

  // line-1: 2 * 1,000,000 = 2,000,000; line-2: 1 * (500,000 * 0.9) = 450,000 => total = 2,450,000
  assert.equal(res.totalCreditToman, 2_450_000);
  assert.equal(res.partyBalanceDeduction, 2_450_000);
  // netTotal 12,250,000 - returned 2,450,000 = 9,800,000; paid 5,000,000 => remaining 4,800,000
  assert.equal(res.updatedRemainingAmount, 4_800_000);
  assert.equal(res.updatedPaymentStatus, 'partial');
});

test('validateAndComputeSalesReturn rejects quantities exceeding original minus previously returned', () => {
  const inv = makeIssuedInvoice();
  const prevReturn: SalesReturn = {
    id: 'ret-prev',
    returnNumber: 'RET-404-01',
    invoiceId: inv.id,
    invoiceNumber: inv.invoiceNumber,
    partyId: inv.partyId,
    partyName: inv.partyName,
    warehouseId: inv.warehouseId,
    warehouseName: inv.warehouseName,
    returnDateJalali: '۱۴۰۴/۰۸/۲۰',
    items: [
      {
        id: 'sri-prev',
        invoiceLineId: 'line-2',
        productId: 'prod-train',
        sku: 'WT-202',
        productName: 'قطار چوبی',
        imageUrl: '',
        warehouseId: 'wh-central',
        quantity: 4,
        unitNetPrice: 450_000,
        lineCreditTotal: 1_800_000,
        condition: 'healthy',
        reason: 'برگشت قبلی',
      },
    ],
    totalCreditToman: 1_800_000,
    healthyUnitsCount: 4,
    damagedUnitsCount: 0,
    createdBy: 'سعید محمدی',
  };

  const invalidRes = validateAndComputeSalesReturn(inv, [prevReturn], [
    { invoiceLineId: 'line-2', quantity: 2, condition: 'healthy', reason: 'بیش از مانده' },
  ]);
  assert.equal(invalidRes.ok, false);
  assert.ok(invalidRes.error?.includes('1'));
});

test('computePipelineMetrics calculates stage counts, near-conversion, and conversion rate accurately', () => {
  const leads: B2BPipelineLead[] = [
    {
      id: 'l1',
      code: 'B2B-01',
      storeName: 'کتابفروشی الف',
      storeType: 'کتاب‌فروشی',
      contactPerson: 'رضا',
      phone: '09120000001',
      city: 'تهران',
      stage: 'initial_contact',
      estimatedMonthlyOrderToman: 15_000_000,
      assignedRepId: 's1',
      assignedRepName: 'سعید',
      nextFollowUpJalali: '۱۴۰۴/۰۸/۲۴',
      createdAtJalali: '۱۴۰۴/۰۸/۱۰',
      lastContactJalali: '۱۴۰۴/۰۸/۲۰',
      notes: [],
    },
    {
      id: 'l2',
      code: 'B2B-02',
      storeName: 'اسباب‌بازی ب',
      storeType: 'فروشگاه اسباب‌بازی',
      contactPerson: 'مریم',
      phone: '09120000002',
      city: 'اصفهان',
      stage: 'sample_sent',
      estimatedMonthlyOrderToman: 30_000_000,
      assignedRepId: 's1',
      assignedRepName: 'سعید',
      nextFollowUpJalali: '۱۴۰۴/۰۸/۲۲',
      createdAtJalali: '۱۴۰۴/۰۸/۰۵',
      lastContactJalali: '۱۴۰۴/۰۸/۱۹',
      notes: [],
    },
    {
      id: 'l3',
      code: 'B2B-03',
      storeName: 'خانه بازی ج',
      storeType: 'مهدکودک / خانه بازی',
      contactPerson: 'سارا',
      phone: '09120000003',
      city: 'شیراز',
      stage: 'first_wholesale_order',
      estimatedMonthlyOrderToman: 45_000_000,
      assignedRepId: 's2',
      assignedRepName: 'مریم',
      nextFollowUpJalali: '۱۴۰۴/۰۹/۰۱',
      createdAtJalali: '۱۴۰۴/۰۷/۲۵',
      lastContactJalali: '۱۴۰۴/۰۸/۲۰',
      notes: [],
    },
  ];

  const metrics = computePipelineMetrics(leads);
  assert.equal(metrics.totalLeads, 3);
  assert.equal(metrics.nearConversionCount, 1);
  assert.equal(metrics.convertedCount, 1);
  assert.equal(metrics.conversionRatePercent, 33);
  assert.equal(metrics.totalEstimatedMonthlyVolume, 90_000_000);
  assert.equal(metrics.nearConversionVolume, 30_000_000);
});

test('computeTaskWorkloadByAssignee & subtask progress compute overdue and completion rates', () => {
  const tasks: OperationalTask[] = [
    {
      id: 't1',
      code: 'TSK-1',
      title: 'پیگیری فاکتور',
      description: '',
      assigneeId: 'u1',
      assigneeName: 'زهرا کریمی',
      dueDateJalali: '۱۴۰۴/۰۸/۱۸', // overdue vs 1404/08/21
      priority: 'high',
      status: 'open',
      linkedDocType: 'sales_invoice',
      linkedDocId: 'inv-1',
      linkedDocLabel: 'INV-1',
      linkedRoute: '/sales/invoices/inv-1',
      createdBy: 'سعید',
      createdAtJalali: '۱۴۰۴/۰۸/۱۵',
      subtasks: [
        { id: 'st1', title: 'تماس تلفنی', done: true },
        { id: 'st2', title: 'ارسال فیش', done: false },
      ],
    },
    {
      id: 't2',
      code: 'TSK-2',
      title: 'بسته‌بندی',
      description: '',
      assigneeId: 'u1',
      assigneeName: 'زهرا کریمی',
      dueDateJalali: '۱۴۰۴/۰۸/۲۰',
      priority: 'medium',
      status: 'done',
      linkedDocType: 'warehouse',
      linkedDocId: 'wh-1',
      linkedDocLabel: 'WH-1',
      linkedRoute: '/inventory',
      createdBy: 'سعید',
      createdAtJalali: '۱۴۰۴/۰۸/۱۵',
    },
  ];

  assert.equal(isTaskOverdue(tasks[0], '۱۴۰۴/۰۸/۲۱'), true);
  assert.equal(isTaskOverdue(tasks[1], '۱۴۰۴/۰۸/۲۱'), false);
  assert.deepEqual(getTaskSubtaskProgress(tasks[0]), { total: 2, done: 1, percent: 50 });

  const workload = computeTaskWorkloadByAssignee(tasks, '۱۴۰۴/۰۸/۲۱');
  assert.equal(workload.length, 1);
  assert.equal(workload[0].overdueCount, 1);
  assert.equal(workload[0].highPriorityOpenCount, 1);
  assert.equal(workload[0].completionRatePercent, 50);
  assert.equal(getShipmentStepIndex('handed_to_carrier'), 2);
});
