import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  FileText,
  History,
  Inbox,
  Lock,
  Plus,
  ShieldCheck,
  Target,
  UserCheck,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import type { useHrm } from '../useHrm';
import { computeWeightedReviewScore } from '../rules';
import {
  DOCUMENT_VISIBILITY_LABELS,
  HR_REQUEST_STATUS_LABELS,
  HR_REQUEST_TYPE_LABELS,
  PROFICIENCY_LABELS,
  REVIEW_STATUS_LABELS,
  type HRRequestType,
  type ProficiencyLevel,
} from '../types';

type HrmState = ReturnType<typeof useHrm>;

export const HrmPerformanceTab: React.FC<{ hrm: HrmState }> = ({ hrm }) => {
  const activeEmps = hrm.employees.filter((e) => e.status !== 'archived' && e.status !== 'terminated');
  const activeCycle = hrm.reviewCycles[0];

  const [revEmpId, setRevEmpId] = useState(activeEmps[0]?.id ?? '');
  const [scoresMap, setScoresMap] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    activeCycle?.criteria.forEach((c) => {
      initial[c.id] = 4;
    });
    return initial;
  });
  const [managerSummary, setManagerSummary] = useState('');

  const [skillEmpId, setSkillEmpId] = useState(activeEmps[0]?.id ?? '');
  const [skillName, setSkillName] = useState('');
  const [skillLevel, setSkillLevel] = useState<ProficiencyLevel>('advanced');

  const liveScorePreview = useMemo(() => {
    if (!activeCycle) return null;
    const scoreItems = activeCycle.criteria.map((c) => ({
      criterionId: c.id,
      selfScore: null,
      managerScore: scoresMap[c.id] ?? 0,
      comment: '',
    }));
    return computeWeightedReviewScore(activeCycle.criteria, scoreItems);
  }, [activeCycle, scoresMap]);

  const handleCreateReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCycle) return;
    hrm.savePerformanceReview({
      cycleId: activeCycle.id,
      employeeId: revEmpId || activeEmps[0]?.id || '',
      scores: activeCycle.criteria.map((c) => ({
        criterionId: c.id,
        selfScore: null,
        managerScore: scoresMap[c.id] ?? 0,
        comment: '',
      })),
      selfSummary: '',
      managerSummary: managerSummary.trim() || 'ارزیابی دوره‌ای ثبت‌شده توسط مدیر',
      developmentPlanNote: 'ادامه مسیر توسعه مهارت‌های کلیدی',
      status: 'released',
    });
    setManagerSummary('');
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) return;
    hrm.addEmployeeSkillOrTraining('skill', {
      employeeId: skillEmpId || activeEmps[0]?.id || '',
      skillName,
      category: 'تخصصی',
      level: skillLevel,
    });
    setSkillName('');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        {/* Weighted Performance Review Evaluator */}
        <OceanPanel className="space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-[var(--ocean-border-subtle)]">
            <div>
              <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" />
                ارزیابی عملکرد وزن‌دار ({activeCycle?.name ?? 'چرخه فعال'})
              </h3>
              <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                محاسبه دقیق امتیاز وزنی بر اساس معیارهای چرخه ارزیابی و انتشار شفاف برای کارمند.
              </p>
            </div>
            <span className="text-[14px] font-bold text-[#2563EB] bg-blue-50 dark:bg-blue-500/15 px-3 py-1 rounded-xl tabular-nums">
              {liveScorePreview !== null ? `${toPersianDigits(liveScorePreview)}٪` : '—'}
            </span>
          </div>

          {activeCycle && (
            <form onSubmit={handleCreateReview} className="space-y-3">
              <OceanField label="کارمند تحت ارزیابی">
                <OceanSelect value={revEmpId} onChange={(e) => setRevEmpId(e.target.value)}>
                  {activeEmps.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName} ({e.employeeCode})
                    </option>
                  ))}
                </OceanSelect>
              </OceanField>

              <div className="space-y-2">
                {activeCycle.criteria.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl bg-[var(--ocean-surface-muted)] p-2.5 flex items-center justify-between gap-3 text-[12px]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--ocean-ink)]">{c.title}</p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                        وزن: {toPersianDigits(c.weightPercent)}٪ · سقف امتیاز: {toPersianDigits(c.maxScore)}
                      </p>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={c.maxScore}
                      step={0.5}
                      dir="ltr"
                      aria-label={`امتیاز ${c.title}`}
                      value={scoresMap[c.id] ?? 0}
                      onChange={(e) =>
                        setScoresMap((prev) => ({ ...prev, [c.id]: Number(e.target.value) }))
                      }
                      className="w-20 h-8 rounded-lg border border-[var(--ocean-border)] bg-[var(--tadbir-glass-surface)] px-2 text-center text-[12.5px] font-semibold"
                    />
                  </div>
                ))}
              </div>

              <OceanField label="جمع‌بندی مدیر">
                <OceanTextarea
                  rows={2}
                  value={managerSummary}
                  onChange={(e) => setManagerSummary(e.target.value)}
                  placeholder="نقاط قوت و برنامه توسعه دوره بعدی..."
                />
              </OceanField>

              <div className="flex justify-end">
                <OceanButton type="submit" size="sm" variant="primary">
                  نهایی‌سازی و انتشار ارزیابی
                </OceanButton>
              </div>
            </form>
          )}

          <div className="space-y-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
            {hrm.performanceReviews.map((rev) => {
              const emp = hrm.employees.find((e) => e.id === rev.employeeId);
              return (
                <div
                  key={rev.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-3 flex items-center justify-between gap-2 text-[12px]"
                >
                  <div>
                    <p className="font-bold text-[var(--ocean-ink)]">{emp?.fullName ?? '—'}</p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">{rev.managerSummary}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-[#2563EB] tabular-nums">
                      {rev.weightedScorePercent !== null ? `${toPersianDigits(rev.weightedScorePercent)}٪` : 'N/A'}
                    </span>
                    <OceanStatusBadge tone="success" label={REVIEW_STATUS_LABELS[rev.status]} />
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        {/* Employee Goals + Skills & Trainings */}
        <div className="space-y-5">
          <OceanPanel className="space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
              <Target className="w-4 h-4 text-[#2563EB]" />
              اهداف فردی متصل به اهداف فضای کاری ({toPersianDigits(hrm.employeeGoals.length)})
            </h3>
            {hrm.employeeGoals.map((g) => {
              const emp = hrm.employees.find((e) => e.id === g.employeeId);
              return (
                <div
                  key={g.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-[var(--ocean-ink)]">{g.title}</span>
                    <span className="text-[12px] font-bold text-[#2563EB] tabular-nums">
                      {toPersianDigits(g.progressPercent)}٪
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                    {emp?.fullName ?? '—'} · دوره: {g.periodLabel}
                    {g.linkedWorkspaceGoalRef ? ` · مرجع هدف فضا: ${g.linkedWorkspaceGoalRef}` : ''}
                  </p>
                </div>
              );
            })}
          </OceanPanel>

          <OceanPanel className="space-y-3.5">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
              <BookOpen className="w-4 h-4 text-violet-600" />
              مهارت‌ها، آموزش‌ها و گواهینامه‌ها (اتصال آتی LMS)
            </h3>

            <form onSubmit={handleAddSkill} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
              <OceanField label="کارمند">
                <OceanSelect value={skillEmpId} onChange={(e) => setSkillEmpId(e.target.value)}>
                  {activeEmps.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName}
                    </option>
                  ))}
                </OceanSelect>
              </OceanField>
              <OceanField label="نام مهارت">
                <OceanInput
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder="مثلاً مدیریت محصول"
                />
              </OceanField>
              <OceanField label="سطح تسلط">
                <OceanSelect
                  value={skillLevel}
                  onChange={(e) => setSkillLevel(e.target.value as ProficiencyLevel)}
                >
                  {(Object.keys(PROFICIENCY_LABELS) as ProficiencyLevel[]).map((lv) => (
                    <option key={lv} value={lv}>
                      {PROFICIENCY_LABELS[lv]}
                    </option>
                  ))}
                </OceanSelect>
              </OceanField>
              <OceanButton type="submit" size="sm" variant="secondary" icon={<Plus className="w-3.5 h-3.5" />}>
                ثبت مهارت
              </OceanButton>
            </form>

            <div className="space-y-2">
              {hrm.trainings.map((tr) => {
                const emp = hrm.employees.find((e) => e.id === tr.employeeId);
                return (
                  <div
                    key={tr.id}
                    className="rounded-xl bg-[var(--ocean-surface-muted)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]"
                  >
                    <div>
                      <p className="font-semibold text-[var(--ocean-ink)]">{tr.title}</p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                        {emp?.fullName ?? '—'} · {tr.providerLabel}
                        {tr.expiresAt ? ` · اعتبار تا ${tr.expiresAt}` : ''}
                      </p>
                    </div>
                    {tr.futureLmsCourseRef && (
                      <span dir="ltr" className="text-[10.5px] font-mono text-[#2563EB]">
                        {tr.futureLmsCourseRef}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </OceanPanel>
        </div>
      </div>
    </div>
  );
};

export const HrmDeskAnalyticsTab: React.FC<{ hrm: HrmState }> = ({ hrm }) => {
  const activeEmps = hrm.employees.filter((e) => e.status !== 'archived' && e.status !== 'terminated');
  const [reqEmpId, setReqEmpId] = useState(activeEmps[0]?.id ?? '');
  const [reqType, setReqType] = useState<HRRequestType>('equipment_request');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDetails, setReqDetails] = useState('');

  const handleCreateReq = (e: React.FormEvent) => {
    e.preventDefault();
    const res = hrm.createHrRequest({
      employeeId: reqEmpId || activeEmps[0]?.id || '',
      type: reqType,
      title: reqTitle,
      details: reqDetails,
      priority: 'normal',
      linkedWorkflowRef: `wf://hr-${reqType}`,
    });
    if (res.ok) {
      setReqTitle('');
      setReqDetails('');
    }
  };

  const selfEmp = hrm.selfServiceEmployee;
  const selfDocs = selfEmp
    ? hrm.documents.filter(
        (d) => d.employeeId === selfEmp.id && d.visibility === 'employee_self_and_hr'
      )
    : [];
  const selfLeaves = selfEmp ? hrm.leaveRequests.filter((l) => l.employeeId === selfEmp.id) : [];

  const a = hrm.analytics;

  return (
    <div className="space-y-5">
      {/* Employee Self-Service Scoped Card */}
      <OceanPanel className="space-y-3 border-r-4 border-r-teal-500">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-teal-600" />
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
              پورتال سلف‌سرویس کارمند (محدود به حساب متصل فعلی: {hrm.currentUser.fullName})
            </h3>
          </div>
          <OceanStatusBadge
            tone={selfEmp ? 'success' : 'neutral'}
            label={selfEmp ? `متصل به پرونده ${selfEmp.employeeCode}` : 'پرونده متصلی در این فضا نیست'}
          />
        </div>

        {selfEmp ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[12px]">
            <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-1">
              <p className="text-[var(--ocean-ink-muted)]">پرونده شخصی شما</p>
              <Link
                to={`/hrm/employees/${selfEmp.id}`}
                className="font-bold text-[#2563EB] hover:underline block"
              >
                {selfEmp.fullName} ({selfEmp.employeeCode})
              </Link>
              <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                دسترسی ایزوله: پرونده سایر کارکنان در نمای سلف‌سرویس نمایش داده نمی‌شود.
              </p>
            </div>
            <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-1">
              <p className="text-[var(--ocean-ink-muted)]">درخواست‌های مرخصی شما</p>
              <p className="text-[15px] font-bold text-[var(--ocean-ink)] tabular-nums">
                {toPersianDigits(selfLeaves.length)} مورد ثبت‌شده
              </p>
            </div>
            <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-1">
              <p className="text-[var(--ocean-ink-muted)]">اسناد قابل مشاهده برای شما</p>
              <p className="text-[15px] font-bold text-[var(--ocean-ink)] tabular-nums">
                {toPersianDigits(selfDocs.length)} سند مجاز
              </p>
            </div>
          </div>
        ) : (
          <p className="text-[12px] text-[var(--ocean-ink-muted)] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            حساب کاربری شما به هیچ پرونده کارمندی در این فضای کاری متصل نشده است؛ بنابراین اطلاعات سایر کارکنان در سلف‌سرویس در دسترس نیست.
          </p>
        )}
      </OceanPanel>

      {/* HRM Analytics Dashboard */}
      <OceanPanel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#2563EB]" />
            تحلیل و گزارش‌های منابع انسانی فضای «{hrm.activeWorkspace.name}»
          </h3>
          <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            شمارش کارکنان فعال شامل خاتمه‌یافته، بایگانی و نامزد نمی‌شود · مخرج صفر = N/A
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">نرخ تبدیل جذب به استخدام</p>
            <p className="text-[18px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
              {a.hireConversionRatePercent !== null ? `${toPersianDigits(a.hireConversionRatePercent)}٪` : 'N/A'}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">میانگین کارکرد روزانه (دقیقه)</p>
            <p className="text-[18px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
              {a.averageAttendanceMinutes !== null ? toPersianDigits(a.averageAttendanceMinutes) : 'N/A'}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">میانگین امتیاز وزنی عملکرد</p>
            <p className="text-[18px] font-bold text-[#2563EB] tabular-nums mt-0.5">
              {a.averagePerformanceScorePercent !== null
                ? `${toPersianDigits(a.averagePerformanceScorePercent)}٪`
                : 'N/A'}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3">
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">مجموع تایم‌شیت تأییدشده (ساعت)</p>
            <p className="text-[18px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
              {toPersianDigits(a.totalApprovedTimesheetHours)} ساعت
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {a.departmentHeadcounts.map((item) => (
            <span
              key={item.departmentId}
              className="px-3 py-1.5 rounded-xl border border-[var(--ocean-border-subtle)] text-[12px] text-[var(--ocean-ink)]"
            >
              {item.departmentName}: <strong>{toPersianDigits(item.activeCount)} نفر فعال</strong>
            </span>
          ))}
        </div>
      </OceanPanel>

      {/* HR Requests & Documents + Activity Log */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <OceanPanel className="space-y-4">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
            <Inbox className="w-4 h-4 text-[#2563EB]" />
            درخواست‌ها و تأییدیه‌های منابع انسانی ({toPersianDigits(hrm.hrRequests.length)})
          </h3>

          <form onSubmit={handleCreateReq} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <OceanField label="کارمند">
                <OceanSelect value={reqEmpId} onChange={(e) => setReqEmpId(e.target.value)}>
                  {activeEmps.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName}
                    </option>
                  ))}
                </OceanSelect>
              </OceanField>
              <OceanField label="نوع درخواست">
                <OceanSelect value={reqType} onChange={(e) => setReqType(e.target.value as HRRequestType)}>
                  {(Object.keys(HR_REQUEST_TYPE_LABELS) as HRRequestType[]).map((k) => (
                    <option key={k} value={k}>
                      {HR_REQUEST_TYPE_LABELS[k]}
                    </option>
                  ))}
                </OceanSelect>
              </OceanField>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <OceanField label="عنوان درخواست" required>
                <OceanInput
                  value={reqTitle}
                  onChange={(e) => setReqTitle(e.target.value)}
                  placeholder="مثلاً درخواست کیبورد ارگونومیک"
                />
              </OceanField>
              <OceanField label="شرح">
                <OceanInput
                  value={reqDetails}
                  onChange={(e) => setReqDetails(e.target.value)}
                  placeholder="توضیحات تکمیلی..."
                />
              </OceanField>
              <OceanButton type="submit" size="sm" variant="primary">
                ثبت درخواست
              </OceanButton>
            </div>
          </form>

          <div className="space-y-2">
            {hrm.hrRequests.map((req) => {
              const emp = hrm.employees.find((e) => e.id === req.employeeId);
              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--ocean-ink)] truncate">{req.title}</p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                      {emp?.fullName ?? '—'} · {HR_REQUEST_TYPE_LABELS[req.type]}
                      {req.linkedWorkflowRef ? ` · ${req.linkedWorkflowRef}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <OceanStatusBadge
                      tone={req.status === 'approved' ? 'success' : req.status === 'rejected' ? 'danger' : 'info'}
                      label={HR_REQUEST_STATUS_LABELS[req.status]}
                    />
                    {(req.status === 'open' || req.status === 'in_review') && (
                      <>
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          onClick={() => hrm.decideHrRequest(req.id, 'approved')}
                        >
                          تأیید
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="ghost"
                          onClick={() => hrm.decideHrRequest(req.id, 'rejected')}
                        >
                          رد
                        </OceanButton>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        <div className="space-y-5">
          <OceanPanel className="space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
              <FileText className="w-4 h-4 text-violet-600" />
              اسناد پرسنلی فضای کاری ({toPersianDigits(hrm.documents.length)})
            </h3>
            <div className="space-y-2">
              {hrm.documents.map((doc) => {
                const emp = hrm.employees.find((e) => e.id === doc.employeeId);
                return (
                  <div
                    key={doc.id}
                    className="rounded-xl border border-[var(--ocean-border-subtle)] p-2.5 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--ocean-ink)] truncate">
                        {doc.title} — {emp?.fullName ?? '—'}
                      </p>
                      <p dir="ltr" className="text-[11px] font-mono text-[var(--ocean-ink-muted)] truncate">
                        {doc.damAssetRef}
                      </p>
                    </div>
                    <OceanStatusBadge tone="neutral" label={DOCUMENT_VISIBILITY_LABELS[doc.visibility]} />
                  </div>
                );
              })}
            </div>
          </OceanPanel>

          <OceanPanel className="space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
              <History className="w-4 h-4 text-[#2563EB]" />
              تاریخچه وقایع منابع انسانی ({toPersianDigits(hrm.activityHistory.length)})
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {hrm.activityHistory.slice(0, 12).map((act) => (
                <div
                  key={act.id}
                  className="rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2 text-[12px] flex items-center justify-between gap-2"
                >
                  <span className="text-[var(--ocean-ink)]">{act.summary}</span>
                  <span dir="ltr" className="text-[11px] text-[var(--ocean-ink-muted)] shrink-0 tabular-nums">
                    {act.createdAt}
                  </span>
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-[var(--ocean-surface-muted)] px-4 py-3 text-[11.5px] text-[var(--ocean-ink-muted)] flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          مرز حقوق و دستمزد: این ماژول فاقد محاسبات قانونی مالیات، بیمه، کسورات و پرداخت بانکی است و صرفاً خلاصه نمایشی جبران خدمات و گزارش‌های عملیاتی منابع انسانی را نگهداری می‌کند.
        </span>
      </div>
    </div>
  );
};
