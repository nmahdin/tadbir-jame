import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEvenSettlementPlan, reconcileSettlementStages } from './settlement';

test('buildEvenSettlementPlan splits odd amounts into exact sum without rounding drift', () => {
  const plan = buildEvenSettlementPlan({
    totalAmount: 14_850_000,
    stagesCount: 3,
    startDateJalali: '۱۴۰۴/۰۸/۱۸',
    intervalDays: 15,
  });

  assert.equal(plan.length, 3);
  const sum = plan.reduce((acc, s) => acc + s.plannedAmount, 0);
  assert.equal(sum, 14_850_000);
  assert.equal(plan[0].dueDateJalali, '۱۴۰۴/۰۸/۱۸');
  assert.equal(plan[1].dueDateJalali, '۱۴۰۴/۰۹/۰۳');
  assert.equal(plan[2].dueDateJalali, '۱۴۰۴/۰۹/۱۸');

  const oddPlan = buildEvenSettlementPlan({
    totalAmount: 10_000_003,
    stagesCount: 3,
    startDateJalali: '۱۴۰۴/۰۸/۰۱',
  });
  assert.equal(
    oddPlan.reduce((acc, s) => acc + s.plannedAmount, 0),
    10_000_003
  );
});

test('reconcileSettlementStages distributes FIFO payments and detects partial, paid, and overdue stages', () => {
  const stages = [
    { id: 's1', title: 'پیش‌پرداخت', dueDateJalali: '۱۴۰۴/۰۸/۱۰', plannedAmount: 5_000_000 },
    { id: 's2', title: 'قسط دوم', dueDateJalali: '۱۴۰۴/۰۸/۱۸', plannedAmount: 5_000_000 },
    { id: 's3', title: 'تسویه نهایی', dueDateJalali: '۱۴۰۴/۰۹/۰۵', plannedAmount: 4_850_000 },
  ];

  // After 5M paid -> stage 1 paid, stage 2 overdue (today = 1404/08/21), stage 3 pending
  const r1 = reconcileSettlementStages({
    stages,
    totalDocumentAmount: 14_850_000,
    totalPaidAmount: 5_000_000,
    todayJalali: '۱۴۰۴/۰۸/۲۱',
  });
  assert.equal(r1.stages[0].status, 'paid');
  assert.equal(r1.stages[1].status, 'overdue');
  assert.equal(r1.stages[2].status, 'pending');
  assert.equal(r1.completedStagesCount, 1);
  assert.equal(r1.nextDueStage?.id, 's2');
  assert.equal(r1.totalRemaining, 9_850_000);

  // After 7.5M paid -> stage 1 paid, stage 2 partial (2.5M paid, 2.5M remaining)
  const r2 = reconcileSettlementStages({
    stages,
    totalDocumentAmount: 14_850_000,
    totalPaidAmount: 7_500_000,
    todayJalali: '۱۴۰۴/۰۸/۲۱',
  });
  assert.equal(r2.stages[1].status, 'partial');
  assert.equal(r2.stages[1].paidAmount, 2_500_000);
  assert.equal(r2.stages[1].remainingAmount, 2_500_000);
  assert.equal(r2.paymentStatus, 'partial');

  // After full 14.85M paid -> all 3 paid
  const r3 = reconcileSettlementStages({
    stages,
    totalDocumentAmount: 14_850_000,
    totalPaidAmount: 14_850_000,
    todayJalali: '۱۴۰۴/۰۸/۲۱',
  });
  assert.equal(r3.completedStagesCount, 3);
  assert.equal(r3.paymentStatus, 'paid');
  assert.equal(r3.nextDueStage, null);
});
