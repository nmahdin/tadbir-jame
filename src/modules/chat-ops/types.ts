/* ==================== TADBIR Comprehensive — Chat & Operational Records 2.0 Domain Types ==================== */
/* Strictly separated domains persisted in the centralized schema-versioned localStorage repository (schemaVersion 14) */

/* ==================== PART I: CHAT (COMMUNICATION & COLLABORATION) ==================== */

export type ChatConversationType = 'direct' | 'group' | 'channel' | 'source_linked';
export type ChatConversationStatus = 'active' | 'read_only' | 'archived';

export type ChatSourceModule =
  | 'projects'
  | 'tasks'
  | 'crm'
  | 'hrm'
  | 'meetings'
  | 'events'
  | 'competitions'
  | 'challenges'
  | 'forms'
  | 'workflows'
  | 'operational_records'
  | 'dam'
  | 'notes'
  | 'content';

export interface ChatConversation {
  id: string;
  workspaceId: string;
  conversationType: ChatConversationType;
  name: string | null;
  description: string | null;
  ownerUserId: string | null;
  sourceModule: ChatSourceModule | null;
  sourceEntityType: string | null;
  sourceEntityId: string | null;
  sourceEntityLabel: string | null;
  status: ChatConversationStatus;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export type ChatMemberRole = 'owner' | 'administrator' | 'member';
export type ChatMembershipStatus = 'active' | 'left' | 'removed';

export interface ChatMemberNotificationPreferences {
  muted: boolean;
  mentionsOnly: boolean;
  pinnedAlerts: boolean;
}

export interface ChatConversationMember {
  id: string;
  workspaceId: string;
  conversationId: string;
  userId: string;
  userName: string;
  membershipRole: ChatMemberRole;
  membershipStatus: ChatMembershipStatus;
  joinedAt: string;
  leftAt: string | null;
  lastReadSequence: number;
  notificationPreferences: ChatMemberNotificationPreferences;
}

export type ChatChannelAccessType = 'workspace_public' | 'restricted' | 'private_membership';
export type ChatPostingPolicy = 'all_members' | 'admins_only' | 'read_only';
export type ChatMembershipPolicy = 'open_join' | 'invite_only';

export interface ChatChannelCategory {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
}

export interface ChatRetentionPolicy {
  id: string;
  workspaceId: string;
  name: string;
  mode: 'keep_history' | 'archive_after_inactivity_days' | 'user_visible_tombstone';
  inactivityDays: number | null;
  allowModeratorRemoval: boolean;
}

export interface ChatChannelConfiguration {
  id: string;
  workspaceId: string;
  conversationId: string;
  channelCode: string;
  categoryId: string | null;
  accessType: ChatChannelAccessType;
  postingPolicy: ChatPostingPolicy;
  membershipPolicy: ChatMembershipPolicy;
  retentionPolicyId: string | null;
  sourceLinkPolicy: 'optional' | 'project_linked' | 'team_linked' | 'record_linked';
  status: 'active' | 'archived';
}

export type ChatMessageType = 'text' | 'system_event' | 'asset_ref' | 'entity_ref' | 'announcement';
export type ChatMessageStatus = 'active' | 'edited' | 'deleted' | 'moderated';

export interface ChatMessage {
  id: string;
  workspaceId: string;
  conversationId: string;
  senderUserId: string;
  senderName: string;
  sequenceNumber: number;
  messageType: ChatMessageType;
  content: string;
  parentMessageId: string | null;
  status: ChatMessageStatus;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  moderatedReason: string | null;
  idempotencyKey: string;
  /** Optional idempotent link when explicitly converted to a Tasks module PmTask */
  convertedTaskId: string | null;
}

export interface ChatMessageRevision {
  id: string;
  workspaceId: string;
  messageId: string;
  revisionNumber: number;
  previousContent: string;
  changedByUserId: string;
  changedByName: string;
  changedAt: string;
  reason: string | null;
}

export interface ChatMessageReaction {
  id: string;
  workspaceId: string;
  messageId: string;
  userId: string;
  userName: string;
  reactionKey: string;
  createdAt: string;
}

export interface ChatMention {
  id: string;
  workspaceId: string;
  conversationId: string;
  messageId: string;
  mentionedUserId: string;
  mentionedUserName: string;
  status: 'unread' | 'read';
  createdAt: string;
}

export interface ChatPinnedMessage {
  id: string;
  workspaceId: string;
  conversationId: string;
  messageId: string;
  pinnedByUserId: string;
  pinnedByName: string;
  pinnedAt: string;
  unpinnedAt: string | null;
}

export interface ChatSavedMessage {
  id: string;
  workspaceId: string;
  userId: string;
  conversationId: string;
  messageId: string;
  note: string;
  savedAt: string;
}

export interface ChatMessageAssetLink {
  id: string;
  workspaceId: string;
  messageId: string;
  assetId: string;
  assetVersionId: string | null;
  usageType: string;
}

export interface ChatMessageEntityLink {
  id: string;
  workspaceId: string;
  messageId: string;
  targetModule: ChatSourceModule;
  targetEntityType: string;
  targetEntityId: string;
  targetLabel: string;
  relationshipType: 'discusses' | 'references' | 'converted_to' | 'decision_share';
}

export interface ChatModerationReport {
  id: string;
  workspaceId: string;
  conversationId: string;
  messageId: string;
  reportedByUserId: string;
  reportedByName: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolvedByName: string | null;
  resolutionNote: string | null;
  createdAt: string;
}

export interface ChatAuditEvent {
  id: string;
  workspaceId: string;
  conversationId: string | null;
  entityType: 'conversation' | 'member' | 'channel' | 'message' | 'moderation' | 'export';
  entityId: string;
  actorUserId: string;
  actorName: string;
  action: string;
  summary: string;
  occurredAt: string;
}

/* ==================== PART II: OPERATIONAL RECORDS (CONFIGURABLE CASE & REGISTRY) ==================== */

export interface OperationalNumberingRule {
  id: string;
  workspaceId: string;
  name: string;
  prefix: string; // e.g., OPS, INC, INS
  includeYear: boolean;
  padLength: number; // e.g., 4 -> INC-2026-0001
  nextSequence: number;
  scope: 'workspace' | 'registry';
  allocatedNumbers: string[];
}

export type OperationalAccessPolicy = 'workspace_all' | 'assigned_and_managers' | 'restricted_managers';

export interface OperationalRegistry {
  id: string;
  workspaceId: string;
  registryCode: string;
  name: string;
  description: string;
  category: string;
  ownerUserId: string;
  ownerName: string;
  status: 'active' | 'archived';
  defaultRecordTypeId: string | null;
  numberingRuleId: string;
  accessPolicy: OperationalAccessPolicy;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export type OperationalFieldType =
  | 'text'
  | 'long_text'
  | 'integer'
  | 'decimal'
  | 'date'
  | 'datetime'
  | 'boolean'
  | 'single_select'
  | 'multi_select'
  | 'structured_status'
  | 'user_ref'
  | 'employee_ref'
  | 'department_ref'
  | 'project_ref'
  | 'task_ref'
  | 'asset_ref'
  | 'form_submission_ref'
  | 'record_ref'
  | 'repeating_group';

export interface OperationalFieldDefinition {
  key: string; // immutable stable key
  label: string;
  fieldType: OperationalFieldType;
  required: boolean;
  defaultValue?: string | number | boolean | string[];
  options?: string[];
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  visibleWhen?: { fieldKey: string; equalsValue: string } | null;
  classification: 'standard' | 'internal' | 'confidential';
  displayOrder: number;
}

export type OperationalLifecycleStage =
  | 'draft'
  | 'intake'
  | 'review'
  | 'active'
  | 'waiting'
  | 'resolved'
  | 'closed'
  | 'cancelled'
  | 'archived';

export interface OperationalStatusDefinition {
  key: string;
  label: string;
  stage: OperationalLifecycleStage;
  isTerminal: boolean;
  tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger';
}

export interface OperationalTransitionDefinition {
  id: string;
  fromStatus: string;
  toStatus: string;
  label: string;
  requiredRole: 'any_authorized' | 'assignee_or_owner' | 'reviewer_or_manager' | 'manager_only';
  requiredFieldKeys: string[];
  requireComment: boolean;
  requireEvidence: boolean;
  requireWorkflowApproval: boolean;
}

export interface OperationalEscalationRule {
  id: string;
  name: string;
  triggerOverdueDays: number;
  actionType: 'flag_overdue' | 'create_followup_action' | 'notify_manager' | 'request_reassignment';
  escalateToUserId: string | null;
  escalateToUserName: string | null;
  enabled: boolean;
}

export interface OperationalRecordType {
  id: string;
  workspaceId: string;
  registryId: string;
  typeCode: string;
  name: string;
  description: string;
  status: 'active' | 'archived';
  currentPublishedSchemaVersionId: string | null;
  createdAt: string;
}

export interface OperationalRecordSchemaVersion {
  id: string;
  workspaceId: string;
  recordTypeId: string;
  versionNumber: number;
  status: 'draft' | 'published' | 'retired';
  fieldDefinitionsSnapshot: OperationalFieldDefinition[];
  statusDefinitionsSnapshot: OperationalStatusDefinition[];
  transitionDefinitionsSnapshot: OperationalTransitionDefinition[];
  escalationRulesSnapshot: OperationalEscalationRule[];
  workflowPolicySnapshot: {
    workflowDefinitionId: string | null;
    requireApprovalOnSubmit: boolean;
    requireApprovalOnClose: boolean;
  };
  publishedAt: string | null;
  createdAt: string;
}

export type OperationalRecordPriority = 'low' | 'medium' | 'high' | 'critical';

export interface OperationalRecord {
  id: string;
  workspaceId: string;
  registryId: string;
  recordTypeId: string;
  schemaVersionId: string;
  recordNumber: string;
  title: string;
  description: string;
  priority: OperationalRecordPriority;
  status: string;
  lifecycleStage: OperationalLifecycleStage;
  classification: 'standard' | 'internal' | 'confidential';
  ownerUserId: string;
  ownerName: string;
  assigneeUserId: string | null;
  assigneeName: string | null;
  reviewerUserId: string | null;
  reviewerName: string | null;
  departmentId: string | null;
  projectId: string | null;
  openedAt: string;
  dueAt: string | null;
  completedAt: string | null;
  closedAt: string | null;
  fieldValues: Record<string, unknown>;
  sourceFormSubmissionId: string | null;
  linkedChatConversationId: string | null;
  workflowInstanceId: string | null;
  workflowApprovedForStatus: string | null;
  escalationState: 'none' | 'escalated';
  lastEscalatedAt: string | null;
  reopenCount: number;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface OperationalRecordAssignment {
  id: string;
  workspaceId: string;
  recordId: string;
  assignedUserId: string;
  assignedUserName: string;
  assignmentRole: 'owner' | 'assignee' | 'reviewer' | 'observer';
  assignedByUserId: string;
  assignedByName: string;
  assignedAt: string;
  endedAt: string | null;
  reason: string | null;
}

export type OperationalActionType = 'follow_up' | 'inspection' | 'remediation' | 'approval_prep' | 'escalation';
export type OperationalActionStatus = 'open' | 'in_progress' | 'completed' | 'cancelled';

export interface OperationalAction {
  id: string;
  workspaceId: string;
  recordId: string;
  actionType: OperationalActionType;
  title: string;
  description: string;
  responsibleUserId: string | null;
  responsibleUserName: string | null;
  dueAt: string | null;
  status: OperationalActionStatus;
  linkedTaskId: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface OperationalRecordComment {
  id: string;
  workspaceId: string;
  recordId: string;
  authorUserId: string;
  authorName: string;
  content: string;
  visibility: 'record_team' | 'internal_restricted';
  parentCommentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type OperationalLinkRelationshipType =
  | 'related_to'
  | 'parent_of'
  | 'child_of'
  | 'depends_on'
  | 'caused_by'
  | 'duplicates'
  | 'follow_up_to'
  | 'supports';

export interface OperationalRecordLink {
  id: string;
  workspaceId: string;
  sourceRecordId: string;
  targetEntityType:
    | 'operational_record'
    | 'project'
    | 'task'
    | 'crm_case'
    | 'meeting'
    | 'event'
    | 'competition'
    | 'challenge'
    | 'procurement'
    | 'finance';
  targetEntityId: string;
  targetLabel: string;
  relationshipType: OperationalLinkRelationshipType;
  createdAt: string;
}

export interface OperationalRecordEvidence {
  id: string;
  workspaceId: string;
  recordId: string;
  sourceModule: ChatSourceModule | 'operational_records';
  sourceEntityType: string;
  sourceEntityId: string;
  sourceLabel: string;
  evidenceType: 'dam_asset' | 'form_submission' | 'meeting_minutes' | 'task' | 'project_doc' | 'field_observation';
  status: 'attached' | 'verified' | 'rejected';
  addedByUserId: string;
  addedByName: string;
  createdAt: string;
}

export interface OperationalFormIntakeMapping {
  id: string;
  workspaceId: string;
  name: string;
  formId: string;
  formVersionId: string;
  registryId: string;
  recordTypeId: string;
  titleFieldId: string;
  descriptionFieldId: string | null;
  fieldMappings: Array<{ formFieldId: string; operationalFieldKey: string }>;
  duplicatePolicy: 'idempotent_by_submission';
  initialStatus: string;
  enabled: boolean;
  createdAt: string;
}

export interface OperationalRecordTemplate {
  id: string;
  workspaceId: string;
  name: string;
  category: string;
  description: string;
  defaultTypeCode: string;
  defaultPrefix: string;
  defaultFields: OperationalFieldDefinition[];
  defaultActions: string[];
  isSystem: boolean;
  createdAt: string;
}

export interface OperationalRecordAuditEvent {
  id: string;
  workspaceId: string;
  recordId: string;
  actorUserId: string;
  actorName: string;
  eventType:
    | 'created'
    | 'submitted'
    | 'assigned'
    | 'reassigned'
    | 'reviewed'
    | 'status_changed'
    | 'evidence_added'
    | 'action_completed'
    | 'escalated'
    | 'resolved'
    | 'closed'
    | 'reopened'
    | 'archived'
    | 'form_intake';
  previousStatus: string | null;
  newStatus: string | null;
  changeSummary: string;
  occurredAt: string;
}

/* ==================== SHARED SETTINGS, MIGRATION & SLICE ==================== */

export interface ChatOpsSettings {
  workspaceId: string;
  demoReferenceDate: string; // YYYY-MM-DD deterministic clock for overdue/escalation
  allowMessageEditPolicy: 'owner_only' | 'owner_and_moderator';
  enableLocalNotifications: boolean;
  defaultRetentionPolicyId: string | null;
}

export interface ChatOpsMigrationRecord {
  fromVersion: number;
  toVersion: number;
  migratedAt: string;
  preservedRecordsCount: number;
  notes: string[];
}

export interface ChatOpsRepositorySlice {
  // Chat
  chatConversations: ChatConversation[];
  chatMembers: ChatConversationMember[];
  chatChannelCategories: ChatChannelCategory[];
  chatRetentionPolicies: ChatRetentionPolicy[];
  chatChannelConfigs: ChatChannelConfiguration[];
  chatMessages: ChatMessage[];
  chatMessageRevisions: ChatMessageRevision[];
  chatMessageReactions: ChatMessageReaction[];
  chatMentions: ChatMention[];
  chatPinnedMessages: ChatPinnedMessage[];
  chatSavedMessages: ChatSavedMessage[];
  chatMessageAssetLinks: ChatMessageAssetLink[];
  chatMessageEntityLinks: ChatMessageEntityLink[];
  chatModerationReports: ChatModerationReport[];
  chatAuditEvents: ChatAuditEvent[];

  // Operational Records
  opsNumberingRules: OperationalNumberingRule[];
  opsRegistries: OperationalRegistry[];
  opsRecordTypes: OperationalRecordType[];
  opsSchemaVersions: OperationalRecordSchemaVersion[];
  opsRecords: OperationalRecord[];
  opsAssignments: OperationalRecordAssignment[];
  opsActions: OperationalAction[];
  opsComments: OperationalRecordComment[];
  opsLinks: OperationalRecordLink[];
  opsEvidences: OperationalRecordEvidence[];
  opsFormIntakeMappings: OperationalFormIntakeMapping[];
  opsTemplates: OperationalRecordTemplate[];
  opsAuditEvents: OperationalRecordAuditEvent[];

  // Shared Settings & Migration
  coSettingsByWorkspace: Record<string, ChatOpsSettings>;
  coMigrationHistory: ChatOpsMigrationRecord[];
}

/* ==================== PERSIAN UI LABELS ==================== */

export const CHAT_CONVERSATION_TYPE_LABELS: Record<ChatConversationType, string> = {
  direct: 'گفتگوی مستقیم (۱ به ۱)',
  group: 'گفتگوی گروهی',
  channel: 'کانال تیمی / موضوعی',
  source_linked: 'گفتگوی متصل به رکورد',
};

export const CHAT_ACCESS_TYPE_LABELS: Record<ChatChannelAccessType, string> = {
  workspace_public: 'عمومی در فضای کاری',
  restricted: 'محدود (نیازمند مجوز)',
  private_membership: 'خصوصی (عضویت دعوتی)',
};

export const CHAT_POSTING_POLICY_LABELS: Record<ChatPostingPolicy, string> = {
  all_members: 'همه اعضای فعال',
  admins_only: 'فقط مدیران کانال (اطلاع‌رسانی)',
  read_only: 'فقط خواندنی (قفل ارسال)',
};

export const CHAT_MEMBER_ROLE_LABELS: Record<ChatMemberRole, string> = {
  owner: 'مالک',
  administrator: 'مدیر',
  member: 'عضو',
};

export const OPS_PRIORITY_LABELS: Record<OperationalRecordPriority, string> = {
  low: 'عادی',
  medium: 'متوسط',
  high: 'بالا',
  critical: 'بحرانی (فوری)',
};

export const OPS_FIELD_TYPE_LABELS: Record<OperationalFieldType, string> = {
  text: 'متن کوتاه',
  long_text: 'متن بلند',
  integer: 'عدد صحیح',
  decimal: 'عدد اعشاری',
  date: 'تاریخ',
  datetime: 'تاریخ و ساعت',
  boolean: 'بله / خیر',
  single_select: 'انتخاب تکی',
  multi_select: 'انتخاب چندگانه',
  structured_status: 'وضعیت ساخت‌یافته',
  user_ref: 'ارجاع کاربر',
  employee_ref: 'ارجاع کارمند (HRM)',
  department_ref: 'ارجاع واحد سازمانی',
  project_ref: 'ارجاع پروژه',
  task_ref: 'ارجاع وظیفه',
  asset_ref: 'ارجاع دارایی DAM',
  form_submission_ref: 'ارجاع پاسخ فرم',
  record_ref: 'ارجاع سابقه عملیاتی',
  repeating_group: 'گروه تکرارشونده',
};

export const OPS_ACTION_TYPE_LABELS: Record<OperationalActionType, string> = {
  follow_up: 'اقدام پیگیری',
  inspection: 'بازرسی میدانی / بررسی',
  remediation: 'اقدام اصلاحی',
  approval_prep: 'آماده‌سازی تأییدیه',
  escalation: 'اقدام تصاعدی (Escalation)',
};

export const OPS_ACTION_STATUS_LABELS: Record<OperationalActionStatus, string> = {
  open: 'باز',
  in_progress: 'در حال اجرا',
  completed: 'تکمیل‌شده',
  cancelled: 'لغوشده',
};

export const OPS_LINK_REL_LABELS: Record<OperationalLinkRelationshipType, string> = {
  related_to: 'مرتبط با',
  parent_of: 'والدِ',
  child_of: 'زیرمجموعهٔ',
  depends_on: 'وابسته به',
  caused_by: 'ناشی از',
  duplicates: 'تکراریِ',
  follow_up_to: 'پیگیریِ',
  supports: 'پشتیبانِ',
};

export const OPS_EVIDENCE_TYPE_LABELS: Record<OperationalRecordEvidence['evidenceType'], string> = {
  dam_asset: 'دارایی دیجیتال (DAM)',
  form_submission: 'پاسخ فرم (Forms)',
  meeting_minutes: 'صورتجلسه رسمی (Meetings)',
  task: 'وظیفه (Tasks)',
  project_doc: 'سند پروژه (Projects)',
  field_observation: 'مشاهده میدانی / مستند عملیاتی',
};

export const OPS_DEFAULT_STATUS_DEFINITIONS: OperationalStatusDefinition[] = [
  { key: 'draft', label: 'پیش‌نویس', stage: 'draft', isTerminal: false, tone: 'neutral' },
  { key: 'submitted', label: 'ثبت و ارسال‌شده', stage: 'intake', isTerminal: false, tone: 'info' },
  { key: 'under_review', label: 'در حال بررسی', stage: 'review', isTerminal: false, tone: 'warning' },
  { key: 'changes_requested', label: 'نیازمند تکمیل/اصلاح', stage: 'waiting', isTerminal: false, tone: 'warning' },
  { key: 'active', label: 'در دست اقدام (فعال)', stage: 'active', isTerminal: false, tone: 'info' },
  { key: 'waiting', label: 'در انتظار پاسخ / تأمین', stage: 'waiting', isTerminal: false, tone: 'neutral' },
  { key: 'resolved', label: 'حل‌شده (آماده بستن)', stage: 'resolved', isTerminal: false, tone: 'success' },
  { key: 'closed', label: 'بسته‌شده (مختومه)', stage: 'closed', isTerminal: true, tone: 'success' },
  { key: 'cancelled', label: 'لغوشده', stage: 'cancelled', isTerminal: true, tone: 'danger' },
  { key: 'archived', label: 'بایگانی‌شده', stage: 'archived', isTerminal: true, tone: 'neutral' },
];

export const OPS_DEFAULT_TRANSITIONS: OperationalTransitionDefinition[] = [
  {
    id: 'tr-draft-submit',
    fromStatus: 'draft',
    toStatus: 'submitted',
    label: 'ثبت نهایی و ارسال پرونده',
    requiredRole: 'any_authorized',
    requiredFieldKeys: [],
    requireComment: false,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-sub-review',
    fromStatus: 'submitted',
    toStatus: 'under_review',
    label: 'شروع بررسی کارشناسی',
    requiredRole: 'reviewer_or_manager',
    requiredFieldKeys: [],
    requireComment: false,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-sub-active',
    fromStatus: 'submitted',
    toStatus: 'active',
    label: 'ارجاع مستقیم به اجرا',
    requiredRole: 'assignee_or_owner',
    requiredFieldKeys: [],
    requireComment: false,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-rev-changes',
    fromStatus: 'under_review',
    toStatus: 'changes_requested',
    label: 'درخواست تکمیل اطلاعات',
    requiredRole: 'reviewer_or_manager',
    requiredFieldKeys: [],
    requireComment: true,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-rev-active',
    fromStatus: 'under_review',
    toStatus: 'active',
    label: 'تأیید و آغاز عملیات',
    requiredRole: 'reviewer_or_manager',
    requiredFieldKeys: [],
    requireComment: false,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-chg-sub',
    fromStatus: 'changes_requested',
    toStatus: 'submitted',
    label: 'ارسال مجدد پس از تکمیل',
    requiredRole: 'any_authorized',
    requiredFieldKeys: [],
    requireComment: false,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-act-wait',
    fromStatus: 'active',
    toStatus: 'waiting',
    label: 'انتقال به حالت انتظار',
    requiredRole: 'assignee_or_owner',
    requiredFieldKeys: [],
    requireComment: true,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-wait-act',
    fromStatus: 'waiting',
    toStatus: 'active',
    label: 'ادامه اجرا',
    requiredRole: 'assignee_or_owner',
    requiredFieldKeys: [],
    requireComment: false,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-act-res',
    fromStatus: 'active',
    toStatus: 'resolved',
    label: 'ثبت حل پرونده (Resolved)',
    requiredRole: 'assignee_or_owner',
    requiredFieldKeys: [],
    requireComment: true,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-res-close',
    fromStatus: 'resolved',
    toStatus: 'closed',
    label: 'تأیید و بستن نهایی پرونده',
    requiredRole: 'reviewer_or_manager',
    requiredFieldKeys: [],
    requireComment: false,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-close-reopen',
    fromStatus: 'closed',
    toStatus: 'active',
    label: 'بازگشایی مجاز پرونده (Reopen)',
    requiredRole: 'manager_only',
    requiredFieldKeys: [],
    requireComment: true,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-any-cancel',
    fromStatus: 'active',
    toStatus: 'cancelled',
    label: 'لغو پرونده',
    requiredRole: 'manager_only',
    requiredFieldKeys: [],
    requireComment: true,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
  {
    id: 'tr-close-archive',
    fromStatus: 'closed',
    toStatus: 'archived',
    label: 'بایگانی دائمی پرونده',
    requiredRole: 'manager_only',
    requiredFieldKeys: [],
    requireComment: false,
    requireEvidence: false,
    requireWorkflowApproval: false,
  },
];
