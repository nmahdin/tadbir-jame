import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Copy,
  Layers,
  Link2,
  MapPin,
  Plus,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { toPersianDigits } from '../../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog, OceanEmptyState } from '../../../shared/ocean-ui/OceanOverlays';
import { OceanDataTable, type OceanColumn } from '../../../shared/ocean-ui/OceanDataTable';
import { useEngagement } from '../EngagementContext';
import { computeProgramCapacity, computeSurveyAnalytics } from '../rules';
import { EngagementToolbar } from '../components/EngagementToolbar';
import { SharedFormRenderer } from '../components/SharedFormRenderer';
import { EventsV2SpecialistPanel } from '../v2/components/EventsV2Panels';
import type { EventLifecycleStatus, EventRecord } from '../types';

const EVENT_STATUS_META: Record<
  EventLifecycleStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }
> = {
  draft: { label: 'پیش‌نویس', tone: 'neutral' },
  scheduled: { label: 'زمان‌بندی‌شده', tone: 'info' },
  published: { label: 'منتشرشده', tone: 'info' },
  registration_open: { label: 'ثبت‌نام باز', tone: 'success' },
  registration_closed: { label: 'ثبت‌نام بسته', tone: 'warning' },
  in_progress: { label: 'در حال برگزاری', tone: 'success' },
  completed: { label: 'برگزارشده', tone: 'neutral' },
  cancelled: { label: 'لغوشده', tone: 'danger' },
  archived: { label: 'بایگانی', tone: 'neutral' },
};

const FORMAT_LABELS: Record<EventRecord['format'], string> = {
  in_person: 'حضوری',
  online: 'آنلاین',
  hybrid: 'ترکیبی (حضوری + آنلاین)',
};

export const EventsModulePage: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useTadbir();
  const {
    repo,
    wsEvents,
    wsAttendances,
    wsPrograms,
    wsRegistrations,
    wsSurveys,
    wsSurveyResponses,
    wsForms,
    canManageRole,
    canReviewRole,
    createEvent,
    duplicateEvent,
    updateEventStatus,
    updateEventRegistrationState,
    addEventSession,
    registerParticipant,
    transitionRegistration,
    promoteWaitlistedRegistration,
    recordEventAttendance,
    linkSurveyToEvent,
    submitSurveyResponse,
  } = useEngagement();

  const [selectedEventId, setSelectedEventId] = useState<string>(wsEvents[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<string>('sessions');

  // Create event modal
  const [createOpen, setCreateOpen] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evCategory, setEvCategory] = useState('رویداد تخصصی');
  const [evFormat, setEvFormat] = useState<EventRecord['format']>('hybrid');
  const [evLocation, setEvLocation] = useState('سالن همایش تدبیر + پخش آنلاین');
  const [evStart, setEvStart] = useState('2026-12-10');
  const [evEnd, setEvEnd] = useState('2026-12-11');
  const [evCapacity, setEvCapacity] = useState('40');
  const [evFormId, setEvFormId] = useState(wsForms[0]?.id ?? '');

  // Add session modal
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [sesTitle, setSesTitle] = useState('');
  const [sesPresenter, setSesPresenter] = useState('');
  const [sesLocation, setSesLocation] = useState('');
  const [sesStart, setSesStart] = useState('10:00');
  const [sesEnd, setSesEnd] = useState('11:30');
  const [sesCap, setSesCap] = useState('40');

  // Inline registration state
  const [regParticipantId, setRegParticipantId] = useState(repo.participants[0]?.id ?? '');
  const [checkInSessionId, setCheckInSessionId] = useState<string>('');
  const [checkInParticipantId, setCheckInParticipantId] = useState<string>(repo.participants[0]?.id ?? '');
  const [linkSurveyId, setLinkSurveyId] = useState<string>('');
  const [quickSurveyModalId, setQuickSurveyModalId] = useState<string>('');
  const [quickSurveyRespondentId, setQuickSurveyRespondentId] = useState<string>(
    repo.participants[0]?.id ?? ''
  );

  const selectedEvent = useMemo(
    () => wsEvents.find((e) => e.id === selectedEventId) ?? wsEvents[0] ?? null,
    [wsEvents, selectedEventId]
  );

  const linkedProgram = useMemo(
    () =>
      selectedEvent
        ? wsPrograms.find((p) => p.targetType === 'event' && p.targetId === selectedEvent.id) ?? null
        : null,
    [wsPrograms, selectedEvent]
  );

  const eventRegistrations = useMemo(
    () =>
      linkedProgram ? wsRegistrations.filter((r) => r.programId === linkedProgram.id) : [],
    [wsRegistrations, linkedProgram]
  );

  const eventAttendances = useMemo(
    () => (selectedEvent ? wsAttendances.filter((a) => a.eventId === selectedEvent.id) : []),
    [wsAttendances, selectedEvent]
  );

  const linkedFormVersion = useMemo(() => {
    if (!linkedProgram) return null;
    const f = repo.forms.find((x) => x.id === linkedProgram.formId);
    return f?.versions.find((v) => v.id === linkedProgram.formVersionId) ?? f?.versions[0] ?? null;
  }, [linkedProgram, repo.forms]);

  const linkedSurveys = useMemo(() => {
    if (!selectedEvent) return [];
    return wsSurveys.filter(
      (s) =>
        selectedEvent.linkedSurveyIds.includes(s.id) ||
        (s.linkedTargetType === 'event' && s.linkedTargetId === selectedEvent.id)
    );
  }, [wsSurveys, selectedEvent]);

  const handleCreateEvent = () => {
    const res = createEvent({
      title: evTitle,
      description: evDesc,
      category: evCategory,
      format: evFormat,
      location: evLocation,
      startAt: evStart,
      endAt: evEnd,
      capacity: Math.max(1, Number(evCapacity) || 30),
      participationRequirements: 'تکمیل فرم ثبت‌نام رسمی رویداد',
      formId: evFormId || undefined,
      waitlistEnabled: true,
      approvalPolicy: 'manual',
    });
    if (res.ok && res.id) {
      setSelectedEventId(res.id);
      setCreateOpen(false);
      setEvTitle('');
      setEvDesc('');
    } else if (!res.ok) {
      pushToast({ tone: 'warning', title: 'خطا در ایجاد رویداد', description: res.message });
    }
  };

  const handleAddSession = () => {
    if (!selectedEvent || !sesTitle.trim()) return;
    const res = addEventSession(selectedEvent.id, {
      title: sesTitle.trim(),
      description: 'نشست تخصصی برنامه رویداد',
      startAt: sesStart,
      endAt: sesEnd,
      location: sesLocation.trim() || selectedEvent.location,
      presenter: sesPresenter.trim() || 'سخنران میهمان',
      capacity: Math.max(1, Number(sesCap) || selectedEvent.capacity),
      eligibilityNote: 'ویژه ثبت‌نام‌شدگان تأییدشده رویداد',
    });
    if (res.ok) {
      setSessionModalOpen(false);
      setSesTitle('');
      setSesPresenter('');
    }
  };

  const eventColumns: OceanColumn<EventRecord>[] = [
    {
      id: 'title',
      label: 'عنوان رویداد',
      sortable: true,
      sortValue: (e) => e.title,
      render: (e) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">{e.title}</p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            {FORMAT_LABELS[e.format]} · {e.location}
          </p>
        </div>
      ),
    },
    {
      id: 'dates',
      label: 'تاریخ برگزاری',
      render: (e) => (
        <span className="tabular-nums text-[12px]">
          {toPersianDigits(e.startAt)} تا {toPersianDigits(e.endAt)}
        </span>
      ),
    },
    {
      id: 'eventStatus',
      label: 'وضعیت رویداد',
      render: (e) => (
        <OceanStatusBadge
          tone={EVENT_STATUS_META[e.status].tone}
          label={EVENT_STATUS_META[e.status].label}
        />
      ),
    },
    {
      id: 'regState',
      label: 'وضعیت ثبت‌نام (مستقل)',
      render: (e) => (
        <OceanStatusBadge
          tone={
            e.registrationState === 'open'
              ? 'success'
              : e.registrationState === 'paused'
                ? 'warning'
                : 'neutral'
          }
          label={
            e.registrationState === 'open'
              ? 'پذیرش باز'
              : e.registrationState === 'paused'
                ? 'پذیرش متوقف'
                : 'پذیرش بسته'
          }
        />
      ),
    },
    {
      id: 'ops',
      label: 'عملیات',
      align: 'left',
      render: (e) => (
        <div className="flex items-center justify-end gap-1" onClick={(ev) => ev.stopPropagation()}>
          <OceanButton
            size="sm"
            variant={selectedEvent?.id === e.id ? 'primary' : 'secondary'}
            onClick={() => setSelectedEventId(e.id)}
          >
            مدیریت
          </OceanButton>
          {canManageRole && (
            <OceanButton
              size="sm"
              variant="ghost"
              icon={<Copy className="w-3.5 h-3.5" />}
              onClick={() => duplicateEvent(e.id)}
              title="کپی رویداد"
            />
          )}
        </div>
      ),
    },
  ];

  const quickSurvey = wsSurveys.find((s) => s.id === quickSurveyModalId) ?? null;
  const quickSurveyFormVer = useMemo(() => {
    if (!quickSurvey) return null;
    const f = repo.forms.find((x) => x.id === quickSurvey.formId);
    return f?.versions.find((v) => v.id === quickSurvey.formVersionId) ?? f?.versions[0] ?? null;
  }, [quickSurvey, repo.forms]);

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow="ماژول مدیریت رویداد (متصل به ثبت‌نام و نظرسنجی)"
        title="رویدادها، نشست‌ها، ظرفیت و حضور و غیاب"
        subtitle="مدل‌سازی مستقل وضعیت چرخه حیات رویداد از وضعیت باز/بسته بودن ثبت‌نام، مدیریت نشست‌های متعدد، ارتقای صف انتظار، ثبت دقیق حضور و غیاب و نظرسنجی پس از رویداد."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OceanButton
              variant="secondary"
              icon={<Layers className="w-4 h-4" />}
              onClick={() => navigate('/programs')}
            >
              میز یکپارچه برنامه‌ها
            </OceanButton>
            <OceanButton
              variant="primary"
              icon={<CalendarPlus className="w-4 h-4" />}
              disabled={!canManageRole}
              onClick={() => setCreateOpen(true)}
            >
              ایجاد رویداد جدید
            </OceanButton>
          </div>
        }
      />

      <EngagementToolbar moduleLabel="مدیریت رویداد" />

      <OceanWidget>
        <OceanDataTable
          tableId="engagement-events-list"
          rows={wsEvents}
          columns={eventColumns}
          searchPlaceholder="جستجو در عنوان یا مکان رویداد..."
          searchPredicate={(e, q) =>
            e.title.toLowerCase().includes(q) || e.location.toLowerCase().includes(q)
          }
          onRowClick={(e) => setSelectedEventId(e.id)}
          enableViewConfig={false}
        />
      </OceanWidget>

      {selectedEvent ? (
        <OceanWidget className="space-y-4">
          <div className="flex flex-col gap-3 pb-3 border-b border-[var(--ocean-border-subtle)]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[16px] font-bold text-[var(--ocean-ink)]">
                    {selectedEvent.title}
                  </h2>
                  <OceanStatusBadge
                    tone={EVENT_STATUS_META[selectedEvent.status].tone}
                    label={EVENT_STATUS_META[selectedEvent.status].label}
                  />
                  <OceanStatusBadge
                    tone={selectedEvent.registrationState === 'open' ? 'success' : 'warning'}
                    label={`ثبت‌نام: ${
                      selectedEvent.registrationState === 'open'
                        ? 'باز'
                        : selectedEvent.registrationState === 'paused'
                          ? 'متوقف'
                          : 'بسته'
                    }`}
                  />
                </div>
                <p className="text-[12.5px] text-[var(--ocean-ink-muted)] mt-1">
                  {selectedEvent.description} · ظرفیت کل: {toPersianDigits(selectedEvent.capacity)} نفر
                </p>
              </div>

              {canManageRole && (
                <div className="flex items-center flex-wrap gap-2">
                  <OceanSelect
                    aria-label="تغییر وضعیت چرخه حیات رویداد"
                    fullWidth={false}
                    className="h-8 text-[12px]"
                    value={selectedEvent.status}
                    onChange={(e) =>
                      updateEventStatus(selectedEvent.id, e.target.value as EventLifecycleStatus)
                    }
                    options={Object.entries(EVENT_STATUS_META).map(([value, meta]) => ({
                      value,
                      label: `وضعیت رویداد: ${meta.label}`,
                    }))}
                  />
                  <OceanSelect
                    aria-label="تغییر وضعیت مستقل ثبت‌نام رویداد"
                    fullWidth={false}
                    className="h-8 text-[12px]"
                    value={selectedEvent.registrationState}
                    onChange={(e) =>
                      updateEventRegistrationState(
                        selectedEvent.id,
                        e.target.value as EventRecord['registrationState']
                      )
                    }
                    options={[
                      { value: 'open', label: 'پذیرش ثبت‌نام: باز' },
                      { value: 'paused', label: 'پذیرش ثبت‌نام: متوقف' },
                      { value: 'closed', label: 'پذیرش ثبت‌نام: بسته' },
                    ]}
                  />
                </div>
              )}
            </div>

            <div className="self-start">
              <OceanSegmentedTabs
                activeId={activeTab}
                onChange={setActiveTab}
                tabs={[
                  { id: 'sessions', label: 'برنامه و نشست‌ها', count: selectedEvent.sessions.length },
                  { id: 'registrations', label: 'ثبت‌نام و صف انتظار', count: eventRegistrations.length },
                  { id: 'attendance', label: 'حضور و غیاب (Check-In)', count: eventAttendances.length },
                  { id: 'surveys', label: 'نظرسنجی‌های متصل', count: linkedSurveys.length },
                  { id: 'v2_specialist', label: 'سالن‌ها، تداخل، نشست و اجرا' },
                ]}
              />
            </div>
          </div>

          {/* TAB 1: Sessions */}
          {activeTab === 'sessions' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                  نشست‌ها و زمان‌بندی رویداد
                </h3>
                {canManageRole && (
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => setSessionModalOpen(true)}
                  >
                    افزودن نشست
                  </OceanButton>
                )}
              </div>

              {selectedEvent.sessions.length === 0 ? (
                <OceanEmptyState
                  title="نشستی برای این رویداد ثبت نشده است"
                  description="می‌توانید نشست‌های موازی یا زمان‌بندی سخنرانی‌ها را اضافه کنید."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedEvent.sessions.map((ses) => (
                    <OceanPanel key={ses.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-[13.5px] text-[var(--ocean-ink)]">
                          {ses.title}
                        </p>
                        <span className="text-[11.5px] font-medium text-[var(--ocean-primary)] tabular-nums">
                          {toPersianDigits(ses.startAt)} تا {toPersianDigits(ses.endAt)}
                        </span>
                      </div>
                      <p className="text-[12px] text-[var(--ocean-ink-secondary)]">
                        ارائه‌دهنده: {ses.presenter} · مکان: {ses.location}
                      </p>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        ظرفیت نشست: {toPersianDigits(ses.capacity)} نفر · حضور ثبت‌شده:{' '}
                        {toPersianDigits(
                          eventAttendances.filter(
                            (a) => a.sessionId === ses.id && a.status === 'checked_in'
                          ).length
                        )}
                      </p>
                    </OceanPanel>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Linked Registration & Waitlist */}
          {activeTab === 'registrations' && (
            <div className="space-y-4">
              {linkedProgram ? (
                <>
                  {(() => {
                    const cap = computeProgramCapacity(linkedProgram, wsRegistrations);
                    return (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <OceanPanel>
                          <p className="text-[12px] text-[var(--ocean-ink-muted)]">تأییدشده (مصرف ظرفیت)</p>
                          <p className="text-[20px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {toPersianDigits(cap.consumedCapacity)} / {toPersianDigits(linkedProgram.capacity)}
                          </p>
                        </OceanPanel>
                        <OceanPanel>
                          <p className="text-[12px] text-[var(--ocean-ink-muted)]">صف انتظار</p>
                          <p className="text-[20px] font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                            {toPersianDigits(cap.waitlistedCount)}
                          </p>
                        </OceanPanel>
                        <OceanPanel>
                          <p className="text-[12px] text-[var(--ocean-ink-muted)]">در انتظار بررسی</p>
                          <p className="text-[20px] font-bold text-[var(--ocean-primary)] tabular-nums">
                            {toPersianDigits(cap.submittedCount)}
                          </p>
                        </OceanPanel>
                        <OceanPanel>
                          <p className="text-[12px] text-[var(--ocean-ink-muted)]">ظرفیت باقی‌مانده</p>
                          <p className="text-[20px] font-bold text-[var(--ocean-ink)] tabular-nums">
                            {toPersianDigits(cap.remainingCapacity)}
                          </p>
                        </OceanPanel>
                      </div>
                    );
                  })()}

                  {/* Quick Register inside Event */}
                  <OceanPanel className="space-y-3">
                    <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                      ثبت‌نام مستقیم در این رویداد (برنامه اشتراکی متصل)
                    </h3>
                    <OceanField label="انتخاب شرکت‌کننده">
                      <OceanSelect
                        value={regParticipantId}
                        onChange={(e) => setRegParticipantId(e.target.value)}
                        options={repo.participants.map((p) => ({
                          value: p.id,
                          label: `${p.fullName} — ${p.email}`,
                        }))}
                      />
                    </OceanField>
                    {linkedFormVersion ? (
                      <SharedFormRenderer
                        key={`${linkedProgram.id}-${linkedFormVersion.id}`}
                        version={linkedFormVersion}
                        allowDraft={false}
                        submitLabel="تکمیل فرم و ثبت‌نام در رویداد"
                        onSubmit={({ answers, attachments }) =>
                          registerParticipant({
                            programId: linkedProgram.id,
                            participantId: regParticipantId,
                            answers,
                            attachments,
                          })
                        }
                      />
                    ) : (
                      <OceanButton
                        variant="primary"
                        onClick={() =>
                          registerParticipant({
                            programId: linkedProgram.id,
                            participantId: regParticipantId,
                          })
                        }
                      >
                        ثبت‌نام در رویداد
                      </OceanButton>
                    )}
                  </OceanPanel>

                  {/* Event Registrations List */}
                  <div className="space-y-2">
                    {eventRegistrations.map((reg) => {
                      const p = repo.participants.find((x) => x.id === reg.participantId);
                      return (
                        <div
                          key={reg.id}
                          className="rounded-[12px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                        >
                          <div>
                            <p className="font-semibold text-[13px] text-[var(--ocean-ink)]">
                              {p?.fullName ?? reg.participantId}
                            </p>
                            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">{p?.email}</p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <OceanStatusBadge
                              tone={
                                reg.status === 'approved'
                                  ? 'success'
                                  : reg.status === 'waitlisted' || reg.status === 'pending_review'
                                    ? 'warning'
                                    : 'neutral'
                              }
                              label={reg.status}
                            />
                            {canReviewRole && reg.status === 'pending_review' && (
                              <OceanButton
                                size="sm"
                                variant="primary"
                                onClick={() =>
                                  transitionRegistration({
                                    registrationId: reg.id,
                                    toStatus: 'approved',
                                    reason: 'تأیید حضور در رویداد',
                                  })
                                }
                              >
                                تأیید
                              </OceanButton>
                            )}
                            {canReviewRole && reg.status === 'waitlisted' && (
                              <OceanButton
                                size="sm"
                                variant="primary"
                                onClick={() => promoteWaitlistedRegistration(reg.id)}
                              >
                                ارتقا از صف انتظار
                              </OceanButton>
                            )}
                            {reg.status === 'approved' && (
                              <OceanButton
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  transitionRegistration({
                                    registrationId: reg.id,
                                    toStatus: 'cancelled',
                                    reason: 'لغو توسط برگزارکننده و آزادسازی ظرفیت',
                                  })
                                }
                              >
                                لغو (آزادسازی ظرفیت)
                              </OceanButton>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <OceanEmptyState
                  title="برنامه ثبت‌نامی به این رویداد متصل نیست"
                  description="از ماژول ثبت‌نام‌ها می‌توانید برنامه ثبت‌نام متصل به این رویداد تعریف کنید."
                />
              )}
            </div>
          )}

          {/* TAB 3: Attendance & Check-In */}
          {activeTab === 'attendance' && (
            <div className="space-y-4">
              <OceanPanel className="space-y-3">
                <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                  ثبت حضور (Check-In) یا عدم حضور (No-Show)
                </h3>
                <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                  تمایز ثبت‌نام و حضور حفظ می‌شود: اگر فردی بدون ثبت‌نام تأییدشده چک‌این شود، سامانه صراحتاً برچسب «ثبت‌نام معتبر نداشت» را ثبت می‌کند.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <OceanField label="شرکت‌کننده">
                    <OceanSelect
                      value={checkInParticipantId}
                      onChange={(e) => setCheckInParticipantId(e.target.value)}
                      options={repo.participants.map((p) => ({ value: p.id, label: p.fullName }))}
                    />
                  </OceanField>
                  <OceanField label="محدوده حضور">
                    <OceanSelect
                      value={checkInSessionId}
                      onChange={(e) => setCheckInSessionId(e.target.value)}
                      options={[
                        { value: '', label: 'کل رویداد (پذیرش اصلی)' },
                        ...selectedEvent.sessions.map((s) => ({
                          value: s.id,
                          label: `نشست: ${s.title}`,
                        })),
                      ]}
                    />
                  </OceanField>
                  <div className="flex items-end gap-2">
                    <OceanButton
                      variant="primary"
                      icon={<UserCheck className="w-4 h-4" />}
                      onClick={() =>
                        recordEventAttendance({
                          eventId: selectedEvent.id,
                          sessionId: checkInSessionId || null,
                          participantId: checkInParticipantId,
                          status: 'checked_in',
                        })
                      }
                    >
                      ثبت حضور
                    </OceanButton>
                    <OceanButton
                      variant="secondary"
                      icon={<UserX className="w-4 h-4 text-rose-600" />}
                      onClick={() =>
                        recordEventAttendance({
                          eventId: selectedEvent.id,
                          sessionId: checkInSessionId || null,
                          participantId: checkInParticipantId,
                          status: 'no_show',
                        })
                      }
                    >
                      غیبت
                    </OceanButton>
                  </div>
                </div>
              </OceanPanel>

              <div className="space-y-2">
                {eventAttendances.map((att) => {
                  const p = repo.participants.find((x) => x.id === att.participantId);
                  const ses = att.sessionId
                    ? selectedEvent.sessions.find((s) => s.id === att.sessionId)
                    : null;
                  return (
                    <div
                      key={att.id}
                      className="rounded-[12px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                    >
                      <div>
                        <p className="font-semibold text-[13px] text-[var(--ocean-ink)]">
                          {p?.fullName ?? att.participantId}
                        </p>
                        <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                          {ses ? `نشست: ${ses.title}` : 'پذیرش کل رویداد'} · تاریخ:{' '}
                          {toPersianDigits(att.checkedInAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <OceanStatusBadge
                          tone={att.status === 'checked_in' ? 'success' : 'danger'}
                          label={att.status === 'checked_in' ? 'حاضر (Checked-In)' : 'غایب (No-Show)'}
                        />
                        <OceanStatusBadge
                          tone={att.registrationValidAtCheckIn ? 'info' : 'warning'}
                          label={
                            att.registrationValidAtCheckIn
                              ? 'دارای ثبت‌نام تأییدشده'
                              : 'بدون ثبت‌نام تأییدشده'
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: Linked Surveys */}
          {activeTab === 'surveys' && (
            <div className="space-y-4">
              {canManageRole && (
                <OceanPanel className="flex flex-col sm:flex-row sm:items-end gap-3">
                  <div className="flex-1">
                    <OceanField label="اتصال نظرسنجی موجود به این رویداد (پیش / حین / پس از رویداد)">
                      <OceanSelect
                        value={linkSurveyId}
                        onChange={(e) => setLinkSurveyId(e.target.value)}
                        options={[
                          { value: '', label: 'انتخاب نظرسنجی...' },
                          ...wsSurveys.map((s) => ({ value: s.id, label: s.title })),
                        ]}
                      />
                    </OceanField>
                  </div>
                  <OceanButton
                    variant="secondary"
                    icon={<Link2 className="w-4 h-4" />}
                    disabled={!linkSurveyId}
                    onClick={() => {
                      linkSurveyToEvent(selectedEvent.id, linkSurveyId);
                      setLinkSurveyId('');
                    }}
                  >
                    اتصال به رویداد
                  </OceanButton>
                </OceanPanel>
              )}

              {linkedSurveys.length === 0 ? (
                <OceanEmptyState
                  title="نظرسنجی متصلی وجود ندارد"
                  description="از بخش بالا یک نظرسنجی را به این رویداد متصل کنید."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {linkedSurveys.map((srv) => {
                    const form = repo.forms.find((f) => f.id === srv.formId);
                    const ver =
                      form?.versions.find((v) => v.id === srv.formVersionId) ?? form?.versions[0];
                    const resps = wsSurveyResponses.filter((r) => r.surveyId === srv.id);
                    const stats = ver
                      ? computeSurveyAnalytics({ survey: srv, version: ver, responses: resps })
                      : null;
                    return (
                      <OceanPanel key={srv.id} className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-[14px] text-[var(--ocean-ink)]">
                              {srv.title}
                            </p>
                            <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                              پاسخ‌ها: {toPersianDigits(stats?.totalSubmitted ?? 0)} · میانگین رضایت:{' '}
                              {stats?.averageSatisfaction !== null && stats?.averageSatisfaction !== undefined
                                ? toPersianDigits(stats.averageSatisfaction)
                                : '—'}{' '}
                              · NPS:{' '}
                              {stats?.overallNps !== null && stats?.overallNps !== undefined
                                ? toPersianDigits(stats.overallNps)
                                : '—'}
                            </p>
                          </div>
                          <OceanStatusBadge
                            tone={srv.status === 'published' ? 'success' : 'neutral'}
                            label={srv.status === 'published' ? 'فعال' : srv.status}
                          />
                        </div>
                        <OceanButton
                          size="sm"
                          variant="primary"
                          icon={<ClipboardList className="w-3.5 h-3.5" />}
                          onClick={() => setQuickSurveyModalId(srv.id)}
                        >
                          ثبت پاسخ پس از رویداد
                        </OceanButton>
                      </OceanPanel>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: Events 2.0 Specialist */}
          {activeTab === 'v2_specialist' && (
            <EventsV2SpecialistPanel activeEventId={selectedEvent.id} />
          )}
        </OceanWidget>
      ) : (
        <OceanEmptyState
          title="رویدادی در این فضای کاری ثبت نشده است"
          description="اولین رویداد خود را ایجاد کنید تا برنامه ثبت‌نام، نشست‌ها و حضور و غیاب فعال شود."
        />
      )}

      {/* Modal: Create Event */}
      <OceanDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ایجاد رویداد جدید"
        description="به‌همراه ایجاد رویداد، یک برنامه ثبت‌نام اشتراکی متصل نیز به‌صورت خودکار پیکربندی می‌شود."
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setCreateOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateEvent}>
              ایجاد رویداد
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="عنوان رویداد" required>
            <OceanInput
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="مثلاً: همایش سالانه تحول دیجیتال"
            />
          </OceanField>
          <OceanField label="توضیحات">
            <OceanTextarea rows={2} value={evDesc} onChange={(e) => setEvDesc(e.target.value)} />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="شیوه برگزاری">
              <OceanSelect
                value={evFormat}
                onChange={(e) => setEvFormat(e.target.value as EventRecord['format'])}
                options={[
                  { value: 'in_person', label: 'حضوری' },
                  { value: 'online', label: 'آنلاین' },
                  { value: 'hybrid', label: 'ترکیبی' },
                ]}
              />
            </OceanField>
            <OceanField label="ظرفیت کل">
              <OceanInput type="number" min={1} value={evCapacity} onChange={(e) => setEvCapacity(e.target.value)} />
            </OceanField>
          </div>
          <OceanField label="مکان / لینک برگزاری">
            <OceanInput value={evLocation} onChange={(e) => setEvLocation(e.target.value)} />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="تاریخ شروع">
              <OceanInput type="date" value={evStart} onChange={(e) => setEvStart(e.target.value)} />
            </OceanField>
            <OceanField label="تاریخ پایان">
              <OceanInput type="date" value={evEnd} onChange={(e) => setEvEnd(e.target.value)} />
            </OceanField>
          </div>
          <OceanField label="فرم ثبت‌نام متصل">
            <OceanSelect
              value={evFormId}
              onChange={(e) => setEvFormId(e.target.value)}
              options={wsForms.map((f) => ({ value: f.id, label: f.title }))}
            />
          </OceanField>
        </div>
      </OceanDialog>

      {/* Modal: Add Session */}
      <OceanDialog
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        title="افزودن نشست به برنامه رویداد"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setSessionModalOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleAddSession}>
              ذخیره نشست
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="عنوان نشست" required>
            <OceanInput value={sesTitle} onChange={(e) => setSesTitle(e.target.value)} />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="سخنران / مدرس">
              <OceanInput value={sesPresenter} onChange={(e) => setSesPresenter(e.target.value)} />
            </OceanField>
            <OceanField label="ظرفیت نشست">
              <OceanInput type="number" value={sesCap} onChange={(e) => setSesCap(e.target.value)} />
            </OceanField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="ساعت شروع">
              <OceanInput value={sesStart} onChange={(e) => setSesStart(e.target.value)} />
            </OceanField>
            <OceanField label="ساعت پایان">
              <OceanInput value={sesEnd} onChange={(e) => setSesEnd(e.target.value)} />
            </OceanField>
          </div>
          <OceanField label="مکان / سالن نشست">
            <OceanInput value={sesLocation} onChange={(e) => setSesLocation(e.target.value)} />
          </OceanField>
        </div>
      </OceanDialog>

      {/* Modal: Respond to Post-Event Survey */}
      <OceanDialog
        open={Boolean(quickSurvey && quickSurveyFormVer)}
        onClose={() => setQuickSurveyModalId('')}
        title={quickSurvey ? `پاسخ به «${quickSurvey.title}»` : 'نظرسنجی'}
        maxWidthClass="max-w-2xl"
      >
        {quickSurvey && quickSurveyFormVer && (
          <div className="space-y-4">
            <OceanField label="شرکت‌کننده پاسخ‌دهنده">
              <OceanSelect
                value={quickSurveyRespondentId}
                onChange={(e) => setQuickSurveyRespondentId(e.target.value)}
                options={repo.participants.map((p) => ({ value: p.id, label: p.fullName }))}
              />
            </OceanField>
            <SharedFormRenderer
              version={quickSurveyFormVer}
              allowDraft={false}
              submitLabel="ثبت پاسخ نظرسنجی رویداد"
              onSubmit={({ answers, status }) => {
                const res = submitSurveyResponse({
                  surveyId: quickSurvey.id,
                  participantId: quickSurveyRespondentId,
                  answers,
                  status,
                });
                if (res.ok) setQuickSurveyModalId('');
                return res;
              }}
            />
          </div>
        )}
      </OceanDialog>
    </PageSurface>
  );
};
