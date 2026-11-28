import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addHoursIso,
  completeWorkflowTaskEngine,
  computeWorkflowMetrics,
  deepCloneSnapshot,
  dispatchLocalTriggerEventEngine,
  evaluateTimersAndEscalationsEngine,
  instantiateSnapshotFromTemplate,
  startWorkflowInstanceEngine,
  validateWorkflowSnapshot,
  type ActorDirectoryContext,
} from './engine';
import { createInitialWorkflowsSeedSlice } from './seedData';
import type { WorkflowDefinition, WorkflowVersion } from './types';

const TEST_ACTORS: ActorDirectoryContext = {
  currentUserId: 'user-sara',
  currentUserName: 'سارا رضایی',
  workspaceUsers: [
    { userId: 'user-sara', fullName: 'سارا رضایی', roleIds: ['owner', 'hr_manager'] },
    { userId: 'user-amir', fullName: 'امیرحسین کاظمی', roleIds: ['finance', 'sales_manager'] },
    { userId: 'user-niloofar', fullName: 'نیلوفر شریفی', roleIds: ['ops'] },
  ],
  resolveHrmManager: (empId) =>
    empId === 'emp-pers-2' ? { userId: 'user-sara', fullName: 'سارا رضایی' } : null,
  resolveRecordOwner: () => ({ userId: 'user-amir', fullName: 'امیرحسین کاظمی' }),
};

test('Scenario A — Simple Approval: validate, publish, start, approve, complete & preserve audit history', () => {
  const seed = createInitialWorkflowsSeedSlice();
  const tpl = seed.workflowTemplates.find((t) => t.id === 'wtpl-single-approval')!;
  const verId = 'wfv-test-a';
  const snap = instantiateSnapshotFromTemplate(tpl, verId);

  const validation = validateWorkflowSnapshot(snap);
  assert.equal(validation.valid, true, 'Template snapshot should pass 14-point validation');

  const def: WorkflowDefinition = {
    id: 'wdef-test-a',
    workspaceId: 'ws-personal-main',
    name: 'تست تک‌تأییدیه',
    code: 'WF-TEST-A',
    description: 'آزمون سناریوی A',
    category: 'آزمون',
    status: 'active',
    ownerUserId: 'user-sara',
    ownerName: 'سارا رضایی',
    latestVersionId: verId,
    publishedVersionId: verId,
    createdByUserId: 'user-sara',
    createdAt: '2026-11-26',
    updatedAt: '2026-11-26',
    archivedAt: null,
  };
  const ver: WorkflowVersion = {
    id: verId,
    workflowDefinitionId: def.id,
    workspaceId: 'ws-personal-main',
    versionNumber: 1,
    status: 'published',
    changeNote: 'v1',
    publishedAt: '2026-11-26T10:00:00.000Z',
    publishedByUserId: 'user-sara',
    configurationSnapshot: snap,
    createdAt: '2026-11-26',
  };

  let state = {
    ...seed,
    workflowDefinitions: [def, ...seed.workflowDefinitions],
    workflowVersions: [ver, ...seed.workflowVersions],
  };

  const started = startWorkflowInstanceEngine({
    state,
    workspaceId: 'ws-personal-main',
    definitionId: def.id,
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:00:00.000Z',
  });
  assert.equal(started.ok, true);
  assert.ok(started.instanceId);
  state = started.state;

  const task = state.workflowTasks.find((t) => t.workflowInstanceId === started.instanceId);
  assert.ok(task);
  assert.equal(task.status, 'claimed');

  // Record approval
  const approved = completeWorkflowTaskEngine({
    state,
    workspaceId: 'ws-personal-main',
    taskId: task.id,
    actorUserId: 'user-sara',
    actorName: 'سارا رضایی',
    decision: 'approve',
    comment: 'مورد تأیید است',
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T11:00:00.000Z',
  });
  assert.equal(approved.ok, true);
  state = approved.state;

  const inst = state.workflowInstances.find((i) => i.id === started.instanceId)!;
  assert.equal(inst.status, 'completed');
  assert.equal(inst.outcome, 'completed');
  assert.ok(state.workflowEvents.some((e) => e.workflowInstanceId === inst.id && e.eventType === 'approval_recorded'));
  assert.ok(state.workflowEvents.some((e) => e.workflowInstanceId === inst.id && e.eventType === 'instance_completed'));
});

test('Scenario B — Sequential Approval: enforces ordered 2-stage approvers and blocks duplicate round votes', () => {
  let state = createInitialWorkflowsSeedSlice();
  const started = startWorkflowInstanceEngine({
    state,
    workspaceId: 'ws-ava-sales',
    definitionId: 'wdef-ava-procurement',
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:00:00.000Z',
  });
  assert.equal(started.ok, true);
  state = started.state;

  const task = state.workflowTasks.find((t) => t.workflowInstanceId === started.instanceId)!;
  assert.equal(task.approvalMode, 'sequential');
  assert.equal(task.assigneeUserId, 'user-sara');

  // Approver 1 approves -> Approver 2 becomes active
  const step1 = completeWorkflowTaskEngine({
    state,
    workspaceId: 'ws-ava-sales',
    taskId: task.id,
    actorUserId: 'user-sara',
    actorName: 'سارا رضایی',
    decision: 'approve',
    comment: 'تأیید سطح ۱',
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:30:00.000Z',
  });
  assert.equal(step1.ok, true);
  state = step1.state;

  const midTask = state.workflowTasks.find((t) => t.id === task.id)!;
  assert.equal(midTask.assigneeUserId, 'user-amir');
  assert.equal(midTask.sequentialIndex, 1);
  assert.equal(state.workflowInstances.find((i) => i.id === started.instanceId)!.status, 'waiting');

  // Duplicate vote by user-sara in same round is blocked
  const dupVote = completeWorkflowTaskEngine({
    state,
    workspaceId: 'ws-ava-sales',
    taskId: task.id,
    actorUserId: 'user-sara',
    actorName: 'سارا رضایی',
    decision: 'approve',
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:45:00.000Z',
  });
  assert.equal(dupVote.ok, false);
  assert.equal(dupVote.duplicateBlocked, true);

  // Approver 2 approves -> instance completes
  const step2 = completeWorkflowTaskEngine({
    state,
    workspaceId: 'ws-ava-sales',
    taskId: task.id,
    actorUserId: 'user-amir',
    actorName: 'امیرحسین کاظمی',
    decision: 'approve',
    comment: 'تأیید مالی سطح ۲',
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T11:00:00.000Z',
  });
  assert.equal(step2.ok, true);
  state = step2.state;

  const finalInst = state.workflowInstances.find((i) => i.id === started.instanceId)!;
  assert.equal(finalInst.status, 'completed');
  const decisions = state.workflowApprovals.filter((a) => a.workflowTaskId === task.id);
  assert.equal(decisions.length, 2);
});

test('Scenario C — Parallel Approval: waits for both branches and triggers exactly ONE continuation at join', () => {
  let state = createInitialWorkflowsSeedSlice();
  const started = startWorkflowInstanceEngine({
    state,
    workspaceId: 'ws-personal-main',
    definitionId: 'wdef-pers-parallel',
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:00:00.000Z',
  });
  assert.equal(started.ok, true);
  state = started.state;

  const branchTasks = state.workflowTasks.filter((t) => t.workflowInstanceId === started.instanceId);
  assert.equal(branchTasks.length, 2, 'Parallel Split must spawn 2 independent branch tasks');

  // Approve branch 1 -> Join must NOT complete prematurely
  const b1 = completeWorkflowTaskEngine({
    state,
    workspaceId: 'ws-personal-main',
    taskId: branchTasks[0].id,
    actorUserId: 'user-sara',
    actorName: 'سارا رضایی',
    decision: 'approve',
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:20:00.000Z',
  });
  state = b1.state;
  assert.equal(
    state.workflowInstances.find((i) => i.id === started.instanceId)!.status,
    'waiting',
    'Join must wait until second branch completes'
  );

  // Approve branch 2 -> Join completes with single continuation
  const b2 = completeWorkflowTaskEngine({
    state,
    workspaceId: 'ws-personal-main',
    taskId: branchTasks[1].id,
    actorUserId: 'user-amir',
    actorName: 'امیرحسین کاظمی',
    decision: 'approve',
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:40:00.000Z',
  });
  state = b2.state;
  const finalInst = state.workflowInstances.find((i) => i.id === started.instanceId)!;
  assert.equal(finalInst.status, 'completed');
  assert.equal(finalInst.completedJoinStepIds.length, 1);
  const completionEvents = state.workflowEvents.filter(
    (e) => e.workflowInstanceId === finalInst.id && e.eventType === 'instance_completed'
  );
  assert.equal(completionEvents.length, 1, 'Exactly one completion continuation must occur');
});

test('Scenario D, E, F & I — Cross-Module Trigger Idempotency (HRM Leave, Registration, CRM Lead) & Domain Action Boundary', () => {
  let state = createInitialWorkflowsSeedSlice();
  let domainLeaveHookCalls = 0;

  // Scenario D + I: Emit HR leave trigger twice with same triggerEventId -> only ONE instance starts
  const firstEmit = dispatchLocalTriggerEventEngine({
    state,
    workspaceId: 'ws-personal-main',
    sourceModule: 'hrm',
    sourceEvent: 'hr_leave_submitted',
    sourceEntityType: 'hrm_leave_request',
    sourceEntityId: 'lr-test-88',
    sourceEntityLabel: 'مرخصی استحقاقی نیما',
    triggerEventId: 'evt-hr-unique-88',
    variables: { employeeId: 'emp-pers-2', leaveRequestId: 'lr-test-88', days: 2 },
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:00:00.000Z',
  });
  assert.equal(firstEmit.startedInstanceIds.length, 1);
  state = firstEmit.state;

  const dupEmit = dispatchLocalTriggerEventEngine({
    state,
    workspaceId: 'ws-personal-main',
    sourceModule: 'hrm',
    sourceEvent: 'hr_leave_submitted',
    sourceEntityType: 'hrm_leave_request',
    sourceEntityId: 'lr-test-88',
    sourceEntityLabel: 'مرخصی استحقاقی نیما',
    triggerEventId: 'evt-hr-unique-88',
    variables: { employeeId: 'emp-pers-2', leaveRequestId: 'lr-test-88', days: 2 },
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:01:00.000Z',
  });
  assert.equal(dupEmit.startedInstanceIds.length, 0);
  assert.equal(dupEmit.duplicateBlockedCount, 1);

  // Manager resolved from HRM & approved -> controlled domain executor invoked
  const task = state.workflowTasks.find((t) => t.workflowInstanceId === firstEmit.startedInstanceIds[0])!;
  assert.equal(task.assigneeUserId, 'user-sara');

  const done = completeWorkflowTaskEngine({
    state,
    workspaceId: 'ws-personal-main',
    taskId: task.id,
    actorUserId: 'user-sara',
    actorName: 'سارا رضایی',
    decision: 'approve',
    actors: TEST_ACTORS,
    actionExecutor: ({ action }) => {
      if (action.actionKey === 'hrm_apply_leave_decision') {
        domainLeaveHookCalls += 1;
        return { ok: true, summary: 'دامنه HRM مرخصی را تأیید و مانده را به‌روزرسانی کرد.' };
      }
      return { ok: true, summary: 'ok' };
    },
    nowIso: '2026-11-26T10:30:00.000Z',
  });
  assert.equal(done.ok, true);
  assert.equal(domainLeaveHookCalls, 1);

  // Scenario E: Registration capacity violation returned honestly as failed action (never bypassed)
  const regEmit = dispatchLocalTriggerEventEngine({
    state: done.state,
    workspaceId: 'ws-personal-main',
    sourceModule: 'registrations',
    sourceEvent: 'registration_submitted',
    sourceEntityType: 'registration',
    sourceEntityId: 'reg-cap-full',
    sourceEntityLabel: 'ثبت‌نام ظرفیت تکمیل',
    triggerEventId: 'evt-reg-cap-1',
    variables: { registrationId: 'reg-cap-full' },
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:40:00.000Z',
  });
  assert.equal(regEmit.startedInstanceIds.length, 1);
  const regTask = regEmit.state.workflowTasks.find(
    (t) => t.workflowInstanceId === regEmit.startedInstanceIds[0]
  )!;
  const capFail = completeWorkflowTaskEngine({
    state: regEmit.state,
    workspaceId: 'ws-personal-main',
    taskId: regTask.id,
    actorUserId: 'user-sara',
    actorName: 'سارا رضایی',
    decision: 'approve',
    actors: TEST_ACTORS,
    actionExecutor: () => ({
      ok: false,
      summary: 'خطای ظرفیت',
      errorMessage: 'ظرفیت برنامه ثبت‌نام تکمیل است.',
    }),
    nowIso: '2026-11-26T10:45:00.000Z',
  });
  const regInst = capFail.state.workflowInstances.find(
    (i) => i.id === regEmit.startedInstanceIds[0]
  )!;
  assert.equal(regInst.status, 'failed');
  assert.match(regInst.failureReason ?? '', /ظرفیت/);

  // Scenario F: CRM Lead qualified conditional route (score >= 70 goes to manager approval)
  const crmEmit = dispatchLocalTriggerEventEngine({
    state: capFail.state,
    workspaceId: 'ws-ava-sales',
    sourceModule: 'crm',
    sourceEvent: 'crm_lead_qualified',
    sourceEntityType: 'crm_lead',
    sourceEntityId: 'lead-ava-1',
    sourceEntityLabel: 'سرنخ سازمانی امتیاز ۸۵',
    triggerEventId: 'evt-crm-85',
    variables: { leadId: 'lead-ava-1', score: 85 },
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T11:00:00.000Z',
  });
  assert.equal(crmEmit.startedInstanceIds.length, 1);
  const crmTask = crmEmit.state.workflowTasks.find(
    (t) => t.workflowInstanceId === crmEmit.startedInstanceIds[0]
  )!;
  assert.equal(crmTask.assigneeUserId, 'user-amir', 'Record owner should be resolved from CRM');
});

test('Scenario G — Versioning: Instance A continues on immutable v1 after v2 is published for Instance B', () => {
  let state = createInitialWorkflowsSeedSlice();
  const def = state.workflowDefinitions.find((d) => d.id === 'wdef-pers-hr-leave')!;
  const v1 = state.workflowVersions.find((v) => v.id === def.publishedVersionId)!;

  // Start Instance A on v1
  const instARes = startWorkflowInstanceEngine({
    state,
    workspaceId: 'ws-personal-main',
    definitionId: def.id,
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:00:00.000Z',
  });
  state = instARes.state;

  // Create & publish v2 with a cloned snapshot
  const v2Id = 'wfv-pers-hr-2';
  const v2Snap = deepCloneSnapshot(v1.configurationSnapshot);
  v2Snap.steps[1].name = 'تأیید نسخه دوم مدیر مستقیم';
  const v2: WorkflowVersion = {
    id: v2Id,
    workflowDefinitionId: def.id,
    workspaceId: 'ws-personal-main',
    versionNumber: 2,
    status: 'published',
    changeNote: 'نسخه ۲ با متن جدید گام تأیید',
    publishedAt: '2026-11-26T10:05:00.000Z',
    publishedByUserId: 'user-sara',
    configurationSnapshot: v2Snap,
    createdAt: '2026-11-26',
  };
  state = {
    ...state,
    workflowVersions: [v2, ...state.workflowVersions],
    workflowDefinitions: state.workflowDefinitions.map((d) =>
      d.id === def.id ? { ...d, latestVersionId: v2Id, publishedVersionId: v2Id } : d
    ),
  };

  // Start Instance B -> uses v2
  const instBRes = startWorkflowInstanceEngine({
    state,
    workspaceId: 'ws-personal-main',
    definitionId: def.id,
    actors: TEST_ACTORS,
    nowIso: '2026-11-26T10:10:00.000Z',
  });
  state = instBRes.state;

  const instA = state.workflowInstances.find((i) => i.id === instARes.instanceId)!;
  const instB = state.workflowInstances.find((i) => i.id === instBRes.instanceId)!;
  assert.equal(instA.workflowVersionId, v1.id);
  assert.equal(instA.versionNumber, 1);
  assert.equal(instB.workflowVersionId, v2.id);
  assert.equal(instB.versionNumber, 2);
});

test('Scenario H & J — Timeout Escalation with Deterministic Demo Clock + Validation Cycle Guard + Derived Metrics', () => {
  let state = createInitialWorkflowsSeedSlice();

  // Advance deterministic demo clock past wtmr-seed-1 (due 2026-11-26T14:00:00.000Z)
  const futureClock = addHoursIso('2026-11-26T10:00:00.000Z', 10); // 20:00Z
  const esc = evaluateTimersAndEscalationsEngine({
    state,
    workspaceId: 'ws-personal-main',
    nowIso: futureClock,
    actors: TEST_ACTORS,
  });
  assert.equal(esc.firedCount, 1);
  assert.equal(esc.escalatedCount, 1);
  state = esc.state;

  // Verify original assignment preserved AND escalation assignment added, approval NOT auto-approved
  const task = state.workflowTasks.find((t) => t.id === 'wtask-pers-1')!;
  assert.equal(task.status, 'claimed', 'Timeout must NOT silently approve or reject');
  assert.equal(task.escalatedCount, 1);
  const assignHist = state.workflowAssignments.filter((a) => a.workflowTaskId === 'wtask-pers-1');
  assert.equal(assignHist.length, 2, 'Original assignment + escalation assignment must both be preserved');

  // Verify JSON serialization round-trip (Scenario J browser persistence)
  const restored = JSON.parse(JSON.stringify(state));
  assert.equal(restored.workflowInstances.length, state.workflowInstances.length);
  assert.equal(restored.workflowDemoClockIso, futureClock);

  // Verify validator catches automatic infinite cycle
  const badSnap = deepCloneSnapshot(state.workflowVersions[0].configurationSnapshot);
  badSnap.steps = [
    { id: 's1', workflowVersionId: 'v', key: 'start', name: 'Start', description: '', stepType: 'start', configuration: {}, order: 1, createdAt: '2026-11-26' },
    { id: 's2', workflowVersionId: 'v', key: 'c1', name: 'Cond 1', description: '', stepType: 'condition', configuration: {}, order: 2, createdAt: '2026-11-26' },
    { id: 's3', workflowVersionId: 'v', key: 'c2', name: 'Cond 2', description: '', stepType: 'condition', configuration: {}, order: 3, createdAt: '2026-11-26' },
    { id: 's4', workflowVersionId: 'v', key: 'end', name: 'End', description: '', stepType: 'end', configuration: { endOutcome: 'completed' }, order: 4, createdAt: '2026-11-26' },
  ];
  badSnap.transitions = [
    { id: 't1', workflowVersionId: 'v', sourceStepId: 's1', targetStepId: 's2', label: '', transitionType: 'unconditional', priority: 1, isDefault: true },
    { id: 't2', workflowVersionId: 'v', sourceStepId: 's2', targetStepId: 's3', label: '', transitionType: 'unconditional', priority: 1, isDefault: true },
    { id: 't3', workflowVersionId: 'v', sourceStepId: 's3', targetStepId: 's2', label: 'loop', transitionType: 'unconditional', priority: 1, isDefault: true },
    { id: 't4', workflowVersionId: 'v', sourceStepId: 's3', targetStepId: 's4', label: 'exit', transitionType: 'unconditional', priority: 2, isDefault: false },
  ];
  const badVal = validateWorkflowSnapshot(badSnap);
  assert.equal(badVal.valid, false);
  assert.ok(badVal.findings.some((f) => f.code === 'AUTOMATIC_INFINITE_CYCLE'));

  // Derived metrics check
  const metrics = computeWorkflowMetrics({
    workspaceId: 'ws-personal-main',
    currentUserId: 'user-sara',
    nowIso: futureClock,
    definitions: state.workflowDefinitions,
    instances: state.workflowInstances,
    tasks: state.workflowTasks,
    approvals: state.workflowApprovals,
    events: state.workflowEvents,
  });
  assert.equal(metrics.timeoutCount, 1);
  assert.equal(metrics.completedInstances, 1);
  assert.equal(metrics.avgCompletionHours, 3.5);
});
