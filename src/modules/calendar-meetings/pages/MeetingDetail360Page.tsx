import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck,
  FilePlus,
  Gavel,
  Link2,
  Lock,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Square,
  UserPlus,
  Vote,
} from 'lucide-react';
import { Checkbox } from '../../../components/ui/Checkbox';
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
import { MeetingsNavHeader } from '../components/MeetingsNavHeader';
import {
  addDaysToDateIso,
  canAccessMeeting,
  evaluateMeetingQuorum,
  evaluateMeetingVote,
  formatInstantInTimezone,
  localDateTimeToUtcIso,
} from '../engine';
import {
  ACTION_ITEM_STATUS_LABELS,
  AGENDA_STATUS_LABELS,
  ATTENDANCE_STATUS_LABELS,
  DECISION_IMPL_LABELS,
  DECISION_STATUS_LABELS,
  INVITATION_RESPONSE_LABELS,
  MEETING_ROLE_LABELS,
  MEETING_STATUS_LABELS,
  MINUTES_STATUS_LABELS,
  VOTE_MODEL_LABELS,
  type AgendaItemStatus,
  type DecisionImplementationStatus,
  type InvitationResponseStatus,
  type MeetingActionItemStatus,
  type MeetingAttendanceStatus,
  type MeetingDecision,
  type MeetingDecisionStatus,
  type MeetingParticipantRole,
  type MeetingVoteModel,
} from '../types';
import { useCalendarMeetings } from '../useCalendarMeetings';

export const MeetingDetail360Page: React.FC = () => {
  const { meetingId } = useParams<{ meetingId: string }>();
  const navigate = useNavigate();
  const cm = useCalendarMeetings();

  const [activeTab, setActiveTab] = useState<'prep' | 'agenda' | 'minutes' | 'decisions' | 'actions'>('prep');

  const meeting = cm.allWorkspaceMeetings.find((m) => m.id === meetingId);
  const participants = useMemo(
    () => cm.allParticipants.filter((p) => p.meetingId === meetingId),
    [cm.allParticipants, meetingId]
  );
  const attendance = useMemo(
    () => cm.allAttendance.filter((a) => a.meetingId === meetingId),
    [cm.allAttendance, meetingId]
  );
  const agendaItems = useMemo(
    () =>
      cm.allAgendaItems
        .filter((a) => a.meetingId === meetingId)
        .sort((a, b) => a.position - b.position),
    [cm.allAgendaItems, meetingId]
  );
  const prepItems = useMemo(
    () => cm.allPreparationItems.filter((p) => p.meetingId === meetingId),
    [cm.allPreparationItems, meetingId]
  );
  const discussions = useMemo(
    () => cm.allDiscussions.filter((d) => d.meetingId === meetingId),
    [cm.allDiscussions, meetingId]
  );
  const minutesList = useMemo(
    () =>
      cm.allMinutes
        .filter((m) => m.meetingId === meetingId)
        .sort((a, b) => b.versionNumber - a.versionNumber),
    [cm.allMinutes, meetingId]
  );
  const decisions = useMemo(
    () => cm.allDecisions.filter((d) => d.meetingId === meetingId),
    [cm.allDecisions, meetingId]
  );
  const votes = useMemo(
    () => cm.allVotes.filter((v) => v.meetingId === meetingId),
    [cm.allVotes, meetingId]
  );
  const actionItems = useMemo(
    () => cm.allActionItems.filter((a) => a.meetingId === meetingId),
    [cm.allActionItems, meetingId]
  );
  const auditEvents = useMemo(
    () => cm.mtgAuditEvents.filter((e) => e.meetingId === meetingId),
    [cm.mtgAuditEvents, meetingId]
  );

  // Reschedule state
  const initStart = meeting ? formatInstantInTimezone(meeting.scheduledStartAt, meeting.timezone) : null;
  const initEnd = meeting ? formatInstantInTimezone(meeting.scheduledEndAt, meeting.timezone) : null;
  const [reschDate, setReschDate] = useState(initStart?.dateIso ?? '2026-11-28');
  const [reschStartHm, setReschStartHm] = useState(initStart?.timeHm ?? '10:00');
  const [reschEndHm, setReschEndHm] = useState(initEnd?.timeHm ?? '11:00');
  const [reschLoc, setReschLoc] = useState(meeting?.location ?? '');

  // Add participant state
  const [partName, setPartName] = useState('');
  const [partRole, setPartRole] = useState<MeetingParticipantRole>('required');
  const [partVoter, setPartVoter] = useState(true);

  // Add prep state
  const [prepTitle, setPrepTitle] = useState('');
  const [prepOwner, setPrepOwner] = useState('');

  // Add agenda state
  const [agTitle, setAgTitle] = useState('');
  const [agMins, setAgMins] = useState('15');

  // Add discussion state
  const [discText, setDiscText] = useState('');
  const [discClass, setDiscClass] = useState<'discussion' | 'risk_note' | 'question' | 'follow_up_point'>('discussion');

  // Minutes draft state
  const latestMinutes = minutesList[0] ?? null;
  const [minSummary, setMinSummary] = useState(latestMinutes?.summary ?? '');
  const [minDiscussion, setMinDiscussion] = useState(latestMinutes?.discussionSummary ?? '');

  // Decision state
  const [decTitle, setDecTitle] = useState('');
  const [decDesc, setDecDesc] = useState('');
  const [decType, setDecType] = useState<MeetingDecision['decisionType']>('operational');
  const [decOwner, setDecOwner] = useState('');

  // Vote state
  const [voteTitle, setVoteTitle] = useState('');
  const [voteModel, setVoteModel] = useState<MeetingVoteModel>('yes_no_abstain');
  const [voteDecisionId, setVoteDecisionId] = useState('');
  const [ballotVoterByVote, setBallotVoterByVote] = useState<Record<string, string>>({});
  const [ballotOptByVote, setBallotOptByVote] = useState<Record<string, string>>({});
  const [voteErrorByVote, setVoteErrorByVote] = useState<Record<string, string>>({});

  // Action item state
  const [actTitle, setActTitle] = useState('');
  const [actOwner, setActOwner] = useState('');
  const [actDue, setActDue] = useState(addDaysToDateIso(cm.calSettings.demoClockIso.slice(0, 10), 5));
  const [actPriority, setActPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('high');
  const [crmOutcome, setCrmOutcome] = useState('خلاصه توافقات جلسه با کارفرما ثبت شد.');

  if (!meeting) {
    return (
      <PageSurface>
        <MeetingsNavHeader
          title="جلسه یافت نشد"
          subtitle="شناسه جلسه در فضای کاری فعال موجود نیست."
          simulatedRole={cm.simulatedRole}
          onChangeRole={cm.setSimulatedRole}
        />
        <OceanPanel>
          <p className="text-[13px] text-[var(--ocean-ink-muted)] mb-3">
            جلسه درخواستی یافت نشد یا متعلق به فضای کاری دیگری است.
          </p>
          <Link to="/meetings" className="text-[#2563EB] text-[13px] font-medium hover:underline">
            بازگشت به میز کار جلسات
          </Link>
        </OceanPanel>
      </PageSurface>
    );
  }

  // Strict Confidentiality Access Gate!
  const hasAccess = canAccessMeeting({
    meeting,
    actorUserId: cm.actorUserId,
    actorRole: cm.simulatedRole,
    participants,
  });

  if (!hasAccess) {
    return (
      <PageSurface>
        <MeetingsNavHeader
          title="دسترسی محدود به جلسه محرمانه"
          subtitle="سیاست محرمانگی جلسات HR و هیئت‌مدیره به صورت کامل اعمال می‌شود"
          simulatedRole={cm.simulatedRole}
          onChangeRole={cm.setSimulatedRole}
        />
        <OceanPanel>
          <div className="py-8 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-[16px] font-bold text-[var(--ocean-ink)]">
              دسترسی شما برای مشاهده این جلسه محرمانه مجاز نیست
            </h2>
            <p className="text-[13px] text-[var(--ocean-ink-muted)] max-w-lg">
              این جلسه با سطح محرمانگی{' '}
              <strong>
                {meeting.confidentiality === 'restricted_hr' ? 'محرمانه منابع انسانی (HR)' : 'محرمانه هیئت‌مدیره'}
              </strong>{' '}
              ثبت شده است. فقط نقش‌های مجاز یا شرکت‌کنندگان رسمی این جلسه امکان مشاهده دستور جلسه، مذاکرات و
              صورتجلسه آن را دارند.
            </p>
            <OceanButton variant="secondary" size="sm" onClick={() => navigate('/meetings')}>
              بازگشت به میز کار جلسات
            </OceanButton>
          </div>
        </OceanPanel>
      </PageSurface>
    );
  }

  const quorumPolicy = meeting.quorumPolicyId
    ? cm.quorumPolicies.find((q) => q.id === meeting.quorumPolicyId) ?? null
    : null;

  const quorumResult = evaluateMeetingQuorum({
    policy: quorumPolicy,
    participants,
    attendance,
  });

  const linkedReservations = cm.reservations.filter(
    (r) => r.meetingId === meeting.id || r.calendarEntryId === meeting.calendarEntryId
  );

  const schedStartFmt = formatInstantInTimezone(meeting.scheduledStartAt, meeting.timezone);
  const schedEndFmt = formatInstantInTimezone(meeting.scheduledEndAt, meeting.timezone);

  return (
    <PageSurface>
      <MeetingsNavHeader
        title={`${meeting.meetingNumber} — ${meeting.title}`}
        subtitle={meeting.purpose}
        simulatedRole={cm.simulatedRole}
        onChangeRole={cm.setSimulatedRole}
        actions={
          <Link
            to="/meetings/list"
            className="h-9 px-3 rounded-xl border border-[#D4DFF2] dark:border-slate-700 bg-[var(--ocean-surface)] text-[12.5px] font-medium inline-flex items-center gap-1"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>فهرست جلسات</span>
          </Link>
        }
      />

      {/* Lifecycle & Timing Banner */}
      <OceanPanel>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <OceanStatusBadge
                tone={
                  meeting.status === 'completed'
                    ? 'success'
                    : meeting.status === 'in_progress'
                      ? 'info'
                      : meeting.status === 'cancelled'
                        ? 'danger'
                        : 'warning'
                }
                label={MEETING_STATUS_LABELS[meeting.status]}
              />
              {quorumPolicy && (
                <OceanStatusBadge
                  tone={quorumResult.state === 'met' ? 'success' : quorumResult.state === 'not_met' ? 'danger' : 'neutral'}
                  label={
                    quorumResult.state === 'met'
                      ? `حدنصاب محقق (${toPersianDigits(quorumResult.presentPercent)}٪)`
                      : quorumResult.state === 'not_met'
                        ? 'حدنصاب محقق نشده'
                        : 'حدنصاب: منتظر ثبت حضور'
                  }
                />
              )}
              {meeting.confidentiality !== 'standard' && (
                <OceanStatusBadge
                  tone="danger"
                  label={meeting.confidentiality === 'restricted_hr' ? 'محرمانه HR' : 'محرمانه هیئت‌مدیره'}
                />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--ocean-ink-muted)]">
              <span>
                زمان‌بندی تقویم: <strong>{toPersianDigits(schedStartFmt.dateIso)}</strong> ({toPersianDigits(schedStartFmt.timeHm)} تا{' '}
                {toPersianDigits(schedEndFmt.timeHm)})
              </span>
              {meeting.actualStartAt && (
                <span className="text-emerald-700 dark:text-emerald-400">
                  شروع واقعی: {toPersianDigits(formatInstantInTimezone(meeting.actualStartAt, meeting.timezone).timeHm)}
                  {meeting.actualEndAt
                    ? ` · پایان واقعی: ${toPersianDigits(formatInstantInTimezone(meeting.actualEndAt, meeting.timezone).timeHm)}`
                    : ' (در حال برگزاری)'}
                </span>
              )}
              <span>مکان: {meeting.location}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(meeting.status === 'scheduled' || meeting.status === 'adjourned') && (
              <OceanButton
                size="xs"
                variant="primary"
                icon={<Play className="w-3.5 h-3.5" />}
                onClick={() => cm.transitionMeetingLifecycle(meeting.id, 'in_progress')}
              >
                شروع رسمی جلسه
              </OceanButton>
            )}
            {meeting.status === 'in_progress' && (
              <>
                <OceanButton
                  size="xs"
                  variant="secondary"
                  onClick={() => cm.transitionMeetingLifecycle(meeting.id, 'adjourned')}
                >
                  تنفس / تعویق موقت
                </OceanButton>
                <OceanButton
                  size="xs"
                  variant="primary"
                  icon={<Square className="w-3.5 h-3.5" />}
                  onClick={() => cm.transitionMeetingLifecycle(meeting.id, 'completed')}
                >
                  خاتمه جلسه
                </OceanButton>
              </>
            )}
            {meeting.status !== 'cancelled' && meeting.status !== 'completed' && meeting.status !== 'archived' && (
              <OceanButton
                size="xs"
                variant="ghost"
                onClick={() => cm.transitionMeetingLifecycle(meeting.id, 'cancelled')}
              >
                لغو جلسه
              </OceanButton>
            )}
          </div>
        </div>
      </OceanPanel>

      {/* Wrapped 5-Tab Workspace Navigation */}
      <OceanSegmentedTabs
        wrap
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
        tabs={[
          { id: 'prep', label: 'آماده‌سازی، زمان‌بندی و دعوت‌نامه‌ها', count: participants.length },
          { id: 'agenda', label: 'دستور جلسه، حضور واقعی و حدنصاب', count: agendaItems.length },
          { id: 'minutes', label: 'صورتجلسه نسخه‌بندی‌شده', count: minutesList.length },
          { id: 'decisions', label: 'مصوبات و رأی‌گیری رسمی', count: decisions.length + votes.length },
          { id: 'actions', label: 'اقدامات پیگیری، وظایف و CRM', count: actionItems.length },
        ]}
      />

      {/* ==================== TAB 1: PREP, CALENDAR RESCHEDULE & INVITATIONS ==================== */}
      {activeTab === 'prep' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-4">
            <OceanPanel
              title="شرکت‌کنندگان، نقش‌ها و وضعیت دعوت‌نامه"
              subtitle="پاسخ دعوت‌نامه (پذیرش/رد) کاملاً مستقل از ثبت حضور واقعی در روز جلسه ذخیره می‌شود"
            >
              <div className="space-y-2 mb-4">
                {participants.map((p) => (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[13px] text-[var(--ocean-ink)]">{p.displayName}</span>
                        <OceanStatusBadge tone="neutral" label={MEETING_ROLE_LABELS[p.role]} />
                        {p.isEligibleVoter && <OceanStatusBadge tone="info" label="واجد حق رأی" />}
                      </div>
                      <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        وضعیت دعوت‌نامه: {INVITATION_RESPONSE_LABELS[p.responseStatus]}
                      </div>
                    </div>
                    <div className="w-[165px]">
                      <OceanSelect
                        size="sm"
                        value={p.responseStatus}
                        onValueChange={(v) =>
                          cm.updateParticipantInvitationResponse(p.id, v as InvitationResponseStatus)
                        }
                        options={Object.entries(INVITATION_RESPONSE_LABELS).map(([k, l]) => ({
                          value: k,
                          label: l,
                        }))}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 border-t border-[var(--ocean-border-subtle)] items-end">
                <OceanField label="نام شرکت‌کننده جدید">
                  <OceanInput
                    value={partName}
                    onChange={(e) => setPartName(e.target.value)}
                    placeholder="نام کامل عضو یا مهمان"
                  />
                </OceanField>
                <OceanField label="نقش در جلسه">
                  <OceanSelect
                    size="sm"
                    value={partRole}
                    onValueChange={(v) => setPartRole(v as MeetingParticipantRole)}
                    options={Object.entries(MEETING_ROLE_LABELS).map(([k, l]) => ({ value: k, label: l }))}
                  />
                </OceanField>
                <div className="pb-2">
                  <Checkbox checked={partVoter} onChange={setPartVoter} label="واجد حق رأی رسمی" />
                </div>
                <div className="sm:col-span-3">
                  <OceanButton
                    size="xs"
                    variant="primary"
                    icon={<UserPlus className="w-3.5 h-3.5" />}
                    onClick={() => {
                      const res = cm.addMeetingParticipant({
                        meetingId: meeting.id,
                        displayName: partName,
                        role: partRole,
                        isEligibleVoter: partVoter,
                      });
                      if (res.ok) setPartName('');
                    }}
                  >
                    ارسال دعوت‌نامه به شرکت‌کننده
                  </OceanButton>
                </div>
              </div>
            </OceanPanel>

            <OceanPanel title="چک‌لیست آماده‌سازی پیش از جلسه">
              <div className="space-y-2 mb-3">
                {prepItems.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">موردی ثبت نشده است.</p>
                ) : (
                  prepItems.map((pr) => (
                    <div
                      key={pr.id}
                      className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2"
                    >
                      <Checkbox
                        checked={pr.completed}
                        onChange={() => cm.togglePreparationItem(pr.id)}
                        label={`${pr.title} (${pr.responsibleName})`}
                      />
                      <span className="text-[11px] text-[var(--ocean-ink-muted)]">{toPersianDigits(pr.dueAt)}</span>
                    </div>
                  ))
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <OceanInput
                  value={prepTitle}
                  onChange={(e) => setPrepTitle(e.target.value)}
                  placeholder="عنوان پیش‌نیاز..."
                />
                <OceanInput
                  value={prepOwner}
                  onChange={(e) => setPrepOwner(e.target.value)}
                  placeholder="مسئول آماده کردن..."
                />
                <OceanButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const res = cm.addPreparationItem(meeting.id, prepTitle, prepOwner, reschDate);
                    if (res.ok) {
                      setPrepTitle('');
                      setPrepOwner('');
                    }
                  }}
                >
                  افزودن پیش‌نیاز
                </OceanButton>
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <OceanPanel
              title="تغییر زمان جلسه در تقویم مرجع (CalendarEntry)"
              subtitle="تغییر زمان در اینجا مستقیماً رکورد تقویم و رزرو اتاق متصل را همگام و بررسی تداخل می‌کند"
            >
              <div className="space-y-3">
                <OceanField label="تاریخ جدید">
                  <OceanInput type="date" value={reschDate} onChange={(e) => setReschDate(e.target.value)} />
                </OceanField>
                <div className="grid grid-cols-2 gap-2">
                  <OceanField label="از ساعت">
                    <OceanInput
                      type="time"
                      value={reschStartHm}
                      onChange={(e) => setReschStartHm(e.target.value)}
                    />
                  </OceanField>
                  <OceanField label="تا ساعت">
                    <OceanInput type="time" value={reschEndHm} onChange={(e) => setReschEndHm(e.target.value)} />
                  </OceanField>
                </div>
                <OceanField label="محل برگزاری">
                  <OceanInput value={reschLoc} onChange={(e) => setReschLoc(e.target.value)} />
                </OceanField>
                <OceanButton
                  size="sm"
                  variant="primary"
                  icon={<CalendarIcon className="w-4 h-4" />}
                  onClick={() => {
                    const sIso = localDateTimeToUtcIso(reschDate, reschStartHm, meeting.timezone);
                    const eIso = localDateTimeToUtcIso(reschDate, reschEndHm, meeting.timezone);
                    cm.rescheduleMeeting(meeting.id, sIso, eIso, reschLoc);
                  }}
                >
                  ثبت زمان جدید و همگام‌سازی تقویم
                </OceanButton>
              </div>
            </OceanPanel>

            <OceanPanel title="اتاق / منابع رزروشده برای این جلسه">
              {linkedReservations.length === 0 ? (
                <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">
                  اتاق یا منبعی برای این جلسه رزرو نشده است. می‌توانید از بخش{' '}
                  <Link to="/calendar/resources" className="text-[#2563EB] hover:underline">
                    اتاق‌ها و منابع
                  </Link>{' '}
                  رزرو کنید.
                </p>
              ) : (
                <div className="space-y-2">
                  {linkedReservations.map((r) => {
                    const resObj = cm.resources.find((x) => x.id === r.resourceId);
                    return (
                      <div key={r.id} className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)]">
                        <div className="font-semibold text-[13px] text-[var(--ocean-ink)]">
                          {resObj?.name ?? r.resourceId}
                        </div>
                        <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">وضعیت: {r.status}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </OceanPanel>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: AGENDA, ACTUAL ATTENDANCE & LIVE QUORUM ==================== */}
      {activeTab === 'agenda' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-4">
            <OceanPanel title="دستور جلسه ساختارشده (Agenda Builder)">
              <div className="space-y-2 mb-4">
                {agendaItems.map((ag, idx) => (
                  <div
                    key={ag.id}
                    className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-[13px] text-[var(--ocean-ink)]">
                        {toPersianDigits(idx + 1)}. {ag.title}
                      </div>
                      <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        ارائه‌دهنده: {ag.ownerName} · زمان پیشنهادی: {toPersianDigits(ag.plannedDurationMinutes)} دقیقه
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <OceanButton
                        size="xs"
                        variant="ghost"
                        onClick={() => cm.reorderAgendaItem(meeting.id, ag.id, 'up')}
                        disabled={idx === 0}
                        aria-label="بالا"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </OceanButton>
                      <OceanButton
                        size="xs"
                        variant="ghost"
                        onClick={() => cm.reorderAgendaItem(meeting.id, ag.id, 'down')}
                        disabled={idx === agendaItems.length - 1}
                        aria-label="پایین"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </OceanButton>
                      <div className="w-[145px]">
                        <OceanSelect
                          size="sm"
                          value={ag.status}
                          onValueChange={(v) => cm.updateAgendaItemStatus(ag.id, v as AgendaItemStatus)}
                          options={Object.entries(AGENDA_STATUS_LABELS).map(([k, l]) => ({ value: k, label: l }))}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-3 border-t border-[var(--ocean-border-subtle)]">
                <div className="sm:col-span-2">
                  <OceanInput
                    value={agTitle}
                    onChange={(e) => setAgTitle(e.target.value)}
                    placeholder="عنوان بند جدید دستور جلسه..."
                  />
                </div>
                <OceanInput
                  type="number"
                  value={agMins}
                  onChange={(e) => setAgMins(e.target.value)}
                  placeholder="دقیقه"
                />
                <OceanButton
                  size="sm"
                  variant="primary"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => {
                    const res = cm.addAgendaItem({
                      meetingId: meeting.id,
                      title: agTitle,
                      plannedDurationMinutes: Number(agMins) || 15,
                    });
                    if (res.ok) setAgTitle('');
                  }}
                >
                  افزودن بند
                </OceanButton>
              </div>
            </OceanPanel>

            <OceanPanel
              title="ثبت مذاکرات و نکات کلیدی (جدا از مصوبات رسمی)"
              subtitle="مذاکرات و ریسک‌های مطرح‌شده در جلسه مستقل از مصوبات ثبت می‌شوند"
            >
              <div className="space-y-2 mb-3">
                {discussions.map((d) => (
                  <div key={d.id} className="p-2.5 rounded-xl bg-[#F8FAFF] dark:bg-slate-900/60 border border-[var(--ocean-border-subtle)]">
                    <div className="text-[12.5px] text-[var(--ocean-ink)]">{d.summary}</div>
                    <div className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
                      ثبت توسط {d.authorName} · {toPersianDigits(d.occurredAt.slice(11, 16))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <OceanTextarea
                  rows={2}
                  value={discText}
                  onChange={(e) => setDiscText(e.target.value)}
                  placeholder="خلاصه نکته، بحث یا ریسک مطرح‌شده..."
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="w-[180px]">
                    <OceanSelect
                      size="sm"
                      value={discClass}
                      onValueChange={(v) => setDiscClass(v as typeof discClass)}
                      options={[
                        { value: 'discussion', label: 'خلاصه مذاکره' },
                        { value: 'risk_note', label: 'نکته ریسک / مانع' },
                        { value: 'question', label: 'پرسش باز' },
                        { value: 'follow_up_point', label: 'نکته پیگیری' },
                      ]}
                    />
                  </div>
                  <OceanButton
                    size="xs"
                    variant="secondary"
                    icon={<MessageSquare className="w-3.5 h-3.5" />}
                    onClick={() => {
                      const res = cm.addDiscussionRecord({
                        meetingId: meeting.id,
                        agendaItemId: agendaItems[0]?.id ?? null,
                        summary: discText,
                        classification: discClass,
                      });
                      if (res.ok) setDiscText('');
                    }}
                  >
                    ثبت مذاکره
                  </OceanButton>
                </div>
              </div>
            </OceanPanel>
          </div>

          {/* Right Column: Actual Attendance + Live Quorum Evaluator */}
          <div className="lg:col-span-5 space-y-4">
            <OceanPanel
              title="ارزیابی زنده حدنصاب رسمی (Quorum)"
              subtitle="حدنصاب منحصراً از حضور واقعی ثبت‌شده محاسبه می‌شود و نه از پذیرش دعوت‌نامه"
            >
              <div
                className={`p-3.5 rounded-xl border space-y-1.5 ${
                  quorumResult.state === 'met'
                    ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : quorumResult.state === 'not_met'
                      ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                      : 'bg-slate-50 dark:bg-slate-900/60 border-[var(--ocean-border-subtle)] text-[var(--ocean-ink-secondary)]'
                }`}
              >
                <div className="font-bold text-[13.5px] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{quorumPolicy?.name ?? 'سیاست حدنصاب اختیاری'}</span>
                </div>
                <p className="text-[12.5px]">{quorumResult.summaryText}</p>
              </div>
            </OceanPanel>

            <OceanPanel title="برگه حضور و غیاب واقعی جلسه">
              <div className="space-y-2.5">
                {participants.map((p) => {
                  const attRec = attendance.find((a) => a.meetingParticipantId === p.id);
                  const currentStatus: MeetingAttendanceStatus = attRec?.attendanceStatus ?? 'not_recorded';
                  return (
                    <div
                      key={p.id}
                      className="p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-[13px] font-semibold text-[var(--ocean-ink)]">{p.displayName}</div>
                        <div className="text-[11px] text-[var(--ocean-ink-muted)]">
                          {MEETING_ROLE_LABELS[p.role]} · دعوت‌نامه: {INVITATION_RESPONSE_LABELS[p.responseStatus]}
                        </div>
                      </div>
                      <div className="w-[150px]">
                        <OceanSelect
                          size="sm"
                          value={currentStatus}
                          onValueChange={(v) =>
                            cm.recordMeetingAttendance(meeting.id, p.id, v as MeetingAttendanceStatus)
                          }
                          options={Object.entries(ATTENDANCE_STATUS_LABELS).map(([k, l]) => ({
                            value: k,
                            label: l,
                          }))}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: IMMUTABLE VERSIONED MINUTES ==================== */}
      {activeTab === 'minutes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7">
            <OceanPanel
              title={
                latestMinutes
                  ? `ویرایشگر صورتجلسه — نسخه v${toPersianDigits(latestMinutes.versionNumber)}`
                  : 'تدوین پیش‌نویس صورتجلسه (v1)'
              }
              subtitle="صورتجلسه منتشرشده هرگز بازنویسی نمی‌شود؛ برای اصلاح باید نسخه اصلاحی جدید (Revision) ایجاد کنید"
              actions={
                latestMinutes && (latestMinutes.status === 'published' || latestMinutes.status === 'approved') ? (
                  <OceanButton
                    size="xs"
                    variant="primary"
                    icon={<FilePlus className="w-3.5 h-3.5" />}
                    onClick={() => cm.createMinutesRevision(meeting.id)}
                  >
                    ایجاد نسخه اصلاحی v{toPersianDigits(latestMinutes.versionNumber + 1)}
                  </OceanButton>
                ) : null
              }
            >
              <div className="space-y-3">
                {latestMinutes && (
                  <div className="flex flex-wrap items-center gap-2">
                    <OceanStatusBadge
                      tone={
                        latestMinutes.status === 'published'
                          ? 'success'
                          : latestMinutes.status === 'changes_requested'
                            ? 'danger'
                            : 'info'
                      }
                      label={MINUTES_STATUS_LABELS[latestMinutes.status]}
                    />
                    {latestMinutes.workflowInstanceId && (
                      <OceanStatusBadge
                        tone="info"
                        label={`گردش‌کار تأیید متصل: ${latestMinutes.workflowInstanceId}`}
                      />
                    )}
                  </div>
                )}

                <OceanField label="خلاصه اجرایی صورتجلسه">
                  <OceanTextarea
                    rows={3}
                    value={minSummary}
                    disabled={latestMinutes?.status === 'published' || latestMinutes?.status === 'superseded'}
                    onChange={(e) => setMinSummary(e.target.value)}
                    placeholder="جمع‌بندی کلی، وضعیت حدنصاب و محورهای مصوب..."
                  />
                </OceanField>

                <OceanField label="شرح تفصیلی مذاکرات">
                  <OceanTextarea
                    rows={4}
                    value={minDiscussion}
                    disabled={latestMinutes?.status === 'published' || latestMinutes?.status === 'superseded'}
                    onChange={(e) => setMinDiscussion(e.target.value)}
                    placeholder="جزئیات مذاکرات بندهای دستور جلسه..."
                  />
                </OceanField>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {(!latestMinutes ||
                    latestMinutes.status === 'draft' ||
                    latestMinutes.status === 'changes_requested') && (
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        cm.saveDraftMinutes(
                          meeting.id,
                          minSummary,
                          minDiscussion,
                          latestMinutes?.id
                        )
                      }
                    >
                      ذخیره پیش‌نویس
                    </OceanButton>
                  )}

                  {latestMinutes &&
                    (latestMinutes.status === 'draft' || latestMinutes.status === 'changes_requested') && (
                      <OceanButton
                        size="sm"
                        variant="primary"
                        icon={<FileCheck className="w-4 h-4" />}
                        onClick={() => cm.transitionMinutesStatus(latestMinutes.id, 'submitted')}
                      >
                        ارسال برای تأیید (اتصال به Workflows)
                      </OceanButton>
                    )}

                  {latestMinutes && latestMinutes.status === 'submitted' && (
                    <>
                      <OceanButton
                        size="sm"
                        variant="primary"
                        onClick={() => cm.transitionMinutesStatus(latestMinutes.id, 'approved')}
                      >
                        تأیید صورتجلسه
                      </OceanButton>
                      <OceanButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          cm.transitionMinutesStatus(
                            latestMinutes.id,
                            'changes_requested',
                            'لطفاً بند بودجه را شفاف‌تر ذکر کنید.'
                          )
                        }
                      >
                        درخواست اصلاح
                      </OceanButton>
                    </>
                  )}

                  {latestMinutes && latestMinutes.status === 'approved' && (
                    <OceanButton
                      size="sm"
                      variant="primary"
                      onClick={() => cm.transitionMinutesStatus(latestMinutes.id, 'published')}
                    >
                      انتشار رسمی و قفل نسخه v{toPersianDigits(latestMinutes.versionNumber)}
                    </OceanButton>
                  )}
                </div>
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-5">
            <OceanPanel title={`تاریخچه تغییرناپذیر نسخه‌ها (${toPersianDigits(minutesList.length)})`}>
              {minutesList.length === 0 ? (
                <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">
                  هنوز صورتجلسه‌ای ثبت نشده است. با ذخیره پیش‌نویس، نسخه ۱ ایجاد می‌شود.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {minutesList.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[13px] text-[var(--ocean-ink)]">
                          نسخه v{toPersianDigits(m.versionNumber)}
                        </span>
                        <OceanStatusBadge
                          tone={
                            m.status === 'published'
                              ? 'success'
                              : m.status === 'superseded'
                                ? 'neutral'
                                : 'info'
                          }
                          label={MINUTES_STATUS_LABELS[m.status]}
                        />
                      </div>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)] line-clamp-2">{m.summary}</p>
                      <div className="text-[11px] text-[var(--ocean-ink-muted)]">
                        تهیه‌کننده: {m.preparedByName}
                        {m.publishedAt ? ` · انتشار: ${toPersianDigits(m.publishedAt.slice(0, 10))}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </OceanPanel>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: DECISIONS & FORMAL VOTING ==================== */}
      {activeTab === 'decisions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Decisions */}
          <div className="lg:col-span-6 space-y-4">
            <OceanPanel title={`مصوبات جلسه (${toPersianDigits(decisions.length)})`}>
              <div className="space-y-2.5 mb-4">
                {decisions.map((d) => (
                  <div key={d.id} className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[13px] text-[var(--ocean-ink)]">
                        {d.decisionNumber} — {d.title}
                      </span>
                      <OceanStatusBadge
                        tone={d.status === 'adopted' ? 'success' : d.status === 'rejected' ? 'danger' : 'warning'}
                        label={DECISION_STATUS_LABELS[d.status]}
                      />
                    </div>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)]">{d.description}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <OceanSelect
                        size="sm"
                        value={d.status}
                        onValueChange={(v) => cm.updateDecisionStatus(d.id, v as MeetingDecisionStatus)}
                        options={Object.entries(DECISION_STATUS_LABELS).map(([k, l]) => ({ value: k, label: l }))}
                      />
                      <OceanSelect
                        size="sm"
                        value={d.implementationStatus}
                        onValueChange={(v) =>
                          cm.updateDecisionImplementationStatus(d.id, v as DecisionImplementationStatus)
                        }
                        options={Object.entries(DECISION_IMPL_LABELS).map(([k, l]) => ({ value: k, label: l }))}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 pt-3 border-t border-[var(--ocean-border-subtle)]">
                <OceanInput
                  value={decTitle}
                  onChange={(e) => setDecTitle(e.target.value)}
                  placeholder="عنوان مصوبه جدید..."
                />
                <OceanTextarea
                  rows={2}
                  value={decDesc}
                  onChange={(e) => setDecDesc(e.target.value)}
                  placeholder="شرح دقیق مصوبه..."
                />
                <div className="grid grid-cols-2 gap-2">
                  <OceanSelect
                    size="sm"
                    value={decType}
                    onValueChange={(v) => setDecType(v as MeetingDecision['decisionType'])}
                    options={[
                      { value: 'operational', label: 'مصوبه عملیاتی' },
                      { value: 'budget', label: 'مصوبه بودجه‌ای' },
                      { value: 'policy', label: 'سیاست‌گذاری' },
                      { value: 'project_change', label: 'تغییر پروژه' },
                      { value: 'board_resolution', label: 'مصوبه هیئت‌مدیره' },
                    ]}
                  />
                  <OceanInput
                    value={decOwner}
                    onChange={(e) => setDecOwner(e.target.value)}
                    placeholder="مسئول اجرا..."
                  />
                </div>
                <OceanButton
                  size="xs"
                  variant="primary"
                  icon={<Gavel className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const res = cm.createMeetingDecision({
                      meetingId: meeting.id,
                      title: decTitle,
                      description: decDesc,
                      decisionType: decType,
                      responsibleName: decOwner,
                    });
                    if (res.ok) {
                      setDecTitle('');
                      setDecDesc('');
                      setDecOwner('');
                    }
                  }}
                >
                  ثبت مصوبه جدید
                </OceanButton>
              </div>
            </OceanPanel>
          </div>

          {/* Formal Voting */}
          <div className="lg:col-span-6 space-y-4">
            <OceanPanel
              title={`رأی‌گیری رسمی (${toPersianDigits(votes.length)})`}
              subtitle="کنترل واجدین حق رأی، مسدودسازی رأی تکراری و اعمال شرط حدنصاب هنگام بستن رأی‌گیری"
            >
              <div className="space-y-3 mb-4">
                {votes.map((v) => {
                  const evalRes = evaluateMeetingVote({ vote: v, participants, quorumResult });
                  const selectedVoter = ballotVoterByVote[v.id] ?? participants.find((p) => p.isEligibleVoter)?.id ?? '';
                  const selectedOpt = ballotOptByVote[v.id] ?? v.options[0]?.id ?? '';
                  return (
                    <div
                      key={v.id}
                      className="p-3.5 rounded-xl border border-[var(--ocean-border-subtle)] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[13.5px] text-[var(--ocean-ink)]">{v.title}</span>
                        <OceanStatusBadge
                          tone={v.status === 'open' ? 'info' : evalRes.adopted ? 'success' : 'danger'}
                          label={v.status === 'open' ? 'در حال رأی‌گیری' : evalRes.adopted ? 'تصویب شد' : 'تصویب نشد'}
                        />
                      </div>
                      <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        مدل: {VOTE_MODEL_LABELS[v.model]} · آرای ثبت‌شده: {toPersianDigits(evalRes.ballotsCast)} از{' '}
                        {toPersianDigits(evalRes.totalEligibleVoters)} واجد شرایط
                      </div>
                      <div className="p-2 rounded-lg bg-[#F8FAFF] dark:bg-slate-900/60 text-[12px]">
                        {evalRes.summaryText}
                      </div>

                      {v.status === 'open' && (
                        <div className="space-y-2 pt-1">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <OceanSelect
                              size="sm"
                              value={selectedVoter}
                              onValueChange={(val) =>
                                setBallotVoterByVote((prev) => ({ ...prev, [v.id]: val }))
                              }
                              options={participants.map((p) => ({
                                value: p.id,
                                label: `${p.displayName}${p.isEligibleVoter ? '' : ' (فاقد حق رأی)'}`,
                              }))}
                            />
                            <OceanSelect
                              size="sm"
                              value={selectedOpt}
                              onValueChange={(val) =>
                                setBallotOptByVote((prev) => ({ ...prev, [v.id]: val }))
                              }
                              options={v.options.map((o) => ({ value: o.id, label: o.label }))}
                            />
                          </div>
                          {voteErrorByVote[v.id] && (
                            <div className="text-[12px] text-rose-600 dark:text-rose-400">
                              {voteErrorByVote[v.id]}
                            </div>
                          )}
                          <div className="flex flex-wrap gap-2">
                            <OceanButton
                              size="xs"
                              variant="primary"
                              icon={<Vote className="w-3.5 h-3.5" />}
                              onClick={() => {
                                const res = cm.castVoteBallot(v.id, selectedVoter, selectedOpt);
                                setVoteErrorByVote((prev) => ({
                                  ...prev,
                                  [v.id]: res.ok ? '' : res.message,
                                }));
                              }}
                            >
                              ثبت رأی
                            </OceanButton>
                            <OceanButton
                              size="xs"
                              variant="secondary"
                              onClick={() => cm.closeVoteAndApplyOutcome(v.id)}
                            >
                              بستن رأی‌گیری و اعمال نتیجه
                            </OceanButton>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2.5 pt-3 border-t border-[var(--ocean-border-subtle)]">
                <OceanInput
                  value={voteTitle}
                  onChange={(e) => setVoteTitle(e.target.value)}
                  placeholder="عنوان رأی‌گیری رسمی جدید..."
                />
                <div className="grid grid-cols-2 gap-2">
                  <OceanSelect
                    size="sm"
                    value={voteModel}
                    onValueChange={(v) => setVoteModel(v as MeetingVoteModel)}
                    options={Object.entries(VOTE_MODEL_LABELS).map(([k, l]) => ({ value: k, label: l }))}
                  />
                  <OceanSelect
                    size="sm"
                    value={voteDecisionId}
                    onValueChange={setVoteDecisionId}
                    options={[
                      { value: '', label: 'بدون اتصال به مصوبه' },
                      ...decisions.map((d) => ({ value: d.id, label: `${d.decisionNumber}: ${d.title}` })),
                    ]}
                  />
                </div>
                <OceanButton
                  size="xs"
                  variant="primary"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const res = cm.createMeetingVote({
                      meetingId: meeting.id,
                      decisionId: voteDecisionId || null,
                      title: voteTitle,
                      model: voteModel,
                    });
                    if (res.ok) setVoteTitle('');
                  }}
                >
                  باز کردن رأی‌گیری جدید
                </OceanButton>
              </div>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* ==================== TAB 5: ACTION ITEMS, TASKS SYNC, CRM & FOLLOW-UP ==================== */}
      {activeTab === 'actions' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7">
              <OceanPanel
                title={`اقدامات پیگیری این جلسه (${toPersianDigits(actionItems.length)})`}
                subtitle="هر اقدام پیگیری را می‌توان با یک کلیک و به صورت یکتا (Idempotent) در ماژول وظایف ثبت و همگام‌سازی کرد"
              >
                <div className="space-y-2.5 mb-4">
                  {actionItems.map((act) => {
                    const linkedTask = act.taskId ? cm.pmTasks.find((t) => t.id === act.taskId) : null;
                    return (
                      <div
                        key={act.id}
                        className="p-3 rounded-xl border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[13px] text-[var(--ocean-ink)]">{act.title}</span>
                            <OceanStatusBadge
                              tone={act.status === 'completed' ? 'success' : 'warning'}
                              label={ACTION_ITEM_STATUS_LABELS[act.status]}
                            />
                            {linkedTask && (
                              <OceanStatusBadge tone="info" label={`وظیفه: ${linkedTask.code}`} />
                            )}
                          </div>
                          <div className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                            مسئول: {act.ownerName} · سررسید: {toPersianDigits(act.dueAt ?? '—')}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <div className="w-[140px]">
                            <OceanSelect
                              size="sm"
                              value={act.status}
                              onValueChange={(v) =>
                                cm.updateActionItemStatus(act.id, v as MeetingActionItemStatus)
                              }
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
                            {act.taskId ? 'همگام‌سازی Tasks' : 'ارسال به Tasks'}
                          </OceanButton>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-3 border-t border-[var(--ocean-border-subtle)]">
                  <div className="sm:col-span-2">
                    <OceanInput
                      value={actTitle}
                      onChange={(e) => setActTitle(e.target.value)}
                      placeholder="عنوان اقدام پیگیری جدید..."
                    />
                  </div>
                  <OceanInput
                    value={actOwner}
                    onChange={(e) => setActOwner(e.target.value)}
                    placeholder="مسئول اقدام..."
                  />
                  <OceanInput type="date" value={actDue} onChange={(e) => setActDue(e.target.value)} />
                  <div className="sm:col-span-2">
                    <OceanSelect
                      size="sm"
                      value={actPriority}
                      onValueChange={(v) => setActPriority(v as typeof actPriority)}
                      options={[
                        { value: 'low', label: 'اولویت پایین' },
                        { value: 'medium', label: 'اولویت متوسط' },
                        { value: 'high', label: 'اولویت بالا' },
                        { value: 'urgent', label: 'فوری' },
                      ]}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <OceanButton
                      size="sm"
                      variant="primary"
                      icon={<Plus className="w-4 h-4" />}
                      onClick={() => {
                        const res = cm.createActionItem({
                          meetingId: meeting.id,
                          title: actTitle,
                          ownerName: actOwner,
                          dueAt: actDue,
                          priority: actPriority,
                        });
                        if (res.ok) {
                          setActTitle('');
                          setActOwner('');
                        }
                      }}
                    >
                      ثبت اقدام پیگیری
                    </OceanButton>
                  </div>
                </div>
              </OceanPanel>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <OceanPanel title="اتصال خروجی جلسه به CRM و ایجاد جلسه پیگیری">
                <div className="space-y-3">
                  <OceanField label="خلاصه نتیجه برای ثبت در فعالیت CRM">
                    <OceanTextarea
                      rows={2}
                      value={crmOutcome}
                      onChange={(e) => setCrmOutcome(e.target.value)}
                    />
                  </OceanField>
                  <div className="flex flex-wrap gap-2">
                    <OceanButton
                      size="xs"
                      variant="secondary"
                      icon={<Link2 className="w-3.5 h-3.5" />}
                      onClick={() => cm.linkMeetingOutcomeToCrm(meeting.id, crmOutcome)}
                    >
                      {meeting.linkedCrmActivityId ? 'به‌روزرسانی فعالیت CRM' : 'ثبت نتیجه در CRM'}
                    </OceanButton>

                    <OceanButton
                      size="xs"
                      variant="primary"
                      icon={<CalendarIcon className="w-3.5 h-3.5" />}
                      onClick={() => {
                        const nextDate = addDaysToDateIso(schedStartFmt.dateIso, 7);
                        const startAt = localDateTimeToUtcIso(nextDate, schedStartFmt.timeHm, meeting.timezone);
                        const endAt = localDateTimeToUtcIso(nextDate, schedEndFmt.timeHm, meeting.timezone);
                        const openIds = actionItems
                          .filter((a) => a.status === 'open' || a.status === 'in_progress')
                          .map((a) => a.id);
                        const res = cm.createMeeting({
                          title: `پیگیری: ${meeting.title}`,
                          purpose: `پیگیری مصوبات و اقدامات باز جلسه ${meeting.meetingNumber}`,
                          meetingTypeId: meeting.meetingTypeId,
                          startAt,
                          endAt,
                          location: meeting.location,
                          previousMeetingId: meeting.id,
                          carryOverActionIds: openIds,
                          initialAgendaTitles: [
                            `بررسی وضعیت ${openIds.length} اقدام باز از ${meeting.meetingNumber}`,
                            'جمع‌بندی گام‌های بعدی',
                          ],
                        });
                        if (res.ok && res.id) navigate(`/meetings/${res.id}`);
                      }}
                    >
                      ایجاد جلسه پیگیری (با انتقال اقدامات باز)
                    </OceanButton>
                  </div>
                </div>
              </OceanPanel>

              <OceanPanel title={`تاریخچه ممیزی این جلسه (${toPersianDigits(auditEvents.length)})`}>
                <div className="space-y-2 max-h-[220px] overflow-y-auto">
                  {auditEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-2 rounded-lg border border-[var(--ocean-border-subtle)] text-[12px]"
                    >
                      <div className="text-[var(--ocean-ink)]">{ev.summary}</div>
                      <div className="text-[11px] text-[var(--ocean-ink-muted)]">
                        {ev.actorName} · {toPersianDigits(ev.createdAt.slice(0, 16).replace('T', ' '))}
                      </div>
                    </div>
                  ))}
                </div>
              </OceanPanel>
            </div>
          </div>
        </div>
      )}
    </PageSurface>
  );
};
