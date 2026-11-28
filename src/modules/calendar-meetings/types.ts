/* ==================== TADBIR Comprehensive — Calendar & Meetings 2.0 Domain Types ==================== */
/* Strictly separated Calendar (scheduling, availability, recurrence, resources) & Meetings (lifecycle, agenda, attendance, quorum, minutes, decisions, voting, actions) sharing CalendarEntry as single scheduling source of truth */

export type CalendarCategoryType =
  | 'personal'
  | 'workspace_shared'
  | 'team'
  | 'project'
  | 'resource'
  | 'module_linked';

export type CalendarStatus = 'active' | 'archived';

export type CalendarVisibilityPolicy =
  | 'private_owner'
  | 'selected_members'
  | 'workspace_read'
  | 'workspace_edit';

export interface CalendarDefinition {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  colorHex: string;
  calendarType: CalendarCategoryType;
  ownerUserId: string | null;
  ownerName: string;
  relatedEntityType: 'project' | 'team' | 'resource' | 'hrm' | 'crm' | 'event' | null;
  relatedEntityId: string | null;
  timezone: string;
  status: CalendarStatus;
  visibilityPolicy: CalendarVisibilityPolicy;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export type CalendarMemberRole = 'owner' | 'editor' | 'viewer';

export interface CalendarMembership {
  id: string;
  workspaceId: string;
  calendarId: string;
  userId: string;
  userName: string;
  role: CalendarMemberRole;
  addedAt: string;
}

export type CalendarEntryType =
  | 'appointment'
  | 'personal_event'
  | 'meeting'
  | 'deadline'
  | 'time_block'
  | 'focus_time'
  | 'resource_booking'
  | 'project_event'
  | 'event_session_ref'
  | 'task_deadline_ref'
  | 'hr_schedule_ref'
  | 'crm_activity_ref'
  | 'goal_milestone_ref'
  | 'habit_session_ref'
  | 'content_publication_ref'
  | 'operational_record_due_ref';

export type CalendarEntryStatus = 'tentative' | 'confirmed' | 'cancelled' | 'completed';

export type CalendarEntryVisibility = 'private' | 'team' | 'workspace' | 'restricted';

export type CalendarSourceModule =
  | 'calendar'
  | 'meetings'
  | 'projects'
  | 'tasks'
  | 'hrm'
  | 'events'
  | 'crm'
  | 'goals'
  | 'habits'
  | 'content'
  | 'operational_records';

export interface CalendarEntry {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  entryType: CalendarEntryType;
  /** Canonical ISO-8601 instant (e.g., 2026-11-28T06:30:00.000Z) or YYYY-MM-DD for all-day date-only entries */
  startAt: string;
  endAt: string;
  timezone: string;
  allDay: boolean;
  /** True when representing a date-only deadline (never shifted across timezones or counted as meeting hours) */
  isDateOnlyDeadline?: boolean;
  status: CalendarEntryStatus;
  visibility: CalendarEntryVisibility;
  ownerUserId: string;
  ownerName: string;
  recurrenceRuleId: string | null;
  sourceModule: CalendarSourceModule;
  sourceEntityType: string | null;
  sourceEntityId: string | null;
  locationReference: string | null;
  externalImportUid?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEntryCalendarLink {
  id: string;
  workspaceId: string;
  calendarEntryId: string;
  calendarId: string;
  createdAt: string;
}

export type RecurrenceFrequency =
  | 'daily'
  | 'weekly'
  | 'monthly_by_date'
  | 'monthly_by_weekday'
  | 'yearly';

export interface CalendarRecurrenceRule {
  id: string;
  workspaceId: string;
  calendarEntryId: string;
  frequency: RecurrenceFrequency;
  interval: number;
  /** 0 = Sunday .. 6 = Saturday */
  weekdays: number[];
  /** 1..31 for monthly_by_date */
  monthDays: number[];
  /** 1..4 or -1 (last) for monthly_by_weekday */
  weekOfMonth?: number;
  occurrenceCount: number | null;
  untilDate: string | null;
  timezone: string;
  status: 'active' | 'ended' | 'cancelled';
  createdAt: string;
}

export type OccurrenceExceptionType = 'modified' | 'cancelled' | 'future_split';

export interface CalendarOccurrenceException {
  id: string;
  workspaceId: string;
  recurrenceRuleId: string;
  /** Stable logical key: `${calendarEntryId}::${YYYY-MM-DD}` */
  occurrenceKey: string;
  exceptionType: OccurrenceExceptionType;
  overriddenTitle?: string | null;
  overriddenStartAt?: string | null;
  overriddenEndAt?: string | null;
  overriddenStatus?: CalendarEntryStatus | null;
  overriddenLocation?: string | null;
  reason: string;
  createdAt: string;
}

export type InviteeType = 'user' | 'external_fictional';
export type InvitationResponseStatus = 'pending' | 'accepted' | 'declined' | 'tentative';

export interface CalendarInvitation {
  id: string;
  workspaceId: string;
  calendarEntryId: string;
  inviteeType: InviteeType;
  inviteeId: string;
  inviteeName: string;
  inviteeEmail?: string;
  invitationStatus: 'sent_local' | 'withdrawn';
  responseStatus: InvitationResponseStatus;
  respondedAt: string | null;
  createdAt: string;
}

export interface CalendarReminder {
  id: string;
  workspaceId: string;
  calendarEntryId: string;
  occurrenceKey: string | null;
  reminderRule: 'event_relative' | 'specific_time';
  minutesBefore: number;
  dueAt: string;
  status: 'pending' | 'triggered' | 'dismissed' | 'cancelled';
  resolvedAt: string | null;
  createdAt: string;
}

export interface AvailabilityRule {
  id: string;
  workspaceId: string;
  scopeType: 'user' | 'team' | 'workspace' | 'resource';
  scopeId: string;
  scopeLabel: string;
  /** 0 = Sun .. 6 = Sat */
  weekdays: number[];
  /** HH:mm local time */
  startTime: string;
  endTime: string;
  timezone: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
}

export interface AvailabilityException {
  id: string;
  workspaceId: string;
  scopeType: 'user' | 'team' | 'workspace' | 'resource';
  scopeId: string;
  date: string; // YYYY-MM-DD
  kind: 'unavailable' | 'holiday' | 'custom_hours';
  startTime: string | null;
  endTime: string | null;
  reason: string;
}

export type BookableResourceType =
  | 'meeting_room'
  | 'training_room'
  | 'conference_hall'
  | 'equipment'
  | 'video_room'
  | 'other';

export type BookableResourceStatus =
  | 'available'
  | 'temporarily_unavailable'
  | 'inactive'
  | 'archived';

export interface BookableResource {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  resourceType: BookableResourceType;
  capacity: number;
  /** If true, up to `maxConcurrentBookings` overlapping reservations are permitted; otherwise strictly exclusive (1) */
  allowSharedCapacity: boolean;
  maxConcurrentBookings: number;
  requiresApproval: boolean;
  location: string;
  availabilityPolicyId: string | null;
  ownerUserId: string | null;
  ownerName: string;
  status: BookableResourceStatus;
  amenities: string[];
  createdAt: string;
}

export type ResourceReservationStatus =
  | 'requested'
  | 'confirmed'
  | 'rejected'
  | 'cancelled'
  | 'completed';

export interface ResourceReservation {
  id: string;
  workspaceId: string;
  resourceId: string;
  calendarEntryId: string | null;
  meetingId: string | null;
  occurrenceKey: string | null;
  purpose: string;
  startAt: string;
  endAt: string;
  status: ResourceReservationStatus;
  requestedByUserId: string;
  requestedByName: string;
  approvedByUserId: string | null;
  approvedByName: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarAuditEvent {
  id: string;
  workspaceId: string;
  entityType: 'calendar' | 'entry' | 'recurrence' | 'resource' | 'reservation' | 'import_export' | 'settings';
  entityId: string;
  action: string;
  actorName: string;
  summary: string;
  createdAt: string;
}

export type DstTransitionPolicy = 'shift_forward' | 'use_earlier_offset';

export interface CalendarSettingsConfig {
  workspaceId: string;
  defaultTimezone: string;
  dstPolicy: DstTransitionPolicy;
  treatTentativeAsConflict: boolean;
  defaultWorkingDays: number[]; // e.g., [6, 0, 1, 2, 3] Sat-Wed
  defaultWorkStart: string; // '09:00'
  defaultWorkEnd: string; // '17:30'
  maxRecurrenceExpansionDays: number;
  demoClockIso: string; // ISO instant for deterministic reminder processing
}

/* ==================== MEETINGS SPECIALIST DOMAIN ==================== */

export type MeetingCategoryKey =
  | 'project_meeting'
  | 'team_meeting'
  | 'management_meeting'
  | 'board_meeting'
  | 'client_meeting'
  | 'recruitment_interview'
  | 'performance_review'
  | 'planning_meeting'
  | 'retrospective'
  | 'committee_meeting'
  | 'other';

export interface MeetingQuorumPolicy {
  id: string;
  workspaceId: string;
  name: string;
  minAttendeeCount: number | null;
  minEligiblePercent: number | null;
  requiredRoles: MeetingParticipantRole[];
  description: string;
}

export interface MeetingType {
  id: string;
  workspaceId: string;
  key: MeetingCategoryKey;
  name: string;
  defaultDurationMinutes: number;
  requiresQuorum: boolean;
  defaultQuorumPolicyId: string | null;
  requiresMinutesApproval: boolean;
  votingEnabled: boolean;
  defaultConfidentiality: MeetingConfidentiality;
  isActive: boolean;
}

export interface MeetingTemplateAgendaSeed {
  title: string;
  description: string;
  plannedDurationMinutes: number;
}

export interface MeetingTemplatePrepSeed {
  title: string;
  responsibleRoleHint: string;
}

export interface MeetingTemplate {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  meetingTypeId: string;
  suggestedDurationMinutes: number;
  quorumPolicyId: string | null;
  agendaItems: MeetingTemplateAgendaSeed[];
  preparationItems: MeetingTemplatePrepSeed[];
  minutesStructureHint: string;
  defaultFollowUpNote: string;
  createdAt: string;
}

export interface MeetingSeries {
  id: string;
  workspaceId: string;
  code: string;
  title: string;
  purpose: string;
  meetingTypeId: string;
  templateId: string | null;
  calendarEntryId: string;
  recurrenceRuleId: string;
  organizerUserId: string;
  organizerName: string;
  defaultLocation: string;
  defaultParticipantUserIds: string[];
  defaultParticipantNames: string[];
  status: 'active' | 'paused' | 'ended';
  createdAt: string;
}

export type MeetingLifecycleStatus =
  | 'draft'
  | 'scheduled'
  | 'in_progress'
  | 'adjourned'
  | 'completed'
  | 'cancelled'
  | 'archived';

export type MeetingConfidentiality = 'standard' | 'restricted_hr' | 'confidential_board';

export interface Meeting {
  id: string;
  workspaceId: string;
  meetingNumber: string;
  title: string;
  purpose: string;
  description: string;
  meetingTypeId: string;
  organizerUserId: string;
  organizerName: string;
  chairpersonName: string | null;
  secretaryName: string | null;
  /** Single authoritative scheduling reference in Calendar */
  calendarEntryId: string;
  recurrenceSeriesId: string | null;
  occurrenceKey: string | null;
  sourceModule: CalendarSourceModule | null;
  sourceEntityType: string | null;
  sourceEntityId: string | null;
  sourceEntityLabel: string | null;
  linkedCrmActivityId?: string | null;
  previousMeetingId: string | null;
  confidentiality: MeetingConfidentiality;
  status: MeetingLifecycleStatus;
  /** Synchronized display snapshot from authoritative CalendarEntry */
  scheduledStartAt: string;
  scheduledEndAt: string;
  /** Distinct actual execution timestamps */
  actualStartAt: string | null;
  actualEndAt: string | null;
  timezone: string;
  location: string;
  quorumPolicyId: string | null;
  /** Optional legacy migration source ID (e.g. pmMeetings) */
  legacySourceId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MeetingParticipantRole =
  | 'organizer'
  | 'chairperson'
  | 'secretary'
  | 'required'
  | 'optional'
  | 'presenter'
  | 'observer'
  | 'guest';

export type MeetingAttendanceStatus =
  | 'present'
  | 'absent'
  | 'excused'
  | 'late'
  | 'left_early'
  | 'not_recorded';

export interface MeetingParticipant {
  id: string;
  workspaceId: string;
  meetingId: string;
  participantType: InviteeType;
  userId: string | null;
  externalParticipantId: string | null;
  displayName: string;
  role: MeetingParticipantRole;
  isEligibleVoter: boolean;
  invitationStatus: 'not_sent' | 'sent_local' | 'withdrawn';
  responseStatus: InvitationResponseStatus;
  respondedAt: string | null;
  createdAt: string;
}

export interface MeetingAttendance {
  id: string;
  workspaceId: string;
  meetingId: string;
  meetingParticipantId: string;
  attendanceStatus: MeetingAttendanceStatus;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  recordedByUserId: string;
  recordedByName: string;
  notes: string;
}

export type AgendaItemStatus =
  | 'planned'
  | 'in_discussion'
  | 'discussed'
  | 'deferred'
  | 'cancelled';

export interface MeetingAgendaItem {
  id: string;
  workspaceId: string;
  meetingId: string;
  title: string;
  description: string;
  position: number;
  ownerUserId: string | null;
  ownerName: string;
  plannedDurationMinutes: number;
  actualDurationMinutes: number | null;
  status: AgendaItemStatus;
  relatedEntityType: string | null;
  relatedEntityId: string | null;
  carriedOverFromMeetingId?: string | null;
}

export interface MeetingPreparationItem {
  id: string;
  workspaceId: string;
  meetingId: string;
  title: string;
  responsibleName: string;
  dueAt: string;
  completed: boolean;
  linkedTaskId: string | null;
  supportingDocRef: string | null;
}

export interface MeetingDiscussionRecord {
  id: string;
  workspaceId: string;
  meetingId: string;
  agendaItemId: string | null;
  authorUserId: string;
  authorName: string;
  summary: string;
  occurredAt: string;
  classification: 'discussion' | 'risk_note' | 'question' | 'follow_up_point';
}

export type MeetingMinutesStatus =
  | 'draft'
  | 'submitted'
  | 'changes_requested'
  | 'approved'
  | 'published'
  | 'superseded';

export interface MeetingMinutes {
  id: string;
  workspaceId: string;
  meetingId: string;
  versionNumber: number;
  status: MeetingMinutesStatus;
  preparedByUserId: string;
  preparedByName: string;
  summary: string;
  discussionSummary: string;
  reviewNotes: string;
  workflowInstanceId: string | null;
  createdAt: string;
  submittedAt: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
}

export type MeetingDecisionStatus =
  | 'proposed'
  | 'adopted'
  | 'rejected'
  | 'withdrawn'
  | 'superseded';

export type DecisionImplementationStatus =
  | 'not_started'
  | 'in_progress'
  | 'implemented'
  | 'blocked'
  | 'cancelled';

export interface MeetingDecision {
  id: string;
  workspaceId: string;
  meetingId: string;
  agendaItemId: string | null;
  decisionNumber: string;
  title: string;
  description: string;
  decisionType: 'operational' | 'budget' | 'policy' | 'project_change' | 'hr_committee' | 'board_resolution';
  status: MeetingDecisionStatus;
  implementationStatus: DecisionImplementationStatus;
  responsibleUserId: string | null;
  responsibleName: string;
  dueAt: string | null;
  approvedAt: string | null;
  quorumSnapshotText: string | null;
  supportingRef: string | null;
  createdAt: string;
}

export type MeetingVoteModel =
  | 'yes_no_abstain'
  | 'single_choice'
  | 'majority_threshold'
  | 'fixed_min_approval'
  | 'unanimity';

export interface MeetingVoteOption {
  id: string;
  label: string;
  kind: 'yes' | 'no' | 'abstain' | 'choice';
}

export interface MeetingVoteBallot {
  id: string;
  voteId: string;
  meetingParticipantId: string;
  voterName: string;
  optionId: string;
  castAt: string;
  note?: string;
}

export interface MeetingVote {
  id: string;
  workspaceId: string;
  meetingId: string;
  decisionId: string | null;
  title: string;
  description: string;
  model: MeetingVoteModel;
  thresholdPercent: number;
  minApprovals: number | null;
  requireQuorum: boolean;
  status: 'open' | 'closed';
  options: MeetingVoteOption[];
  ballots: MeetingVoteBallot[];
  createdAt: string;
  closedAt: string | null;
}

export type MeetingActionItemStatus = 'open' | 'in_progress' | 'completed' | 'cancelled';

export interface MeetingActionItem {
  id: string;
  workspaceId: string;
  meetingId: string;
  decisionId: string | null;
  title: string;
  description: string;
  ownerUserId: string | null;
  ownerName: string;
  dueAt: string | null;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: MeetingActionItemStatus;
  cancelReason: string | null;
  /** Authoritative Tasks module link (idempotent) */
  taskId: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface MeetingSettingsConfig {
  workspaceId: string;
  meetingNumberPrefix: string;
  nextMeetingSequence: number;
  decisionNumberPrefix: string;
  nextDecisionSequence: number;
  requireWorkflowForFormalMinutes: boolean;
  countDeclinedAsAbsent: boolean;
  defaultTimezone: string;
}

export interface MeetingAuditEvent {
  id: string;
  workspaceId: string;
  meetingId: string | null;
  entityType: 'meeting' | 'participant' | 'attendance' | 'agenda' | 'minutes' | 'decision' | 'vote' | 'action_item' | 'series' | 'settings';
  entityId: string;
  action: string;
  actorName: string;
  summary: string;
  createdAt: string;
}

export interface CalendarMeetingsMigrationMeta {
  schemaVersion: number;
  migratedAt: string;
  adoptedLegacyProjectMeetingsCount: number;
  preservedCalendarsCount: number;
  preservedMeetingsCount: number;
  warnings: string[];
  migrationRuns: number;
}

export interface CalendarMeetingsRepositorySlice {
  calDefinitions: CalendarDefinition[];
  calMemberships: CalendarMembership[];
  calEntries: CalendarEntry[];
  calEntryLinks: CalendarEntryCalendarLink[];
  calRecurrenceRules: CalendarRecurrenceRule[];
  calOccurrenceExceptions: CalendarOccurrenceException[];
  calInvitations: CalendarInvitation[];
  calReminders: CalendarReminder[];
  calAvailabilityRules: AvailabilityRule[];
  calAvailabilityExceptions: AvailabilityException[];
  calBookableResources: BookableResource[];
  calResourceReservations: ResourceReservation[];
  calSettingsByWorkspace: Record<string, CalendarSettingsConfig>;
  calAuditEvents: CalendarAuditEvent[];

  mtgQuorumPolicies: MeetingQuorumPolicy[];
  mtgTypes: MeetingType[];
  mtgTemplates: MeetingTemplate[];
  mtgSeries: MeetingSeries[];
  mtgMeetings: Meeting[];
  mtgParticipants: MeetingParticipant[];
  mtgAttendance: MeetingAttendance[];
  mtgAgendaItems: MeetingAgendaItem[];
  mtgPreparationItems: MeetingPreparationItem[];
  mtgDiscussions: MeetingDiscussionRecord[];
  mtgMinutes: MeetingMinutes[];
  mtgDecisions: MeetingDecision[];
  mtgVotes: MeetingVote[];
  mtgActionItems: MeetingActionItem[];
  mtgSettingsByWorkspace: Record<string, MeetingSettingsConfig>;
  mtgAuditEvents: MeetingAuditEvent[];

  calMtgMigrationMeta: CalendarMeetingsMigrationMeta | null;
}

/* ==================== PERSIAN UI LABELS ==================== */

export const CALENDAR_TYPE_LABELS: Record<CalendarCategoryType, string> = {
  personal: 'تقویم شخصی',
  workspace_shared: 'تقویم اشتراکی فضای کاری',
  team: 'تقویم تیمی',
  project: 'تقویم پروژه',
  resource: 'تقویم منابع و اتاق‌ها',
  module_linked: 'تقویم متصل به ماژول‌ها',
};

export const CALENDAR_VISIBILITY_LABELS: Record<CalendarVisibilityPolicy, string> = {
  private_owner: 'خصوصی (فقط مالک)',
  selected_members: 'اعضای منتخب',
  workspace_read: 'مشاهده برای اعضای فضای کاری',
  workspace_edit: 'ویرایش مشترک فضای کاری',
};

export const CALENDAR_ENTRY_TYPE_LABELS: Record<CalendarEntryType, string> = {
  appointment: 'قرار ملاقات',
  personal_event: 'رویداد شخصی',
  meeting: 'جلسه',
  deadline: 'سررسید / ضرب‌الاجل',
  time_block: 'بلوک زمانی کاری',
  focus_time: 'زمان تمرکز (Focus)',
  resource_booking: 'رزرو منبع / اتاق',
  project_event: 'رویداد پروژه',
  event_session_ref: 'نشست رویداد (Events)',
  task_deadline_ref: 'سررسید وظیفه (Tasks)',
  hr_schedule_ref: 'برنامه/مرخصی HRM',
  crm_activity_ref: 'پیگیری مشتری (CRM)',
  goal_milestone_ref: 'سررسید هدف / مایلستون (Goals)',
  habit_session_ref: 'یادآور جلسه عادت (Habits)',
  content_publication_ref: 'برنامه انتشار محتوا (Content)',
  operational_record_due_ref: 'سررسید پرونده عملیاتی (Operational Records)',
};

export const CALENDAR_ENTRY_STATUS_LABELS: Record<CalendarEntryStatus, string> = {
  tentative: 'موقت (Tentative)',
  confirmed: 'قطعی (Confirmed)',
  cancelled: 'لغوشده',
  completed: 'تکمیل‌شده',
};

export const RECURRENCE_FREQUENCY_LABELS: Record<RecurrenceFrequency, string> = {
  daily: 'روزانه',
  weekly: 'هفتگی',
  monthly_by_date: 'ماهانه (بر اساس روز ماه)',
  monthly_by_weekday: 'ماهانه (بر اساس روز هفته)',
  yearly: 'سالانه',
};

export const INVITATION_RESPONSE_LABELS: Record<InvitationResponseStatus, string> = {
  pending: 'در انتظار پاسخ',
  accepted: 'پذیرفته‌شده',
  declined: 'ردشده',
  tentative: 'احتمالی (Tentative)',
};

export const RESOURCE_TYPE_LABELS: Record<BookableResourceType, string> = {
  meeting_room: 'اتاق جلسات',
  training_room: 'اتاق آموزش',
  conference_hall: 'سالن کنفرانس',
  equipment: 'تجهیزات اشتراکی',
  video_room: 'اتاق ویدئوکنفرانس',
  other: 'سایر منابع',
};

export const RESOURCE_STATUS_LABELS: Record<BookableResourceStatus, string> = {
  available: 'در دسترس',
  temporarily_unavailable: 'غیرفعال موقت',
  inactive: 'غیرفعال',
  archived: 'بایگانی‌شده',
};

export const RESERVATION_STATUS_LABELS: Record<ResourceReservationStatus, string> = {
  requested: 'درخواست‌شده',
  confirmed: 'تأیید و رزرو قطعی',
  rejected: 'ردشده',
  cancelled: 'لغوشده',
  completed: 'پایان‌یافته',
};

export const MEETING_STATUS_LABELS: Record<MeetingLifecycleStatus, string> = {
  draft: 'پیش‌نویس',
  scheduled: 'زمان‌بندی‌شده',
  in_progress: 'در حال برگزاری',
  adjourned: 'تنفس / تعویق موقت',
  completed: 'برگزار و مختومه‌شده',
  cancelled: 'لغوشده',
  archived: 'بایگانی‌شده',
};

export const MEETING_CATEGORY_LABELS: Record<MeetingCategoryKey, string> = {
  project_meeting: 'جلسه پروژه',
  team_meeting: 'جلسه تیمی',
  management_meeting: 'جلسه مدیریتی',
  board_meeting: 'جلسه هیئت مدیره',
  client_meeting: 'جلسه مشتری / کارفرما',
  recruitment_interview: 'مصاحبه استخدامی',
  performance_review: 'جلسه ارزیابی عملکرد',
  planning_meeting: 'جلسه برنامه‌ریزی',
  retrospective: 'جلسه بازنگری (Retro)',
  committee_meeting: 'جلسه کمیته تخصصی',
  other: 'سایر جلسات',
};

export const MEETING_ROLE_LABELS: Record<MeetingParticipantRole, string> = {
  organizer: 'برگزارکننده',
  chairperson: 'رئیس جلسه',
  secretary: 'دبیر جلسه',
  required: 'عضو الزامی',
  optional: 'عضو اختیاری',
  presenter: 'ارائه‌دهنده',
  observer: 'ناظر',
  guest: 'مهمان بیرونی',
};

export const ATTENDANCE_STATUS_LABELS: Record<MeetingAttendanceStatus, string> = {
  present: 'حاضر',
  absent: 'غایب',
  excused: 'غیبت موجه',
  late: 'حضور با تأخیر',
  left_early: 'خروج زودهنگام',
  not_recorded: 'ثبت‌نشده',
};

export const AGENDA_STATUS_LABELS: Record<AgendaItemStatus, string> = {
  planned: 'برنامه‌ریزی‌شده',
  in_discussion: 'در حال گفتگو',
  discussed: 'بررسی‌شده',
  deferred: 'موکول به جلسه بعد',
  cancelled: 'حذف‌شده',
};

export const MINUTES_STATUS_LABELS: Record<MeetingMinutesStatus, string> = {
  draft: 'پیش‌نویس صورتجلسه',
  submitted: 'ارسال‌شده برای بررسی',
  changes_requested: 'نیازمند اصلاح',
  approved: 'تأییدشده',
  published: 'منتشرشده (رسمی)',
  superseded: 'جایگزین‌شده با نسخه جدید',
};

export const DECISION_STATUS_LABELS: Record<MeetingDecisionStatus, string> = {
  proposed: 'پیشنهادی',
  adopted: 'تصویب‌شده',
  rejected: 'ردشده',
  withdrawn: 'پس‌گرفته‌شده',
  superseded: 'جایگزین‌شده',
};

export const DECISION_IMPL_LABELS: Record<DecisionImplementationStatus, string> = {
  not_started: 'شروع‌نشده',
  in_progress: 'در حال اجرا',
  implemented: 'اجرایی و محقق‌شده',
  blocked: 'متوقف / دارای مانع',
  cancelled: 'لغوشده',
};

export const ACTION_ITEM_STATUS_LABELS: Record<MeetingActionItemStatus, string> = {
  open: 'باز',
  in_progress: 'در حال انجام',
  completed: 'تکمیل‌شده',
  cancelled: 'لغوشده',
};

export const VOTE_MODEL_LABELS: Record<MeetingVoteModel, string> = {
  yes_no_abstain: 'موافق / مخالف / ممتنع (اکثریت ساده)',
  single_choice: 'انتخاب یک گزینه (کسب بیشترین رأی)',
  majority_threshold: 'اکثریت درصدی واجدین شرایط',
  fixed_min_approval: 'حداقل تعداد رأی موافق ثابت',
  unanimity: 'اجماع کامل (بدون رأی مخالف)',
};

export const SUPPORTED_TIMEZONES: Array<{ value: string; label: string }> = [
  { value: 'Asia/Tehran', label: 'تهران (Asia/Tehran · UTC+3:30)' },
  { value: 'UTC', label: 'ساعت هماهنگ جهانی (UTC)' },
  { value: 'Asia/Dubai', label: 'دبی (Asia/Dubai · UTC+4:00)' },
  { value: 'Europe/London', label: 'لندن (Europe/London · GMT/BST)' },
  { value: 'Europe/Berlin', label: 'برلین (Europe/Berlin · CET/CEST)' },
  { value: 'America/New_York', label: 'نیویورک (America/New_York · EST/EDT)' },
];

export const PERSIAN_WEEKDAY_LABELS: Record<number, string> = {
  6: 'شنبه',
  0: 'یکشنبه',
  1: 'دوشنبه',
  2: 'سه‌شنبه',
  3: 'چهارشنبه',
  4: 'پنجشنبه',
  5: 'جمعه',
};
