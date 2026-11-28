/* ==================== TADBIR Comprehensive — Workflows Module Domain Types ==================== */

export type WorkflowDefinitionStatus = 'draft' | 'active' | 'paused' | 'retired' | 'archived';
export type WorkflowVersionStatus = 'draft' | 'published' | 'retired';

export type WorkflowStepType =
  | 'start'
  | 'human_task'
  | 'approval'
  | 'condition'
  | 'automated_action'
  | 'wait'
  | 'parallel_split'
  | 'parallel_join'
  | 'end';

export type WorkflowTransitionType =
  | 'unconditional'
  | 'conditional'
  | 'approval'
  | 'rejection'
  | 'timeout'
  | 'exception';

export type WorkflowTriggerType =
  | 'manual'
  | 'form_submission'
  | 'registration_submitted'
  | 'registration_approved'
  | 'crm_lead_created'
  | 'crm_lead_qualified'
  | 'hr_leave_submitted'
  | 'hr_application_submitted'
  | 'event_registration_closed'
  | 'competition_entry_submitted'
  | 'challenge_evidence_submitted'
  | 'project_change_request_submitted'
  | 'meeting_minutes_submitted'
  | 'goal_review_submitted'
  | 'okr_approval_requested'
  | 'note_review_submitted'
  | 'asset_review_submitted'
  | 'content_approval_requested'
  | 'operational_record_submitted'
  | 'operational_record_closure_requested'
  | 'scheduled';

export type WorkflowSourceModule =
  | 'workflows'
  | 'forms'
  | 'registrations'
  | 'events'
  | 'competitions'
  | 'challenges'
  | 'crm'
  | 'hrm'
  | 'procurement'
  | 'projects'
  | 'tasks'
  | 'calendar'
  | 'meetings'
  | 'goals'
  | 'habits'
  | 'notes'
  | 'dam'
  | 'content'
  | 'operational_records';

export type WorkflowVariableType =
  | 'text'
  | 'number'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'enum'
  | 'entity_ref'
  | 'list'
  | 'structured';

export type WorkflowConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'in_list'
  | 'not_in_list'
  | 'is_empty'
  | 'is_not_empty'
  | 'date_before'
  | 'date_after';

export type WorkflowInstanceStatus =
  | 'running'
  | 'waiting'
  | 'suspended'
  | 'completed'
  | 'rejected'
  | 'cancelled'
  | 'failed';

export type WorkflowTaskStatus =
  | 'available'
  | 'claimed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'expired';

export type ApprovalMode =
  | 'single'
  | 'sequential'
  | 'parallel_all'
  | 'parallel_any'
  | 'min_count'
  | 'threshold';

export type ApprovalDecisionChoice = 'approve' | 'reject' | 'request_changes' | 'abstain';

export type AssignmentRuleStrategy =
  | 'specific_user'
  | 'workspace_role'
  | 'organization_role'
  | 'hrm_manager'
  | 'record_owner'
  | 'approver_group';

export type TimeoutActionType = 'notify' | 'reassign' | 'mark_expired' | 'timeout_transition';

export type WorkflowActionKey =
  | 'update_source_status'
  | 'create_module_task'
  | 'create_notification'
  | 'assign_user'
  | 'set_variable'
  | 'append_activity_comment'
  | 'record_approval_audit'
  | 'hrm_apply_leave_decision'
  | 'registration_apply_review'
  | 'crm_apply_lead_review'
  | 'open_followup_workflow'
  | 'link_record';

export type WorkflowEventType =
  | 'workflow_created'
  | 'version_published'
  | 'instance_started'
  | 'step_activated'
  | 'task_assigned'
  | 'task_claimed'
  | 'task_released'
  | 'task_reassigned'
  | 'approval_recorded'
  | 'transition_selected'
  | 'action_executed'
  | 'action_failed'
  | 'timeout_triggered'
  | 'escalation_performed'
  | 'wait_resumed'
  | 'instance_suspended'
  | 'instance_resumed'
  | 'instance_completed'
  | 'instance_rejected'
  | 'instance_failed'
  | 'instance_cancelled';

/* ==================== Core Definition & Version Entities ==================== */

export interface WorkflowVariableDefinition {
  key: string;
  label: string;
  type: WorkflowVariableType;
  required: boolean;
  defaultValue?: unknown;
  source: 'manual' | 'form_submission' | 'trigger_event' | 'related_entity' | 'step_output' | 'action_output';
  enumValues?: string[];
  validationHint?: string;
}

export interface WorkflowConditionLeaf {
  kind: 'leaf';
  fieldKey: string;
  operator: WorkflowConditionOperator;
  value?: unknown;
}

export interface WorkflowConditionGroup {
  kind: 'group';
  logic: 'AND' | 'OR' | 'NOT';
  items: Array<WorkflowConditionLeaf | WorkflowConditionGroup>;
}

export interface WorkflowCondition {
  id: string;
  workflowVersionId: string;
  name: string;
  expression: WorkflowConditionGroup;
}

export interface WorkflowAssignmentRule {
  id: string;
  workflowVersionId: string;
  name: string;
  strategy: AssignmentRuleStrategy;
  targetUserIds?: string[];
  targetRoleId?: string;
  targetRoleLabel?: string;
  fallbackUserId?: string;
  /** Sequential or parallel ordered list of approver user IDs when strategy is approver_group */
  orderedApproverUserIds?: string[];
  orderedApproverNames?: Record<string, string>;
}

export interface WorkflowTimeoutRule {
  id: string;
  workflowVersionId: string;
  name: string;
  deadlineHours: number;
  reminderBeforeHours?: number;
  escalationDelayHours?: number;
  action: TimeoutActionType;
  escalateToUserId?: string;
  escalateToUserName?: string;
  escalateToRoleId?: string;
}

export interface WorkflowActionDefinition {
  id: string;
  workflowVersionId: string;
  actionKey: WorkflowActionKey;
  label: string;
  config: Record<string, unknown>;
  idempotencyPolicy: 'per_instance_step' | 'per_trigger_event' | 'always';
  retryable: boolean;
  maxRetries: number;
}

export interface WorkflowStepConfiguration {
  // Approval config
  approvalMode?: ApprovalMode;
  minApprovalsRequired?: number;
  thresholdPercent?: number;
  allowAbstain?: boolean;
  allowRequestChanges?: boolean;
  rejectionPolicy?: 'reject_immediately' | 'require_majority_reject';
  // Human task / Form config
  formId?: string;
  formVersionId?: string;
  instructions?: string;
  // Condition config
  conditionId?: string;
  // Automated action config
  actionDefinitionId?: string;
  // Wait config
  waitMode?: 'duration_hours' | 'fixed_datetime' | 'record_status' | 'local_event';
  waitDurationHours?: number;
  waitUntilIso?: string;
  waitEventName?: string;
  waitTargetStatus?: string;
  // Parallel join config
  joinMode?: 'all' | 'any';
  cancelRemainingBranchesOnAny?: boolean;
  // End config
  endOutcome?: 'completed' | 'rejected' | 'cancelled';
  // Loopback safety
  maxIterations?: number;
}

export interface WorkflowStep {
  id: string;
  workflowVersionId: string;
  key: string;
  name: string;
  description: string;
  stepType: WorkflowStepType;
  configuration: WorkflowStepConfiguration;
  assignmentRuleId?: string | null;
  timeoutRuleId?: string | null;
  order: number;
  createdAt: string;
}

export interface WorkflowTransition {
  id: string;
  workflowVersionId: string;
  sourceStepId: string;
  targetStepId: string;
  label: string;
  transitionType: WorkflowTransitionType;
  conditionId?: string | null;
  priority: number;
  isDefault: boolean;
}

export interface WorkflowTrigger {
  id: string;
  workflowVersionId: string;
  triggerType: WorkflowTriggerType;
  sourceModule: WorkflowSourceModule;
  sourceEvent: string;
  sourceEntityType: string;
  filterConditions?: WorkflowConditionGroup | null;
  enabled: boolean;
  idempotencyPolicy: 'once_per_event' | 'once_per_source_entity' | 'allow_multiple';
  triggerKey: string;
  scheduledAtIso?: string | null;
  /** Pinned FormVersion when triggerType === 'form_submission' */
  formId?: string | null;
  formVersionId?: string | null;
}

export interface WorkflowConfigurationSnapshot {
  variables: WorkflowVariableDefinition[];
  steps: WorkflowStep[];
  transitions: WorkflowTransition[];
  conditions: WorkflowCondition[];
  triggers: WorkflowTrigger[];
  actions: WorkflowActionDefinition[];
  assignmentRules: WorkflowAssignmentRule[];
  timeoutRules: WorkflowTimeoutRule[];
  formReferences: Array<{ formId: string; formVersionId: string; formTitle: string }>;
}

export interface WorkflowVersion {
  id: string;
  workflowDefinitionId: string;
  workspaceId: string;
  versionNumber: number;
  status: WorkflowVersionStatus;
  changeNote: string;
  publishedAt: string | null;
  publishedByUserId: string | null;
  configurationSnapshot: WorkflowConfigurationSnapshot;
  createdAt: string;
}

export interface WorkflowDefinition {
  id: string;
  workspaceId: string;
  name: string;
  code: string;
  description: string;
  category: string;
  status: WorkflowDefinitionStatus;
  ownerUserId: string;
  ownerName: string;
  latestVersionId: string | null;
  publishedVersionId: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface WorkflowTemplate {
  id: string;
  workspaceId: string | null; // null = product-provided read-only example
  isSystemTemplate: boolean;
  name: string;
  codePrefix: string;
  category: string;
  description: string;
  sourceModule: WorkflowSourceModule;
  snapshot: WorkflowConfigurationSnapshot;
  createdAt: string;
}

/* ==================== Runtime Execution Entities ==================== */

export interface WorkflowExecutionToken {
  id: string;
  workflowInstanceId: string;
  branchKey: string;
  parentTokenId: string | null;
  splitStepId: string | null;
  currentStepId: string;
  status: 'active' | 'waiting' | 'joined' | 'completed' | 'cancelled' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowInstance {
  id: string;
  workspaceId: string;
  workflowDefinitionId: string;
  workflowVersionId: string;
  versionNumber: number;
  workflowNameSnapshot: string;
  status: WorkflowInstanceStatus;
  sourceModule: WorkflowSourceModule | null;
  sourceEntityType: string | null;
  sourceEntityId: string | null;
  sourceEntityLabel?: string | null;
  sourceFormSubmissionId?: string | null;
  triggerEventId: string | null;
  idempotencyKey: string | null;
  startedByUserId: string | null;
  startedByName: string;
  startedAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  currentVariables: Record<string, unknown>;
  outcome: string | null;
  failureReason: string | null;
  stepExecutionCounts: Record<string, number>;
  /** Track joined parallel splits to prevent double continuation */
  completedJoinStepIds: string[];
}

export interface WorkflowAssignment {
  id: string;
  workflowTaskId: string;
  assigneeUserId: string | null;
  assigneeName: string;
  assigneeRoleId: string | null;
  assignedByName: string;
  assignedAt: string;
  reason: string;
}

export interface WorkflowTask {
  id: string;
  workflowInstanceId: string;
  workflowStepId: string;
  tokenId: string;
  workspaceId: string;
  stepType: 'human_task' | 'approval';
  title: string;
  description: string;
  assigneeUserId: string | null;
  assigneeName: string;
  assigneeRoleId: string | null;
  candidateUserIds: string[];
  /** Sequential approval tracking */
  approvalMode?: ApprovalMode;
  approvalRound: number;
  sequentialApproverIds?: string[];
  sequentialIndex?: number;
  requiredApproverIds?: string[];
  status: WorkflowTaskStatus;
  linkedModuleTaskId: string | null;
  stepFormSubmissionId: string | null;
  createdAt: string;
  dueAt: string | null;
  claimedAt: string | null;
  completedAt: string | null;
  outcome: string | null;
  completionComment: string | null;
  escalatedCount: number;
}

export interface ApprovalDecision {
  id: string;
  workspaceId: string;
  workflowInstanceId: string;
  workflowTaskId: string;
  workflowStepId: string;
  approvalRound: number;
  approverUserId: string;
  approverName: string;
  decision: ApprovalDecisionChoice;
  comment: string;
  decidedAt: string;
}

export interface WorkflowTimer {
  id: string;
  workspaceId: string;
  workflowInstanceId: string;
  workflowStepId: string;
  tokenId: string;
  workflowTaskId: string | null;
  kind: 'wait_until' | 'step_timeout' | 'reminder' | 'escalation';
  fireAtIso: string;
  status: 'pending' | 'fired' | 'cancelled';
  waitConditionSummary: string;
  firedAtIso: string | null;
}

export interface WorkflowActionExecution {
  id: string;
  workspaceId: string;
  workflowInstanceId: string;
  workflowStepId: string;
  actionDefinitionId: string;
  actionKey: WorkflowActionKey;
  idempotencyKey: string;
  status: 'succeeded' | 'failed';
  attempts: number;
  retryable: boolean;
  resultSummary: string;
  errorMessage: string | null;
  executedAt: string;
}

export interface WorkflowEvent {
  id: string;
  workspaceId: string;
  workflowInstanceId: string | null;
  workflowDefinitionId: string | null;
  actorUserId: string | null;
  actorName: string;
  eventType: WorkflowEventType;
  stepId: string | null;
  taskId: string | null;
  occurredAt: string;
  payloadSummary: string;
}

export interface WorkflowActionInboxItem {
  id: string;
  workspaceId: string;
  workflowInstanceId: string;
  workflowTaskId: string;
  title: string;
  detail: string;
  assigneeUserId: string | null;
  status: 'open' | 'resolved' | 'cancelled';
  createdAt: string;
  resolvedAt: string | null;
}

export interface WorkflowValidationFinding {
  severity: 'error' | 'warning';
  code: string;
  stepId?: string;
  message: string;
}

export interface WorkflowValidationResult {
  valid: boolean;
  findings: WorkflowValidationFinding[];
}

export interface WorkflowMetricsSummary {
  totalDefinitions: number;
  activeDefinitions: number;
  totalInstances: number;
  activeInstances: number;
  waitingInstances: number;
  completedInstances: number;
  rejectedInstances: number;
  failedInstances: number;
  cancelledInstances: number;
  overdueTasks: number;
  myAssignedTasks: number;
  teamAssignedTasks: number;
  timeoutCount: number;
  avgCompletionHours: number | null;
  avgApprovalTurnaroundHours: number | null;
}

export interface WorkflowsRepositorySlice {
  workflowDefinitions: WorkflowDefinition[];
  workflowVersions: WorkflowVersion[];
  workflowTemplates: WorkflowTemplate[];
  workflowInstances: WorkflowInstance[];
  workflowExecutionTokens: WorkflowExecutionToken[];
  workflowTasks: WorkflowTask[];
  workflowAssignments: WorkflowAssignment[];
  workflowApprovals: ApprovalDecision[];
  workflowTimers: WorkflowTimer[];
  workflowActionExecutions: WorkflowActionExecution[];
  workflowEvents: WorkflowEvent[];
  workflowActionInboxItems: WorkflowActionInboxItem[];
  workflowDemoClockIso: string;
}

/* ==================== Persian Label Maps ==================== */

export const WORKFLOW_DEF_STATUS_LABELS: Record<WorkflowDefinitionStatus, string> = {
  draft: 'پیش‌نویس',
  active: 'فعال',
  paused: 'متوقف موقت',
  retired: 'بازنشسته',
  archived: 'بایگانی‌شده',
};

export const WORKFLOW_VERSION_STATUS_LABELS: Record<WorkflowVersionStatus, string> = {
  draft: 'نسخه پیش‌نویس',
  published: 'منتشرشده (تغییرناپذیر)',
  retired: 'نسخه بازنشسته',
};

export const WORKFLOW_STEP_TYPE_LABELS: Record<WorkflowStepType, string> = {
  start: 'شروع فرآیند',
  human_task: 'وظیفه انسانی',
  approval: 'تأییدیه (Approval)',
  condition: 'شرط و انشعاب',
  automated_action: 'عملیات خودکار کنترل‌شده',
  wait: 'توقف / انتظار (Wait)',
  parallel_split: 'انشعاب موازی (Split)',
  parallel_join: 'تجمیع موازی (Join)',
  end: 'پایان فرآیند',
};

export const WORKFLOW_TRANSITION_TYPE_LABELS: Record<WorkflowTransitionType, string> = {
  unconditional: 'مستقیم (بدون شرط)',
  conditional: 'شرطی',
  approval: 'مسیر تأیید',
  rejection: 'مسیر رد / بازگشت',
  timeout: 'مسیر اتمام مهلت (Timeout)',
  exception: 'مسیر خطا (Exception)',
};

export const WORKFLOW_TRIGGER_TYPE_LABELS: Record<WorkflowTriggerType, string> = {
  manual: 'شروع دستی توسط کاربر مجاز',
  form_submission: 'ثبت پاسخ فرم منتشرشده',
  registration_submitted: 'ثبت درخواست ثبت‌نام',
  registration_approved: 'تأیید ثبت‌نام شرکت‌کننده',
  crm_lead_created: 'ثبت سرنخ جدید CRM',
  crm_lead_qualified: 'احراز صلاحیت سرنخ CRM',
  hr_leave_submitted: 'ثبت درخواست مرخصی HRM',
  hr_application_submitted: 'ثبت درخواست استخدام HRM',
  event_registration_closed: 'بسته‌شدن ثبت‌نام رویداد',
  competition_entry_submitted: 'ارسال اثر مسابقه',
  challenge_evidence_submitted: 'ارسال مدرک چالش',
  project_change_request_submitted: 'ثبت درخواست تغییر پروژه (CR)',
  meeting_minutes_submitted: 'ارسال صورتجلسه رسمی برای تأیید',
  goal_review_submitted: 'ارسال ارزیابی هدف یا OKR برای تأیید',
  okr_approval_requested: 'درخواست تأیید چرخه یا هدف OKR',
  note_review_submitted: 'ارسال یادداشت برای بازبینی و تأیید دانش',
  asset_review_submitted: 'ارسال دارایی دیجیتال برای تأیید حقوقی/برند (DAM)',
  content_approval_requested: 'درخواست تأیید ویراستاری و انتشار محتوا',
  operational_record_submitted: 'ثبت و ارسال پرونده عملیاتی برای بررسی',
  operational_record_closure_requested: 'درخواست تأیید اختتام پرونده عملیاتی',
  scheduled: 'زمان‌بندی‌شده (ساعت شبیه‌ساز)',
};

export const WORKFLOW_INSTANCE_STATUS_LABELS: Record<WorkflowInstanceStatus, string> = {
  running: 'در حال اجرا',
  waiting: 'در انتظار اقدام/زمان',
  suspended: 'معلق‌شده',
  completed: 'تکمیل‌شده',
  rejected: 'ردشده',
  cancelled: 'لغوشده',
  failed: 'ناموفق (نیازمند بازیابی)',
};

export const WORKFLOW_TASK_STATUS_LABELS: Record<WorkflowTaskStatus, string> = {
  available: 'آماده پذیرش',
  claimed: 'پذیرفته‌شده',
  in_progress: 'در دست اقدام',
  completed: 'تکمیل‌شده',
  cancelled: 'لغوشده',
  expired: 'منقضی‌شده',
};

export const APPROVAL_MODE_LABELS: Record<ApprovalMode, string> = {
  single: 'تک‌تأییدکننده',
  sequential: 'تأیید متوالی (مرحله‌به‌مرحله)',
  parallel_all: 'تأیید موازی (همه الزامی)',
  parallel_any: 'تأیید موازی (حداقل یک نفر)',
  min_count: 'تأیید با حداقل تعداد مشخص',
  threshold: 'تأیید با حد نصاب درصدی',
};

export const APPROVAL_DECISION_LABELS: Record<ApprovalDecisionChoice, string> = {
  approve: 'تأیید',
  reject: 'رد',
  request_changes: 'درخواست اصلاح',
  abstain: 'رأی ممتنع',
};

export const ASSIGNMENT_STRATEGY_LABELS: Record<AssignmentRuleStrategy, string> = {
  specific_user: 'کاربر مشخص مجاز',
  workspace_role: 'نقش فضای کاری',
  organization_role: 'نقش سازمانی معتبر',
  hrm_manager: 'مدیر مستقیم کارمند (از HRM)',
  record_owner: 'مالک رکورد مرتبط',
  approver_group: 'گروه تأییدکنندگان مشخص',
};

export const ACTION_KEY_LABELS: Record<WorkflowActionKey, string> = {
  update_source_status: 'به‌روزرسانی وضعیت رکورد مبدأ',
  create_module_task: 'ایجاد وظیفه مرتبط در ماژول وظایف',
  create_notification: 'ثبت اعلان داخلی سامانه',
  assign_user: 'تخصیص کاربر مسئول',
  set_variable: 'به‌روزرسانی متغیر مجاز فرآیند',
  append_activity_comment: 'افزودن یادداشت/رویداد به پرونده',
  record_approval_audit: 'ثبت سند ممیزی تأیید',
  hrm_apply_leave_decision: 'اعمال نتیجه مرخصی در موتور HRM',
  registration_apply_review: 'اعمال نتیجه بررسی ثبت‌نام (با رعایت ظرفیت)',
  crm_apply_lead_review: 'اعمال نتیجه بررسی سرنخ CRM (حفظ انتساب)',
  open_followup_workflow: 'آغاز فرآیند پیگیری بعدی',
  link_record: 'اتصال به فرم یا رکورد موجود',
};

export const CONDITION_OPERATOR_LABELS: Record<WorkflowConditionOperator, string> = {
  equals: 'برابر با',
  not_equals: 'مخالف با',
  gt: 'بزرگ‌تر از',
  gte: 'بزرگ‌تر یا مساوی',
  lt: 'کوچک‌تر از',
  lte: 'کوچک‌تر یا مساوی',
  contains: 'شامل',
  in_list: 'در فهرست',
  not_in_list: 'خارج از فهرست',
  is_empty: 'خالی باشد',
  is_not_empty: 'خالی نباشد',
  date_before: 'تاریخ پیش از',
  date_after: 'تاریخ پس از',
};

export const WORKFLOW_EVENT_TYPE_LABELS: Record<WorkflowEventType, string> = {
  workflow_created: 'ایجاد تعریف گردش کار',
  version_published: 'انتشار نسخه تغییرناپذیر',
  instance_started: 'آغاز اجرای جدید',
  step_activated: 'فعال‌شدن گام',
  task_assigned: 'ارجاع وظیفه انسانی',
  task_claimed: 'پذیرش وظیفه توسط کاربر',
  task_released: 'آزادسازی وظیفه',
  task_reassigned: 'بازارجاع وظیفه',
  approval_recorded: 'ثبت تصمیم تأییدیه',
  transition_selected: 'انتخاب مسیر انتقال',
  action_executed: 'اجرای عملیات خودکار',
  action_failed: 'خطای عملیات خودکار',
  timeout_triggered: 'اتمام مهلت گام (Timeout)',
  escalation_performed: 'ارجاع تصاعدی (Escalation)',
  wait_resumed: 'ادامه پس از انتظار (Wait)',
  instance_suspended: 'تعلیق اجرا',
  instance_resumed: 'ازسرگیری اجرا',
  instance_completed: 'تکمیل موفق فرآیند',
  instance_rejected: 'خاتمه با وضعیت ردشده',
  instance_failed: 'توقف با خطای اجرا',
  instance_cancelled: 'لغو فرآیند',
};
