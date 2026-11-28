/* ==================== Goals & Habits 2.0 Comprehensive Unit Tests (Scenarios A–K) ==================== */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialEngagementSeed } from '../engagement/seedData';
import {
  buildOKRCycleFinalSnapshot,
  canUserAccessHabitSummary,
  canUserViewHabitDetail,
  computeDerivedKeyResultFromSource,
  computeGoalProgress,
  computeGoalsReportSummary,
  computeHabitAnalytics,
  computeHabitStreak,
  computeKeyResultProgress,
  evaluateGoalHealth,
  evaluateHabitAchievements,
  expandHabitOccurrences,
  isDuplicateProgressSourceEvent,
  wouldCreateGoalCycle,
  wouldCreateMilestoneCycle,
} from './engine';
import {
  GOALS_HABITS_SCHEMA_VERSION,
  migrateRepoToGoalsHabitsV12,
  parseAndValidateGoalsHabitsImport,
} from './migration';
import type { Goal, Habit, HabitScheduleVersion, HabitTrackingEntry, KeyResult } from './types';

/* ==================== Scenario A: Non-Destructive v12 Migration & Idempotency ==================== */

test('Scenario A: v12 migration preserves existing data, links HRM goals safely, and is strictly idempotent', () => {
  const baseSeed = createInitialEngagementSeed();
  const simulatedV11 = {
    ...baseSeed,
    schemaVersion: 11,
    ghGoals: [],
    ghHabits: [],
    ghMigrationMeta: null,
  };

  const firstRun = migrateRepoToGoalsHabitsV12(simulatedV11, { nowIso: '2026-11-28' });
  assert.equal(firstRun.schemaVersion, GOALS_HABITS_SCHEMA_VERSION);
  assert.ok(firstRun.ghGoals.length >= 6);
  assert.ok(firstRun.ghHabits.length >= 5);
  // Existing HRM employee goals remain untouched and linked without duplication
  assert.equal(firstRun.hrmEmployeeGoals.length, baseSeed.hrmEmployeeGoals.length);
  assert.ok(firstRun.ghMigrationMeta!.preservedHrmGoalsLinkedCount >= 2);

  // Re-running migration must NOT duplicate goals or habits
  const secondRun = migrateRepoToGoalsHabitsV12(firstRun, { nowIso: '2026-11-28', explicitReRun: true });
  assert.equal(secondRun.ghGoals.length, firstRun.ghGoals.length);
  assert.equal(secondRun.ghHabits.length, firstRun.ghHabits.length);
  assert.equal(secondRun.ghMigrationMeta!.migrationRuns, 2);

  // Invalid import recovery skips corrupt records safely
  const parsed = parseAndValidateGoalsHabitsImport(
    JSON.stringify({ ghGoals: [{ id: 'g-ok', workspaceId: 'ws-personal-main', title: 'Valid' }, { bad: true }] })
  );
  assert.equal(parsed.ok, true);
  assert.equal(parsed.validGoals.length, 1);
  assert.equal(parsed.skippedCount, 1);
});

/* ==================== Scenario B: Professional OKR Math, Zero Denominator, Health & Final Snapshot ==================== */

test('Scenario B: OKR weighted calculation, decreasing targets, zero denominator, missing metric != 0, and immutable cycle closure', () => {
  const krInc: KeyResult = {
    id: 'k1', workspaceId: 'ws1', objectiveGoalId: 'g1', keyResultCode: 'KR1', title: 'Inc',
    description: '', metricType: 'percentage', startValue: 70, targetValue: 90, currentValue: 85,
    unit: '%', direction: 'increase', weight: 50, calculationMethod: 'latest_value',
    measurementSource: 'manual', status: 'active', createdAt: '2026-10-01', updatedAt: '2026-11-01',
  };
  const krDec: KeyResult = {
    ...krInc, id: 'k2', keyResultCode: 'KR2', title: 'Dec', metricType: 'number',
    startValue: 10, targetValue: 2, currentValue: 6, direction: 'decrease', weight: 50,
  };
  const krZeroDenom: KeyResult = {
    ...krInc, id: 'k3', startValue: 10, targetValue: 10, currentValue: 10, weight: 10,
  };
  const krMissing: KeyResult = {
    ...krInc, id: 'k4', currentValue: null, missingAsZero: false, weight: 10,
  };
  const krOver: KeyResult = {
    ...krInc, id: 'k5', startValue: 0, targetValue: 100, currentValue: 130, allowOverachievement: false,
  };

  assert.equal(computeKeyResultProgress(krInc).progressPercent, 75);
  assert.equal(computeKeyResultProgress(krDec).progressPercent, 50);
  assert.equal(computeKeyResultProgress(krZeroDenom).progressPercent, 100);
  assert.equal(computeKeyResultProgress(krMissing).isUnknown, true);
  assert.equal(computeKeyResultProgress(krMissing).progressPercent, null);

  const overRes = computeKeyResultProgress(krOver);
  assert.equal(overRes.progressPercent, 100); // Clamped for standard reporting
  assert.equal(overRes.rawPercent, 130); // Raw overachievement preserved separately!

  const goal: Goal = {
    id: 'g1', workspaceId: 'ws1', goalCode: 'O1', title: 'Test Objective', description: '',
    goalType: 'team', isOkrObjective: true, ownerType: 'team', ownerId: 't1', ownerLabel: 'Team',
    parentGoalId: null, responsibleUserId: 'u1', responsibleUserName: 'U1', cycleId: 'c1',
    startsAt: '2026-10-01', targetAt: '2026-12-31', completedAt: null, status: 'active',
    priority: 'high', visibilityPolicy: 'workspace', progressMethod: 'weighted_key_results',
    checkInFrequency: 'weekly', targetDefinition: {}, createdByUserId: 'u1', createdAt: '2026-10-01',
    updatedAt: '2026-11-01', archivedAt: null,
  };

  const prog = computeGoalProgress({ goal, keyResults: [krInc, krDec], milestones: [] });
  assert.equal(prog.progressPercent, 62.5); // (75*50 + 50*50)/100

  // Health stays strictly separate from lifecycle status
  const health = evaluateGoalHealth({
    goal,
    progress: { progressPercent: 20, rawPercent: 20, isUnknown: false },
    checkIns: [],
    milestones: [],
    allGoals: [goal],
    alignments: [],
    nowDate: '2026-12-15',
  });
  assert.equal(health.health, 'off_track');
  assert.equal(goal.status, 'active'); // Authoritative status NOT overwritten!

  // Finalizing OKR Cycle locks historical snapshot
  const snap = buildOKRCycleFinalSnapshot({
    cycle: {
      id: 'c1', workspaceId: 'ws1', name: 'Q4', periodType: 'quarterly',
      startsAt: '2026-10-01', endsAt: '2026-12-31', status: 'active',
      finalWeightedScore: null, closedAt: null, closedSnapshot: null, createdAt: '2026-10-01',
    },
    goals: [goal],
    keyResults: [krInc, krDec],
    milestones: [],
    checkIns: [],
    alignments: [],
    nowDate: '2026-12-31',
  });
  assert.equal(snap.finalWeightedScore, 62.5);
  assert.equal(snap.snapshot[0].keyResults.length, 2);
});

/* ==================== Scenario C: Goal Hierarchy & Cycle Rejection ==================== */

test('Scenario C: Parent hierarchy & milestone cycle detection blocks loops while preserving aggregation', () => {
  const gA = { id: 'A', parentGoalId: null } as Goal;
  const gB = { id: 'B', parentGoalId: 'A' } as Goal;
  const gC = { id: 'C', parentGoalId: 'B' } as Goal;

  // Trying to make A a child of C must be rejected as cyclic!
  assert.equal(
    wouldCreateGoalCycle({ goals: [gA, gB, gC], alignments: [], sourceGoalId: 'A', targetGoalId: 'C', edgeKind: 'parent' }),
    true
  );
  // Making a fresh goal D a child of C is valid
  assert.equal(
    wouldCreateGoalCycle({ goals: [gA, gB, gC], alignments: [], sourceGoalId: 'D', targetGoalId: 'C', edgeKind: 'parent' }),
    false
  );

  // Milestone dependency cycle detection
  const ms = [
    { id: 'm1', dependsOnMilestoneIds: [] },
    { id: 'm2', dependsOnMilestoneIds: ['m1'] },
  ] as any;
  assert.equal(wouldCreateMilestoneCycle(ms, 'm1', 'm2'), true);
  assert.equal(wouldCreateMilestoneCycle(ms, 'm3', 'm2'), false);
});

/* ==================== Scenario D & I: Cross-Module Derived Metrics & Double-Count Prevention ==================== */

test('Scenario D & I: Derived Task/Survey/Habit metrics work with strict sourceEventKey deduplication and contextual link rule', () => {
  const repo = migrateRepoToGoalsHabitsV12(createInitialEngagementSeed(), { nowIso: '2026-11-28' });
  const studyKr = repo.ghKeyResults.find((k) => k.id === 'kr-pers-study-1')!;
  assert.ok(studyKr);

  // Study habit has 210 minutes = 3.5 hours recorded across 6 entries
  const derived = computeDerivedKeyResultFromSource({
    kr: studyKr,
    repo,
    viewerUserId: 'usr-1001',
    viewerRole: 'owner',
  });
  assert.equal(derived.available, true);
  assert.equal(derived.value, 3.5);

  // Deduplication check
  const recordedEntry = {
    id: 'gp-dedup', workspaceId: 'ws-personal-main', goalId: studyKr.objectiveGoalId,
    keyResultId: studyKr.id, previousValue: 0, newValue: 3.5, progressPercent: 35,
    measurementMethod: 'derived' as const, sourceType: 'habits_tracked_total', sourceId: 'hab-pers-read',
    sourceEventKey: derived.sourceEventKey, comment: '', recordedByUserId: 'usr-1001',
    recordedByName: 'سارا', recordedAt: '2026-11-28', revisionOfEntryId: null,
  };
  assert.equal(isDuplicateProgressSourceEvent([recordedEntry], studyKr.id, derived.sourceEventKey), true);

  // Removing contributionRule makes Habit contextual-only (does NOT calculate KR progress)
  const repoWithoutRule = {
    ...repo,
    ghGoalHabitLinks: repo.ghGoalHabitLinks.map((l) =>
      l.habitId === 'hab-pers-read' ? { ...l, contributionRule: null } : l
    ),
  };
  const afterRemove = computeDerivedKeyResultFromSource({
    kr: studyKr,
    repo: repoWithoutRule,
    viewerUserId: 'usr-1001',
    viewerRole: 'owner',
  });
  assert.equal(afterRemove.available, false);
});

/* ==================== Scenarios E, F, G, H: Daily, Flexible Weekly, Duration/Quantity, Avoidance, Schedule Versions & Streaks ==================== */

test('Scenario E: Daily habit streak preserves unfinished today, breaks after missed period, and recomputes on correction', () => {
  const repo = migrateRepoToGoalsHabitsV12(createInitialEngagementSeed(), { nowIso: '2026-11-28' });
  const readHabit = repo.ghHabits.find((h) => h.id === 'hab-pers-read')!;

  // 2026-11-22..2026-11-27 completed (6 days), 2026-11-28 is TODAY and unfinished -> streak MUST remain 6!
  const occToday = expandHabitOccurrences({
    habit: readHabit,
    scheduleVersions: repo.ghHabitScheduleVersions,
    exceptions: repo.ghHabitScheduleExceptions,
    trackingEntries: repo.ghHabitTrackingEntries,
    rangeStart: '2026-11-20',
    rangeEnd: '2026-11-30',
    nowDate: '2026-11-28',
  });
  const streakToday = computeHabitStreak(occToday, readHabit, '2026-11-28');
  assert.equal(streakToday.currentStreak, 6);

  // Advance demo clock to 2026-11-29 (now 11-28 is missed!) -> current streak breaks to 0, longest remains 6
  const occTomorrow = expandHabitOccurrences({
    habit: readHabit,
    scheduleVersions: repo.ghHabitScheduleVersions,
    exceptions: repo.ghHabitScheduleExceptions,
    trackingEntries: repo.ghHabitTrackingEntries,
    rangeStart: '2026-11-20',
    rangeEnd: '2026-11-30',
    nowDate: '2026-11-29',
  });
  const streakTomorrow = computeHabitStreak(occTomorrow, readHabit, '2026-11-29');
  assert.equal(streakTomorrow.currentStreak, 0);
  assert.equal(streakTomorrow.longestStreak, 6);
  assert.equal(streakTomorrow.brokenStreaksCount, 1);
});

test('Scenario F: Flexible weekly 3x/week habit completes on any 3 days and never penalizes unfinished current week', () => {
  const repo = migrateRepoToGoalsHabitsV12(createInitialEngagementSeed(), { nowIso: '2026-11-28' });
  const walkHabit = repo.ghHabits.find((h) => h.id === 'hab-pers-walk')!;
  const occs = expandHabitOccurrences({
    habit: walkHabit,
    scheduleVersions: repo.ghHabitScheduleVersions,
    exceptions: [],
    trackingEntries: repo.ghHabitTrackingEntries,
    rangeStart: '2026-11-21',
    rangeEnd: '2026-12-04',
    nowDate: '2026-11-28', // First day of new week 11-28..12-04
  });

  const prevWeek = occs.find((o) => o.periodKey === 'W:2026-11-21')!;
  const currWeek = occs.find((o) => o.periodKey === 'W:2026-11-28')!;
  assert.equal(prevWeek.status, 'completed');
  assert.equal(prevWeek.actualValue, 3);
  assert.equal(currWeek.status, 'pending_in_progress');
});

test('Scenario G: Duration accumulation (20m + 10m = 30m completed) and Avoidance never assumes missing = success', () => {
  const repo = migrateRepoToGoalsHabitsV12(createInitialEngagementSeed(), { nowIso: '2026-11-28' });
  const readHabit = repo.ghHabits.find((h) => h.id === 'hab-pers-read')!;

  const partialEntry: HabitTrackingEntry = {
    id: 'e-part-1', workspaceId: 'ws-personal-main', habitId: readHabit.id,
    occurrenceKey: `${readHabit.id}::2026-11-28`, measurementValue: 20, measurementUnit: 'دقیقه',
    completionStatus: 'partial', note: '', sourceType: 'manual', sourceId: null,
    recordedAt: '2026-11-28T10:00', effectiveDate: '2026-11-28', createdByUserId: 'usr-1001', revisionOfEntryId: null,
  };
  const occPartial = expandHabitOccurrences({
    habit: readHabit,
    scheduleVersions: repo.ghHabitScheduleVersions,
    exceptions: [],
    trackingEntries: [...repo.ghHabitTrackingEntries, partialEntry],
    rangeStart: '2026-11-28',
    rangeEnd: '2026-11-28',
    nowDate: '2026-11-28',
  });
  assert.equal(occPartial[0].status, 'partial');
  assert.equal(occPartial[0].actualValue, 20);

  const remEntry: HabitTrackingEntry = {
    ...partialEntry, id: 'e-part-2', measurementValue: 10, recordedAt: '2026-11-28T18:00',
  };
  const occFull = expandHabitOccurrences({
    habit: readHabit,
    scheduleVersions: repo.ghHabitScheduleVersions,
    exceptions: [],
    trackingEntries: [...repo.ghHabitTrackingEntries, partialEntry, remEntry],
    rangeStart: '2026-11-28',
    rangeEnd: '2026-11-28',
    nowDate: '2026-11-28',
  });
  assert.equal(occFull[0].status, 'completed');
  assert.equal(occFull[0].actualValue, 30);

  // Avoidance: missing entry on a past date (2026-11-25) MUST be missed, NEVER completed!
  const avoidHabit = repo.ghHabits.find((h) => h.id === 'hab-pers-focus')!;
  const avoidOccs = expandHabitOccurrences({
    habit: avoidHabit,
    scheduleVersions: repo.ghHabitScheduleVersions,
    exceptions: [],
    trackingEntries: repo.ghHabitTrackingEntries,
    rangeStart: '2026-11-25',
    rangeEnd: '2026-11-26',
    nowDate: '2026-11-28',
  });
  assert.equal(avoidOccs.find((o) => o.scheduledDate === '2026-11-25')!.status, 'missed');
  assert.equal(avoidOccs.find((o) => o.scheduledDate === '2026-11-26')!.status, 'completed');
});

test('Scenario H: Schedule version split (MWF -> Tue/Thu) preserves historical occurrences under v1 and applies v2 to future dates', () => {
  const habit: Habit = {
    id: 'hab-split', workspaceId: 'ws1', ownerUserId: 'u1', ownerName: 'U1', title: 'Split Test',
    description: '', categoryId: 'c1', groupId: null, programId: null, habitType: 'positive',
    measurementType: 'binary', targetValue: 1, targetUnit: 'بار', timezone: 'Asia/Tehran',
    activeScheduleVersionId: 'v2',
    completionPolicy: {
      id: 'p1', mode: 'min_threshold', allowAccumulation: false,
      excusedPreservesStreak: true, pausedPreservesStreak: true, graceMissedPeriods: 0,
      requireExplicitAvoidanceConfirm: false,
    },
    visibility: 'private', sharedWithUserIds: [], status: 'active',
    startDate: '2026-11-02', endDate: null, createdAt: '2026-11-02', updatedAt: '2026-11-09', archivedAt: null,
  };
  const versions: HabitScheduleVersion[] = [
    {
      id: 'v1', habitId: 'hab-split', versionNumber: 1, frequency: 'specific_weekdays',
      interval: 1, weekdays: [1, 3, 5], // Mon, Wed, Fri
      targetOccurrencesPerPeriod: 1, scheduledTime: '09:00', periodDefinition: 'day',
      weekStartsOn: 6, timezone: 'Asia/Tehran', effectiveFrom: '2026-11-02', effectiveTo: '2026-11-08',
      createdAt: '2026-11-02',
    },
    {
      id: 'v2', habitId: 'hab-split', versionNumber: 2, frequency: 'specific_weekdays',
      interval: 1, weekdays: [2, 4], // Tue, Thu
      targetOccurrencesPerPeriod: 1, scheduledTime: '09:00', periodDefinition: 'day',
      weekStartsOn: 6, timezone: 'Asia/Tehran', effectiveFrom: '2026-11-09', effectiveTo: null,
      createdAt: '2026-11-09',
    },
  ];
  const occs = expandHabitOccurrences({
    habit,
    scheduleVersions: versions,
    exceptions: [],
    trackingEntries: [],
    rangeStart: '2026-11-02',
    rangeEnd: '2026-11-15',
    nowDate: '2026-11-15',
  });
  const v1Occs = occs.filter((o) => o.scheduleVersionId === 'v1');
  const v2Occs = occs.filter((o) => o.scheduleVersionId === 'v2');
  assert.equal(v1Occs.length, 3); // Mon 11-02, Wed 11-04, Fri 11-06
  assert.equal(v2Occs.length, 2); // Tue 11-10, Thu 11-12
  // No duplicate occurrence keys
  assert.equal(new Set(occs.map((o) => o.occurrenceKey)).size, occs.length);
});

/* ==================== Scenario J: Privacy Enforcement ==================== */

test('Scenario J: Personal Habits are strictly private by default; HRM manager and org admin cannot view unshared private habits', () => {
  const repo = migrateRepoToGoalsHabitsV12(createInitialEngagementSeed(), { nowIso: '2026-11-28' });
  const privateHabit = repo.ghHabits.find((h) => h.id === 'hab-ava-private-1')!;
  const sharedHabit = repo.ghHabits.find((h) => h.id === 'hab-pers-walk')!;

  // Owner usr-1001 has full access
  assert.equal(canUserViewHabitDetail(privateHabit, 'usr-1001'), true);
  // Another member & HRM manager CANNOT view private habit!
  assert.equal(canUserViewHabitDetail(privateHabit, 'usr-1003'), false);
  assert.equal(canUserAccessHabitSummary(privateHabit, 'usr-1003', 'admin'), false);
  // Explicitly shared summary allows usr-1002 summary only (still NOT detail edit!)
  assert.equal(canUserAccessHabitSummary(sharedHabit, 'usr-1002', 'member'), true);
  assert.equal(canUserViewHabitDetail(sharedHabit, 'usr-1002'), false);
  // Unlisted member usr-1003 still cannot access usr-1002's shared summary
  assert.equal(canUserAccessHabitSummary(sharedHabit, 'usr-1003', 'admin'), false);
});

/* ==================== Scenario K: Accurate Reporting Denominators & Achievement Non-Duplication ==================== */

test('Scenario K: Reporting excludes future occurrences from denominator and never awards duplicate achievements', () => {
  const repo = migrateRepoToGoalsHabitsV12(createInitialEngagementSeed(), { nowIso: '2026-11-28' });
  const readHabit = repo.ghHabits.find((h) => h.id === 'hab-pers-read')!;
  const occs = expandHabitOccurrences({
    habit: readHabit,
    scheduleVersions: repo.ghHabitScheduleVersions,
    exceptions: repo.ghHabitScheduleExceptions,
    trackingEntries: repo.ghHabitTrackingEntries,
    rangeStart: '2026-11-21',
    rangeEnd: '2026-12-10', // Includes many future days!
    nowDate: '2026-11-28',
  });
  const analytics = computeHabitAnalytics({
    habit: readHabit,
    occurrences: occs,
    entries: repo.ghHabitTrackingEntries,
    nowDate: '2026-11-28',
  });
  // 2026-11-21 is excused (excluded), 22..27 are 6 completed, 28 is pending_in_progress (excluded), 29..12-10 are future (excluded)
  assert.equal(analytics.successfulEligiblePeriods, 6);
  assert.equal(analytics.totalEvaluatedEligiblePeriods, 6);
  assert.equal(analytics.completionRatePercent, 100);
  assert.equal(analytics.totalTrackedDurationMinutes, 210);

  // Running achievement evaluator twice never duplicates one-time awards
  const awards1 = evaluateHabitAchievements({
    workspaceId: 'ws-personal-main',
    ownerUserId: 'usr-1001',
    habits: [readHabit],
    occurrencesByHabit: { [readHabit.id]: occs },
    entries: repo.ghHabitTrackingEntries,
    definitions: repo.ghHabitAchievementDefinitions,
    existingAwards: repo.ghHabitAchievementAwards,
    nowDate: '2026-11-28',
  });
  const awards2 = evaluateHabitAchievements({
    workspaceId: 'ws-personal-main',
    ownerUserId: 'usr-1001',
    habits: [readHabit],
    occurrencesByHabit: { [readHabit.id]: occs },
    entries: repo.ghHabitTrackingEntries,
    definitions: repo.ghHabitAchievementDefinitions,
    existingAwards: awards1,
    nowDate: '2026-11-28',
  });
  assert.equal(awards1.length, awards2.length);

  // Goals report derives exclusively from stored records
  const goalsReport = computeGoalsReportSummary({
    goals: repo.ghGoals.filter((g) => g.workspaceId === 'ws-personal-main'),
    cycles: repo.ghOkrCycles.filter((c) => c.workspaceId === 'ws-personal-main'),
    keyResults: repo.ghKeyResults.filter((k) => k.workspaceId === 'ws-personal-main'),
    milestones: repo.ghGoalMilestones.filter((m) => m.workspaceId === 'ws-personal-main'),
    checkIns: repo.ghGoalCheckIns.filter((c) => c.workspaceId === 'ws-personal-main'),
    alignments: repo.ghGoalAlignments.filter((a) => a.workspaceId === 'ws-personal-main'),
    reviews: repo.ghGoalReviews.filter((r) => r.workspaceId === 'ws-personal-main'),
    nowDate: '2026-11-28',
  });
  assert.ok(goalsReport.totalGoals >= 4);
  assert.ok(goalsReport.weightedOkrScore !== null);
  // Closed Q3 cycle preserves its locked 84.5 score
  const q3Comp = goalsReport.cycleComparisons.find((c) => c.cycleId === 'okr-pers-q3');
  assert.equal(q3Comp?.scorePercent, 84.5);
});
