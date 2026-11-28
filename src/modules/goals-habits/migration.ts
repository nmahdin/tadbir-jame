/* ==================== TADBIR Comprehensive — Non-Destructive Schema v12 Migration (Goals & Habits 2.0) ==================== */
/* Preserves all v1-v11 repository records, creates non-duplicate reference links to existing hrmEmployeeGoals without deleting or modifying them, strictly idempotent */

import type { EngagementRepositoryState } from '../engagement/types';
import {
  createDefaultGoalSettings,
  createDefaultHabitSettings,
  createInitialGoalsHabitsSeedSlice,
  SYSTEM_HABIT_ACHIEVEMENTS,
  SYSTEM_HABIT_TEMPLATES,
} from './seedData';
import type { Goal, GoalsHabitsMigrationMeta } from './types';

export const GOALS_HABITS_SCHEMA_VERSION = 12;

export function migrateRepoToGoalsHabitsV12(
  repo: EngagementRepositoryState,
  options?: { nowIso?: string; explicitReRun?: boolean }
): EngagementRepositoryState {
  const now = options?.nowIso ?? new Date().toISOString().slice(0, 10);
  const seed = createInitialGoalsHabitsSeedSlice();
  const prevVersion = typeof repo.schemaVersion === 'number' ? repo.schemaVersion : 11;

  const ghOkrCycles =
    Array.isArray(repo.ghOkrCycles) && repo.ghOkrCycles.length > 0
      ? [...repo.ghOkrCycles]
      : [...seed.ghOkrCycles];
  const ghGoals: Goal[] =
    Array.isArray(repo.ghGoals) && repo.ghGoals.length > 0
      ? [...repo.ghGoals]
      : [...seed.ghGoals];
  const ghGoalContributors =
    Array.isArray(repo.ghGoalContributors) && repo.ghGoalContributors.length > 0
      ? [...repo.ghGoalContributors]
      : [...seed.ghGoalContributors];
  const ghGoalAlignments =
    Array.isArray(repo.ghGoalAlignments) && repo.ghGoalAlignments.length > 0
      ? [...repo.ghGoalAlignments]
      : [...seed.ghGoalAlignments];
  const ghKeyResults =
    Array.isArray(repo.ghKeyResults) && repo.ghKeyResults.length > 0
      ? [...repo.ghKeyResults]
      : [...seed.ghKeyResults];
  const ghGoalProgressEntries = Array.isArray(repo.ghGoalProgressEntries)
    ? [...repo.ghGoalProgressEntries]
    : [...seed.ghGoalProgressEntries];
  const ghGoalCheckIns = Array.isArray(repo.ghGoalCheckIns)
    ? [...repo.ghGoalCheckIns]
    : [...seed.ghGoalCheckIns];
  const ghGoalMilestones = Array.isArray(repo.ghGoalMilestones)
    ? [...repo.ghGoalMilestones]
    : [...seed.ghGoalMilestones];
  const ghGoalInitiatives = Array.isArray(repo.ghGoalInitiatives)
    ? [...repo.ghGoalInitiatives]
    : [...seed.ghGoalInitiatives];
  const ghGoalReviews = Array.isArray(repo.ghGoalReviews)
    ? [...repo.ghGoalReviews]
    : [...seed.ghGoalReviews];
  const ghGoalTemplates =
    Array.isArray(repo.ghGoalTemplates) && repo.ghGoalTemplates.length > 0
      ? [...repo.ghGoalTemplates]
      : [...seed.ghGoalTemplates];
  const ghGoalMetricDefinitions =
    Array.isArray(repo.ghGoalMetricDefinitions) && repo.ghGoalMetricDefinitions.length > 0
      ? [...repo.ghGoalMetricDefinitions]
      : [...seed.ghGoalMetricDefinitions];
  const ghGoalAuditEvents = Array.isArray(repo.ghGoalAuditEvents)
    ? [...repo.ghGoalAuditEvents]
    : [...seed.ghGoalAuditEvents];

  const ghHabitCategories =
    Array.isArray(repo.ghHabitCategories) && repo.ghHabitCategories.length > 0
      ? [...repo.ghHabitCategories]
      : [...seed.ghHabitCategories];
  const ghHabits =
    Array.isArray(repo.ghHabits) && repo.ghHabits.length > 0
      ? [...repo.ghHabits]
      : [...seed.ghHabits];
  const ghHabitScheduleVersions =
    Array.isArray(repo.ghHabitScheduleVersions) && repo.ghHabitScheduleVersions.length > 0
      ? [...repo.ghHabitScheduleVersions]
      : [...seed.ghHabitScheduleVersions];
  const ghHabitTrackingEntries = Array.isArray(repo.ghHabitTrackingEntries)
    ? [...repo.ghHabitTrackingEntries]
    : [...seed.ghHabitTrackingEntries];
  const ghHabitScheduleExceptions = Array.isArray(repo.ghHabitScheduleExceptions)
    ? [...repo.ghHabitScheduleExceptions]
    : [...seed.ghHabitScheduleExceptions];
  const ghHabitReminders = Array.isArray(repo.ghHabitReminders)
    ? [...repo.ghHabitReminders]
    : [...seed.ghHabitReminders];
  const ghHabitGroups = Array.isArray(repo.ghHabitGroups)
    ? [...repo.ghHabitGroups]
    : [...seed.ghHabitGroups];
  const ghHabitPrograms = Array.isArray(repo.ghHabitPrograms)
    ? [...repo.ghHabitPrograms]
    : [...seed.ghHabitPrograms];
  const ghHabitReflections = Array.isArray(repo.ghHabitReflections)
    ? [...repo.ghHabitReflections]
    : [...seed.ghHabitReflections];
  const ghHabitAchievementDefinitions =
    Array.isArray(repo.ghHabitAchievementDefinitions) && repo.ghHabitAchievementDefinitions.length > 0
      ? [...repo.ghHabitAchievementDefinitions]
      : [...SYSTEM_HABIT_ACHIEVEMENTS];
  const ghHabitAchievementAwards = Array.isArray(repo.ghHabitAchievementAwards)
    ? [...repo.ghHabitAchievementAwards]
    : [...seed.ghHabitAchievementAwards];
  const ghHabitTemplates =
    Array.isArray(repo.ghHabitTemplates) && repo.ghHabitTemplates.length > 0
      ? [...repo.ghHabitTemplates]
      : [...SYSTEM_HABIT_TEMPLATES];
  const ghHabitAuditEvents = Array.isArray(repo.ghHabitAuditEvents)
    ? [...repo.ghHabitAuditEvents]
    : [...seed.ghHabitAuditEvents];
  const ghGoalHabitLinks = Array.isArray(repo.ghGoalHabitLinks)
    ? [...repo.ghGoalHabitLinks]
    : [...seed.ghGoalHabitLinks];

  const ghGoalSettingsByWorkspace = {
    ...seed.ghGoalSettingsByWorkspace,
    ...(repo.ghGoalSettingsByWorkspace ?? {}),
  };
  const ghHabitSettingsByWorkspace = {
    ...seed.ghHabitSettingsByWorkspace,
    ...(repo.ghHabitSettingsByWorkspace ?? {}),
  };

  // Safe non-destructive adoption/linking of pre-existing hrmEmployeeGoals without duplicating or modifying HRM records
  const hrmGoals = Array.isArray(repo.hrmEmployeeGoals) ? repo.hrmEmployeeGoals : [];
  const linkedHrmIds = new Set(
    ghGoals.map((g) => g.linkedHrmGoalId).filter((x): x is string => Boolean(x))
  );
  const existingGoalIds = new Set(ghGoals.map((g) => g.id));
  let newlyLinkedHrmGoals = 0;
  const warnings: string[] = [];

  for (const eg of hrmGoals) {
    const stableId = `goal-hrm-ref-${eg.id}`;
    if (linkedHrmIds.has(eg.id) || existingGoalIds.has(stableId)) {
      continue;
    }
    const wsId = eg.workspaceId || 'ws-personal-main';
    ghGoals.push({
      id: stableId,
      workspaceId: wsId,
      goalCode: `HRM-${eg.id.slice(-4).toUpperCase()}`,
      title: eg.title || 'هدف عملکردی متصل به HRM',
      description: eg.description || 'مرجع هم‌گام‌سازی‌شده از ماژول منابع انسانی (HRM همچنان مرجع ارزیابی رسمی است).',
      goalType: 'development',
      isOkrObjective: false,
      ownerType: 'user',
      ownerId: eg.employeeId,
      ownerLabel: `پرونده HR (${eg.employeeId})`,
      parentGoalId: null,
      responsibleUserId: 'usr-1001',
      responsibleUserName: 'سارا رضایی',
      cycleId: null,
      startsAt: eg.updatedAt || now,
      targetAt: eg.dueDate || now,
      completedAt: eg.status === 'completed' ? eg.updatedAt || now : null,
      status: eg.status === 'completed' ? 'completed' : 'active',
      priority: 'medium',
      visibilityPolicy: 'team',
      progressMethod: 'manual_percent',
      checkInFrequency: 'monthly',
      targetDefinition: { manualPercent: typeof eg.progressPercent === 'number' ? eg.progressPercent : null },
      linkedHrmGoalId: eg.id,
      createdByUserId: 'usr-1001',
      createdAt: eg.updatedAt || now,
      updatedAt: now,
      archivedAt: null,
    });
    existingGoalIds.add(stableId);
    linkedHrmIds.add(eg.id);
    newlyLinkedHrmGoals += 1;
    if (!eg.dueDate) {
      warnings.push(`هدف HRM ${eg.id} فاقد تاریخ سررسید بود و با تاریخ مبنا ثبت شد.`);
    }
  }

  for (const g of ghGoals) {
    if (!ghGoalSettingsByWorkspace[g.workspaceId]) {
      ghGoalSettingsByWorkspace[g.workspaceId] = createDefaultGoalSettings(g.workspaceId);
    }
    if (!ghHabitSettingsByWorkspace[g.workspaceId]) {
      ghHabitSettingsByWorkspace[g.workspaceId] = createDefaultHabitSettings(g.workspaceId);
    }
  }

  const prevRuns = repo.ghMigrationMeta?.migrationRuns ?? 0;
  const shouldIncrement =
    prevVersion < GOALS_HABITS_SCHEMA_VERSION ||
    !repo.ghMigrationMeta ||
    Boolean(options?.explicitReRun);

  const ghMigrationMeta: GoalsHabitsMigrationMeta = {
    schemaVersion: GOALS_HABITS_SCHEMA_VERSION,
    migratedAt: now,
    preservedHrmGoalsLinkedCount: linkedHrmIds.size,
    preservedGoalsCount: ghGoals.length,
    preservedHabitsCount: ghHabits.length,
    warnings: [...(repo.ghMigrationMeta?.warnings ?? []), ...warnings],
    migrationRuns: shouldIncrement ? prevRuns + 1 : Math.max(1, prevRuns),
  };

  return {
    ...repo,
    schemaVersion: Math.max(prevVersion, GOALS_HABITS_SCHEMA_VERSION),
    ghOkrCycles,
    ghGoals,
    ghGoalContributors,
    ghGoalAlignments,
    ghKeyResults,
    ghGoalProgressEntries,
    ghGoalCheckIns,
    ghGoalMilestones,
    ghGoalInitiatives,
    ghGoalReviews,
    ghGoalTemplates,
    ghGoalMetricDefinitions,
    ghGoalSettingsByWorkspace,
    ghGoalAuditEvents,
    ghHabitCategories,
    ghHabits,
    ghHabitScheduleVersions,
    ghHabitTrackingEntries,
    ghHabitScheduleExceptions,
    ghHabitReminders,
    ghHabitGroups,
    ghHabitPrograms,
    ghHabitReflections,
    ghHabitAchievementDefinitions,
    ghHabitAchievementAwards,
    ghHabitTemplates,
    ghHabitSettingsByWorkspace,
    ghHabitAuditEvents,
    ghGoalHabitLinks,
    ghMigrationMeta,
  };
}

export function createGoalsHabitsBackupJson(repo: EngagementRepositoryState): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      schemaVersion: repo.schemaVersion,
      ghOkrCycles: repo.ghOkrCycles,
      ghGoals: repo.ghGoals,
      ghGoalContributors: repo.ghGoalContributors,
      ghGoalAlignments: repo.ghGoalAlignments,
      ghKeyResults: repo.ghKeyResults,
      ghGoalProgressEntries: repo.ghGoalProgressEntries,
      ghGoalCheckIns: repo.ghGoalCheckIns,
      ghGoalMilestones: repo.ghGoalMilestones,
      ghGoalInitiatives: repo.ghGoalInitiatives,
      ghGoalReviews: repo.ghGoalReviews,
      ghGoalTemplates: repo.ghGoalTemplates,
      ghHabits: repo.ghHabits,
      ghHabitScheduleVersions: repo.ghHabitScheduleVersions,
      ghHabitTrackingEntries: repo.ghHabitTrackingEntries,
      ghHabitScheduleExceptions: repo.ghHabitScheduleExceptions,
      ghHabitReminders: repo.ghHabitReminders,
      ghHabitCategories: repo.ghHabitCategories,
      ghHabitGroups: repo.ghHabitGroups,
      ghHabitPrograms: repo.ghHabitPrograms,
      ghHabitReflections: repo.ghHabitReflections,
      ghHabitAchievementAwards: repo.ghHabitAchievementAwards,
      ghGoalHabitLinks: repo.ghGoalHabitLinks,
      ghMigrationMeta: repo.ghMigrationMeta,
    },
    null,
    2
  );
}

/**
 * Validates and recovers imported Goals/Habits JSON backup without overwriting valid existing records with corrupt data.
 */
export function parseAndValidateGoalsHabitsImport(rawJson: string): {
  ok: boolean;
  message: string;
  validGoals: Goal[];
  skippedCount: number;
} {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, message: 'ساختار فایل JSON نامعتبر است.', validGoals: [], skippedCount: 0 };
    }
    const rawGoals = Array.isArray(parsed.ghGoals) ? parsed.ghGoals : [];
    const validGoals: Goal[] = [];
    let skippedCount = 0;
    for (const item of rawGoals) {
      if (
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        item.title.trim().length > 0 &&
        typeof item.workspaceId === 'string'
      ) {
        validGoals.push(item as Goal);
      } else {
        skippedCount += 1;
      }
    }
    return {
      ok: true,
      message: `${validGoals.length} هدف معتبر آماده بازیابی است${skippedCount > 0 ? ` (${skippedCount} رکورد ناقص نادیده گرفته شد)` : ''}.`,
      validGoals,
      skippedCount,
    };
  } catch {
    return { ok: false, message: 'خطا در خواندن JSON واردشده (فرمت خراب است).', validGoals: [], skippedCount: 0 };
  }
}
