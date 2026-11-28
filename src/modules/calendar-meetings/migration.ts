/* ==================== TADBIR Comprehensive — Non-Destructive Schema v11 Migration (Calendar & Meetings 2.0) ==================== */
/* Preserves all existing repository records, adopts legacy pmMeetings without deleting or duplicating them, strictly idempotent */

import type { EngagementRepositoryState } from '../engagement/types';
import { localDateTimeToUtcIso } from './engine';
import {
  createDefaultCalendarSettings,
  createDefaultMeetingSettings,
  createInitialCalendarMeetingsSeedSlice,
} from './seedData';
import type { CalendarEntry, CalendarMeetingsMigrationMeta, Meeting } from './types';

export const CALENDAR_MEETINGS_SCHEMA_VERSION = 11;

export function migrateRepoToCalendarMeetingsV11(
  repo: EngagementRepositoryState,
  options?: { nowIso?: string; explicitReRun?: boolean }
): EngagementRepositoryState {
  const now = options?.nowIso ?? new Date().toISOString().slice(0, 10);
  const seed = createInitialCalendarMeetingsSeedSlice();
  const prevVersion = typeof repo.schemaVersion === 'number' ? repo.schemaVersion : 10;

  const calDefinitions =
    Array.isArray(repo.calDefinitions) && repo.calDefinitions.length > 0
      ? [...repo.calDefinitions]
      : [...seed.calDefinitions];
  const calMemberships =
    Array.isArray(repo.calMemberships) && repo.calMemberships.length > 0
      ? [...repo.calMemberships]
      : [...seed.calMemberships];
  const calEntries: CalendarEntry[] =
    Array.isArray(repo.calEntries) && repo.calEntries.length > 0
      ? [...repo.calEntries]
      : [...seed.calEntries];
  const calEntryLinks =
    Array.isArray(repo.calEntryLinks) && repo.calEntryLinks.length > 0
      ? [...repo.calEntryLinks]
      : [...seed.calEntryLinks];
  const calRecurrenceRules =
    Array.isArray(repo.calRecurrenceRules) && repo.calRecurrenceRules.length > 0
      ? [...repo.calRecurrenceRules]
      : [...seed.calRecurrenceRules];
  const calOccurrenceExceptions = Array.isArray(repo.calOccurrenceExceptions)
    ? [...repo.calOccurrenceExceptions]
    : [...seed.calOccurrenceExceptions];
  const calInvitations = Array.isArray(repo.calInvitations)
    ? [...repo.calInvitations]
    : [...seed.calInvitations];
  const calReminders = Array.isArray(repo.calReminders)
    ? [...repo.calReminders]
    : [...seed.calReminders];
  const calAvailabilityRules =
    Array.isArray(repo.calAvailabilityRules) && repo.calAvailabilityRules.length > 0
      ? [...repo.calAvailabilityRules]
      : [...seed.calAvailabilityRules];
  const calAvailabilityExceptions = Array.isArray(repo.calAvailabilityExceptions)
    ? [...repo.calAvailabilityExceptions]
    : [...seed.calAvailabilityExceptions];
  const calBookableResources =
    Array.isArray(repo.calBookableResources) && repo.calBookableResources.length > 0
      ? [...repo.calBookableResources]
      : [...seed.calBookableResources];
  const calResourceReservations = Array.isArray(repo.calResourceReservations)
    ? [...repo.calResourceReservations]
    : [...seed.calResourceReservations];
  const calAuditEvents = Array.isArray(repo.calAuditEvents)
    ? [...repo.calAuditEvents]
    : [...seed.calAuditEvents];

  const mtgQuorumPolicies =
    Array.isArray(repo.mtgQuorumPolicies) && repo.mtgQuorumPolicies.length > 0
      ? [...repo.mtgQuorumPolicies]
      : [...seed.mtgQuorumPolicies];
  const mtgTypes =
    Array.isArray(repo.mtgTypes) && repo.mtgTypes.length > 0
      ? [...repo.mtgTypes]
      : [...seed.mtgTypes];
  const mtgTemplates =
    Array.isArray(repo.mtgTemplates) && repo.mtgTemplates.length > 0
      ? [...repo.mtgTemplates]
      : [...seed.mtgTemplates];
  const mtgSeries = Array.isArray(repo.mtgSeries) ? [...repo.mtgSeries] : [...seed.mtgSeries];
  const mtgMeetings: Meeting[] =
    Array.isArray(repo.mtgMeetings) && repo.mtgMeetings.length > 0
      ? [...repo.mtgMeetings]
      : [...seed.mtgMeetings];
  const mtgParticipants =
    Array.isArray(repo.mtgParticipants) && repo.mtgParticipants.length > 0
      ? [...repo.mtgParticipants]
      : [...seed.mtgParticipants];
  const mtgAttendance = Array.isArray(repo.mtgAttendance)
    ? [...repo.mtgAttendance]
    : [...seed.mtgAttendance];
  const mtgAgendaItems =
    Array.isArray(repo.mtgAgendaItems) && repo.mtgAgendaItems.length > 0
      ? [...repo.mtgAgendaItems]
      : [...seed.mtgAgendaItems];
  const mtgPreparationItems = Array.isArray(repo.mtgPreparationItems)
    ? [...repo.mtgPreparationItems]
    : [...seed.mtgPreparationItems];
  const mtgDiscussions = Array.isArray(repo.mtgDiscussions)
    ? [...repo.mtgDiscussions]
    : [...seed.mtgDiscussions];
  const mtgMinutes = Array.isArray(repo.mtgMinutes) ? [...repo.mtgMinutes] : [...seed.mtgMinutes];
  const mtgDecisions = Array.isArray(repo.mtgDecisions)
    ? [...repo.mtgDecisions]
    : [...seed.mtgDecisions];
  const mtgVotes = Array.isArray(repo.mtgVotes) ? [...repo.mtgVotes] : [...seed.mtgVotes];
  const mtgActionItems = Array.isArray(repo.mtgActionItems)
    ? [...repo.mtgActionItems]
    : [...seed.mtgActionItems];
  const mtgAuditEvents = Array.isArray(repo.mtgAuditEvents)
    ? [...repo.mtgAuditEvents]
    : [...seed.mtgAuditEvents];

  const calSettingsByWorkspace = {
    ...seed.calSettingsByWorkspace,
    ...(repo.calSettingsByWorkspace ?? {}),
  };
  const mtgSettingsByWorkspace = {
    ...seed.mtgSettingsByWorkspace,
    ...(repo.mtgSettingsByWorkspace ?? {}),
  };

  // Non-destructive idempotent adoption of legacy pmMeetings from Projects module
  const legacyPmMeetings = Array.isArray(repo.pmMeetings) ? repo.pmMeetings : [];
  const existingMeetingIds = new Set(mtgMeetings.map((m) => m.id));
  const existingLegacyIds = new Set(
    mtgMeetings.map((m) => m.legacySourceId).filter((x): x is string => Boolean(x))
  );
  const existingEntryIds = new Set(calEntries.map((e) => e.id));
  const warnings: string[] = [];
  let adoptedLegacyProjectMeetingsCount = 0;

  for (const pmMt of legacyPmMeetings) {
    const stableMtgId = `mtg-legacy-${pmMt.id}`;
    const stableCalId = `cal-legacy-${pmMt.id}`;
    if (existingMeetingIds.has(stableMtgId) || existingLegacyIds.has(pmMt.id)) {
      continue;
    }

    const wsId = pmMt.workspaceId || 'ws-personal-main';
    const tz = calSettingsByWorkspace[wsId]?.defaultTimezone ?? 'Asia/Tehran';
    const datePart = (pmMt.meetingDate || now).slice(0, 10);
    const startIso = localDateTimeToUtcIso(datePart, '10:00', tz);
    const endIso = localDateTimeToUtcIso(datePart, '11:00', tz);

    if (!existingEntryIds.has(stableCalId)) {
      calEntries.push({
        id: stableCalId,
        workspaceId: wsId,
        title: pmMt.title || 'جلسه پروژه (منتقل‌شده از نسخه پیشین)',
        description: pmMt.notes || pmMt.decisionsSummary || '',
        entryType: 'meeting',
        startAt: startIso,
        endAt: endIso,
        timezone: tz,
        allDay: false,
        status: 'completed',
        visibility: 'workspace',
        ownerUserId: 'usr-1001',
        ownerName: 'سارا رضایی',
        recurrenceRuleId: null,
        sourceModule: 'projects',
        sourceEntityType: 'pm_project',
        sourceEntityId: pmMt.projectId,
        locationReference: null,
        createdAt: pmMt.createdAt || now,
        updatedAt: now,
      });
      existingEntryIds.add(stableCalId);
    }

    const defaultMtgType =
      mtgTypes.find((t) => t.workspaceId === wsId && t.key === 'project_meeting') ??
      mtgTypes.find((t) => t.workspaceId === wsId) ??
      mtgTypes[0];

    mtgMeetings.push({
      id: stableMtgId,
      workspaceId: wsId,
      meetingNumber: `MTG-LEG-${pmMt.id.slice(-4).toUpperCase()}`,
      title: pmMt.title || 'جلسه پروژه (منتقل‌شده)',
      purpose: pmMt.decisionsSummary || 'سابقه جلسه ثبت‌شده در ماژول پروژه (حفظ‌شده در مهاجرت غیرمخرب v11)',
      description: pmMt.notes || '',
      meetingTypeId: defaultMtgType?.id ?? 'mtype-pers-prj',
      organizerUserId: 'usr-1001',
      organizerName: 'سارا رضایی',
      chairpersonName: null,
      secretaryName: null,
      calendarEntryId: stableCalId,
      recurrenceSeriesId: null,
      occurrenceKey: `${stableCalId}::${datePart}`,
      sourceModule: 'projects',
      sourceEntityType: 'pm_project',
      sourceEntityId: pmMt.projectId,
      sourceEntityLabel: `پروژه ${pmMt.projectId}`,
      previousMeetingId: null,
      confidentiality: 'standard',
      status: 'completed',
      scheduledStartAt: startIso,
      scheduledEndAt: endIso,
      actualStartAt: startIso,
      actualEndAt: endIso,
      timezone: tz,
      location: 'ثبت‌شده در سابقه پروژه',
      quorumPolicyId: null,
      legacySourceId: pmMt.id,
      createdAt: pmMt.createdAt || now,
      updatedAt: now,
    });
    existingMeetingIds.add(stableMtgId);
    existingLegacyIds.add(pmMt.id);
    adoptedLegacyProjectMeetingsCount += 1;

    if (!pmMt.meetingDate) {
      warnings.push(`جلسه قدیمی ${pmMt.id} فاقد تاریخ صریح بود و با تاریخ مبنا نگاشت شد.`);
    }
  }

  // Ensure every workspace represented in definitions has settings
  for (const cal of calDefinitions) {
    if (!calSettingsByWorkspace[cal.workspaceId]) {
      calSettingsByWorkspace[cal.workspaceId] = createDefaultCalendarSettings(cal.workspaceId);
    }
    if (!mtgSettingsByWorkspace[cal.workspaceId]) {
      mtgSettingsByWorkspace[cal.workspaceId] = createDefaultMeetingSettings(cal.workspaceId);
    }
  }

  const prevRuns = repo.calMtgMigrationMeta?.migrationRuns ?? 0;
  const shouldIncrementRun =
    prevVersion < CALENDAR_MEETINGS_SCHEMA_VERSION ||
    !repo.calMtgMigrationMeta ||
    Boolean(options?.explicitReRun);

  const calMtgMigrationMeta: CalendarMeetingsMigrationMeta = {
    schemaVersion: CALENDAR_MEETINGS_SCHEMA_VERSION,
    migratedAt: now,
    adoptedLegacyProjectMeetingsCount:
      (repo.calMtgMigrationMeta?.adoptedLegacyProjectMeetingsCount ?? 0) +
      adoptedLegacyProjectMeetingsCount,
    preservedCalendarsCount: calDefinitions.length,
    preservedMeetingsCount: mtgMeetings.length,
    warnings: [...(repo.calMtgMigrationMeta?.warnings ?? []), ...warnings],
    migrationRuns: shouldIncrementRun ? prevRuns + 1 : Math.max(1, prevRuns),
  };

  return {
    ...repo,
    schemaVersion: Math.max(prevVersion, CALENDAR_MEETINGS_SCHEMA_VERSION),
    calDefinitions,
    calMemberships,
    calEntries,
    calEntryLinks,
    calRecurrenceRules,
    calOccurrenceExceptions,
    calInvitations,
    calReminders,
    calAvailabilityRules,
    calAvailabilityExceptions,
    calBookableResources,
    calResourceReservations,
    calSettingsByWorkspace,
    calAuditEvents,
    mtgQuorumPolicies,
    mtgTypes,
    mtgTemplates,
    mtgSeries,
    mtgMeetings,
    mtgParticipants,
    mtgAttendance,
    mtgAgendaItems,
    mtgPreparationItems,
    mtgDiscussions,
    mtgMinutes,
    mtgDecisions,
    mtgVotes,
    mtgActionItems,
    mtgSettingsByWorkspace,
    mtgAuditEvents,
    calMtgMigrationMeta,
  };
}

export function createCalendarMeetingsBackupJson(repo: EngagementRepositoryState): string {
  const payload = {
    exportedAt: new Date().toISOString(),
    schemaVersion: repo.schemaVersion,
    calDefinitions: repo.calDefinitions,
    calMemberships: repo.calMemberships,
    calEntries: repo.calEntries,
    calEntryLinks: repo.calEntryLinks,
    calRecurrenceRules: repo.calRecurrenceRules,
    calOccurrenceExceptions: repo.calOccurrenceExceptions,
    calInvitations: repo.calInvitations,
    calReminders: repo.calReminders,
    calAvailabilityRules: repo.calAvailabilityRules,
    calAvailabilityExceptions: repo.calAvailabilityExceptions,
    calBookableResources: repo.calBookableResources,
    calResourceReservations: repo.calResourceReservations,
    mtgQuorumPolicies: repo.mtgQuorumPolicies,
    mtgTypes: repo.mtgTypes,
    mtgTemplates: repo.mtgTemplates,
    mtgSeries: repo.mtgSeries,
    mtgMeetings: repo.mtgMeetings,
    mtgParticipants: repo.mtgParticipants,
    mtgAttendance: repo.mtgAttendance,
    mtgAgendaItems: repo.mtgAgendaItems,
    mtgPreparationItems: repo.mtgPreparationItems,
    mtgDiscussions: repo.mtgDiscussions,
    mtgMinutes: repo.mtgMinutes,
    mtgDecisions: repo.mtgDecisions,
    mtgVotes: repo.mtgVotes,
    mtgActionItems: repo.mtgActionItems,
    calMtgMigrationMeta: repo.calMtgMigrationMeta,
  };
  return JSON.stringify(payload, null, 2);
}
