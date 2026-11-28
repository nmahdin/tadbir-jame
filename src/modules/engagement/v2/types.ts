/* ==================== TADBIR Comprehensive — Engagement 2.0 Normalized Domain Types ==================== */
/* Extends the shared EngagementRepositoryState (schemaVersion: 7) without duplicating existing v1 collections */

import type {
  AttachmentMeta,
  FormFieldType,
  FormLifecycleStatus,
  RegistrationStatus,
  SurveyLifecycleStatus,
} from '../types';

/* ==================== 1. Expanded Forms 2.0 Models ==================== */

export type ExtendedFormFieldType =
  | FormFieldType
  | 'currency_toman'
  | 'percentage'
  | 'numeric_range'
  | 'calculated'
  | 'hidden_calculated'
  | 'date_range'
  | 'time_range'
  | 'year'
  | 'duration'
  | 'searchable_choice'
  | 'dependent_select'
  | 'agreement_scale'
  | 'sentiment'
  | 'divider'
  | 'participant_ref'
  | 'registration_ref'
  | 'team_members_group'
  | 'pattern_text';

export type AdvancedConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'gt'
  | 'lt'
  | 'gte'
  | 'lte'
  | 'contains'
  | 'not_contains'
  | 'is_empty'
  | 'is_not_empty'
  | 'is_selected'
  | 'in_list'
  | 'date_before'
  | 'date_after'
  | 'includes'
  | 'is_truthy';

export interface ConditionClause {
  sourceFieldId: string;
  operator: AdvancedConditionOperator;
  value?: string | number | boolean | string[];
}

export interface ConditionGroup {
  logic: 'AND' | 'OR';
  clauses: ConditionClause[];
}

export type ConditionalActionType =
  | 'show_field'
  | 'hide_field'
  | 'require_field'
  | 'optional_field'
  | 'show_section'
  | 'hide_section'
  | 'skip_page'
  | 'route_to_page'
  | 'reject_combination';

export interface FormConditionalRule {
  id: string;
  formId: string;
  formVersionId: string;
  name: string;
  conditionGroup: ConditionGroup;
  actionType: ConditionalActionType;
  targetId: string; // fieldId, sectionId, or pageId
  errorMessageFa?: string;
}

export type CalculationOperation =
  | 'sum'
  | 'average'
  | 'min'
  | 'max'
  | 'count'
  | 'multiply'
  | 'divide'
  | 'percentage'
  | 'weighted_sum'
  | 'date_diff_days'
  | 'conditional_value';

export interface FormCalculationRule {
  id: string;
  formId: string;
  formVersionId: string;
  targetFieldId: string;
  label: string;
  operation: CalculationOperation;
  operandFieldIds: string[];
  /** Optional weights matching operandFieldIds for weighted_sum, or constant factor */
  weights?: number[];
  constantValue?: number;
  /** For conditional_value: if conditionGroup holds -> trueValue else falseValue */
  conditionGroup?: ConditionGroup;
  trueValue?: number;
  falseValue?: number;
  /** Integer Toman rounding for monetary outputs */
  isCurrencyToman?: boolean;
  decimalPlaces?: number;
  allowManualOverride?: boolean;
}

export interface FormPage {
  id: string;
  formId: string;
  formVersionId: string;
  title: string;
  description?: string;
  order: number;
  required: boolean;
  visibilityCondition?: ConditionGroup;
  /** Explicit route target pageId if condition holds */
  nextPageOverride?: {
    conditionGroup: ConditionGroup;
    targetPageId: string;
  };
}

export interface FormSection {
  id: string;
  formId: string;
  formVersionId: string;
  pageId: string;
  title: string;
  description?: string;
  order: number;
  repeatable?: boolean;
  minRepeatItems?: number;
  maxRepeatItems?: number;
  visibilityCondition?: ConditionGroup;
}

export interface FormFieldMetadataExtension {
  fieldId: string;
  formVersionId: string;
  pageId?: string;
  sectionRefId?: string;
  extendedType?: ExtendedFormFieldType;
  patternRegex?: string;
  patternHintFa?: string;
  minItems?: number;
  maxItems?: number;
  noDuplicateItems?: boolean;
  requiredSubFieldIds?: string[];
  dataClassification?: 'public' | 'internal' | 'restricted_non_sensitive';
  readOnly?: boolean;
  /** For dependent_select: parentFieldId -> map of parentValue -> options */
  dependentParentFieldId?: string;
  dependentOptionsMap?: Record<string, string[]>;
}

export interface FormAccessPolicy {
  id: string;
  workspaceId: string;
  formId: string;
  formCode: string;
  accessMode:
    | 'workspace_members'
    | 'organization_members'
    | 'selected_participants'
    | 'invitation_only'
    | 'public_local_sim'
    | 'registration_linked';
  maxTotalResponses: number | null;
  maxResponsesPerParticipant: number;
  allowDraftContinuation: boolean;
  allowEditAfterSubmit: boolean;
  reviewMode: 'none' | 'single_reviewer' | 'sequential' | 'parallel' | 'workflow';
  linkedWorkflowDefinitionId: string | null;
  retentionDays: number | null;
  simulatedPublicSlug: string;
  invitationTokens: Array<{
    token: string;
    label: string;
    participantId?: string;
    oneTime: boolean;
    usedAt: string | null;
    createdAt: string;
  }>;
  updatedAt: string;
}

export interface FormReviewRecord {
  id: string;
  workspaceId: string;
  submissionId: string;
  formId: string;
  reviewerUserId: string;
  reviewerName: string;
  decision: 'approve' | 'reject' | 'request_changes' | 'abstain';
  comment: string;
  reviewRound: number;
  decidedAt: string;
}

export interface FormTemplate {
  id: string;
  workspaceId: string | null; // null = global read-only system template
  code: string;
  name: string;
  category: string;
  description: string;
  purpose:
    | 'general'
    | 'event_registration'
    | 'competition_registration'
    | 'survey'
    | 'challenge_participation'
    | 'application'
    | 'feedback';
  isSystemTemplate: boolean;
  pages: Array<{
    key: string;
    title: string;
    description?: string;
    required: boolean;
  }>;
  sections: Array<{
    key: string;
    pageKey: string;
    title: string;
    description?: string;
  }>;
  fields: Array<{
    key: string;
    pageKey: string;
    sectionKey: string;
    label: string;
    type: FormFieldType;
    extendedType?: ExtendedFormFieldType;
    required: boolean;
    options?: string[];
    min?: number;
    max?: number;
    matrixRows?: string[];
    matrixCols?: string[];
    repeatingSubFields?: Array<{ id: string; label: string; placeholder?: string }>;
    minItems?: number;
    maxItems?: number;
    placeholder?: string;
    description?: string;
    includeInExport: boolean;
  }>;
  calculations?: Array<{
    targetFieldKey: string;
    label: string;
    operation: CalculationOperation;
    operandFieldKeys: string[];
    weights?: number[];
    constantValue?: number;
    isCurrencyToman?: boolean;
  }>;
  createdAt: string;
}

export interface FormSubmissionExtension {
  submissionId: string;
  submissionNumber: string;
  idempotencyKey: string;
  currentPageIndex: number;
  workflowState:
    | 'draft'
    | 'submitted'
    | 'pending_review'
    | 'changes_requested'
    | 'approved'
    | 'rejected'
    | 'withdrawn'
    | 'archived';
  overrideHistory: Array<{
    fieldId: string;
    computedValue: number;
    overriddenValue: number;
    reason: string;
    overriddenBy: string;
    overriddenAt: string;
  }>;
  crmLeadId?: string | null;
  workflowInstanceId?: string | null;
  startedAt: string;
  lastSavedAt: string;
  reviewedAt: string | null;
  withdrawnAt: string | null;
}

/* ==================== 2. Expanded Registrations 2.0 Models ==================== */

export type ExtendedRegistrationStatus =
  | RegistrationStatus
  | 'changes_requested'
  | 'expired';

export interface RegistrationEligibilityRule {
  id: string;
  programId: string;
  ruleType:
    | 'team_size_range'
    | 'required_consent'
    | 'required_form_answer'
    | 'participant_type_allowed'
    | 'max_per_participant'
    | 'registration_window';
  descriptionFa: string;
  fieldId?: string;
  expectedValue?: string | boolean;
  allowedParticipantTypes?: Array<'individual' | 'team_representative' | 'organization_representative'>;
  minTeamSize?: number;
  maxTeamSize?: number;
}

export interface RegistrationConfirmation {
  id: string;
  workspaceId: string;
  registrationId: string;
  programId: string;
  participantId: string;
  teamId?: string;
  confirmationNumber: string;
  eligibleTargetType: 'event' | 'competition' | 'challenge' | 'session';
  eligibleTargetId: string;
  eligibleSessionIds: string[];
  status: 'active' | 'cancelled' | 'used_for_checkin';
  checkInEligible: boolean;
  issuedAt: string;
  cancelledAt: string | null;
  note?: string;
}

export interface ParticipantProfileExtension {
  participantId: string;
  owningWorkspaceId: string;
  status: 'active' | 'inactive' | 'archived';
  contactMethods: Array<{
    id: string;
    channel: 'email' | 'phone' | 'telegram_handle_demo' | 'website';
    value: string;
    isPrimary: boolean;
  }>;
  organizationAffiliation?: string;
  identityLinkReason?: string;
  updatedAt: string;
}

/* ==================== 3. Expanded Surveys 2.0 Models ==================== */

export interface SurveyInvitation {
  id: string;
  workspaceId: string;
  surveyId: string;
  /** Invitee reference stays in invitation tracking ONLY — never copied into anonymous SurveyResponse */
  participantId: string;
  invitationCode: string;
  status: 'invited' | 'started' | 'responded' | 'expired';
  invitedAt: string;
  respondedAt: string | null;
}

export interface SurveyPolicyExtension {
  surveyId: string;
  workspaceId: string;
  lifecycleOverride?: SurveyLifecycleStatus | 'scheduled';
  smallGroupSuppressionThreshold: number; // default 0 (or 3 when strict)
  allowEditAfterSubmit: boolean;
  allowCrmContactLinking: boolean; // ALWAYS false if anonymous
  templateSourceId?: string | null;
}

export interface SurveyTemplate {
  id: string;
  workspaceId: string | null;
  name: string;
  description: string;
  anonymousDefault: boolean;
  audienceTypeDefault:
    | 'all_eligible'
    | 'organization_members'
    | 'workspace_members'
    | 'event_attendees'
    | 'competition_participants'
    | 'challenge_participants'
    | 'selected_group';
  formTemplateId: string;
}

/* ==================== 4. Expanded Events 2.0 Models ==================== */

export interface EventVenue {
  id: string;
  workspaceId: string;
  name: string;
  venueType: 'physical' | 'virtual' | 'hybrid';
  addressOrRoom: string;
  capacity: number;
  facilities: string[];
  status: 'active' | 'archived';
  createdAt: string;
}

export interface EventTrack {
  id: string;
  workspaceId: string;
  eventId: string;
  name: string;
  description: string;
  colorToken: 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';
  order: number;
}

export interface EventSpeaker {
  id: string;
  workspaceId: string;
  fullName: string;
  roleTitle: string;
  organization: string;
  bio: string;
  expertiseTags: string[];
  createdAt: string;
}

export interface EventSessionExtension {
  sessionId: string;
  eventId: string;
  trackId: string | null;
  venueId: string | null;
  speakerIds: string[];
  sessionStatus: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  waitlistEnabled: boolean;
  requiresEventRegistration: boolean;
}

export interface EventSessionEnrollment {
  id: string;
  workspaceId: string;
  eventId: string;
  sessionId: string;
  participantId: string;
  registrationId: string;
  status: 'enrolled' | 'waitlisted' | 'cancelled' | 'attended' | 'no_show';
  enrolledAt: string;
  updatedAt: string;
}

export interface EventAnnouncementRecord {
  id: string;
  workspaceId: string;
  eventId: string;
  title: string;
  body: string;
  audienceScope: 'all_registrants' | 'approved_only' | 'session_enrollees' | 'organizers';
  createdByName: string;
  createdAt: string;
}

export interface EventResourceRequirement {
  id: string;
  workspaceId: string;
  eventId: string;
  sessionId: string | null;
  title: string;
  category: 'av_equipment' | 'catering' | 'staffing' | 'printing' | 'venue_setup' | 'other';
  quantity: number;
  status: 'planned' | 'confirmed' | 'ready' | 'issue';
  ownerName: string;
}

/* ==================== 5. Expanded Competitions 2.0 Models ==================== */

export type CompetitionRoundStage =
  | 'initial_screening'
  | 'preliminary'
  | 'semifinal'
  | 'final'
  | 'special_review';

export interface CompetitionRound {
  id: string;
  workspaceId: string;
  competitionId: string;
  categoryId: string | null; // null = applies to all categories
  name: string;
  stage: CompetitionRoundStage;
  order: number;
  status: 'draft' | 'open' | 'judging' | 'completed' | 'published';
  startAt: string;
  endAt: string;
  advancementPolicy: 'top_n' | 'min_score' | 'manual';
  advancementTopN?: number;
  advancementMinScore?: number;
  minEvaluationsRequired: number;
  tieBreakerPolicy: 'shared_rank' | 'highest_first_criterion' | 'most_evaluations' | 'manual_override';
  eligibleEntryIds: string[];
  advancedEntryIds: string[];
  createdAt: string;
}

export interface JudgeConflictDeclaration {
  id: string;
  workspaceId: string;
  competitionId: string;
  judgeId: string;
  entryId: string;
  reasonType: 'judge_is_participant' | 'judge_is_team_member' | 'personal_affiliation' | 'manual_declared';
  reasonDetail: string;
  status: 'active_block' | 'reassigned' | 'authorized_exception';
  exceptionAuthorizedBy?: string;
  exceptionReason?: string;
  declaredAt: string;
}

export interface EntryScreeningRecord {
  id: string;
  workspaceId: string;
  competitionId: string;
  entryId: string;
  screenerName: string;
  decision: 'eligible' | 'ineligible' | 'changes_requested' | 'disqualified';
  reason: string;
  checklistPassed: boolean;
  screenedAt: string;
}

export interface RoundJudgeEvaluationLink {
  evaluationId: string;
  roundId: string;
  rubricVersionTag: string;
}

export interface CompetitionResultSnapshot {
  id: string;
  workspaceId: string;
  competitionId: string;
  categoryId: string;
  roundId: string | null;
  revisionNumber: number;
  scoringConfigSummary: string;
  tieBreakerApplied: string;
  rankings: Array<{
    entryId: string;
    entryTitle: string;
    participantId: string;
    teamId?: string;
    rank: number;
    isTied: boolean;
    finalScore: number;
    evaluationCount: number;
    awardLabel?: string;
    certificateMetaCode?: string;
  }>;
  approvedByName: string;
  publishedAt: string;
  supersedesSnapshotId: string | null;
  revisionReason?: string;
}

export interface CompetitionAppeal {
  id: string;
  workspaceId: string;
  competitionId: string;
  categoryId: string;
  entryId: string;
  participantId: string;
  challengedSnapshotId: string | null;
  reason: string;
  status: 'submitted' | 'under_review' | 'upheld' | 'amended' | 'dismissed';
  assignedReviewerName: string | null;
  decisionSummary?: string;
  resultingSnapshotId?: string | null;
  submittedAt: string;
  decidedAt: string | null;
}

/* ==================== 6. Expanded Challenges 2.0 Models ==================== */

export interface ChallengeMilestoneExtension {
  milestoneId: string;
  challengeId: string;
  prerequisiteMilestoneIds: string[];
  weightPercent: number;
  verificationPolicy: 'self_report' | 'supervisor_review' | 'form_submission' | 'event_attendance';
}

export interface ChallengePolicyExtension {
  challengeId: string;
  allowOverachievement: boolean;
  leaderboardScope: 'none' | 'individual' | 'team' | 'both';
  category: string;
  code: string;
}

export interface ChallengeEvidenceRevision {
  id: string;
  workspaceId: string;
  evidenceId: string;
  challengeId: string;
  participationId: string;
  milestoneId: string;
  revisionNumber: number;
  summary: string;
  attachment: AttachmentMeta;
  decision: 'submitted' | 'changes_requested' | 'approved' | 'rejected';
  reviewerName?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface ChallengeAchievementDef {
  id: string;
  workspaceId: string;
  challengeId: string;
  code: string;
  title: string;
  description: string;
  triggerType: 'milestone_complete' | 'challenge_complete' | 'evidence_count' | 'manual_award';
  triggerMilestoneId?: string | null;
  triggerThreshold?: number;
  certificateTemplateLabel?: string;
}

export interface ChallengeAchievementAward {
  id: string;
  workspaceId: string;
  challengeId: string;
  achievementDefId: string;
  participationId: string;
  participantId: string;
  teamId?: string;
  qualifyingEventKey: string; // Idempotency guard against duplicate awards
  certificateMetaCode: string;
  awardedAt: string;
  awardedByName: string;
}

/* ==================== 7. Shared Cross-Module Link Registry, Audit & Migration ==================== */

export type DomainModuleName =
  | 'forms'
  | 'registrations'
  | 'surveys'
  | 'events'
  | 'competitions'
  | 'challenges'
  | 'campaigns'
  | 'crm'
  | 'hrm'
  | 'workflows'
  | 'finance'
  | 'tasks'
  | 'calendar'
  | 'dam';

export interface DomainEntityLink {
  id: string;
  workspaceId: string;
  sourceModule: DomainModuleName;
  sourceEntityType: string;
  sourceEntityId: string;
  targetModule: DomainModuleName;
  targetEntityType: string;
  targetEntityId: string;
  relationshipType: string;
  createdAt: string;
  createdByUserId: string;
  createdByName: string;
  note?: string;
}

export interface EngagementAuditEvent {
  id: string;
  workspaceId: string;
  module: 'forms' | 'registrations' | 'surveys' | 'events' | 'competitions' | 'challenges' | 'migration';
  entityType: string;
  entityId: string;
  eventType: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  actorUserId: string;
  actorName: string;
  summary: string;
  occurredAt: string;
}

export interface EngagementMigrationReport {
  fromSchemaVersion: number;
  toSchemaVersion: number;
  migratedAt: string;
  preservedFormsCount: number;
  preservedSubmissionsCount: number;
  preservedRegistrationsCount: number;
  preservedSurveysCount: number;
  preservedEventsCount: number;
  preservedCompetitionsCount: number;
  preservedChallengesCount: number;
  createdDefaultPagesCount: number;
  createdAccessPoliciesCount: number;
  createdConfirmationsCount: number;
  createdRoundsCount: number;
  unresolvedIssues: string[];
  migrationRunCount: number;
}

/* ==================== 8. Repository Slice Mixed into EngagementRepositoryState ==================== */

export interface EngagementV2Slice {
  // Forms 2.0
  formPages: FormPage[];
  formSections: FormSection[];
  formFieldExtensions: FormFieldMetadataExtension[];
  formConditionalRules: FormConditionalRule[];
  formCalculationRules: FormCalculationRule[];
  formAccessPolicies: FormAccessPolicy[];
  formReviews: FormReviewRecord[];
  formTemplates: FormTemplate[];
  formSubmissionExtensions: FormSubmissionExtension[];

  // Registrations 2.0
  registrationEligibilityRules: RegistrationEligibilityRule[];
  registrationConfirmations: RegistrationConfirmation[];
  participantProfileExtensions: ParticipantProfileExtension[];

  // Surveys 2.0
  surveyInvitations: SurveyInvitation[];
  surveyPolicyExtensions: SurveyPolicyExtension[];
  surveyTemplates: SurveyTemplate[];

  // Events 2.0
  eventVenues: EventVenue[];
  eventTracks: EventTrack[];
  eventSpeakers: EventSpeaker[];
  eventSessionExtensions: EventSessionExtension[];
  eventSessionEnrollments: EventSessionEnrollment[];
  eventAnnouncements: EventAnnouncementRecord[];
  eventResourceRequirements: EventResourceRequirement[];

  // Competitions 2.0
  competitionRounds: CompetitionRound[];
  judgeConflictDeclarations: JudgeConflictDeclaration[];
  entryScreenings: EntryScreeningRecord[];
  roundEvaluationLinks: RoundJudgeEvaluationLink[];
  competitionResultSnapshots: CompetitionResultSnapshot[];
  competitionAppeals: CompetitionAppeal[];

  // Challenges 2.0
  challengeMilestoneExtensions: ChallengeMilestoneExtension[];
  challengePolicyExtensions: ChallengePolicyExtension[];
  challengeEvidenceRevisions: ChallengeEvidenceRevision[];
  challengeAchievementDefs: ChallengeAchievementDef[];
  challengeAchievementAwards: ChallengeAchievementAward[];

  // Shared Link Registry, Audit & Migration
  domainEntityLinks: DomainEntityLink[];
  engagementAuditEvents: EngagementAuditEvent[];
  engagementMigrationReport: EngagementMigrationReport | null;
}
