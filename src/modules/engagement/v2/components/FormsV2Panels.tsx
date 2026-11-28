/* ==================== Forms 2.0 Specialist Panels ==================== */
/* Templates Gallery (12 templates), Multi-Round Review & Idempotent CRM Conversion,
   Real Question-Level Analytics, Cross-Module Links & Schema v7 Migration/Recovery */

import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FilePlus2,
  GitMerge,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { useEngagement } from '../../EngagementContext';
import { useEngagementV2 } from '../useEngagementV2';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import type { FormDefinition } from '../../types';

export const FormsTemplatesPanel: React.FC<{ onInstantiated?: (formId: string) => void }> = ({
  onInstantiated,
}) => {
  const navigate = useNavigate();
  const v2 = useEngagementV2();
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [customTitle, setCustomTitle] = useState('');

  const categories = useMemo(
    () => Array.from(new Set(v2.wsFormTemplates.map((t) => t.category))),
    [v2.wsFormTemplates]
  );

  const filtered = useMemo(
    () =>
      categoryFilter === 'all'
        ? v2.wsFormTemplates
        : v2.wsFormTemplates.filter((t) => t.category === categoryFilter),
    [v2.wsFormTemplates, categoryFilter]
  );

  return (
    <div className="space-y-4">
      <OceanPanel
        title="کتابخانه الگوهای آماده فرم‌ساز ۲.۰"
        subtitle="۱۲ الگوی استاندارد چندصفحه‌ای، تیمی، محاسباتی (تومان) و ارزیابی داوری — با ساخت یک‌کلیکی و شناسه یکتا."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OceanInput
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="عنوان دلخواه فرم جدید (اختیاری)..."
              className="w-56"
            />
            <OceanSelect
              value={categoryFilter}
              onValueChange={setCategoryFilter}
              options={[
                { value: 'all', label: 'همه دسته‌بندی‌ها' },
                ...categories.map((c) => ({ value: c, label: c })),
              ]}
              className="w-48"
            />
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-2xl p-4 border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-elevated)] flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-[14px] font-bold text-[var(--ocean-ink)]">{tpl.name}</h4>
                  <OceanStatusBadge tone="info" label={tpl.category} />
                </div>
                <p className="text-[12.5px] text-[var(--ocean-ink-secondary)] leading-6">{tpl.description}</p>
                <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                  <span>کد الگو: {tpl.code}</span>
                  <span>•</span>
                  <span>{toPersianDigits(tpl.pages.length)} صفحه</span>
                  <span>•</span>
                  <span>{toPersianDigits(tpl.fields.length)} فیلد</span>
                  {tpl.calculations && tpl.calculations.length > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-sky-600 dark:text-sky-400 font-medium">دارای فرمول محاسباتی</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
                <OceanButton
                  size="sm"
                  variant="primary"
                  icon={<FilePlus2 className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const res = v2.createFormFromTemplate(tpl.id, customTitle || undefined);
                    if (res.ok && res.id) {
                      setCustomTitle('');
                      onInstantiated?.(res.id);
                    }
                  }}
                >
                  ساخت فرم از الگو
                </OceanButton>
                <OceanButton
                  size="sm"
                  variant="ghost"
                  icon={<ExternalLink className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const res = v2.createFormFromTemplate(tpl.id, customTitle || undefined);
                    if (res.ok && res.id) {
                      setCustomTitle('');
                      navigate(`/forms/${res.id}/studio`);
                    }
                  }}
                >
                  ساخت و ورود به استودیو
                </OceanButton>
              </div>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};

export const FormsAnalyticsAndGovernancePanel: React.FC<{ activeForm: FormDefinition | null }> = ({
  activeForm,
}) => {
  const { wsSubmissions, wsForms } = useEngagement();
  const v2 = useEngagementV2();
  const [selectedFormId, setSelectedFormId] = useState<string>(activeForm?.id ?? wsForms[0]?.id ?? '');
  const [reviewComment, setReviewComment] = useState('');

  const targetForm = useMemo(
    () => wsForms.find((f) => f.id === selectedFormId) ?? activeForm ?? wsForms[0] ?? null,
    [wsForms, selectedFormId, activeForm]
  );

  const analytics = useMemo(
    () =>
      targetForm
        ? v2.computeFormAnalytics({ form: targetForm, submissions: wsSubmissions })
        : null,
    [targetForm, wsSubmissions, v2]
  );

  const formSubmissions = useMemo(
    () => (targetForm ? wsSubmissions.filter((s) => s.formId === targetForm.id) : []),
    [targetForm, wsSubmissions]
  );

  const handleDownloadRecovery = () => {
    const json = v2.exportRecoverySnapshotJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tadbir-engagement-v7-recovery-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <OceanPanel
        title="تحلیل واقعی پاسخ‌های فرم (بدون داده ساختگی)"
        subtitle="آمار تفکیکی وضعیت پاسخ‌ها، نسخه‌ها و توزیع پاسخ سؤالات بر اساس رکوردهای واقعی ذخیره شده در مخزن."
        actions={
          <OceanSelect
            value={targetForm?.id ?? ''}
            onValueChange={setSelectedFormId}
            options={wsForms.map((f) => ({ value: f.id, label: f.title }))}
            className="w-72"
          />
        }
      >
        {analytics && targetForm ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'کل رکوردها', val: analytics.totalSubmissions, tone: 'neutral' as const },
                { label: 'ارسال نهایی', val: analytics.submittedCount, tone: 'info' as const },
                { label: 'پیش‌نویس', val: analytics.draftCount, tone: 'warning' as const },
                { label: 'تأییدشده', val: analytics.approvedCount, tone: 'success' as const },
                { label: 'ردشده', val: analytics.rejectedCount, tone: 'danger' as const },
                { label: 'در انتظار بازبینی', val: analytics.pendingReviewCount, tone: 'amber' as const },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-xl p-3 border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-elevated)]"
                >
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">{kpi.label}</p>
                  <p className="text-[20px] font-bold tabular-nums text-[var(--ocean-ink)] mt-1">
                    {toPersianDigits(kpi.val)}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">توزیع سؤالات نسخه فعال</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {analytics.questionStats.map((q) => (
                  <div
                    key={q.fieldId}
                    className="rounded-xl p-3.5 border border-[var(--ocean-border-subtle)] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[var(--ocean-ink)]">{q.label}</span>
                      <OceanStatusBadge tone="neutral" label={`${toPersianDigits(q.answeredCount)} پاسخ`} />
                    </div>
                    {q.numericAverage !== null && (
                      <p className="text-[12px] text-[var(--ocean-ink-secondary)] tabular-nums">
                        میانگین: <strong>{toPersianDigits(q.numericAverage)}</strong> • کمینه: {toPersianDigits(q.numericMin ?? 0)} • بیشینه: {toPersianDigits(q.numericMax ?? 0)}
                      </p>
                    )}
                    {q.optionCounts.length > 0 && (
                      <div className="space-y-1.5">
                        {q.optionCounts.map((oc) => (
                          <div key={oc.option} className="space-y-0.5">
                            <div className="flex justify-between text-[11.5px] tabular-nums">
                              <span className="text-[var(--ocean-ink-secondary)]">{oc.option}</span>
                              <span className="font-semibold text-[var(--ocean-ink)]">
                                {toPersianDigits(oc.count)} ({toPersianDigits(oc.percent)}٪)
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[var(--ocean-border-subtle)] overflow-hidden">
                              <div className="h-full bg-[var(--ocean-primary)]" style={{ width: `${oc.percent}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-[var(--ocean-ink-muted)]">فرمی برای تحلیل انتخاب نشده است.</p>
        )}
      </OceanPanel>

      {/* Multi-Round Review & Idempotent CRM Lead Conversion */}
      <OceanPanel
        title="بازبینی چندمرحله‌ای پاسخ‌ها و تبدیل یکتا به سرنخ CRM"
        subtitle="ثبت تصمیم‌های بازبینی (تأیید، درخواست اصلاح، رد) همراه با تاریخچه مراحل و تبدیل بدون تکرار به CRM."
      >
        <div className="mb-3">
          <OceanField label="یادداشت بازبین (برای اعمال روی تصمیم بعدی)">
            <OceanInput
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="توضیح یا دلیل درخواست اصلاح / تأیید..."
            />
          </OceanField>
        </div>
        {formSubmissions.length === 0 ? (
          <p className="text-[13px] text-[var(--ocean-ink-muted)] py-4">هنوز پاسخی برای این فرم ثبت نشده است.</p>
        ) : (
          <div className="space-y-2.5">
            {formSubmissions.map((sub) => {
              const ext = v2.wsFormSubmissionExtensions.find((e) => e.submissionId === sub.id);
              const reviews = v2.wsFormReviews.filter((r) => r.submissionId === sub.id);
              return (
                <div
                  key={sub.id}
                  className="rounded-xl p-3.5 border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-elevated)] space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12px] font-bold text-[var(--ocean-ink)]">
                        {ext?.submissionNumber ?? sub.id}
                      </span>
                      <OceanStatusBadge
                        tone={
                          sub.reviewStatus === 'approved'
                            ? 'success'
                            : sub.reviewStatus === 'rejected'
                              ? 'danger'
                              : ext?.workflowState === 'changes_requested'
                                ? 'warning'
                                : 'info'
                        }
                        label={
                          ext?.workflowState === 'changes_requested'
                            ? 'نیازمند اصلاح'
                            : sub.reviewStatus === 'approved'
                              ? 'تأییدشده'
                              : sub.reviewStatus === 'rejected'
                                ? 'ردشده'
                                : 'در انتظار بازبینی'
                        }
                      />
                      {ext?.crmLeadId && (
                        <OceanStatusBadge tone="emerald" label={`سرنخ CRM: ${ext.crmLeadId}`} />
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        onClick={() => v2.recordFormReviewDecision(sub.id, 'approve', reviewComment)}
                      >
                        تأیید مرحله
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="ghost"
                        onClick={() => v2.recordFormReviewDecision(sub.id, 'request_changes', reviewComment || 'لطفاً جزئیات را تکمیل کنید.')}
                      >
                        درخواست اصلاح
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="ghost"
                        onClick={() => v2.recordFormReviewDecision(sub.id, 'reject', reviewComment)}
                      >
                        رد
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="primary"
                        icon={<UserPlus className="w-3.5 h-3.5" />}
                        onClick={() => v2.convertSubmissionToCrmLead(sub.id)}
                      >
                        تبدیل به سرنخ CRM
                      </OceanButton>
                    </div>
                  </div>
                  {reviews.length > 0 && (
                    <div className="text-[11.5px] text-[var(--ocean-ink-muted)] space-y-1 border-t border-[var(--ocean-border-subtle)] pt-2">
                      {reviews.map((rv) => (
                        <p key={rv.id}>
                          دور {toPersianDigits(rv.reviewRound)} — {rv.reviewerName} ({rv.decision}): {rv.comment} [{rv.decidedAt}]
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </OceanPanel>

      {/* Schema v7 Migration Diagnostics & Recovery Export */}
      <OceanPanel
        title="وضعیت مخزن یکپارچه (Schema v7) و پشتیبان‌گیری بازیابی"
        subtitle="مهاجرت غیرمخرب و یکتا با حفظ ۱۰۰٪ شناسه‌ها و رکوردهای قبلی؛ امکان خروجی کامل JSON پیش از هر تغییر."
        actions={
          <div className="flex items-center gap-2">
            <OceanButton size="sm" variant="secondary" icon={<Download className="w-3.5 h-3.5" />} onClick={handleDownloadRecovery}>
              دانلود نسخه پشتیبان بازیابی (JSON)
            </OceanButton>
            <OceanButton size="sm" variant="ghost" icon={<RefreshCw className="w-3.5 h-3.5" />} onClick={v2.reRunIdempotentMigration}>
              بررسی مجدد مهاجرت یکتا
            </OceanButton>
          </div>
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12.5px]">
          <div className="rounded-xl p-3 border border-[var(--ocean-border-subtle)]">
            <p className="text-[var(--ocean-ink-muted)]">نسخه مخزن فعال</p>
            <p className="font-bold text-[15px] tabular-nums mt-0.5 text-[var(--ocean-ink)]">
              Schema v{toPersianDigits(v2.migrationReport?.toSchemaVersion ?? 7)}
            </p>
          </div>
          <div className="rounded-xl p-3 border border-[var(--ocean-border-subtle)]">
            <p className="text-[var(--ocean-ink-muted)]">تعداد اجرای مهاجرت</p>
            <p className="font-bold text-[15px] tabular-nums mt-0.5 text-[var(--ocean-ink)]">
              {toPersianDigits(v2.migrationReport?.migrationRunCount ?? 1)} بار (بدون تکرار)
            </p>
          </div>
          <div className="rounded-xl p-3 border border-[var(--ocean-border-subtle)]">
            <p className="text-[var(--ocean-ink-muted)]">پیوندهای بین‌ماژولی</p>
            <p className="font-bold text-[15px] tabular-nums mt-0.5 text-[var(--ocean-ink)]">
              {toPersianDigits(v2.wsDomainLinks.length)} پیوند معتبر
            </p>
          </div>
          <div className="rounded-xl p-3 border border-[var(--ocean-border-subtle)]">
            <p className="text-[var(--ocean-ink-muted)]">رویدادهای ممیزی ثبت‌شده</p>
            <p className="font-bold text-[15px] tabular-nums mt-0.5 text-[var(--ocean-ink)]">
              {toPersianDigits(v2.wsAuditEvents.length)} رویداد
            </p>
          </div>
        </div>
      </OceanPanel>
    </div>
  );
};
