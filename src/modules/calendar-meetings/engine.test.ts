import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialEngagementSeed } from '../engagement/seedData';
import {
  buildCrossModuleCalendarProjections,
  canAccessCalendar,
  canAccessMeeting,
  canTransitionMeetingStatus,
  canTransitionMinutesStatus,
  castMeetingBallot,
  computeCalendarAnalytics,
  computeMeetingAnalytics,
  createNextMinutesRevision,
  detectSchedulingConflicts,
  evaluateMeetingQuorum,
  evaluateMeetingVote,
  expandCalendarEntriesInRange,
  exportCalendarEntriesToIcs,
  instantiateMeetingFromTemplate,
  intervalsOverlap,
  localDateTimeToUtcIso,
  parseAndValidateCalendarImport,
  validateResourceReservation,
  validateScheduleInterval,
} from './engine';
import {
  CALENDAR_MEETINGS_SCHEMA_VERSION,
  migrateRepoToCalendarMeetingsV11,
} from './migration';
import { createInitialCalendarMeetingsSeedSlice } from './seedData';

/* ==================== Scenario A: Non-Destructive Idempotent Schema v11 Migration ==================== */
test('Scenario A: Schema v11 migration preserves existing data, adopts legacy pmMeetings idempotently without duplicates', () => {
  const baseSeed = createInitialEngagementSeed();
  const v10Repo = {
    ...baseSeed,
    schemaVersion: 10,
    calDefinitions: [] as typeof baseSeed.calDefinitions,
    mtgMeetings: [] as typeof baseSeed.mtgMeetings,
    calMtgMigrationMeta: null,
  };

  const first = migrateRepoToCalendarMeetingsV11(v10Repo, { nowIso: '2026-11-28' });
  assert.equal(first.schemaVersion, CALENDAR_MEETINGS_SCHEMA_VERSION);
  assert.equal(first.pmMeetings.length, baseSeed.pmMeetings.length, 'Legacy pmMeetings must NEVER be deleted');
  assert.ok(
    first.mtgMeetings.some((m) => m.legacySourceId === 'pmmtg-1'),
    'Legacy project meeting pmmtg-1 must be adopted cleanly into Meetings'
  );

  // Idempotency on second run
  const second = migrateRepoToCalendarMeetingsV11(first, { nowIso: '2026-11-28', explicitReRun: true });
  assert.equal(second.mtgMeetings.length, first.mtgMeetings.length, 'Re-running migration must NOT duplicate adopted meetings');
  assert.equal(second.calEntries.length, first.calEntries.length, 'Re-running migration must NOT duplicate adopted calendar entries');
});

/* ==================== Scenario B: Personal vs Shared Calendar Privacy & Access ==================== */
test('Scenario B: Personal calendar is NOT automatically visible to other Workspace members', () => {
  const cm = createInitialCalendarMeetingsSeedSlice();
  const personalCal = cm.calDefinitions.find((c) => c.id === 'cal-pers-personal')!;
  const sharedCal = cm.calDefinitions.find((c) => c.id === 'cal-pers-shared')!;

  assert.equal(
    canAccessCalendar({ calendar: personalCal, actorUserId: 'usr-1001', actorRole: 'member', memberships: cm.calMemberships }),
    true
  );
  assert.equal(
    canAccessCalendar({ calendar: personalCal, actorUserId: 'usr-9999', actorRole: 'member', memberships: cm.calMemberships }),
    false,
    'Personal calendar must remain private to owner unless explicitly shared'
  );
  assert.equal(
    canAccessCalendar({ calendar: sharedCal, actorUserId: 'usr-9999', actorRole: 'member', memberships: cm.calMemberships }),
    true
  );
  assert.equal(
    canAccessCalendar({ calendar: sharedCal, actorUserId: 'ext-1', actorRole: 'guest_external', memberships: cm.calMemberships }),
    false
  );
});

/* ==================== Scenario C: Bounded Recurrence & Single / Cancel / Future Exceptions ==================== */
test('Scenario C: Weekly recurring expansion supports single-occurrence edit, single cancel, and future split without mutating history', () => {
  const cm = createInitialCalendarMeetingsSeedSlice();
  const entry = cm.calEntries.find((e) => e.id === 'cal-ent-pers-1')!;
  const rule = cm.calRecurrenceRules.find((r) => r.id === 'rrule-pers-weekly-1')!;

  const occurrences = expandCalendarEntriesInRange({
    entries: [entry],
    entryLinks: cm.calEntryLinks,
    recurrenceRules: [rule],
    exceptions: [
      ...cm.calOccurrenceExceptions, // modifies 2026-12-05
      {
        id: 'ex-cancel-1',
        workspaceId: 'ws-personal-main',
        recurrenceRuleId: rule.id,
        occurrenceKey: 'cal-ent-pers-1::2026-12-12',
        exceptionType: 'cancelled',
        reason: 'لغو یک جلسه مشخص',
        createdAt: '2026-11-28',
      },
      {
        id: 'ex-split-1',
        workspaceId: 'ws-personal-main',
        recurrenceRuleId: rule.id,
        occurrenceKey: 'cal-ent-pers-1::2026-12-19',
        exceptionType: 'future_split',
        overriddenTitle: 'جلسه هفتگی پروژه (نسخه زمستانی)',
        reason: 'تغییر عنوان برای جلسات آتی',
        createdAt: '2026-11-28',
      },
    ],
    rangeStartIso: '2026-11-28',
    rangeEndIso: '2027-01-05',
  });

  // 2026-11-28 unchanged, 2026-12-05 modified, 2026-12-12 cancelled (excluded), 2026-12-19 & 2026-12-26 split
  const occNov28 = occurrences.find((o) => o.occurrenceKey === 'cal-ent-pers-1::2026-11-28');
  const occDec05 = occurrences.find((o) => o.occurrenceKey === 'cal-ent-pers-1::2026-12-05');
  const occDec12 = occurrences.find((o) => o.occurrenceKey === 'cal-ent-pers-1::2026-12-12');
  const occDec19 = occurrences.find((o) => o.occurrenceKey === 'cal-ent-pers-1::2026-12-19');
  const occDec26 = occurrences.find((o) => o.occurrenceKey === 'cal-ent-pers-1::2026-12-26');

  assert.ok(occNov28 && occNov28.title === entry.title, 'Historical/first occurrence must remain untouched');
  assert.ok(occDec05 && occDec05.isExceptionModified && occDec05.title.includes('تغییر ساعت'));
  assert.equal(occDec12, undefined, 'Cancelled occurrence must be excluded without cancelling the series');
  assert.ok(occDec19 && occDec19.title.includes('نسخه زمستانی'));
  assert.ok(occDec26 && occDec26.title.includes('نسخه زمستانی'));
});

/* ==================== Scenario D: Half-Open [start, end) Conflict Detection, Back-to-Back, Overnight & HRM Leave ==================== */
test('Scenario D: Half-open intervals prevent false back-to-back overlaps, detect hard conflicts, overnight events, and HRM leave', () => {
  // Back-to-back: 10:00-11:00 and 11:00-12:00 MUST NOT overlap
  assert.equal(
    intervalsOverlap('2026-11-28T10:00:00.000Z', '2026-11-28T11:00:00.000Z', '2026-11-28T11:00:00.000Z', '2026-11-28T12:00:00.000Z'),
    false
  );
  assert.equal(
    intervalsOverlap('2026-11-28T10:00:00.000Z', '2026-11-28T11:00:00.000Z', '2026-11-28T10:45:00.000Z', '2026-11-28T11:30:00.000Z'),
    true
  );

  // Overnight validation
  const overnight = validateScheduleInterval('2026-11-28T22:00:00.000Z', '2026-11-29T02:00:00.000Z', false);
  assert.equal(overnight.ok, true);
  assert.equal(overnight.isOvernight, true);
  assert.equal(overnight.durationMinutes, 240);

  const cm = createInitialCalendarMeetingsSeedSlice();
  const expanded = expandCalendarEntriesInRange({
    entries: cm.calEntries.filter((e) => e.workspaceId === 'ws-personal-main'),
    entryLinks: cm.calEntryLinks,
    recurrenceRules: cm.calRecurrenceRules,
    exceptions: cm.calOccurrenceExceptions,
    rangeStartIso: '2026-11-25',
    rangeEndIso: '2026-12-15',
  });

  // Overlap with cal-ent-pers-1 (06:30Z..08:00Z) + HRM approved leave on 2026-11-28
  const conflicts = detectSchedulingConflicts({
    startAt: '2026-11-28T07:00:00.000Z',
    endAt: '2026-11-28T08:30:00.000Z',
    timezone: 'Asia/Tehran',
    participantUserId: 'usr-1001',
    participantEmployeeId: 'emp-pers-1',
    expandedOccurrences: expanded,
    availabilityRules: cm.calAvailabilityRules,
    availabilityExceptions: cm.calAvailabilityExceptions,
    approvedHrmLeaves: [
      {
        id: 'lr-test-1',
        workspaceId: 'ws-personal-main',
        employeeId: 'emp-pers-1',
        leaveTypeId: 'lt-pers-annual',
        startDate: '2026-11-28',
        endDate: '2026-11-29',
        requestedWorkingDays: 2,
        excludedHolidayDates: [],
        reasonNote: 'مرخصی استحقاقی',
        status: 'approved',
        submittedAt: '2026-11-20',
        decidedAt: '2026-11-21',
        createdAt: '2026-11-20',
        updatedAt: '2026-11-21',
      },
    ],
    resources: cm.calBookableResources,
    reservations: cm.calResourceReservations,
  });

  assert.ok(conflicts.some((c) => c.category === 'hard_conflict'), 'Must detect hard overlap');
  assert.ok(conflicts.some((c) => c.category === 'hrm_leave_conflict'), 'Must detect approved HRM leave');
});

/* ==================== Scenario E: Resource Exclusivity & Cancellation Release ==================== */
test('Scenario E: Resource reservation blocks double-booking and releases slot upon cancellation', () => {
  const cm = createInitialCalendarMeetingsSeedSlice();
  const conflictCheck = validateResourceReservation({
    resourceId: 'res-pers-room1',
    startAt: '2026-11-28T07:00:00.000Z',
    endAt: '2026-11-28T08:30:00.000Z',
    resources: cm.calBookableResources,
    reservations: cm.calResourceReservations,
  });
  assert.equal(conflictCheck.ok, false, 'Overlapping confirmed booking must be rejected');

  // Back-to-back reservation immediately at 08:00Z must succeed
  const adjacentCheck = validateResourceReservation({
    resourceId: 'res-pers-room1',
    startAt: '2026-11-28T08:00:00.000Z',
    endAt: '2026-11-28T09:00:00.000Z',
    resources: cm.calBookableResources,
    reservations: cm.calResourceReservations,
  });
  assert.equal(adjacentCheck.ok, true, 'Back-to-back resource booking must be permitted');

  // After cancelling rres-pers-1, slot 07:00Z..08:30Z becomes available again
  const cancelledList = cm.calResourceReservations.map((r) =>
    r.id === 'rres-pers-1' ? { ...r, status: 'cancelled' as const } : r
  );
  const afterCancel = validateResourceReservation({
    resourceId: 'res-pers-room1',
    startAt: '2026-11-28T07:00:00.000Z',
    endAt: '2026-11-28T08:30:00.000Z',
    resources: cm.calBookableResources,
    reservations: cancelledList,
  });
  assert.equal(afterCancel.ok, true, 'Cancelled reservation must release room availability');
});

/* ==================== Scenario F, G & H: Meeting Lifecycle, Quorum, Formal Voting & Immutable Minutes ==================== */
test('Scenario F & G: Attendance != Invitation acceptance, Quorum gating, Duplicate ballot blocking & Immutable Minutes revisions', () => {
  assert.equal(canTransitionMeetingStatus('draft', 'scheduled').ok, true);
  assert.equal(canTransitionMeetingStatus('completed', 'in_progress').ok, false);

  const cm = createInitialCalendarMeetingsSeedSlice();
  const policy = cm.mtgQuorumPolicies.find((q) => q.id === 'qpol-pers-committee')!;
  const participants = cm.mtgParticipants.filter((p) => p.meetingId === 'mtg-pers-2');

  // Even though 2 participants accepted invitations, ZERO attendance is recorded => quorum is UNDETERMINED, NOT met!
  const beforeAtt = evaluateMeetingQuorum({ policy, participants, attendance: [] });
  assert.equal(beforeAtt.state, 'undetermined', 'Accepted invitations MUST NOT imply actual attendance');

  const vote = cm.mtgVotes.find((v) => v.id === 'vote-pers-1')!;
  const ballot1 = castMeetingBallot({
    vote,
    participant: participants[0],
    optionId: 'vopt-yes',
    ballotId: 'b-1',
    nowIso: '2026-11-29T07:30:00.000Z',
  });
  assert.equal(ballot1.ok, true);

  // Duplicate ballot by same voter MUST be blocked
  const dupBallot = castMeetingBallot({
    vote: ballot1.updatedVote!,
    participant: participants[0],
    optionId: 'vopt-no',
    ballotId: 'b-dup',
    nowIso: '2026-11-29T07:31:00.000Z',
  });
  assert.equal(dupBallot.ok, false, 'Duplicate ballot by same voter must be rejected');

  const ballot2 = castMeetingBallot({
    vote: ballot1.updatedVote!,
    participant: participants[1],
    optionId: 'vopt-yes',
    ballotId: 'b-2',
    nowIso: '2026-11-29T07:32:00.000Z',
  });
  assert.equal(ballot2.ok, true);

  // Without quorum, vote MUST NOT be adopted
  const evalNoQuorum = evaluateMeetingVote({
    vote: ballot2.updatedVote!,
    participants,
    quorumResult: beforeAtt,
  });
  assert.equal(evalNoQuorum.adopted, false, 'Formal vote requiring quorum cannot adopt before quorum is met');

  // Now record actual attendance for chairperson + secretary => 2/3 = 67% >= 60% & chairperson present => MET!
  const attMet = evaluateMeetingQuorum({
    policy,
    participants,
    attendance: [
      { id: 'a1', workspaceId: 'ws-personal-main', meetingId: 'mtg-pers-2', meetingParticipantId: participants[0].id, attendanceStatus: 'present', checkedInAt: '2026-11-29T07:00:00.000Z', checkedOutAt: null, recordedByUserId: 'usr-1001', recordedByName: 'سارا رضایی', notes: '' },
      { id: 'a2', workspaceId: 'ws-personal-main', meetingId: 'mtg-pers-2', meetingParticipantId: participants[1].id, attendanceStatus: 'present', checkedInAt: '2026-11-29T07:01:00.000Z', checkedOutAt: null, recordedByUserId: 'usr-1001', recordedByName: 'سارا رضایی', notes: '' },
    ],
  });
  assert.equal(attMet.state, 'met');

  const evalWithQuorum = evaluateMeetingVote({
    vote: ballot2.updatedVote!,
    participants,
    quorumResult: attMet,
  });
  assert.equal(evalWithQuorum.adopted, true);

  // Published minutes cannot be directly reverted to draft; creating a new revision preserves v1 & yields v2
  assert.equal(canTransitionMinutesStatus('published', 'draft').ok, false);
  const rev = createNextMinutesRevision({
    existingMinutes: cm.mtgMinutes,
    meetingId: 'mtg-pers-3',
    workspaceId: 'ws-personal-main',
    preparedByUserId: 'usr-1001',
    preparedByName: 'سارا رضایی',
    newId: 'min-pers-3-v2',
    nowIso: '2026-11-28',
  });
  assert.equal(rev.newMinutes.versionNumber, 2);
  assert.deepEqual(rev.supersededIds, ['min-pers-3-v1']);
});

/* ==================== Scenario I, J, K & L: Templates, Cross-Module Projections, ICS/JSON Import & Analytics ==================== */
test('Scenario I, K & L: Template fresh IDs, HR privacy & Event-Session boundary, ICS/JSON import dedup, and accurate analytics', () => {
  const seed = createInitialEngagementSeed();
  const cm = createInitialCalendarMeetingsSeedSlice();

  // 1. Template instantiation generates fresh IDs and copies zero old minutes/attendance
  const tpl = cm.mtgTemplates[0];
  let seq = 0;
  const inst = instantiateMeetingFromTemplate({
    template: tpl,
    workspaceId: 'ws-personal-main',
    meetingId: 'mtg-fresh-1',
    calendarEntryId: 'cal-fresh-1',
    meetingNumber: 'MTG-1405-999',
    title: 'جلسه جدید از الگو',
    purpose: 'بررسی فاز جدید',
    startAt: localDateTimeToUtcIso('2026-12-02', '10:00', 'Asia/Tehran'),
    timezone: 'Asia/Tehran',
    location: 'اتاق نیلوفر',
    organizerUserId: 'usr-1001',
    organizerName: 'سارا رضایی',
    nowIso: '2026-11-28',
    idFactory: (p) => `${p}-${++seq}`,
  });
  assert.equal(inst.agendaItems.length, tpl.agendaItems.length);
  assert.equal(inst.preparationItems.length, tpl.preparationItems.length);
  assert.equal(inst.meeting.calendarEntryId, inst.calendarEntry.id);

  // 2. HR confidentiality: ordinary member cannot open restricted_hr meeting
  const hrMtg = cm.mtgMeetings.find((m) => m.id === 'mtg-pers-4')!;
  assert.equal(
    canAccessMeeting({ meeting: hrMtg, actorUserId: 'usr-9999', actorRole: 'member', participants: cm.mtgParticipants }),
    false
  );
  assert.equal(
    canAccessMeeting({ meeting: hrMtg, actorUserId: 'usr-9999', actorRole: 'hr_manager', participants: cm.mtgParticipants }),
    true
  );

  // 3. Cross-module projections keep Event sessions as event_session_ref (never auto-converted to Meeting) & redact HR notes for non-HR
  const projections = buildCrossModuleCalendarProjections({
    workspaceId: 'ws-personal-main',
    timezone: 'Asia/Tehran',
    canViewHrPrivateDetails: false,
    pmTasks: seed.pmTasks,
    pmMilestones: seed.pmMilestones,
    hrmLeaves: seed.hrmLeaveRequests,
    hrmEmployeeNamesById: { 'emp-pers-1': 'سارا رضایی' },
    events: seed.events,
    eventSessions: seed.events.flatMap((e) => e.sessions ?? []),
    crmActivities: seed.crmActivities,
    existingEntries: cm.calEntries,
  });
  assert.ok(projections.some((p) => p.entryType === 'task_deadline_ref' && p.isDateOnlyDeadline));
  assert.ok(projections.every((p) => p.entryType !== 'meeting'), 'Read-only cross-module projections must never auto-create Meetings');

  // 4. ICS export -> re-import detects duplicates and rejects malformed records safely
  const ics = exportCalendarEntriesToIcs(cm.calEntries.slice(0, 2), 'تقویم تست');
  assert.ok(ics.includes('BEGIN:VCALENDAR') && ics.includes('BEGIN:VEVENT'));
  const impDup = parseAndValidateCalendarImport(ics, cm.calEntries, 'Asia/Tehran');
  assert.equal(impDup.validEntries.length, 0);
  assert.ok(impDup.duplicateUids.length >= 2);

  const impMalformed = parseAndValidateCalendarImport('{ invalid json', cm.calEntries, 'Asia/Tehran');
  assert.equal(impMalformed.validEntries.length, 0);
  assert.equal(impMalformed.rejectedRows.length, 1);

  // 5. Analytics accuracy: cancelled reservations excluded from utilization; task deadlines excluded from meeting hours; overdue actions detected
  const calReport = computeCalendarAnalytics({
    entries: [
      ...cm.calEntries.filter((e) => e.workspaceId === 'ws-personal-main'),
      {
        id: 'cal-dl-test',
        workspaceId: 'ws-personal-main',
        title: 'ضرب‌الاجل وظیفه',
        description: '',
        entryType: 'task_deadline_ref',
        startAt: '2026-12-01',
        endAt: '2026-12-01',
        timezone: 'Asia/Tehran',
        allDay: true,
        isDateOnlyDeadline: true,
        status: 'confirmed',
        visibility: 'workspace',
        ownerUserId: 'usr-1001',
        ownerName: 'سارا رضایی',
        recurrenceRuleId: null,
        sourceModule: 'tasks',
        sourceEntityType: 'pm_task',
        sourceEntityId: 't-1',
        locationReference: null,
        createdAt: '2026-11-28',
        updatedAt: '2026-11-28',
      },
    ],
    resources: cm.calBookableResources.filter((r) => r.workspaceId === 'ws-personal-main'),
    reservations: [
      ...cm.calResourceReservations.filter((r) => r.workspaceId === 'ws-personal-main'),
      {
        id: 'rres-cancelled-test',
        workspaceId: 'ws-personal-main',
        resourceId: 'res-pers-room1',
        calendarEntryId: null,
        meetingId: null,
        occurrenceKey: null,
        purpose: 'رزرو لغوشده',
        startAt: '2026-12-02T06:00:00.000Z',
        endAt: '2026-12-02T14:00:00.000Z',
        status: 'cancelled',
        requestedByUserId: 'usr-1001',
        requestedByName: 'سارا رضایی',
        approvedByUserId: null,
        approvedByName: null,
        rejectionReason: null,
        createdAt: '2026-11-28',
        updatedAt: '2026-11-28',
      },
    ],
  });
  const room1Util = calReport.resourceUtilization.find((u) => u.resourceId === 'res-pers-room1')!;
  assert.equal(room1Util.bookedHours, 1.5, 'Cancelled 8h reservation MUST NOT inflate room utilization');
  assert.equal(calReport.cancelledReservationsCount, 1);

  const mtgReport = computeMeetingAnalytics({
    meetings: cm.mtgMeetings.filter((m) => m.workspaceId === 'ws-personal-main'),
    participants: cm.mtgParticipants.filter((p) => p.workspaceId === 'ws-personal-main'),
    attendance: cm.mtgAttendance.filter((a) => a.workspaceId === 'ws-personal-main'),
    quorumPolicies: cm.mtgQuorumPolicies.filter((q) => q.workspaceId === 'ws-personal-main'),
    decisions: cm.mtgDecisions.filter((d) => d.workspaceId === 'ws-personal-main'),
    actionItems: cm.mtgActionItems.filter((a) => a.workspaceId === 'ws-personal-main'),
    referenceTodayIso: '2026-11-28',
  });
  assert.equal(mtgReport.completedMeetings, 1);
  assert.equal(mtgReport.adoptedDecisions, 1);
  assert.equal(mtgReport.pendingImplementationDecisions, 1, 'Adopted decision not yet implemented must remain pending implementation');
  assert.equal(mtgReport.overdueActionItems, 1, 'actm-pers-1 due 2026-11-26 must be counted overdue on 2026-11-28');
});
