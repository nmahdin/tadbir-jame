/**
 * Pure Multi-Stage Settlement & Installment Reconciliation Engine
 * Shared by both Sales Invoices and Purchase Invoices.
 */

import { addJalaliDays, compareJalaliDates, CURRENT_JALALI_TODAY } from './jalali';
import type { PaymentStage, PaymentStatus } from './types';

export interface ReconciledSettlementStage extends PaymentStage {
  paidAmount: number;
  remainingAmount: number;
  status: 'paid' | 'partial' | 'pending' | 'overdue';
  progressPercent: number;
}

export interface SettlementSummary {
  stages: ReconciledSettlementStage[];
  totalPlanned: number;
  totalPaid: number;
  totalRemaining: number;
  completedStagesCount: number;
  totalStagesCount: number;
  progressPercent: number;
  paymentStatus: PaymentStatus;
  nextDueStage: ReconciledSettlementStage | null;
}

const DEFAULT_STAGE_LABELS: Record<number, string[]> = {
  2: ['مرحله ۱: پیش‌پرداخت', 'مرحله ۲: تسویه نهایی'],
  3: ['مرحله ۱: پیش‌پرداخت', 'مرحله ۲: تسویه میانی (تحویل کالا)', 'مرحله ۳: تسویه نهایی'],
  4: ['مرحله ۱: پیش‌پرداخت', 'مرحله ۲: قسط دوم', 'مرحله ۳: قسط سوم', 'مرحله ۴: تسویه نهایی'],
};

/**
 * Splits a total integer Toman amount into `stagesCount` clean stages that sum EXACTLY to `totalAmount`.
 * Rounds intermediate stages cleanly to 10,000 Toman when total >= 100,000 and assigns any remainder to the final stage.
 */
export function buildEvenSettlementPlan(params: {
  totalAmount: number;
  stagesCount: number;
  startDateJalali?: string;
  intervalDays?: number;
  customRatios?: number[];
}): PaymentStage[] {
  const total = Math.max(0, Math.round(params.totalAmount));
  const count = Math.max(1, Math.min(6, Math.floor(params.stagesCount)));
  const startDate = params.startDateJalali || CURRENT_JALALI_TODAY;
  const interval = Math.max(1, Math.floor(params.intervalDays ?? 15));

  const ratios =
    params.customRatios && params.customRatios.length === count
      ? params.customRatios
      : Array.from({ length: count }, () => 1 / count);
  const ratioSum = ratios.reduce((s, r) => s + r, 0) || 1;

  const labels = DEFAULT_STAGE_LABELS[count];
  const roundUnit = total >= 100_000 ? 10_000 : 1;

  const stages: PaymentStage[] = [];
  let allocated = 0;

  for (let i = 0; i < count; i++) {
    const isLast = i === count - 1;
    let planned: number;
    if (isLast) {
      planned = Math.max(0, total - allocated);
    } else {
      const raw = (total * ratios[i]) / ratioSum;
      planned = Math.round(raw / roundUnit) * roundUnit;
      if (allocated + planned > total) {
        planned = Math.max(0, total - allocated);
      }
      allocated += planned;
    }

    stages.push({
      id: `stg-${i + 1}-${Date.now().toString(36).slice(-3)}`,
      title: labels?.[i] ?? `مرحله ${i + 1} تسویه`,
      dueDateJalali: i === 0 ? startDate : addJalaliDays(startDate, i * interval),
      plannedAmount: planned,
      note: i === 0 ? 'قابل پرداخت در زمان تأیید سند' : `سررسید ${i * interval} روز پس از صدور`,
    });
  }

  return stages;
}

/**
 * Reconciles cumulative paid amount across ordered settlement stages (FIFO).
 * Determines per-stage paid/remaining amounts and overdue status relative to `todayJalali`.
 */
export function reconcileSettlementStages(params: {
  stages: PaymentStage[];
  totalDocumentAmount: number;
  totalPaidAmount: number;
  todayJalali?: string;
}): SettlementSummary {
  const today = params.todayJalali || CURRENT_JALALI_TODAY;
  const totalDoc = Math.max(0, Math.round(params.totalDocumentAmount));
  const totalPaid = Math.min(totalDoc, Math.max(0, Math.round(params.totalPaidAmount)));

  let remainingCredit = totalPaid;
  const reconciled: ReconciledSettlementStage[] = params.stages.map((stage) => {
    const planned = Math.max(0, Math.round(stage.plannedAmount));
    const applied = Math.min(planned, remainingCredit);
    remainingCredit = Math.max(0, remainingCredit - applied);
    const stageRemaining = Math.max(0, planned - applied);

    let status: ReconciledSettlementStage['status'];
    if (planned === 0 || stageRemaining === 0) {
      status = 'paid';
    } else if (applied > 0) {
      status = 'partial';
    } else if (compareJalaliDates(stage.dueDateJalali, today) < 0) {
      status = 'overdue';
    } else {
      status = 'pending';
    }

    const progressPercent = planned > 0 ? Math.min(100, Math.round((applied / planned) * 100)) : 100;

    return {
      ...stage,
      plannedAmount: planned,
      paidAmount: applied,
      remainingAmount: stageRemaining,
      status,
      progressPercent,
    };
  });

  const totalPlanned = reconciled.reduce((s, st) => s + st.plannedAmount, 0);
  const completedStagesCount = reconciled.filter((st) => st.status === 'paid').length;
  const totalRemaining = Math.max(0, totalDoc - totalPaid);
  const progressPercent = totalDoc > 0 ? Math.min(100, Math.round((totalPaid / totalDoc) * 100)) : 0;

  let paymentStatus: PaymentStatus = 'unpaid';
  if (totalPaid >= totalDoc && totalDoc > 0) {
    paymentStatus = 'paid';
  } else if (totalPaid > 0) {
    paymentStatus = 'partial';
  }

  const nextDueStage = reconciled.find((st) => st.status !== 'paid') ?? null;

  return {
    stages: reconciled,
    totalPlanned,
    totalPaid,
    totalRemaining,
    completedStagesCount,
    totalStagesCount: reconciled.length,
    progressPercent,
    paymentStatus,
    nextDueStage,
  };
}
