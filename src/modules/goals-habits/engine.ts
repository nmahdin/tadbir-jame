/* ==================== TADBIR Comprehensive — Goals & Habits 2.0 Pure Domain Engine ==================== */
/* Deterministic OKR scoring, progress calculation, cycle & dependency guards, derived health, */
/* versioned habit scheduling, eligible-period streaks, privacy enforcement, and cross-module metrics */

import type { EngagementRepositoryState } from '../engagement/types';
import type {
  Goal,
  GoalAlignment,
  GoalCheckIn,
  GoalHabitLink,
  GoalHealthStatus,
  GoalMilestone,
  GoalProgressEntry,
  GoalReview,
  GoalSettings,
  Habit,
  HabitAchievementAward,
  HabitAchievementDefinition,
  HabitOccurrence,
  HabitOccurrenceStatus,
  HabitReminder,
  HabitScheduleException,
  HabitScheduleVersion,
  HabitTrackingEntry,
  KeyResult,
  OKRCycle,
  OKRCycleGoalSnapshot,
} from './types';

/* ==================== Date Arithmetic Helpers (Pure UTC YYYY-MM-DD Local-Date Safe) ==================== */

export function parseIsoYmd(ymd: string): Date {
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

export function formatIsoYmd(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addIsoDays(ymd: string, deltaDays: number): string {
  const dt = parseIsoYmd(ymd);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatIsoYmd(dt);
}

export function diffIsoDays(fromYmd: string, toYmd: string): number {
  const ms = parseIsoYmd(toYmd).getTime() - parseIsoYmd(fromYmd).getTime();
  return Math.round(ms / 86400000);
}

export function getWeekdayUtc(ymd: string): number {
  return parseIsoYmd(ymd).getUTCDay(); // 0=Sun..6=Sat
}

export function getWeekStartYmd(ymd: string, weekStartsOn: 6 | 1 | 0 = 6): string {
  const wd = getWeekdayUtc(ymd);
  const diff = (wd - weekStartsOn + 7) % 7;
  return addIsoDays(ymd, -diff);
}

export function getMonthLastDay(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

/* ==================== 1. GOALS & OKR PROGRESS ENGINE ==================== */

export interface ProgressCalcResult {
  progressPercent: number | null; // clamped 0..100 (or >100 if allowOverachievement), null if unknown/missing
  rawPercent: number | null; // unclamped raw value preserved separately
  isUnknown: boolean;
  reason?: string;
}

/**
 * Deterministic Key Result progress calculation.
 * - Handles increase, decrease, maintain_range, exact_target, binary, milestone.
 * - Handles zero denominator safely (no NaN / Infinity).
 * - Preserves rawPercent separately from clamped 0..100 reporting progress.
 * - Does NOT interpret missing (null) currentValue as 0 unless missingAsZero is explicitly enabled.
 */
export function computeKeyResultProgress(kr: KeyResult): ProgressCalcResult {
  if (kr.currentValue === null || kr.currentValue === undefined || Number.isNaN(kr.currentValue)) {
    if (!kr.missingAsZero) {
      return {
        progressPercent: null,
        rawPercent: null,
        isUnknown: true,
        reason: 'مقدار اندازه‌گیری هنوز ثبت نشده است',
      };
    }
  }

  const current = kr.currentValue ?? 0;
  const start = kr.startValue;
  const target = kr.targetValue;
  const allowOver = Boolean(kr.allowOverachievement);

  if (kr.metricType === 'binary') {
    const done = current >= (target || 1);
    const pct = done ? 100 : 0;
    return { progressPercent: pct, rawPercent: pct, isUnknown: false };
  }

  let rawRatio = 0;

  if (kr.direction === 'increase') {
    const denom = target - start;
    if (denom === 0) {
      // Explicit zero-denominator policy: target already equals start
      rawRatio = current >= target ? 1 : 0;
    } else {
      rawRatio = (current - start) / denom;
    }
  } else if (kr.direction === 'decrease') {
    const denom = start - target;
    if (denom === 0) {
      rawRatio = current <= target ? 1 : 0;
    } else {
      rawRatio = (start - current) / denom;
    }
  } else if (kr.direction === 'maintain_range') {
    const minVal = kr.rangeMin ?? Math.min(start, target);
    const maxVal = kr.rangeMax ?? Math.max(start, target);
    if (current >= minVal && current <= maxVal) {
      rawRatio = 1;
    } else {
      const span = Math.max(1, maxVal - minVal);
      const dist = current < minVal ? minVal - current : current - maxVal;
      rawRatio = Math.max(0, 1 - dist / span);
    }
  } else {
    // exact_target
    if (current === target) {
      rawRatio = 1;
    } else {
      const denom = Math.abs(target - start);
      if (denom === 0) {
        rawRatio = 0;
      } else {
        rawRatio = Math.max(0, 1 - Math.abs(target - current) / denom);
      }
    }
  }

  const rawPercent = Math.round(rawRatio * 1000) / 10; // 1 decimal
  const clamped = allowOver
    ? Math.max(0, rawPercent)
    : Math.max(0, Math.min(100, rawPercent));

  return {
    progressPercent: Math.round(clamped * 10) / 10,
    rawPercent,
    isUnknown: false,
  };
}

/**
 * Computes weighted or method-configured progress for a Goal.
 */
export function computeGoalProgress(params: {
  goal: Goal;
  keyResults: KeyResult[];
  milestones: GoalMilestone[];
  allGoals?: Goal[];
  alignments?: GoalAlignment[];
  visitedGoalIds?: Set<string>;
}): ProgressCalcResult {
  const { goal, keyResults, milestones, allGoals = [], alignments = [] } = params;
  const visited = new Set(params.visitedGoalIds ?? []);
  if (visited.has(goal.id)) {
    return { progressPercent: null, rawPercent: null, isUnknown: true, reason: 'چرخه نامعتبر' };
  }
  visited.add(goal.id);

  const allowOver = Boolean(goal.targetDefinition.allowOverachievement);

  if (goal.progressMethod === 'binary_completion') {
    const done = goal.status === 'completed' || Boolean(goal.targetDefinition.binaryCompleted);
    const pct = done ? 100 : 0;
    return { progressPercent: pct, rawPercent: pct, isUnknown: false };
  }

  if (goal.progressMethod === 'manual_percent') {
    const val = goal.targetDefinition.manualPercent;
    if (val === null || val === undefined || Number.isNaN(val)) {
      return { progressPercent: null, rawPercent: null, isUnknown: true, reason: 'درصد دستی ثبت نشده' };
    }
    const clamped = allowOver ? Math.max(0, val) : Math.max(0, Math.min(100, val));
    return { progressPercent: Math.round(clamped * 10) / 10, rawPercent: val, isUnknown: false };
  }

  if (goal.progressMethod === 'numeric_target') {
    const cur = goal.targetDefinition.currentValue;
    const start = goal.targetDefinition.startValue ?? 0;
    const target = goal.targetDefinition.targetValue ?? 100;
    if (cur === null || cur === undefined || Number.isNaN(cur)) {
      if (!goal.targetDefinition.missingAsZero) {
        return { progressPercent: null, rawPercent: null, isUnknown: true, reason: 'مقدار عددی ثبت نشده' };
      }
    }
    const safeCur = cur ?? 0;
    const denom = target - start;
    const rawPct = denom === 0 ? (safeCur >= target ? 100 : 0) : ((safeCur - start) / denom) * 100;
    const clamped = allowOver ? Math.max(0, rawPct) : Math.max(0, Math.min(100, rawPct));
    return {
      progressPercent: Math.round(clamped * 10) / 10,
      rawPercent: Math.round(rawPct * 10) / 10,
      isUnknown: false,
    };
  }

  if (goal.progressMethod === 'weighted_milestones') {
    const goalMs = milestones.filter((m) => m.goalId === goal.id);
    if (goalMs.length === 0) {
      return { progressPercent: null, rawPercent: null, isUnknown: true, reason: 'نقطه عطفی تعریف نشده' };
    }
    const totalW = goalMs.reduce((acc, m) => acc + Math.max(0, m.weight || 1), 0);
    if (totalW <= 0) {
      return { progressPercent: null, rawPercent: null, isUnknown: true, reason: 'وزن نقاط عطف نامعتبر است' };
    }
    const earned = goalMs.reduce(
      (acc, m) => acc + (m.status === 'completed' ? 100 : m.status === 'in_progress' ? 50 : 0) * Math.max(0, m.weight || 1),
      0
    );
    const pct = Math.round((earned / totalW) * 10) / 10;
    return { progressPercent: pct, rawPercent: pct, isUnknown: false };
  }

  if (goal.progressMethod === 'child_alignment') {
    const childLinks = alignments.filter(
      (a) =>
        !a.archivedAt &&
        a.targetGoalId === goal.id &&
        (a.alignmentType === 'parent_child' || a.alignmentType === 'contributes_to' || a.alignmentType === 'supports')
    );
    const directChildren = allGoals.filter(
      (g) => g.parentGoalId === goal.id && g.status !== 'cancelled' && g.status !== 'archived'
    );
    const weightedChildren: Array<{ child: Goal; weight: number }> = [];
    const seen = new Set<string>();
    for (const lnk of childLinks) {
      const child = allGoals.find((g) => g.id === lnk.sourceGoalId && g.status !== 'cancelled');
      if (child && !seen.has(child.id)) {
        seen.add(child.id);
        weightedChildren.push({ child, weight: Math.max(0.1, lnk.contributionWeight || 1) });
      }
    }
    for (const child of directChildren) {
      if (!seen.has(child.id)) {
        seen.add(child.id);
        weightedChildren.push({ child, weight: 1 });
      }
    }
    if (weightedChildren.length === 0) {
      return { progressPercent: null, rawPercent: null, isUnknown: true, reason: 'زیرهدف هم‌راستا ثبت نشده' };
    }
    let wSum = 0;
    let pSum = 0;
    let rawSum = 0;
    for (const item of weightedChildren) {
      const res = computeGoalProgress({
        goal: item.child,
        keyResults,
        milestones,
        allGoals,
        alignments,
        visitedGoalIds: visited,
      });
      if (res.progressPercent !== null) {
        wSum += item.weight;
        pSum += res.progressPercent * item.weight;
        rawSum += (res.rawPercent ?? res.progressPercent) * item.weight;
      }
    }
    if (wSum <= 0) {
      return { progressPercent: null, rawPercent: null, isUnknown: true, reason: 'پیشرفت زیرهدف‌ها نامشخص است' };
    }
    return {
      progressPercent: Math.round((pSum / wSum) * 10) / 10,
      rawPercent: Math.round((rawSum / wSum) * 10) / 10,
      isUnknown: false,
    };
  }

  // Default: weighted_key_results
  const activeKrs = keyResults.filter(
    (kr) => kr.objectiveGoalId === goal.id && kr.status !== 'cancelled'
  );
  if (activeKrs.length === 0) {
    return { progressPercent: null, rawPercent: null, isUnknown: true, reason: 'نتیجه کلیدی فعالی تعریف نشده' };
  }

  let totalWeight = 0;
  let weightedPct = 0;
  let weightedRaw = 0;
  let measuredCount = 0;

  for (const kr of activeKrs) {
    const w = Math.max(0, kr.weight);
    if (w <= 0) continue;
    const krRes = computeKeyResultProgress(kr);
    if (krRes.progressPercent !== null) {
      measuredCount += 1;
      totalWeight += w;
      weightedPct += krRes.progressPercent * w;
      weightedRaw += (krRes.rawPercent ?? krRes.progressPercent) * w;
    } else if (kr.missingAsZero) {
      totalWeight += w;
    }
  }

  if (measuredCount === 0 || totalWeight <= 0) {
    return {
      progressPercent: null,
      rawPercent: null,
      isUnknown: true,
      reason: 'هیچ اندازه‌گیری معتبری برای نتایج کلیدی ثبت نشده است',
    };
  }

  const pct = Math.round((weightedPct / totalWeight) * 10) / 10;
  const raw = Math.round((weightedRaw / totalWeight) * 10) / 10;
  return { progressPercent: pct, rawPercent: raw, isUnknown: false };
}

/**
 * Derived Goal Health evaluation (strictly decoupled from GoalLifecycleStatus).
 */
export function evaluateGoalHealth(params: {
  goal: Goal;
  progress: ProgressCalcResult;
  checkIns: GoalCheckIn[];
  milestones: GoalMilestone[];
  allGoals: Goal[];
  alignments: GoalAlignment[];
  nowDate: string;
  settings?: Partial<GoalSettings>;
}): { health: GoalHealthStatus; expectedPercent: number | null; reasons: string[]; staleCheckIn: boolean } {
  const { goal, progress, checkIns, milestones, allGoals, alignments, nowDate, settings } = params;
  const atRiskLag = settings?.atRiskLagThresholdPercent ?? 15;
  const offTrackLag = settings?.offTrackLagThresholdPercent ?? 30;
  const missedThreshold = settings?.missedCheckInsForAtRisk ?? 1;

  if (goal.status === 'completed') {
    return { health: 'completed', expectedPercent: 100, reasons: ['هدف به‌صورت رسمی تکمیل شده است'], staleCheckIn: false };
  }
  if (goal.status === 'draft' || goal.status === 'planned') {
    return { health: 'unknown', expectedPercent: 0, reasons: ['هدف هنوز فعال نشده است'], staleCheckIn: false };
  }
  if (goal.status === 'cancelled' || goal.status === 'archived') {
    return { health: 'unknown', expectedPercent: null, reasons: ['وضعیت چرخه حیات غیرفعال است'], staleCheckIn: false };
  }
  if (progress.isUnknown || progress.progressPercent === null) {
    return {
      health: 'unknown',
      expectedPercent: null,
      reasons: [progress.reason ?? 'داده پیشرفت کافی برای ارزیابی سلامت موجود نیست'],
      staleCheckIn: false,
    };
  }

  const totalSpan = Math.max(1, diffIsoDays(goal.startsAt, goal.targetAt));
  const elapsed = Math.max(0, Math.min(totalSpan, diffIsoDays(goal.startsAt, nowDate)));
  const expectedPercent = Math.round((elapsed / totalSpan) * 1000) / 10;
  const lag = expectedPercent - progress.progressPercent;

  const reasons: string[] = [];
  let severity = 0; // 0=on_track, 1=at_risk, 2=off_track

  if (lag >= offTrackLag) {
    severity = Math.max(severity, 2);
    reasons.push(`عقب‌ماندگی ${Math.round(lag)}٪ نسبت به برنامه زمانی (${Math.round(expectedPercent)}٪ مورد انتظار)`);
  } else if (lag >= atRiskLag) {
    severity = Math.max(severity, 1);
    reasons.push(`عقب‌ماندگی ${Math.round(lag)}٪ از پیشرفت مورد انتظار`);
  }

  // Overdue deadline while not completed
  if (diffIsoDays(goal.targetAt, nowDate) > 0 && progress.progressPercent < 100) {
    severity = Math.max(severity, 2);
    reasons.push('سررسید هدف گذشته اما تکمیل نشده است');
  }

  // Check-ins & confidence & blockers
  const goalCheckIns = checkIns.filter((c) => c.goalId === goal.id);
  const missedCount = goalCheckIns.filter(
    (c) => c.status === 'missed' || (c.status === 'scheduled' && diffIsoDays(c.scheduledAt, nowDate) > 0)
  ).length;
  if (missedCount >= missedThreshold) {
    severity = Math.max(severity, 1);
    reasons.push(`${missedCount} چک‌این عقب‌افتاده یا ثبت‌نشده`);
  }

  const latestCompletedCi = [...goalCheckIns]
    .filter((c) => c.status === 'completed')
    .sort((a, b) => (b.completedAt ?? b.scheduledAt).localeCompare(a.completedAt ?? a.scheduledAt))[0];
  if (latestCompletedCi) {
    if (latestCompletedCi.confidenceLevel === 'low') {
      severity = Math.max(severity, 2);
      reasons.push('سطح اطمینان در آخرین چک‌این پایین ثبت شده است');
    } else if (latestCompletedCi.confidenceLevel === 'medium' && latestCompletedCi.blockers.trim().length > 0) {
      severity = Math.max(severity, 1);
      reasons.push('مانع فعال در آخرین چک‌این گزارش شده است');
    }
  }

  // Overdue milestones
  const overdueMs = milestones.filter(
    (m) => m.goalId === goal.id && m.status !== 'completed' && diffIsoDays(m.targetAt, nowDate) > 0
  );
  if (overdueMs.length > 0) {
    severity = Math.max(severity, 1);
    reasons.push(`${overdueMs.length} نقطه عطف دارای تأخیر`);
  }

  // Blocked dependencies (goal depends_on another goal that is not completed and overdue/paused/cancelled)
  const depLinks = alignments.filter(
    (a) => !a.archivedAt && a.sourceGoalId === goal.id && a.alignmentType === 'depends_on'
  );
  for (const dep of depLinks) {
    const targetG = allGoals.find((g) => g.id === dep.targetGoalId);
    if (targetG && (targetG.status === 'paused' || targetG.status === 'cancelled' || targetG.status === 'not_achieved')) {
      severity = Math.max(severity, 1);
      reasons.push(`وابستگی مسدودشده به هدف «${targetG.title}»`);
    }
  }

  if (severity === 0) {
    reasons.push('پیشرفت هماهنگ با برنامه زمانی و بدون مانع بحرانی');
  }

  const health: GoalHealthStatus = severity === 2 ? 'off_track' : severity === 1 ? 'at_risk' : 'on_track';
  return { health, expectedPercent, reasons, staleCheckIn: missedCount >= missedThreshold };
}

/* ==================== 2. CYCLE PREVENTION (HIERARCHY, DEPENDENCIES, MILESTONES) ==================== */

/**
 * Prevents cyclic parent relationships (sourceId -> parent targetId) and cyclic depends_on graphs.
 */
export function wouldCreateGoalCycle(params: {
  goals: Goal[];
  alignments: GoalAlignment[];
  sourceGoalId: string;
  targetGoalId: string;
  edgeKind: 'parent' | 'depends_on';
}): boolean {
  const { goals, alignments, sourceGoalId, targetGoalId, edgeKind } = params;
  if (sourceGoalId === targetGoalId) return true;

  // Build directed adjacency list: node -> outgoing neighbors
  const adj = new Map<string, string[]>();
  const addEdge = (u: string, v: string) => {
    const list = adj.get(u) ?? [];
    list.push(v);
    adj.set(u, list);
  };

  if (edgeKind === 'parent') {
    for (const g of goals) {
      if (g.parentGoalId) addEdge(g.id, g.parentGoalId);
    }
    for (const a of alignments) {
      if (!a.archivedAt && a.alignmentType === 'parent_child') {
        addEdge(a.sourceGoalId, a.targetGoalId);
      }
    }
  } else {
    for (const a of alignments) {
      if (!a.archivedAt && a.alignmentType === 'depends_on') {
        addEdge(a.sourceGoalId, a.targetGoalId);
      }
    }
  }

  // Adding sourceGoalId -> targetGoalId creates a cycle iff targetGoalId can already reach sourceGoalId
  const stack = [targetGoalId];
  const visited = new Set<string>();
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === sourceGoalId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const next of adj.get(curr) ?? []) {
      stack.push(next);
    }
  }
  return false;
}

export function wouldCreateMilestoneCycle(
  milestones: GoalMilestone[],
  milestoneId: string,
  dependsOnId: string
): boolean {
  if (milestoneId === dependsOnId) return true;
  const map = new Map<string, string[]>();
  for (const m of milestones) {
    map.set(m.id, m.dependsOnMilestoneIds ?? []);
  }
  const stack = [dependsOnId];
  const visited = new Set<string>();
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === milestoneId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const dep of map.get(curr) ?? []) {
      stack.push(dep);
    }
  }
  return false;
}

/* ==================== 3. OKR CYCLE FINALIZATION SNAPSHOT ==================== */

export function buildOKRCycleFinalSnapshot(params: {
  cycle: OKRCycle;
  goals: Goal[];
  keyResults: KeyResult[];
  milestones: GoalMilestone[];
  checkIns: GoalCheckIn[];
  alignments: GoalAlignment[];
  nowDate: string;
}): { finalWeightedScore: number | null; snapshot: OKRCycleGoalSnapshot[] } {
  const { cycle, goals, keyResults, milestones, checkIns, alignments, nowDate } = params;
  const cycleGoals = goals.filter(
    (g) => g.cycleId === cycle.id && g.status !== 'cancelled' && g.status !== 'draft'
  );

  const snapshot: OKRCycleGoalSnapshot[] = [];
  let sumScore = 0;
  let counted = 0;

  for (const g of cycleGoals) {
    const prog = computeGoalProgress({
      goal: g,
      keyResults,
      milestones,
      allGoals: goals,
      alignments,
    });
    const h = evaluateGoalHealth({
      goal: g,
      progress: prog,
      checkIns,
      milestones,
      allGoals: goals,
      alignments,
      nowDate,
    });
    const gKrs = keyResults.filter((kr) => kr.objectiveGoalId === g.id);
    snapshot.push({
      goalId: g.id,
      goalCode: g.goalCode,
      title: g.title,
      finalProgressPercent: prog.progressPercent,
      finalRawPercent: prog.rawPercent,
      finalHealth: h.health,
      keyResults: gKrs.map((kr) => ({
        keyResultId: kr.id,
        keyResultCode: kr.keyResultCode,
        title: kr.title,
        startValue: kr.startValue,
        targetValue: kr.targetValue,
        finalValue: kr.currentValue,
        weight: kr.weight,
        progressPercent: computeKeyResultProgress(kr).progressPercent,
      })),
    });

    if (prog.progressPercent !== null) {
      sumScore += prog.progressPercent;
      counted += 1;
    }
  }

  return {
    finalWeightedScore: counted > 0 ? Math.round((sumScore / counted) * 10) / 10 : null,
    snapshot,
  };
}

/* ==================== 4. AUTHORITATIVE CROSS-MODULE DERIVED KEY RESULT METRICS ==================== */

export interface DerivedSourceEvaluation {
  available: boolean;
  value: number | null;
  sourceEventKey: string;
  explanation: string;
}

/**
 * Computes authoritative derived Key Result metrics from TADBIR source modules.
 * - CRM owns Leads & Opportunities (opportunity expected amount is NEVER Finance revenue).
 * - Finance owns posted ledger revenue.
 * - Surveys owns anonymous aggregated satisfaction (never reveals individual respondents).
 * - Habits enforces strict owner/sharing privacy before reading tracked minutes/quantities.
 */
export function computeDerivedKeyResultFromSource(params: {
  kr: KeyResult;
  repo: EngagementRepositoryState;
  viewerUserId: string;
  viewerRole: string;
}): DerivedSourceEvaluation {
  const { kr, repo, viewerUserId, viewerRole } = params;
  const wsId = kr.workspaceId;

  if (kr.measurementSource === 'crm_qualified_leads') {
    const qualified = (repo.crmLeads ?? []).filter(
      (l) => l.workspaceId === wsId && (l.status === 'qualified' || l.status === 'converted')
    );
    const ids = qualified.map((l) => l.id).sort().join(',');
    return {
      available: true,
      value: qualified.length,
      sourceEventKey: `crm_qualified_leads::${wsId}::${ids}`,
      explanation: `${qualified.length} سرنخ واجد شرایط/تبدیل‌شده در CRM`,
    };
  }

  if (kr.measurementSource === 'crm_opportunities_won') {
    const won = (repo.crmOpportunities ?? []).filter(
      (o) => o.workspaceId === wsId && o.status === 'won'
    );
    const ids = won.map((o) => o.id).sort().join(',');
    return {
      available: true,
      value: won.length,
      sourceEventKey: `crm_opportunities_won::${wsId}::${ids}`,
      explanation: `${won.length} فرصت فروش برنده‌شده در CRM`,
    };
  }

  if (kr.measurementSource === 'finance_posted_revenue') {
    // Strictly confirmed ledger revenue (Finance is authoritative — NOT CRM opportunity amounts)
    const postedIncomes = (repo.financeIncomeRecords ?? []).filter(
      (r) => r.workspaceId === wsId && r.status === 'confirmed'
    );
    const total = postedIncomes.reduce((acc, r) => acc + (r.amountToman || 0), 0);
    const ids = postedIncomes.map((r) => `${r.id}:${r.amountToman}`).sort().join(',');
    return {
      available: postedIncomes.length > 0,
      value: postedIncomes.length > 0 ? total : null,
      sourceEventKey: `finance_posted_revenue::${wsId}::${ids}`,
      explanation:
        postedIncomes.length > 0
          ? `درآمد تأییدشده در مالی: ${total.toLocaleString('en-US')} تومان (${postedIncomes.length} سند)`
          : 'سند درآمد تأییدشده‌ای در ماژول مالی این فضا موجود نیست',
    };
  }

  if (kr.measurementSource === 'projects_tasks_completed') {
    const tasks = (repo.pmTasks ?? []).filter(
      (t) =>
        t.workspaceId === wsId &&
        (!kr.sourceRefId || t.projectId === kr.sourceRefId)
    );
    if (tasks.length === 0) {
      return {
        available: false,
        value: null,
        sourceEventKey: `pm_tasks::${wsId}::none`,
        explanation: 'وظیفه‌ای برای پروژه مرتبط یافت نشد',
      };
    }
    const done = tasks.filter((t) => t.status === 'done');
    const val =
      kr.metricType === 'percentage'
        ? Math.round((done.length / tasks.length) * 1000) / 10
        : done.length;
    const ids = done.map((t) => t.id).sort().join(',');
    return {
      available: true,
      value: val,
      sourceEventKey: `pm_tasks::${wsId}::${kr.sourceRefId ?? 'all'}::${ids}`,
      explanation: `${done.length} از ${tasks.length} وظیفه تکمیل‌شده در ماژول پروژه‌ها و وظایف`,
    };
  }

  if (kr.measurementSource === 'surveys_satisfaction_avg') {
    const responses = (repo.surveyResponses ?? []).filter(
      (r) =>
        r.workspaceId === wsId &&
        r.status === 'submitted' &&
        (!kr.sourceRefId || r.surveyId === kr.sourceRefId)
    );
    const scores: number[] = [];
    for (const r of responses) {
      const sat = r.answers?.sq_satisfaction ?? r.answers?.asq_sat;
      if (typeof sat === 'number' && !Number.isNaN(sat)) {
        scores.push((sat / 5) * 100);
      }
    }
    if (scores.length === 0) {
      return {
        available: false,
        value: null,
        sourceEventKey: `survey_sat::${wsId}::none`,
        explanation: 'پاسخ نظرسنجی معتبر برای محاسبه میانگین رضایت موجود نیست',
      };
    }
    const avg = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
    return {
      available: true,
      value: avg,
      sourceEventKey: `survey_sat::${wsId}::${kr.sourceRefId ?? 'all'}::n=${scores.length}::avg=${avg}`,
      explanation: `میانگین تجمیعی ناشناس رضایت از ${scores.length} پاسخ (${avg}٪)`,
    };
  }

  if (kr.measurementSource === 'hrm_training_hours') {
    const trainings = (repo.hrmTrainings ?? []).filter(
      (t) => t.workspaceId === wsId && t.status === 'completed'
    );
    const completedCount = trainings.length;
    return {
      available: completedCount > 0,
      value: completedCount > 0 ? completedCount : null,
      sourceEventKey: `hrm_training::${wsId}::${trainings.map((t) => t.id).sort().join(',')}`,
      explanation:
        completedCount > 0
          ? `${completedCount} دوره آموزشی تکمیل‌شده در HRM`
          : 'دوره آموزشی تکمیل‌شده‌ای در HRM ثبت نشده است',
    };
  }

  if (kr.measurementSource === 'events_attendance_count') {
    const checked = (repo.eventAttendances ?? []).filter(
      (a) => a.workspaceId === wsId && a.status === 'checked_in'
    );
    return {
      available: true,
      value: checked.length,
      sourceEventKey: `events_att::${wsId}::${checked.map((a) => a.id).sort().join(',')}`,
      explanation: `${checked.length} حضور تأییدشده در رویدادها`,
    };
  }

  if (kr.measurementSource === 'challenges_completions') {
    const parts = (repo.challengeParticipations ?? []).filter(
      (p) => p.workspaceId === wsId && p.status === 'completed'
    );
    return {
      available: true,
      value: parts.length,
      sourceEventKey: `challenges_done::${wsId}::${parts.map((p) => p.id).sort().join(',')}`,
      explanation: `${parts.length} مشارکت تکمیل‌شده در چالش‌ها`,
    };
  }

  if (kr.measurementSource === 'habits_tracked_total') {
    // Must have an explicit GoalHabitLink with contributionRule targeting this KR
    const link = (repo.ghGoalHabitLinks ?? []).find(
      (l) =>
        l.workspaceId === wsId &&
        l.goalId === kr.objectiveGoalId &&
        l.contributionRule?.targetKeyResultId === kr.id &&
        (!kr.sourceRefId || l.habitId === kr.sourceRefId)
    );
    if (!link || !link.contributionRule) {
      return {
        available: false,
        value: null,
        sourceEventKey: `habit_kr::${kr.id}::unlinked`,
        explanation: 'قاعده مشارکت عادت برای این نتیجه کلیدی فعال نیست (پیوند صرفاً زمینه‌ای است)',
      };
    }
    const habit = (repo.ghHabits ?? []).find((h) => h.id === link.habitId);
    if (!habit) {
      return {
        available: false,
        value: null,
        sourceEventKey: `habit_kr::${kr.id}::missing`,
        explanation: 'عادت مرجع یافت نشد',
      };
    }
    // Enforce strict privacy: private habit cannot be aggregated by an unauthorized user
    const canAccess = canUserAccessHabitSummary(habit, viewerUserId, viewerRole) || link.contributionRule.authorizedByHabitOwner;
    if (!canAccess) {
      return {
        available: false,
        value: null,
        sourceEventKey: `habit_kr::${kr.id}::forbidden`,
        explanation: 'دسترسی مجاز به داده‌های این عادت خصوصی وجود ندارد',
      };
    }
    const activeEntries = getActiveHabitEntries(repo.ghHabitTrackingEntries ?? [], habit.id);
    const mode = link.contributionRule.aggregationMode;
    let val = 0;
    if (mode === 'sum_duration_hours') {
      const totalMins = activeEntries
        .filter((e) => e.completionStatus === 'completed' || e.completionStatus === 'partial')
        .reduce((acc, e) => acc + e.measurementValue, 0);
      val = Math.round((totalMins / 60) * 100) / 100;
    } else if (mode === 'sum_quantity') {
      val = activeEntries
        .filter((e) => e.completionStatus === 'completed' || e.completionStatus === 'partial')
        .reduce((acc, e) => acc + e.measurementValue, 0);
    } else {
      val = activeEntries.filter(
        (e) => e.completionStatus === 'completed' || e.completionStatus === 'avoided_confirmed'
      ).length;
    }
    const entrySig = activeEntries
      .map((e) => `${e.id}:${e.measurementValue}:${e.completionStatus}`)
      .sort()
      .join('|');
    return {
      available: activeEntries.length > 0,
      value: activeEntries.length > 0 ? val : null,
      sourceEventKey: `habit_kr::${habit.id}::${mode}::${entrySig}`,
      explanation: `تجمیع از عادت «${habit.title}»: ${val} ${kr.unit} (${activeEntries.length} ثبت فعال)`,
    };
  }

  return {
    available: false,
    value: null,
    sourceEventKey: `manual::${kr.id}`,
    explanation: 'منبع اندازه‌گیری دستی است',
  };
}

/**
 * Checks whether a sourceEventKey has already been recorded for this Key Result to prevent double counting.
 */
export function isDuplicateProgressSourceEvent(
  entries: GoalProgressEntry[],
  keyResultId: string,
  sourceEventKey: string
): boolean {
  return entries.some(
    (e) => e.keyResultId === keyResultId && e.sourceEventKey === sourceEventKey
  );
}

/* ==================== 5. HABITS PRIVACY ENGINE ==================== */

/**
 * Personal Habits are STRICTLY PRIVATE by default.
 * Workspace admins, org owners, and HRM managers do NOT automatically gain access to private habits!
 */
export function canUserViewHabitDetail(habit: Habit, viewerUserId: string): boolean {
  return habit.ownerUserId === viewerUserId;
}

export function canUserAccessHabitSummary(
  habit: Habit,
  viewerUserId: string,
  _viewerRole?: string
): boolean {
  if (habit.ownerUserId === viewerUserId) return true;
  if (habit.visibility === 'private') return false;
  if (habit.visibility === 'shared_summary') {
    return habit.sharedWithUserIds.includes(viewerUserId);
  }
  if (habit.visibility === 'team_goal_linked') {
    return habit.sharedWithUserIds.includes(viewerUserId) || habit.sharedWithUserIds.includes('*workspace*');
  }
  return false;
}

/* ==================== 6. HABIT SCHEDULE VERSIONING & BOUNDED OCCURRENCES ==================== */

/** Returns only non-superseded active tracking entries (preserving full correction audit trail) */
export function getActiveHabitEntries(
  allEntries: HabitTrackingEntry[],
  habitId: string
): HabitTrackingEntry[] {
  return allEntries.filter((e) => e.habitId === habitId && !e.supersededByEntryId);
}

export function resolveScheduleVersionForDate(
  versions: HabitScheduleVersion[],
  habitId: string,
  ymd: string
): HabitScheduleVersion | null {
  const list = versions
    .filter((v) => v.habitId === habitId)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  for (let i = list.length - 1; i >= 0; i--) {
    const v = list[i];
    if (ymd >= v.effectiveFrom && (!v.effectiveTo || ymd <= v.effectiveTo)) {
      return v;
    }
  }
  return null;
}

function findExceptionForPeriod(
  exceptions: HabitScheduleException[],
  habitId: string,
  periodKey: string,
  dateYmd: string
): HabitScheduleException | null {
  return (
    exceptions.find((ex) => {
      if (ex.habitId !== habitId) return false;
      if (ex.affectedDateOrPeriod === periodKey || ex.affectedDateOrPeriod === dateYmd) return true;
      if (ex.endDate && dateYmd >= ex.affectedDateOrPeriod && dateYmd <= ex.endDate) return true;
      return false;
    }) ?? null
  );
}

function evaluateEntriesAgainstPolicy(params: {
  habit: Habit;
  version: HabitScheduleVersion;
  entries: HabitTrackingEntry[];
  exception: HabitScheduleException | null;
  periodEndPassed: boolean;
  isFuturePeriod: boolean;
}): {
  status: HabitOccurrenceStatus;
  actualValue: number;
  checklistCompletedCount: number;
  completedAt: string | null;
} {
  const { habit, version, entries, exception, periodEndPassed, isFuturePeriod } = params;

  if (isFuturePeriod) {
    return { status: 'future', actualValue: 0, checklistCompletedCount: 0, completedAt: null };
  }

  if (exception) {
    if (exception.exceptionType === 'planned_pause' || exception.exceptionType === 'temporary_pause') {
      return { status: 'paused', actualValue: 0, checklistCompletedCount: 0, completedAt: null };
    }
    if (exception.exceptionType === 'excused') {
      return { status: 'excused', actualValue: 0, checklistCompletedCount: 0, completedAt: null };
    }
    if (exception.exceptionType === 'skip') {
      return { status: 'skipped', actualValue: 0, checklistCompletedCount: 0, completedAt: null };
    }
  }

  // If user explicitly logged a skip or miss entry
  const explicitSkip = entries.find((e) => e.completionStatus === 'skipped');
  if (explicitSkip && entries.length === 1) {
    return { status: 'skipped', actualValue: 0, checklistCompletedCount: 0, completedAt: null };
  }

  // Compute actual value based on accumulation policy
  const policy = habit.completionPolicy;
  const numericEntries = entries.filter(
    (e) =>
      e.completionStatus !== 'missed' &&
      e.completionStatus !== 'skipped'
  );

  // Flexible weekly quota counts distinct completed/avoided days or accumulated sessions
  if (version.frequency === 'flexible_weekly') {
    const completedSessions = numericEntries.filter((e) => {
      if (habit.measurementType === 'avoidance') return e.completionStatus === 'avoided_confirmed';
      if (habit.measurementType === 'binary') return e.completionStatus === 'completed' || e.measurementValue >= 1;
      return e.measurementValue >= habit.targetValue || e.completionStatus === 'completed';
    });
    const sessionCount = completedSessions.length;
    const latestCompleted = completedSessions.sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
    if (sessionCount >= version.targetOccurrencesPerPeriod) {
      return {
        status: 'completed',
        actualValue: sessionCount,
        checklistCompletedCount: 0,
        completedAt: latestCompleted?.recordedAt ?? null,
      };
    }
    if (sessionCount > 0 || numericEntries.length > 0) {
      return {
        status: periodEndPassed ? 'partial' : 'pending_in_progress',
        actualValue: sessionCount,
        checklistCompletedCount: 0,
        completedAt: null,
      };
    }
    return {
      status: periodEndPassed ? 'missed' : 'pending_in_progress',
      actualValue: 0,
      checklistCompletedCount: 0,
      completedAt: null,
    };
  }

  // Avoidance behavior: MUST NEVER infer success from missing entry!
  if (habit.measurementType === 'avoidance') {
    const relapsed = entries.find((e) => e.completionStatus === 'relapsed');
    if (relapsed) {
      return { status: 'missed', actualValue: 0, checklistCompletedCount: 0, completedAt: null };
    }
    const confirmed = entries.find((e) => e.completionStatus === 'avoided_confirmed' || e.completionStatus === 'completed');
    if (confirmed) {
      return { status: 'completed', actualValue: 1, checklistCompletedCount: 0, completedAt: confirmed.recordedAt };
    }
    return {
      status: periodEndPassed ? 'missed' : 'pending_in_progress',
      actualValue: 0,
      checklistCompletedCount: 0,
      completedAt: null,
    };
  }

  // Checklist measurement
  if (habit.measurementType === 'checklist') {
    const requiredSteps = habit.checklistSteps ?? [];
    const doneSteps = new Set<string>();
    for (const e of numericEntries) {
      for (const s of e.checklistCompletedSteps ?? []) doneSteps.add(s);
    }
    const count = doneSteps.size;
    const latest = numericEntries[numericEntries.length - 1];
    if (requiredSteps.length > 0 && count >= requiredSteps.length) {
      return { status: 'completed', actualValue: count, checklistCompletedCount: count, completedAt: latest?.recordedAt ?? null };
    }
    if (count > 0) {
      return { status: 'partial', actualValue: count, checklistCompletedCount: count, completedAt: null };
    }
    return {
      status: periodEndPassed ? 'missed' : 'pending_in_progress',
      actualValue: 0,
      checklistCompletedCount: 0,
      completedAt: null,
    };
  }

  // Max-limit behavior (success if explicitly recorded value <= targetValue)
  if (habit.measurementType === 'max_limit' || policy.mode === 'max_threshold') {
    if (numericEntries.length === 0) {
      return {
        status: periodEndPassed ? 'missed' : 'pending_in_progress',
        actualValue: 0,
        checklistCompletedCount: 0,
        completedAt: null,
      };
    }
    const total = policy.allowAccumulation
      ? numericEntries.reduce((acc, e) => acc + e.measurementValue, 0)
      : numericEntries[numericEntries.length - 1].measurementValue;
    const latest = numericEntries[numericEntries.length - 1];
    if (total <= habit.targetValue) {
      return { status: 'completed', actualValue: total, checklistCompletedCount: 0, completedAt: latest.recordedAt };
    }
    return { status: 'missed', actualValue: total, checklistCompletedCount: 0, completedAt: null };
  }

  // Binary, Count, Duration, Quantity, Threshold, Custom
  if (numericEntries.length === 0) {
    const explicitMissed = entries.find((e) => e.completionStatus === 'missed');
    if (explicitMissed) {
      return { status: 'missed', actualValue: 0, checklistCompletedCount: 0, completedAt: null };
    }
    return {
      status: periodEndPassed ? 'missed' : 'pending_in_progress',
      actualValue: 0,
      checklistCompletedCount: 0,
      completedAt: null,
    };
  }

  const total = policy.allowAccumulation
    ? numericEntries.reduce((acc, e) => acc + e.measurementValue, 0)
    : numericEntries[numericEntries.length - 1].measurementValue;
  const latest = [...numericEntries].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];

  const target = habit.measurementType === 'binary' ? 1 : Math.max(0.0001, habit.targetValue);
  const met =
    policy.mode === 'exact_target'
      ? total === target
      : total >= target;

  if (met) {
    return { status: 'completed', actualValue: total, checklistCompletedCount: 0, completedAt: latest?.recordedAt ?? null };
  }
  if (total > 0) {
    return { status: 'partial', actualValue: total, checklistCompletedCount: 0, completedAt: null };
  }
  return {
    status: periodEndPassed ? 'missed' : 'pending_in_progress',
    actualValue: 0,
    checklistCompletedCount: 0,
    completedAt: null,
  };
}

/**
 * Bounded deterministic occurrence expansion honoring schedule version history!
 * - Draft habits generate ZERO scheduled obligations.
 * - Schedule changes preserve old occurrences under the old scheduleVersionId.
 * - Stable occurrenceKey: `${habit.id}::${periodKey}` prevents duplication across browser refreshes.
 */
export function expandHabitOccurrences(params: {
  habit: Habit;
  scheduleVersions: HabitScheduleVersion[];
  exceptions: HabitScheduleException[];
  trackingEntries: HabitTrackingEntry[];
  rangeStart: string; // YYYY-MM-DD
  rangeEnd: string; // YYYY-MM-DD
  nowDate: string; // YYYY-MM-DD local date
}): HabitOccurrence[] {
  const { habit, scheduleVersions, exceptions, trackingEntries, rangeStart, rangeEnd, nowDate } = params;
  if (habit.status === 'draft') return [];

  const activeEntries = getActiveHabitEntries(trackingEntries, habit.id);
  const start = rangeStart < habit.startDate ? habit.startDate : rangeStart;
  const end = habit.endDate && rangeEnd > habit.endDate ? habit.endDate : rangeEnd;
  if (start > end) return [];

  // Hard safety bound (max 400 days per expansion call)
  const totalDays = Math.min(400, diffIsoDays(start, end) + 1);
  const occurrences: HabitOccurrence[] = [];
  const emittedKeys = new Set<string>();

  for (let i = 0; i < totalDays; i++) {
    const dayYmd = addIsoDays(start, i);
    const version = resolveScheduleVersionForDate(scheduleVersions, habit.id, dayYmd);
    if (!version) continue;

    if (version.frequency === 'flexible_weekly') {
      const weekStart = getWeekStartYmd(dayYmd, version.weekStartsOn);
      const weekEnd = addIsoDays(weekStart, 6);
      const periodKey = `W:${weekStart}`;
      const occKey = `${habit.id}::${periodKey}`;
      if (emittedKeys.has(occKey)) continue;
      emittedKeys.add(occKey);

      const entriesForWeek = activeEntries.filter(
        (e) =>
          e.occurrenceKey === occKey ||
          (e.effectiveDate >= weekStart && e.effectiveDate <= weekEnd)
      );
      const ex = findExceptionForPeriod(exceptions, habit.id, periodKey, weekStart);
      const isFuturePeriod = weekStart > nowDate;
      const periodEndPassed = weekEnd < nowDate;
      const ev = evaluateEntriesAgainstPolicy({
        habit,
        version,
        entries: entriesForWeek,
        exception: ex,
        periodEndPassed,
        isFuturePeriod,
      });

      occurrences.push({
        habitId: habit.id,
        occurrenceKey: occKey,
        periodKey,
        scheduledDate: weekStart,
        periodEndDate: weekEnd,
        timezone: version.timezone,
        scheduleVersionId: version.id,
        status: ev.status,
        targetValue: version.targetOccurrencesPerPeriod,
        actualValue: ev.actualValue,
        entriesCount: entriesForWeek.length,
        completedAt: ev.completedAt,
        exceptionType: ex?.exceptionType ?? null,
      });
      continue;
    }

    if (version.frequency === 'monthly') {
      const dt = parseIsoYmd(dayYmd);
      const desiredDay = Math.min(
        version.monthDay ?? 1,
        getMonthLastDay(dt.getUTCFullYear(), dt.getUTCMonth() + 1)
      );
      if (dt.getUTCDate() !== desiredDay) continue;
    } else if (version.frequency === 'specific_weekdays') {
      const wd = getWeekdayUtc(dayYmd);
      if (!version.weekdays.includes(wd)) continue;
    } else if (version.frequency === 'every_n_days') {
      const diff = diffIsoDays(version.effectiveFrom, dayYmd);
      const step = Math.max(1, version.interval || 2);
      if (diff < 0 || diff % step !== 0) continue;
    }

    // Daily, Specific Weekdays, Every N Days, Monthly single-day occurrence
    const periodKey = dayYmd;
    const occKey = `${habit.id}::${periodKey}`;
    if (emittedKeys.has(occKey)) continue;
    emittedKeys.add(occKey);

    const entriesForDay = activeEntries.filter(
      (e) => e.occurrenceKey === occKey || e.effectiveDate === dayYmd
    );
    const ex = findExceptionForPeriod(exceptions, habit.id, periodKey, dayYmd);
    const isFuturePeriod = dayYmd > nowDate;
    const periodEndPassed = dayYmd < nowDate;
    const ev = evaluateEntriesAgainstPolicy({
      habit,
      version,
      entries: entriesForDay,
      exception: ex,
      periodEndPassed,
      isFuturePeriod,
    });

    occurrences.push({
      habitId: habit.id,
      occurrenceKey: occKey,
      periodKey,
      scheduledDate: dayYmd,
      periodEndDate: dayYmd,
      timezone: version.timezone,
      scheduleVersionId: version.id,
      status: ev.status,
      targetValue: habit.measurementType === 'checklist' ? (habit.checklistSteps?.length ?? 1) : habit.targetValue,
      actualValue: ev.actualValue,
      checklistCompletedCount: ev.checklistCompletedCount,
      entriesCount: entriesForDay.length,
      completedAt: ev.completedAt,
      exceptionType: ex?.exceptionType ?? null,
    });
  }

  return occurrences;
}

/* ==================== 7. DETERMINISTIC STREAK & CONSISTENCY ENGINE ==================== */

export interface StreakHistoryPeriod {
  startDate: string;
  endDate: string;
  length: number;
  broken: boolean;
}

export interface HabitStreakSummary {
  currentStreak: number;
  longestStreak: number;
  currentStreakStart: string | null;
  currentStreakEnd: string | null;
  brokenStreaksCount: number;
  historicalPeriods: StreakHistoryPeriod[];
}

/**
 * Evaluates streaks strictly over ELIGIBLE SCHEDULED PERIODS (never raw calendar days).
 * - In-progress current period (`pending_in_progress` or partial before deadline) does NOT break an active streak!
 * - Paused / Excused periods obey explicit completionPolicy (`pausedPreservesStreak` / `excusedPreservesStreak`).
 * - Retroactive corrections deterministically recompute exact streaks.
 */
export function computeHabitStreak(
  occurrences: HabitOccurrence[],
  habit: Habit,
  nowDate: string
): HabitStreakSummary {
  const ordered = [...occurrences]
    .filter((o) => o.status !== 'future' && o.scheduledDate <= nowDate)
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));

  const policy = habit.completionPolicy;
  const historicalPeriods: StreakHistoryPeriod[] = [];
  let runningLen = 0;
  let runningStart: string | null = null;
  let runningEnd: string | null = null;
  let consecutiveGraceUsed = 0;

  for (const occ of ordered) {
    const isCurrentUnfinished =
      occ.periodEndDate >= nowDate &&
      (occ.status === 'pending_in_progress' || occ.status === 'partial');

    if (isCurrentUnfinished) {
      // Current period is still open — NEVER prematurely break streak!
      continue;
    }

    if (occ.status === 'completed') {
      if (runningLen === 0) runningStart = occ.scheduledDate;
      runningLen += 1;
      runningEnd = occ.periodEndDate;
      consecutiveGraceUsed = 0;
      continue;
    }

    if (
      (occ.status === 'paused' && policy.pausedPreservesStreak) ||
      (occ.status === 'excused' && policy.excusedPreservesStreak)
    ) {
      // Preserves streak without incrementing count
      continue;
    }

    // Missed, skipped, or partial after deadline
    if (consecutiveGraceUsed < (policy.graceMissedPeriods ?? 0) && runningLen > 0) {
      consecutiveGraceUsed += 1;
      continue;
    }

    if (runningLen > 0 && runningStart && runningEnd) {
      historicalPeriods.push({
        startDate: runningStart,
        endDate: runningEnd,
        length: runningLen,
        broken: true,
      });
    }
    runningLen = 0;
    runningStart = null;
    runningEnd = null;
    consecutiveGraceUsed = 0;
  }

  if (runningLen > 0 && runningStart && runningEnd) {
    historicalPeriods.push({
      startDate: runningStart,
      endDate: runningEnd,
      length: runningLen,
      broken: false,
    });
  }

  const longestStreak = historicalPeriods.reduce((max, p) => Math.max(max, p.length), 0);
  const brokenStreaksCount = historicalPeriods.filter((p) => p.broken).length;

  return {
    currentStreak: runningLen,
    longestStreak,
    currentStreakStart: runningLen > 0 ? runningStart : null,
    currentStreakEnd: runningLen > 0 ? runningEnd : null,
    brokenStreaksCount,
    historicalPeriods,
  };
}

export interface HabitAnalyticsSummary {
  completionRatePercent: number | null; // null if 0 evaluated eligible periods
  successfulEligiblePeriods: number;
  missedEligiblePeriods: number;
  partialPeriods: number;
  pausedOrExcusedPeriods: number;
  totalEvaluatedEligiblePeriods: number;
  totalTrackedDurationMinutes: number;
  totalTrackedQuantity: number;
  streak: HabitStreakSummary;
}

/**
 * Calculates accurate eligible-period completion rate excluding future & in-progress periods.
 */
export function computeHabitAnalytics(params: {
  habit: Habit;
  occurrences: HabitOccurrence[];
  entries: HabitTrackingEntry[];
  nowDate: string;
}): HabitAnalyticsSummary {
  const { habit, occurrences, entries, nowDate } = params;
  const activeEntries = getActiveHabitEntries(entries, habit.id);

  let successful = 0;
  let missed = 0;
  let partial = 0;
  let pausedOrExcused = 0;

  for (const occ of occurrences) {
    if (occ.status === 'future') continue;
    // Exclude unfinished current period from denominator unless already completed!
    if (occ.periodEndDate >= nowDate && occ.status === 'pending_in_progress') continue;

    if (occ.status === 'completed') {
      successful += 1;
    } else if (occ.status === 'paused' || occ.status === 'excused') {
      pausedOrExcused += 1;
    } else if (occ.status === 'partial') {
      partial += 1;
    } else if (occ.status === 'missed' || occ.status === 'skipped') {
      missed += 1;
    }
  }

  const totalEvaluated = successful + missed + partial;
  const completionRatePercent =
    totalEvaluated > 0 ? Math.round((successful / totalEvaluated) * 1000) / 10 : null;

  const totalTrackedDurationMinutes =
    habit.measurementType === 'duration'
      ? activeEntries
          .filter((e) => e.completionStatus === 'completed' || e.completionStatus === 'partial')
          .reduce((acc, e) => acc + e.measurementValue, 0)
      : 0;

  const totalTrackedQuantity =
    habit.measurementType === 'quantity' || habit.measurementType === 'count' || habit.measurementType === 'threshold'
      ? activeEntries
          .filter((e) => e.completionStatus === 'completed' || e.completionStatus === 'partial')
          .reduce((acc, e) => acc + e.measurementValue, 0)
      : 0;

  const streak = computeHabitStreak(occurrences, habit, nowDate);

  return {
    completionRatePercent,
    successfulEligiblePeriods: successful,
    missedEligiblePeriods: missed,
    partialPeriods: partial,
    pausedOrExcusedPeriods: pausedOrExcused,
    totalEvaluatedEligiblePeriods: totalEvaluated,
    totalTrackedDurationMinutes,
    totalTrackedQuantity,
    streak,
  };
}

/* ==================== 8. REAL-DATA HABIT ACHIEVEMENTS & IN-APP REMINDERS ==================== */

/**
 * Evaluates achievement definitions against ACTUAL stored tracking data.
 * Never awards one-time achievements twice; updates award status if retroactive correction disqualifies it.
 */
export function evaluateHabitAchievements(params: {
  workspaceId: string;
  ownerUserId: string;
  habits: Habit[];
  occurrencesByHabit: Record<string, HabitOccurrence[]>;
  entries: HabitTrackingEntry[];
  definitions: HabitAchievementDefinition[];
  existingAwards: HabitAchievementAward[];
  nowDate: string;
}): HabitAchievementAward[] {
  const {
    workspaceId,
    ownerUserId,
    habits,
    occurrencesByHabit,
    entries,
    definitions,
    existingAwards,
    nowDate,
  } = params;

  const updatedAwards = [...existingAwards];
  const ownerHabits = habits.filter((h) => h.workspaceId === workspaceId && h.ownerUserId === ownerUserId);

  for (const def of definitions) {
    for (const habit of ownerHabits) {
      const occs = occurrencesByHabit[habit.id] ?? [];
      const analytics = computeHabitAnalytics({ habit, occurrences: occs, entries, nowDate });
      let metricVal = 0;

      if (def.ruleType === 'first_completion') {
        metricVal = analytics.successfulEligiblePeriods >= 1 ? 1 : 0;
      } else if (def.ruleType === 'eligible_periods_count') {
        metricVal = analytics.successfulEligiblePeriods;
      } else if (def.ruleType === 'longest_streak') {
        metricVal = analytics.streak.longestStreak;
      } else if (def.ruleType === 'total_duration_minutes') {
        metricVal = analytics.totalTrackedDurationMinutes;
      } else {
        continue;
      }

      const awardKey = `${def.id}::${habit.id}`;
      const existingIdx = updatedAwards.findIndex((a) => a.awardKey === awardKey);
      const qualifies = metricVal >= def.threshold;

      if (qualifies) {
        if (existingIdx === -1) {
          updatedAwards.push({
            id: `haward-${def.code}-${habit.id}`,
            workspaceId,
            ownerUserId,
            habitId: habit.id,
            definitionId: def.id,
            awardKey,
            earnedAt: nowDate,
            qualifyingValue: metricVal,
            status: 'active',
          });
        } else if (updatedAwards[existingIdx].status === 'revoked_after_correction') {
          updatedAwards[existingIdx] = {
            ...updatedAwards[existingIdx],
            status: 'active',
            qualifyingValue: metricVal,
          };
        }
      } else if (existingIdx !== -1 && updatedAwards[existingIdx].status === 'active') {
        // Re-evaluate after retroactive correction
        updatedAwards[existingIdx] = {
          ...updatedAwards[existingIdx],
          status: 'revoked_after_correction',
          qualifyingValue: metricVal,
        };
      }
    }
  }

  return updatedAwards;
}

export interface DueHabitReminderView {
  reminder: HabitReminder;
  habit: Habit;
  occurrenceKey: string;
  message: string;
}

export function evaluateDueHabitReminders(params: {
  habits: Habit[];
  reminders: HabitReminder[];
  occurrencesByHabit: Record<string, HabitOccurrence[]>;
  nowDate: string;
  nowTime: string; // HH:MM
}): DueHabitReminderView[] {
  const { habits, reminders, occurrencesByHabit, nowDate, nowTime } = params;
  const due: DueHabitReminderView[] = [];

  for (const rem of reminders) {
    if (!rem.enabled) continue;
    const habit = habits.find((h) => h.id === rem.habitId && h.status === 'active');
    if (!habit) continue;
    if (nowTime < rem.reminderTime) continue;

    const occs = occurrencesByHabit[habit.id] ?? [];
    const todayOcc = occs.find(
      (o) => o.scheduledDate <= nowDate && o.periodEndDate >= nowDate
    );
    if (!todayOcc) continue;
    if (todayOcc.status === 'completed' || todayOcc.status === 'paused' || todayOcc.status === 'excused') {
      continue;
    }
    if (
      rem.dismissedOccurrenceKeys.includes(todayOcc.occurrenceKey) ||
      rem.completedOccurrenceKeys.includes(todayOcc.occurrenceKey)
    ) {
      continue;
    }

    due.push({
      reminder: rem,
      habit,
      occurrenceKey: todayOcc.occurrenceKey,
      message: `یادآور عادت «${habit.title}» (${rem.reminderTime}) — دوره جاری هنوز تکمیل نشده است.`,
    });
  }

  return due;
}

/* ==================== 9. GOALS REPORTING ENGINE (100% REAL STORED RECORDS) ==================== */

export interface GoalsReportSummary {
  totalGoals: number;
  activeGoals: number;
  completedGoals: number;
  missedOrOverdueGoals: number;
  averageGoalProgress: number | null;
  weightedOkrScore: number | null;
  keyResultAchievementRate: number | null;
  checkInComplianceRate: number | null;
  overdueCheckInsCount: number;
  milestoneCompletionRate: number | null;
  healthDistribution: Record<GoalHealthStatus, number>;
  cycleComparisons: Array<{
    cycleId: string;
    name: string;
    status: OKRCycle['status'];
    goalsCount: number;
    scorePercent: number | null;
  }>;
}

export function computeGoalsReportSummary(params: {
  goals: Goal[];
  cycles: OKRCycle[];
  keyResults: KeyResult[];
  milestones: GoalMilestone[];
  checkIns: GoalCheckIn[];
  alignments: GoalAlignment[];
  reviews: GoalReview[];
  nowDate: string;
  settings?: GoalSettings;
}): GoalsReportSummary {
  const { goals, cycles, keyResults, milestones, checkIns, alignments, nowDate, settings } = params;
  const nonDraft = goals.filter((g) => g.status !== 'draft' && g.status !== 'cancelled');
  const activeGoals = goals.filter((g) => g.status === 'active').length;
  const completedGoals = goals.filter((g) => g.status === 'completed').length;
  const missedOrOverdueGoals = goals.filter(
    (g) =>
      g.status === 'not_achieved' ||
      (g.status === 'active' && diffIsoDays(g.targetAt, nowDate) > 0)
  ).length;

  const healthDistribution: Record<GoalHealthStatus, number> = {
    on_track: 0,
    at_risk: 0,
    off_track: 0,
    completed: 0,
    unknown: 0,
  };

  let progressSum = 0;
  let progressCount = 0;
  let okrSum = 0;
  let okrCount = 0;

  for (const g of nonDraft) {
    const prog = computeGoalProgress({
      goal: g,
      keyResults,
      milestones,
      allGoals: goals,
      alignments,
    });
    const h = evaluateGoalHealth({
      goal: g,
      progress: prog,
      checkIns,
      milestones,
      allGoals: goals,
      alignments,
      nowDate,
      settings,
    });
    healthDistribution[h.health] += 1;
    if (prog.progressPercent !== null) {
      progressSum += prog.progressPercent;
      progressCount += 1;
      if (g.isOkrObjective) {
        okrSum += prog.progressPercent;
        okrCount += 1;
      }
    }
  }

  const activeKrs = keyResults.filter((kr) => kr.status !== 'cancelled');
  const krPcts = activeKrs
    .map((kr) => computeKeyResultProgress(kr).progressPercent)
    .filter((v): v is number => v !== null);
  const keyResultAchievementRate =
    krPcts.length > 0
      ? Math.round((krPcts.reduce((a, b) => a + b, 0) / krPcts.length) * 10) / 10
      : null;

  const dueCheckIns = checkIns.filter(
    (c) => c.status !== 'cancelled' && c.scheduledAt <= nowDate
  );
  const completedCheckIns = dueCheckIns.filter((c) => c.status === 'completed').length;
  const overdueCheckInsCount = dueCheckIns.filter(
    (c) => c.status === 'missed' || (c.status === 'scheduled' && c.scheduledAt < nowDate)
  ).length;
  const checkInComplianceRate =
    dueCheckIns.length > 0
      ? Math.round((completedCheckIns / dueCheckIns.length) * 1000) / 10
      : null;

  const totalMs = milestones.length;
  const completedMs = milestones.filter((m) => m.status === 'completed').length;
  const milestoneCompletionRate =
    totalMs > 0 ? Math.round((completedMs / totalMs) * 1000) / 10 : null;

  const cycleComparisons = cycles.map((cy) => {
    const cGoals = goals.filter((g) => g.cycleId === cy.id && g.status !== 'cancelled');
    if (cy.status === 'closed' && cy.finalWeightedScore !== null) {
      // Preserve immutable closed cycle final score!
      return {
        cycleId: cy.id,
        name: cy.name,
        status: cy.status,
        goalsCount: cy.closedSnapshot?.length ?? cGoals.length,
        scorePercent: cy.finalWeightedScore,
      };
    }
    const snap = buildOKRCycleFinalSnapshot({
      cycle: cy,
      goals,
      keyResults,
      milestones,
      checkIns,
      alignments,
      nowDate,
    });
    return {
      cycleId: cy.id,
      name: cy.name,
      status: cy.status,
      goalsCount: cGoals.length,
      scorePercent: snap.finalWeightedScore,
    };
  });

  return {
    totalGoals: goals.length,
    activeGoals,
    completedGoals,
    missedOrOverdueGoals,
    averageGoalProgress: progressCount > 0 ? Math.round((progressSum / progressCount) * 10) / 10 : null,
    weightedOkrScore: okrCount > 0 ? Math.round((okrSum / okrCount) * 10) / 10 : null,
    keyResultAchievementRate,
    checkInComplianceRate,
    overdueCheckInsCount,
    milestoneCompletionRate,
    healthDistribution,
    cycleComparisons,
  };
}
