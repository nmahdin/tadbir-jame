import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  Database,
  Download,
  FileEdit,
  GraduationCap,
  Lock,
  RefreshCw,
  Settings2,
  Shield,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { ToggleSwitch } from '../../../../components/ui/ToggleSwitch';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import { EMPLOYMENT_TYPE_LABELS, PROFICIENCY_LABELS, REVIEW_STATUS_LABELS } from '../../types';
import { HrmDeskAnalyticsTab, HrmPerformanceTab } from '../../components/HrmPerformanceDeskTab';
import { HR_ACTOR_ROLE_LABELS, type HRSettingsConfig } from '../types';
import type { UseHrmV2Return } from '../useHrmV2';

/* ==================== Group I: Performance Templates, Immutable Snapshots, Peer Feedback & Development ==================== */

export const HrmPerformanceSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const navigate = useNavigate();
  const activeTemplate = v2.reviewTemplates[0];
  const [weights, setWeights] = useState<number[]>(
    activeTemplate ? activeTemplate.criteria.map((c) => c.weightPercent) : [45, 30, 25]
  );

  const [devEmpId, setDevEmpId] = useState(v2.hrm.employees[0]?.id ?? '');
  const [devTitle, setDevTitle] = useState('');
  const [devSteps, setDevSteps] = useState('');

  // New Template + Peer Feedback + Revision Request
  const [newTplName, setNewTplName] = useState('');
  const [peerReviewId, setPeerReviewId] = useState(v2.hrm.performanceReviews[0]?.id ?? '');
  const [peerRating, setPeerRating] = useState('5');
  const [peerComment, setPeerComment] = useState('');
  const [revReqTargetId, setRevReqTargetId] = useState<string | null>(null);
  const [revReqReason, setRevReqReason] = useState('');

  const handleSaveTemplateWeights = () => {
    if (!activeTemplate) return;
    const updated = activeTemplate.criteria.map((c, idx) => ({
      ...c,
      weightPercent: Number(weights[idx] ?? c.weightPercent),
    }));
    v2.updateReviewTemplateWeights(activeTemplate.id, updated);
  };

  const handleCreateTemplate = () => {
    if (!newTplName.trim()) return;
    const res = v2.createReviewTemplate({
      name: newTplName,
      description: 'الگوی استاندارد قابل استفاده مجدد با مجموع اوزان ۱۰۰٪',
      criteria: [
        { id: 'c1', title: 'کیفیت تحویل و اجرا', description: 'دقت و کیفیت کار', weightPercent: 40, maxScore: 5 },
        { id: 'c2', title: 'همکاری تیمی و ارتباطات', description: 'تعامل سازنده', weightPercent: 30, maxScore: 5 },
        { id: 'c3', title: 'نوآوری و یادگیری مستمر', description: 'رشد تخصصی', weightPercent: 30, maxScore: 5 },
      ],
    });
    if (res.ok) setNewTplName('');
  };

  const handleSubmitPeerFeedback = () => {
    const rev = v2.hrm.performanceReviews.find((r) => r.id === peerReviewId);
    if (!rev || !peerComment.trim()) return;
    const res = v2.addPeerFeedback({
      reviewId: rev.id,
      employeeId: rev.employeeId,
      rating: Number(peerRating) || 5,
      relationshipLabel: 'همکار تیمی (۳۶۰ درجه)',
      comment: peerComment,
    });
    if (res.ok) setPeerComment('');
  };

  const handleCreateDevPlan = () => {
    if (!devEmpId || !devTitle.trim()) return;
    const res = v2.createDevelopmentPlan({
      employeeId: devEmpId,
      title: devTitle,
      targetDate: '2027-02-28',
      actionSteps: devSteps || 'اجرای برنامه یادگیری و بازبینی فصلی',
    });
    if (res.ok) {
      setDevTitle('');
      setDevSteps('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Reusable Review Template Editor (Proves Scenario H Immutability) */}
        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#2563EB]" />
              الگوهای قابل استفاده مجدد ارزیابی ({toPersianDigits(v2.reviewTemplates.length)} الگو)
            </h3>
            <OceanStatusBadge tone="info" label="جمع اوزان = ۱۰۰٪" />
          </div>
          {activeTemplate ? (
            <div className="space-y-2.5 text-[12px]">
              <p className="font-semibold text-[var(--ocean-ink)]">{activeTemplate.name}</p>
              <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                تغییر اوزان در این الگو، هیچ‌گونه تغییری در امتیاز ارزیابی‌های قبلاً نهایی‌شده (اسنپ‌شات قفل‌شده) ایجاد نمی‌کند.
              </p>
              {activeTemplate.criteria.map((cr, idx) => (
                <div
                  key={cr.id}
                  className="p-2.5 rounded-xl border border-[var(--ocean-border)] flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-[var(--ocean-ink)]">{cr.title}</span>
                  <div className="w-24">
                    <OceanInput
                      type="number"
                      value={String(weights[idx] ?? cr.weightPercent)}
                      onChange={(e) => {
                        const next = [...weights];
                        next[idx] = Number(e.target.value);
                        setWeights(next);
                      }}
                    />
                  </div>
                </div>
              ))}
              <div className="flex justify-end">
                <OceanButton size="sm" variant="primary" onClick={handleSaveTemplateWeights}>
                  ذخیره اوزان الگو (بدون تغییر اسنپ‌شات‌های قبلی)
                </OceanButton>
              </div>
              <div className="pt-2 border-t border-[var(--ocean-border)] flex items-center gap-2">
                <OceanInput
                  value={newTplName}
                  onChange={(e) => setNewTplName(e.target.value)}
                  placeholder="عنوان الگوی ارزیابی جدید (۴۰/۳۰/۳۰)..."
                />
                <OceanButton size="sm" variant="secondary" onClick={handleCreateTemplate} disabled={!newTplName.trim()}>
                  ایجاد الگوی جدید
                </OceanButton>
              </div>
            </div>
          ) : (
            <p className="text-[12px] text-[var(--ocean-ink-muted)]">الگویی یافت نشد.</p>
          )}
        </OceanPanel>

        {/* Immutable Finalized Snapshots Verification */}
        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-emerald-600" />
              اسنپ‌شات‌های غیرقابل‌تغییر ارزیابی عملکرد
            </h3>
            <OceanStatusBadge
              tone="success"
              label={`${toPersianDigits(v2.reviewSnapshots.length)} اسنپ‌شات قفل‌شده`}
            />
          </div>
          <div className="space-y-2 text-[12px]">
            {v2.hrm.performanceReviews.map((rev) => {
              const emp = v2.hrm.employees.find((e) => e.id === rev.employeeId);
              const auth = v2.getAuthoritativeScore(rev.id);
              return (
                <div
                  key={rev.id}
                  className="p-3 rounded-xl border border-[var(--ocean-border)] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[var(--ocean-ink)]">{emp?.fullName ?? rev.employeeId}</p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                        وضعیت: {REVIEW_STATUS_LABELS[rev.status]} · امتیاز معتبر:{' '}
                        {auth.scorePercent !== null ? `${toPersianDigits(auth.scorePercent)}٪` : 'در جریان'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <OceanButton
                        size="xs"
                        variant="secondary"
                        icon={<FileEdit className="w-3 h-3" />}
                        onClick={() => navigate(`/hrm/performance/${rev.id}/edit`)}
                      >
                        مشاهده و ویرایش
                      </OceanButton>
                      {auth.isFrozenSnapshot ? (
                        <>
                          <OceanStatusBadge tone="success" label="نسخه نهایی قفل‌شده" />
                          <OceanButton
                            size="xs"
                            variant="ghost"
                            onClick={() => setRevReqTargetId(revReqTargetId === rev.id ? null : rev.id)}
                          >
                            درخواست بازنگری
                          </OceanButton>
                        </>
                      ) : v2.activePermission.canFinalizeReviews ? (
                        <OceanButton
                          size="xs"
                          variant="primary"
                          onClick={() => v2.finalizeReviewWithImmutableSnapshot(rev.id, activeTemplate?.id)}
                        >
                          نهایی‌سازی و قفل
                        </OceanButton>
                      ) : (
                        <OceanStatusBadge tone="warning" label="نیازمند مجوز نهایی‌سازی" />
                      )}
                    </div>
                  </div>
                  {revReqTargetId === rev.id && (
                    <div className="flex items-center gap-2 pt-1 border-t border-[var(--ocean-border)]">
                      <OceanInput
                        value={revReqReason}
                        onChange={(e) => setRevReqReason(e.target.value)}
                        placeholder="دلیل رسمی درخواست بازنگری (اسنپ‌شات قبلی حفظ می‌شود)..."
                      />
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const res = v2.requestFinalizedReviewRevision(rev.id, revReqReason);
                          if (res.ok) {
                            setRevReqTargetId(null);
                            setRevReqReason('');
                          }
                        }}
                      >
                        ثبت درخواست
                      </OceanButton>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>

      {/* Peer Feedback (360) & Development Action Plans */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">
              بازخورد همکاران (Peer Feedback)
            </h4>
            <OceanStatusBadge tone="info" label={`${toPersianDigits(v2.peerFeedbacks.length)} بازخورد`} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="sm:col-span-2">
              <OceanSelect
                value={peerReviewId}
                onValueChange={setPeerReviewId}
                options={v2.hrm.performanceReviews.map((r) => {
                  const e = v2.hrm.employees.find((x) => x.id === r.employeeId);
                  return { value: r.id, label: `ارزیابی ${e?.fullName ?? r.employeeId}` };
                })}
              />
            </div>
            <OceanInput
              type="number"
              value={peerRating}
              onChange={(e) => setPeerRating(e.target.value)}
              placeholder="امتیاز ۱ تا ۵"
            />
          </div>
          <div className="flex items-center gap-2">
            <OceanInput
              value={peerComment}
              onChange={(e) => setPeerComment(e.target.value)}
              placeholder="متن بازخورد سازنده همکار..."
            />
            <OceanButton size="sm" variant="secondary" onClick={handleSubmitPeerFeedback} disabled={!peerComment.trim()}>
              ثبت بازخورد
            </OceanButton>
          </div>
          <div className="space-y-1.5 text-[11.5px] max-h-40 overflow-y-auto">
            {v2.peerFeedbacks.map((pf) => {
              const emp = v2.hrm.employees.find((e) => e.id === pf.employeeId);
              return (
                <div key={pf.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--ocean-ink)]">
                      برای {emp?.fullName ?? pf.employeeId} (از {pf.peerName})
                    </span>
                    <span className="font-bold text-[#2563EB] tabular-nums">{toPersianDigits(pf.rating)} / ۵</span>
                  </div>
                  <p className="text-[var(--ocean-ink-muted)] mt-0.5">{pf.comment}</p>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        <OceanPanel className="p-4 space-y-3">
          <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">برنامه‌های توسعه فردی (Development Plans)</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <OceanSelect
              value={devEmpId}
              onValueChange={setDevEmpId}
              options={v2.hrm.employees.map((e) => ({ value: e.id, label: e.fullName }))}
            />
            <OceanInput value={devTitle} onChange={(e) => setDevTitle(e.target.value)} placeholder="عنوان هدف توسعه..." />
            <OceanInput value={devSteps} onChange={(e) => setDevSteps(e.target.value)} placeholder="گام‌های اجرایی..." />
            <OceanButton size="sm" variant="secondary" onClick={handleCreateDevPlan}>
              ثبت برنامه توسعه
            </OceanButton>
          </div>
          <div className="space-y-2 text-[12px] max-h-44 overflow-y-auto">
            {v2.developmentPlans.map((dp) => {
              const emp = v2.hrm.employees.find((e) => e.id === dp.employeeId);
              return (
                <div key={dp.id} className="p-2.5 rounded-xl border border-[var(--ocean-border)] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[var(--ocean-ink)]">
                      {dp.title} — {emp?.fullName ?? dp.employeeId}
                    </p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
                      {dp.actionSteps} · هدف: {dp.targetDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <OceanStatusBadge
                      tone={dp.status === 'completed' ? 'success' : dp.status === 'in_progress' ? 'info' : 'neutral'}
                      label={dp.status === 'completed' ? 'تکمیل‌شده' : dp.status === 'in_progress' ? 'در حال اجرا' : 'برنامه‌ریزی‌شده'}
                    />
                    {dp.status === 'planned' && (
                      <OceanButton size="sm" variant="ghost" onClick={() => v2.progressDevelopmentPlan(dp.id, 'in_progress')}>
                        شروع
                      </OceanButton>
                    )}
                    {dp.status === 'in_progress' && (
                      <OceanButton size="sm" variant="primary" onClick={() => v2.progressDevelopmentPlan(dp.id, 'completed')}>
                        تکمیل
                      </OceanButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>

      {/* Preserved Full v1 Performance Reviews & Employee Goals */}
      <HrmPerformanceTab hrm={v2.hrm} />
    </div>
  );
};

/* ==================== Group J: Training Catalog, Assignments & Position Skill-Gap Matrix ==================== */

export const HrmTrainingSkillsSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const [progCode, setProgCode] = useState('');
  const [progTitle, setProgTitle] = useState('');
  const [assignProgId, setAssignProgId] = useState(v2.trainingPrograms[0]?.id ?? '');
  const [assignEmpId, setAssignEmpId] = useState(v2.hrm.employees[0]?.id ?? '');

  // Position Required Skill Builder
  const [reqPosId, setReqPosId] = useState(v2.hrm.positions[0]?.id ?? '');
  const [reqSkillId, setReqSkillId] = useState(v2.hrm.skills[0]?.id ?? '');
  const [reqLevel, setReqLevel] = useState<'beginner' | 'intermediate' | 'advanced' | 'expert'>('advanced');

  const handleAddProgram = () => {
    const res = v2.createTrainingProgram({
      code: progCode,
      title: progTitle,
      category: 'technical',
      providerLabel: 'آکادمی داخلی تدبیر',
      durationHours: 8,
      grantsCertification: true,
      certificationValidityMonths: 12,
    });
    if (res.ok) {
      setProgCode('');
      setProgTitle('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Position Skill-Gap Matrix (Scenario I) */}
      <OceanPanel className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#2563EB]" />
              ماتریس شکاف مهارتی سمت‌های شغلی (Position Skill-Gap Matrix)
            </h3>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              مهارت‌های خوداظهار (تأییدنشده) به صراحت از مهارت‌های تأییدشده تفکیک می‌شوند و معادل گواهی رسمی تلقی نمی‌شوند.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <OceanStatusBadge
              tone="success"
              label={`پوشش تأییدشده: ${
                v2.reports.verifiedSkillCoveragePercent !== null
                  ? `${toPersianDigits(v2.reports.verifiedSkillCoveragePercent)}٪`
                  : '—'
              }`}
            />
            <OceanStatusBadge
              tone="warning"
              label={`خوداظهار تأییدنشده: ${toPersianDigits(v2.reports.unverifiedSkillClaimsCount)}`}
            />
          </div>
        </div>

        {/* Add Required Skill for a Job Position */}
        {v2.hrm.positions.length > 0 && v2.hrm.skills.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-2.5 rounded-xl bg-[var(--ocean-surface-muted)]">
            <OceanSelect
              value={reqPosId}
              onValueChange={setReqPosId}
              options={v2.hrm.positions.map((p) => ({ value: p.id, label: p.title }))}
            />
            <OceanSelect
              value={reqSkillId}
              onValueChange={setReqSkillId}
              options={v2.hrm.skills.map((s) => ({ value: s.id, label: s.name }))}
            />
            <OceanSelect
              value={reqLevel}
              onValueChange={(val) => setReqLevel(val as typeof reqLevel)}
              options={Object.entries(PROFICIENCY_LABELS).map(([value, label]) => ({ value, label }))}
            />
            <OceanButton
              size="sm"
              variant="secondary"
              onClick={() =>
                v2.addPositionRequiredSkill({
                  positionId: reqPosId,
                  skillId: reqSkillId,
                  requiredProficiency: reqLevel,
                  mandatory: true,
                })
              }
            >
              افزودن مهارت الزامی سمت
            </OceanButton>
          </div>
        )}

        <div className="space-y-2 text-[12px]">
          {v2.skillGaps.map((g, idx) => {
            const skill = v2.hrm.skills.find((s) => s.id === g.skillId);
            const empSkill = v2.hrm.employeeSkills.find(
              (es) => es.employeeId === g.employeeId && es.skillId === g.skillId
            );
            return (
              <div
                key={`${g.employeeId}-${g.skillId}-${idx}`}
                className="p-3 rounded-xl border border-[var(--ocean-border)] flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <p className="font-semibold text-[var(--ocean-ink)]">
                    {g.employeeName} ({g.positionTitle}) — مهارت: {skill?.name ?? g.skillId}
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                    سطح موردنیاز سمت: {PROFICIENCY_LABELS[g.requiredProficiency]} · سطح فعلی:{' '}
                    {g.currentProficiency ? PROFICIENCY_LABELS[g.currentProficiency] : 'ثبت نشده'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <OceanStatusBadge
                    tone={
                      g.status === 'met_verified'
                        ? 'success'
                        : g.status === 'unverified_claim'
                          ? 'warning'
                          : 'danger'
                    }
                    label={
                      g.status === 'met_verified'
                        ? 'تطابق و تأیید رسمی'
                        : g.status === 'unverified_claim'
                          ? 'خوداظهار (تأییدنشده)'
                          : g.status === 'below_target'
                            ? 'کمتر از سطح موردنیاز'
                            : 'شکاف مهارتی (مفقود)'
                    }
                  />
                  {g.status === 'unverified_claim' && empSkill && (
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      onClick={() => v2.verifyEmployeeSkillRecord(empSkill.id)}
                    >
                      تأیید رسمی توسط HR
                    </OceanButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </OceanPanel>

      {/* Training Programs Catalog & Assignments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel className="p-4 space-y-3">
          <h4 className="text-[13px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-teal-600" />
            کاتالوگ برنامه‌های آموزشی HR (نه یک LMS کامل)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <OceanInput value={progCode} onChange={(e) => setProgCode(e.target.value)} placeholder="کد دوره" />
            <OceanInput value={progTitle} onChange={(e) => setProgTitle(e.target.value)} placeholder="عنوان دوره آموزشی" />
            <OceanButton size="sm" variant="primary" onClick={handleAddProgram}>
              ثبت برنامه
            </OceanButton>
          </div>
          <div className="space-y-2 text-[12px]">
            {v2.trainingPrograms.map((p) => (
              <div key={p.id} className="p-2.5 rounded-xl border border-[var(--ocean-border)]">
                <p className="font-semibold text-[var(--ocean-ink)]">
                  {p.code} — {p.title}
                </p>
                <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                  برگزارکننده: {p.providerLabel} · {toPersianDigits(p.durationHours)} ساعت ·{' '}
                  {p.grantsCertification ? `گواهی با اعتبار ${toPersianDigits(p.certificationValidityMonths ?? 12)} ماه` : 'بدون گواهی'}
                </p>
              </div>
            ))}
          </div>
        </OceanPanel>

        <OceanPanel className="p-4 space-y-3">
          <h4 className="text-[13px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
            <BookOpenCheck className="w-4 h-4 text-violet-600" />
            تخصیص، تکمیل آموزش و پیگیری انقضای گواهی‌نامه
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <OceanSelect
              value={assignProgId}
              onValueChange={setAssignProgId}
              options={v2.trainingPrograms.map((p) => ({ value: p.id, label: p.title }))}
            />
            <OceanSelect
              value={assignEmpId}
              onValueChange={setAssignEmpId}
              options={v2.hrm.employees.map((e) => ({ value: e.id, label: e.fullName }))}
            />
            <OceanButton
              size="sm"
              variant="secondary"
              onClick={() =>
                assignProgId &&
                assignEmpId &&
                v2.assignTrainingProgram({
                  programId: assignProgId,
                  employeeId: assignEmpId,
                  dueDate: '2027-01-30',
                  mandatory: true,
                })
              }
            >
              تخصیص دوره
            </OceanButton>
          </div>
          <div className="space-y-2 text-[12px]">
            {v2.trainingAssignments.map((a) => {
              const prog = v2.trainingPrograms.find((p) => p.id === a.programId);
              const emp = v2.hrm.employees.find((e) => e.id === a.employeeId);
              return (
                <div
                  key={a.id}
                  className="p-2.5 rounded-xl border border-[var(--ocean-border)] flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold text-[var(--ocean-ink)]">
                      {prog?.title ?? a.programId} — {emp?.fullName ?? a.employeeId}
                    </p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                      مهلت: {a.dueDate}
                      {a.certificateExpiresAt ? ` · انقضای گواهی: ${a.certificateExpiresAt}` : ''}
                    </p>
                  </div>
                  {a.status === 'completed' ? (
                    <OceanStatusBadge tone="success" label="تکمیل‌شده" />
                  ) : (
                    <OceanButton
                      size="sm"
                      variant="primary"
                      onClick={() => v2.completeTrainingAssignment(a.id)}
                    >
                      ثبت تکمیل
                    </OceanButton>
                  )}
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>
    </div>
  );
};

/* ==================== Group K: Self-Service & HR Requests ==================== */

export const HrmSelfServiceSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const me = v2.hrm.selfServiceEmployee;
  const myLedger =
    me && v2.hrm.leaveTypes[0]
      ? v2.getLeaveLedgerSummary(me.id, v2.hrm.leaveTypes[0].id, 2026)
      : null;
  const myAttendance = me ? v2.hrm.attendanceRecords.filter((a) => a.employeeId === me.id) : [];
  const [selfAttId, setSelfAttId] = useState(myAttendance[0]?.id ?? '');
  const [selfOut, setSelfOut] = useState('17:15');
  const [selfReason, setSelfReason] = useState('');

  return (
    <div className="space-y-5">
      <OceanPanel className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
              پورتال سلف‌سرویس کارمند (اتصال صریح به حساب کاربری)
            </h3>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              {me
                ? `متصل به پرونده پرسنلی ${me.fullName} (${me.employeeCode}) — دسترسی صرفاً محدود به داده‌های مجاز خود کارمند.`
                : 'حساب کاربری فعلی در این فضای کاری به هیچ پرونده پرسنلی متصل نیست؛ دسترسی سلف‌سرویس به شکل امن غیرفعال است.'}
            </p>
          </div>
        </div>
        {myLedger && (
          <OceanStatusBadge
            tone="success"
            label={`مانده دفترکل مرخصی من: ${toPersianDigits(myLedger.availableDays)} روز`}
          />
        )}
      </OceanPanel>

      {me && myAttendance.length > 0 && (
        <OceanPanel className="p-4 space-y-2.5">
          <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">
            درخواست سلف‌سرویس اصلاح تردد من (فقط رکوردهای {me.fullName})
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <OceanSelect
              value={selfAttId || myAttendance[0].id}
              onValueChange={setSelfAttId}
              options={myAttendance.map((r) => ({ value: r.id, label: `${r.date} (${r.checkInTime ?? '—'} تا ${r.checkOutTime ?? '—'})` }))}
            />
            <OceanInput type="time" value={selfOut} onChange={(e) => setSelfOut(e.target.value)} />
            <OceanInput
              value={selfReason}
              onChange={(e) => setSelfReason(e.target.value)}
              placeholder="علت اصلاح تردد..."
            />
            <OceanButton
              size="sm"
              variant="primary"
              disabled={!selfReason.trim()}
              onClick={() => {
                const targetRec = myAttendance.find((r) => r.id === (selfAttId || myAttendance[0].id));
                if (!targetRec) return;
                const res = v2.submitAttendanceCorrection({
                  attendanceRecordId: targetRec.id,
                  requestedCheckIn: targetRec.checkInTime ?? '08:30',
                  requestedCheckOut: selfOut,
                  reason: selfReason,
                });
                if (res.ok) setSelfReason('');
              }}
            >
              ارسال درخواست اصلاح
            </OceanButton>
          </div>
        </OceanPanel>
      )}

      {/* Preserved Full v1 Self-Service & HR Requests Desk */}
      <HrmDeskAnalyticsTab hrm={v2.hrm} />
    </div>
  );
};

/* ==================== Group L: Comprehensive 18-Metric HR Reports (Section 34) ==================== */

export const HrmReportsSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const r = v2.reports;
  return (
    <div className="space-y-4">
      <OceanPanel className="p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-[#2563EB]" />
            گزارش‌ها و شاخص‌های رسمی منابع انسانی (Section 34 — بدون اعداد ساختگی)
          </h3>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            نامزدها و کارکنان خاتمه‌یافته از آمار فعال حذف شده‌اند؛ مرخصی تأییدنشده ({toPersianDigits(r.unapprovedLeaveDaysExcluded)} روز) و ارزیابی پیش‌نویس در آمار نهایی محاسبه نمی‌شوند.
          </p>
        </div>
        <OceanButton size="sm" variant="secondary" icon={<Download className="w-3.5 h-3.5" />} onClick={v2.exportHrmV2BackupJson}>
          خروجی JSON گزارش‌ها
        </OceanButton>
      </OceanPanel>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'جمعیت فعال (Active + On Leave)', value: `${toPersianDigits(r.activeHeadcount)} نفر` },
          { label: 'نرخ جابه‌جایی (Turnover)', value: r.turnoverRatePercent !== null ? `${toPersianDigits(r.turnoverRatePercent)}٪` : 'N/A' },
          { label: 'فرصت‌های شغلی باز', value: `${toPersianDigits(r.openVacanciesCount)} جایگاه` },
          { label: 'میانگین زمان استخدام', value: r.averageTimeToHireDays !== null ? `${toPersianDigits(r.averageTimeToHireDays)} روز` : 'بدون استخدام' },
          { label: 'نرخ پذیرش پیشنهاد همکاری', value: r.offersSummary.acceptanceRatePercent !== null ? `${toPersianDigits(r.offersSummary.acceptanceRatePercent)}٪` : 'N/A' },
          { label: 'تکمیل آغاز همکاری', value: r.onboardingCompletionRatePercent !== null ? `${toPersianDigits(r.onboardingCompletionRatePercent)}٪` : 'N/A' },
          { label: 'نرخ انطباق حضور', value: r.attendanceComplianceRatePercent !== null ? `${toPersianDigits(r.attendanceComplianceRatePercent)}٪` : 'N/A' },
          { label: 'ارسال تایم‌شیت / ساعت تأییدشده', value: `${r.timesheetSubmissionRatePercent !== null ? `${toPersianDigits(r.timesheetSubmissionRatePercent)}٪` : '—'} (${toPersianDigits(r.approvedTimesheetHoursTotal)} س)` },
          { label: 'مرخصی تأییدشده مصرفی', value: `${toPersianDigits(r.approvedLeaveDaysTotal)} روز کاری` },
          { label: 'انقضای قرارداد (۳۰ / ۶۰ / ۹۰ روز)', value: `${toPersianDigits(r.expiringContracts30d)} / ${toPersianDigits(r.expiringContracts60d)} / ${toPersianDigits(r.expiringContracts90d)}` },
          { label: 'نرخ تکمیل / میانگین عملکرد نهایی', value: `${r.reviewCompletionRatePercent !== null ? `${toPersianDigits(r.reviewCompletionRatePercent)}٪` : '—'} / ${r.finalizedReviewAvgScorePercent !== null ? `${toPersianDigits(r.finalizedReviewAvgScorePercent)}٪` : '—'}` },
          { label: 'تکمیل آموزش / پوشش مهارت تأییدشده', value: `${r.trainingCompletionRatePercent !== null ? `${toPersianDigits(r.trainingCompletionRatePercent)}٪` : '—'} / ${r.verifiedSkillCoveragePercent !== null ? `${toPersianDigits(r.verifiedSkillCoveragePercent)}٪` : '—'}` },
        ].map((kpi) => (
          <OceanPanel key={kpi.label} className="p-3.5">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">{kpi.label}</p>
            <p className="text-[17px] font-bold text-[var(--ocean-ink)] tabular-nums mt-1">{kpi.value}</p>
          </OceanPanel>
        ))}
      </div>

      {/* Breakdown Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-[12px]">
        <OceanPanel className="p-4 space-y-2">
          <h4 className="font-bold text-[var(--ocean-ink)]">توزیع جمعیت فعال به تفکیک واحد</h4>
          {r.headcountByDepartment.map((d) => (
            <div key={d.departmentId} className="flex items-center justify-between py-1.5 border-b border-[var(--ocean-border)] last:border-0">
              <span>{d.departmentName}</span>
              <span className="font-bold tabular-nums">{toPersianDigits(d.count)} نفر</span>
            </div>
          ))}
        </OceanPanel>

        <OceanPanel className="p-4 space-y-2">
          <h4 className="font-bold text-[var(--ocean-ink)]">توزیع به تفکیک نوع همکاری</h4>
          {r.headcountByEmploymentType.map((t) => (
            <div key={t.employmentType} className="flex items-center justify-between py-1.5 border-b border-[var(--ocean-border)] last:border-0">
              <span>{EMPLOYMENT_TYPE_LABELS[t.employmentType as keyof typeof EMPLOYMENT_TYPE_LABELS] ?? t.employmentType}</span>
              <span className="font-bold tabular-nums">{toPersianDigits(t.count)} نفر</span>
            </div>
          ))}
        </OceanPanel>

        <OceanPanel className="p-4 space-y-2">
          <h4 className="font-bold text-[var(--ocean-ink)]">قیف جذب و استخدام (Funnel)</h4>
          {r.recruitmentFunnel.map((f) => (
            <div key={f.stage} className="flex items-center justify-between py-1.5 border-b border-[var(--ocean-border)] last:border-0">
              <span>{f.stage}</span>
              <span className="font-bold tabular-nums">{toPersianDigits(f.count)} پرونده</span>
            </div>
          ))}
        </OceanPanel>
      </div>
    </div>
  );
};

/* ==================== Group M: HR Administration, Permissions, Schema v8 Migration & Audit ==================== */

export const HrmAdminSection: React.FC<{ v2: UseHrmV2Return }> = ({ v2 }) => {
  const cfg = v2.settingsConfig;
  const canConfig = v2.activePermission.canConfigureHrAdmin;
  const [prefix, setPrefix] = useState(cfg.employeeCodePrefix);
  const [cfKey, setCfKey] = useState('');
  const [cfLabel, setCfLabel] = useState('');
  const [cfType, setCfType] = useState<'text' | 'number' | 'date'>('text');
  const [cfConfidential, setCfConfidential] = useState(false);

  const handleAddCustomField = () => {
    const res = v2.addCustomEmployeeFieldDef({
      fieldKey: cfKey,
      label: cfLabel,
      fieldType: cfType,
      confidential: cfConfidential,
    });
    if (res.ok) {
      setCfKey('');
      setCfLabel('');
      setCfConfidential(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* HR Settings & Policies */}
        <OceanPanel className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <Settings2 className="w-4 h-4 text-[#2563EB]" />
              تنظیمات و قواعد عملیاتی منابع انسانی
            </h3>
            {!canConfig && <OceanStatusBadge tone="warning" label="فقط خواندنی برای این نقش" />}
          </div>
          <OceanField label="پیشوند کد پرسنلی فضای کاری">
            <div className="flex items-center gap-2">
              <OceanInput value={prefix} onChange={(e) => setPrefix(e.target.value)} disabled={!canConfig} />
              <OceanButton
                size="sm"
                variant="primary"
                disabled={!canConfig}
                onClick={() => v2.updateHrSettings({ employeeCodePrefix: prefix.trim().toUpperCase() || 'EMP' })}
              >
                ذخیره پیشوند
              </OceanButton>
            </div>
          </OceanField>

          <div className="space-y-2.5 pt-1 text-[12px]">
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--ocean-border)]">
              <span>مجاز بودن همپوشانی انتصاب اصلی سمت</span>
              <ToggleSwitch
                checked={cfg.allowOverlappingPrimaryAssignments}
                onChange={(next) => canConfig && v2.updateHrSettings({ allowOverlappingPrimaryAssignments: next })}
                ariaLabel="همپوشانی انتصاب اصلی"
              />
            </div>
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--ocean-border)]">
              <span>مجاز بودن همپوشانی قراردادهای فعال</span>
              <ToggleSwitch
                checked={cfg.allowOverlappingActiveContracts}
                onChange={(next) => canConfig && v2.updateHrSettings({ allowOverlappingActiveContracts: next })}
                ariaLabel="همپوشانی قراردادهای فعال"
              />
            </div>
          </div>
        </OceanPanel>

        {/* HR Permission Separation & Role Preview */}
        <OceanPanel className="p-4 space-y-3">
          <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-teal-600" />
            ماتریس مجوزها و تفکیک دایرکتوری عمومی از داده‌های محرمانه HR
          </h3>
          <OceanField label="نقش فعال در شبیه‌ساز دسترسی منابع انسانی">
            <OceanSelect
              value={cfg.activeActorRole}
              onValueChange={(val) =>
                v2.updateHrSettings({ activeActorRole: val as HRSettingsConfig['activeActorRole'] })
              }
              options={Object.entries(HR_ACTOR_ROLE_LABELS).map(([value, label]) => ({
                value,
                label,
              }))}
            />
          </OceanField>
          <div className="grid grid-cols-2 gap-2 text-[11.5px]">
            <div className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)]">
              دایرکتوری عمومی:{' '}
              <strong className="text-emerald-600">
                {v2.activePermission.canViewGeneralDirectory ? 'مجاز' : 'مسدود'}
              </strong>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)]">
              داده‌های محرمانه HR:{' '}
              <strong className={v2.activePermission.canViewConfidentialHrData ? 'text-emerald-600' : 'text-rose-600'}>
                {v2.activePermission.canViewConfidentialHrData ? 'مجاز' : 'محدودشده'}
              </strong>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)]">
              مدیریت قراردادها:{' '}
              <strong className={v2.activePermission.canManageContracts ? 'text-emerald-600' : 'text-rose-600'}>
                {v2.activePermission.canManageContracts ? 'مجاز' : 'محدودشده'}
              </strong>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)]">
              نهایی‌سازی ارزیابی:{' '}
              <strong className={v2.activePermission.canFinalizeReviews ? 'text-emerald-600' : 'text-rose-600'}>
                {v2.activePermission.canFinalizeReviews ? 'مجاز' : 'محدودشده'}
              </strong>
            </div>
          </div>
        </OceanPanel>
      </div>

      {/* Custom Employee Fields Builder (Sections 6 & 35) */}
      <OceanPanel className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">
              فیلدهای سفارشی پرونده کارمند (Custom Employee Fields)
            </h4>
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">
              فیلدهای محرمانه صرفاً برای نقش‌های دارای مجوز HR در صفحه پرونده ۳۶۰ درجه نمایش داده می‌شوند.
            </p>
          </div>
          <OceanStatusBadge tone="info" label={`${toPersianDigits(v2.customFieldDefs.length)} فیلد`} />
        </div>
        {canConfig && (
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
            <OceanInput
              value={cfKey}
              onChange={(e) => setCfKey(e.target.value)}
              placeholder="کلید انگلیسی (tshirt_size)"
            />
            <OceanInput
              value={cfLabel}
              onChange={(e) => setCfLabel(e.target.value)}
              placeholder="برچسب فارسی فیلد"
            />
            <OceanSelect
              value={cfType}
              onValueChange={(val) => setCfType(val as typeof cfType)}
              options={[
                { value: 'text', label: 'متن' },
                { value: 'number', label: 'عدد' },
                { value: 'date', label: 'تاریخ' },
              ]}
            />
            <div className="flex items-center gap-2 text-[11.5px]">
              <ToggleSwitch checked={cfConfidential} onChange={setCfConfidential} ariaLabel="فیلد محرمانه HR" />
              <span>محرمانه HR</span>
            </div>
            <OceanButton size="sm" variant="primary" onClick={handleAddCustomField} disabled={!cfKey.trim() || !cfLabel.trim()}>
              افزودن فیلد
            </OceanButton>
          </div>
        )}
        <div className="flex flex-wrap gap-2 text-[11.5px]">
          {v2.customFieldDefs.map((f) => (
            <div key={f.id} className="px-3 py-1.5 rounded-xl border border-[var(--ocean-border)] flex items-center gap-2">
              <span className="font-semibold text-[var(--ocean-ink)]">{f.label}</span>
              <span className="text-[var(--ocean-ink-muted)] font-mono text-[10.5px]">({f.fieldKey})</span>
              {f.confidential && <OceanStatusBadge tone="warning" label="محرمانه" />}
            </div>
          ))}
        </div>
      </OceanPanel>

      {/* Data Sync & Backup */}
      <OceanPanel className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              مدیریت و پشتیبان‌گیری داده‌های منابع انسانی
            </h4>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
              همگام‌سازی یکپارچه سوابق منابع انسانی و دریافت خروجی پشتیبان از پرونده‌ها و تنظیمات این فضای کاری.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <OceanButton
              size="sm"
              variant="secondary"
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={v2.reRunSchemaV8Migration}
            >
              همگام‌سازی داده‌ها
            </OceanButton>
            <OceanButton
              size="sm"
              variant="primary"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={v2.exportHrmV2BackupJson}
            >
              دریافت فایل پشتیبان
            </OceanButton>
          </div>
        </div>
        {v2.migrationReport && (
          <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-500/10 border border-emerald-300/50 text-[12px] flex flex-wrap gap-4 tabular-nums">
            <span className="flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4" /> نسخه {toPersianDigits(v2.migrationReport.fromSchemaVersion)} ←{' '}
              {toPersianDigits(v2.migrationReport.toSchemaVersion)}
            </span>
            <span>کارکنان محفوظ: {toPersianDigits(v2.migrationReport.preservedEmployees)}</span>
            <span>دفترکل مرخصی بازیابی‌شده: {toPersianDigits(v2.migrationReport.backfilledLeaveLedgerEntries)}</span>
            <span>تاریخ: {v2.migrationReport.migratedAt}</span>
          </div>
        )}
      </OceanPanel>

      {/* Structured HR Audit History */}
      <OceanPanel className="p-4 space-y-2.5">
        <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">
          گزارش ممیزی ساخت‌یافته منابع انسانی (بدون ثبت داده‌های حساس)
        </h4>
        <div className="space-y-1.5 max-h-60 overflow-y-auto text-[12px]">
          {v2.auditEventsV2.map((ev) => (
            <div
              key={ev.id}
              className="p-2.5 rounded-xl border border-[var(--ocean-border)] flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <span className="font-semibold text-[var(--ocean-ink)]">
                  [{ev.entityType}] {ev.action}
                </span>
                {ev.afterSummary && (
                  <span className="text-[var(--ocean-ink-muted)]"> — {ev.afterSummary}</span>
                )}
              </div>
              <span className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                {ev.actorName} ({ev.actorRole}) · {ev.createdAt}
              </span>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};
