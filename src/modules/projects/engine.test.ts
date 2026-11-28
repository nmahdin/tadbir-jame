import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canActorPerformProjectAction,
  canCompleteTaskWithDependencies,
  compareBaselineWithCurrent,
  computeDeduplicatedProjectTime,
  computeProjectFinancialControl,
  computeProjectProgressPercent,
  computeProjectScheduleAndCpm,
  computeResourceWorkloadMatrix,
  createImmutableBaselineSnapshot,
  evaluateProjectCompletionGate,
  hasDuplicateHrmTimesheet,
  instantiateProjectFromTemplate,
  wouldCreateProjectDependencyCycle,
  wouldCreateSubtaskHierarchyCycle,
  wouldCreateTaskDependencyCycle,
} from './engine';
import { createInitialProjectsSeedSlice } from './seedData';
import { migrateRepoToProjectsV10, PROJECTS_CURRENT_SCHEMA_VERSION } from './migration';
import { createInitialEngagementSeed } from '../engagement/seedData';
import type { PmTaskDependency } from './types';

describe('TADBIR Projects & Tasks Specialist Domain Engine', () => {
  const seed = createInitialProjectsSeedSlice();
  const financeRepo = createInitialEngagementSeed();

  it('prevents direct and indirect task dependency cycles', () => {
    const deps: PmTaskDependency[] = [
      { id: 'd1', workspaceId: 'ws-1', projectId: 'p1', predecessorTaskId: 'A', successorTaskId: 'B', dependencyType: 'FS', lagDays: 0, createdAt: '2026-11-01' },
      { id: 'd2', workspaceId: 'ws-1', projectId: 'p1', predecessorTaskId: 'B', successorTaskId: 'C', dependencyType: 'FS', lagDays: 0, createdAt: '2026-11-01' },
    ];
    assert.equal(wouldCreateTaskDependencyCycle(deps, 'A', 'A'), true, 'self-loop must be rejected');
    assert.equal(wouldCreateTaskDependencyCycle(deps, 'C', 'A'), true, 'indirect 3-node cycle C->A must be rejected');
    assert.equal(wouldCreateTaskDependencyCycle(deps, 'C', 'D'), false, 'acyclic edge C->D must be allowed');
  });

  it('prevents project dependency cycles and parent/subtask hierarchy cycles', () => {
    assert.equal(
      wouldCreateProjectDependencyCycle(seed.pmProjectDependencies, 'prj-pers-2', 'prj-pers-1'),
      true,
      'reverse project dependency must be blocked'
    );
    assert.equal(
      wouldCreateSubtaskHierarchyCycle(seed.pmTasks, 'tsk-pers-3', 'tsk-pers-3-sub1'),
      true,
      'assigning subtask as parent of its own ancestor must be blocked'
    );
    assert.equal(
      wouldCreateSubtaskHierarchyCycle(seed.pmTasks, 'tsk-pers-3-sub1', 'tsk-pers-1'),
      false
    );
  });

  it('computes CPM schedule, critical path, float, and detects overdue tasks without auto-completing them', () => {
    const project = seed.pmProjects.find((p) => p.id === 'prj-pers-1')!;
    const tasks = seed.pmTasks.filter((t) => t.projectId === project.id);
    const deps = seed.pmTaskDependencies.filter((d) => d.projectId === project.id);

    const schedule = computeProjectScheduleAndCpm(project, tasks, deps, '2026-11-27');
    assert.equal(schedule.hasCycleAnomaly, false);
    assert.ok(schedule.criticalTaskIds.length >= 2, 'must identify critical path tasks with zero float');
    assert.ok(schedule.overdueTaskIds.includes('tsk-pers-3'), 'tsk-pers-3 past 2026-11-24 must be flagged overdue');

    const overdueTask = tasks.find((t) => t.id === 'tsk-pers-3')!;
    assert.notEqual(overdueTask.status, 'done', 'overdue detection must never auto-complete a task');
  });

  it('blocks completing a task when FS predecessor is not done', () => {
    const tasks = seed.pmTasks.filter((t) => t.projectId === 'prj-pers-1');
    const deps = seed.pmTaskDependencies.filter((d) => d.projectId === 'prj-pers-1');
    const tsk4 = tasks.find((t) => t.id === 'tsk-pers-4')!;
    const check = canCompleteTaskWithDependencies(tsk4, tasks, deps);
    assert.equal(check.ok, false, 'tsk-pers-4 depends on tsk-pers-3 which is still in_progress');
    assert.ok(check.blockingTitles.length >= 1);
  });

  it('enforces strict Project Completion Gate even when progress is 100%', () => {
    const project = { ...seed.pmProjects[0], progressRule: 'manual' as const, manualProgressPercent: 100 };
    const progress = computeProjectProgressPercent(project, [], [], 140);
    assert.equal(progress, 100);

    const gate = evaluateProjectCompletionGate({
      project,
      deliverables: seed.pmDeliverables.filter((d) => d.projectId === project.id),
      milestones: seed.pmMilestones.filter((m) => m.projectId === project.id),
      issues: seed.pmIssues.filter((i) => i.projectId === project.id),
      changeRequests: seed.pmChangeRequests.filter((cr) => cr.projectId === project.id),
      requireDeliverableSignOff: true,
    });
    assert.equal(gate.canComplete, false, '100% progress alone must NOT pass completion gate');
    assert.ok(gate.blockers.length >= 3, 'must surface unapproved deliverable, open blocker, and pending CR');
  });

  it('captures immutable baseline snapshot and computes accurate schedule & budget variances', () => {
    const project = seed.pmProjects.find((p) => p.id === 'prj-pers-1')!;
    const tasks = seed.pmTasks.filter((t) => t.projectId === project.id);
    const milestones = seed.pmMilestones.filter((m) => m.projectId === project.id);

    const snap = createImmutableBaselineSnapshot({
      id: 'bsl-test',
      project,
      tasks,
      milestones,
      versionNumber: 2,
      name: 'Test Baseline',
      notes: 'Snapshot',
      capturedByName: 'سارا رضایی',
      capturedAt: '2026-11-26',
      progressPercentAtCapture: 60,
    });
    assert.equal(snap.isImmutable, true);

    const slippedProject = {
      ...project,
      plannedEndDate: '2026-12-28',
      forecastCostToman: project.plannedBudgetToman + 4_500_000,
    };
    const diff = compareBaselineWithCurrent(snap, slippedProject, tasks, 160);
    assert.equal(diff.endDateVarianceDays, 8);
    assert.equal(diff.budgetVarianceToman, 4_500_000);
  });

  it('detects overallocated resources (>100% utilization) and overlapping task conflicts', () => {
    const matrix = computeResourceWorkloadMatrix({
      members: seed.pmProjectMembers.filter((m) => m.workspaceId === 'ws-personal-main'),
      tasks: seed.pmTasks.filter((t) => t.workspaceId === 'ws-personal-main'),
      timeEntries: seed.pmTimeEntries.filter((e) => e.workspaceId === 'ws-personal-main'),
      hrmTimesheets: [],
      overallocationThresholdPercent: 100,
      defaultWeeklyCapacityHours: 40,
    });
    const nima = matrix.find((w) => w.employeeId === 'emp-pers-2')!;
    assert.ok(nima, 'must compute workload row for emp-pers-2');
    assert.equal(nima.isOverallocated, true, 'part-time member with overlapping tasks must be flagged overallocated');
    assert.ok(nima.overlappingConflictCount >= 1);
  });

  it('strictly separates Approved Budget, Procurement Commitments, Actual Expenses, and Cash Payments', () => {
    const project = seed.pmProjects.find((p) => p.id === 'prj-pers-1')!;
    const fin = computeProjectFinancialControl({
      project,
      financeBudgets: financeRepo.financeBudgets.filter((b) => b.workspaceId === 'ws-personal-main'),
      financeBudgetLines: financeRepo.financeBudgetLines.filter((b) => b.workspaceId === 'ws-personal-main'),
      financeCommitments: financeRepo.financeCommitments.filter((c) => c.workspaceId === 'ws-personal-main'),
      financeExpenseRecords: financeRepo.financeExpenseRecords.filter((e) => e.workspaceId === 'ws-personal-main'),
      financePurchaseInvoices: financeRepo.financePurchaseInvoices.filter((i) => i.workspaceId === 'ws-personal-main'),
      financeSupplierPayments: financeRepo.financeSupplierPayments.filter((p) => p.workspaceId === 'ws-personal-main'),
      financeSalesInvoices: financeRepo.financeSalesInvoices.filter((s) => s.workspaceId === 'ws-personal-main'),
    });

    assert.equal(fin.approvedBudgetToman, 45_000_000, 'Budget must come from approved Finance budget line');
    assert.equal(fin.procurementCommitmentsToman, 12_000_000, 'Commitments must come from open PO-1405-12');
    assert.equal(fin.actualExpensesToman, 26_000_000, 'Actual = recorded expense (8M) + purchase invoice (18M)');
    assert.equal(fin.cashPaymentsToman, 0, 'Cash paid must remain 0 because neither expense nor PO invoice is paid');
    assert.equal(fin.remainingBudgetAfterCommitmentsToman, 7_000_000);
  });

  it('deduplicates time entries synced with HRM timesheets without double counting', () => {
    const hrmTs = [
      {
        id: 'ts-synced-1',
        workspaceId: 'ws-personal-main',
        employeeId: 'emp-pers-1',
        date: '2026-11-25',
        projectRef: 'prj-pers-1',
        taskRef: 'tsk-pers-4',
        durationMinutes: 120,
        billableFlag: true,
        summary: 'بازبینی نمونه چاپ',
        status: 'submitted' as const,
        createdAt: '2026-11-25',
        updatedAt: '2026-11-25',
      },
    ];
    const pmEntries = [
      {
        id: 'pmte-sync-1',
        workspaceId: 'ws-personal-main',
        projectId: 'prj-pers-1',
        taskId: 'tsk-pers-4',
        employeeId: 'emp-pers-1',
        memberName: 'سارا رضایی',
        date: '2026-11-25',
        durationMinutes: 120,
        billable: true,
        description: 'بازبینی نمونه چاپ',
        source: 'manual' as const,
        linkedHrmTimesheetEntryId: 'ts-synced-1',
        createdAt: '2026-11-25',
      },
    ];
    const sum = computeDeduplicatedProjectTime('prj-pers-1', 'fprj-pers-1', pmEntries, hrmTs);
    assert.equal(sum.totalMinutes, 120, 'linked HRM entry must NOT be counted twice');
    assert.ok(
      hasDuplicateHrmTimesheet(hrmTs, {
        employeeId: 'emp-pers-1',
        date: '2026-11-25',
        projectRef: 'prj-pers-1',
        taskRef: 'tsk-pers-4',
        durationMinutes: 120,
        summary: 'بازبینی نمونه چاپ',
      })
    );
  });

  it('instantiates full project structure (phases, milestones, deliverables, dependent tasks, risks) from template', () => {
    const tpl = seed.pmProjectTemplates[0];
    const built = instantiateProjectFromTemplate({
      template: tpl,
      workspaceId: 'ws-personal-main',
      portfolioId: 'pf-pers-1',
      projectId: 'prj-tpl-new',
      projectCode: 'PRJ-200',
      name: 'پروژه آزمایشی از الگو',
      startDate: '2026-12-01',
      ownerUserId: 'usr-1001',
      ownerName: 'سارا رضایی',
      ownerEmployeeId: 'emp-pers-1',
      taskCodePrefix: 'TSK',
      nextTaskSeqStart: 500,
      nowIso: '2026-11-27',
    });
    assert.equal(built.phases.length, tpl.phases.length);
    assert.equal(built.milestones.length, tpl.phases.length);
    assert.equal(built.deliverables.length, tpl.phases.length);
    assert.ok(built.tasks.length >= 4);
    assert.ok(built.taskDependencies.length >= 3);
  });

  it('enforces project access control for restricted visibility and non-destructive v10 migration', () => {
    assert.equal(
      canActorPerformProjectAction({
        actorRole: 'non_member',
        projectVisibility: 'project_team_only',
        action: 'view_project',
      }),
      false,
      'non-member must NOT view team-only project'
    );
    assert.equal(
      canActorPerformProjectAction({
        actorRole: 'viewer',
        projectVisibility: 'workspace_members',
        action: 'approve_change_request',
      }),
      false,
      'viewer must NOT approve change requests'
    );

    const legacyV9 = { ...financeRepo, schemaVersion: 9 };
    const migrated = migrateRepoToProjectsV10(legacyV9);
    assert.equal(migrated.schemaVersion, PROJECTS_CURRENT_SCHEMA_VERSION);
    assert.equal(migrated.financeProjects.length, legacyV9.financeProjects.length);
    assert.equal(migrated.hrmEmployees.length, legacyV9.hrmEmployees.length);
  });
});
