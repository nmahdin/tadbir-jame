import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Copy,
  Database,
  Download,
  GitBranch,
  Layers,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  Upload,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
  OceanTextarea,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanFilterBar } from '../../../shared/ocean-ui/OceanFilterBar';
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
  KR_SOURCE_LABELS,
  OKR_CYCLE_STATUS_LABELS,
  type ConfidenceLevel,
  type GoalCheckInFrequency,
  type GoalLifecycleStatus,
  type GoalPriority,
  type GoalProgressMethod,
  type GoalReviewType,
  type GoalType,
  type GoalVisibilityPolicy,
  type OKRCyclePeriodType,
} from '../types';
import { useGoalsHabits } from '../useGoalsHabits';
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

/* ==================== 1. GOALS OVERVIEW PAGE (/goals) ==================== */

export const GoalsOverviewPage: React.FC = () => {
  const gh = useGoalsHabits();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | GoalLifecycleStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | GoalType>('all');
  const [cycleFilter, setCycleFilter] = useState<string>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create Goal state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [goalType, setGoalType] = useState<GoalType>('team');
  const [isOkr, setIsOkr] = useState(true);
  const [cycleId, setCycleId] = useState(gh.wsCycles.find((c) => c.status === 'active')?.id ?? '');
  const [parentGoalId, setParentGoalId] = useState('');
  const [startsAt, setStartsAt] = useState(gh.goalDemoDate);
  const [targetAt, setTargetAt] = useState('2026-12-30');
  const [priority, setPriority] = useState<GoalPriority>('high');
  const [visibility, setVisibility] = useState<GoalVisibilityPolicy>('workspace');
  const [progressMethod, setProgressMethod] = useState<GoalProgressMethod>('weighted_key_results');
  const [checkInFreq, setCheckInFreq] = useState<GoalCheckInFrequency>('weekly');

  const filteredGoals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return gh.visibleGoals.filter((g) => {
      if (statusFilter !== 'all' && g.status !== statusFilter) return false;
      if (typeFilter !== 'all' && g.goalType !== typeFilter) return false;
      if (cycleFilter !== 'all' && (g.cycleId ?? 'none') !== cycleFilter) return false;
      if (q && !g.title.toLowerCase().includes(q) && !g.goalCode.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [gh.visibleGoals, search, statusFilter, typeFilter, cycleFilter]);

  return (
    <PageSurface className="space-y-5">
      <GoalsNavHeader
        title="مدیریت اهداف، هم‌راستایی و OKR"
        subtitle="پایش یکپارچه اهداف شخصی، تیمی و سازمانی با تفکیک دقیق وضعیت چرخه حیات، سلامت مستقل، نتایج کلیدی وزنی و همگام‌سازی بین‌ماژولی."
        demoDate={gh.goalDemoDate}
        onChangeDemoDate={gh.setGoalDemoClock}
        actions={
          <OceanButton
            size="sm"
            variant="primary"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => setShowCreateForm((v) => !v)}
          >
            {showCreateForm ? 'بستن فرم ایجاد هدف' : 'تعریف هدف جدید'}
          </OceanButton>
        }
      />

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <OceanPanel className="py-3.5 px-4 space-y-1">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">اهداف فعال فضای کاری</p>
          <p className="text-[22px] font-bold text-[var(--ocean-ink)] tabular-nums">
            {toPersianDigits(gh.goalsReport.activeGoals)}
            <span className="text-[12px] font-normal text-[var(--ocean-ink-muted)] mr-1.5">
              از {toPersianDigits(gh.goalsReport.totalGoals)} هدف
            </span>
          </p>
        </OceanPanel>

        <OceanPanel className="py-3.5 px-4 space-y-1">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">میانگین پیشرفت اندازه‌گیری‌شده</p>
          <p className="text-[22px] font-bold text-[var(--ocean-primary)] tabular-nums">
            {gh.goalsReport.averageGoalProgress !== null
              ? `${toPersianDigits(gh.goalsReport.averageGoalProgress)}٪`
              : 'نامشخص'}
          </p>
        </OceanPanel>

        <OceanPanel className="py-3.5 px-4 space-y-1">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">اهداف در ریسک یا خارج از مسیر</p>
          <p className="text-[22px] font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {toPersianDigits(
              gh.goalsReport.healthDistribution.at_risk + gh.goalsReport.healthDistribution.off_track
            )}
            <span className="text-[12px] font-normal text-[var(--ocean-ink-muted)] mr-1.5">
              (در مسیر: {toPersianDigits(gh.goalsReport.healthDistribution.on_track)})
            </span>
          </p>
        </OceanPanel>

        <OceanPanel className="py-3.5 px-4 space-y-1">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">چک‌این‌های معوق نیازمند پیگیری</p>
          <p className="text-[22px] font-bold text-rose-600 dark:text-rose-400 tabular-nums">
            {toPersianDigits(gh.goalsReport.overdueCheckInsCount)}
            <span className="text-[12px] font-normal text-[var(--ocean-ink-muted)] mr-1.5">
              · امتیاز OKR:{' '}
              {gh.goalsReport.weightedOkrScore !== null
                ? `${toPersianDigits(gh.goalsReport.weightedOkrScore)}٪`
                : 'نامشخص'}
            </span>
          </p>
        </OceanPanel>
      </div>

      {/* Create Goal Form */}
      {showCreateForm && (
        <OceanPanel className="space-y-4 border border-[var(--ocean-primary)]/30">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">تعریف هدف یا Objective جدید</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <OceanField label="عنوان هدف">
              <OceanInput
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً ارتقای نرخ نگهداشت مشتریان کلیدی"
              />
            </OceanField>
            <OceanField label="نوع هدف">
              <CustomSelect
                value={goalType}
                onChange={(v) => setGoalType(v as GoalType)}
                options={Object.entries(GOAL_TYPE_LABELS).map(([k, v]) => ({ value: k, label: v }))}
              />
            </OceanField>
            <OceanField label="چرخه OKR (اختیاری)">
              <CustomSelect
                value={cycleId}
                onChange={setCycleId}
                options={[
                  { value: '', label: 'بدون چرخه OKR' },
                  ...gh.wsCycles
                    .filter((c) => c.status !== 'closed' && c.status !== 'archived')
                    .map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </OceanField>
            <OceanField label="تاریخ شروع">
              <OceanInput type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </OceanField>
            <OceanField label="تاریخ هدف (سررسید)">
              <OceanInput type="date" value={targetAt} onChange={(e) => setTargetAt(e.target.value)} />
            </OceanField>
            <OceanField label="روش محاسبه پیشرفت">
              <CustomSelect
                value={progressMethod}
                onChange={(v) => setProgressMethod(v as GoalProgressMethod)}
                options={Object.entries(GOAL_PROGRESS_METHOD_LABELS).map(([k, v]) => ({ value: k, label: v }))}
              />
            </OceanField>
            <OceanField label="اولویت">
              <CustomSelect
                value={priority}
                onChange={(v) => setPriority(v as GoalPriority)}
                options={Object.entries(GOAL_PRIORITY_LABELS).map(([k, v]) => ({ value: k, label: v }))}
              />
            </OceanField>
            <OceanField label="سطح دسترسی">
              <CustomSelect
                value={visibility}
                onChange={(v) => setVisibility(v as GoalVisibilityPolicy)}
                options={[
                  { value: 'workspace', label: 'اعضای فضای کاری' },
                  { value: 'team', label: 'اعضای تیم و مشارکت‌کنندگان' },
                  { value: 'private', label: 'خصوصی (فقط مالک)' },
                ]}
              />
            </OceanField>
            <OceanField label="هدف والد (سلسله‌مراتب)">
              <CustomSelect
                value={parentGoalId}
                onChange={setParentGoalId}
                options={[
                  { value: '', label: 'هدف ریشه (بدون والد)' },
                  ...gh.visibleGoals.map((g) => ({ value: g.id, label: `${g.goalCode} · ${g.title}` })),
                ]}
              />
            </OceanField>
          </div>

          <OceanField label="شرح و معیار تحقق هدف">
            <OceanTextarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="چرا این هدف مهم است و چه نتیجه ملموسی دارد؟"
            />
          </OceanField>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4">
              <Checkbox checked={isOkr} onChange={setIsOkr} label="تعریف به عنوان Objective در چارچوب OKR" />
              <div className="flex items-center gap-2 text-[12px] text-[var(--ocean-ink-muted)]">
                <span>دوره چک‌این:</span>
                <div className="w-36">
                  <CustomSelect
                    value={checkInFreq}
                    onChange={(v) => setCheckInFreq(v as GoalCheckInFrequency)}
                    options={[
                      { value: 'weekly', label: 'هفتگی' },
                      { value: 'biweekly', label: 'دو هفته یک‌بار' },
                      { value: 'monthly', label: 'ماهانه' },
                      { value: 'manual', label: 'دستی' },
                    ]}
                  />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <OceanButton size="sm" variant="secondary" onClick={() => setShowCreateForm(false)}>
                انصراف
              </OceanButton>
              <OceanButton
                size="sm"
                variant="primary"
                onClick={() => {
                  const res = gh.createGoal({
                    title,
                    description,
                    goalType,
                    isOkrObjective: isOkr,
                    parentGoalId: parentGoalId || null,
                    cycleId: cycleId || null,
                    startsAt,
                    targetAt,
                    priority,
                    visibilityPolicy: visibility,
                    progressMethod,
                    checkInFrequency: checkInFreq,
                  });
                  if (res.ok) {
                    setTitle('');
                    setDescription('');
                    setShowCreateForm(false);
                  }
                }}
              >
                ثبت و فعال‌سازی هدف
              </OceanButton>
            </div>
          </div>
        </OceanPanel>
      )}

      {/* Unified Filter Bar */}
      <OceanFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="جستجو بر اساس عنوان یا کد هدف..."
        activeFilterCount={
          (statusFilter !== 'all' ? 1 : 0) +
          (typeFilter !== 'all' ? 1 : 0) +
          (cycleFilter !== 'all' ? 1 : 0)
        }
        onResetFilters={() => {
          setStatusFilter('all');
          setTypeFilter('all');
          setCycleFilter('all');
        }}
        filterColumns={3}
      >
        <OceanField label="وضعیت چرخه حیات">
          <CustomSelect
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as typeof statusFilter)}
            options={[
              { value: 'all', label: 'همه وضعیت‌های چرخه حیات' },
              ...Object.entries(GOAL_STATUS_LABELS).map(([k, v]) => ({ value: k, label: v })),
            ]}
          />
        </OceanField>
        <OceanField label="نوع هدف">
          <CustomSelect
            value={typeFilter}
            onChange={(v) => setTypeFilter(v as typeof typeFilter)}
            options={[
              { value: 'all', label: 'همه انواع هدف' },
              ...Object.entries(GOAL_TYPE_LABELS).map(([k, v]) => ({ value: k, label: v })),
            ]}
          />
        </OceanField>
        <OceanField label="چرخه هدف‌گذاری">
          <CustomSelect
            value={cycleFilter}
            onChange={setCycleFilter}
            options={[
              { value: 'all', label: 'همه چرخه‌های هدف‌گذاری' },
              { value: 'none', label: 'اهداف بدون چرخه' },
              ...gh.wsCycles.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </OceanField>
      </OceanFilterBar>

      {/* Goals Master Table / Cards */}
      <OceanPanel className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] text-[11.5px] font-semibold text-[var(--ocean-ink-muted)]">
                <th className="py-3 px-4">هدف و کد</th>
                <th className="py-3 px-3">نوع و مالک</th>
                <th className="py-3 px-3">پیشرفت واقعی</th>
                <th className="py-3 px-3">وضعیت چرخه حیات</th>
                <th className="py-3 px-3">سلامت هدف</th>
                <th className="py-3 px-3">سررسید</th>
                <th className="py-3 px-4 text-left">اقدام</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ocean-border-subtle)] text-[12.5px]">
              {filteredGoals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[var(--ocean-ink-muted)]">
                    هدفی مطابق با فیلترهای انتخابی یافت نشد.
                  </td>
                </tr>
              ) : (
                filteredGoals.map((goal) => {
                  const m = gh.goalMetricsMap[goal.id];
                  const krCount = gh.wsKeyResults.filter((k) => k.objectiveGoalId === goal.id).length;
                  const msCount = gh.wsMilestones.filter((ms) => ms.goalId === goal.id).length;
                  return (
                    <tr key={goal.id} className="hover:bg-[var(--ocean-surface-muted)]/60 transition-colors">
                      <td className="py-3.5 px-4 max-w-sm">
                        <Link
                          to={`/goals/${goal.id}`}
                          className="font-bold text-[var(--ocean-ink)] hover:text-[var(--ocean-primary)] transition-colors block"
                        >
                          {goal.title}
                        </Link>
                        <div className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5 flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-[var(--ocean-primary)]">{goal.goalCode}</span>
                          <span>· {toPersianDigits(krCount)} KR</span>
                          <span>· {toPersianDigits(msCount)} نقطه عطف</span>
                          {goal.linkedHrmGoalId && <span>· متصل به HRM</span>}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-[var(--ocean-ink)]">{goal.responsibleUserName}</div>
                        <div className="text-[11px] text-[var(--ocean-ink-muted)]">{GOAL_TYPE_LABELS[goal.goalType]}</div>
                      </td>
                      <td className="py-3.5 px-3 min-w-[140px]">
                        <div className="flex items-center justify-between text-[12px] font-bold tabular-nums mb-1">
                          <span className="text-[var(--ocean-ink)]">
                            {m?.progressPercent !== null && m?.progressPercent !== undefined
                              ? `${toPersianDigits(m.progressPercent)}٪`
                              : 'نامشخص'}
                          </span>
                          <span className="text-[10.5px] font-normal text-[var(--ocean-ink-muted)]">
                            {GOAL_PROGRESS_METHOD_LABELS[goal.progressMethod].split(' ')[0]}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className="h-full bg-[var(--ocean-primary)]"
                            style={{ width: `${Math.min(100, Math.max(0, m?.progressPercent ?? 0))}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <OceanStatusBadge tone={statusTone(goal.status)} label={GOAL_STATUS_LABELS[goal.status]} />
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <OceanStatusBadge
                          tone={healthTone(m?.health.health ?? 'unknown')}
                          label={GOAL_HEALTH_LABELS[m?.health.health ?? 'unknown']}
                        />
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap tabular-nums text-[12px] text-[var(--ocean-ink-secondary)]">
                        {toPersianDigits(formatIsoAsJalaliLabel(goal.targetAt))}
                      </td>
                      <td className="py-3.5 px-4 text-left whitespace-nowrap">
                        <Link
                          to={`/goals/${goal.id}`}
                          className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--ocean-primary)] hover:underline"
                        >
                          <span>میز ۳۶۰°</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </OceanPanel>
    </PageSurface>
  );
};

/* ==================== 2. PLANNING, HIERARCHY & TEMPLATES (/goals/planning) ==================== */

export const GoalsPlanningPage: React.FC = () => {
  const gh = useGoalsHabits();
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [relType, setRelType] = useState<'parent_child' | 'supports' | 'depends_on'>('parent_child');
  const [tplCycleId, setTplCycleId] = useState(gh.wsCycles.find((c) => c.status === 'active')?.id ?? '');
  const [tplStartsAt, setTplStartsAt] = useState(gh.goalDemoDate);
  const [tplTargetAt, setTplTargetAt] = useState('2026-12-30');

  const roots = useMemo(
    () => gh.visibleGoals.filter((g) => !g.parentGoalId || !gh.visibleGoals.some((p) => p.id === g.parentGoalId)),
    [gh.visibleGoals]
  );

  const renderTree = (goalId: string, depth: number): React.ReactNode => {
    const goal = gh.visibleGoals.find((g) => g.id === goalId);
    if (!goal || depth > 5) return null;
    const children = gh.visibleGoals.filter((g) => g.parentGoalId === goal.id);
    const m = gh.goalMetricsMap[goal.id];

    return (
      <div key={goal.id} className="space-y-2">
        <div
          className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] flex flex-wrap items-center justify-between gap-2"
          style={{ marginRight: `${depth * 24}px` }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11.5px] text-[var(--ocean-ink-muted)]">
              <span className="font-mono font-semibold text-[var(--ocean-primary)]">{goal.goalCode}</span>
              <span>· {GOAL_TYPE_LABELS[goal.goalType]}</span>
              <span>· {goal.responsibleUserName}</span>
            </div>
            <Link to={`/goals/${goal.id}`} className="text-[13.5px] font-bold text-[var(--ocean-ink)] hover:text-[var(--ocean-primary)]">
              {goal.title}
            </Link>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-[13px] font-bold tabular-nums text-[var(--ocean-ink)]">
              {m?.progressPercent !== null && m?.progressPercent !== undefined ? `${toPersianDigits(m.progressPercent)}٪` : 'نامشخص'}
            </span>
            <OceanStatusBadge tone={healthTone(m?.health.health ?? 'unknown')} label={GOAL_HEALTH_LABELS[m?.health.health ?? 'unknown']} />
          </div>
        </div>
        {children.map((ch) => renderTree(ch.id, depth + 1))}
      </div>
    );
  };

  return (
    <PageSurface className="space-y-5">
      <GoalsNavHeader
        title="برنامه‌ریزی استراتژیک، سلسله‌مراتب و الگوهای هدف"
        subtitle="درخت هم‌راستایی اهداف (با محافظت خودکار در برابر ایجاد چرخه) و کتابخانه الگوهای آماده هدف و OKR."
        demoDate={gh.goalDemoDate}
        onChangeDemoDate={gh.setGoalDemoClock}
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <OceanPanel className="xl:col-span-2 space-y-3.5">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--ocean-primary)]" />
            <span>درخت سلسله‌مراتب و هم‌راستایی اهداف ({toPersianDigits(gh.visibleGoals.length)})</span>
          </h2>
          <div className="space-y-2.5">
            {roots.map((r) => renderTree(r.id, 0))}
          </div>
        </OceanPanel>

        <OceanPanel className="space-y-3.5 h-fit">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[var(--ocean-primary)]" />
            <span>تعریف هم‌راستایی و کنترل چرخه (Cycle Guard)</span>
          </h2>
          <p className="text-[12px] text-[var(--ocean-ink-muted)] leading-relaxed">
            اتصال هدف فرزند به والد یا ثبت وابستگی پیش‌نیازی با بررسی الگوریتمی چرخه (DAG) کنترل می‌شود تا ساختار درختی همواره معتبر بماند.
          </p>
          <OceanField label="هدف مبدأ (زیرهدف / وابسته)">
            <CustomSelect
              value={sourceId}
              onChange={setSourceId}
              options={gh.visibleGoals.map((g) => ({ value: g.id, label: `${g.goalCode} · ${g.title}` }))}
              placeholder="انتخاب هدف مبدأ..."
            />
          </OceanField>
          <OceanField label="هدف مقصد (والد / پشتیبان)">
            <CustomSelect
              value={targetId}
              onChange={setTargetId}
              options={gh.visibleGoals.map((g) => ({ value: g.id, label: `${g.goalCode} · ${g.title}` }))}
              placeholder="انتخاب هدف مقصد..."
            />
          </OceanField>
          <OceanField label="نوع رابطه">
            <CustomSelect
              value={relType}
              onChange={(v) => setRelType(v as typeof relType)}
              options={[
                { value: 'parent_child', label: 'والد و زیرهدف (Parent-Child)' },
                { value: 'supports', label: 'پشتیبانی استراتژیک (Supports)' },
                { value: 'depends_on', label: 'وابستگی اجرایی (Depends On)' },
              ]}
            />
          </OceanField>
          <OceanButton
            variant="primary"
            className="w-full"
            onClick={() => {
              if (!sourceId || !targetId) return;
              gh.addGoalAlignment(sourceId, targetId, relType, 1);
            }}
          >
            ثبت پیوند هم‌راستایی
          </OceanButton>
        </OceanPanel>
      </div>

      {/* Templates Catalog */}
      <OceanPanel className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--ocean-primary)]" />
              <span>کتابخانه الگوهای آماده هدف و OKR</span>
            </h2>
            <p className="text-[12px] text-[var(--ocean-ink-muted)]">
              ساخت هدف از الگو، شناسه‌های کاملاً جدید برای هدف، نتایج کلیدی و نقاط عطف تولید می‌کند و هیچ سابقه پیشرفت قبلی را کپی نمی‌کند.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <OceanInput type="date" value={tplStartsAt} onChange={(e) => setTplStartsAt(e.target.value)} />
            </div>
            <div className="w-40">
              <OceanInput type="date" value={tplTargetAt} onChange={(e) => setTplTargetAt(e.target.value)} />
            </div>
            <div className="w-44">
              <CustomSelect
                value={tplCycleId}
                onChange={setTplCycleId}
                options={[
                  { value: '', label: 'بدون چرخه' },
                  ...gh.wsCycles.filter((c) => c.status !== 'closed').map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {gh.wsGoalTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="p-4 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{tpl.name}</p>
                <p className="text-[12px] text-[var(--ocean-ink-muted)] leading-relaxed">{tpl.description}</p>
                <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">
                  {toPersianDigits(tpl.suggestedKeyResults.length)} نتیجه کلیدی · {toPersianDigits(tpl.suggestedMilestones.length)} نقطه عطف ·{' '}
                  {toPersianDigits(tpl.suggestedInitiatives.length)} ابتکار
                </p>
              </div>
              <OceanButton
                size="sm"
                variant="secondary"
                onClick={() => gh.instantiateGoalFromTemplate(tpl.id, tplCycleId || null, tplStartsAt, tplTargetAt)}
              >
                ساخت هدف جدید از این الگو
              </OceanButton>
            </div>
          ))}
        </div>
      </OceanPanel>
    </PageSurface>
  );
};

/* ==================== 3. OKR CYCLES & KEY RESULTS (/goals/okrs) ==================== */

export const OkrManagementPage: React.FC = () => {
  const gh = useGoalsHabits();
  const [selectedCycleId, setSelectedCycleId] = useState(
    gh.wsCycles.find((c) => c.status === 'active')?.id ?? gh.wsCycles[0]?.id ?? ''
  );

  // Create Cycle form
  const [cycleName, setCycleName] = useState('');
  const [periodType, setPeriodType] = useState<OKRCyclePeriodType>('quarterly');
  const [cycleStart, setCycleStart] = useState('2027-01-01');
  const [cycleEnd, setCycleEnd] = useState('2027-03-31');

  const selectedCycle = gh.wsCycles.find((c) => c.id === selectedCycleId) ?? gh.wsCycles[0] ?? null;
  const cycleGoals = selectedCycle ? gh.visibleGoals.filter((g) => g.cycleId === selectedCycle.id) : [];
  const cycleKrs = gh.wsKeyResults.filter((k) => cycleGoals.some((g) => g.id === k.objectiveGoalId));

  return (
    <PageSurface className="space-y-5">
      <GoalsNavHeader
        title="چرخه‌های OKR، نتایج کلیدی وزنی و همگام‌سازی زنده"
        subtitle="مدیریت چرخه‌های فصلی/سالانه، قفل اسنپ‌شات تاریخی در پایان دوره، و به‌روزرسانی خودکار KRها از داده‌های CRM، مالی، وظایف و نظرسنجی‌ها."
        demoDate={gh.goalDemoDate}
        onChangeDemoDate={gh.setGoalDemoClock}
      />

      {/* Cycles Grid + New Cycle Creator */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {gh.wsCycles.map((cycle) => {
            const isSelected = selectedCycle?.id === cycle.id;
            const cGoals = gh.visibleGoals.filter((g) => g.cycleId === cycle.id);
            return (
              <div
                key={cycle.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedCycleId(cycle.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedCycleId(cycle.id);
                  }
                }}
                className="text-right focus:outline-none"
              >
                <OceanPanel
                  className={`space-y-3 cursor-pointer transition-colors h-full ${
                    isSelected ? 'border-[var(--ocean-primary)] ring-1 ring-[var(--ocean-primary)]/30' : ''
                  }`}
                >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">{cycle.name}</h3>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums mt-0.5">
                      {toPersianDigits(formatIsoAsJalaliLabel(cycle.startsAt))} تا{' '}
                      {toPersianDigits(formatIsoAsJalaliLabel(cycle.endsAt))}
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={cycle.status === 'active' ? 'info' : cycle.status === 'closed' ? 'success' : 'neutral'}
                    label={OKR_CYCLE_STATUS_LABELS[cycle.status]}
                  />
                </div>

                <div className="flex items-center justify-between text-[12px] text-[var(--ocean-ink-secondary)]">
                  <span>{toPersianDigits(cGoals.length)} Objective در این چرخه</span>
                  {cycle.finalWeightedScore !== null && (
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      امتیاز قفل‌شده: {toPersianDigits(cycle.finalWeightedScore)}٪
                    </span>
                  )}
                </div>

                {cycle.closedSnapshot && (
                  <div className="text-[11px] text-[var(--ocean-ink-muted)] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      اسنپ‌شات قفل‌شده در {toPersianDigits(formatIsoAsJalaliLabel(cycle.closedAt || cycle.endsAt))} (
                      {toPersianDigits(cycle.closedSnapshot.length)} هدف)
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                  {cycle.status !== 'closed' && (
                    <OceanButton
                      size="sm"
                      variant="primary"
                      icon={<Lock className="w-3.5 h-3.5" />}
                      onClick={() => gh.finalizeOkrCycle(cycle.id)}
                    >
                      بستن و قفل اسنپ‌شات چرخه
                    </OceanButton>
                  )}
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    icon={<Copy className="w-3.5 h-3.5" />}
                    onClick={() => gh.duplicateOkrCycleAsDraft(cycle.id)}
                  >
                    کپی ساختار برای دوره بعد
                  </OceanButton>
                </div>
                </OceanPanel>
              </div>
            );
          })}
        </div>

        <OceanPanel className="space-y-3 h-fit">
          <h2 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[var(--ocean-primary)]" />
            <span>ایجاد چرخه OKR جدید</span>
          </h2>
          <OceanField label="نام چرخه">
            <OceanInput value={cycleName} onChange={(e) => setCycleName(e.target.value)} placeholder="مثلاً فصل اول ۱۴۰۶ (Q1)" />
          </OceanField>
          <OceanField label="نوع دوره">
            <CustomSelect
              value={periodType}
              onChange={(v) => setPeriodType(v as OKRCyclePeriodType)}
              options={[
                { value: 'quarterly', label: 'فصلی (Quarterly)' },
                { value: 'monthly', label: 'ماهانه' },
                { value: 'semi_annual', label: 'شش‌ماهه' },
                { value: 'annual', label: 'سالانه' },
                { value: 'custom', label: 'دوره سفارشی' },
              ]}
            />
          </OceanField>
          <div className="grid grid-cols-2 gap-2.5">
            <OceanField label="تاریخ شروع">
              <OceanInput type="date" value={cycleStart} onChange={(e) => setCycleStart(e.target.value)} />
            </OceanField>
            <OceanField label="تاریخ پایان">
              <OceanInput type="date" value={cycleEnd} onChange={(e) => setCycleEnd(e.target.value)} />
            </OceanField>
          </div>
          <OceanButton
            variant="primary"
            className="w-full"
            onClick={() => {
              const res = gh.createOkrCycle({
                name: cycleName,
                periodType,
                startsAt: cycleStart,
                endsAt: cycleEnd,
                status: 'planning',
              });
              if (res.ok) setCycleName('');
            }}
          >
            ایجاد چرخه
          </OceanButton>
        </OceanPanel>
      </div>

      {/* Key Results Matrix for Selected Cycle */}
      {selectedCycle && (
        <OceanPanel className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                <Target className="w-4 h-4 text-[var(--ocean-primary)]" />
                <span>ماتریس نتایج کلیدی چرخه «{selectedCycle.name}» ({toPersianDigits(cycleKrs.length)} KR)</span>
              </h2>
              <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                نتایج کلیدی متصل به ماژول‌های CRM، Finance، Tasks، Surveys، HRM و Habits قابلیت همگام‌سازی زنده با محافظت ضدشمارش تکراری دارند.
              </p>
            </div>
          </div>

          {selectedCycle.closedSnapshot ? (
            <div className="space-y-2.5">
              <p className="text-[12.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                نمایش اسنپ‌شات قفل‌شده پایان دوره (تغییرناپذیر):
              </p>
              {selectedCycle.closedSnapshot.map((obj) => (
                <div key={obj.goalId} className="p-3 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-bold text-[var(--ocean-ink)]">
                      {obj.goalCode} · {obj.title}
                    </p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                      {toPersianDigits(obj.keyResults.length)} نتیجه کلیدی
                    </p>
                  </div>
                  <span className="text-[15px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {obj.finalProgressPercent !== null ? `${toPersianDigits(obj.finalProgressPercent)}٪` : 'نامشخص'}
                  </span>
                </div>
              ))}
            </div>
          ) : cycleKrs.length === 0 ? (
            <p className="text-[13px] text-[var(--ocean-ink-muted)] py-6 text-center">
              هنوز نتیجه کلیدی در این چرخه تعریف نشده است.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ocean-border-subtle)] text-[11.5px] font-semibold text-[var(--ocean-ink-muted)]">
                    <th className="py-2.5 px-3">نتیجه کلیدی و هدف</th>
                    <th className="py-2.5 px-3">منبع داده</th>
                    <th className="py-2.5 px-3">مبنا / فعلی / هدف</th>
                    <th className="py-2.5 px-3">وزن</th>
                    <th className="py-2.5 px-3">پیشرفت</th>
                    <th className="py-2.5 px-3 text-left">اقدام</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ocean-border-subtle)] text-[12.5px]">
                  {cycleKrs.map((kr) => {
                    const parent = cycleGoals.find((g) => g.id === kr.objectiveGoalId);
                    const calc = computeKeyResultProgress(kr);
                    const isDerived = kr.measurementSource !== 'manual' && kr.measurementSource !== 'evidence';
                    return (
                      <tr key={kr.id}>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[var(--ocean-ink)]">
                            {kr.keyResultCode} · {kr.title}
                          </div>
                          {parent && (
                            <Link to={`/goals/${parent.id}`} className="text-[11px] text-[var(--ocean-primary)] hover:underline">
                              هدف: {parent.goalCode} · {parent.title}
                            </Link>
                          )}
                        </td>
                        <td className="py-3 px-3 text-[12px] text-[var(--ocean-ink-secondary)]">
                          {KR_SOURCE_LABELS[kr.measurementSource]}
                        </td>
                        <td className="py-3 px-3 tabular-nums text-[12px]">
                          {toPersianDigits(kr.startValue)} /{' '}
                          <strong>{kr.currentValue === null ? 'ثبت‌نشده' : toPersianDigits(kr.currentValue)}</strong> /{' '}
                          {toPersianDigits(kr.targetValue)} {kr.unit}
                        </td>
                        <td className="py-3 px-3 tabular-nums">{toPersianDigits(kr.weight)}</td>
                        <td className="py-3 px-3 tabular-nums font-bold text-[var(--ocean-ink)]">
                          {calc.isUnknown ? 'نامشخص' : `${toPersianDigits(calc.progressPercent ?? 0)}٪`}
                        </td>
                        <td className="py-3 px-3 text-left whitespace-nowrap">
                          {isDerived ? (
                            <OceanButton
                              size="sm"
                              variant="secondary"
                              icon={<RefreshCw className="w-3.5 h-3.5" />}
                              onClick={() => gh.syncDerivedKeyResult(kr.id)}
                            >
                              همگام‌سازی زنده
                            </OceanButton>
                          ) : (
                            parent && (
                              <Link to={`/goals/${parent.id}`} className="text-[12px] font-semibold text-[var(--ocean-primary)] hover:underline">
                                ثبت اندازه‌گیری
                              </Link>
                            )
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </OceanPanel>
      )}
    </PageSurface>
  );
};

/* ==================== 4. EXECUTION, CHECK-INS & REVIEWS (/goals/execution) ==================== */

export const GoalsExecutionReviewsPage: React.FC = () => {
  const gh = useGoalsHabits();
  const [selectedGoalId, setSelectedGoalId] = useState(gh.visibleGoals[0]?.id ?? '');
  const [summary, setSummary] = useState('');
  const [confidence, setConfidence] = useState<ConfidenceLevel>('high');
  const [blockers, setBlockers] = useState('');

  // Quick review form
  const [revGoalId, setRevGoalId] = useState(gh.visibleGoals[0]?.id ?? '');
  const [revType, setRevType] = useState<GoalReviewType>('manager');
  const [revScore, setRevScore] = useState('78');
  const [revText, setRevText] = useState('');

  const staleGoals = gh.visibleGoals.filter(
    (g) => g.status === 'active' && gh.goalMetricsMap[g.id]?.health.staleCheckIn
  );

  return (
    <PageSurface className="space-y-5">
      <GoalsNavHeader
        title="چک‌این‌های دوره‌ای، ابتکارات اجرایی و چرخه بازبینی"
        subtitle="ثبت سریع چک‌این، پایش اهداف دارای چک‌این معوق و ارسال ارزیابی‌های رسمی به کارتابل گردش‌کار (Workflows)."
        demoDate={gh.goalDemoDate}
        onChangeDemoDate={gh.setGoalDemoClock}
      />

      {staleGoals.length > 0 && (
        <OceanPanel className="border-amber-400/50 bg-amber-50/50 dark:bg-amber-950/20 space-y-2">
          <div className="flex items-center gap-2 text-[13px] font-bold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{toPersianDigits(staleGoals.length)} هدف فعال دارای چک‌این معوق هستند:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {staleGoals.map((g) => (
              <Link
                key={g.id}
                to={`/goals/${g.id}`}
                className="text-[12px] font-semibold text-amber-900 dark:text-amber-200 underline underline-offset-2"
              >
                {g.goalCode} · {g.title}
              </Link>
            ))}
          </div>
        </OceanPanel>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Quick Check-In + Feed */}
        <OceanPanel className="space-y-4">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[var(--ocean-primary)]" />
            <span>ثبت چک‌این سریع هدف</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <OceanField label="انتخاب هدف">
              <CustomSelect
                value={selectedGoalId}
                onChange={setSelectedGoalId}
                options={gh.visibleGoals.map((g) => ({ value: g.id, label: `${g.goalCode} · ${g.title}` }))}
              />
            </OceanField>
            <OceanField label="سطح اعتماد">
              <CustomSelect
                value={confidence}
                onChange={(v) => setConfidence(v as ConfidenceLevel)}
                options={[
                  { value: 'high', label: 'بالا (در مسیر)' },
                  { value: 'medium', label: 'متوسط' },
                  { value: 'low', label: 'پایین (در خطر)' },
                ]}
              />
            </OceanField>
          </div>
          <OceanField label="خلاصه وضعیت و پیشرفت">
            <OceanTextarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="پیشرفت کلیدی این هفته..." />
          </OceanField>
          <OceanField label="موانع احتمالی">
            <OceanInput value={blockers} onChange={(e) => setBlockers(e.target.value)} />
          </OceanField>
          <OceanButton
            size="sm"
            variant="primary"
            onClick={() => {
              if (!selectedGoalId) return;
              gh.recordGoalCheckIn({
                goalId: selectedGoalId,
                progressSummary: summary,
                confidenceLevel: confidence,
                blockers,
                nextActions: '',
              });
              setSummary('');
              setBlockers('');
            }}
          >
            ثبت چک‌این
          </OceanButton>

          <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
            <p className="text-[12.5px] font-bold text-[var(--ocean-ink)]">آخرین چک‌این‌های فضای کاری</p>
            {gh.wsCheckIns.slice(0, 6).map((ci) => {
              const g = gh.visibleGoals.find((x) => x.id === ci.goalId);
              return (
                <div key={ci.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)] text-[12px] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--ocean-ink)]">{g ? `${g.goalCode} · ${g.title}` : ci.goalId}</span>
                    <span className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                      {toPersianDigits(formatIsoAsJalaliLabel(ci.completedAt || ci.scheduledAt))}
                    </span>
                  </div>
                  <p className="text-[var(--ocean-ink-secondary)]">{ci.progressSummary}</p>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        {/* Formal Reviews & Workflows */}
        <OceanPanel className="space-y-4">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>بازبینی رسمی و ارسال به گردش‌کار تأیید</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <OceanField label="هدف">
              <CustomSelect
                value={revGoalId}
                onChange={setRevGoalId}
                options={gh.visibleGoals.map((g) => ({ value: g.id, label: `${g.goalCode} · ${g.title}` }))}
              />
            </OceanField>
            <OceanField label="نوع ارزیابی">
              <CustomSelect
                value={revType}
                onChange={(v) => setRevType(v as GoalReviewType)}
                options={[
                  { value: 'self', label: 'خودارزیابی مالک' },
                  { value: 'manager', label: 'بازبینی مدیر' },
                  { value: 'team', label: 'بازبینی تیمی' },
                  { value: 'end_of_cycle', label: 'پایان دوره' },
                ]}
              />
            </OceanField>
            <OceanField label="امتیاز (۰-۱۰۰)">
              <OceanInput type="number" value={revScore} onChange={(e) => setRevScore(e.target.value)} />
            </OceanField>
          </div>
          <OceanField label="متن ارزیابی رسمی">
            <OceanTextarea rows={2} value={revText} onChange={(e) => setRevText(e.target.value)} placeholder="جمع‌بندی نتایج و پیشنهاد تایید..." />
          </OceanField>
          <div className="flex flex-wrap gap-2">
            <OceanButton
              size="sm"
              variant="primary"
              onClick={() => {
                if (!revGoalId) return;
                gh.submitGoalReview({
                  goalId: revGoalId,
                  reviewType: revType,
                  assessment: revText,
                  finalScore: Number(revScore) || 0,
                  comments: '',
                  finalizeNow: false,
                  sendToWorkflow: true,
                });
                setRevText('');
              }}
            >
              ارسال برای تأیید در Workflows
            </OceanButton>
            <OceanButton
              size="sm"
              variant="secondary"
              onClick={() => {
                if (!revGoalId) return;
                gh.submitGoalReview({
                  goalId: revGoalId,
                  reviewType: revType,
                  assessment: revText,
                  finalScore: Number(revScore) || 0,
                  comments: '',
                  finalizeNow: true,
                  sendToWorkflow: false,
                });
                setRevText('');
              }}
            >
              نهایی‌سازی و قفل اسنپ‌شات
            </OceanButton>
          </div>

          <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
            <p className="text-[12.5px] font-bold text-[var(--ocean-ink)]">
              بازبینی‌های ثبت‌شده ({toPersianDigits(gh.wsReviews.length)})
            </p>
            {gh.wsReviews.map((rev) => {
              const g = gh.visibleGoals.find((x) => x.id === rev.goalId);
              return (
                <div key={rev.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)] text-[12px] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--ocean-ink)]">
                      {g ? `${g.goalCode} · ${g.title}` : rev.goalId}
                    </span>
                    <OceanStatusBadge
                      tone={rev.status === 'finalized' ? 'success' : 'info'}
                      label={rev.status === 'finalized' ? `نهایی (${toPersianDigits(rev.finalScore ?? 0)}٪)` : 'در گردش‌کار'}
                    />
                  </div>
                  <p className="text-[var(--ocean-ink-secondary)]">{rev.assessment}</p>
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};

/* ==================== 5. GOALS REPORTS & ANALYTICS (/goals/reports) ==================== */

export const GoalsReportsPage: React.FC = () => {
  const gh = useGoalsHabits();
  const rep = gh.goalsReport;

  return (
    <PageSurface className="space-y-5">
      <GoalsNavHeader
        title="گزارش‌ها و تحلیل عملکرد اهداف و OKR"
        subtitle="تمام شاخص‌ها مستقیماً از رکوردهای واقعی اهداف، نتایج کلیدی، چک‌این‌ها و اسنپ‌شات چرخه‌های بسته‌شده محاسبه می‌شوند."
        demoDate={gh.goalDemoDate}
        onChangeDemoDate={gh.setGoalDemoClock}
        actions={
          <OceanButton
            size="sm"
            variant="secondary"
            icon={<Printer className="w-3.5 h-3.5" />}
            onClick={() => window.print()}
          >
            چاپ / خروجی PDF
          </OceanButton>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">نرخ تحقق نتایج کلیدی (KR)</p>
          <p className="text-[22px] font-bold text-[var(--ocean-ink)] tabular-nums">
            {rep.keyResultAchievementRate !== null ? `${toPersianDigits(rep.keyResultAchievementRate)}٪` : 'نامشخص'}
          </p>
        </OceanPanel>
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">نرخ انضباط چک‌این</p>
          <p className="text-[22px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {rep.checkInComplianceRate !== null ? `${toPersianDigits(rep.checkInComplianceRate)}٪` : 'نامشخص'}
          </p>
        </OceanPanel>
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">میانگین پیشرفت فضای کاری</p>
          <p className="text-[22px] font-bold text-[var(--ocean-primary)] tabular-nums">
            {rep.averageGoalProgress !== null ? `${toPersianDigits(rep.averageGoalProgress)}٪` : 'نامشخص'}
          </p>
        </OceanPanel>
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">نرخ تکمیل نقاط عطف</p>
          <p className="text-[22px] font-bold text-[var(--ocean-ink)] tabular-nums">
            {rep.milestoneCompletionRate !== null ? `${toPersianDigits(rep.milestoneCompletionRate)}٪` : 'نامشخص'}
          </p>
        </OceanPanel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Health Breakdown */}
        <OceanPanel className="space-y-3.5">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">توزیع سلامت اهداف (Goal Health)</h2>
          <div className="space-y-2.5">
            {(Object.entries(rep.healthDistribution) as Array<[keyof typeof rep.healthDistribution, number]>).map(([k, count]) => {
              const pct = rep.totalGoals > 0 ? Math.round((count / rep.totalGoals) * 100) : 0;
              return (
                <div key={k} className="space-y-1">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-medium text-[var(--ocean-ink)]">{GOAL_HEALTH_LABELS[k]}</span>
                    <span className="tabular-nums text-[var(--ocean-ink-secondary)]">
                      {toPersianDigits(count)} هدف ({toPersianDigits(pct)}٪)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full ${
                        k === 'on_track' || k === 'completed'
                          ? 'bg-emerald-500'
                          : k === 'at_risk'
                            ? 'bg-amber-500'
                            : k === 'off_track'
                              ? 'bg-rose-500'
                              : 'bg-slate-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        {/* Cycle Comparison */}
        <OceanPanel className="space-y-3.5">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">مقایسه چرخه‌های OKR (اسنپ‌شات تاریخی در برابر جاری)</h2>
          <div className="divide-y divide-[var(--ocean-border-subtle)] text-[12.5px]">
            {rep.cycleComparisons.map((cs) => (
              <div key={cs.cycleId} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[var(--ocean-ink)]">{cs.name}</p>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                    وضعیت: {OKR_CYCLE_STATUS_LABELS[cs.status]} · {toPersianDigits(cs.goalsCount)} هدف
                  </p>
                </div>
                <div className="text-left tabular-nums font-bold text-[var(--ocean-ink)]">
                  {cs.scorePercent !== null ? `${toPersianDigits(cs.scorePercent)}٪` : 'نامشخص'}
                </div>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};

/* ==================== 6. GOALS ADMIN, MIGRATION & BACKUP (/goals/admin) ==================== */

export const GoalsAdminPage: React.FC = () => {
  const gh = useGoalsHabits();
  const [importText, setImportText] = useState('');
  const [exportedPreview, setExportedPreview] = useState('');

  return (
    <PageSurface className="space-y-5">
      <GoalsNavHeader
        title="تنظیمات، مهاجرت غیرمخرب v12 و پشتیبان‌گیری اهداف"
        subtitle="پایش سلامت مخزن نسخه ۱۲، پیوند غیرمخرب اهداف منابع انسانی (HRM)، خروجی/بازیابی JSON و گزارش ممیزی کامل."
        demoDate={gh.goalDemoDate}
        onChangeDemoDate={gh.setGoalDemoClock}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Migration v12 Status */}
        <OceanPanel className="space-y-3.5">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <Database className="w-4 h-4 text-[var(--ocean-primary)]" />
            <span>وضعیت مهاجرت مخزن یکپارچه (Schema v{toPersianDigits(gh.repo.schemaVersion)})</span>
          </h2>
          {gh.migrationMeta ? (
            <div className="grid grid-cols-2 gap-2.5 text-[12px]">
              <div className="p-3 rounded-xl bg-[var(--ocean-surface-muted)]">
                <p className="text-[var(--ocean-ink-muted)]">اهداف HRM متصل‌شده بدون تخریب</p>
                <p className="text-[16px] font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {toPersianDigits(gh.migrationMeta.preservedHrmGoalsLinkedCount)} رکورد
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--ocean-surface-muted)]">
                <p className="text-[var(--ocean-ink-muted)]">دفعات اجرای Idempotent</p>
                <p className="text-[16px] font-bold tabular-nums text-[var(--ocean-ink)]">
                  {toPersianDigits(gh.migrationMeta.migrationRuns)} بار
                </p>
              </div>
            </div>
          ) : (
            <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">مخزن مستقیماً با نسخه ۱۲ راه‌اندازی شده است.</p>
          )}
          <div className="flex items-center gap-2">
            <OceanButton size="sm" variant="secondary" icon={<ShieldCheck className="w-3.5 h-3.5" />} onClick={gh.runMigrationDiagnostics}>
              بررسی و اجرای مجدد مهاجرت v12 (بدون تکرار)
            </OceanButton>
          </div>
        </OceanPanel>

        {/* Backup & Validated Import */}
        <OceanPanel className="space-y-3.5">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">خروجی پشتیبان و بازیابی ایمن JSON</h2>
          <div className="flex flex-wrap items-center gap-2">
            <OceanButton
              size="sm"
              variant="secondary"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() => setExportedPreview(gh.exportBackupJson())}
            >
              تولید فایل پشتیبان JSON
            </OceanButton>
          </div>
          {exportedPreview && (
            <OceanTextarea rows={4} value={exportedPreview} readOnly dir="ltr" className="font-mono text-[11px]" />
          )}
          <OceanField label="بازیابی اهداف از JSON معتبر">
            <OceanTextarea
              rows={3}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              dir="ltr"
              placeholder='{"schemaVersion":12,"goals":[...]}'
              className="font-mono text-[11.5px]"
            />
          </OceanField>
          <OceanButton
            size="sm"
            variant="primary"
            icon={<Upload className="w-3.5 h-3.5" />}
            onClick={() => {
              const res = gh.importGoalsFromJson(importText);
              if (res.ok) setImportText('');
            }}
          >
            اعتبارسنجی و بازیابی ایمن
          </OceanButton>
        </OceanPanel>
      </div>

      {/* Audit Log */}
      <OceanPanel className="space-y-3">
        <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">تاریخچه ممیزی اهداف ({toPersianDigits(gh.wsGoalAudit.length)})</h2>
        <div className="divide-y divide-[var(--ocean-border-subtle)] text-[12px]">
          {gh.wsGoalAudit.slice(0, 15).map((ev) => (
            <div key={ev.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--ocean-ink)]">{ev.summary}</span>
              <span className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                {ev.actorName} · {toPersianDigits(formatIsoAsJalaliLabel(ev.createdAt))}
              </span>
            </div>
          ))}
        </div>
      </OceanPanel>
    </PageSurface>
  );
};
