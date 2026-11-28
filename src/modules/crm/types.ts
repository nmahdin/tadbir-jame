/* ==================== TADBIR Comprehensive — CRM Domain Types ==================== */

export type CRMContactType =
  | 'prospect'
  | 'customer'
  | 'partner'
  | 'supplier_contact'
  | 'event_participant'
  | 'competition_participant'
  | 'other';

export type CRMContactStatus = 'active' | 'archived' | 'merged';

export type CRMCompanyType = 'prospect' | 'customer' | 'partner' | 'supplier' | 'other';

export type CRMCompanyStatus = 'active' | 'archived' | 'merged';

export type CRMCompanySizeCategory = 'micro' | 'small' | 'medium' | 'large' | 'enterprise';

export interface CRMContactMethod {
  id: string;
  label: string;
  value: string;
  isPrimary: boolean;
}

export interface CRMContact {
  id: string;
  workspaceId: string;
  firstName: string;
  lastName: string;
  displayName: string;
  /** Primary classification plus extensible multi-classification list */
  contactType: CRMContactType;
  contactTypes: CRMContactType[];
  emailAddresses: CRMContactMethod[];
  phoneNumbers: CRMContactMethod[];
  companyId: string | null;
  jobTitle: string;
  ownerUserId: string | null;
  ownerName: string | null;
  status: CRMContactStatus;
  mergedIntoContactId?: string | null;
  source: string;
  sourceReferenceId: string | null;
  sourceCampaignId: string | null;
  tags: string[];
  description: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface CRMCompany {
  id: string;
  workspaceId: string;
  name: string;
  legalName?: string;
  website?: string;
  industry?: string;
  companyType: CRMCompanyType;
  status: CRMCompanyStatus;
  mergedIntoCompanyId?: string | null;
  sizeCategory?: CRMCompanySizeCategory;
  location?: string;
  ownerUserId: string | null;
  ownerName: string | null;
  description: string;
  tags: string[];
  externalRef?: string;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
}

export interface ContactCompanyRelationship {
  id: string;
  workspaceId: string;
  contactId: string;
  companyId: string;
  roleTitle: string;
  department?: string;
  isPrimary: boolean;
  relationshipStatus: 'active' | 'ended';
  startedAt?: string;
  endedAt?: string | null;
}

export interface CRMContactParticipantLink {
  id: string;
  workspaceId: string;
  contactId: string;
  participantId: string;
  linkReason: string;
  createdAt: string;
}

/* ==================== Leads & Qualification ==================== */

export type CRMLeadStatus =
  | 'new'
  | 'contacted'
  | 'in_qualification'
  | 'qualified'
  | 'unqualified'
  | 'converted'
  | 'closed';

export type CRMLeadPriority = 'low' | 'medium' | 'high' | 'urgent';

export type CRMLeadSourceType =
  | 'manual'
  | 'form_submission'
  | 'campaign'
  | 'event'
  | 'registration'
  | 'referral'
  | 'import'
  | 'other';

export type CRMQualificationResult = 'qualified' | 'unqualified' | 'needs_more_info';

export interface CRMLeadQualification {
  interest: string;
  need: string;
  budgetRange: string;
  expectedTimeframe: string;
  decisionMakerStatus: 'decision_maker' | 'influencer' | 'evaluator' | 'unknown';
  relevantProductOrService: string;
  score: number;
  result: CRMQualificationResult;
  notes: string;
  evaluatedAt?: string | null;
}

export interface CRMLead {
  id: string;
  workspaceId: string;
  title: string;
  contactId: string | null;
  companyId: string | null;
  sourceType: CRMLeadSourceType;
  sourceId: string | null;
  sourceFormSubmissionId?: string | null;
  campaignId: string | null;
  assignedUserId: string | null;
  assignedUserName: string | null;
  status: CRMLeadStatus;
  qualification: CRMLeadQualification;
  priority: CRMLeadPriority;
  /** Deterministic integer Toman */
  expectedValueToman: number | null;
  convertedOpportunityId: string | null;
  description: string;
  createdAt: string;
  updatedAt: string;
  qualifiedAt: string | null;
  closedAt: string | null;
}

/* ==================== Pipelines, Stages & Opportunities ==================== */

export type CRMPipelineStatus = 'active' | 'archived';

export type CRMStageCategory = 'working' | 'won' | 'lost';

export interface CRMPipeline {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  status: CRMPipelineStatus;
  isDefault: boolean;
  createdAt: string;
}

export interface CRMPipelineStage {
  id: string;
  pipelineId: string;
  name: string;
  position: number;
  defaultProbabilityPercent: number;
  stageCategory: CRMStageCategory;
  isTerminal: boolean;
}

export type CRMOpportunityStatus = 'open' | 'won' | 'lost' | 'cancelled';

export interface CRMOpportunity {
  id: string;
  workspaceId: string;
  title: string;
  pipelineId: string;
  stageId: string;
  contactId: string | null;
  companyId: string | null;
  originatingLeadId: string | null;
  sourceCampaignId: string | null;
  ownerUserId: string;
  ownerName: string;
  /** Deterministic integer Toman */
  expectedValueToman: number;
  probabilityPercent: number;
  expectedCloseDate: string | null;
  status: CRMOpportunityStatus;
  lostReason: string | null;
  description: string;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

export interface CRMStageHistory {
  id: string;
  workspaceId: string;
  opportunityId: string;
  fromStageId: string | null;
  toStageId: string;
  fromStageName: string | null;
  toStageName: string;
  changedByUserId: string;
  changedByName: string;
  changedAt: string;
  note?: string;
}

/* ==================== Activities, Interactions, Notes & Tags ==================== */

export type CRMActivityType =
  | 'call'
  | 'email'
  | 'meeting'
  | 'follow_up'
  | 'demo'
  | 'proposal'
  | 'message'
  | 'manual_interaction'
  | 'other';

export type CRMActivityStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';

export interface CRMActivity {
  id: string;
  workspaceId: string;
  activityType: CRMActivityType;
  title: string;
  description: string;
  contactId: string | null;
  companyId: string | null;
  leadId: string | null;
  opportunityId: string | null;
  /** Explicit reference to Tasks module record without duplicating Tasks */
  linkedTaskRef?: string | null;
  assignedUserId: string | null;
  assignedUserName: string | null;
  status: CRMActivityStatus;
  scheduledAt: string | null;
  completedAt: string | null;
  outcome: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CRMInteractionType =
  | 'manual_call_log'
  | 'meeting_summary'
  | 'email_record'
  | 'conversation_note'
  | 'campaign_interaction'
  | 'form_submission'
  | 'event_participation'
  | 'survey_participation'
  | 'opportunity_status_change';

export type CRMCommunicationMode =
  | 'recorded_manual'
  | 'planned'
  | 'simulated'
  | 'verified_imported';

export interface CRMInteraction {
  id: string;
  workspaceId: string;
  contactId: string | null;
  companyId: string | null;
  interactionType: CRMInteractionType;
  communicationMode: CRMCommunicationMode;
  sourceType: string;
  sourceId: string | null;
  summary: string;
  occurredAt: string;
  recordedByUserId: string;
  recordedByName: string;
}

export type CRMEntityType = 'contact' | 'company' | 'lead' | 'opportunity';

export interface CRMNote {
  id: string;
  workspaceId: string;
  entityType: CRMEntityType;
  entityId: string;
  authorUserId: string;
  authorName: string;
  content: string;
  visibility: 'workspace' | 'private';
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CRMTag {
  id: string;
  workspaceId: string;
  name: string;
  normalizedName: string;
  color: string;
  createdAt: string;
}

/* ==================== Custom Fields ==================== */

export type CRMCustomFieldType = 'text' | 'number' | 'date' | 'select' | 'boolean';

export interface CRMCustomFieldDefinition {
  id: string;
  workspaceId: string;
  entityType: CRMEntityType;
  key: string;
  label: string;
  fieldType: CRMCustomFieldType;
  validationRules?: {
    min?: number;
    max?: number;
    maxLength?: number;
  };
  options?: string[];
  required: boolean;
  active: boolean;
  displayOrder: number;
  createdAt: string;
}

export interface CRMCustomFieldValue {
  id: string;
  workspaceId: string;
  fieldDefinitionId: string;
  entityType: CRMEntityType;
  entityId: string;
  value: string | number | boolean | null;
  updatedAt: string;
}

/* ==================== Segments ==================== */

export type CRMSegmentRuleField =
  | 'contactType'
  | 'tag'
  | 'companyId'
  | 'leadStatus'
  | 'opportunityStageId'
  | 'ownerUserId'
  | 'lastInteractionAfter'
  | 'campaignId'
  | 'eventId'
  | 'registrationStatus';

export interface CRMSegmentRule {
  id: string;
  field: CRMSegmentRuleField;
  operator: 'equals' | 'includes' | 'after';
  value: string;
}

export interface CRMSegment {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  segmentType: 'static' | 'dynamic';
  staticContactIds: string[];
  ruleCombinator: 'and' | 'or';
  rules: CRMSegmentRule[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

/* ==================== Form-to-CRM Mapping ==================== */

export type CRMDuplicateHandlingPolicy =
  | 'match_update'
  | 'match_skip_update'
  | 'create_new';

export interface CRMFormMapping {
  id: string;
  workspaceId: string;
  formId: string;
  formVersionId: string;
  enabled: boolean;
  contactFieldMap: {
    firstNameFieldId?: string;
    lastNameFieldId?: string;
    fullNameFieldId?: string;
    emailFieldId?: string;
    phoneFieldId?: string;
    companyNameFieldId?: string;
    jobTitleFieldId?: string;
  };
  leadFieldMap: {
    titlePrefix: string;
    descriptionFieldId?: string;
    expectedValueFieldId?: string;
  };
  createLead: boolean;
  defaultCampaignId: string | null;
  duplicatePolicy: CRMDuplicateHandlingPolicy;
  requireConsentFieldId: string | null;
  businessPurpose: string;
  createdAt: string;
  updatedAt: string;
}

/* ==================== Audit & Deduplication / Reports ==================== */

export interface CRMAuditEvent {
  id: string;
  workspaceId: string;
  actorUserId: string;
  actorName: string;
  entityType: CRMEntityType | 'pipeline' | 'activity' | 'segment' | 'form_mapping' | 'import';
  entityId: string;
  action: string;
  summary: string;
  timestamp: string;
}

export type DuplicateMatchStrength = 'exact_match' | 'possible_duplicate';

export interface CRMDuplicateCandidate {
  id: string;
  entityType: 'contact' | 'company';
  primaryId: string;
  duplicateId: string;
  strength: DuplicateMatchStrength;
  reasons: string[];
}

export interface CRMFieldConflictChoice {
  field: string;
  chosenSource: 'surviving' | 'merged';
}

export interface CRMSalesForecastReport {
  openPipelineCount: number;
  openPipelineValueToman: number;
  weightedPipelineValueToman: number;
  wonCount: number;
  wonValueToman: number;
  lostCount: number;
  lostValueToman: number;
  cancelledCount: number;
  /** null when denominator is zero (never fabricated) */
  leadConversionRatePercent: number | null;
  /** null when denominator (won + lost) is zero */
  opportunityWinRatePercent: number | null;
  /** null when no won/open deals */
  averageOpenDealValueToman: number | null;
  averageWonDealValueToman: number | null;
  overdueActivitiesCount: number;
  closePeriodTotals: Array<{ period: string; openValueToman: number; weightedValueToman: number; count: number }>;
  leadsBySource: Array<{ sourceType: string; count: number }>;
  leadsByStatus: Array<{ status: CRMLeadStatus; count: number }>;
  opportunitiesByPipeline: Array<{
    pipelineId: string;
    pipelineName: string;
    openCount: number;
    openValueToman: number;
    weightedValueToman: number;
    wonValueToman: number;
  }>;
  opportunitiesByStage: Array<{
    stageId: string;
    stageName: string;
    pipelineId: string;
    count: number;
    valueToman: number;
  }>;
  activitiesByOwner: Array<{ ownerName: string; total: number; completed: number; overdue: number }>;
  campaignAttribution: Array<{
    campaignId: string;
    campaignName: string;
    uniqueContactsCount: number;
    uniqueLeadsCount: number;
    uniqueOpportunitiesCount: number;
    wonValueToman: number;
  }>;
  contactsOverTime: Array<{ month: string; count: number }>;
  eventSourcedContactsCount: number;
}

export interface CRMRepositorySlice {
  crmContacts: CRMContact[];
  crmCompanies: CRMCompany[];
  crmContactCompanyRelations: ContactCompanyRelationship[];
  crmContactParticipantLinks: CRMContactParticipantLink[];
  crmLeads: CRMLead[];
  crmPipelines: CRMPipeline[];
  crmPipelineStages: CRMPipelineStage[];
  crmOpportunities: CRMOpportunity[];
  crmStageHistories: CRMStageHistory[];
  crmActivities: CRMActivity[];
  crmInteractions: CRMInteraction[];
  crmNotes: CRMNote[];
  crmTags: CRMTag[];
  crmCustomFieldDefinitions: CRMCustomFieldDefinition[];
  crmCustomFieldValues: CRMCustomFieldValue[];
  crmSegments: CRMSegment[];
  crmFormMappings: CRMFormMapping[];
  crmAuditEvents: CRMAuditEvent[];
}
