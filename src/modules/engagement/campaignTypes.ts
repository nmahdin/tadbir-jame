/* ==================== Campaigns Module Domain Types ==================== */

export type CampaignType =
  | 'marketing'
  | 'lead_generation'
  | 'event_promotion'
  | 'competition_promotion'
  | 'survey_collection'
  | 'community_engagement'
  | 'educational'
  | 'recruitment'
  | 'internal_communication'
  | 'other';

export type CampaignStatus =
  | 'draft'
  | 'planned'
  | 'active'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | 'archived';

export type CampaignPriority = 'low' | 'medium' | 'high' | 'critical';

export type CampaignTeamRole = 'owner' | 'manager' | 'contributor' | 'analyst' | 'viewer';

export type CampaignGoalMetricKey =
  | 'registrations_total'
  | 'registrations_approved'
  | 'survey_responses'
  | 'event_attendees'
  | 'competition_entries'
  | 'challenge_participants'
  | 'challenge_completions'
  | 'form_submissions'
  | 'activities_completed'
  | 'qualified_leads_manual'
  | 'custom_manual';

export type CampaignGoalStatus = 'active' | 'completed' | 'cancelled';

export interface CampaignGoalHistoryPoint {
  observedAt: string;
  value: number;
  note?: string;
}

export interface CampaignGoal {
  id: string;
  campaignId: string;
  workspaceId: string;
  name: string;
  metricKey: CampaignGoalMetricKey;
  targetValue: number;
  unit: string;
  measurementSource: 'auto_linked' | 'manual';
  measurementConfig?: {
    resourceType?: CampaignResourceType;
    resourceId?: string;
  };
  startAt: string;
  endAt: string;
  status: CampaignGoalStatus;
  history: CampaignGoalHistoryPoint[];
}

export interface CampaignMembership {
  id: string;
  campaignId: string;
  workspaceId: string;
  userId: string;
  userName: string;
  role: CampaignTeamRole;
  assignedAt: string;
  status: 'active' | 'removed';
}

/* ==================== Audiences, Segmentation & Consent ==================== */

export type AudienceType =
  | 'participants'
  | 'workspace_members'
  | 'organization_members'
  | 'event_registrants'
  | 'event_attendees'
  | 'competition_participants'
  | 'challenge_participants'
  | 'survey_invitees'
  | 'imported_demo_contacts'
  | 'manual_selection';

export type AudienceSelectionMode = 'static' | 'dynamic' | 'snapshot';

export type SegmentFieldKey =
  | 'registration_status'
  | 'event_attendance_status'
  | 'survey_completed'
  | 'competition_category'
  | 'challenge_status'
  | 'participant_tag'
  | 'created_after'
  | 'created_before';

export type SegmentOperator = 'equals' | 'not_equals' | 'includes';

export interface AudienceSegmentCondition {
  id: string;
  field: SegmentFieldKey;
  operator: SegmentOperator;
  value: string;
}

export interface Audience {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  audienceType: AudienceType;
  selectionMode: AudienceSelectionMode;
  segmentLogic?: 'AND' | 'OR';
  segmentConditions?: AudienceSegmentCondition[];
  requireMarketingConsent?: boolean;
  status: 'active' | 'archived';
  lastRefreshedAt?: string;
  createdAt: string;
}

export interface AudienceMembership {
  id: string;
  workspaceId: string;
  audienceId: string;
  participantId: string | null;
  userId: string | null;
  displayName: string;
  contactLabel: string;
  sourceType: AudienceType;
  sourceId?: string;
  tags?: string[];
  addedAt: string;
  removedAt: string | null;
}

export interface CampaignAudience {
  id: string;
  workspaceId: string;
  campaignId: string;
  audienceId: string;
  associationType: 'primary' | 'secondary' | 'exclusion' | 'snapshot';
  snapshotMemberIds?: string[];
  attachedAt: string;
}

export type ConsentPurpose = 'marketing' | 'event_updates' | 'survey_invitations' | 'community';

export type CommunicationChannel =
  | 'in_app'
  | 'email'
  | 'sms'
  | 'social_media'
  | 'website'
  | 'manual';

export interface ParticipantConsentRecord {
  id: string;
  workspaceId: string;
  participantId: string;
  purpose: ConsentPurpose;
  status: 'opted_in' | 'opted_out';
  channelPreferences: CommunicationChannel[];
  consentedAt: string;
  withdrawnAt: string | null;
}

/* ==================== Activities & Dependencies ==================== */

export type CampaignActivityType =
  | 'announcement'
  | 'open_registration'
  | 'promote_event'
  | 'launch_survey'
  | 'promote_competition'
  | 'announce_challenge'
  | 'meeting'
  | 'content_preparation'
  | 'results_review'
  | 'manual_outreach';

export type CampaignActivityStatus =
  | 'planned'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'blocked';

export interface CampaignActivity {
  id: string;
  workspaceId: string;
  campaignId: string;
  title: string;
  description: string;
  activityType: CampaignActivityType;
  status: CampaignActivityStatus;
  assignedUserId: string;
  assignedUserName: string;
  scheduledAt: string;
  startedAt: string | null;
  completedAt: string | null;
  relatedEntityType: CampaignResourceType | null;
  relatedEntityId: string | null;
  scheduleExceptionApproved?: boolean;
  completionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignActivityDependency {
  id: string;
  workspaceId: string;
  campaignId: string;
  predecessorActivityId: string;
  successorActivityId: string;
  dependencyType: 'finish_to_start' | 'start_to_start';
}

/* ==================== Cross-Module Resource Links ==================== */

export type CampaignResourceType =
  | 'form'
  | 'registrationProgram'
  | 'survey'
  | 'event'
  | 'competition'
  | 'challenge'
  | 'task'
  | 'content'
  | 'digitalAsset';

export interface CampaignResourceLink {
  id: string;
  workspaceId: string;
  campaignId: string;
  resourceType: CampaignResourceType;
  resourceId: string;
  resourceTitleSnapshot: string;
  relationshipType: 'primary_target' | 'lead_capture' | 'feedback_collection' | 'promotion' | 'supporting';
  attachedAt: string;
  attachedByUserId: string;
}

/* ==================== Planned Communications (Simulated / Manual) ==================== */

export interface CampaignCommunication {
  id: string;
  workspaceId: string;
  campaignId: string;
  title: string;
  messageDraft: string;
  purpose: string;
  audienceId: string | null;
  channel: CommunicationChannel;
  scheduledAt: string;
  approvalStatus: 'draft' | 'pending_approval' | 'approved' | 'rejected';
  relatedActivityId: string | null;
  deliveryStatus: 'planned' | 'simulated_sent' | 'manual_completed' | 'cancelled';
  isSimulated: boolean;
  completedAt: string | null;
  completedByName?: string;
  createdAt: string;
}

/* ==================== Budget & Planning Expenses (Integer Toman) ==================== */

export interface CampaignBudget {
  id: string;
  workspaceId: string;
  campaignId: string;
  plannedAmountToman: number;
  approvedAmountToman: number | null;
  status: 'draft' | 'approved' | 'revised' | 'closed';
}

export interface CampaignExpense {
  id: string;
  workspaceId: string;
  campaignId: string;
  category: string;
  description: string;
  amountToman: number;
  isAdjustmentReversal?: boolean;
  incurredAt: string;
  status: 'recorded' | 'approved' | 'rejected';
  relatedActivityId: string | null;
  createdByUserId: string;
  createdByName: string;
}

/* ==================== Metrics, Attribution, History & Snapshots ==================== */

export interface CampaignMetricObservation {
  id: string;
  workspaceId: string;
  campaignId: string;
  metricKey: CampaignGoalMetricKey;
  sourceType: CampaignResourceType | 'manual' | 'simulated';
  sourceId: string | null;
  observedValue: number;
  observedAt: string;
  collectionMethod: 'derived' | 'manual' | 'simulated';
  note?: string;
}

export type AttributionOutcomeType =
  | 'form_submission'
  | 'registration'
  | 'approved_registration'
  | 'survey_response'
  | 'event_attendance'
  | 'competition_entry'
  | 'challenge_completion';

export interface CampaignAttribution {
  id: string;
  workspaceId: string;
  campaignId: string;
  outcomeType: AttributionOutcomeType;
  outcomeId: string;
  participantId: string | null;
  attributionSource: 'direct_reference' | 'manual';
  attributionRule: string;
  createdAt: string;
}

export interface CampaignHistoryRecord {
  id: string;
  workspaceId: string;
  campaignId: string;
  actorName: string;
  action: string;
  target: string;
  timestamp: string;
  summary: string;
}

export interface CampaignDerivedMetricsSummary {
  totalActivities: number;
  completedActivities: number;
  overdueActivities: number;
  activityCompletionPercent: number;
  audienceSize: number;
  formSubmissionCount: number;
  registrationCount: number;
  pendingRegistrationCount: number;
  approvedRegistrationCount: number;
  rejectedRegistrationCount: number;
  waitlistedRegistrationCount: number;
  surveyResponseCount: number;
  surveyAverageSatisfaction: number | null;
  eventAttendanceCount: number;
  competitionEntryCount: number;
  evaluatedEntryCount: number;
  publishedCompetitionCount: number;
  challengeParticipantCount: number;
  challengeCompletionCount: number;
  challengeApprovedAchievements: number;
  uniqueAttributedParticipants: number;
  totalAttributedActions: number;
}

export interface CampaignBudgetSummary {
  plannedAmountToman: number;
  approvedAmountToman: number | null;
  recordedExpensesToman: number;
  remainingPlannedToman: number;
  utilizationPercent: number;
  varianceToman: number;
}

export interface CampaignGoalSnapshotItem {
  goalId: string;
  name: string;
  metricKey: CampaignGoalMetricKey;
  targetValue: number;
  actualValue: number;
  unit: string;
  completionPercent: number;
  met: boolean;
}

export interface CampaignFinalReportSnapshot {
  capturedAt: string;
  finalStatus: CampaignStatus;
  completionNotes: string;
  derivedMetrics: CampaignDerivedMetricsSummary;
  budgetSummary: CampaignBudgetSummary;
  goalSnapshots: CampaignGoalSnapshotItem[];
  unachievedGoalCount: number;
}

export interface Campaign {
  id: string;
  workspaceId: string;
  name: string;
  code: string;
  description: string;
  campaignType: CampaignType;
  objective: string;
  status: CampaignStatus;
  priority: CampaignPriority;
  ownerUserId: string;
  ownerName: string;
  startAt: string;
  endAt: string;
  timezone: string;
  targetAudienceId: string | null;
  plannedBudgetToman: number;
  tags: string[];
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  completionNotes?: string;
  finalReportSnapshot: CampaignFinalReportSnapshot | null;
}

/* ==================== Reusable Campaign Templates ==================== */

export interface CampaignTemplateActivityDef {
  tempKey: string;
  title: string;
  description: string;
  activityType: CampaignActivityType;
  relativeDayOffset: number;
}

export interface CampaignTemplateDependencyDef {
  predecessorTempKey: string;
  successorTempKey: string;
  dependencyType: 'finish_to_start' | 'start_to_start';
}

export interface CampaignTemplateGoalDef {
  name: string;
  metricKey: CampaignGoalMetricKey;
  targetValue: number;
  unit: string;
  measurementSource: 'auto_linked' | 'manual';
}

export interface CampaignTemplate {
  id: string;
  workspaceId: string;
  name: string;
  campaignType: CampaignType;
  description: string;
  objective: string;
  defaultGoals: CampaignTemplateGoalDef[];
  activityDefinitions: CampaignTemplateActivityDef[];
  dependencyDefinitions: CampaignTemplateDependencyDef[];
  suggestedResourceTypes: CampaignResourceType[];
  archived: boolean;
  createdAt: string;
}
