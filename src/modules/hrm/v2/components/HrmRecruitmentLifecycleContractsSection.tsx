import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileSignature,
  KeyRound,
  Lock,
  ShieldAlert,
  UserCheck,
  UserMinus,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import { CONTRACT_STATUS_LABELS, EMPLOYMENT_TYPE_LABELS } from '../../types';
import { HrmLifecycleTab, HrmRecruitmentTab } from '../../components/HrmRecruitmentLifecycleTab';
import {
  EXIT_CATEGORY_LABELS,
  OFFER_STATUS_LABELS,
  type ExitRecord,
} from '../types';
import { canCompleteOnboardingStep, detectOverdueOnboardingSteps } from '../engine';
import type { UseHrmV2Return } from '../useHrmV2';

/* ==================== Group D: Recruitment & ATS 2.0 (Offers, Interviews, Assessments, Pipelines) ==================== */

export const HrmRecruitmentSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const [selectedAppId, setSelectedAppId] = useState(v2.hrm.jobApplications[0]?.id ?? '');
  const [offerStart, setOfferStart] = useState('2026-12-15');
  const [offerExpire, setOfferExpire] = useState('2026-12-10');
  const [offerBand, setOfferBand] = useState('رده نمایشی B2 (غیرحقوقی)');

  const [intvTitle, setIntvTitle] = useState('');
  const [intvDate, setIntvDate] = useState('2026-11-30');
  const [intvTime, setIntvTime] = useState('11:00');

  const [asmtTitle, setAsmtTitle] = useState('');
  const [asmtScore, setAsmtScore] = useState('85');

  // Form-based Application Intake (Forms + optional Campaign + optional CRM Contact)
  const [intakeOpeningId, setIntakeOpeningId] = useState(v2.hrm.jobOpenings[0]?.id ?? '');
  const [intakeName, setIntakeName] = useState('');
  const [intakeEmail, setIntakeEmail] = useState('');
  const [intakeFormId, setIntakeFormId] = useState(v2.wsForms[0]?.id ?? 'none');
  const [intakeCampaignId, setIntakeCampaignId] = useState('none');
  const [intakeContactId, setIntakeContactId] = useState('none');

  // Structured Interview Feedback inline state
  const [feedbackTargetId, setFeedbackTargetId] = useState<string | null>(null);
  const [fbRating, setFbRating] = useState('4');
  const [fbRec, setFbRec] = useState<'strong_hire' | 'hire' | 'hold' | 'no_hire'>('hire');
  const [fbStrengths, setFbStrengths] = useState('');

  const activeApp = v2.hrm.jobApplications.find((a) => a.id === selectedAppId) ?? v2.hrm.jobApplications[0];

  const handleSubmitFormApplication = () => {
    if (!intakeOpeningId || !intakeName.trim()) return;
    const res = v2.submitFormBasedApplication({
      jobOpeningId: intakeOpeningId,
      fullName: intakeName,
      email: intakeEmail,
      phone: '۰۹۱۲۳۴۵۶۷۸۹',
      sourceFormId: intakeFormId === 'none' ? null : intakeFormId,
      sourceCampaignId: intakeCampaignId === 'none' ? null : intakeCampaignId,
      linkedCrmContactId: intakeContactId === 'none' ? null : intakeContactId,
      sourceLabel: intakeFormId !== 'none' ? 'فرم استخدامی تدبیر' : 'ثبت مستقیم در ATS',
    });
    if (res.ok) {
      setIntakeName('');
      setIntakeEmail('');
    }
  };

  const handleCreateOffer = () => {
    if (!activeApp) return;
    v2.createEmploymentOffer({
      applicationId: activeApp.id,
      candidateId: activeApp.candidateId,
      jobOpeningId: activeApp.jobOpeningId,
      employmentType: 'full_time',
      proposedStartDate: offerStart,
      expiresAt: offerExpire,
      fictionalCompensationBandLabel: offerBand,
    });
  };

  const handleScheduleInterview = () => {
    if (!activeApp || !intvTitle.trim()) return;
    const res = v2.createInterview({
      applicationId: activeApp.id,
      candidateId: activeApp.candidateId,
      title: intvTitle,
      interviewType: 'technical',
      scheduledDate: intvDate,
      scheduledTime: intvTime,
      durationMinutes: 45,
    });
    if (res.ok) setIntvTitle('');
  };

  const handleRecordAssessment = () => {
    if (!activeApp || !asmtTitle.trim()) return;
    const res = v2.recordCandidateAssessment({
      applicationId: activeApp.id,
      candidateId: activeApp.candidateId,
      title: asmtTitle,
      category: 'technical_task',
      score: Number(asmtScore) || 0,
      maxScore: 100,
      weightPercent: 50,
      summary: 'ارزیابی تخصصی ثبت‌شده در ATS 2.0',
    });
    if (res.ok) setAsmtTitle('');
  };

  return (
    <div className="space-y-5">
      {/* Form-based Application Intake (Forms / Campaigns / CRM Contact cross-module link) */}
      <OceanPanel className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
              پذیرش درخواست استخدامی از فرم‌ها، کمپین‌ها و مخاطبین CRM
            </h3>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              ثبت نامزد از طریق نسخه فرم منتشرشده با اتصال اختیاری به کمپین یا مخاطب CRM — هرگز به‌صورت خودکار سرنخ فروش (CRM Lead) یا حساب کاربری ایجاد نمی‌شود.
            </p>
          </div>
          <OceanStatusBadge tone="info" label="مرز صریح ATS ≠ CRM Lead" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          <OceanSelect
            value={intakeOpeningId}
            onValueChange={setIntakeOpeningId}
            options={v2.hrm.jobOpenings.map((jo) => ({ value: jo.id, label: jo.title }))}
          />
          <OceanInput
            value={intakeName}
            onChange={(e) => setIntakeName(e.target.value)}
            placeholder="نام کامل نامزد (نمایشی)..."
          />
          <OceanInput
            value={intakeEmail}
            onChange={(e) => setIntakeEmail(e.target.value)}
            placeholder="ایمیل نمایشی نامزد..."
          />
          <OceanSelect
            value={intakeFormId}
            onValueChange={setIntakeFormId}
            options={[
              { value: 'none', label: 'بدون فرم (ثبت مستقیم)' },
              ...v2.wsForms.map((f) => ({ value: f.id, label: `فرم: ${f.title}` })),
            ]}
          />
          <OceanSelect
            value={intakeCampaignId}
            onValueChange={setIntakeCampaignId}
            options={[
              { value: 'none', label: 'کمپین جذب (اختیاری)' },
              ...v2.wsCampaigns.map((c) => ({ value: c.id, label: `کمپین: ${c.name}` })),
            ]}
          />
          <OceanSelect
            value={intakeContactId}
            onValueChange={setIntakeContactId}
            options={[
              { value: 'none', label: 'مخاطب CRM (اختیاری)' },
              ...v2.wsCrmContacts.map((c) => ({ value: c.id, label: `مخاطب: ${c.displayName}` })),
            ]}
          />
        </div>
        <div className="flex justify-end">
          <OceanButton size="sm" variant="primary" onClick={handleSubmitFormApplication} disabled={!intakeName.trim()}>
            ثبت درخواست نامزد در قیف جذب
          </OceanButton>
        </div>
      </OceanPanel>

      {/* Configurable Pipelines & Sources */}
      <OceanPanel className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
              قیف‌های قابل پیکربندی جذب (Pipelines) و پیشنهادهای همکاری نمایشی (Offers)
            </h3>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              نامزدها هرگز به‌صورت خودکار به سرنخ CRM یا کاربر تدبیر تبدیل نمی‌شوند؛ تبدیل به کارمند کاملاً صریح و تکرارپذیر است.
            </p>
          </div>
          <div className="w-64">
            <OceanSelect
              value={activeApp?.id ?? ''}
              onValueChange={setSelectedAppId}
              options={v2.hrm.jobApplications.map((a) => {
                const c = v2.hrm.candidates.find((x) => x.id === a.candidateId);
                return { value: a.id, label: `${c?.fullName ?? a.candidateId} (${a.stage})` };
              })}
            />
          </div>
        </div>

        {/* Pipeline Stages Preview */}
        {v2.pipelines[0] && (
          <div className="flex flex-wrap items-center gap-1.5">
            {v2.pipelines[0].stages.map((st) => (
              <span
                key={st.id}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-[var(--ocean-border)] bg-[var(--ocean-surface-muted)]"
              >
                {toPersianDigits(st.order)}. {st.labelFa}
              </span>
            ))}
          </div>
        )}
      </OceanPanel>

      {/* Offers Lifecycle + Interviews & Assessments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <FileSignature className="w-4 h-4 text-[#2563EB]" />
              چرخه پیشنهاد همکاری نمایشی (Employment Offers)
            </h4>
            <OceanStatusBadge tone="neutral" label="غیرحقوقی / نمایشی" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <OceanField label="تاریخ شروع پیشنهادی">
              <OceanInput type="date" value={offerStart} onChange={(e) => setOfferStart(e.target.value)} />
            </OceanField>
            <OceanField label="انقضای پیشنهاد">
              <OceanInput type="date" value={offerExpire} onChange={(e) => setOfferExpire(e.target.value)} />
            </OceanField>
            <OceanField label="رده جبران خدمات نمایشی">
              <OceanInput value={offerBand} onChange={(e) => setOfferBand(e.target.value)} />
            </OceanField>
          </div>
          <div className="flex justify-end">
            <OceanButton size="sm" variant="primary" onClick={handleCreateOffer} disabled={!activeApp}>
              ایجاد پیش‌نویس پیشنهاد همکاری
            </OceanButton>
          </div>

          <div className="space-y-2.5 pt-1">
            {v2.offers.map((o) => {
              const cand = v2.hrm.candidates.find((c) => c.id === o.candidateId);
              return (
                <div
                  key={o.id}
                  className="p-3 rounded-xl border border-[var(--ocean-border)] space-y-2 text-[12px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[var(--ocean-ink)]">
                        {o.offerCode} — {cand?.fullName ?? o.candidateId}
                      </p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                        {o.fictionalCompensationBandLabel} · شروع: {o.proposedStartDate}
                      </p>
                    </div>
                    <OceanStatusBadge
                      tone={
                        o.status === 'accepted'
                          ? 'success'
                          : o.status === 'rejected' || o.status === 'withdrawn'
                            ? 'danger'
                            : 'info'
                      }
                      label={OFFER_STATUS_LABELS[o.status]}
                    />
                  </div>
                  <p className="text-[10.5px] text-amber-700 dark:text-amber-300">
                    {o.nonBindingDisclaimer}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {o.status === 'draft' && (
                      <>
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          onClick={() => v2.transitionOfferStatus(o.id, 'pending_approval', 'ارسال به تأیید داخلی')}
                        >
                          ارسال به تأیید داخلی
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="primary"
                          onClick={() => v2.transitionOfferStatus(o.id, 'issued')}
                        >
                          صدور مستقیم پیشنهاد
                        </OceanButton>
                      </>
                    )}
                    {o.status === 'pending_approval' && (
                      <>
                        <OceanButton
                          size="sm"
                          variant="primary"
                          onClick={() => v2.transitionOfferStatus(o.id, 'issued', 'تأیید و صدور پیشنهاد')}
                        >
                          تأیید و صدور برای نامزد
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="ghost"
                          onClick={() => v2.transitionOfferStatus(o.id, 'withdrawn', 'انصراف پیش از صدور')}
                        >
                          پس‌گرفتن
                        </OceanButton>
                      </>
                    )}
                    {o.status === 'issued' && (
                      <>
                        <OceanButton
                          size="sm"
                          variant="primary"
                          onClick={() => v2.transitionOfferStatus(o.id, 'accepted', 'پذیرش ثبت‌شده توسط نامزد')}
                        >
                          ثبت پذیرش نامزد
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="danger"
                          onClick={() => v2.transitionOfferStatus(o.id, 'rejected', 'عدم پذیرش نامزد')}
                        >
                          ثبت رد پیشنهاد
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="ghost"
                          onClick={() => v2.transitionOfferStatus(o.id, 'withdrawn', 'پس‌گرفتن پیشنهاد صادرشده')}
                        >
                          پس‌گرفتن پیشنهاد
                        </OceanButton>
                      </>
                    )}
                    {o.status === 'accepted' && (
                      <OceanButton
                        size="sm"
                        variant="primary"
                        icon={<UserCheck className="w-3.5 h-3.5" />}
                        onClick={() => v2.convertAcceptedOfferToEmployee(o.id)}
                      >
                        تبدیل تکرارپذیر به کارمند (بدون ساخت کاربر)
                      </OceanButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        {/* Interviews & Assessments */}
        <OceanPanel className="p-4 space-y-3">
          <h4 className="text-[13px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
            <Award className="w-4 h-4 text-teal-600" />
            مصاحبه‌ها (متصل به تقویم) و ارزیابی‌های تخصصی نامزدها
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <OceanInput
              value={intvTitle}
              onChange={(e) => setIntvTitle(e.target.value)}
              placeholder="عنوان مصاحبه..."
            />
            <OceanInput type="date" value={intvDate} onChange={(e) => setIntvDate(e.target.value)} />
            <OceanButton size="sm" variant="secondary" onClick={handleScheduleInterview}>
              زمان‌بندی مصاحبه
            </OceanButton>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <OceanInput
              value={asmtTitle}
              onChange={(e) => setAsmtTitle(e.target.value)}
              placeholder="عنوان آزمون عملی..."
            />
            <OceanInput
              type="number"
              value={asmtScore}
              onChange={(e) => setAsmtScore(e.target.value)}
              placeholder="امتیاز از ۱۰۰"
            />
            <OceanButton size="sm" variant="secondary" onClick={handleRecordAssessment}>
              ثبت نتیجه آزمون
            </OceanButton>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto text-[12px]">
            {v2.interviews.map((iv) => {
              const fbList = v2.interviewFeedbacks.filter((f) => f.interviewId === iv.id);
              return (
                <div
                  key={iv.id}
                  className="p-2.5 rounded-xl border border-[var(--ocean-border)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[var(--ocean-ink)]">{iv.title}</p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                        {iv.scheduledDate} ساعت {iv.scheduledTime} · مرجع تقویم: {iv.calendarMeetingRef ?? '—'} ·{' '}
                        {toPersianDigits(fbList.length)} بازخورد
                      </p>
                    </div>
                    <OceanStatusBadge
                      tone={iv.status === 'completed' ? 'success' : iv.status === 'cancelled' ? 'danger' : 'info'}
                      label={
                        iv.status === 'completed'
                          ? 'برگزارشده'
                          : iv.status === 'cancelled'
                            ? 'لغوشده'
                            : 'زمان‌بندی‌شده'
                      }
                    />
                  </div>
                  {iv.status === 'scheduled' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setFeedbackTargetId(feedbackTargetId === iv.id ? null : iv.id)}
                      >
                        ثبت بازخورد و تکمیل
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="ghost"
                        onClick={() => v2.updateInterviewStatus(iv.id, 'cancelled', 'لغو جلسه مصاحبه')}
                      >
                        لغو جلسه
                      </OceanButton>
                    </div>
                  )}
                  {feedbackTargetId === iv.id && (
                    <div className="p-2.5 rounded-lg bg-[var(--ocean-surface-muted)] space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <OceanInput
                          type="number"
                          value={fbRating}
                          onChange={(e) => setFbRating(e.target.value)}
                          placeholder="امتیاز ۱ تا ۵"
                        />
                        <OceanSelect
                          value={fbRec}
                          onValueChange={(val) => setFbRec(val as typeof fbRec)}
                          options={[
                            { value: 'strong_hire', label: 'توصیه قوی به جذب' },
                            { value: 'hire', label: 'تأیید جذب' },
                            { value: 'hold', label: 'نگه‌داری در لیست' },
                            { value: 'no_hire', label: 'عدم تأیید' },
                          ]}
                        />
                      </div>
                      <OceanInput
                        value={fbStrengths}
                        onChange={(e) => setFbStrengths(e.target.value)}
                        placeholder="نقاط قوت و جمع‌بندی مصاحبه..."
                      />
                      <OceanButton
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          const res = v2.submitInterviewFeedback({
                            interviewId: iv.id,
                            applicationId: iv.applicationId,
                            rating: Number(fbRating) || 4,
                            recommendation: fbRec,
                            strengths: fbStrengths,
                            concerns: '',
                          });
                          if (res.ok) {
                            setFeedbackTargetId(null);
                            setFbStrengths('');
                          }
                        }}
                      >
                        ذخیره بازخورد مصاحبه
                      </OceanButton>
                    </div>
                  )}
                </div>
              );
            })}
            {v2.candidateAssessments.map((as) => (
              <div
                key={as.id}
                className="p-2.5 rounded-xl border border-[var(--ocean-border)] flex items-center justify-between gap-2"
              >
                <div>
                  <p className="font-semibold text-[var(--ocean-ink)]">{as.title}</p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">{as.summary}</p>
                </div>
                <OceanStatusBadge
                  tone="info"
                  label={`${toPersianDigits(as.score)} / ${toPersianDigits(as.maxScore)}`}
                />
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>

      {/* Preserved Full v1 Openings, Candidates & Applications Board */}
      <HrmRecruitmentTab hrm={v2.hrm} />
    </div>
  );
};

/* ==================== Group E: Onboarding Dependencies, Access Requests & Formal Offboarding ==================== */

export const HrmLifecycleSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const [exitEmpId, setExitEmpId] = useState(
    v2.hrm.employees.find((e) => e.status === 'active')?.id ?? ''
  );
  const [exitDate, setExitDate] = useState(new Date().toISOString().slice(0, 10));
  const [exitCat, setExitCat] = useState<ExitRecord['exitCategory']>('voluntary_resignation');
  const [exitReason, setExitReason] = useState('');
  const today = new Date().toISOString().slice(0, 10);

  const handleRecordExit = () => {
    if (!exitEmpId) return;
    const res = v2.recordOffboardingExit({
      employeeId: exitEmpId,
      finalWorkingDate: exitDate,
      exitCategory: exitCat,
      exitReason,
    });
    if (res.ok) setExitReason('');
  };

  return (
    <div className="space-y-5">
      {/* Dependency-Guarded Onboarding Checklists & Access Provisioning */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-[#2563EB]" />
              کنترل وابستگی مراحل آغاز همکاری (Dependency Guard)
            </h3>
            <OceanStatusBadge
              tone="info"
              label={`${toPersianDigits(v2.onboardingDependencies.length)} وابستگی فعال`}
            />
          </div>
          {v2.hrm.onboardingProcesses.map((proc) => {
            const overdue = detectOverdueOnboardingSteps(proc, today);
            return (
              <div
                key={proc.id}
                className="p-3 rounded-xl border border-[var(--ocean-border)] space-y-2 text-[12px]"
              >
                <div className="flex items-center justify-between">
                  <p className="font-bold text-[var(--ocean-ink)]">{proc.title}</p>
                  {overdue.length > 0 && (
                    <OceanStatusBadge
                      tone="danger"
                      label={`${toPersianDigits(overdue.length)} گام معوق`}
                    />
                  )}
                </div>
                <div className="space-y-1.5">
                  {proc.steps.map((st) => {
                    const depCheck = canCompleteOnboardingStep(proc, st.id, v2.onboardingDependencies);
                    const isBlocked = st.status !== 'completed' && !depCheck.ok;
                    return (
                      <div
                        key={st.id}
                        className="p-2 rounded-lg bg-[var(--ocean-surface-muted)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[var(--ocean-ink)] truncate">{st.title}</p>
                          <p className="text-[10.5px] text-[var(--ocean-ink-muted)]">
                            سررسید: {st.dueDate}
                            {isBlocked && ` · مسدود تا تکمیل: ${depCheck.blockers.join('، ')}`}
                          </p>
                        </div>
                        <OceanButton
                          size="sm"
                          variant={st.status === 'completed' ? 'ghost' : 'secondary'}
                          onClick={() => v2.toggleOnboardingStepGuarded(proc.id, st.id)}
                        >
                          {st.status === 'completed' ? 'تکمیل‌شده ✓' : isBlocked ? 'مسدود (وابسته)' : 'تکمیل گام'}
                        </OceanButton>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </OceanPanel>

        {/* Access Provision / Revocation & Formal Offboarding Exit */}
        <div className="space-y-4">
          <OceanPanel className="p-4 space-y-3">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-teal-600" />
              درخواست‌های ایجاد / لغو دسترسی (مستقل از حساب کاربری تدبیر)
            </h4>
            <div className="space-y-2 text-[12px]">
              {v2.accessRequests.map((ar) => {
                const emp = v2.hrm.employees.find((e) => e.id === ar.employeeId);
                return (
                  <div
                    key={ar.id}
                    className="p-2.5 rounded-xl border border-[var(--ocean-border)] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--ocean-ink)] truncate">
                        {ar.requestKind === 'revoke' ? 'لغو دسترسی' : 'تأمین دسترسی'} — {emp?.fullName ?? ar.employeeId}
                      </p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)] truncate">{ar.targetSystemLabel}</p>
                    </div>
                    {ar.status === 'completed' ? (
                      <OceanStatusBadge tone="success" label="اجراشده" />
                    ) : (
                      <OceanButton size="sm" variant="secondary" onClick={() => v2.completeAccessRequest(ar.id)}>
                        ثبت اجرا
                      </OceanButton>
                    )}
                  </div>
                );
              })}
            </div>
          </OceanPanel>

          <OceanPanel className="p-4 space-y-3">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <UserMinus className="w-4 h-4 text-rose-600" />
              ثبت سند رسمی خاتمه همکاری (Exit Record)
            </h4>
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">
              ثبت خروج کارمند، قراردادها و تاریخچه را حفظ کرده، کارمند را از آمار فعال خارج می‌کند و حساب کاربری پلتفرم را حذف نمی‌کند.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <OceanSelect
                value={exitEmpId}
                onValueChange={setExitEmpId}
                options={v2.hrm.employees
                  .filter((e) => e.status === 'active' || e.status === 'on_leave')
                  .map((e) => ({ value: e.id, label: `${e.fullName} (${e.employeeCode})` }))}
              />
              <OceanSelect
                value={exitCat}
                onValueChange={(v) => setExitCat(v as ExitRecord['exitCategory'])}
                options={Object.entries(EXIT_CATEGORY_LABELS).map(([value, label]) => ({ value, label }))}
              />
              <OceanInput type="date" value={exitDate} onChange={(e) => setExitDate(e.target.value)} />
              <OceanInput
                value={exitReason}
                onChange={(e) => setExitReason(e.target.value)}
                placeholder="علت خاتمه همکاری..."
              />
            </div>
            <div className="flex justify-end">
              <OceanButton size="sm" variant="danger" onClick={handleRecordExit} disabled={!exitEmpId}>
                ثبت سند خروج و لغو دسترسی عملیاتی
              </OceanButton>
            </div>
            {v2.exitRecords.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[var(--ocean-border)] text-[11.5px]">
                {v2.exitRecords.map((ex) => {
                  const emp = v2.hrm.employees.find((e) => e.id === ex.employeeId);
                  return (
                    <div key={ex.id} className="p-2 rounded-lg bg-[var(--ocean-surface-muted)]">
                      <span className="font-semibold">{emp?.fullName ?? ex.employeeId}</span> · آخرین روز کاری:{' '}
                      {ex.finalWorkingDate} · {EXIT_CATEGORY_LABELS[ex.exitCategory]} ({ex.exitReason})
                    </div>
                  );
                })}
              </div>
            )}
          </OceanPanel>
        </div>
      </div>

      {/* Preserved v1 Onboarding & Offboarding Templates & Processes */}
      <HrmLifecycleTab hrm={v2.hrm} />
    </div>
  );
};

/* ==================== Group F: Contracts & Immutable Revisions ==================== */

export const HrmContractsSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const [newEmpId, setNewEmpId] = useState(v2.hrm.employees[0]?.id ?? '');
  const [newTitle, setNewTitle] = useState('');
  const [newStart, setNewStart] = useState('2026-12-01');
  const [newEnd, setNewEnd] = useState('2027-11-30');
  const [newHours, setNewHours] = useState('40');
  const [renewTargetId, setRenewTargetId] = useState<string | null>(null);
  const [renewEndDate, setRenewEndDate] = useState('2028-06-30');

  const canManage = v2.activePermission.canManageContracts;

  const handleCreateDraft = () => {
    if (!newEmpId || !newTitle.trim()) return;
    const emp = v2.hrm.employees.find((e) => e.id === newEmpId);
    const res = v2.createContractDraft({
      employeeId: newEmpId,
      title: newTitle,
      employmentType: emp?.employmentType ?? 'full_time',
      startDate: newStart,
      endDate: newEnd || null,
      weeklyHours: Number(newHours) || 40,
      fictionalCompensationSummary: 'بسته جبران خدمات نمایشی (فاقد ارزش حقوقی/محاسبه حقوق)',
    });
    if (res.ok) setNewTitle('');
  };

  return (
    <div className="space-y-5">
      {!canManage && (
        <OceanPanel className="p-3 bg-amber-50/70 dark:bg-amber-500/10 border-amber-300/60 text-[12px] text-amber-800 dark:text-amber-200">
          نقش فعال فعلی ({v2.activePermission.labelFa}) مجوز صدور، فعال‌سازی یا تمدید قرارداد ندارد. برای مدیریت قراردادها، نقش را از بخش «مدیریت HR» تغییر دهید.
        </OceanPanel>
      )}

      {/* Create New Fictional Contract Draft */}
      {canManage && (
        <OceanPanel className="p-4 space-y-3">
          <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">
            ایجاد پیش‌نویس قرارداد همکاری نمایشی جدید
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <OceanSelect
              value={newEmpId}
              onValueChange={setNewEmpId}
              options={v2.hrm.employees.map((e) => ({ value: e.id, label: `${e.fullName} (${e.employeeCode})` }))}
            />
            <OceanInput
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="عنوان قرارداد نمایشی..."
            />
            <OceanInput type="date" value={newStart} onChange={(e) => setNewStart(e.target.value)} />
            <OceanInput type="date" value={newEnd} onChange={(e) => setNewEnd(e.target.value)} />
            <OceanInput
              type="number"
              value={newHours}
              onChange={(e) => setNewHours(e.target.value)}
              placeholder="ساعت هفتگی"
            />
          </div>
          <div className="flex justify-end">
            <OceanButton size="sm" variant="primary" onClick={handleCreateDraft} disabled={!newTitle.trim()}>
              ثبت پیش‌نویس قرارداد
            </OceanButton>
          </div>
        </OceanPanel>
      )}

      {/* Expiry Alerts Radar */}
      <OceanPanel className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-[#2563EB]" />
              قراردادهای همکاری نمایشی و اسنپ‌شات‌های غیرقابل‌تغییر (Contract Revisions)
            </h3>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              تمامی قراردادها نمایشی و فاقد امضای حقوقی یا موتور محاسبه حقوق و دستمزد هستند. هنگام فعال‌سازی، تمدید یا خاتمه، مفاد در یک Revision قفل می‌شوند.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <OceanStatusBadge
              tone={v2.reports.expiringContracts30d > 0 ? 'danger' : 'success'}
              label={`انقضای ۳۰ روزه: ${toPersianDigits(v2.reports.expiringContracts30d)}`}
            />
            <OceanStatusBadge
              tone="warning"
              label={`۶۰ روزه: ${toPersianDigits(v2.reports.expiringContracts60d)}`}
            />
            <OceanStatusBadge
              tone="info"
              label={`۹۰ روزه: ${toPersianDigits(v2.reports.expiringContracts90d)}`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {v2.hrm.contracts.map((c) => {
            const emp = v2.hrm.employees.find((e) => e.id === c.employeeId);
            const revs = v2.contractRevisions.filter((r) => r.contractId === c.id);
            return (
              <div
                key={c.id}
                className="p-3.5 rounded-xl border border-[var(--ocean-border)] space-y-2 text-[12px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[var(--ocean-ink)]">
                      {c.contractNumber} — {c.title}
                    </p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                      {emp?.fullName ?? c.employeeId} · {EMPLOYMENT_TYPE_LABELS[c.employmentType]} ·{' '}
                      {c.startDate} تا {c.endDate ?? 'نامحدود'}
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={c.status === 'active' ? 'success' : c.status === 'draft' ? 'info' : 'neutral'}
                    label={CONTRACT_STATUS_LABELS[c.status]}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--ocean-border)]">
                  <span className="text-[11px] text-[var(--ocean-ink-muted)]">
                    تعداد اسنپ‌شات قفل‌شده: {toPersianDigits(revs.length)} نسخه
                  </span>
                  {canManage && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(c.status === 'draft' || c.status === 'pending_approval') && (
                        <OceanButton
                          size="sm"
                          variant="primary"
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          onClick={() => v2.activateContractWithSnapshot(c.id)}
                        >
                          فعال‌سازی + اسنپ‌شات
                        </OceanButton>
                      )}
                      {c.status === 'active' && (
                        <>
                          <OceanButton
                            size="sm"
                            variant="secondary"
                            onClick={() => setRenewTargetId(renewTargetId === c.id ? null : c.id)}
                          >
                            تمدید + اسنپ‌شات
                          </OceanButton>
                          <OceanButton
                            size="sm"
                            variant="danger"
                            onClick={() => v2.terminateContractWithSnapshot(c.id, 'خاتمه ثبت‌شده توسط HR')}
                          >
                            خاتمه قرارداد
                          </OceanButton>
                        </>
                      )}
                    </div>
                  )}
                </div>
                {renewTargetId === c.id && canManage && (
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <OceanInput
                      type="date"
                      value={renewEndDate}
                      onChange={(e) => setRenewEndDate(e.target.value)}
                    />
                    <OceanButton
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        const res = v2.renewContractWithSnapshot(c.id, renewEndDate);
                        if (res.ok) setRenewTargetId(null);
                      }}
                    >
                      تأیید تمدید
                    </OceanButton>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </OceanPanel>

      {/* Immutable Revisions Ledger */}
      <OceanPanel className="p-4 space-y-2.5">
        <h4 className="text-[13px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-teal-600" />
          دفتر نسخه‌های قفل‌شده قراردادها (Immutable Contract Snapshots)
        </h4>
        <div className="space-y-2 text-[12px]">
          {v2.contractRevisions.map((rev) => (
            <div
              key={rev.id}
              className="p-3 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[var(--ocean-ink)]">
                  نسخه {toPersianDigits(rev.revisionNumber)} — {rev.termsSnapshot.contractNumber} ({rev.termsSnapshot.title})
                </span>
                <span className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                  قفل‌شده در {rev.frozenAt} توسط {rev.frozenByName}
                </span>
              </div>
              <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
                بازه: {rev.termsSnapshot.startDate} تا {rev.termsSnapshot.endDate ?? 'نامحدود'} ·{' '}
                {toPersianDigits(rev.termsSnapshot.weeklyHours)} ساعت/هفته · {rev.termsSnapshot.nonBindingNotice}
              </p>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};
