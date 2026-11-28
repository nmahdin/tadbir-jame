/* ==================== TADBIR Comprehensive — Calendar & Meetings 2.0 Pure Domain Engine ==================== */
/* Half-open [start, end) interval math, timezone/DST helpers, bounded recurrence + exceptions, availability & conflict engine (incl. HRM leave), resource booking exclusivity, cross-module projections, quorum, voting, versioned minutes, ICS/JSON import-export, and derived analytics */

import type { CRMActivity } from '../crm/types';
import type { EventRecord, EventSession } from '../engagement/types';
import type { LeaveRequest } from '../hrm/types';
import type { PmMilestone, PmTask } from '../projects/types';
import type { Goal, GoalMilestone, Habit, HabitReminder } from '../goals-habits/types';
import type { ContentChannel, ContentItem, ContentPublicationPlan } from '../knowledge-ops/types';
import type { OperationalRecord } from '../chat-ops/types';
import type {
  AvailabilityException,
  AvailabilityRule,
  BookableResource,
  CalendarDefinition,
  CalendarEntry,
  CalendarEntryCalendarLink,
  CalendarEntryStatus,
  CalendarEntryType,
  CalendarMembership,
  CalendarOccurrenceException,
  CalendarRecurrenceRule,
  CalendarReminder,
  CalendarSettingsConfig,
  Meeting,
  MeetingActionItem,
  MeetingAgendaItem,
  MeetingAttendance,
  MeetingDecision,
  MeetingLifecycleStatus,
  MeetingMinutes,
  MeetingMinutesStatus,
  MeetingParticipant,
  MeetingPreparationItem,
  MeetingQuorumPolicy,
  MeetingTemplate,
  MeetingVote,
  MeetingVoteBallot,
  ResourceReservation,
} from './types';

/* ==================== 1. Canonical Time, Half-Open Intervals & Timezone/DST Helpers ==================== */

export function parseInstantMs(iso: string): number {
  if (!iso) return Number.NaN;
  // Date-only string YYYY-MM-DD => treat as UTC midnight start of day for consistent date comparisons
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return Date.parse(`${iso}T00:00:00.000Z`);
  }
  return Date.parse(iso);
}

/**
 * Half-open interval [startAt, endAt) overlap predicate:
 * startA < endB && startB < endA.
 * Back-to-back events (endA === startB) strictly return FALSE.
 */
export function intervalsOverlap(
  startA: string | number,
  endA: string | number,
  startB: string | number,
  endB: string | number
): boolean {
  const sA = typeof startA === 'number' ? startA : parseInstantMs(startA);
  const eA = typeof endA === 'number' ? endA : parseInstantMs(endA);
  const sB = typeof startB === 'number' ? startB : parseInstantMs(startB);
  const eB = typeof endB === 'number' ? endB : parseInstantMs(endB);
  if (!Number.isFinite(sA) || !Number.isFinite(eA) || !Number.isFinite(sB) || !Number.isFinite(eB)) {
    return false;
  }
  if (eA <= sA || eB <= sB) return false;
  return sA < eB && sB < eA;
}

export function validateScheduleInterval(
  startAt: string,
  endAt: string,
  allDay: boolean
): { ok: boolean; durationMinutes: number; isOvernight: boolean; isMultiDay: boolean; error?: string } {
  const sMs = parseInstantMs(startAt);
  const eMs = parseInstantMs(endAt);
  if (!Number.isFinite(sMs) || !Number.isFinite(eMs)) {
    return { ok: false, durationMinutes: 0, isOvernight: false, isMultiDay: false, error: 'فرمت تاریخ یا زمان نامعتبر است.' };
  }
  if (allDay) {
    if (eMs < sMs) {
      return { ok: false, durationMinutes: 0, isOvernight: false, isMultiDay: false, error: 'تاریخ پایان نمی‌تواند پیش از تاریخ شروع باشد.' };
    }
    const daySpan = Math.max(1, Math.round((eMs - sMs) / 86_400_000) + (eMs === sMs ? 0 : 0));
    return {
      ok: true,
      durationMinutes: daySpan * 24 * 60,
      isOvernight: false,
      isMultiDay: startAt.slice(0, 10) !== endAt.slice(0, 10),
    };
  }
  if (eMs <= sMs) {
    return { ok: false, durationMinutes: 0, isOvernight: false, isMultiDay: false, error: 'زمان پایان باید اکیداً بعد از زمان شروع باشد.' };
  }
  const durationMinutes = Math.round((eMs - sMs) / 60_000);
  const startDay = startAt.slice(0, 10);
  const endDay = endAt.slice(0, 10);
  const isMultiDay = startDay !== endDay;
  const isOvernight = isMultiDay && durationMinutes <= 24 * 60;
  return { ok: true, durationMinutes, isOvernight, isMultiDay };
}

export function formatInstantInTimezone(
  iso: string,
  timezone: string,
  options?: { dateOnly?: boolean }
): { dateIso: string; timeHm: string; weekday: number; display: string } {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso) || options?.dateOnly) {
    const d = iso.slice(0, 10);
    const utcDate = new Date(`${d}T12:00:00.000Z`);
    return {
      dateIso: d,
      timeHm: '00:00',
      weekday: utcDate.getUTCDay(),
      display: d,
    };
  }
  const ms = parseInstantMs(iso);
  if (!Number.isFinite(ms)) {
    return { dateIso: '', timeHm: '', weekday: 0, display: iso };
  }
  const dt = new Date(ms);
  const safeTz = timezone || 'Asia/Tehran';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      weekday: 'short',
    }).formatToParts(dt);

    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    const y = get('year');
    const m = get('month');
    const day = get('day');
    const rawH = get('hour');
    const h = rawH === '24' ? '00' : rawH;
    const min = get('minute');
    const wdStr = get('weekday');
    const wdMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const dateIso = `${y}-${m}-${day}`;
    const timeHm = `${h}:${min}`;
    return {
      dateIso,
      timeHm,
      weekday: wdMap[wdStr] ?? dt.getUTCDay(),
      display: `${dateIso} ${timeHm}`,
    };
  } catch {
    const dateIso = dt.toISOString().slice(0, 10);
    const timeHm = dt.toISOString().slice(11, 16);
    return { dateIso, timeHm, weekday: dt.getUTCDay(), display: `${dateIso} ${timeHm}` };
  }
}

/**
 * Resolves a local date (YYYY-MM-DD) + HH:mm in an IANA timezone to a canonical UTC ISO instant.
 * Applies explicit DST transition policy if a spring-forward gap occurs.
 */
export function localDateTimeToUtcIso(
  dateIso: string,
  timeHm: string,
  timezone: string,
  dstPolicy: 'shift_forward' | 'use_earlier_offset' = 'shift_forward'
): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = (timeHm || '09:00').split(':').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return new Date().toISOString();
  }
  const safeTz = timezone || 'Asia/Tehran';
  const targetUtcGuess = Date.UTC(y, m - 1, d, hh || 0, mm || 0, 0);

  try {
    // Compute timezone offset at guess instant using Intl
    const fmt = (ms: number) => {
      const p = formatInstantInTimezone(new Date(ms).toISOString(), safeTz);
      const [py, pm, pd] = p.dateIso.split('-').map(Number);
      const [ph, pmin] = p.timeHm.split(':').map(Number);
      return Date.UTC(py, pm - 1, pd, ph, pmin, 0);
    };
    const projected = fmt(targetUtcGuess);
    let offsetMs = projected - targetUtcGuess;
    let resolvedMs = targetUtcGuess - offsetMs;

    // Second pass to catch DST boundary crossings cleanly
    const verifyProjected = fmt(resolvedMs);
    if (verifyProjected !== targetUtcGuess) {
      const secondOffset = verifyProjected - resolvedMs;
      if (dstPolicy === 'shift_forward') {
        resolvedMs = targetUtcGuess - secondOffset;
      } else {
        resolvedMs = targetUtcGuess - offsetMs;
      }
    }
    return new Date(resolvedMs).toISOString();
  } catch {
    return new Date(targetUtcGuess).toISOString();
  }
}

export function addDaysToDateIso(dateIso: string, days: number): string {
  const [y, m, d] = dateIso.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

export function timeHmToMinutes(hm: string): number {
  const [h, m] = (hm || '00:00').split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

/* ==================== 2. Bounded Recurrence Expansion & Occurrence Exceptions ==================== */

export interface ExpandedCalendarOccurrence {
  occurrenceKey: string;
  calendarEntryId: string;
  recurrenceRuleId: string | null;
  isRecurringInstance: boolean;
  isExceptionModified: boolean;
  title: string;
  description: string;
  entryType: CalendarEntryType;
  startAt: string;
  endAt: string;
  timezone: string;
  allDay: boolean;
  isDateOnlyDeadline: boolean;
  status: CalendarEntryStatus;
  visibility: CalendarEntry['visibility'];
  ownerUserId: string;
  ownerName: string;
  sourceModule: CalendarEntry['sourceModule'];
  sourceEntityType: string | null;
  sourceEntityId: string | null;
  locationReference: string | null;
  calendarIds: string[];
  isReadOnlyProjection: boolean;
}

export function buildOccurrenceKey(calendarEntryId: string, occurrenceDateIso: string): string {
  return `${calendarEntryId}::${occurrenceDateIso.slice(0, 10)}`;
}

/**
 * Expands base CalendarEntries + CalendarRecurrenceRules over a bounded [rangeStartIso, rangeEndIso] window,
 * applying CalendarOccurrenceExceptions (modified, cancelled, future_split) without mutating historical items.
 */
export function expandCalendarEntriesInRange(params: {
  entries: CalendarEntry[];
  entryLinks: CalendarEntryCalendarLink[];
  recurrenceRules: CalendarRecurrenceRule[];
  exceptions: CalendarOccurrenceException[];
  rangeStartIso: string; // YYYY-MM-DD
  rangeEndIso: string; // YYYY-MM-DD
  maxOccurrencesPerSeries?: number;
  dstPolicy?: 'shift_forward' | 'use_earlier_offset';
}): ExpandedCalendarOccurrence[] {
  const {
    entries,
    entryLinks,
    recurrenceRules,
    exceptions,
    rangeStartIso,
    rangeEndIso,
    maxOccurrencesPerSeries = 180,
    dstPolicy = 'shift_forward',
  } = params;

  const rangeStartMs = parseInstantMs(`${rangeStartIso.slice(0, 10)}T00:00:00.000Z`);
  const rangeEndMs = parseInstantMs(`${rangeEndIso.slice(0, 10)}T23:59:59.999Z`);

  const ruleById = new Map(recurrenceRules.map((r) => [r.id, r]));
  const calIdsByEntry = new Map<string, string[]>();
  for (const l of entryLinks) {
    const arr = calIdsByEntry.get(l.calendarEntryId) ?? [];
    if (!arr.includes(l.calendarId)) arr.push(l.calendarId);
    calIdsByEntry.set(l.calendarEntryId, arr);
  }

  const exceptionsByRule = new Map<string, CalendarOccurrenceException[]>();
  for (const ex of exceptions) {
    const arr = exceptionsByRule.get(ex.recurrenceRuleId) ?? [];
    arr.push(ex);
    exceptionsByRule.set(ex.recurrenceRuleId, arr);
  }

  const out: ExpandedCalendarOccurrence[] = [];

  for (const entry of entries) {
    const calendarIds = calIdsByEntry.get(entry.id) ?? [];
    const rule = entry.recurrenceRuleId ? ruleById.get(entry.recurrenceRuleId) ?? null : null;

    if (!rule || rule.status === 'cancelled') {
      const sMs = parseInstantMs(entry.startAt);
      const eMs = entry.allDay
        ? parseInstantMs(`${entry.endAt.slice(0, 10)}T23:59:59.999Z`)
        : parseInstantMs(entry.endAt);
      if (Number.isFinite(sMs) && Number.isFinite(eMs) && sMs <= rangeEndMs && eMs >= rangeStartMs) {
        const localStart = formatInstantInTimezone(entry.startAt, entry.timezone, { dateOnly: entry.allDay });
        out.push({
          occurrenceKey: buildOccurrenceKey(entry.id, localStart.dateIso),
          calendarEntryId: entry.id,
          recurrenceRuleId: null,
          isRecurringInstance: false,
          isExceptionModified: false,
          title: entry.title,
          description: entry.description,
          entryType: entry.entryType,
          startAt: entry.startAt,
          endAt: entry.endAt,
          timezone: entry.timezone,
          allDay: entry.allDay,
          isDateOnlyDeadline: Boolean(entry.isDateOnlyDeadline),
          status: entry.status,
          visibility: entry.visibility,
          ownerUserId: entry.ownerUserId,
          ownerName: entry.ownerName,
          sourceModule: entry.sourceModule,
          sourceEntityType: entry.sourceEntityType,
          sourceEntityId: entry.sourceEntityId,
          locationReference: entry.locationReference,
          calendarIds,
          isReadOnlyProjection: false,
        });
      }
      continue;
    }

    // Recurring series bounded expansion in the rule's local timezone
    const tz = rule.timezone || entry.timezone || 'Asia/Tehran';
    const baseLocalStart = formatInstantInTimezone(entry.startAt, tz, { dateOnly: entry.allDay });
    const durationMs = Math.max(
      60_000,
      parseInstantMs(entry.endAt) - parseInstantMs(entry.startAt)
    );
    const interval = Math.max(1, rule.interval || 1);
    const ruleExceptions = exceptionsByRule.get(rule.id) ?? [];
    const exByKey = new Map(ruleExceptions.map((e) => [e.occurrenceKey, e]));

    // Check if there is a future_split exception that modifies this-and-future occurrences cleanly
    const futureSplits = ruleExceptions
      .filter((e) => e.exceptionType === 'future_split')
      .sort((a, b) => a.occurrenceKey.localeCompare(b.occurrenceKey));

    const untilMs = rule.untilDate
      ? parseInstantMs(`${rule.untilDate.slice(0, 10)}T23:59:59.999Z`)
      : Number.POSITIVE_INFINITY;
    const effectiveEndMs = Math.min(rangeEndMs, untilMs);

    const seriesStartDate = baseLocalStart.dateIso;
    let producedTotal = 0;
    let cursorDate = seriesStartDate;
    const hardLoopCap = 1200; // safety guard against unbounded loops

    for (let step = 0; step < hardLoopCap; step++) {
      if (rule.occurrenceCount && producedTotal >= rule.occurrenceCount) break;
      if (producedTotal >= maxOccurrencesPerSeries) break;

      const occStartIso = entry.allDay
        ? cursorDate
        : localDateTimeToUtcIso(cursorDate, baseLocalStart.timeHm, tz, dstPolicy);
      const occStartMs = parseInstantMs(occStartIso);
      if (occStartMs > effectiveEndMs) break;

      const cursorDt = new Date(`${cursorDate}T12:00:00.000Z`);
      const wd = cursorDt.getUTCDay();
      const dom = cursorDt.getUTCDate();
      const [sy, sm, sd] = seriesStartDate.split('-').map(Number);
      const [cy, cm] = cursorDate.split('-').map(Number);

      let matchesPattern = false;
      if (rule.frequency === 'daily') {
        const diffD = Math.round((cursorDt.getTime() - Date.parse(`${seriesStartDate}T12:00:00.000Z`)) / 86_400_000);
        matchesPattern = diffD >= 0 && diffD % interval === 0;
      } else if (rule.frequency === 'weekly') {
        const diffD = Math.round((cursorDt.getTime() - Date.parse(`${seriesStartDate}T12:00:00.000Z`)) / 86_400_000);
        const weekIndex = Math.floor(diffD / 7);
        const allowedWds = rule.weekdays.length > 0 ? rule.weekdays : [baseLocalStart.weekday];
        matchesPattern = diffD >= 0 && weekIndex % interval === 0 && allowedWds.includes(wd);
      } else if (rule.frequency === 'monthly_by_date') {
        const monthDiff = (cy - sy) * 12 + (cm - sm);
        const targetDays = rule.monthDays.length > 0 ? rule.monthDays : [sd];
        matchesPattern = monthDiff >= 0 && monthDiff % interval === 0 && targetDays.includes(dom);
      } else if (rule.frequency === 'monthly_by_weekday') {
        const monthDiff = (cy - sy) * 12 + (cm - sm);
        const targetWd = rule.weekdays[0] ?? baseLocalStart.weekday;
        const nth = rule.weekOfMonth ?? Math.ceil(sd / 7);
        const currNth = Math.ceil(dom / 7);
        matchesPattern = monthDiff >= 0 && monthDiff % interval === 0 && wd === targetWd && currNth === nth;
      } else if (rule.frequency === 'yearly') {
        const yearDiff = cy - sy;
        matchesPattern = yearDiff >= 0 && yearDiff % interval === 0 && cm === sm && dom === sd;
      }

      if (matchesPattern) {
        producedTotal += 1;
        const occKey = buildOccurrenceKey(entry.id, cursorDate);
        const exactEx = exByKey.get(occKey);

        // Apply latest active future_split whose occurrenceDate <= cursorDate (never touches prior occurrences!)
        const activeSplit = futureSplits
          .filter((fs) => fs.occurrenceKey <= occKey)
          .slice(-1)[0];

        if (exactEx?.exceptionType === 'cancelled') {
          // Skip cancelled occurrence while keeping rest of series intact
        } else {
          let finalStartAt = occStartIso;
          let finalEndAt = entry.allDay
            ? cursorDate
            : new Date(occStartMs + durationMs).toISOString();
          let finalTitle = entry.title;
          let finalStatus: CalendarEntryStatus = entry.status;
          let finalLocation = entry.locationReference;
          let isModified = false;

          if (activeSplit && (!exactEx || exactEx.exceptionType === 'future_split')) {
            if (activeSplit.overriddenTitle) finalTitle = activeSplit.overriddenTitle;
            if (activeSplit.overriddenStatus) finalStatus = activeSplit.overriddenStatus;
            if (activeSplit.overriddenLocation !== undefined && activeSplit.overriddenLocation !== null) {
              finalLocation = activeSplit.overriddenLocation;
            }
            if (activeSplit.overriddenStartAt && activeSplit.overriddenEndAt && !entry.allDay) {
              const splitLocalS = formatInstantInTimezone(activeSplit.overriddenStartAt, tz);
              const splitDur = Math.max(
                60_000,
                parseInstantMs(activeSplit.overriddenEndAt) - parseInstantMs(activeSplit.overriddenStartAt)
              );
              finalStartAt = localDateTimeToUtcIso(cursorDate, splitLocalS.timeHm, tz, dstPolicy);
              finalEndAt = new Date(parseInstantMs(finalStartAt) + splitDur).toISOString();
            }
            isModified = true;
          }

          if (exactEx && exactEx.exceptionType === 'modified') {
            if (exactEx.overriddenTitle) finalTitle = exactEx.overriddenTitle;
            if (exactEx.overriddenStartAt) finalStartAt = exactEx.overriddenStartAt;
            if (exactEx.overriddenEndAt) finalEndAt = exactEx.overriddenEndAt;
            if (exactEx.overriddenStatus) finalStatus = exactEx.overriddenStatus;
            if (exactEx.overriddenLocation !== undefined && exactEx.overriddenLocation !== null) {
              finalLocation = exactEx.overriddenLocation;
            }
            isModified = true;
          }

          const fStartMs = parseInstantMs(finalStartAt);
          const fEndMs = entry.allDay
            ? parseInstantMs(`${finalEndAt.slice(0, 10)}T23:59:59.999Z`)
            : parseInstantMs(finalEndAt);

          if (fStartMs <= rangeEndMs && fEndMs >= rangeStartMs && finalStatus !== 'cancelled') {
            out.push({
              occurrenceKey: occKey,
              calendarEntryId: entry.id,
              recurrenceRuleId: rule.id,
              isRecurringInstance: true,
              isExceptionModified: isModified,
              title: finalTitle,
              description: entry.description,
              entryType: entry.entryType,
              startAt: finalStartAt,
              endAt: finalEndAt,
              timezone: tz,
              allDay: entry.allDay,
              isDateOnlyDeadline: Boolean(entry.isDateOnlyDeadline),
              status: finalStatus,
              visibility: entry.visibility,
              ownerUserId: entry.ownerUserId,
              ownerName: entry.ownerName,
              sourceModule: entry.sourceModule,
              sourceEntityType: entry.sourceEntityType,
              sourceEntityId: entry.sourceEntityId,
              locationReference: finalLocation,
              calendarIds,
              isReadOnlyProjection: false,
            });
          }
        }
      }

      cursorDate = addDaysToDateIso(cursorDate, 1);
    }
  }

  return out.sort((a, b) => parseInstantMs(a.startAt) - parseInstantMs(b.startAt));
}

/* ==================== 3. Availability & Conflict Detection Service ==================== */

export type SchedulingConflictCategory =
  | 'hard_conflict'
  | 'soft_conflict'
  | 'outside_working_hours'
  | 'resource_unavailable'
  | 'participant_unavailable'
  | 'hrm_leave_conflict';

export interface SchedulingConflict {
  id: string;
  category: SchedulingConflictCategory;
  severity: 'error' | 'warning';
  message: string;
  conflictingEntityId?: string;
  conflictingEntityTitle?: string;
}

export function detectSchedulingConflicts(params: {
  startAt: string;
  endAt: string;
  timezone: string;
  allDay?: boolean;
  excludeEntryId?: string;
  participantUserId?: string;
  participantEmployeeId?: string | null;
  resourceId?: string | null;
  expandedOccurrences: ExpandedCalendarOccurrence[];
  availabilityRules: AvailabilityRule[];
  availabilityExceptions: AvailabilityException[];
  approvedHrmLeaves: LeaveRequest[];
  resources: BookableResource[];
  reservations: ResourceReservation[];
  excludeReservationId?: string;
  treatTentativeAsConflict?: boolean;
}): SchedulingConflict[] {
  const {
    startAt,
    endAt,
    timezone,
    allDay = false,
    excludeEntryId,
    participantUserId,
    participantEmployeeId,
    resourceId,
    expandedOccurrences,
    availabilityRules,
    availabilityExceptions,
    approvedHrmLeaves,
    resources,
    reservations,
    excludeReservationId,
    treatTentativeAsConflict = false,
  } = params;

  const conflicts: SchedulingConflict[] = [];
  const startLocal = formatInstantInTimezone(startAt, timezone, { dateOnly: allDay });
  const endLocal = formatInstantInTimezone(endAt, timezone, { dateOnly: allDay });

  // 1. Overlapping calendar occurrences using strict half-open [start, end)
  for (const occ of expandedOccurrences) {
    if (occ.calendarEntryId === excludeEntryId) continue;
    if (occ.status === 'cancelled' || occ.isDateOnlyDeadline) continue;
    if (participantUserId && occ.ownerUserId !== participantUserId) continue;

    if (intervalsOverlap(startAt, endAt, occ.startAt, occ.endAt)) {
      if (occ.status === 'confirmed') {
        conflicts.push({
          id: `cnf-hard-${occ.occurrenceKey}`,
          category: 'hard_conflict',
          severity: 'error',
          message: `تداخل زمانی قطعی با «${occ.title}»`,
          conflictingEntityId: occ.calendarEntryId,
          conflictingEntityTitle: occ.title,
        });
      } else if (occ.status === 'tentative') {
        conflicts.push({
          id: `cnf-soft-${occ.occurrenceKey}`,
          category: 'soft_conflict',
          severity: treatTentativeAsConflict ? 'error' : 'warning',
          message: `تداخل احتمالی با رویداد موقت «${occ.title}»`,
          conflictingEntityId: occ.calendarEntryId,
          conflictingEntityTitle: occ.title,
        });
      }
    }
  }

  // 2. Working hours & date-specific availability exceptions (holidays / unavailable)
  const relevantExceptions = availabilityExceptions.filter(
    (ex) =>
      ex.date === startLocal.dateIso &&
      (ex.scopeType === 'workspace' ||
        (participantUserId && ex.scopeType === 'user' && ex.scopeId === participantUserId))
  );

  for (const ex of relevantExceptions) {
    if (ex.kind === 'holiday' || ex.kind === 'unavailable') {
      conflicts.push({
        id: `cnf-ex-${ex.id}`,
        category: 'participant_unavailable',
        severity: 'warning',
        message: `${ex.kind === 'holiday' ? 'تعطیل رسمی' : 'عدم دسترسی ثبت‌شده'}: ${ex.reason}`,
        conflictingEntityId: ex.id,
      });
    }
  }

  if (!allDay) {
    const userRule = availabilityRules.find(
      (r) =>
        r.isActive &&
        participantUserId &&
        r.scopeType === 'user' &&
        r.scopeId === participantUserId &&
        r.effectiveFrom <= startLocal.dateIso &&
        (!r.effectiveTo || r.effectiveTo >= startLocal.dateIso)
    );
    const wsRule = availabilityRules.find(
      (r) =>
        r.isActive &&
        r.scopeType === 'workspace' &&
        r.effectiveFrom <= startLocal.dateIso &&
        (!r.effectiveTo || r.effectiveTo >= startLocal.dateIso)
    );
    const activeRule = userRule ?? wsRule;
    if (activeRule) {
      const startMins = timeHmToMinutes(startLocal.timeHm);
      const endMins = timeHmToMinutes(endLocal.timeHm);
      const workStartMins = timeHmToMinutes(activeRule.startTime);
      const workEndMins = timeHmToMinutes(activeRule.endTime);

      if (!activeRule.weekdays.includes(startLocal.weekday)) {
        conflicts.push({
          id: `cnf-wh-day-${activeRule.id}`,
          category: 'outside_working_hours',
          severity: 'warning',
          message: `خارج از روزهای کاری تنظیم‌شده (${activeRule.scopeLabel})`,
        });
      } else if (startMins < workStartMins || (startLocal.dateIso === endLocal.dateIso && endMins > workEndMins)) {
        conflicts.push({
          id: `cnf-wh-time-${activeRule.id}`,
          category: 'outside_working_hours',
          severity: 'warning',
          message: `خارج از ساعات کاری (${activeRule.startTime} تا ${activeRule.endTime})`,
        });
      }
    }
  }

  // 3. Authoritative HRM Approved Leave check (read-only projection!)
  if (participantEmployeeId) {
    const overlappingLeaves = approvedHrmLeaves.filter(
      (lr) =>
        lr.employeeId === participantEmployeeId &&
        lr.status === 'approved' &&
        lr.startDate <= endLocal.dateIso &&
        lr.endDate >= startLocal.dateIso
    );
    for (const lr of overlappingLeaves) {
      conflicts.push({
        id: `cnf-hrm-leave-${lr.id}`,
        category: 'hrm_leave_conflict',
        severity: 'error',
        message: `عضو در این تاریخ دارای مرخصی تأییدشده در HRM است (${lr.startDate} تا ${lr.endDate}).`,
        conflictingEntityId: lr.id,
      });
    }
  }

  // 4. Resource booking availability check
  if (resourceId) {
    const resCheck = validateResourceReservation({
      resourceId,
      startAt,
      endAt,
      resources,
      reservations,
      availabilityExceptions,
      excludeReservationId,
    });
    if (!resCheck.ok) {
      conflicts.push({
        id: `cnf-res-${resourceId}`,
        category: 'resource_unavailable',
        severity: 'error',
        message: resCheck.error ?? 'منبع در این بازه زمانی در دسترس نیست.',
        conflictingEntityId: resourceId,
      });
    }
  }

  return conflicts;
}

/* ==================== 4. Bookable Resource Exclusivity & Reservation Validation ==================== */

export function validateResourceReservation(params: {
  resourceId: string;
  startAt: string;
  endAt: string;
  resources: BookableResource[];
  reservations: ResourceReservation[];
  availabilityExceptions?: AvailabilityException[];
  excludeReservationId?: string;
}): { ok: boolean; overlappingReservations: ResourceReservation[]; error?: string } {
  const {
    resourceId,
    startAt,
    endAt,
    resources,
    reservations,
    availabilityExceptions = [],
    excludeReservationId,
  } = params;

  const resource = resources.find((r) => r.id === resourceId);
  if (!resource) {
    return { ok: false, overlappingReservations: [], error: 'منبع مورد نظر یافت نشد.' };
  }
  if (resource.status !== 'available') {
    return {
      ok: false,
      overlappingReservations: [],
      error: `منبع «${resource.name}» در وضعیت قابل رزرو نیست.`,
    };
  }
  const intervalCheck = validateScheduleInterval(startAt, endAt, false);
  if (!intervalCheck.ok) {
    return { ok: false, overlappingReservations: [], error: intervalCheck.error };
  }

  const startDateIso = startAt.slice(0, 10);
  const resException = availabilityExceptions.find(
    (ex) =>
      ex.scopeType === 'resource' &&
      ex.scopeId === resourceId &&
      ex.date === startDateIso &&
      ex.kind === 'unavailable'
  );
  if (resException) {
    return {
      ok: false,
      overlappingReservations: [],
      error: `منبع «${resource.name}» در تاریخ ${startDateIso} غیرفعال اعلام شده است: ${resException.reason}`,
    };
  }

  const activeOverlaps = reservations.filter(
    (r) =>
      r.resourceId === resourceId &&
      r.id !== excludeReservationId &&
      r.status === 'confirmed' &&
      intervalsOverlap(startAt, endAt, r.startAt, r.endAt)
  );

  const maxAllowed = resource.allowSharedCapacity ? Math.max(1, resource.maxConcurrentBookings) : 1;
  if (activeOverlaps.length >= maxAllowed) {
    return {
      ok: false,
      overlappingReservations: activeOverlaps,
      error: `تداخل رزرو قطعی برای «${resource.name}» (${activeOverlaps.length} رزرو فعال هم‌زمان). امکان رزرو مضاعف وجود ندارد.`,
    };
  }

  return { ok: true, overlappingReservations: activeOverlaps };
}

/* ==================== 5. Live Read-Only Cross-Module Calendar Projections ==================== */

export function buildCrossModuleCalendarProjections(params: {
  workspaceId: string;
  timezone: string;
  canViewHrPrivateDetails: boolean;
  pmTasks: PmTask[];
  pmMilestones: PmMilestone[];
  hrmLeaves: LeaveRequest[];
  hrmEmployeeNamesById: Record<string, string>;
  events: EventRecord[];
  eventSessions: EventSession[];
  crmActivities: CRMActivity[];
  existingEntries: CalendarEntry[];
  goals?: Goal[];
  goalMilestones?: GoalMilestone[];
  habits?: Habit[];
  habitReminders?: HabitReminder[];
  contentItems?: ContentItem[];
  contentPublicationPlans?: ContentPublicationPlan[];
  contentChannels?: ContentChannel[];
  opsRecords?: OperationalRecord[];
  canViewRestrictedOps?: boolean;
  viewerUserId?: string;
}): ExpandedCalendarOccurrence[] {
  const {
    workspaceId,
    timezone,
    canViewHrPrivateDetails,
    pmTasks,
    pmMilestones,
    hrmLeaves,
    hrmEmployeeNamesById,
    events,
    eventSessions,
    crmActivities,
    existingEntries,
    goals = [],
    goalMilestones = [],
    habits = [],
    habitReminders = [],
    contentItems = [],
    contentPublicationPlans = [],
    contentChannels = [],
    opsRecords = [],
    canViewRestrictedOps = false,
    viewerUserId = 'usr-1001',
  } = params;

  const existingSourceKeys = new Set(
    existingEntries
      .filter((e) => e.sourceEntityId)
      .map((e) => `${e.sourceModule}:${e.sourceEntityId}`)
  );

  const projections: ExpandedCalendarOccurrence[] = [];

  // 1. Projects & Tasks deadlines (strictly date-only deadlines, NOT meetings!)
  for (const task of pmTasks) {
    if (task.workspaceId !== workspaceId || task.status === 'cancelled' || !task.dueDate) continue;
    if (existingSourceKeys.has(`tasks:${task.id}`)) continue;
    projections.push({
      occurrenceKey: `proj-task::${task.id}`,
      calendarEntryId: `proj-task-${task.id}`,
      recurrenceRuleId: null,
      isRecurringInstance: false,
      isExceptionModified: false,
      title: `سررسید وظیفه: ${task.code} — ${task.title}`,
      description: task.description,
      entryType: 'task_deadline_ref',
      startAt: task.dueDate,
      endAt: task.dueDate,
      timezone,
      allDay: true,
      isDateOnlyDeadline: true,
      status: task.status === 'done' ? 'completed' : 'confirmed',
      visibility: 'workspace',
      ownerUserId: 'usr-1001',
      ownerName: task.assigneeName || 'تیم پروژه',
      sourceModule: 'tasks',
      sourceEntityType: 'pm_task',
      sourceEntityId: task.id,
      locationReference: null,
      calendarIds: [],
      isReadOnlyProjection: true,
    });
  }

  for (const ms of pmMilestones) {
    if (ms.workspaceId !== workspaceId || !ms.targetDate) continue;
    projections.push({
      occurrenceKey: `proj-ms::${ms.id}`,
      calendarEntryId: `proj-ms-${ms.id}`,
      recurrenceRuleId: null,
      isRecurringInstance: false,
      isExceptionModified: false,
      title: `مایلستون پروژه: ${ms.title}`,
      description: ms.description,
      entryType: 'project_event',
      startAt: ms.targetDate,
      endAt: ms.targetDate,
      timezone,
      allDay: true,
      isDateOnlyDeadline: true,
      status: ms.status === 'achieved' ? 'completed' : 'confirmed',
      visibility: 'workspace',
      ownerUserId: 'usr-1001',
      ownerName: ms.ownerName,
      sourceModule: 'projects',
      sourceEntityType: 'pm_milestone',
      sourceEntityId: ms.id,
      locationReference: null,
      calendarIds: [],
      isReadOnlyProjection: true,
    });
  }

  // 2. HRM Approved Leave projections (redacting private reason if viewer lacks HR permission!)
  for (const lr of hrmLeaves) {
    if (lr.workspaceId !== workspaceId || lr.status !== 'approved') continue;
    const empName = hrmEmployeeNamesById[lr.employeeId] || 'کارمند فضای کاری';
    projections.push({
      occurrenceKey: `proj-hrm-leave::${lr.id}`,
      calendarEntryId: `proj-hrm-leave-${lr.id}`,
      recurrenceRuleId: null,
      isRecurringInstance: false,
      isExceptionModified: false,
      title: canViewHrPrivateDetails ? `مرخصی تأییدشده: ${empName}` : `عدم حضور (مرخصی ثبت‌شده): ${empName}`,
      description: canViewHrPrivateDetails
        ? lr.reasonNote || 'مرخصی تأییدشده در ماژول منابع انسانی'
        : 'جزئیات مرخصی صرفاً برای کاربران مجاز منابع انسانی قابل مشاهده است.',
      entryType: 'hr_schedule_ref',
      startAt: lr.startDate,
      endAt: lr.endDate,
      timezone,
      allDay: true,
      isDateOnlyDeadline: false,
      status: 'confirmed',
      visibility: 'restricted',
      ownerUserId: 'usr-1001',
      ownerName: empName,
      sourceModule: 'hrm',
      sourceEntityType: 'hrm_leave',
      sourceEntityId: lr.id,
      locationReference: null,
      calendarIds: [],
      isReadOnlyProjection: true,
    });
  }

  // 3. Events & Event Sessions (explicitly event_session_ref, NEVER auto-converted to Meetings!)
  const eventMap = new Map(events.filter((e) => e.workspaceId === workspaceId).map((e) => [e.id, e]));
  for (const sess of eventSessions) {
    const ev = eventMap.get(sess.eventId);
    if (!ev) continue;
    const datePart = (sess.startAt || ev.startAt || '').slice(0, 10);
    if (!datePart) continue;
    const startIso = sess.startAt.includes('T')
      ? sess.startAt
      : localDateTimeToUtcIso(datePart, '10:00', timezone);
    const endIso = sess.endAt && sess.endAt.includes('T')
      ? sess.endAt
      : new Date(parseInstantMs(startIso) + 90 * 60_000).toISOString();
    projections.push({
      occurrenceKey: `proj-event-session::${sess.id}`,
      calendarEntryId: `proj-event-session-${sess.id}`,
      recurrenceRuleId: null,
      isRecurringInstance: false,
      isExceptionModified: false,
      title: `نشست رویداد: ${sess.title} (${ev.title})`,
      description: `ارائه‌دهنده: ${sess.presenter || '—'} · مرجع authoritative در ماژول رویدادها`,
      entryType: 'event_session_ref',
      startAt: startIso,
      endAt: endIso,
      timezone,
      allDay: false,
      isDateOnlyDeadline: false,
      status: ev.status === 'cancelled' ? 'cancelled' : 'confirmed',
      visibility: 'workspace',
      ownerUserId: 'usr-1001',
      ownerName: sess.presenter || 'تیم رویداد',
      sourceModule: 'events',
      sourceEntityType: 'event_session',
      sourceEntityId: sess.id,
      locationReference: sess.location || ev.location || null,
      calendarIds: [],
      isReadOnlyProjection: true,
    });
  }

  // 4. CRM Activities (skip any already linked to an existing CalendarEntry to prevent duplicates!)
  for (const act of crmActivities) {
    if (act.workspaceId !== workspaceId || act.status === 'cancelled') continue;
    if (existingSourceKeys.has(`crm:${act.id}`)) continue;
    if (!act.scheduledAt) continue;
    const startIso = act.scheduledAt.includes('T')
      ? act.scheduledAt
      : localDateTimeToUtcIso(act.scheduledAt.slice(0, 10), '11:00', timezone);
    const endIso = new Date(parseInstantMs(startIso) + 45 * 60_000).toISOString();
    projections.push({
      occurrenceKey: `proj-crm-act::${act.id}`,
      calendarEntryId: `proj-crm-act-${act.id}`,
      recurrenceRuleId: null,
      isRecurringInstance: false,
      isExceptionModified: false,
      title: `پیگیری CRM: ${act.title}`,
      description: act.description || '',
      entryType: 'crm_activity_ref',
      startAt: startIso,
      endAt: endIso,
      timezone,
      allDay: false,
      isDateOnlyDeadline: false,
      status: act.status === 'completed' ? 'completed' : 'confirmed',
      visibility: 'workspace',
      ownerUserId: act.assignedUserId || 'usr-1001',
      ownerName: act.assignedUserName || 'تیم فروش',
      sourceModule: 'crm',
      sourceEntityType: 'crm_activity',
      sourceEntityId: act.id,
      locationReference: null,
      calendarIds: [],
      isReadOnlyProjection: true,
    });
  }

  // 5. Goals & Goal Milestones (read-only date-only deadline projections)
  for (const goal of goals) {
    if (goal.workspaceId !== workspaceId || goal.status === 'cancelled' || goal.status === 'archived') continue;
    if (goal.visibilityPolicy === 'private' && goal.responsibleUserId !== viewerUserId && goal.ownerId !== viewerUserId) continue;
    if (!goal.targetAt) continue;
    projections.push({
      occurrenceKey: `proj-goal::${goal.id}`,
      calendarEntryId: `proj-goal-${goal.id}`,
      recurrenceRuleId: null,
      isRecurringInstance: false,
      isExceptionModified: false,
      title: `سررسید هدف (${goal.goalCode}): ${goal.title}`,
      description: goal.description || 'سررسید هدف از ماژول مدیریت اهداف و OKR',
      entryType: 'goal_milestone_ref',
      startAt: goal.targetAt,
      endAt: goal.targetAt,
      timezone,
      allDay: true,
      isDateOnlyDeadline: true,
      status: goal.status === 'completed' ? 'completed' : 'confirmed',
      visibility: goal.visibilityPolicy === 'private' ? 'private' : 'workspace',
      ownerUserId: goal.responsibleUserId ?? goal.ownerId,
      ownerName: goal.responsibleUserName ?? goal.ownerLabel,
      sourceModule: 'goals',
      sourceEntityType: 'goal',
      sourceEntityId: goal.id,
      locationReference: null,
      calendarIds: [],
      isReadOnlyProjection: true,
    });
  }

  for (const gms of goalMilestones) {
    if (gms.workspaceId !== workspaceId || !gms.targetAt) continue;
    const parentGoal = goals.find((g) => g.id === gms.goalId);
    if (
      !parentGoal ||
      (parentGoal.visibilityPolicy === 'private' &&
        parentGoal.responsibleUserId !== viewerUserId &&
        parentGoal.ownerId !== viewerUserId)
    ) {
      continue;
    }
    projections.push({
      occurrenceKey: `proj-gms::${gms.id}`,
      calendarEntryId: `proj-gms-${gms.id}`,
      recurrenceRuleId: null,
      isRecurringInstance: false,
      isExceptionModified: false,
      title: `مایلستون هدف: ${gms.title}`,
      description: `وابسته به هدف ${parentGoal.goalCode}`,
      entryType: 'goal_milestone_ref',
      startAt: gms.targetAt,
      endAt: gms.targetAt,
      timezone,
      allDay: true,
      isDateOnlyDeadline: true,
      status: gms.status === 'completed' ? 'completed' : 'confirmed',
      visibility: parentGoal.visibilityPolicy === 'private' ? 'private' : 'workspace',
      ownerUserId: gms.responsibleUserId ?? parentGoal.responsibleUserId ?? parentGoal.ownerId,
      ownerName: gms.responsibleUserName ?? parentGoal.responsibleUserName ?? parentGoal.ownerLabel,
      sourceModule: 'goals',
      sourceEntityType: 'goal_milestone',
      sourceEntityId: gms.id,
      locationReference: null,
      calendarIds: [],
      isReadOnlyProjection: true,
    });
  }

  // 6. Habit Reminder Sessions (STRICTLY owner-private; never exposes private habits to admins/other users!)
  const todayIso = new Date().toISOString().slice(0, 10);
  for (const rem of habitReminders) {
    if (rem.workspaceId !== workspaceId || !rem.enabled) continue;
    const habit = habits.find((h) => h.id === rem.habitId);
    if (!habit || habit.status !== 'active') continue;
    // Privacy guard: only project habit session to its own owner
    if (habit.ownerUserId !== viewerUserId) continue;
    const startIso = localDateTimeToUtcIso(todayIso, rem.reminderTime || '08:00', timezone);
    const endIso = new Date(parseInstantMs(startIso) + 30 * 60_000).toISOString();
    projections.push({
      occurrenceKey: `proj-habit-rem::${rem.id}::${todayIso}`,
      calendarEntryId: `proj-habit-rem-${rem.id}`,
      recurrenceRuleId: null,
      isRecurringInstance: false,
      isExceptionModified: false,
      title: `عادت روزانه: ${habit.title}`,
      description: 'یادآور برنامه عادت (فقط قابل مشاهده برای مالک)',
      entryType: 'habit_session_ref',
      startAt: startIso,
      endAt: endIso,
      timezone,
      allDay: false,
      isDateOnlyDeadline: false,
      status: 'confirmed',
      visibility: 'private',
      ownerUserId: habit.ownerUserId,
      ownerName: habit.ownerName,
      sourceModule: 'habits',
      sourceEntityType: 'habit_reminder',
      sourceEntityId: habit.id,
      locationReference: null,
      calendarIds: [],
      isReadOnlyProjection: true,
    });
  }

  // 7. Content Publication Plans (Single source of truth from Content Operations — never duplicated)
  for (const plan of contentPublicationPlans) {
    if (plan.workspaceId !== workspaceId || plan.status === 'cancelled') continue;
    if (!plan.plannedAt) continue;
    if (existingSourceKeys.has(`content_publication_plan:${plan.id}`)) continue;
    const item = contentItems.find((c) => c.id === plan.contentItemId);
    if (!item || item.editorialStatus === 'archived') continue;
    const channel = contentChannels.find((ch) => ch.id === plan.targetChannelId);
    const channelLabel = channel ? channel.name : 'کانال انتشار';
    const planDate = plan.plannedAt.slice(0, 10);
    const planTime = plan.plannedAt.length > 10 ? plan.plannedAt.slice(11, 16) : '';
    projections.push({
      occurrenceKey: `proj-cplan::${plan.id}`,
      calendarEntryId: `proj-cplan-${plan.id}`,
      recurrenceRuleId: null,
      isRecurringInstance: false,
      isExceptionModified: false,
      title: `انتشار محتوا: ${item.title}`,
      description: `${channelLabel}${planTime ? ` · ساعت ${planTime}` : ''}${plan.notes ? ` · ${plan.notes}` : ''}`,
      entryType: 'content_publication_ref',
      startAt: planDate,
      endAt: planDate,
      timezone: plan.timezone || timezone,
      allDay: true,
      isDateOnlyDeadline: true,
      status: plan.status === 'completed' ? 'completed' : 'confirmed',
      visibility: 'workspace',
      ownerUserId: plan.assignedPublisherUserId ?? item.primaryOwnerUserId,
      ownerName: plan.assignedPublisherName || item.primaryOwnerName,
      sourceModule: 'content',
      sourceEntityType: 'content_publication_plan',
      sourceEntityId: plan.id,
      locationReference: channelLabel,
      calendarIds: [],
      isReadOnlyProjection: true,
    });
  }

  // 8. Operational Records Due Dates (Read-only projection; strictly respects confidentiality & participant isolation!)
  for (const rec of opsRecords) {
    if (rec.workspaceId !== workspaceId || !rec.dueAt) continue;
    if (rec.lifecycleStage === 'cancelled' || rec.lifecycleStage === 'archived') continue;
    if (existingSourceKeys.has(`operational_records:${rec.id}`)) continue;
    const isRestricted = rec.classification === 'confidential';
    const isAuthorized =
      !isRestricted ||
      canViewRestrictedOps ||
      rec.ownerUserId === viewerUserId ||
      rec.assigneeUserId === viewerUserId ||
      rec.reviewerUserId === viewerUserId ||
      rec.createdByUserId === viewerUserId;
    if (!isAuthorized) continue;
    const dueDate = rec.dueAt.slice(0, 10);
    projections.push({
      occurrenceKey: `proj-opsrec::${rec.id}`,
      calendarEntryId: `proj-opsrec-${rec.id}`,
      recurrenceRuleId: null,
      isRecurringInstance: false,
      isExceptionModified: false,
      title: `سررسید پرونده ${rec.recordNumber}: ${rec.title}`,
      description: rec.description || 'پرونده عملیاتی دارای سررسید پیگیری',
      entryType: 'operational_record_due_ref',
      startAt: dueDate,
      endAt: dueDate,
      timezone,
      allDay: true,
      isDateOnlyDeadline: true,
      status: rec.lifecycleStage === 'closed' || rec.lifecycleStage === 'resolved' ? 'completed' : 'confirmed',
      visibility: isRestricted ? 'restricted' : 'workspace',
      ownerUserId: rec.assigneeUserId || rec.ownerUserId,
      ownerName: rec.assigneeName || rec.ownerName,
      sourceModule: 'operational_records',
      sourceEntityType: 'operational_record',
      sourceEntityId: rec.id,
      locationReference: null,
      calendarIds: [],
      isReadOnlyProjection: true,
    });
  }

  return projections;
}

/* ==================== 6. Calendar Import & Export (JSON & Safe ICS Subset) ==================== */

export function exportCalendarEntriesToIcs(entries: CalendarEntry[], calendarName: string): string {
  const fmtIcsUtc = (iso: string) => {
    const ms = parseInstantMs(iso);
    if (!Number.isFinite(ms)) return '20261128T090000Z';
    return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  };
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TADBIR Comprehensive//Calendar 2.0//FA',
    `X-WR-CALNAME:${calendarName.replace(/\r?\n/g, ' ')}`,
  ];
  for (const e of entries) {
    if (e.status === 'cancelled') continue;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${e.externalImportUid || e.id}@tadbir.local`);
    lines.push(`SUMMARY:${e.title.replace(/\r?\n/g, ' ')}`);
    if (e.description) lines.push(`DESCRIPTION:${e.description.replace(/\r?\n/g, '\\n')}`);
    if (e.locationReference) lines.push(`LOCATION:${e.locationReference.replace(/\r?\n/g, ' ')}`);
    if (e.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${e.startAt.slice(0, 10).replace(/-/g, '')}`);
      lines.push(`DTEND;VALUE=DATE:${e.endAt.slice(0, 10).replace(/-/g, '')}`);
    } else {
      lines.push(`DTSTART:${fmtIcsUtc(e.startAt)}`);
      lines.push(`DTEND:${fmtIcsUtc(e.endAt)}`);
    }
    lines.push(`X-TADBIR-TIMEZONE:${e.timezone || 'Asia/Tehran'}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export interface CalendarImportValidationResult {
  validEntries: Array<{
    externalImportUid: string;
    title: string;
    description: string;
    startAt: string;
    endAt: string;
    timezone: string;
    allDay: boolean;
    locationReference: string | null;
  }>;
  duplicateUids: string[];
  rejectedRows: Array<{ index: number; reason: string }>;
}

export function parseAndValidateCalendarImport(
  rawText: string,
  existingEntries: CalendarEntry[],
  defaultTimezone: string
): CalendarImportValidationResult {
  const existingUids = new Set<string>();
  const existingSignatures = new Set<string>();
  for (const e of existingEntries) {
    if (e.externalImportUid) existingUids.add(e.externalImportUid);
    existingUids.add(e.id);
    existingSignatures.add(`${e.title.trim().toLowerCase()}|${e.startAt.slice(0, 16)}`);
  }

  const validEntries: CalendarImportValidationResult['validEntries'] = [];
  const duplicateUids: string[] = [];
  const rejectedRows: CalendarImportValidationResult['rejectedRows'] = [];
  const trimmed = rawText.trim();

  if (!trimmed) {
    return { validEntries, duplicateUids, rejectedRows: [{ index: 0, reason: 'ورودی خالی است.' }] };
  }

  // Case A: JSON array or { entries: [...] }
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.entries) ? parsed.entries : null;
      if (!arr) {
        return {
          validEntries,
          duplicateUids,
          rejectedRows: [{ index: 0, reason: 'ساختار JSON باید آرایه یا دارای فیلد entries باشد.' }],
        };
      }
      arr.forEach((item: Record<string, unknown>, idx: number) => {
        const title = String(item.title ?? '').trim();
        const startAt = String(item.startAt ?? '').trim();
        const endAt = String(item.endAt ?? '').trim();
        const allDay = Boolean(item.allDay);
        const uid = String(item.externalImportUid ?? item.id ?? `imp-${idx}-${startAt}`).trim();
        if (!title || !startAt || !endAt) {
          rejectedRows.push({ index: idx + 1, reason: 'عنوان، زمان شروع و زمان پایان الزامی است.' });
          return;
        }
        const check = validateScheduleInterval(startAt, endAt, allDay);
        if (!check.ok) {
          rejectedRows.push({ index: idx + 1, reason: check.error || 'بازه زمانی نامعتبر است.' });
          return;
        }
        const sig = `${title.toLowerCase()}|${startAt.slice(0, 16)}`;
        if (existingUids.has(uid) || existingSignatures.has(sig)) {
          duplicateUids.push(uid);
          return;
        }
        existingUids.add(uid);
        existingSignatures.add(sig);
        validEntries.push({
          externalImportUid: uid,
          title,
          description: String(item.description ?? ''),
          startAt,
          endAt,
          timezone: String(item.timezone ?? defaultTimezone) || defaultTimezone,
          allDay,
          locationReference: item.locationReference ? String(item.locationReference) : null,
        });
      });
      return { validEntries, duplicateUids, rejectedRows };
    } catch {
      return {
        validEntries,
        duplicateUids,
        rejectedRows: [{ index: 0, reason: 'ساختار JSON معتبر نیست (خطای نحوی).' }],
      };
    }
  }

  // Case B: Minimal safe ICS subset (BEGIN:VEVENT ... END:VEVENT)
  if (trimmed.includes('BEGIN:VEVENT')) {
    const blocks = trimmed.split('BEGIN:VEVENT').slice(1);
    blocks.forEach((block, idx) => {
      const content = block.split('END:VEVENT')[0] ?? '';
      const getField = (name: string) => {
        const match = content.match(new RegExp(`^${name}(?:;[^:]*)?:(.*)$`, 'mi'));
        return match ? match[1].trim() : '';
      };
      const uid = getField('UID') || `ics-${idx}`;
      const summary = getField('SUMMARY');
      const desc = getField('DESCRIPTION').replace(/\\n/g, '\n');
      const loc = getField('LOCATION') || null;
      const tz = getField('X-TADBIR-TIMEZONE') || defaultTimezone;
      const rawStart = getField('DTSTART');
      const rawEnd = getField('DTEND');
      if (!summary || !rawStart || !rawEnd) {
        rejectedRows.push({ index: idx + 1, reason: 'رویداد ICS فاقد SUMMARY یا DTSTART/DTEND معتبر است.' });
        return;
      }
      const parseIcsDate = (val: string): { iso: string; allDay: boolean } | null => {
        if (/^\d{8}$/.test(val)) {
          return { iso: `${val.slice(0, 4)}-${val.slice(4, 6)}-${val.slice(6, 8)}`, allDay: true };
        }
        const m = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
        if (!m) return null;
        return {
          iso: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.000Z`,
          allDay: false,
        };
      };
      const s = parseIcsDate(rawStart);
      const e = parseIcsDate(rawEnd);
      if (!s || !e) {
        rejectedRows.push({ index: idx + 1, reason: 'فرمت تاریخ ICS پشتیبانی نمی‌شود.' });
        return;
      }
      const check = validateScheduleInterval(s.iso, e.iso, s.allDay);
      if (!check.ok) {
        rejectedRows.push({ index: idx + 1, reason: check.error || 'بازه زمانی نامعتبر است.' });
        return;
      }
      const sig = `${summary.toLowerCase()}|${s.iso.slice(0, 16)}`;
      if (existingUids.has(uid) || existingSignatures.has(sig)) {
        duplicateUids.push(uid);
        return;
      }
      existingUids.add(uid);
      existingSignatures.add(sig);
      validEntries.push({
        externalImportUid: uid,
        title: summary,
        description: desc,
        startAt: s.iso,
        endAt: e.iso,
        timezone: tz,
        allDay: s.allDay,
        locationReference: loc,
      });
    });
    return { validEntries, duplicateUids, rejectedRows };
  }

  return {
    validEntries,
    duplicateUids,
    rejectedRows: [{ index: 0, reason: 'فرمت پشتیبانی‌شده فقط JSON یا فایل ICS استاندارد است.' }],
  };
}

/* ==================== 7. Meeting Lifecycle, Quorum, Voting & Versioned Minutes ==================== */

const VALID_MEETING_TRANSITIONS: Record<MeetingLifecycleStatus, MeetingLifecycleStatus[]> = {
  draft: ['scheduled', 'cancelled', 'archived'],
  scheduled: ['in_progress', 'cancelled', 'draft'],
  in_progress: ['adjourned', 'completed', 'cancelled'],
  adjourned: ['in_progress', 'completed', 'cancelled'],
  completed: ['archived'],
  cancelled: ['draft', 'archived'],
  archived: [],
};

export function canTransitionMeetingStatus(
  from: MeetingLifecycleStatus,
  to: MeetingLifecycleStatus
): { ok: boolean; error?: string } {
  if (from === to) return { ok: true };
  if (VALID_MEETING_TRANSITIONS[from].includes(to)) return { ok: true };
  return {
    ok: false,
    error: `انتقال وضعیت جلسه از «${from}» به «${to}» در چرخه حیات مجاز نیست.`,
  };
}

export type QuorumEvaluationState = 'not_applicable' | 'met' | 'not_met' | 'undetermined';

export interface QuorumEvaluationResult {
  state: QuorumEvaluationState;
  eligibleCount: number;
  presentEligibleCount: number;
  presentPercent: number;
  missingRoles: string[];
  summaryText: string;
}

/**
 * Evaluates formal meeting quorum strictly from ACTUAL recorded attendance (present / late / left_early),
 * NEVER from accepted invitations!
 */
export function evaluateMeetingQuorum(params: {
  policy: MeetingQuorumPolicy | null;
  participants: MeetingParticipant[];
  attendance: MeetingAttendance[];
}): QuorumEvaluationResult {
  const { policy, participants, attendance } = params;
  if (!policy) {
    return {
      state: 'not_applicable',
      eligibleCount: participants.length,
      presentEligibleCount: 0,
      presentPercent: 0,
      missingRoles: [],
      summaryText: 'سیاست حدنصاب برای این جلسه الزامی نیست.',
    };
  }

  const eligibleParticipants = participants.filter(
    (p) => p.role !== 'observer' && p.role !== 'guest' && p.role !== 'optional'
  );
  const attByParticipantId = new Map(attendance.map((a) => [a.meetingParticipantId, a]));

  const recordedCount = eligibleParticipants.filter((p) => {
    const st = attByParticipantId.get(p.id)?.attendanceStatus;
    return st && st !== 'not_recorded';
  }).length;

  const isAttended = (st?: MeetingAttendance['attendanceStatus']) =>
    st === 'present' || st === 'late' || st === 'left_early';

  const presentEligible = eligibleParticipants.filter((p) =>
    isAttended(attByParticipantId.get(p.id)?.attendanceStatus)
  );
  const presentCount = presentEligible.length;
  const eligibleCount = eligibleParticipants.length;
  const presentPercent = eligibleCount > 0 ? Math.round((presentCount / eligibleCount) * 100) : 0;

  if (eligibleCount === 0 || recordedCount === 0) {
    return {
      state: 'undetermined',
      eligibleCount,
      presentEligibleCount: presentCount,
      presentPercent,
      missingRoles: [],
      summaryText: 'حضور و غیاب اعضای واجد شرایط هنوز ثبت نشده است (حدنصاب نامشخص).',
    };
  }

  const missingRoles: string[] = [];
  for (const reqRole of policy.requiredRoles) {
    const rolePresent = participants.some(
      (p) => p.role === reqRole && isAttended(attByParticipantId.get(p.id)?.attendanceStatus)
    );
    if (!rolePresent) missingRoles.push(reqRole);
  }

  const countOk = policy.minAttendeeCount == null || presentCount >= policy.minAttendeeCount;
  const pctOk = policy.minEligiblePercent == null || presentPercent >= policy.minEligiblePercent;
  const rolesOk = missingRoles.length === 0;
  const met = countOk && pctOk && rolesOk;

  return {
    state: met ? 'met' : 'not_met',
    eligibleCount,
    presentEligibleCount: presentCount,
    presentPercent,
    missingRoles,
    summaryText: met
      ? `حدنصاب رسمی محقق شد (${presentCount} از ${eligibleCount} عضو واجد شرایط · ${presentPercent}٪).`
      : `حدنصاب محقق نشده است (${presentCount} از ${eligibleCount} حاضر · ${presentPercent}٪${
          missingRoles.length > 0 ? ` · نقش غایب: ${missingRoles.join('، ')}` : ''
        }).`,
  };
}

export interface MeetingVoteEvaluation {
  voteId: string;
  totalEligibleVoters: number;
  ballotsCast: number;
  yesCount: number;
  noCount: number;
  abstainCount: number;
  optionCounts: Record<string, number>;
  winningOptionId: string | null;
  quorumSatisfied: boolean;
  adopted: boolean;
  summaryText: string;
}

export function castMeetingBallot(params: {
  vote: MeetingVote;
  participant: MeetingParticipant;
  optionId: string;
  ballotId: string;
  nowIso: string;
  note?: string;
}): { ok: boolean; updatedVote?: MeetingVote; error?: string } {
  const { vote, participant, optionId, ballotId, nowIso, note } = params;
  if (vote.status !== 'open') {
    return { ok: false, error: 'این رأی‌گیری بسته شده است و امکان ثبت رأی جدید وجود ندارد.' };
  }
  if (!participant.isEligibleVoter) {
    return { ok: false, error: `«${participant.displayName}» در فهرست واجدین حق رأی این جلسه نیست.` };
  }
  if (!vote.options.some((o) => o.id === optionId)) {
    return { ok: false, error: 'گزینه رأی انتخاب‌شده معتبر نیست.' };
  }
  if (vote.ballots.some((b) => b.meetingParticipantId === participant.id)) {
    return { ok: false, error: `«${participant.displayName}» پیش‌تر رأی خود را ثبت کرده است (رأی تکراری مجاز نیست).` };
  }

  const ballot: MeetingVoteBallot = {
    id: ballotId,
    voteId: vote.id,
    meetingParticipantId: participant.id,
    voterName: participant.displayName,
    optionId,
    castAt: nowIso,
    note,
  };
  return {
    ok: true,
    updatedVote: { ...vote, ballots: [...vote.ballots, ballot] },
  };
}

export function evaluateMeetingVote(params: {
  vote: MeetingVote;
  participants: MeetingParticipant[];
  quorumResult: QuorumEvaluationResult;
}): MeetingVoteEvaluation {
  const { vote, participants, quorumResult } = params;
  const eligibleVoters = participants.filter((p) => p.isEligibleVoter);
  const optionCounts: Record<string, number> = {};
  for (const opt of vote.options) optionCounts[opt.id] = 0;

  let yesCount = 0;
  let noCount = 0;
  let abstainCount = 0;

  for (const b of vote.ballots) {
    optionCounts[b.optionId] = (optionCounts[b.optionId] ?? 0) + 1;
    const opt = vote.options.find((o) => o.id === b.optionId);
    if (opt?.kind === 'yes') yesCount += 1;
    else if (opt?.kind === 'no') noCount += 1;
    else if (opt?.kind === 'abstain') abstainCount += 1;
  }

  const quorumSatisfied = !vote.requireQuorum || quorumResult.state === 'met';
  const nonAbstainVotes = yesCount + noCount;
  let adopted = false;
  let winningOptionId: string | null = null;

  if (quorumSatisfied && vote.ballots.length > 0) {
    if (vote.model === 'yes_no_abstain') {
      adopted = nonAbstainVotes > 0 && yesCount > noCount;
    } else if (vote.model === 'majority_threshold') {
      const denom = Math.max(1, eligibleVoters.length);
      const pct = (yesCount / denom) * 100;
      adopted = pct >= (vote.thresholdPercent || 50);
    } else if (vote.model === 'fixed_min_approval') {
      adopted = yesCount >= (vote.minApprovals ?? 1);
    } else if (vote.model === 'unanimity') {
      adopted = yesCount > 0 && noCount === 0;
    } else if (vote.model === 'single_choice') {
      const sorted = Object.entries(optionCounts).sort((a, b) => b[1] - a[1]);
      if (sorted.length > 0 && sorted[0][1] > 0) {
        const isTie = sorted.length > 1 && sorted[0][1] === sorted[1][1];
        if (!isTie) {
          winningOptionId = sorted[0][0];
          adopted = true;
        }
      }
    }
  }

  const summaryText = !quorumSatisfied
    ? 'حدنصاب جلسه محقق نشده است؛ رأی‌گیری قابل تصویب نیست.'
    : adopted
      ? `مصوبه با ${yesCount} رأی موافق (${noCount} مخالف، ${abstainCount} ممتنع) به حدنصاب تصویب رسید.`
      : `شرط تصویب هنوز احراز نشده است (${yesCount} موافق، ${noCount} مخالف، ${abstainCount} ممتنع).`;

  return {
    voteId: vote.id,
    totalEligibleVoters: eligibleVoters.length,
    ballotsCast: vote.ballots.length,
    yesCount,
    noCount,
    abstainCount,
    optionCounts,
    winningOptionId,
    quorumSatisfied,
    adopted,
    summaryText,
  };
}

const VALID_MINUTES_TRANSITIONS: Record<MeetingMinutesStatus, MeetingMinutesStatus[]> = {
  draft: ['submitted'],
  submitted: ['changes_requested', 'approved'],
  changes_requested: ['draft', 'submitted'],
  approved: ['published'],
  published: ['superseded'],
  superseded: [],
};

export function canTransitionMinutesStatus(
  from: MeetingMinutesStatus,
  to: MeetingMinutesStatus
): { ok: boolean; error?: string } {
  if (from === to) return { ok: true };
  if (VALID_MINUTES_TRANSITIONS[from].includes(to)) return { ok: true };
  return {
    ok: false,
    error: `انتقال وضعیت صورتجلسه از «${from}» به «${to}» مجاز نیست. صورتجلسه منتشرشده را فقط با ایجاد نسخه جدید می‌توان اصلاح کرد.`,
  };
}

export function createNextMinutesRevision(params: {
  existingMinutes: MeetingMinutes[];
  meetingId: string;
  workspaceId: string;
  preparedByUserId: string;
  preparedByName: string;
  newId: string;
  nowIso: string;
  summary?: string;
  discussionSummary?: string;
}): { newMinutes: MeetingMinutes; supersededIds: string[] } {
  const forMeeting = params.existingMinutes.filter((m) => m.meetingId === params.meetingId);
  const maxVer = forMeeting.reduce((acc, m) => Math.max(acc, m.versionNumber), 0);
  const latest = forMeeting.sort((a, b) => b.versionNumber - a.versionNumber)[0];
  const supersededIds = forMeeting
    .filter((m) => m.status === 'published' || m.status === 'approved')
    .map((m) => m.id);

  const newMinutes: MeetingMinutes = {
    id: params.newId,
    workspaceId: params.workspaceId,
    meetingId: params.meetingId,
    versionNumber: maxVer + 1,
    status: 'draft',
    preparedByUserId: params.preparedByUserId,
    preparedByName: params.preparedByName,
    summary: params.summary ?? latest?.summary ?? '',
    discussionSummary: params.discussionSummary ?? latest?.discussionSummary ?? '',
    reviewNotes: '',
    workflowInstanceId: null,
    createdAt: params.nowIso,
    submittedAt: null,
    approvedAt: null,
    publishedAt: null,
  };

  return { newMinutes, supersededIds };
}

/* ==================== 8. Template Instantiation (Fresh IDs, Zero Historical Leak) ==================== */

export function instantiateMeetingFromTemplate(params: {
  template: MeetingTemplate;
  workspaceId: string;
  meetingId: string;
  calendarEntryId: string;
  meetingNumber: string;
  title: string;
  purpose: string;
  startAt: string;
  timezone: string;
  location: string;
  organizerUserId: string;
  organizerName: string;
  nowIso: string;
  idFactory: (prefix: string) => string;
}): {
  calendarEntry: CalendarEntry;
  meeting: Meeting;
  agendaItems: MeetingAgendaItem[];
  preparationItems: MeetingPreparationItem[];
} {
  const {
    template,
    workspaceId,
    meetingId,
    calendarEntryId,
    meetingNumber,
    title,
    purpose,
    startAt,
    timezone,
    location,
    organizerUserId,
    organizerName,
    nowIso,
    idFactory,
  } = params;

  const endAt = new Date(
    parseInstantMs(startAt) + Math.max(15, template.suggestedDurationMinutes) * 60_000
  ).toISOString();

  const calendarEntry: CalendarEntry = {
    id: calendarEntryId,
    workspaceId,
    title,
    description: purpose,
    entryType: 'meeting',
    startAt,
    endAt,
    timezone,
    allDay: false,
    status: 'confirmed',
    visibility: 'workspace',
    ownerUserId: organizerUserId,
    ownerName: organizerName,
    recurrenceRuleId: null,
    sourceModule: 'meetings',
    sourceEntityType: 'meeting',
    sourceEntityId: meetingId,
    locationReference: location || null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const meeting: Meeting = {
    id: meetingId,
    workspaceId,
    meetingNumber,
    title,
    purpose,
    description: template.defaultFollowUpNote,
    meetingTypeId: template.meetingTypeId,
    organizerUserId,
    organizerName,
    chairpersonName: organizerName,
    secretaryName: null,
    calendarEntryId,
    recurrenceSeriesId: null,
    occurrenceKey: null,
    sourceModule: null,
    sourceEntityType: null,
    sourceEntityId: null,
    sourceEntityLabel: null,
    previousMeetingId: null,
    confidentiality: 'standard',
    status: 'scheduled',
    scheduledStartAt: startAt,
    scheduledEndAt: endAt,
    actualStartAt: null,
    actualEndAt: null,
    timezone,
    location,
    quorumPolicyId: template.quorumPolicyId,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const agendaItems: MeetingAgendaItem[] = template.agendaItems.map((a, idx) => ({
    id: idFactory('ag'),
    workspaceId,
    meetingId,
    title: a.title,
    description: a.description,
    position: idx + 1,
    ownerUserId: organizerUserId,
    ownerName: organizerName,
    plannedDurationMinutes: a.plannedDurationMinutes,
    actualDurationMinutes: null,
    status: 'planned',
    relatedEntityType: null,
    relatedEntityId: null,
  }));

  const prepDueIso = new Date(parseInstantMs(startAt) - 24 * 3600_000).toISOString().slice(0, 10);
  const preparationItems: MeetingPreparationItem[] = template.preparationItems.map((p) => ({
    id: idFactory('prep'),
    workspaceId,
    meetingId,
    title: p.title,
    responsibleName: p.responsibleRoleHint || organizerName,
    dueAt: prepDueIso,
    completed: false,
    linkedTaskId: null,
    supportingDocRef: null,
  }));

  return { calendarEntry, meeting, agendaItems, preparationItems };
}

/* ==================== 9. Access Control Guards ==================== */

export type CalMtgSimulatedRole =
  | 'workspace_admin'
  | 'manager'
  | 'hr_manager'
  | 'member'
  | 'guest_external';

export function canAccessCalendar(params: {
  calendar: CalendarDefinition;
  actorUserId: string;
  actorRole: CalMtgSimulatedRole;
  memberships: CalendarMembership[];
}): boolean {
  const { calendar, actorUserId, actorRole, memberships } = params;
  if (actorRole === 'guest_external') return false;
  if (calendar.calendarType === 'personal') {
    if (calendar.ownerUserId === actorUserId) return true;
    return memberships.some((m) => m.calendarId === calendar.id && m.userId === actorUserId);
  }
  if (calendar.visibilityPolicy === 'private_owner') {
    return calendar.ownerUserId === actorUserId || actorRole === 'workspace_admin';
  }
  if (calendar.visibilityPolicy === 'selected_members') {
    return (
      actorRole === 'workspace_admin' ||
      calendar.ownerUserId === actorUserId ||
      memberships.some((m) => m.calendarId === calendar.id && m.userId === actorUserId)
    );
  }
  return true;
}

export function canAccessMeeting(params: {
  meeting: Meeting;
  actorUserId: string;
  actorRole: CalMtgSimulatedRole;
  participants: MeetingParticipant[];
}): boolean {
  const { meeting, actorUserId, actorRole, participants } = params;
  const isParticipant = participants.some(
    (p) => p.meetingId === meeting.id && p.userId === actorUserId
  );

  if (actorRole === 'guest_external') {
    return isParticipant && meeting.confidentiality === 'standard';
  }
  if (meeting.confidentiality === 'restricted_hr') {
    return actorRole === 'workspace_admin' || actorRole === 'hr_manager' || isParticipant;
  }
  if (meeting.confidentiality === 'confidential_board') {
    return actorRole === 'workspace_admin' || actorRole === 'manager' || isParticipant;
  }
  return true;
}

/* ==================== 10. Derived Calendar & Meetings Analytics ==================== */

export interface CalendarAnalyticsReport {
  totalScheduledEntries: number;
  confirmedEntriesCount: number;
  cancelledEntriesCount: number;
  scheduledHours: number;
  /** Strictly excludes task_deadline_ref and date-only deadlines! */
  meetingHours: number;
  focusAndTimeBlockHours: number;
  conflictPairsCount: number;
  confirmedReservationsCount: number;
  cancelledReservationsCount: number;
  /** Strictly excludes cancelled & rejected reservations! */
  resourceUtilization: Array<{
    resourceId: string;
    resourceName: string;
    confirmedBookings: number;
    bookedHours: number;
    utilizationPercent: number;
  }>;
  ownerAllocation: Array<{
    ownerName: string;
    entryCount: number;
    scheduledHours: number;
  }>;
}

export function computeCalendarAnalytics(params: {
  entries: CalendarEntry[];
  resources: BookableResource[];
  reservations: ResourceReservation[];
  referenceWindowHours?: number;
}): CalendarAnalyticsReport {
  const { entries, resources, reservations, referenceWindowHours = 40 } = params;

  const activeNonCancelled = entries.filter((e) => e.status !== 'cancelled');
  const cancelledEntriesCount = entries.filter((e) => e.status === 'cancelled').length;
  const confirmedEntriesCount = entries.filter((e) => e.status === 'confirmed' || e.status === 'completed').length;

  let scheduledMinutes = 0;
  let meetingMinutes = 0;
  let focusMinutes = 0;
  const ownerMap = new Map<string, { count: number; minutes: number }>();

  for (const e of activeNonCancelled) {
    // Do not count date-only task deadlines as scheduled working/meeting hours!
    if (e.isDateOnlyDeadline || e.entryType === 'task_deadline_ref') continue;
    const durMins = e.allDay
      ? 480
      : Math.max(0, Math.round((parseInstantMs(e.endAt) - parseInstantMs(e.startAt)) / 60_000));
    scheduledMinutes += durMins;
    if (e.entryType === 'meeting') meetingMinutes += durMins;
    if (e.entryType === 'focus_time' || e.entryType === 'time_block') focusMinutes += durMins;

    const prev = ownerMap.get(e.ownerName) ?? { count: 0, minutes: 0 };
    ownerMap.set(e.ownerName, { count: prev.count + 1, minutes: prev.minutes + durMins });
  }

  // Pairwise confirmed overlap count per owner
  let conflictPairsCount = 0;
  const confirmedTimed = entries.filter(
    (e) => e.status === 'confirmed' && !e.allDay && !e.isDateOnlyDeadline
  );
  for (let i = 0; i < confirmedTimed.length; i++) {
    for (let j = i + 1; j < confirmedTimed.length; j++) {
      if (
        confirmedTimed[i].ownerUserId === confirmedTimed[j].ownerUserId &&
        intervalsOverlap(
          confirmedTimed[i].startAt,
          confirmedTimed[i].endAt,
          confirmedTimed[j].startAt,
          confirmedTimed[j].endAt
        )
      ) {
        conflictPairsCount += 1;
      }
    }
  }

  const confirmedRes = reservations.filter((r) => r.status === 'confirmed' || r.status === 'completed');
  const cancelledRes = reservations.filter((r) => r.status === 'cancelled');

  const resourceUtilization = resources
    .filter((r) => r.status !== 'archived')
    .map((res) => {
      const resBookings = confirmedRes.filter((b) => b.resourceId === res.id);
      const mins = resBookings.reduce(
        (acc, b) => acc + Math.max(0, Math.round((parseInstantMs(b.endAt) - parseInstantMs(b.startAt)) / 60_000)),
        0
      );
      const bookedHours = Math.round((mins / 60) * 10) / 10;
      const utilizationPercent = Math.min(100, Math.round((bookedHours / Math.max(1, referenceWindowHours)) * 100));
      return {
        resourceId: res.id,
        resourceName: res.name,
        confirmedBookings: resBookings.length,
        bookedHours,
        utilizationPercent,
      };
    });

  const ownerAllocation = Array.from(ownerMap.entries()).map(([ownerName, v]) => ({
    ownerName,
    entryCount: v.count,
    scheduledHours: Math.round((v.minutes / 60) * 10) / 10,
  }));

  return {
    totalScheduledEntries: activeNonCancelled.length,
    confirmedEntriesCount,
    cancelledEntriesCount,
    scheduledHours: Math.round((scheduledMinutes / 60) * 10) / 10,
    meetingHours: Math.round((meetingMinutes / 60) * 10) / 10,
    focusAndTimeBlockHours: Math.round((focusMinutes / 60) * 10) / 10,
    conflictPairsCount,
    confirmedReservationsCount: confirmedRes.length,
    cancelledReservationsCount: cancelledRes.length,
    resourceUtilization,
    ownerAllocation,
  };
}

export interface MeetingAnalyticsReport {
  totalMeetings: number;
  completedMeetings: number;
  cancelledMeetings: number;
  scheduledDurationHours: number;
  actualDurationHours: number;
  invitationAcceptanceRatePercent: number;
  /** Strictly derived from recorded attendance (declined invitation is NOT counted as absent unless policy requires it) */
  attendanceRatePercent: number;
  quorumApplicableCount: number;
  quorumMetCount: number;
  totalDecisions: number;
  adoptedDecisions: number;
  implementedDecisions: number;
  pendingImplementationDecisions: number;
  totalActionItems: number;
  completedActionItems: number;
  openActionItems: number;
  overdueActionItems: number;
}

export function computeMeetingAnalytics(params: {
  meetings: Meeting[];
  participants: MeetingParticipant[];
  attendance: MeetingAttendance[];
  quorumPolicies: MeetingQuorumPolicy[];
  decisions: MeetingDecision[];
  actionItems: MeetingActionItem[];
  referenceTodayIso: string;
  countDeclinedAsAbsent?: boolean;
}): MeetingAnalyticsReport {
  const {
    meetings,
    participants,
    attendance,
    quorumPolicies,
    decisions,
    actionItems,
    referenceTodayIso,
    countDeclinedAsAbsent = false,
  } = params;

  const activeMeetings = meetings.filter((m) => m.status !== 'archived');
  const completedMeetings = activeMeetings.filter((m) => m.status === 'completed').length;
  const cancelledMeetings = activeMeetings.filter((m) => m.status === 'cancelled').length;

  let scheduledMins = 0;
  let actualMins = 0;
  for (const m of activeMeetings) {
    if (m.status === 'cancelled') continue;
    scheduledMins += Math.max(
      0,
      Math.round((parseInstantMs(m.scheduledEndAt) - parseInstantMs(m.scheduledStartAt)) / 60_000)
    );
    if (m.actualStartAt && m.actualEndAt) {
      actualMins += Math.max(
        0,
        Math.round((parseInstantMs(m.actualEndAt) - parseInstantMs(m.actualStartAt)) / 60_000)
      );
    }
  }

  const invited = participants.filter((p) => p.invitationStatus === 'sent_local');
  const accepted = invited.filter((p) => p.responseStatus === 'accepted').length;
  const invitationAcceptanceRatePercent =
    invited.length > 0 ? Math.round((accepted / invited.length) * 100) : 0;

  // Attendance rate strictly from recorded attendance records (not from declined invitations unless policy enabled)
  const recordedAtt = attendance.filter((a) => a.attendanceStatus !== 'not_recorded');
  const presentCount = recordedAtt.filter(
    (a) =>
      a.attendanceStatus === 'present' ||
      a.attendanceStatus === 'late' ||
      a.attendanceStatus === 'left_early'
  ).length;
  const extraDeclinedDenom = countDeclinedAsAbsent
    ? participants.filter(
        (p) =>
          p.responseStatus === 'declined' &&
          !recordedAtt.some((a) => a.meetingParticipantId === p.id)
      ).length
    : 0;
  const attDenom = recordedAtt.length + extraDeclinedDenom;
  const attendanceRatePercent = attDenom > 0 ? Math.round((presentCount / attDenom) * 100) : 0;

  const policyMap = new Map(quorumPolicies.map((q) => [q.id, q]));
  let quorumApplicableCount = 0;
  let quorumMetCount = 0;
  for (const m of activeMeetings) {
    if (!m.quorumPolicyId) continue;
    const pol = policyMap.get(m.quorumPolicyId) ?? null;
    if (!pol) continue;
    quorumApplicableCount += 1;
    const qRes = evaluateMeetingQuorum({
      policy: pol,
      participants: participants.filter((p) => p.meetingId === m.id),
      attendance: attendance.filter((a) => a.meetingId === m.id),
    });
    if (qRes.state === 'met') quorumMetCount += 1;
  }

  const adoptedDecisions = decisions.filter((d) => d.status === 'adopted').length;
  const implementedDecisions = decisions.filter(
    (d) => d.status === 'adopted' && d.implementationStatus === 'implemented'
  ).length;
  const pendingImplementationDecisions = decisions.filter(
    (d) =>
      d.status === 'adopted' &&
      (d.implementationStatus === 'not_started' ||
        d.implementationStatus === 'in_progress' ||
        d.implementationStatus === 'blocked')
  ).length;

  const nonCancelledActions = actionItems.filter((a) => a.status !== 'cancelled');
  const completedActionItems = nonCancelledActions.filter((a) => a.status === 'completed').length;
  const openActionItems = nonCancelledActions.filter(
    (a) => a.status === 'open' || a.status === 'in_progress'
  ).length;
  const overdueActionItems = nonCancelledActions.filter(
    (a) =>
      (a.status === 'open' || a.status === 'in_progress') &&
      Boolean(a.dueAt) &&
      a.dueAt!.slice(0, 10) < referenceTodayIso.slice(0, 10)
  ).length;

  return {
    totalMeetings: activeMeetings.length,
    completedMeetings,
    cancelledMeetings,
    scheduledDurationHours: Math.round((scheduledMins / 60) * 10) / 10,
    actualDurationHours: Math.round((actualMins / 60) * 10) / 10,
    invitationAcceptanceRatePercent,
    attendanceRatePercent,
    quorumApplicableCount,
    quorumMetCount,
    totalDecisions: decisions.length,
    adoptedDecisions,
    implementedDecisions,
    pendingImplementationDecisions,
    totalActionItems: nonCancelledActions.length,
    completedActionItems,
    openActionItems,
    overdueActionItems,
  };
}

export function evaluateDueReminders(
  reminders: CalendarReminder[],
  nowIso: string
): CalendarReminder[] {
  const nowMs = parseInstantMs(nowIso);
  if (!Number.isFinite(nowMs)) return [];
  return reminders.filter(
    (r) => r.status === 'pending' && parseInstantMs(r.dueAt) <= nowMs
  );
}
