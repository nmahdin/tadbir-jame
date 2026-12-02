import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpLeft,
  Calendar as CalendarIcon,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Clock,
  FileText,
  Gavel,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Repeat,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Checkbox } from '../../../components/ui/Checkbox';
import { ToggleSwitch } from '../../../components/ui/ToggleSwitch';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanFilterBar } from '../../../shared/ocean-ui/OceanFilterBar';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { MeetingsNavHeader } from '../components/MeetingsNavHeader';
import { addDaysToDateIso, formatInstantInTimezone, localDateTimeToUtcIso } from '../engine';
import {
  ACTION_ITEM_STATUS_LABELS,
  DECISION_IMPL_LABELS,
  DECISION_STATUS_LABELS,
  MEETING_CATEGORY_LABELS,
  MEETING_STATUS_LABELS,
  type DecisionImplementationStatus,
  type MeetingActionItemStatus,
  type MeetingCategoryKey,
  type MeetingConfidentiality,
  type MeetingLifecycleStatus,
} from '../types';
import { useCalendarMeetings } from '../useCalendarMeetings';

function meetingStatusTone(
  status: MeetingLifecycleStatus
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'completed') return 'success';
  if (status === 'in_progress') return 'info';
  if (status === 'scheduled' || status === 'adjourned') return 'warning';
  if (status === 'cancelled') return 'danger';
  return 'neutral';
}

/* ==================== 1. Meetings Overview / Command Center (/meetings) ==================== */

export const MeetingsOverviewPage: React.FC = () => {
  const cm = useCalendarMeetings();
  const navigate = useNavigate();

  const [showCreate, setShowCreate] = useState(false);
  const [createMode, setCreateMode] = useState<'blank' | 'template'>('blank');
  const [title, setTitle] = useState('');
  const [purpose, setPurpose] = useState('');
  const [typeId, setTypeId] = useState(cm.meetingTypes[0]?.id ?? '');
  const [templateId, setTemplateId] = useState(cm.meetingTemplates[0]?.id ?? '');
  const [dateIso, setDateIso] = useState(cm.calSettings.demoClockIso.slice(0, 10));
  const [startHm, setStartHm] = useState('10:00');
  const [endHm, setEndHm] = useState('11:00');
  const [location, setLocation] = useState('اتاق جلسات البرز');
  const [resourceId, setResourceId] = useState('');
  const [confidentiality, setConfidentiality] = useState<MeetingConfidentiality>('standard');

  const todayIso = cm.calSettings.demoClockIso.slice(0, 10);

  const todayMeetings = useMemo(
    () =>
      cm.visibleMeetings.filter(
        (m) =>
          m.status !== 'cancelled' &&
          m.status !== 'archived' &&
          formatInstantInTimezone(m.scheduledStartAt, m.timezone).dateIso === todayIso
      ),
    [cm.visibleMeetings, todayIso]
  );

  const upcomingMeetings = useMemo(
    () =>
      cm.visibleMeetings
        .filter((m) => m.status === 'scheduled' || m.status === 'in_progress' || m.status === 'draft')
        .sort((a, b) => a.scheduledStartAt.localeCompare(b.scheduledStartAt)),
    [cm.visibleMeetings]
  );

  const needsMinutes = useMemo(
    () =>
      cm.visibleMeetings.filter((m) => {
        if (m.status !== 'completed' && m.status !== 'in_progress') return false;
        const published = cm.allMinutes.some(
          (min) => min.meetingId === m.id && min.status === 'published'
        );
        return !published;
      }),
    [cm.visibleMeetings, cm.allMinutes]
  );

  const openActions = useMemo(
    () => cm.allActionItems.filter((a) => a.status === 'open' || a.status === 'in_progress'),
    [cm.allActionItems]
  );

  const overdueActions = useMemo(
    () => openActions.filter((a) => a.dueAt && a.dueAt.slice(0, 10) < todayIso),
    [openActions, todayIso]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const tz = cm.mtgSettings.defaultTimezone;
    const startAt = localDateTimeToUtcIso(dateIso, startHm, tz, cm.calSettings.dstPolicy);
    const endAt = localDateTimeToUtcIso(dateIso, endHm, tz, cm.calSettings.dstPolicy);
    const outcome =
      createMode === 'template' && templateId
        ? cm.createMeetingFromTemplate({
            templateId,
            title,
            purpose,
            startAt,
            location,
          })
        : cm.createMeeting({
            title,
            purpose,
            meetingTypeId: typeId,
            startAt,
            endAt,
            location,
            resourceId: resourceId || null,
            confidentiality,
          });
    if (outcome.ok && outcome.id) {
      setShowCreate(false);
      setTitle('');
      setPurpose('');
      navigate(`/meetings/${outcome.id}`);
    }
  };

  return (
    <PageSurface>
      <MeetingsNavHeader
        title="میز کار تخصصی مدیریت جلسات"
        subtitle="برنامه‌ریزی، دستور جلسه، حضور واقعی و حدنصاب، رأی‌گیری رسمی، صورتجلسه نسخه‌بندی‌شده و پیگیری مصوبات"
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
        actions={
          <OceanButton
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowCreate((s) => !s)}
          >
            {showCreate ? 'بستن فرم جلسه' : 'جلسه جدید / از الگو'}
          </OceanButton>
        }
      />

      {/* Command KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'جلسات امروز', value: todayMeetings.length, tone: 'text-[#2563EB]' },
          { label: 'جلسات فعال و پیش‌رو', value: upcomingMeetings.length, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'نیازمند صورتجلسه رسمی', value: needsMinutes.length, tone: 'text-amber-600 dark:text-amber-400' },
          { label: 'مصوبات در انتظار اجرا', value: cm.meetingAnalytics.pendingImplementationDecisions, tone: 'text-indigo-600 dark:text-indigo-400' },
          { label: 'اقدامات معوق (Overdue)', value: overdueActions.length, tone: 'text-rose-600 dark:text-rose-400' },
        ].map((kpi) => (
          <div key={kpi.label} className="ocean-panel p-3.5 space-y-1">
            <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">{kpi.label}</div>
            <div className={`text-[22px] font-bold tabular-nums ${kpi.tone}`}>
              {toPersianDigits(kpi.value)}
            </div>
          </div>
        ))}
      </div>

      {/* Create Meeting Form */}
      {showCreate && (
        <OceanPanel
          title="ایجاد جلسه جدید و اتصال خودکار به تقویم مرجع (CalendarEntry)"
          subtitle="هر جلسه به صورت اتمیک یک رکورد تقویم تولید می‌کند تا تداخل زمانی و رزرو اتاق یکپارچه کنترل شود"
        >
          <form onSubmit={handleCreate} className="space-y-3.5">
            <div className="flex flex-wrap gap-2">
              <OceanButton
                size="xs"
                variant={createMode === 'blank' ? 'primary' : 'secondary'}
                onClick={() => setCreateMode('blank')}
              >
                جلسه جدید از ابتدا
              </OceanButton>
              <OceanButton
                size="xs"
                variant={createMode === 'template' ? 'primary' : 'secondary'}
                icon={<Sparkles className="w-3.5 h-3.5" />}
                onClick={() => setCreateMode('template')}
              >
                ایجاد از الگوی آماده ({toPersianDigits(cm.meetingTemplates.length)})
              </OceanButton>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <OceanField label="عنوان جلسه" required>
                <OceanInput
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: جلسه کمیته محصول و تصویب بودجه"
                />
              </OceanField>
              {createMode === 'template' ? (
                <OceanField label="الگوی جلسه">
                  <OceanSelect
                    value={templateId}
                    onValueChange={setTemplateId}
                    options={cm.meetingTemplates.map((t) => ({ value: t.id, label: t.name }))}
                  />
                </OceanField>
              ) : (
                <OceanField label="نوع جلسه">
                  <OceanSelect
                    value={typeId}
                    onValueChange={setTypeId}
                    options={cm.meetingTypes.map((t) => ({ value: t.id, label: t.name }))}
                  />
                </OceanField>
              )}
              <OceanField label="سطح محرمانگی">
                <OceanSelect
                  value={confidentiality}
                  onValueChange={(v) => setConfidentiality(v as MeetingConfidentiality)}
                  options={[
                    { value: 'standard', label: 'عادی فضای کاری' },
                    { value: 'restricted_hr', label: 'محرمانه منابع انسانی (HR)' },
                    { value: 'confidential_board', label: 'محرمانه هیئت‌مدیره / مدیریت' },
                  ]}
                />
              </OceanField>
            </div>

            <OceanField label="هدف و خروجی مورد انتظار جلسه">
              <OceanInput
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="تصمیمات کلیدی یا موضوعات محوری که باید نهایی شوند..."
              />
            </OceanField>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <OceanField label="تاریخ">
                <OceanInput type="date" value={dateIso} onChange={(e) => setDateIso(e.target.value)} />
              </OceanField>
              <OceanField label="ساعت شروع">
                <OceanInput type="time" value={startHm} onChange={(e) => setStartHm(e.target.value)} />
              </OceanField>
              <OceanField label="ساعت پایان">
                <OceanInput type="time" value={endHm} onChange={(e) => setEndHm(e.target.value)} />
              </OceanField>
              <OceanField label="محل برگزاری / لینک">
                <OceanInput value={location} onChange={(e) => setLocation(e.target.value)} />
              </OceanField>
              {createMode === 'blank' && (
                <OceanField label="رزرو اتاق (اختیاری)">
                  <OceanSelect
                    value={resourceId}
                    onValueChange={setResourceId}
                    options={[
                      { value: '', label: 'بدون رزرو اتاق' },
                      ...cm.resources
                        .filter((r) => r.status === 'available')
                        .map((r) => ({ value: r.id, label: r.name })),
                    ]}
                  />
                </OceanField>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <OceanButton variant="ghost" size="sm" onClick={() => setShowCreate(false)}>
                انصراف
              </OceanButton>
              <OceanButton variant="primary" size="sm" type="submit">
                ثبت و ورود به فضای جلسه
              </OceanButton>
            </div>
          </form>
        </OceanPanel>
      )}

      {/* Meetings Grid + Action Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8">
          <OceanPanel
            title={`جلسات قابل دسترسی شما (${toPersianDigits(cm.visibleMeetings.length)})`}
            subtitle="جلسات محرمانه HR و هیئت‌مدیره صرفاً برای نقش‌های مجاز یا شرکت‌کنندگان دعوت‌شده نمایش داده می‌شوند"
            actions={
              <Link to="/meetings/list" className="text-[12px] font-medium text-[#2563EB] hover:underline">
                مشاهده فهرست کامل و سری‌ها
              </Link>
            }
          >
            <div className="space-y-2.5">
              {cm.visibleMeetings.map((mtg) => {
                const sFmt = formatInstantInTimezone(mtg.scheduledStartAt, mtg.timezone);
                const eFmt = formatInstantInTimezone(mtg.scheduledEndAt, mtg.timezone);
                const pCount = cm.allParticipants.filter((p) => p.meetingId === mtg.id).length;
                const dCount = cm.allDecisions.filter((d) => d.meetingId === mtg.id).length;
                const aCount = cm.allActionItems.filter((a) => a.meetingId === mtg.id).length;
                return (
                  <div
                    key={mtg.id}
                    className="p-3.5 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface)] hover:border-[#93C5FD] transition-colors flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11.5px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[var(--ocean-ink-secondary)]">
                          {mtg.meetingNumber}
                        </span>
                        <Link
                          to={`/meetings/${mtg.id}`}
                          className="font-bold text-[14px] text-[var(--ocean-ink)] hover:text-[#2563EB]"
                        >
                          {mtg.title}
                        </Link>
                        <OceanStatusBadge
                          tone={meetingStatusTone(mtg.status)}
                          label={MEETING_STATUS_LABELS[mtg.status]}
                        />
                        {mtg.confidentiality !== 'standard' && (
                          <OceanStatusBadge
                            tone="danger"
                            label={mtg.confidentiality === 'restricted_hr' ? 'محرمانه HR' : 'محرمانه هیئت‌مدیره'}
                          />
                        )}
                      </div>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)] line-clamp-1">{mtg.purpose}</p>
                      <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--ocean-ink-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {toPersianDigits(sFmt.dateIso)} · {toPersianDigits(sFmt.timeHm)} تا{' '}
                          {toPersianDigits(eFmt.timeHm)}
                        </span>
                        <span>{toPersianDigits(pCount)} شرکت‌کننده</span>
                        <span>{toPersianDigits(dCount)} مصوبه</span>
                        <span>{toPersianDigits(aCount)} اقدام پیگیری</span>
                      </div>
                    </div>
                    <Link
                      to={`/meetings/${mtg.id}`}
                      className="h-8 px-3 rounded-xl bg-[#2563EB] text-white text-[12px] font-medium inline-flex items-center gap-1 shrink-0 hover:bg-[#1D4ED8] transition-colors"
                    >
                      <span>فضای ۳۶۰° جلسه</span>
                      <ArrowUpLeft className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </OceanPanel>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <OceanPanel title="اقدامات پیگیری باز و معوق">
            <div className="space-y-2.5">
              {openActions.slice(0, 6).map((act) => {
                const isOverdue = Boolean(act.dueAt && act.dueAt.slice(0, 10) < todayIso);
                return (
                  <div
                    key={act.id}
                    className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-[var(--ocean-ink)]">{act.title}</span>
                      {isOverdue && <OceanStatusBadge tone="danger" label="معوق" />}
                    </div>
                    <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                      مسئول: {act.ownerName} · سررسید: {toPersianDigits(act.dueAt ?? '—')}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <OceanButton
                        size="xs"
                        variant="secondary"
                        onClick={() => cm.syncActionItemToTask(act.id)}
                      >
                        {act.taskId ? 'همگام با Tasks' : 'ارسال به Tasks'}
                      </OceanButton>
                      <OceanButton
                        size="xs"
                        variant="ghost"
                        onClick={() => cm.updateActionItemStatus(act.id, 'completed')}
                      >
                        تکمیل شد
                      </OceanButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </OceanPanel>
        </div>
      </div>
    </PageSurface>
  );
};

/* ==================== 2. Meetings Directory & Recurring Series (/meetings/list) ==================== */

export const MeetingsDirectoryPage: React.FC = () => {
  const cm = useCalendarMeetings();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(
    () =>
      cm.visibleMeetings.filter((m) => {
        if (statusFilter !== 'all' && m.status !== statusFilter) return false;
        if (
          search.trim() &&
          !`${m.title} ${m.meetingNumber} ${m.purpose}`.toLowerCase().includes(search.trim().toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [cm.visibleMeetings, statusFilter, search]
  );

  return (
    <PageSurface>
      <MeetingsNavHeader
        title="فهرست جلسات و مدیریت سری‌های تکرارشونده"
        subtitle="فیلتر چرخه حیات جلسات، مدیریت سری جلسات هفتگی/ماهانه و ایجاد جلسه دوره جدید با انتقال خودکار اقدامات باز"
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
      />

      {/* Recurring Meeting Series */}
      <OceanPanel
        title={`سری جلسات تکرارشونده (${toPersianDigits(cm.meetingSeries.length)})`}
        subtitle="با تولید جلسه دوره جدید، اقدامات باز و بندهای موکول‌شده از جلسه قبلی به صورت هوشمند منتقل می‌شوند"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {cm.meetingSeries.map((ser) => {
            const linkedCount = cm.visibleMeetings.filter((m) => m.recurrenceSeriesId === ser.id).length;
            return (
              <div
                key={ser.id}
                className="p-3.5 rounded-xl border border-[var(--ocean-border-subtle)] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[13.5px] text-[var(--ocean-ink)] flex items-center gap-1.5">
                      <Repeat className="w-4 h-4 text-[#2563EB]" />
                      <span>{ser.title}</span>
                    </span>
                    <OceanStatusBadge tone="info" label={`${toPersianDigits(linkedCount)} جلسه ثبت‌شده`} />
                  </div>
                  <p className="text-[12px] text-[var(--ocean-ink-muted)]">{ser.purpose}</p>
                  <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                    اعضای پیش‌فرض: {ser.defaultParticipantNames.join('، ')}
                  </div>
                </div>
                <OceanButton
                  size="xs"
                  variant="primary"
                  onClick={() => {
                    const nextDate = addDaysToDateIso(cm.calSettings.demoClockIso.slice(0, 10), 7);
                    const startAt = localDateTimeToUtcIso(nextDate, '10:00', cm.mtgSettings.defaultTimezone);
                    const endAt = localDateTimeToUtcIso(nextDate, '11:00', cm.mtgSettings.defaultTimezone);
                    const res = cm.materializeNextSeriesOccurrence(ser.id, startAt, endAt);
                    if (res.ok && res.id) navigate(`/meetings/${res.id}`);
                  }}
                >
                  ایجاد جلسه دوره جدید (با انتقال اقدامات باز)
                </OceanButton>
              </div>
            );
          })}
        </div>
      </OceanPanel>

      {/* Directory Table */}
      <OceanPanel title={`فهرست کل جلسات (${toPersianDigits(filtered.length)})`} className="space-y-3.5">
        <OceanFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="جستجوی عنوان یا شماره جلسه..."
          activeFilterCount={statusFilter !== 'all' ? 1 : 0}
          onResetFilters={() => setStatusFilter('all')}
          filterColumns={3}
        >
          <OceanField label="وضعیت جلسه">
            <OceanSelect
              size="sm"
              value={statusFilter}
              onValueChange={setStatusFilter}
              options={[
                { value: 'all', label: 'همه وضعیت‌ها' },
                ...Object.entries(MEETING_STATUS_LABELS).map(([k, l]) => ({ value: k, label: l })),
              ]}
            />
          </OceanField>
        </OceanFilterBar>
        <div className="space-y-2">
          {filtered.map((m) => {
            const mType = cm.meetingTypes.find((t) => t.id === m.meetingTypeId);
            const sFmt = formatInstantInTimezone(m.scheduledStartAt, m.timezone);
            return (
              <div
                key={m.id}
                className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11.5px] font-mono text-[var(--ocean-ink-muted)]">
                      {m.meetingNumber}
                    </span>
                    <Link
                      to={`/meetings/${m.id}`}
                      className="font-semibold text-[13.5px] text-[var(--ocean-ink)] hover:text-[#2563EB]"
                    >
                      {m.title}
                    </Link>
                    <OceanStatusBadge tone={meetingStatusTone(m.status)} label={MEETING_STATUS_LABELS[m.status]} />
                    {m.legacySourceId && <OceanStatusBadge tone="neutral" label="انتقالی از پروژه‌ها" />}
                  </div>
                  <div className="text-[12px] text-[var(--ocean-ink-muted)]">
                    نوع: {mType?.name ?? '—'} · تاریخ: {toPersianDigits(sFmt.display)} · مکان: {m.location}
                  </div>
                </div>
                <Link
                  to={`/meetings/${m.id}`}
                  className="h-8 px-3 rounded-xl border border-[#D4DFF2] dark:border-slate-700 text-[12px] font-medium inline-flex items-center gap-1 hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  <span>مشاهده جزئیات</span>
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </OceanPanel>
    </PageSurface>
  );
};

/* ==================== 3. Decisions & Action Items Hub (/meetings/decisions) ==================== */

export const DecisionsAndActionsPage: React.FC = () => {
  const cm = useCalendarMeetings();
  const visibleMeetingIds = useMemo(
    () => new Set(cm.visibleMeetings.map((m) => m.id)),
    [cm.visibleMeetings]
  );

  const visibleDecisions = useMemo(
    () => cm.allDecisions.filter((d) => visibleMeetingIds.has(d.meetingId)),
    [cm.allDecisions, visibleMeetingIds]
  );

  const visibleActions = useMemo(
    () => cm.allActionItems.filter((a) => visibleMeetingIds.has(a.meetingId)),
    [cm.allActionItems, visibleMeetingIds]
  );

  return (
    <PageSurface>
      <MeetingsNavHeader
        title="دفتر کل مصوبات و اقدامات پیگیری جلسات"
        subtitle="تفکیک وضعیت تصویب از وضعیت اجرایی مصوبات، و همگام‌سازی بدون تکرار اقدامات با ماژول وظایف"
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
      />

      <OceanPanel title={`دفتر مصوبات فضای کاری (${toPersianDigits(visibleDecisions.length)})`}>
        <div className="space-y-2.5">
          {visibleDecisions.map((dec) => {
            const mtg = cm.visibleMeetings.find((m) => m.id === dec.meetingId);
            return (
              <div
                key={dec.id}
                className="p-3.5 rounded-xl border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11.5px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                      {dec.decisionNumber}
                    </span>
                    <span className="font-bold text-[13.5px] text-[var(--ocean-ink)]">{dec.title}</span>
                    <OceanStatusBadge
                      tone={dec.status === 'adopted' ? 'success' : dec.status === 'rejected' ? 'danger' : 'warning'}
                      label={`تصویب: ${DECISION_STATUS_LABELS[dec.status]}`}
                    />
                    <OceanStatusBadge
                      tone={dec.implementationStatus === 'implemented' ? 'success' : 'info'}
                      label={`اجرا: ${DECISION_IMPL_LABELS[dec.implementationStatus]}`}
                    />
                  </div>
                  <p className="text-[12px] text-[var(--ocean-ink-muted)]">{dec.description}</p>
                  <div className="text-[11.5px] text-[var(--ocean-ink-muted)] flex flex-wrap gap-3">
                    <span>
                      جلسه:{' '}
                      <Link to={`/meetings/${dec.meetingId}`} className="text-[#2563EB] hover:underline">
                        {mtg?.title ?? dec.meetingId}
                      </Link>
                    </span>
                    <span>مسئول اجرا: {dec.responsibleName}</span>
                    {dec.dueAt && <span>مهلت: {toPersianDigits(dec.dueAt)}</span>}
                  </div>
                </div>
                <div className="w-[180px]">
                  <OceanSelect
                    size="sm"
                    value={dec.implementationStatus}
                    onValueChange={(v) =>
                      cm.updateDecisionImplementationStatus(dec.id, v as DecisionImplementationStatus)
                    }
                    options={Object.entries(DECISION_IMPL_LABELS).map(([k, l]) => ({ value: k, label: l }))}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </OceanPanel>

      <OceanPanel title={`اقدامات پیگیری و اتصال به ماژول وظایف (${toPersianDigits(visibleActions.length)})`}>
        <div className="space-y-2.5">
          {visibleActions.map((act) => {
            const mtg = cm.visibleMeetings.find((m) => m.id === act.meetingId);
            const linkedTask = act.taskId ? cm.pmTasks.find((t) => t.id === act.taskId) : null;
            return (
              <div
                key={act.id}
                className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[13.5px] text-[var(--ocean-ink)]">{act.title}</span>
                    <OceanStatusBadge
                      tone={
                        act.status === 'completed'
                          ? 'success'
                          : act.status === 'cancelled'
                            ? 'danger'
                            : 'warning'
                      }
                      label={ACTION_ITEM_STATUS_LABELS[act.status]}
                    />
                    {linkedTask && (
                      <OceanStatusBadge tone="info" label={`وظیفه متصل: ${linkedTask.code}`} />
                    )}
                  </div>
                  <div className="text-[12px] text-[var(--ocean-ink-muted)]">
                    مسئول: {act.ownerName} · سررسید: {toPersianDigits(act.dueAt ?? '—')} · جلسه:{' '}
                    <Link to={`/meetings/${act.meetingId}`} className="text-[#2563EB] hover:underline">
                      {mtg?.meetingNumber ?? act.meetingId}
                    </Link>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-[155px]">
                    <OceanSelect
                      size="sm"
                      value={act.status}
                      onValueChange={(v) => cm.updateActionItemStatus(act.id, v as MeetingActionItemStatus)}
                      options={Object.entries(ACTION_ITEM_STATUS_LABELS).map(([k, l]) => ({
                        value: k,
                        label: l,
                      }))}
                    />
                  </div>
                  <OceanButton
                    size="xs"
                    variant="primary"
                    icon={<RefreshCw className="w-3.5 h-3.5" />}
                    onClick={() => cm.syncActionItemToTask(act.id)}
                  >
                    {act.taskId ? 'همگام‌سازی مجدد Tasks' : 'ایجاد وظیفه در Tasks'}
                  </OceanButton>
                </div>
              </div>
            );
          })}
        </div>
      </OceanPanel>
    </PageSurface>
  );
};

/* ==================== 4. Meetings Reports & Effectiveness (/meetings/reports) ==================== */

export const MeetingsReportsPage: React.FC = () => {
  const cm = useCalendarMeetings();
  const r = cm.meetingAnalytics;

  return (
    <PageSurface>
      <MeetingsNavHeader
        title="گزارش اثربخشی جلسات، حدنصاب و تحقق مصوبات"
        subtitle="شاخص‌های زنده مشتق‌شده از حضور واقعی (جدا از پاسخ دعوت‌نامه)، مصوبات و وضعیت اقدامات پیگیری"
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'کل جلسات فعال', value: toPersianDigits(r.totalMeetings) },
          { label: 'ساعات برنامه‌ریزی / واقعی', value: `${toPersianDigits(r.scheduledDurationHours)} / ${toPersianDigits(r.actualDurationHours)} س` },
          { label: 'نرخ پذیرش دعوت‌نامه', value: `${toPersianDigits(r.invitationAcceptanceRatePercent)}٪` },
          { label: 'نرخ حضور واقعی ثبت‌شده', value: `${toPersianDigits(r.attendanceRatePercent)}٪` },
          { label: 'جلسات دارای حدنصاب محقق‌شده', value: `${toPersianDigits(r.quorumMetCount)} از ${toPersianDigits(r.quorumApplicableCount)}` },
          { label: 'مصوبات تصویب‌شده', value: `${toPersianDigits(r.adoptedDecisions)} از ${toPersianDigits(r.totalDecisions)}` },
          { label: 'مصوبات اجرایی‌شده', value: toPersianDigits(r.implementedDecisions) },
          { label: 'اقدامات تکمیل / معوق', value: `${toPersianDigits(r.completedActionItems)} / ${toPersianDigits(r.overdueActionItems)}` },
        ].map((k) => (
          <div key={k.label} className="ocean-panel p-4 space-y-1">
            <div className="text-[12px] text-[var(--ocean-ink-muted)]">{k.label}</div>
            <div className="text-[20px] font-bold text-[var(--ocean-ink)] tabular-nums">{k.value}</div>
          </div>
        ))}
      </div>
    </PageSurface>
  );
};

/* ==================== 5. Meetings Administration (/meetings/admin) ==================== */

export const MeetingsAdminPage: React.FC = () => {
  const cm = useCalendarMeetings();
  const [typeName, setTypeName] = useState('');
  const [typeKey, setTypeKey] = useState<MeetingCategoryKey>('committee_meeting');
  const [reqQuorum, setReqQuorum] = useState(true);
  const [reqApproval, setReqApproval] = useState(true);
  const [votingEnabled, setVotingEnabled] = useState(true);

  const [polName, setPolName] = useState('');
  const [polMinCount, setPolMinCount] = useState('3');
  const [polMinPct, setPolMinPct] = useState('60');

  const [tplName, setTplName] = useState('');
  const [tplTypeId, setTplTypeId] = useState(cm.meetingTypes[0]?.id ?? '');
  const [tplAgenda, setTplAgenda] = useState('بررسی گزارش دوره قبل\nتصمیم‌گیری موضوعات کلیدی\nجمع‌بندی اقدامات');

  const handleAddType = (e: React.FormEvent) => {
    e.preventDefault();
    const res = cm.createMeetingType({
      name: typeName,
      key: typeKey,
      defaultDurationMinutes: 60,
      requiresQuorum: reqQuorum,
      requiresMinutesApproval: reqApproval,
      votingEnabled,
      defaultConfidentiality: 'standard',
    });
    if (res.ok) setTypeName('');
  };

  const handleAddPolicy = (e: React.FormEvent) => {
    e.preventDefault();
    const res = cm.createQuorumPolicy({
      name: polName,
      minAttendeeCount: Number(polMinCount) || 2,
      minEligiblePercent: Number(polMinPct) || 50,
      requiredRoles: ['chairperson'],
      description: `حداقل ${polMinCount} نفر و ${polMinPct}٪ اعضای واجد شرایط با حضور رئیس جلسه`,
    });
    if (res.ok) setPolName('');
  };

  const handleAddTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = cm.createMeetingTemplate({
      name: tplName,
      description: 'الگوی استاندارد ساختارشده',
      meetingTypeId: tplTypeId,
      suggestedDurationMinutes: 60,
      agendaLines: tplAgenda.split('\n'),
      prepLines: ['ارسال گزارش پیش‌مطالعه ۲۴ ساعت قبل'],
    });
    if (res.ok) setTplName('');
  };

  return (
    <PageSurface>
      <MeetingsNavHeader
        title="مدیریت انواع جلسه، سیاست‌های حدنصاب و الگوها"
        subtitle="تنظیمات حاکمیتی جلسات رسمی، اتصال خودکار صورتجلسه به گردش‌کار و تاریخچه ممیزی"
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <OceanPanel title={`انواع جلسه (${toPersianDigits(cm.meetingTypes.length)})`}>
          <div className="space-y-2 mb-3">
            {cm.meetingTypes.map((mt) => (
              <div key={mt.id} className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] text-[12.5px]">
                <div className="font-semibold text-[var(--ocean-ink)]">{mt.name}</div>
                <div className="text-[11px] text-[var(--ocean-ink-muted)]">
                  {mt.requiresQuorum ? 'حدنصاب الزامی' : 'بدون حدنصاب'} ·{' '}
                  {mt.votingEnabled ? 'رأی‌گیری فعال' : 'بدون رأی‌گیری'}
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddType} className="space-y-2.5 pt-2 border-t border-[var(--ocean-border-subtle)]">
            <OceanInput
              value={typeName}
              onChange={(e) => setTypeName(e.target.value)}
              placeholder="نام نوع جلسه جدید..."
            />
            <OceanSelect
              size="sm"
              value={typeKey}
              onValueChange={(v) => setTypeKey(v as MeetingCategoryKey)}
              options={Object.entries(MEETING_CATEGORY_LABELS).map(([k, l]) => ({ value: k, label: l }))}
            />
            <div className="flex flex-wrap gap-3">
              <Checkbox checked={reqQuorum} onChange={setReqQuorum} label="حدنصاب" />
              <Checkbox checked={reqApproval} onChange={setReqApproval} label="تأیید صورتجلسه" />
              <Checkbox checked={votingEnabled} onChange={setVotingEnabled} label="رأی‌گیری" />
            </div>
            <OceanButton size="xs" variant="primary" type="submit">
              افزودن نوع جلسه
            </OceanButton>
          </form>
        </OceanPanel>

        <OceanPanel title={`سیاست‌های حدنصاب (${toPersianDigits(cm.quorumPolicies.length)})`}>
          <div className="space-y-2 mb-3">
            {cm.quorumPolicies.map((qp) => (
              <div key={qp.id} className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] text-[12.5px]">
                <div className="font-semibold text-[var(--ocean-ink)]">{qp.name}</div>
                <div className="text-[11px] text-[var(--ocean-ink-muted)]">{qp.description}</div>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddPolicy} className="space-y-2.5 pt-2 border-t border-[var(--ocean-border-subtle)]">
            <OceanInput
              value={polName}
              onChange={(e) => setPolName(e.target.value)}
              placeholder="نام سیاست حدنصاب..."
            />
            <div className="grid grid-cols-2 gap-2">
              <OceanInput
                type="number"
                value={polMinCount}
                onChange={(e) => setPolMinCount(e.target.value)}
                placeholder="حداقل نفر"
              />
              <OceanInput
                type="number"
                value={polMinPct}
                onChange={(e) => setPolMinPct(e.target.value)}
                placeholder="حداقل درصد"
              />
            </div>
            <OceanButton size="xs" variant="primary" type="submit">
              ثبت سیاست حدنصاب
            </OceanButton>
          </form>
        </OceanPanel>

        <OceanPanel title={`الگوهای جلسه (${toPersianDigits(cm.meetingTemplates.length)})`}>
          <div className="space-y-2 mb-3">
            {cm.meetingTemplates.map((tpl) => (
              <div key={tpl.id} className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] text-[12.5px]">
                <div className="font-semibold text-[var(--ocean-ink)]">{tpl.name}</div>
                <div className="text-[11px] text-[var(--ocean-ink-muted)]">
                  {toPersianDigits(tpl.agendaItems.length)} بند دستور جلسه · {toPersianDigits(tpl.suggestedDurationMinutes)} دقیقه
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddTemplate} className="space-y-2.5 pt-2 border-t border-[var(--ocean-border-subtle)]">
            <OceanInput
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="نام الگوی جدید..."
            />
            <OceanSelect
              size="sm"
              value={tplTypeId}
              onValueChange={setTplTypeId}
              options={cm.meetingTypes.map((t) => ({ value: t.id, label: t.name }))}
            />
            <OceanTextarea
              rows={3}
              value={tplAgenda}
              onChange={(e) => setTplAgenda(e.target.value)}
              placeholder="هر خط یک بند دستور جلسه..."
            />
            <OceanButton size="xs" variant="primary" type="submit">
              ذخیره الگوی جلسه
            </OceanButton>
          </form>
        </OceanPanel>
      </div>

      <OceanPanel title="تنظیمات شماره‌گذاری و اتصال به گردش کار (Workflows)">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="flex items-center justify-between p-3 rounded-xl border border-[var(--ocean-border-subtle)]">
            <span className="text-[13px] text-[var(--ocean-ink-secondary)]">
              ارسال خودکار صورتجلسه رسمی به موتور تأیید Workflows
            </span>
            <ToggleSwitch
              checked={cm.mtgSettings.requireWorkflowForFormalMinutes}
              onChange={(v) => cm.updateMeetingSettings({ requireWorkflowForFormalMinutes: v })}
            />
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl border border-[var(--ocean-border-subtle)]">
            <span className="text-[13px] text-[var(--ocean-ink-secondary)]">
              محاسبه دعوت‌نامه‌های ردشده به عنوان غیبت در گزارش حضور
            </span>
            <ToggleSwitch
              checked={cm.mtgSettings.countDeclinedAsAbsent}
              onChange={(v) => cm.updateMeetingSettings({ countDeclinedAsAbsent: v })}
            />
          </div>
        </div>
      </OceanPanel>
    </PageSurface>
  );
};
