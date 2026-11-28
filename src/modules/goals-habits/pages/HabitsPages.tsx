import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Flame,
  History,
  Link2,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  Printer,
  Shield,
  Sparkles,
  Users,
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
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { Checkbox } from '../../../components/ui/Checkbox';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { formatIsoAsJalaliLabel } from '../../../domain/jalali';
import { addIsoDays } from '../engine';
import {
  HABIT_FREQUENCY_LABELS,
  HABIT_MEASUREMENT_LABELS,
  HABIT_STATUS_LABELS,
  HABIT_TYPE_LABELS,
  HABIT_VISIBILITY_LABELS,
  type HabitExceptionStreakPolicy,
  type HabitExceptionType,
  type HabitFrequency,
  type HabitMeasurementType,
  type HabitType,
  type HabitVisibility,
} from '../types';
import { DEMO_VIEWERS, useGoalsHabits } from '../useGoalsHabits';
import { HabitsNavHeader } from '../components/HabitsNavHeader';

const WEEKDAY_OPTIONS: Array<{ idx: number; label: string }> = [
  { idx: 6, label: 'شنبه' },
  { idx: 0, label: 'یکشنبه' },
  { idx: 1, label: 'دوشنبه' },
  { idx: 2, label: 'سه‌شنبه' },
  { idx: 3, label: 'چهارشنبه' },
  { idx: 4, label: 'پنجشنبه' },
  { idx: 5, label: 'جمعه' },
];

function occStatusLabel(status: string): string {
  const map: Record<string, string> = {
    pending_in_progress: 'در جریان امروز',
    completed: 'تکمیل‌شده',
    partial: 'تکمیل جزئی',
    missed: 'از دست رفته',
    skipped: 'ردشده',
    excused: 'معاف / موجه',
    paused: 'متوقف موقت',
    pending: 'در انتظار امروز',
    future: 'آینده',
  };
  return map[status] ?? status;
}

function occStatusTone(status: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'completed') return 'success';
  if (status === 'partial' || status === 'pending' || status === 'pending_in_progress') return 'info';
  if (status === 'excused' || status === 'paused') return 'warning';
  if (status === 'missed') return 'danger';
  return 'neutral';
}

/* ==================== 1. HABITS TODAY & CHECK-IN WORKBENCH (/habits) ==================== */

export const HabitsOverviewPage: React.FC = () => {
  const gh = useGoalsHabits();
  const [deltaByHabit, setDeltaByHabit] = useState<Record<string, string>>({});
  const [checklistSelection, setChecklistSelection] = useState<Record<string, string[]>>({});

  const activeHabits = gh.myHabits.filter((h) => h.status === 'active');

  const todaySummary = useMemo(() => {
    let scheduled = 0;
    let completed = 0;
    for (const h of activeHabits) {
      const occs = gh.occurrencesByHabit[h.id] ?? [];
      const todayOcc = occs.find(
        (o) => o.scheduledDate <= gh.habitDemoDate && o.periodEndDate >= gh.habitDemoDate
      );
      if (todayOcc) {
        scheduled += 1;
        if (todayOcc.status === 'completed') completed += 1;
      }
    }
    return { scheduled, completed };
  }, [activeHabits, gh.occurrencesByHabit, gh.habitDemoDate]);

  return (
    <PageSurface className="space-y-5">
      <HabitsNavHeader
        title="میز امروز عادت‌ها و ثبت پیگیری سریع"
        subtitle="ثبت روزانه عادت‌های فردی با تجمیع خودکار مدت‌زمان و مقدار، تأیید صریح عادت‌های پرهیزی و محاسبه دقیق رشته (Streak) بر اساس دوره‌های واجد شرایط."
        demoDate={gh.habitDemoDate}
        demoTime={gh.habitDemoTime}
        onChangeDemoClock={gh.setHabitDemoClock}
        currentUserId={gh.currentUserId}
        onChangeViewer={gh.setSimulatedViewerId}
        hiddenPrivateCount={gh.hiddenPrivateHabitsCount}
      />

      {/* Due In-App Reminders */}
      {gh.dueHabitReminders.length > 0 && (
        <OceanPanel className="border-amber-400/50 bg-amber-50/50 dark:bg-amber-950/20 space-y-2.5">
          <div className="flex items-center gap-2 text-[13px] font-bold text-amber-900 dark:text-amber-300">
            <Bell className="w-4 h-4 shrink-0" />
            <span>یادآورهای سررسید شده برای ساعت {toPersianDigits(gh.habitDemoTime)}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {gh.dueHabitReminders.map((rem) => (
              <div
                key={`${rem.reminder.id}::${rem.occurrenceKey}`}
                className="p-2.5 rounded-xl bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2 text-[12px]"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[var(--ocean-ink)] truncate">{rem.habit.title}</p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                    ساعت یادآور: {toPersianDigits(rem.reminder.reminderTime)}
                  </p>
                </div>
                <OceanButton
                  size="sm"
                  variant="secondary"
                  onClick={() => gh.dismissHabitReminder(rem.reminder.id, rem.occurrenceKey, false)}
                >
                  رد یادآور
                </OceanButton>
              </div>
            ))}
          </div>
        </OceanPanel>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">پیشرفت عادت‌های امروز من</p>
          <p className="text-[22px] font-bold text-[var(--ocean-ink)] tabular-nums">
            {toPersianDigits(todaySummary.completed)} / {toPersianDigits(todaySummary.scheduled)}
          </p>
        </OceanPanel>
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">عادت‌های فعال من</p>
          <p className="text-[22px] font-bold text-[var(--ocean-primary)] tabular-nums">
            {toPersianDigits(activeHabits.length)}
          </p>
        </OceanPanel>
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">دستاوردهای واقعی کسب‌شده</p>
          <p className="text-[22px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {toPersianDigits(gh.wsHabitAwards.filter((a) => a.status === 'active').length)}
          </p>
        </OceanPanel>
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">خلاصه‌های اشتراک‌گذاری‌شده دیگران</p>
          <p className="text-[22px] font-bold text-[var(--ocean-ink-secondary)] tabular-nums">
            {toPersianDigits(gh.sharedHabitsSummaries.length)}
          </p>
        </OceanPanel>
      </div>

      {/* Today's Interactive Habit Cards */}
      {activeHabits.length === 0 ? (
        <OceanPanel className="py-10 text-center space-y-2">
          <p className="text-[14px] font-bold text-[var(--ocean-ink)]">
            برای مشاهده‌گر فعلی ({gh.currentUserName}) عادت فعالی در این فضا ثبت نشده است.
          </p>
          <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">
            می‌توانید از بخش «فهرست، برنامه و الگوها» عادت جدیدی تعریف کنید (با حریم خصوصی پیش‌فرض کاملاً خصوصی).
          </p>
        </OceanPanel>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {activeHabits.map((habit) => {
            const occs = gh.occurrencesByHabit[habit.id] ?? [];
            const todayOcc = occs.find(
              (o) => o.scheduledDate <= gh.habitDemoDate && o.periodEndDate >= gh.habitDemoDate
            );
            const analytics = gh.getHabitAnalytics(habit);
            const deltaVal = deltaByHabit[habit.id] ?? String(habit.measurementType === 'duration' ? 15 : 1);
            const checkedSteps = checklistSelection[habit.id] ?? [];

            return (
              <OceanPanel key={habit.id} className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-[11px] text-[var(--ocean-ink-muted)]">
                      <span>{HABIT_TYPE_LABELS[habit.habitType]}</span>
                      <span>·</span>
                      <span>{HABIT_MEASUREMENT_LABELS[habit.measurementType]}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Lock className="w-3 h-3" />
                        {HABIT_VISIBILITY_LABELS[habit.visibility].split(' ')[0]}
                      </span>
                    </div>
                    <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">{habit.title}</h3>
                    {habit.description && (
                      <p className="text-[12px] text-[var(--ocean-ink-muted)] line-clamp-2">{habit.description}</p>
                    )}
                  </div>
                  <div className="text-left shrink-0 space-y-1">
                    {todayOcc && (
                      <OceanStatusBadge tone={occStatusTone(todayOcc.status)} label={occStatusLabel(todayOcc.status)} />
                    )}
                    <div className="text-[11.5px] font-bold text-amber-600 dark:text-amber-400 tabular-nums flex items-center justify-end gap-1">
                      <Flame className="w-3.5 h-3.5" />
                      <span>رشته: {toPersianDigits(analytics.streak.currentStreak)}</span>
                    </div>
                  </div>
                </div>

                {/* Progress meter for today/current period */}
                {todayOcc && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[12px] tabular-nums">
                      <span className="text-[var(--ocean-ink-secondary)]">
                        دوره جاری ({todayOcc.periodKey.startsWith('W:') ? 'سهمیه هفتگی' : toPersianDigits(formatIsoAsJalaliLabel(todayOcc.scheduledDate))})
                      </span>
                      <span className="font-bold text-[var(--ocean-ink)]">
                        {toPersianDigits(todayOcc.actualValue)} از {toPersianDigits(todayOcc.targetValue)} {habit.targetUnit}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{
                          width: `${Math.min(100, Math.round((todayOcc.actualValue / Math.max(1, todayOcc.targetValue)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Measurement-specific Check-In Controls */}
                <div className="pt-2 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
                  {habit.measurementType === 'avoidance' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        عادت پرهیزی هرگز خودکار تکمیل نمی‌شود؛ تأیید صریح لازم است.
                      </span>
                      <div className="flex items-center gap-2">
                        <OceanButton
                          size="sm"
                          variant="primary"
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          onClick={() =>
                            gh.logHabitEntry({
                              habitId: habit.id,
                              effectiveDate: gh.habitDemoDate,
                              measurementValue: 1,
                              completionStatus: 'avoided_confirmed',
                              note: 'تأیید صریح رعایت پرهیز امروز',
                            })
                          }
                        >
                          تأیید صریح رعایت امروز
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            gh.logHabitEntry({
                              habitId: habit.id,
                              effectiveDate: gh.habitDemoDate,
                              measurementValue: 0,
                              completionStatus: 'relapsed',
                              note: 'ثبت لغزش برای بررسی علت',
                            })
                          }
                        >
                          ثبت لغزش
                        </OceanButton>
                      </div>
                    </div>
                  ) : habit.measurementType === 'checklist' && habit.checklistSteps ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-3">
                        {habit.checklistSteps.map((step) => {
                          const isChecked = checkedSteps.includes(step);
                          return (
                            <Checkbox
                              key={step}
                              checked={isChecked}
                              onChange={(val) =>
                                setChecklistSelection((prev) => ({
                                  ...prev,
                                  [habit.id]: val
                                    ? Array.from(new Set([...(prev[habit.id] ?? []), step]))
                                    : (prev[habit.id] ?? []).filter((s) => s !== step),
                                }))
                              }
                              label={step}
                            />
                          );
                        })}
                      </div>
                      <OceanButton
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          gh.logHabitEntry({
                            habitId: habit.id,
                            effectiveDate: gh.habitDemoDate,
                            measurementValue: checkedSteps.length,
                            checklistCompletedSteps: checkedSteps,
                            completionStatus: checkedSteps.length >= habit.checklistSteps!.length ? 'completed' : 'partial',
                            note: `${checkedSteps.length} گام از چک‌لیست انجام شد`,
                          })
                        }
                      >
                        ثبت مراحل انتخاب‌شده ({toPersianDigits(checkedSteps.length)}/{toPersianDigits(habit.checklistSteps.length)})
                      </OceanButton>
                    </div>
                  ) : habit.measurementType === 'duration' || habit.measurementType === 'quantity' || habit.measurementType === 'count' ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="w-28">
                        <OceanInput
                          type="number"
                          value={deltaVal}
                          onChange={(e) => setDeltaByHabit((p) => ({ ...p, [habit.id]: e.target.value }))}
                          aria-label={`مقدار جدید برای ${habit.title}`}
                        />
                      </div>
                      <span className="text-[12px] text-[var(--ocean-ink-muted)]">{habit.targetUnit}</span>
                      <OceanButton
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          gh.logHabitEntry({
                            habitId: habit.id,
                            effectiveDate: gh.habitDemoDate,
                            measurementValue: Math.max(0, Number(deltaVal) || 0),
                            note: 'ثبت جلسه تجمیعی امروز',
                          })
                        }
                      >
                        افزودن به تجمیع امروز
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          gh.logHabitEntry({
                            habitId: habit.id,
                            effectiveDate: gh.habitDemoDate,
                            measurementValue: habit.targetValue,
                            completionStatus: 'completed',
                            note: 'تکمیل کامل هدف دوره',
                          })
                        }
                      >
                        تکمیل کامل ({toPersianDigits(habit.targetValue)})
                      </OceanButton>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <OceanButton
                        size="sm"
                        variant="primary"
                        icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        onClick={() =>
                          gh.logHabitEntry({
                            habitId: habit.id,
                            effectiveDate: gh.habitDemoDate,
                            measurementValue: habit.targetValue,
                            completionStatus: 'completed',
                            note: 'ثبت انجام عادت امروز',
                          })
                        }
                      >
                        انجام شد
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          gh.logHabitEntry({
                            habitId: habit.id,
                            effectiveDate: gh.habitDemoDate,
                            measurementValue: 0,
                            completionStatus: 'skipped',
                            note: 'رد کردن عادت امروز',
                          })
                        }
                      >
                        رد کردن
                      </OceanButton>
                    </div>
                  )}
                </div>
              </OceanPanel>
            );
          })}
        </div>
      )}

      {/* Explicitly Shared Summaries (Privacy-Safe) */}
      {gh.sharedHabitsSummaries.length > 0 && (
        <OceanPanel className="space-y-3">
          <h2 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--ocean-primary)]" />
            <span>خلاصه عادت‌های اشتراک‌گذاری‌شده با شما (فقط خلاصه مجاز · بدون یادداشت خصوصی)</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {gh.sharedHabitsSummaries.map((sh) => {
              const analytics = gh.getHabitAnalytics(sh);
              return (
                <div key={sh.id} className="p-3 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2 text-[12.5px]">
                  <div>
                    <p className="font-bold text-[var(--ocean-ink)]">{sh.title}</p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">مالک: {sh.ownerName}</p>
                  </div>
                  <div className="text-left tabular-nums">
                    <p className="font-bold text-emerald-600 dark:text-emerald-400">
                      ثبات:{' '}
                      {analytics.completionRatePercent !== null
                        ? `${toPersianDigits(analytics.completionRatePercent)}٪`
                        : '—'}
                    </p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                      رشته فعلی: {toPersianDigits(analytics.streak.currentStreak)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>
      )}
    </PageSurface>
  );
};

/* ==================== 2. DIRECTORY, SCHEDULE VERSIONS & TEMPLATES (/habits/directory) ==================== */

export const HabitsDirectoryPage: React.FC = () => {
  const gh = useGoalsHabits();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [habitType, setHabitType] = useState<HabitType>('productivity');
  const [measurementType, setMeasurementType] = useState<HabitMeasurementType>('duration');
  const [targetValue, setTargetValue] = useState('30');
  const [targetUnit, setTargetUnit] = useState('دقیقه');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');
  const [weekdays, setWeekdays] = useState<number[]>([6, 0, 1, 2, 3]);
  const [weeklyQuota, setWeeklyQuota] = useState('3');
  const [scheduledTime, setScheduledTime] = useState('08:30');
  const [startDate, setStartDate] = useState(gh.habitDemoDate);
  const [visibility, setVisibility] = useState<HabitVisibility>('private');

  // Schedule Version Editor (Scenario H)
  const [editSchedHabitId, setEditSchedHabitId] = useState<string | null>(null);
  const [schedFreq, setSchedFreq] = useState<HabitFrequency>('specific_weekdays');
  const [schedDays, setSchedDays] = useState<number[]>([6, 1, 3]);
  const [schedEffFrom, setSchedEffFrom] = useState(addIsoDays(gh.habitDemoDate, 1));
  const [schedTime, setSchedTime] = useState('09:00');
  const [schedQuota, setSchedQuota] = useState('3');

  return (
    <PageSurface className="space-y-5">
      <HabitsNavHeader
        title="فهرست عادت‌ها، نسخه‌بندی زمان‌بندی و الگوها"
        subtitle="تعریف عادت‌های جدید با حریم خصوصی پیش‌فرض، تغییر برنامه آینده بدون بازنویسی سوابق گذشته (نسخه‌بندی زمان‌بندی) و الگوهای آماده."
        demoDate={gh.habitDemoDate}
        demoTime={gh.habitDemoTime}
        onChangeDemoClock={gh.setHabitDemoClock}
        currentUserId={gh.currentUserId}
        onChangeViewer={gh.setSimulatedViewerId}
        hiddenPrivateCount={gh.hiddenPrivateHabitsCount}
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Existing Habits + Schedule Version Splitter */}
        <div className="xl:col-span-2 space-y-3.5">
          {gh.myHabits.map((h) => {
            const versions = gh.wsHabitScheduleVersions
              .filter((v) => v.habitId === h.id)
              .sort((a, b) => b.versionNumber - a.versionNumber);
            const activeVer = versions[0];
            return (
              <OceanPanel key={h.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">{h.title}</h3>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                      {HABIT_TYPE_LABELS[h.habitType]} · هدف: {toPersianDigits(h.targetValue)} {h.targetUnit} ·{' '}
                      {activeVer ? HABIT_FREQUENCY_LABELS[activeVer.frequency] : 'روزانه'} · ساعت{' '}
                      {toPersianDigits(activeVer?.scheduledTime || '09:00')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <OceanStatusBadge
                      tone={h.status === 'active' ? 'success' : h.status === 'paused' ? 'warning' : 'neutral'}
                      label={HABIT_STATUS_LABELS[h.status]}
                    />
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      icon={<CalendarClock className="w-3.5 h-3.5" />}
                      onClick={() => setEditSchedHabitId(editSchedHabitId === h.id ? null : h.id)}
                    >
                      نسخه زمان‌بندی ({toPersianDigits(versions.length)})
                    </OceanButton>
                    {h.status === 'active' ? (
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        icon={<PauseCircle className="w-3.5 h-3.5" />}
                        onClick={() => gh.updateHabitStatus(h.id, 'paused')}
                      >
                        توقف موقت
                      </OceanButton>
                    ) : (
                      <OceanButton
                        size="sm"
                        variant="primary"
                        icon={<PlayCircle className="w-3.5 h-3.5" />}
                        onClick={() => gh.updateHabitStatus(h.id, 'active')}
                      >
                        فعال‌سازی
                      </OceanButton>
                    )}
                  </div>
                </div>

                {/* Schedule versions timeline */}
                <div className="flex flex-wrap gap-2 text-[11px] text-[var(--ocean-ink-muted)]">
                  {versions.map((v) => (
                    <span key={v.id} className="px-2.5 py-1 rounded-lg bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border-subtle)] tabular-nums">
                      v{toPersianDigits(v.versionNumber)}: {HABIT_FREQUENCY_LABELS[v.frequency]} · از{' '}
                      {toPersianDigits(formatIsoAsJalaliLabel(v.effectiveFrom))}
                      {v.effectiveTo ? ` تا ${toPersianDigits(formatIsoAsJalaliLabel(v.effectiveTo))}` : ' (فعال)'}
                    </span>
                  ))}
                </div>

                {/* Inline Effective-Date Schedule Version Form */}
                {editSchedHabitId === h.id && (
                  <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-3">
                    <p className="text-[12px] font-semibold text-[var(--ocean-ink)]">
                      تعریف نسخه زمان‌بندی جدید (تغییر فقط از تاریخ مؤثر به بعد اعمال می‌شود و سوابق گذشته دست‌نخورده می‌ماند)
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      <OceanField label="الگوی تکرار جدید">
                        <CustomSelect
                          value={schedFreq}
                          onChange={(v) => setSchedFreq(v as HabitFrequency)}
                          options={Object.entries(HABIT_FREQUENCY_LABELS).map(([k, v]) => ({ value: k, label: v }))}
                        />
                      </OceanField>
                      <OceanField label="تاریخ شروع نسخه جدید">
                        <OceanInput type="date" value={schedEffFrom} onChange={(e) => setSchedEffFrom(e.target.value)} />
                      </OceanField>
                      <OceanField label="ساعت یادآور">
                        <OceanInput type="time" value={schedTime} onChange={(e) => setSchedTime(e.target.value)} />
                      </OceanField>
                    </div>
                    {schedFreq === 'specific_weekdays' && (
                      <div className="flex flex-wrap gap-3">
                        {WEEKDAY_OPTIONS.map((wd) => (
                          <Checkbox
                            key={wd.idx}
                            checked={schedDays.includes(wd.idx)}
                            onChange={(checked) =>
                              setSchedDays((prev) =>
                                checked ? Array.from(new Set([...prev, wd.idx])) : prev.filter((x) => x !== wd.idx)
                              )
                            }
                            label={wd.label}
                          />
                        ))}
                      </div>
                    )}
                    {schedFreq === 'flexible_weekly' && (
                      <OceanField label="تعداد دفعات هدف در هفته">
                        <OceanInput type="number" value={schedQuota} onChange={(e) => setSchedQuota(e.target.value)} />
                      </OceanField>
                    )}
                    <div className="flex justify-end gap-2">
                      <OceanButton size="sm" variant="secondary" onClick={() => setEditSchedHabitId(null)}>
                        انصراف
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          gh.updateHabitScheduleVersion({
                            habitId: h.id,
                            frequency: schedFreq,
                            weekdays: schedDays,
                            interval: 2,
                            targetOccurrencesPerPeriod: Number(schedQuota) || 3,
                            scheduledTime: schedTime,
                            effectiveFrom: schedEffFrom,
                          });
                          setEditSchedHabitId(null);
                        }}
                      >
                        ثبت نسخه جدید زمان‌بندی
                      </OceanButton>
                    </div>
                  </div>
                )}
              </OceanPanel>
            );
          })}
        </div>

        {/* Create Habit Sidebar Form */}
        <OceanPanel className="space-y-3 h-fit">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[var(--ocean-primary)]" />
            <span>تعریف عادت جدید (پیش‌فرض خصوصی)</span>
          </h2>
          <OceanField label="عنوان عادت">
            <OceanInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً ۳۰ دقیقه مطالعه فنی روزانه" />
          </OceanField>
          <div className="grid grid-cols-2 gap-2.5">
            <OceanField label="نوع عادت">
              <CustomSelect
                value={habitType}
                onChange={(v) => setHabitType(v as HabitType)}
                options={Object.entries(HABIT_TYPE_LABELS).map(([k, v]) => ({ value: k, label: v }))}
              />
            </OceanField>
            <OceanField label="روش اندازه‌گیری">
              <CustomSelect
                value={measurementType}
                onChange={(v) => setMeasurementType(v as HabitMeasurementType)}
                options={Object.entries(HABIT_MEASUREMENT_LABELS).map(([k, v]) => ({ value: k, label: v }))}
              />
            </OceanField>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <OceanField label="مقدار هدف">
              <OceanInput type="number" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} />
            </OceanField>
            <OceanField label="واحد">
              <OceanInput value={targetUnit} onChange={(e) => setTargetUnit(e.target.value)} placeholder="دقیقه / صفحه / بار" />
            </OceanField>
          </div>
          <OceanField label="برنامه تکرار">
            <CustomSelect
              value={frequency}
              onChange={(v) => setFrequency(v as HabitFrequency)}
              options={Object.entries(HABIT_FREQUENCY_LABELS).map(([k, v]) => ({ value: k, label: v }))}
            />
          </OceanField>
          {frequency === 'specific_weekdays' && (
            <div className="flex flex-wrap gap-2.5">
              {WEEKDAY_OPTIONS.map((wd) => (
                <Checkbox
                  key={wd.idx}
                  checked={weekdays.includes(wd.idx)}
                  onChange={(checked) =>
                    setWeekdays((prev) =>
                      checked ? Array.from(new Set([...prev, wd.idx])) : prev.filter((x) => x !== wd.idx)
                    )
                  }
                  label={wd.label}
                />
              ))}
            </div>
          )}
          {frequency === 'flexible_weekly' && (
            <OceanField label="سهمیه هفتگی (تعداد بار در هفته)">
              <OceanInput type="number" value={weeklyQuota} onChange={(e) => setWeeklyQuota(e.target.value)} />
            </OceanField>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <OceanField label="تاریخ شروع">
              <OceanInput type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </OceanField>
            <OceanField label="ساعت یادآور">
              <OceanInput type="time" value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} />
            </OceanField>
          </div>
          <OceanField label="سطح حریم خصوصی">
            <CustomSelect
              value={visibility}
              onChange={(v) => setVisibility(v as HabitVisibility)}
              options={Object.entries(HABIT_VISIBILITY_LABELS).map(([k, v]) => ({ value: k, label: v }))}
            />
          </OceanField>
          <OceanField label="توضیح (اختیاری)">
            <OceanInput value={description} onChange={(e) => setDescription(e.target.value)} />
          </OceanField>
          <OceanButton
            variant="primary"
            className="w-full"
            onClick={() => {
              const res = gh.createHabit({
                title,
                description,
                categoryId: gh.wsHabitCategories[0]?.id ?? 'hcat-learning',
                habitType,
                measurementType,
                targetValue: Number(targetValue) || 1,
                targetUnit,
                frequency,
                weekdays,
                targetOccurrencesPerPeriod: frequency === 'flexible_weekly' ? Number(weeklyQuota) || 3 : 1,
                scheduledTime,
                startDate,
                visibility,
              });
              if (res.ok) {
                setTitle('');
                setDescription('');
              }
            }}
          >
            ثبت عادت جدید
          </OceanButton>
        </OceanPanel>
      </div>

      {/* Templates */}
      <OceanPanel className="space-y-3.5">
        <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>الگوهای آماده ساخت عادت</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {gh.wsHabitTemplates.map((tpl) => (
            <div key={tpl.id} className="p-3.5 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] flex flex-col justify-between gap-2.5">
              <div>
                <p className="text-[13px] font-bold text-[var(--ocean-ink)]">{tpl.name}</p>
                <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-1">{tpl.description}</p>
              </div>
              <OceanButton
                size="sm"
                variant="secondary"
                onClick={() =>
                  gh.createHabit({
                    title: tpl.name,
                    description: tpl.description,
                    categoryId: gh.wsHabitCategories[0]?.id ?? 'hcat-learning',
                    habitType: tpl.habitType,
                    measurementType: tpl.measurementType,
                    targetValue: tpl.targetValue,
                    targetUnit: tpl.targetUnit,
                    frequency: tpl.frequency,
                    weekdays: tpl.weekdays,
                    targetOccurrencesPerPeriod: tpl.targetOccurrencesPerPeriod,
                    scheduledTime: '08:30',
                    startDate: gh.habitDemoDate,
                    visibility: 'private',
                    checklistSteps: tpl.checklistSteps,
                  })
                }
              >
                افزودن به عادت‌های من
              </OceanButton>
            </div>
          ))}
        </div>
      </OceanPanel>
    </PageSurface>
  );
};

/* ==================== 3. TRACKING MATRIX, EXCEPTIONS & JOURNAL (/habits/tracking) ==================== */

export const HabitsTrackingPage: React.FC = () => {
  const gh = useGoalsHabits();
  const [selectedHabitId, setSelectedHabitId] = useState(gh.myHabits[0]?.id ?? '');

  // Exception form
  const [exDate, setExDate] = useState(gh.habitDemoDate);
  const [exEndDate, setExEndDate] = useState('');
  const [exType, setExType] = useState<HabitExceptionType>('excused');
  const [exPolicy, setExPolicy] = useState<HabitExceptionStreakPolicy>('preserve_streak');
  const [exReason, setExReason] = useState('');

  // Revision state
  const [revisingEntryId, setRevisingEntryId] = useState<string | null>(null);
  const [revVal, setRevVal] = useState('');
  const [revNote, setRevNote] = useState('');

  // Reflection form
  const [refType, setRefType] = useState<'daily' | 'weekly' | 'obstacle' | 'lesson'>('weekly');
  const [refContent, setRefContent] = useState('');
  const [refObstacles, setRefObstacles] = useState('');
  const [refLessons, setRefLessons] = useState('');

  const selectedHabit = gh.myHabits.find((h) => h.id === selectedHabitId) ?? gh.myHabits[0] ?? null;
  const occs = selectedHabit ? (gh.occurrencesByHabit[selectedHabit.id] ?? []).slice(-14).reverse() : [];
  const activeEntries = selectedHabit ? gh.getActiveEntries(selectedHabit.id).slice(-10).reverse() : [];

  return (
    <PageSurface className="space-y-5">
      <HabitsNavHeader
        title="شبکه پیگیری، اصلاحات قابل ردیابی، استثناها و ژورنال"
        subtitle="مشاهده ۱۴ دوره اخیر هر عادت، ثبت اصلاحات تاریخی (با حفظ رکورد قبلی و بازمحاسبه خودکار رشته)، ثبت روزهای معاف و یادداشت‌های بازتابی."
        demoDate={gh.habitDemoDate}
        demoTime={gh.habitDemoTime}
        onChangeDemoClock={gh.setHabitDemoClock}
        currentUserId={gh.currentUserId}
        onChangeViewer={gh.setSimulatedViewerId}
        hiddenPrivateCount={gh.hiddenPrivateHabitsCount}
      />

      {selectedHabit ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[12.5px] font-semibold text-[var(--ocean-ink)]">عادت انتخابی:</span>
            <div className="w-72">
              <CustomSelect
                value={selectedHabit.id}
                onChange={setSelectedHabitId}
                options={gh.myHabits.map((h) => ({ value: h.id, label: h.title }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            {/* 14-Period Occurrences & Traceable Entry Revisions */}
            <div className="xl:col-span-2 space-y-4">
              <OceanPanel className="space-y-3">
                <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">
                  رخدادهای زمان‌بندی‌شده اخیر «{selectedHabit.title}»
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {occs.map((o) => (
                    <div
                      key={o.occurrenceKey}
                      className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] space-y-1 text-[11.5px]"
                    >
                      <div className="font-semibold text-[var(--ocean-ink)] tabular-nums">
                        {o.periodKey.startsWith('W:') ? `هفته ${toPersianDigits(formatIsoAsJalaliLabel(o.scheduledDate))}` : toPersianDigits(formatIsoAsJalaliLabel(o.scheduledDate))}
                      </div>
                      <OceanStatusBadge tone={occStatusTone(o.status)} label={occStatusLabel(o.status)} />
                      <div className="tabular-nums text-[var(--ocean-ink-muted)]">
                        {toPersianDigits(o.actualValue)} / {toPersianDigits(o.targetValue)} {selectedHabit.targetUnit}
                      </div>
                    </div>
                  ))}
                </div>
              </OceanPanel>

              <OceanPanel className="space-y-3">
                <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                  <History className="w-4 h-4 text-[var(--ocean-primary)]" />
                  <span>سوابق ثبت‌شده و اصلاح قابل ردیابی (Traceable Revision)</span>
                </h2>
                {activeEntries.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">ثبتی برای این عادت موجود نیست.</p>
                ) : (
                  <div className="divide-y divide-[var(--ocean-border-subtle)] text-[12.5px]">
                    {activeEntries.map((ent) => (
                      <div key={ent.id} className="py-2.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-[var(--ocean-ink)] tabular-nums">
                              {toPersianDigits(formatIsoAsJalaliLabel(ent.effectiveDate))} · {toPersianDigits(ent.measurementValue)} {ent.measurementUnit}
                            </span>
                            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                              {ent.note || 'بدون یادداشت'} {ent.revisionOfEntryId ? '· (نسخه اصلاح‌شده)' : ''}
                            </p>
                          </div>
                          <OceanButton
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setRevisingEntryId(revisingEntryId === ent.id ? null : ent.id);
                              setRevVal(String(ent.measurementValue));
                              setRevNote('اصلاح ثبت تاریخی');
                            }}
                          >
                            اصلاح قابل ردیابی
                          </OceanButton>
                        </div>
                        {revisingEntryId === ent.id && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2">
                            <OceanInput type="number" value={revVal} onChange={(e) => setRevVal(e.target.value)} />
                            <OceanInput value={revNote} onChange={(e) => setRevNote(e.target.value)} placeholder="علت اصلاح" />
                            <OceanButton
                              size="sm"
                              variant="primary"
                              onClick={() => {
                                gh.logHabitEntry({
                                  habitId: selectedHabit.id,
                                  effectiveDate: ent.effectiveDate,
                                  measurementValue: Math.max(0, Number(revVal) || 0),
                                  note: revNote,
                                  revisionOfEntryId: ent.id,
                                });
                                setRevisingEntryId(null);
                              }}
                            >
                              ثبت نسخه اصلاح‌شده
                            </OceanButton>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </OceanPanel>
            </div>

            {/* Exceptions & Journal Sidebar */}
            <div className="space-y-4">
              <OceanPanel className="space-y-3">
                <h2 className="text-[14px] font-bold text-[var(--ocean-ink)]">ثبت استثنا، معافیت یا توقف عادت</h2>
                <OceanField label="نوع استثنا">
                  <CustomSelect
                    value={exType}
                    onChange={(v) => setExType(v as HabitExceptionType)}
                    options={[
                      { value: 'excused', label: 'معاف موجه (سفر / بیماری)' },
                      { value: 'planned_pause', label: 'توقف برنامه‌ریزی‌شده در بازه' },
                      { value: 'temporary_pause', label: 'توقف موقت' },
                      { value: 'skip', label: 'رد کردن موردی (Skip)' },
                      { value: 'override', label: 'تنظیم دستی (Override)' },
                    ]}
                  />
                </OceanField>
                <div className="grid grid-cols-2 gap-2">
                  <OceanField label="تاریخ شروع">
                    <OceanInput type="date" value={exDate} onChange={(e) => setExDate(e.target.value)} />
                  </OceanField>
                  {(exType === 'planned_pause' || exType === 'temporary_pause') && (
                    <OceanField label="تا تاریخ">
                      <OceanInput type="date" value={exEndDate} onChange={(e) => setExEndDate(e.target.value)} />
                    </OceanField>
                  )}
                </div>
                <OceanField label="سیاست اثرگذاری بر رشته (Streak)">
                  <CustomSelect
                    value={exPolicy}
                    onChange={(v) => setExPolicy(v as HabitExceptionStreakPolicy)}
                    options={[
                      { value: 'preserve_streak', label: 'حفظ رشته (عدم شکستن Streak)' },
                      { value: 'neutral_exclude', label: 'خنثی (حذف از مخرج محاسبه)' },
                      { value: 'break_streak', label: 'محاسبه به عنوان شکست رشته' },
                    ]}
                  />
                </OceanField>
                <OceanField label="علت">
                  <OceanInput value={exReason} onChange={(e) => setExReason(e.target.value)} placeholder="مثلاً ماموریت کاری" />
                </OceanField>
                <OceanButton
                  size="sm"
                  variant="primary"
                  className="w-full"
                  onClick={() => {
                    gh.addHabitException({
                      habitId: selectedHabit.id,
                      affectedDateOrPeriod: exDate,
                      endDate: exType === 'planned_pause' || exType === 'temporary_pause' ? exEndDate || exDate : null,
                      exceptionType: exType,
                      reason: exReason,
                      effectivePolicy: exPolicy,
                    });
                    setExReason('');
                  }}
                >
                  ثبت استثنا
                </OceanButton>
              </OceanPanel>

              <OceanPanel className="space-y-3">
                <h2 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[var(--ocean-primary)]" />
                  <span>ژورنال و بازتاب خصوصی عادت</span>
                </h2>
                <OceanField label="نوع یادداشت">
                  <CustomSelect
                    value={refType}
                    onChange={(v) => setRefType(v as typeof refType)}
                    options={[
                      { value: 'daily', label: 'بازتاب روزانه' },
                      { value: 'weekly', label: 'جمع‌بندی هفتگی' },
                      { value: 'obstacle', label: 'تحلیل مانع' },
                      { value: 'lesson', label: 'درس‌آموخته' },
                    ]}
                  />
                </OceanField>
                <OceanField label="متن بازتاب">
                  <OceanTextarea rows={2} value={refContent} onChange={(e) => setRefContent(e.target.value)} placeholder="امروز چه چیزی کمک کرد یا مانع شد؟" />
                </OceanField>
                <OceanField label="موانع">
                  <OceanInput value={refObstacles} onChange={(e) => setRefObstacles(e.target.value)} />
                </OceanField>
                <OceanField label="درس‌آموخته">
                  <OceanInput value={refLessons} onChange={(e) => setRefLessons(e.target.value)} />
                </OceanField>
                <OceanButton
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    gh.addHabitReflection({
                      habitId: selectedHabit.id,
                      reflectionType: refType,
                      content: refContent,
                      obstacles: refObstacles,
                      lessonsLearned: refLessons,
                    });
                    setRefContent('');
                    setRefObstacles('');
                    setRefLessons('');
                  }}
                >
                  ثبت در ژورنال خصوصی
                </OceanButton>

                {gh.wsHabitReflections.length > 0 && (
                  <div className="pt-2 border-t border-[var(--ocean-border-subtle)] space-y-2 text-[11.5px]">
                    {gh.wsHabitReflections.slice(0, 4).map((r) => (
                      <div key={r.id} className="p-2 rounded-lg bg-[var(--ocean-surface-muted)]">
                        <p className="text-[var(--ocean-ink)]">{r.content}</p>
                        <p className="text-[10.5px] text-[var(--ocean-ink-muted)] mt-0.5 tabular-nums">
                          {toPersianDigits(formatIsoAsJalaliLabel(r.period))}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </OceanPanel>
            </div>
          </div>
        </>
      ) : (
        <OceanPanel className="py-10 text-center text-[13px] text-[var(--ocean-ink-muted)]">
          هیچ عادت شخصی برای مشاهده‌گر فعلی جهت نمایش شبکه پیگیری موجود نیست.
        </OceanPanel>
      )}
    </PageSurface>
  );
};

/* ==================== 4. ROUTINES, PROGRAMS, ACHIEVEMENTS & PRIVACY (/habits/programs) ==================== */

export const HabitsProgramsSharingPage: React.FC = () => {
  const gh = useGoalsHabits();
  const [groupName, setGroupName] = useState('');
  const [groupTimeLabel, setGroupTimeLabel] = useState('روتین صبحگاهی');
  const [progName, setProgName] = useState('');
  const [progDays, setProgDays] = useState('30');
  const [progStart, setProgStart] = useState(gh.habitDemoDate);
  const [progChallengeId, setProgChallengeId] = useState('');

  // Privacy manager per habit
  const [privHabitId, setPrivHabitId] = useState(gh.myHabits[0]?.id ?? '');
  const [privVis, setPrivVis] = useState<HabitVisibility>('private');
  const [privUsers, setPrivUsers] = useState<string[]>([]);

  const wsChallenges = (gh.repo.challenges ?? []).filter((c) => c.workspaceId === gh.wsId);

  return (
    <PageSurface className="space-y-5">
      <HabitsNavHeader
        title="روتین‌ها، برنامه‌های چندروزه، دستاوردها و کنترل حریم خصوصی"
        subtitle="سازمان‌دهی روتین‌های صبح/عصر، برنامه‌های ۳۰ روزه متصل به چالش‌ها، مدیریت مجوز اشتراک‌گذاری خلاصه عادت و پایش دستاوردهای واقعی."
        demoDate={gh.habitDemoDate}
        demoTime={gh.habitDemoTime}
        onChangeDemoClock={gh.setHabitDemoClock}
        currentUserId={gh.currentUserId}
        onChangeViewer={gh.setSimulatedViewerId}
        hiddenPrivateCount={gh.hiddenPrivateHabitsCount}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Privacy & Sharing Control */}
        <OceanPanel className="space-y-3.5">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>مدیریت حریم خصوصی و اشتراک‌گذاری اختیاری عادت‌ها</span>
          </h2>
          <p className="text-[12px] text-[var(--ocean-ink-muted)] leading-relaxed">
            عادت‌های شخصی به‌صورت پیش‌فرض کاملاً خصوصی هستند و حتی برای مدیران سازمان یا منابع انسانی نمایش داده نمی‌شوند. فقط با انتخاب صریح مالک، خلاصه آماری با افراد مشخص به اشتراک گذاشته می‌شود.
          </p>

          {gh.myHabits.length > 0 ? (
            <div className="space-y-3">
              <OceanField label="انتخاب عادت متعلق به من">
                <CustomSelect
                  value={privHabitId}
                  onChange={(id) => {
                    setPrivHabitId(id);
                    const h = gh.myHabits.find((x) => x.id === id);
                    if (h) {
                      setPrivVis(h.visibility);
                      setPrivUsers(h.sharedWithUserIds);
                    }
                  }}
                  options={gh.myHabits.map((h) => ({
                    value: h.id,
                    label: `${h.title} (${HABIT_VISIBILITY_LABELS[h.visibility].split(' ')[0]})`,
                  }))}
                />
              </OceanField>
              <OceanField label="سیاست نمایش">
                <CustomSelect
                  value={privVis}
                  onChange={(v) => setPrivVis(v as HabitVisibility)}
                  options={Object.entries(HABIT_VISIBILITY_LABELS).map(([k, v]) => ({ value: k, label: v }))}
                />
              </OceanField>
              {privVis !== 'private' && (
                <div className="space-y-2">
                  <p className="text-[12px] font-semibold text-[var(--ocean-ink)]">افراد مجاز به دیدن خلاصه آماری:</p>
                  <div className="flex flex-wrap gap-3">
                    {DEMO_VIEWERS.filter((v) => v.userId !== gh.currentUserId).map((v) => (
                      <Checkbox
                        key={v.userId}
                        checked={privUsers.includes(v.userId)}
                        onChange={(checked) =>
                          setPrivUsers((prev) =>
                            checked ? Array.from(new Set([...prev, v.userId])) : prev.filter((id) => id !== v.userId)
                          )
                        }
                        label={`${v.name} (${v.roleLabel})`}
                      />
                    ))}
                  </div>
                </div>
              )}
              <OceanButton
                size="sm"
                variant="primary"
                onClick={() => {
                  if (!privHabitId) return;
                  gh.updateHabitPrivacy(privHabitId, privVis, privVis === 'private' ? [] : privUsers);
                }}
              >
                ذخیره سیاست حریم خصوصی
              </OceanButton>
            </div>
          ) : (
            <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">
              برای مدیریت حریم خصوصی عادت‌ها، با حساب مالک عادت وارد شوید.
            </p>
          )}
        </OceanPanel>

        {/* Achievements */}
        <OceanPanel className="space-y-3.5">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            <span>دستاوردها و تاریخچه موفقیت‌ها (مبتنی بر داده‌های واقعی)</span>
          </h2>
          <div className="space-y-2.5">
            {gh.wsHabitAchievementDefs.map((def) => {
              const award = gh.wsHabitAwards.find((a) => a.definitionId === def.id && a.status === 'active');
              const revoked = gh.wsHabitAwards.find((a) => a.definitionId === def.id && a.status === 'revoked_after_correction');
              return (
                <div
                  key={def.id}
                  className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-[13px] font-bold text-[var(--ocean-ink)]">{def.title}</p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">{def.description}</p>
                  </div>
                  <OceanStatusBadge
                    tone={award ? 'success' : revoked ? 'warning' : 'neutral'}
                    label={
                      award
                        ? `کسب‌شده (${toPersianDigits(formatIsoAsJalaliLabel(award.earnedAt))})`
                        : revoked
                          ? 'لغوشده پس از اصلاح'
                          : 'در انتظار تحقق'
                    }
                  />
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>

      {/* Routines & Multi-day Programs */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <OceanPanel className="space-y-3.5">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">گروه‌ها و روتین‌های روزانه ({toPersianDigits(gh.wsHabitGroups.length)})</h2>
          <div className="space-y-2">
            {gh.wsHabitGroups.map((grp) => (
              <div key={grp.id} className="p-3 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border-subtle)]">
                <p className="text-[13px] font-bold text-[var(--ocean-ink)]">
                  {grp.name} · <span className="text-[var(--ocean-primary)]">{grp.timeOfDayLabel}</span>
                </p>
                <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                  شامل {toPersianDigits(grp.habitIds.length)} عادت (سوابق هر عادت کاملاً مستقل نگهداری می‌شود)
                </p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
            <OceanInput value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="نام روتین جدید" />
            <OceanInput value={groupTimeLabel} onChange={(e) => setGroupTimeLabel(e.target.value)} placeholder="زمان روز" />
          </div>
          <OceanButton
            size="sm"
            variant="secondary"
            onClick={() => {
              gh.createHabitGroup(groupName, groupTimeLabel, gh.myHabits.slice(0, 2).map((h) => h.id));
              setGroupName('');
            }}
          >
            ساخت روتین جدید
          </OceanButton>
        </OceanPanel>

        <OceanPanel className="space-y-3.5">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[var(--ocean-primary)]" />
            <span>برنامه‌های ساخت عادت و اتصال به چالش‌ها ({toPersianDigits(gh.wsHabitPrograms.length)})</span>
          </h2>
          <div className="space-y-2">
            {gh.wsHabitPrograms.map((p) => (
              <div key={p.id} className="p-3 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border-subtle)]">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-bold text-[var(--ocean-ink)]">{p.name}</p>
                  <OceanStatusBadge tone="info" label={`${toPersianDigits(p.durationDays)} روزه`} />
                </div>
                <p className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums mt-0.5">
                  {toPersianDigits(formatIsoAsJalaliLabel(p.startsAt))} تا {toPersianDigits(formatIsoAsJalaliLabel(p.endsAt))}
                  {p.linkedChallengeId ? ' · متصل به چالش فعال' : ''}
                </p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
            <OceanInput value={progName} onChange={(e) => setProgName(e.target.value)} placeholder="نام برنامه (مثلاً ۲۱ روز تمرکز)" />
            <OceanInput type="number" value={progDays} onChange={(e) => setProgDays(e.target.value)} placeholder="تعداد روز" />
            <OceanInput type="date" value={progStart} onChange={(e) => setProgStart(e.target.value)} />
          </div>
          {wsChallenges.length > 0 && (
            <CustomSelect
              value={progChallengeId}
              onChange={setProgChallengeId}
              options={[
                { value: '', label: 'بدون اتصال به چالش' },
                ...wsChallenges.map((c) => ({ value: c.id, label: c.title })),
              ]}
            />
          )}
          <OceanButton
            size="sm"
            variant="primary"
            onClick={() => {
              gh.createHabitProgram({
                name: progName,
                description: 'برنامه ساختارمند تثبیت عادت',
                durationDays: Number(progDays) || 30,
                startsAt: progStart,
                habitIds: gh.myHabits.slice(0, 2).map((h) => h.id),
                linkedChallengeId: progChallengeId || null,
              });
              setProgName('');
            }}
          >
            ایجاد برنامه عادت
          </OceanButton>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};

/* ==================== 5. CONSISTENCY & STREAK REPORTS (/habits/reports) ==================== */

export const HabitsReportsPage: React.FC = () => {
  const gh = useGoalsHabits();

  return (
    <PageSurface className="space-y-5">
      <HabitsNavHeader
        title="گزارش‌های ثبات، رشته‌ها (Streaks) و حجم فعالیت"
        subtitle="دوره‌های آینده هرگز وارد مخرج نرخ تکمیل نمی‌شوند و دوره‌های معاف طبق سیاست عادت بدون شکستن رشته محاسبه می‌گردند."
        demoDate={gh.habitDemoDate}
        demoTime={gh.habitDemoTime}
        onChangeDemoClock={gh.setHabitDemoClock}
        currentUserId={gh.currentUserId}
        onChangeViewer={gh.setSimulatedViewerId}
        hiddenPrivateCount={gh.hiddenPrivateHabitsCount}
        actions={
          <OceanButton size="sm" variant="secondary" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>
            چاپ / PDF
          </OceanButton>
        }
      />

      <OceanPanel className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] text-[11.5px] font-semibold text-[var(--ocean-ink-muted)]">
                <th className="py-3 px-4">عنوان عادت</th>
                <th className="py-3 px-3">رشته فعلی</th>
                <th className="py-3 px-3">طولانی‌ترین رشته</th>
                <th className="py-3 px-3">نرخ تکمیل (ثبات)</th>
                <th className="py-3 px-3">موفق / معاف / از دست رفته</th>
                <th className="py-3 px-4">مجموع مقدار ثبت‌شده</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ocean-border-subtle)] text-[12.5px]">
              {gh.myHabits.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[var(--ocean-ink-muted)]">
                    عادتی برای گزارش‌گیری برای مشاهده‌گر فعلی یافت نشد.
                  </td>
                </tr>
              ) : (
                gh.myHabits.map((h) => {
                  const an = gh.getHabitAnalytics(h);
                  const totalTracked =
                    h.measurementType === 'duration'
                      ? an.totalTrackedDurationMinutes
                      : an.totalTrackedQuantity > 0
                        ? an.totalTrackedQuantity
                        : an.successfulEligiblePeriods;
                  return (
                    <tr key={h.id}>
                      <td className="py-3 px-4 font-bold text-[var(--ocean-ink)]">{h.title}</td>
                      <td className="py-3 px-3 tabular-nums font-bold text-amber-600 dark:text-amber-400">
                        {toPersianDigits(an.streak.currentStreak)}
                      </td>
                      <td className="py-3 px-3 tabular-nums font-semibold text-[var(--ocean-ink)]">
                        {toPersianDigits(an.streak.longestStreak)}
                      </td>
                      <td className="py-3 px-3 tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                        {an.completionRatePercent !== null
                          ? `${toPersianDigits(an.completionRatePercent)}٪`
                          : '—'}
                      </td>
                      <td className="py-3 px-3 tabular-nums text-[var(--ocean-ink-secondary)]">
                        {toPersianDigits(an.successfulEligiblePeriods)} / {toPersianDigits(an.pausedOrExcusedPeriods)} /{' '}
                        {toPersianDigits(an.missedEligiblePeriods)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-semibold text-[var(--ocean-ink)]">
                        {toPersianDigits(totalTracked)} {h.targetUnit}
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

/* ==================== 6. HABITS ADMIN & AUDIT (/habits/admin) ==================== */

export const HabitsAdminPage: React.FC = () => {
  const gh = useGoalsHabits();
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  return (
    <PageSurface className="space-y-5">
      <HabitsNavHeader
        title="تنظیمات دسته‌بندی و تاریخچه ممیزی عادت‌ها"
        subtitle="مدیریت دسته‌بندی‌های عادت، سیاست پیش‌فرض حریم خصوصی (خصوصی) و گزارش ممیزی تغییرات."
        demoDate={gh.habitDemoDate}
        demoTime={gh.habitDemoTime}
        onChangeDemoClock={gh.setHabitDemoClock}
        currentUserId={gh.currentUserId}
        onChangeViewer={gh.setSimulatedViewerId}
        hiddenPrivateCount={gh.hiddenPrivateHabitsCount}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <OceanPanel className="space-y-3.5">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">دسته‌بندی‌های عادت ({toPersianDigits(gh.wsHabitCategories.length)})</h2>
          <div className="space-y-2">
            {gh.wsHabitCategories.map((c) => (
              <div key={c.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-muted)] flex items-center justify-between gap-2 text-[12.5px]">
                <span className="font-semibold text-[var(--ocean-ink)]">{c.name}</span>
                <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">{c.description}</span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
            <OceanInput value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="نام دسته‌بندی جدید" />
            <OceanInput value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="شرح کوتاه" />
          </div>
          <OceanButton
            size="sm"
            variant="primary"
            onClick={() => {
              gh.createHabitCategory(catName, catDesc, '#2563EB');
              setCatName('');
              setCatDesc('');
            }}
          >
            افزودن دسته‌بندی
          </OceanButton>
        </OceanPanel>

        <OceanPanel className="space-y-3">
          <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">تاریخچه ممیزی عادت‌ها ({toPersianDigits(gh.wsHabitAudit.length)})</h2>
          <div className="divide-y divide-[var(--ocean-border-subtle)] text-[12px]">
            {gh.wsHabitAudit.slice(0, 15).map((ev) => (
              <div key={ev.id} className="py-2 flex items-center justify-between gap-2">
                <span className="text-[var(--ocean-ink)]">{ev.summary}</span>
                <span className="text-[11px] text-[var(--ocean-ink-muted)] shrink-0 tabular-nums">
                  {ev.actorName} · {toPersianDigits(formatIsoAsJalaliLabel(ev.createdAt))}
                </span>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};
