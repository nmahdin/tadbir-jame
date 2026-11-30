/* ==================== TADBIR Comprehensive — CRM 2.0 Normalized Domain Types ==================== */
import type {
  CRMLeadStatus,
  CRMEntityType,
  CRMOpportunityStatus,
} from '../types';
import type { CrmExtendedSlice } from './extendedTypes';

export * from './extendedTypes';

/* ==================== Normalized Contact Methods, Categories & Groups (Sections 5–6) ==================== */

export type CRMContactLifecycleStatus =
  | 'subscriber'
  | 'lead'
  | 'marketing_qualified'
  | 'sales_qualified'
  | 'opportunity'
  | 'customer'
  | 'evangelist'
  | 'inactive';

export type CRMContactMethodKind =
  | 'email'
  | 'mobile'
  | 'phone'
  | 'whatsapp'
  | 'telegram'
  | 'linkedin'
  | 'website'
  | 'address'
  | 'other';

export type CRMContactMethodVerification = 'unverified' | 'verified' | 'bounced' | 'invalid';

export type CRMAllowedContactPurpose = 'general' | 'sales' | 'service' | 'billing' | 'marketing_opt_in';

export interface CRMContactMethodV2 {
  id: string;
  workspaceId: string;
  ownerEntityType: 'contact' | 'company';
  ownerEntityId: string;
  methodType: CRMContactMethodKind;
  value: string;
  normalizedValue: string;
  label: string;
  isPrimary: boolean;
  verificationStatus: CRMContactMethodVerification;
  allowedContactPurpose: CRMAllowedContactPurpose;
  createdAt: string;
}

export interface CRMContactProfileExtension {
  contactId: string;
  workspaceId: string;
  contactCode: string;
  lifecycleStatus: CRMContactLifecycleStatus;
  categoryIds: string[];
  groupIds: string[];
  preferredLanguage: 'fa' | 'en' | 'ar';
  timezone: string;
  contactPreferences: {
    preferredChannel: CRMContactMethodKind;
    doNotCall: boolean;
    doNotEmail: boolean;
    bestTimeToReach: string;
  };
  ownerLocked: boolean;
  lastInteractionAt: string | null;
  nextFollowUpAt: string | null;
  updatedAt: string;
}

export interface CRMCustomerCategory {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  entityScope: 'contact' | 'company' | 'both';
  color: string;
  description: string;
  active: boolean;
  createdAt: string;
}

export interface CRMContactGroup {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  contactIds: string[];
  ownerUserId: string;
  ownerName: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CRMCompanyRelationKind =
  | 'parent'
  | 'subsidiary'
  | 'partner'
  | 'distributor'
  | 'supplier'
  | 'other';

export interface CRMCompanyRelationship {
  id: string;
  workspaceId: string;
  fromCompanyId: string;
  toCompanyId: string;
  relationType: CRMCompanyRelationKind;
  notes: string;
  active: boolean;
  createdAt: string;
}

export interface CRMCompanyProfileExtension {
  companyId: string;
  workspaceId: string;
  accountCode: string;
  classification: 'strategic' | 'enterprise' | 'mid_market' | 'smb' | 'partner' | 'prospect';
  customerStatus: 'prospect' | 'active_customer' | 'at_risk' | 'churned' | 'partner';
  categoryIds: string[];
  addresses: Array<{
    id: string;
    label: string;
    city: string;
    fullAddress: string;
    isPrimary: boolean;
  }>;
  /** Optional explicit reference to Finance FinancialParty — never duplicates accounting */
  financialPartyId: string | null;
  ownerLocked: boolean;
  updatedAt: string;
}

/* ==================== Lead Sources & Configurable Qualification Engine (Sections 7–8) ==================== */

export interface CRMLeadSourceCatalogItem {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  channelType:
    | 'manual'
    | 'form_submission'
    | 'campaign'
    | 'event'
    | 'registration'
    | 'referral'
    | 'import'
    | 'other';
  active: boolean;
  description: string;
  createdAt: string;
}

export interface CRMQualificationCriterion {
  id: string;
  workspaceId: string;
  code: string;
  label: string;
  description: string;
  weightPercent: number;
  requiredForQualification: boolean;
  active: boolean;
  options: Array<{
    value: string;
    label: string;
    points: number; // 0..100 scale per criterion
  }>;
  createdAt: string;
}

export interface CRMLeadQualificationAssessment {
  id: string;
  workspaceId: string;
  leadId: string;
  evaluatedByUserId: string;
  evaluatedByName: string;
  evaluatedAt: string;
  responses: Record<string, string>; // criterionId -> selected option value
  computedWeightedScore: number;
  missingRequiredCriterionIds: string[];
  result: 'qualified' | 'unqualified' | 'needs_more_info';
  reasonCode: string;
  notes: string;
}

export interface CRMLeadExtension {
  leadId: string;
  workspaceId: string;
  leadCode: string;
  /** Extended lifecycle supporting assigned & nurturing cleanly alongside v1 statuses */
  extendedStage: CRMLeadStatus | 'assigned' | 'nurturing';
  leadSourceId: string | null;
  registrationId: string | null;
  expectedDecisionDate: string | null;
  disqualificationReason: string | null;
  ownerLocked: boolean;
  contactAttemptsCount: number;
  lastContactedAt: string | null;
  updatedAt: string;
}

/* ==================== Opportunities, Stakeholders, Loss Reasons & Proposals (Sections 9–12) ==================== */

export interface CRMLossReasonCatalogItem {
  id: string;
  workspaceId: string;
  code: string;
  label: string;
  active: boolean;
}

export type CRMStakeholderInfluence = 'champion' | 'decision_maker' | 'influencer' | 'blocker' | 'evaluator';

export interface CRMOpportunityStakeholder {
  id: string;
  workspaceId: string;
  opportunityId: string;
  contactId: string;
  role: string;
  influenceType: CRMStakeholderInfluence;
  isDecisionMaker: boolean;
  notes: string;
  createdAt: string;
}

export interface CRMOpportunityExtension {
  opportunityId: string;
  workspaceId: string;
  opportunityCode: string;
  additionalCompanyIds: string[];
  competitors: string[];
  acceptedProposalId: string | null;
  lossReasonId: string | null;
  reopenCount: number;
  lastReopenedAt: string | null;
  lastReopenReason: string | null;
  /** Explicit reference to Finance invoice request (NEVER automatic revenue/paid) */
  financeInvoiceRequestRef: string | null;
  ownerLocked: boolean;
  updatedAt: string;
}

export type CRMProposalStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'presented'
  | 'accepted'
  | 'rejected'
  | 'expired'
  | 'withdrawn';

export interface CRMProposalItem {
  id: string;
  proposalId: string;
  description: string;
  quantity: number;
  unit: string;
  unitPriceToman: number;
  discountToman: number;
  taxToman: number;
  lineTotalToman: number;
}

export interface CRMSalesProposal {
  id: string;
  workspaceId: string;
  opportunityId: string;
  proposalNumber: string;
  revisionNumber: number;
  parentProposalId: string | null;
  status: CRMProposalStatus;
  issueDate: string;
  validUntil: string;
  customerPartyReference: string;
  subtotalToman: number;
  discountToman: number;
  taxToman: number;
  totalToman: number;
  commercialTerms: string;
  items: CRMProposalItem[];
  /** Frozen commercial snapshot once approved/presented/accepted */
  lockedSnapshot: {
    lockedAt: string;
    lockedByName: string;
    subtotalToman: number;
    discountToman: number;
    taxToman: number;
    totalToman: number;
    itemCount: number;
  } | null;
  internalApprovedByName: string | null;
  internalApprovedAt: string | null;
  customerDecisionMode: 'manual_fictional' | null;
  customerDecisionAt: string | null;
  customerDecisionNote: string | null;
  financeInvoiceRequestId: string | null;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

/* ==================== Activities Extension & Custom Activity Types (Section 13) ==================== */

export interface CRMActivityTypeConfig {
  id: string;
  workspaceId: string;
  code: string;
  label: string;
  defaultDurationMinutes: number;
  active: boolean;
}

export interface CRMActivityExtension {
  activityId: string;
  workspaceId: string;
  isBlocked: boolean;
  blockedReason: string | null;
  startedAt: string | null;
  dueTime: string | null;
  nextAction: string | null;
  parentActivityId: string | null;
  serviceCaseId: string | null;
  proposalId: string | null;
  updatedAt: string;
}

/* ==================== Customer Service Cases Subdomain (Section 15) ==================== */

export type CRMServiceCaseStatus =
  | 'new'
  | 'open'
  | 'waiting_customer'
  | 'waiting_internal'
  | 'escalated'
  | 'resolved'
  | 'closed'
  | 'cancelled';

export type CRMServiceCaseType =
  | 'inquiry'
  | 'onboarding_help'
  | 'technical_issue'
  | 'billing_question'
  | 'complaint'
  | 'renewal_request'
  | 'other';

export type CRMServiceCasePriority = 'low' | 'medium' | 'high' | 'urgent';

export interface CRMServiceCase {
  id: string;
  workspaceId: string;
  caseNumber: string;
  contactId: string | null;
  companyId: string | null;
  opportunityId: string | null;
  subject: string;
  description: string;
  caseType: CRMServiceCaseType;
  priority: CRMServiceCasePriority;
  status: CRMServiceCaseStatus;
  assignedUserId: string | null;
  assignedUserName: string | null;
  openedAt: string;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  reopenCount: number;
  escalationReason: string | null;
  resolutionSummary: string | null;
  updatedAt: string;
}

export interface CRMServiceCaseEvent {
  id: string;
  workspaceId: string;
  caseId: string;
  eventType: 'created' | 'status_change' | 'assigned' | 'internal_note' | 'customer_update' | 'escalated' | 'resolved' | 'reopened' | 'closed';
  actorUserId: string;
  actorName: string;
  summary: string;
  isInternal: boolean;
  createdAt: string;
}

/* ==================== Assignment Rules, Sales Targets & Source Links (Sections 17–19) ==================== */

export type CRMAssignmentStrategy = 'round_robin' | 'source_based' | 'priority_based' | 'team_based' | 'manual';

export interface CRMAssignmentRule {
  id: string;
  workspaceId: string;
  name: string;
  entityType: 'lead' | 'opportunity' | 'service_case';
  strategy: CRMAssignmentStrategy;
  active: boolean;
  priorityOrder: number;
  matchSourceTypes: string[];
  matchPriorities: string[];
  eligibleUserIds: string[];
  roundRobinCursor: number;
  respectManualOwnerLock: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CRMSalesTargetScope = 'workspace' | 'individual' | 'team';
export type CRMSalesTargetMetric = 'won_deal_value' | 'open_pipeline_value' | 'lead_conversions' | 'completed_activities';

export interface CRMSalesTarget {
  id: string;
  workspaceId: string;
  name: string;
  scope: CRMSalesTargetScope;
  ownerUserId: string | null;
  ownerName: string | null;
  teamLabel: string | null;
  metric: CRMSalesTargetMetric;
  periodLabel: string; // e.g., '2026-Q4' or '2026-11'
  periodStart: string;
  periodEnd: string;
  targetValue: number; // integer Toman for monetary metrics, integer count for count metrics
  active: boolean;
  createdAt: string;
}

export interface CRMSourceLink {
  id: string;
  workspaceId: string;
  crmEntityType: CRMEntityType | 'proposal' | 'service_case';
  crmEntityId: string;
  sourceModule: 'forms' | 'registrations' | 'campaigns' | 'events' | 'competitions' | 'challenges' | 'surveys' | 'finance';
  sourceRecordId: string;
  relationshipLabel: string;
  createdAt: string;
}

/* ==================== CRM Settings, Permissions & Migration Governance (Sections 21–23, 26) ==================== */

export type CRMPermissionKey =
  | 'view_contacts'
  | 'manage_contacts'
  | 'merge_contacts'
  | 'export_crm'
  | 'manage_companies'
  | 'manage_leads'
  | 'convert_leads'
  | 'manage_pipelines'
  | 'manage_opportunities'
  | 'approve_proposals'
  | 'manage_activities'
  | 'manage_service_cases'
  | 'view_reports'
  | 'manage_crm_settings';

export interface CRMPermissionRoleConfig {
  id: string;
  workspaceId: string;
  roleKey: 'organizer' | 'editor' | 'reviewer' | 'judge' | 'participant';
  roleLabelFa: string;
  permissions: Record<CRMPermissionKey, boolean>;
}

export interface CRMDuplicateRuleConfig {
  id: string;
  workspaceId: string;
  entityType: 'contact' | 'company';
  matchEmailExact: boolean;
  matchPhoneExact: boolean;
  matchNameAndCompany: boolean;
  matchWebsiteDomain: boolean;
  neverAutoMergeNameOnly: boolean;
  updatedAt: string;
}

export interface CRMSettingsConfig {
  workspaceId: string;
  defaultCurrencyLabel: string;
  defaultQualificationPassScore: number;
  requireLossReasonOnLost: boolean;
  allowReopenClosedOpportunity: boolean;
  autoAssignNewLeads: boolean;
  enforceManualOwnerLock: boolean;
  proposalDefaultValidityDays: number;
  proposalDefaultTaxPercent: number;
  updatedAt: string;
}

export interface CRMMigrationIssue {
  id: string;
  entityType: string;
  recordId: string;
  severity: 'info' | 'warning';
  message: string;
}

export interface CRMMigrationReport {
  migratedAt: string;
  fromSchemaVersion: number;
  toSchemaVersion: number;
  preservedCounts: {
    contacts: number;
    companies: number;
    leads: number;
    pipelines: number;
    opportunities: number;
    activities: number;
    segments: number;
    formMappings: number;
  };
  backfilledCounts: {
    contactProfiles: number;
    contactMethodsV2: number;
    companyProfiles: number;
    leadExtensions: number;
    opportunityExtensions: number;
  };
  issues: CRMMigrationIssue[];
}

/* ==================== Comprehensive CRM 2.0 Reports Output (Section 20) ==================== */

export interface CrmV2ComprehensiveReport {
  // Customer & Company
  totalActiveContacts: number;
  totalArchivedContacts: number;
  totalActiveCompanies: number;
  contactGrowthByMonth: Array<{ month: string; count: number }>;
  companiesByClassification: Array<{ classification: string; count: number }>;
  customerRetention: {
    activeCustomersCount: number;
    atRiskCustomersCount: number;
    churnedCustomersCount: number;
    retentionRatePercent: number | null;
  };

  // Leads
  totalLeads: number;
  leadsBySource: Array<{ source: string; count: number }>;
  leadsByOwner: Array<{ ownerName: string; total: number; qualified: number; converted: number }>;
  leadsByStatus: Array<{ status: string; count: number }>;
  qualificationRatePercent: number | null;
  leadConversionRatePercent: number | null;

  // Pipeline, Opportunities & Forecast
  openOpportunitiesCount: number;
  openPipelineValueToman: number;
  weightedForecastToman: number;
  wonOpportunitiesCount: number;
  wonDealValueToman: number;
  lostOpportunitiesCount: number;
  lostDealValueToman: number;
  winRatePercent: number | null;
  lossRatePercent: number | null;
  averageDealSizeToman: number | null;
  averageSalesCycleDays: number | null;
  opportunitiesByStage: Array<{
    stageId: string;
    stageName: string;
    pipelineId: string;
    count: number;
    valueToman: number;
    weightedValueToman: number;
    avgAgingDays: number | null;
  }>;
  lossReasonsBreakdown: Array<{ reason: string; count: number; valueToman: number }>;

  // Proposals
  totalProposals: number;
  acceptedProposalsCount: number;
  proposalAcceptanceRatePercent: number | null;
  acceptedProposalTotalToman: number;

  // Authoritative Finance Separation (Read-Only comparison)
  financeRecognizedRevenueToman: number;
  financeCashCollectedToman: number;

  // Salesperson & Activity Performance
  salespersonPerformance: Array<{
    ownerUserId: string;
    ownerName: string;
    leadsCount: number;
    openOppsCount: number;
    weightedPipelineToman: number;
    wonValueToman: number;
    completedActivities: number;
    overdueActivities: number;
  }>;
  activitySummary: {
    total: number;
    completed: number;
    planned: number;
    overdue: number;
    blocked: number;
    completionRatePercent: number | null;
  };

  // Campaign Attribution
  campaignAttribution: Array<{
    campaignId: string;
    campaignName: string;
    contactsCount: number;
    leadsCount: number;
    opportunitiesCount: number;
    wonCount: number;
    wonValueToman: number;
  }>;

  // Customer Service Cases
  serviceCaseSummary: {
    total: number;
    openCount: number;
    escalatedCount: number;
    resolvedCount: number;
    closedCount: number;
    averageOpenAgeDays: number | null;
    averageResolutionDays: number | null;
  };
}

/* ==================== Unified CRM 2.0 Repository Slice (Schema v9) ==================== */

export interface CrmV2Slice extends CrmExtendedSlice {
  crmContactMethodsV2: CRMContactMethodV2[];
  crmContactProfiles: CRMContactProfileExtension[];
  crmCustomerCategories: CRMCustomerCategory[];
  crmContactGroups: CRMContactGroup[];
  crmCompanyRelationships: CRMCompanyRelationship[];
  crmCompanyProfiles: CRMCompanyProfileExtension[];
  crmLeadSources: CRMLeadSourceCatalogItem[];
  crmQualificationCriteria: CRMQualificationCriterion[];
  crmLeadQualificationAssessments: CRMLeadQualificationAssessment[];
  crmLeadExtensions: CRMLeadExtension[];
  crmLossReasons: CRMLossReasonCatalogItem[];
  crmOpportunityStakeholders: CRMOpportunityStakeholder[];
  crmOpportunityExtensions: CRMOpportunityExtension[];
  crmSalesProposals: CRMSalesProposal[];
  crmActivityTypeConfigs: CRMActivityTypeConfig[];
  crmActivityExtensions: CRMActivityExtension[];
  crmServiceCases: CRMServiceCase[];
  crmServiceCaseEvents: CRMServiceCaseEvent[];
  crmAssignmentRules: CRMAssignmentRule[];
  crmSalesTargets: CRMSalesTarget[];
  crmSourceLinks: CRMSourceLink[];
  crmPermissionRoles: CRMPermissionRoleConfig[];
  crmDuplicateRules: CRMDuplicateRuleConfig[];
  crmSettingsConfigs: CRMSettingsConfig[];
  crmMigrationReport: CRMMigrationReport | null;
}

/* ==================== Labels & Dictionaries ==================== */

export const LIFECYCLE_STATUS_LABELS: Record<CRMContactLifecycleStatus, string> = {
  subscriber: 'مشترک اولیه',
  lead: 'سرنخ',
  marketing_qualified: 'تأییدشده بازاریابی (MQL)',
  sales_qualified: 'تأییدشده فروش (SQL)',
  opportunity: 'دارای فرصت فعال',
  customer: 'مشتری فعال',
  evangelist: 'مشتری وفادار / حامی',
  inactive: 'غیرفعال',
};

export const COMPANY_RELATION_LABELS: Record<CRMCompanyRelationKind, string> = {
  parent: 'شرکت مادر (Parent)',
  subsidiary: 'شرکت زیرمجموعه (Subsidiary)',
  partner: 'شریک تجاری (Partner)',
  distributor: 'توزیع‌کننده (Distributor)',
  supplier: 'تأمین‌کننده (Supplier)',
  other: 'سایر ارتباطات',
};

export const PROPOSAL_STATUS_META: Record<
  CRMProposalStatus,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  draft: { label: 'پیش‌نویس', tone: 'neutral' },
  pending_approval: { label: 'در انتظار تأیید داخلی', tone: 'warning' },
  approved: { label: 'تأیید داخلی‌شده', tone: 'info' },
  presented: { label: 'ارائه‌شده به مشتری', tone: 'info' },
  accepted: { label: 'پذیرفته‌شده (ثبت دستی)', tone: 'success' },
  rejected: { label: 'ردشده', tone: 'danger' },
  expired: { label: 'منقضی‌شده', tone: 'neutral' },
  withdrawn: { label: 'انصراف داده‌شده', tone: 'neutral' },
};

export const SERVICE_CASE_STATUS_META: Record<
  CRMServiceCaseStatus,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  new: { label: 'جدید', tone: 'info' },
  open: { label: 'باز / در حال رسیدگی', tone: 'info' },
  waiting_customer: { label: 'در انتظار پاسخ مشتری', tone: 'warning' },
  waiting_internal: { label: 'در انتظار بررسی داخلی', tone: 'warning' },
  escalated: { label: 'ارجاع / تشدیدشده', tone: 'danger' },
  resolved: { label: 'حل‌شده', tone: 'success' },
  closed: { label: 'بسته‌شده', tone: 'neutral' },
  cancelled: { label: 'لغوشده', tone: 'neutral' },
};

export const SERVICE_CASE_TYPE_LABELS: Record<CRMServiceCaseType, string> = {
  inquiry: 'پرسش و استعلام',
  onboarding_help: 'پشتیبانی راه‌اندازی',
  technical_issue: 'مسئله فنی',
  billing_question: 'سوال مالی / پیش‌فاکتور',
  complaint: 'شکایت مشتری',
  renewal_request: 'درخواست تمدید',
  other: 'سایر',
};

export const STAKEHOLDER_INFLUENCE_LABELS: Record<CRMStakeholderInfluence, string> = {
  champion: 'حامی داخلی (Champion)',
  decision_maker: 'تصمیم‌گیرنده نهایی',
  influencer: 'تأثیرگذار فنی/تجاری',
  evaluator: 'ارزیاب',
  blocker: 'مخالف / نیازمند اقناع',
};

export const CRM_PERMISSION_LABELS: Record<CRMPermissionKey, string> = {
  view_contacts: 'مشاهده مخاطبان',
  manage_contacts: 'ایجاد و ویرایش مخاطبان',
  merge_contacts: 'ادغام رکوردهای تکراری',
  export_crm: 'برون‌ریزی داده‌های CRM',
  manage_companies: 'مدیریت شرکت‌ها و حساب‌ها',
  manage_leads: 'مدیریت سرنخ‌ها و صلاحیت‌سنجی',
  convert_leads: 'تبدیل سرنخ به فرصت',
  manage_pipelines: 'مدیریت پایپ‌لاین‌ها و مراحل',
  manage_opportunities: 'مدیریت فرصت‌ها و معاملات',
  approve_proposals: 'تأیید داخلی پیشنهادهای فروش',
  manage_activities: 'مدیریت فعالیت‌ها و پیگیری‌ها',
  manage_service_cases: 'مدیریت پرونده‌های خدمات مشتری',
  view_reports: 'مشاهده گزارش‌ها و پیش‌بینی فروش',
  manage_crm_settings: 'مدیریت تنظیمات و قواعد CRM',
};

export const CRM_OPPORTUNITY_STATUS_LABELS: Record<CRMOpportunityStatus, string> = {
  open: 'باز',
  won: 'برنده‌شده',
  lost: 'ازدست‌رفته',
  cancelled: 'لغوشده',
};
