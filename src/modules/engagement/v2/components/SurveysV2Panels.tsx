/* ==================== Surveys 2.0 Specialist Panels ==================== */
/* Survey Templates, Decoupled Invitations Tracker, Small-Group Suppression & Matrix/Ranking Analytics */

import React, { useMemo, useState } from 'react';
import { Lock, MailPlus, ShieldAlert, Sparkles } from 'lucide-react';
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

export const SurveysV2SpecialistPanel: React.FC = () => {
  const { wsSurveys, wsSurveyResponses, wsForms, repo } = useEngagement();
  const v2 = useEngagementV2();

  const [selectedSurveyId, setSelectedSurveyId] = useState(wsSurveys[0]?.id ?? '');
  const [inviteParticipantId, setInviteParticipantId] = useState(repo.participants[0]?.id ?? '');
  const [customSurveyTitle, setCustomSurveyTitle] = useState('');

  const survey = useMemo(
    () => wsSurveys.find((s) => s.id === selectedSurveyId) ?? wsSurveys[0] ?? null,
    [wsSurveys, selectedSurveyId]
  );

  const policy = useMemo(
    () => v2.wsSurveyPolicies.find((p) => p.surveyId === survey?.id) ?? null,
    [v2.wsSurveyPolicies, survey]
  );

  const surveyVersion = useMemo(() => {
    if (!survey) return null;
    const form = wsForms.find((f) => f.id === survey.formId);
    return form?.versions.find((v) => v.id === survey.formVersionId) ?? form?.versions[0] ?? null;
  }, [survey, wsForms]);

  const analytics = useMemo(() => {
    if (!survey || !surveyVersion) return null;
    return v2.computeSurveyAdvancedAnalytics({
      survey,
      version: surveyVersion,
      responses: wsSurveyResponses,
      invitations: v2.wsSurveyInvitations,
      suppressionThreshold: policy?.smallGroupSuppressionThreshold ?? 0,
    });
  }, [survey, surveyVersion, wsSurveyResponses, v2, policy]);

  const crmGuard = survey ? v2.canLinkSurveyResponseToCrm(survey) : { allowed: false };
  const invitations = useMemo(
    () => v2.wsSurveyInvitations.filter((i) => i.surveyId === survey?.id),
    [v2.wsSurveyInvitations, survey]
  );

  return (
    <div className="space-y-5">
      {/* 1. Survey Templates */}
      <OceanPanel
        title="الگوهای آماده نظرسنجی ۲.۰"
        subtitle="ساخت فوری نظرسنجی همراه با پرسشنامه ماتریسی، NPS و سیاست ناشناس‌بودن استاندارد."
        actions={
          <OceanInput
            value={customSurveyTitle}
            onChange={(e) => setCustomSurveyTitle(e.target.value)}
            placeholder="عنوان دلخواه نظرسنجی جدید..."
            className="w-64"
          />
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {v2.wsSurveyTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-2xl p-4 border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-elevated)] flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{tpl.name}</h4>
                  <OceanStatusBadge
                    tone={tpl.anonymousDefault ? 'emerald' : 'info'}
                    label={tpl.anonymousDefault ? 'ناشناس' : 'با هویت'}
                  />
                </div>
                <p className="text-[12px] text-[var(--ocean-ink-secondary)] leading-6">{tpl.description}</p>
              </div>
              <OceanButton
                size="sm"
                variant="primary"
                icon={<Sparkles className="w-3.5 h-3.5" />}
                onClick={() => {
                  const res = v2.createSurveyFromTemplate(tpl.id, customSurveyTitle || undefined);
                  if (res.ok && res.id) {
                    setSelectedSurveyId(res.id);
                    setCustomSurveyTitle('');
                  }
                }}
              >
                ایجاد نظرسنجی از الگو
              </OceanButton>
            </div>
          ))}
        </div>
      </OceanPanel>

      {/* 2. Invitations, Privacy Suppression & Matrix/Ranking Analytics */}
      {survey && (
        <OceanPanel
          title={`مدیریت دعوت‌نامه‌ها، حریم خصوصی و تحلیل پیشرفته: ${survey.title}`}
          actions={
            <OceanSelect
              value={survey.id}
              onValueChange={setSelectedSurveyId}
              options={wsSurveys.map((s) => ({ value: s.id, label: s.title }))}
              className="w-72"
            />
          }
        >
          <div className="space-y-4">
            {/* Strict CRM Isolation Banner for Anonymous Surveys */}
            <div
              className={`rounded-xl p-3.5 border text-[12.5px] flex flex-wrap items-center justify-between gap-3 ${
                survey.anonymous
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                  : 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800/60 text-sky-800 dark:text-sky-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  {survey.anonymous
                    ? 'حفاظت ناشناس فعال است: هویت دعوت‌شدگان صرفاً در جدول دعوت‌نامه‌ها نگهداری می‌شود و هیچ پیوندی به پاسخ‌ها یا CRM برقرار نمی‌شود.'
                    : 'نظرسنجی با هویت: اتصال به مخاطب CRM با مجوز فضای کاری امکان‌پذیر است.'}
                </span>
              </div>
              <OceanStatusBadge
                tone={crmGuard.allowed ? 'info' : 'emerald'}
                label={crmGuard.allowed ? 'اتصال CRM مجاز' : 'اتصال CRM مسدود (ناشناس)'}
              />
            </div>

            {analytics && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="rounded-xl p-3 border border-[var(--ocean-border-subtle)]">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">دعوت‌شدگان</p>
                  <p className="text-[19px] font-bold tabular-nums text-[var(--ocean-ink)]">{toPersianDigits(analytics.invitedCount)}</p>
                </div>
                <div className="rounded-xl p-3 border border-[var(--ocean-border-subtle)]">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">پاسخ‌های ثبت‌شده</p>
                  <p className="text-[19px] font-bold tabular-nums text-[var(--ocean-ink)]">{toPersianDigits(analytics.totalResponses)}</p>
                </div>
                <div className="rounded-xl p-3 border border-[var(--ocean-border-subtle)]">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">بدون پاسخ</p>
                  <p className="text-[19px] font-bold tabular-nums text-[var(--ocean-ink)]">{toPersianDigits(analytics.nonResponseCount)}</p>
                </div>
                <div className="rounded-xl p-3 border border-[var(--ocean-border-subtle)]">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">نرخ پاسخ‌گویی</p>
                  <p className="text-[19px] font-bold tabular-nums text-[var(--ocean-ink)]">
                    {analytics.responseRatePercent !== null ? `${toPersianDigits(analytics.responseRatePercent)}٪` : '—'}
                  </p>
                </div>
                <div className="rounded-xl p-3 border border-[var(--ocean-border-subtle)]">
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">آستانه سرکوب گروه کوچک</p>
                  <div className="mt-1">
                    <OceanSelect
                      value={String(policy?.smallGroupSuppressionThreshold ?? 0)}
                      onValueChange={(v) => v2.updateSurveySuppressionThreshold(survey.id, Number(v))}
                      options={[
                        { value: '0', label: 'غیرفعال (۰)' },
                        { value: '3', label: 'حداقل ۳ پاسخ' },
                        { value: '5', label: 'حداقل ۵ پاسخ' },
                      ]}
                    />
                  </div>
                </div>
              </div>
            )}

            {analytics?.suppressedByPrivacyThreshold && (
              <div className="rounded-xl p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-[12.5px] text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                تعداد پاسخ‌ها کمتر از آستانه حفاظت حریم خصوصی ({toPersianDigits(policy?.smallGroupSuppressionThreshold ?? 0)}) است؛ تفکیک ماتریس و رتبه‌بندی برای جلوگیری از شناسایی افراد پنهان شده است.
              </div>
            )}

            {/* Matrix & Ranking Summaries */}
            {analytics && !analytics.suppressedByPrivacyThreshold && (analytics.matrixSummaries.length > 0 || analytics.rankingSummaries.length > 0) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {analytics.matrixSummaries.map((m) => (
                  <div key={m.fieldId} className="rounded-xl p-3.5 border border-[var(--ocean-border-subtle)] space-y-2">
                    <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">ماتریس: {m.label}</h4>
                    {m.rows.map((r) => (
                      <div key={r.rowLabel} className="text-[12px] flex flex-wrap items-center justify-between gap-2 py-1 border-b border-[var(--ocean-border-subtle)] last:border-0">
                        <span className="font-medium text-[var(--ocean-ink)]">{r.rowLabel}</span>
                        <div className="flex flex-wrap gap-2 tabular-nums text-[var(--ocean-ink-secondary)]">
                          {Object.entries(r.colCounts).map(([col, cnt]) => (
                            <span key={col}>{col}: {toPersianDigits(cnt)}</span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
                {analytics.rankingSummaries.map((rk) => (
                  <div key={rk.fieldId} className="rounded-xl p-3.5 border border-[var(--ocean-border-subtle)] space-y-2">
                    <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">رتبه‌بندی: {rk.label}</h4>
                    {rk.items.map((it, idx) => (
                      <div key={it.option} className="text-[12px] flex items-center justify-between py-1 border-b border-[var(--ocean-border-subtle)] last:border-0 tabular-nums">
                        <span>#{toPersianDigits(idx + 1)} {it.option}</span>
                        <span className="text-[var(--ocean-ink-muted)]">
                          میانگین رتبه: {toPersianDigits(it.averageRank)} • نفر اول: {toPersianDigits(it.firstPlaceCount)}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {/* Decoupled Invitation Issuing */}
            <div className="border-t border-[var(--ocean-border-subtle)] pt-4 space-y-3">
              <div className="flex flex-wrap items-end gap-2">
                <div className="w-64">
                  <OceanField label="دعوت شرکت‌کننده جدید (مجزا از پاسخ ناشناس)">
                    <OceanSelect
                      value={inviteParticipantId}
                      onValueChange={setInviteParticipantId}
                      options={repo.participants.map((p) => ({ value: p.id, label: p.fullName }))}
                    />
                  </OceanField>
                </div>
                <OceanButton
                  variant="secondary"
                  icon={<MailPlus className="w-4 h-4" />}
                  onClick={() => v2.sendSurveyInvitation(survey.id, inviteParticipantId)}
                >
                  صدور دعوت‌نامه محلی
                </OceanButton>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {invitations.map((inv) => {
                  const part = repo.participants.find((p) => p.id === inv.participantId);
                  return (
                    <div key={inv.id} className="rounded-xl p-2.5 border border-[var(--ocean-border-subtle)] flex items-center justify-between text-[12px]">
                      <div>
                        <p className="font-semibold text-[var(--ocean-ink)]">{part?.fullName ?? inv.participantId}</p>
                        <p className="font-mono text-[11px] text-[var(--ocean-ink-muted)]">{inv.invitationCode}</p>
                      </div>
                      <OceanStatusBadge
                        tone={inv.status === 'responded' ? 'success' : 'warning'}
                        label={inv.status === 'responded' ? 'پاسخ داده' : 'در انتظار پاسخ'}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </OceanPanel>
      )}
    </div>
  );
};
