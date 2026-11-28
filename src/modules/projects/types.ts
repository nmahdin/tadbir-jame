/* ==================== TADBIR Comprehensive — Projects & Tasks Specialist Domain Types ==================== */
/* Shared localStorage repository slice (schemaVersion: 10) — workspace-scoped, non-destructive, cross-module integrated */

export type ProjectLifecycleStatus =
  | 'draft'
  | 'planned'
  | 'active'
  | 'on_hold'
  | 'at_risk'
  | 'completed'
  | 'cancelled'
  | 'archived';

export type ProjectHealthStatus = 'on_track' | 'at_risk' | 'critical' | 'completed';

export type ProjectPriority = 'low' | 'medium' | 'high' | 'critical';

export type ProjectClassification =
  | 'internal'
  | 'client_delivery'
  | 'product_development'
  | 'marketing_campaign'
  | 'operational_improvement'
  | 'infrastructure';

export type ProjectProgressRule =
  | 'task_completion_weighted'
  | 'effort_based'
  | 'milestone_based'
  | 'manual';

export type ProjectMemberRole =
  | 'project_manager'
  | 'team_lead'
  | 'contributor'
  | 'stakeholder'
  | 'viewer';

export type ProjectVisibility = 'workspace_members' | 'project_team_only' | 'restricted_confidential';

export type PmPhaseStatus = 'not_started' | 'in_progress' | 'completed' | 'on_hold';

export type PmMilestoneStatus = 'upcoming' | 'at_risk' | 'achieved' | 'missed';

export type PmDeliverableStatus = 'draft' | 'in_review' | 'approved' | 'rejected' | 'delivered';

export type PmTaskStatus =
  | 'backlog'
  | 'todo'
  | 'in_progress'
  | 'in_review'
  | 'blocked'
  | 'done'
  | 'cancelled';

export type PmTaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type PmTaskTypeKey = 'task' | 'feature' | 'deliverable_work' | 'bug' | 'meeting_action' | 'approval_item';

export type PmDependencyType = 'FS' | 'SS' | 'FF' | 'SF';

export type PmRecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'biweekly' | 'monthly';

export type PmRiskLikelihood = 1 | 2 | 3 | 4 | 5;
export type PmRiskImpact = 1 | 2 | 3 | 4 | 5;
export type PmRiskStatus = 'identified' | 'analyzing' | 'mitigating' | 'monitored' | 'closed' | 'occurred';

export type PmIssueSeverity = 'low' | 'medium' | 'high' | 'critical';
export type PmIssueStatus = 'open' | 'investigating' | 'blocked_external' | 'resolved' | 'closed';

export type PmDecisionStatus = 'proposed' | 'approved' | 'superseded' | 'rejected';

export type PmChangeRequestStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'implemented';

export type PmTaskViewMode = 'list' | 'kanban' | 'calendar' | 'gantt';

/* ==================== Core Portfolio & Project Entities ==================== */

export interface PmPortfolio {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  description: string;
  ownerUserId: string;
  ownerName: string;
  strategicTheme: string;
  targetBudgetToman: number;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface PmProjectCharter {
  objectives: string[];
  scopeSummary: string;
  outOfScope: string;
  successCriteria: string[];
  assumptions: string;
  constraints: string;
  sponsorName: string;
  approvedAt: string | null;
}

export interface PmCrossModuleLinks {
  financeProjectId: string | null;
  financeBudgetId: string | null;
  costCenterId: string | null;
  linkedCommitmentIds: string[];
  linkedExpenseIds: string[];
  linkedPurchaseInvoiceIds: string[];
  crmCompanyId: string | null;
  crmOpportunityId: string | null;
  campaignId: string | null;
  eventId: string | null;
  workflowDefinitionId: string | null;
}

export interface PmProject {
  id: string;
  workspaceId: string;
  portfolioId: string | null;
  code: string;
  name: string;
  description: string;
  classification: ProjectClassification;
  priority: ProjectPriority;
  status: ProjectLifecycleStatus;
  health: ProjectHealthStatus;
  visibility: ProjectVisibility;
  ownerUserId: string;
  ownerName: string;
  ownerEmployeeId: string | null;
  plannedStartDate: string; // YYYY-MM-DD
  plannedEndDate: string; // YYYY-MM-DD
  actualStartDate: string | null;
  actualEndDate: string | null;
  progressRule: ProjectProgressRule;
  manualProgressPercent: number;
  plannedBudgetToman: number;
  forecastCostToman: number;
  plannedEffortHours: number;
  templateIdUsed: string | null;
  charter: PmProjectCharter;
  links: PmCrossModuleLinks;
  tags: string[];
  customFieldValues: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface PmProjectDependency {
  id: string;
  workspaceId: string;
  predecessorProjectId: string;
  successorProjectId: string;
  dependencyType: PmDependencyType;
  lagDays: number;
  notes: string;
  createdAt: string;
}

export interface PmPhase {
  id: string;
  workspaceId: string;
  projectId: string;
  code: string;
  name: string;
  description: string;
  orderIndex: number;
  plannedStartDate: string;
  plannedEndDate: string;
  status: PmPhaseStatus;
  gateRequired: boolean;
  gateApproved: boolean;
  createdAt: string;
}

export interface PmWorkPackage {
  id: string;
  workspaceId: string;
  projectId: string;
  phaseId: string;
  wbsCode: string; // e.g. 1.1, 1.2
  title: string;
  description: string;
  ownerEmployeeId: string | null;
  ownerName: string;
  plannedHours: number;
  plannedCostToman: number;
  status: PmPhaseStatus;
  createdAt: string;
}

export interface PmMilestone {
  id: string;
  workspaceId: string;
  projectId: string;
  phaseId: string | null;
  title: string;
  description: string;
  targetDate: string;
  actualDate: string | null;
  status: PmMilestoneStatus;
  isMandatory: boolean;
  ownerName: string;
  createdAt: string;
}

export interface PmDeliverable {
  id: string;
  workspaceId: string;
  projectId: string;
  phaseId: string | null;
  milestoneId: string | null;
  code: string;
  title: string;
  acceptanceCriteria: string;
  ownerName: string;
  dueDate: string;
  status: PmDeliverableStatus;
  isMandatoryForClosure: boolean;
  approvedByName: string | null;
  approvedAt: string | null;
  attachmentRef: string | null;
  createdAt: string;
}

export interface PmBaselineTaskSnapshot {
  taskId: string;
  code: string;
  title: string;
  plannedStartDate: string;
  plannedEndDate: string;
  estimatedHours: number;
  status: PmTaskStatus;
}

export interface PmBaselineMilestoneSnapshot {
  milestoneId: string;
  title: string;
  targetDate: string;
  status: PmMilestoneStatus;
}

export interface PmBaselineSnapshot {
  id: string;
  workspaceId: string;
  projectId: string;
  versionNumber: number;
  name: string;
  notes: string;
  capturedAt: string;
  capturedByName: string;
  plannedStartDate: string;
  plannedEndDate: string;
  plannedBudgetToman: number;
  plannedEffortHours: number;
  progressPercentAtCapture: number;
  tasks: PmBaselineTaskSnapshot[];
  milestones: PmBaselineMilestoneSnapshot[];
  isImmutable: true;
}

/* ==================== Advanced Task Management Entities ==================== */

export interface PmTaskChecklistItem {
  id: string;
  title: string;
  isDone: boolean;
  assigneeName?: string;
}

export interface PmTaskHistoryItem {
  id: string;
  timestamp: string;
  actorName: string;
  action: string;
  fromValue?: string;
  toValue?: string;
}

export interface PmTask {
  id: string;
  workspaceId: string;
  projectId: string | null; // null => Standalone Workspace Task
  phaseId: string | null;
  workPackageId: string | null;
  parentTaskId: string | null; // Hierarchical subtask support
  code: string;
  title: string;
  description: string;
  taskType: PmTaskTypeKey;
  status: PmTaskStatus;
  customStatusLabel?: string | null;
  priority: PmTaskPriority;
  assigneeEmployeeId: string | null;
  assigneeName: string;
  reporterName: string;
  startDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  completedAt: string | null;
  estimatedHours: number;
  loggedHours: number;
  weight: number; // Weight for weighted progress calculation (>=1)
  checklist: PmTaskChecklistItem[];
  recurrence: PmRecurrenceFrequency;
  nextRecurrenceDate: string | null;
  constraintType: 'asap' | 'must_start_on' | 'finish_no_later_than';
  constraintDate: string | null;
  tags: string[];
  customFieldValues: Record<string, string>;
  history: PmTaskHistoryItem[];
  createdAt: string;
  updatedAt: string;
}

export interface PmTaskDependency {
  id: string;
  workspaceId: string;
  projectId: string | null;
  predecessorTaskId: string;
  successorTaskId: string;
  dependencyType: PmDependencyType;
  lagDays: number;
  createdAt: string;
}

/* ==================== Resource, Capacity & Time Tracking Entities ==================== */

export interface PmProjectMember {
  id: string;
  workspaceId: string;
  projectId: string;
  employeeId: string | null;
  userId: string | null;
  displayName: string;
  jobTitle: string;
  projectRole: ProjectMemberRole;
  allocationPercent: number; // e.g. 50, 80, 100
  capacityHoursPerWeek: number; // e.g. 40
  hourlyCostRateToman: number;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface PmTimeEntry {
  id: string;
  workspaceId: string;
  projectId: string | null;
  taskId: string | null;
  employeeId: string | null;
  memberName: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  billable: boolean;
  description: string;
  source: 'manual' | 'timer' | 'hrm_imported';
  linkedHrmTimesheetEntryId: string | null; // Strict deduplication anchor with HRM
  createdAt: string;
}

export interface PmActiveTimer {
  id: string;
  workspaceId: string;
  projectId: string | null;
  taskId: string | null;
  taskTitle: string;
  employeeId: string | null;
  memberName: string;
  startedAtIso: string;
  notes: string;
}

/* ==================== Risks, Issues, Decisions & Change Requests ==================== */

export interface PmRisk {
  id: string;
  workspaceId: string;
  projectId: string;
  code: string;
  title: string;
  category: 'schedule' | 'budget' | 'technical' | 'resource' | 'procurement' | 'stakeholder';
  likelihood: PmRiskLikelihood;
  impact: PmRiskImpact;
  score: number; // likelihood * impact (1..25)
  status: PmRiskStatus;
  ownerName: string;
  mitigationPlan: string;
  contingencyPlan: string;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PmIssue {
  id: string;
  workspaceId: string;
  projectId: string;
  linkedTaskId: string | null;
  code: string;
  title: string;
  description: string;
  severity: PmIssueSeverity;
  isBlocker: boolean;
  status: PmIssueStatus;
  ownerName: string;
  resolutionNotes: string;
  reportedAt: string;
  resolvedAt: string | null;
}

export interface PmDecision {
  id: string;
  workspaceId: string;
  projectId: string;
  code: string;
  title: string;
  rationale: string;
  impactSummary: string;
  decidedByName: string;
  status: PmDecisionStatus;
  decidedAt: string;
}

export interface PmChangeRequestHistory {
  id: string;
  timestamp: string;
  actorName: string;
  fromStatus: PmChangeRequestStatus;
  toStatus: PmChangeRequestStatus;
  comment: string;
}

export interface PmChangeRequest {
  id: string;
  workspaceId: string;
  projectId: string;
  code: string;
  title: string;
  description: string;
  justification: string;
  requestedByName: string;
  scopeImpact: string;
  scheduleImpactDays: number;
  budgetImpactToman: number;
  effortImpactHours: number;
  status: PmChangeRequestStatus;
  workflowInstanceId: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewNote: string;
  history: PmChangeRequestHistory[];
  createdAt: string;
  updatedAt: string;
}

/* ==================== Collaboration, Views, Templates & Admin ==================== */

export interface PmComment {
  id: string;
  workspaceId: string;
  projectId: string | null;
  taskId: string | null;
  authorName: string;
  body: string;
  mentionedNames: string[];
  createdAt: string;
}

export interface PmMention {
  id: string;
  workspaceId: string;
  projectId: string | null;
  taskId: string | null;
  commentId: string;
  mentionedName: string;
  authorName: string;
  excerpt: string;
  isRead: boolean;
  createdAt: string;
}

export interface PmAttachmentMeta {
  id: string;
  workspaceId: string;
  projectId: string | null;
  taskId: string | null;
  fileName: string;
  mimeType: string;
  sizeLabel: string;
  damRefCode: string;
  uploadedByName: string;
  uploadedAt: string;
}

export interface PmMeetingRef {
  id: string;
  workspaceId: string;
  projectId: string;
  title: string;
  meetingDate: string;
  attendees: string[];
  decisionsSummary: string;
  notes: string;
  createdAt: string;
}

export interface PmActivityLog {
  id: string;
  workspaceId: string;
  projectId: string | null;
  entityType:
    | 'project'
    | 'phase'
    | 'milestone'
    | 'deliverable'
    | 'task'
    | 'baseline'
    | 'resource'
    | 'time'
    | 'risk'
    | 'issue'
    | 'decision'
    | 'change_request'
    | 'finance_link'
    | 'admin';
  entityId: string;
  actorName: string;
  summary: string;
  createdAt: string;
}

export interface PmSavedView {
  id: string;
  workspaceId: string;
  scope: 'projects' | 'tasks';
  name: string;
  viewMode: PmTaskViewMode;
  filters: {
    status?: string;
    priority?: string;
    assigneeName?: string;
    projectId?: string;
    onlyOverdue?: boolean;
    onlyStandalone?: boolean;
  };
  createdByName: string;
  createdAt: string;
}

export interface PmTemplatePhaseSpec {
  code: string;
  name: string;
  durationDays: number;
  gateRequired: boolean;
  milestoneTitle: string;
  deliverableTitle: string;
  tasks: Array<{
    title: string;
    taskType: PmTaskTypeKey;
    priority: PmTaskPriority;
    estimatedHours: number;
    durationDays: number;
    dependsOnPrevTask?: boolean;
  }>;
}

export interface PmProjectTemplate {
  id: string;
  workspaceId: string | null; // null => global system template available in all workspaces
  code: string;
  name: string;
  description: string;
  classification: ProjectClassification;
  defaultProgressRule: ProjectProgressRule;
  estimatedDurationDays: number;
  estimatedBudgetToman: number;
  phases: PmTemplatePhaseSpec[];
  defaultRisks: Array<{
    title: string;
    category: PmRisk['category'];
    likelihood: PmRiskLikelihood;
    impact: PmRiskImpact;
    mitigationPlan: string;
  }>;
  createdAt: string;
}

export interface PmCustomFieldDef {
  id: string;
  workspaceId: string;
  entityTarget: 'project' | 'task';
  key: string;
  label: string;
  fieldType: 'text' | 'number' | 'select' | 'date';
  options?: string[];
  required: boolean;
  isActive: boolean;
}

export interface PmCustomStatusConfig {
  id: string;
  workspaceId: string;
  statusKey: PmTaskStatus;
  labelFa: string;
  colorTone: 'neutral' | 'info' | 'warning' | 'danger' | 'success';
  orderIndex: number;
}

export interface PmSettingsConfig {
  workspaceId: string;
  projectCodePrefix: string;
  nextProjectSequence: number;
  taskCodePrefix: string;
  nextTaskSequence: number;
  crCodePrefix: string;
  nextCrSequence: number;
  defaultWeeklyCapacityHours: number;
  overallocationThresholdPercent: number;
  autoSyncTimeToHrm: boolean;
  requireDeliverableSignOffForClosure: boolean;
  requireWorkflowForChangeRequests: boolean;
  updatedAt: string;
}

export interface PmMigrationReport {
  migratedAt: string;
  fromSchemaVersion: number;
  toSchemaVersion: number;
  preservedFinanceProjectRefs: number;
  backfilledProjectsFromFinance: number;
  preservedHrmTimesheets: number;
  notes: string[];
}

/* ==================== Unified Repository Slice ==================== */

export interface ProjectsRepositorySlice {
  pmPortfolios: PmPortfolio[];
  pmProjects: PmProject[];
  pmProjectDependencies: PmProjectDependency[];
  pmPhases: PmPhase[];
  pmWorkPackages: PmWorkPackage[];
  pmMilestones: PmMilestone[];
  pmDeliverables: PmDeliverable[];
  pmBaselines: PmBaselineSnapshot[];
  pmTasks: PmTask[];
  pmTaskDependencies: PmTaskDependency[];
  pmProjectMembers: PmProjectMember[];
  pmTimeEntries: PmTimeEntry[];
  pmActiveTimers: PmActiveTimer[];
  pmRisks: PmRisk[];
  pmIssues: PmIssue[];
  pmDecisions: PmDecision[];
  pmChangeRequests: PmChangeRequest[];
  pmComments: PmComment[];
  pmMentions: PmMention[];
  pmAttachments: PmAttachmentMeta[];
  pmMeetings: PmMeetingRef[];
  pmActivityLogs: PmActivityLog[];
  pmSavedViews: PmSavedView[];
  pmProjectTemplates: PmProjectTemplate[];
  pmCustomFields: PmCustomFieldDef[];
  pmCustomStatuses: PmCustomStatusConfig[];
  pmSettingsConfigs: PmSettingsConfig[];
  pmMigrationReport: PmMigrationReport | null;
}

/* ==================== Persian UI Label Dictionaries ==================== */

export const PROJECT_STATUS_LABELS: Record<ProjectLifecycleStatus, string> = {
  draft: 'پیش‌نویس',
  planned: 'برنامه‌ریزی‌شده',
  active: 'در حال اجرا',
  on_hold: 'متوقف موقت',
  at_risk: 'در معرض ریسک',
  completed: 'تکمیل‌شده',
  cancelled: 'لغوشده',
  archived: 'بایگانی‌شده',
};

export const PROJECT_HEALTH_LABELS: Record<ProjectHealthStatus, string> = {
  on_track: 'در مسیر صحیح',
  at_risk: 'دارای ریسک',
  critical: 'بحرانی',
  completed: 'تکمیل‌شده',
};

export const PROJECT_PRIORITY_LABELS: Record<ProjectPriority, string> = {
  low: 'کم',
  medium: 'متوسط',
  high: 'بالا',
  critical: 'حیاتی',
};

export const PROJECT_CLASSIFICATION_LABELS: Record<ProjectClassification, string> = {
  internal: 'داخلی و سازمانی',
  client_delivery: 'تحویل به مشتری',
  product_development: 'توسعه محصول',
  marketing_campaign: 'بازاریابی و کمپین',
  operational_improvement: 'بهبود عملیات',
  infrastructure: 'زیرساخت و فناوری',
};

export const PROGRESS_RULE_LABELS: Record<ProjectProgressRule, string> = {
  task_completion_weighted: 'وزنی بر اساس تکمیل وظایف',
  effort_based: 'مبتنی بر نفر-ساعت کار ثبت‌شده',
  milestone_based: 'مبتنی بر تحقق مایلستون‌ها',
  manual: 'اعلام پیشرفت دستی مدیر پروژه',
};

export const PROJECT_ROLE_LABELS: Record<ProjectMemberRole, string> = {
  project_manager: 'مدیر پروژه',
  team_lead: 'سرپرست تیم',
  contributor: 'عضو اجرایی',
  stakeholder: 'ذی‌نفع',
  viewer: 'بازدیدکننده (فقط خواندنی)',
};

export const PROJECT_VISIBILITY_LABELS: Record<ProjectVisibility, string> = {
  workspace_members: 'قابل مشاهده برای اعضای فضای کاری',
  project_team_only: 'فقط اعضای تیم پروژه',
  restricted_confidential: 'محرمانه (مدیر پروژه و ذی‌نفعان مجاز)',
};

export const TASK_STATUS_LABELS: Record<PmTaskStatus, string> = {
  backlog: 'بک‌لاگ',
  todo: 'در صف انجام',
  in_progress: 'در حال انجام',
  in_review: 'در حال بازبینی',
  blocked: 'مسدود شده',
  done: 'انجام شده',
  cancelled: 'لغو شده',
};

export const TASK_PRIORITY_LABELS: Record<PmTaskPriority, string> = {
  low: 'کم',
  medium: 'متوسط',
  high: 'بالا',
  urgent: 'فوری',
};

export const TASK_TYPE_LABELS: Record<PmTaskTypeKey, string> = {
  task: 'وظیفه اجرایی',
  feature: 'قابلیت / بخش تحویلی',
  deliverable_work: 'بسته تحویلی',
  bug: 'رفع خطا / نقص',
  meeting_action: 'مصوبه جلسه',
  approval_item: 'مورد نیازمند تأیید',
};

export const DEPENDENCY_TYPE_LABELS: Record<PmDependencyType, string> = {
  FS: 'پایان به شروع (FS)',
  SS: 'شروع به شروع (SS)',
  FF: 'پایان به پایان (FF)',
  SF: 'شروع به پایان (SF)',
};

export const DELIVERABLE_STATUS_LABELS: Record<PmDeliverableStatus, string> = {
  draft: 'پیش‌نویس',
  in_review: 'در حال بررسی',
  approved: 'تأییدشده',
  rejected: 'ردشده',
  delivered: 'تحویل نهایی',
};

export const MILESTONE_STATUS_LABELS: Record<PmMilestoneStatus, string> = {
  upcoming: 'در پیش رو',
  at_risk: 'در خطر تأخیر',
  achieved: 'محقق شده',
  missed: 'تأخیر خورده',
};

export const RISK_STATUS_LABELS: Record<PmRiskStatus, string> = {
  identified: 'شناسایی‌شده',
  analyzing: 'در حال تحلیل',
  mitigating: 'در حال کاهش اثر',
  monitored: 'تحت پایش',
  closed: 'بسته‌شده',
  occurred: 'رخ‌داده',
};

export const RISK_CATEGORY_LABELS: Record<PmRisk['category'], string> = {
  schedule: 'زمان‌بندی',
  budget: 'بودجه و مالی',
  technical: 'فنی و معماری',
  resource: 'منابع انسانی',
  procurement: 'تدارکات و تأمین',
  stakeholder: 'ذی‌نفعان و محدوده',
};

export const ISSUE_STATUS_LABELS: Record<PmIssueStatus, string> = {
  open: 'باز',
  investigating: 'در حال بررسی',
  blocked_external: 'منتظر عامل بیرونی',
  resolved: 'حل‌شده',
  closed: 'بسته‌شده',
};

export const CHANGE_REQUEST_STATUS_LABELS: Record<PmChangeRequestStatus, string> = {
  draft: 'پیش‌نویس',
  submitted: 'ارسال‌شده جهت بررسی',
  under_review: 'در حال ارزیابی',
  approved: 'تأییدشده',
  rejected: 'ردشده',
  implemented: 'اجراشده در برنامه',
};

export const RECURRENCE_LABELS: Record<PmRecurrenceFrequency, string> = {
  none: 'بدون تکرار',
  daily: 'روزانه',
  weekly: 'هفتگی',
  biweekly: 'دو هفته یک‌بار',
  monthly: 'ماهانه',
};
