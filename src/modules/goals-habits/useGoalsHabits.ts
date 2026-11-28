/* ==================== TADBIR Comprehensive — Goals & Habits 2.0 React Hook ==================== */
/* Centralized state mutations persisting directly to shared schema-v12 localStorage repository */

import { useCallback, useMemo, useState } from 'react';
import { useTadbir } from '../../core/context/TadbirContext';
import { useEngagement } from '../engagement/EngagementContext';
import {
  addIsoDays,
  buildOKRCycleFinalSnapshot,
  canUserAccessHabitSummary,
  canUserViewHabitDetail,
  computeDerivedKeyResultFromSource,
  computeGoalProgress,
  computeGoalsReportSummary,
  computeHabitAnalytics,
  computeKeyResultProgress,
  evaluateDueHabitReminders,
  evaluateGoalHealth,
  evaluateHabitAchievements,
  expandHabitOccurrences,
  getActiveHabitEntries,
  getWeekStartYmd,
  isDuplicateProgressSourceEvent,
  wouldCreateGoalCycle,
  wouldCreateMilestoneCycle,
} from './engine';
import {
  createGoalsHabitsBackupJson,
  migrateRepoToGoalsHabitsV12,
  parseAndValidateGoalsHabitsImport,
} from './migration';
import { createDefaultGoalSettings, createDefaultHabitSettings } from './seedData';
import type {
  ConfidenceLevel,
  Goal,
  GoalAlignmentType,
  GoalCheckInFrequency,
  GoalContributorRole,
  GoalHabitLink,
  GoalHabitRelationshipType,
  GoalLifecycleStatus,
  GoalPriority,
  GoalProgressMethod,
  GoalReviewType,
  GoalType,
  GoalVisibilityPolicy,
  Habit,
  HabitExceptionStreakPolicy,
  HabitExceptionType,
  HabitFrequency,
  HabitLifecycleStatus,
  HabitMeasurementType,
  HabitOccurrence,
  HabitType,
  HabitVisibility,
  KeyResultDirection,
  KeyResultMeasurementSource,
  KeyResultMetricType,
  OKRCyclePeriodType,
  OKRCycleStatus,
} from './types';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface DemoViewerOption {
  userId: string;
  name: string;
  roleLabel: string;
}

export const DEMO_VIEWERS: DemoViewerOption[] = [
  { userId: 'usr-1001', name: 'سارا رضایی', roleLabel: 'مالک فضا / کاربر اصلی' },
  { userId: 'usr-1002', name: 'امیرحسین کاظمی', roleLabel: 'عضو مجاز فضا / همکار' },
  { userId: 'usr-1003', name: 'نیلوفر شریفی', roleLabel: 'مدیر منابع انسانی (HRM)' },
];

export function useGoalsHabits() {
  const { user, activeWorkspaceId, pushToast } = useTadbir();
  const { repo, updateRepo, demoRole } = useEngagement();

  // Allows testing privacy rules (Scenario J) cleanly in the browser prototype without breaking auth
  const [simulatedViewerId, setSimulatedViewerId] = useState<string | null>(null);

  const currentUserId = simulatedViewerId ?? user.id ?? 'usr-1001';
  const currentUserName =
    DEMO_VIEWERS.find((v) => v.userId === currentUserId)?.name ?? user.fullName ?? 'سارا رضایی';

  const wsId = activeWorkspaceId || 'ws-personal-main';

  const goalSettings = useMemo(
    () => repo.ghGoalSettingsByWorkspace?.[wsId] ?? createDefaultGoalSettings(wsId),
    [repo.ghGoalSettingsByWorkspace, wsId]
  );

  const habitSettings = useMemo(
    () => repo.ghHabitSettingsByWorkspace?.[wsId] ?? createDefaultHabitSettings(wsId),
    [repo.ghHabitSettingsByWorkspace, wsId]
  );

  const goalDemoDate = goalSettings.demoClockDate || '2026-11-28';
  const habitDemoDate = habitSettings.demoClockDate || '2026-11-28';
  const habitDemoTime = habitSettings.demoClockTime || '19:30';

  // Workspace-scoped Goals collections
  const wsGoals = useMemo(
    () => (repo.ghGoals ?? []).filter((g) => g.workspaceId === wsId),
    [repo.ghGoals, wsId]
  );

  // Privacy-filtered Goals: private goals are only visible to their owner/responsible/contributors
  const visibleGoals = useMemo(() => {
    const contributors = repo.ghGoalContributors ?? [];
    return wsGoals.filter((g) => {
      if (g.visibilityPolicy !== 'private') return true;
      if (g.ownerId === currentUserId || g.createdByUserId === currentUserId || g.responsibleUserId === currentUserId) {
        return true;
      }
      return contributors.some((c) => c.goalId === g.id && c.userId === currentUserId && c.status === 'active');
    });
  }, [wsGoals, repo.ghGoalContributors, currentUserId]);

  const wsCycles = useMemo(
    () => (repo.ghOkrCycles ?? []).filter((c) => c.workspaceId === wsId),
    [repo.ghOkrCycles, wsId]
  );
  const wsKeyResults = useMemo(
    () => (repo.ghKeyResults ?? []).filter((k) => k.workspaceId === wsId),
    [repo.ghKeyResults, wsId]
  );
  const wsProgressEntries = useMemo(
    () => (repo.ghGoalProgressEntries ?? []).filter((p) => p.workspaceId === wsId),
    [repo.ghGoalProgressEntries, wsId]
  );
  const wsCheckIns = useMemo(
    () => (repo.ghGoalCheckIns ?? []).filter((c) => c.workspaceId === wsId),
    [repo.ghGoalCheckIns, wsId]
  );
  const wsMilestones = useMemo(
    () => (repo.ghGoalMilestones ?? []).filter((m) => m.workspaceId === wsId),
    [repo.ghGoalMilestones, wsId]
  );
  const wsInitiatives = useMemo(
    () => (repo.ghGoalInitiatives ?? []).filter((i) => i.workspaceId === wsId),
    [repo.ghGoalInitiatives, wsId]
  );
  const wsReviews = useMemo(
    () => (repo.ghGoalReviews ?? []).filter((r) => r.workspaceId === wsId),
    [repo.ghGoalReviews, wsId]
  );
  const wsContributors = useMemo(
    () => (repo.ghGoalContributors ?? []).filter((c) => c.workspaceId === wsId && c.status === 'active'),
    [repo.ghGoalContributors, wsId]
  );
  const wsAlignments = useMemo(
    () => (repo.ghGoalAlignments ?? []).filter((a) => a.workspaceId === wsId && !a.archivedAt),
    [repo.ghGoalAlignments, wsId]
  );
  const wsGoalTemplates = useMemo(
    () =>
      (repo.ghGoalTemplates ?? []).filter(
        (t) => t.workspaceId === wsId || t.workspaceId === 'ws-personal-main'
      ),
    [repo.ghGoalTemplates, wsId]
  );
  const wsGoalMetricDefs = useMemo(
    () => (repo.ghGoalMetricDefinitions ?? []).filter((m) => m.workspaceId === wsId),
    [repo.ghGoalMetricDefinitions, wsId]
  );
  const wsGoalAudit = useMemo(
    () =>
      [...(repo.ghGoalAuditEvents ?? [])]
        .filter((e) => e.workspaceId === wsId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [repo.ghGoalAuditEvents, wsId]
  );

  // Workspace-scoped Habits with STRICT Privacy Enforcement
  const allWsHabits = useMemo(
    () => (repo.ghHabits ?? []).filter((h) => h.workspaceId === wsId),
    [repo.ghHabits, wsId]
  );

  // Habits owned by current viewer (full detail access)
  const myHabits = useMemo(
    () => allWsHabits.filter((h) => canUserViewHabitDetail(h, currentUserId)),
    [allWsHabits, currentUserId]
  );

  // Explicitly shared summaries visible to current viewer (excluding owned & strictly excluding private!)
  const sharedHabitsSummaries = useMemo(
    () =>
      allWsHabits.filter(
        (h) => !canUserViewHabitDetail(h, currentUserId) && canUserAccessHabitSummary(h, currentUserId, demoRole)
      ),
    [allWsHabits, currentUserId, demoRole]
  );

  // Hidden private habits count (NEVER exposes titles/entries — used only for privacy audit badge)
  const hiddenPrivateHabitsCount = useMemo(
    () =>
      allWsHabits.filter(
        (h) => !canUserViewHabitDetail(h, currentUserId) && !canUserAccessHabitSummary(h, currentUserId, demoRole)
      ).length,
    [allWsHabits, currentUserId, demoRole]
  );

  const wsHabitCategories = useMemo(
    () => (repo.ghHabitCategories ?? []).filter((c) => c.workspaceId === wsId),
    [repo.ghHabitCategories, wsId]
  );
  const wsHabitScheduleVersions = useMemo(
    () => repo.ghHabitScheduleVersions ?? [],
    [repo.ghHabitScheduleVersions]
  );
  const wsHabitEntries = useMemo(
    () => (repo.ghHabitTrackingEntries ?? []).filter((e) => e.workspaceId === wsId),
    [repo.ghHabitTrackingEntries, wsId]
  );
  const wsHabitExceptions = useMemo(
    () => (repo.ghHabitScheduleExceptions ?? []).filter((e) => e.workspaceId === wsId),
    [repo.ghHabitScheduleExceptions, wsId]
  );
  const wsHabitReminders = useMemo(
    () =>
      (repo.ghHabitReminders ?? []).filter(
        (r) => r.workspaceId === wsId && r.ownerUserId === currentUserId
      ),
    [repo.ghHabitReminders, wsId, currentUserId]
  );
  const wsHabitGroups = useMemo(
    () =>
      (repo.ghHabitGroups ?? []).filter(
        (g) => g.workspaceId === wsId && g.ownerUserId === currentUserId
      ),
    [repo.ghHabitGroups, wsId, currentUserId]
  );
  const wsHabitPrograms = useMemo(
    () =>
      (repo.ghHabitPrograms ?? []).filter(
        (p) => p.workspaceId === wsId && p.ownerUserId === currentUserId
      ),
    [repo.ghHabitPrograms, wsId, currentUserId]
  );
  const wsHabitReflections = useMemo(
    () =>
      (repo.ghHabitReflections ?? []).filter(
        (r) => r.workspaceId === wsId && r.ownerUserId === currentUserId
      ),
    [repo.ghHabitReflections, wsId, currentUserId]
  );
  const wsHabitAchievementDefs = useMemo(
    () => repo.ghHabitAchievementDefinitions ?? [],
    [repo.ghHabitAchievementDefinitions]
  );
  const wsHabitAwards = useMemo(
    () =>
      (repo.ghHabitAchievementAwards ?? []).filter(
        (a) => a.workspaceId === wsId && a.ownerUserId === currentUserId
      ),
    [repo.ghHabitAchievementAwards, wsId, currentUserId]
  );
  const wsHabitTemplates = useMemo(
    () => repo.ghHabitTemplates ?? [],
    [repo.ghHabitTemplates]
  );
  const wsHabitAudit = useMemo(
    () =>
      [...(repo.ghHabitAuditEvents ?? [])]
        .filter((e) => e.workspaceId === wsId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [repo.ghHabitAuditEvents, wsId]
  );
  const wsGoalHabitLinks = useMemo(
    () => (repo.ghGoalHabitLinks ?? []).filter((l) => l.workspaceId === wsId),
    [repo.ghGoalHabitLinks, wsId]
  );

  // Bounded 45-day occurrence expansion window around habitDemoDate for all accessible habits
  const occurrencesByHabit = useMemo(() => {
    const map: Record<string, HabitOccurrence[]> = {};
    const rangeStart = addIsoDays(habitDemoDate, -30);
    const rangeEnd = addIsoDays(habitDemoDate, 14);
    for (const h of [...myHabits, ...sharedHabitsSummaries]) {
      map[h.id] = expandHabitOccurrences({
        habit: h,
        scheduleVersions: wsHabitScheduleVersions,
        exceptions: wsHabitExceptions,
        trackingEntries: wsHabitEntries,
        rangeStart,
        rangeEnd,
        nowDate: habitDemoDate,
      });
    }
    return map;
  }, [myHabits, sharedHabitsSummaries, wsHabitScheduleVersions, wsHabitExceptions, wsHabitEntries, habitDemoDate]);

  const dueHabitReminders = useMemo(
    () =>
      evaluateDueHabitReminders({
        habits: myHabits,
        reminders: wsHabitReminders,
        occurrencesByHabit,
        nowDate: habitDemoDate,
        nowTime: habitDemoTime,
      }),
    [myHabits, wsHabitReminders, occurrencesByHabit, habitDemoDate, habitDemoTime]
  );

  const goalsReport = useMemo(
    () =>
      computeGoalsReportSummary({
        goals: visibleGoals,
        cycles: wsCycles,
        keyResults: wsKeyResults,
        milestones: wsMilestones,
        checkIns: wsCheckIns,
        alignments: wsAlignments,
        reviews: wsReviews,
        nowDate: goalDemoDate,
        settings: goalSettings,
      }),
    [visibleGoals, wsCycles, wsKeyResults, wsMilestones, wsCheckIns, wsAlignments, wsReviews, goalDemoDate, goalSettings]
  );

  // Helper: Goal Progress & Health map
  const goalMetricsMap = useMemo(() => {
    const map: Record<
      string,
      {
        progressPercent: number | null;
        rawPercent: number | null;
        isUnknown: boolean;
        health: ReturnType<typeof evaluateGoalHealth>;
      }
    > = {};
    for (const g of visibleGoals) {
      const prog = computeGoalProgress({
        goal: g,
        keyResults: wsKeyResults,
        milestones: wsMilestones,
        allGoals: wsGoals,
        alignments: wsAlignments,
      });
      const health = evaluateGoalHealth({
        goal: g,
        progress: prog,
        checkIns: wsCheckIns,
        milestones: wsMilestones,
        allGoals: wsGoals,
        alignments: wsAlignments,
        nowDate: goalDemoDate,
        settings: goalSettings,
      });
      map[g.id] = {
        progressPercent: prog.progressPercent,
        rawPercent: prog.rawPercent,
        isUnknown: prog.isUnknown,
        health,
      };
    }
    return map;
  }, [visibleGoals, wsKeyResults, wsMilestones, wsGoals, wsAlignments, wsCheckIns, goalDemoDate, goalSettings]);

  /* ==================== GOALS MUTATIONS ==================== */

  const setGoalDemoClock = useCallback(
    (nextDate: string) => {
      if (!nextDate) return;
      updateRepo((prev) => ({
        ...prev,
        ghGoalSettingsByWorkspace: {
          ...prev.ghGoalSettingsByWorkspace,
          [wsId]: {
            ...(prev.ghGoalSettingsByWorkspace?.[wsId] ?? createDefaultGoalSettings(wsId)),
            demoClockDate: nextDate,
          },
        },
      }));
    },
    [updateRepo, wsId]
  );

  const createGoal = useCallback(
    (input: {
      goalCode?: string;
      title: string;
      description: string;
      goalType: GoalType;
      isOkrObjective: boolean;
      parentGoalId?: string | null;
      cycleId?: string | null;
      startsAt: string;
      targetAt: string;
      priority: GoalPriority;
      visibilityPolicy: GoalVisibilityPolicy;
      progressMethod: GoalProgressMethod;
      checkInFrequency: GoalCheckInFrequency;
      status?: GoalLifecycleStatus;
      linkedProjectId?: string | null;
      manualPercent?: number | null;
      numericTarget?: number;
      numericStart?: number;
      numericUnit?: string;
    }) => {
      const title = input.title.trim();
      if (!title) {
        pushToast({ tone: 'danger', title: 'عنوان هدف الزامی است' });
        return { ok: false, id: '' };
      }
      const code = (input.goalCode?.trim() || `GOAL-${(wsGoals.length + 1).toString().padStart(2, '0')}`).toUpperCase();
      if (wsGoals.some((g) => g.goalCode.toUpperCase() === code)) {
        pushToast({ tone: 'danger', title: 'کد هدف تکراری است', description: `کد ${code} در این فضای کاری قبلاً ثبت شده است.` });
        return { ok: false, id: '' };
      }
      if (input.startsAt > input.targetAt) {
        pushToast({ tone: 'danger', title: 'بازه زمانی نامعتبر', description: 'تاریخ شروع نمی‌تواند پس از تاریخ هدف باشد.' });
        return { ok: false, id: '' };
      }

      const id = makeId('goal');
      const newGoal: Goal = {
        id,
        workspaceId: wsId,
        goalCode: code,
        title,
        description: input.description.trim(),
        goalType: input.goalType,
        isOkrObjective: input.isOkrObjective,
        ownerType: input.goalType === 'workspace' || input.goalType === 'strategic' ? 'workspace' : input.goalType === 'team' ? 'team' : 'user',
        ownerId: input.goalType === 'workspace' ? wsId : currentUserId,
        ownerLabel: input.goalType === 'workspace' ? 'فضای کاری فعال' : currentUserName,
        parentGoalId: input.parentGoalId ?? null,
        responsibleUserId: currentUserId,
        responsibleUserName: currentUserName,
        cycleId: input.cycleId ?? null,
        startsAt: input.startsAt,
        targetAt: input.targetAt,
        completedAt: null,
        status: input.status ?? 'active',
        priority: input.priority,
        visibilityPolicy: input.visibilityPolicy,
        progressMethod: input.progressMethod,
        checkInFrequency: input.checkInFrequency,
        targetDefinition: {
          manualPercent: input.progressMethod === 'manual_percent' ? (input.manualPercent ?? 0) : null,
          startValue: input.numericStart ?? 0,
          targetValue: input.numericTarget ?? 100,
          currentValue: input.progressMethod === 'numeric_target' ? (input.numericStart ?? 0) : null,
          unit: input.numericUnit ?? '',
          allowOverachievement: goalSettings.allowOverachievementByDefault,
        },
        linkedProjectId: input.linkedProjectId ?? null,
        createdByUserId: currentUserId,
        createdAt: goalDemoDate,
        updatedAt: goalDemoDate,
        archivedAt: null,
      };

      updateRepo((prev) => ({
        ...prev,
        ghGoals: [newGoal, ...(prev.ghGoals ?? [])],
        ghGoalContributors: [
          ...(prev.ghGoalContributors ?? []),
          {
            id: makeId('gcon'),
            workspaceId: wsId,
            goalId: id,
            userId: currentUserId,
            userName: currentUserName,
            role: 'owner',
            assignedAt: goalDemoDate,
            status: 'active',
          },
        ],
        ghGoalAlignments: input.parentGoalId
          ? [
              ...(prev.ghGoalAlignments ?? []),
              {
                id: makeId('galn'),
                workspaceId: wsId,
                sourceGoalId: id,
                targetGoalId: input.parentGoalId,
                alignmentType: 'parent_child',
                contributionWeight: 1,
                createdAt: goalDemoDate,
              },
            ]
          : prev.ghGoalAlignments ?? [],
        ghGoalAuditEvents: [
          {
            id: makeId('gaud'),
            workspaceId: wsId,
            goalId: id,
            entityType: 'goal',
            action: 'created',
            summary: `ایجاد هدف «${title}» (${code})`,
            actorUserId: currentUserId,
            actorName: currentUserName,
            createdAt: goalDemoDate,
          },
          ...(prev.ghGoalAuditEvents ?? []),
        ],
      }));

      pushToast({ tone: 'success', title: 'هدف جدید ثبت شد', description: `${code} · ${title}` });
      return { ok: true, id };
    },
    [wsGoals, wsId, currentUserId, currentUserName, goalDemoDate, goalSettings, updateRepo, pushToast]
  );

  const transitionGoalStatus = useCallback(
    (goalId: string, nextStatus: GoalLifecycleStatus, evidenceNote?: string) => {
      updateRepo((prev) => {
        const goal = (prev.ghGoals ?? []).find((g) => g.id === goalId);
        if (!goal) return prev;
        return {
          ...prev,
          ghGoals: prev.ghGoals.map((g) =>
            g.id === goalId
              ? {
                  ...g,
                  status: nextStatus,
                  completedAt:
                    nextStatus === 'completed'
                      ? goalDemoDate
                      : nextStatus === 'active'
                        ? null
                        : g.completedAt,
                  completionEvidence:
                    nextStatus === 'completed'
                      ? evidenceNote?.trim() || g.completionEvidence || `تکمیل ثبت‌شده در ${goalDemoDate}`
                      : g.completionEvidence,
                  archivedAt: nextStatus === 'archived' ? goalDemoDate : nextStatus === 'active' ? null : g.archivedAt,
                  updatedAt: goalDemoDate,
                }
              : g
          ),
          ghGoalAuditEvents: [
            {
              id: makeId('gaud'),
              workspaceId: wsId,
              goalId,
              entityType: 'goal',
              action: `status_${nextStatus}`,
              summary: `تغییر وضعیت هدف «${goal.title}» از ${goal.status} به ${nextStatus}${evidenceNote ? ` (${evidenceNote})` : ''}`,
              actorUserId: currentUserId,
              actorName: currentUserName,
              createdAt: goalDemoDate,
            },
            ...(prev.ghGoalAuditEvents ?? []),
          ],
        };
      });
      pushToast({ tone: 'success', title: 'وضعیت هدف به‌روزرسانی شد' });
    },
    [updateRepo, goalDemoDate, wsId, currentUserId, currentUserName, pushToast]
  );

  const updateGoalFields = useCallback(
    (goalId: string, patch: Partial<Goal>) => {
      // Enforce cycle check if parentGoalId changes!
      if (patch.parentGoalId) {
        const cyclic = wouldCreateGoalCycle({
          goals: wsGoals,
          alignments: wsAlignments,
          sourceGoalId: goalId,
          targetGoalId: patch.parentGoalId,
          edgeKind: 'parent',
        });
        if (cyclic) {
          pushToast({
            tone: 'danger',
            title: 'چرخه سلسله‌مراتبی مسدود شد',
            description: 'انتخاب این هدف والد باعث ایجاد حلقه در درخت هم‌راستایی می‌شود.',
          });
          return { ok: false };
        }
      }

      updateRepo((prev) => ({
        ...prev,
        ghGoals: (prev.ghGoals ?? []).map((g) =>
          g.id === goalId ? { ...g, ...patch, updatedAt: goalDemoDate } : g
        ),
        ghGoalAuditEvents: [
          {
            id: makeId('gaud'),
            workspaceId: wsId,
            goalId,
            entityType: 'goal',
            action: 'updated',
            summary: 'ویرایش مشخصات یا روش محاسبه هدف',
            actorUserId: currentUserId,
            actorName: currentUserName,
            createdAt: goalDemoDate,
          },
          ...(prev.ghGoalAuditEvents ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'تغییرات هدف ذخیره شد' });
      return { ok: true };
    },
    [wsGoals, wsAlignments, updateRepo, goalDemoDate, wsId, currentUserId, currentUserName, pushToast]
  );

  const duplicateGoal = useCallback(
    (goalId: string) => {
      const source = wsGoals.find((g) => g.id === goalId);
      if (!source) return;
      const newId = makeId('goal');
      const newCode = `${source.goalCode}-COPY-${Math.floor(10 + Math.random() * 89)}`;
      const cloned: Goal = {
        ...source,
        id: newId,
        goalCode: newCode,
        title: `${source.title} (کپی)`,
        status: 'draft',
        completedAt: null,
        completionEvidence: null,
        archivedAt: null,
        createdAt: goalDemoDate,
        updatedAt: goalDemoDate,
      };
      const sourceKrs = wsKeyResults.filter((k) => k.objectiveGoalId === goalId);
      const clonedKrs = sourceKrs.map((kr, idx) => ({
        ...kr,
        id: makeId('kr'),
        objectiveGoalId: newId,
        keyResultCode: `${newCode}.KR${idx + 1}`,
        currentValue: null, // Never copy historical progress!
        status: 'active' as const,
        createdAt: goalDemoDate,
        updatedAt: goalDemoDate,
      }));
      updateRepo((prev) => ({
        ...prev,
        ghGoals: [cloned, ...(prev.ghGoals ?? [])],
        ghKeyResults: [...(prev.ghKeyResults ?? []), ...clonedKrs],
      }));
      pushToast({ tone: 'success', title: 'هدف با شناسه‌های جدید کپی شد', description: 'سوابق پیشرفت قبلی کپی نشده است.' });
    },
    [wsGoals, wsKeyResults, goalDemoDate, updateRepo, pushToast]
  );

  const instantiateGoalFromTemplate = useCallback(
    (templateId: string, cycleId: string | null, startsAt: string, targetAt: string) => {
      const tpl = wsGoalTemplates.find((t) => t.id === templateId);
      if (!tpl) return;
      const newGoalId = makeId('goal');
      const code = `TPL-${(wsGoals.length + 1).toString().padStart(2, '0')}`;
      const newGoal: Goal = {
        id: newGoalId,
        workspaceId: wsId,
        goalCode: code,
        title: tpl.name,
        description: tpl.description,
        goalType: tpl.defaultGoalType,
        isOkrObjective: tpl.isOkrObjective,
        ownerType: 'user',
        ownerId: currentUserId,
        ownerLabel: currentUserName,
        parentGoalId: null,
        responsibleUserId: currentUserId,
        responsibleUserName: currentUserName,
        cycleId,
        startsAt,
        targetAt,
        completedAt: null,
        status: 'draft',
        priority: 'medium',
        visibilityPolicy: 'workspace',
        progressMethod: tpl.defaultProgressMethod,
        checkInFrequency: tpl.defaultCheckInFrequency,
        targetDefinition: {},
        createdByUserId: currentUserId,
        createdAt: goalDemoDate,
        updatedAt: goalDemoDate,
        archivedAt: null,
      };
      const newKrs = tpl.suggestedKeyResults.map((sk, idx) => ({
        id: makeId('kr'),
        workspaceId: wsId,
        objectiveGoalId: newGoalId,
        keyResultCode: `${code}.KR${idx + 1}`,
        title: sk.title,
        description: '',
        metricType: sk.metricType,
        startValue: sk.startValue,
        targetValue: sk.targetValue,
        currentValue: null,
        unit: sk.unit,
        direction: sk.direction,
        weight: sk.weight,
        calculationMethod: 'latest_value' as const,
        measurementSource: 'manual' as const,
        responsibleUserId: currentUserId,
        responsibleUserName: currentUserName,
        status: 'active' as const,
        createdAt: goalDemoDate,
        updatedAt: goalDemoDate,
      }));
      const newMs = tpl.suggestedMilestones.map((sm, idx) => ({
        id: makeId('gms'),
        workspaceId: wsId,
        goalId: newGoalId,
        title: sm.title,
        description: '',
        targetAt: addIsoDays(startsAt, sm.offsetDays),
        status: 'pending' as const,
        weight: sm.weight,
        sortOrder: idx + 1,
        dependsOnMilestoneIds: [],
        completedAt: null,
        responsibleUserId: currentUserId,
        responsibleUserName: currentUserName,
      }));
      const newInits = tpl.suggestedInitiatives.map((si) => ({
        id: makeId('gini'),
        workspaceId: wsId,
        goalId: newGoalId,
        title: si.title,
        description: si.description,
        ownerUserId: currentUserId,
        ownerName: currentUserName,
        status: 'planned' as const,
        projectId: null,
        taskIds: [],
        dependsOnInitiativeIds: [],
        blockersNote: '',
        startsAt,
        endsAt: targetAt,
        createdAt: goalDemoDate,
      }));

      updateRepo((prev) => ({
        ...prev,
        ghGoals: [newGoal, ...(prev.ghGoals ?? [])],
        ghKeyResults: [...(prev.ghKeyResults ?? []), ...newKrs],
        ghGoalMilestones: [...(prev.ghGoalMilestones ?? []), ...newMs],
        ghGoalInitiatives: [...(prev.ghGoalInitiatives ?? []), ...newInits],
      }));
      pushToast({ tone: 'success', title: 'هدف از الگو ساخته شد', description: `${newKrs.length} نتیجه کلیدی و ${newMs.length} نقطه عطف با شناسه‌های تازه ایجاد شد.` });
    },
    [wsGoalTemplates, wsGoals.length, wsId, currentUserId, currentUserName, goalDemoDate, updateRepo, pushToast]
  );

  const addGoalAlignment = useCallback(
    (sourceGoalId: string, targetGoalId: string, alignmentType: GoalAlignmentType, contributionWeight = 1) => {
      if (sourceGoalId === targetGoalId) {
        pushToast({ tone: 'danger', title: 'پیوند نامعتبر', description: 'یک هدف نمی‌تواند به خودش متصل شود.' });
        return { ok: false };
      }
      if (alignmentType === 'parent_child' || alignmentType === 'depends_on') {
        const cyclic = wouldCreateGoalCycle({
          goals: wsGoals,
          alignments: wsAlignments,
          sourceGoalId,
          targetGoalId,
          edgeKind: alignmentType === 'parent_child' ? 'parent' : 'depends_on',
        });
        if (cyclic) {
          pushToast({
            tone: 'danger',
            title: 'ایجاد چرخه (Cycle) رد شد',
            description: 'این پیوند باعث ایجاد حلقه در سلسله‌مراتب یا وابستگی اهداف می‌شود.',
          });
          return { ok: false };
        }
      }
      const duplicate = wsAlignments.some(
        (a) => a.sourceGoalId === sourceGoalId && a.targetGoalId === targetGoalId && a.alignmentType === alignmentType
      );
      if (duplicate) {
        pushToast({ tone: 'warning', title: 'این پیوند هم‌راستایی قبلاً ثبت شده است' });
        return { ok: false };
      }

      updateRepo((prev) => ({
        ...prev,
        ghGoalAlignments: [
          ...(prev.ghGoalAlignments ?? []),
          {
            id: makeId('galn'),
            workspaceId: wsId,
            sourceGoalId,
            targetGoalId,
            alignmentType,
            contributionWeight,
            createdAt: goalDemoDate,
          },
        ],
        ghGoals:
          alignmentType === 'parent_child'
            ? (prev.ghGoals ?? []).map((g) => (g.id === sourceGoalId ? { ...g, parentGoalId: targetGoalId } : g))
            : prev.ghGoals,
      }));
      pushToast({ tone: 'success', title: 'پیوند هم‌راستایی ثبت شد' });
      return { ok: true };
    },
    [wsGoals, wsAlignments, wsId, goalDemoDate, updateRepo, pushToast]
  );

  const addGoalContributor = useCallback(
    (goalId: string, userId: string, userName: string, role: GoalContributorRole) => {
      const exists = wsContributors.some((c) => c.goalId === goalId && c.userId === userId && c.role === role);
      if (exists) {
        pushToast({ tone: 'warning', title: 'این عضو قبلاً با همین نقش اضافه شده است' });
        return;
      }
      updateRepo((prev) => ({
        ...prev,
        ghGoalContributors: [
          ...(prev.ghGoalContributors ?? []),
          {
            id: makeId('gcon'),
            workspaceId: wsId,
            goalId,
            userId,
            userName,
            role,
            assignedAt: goalDemoDate,
            status: 'active',
          },
        ],
      }));
      pushToast({ tone: 'success', title: 'مشارکت‌کننده هدف اضافه شد' });
    },
    [wsContributors, wsId, goalDemoDate, updateRepo, pushToast]
  );

  /* ==================== OKR CYCLES & KEY RESULTS ==================== */

  const createOkrCycle = useCallback(
    (input: { name: string; periodType: OKRCyclePeriodType; startsAt: string; endsAt: string; status?: OKRCycleStatus }) => {
      if (!input.name.trim() || input.startsAt > input.endsAt) {
        pushToast({ tone: 'danger', title: 'اطلاعات چرخه OKR نامعتبر است' });
        return { ok: false };
      }
      const id = makeId('okr');
      updateRepo((prev) => ({
        ...prev,
        ghOkrCycles: [
          {
            id,
            workspaceId: wsId,
            name: input.name.trim(),
            periodType: input.periodType,
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            status: input.status ?? 'planning',
            finalWeightedScore: null,
            closedAt: null,
            closedSnapshot: null,
            createdAt: goalDemoDate,
          },
          ...(prev.ghOkrCycles ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'چرخه OKR ایجاد شد', description: input.name });
      return { ok: true, id };
    },
    [wsId, goalDemoDate, updateRepo, pushToast]
  );

  const finalizeOkrCycle = useCallback(
    (cycleId: string) => {
      const cycle = wsCycles.find((c) => c.id === cycleId);
      if (!cycle || cycle.status === 'closed') return;
      const { finalWeightedScore, snapshot } = buildOKRCycleFinalSnapshot({
        cycle,
        goals: wsGoals,
        keyResults: wsKeyResults,
        milestones: wsMilestones,
        checkIns: wsCheckIns,
        alignments: wsAlignments,
        nowDate: goalDemoDate,
      });
      updateRepo((prev) => ({
        ...prev,
        ghOkrCycles: (prev.ghOkrCycles ?? []).map((c) =>
          c.id === cycleId
            ? {
                ...c,
                status: 'closed',
                finalWeightedScore,
                closedAt: goalDemoDate,
                closedSnapshot: snapshot,
              }
            : c
        ),
        ghGoalAuditEvents: [
          {
            id: makeId('gaud'),
            workspaceId: wsId,
            goalId: null,
            entityType: 'cycle',
            action: 'finalized',
            summary: `بستن و قفل اسنپ‌شات چرخه «${cycle.name}» با امتیاز ${finalWeightedScore ?? 'نامشخص'}٪`,
            actorUserId: currentUserId,
            actorName: currentUserName,
            createdAt: goalDemoDate,
          },
          ...(prev.ghGoalAuditEvents ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'چرخه OKR نهایی و قفل شد', description: 'اسنپ‌شات امتیازات تاریخی حفظ گردید.' });
    },
    [wsCycles, wsGoals, wsKeyResults, wsMilestones, wsCheckIns, wsAlignments, goalDemoDate, wsId, currentUserId, currentUserName, updateRepo, pushToast]
  );

  const duplicateOkrCycleAsDraft = useCallback(
    (cycleId: string) => {
      const src = wsCycles.find((c) => c.id === cycleId);
      if (!src) return;
      const id = makeId('okr');
      updateRepo((prev) => ({
        ...prev,
        ghOkrCycles: [
          {
            ...src,
            id,
            name: `${src.name} (پیش‌نویس دوره بعد)`,
            startsAt: addIsoDays(src.endsAt, 1),
            endsAt: addIsoDays(src.endsAt, 91),
            status: 'draft',
            finalWeightedScore: null,
            closedAt: null,
            closedSnapshot: null,
            createdAt: goalDemoDate,
          },
          ...(prev.ghOkrCycles ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'ساختار چرخه به عنوان پیش‌نویس جدید کپی شد' });
    },
    [wsCycles, goalDemoDate, updateRepo, pushToast]
  );

  const createKeyResult = useCallback(
    (input: {
      objectiveGoalId: string;
      title: string;
      metricType: KeyResultMetricType;
      direction: KeyResultDirection;
      startValue: number;
      targetValue: number;
      unit: string;
      weight: number;
      measurementSource: KeyResultMeasurementSource;
      sourceRefId?: string | null;
      responsibleUserName?: string;
    }) => {
      if (!input.title.trim()) {
        pushToast({ tone: 'danger', title: 'عنوان نتیجه کلیدی الزامی است' });
        return { ok: false };
      }
      const existingCount = wsKeyResults.filter((k) => k.objectiveGoalId === input.objectiveGoalId).length;
      const id = makeId('kr');
      updateRepo((prev) => ({
        ...prev,
        ghKeyResults: [
          ...(prev.ghKeyResults ?? []),
          {
            id,
            workspaceId: wsId,
            objectiveGoalId: input.objectiveGoalId,
            keyResultCode: `KR-${existingCount + 1}`,
            title: input.title.trim(),
            description: '',
            metricType: input.metricType,
            startValue: input.startValue,
            targetValue: input.targetValue,
            currentValue: null,
            unit: input.unit.trim() || (input.metricType === 'percentage' ? '٪' : ''),
            direction: input.direction,
            weight: Math.max(1, input.weight || 1),
            calculationMethod: input.measurementSource === 'manual' ? 'latest_value' : 'derived_source',
            measurementSource: input.measurementSource,
            sourceRefId: input.sourceRefId ?? null,
            responsibleUserId: currentUserId,
            responsibleUserName: input.responsibleUserName ?? currentUserName,
            status: 'active',
            createdAt: goalDemoDate,
            updatedAt: goalDemoDate,
          },
        ],
      }));
      pushToast({ tone: 'success', title: 'نتیجه کلیدی (KR) اضافه شد' });
      return { ok: true, id };
    },
    [wsKeyResults, wsId, currentUserId, currentUserName, goalDemoDate, updateRepo, pushToast]
  );

  const recordKeyResultMeasurement = useCallback(
    (input: {
      keyResultId: string;
      newValue: number;
      comment: string;
      evidenceRef?: string;
      measurementMethod?: 'manual' | 'evidence' | 'derived';
      sourceEventKey?: string | null;
    }) => {
      const kr = wsKeyResults.find((k) => k.id === input.keyResultId);
      if (!kr) return { ok: false };
      if (input.sourceEventKey && isDuplicateProgressSourceEvent(wsProgressEntries, kr.id, input.sourceEventKey)) {
        pushToast({
          tone: 'warning',
          title: 'جلوگیری از شمارش تکراری',
          description: 'این رویداد منبع قبلاً برای همین نتیجه کلیدی ثبت شده است.',
        });
        return { ok: false };
      }

      const nextKr = { ...kr, currentValue: input.newValue, updatedAt: goalDemoDate };
      const calc = computeKeyResultProgress(nextKr);

      updateRepo((prev) => ({
        ...prev,
        ghKeyResults: (prev.ghKeyResults ?? []).map((k) => (k.id === kr.id ? nextKr : k)),
        ghGoalProgressEntries: [
          {
            id: makeId('gp'),
            workspaceId: wsId,
            goalId: kr.objectiveGoalId,
            keyResultId: kr.id,
            previousValue: kr.currentValue,
            newValue: input.newValue,
            progressPercent: calc.progressPercent,
            measurementMethod: input.measurementMethod ?? 'manual',
            sourceType: kr.measurementSource === 'manual' ? null : kr.measurementSource,
            sourceId: kr.sourceRefId ?? null,
            sourceEventKey: input.sourceEventKey ?? null,
            evidenceRef: input.evidenceRef?.trim() || null,
            comment: input.comment.trim() || 'ثبت اندازه‌گیری جدید',
            recordedByUserId: currentUserId,
            recordedByName: currentUserName,
            recordedAt: goalDemoDate,
            revisionOfEntryId: null,
          },
          ...(prev.ghGoalProgressEntries ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'اندازه‌گیری ثبت شد', description: `پیشرفت نتیجه کلیدی: ${calc.progressPercent ?? 0}٪` });
      return { ok: true };
    },
    [wsKeyResults, wsProgressEntries, goalDemoDate, wsId, currentUserId, currentUserName, updateRepo, pushToast]
  );

  const syncDerivedKeyResult = useCallback(
    (keyResultId: string) => {
      const kr = wsKeyResults.find((k) => k.id === keyResultId);
      if (!kr) return { ok: false };
      const evalRes = computeDerivedKeyResultFromSource({
        kr,
        repo,
        viewerUserId: currentUserId,
        viewerRole: demoRole,
      });
      if (!evalRes.available || evalRes.value === null) {
        pushToast({ tone: 'warning', title: 'داده منبع در دسترس نیست', description: evalRes.explanation });
        return { ok: false };
      }
      return recordKeyResultMeasurement({
        keyResultId: kr.id,
        newValue: evalRes.value,
        comment: evalRes.explanation,
        measurementMethod: 'derived',
        sourceEventKey: evalRes.sourceEventKey,
      });
    },
    [wsKeyResults, repo, currentUserId, demoRole, recordKeyResultMeasurement, pushToast]
  );

  /* ==================== CHECK-INS, MILESTONES, INITIATIVES, REVIEWS ==================== */

  const recordGoalCheckIn = useCallback(
    (input: {
      goalId: string;
      progressSummary: string;
      confidenceLevel: ConfidenceLevel;
      blockers: string;
      nextActions: string;
      scheduledAt?: string;
    }) => {
      if (!input.progressSummary.trim()) {
        pushToast({ tone: 'danger', title: 'خلاصه پیشرفت در چک‌این الزامی است' });
        return;
      }
      const snapPct = goalMetricsMap[input.goalId]?.progressPercent ?? null;
      updateRepo((prev) => ({
        ...prev,
        ghGoalCheckIns: [
          {
            id: makeId('gci'),
            workspaceId: wsId,
            goalId: input.goalId,
            scheduledAt: input.scheduledAt || goalDemoDate,
            completedAt: goalDemoDate,
            recordedByUserId: currentUserId,
            recordedByName: currentUserName,
            progressSnapshotPercent: snapPct,
            progressSummary: input.progressSummary.trim(),
            confidenceLevel: input.confidenceLevel,
            blockers: input.blockers.trim(),
            nextActions: input.nextActions.trim(),
            linkedTaskIds: [],
            status: 'completed',
          },
          ...(prev.ghGoalCheckIns ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'چک‌این هدف ثبت شد' });
    },
    [goalMetricsMap, wsId, goalDemoDate, currentUserId, currentUserName, updateRepo, pushToast]
  );

  const addGoalMilestone = useCallback(
    (input: { goalId: string; title: string; targetAt: string; weight: number; dependsOnId?: string | null }) => {
      if (!input.title.trim()) return;
      const id = makeId('gms');
      if (input.dependsOnId && wouldCreateMilestoneCycle(wsMilestones, id, input.dependsOnId)) {
        pushToast({ tone: 'danger', title: 'چرخه وابستگی نقطه عطف مجاز نیست' });
        return;
      }
      updateRepo((prev) => ({
        ...prev,
        ghGoalMilestones: [
          ...(prev.ghGoalMilestones ?? []),
          {
            id,
            workspaceId: wsId,
            goalId: input.goalId,
            title: input.title.trim(),
            description: '',
            targetAt: input.targetAt,
            status: 'pending',
            weight: Math.max(1, input.weight || 10),
            sortOrder: wsMilestones.filter((m) => m.goalId === input.goalId).length + 1,
            dependsOnMilestoneIds: input.dependsOnId ? [input.dependsOnId] : [],
            completedAt: null,
            responsibleUserId: currentUserId,
            responsibleUserName: currentUserName,
          },
        ],
      }));
      pushToast({ tone: 'success', title: 'نقطه عطف اضافه شد' });
    },
    [wsMilestones, wsId, currentUserId, currentUserName, updateRepo, pushToast]
  );

  const toggleMilestoneStatus = useCallback(
    (milestoneId: string, nextStatus: 'pending' | 'in_progress' | 'completed') => {
      updateRepo((prev) => ({
        ...prev,
        ghGoalMilestones: (prev.ghGoalMilestones ?? []).map((m) =>
          m.id === milestoneId
            ? { ...m, status: nextStatus, completedAt: nextStatus === 'completed' ? goalDemoDate : null }
            : m
        ),
      }));
    },
    [updateRepo, goalDemoDate]
  );

  const createGoalInitiative = useCallback(
    (input: {
      goalId: string;
      title: string;
      description: string;
      projectId: string | null;
      taskIds: string[];
      startsAt: string;
      endsAt: string;
    }) => {
      if (!input.title.trim()) return;
      updateRepo((prev) => ({
        ...prev,
        ghGoalInitiatives: [
          {
            id: makeId('gini'),
            workspaceId: wsId,
            goalId: input.goalId,
            title: input.title.trim(),
            description: input.description.trim(),
            ownerUserId: currentUserId,
            ownerName: currentUserName,
            status: 'active',
            projectId: input.projectId,
            taskIds: input.taskIds,
            dependsOnInitiativeIds: [],
            blockersNote: '',
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            createdAt: goalDemoDate,
          },
          ...(prev.ghGoalInitiatives ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'ابتکار اجرایی ثبت و به مرجع متصل شد' });
    },
    [wsId, currentUserId, currentUserName, goalDemoDate, updateRepo, pushToast]
  );

  const submitGoalReview = useCallback(
    (input: {
      goalId: string;
      reviewType: GoalReviewType;
      assessment: string;
      finalScore: number;
      comments: string;
      finalizeNow: boolean;
      sendToWorkflow: boolean;
    }) => {
      const goal = wsGoals.find((g) => g.id === input.goalId);
      if (!goal || !input.assessment.trim()) {
        pushToast({ tone: 'danger', title: 'متن ارزیابی الزامی است' });
        return;
      }
      const goalKrs = wsKeyResults.filter((k) => k.objectiveGoalId === goal.id);
      const prog = goalMetricsMap[goal.id]?.progressPercent ?? null;
      const reviewId = makeId('grev');
      const wfInstId = input.sendToWorkflow ? makeId('wfinst') : null;

      updateRepo((prev) => {
        const nextInbox = input.sendToWorkflow
          ? [
              {
                id: makeId('wfinb'),
                workspaceId: wsId,
                workflowInstanceId: wfInstId!,
                workflowTaskId: makeId('wftask'),
                title: `تأیید ارزیابی هدف: ${goal.title}`,
                detail: `امتیاز پیشنهادی: ${input.finalScore}٪ · ثبت توسط ${currentUserName} · سررسید بررسی: ${addIsoDays(goalDemoDate, 3)}`,
                assigneeUserId: null,
                status: 'open' as const,
                createdAt: goalDemoDate,
                resolvedAt: null,
              },
              ...(prev.workflowActionInboxItems ?? []),
            ]
          : prev.workflowActionInboxItems;

        return {
          ...prev,
          workflowActionInboxItems: nextInbox,
          ghGoalReviews: [
            {
              id: reviewId,
              workspaceId: wsId,
              goalId: goal.id,
              reviewCycleId: goal.cycleId,
              reviewerUserId: currentUserId,
              reviewerName: currentUserName,
              reviewType: input.reviewType,
              assessment: input.assessment.trim(),
              finalScore: Math.max(0, Math.min(100, input.finalScore)),
              comments: input.comments.trim(),
              status: input.finalizeNow ? 'finalized' : 'submitted',
              workflowInstanceId: wfInstId,
              frozenSnapshot: input.finalizeNow
                ? {
                    targetAt: goal.targetAt,
                    progressMethod: goal.progressMethod,
                    measuredProgressPercent: prog,
                    keyResultsSummary: goalKrs.map((k) => ({
                      code: k.keyResultCode,
                      title: k.title,
                      startValue: k.startValue,
                      targetValue: k.targetValue,
                      currentValue: k.currentValue,
                      weight: k.weight,
                    })),
                  }
                : null,
              completedAt: input.finalizeNow ? goalDemoDate : null,
              createdAt: goalDemoDate,
            },
            ...(prev.ghGoalReviews ?? []),
          ],
        };
      });
      pushToast({
        tone: 'success',
        title: input.finalizeNow ? 'ارزیابی هدف نهایی و اسنپ‌شات قفل شد' : 'ارزیابی ثبت و به کارتابل گردش‌کار ارسال شد',
      });
    },
    [wsGoals, wsKeyResults, goalMetricsMap, wsId, currentUserId, currentUserName, goalDemoDate, updateRepo, pushToast]
  );

  /* ==================== HABITS 2.0 MUTATIONS ==================== */

  const setHabitDemoClock = useCallback(
    (nextDate: string, nextTime?: string) => {
      updateRepo((prev) => ({
        ...prev,
        ghHabitSettingsByWorkspace: {
          ...prev.ghHabitSettingsByWorkspace,
          [wsId]: {
            ...(prev.ghHabitSettingsByWorkspace?.[wsId] ?? createDefaultHabitSettings(wsId)),
            demoClockDate: nextDate || habitDemoDate,
            demoClockTime: nextTime || habitDemoTime,
          },
        },
      }));
    },
    [updateRepo, wsId, habitDemoDate, habitDemoTime]
  );

  const createHabit = useCallback(
    (input: {
      title: string;
      description: string;
      categoryId: string;
      habitType: HabitType;
      measurementType: HabitMeasurementType;
      targetValue: number;
      targetUnit: string;
      frequency: HabitFrequency;
      weekdays: number[];
      interval?: number;
      targetOccurrencesPerPeriod: number;
      scheduledTime: string;
      startDate: string;
      status?: HabitLifecycleStatus;
      visibility?: HabitVisibility;
      checklistSteps?: string[];
      allowAccumulation?: boolean;
    }) => {
      if (!input.title.trim()) {
        pushToast({ tone: 'danger', title: 'عنوان عادت الزامی است' });
        return { ok: false, id: '' };
      }
      const habitId = makeId('hab');
      const versionId = makeId('hsv');
      const policyMode =
        input.measurementType === 'avoidance'
          ? 'explicit_self_confirmation'
          : input.measurementType === 'max_limit'
            ? 'max_threshold'
            : input.measurementType === 'checklist'
              ? 'all_checklist_steps'
              : input.frequency === 'flexible_weekly'
                ? 'flexible_weekly_quota'
                : 'min_threshold';

      const newHabit: Habit = {
        id: habitId,
        workspaceId: wsId,
        ownerUserId: currentUserId,
        ownerName: currentUserName,
        title: input.title.trim(),
        description: input.description.trim(),
        categoryId: input.categoryId || wsHabitCategories[0]?.id || 'hcat-learning',
        groupId: null,
        programId: null,
        habitType: input.habitType,
        measurementType: input.measurementType,
        targetValue: Math.max(1, input.targetValue || 1),
        targetUnit: input.targetUnit.trim() || (input.measurementType === 'duration' ? 'دقیقه' : 'بار'),
        checklistSteps: input.measurementType === 'checklist' ? (input.checklistSteps?.filter(Boolean) ?? ['گام ۱', 'گام ۲']) : undefined,
        timezone: habitSettings.defaultTimezone,
        activeScheduleVersionId: versionId,
        completionPolicy: {
          id: makeId('hpol'),
          mode: policyMode,
          allowAccumulation: input.allowAccumulation ?? (input.measurementType === 'duration' || input.measurementType === 'quantity' || input.measurementType === 'count'),
          excusedPreservesStreak: true,
          pausedPreservesStreak: true,
          graceMissedPeriods: 0,
          requireExplicitAvoidanceConfirm: input.measurementType === 'avoidance',
        },
        // STRICT PRIVATE DEFAULT!
        visibility: input.visibility ?? 'private',
        sharedWithUserIds: [],
        status: input.status ?? 'active',
        startDate: input.startDate || habitDemoDate,
        endDate: null,
        createdAt: habitDemoDate,
        updatedAt: habitDemoDate,
        archivedAt: null,
      };

      const version = {
        id: versionId,
        habitId,
        versionNumber: 1,
        frequency: input.frequency,
        interval: input.interval ?? 2,
        weekdays: input.weekdays.length > 0 ? input.weekdays : [0, 1, 2, 3, 4, 5, 6],
        targetOccurrencesPerPeriod: Math.max(1, input.targetOccurrencesPerPeriod || 1),
        monthDay: 1,
        scheduledTime: input.scheduledTime || '09:00',
        periodDefinition:
          input.frequency === 'flexible_weekly'
            ? ('week' as const)
            : input.frequency === 'monthly'
              ? ('month' as const)
              : ('day' as const),
        weekStartsOn: habitSettings.defaultWeekStartsOn,
        timezone: habitSettings.defaultTimezone,
        effectiveFrom: input.startDate || habitDemoDate,
        effectiveTo: null,
        createdAt: habitDemoDate,
      };

      updateRepo((prev) => ({
        ...prev,
        ghHabits: [newHabit, ...(prev.ghHabits ?? [])],
        ghHabitScheduleVersions: [...(prev.ghHabitScheduleVersions ?? []), version],
        ghHabitReminders: [
          ...(prev.ghHabitReminders ?? []),
          {
            id: makeId('hrem'),
            workspaceId: wsId,
            habitId,
            ownerUserId: currentUserId,
            ruleType: input.frequency === 'flexible_weekly' ? 'weekly_quota' : 'daily',
            reminderTime: input.scheduledTime || '09:00',
            enabled: true,
            dismissedOccurrenceKeys: [],
            completedOccurrenceKeys: [],
            createdAt: habitDemoDate,
          },
        ],
        ghHabitAuditEvents: [
          {
            id: makeId('haud'),
            workspaceId: wsId,
            habitId,
            entityType: 'habit',
            action: 'created',
            summary: `ایجاد عادت «${newHabit.title}» (حریم خصوصی: ${newHabit.visibility})`,
            actorUserId: currentUserId,
            actorName: currentUserName,
            createdAt: habitDemoDate,
          },
          ...(prev.ghHabitAuditEvents ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'عادت جدید ساخته شد', description: 'حریم خصوصی پیش‌فرض: کاملاً خصوصی' });
      return { ok: true, id: habitId };
    },
    [wsId, currentUserId, currentUserName, wsHabitCategories, habitSettings, habitDemoDate, updateRepo, pushToast]
  );

  /**
   * Schedule Version Change (Scenario H):
   * Ends previous schedule version cleanly at (effectiveFrom - 1 day) and creates a new version,
   * NEVER rewriting past occurrences!
   */
  const updateHabitScheduleVersion = useCallback(
    (input: {
      habitId: string;
      frequency: HabitFrequency;
      weekdays: number[];
      interval: number;
      targetOccurrencesPerPeriod: number;
      scheduledTime: string;
      effectiveFrom: string;
    }) => {
      const habit = myHabits.find((h) => h.id === input.habitId);
      if (!habit) return;
      const prevVersions = wsHabitScheduleVersions.filter((v) => v.habitId === habit.id);
      const nextNum = prevVersions.reduce((m, v) => Math.max(m, v.versionNumber), 0) + 1;
      const newVerId = makeId('hsv');
      const prevEndDate = addIsoDays(input.effectiveFrom, -1);

      updateRepo((prev) => ({
        ...prev,
        ghHabitScheduleVersions: [
          ...(prev.ghHabitScheduleVersions ?? []).map((v) =>
            v.id === habit.activeScheduleVersionId
              ? { ...v, effectiveTo: prevEndDate >= v.effectiveFrom ? prevEndDate : v.effectiveFrom }
              : v
          ),
          {
            id: newVerId,
            habitId: habit.id,
            versionNumber: nextNum,
            frequency: input.frequency,
            interval: Math.max(1, input.interval || 2),
            weekdays: input.weekdays.length > 0 ? input.weekdays : [0, 1, 2, 3, 4, 5, 6],
            targetOccurrencesPerPeriod: Math.max(1, input.targetOccurrencesPerPeriod || 1),
            monthDay: 1,
            scheduledTime: input.scheduledTime || '09:00',
            periodDefinition:
              input.frequency === 'flexible_weekly'
                ? 'week'
                : input.frequency === 'monthly'
                  ? 'month'
                  : 'day',
            weekStartsOn: habitSettings.defaultWeekStartsOn,
            timezone: habit.timezone,
            effectiveFrom: input.effectiveFrom,
            effectiveTo: null,
            createdAt: habitDemoDate,
          },
        ],
        ghHabits: (prev.ghHabits ?? []).map((h) =>
          h.id === habit.id ? { ...h, activeScheduleVersionId: newVerId, updatedAt: habitDemoDate } : h
        ),
        ghHabitAuditEvents: [
          {
            id: makeId('haud'),
            workspaceId: wsId,
            habitId: habit.id,
            entityType: 'schedule',
            action: 'version_created',
            summary: `نسخه زمان‌بندی v${nextNum} از تاریخ ${input.effectiveFrom} فعال شد (سوابق پیشین دست‌نخورده ماند).`,
            actorUserId: currentUserId,
            actorName: currentUserName,
            createdAt: habitDemoDate,
          },
          ...(prev.ghHabitAuditEvents ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: `نسخه زمان‌بندی v${nextNum} ثبت شد`, description: 'رخدادهای قبلی بدون بازنویسی حفظ شدند.' });
    },
    [myHabits, wsHabitScheduleVersions, habitSettings.defaultWeekStartsOn, habitDemoDate, wsId, currentUserId, currentUserName, updateRepo, pushToast]
  );

  const logHabitEntry = useCallback(
    (input: {
      habitId: string;
      effectiveDate: string;
      measurementValue: number;
      completionStatus?: 'completed' | 'partial' | 'missed' | 'skipped' | 'avoided_confirmed' | 'relapsed';
      checklistCompletedSteps?: string[];
      note?: string;
      revisionOfEntryId?: string | null;
    }) => {
      const habit = myHabits.find((h) => h.id === input.habitId);
      if (!habit) {
        pushToast({ tone: 'danger', title: 'دسترسی غیرمجاز', description: 'فقط مالک عادت مجاز به ثبت یا اصلاح پیگیری است.' });
        return;
      }

      const version = wsHabitScheduleVersions.find((v) => v.id === habit.activeScheduleVersionId);
      const periodKey =
        version?.frequency === 'flexible_weekly'
          ? `W:${getWeekStartYmd(input.effectiveDate, version.weekStartsOn)}`
          : input.effectiveDate;
      const occKey = `${habit.id}::${periodKey}`;

      const entryId = makeId('hte');
      const status =
        input.completionStatus ??
        (habit.measurementType === 'avoidance'
          ? 'avoided_confirmed'
          : input.measurementValue >= habit.targetValue
            ? 'completed'
            : 'partial');

      updateRepo((prev) => {
        const nextEntries = [
          ...(prev.ghHabitTrackingEntries ?? []).map((e) =>
            input.revisionOfEntryId && e.id === input.revisionOfEntryId
              ? { ...e, supersededByEntryId: entryId }
              : e
          ),
          {
            id: entryId,
            workspaceId: wsId,
            habitId: habit.id,
            occurrenceKey: occKey,
            measurementValue: input.measurementValue,
            measurementUnit: habit.targetUnit,
            completionStatus: status,
            checklistCompletedSteps: input.checklistCompletedSteps,
            note: input.note?.trim() ?? '',
            sourceType: 'manual' as const,
            sourceId: null,
            recordedAt: `${habitDemoDate}T${habitDemoTime}`,
            effectiveDate: input.effectiveDate,
            createdByUserId: currentUserId,
            revisionOfEntryId: input.revisionOfEntryId ?? null,
          },
        ];

        // Deterministically re-evaluate achievements against real stored entries!
        const rangeStart = addIsoDays(habitDemoDate, -60);
        const rangeEnd = addIsoDays(habitDemoDate, 7);
        const ownerHabits = (prev.ghHabits ?? []).filter(
          (h) => h.workspaceId === wsId && h.ownerUserId === currentUserId
        );
        const occMap: Record<string, HabitOccurrence[]> = {};
        for (const h of ownerHabits) {
          occMap[h.id] = expandHabitOccurrences({
            habit: h,
            scheduleVersions: prev.ghHabitScheduleVersions ?? [],
            exceptions: prev.ghHabitScheduleExceptions ?? [],
            trackingEntries: nextEntries,
            rangeStart,
            rangeEnd,
            nowDate: habitDemoDate,
          });
        }
        const nextAwards = evaluateHabitAchievements({
          workspaceId: wsId,
          ownerUserId: currentUserId,
          habits: ownerHabits,
          occurrencesByHabit: occMap,
          entries: nextEntries,
          definitions: prev.ghHabitAchievementDefinitions ?? [],
          existingAwards: prev.ghHabitAchievementAwards ?? [],
          nowDate: habitDemoDate,
        });

        return {
          ...prev,
          ghHabitTrackingEntries: nextEntries,
          ghHabitAchievementAwards: nextAwards,
          ghHabitAuditEvents: [
            {
              id: makeId('haud'),
              workspaceId: wsId,
              habitId: habit.id,
              entityType: 'tracking',
              action: input.revisionOfEntryId ? 'corrected' : 'logged',
              summary: input.revisionOfEntryId
                ? `اصلاح قابل ردیابی ثبت ${input.effectiveDate} به مقدار ${input.measurementValue} ${habit.targetUnit}`
                : `ثبت پیگیری ${input.effectiveDate}: ${input.measurementValue} ${habit.targetUnit} (${status})`,
              actorUserId: currentUserId,
              actorName: currentUserName,
              createdAt: habitDemoDate,
            },
            ...(prev.ghHabitAuditEvents ?? []),
          ],
        };
      });

      pushToast({
        tone: 'success',
        title: input.revisionOfEntryId ? 'ثبت اصلاح شد و رشته‌ها بازمحاسبه گردید' : 'پیگیری عادت ثبت شد',
      });
    },
    [myHabits, wsHabitScheduleVersions, wsId, habitDemoDate, habitDemoTime, currentUserId, currentUserName, updateRepo, pushToast]
  );

  const addHabitException = useCallback(
    (input: {
      habitId: string;
      affectedDateOrPeriod: string;
      endDate?: string | null;
      exceptionType: HabitExceptionType;
      reason: string;
      effectivePolicy: HabitExceptionStreakPolicy;
    }) => {
      updateRepo((prev) => ({
        ...prev,
        ghHabitScheduleExceptions: [
          {
            id: makeId('hex'),
            workspaceId: wsId,
            habitId: input.habitId,
            affectedDateOrPeriod: input.affectedDateOrPeriod,
            endDate: input.endDate || null,
            exceptionType: input.exceptionType,
            reason: input.reason.trim() || 'ثبت استثنای زمان‌بندی',
            effectivePolicy: input.effectivePolicy,
            createdAt: habitDemoDate,
          },
          ...(prev.ghHabitScheduleExceptions ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'استثنا یا توقف عادت ثبت شد' });
    },
    [wsId, habitDemoDate, updateRepo, pushToast]
  );

  const updateHabitStatus = useCallback(
    (habitId: string, nextStatus: HabitLifecycleStatus) => {
      updateRepo((prev) => ({
        ...prev,
        ghHabits: (prev.ghHabits ?? []).map((h) =>
          h.id === habitId
            ? { ...h, status: nextStatus, archivedAt: nextStatus === 'archived' ? habitDemoDate : null, updatedAt: habitDemoDate }
            : h
        ),
      }));
      pushToast({ tone: 'success', title: 'وضعیت عادت به‌روزرسانی شد' });
    },
    [updateRepo, habitDemoDate, pushToast]
  );

  const updateHabitPrivacy = useCallback(
    (habitId: string, visibility: HabitVisibility, sharedWithUserIds: string[]) => {
      updateRepo((prev) => ({
        ...prev,
        ghHabits: (prev.ghHabits ?? []).map((h) =>
          h.id === habitId ? { ...h, visibility, sharedWithUserIds, updatedAt: habitDemoDate } : h
        ),
        ghHabitAuditEvents: [
          {
            id: makeId('haud'),
            workspaceId: wsId,
            habitId,
            entityType: 'sharing',
            action: 'privacy_updated',
            summary: `تغییر حریم خصوصی عادت به ${visibility} (افراد مجاز: ${sharedWithUserIds.length})`,
            actorUserId: currentUserId,
            actorName: currentUserName,
            createdAt: habitDemoDate,
          },
          ...(prev.ghHabitAuditEvents ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'تنظیمات حریم خصوصی عادت ذخیره شد' });
    },
    [updateRepo, habitDemoDate, wsId, currentUserId, currentUserName, pushToast]
  );

  const dismissHabitReminder = useCallback(
    (reminderId: string, occurrenceKey: string, markCompleted = false) => {
      updateRepo((prev) => ({
        ...prev,
        ghHabitReminders: (prev.ghHabitReminders ?? []).map((r) =>
          r.id === reminderId
            ? {
                ...r,
                dismissedOccurrenceKeys: markCompleted
                  ? r.dismissedOccurrenceKeys
                  : Array.from(new Set([...r.dismissedOccurrenceKeys, occurrenceKey])),
                completedOccurrenceKeys: markCompleted
                  ? Array.from(new Set([...r.completedOccurrenceKeys, occurrenceKey]))
                  : r.completedOccurrenceKeys,
              }
            : r
        ),
      }));
    },
    [updateRepo]
  );

  const addHabitReflection = useCallback(
    (input: {
      habitId: string | null;
      reflectionType: 'daily' | 'weekly' | 'obstacle' | 'lesson';
      content: string;
      obstacles: string;
      lessonsLearned: string;
      linkedNoteRef?: string;
    }) => {
      if (!input.content.trim()) return;
      updateRepo((prev) => ({
        ...prev,
        ghHabitReflections: [
          {
            id: makeId('href'),
            workspaceId: wsId,
            habitId: input.habitId,
            ownerUserId: currentUserId,
            period: habitDemoDate,
            reflectionType: input.reflectionType,
            content: input.content.trim(),
            obstacles: input.obstacles.trim(),
            lessonsLearned: input.lessonsLearned.trim(),
            linkedNoteRef: input.linkedNoteRef?.trim() || null,
            createdAt: habitDemoDate,
            updatedAt: habitDemoDate,
          },
          ...(prev.ghHabitReflections ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'بازتاب و یادداشت عادت ثبت شد' });
    },
    [wsId, currentUserId, habitDemoDate, updateRepo, pushToast]
  );

  const createHabitGroup = useCallback(
    (name: string, timeOfDayLabel: string, habitIds: string[]) => {
      if (!name.trim()) return;
      updateRepo((prev) => ({
        ...prev,
        ghHabitGroups: [
          {
            id: makeId('hgrp'),
            workspaceId: wsId,
            ownerUserId: currentUserId,
            name: name.trim(),
            timeOfDayLabel: timeOfDayLabel.trim() || 'روتین روزانه',
            description: 'سازمان‌دهی گروهی بدون ادغام سوابق پیگیری',
            habitIds,
            createdAt: habitDemoDate,
          },
          ...(prev.ghHabitGroups ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'گروه / روتین عادت ساخته شد' });
    },
    [wsId, currentUserId, habitDemoDate, updateRepo, pushToast]
  );

  const createHabitProgram = useCallback(
    (input: { name: string; description: string; durationDays: number; startsAt: string; habitIds: string[]; linkedChallengeId: string | null }) => {
      if (!input.name.trim()) return;
      updateRepo((prev) => ({
        ...prev,
        ghHabitPrograms: [
          {
            id: makeId('hprog'),
            workspaceId: wsId,
            ownerUserId: currentUserId,
            name: input.name.trim(),
            description: input.description.trim(),
            durationDays: Math.max(7, input.durationDays || 30),
            startsAt: input.startsAt,
            endsAt: addIsoDays(input.startsAt, Math.max(7, input.durationDays || 30)),
            habitIds: input.habitIds,
            linkedChallengeId: input.linkedChallengeId,
            status: 'active',
            createdAt: habitDemoDate,
          },
          ...(prev.ghHabitPrograms ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'برنامه شخصی عادت ایجاد شد' });
    },
    [wsId, currentUserId, habitDemoDate, updateRepo, pushToast]
  );

  const createHabitCategory = useCallback(
    (name: string, description: string, colorHex: string) => {
      if (!name.trim()) return;
      updateRepo((prev) => ({
        ...prev,
        ghHabitCategories: [
          ...(prev.ghHabitCategories ?? []),
          {
            id: makeId('hcat'),
            workspaceId: wsId,
            name: name.trim(),
            description: description.trim(),
            colorHex: colorHex || '#2563EB',
            isSystemDefault: false,
          },
        ],
      }));
      pushToast({ tone: 'success', title: 'دسته‌بندی عادت اضافه شد' });
    },
    [wsId, updateRepo, pushToast]
  );

  /* ==================== GOAL ↔ HABIT INTEGRATION ==================== */

  const linkHabitToGoal = useCallback(
    (input: {
      goalId: string;
      habitId: string;
      relationshipType: GoalHabitRelationshipType;
      contributionRule: GoalHabitLink['contributionRule'];
    }) => {
      const exists = wsGoalHabitLinks.some((l) => l.goalId === input.goalId && l.habitId === input.habitId);
      if (exists) {
        updateRepo((prev) => ({
          ...prev,
          ghGoalHabitLinks: (prev.ghGoalHabitLinks ?? []).map((l) =>
            l.goalId === input.goalId && l.habitId === input.habitId
              ? { ...l, relationshipType: input.relationshipType, contributionRule: input.contributionRule }
              : l
          ),
        }));
        pushToast({ tone: 'success', title: 'قاعده پیوند هدف و عادت به‌روزرسانی شد' });
        return;
      }

      updateRepo((prev) => ({
        ...prev,
        ghGoalHabitLinks: [
          ...(prev.ghGoalHabitLinks ?? []),
          {
            id: makeId('ghlink'),
            workspaceId: wsId,
            goalId: input.goalId,
            habitId: input.habitId,
            relationshipType: input.relationshipType,
            contributionRule: input.contributionRule,
            createdByUserId: currentUserId,
            createdAt: habitDemoDate,
          },
        ],
      }));
      pushToast({
        tone: 'success',
        title: 'عادت به هدف متصل شد',
        description: input.contributionRule
          ? 'قاعده محاسبه کمی فعال است.'
          : 'پیوند زمینه‌ای (بدون تغییر خودکار پیشرفت هدف).',
      });
    },
    [wsGoalHabitLinks, wsId, currentUserId, habitDemoDate, updateRepo, pushToast]
  );

  const removeContributionRule = useCallback(
    (linkId: string) => {
      updateRepo((prev) => ({
        ...prev,
        ghGoalHabitLinks: (prev.ghGoalHabitLinks ?? []).map((l) =>
          l.id === linkId ? { ...l, relationshipType: 'supports', contributionRule: null } : l
        ),
      }));
      pushToast({ tone: 'info', title: 'قاعده مشارکت کمی حذف شد', description: 'عادت همچنان به‌صورت زمینه‌ای متصل باقی می‌ماند.' });
    },
    [updateRepo, pushToast]
  );

  /* ==================== MIGRATION & BACKUP ==================== */

  const runMigrationDiagnostics = useCallback(() => {
    updateRepo((prev) => migrateRepoToGoalsHabitsV12(prev, { nowIso: goalDemoDate, explicitReRun: true }));
    pushToast({ tone: 'success', title: 'مهاجرت غیرمخرب v12 بررسی و اجرا شد', description: 'بدون ایجاد رکورد تکراری.' });
  }, [updateRepo, goalDemoDate, pushToast]);

  const exportBackupJson = useCallback(() => createGoalsHabitsBackupJson(repo), [repo]);

  const importGoalsFromJson = useCallback(
    (rawJson: string) => {
      const parsed = parseAndValidateGoalsHabitsImport(rawJson);
      if (!parsed.ok) {
        pushToast({ tone: 'danger', title: 'خطا در بازیابی JSON', description: parsed.message });
        return parsed;
      }
      updateRepo((prev) => {
        const existingIds = new Set((prev.ghGoals ?? []).map((g) => g.id));
        const toAdd = parsed.validGoals.filter((g) => !existingIds.has(g.id));
        return {
          ...prev,
          ghGoals: [...toAdd, ...(prev.ghGoals ?? [])],
        };
      });
      pushToast({ tone: 'success', title: 'بازیابی ایمن انجام شد', description: parsed.message });
      return parsed;
    },
    [updateRepo, pushToast]
  );

  // Analytics helper for any habit
  const getHabitAnalytics = useCallback(
    (habit: Habit) =>
      computeHabitAnalytics({
        habit,
        occurrences: occurrencesByHabit[habit.id] ?? [],
        entries: wsHabitEntries,
        nowDate: habitDemoDate,
      }),
    [occurrencesByHabit, wsHabitEntries, habitDemoDate]
  );

  return {
    wsId,
    repo,
    demoRole,
    currentUserId,
    currentUserName,
    simulatedViewerId,
    setSimulatedViewerId,

    // Goals
    goalSettings,
    goalDemoDate,
    setGoalDemoClock,
    wsGoals,
    visibleGoals,
    wsCycles,
    wsKeyResults,
    wsProgressEntries,
    wsCheckIns,
    wsMilestones,
    wsInitiatives,
    wsReviews,
    wsContributors,
    wsAlignments,
    wsGoalTemplates,
    wsGoalMetricDefs,
    wsGoalAudit,
    goalsReport,
    goalMetricsMap,

    // Goals actions
    createGoal,
    transitionGoalStatus,
    updateGoalFields,
    duplicateGoal,
    instantiateGoalFromTemplate,
    addGoalAlignment,
    addGoalContributor,
    createOkrCycle,
    finalizeOkrCycle,
    duplicateOkrCycleAsDraft,
    createKeyResult,
    recordKeyResultMeasurement,
    syncDerivedKeyResult,
    recordGoalCheckIn,
    addGoalMilestone,
    toggleMilestoneStatus,
    createGoalInitiative,
    submitGoalReview,

    // Habits
    habitSettings,
    habitDemoDate,
    habitDemoTime,
    setHabitDemoClock,
    myHabits,
    sharedHabitsSummaries,
    hiddenPrivateHabitsCount,
    wsHabitCategories,
    wsHabitScheduleVersions,
    wsHabitEntries,
    wsHabitExceptions,
    wsHabitReminders,
    wsHabitGroups,
    wsHabitPrograms,
    wsHabitReflections,
    wsHabitAchievementDefs,
    wsHabitAwards,
    wsHabitTemplates,
    wsHabitAudit,
    wsGoalHabitLinks,
    occurrencesByHabit,
    dueHabitReminders,
    getHabitAnalytics,
    getActiveEntries: (habitId: string) => getActiveHabitEntries(wsHabitEntries, habitId),

    // Habits actions
    createHabit,
    updateHabitScheduleVersion,
    logHabitEntry,
    addHabitException,
    updateHabitStatus,
    updateHabitPrivacy,
    dismissHabitReminder,
    addHabitReflection,
    createHabitGroup,
    createHabitProgram,
    createHabitCategory,

    // Bridge & Admin
    linkHabitToGoal,
    removeContributionRule,
    migrationMeta: repo.ghMigrationMeta,
    runMigrationDiagnostics,
    exportBackupJson,
    importGoalsFromJson,
  };
}
