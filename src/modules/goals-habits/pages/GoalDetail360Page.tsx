import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Flame,
  GitBranch,
  History,
  Link2,
  Milestone,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
  OceanTextarea,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { Checkbox } from '../../../components/ui/Checkbox';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { formatIsoAsJalaliLabel } from '../../../domain/jalali';
import { computeKeyResultProgress } from '../engine';
import {
  GOAL_HEALTH_LABELS,
  GOAL_PRIORITY_LABELS,
  GOAL_PROGRESS_METHOD_LABELS,
  GOAL_STATUS_LABELS,
  GOAL_TYPE_LABELS,
  KR_DIRECTION_LABELS,
  KR_METRIC_TYPE_LABELS,
  KR_SOURCE_LABELS,
  type ConfidenceLevel,
  type Goal,
  type GoalAlignmentType,
  type GoalContributorRole,
  type GoalReviewType,
  type KeyResultDirection,
  type KeyResultMeasurementSource,
  type KeyResultMetricType,
} from '../types';
import { DEMO_VIEWERS, useGoalsHabits } from '../useGoalsHabits';
import { GoalsNavHeader } from '../components/GoalsNavHeader';

function healthTone(health: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (health === 'on_track' || health === 'completed') return 'success';
  if (health === 'at_risk') return 'warning';
  if (health === 'off_track') return 'danger';
  return 'neutral';
}

function statusTone(status: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'active') return 'info';
  if (status === 'completed') return 'success';
  if (status === 'paused' || status === 'planned') return 'warning';
  if (status === 'not_achieved' || status === 'cancelled') return 'danger';
  return 'neutral';
}

export const GoalDetail360Page: React.FC = () => {
  const { goalId } = useParams<{ goalId: string }>();
  const navigate = useNavigate();
  const gh = useGoalsHabits();

  const goal = useMemo(
    () => gh.visibleGoals.find((g) => g.id === goalId) ?? null,
    [gh.visibleGoals, goalId]
  );

  const [activeTab, setActiveTab] = useState<'krs' | 'checkins' | 'milestones' | 'alignment' | 'reviews'>('krs');

  // New KR form
  const [krTitle, setKrTitle] = useState('');
  const [krMetricType, setKrMetricType] = useState<KeyResultMetricType>('number');
  const [krDirection, setKrDirection] = useState<KeyResultDirection>('increase');
  const [krStart, setKrStart] = useState('0');
  const [krTarget, setKrTarget] = useState('100');
  const [krUnit, setKrUnit] = useState('واحد');
  const [krWeight, setKrWeight] = useState('25');
  const [krSource, setKrSource] = useState<KeyResultMeasurementSource>('manual');

  // Measurement form state per KR
  const [measureKrId, setMeasureKrId] = useState<string | null>(null);
  const [measureValue, setMeasureValue] = useState('');
  const [measureComment, setMeasureComment] = useState('');
  const [measureEvidence, setMeasureEvidence] = useState('');

  // Check-in form
  const [ciSummary, setCiSummary] = useState('');
  const [ciConfidence, setCiConfidence] = useState<ConfidenceLevel>('high');
  const [ciBlockers, setCiBlockers] = useState('');
  const [ciNextActions, setCiNextActions] = useState('');

  // Milestone form
  const [msTitle, setMsTitle] = useState('');
  const [msTargetAt, setMsTargetAt] = useState(gh.goalDemoDate);
  const [msWeight, setMsWeight] = useState('25');
  const [msDependsOn, setMsDependsOn] = useState('');

  // Initiative form
  const [initTitle, setInitTitle] = useState('');
  const [initDesc, setInitDesc] = useState('');
  const [initProjectId, setInitProjectId] = useState('');
  const [initStartsAt, setInitStartsAt] = useState(gh.goalDemoDate);
  const [initEndsAt, setInitEndsAt] = useState(gh.goalDemoDate);

  // Alignment form
  const [alignTargetId, setAlignTargetId] = useState('');
  const [alignType, setAlignType] = useState<GoalAlignmentType>('supports');
  const [alignWeight, setAlignWeight] = useState('1');

  // Contributor form
  const [contribUserId, setContribUserId] = useState(DEMO_VIEWERS[1].userId);
  const [contribRole, setContribRole] = useState<GoalContributorRole>('contributor');

  // Habit Link form
  const [linkHabitId, setLinkHabitId] = useState('');
  const [linkKrId, setLinkKrId] = useState('');
  const [linkAggMode, setLinkAggMode] = useState<'sum_duration_hours' | 'sum_quantity' | 'count_completions'>('sum_duration_hours');

  // Review form
  const [revType, setRevType] = useState<GoalReviewType>('manager');
  const [revScore, setRevScore] = useState('80');
  const [revAssessment, setRevAssessment] = useState('');
  const [revComments, setRevComments] = useState('');
  const [revFinalize, setRevFinalize] = useState(false);
  const [revWorkflow, setRevWorkflow] = useState(true);

  if (!goal) {
    return (
      <PageSurface className="space-y-4">
        <GoalsNavHeader
          title="هدف مورد نظر یافت نشد"
          subtitle="این هدف ممکن است خصوصی باشد یا متعلق به فضای کاری دیگری باشد."
          demoDate={gh.goalDemoDate}
          onChangeDemoDate={gh.setGoalDemoClock}
        />
        <OceanPanel className="py-10 text-center space-y-3">
          <p className="text-[14px] font-semibold text-[var(--ocean-ink)]">دسترسی به این هدف امکان‌پذیر نیست</p>
          <OceanButton variant="primary" size="sm" onClick={() => navigate('/goals')}>
            بازگشت به مدیریت اهداف
          </OceanButton>
        </OceanPanel>
      </PageSurface>
    );
  }

  const metrics = gh.goalMetricsMap[goal.id];
  const cycle = gh.wsCycles.find((c) => c.id === goal.cycleId) ?? null;
  const krs = gh.wsKeyResults.filter((k) => k.objectiveGoalId === goal.id);
  const progressHistory = gh.wsProgressEntries
    .filter((p) => p.goalId === goal.id)
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const checkIns = gh.wsCheckIns
    .filter((c) => c.goalId === goal.id)
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
  const milestones = gh.wsMilestones
    .filter((m) => m.goalId === goal.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const initiatives = gh.wsInitiatives.filter((i) => i.goalId === goal.id);
  const reviews = gh.wsReviews.filter((r) => r.goalId === goal.id);
  const contributors = gh.wsContributors.filter((c) => c.goalId === goal.id);
  const alignments = gh.wsAlignments.filter((a) => a.sourceGoalId === goal.id || a.targetGoalId === goal.id);
  const habitLinks = gh.wsGoalHabitLinks.filter((l) => l.goalId === goal.id);
  const auditEvents = gh.wsGoalAudit.filter((a) => a.goalId === goal.id);
  const wsProjects = (gh.repo.pmProjects ?? []).filter((p) => p.workspaceId === gh.wsId);
  const linkedHrmGoal = goal.linkedHrmGoalId
    ? (gh.repo.hrmEmployeeGoals ?? []).find((h) => h.id === goal.linkedHrmGoalId)
    : null;

  return (
    <PageSurface className="space-y-5">
      <GoalsNavHeader
        title={`${goal.goalCode} · ${goal.title}`}
        subtitle={goal.description || 'فضای کاری ۳۶۰ درجه هدف، نتایج کلیدی، چک‌این‌ها، نقاط عطف و هم‌راستایی'}
        demoDate={gh.goalDemoDate}
        onChangeDemoDate={gh.setGoalDemoClock}
        actions={
          <OceanButton
            size="sm"
            variant="secondary"
            icon={<ArrowRight className="w-3.5 h-3.5" />}
            onClick={() => navigate('/goals')}
          >
            بازگشت به اهداف
          </OceanButton>
        }
      />

      {/* Top Executive Strip — Status vs Health strictly separated */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <OceanPanel className="space-y-1.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">پیشرفت محاسبه‌شده ({GOAL_PROGRESS_METHOD_LABELS[goal.progressMethod]})</p>
          <div className="flex items-baseline gap-2">
            <span className="text-[24px] font-bold text-[var(--ocean-ink)] tabular-nums">
              {metrics?.progressPercent !== null && metrics?.progressPercent !== undefined
                ? `${toPersianDigits(metrics.progressPercent)}٪`
                : 'نامشخص'}
            </span>
            {metrics?.rawPercent !== null && metrics?.rawPercent !== undefined && metrics.rawPercent > 100 && (
              <span className="text-[12px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                (خام: {toPersianDigits(metrics.rawPercent)}٪)
              </span>
            )}
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full bg-[var(--ocean-primary)] transition-all"
              style={{ width: `${Math.min(100, Math.max(0, metrics?.progressPercent ?? 0))}%` }}
            />
          </div>
        </OceanPanel>

        <OceanPanel className="space-y-2">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">وضعیت چرخه حیات (Lifecycle Status)</p>
          <div className="flex items-center justify-between gap-2">
            <OceanStatusBadge tone={statusTone(goal.status)} label={GOAL_STATUS_LABELS[goal.status]} />
            <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">اولویت: {GOAL_PRIORITY_LABELS[goal.priority]}</span>
          </div>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            نوع: {GOAL_TYPE_LABELS[goal.goalType]} {goal.isOkrObjective ? '· Objective (OKR)' : ''}
          </p>
        </OceanPanel>

        <OceanPanel className="space-y-2">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">سلامت مستقل هدف (Goal Health)</p>
          <div className="flex items-center justify-between gap-2">
            <OceanStatusBadge
              tone={healthTone(metrics?.health.health ?? 'unknown')}
              label={GOAL_HEALTH_LABELS[metrics?.health.health ?? 'unknown']}
            />
            {metrics?.health.staleCheckIn && (
              <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">چک‌این معوق</span>
            )}
          </div>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] line-clamp-2">
            {metrics?.health.reasons[0] ?? 'در انتظار داده‌های اندازه‌گیری'}
          </p>
        </OceanPanel>

        <OceanPanel className="space-y-1.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">بازه زمانی و مالکیت</p>
          <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">{goal.responsibleUserName}</p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums">
            {toPersianDigits(formatIsoAsJalaliLabel(goal.startsAt))} تا {toPersianDigits(formatIsoAsJalaliLabel(goal.targetAt))}
          </p>
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">
            {cycle ? `چرخه: ${cycle.name}` : 'بدون چرخه OKR'}
            {linkedHrmGoal ? ' · متصل به HRM' : ''}
          </p>
        </OceanPanel>
      </div>

      {/* Lifecycle Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border-subtle)]">
        <div className="flex flex-wrap items-center gap-2">
          {goal.status !== 'active' && (
            <OceanButton
              size="sm"
              variant="primary"
              icon={<PlayCircle className="w-3.5 h-3.5" />}
              onClick={() => gh.transitionGoalStatus(goal.id, 'active')}
            >
              فعال‌سازی هدف
            </OceanButton>
          )}
          {goal.status === 'active' && (
            <>
              <OceanButton
                size="sm"
                variant="primary"
                icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                onClick={() => gh.transitionGoalStatus(goal.id, 'completed', 'تأیید تحقق هدف در میز ۳۶۰ درجه')}
              >
                ثبت تکمیل هدف
              </OceanButton>
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<PauseCircle className="w-3.5 h-3.5" />}
                onClick={() => gh.transitionGoalStatus(goal.id, 'paused')}
              >
                توقف موقت
              </OceanButton>
            </>
          )}
          <OceanButton
            size="sm"
            variant="secondary"
            icon={<Copy className="w-3.5 h-3.5" />}
            onClick={() => gh.duplicateGoal(goal.id)}
          >
            کپی ساختار (بدون سوابق قبلی)
          </OceanButton>
        </div>

        <div className="flex items-center gap-2 text-[11.5px] text-[var(--ocean-ink-muted)]">
          <span>روش محاسبه:</span>
          <div className="w-48">
            <CustomSelect
              value={goal.progressMethod}
              onChange={(val) =>
                gh.updateGoalFields(goal.id, { progressMethod: val as Goal['progressMethod'] })
              }
              options={Object.entries(GOAL_PROGRESS_METHOD_LABELS).map(([k, v]) => ({ value: k, label: v }))}
            />
          </div>
        </div>
      </div>

      <OceanSegmentedTabs
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
        tabs={[
          { id: 'krs', label: 'نتایج کلیدی (KR) و اندازه‌گیری', count: krs.length },
          { id: 'checkins', label: 'چک‌این و اعتماد', count: checkIns.length },
          { id: 'milestones', label: 'نقاط عطف و ابتکارات', count: milestones.length + initiatives.length },
          { id: 'alignment', label: 'هم‌راستایی، تیم و عادت‌ها', count: alignments.length + habitLinks.length },
          { id: 'reviews', label: 'بازبینی، گردش‌کار و ممیزی', count: reviews.length },
        ]}
      />

      {/* TAB 1: KEY RESULTS & MEASUREMENTS */}
      {activeTab === 'krs' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 space-y-3.5">
            {krs.length === 0 ? (
              <OceanPanel className="py-8 text-center text-[13px] text-[var(--ocean-ink-muted)]">
                هنوز نتیجه کلیدی (KR) برای این هدف ثبت نشده است. از فرم کنار می‌توانید KR دستی یا متصل به ماژول‌ها بسازید.
              </OceanPanel>
            ) : (
              krs.map((kr) => {
                const calc = computeKeyResultProgress(kr);
                const isDerived = kr.measurementSource !== 'manual' && kr.measurementSource !== 'evidence';
                return (
                  <OceanPanel key={kr.id} className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-[11.5px] text-[var(--ocean-ink-muted)]">
                          <span className="font-mono font-semibold text-[var(--ocean-primary)]">{kr.keyResultCode}</span>
                          <span>·</span>
                          <span>وزن: {toPersianDigits(kr.weight)}</span>
                          <span>·</span>
                          <span>{KR_DIRECTION_LABELS[kr.direction]}</span>
                        </div>
                        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">{kr.title}</h3>
                        <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                          منبع داده: {KR_SOURCE_LABELS[kr.measurementSource]} · مسئول: {kr.responsibleUserName}
                        </p>
                      </div>
                      <div className="text-left shrink-0">
                        <p className="text-[18px] font-bold text-[var(--ocean-ink)] tabular-nums">
                          {calc.isUnknown ? 'نامشخص' : `${toPersianDigits(calc.progressPercent ?? 0)}٪`}
                        </p>
                        <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                          مبنا: {toPersianDigits(kr.startValue)} ← فعلی:{' '}
                          <strong className="text-[var(--ocean-ink)]">
                            {kr.currentValue === null ? 'ثبت‌نشده' : toPersianDigits(kr.currentValue)}
                          </strong>{' '}
                          → هدف: {toPersianDigits(kr.targetValue)} {kr.unit}
                        </p>
                      </div>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, calc.progressPercent ?? 0))}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">{calc.reason ?? ''}</span>
                      <div className="flex items-center gap-2">
                        {isDerived && (
                          <OceanButton
                            size="sm"
                            variant="secondary"
                            icon={<RefreshCw className="w-3.5 h-3.5" />}
                            onClick={() => gh.syncDerivedKeyResult(kr.id)}
                          >
                            همگام‌سازی زنده از ماژول منبع
                          </OceanButton>
                        )}
                        <OceanButton
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            setMeasureKrId(measureKrId === kr.id ? null : kr.id);
                            setMeasureValue(kr.currentValue !== null ? String(kr.currentValue) : String(kr.startValue));
                            setMeasureComment('');
                            setMeasureEvidence('');
                          }}
                        >
                          ثبت اندازه‌گیری
                        </OceanButton>
                      </div>
                    </div>

                    {measureKrId === kr.id && (
                      <div className="pt-3 border-t border-[var(--ocean-border-subtle)] grid grid-cols-1 md:grid-cols-3 gap-3">
                        <OceanField label={`مقدار جدید (${kr.unit || 'عدد'})`}>
                          <OceanInput
                            type="number"
                            value={measureValue}
                            onChange={(e) => setMeasureValue(e.target.value)}
                          />
                        </OceanField>
                        <OceanField label="شرح اندازه‌گیری">
                          <OceanInput
                            value={measureComment}
                            onChange={(e) => setMeasureComment(e.target.value)}
                            placeholder="مثلاً گزارش پایان ماه"
                          />
                        </OceanField>
                        <OceanField label="مرجع مدرک (اختیاری)">
                          <OceanInput
                            value={measureEvidence}
                            onChange={(e) => setMeasureEvidence(e.target.value)}
                            placeholder="لینک یا کد سند"
                          />
                        </OceanField>
                        <div className="md:col-span-3 flex justify-end gap-2">
                          <OceanButton size="sm" variant="secondary" onClick={() => setMeasureKrId(null)}>
                            انصراف
                          </OceanButton>
                          <OceanButton
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              const num = Number(measureValue);
                              if (!Number.isFinite(num)) return;
                              const res = gh.recordKeyResultMeasurement({
                                keyResultId: kr.id,
                                newValue: num,
                                comment: measureComment,
                                evidenceRef: measureEvidence,
                              });
                              if (res.ok) setMeasureKrId(null);
                            }}
                          >
                            ذخیره اندازه‌گیری
                          </OceanButton>
                        </div>
                      </div>
                    )}
                  </OceanPanel>
                );
              })
            )}

            {/* Historical Progress Entries */}
            <OceanPanel className="space-y-3">
              <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                <History className="w-4 h-4 text-[var(--ocean-primary)]" />
                <span>تاریخچه ثبت‌های اندازه‌گیری ({toPersianDigits(progressHistory.length)})</span>
              </h3>
              {progressHistory.length === 0 ? (
                <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">هنوز سابقه‌ای ثبت نشده است.</p>
              ) : (
                <div className="divide-y divide-[var(--ocean-border-subtle)]">
                  {progressHistory.slice(0, 12).map((entry) => {
                    const kr = krs.find((k) => k.id === entry.keyResultId);
                    return (
                      <div key={entry.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--ocean-ink)]">
                            {kr ? `${kr.keyResultCode} · ${kr.title}` : 'پیشرفت هدف'}
                          </p>
                          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                            {entry.comment} · ثبت توسط {entry.recordedByName}
                            {entry.evidenceRef ? ` · مدرک: ${entry.evidenceRef}` : ''}
                          </p>
                        </div>
                        <div className="text-left shrink-0 tabular-nums">
                          <p className="font-bold text-[var(--ocean-ink)]">
                            {entry.previousValue === null ? '—' : toPersianDigits(entry.previousValue)} ←{' '}
                            {toPersianDigits(entry.newValue)}
                            {entry.progressPercent !== null ? ` (${toPersianDigits(entry.progressPercent)}٪)` : ''}
                          </p>
                          <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                            {toPersianDigits(formatIsoAsJalaliLabel(entry.recordedAt))}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </OceanPanel>
          </div>

          {/* Add New Key Result Sidebar Form */}
          <OceanPanel className="space-y-3 h-fit">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[var(--ocean-primary)]" />
              <span>افزودن نتیجه کلیدی (Key Result)</span>
            </h3>
            <OceanField label="عنوان نتیجه کلیدی">
              <OceanInput
                value={krTitle}
                onChange={(e) => setKrTitle(e.target.value)}
                placeholder="مثلاً کاهش زمان پاسخ‌گویی به زیر ۴ ساعت"
              />
            </OceanField>
            <div className="grid grid-cols-2 gap-2.5">
              <OceanField label="نوع شاخص">
                <CustomSelect
                  value={krMetricType}
                  onChange={(v) => setKrMetricType(v as KeyResultMetricType)}
                  options={Object.entries(KR_METRIC_TYPE_LABELS).map(([k, v]) => ({ value: k, label: v }))}
                />
              </OceanField>
              <OceanField label="جهت بهبود">
                <CustomSelect
                  value={krDirection}
                  onChange={(v) => setKrDirection(v as KeyResultDirection)}
                  options={Object.entries(KR_DIRECTION_LABELS).map(([k, v]) => ({ value: k, label: v }))}
                />
              </OceanField>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <OceanField label="مبنا">
                <OceanInput type="number" value={krStart} onChange={(e) => setKrStart(e.target.value)} />
              </OceanField>
              <OceanField label="هدف">
                <OceanInput type="number" value={krTarget} onChange={(e) => setKrTarget(e.target.value)} />
              </OceanField>
              <OceanField label="وزن">
                <OceanInput type="number" value={krWeight} onChange={(e) => setKrWeight(e.target.value)} />
              </OceanField>
            </div>
            <OceanField label="واحد اندازه‌گیری">
              <OceanInput value={krUnit} onChange={(e) => setKrUnit(e.target.value)} placeholder="٪ / ساعت / تومان" />
            </OceanField>
            <OceanField label="منبع اندازه‌گیری (اتصال بین‌ماژولی)">
              <CustomSelect
                value={krSource}
                onChange={(v) => setKrSource(v as KeyResultMeasurementSource)}
                options={Object.entries(KR_SOURCE_LABELS).map(([k, v]) => ({ value: k, label: v }))}
              />
            </OceanField>
            <OceanButton
              variant="primary"
              className="w-full"
              onClick={() => {
                const res = gh.createKeyResult({
                  objectiveGoalId: goal.id,
                  title: krTitle,
                  metricType: krMetricType,
                  direction: krDirection,
                  startValue: Number(krStart) || 0,
                  targetValue: Number(krTarget) || 100,
                  unit: krUnit,
                  weight: Number(krWeight) || 25,
                  measurementSource: krSource,
                });
                if (res.ok) setKrTitle('');
              }}
            >
              ثبت نتیجه کلیدی جدید
            </OceanButton>
          </OceanPanel>
        </div>
      )}

      {/* TAB 2: CHECK-INS & CONFIDENCE */}
      {activeTab === 'checkins' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 space-y-3">
            {checkIns.length === 0 ? (
              <OceanPanel className="py-8 text-center text-[13px] text-[var(--ocean-ink-muted)]">
                هنوز چک‌اینی برای این هدف ثبت نشده است.
              </OceanPanel>
            ) : (
              checkIns.map((ci) => (
                <OceanPanel key={ci.id} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-bold text-[var(--ocean-ink)]">{ci.recordedByName}</span>
                      <span className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                        {toPersianDigits(formatIsoAsJalaliLabel(ci.completedAt || ci.scheduledAt))}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {ci.progressSnapshotPercent !== null && (
                        <span className="text-[12px] font-semibold text-[var(--ocean-primary)] tabular-nums">
                          پیشرفت لحظه‌ای: {toPersianDigits(ci.progressSnapshotPercent)}٪
                        </span>
                      )}
                      <OceanStatusBadge
                        tone={ci.confidenceLevel === 'high' ? 'success' : ci.confidenceLevel === 'medium' ? 'warning' : 'danger'}
                        label={
                          ci.confidenceLevel === 'high'
                            ? 'اعتماد بالا'
                            : ci.confidenceLevel === 'medium'
                              ? 'اعتماد متوسط'
                              : 'اعتماد پایین'
                        }
                      />
                    </div>
                  </div>
                  <p className="text-[13px] text-[var(--ocean-ink)] leading-relaxed">{ci.progressSummary}</p>
                  {ci.blockers && (
                    <p className="text-[12px] text-amber-700 dark:text-amber-400">
                      <strong>موانع و ریسک‌ها:</strong> {ci.blockers}
                    </p>
                  )}
                  {ci.nextActions && (
                    <p className="text-[12px] text-[var(--ocean-ink-secondary)]">
                      <strong>اقدامات دوره بعد:</strong> {ci.nextActions}
                    </p>
                  )}
                </OceanPanel>
              ))
            )}
          </div>

          <OceanPanel className="space-y-3 h-fit">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">ثبت چک‌این دوره‌ای هدف</h3>
            <OceanField label="سطح اعتماد به تحقق به‌موقع">
              <CustomSelect
                value={ciConfidence}
                onChange={(v) => setCiConfidence(v as ConfidenceLevel)}
                options={[
                  { value: 'high', label: 'بالا (در مسیر تحقق)' },
                  { value: 'medium', label: 'متوسط (نیازمند پیگیری)' },
                  { value: 'low', label: 'پایین (در خطر تاخیر)' },
                ]}
              />
            </OceanField>
            <OceanField label="خلاصه پیشرفت این دوره">
              <OceanTextarea
                rows={3}
                value={ciSummary}
                onChange={(e) => setCiSummary(e.target.value)}
                placeholder="دستاوردها و وضعیت فعلی هدف را بنویسید..."
              />
            </OceanField>
            <OceanField label="موانع و ریسک‌ها">
              <OceanInput value={ciBlockers} onChange={(e) => setCiBlockers(e.target.value)} placeholder="در صورت وجود مانع" />
            </OceanField>
            <OceanField label="اقدامات هفته آینده">
              <OceanInput value={ciNextActions} onChange={(e) => setCiNextActions(e.target.value)} placeholder="گام بعدی تیم" />
            </OceanField>
            <OceanButton
              variant="primary"
              className="w-full"
              onClick={() => {
                gh.recordGoalCheckIn({
                  goalId: goal.id,
                  progressSummary: ciSummary,
                  confidenceLevel: ciConfidence,
                  blockers: ciBlockers,
                  nextActions: ciNextActions,
                });
                setCiSummary('');
                setCiBlockers('');
                setCiNextActions('');
              }}
            >
              ثبت چک‌این
            </OceanButton>
          </OceanPanel>
        </div>
      )}

      {/* TAB 3: MILESTONES & INITIATIVES */}
      {activeTab === 'milestones' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Milestones */}
          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Milestone className="w-4 h-4 text-[var(--ocean-primary)]" />
              <span>نقاط عطف هدف ({toPersianDigits(milestones.length)})</span>
            </h3>

            <div className="space-y-2.5">
              {milestones.map((ms) => (
                <div
                  key={ms.id}
                  className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">{ms.title}</p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                      سررسید: {toPersianDigits(formatIsoAsJalaliLabel(ms.targetAt))} · وزن: {toPersianDigits(ms.weight)}
                    </p>
                  </div>
                  <div className="w-36 shrink-0">
                    <CustomSelect
                      value={ms.status}
                      onChange={(v) => gh.toggleMilestoneStatus(ms.id, v as 'pending' | 'in_progress' | 'completed')}
                      options={[
                        { value: 'pending', label: 'در انتظار' },
                        { value: 'in_progress', label: 'در حال انجام' },
                        { value: 'completed', label: 'تکمیل‌شده' },
                      ]}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
              <p className="text-[12.5px] font-semibold text-[var(--ocean-ink)]">افزودن نقطه عطف جدید</p>
              <OceanField label="عنوان نقطه عطف">
                <OceanInput value={msTitle} onChange={(e) => setMsTitle(e.target.value)} placeholder="مثلاً تحویل نسخه آزمایشی" />
              </OceanField>
              <div className="grid grid-cols-2 gap-2.5">
                <OceanField label="تاریخ هدف">
                  <OceanInput type="date" value={msTargetAt} onChange={(e) => setMsTargetAt(e.target.value)} />
                </OceanField>
                <OceanField label="وزن">
                  <OceanInput type="number" value={msWeight} onChange={(e) => setMsWeight(e.target.value)} />
                </OceanField>
              </div>
              {milestones.length > 0 && (
                <OceanField label="وابسته به نقطه عطف (اختیاری)">
                  <CustomSelect
                    value={msDependsOn}
                    onChange={setMsDependsOn}
                    options={[
                      { value: '', label: 'بدون وابستگی' },
                      ...milestones.map((m) => ({ value: m.id, label: m.title })),
                    ]}
                  />
                </OceanField>
              )}
              <OceanButton
                size="sm"
                variant="primary"
                onClick={() => {
                  gh.addGoalMilestone({
                    goalId: goal.id,
                    title: msTitle,
                    targetAt: msTargetAt,
                    weight: Number(msWeight) || 20,
                    dependsOnId: msDependsOn || null,
                  });
                  setMsTitle('');
                }}
              >
                ثبت نقطه عطف
              </OceanButton>
            </div>
          </OceanPanel>

          {/* Initiatives linked to Projects & Tasks */}
          <OceanPanel className="space-y-4">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Target className="w-4 h-4 text-[var(--ocean-primary)]" />
              <span>ابتکارات اجرایی و اتصال به پروژه‌ها ({toPersianDigits(initiatives.length)})</span>
            </h3>
            <p className="text-[12px] text-[var(--ocean-ink-muted)]">
              وظایف و پروژه‌ها به عنوان منبع اجرایی متصل می‌شوند و بدون جایگزینی ساختار هدف، پیشرفت عمل را پشتیبانی می‌کنند.
            </p>

            <div className="space-y-2.5">
              {initiatives.map((init) => {
                const proj = init.projectId ? wsProjects.find((p) => p.id === init.projectId) : null;
                return (
                  <div
                    key={init.id}
                    className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">{init.title}</p>
                      <OceanStatusBadge tone="info" label={init.status === 'completed' ? 'تکمیل‌شده' : 'فعال'} />
                    </div>
                    {init.description && <p className="text-[12px] text-[var(--ocean-ink-muted)]">{init.description}</p>}
                    <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--ocean-ink-muted)]">
                      <span>مسئول: {init.ownerName}</span>
                      {proj && (
                        <Link to={`/projects/${proj.id}`} className="text-[var(--ocean-primary)] hover:underline">
                          پروژه متصل: {proj.name}
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
              <p className="text-[12.5px] font-semibold text-[var(--ocean-ink)]">ثبت ابتکار اجرایی جدید</p>
              <OceanField label="عنوان ابتکار">
                <OceanInput value={initTitle} onChange={(e) => setInitTitle(e.target.value)} placeholder="مثلاً بازطراحی فرآیند پیگیری مشتری" />
              </OceanField>
              <OceanField label="اتصال به پروژه فضای کاری (اختیاری)">
                <CustomSelect
                  value={initProjectId}
                  onChange={setInitProjectId}
                  options={[
                    { value: '', label: 'بدون اتصال به پروژه' },
                    ...wsProjects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
                  ]}
                />
              </OceanField>
              <div className="grid grid-cols-2 gap-2.5">
                <OceanField label="شروع">
                  <OceanInput type="date" value={initStartsAt} onChange={(e) => setInitStartsAt(e.target.value)} />
                </OceanField>
                <OceanField label="پایان">
                  <OceanInput type="date" value={initEndsAt} onChange={(e) => setInitEndsAt(e.target.value)} />
                </OceanField>
              </div>
              <OceanField label="شرح">
                <OceanInput value={initDesc} onChange={(e) => setInitDesc(e.target.value)} placeholder="خروجی مورد انتظار" />
              </OceanField>
              <OceanButton
                size="sm"
                variant="primary"
                onClick={() => {
                  gh.createGoalInitiative({
                    goalId: goal.id,
                    title: initTitle,
                    description: initDesc,
                    projectId: initProjectId || null,
                    taskIds: [],
                    startsAt: initStartsAt,
                    endsAt: initEndsAt,
                  });
                  setInitTitle('');
                  setInitDesc('');
                }}
              >
                ثبت ابتکار اجرایی
              </OceanButton>
            </div>
          </OceanPanel>
        </div>
      )}

      {/* TAB 4: ALIGNMENT, CONTRIBUTORS & HABIT LINKS */}
      {activeTab === 'alignment' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Alignments */}
          <OceanPanel className="space-y-3.5">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[var(--ocean-primary)]" />
              <span>هم‌راستایی و وابستگی اهداف</span>
            </h3>
            <div className="space-y-2">
              {alignments.length === 0 ? (
                <p className="text-[12px] text-[var(--ocean-ink-muted)]">پیوند هم‌راستایی ثبت نشده است.</p>
              ) : (
                alignments.map((al) => {
                  const otherId = al.sourceGoalId === goal.id ? al.targetGoalId : al.sourceGoalId;
                  const other = gh.wsGoals.find((g) => g.id === otherId);
                  return (
                    <div key={al.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border-subtle)] text-[12px]">
                      <div className="font-semibold text-[var(--ocean-ink)]">
                        {al.sourceGoalId === goal.id ? 'این هدف ← ' : 'هدف همکار ← '}
                        {other ? `${other.goalCode} · ${other.title}` : otherId}
                      </div>
                      <div className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
                        نوع پیوند: {al.alignmentType} · وزن مشارکت: {toPersianDigits(al.contributionWeight)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
              <OceanField label="هدف مقصد">
                <CustomSelect
                  value={alignTargetId}
                  onChange={setAlignTargetId}
                  options={gh.visibleGoals
                    .filter((g) => g.id !== goal.id)
                    .map((g) => ({ value: g.id, label: `${g.goalCode} · ${g.title}` }))}
                  placeholder="انتخاب هدف..."
                />
              </OceanField>
              <div className="grid grid-cols-2 gap-2">
                <OceanField label="نوع پیوند">
                  <CustomSelect
                    value={alignType}
                    onChange={(v) => setAlignType(v as GoalAlignmentType)}
                    options={[
                      { value: 'parent_child', label: 'والد و زیرهدف' },
                      { value: 'supports', label: 'پشتیبانی (Supports)' },
                      { value: 'depends_on', label: 'وابستگی (Depends On)' },
                      { value: 'shared_okr', label: 'هم‌راستایی OKR مشترک' },
                    ]}
                  />
                </OceanField>
                <OceanField label="وزن">
                  <OceanInput type="number" value={alignWeight} onChange={(e) => setAlignWeight(e.target.value)} />
                </OceanField>
              </div>
              <OceanButton
                size="sm"
                variant="primary"
                onClick={() => {
                  if (!alignTargetId) return;
                  gh.addGoalAlignment(goal.id, alignTargetId, alignType, Number(alignWeight) || 1);
                }}
              >
                ثبت پیوند هم‌راستایی (با کنترل چرخه)
              </OceanButton>
            </div>
          </OceanPanel>

          {/* Contributors */}
          <OceanPanel className="space-y-3.5">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--ocean-primary)]" />
              <span>اعضا و نقش‌های هدف</span>
            </h3>
            <div className="space-y-2">
              {contributors.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--ocean-surface-muted)] text-[12.5px]">
                  <span className="font-semibold text-[var(--ocean-ink)]">{c.userName}</span>
                  <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">{c.role}</span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
              <OceanField label="انتخاب عضو">
                <CustomSelect
                  value={contribUserId}
                  onChange={setContribUserId}
                  options={DEMO_VIEWERS.map((v) => ({ value: v.userId, label: `${v.name} (${v.roleLabel})` }))}
                />
              </OceanField>
              <OceanField label="نقش در هدف">
                <CustomSelect
                  value={contribRole}
                  onChange={(v) => setContribRole(v as GoalContributorRole)}
                  options={[
                    { value: 'contributor', label: 'مشارکت‌کننده' },
                    { value: 'co_owner', label: 'مالک مشترک' },
                    { value: 'reviewer', label: 'ارزیاب / بررسی‌کننده' },
                    { value: 'watcher', label: 'ناظر' },
                  ]}
                />
              </OceanField>
              <OceanButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  const found = DEMO_VIEWERS.find((v) => v.userId === contribUserId);
                  if (!found) return;
                  gh.addGoalContributor(goal.id, found.userId, found.name, contribRole);
                }}
              >
                افزودن عضو
              </OceanButton>
            </div>
          </OceanPanel>

          {/* Optional Goal <-> Habit Links */}
          <OceanPanel className="space-y-3.5">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500" />
              <span>عادت‌های پشتیبان (اختیاری)</span>
            </h3>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)] leading-relaxed">
              اتصال عادت به هدف به‌صورت پیش‌فرض زمینه‌ای است و تنها با تعریف قاعده مشارکت مجاز توسط مالک عادت بر KR اثر می‌گذارد.
            </p>
            <div className="space-y-2">
              {habitLinks.length === 0 ? (
                <p className="text-[12px] text-[var(--ocean-ink-muted)]">عادتی به این هدف متصل نشده است.</p>
              ) : (
                habitLinks.map((hl) => {
                  const hab = gh.myHabits.find((h) => h.id === hl.habitId);
                  return (
                    <div key={hl.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border-subtle)] space-y-1.5 text-[12px]">
                      <div className="font-semibold text-[var(--ocean-ink)]">
                        {hab ? hab.title : 'عادت خصوصی (جزئیات محفوظ برای مالک)'}
                      </div>
                      <div className="text-[11px] text-[var(--ocean-ink-muted)]">
                        {hl.contributionRule
                          ? `قاعده مشارکت فعال: ${hl.contributionRule.aggregationMode}`
                          : 'پیوند زمینه‌ای (بدون تغییر خودکار پیشرفت هدف)'}
                      </div>
                      {hl.contributionRule && hab && (
                        <OceanButton size="sm" variant="secondary" onClick={() => gh.removeContributionRule(hl.id)}>
                          تبدیل به پیوند زمینه‌ای
                        </OceanButton>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            {gh.myHabits.length > 0 && (
              <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
                <OceanField label="انتخاب از عادت‌های من">
                  <CustomSelect
                    value={linkHabitId}
                    onChange={setLinkHabitId}
                    options={gh.myHabits.map((h) => ({ value: h.id, label: h.title }))}
                    placeholder="انتخاب عادت..."
                  />
                </OceanField>
                <OceanField label="اتصال کمی به نتیجه کلیدی (اختیاری)">
                  <CustomSelect
                    value={linkKrId}
                    onChange={setLinkKrId}
                    options={[
                      { value: '', label: 'فقط پیوند زمینه‌ای (بدون تغییر پیشرفت)' },
                      ...krs.map((k) => ({ value: k.id, label: `${k.keyResultCode} · ${k.title}` })),
                    ]}
                  />
                </OceanField>
                {linkKrId && (
                  <OceanField label="روش تجمیع مجاز">
                    <CustomSelect
                      value={linkAggMode}
                      onChange={(v) => setLinkAggMode(v as typeof linkAggMode)}
                      options={[
                        { value: 'sum_duration_hours', label: 'مجموع ساعات پیگیری عادت' },
                        { value: 'sum_quantity', label: 'مجموع مقدار عددی' },
                        { value: 'count_completions', label: 'تعداد تکمیل‌های موفق' },
                      ]}
                    />
                  </OceanField>
                )}
                <OceanButton
                  size="sm"
                  variant="primary"
                  icon={<Link2 className="w-3.5 h-3.5" />}
                  onClick={() => {
                    if (!linkHabitId) return;
                    gh.linkHabitToGoal({
                      goalId: goal.id,
                      habitId: linkHabitId,
                      relationshipType: linkKrId ? 'contributes_measurable' : 'supports',
                      contributionRule: linkKrId
                        ? {
                            targetKeyResultId: linkKrId,
                            aggregationMode: linkAggMode,
                            authorizedByHabitOwner: true,
                          }
                        : null,
                    });
                  }}
                >
                  ثبت پیوند عادت
                </OceanButton>
              </div>
            )}
          </OceanPanel>
        </div>
      )}

      {/* TAB 5: REVIEWS, WORKFLOWS & AUDIT */}
      {activeTab === 'reviews' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div className="xl:col-span-2 space-y-4">
            <OceanPanel className="space-y-3">
              <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[var(--ocean-primary)]" />
                <span>بازبینی‌های رسمی هدف ({toPersianDigits(reviews.length)})</span>
              </h3>
              {reviews.length === 0 ? (
                <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">هنوز بازبینی رسمی برای این هدف ثبت نشده است.</p>
              ) : (
                reviews.map((rev) => (
                  <div key={rev.id} className="p-3.5 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border-subtle)] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-[var(--ocean-ink)]">
                        {rev.reviewerName} · امتیاز نهایی: {toPersianDigits(rev.finalScore ?? 0)}٪
                      </span>
                      <OceanStatusBadge
                        tone={rev.status === 'finalized' ? 'success' : 'info'}
                        label={rev.status === 'finalized' ? 'نهایی و اسنپ‌شات قفل' : 'ارسال‌شده به گردش‌کار'}
                      />
                    </div>
                    <p className="text-[12.5px] text-[var(--ocean-ink)]">{rev.assessment}</p>
                    {rev.comments && <p className="text-[12px] text-[var(--ocean-ink-muted)]">{rev.comments}</p>}
                    {rev.frozenSnapshot && (
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          اسنپ‌شات قفل‌شده: پیشرفت {toPersianDigits(rev.frozenSnapshot.measuredProgressPercent ?? 0)}٪ ·{' '}
                          {toPersianDigits(rev.frozenSnapshot.keyResultsSummary.length)} نتیجه کلیدی ذخیره شد.
                        </span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </OceanPanel>

            <OceanPanel className="space-y-2.5">
              <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">رویدادهای ممیزی هدف</h3>
              {auditEvents.length === 0 ? (
                <p className="text-[12px] text-[var(--ocean-ink-muted)]">رخداد ممیزی ثبت نشده است.</p>
              ) : (
                <div className="divide-y divide-[var(--ocean-border-subtle)] text-[12px]">
                  {auditEvents.slice(0, 10).map((ev) => (
                    <div key={ev.id} className="py-2 flex items-center justify-between gap-2">
                      <span className="text-[var(--ocean-ink)]">{ev.summary}</span>
                      <span className="text-[11px] text-[var(--ocean-ink-muted)] shrink-0 tabular-nums">
                        {ev.actorName} · {toPersianDigits(formatIsoAsJalaliLabel(ev.createdAt))}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </OceanPanel>
          </div>

          <OceanPanel className="space-y-3 h-fit">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">ثبت ارزیابی / بازبینی رسمی</h3>
            <OceanField label="نوع بازبینی">
              <CustomSelect
                value={revType}
                onChange={(v) => setRevType(v as GoalReviewType)}
                options={[
                  { value: 'self', label: 'خودارزیابی مالک' },
                  { value: 'manager', label: 'بازبینی مدیر' },
                  { value: 'team', label: 'بازبینی تیمی' },
                  { value: 'end_of_cycle', label: 'ارزیابی پایان چرخه' },
                ]}
              />
            </OceanField>
            <OceanField label="امتیاز نهایی (۰ تا ۱۰۰)">
              <OceanInput type="number" value={revScore} onChange={(e) => setRevScore(e.target.value)} />
            </OceanField>
            <OceanField label="ارزیابی کلیدی">
              <OceanTextarea
                rows={3}
                value={revAssessment}
                onChange={(e) => setRevAssessment(e.target.value)}
                placeholder="تحلیل عملکرد، کیفیت تحقق و درس‌آموخته‌ها..."
              />
            </OceanField>
            <OceanField label="توضیحات تکمیلی">
              <OceanInput value={revComments} onChange={(e) => setRevComments(e.target.value)} />
            </OceanField>
            <div className="space-y-2 pt-1">
              <Checkbox
                checked={revFinalize}
                onChange={setRevFinalize}
                label="نهایی‌سازی فوری و قفل اسنپ‌شات تاریخی"
              />
              <Checkbox
                checked={revWorkflow}
                onChange={setRevWorkflow}
                label="ارسال درخواست تأیید به کارتابل گردش‌کار (Workflows)"
              />
            </div>
            <OceanButton
              variant="primary"
              className="w-full"
              onClick={() => {
                gh.submitGoalReview({
                  goalId: goal.id,
                  reviewType: revType,
                  assessment: revAssessment,
                  finalScore: Number(revScore) || 0,
                  comments: revComments,
                  finalizeNow: revFinalize,
                  sendToWorkflow: revWorkflow,
                });
                setRevAssessment('');
                setRevComments('');
              }}
            >
              ثبت بازبینی رسمی
            </OceanButton>
            {metrics?.health.health === 'off_track' && (
              <div className="flex items-start gap-2 text-[11.5px] text-amber-700 dark:text-amber-400 pt-1">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>این هدف در وضعیت خارج از مسیر قرار دارد؛ پیشنهاد می‌شود بازبینی میاندوره‌ای ثبت شود.</span>
              </div>
            )}
          </OceanPanel>
        </div>
      )}
    </PageSurface>
  );
};
