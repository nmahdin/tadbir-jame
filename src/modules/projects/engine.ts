/* ==================== TADBIR Comprehensive — Projects & Tasks Pure Domain Engine ==================== */
/* Deterministic scheduling (CPM), cycle prevention, completion gate, baselines, workload, 4-tier financials, HRM time deduplication */

import type {
  Budget as FinanceBudget,
  BudgetLine as FinanceBudgetLine,
  ProcurementCommitment as FinanceCommitment,
  ExpenseRecord as FinanceExpenseRecord,
  FinancePurchaseInvoice,
  FinanceSalesInvoice,
  SupplierPayment as FinanceSupplierPayment,
} from '../finance/types';
import type { TimesheetEntry } from '../hrm/types';
import type {
  PmBaselineSnapshot,
  PmChangeRequest,
  PmDeliverable,
  PmDependencyType,
  PmIssue,
  PmMilestone,
  PmPhase,
  PmProject,
  PmProjectDependency,
  PmProjectMember,
  PmProjectTemplate,
  PmRecurrenceFrequency,
  PmRisk,
  PmTask,
  PmTaskDependency,
  PmTaskStatus,
  PmTimeEntry,
  ProjectLifecycleStatus,
  ProjectMemberRole,
} from './types';

/* ==================== Date Utilities ==================== */

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function diffDays(startIso: string, endIso: string): number {
  const a = parseIsoDate(startIso).getTime();
  const b = parseIsoDate(endIso).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function addDaysIso(baseIso: string, days: number): string {
  const d = parseIsoDate(baseIso);
  d.setUTCDate(d.getUTCDate() + days);
  return formatIsoDate(d);
}

export function computeNextRecurrenceDate(
  baseIso: string,
  freq: PmRecurrenceFrequency
): string | null {
  if (freq === 'none') return null;
  if (freq === 'daily') return addDaysIso(baseIso, 1);
  if (freq === 'weekly') return addDaysIso(baseIso, 7);
  if (freq === 'biweekly') return addDaysIso(baseIso, 14);
  if (freq === 'monthly') return addDaysIso(baseIso, 30);
  return null;
}

/* ==================== 1. Cycle Prevention (Tasks, Projects, Subtasks) ==================== */

export function wouldCreateTaskDependencyCycle(
  existingDeps: PmTaskDependency[],
  predecessorTaskId: string,
  successorTaskId: string
): boolean {
  if (predecessorTaskId === successorTaskId) return true;
  const adj = new Map<string, string[]>();
  for (const dep of existingDeps) {
    const list = adj.get(dep.predecessorTaskId) ?? [];
    list.push(dep.successorTaskId);
    adj.set(dep.predecessorTaskId, list);
  }
  const predList = adj.get(predecessorTaskId) ?? [];
  predList.push(successorTaskId);
  adj.set(predecessorTaskId, predList);

  // Check if predecessorTaskId is reachable from successorTaskId
  const visited = new Set<string>();
  const stack = [successorTaskId];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === predecessorTaskId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const next of adj.get(curr) ?? []) {
      stack.push(next);
    }
  }
  return false;
}

export function wouldCreateProjectDependencyCycle(
  existingDeps: PmProjectDependency[],
  predecessorProjectId: string,
  successorProjectId: string
): boolean {
  if (predecessorProjectId === successorProjectId) return true;
  const adj = new Map<string, string[]>();
  for (const dep of existingDeps) {
    const list = adj.get(dep.predecessorProjectId) ?? [];
    list.push(dep.successorProjectId);
    adj.set(dep.predecessorProjectId, list);
  }
  const visited = new Set<string>();
  const stack = [successorProjectId];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === predecessorProjectId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const next of adj.get(curr) ?? []) {
      stack.push(next);
    }
  }
  return false;
}

export function wouldCreateSubtaskHierarchyCycle(
  tasks: PmTask[],
  taskId: string,
  proposedParentTaskId: string | null
): boolean {
  if (!proposedParentTaskId) return false;
  if (taskId === proposedParentTaskId) return true;
  const byId = new Map(tasks.map((t) => [t.id, t]));
  let cursor: string | null = proposedParentTaskId;
  const seen = new Set<string>();
  while (cursor) {
    if (cursor === taskId) return true;
    if (seen.has(cursor)) return true;
    seen.add(cursor);
    cursor = byId.get(cursor)?.parentTaskId ?? null;
  }
  return false;
}

/* ==================== 2. Scheduling Engine & Critical Path Method (CPM) ==================== */

export interface CpmTaskScheduleNode {
  taskId: string;
  code: string;
  title: string;
  durationDays: number;
  earlyStartDay: number;
  earlyFinishDay: number;
  lateStartDay: number;
  lateFinishDay: number;
  totalFloatDays: number;
  isCritical: boolean;
  computedStartDate: string;
  computedEndDate: string;
  plannedStartDate: string;
  plannedEndDate: string;
  isOverdue: boolean;
  overdueDays: number;
  hasConstraintConflict: boolean;
}

export interface ProjectScheduleReport {
  projectId: string;
  anchorDate: string;
  totalDurationDays: number;
  computedFinishDate: string;
  plannedEndDate: string;
  scheduleVarianceDays: number; // positive => behind schedule (slippage)
  criticalTaskIds: string[];
  overdueTaskIds: string[];
  nodes: CpmTaskScheduleNode[];
  hasCycleAnomaly: boolean;
}

export function computeProjectScheduleAndCpm(
  project: PmProject,
  tasks: PmTask[],
  dependencies: PmTaskDependency[],
  referenceTodayIso: string
): ProjectScheduleReport {
  const activeTasks = tasks.filter((t) => t.status !== 'cancelled');
  const anchorDate = project.plannedStartDate;
  if (activeTasks.length === 0) {
    return {
      projectId: project.id,
      anchorDate,
      totalDurationDays: Math.max(1, diffDays(project.plannedStartDate, project.plannedEndDate)),
      computedFinishDate: project.plannedEndDate,
      plannedEndDate: project.plannedEndDate,
      scheduleVarianceDays: 0,
      criticalTaskIds: [],
      overdueTaskIds: [],
      nodes: [],
      hasCycleAnomaly: false,
    };
  }

  const taskMap = new Map(activeTasks.map((t) => [t.id, t]));
  const validDeps = dependencies.filter(
    (d) => taskMap.has(d.predecessorTaskId) && taskMap.has(d.successorTaskId)
  );

  // Build adjacency & in-degree for topological sort (Kahn's algorithm)
  const inDegree = new Map<string, number>();
  const outgoing = new Map<string, PmTaskDependency[]>();
  const incoming = new Map<string, PmTaskDependency[]>();
  for (const t of activeTasks) {
    inDegree.set(t.id, 0);
    outgoing.set(t.id, []);
    incoming.set(t.id, []);
  }
  for (const dep of validDeps) {
    outgoing.get(dep.predecessorTaskId)!.push(dep);
    incoming.get(dep.successorTaskId)!.push(dep);
    inDegree.set(dep.successorTaskId, (inDegree.get(dep.successorTaskId) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const topoOrder: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    topoOrder.push(id);
    for (const dep of outgoing.get(id) ?? []) {
      const nextDeg = (inDegree.get(dep.successorTaskId) ?? 1) - 1;
      inDegree.set(dep.successorTaskId, nextDeg);
      if (nextDeg === 0) queue.push(dep.successorTaskId);
    }
  }

  const hasCycleAnomaly = topoOrder.length < activeTasks.length;
  const order = hasCycleAnomaly ? activeTasks.map((t) => t.id) : topoOrder;

  const durationByTask = new Map<string, number>();
  const es = new Map<string, number>();
  const ef = new Map<string, number>();

  for (const t of activeTasks) {
    const dur = Math.max(1, diffDays(t.startDate, t.dueDate));
    durationByTask.set(t.id, dur);
    const plannedOffset = Math.max(0, diffDays(anchorDate, t.startDate));
    es.set(t.id, plannedOffset);
    ef.set(t.id, plannedOffset + dur);
  }

  // Forward pass respecting FS/SS/FF/SF + lagDays + explicit scheduling constraints
  for (const id of order) {
    const task = taskMap.get(id)!;
    const dur = durationByTask.get(id)!;
    const incomingDeps = incoming.get(id) ?? [];

    // Standard CPM rule: root tasks (no predecessors) anchor at planned start;
    // dependent ASAP tasks flow tightly from predecessors unless an explicit SNET/MSO constraint is set.
    let earliestStart =
      incomingDeps.length === 0 ? Math.max(0, diffDays(anchorDate, task.startDate)) : 0;

    if (task.constraintType === 'must_start_on' && task.constraintDate) {
      earliestStart = Math.max(earliestStart, Math.max(0, diffDays(anchorDate, task.constraintDate)));
    }

    for (const dep of incomingDeps) {
      const predEs = es.get(dep.predecessorTaskId) ?? 0;
      const predEf = ef.get(dep.predecessorTaskId) ?? 0;
      const lag = dep.lagDays || 0;
      if (dep.dependencyType === 'FS') {
        earliestStart = Math.max(earliestStart, predEf + lag);
      } else if (dep.dependencyType === 'SS') {
        earliestStart = Math.max(earliestStart, predEs + lag);
      } else if (dep.dependencyType === 'FF') {
        earliestStart = Math.max(earliestStart, predEf + lag - dur);
      } else if (dep.dependencyType === 'SF') {
        earliestStart = Math.max(earliestStart, predEs + lag - dur);
      }
    }
    es.set(id, Math.max(0, earliestStart));
    ef.set(id, Math.max(0, earliestStart) + dur);
  }

  const projectMaxFinish = Math.max(
    1,
    ...Array.from(ef.values())
  );

  // Backward pass
  const ls = new Map<string, number>();
  const lf = new Map<string, number>();
  for (const id of order) {
    lf.set(id, projectMaxFinish);
    ls.set(id, projectMaxFinish - (durationByTask.get(id) ?? 1));
  }

  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i];
    const dur = durationByTask.get(id)!;
    let latestFinish = projectMaxFinish;

    for (const dep of outgoing.get(id) ?? []) {
      const succLs = ls.get(dep.successorTaskId) ?? projectMaxFinish;
      const succLf = lf.get(dep.successorTaskId) ?? projectMaxFinish;
      const lag = dep.lagDays || 0;
      if (dep.dependencyType === 'FS') {
        latestFinish = Math.min(latestFinish, succLs - lag);
      } else if (dep.dependencyType === 'SS') {
        latestFinish = Math.min(latestFinish, succLs - lag + dur);
      } else if (dep.dependencyType === 'FF') {
        latestFinish = Math.min(latestFinish, succLf - lag);
      } else if (dep.dependencyType === 'SF') {
        latestFinish = Math.min(latestFinish, succLf - lag + dur);
      }
    }

    const computedLs = latestFinish - dur;
    lf.set(id, latestFinish);
    ls.set(id, computedLs);
  }

  const nodes: CpmTaskScheduleNode[] = order.map((id) => {
    const task = taskMap.get(id)!;
    const dur = durationByTask.get(id)!;
    const earlyStartDay = es.get(id) ?? 0;
    const earlyFinishDay = ef.get(id) ?? dur;
    const lateStartDay = ls.get(id) ?? earlyStartDay;
    const lateFinishDay = lf.get(id) ?? earlyFinishDay;
    const totalFloatDays = Math.max(0, lateStartDay - earlyStartDay);
    const computedStartDate = addDaysIso(anchorDate, earlyStartDay);
    const computedEndDate = addDaysIso(anchorDate, earlyFinishDay);

    // Overdue detection NEVER auto-completes a task; only non-done tasks past dueDate are overdue
    const overdueDays =
      task.status !== 'done' ? Math.max(0, diffDays(task.dueDate, referenceTodayIso)) : 0;
    const isOverdue = overdueDays > 0;

    const hasConstraintConflict =
      task.constraintType === 'finish_no_later_than' &&
      Boolean(task.constraintDate) &&
      diffDays(task.constraintDate!, computedEndDate) > 0;

    return {
      taskId: task.id,
      code: task.code,
      title: task.title,
      durationDays: dur,
      earlyStartDay,
      earlyFinishDay,
      lateStartDay,
      lateFinishDay,
      totalFloatDays,
      isCritical: totalFloatDays === 0,
      computedStartDate,
      computedEndDate,
      plannedStartDate: task.startDate,
      plannedEndDate: task.dueDate,
      isOverdue,
      overdueDays,
      hasConstraintConflict,
    };
  });

  const computedFinishDate = addDaysIso(anchorDate, projectMaxFinish);
  const scheduleVarianceDays = diffDays(project.plannedEndDate, computedFinishDate);

  return {
    projectId: project.id,
    anchorDate,
    totalDurationDays: projectMaxFinish,
    computedFinishDate,
    plannedEndDate: project.plannedEndDate,
    scheduleVarianceDays,
    criticalTaskIds: nodes.filter((n) => n.isCritical).map((n) => n.taskId),
    overdueTaskIds: nodes.filter((n) => n.isOverdue).map((n) => n.taskId),
    nodes,
    hasCycleAnomaly,
  };
}

/* ==================== 3. Progress Calculation & Strict Completion Gate ==================== */

export function computeProjectProgressPercent(
  project: PmProject,
  tasks: PmTask[],
  milestones: PmMilestone[],
  totalActualHours: number
): number {
  const validTasks = tasks.filter((t) => t.status !== 'cancelled');
  if (project.progressRule === 'manual') {
    return Math.min(100, Math.max(0, Math.round(project.manualProgressPercent)));
  }
  if (project.progressRule === 'milestone_based') {
    if (milestones.length === 0) return 0;
    const achieved = milestones.filter((m) => m.status === 'achieved').length;
    return Math.round((achieved / milestones.length) * 100);
  }
  if (project.progressRule === 'effort_based') {
    const denominator =
      project.plannedEffortHours > 0
        ? project.plannedEffortHours
        : validTasks.reduce((s, t) => s + Math.max(0, t.estimatedHours), 0);
    if (denominator <= 0) return 0;
    return Math.min(100, Math.round((totalActualHours / denominator) * 100));
  }
  // Default: task_completion_weighted
  if (validTasks.length === 0) return 0;
  let totalWeight = 0;
  let earnedWeight = 0;
  for (const t of validTasks) {
    const w = Math.max(1, t.weight || 1);
    totalWeight += w;
    if (t.status === 'done') earnedWeight += w;
    else if (t.status === 'in_review') earnedWeight += w * 0.8;
    else if (t.status === 'in_progress') earnedWeight += w * 0.45;
  }
  return totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
}

export interface ProjectCompletionGateResult {
  canComplete: boolean;
  blockers: string[];
}

/**
 * Specialist Rule: 100% progress alone NEVER auto-completes or allows closing a project
 * unless completion governance gates pass (mandatory deliverables approved, zero open critical blockers,
 * zero unreviewed pending change requests, all mandatory milestones achieved).
 */
export function evaluateProjectCompletionGate(params: {
  project: PmProject;
  deliverables: PmDeliverable[];
  milestones: PmMilestone[];
  issues: PmIssue[];
  changeRequests: PmChangeRequest[];
  requireDeliverableSignOff: boolean;
}): ProjectCompletionGateResult {
  const blockers: string[] = [];

  if (params.requireDeliverableSignOff) {
    const unapprovedMandatory = params.deliverables.filter(
      (d) =>
        d.isMandatoryForClosure &&
        d.status !== 'approved' &&
        d.status !== 'delivered'
    );
    if (unapprovedMandatory.length > 0) {
      blockers.push(
        `${unapprovedMandatory.length} تحویل‌شدنی الزامی هنوز تأیید نهایی نشده است (${unapprovedMandatory
          .map((d) => d.title)
          .join('، ')}).`
      );
    }
  }

  const unachievedMandatoryMilestones = params.milestones.filter(
    (m) => m.isMandatory && m.status !== 'achieved'
  );
  if (unachievedMandatoryMilestones.length > 0) {
    blockers.push(
      `${unachievedMandatoryMilestones.length} مایلستون الزامی هنوز محقق نشده است.`
    );
  }

  const openCriticalBlockers = params.issues.filter(
    (i) =>
      (i.isBlocker || i.severity === 'critical') &&
      i.status !== 'resolved' &&
      i.status !== 'closed'
  );
  if (openCriticalBlockers.length > 0) {
    blockers.push(
      `${openCriticalBlockers.length} مسئله/مانع بحرانی باز وجود دارد که پیش از اختتام پروژه باید بسته شود.`
    );
  }

  const pendingChangeRequests = params.changeRequests.filter(
    (cr) => cr.status === 'submitted' || cr.status === 'under_review'
  );
  if (pendingChangeRequests.length > 0) {
    blockers.push(
      `${pendingChangeRequests.length} درخواست تغییر (Change Request) در وضعیت بلاتکلیف قرار دارد.`
    );
  }

  return {
    canComplete: blockers.length === 0,
    blockers,
  };
}

export const ALLOWED_PROJECT_TRANSITIONS: Record<
  ProjectLifecycleStatus,
  ProjectLifecycleStatus[]
> = {
  draft: ['planned', 'active', 'cancelled'],
  planned: ['active', 'on_hold', 'cancelled'],
  active: ['on_hold', 'at_risk', 'completed', 'cancelled'],
  on_hold: ['active', 'at_risk', 'cancelled'],
  at_risk: ['active', 'on_hold', 'completed', 'cancelled'],
  completed: ['archived', 'active'],
  cancelled: ['archived', 'draft'],
  archived: ['active'],
};

export function canTransitionProjectStatus(
  from: ProjectLifecycleStatus,
  to: ProjectLifecycleStatus
): boolean {
  if (from === to) return true;
  return ALLOWED_PROJECT_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canCompleteTaskWithDependencies(
  task: PmTask,
  allTasks: PmTask[],
  dependencies: PmTaskDependency[]
): { ok: boolean; blockingTitles: string[] } {
  const byId = new Map(allTasks.map((t) => [t.id, t]));
  const blockingTitles: string[] = [];
  for (const dep of dependencies) {
    if (dep.successorTaskId === task.id && (dep.dependencyType === 'FS' || dep.dependencyType === 'FF')) {
      const pred = byId.get(dep.predecessorTaskId);
      if (pred && pred.status !== 'done' && pred.status !== 'cancelled') {
        blockingTitles.push(`${pred.code} (${pred.title})`);
      }
    }
  }
  return { ok: blockingTitles.length === 0, blockingTitles };
}

/* ==================== 4. Immutable Baseline Snapshot & Comparison ==================== */

export function createImmutableBaselineSnapshot(params: {
  id: string;
  project: PmProject;
  tasks: PmTask[];
  milestones: PmMilestone[];
  versionNumber: number;
  name: string;
  notes: string;
  capturedByName: string;
  capturedAt: string;
  progressPercentAtCapture: number;
}): PmBaselineSnapshot {
  return {
    id: params.id,
    workspaceId: params.project.workspaceId,
    projectId: params.project.id,
    versionNumber: params.versionNumber,
    name: params.name,
    notes: params.notes,
    capturedAt: params.capturedAt,
    capturedByName: params.capturedByName,
    plannedStartDate: params.project.plannedStartDate,
    plannedEndDate: params.project.plannedEndDate,
    plannedBudgetToman: params.project.plannedBudgetToman,
    plannedEffortHours: params.project.plannedEffortHours,
    progressPercentAtCapture: params.progressPercentAtCapture,
    tasks: params.tasks.map((t) => ({
      taskId: t.id,
      code: t.code,
      title: t.title,
      plannedStartDate: t.startDate,
      plannedEndDate: t.dueDate,
      estimatedHours: t.estimatedHours,
      status: t.status,
    })),
    milestones: params.milestones.map((m) => ({
      milestoneId: m.id,
      title: m.title,
      targetDate: m.targetDate,
      status: m.status,
    })),
    isImmutable: true,
  };
}

export interface BaselineComparisonReport {
  baselineId: string;
  baselineName: string;
  capturedAt: string;
  endDateVarianceDays: number; // positive => slipped later than baseline
  budgetVarianceToman: number; // current planned/forecast - baseline planned
  effortVarianceHours: number; // current effort - baseline planned effort
  addedTasksCount: number;
  slippedTasksCount: number;
  taskDeltas: Array<{
    taskId: string;
    code: string;
    title: string;
    baselineDueDate: string;
    currentDueDate: string;
    slipDays: number;
    baselineHours: number;
    currentHours: number;
  }>;
}

export function compareBaselineWithCurrent(
  baseline: PmBaselineSnapshot,
  project: PmProject,
  currentTasks: PmTask[],
  currentActualAndPlannedEffortHours: number
): BaselineComparisonReport {
  const currentMap = new Map(currentTasks.map((t) => [t.id, t]));
  const baselineIds = new Set(baseline.tasks.map((t) => t.taskId));
  const addedTasksCount = currentTasks.filter((t) => !baselineIds.has(t.id)).length;

  const taskDeltas = baseline.tasks.map((bt) => {
    const curr = currentMap.get(bt.taskId);
    const currentDueDate = curr ? curr.dueDate : bt.plannedEndDate;
    const slipDays = diffDays(bt.plannedEndDate, currentDueDate);
    return {
      taskId: bt.taskId,
      code: bt.code,
      title: curr ? curr.title : bt.title,
      baselineDueDate: bt.plannedEndDate,
      currentDueDate,
      slipDays,
      baselineHours: bt.estimatedHours,
      currentHours: curr ? curr.estimatedHours : bt.estimatedHours,
    };
  });

  return {
    baselineId: baseline.id,
    baselineName: baseline.name,
    capturedAt: baseline.capturedAt,
    endDateVarianceDays: diffDays(baseline.plannedEndDate, project.plannedEndDate),
    budgetVarianceToman: project.forecastCostToman - baseline.plannedBudgetToman,
    effortVarianceHours:
      Math.round((currentActualAndPlannedEffortHours - baseline.plannedEffortHours) * 10) / 10,
    addedTasksCount,
    slippedTasksCount: taskDeltas.filter((d) => d.slipDays > 0).length,
    taskDeltas,
  };
}

/* ==================== 5. Resource Capacity, Workload & Conflict Detection ==================== */

export interface ResourceWorkloadSummary {
  resourceKey: string; // employeeId or displayName
  employeeId: string | null;
  displayName: string;
  roles: string[];
  projectCount: number;
  weeklyCapacityHours: number;
  assignedPlannedHours: number;
  actualLoggedHours: number;
  activeTasksCount: number;
  utilizationPercent: number;
  isOverallocated: boolean;
  overlappingConflictCount: number;
  conflictDescriptions: string[];
}

export function computeResourceWorkloadMatrix(params: {
  members: PmProjectMember[];
  tasks: PmTask[];
  timeEntries: PmTimeEntry[];
  hrmTimesheets: TimesheetEntry[];
  overallocationThresholdPercent: number;
  defaultWeeklyCapacityHours: number;
}): ResourceWorkloadSummary[] {
  const byResource = new Map<
    string,
    {
      employeeId: string | null;
      displayName: string;
      roles: Set<string>;
      projectIds: Set<string>;
      weeklyCapacityHours: number;
      tasks: PmTask[];
      actualMinutes: number;
    }
  >();

  for (const m of params.members.filter((x) => x.isActive)) {
    const key = m.employeeId || m.displayName;
    const existing = byResource.get(key);
    if (!existing) {
      byResource.set(key, {
        employeeId: m.employeeId,
        displayName: m.displayName,
        roles: new Set([m.jobTitle]),
        projectIds: new Set([m.projectId]),
        weeklyCapacityHours: m.capacityHoursPerWeek || params.defaultWeeklyCapacityHours,
        tasks: [],
        actualMinutes: 0,
      });
    } else {
      existing.roles.add(m.jobTitle);
      existing.projectIds.add(m.projectId);
    }
  }

  for (const t of params.tasks.filter((x) => x.status !== 'done' && x.status !== 'cancelled')) {
    const key = t.assigneeEmployeeId || t.assigneeName;
    if (!key) continue;
    let bucket = byResource.get(key);
    if (!bucket) {
      bucket = {
        employeeId: t.assigneeEmployeeId,
        displayName: t.assigneeName,
        roles: new Set(['عضو اجرایی']),
        projectIds: new Set(t.projectId ? [t.projectId] : []),
        weeklyCapacityHours: params.defaultWeeklyCapacityHours,
        tasks: [],
        actualMinutes: 0,
      };
      byResource.set(key, bucket);
    }
    bucket.tasks.push(t);
    if (t.projectId) bucket.projectIds.add(t.projectId);
  }

  // Deduplicated actual time per resource
  const linkedHrmIds = new Set(
    params.timeEntries
      .map((e) => e.linkedHrmTimesheetEntryId)
      .filter((id): id is string => Boolean(id))
  );

  for (const entry of params.timeEntries) {
    const key = entry.employeeId || entry.memberName;
    const bucket = byResource.get(key);
    if (bucket) bucket.actualMinutes += entry.durationMinutes;
  }
  for (const ts of params.hrmTimesheets) {
    if (linkedHrmIds.has(ts.id)) continue;
    const bucket = byResource.get(ts.employeeId);
    if (bucket) bucket.actualMinutes += ts.durationMinutes;
  }

  const results: ResourceWorkloadSummary[] = [];
  for (const [resourceKey, bucket] of byResource.entries()) {
    const assignedPlannedHours = bucket.tasks.reduce(
      (sum, t) => sum + Math.max(0, t.estimatedHours),
      0
    );

    // Detect concurrent date-overlapping tasks exceeding daily capacity
    const conflictDescriptions: string[] = [];
    for (let i = 0; i < bucket.tasks.length; i++) {
      for (let j = i + 1; j < bucket.tasks.length; j++) {
        const a = bucket.tasks[i];
        const b = bucket.tasks[j];
        const overlaps = a.startDate <= b.dueDate && b.startDate <= a.dueDate;
        if (overlaps && a.estimatedHours + b.estimatedHours > bucket.weeklyCapacityHours) {
          conflictDescriptions.push(
            `تداخل زمانی «${a.code}» و «${b.code}» (${a.estimatedHours + b.estimatedHours} ساعت در بازه هم‌پوشان)`
          );
        }
      }
    }

    const utilizationPercent =
      bucket.weeklyCapacityHours > 0
        ? Math.round((assignedPlannedHours / bucket.weeklyCapacityHours) * 100)
        : 0;

    results.push({
      resourceKey,
      employeeId: bucket.employeeId,
      displayName: bucket.displayName,
      roles: Array.from(bucket.roles),
      projectCount: bucket.projectIds.size,
      weeklyCapacityHours: bucket.weeklyCapacityHours,
      assignedPlannedHours: Math.round(assignedPlannedHours * 10) / 10,
      actualLoggedHours: Math.round((bucket.actualMinutes / 60) * 10) / 10,
      activeTasksCount: bucket.tasks.length,
      utilizationPercent,
      isOverallocated: utilizationPercent > params.overallocationThresholdPercent,
      overlappingConflictCount: conflictDescriptions.length,
      conflictDescriptions: conflictDescriptions.slice(0, 4),
    });
  }

  return results.sort((a, b) => b.utilizationPercent - a.utilizationPercent);
}

/* ==================== 6. 4-Tier Financial Control (Budget ≠ Commitments ≠ Actual ≠ Cash) ==================== */

export interface ProjectFinancialControlSummary {
  projectId: string;
  financeProjectId: string | null;
  approvedBudgetToman: number; // Tier 1: Approved Budget (Finance budget lines or project plannedBudget)
  forecastCostToman: number; // Forecast total cost at completion
  procurementCommitmentsToman: number; // Tier 2: Open Procurement Commitments (POs / PRs) — NOT actual expense yet
  actualExpensesToman: number; // Tier 3: Posted/Recorded Expenses + Posted Purchase Invoices — accrual basis
  cashPaymentsToman: number; // Tier 4: Confirmed Supplier Cash Payments — cash basis
  recognizedRevenueToman: number; // Linked Sales Invoices
  remainingBudgetAfterCommitmentsToman: number; // approvedBudget - commitments - actualExpenses
  budgetVarianceToman: number; // approvedBudget - forecastCost (negative => overrun forecast)
  budgetUtilizationPercent: number;
  linkedCommitmentsCount: number;
  linkedExpensesCount: number;
  linkedPurchaseInvoicesCount: number;
  isOverBudget: boolean;
}

export function computeProjectFinancialControl(params: {
  project: PmProject;
  financeBudgets: FinanceBudget[];
  financeBudgetLines: FinanceBudgetLine[];
  financeCommitments: FinanceCommitment[];
  financeExpenseRecords: FinanceExpenseRecord[];
  financePurchaseInvoices: FinancePurchaseInvoice[];
  financeSupplierPayments: FinanceSupplierPayment[];
  financeSalesInvoices: FinanceSalesInvoice[];
}): ProjectFinancialControlSummary {
  const { project } = params;
  const finProjId = project.links.financeProjectId;

  // Tier 1: Approved Budget from linked Finance Budget Lines (fallback to project plannedBudgetToman)
  const approvedBudgetIds = new Set(
    params.financeBudgets
      .filter((b) => b.status === 'approved' || b.status === 'revised')
      .map((b) => b.id)
  );
  const matchingBudgetLines = params.financeBudgetLines.filter(
    (l) =>
      (project.links.financeBudgetId && l.budgetId === project.links.financeBudgetId && (!finProjId || l.projectId === finProjId)) ||
      (finProjId && l.projectId === finProjId && approvedBudgetIds.has(l.budgetId))
  );
  const budgetFromFinance = matchingBudgetLines.reduce(
    (sum, l) => sum + (l.revisedAmountToman || l.plannedAmountToman || 0),
    0
  );
  const approvedBudgetToman = budgetFromFinance > 0 ? budgetFromFinance : project.plannedBudgetToman;

  // Tier 2: Open Commitments (strictly excluding cancelled/settled commitments to avoid double counting)
  const linkedCommitmentSet = new Set(project.links.linkedCommitmentIds);
  const matchingCommitments = params.financeCommitments.filter(
    (c) =>
      (linkedCommitmentSet.has(c.id) || (finProjId && c.projectId === finProjId)) &&
      c.status !== 'cancelled' &&
      c.status !== 'settled'
  );
  const procurementCommitmentsToman = matchingCommitments.reduce(
    (sum, c) => sum + c.committedAmountToman,
    0
  );

  // Tier 3: Actual Expenses (recorded/approved expense records + issued/paid purchase invoices)
  const linkedExpenseSet = new Set(project.links.linkedExpenseIds);
  const matchingExpenses = params.financeExpenseRecords.filter(
    (e) =>
      (linkedExpenseSet.has(e.id) || (finProjId && e.projectId === finProjId)) &&
      e.status !== 'rejected' &&
      e.status !== 'reversed' &&
      e.status !== 'draft'
  );
  const linkedPinvSet = new Set(project.links.linkedPurchaseInvoiceIds);
  const matchingPurchaseInvoices = params.financePurchaseInvoices.filter(
    (inv) =>
      (linkedPinvSet.has(inv.id) || (finProjId && inv.projectId === finProjId)) &&
      inv.status !== 'draft' &&
      inv.status !== 'cancelled'
  );
  const actualExpensesToman =
    matchingExpenses.reduce((sum, e) => sum + e.amountToman, 0) +
    matchingPurchaseInvoices.reduce((sum, inv) => sum + inv.totalToman, 0);

  // Tier 4: Cash Payments (strictly paid expenses + confirmed supplier payments tied to linked suppliers/invoices)
  const paidExpensesCash = matchingExpenses
    .filter((e) => e.paymentStatus === 'paid')
    .reduce((sum, e) => sum + e.amountToman, 0);
  const linkedPartyIds = new Set(matchingPurchaseInvoices.map((i) => i.financialPartyId));
  const supplierPaymentsCash = params.financeSupplierPayments
    .filter(
      (p) =>
        p.status === 'confirmed' &&
        (linkedPartyIds.has(p.financialPartyId) && matchingPurchaseInvoices.length > 0)
    )
    .reduce((sum, p) => sum + p.amountToman, 0);
  const cashPaymentsToman = paidExpensesCash + supplierPaymentsCash;

  // Recognized Revenue (linked Sales Invoices)
  const recognizedRevenueToman = params.financeSalesInvoices
    .filter(
      (s) =>
        finProjId &&
        s.projectId === finProjId &&
        s.status !== 'draft' &&
        s.status !== 'cancelled'
    )
    .reduce((sum, s) => sum + s.totalToman, 0);

  const forecastCostToman = Math.max(
    project.forecastCostToman,
    actualExpensesToman + procurementCommitmentsToman
  );
  const remainingBudgetAfterCommitmentsToman =
    approvedBudgetToman - actualExpensesToman - procurementCommitmentsToman;
  const budgetVarianceToman = approvedBudgetToman - forecastCostToman;
  const budgetUtilizationPercent =
    approvedBudgetToman > 0
      ? Math.round(((actualExpensesToman + procurementCommitmentsToman) / approvedBudgetToman) * 100)
      : 0;

  return {
    projectId: project.id,
    financeProjectId: finProjId,
    approvedBudgetToman,
    forecastCostToman,
    procurementCommitmentsToman,
    actualExpensesToman,
    cashPaymentsToman,
    recognizedRevenueToman,
    remainingBudgetAfterCommitmentsToman,
    budgetVarianceToman,
    budgetUtilizationPercent,
    linkedCommitmentsCount: matchingCommitments.length,
    linkedExpensesCount: matchingExpenses.length,
    linkedPurchaseInvoicesCount: matchingPurchaseInvoices.length,
    isOverBudget: remainingBudgetAfterCommitmentsToman < 0,
  };
}

/* ==================== 7. Deduplicated HRM Timesheet Integration ==================== */

export interface DeduplicatedTimeSummary {
  totalMinutes: number;
  totalHours: number;
  billableHours: number;
  pmEntryCount: number;
  hrmOnlyEntryCount: number;
}

export function computeDeduplicatedProjectTime(
  projectId: string,
  financeProjectId: string | null,
  pmTimeEntries: PmTimeEntry[],
  hrmTimesheets: TimesheetEntry[]
): DeduplicatedTimeSummary {
  const projPmEntries = pmTimeEntries.filter((e) => e.projectId === projectId);
  const linkedHrmIds = new Set(
    projPmEntries
      .map((e) => e.linkedHrmTimesheetEntryId)
      .filter((id): id is string => Boolean(id))
  );

  // Include HRM timesheet entries referencing this project that are NOT already linked to a PmTimeEntry
  const hrmOnly = hrmTimesheets.filter(
    (ts) =>
      !linkedHrmIds.has(ts.id) &&
      (ts.projectRef === projectId ||
        (financeProjectId && ts.projectRef === financeProjectId))
  );

  const pmMinutes = projPmEntries.reduce((s, e) => s + e.durationMinutes, 0);
  const hrmMinutes = hrmOnly.reduce((s, e) => s + e.durationMinutes, 0);
  const billableMinutes =
    projPmEntries.filter((e) => e.billable).reduce((s, e) => s + e.durationMinutes, 0) +
    hrmOnly.filter((e) => e.billableFlag).reduce((s, e) => s + e.durationMinutes, 0);

  const totalMinutes = pmMinutes + hrmMinutes;
  return {
    totalMinutes,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    billableHours: Math.round((billableMinutes / 60) * 10) / 10,
    pmEntryCount: projPmEntries.length,
    hrmOnlyEntryCount: hrmOnly.length,
  };
}

export function hasDuplicateHrmTimesheet(
  existingHrmTimesheets: TimesheetEntry[],
  candidate: {
    linkedHrmTimesheetEntryId?: string | null;
    employeeId: string;
    date: string;
    projectRef: string;
    taskRef: string | null;
    durationMinutes: number;
    summary: string;
  }
): TimesheetEntry | undefined {
  if (candidate.linkedHrmTimesheetEntryId) {
    const byId = existingHrmTimesheets.find(
      (t) => t.id === candidate.linkedHrmTimesheetEntryId
    );
    if (byId) return byId;
  }
  return existingHrmTimesheets.find(
    (t) =>
      t.employeeId === candidate.employeeId &&
      t.date === candidate.date &&
      t.projectRef === candidate.projectRef &&
      t.taskRef === candidate.taskRef &&
      t.durationMinutes === candidate.durationMinutes &&
      t.summary.trim() === candidate.summary.trim()
  );
}

/* ==================== 8. Project Template Instantiation ==================== */

export interface TemplateInstantiationResult {
  project: PmProject;
  phases: PmPhase[];
  milestones: PmMilestone[];
  deliverables: PmDeliverable[];
  tasks: PmTask[];
  taskDependencies: PmTaskDependency[];
  risks: PmRisk[];
  initialMember: PmProjectMember;
}

export function instantiateProjectFromTemplate(params: {
  template: PmProjectTemplate;
  workspaceId: string;
  portfolioId: string | null;
  projectId: string;
  projectCode: string;
  name: string;
  startDate: string;
  ownerUserId: string;
  ownerName: string;
  ownerEmployeeId: string | null;
  taskCodePrefix: string;
  nextTaskSeqStart: number;
  nowIso: string;
}): TemplateInstantiationResult {
  const { template, workspaceId, projectId, startDate, nowIso } = params;
  const endDate = addDaysIso(startDate, Math.max(7, template.estimatedDurationDays));

  const project: PmProject = {
    id: projectId,
    workspaceId,
    portfolioId: params.portfolioId,
    code: params.projectCode,
    name: params.name,
    description: `ایجادشده از الگوی استاندارد «${template.name}» — ${template.description}`,
    classification: template.classification,
    priority: 'high',
    status: 'planned',
    health: 'on_track',
    visibility: 'workspace_members',
    ownerUserId: params.ownerUserId,
    ownerName: params.ownerName,
    ownerEmployeeId: params.ownerEmployeeId,
    plannedStartDate: startDate,
    plannedEndDate: endDate,
    actualStartDate: null,
    actualEndDate: null,
    progressRule: template.defaultProgressRule,
    manualProgressPercent: 0,
    plannedBudgetToman: template.estimatedBudgetToman,
    forecastCostToman: template.estimatedBudgetToman,
    plannedEffortHours: template.phases.reduce(
      (sum, ph) => sum + ph.tasks.reduce((ts, tk) => ts + tk.estimatedHours, 0),
      0
    ),
    templateIdUsed: template.id,
    charter: {
      objectives: [`اجرای کامل پروژه بر مبنای استاندارد ${template.name}`, 'تحویل به‌موقع مایلستون‌ها و تحویل‌شدنی‌های الزامی'],
      scopeSummary: template.description,
      outOfScope: 'تغییرات خارج از محدوده منشور بدون درخواست تغییر (CR) مصوب.',
      successCriteria: ['تحویل تمامی تحویل‌شدنی‌های الزامی با تأیید نهایی', 'رعایت سقف بودجه و برنامه زمان‌بندی خط مبنا'],
      assumptions: 'تخصیص منظم اعضای تیم و دسترس‌پذیری ذی‌نفعان جهت بازبینی مایلستون‌ها.',
      constraints: 'کنترل مالی متصل به ماژول مالی تدبیر.',
      sponsorName: params.ownerName,
      approvedAt: nowIso,
    },
    links: {
      financeProjectId: null,
      financeBudgetId: null,
      costCenterId: null,
      linkedCommitmentIds: [],
      linkedExpenseIds: [],
      linkedPurchaseInvoiceIds: [],
      crmCompanyId: null,
      crmOpportunityId: null,
      campaignId: null,
      eventId: null,
      workflowDefinitionId: null,
    },
    tags: ['ایجاد از الگو', template.code],
    customFieldValues: {},
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const phases: PmPhase[] = [];
  const milestones: PmMilestone[] = [];
  const deliverables: PmDeliverable[] = [];
  const tasks: PmTask[] = [];
  const taskDependencies: PmTaskDependency[] = [];

  let cursorDate = startDate;
  let taskSeq = params.nextTaskSeqStart;
  let prevTaskId: string | null = null;

  template.phases.forEach((phSpec, phIdx) => {
    const phStart = cursorDate;
    const phEnd = addDaysIso(phStart, Math.max(3, phSpec.durationDays));
    const phaseId = `${projectId}-ph-${phIdx + 1}`;

    phases.push({
      id: phaseId,
      workspaceId,
      projectId,
      code: phSpec.code,
      name: phSpec.name,
      description: `فاز ${phIdx + 1} از الگوی ${template.name}`,
      orderIndex: phIdx + 1,
      plannedStartDate: phStart,
      plannedEndDate: phEnd,
      status: 'not_started',
      gateRequired: phSpec.gateRequired,
      gateApproved: false,
      createdAt: nowIso,
    });

    const milestoneId = `${projectId}-ms-${phIdx + 1}`;
    milestones.push({
      id: milestoneId,
      workspaceId,
      projectId,
      phaseId,
      title: phSpec.milestoneTitle,
      description: `مایلستون کلیدی پایان ${phSpec.name}`,
      targetDate: phEnd,
      actualDate: null,
      status: 'upcoming',
      isMandatory: phSpec.gateRequired,
      ownerName: params.ownerName,
      createdAt: nowIso,
    });

    deliverables.push({
      id: `${projectId}-dlv-${phIdx + 1}`,
      workspaceId,
      projectId,
      phaseId,
      milestoneId,
      code: `DLV-${phIdx + 1}`,
      title: phSpec.deliverableTitle,
      acceptanceCriteria: 'بازبینی فنی و تأیید رسمی مدیر پروژه و ذی‌نفع کلیدی',
      ownerName: params.ownerName,
      dueDate: phEnd,
      status: 'draft',
      isMandatoryForClosure: phSpec.gateRequired,
      approvedByName: null,
      approvedAt: null,
      attachmentRef: null,
      createdAt: nowIso,
    });

    let taskCursor = phStart;
    phSpec.tasks.forEach((tSpec, tIdx) => {
      const taskId = `${projectId}-tsk-${phIdx + 1}-${tIdx + 1}`;
      const tStart = taskCursor;
      const tEnd = addDaysIso(tStart, Math.max(1, tSpec.durationDays));
      const code = `${params.taskCodePrefix}-${String(taskSeq++).padStart(3, '0')}`;

      tasks.push({
        id: taskId,
        workspaceId,
        projectId,
        phaseId,
        workPackageId: null,
        parentTaskId: null,
        code,
        title: tSpec.title,
        description: `وظیفه ایجادشده از الگوی ${template.name}`,
        taskType: tSpec.taskType,
        status: 'todo',
        priority: tSpec.priority,
        assigneeEmployeeId: params.ownerEmployeeId,
        assigneeName: params.ownerName,
        reporterName: params.ownerName,
        startDate: tStart,
        dueDate: tEnd,
        completedAt: null,
        estimatedHours: tSpec.estimatedHours,
        loggedHours: 0,
        weight: 1,
        checklist: [],
        recurrence: 'none',
        nextRecurrenceDate: null,
        constraintType: 'asap',
        constraintDate: null,
        tags: [phSpec.code],
        customFieldValues: {},
        history: [
          {
            id: `${taskId}-h1`,
            timestamp: nowIso,
            actorName: params.ownerName,
            action: 'ایجاد وظیفه از الگوی پروژه',
            toValue: 'در صف انجام',
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      if (tSpec.dependsOnPrevTask && prevTaskId) {
        taskDependencies.push({
          id: `${projectId}-dep-${phIdx + 1}-${tIdx + 1}`,
          workspaceId,
          projectId,
          predecessorTaskId: prevTaskId,
          successorTaskId: taskId,
          dependencyType: 'FS',
          lagDays: 0,
          createdAt: nowIso,
        });
      }

      prevTaskId = taskId;
      taskCursor = tEnd;
    });

    cursorDate = phEnd;
  });

  const risks: PmRisk[] = template.defaultRisks.map((r, idx) => ({
    id: `${projectId}-rsk-${idx + 1}`,
    workspaceId,
    projectId,
    code: `RSK-${String(idx + 1).padStart(2, '0')}`,
    title: r.title,
    category: r.category,
    likelihood: r.likelihood,
    impact: r.impact,
    score: r.likelihood * r.impact,
    status: 'identified',
    ownerName: params.ownerName,
    mitigationPlan: r.mitigationPlan,
    contingencyPlan: 'بازنگری در جلسه کمیته راهبری پروژه',
    dueDate: addDaysIso(startDate, 14),
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  const initialMember: PmProjectMember = {
    id: `${projectId}-mem-1`,
    workspaceId,
    projectId,
    employeeId: params.ownerEmployeeId,
    userId: params.ownerUserId,
    displayName: params.ownerName,
    jobTitle: 'مدیر پروژه',
    projectRole: 'project_manager',
    allocationPercent: 50,
    capacityHoursPerWeek: 40,
    hourlyCostRateToman: 450_000,
    startDate,
    endDate: null,
    isActive: true,
    createdAt: nowIso,
  };

  return {
    project,
    phases,
    milestones,
    deliverables,
    tasks,
    taskDependencies,
    risks,
    initialMember,
  };
}

/* ==================== 9. Access Control & Role Permission Evaluator ==================== */

export type PmActionKey =
  | 'view_project'
  | 'edit_project'
  | 'manage_tasks'
  | 'log_time'
  | 'approve_deliverable'
  | 'approve_change_request'
  | 'manage_finance_links'
  | 'capture_baseline'
  | 'manage_members'
  | 'admin_settings';

export function canActorPerformProjectAction(params: {
  actorRole: ProjectMemberRole | 'workspace_admin' | 'non_member';
  projectVisibility: PmProject['visibility'];
  action: PmActionKey;
}): boolean {
  const { actorRole, projectVisibility, action } = params;
  if (actorRole === 'workspace_admin' || actorRole === 'project_manager') {
    return true;
  }
  if (actorRole === 'non_member') {
    return action === 'view_project' && projectVisibility === 'workspace_members';
  }
  if (actorRole === 'team_lead') {
    return (
      action === 'view_project' ||
      action === 'manage_tasks' ||
      action === 'log_time' ||
      action === 'approve_deliverable'
    );
  }
  if (actorRole === 'contributor') {
    return action === 'view_project' || action === 'manage_tasks' || action === 'log_time';
  }
  if (actorRole === 'stakeholder') {
    return action === 'view_project' || action === 'approve_deliverable';
  }
  // viewer
  return action === 'view_project';
}

/* ==================== 10. Portfolio Executive Analytics ==================== */

export interface PortfolioAnalyticsReport {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  atRiskProjects: number;
  averageProgressPercent: number;
  totalTasks: number;
  completedTasks: number;
  overdueTasksCount: number;
  standaloneTasksCount: number;
  totalMilestones: number;
  achievedMilestones: number;
  milestoneCompletionRate: number;
  openHighRisksCount: number;
  openBlockersCount: number;
  pendingChangeRequestsCount: number;
  totalApprovedBudgetToman: number;
  totalCommitmentsToman: number;
  totalActualExpensesToman: number;
  totalCashPaymentsToman: number;
  totalPlannedEffortHours: number;
  totalActualEffortHours: number;
  overallocatedResourcesCount: number;
}

export function computePortfolioAnalytics(params: {
  projects: PmProject[];
  tasks: PmTask[];
  milestones: PmMilestone[];
  risks: PmRisk[];
  issues: PmIssue[];
  changeRequests: PmChangeRequest[];
  projectFinancials: ProjectFinancialControlSummary[];
  projectProgressMap: Map<string, number>;
  workloadMatrix: ResourceWorkloadSummary[];
  referenceTodayIso: string;
}): PortfolioAnalyticsReport {
  const { projects, tasks, milestones, risks, issues, changeRequests } = params;
  const activeTasks = tasks.filter((t) => t.status !== 'cancelled');
  const overdueTasksCount = activeTasks.filter(
    (t) => t.status !== 'done' && diffDays(t.dueDate, params.referenceTodayIso) > 0
  ).length;
  const achievedMilestones = milestones.filter((m) => m.status === 'achieved').length;
  const avgProgress =
    projects.length > 0
      ? Math.round(
          projects.reduce((s, p) => s + (params.projectProgressMap.get(p.id) ?? 0), 0) /
            projects.length
        )
      : 0;

  return {
    totalProjects: projects.length,
    activeProjects: projects.filter((p) => p.status === 'active' || p.status === 'at_risk').length,
    completedProjects: projects.filter((p) => p.status === 'completed').length,
    atRiskProjects: projects.filter(
      (p) => p.status === 'at_risk' || p.health === 'at_risk' || p.health === 'critical'
    ).length,
    averageProgressPercent: avgProgress,
    totalTasks: activeTasks.length,
    completedTasks: activeTasks.filter((t) => t.status === 'done').length,
    overdueTasksCount,
    standaloneTasksCount: activeTasks.filter((t) => t.projectId === null).length,
    totalMilestones: milestones.length,
    achievedMilestones,
    milestoneCompletionRate:
      milestones.length > 0 ? Math.round((achievedMilestones / milestones.length) * 100) : 0,
    openHighRisksCount: risks.filter((r) => r.status !== 'closed' && r.score >= 12).length,
    openBlockersCount: issues.filter(
      (i) => i.isBlocker && i.status !== 'resolved' && i.status !== 'closed'
    ).length,
    pendingChangeRequestsCount: changeRequests.filter(
      (cr) => cr.status === 'submitted' || cr.status === 'under_review'
    ).length,
    totalApprovedBudgetToman: params.projectFinancials.reduce(
      (s, f) => s + f.approvedBudgetToman,
      0
    ),
    totalCommitmentsToman: params.projectFinancials.reduce(
      (s, f) => s + f.procurementCommitmentsToman,
      0
    ),
    totalActualExpensesToman: params.projectFinancials.reduce(
      (s, f) => s + f.actualExpensesToman,
      0
    ),
    totalCashPaymentsToman: params.projectFinancials.reduce((s, f) => s + f.cashPaymentsToman, 0),
    totalPlannedEffortHours: Math.round(
      activeTasks.reduce((s, t) => s + t.estimatedHours, 0) * 10
    ) / 10,
    totalActualEffortHours: Math.round(
      params.workloadMatrix.reduce((s, w) => s + w.actualLoggedHours, 0) * 10
    ) / 10,
    overallocatedResourcesCount: params.workloadMatrix.filter((w) => w.isOverallocated).length,
  };
}
