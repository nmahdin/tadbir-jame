import { useCallback, useMemo, useState } from 'react';
import { useTadbir } from '../../core/context/TadbirContext';
import { useEngagement } from '../engagement/EngagementContext';
import { useWorkflows } from '../workflows/useWorkflows';
import type { PmTask } from '../projects/types';
import type { CRMActivity } from '../crm/types';
import {
  addDaysToDateIso,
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
  evaluateDueReminders,
  evaluateMeetingQuorum,
  evaluateMeetingVote,
  expandCalendarEntriesInRange,
  exportCalendarEntriesToIcs,
  instantiateMeetingFromTemplate,
  parseAndValidateCalendarImport,
  parseInstantMs,
  validateResourceReservation,
  validateScheduleInterval,
  type CalMtgSimulatedRole,
  type ExpandedCalendarOccurrence,
} from './engine';
import { createCalendarMeetingsBackupJson, migrateRepoToCalendarMeetingsV11 } from './migration';
import type {
  AgendaItemStatus,
  AvailabilityException,
  AvailabilityRule,
  BookableResource,
  BookableResourceStatus,
  BookableResourceType,
  CalendarAuditEvent,
  CalendarCategoryType,
  CalendarDefinition,
  CalendarEntry,
  CalendarEntryStatus,
  CalendarEntryType,
  CalendarEntryVisibility,
  CalendarInvitation,
  CalendarMemberRole,
  CalendarOccurrenceException,
  CalendarRecurrenceRule,
  CalendarReminder,
  CalendarSettingsConfig,
  CalendarVisibilityPolicy,
  DecisionImplementationStatus,
  InvitationResponseStatus,
  Meeting,
  MeetingActionItem,
  MeetingActionItemStatus,
  MeetingAgendaItem,
  MeetingAttendance,
  MeetingAttendanceStatus,
  MeetingAuditEvent,
  MeetingCategoryKey,
  MeetingConfidentiality,
  MeetingDecision,
  MeetingDecisionStatus,
  MeetingDiscussionRecord,
  MeetingLifecycleStatus,
  MeetingMinutes,
  MeetingMinutesStatus,
  MeetingParticipant,
  MeetingParticipantRole,
  MeetingPreparationItem,
  MeetingQuorumPolicy,
  MeetingSeries,
  MeetingSettingsConfig,
  MeetingTemplate,
  MeetingType,
  MeetingVote,
  MeetingVoteModel,
  MeetingVoteOption,
  OccurrenceExceptionType,
  RecurrenceFrequency,
  ResourceReservation,
} from './types';

export interface CalMtgOutcome {
  ok: boolean;
  message: string;
  id?: string;
}

const ROLE_SIM_STORAGE_KEY = 'tadbir_cal_mtg_role_sim_v1';

export const CAL_MTG_ROLE_LABELS: Record<CalMtgSimulatedRole, string> = {
  workspace_admin: 'مدیر فضای کاری (دسترسی کامل)',
  manager: 'مدیر / عضو هیئت‌مدیره',
  hr_manager: 'مدیر منابع انسانی (دسترسی محرمانه HR)',
  member: 'عضو عادی فضای کاری',
  guest_external: 'مهمان بیرونی (دسترسی محدود دعوت‌نامه)',
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function loadSimulatedRole(): CalMtgSimulatedRole {
  try {
    const raw = window.localStorage.getItem(ROLE_SIM_STORAGE_KEY);
    if (
      raw === 'workspace_admin' ||
      raw === 'manager' ||
      raw === 'hr_manager' ||
      raw === 'member' ||
      raw === 'guest_external'
    ) {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'workspace_admin';
}

const DEFAULT_CAL_SETTINGS: Omit<CalendarSettingsConfig, 'workspaceId'> = {
  defaultTimezone: 'Asia/Tehran',
  dstPolicy: 'shift_forward',
  treatTentativeAsConflict: false,
  defaultWorkingDays: [6, 0, 1, 2, 3],
  defaultWorkStart: '09:00',
  defaultWorkEnd: '17:30',
  maxRecurrenceExpansionDays: 120,
  demoClockIso: '2026-11-28T09:00:00.000Z',
};

const DEFAULT_MTG_SETTINGS: Omit<MeetingSettingsConfig, 'workspaceId'> = {
  meetingNumberPrefix: 'MTG',
  nextMeetingSequence: 10,
  decisionNumberPrefix: 'DEC',
  nextDecisionSequence: 10,
  requireWorkflowForFormalMinutes: true,
  countDeclinedAsAbsent: false,
  defaultTimezone: 'Asia/Tehran',
};

export function useCalendarMeetings() {
  const { user, pushToast } = useTadbir();
  const { repo, updateRepo, activeWorkspaceId } = useEngagement();
  const { emitCrossModuleTrigger } = useWorkflows();

  const [simulatedRole, setSimulatedRoleState] = useState<CalMtgSimulatedRole>(loadSimulatedRole);

  const setSimulatedRole = useCallback((role: CalMtgSimulatedRole) => {
    setSimulatedRoleState(role);
    try {
      window.localStorage.setItem(ROLE_SIM_STORAGE_KEY, role);
    } catch {
      // ignore
    }
  }, []);

  const actorUserId = simulatedRole === 'guest_external' ? 'guest-ext-demo' : user?.id || 'usr-1001';
  const actorName =
    simulatedRole === 'guest_external'
      ? 'مهمان بیرونی (نمایش محدود)'
      : user?.fullName || 'سارا رضایی';

  const canManageAdmin = simulatedRole === 'workspace_admin' || simulatedRole === 'manager';
  const canViewHrPrivate = simulatedRole === 'workspace_admin' || simulatedRole === 'hr_manager';

  const calSettings: CalendarSettingsConfig = useMemo(
    () =>
      repo.calSettingsByWorkspace?.[activeWorkspaceId] ?? {
        workspaceId: activeWorkspaceId,
        ...DEFAULT_CAL_SETTINGS,
      },
    [repo.calSettingsByWorkspace, activeWorkspaceId]
  );

  const mtgSettings: MeetingSettingsConfig = useMemo(
    () =>
      repo.mtgSettingsByWorkspace?.[activeWorkspaceId] ?? {
        workspaceId: activeWorkspaceId,
        ...DEFAULT_MTG_SETTINGS,
      },
    [repo.mtgSettingsByWorkspace, activeWorkspaceId]
  );

  /* ==================== Workspace-Scoped Calendar Selectors ==================== */

  const allWorkspaceCalendars = useMemo(
    () => (repo.calDefinitions ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.calDefinitions, activeWorkspaceId]
  );

  const memberships = useMemo(
    () => (repo.calMemberships ?? []).filter((m) => m.workspaceId === activeWorkspaceId),
    [repo.calMemberships, activeWorkspaceId]
  );

  const visibleCalendars = useMemo(
    () =>
      allWorkspaceCalendars.filter((calendar) =>
        canAccessCalendar({
          calendar,
          actorUserId,
          actorRole: simulatedRole,
          memberships,
        })
      ),
    [allWorkspaceCalendars, actorUserId, simulatedRole, memberships]
  );

  const entries = useMemo(
    () => (repo.calEntries ?? []).filter((e) => e.workspaceId === activeWorkspaceId),
    [repo.calEntries, activeWorkspaceId]
  );

  const entryLinks = useMemo(
    () => (repo.calEntryLinks ?? []).filter((l) => l.workspaceId === activeWorkspaceId),
    [repo.calEntryLinks, activeWorkspaceId]
  );

  const recurrenceRules = useMemo(
    () => (repo.calRecurrenceRules ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.calRecurrenceRules, activeWorkspaceId]
  );

  const occurrenceExceptions = useMemo(
    () => (repo.calOccurrenceExceptions ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.calOccurrenceExceptions, activeWorkspaceId]
  );

  const calendarInvitations = useMemo(
    () => (repo.calInvitations ?? []).filter((i) => i.workspaceId === activeWorkspaceId),
    [repo.calInvitations, activeWorkspaceId]
  );

  const reminders = useMemo(
    () => (repo.calReminders ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.calReminders, activeWorkspaceId]
  );

  const availabilityRules = useMemo(
    () => (repo.calAvailabilityRules ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.calAvailabilityRules, activeWorkspaceId]
  );

  const availabilityExceptions = useMemo(
    () => (repo.calAvailabilityExceptions ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.calAvailabilityExceptions, activeWorkspaceId]
  );

  const resources = useMemo(
    () => (repo.calBookableResources ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.calBookableResources, activeWorkspaceId]
  );

  const reservations = useMemo(
    () => (repo.calResourceReservations ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.calResourceReservations, activeWorkspaceId]
  );

  const calAuditEvents = useMemo(
    () =>
      (repo.calAuditEvents ?? [])
        .filter((e) => e.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [repo.calAuditEvents, activeWorkspaceId]
  );

  /* ==================== Live Cross-Module Calendar Projections ==================== */

  const workspaceEmployees = useMemo(
    () => (repo.hrmEmployees ?? []).filter((e) => e.workspaceId === activeWorkspaceId),
    [repo.hrmEmployees, activeWorkspaceId]
  );

  const workspaceApprovedLeaves = useMemo(
    () =>
      (repo.hrmLeaveRequests ?? []).filter(
        (l) => l.workspaceId === activeWorkspaceId && l.status === 'approved'
      ),
    [repo.hrmLeaveRequests, activeWorkspaceId]
  );

  const crossModuleProjections = useMemo(() => {
    const empNamesById: Record<string, string> = {};
    for (const emp of workspaceEmployees) {
      empNamesById[emp.id] = `${emp.firstName} ${emp.lastName}`.trim();
    }
    const wsEvents = (repo.events ?? []).filter((ev) => ev.workspaceId === activeWorkspaceId);
    const wsSessions = wsEvents.flatMap((ev) => ev.sessions ?? []);
    return buildCrossModuleCalendarProjections({
      workspaceId: activeWorkspaceId,
      timezone: calSettings.defaultTimezone,
      canViewHrPrivateDetails: canViewHrPrivate,
      pmTasks: repo.pmTasks ?? [],
      pmMilestones: repo.pmMilestones ?? [],
      hrmLeaves: repo.hrmLeaveRequests ?? [],
      hrmEmployeeNamesById: empNamesById,
      events: wsEvents,
      eventSessions: wsSessions,
      crmActivities: repo.crmActivities ?? [],
      existingEntries: entries,
      goals: repo.ghGoals ?? [],
      goalMilestones: repo.ghGoalMilestones ?? [],
      habits: repo.ghHabits ?? [],
      habitReminders: repo.ghHabitReminders ?? [],
      contentItems: repo.koContentItems ?? [],
      contentPublicationPlans: repo.koContentPublicationPlans ?? [],
      contentChannels: repo.koContentChannels ?? [],
      opsRecords: repo.opsRecords ?? [],
      canViewRestrictedOps: canManageAdmin,
      viewerUserId: actorUserId,
    });
  }, [
    activeWorkspaceId,
    calSettings.defaultTimezone,
    canViewHrPrivate,
    canManageAdmin,
    workspaceEmployees,
    repo.pmTasks,
    repo.pmMilestones,
    repo.hrmLeaveRequests,
    repo.events,
    repo.crmActivities,
    repo.ghGoals,
    repo.ghGoalMilestones,
    repo.ghHabits,
    repo.ghHabitReminders,
    repo.koContentItems,
    repo.koContentPublicationPlans,
    repo.koContentChannels,
    repo.opsRecords,
    actorUserId,
    entries,
  ]);

  const getExpandedOccurrences = useCallback(
    (rangeStartIso: string, rangeEndIso: string, includeProjections = true): ExpandedCalendarOccurrence[] => {
      const expanded = expandCalendarEntriesInRange({
        entries,
        entryLinks,
        recurrenceRules,
        exceptions: occurrenceExceptions,
        rangeStartIso,
        rangeEndIso,
        dstPolicy: calSettings.dstPolicy,
      });
      if (!includeProjections) return expanded;
      const startMs = parseInstantMs(`${rangeStartIso.slice(0, 10)}T00:00:00.000Z`);
      const endMs = parseInstantMs(`${rangeEndIso.slice(0, 10)}T23:59:59.999Z`);
      const filteredProj = crossModuleProjections.filter((p) => {
        const sMs = parseInstantMs(p.startAt);
        const eMs = p.allDay
          ? parseInstantMs(`${p.endAt.slice(0, 10)}T23:59:59.999Z`)
          : parseInstantMs(p.endAt);
        return Number.isFinite(sMs) && Number.isFinite(eMs) && sMs <= endMs && eMs >= startMs;
      });
      return [...expanded, ...filteredProj].sort(
        (a, b) => parseInstantMs(a.startAt) - parseInstantMs(b.startAt)
      );
    },
    [entries, entryLinks, recurrenceRules, occurrenceExceptions, calSettings.dstPolicy, crossModuleProjections]
  );

  /* ==================== Workspace-Scoped Meetings Selectors ==================== */

  const quorumPolicies = useMemo(
    () => (repo.mtgQuorumPolicies ?? []).filter((q) => q.workspaceId === activeWorkspaceId),
    [repo.mtgQuorumPolicies, activeWorkspaceId]
  );

  const meetingTypes = useMemo(
    () => (repo.mtgTypes ?? []).filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.mtgTypes, activeWorkspaceId]
  );

  const meetingTemplates = useMemo(
    () => (repo.mtgTemplates ?? []).filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.mtgTemplates, activeWorkspaceId]
  );

  const meetingSeries = useMemo(
    () => (repo.mtgSeries ?? []).filter((s) => s.workspaceId === activeWorkspaceId),
    [repo.mtgSeries, activeWorkspaceId]
  );

  const allWorkspaceMeetings = useMemo(
    () => (repo.mtgMeetings ?? []).filter((m) => m.workspaceId === activeWorkspaceId),
    [repo.mtgMeetings, activeWorkspaceId]
  );

  const allParticipants = useMemo(
    () => (repo.mtgParticipants ?? []).filter((p) => p.workspaceId === activeWorkspaceId),
    [repo.mtgParticipants, activeWorkspaceId]
  );

  const visibleMeetings = useMemo(
    () =>
      allWorkspaceMeetings.filter((meeting) =>
        canAccessMeeting({
          meeting,
          actorUserId,
          actorRole: simulatedRole,
          participants: allParticipants,
        })
      ),
    [allWorkspaceMeetings, actorUserId, simulatedRole, allParticipants]
  );

  const allAttendance = useMemo(
    () => (repo.mtgAttendance ?? []).filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.mtgAttendance, activeWorkspaceId]
  );

  const allAgendaItems = useMemo(
    () => (repo.mtgAgendaItems ?? []).filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.mtgAgendaItems, activeWorkspaceId]
  );

  const allPreparationItems = useMemo(
    () => (repo.mtgPreparationItems ?? []).filter((p) => p.workspaceId === activeWorkspaceId),
    [repo.mtgPreparationItems, activeWorkspaceId]
  );

  const allDiscussions = useMemo(
    () => (repo.mtgDiscussions ?? []).filter((d) => d.workspaceId === activeWorkspaceId),
    [repo.mtgDiscussions, activeWorkspaceId]
  );

  const allMinutes = useMemo(
    () => (repo.mtgMinutes ?? []).filter((m) => m.workspaceId === activeWorkspaceId),
    [repo.mtgMinutes, activeWorkspaceId]
  );

  const allDecisions = useMemo(
    () => (repo.mtgDecisions ?? []).filter((d) => d.workspaceId === activeWorkspaceId),
    [repo.mtgDecisions, activeWorkspaceId]
  );

  const allVotes = useMemo(
    () => (repo.mtgVotes ?? []).filter((v) => v.workspaceId === activeWorkspaceId),
    [repo.mtgVotes, activeWorkspaceId]
  );

  const allActionItems = useMemo(
    () => (repo.mtgActionItems ?? []).filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.mtgActionItems, activeWorkspaceId]
  );

  const mtgAuditEvents = useMemo(
    () =>
      (repo.mtgAuditEvents ?? [])
        .filter((e) => e.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [repo.mtgAuditEvents, activeWorkspaceId]
  );

  /* ==================== Derived Analytics ==================== */

  const calendarAnalytics = useMemo(
    () =>
      computeCalendarAnalytics({
        entries,
        resources,
        reservations,
      }),
    [entries, resources, reservations]
  );

  const meetingAnalytics = useMemo(
    () =>
      computeMeetingAnalytics({
        meetings: visibleMeetings,
        participants: allParticipants,
        attendance: allAttendance,
        quorumPolicies,
        decisions: allDecisions,
        actionItems: allActionItems,
        referenceTodayIso: calSettings.demoClockIso.slice(0, 10),
        countDeclinedAsAbsent: mtgSettings.countDeclinedAsAbsent,
      }),
    [
      visibleMeetings,
      allParticipants,
      allAttendance,
      quorumPolicies,
      allDecisions,
      allActionItems,
      calSettings.demoClockIso,
      mtgSettings.countDeclinedAsAbsent,
    ]
  );

  const dueReminders = useMemo(
    () => evaluateDueReminders(reminders, calSettings.demoClockIso),
    [reminders, calSettings.demoClockIso]
  );

  /* ==================== Audit Helpers ==================== */

  const appendCalAudit = (
    prev: CalendarAuditEvent[],
    entityType: CalendarAuditEvent['entityType'],
    entityId: string,
    action: string,
    summary: string
  ): CalendarAuditEvent[] => [
    {
      id: makeId('caud'),
      workspaceId: activeWorkspaceId,
      entityType,
      entityId,
      action,
      actorName,
      summary,
      createdAt: nowIso(),
    },
    ...prev,
  ];

  const appendMtgAudit = (
    prev: MeetingAuditEvent[],
    meetingId: string | null,
    entityType: MeetingAuditEvent['entityType'],
    entityId: string,
    action: string,
    summary: string
  ): MeetingAuditEvent[] => [
    {
      id: makeId('maud'),
      workspaceId: activeWorkspaceId,
      meetingId,
      entityType,
      entityId,
      action,
      actorName,
      summary,
      createdAt: nowIso(),
    },
    ...prev,
  ];

  /* ==================== CALENDAR MUTATIONS ==================== */

  const createCalendar = useCallback(
    (input: {
      name: string;
      description: string;
      colorHex: string;
      calendarType: CalendarCategoryType;
      visibilityPolicy: CalendarVisibilityPolicy;
      timezone?: string;
    }): CalMtgOutcome => {
      if (!input.name.trim()) return { ok: false, message: 'نام تقویم الزامی است.' };
      const id = makeId('caldef');
      const now = nowIso();
      const cal: CalendarDefinition = {
        id,
        workspaceId: activeWorkspaceId,
        name: input.name.trim(),
        description: input.description.trim(),
        colorHex: input.colorHex || '#0ea5e9',
        calendarType: input.calendarType,
        ownerUserId: actorUserId,
        ownerName: actorName,
        relatedEntityType: null,
        relatedEntityId: null,
        timezone: input.timezone || calSettings.defaultTimezone,
        status: 'active',
        visibilityPolicy: input.visibilityPolicy,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      };
      updateRepo((prev) => ({
        ...prev,
        calDefinitions: [...(prev.calDefinitions ?? []), cal],
        calMemberships: [
          ...(prev.calMemberships ?? []),
          {
            id: makeId('cmem'),
            workspaceId: activeWorkspaceId,
            calendarId: id,
            userId: actorUserId,
            userName: actorName,
            role: 'owner',
            addedAt: now,
          },
        ],
        calAuditEvents: appendCalAudit(
          prev.calAuditEvents ?? [],
          'calendar',
          id,
          'calendar_created',
          `تقویم «${cal.name}» ایجاد شد.`
        ),
      }));
      pushToast({ tone: 'success', title: 'تقویم ایجاد شد', description: cal.name });
      return { ok: true, message: 'تقویم جدید ثبت شد.', id };
    },
    [activeWorkspaceId, actorUserId, actorName, calSettings.defaultTimezone, updateRepo, pushToast]
  );

  const archiveCalendar = useCallback(
    (calendarId: string): CalMtgOutcome => {
      const target = allWorkspaceCalendars.find((c) => c.id === calendarId);
      if (!target) return { ok: false, message: 'تقویم یافت نشد.' };
      const nextStatus = target.status === 'archived' ? 'active' : 'archived';
      updateRepo((prev) => ({
        ...prev,
        calDefinitions: (prev.calDefinitions ?? []).map((c) =>
          c.id === calendarId
            ? {
                ...c,
                status: nextStatus,
                archivedAt: nextStatus === 'archived' ? nowIso() : null,
                updatedAt: nowIso(),
              }
            : c
        ),
        calAuditEvents: appendCalAudit(
          prev.calAuditEvents ?? [],
          'calendar',
          calendarId,
          nextStatus === 'archived' ? 'calendar_archived' : 'calendar_restored',
          `وضعیت تقویم «${target.name}» به ${nextStatus === 'archived' ? 'بایگانی (با حفظ تاریخچه)' : 'فعال'} تغییر یافت.`
        ),
      }));
      pushToast({
        tone: 'info',
        title: nextStatus === 'archived' ? 'تقویم بایگانی شد' : 'تقویم بازیابی شد',
        description: 'سوابق تاریخی رویدادها دست‌نخورده حفظ شدند.',
      });
      return { ok: true, message: 'وضعیت تقویم به‌روزرسانی شد.' };
    },
    [allWorkspaceCalendars, updateRepo, pushToast]
  );

  const addCalendarMembership = useCallback(
    (calendarId: string, userId: string, userName: string, role: CalendarMemberRole): CalMtgOutcome => {
      if (!userName.trim()) return { ok: false, message: 'نام عضو الزامی است.' };
      const dup = memberships.some((m) => m.calendarId === calendarId && m.userId === userId);
      if (dup) return { ok: false, message: 'این کاربر هم‌اکنون عضو این تقویم است.' };
      const id = makeId('cmem');
      updateRepo((prev) => ({
        ...prev,
        calMemberships: [
          ...(prev.calMemberships ?? []),
          {
            id,
            workspaceId: activeWorkspaceId,
            calendarId,
            userId,
            userName: userName.trim(),
            role,
            addedAt: nowIso(),
          },
        ],
      }));
      pushToast({ tone: 'success', title: 'عضو به تقویم اضافه شد', description: userName });
      return { ok: true, message: 'عضویت ثبت شد.', id };
    },
    [activeWorkspaceId, memberships, updateRepo, pushToast]
  );

  const createCalendarEntry = useCallback(
    (input: {
      title: string;
      description?: string;
      entryType: CalendarEntryType;
      startAt: string;
      endAt: string;
      timezone?: string;
      allDay?: boolean;
      isDateOnlyDeadline?: boolean;
      status?: CalendarEntryStatus;
      visibility?: CalendarEntryVisibility;
      calendarIds: string[];
      locationReference?: string | null;
      recurrence?: {
        frequency: RecurrenceFrequency;
        interval: number;
        weekdays: number[];
        occurrenceCount: number | null;
        untilDate: string | null;
      } | null;
      reminderMinutesBefore?: number | null;
      resourceId?: string | null;
      invitees?: Array<{ inviteeId: string; inviteeName: string; inviteeType?: 'user' | 'external_fictional' }>;
    }): CalMtgOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان رویداد الزامی است.' };
      const allDay = Boolean(input.allDay);
      const tz = input.timezone || calSettings.defaultTimezone;
      const intervalCheck = validateScheduleInterval(input.startAt, input.endAt, allDay);
      if (!intervalCheck.ok) {
        pushToast({ tone: 'danger', title: 'خطای بازه زمانی', description: intervalCheck.error });
        return { ok: false, message: intervalCheck.error || 'بازه زمانی نامعتبر است.' };
      }

      if (input.resourceId && !allDay) {
        const resCheck = validateResourceReservation({
          resourceId: input.resourceId,
          startAt: input.startAt,
          endAt: input.endAt,
          resources,
          reservations,
          availabilityExceptions,
        });
        if (!resCheck.ok) {
          pushToast({ tone: 'danger', title: 'تداخل رزرو منبع', description: resCheck.error });
          return { ok: false, message: resCheck.error || 'منبع در دسترس نیست.' };
        }
      }

      const entryId = makeId('cal');
      const now = nowIso();
      const ruleId = input.recurrence ? makeId('rrule') : null;

      const newEntry: CalendarEntry = {
        id: entryId,
        workspaceId: activeWorkspaceId,
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        entryType: input.entryType,
        startAt: input.startAt,
        endAt: input.endAt,
        timezone: tz,
        allDay,
        isDateOnlyDeadline: Boolean(input.isDateOnlyDeadline || input.entryType === 'deadline'),
        status: input.status ?? 'confirmed',
        visibility: input.visibility ?? 'workspace',
        ownerUserId: actorUserId,
        ownerName: actorName,
        recurrenceRuleId: ruleId,
        sourceModule: 'calendar',
        sourceEntityType: null,
        sourceEntityId: null,
        locationReference: input.locationReference || null,
        createdAt: now,
        updatedAt: now,
      };

      const targetCals =
        input.calendarIds.length > 0
          ? input.calendarIds
          : visibleCalendars[0]
            ? [visibleCalendars[0].id]
            : [];

      const newLinks = targetCals.map((calId) => ({
        id: makeId('clink'),
        workspaceId: activeWorkspaceId,
        calendarEntryId: entryId,
        calendarId: calId,
        createdAt: now,
      }));

      const newRule: CalendarRecurrenceRule | null =
        input.recurrence && ruleId
          ? {
              id: ruleId,
              workspaceId: activeWorkspaceId,
              calendarEntryId: entryId,
              frequency: input.recurrence.frequency,
              interval: Math.max(1, input.recurrence.interval || 1),
              weekdays: input.recurrence.weekdays,
              monthDays: [],
              occurrenceCount: input.recurrence.occurrenceCount,
              untilDate: input.recurrence.untilDate,
              timezone: tz,
              status: 'active',
              createdAt: now,
            }
          : null;

      const newInvites: CalendarInvitation[] = (input.invitees ?? []).map((inv) => ({
        id: makeId('cinv'),
        workspaceId: activeWorkspaceId,
        calendarEntryId: entryId,
        inviteeType: inv.inviteeType ?? 'user',
        inviteeId: inv.inviteeId,
        inviteeName: inv.inviteeName,
        invitationStatus: 'sent_local',
        responseStatus: 'pending',
        respondedAt: null,
        createdAt: now,
      }));

      const newReminder: CalendarReminder | null =
        input.reminderMinutesBefore && input.reminderMinutesBefore > 0 && !allDay
          ? {
              id: makeId('crem'),
              workspaceId: activeWorkspaceId,
              calendarEntryId: entryId,
              occurrenceKey: null,
              reminderRule: 'event_relative',
              minutesBefore: input.reminderMinutesBefore,
              dueAt: new Date(
                parseInstantMs(input.startAt) - input.reminderMinutesBefore * 60_000
              ).toISOString(),
              status: 'pending',
              resolvedAt: null,
              createdAt: now,
            }
          : null;

      const selectedRes = input.resourceId ? resources.find((r) => r.id === input.resourceId) : null;
      const newReservation: ResourceReservation | null =
        selectedRes && !allDay
          ? {
              id: makeId('rsv'),
              workspaceId: activeWorkspaceId,
              resourceId: selectedRes.id,
              calendarEntryId: entryId,
              meetingId: null,
              occurrenceKey: null,
              purpose: newEntry.title,
              startAt: input.startAt,
              endAt: input.endAt,
              status: selectedRes.requiresApproval ? 'requested' : 'confirmed',
              requestedByUserId: actorUserId,
              requestedByName: actorName,
              approvedByUserId: selectedRes.requiresApproval ? null : actorUserId,
              approvedByName: selectedRes.requiresApproval ? null : actorName,
              rejectionReason: null,
              createdAt: now,
              updatedAt: now,
            }
          : null;

      updateRepo((prev) => ({
        ...prev,
        calEntries: [...(prev.calEntries ?? []), newEntry],
        calEntryLinks: [...(prev.calEntryLinks ?? []), ...newLinks],
        calRecurrenceRules: newRule
          ? [...(prev.calRecurrenceRules ?? []), newRule]
          : prev.calRecurrenceRules ?? [],
        calInvitations: [...(prev.calInvitations ?? []), ...newInvites],
        calReminders: newReminder
          ? [...(prev.calReminders ?? []), newReminder]
          : prev.calReminders ?? [],
        calResourceReservations: newReservation
          ? [...(prev.calResourceReservations ?? []), newReservation]
          : prev.calResourceReservations ?? [],
        calAuditEvents: appendCalAudit(
          prev.calAuditEvents ?? [],
          'entry',
          entryId,
          'entry_created',
          `رویداد «${newEntry.title}» ${newRule ? '(تکرارشونده)' : ''} ثبت شد.`
        ),
      }));
      pushToast({ tone: 'success', title: 'رویداد در تقویم ثبت شد', description: newEntry.title });
      return { ok: true, message: 'رویداد با موفقیت ایجاد شد.', id: entryId };
    },
    [
      activeWorkspaceId,
      actorUserId,
      actorName,
      calSettings.defaultTimezone,
      resources,
      reservations,
      availabilityExceptions,
      visibleCalendars,
      updateRepo,
      pushToast,
    ]
  );

  const cancelCalendarEntry = useCallback(
    (entryId: string): CalMtgOutcome => {
      const target = entries.find((e) => e.id === entryId);
      if (!target) return { ok: false, message: 'رویداد یافت نشد.' };
      const now = nowIso();
      updateRepo((prev) => ({
        ...prev,
        calEntries: (prev.calEntries ?? []).map((e) =>
          e.id === entryId ? { ...e, status: 'cancelled', updatedAt: now } : e
        ),
        calResourceReservations: (prev.calResourceReservations ?? []).map((r) =>
          r.calendarEntryId === entryId && (r.status === 'confirmed' || r.status === 'requested')
            ? { ...r, status: 'cancelled', updatedAt: now }
            : r
        ),
        calReminders: (prev.calReminders ?? []).map((rem) =>
          rem.calendarEntryId === entryId && rem.status === 'pending'
            ? { ...rem, status: 'cancelled', resolvedAt: now }
            : rem
        ),
        calAuditEvents: appendCalAudit(
          prev.calAuditEvents ?? [],
          'entry',
          entryId,
          'entry_cancelled',
          `رویداد «${target.title}» لغو و منابع مرتبط آزاد شدند.`
        ),
      }));
      pushToast({ tone: 'warning', title: 'رویداد لغو شد', description: 'رزرو منبع و یادآورهای مرتبط نیز آزاد شدند.' });
      return { ok: true, message: 'رویداد لغو شد.' };
    },
    [entries, updateRepo, pushToast]
  );

  const applyOccurrenceException = useCallback(
    (input: {
      recurrenceRuleId: string;
      occurrenceKey: string;
      exceptionType: OccurrenceExceptionType;
      overriddenTitle?: string | null;
      overriddenStartAt?: string | null;
      overriddenEndAt?: string | null;
      overriddenLocation?: string | null;
      reason: string;
    }): CalMtgOutcome => {
      if (input.overriddenStartAt && input.overriddenEndAt) {
        const chk = validateScheduleInterval(input.overriddenStartAt, input.overriddenEndAt, false);
        if (!chk.ok) return { ok: false, message: chk.error || 'بازه زمانی استثنا نامعتبر است.' };
      }
      const id = makeId('oex');
      const now = nowIso();
      const newEx: CalendarOccurrenceException = {
        id,
        workspaceId: activeWorkspaceId,
        recurrenceRuleId: input.recurrenceRuleId,
        occurrenceKey: input.occurrenceKey,
        exceptionType: input.exceptionType,
        overriddenTitle: input.overriddenTitle ?? null,
        overriddenStartAt: input.overriddenStartAt ?? null,
        overriddenEndAt: input.overriddenEndAt ?? null,
        overriddenLocation: input.overriddenLocation ?? null,
        reason: input.reason || 'تغییر استثنای تکرار',
        createdAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        calOccurrenceExceptions: [
          ...(prev.calOccurrenceExceptions ?? []).filter(
            (e) =>
              !(
                e.recurrenceRuleId === input.recurrenceRuleId &&
                e.occurrenceKey === input.occurrenceKey &&
                e.exceptionType === input.exceptionType
              )
          ),
          newEx,
        ],
        calAuditEvents: appendCalAudit(
          prev.calAuditEvents ?? [],
          'recurrence',
          input.recurrenceRuleId,
          `exception_${input.exceptionType}`,
          `استثنای ${input.exceptionType} برای رخداد ${input.occurrenceKey} اعمال شد (رخدادهای گذشته دست‌نخورده ماندند).`
        ),
      }));
      pushToast({
        tone: 'success',
        title: 'استثنای تکرار اعمال شد',
        description:
          input.exceptionType === 'cancelled'
            ? 'این رخداد لغو شد و سایر رخدادهای سری حفظ شدند.'
            : input.exceptionType === 'future_split'
              ? 'این رخداد و رخدادهای آتی به‌روزرسانی شدند (تاریخچه گذشته حفظ شد).'
              : 'تغییر فقط روی همین رخداد اعمال شد.',
      });
      return { ok: true, message: 'استثنای تکرار ذخیره شد.', id };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const respondToCalendarInvitation = useCallback(
    (invitationId: string, responseStatus: InvitationResponseStatus): CalMtgOutcome => {
      updateRepo((prev) => ({
        ...prev,
        calInvitations: (prev.calInvitations ?? []).map((inv) =>
          inv.id === invitationId
            ? { ...inv, responseStatus, respondedAt: nowIso() }
            : inv
        ),
      }));
      pushToast({ tone: 'success', title: 'پاسخ دعوت‌نامه ثبت شد' });
      return { ok: true, message: 'پاسخ دعوت‌نامه ثبت شد.' };
    },
    [updateRepo, pushToast]
  );

  const dismissReminder = useCallback(
    (reminderId: string): CalMtgOutcome => {
      updateRepo((prev) => ({
        ...prev,
        calReminders: (prev.calReminders ?? []).map((r) =>
          r.id === reminderId ? { ...r, status: 'dismissed', resolvedAt: nowIso() } : r
        ),
      }));
      return { ok: true, message: 'یادآور بسته شد.' };
    },
    [updateRepo]
  );

  const advanceDemoClockAndProcessReminders = useCallback(
    (hoursForward: number): { triggeredCount: number; newClockIso: string } => {
      const currMs = parseInstantMs(calSettings.demoClockIso);
      const nextIso = new Date(
        (Number.isFinite(currMs) ? currMs : Date.now()) + hoursForward * 3600_000
      ).toISOString();
      const dueNow = evaluateDueReminders(reminders, nextIso);
      const dueIds = new Set(dueNow.map((d) => d.id));

      updateRepo((prev) => ({
        ...prev,
        calSettingsByWorkspace: {
          ...(prev.calSettingsByWorkspace ?? {}),
          [activeWorkspaceId]: {
            ...(prev.calSettingsByWorkspace?.[activeWorkspaceId] ?? {
              workspaceId: activeWorkspaceId,
              ...DEFAULT_CAL_SETTINGS,
            }),
            demoClockIso: nextIso,
          },
        },
        calReminders: (prev.calReminders ?? []).map((r) =>
          dueIds.has(r.id) ? { ...r, status: 'triggered', resolvedAt: nextIso } : r
        ),
      }));
      pushToast({
        tone: dueNow.length > 0 ? 'warning' : 'info',
        title: `ساعت شبیه‌ساز ${hoursForward} ساعت جلو رفت`,
        description:
          dueNow.length > 0
            ? `${dueNow.length} یادآور موعدرسیده فعال شد.`
            : 'یادآور جدیدی در این بازه سررسید نشد.',
      });
      return { triggeredCount: dueNow.length, newClockIso: nextIso };
    },
    [activeWorkspaceId, calSettings.demoClockIso, reminders, updateRepo, pushToast]
  );

  /* ==================== Availability Rules & Exceptions ==================== */

  const createAvailabilityRule = useCallback(
    (input: {
      scopeType: AvailabilityRule['scopeType'];
      scopeId: string;
      scopeLabel: string;
      weekdays: number[];
      startTime: string;
      endTime: string;
      timezone?: string;
    }): CalMtgOutcome => {
      if (input.weekdays.length === 0) return { ok: false, message: 'حداقل یک روز کاری انتخاب کنید.' };
      if (input.endTime <= input.startTime) {
        return { ok: false, message: 'ساعت پایان کار باید بعد از ساعت شروع باشد.' };
      }
      const id = makeId('avrule');
      const rule: AvailabilityRule = {
        id,
        workspaceId: activeWorkspaceId,
        scopeType: input.scopeType,
        scopeId: input.scopeId,
        scopeLabel: input.scopeLabel,
        weekdays: input.weekdays,
        startTime: input.startTime,
        endTime: input.endTime,
        timezone: input.timezone || calSettings.defaultTimezone,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        isActive: true,
      };
      updateRepo((prev) => ({
        ...prev,
        calAvailabilityRules: [...(prev.calAvailabilityRules ?? []), rule],
      }));
      pushToast({ tone: 'success', title: 'قانون ساعات کاری ثبت شد', description: rule.scopeLabel });
      return { ok: true, message: 'قانون ساعات کاری ذخیره شد.', id };
    },
    [activeWorkspaceId, calSettings.defaultTimezone, updateRepo, pushToast]
  );

  const createAvailabilityException = useCallback(
    (input: {
      scopeType: AvailabilityException['scopeType'];
      scopeId: string;
      date: string;
      kind: AvailabilityException['kind'];
      reason: string;
    }): CalMtgOutcome => {
      if (!input.date || !input.reason.trim()) {
        return { ok: false, message: 'تاریخ و شرح استثنا الزامی است.' };
      }
      const id = makeId('avex');
      const ex: AvailabilityException = {
        id,
        workspaceId: activeWorkspaceId,
        scopeType: input.scopeType,
        scopeId: input.scopeId,
        date: input.date,
        kind: input.kind,
        startTime: null,
        endTime: null,
        reason: input.reason.trim(),
      };
      updateRepo((prev) => ({
        ...prev,
        calAvailabilityExceptions: [...(prev.calAvailabilityExceptions ?? []), ex],
      }));
      pushToast({ tone: 'success', title: 'استثنای دسترسی/تعطیلات ثبت شد', description: ex.reason });
      return { ok: true, message: 'استثنا ثبت شد.', id };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const deleteAvailabilityException = useCallback(
    (exceptionId: string) => {
      updateRepo((prev) => ({
        ...prev,
        calAvailabilityExceptions: (prev.calAvailabilityExceptions ?? []).filter((e) => e.id !== exceptionId),
      }));
    },
    [updateRepo]
  );

  const checkLiveConflicts = useCallback(
    (params: {
      startAt: string;
      endAt: string;
      timezone?: string;
      participantUserId?: string;
      participantEmployeeId?: string | null;
      resourceId?: string | null;
      excludeEntryId?: string;
      excludeReservationId?: string;
    }) => {
      const rangeStart = addDaysToDateIso(params.startAt.slice(0, 10), -2);
      const rangeEnd = addDaysToDateIso(params.endAt.slice(0, 10), 2);
      const expanded = getExpandedOccurrences(rangeStart, rangeEnd, false);
      return detectSchedulingConflicts({
        startAt: params.startAt,
        endAt: params.endAt,
        timezone: params.timezone || calSettings.defaultTimezone,
        excludeEntryId: params.excludeEntryId,
        excludeReservationId: params.excludeReservationId,
        participantUserId: params.participantUserId,
        participantEmployeeId: params.participantEmployeeId,
        resourceId: params.resourceId,
        expandedOccurrences: expanded,
        availabilityRules,
        availabilityExceptions,
        approvedHrmLeaves: workspaceApprovedLeaves,
        resources,
        reservations,
        treatTentativeAsConflict: calSettings.treatTentativeAsConflict,
      });
    },
    [
      getExpandedOccurrences,
      calSettings.defaultTimezone,
      calSettings.treatTentativeAsConflict,
      availabilityRules,
      availabilityExceptions,
      workspaceApprovedLeaves,
      resources,
      reservations,
    ]
  );

  /* ==================== Bookable Resources & Atomic Reservations ==================== */

  const createBookableResource = useCallback(
    (input: {
      code: string;
      name: string;
      resourceType: BookableResourceType;
      capacity: number;
      allowSharedCapacity: boolean;
      maxConcurrentBookings?: number;
      requiresApproval: boolean;
      location: string;
      amenities: string[];
    }): CalMtgOutcome => {
      if (!input.name.trim() || !input.code.trim()) {
        return { ok: false, message: 'کد و نام منبع الزامی است.' };
      }
      const id = makeId('res');
      const res: BookableResource = {
        id,
        workspaceId: activeWorkspaceId,
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        resourceType: input.resourceType,
        capacity: Math.max(1, input.capacity || 1),
        allowSharedCapacity: input.allowSharedCapacity,
        maxConcurrentBookings: input.allowSharedCapacity
          ? Math.max(2, input.maxConcurrentBookings || 2)
          : 1,
        requiresApproval: input.requiresApproval,
        location: input.location.trim() || 'دفتر مرکزی',
        availabilityPolicyId: null,
        ownerUserId: actorUserId,
        ownerName: actorName,
        status: 'available',
        amenities: input.amenities,
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        calBookableResources: [...(prev.calBookableResources ?? []), res],
        calAuditEvents: appendCalAudit(
          prev.calAuditEvents ?? [],
          'resource',
          id,
          'resource_created',
          `منبع قابل رزرو «${res.name}» ثبت شد.`
        ),
      }));
      pushToast({ tone: 'success', title: 'منبع جدید ثبت شد', description: res.name });
      return { ok: true, message: 'منبع ایجاد شد.', id };
    },
    [activeWorkspaceId, actorUserId, actorName, updateRepo, pushToast]
  );

  const updateBookableResourceStatus = useCallback(
    (resourceId: string, status: BookableResourceStatus): CalMtgOutcome => {
      updateRepo((prev) => ({
        ...prev,
        calBookableResources: (prev.calBookableResources ?? []).map((r) =>
          r.id === resourceId ? { ...r, status } : r
        ),
      }));
      pushToast({ tone: 'info', title: 'وضعیت منبع به‌روزرسانی شد' });
      return { ok: true, message: 'وضعیت منبع تغییر کرد.' };
    },
    [updateRepo, pushToast]
  );

  const bookResourceReservation = useCallback(
    (input: {
      resourceId: string;
      purpose: string;
      startAt: string;
      endAt: string;
      calendarEntryId?: string | null;
      meetingId?: string | null;
    }): CalMtgOutcome => {
      if (!input.purpose.trim()) return { ok: false, message: 'هدف رزرو الزامی است.' };
      const check = validateResourceReservation({
        resourceId: input.resourceId,
        startAt: input.startAt,
        endAt: input.endAt,
        resources,
        reservations,
        availabilityExceptions,
      });
      if (!check.ok) {
        pushToast({ tone: 'danger', title: 'رزرو مسدود شد (تداخل منبع)', description: check.error });
        return { ok: false, message: check.error || 'تداخل رزرو منبع وجود دارد.' };
      }
      const res = resources.find((r) => r.id === input.resourceId)!;
      const id = makeId('rsv');
      const now = nowIso();
      const status: ResourceReservation['status'] = res.requiresApproval ? 'requested' : 'confirmed';
      const booking: ResourceReservation = {
        id,
        workspaceId: activeWorkspaceId,
        resourceId: input.resourceId,
        calendarEntryId: input.calendarEntryId ?? null,
        meetingId: input.meetingId ?? null,
        occurrenceKey: null,
        purpose: input.purpose.trim(),
        startAt: input.startAt,
        endAt: input.endAt,
        status,
        requestedByUserId: actorUserId,
        requestedByName: actorName,
        approvedByUserId: status === 'confirmed' ? actorUserId : null,
        approvedByName: status === 'confirmed' ? actorName : null,
        rejectionReason: null,
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        calResourceReservations: [...(prev.calResourceReservations ?? []), booking],
        calAuditEvents: appendCalAudit(
          prev.calAuditEvents ?? [],
          'reservation',
          id,
          status === 'confirmed' ? 'reservation_confirmed' : 'reservation_requested',
          `رزرو «${res.name}» برای «${booking.purpose}» (${status}) ثبت شد.`
        ),
      }));
      pushToast({
        tone: 'success',
        title: status === 'confirmed' ? 'رزرو قطعی ثبت شد' : 'درخواست رزرو ثبت شد',
        description: res.name,
      });
      return { ok: true, message: 'رزرو ثبت شد.', id };
    },
    [activeWorkspaceId, actorUserId, actorName, resources, reservations, availabilityExceptions, updateRepo, pushToast]
  );

  const transitionReservationStatus = useCallback(
    (
      reservationId: string,
      nextStatus: 'confirmed' | 'rejected' | 'cancelled' | 'completed',
      reason?: string
    ): CalMtgOutcome => {
      const target = reservations.find((r) => r.id === reservationId);
      if (!target) return { ok: false, message: 'رزرو یافت نشد.' };
      if (nextStatus === 'confirmed') {
        const check = validateResourceReservation({
          resourceId: target.resourceId,
          startAt: target.startAt,
          endAt: target.endAt,
          resources,
          reservations,
          availabilityExceptions,
          excludeReservationId: target.id,
        });
        if (!check.ok) {
          pushToast({ tone: 'danger', title: 'امکان تأیید رزرو نیست', description: check.error });
          return { ok: false, message: check.error || 'تداخل رزرو وجود دارد.' };
        }
      }
      const now = nowIso();
      updateRepo((prev) => ({
        ...prev,
        calResourceReservations: (prev.calResourceReservations ?? []).map((r) =>
          r.id === reservationId
            ? {
                ...r,
                status: nextStatus,
                approvedByUserId: nextStatus === 'confirmed' ? actorUserId : r.approvedByUserId,
                approvedByName: nextStatus === 'confirmed' ? actorName : r.approvedByName,
                rejectionReason: nextStatus === 'rejected' ? reason || 'رد توسط مدیر منابع' : r.rejectionReason,
                updatedAt: now,
              }
            : r
        ),
        calAuditEvents: appendCalAudit(
          prev.calAuditEvents ?? [],
          'reservation',
          reservationId,
          `reservation_${nextStatus}`,
          `وضعیت رزرو «${target.purpose}» به ${nextStatus} تغییر یافت.`
        ),
      }));
      pushToast({
        tone: nextStatus === 'cancelled' || nextStatus === 'rejected' ? 'warning' : 'success',
        title:
          nextStatus === 'cancelled'
            ? 'رزرو لغو و بازه منبع آزاد شد'
            : nextStatus === 'confirmed'
              ? 'رزرو تأیید قطعی شد'
              : nextStatus === 'rejected'
                ? 'درخواست رزرو رد شد'
                : 'رزرو خاتمه یافت',
      });
      return { ok: true, message: 'وضعیت رزرو تغییر کرد.' };
    },
    [reservations, resources, availabilityExceptions, actorUserId, actorName, updateRepo, pushToast]
  );

  /* ==================== Calendar Import/Export, Settings & v11 Migration ==================== */

  const exportCalendarJson = useCallback(
    () =>
      JSON.stringify(
        {
          exportedAt: nowIso(),
          workspaceId: activeWorkspaceId,
          schemaVersion: repo.schemaVersion,
          calendars: visibleCalendars,
          entries,
        },
        null,
        2
      ),
    [activeWorkspaceId, repo.schemaVersion, visibleCalendars, entries]
  );

  const exportCalendarIcs = useCallback(
    (calendarName?: string) =>
      exportCalendarEntriesToIcs(entries, calendarName || `TADBIR-${activeWorkspaceId}`),
    [entries, activeWorkspaceId]
  );

  const importCalendarText = useCallback(
    (rawText: string, targetCalendarId?: string) => {
      const result = parseAndValidateCalendarImport(rawText, entries, calSettings.defaultTimezone);
      if (result.validEntries.length === 0) {
        return {
          ...result,
          importedCount: 0,
        };
      }
      const now = nowIso();
      const calId = targetCalendarId || visibleCalendars[0]?.id || null;
      const createdEntries: CalendarEntry[] = [];
      const createdLinks: Array<{
        id: string;
        workspaceId: string;
        calendarEntryId: string;
        calendarId: string;
        createdAt: string;
      }> = [];

      for (const item of result.validEntries) {
        const entryId = makeId('cal-imp');
        createdEntries.push({
          id: entryId,
          workspaceId: activeWorkspaceId,
          title: item.title,
          description: item.description,
          entryType: 'appointment',
          startAt: item.startAt,
          endAt: item.endAt,
          timezone: item.timezone,
          allDay: item.allDay,
          status: 'confirmed',
          visibility: 'workspace',
          ownerUserId: actorUserId,
          ownerName: actorName,
          recurrenceRuleId: null,
          sourceModule: 'calendar',
          sourceEntityType: 'external_import',
          sourceEntityId: null,
          locationReference: item.locationReference,
          externalImportUid: item.externalImportUid,
          createdAt: now,
          updatedAt: now,
        });
        if (calId) {
          createdLinks.push({
            id: makeId('clink'),
            workspaceId: activeWorkspaceId,
            calendarEntryId: entryId,
            calendarId: calId,
            createdAt: now,
          });
        }
      }

      updateRepo((prev) => ({
        ...prev,
        calEntries: [...(prev.calEntries ?? []), ...createdEntries],
        calEntryLinks: [...(prev.calEntryLinks ?? []), ...createdLinks],
        calAuditEvents: appendCalAudit(
          prev.calAuditEvents ?? [],
          'import_export',
          activeWorkspaceId,
          'calendar_imported',
          `${createdEntries.length} رویداد جدید وارد شد (${result.duplicateUids.length} تکراری رد و ${result.rejectedRows.length} ردیف نامعتبر).`
        ),
      }));
      pushToast({
        tone: 'success',
        title: 'ورود داده‌های تقویم انجام شد',
        description: `${createdEntries.length} رویداد جدید اضافه شد.`,
      });
      return {
        ...result,
        importedCount: createdEntries.length,
      };
    },
    [entries, calSettings.defaultTimezone, visibleCalendars, activeWorkspaceId, actorUserId, actorName, updateRepo, pushToast]
  );

  const updateCalendarSettings = useCallback(
    (patch: Partial<CalendarSettingsConfig>) => {
      updateRepo((prev) => ({
        ...prev,
        calSettingsByWorkspace: {
          ...(prev.calSettingsByWorkspace ?? {}),
          [activeWorkspaceId]: {
            ...(prev.calSettingsByWorkspace?.[activeWorkspaceId] ?? {
              workspaceId: activeWorkspaceId,
              ...DEFAULT_CAL_SETTINGS,
            }),
            ...patch,
          },
        },
        calAuditEvents: appendCalAudit(
          prev.calAuditEvents ?? [],
          'settings',
          activeWorkspaceId,
          'settings_updated',
          'تنظیمات تقویم فضای کاری به‌روزرسانی شد.'
        ),
      }));
      pushToast({ tone: 'success', title: 'تنظیمات تقویم ذخیره شد' });
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const runV11MigrationSync = useCallback(() => {
    updateRepo((prev) => migrateRepoToCalendarMeetingsV11(prev));
    pushToast({
      tone: 'success',
      title: 'همگام‌سازی بدون تخریب نسخه ۱۱ اجرا شد',
      description: 'تمام رکوردهای قدیمی بدون ایجاد تکرار بررسی و همگام‌سازی شدند.',
    });
  }, [updateRepo, pushToast]);

  const getV11BackupJson = useCallback(() => createCalendarMeetingsBackupJson(repo), [repo]);

  /* ==================== MEETINGS MUTATIONS ==================== */

  const createMeeting = useCallback(
    (input: {
      title: string;
      purpose: string;
      description?: string;
      meetingTypeId: string;
      startAt: string;
      endAt: string;
      timezone?: string;
      location?: string;
      confidentiality?: MeetingConfidentiality;
      quorumPolicyId?: string | null;
      calendarId?: string | null;
      resourceId?: string | null;
      sourceModule?: Meeting['sourceModule'];
      sourceEntityType?: string | null;
      sourceEntityId?: string | null;
      sourceEntityLabel?: string | null;
      previousMeetingId?: string | null;
      initialParticipants?: Array<{
        userId: string | null;
        displayName: string;
        role: MeetingParticipantRole;
        isEligibleVoter: boolean;
      }>;
      initialAgendaTitles?: string[];
      carryOverActionIds?: string[];
    }): CalMtgOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان جلسه الزامی است.' };
      const chk = validateScheduleInterval(input.startAt, input.endAt, false);
      if (!chk.ok) {
        pushToast({ tone: 'danger', title: 'بازه زمانی نامعتبر', description: chk.error });
        return { ok: false, message: chk.error || 'بازه زمانی نامعتبر است.' };
      }

      if (input.resourceId) {
        const resCheck = validateResourceReservation({
          resourceId: input.resourceId,
          startAt: input.startAt,
          endAt: input.endAt,
          resources,
          reservations,
          availabilityExceptions,
        });
        if (!resCheck.ok) {
          pushToast({ tone: 'danger', title: 'تداخل رزرو اتاق جلسه', description: resCheck.error });
          return { ok: false, message: resCheck.error || 'اتاق جلسه در دسترس نیست.' };
        }
      }

      const mtgId = makeId('mtg');
      const calEntryId = makeId('cal-mtg');
      const now = nowIso();
      const tz = input.timezone || mtgSettings.defaultTimezone;
      const mType = meetingTypes.find((t) => t.id === input.meetingTypeId);
      const seq = mtgSettings.nextMeetingSequence;
      const meetingNumber = `${mtgSettings.meetingNumberPrefix}-${String(seq).padStart(3, '0')}`;

      const calEntry: CalendarEntry = {
        id: calEntryId,
        workspaceId: activeWorkspaceId,
        title: input.title.trim(),
        description: input.purpose.trim(),
        entryType: 'meeting',
        startAt: input.startAt,
        endAt: input.endAt,
        timezone: tz,
        allDay: false,
        status: 'confirmed',
        visibility: input.confidentiality && input.confidentiality !== 'standard' ? 'restricted' : 'workspace',
        ownerUserId: actorUserId,
        ownerName: actorName,
        recurrenceRuleId: null,
        sourceModule: 'meetings',
        sourceEntityType: 'meeting',
        sourceEntityId: mtgId,
        locationReference: input.location?.trim() || null,
        createdAt: now,
        updatedAt: now,
      };

      const meeting: Meeting = {
        id: mtgId,
        workspaceId: activeWorkspaceId,
        meetingNumber,
        title: input.title.trim(),
        purpose: input.purpose.trim(),
        description: input.description?.trim() ?? '',
        meetingTypeId: input.meetingTypeId,
        organizerUserId: actorUserId,
        organizerName: actorName,
        chairpersonName: actorName,
        secretaryName: actorName,
        calendarEntryId: calEntryId,
        recurrenceSeriesId: null,
        occurrenceKey: null,
        sourceModule: input.sourceModule ?? null,
        sourceEntityType: input.sourceEntityType ?? null,
        sourceEntityId: input.sourceEntityId ?? null,
        sourceEntityLabel: input.sourceEntityLabel ?? null,
        previousMeetingId: input.previousMeetingId ?? null,
        confidentiality: input.confidentiality ?? mType?.defaultConfidentiality ?? 'standard',
        status: 'scheduled',
        scheduledStartAt: input.startAt,
        scheduledEndAt: input.endAt,
        actualStartAt: null,
        actualEndAt: null,
        timezone: tz,
        location: input.location?.trim() || 'اتاق جلسات',
        quorumPolicyId: input.quorumPolicyId !== undefined ? input.quorumPolicyId : mType?.defaultQuorumPolicyId ?? null,
        createdAt: now,
        updatedAt: now,
      };

      const participantsToAdd: MeetingParticipant[] =
        input.initialParticipants && input.initialParticipants.length > 0
          ? input.initialParticipants.map((p) => ({
              id: makeId('mp'),
              workspaceId: activeWorkspaceId,
              meetingId: mtgId,
              participantType: p.userId ? 'user' : 'external_fictional',
              userId: p.userId,
              externalParticipantId: null,
              displayName: p.displayName,
              role: p.role,
              isEligibleVoter: p.isEligibleVoter,
              invitationStatus: 'sent_local',
              responseStatus: p.userId === actorUserId ? 'accepted' : 'pending',
              respondedAt: p.userId === actorUserId ? now : null,
              createdAt: now,
            }))
          : [
              {
                id: makeId('mp'),
                workspaceId: activeWorkspaceId,
                meetingId: mtgId,
                participantType: 'user',
                userId: actorUserId,
                externalParticipantId: null,
                displayName: actorName,
                role: 'chairperson',
                isEligibleVoter: true,
                invitationStatus: 'sent_local',
                responseStatus: 'accepted',
                respondedAt: now,
                createdAt: now,
              },
            ];

      const agendaToAdd: MeetingAgendaItem[] = (input.initialAgendaTitles ?? [])
        .filter((t) => t.trim())
        .map((t, idx) => ({
          id: makeId('ag'),
          workspaceId: activeWorkspaceId,
          meetingId: mtgId,
          title: t.trim(),
          description: '',
          position: idx + 1,
          ownerUserId: actorUserId,
          ownerName: actorName,
          plannedDurationMinutes: 15,
          actualDurationMinutes: null,
          status: 'planned',
          relatedEntityType: null,
          relatedEntityId: null,
        }));

      const carriedOverActions: MeetingActionItem[] = (input.carryOverActionIds ?? [])
        .map((aid) => allActionItems.find((a) => a.id === aid))
        .filter((a): a is MeetingActionItem => Boolean(a))
        .map((orig) => ({
          ...orig,
          id: makeId('mact'),
          meetingId: mtgId,
          createdAt: now,
        }));

      const targetCalId = input.calendarId || visibleCalendars[0]?.id || null;
      const selectedRes = input.resourceId ? resources.find((r) => r.id === input.resourceId) : null;
      const newResBooking: ResourceReservation | null = selectedRes
        ? {
            id: makeId('rsv'),
            workspaceId: activeWorkspaceId,
            resourceId: selectedRes.id,
            calendarEntryId: calEntryId,
            meetingId: mtgId,
            occurrenceKey: null,
            purpose: meeting.title,
            startAt: input.startAt,
            endAt: input.endAt,
            status: selectedRes.requiresApproval ? 'requested' : 'confirmed',
            requestedByUserId: actorUserId,
            requestedByName: actorName,
            approvedByUserId: selectedRes.requiresApproval ? null : actorUserId,
            approvedByName: selectedRes.requiresApproval ? null : actorName,
            rejectionReason: null,
            createdAt: now,
            updatedAt: now,
          }
        : null;

      updateRepo((prev) => ({
        ...prev,
        calEntries: [...(prev.calEntries ?? []), calEntry],
        calEntryLinks: targetCalId
          ? [
              ...(prev.calEntryLinks ?? []),
              {
                id: makeId('clink'),
                workspaceId: activeWorkspaceId,
                calendarEntryId: calEntryId,
                calendarId: targetCalId,
                createdAt: now,
              },
            ]
          : prev.calEntryLinks ?? [],
        calResourceReservations: newResBooking
          ? [...(prev.calResourceReservations ?? []), newResBooking]
          : prev.calResourceReservations ?? [],
        mtgMeetings: [...(prev.mtgMeetings ?? []), meeting],
        mtgParticipants: [...(prev.mtgParticipants ?? []), ...participantsToAdd],
        mtgAgendaItems: [...(prev.mtgAgendaItems ?? []), ...agendaToAdd],
        mtgActionItems: [...(prev.mtgActionItems ?? []), ...carriedOverActions],
        mtgSettingsByWorkspace: {
          ...(prev.mtgSettingsByWorkspace ?? {}),
          [activeWorkspaceId]: {
            ...mtgSettings,
            nextMeetingSequence: seq + 1,
          },
        },
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          mtgId,
          'meeting',
          mtgId,
          'meeting_created',
          `جلسه «${meeting.title}» (${meetingNumber}) ایجاد و به تقویم متصل شد.`
        ),
      }));

      pushToast({ tone: 'success', title: 'جلسه ایجاد و در تقویم زمان‌بندی شد', description: meeting.title });
      return { ok: true, message: 'جلسه با موفقیت ایجاد شد.', id: mtgId };
    },
    [
      activeWorkspaceId,
      actorUserId,
      actorName,
      mtgSettings,
      meetingTypes,
      resources,
      reservations,
      availabilityExceptions,
      visibleCalendars,
      allActionItems,
      updateRepo,
      pushToast,
    ]
  );

  const createMeetingFromTemplate = useCallback(
    (input: {
      templateId: string;
      title: string;
      purpose: string;
      startAt: string;
      location: string;
    }): CalMtgOutcome => {
      const template = meetingTemplates.find((t) => t.id === input.templateId);
      if (!template) return { ok: false, message: 'الگوی جلسه یافت نشد.' };
      if (!input.title.trim()) return { ok: false, message: 'عنوان جلسه الزامی است.' };

      const mtgId = makeId('mtg');
      const calEntryId = makeId('cal-mtg');
      const seq = mtgSettings.nextMeetingSequence;
      const meetingNumber = `${mtgSettings.meetingNumberPrefix}-${String(seq).padStart(3, '0')}`;
      const now = nowIso();

      const inst = instantiateMeetingFromTemplate({
        template,
        workspaceId: activeWorkspaceId,
        meetingId: mtgId,
        calendarEntryId: calEntryId,
        meetingNumber,
        title: input.title.trim(),
        purpose: input.purpose.trim() || template.description,
        startAt: input.startAt,
        timezone: mtgSettings.defaultTimezone,
        location: input.location.trim() || 'اتاق جلسات',
        organizerUserId: actorUserId,
        organizerName: actorName,
        nowIso: now,
        idFactory: makeId,
      });

      const targetCalId = visibleCalendars[0]?.id || null;
      const organizerPart: MeetingParticipant = {
        id: makeId('mp'),
        workspaceId: activeWorkspaceId,
        meetingId: mtgId,
        participantType: 'user',
        userId: actorUserId,
        externalParticipantId: null,
        displayName: actorName,
        role: 'chairperson',
        isEligibleVoter: true,
        invitationStatus: 'sent_local',
        responseStatus: 'accepted',
        respondedAt: now,
        createdAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        calEntries: [...(prev.calEntries ?? []), inst.calendarEntry],
        calEntryLinks: targetCalId
          ? [
              ...(prev.calEntryLinks ?? []),
              {
                id: makeId('clink'),
                workspaceId: activeWorkspaceId,
                calendarEntryId: calEntryId,
                calendarId: targetCalId,
                createdAt: now,
              },
            ]
          : prev.calEntryLinks ?? [],
        mtgMeetings: [...(prev.mtgMeetings ?? []), inst.meeting],
        mtgParticipants: [...(prev.mtgParticipants ?? []), organizerPart],
        mtgAgendaItems: [...(prev.mtgAgendaItems ?? []), ...inst.agendaItems],
        mtgPreparationItems: [...(prev.mtgPreparationItems ?? []), ...inst.preparationItems],
        mtgSettingsByWorkspace: {
          ...(prev.mtgSettingsByWorkspace ?? {}),
          [activeWorkspaceId]: {
            ...mtgSettings,
            nextMeetingSequence: seq + 1,
          },
        },
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          mtgId,
          'meeting',
          mtgId,
          'meeting_created_from_template',
          `جلسه «${inst.meeting.title}» از الگوی «${template.name}» با شناسه‌های مستقل ایجاد شد.`
        ),
      }));

      pushToast({
        tone: 'success',
        title: 'جلسه از الگو ایجاد شد',
        description: `${inst.agendaItems.length} بند دستور جلسه و ${inst.preparationItems.length} مورد آماده‌سازی ساخته شد.`,
      });
      return { ok: true, message: 'جلسه از الگو ایجاد شد.', id: mtgId };
    },
    [activeWorkspaceId, actorUserId, actorName, meetingTemplates, mtgSettings, visibleCalendars, updateRepo, pushToast]
  );

  const materializeNextSeriesOccurrence = useCallback(
    (seriesId: string, startAt: string, endAt: string): CalMtgOutcome => {
      const series = meetingSeries.find((s) => s.id === seriesId);
      if (!series) return { ok: false, message: 'سری جلسه یافت نشد.' };
      const priorMeetings = allWorkspaceMeetings
        .filter((m) => m.recurrenceSeriesId === seriesId)
        .sort((a, b) => b.scheduledStartAt.localeCompare(a.scheduledStartAt));
      const latestMeeting = priorMeetings[0] ?? null;
      const unresolvedActionIds = latestMeeting
        ? allActionItems
            .filter(
              (a) =>
                a.meetingId === latestMeeting.id &&
                (a.status === 'open' || a.status === 'in_progress')
            )
            .map((a) => a.id)
        : [];
      const deferredAgendas = latestMeeting
        ? allAgendaItems
            .filter((ag) => ag.meetingId === latestMeeting.id && ag.status === 'deferred')
            .map((ag) => `انتقالی: ${ag.title}`)
        : [];

      const occKey = `${series.calendarEntryId}::${startAt.slice(0, 10)}`;
      const outcome = createMeeting({
        title: `${series.title} (${startAt.slice(0, 10)})`,
        purpose: series.purpose,
        meetingTypeId: series.meetingTypeId,
        startAt,
        endAt,
        location: series.defaultLocation,
        previousMeetingId: latestMeeting?.id ?? null,
        initialParticipants: series.defaultParticipantNames.map((name, idx) => ({
          userId: series.defaultParticipantUserIds[idx] ?? null,
          displayName: name,
          role: idx === 0 ? 'chairperson' : 'required',
          isEligibleVoter: true,
        })),
        initialAgendaTitles: [
          ...deferredAgendas,
          'پیگیری مصوبات و اقدامات باز جلسه قبل',
          'دستور کار اصلی دوره جدید',
        ],
        carryOverActionIds: unresolvedActionIds,
      });

      if (outcome.ok && outcome.id) {
        updateRepo((prev) => ({
          ...prev,
          mtgMeetings: (prev.mtgMeetings ?? []).map((m) =>
            m.id === outcome.id
              ? { ...m, recurrenceSeriesId: seriesId, occurrenceKey: occKey }
              : m
          ),
        }));
      }
      return outcome;
    },
    [meetingSeries, allWorkspaceMeetings, allActionItems, allAgendaItems, createMeeting, updateRepo]
  );

  const rescheduleMeeting = useCallback(
    (meetingId: string, nextStartAt: string, nextEndAt: string, nextLocation?: string): CalMtgOutcome => {
      const mtg = allWorkspaceMeetings.find((m) => m.id === meetingId);
      if (!mtg) return { ok: false, message: 'جلسه یافت نشد.' };
      const chk = validateScheduleInterval(nextStartAt, nextEndAt, false);
      if (!chk.ok) {
        pushToast({ tone: 'danger', title: 'بازه زمانی نامعتبر', description: chk.error });
        return { ok: false, message: chk.error || 'بازه زمانی نامعتبر است.' };
      }

      // Check linked confirmed resource reservations for conflict in the new window
      const linkedResList = reservations.filter(
        (r) => (r.meetingId === meetingId || r.calendarEntryId === mtg.calendarEntryId) && r.status === 'confirmed'
      );
      for (const lr of linkedResList) {
        const resCheck = validateResourceReservation({
          resourceId: lr.resourceId,
          startAt: nextStartAt,
          endAt: nextEndAt,
          resources,
          reservations,
          availabilityExceptions,
          excludeReservationId: lr.id,
        });
        if (!resCheck.ok) {
          pushToast({ tone: 'danger', title: 'تداخل اتاق در زمان جدید', description: resCheck.error });
          return { ok: false, message: resCheck.error || 'اتاق در زمان جدید آزاد نیست.' };
        }
      }

      const now = nowIso();
      updateRepo((prev) => ({
        ...prev,
        calEntries: (prev.calEntries ?? []).map((e) =>
          e.id === mtg.calendarEntryId
            ? {
                ...e,
                startAt: nextStartAt,
                endAt: nextEndAt,
                locationReference: nextLocation !== undefined ? nextLocation : e.locationReference,
                updatedAt: now,
              }
            : e
        ),
        calResourceReservations: (prev.calResourceReservations ?? []).map((r) =>
          (r.meetingId === meetingId || r.calendarEntryId === mtg.calendarEntryId) && r.status === 'confirmed'
            ? { ...r, startAt: nextStartAt, endAt: nextEndAt, updatedAt: now }
            : r
        ),
        mtgMeetings: (prev.mtgMeetings ?? []).map((m) =>
          m.id === meetingId
            ? {
                ...m,
                scheduledStartAt: nextStartAt,
                scheduledEndAt: nextEndAt,
                location: nextLocation !== undefined ? nextLocation : m.location,
                updatedAt: now,
              }
            : m
        ),
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          meetingId,
          'meeting',
          meetingId,
          'meeting_rescheduled',
          `زمان‌بندی مرجع جلسه در تقویم به ${nextStartAt.slice(0, 16)} تا ${nextEndAt.slice(0, 16)} تغییر یافت.`
        ),
      }));
      pushToast({
        tone: 'success',
        title: 'زمان‌بندی جلسه در تقویم به‌روزرسانی شد',
        description: 'رکورد CalendarEntry و رزرو اتاق مرتبط همگام شدند.',
      });
      return { ok: true, message: 'زمان‌بندی جلسه تغییر یافت.' };
    },
    [allWorkspaceMeetings, reservations, resources, availabilityExceptions, updateRepo, pushToast]
  );

  const transitionMeetingLifecycle = useCallback(
    (meetingId: string, nextStatus: MeetingLifecycleStatus): CalMtgOutcome => {
      const mtg = allWorkspaceMeetings.find((m) => m.id === meetingId);
      if (!mtg) return { ok: false, message: 'جلسه یافت نشد.' };
      const check = canTransitionMeetingStatus(mtg.status, nextStatus);
      if (!check.ok) {
        pushToast({ tone: 'danger', title: 'تغییر وضعیت غیرمجاز', description: check.error });
        return { ok: false, message: check.error || 'تغییر وضعیت مجاز نیست.' };
      }
      const now = nowIso();
      updateRepo((prev) => ({
        ...prev,
        mtgMeetings: (prev.mtgMeetings ?? []).map((m) =>
          m.id === meetingId
            ? {
                ...m,
                status: nextStatus,
                actualStartAt:
                  nextStatus === 'in_progress' && !m.actualStartAt ? now : m.actualStartAt,
                actualEndAt:
                  nextStatus === 'completed' ? now : m.actualEndAt,
                updatedAt: now,
              }
            : m
        ),
        calEntries: (prev.calEntries ?? []).map((e) =>
          e.id === mtg.calendarEntryId
            ? {
                ...e,
                status:
                  nextStatus === 'cancelled'
                    ? 'cancelled'
                    : nextStatus === 'completed'
                      ? 'completed'
                      : 'confirmed',
                updatedAt: now,
              }
            : e
        ),
        calResourceReservations:
          nextStatus === 'cancelled'
            ? (prev.calResourceReservations ?? []).map((r) =>
                (r.meetingId === meetingId || r.calendarEntryId === mtg.calendarEntryId) &&
                (r.status === 'confirmed' || r.status === 'requested')
                  ? { ...r, status: 'cancelled', updatedAt: now }
                  : r
              )
            : prev.calResourceReservations ?? [],
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          meetingId,
          'meeting',
          meetingId,
          `status_${nextStatus}`,
          `وضعیت جلسه از «${mtg.status}» به «${nextStatus}» تغییر یافت.`
        ),
      }));
      pushToast({ tone: 'success', title: 'وضعیت جلسه به‌روزرسانی شد' });
      return { ok: true, message: 'وضعیت جلسه تغییر کرد.' };
    },
    [allWorkspaceMeetings, updateRepo, pushToast]
  );

  /* ==================== Participants, Invitations & Distinct Actual Attendance ==================== */

  const addMeetingParticipant = useCallback(
    (input: {
      meetingId: string;
      displayName: string;
      role: MeetingParticipantRole;
      isEligibleVoter: boolean;
      userId?: string | null;
      participantType?: 'user' | 'external_fictional';
    }): CalMtgOutcome => {
      if (!input.displayName.trim()) return { ok: false, message: 'نام شرکت‌کننده الزامی است.' };
      const id = makeId('mp');
      const now = nowIso();
      const participant: MeetingParticipant = {
        id,
        workspaceId: activeWorkspaceId,
        meetingId: input.meetingId,
        participantType: input.participantType ?? (input.userId ? 'user' : 'external_fictional'),
        userId: input.userId ?? null,
        externalParticipantId: null,
        displayName: input.displayName.trim(),
        role: input.role,
        isEligibleVoter: input.isEligibleVoter,
        invitationStatus: 'sent_local',
        responseStatus: 'pending',
        respondedAt: null,
        createdAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        mtgParticipants: [...(prev.mtgParticipants ?? []), participant],
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          input.meetingId,
          'participant',
          id,
          'participant_invited',
          `«${participant.displayName}» با نقش ${participant.role} به جلسه دعوت شد.`
        ),
      }));
      pushToast({ tone: 'success', title: 'شرکت‌کننده به جلسه دعوت شد', description: participant.displayName });
      return { ok: true, message: 'دعوت‌نامه ثبت شد.', id };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const updateParticipantInvitationResponse = useCallback(
    (participantId: string, responseStatus: InvitationResponseStatus): CalMtgOutcome => {
      updateRepo((prev) => ({
        ...prev,
        mtgParticipants: (prev.mtgParticipants ?? []).map((p) =>
          p.id === participantId ? { ...p, responseStatus, respondedAt: nowIso() } : p
        ),
      }));
      pushToast({ tone: 'info', title: 'پاسخ دعوت‌نامه ثبت شد (جدا از حضور واقعی)' });
      return { ok: true, message: 'پاسخ دعوت‌نامه به‌روزرسانی شد.' };
    },
    [updateRepo, pushToast]
  );

  const recordMeetingAttendance = useCallback(
    (
      meetingId: string,
      meetingParticipantId: string,
      attendanceStatus: MeetingAttendanceStatus,
      notes = ''
    ): CalMtgOutcome => {
      const now = nowIso();
      const existing = allAttendance.find(
        (a) => a.meetingId === meetingId && a.meetingParticipantId === meetingParticipantId
      );
      const part = allParticipants.find((p) => p.id === meetingParticipantId);
      const record: MeetingAttendance = {
        id: existing?.id ?? makeId('matt'),
        workspaceId: activeWorkspaceId,
        meetingId,
        meetingParticipantId,
        attendanceStatus,
        checkedInAt:
          attendanceStatus === 'present' || attendanceStatus === 'late' || attendanceStatus === 'left_early'
            ? existing?.checkedInAt ?? now
            : null,
        checkedOutAt: attendanceStatus === 'left_early' ? now : existing?.checkedOutAt ?? null,
        recordedByUserId: actorUserId,
        recordedByName: actorName,
        notes,
      };
      updateRepo((prev) => ({
        ...prev,
        mtgAttendance: [
          ...(prev.mtgAttendance ?? []).filter(
            (a) => !(a.meetingId === meetingId && a.meetingParticipantId === meetingParticipantId)
          ),
          record,
        ],
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          meetingId,
          'attendance',
          record.id,
          'attendance_recorded',
          `حضور واقعی «${part?.displayName ?? 'عضو'}» با وضعیت ${attendanceStatus} ثبت شد.`
        ),
      }));
      return { ok: true, message: 'حضور و غیاب واقعی ثبت شد.' };
    },
    [activeWorkspaceId, actorUserId, actorName, allAttendance, allParticipants, updateRepo]
  );

  /* ==================== Agenda, Preparation & Discussions ==================== */

  const addAgendaItem = useCallback(
    (input: {
      meetingId: string;
      title: string;
      description?: string;
      ownerName?: string;
      plannedDurationMinutes?: number;
    }): CalMtgOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان بند دستور جلسه الزامی است.' };
      const existing = allAgendaItems.filter((a) => a.meetingId === input.meetingId);
      const id = makeId('ag');
      const item: MeetingAgendaItem = {
        id,
        workspaceId: activeWorkspaceId,
        meetingId: input.meetingId,
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        position: existing.length + 1,
        ownerUserId: actorUserId,
        ownerName: input.ownerName?.trim() || actorName,
        plannedDurationMinutes: Math.max(5, input.plannedDurationMinutes || 15),
        actualDurationMinutes: null,
        status: 'planned',
        relatedEntityType: null,
        relatedEntityId: null,
      };
      updateRepo((prev) => ({
        ...prev,
        mtgAgendaItems: [...(prev.mtgAgendaItems ?? []), item],
      }));
      pushToast({ tone: 'success', title: 'بند دستور جلسه اضافه شد' });
      return { ok: true, message: 'بند دستور جلسه ثبت شد.', id };
    },
    [activeWorkspaceId, actorUserId, actorName, allAgendaItems, updateRepo, pushToast]
  );

  const updateAgendaItemStatus = useCallback(
    (agendaId: string, status: AgendaItemStatus) => {
      updateRepo((prev) => ({
        ...prev,
        mtgAgendaItems: (prev.mtgAgendaItems ?? []).map((a) =>
          a.id === agendaId ? { ...a, status } : a
        ),
      }));
    },
    [updateRepo]
  );

  const reorderAgendaItem = useCallback(
    (meetingId: string, agendaId: string, direction: 'up' | 'down') => {
      const items = allAgendaItems
        .filter((a) => a.meetingId === meetingId)
        .sort((a, b) => a.position - b.position);
      const idx = items.findIndex((a) => a.id === agendaId);
      if (idx === -1) return;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= items.length) return;
      const reordered = [...items];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(swapIdx, 0, moved);
      const posMap = new Map(reordered.map((it, i) => [it.id, i + 1]));
      updateRepo((prev) => ({
        ...prev,
        mtgAgendaItems: (prev.mtgAgendaItems ?? []).map((a) =>
          posMap.has(a.id) ? { ...a, position: posMap.get(a.id)! } : a
        ),
      }));
    },
    [allAgendaItems, updateRepo]
  );

  const addPreparationItem = useCallback(
    (meetingId: string, title: string, responsibleName: string, dueAt: string): CalMtgOutcome => {
      if (!title.trim()) return { ok: false, message: 'عنوان مورد آماده‌سازی الزامی است.' };
      const id = makeId('prep');
      const item: MeetingPreparationItem = {
        id,
        workspaceId: activeWorkspaceId,
        meetingId,
        title: title.trim(),
        responsibleName: responsibleName.trim() || actorName,
        dueAt: dueAt || nowIso().slice(0, 10),
        completed: false,
        linkedTaskId: null,
        supportingDocRef: null,
      };
      updateRepo((prev) => ({
        ...prev,
        mtgPreparationItems: [...(prev.mtgPreparationItems ?? []), item],
      }));
      return { ok: true, message: 'مورد آماده‌سازی ثبت شد.', id };
    },
    [activeWorkspaceId, actorName, updateRepo]
  );

  const togglePreparationItem = useCallback(
    (prepId: string) => {
      updateRepo((prev) => ({
        ...prev,
        mtgPreparationItems: (prev.mtgPreparationItems ?? []).map((p) =>
          p.id === prepId ? { ...p, completed: !p.completed } : p
        ),
      }));
    },
    [updateRepo]
  );

  const addDiscussionRecord = useCallback(
    (input: {
      meetingId: string;
      agendaItemId: string | null;
      summary: string;
      classification: MeetingDiscussionRecord['classification'];
    }): CalMtgOutcome => {
      if (!input.summary.trim()) return { ok: false, message: 'متن مذاکره الزامی است.' };
      const id = makeId('disc');
      const rec: MeetingDiscussionRecord = {
        id,
        workspaceId: activeWorkspaceId,
        meetingId: input.meetingId,
        agendaItemId: input.agendaItemId,
        authorUserId: actorUserId,
        authorName: actorName,
        summary: input.summary.trim(),
        occurredAt: nowIso(),
        classification: input.classification,
      };
      updateRepo((prev) => ({
        ...prev,
        mtgDiscussions: [...(prev.mtgDiscussions ?? []), rec],
      }));
      pushToast({ tone: 'success', title: 'یادداشت مذاکره ثبت شد' });
      return { ok: true, message: 'مذاکره ثبت شد.', id };
    },
    [activeWorkspaceId, actorUserId, actorName, updateRepo, pushToast]
  );

  /* ==================== Versioned Minutes & Workflows Integration ==================== */

  const saveDraftMinutes = useCallback(
    (meetingId: string, summary: string, discussionSummary: string, minutesId?: string): CalMtgOutcome => {
      const now = nowIso();
      if (minutesId) {
        const existing = allMinutes.find((m) => m.id === minutesId);
        if (!existing) return { ok: false, message: 'صورتجلسه یافت نشد.' };
        if (existing.status === 'published' || existing.status === 'superseded') {
          return {
            ok: false,
            message: 'صورتجلسه منتشرشده تغییرناپذیر است. لطفاً نسخه جدید (Revision) ایجاد کنید.',
          };
        }
        updateRepo((prev) => ({
          ...prev,
          mtgMinutes: (prev.mtgMinutes ?? []).map((m) =>
            m.id === minutesId ? { ...m, summary, discussionSummary } : m
          ),
        }));
        pushToast({ tone: 'success', title: 'پیش‌نویس صورتجلسه ذخیره شد' });
        return { ok: true, message: 'پیش‌نویس ذخیره شد.', id: minutesId };
      }

      const { newMinutes } = createNextMinutesRevision({
        existingMinutes: allMinutes,
        meetingId,
        workspaceId: activeWorkspaceId,
        preparedByUserId: actorUserId,
        preparedByName: actorName,
        newId: makeId('min'),
        nowIso: now,
        summary,
        discussionSummary,
      });
      updateRepo((prev) => ({
        ...prev,
        mtgMinutes: [...(prev.mtgMinutes ?? []), newMinutes],
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          meetingId,
          'minutes',
          newMinutes.id,
          'minutes_draft_created',
          `نسخه ${newMinutes.versionNumber} صورتجلسه ایجاد شد.`
        ),
      }));
      pushToast({ tone: 'success', title: `نسخه ${newMinutes.versionNumber} صورتجلسه ایجاد شد` });
      return { ok: true, message: 'پیش‌نویس صورتجلسه ایجاد شد.', id: newMinutes.id };
    },
    [activeWorkspaceId, actorUserId, actorName, allMinutes, updateRepo, pushToast]
  );

  const transitionMinutesStatus = useCallback(
    (minutesId: string, nextStatus: MeetingMinutesStatus, reviewNotes?: string): CalMtgOutcome => {
      const target = allMinutes.find((m) => m.id === minutesId);
      if (!target) return { ok: false, message: 'صورتجلسه یافت نشد.' };
      const check = canTransitionMinutesStatus(target.status, nextStatus);
      if (!check.ok) {
        pushToast({ tone: 'danger', title: 'انتقال وضعیت مجاز نیست', description: check.error });
        return { ok: false, message: check.error || 'تغییر وضعیت مجاز نیست.' };
      }
      const mtg = allWorkspaceMeetings.find((m) => m.id === target.meetingId);
      const mType = mtg ? meetingTypes.find((t) => t.id === mtg.meetingTypeId) : null;
      const now = nowIso();
      let wfInstanceId = target.workflowInstanceId;

      if (nextStatus === 'submitted' && mtg && (mType?.requiresMinutesApproval || mtgSettings.requireWorkflowForFormalMinutes)) {
        const wfOutcome = emitCrossModuleTrigger({
          sourceModule: 'meetings',
          sourceEvent: 'meeting_minutes_submitted',
          sourceEntityType: 'meeting_minutes',
          sourceEntityId: target.id,
          sourceEntityLabel: `${mtg.meetingNumber} — صورتجلسه v${target.versionNumber}`,
          triggerEventId: `mtg-min-sub-${target.id}-${target.versionNumber}`,
          variables: {
            requestTitle: `تأیید صورتجلسه «${mtg.title}» (نسخه ${target.versionNumber})`,
            meetingNumber: mtg.meetingNumber,
            versionNumber: target.versionNumber,
          },
        });
        if (wfOutcome.ok && wfOutcome.id) {
          wfInstanceId = wfOutcome.id;
        }
      }

      updateRepo((prev) => ({
        ...prev,
        mtgMinutes: (prev.mtgMinutes ?? []).map((m) =>
          m.id === minutesId
            ? {
                ...m,
                status: nextStatus,
                reviewNotes: reviewNotes !== undefined ? reviewNotes : m.reviewNotes,
                workflowInstanceId: wfInstanceId,
                submittedAt: nextStatus === 'submitted' ? now : m.submittedAt,
                approvedAt: nextStatus === 'approved' ? now : m.approvedAt,
                publishedAt: nextStatus === 'published' ? now : m.publishedAt,
              }
            : m
        ),
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          target.meetingId,
          'minutes',
          minutesId,
          `minutes_${nextStatus}`,
          `وضعیت نسخه ${target.versionNumber} صورتجلسه به «${nextStatus}» تغییر یافت.`
        ),
      }));
      pushToast({
        tone: 'success',
        title:
          nextStatus === 'published'
            ? `نسخه ${target.versionNumber} صورتجلسه رسماً منتشر شد`
            : nextStatus === 'submitted'
              ? 'صورتجلسه برای بررسی ارسال شد'
              : nextStatus === 'approved'
                ? 'صورتجلسه تأیید شد'
                : 'درخواست اصلاح ثبت شد',
      });
      return { ok: true, message: 'وضعیت صورتجلسه به‌روزرسانی شد.' };
    },
    [allMinutes, allWorkspaceMeetings, meetingTypes, mtgSettings.requireWorkflowForFormalMinutes, emitCrossModuleTrigger, updateRepo, pushToast]
  );

  const createMinutesRevision = useCallback(
    (meetingId: string): CalMtgOutcome => {
      const now = nowIso();
      const { newMinutes, supersededIds } = createNextMinutesRevision({
        existingMinutes: allMinutes,
        meetingId,
        workspaceId: activeWorkspaceId,
        preparedByUserId: actorUserId,
        preparedByName: actorName,
        newId: makeId('min'),
        nowIso: now,
      });
      const supSet = new Set(supersededIds);
      updateRepo((prev) => ({
        ...prev,
        mtgMinutes: [
          ...(prev.mtgMinutes ?? []).map((m) =>
            supSet.has(m.id) ? { ...m, status: 'superseded' as const } : m
          ),
          newMinutes,
        ],
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          meetingId,
          'minutes',
          newMinutes.id,
          'minutes_revision_created',
          `نسخه اصلاحی v${newMinutes.versionNumber} ایجاد شد (نسخه‌های منتشرشده قبلی بدون بازنویسی حفظ شدند).`
        ),
      }));
      pushToast({
        tone: 'success',
        title: `نسخه جدید v${newMinutes.versionNumber} ایجاد شد`,
        description: 'نسخه‌های منتشرشده قبلی برای تاریخچه ممیزی حفظ شدند.',
      });
      return { ok: true, message: 'نسخه جدید ایجاد شد.', id: newMinutes.id };
    },
    [activeWorkspaceId, actorUserId, actorName, allMinutes, updateRepo, pushToast]
  );

  /* ==================== Decisions & Formal Voting ==================== */

  const createMeetingDecision = useCallback(
    (input: {
      meetingId: string;
      agendaItemId?: string | null;
      title: string;
      description: string;
      decisionType: MeetingDecision['decisionType'];
      responsibleName: string;
      dueAt?: string | null;
      status?: MeetingDecisionStatus;
    }): CalMtgOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان مصوبه الزامی است.' };
      const mtg = allWorkspaceMeetings.find((m) => m.id === input.meetingId);
      const policy = mtg?.quorumPolicyId
        ? quorumPolicies.find((q) => q.id === mtg.quorumPolicyId) ?? null
        : null;
      const qRes = evaluateMeetingQuorum({
        policy,
        participants: allParticipants.filter((p) => p.meetingId === input.meetingId),
        attendance: allAttendance.filter((a) => a.meetingId === input.meetingId),
      });

      const seq = mtgSettings.nextDecisionSequence;
      const decisionNumber = `${mtgSettings.decisionNumberPrefix}-${String(seq).padStart(3, '0')}`;
      const id = makeId('dec');
      const now = nowIso();
      const status = input.status ?? 'proposed';
      const dec: MeetingDecision = {
        id,
        workspaceId: activeWorkspaceId,
        meetingId: input.meetingId,
        agendaItemId: input.agendaItemId ?? null,
        decisionNumber,
        title: input.title.trim(),
        description: input.description.trim(),
        decisionType: input.decisionType,
        status,
        implementationStatus: 'not_started',
        responsibleUserId: actorUserId,
        responsibleName: input.responsibleName.trim() || actorName,
        dueAt: input.dueAt || null,
        approvedAt: status === 'adopted' ? now : null,
        quorumSnapshotText: qRes.summaryText,
        supportingRef: null,
        createdAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        mtgDecisions: [...(prev.mtgDecisions ?? []), dec],
        mtgSettingsByWorkspace: {
          ...(prev.mtgSettingsByWorkspace ?? {}),
          [activeWorkspaceId]: { ...mtgSettings, nextDecisionSequence: seq + 1 },
        },
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          input.meetingId,
          'decision',
          id,
          'decision_recorded',
          `مصوبه ${decisionNumber}: «${dec.title}» ثبت شد.`
        ),
      }));
      pushToast({ tone: 'success', title: 'مصوبه ثبت شد', description: decisionNumber });
      return { ok: true, message: 'مصوبه ثبت شد.', id };
    },
    [
      activeWorkspaceId,
      actorUserId,
      actorName,
      allWorkspaceMeetings,
      quorumPolicies,
      allParticipants,
      allAttendance,
      mtgSettings,
      updateRepo,
      pushToast,
    ]
  );

  const updateDecisionStatus = useCallback(
    (decisionId: string, status: MeetingDecisionStatus): CalMtgOutcome => {
      updateRepo((prev) => ({
        ...prev,
        mtgDecisions: (prev.mtgDecisions ?? []).map((d) =>
          d.id === decisionId
            ? { ...d, status, approvedAt: status === 'adopted' ? nowIso() : d.approvedAt }
            : d
        ),
      }));
      pushToast({ tone: 'success', title: 'وضعیت تصویب مصوبه به‌روزرسانی شد' });
      return { ok: true, message: 'وضعیت مصوبه تغییر کرد.' };
    },
    [updateRepo, pushToast]
  );

  const updateDecisionImplementationStatus = useCallback(
    (decisionId: string, implementationStatus: DecisionImplementationStatus): CalMtgOutcome => {
      updateRepo((prev) => ({
        ...prev,
        mtgDecisions: (prev.mtgDecisions ?? []).map((d) =>
          d.id === decisionId ? { ...d, implementationStatus } : d
        ),
      }));
      pushToast({ tone: 'info', title: 'وضعیت اجرای مصوبه به‌روزرسانی شد' });
      return { ok: true, message: 'وضعیت اجرایی تغییر کرد.' };
    },
    [updateRepo, pushToast]
  );

  const createMeetingVote = useCallback(
    (input: {
      meetingId: string;
      decisionId?: string | null;
      title: string;
      description?: string;
      model: MeetingVoteModel;
      thresholdPercent?: number;
      minApprovals?: number | null;
      requireQuorum?: boolean;
      customChoiceLabels?: string[];
    }): CalMtgOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان رأی‌گیری الزامی است.' };
      const id = makeId('vote');
      const options: MeetingVoteOption[] =
        input.model === 'single_choice' && input.customChoiceLabels && input.customChoiceLabels.length >= 2
          ? input.customChoiceLabels.map((lbl, idx) => ({
              id: `${id}-opt-${idx + 1}`,
              label: lbl.trim(),
              kind: 'choice',
            }))
          : [
              { id: `${id}-yes`, label: 'موافق', kind: 'yes' },
              { id: `${id}-no`, label: 'مخالف', kind: 'no' },
              { id: `${id}-abs`, label: 'ممتنع', kind: 'abstain' },
            ];
      const vote: MeetingVote = {
        id,
        workspaceId: activeWorkspaceId,
        meetingId: input.meetingId,
        decisionId: input.decisionId ?? null,
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        model: input.model,
        thresholdPercent: input.thresholdPercent ?? 50,
        minApprovals: input.minApprovals ?? null,
        requireQuorum: input.requireQuorum ?? true,
        status: 'open',
        options,
        ballots: [],
        createdAt: nowIso(),
        closedAt: null,
      };
      updateRepo((prev) => ({
        ...prev,
        mtgVotes: [...(prev.mtgVotes ?? []), vote],
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          input.meetingId,
          'vote',
          id,
          'vote_opened',
          `رأی‌گیری رسمی «${vote.title}» باز شد.`
        ),
      }));
      pushToast({ tone: 'success', title: 'رأی‌گیری رسمی باز شد', description: vote.title });
      return { ok: true, message: 'رأی‌گیری ایجاد شد.', id };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const castVoteBallot = useCallback(
    (voteId: string, meetingParticipantId: string, optionId: string): CalMtgOutcome => {
      const vote = allVotes.find((v) => v.id === voteId);
      if (!vote) return { ok: false, message: 'رأی‌گیری یافت نشد.' };
      const participant = allParticipants.find((p) => p.id === meetingParticipantId);
      if (!participant) return { ok: false, message: 'عضو انتخاب‌شده یافت نشد.' };

      const res = castMeetingBallot({
        vote,
        participant,
        optionId,
        ballotId: makeId('bal'),
        nowIso: nowIso(),
      });
      if (!res.ok || !res.updatedVote) {
        pushToast({ tone: 'danger', title: 'ثبت رأی رد شد', description: res.error });
        return { ok: false, message: res.error || 'خطا در ثبت رأی' };
      }

      updateRepo((prev) => ({
        ...prev,
        mtgVotes: (prev.mtgVotes ?? []).map((v) => (v.id === voteId ? res.updatedVote! : v)),
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          vote.meetingId,
          'vote',
          voteId,
          'ballot_cast',
          `رأی «${participant.displayName}» در رأی‌گیری «${vote.title}» ثبت شد.`
        ),
      }));
      pushToast({ tone: 'success', title: 'رأی ثبت شد', description: participant.displayName });
      return { ok: true, message: 'رأی با موفقیت ثبت شد.' };
    },
    [allVotes, allParticipants, updateRepo, pushToast]
  );

  const closeVoteAndApplyOutcome = useCallback(
    (voteId: string): CalMtgOutcome => {
      const vote = allVotes.find((v) => v.id === voteId);
      if (!vote) return { ok: false, message: 'رأی‌گیری یافت نشد.' };
      const mtg = allWorkspaceMeetings.find((m) => m.id === vote.meetingId);
      const policy = mtg?.quorumPolicyId
        ? quorumPolicies.find((q) => q.id === mtg.quorumPolicyId) ?? null
        : null;
      const mtgParts = allParticipants.filter((p) => p.meetingId === vote.meetingId);
      const mtgAtt = allAttendance.filter((a) => a.meetingId === vote.meetingId);
      const qRes = evaluateMeetingQuorum({ policy, participants: mtgParts, attendance: mtgAtt });
      const evalRes = evaluateMeetingVote({ vote, participants: mtgParts, quorumResult: qRes });
      const now = nowIso();

      updateRepo((prev) => ({
        ...prev,
        mtgVotes: (prev.mtgVotes ?? []).map((v) =>
          v.id === voteId ? { ...v, status: 'closed', closedAt: now } : v
        ),
        mtgDecisions: vote.decisionId
          ? (prev.mtgDecisions ?? []).map((d) =>
              d.id === vote.decisionId
                ? {
                    ...d,
                    status: evalRes.adopted ? 'adopted' : 'rejected',
                    approvedAt: evalRes.adopted ? now : null,
                    quorumSnapshotText: qRes.summaryText,
                  }
                : d
            )
          : prev.mtgDecisions ?? [],
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          vote.meetingId,
          'vote',
          voteId,
          'vote_closed',
          `رأی‌گیری بسته شد: ${evalRes.summaryText}`
        ),
      }));
      pushToast({
        tone: evalRes.adopted ? 'success' : 'warning',
        title: evalRes.adopted ? 'رأی‌گیری بسته و مصوبه تصویب شد' : 'رأی‌گیری بسته شد (عدم تصویب)',
        description: evalRes.summaryText,
      });
      return { ok: true, message: evalRes.summaryText };
    },
    [allVotes, allWorkspaceMeetings, quorumPolicies, allParticipants, allAttendance, updateRepo, pushToast]
  );

  /* ==================== Action Items, Idempotent Tasks Sync & CRM Outcome Link ==================== */

  const createActionItem = useCallback(
    (input: {
      meetingId: string;
      decisionId?: string | null;
      title: string;
      description?: string;
      ownerName: string;
      dueAt: string;
      priority: MeetingActionItem['priority'];
    }): CalMtgOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان اقدام پیگیری الزامی است.' };
      const id = makeId('mact');
      const item: MeetingActionItem = {
        id,
        workspaceId: activeWorkspaceId,
        meetingId: input.meetingId,
        decisionId: input.decisionId ?? null,
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        ownerUserId: actorUserId,
        ownerName: input.ownerName.trim() || actorName,
        dueAt: input.dueAt || nowIso().slice(0, 10),
        priority: input.priority,
        status: 'open',
        cancelReason: null,
        taskId: null,
        completedAt: null,
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        mtgActionItems: [...(prev.mtgActionItems ?? []), item],
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          input.meetingId,
          'action_item',
          id,
          'action_created',
          `اقدام پیگیری «${item.title}» ثبت شد.`
        ),
      }));
      pushToast({ tone: 'success', title: 'اقدام پیگیری ثبت شد' });
      return { ok: true, message: 'اقدام پیگیری اضافه شد.', id };
    },
    [activeWorkspaceId, actorUserId, actorName, updateRepo, pushToast]
  );

  const updateActionItemStatus = useCallback(
    (actionId: string, status: MeetingActionItemStatus, cancelReason?: string): CalMtgOutcome => {
      const now = nowIso();
      updateRepo((prev) => ({
        ...prev,
        mtgActionItems: (prev.mtgActionItems ?? []).map((a) =>
          a.id === actionId
            ? {
                ...a,
                status,
                completedAt: status === 'completed' ? now : a.completedAt,
                cancelReason: status === 'cancelled' ? cancelReason || 'لغو توسط پیگیرکننده' : a.cancelReason,
              }
            : a
        ),
      }));
      return { ok: true, message: 'وضعیت اقدام پیگیری به‌روزرسانی شد.' };
    },
    [updateRepo]
  );

  /**
   * Idempotently creates or updates an authoritative PmTask in the Tasks module (`repo.pmTasks`)
   * without ever creating duplicates when triggered repeatedly!
   */
  const syncActionItemToTask = useCallback(
    (actionId: string): CalMtgOutcome => {
      const action = allActionItems.find((a) => a.id === actionId);
      if (!action) return { ok: false, message: 'اقدام پیگیری یافت نشد.' };
      const mtg = allWorkspaceMeetings.find((m) => m.id === action.meetingId);
      const existingTask = action.taskId
        ? (repo.pmTasks ?? []).find((t) => t.id === action.taskId)
        : null;
      const now = nowIso();
      const todayIso = now.slice(0, 10);

      if (existingTask) {
        updateRepo((prev) => ({
          ...prev,
          pmTasks: (prev.pmTasks ?? []).map((t) =>
            t.id === existingTask.id
              ? {
                  ...t,
                  title: action.title,
                  assigneeName: action.ownerName,
                  dueDate: action.dueAt || t.dueDate,
                  status:
                    action.status === 'completed'
                      ? 'done'
                      : action.status === 'in_progress'
                        ? 'in_progress'
                        : action.status === 'cancelled'
                          ? 'cancelled'
                          : t.status,
                  updatedAt: now,
                }
              : t
          ),
        }));
        pushToast({
          tone: 'info',
          title: 'وظیفه مرتبط در ماژول وظایف همگام‌سازی شد',
          description: `کد وظیفه: ${existingTask.code} (بدون ایجاد تکرار)`,
        });
        return { ok: true, message: 'وظیفه موجود همگام‌سازی شد.', id: existingTask.id };
      }

      const taskId = makeId('task-mtg');
      const taskCode = `MTG-TSK-${String((repo.pmTasks?.length ?? 0) + 1).padStart(3, '0')}`;
      const projectId =
        mtg?.sourceModule === 'projects' && mtg.sourceEntityId ? mtg.sourceEntityId : null;
      const newTask: PmTask = {
        id: taskId,
        workspaceId: activeWorkspaceId,
        projectId,
        phaseId: null,
        workPackageId: null,
        parentTaskId: null,
        code: taskCode,
        title: action.title,
        description: `${action.description || ''}\n[ایجادشده از جلسه ${mtg?.meetingNumber ?? ''}: ${mtg?.title ?? ''}]`.trim(),
        taskType: 'meeting_action',
        status: action.status === 'completed' ? 'done' : action.status === 'in_progress' ? 'in_progress' : 'todo',
        priority: action.priority,
        assigneeEmployeeId: null,
        assigneeName: action.ownerName,
        reporterName: actorName,
        startDate: todayIso,
        dueDate: action.dueAt || todayIso,
        completedAt: action.status === 'completed' ? now : null,
        estimatedHours: 4,
        loggedHours: 0,
        weight: 1,
        checklist: [],
        recurrence: 'none',
        nextRecurrenceDate: null,
        constraintType: 'asap',
        constraintDate: null,
        tags: ['مصوبه جلسه', mtg?.meetingNumber ?? 'MTG'],
        customFieldValues: { sourceMeetingId: action.meetingId, sourceActionItemId: action.id },
        history: [
          {
            id: makeId('thist'),
            timestamp: now,
            actorName,
            action: 'ایجاد خودکار از اقدام پیگیری جلسه',
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        pmTasks: [...(prev.pmTasks ?? []), newTask],
        mtgActionItems: (prev.mtgActionItems ?? []).map((a) =>
          a.id === actionId ? { ...a, taskId } : a
        ),
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          action.meetingId,
          'action_item',
          actionId,
          'synced_to_tasks',
          `وظیفه معتبر ${taskCode} در ماژول وظایف ایجاد و متصل شد.`
        ),
      }));
      pushToast({
        tone: 'success',
        title: 'وظیفه در ماژول وظایف ایجاد و متصل شد',
        description: `کد وظیفه: ${taskCode}`,
      });
      return { ok: true, message: 'وظیفه در ماژول Tasks ایجاد شد.', id: taskId };
    },
    [allActionItems, allWorkspaceMeetings, repo.pmTasks, activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  /**
   * Idempotently links or updates a client meeting outcome in CRM Activities without creating duplicates.
   */
  const linkMeetingOutcomeToCrm = useCallback(
    (meetingId: string, outcomeSummary: string): CalMtgOutcome => {
      const mtg = allWorkspaceMeetings.find((m) => m.id === meetingId);
      if (!mtg) return { ok: false, message: 'جلسه یافت نشد.' };
      const now = nowIso();

      if (mtg.linkedCrmActivityId) {
        updateRepo((prev) => ({
          ...prev,
          crmActivities: (prev.crmActivities ?? []).map((a) =>
            a.id === mtg.linkedCrmActivityId
              ? { ...a, outcome: outcomeSummary, status: 'completed', completedAt: now, updatedAt: now }
              : a
          ),
        }));
        pushToast({ tone: 'info', title: 'نتیجه جلسه در فعالیت CRM به‌روزرسانی شد' });
        return { ok: true, message: 'فعالیت CRM به‌روزرسانی شد.', id: mtg.linkedCrmActivityId };
      }

      const crmActId = makeId('crm-mtg');
      const newCrmAct: CRMActivity = {
        id: crmActId,
        workspaceId: activeWorkspaceId,
        activityType: 'meeting',
        title: `جلسه: ${mtg.title}`,
        description: mtg.purpose,
        contactId: null,
        companyId: null,
        leadId: null,
        opportunityId: mtg.sourceModule === 'crm' ? mtg.sourceEntityId : null,
        assignedUserId: actorUserId,
        assignedUserName: actorName,
        status: 'completed',
        scheduledAt: mtg.scheduledStartAt,
        completedAt: now,
        outcome: outcomeSummary || 'خروجی و مصوبات جلسه ثبت شد.',
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        crmActivities: [...(prev.crmActivities ?? []), newCrmAct],
        mtgMeetings: (prev.mtgMeetings ?? []).map((m) =>
          m.id === meetingId ? { ...m, linkedCrmActivityId: crmActId } : m
        ),
        mtgAuditEvents: appendMtgAudit(
          prev.mtgAuditEvents ?? [],
          meetingId,
          'meeting',
          meetingId,
          'crm_outcome_linked',
          'خروجی جلسه به صورت یکتا در فعالیت‌های CRM ثبت شد.'
        ),
      }));
      pushToast({ tone: 'success', title: 'نتیجه جلسه در CRM ثبت و متصل شد' });
      return { ok: true, message: 'فعالیت CRM ایجاد شد.', id: crmActId };
    },
    [allWorkspaceMeetings, activeWorkspaceId, actorUserId, actorName, updateRepo, pushToast]
  );

  /* ==================== Meeting Administration ==================== */

  const createMeetingType = useCallback(
    (input: {
      name: string;
      key: MeetingCategoryKey;
      defaultDurationMinutes: number;
      requiresQuorum: boolean;
      requiresMinutesApproval: boolean;
      votingEnabled: boolean;
      defaultConfidentiality: MeetingConfidentiality;
    }): CalMtgOutcome => {
      if (!input.name.trim()) return { ok: false, message: 'نام نوع جلسه الزامی است.' };
      const id = makeId('mtype');
      const mt: MeetingType = {
        id,
        workspaceId: activeWorkspaceId,
        key: input.key,
        name: input.name.trim(),
        defaultDurationMinutes: Math.max(15, input.defaultDurationMinutes || 60),
        requiresQuorum: input.requiresQuorum,
        defaultQuorumPolicyId: input.requiresQuorum ? quorumPolicies[0]?.id ?? null : null,
        requiresMinutesApproval: input.requiresMinutesApproval,
        votingEnabled: input.votingEnabled,
        defaultConfidentiality: input.defaultConfidentiality,
        isActive: true,
      };
      updateRepo((prev) => ({
        ...prev,
        mtgTypes: [...(prev.mtgTypes ?? []), mt],
      }));
      pushToast({ tone: 'success', title: 'نوع جلسه جدید ثبت شد', description: mt.name });
      return { ok: true, message: 'نوع جلسه ایجاد شد.', id };
    },
    [activeWorkspaceId, quorumPolicies, updateRepo, pushToast]
  );

  const createQuorumPolicy = useCallback(
    (input: {
      name: string;
      minAttendeeCount: number | null;
      minEligiblePercent: number | null;
      requiredRoles: MeetingParticipantRole[];
      description: string;
    }): CalMtgOutcome => {
      if (!input.name.trim()) return { ok: false, message: 'نام سیاست حدنصاب الزامی است.' };
      const id = makeId('qp');
      const pol: MeetingQuorumPolicy = {
        id,
        workspaceId: activeWorkspaceId,
        name: input.name.trim(),
        minAttendeeCount: input.minAttendeeCount,
        minEligiblePercent: input.minEligiblePercent,
        requiredRoles: input.requiredRoles,
        description: input.description.trim(),
      };
      updateRepo((prev) => ({
        ...prev,
        mtgQuorumPolicies: [...(prev.mtgQuorumPolicies ?? []), pol],
      }));
      pushToast({ tone: 'success', title: 'سیاست حدنصاب ایجاد شد', description: pol.name });
      return { ok: true, message: 'سیاست حدنصاب ثبت شد.', id };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const createMeetingTemplate = useCallback(
    (input: {
      name: string;
      description: string;
      meetingTypeId: string;
      suggestedDurationMinutes: number;
      agendaLines: string[];
      prepLines: string[];
    }): CalMtgOutcome => {
      if (!input.name.trim()) return { ok: false, message: 'نام الگو الزامی است.' };
      const id = makeId('mtpl');
      const tpl: MeetingTemplate = {
        id,
        workspaceId: activeWorkspaceId,
        name: input.name.trim(),
        description: input.description.trim(),
        meetingTypeId: input.meetingTypeId,
        suggestedDurationMinutes: Math.max(15, input.suggestedDurationMinutes || 60),
        quorumPolicyId: null,
        agendaItems: input.agendaLines
          .filter((l) => l.trim())
          .map((l) => ({ title: l.trim(), description: '', plannedDurationMinutes: 15 })),
        preparationItems: input.prepLines
          .filter((l) => l.trim())
          .map((l) => ({ title: l.trim(), responsibleRoleHint: 'دبیر جلسه' })),
        minutesStructureHint: 'خلاصه مذاکرات، مصوبات و اقدامات پیگیری',
        defaultFollowUpNote: 'بررسی مصوبات باز در جلسه بعدی',
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        mtgTemplates: [...(prev.mtgTemplates ?? []), tpl],
      }));
      pushToast({ tone: 'success', title: 'الگوی جلسه ذخیره شد', description: tpl.name });
      return { ok: true, message: 'الگو ثبت شد.', id };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const updateMeetingSettings = useCallback(
    (patch: Partial<MeetingSettingsConfig>) => {
      updateRepo((prev) => ({
        ...prev,
        mtgSettingsByWorkspace: {
          ...(prev.mtgSettingsByWorkspace ?? {}),
          [activeWorkspaceId]: {
            ...mtgSettings,
            ...patch,
          },
        },
      }));
      pushToast({ tone: 'success', title: 'تنظیمات جلسات ذخیره شد' });
    },
    [activeWorkspaceId, mtgSettings, updateRepo, pushToast]
  );

  return {
    // Context & RBAC
    activeWorkspaceId,
    actorUserId,
    actorName,
    simulatedRole,
    setSimulatedRole,
    canManageAdmin,
    canViewHrPrivate,
    schemaVersion: repo.schemaVersion,
    migrationMeta: repo.calMtgMigrationMeta,

    // Calendar data
    calSettings,
    allWorkspaceCalendars,
    visibleCalendars,
    memberships,
    entries,
    entryLinks,
    recurrenceRules,
    occurrenceExceptions,
    calendarInvitations,
    reminders,
    dueReminders,
    availabilityRules,
    availabilityExceptions,
    resources,
    reservations,
    calAuditEvents,
    workspaceEmployees,
    workspaceApprovedLeaves,
    crossModuleProjections,
    getExpandedOccurrences,
    checkLiveConflicts,
    calendarAnalytics,

    // Meetings data
    mtgSettings,
    quorumPolicies,
    meetingTypes,
    meetingTemplates,
    meetingSeries,
    allWorkspaceMeetings,
    visibleMeetings,
    allParticipants,
    allAttendance,
    allAgendaItems,
    allPreparationItems,
    allDiscussions,
    allMinutes,
    allDecisions,
    allVotes,
    allActionItems,
    mtgAuditEvents,
    meetingAnalytics,
    pmTasks: (repo.pmTasks ?? []).filter((t) => t.workspaceId === activeWorkspaceId),

    // Calendar mutations
    createCalendar,
    archiveCalendar,
    addCalendarMembership,
    createCalendarEntry,
    cancelCalendarEntry,
    applyOccurrenceException,
    respondToCalendarInvitation,
    dismissReminder,
    advanceDemoClockAndProcessReminders,
    createAvailabilityRule,
    createAvailabilityException,
    deleteAvailabilityException,
    createBookableResource,
    updateBookableResourceStatus,
    bookResourceReservation,
    transitionReservationStatus,
    exportCalendarJson,
    exportCalendarIcs,
    importCalendarText,
    updateCalendarSettings,
    runV11MigrationSync,
    getV11BackupJson,

    // Meetings mutations
    createMeeting,
    createMeetingFromTemplate,
    materializeNextSeriesOccurrence,
    rescheduleMeeting,
    transitionMeetingLifecycle,
    addMeetingParticipant,
    updateParticipantInvitationResponse,
    recordMeetingAttendance,
    addAgendaItem,
    updateAgendaItemStatus,
    reorderAgendaItem,
    addPreparationItem,
    togglePreparationItem,
    addDiscussionRecord,
    saveDraftMinutes,
    transitionMinutesStatus,
    createMinutesRevision,
    createMeetingDecision,
    updateDecisionStatus,
    updateDecisionImplementationStatus,
    createMeetingVote,
    castVoteBallot,
    closeVoteAndApplyOutcome,
    createActionItem,
    updateActionItemStatus,
    syncActionItemToTask,
    linkMeetingOutcomeToCrm,
    createMeetingType,
    createQuorumPolicy,
    createMeetingTemplate,
    updateMeetingSettings,
  };
}
