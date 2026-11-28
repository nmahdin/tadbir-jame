import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUtmTrackingUrl,
  calculatePayrollNetPay,
  computeAdvancedSalesReport,
  computeStaffProductivityMetrics,
  computeStaffSalesCommissions,
} from './phase7Engines';
import { INITIAL_CATEGORIES, INITIAL_INVOICES, INITIAL_PRODUCTS } from '../data/mockData';
import { INITIAL_STAFF_USERS } from '../data/extendedMockData';
import { INITIAL_OPERATIONAL_TASKS } from '../data/intelligenceMockData';
import type { SalesInvoice, SalesTargetRule } from './types';

test('calculatePayrollNetPay computes gross minus deductions and never drops below zero', () => {
  const net = calculatePayrollNetPay({
    baseSalary: 28_000_000,
    overtimeAmount: 3_500_000,
    bonusAmount: 2_000_000,
    commissionAmount: 4_500_000,
    insuranceDeduction: 2_100_000,
    advanceDeduction: 3_000_000,
    otherDeductions: 400_000,
  });
  assert.equal(net, 32_500_000);

  const clamped = calculatePayrollNetPay({
    baseSalary: 5_000_000,
    overtimeAmount: 0,
    bonusAmount: 0,
    commissionAmount: 0,
    insuranceDeduction: 3_000_000,
    advanceDeduction: 4_000_000,
    otherDeductions: 0,
  });
  assert.equal(clamped, 0);
});

test('computeStaffSalesCommissions pays commission strictly on settled (paidAmount) invoices, not unpaid issued totals', () => {
  const rules: SalesTargetRule[] = [
    {
      id: 'rule-1',
      staffId: 'usr-1',
      staffName: 'زهرا کریمی',
      channelScope: 'wholesale',
      periodLabel: 'آبان ۱۴۰۴',
      monthlyTargetToman: 20_000_000,
      baseCommissionPercent: 3,
      acceleratorPercent: 5,
      acceleratorThresholdPercent: 100,
      active: true,
    },
  ];

  const mockInvoices: SalesInvoice[] = [
    {
      ...INITIAL_INVOICES[0],
      id: 'inv-t1',
      status: 'issued',
      salesChannel: 'wholesale',
      createdBy: 'زهرا کریمی',
      netTotal: 30_000_000,
      paidAmount: 10_000_000, // Only 10M settled out of 30M issued -> 50% achievement (no accelerator!)
      remainingAmount: 20_000_000,
      paymentStatus: 'partial',
    },
    {
      ...INITIAL_INVOICES[0],
      id: 'inv-t2',
      status: 'issued',
      salesChannel: 'wholesale',
      createdBy: 'زهرا کریمی',
      netTotal: 15_000_000,
      paidAmount: 0, // Unpaid -> 0 commission
      remainingAmount: 15_000_000,
      paymentStatus: 'unpaid',
    },
  ];

  const [res] = computeStaffSalesCommissions(rules, mockInvoices);
  assert.equal(res.issuedRevenueToman, 45_000_000);
  assert.equal(res.settledRevenueToman, 10_000_000);
  assert.equal(res.unsettledRevenueToman, 35_000_000);
  assert.equal(res.achievementPercent, 50);
  assert.equal(res.acceleratorTriggered, false);
  assert.equal(res.appliedRatePercent, 3);
  assert.equal(res.payableCommissionToman, 300_000);
});

test('computeStaffSalesCommissions triggers accelerator rate once settled sales hit target', () => {
  const rules: SalesTargetRule[] = [
    {
      id: 'rule-2',
      staffId: 'usr-2',
      staffName: 'مریم شریفی',
      channelScope: 'retail',
      periodLabel: 'آبان ۱۴۰۴',
      monthlyTargetToman: 10_000_000,
      baseCommissionPercent: 2,
      acceleratorPercent: 4,
      acceleratorThresholdPercent: 100,
      active: true,
    },
  ];

  const mockInvoices: SalesInvoice[] = [
    {
      ...INITIAL_INVOICES[0],
      id: 'inv-t3',
      status: 'issued',
      salesChannel: 'retail',
      createdBy: 'مریم شریفی',
      netTotal: 12_000_000,
      paidAmount: 12_000_000,
      remainingAmount: 0,
      paymentStatus: 'paid',
    },
  ];

  const [res] = computeStaffSalesCommissions(rules, mockInvoices);
  assert.equal(res.achievementPercent, 120);
  assert.equal(res.acceleratorTriggered, true);
  assert.equal(res.appliedRatePercent, 4);
  assert.equal(res.payableCommissionToman, 480_000);
});

test('buildUtmTrackingUrl formats clean woodsytoys.ir campaign links', () => {
  const url = buildUtmTrackingUrl({
    targetSlug: 'products/rainbow-stacker',
    utmSource: 'instagram',
    utmMedium: 'reel',
    utmCampaign: 'yalda_1404',
  });
  assert.equal(
    url,
    'https://woodsytoys.ir/products/rainbow-stacker?utm_source=instagram&utm_medium=reel&utm_campaign=yalda_1404'
  );
});

test('computeAdvancedSalesReport aggregates channel splits, AOV, and categories accurately', () => {
  const report = computeAdvancedSalesReport(
    INITIAL_INVOICES,
    INITIAL_PRODUCTS,
    INITIAL_CATEGORIES,
    { channel: 'all', partyId: 'all' }
  );
  assert.ok(report.invoiceCount > 0);
  assert.equal(report.netSales, report.retailSales + report.wholesaleSales);
  assert.equal(report.averageOrderValue, Math.round(report.netSales / report.invoiceCount));
  assert.ok(report.categoryBreakdown.length > 0);
  assert.ok(report.topProducts.length > 0);

  const wholesaleOnly = computeAdvancedSalesReport(
    INITIAL_INVOICES,
    INITIAL_PRODUCTS,
    INITIAL_CATEGORIES,
    { channel: 'wholesale', partyId: 'all' }
  );
  assert.equal(wholesaleOnly.retailSales, 0);
  assert.equal(wholesaleOnly.netSales, wholesaleOnly.wholesaleSales);
});

test('computeStaffProductivityMetrics returns bounded 0..100 scores for every staff member', () => {
  const metrics = computeStaffProductivityMetrics(
    INITIAL_STAFF_USERS,
    INITIAL_OPERATIONAL_TASKS,
    INITIAL_INVOICES
  );
  assert.equal(metrics.length, INITIAL_STAFF_USERS.length);
  for (const m of metrics) {
    assert.ok(m.productivityScore >= 0 && m.productivityScore <= 100);
    assert.ok(m.taskCompletionRate >= 0 && m.taskCompletionRate <= 100);
  }
});
