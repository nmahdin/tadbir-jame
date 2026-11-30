import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Layers,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { Button } from './Button';
import { CurrencyInput, Field, Input } from './Input';
import { JalaliDatePicker } from './JalaliDatePicker';
import { Modal } from './Modal';
import { StatusText } from './StateViews';
import {
  buildEvenSettlementPlan,
  reconcileSettlementStages,
  type ReconciledSettlementStage,
} from '../../domain/settlement';
import { addJalaliDays, CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import type { PaymentStage } from '../../domain/types';

interface SettlementPlanCardProps {
  kind: 'sales' | 'purchase';
  totalAmount: number;
  paidAmount: number;
  issueDateJalali: string;
  stages?: PaymentStage[];
  canRecordPayment: boolean;
  onSavePlan: (stages: PaymentStage[]) => void;
  onPayStage: (stage: ReconciledSettlementStage) => void;
}

export function SettlementPlanCard({
  kind,
  totalAmount,
  paidAmount,
  issueDateJalali,
  stages,
  canRecordPayment,
  onSavePlan,
  onPayStage,
}: SettlementPlanCardProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [draftStages, setDraftStages] = useState<PaymentStage[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const summary = useMemo(
    () =>
      reconcileSettlementStages({
        stages: stages ?? [],
        totalDocumentAmount: totalAmount,
        totalPaidAmount: paidAmount,
        todayJalali: CURRENT_JALALI_TODAY,
      }),
    [totalAmount, paidAmount, stages]
  );

  const hasPlan = summary.totalStagesCount > 0;

  const openEditorWith = (initial: PaymentStage[]) => {
    setDraftStages(initial.map((s) => ({ ...s })));
    setFormError(null);
    setEditorOpen(true);
  };

  const handleOpenEditor = () => {
    if (stages && stages.length > 0) {
      openEditorWith(stages);
    } else {
      openEditorWith(
        buildEvenSettlementPlan({
          totalAmount,
          stagesCount: 3,
          startDateJalali: issueDateJalali || CURRENT_JALALI_TODAY,
          intervalDays: 15,
        })
      );
    }
  };

  const applyPreset = (count: number, intervalDays = 15) => {
    setDraftStages(
      buildEvenSettlementPlan({
        totalAmount,
        stagesCount: count,
        startDateJalali: issueDateJalali || CURRENT_JALALI_TODAY,
        intervalDays,
      })
    );
    setFormError(null);
  };

  const plannedSum = useMemo(
    () => draftStages.reduce((sum, s) => sum + (Number(s.plannedAmount) || 0), 0),
    [draftStages]
  );
  const diffFromTotal = totalAmount - plannedSum;

  const handleAutoBalanceLast = () => {
    if (draftStages.length === 0) return;
    const sumWithoutLast = draftStages
      .slice(0, -1)
      .reduce((sum, s) => sum + (Number(s.plannedAmount) || 0), 0);
    const remainder = Math.max(0, totalAmount - sumWithoutLast);
    setDraftStages((prev) =>
      prev.map((s, idx) => (idx === prev.length - 1 ? { ...s, plannedAmount: remainder } : s))
    );
    setFormError(null);
  };

  const handleAddStage = () => {
    const lastDate =
      draftStages[draftStages.length - 1]?.dueDateJalali || issueDateJalali || CURRENT_JALALI_TODAY;
    const nextIdx = draftStages.length + 1;
    setDraftStages((prev) => [
      ...prev,
      {
        id: `stg-${Date.now()}-${nextIdx}`,
        title: `مرحله ${formatPersianNumber(nextIdx)}: قسط جدید`,
        dueDateJalali: addJalaliDays(lastDate, 15),
        plannedAmount: Math.max(0, diffFromTotal),
      },
    ]);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftStages.length === 0) {
      setFormError('حداقل یک مرحله تسویه باید تعریف شود.');
      return;
    }
    if (draftStages.some((s) => !s.title.trim())) {
      setFormError('عنوان تمام مراحل را وارد کنید.');
      return;
    }
    if (draftStages.some((s) => s.plannedAmount <= 0)) {
      setFormError('مبلغ هر مرحله باید بزرگ‌تر از صفر باشد.');
      return;
    }
    if (Math.abs(diffFromTotal) > 0) {
      setFormError(
        `جمع مبلغ مراحل با مبلغ کل سند (${formatToman(totalAmount)}) برابر نیست. از دکمه «تراز خودکار مرحله آخر» استفاده کنید.`
      );
      return;
    }
    onSavePlan(draftStages);
    setEditorOpen(false);
  };

  const actionVerb = kind === 'sales' ? 'دریافت این مرحله' : 'پرداخت این مرحله';

  return (
    <section className="woodsy-card overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--tadbir-border)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--tadbir-primary)]" />
            <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
              برنامه تسویه چندمرحله‌ای
            </h2>
          </div>
          <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
            {hasPlan
              ? `${formatPersianNumber(summary.completedStagesCount)} از ${formatPersianNumber(summary.totalStagesCount)} مرحله تسویه شده · تطبیق خودکار با پرداخت‌های ثبت‌شده`
              : 'هنوز جدول اقساط یا مراحل تسویه برای این سند تعریف نشده است.'}
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          icon={<Settings2 className="w-3.5 h-3.5" />}
          onClick={handleOpenEditor}
        >
          {hasPlan ? 'ویرایش مراحل تسویه' : 'تعریف تسویه چندمرحله‌ای'}
        </Button>
      </div>

      {!hasPlan ? (
        <div className="p-5 bg-[var(--tadbir-surface-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">
              تسویه این سند را به چند مرحله با سررسید مشخص تقسیم کنید
            </p>
            <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">
              پرداخت‌های ثبت‌شده به صورت خودکار و به ترتیب سررسید (FIFO) روی مراحل اعمال می‌شوند.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="subtle"
              size="sm"
              onClick={() =>
                openEditorWith(
                  buildEvenSettlementPlan({
                    totalAmount,
                    stagesCount: 2,
                    startDateJalali: issueDateJalali || CURRENT_JALALI_TODAY,
                    intervalDays: 15,
                  })
                )
              }
            >
              تقسیم ۲ مرحله‌ای
            </Button>
            <Button
              variant="subtle"
              size="sm"
              onClick={() =>
                openEditorWith(
                  buildEvenSettlementPlan({
                    totalAmount,
                    stagesCount: 3,
                    startDateJalali: issueDateJalali || CURRENT_JALALI_TODAY,
                    intervalDays: 15,
                  })
                )
              }
            >
              تقسیم ۳ مرحله‌ای
            </Button>
          </div>
        </div>
      ) : (
        <div className="p-5 space-y-4">
          {/* Overall Stage Progress */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
            <div className="flex items-center gap-3 text-[var(--tadbir-text-secondary)] tabular-nums">
              <span>
                جمع کل: <strong className="text-[var(--tadbir-text-primary)]">{formatToman(totalAmount)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                تسویه‌شده:{' '}
                <strong className="text-[var(--tadbir-success-fg)]">{formatToman(summary.totalPaid)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                مانده:{' '}
                <strong className={summary.totalRemaining > 0 ? 'text-[#C23B4B]' : 'text-[var(--tadbir-success-fg)]'}>
                  {formatToman(summary.totalRemaining)}
                </strong>
              </span>
            </div>
            <span className="font-semibold text-[var(--tadbir-primary)] tabular-nums">
              {formatPersianNumber(summary.progressPercent)}٪ تکمیل‌شده
            </span>
          </div>

          <div className="w-full h-2 bg-[var(--tadbir-surface-subtle)] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                summary.progressPercent >= 100 ? 'bg-[var(--tadbir-success-fg)]' : 'bg-[var(--tadbir-primary)]'
              }`}
              style={{ width: `${summary.progressPercent}%` }}
            />
          </div>

          {/* Stages Timeline */}
          <div className="space-y-3 pt-1">
            {summary.stages.map((stg, idx) => {
              const isDone = stg.status === 'paid';
              const isOverdue = stg.status === 'overdue';
              const isPartial = stg.status === 'partial';
              return (
                <div
                  key={stg.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    isDone
                      ? 'bg-[#F8FCF9] border-[#D6EBE0]'
                      : isOverdue
                        ? 'bg-[#FFF9FA] border-[#F0D4D8]'
                        : 'bg-[var(--tadbir-surface-subtle)] border-[var(--tadbir-border)]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-semibold shrink-0 mt-0.5 tabular-nums ${
                          isDone
                            ? 'bg-[var(--tadbir-success-fg)] text-white'
                            : isOverdue
                              ? 'bg-[#C23B4B] text-white'
                              : isPartial
                                ? 'bg-[#A86B14] text-white'
                                : 'bg-[var(--tadbir-surface-selected)] text-[var(--tadbir-primary)]'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          formatPersianNumber(idx + 1)
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">{stg.title}</p>
                          <StatusText
                            tone={
                              isDone
                                ? 'success'
                                : isOverdue
                                  ? 'danger'
                                  : isPartial
                                    ? 'warning'
                                    : 'neutral'
                            }
                            label={
                              isDone
                                ? 'پرداخت‌شده'
                                : isOverdue
                                  ? 'سررسید گذشته'
                                  : isPartial
                                    ? 'پرداخت جزئی'
                                    : 'در انتظار سررسید'
                            }
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="w-3.5 h-3.5" />
                            سررسید: {stg.dueDateJalali}
                          </span>
                          <span>مبلغ برنامه: {formatToman(stg.plannedAmount)}</span>
                          {stg.paidAmount > 0 && !isDone && (
                            <span className="text-[var(--tadbir-success-fg)]">
                              تخصیص‌یافته: {formatToman(stg.paidAmount)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-left tabular-nums">
                        <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                          {isDone ? 'تسویه‌شده' : 'مانده این مرحله'}
                        </p>
                        <p
                          className={`text-[14px] font-semibold ${
                            isDone ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-text-primary)]'
                          }`}
                        >
                          {isDone
                            ? formatToman(stg.plannedAmount)
                            : formatToman(stg.remainingAmount)}
                        </p>
                      </div>

                      {canRecordPayment && stg.remainingAmount > 0 && (
                        <Button
                          variant={isOverdue ? 'primary' : 'subtle'}
                          size="sm"
                          icon={<CreditCard className="w-3.5 h-3.5" />}
                          onClick={() => onPayStage(stg)}
                        >
                          {actionVerb}
                        </Button>
                      )}
                    </div>
                  </div>

                  {!isDone && stg.paidAmount > 0 && (
                    <div className="mt-3 pt-2 border-t border-[var(--tadbir-border)]/70">
                      <div className="w-full h-1.5 bg-[var(--tadbir-surface-selected)] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#A86B14] rounded-full"
                          style={{ width: `${stg.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Settlement Plan Editor Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title="تنظیم برنامه تسویه چندمرحله‌ای"
        subtitle={`مبلغ کل سند: ${formatToman(totalAmount)} · جمع مراحل باید دقیقاً برابر مبلغ کل باشد.`}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditorOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" type="submit" form="settlement-plan-form">
              ذخیره برنامه تسویه
            </Button>
          </>
        }
      >
        <form id="settlement-plan-form" onSubmit={handleSave} className="space-y-4">
          {/* Presets Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border)] rounded-xl p-3">
            <span className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">تقسیم سریع خودکار:</span>
            <div className="flex flex-wrap items-center gap-2">
              {[2, 3, 4].map((cnt) => (
                <Button
                  key={cnt}
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => applyPreset(cnt, 15)}
                >
                  {formatPersianNumber(cnt)} مرحله (۱۵ روزه)
                </Button>
              ))}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => applyPreset(3, 30)}
              >
                ۳ مرحله (ماهانه)
              </Button>
            </div>
          </div>

          {/* Editable Stage Rows */}
          <div className="space-y-3 max-h-[46vh] overflow-y-auto pl-1">
            {draftStages.map((stg, idx) => (
              <div
                key={stg.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3.5 rounded-xl border border-[var(--tadbir-border)] bg-[var(--tadbir-glass-surface)] items-end"
              >
                <div className="md:col-span-5">
                  <Field
                    label={`عنوان مرحله ${formatPersianNumber(idx + 1)}`}
                    htmlFor={`stg-title-${idx}`}
                    required
                  >
                    <Input
                      id={`stg-title-${idx}`}
                      value={stg.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftStages((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, title: val } : item))
                        );
                        setFormError(null);
                      }}
                    />
                  </Field>
                </div>

                <div className="md:col-span-3">
                  <Field label="تاریخ سررسید" htmlFor={`stg-date-${idx}`} required>
                    <JalaliDatePicker
                      id={`stg-date-${idx}`}
                      value={stg.dueDateJalali}
                      onChange={(val) => {
                        setDraftStages((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, dueDateJalali: val } : item
                          )
                        );
                      }}
                    />
                  </Field>
                </div>

                <div className="md:col-span-3">
                  <Field label="مبلغ مرحله (تومان)" htmlFor={`stg-amt-${idx}`} required>
                    <CurrencyInput
                      id={`stg-amt-${idx}`}
                      value={stg.plannedAmount}
                      onChange={(val) => {
                        setDraftStages((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, plannedAmount: val } : item
                          )
                        );
                        setFormError(null);
                      }}
                    />
                  </Field>
                </div>

                <div className="md:col-span-1 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={draftStages.length <= 1}
                    onClick={() =>
                      setDraftStages((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="حذف مرحله"
                    className="text-[#C23B4B] hover:bg-[#FCEEEF]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--tadbir-border)]">
            <Button
              type="button"
              variant="subtle"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={handleAddStage}
            >
              افزودن مرحله جدید
            </Button>

            <div className="flex flex-wrap items-center gap-3 text-[12.5px] tabular-nums">
              <span className="text-[var(--tadbir-text-secondary)]">
                جمع مراحل:{' '}
                <strong className={diffFromTotal === 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[#C23B4B]'}>
                  {formatToman(plannedSum)}
                </strong>
              </span>
              {diffFromTotal !== 0 && (
                <>
                  <span className="text-[#C23B4B]">
                    اختلاف: {formatToman(Math.abs(diffFromTotal))}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleAutoBalanceLast}
                  >
                    تراز خودکار مرحله آخر
                  </Button>
                </>
              )}
            </div>
          </div>

          {formError && (
            <div className="rounded-xl bg-[#FCEEEF] border border-[#F0D4D8] px-3.5 py-2.5 text-[12.5px] text-[#C23B4B]">
              {formError}
            </div>
          )}
        </form>
      </Modal>
    </section>
  );
}
