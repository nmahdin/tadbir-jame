/* ==================== TADBIR Comprehensive — Goals & Habits 2.0 Domain Types ==================== */
/* Strictly decoupled entities: Goal, KeyResult, Milestone, Initiative, CheckIn, Review, Habit, HabitOccurrence, HabitTrackingEntry, GoalHabitLink */

export type GoalType =
  | 'personal'
  | 'team'
  | 'department'
  | 'workspace'
  | 'strategic'
  | 'development'
  | 'project_related';

export type GoalOwnerType = 'workspace' | 'user' | 'team' | 'department' | 'project';

/** Authoritative lifecycle status (NEVER silently overwritten by derived health) */
export type GoalLifecycleStatus =
  | 'draft'
  | 'planned'
  | 'active'
  | 'paused'
  | 'completed'
  | 'not_achieved'
  | 'cancelled'
  | 'archived';

/** Derived health classification (explicitly separate from GoalLifecycleStatus) */
export type GoalHealthStatus = 'on_track' | 'at_risk' | 'off_track' | 'completed' | 'unknown';

export type GoalPriority = 'low' | 'medium' | 'high' | 'critical';

export type GoalVisibilityPolicy = 'private' | 'team' | 'workspace' | 'organization_shared';

export type GoalProgressMethod =
  | 'manual_percent'
  | 'numeric_target'
  | 'weighted_key_results'
  | 'weighted_milestones'
  | 'child_alignment'
  | 'binary_completion';

export type GoalAlignmentType =
  | 'parent_child'
  | 'supports'
  | 'depends_on'
  | 'contributes_to'
  | 'related';

export type GoalContributorRole = 'owner' | 'responsible' | 'contributor' | 'reviewer' | 'observer';

export type OKRCyclePeriodType = 'monthly' | 'quarterly' | 'half_yearly' | 'annual' | 'custom';

export type OKRCycleStatus = 'draft' | 'planning' | 'active' | 'review' | 'closed' | 'archived';

export type KeyResultMetricType =
  | 'number'
  | 'percentage'
  | 'currency'
  | 'duration'
  | 'count'
  | 'milestone'
  | 'binary';

export type KeyResultDirection = 'increase' | 'decrease' | 'maintain_range' | 'exact_target';

export type KeyResultMeasurementSource =
  | 'manual'
  | 'evidence'
  | 'crm_qualified_leads'
  | 'crm_opportunities_won'
  | 'finance_posted_revenue'
  | 'projects_tasks_completed'
  | 'surveys_satisfaction_avg'
  | 'hrm_training_hours'
  | 'events_attendance_count'
  | 'challenges_completions'
  | 'habits_tracked_total';

export type KeyResultCalculationMethod = 'latest_value' | 'cumulative_sum' | 'derived_source';

export type GoalCheckInFrequency = 'weekly' | 'biweekly' | 'monthly' | 'custom';
export type GoalCheckInStatus = 'scheduled' | 'completed' | 'missed' | 'cancelled';
export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type GoalReviewType = 'self' | 'manager' | 'team' | 'end_of_cycle';
export type GoalReviewStatus = 'draft' | 'submitted' | 'finalized';

export interface GoalTargetDefinition {
  unit?: string;
  startValue?: number;
  targetValue?: number;
  currentValue?: number | null;
  manualPercent?: number | null;
  binaryCompleted?: boolean;
  allowOverachievement?: boolean;
  missingAsZero?: boolean;
}

export interface Goal {
  id: string;
  workspaceId: string;
  goalCode: string;
  title: string;
  description: string;
  goalType: GoalType;
  isOkrObjective: boolean;
  ownerType: GoalOwnerType;
  ownerId: string;
  ownerLabel: string;
  parentGoalId: string | null;
  responsibleUserId: string | null;
  responsibleUserName: string | null;
  cycleId: string | null;
  startsAt: string; // YYYY-MM-DD
  targetAt: string; // YYYY-MM-DD
  completedAt: string | null;
  completionEvidence?: string | null;
  status: GoalLifecycleStatus;
  priority: GoalPriority;
  visibilityPolicy: GoalVisibilityPolicy;
  progressMethod: GoalProgressMethod;
  checkInFrequency: GoalCheckInFrequency;
  targetDefinition: GoalTargetDefinition;
  linkedProjectId?: string | null;
  linkedHrmGoalId?: string | null;
  linkedSurveyId?: string | null;
  linkedFormId?: string | null;
  linkedWorkflowInstanceId?: string | null;
  customFields?: Record<string, string>;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface GoalContributor {
  id: string;
  workspaceId: string;
  goalId: string;
  userId: string;
  userName: string;
  role: GoalContributorRole;
  assignedAt: string;
  status: 'active' | 'removed';
}

export interface GoalAlignment {
  id: string;
  workspaceId: string;
  sourceGoalId: string;
  targetGoalId: string;
  alignmentType: GoalAlignmentType;
  contributionWeight: number; // default 1
  createdAt: string;
  archivedAt?: string | null;
}

export interface OKRCycleGoalSnapshot {
  goalId: string;
  goalCode: string;
  title: string;
  finalProgressPercent: number | null;
  finalRawPercent: number | null;
  finalHealth: GoalHealthStatus;
  keyResults: Array<{
    keyResultId: string;
    keyResultCode: string;
    title: string;
    startValue: number;
    targetValue: number;
    finalValue: number | null;
    weight: number;
    progressPercent: number | null;
  }>;
}

export interface OKRCycle {
  id: string;
  workspaceId: string;
  name: string;
  periodType: OKRCyclePeriodType;
  startsAt: string;
  endsAt: string;
  status: OKRCycleStatus;
  finalWeightedScore: number | null;
  closedAt: string | null;
  closedSnapshot: OKRCycleGoalSnapshot[] | null;
  createdAt: string;
}

export interface KeyResult {
  id: string;
  workspaceId: string;
  objectiveGoalId: string;
  keyResultCode: string;
  title: string;
  description: string;
  metricType: KeyResultMetricType;
  startValue: number;
  targetValue: number;
  rangeMin?: number | null;
  rangeMax?: number | null;
  currentValue: number | null; // null = missing metric (NOT zero unless missingAsZero policy)
  unit: string;
  direction: KeyResultDirection;
  weight: number;
  calculationMethod: KeyResultCalculationMethod;
  measurementSource: KeyResultMeasurementSource;
  sourceRefId?: string | null; // e.g. projectId, surveyId, habitId
  responsibleUserId?: string | null;
  responsibleUserName?: string | null;
  allowOverachievement?: boolean;
  missingAsZero?: boolean;
  status: 'active' | 'completed' | 'paused' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface GoalProgressEntry {
  id: string;
  workspaceId: string;
  goalId: string;
  keyResultId: string | null;
  previousValue: number | null;
  newValue: number;
  progressPercent: number | null;
  measurementMethod: 'manual' | 'evidence' | 'derived';
  sourceType: string | null;
  sourceId: string | null;
  sourceEventKey: string | null; // Prevents duplicate counting of the same source event!
  evidenceRef?: string | null;
  comment: string;
  recordedByUserId: string;
  recordedByName: string;
  recordedAt: string;
  revisionOfEntryId: string | null;
}

export interface GoalCheckIn {
  id: string;
  workspaceId: string;
  goalId: string;
  scheduledAt: string; // YYYY-MM-DD
  completedAt: string | null;
  recordedByUserId: string | null;
  recordedByName: string | null;
  progressSnapshotPercent: number | null;
  progressSummary: string;
  confidenceLevel: ConfidenceLevel;
  blockers: string;
  nextActions: string;
  linkedTaskIds: string[];
  status: GoalCheckInStatus;
}

export interface GoalMilestone {
  id: string;
  workspaceId: string;
  goalId: string;
  title: string;
  description: string;
  targetAt: string; // YYYY-MM-DD
  status: 'pending' | 'in_progress' | 'completed' | 'missed';
  weight: number;
  sortOrder: number;
  dependsOnMilestoneIds: string[];
  linkedProjectMilestoneId?: string | null;
  completedAt: string | null;
  responsibleUserId: string | null;
  responsibleUserName: string | null;
}

export interface GoalInitiative {
  id: string;
  workspaceId: string;
  goalId: string;
  title: string;
  description: string;
  ownerUserId: string;
  ownerName: string;
  status: 'planned' | 'active' | 'blocked' | 'completed' | 'cancelled';
  projectId: string | null;
  taskIds: string[];
  dependsOnInitiativeIds: string[];
  blockersNote: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
}

export interface GoalReview {
  id: string;
  workspaceId: string;
  goalId: string;
  reviewCycleId: string | null;
  reviewerUserId: string;
  reviewerName: string;
  reviewType: GoalReviewType;
  assessment: string;
  finalScore: number | null; // 0..100
  comments: string;
  status: GoalReviewStatus;
  workflowInstanceId?: string | null;
  /** Frozen snapshot captured on finalize so old review scores never mutate */
  frozenSnapshot: {
    targetAt: string;
    progressMethod: GoalProgressMethod;
    measuredProgressPercent: number | null;
    keyResultsSummary: Array<{
      code: string;
      title: string;
      startValue: number;
      targetValue: number;
      currentValue: number | null;
      weight: number;
    }>;
  } | null;
  completedAt: string | null;
  createdAt: string;
}

export interface GoalTemplate {
  id: string;
  workspaceId: string;
  name: string;
  category:
    | 'personal_development'
    | 'team_objective'
    | 'quarterly_okr'
    | 'project_delivery'
    | 'sales'
    | 'learning'
    | 'operational'
    | 'habit_supported';
  description: string;
  defaultGoalType: GoalType;
  isOkrObjective: boolean;
  defaultProgressMethod: GoalProgressMethod;
  defaultCheckInFrequency: GoalCheckInFrequency;
  suggestedKeyResults: Array<{
    title: string;
    metricType: KeyResultMetricType;
    startValue: number;
    targetValue: number;
    unit: string;
    direction: KeyResultDirection;
    weight: number;
  }>;
  suggestedMilestones: Array<{ title: string; offsetDays: number; weight: number }>;
  suggestedInitiatives: Array<{ title: string; description: string }>;
}

export interface GoalMetricDefinition {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  metricType: KeyResultMetricType;
  defaultUnit: string;
  defaultDirection: KeyResultDirection;
  sourceModule: KeyResultMeasurementSource;
  description: string;
}

export interface GoalSettings {
  workspaceId: string;
  demoClockDate: string; // YYYY-MM-DD deterministic simulation clock
  atRiskLagThresholdPercent: number; // default 15
  offTrackLagThresholdPercent: number; // default 30
  missedCheckInsForAtRisk: number; // default 1
  allowOverachievementByDefault: boolean;
  requireWorkflowForCycleReview: boolean;
  customFieldDefinitions: Array<{ key: string; label: string; required: boolean }>;
}

export interface GoalAuditEvent {
  id: string;
  workspaceId: string;
  goalId: string | null;
  entityType: 'goal' | 'key_result' | 'cycle' | 'check_in' | 'milestone' | 'initiative' | 'review' | 'alignment' | 'settings';
  action: string;
  summary: string;
  actorUserId: string;
  actorName: string;
  createdAt: string;
}

/* ==================== HABITS 2.0 DOMAIN TYPES ==================== */

export type HabitType =
  | 'positive'
  | 'avoidance'
  | 'learning'
  | 'physical_activity'
  | 'productivity'
  | 'self_care'
  | 'custom';

export type HabitLifecycleStatus =
  | 'draft'
  | 'planned'
  | 'active'
  | 'paused'
  | 'completed'
  | 'discontinued'
  | 'archived';

export type HabitMeasurementType =
  | 'binary'
  | 'count'
  | 'duration'
  | 'quantity'
  | 'threshold'
  | 'max_limit'
  | 'avoidance'
  | 'checklist'
  | 'custom_schema';

export type HabitVisibility = 'private' | 'shared_summary' | 'team_goal_linked';

export type HabitFrequency =
  | 'daily'
  | 'specific_weekdays'
  | 'every_n_days'
  | 'flexible_weekly'
  | 'monthly';

export type HabitCompletionPolicyMode =
  | 'exact_target'
  | 'min_threshold'
  | 'max_threshold'
  | 'all_checklist_steps'
  | 'partial_allowed'
  | 'flexible_weekly_quota'
  | 'explicit_self_confirmation'
  | 'verified_source';

export type HabitExceptionType = 'planned_pause' | 'temporary_pause' | 'skip' | 'excused' | 'override';
export type HabitExceptionStreakPolicy = 'preserve_streak' | 'break_streak' | 'neutral_exclude';

export type HabitOccurrenceStatus =
  | 'pending_in_progress'
  | 'completed'
  | 'partial'
  | 'missed'
  | 'skipped'
  | 'paused'
  | 'excused'
  | 'future';

export interface HabitCompletionPolicy {
  id: string;
  mode: HabitCompletionPolicyMode;
  allowAccumulation: boolean; // e.g., 20m + 10m = 30m completion
  excusedPreservesStreak: boolean;
  pausedPreservesStreak: boolean;
  graceMissedPeriods: number; // default 0
  requireExplicitAvoidanceConfirm: boolean; // always true for avoidance
}

export interface HabitScheduleVersion {
  id: string;
  habitId: string;
  versionNumber: number;
  frequency: HabitFrequency;
  interval: number; // for every_n_days (e.g. 2)
  /** 0 = Sunday, 1 = Monday, ..., 6 = Saturday (standard JS UTC day index) */
  weekdays: number[];
  targetOccurrencesPerPeriod: number; // e.g., 3 for 3x/week, 1 for daily
  monthDay?: number | null; // e.g., 1 for first day of month
  scheduledTime: string | null; // HH:MM
  periodDefinition: 'day' | 'week' | 'month';
  weekStartsOn: 6 | 1 | 0; // 6 = Saturday (Iran default), 1 = Monday, 0 = Sunday
  timezone: string;
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo: string | null; // YYYY-MM-DD (inclusive) or null if active
  createdAt: string;
}

export interface Habit {
  id: string;
  workspaceId: string;
  ownerUserId: string;
  ownerName: string;
  title: string;
  description: string;
  categoryId: string;
  groupId: string | null;
  programId: string | null;
  habitType: HabitType;
  measurementType: HabitMeasurementType;
  targetValue: number;
  targetUnit: string;
  checklistSteps?: string[]; // for checklist measurement type
  customSchemaNote?: string;
  timezone: string;
  activeScheduleVersionId: string;
  completionPolicy: HabitCompletionPolicy;
  visibility: HabitVisibility;
  sharedWithUserIds: string[];
  status: HabitLifecycleStatus;
  startDate: string; // YYYY-MM-DD
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface HabitOccurrence {
  habitId: string;
  occurrenceKey: string; // stable deterministic key: `${habitId}::${periodKey}`
  periodKey: string; // YYYY-MM-DD (daily/weekdays/every_n/monthly) or `W:${weekStartIso}` (flexible_weekly)
  scheduledDate: string; // representative start date YYYY-MM-DD
  periodEndDate: string; // inclusive end date YYYY-MM-DD
  timezone: string;
  scheduleVersionId: string;
  status: HabitOccurrenceStatus;
  targetValue: number;
  actualValue: number;
  checklistCompletedCount?: number;
  entriesCount: number;
  completedAt: string | null;
  exceptionType: HabitExceptionType | null;
}

export interface HabitTrackingEntry {
  id: string;
  workspaceId: string;
  habitId: string;
  occurrenceKey: string;
  measurementValue: number;
  measurementUnit: string;
  completionStatus: 'completed' | 'partial' | 'missed' | 'skipped' | 'avoided_confirmed' | 'relapsed';
  checklistCompletedSteps?: string[];
  note: string;
  sourceType: 'manual' | 'timer' | 'challenge' | 'calendar_session';
  sourceId: string | null;
  recordedAt: string; // YYYY-MM-DDTHH:MM
  effectiveDate: string; // YYYY-MM-DD local habit date
  createdByUserId: string;
  revisionOfEntryId: string | null;
  supersededByEntryId?: string | null;
}

export interface HabitScheduleException {
  id: string;
  workspaceId: string;
  habitId: string;
  affectedDateOrPeriod: string; // YYYY-MM-DD or W:YYYY-MM-DD
  endDate?: string | null; // for pause ranges
  exceptionType: HabitExceptionType;
  reason: string;
  effectivePolicy: HabitExceptionStreakPolicy;
  createdAt: string;
}

export interface HabitReminder {
  id: string;
  workspaceId: string;
  habitId: string;
  ownerUserId: string;
  ruleType: 'daily' | 'scheduled_day' | 'weekly_quota' | 'missed_checkin';
  reminderTime: string; // HH:MM
  enabled: boolean;
  dismissedOccurrenceKeys: string[];
  completedOccurrenceKeys: string[];
  createdAt: string;
}

export interface HabitCategory {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  colorHex: string;
  isSystemDefault: boolean;
}

export interface HabitGroup {
  id: string;
  workspaceId: string;
  ownerUserId: string;
  name: string;
  timeOfDayLabel: string; // e.g., 'روتین صبحگاهی', 'جمع‌بندی عصر'
  description: string;
  habitIds: string[];
  createdAt: string;
}

export interface HabitProgram {
  id: string;
  workspaceId: string;
  ownerUserId: string;
  name: string;
  description: string;
  durationDays: number;
  startsAt: string;
  endsAt: string;
  habitIds: string[];
  linkedChallengeId: string | null; // Optional formal link to Challenges module
  status: 'planned' | 'active' | 'completed' | 'archived';
  createdAt: string;
}

export interface HabitReflection {
  id: string;
  workspaceId: string;
  habitId: string | null;
  ownerUserId: string;
  period: string; // YYYY-MM-DD or week label
  reflectionType: 'daily' | 'weekly' | 'obstacle' | 'lesson';
  content: string;
  obstacles: string;
  lessonsLearned: string;
  linkedNoteRef?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HabitAchievementDefinition {
  id: string;
  code: string;
  title: string;
  description: string;
  ruleType: 'first_completion' | 'eligible_periods_count' | 'longest_streak' | 'total_duration_minutes' | 'program_completed';
  threshold: number;
  isOneTime: boolean;
}

export interface HabitAchievementAward {
  id: string;
  workspaceId: string;
  ownerUserId: string;
  habitId: string | null;
  definitionId: string;
  awardKey: string; // `${definitionId}::${habitId ?? ownerUserId}` prevents duplicates!
  earnedAt: string;
  qualifyingValue: number;
  status: 'active' | 'revoked_after_correction';
}

export interface HabitTemplate {
  id: string;
  name: string;
  description: string;
  habitType: HabitType;
  measurementType: HabitMeasurementType;
  targetValue: number;
  targetUnit: string;
  frequency: HabitFrequency;
  weekdays: number[];
  targetOccurrencesPerPeriod: number;
  checklistSteps?: string[];
}

export interface HabitSettings {
  workspaceId: string;
  demoClockDate: string; // YYYY-MM-DD
  demoClockTime: string; // HH:MM
  defaultTimezone: string;
  defaultWeekStartsOn: 6 | 1 | 0;
  defaultPrivacy: HabitVisibility;
  inAppRemindersEnabled: boolean;
}

export interface HabitAuditEvent {
  id: string;
  workspaceId: string;
  habitId: string | null;
  entityType: 'habit' | 'schedule' | 'tracking' | 'exception' | 'reminder' | 'reflection' | 'achievement' | 'sharing' | 'link';
  action: string;
  summary: string;
  actorUserId: string;
  actorName: string;
  createdAt: string;
}

/* ==================== GOALS ↔ HABITS INTEGRATION & MIGRATION ==================== */

export type GoalHabitRelationshipType =
  | 'supports'
  | 'contributes_measurable'
  | 'related_behavior'
  | 'development_activity';

export interface GoalHabitContributionRule {
  targetKeyResultId: string;
  aggregationMode: 'sum_duration_hours' | 'sum_quantity' | 'count_completions';
  authorizedByHabitOwner: boolean;
}

export interface GoalHabitLink {
  id: string;
  workspaceId: string;
  goalId: string;
  habitId: string;
  relationshipType: GoalHabitRelationshipType;
  contributionRule: GoalHabitContributionRule | null; // null = contextual only!
  createdByUserId: string;
  createdAt: string;
}

export interface GoalsHabitsMigrationMeta {
  schemaVersion: number;
  migratedAt: string;
  preservedHrmGoalsLinkedCount: number;
  preservedGoalsCount: number;
  preservedHabitsCount: number;
  warnings: string[];
  migrationRuns: number;
}

export interface GoalsHabitsRepositorySlice {
  // Goals 2.0
  ghGoals: Goal[];
  ghGoalContributors: GoalContributor[];
  ghGoalAlignments: GoalAlignment[];
  ghOkrCycles: OKRCycle[];
  ghKeyResults: KeyResult[];
  ghGoalProgressEntries: GoalProgressEntry[];
  ghGoalCheckIns: GoalCheckIn[];
  ghGoalMilestones: GoalMilestone[];
  ghGoalInitiatives: GoalInitiative[];
  ghGoalReviews: GoalReview[];
  ghGoalTemplates: GoalTemplate[];
  ghGoalMetricDefinitions: GoalMetricDefinition[];
  ghGoalSettingsByWorkspace: Record<string, GoalSettings>;
  ghGoalAuditEvents: GoalAuditEvent[];

  // Habits 2.0
  ghHabits: Habit[];
  ghHabitScheduleVersions: HabitScheduleVersion[];
  ghHabitTrackingEntries: HabitTrackingEntry[];
  ghHabitScheduleExceptions: HabitScheduleException[];
  ghHabitReminders: HabitReminder[];
  ghHabitCategories: HabitCategory[];
  ghHabitGroups: HabitGroup[];
  ghHabitPrograms: HabitProgram[];
  ghHabitReflections: HabitReflection[];
  ghHabitAchievementDefinitions: HabitAchievementDefinition[];
  ghHabitAchievementAwards: HabitAchievementAward[];
  ghHabitTemplates: HabitTemplate[];
  ghHabitSettingsByWorkspace: Record<string, HabitSettings>;
  ghHabitAuditEvents: HabitAuditEvent[];

  // Bridge & Migration
  ghGoalHabitLinks: GoalHabitLink[];
  ghMigrationMeta: GoalsHabitsMigrationMeta | null;
}

/* ==================== Persian UI Label Maps ==================== */

export const GOAL_TYPE_LABELS: Record<GoalType, string> = {
  personal: 'هدف شخصی',
  team: 'هدف تیمی',
  department: 'هدف دپارتمان',
  workspace: 'هدف فضای کاری',
  strategic: 'هدف استراتژیک',
  development: 'توسعه فردی و مهارتی',
  project_related: 'مرتبط با پروژه',
};

export const GOAL_STATUS_LABELS: Record<GoalLifecycleStatus, string> = {
  draft: 'پیش‌نویس',
  planned: 'برنامه‌ریزی‌شده',
  active: 'فعال',
  paused: 'متوقف موقت',
  completed: 'تکمیل‌شده',
  not_achieved: 'محقق‌نشده',
  cancelled: 'لغوشده',
  archived: 'بایگانی‌شده',
};

export const GOAL_HEALTH_LABELS: Record<GoalHealthStatus, string> = {
  on_track: 'در مسیر درست',
  at_risk: 'در معرض ریسک',
  off_track: 'خارج از مسیر',
  completed: 'محقق‌شده',
  unknown: 'نامشخص (کمبود داده)',
};

export const GOAL_PRIORITY_LABELS: Record<GoalPriority, string> = {
  low: 'کم',
  medium: 'متوسط',
  high: 'بالا',
  critical: 'بحرانی',
};

export const GOAL_PROGRESS_METHOD_LABELS: Record<GoalProgressMethod, string> = {
  manual_percent: 'درصد دستی',
  numeric_target: 'هدف عددی',
  weighted_key_results: 'نتایج کلیدی وزنی (OKR)',
  weighted_milestones: 'نقاط عطف وزنی',
  child_alignment: 'تجمیع زیرهدف‌ها',
  binary_completion: 'تکمیل دودویی (انجام/عدم انجام)',
};

export const KR_METRIC_TYPE_LABELS: Record<KeyResultMetricType, string> = {
  number: 'عددی',
  percentage: 'درصد (%)',
  currency: 'مالی (تومان)',
  duration: 'مدت زمان',
  count: 'شمارشی (تعداد)',
  milestone: 'مبتنی بر نقطه عطف',
  binary: 'دودویی (۰ یا ۱۰۰)',
};

export const KR_DIRECTION_LABELS: Record<KeyResultDirection, string> = {
  increase: 'افزایشی (بیشتر بهتر)',
  decrease: 'کاهشی (کمتر بهتر)',
  maintain_range: 'حفظ در بازه مجاز',
  exact_target: 'دستیابی به مقدار دقیق',
};

export const KR_SOURCE_LABELS: Record<KeyResultMeasurementSource, string> = {
  manual: 'ثبت دستی توسط مسئول',
  evidence: 'مبتنی بر مستند و مدرک',
  crm_qualified_leads: 'CRM · سرنخ‌های واجد شرایط',
  crm_opportunities_won: 'CRM · فرصت‌های برنده‌شده',
  finance_posted_revenue: 'Finance · درآمد ثبت‌شده دفترکل',
  projects_tasks_completed: 'Tasks · وظایف تکمیل‌شده پروژه',
  surveys_satisfaction_avg: 'Surveys · میانگین رضایت ناشناس',
  hrm_training_hours: 'HRM · ساعات آموزش ثبت‌شده',
  events_attendance_count: 'Events · حضور ثبت‌شده رویداد',
  challenges_completions: 'Challenges · تکمیل مراحل چالش',
  habits_tracked_total: 'Habits · تجمیع عادت متصل‌شده',
};

export const OKR_CYCLE_STATUS_LABELS: Record<OKRCycleStatus, string> = {
  draft: 'پیش‌نویس',
  planning: 'برنامه‌ریزی',
  active: 'دوره فعال',
  review: 'در حال بازبینی',
  closed: 'بسته‌شده (اسنپ‌شات قفل)',
  archived: 'بایگانی‌شده',
};

export const HABIT_TYPE_LABELS: Record<HabitType, string> = {
  positive: 'رفتار سازنده',
  avoidance: 'پرهیز از رفتار ناخواسته',
  learning: 'یادگیری و مطالعه',
  physical_activity: 'تحرک و فعالیت بدنی',
  productivity: 'بهره‌وری و تمرکز',
  self_care: 'مراقبت فردی روزانه',
  custom: 'سفارشی',
};

export const HABIT_MEASUREMENT_LABELS: Record<HabitMeasurementType, string> = {
  binary: 'انجام / عدم انجام',
  count: 'تعداد (شمارش)',
  duration: 'مدت زمان (دقیقه)',
  quantity: 'مقدار عددی',
  threshold: 'آستانه حداقل',
  max_limit: 'سقف حداکثر مجاز',
  avoidance: 'تأیید صریح پرهیز',
  checklist: 'چک‌لیست مراحل',
  custom_schema: 'قاعده سفارشی معتبر',
};

export const HABIT_FREQUENCY_LABELS: Record<HabitFrequency, string> = {
  daily: 'هر روز',
  specific_weekdays: 'روزهای مشخص هفته',
  every_n_days: 'هر N روز یک‌بار',
  flexible_weekly: 'سهمیه منعطف هفتگی',
  monthly: 'ماهانه',
};

export const HABIT_STATUS_LABELS: Record<HabitLifecycleStatus, string> = {
  draft: 'پیش‌نویس',
  planned: 'برنامه‌ریزی‌شده',
  active: 'فعال',
  paused: 'توقف موقت',
  completed: 'تکمیل‌شده',
  discontinued: 'متوقف‌شده',
  archived: 'بایگانی‌شده',
};

export const HABIT_VISIBILITY_LABELS: Record<HabitVisibility, string> = {
  private: 'خصوصی (فقط مالک)',
  shared_summary: 'اشتراک‌گذاری خلاصه با افراد مجاز',
  team_goal_linked: 'متصل به هدف تیمی (فقط خلاصه مجاز)',
};
