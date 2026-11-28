import type {
  Audience,
  AudienceMembership,
  Campaign,
  CampaignActivity,
  CampaignActivityDependency,
  CampaignAttribution,
  CampaignAudience,
  CampaignBudget,
  CampaignCommunication,
  CampaignExpense,
  CampaignGoal,
  CampaignHistoryRecord,
  CampaignMembership,
  CampaignMetricObservation,
  CampaignResourceLink,
  CampaignTemplate,
  ParticipantConsentRecord,
} from './campaignTypes';
import type { CRMRepositorySlice } from '../crm/types';
import type { CrmV2Slice } from '../crm/v2/types';
import type { HRMRepositorySlice } from '../hrm/types';
import type { HrmV2Slice } from '../hrm/v2/types';
import type { WorkflowsRepositorySlice } from '../workflows/types';
import type { FinanceRepositorySlice } from '../finance/types';
import type { EngagementV2Slice } from './v2/types';
import type { ProjectsRepositorySlice } from '../projects/types';
import type { CalendarMeetingsRepositorySlice } from '../calendar-meetings/types';
import type { GoalsHabitsRepositorySlice } from '../goals-habits/types';
import type { KnowledgeOpsRepositorySlice } from '../knowledge-ops/types';
import type { ChatOpsRepositorySlice } from '../chat-ops/types';
import type { PlatformIntegrationRepositorySlice } from '../platform-core/types';

export type DemoActorRole = 'organizer' | 'editor' | 'reviewer' | 'judge' | 'participant';

export interface AttachmentMeta {
  id: string;
  fileName: string;
  mimeType: string;
  sizeKb: number;
  referenceUrl: string;
  uploadedAt: string;
}

export interface ActivityNotificationRecord {
  id: string;
  workspaceId: string;
  module: 'forms' | 'registrations' | 'surveys' | 'events' | 'competitions' | 'challenges' | 'campaigns' | 'crm' | 'hrm' | 'workflows' | 'finance' | 'calendar' | 'meetings' | 'goals' | 'habits' | 'notes' | 'dam' | 'content' | 'chat' | 'operational_records' | 'procurement';
  entityId: string;
  title: string;
  detail: string;
  actorName: string;
  severity: 'info' | 'success' | 'warning';
  createdAt: string;
}

export * from './campaignTypes';

/* ==================== Shared Participants & Teams ==================== */

export type ParticipantType = 'individual' | 'team_representative' | 'organization_representative';

export interface Participant {
  id: string;
  /** Optional reference if the participant happens to be a TADBIR user; external registrants leave this null */
  tadbirUserId: string | null;
  type: ParticipantType;
  fullName: string;
  email: string;
  phone: string;
  organizationLabel?: string;
  notes?: string;
  createdAt: string;
}

export interface Team {
  id: string;
  workspaceId: string;
  name: string;
  leaderParticipantId: string;
  memberParticipantIds: string[];
  maxMembers: number;
  targetType: 'competition' | 'challenge';
  targetId: string;
  registrationId?: string;
  status: 'active' | 'withdrawn' | 'disqualified';
  createdAt: string;
}

/* ==================== Forms & Unified Survey Field Engine ==================== */

export type FormFieldType =
  | 'short_text'
  | 'long_text'
  | 'number'
  | 'email'
  | 'phone'
  | 'url'
  | 'date'
  | 'time'
  | 'datetime'
  | 'single_choice'
  | 'multiple_choice'
  | 'dropdown'
  | 'yes_no'
  | 'rating'
  | 'scale'
  | 'file_meta'
  | 'consent'
  | 'address'
  | 'repeating_group'
  | 'section_heading'
  | 'info_text'
  | 'hidden'
  // Survey-specific extensions sharing the same field engine
  | 'satisfaction'
  | 'nps'
  | 'ranking'
  | 'matrix'
  | 'likert'
  | 'opinion_rating';

export type ConditionOperator = 'equals' | 'not_equals' | 'includes' | 'gt' | 'lt' | 'is_truthy';

export interface FieldCondition {
  sourceFieldId: string;
  operator: ConditionOperator;
  value: string | number | boolean;
}

export interface FormField {
  id: string;
  label: string;
  description?: string;
  type: FormFieldType;
  required: boolean;
  defaultValue?: string | number | boolean | string[];
  placeholder?: string;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  options?: string[];
  maxSelections?: number;
  matrixRows?: string[];
  matrixCols?: string[];
  repeatingSubFields?: Array<{ id: string; label: string; placeholder?: string }>;
  sectionId?: string;
  visibilityConditions?: FieldCondition[];
  conditionalRequiredRules?: FieldCondition[];
  branchTargetSectionId?: string;
  order: number;
  includeInExport: boolean;
}

export interface CrossFieldValidationRule {
  id: string;
  descriptionFa: string;
  fieldAId: string;
  operatorA: ConditionOperator;
  valueA: string | number | boolean;
  fieldBId: string;
  operatorB: ConditionOperator;
  valueB: string | number | boolean;
  errorMessageFa: string;
}

export type FormLifecycleStatus = 'draft' | 'published' | 'paused' | 'closed' | 'archived';

export interface FormVersion {
  id: string;
  formId: string;
  versionNumber: number;
  status: 'draft' | 'published' | 'superseded';
  fields: FormField[];
  crossFieldRules: CrossFieldValidationRule[];
  publishedAt: string | null;
  changeNote: string;
}

export interface FormDefinition {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  category: string;
  ownerName: string;
  purpose:
    | 'general'
    | 'event_registration'
    | 'competition_registration'
    | 'survey'
    | 'challenge_participation'
    | 'application'
    | 'feedback';
  status: FormLifecycleStatus;
  openAt: string | null;
  closeAt: string | null;
  submissionsEnabled: boolean;
  preventDuplicateByParticipant: boolean;
  allowSubmissionEdit: boolean;
  allowWithdrawal: boolean;
  currentVersionId: string;
  versions: FormVersion[];
  createdAt: string;
  updatedAt: string;
}

export type FormSubmissionStatus = 'draft' | 'submitted' | 'withdrawn';
export type ReviewDecisionStatus = 'pending' | 'approved' | 'rejected';

export interface FormSubmission {
  id: string;
  formId: string;
  formVersionId: string;
  workspaceId: string;
  participantId: string | null;
  relatedTargetType?: 'event' | 'competition' | 'challenge' | 'session';
  relatedTargetId?: string;
  answers: Record<string, unknown>;
  attachments: AttachmentMeta[];
  status: FormSubmissionStatus;
  reviewStatus: ReviewDecisionStatus;
  reviewNote?: string;
  reviewedBy?: string;
  consentRecords: Array<{ fieldId: string; accepted: boolean; recordedAt: string }>;
  submittedAt: string;
  updatedAt: string;
}

/* ==================== Shared Registration System ==================== */

export type RegistrationTargetType = 'event' | 'competition' | 'challenge' | 'session';

export type RegistrationStatus =
  | 'draft'
  | 'submitted'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'waitlisted'
  | 'cancelled'
  | 'withdrawn';

export interface RegistrationProgram {
  id: string;
  workspaceId: string;
  targetType: RegistrationTargetType;
  targetId: string;
  title: string;
  openAt: string;
  closeAt: string;
  eligibilityCriteria: string;
  participantMode: 'individual' | 'team' | 'both';
  capacity: number;
  capacityConsumingStatuses: RegistrationStatus[];
  waitlistEnabled: boolean;
  requiredInfoNote: string;
  formId: string;
  formVersionId: string;
  approvalPolicy: 'auto' | 'manual';
  cancellationAllowed: boolean;
  maxRegistrationsPerParticipant: number;
  minTeamSize: number;
  maxTeamSize: number;
  isOpen: boolean;
}

export interface RegistrationStatusHistoryItem {
  from: RegistrationStatus | null;
  to: RegistrationStatus;
  changedBy: string;
  reason?: string;
  changedAt: string;
}

export interface RegistrationRecord {
  id: string;
  workspaceId: string;
  programId: string;
  targetType: RegistrationTargetType;
  targetId: string;
  participantId: string;
  teamId?: string;
  categoryId?: string;
  submissionId?: string;
  status: RegistrationStatus;
  statusHistory: RegistrationStatusHistoryItem[];
  createdAt: string;
  updatedAt: string;
}

/* ==================== Surveys Module ==================== */

export type SurveyLifecycleStatus = 'draft' | 'published' | 'paused' | 'closed' | 'archived';

export type SurveyAudienceType =
  | 'all_eligible'
  | 'organization_members'
  | 'workspace_members'
  | 'event_attendees'
  | 'competition_participants'
  | 'challenge_participants'
  | 'selected_group';

export interface SurveyDefinition {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  ownerName: string;
  status: SurveyLifecycleStatus;
  /** Reuses the shared Forms engine (FormDefinition + FormVersion) */
  formId: string;
  formVersionId: string;
  audienceType: SurveyAudienceType;
  linkedTargetType?: 'event' | 'event_session' | 'competition' | 'challenge';
  linkedTargetId?: string;
  linkedSessionId?: string;
  invitedParticipantIds: string[];
  openAt: string;
  closeAt: string;
  anonymous: boolean;
  allowMultipleResponses: boolean;
  allowDraft: boolean;
  allowWithdrawal: boolean;
  maxResponses: number | null;
  createdAt: string;
}

export interface SurveyResponseRecord {
  id: string;
  workspaceId: string;
  surveyId: string;
  surveyVersionId: string;
  /** Strictly null/omitted when survey.anonymous is true */
  participantId: string | null;
  /** Internal local duplicate-guard token for anonymous single-response enforcement; never shown in exports or results */
  anonymousDedupeKey?: string;
  linkedEventId?: string;
  linkedSessionId?: string;
  answers: Record<string, unknown>;
  status: 'draft' | 'submitted' | 'withdrawn';
  submittedAt: string;
}

/* ==================== Events Module ==================== */

export type EventLifecycleStatus =
  | 'draft'
  | 'scheduled'
  | 'published'
  | 'registration_open'
  | 'registration_closed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'archived';

export interface EventSession {
  id: string;
  eventId: string;
  title: string;
  description: string;
  startAt: string;
  endAt: string;
  location: string;
  presenter: string;
  capacity: number;
  eligibilityNote: string;
}

export interface EventAttendanceRecord {
  id: string;
  workspaceId: string;
  eventId: string;
  sessionId: string | null;
  participantId: string;
  registrationId: string | null;
  /** Preserves distinction: attendance does not automatically imply registration was valid */
  registrationValidAtCheckIn: boolean;
  status: 'checked_in' | 'no_show' | 'cancelled';
  checkedInAt: string;
  note?: string;
}

export interface EventRecord {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  category: string;
  ownerName: string;
  organizingTeam: string[];
  format: 'in_person' | 'online' | 'hybrid';
  location: string;
  startAt: string;
  endAt: string;
  timezone: string;
  capacity: number;
  participationRequirements: string;
  status: EventLifecycleStatus;
  /** Modeled separately so an event may be published while registration remains closed */
  registrationState: 'closed' | 'open' | 'paused';
  sessions: EventSession[];
  linkedSurveyIds: string[];
  attachments: AttachmentMeta[];
  createdAt: string;
}

/* ==================== Competitions Module ==================== */

export type CompetitionLifecycleStatus =
  | 'draft'
  | 'published'
  | 'registration_open'
  | 'registration_closed'
  | 'submission_open'
  | 'submission_closed'
  | 'judging'
  | 'results_pending'
  | 'results_published'
  | 'completed'
  | 'cancelled'
  | 'archived';

export interface JudgingCriterion {
  id: string;
  title: string;
  description: string;
  maxScore: number;
  weightPercent: number;
}

export interface CompetitionCategory {
  id: string;
  name: string;
  description: string;
  eligibility: string;
  capacity: number;
  maxEntriesPerParticipant: number;
  submissionRequirements: string;
  criteria: JudgingCriterion[];
  rankingRule: 'weighted_average' | 'highest_total';
}

export interface CompetitionJudge {
  id: string;
  name: string;
  email: string;
  responsibility: string;
  assignedCategoryIds: string[];
  assignedEntryIds: string[];
}

export type CompetitionEntryStatus =
  | 'draft'
  | 'submitted'
  | 'withdrawn'
  | 'under_review'
  | 'qualified'
  | 'disqualified';

export interface CompetitionEntry {
  id: string;
  workspaceId: string;
  competitionId: string;
  categoryId: string;
  registrationId: string;
  participantId: string;
  teamId?: string;
  title: string;
  summary: string;
  formSubmissionId?: string;
  attachments: AttachmentMeta[];
  status: CompetitionEntryStatus;
  submittedAt: string | null;
  manualAdjustment: number;
  manualAdjustmentReason?: string;
  createdAt: string;
}

export interface JudgeEvaluation {
  id: string;
  workspaceId: string;
  competitionId: string;
  entryId: string;
  judgeId: string;
  scoresByCriterion: Record<string, number>;
  weightedTotal: number;
  writtenFeedback: string;
  submittedFinal: boolean;
  updatedAt: string;
}

export interface ComputedEntryRanking {
  entryId: string;
  categoryId: string;
  participantId: string;
  teamId?: string;
  entryTitle: string;
  rank: number;
  isTied: boolean;
  averageJudgeScore: number;
  manualAdjustment: number;
  finalScore: number;
  evaluationCount: number;
  awardLabel?: string;
}

export interface PublishedCompetitionResult {
  id: string;
  competitionId: string;
  publishedAt: string;
  publishedBy: string;
  byCategory: Array<{
    categoryId: string;
    categoryName: string;
    rankings: ComputedEntryRanking[];
  }>;
}

export interface CompetitionRecord {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  organizerName: string;
  eligibilityCriteria: string;
  participationType: 'individual' | 'team' | 'organization' | 'mixed';
  rulesText: string;
  submissionOpenAt: string;
  submissionCloseAt: string;
  judgingOpenAt: string;
  judgingCloseAt: string;
  allowMultiCategory: boolean;
  status: CompetitionLifecycleStatus;
  categories: CompetitionCategory[];
  judges: CompetitionJudge[];
  publishedResult: PublishedCompetitionResult | null;
  createdAt: string;
}

/* ==================== Challenges Module ==================== */

export type ChallengeProgressMode =
  | 'milestones'
  | 'activities'
  | 'quantitative'
  | 'approved_evidence'
  | 'duration'
  | 'manual_review';

export interface ChallengeMilestone {
  id: string;
  title: string;
  description: string;
  order: number;
  targetValue: number;
  unit: string;
  requiresEvidence: boolean;
  requiresApproval: boolean;
}

export interface ChallengeRecord {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  objectives: string;
  startAt: string;
  endAt: string;
  eligibility: string;
  participationMode: 'individual' | 'team' | 'both';
  registrationRequired: boolean;
  progressMode: ChallengeProgressMode;
  targetQuantity: number;
  quantityUnit: string;
  completionThresholdPercent: number;
  evidenceRequirements: string;
  supervisors: string[];
  rewardLabel: string;
  rankingEnabled: boolean;
  status: 'draft' | 'active' | 'completed' | 'archived';
  milestones: ChallengeMilestone[];
  createdAt: string;
}

export interface ChallengeProgressRecord {
  id: string;
  workspaceId: string;
  challengeId: string;
  participationId: string;
  milestoneId: string | null;
  valueDelta: number;
  note: string;
  recordedAt: string;
  reviewStatus: 'auto_approved' | 'pending_review' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewNote?: string;
}

export interface ChallengeEvidenceSubmission {
  id: string;
  workspaceId: string;
  challengeId: string;
  participationId: string;
  milestoneId: string;
  summary: string;
  attachment: AttachmentMeta;
  reviewStatus: 'pending' | 'approved' | 'rejected';
  reviewerName?: string;
  reviewNote?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export interface ChallengeParticipation {
  id: string;
  workspaceId: string;
  challengeId: string;
  participantId: string;
  teamId?: string;
  registrationId?: string;
  status: 'joined' | 'in_progress' | 'completed' | 'withdrawn';
  joinedAt: string;
  completedAt: string | null;
  achievements: string[];
}

/* ==================== Persisted Unified Repository ==================== */

export interface EngagementRepositoryState
  extends CRMRepositorySlice,
    CrmV2Slice,
    HRMRepositorySlice,
    HrmV2Slice,
    WorkflowsRepositorySlice,
    FinanceRepositorySlice,
    EngagementV2Slice,
    ProjectsRepositorySlice,
    CalendarMeetingsRepositorySlice,
    GoalsHabitsRepositorySlice,
    KnowledgeOpsRepositorySlice,
    ChatOpsRepositorySlice,
    PlatformIntegrationRepositorySlice {
  schemaVersion: number;
  participants: Participant[];
  teams: Team[];
  forms: FormDefinition[];
  formSubmissions: FormSubmission[];
  registrationPrograms: RegistrationProgram[];
  registrations: RegistrationRecord[];
  surveys: SurveyDefinition[];
  surveyResponses: SurveyResponseRecord[];
  events: EventRecord[];
  eventAttendances: EventAttendanceRecord[];
  competitions: CompetitionRecord[];
  competitionEntries: CompetitionEntry[];
  judgeEvaluations: JudgeEvaluation[];
  challenges: ChallengeRecord[];
  challengeParticipations: ChallengeParticipation[];
  challengeProgressRecords: ChallengeProgressRecord[];
  challengeEvidences: ChallengeEvidenceSubmission[];
  activityRecords: ActivityNotificationRecord[];

  // Campaigns Module Collections (Shared localStorage Repository)
  campaigns: Campaign[];
  campaignMemberships: CampaignMembership[];
  campaignGoals: CampaignGoal[];
  audiences: Audience[];
  audienceMemberships: AudienceMembership[];
  campaignAudiences: CampaignAudience[];
  participantConsents: ParticipantConsentRecord[];
  campaignActivities: CampaignActivity[];
  campaignActivityDependencies: CampaignActivityDependency[];
  campaignResourceLinks: CampaignResourceLink[];
  campaignCommunications: CampaignCommunication[];
  campaignBudgets: CampaignBudget[];
  campaignExpenses: CampaignExpense[];
  campaignMetricObservations: CampaignMetricObservation[];
  campaignAttributions: CampaignAttribution[];
  campaignHistory: CampaignHistoryRecord[];
  campaignTemplates: CampaignTemplate[];
}
