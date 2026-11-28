import type {
  ApprovalDecision,
  ApprovalDecisionChoice,
  WorkflowActionDefinition,
  WorkflowActionExecution,
  WorkflowActionInboxItem,
  WorkflowActionKey,
  WorkflowAssignment,
  WorkflowAssignmentRule,
  WorkflowConditionGroup,
  WorkflowConditionLeaf,
  WorkflowConditionOperator,
  WorkflowConfigurationSnapshot,
  WorkflowDefinition,
  WorkflowEvent,
  WorkflowEventType,
  WorkflowExecutionToken,
  WorkflowInstance,
  WorkflowMetricsSummary,
  WorkflowSourceModule,
  WorkflowStep,
  WorkflowTask,
  WorkflowTemplate,
  WorkflowTimer,
  WorkflowTransition,
  WorkflowValidationFinding,
  WorkflowValidationResult,
  WorkflowVersion,
  WorkflowsRepositorySlice,
} from './types';

/* ==================== Constants & Controlled Action Registry ==================== */

export const SUPPORTED_OPERATORS: ReadonlySet<WorkflowConditionOperator> = new Set([
  'equals',
  'not_equals',
  'gt',
  'gte',
  'lt',
  'lte',
  'contains',
  'in_list',
  'not_in_list',
  'is_empty',
  'is_not_empty',
  'date_before',
  'date_after',
]);

export const SUPPORTED_ACTION_KEYS: ReadonlySet<WorkflowActionKey> = new Set([
  'update_source_status',
  'create_module_task',
  'create_notification',
  'assign_user',
  'set_variable',
  'append_activity_comment',
  'record_approval_audit',
  'hrm_apply_leave_decision',
  'registration_apply_review',
  'crm_apply_lead_review',
  'open_followup_workflow',
  'link_record',
]);

const MAX_AUTO_HOPS_PER_TICK = 40;

let engineSeq = 1;
export function wfMakeId(prefix: string): string {
  engineSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${engineSeq.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 5)}`;
}

export function addHoursIso(baseIso: string, hours: number): string {
  const ms = Date.parse(baseIso);
  const safeMs = Number.isFinite(ms) ? ms : Date.now();
  return new Date(safeMs + hours * 3_600_000).toISOString();
}

export function deepCloneSnapshot(snapshot: WorkflowConfigurationSnapshot): WorkflowConfigurationSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as WorkflowConfigurationSnapshot;
}

/* ==================== 1. Deterministic Condition Evaluator (Zero JS Eval) ==================== */

function isEmptyValue(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === 'string') return v.trim().length === 0;
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

export function evaluateConditionLeaf(
  leaf: WorkflowConditionLeaf,
  variables: Record<string, unknown>
): boolean {
  const actual = variables[leaf.fieldKey];
  const expected = leaf.value;

  switch (leaf.operator) {
    case 'equals':
      return String(actual ?? '') === String(expected ?? '');
    case 'not_equals':
      return String(actual ?? '') !== String(expected ?? '');
    case 'gt':
      return Number(actual) > Number(expected);
    case 'gte':
      return Number(actual) >= Number(expected);
    case 'lt':
      return Number(actual) < Number(expected);
    case 'lte':
      return Number(actual) <= Number(expected);
    case 'contains':
      if (Array.isArray(actual)) {
        return actual.map(String).includes(String(expected ?? ''));
      }
      return String(actual ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    case 'in_list': {
      const list = Array.isArray(expected)
        ? expected.map(String)
        : String(expected ?? '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
      return list.includes(String(actual ?? ''));
    }
    case 'not_in_list': {
      const list = Array.isArray(expected)
        ? expected.map(String)
        : String(expected ?? '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
      return !list.includes(String(actual ?? ''));
    }
    case 'is_empty':
      return isEmptyValue(actual);
    case 'is_not_empty':
      return !isEmptyValue(actual);
    case 'date_before': {
      const a = Date.parse(String(actual ?? ''));
      const b = Date.parse(String(expected ?? ''));
      return Number.isFinite(a) && Number.isFinite(b) && a < b;
    }
    case 'date_after': {
      const a = Date.parse(String(actual ?? ''));
      const b = Date.parse(String(expected ?? ''));
      return Number.isFinite(a) && Number.isFinite(b) && a > b;
    }
    default:
      return false;
  }
}

export function evaluateConditionGroup(
  group: WorkflowConditionGroup,
  variables: Record<string, unknown>
): boolean {
  if (!group.items || group.items.length === 0) return true;
  const evalItem = (item: WorkflowConditionLeaf | WorkflowConditionGroup): boolean =>
    item.kind === 'leaf' ? evaluateConditionLeaf(item, variables) : evaluateConditionGroup(item, variables);

  if (group.logic === 'AND') return group.items.every(evalItem);
  if (group.logic === 'OR') return group.items.some(evalItem);
  if (group.logic === 'NOT') return !group.items.every(evalItem);
  return false;
}

function collectConditionLeaves(group: WorkflowConditionGroup): WorkflowConditionLeaf[] {
  const out: WorkflowConditionLeaf[] = [];
  for (const item of group.items) {
    if (item.kind === 'leaf') out.push(item);
    else out.push(...collectConditionLeaves(item));
  }
  return out;
}

/* ==================== 2. 14-Point Pre-Publication Workflow Validator ==================== */

export interface ValidationContext {
  workspaceFormIds?: string[];
  workspaceFormVersionIds?: string[];
  workspaceWorkflowCodes?: string[];
}

export function isWorkflowCodeUnique(
  code: string,
  workspaceId: string,
  definitions: WorkflowDefinition[],
  excludeDefinitionId?: string
): boolean {
  const clean = code.trim().toLowerCase();
  if (!clean) return false;
  return !definitions.some(
    (d) =>
      d.workspaceId === workspaceId &&
      d.id !== excludeDefinitionId &&
      d.code.trim().toLowerCase() === clean
  );
}

export function validateWorkflowSnapshot(
  snapshot: WorkflowConfigurationSnapshot,
  context: ValidationContext = {}
): WorkflowValidationResult {
  const findings: WorkflowValidationFinding[] = [];
  const { steps, transitions, conditions, actions, assignmentRules, timeoutRules, variables, triggers } =
    snapshot;

  const stepById = new Map(steps.map((s) => [s.id, s]));
  const conditionById = new Map(conditions.map((c) => [c.id, c]));
  const actionById = new Map(actions.map((a) => [a.id, a]));
  const assignById = new Map(assignmentRules.map((r) => [r.id, r]));
  const timeoutById = new Map(timeoutRules.map((t) => [t.id, t]));
  const declaredVarKeys = new Set([
    ...variables.map((v) => v.key),
    'decision',
    'outcome',
    'sourceEntityId',
    'sourceModule',
    'amount',
    'days',
    'priority',
    'department',
    'employeeId',
    'leaveRequestId',
    'registrationId',
    'leadId',
    'score',
  ]);

  // Rule 1: Exactly one Start step
  const startSteps = steps.filter((s) => s.stepType === 'start');
  if (startSteps.length !== 1) {
    findings.push({
      severity: 'error',
      code: 'START_STEP_COUNT',
      message:
        startSteps.length === 0
          ? 'گردش کار باید دقیقاً یک گام شروع (Start) داشته باشد.'
          : 'گردش کار نمی‌تواند بیش از یک گام شروع (Start) داشته باشد.',
    });
  }

  // Rule 13: Unique step keys within version
  const keyCounts = new Map<string, number>();
  for (const s of steps) {
    const k = s.key.trim().toLowerCase();
    if (!k) {
      findings.push({
        severity: 'error',
        code: 'EMPTY_STEP_KEY',
        stepId: s.id,
        message: `گام «${s.name}» فاقد کلید یکتا است.`,
      });
    } else {
      keyCounts.set(k, (keyCounts.get(k) ?? 0) + 1);
    }
  }
  for (const [k, count] of keyCounts.entries()) {
    if (count > 1) {
      findings.push({
        severity: 'error',
        code: 'DUPLICATE_STEP_KEY',
        message: `کلید گام «${k}» در این نسخه تکراری است.`,
      });
    }
  }

  // Rule 3: All transition references must exist in this version
  const outgoing = new Map<string, WorkflowTransition[]>();
  const incoming = new Map<string, WorkflowTransition[]>();
  for (const tr of transitions) {
    if (!stepById.has(tr.sourceStepId) || !stepById.has(tr.targetStepId)) {
      findings.push({
        severity: 'error',
        code: 'INVALID_TRANSITION_REF',
        message: `انتقال «${tr.label || tr.id}» به گام نامعتبر اشاره می‌کند.`,
      });
      continue;
    }
    if (tr.conditionId && !conditionById.has(tr.conditionId)) {
      findings.push({
        severity: 'error',
        code: 'INVALID_TRANSITION_CONDITION',
        stepId: tr.sourceStepId,
        message: `شرط متصل به انتقال «${tr.label}» در این نسخه یافت نشد.`,
      });
    }
    const listOut = outgoing.get(tr.sourceStepId) ?? [];
    listOut.push(tr);
    outgoing.set(tr.sourceStepId, listOut);

    const listIn = incoming.get(tr.targetStepId) ?? [];
    listIn.push(tr);
    incoming.set(tr.targetStepId, listIn);
  }

  // Rule 2 & 4: Reachability from Start -> at least one End step & detect unreachable steps
  const reachable = new Set<string>();
  if (startSteps.length === 1) {
    const queue = [startSteps[0].id];
    reachable.add(startSteps[0].id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const tr of outgoing.get(curr) ?? []) {
        if (!reachable.has(tr.targetStepId)) {
          reachable.add(tr.targetStepId);
          queue.push(tr.targetStepId);
        }
      }
    }
  }

  const endSteps = steps.filter((s) => s.stepType === 'end');
  const reachableEnds = endSteps.filter((s) => reachable.has(s.id));
  if (reachableEnds.length === 0) {
    findings.push({
      severity: 'error',
      code: 'NO_REACHABLE_END',
      message: 'حداقل یک گام پایان (End) قابل دسترس از گام شروع الزامی است.',
    });
  }

  for (const s of steps) {
    if (startSteps.length === 1 && !reachable.has(s.id)) {
      findings.push({
        severity: 'error',
        code: 'UNREACHABLE_STEP',
        stepId: s.id,
        message: `گام «${s.name}» از گام شروع قابل دسترس نیست (بدون مسیر ورودی).`,
      });
    }
    if (s.stepType !== 'end' && (outgoing.get(s.id)?.length ?? 0) === 0) {
      findings.push({
        severity: 'error',
        code: 'DEAD_END_STEP',
        stepId: s.id,
        message: `گام غیرپایانی «${s.name}» هیچ مسیر خروجی (Transition) ندارد.`,
      });
    }
  }

  // Rule 5 & 11: Validate conditions (supported operators + declared variables)
  for (const cond of conditions) {
    const leaves = collectConditionLeaves(cond.expression);
    for (const leaf of leaves) {
      if (!SUPPORTED_OPERATORS.has(leaf.operator)) {
        findings.push({
          severity: 'error',
          code: 'UNSUPPORTED_OPERATOR',
          message: `عملگر «${String(leaf.operator)}» در شرط «${cond.name}» پشتیبانی نمی‌شود.`,
        });
      }
      if (!leaf.fieldKey || !declaredVarKeys.has(leaf.fieldKey)) {
        findings.push({
          severity: 'error',
          code: 'UNDEFINED_VARIABLE',
          message: `متغیر «${leaf.fieldKey || 'خالی'}» در شرط «${cond.name}» تعریف نشده است.`,
        });
      }
    }
  }

  // Rule 6, 7, 8, 9, 10: Step-specific validations
  const parallelSplits = steps.filter((s) => s.stepType === 'parallel_split');
  const parallelJoins = steps.filter((s) => s.stepType === 'parallel_join');

  for (const s of steps) {
    if (s.stepType === 'human_task' || s.stepType === 'approval') {
      if (!s.assignmentRuleId || !assignById.has(s.assignmentRuleId)) {
        findings.push({
          severity: 'error',
          code: 'MISSING_ASSIGNMENT_RULE',
          stepId: s.id,
          message: `گام «${s.name}» باید قاعده تخصیص مسئول/تأییدکننده معتبر داشته باشد.`,
        });
      } else {
        const rule = assignById.get(s.assignmentRuleId)!;
        if (
          rule.strategy === 'specific_user' &&
          (!rule.targetUserIds || rule.targetUserIds.length === 0)
        ) {
          findings.push({
            severity: 'error',
            code: 'INVALID_ASSIGNMENT_USERS',
            stepId: s.id,
            message: `قاعده تخصیص گام «${s.name}» فاقد کاربر مشخص است.`,
          });
        }
        if (
          rule.strategy === 'approver_group' &&
          (!rule.orderedApproverUserIds || rule.orderedApproverUserIds.length === 0)
        ) {
          findings.push({
            severity: 'error',
            code: 'EMPTY_APPROVER_GROUP',
            stepId: s.id,
            message: `گروه تأییدکنندگان در گام «${s.name}» خالی است.`,
          });
        }
      }
    }

    if (s.stepType === 'automated_action') {
      const actionId = s.configuration.actionDefinitionId;
      const actionDef = actionId ? actionById.get(actionId) : undefined;
      if (!actionDef) {
        findings.push({
          severity: 'error',
          code: 'MISSING_ACTION_DEFINITION',
          stepId: s.id,
          message: `گام عملیات خودکار «${s.name}» به هیچ عملیات معتبری متصل نیست.`,
        });
      } else if (!SUPPORTED_ACTION_KEYS.has(actionDef.actionKey)) {
        findings.push({
          severity: 'error',
          code: 'UNSUPPORTED_ACTION',
          stepId: s.id,
          message: `عملیات «${actionDef.actionKey}» در رجیستری کنترل‌شده پشتیبانی نمی‌شود.`,
        });
      }
    }

    if (s.stepType === 'wait') {
      const mode = s.configuration.waitMode ?? 'duration_hours';
      if (mode === 'duration_hours' && (!s.configuration.waitDurationHours || s.configuration.waitDurationHours <= 0)) {
        findings.push({
          severity: 'error',
          code: 'INVALID_WAIT_DURATION',
          stepId: s.id,
          message: `مدت انتظار در گام «${s.name}» باید بزرگ‌تر از صفر باشد.`,
        });
      }
      if (mode === 'fixed_datetime' && !s.configuration.waitUntilIso) {
        findings.push({
          severity: 'error',
          code: 'MISSING_WAIT_DATETIME',
          stepId: s.id,
          message: `تاریخ و زمان هدف در گام انتظار «${s.name}» مشخص نشده است.`,
        });
      }
    }

    if (s.timeoutRuleId) {
      const trule = timeoutById.get(s.timeoutRuleId);
      if (!trule || trule.deadlineHours <= 0) {
        findings.push({
          severity: 'error',
          code: 'INVALID_TIMEOUT_RULE',
          stepId: s.id,
          message: `تنظیمات مهلت زمانی (Timeout) در گام «${s.name}» نامعتبر است.`,
        });
      }
    }

    if (s.stepType === 'parallel_split') {
      const outCount = outgoing.get(s.id)?.length ?? 0;
      if (outCount < 2) {
        findings.push({
          severity: 'error',
          code: 'PARALLEL_SPLIT_BRANCHES',
          stepId: s.id,
          message: `گام انشعاب موازی «${s.name}» باید حداقل ۲ شاخه خروجی داشته باشد.`,
        });
      }
    }

    if (s.stepType === 'parallel_join') {
      const inCount = incoming.get(s.id)?.length ?? 0;
      if (inCount < 2) {
        findings.push({
          severity: 'error',
          code: 'PARALLEL_JOIN_INPUTS',
          stepId: s.id,
          message: `گام تجمیع موازی «${s.name}» باید حداقل ۲ مسیر ورودی داشته باشد.`,
        });
      }
    }

    // Rule 7: Referenced Forms validation for workspace
    if (s.configuration.formId && context.workspaceFormIds) {
      if (!context.workspaceFormIds.includes(s.configuration.formId)) {
        findings.push({
          severity: 'error',
          code: 'INVALID_WORKSPACE_FORM',
          stepId: s.id,
          message: `فرم متصل به گام «${s.name}» متعلق به این فضای کاری نیست.`,
        });
      }
    }
  }

  // Rule 8: Parallel split compatibility with join or explicit independent ends
  if (parallelSplits.length > 0 && parallelJoins.length === 0 && reachableEnds.length < 2) {
    findings.push({
      severity: 'warning',
      code: 'PARALLEL_SPLIT_NO_JOIN',
      message:
        'انشعاب موازی بدون گام تجمیع (Parallel Join) تعریف شده است؛ شاخه‌ها به‌صورت مستقل به گام پایان می‌رسند.',
    });
  }

  // Rule 7b: Trigger form reference validation
  for (const trig of triggers) {
    if (trig.formId && context.workspaceFormIds && !context.workspaceFormIds.includes(trig.formId)) {
      findings.push({
        severity: 'error',
        code: 'INVALID_TRIGGER_FORM',
        message: `فرم متصل به محرک «${trig.triggerKey}» در این فضای کاری یافت نشد.`,
      });
    }
  }

  // Rule 12: Prevent automatic infinite cycles (cycles containing ONLY auto steps without human/approval/wait boundary or maxIterations)
  const isAutomaticStep = (st: WorkflowStep) =>
    st.stepType === 'start' ||
    st.stepType === 'condition' ||
    st.stepType === 'automated_action' ||
    st.stepType === 'parallel_split' ||
    st.stepType === 'parallel_join';

  const color = new Map<string, number>(); // 0=unvisited, 1=visiting, 2=done
  const dfsAutoCycle = (stepId: string): boolean => {
    const st = stepById.get(stepId);
    if (!st || !isAutomaticStep(st)) return false;
    color.set(stepId, 1);
    for (const tr of outgoing.get(stepId) ?? []) {
      const next = stepById.get(tr.targetStepId);
      if (!next || !isAutomaticStep(next)) continue;
      if (color.get(next.id) === 1 && !next.configuration.maxIterations) {
        return true;
      }
      if (!color.get(next.id) && dfsAutoCycle(next.id)) return true;
    }
    color.set(stepId, 2);
    return false;
  };

  for (const s of steps) {
    if (!color.get(s.id) && dfsAutoCycle(s.id)) {
      findings.push({
        severity: 'error',
        code: 'AUTOMATIC_INFINITE_CYCLE',
        stepId: s.id,
        message:
          'حلقه خودکار بی‌نهایت (بدون گام انسانی، انتظار یا سقف تکرار) شناسایی شد و قابل انتشار نیست.',
      });
      break;
    }
  }

  return {
    valid: findings.every((f) => f.severity !== 'error'),
    findings,
  };
}

/* ==================== 3. Template Instantiation (Fresh IDs & Clean Remapping) ==================== */

export function instantiateSnapshotFromTemplate(
  template: WorkflowTemplate,
  targetVersionId: string
): WorkflowConfigurationSnapshot {
  const src = deepCloneSnapshot(template.snapshot);
  const stepMap = new Map<string, string>();
  const condMap = new Map<string, string>();
  const assignMap = new Map<string, string>();
  const timeoutMap = new Map<string, string>();
  const actionMap = new Map<string, string>();

  const conditions = src.conditions.map((c) => {
    const newId = wfMakeId('wcond');
    condMap.set(c.id, newId);
    return { ...c, id: newId, workflowVersionId: targetVersionId };
  });

  const assignmentRules = src.assignmentRules.map((r) => {
    const newId = wfMakeId('wasg');
    assignMap.set(r.id, newId);
    return { ...r, id: newId, workflowVersionId: targetVersionId };
  });

  const timeoutRules = src.timeoutRules.map((t) => {
    const newId = wfMakeId('wtmo');
    timeoutMap.set(t.id, newId);
    return { ...t, id: newId, workflowVersionId: targetVersionId };
  });

  const actions = src.actions.map((a) => {
    const newId = wfMakeId('wact');
    actionMap.set(a.id, newId);
    return { ...a, id: newId, workflowVersionId: targetVersionId };
  });

  const steps = src.steps.map((s) => {
    const newId = wfMakeId('wstep');
    stepMap.set(s.id, newId);
    return {
      ...s,
      id: newId,
      workflowVersionId: targetVersionId,
      assignmentRuleId: s.assignmentRuleId ? (assignMap.get(s.assignmentRuleId) ?? null) : null,
      timeoutRuleId: s.timeoutRuleId ? (timeoutMap.get(s.timeoutRuleId) ?? null) : null,
      configuration: {
        ...s.configuration,
        conditionId: s.configuration.conditionId
          ? condMap.get(s.configuration.conditionId)
          : undefined,
        actionDefinitionId: s.configuration.actionDefinitionId
          ? actionMap.get(s.configuration.actionDefinitionId)
          : undefined,
      },
    };
  });

  const transitions = src.transitions.map((tr) => ({
    ...tr,
    id: wfMakeId('wtr'),
    workflowVersionId: targetVersionId,
    sourceStepId: stepMap.get(tr.sourceStepId) ?? tr.sourceStepId,
    targetStepId: stepMap.get(tr.targetStepId) ?? tr.targetStepId,
    conditionId: tr.conditionId ? (condMap.get(tr.conditionId) ?? null) : null,
  }));

  const triggers = src.triggers.map((trig) => ({
    ...trig,
    id: wfMakeId('wtrg'),
    workflowVersionId: targetVersionId,
  }));

  return {
    variables: src.variables,
    steps,
    transitions,
    conditions,
    triggers,
    actions,
    assignmentRules,
    timeoutRules,
    formReferences: src.formReferences,
  };
}

/* ==================== 4. Assignment & Approver Resolver ==================== */

export interface ActorDirectoryContext {
  currentUserId: string;
  currentUserName: string;
  workspaceUsers: Array<{ userId: string; fullName: string; roleIds: string[] }>;
  /** Optional HRM manager resolution callback for hrm_manager strategy */
  resolveHrmManager?: (employeeId?: string | null) => { userId: string; fullName: string } | null;
  /** Optional source record owner resolution callback */
  resolveRecordOwner?: (
    sourceModule: WorkflowSourceModule | null,
    sourceEntityId: string | null
  ) => { userId: string; fullName: string } | null;
}

export interface ResolvedAssignment {
  assigneeUserId: string | null;
  assigneeName: string;
  assigneeRoleId: string | null;
  candidateUserIds: string[];
  orderedApproverIds: string[];
  reason: string;
}

export function resolveAssignmentRule(
  rule: WorkflowAssignmentRule | undefined,
  instance: WorkflowInstance,
  actors: ActorDirectoryContext
): ResolvedAssignment {
  if (!rule) {
    return {
      assigneeUserId: actors.currentUserId,
      assigneeName: actors.currentUserName,
      assigneeRoleId: null,
      candidateUserIds: [actors.currentUserId],
      orderedApproverIds: [actors.currentUserId],
      reason: 'تخصیص پیش‌فرض به کاربر آغازگر',
    };
  }

  const lookupName = (uid: string): string => {
    if (rule.orderedApproverNames?.[uid]) return rule.orderedApproverNames[uid];
    const found = actors.workspaceUsers.find((u) => u.userId === uid);
    return found?.fullName ?? uid;
  };

  switch (rule.strategy) {
    case 'specific_user': {
      const uid = rule.targetUserIds?.[0] ?? rule.fallbackUserId ?? actors.currentUserId;
      return {
        assigneeUserId: uid,
        assigneeName: lookupName(uid),
        assigneeRoleId: null,
        candidateUserIds: rule.targetUserIds?.length ? rule.targetUserIds : [uid],
        orderedApproverIds: rule.targetUserIds?.length ? rule.targetUserIds : [uid],
        reason: `تخصیص مستقیم به کاربر مجاز (${lookupName(uid)})`,
      };
    }
    case 'approver_group': {
      const list =
        rule.orderedApproverUserIds && rule.orderedApproverUserIds.length > 0
          ? rule.orderedApproverUserIds
          : [rule.fallbackUserId ?? actors.currentUserId];
      const first = list[0];
      return {
        assigneeUserId: first,
        assigneeName: lookupName(first),
        assigneeRoleId: null,
        candidateUserIds: list,
        orderedApproverIds: list,
        reason: `گروه تأییدکنندگان (${list.length} نفر)`,
      };
    }
    case 'hrm_manager': {
      const empId = String(instance.currentVariables.employeeId ?? '');
      const mgr = actors.resolveHrmManager?.(empId || null);
      if (mgr) {
        return {
          assigneeUserId: mgr.userId,
          assigneeName: mgr.fullName,
          assigneeRoleId: null,
          candidateUserIds: [mgr.userId],
          orderedApproverIds: [mgr.userId],
          reason: `مدیر مستقیم از ساختار HRM (${mgr.fullName})`,
        };
      }
      const fb = rule.fallbackUserId ?? actors.currentUserId;
      return {
        assigneeUserId: fb,
        assigneeName: lookupName(fb),
        assigneeRoleId: null,
        candidateUserIds: [fb],
        orderedApproverIds: [fb],
        reason: 'مدیر مستقیم در دسترس نبود؛ ارجاع به کاربر جایگزین مجاز',
      };
    }
    case 'record_owner': {
      const owner = actors.resolveRecordOwner?.(instance.sourceModule, instance.sourceEntityId);
      const uid = owner?.userId ?? rule.fallbackUserId ?? actors.currentUserId;
      const name = owner?.fullName ?? lookupName(uid);
      return {
        assigneeUserId: uid,
        assigneeName: name,
        assigneeRoleId: null,
        candidateUserIds: [uid],
        orderedApproverIds: [uid],
        reason: `مالک رکورد مرتبط (${name})`,
      };
    }
    case 'workspace_role':
    case 'organization_role': {
      const matching = actors.workspaceUsers.filter((u) =>
        rule.targetRoleId ? u.roleIds.includes(rule.targetRoleId) : true
      );
      const candidateIds = matching.length
        ? matching.map((u) => u.userId)
        : [rule.fallbackUserId ?? actors.currentUserId];
      return {
        assigneeUserId: candidateIds[0] ?? null,
        assigneeName: rule.targetRoleLabel ?? lookupName(candidateIds[0]),
        assigneeRoleId: rule.targetRoleId ?? null,
        candidateUserIds: candidateIds,
        orderedApproverIds: candidateIds,
        reason: `نقش مجاز (${rule.targetRoleLabel ?? rule.targetRoleId ?? 'تیم فضا'})`,
      };
    }
  }
}

/* ==================== 5. Deterministic Local Workflow Engine ==================== */

export interface ActionExecutionHandlerResult {
  ok: boolean;
  summary: string;
  errorMessage?: string;
  variableUpdates?: Record<string, unknown>;
  linkedModuleTaskId?: string;
}

export type ControlledActionExecutor = (params: {
  instance: WorkflowInstance;
  step: WorkflowStep;
  action: WorkflowActionDefinition;
  nowIso: string;
}) => ActionExecutionHandlerResult;

export interface EngineMutationBundle {
  state: WorkflowsRepositorySlice;
  instanceId?: string;
  ok: boolean;
  message: string;
  duplicateBlocked?: boolean;
}

function appendEvent(
  events: WorkflowEvent[],
  params: {
    workspaceId: string;
    workflowInstanceId: string | null;
    workflowDefinitionId: string | null;
    actorUserId: string | null;
    actorName: string;
    eventType: WorkflowEventType;
    stepId?: string | null;
    taskId?: string | null;
    occurredAt: string;
    payloadSummary: string;
  }
): WorkflowEvent[] {
  const evt: WorkflowEvent = {
    id: wfMakeId('wevt'),
    workspaceId: params.workspaceId,
    workflowInstanceId: params.workflowInstanceId,
    workflowDefinitionId: params.workflowDefinitionId,
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    eventType: params.eventType,
    stepId: params.stepId ?? null,
    taskId: params.taskId ?? null,
    occurredAt: params.occurredAt,
    payloadSummary: params.payloadSummary,
  };
  return [evt, ...events].slice(0, 600);
}

function selectOutgoingTransitions(
  step: WorkflowStep,
  snapshot: WorkflowConfigurationSnapshot,
  variables: Record<string, unknown>,
  signal: 'default' | 'approved' | 'rejected' | 'timeout' | 'exception'
): WorkflowTransition[] {
  const allOut = snapshot.transitions
    .filter((t) => t.sourceStepId === step.id)
    .sort((a, b) => a.priority - b.priority);

  if (step.stepType === 'parallel_split') {
    return allOut;
  }

  const condById = new Map(snapshot.conditions.map((c) => [c.id, c]));

  const matchType = (tr: WorkflowTransition): boolean => {
    if (signal === 'approved') {
      return tr.transitionType === 'approval' || tr.transitionType === 'unconditional' || tr.isDefault;
    }
    if (signal === 'rejected') {
      return tr.transitionType === 'rejection';
    }
    if (signal === 'timeout') {
      return tr.transitionType === 'timeout';
    }
    if (signal === 'exception') {
      return tr.transitionType === 'exception';
    }
    return tr.transitionType === 'conditional' || tr.transitionType === 'unconditional';
  };

  // Prefer signal-specific transitions first
  const candidates = allOut.filter(matchType);

  // Evaluate conditional transitions in priority order
  for (const tr of candidates) {
    if (tr.transitionType === 'conditional' && tr.conditionId) {
      const cond = condById.get(tr.conditionId);
      if (cond && evaluateConditionGroup(cond.expression, variables)) {
        return [tr];
      }
    } else if (
      signal === 'approved' &&
      tr.transitionType === 'approval'
    ) {
      if (!tr.conditionId) return [tr];
      const cond = condById.get(tr.conditionId);
      if (cond && evaluateConditionGroup(cond.expression, variables)) return [tr];
    } else if (signal === 'rejected' && tr.transitionType === 'rejection') {
      return [tr];
    } else if (signal === 'timeout' && tr.transitionType === 'timeout') {
      return [tr];
    } else if (signal === 'exception' && tr.transitionType === 'exception') {
      return [tr];
    } else if (tr.transitionType === 'unconditional' && !tr.isDefault) {
      return [tr];
    }
  }

  // For explicit failure/timeout/rejection signals, never fall back to happy-path default transitions
  if (signal === 'exception' || signal === 'timeout' || signal === 'rejected') {
    return [];
  }

  // Fallback to default transition
  const def = allOut.find((t) => t.isDefault);
  if (def) return [def];

  // Fallback to first unconditional
  const uncond = allOut.find((t) => t.transitionType === 'unconditional');
  return uncond ? [uncond] : [];
}

function advanceToken(params: {
  state: WorkflowsRepositorySlice;
  instance: WorkflowInstance;
  version: WorkflowVersion;
  token: WorkflowExecutionToken;
  actors: ActorDirectoryContext;
  actionExecutor?: ControlledActionExecutor;
  nowIso: string;
  hopsRemaining: number;
}): WorkflowsRepositorySlice {
  let state = params.state;
  const { version, actors, actionExecutor, nowIso } = params;
  const snapshot = version.configurationSnapshot;
  const stepById = new Map(snapshot.steps.map((s) => [s.id, s]));

  const getInstance = () => state.workflowInstances.find((i) => i.id === params.instance.id)!;
  const updateInstance = (patch: Partial<WorkflowInstance>) => {
    state = {
      ...state,
      workflowInstances: state.workflowInstances.map((i) =>
        i.id === params.instance.id ? { ...i, ...patch } : i
      ),
    };
  };
  const updateToken = (tokenId: string, patch: Partial<WorkflowExecutionToken>) => {
    state = {
      ...state,
      workflowExecutionTokens: state.workflowExecutionTokens.map((t) =>
        t.id === tokenId ? { ...t, ...patch, updatedAt: nowIso } : t
      ),
    };
  };

  let currentToken = state.workflowExecutionTokens.find((t) => t.id === params.token.id);
  let hops = params.hopsRemaining;

  while (currentToken && currentToken.status === 'active') {
    const inst = getInstance();
    if (inst.status === 'cancelled' || inst.status === 'suspended' || inst.status === 'failed') {
      break;
    }

    if (hops <= 0) {
      updateToken(currentToken.id, { status: 'failed' });
      updateInstance({
        status: 'failed',
        failureReason: 'سقف اجرای خودکار گام‌ها (محافظت در برابر حلقه بی‌نهایت) تجاوز کرد.',
      });
      state = {
        ...state,
        workflowEvents: appendEvent(state.workflowEvents, {
          workspaceId: inst.workspaceId,
          workflowInstanceId: inst.id,
          workflowDefinitionId: inst.workflowDefinitionId,
          actorUserId: null,
          actorName: 'موتور گردش کار',
          eventType: 'instance_failed',
          stepId: currentToken.currentStepId,
          occurredAt: nowIso,
          payloadSummary: 'توقف اضطراری موتور جهت جلوگیری از حلقه بی‌نهایت.',
        }),
      };
      break;
    }
    hops -= 1;

    const step = stepById.get(currentToken.currentStepId);
    if (!step) {
      updateToken(currentToken.id, { status: 'failed' });
      updateInstance({ status: 'failed', failureReason: 'گام هدف در اسنپ‌شات نسخه یافت نشد.' });
      break;
    }

    // Track iteration limit per step
    const prevCount = inst.stepExecutionCounts[step.id] ?? 0;
    if (step.configuration.maxIterations && prevCount >= step.configuration.maxIterations) {
      updateToken(currentToken.id, { status: 'failed' });
      updateInstance({
        status: 'failed',
        failureReason: `گام «${step.name}» از سقف تکرار مجاز (${step.configuration.maxIterations}) فراتر رفت.`,
      });
      break;
    }
    updateInstance({
      stepExecutionCounts: { ...inst.stepExecutionCounts, [step.id]: prevCount + 1 },
    });

    state = {
      ...state,
      workflowEvents: appendEvent(state.workflowEvents, {
        workspaceId: inst.workspaceId,
        workflowInstanceId: inst.id,
        workflowDefinitionId: inst.workflowDefinitionId,
        actorUserId: null,
        actorName: 'موتور گردش کار',
        eventType: 'step_activated',
        stepId: step.id,
        occurredAt: nowIso,
        payloadSummary: `فعال‌شدن گام «${step.name}» (شاخه ${currentToken.branchKey})`,
      }),
    };

    if (step.stepType === 'start' || step.stepType === 'condition') {
      const nextTransitions = selectOutgoingTransitions(
        step,
        snapshot,
        getInstance().currentVariables,
        'default'
      );
      if (nextTransitions.length === 0) {
        updateToken(currentToken.id, { status: 'failed' });
        updateInstance({
          status: 'failed',
          failureReason: `مسیر خروجی معتبری از گام «${step.name}» یافت نشد.`,
        });
        break;
      }
      const chosen = nextTransitions[0];
      state = {
        ...state,
        workflowEvents: appendEvent(state.workflowEvents, {
          workspaceId: inst.workspaceId,
          workflowInstanceId: inst.id,
          workflowDefinitionId: inst.workflowDefinitionId,
          actorUserId: null,
          actorName: 'موتور گردش کار',
          eventType: 'transition_selected',
          stepId: step.id,
          occurredAt: nowIso,
          payloadSummary: `انتخاب مسیر «${chosen.label || 'بعدی'}»`,
        }),
      };
      updateToken(currentToken.id, { currentStepId: chosen.targetStepId });
      currentToken = state.workflowExecutionTokens.find((t) => t.id === currentToken!.id);
      continue;
    }

    if (step.stepType === 'parallel_split') {
      const branches = selectOutgoingTransitions(
        step,
        snapshot,
        getInstance().currentVariables,
        'default'
      );
      updateToken(currentToken.id, { status: 'joined' });

      const childTokens: WorkflowExecutionToken[] = branches.map((tr, idx) => ({
        id: wfMakeId('wtok'),
        workflowInstanceId: inst.id,
        branchKey: `${currentToken!.branchKey}.B${idx + 1}`,
        parentTokenId: currentToken!.id,
        splitStepId: step.id,
        currentStepId: tr.targetStepId,
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      }));

      state = {
        ...state,
        workflowExecutionTokens: [...state.workflowExecutionTokens, ...childTokens],
      };

      for (const child of childTokens) {
        state = advanceToken({
          state,
          instance: getInstance(),
          version,
          token: child,
          actors,
          actionExecutor,
          nowIso,
          hopsRemaining: hops,
        });
      }
      break;
    }

    if (step.stepType === 'parallel_join') {
      const latestInst = getInstance();
      // Prevent duplicate continuation if this join already fired
      if (latestInst.completedJoinStepIds.includes(step.id)) {
        updateToken(currentToken.id, { status: 'cancelled' });
        break;
      }

      const expectedIncoming = snapshot.transitions.filter((t) => t.targetStepId === step.id).length;
      const joinMode = step.configuration.joinMode ?? 'all';

      // Mark current token waiting at join
      updateToken(currentToken.id, { status: 'waiting' });

      const arrivedAtJoin = state.workflowExecutionTokens.filter(
        (t) =>
          t.workflowInstanceId === inst.id &&
          t.currentStepId === step.id &&
          t.status === 'waiting'
      );

      const satisfied =
        joinMode === 'any' ? arrivedAtJoin.length >= 1 : arrivedAtJoin.length >= Math.max(1, expectedIncoming);

      if (!satisfied) {
        updateInstance({ status: 'waiting' });
        break;
      }

      // Mark join completed atomically (single continuation guarantee)
      updateInstance({
        completedJoinStepIds: [...latestInst.completedJoinStepIds, step.id],
      });

      // Mark arrived tokens as joined
      const arrivedIds = new Set(arrivedAtJoin.map((t) => t.id));
      state = {
        ...state,
        workflowExecutionTokens: state.workflowExecutionTokens.map((t) =>
          arrivedIds.has(t.id) ? { ...t, status: 'joined', updatedAt: nowIso } : t
        ),
      };

      // If joinMode === 'any' and configured, cancel sibling leftover branches & their open tasks
      if (joinMode === 'any' && step.configuration.cancelRemainingBranchesOnAny !== false) {
        const splitStepId = currentToken.splitStepId;
        const leftoverTokenIds = new Set(
          state.workflowExecutionTokens
            .filter(
              (t) =>
                t.workflowInstanceId === inst.id &&
                t.splitStepId === splitStepId &&
                (t.status === 'active' || t.status === 'waiting') &&
                !arrivedIds.has(t.id)
            )
            .map((t) => t.id)
        );
        if (leftoverTokenIds.size > 0) {
          state = {
            ...state,
            workflowExecutionTokens: state.workflowExecutionTokens.map((t) =>
              leftoverTokenIds.has(t.id) ? { ...t, status: 'cancelled', updatedAt: nowIso } : t
            ),
            workflowTasks: state.workflowTasks.map((tk) =>
              leftoverTokenIds.has(tk.tokenId) && tk.status !== 'completed'
                ? { ...tk, status: 'cancelled', completedAt: nowIso, outcome: 'cancelled_by_any_join' }
                : tk
            ),
          };
        }
      }

      // Spawn single continuation token after join
      const outTrans = selectOutgoingTransitions(
        step,
        snapshot,
        getInstance().currentVariables,
        'default'
      );
      if (outTrans.length === 0) {
        updateInstance({ status: 'completed', completedAt: nowIso, outcome: 'completed' });
        break;
      }
      const contToken: WorkflowExecutionToken = {
        id: wfMakeId('wtok'),
        workflowInstanceId: inst.id,
        branchKey: 'main',
        parentTokenId: currentToken.id,
        splitStepId: null,
        currentStepId: outTrans[0].targetStepId,
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state = {
        ...state,
        workflowExecutionTokens: [...state.workflowExecutionTokens, contToken],
      };
      currentToken = contToken;
      continue;
    }

    if (step.stepType === 'automated_action') {
      const actionDef = snapshot.actions.find((a) => a.id === step.configuration.actionDefinitionId);
      if (!actionDef || !SUPPORTED_ACTION_KEYS.has(actionDef.actionKey)) {
        updateToken(currentToken.id, { status: 'failed' });
        updateInstance({
          status: 'failed',
          failureReason: `عملیات خودکار در گام «${step.name}» پشتیبانی نمی‌شود.`,
        });
        state = {
          ...state,
          workflowEvents: appendEvent(state.workflowEvents, {
            workspaceId: inst.workspaceId,
            workflowInstanceId: inst.id,
            workflowDefinitionId: inst.workflowDefinitionId,
            actorUserId: null,
            actorName: 'موتور گردش کار',
            eventType: 'action_failed',
            stepId: step.id,
            occurredAt: nowIso,
            payloadSummary: `عملیات پشتیبانی‌نشده در گام «${step.name}».`,
          }),
        };
        break;
      }

      const idempKey =
        actionDef.idempotencyPolicy === 'per_trigger_event'
          ? `${inst.triggerEventId ?? inst.id}::${actionDef.actionKey}`
          : `${inst.id}::${step.id}::${actionDef.actionKey}`;

      const alreadySucceeded =
        actionDef.idempotencyPolicy !== 'always' &&
        state.workflowActionExecutions.some(
          (ex) => ex.idempotencyKey === idempKey && ex.status === 'succeeded'
        );

      let execResult: ActionExecutionHandlerResult;
      if (alreadySucceeded) {
        execResult = {
          ok: true,
          summary: `عملیات «${actionDef.label}» قبلاً با موفقیت اجرا شده بود (جلوگیری از تکرار / Idempotent).`,
        };
      } else if (actionExecutor) {
        execResult = actionExecutor({ instance: getInstance(), step, action: actionDef, nowIso });
      } else {
        // Default pure local execution for deterministic unit tests
        if (actionDef.actionKey === 'set_variable') {
          const k = String(actionDef.config.variableKey ?? 'actionResult');
          const v = actionDef.config.value ?? true;
          execResult = {
            ok: true,
            summary: `متغیر «${k}» به‌روزرسانی شد.`,
            variableUpdates: { [k]: v },
          };
        } else {
          execResult = {
            ok: true,
            summary: `عملیات کنترل‌شده «${actionDef.label}» با موفقیت اجرا شد.`,
          };
        }
      }

      const execRecord: WorkflowActionExecution = {
        id: wfMakeId('wexec'),
        workspaceId: inst.workspaceId,
        workflowInstanceId: inst.id,
        workflowStepId: step.id,
        actionDefinitionId: actionDef.id,
        actionKey: actionDef.actionKey,
        idempotencyKey: idempKey,
        status: execResult.ok ? 'succeeded' : 'failed',
        attempts: 1,
        retryable: actionDef.retryable,
        resultSummary: execResult.summary,
        errorMessage: execResult.ok ? null : (execResult.errorMessage ?? 'خطا در اجرای عملیات'),
        executedAt: nowIso,
      };

      state = {
        ...state,
        workflowActionExecutions: [execRecord, ...state.workflowActionExecutions],
        workflowEvents: appendEvent(state.workflowEvents, {
          workspaceId: inst.workspaceId,
          workflowInstanceId: inst.id,
          workflowDefinitionId: inst.workflowDefinitionId,
          actorUserId: null,
          actorName: 'موتور گردش کار',
          eventType: execResult.ok ? 'action_executed' : 'action_failed',
          stepId: step.id,
          occurredAt: nowIso,
          payloadSummary: execResult.ok
            ? execResult.summary
            : `خطای عملیات «${actionDef.label}»: ${execResult.errorMessage ?? 'نامشخص'}`,
        }),
      };

      if (execResult.variableUpdates) {
        updateInstance({
          currentVariables: { ...getInstance().currentVariables, ...execResult.variableUpdates },
        });
      }

      if (!execResult.ok) {
        const excTrans = selectOutgoingTransitions(step, snapshot, getInstance().currentVariables, 'exception');
        if (excTrans.length > 0) {
          updateToken(currentToken.id, { currentStepId: excTrans[0].targetStepId });
          currentToken = state.workflowExecutionTokens.find((t) => t.id === currentToken!.id);
          continue;
        }
        updateToken(currentToken.id, { status: 'failed' });
        updateInstance({
          status: 'failed',
          failureReason: execResult.errorMessage ?? `اجرای عملیات «${actionDef.label}» ناموفق بود.`,
        });
        break;
      }

      const nextTrans = selectOutgoingTransitions(step, snapshot, getInstance().currentVariables, 'default');
      if (nextTrans.length === 0) {
        updateToken(currentToken.id, { status: 'completed' });
        break;
      }
      updateToken(currentToken.id, { currentStepId: nextTrans[0].targetStepId });
      currentToken = state.workflowExecutionTokens.find((t) => t.id === currentToken!.id);
      continue;
    }

    if (step.stepType === 'wait') {
      const mode = step.configuration.waitMode ?? 'duration_hours';
      const fireAtIso =
        mode === 'fixed_datetime' && step.configuration.waitUntilIso
          ? step.configuration.waitUntilIso
          : addHoursIso(nowIso, step.configuration.waitDurationHours ?? 24);

      const timer: WorkflowTimer = {
        id: wfMakeId('wtmr'),
        workspaceId: inst.workspaceId,
        workflowInstanceId: inst.id,
        workflowStepId: step.id,
        tokenId: currentToken.id,
        workflowTaskId: null,
        kind: 'wait_until',
        fireAtIso,
        status: 'pending',
        waitConditionSummary:
          mode === 'local_event'
            ? `در انتظار رویداد محلی «${step.configuration.waitEventName ?? 'رویداد'}»`
            : `انتظار تا زمان ${fireAtIso.slice(0, 16).replace('T', ' ')}`,
        firedAtIso: null,
      };
      updateToken(currentToken.id, { status: 'waiting' });
      updateInstance({ status: 'waiting' });
      state = {
        ...state,
        workflowTimers: [timer, ...state.workflowTimers],
      };
      break;
    }

    if (step.stepType === 'human_task' || step.stepType === 'approval') {
      const rule = snapshot.assignmentRules.find((r) => r.id === step.assignmentRuleId);
      const resolved = resolveAssignmentRule(rule, getInstance(), actors);
      const timeoutRule = snapshot.timeoutRules.find((t) => t.id === step.timeoutRuleId);
      const dueAt = timeoutRule ? addHoursIso(nowIso, timeoutRule.deadlineHours) : null;

      const taskId = wfMakeId('wtask');
      const approvalMode = step.stepType === 'approval' ? (step.configuration.approvalMode ?? 'single') : undefined;
      const newTask: WorkflowTask = {
        id: taskId,
        workflowInstanceId: inst.id,
        workflowStepId: step.id,
        tokenId: currentToken.id,
        workspaceId: inst.workspaceId,
        stepType: step.stepType,
        title: `${step.name}${inst.sourceEntityLabel ? ` — ${inst.sourceEntityLabel}` : ''}`,
        description: step.configuration.instructions || step.description,
        assigneeUserId: resolved.assigneeUserId,
        assigneeName: resolved.assigneeName,
        assigneeRoleId: resolved.assigneeRoleId,
        candidateUserIds: resolved.candidateUserIds,
        approvalMode,
        approvalRound: 1,
        sequentialApproverIds: approvalMode === 'sequential' ? resolved.orderedApproverIds : undefined,
        sequentialIndex: approvalMode === 'sequential' ? 0 : undefined,
        requiredApproverIds:
          approvalMode === 'parallel_all' ||
          approvalMode === 'parallel_any' ||
          approvalMode === 'min_count' ||
          approvalMode === 'threshold'
            ? resolved.orderedApproverIds
            : undefined,
        status: resolved.assigneeUserId ? 'claimed' : 'available',
        linkedModuleTaskId: null,
        stepFormSubmissionId: null,
        createdAt: nowIso,
        dueAt,
        claimedAt: resolved.assigneeUserId ? nowIso : null,
        completedAt: null,
        outcome: null,
        completionComment: null,
        escalatedCount: 0,
      };

      const initialAssignment: WorkflowAssignment = {
        id: wfMakeId('wasgn'),
        workflowTaskId: taskId,
        assigneeUserId: resolved.assigneeUserId,
        assigneeName: resolved.assigneeName,
        assigneeRoleId: resolved.assigneeRoleId,
        assignedByName: 'موتور گردش کار',
        assignedAt: nowIso,
        reason: resolved.reason,
      };

      const inboxItem: WorkflowActionInboxItem = {
        id: wfMakeId('winb'),
        workspaceId: inst.workspaceId,
        workflowInstanceId: inst.id,
        workflowTaskId: taskId,
        title: newTask.title,
        detail: `${step.stepType === 'approval' ? 'تأییدیه' : 'وظیفه انسانی'} در گردش کار «${inst.workflowNameSnapshot}»`,
        assigneeUserId: resolved.assigneeUserId,
        status: 'open',
        createdAt: nowIso,
        resolvedAt: null,
      };

      const nextTimers = [...state.workflowTimers];
      if (timeoutRule && dueAt) {
        nextTimers.unshift({
          id: wfMakeId('wtmr'),
          workspaceId: inst.workspaceId,
          workflowInstanceId: inst.id,
          workflowStepId: step.id,
          tokenId: currentToken.id,
          workflowTaskId: taskId,
          kind: timeoutRule.action === 'reassign' ? 'escalation' : 'step_timeout',
          fireAtIso: dueAt,
          status: 'pending',
          waitConditionSummary: `مهلت گام «${step.name}» (${timeoutRule.deadlineHours} ساعت)`,
          firedAtIso: null,
        });
      }

      updateToken(currentToken.id, { status: 'waiting' });
      updateInstance({ status: 'waiting' });
      state = {
        ...state,
        workflowTasks: [newTask, ...state.workflowTasks],
        workflowAssignments: [initialAssignment, ...state.workflowAssignments],
        workflowActionInboxItems: [inboxItem, ...state.workflowActionInboxItems],
        workflowTimers: nextTimers,
        workflowEvents: appendEvent(state.workflowEvents, {
          workspaceId: inst.workspaceId,
          workflowInstanceId: inst.id,
          workflowDefinitionId: inst.workflowDefinitionId,
          actorUserId: resolved.assigneeUserId,
          actorName: resolved.assigneeName,
          eventType: 'task_assigned',
          stepId: step.id,
          taskId,
          occurredAt: nowIso,
          payloadSummary: `ارجاع وظیفه «${newTask.title}» به ${resolved.assigneeName}`,
        }),
      };
      break;
    }

    if (step.stepType === 'end') {
      updateToken(currentToken.id, { status: 'completed' });
      const endOutcome = step.configuration.endOutcome ?? 'completed';
      const remainingLiveTokens = state.workflowExecutionTokens.filter(
        (t) =>
          t.workflowInstanceId === inst.id &&
          t.id !== currentToken!.id &&
          (t.status === 'active' || t.status === 'waiting')
      );
      if (remainingLiveTokens.length === 0) {
        const finalStatus =
          endOutcome === 'rejected'
            ? 'rejected'
            : endOutcome === 'cancelled'
              ? 'cancelled'
              : 'completed';
        updateInstance({
          status: finalStatus,
          completedAt: finalStatus === 'cancelled' ? null : nowIso,
          cancelledAt: finalStatus === 'cancelled' ? nowIso : null,
          outcome: endOutcome,
        });
        state = {
          ...state,
          workflowEvents: appendEvent(state.workflowEvents, {
            workspaceId: inst.workspaceId,
            workflowInstanceId: inst.id,
            workflowDefinitionId: inst.workflowDefinitionId,
            actorUserId: null,
            actorName: 'موتور گردش کار',
            eventType:
              finalStatus === 'rejected'
                ? 'instance_rejected'
                : finalStatus === 'cancelled'
                  ? 'instance_cancelled'
                  : 'instance_completed',
            stepId: step.id,
            occurredAt: nowIso,
            payloadSummary: `پایان فرآیند در گام «${step.name}» با نتیجه ${endOutcome}`,
          }),
        };
      }
      break;
    }
  }

  return state;
}

/* ==================== 6. Start Instance & Idempotent Trigger Processing ==================== */

export function startWorkflowInstanceEngine(params: {
  state: WorkflowsRepositorySlice;
  workspaceId: string;
  definitionId: string;
  actors: ActorDirectoryContext;
  variables?: Record<string, unknown>;
  sourceModule?: WorkflowSourceModule | null;
  sourceEntityType?: string | null;
  sourceEntityId?: string | null;
  sourceEntityLabel?: string | null;
  sourceFormSubmissionId?: string | null;
  triggerEventId?: string | null;
  triggerKey?: string | null;
  idempotencyPolicy?: 'once_per_event' | 'once_per_source_entity' | 'allow_multiple';
  actionExecutor?: ControlledActionExecutor;
  nowIso?: string;
}): EngineMutationBundle {
  const { state, workspaceId, definitionId, actors, actionExecutor } = params;
  const nowIso = params.nowIso ?? state.workflowDemoClockIso ?? new Date().toISOString();

  const def = state.workflowDefinitions.find(
    (d) => d.id === definitionId && d.workspaceId === workspaceId
  );
  if (!def) {
    return { state, ok: false, message: 'تعریف گردش کار در فضای کاری فعال یافت نشد.' };
  }
  if (def.status === 'paused' || def.status === 'retired' || def.status === 'archived') {
    return {
      state,
      ok: false,
      message: `گردش کار «${def.name}» در وضعیت «${def.status}» است و اجازه آغاز اجرای جدید ندارد.`,
    };
  }
  if (!def.publishedVersionId) {
    return {
      state,
      ok: false,
      message: `گردش کار «${def.name}» هنوز نسخه منتشرشده معتبری ندارد.`,
    };
  }

  const version = state.workflowVersions.find(
    (v) => v.id === def.publishedVersionId && v.status === 'published'
  );
  if (!version) {
    return { state, ok: false, message: 'نسخه منتشرشده گردش کار یافت نشد.' };
  }

  // Idempotency guard
  const policy = params.idempotencyPolicy ?? 'once_per_event';
  let idempotencyKey: string | null = null;
  if (policy === 'once_per_event' && params.triggerEventId) {
    idempotencyKey = `${version.id}::${params.triggerEventId}::${params.triggerKey ?? 'manual'}`;
  } else if (policy === 'once_per_source_entity' && params.sourceEntityId) {
    idempotencyKey = `${version.id}::entity::${params.sourceEntityId}::${params.triggerKey ?? 'default'}`;
  }

  if (
    idempotencyKey &&
    state.workflowInstances.some((i) => i.workspaceId === workspaceId && i.idempotencyKey === idempotencyKey)
  ) {
    return {
      state,
      ok: true,
      duplicateBlocked: true,
      message: 'این رویداد پیش‌تر پردازش شده است؛ از ایجاد اجرای تکراری جلوگیری شد (Idempotent).',
    };
  }

  const startStep = version.configurationSnapshot.steps.find((s) => s.stepType === 'start');
  if (!startStep) {
    return { state, ok: false, message: 'گام شروع در نسخه منتشرشده یافت نشد.' };
  }

  const initializedVars: Record<string, unknown> = {};
  for (const vdef of version.configurationSnapshot.variables) {
    if (vdef.defaultValue !== undefined) initializedVars[vdef.key] = vdef.defaultValue;
  }
  Object.assign(initializedVars, params.variables ?? {});
  if (params.sourceEntityId) initializedVars.sourceEntityId = params.sourceEntityId;
  if (params.sourceModule) initializedVars.sourceModule = params.sourceModule;

  const instanceId = wfMakeId('winst');
  const rootTokenId = wfMakeId('wtok');

  const newInstance: WorkflowInstance = {
    id: instanceId,
    workspaceId,
    workflowDefinitionId: def.id,
    workflowVersionId: version.id,
    versionNumber: version.versionNumber,
    workflowNameSnapshot: def.name,
    status: 'running',
    sourceModule: params.sourceModule ?? null,
    sourceEntityType: params.sourceEntityType ?? null,
    sourceEntityId: params.sourceEntityId ?? null,
    sourceEntityLabel: params.sourceEntityLabel ?? null,
    sourceFormSubmissionId: params.sourceFormSubmissionId ?? null,
    triggerEventId: params.triggerEventId ?? null,
    idempotencyKey,
    startedByUserId: actors.currentUserId,
    startedByName: actors.currentUserName,
    startedAt: nowIso,
    completedAt: null,
    cancelledAt: null,
    currentVariables: initializedVars,
    outcome: null,
    failureReason: null,
    stepExecutionCounts: {},
    completedJoinStepIds: [],
  };

  const rootToken: WorkflowExecutionToken = {
    id: rootTokenId,
    workflowInstanceId: instanceId,
    branchKey: 'main',
    parentTokenId: null,
    splitStepId: null,
    currentStepId: startStep.id,
    status: 'active',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let nextState: WorkflowsRepositorySlice = {
    ...state,
    workflowInstances: [newInstance, ...state.workflowInstances],
    workflowExecutionTokens: [...state.workflowExecutionTokens, rootToken],
    workflowEvents: appendEvent(state.workflowEvents, {
      workspaceId,
      workflowInstanceId: instanceId,
      workflowDefinitionId: def.id,
      actorUserId: actors.currentUserId,
      actorName: actors.currentUserName,
      eventType: 'instance_started',
      stepId: startStep.id,
      occurredAt: nowIso,
      payloadSummary: `آغاز اجرای «${def.name}» بر اساس نسخه v${version.versionNumber}${
        params.sourceEntityLabel ? ` برای «${params.sourceEntityLabel}»` : ''
      }`,
    }),
  };

  nextState = advanceToken({
    state: nextState,
    instance: newInstance,
    version,
    token: rootToken,
    actors,
    actionExecutor,
    nowIso,
    hopsRemaining: MAX_AUTO_HOPS_PER_TICK,
  });

  return {
    state: nextState,
    instanceId,
    ok: true,
    message: `اجرای گردش کار «${def.name}» (نسخه v${version.versionNumber}) آغاز شد.`,
  };
}

export function dispatchLocalTriggerEventEngine(params: {
  state: WorkflowsRepositorySlice;
  workspaceId: string;
  sourceModule: WorkflowSourceModule;
  sourceEvent: string;
  sourceEntityType: string;
  sourceEntityId: string;
  sourceEntityLabel: string;
  triggerEventId: string;
  variables?: Record<string, unknown>;
  sourceFormSubmissionId?: string | null;
  formId?: string | null;
  actors: ActorDirectoryContext;
  actionExecutor?: ControlledActionExecutor;
  nowIso?: string;
}): {
  state: WorkflowsRepositorySlice;
  startedInstanceIds: string[];
  duplicateBlockedCount: number;
  message: string;
} {
  let state = params.state;
  const startedInstanceIds: string[] = [];
  let duplicateBlockedCount = 0;

  const activeDefs = state.workflowDefinitions.filter(
    (d) => d.workspaceId === params.workspaceId && d.status === 'active' && d.publishedVersionId
  );

  for (const def of activeDefs) {
    const ver = state.workflowVersions.find(
      (v) => v.id === def.publishedVersionId && v.status === 'published'
    );
    if (!ver) continue;

    for (const trig of ver.configurationSnapshot.triggers) {
      if (!trig.enabled) continue;
      if (trig.sourceModule !== params.sourceModule || trig.sourceEvent !== params.sourceEvent) continue;
      if (trig.formId && params.formId && trig.formId !== params.formId) continue;
      if (
        trig.filterConditions &&
        !evaluateConditionGroup(trig.filterConditions, params.variables ?? {})
      ) {
        continue;
      }

      const res = startWorkflowInstanceEngine({
        state,
        workspaceId: params.workspaceId,
        definitionId: def.id,
        actors: params.actors,
        variables: params.variables,
        sourceModule: params.sourceModule,
        sourceEntityType: params.sourceEntityType,
        sourceEntityId: params.sourceEntityId,
        sourceEntityLabel: params.sourceEntityLabel,
        sourceFormSubmissionId: params.sourceFormSubmissionId,
        triggerEventId: params.triggerEventId,
        triggerKey: trig.triggerKey,
        idempotencyPolicy: trig.idempotencyPolicy,
        actionExecutor: params.actionExecutor,
        nowIso: params.nowIso,
      });

      state = res.state;
      if (res.duplicateBlocked) duplicateBlockedCount += 1;
      else if (res.ok && res.instanceId) startedInstanceIds.push(res.instanceId);
    }
  }

  return {
    state,
    startedInstanceIds,
    duplicateBlockedCount,
    message:
      startedInstanceIds.length > 0
        ? `${startedInstanceIds.length} اجرای گردش کار با رویداد «${params.sourceEvent}» آغاز شد.`
        : duplicateBlockedCount > 0
          ? 'رویداد تکراری شناسایی شد؛ از شروع مجدد گردش کار جلوگیری گردید.'
          : 'هیچ گردش کار فعال و منطبق با این رویداد در فضای کاری یافت نشد.',
  };
}

/* ==================== 7. Approval Decisions & Human Task Completion ==================== */

export function completeWorkflowTaskEngine(params: {
  state: WorkflowsRepositorySlice;
  workspaceId: string;
  taskId: string;
  actorUserId: string;
  actorName: string;
  decision?: ApprovalDecisionChoice;
  comment?: string;
  variableUpdates?: Record<string, unknown>;
  stepFormSubmissionId?: string | null;
  actors: ActorDirectoryContext;
  actionExecutor?: ControlledActionExecutor;
  nowIso?: string;
}): EngineMutationBundle {
  let state = params.state;
  const nowIso = params.nowIso ?? state.workflowDemoClockIso ?? new Date().toISOString();

  const task = state.workflowTasks.find(
    (t) => t.id === params.taskId && t.workspaceId === params.workspaceId
  );
  if (!task) return { state, ok: false, message: 'وظیفه گردش کار یافت نشد.' };
  if (task.status === 'completed' || task.status === 'cancelled' || task.status === 'expired') {
    return { state, ok: false, message: 'این وظیفه پیش‌تر بسته یا منقضی شده است.' };
  }

  const inst = state.workflowInstances.find((i) => i.id === task.workflowInstanceId);
  if (!inst) return { state, ok: false, message: 'اجرای گردش کار مرتبط یافت نشد.' };
  if (inst.status === 'suspended' || inst.status === 'cancelled') {
    return { state, ok: false, message: 'این فرآیند معلق یا لغو شده است.' };
  }

  const version = state.workflowVersions.find((v) => v.id === inst.workflowVersionId);
  if (!version) return { state, ok: false, message: 'نسخه منجمد فرآیند یافت نشد.' };

  const step = version.configurationSnapshot.steps.find((s) => s.id === task.workflowStepId);
  if (!step) return { state, ok: false, message: 'گام مرتبط در نسخه یافت نشد.' };

  // Handle Approval step semantics (Single, Sequential, Parallel All/Any, Min-Count, Threshold)
  let stepResolvedOutcome: 'approved' | 'rejected' | null = null;

  if (task.stepType === 'approval') {
    const choice: ApprovalDecisionChoice = params.decision ?? 'approve';

    // Prevent duplicate decision by same approver in the same active approval round
    const dupDecision = state.workflowApprovals.some(
      (a) =>
        a.workflowTaskId === task.id &&
        a.approvalRound === task.approvalRound &&
        a.approverUserId === params.actorUserId
    );
    if (dupDecision) {
      return {
        state,
        ok: false,
        duplicateBlocked: true,
        message: 'شما پیش‌تر در این دور تأییدیه تصمیم خود را ثبت کرده‌اید.',
      };
    }

    const approvalRecord: ApprovalDecision = {
      id: wfMakeId('wapp'),
      workspaceId: params.workspaceId,
      workflowInstanceId: inst.id,
      workflowTaskId: task.id,
      workflowStepId: step.id,
      approvalRound: task.approvalRound,
      approverUserId: params.actorUserId,
      approverName: params.actorName,
      decision: choice,
      comment: (params.comment ?? '').trim(),
      decidedAt: nowIso,
    };

    state = {
      ...state,
      workflowApprovals: [approvalRecord, ...state.workflowApprovals],
      workflowEvents: appendEvent(state.workflowEvents, {
        workspaceId: params.workspaceId,
        workflowInstanceId: inst.id,
        workflowDefinitionId: inst.workflowDefinitionId,
        actorUserId: params.actorUserId,
        actorName: params.actorName,
        eventType: 'approval_recorded',
        stepId: step.id,
        taskId: task.id,
        occurredAt: nowIso,
        payloadSummary: `ثبت تصمیم «${choice}» توسط ${params.actorName}${
          approvalRecord.comment ? ` — ${approvalRecord.comment}` : ''
        }`,
      }),
    };

    const roundDecisions = state.workflowApprovals.filter(
      (a) => a.workflowTaskId === task.id && a.approvalRound === task.approvalRound
    );
    const approveCount = roundDecisions.filter((a) => a.decision === 'approve').length;
    const rejectCount = roundDecisions.filter((a) => a.decision === 'reject').length;

    const mode = task.approvalMode ?? 'single';

    if (choice === 'request_changes') {
      // Increment approval round & keep task waiting for resubmission
      state = {
        ...state,
        workflowTasks: state.workflowTasks.map((t) =>
          t.id === task.id
            ? {
                ...t,
                approvalRound: t.approvalRound + 1,
                sequentialIndex: 0,
                status: 'in_progress',
                completionComment: params.comment ?? 'نیازمند اصلاح و ارسال مجدد',
              }
            : t
        ),
        workflowInstances: state.workflowInstances.map((i) =>
          i.id === inst.id
            ? {
                ...i,
                currentVariables: {
                  ...i.currentVariables,
                  ...(params.variableUpdates ?? {}),
                  decision: 'request_changes',
                },
              }
            : i
        ),
      };
      return {
        state,
        instanceId: inst.id,
        ok: true,
        message: 'درخواست اصلاح ثبت شد و دور جدید بررسی برای ارسال مجدد باز گردید.',
      };
    }

    if (choice === 'reject' && step.configuration.rejectionPolicy !== 'require_majority_reject') {
      stepResolvedOutcome = 'rejected';
    } else if (mode === 'single') {
      stepResolvedOutcome = choice === 'approve' ? 'approved' : choice === 'reject' ? 'rejected' : null;
    } else if (mode === 'sequential') {
      const seqIds = task.sequentialApproverIds ?? [];
      const curIdx = task.sequentialIndex ?? 0;
      if (choice === 'approve') {
        if (curIdx + 1 < seqIds.length) {
          const nextApproverId = seqIds[curIdx + 1];
          const rule = version.configurationSnapshot.assignmentRules.find(
            (r) => r.id === step.assignmentRuleId
          );
          const nextName =
            rule?.orderedApproverNames?.[nextApproverId] ??
            params.actors.workspaceUsers.find((u) => u.userId === nextApproverId)?.fullName ??
            nextApproverId;

          const nextAssign: WorkflowAssignment = {
            id: wfMakeId('wasgn'),
            workflowTaskId: task.id,
            assigneeUserId: nextApproverId,
            assigneeName: nextName,
            assigneeRoleId: null,
            assignedByName: 'موتور تأیید متوالی',
            assignedAt: nowIso,
            reason: `ارجاع به تأییدکننده مرحله ${curIdx + 2} از ${seqIds.length}`,
          };

          state = {
            ...state,
            workflowTasks: state.workflowTasks.map((t) =>
              t.id === task.id
                ? {
                    ...t,
                    sequentialIndex: curIdx + 1,
                    assigneeUserId: nextApproverId,
                    assigneeName: nextName,
                    status: 'claimed',
                  }
                : t
            ),
            workflowAssignments: [nextAssign, ...state.workflowAssignments],
            workflowActionInboxItems: state.workflowActionInboxItems.map((inb) =>
              inb.workflowTaskId === task.id && inb.status === 'open'
                ? { ...inb, assigneeUserId: nextApproverId }
                : inb
            ),
            workflowEvents: appendEvent(state.workflowEvents, {
              workspaceId: params.workspaceId,
              workflowInstanceId: inst.id,
              workflowDefinitionId: inst.workflowDefinitionId,
              actorUserId: nextApproverId,
              actorName: nextName,
              eventType: 'task_assigned',
              stepId: step.id,
              taskId: task.id,
              occurredAt: nowIso,
              payloadSummary: `مرحله ${curIdx + 2} تأیید متوالی به ${nextName} ارجاع شد.`,
            }),
          };

          return {
            state,
            instanceId: inst.id,
            ok: true,
            message: `تأیید مرحله ${curIdx + 1} ثبت شد؛ گام بعدی برای ${nextName} فعال گردید.`,
          };
        }
        stepResolvedOutcome = 'approved';
      }
    } else if (mode === 'parallel_any') {
      if (approveCount >= 1) stepResolvedOutcome = 'approved';
      else if (rejectCount >= Math.max(1, (task.requiredApproverIds ?? []).length)) {
        stepResolvedOutcome = 'rejected';
      }
    } else if (mode === 'parallel_all') {
      const totalRequired = Math.max(1, (task.requiredApproverIds ?? []).length);
      if (approveCount >= totalRequired) stepResolvedOutcome = 'approved';
    } else if (mode === 'min_count') {
      const minCount = Math.max(1, step.configuration.minApprovalsRequired ?? 1);
      if (approveCount >= minCount) stepResolvedOutcome = 'approved';
    } else if (mode === 'threshold') {
      const total = Math.max(1, (task.requiredApproverIds ?? []).length);
      const pct = (approveCount / total) * 100;
      if (pct >= (step.configuration.thresholdPercent ?? 50)) stepResolvedOutcome = 'approved';
    }

    if (!stepResolvedOutcome) {
      return {
        state,
        instanceId: inst.id,
        ok: true,
        message: 'تصمیم شما ثبت شد؛ در انتظار تکمیل حد نصاب سایر تأییدکنندگان.',
      };
    }
  } else {
    stepResolvedOutcome = 'approved';
  }

  // Mark task completed, resolve Action Inbox item, cancel pending step timers
  state = {
    ...state,
    workflowTasks: state.workflowTasks.map((t) =>
      t.id === task.id
        ? {
            ...t,
            status: 'completed',
            completedAt: nowIso,
            outcome: stepResolvedOutcome,
            completionComment: (params.comment ?? '').trim() || t.completionComment,
            stepFormSubmissionId: params.stepFormSubmissionId ?? t.stepFormSubmissionId,
          }
        : t
    ),
    workflowActionInboxItems: state.workflowActionInboxItems.map((inb) =>
      inb.workflowTaskId === task.id && inb.status === 'open'
        ? { ...inb, status: 'resolved', resolvedAt: nowIso }
        : inb
    ),
    workflowTimers: state.workflowTimers.map((tm) =>
      tm.workflowTaskId === task.id && tm.status === 'pending'
        ? { ...tm, status: 'cancelled' }
        : tm
    ),
    workflowInstances: state.workflowInstances.map((i) =>
      i.id === inst.id
        ? {
            ...i,
            status: 'running',
            currentVariables: {
              ...i.currentVariables,
              ...(params.variableUpdates ?? {}),
              decision: stepResolvedOutcome,
              lastApproverName: params.actorName,
              lastComment: (params.comment ?? '').trim(),
            },
          }
        : i
    ),
  };

  const refreshedInst = state.workflowInstances.find((i) => i.id === inst.id)!;
  const signal = stepResolvedOutcome === 'rejected' ? 'rejected' : 'approved';
  const nextTrans = selectOutgoingTransitions(
    step,
    version.configurationSnapshot,
    refreshedInst.currentVariables,
    signal
  );

  if (nextTrans.length === 0) {
    // Graceful completion if no explicit transition for rejected
    const finalStatus = stepResolvedOutcome === 'rejected' ? 'rejected' : 'completed';
    state = {
      ...state,
      workflowExecutionTokens: state.workflowExecutionTokens.map((tk) =>
        tk.id === task.tokenId ? { ...tk, status: 'completed', updatedAt: nowIso } : tk
      ),
      workflowInstances: state.workflowInstances.map((i) =>
        i.id === inst.id
          ? { ...i, status: finalStatus, completedAt: nowIso, outcome: finalStatus }
          : i
      ),
    };
    return {
      state,
      instanceId: inst.id,
      ok: true,
      message: `گام با نتیجه «${stepResolvedOutcome}» تکمیل و فرآیند بسته شد.`,
    };
  }

  const chosen = nextTrans[0];
  state = {
    ...state,
    workflowExecutionTokens: state.workflowExecutionTokens.map((tk) =>
      tk.id === task.tokenId
        ? { ...tk, currentStepId: chosen.targetStepId, status: 'active', updatedAt: nowIso }
        : tk
    ),
    workflowEvents: appendEvent(state.workflowEvents, {
      workspaceId: params.workspaceId,
      workflowInstanceId: inst.id,
      workflowDefinitionId: inst.workflowDefinitionId,
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      eventType: 'transition_selected',
      stepId: step.id,
      taskId: task.id,
      occurredAt: nowIso,
      payloadSummary: `انتقال از «${step.name}» در مسیر «${chosen.label || signal}»`,
    }),
  };

  const activeToken = state.workflowExecutionTokens.find((tk) => tk.id === task.tokenId)!;
  state = advanceToken({
    state,
    instance: state.workflowInstances.find((i) => i.id === inst.id)!,
    version,
    token: activeToken,
    actors: params.actors,
    actionExecutor: params.actionExecutor,
    nowIso,
    hopsRemaining: MAX_AUTO_HOPS_PER_TICK,
  });

  return {
    state,
    instanceId: inst.id,
    ok: true,
    message: `تصمیم ثبت شد و فرآیند به مرحله بعدی هدایت گردید.`,
  };
}

/* ==================== 8. Deterministic Demo Clock, Wait Resume & Escalation ==================== */

export function evaluateTimersAndEscalationsEngine(params: {
  state: WorkflowsRepositorySlice;
  workspaceId: string;
  nowIso: string;
  actors: ActorDirectoryContext;
  actionExecutor?: ControlledActionExecutor;
}): { state: WorkflowsRepositorySlice; firedCount: number; escalatedCount: number; resumedCount: number } {
  let state: WorkflowsRepositorySlice = {
    ...params.state,
    workflowDemoClockIso: params.nowIso,
  };

  const nowMs = Date.parse(params.nowIso);
  let firedCount = 0;
  let escalatedCount = 0;
  let resumedCount = 0;

  const dueTimers = state.workflowTimers.filter(
    (tm) =>
      tm.workspaceId === params.workspaceId &&
      tm.status === 'pending' &&
      Date.parse(tm.fireAtIso) <= nowMs
  );

  for (const timer of dueTimers) {
    const inst = state.workflowInstances.find((i) => i.id === timer.workflowInstanceId);
    if (!inst || inst.status === 'completed' || inst.status === 'cancelled' || inst.status === 'suspended') {
      state = {
        ...state,
        workflowTimers: state.workflowTimers.map((t) =>
          t.id === timer.id ? { ...t, status: 'cancelled' } : t
        ),
      };
      continue;
    }

    const version = state.workflowVersions.find((v) => v.id === inst.workflowVersionId);
    if (!version) continue;
    const step = version.configurationSnapshot.steps.find((s) => s.id === timer.workflowStepId);
    if (!step) continue;

    // Mark timer fired
    state = {
      ...state,
      workflowTimers: state.workflowTimers.map((t) =>
        t.id === timer.id ? { ...t, status: 'fired', firedAtIso: params.nowIso } : t
      ),
    };
    firedCount += 1;

    if (timer.kind === 'wait_until') {
      const nextTrans = selectOutgoingTransitions(
        step,
        version.configurationSnapshot,
        inst.currentVariables,
        'default'
      );
      if (nextTrans.length > 0) {
        state = {
          ...state,
          workflowInstances: state.workflowInstances.map((i) =>
            i.id === inst.id ? { ...i, status: 'running' } : i
          ),
          workflowExecutionTokens: state.workflowExecutionTokens.map((tk) =>
            tk.id === timer.tokenId
              ? { ...tk, currentStepId: nextTrans[0].targetStepId, status: 'active', updatedAt: params.nowIso }
              : tk
          ),
          workflowEvents: appendEvent(state.workflowEvents, {
            workspaceId: params.workspaceId,
            workflowInstanceId: inst.id,
            workflowDefinitionId: inst.workflowDefinitionId,
            actorUserId: null,
            actorName: 'ساعت شبیه‌ساز گردش کار',
            eventType: 'wait_resumed',
            stepId: step.id,
            occurredAt: params.nowIso,
            payloadSummary: `پایان گام انتظار «${step.name}» و ادامه خودکار فرآیند`,
          }),
        };
        const tok = state.workflowExecutionTokens.find((tk) => tk.id === timer.tokenId);
        if (tok) {
          state = advanceToken({
            state,
            instance: state.workflowInstances.find((i) => i.id === inst.id)!,
            version,
            token: tok,
            actors: params.actors,
            actionExecutor: params.actionExecutor,
            nowIso: params.nowIso,
            hopsRemaining: MAX_AUTO_HOPS_PER_TICK,
          });
        }
        resumedCount += 1;
      }
      continue;
    }

    // Step timeout / escalation (never auto-approve or alter an approval decision!)
    const timeoutRule = version.configurationSnapshot.timeoutRules.find(
      (r) => r.id === step.timeoutRuleId
    );
    const task = timer.workflowTaskId
      ? state.workflowTasks.find((tk) => tk.id === timer.workflowTaskId)
      : undefined;

    if (!task || task.status === 'completed' || task.status === 'cancelled') continue;

    state = {
      ...state,
      workflowEvents: appendEvent(state.workflowEvents, {
        workspaceId: params.workspaceId,
        workflowInstanceId: inst.id,
        workflowDefinitionId: inst.workflowDefinitionId,
        actorUserId: null,
        actorName: 'موتور پایش SLA',
        eventType: 'timeout_triggered',
        stepId: step.id,
        taskId: task.id,
        occurredAt: params.nowIso,
        payloadSummary: `اتمام مهلت وظیفه «${task.title}» (بدون تغییر خودکار تصمیم تأیید)`,
      }),
    };

    const action = timeoutRule?.action ?? 'notify';

    if (action === 'reassign' && timeoutRule) {
      const targetId = timeoutRule.escalateToUserId ?? params.actors.currentUserId;
      const targetName =
        timeoutRule.escalateToUserName ??
        params.actors.workspaceUsers.find((u) => u.userId === targetId)?.fullName ??
        targetId;

      const escalationAssignment: WorkflowAssignment = {
        id: wfMakeId('wasgn'),
        workflowTaskId: task.id,
        assigneeUserId: targetId,
        assigneeName: targetName,
        assigneeRoleId: timeoutRule.escalateToRoleId ?? null,
        assignedByName: 'قانون ارجاع تصاعدی (Escalation)',
        assignedAt: params.nowIso,
        reason: `ارجاع تصاعدی به دلیل گذشت مهلت ${timeoutRule.deadlineHours} ساعته`,
      };

      state = {
        ...state,
        workflowTasks: state.workflowTasks.map((tk) =>
          tk.id === task.id
            ? {
                ...tk,
                assigneeUserId: targetId,
                assigneeName: targetName,
                escalatedCount: tk.escalatedCount + 1,
                dueAt: addHoursIso(params.nowIso, timeoutRule.escalationDelayHours ?? 24),
              }
            : tk
        ),
        workflowAssignments: [escalationAssignment, ...state.workflowAssignments],
        workflowActionInboxItems: state.workflowActionInboxItems.map((inb) =>
          inb.workflowTaskId === task.id && inb.status === 'open'
            ? { ...inb, assigneeUserId: targetId }
            : inb
        ),
        workflowEvents: appendEvent(state.workflowEvents, {
          workspaceId: params.workspaceId,
          workflowInstanceId: inst.id,
          workflowDefinitionId: inst.workflowDefinitionId,
          actorUserId: targetId,
          actorName: targetName,
          eventType: 'escalation_performed',
          stepId: step.id,
          taskId: task.id,
          occurredAt: params.nowIso,
          payloadSummary: `وظیفه «${task.title}» با حفظ تاریخچه تخصیص قبلی به ${targetName} ارجاع تصاعدی شد.`,
        }),
      };
      escalatedCount += 1;
    } else if (action === 'mark_expired') {
      state = {
        ...state,
        workflowTasks: state.workflowTasks.map((tk) =>
          tk.id === task.id
            ? { ...tk, status: 'expired', completedAt: params.nowIso, outcome: 'expired' }
            : tk
        ),
        workflowActionInboxItems: state.workflowActionInboxItems.map((inb) =>
          inb.workflowTaskId === task.id && inb.status === 'open'
            ? { ...inb, status: 'cancelled', resolvedAt: params.nowIso }
            : inb
        ),
      };
    } else if (action === 'timeout_transition') {
      const tOut = selectOutgoingTransitions(step, version.configurationSnapshot, inst.currentVariables, 'timeout');
      state = {
        ...state,
        workflowTasks: state.workflowTasks.map((tk) =>
          tk.id === task.id
            ? { ...tk, status: 'expired', completedAt: params.nowIso, outcome: 'timeout_transition' }
            : tk
        ),
      };
      if (tOut.length > 0) {
        state = {
          ...state,
          workflowExecutionTokens: state.workflowExecutionTokens.map((tk) =>
            tk.id === task.tokenId
              ? { ...tk, currentStepId: tOut[0].targetStepId, status: 'active', updatedAt: params.nowIso }
              : tk
          ),
        };
        const tok = state.workflowExecutionTokens.find((tk) => tk.id === task.tokenId);
        if (tok) {
          state = advanceToken({
            state,
            instance: state.workflowInstances.find((i) => i.id === inst.id)!,
            version,
            token: tok,
            actors: params.actors,
            actionExecutor: params.actionExecutor,
            nowIso: params.nowIso,
            hopsRemaining: MAX_AUTO_HOPS_PER_TICK,
          });
        }
        resumedCount += 1;
      }
    }
  }

  return { state, firedCount, escalatedCount, resumedCount };
}

/* ==================== 9. Derived Monitoring Metrics (No Invented Stats) ==================== */

export function computeWorkflowMetrics(params: {
  workspaceId: string;
  currentUserId: string;
  nowIso: string;
  definitions: WorkflowDefinition[];
  instances: WorkflowInstance[];
  tasks: WorkflowTask[];
  approvals: ApprovalDecision[];
  events: WorkflowEvent[];
}): WorkflowMetricsSummary {
  const wsDefs = params.definitions.filter((d) => d.workspaceId === params.workspaceId);
  const wsInst = params.instances.filter((i) => i.workspaceId === params.workspaceId);
  const wsTasks = params.tasks.filter((t) => t.workspaceId === params.workspaceId);
  const wsApprovals = params.approvals.filter((a) => a.workspaceId === params.workspaceId);
  const wsEvents = params.events.filter((e) => e.workspaceId === params.workspaceId);

  const nowMs = Date.parse(params.nowIso);

  const openTasks = wsTasks.filter(
    (t) => t.status === 'available' || t.status === 'claimed' || t.status === 'in_progress'
  );
  const overdueTasks = openTasks.filter((t) => t.dueAt && Date.parse(t.dueAt) < nowMs).length;
  const myAssignedTasks = openTasks.filter(
    (t) => t.assigneeUserId === params.currentUserId || t.candidateUserIds.includes(params.currentUserId)
  ).length;

  // Average completion hours (completed + rejected instances with valid timestamps)
  const finished = wsInst.filter((i) => i.completedAt && i.startedAt);
  let avgCompletionHours: number | null = null;
  if (finished.length > 0) {
    const sumHours = finished.reduce((acc, i) => {
      const diffMs = Math.max(0, Date.parse(i.completedAt!) - Date.parse(i.startedAt));
      return acc + diffMs / 3_600_000;
    }, 0);
    avgCompletionHours = Math.round((sumHours / finished.length) * 10) / 10;
  }

  // Average approval turnaround hours (task createdAt -> approval decidedAt)
  const taskMap = new Map(wsTasks.map((t) => [t.id, t]));
  let turnSum = 0;
  let turnCount = 0;
  for (const app of wsApprovals) {
    const tk = taskMap.get(app.workflowTaskId);
    if (!tk) continue;
    const diff = Date.parse(app.decidedAt) - Date.parse(tk.createdAt);
    if (Number.isFinite(diff) && diff >= 0) {
      turnSum += diff / 3_600_000;
      turnCount += 1;
    }
  }
  const avgApprovalTurnaroundHours =
    turnCount > 0 ? Math.round((turnSum / turnCount) * 10) / 10 : null;

  return {
    totalDefinitions: wsDefs.length,
    activeDefinitions: wsDefs.filter((d) => d.status === 'active').length,
    totalInstances: wsInst.length,
    activeInstances: wsInst.filter((i) => i.status === 'running' || i.status === 'waiting').length,
    waitingInstances: wsInst.filter((i) => i.status === 'waiting').length,
    completedInstances: wsInst.filter((i) => i.status === 'completed').length,
    rejectedInstances: wsInst.filter((i) => i.status === 'rejected').length,
    failedInstances: wsInst.filter((i) => i.status === 'failed').length,
    cancelledInstances: wsInst.filter((i) => i.status === 'cancelled').length,
    overdueTasks,
    myAssignedTasks,
    teamAssignedTasks: openTasks.length,
    timeoutCount: wsEvents.filter((e) => e.eventType === 'timeout_triggered').length,
    avgCompletionHours,
    avgApprovalTurnaroundHours,
  };
}
