import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  Bell,
  Building2,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FastForward,
  Layers,
  MapPin,
  Plus,
  RefreshCw,
  Repeat,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { Checkbox } from '../../../components/ui/Checkbox';
import { ToggleSwitch } from '../../../components/ui/ToggleSwitch';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { CalendarNavHeader } from '../components/CalendarNavHeader';
import {
  addDaysToDateIso,
  formatInstantInTimezone,
  localDateTimeToUtcIso,
  type ExpandedCalendarOccurrence,
} from '../engine';
import {
  CALENDAR_ENTRY_STATUS_LABELS,
  CALENDAR_ENTRY_TYPE_LABELS,
  CALENDAR_TYPE_LABELS,
  CALENDAR_VISIBILITY_LABELS,
  INVITATION_RESPONSE_LABELS,
  PERSIAN_WEEKDAY_LABELS,
  RECURRENCE_FREQUENCY_LABELS,
  RESERVATION_STATUS_LABELS,
  RESOURCE_STATUS_LABELS,
  RESOURCE_TYPE_LABELS,
  SUPPORTED_TIMEZONES,
  type BookableResourceType,
  type CalendarCategoryType,
  type CalendarEntryType,
  type CalendarVisibilityPolicy,
  type RecurrenceFrequency,
} from '../types';
import { useCalendarMeetings } from '../useCalendarMeetings';

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getEntryTone(type: CalendarEntryType): 'info' | 'success' | 'warning' | 'danger' | 'neutral' {
  if (type === 'meeting') return 'info';
  if (type === 'focus_time' || type === 'time_block') return 'success';
  if (type === 'deadline' || type === 'task_deadline_ref') return 'danger';
  if (type === 'hr_schedule_ref' || type === 'resource_booking') return 'warning';
  return 'neutral';
}

/* ==================== 1. Calendar Overview & Interactive Grid (/calendar) ==================== */

export const CalendarOverviewPage: React.FC = () => {
  const cm = useCalendarMeetings();
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'agenda'>('month');
  const [anchorDate, setAnchorDate] = useState<string>(cm.calSettings.demoClockIso.slice(0, 10));
  const [selectedCalIds, setSelectedCalIds] = useState<string[]>(() =>
    cm.visibleCalendars.filter((c) => c.status === 'active').map((c) => c.id)
  );
  const [showProjections, setShowProjections] = useState({
    tasks: true,
    hrm: true,
    events: true,
    crm: true,
  });

  // Quick Entry Composer
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState('');
  const [entryType, setEntryType] = useState<CalendarEntryType>('appointment');
  const [dateIso, setDateIso] = useState(cm.calSettings.demoClockIso.slice(0, 10));
  const [endDateIso, setEndDateIso] = useState(cm.calSettings.demoClockIso.slice(0, 10));
  const [startHm, setStartHm] = useState('10:00');
  const [endHm, setEndHm] = useState('11:00');
  const [allDay, setAllDay] = useState(false);
  const [calendarId, setCalendarId] = useState(cm.visibleCalendars[0]?.id ?? '');
  const [resourceId, setResourceId] = useState('');
  const [locationRef, setLocationRef] = useState('');
  const [reminderMins, setReminderMins] = useState('15');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recFreq, setRecFreq] = useState<RecurrenceFrequency>('weekly');
  const [recCount, setRecCount] = useState('4');

  const activeCalSet = useMemo(() => {
    const base = selectedCalIds.length > 0 ? selectedCalIds : cm.visibleCalendars.map((c) => c.id);
    return new Set(base);
  }, [selectedCalIds, cm.visibleCalendars]);

  // Compute grid date window
  const { rangeStart, rangeEnd, gridDays } = useMemo(() => {
    const [y, m] = anchorDate.split('-').map(Number);
    if (viewMode === 'week') {
      const start = addDaysToDateIso(anchorDate, -2);
      const days = Array.from({ length: 7 }, (_, i) => addDaysToDateIso(start, i));
      return { rangeStart: days[0], rangeEnd: days[6], gridDays: days };
    }
    const firstDay = `${y}-${String(m).padStart(2, '0')}-01`;
    const firstDt = new Date(`${firstDay}T12:00:00.000Z`);
    const offsetFromSat = (firstDt.getUTCDay() + 1) % 7; // Sat=0 .. Fri=6
    const gridStart = addDaysToDateIso(firstDay, -offsetFromSat);
    const days = Array.from({ length: 35 }, (_, i) => addDaysToDateIso(gridStart, i));
    return { rangeStart: days[0], rangeEnd: days[days.length - 1], gridDays: days };
  }, [anchorDate, viewMode]);

  const occurrences = useMemo(() => {
    const raw = cm.getExpandedOccurrences(rangeStart, rangeEnd, true);
    return raw.filter((occ) => {
      if (occ.isReadOnlyProjection) {
        if (occ.sourceModule === 'tasks' || occ.sourceModule === 'projects') return showProjections.tasks;
        if (occ.sourceModule === 'hrm') return showProjections.hrm;
        if (occ.sourceModule === 'events') return showProjections.events;
        if (occ.sourceModule === 'crm') return showProjections.crm;
        return true;
      }
      if (occ.calendarIds.length === 0) return true;
      return occ.calendarIds.some((cid) => activeCalSet.has(cid));
    });
  }, [cm, rangeStart, rangeEnd, showProjections, activeCalSet]);

  const occByDay = useMemo(() => {
    const map = new Map<string, ExpandedCalendarOccurrence[]>();
    for (const occ of occurrences) {
      const localS = formatInstantInTimezone(occ.startAt, cm.calSettings.defaultTimezone, {
        dateOnly: occ.allDay,
      });
      const arr = map.get(localS.dateIso) ?? [];
      arr.push(occ);
      map.set(localS.dateIso, arr);
    }
    return map;
  }, [occurrences, cm.calSettings.defaultTimezone]);

  const todayIso = cm.calSettings.demoClockIso.slice(0, 10);
  const todayItems = occByDay.get(todayIso) ?? [];
  const pendingInvitations = cm.calendarInvitations.filter((i) => i.responseStatus === 'pending');

  const composerConflicts = useMemo(() => {
    if (!showComposer || allDay || !dateIso || !startHm || !endHm) return [];
    const sIso = localDateTimeToUtcIso(dateIso, startHm, cm.calSettings.defaultTimezone, cm.calSettings.dstPolicy);
    const eIso = localDateTimeToUtcIso(endDateIso || dateIso, endHm, cm.calSettings.defaultTimezone, cm.calSettings.dstPolicy);
    return cm.checkLiveConflicts({
      startAt: sIso,
      endAt: eIso,
      participantUserId: cm.actorUserId,
      resourceId: resourceId || null,
    });
  }, [showComposer, allDay, dateIso, endDateIso, startHm, endHm, resourceId, cm]);

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const tz = cm.calSettings.defaultTimezone;
    const startAt = allDay
      ? dateIso
      : localDateTimeToUtcIso(dateIso, startHm, tz, cm.calSettings.dstPolicy);
    const endAt = allDay
      ? endDateIso || dateIso
      : localDateTimeToUtcIso(endDateIso || dateIso, endHm, tz, cm.calSettings.dstPolicy);

    const res = cm.createCalendarEntry({
      title,
      entryType,
      startAt,
      endAt,
      timezone: tz,
      allDay,
      calendarIds: calendarId ? [calendarId] : [],
      locationReference: locationRef || null,
      resourceId: resourceId || null,
      reminderMinutesBefore: Number(reminderMins) > 0 ? Number(reminderMins) : null,
      recurrence: isRecurring
        ? {
            frequency: recFreq,
            interval: 1,
            weekdays: [],
            occurrenceCount: Math.max(2, Number(recCount) || 4),
            untilDate: null,
          }
        : null,
    });
    if (res.ok) {
      setTitle('');
      setLocationRef('');
      setResourceId('');
      setShowComposer(false);
    }
  };

  return (
    <PageSurface>
      <CalendarNavHeader
        title="تقویم جامع فضای کاری"
        subtitle={`منطقه زمانی فعال: ${cm.calSettings.defaultTimezone} · ساعت شبیه‌ساز یادآور: ${toPersianDigits(
          formatInstantInTimezone(cm.calSettings.demoClockIso, cm.calSettings.defaultTimezone).display
        )}`}
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
        actions={
          <OceanButton
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowComposer((s) => !s)}
          >
            {showComposer ? 'بستن فرم ثبت' : 'رویداد / بلوک زمانی جدید'}
          </OceanButton>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'رویدادهای امروز', value: todayItems.length, tone: 'text-[#2563EB]' },
          { label: 'کل رویدادهای بازه', value: occurrences.length, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'تداخل‌های شناسایی‌شده', value: cm.calendarAnalytics.conflictPairsCount, tone: 'text-rose-600 dark:text-rose-400' },
          { label: 'دعوت‌نامه‌های منتظر پاسخ', value: pendingInvitations.length, tone: 'text-amber-600 dark:text-amber-400' },
          { label: 'یادآورهای موعدرسیده', value: cm.dueReminders.length, tone: 'text-indigo-600 dark:text-indigo-400' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="ocean-panel p-3.5 flex flex-col justify-between gap-1"
          >
            <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">{kpi.label}</span>
            <span className={`text-[22px] font-bold tabular-nums ${kpi.tone}`}>
              {toPersianDigits(kpi.value)}
            </span>
          </div>
        ))}
      </div>

      {/* Quick Create Drawer */}
      {showComposer && (
        <OceanPanel
          title="ثبت رویداد، قرار ملاقات، بلوک تمرکز یا رویداد تکرارشونده"
          subtitle="بازه زمانی نیمه‌باز [شروع، پایان) با بررسی آنی تداخل اعضا، ساعات کاری، مرخصی HRM و اتاق‌ها"
        >
          <form onSubmit={handleQuickCreate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <OceanField label="عنوان رویداد" required>
                <OceanInput
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: جلسه هماهنگی اسپرینت یا بلوک تمرکز معماری"
                />
              </OceanField>
              <OceanField label="نوع رویداد">
                <OceanSelect
                  value={entryType}
                  onValueChange={(v) => setEntryType(v as CalendarEntryType)}
                  options={(
                    [
                      'appointment',
                      'personal_event',
                      'meeting',
                      'focus_time',
                      'time_block',
                      'deadline',
                      'project_event',
                    ] as CalendarEntryType[]
                  ).map((k) => ({ value: k, label: CALENDAR_ENTRY_TYPE_LABELS[k] }))}
                />
              </OceanField>
              <OceanField label="تقویم مقصد">
                <OceanSelect
                  value={calendarId}
                  onValueChange={setCalendarId}
                  options={cm.visibleCalendars
                    .filter((c) => c.status === 'active')
                    .map((c) => ({ value: c.id, label: c.name }))}
                />
              </OceanField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <OceanField label="تاریخ شروع">
                <OceanInput
                  type="date"
                  value={dateIso}
                  onChange={(e) => {
                    setDateIso(e.target.value);
                    if (endDateIso < e.target.value) setEndDateIso(e.target.value);
                  }}
                />
              </OceanField>
              <OceanField label="تاریخ پایان (چندروزه/شبانه)">
                <OceanInput
                  type="date"
                  value={endDateIso}
                  onChange={(e) => setEndDateIso(e.target.value)}
                />
              </OceanField>
              {!allDay && (
                <>
                  <OceanField label="ساعت شروع">
                    <OceanInput type="time" value={startHm} onChange={(e) => setStartHm(e.target.value)} />
                  </OceanField>
                  <OceanField label="ساعت پایان">
                    <OceanInput type="time" value={endHm} onChange={(e) => setEndHm(e.target.value)} />
                  </OceanField>
                </>
              )}
              <div className="pb-2">
                <Checkbox checked={allDay} onChange={setAllDay} label="رویداد تمام‌روز (All-Day)" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <OceanField label="رزرو اتاق / منبع (اختیاری)">
                <OceanSelect
                  value={resourceId}
                  onValueChange={setResourceId}
                  options={[
                    { value: '', label: 'بدون رزرو منبع' },
                    ...cm.resources
                      .filter((r) => r.status === 'available')
                      .map((r) => ({ value: r.id, label: `${r.name} (ظرفیت ${toPersianDigits(r.capacity)})` })),
                  ]}
                />
              </OceanField>
              <OceanField label="مکان / لینک">
                <OceanInput
                  value={locationRef}
                  onChange={(e) => setLocationRef(e.target.value)}
                  placeholder="اتاق البرز یا لینک جلسه"
                />
              </OceanField>
              <OceanField label="یادآور پیش از شروع (دقیقه)">
                <OceanSelect
                  value={reminderMins}
                  onValueChange={setReminderMins}
                  options={[
                    { value: '0', label: 'بدون یادآور' },
                    { value: '15', label: '۱۵ دقیقه قبل' },
                    { value: '30', label: '۳۰ دقیقه قبل' },
                    { value: '60', label: '۱ ساعت قبل' },
                  ]}
                />
              </OceanField>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Checkbox checked={isRecurring} onChange={setIsRecurring} label="رویداد تکرارشونده (Recurrence)" />
              {isRecurring && (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-[180px]">
                    <OceanSelect
                      size="sm"
                      value={recFreq}
                      onValueChange={(v) => setRecFreq(v as RecurrenceFrequency)}
                      options={Object.entries(RECURRENCE_FREQUENCY_LABELS).map(([k, l]) => ({
                        value: k,
                        label: l,
                      }))}
                    />
                  </div>
                  <div className="w-[120px]">
                    <OceanInput
                      type="number"
                      min={2}
                      max={30}
                      value={recCount}
                      onChange={(e) => setRecCount(e.target.value)}
                      aria-label="تعداد تکرار"
                    />
                  </div>
                  <span className="text-[12px] text-[var(--ocean-ink-muted)]">تکرار محدود (Bounded)</span>
                </div>
              )}
            </div>

            {composerConflicts.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 space-y-1">
                <div className="text-[12.5px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>هشدارهای تداخل زمانی شناسایی‌شده ({toPersianDigits(composerConflicts.length)}):</span>
                </div>
                {composerConflicts.map((c) => (
                  <p key={c.id} className="text-[12px] text-amber-700 dark:text-amber-300">
                    • {c.message}
                  </p>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <OceanButton variant="ghost" size="sm" onClick={() => setShowComposer(false)}>
                انصراف
              </OceanButton>
              <OceanButton variant="primary" size="sm" type="submit" icon={<Check className="w-4 h-4" />}>
                ثبت در تقویم
              </OceanButton>
            </div>
          </form>
        </OceanPanel>
      )}

      {/* Main Split: Calendar Surface + Side Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Main Calendar Grid / Agenda */}
        <div className="xl:col-span-9 space-y-4">
          <OceanPanel
            title={`برنامه زمانی (${toPersianDigits(rangeStart)} تا ${toPersianDigits(rangeEnd)})`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <OceanButton
                  size="xs"
                  variant="secondary"
                  onClick={() => setAnchorDate(addDaysToDateIso(anchorDate, viewMode === 'week' ? -7 : -30))}
                  icon={<ChevronRight className="w-3.5 h-3.5" />}
                >
                  قبلی
                </OceanButton>
                <OceanButton
                  size="xs"
                  variant="ghost"
                  onClick={() => setAnchorDate(todayIso)}
                >
                  امروز
                </OceanButton>
                <OceanButton
                  size="xs"
                  variant="secondary"
                  onClick={() => setAnchorDate(addDaysToDateIso(anchorDate, viewMode === 'week' ? 7 : 30))}
                  icon={<ChevronLeft className="w-3.5 h-3.5" />}
                >
                  بعدی
                </OceanButton>
                <OceanSegmentedTabs
                  activeId={viewMode}
                  onChange={(id) => setViewMode(id as 'month' | 'week' | 'agenda')}
                  tabs={[
                    { id: 'month', label: 'ماهانه' },
                    { id: 'week', label: 'هفتگی' },
                    { id: 'agenda', label: 'فهرست (Agenda)', count: occurrences.length },
                  ]}
                />
              </div>
            }
          >
            {viewMode !== 'agenda' ? (
              <div className="space-y-2">
                <div className="grid grid-cols-7 gap-1.5 text-center text-[11.5px] font-semibold text-[var(--ocean-ink-muted)] pb-1">
                  {[6, 0, 1, 2, 3, 4, 5].map((wd) => (
                    <div key={wd} className="py-1 rounded-lg bg-[#F4F7FD] dark:bg-slate-900/60">
                      {PERSIAN_WEEKDAY_LABELS[wd]}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {gridDays.map((day) => {
                    const items = occByDay.get(day) ?? [];
                    const isToday = day === todayIso;
                    return (
                      <div
                        key={day}
                        className={`min-h-[108px] p-2 rounded-xl border transition-colors flex flex-col gap-1 ${
                          isToday
                            ? 'bg-[#EFF6FF] dark:bg-blue-950/35 border-[#3B82F6]'
                            : 'bg-[var(--ocean-surface)] border-[var(--ocean-border-subtle)]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-semibold">
                          <span className={isToday ? 'text-[#2563EB]' : 'text-[var(--ocean-ink-muted)]'}>
                            {toPersianDigits(day.slice(5))}
                          </span>
                          {items.length > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[var(--ocean-ink-secondary)]">
                              {toPersianDigits(items.length)}
                            </span>
                          )}
                        </div>
                        <div className="space-y-1 overflow-hidden">
                          {items.slice(0, 3).map((occ) => {
                            const localS = formatInstantInTimezone(occ.startAt, cm.calSettings.defaultTimezone, {
                              dateOnly: occ.allDay,
                            });
                            return (
                              <div
                                key={occ.occurrenceKey}
                                title={`${occ.title} (${occ.allDay ? 'تمام‌روز' : localS.timeHm})`}
                                className={`text-[10.5px] px-1.5 py-1 rounded-lg truncate border ${
                                  occ.isReadOnlyProjection
                                    ? 'bg-slate-50 dark:bg-slate-800/70 border-dashed border-slate-300 dark:border-slate-700 text-[var(--ocean-ink-secondary)]'
                                    : occ.entryType === 'meeting'
                                      ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200'
                                      : occ.entryType === 'focus_time'
                                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                                        : 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200'
                                }`}
                              >
                                {!occ.allDay && (
                                  <span className="font-semibold ml-1">{toPersianDigits(localS.timeHm)}</span>
                                )}
                                {occ.isRecurringInstance && <span className="ml-0.5">↻</span>}
                                {occ.title}
                              </div>
                            );
                          })}
                          {items.length > 3 && (
                            <div className="text-[10px] text-[#2563EB] font-medium px-1">
                              +{toPersianDigits(items.length - 3)} مورد دیگر
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {occurrences.length === 0 ? (
                  <p className="text-[13px] text-[var(--ocean-ink-muted)] py-8 text-center">
                    رویدادی در این بازه با فیلترهای انتخاب‌شده یافت نشد.
                  </p>
                ) : (
                  occurrences.map((occ) => {
                    const sFmt = formatInstantInTimezone(occ.startAt, cm.calSettings.defaultTimezone, {
                      dateOnly: occ.allDay,
                    });
                    const eFmt = formatInstantInTimezone(occ.endAt, cm.calSettings.defaultTimezone, {
                      dateOnly: occ.allDay,
                    });
                    return (
                      <div
                        key={occ.occurrenceKey}
                        className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface)] flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[13.5px] text-[var(--ocean-ink)]">
                              {occ.title}
                            </span>
                            <OceanStatusBadge
                              tone={getEntryTone(occ.entryType)}
                              label={CALENDAR_ENTRY_TYPE_LABELS[occ.entryType]}
                            />
                            {occ.isRecurringInstance && (
                              <OceanStatusBadge tone="neutral" label="تکرارشونده" />
                            )}
                            {occ.isReadOnlyProjection && (
                              <OceanStatusBadge tone="neutral" label={`اتصال زنده (${occ.sourceModule})`} />
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--ocean-ink-muted)]">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {occ.allDay
                                ? `تمام‌روز · ${toPersianDigits(sFmt.dateIso)}`
                                : `${toPersianDigits(sFmt.dateIso)} · ${toPersianDigits(sFmt.timeHm)} تا ${toPersianDigits(eFmt.timeHm)}`}
                            </span>
                            {occ.locationReference && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" />
                                {occ.locationReference}
                              </span>
                            )}
                            <span>مالک: {occ.ownerName}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {occ.sourceModule === 'meetings' && occ.sourceEntityId && (
                            <Link
                              to={`/meetings/${occ.sourceEntityId}`}
                              className="h-7 px-2.5 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-300 text-[11.5px] font-medium inline-flex items-center"
                            >
                              ورود به فضای جلسه
                            </Link>
                          )}
                          {!occ.isReadOnlyProjection && occ.status !== 'cancelled' && (
                            <OceanButton
                              size="xs"
                              variant="ghost"
                              onClick={() => cm.cancelCalendarEntry(occ.calendarEntryId)}
                            >
                              لغو رویداد
                            </OceanButton>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </OceanPanel>
        </div>

        {/* Right Side Rail: Layers, Invitations & Deterministic Reminders */}
        <div className="xl:col-span-3 space-y-4">
          <OceanPanel title="لایه‌های تقویم و ماژول‌ها" subtitle="نمایش هم‌زمان تقویم‌ها و ارجاعات زنده بدون تکرار داده">
            <div className="space-y-3">
              <div className="space-y-2">
                <div className="text-[11.5px] font-semibold text-[var(--ocean-ink-muted)]">تقویم‌های مجاز شما</div>
                {cm.visibleCalendars.map((cal) => {
                  const checked = activeCalSet.has(cal.id);
                  return (
                    <div key={cal.id} className="flex items-center justify-between gap-2">
                      <Checkbox
                        checked={checked}
                        onChange={(next) =>
                          setSelectedCalIds((prev) => {
                            const curr = prev.length > 0 ? prev : cm.visibleCalendars.map((c) => c.id);
                            return next ? [...new Set([...curr, cal.id])] : curr.filter((x) => x !== cal.id);
                          })
                        }
                        label={cal.name}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cal.colorHex }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="pt-2 border-t border-[var(--ocean-border-subtle)] space-y-2">
                <div className="text-[11.5px] font-semibold text-[var(--ocean-ink-muted)] flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5" />
                  <span>لایه‌های زنده سایر ماژول‌ها</span>
                </div>
                <Checkbox
                  checked={showProjections.tasks}
                  onChange={(v) => setShowProjections((p) => ({ ...p, tasks: v }))}
                  label="سررسید وظایف و مایلستون پروژه"
                />
                <Checkbox
                  checked={showProjections.hrm}
                  onChange={(v) => setShowProjections((p) => ({ ...p, hrm: v }))}
                  label="مرخصی‌های تأییدشده HRM"
                />
                <Checkbox
                  checked={showProjections.events}
                  onChange={(v) => setShowProjections((p) => ({ ...p, events: v }))}
                  label="نشست‌های ماژول رویدادها"
                />
                <Checkbox
                  checked={showProjections.crm}
                  onChange={(v) => setShowProjections((p) => ({ ...p, crm: v }))}
                  label="پیگیری‌های مشتریان CRM"
                />
              </div>
            </div>
          </OceanPanel>

          <OceanPanel
            title="دعوت‌نامه‌های منتظر پاسخ"
            subtitle="پاسخ دعوت‌نامه مستقل از ثبت حضور واقعی است"
          >
            {pendingInvitations.length === 0 ? (
              <p className="text-[12px] text-[var(--ocean-ink-muted)]">دعوت‌نامه بی‌پاسخی وجود ندارد.</p>
            ) : (
              <div className="space-y-2.5">
                {pendingInvitations.map((inv) => {
                  const entry = cm.entries.find((e) => e.id === inv.calendarEntryId);
                  return (
                    <div
                      key={inv.id}
                      className="p-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900/60 border border-[var(--ocean-border-subtle)] space-y-2"
                    >
                      <div className="text-[12.5px] font-semibold text-[var(--ocean-ink)]">
                        {entry?.title ?? 'رویداد تقویم'}
                      </div>
                      <div className="text-[11px] text-[var(--ocean-ink-muted)]">
                        دعوت‌شده: {inv.inviteeName}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <OceanButton
                          size="xs"
                          variant="primary"
                          onClick={() => cm.respondToCalendarInvitation(inv.id, 'accepted')}
                        >
                          پذیرش
                        </OceanButton>
                        <OceanButton
                          size="xs"
                          variant="secondary"
                          onClick={() => cm.respondToCalendarInvitation(inv.id, 'tentative')}
                        >
                          احتمالی
                        </OceanButton>
                        <OceanButton
                          size="xs"
                          variant="ghost"
                          onClick={() => cm.respondToCalendarInvitation(inv.id, 'declined')}
                        >
                          رد
                        </OceanButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </OceanPanel>

          <OceanPanel
            title="یادآورها و ساعت شبیه‌ساز"
            subtitle="پردازش قطعی یادآورهای سررسیدشده در محیط محلی"
            actions={
              <OceanButton
                size="xs"
                variant="secondary"
                icon={<FastForward className="w-3.5 h-3.5" />}
                onClick={() => cm.advanceDemoClockAndProcessReminders(24)}
              >
                +۲۴ ساعت
              </OceanButton>
            }
          >
            <div className="space-y-2">
              {cm.reminders.filter((r) => r.status === 'pending' || r.status === 'triggered').length === 0 ? (
                <p className="text-[12px] text-[var(--ocean-ink-muted)]">یادآور فعالی ثبت نشده است.</p>
              ) : (
                cm.reminders
                  .filter((r) => r.status === 'pending' || r.status === 'triggered')
                  .slice(0, 5)
                  .map((rem) => {
                    const entry = cm.entries.find((e) => e.id === rem.calendarEntryId);
                    return (
                      <div
                        key={rem.id}
                        className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] flex items-start justify-between gap-2"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-[12px] font-semibold text-[var(--ocean-ink)] truncate flex items-center gap-1">
                            <Bell className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>{entry?.title ?? 'یادآور رویداد'}</span>
                          </div>
                          <div className="text-[11px] text-[var(--ocean-ink-muted)]">
                            موعد: {toPersianDigits(formatInstantInTimezone(rem.dueAt, cm.calSettings.defaultTimezone).display)}
                          </div>
                          <OceanStatusBadge
                            tone={rem.status === 'triggered' ? 'warning' : 'info'}
                            label={rem.status === 'triggered' ? 'فعال‌شده (موعدرسیده)' : 'در صف اجرا'}
                          />
                        </div>
                        <OceanButton
                          size="xs"
                          variant="ghost"
                          onClick={() => cm.dismissReminder(rem.id)}
                        >
                          بستن
                        </OceanButton>
                      </div>
                    );
                  })
              )}
            </div>
          </OceanPanel>
        </div>
      </div>
    </PageSurface>
  );
};

/* ==================== 2. My Calendars & Recurrence Exception Studio (/calendar/calendars) ==================== */

export const MyCalendarsPage: React.FC = () => {
  const cm = useCalendarMeetings();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [calType, setCalType] = useState<CalendarCategoryType>('team');
  const [visibility, setVisibility] = useState<CalendarVisibilityPolicy>('workspace_read');
  const [colorHex, setColorHex] = useState('#2563eb');

  const [selectedRuleId, setSelectedRuleId] = useState(cm.recurrenceRules[0]?.id ?? '');
  const [exOccKey, setExOccKey] = useState('');
  const [exType, setExType] = useState<'modified' | 'cancelled' | 'future_split'>('modified');
  const [exTitle, setExTitle] = useState('');
  const [exReason, setExReason] = useState('');

  const activeRule = cm.recurrenceRules.find((r) => r.id === selectedRuleId) ?? cm.recurrenceRules[0];
  const ruleEntry = activeRule ? cm.entries.find((e) => e.id === activeRule.calendarEntryId) : null;

  const seriesOccurrences = useMemo(() => {
    if (!activeRule || !ruleEntry) return [];
    const baseStart = cm.calSettings.demoClockIso.slice(0, 10);
    return cm
      .getExpandedOccurrences(addDaysToDateIso(baseStart, -14), addDaysToDateIso(baseStart, 60), false)
      .filter((o) => o.recurrenceRuleId === activeRule.id);
  }, [activeRule, ruleEntry, cm]);

  const handleCreateCal = (e: React.FormEvent) => {
    e.preventDefault();
    const res = cm.createCalendar({
      name,
      description: desc,
      colorHex,
      calendarType: calType,
      visibilityPolicy: visibility,
    });
    if (res.ok) {
      setName('');
      setDesc('');
    }
  };

  const handleApplyException = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRule || !exOccKey) return;
    const res = cm.applyOccurrenceException({
      recurrenceRuleId: activeRule.id,
      occurrenceKey: exOccKey,
      exceptionType: exType,
      overriddenTitle: exType !== 'cancelled' && exTitle.trim() ? exTitle.trim() : null,
      reason: exReason.trim() || 'ویرایش استثنای رخداد تکرارشونده',
    });
    if (res.ok) {
      setExTitle('');
      setExReason('');
    }
  };

  return (
    <PageSurface>
      <CalendarNavHeader
        title="تقویم‌های من، اشتراک‌گذاری و مدیریت تکرارها"
        subtitle="ایجاد تقویم شخصی/تیمی/پروژه‌ای، کنترل حریم خصوصی، بایگانی بدون حذف سوابق و مدیریت استثنای رویدادهای تکرارشونده"
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5">
          <OceanPanel title="ایجاد تقویم جدید">
            <form onSubmit={handleCreateCal} className="space-y-3">
              <OceanField label="نام تقویم" required>
                <OceanInput
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً: تقویم کمیته محصول"
                />
              </OceanField>
              <OceanField label="توضیحات">
                <OceanInput
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="کاربرد و دامنه رویدادهای این تقویم"
                />
              </OceanField>
              <div className="grid grid-cols-2 gap-3">
                <OceanField label="نوع تقویم">
                  <OceanSelect
                    value={calType}
                    onValueChange={(v) => setCalType(v as CalendarCategoryType)}
                    options={Object.entries(CALENDAR_TYPE_LABELS).map(([k, l]) => ({ value: k, label: l }))}
                  />
                </OceanField>
                <OceanField label="سیاست دسترسی">
                  <OceanSelect
                    value={visibility}
                    onValueChange={(v) => setVisibility(v as CalendarVisibilityPolicy)}
                    options={Object.entries(CALENDAR_VISIBILITY_LABELS).map(([k, l]) => ({
                      value: k,
                      label: l,
                    }))}
                  />
                </OceanField>
              </div>
              <OceanField label="رنگ شاخص">
                <OceanSelect
                  value={colorHex}
                  onValueChange={setColorHex}
                  options={[
                    { value: '#2563eb', label: 'آبی اقیانوسی' },
                    { value: '#059669', label: 'سبز زمردی' },
                    { value: '#7c3aed', label: 'بنفش مدیریتی' },
                    { value: '#d97706', label: 'کهربایی منابع' },
                    { value: '#e11d48', label: 'رز ضرب‌الاجل' },
                  ]}
                />
              </OceanField>
              <OceanButton variant="primary" size="sm" type="submit" icon={<Plus className="w-4 h-4" />}>
                ایجاد تقویم
              </OceanButton>
            </form>
          </OceanPanel>
        </div>

        <div className="lg:col-span-7">
          <OceanPanel
            title={`تقویم‌های قابل مشاهده (${toPersianDigits(cm.visibleCalendars.length)})`}
            subtitle="بایگانی تقویم باعث حفظ کامل تاریخچه رویدادهای گذشته می‌شود"
          >
            <div className="space-y-2.5">
              {cm.visibleCalendars.map((cal) => {
                const linkedCount = cm.entryLinks.filter((l) => l.calendarId === cal.id).length;
                const calMembers = cm.memberships.filter((m) => m.calendarId === cal.id);
                return (
                  <div
                    key={cal.id}
                    className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cal.colorHex }} />
                        <span className="font-semibold text-[13.5px] text-[var(--ocean-ink)]">{cal.name}</span>
                        <OceanStatusBadge
                          tone={cal.status === 'active' ? 'success' : 'neutral'}
                          label={cal.status === 'active' ? 'فعال' : 'بایگانی‌شده'}
                        />
                      </div>
                      <div className="text-[12px] text-[var(--ocean-ink-muted)] flex flex-wrap gap-3">
                        <span>{CALENDAR_TYPE_LABELS[cal.calendarType]}</span>
                        <span>{CALENDAR_VISIBILITY_LABELS[cal.visibilityPolicy]}</span>
                        <span>{toPersianDigits(linkedCount)} رویداد</span>
                        <span>{toPersianDigits(calMembers.length)} عضو</span>
                      </div>
                    </div>
                    <OceanButton
                      size="xs"
                      variant="secondary"
                      icon={<Archive className="w-3.5 h-3.5" />}
                      onClick={() => cm.archiveCalendar(cal.id)}
                    >
                      {cal.status === 'active' ? 'بایگانی' : 'بازیابی'}
                    </OceanButton>
                  </div>
                );
              })}
            </div>
          </OceanPanel>
        </div>
      </div>

      {/* Recurrence & Occurrence Exceptions Studio */}
      <OceanPanel
        title="استودیوی قواعد تکرار و استثنای رخدادها (Recurrence & Exceptions)"
        subtitle="ویرایش یک رخداد خاص، لغو یک رخداد یا تغییر این رخداد و رخدادهای آتی بدون تخریب تاریخچه گذشته"
      >
        {cm.recurrenceRules.length === 0 ? (
          <p className="text-[13px] text-[var(--ocean-ink-muted)]">رویداد تکرارشونده‌ای ثبت نشده است.</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 space-y-3">
              <OceanField label="انتخاب سری تکرارشونده">
                <OceanSelect
                  value={activeRule?.id ?? ''}
                  onValueChange={(v) => {
                    setSelectedRuleId(v);
                    setExOccKey('');
                  }}
                  options={cm.recurrenceRules.map((r) => {
                    const en = cm.entries.find((e) => e.id === r.calendarEntryId);
                    return {
                      value: r.id,
                      label: `${en?.title ?? r.calendarEntryId} (${RECURRENCE_FREQUENCY_LABELS[r.frequency]})`,
                    };
                  })}
                />
              </OceanField>

              <form onSubmit={handleApplyException} className="space-y-3 pt-2 border-t border-[var(--ocean-border-subtle)]">
                <OceanField label="انتخاب رخداد هدف" required>
                  <OceanSelect
                    value={exOccKey}
                    onValueChange={setExOccKey}
                    options={[
                      { value: '', label: 'یک رخداد را انتخاب کنید...' },
                      ...seriesOccurrences.map((o) => ({
                        value: o.occurrenceKey,
                        label: `${toPersianDigits(o.occurrenceKey.split('::')[1] ?? o.occurrenceKey)} — ${o.title}`,
                      })),
                    ]}
                  />
                </OceanField>
                <OceanField label="نوع استثنا">
                  <OceanSelect
                    value={exType}
                    onValueChange={(v) => setExType(v as 'modified' | 'cancelled' | 'future_split')}
                    options={[
                      { value: 'modified', label: 'ویرایش فقط همین رخداد (Single Occurrence)' },
                      { value: 'cancelled', label: 'لغو فقط همین رخداد (Cancel Single)' },
                      { value: 'future_split', label: 'ویرایش این رخداد و رخدادهای آتی (This & Future)' },
                    ]}
                  />
                </OceanField>
                {exType !== 'cancelled' && (
                  <OceanField label="عنوان جایگزین">
                    <OceanInput
                      value={exTitle}
                      onChange={(e) => setExTitle(e.target.value)}
                      placeholder="مثلاً: جلسه هم‌ترازی (با دستور کار ویژه انتشار)"
                    />
                  </OceanField>
                )}
                <OceanField label="علت تغییر">
                  <OceanInput
                    value={exReason}
                    onChange={(e) => setExReason(e.target.value)}
                    placeholder="مثلاً: تداخل با روز دمو"
                  />
                </OceanField>
                <OceanButton variant="primary" size="sm" type="submit" icon={<Repeat className="w-4 h-4" />}>
                  اعمال استثنای تکرار
                </OceanButton>
              </form>
            </div>

            <div className="lg:col-span-7 space-y-2">
              <div className="text-[12.5px] font-semibold text-[var(--ocean-ink)]">
                رخدادهای بسط‌یافته در بازه ۶۰ روزه ({toPersianDigits(seriesOccurrences.length)} رخداد)
              </div>
              <div className="space-y-2 max-h-[340px] overflow-y-auto pl-1">
                {seriesOccurrences.map((occ) => (
                  <div
                    key={occ.occurrenceKey}
                    className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-[13px] font-medium text-[var(--ocean-ink)]">{occ.title}</div>
                      <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        {toPersianDigits(
                          formatInstantInTimezone(occ.startAt, cm.calSettings.defaultTimezone).display
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {occ.isExceptionModified && <OceanStatusBadge tone="warning" label="دارای استثنا" />}
                      <OceanButton
                        size="xs"
                        variant="ghost"
                        onClick={() => setExOccKey(occ.occurrenceKey)}
                      >
                        انتخاب
                      </OceanButton>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </OceanPanel>
    </PageSurface>
  );
};

/* ==================== 3. Team Planning, Working Hours & Conflict Checker (/calendar/team) ==================== */

export const TeamPlanningPage: React.FC = () => {
  const cm = useCalendarMeetings();
  const [checkDate, setCheckDate] = useState(cm.calSettings.demoClockIso.slice(0, 10));
  const [checkStartHm, setCheckStartHm] = useState('10:00');
  const [checkEndHm, setCheckEndHm] = useState('11:00');
  const [checkEmpId, setCheckEmpId] = useState(cm.workspaceEmployees[0]?.id ?? '');
  const [checkResourceId, setCheckResourceId] = useState(cm.resources[0]?.id ?? '');

  // Holiday / Exception form
  const [exDate, setExDate] = useState(addDaysToDateIso(cm.calSettings.demoClockIso.slice(0, 10), 4));
  const [exKind, setExKind] = useState<'holiday' | 'unavailable'>('holiday');
  const [exReason, setExReason] = useState('');

  const liveConflicts = useMemo(() => {
    const tz = cm.calSettings.defaultTimezone;
    const sIso = localDateTimeToUtcIso(checkDate, checkStartHm, tz, cm.calSettings.dstPolicy);
    const eIso = localDateTimeToUtcIso(checkDate, checkEndHm, tz, cm.calSettings.dstPolicy);
    return cm.checkLiveConflicts({
      startAt: sIso,
      endAt: eIso,
      participantUserId: cm.actorUserId,
      participantEmployeeId: checkEmpId || null,
      resourceId: checkResourceId || null,
    });
  }, [checkDate, checkStartHm, checkEndHm, checkEmpId, checkResourceId, cm]);

  const handleAddEx = (e: React.FormEvent) => {
    e.preventDefault();
    const res = cm.createAvailabilityException({
      scopeType: 'workspace',
      scopeId: cm.activeWorkspaceId,
      date: exDate,
      kind: exKind,
      reason: exReason,
    });
    if (res.ok) setExReason('');
  };

  return (
    <PageSurface>
      <CalendarNavHeader
        title="برنامه‌ریزی تیم، ساعات کاری و موتور تشخیص تداخل"
        subtitle="ارزیابی هم‌زمان تداخل نیمه‌باز [شروع، پایان)، ساعات کاری، تعطیلات، مرخصی‌های تأییدشده HRM و منابع"
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
      />

      <OceanPanel
        title="آزمونگر زنده تداخل زمان‌بندی (Live Conflict Detector)"
        subtitle="رویدادهای پشت‌سرهم (پایان اول = شروع دوم) بدون تداخل محاسبه می‌شوند"
      >
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end mb-4">
          <OceanField label="تاریخ بررسی">
            <OceanInput type="date" value={checkDate} onChange={(e) => setCheckDate(e.target.value)} />
          </OceanField>
          <OceanField label="از ساعت">
            <OceanInput type="time" value={checkStartHm} onChange={(e) => setCheckStartHm(e.target.value)} />
          </OceanField>
          <OceanField label="تا ساعت">
            <OceanInput type="time" value={checkEndHm} onChange={(e) => setCheckEndHm(e.target.value)} />
          </OceanField>
          <OceanField label="کارمند (بررسی مرخصی HRM)">
            <OceanSelect
              value={checkEmpId}
              onValueChange={setCheckEmpId}
              options={[
                { value: '', label: 'بدون انتخاب کارمند' },
                ...cm.workspaceEmployees.map((emp) => ({
                  value: emp.id,
                  label: `${emp.firstName} ${emp.lastName}`,
                })),
              ]}
            />
          </OceanField>
          <OceanField label="منبع / اتاق">
            <OceanSelect
              value={checkResourceId}
              onValueChange={setCheckResourceId}
              options={[
                { value: '', label: 'بدون منبع' },
                ...cm.resources.map((r) => ({ value: r.id, label: r.name })),
              ]}
            />
          </OceanField>
        </div>

        {liveConflicts.length === 0 ? (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300 text-[13px] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>این بازه زمانی کاملاً آزاد و بدون تداخل است (آماده زمان‌بندی قطعی).</span>
          </div>
        ) : (
          <div className="space-y-2">
            {liveConflicts.map((c) => (
              <div
                key={c.id}
                className={`p-3 rounded-xl border text-[12.5px] flex items-center justify-between gap-2 ${
                  c.severity === 'error'
                    ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/50 text-rose-800 dark:text-rose-200'
                    : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-200'
                }`}
              >
                <span className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{c.message}</span>
                </span>
                <OceanStatusBadge
                  tone={c.severity === 'error' ? 'danger' : 'warning'}
                  label={c.severity === 'error' ? 'تداخل قطعی' : 'هشدار برنامه‌ریزی'}
                />
              </div>
            ))}
          </div>
        )}
      </OceanPanel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 space-y-4">
          <OceanPanel title="قوانین ساعات کاری و تعطیلات فضای کاری">
            <div className="space-y-2.5 mb-4">
              {cm.availabilityRules.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-[13px] text-[var(--ocean-ink)]">{r.scopeLabel}</div>
                    <div className="text-[12px] text-[var(--ocean-ink-muted)]">
                      {r.weekdays.map((w) => PERSIAN_WEEKDAY_LABELS[w]).join('، ')} · {toPersianDigits(r.startTime)} تا{' '}
                      {toPersianDigits(r.endTime)}
                    </div>
                  </div>
                  <OceanStatusBadge tone="success" label="فعال" />
                </div>
              ))}
            </div>

            <form onSubmit={handleAddEx} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 border-t border-[var(--ocean-border-subtle)] items-end">
              <OceanField label="تاریخ استثنا">
                <OceanInput type="date" value={exDate} onChange={(e) => setExDate(e.target.value)} />
              </OceanField>
              <OceanField label="نوع">
                <OceanSelect
                  value={exKind}
                  onValueChange={(v) => setExKind(v as 'holiday' | 'unavailable')}
                  options={[
                    { value: 'holiday', label: 'تعطیل رسمی / سازمانی' },
                    { value: 'unavailable', label: 'عدم دسترسی ثبت‌شده' },
                  ]}
                />
              </OceanField>
              <OceanField label="شرح">
                <OceanInput
                  value={exReason}
                  onChange={(e) => setExReason(e.target.value)}
                  placeholder="مثلاً: تعطیل رسمی"
                />
              </OceanField>
              <div className="sm:col-span-3 flex justify-end">
                <OceanButton variant="primary" size="xs" type="submit">
                  ثبت تعطیلی / استثنا
                </OceanButton>
              </div>
            </form>

            {cm.availabilityExceptions.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {cm.availabilityExceptions.map((ex) => (
                  <div
                    key={ex.id}
                    className="px-3 py-2 rounded-lg bg-[#F8FAFF] dark:bg-slate-900/60 flex items-center justify-between text-[12px]"
                  >
                    <span>
                      <strong>{toPersianDigits(ex.date)}</strong> — {ex.reason}
                    </span>
                    <OceanButton
                      size="xs"
                      variant="ghost"
                      onClick={() => cm.deleteAvailabilityException(ex.id)}
                    >
                      حذف
                    </OceanButton>
                  </div>
                ))}
              </div>
            )}
          </OceanPanel>
        </div>

        <div className="lg:col-span-6">
          <OceanPanel
            title="بازتاب زنده مرخصی‌های تأییدشده HRM (فقط‌خواندنی)"
            subtitle={
              cm.canViewHrPrivate
                ? 'دسترسی کامل منابع انسانی فعال است (جزئیات علت قابل مشاهده)'
                : 'حالت محافظت حریم خصوصی: فقط وضعیت عدم حضور نمایش داده می‌شود'
            }
          >
            {cm.workspaceApprovedLeaves.length === 0 ? (
              <p className="text-[13px] text-[var(--ocean-ink-muted)]">مرخصی تأییدشده‌ای در HRM ثبت نشده است.</p>
            ) : (
              <div className="space-y-2.5">
                {cm.workspaceApprovedLeaves.map((lr) => {
                  const emp = cm.workspaceEmployees.find((e) => e.id === lr.employeeId);
                  return (
                    <div
                      key={lr.id}
                      className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-[13px] text-[var(--ocean-ink)]">
                          {emp ? `${emp.firstName} ${emp.lastName}` : lr.employeeId}
                        </div>
                        <div className="text-[12px] text-[var(--ocean-ink-muted)]">
                          {toPersianDigits(lr.startDate)} تا {toPersianDigits(lr.endDate)} ·{' '}
                          {cm.canViewHrPrivate ? lr.reasonNote || 'مرخصی تأییدشده' : 'عدم حضور ثبت‌شده (محرمانه HR)'}
                        </div>
                      </div>
                      <OceanStatusBadge tone="warning" label="مرخصی تأییدشده" />
                    </div>
                  );
                })}
              </div>
            )}
          </OceanPanel>
        </div>
      </div>
    </PageSurface>
  );
};

/* ==================== 4. Resources & Reservations (/calendar/resources) ==================== */

export const ResourcesBookingPage: React.FC = () => {
  const cm = useCalendarMeetings();
  const [resId, setResId] = useState(cm.resources[0]?.id ?? '');
  const [purpose, setPurpose] = useState('');
  const [bookDate, setBookDate] = useState(cm.calSettings.demoClockIso.slice(0, 10));
  const [startHm, setStartHm] = useState('11:00');
  const [endHm, setEndHm] = useState('12:00');
  const [bookingError, setBookingError] = useState<string | null>(null);

  // New resource form
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<BookableResourceType>('meeting_room');
  const [newCap, setNewCap] = useState('10');
  const [newShared, setNewShared] = useState(false);
  const [newApproval, setNewApproval] = useState(false);

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);
    const tz = cm.calSettings.defaultTimezone;
    const startAt = localDateTimeToUtcIso(bookDate, startHm, tz, cm.calSettings.dstPolicy);
    const endAt = localDateTimeToUtcIso(bookDate, endHm, tz, cm.calSettings.dstPolicy);
    const res = cm.bookResourceReservation({
      resourceId: resId,
      purpose,
      startAt,
      endAt,
    });
    if (!res.ok) {
      setBookingError(res.message);
    } else {
      setPurpose('');
    }
  };

  const handleCreateResource = (e: React.FormEvent) => {
    e.preventDefault();
    const res = cm.createBookableResource({
      code: newCode,
      name: newName,
      resourceType: newType,
      capacity: Number(newCap) || 6,
      allowSharedCapacity: newShared,
      requiresApproval: newApproval,
      location: 'طبقه ۲',
      amenities: ['نمایشگر', 'وایت‌برد'],
    });
    if (res.ok) {
      setNewCode('');
      setNewName('');
    }
  };

  return (
    <PageSurface>
      <CalendarNavHeader
        title="مدیریت اتاق‌های جلسه، تجهیزات و رزرواسیون"
        subtitle="کنترل انحصاری یا ظرفیت اشتراکی منابع، جلوگیری قطعی از رزرو مضاعف و آزادسازی فوری پس از لغو"
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7">
          <OceanPanel title="رزرو جدید اتاق یا تجهیزات">
            <form onSubmit={handleBook} className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <OceanField label="منبع / اتاق" required>
                  <OceanSelect
                    value={resId}
                    onValueChange={setResId}
                    options={cm.resources.map((r) => ({
                      value: r.id,
                      label: `${r.name} (${r.allowSharedCapacity ? `اشتراکی تا ${toPersianDigits(r.maxConcurrentBookings)}` : 'انحصاری'})`,
                    }))}
                  />
                </OceanField>
                <OceanField label="موضوع رزرو" required>
                  <OceanInput
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="مثلاً: جلسه بررسی معماری فنی"
                  />
                </OceanField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <OceanField label="تاریخ">
                  <OceanInput type="date" value={bookDate} onChange={(e) => setBookDate(e.target.value)} />
                </OceanField>
                <OceanField label="از ساعت">
                  <OceanInput type="time" value={startHm} onChange={(e) => setStartHm(e.target.value)} />
                </OceanField>
                <OceanField label="تا ساعت">
                  <OceanInput type="time" value={endHm} onChange={(e) => setEndHm(e.target.value)} />
                </OceanField>
              </div>
              {bookingError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[12.5px]">
                  {bookingError}
                </div>
              )}
              <OceanButton variant="primary" size="sm" type="submit" icon={<Building2 className="w-4 h-4" />}>
                ثبت رزرو منبع
              </OceanButton>
            </form>
          </OceanPanel>
        </div>

        <div className="lg:col-span-5">
          <OceanPanel title="تعریف منبع قابل رزرو جدید">
            <form onSubmit={handleCreateResource} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <OceanField label="کد منبع" required>
                  <OceanInput value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="RM-301" />
                </OceanField>
                <OceanField label="ظرفیت">
                  <OceanInput type="number" value={newCap} onChange={(e) => setNewCap(e.target.value)} />
                </OceanField>
              </div>
              <OceanField label="نام منبع" required>
                <OceanInput
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثلاً: اتاق جلسات دماوند"
                />
              </OceanField>
              <OceanField label="نوع منبع">
                <OceanSelect
                  value={newType}
                  onValueChange={(v) => setNewType(v as BookableResourceType)}
                  options={Object.entries(RESOURCE_TYPE_LABELS).map(([k, l]) => ({ value: k, label: l }))}
                />
              </OceanField>
              <div className="flex flex-wrap gap-4 pt-1">
                <Checkbox checked={newShared} onChange={setNewShared} label="مجاز به رزرو اشتراکی" />
                <Checkbox checked={newApproval} onChange={setNewApproval} label="نیازمند تأیید مدیر" />
              </div>
              <OceanButton variant="secondary" size="sm" type="submit" icon={<Plus className="w-4 h-4" />}>
                افزودن منبع
              </OceanButton>
            </form>
          </OceanPanel>
        </div>
      </div>

      {/* Resource Directory */}
      <OceanPanel title={`فهرست منابع فضای کاری (${toPersianDigits(cm.resources.length)})`}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {cm.resources.map((r) => (
            <div key={r.id} className="p-3.5 rounded-xl border border-[var(--ocean-border-subtle)] space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-[13.5px] text-[var(--ocean-ink)]">{r.name}</div>
                  <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                    {r.code} · {RESOURCE_TYPE_LABELS[r.resourceType]} · ظرفیت {toPersianDigits(r.capacity)} نفر
                  </div>
                </div>
                <OceanStatusBadge
                  tone={r.status === 'available' ? 'success' : 'warning'}
                  label={RESOURCE_STATUS_LABELS[r.status]}
                />
              </div>
              <div className="text-[11.5px] text-[var(--ocean-ink-muted)] flex flex-wrap gap-2">
                <span>{r.allowSharedCapacity ? `ظرفیت اشتراکی (${toPersianDigits(r.maxConcurrentBookings)})` : 'رزرو انحصاری'}</span>
                <span>•</span>
                <span>{r.requiresApproval ? 'نیازمند تأیید' : 'تأیید خودکار'}</span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <OceanButton
                  size="xs"
                  variant="ghost"
                  onClick={() =>
                    cm.updateBookableResourceStatus(
                      r.id,
                      r.status === 'available' ? 'temporarily_unavailable' : 'available'
                    )
                  }
                >
                  {r.status === 'available' ? 'غیرفعال موقت' : 'فعال‌سازی مجدد'}
                </OceanButton>
              </div>
            </div>
          ))}
        </div>
      </OceanPanel>

      {/* Reservations List */}
      <OceanPanel title={`رزروهای ثبت‌شده (${toPersianDigits(cm.reservations.length)})`}>
        <div className="space-y-2">
          {cm.reservations.map((rsv) => {
            const resObj = cm.resources.find((r) => r.id === rsv.resourceId);
            const sFmt = formatInstantInTimezone(rsv.startAt, cm.calSettings.defaultTimezone);
            const eFmt = formatInstantInTimezone(rsv.endAt, cm.calSettings.defaultTimezone);
            return (
              <div
                key={rsv.id}
                className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[13px] text-[var(--ocean-ink)]">{rsv.purpose}</span>
                    <OceanStatusBadge
                      tone={
                        rsv.status === 'confirmed'
                          ? 'success'
                          : rsv.status === 'requested'
                            ? 'warning'
                            : rsv.status === 'cancelled' || rsv.status === 'rejected'
                              ? 'danger'
                              : 'neutral'
                      }
                      label={RESERVATION_STATUS_LABELS[rsv.status]}
                    />
                  </div>
                  <div className="text-[12px] text-[var(--ocean-ink-muted)]">
                    منبع: <strong>{resObj?.name ?? rsv.resourceId}</strong> · {toPersianDigits(sFmt.dateIso)} (
                    {toPersianDigits(sFmt.timeHm)} تا {toPersianDigits(eFmt.timeHm)}) · درخواست‌کننده:{' '}
                    {rsv.requestedByName}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {rsv.status === 'requested' && (
                    <>
                      <OceanButton
                        size="xs"
                        variant="primary"
                        onClick={() => cm.transitionReservationStatus(rsv.id, 'confirmed')}
                      >
                        تأیید رزرو
                      </OceanButton>
                      <OceanButton
                        size="xs"
                        variant="ghost"
                        onClick={() => cm.transitionReservationStatus(rsv.id, 'rejected', 'عدم تطابق برنامه')}
                      >
                        رد
                      </OceanButton>
                    </>
                  )}
                  {(rsv.status === 'confirmed' || rsv.status === 'requested') && (
                    <OceanButton
                      size="xs"
                      variant="secondary"
                      onClick={() => cm.transitionReservationStatus(rsv.id, 'cancelled')}
                    >
                      لغو و آزادسازی بازه
                    </OceanButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </OceanPanel>
    </PageSurface>
  );
};

/* ==================== 5. Calendar Analytics (/calendar/reports) ==================== */

export const CalendarAnalyticsPage: React.FC = () => {
  const cm = useCalendarMeetings();
  const report = cm.calendarAnalytics;

  return (
    <PageSurface>
      <CalendarNavHeader
        title="تحلیل زمان، جلسات و بهره‌وری منابع"
        subtitle="محاسبه زنده و مشتق‌شده از داده‌های واقعی تقویم (سررسید وظایف به عنوان ساعات جلسه و رزروهای لغوشده در اشغال منابع شمارش نمی‌شوند)"
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'کل ساعات برنامه‌ریزی‌شده', value: `${toPersianDigits(report.scheduledHours)} ساعت` },
          { label: 'ساعات جلسات (خالص)', value: `${toPersianDigits(report.meetingHours)} ساعت` },
          { label: 'ساعات تمرکز و بلوک کاری', value: `${toPersianDigits(report.focusAndTimeBlockHours)} ساعت` },
          { label: 'رزروهای قطعی فعال', value: `${toPersianDigits(report.confirmedReservationsCount)} مورد` },
        ].map((k) => (
          <div key={k.label} className="ocean-panel p-4 space-y-1">
            <div className="text-[12px] text-[var(--ocean-ink-muted)]">{k.label}</div>
            <div className="text-[20px] font-bold text-[var(--ocean-ink)] tabular-nums">{k.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel title="نرخ اشغال منابع قابل رزرو (Resource Utilization)">
          <div className="space-y-3">
            {report.resourceUtilization.map((ru) => (
              <div key={ru.resourceId} className="space-y-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-medium text-[var(--ocean-ink)]">{ru.resourceName}</span>
                  <span className="text-[var(--ocean-ink-muted)] tabular-nums">
                    {toPersianDigits(ru.confirmedBookings)} رزرو · {toPersianDigits(ru.bookedHours)} ساعت (
                    {toPersianDigits(ru.utilizationPercent)}٪)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2563EB]"
                    style={{ width: `${ru.utilizationPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </OceanPanel>

        <OceanPanel title="توزیع ساعات برنامه‌ریزی‌شده به تفکیک مالک">
          <div className="space-y-2">
            {report.ownerAllocation.map((oa) => (
              <div
                key={oa.ownerName}
                className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] flex items-center justify-between text-[13px]"
              >
                <span className="font-medium text-[var(--ocean-ink)]">{oa.ownerName}</span>
                <span className="text-[var(--ocean-ink-muted)] tabular-nums">
                  {toPersianDigits(oa.entryCount)} رویداد · {toPersianDigits(oa.scheduledHours)} ساعت
                </span>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};

/* ==================== 6. Calendar Administration, Import/Export & v11 Migration (/calendar/admin) ==================== */

export const CalendarAdminPage: React.FC = () => {
  const cm = useCalendarMeetings();
  const [importText, setImportText] = useState('');
  const [importReport, setImportReport] = useState<{
    importedCount: number;
    duplicateUids: string[];
    rejectedRows: Array<{ index: number; reason: string }>;
  } | null>(null);

  const handleImport = () => {
    const res = cm.importCalendarText(importText);
    setImportReport({
      importedCount: res.importedCount,
      duplicateUids: res.duplicateUids,
      rejectedRows: res.rejectedRows,
    });
  };

  return (
    <PageSurface>
      <CalendarNavHeader
        title="تنظیمات تقویم، ورود/خروج ICS و وضعیت مهاجرت v11"
        subtitle="پیکربندی منطقه زمانی و سیاست تغییر ساعت تابستانی (DST)، ورود ایمن داده و گزارش ممیزی"
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel title="تنظیمات زمان‌بندی فضای کاری">
          <div className="space-y-3.5">
            <OceanField label="منطقه زمانی پیش‌فرض (IANA Timezone)">
              <OceanSelect
                value={cm.calSettings.defaultTimezone}
                onValueChange={(v) => cm.updateCalendarSettings({ defaultTimezone: v })}
                options={SUPPORTED_TIMEZONES}
              />
            </OceanField>
            <OceanField label="سیاست تغییر ساعت تابستانی (DST Gap Policy)">
              <OceanSelect
                value={cm.calSettings.dstPolicy}
                onValueChange={(v) =>
                  cm.updateCalendarSettings({
                    dstPolicy: v as 'shift_forward' | 'use_earlier_offset',
                  })
                }
                options={[
                  { value: 'shift_forward', label: 'انتقال خودکار به جلو (Shift Forward)' },
                  { value: 'use_earlier_offset', label: 'استفاده از آفست قبلی (Earlier Offset)' },
                ]}
              />
            </OceanField>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[13px] text-[var(--ocean-ink-secondary)]">
                تلقی رویدادهای موقت (Tentative) به عنوان تداخل قطعی
              </span>
              <ToggleSwitch
                checked={cm.calSettings.treatTentativeAsConflict}
                onChange={(v) => cm.updateCalendarSettings({ treatTentativeAsConflict: v })}
              />
            </div>
          </div>
        </OceanPanel>

        <OceanPanel title="مهاجرت غیرمخرب نسخه ۱۱ و پشتیبان‌گیری">
          <div className="space-y-3 text-[13px]">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-[#F8FAFF] dark:bg-slate-900/60 border border-[var(--ocean-border-subtle)]">
                <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">نسخه اسکیما مخزن</div>
                <div className="text-[18px] font-bold text-[#2563EB]">v{toPersianDigits(cm.schemaVersion)}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFF] dark:bg-slate-900/60 border border-[var(--ocean-border-subtle)]">
                <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">جلسات پروژه جذب‌شده (Legacy)</div>
                <div className="text-[18px] font-bold text-emerald-600">
                  {toPersianDigits(cm.migrationMeta?.adoptedLegacyProjectMeetingsCount ?? 0)}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<RefreshCw className="w-4 h-4" />}
                onClick={cm.runV11MigrationSync}
              >
                اجرای همگام‌سازی idempotent v11
              </OceanButton>
              <OceanButton
                size="sm"
                variant="ghost"
                icon={<Download className="w-4 h-4" />}
                onClick={() =>
                  downloadTextFile(
                    `tadbir-calendar-meetings-v11-backup.json`,
                    cm.getV11BackupJson(),
                    'application/json'
                  )
                }
              >
                پشتیبان JSON
              </OceanButton>
            </div>
          </div>
        </OceanPanel>
      </div>

      {/* Import / Export */}
      <OceanPanel
        title="خروجی و ورود ایمن تقویم (JSON و استاندارد ICS)"
        subtitle="جلوگیری خودکار از ورود رویدادهای تکراری و گزارش ردیف‌های نامعتبر"
        actions={
          <div className="flex flex-wrap gap-2">
            <OceanButton
              size="xs"
              variant="secondary"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() => downloadTextFile('tadbir-calendar.ics', cm.exportCalendarIcs(), 'text/calendar')}
            >
              خروجی ICS
            </OceanButton>
            <OceanButton
              size="xs"
              variant="secondary"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() => downloadTextFile('tadbir-calendar.json', cm.exportCalendarJson(), 'application/json')}
            >
              خروجی JSON
            </OceanButton>
          </div>
        }
      >
        <div className="space-y-3">
          <OceanTextarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="محتوای JSON یا فایل ICS استاندارد (BEGIN:VEVENT ... END:VEVENT) را اینجا قرار دهید..."
          />
          <div className="flex flex-wrap items-center gap-2">
            <OceanButton variant="primary" size="sm" icon={<Upload className="w-4 h-4" />} onClick={handleImport}>
              اعتبارسنجی و ورود به تقویم
            </OceanButton>
            <OceanButton
              variant="ghost"
              size="sm"
              onClick={() =>
                setImportText(
                  JSON.stringify(
                    [
                      {
                        externalImportUid: 'ext-sample-101',
                        title: 'کارگاه معماری داده (واردشده)',
                        startAt: '2026-12-03T07:30:00.000Z',
                        endAt: '2026-12-03T09:00:00.000Z',
                        timezone: 'Asia/Tehran',
                      },
                    ],
                    null,
                    2
                  )
                )
              }
            >
              درج نمونه JSON معتبر
            </OceanButton>
          </div>
          {importReport && (
            <div className="p-3 rounded-xl bg-[#F8FAFF] dark:bg-slate-900/60 border border-[var(--ocean-border-subtle)] text-[12.5px] space-y-1">
              <div>
                واردشده: <strong>{toPersianDigits(importReport.importedCount)}</strong> · تکراری ردشده:{' '}
                <strong>{toPersianDigits(importReport.duplicateUids.length)}</strong> · ردیف نامعتبر:{' '}
                <strong>{toPersianDigits(importReport.rejectedRows.length)}</strong>
              </div>
              {importReport.rejectedRows.map((r, i) => (
                <div key={i} className="text-rose-600 dark:text-rose-400">
                  ردیف {toPersianDigits(r.index)}: {r.reason}
                </div>
              ))}
            </div>
          )}
        </div>
      </OceanPanel>

      {/* Audit Log */}
      <OceanPanel title={`گزارش ممیزی تقویم (${toPersianDigits(cm.calAuditEvents.length)})`}>
        <div className="space-y-2 max-h-[260px] overflow-y-auto">
          {cm.calAuditEvents.slice(0, 20).map((ev) => (
            <div
              key={ev.id}
              className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
            >
              <div>
                <span className="font-semibold text-[var(--ocean-ink)]">{ev.summary}</span>
                <span className="text-[var(--ocean-ink-muted)] mr-2">توسط {ev.actorName}</span>
              </div>
              <span className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                {toPersianDigits(ev.createdAt.slice(0, 16).replace('T', ' '))}
              </span>
            </div>
          ))}
        </div>
      </OceanPanel>
    </PageSurface>
  );
};
