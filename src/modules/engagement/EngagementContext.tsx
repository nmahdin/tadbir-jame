import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  canJudgeScoreEntry,
  canPromoteWaitlistedRegistration,
  canTransitionCompetitionStatus,
  canTransitionEventStatus,
  canTransitionRegistrationStatus,
  computeCategoryRankings,
  computeChallengeProgress,
  computeProgramCapacity,
  computeWeightedEvaluationScore,
  detectCircularFieldDependencies,
  validateFormSubmission,
} from './rules';
import { createInitialEngagementSeed } from './seedData';
import { createInitialCampaignSeedSlice } from './campaignSeedData';
import { createInitialCrmSeedSlice } from '../crm/seedData';
import { createInitialHrmSeedSlice } from '../hrm/seedData';
import { createInitialWorkflowsSeedSlice } from '../workflows/seedData';
import { createInitialFinanceSeedSlice } from '../finance/seedData';
import { migrateEngagementRepoToV7 } from './v2/migration';
import { migrateRepoToHrmV8 } from '../hrm/v2/migration';
import { migrateRepoToCrmV9 } from '../crm/v2/migration';
import { migrateRepoToProjectsV10 } from '../projects/migration';
import { migrateRepoToCalendarMeetingsV11 } from '../calendar-meetings/migration';
import { migrateRepoToGoalsHabitsV12 } from '../goals-habits/migration';
import { migrateRepoToKnowledgeOpsV13 } from '../knowledge-ops/migration';
import { migrateRepoToChatOpsV14 } from '../chat-ops/migration';
import { migrateRepoToPlatformV15 } from '../platform-core/migration';
import {
  buildRepositoryBackupSnapshot,
  validateRepositoryBackupJson,
} from '../platform-core/engine';
import {
  buildCampaignCompletionSnapshot,
  canTransitionCampaignStatus,
  computeCampaignBudgetSummary,
  computeCampaignDerivedMetrics,
  evaluateDynamicAudienceParticipants,
  getActivityBlockingPredecessors,
  instantiateCampaignFromTemplate,
  isCampaignCodeUnique,
  validateAndDetectCircularDependencies,
  validateCampaignSchedule,
  validateExpenseAmount,
} from './campaignRules';
import type {
  ActivityNotificationRecord,
  AttachmentMeta,
  Audience,
  AudienceMembership,
  AudienceSegmentCondition,
  AudienceSelectionMode,
  AudienceType,
  AttributionOutcomeType,
  Campaign,
  CampaignActivity,
  CampaignActivityDependency,
  CampaignActivityStatus,
  CampaignActivityType,
  CampaignAttribution,
  CampaignAudience,
  CampaignBudget,
  CampaignCommunication,
  CampaignExpense,
  CampaignGoal,
  CampaignGoalMetricKey,
  CampaignGoalStatus,
  CampaignHistoryRecord,
  CampaignMembership,
  CampaignMetricObservation,
  CampaignPriority,
  CampaignResourceLink,
  CampaignResourceType,
  CampaignStatus,
  CampaignTeamRole,
  CampaignTemplate,
  CampaignType,
  ChallengeEvidenceSubmission,
  ChallengeMilestone,
  ChallengeParticipation,
  ChallengeProgressRecord,
  ChallengeRecord,
  CommunicationChannel,
  CompetitionCategory,
  CompetitionEntry,
  CompetitionJudge,
  CompetitionLifecycleStatus,
  CompetitionRecord,
  ConsentPurpose,
  DemoActorRole,
  EngagementRepositoryState,
  EventAttendanceRecord,
  EventLifecycleStatus,
  EventRecord,
  EventSession,
  FormDefinition,
  FormField,
  FormLifecycleStatus,
  FormSubmission,
  JudgeEvaluation,
  Participant,
  ParticipantConsentRecord,
  ParticipantType,
  RegistrationProgram,
  RegistrationRecord,
  RegistrationStatus,
  SurveyDefinition,
  SurveyLifecycleStatus,
  SurveyResponseRecord,
  Team,
} from './types';

const ENGAGEMENT_STORAGE_KEY = 'tadbir_engagement_repo_v1';

export interface MutationOutcome {
  ok: boolean;
  message: string;
  id?: string;
}

function nowIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeRepositoryState(rawObj: unknown): EngagementRepositoryState | null {
  if (!rawObj || typeof rawObj !== 'object') return null;
  const parsed = rawObj as Partial<EngagementRepositoryState>;
  if (
    (parsed.schemaVersion !== 1 &&
      parsed.schemaVersion !== 2 &&
      parsed.schemaVersion !== 3 &&
      parsed.schemaVersion !== 4 &&
      parsed.schemaVersion !== 5 &&
      parsed.schemaVersion !== 6 &&
      parsed.schemaVersion !== 7 &&
      parsed.schemaVersion !== 8 &&
      parsed.schemaVersion !== 9 &&
      parsed.schemaVersion !== 10 &&
      parsed.schemaVersion !== 11 &&
      parsed.schemaVersion !== 12 &&
      parsed.schemaVersion !== 13 &&
      parsed.schemaVersion !== 14 &&
      parsed.schemaVersion !== 15) ||
    !Array.isArray(parsed.forms)
  ) {
    return null;
  }
  const campaignDefaults = createInitialCampaignSeedSlice();
  const crmDefaults = createInitialCrmSeedSlice();
  const hrmDefaults = createInitialHrmSeedSlice();
  const workflowsDefaults = createInitialWorkflowsSeedSlice();
  const financeDefaults = createInitialFinanceSeedSlice();
  const normalizedBase: EngagementRepositoryState = {
    ...(parsed as EngagementRepositoryState),
    schemaVersion: parsed.schemaVersion,
    campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : campaignDefaults.campaigns,
    campaignMemberships: Array.isArray(parsed.campaignMemberships)
      ? parsed.campaignMemberships
      : campaignDefaults.campaignMemberships,
    campaignGoals: Array.isArray(parsed.campaignGoals) ? parsed.campaignGoals : campaignDefaults.campaignGoals,
    audiences: Array.isArray(parsed.audiences) ? parsed.audiences : campaignDefaults.audiences,
    audienceMemberships: Array.isArray(parsed.audienceMemberships)
      ? parsed.audienceMemberships
      : campaignDefaults.audienceMemberships,
    campaignAudiences: Array.isArray(parsed.campaignAudiences)
      ? parsed.campaignAudiences
      : campaignDefaults.campaignAudiences,
    participantConsents: Array.isArray(parsed.participantConsents)
      ? parsed.participantConsents
      : campaignDefaults.participantConsents,
    campaignActivities: Array.isArray(parsed.campaignActivities)
      ? parsed.campaignActivities
      : campaignDefaults.campaignActivities,
    campaignActivityDependencies: Array.isArray(parsed.campaignActivityDependencies)
      ? parsed.campaignActivityDependencies
      : campaignDefaults.campaignActivityDependencies,
    campaignResourceLinks: Array.isArray(parsed.campaignResourceLinks)
      ? parsed.campaignResourceLinks
      : campaignDefaults.campaignResourceLinks,
    campaignCommunications: Array.isArray(parsed.campaignCommunications)
      ? parsed.campaignCommunications
      : campaignDefaults.campaignCommunications,
    campaignBudgets: Array.isArray(parsed.campaignBudgets)
      ? parsed.campaignBudgets
      : campaignDefaults.campaignBudgets,
    campaignExpenses: Array.isArray(parsed.campaignExpenses)
      ? parsed.campaignExpenses
      : campaignDefaults.campaignExpenses,
    campaignMetricObservations: Array.isArray(parsed.campaignMetricObservations)
      ? parsed.campaignMetricObservations
      : campaignDefaults.campaignMetricObservations,
    campaignAttributions: Array.isArray(parsed.campaignAttributions)
      ? parsed.campaignAttributions
      : campaignDefaults.campaignAttributions,
    campaignHistory: Array.isArray(parsed.campaignHistory)
      ? parsed.campaignHistory
      : campaignDefaults.campaignHistory,
    campaignTemplates: Array.isArray(parsed.campaignTemplates)
      ? parsed.campaignTemplates
      : campaignDefaults.campaignTemplates,
    // CRM Module Collections (v3 automatic migration)
    crmContacts: Array.isArray(parsed.crmContacts) ? parsed.crmContacts : crmDefaults.crmContacts,
    crmCompanies: Array.isArray(parsed.crmCompanies) ? parsed.crmCompanies : crmDefaults.crmCompanies,
    crmContactCompanyRelations: Array.isArray(parsed.crmContactCompanyRelations)
      ? parsed.crmContactCompanyRelations
      : crmDefaults.crmContactCompanyRelations,
    crmContactParticipantLinks: Array.isArray(parsed.crmContactParticipantLinks)
      ? parsed.crmContactParticipantLinks
      : crmDefaults.crmContactParticipantLinks,
    crmLeads: Array.isArray(parsed.crmLeads) ? parsed.crmLeads : crmDefaults.crmLeads,
    crmPipelines: Array.isArray(parsed.crmPipelines) ? parsed.crmPipelines : crmDefaults.crmPipelines,
    crmPipelineStages: Array.isArray(parsed.crmPipelineStages)
      ? parsed.crmPipelineStages
      : crmDefaults.crmPipelineStages,
    crmOpportunities: Array.isArray(parsed.crmOpportunities)
      ? parsed.crmOpportunities
      : crmDefaults.crmOpportunities,
    crmStageHistories: Array.isArray(parsed.crmStageHistories)
      ? parsed.crmStageHistories
      : crmDefaults.crmStageHistories,
    crmActivities: Array.isArray(parsed.crmActivities) ? parsed.crmActivities : crmDefaults.crmActivities,
    crmInteractions: Array.isArray(parsed.crmInteractions)
      ? parsed.crmInteractions
      : crmDefaults.crmInteractions,
    crmNotes: Array.isArray(parsed.crmNotes) ? parsed.crmNotes : crmDefaults.crmNotes,
    crmTags: Array.isArray(parsed.crmTags) ? parsed.crmTags : crmDefaults.crmTags,
    crmCustomFieldDefinitions: Array.isArray(parsed.crmCustomFieldDefinitions)
      ? parsed.crmCustomFieldDefinitions
      : crmDefaults.crmCustomFieldDefinitions,
    crmCustomFieldValues: Array.isArray(parsed.crmCustomFieldValues)
      ? parsed.crmCustomFieldValues
      : crmDefaults.crmCustomFieldValues,
    crmSegments: Array.isArray(parsed.crmSegments) ? parsed.crmSegments : crmDefaults.crmSegments,
    crmFormMappings: Array.isArray(parsed.crmFormMappings)
      ? parsed.crmFormMappings
      : crmDefaults.crmFormMappings,
    crmAuditEvents: Array.isArray(parsed.crmAuditEvents)
      ? parsed.crmAuditEvents
      : crmDefaults.crmAuditEvents,
    // HRM Module Collections (v4 automatic migration)
    hrmDepartments: Array.isArray(parsed.hrmDepartments) ? parsed.hrmDepartments : hrmDefaults.hrmDepartments,
    hrmPositions: Array.isArray(parsed.hrmPositions) ? parsed.hrmPositions : hrmDefaults.hrmPositions,
    hrmEmployees: Array.isArray(parsed.hrmEmployees) ? parsed.hrmEmployees : hrmDefaults.hrmEmployees,
    hrmReportingRelationships: Array.isArray(parsed.hrmReportingRelationships)
      ? parsed.hrmReportingRelationships
      : hrmDefaults.hrmReportingRelationships,
    hrmEmploymentHistory: Array.isArray(parsed.hrmEmploymentHistory)
      ? parsed.hrmEmploymentHistory
      : hrmDefaults.hrmEmploymentHistory,
    hrmJobOpenings: Array.isArray(parsed.hrmJobOpenings) ? parsed.hrmJobOpenings : hrmDefaults.hrmJobOpenings,
    hrmCandidates: Array.isArray(parsed.hrmCandidates) ? parsed.hrmCandidates : hrmDefaults.hrmCandidates,
    hrmJobApplications: Array.isArray(parsed.hrmJobApplications)
      ? parsed.hrmJobApplications
      : hrmDefaults.hrmJobApplications,
    hrmOnboardingTemplates: Array.isArray(parsed.hrmOnboardingTemplates)
      ? parsed.hrmOnboardingTemplates
      : hrmDefaults.hrmOnboardingTemplates,
    hrmOnboardingProcesses: Array.isArray(parsed.hrmOnboardingProcesses)
      ? parsed.hrmOnboardingProcesses
      : hrmDefaults.hrmOnboardingProcesses,
    hrmContracts: Array.isArray(parsed.hrmContracts) ? parsed.hrmContracts : hrmDefaults.hrmContracts,
    hrmWorkSchedules: Array.isArray(parsed.hrmWorkSchedules)
      ? parsed.hrmWorkSchedules
      : hrmDefaults.hrmWorkSchedules,
    hrmScheduleAssignments: Array.isArray(parsed.hrmScheduleAssignments)
      ? parsed.hrmScheduleAssignments
      : hrmDefaults.hrmScheduleAssignments,
    hrmAttendanceRecords: Array.isArray(parsed.hrmAttendanceRecords)
      ? parsed.hrmAttendanceRecords
      : hrmDefaults.hrmAttendanceRecords,
    hrmTimesheetEntries: Array.isArray(parsed.hrmTimesheetEntries)
      ? parsed.hrmTimesheetEntries
      : hrmDefaults.hrmTimesheetEntries,
    hrmLeaveTypes: Array.isArray(parsed.hrmLeaveTypes) ? parsed.hrmLeaveTypes : hrmDefaults.hrmLeaveTypes,
    hrmLeaveBalances: Array.isArray(parsed.hrmLeaveBalances)
      ? parsed.hrmLeaveBalances
      : hrmDefaults.hrmLeaveBalances,
    hrmLeaveRequests: Array.isArray(parsed.hrmLeaveRequests)
      ? parsed.hrmLeaveRequests
      : hrmDefaults.hrmLeaveRequests,
    hrmHolidays: Array.isArray(parsed.hrmHolidays) ? parsed.hrmHolidays : hrmDefaults.hrmHolidays,
    hrmAbsences: Array.isArray(parsed.hrmAbsences) ? parsed.hrmAbsences : hrmDefaults.hrmAbsences,
    hrmReviewCycles: Array.isArray(parsed.hrmReviewCycles)
      ? parsed.hrmReviewCycles
      : hrmDefaults.hrmReviewCycles,
    hrmPerformanceReviews: Array.isArray(parsed.hrmPerformanceReviews)
      ? parsed.hrmPerformanceReviews
      : hrmDefaults.hrmPerformanceReviews,
    hrmEmployeeGoals: Array.isArray(parsed.hrmEmployeeGoals)
      ? parsed.hrmEmployeeGoals
      : hrmDefaults.hrmEmployeeGoals,
    hrmSkills: Array.isArray(parsed.hrmSkills) ? parsed.hrmSkills : hrmDefaults.hrmSkills,
    hrmEmployeeSkills: Array.isArray(parsed.hrmEmployeeSkills)
      ? parsed.hrmEmployeeSkills
      : hrmDefaults.hrmEmployeeSkills,
    hrmTrainings: Array.isArray(parsed.hrmTrainings) ? parsed.hrmTrainings : hrmDefaults.hrmTrainings,
    hrmDocuments: Array.isArray(parsed.hrmDocuments) ? parsed.hrmDocuments : hrmDefaults.hrmDocuments,
    hrmRequests: Array.isArray(parsed.hrmRequests) ? parsed.hrmRequests : hrmDefaults.hrmRequests,
    hrmActivityHistory: Array.isArray(parsed.hrmActivityHistory)
      ? parsed.hrmActivityHistory
      : hrmDefaults.hrmActivityHistory,
    // Workflows Module Collections (v5 automatic migration)
    workflowDefinitions: Array.isArray(parsed.workflowDefinitions)
      ? parsed.workflowDefinitions
      : workflowsDefaults.workflowDefinitions,
    workflowVersions: Array.isArray(parsed.workflowVersions)
      ? parsed.workflowVersions
      : workflowsDefaults.workflowVersions,
    workflowTemplates: Array.isArray(parsed.workflowTemplates)
      ? parsed.workflowTemplates
      : workflowsDefaults.workflowTemplates,
    workflowInstances: Array.isArray(parsed.workflowInstances)
      ? parsed.workflowInstances
      : workflowsDefaults.workflowInstances,
    workflowExecutionTokens: Array.isArray(parsed.workflowExecutionTokens)
      ? parsed.workflowExecutionTokens
      : workflowsDefaults.workflowExecutionTokens,
    workflowTasks: Array.isArray(parsed.workflowTasks)
      ? parsed.workflowTasks
      : workflowsDefaults.workflowTasks,
    workflowAssignments: Array.isArray(parsed.workflowAssignments)
      ? parsed.workflowAssignments
      : workflowsDefaults.workflowAssignments,
    workflowApprovals: Array.isArray(parsed.workflowApprovals)
      ? parsed.workflowApprovals
      : workflowsDefaults.workflowApprovals,
    workflowTimers: Array.isArray(parsed.workflowTimers)
      ? parsed.workflowTimers
      : workflowsDefaults.workflowTimers,
    workflowActionExecutions: Array.isArray(parsed.workflowActionExecutions)
      ? parsed.workflowActionExecutions
      : workflowsDefaults.workflowActionExecutions,
    workflowEvents: Array.isArray(parsed.workflowEvents)
      ? parsed.workflowEvents
      : workflowsDefaults.workflowEvents,
    workflowActionInboxItems: Array.isArray(parsed.workflowActionInboxItems)
      ? parsed.workflowActionInboxItems
      : workflowsDefaults.workflowActionInboxItems,
    workflowDemoClockIso:
      typeof parsed.workflowDemoClockIso === 'string' && parsed.workflowDemoClockIso.length > 0
        ? parsed.workflowDemoClockIso
        : workflowsDefaults.workflowDemoClockIso,
    // Unified Finance Module Collections (v6 automatic migration preserving all existing data)
    financeFiscalYears: Array.isArray(parsed.financeFiscalYears)
      ? parsed.financeFiscalYears
      : financeDefaults.financeFiscalYears,
    financePeriods: Array.isArray(parsed.financePeriods)
      ? parsed.financePeriods
      : financeDefaults.financePeriods,
    financeAccounts: Array.isArray(parsed.financeAccounts)
      ? parsed.financeAccounts
      : financeDefaults.financeAccounts,
    financeCategories: Array.isArray(parsed.financeCategories)
      ? parsed.financeCategories
      : financeDefaults.financeCategories,
    financeNumberingRules: Array.isArray(parsed.financeNumberingRules)
      ? parsed.financeNumberingRules
      : financeDefaults.financeNumberingRules,
    financeTaxRules: Array.isArray(parsed.financeTaxRules)
      ? parsed.financeTaxRules
      : financeDefaults.financeTaxRules,
    financeParties: Array.isArray(parsed.financeParties)
      ? parsed.financeParties
      : financeDefaults.financeParties,
    financeCostCenters: Array.isArray(parsed.financeCostCenters)
      ? parsed.financeCostCenters
      : financeDefaults.financeCostCenters,
    financeProjects: Array.isArray(parsed.financeProjects)
      ? parsed.financeProjects
      : financeDefaults.financeProjects,
    financeJournals: Array.isArray(parsed.financeJournals)
      ? parsed.financeJournals
      : financeDefaults.financeJournals,
    financeJournalLines: Array.isArray(parsed.financeJournalLines)
      ? parsed.financeJournalLines
      : financeDefaults.financeJournalLines,
    financeSalesInvoices: Array.isArray(parsed.financeSalesInvoices)
      ? parsed.financeSalesInvoices
      : financeDefaults.financeSalesInvoices,
    financeCustomerReceipts: Array.isArray(parsed.financeCustomerReceipts)
      ? parsed.financeCustomerReceipts
      : financeDefaults.financeCustomerReceipts,
    financeReceivableAllocations: Array.isArray(parsed.financeReceivableAllocations)
      ? parsed.financeReceivableAllocations
      : financeDefaults.financeReceivableAllocations,
    financeSalesCreditNotes: Array.isArray(parsed.financeSalesCreditNotes)
      ? parsed.financeSalesCreditNotes
      : financeDefaults.financeSalesCreditNotes,
    financePurchaseInvoices: Array.isArray(parsed.financePurchaseInvoices)
      ? parsed.financePurchaseInvoices
      : financeDefaults.financePurchaseInvoices,
    financeSupplierPayments: Array.isArray(parsed.financeSupplierPayments)
      ? parsed.financeSupplierPayments
      : financeDefaults.financeSupplierPayments,
    financePayableAllocations: Array.isArray(parsed.financePayableAllocations)
      ? parsed.financePayableAllocations
      : financeDefaults.financePayableAllocations,
    financeSupplierCreditNotes: Array.isArray(parsed.financeSupplierCreditNotes)
      ? parsed.financeSupplierCreditNotes
      : financeDefaults.financeSupplierCreditNotes,
    financeTreasuryAccounts: Array.isArray(parsed.financeTreasuryAccounts)
      ? parsed.financeTreasuryAccounts
      : financeDefaults.financeTreasuryAccounts,
    financeTreasuryTransactions: Array.isArray(parsed.financeTreasuryTransactions)
      ? parsed.financeTreasuryTransactions
      : financeDefaults.financeTreasuryTransactions,
    financeTreasuryTransfers: Array.isArray(parsed.financeTreasuryTransfers)
      ? parsed.financeTreasuryTransfers
      : financeDefaults.financeTreasuryTransfers,
    financeReconciliations: Array.isArray(parsed.financeReconciliations)
      ? parsed.financeReconciliations
      : financeDefaults.financeReconciliations,
    financeBudgets: Array.isArray(parsed.financeBudgets)
      ? parsed.financeBudgets
      : financeDefaults.financeBudgets,
    financeBudgetLines: Array.isArray(parsed.financeBudgetLines)
      ? parsed.financeBudgetLines
      : financeDefaults.financeBudgetLines,
    financeCommitments: Array.isArray(parsed.financeCommitments)
      ? parsed.financeCommitments
      : financeDefaults.financeCommitments,
    financeIncomeRecords: Array.isArray(parsed.financeIncomeRecords)
      ? parsed.financeIncomeRecords
      : financeDefaults.financeIncomeRecords,
    financeExpenseRecords: Array.isArray(parsed.financeExpenseRecords)
      ? parsed.financeExpenseRecords
      : financeDefaults.financeExpenseRecords,
    financeRecurringRules: Array.isArray(parsed.financeRecurringRules)
      ? parsed.financeRecurringRules
      : financeDefaults.financeRecurringRules,
    financeSourceLinks: Array.isArray(parsed.financeSourceLinks)
      ? parsed.financeSourceLinks
      : financeDefaults.financeSourceLinks,
    financeAuditEvents: Array.isArray(parsed.financeAuditEvents)
      ? parsed.financeAuditEvents
      : financeDefaults.financeAuditEvents,
    financeRolePolicies: Array.isArray(parsed.financeRolePolicies)
      ? parsed.financeRolePolicies
      : financeDefaults.financeRolePolicies,
    financeLegacyOperationalRecords: Array.isArray(parsed.financeLegacyOperationalRecords)
      ? parsed.financeLegacyOperationalRecords
      : financeDefaults.financeLegacyOperationalRecords,
    financeMigrationMeta:
      parsed.financeMigrationMeta !== undefined
        ? parsed.financeMigrationMeta
        : financeDefaults.financeMigrationMeta,
    financeDemoClockDate:
      typeof parsed.financeDemoClockDate === 'string' && parsed.financeDemoClockDate.length > 0
        ? parsed.financeDemoClockDate
        : financeDefaults.financeDemoClockDate,
  };
  const v7Repo = migrateEngagementRepoToV7(normalizedBase);
  const v8Repo = migrateRepoToHrmV8(v7Repo);
  const v9Repo = migrateRepoToCrmV9(v8Repo);
  const v10Repo = migrateRepoToProjectsV10(v9Repo);
  const v11Repo = migrateRepoToCalendarMeetingsV11(v10Repo);
  const v12Repo = migrateRepoToGoalsHabitsV12(v11Repo);
  const v13Repo = migrateRepoToKnowledgeOpsV13(v12Repo);
  const v14Repo = migrateRepoToChatOpsV14(v13Repo);
  return migrateRepoToPlatformV15(v14Repo);
}

interface RepositoryLoadOutcome {
  repo: EngagementRepositoryState;
  recoveryNotice: string | null;
}

function loadRepositoryWithRecovery(): RepositoryLoadOutcome {
  try {
    const raw = window.localStorage.getItem(ENGAGEMENT_STORAGE_KEY);
    if (raw) {
      const normalized = normalizeRepositoryState(JSON.parse(raw));
      if (normalized) return { repo: normalized, recoveryNotice: null };
      // Preserve corrupted raw snapshot under recovery key before falling back cleanly
      try {
        window.localStorage.setItem(`${ENGAGEMENT_STORAGE_KEY}_corrupt_backup`, raw);
      } catch {
        // ignore quota errors
      }
      return {
        repo: createInitialEngagementSeed(),
        recoveryNotice:
          'ساختار ذخیره‌سازی محلی قبلی ناسازگار تشخیص داده شد؛ نسخه آسیب‌دیده در کلید پشتیبان اضطراری حفظ و مخزن سالم نسخه ۱۵ بارگذاری شد.',
      };
    }
  } catch {
    return {
      repo: createInitialEngagementSeed(),
      recoveryNotice:
        'خطا در خواندن JSON محلی رخ داد؛ مخزن استاندارد نسخه ۱۵ به‌صورت ایمن بارگذاری شد. می‌توانید از کنسول یکپارچگی فایل پشتیبان خود را بازیابی کنید.',
    };
  }
  return { repo: createInitialEngagementSeed(), recoveryNotice: null };
}

interface EngagementContextValue {
  repo: EngagementRepositoryState;
  updateRepo: React.Dispatch<React.SetStateAction<EngagementRepositoryState>>;
  activeWorkspaceId: string;
  demoRole: DemoActorRole;
  setDemoRole: (role: DemoActorRole) => void;
  canManageRole: boolean;
  canReviewRole: boolean;
  canJudgeRole: boolean;

  // Workspace-scoped collections
  wsForms: FormDefinition[];
  wsSubmissions: FormSubmission[];
  wsPrograms: RegistrationProgram[];
  wsRegistrations: RegistrationRecord[];
  wsSurveys: SurveyDefinition[];
  wsSurveyResponses: SurveyResponseRecord[];
  wsEvents: EventRecord[];
  wsAttendances: EventAttendanceRecord[];
  wsCompetitions: CompetitionRecord[];
  wsEntries: CompetitionEntry[];
  wsEvaluations: JudgeEvaluation[];
  wsChallenges: ChallengeRecord[];
  wsParticipations: ChallengeParticipation[];
  wsProgressRecords: ChallengeProgressRecord[];
  wsEvidences: ChallengeEvidenceSubmission[];
  wsTeams: Team[];
  wsActivities: ActivityNotificationRecord[];
  wsCampaigns: Campaign[];
  wsCampaignMemberships: CampaignMembership[];
  wsCampaignGoals: CampaignGoal[];
  wsAudiences: Audience[];
  wsAudienceMemberships: AudienceMembership[];
  wsCampaignAudiences: CampaignAudience[];
  wsParticipantConsents: ParticipantConsentRecord[];
  wsCampaignActivities: CampaignActivity[];
  wsCampaignActivityDependencies: CampaignActivityDependency[];
  wsCampaignResourceLinks: CampaignResourceLink[];
  wsCampaignCommunications: CampaignCommunication[];
  wsCampaignBudgets: CampaignBudget[];
  wsCampaignExpenses: CampaignExpense[];
  wsCampaignMetricObservations: CampaignMetricObservation[];
  wsCampaignAttributions: CampaignAttribution[];
  wsCampaignHistory: CampaignHistoryRecord[];
  wsCampaignTemplates: CampaignTemplate[];

  // Shared Participants & Teams
  upsertParticipant: (params: {
    fullName: string;
    email: string;
    phone: string;
    type?: ParticipantType;
    organizationLabel?: string;
    notes?: string;
    tadbirUserId?: string | null;
  }) => Participant;
  createTeam: (params: {
    name: string;
    leaderParticipantId: string;
    memberParticipantIds: string[];
    maxMembers: number;
    targetType: 'competition' | 'challenge';
    targetId: string;
  }) => MutationOutcome;
  updateTeamMembers: (teamId: string, memberParticipantIds: string[], leaderParticipantId?: string) => MutationOutcome;

  // Forms CRUD, Versioning & Submissions
  createForm: (params: {
    title: string;
    description: string;
    category: string;
    purpose: FormDefinition['purpose'];
    fields?: FormField[];
  }) => MutationOutcome;
  duplicateForm: (formId: string) => MutationOutcome;
  updateFormMeta: (formId: string, patch: Partial<Pick<FormDefinition, 'title' | 'description' | 'category' | 'status' | 'openAt' | 'closeAt' | 'submissionsEnabled' | 'preventDuplicateByParticipant' | 'allowSubmissionEdit' | 'allowWithdrawal'>>) => MutationOutcome;
  publishNewFormVersion: (formId: string, fields: FormField[], changeNote: string) => MutationOutcome;
  submitFormResponse: (params: {
    formId: string;
    participantId: string | null;
    answers: Record<string, unknown>;
    attachments?: AttachmentMeta[];
    status: 'draft' | 'submitted';
    relatedTargetType?: FormSubmission['relatedTargetType'];
    relatedTargetId?: string;
  }) => MutationOutcome;
  reviewFormSubmission: (submissionId: string, decision: 'approved' | 'rejected', note?: string) => MutationOutcome;
  withdrawFormSubmission: (submissionId: string) => MutationOutcome;

  // Shared Registration System
  createRegistrationProgram: (params: Omit<RegistrationProgram, 'id' | 'workspaceId'>) => MutationOutcome;
  registerParticipant: (params: {
    programId: string;
    participantId: string;
    teamId?: string;
    categoryId?: string;
    answers?: Record<string, unknown>;
    attachments?: AttachmentMeta[];
  }) => MutationOutcome;
  transitionRegistration: (params: {
    registrationId: string;
    toStatus: RegistrationStatus;
    reason?: string;
    explicitReconsideration?: boolean;
  }) => MutationOutcome;
  promoteWaitlistedRegistration: (registrationId: string) => MutationOutcome;

  // Surveys
  createSurvey: (params: {
    title: string;
    description: string;
    audienceType: SurveyDefinition['audienceType'];
    anonymous: boolean;
    allowMultipleResponses: boolean;
    allowDraft: boolean;
    allowWithdrawal: boolean;
    linkedTargetType?: SurveyDefinition['linkedTargetType'];
    linkedTargetId?: string;
    linkedSessionId?: string;
    invitedParticipantIds: string[];
    fields?: FormField[];
    existingFormId?: string;
  }) => MutationOutcome;
  duplicateSurvey: (surveyId: string) => MutationOutcome;
  updateSurveyStatus: (surveyId: string, status: SurveyLifecycleStatus) => MutationOutcome;
  submitSurveyResponse: (params: {
    surveyId: string;
    participantId: string | null;
    answers: Record<string, unknown>;
    status: 'draft' | 'submitted';
  }) => MutationOutcome;

  // Events
  createEvent: (params: {
    title: string;
    description: string;
    category: string;
    format: EventRecord['format'];
    location: string;
    startAt: string;
    endAt: string;
    capacity: number;
    participationRequirements: string;
    formId?: string;
    waitlistEnabled?: boolean;
    approvalPolicy?: 'auto' | 'manual';
  }) => MutationOutcome;
  duplicateEvent: (eventId: string) => MutationOutcome;
  updateEventStatus: (eventId: string, status: EventLifecycleStatus) => MutationOutcome;
  updateEventRegistrationState: (eventId: string, registrationState: EventRecord['registrationState']) => MutationOutcome;
  addEventSession: (eventId: string, session: Omit<EventSession, 'id' | 'eventId'>) => MutationOutcome;
  recordEventAttendance: (params: {
    eventId: string;
    sessionId: string | null;
    participantId: string;
    status: EventAttendanceRecord['status'];
    note?: string;
  }) => MutationOutcome;
  linkSurveyToEvent: (eventId: string, surveyId: string) => MutationOutcome;

  // Competitions
  createCompetition: (params: {
    title: string;
    description: string;
    eligibilityCriteria: string;
    participationType: CompetitionRecord['participationType'];
    rulesText: string;
    submissionOpenAt: string;
    submissionCloseAt: string;
    judgingOpenAt: string;
    judgingCloseAt: string;
    allowMultiCategory: boolean;
    categoryName: string;
    formId?: string;
  }) => MutationOutcome;
  duplicateCompetition: (competitionId: string) => MutationOutcome;
  updateCompetitionStatus: (competitionId: string, status: CompetitionLifecycleStatus) => MutationOutcome;
  addCompetitionCategory: (competitionId: string, category: Omit<CompetitionCategory, 'id'>) => MutationOutcome;
  addCompetitionJudge: (competitionId: string, judge: Omit<CompetitionJudge, 'id'>) => MutationOutcome;
  assignEntriesToJudge: (competitionId: string, judgeId: string, entryIds: string[]) => MutationOutcome;
  submitCompetitionEntry: (params: {
    competitionId: string;
    categoryId: string;
    registrationId: string;
    title: string;
    summary: string;
    attachments?: AttachmentMeta[];
    status: 'draft' | 'submitted';
  }) => MutationOutcome;
  withdrawCompetitionEntry: (entryId: string) => MutationOutcome;
  recordJudgeEvaluation: (params: {
    competitionId: string;
    entryId: string;
    judgeId: string;
    scoresByCriterion: Record<string, number>;
    writtenFeedback: string;
    submittedFinal: boolean;
  }) => MutationOutcome;
  adjustEntryScore: (entryId: string, delta: number, reason: string) => MutationOutcome;
  publishCompetitionResults: (competitionId: string) => MutationOutcome;

  // Challenges
  createChallenge: (params: {
    title: string;
    description: string;
    objectives: string;
    startAt: string;
    endAt: string;
    eligibility: string;
    participationMode: ChallengeRecord['participationMode'];
    registrationRequired: boolean;
    progressMode: ChallengeRecord['progressMode'];
    targetQuantity: number;
    quantityUnit: string;
    completionThresholdPercent: number;
    evidenceRequirements: string;
    rewardLabel: string;
    rankingEnabled: boolean;
    milestones: Array<Omit<ChallengeMilestone, 'id'>>;
  }) => MutationOutcome;
  joinChallenge: (params: {
    challengeId: string;
    participantId: string;
    teamId?: string;
    registrationId?: string;
  }) => MutationOutcome;
  recordChallengeProgress: (params: {
    participationId: string;
    milestoneId: string | null;
    valueDelta: number;
    note: string;
  }) => MutationOutcome;
  submitChallengeEvidence: (params: {
    participationId: string;
    milestoneId: string;
    summary: string;
    fileName: string;
    sizeKb: number;
  }) => MutationOutcome;
  reviewChallengeEvidence: (evidenceId: string, decision: 'approved' | 'rejected', note?: string) => MutationOutcome;
  withdrawChallengeParticipation: (participationId: string) => MutationOutcome;

  // Campaigns Module Operations
  createCampaign: (params: {
    name: string;
    code: string;
    description: string;
    campaignType: CampaignType;
    objective: string;
    priority: CampaignPriority;
    startAt: string;
    endAt: string;
    plannedBudgetToman: number;
    tags?: string[];
  }) => MutationOutcome;
  updateCampaign: (
    campaignId: string,
    patch: Partial<
      Pick<
        Campaign,
        'name' | 'description' | 'objective' | 'priority' | 'startAt' | 'endAt' | 'plannedBudgetToman' | 'tags'
      >
    >
  ) => MutationOutcome;
  transitionCampaignStatus: (
    campaignId: string,
    toStatus: CampaignStatus,
    completionNotes?: string
  ) => MutationOutcome;
  createCampaignGoal: (params: {
    campaignId: string;
    name: string;
    metricKey: CampaignGoalMetricKey;
    targetValue: number;
    unit: string;
    measurementSource: 'auto_linked' | 'manual';
  }) => MutationOutcome;
  updateCampaignGoalStatus: (goalId: string, status: CampaignGoalStatus) => MutationOutcome;
  recordManualGoalObservation: (params: {
    campaignId: string;
    goalId: string;
    observedValue: number;
    note?: string;
  }) => MutationOutcome;
  createAudience: (params: {
    name: string;
    description: string;
    audienceType: AudienceType;
    selectionMode: AudienceSelectionMode;
    segmentLogic?: 'AND' | 'OR';
    segmentConditions?: AudienceSegmentCondition[];
    requireMarketingConsent?: boolean;
    initialParticipantIds?: string[];
  }) => MutationOutcome;
  addAudienceMember: (audienceId: string, participantId: string) => MutationOutcome;
  removeAudienceMember: (membershipId: string) => MutationOutcome;
  refreshDynamicAudience: (audienceId: string) => MutationOutcome;
  attachAudienceToCampaign: (params: {
    campaignId: string;
    audienceId: string;
    associationType: CampaignAudience['associationType'];
  }) => MutationOutcome;
  detachAudienceFromCampaign: (campaignAudienceId: string) => MutationOutcome;
  upsertParticipantConsent: (params: {
    participantId: string;
    purpose: ConsentPurpose;
    status: 'opted_in' | 'opted_out';
    channelPreferences: CommunicationChannel[];
  }) => MutationOutcome;
  createCampaignActivity: (params: {
    campaignId: string;
    title: string;
    description: string;
    activityType: CampaignActivityType;
    scheduledAt: string;
    assignedUserName?: string;
    relatedEntityType?: CampaignResourceType | null;
    relatedEntityId?: string | null;
    scheduleExceptionApproved?: boolean;
  }) => MutationOutcome;
  updateCampaignActivityStatus: (
    activityId: string,
    toStatus: CampaignActivityStatus,
    completionNotes?: string
  ) => MutationOutcome;
  addCampaignActivityDependency: (params: {
    campaignId: string;
    predecessorActivityId: string;
    successorActivityId: string;
    dependencyType: CampaignActivityDependency['dependencyType'];
  }) => MutationOutcome;
  removeCampaignActivityDependency: (dependencyId: string) => MutationOutcome;
  linkCampaignResource: (params: {
    campaignId: string;
    resourceType: CampaignResourceType;
    resourceId: string;
    relationshipType: CampaignResourceLink['relationshipType'];
    customTitle?: string;
  }) => MutationOutcome;
  unlinkCampaignResource: (linkId: string) => MutationOutcome;
  createCampaignCommunication: (params: {
    campaignId: string;
    title: string;
    messageDraft: string;
    purpose: string;
    audienceId: string | null;
    channel: CommunicationChannel;
    scheduledAt: string;
    relatedActivityId?: string | null;
  }) => MutationOutcome;
  updateCommunicationApproval: (
    communicationId: string,
    approvalStatus: CampaignCommunication['approvalStatus']
  ) => MutationOutcome;
  markCommunicationSimulatedSent: (communicationId: string) => MutationOutcome;
  markCommunicationManualCompleted: (communicationId: string) => MutationOutcome;
  updateCampaignBudget: (params: {
    campaignId: string;
    plannedAmountToman: number;
    approvedAmountToman: number | null;
    status: CampaignBudget['status'];
  }) => MutationOutcome;
  recordCampaignExpense: (params: {
    campaignId: string;
    category: string;
    description: string;
    amountToman: number;
    isAdjustmentReversal?: boolean;
    incurredAt: string;
    relatedActivityId?: string | null;
  }) => MutationOutcome;
  updateCampaignExpenseStatus: (
    expenseId: string,
    status: CampaignExpense['status']
  ) => MutationOutcome;
  recordCampaignAttribution: (params: {
    campaignId: string;
    outcomeType: AttributionOutcomeType;
    outcomeId: string;
    participantId: string | null;
    attributionRule: string;
  }) => MutationOutcome;
  addCampaignMember: (params: {
    campaignId: string;
    userId: string;
    userName: string;
    role: CampaignTeamRole;
  }) => MutationOutcome;
  removeCampaignMember: (membershipId: string) => MutationOutcome;
  createTemplateFromCampaign: (campaignId: string, templateName: string) => MutationOutcome;
  createCampaignFromTemplate: (params: {
    templateId: string;
    name: string;
    code: string;
    startAt: string;
    endAt: string;
    plannedBudgetToman: number;
  }) => MutationOutcome;
  archiveCampaignTemplate: (templateId: string) => MutationOutcome;

  // Storage utilities
  lastRecoveryNotice: string | null;
  dismissRecoveryNotice: () => void;
  exportRepositoryJson: () => string;
  exportRepositoryBackup: () => string;
  importRepositoryJson: (jsonText: string) => MutationOutcome;
  restoreRepositoryFromBackup: (jsonText: string) => MutationOutcome;
  resetDemoRepository: () => void;
}

const EngagementContext = createContext<EngagementContextValue | null>(null);

export const EngagementProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { activeWorkspace, user, pushToast } = useTadbir();
  const initialLoad = useMemo(() => loadRepositoryWithRecovery(), []);
  const [repo, setRepo] = useState<EngagementRepositoryState>(initialLoad.repo);
  const [lastRecoveryNotice, setLastRecoveryNotice] = useState<string | null>(initialLoad.recoveryNotice);
  const [demoRole, setDemoRole] = useState<DemoActorRole>('organizer');

  const activeWorkspaceId = activeWorkspace.id;

  useEffect(() => {
    try {
      window.localStorage.setItem(ENGAGEMENT_STORAGE_KEY, JSON.stringify(repo));
    } catch {
      // ignore quota errors
    }
  }, [repo]);

  const canManageRole = demoRole === 'organizer' || demoRole === 'editor';
  const canReviewRole = demoRole === 'organizer' || demoRole === 'reviewer';
  const canJudgeRole = demoRole === 'organizer' || demoRole === 'judge';

  const appendActivity = useCallback(
    (
      state: EngagementRepositoryState,
      entry: Omit<ActivityNotificationRecord, 'id' | 'workspaceId' | 'createdAt' | 'actorName'> & {
        workspaceId?: string;
        actorName?: string;
      }
    ): ActivityNotificationRecord[] => {
      const nextItem: ActivityNotificationRecord = {
        id: makeId('act'),
        workspaceId: entry.workspaceId ?? activeWorkspaceId,
        module: entry.module,
        entityId: entry.entityId,
        title: entry.title,
        detail: entry.detail,
        actorName: entry.actorName ?? user.fullName,
        severity: entry.severity,
        createdAt: nowIsoDate(),
      };
      return [nextItem, ...state.activityRecords].slice(0, 120);
    },
    [activeWorkspaceId, user.fullName]
  );

  /* ---------- Shared Participants & Teams ---------- */

  const upsertParticipant = useCallback(
    (params: {
      fullName: string;
      email: string;
      phone: string;
      type?: ParticipantType;
      organizationLabel?: string;
      notes?: string;
      tadbirUserId?: string | null;
    }): Participant => {
      const cleanEmail = params.email.trim().toLowerCase();
      const existing = repo.participants.find(
        (p) => p.email.trim().toLowerCase() === cleanEmail && cleanEmail.length > 0
      );
      if (existing) {
        const updated: Participant = {
          ...existing,
          fullName: params.fullName.trim() || existing.fullName,
          phone: params.phone.trim() || existing.phone,
          organizationLabel: params.organizationLabel ?? existing.organizationLabel,
        };
        setRepo((prev) => ({
          ...prev,
          participants: prev.participants.map((p) => (p.id === existing.id ? updated : p)),
        }));
        return updated;
      }

      const created: Participant = {
        id: makeId('part'),
        tadbirUserId: params.tadbirUserId ?? null,
        type: params.type ?? 'individual',
        fullName: params.fullName.trim(),
        email: cleanEmail,
        phone: params.phone.trim(),
        organizationLabel: params.organizationLabel?.trim(),
        notes: params.notes?.trim() || 'شرکت‌کننده خارجی (بدون ایجاد حساب کاربری تدبیر)',
        createdAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        participants: [created, ...prev.participants],
      }));
      return created;
    },
    [repo.participants]
  );

  const createTeam = useCallback(
    (params: {
      name: string;
      leaderParticipantId: string;
      memberParticipantIds: string[];
      maxMembers: number;
      targetType: 'competition' | 'challenge';
      targetId: string;
    }): MutationOutcome => {
      const cleanName = params.name.trim();
      if (cleanName.length < 2) {
        return { ok: false, message: 'نام تیم باید حداقل ۲ کاراکتر باشد.' };
      }
      const uniqueMembers = Array.from(
        new Set([params.leaderParticipantId, ...params.memberParticipantIds])
      );
      if (uniqueMembers.length > params.maxMembers) {
        return {
          ok: false,
          message: `تعداد اعضای تیم از سقف مجاز (${params.maxMembers} نفر) بیشتر است.`,
        };
      }
      const id = makeId('team');
      const team: Team = {
        id,
        workspaceId: activeWorkspaceId,
        name: cleanName,
        leaderParticipantId: params.leaderParticipantId,
        memberParticipantIds: uniqueMembers,
        maxMembers: params.maxMembers,
        targetType: params.targetType,
        targetId: params.targetId,
        status: 'active',
        createdAt: nowIsoDate(),
      };
      setRepo((prev) => ({
        ...prev,
        teams: [team, ...prev.teams],
        activityRecords: appendActivity(prev, {
          module: params.targetType === 'competition' ? 'competitions' : 'challenges',
          entityId: id,
          title: `ایجاد تیم «${cleanName}»`,
          detail: 'عضویت در تیم مستقل از عضویت سازمان و فضای کاری ثبت شد.',
          severity: 'success',
        }),
      }));
      pushToast({ tone: 'success', title: 'تیم ایجاد شد', description: `تیم «${cleanName}» با ${uniqueMembers.length} عضو ثبت شد.` });
      return { ok: true, message: 'تیم ایجاد شد.', id };
    },
    [activeWorkspaceId, appendActivity, pushToast]
  );

  const updateTeamMembers = useCallback(
    (teamId: string, memberParticipantIds: string[], leaderParticipantId?: string): MutationOutcome => {
      const target = repo.teams.find((t) => t.id === teamId);
      if (!target) return { ok: false, message: 'تیم یافت نشد.' };
      const leader = leaderParticipantId ?? target.leaderParticipantId;
      const members = Array.from(new Set([leader, ...memberParticipantIds]));
      if (members.length > target.maxMembers) {
        return { ok: false, message: `حداکثر اعضای مجاز این تیم ${target.maxMembers} نفر است.` };
      }
      setRepo((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === teamId ? { ...t, leaderParticipantId: leader, memberParticipantIds: members } : t
        ),
      }));
      pushToast({ tone: 'success', title: 'اعضای تیم بروزرسانی شد' });
      return { ok: true, message: 'اعضای تیم ذخیره شد.' };
    },
    [repo.teams, pushToast]
  );

  /* ---------- Forms Module ---------- */

  const createForm = useCallback(
    (params: {
      title: string;
      description: string;
      category: string;
      purpose: FormDefinition['purpose'];
      fields?: FormField[];
    }): MutationOutcome => {
      if (!canManageRole) {
        return { ok: false, message: 'نقش فعلی شما مجوز ساخت فرم را ندارد.' };
      }
      const cleanTitle = params.title.trim();
      if (cleanTitle.length < 3) {
        return { ok: false, message: 'عنوان فرم باید حداقل ۳ کاراکتر باشد.' };
      }
      const formId = makeId('form');
      const verId = makeId('fv');
      const initialFields: FormField[] =
        params.fields && params.fields.length > 0
          ? params.fields
          : [
              {
                id: 'fld_name',
                label: 'نام و نام خانوادگی',
                type: 'short_text',
                required: true,
                placeholder: 'نام کامل',
                order: 1,
                includeInExport: true,
              },
              {
                id: 'fld_email',
                label: 'ایمیل',
                type: 'email',
                required: true,
                placeholder: 'name@example.ir',
                order: 2,
                includeInExport: true,
              },
              {
                id: 'fld_consent',
                label: 'صحت اطلاعات واردشده را تأیید می‌کنم',
                type: 'consent',
                required: true,
                order: 3,
                includeInExport: true,
              },
            ];

      const form: FormDefinition = {
        id: formId,
        workspaceId: activeWorkspaceId,
        title: cleanTitle,
        description: params.description.trim(),
        category: params.category.trim() || 'عمومی',
        ownerName: user.fullName,
        purpose: params.purpose,
        status: 'published',
        openAt: nowIsoDate(),
        closeAt: null,
        submissionsEnabled: true,
        preventDuplicateByParticipant: false,
        allowSubmissionEdit: true,
        allowWithdrawal: true,
        currentVersionId: verId,
        createdAt: nowIsoDate(),
        updatedAt: nowIsoDate(),
        versions: [
          {
            id: verId,
            formId,
            versionNumber: 1,
            status: 'published',
            fields: initialFields,
            crossFieldRules: [],
            publishedAt: nowIsoDate(),
            changeNote: 'نسخه اولیه منتشرشده',
          },
        ],
      };

      setRepo((prev) => ({
        ...prev,
        forms: [form, ...prev.forms],
        activityRecords: appendActivity(prev, {
          module: 'forms',
          entityId: formId,
          title: `ایجاد فرم «${cleanTitle}»`,
          detail: 'نسخه v1 فرم ایجاد و منتشر شد.',
          severity: 'success',
        }),
      }));
      pushToast({ tone: 'success', title: 'فرم جدید ساخته شد', description: cleanTitle });
      return { ok: true, message: 'فرم جدید ایجاد شد.', id: formId };
    },
    [activeWorkspaceId, canManageRole, user.fullName, appendActivity, pushToast]
  );

  const duplicateForm = useCallback(
    (formId: string): MutationOutcome => {
      const src = repo.forms.find((f) => f.id === formId);
      if (!src) return { ok: false, message: 'فرم مورد نظر یافت نشد.' };
      const curVer = src.versions.find((v) => v.id === src.currentVersionId) ?? src.versions[0];
      return createForm({
        title: `${src.title} (کپی)`,
        description: src.description,
        category: src.category,
        purpose: src.purpose,
        fields: curVer.fields.map((f) => ({ ...f })),
      });
    },
    [repo.forms, createForm]
  );

  const updateFormMeta = useCallback(
    (
      formId: string,
      patch: Partial<
        Pick<
          FormDefinition,
          | 'title'
          | 'description'
          | 'category'
          | 'status'
          | 'openAt'
          | 'closeAt'
          | 'submissionsEnabled'
          | 'preventDuplicateByParticipant'
          | 'allowSubmissionEdit'
          | 'allowWithdrawal'
        >
      >
    ): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'نقش فعلی شما مجوز ویرایش فرم را ندارد.' };
      setRepo((prev) => ({
        ...prev,
        forms: prev.forms.map((f) =>
          f.id === formId ? { ...f, ...patch, updatedAt: nowIsoDate() } : f
        ),
      }));
      pushToast({ tone: 'success', title: 'تنظیمات فرم ذخیره شد' });
      return { ok: true, message: 'تنظیمات فرم به‌روزرسانی شد.' };
    },
    [canManageRole, pushToast]
  );

  const publishNewFormVersion = useCallback(
    (formId: string, fields: FormField[], changeNote: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز انتشار نسخه جدید را ندارید.' };
      const circular = detectCircularFieldDependencies(fields);
      if (circular.length > 0) {
        const msg = `وابستگی حلقوی بین فیلدها شناسایی شد (${circular.join(', ')}). لطفاً شروط را اصلاح کنید.`;
        pushToast({ tone: 'warning', title: 'خطا در منطق شرطی فرم', description: msg });
        return { ok: false, message: msg };
      }
      const target = repo.forms.find((f) => f.id === formId);
      if (!target) return { ok: false, message: 'فرم یافت نشد.' };

      const nextVerNum = Math.max(...target.versions.map((v) => v.versionNumber), 0) + 1;
      const newVerId = makeId('fv');

      setRepo((prev) => ({
        ...prev,
        forms: prev.forms.map((f) => {
          if (f.id !== formId) return f;
          const archivedOld = f.versions.map((v) =>
            v.status === 'published' ? { ...v, status: 'superseded' as const } : v
          );
          return {
            ...f,
            status: 'published',
            currentVersionId: newVerId,
            updatedAt: nowIsoDate(),
            versions: [
              ...archivedOld,
              {
                id: newVerId,
                formId,
                versionNumber: nextVerNum,
                status: 'published',
                fields: fields.map((fld, idx) => ({ ...fld, order: idx + 1 })),
                crossFieldRules:
                  f.versions.find((v) => v.id === f.currentVersionId)?.crossFieldRules ?? [],
                publishedAt: nowIsoDate(),
                changeNote: changeNote.trim() || `انتشار نسخه ${nextVerNum}`,
              },
            ],
          };
        }),
        activityRecords: appendActivity(prev, {
          module: 'forms',
          entityId: formId,
          title: `انتشار نسخه v${nextVerNum} برای «${target.title}»`,
          detail: 'پاسخ‌های ثبت‌شده روی نسخه‌های قبلی بدون تغییر و قابل تفسیر باقی ماندند.',
          severity: 'success',
        }),
      }));

      pushToast({
        tone: 'success',
        title: `نسخه v${nextVerNum} منتشر شد`,
        description: 'ساختار نسخه‌های قبلی برای پاسخ‌های تاریخی حفظ شد.',
      });
      return { ok: true, message: `نسخه v${nextVerNum} منتشر شد.`, id: newVerId };
    },
    [canManageRole, repo.forms, appendActivity, pushToast]
  );

  const submitFormResponse = useCallback(
    (params: {
      formId: string;
      participantId: string | null;
      answers: Record<string, unknown>;
      attachments?: AttachmentMeta[];
      status: 'draft' | 'submitted';
      relatedTargetType?: FormSubmission['relatedTargetType'];
      relatedTargetId?: string;
    }): MutationOutcome => {
      const form = repo.forms.find((f) => f.id === params.formId);
      if (!form) return { ok: false, message: 'فرم یافت نشد.' };
      if (form.status !== 'published' || !form.submissionsEnabled) {
        return { ok: false, message: 'دریافت پاسخ برای این فرم در حال حاضر فعال نیست.' };
      }
      const version = form.versions.find((v) => v.id === form.currentVersionId);
      if (!version) return { ok: false, message: 'نسخه معتبر منتشرشده برای فرم یافت نشد.' };

      if (
        params.status === 'submitted' &&
        form.preventDuplicateByParticipant &&
        params.participantId
      ) {
        const dup = repo.formSubmissions.some(
          (s) =>
            s.formId === form.id &&
            s.participantId === params.participantId &&
            s.status === 'submitted'
        );
        if (dup) {
          return { ok: false, message: 'ارسال تکراری برای این شرکت‌کننده در این فرم مجاز نیست.' };
        }
      }

      if (params.status === 'submitted') {
        const validation = validateFormSubmission({ version, answers: params.answers });
        if (!validation.valid) {
          const firstErr =
            Object.values(validation.fieldErrors)[0] ??
            validation.crossFieldErrors[0] ??
            'خطا در اعتبارسنجی پاسخ‌ها.';
          return { ok: false, message: firstErr };
        }
      }

      const id = makeId('fsub');
      const consentRecords = version.fields
        .filter((f) => f.type === 'consent')
        .map((f) => ({
          fieldId: f.id,
          accepted: Boolean(params.answers[f.id]),
          recordedAt: nowIsoDate(),
        }));

      const submission: FormSubmission = {
        id,
        formId: form.id,
        formVersionId: version.id,
        workspaceId: form.workspaceId,
        participantId: params.participantId,
        relatedTargetType: params.relatedTargetType,
        relatedTargetId: params.relatedTargetId,
        answers: params.answers,
        attachments: params.attachments ?? [],
        status: params.status,
        reviewStatus: 'pending',
        consentRecords,
        submittedAt: nowIsoDate(),
        updatedAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        formSubmissions: [submission, ...prev.formSubmissions],
        activityRecords: appendActivity(prev, {
          workspaceId: form.workspaceId,
          module: 'forms',
          entityId: id,
          title:
            params.status === 'draft'
              ? `ذخیره پیش‌نویس پاسخ برای «${form.title}»`
              : `ثبت پاسخ جدید روی نسخه v${version.versionNumber} فرم «${form.title}»`,
          detail: 'پاسخ به نسخه منتشرشده متصل و در localStorage ذخیره شد.',
          severity: 'info',
        }),
      }));

      pushToast({
        tone: 'success',
        title: params.status === 'draft' ? 'پیش‌نویس ذخیره شد' : 'پاسخ فرم ثبت شد',
        description: `متصل به نسخه v${version.versionNumber}`,
      });
      return { ok: true, message: 'پاسخ ثبت شد.', id };
    },
    [repo.forms, repo.formSubmissions, appendActivity, pushToast]
  );

  const reviewFormSubmission = useCallback(
    (submissionId: string, decision: 'approved' | 'rejected', note?: string): MutationOutcome => {
      if (!canReviewRole) return { ok: false, message: 'نقش فعلی شما مجوز بررسی ارسال‌ها را ندارد.' };
      setRepo((prev) => ({
        ...prev,
        formSubmissions: prev.formSubmissions.map((s) =>
          s.id === submissionId
            ? {
                ...s,
                reviewStatus: decision,
                reviewNote: note?.trim(),
                reviewedBy: user.fullName,
                updatedAt: nowIsoDate(),
              }
            : s
        ),
      }));
      pushToast({
        tone: decision === 'approved' ? 'success' : 'warning',
        title: decision === 'approved' ? 'پاسخ تأیید شد' : 'پاسخ رد شد',
      });
      return { ok: true, message: 'وضعیت بررسی ثبت شد.' };
    },
    [canReviewRole, user.fullName, pushToast]
  );

  const withdrawFormSubmission = useCallback(
    (submissionId: string): MutationOutcome => {
      setRepo((prev) => ({
        ...prev,
        formSubmissions: prev.formSubmissions.map((s) =>
          s.id === submissionId ? { ...s, status: 'withdrawn', updatedAt: nowIsoDate() } : s
        ),
      }));
      pushToast({ tone: 'info', title: 'پاسخ بازپس گرفته شد' });
      return { ok: true, message: 'پاسخ با موفقیت بازپس گرفته شد.' };
    },
    [pushToast]
  );

  /* ---------- Shared Registration System ---------- */

  const createRegistrationProgram = useCallback(
    (params: Omit<RegistrationProgram, 'id' | 'workspaceId'>): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد برنامه ثبت‌نام ندارید.' };
      const id = makeId('rp');
      const program: RegistrationProgram = {
        ...params,
        id,
        workspaceId: activeWorkspaceId,
      };
      setRepo((prev) => ({
        ...prev,
        registrationPrograms: [program, ...prev.registrationPrograms],
      }));
      pushToast({ tone: 'success', title: 'برنامه ثبت‌نام ایجاد شد', description: program.title });
      return { ok: true, message: 'برنامه ثبت‌نام ایجاد شد.', id };
    },
    [activeWorkspaceId, canManageRole, pushToast]
  );

  const registerParticipant = useCallback(
    (params: {
      programId: string;
      participantId: string;
      teamId?: string;
      categoryId?: string;
      answers?: Record<string, unknown>;
      attachments?: AttachmentMeta[];
    }): MutationOutcome => {
      const program = repo.registrationPrograms.find((p) => p.id === params.programId);
      if (!program) return { ok: false, message: 'برنامه ثبت‌نام یافت نشد.' };
      if (!program.isOpen) {
        return { ok: false, message: 'ثبت‌نام در این برنامه در حال حاضر بسته است.' };
      }

      // Check linked Event/Competition status coherence
      if (program.targetType === 'event') {
        const ev = repo.events.find((e) => e.id === program.targetId);
        if (!ev || ev.registrationState !== 'open' || ev.status === 'cancelled' || ev.status === 'archived') {
          return { ok: false, message: 'پذیرش ثبت‌نام برای این رویداد بسته یا لغو شده است.' };
        }
      }

      // Duplicate & max registration check
      const existingActiveCount = repo.registrations.filter(
        (r) =>
          r.programId === program.id &&
          r.participantId === params.participantId &&
          r.status !== 'cancelled' &&
          r.status !== 'withdrawn' &&
          r.status !== 'rejected' &&
          (!params.categoryId || r.categoryId === params.categoryId)
      ).length;

      if (existingActiveCount >= program.maxRegistrationsPerParticipant) {
        return {
          ok: false,
          message: 'این شرکت‌کننده قبلاً در این برنامه ثبت‌نام فعال دارد (محدودیت ثبت‌نام تکراری).',
        };
      }

      // Validate and persist linked FormSubmission against the program's pinned published FormVersion
      let submissionId: string | undefined;
      const form = repo.forms.find((f) => f.id === program.formId);
      const version = form?.versions.find((v) => v.id === program.formVersionId);
      if (form && version && params.answers) {
        const validation = validateFormSubmission({ version, answers: params.answers });
        if (!validation.valid) {
          const err =
            Object.values(validation.fieldErrors)[0] ??
            validation.crossFieldErrors[0] ??
            'خطا در تکمیل فیلدهای فرم ثبت‌نام.';
          return { ok: false, message: err };
        }
        submissionId = makeId('fsub');
        const newSubmission: FormSubmission = {
          id: submissionId,
          formId: form.id,
          formVersionId: version.id,
          workspaceId: program.workspaceId,
          participantId: params.participantId,
          relatedTargetType: program.targetType,
          relatedTargetId: program.targetId,
          answers: params.answers,
          attachments: params.attachments ?? [],
          status: 'submitted',
          reviewStatus: program.approvalPolicy === 'auto' ? 'approved' : 'pending',
          consentRecords: [],
          submittedAt: nowIsoDate(),
          updatedAt: nowIsoDate(),
        };
        setRepo((prev) => ({
          ...prev,
          formSubmissions: [newSubmission, ...prev.formSubmissions],
        }));
      }

      const cap = computeProgramCapacity(program, repo.registrations);
      let initialStatus: RegistrationStatus;
      let reason = '';

      if (cap.isFull) {
        if (!program.waitlistEnabled) {
          return { ok: false, message: 'ظرفیت برنامه تکمیل شده است و فهرست انتظار غیرفعال است.' };
        }
        initialStatus = 'waitlisted';
        reason = 'تکمیل ظرفیت — انتقال خودکار به فهرست انتظار';
      } else {
        initialStatus = program.approvalPolicy === 'auto' ? 'approved' : 'pending_review';
        reason =
          program.approvalPolicy === 'auto'
            ? 'تأیید خودکار طبق سیاست برنامه'
            : 'ثبت درخواست در صف بررسی برگزارکننده';
      }

      const regId = makeId('reg');
      const participant = repo.participants.find((p) => p.id === params.participantId);
      const record: RegistrationRecord = {
        id: regId,
        workspaceId: program.workspaceId,
        programId: program.id,
        targetType: program.targetType,
        targetId: program.targetId,
        participantId: params.participantId,
        teamId: params.teamId,
        categoryId: params.categoryId,
        submissionId,
        status: initialStatus,
        statusHistory: [
          {
            from: null,
            to: initialStatus,
            changedBy: participant?.fullName ?? user.fullName,
            reason,
            changedAt: nowIsoDate(),
          },
        ],
        createdAt: nowIsoDate(),
        updatedAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        registrations: [record, ...prev.registrations],
        activityRecords: appendActivity(prev, {
          workspaceId: program.workspaceId,
          module: 'registrations',
          entityId: regId,
          title: `ثبت‌نام جدید برای «${program.title}»`,
          detail: `${participant?.fullName ?? 'شرکت‌کننده'} — وضعیت: ${initialStatus}`,
          severity: initialStatus === 'waitlisted' ? 'warning' : 'success',
        }),
      }));

      pushToast({
        tone: initialStatus === 'waitlisted' ? 'warning' : 'success',
        title:
          initialStatus === 'waitlisted'
            ? 'در فهرست انتظار ثبت شد'
            : initialStatus === 'approved'
              ? 'ثبت‌نام تأیید شد'
              : 'ثبت‌نام در انتظار بررسی',
        description: reason,
      });

      return { ok: true, message: reason, id: regId };
    },
    [repo, user.fullName, appendActivity, pushToast]
  );

  const transitionRegistration = useCallback(
    (params: {
      registrationId: string;
      toStatus: RegistrationStatus;
      reason?: string;
      explicitReconsideration?: boolean;
    }): MutationOutcome => {
      const reg = repo.registrations.find((r) => r.id === params.registrationId);
      if (!reg) return { ok: false, message: 'رکورد ثبت‌نام یافت نشد.' };
      const program = repo.registrationPrograms.find((p) => p.id === reg.programId);
      if (!program) return { ok: false, message: 'برنامه ثبت‌نام مرتبط یافت نشد.' };

      if (
        (params.toStatus === 'approved' || params.toStatus === 'rejected') &&
        !canReviewRole
      ) {
        return { ok: false, message: 'نقش فعلی شما مجوز تأیید یا رد ثبت‌نام را ندارد.' };
      }

      const check = canTransitionRegistrationStatus({
        from: reg.status,
        to: params.toStatus,
        explicitReconsideration: params.explicitReconsideration,
      });
      if (!check.allowed) {
        pushToast({ tone: 'warning', title: 'تغییر وضعیت مجاز نیست', description: check.reason });
        return { ok: false, message: check.reason ?? 'تغییر وضعیت مجاز نیست.' };
      }

      if (params.toStatus === 'approved') {
        const cap = computeProgramCapacity(program, repo.registrations);
        const alreadyConsumes = program.capacityConsumingStatuses.includes(reg.status);
        if (!alreadyConsumes && cap.remainingCapacity <= 0) {
          const msg = 'ظرفیت تأییدشده برنامه تکمیل است. ابتدا یکی از ثبت‌نام‌ها را لغو یا ظرفیت را افزایش دهید.';
          pushToast({ tone: 'warning', title: 'ظرفیت تکمیل است', description: msg });
          return { ok: false, message: msg };
        }
      }

      setRepo((prev) => ({
        ...prev,
        registrations: prev.registrations.map((r) =>
          r.id === reg.id
            ? {
                ...r,
                status: params.toStatus,
                updatedAt: nowIsoDate(),
                statusHistory: [
                  ...r.statusHistory,
                  {
                    from: r.status,
                    to: params.toStatus,
                    changedBy: user.fullName,
                    reason: params.reason?.trim(),
                    changedAt: nowIsoDate(),
                  },
                ],
              }
            : r
        ),
        activityRecords: appendActivity(prev, {
          workspaceId: reg.workspaceId,
          module: 'registrations',
          entityId: reg.id,
          title: `تغییر وضعیت ثبت‌نام به ${params.toStatus}`,
          detail: params.reason?.trim() || `تغییر از ${reg.status} به ${params.toStatus}`,
          severity: params.toStatus === 'approved' ? 'success' : 'info',
        }),
      }));

      pushToast({ tone: 'success', title: 'وضعیت ثبت‌نام بروزرسانی شد' });
      return { ok: true, message: 'وضعیت ثبت‌نام تغییر کرد.' };
    },
    [repo.registrations, repo.registrationPrograms, canReviewRole, user.fullName, appendActivity, pushToast]
  );

  const promoteWaitlistedRegistration = useCallback(
    (registrationId: string): MutationOutcome => {
      const reg = repo.registrations.find((r) => r.id === registrationId);
      if (!reg) return { ok: false, message: 'ثبت‌نام یافت نشد.' };
      const program = repo.registrationPrograms.find((p) => p.id === reg.programId);
      if (!program) return { ok: false, message: 'برنامه ثبت‌نام یافت نشد.' };

      const check = canPromoteWaitlistedRegistration(program, repo.registrations, registrationId);
      if (!check.allowed) {
        pushToast({ tone: 'warning', title: 'امکان ارتقا از صف انتظار نیست', description: check.reason });
        return { ok: false, message: check.reason ?? 'ظرفیت خالی نیست.' };
      }

      return transitionRegistration({
        registrationId,
        toStatus: 'approved',
        reason: 'ارتقای صریح از فهرست انتظار پس از آزاد شدن ظرفیت',
      });
    },
    [repo.registrations, repo.registrationPrograms, transitionRegistration, pushToast]
  );

  /* ---------- Surveys Module ---------- */

  const createSurvey = useCallback(
    (params: {
      title: string;
      description: string;
      audienceType: SurveyDefinition['audienceType'];
      anonymous: boolean;
      allowMultipleResponses: boolean;
      allowDraft: boolean;
      allowWithdrawal: boolean;
      linkedTargetType?: SurveyDefinition['linkedTargetType'];
      linkedTargetId?: string;
      linkedSessionId?: string;
      invitedParticipantIds: string[];
      fields?: FormField[];
      existingFormId?: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد نظرسنجی را ندارید.' };
      const cleanTitle = params.title.trim();
      if (cleanTitle.length < 3) return { ok: false, message: 'عنوان نظرسنجی باید حداقل ۳ کاراکتر باشد.' };

      let formId = params.existingFormId ?? '';
      let formVersionId = '';
      let createdForm: FormDefinition | null = null;

      if (formId) {
        const existing = repo.forms.find((f) => f.id === formId);
        if (!existing) return { ok: false, message: 'فرم انتخاب‌شده یافت نشد.' };
        formVersionId = existing.currentVersionId;
      } else {
        formId = makeId('form');
        formVersionId = makeId('fv');
        const defaultSurveyFields: FormField[] =
          params.fields && params.fields.length > 0
            ? params.fields
            : [
                {
                  id: 'sq_sat',
                  label: 'امتیاز رضایت کلی شما (۱ تا ۵)',
                  type: 'satisfaction',
                  required: true,
                  min: 1,
                  max: 5,
                  order: 1,
                  includeInExport: true,
                },
                {
                  id: 'sq_nps',
                  label: 'احتمال پیشنهاد به دیگران (NPS از ۰ تا ۱۰)',
                  type: 'nps',
                  required: true,
                  min: 0,
                  max: 10,
                  order: 2,
                  includeInExport: true,
                },
                {
                  id: 'sq_likert',
                  label: 'ارزیابی کیفیت اجرا',
                  type: 'likert',
                  required: true,
                  options: ['کاملاً مخالفم', 'مخالفم', 'متوسط', 'موافقم', 'کاملاً موافقم'],
                  order: 3,
                  includeInExport: true,
                },
                {
                  id: 'sq_note',
                  label: 'پیشنهاد یا دیدگاه تکمیلی',
                  type: 'long_text',
                  required: false,
                  order: 4,
                  includeInExport: true,
                },
              ];
        createdForm = {
          id: formId,
          workspaceId: activeWorkspaceId,
          title: `فرم سؤالات: ${cleanTitle}`,
          description: params.description.trim(),
          category: 'نظرسنجی',
          ownerName: user.fullName,
          purpose: 'survey',
          status: 'published',
          openAt: nowIsoDate(),
          closeAt: null,
          submissionsEnabled: true,
          preventDuplicateByParticipant: !params.allowMultipleResponses,
          allowSubmissionEdit: false,
          allowWithdrawal: params.allowWithdrawal,
          currentVersionId: formVersionId,
          createdAt: nowIsoDate(),
          updatedAt: nowIsoDate(),
          versions: [
            {
              id: formVersionId,
              formId,
              versionNumber: 1,
              status: 'published',
              fields: defaultSurveyFields,
              crossFieldRules: [],
              publishedAt: nowIsoDate(),
              changeNote: 'نسخه اولیه نظرسنجی',
            },
          ],
        };
      }

      const surveyId = makeId('sur');
      const survey: SurveyDefinition = {
        id: surveyId,
        workspaceId: activeWorkspaceId,
        title: cleanTitle,
        description: params.description.trim(),
        ownerName: user.fullName,
        status: 'published',
        formId,
        formVersionId,
        audienceType: params.audienceType,
        linkedTargetType: params.linkedTargetType,
        linkedTargetId: params.linkedTargetId,
        linkedSessionId: params.linkedSessionId,
        invitedParticipantIds: params.invitedParticipantIds,
        openAt: nowIsoDate(),
        closeAt: '2026-12-30',
        anonymous: params.anonymous,
        allowMultipleResponses: params.allowMultipleResponses,
        allowDraft: params.allowDraft,
        allowWithdrawal: params.allowWithdrawal,
        maxResponses: 200,
        createdAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        forms: createdForm ? [createdForm, ...prev.forms] : prev.forms,
        surveys: [survey, ...prev.surveys],
        events:
          params.linkedTargetType === 'event' && params.linkedTargetId
            ? prev.events.map((ev) =>
                ev.id === params.linkedTargetId
                  ? { ...ev, linkedSurveyIds: Array.from(new Set([...ev.linkedSurveyIds, surveyId])) }
                  : ev
              )
            : prev.events,
        activityRecords: appendActivity(prev, {
          module: 'surveys',
          entityId: surveyId,
          title: `انتشار نظرسنجی «${cleanTitle}»`,
          detail: params.anonymous ? 'حالت ناشناس فعال است.' : 'حالت با هویت مشخص فعال است.',
          severity: 'success',
        }),
      }));

      pushToast({ tone: 'success', title: 'نظرسنجی جدید منتشر شد', description: cleanTitle });
      return { ok: true, message: 'نظرسنجی ایجاد شد.', id: surveyId };
    },
    [activeWorkspaceId, canManageRole, repo.forms, user.fullName, appendActivity, pushToast]
  );

  const duplicateSurvey = useCallback(
    (surveyId: string): MutationOutcome => {
      const s = repo.surveys.find((item) => item.id === surveyId);
      if (!s) return { ok: false, message: 'نظرسنجی یافت نشد.' };
      return createSurvey({
        title: `${s.title} (کپی)`,
        description: s.description,
        audienceType: s.audienceType,
        anonymous: s.anonymous,
        allowMultipleResponses: s.allowMultipleResponses,
        allowDraft: s.allowDraft,
        allowWithdrawal: s.allowWithdrawal,
        invitedParticipantIds: [...s.invitedParticipantIds],
        existingFormId: s.formId,
      });
    },
    [repo.surveys, createSurvey]
  );

  const updateSurveyStatus = useCallback(
    (surveyId: string, status: SurveyLifecycleStatus): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تغییر وضعیت نظرسنجی را ندارید.' };
      setRepo((prev) => ({
        ...prev,
        surveys: prev.surveys.map((s) => (s.id === surveyId ? { ...s, status } : s)),
      }));
      pushToast({ tone: 'info', title: 'وضعیت نظرسنجی تغییر کرد' });
      return { ok: true, message: 'وضعیت نظرسنجی بروزرسانی شد.' };
    },
    [canManageRole, pushToast]
  );

  const submitSurveyResponse = useCallback(
    (params: {
      surveyId: string;
      participantId: string | null;
      answers: Record<string, unknown>;
      status: 'draft' | 'submitted';
    }): MutationOutcome => {
      const survey = repo.surveys.find((s) => s.id === params.surveyId);
      if (!survey) return { ok: false, message: 'نظرسنجی یافت نشد.' };
      if (survey.status !== 'published') {
        return { ok: false, message: 'این نظرسنجی در حال حاضر بسته یا متوقف است و پاسخ جدید نمی‌پذیرد.' };
      }

      const submittedCount = repo.surveyResponses.filter(
        (r) => r.surveyId === survey.id && r.status === 'submitted'
      ).length;
      if (survey.maxResponses && submittedCount >= survey.maxResponses) {
        return { ok: false, message: 'حداکثر سقف پاسخ‌های مجاز این نظرسنجی تکمیل شده است.' };
      }

      const dedupeKey = params.participantId ? `anon_${params.participantId}` : undefined;
      if (params.status === 'submitted' && !survey.allowMultipleResponses && params.participantId) {
        const alreadySubmitted = repo.surveyResponses.some(
          (r) =>
            r.surveyId === survey.id &&
            r.status === 'submitted' &&
            (r.participantId === params.participantId ||
              (dedupeKey && r.anonymousDedupeKey === dedupeKey))
        );
        if (alreadySubmitted) {
          const msg = 'پاسخ تکراری برای این شرکت‌کننده در این نظرسنجی مجاز نیست.';
          pushToast({ tone: 'warning', title: 'جلوگیری از پاسخ تکراری', description: msg });
          return { ok: false, message: msg };
        }
      }

      const form = repo.forms.find((f) => f.id === survey.formId);
      const version = form?.versions.find((v) => v.id === survey.formVersionId);
      if (version && params.status === 'submitted') {
        const validation = validateFormSubmission({ version, answers: params.answers });
        if (!validation.valid) {
          const err = Object.values(validation.fieldErrors)[0] ?? 'پاسخ‌های الزامی تکمیل نشده‌اند.';
          return { ok: false, message: err };
        }
      }

      const id = makeId('sres');
      const record: SurveyResponseRecord = {
        id,
        workspaceId: survey.workspaceId,
        surveyId: survey.id,
        surveyVersionId: survey.formVersionId,
        // Strictly omit participantId when survey is anonymous
        participantId: survey.anonymous ? null : params.participantId,
        anonymousDedupeKey: survey.anonymous ? dedupeKey : undefined,
        linkedEventId: survey.linkedTargetType === 'event' ? survey.linkedTargetId : undefined,
        linkedSessionId: survey.linkedSessionId,
        answers: params.answers,
        status: params.status,
        submittedAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        surveyResponses: [record, ...prev.surveyResponses],
        activityRecords: appendActivity(prev, {
          workspaceId: survey.workspaceId,
          module: 'surveys',
          entityId: id,
          title: `ثبت پاسخ جدید در «${survey.title}»`,
          detail: survey.anonymous ? 'پاسخ بدون ثبت هویت شرکت‌کننده ذخیره شد.' : 'پاسخ ثبت و در آمار لحظه‌ای محاسبه شد.',
          severity: 'success',
        }),
      }));
      pushToast({ tone: 'success', title: 'پاسخ نظرسنجی ثبت شد' });
      return { ok: true, message: 'پاسخ با موفقیت ثبت شد.', id };
    },
    [repo.surveys, repo.surveyResponses, repo.forms, appendActivity, pushToast]
  );

  /* ---------- Events Module ---------- */

  const createEvent = useCallback(
    (params: {
      title: string;
      description: string;
      category: string;
      format: EventRecord['format'];
      location: string;
      startAt: string;
      endAt: string;
      capacity: number;
      participationRequirements: string;
      formId?: string;
      waitlistEnabled?: boolean;
      approvalPolicy?: 'auto' | 'manual';
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد رویداد را ندارید.' };
      const cleanTitle = params.title.trim();
      if (cleanTitle.length < 3) return { ok: false, message: 'عنوان رویداد باید حداقل ۳ کاراکتر باشد.' };

      const eventId = makeId('ev');
      const event: EventRecord = {
        id: eventId,
        workspaceId: activeWorkspaceId,
        title: cleanTitle,
        description: params.description.trim(),
        category: params.category.trim() || 'رویداد تخصصی',
        ownerName: user.fullName,
        organizingTeam: [user.fullName],
        format: params.format,
        location: params.location.trim() || 'آنلاین',
        startAt: params.startAt || '2026-12-20 10:00',
        endAt: params.endAt || '2026-12-20 13:00',
        timezone: 'Asia/Tehran',
        capacity: Math.max(1, params.capacity),
        participationRequirements: params.participationRequirements.trim(),
        status: 'registration_open',
        registrationState: 'open',
        sessions: [],
        linkedSurveyIds: [],
        attachments: [],
        createdAt: nowIsoDate(),
      };

      const targetForm =
        repo.forms.find((f) => f.id === params.formId) ??
        repo.forms.find((f) => f.workspaceId === activeWorkspaceId && f.status === 'published') ??
        repo.forms[0];

      const regProgram: RegistrationProgram | null = targetForm
        ? {
            id: makeId('rp'),
            workspaceId: activeWorkspaceId,
            targetType: 'event',
            targetId: eventId,
            title: `ثبت‌نام: ${cleanTitle}`,
            openAt: nowIsoDate(),
            closeAt: params.startAt.slice(0, 10) || '2026-12-20',
            eligibilityCriteria: params.participationRequirements.trim() || 'ثبت‌نام آزاد',
            participantMode: 'individual',
            capacity: Math.max(1, params.capacity),
            capacityConsumingStatuses: ['approved'],
            waitlistEnabled: params.waitlistEnabled ?? true,
            requiredInfoNote: `متصل به فرم «${targetForm.title}»`,
            formId: targetForm.id,
            formVersionId: targetForm.currentVersionId,
            approvalPolicy: params.approvalPolicy ?? 'manual',
            cancellationAllowed: true,
            maxRegistrationsPerParticipant: 1,
            minTeamSize: 1,
            maxTeamSize: 1,
            isOpen: true,
          }
        : null;

      setRepo((prev) => ({
        ...prev,
        events: [event, ...prev.events],
        registrationPrograms: regProgram
          ? [regProgram, ...prev.registrationPrograms]
          : prev.registrationPrograms,
        activityRecords: appendActivity(prev, {
          module: 'events',
          entityId: eventId,
          title: `ایجاد رویداد «${cleanTitle}»`,
          detail: 'رویداد به همراه برنامه ثبت‌نام مرتبط در فضای کاری فعال ثبت شد.',
          severity: 'success',
        }),
      }));

      pushToast({ tone: 'success', title: 'رویداد جدید ایجاد شد', description: cleanTitle });
      return { ok: true, message: 'رویداد ایجاد شد.', id: eventId };
    },
    [activeWorkspaceId, canManageRole, repo.forms, user.fullName, appendActivity, pushToast]
  );

  const duplicateEvent = useCallback(
    (eventId: string): MutationOutcome => {
      const ev = repo.events.find((e) => e.id === eventId);
      if (!ev) return { ok: false, message: 'رویداد یافت نشد.' };
      return createEvent({
        title: `${ev.title} (کپی)`,
        description: ev.description,
        category: ev.category,
        format: ev.format,
        location: ev.location,
        startAt: ev.startAt,
        endAt: ev.endAt,
        capacity: ev.capacity,
        participationRequirements: ev.participationRequirements,
      });
    },
    [repo.events, createEvent]
  );

  const updateEventStatus = useCallback(
    (eventId: string, status: EventLifecycleStatus): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تغییر وضعیت رویداد ندارید.' };
      const ev = repo.events.find((e) => e.id === eventId);
      if (!ev) return { ok: false, message: 'رویداد یافت نشد.' };
      if (!canTransitionEventStatus(ev.status, status)) {
        const msg = `انتقال وضعیت رویداد از ${ev.status} به ${status} مجاز نیست.`;
        pushToast({ tone: 'warning', title: 'انتقال وضعیت نامعتبر', description: msg });
        return { ok: false, message: msg };
      }

      const closeReg = status === 'registration_closed' || status === 'completed' || status === 'cancelled' || status === 'archived';
      const openReg = status === 'registration_open';

      setRepo((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId
            ? {
                ...e,
                status,
                registrationState: closeReg ? 'closed' : openReg ? 'open' : e.registrationState,
              }
            : e
        ),
        registrationPrograms: prev.registrationPrograms.map((rp) =>
          rp.targetType === 'event' && rp.targetId === eventId
            ? { ...rp, isOpen: closeReg ? false : openReg ? true : rp.isOpen }
            : rp
        ),
      }));
      pushToast({ tone: 'success', title: 'وضعیت رویداد بروزرسانی شد' });
      return { ok: true, message: 'وضعیت رویداد تغییر کرد.' };
    },
    [canManageRole, repo.events, pushToast]
  );

  const updateEventRegistrationState = useCallback(
    (eventId: string, registrationState: EventRecord['registrationState']): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تغییر وضعیت ثبت‌نام ندارید.' };
      setRepo((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === eventId ? { ...e, registrationState } : e)),
        registrationPrograms: prev.registrationPrograms.map((rp) =>
          rp.targetType === 'event' && rp.targetId === eventId
            ? { ...rp, isOpen: registrationState === 'open' }
            : rp
        ),
      }));
      pushToast({ tone: 'info', title: 'وضعیت پذیرش ثبت‌نام رویداد تغییر کرد' });
      return { ok: true, message: 'وضعیت ثبت‌نام ذخیره شد.' };
    },
    [canManageRole, pushToast]
  );

  const addEventSession = useCallback(
    (eventId: string, session: Omit<EventSession, 'id' | 'eventId'>): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز افزودن نشست ندارید.' };
      const id = makeId('sess');
      setRepo((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId ? { ...e, sessions: [...e.sessions, { ...session, id, eventId }] } : e
        ),
      }));
      pushToast({ tone: 'success', title: 'نشست جدید به رویداد اضافه شد', description: session.title });
      return { ok: true, message: 'نشست اضافه شد.', id };
    },
    [canManageRole, pushToast]
  );

  const recordEventAttendance = useCallback(
    (params: {
      eventId: string;
      sessionId: string | null;
      participantId: string;
      status: EventAttendanceRecord['status'];
      note?: string;
    }): MutationOutcome => {
      const approvedReg = repo.registrations.find(
        (r) =>
          r.targetType === 'event' &&
          r.targetId === params.eventId &&
          r.participantId === params.participantId &&
          r.status === 'approved'
      );
      const id = makeId('attd');
      const record: EventAttendanceRecord = {
        id,
        workspaceId: activeWorkspaceId,
        eventId: params.eventId,
        sessionId: params.sessionId,
        participantId: params.participantId,
        registrationId: approvedReg?.id ?? null,
        registrationValidAtCheckIn: Boolean(approvedReg),
        status: params.status,
        checkedInAt: nowIsoDate(),
        note: params.note?.trim(),
      };
      setRepo((prev) => ({
        ...prev,
        eventAttendances: [
          record,
          ...prev.eventAttendances.filter(
            (a) =>
              !(
                a.eventId === params.eventId &&
                a.sessionId === params.sessionId &&
                a.participantId === params.participantId
              )
          ),
        ],
      }));
      pushToast({
        tone: approvedReg ? 'success' : 'warning',
        title:
          params.status === 'checked_in'
            ? 'حضور ثبت شد'
            : params.status === 'no_show'
              ? 'عدم حضور (No-Show) ثبت شد'
              : 'وضعیت حضور لغو شد',
        description: approvedReg
          ? 'دارای ثبت‌نام معتبر و تأییدشده'
          : 'هشدار: ثبت‌نام تأییدشده برای این رویداد یافت نشد (تمایز حضور و اعتبار ثبت‌نام حفظ شد).',
      });
      return { ok: true, message: 'وضعیت حضور ثبت شد.', id };
    },
    [activeWorkspaceId, repo.registrations, pushToast]
  );

  const linkSurveyToEvent = useCallback(
    (eventId: string, surveyId: string): MutationOutcome => {
      setRepo((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId
            ? { ...e, linkedSurveyIds: Array.from(new Set([...e.linkedSurveyIds, surveyId])) }
            : e
        ),
        surveys: prev.surveys.map((s) =>
          s.id === surveyId ? { ...s, linkedTargetType: 'event', linkedTargetId: eventId } : s
        ),
      }));
      pushToast({ tone: 'success', title: 'نظرسنجی به رویداد متصل شد' });
      return { ok: true, message: 'اتصال برقرار شد.' };
    },
    [pushToast]
  );

  /* ---------- Competitions Module ---------- */

  const createCompetition = useCallback(
    (params: {
      title: string;
      description: string;
      eligibilityCriteria: string;
      participationType: CompetitionRecord['participationType'];
      rulesText: string;
      submissionOpenAt: string;
      submissionCloseAt: string;
      judgingOpenAt: string;
      judgingCloseAt: string;
      allowMultiCategory: boolean;
      categoryName: string;
      formId?: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد مسابقه ندارید.' };
      const cleanTitle = params.title.trim();
      if (cleanTitle.length < 3) return { ok: false, message: 'عنوان مسابقه باید حداقل ۳ کاراکتر باشد.' };

      const compId = makeId('comp');
      const catId = makeId('cat');
      const comp: CompetitionRecord = {
        id: compId,
        workspaceId: activeWorkspaceId,
        title: cleanTitle,
        description: params.description.trim(),
        organizerName: user.fullName,
        eligibilityCriteria: params.eligibilityCriteria.trim() || 'ثبت‌نام تأییدشده',
        participationType: params.participationType,
        rulesText: params.rulesText.trim() || 'ارسال اثر تا پایان مهلت و داوری بر اساس معیارهای وزنی.',
        submissionOpenAt: params.submissionOpenAt || nowIsoDate(),
        submissionCloseAt: params.submissionCloseAt || '2026-12-20',
        judgingOpenAt: params.judgingOpenAt || '2026-12-21',
        judgingCloseAt: params.judgingCloseAt || '2026-12-28',
        allowMultiCategory: params.allowMultiCategory,
        status: 'registration_open',
        categories: [
          {
            id: catId,
            name: params.categoryName.trim() || 'رشته اصلی',
            description: 'رشته پیش‌فرض مسابقه',
            eligibility: params.eligibilityCriteria.trim() || 'همه واجدین شرایط',
            capacity: 30,
            maxEntriesPerParticipant: 1,
            submissionRequirements: 'عنوان، خلاصه و پیوست اثر',
            rankingRule: 'weighted_average',
            criteria: [
              { id: makeId('cr'), title: 'کیفیت و نوآوری', description: '', maxScore: 10, weightPercent: 50 },
              { id: makeId('cr'), title: 'اجرا و ارائه', description: '', maxScore: 10, weightPercent: 50 },
            ],
          },
        ],
        judges: [],
        publishedResult: null,
        createdAt: nowIsoDate(),
      };

      const targetForm =
        repo.forms.find((f) => f.id === params.formId) ??
        repo.forms.find((f) => f.workspaceId === activeWorkspaceId && f.status === 'published') ??
        repo.forms[0];

      const regProgram: RegistrationProgram | null = targetForm
        ? {
            id: makeId('rp'),
            workspaceId: activeWorkspaceId,
            targetType: 'competition',
            targetId: compId,
            title: `ثبت‌نام مسابقه: ${cleanTitle}`,
            openAt: nowIsoDate(),
            closeAt: comp.submissionCloseAt,
            eligibilityCriteria: comp.eligibilityCriteria,
            participantMode: params.participationType === 'individual' ? 'individual' : params.participationType === 'team' ? 'team' : 'both',
            capacity: 40,
            capacityConsumingStatuses: ['approved'],
            waitlistEnabled: true,
            requiredInfoNote: 'ثبت‌نام جهت واجد شرایط شدن برای ارسال اثر',
            formId: targetForm.id,
            formVersionId: targetForm.currentVersionId,
            approvalPolicy: 'manual',
            cancellationAllowed: true,
            maxRegistrationsPerParticipant: params.allowMultiCategory ? 3 : 1,
            minTeamSize: 2,
            maxTeamSize: 4,
            isOpen: true,
          }
        : null;

      setRepo((prev) => ({
        ...prev,
        competitions: [comp, ...prev.competitions],
        registrationPrograms: regProgram ? [regProgram, ...prev.registrationPrograms] : prev.registrationPrograms,
        activityRecords: appendActivity(prev, {
          module: 'competitions',
          entityId: compId,
          title: `ایجاد مسابقه «${cleanTitle}»`,
          detail: 'مسابقه همراه با رشته، معیارهای وزنی و برنامه ثبت‌نام ساخته شد.',
          severity: 'success',
        }),
      }));

      pushToast({ tone: 'success', title: 'مسابقه جدید ایجاد شد', description: cleanTitle });
      return { ok: true, message: 'مسابقه ایجاد شد.', id: compId };
    },
    [activeWorkspaceId, canManageRole, repo.forms, user.fullName, appendActivity, pushToast]
  );

  const duplicateCompetition = useCallback(
    (competitionId: string): MutationOutcome => {
      const c = repo.competitions.find((item) => item.id === competitionId);
      if (!c) return { ok: false, message: 'مسابقه یافت نشد.' };
      return createCompetition({
        title: `${c.title} (کپی)`,
        description: c.description,
        eligibilityCriteria: c.eligibilityCriteria,
        participationType: c.participationType,
        rulesText: c.rulesText,
        submissionOpenAt: c.submissionOpenAt,
        submissionCloseAt: c.submissionCloseAt,
        judgingOpenAt: c.judgingOpenAt,
        judgingCloseAt: c.judgingCloseAt,
        allowMultiCategory: c.allowMultiCategory,
        categoryName: c.categories[0]?.name ?? 'رشته اصلی',
      });
    },
    [repo.competitions, createCompetition]
  );

  const updateCompetitionStatus = useCallback(
    (competitionId: string, status: CompetitionLifecycleStatus): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تغییر وضعیت مسابقه ندارید.' };
      const comp = repo.competitions.find((c) => c.id === competitionId);
      if (!comp) return { ok: false, message: 'مسابقه یافت نشد.' };
      if (!canTransitionCompetitionStatus(comp.status, status)) {
        const msg = `انتقال وضعیت مسابقه از ${comp.status} به ${status} در چرخه مجاز نیست.`;
        pushToast({ tone: 'warning', title: 'انتقال وضعیت غیرمجاز', description: msg });
        return { ok: false, message: msg };
      }
      setRepo((prev) => ({
        ...prev,
        competitions: prev.competitions.map((c) => (c.id === competitionId ? { ...c, status } : c)),
      }));
      pushToast({ tone: 'success', title: 'وضعیت مسابقه تغییر کرد' });
      return { ok: true, message: 'وضعیت مسابقه بروزرسانی شد.' };
    },
    [canManageRole, repo.competitions, pushToast]
  );

  const addCompetitionCategory = useCallback(
    (competitionId: string, category: Omit<CompetitionCategory, 'id'>): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز افزودن رشته ندارید.' };
      const id = makeId('cat');
      setRepo((prev) => ({
        ...prev,
        competitions: prev.competitions.map((c) =>
          c.id === competitionId ? { ...c, categories: [...c.categories, { ...category, id }] } : c
        ),
      }));
      pushToast({ tone: 'success', title: 'رشته جدید اضافه شد', description: category.name });
      return { ok: true, message: 'رشته اضافه شد.', id };
    },
    [canManageRole, pushToast]
  );

  const addCompetitionJudge = useCallback(
    (competitionId: string, judge: Omit<CompetitionJudge, 'id'>): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز افزودن داور ندارید.' };
      const id = makeId('judge');
      setRepo((prev) => ({
        ...prev,
        competitions: prev.competitions.map((c) =>
          c.id === competitionId ? { ...c, judges: [...c.judges, { ...judge, id }] } : c
        ),
      }));
      pushToast({ tone: 'success', title: 'داور جدید منتصب شد', description: judge.name });
      return { ok: true, message: 'داور اضافه شد.', id };
    },
    [canManageRole, pushToast]
  );

  const assignEntriesToJudge = useCallback(
    (competitionId: string, judgeId: string, entryIds: string[]): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تخصیص اثر به داور ندارید.' };
      setRepo((prev) => ({
        ...prev,
        competitions: prev.competitions.map((c) =>
          c.id === competitionId
            ? {
                ...c,
                judges: c.judges.map((j) =>
                  j.id === judgeId ? { ...j, assignedEntryIds: Array.from(new Set(entryIds)) } : j
                ),
              }
            : c
        ),
      }));
      pushToast({ tone: 'success', title: 'آثار اختصاص‌یافته به داور بروزرسانی شد' });
      return { ok: true, message: 'تخصیص ذخیره شد.' };
    },
    [canManageRole, pushToast]
  );

  const submitCompetitionEntry = useCallback(
    (params: {
      competitionId: string;
      categoryId: string;
      registrationId: string;
      title: string;
      summary: string;
      attachments?: AttachmentMeta[];
      status: 'draft' | 'submitted';
    }): MutationOutcome => {
      const comp = repo.competitions.find((c) => c.id === params.competitionId);
      const reg = repo.registrations.find((r) => r.id === params.registrationId);
      if (!comp || !reg) return { ok: false, message: 'مسابقه یا ثبت‌نام معتبر یافت نشد.' };
      if (reg.status !== 'approved' || reg.targetId !== comp.id) {
        return { ok: false, message: 'فقط ثبت‌نام‌های تأییدشده همین مسابقه مجاز به ارسال اثر هستند.' };
      }
      const cat = comp.categories.find((c) => c.id === params.categoryId);
      if (!cat) return { ok: false, message: 'رشته انتخاب‌شده معتبر نیست.' };

      const existingCount = repo.competitionEntries.filter(
        (e) =>
          e.competitionId === comp.id &&
          e.categoryId === cat.id &&
          e.participantId === reg.participantId &&
          e.status !== 'withdrawn'
      ).length;
      if (existingCount >= cat.maxEntriesPerParticipant) {
        return {
          ok: false,
          message: `سقف ارسال اثر در این رشته (${cat.maxEntriesPerParticipant} اثر) برای این شرکت‌کننده پر شده است.`,
        };
      }

      const id = makeId('entry');
      const entry: CompetitionEntry = {
        id,
        workspaceId: comp.workspaceId,
        competitionId: comp.id,
        categoryId: cat.id,
        registrationId: reg.id,
        participantId: reg.participantId,
        teamId: reg.teamId,
        title: params.title.trim(),
        summary: params.summary.trim(),
        attachments: params.attachments ?? [],
        status: params.status === 'submitted' ? 'qualified' : 'draft',
        submittedAt: params.status === 'submitted' ? nowIsoDate() : null,
        manualAdjustment: 0,
        createdAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        competitionEntries: [entry, ...prev.competitionEntries],
        activityRecords: appendActivity(prev, {
          workspaceId: comp.workspaceId,
          module: 'competitions',
          entityId: id,
          title: `ثبت اثر «${entry.title}»`,
          detail: `در رشته ${cat.name} مسابقه «${comp.title}»`,
          severity: 'success',
        }),
      }));
      pushToast({ tone: 'success', title: 'اثر مسابقه‌ای ثبت شد', description: entry.title });
      return { ok: true, message: 'اثر ثبت شد.', id };
    },
    [repo.competitions, repo.registrations, repo.competitionEntries, appendActivity, pushToast]
  );

  const withdrawCompetitionEntry = useCallback(
    (entryId: string): MutationOutcome => {
      setRepo((prev) => ({
        ...prev,
        competitionEntries: prev.competitionEntries.map((e) =>
          e.id === entryId ? { ...e, status: 'withdrawn' } : e
        ),
      }));
      pushToast({ tone: 'info', title: 'اثر بازپس گرفته شد' });
      return { ok: true, message: 'اثر بازپس گرفته شد.' };
    },
    [pushToast]
  );

  const recordJudgeEvaluation = useCallback(
    (params: {
      competitionId: string;
      entryId: string;
      judgeId: string;
      scoresByCriterion: Record<string, number>;
      writtenFeedback: string;
      submittedFinal: boolean;
    }): MutationOutcome => {
      if (!canJudgeRole) return { ok: false, message: 'نقش فعلی شما مجوز داوری ندارد.' };
      const comp = repo.competitions.find((c) => c.id === params.competitionId);
      const entry = repo.competitionEntries.find((e) => e.id === params.entryId);
      if (!comp || !entry) return { ok: false, message: 'مسابقه یا اثر یافت نشد.' };

      if (!canJudgeScoreEntry(comp, params.judgeId, entry.id)) {
        const msg = 'این اثر به داور انتخاب‌شده تخصیص داده نشده است؛ داور فقط آثار منتصب به خود را می‌تواند ارزیابی کند.';
        pushToast({ tone: 'warning', title: 'عدم دسترسی داوری', description: msg });
        return { ok: false, message: msg };
      }

      const cat = comp.categories.find((c) => c.id === entry.categoryId);
      if (!cat) return { ok: false, message: 'رشته اثر یافت نشد.' };

      const weightedTotal = computeWeightedEvaluationScore(cat.criteria, params.scoresByCriterion);
      const existing = repo.judgeEvaluations.find(
        (ev) => ev.entryId === entry.id && ev.judgeId === params.judgeId
      );
      const id = existing?.id ?? makeId('jeval');
      const evaluation: JudgeEvaluation = {
        id,
        workspaceId: comp.workspaceId,
        competitionId: comp.id,
        entryId: entry.id,
        judgeId: params.judgeId,
        scoresByCriterion: params.scoresByCriterion,
        weightedTotal,
        writtenFeedback: params.writtenFeedback.trim(),
        submittedFinal: params.submittedFinal,
        updatedAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        judgeEvaluations: existing
          ? prev.judgeEvaluations.map((ev) => (ev.id === existing.id ? evaluation : ev))
          : [evaluation, ...prev.judgeEvaluations],
      }));

      pushToast({
        tone: 'success',
        title: params.submittedFinal ? 'ارزیابی نهایی داور ثبت شد' : 'پیش‌نویس نمره ذخیره شد',
        description: `امتیاز وزنی محاسبه‌شده: ${weightedTotal} از ۱۰۰`,
      });
      return { ok: true, message: `امتیاز وزنی: ${weightedTotal}`, id };
    },
    [canJudgeRole, repo.competitions, repo.competitionEntries, repo.judgeEvaluations, pushToast]
  );

  const adjustEntryScore = useCallback(
    (entryId: string, delta: number, reason: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'فقط برگزارکننده مجاز به تعدیل دستی امتیاز است.' };
      if (!reason.trim()) return { ok: false, message: 'ذکر دلیل تعدیل دستی الزامی است.' };
      setRepo((prev) => ({
        ...prev,
        competitionEntries: prev.competitionEntries.map((e) =>
          e.id === entryId
            ? { ...e, manualAdjustment: delta, manualAdjustmentReason: reason.trim() }
            : e
        ),
      }));
      pushToast({ tone: 'info', title: 'تعدیل مجاز امتیاز ثبت شد' });
      return { ok: true, message: 'تعدیل امتیاز ثبت شد.' };
    },
    [canManageRole, pushToast]
  );

  const publishCompetitionResults = useCallback(
    (competitionId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'فقط برگزارکننده مجاز به انتشار نهایی نتایج است.' };
      const comp = repo.competitions.find((c) => c.id === competitionId);
      if (!comp) return { ok: false, message: 'مسابقه یافت نشد.' };

      const byCategory = comp.categories.map((cat) => ({
        categoryId: cat.id,
        categoryName: cat.name,
        rankings: computeCategoryRankings({
          competition: comp,
          category: cat,
          entries: repo.competitionEntries,
          evaluations: repo.judgeEvaluations,
        }),
      }));

      const snapshot = {
        id: makeId('cres'),
        competitionId: comp.id,
        publishedAt: nowIsoDate(),
        publishedBy: user.fullName,
        byCategory,
      };

      setRepo((prev) => ({
        ...prev,
        competitions: prev.competitions.map((c) =>
          c.id === competitionId
            ? { ...c, status: 'results_published', publishedResult: snapshot }
            : c
        ),
        activityRecords: appendActivity(prev, {
          workspaceId: comp.workspaceId,
          module: 'competitions',
          entityId: comp.id,
          title: `انتشار نتایج نهایی «${comp.title}»`,
          detail: 'اسنپ‌شات امتیازات و رتبه‌بندی رشته‌ها به‌صورت ماندگار ثبت شد.',
          severity: 'success',
        }),
      }));

      pushToast({
        tone: 'success',
        title: 'نتایج نهایی منتشر شد',
        description: 'اسنپ‌شات رتبه‌بندی و امتیازات در سوابق مسابقه حفظ شد.',
      });
      return { ok: true, message: 'نتایج نهایی منتشر شد.', id: snapshot.id };
    },
    [canManageRole, repo.competitions, repo.competitionEntries, repo.judgeEvaluations, user.fullName, appendActivity, pushToast]
  );

  /* ---------- Challenges Module ---------- */

  const createChallenge = useCallback(
    (params: {
      title: string;
      description: string;
      objectives: string;
      startAt: string;
      endAt: string;
      eligibility: string;
      participationMode: ChallengeRecord['participationMode'];
      registrationRequired: boolean;
      progressMode: ChallengeRecord['progressMode'];
      targetQuantity: number;
      quantityUnit: string;
      completionThresholdPercent: number;
      evidenceRequirements: string;
      rewardLabel: string;
      rankingEnabled: boolean;
      milestones: Array<Omit<ChallengeMilestone, 'id'>>;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد چالش ندارید.' };
      const cleanTitle = params.title.trim();
      if (cleanTitle.length < 3) return { ok: false, message: 'عنوان چالش باید حداقل ۳ کاراکتر باشد.' };

      const id = makeId('chal');
      const challenge: ChallengeRecord = {
        id,
        workspaceId: activeWorkspaceId,
        title: cleanTitle,
        description: params.description.trim(),
        objectives: params.objectives.trim(),
        startAt: params.startAt || nowIsoDate(),
        endAt: params.endAt || '2026-12-30',
        eligibility: params.eligibility.trim() || 'همه اعضا و شرکت‌کنندگان',
        participationMode: params.participationMode,
        registrationRequired: params.registrationRequired,
        progressMode: params.progressMode,
        targetQuantity: Math.max(1, params.targetQuantity),
        quantityUnit: params.quantityUnit.trim() || 'مرحله',
        completionThresholdPercent: Math.max(10, Math.min(100, params.completionThresholdPercent)),
        evidenceRequirements: params.evidenceRequirements.trim(),
        supervisors: [user.fullName],
        rewardLabel: params.rewardLabel.trim() || 'نشان تکمیل چالش',
        rankingEnabled: params.rankingEnabled,
        status: 'active',
        milestones: params.milestones.map((m, idx) => ({ ...m, id: makeId('ms'), order: idx + 1 })),
        createdAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        challenges: [challenge, ...prev.challenges],
        activityRecords: appendActivity(prev, {
          module: 'challenges',
          entityId: id,
          title: `ایجاد چالش «${cleanTitle}»`,
          detail: `${challenge.milestones.length} مایلستون تعریف شد.`,
          severity: 'success',
        }),
      }));
      pushToast({ tone: 'success', title: 'چالش جدید ایجاد شد', description: cleanTitle });
      return { ok: true, message: 'چالش ایجاد شد.', id };
    },
    [activeWorkspaceId, canManageRole, user.fullName, appendActivity, pushToast]
  );

  const joinChallenge = useCallback(
    (params: {
      challengeId: string;
      participantId: string;
      teamId?: string;
      registrationId?: string;
    }): MutationOutcome => {
      const challenge = repo.challenges.find((c) => c.id === params.challengeId);
      if (!challenge) return { ok: false, message: 'چالش یافت نشد.' };
      const dup = repo.challengeParticipations.some(
        (p) =>
          p.challengeId === challenge.id &&
          p.participantId === params.participantId &&
          p.status !== 'withdrawn'
      );
      if (dup) {
        return { ok: false, message: 'این شرکت‌کننده هم‌اکنون عضو این چالش است.' };
      }

      const id = makeId('cpart');
      const participation: ChallengeParticipation = {
        id,
        workspaceId: challenge.workspaceId,
        challengeId: challenge.id,
        participantId: params.participantId,
        teamId: params.teamId,
        registrationId: params.registrationId,
        status: 'in_progress',
        joinedAt: nowIsoDate(),
        completedAt: null,
        achievements: [],
      };
      setRepo((prev) => ({
        ...prev,
        challengeParticipations: [participation, ...prev.challengeParticipations],
      }));
      pushToast({ tone: 'success', title: 'عضویت در چالش ثبت شد', description: challenge.title });
      return { ok: true, message: 'مشارکت در چالش آغاز شد.', id };
    },
    [repo.challenges, repo.challengeParticipations, pushToast]
  );

  const recalcParticipationCompletion = (
    nextState: EngagementRepositoryState,
    participationId: string
  ): EngagementRepositoryState => {
    const part = nextState.challengeParticipations.find((p) => p.id === participationId);
    if (!part || part.status === 'withdrawn') return nextState;
    const challenge = nextState.challenges.find((c) => c.id === part.challengeId);
    if (!challenge) return nextState;

    const progress = computeChallengeProgress({
      challenge,
      participation: part,
      progressRecords: nextState.challengeProgressRecords,
      evidences: nextState.challengeEvidences,
    });

    if (progress.isCompletedByRules && part.status !== 'completed') {
      return {
        ...nextState,
        challengeParticipations: nextState.challengeParticipations.map((p) =>
          p.id === participationId
            ? {
                ...p,
                status: 'completed',
                completedAt: nowIsoDate(),
                achievements: Array.from(new Set([...p.achievements, challenge.rewardLabel])),
              }
            : p
        ),
        activityRecords: appendActivity(nextState, {
          workspaceId: challenge.workspaceId,
          module: 'challenges',
          entityId: participationId,
          title: `تکمیل چالش «${challenge.title}»`,
          detail: `دستاورد «${challenge.rewardLabel}» پس از احراز قوانین پیشرفت اعطا شد.`,
          severity: 'success',
        }),
      };
    }
    return nextState;
  };

  const recordChallengeProgress = useCallback(
    (params: {
      participationId: string;
      milestoneId: string | null;
      valueDelta: number;
      note: string;
    }): MutationOutcome => {
      const part = repo.challengeParticipations.find((p) => p.id === params.participationId);
      if (!part) return { ok: false, message: 'رکورد مشارکت یافت نشد.' };
      const challenge = repo.challenges.find((c) => c.id === part.challengeId);
      if (!challenge) return { ok: false, message: 'چالش یافت نشد.' };
      const milestone = params.milestoneId
        ? challenge.milestones.find((m) => m.id === params.milestoneId)
        : null;

      const requiresApproval =
        Boolean(milestone?.requiresApproval) || challenge.progressMode === 'manual_review';

      const id = makeId('cprog');
      const rec: ChallengeProgressRecord = {
        id,
        workspaceId: challenge.workspaceId,
        challengeId: challenge.id,
        participationId: part.id,
        milestoneId: params.milestoneId,
        valueDelta: Math.max(1, params.valueDelta),
        note: params.note.trim(),
        recordedAt: nowIsoDate(),
        reviewStatus: requiresApproval ? 'pending_review' : 'auto_approved',
      };

      setRepo((prev) => {
        const updated = {
          ...prev,
          challengeProgressRecords: [rec, ...prev.challengeProgressRecords],
        };
        return recalcParticipationCompletion(updated, part.id);
      });

      pushToast({
        tone: requiresApproval ? 'info' : 'success',
        title: requiresApproval ? 'پیشرفت ثبت شد (در انتظار تأیید ناظر)' : 'پیشرفت ثبت و محاسبه شد',
      });
      return { ok: true, message: 'پیشرفت ثبت شد.', id };
    },
    [repo.challengeParticipations, repo.challenges, pushToast]
  );

  const submitChallengeEvidence = useCallback(
    (params: {
      participationId: string;
      milestoneId: string;
      summary: string;
      fileName: string;
      sizeKb: number;
    }): MutationOutcome => {
      const part = repo.challengeParticipations.find((p) => p.id === params.participationId);
      if (!part) return { ok: false, message: 'رکورد مشارکت یافت نشد.' };
      const id = makeId('cev');
      const ev: ChallengeEvidenceSubmission = {
        id,
        workspaceId: part.workspaceId,
        challengeId: part.challengeId,
        participationId: part.id,
        milestoneId: params.milestoneId,
        summary: params.summary.trim(),
        attachment: {
          id: makeId('att'),
          fileName: params.fileName.trim() || 'evidence.pdf',
          mimeType: 'application/pdf',
          sizeKb: Math.max(1, params.sizeKb || 120),
          referenceUrl: `local://evidence/${id}/${params.fileName.trim() || 'evidence.pdf'}`,
          uploadedAt: nowIsoDate(),
        },
        reviewStatus: 'pending',
        submittedAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        challengeEvidences: [ev, ...prev.challengeEvidences],
        activityRecords: appendActivity(prev, {
          workspaceId: part.workspaceId,
          module: 'challenges',
          entityId: id,
          title: 'ارسال مدرک جدید چالش',
          detail: 'مدرک پیش از تأیید ناظر به عنوان پیشرفت تأییدشده محاسبه نمی‌شود.',
          severity: 'info',
        }),
      }));

      pushToast({
        tone: 'info',
        title: 'مدرک ارسال شد (در انتظار بررسی ناظر)',
        description: 'تا پیش از تأیید ناظر در درصد تکمیل لحاظ نمی‌شود.',
      });
      return { ok: true, message: 'مدرک ثبت شد.', id };
    },
    [repo.challengeParticipations, appendActivity, pushToast]
  );

  const reviewChallengeEvidence = useCallback(
    (evidenceId: string, decision: 'approved' | 'rejected', note?: string): MutationOutcome => {
      if (!canReviewRole) return { ok: false, message: 'نقش فعلی شما مجوز بررسی مدارک چالش را ندارد.' };
      const ev = repo.challengeEvidences.find((e) => e.id === evidenceId);
      if (!ev) return { ok: false, message: 'مدرک یافت نشد.' };

      setRepo((prev) => {
        const nextEvs = prev.challengeEvidences.map((item) =>
          item.id === evidenceId
            ? {
                ...item,
                reviewStatus: decision,
                reviewerName: user.fullName,
                reviewNote: note?.trim(),
                reviewedAt: nowIsoDate(),
              }
            : item
        );
        // When approving evidence for a milestone, also approve pending progress records for that milestone
        const nextProgress = prev.challengeProgressRecords.map((pr) =>
          pr.participationId === ev.participationId &&
          pr.milestoneId === ev.milestoneId &&
          pr.reviewStatus === 'pending_review'
            ? {
                ...pr,
                reviewStatus: decision === 'approved' ? ('approved' as const) : ('rejected' as const),
                reviewedBy: user.fullName,
                reviewNote: note?.trim(),
              }
            : pr
        );

        // If approved and no progress record existed yet for this milestone, create an approved milestone completion record
        const hasProgressForMilestone = nextProgress.some(
          (pr) =>
            pr.participationId === ev.participationId &&
            pr.milestoneId === ev.milestoneId &&
            (pr.reviewStatus === 'approved' || pr.reviewStatus === 'auto_approved')
        );
        const challenge = prev.challenges.find((c) => c.id === ev.challengeId);
        const milestone = challenge?.milestones.find((m) => m.id === ev.milestoneId);

        const finalProgress =
          decision === 'approved' && !hasProgressForMilestone && milestone
            ? [
                {
                  id: makeId('cprog'),
                  workspaceId: ev.workspaceId,
                  challengeId: ev.challengeId,
                  participationId: ev.participationId,
                  milestoneId: ev.milestoneId,
                  valueDelta: Math.max(1, milestone.targetValue),
                  note: 'تأیید خودکار گام پس از تأیید مدرک توسط ناظر',
                  recordedAt: nowIsoDate(),
                  reviewStatus: 'approved' as const,
                  reviewedBy: user.fullName,
                },
                ...nextProgress,
              ]
            : nextProgress;

        const nextState: EngagementRepositoryState = {
          ...prev,
          challengeEvidences: nextEvs,
          challengeProgressRecords: finalProgress,
        };
        return recalcParticipationCompletion(nextState, ev.participationId);
      });

      pushToast({
        tone: decision === 'approved' ? 'success' : 'warning',
        title: decision === 'approved' ? 'مدرک تأیید و پیشرفت بازمحاسبه شد' : 'مدرک رد شد',
      });
      return { ok: true, message: 'بررسی مدرک ثبت شد.' };
    },
    [canReviewRole, repo.challengeEvidences, user.fullName, pushToast]
  );

  const withdrawChallengeParticipation = useCallback(
    (participationId: string): MutationOutcome => {
      setRepo((prev) => ({
        ...prev,
        challengeParticipations: prev.challengeParticipations.map((p) =>
          p.id === participationId ? { ...p, status: 'withdrawn' } : p
        ),
      }));
      pushToast({ tone: 'info', title: 'انصراف از چالش ثبت شد' });
      return { ok: true, message: 'انصراف ثبت شد.' };
    },
    [pushToast]
  );

  /* ---------- Campaigns Module Mutations ---------- */

  const appendCampaignHistory = useCallback(
    (
      state: EngagementRepositoryState,
      entry: { campaignId: string; action: string; target: string; summary: string; workspaceId?: string }
    ): CampaignHistoryRecord[] => {
      const next: CampaignHistoryRecord = {
        id: makeId('chist'),
        workspaceId: entry.workspaceId ?? activeWorkspaceId,
        campaignId: entry.campaignId,
        actorName: user.fullName,
        action: entry.action,
        target: entry.target,
        timestamp: nowIsoDate(),
        summary: entry.summary,
      };
      return [next, ...state.campaignHistory].slice(0, 250);
    },
    [activeWorkspaceId, user.fullName]
  );

  const createCampaign = useCallback(
    (params: {
      name: string;
      code: string;
      description: string;
      campaignType: CampaignType;
      objective: string;
      priority: CampaignPriority;
      startAt: string;
      endAt: string;
      plannedBudgetToman: number;
      tags?: string[];
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد کمپین در نقش فعلی وجود ندارد.' };
      const cleanName = params.name.trim();
      const cleanCode = params.code.trim().toUpperCase();
      if (!cleanName) return { ok: false, message: 'نام کمپین الزامی است.' };
      if (!cleanCode) return { ok: false, message: 'کد یکتای کمپین الزامی است.' };
      if (!isCampaignCodeUnique(repo.campaigns, activeWorkspaceId, cleanCode)) {
        return { ok: false, message: `کد «${cleanCode}» قبلاً در این فضای کاری ثبت شده است.` };
      }
      const sched = validateCampaignSchedule(params.startAt, params.endAt);
      if (!sched.valid) return { ok: false, message: sched.reason ?? 'بازه زمانی نامعتبر است.' };
      if (!Number.isInteger(params.plannedBudgetToman) || params.plannedBudgetToman < 0) {
        return { ok: false, message: 'بودجه برنامه‌ریزی‌شده باید عدد صحیح نامنفی (تومان) باشد.' };
      }

      const id = makeId('cmp');
      const today = nowIsoDate();
      const campaign: Campaign = {
        id,
        workspaceId: activeWorkspaceId,
        name: cleanName,
        code: cleanCode,
        description: params.description.trim(),
        campaignType: params.campaignType,
        objective: params.objective.trim() || 'تحقق اهداف عملیاتی تعریف‌شده برای کمپین',
        status: 'draft',
        priority: params.priority,
        ownerUserId: user.id,
        ownerName: user.fullName,
        startAt: params.startAt,
        endAt: params.endAt,
        timezone: 'Asia/Tehran',
        targetAudienceId: null,
        plannedBudgetToman: params.plannedBudgetToman,
        tags: (params.tags ?? []).map((t) => t.trim()).filter(Boolean),
        createdByUserId: user.id,
        createdAt: today,
        updatedAt: today,
        archivedAt: null,
        finalReportSnapshot: null,
      };
      const ownerMembership: CampaignMembership = {
        id: makeId('cmem'),
        campaignId: id,
        workspaceId: activeWorkspaceId,
        userId: user.id,
        userName: user.fullName,
        role: 'owner',
        assignedAt: today,
        status: 'active',
      };
      const budget: CampaignBudget = {
        id: makeId('cbdg'),
        workspaceId: activeWorkspaceId,
        campaignId: id,
        plannedAmountToman: params.plannedBudgetToman,
        approvedAmountToman: null,
        status: 'draft',
      };

      setRepo((prev) => ({
        ...prev,
        campaigns: [campaign, ...prev.campaigns],
        campaignMemberships: [ownerMembership, ...prev.campaignMemberships],
        campaignBudgets: [budget, ...prev.campaignBudgets],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: id,
          action: 'ایجاد کمپین جدید',
          target: cleanCode,
          summary: `کمپین «${cleanName}» در وضعیت پیش‌نویس ایجاد شد.`,
        }),
        activityRecords: appendActivity(prev, {
          module: 'campaigns',
          entityId: id,
          title: `ایجاد کمپین «${cleanName}»`,
          detail: `کد ${cleanCode} · بودجه برنامه‌ریزی‌شده ${params.plannedBudgetToman.toLocaleString('fa-IR')} تومان`,
          severity: 'success',
        }),
      }));

      pushToast({ tone: 'success', title: 'کمپین جدید ایجاد شد', description: cleanName });
      return { ok: true, message: 'کمپین ایجاد شد.', id };
    },
    [activeWorkspaceId, canManageRole, repo.campaigns, user.id, user.fullName, appendCampaignHistory, appendActivity, pushToast]
  );

  const updateCampaign = useCallback(
    (
      campaignId: string,
      patch: Partial<
        Pick<
          Campaign,
          'name' | 'description' | 'objective' | 'priority' | 'startAt' | 'endAt' | 'plannedBudgetToman' | 'tags'
        >
      >
    ): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ویرایش کمپین ندارید.' };
      const existing = repo.campaigns.find((c) => c.id === campaignId && c.workspaceId === activeWorkspaceId);
      if (!existing) return { ok: false, message: 'کمپین یافت نشد.' };
      const nextStart = patch.startAt ?? existing.startAt;
      const nextEnd = patch.endAt ?? existing.endAt;
      const sched = validateCampaignSchedule(nextStart, nextEnd);
      if (!sched.valid) return { ok: false, message: sched.reason ?? 'بازه زمانی نامعتبر است.' };

      setRepo((prev) => ({
        ...prev,
        campaigns: prev.campaigns.map((c) =>
          c.id === campaignId ? { ...c, ...patch, updatedAt: nowIsoDate() } : c
        ),
        campaignHistory: appendCampaignHistory(prev, {
          campaignId,
          action: 'بروزرسانی مشخصات کمپین',
          target: existing.code,
          summary: 'جزئیات یا زمان‌بندی کمپین ویرایش شد.',
        }),
      }));
      pushToast({ tone: 'info', title: 'مشخصات کمپین ذخیره شد' });
      return { ok: true, message: 'تغییرات ذخیره شد.' };
    },
    [activeWorkspaceId, canManageRole, repo.campaigns, appendCampaignHistory, pushToast]
  );

  const transitionCampaignStatus = useCallback(
    (campaignId: string, toStatus: CampaignStatus, completionNotes = ''): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تغییر وضعیت کمپین ندارید.' };
      const campaign = repo.campaigns.find((c) => c.id === campaignId && c.workspaceId === activeWorkspaceId);
      if (!campaign) return { ok: false, message: 'کمپین یافت نشد.' };

      const check = canTransitionCampaignStatus(campaign.status, toStatus);
      if (!check.allowed) {
        pushToast({ tone: 'warning', title: 'انتقال وضعیت غیرمجاز', description: check.reason });
        return { ok: false, message: check.reason ?? 'انتقال غیرمجاز است.' };
      }

      const today = nowIsoDate();
      // IMPORTANT: Completing or cancelling a campaign captures an immutable snapshot
      // and NEVER modifies independently owned Events, Competitions, Surveys, Forms, or Challenges.
      let nextSnapshot = campaign.finalReportSnapshot;
      if (toStatus === 'completed' || toStatus === 'cancelled') {
        const derivedMetrics = computeCampaignDerivedMetrics({ campaign, repo, todayIso: today });
        const budget = repo.campaignBudgets.find(
          (b) => b.campaignId === campaign.id && b.workspaceId === activeWorkspaceId
        );
        const expenses = repo.campaignExpenses.filter(
          (e) => e.campaignId === campaign.id && e.workspaceId === activeWorkspaceId
        );
        const budgetSummary = computeCampaignBudgetSummary({
          campaignPlannedBudgetToman: campaign.plannedBudgetToman,
          budget,
          expenses,
        });
        const goals = repo.campaignGoals.filter(
          (g) => g.campaignId === campaign.id && g.workspaceId === activeWorkspaceId
        );
        const observations = repo.campaignMetricObservations.filter(
          (o) => o.campaignId === campaign.id && o.workspaceId === activeWorkspaceId
        );
        nextSnapshot = buildCampaignCompletionSnapshot({
          campaign,
          finalStatus: toStatus,
          completionNotes: completionNotes.trim() || (toStatus === 'completed' ? 'تکمیل رسمی کمپین' : 'لغو کمپین'),
          capturedAt: today,
          derivedMetrics,
          budgetSummary,
          goals,
          observations,
        });
      }

      setRepo((prev) => ({
        ...prev,
        campaigns: prev.campaigns.map((c) =>
          c.id === campaignId
            ? {
                ...c,
                status: toStatus,
                updatedAt: today,
                archivedAt: toStatus === 'archived' ? today : c.archivedAt,
                completionNotes: completionNotes.trim() || c.completionNotes,
                finalReportSnapshot: nextSnapshot,
              }
            : c
        ),
        campaignBudgets:
          toStatus === 'completed' || toStatus === 'cancelled'
            ? prev.campaignBudgets.map((b) => (b.campaignId === campaignId ? { ...b, status: 'closed' } : b))
            : prev.campaignBudgets,
        campaignHistory: appendCampaignHistory(prev, {
          campaignId,
          action: `تغییر وضعیت به ${toStatus}`,
          target: campaign.code,
          summary:
            toStatus === 'completed' || toStatus === 'cancelled'
              ? `اسنپ‌شات غیرقابل‌تغییر گزارش نهایی ثبت شد. ماژول‌های مستقل متصل تغییر نکردند.`
              : `وضعیت کمپین از ${campaign.status} به ${toStatus} منتقل شد.`,
        }),
        activityRecords: appendActivity(prev, {
          module: 'campaigns',
          entityId: campaignId,
          title: `تغییر وضعیت کمپین «${campaign.name}»`,
          detail:
            toStatus === 'completed'
              ? 'کمپین تکمیل شد و اسنپ‌شات نهایی آمار ثبت گردید.'
              : `وضعیت جدید: ${toStatus}`,
          severity: toStatus === 'completed' ? 'success' : toStatus === 'cancelled' ? 'warning' : 'info',
        }),
      }));

      pushToast({
        tone: toStatus === 'completed' ? 'success' : 'info',
        title: toStatus === 'completed' ? 'کمپین تکمیل و اسنپ‌شات ثبت شد' : 'وضعیت کمپین بروزرسانی شد',
      });
      return { ok: true, message: 'وضعیت کمپین تغییر کرد.' };
    },
    [activeWorkspaceId, canManageRole, repo, appendCampaignHistory, appendActivity, pushToast]
  );

  const createCampaignGoal = useCallback(
    (params: {
      campaignId: string;
      name: string;
      metricKey: CampaignGoalMetricKey;
      targetValue: number;
      unit: string;
      measurementSource: 'auto_linked' | 'manual';
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تعریف هدف کمپین ندارید.' };
      const campaign = repo.campaigns.find((c) => c.id === params.campaignId && c.workspaceId === activeWorkspaceId);
      if (!campaign) return { ok: false, message: 'کمپین یافت نشد.' };
      if (!params.name.trim()) return { ok: false, message: 'عنوان هدف الزامی است.' };
      if (!Number.isFinite(params.targetValue) || params.targetValue <= 0) {
        return { ok: false, message: 'مقدار هدف باید عددی مثبت باشد.' };
      }

      const id = makeId('cgoal');
      const goal: CampaignGoal = {
        id,
        campaignId: campaign.id,
        workspaceId: activeWorkspaceId,
        name: params.name.trim(),
        metricKey: params.metricKey,
        targetValue: Math.round(params.targetValue),
        unit: params.unit.trim() || 'مورد',
        measurementSource: params.measurementSource,
        startAt: campaign.startAt,
        endAt: campaign.endAt,
        status: 'active',
        history: [],
      };

      setRepo((prev) => ({
        ...prev,
        campaignGoals: [goal, ...prev.campaignGoals],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: campaign.id,
          action: 'تعریف هدف کمپین',
          target: goal.name,
          summary: `هدف ${goal.targetValue} ${goal.unit} (${goal.measurementSource === 'auto_linked' ? 'محاسبه خودکار' : 'مشاهده دستی'}) ثبت شد.`,
        }),
      }));
      pushToast({ tone: 'success', title: 'هدف جدید به کمپین اضافه شد' });
      return { ok: true, message: 'هدف ثبت شد.', id };
    },
    [activeWorkspaceId, canManageRole, repo.campaigns, appendCampaignHistory, pushToast]
  );

  const updateCampaignGoalStatus = useCallback(
    (goalId: string, status: CampaignGoalStatus): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تغییر وضعیت هدف ندارید.' };
      setRepo((prev) => ({
        ...prev,
        campaignGoals: prev.campaignGoals.map((g) => (g.id === goalId ? { ...g, status } : g)),
      }));
      pushToast({ tone: 'info', title: 'وضعیت هدف کمپین بروزرسانی شد' });
      return { ok: true, message: 'وضعیت هدف تغییر کرد.' };
    },
    [canManageRole, pushToast]
  );

  const recordManualGoalObservation = useCallback(
    (params: {
      campaignId: string;
      goalId: string;
      observedValue: number;
      note?: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ثبت مشاهده دستی ندارید.' };
      const goal = repo.campaignGoals.find(
        (g) => g.id === params.goalId && g.campaignId === params.campaignId && g.workspaceId === activeWorkspaceId
      );
      if (!goal) return { ok: false, message: 'هدف کمپین یافت نشد.' };
      if (!Number.isFinite(params.observedValue) || params.observedValue < 0) {
        return { ok: false, message: 'مقدار مشاهده‌شده باید عدد نامنفی باشد.' };
      }

      const today = nowIsoDate();
      const obs: CampaignMetricObservation = {
        id: makeId('cobs'),
        workspaceId: activeWorkspaceId,
        campaignId: params.campaignId,
        metricKey: goal.metricKey,
        sourceType: 'manual',
        sourceId: null,
        observedValue: Math.round(params.observedValue),
        observedAt: today,
        collectionMethod: 'manual',
        note: params.note?.trim(),
      };

      setRepo((prev) => ({
        ...prev,
        campaignMetricObservations: [obs, ...prev.campaignMetricObservations],
        campaignGoals: prev.campaignGoals.map((g) =>
          g.id === goal.id
            ? {
                ...g,
                history: [...g.history, { observedAt: today, value: obs.observedValue, note: obs.note }],
              }
            : g
        ),
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: params.campaignId,
          action: 'ثبت مشاهده دستی شاخص',
          target: goal.name,
          summary: `مقدار ${obs.observedValue} ${goal.unit} به صورت دستی ثبت شد.`,
        }),
      }));

      pushToast({ tone: 'success', title: 'مشاهده دستی شاخص ثبت شد' });
      return { ok: true, message: 'مشاهده ثبت شد.', id: obs.id };
    },
    [activeWorkspaceId, canManageRole, repo.campaignGoals, appendCampaignHistory, pushToast]
  );

  const createAudience = useCallback(
    (params: {
      name: string;
      description: string;
      audienceType: AudienceType;
      selectionMode: AudienceSelectionMode;
      segmentLogic?: 'AND' | 'OR';
      segmentConditions?: AudienceSegmentCondition[];
      requireMarketingConsent?: boolean;
      initialParticipantIds?: string[];
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد گروه مخاطب ندارید.' };
      const cleanName = params.name.trim();
      if (!cleanName) return { ok: false, message: 'نام گروه مخاطب الزامی است.' };

      const id = makeId('aud');
      const today = nowIsoDate();
      const audience: Audience = {
        id,
        workspaceId: activeWorkspaceId,
        name: cleanName,
        description: params.description.trim(),
        audienceType: params.audienceType,
        selectionMode: params.selectionMode,
        segmentLogic: params.selectionMode === 'dynamic' ? (params.segmentLogic ?? 'AND') : undefined,
        segmentConditions: params.selectionMode === 'dynamic' ? (params.segmentConditions ?? []) : undefined,
        requireMarketingConsent: params.requireMarketingConsent ?? false,
        status: 'active',
        lastRefreshedAt: params.selectionMode === 'dynamic' ? today : undefined,
        createdAt: today,
      };

      let memberships: AudienceMembership[] = [];
      if (params.selectionMode === 'dynamic') {
        const matched = evaluateDynamicAudienceParticipants({
          workspaceId: activeWorkspaceId,
          segmentLogic: params.segmentLogic ?? 'AND',
          conditions: params.segmentConditions ?? [],
          requireMarketingConsent: params.requireMarketingConsent,
          participants: repo.participants,
          registrations: repo.registrations,
          attendances: repo.eventAttendances,
          surveyResponses: repo.surveyResponses,
          entries: repo.competitionEntries,
          participations: repo.challengeParticipations,
          consents: repo.participantConsents,
          existingMemberships: repo.audienceMemberships,
        });
        memberships = matched.map((p) => ({
          id: makeId('am'),
          workspaceId: activeWorkspaceId,
          audienceId: id,
          participantId: p.id,
          userId: p.tadbirUserId,
          displayName: p.fullName,
          contactLabel: p.email || p.phone,
          sourceType: params.audienceType,
          addedAt: today,
          removedAt: null,
        }));
      } else if (params.initialParticipantIds?.length) {
        memberships = params.initialParticipantIds
          .map((pid) => repo.participants.find((p) => p.id === pid))
          .filter((p): p is Participant => Boolean(p))
          .map((p) => ({
            id: makeId('am'),
            workspaceId: activeWorkspaceId,
            audienceId: id,
            participantId: p.id,
            userId: p.tadbirUserId,
            displayName: p.fullName,
            contactLabel: p.email || p.phone,
            sourceType: params.audienceType,
            addedAt: today,
            removedAt: null,
          }));
      }

      setRepo((prev) => ({
        ...prev,
        audiences: [audience, ...prev.audiences],
        audienceMemberships: [...memberships, ...prev.audienceMemberships],
      }));
      pushToast({
        tone: 'success',
        title: 'گروه مخاطب ایجاد شد',
        description: `${cleanName} (${memberships.length} عضو)`,
      });
      return { ok: true, message: 'گروه مخاطب ایجاد شد.', id };
    },
    [activeWorkspaceId, canManageRole, repo, pushToast]
  );

  const addAudienceMember = useCallback(
    (audienceId: string, participantId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز افزودن عضو به مخاطبان ندارید.' };
      const audience = repo.audiences.find((a) => a.id === audienceId && a.workspaceId === activeWorkspaceId);
      const participant = repo.participants.find((p) => p.id === participantId);
      if (!audience || !participant) return { ok: false, message: 'گروه مخاطب یا شرکت‌کننده یافت نشد.' };

      const consent = repo.participantConsents.find(
        (c) => c.workspaceId === activeWorkspaceId && c.participantId === participantId && c.purpose === 'marketing'
      );
      if (audience.requireMarketingConsent && consent?.status !== 'opted_in') {
        return {
          ok: false,
          message: 'این گروه مخاطب نیازمند رضایت بازاریابی فعال (Opt-in) است و این شرکت‌کننده رضایت نداده است.',
        };
      }
      if (consent?.status === 'opted_out') {
        return { ok: false, message: 'این شرکت‌کننده رضایت ارتباطات بازاریابی را لغو (Opt-out) کرده است.' };
      }

      const duplicate = repo.audienceMemberships.some(
        (m) => m.audienceId === audienceId && m.participantId === participantId && !m.removedAt
      );
      if (duplicate) return { ok: false, message: 'این شرکت‌کننده هم‌اکنون عضو این گروه مخاطب است.' };

      const membership: AudienceMembership = {
        id: makeId('am'),
        workspaceId: activeWorkspaceId,
        audienceId,
        participantId,
        userId: participant.tadbirUserId,
        displayName: participant.fullName,
        contactLabel: participant.email || participant.phone,
        sourceType: audience.audienceType,
        addedAt: nowIsoDate(),
        removedAt: null,
      };
      setRepo((prev) => ({
        ...prev,
        audienceMemberships: [membership, ...prev.audienceMemberships],
      }));
      pushToast({ tone: 'success', title: 'مخاطب به گروه اضافه شد' });
      return { ok: true, message: 'عضو اضافه شد.', id: membership.id };
    },
    [activeWorkspaceId, canManageRole, repo.audiences, repo.participants, repo.participantConsents, repo.audienceMemberships, pushToast]
  );

  const removeAudienceMember = useCallback(
    (membershipId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز حذف عضو از مخاطبان ندارید.' };
      setRepo((prev) => ({
        ...prev,
        audienceMemberships: prev.audienceMemberships.map((m) =>
          m.id === membershipId ? { ...m, removedAt: nowIsoDate() } : m
        ),
      }));
      pushToast({ tone: 'info', title: 'عضو از گروه مخاطب حذف شد' });
      return { ok: true, message: 'عضو حذف شد.' };
    },
    [canManageRole, pushToast]
  );

  const refreshDynamicAudience = useCallback(
    (audienceId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز بازمحاسبه سگمنت ندارید.' };
      const audience = repo.audiences.find((a) => a.id === audienceId && a.workspaceId === activeWorkspaceId);
      if (!audience) return { ok: false, message: 'گروه مخاطب یافت نشد.' };
      if (audience.selectionMode !== 'dynamic') {
        return { ok: false, message: 'فقط مخاطبان پویا (Dynamic) قابل بازمحاسبه با قوانین سگمنت هستند.' };
      }

      const matched = evaluateDynamicAudienceParticipants({
        workspaceId: activeWorkspaceId,
        segmentLogic: audience.segmentLogic ?? 'AND',
        conditions: audience.segmentConditions ?? [],
        requireMarketingConsent: audience.requireMarketingConsent,
        participants: repo.participants,
        registrations: repo.registrations,
        attendances: repo.eventAttendances,
        surveyResponses: repo.surveyResponses,
        entries: repo.competitionEntries,
        participations: repo.challengeParticipations,
        consents: repo.participantConsents,
        existingMemberships: repo.audienceMemberships,
      });

      const today = nowIsoDate();
      const refreshedMembers: AudienceMembership[] = matched.map((p) => ({
        id: makeId('am'),
        workspaceId: activeWorkspaceId,
        audienceId,
        participantId: p.id,
        userId: p.tadbirUserId,
        displayName: p.fullName,
        contactLabel: p.email || p.phone,
        sourceType: audience.audienceType,
        addedAt: today,
        removedAt: null,
      }));

      setRepo((prev) => ({
        ...prev,
        audiences: prev.audiences.map((a) => (a.id === audienceId ? { ...a, lastRefreshedAt: today } : a)),
        audienceMemberships: [
          ...refreshedMembers,
          ...prev.audienceMemberships.filter((m) => m.audienceId !== audienceId),
        ],
      }));

      pushToast({
        tone: 'success',
        title: 'سگمنت پویا بازمحاسبه شد',
        description: `${refreshedMembers.length} مخاطب واجد شرایط (با رعایت رضایت و ناشناس‌بودن نظرسنجی‌ها)`,
      });
      return { ok: true, message: `${refreshedMembers.length} عضو بازمحاسبه شد.` };
    },
    [activeWorkspaceId, canManageRole, repo, pushToast]
  );

  const attachAudienceToCampaign = useCallback(
    (params: {
      campaignId: string;
      audienceId: string;
      associationType: CampaignAudience['associationType'];
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز اتصال گروه مخاطب ندارید.' };
      const campaign = repo.campaigns.find((c) => c.id === params.campaignId && c.workspaceId === activeWorkspaceId);
      const audience = repo.audiences.find((a) => a.id === params.audienceId && a.workspaceId === activeWorkspaceId);
      if (!campaign || !audience) return { ok: false, message: 'کمپین یا گروه مخاطب در این فضای کاری یافت نشد.' };

      const duplicate = repo.campaignAudiences.some(
        (ca) =>
          ca.campaignId === params.campaignId &&
          ca.audienceId === params.audienceId &&
          ca.associationType === params.associationType
      );
      if (duplicate) return { ok: false, message: 'این اتصال مخاطب قبلاً ثبت شده است.' };

      const snapshotMemberIds =
        params.associationType === 'snapshot'
          ? repo.audienceMemberships
              .filter((m) => m.audienceId === audience.id && !m.removedAt)
              .map((m) => m.participantId ?? m.userId ?? m.id)
          : undefined;

      const record: CampaignAudience = {
        id: makeId('caud'),
        workspaceId: activeWorkspaceId,
        campaignId: campaign.id,
        audienceId: audience.id,
        associationType: params.associationType,
        snapshotMemberIds,
        attachedAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        campaignAudiences: [record, ...prev.campaignAudiences],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: campaign.id,
          action: 'اتصال گروه مخاطب',
          target: audience.name,
          summary:
            params.associationType === 'snapshot'
              ? `اسنپ‌شات ثابت با ${snapshotMemberIds?.length ?? 0} مخاطب به کمپین متصل شد.`
              : `گروه مخاطب به عنوان «${params.associationType}» متصل شد.`,
        }),
      }));
      pushToast({ tone: 'success', title: 'گروه مخاطب به کمپین متصل شد' });
      return { ok: true, message: 'مخاطب متصل شد.', id: record.id };
    },
    [activeWorkspaceId, canManageRole, repo.campaigns, repo.audiences, repo.campaignAudiences, repo.audienceMemberships, appendCampaignHistory, pushToast]
  );

  const detachAudienceFromCampaign = useCallback(
    (campaignAudienceId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز قطع اتصال مخاطب ندارید.' };
      setRepo((prev) => ({
        ...prev,
        campaignAudiences: prev.campaignAudiences.filter((ca) => ca.id !== campaignAudienceId),
      }));
      pushToast({ tone: 'info', title: 'اتصال گروه مخاطب برداشته شد' });
      return { ok: true, message: 'اتصال حذف شد.' };
    },
    [canManageRole, pushToast]
  );

  const upsertParticipantConsent = useCallback(
    (params: {
      participantId: string;
      purpose: ConsentPurpose;
      status: 'opted_in' | 'opted_out';
      channelPreferences: CommunicationChannel[];
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز بروزرسانی رضایت مخاطب ندارید.' };
      const today = nowIsoDate();
      setRepo((prev) => {
        const existing = prev.participantConsents.find(
          (c) =>
            c.workspaceId === activeWorkspaceId &&
            c.participantId === params.participantId &&
            c.purpose === params.purpose
        );
        if (existing) {
          return {
            ...prev,
            participantConsents: prev.participantConsents.map((c) =>
              c.id === existing.id
                ? {
                    ...c,
                    status: params.status,
                    channelPreferences: params.channelPreferences,
                    consentedAt: params.status === 'opted_in' ? today : c.consentedAt,
                    withdrawnAt: params.status === 'opted_out' ? today : null,
                  }
                : c
            ),
          };
        }
        const created: ParticipantConsentRecord = {
          id: makeId('cons'),
          workspaceId: activeWorkspaceId,
          participantId: params.participantId,
          purpose: params.purpose,
          status: params.status,
          channelPreferences: params.channelPreferences,
          consentedAt: today,
          withdrawnAt: params.status === 'opted_out' ? today : null,
        };
        return {
          ...prev,
          participantConsents: [created, ...prev.participantConsents],
        };
      });
      pushToast({
        tone: params.status === 'opted_in' ? 'success' : 'warning',
        title: params.status === 'opted_in' ? 'رضایت ارتباطی فعال (Opt-in) ثبت شد' : 'لغو رضایت (Opt-out) ثبت شد',
      });
      return { ok: true, message: 'وضعیت رضایت بروزرسانی شد.' };
    },
    [activeWorkspaceId, canManageRole, pushToast]
  );

  const createCampaignActivity = useCallback(
    (params: {
      campaignId: string;
      title: string;
      description: string;
      activityType: CampaignActivityType;
      scheduledAt: string;
      assignedUserName?: string;
      relatedEntityType?: CampaignResourceType | null;
      relatedEntityId?: string | null;
      scheduleExceptionApproved?: boolean;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد فعالیت کمپین ندارید.' };
      const campaign = repo.campaigns.find((c) => c.id === params.campaignId && c.workspaceId === activeWorkspaceId);
      if (!campaign) return { ok: false, message: 'کمپین یافت نشد.' };
      if (!params.title.trim()) return { ok: false, message: 'عنوان فعالیت الزامی است.' };
      if (
        params.scheduledAt &&
        (params.scheduledAt < campaign.startAt || params.scheduledAt > campaign.endAt) &&
        !params.scheduleExceptionApproved
      ) {
        return {
          ok: false,
          message: `تاریخ فعالیت باید در بازه کمپین (${campaign.startAt} تا ${campaign.endAt}) باشد یا استثنای زمان‌بندی تأیید شود.`,
        };
      }

      const id = makeId('cact');
      const today = nowIsoDate();
      const activity: CampaignActivity = {
        id,
        workspaceId: activeWorkspaceId,
        campaignId: campaign.id,
        title: params.title.trim(),
        description: params.description.trim(),
        activityType: params.activityType,
        status: 'planned',
        assignedUserId: user.id,
        assignedUserName: params.assignedUserName?.trim() || user.fullName,
        scheduledAt: params.scheduledAt || campaign.startAt,
        startedAt: null,
        completedAt: null,
        relatedEntityType: params.relatedEntityType ?? null,
        relatedEntityId: params.relatedEntityId ?? null,
        scheduleExceptionApproved: params.scheduleExceptionApproved,
        createdAt: today,
        updatedAt: today,
      };

      setRepo((prev) => ({
        ...prev,
        campaignActivities: [...prev.campaignActivities, activity],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: campaign.id,
          action: 'افزودن فعالیت',
          target: activity.title,
          summary: `فعالیت «${activity.title}» برای تاریخ ${activity.scheduledAt} برنامه‌ریزی شد.`,
        }),
      }));
      pushToast({ tone: 'success', title: 'فعالیت کمپین ثبت شد' });
      return { ok: true, message: 'فعالیت ثبت شد.', id };
    },
    [activeWorkspaceId, canManageRole, repo.campaigns, user.id, user.fullName, appendCampaignHistory, pushToast]
  );

  const updateCampaignActivityStatus = useCallback(
    (activityId: string, toStatus: CampaignActivityStatus, completionNotes?: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تغییر وضعیت فعالیت ندارید.' };
      const activity = repo.campaignActivities.find(
        (a) => a.id === activityId && a.workspaceId === activeWorkspaceId
      );
      if (!activity) return { ok: false, message: 'فعالیت یافت نشد.' };

      if (toStatus === 'in_progress' || toStatus === 'completed') {
        const campaignActs = repo.campaignActivities.filter((a) => a.campaignId === activity.campaignId);
        const campaignDeps = repo.campaignActivityDependencies.filter((d) => d.campaignId === activity.campaignId);
        const blockers = getActivityBlockingPredecessors(activityId, campaignActs, campaignDeps);
        if (blockers.length > 0) {
          const msg = `این فعالیت به دلیل تکمیل‌نشدن پیش‌نیاز «${blockers[0].title}» مسدود است.`;
          pushToast({ tone: 'warning', title: 'فعالیت پیش‌نیاز تکمیل نشده', description: msg });
          return { ok: false, message: msg };
        }
      }

      const today = nowIsoDate();
      setRepo((prev) => ({
        ...prev,
        campaignActivities: prev.campaignActivities.map((a) =>
          a.id === activityId
            ? {
                ...a,
                status: toStatus,
                startedAt: toStatus === 'in_progress' && !a.startedAt ? today : a.startedAt,
                completedAt: toStatus === 'completed' ? today : a.completedAt,
                completionNotes: completionNotes?.trim() || a.completionNotes,
                updatedAt: today,
              }
            : a
        ),
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: activity.campaignId,
          action: `تغییر وضعیت فعالیت به ${toStatus}`,
          target: activity.title,
          summary: completionNotes?.trim() || `وضعیت فعالیت «${activity.title}» بروزرسانی شد.`,
        }),
      }));
      pushToast({ tone: toStatus === 'completed' ? 'success' : 'info', title: 'وضعیت فعالیت بروزرسانی شد' });
      return { ok: true, message: 'وضعیت فعالیت تغییر کرد.' };
    },
    [activeWorkspaceId, canManageRole, repo.campaignActivities, repo.campaignActivityDependencies, appendCampaignHistory, pushToast]
  );

  const addCampaignActivityDependency = useCallback(
    (params: {
      campaignId: string;
      predecessorActivityId: string;
      successorActivityId: string;
      dependencyType: CampaignActivityDependency['dependencyType'];
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تعریف وابستگی فعالیت ندارید.' };
      const duplicate = repo.campaignActivityDependencies.some(
        (d) =>
          d.campaignId === params.campaignId &&
          d.predecessorActivityId === params.predecessorActivityId &&
          d.successorActivityId === params.successorActivityId
      );
      if (duplicate) return { ok: false, message: 'این وابستگی قبلاً ثبت شده است.' };

      const candidate: CampaignActivityDependency = {
        id: makeId('cdep'),
        workspaceId: activeWorkspaceId,
        campaignId: params.campaignId,
        predecessorActivityId: params.predecessorActivityId,
        successorActivityId: params.successorActivityId,
        dependencyType: params.dependencyType,
      };
      const check = validateAndDetectCircularDependencies(
        params.campaignId,
        repo.campaignActivities,
        [...repo.campaignActivityDependencies, candidate]
      );
      if (!check.valid) {
        pushToast({ tone: 'warning', title: 'خطای وابستگی چرخه‌ای', description: check.error });
        return { ok: false, message: check.error ?? 'وابستگی نامعتبر است.' };
      }

      setRepo((prev) => ({
        ...prev,
        campaignActivityDependencies: [...prev.campaignActivityDependencies, candidate],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: params.campaignId,
          action: 'تعریف وابستگی فعالیت',
          target: candidate.id,
          summary: 'وابستگی جدید بین دو فعالیت کمپین پس از بررسی نبود چرخه ثبت شد.',
        }),
      }));
      pushToast({ tone: 'success', title: 'وابستگی بین فعالیت‌ها ثبت شد' });
      return { ok: true, message: 'وابستگی ثبت شد.', id: candidate.id };
    },
    [activeWorkspaceId, canManageRole, repo.campaignActivities, repo.campaignActivityDependencies, appendCampaignHistory, pushToast]
  );

  const removeCampaignActivityDependency = useCallback(
    (dependencyId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز حذف وابستگی ندارید.' };
      setRepo((prev) => ({
        ...prev,
        campaignActivityDependencies: prev.campaignActivityDependencies.filter((d) => d.id !== dependencyId),
      }));
      pushToast({ tone: 'info', title: 'وابستگی فعالیت حذف شد' });
      return { ok: true, message: 'وابستگی حذف شد.' };
    },
    [canManageRole, pushToast]
  );

  const linkCampaignResource = useCallback(
    (params: {
      campaignId: string;
      resourceType: CampaignResourceType;
      resourceId: string;
      relationshipType: CampaignResourceLink['relationshipType'];
      customTitle?: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز اتصال منبع به کمپین ندارید.' };
      const campaign = repo.campaigns.find((c) => c.id === params.campaignId && c.workspaceId === activeWorkspaceId);
      if (!campaign) return { ok: false, message: 'کمپین یافت نشد.' };

      const duplicate = repo.campaignResourceLinks.some(
        (l) =>
          l.campaignId === params.campaignId &&
          l.resourceType === params.resourceType &&
          l.resourceId === params.resourceId
      );
      if (duplicate) return { ok: false, message: 'این منبع قبلاً به این کمپین متصل شده است.' };

      // Validate resource existence and strict Workspace ownership
      let titleSnapshot = params.customTitle?.trim() || '';
      if (params.resourceType === 'form') {
        const r = repo.forms.find((x) => x.id === params.resourceId && x.workspaceId === activeWorkspaceId);
        if (!r) return { ok: false, message: 'فرم انتخابی در این فضای کاری یافت نشد.' };
        titleSnapshot = r.title;
      } else if (params.resourceType === 'registrationProgram') {
        const r = repo.registrationPrograms.find(
          (x) => x.id === params.resourceId && x.workspaceId === activeWorkspaceId
        );
        if (!r) return { ok: false, message: 'برنامه ثبت‌نام در این فضای کاری یافت نشد.' };
        titleSnapshot = r.title;
      } else if (params.resourceType === 'survey') {
        const r = repo.surveys.find((x) => x.id === params.resourceId && x.workspaceId === activeWorkspaceId);
        if (!r) return { ok: false, message: 'نظرسنجی انتخابی در این فضای کاری یافت نشد.' };
        titleSnapshot = r.title;
      } else if (params.resourceType === 'event') {
        const r = repo.events.find((x) => x.id === params.resourceId && x.workspaceId === activeWorkspaceId);
        if (!r) return { ok: false, message: 'رویداد انتخابی در این فضای کاری یافت نشد.' };
        titleSnapshot = r.title;
      } else if (params.resourceType === 'competition') {
        const r = repo.competitions.find((x) => x.id === params.resourceId && x.workspaceId === activeWorkspaceId);
        if (!r) return { ok: false, message: 'مسابقه انتخابی در این فضای کاری یافت نشد.' };
        titleSnapshot = r.title;
      } else if (params.resourceType === 'challenge') {
        const r = repo.challenges.find((x) => x.id === params.resourceId && x.workspaceId === activeWorkspaceId);
        if (!r) return { ok: false, message: 'چالش انتخابی در این فضای کاری یافت نشد.' };
        titleSnapshot = r.title;
      } else if (!titleSnapshot) {
        titleSnapshot = `${params.resourceType}:${params.resourceId}`;
      }

      const link: CampaignResourceLink = {
        id: makeId('clnk'),
        workspaceId: activeWorkspaceId,
        campaignId: campaign.id,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        resourceTitleSnapshot: titleSnapshot,
        relationshipType: params.relationshipType,
        attachedAt: nowIsoDate(),
        attachedByUserId: user.id,
      };

      setRepo((prev) => ({
        ...prev,
        campaignResourceLinks: [link, ...prev.campaignResourceLinks],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: campaign.id,
          action: 'اتصال منبع ماژول دیگر',
          target: titleSnapshot,
          summary: `منبع «${titleSnapshot}» بدون تغییر مالکیت ماژول مبدأ به کمپین متصل شد.`,
        }),
      }));
      pushToast({ tone: 'success', title: 'منبع به کمپین متصل شد', description: titleSnapshot });
      return { ok: true, message: 'منبع متصل شد.', id: link.id };
    },
    [activeWorkspaceId, canManageRole, repo, user.id, appendCampaignHistory, pushToast]
  );

  const unlinkCampaignResource = useCallback(
    (linkId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز قطع اتصال منبع ندارید.' };
      const existing = repo.campaignResourceLinks.find((l) => l.id === linkId && l.workspaceId === activeWorkspaceId);
      if (!existing) return { ok: false, message: 'پیوند منبع یافت نشد.' };

      setRepo((prev) => ({
        ...prev,
        campaignResourceLinks: prev.campaignResourceLinks.filter((l) => l.id !== linkId),
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: existing.campaignId,
          action: 'قطع اتصال منبع',
          target: existing.resourceTitleSnapshot,
          summary: `پیوند با «${existing.resourceTitleSnapshot}» حذف شد؛ رکورد اصلی در ماژول خود دست‌نخورده باقی ماند.`,
        }),
      }));
      pushToast({ tone: 'info', title: 'اتصال منبع حذف شد (رکورد اصلی محفوظ است)' });
      return { ok: true, message: 'اتصال حذف شد.' };
    },
    [activeWorkspaceId, canManageRole, repo.campaignResourceLinks, appendCampaignHistory, pushToast]
  );

  const createCampaignCommunication = useCallback(
    (params: {
      campaignId: string;
      title: string;
      messageDraft: string;
      purpose: string;
      audienceId: string | null;
      channel: CommunicationChannel;
      scheduledAt: string;
      relatedActivityId?: string | null;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ثبت ارتباط برنامه‌ریزی‌شده ندارید.' };
      if (!params.title.trim()) return { ok: false, message: 'عنوان پیام الزامی است.' };

      const comm: CampaignCommunication = {
        id: makeId('ccom'),
        workspaceId: activeWorkspaceId,
        campaignId: params.campaignId,
        title: params.title.trim(),
        messageDraft: params.messageDraft.trim(),
        purpose: params.purpose.trim() || 'اطلاع‌رسانی کمپین',
        audienceId: params.audienceId,
        channel: params.channel,
        scheduledAt: params.scheduledAt || nowIsoDate(),
        approvalStatus: 'pending_approval',
        relatedActivityId: params.relatedActivityId ?? null,
        deliveryStatus: 'planned',
        isSimulated: params.channel !== 'manual',
        completedAt: null,
        createdAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        campaignCommunications: [comm, ...prev.campaignCommunications],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: params.campaignId,
          action: 'ثبت ارتباط برنامه‌ریزی‌شده',
          target: comm.title,
          summary: `پیش‌نویس ارتباط در کانال ${comm.channel} در انتظار تأیید ثبت شد.`,
        }),
      }));
      pushToast({ tone: 'success', title: 'ارتباط برنامه‌ریزی‌شده ثبت شد' });
      return { ok: true, message: 'ارتباط ثبت شد.', id: comm.id };
    },
    [activeWorkspaceId, canManageRole, appendCampaignHistory, pushToast]
  );

  const updateCommunicationApproval = useCallback(
    (communicationId: string, approvalStatus: CampaignCommunication['approvalStatus']): MutationOutcome => {
      if (!canReviewRole && !canManageRole) return { ok: false, message: 'مجوز تأیید یا رد پیام ندارید.' };
      const comm = repo.campaignCommunications.find(
        (c) => c.id === communicationId && c.workspaceId === activeWorkspaceId
      );
      if (!comm) return { ok: false, message: 'ارتباط یافت نشد.' };

      setRepo((prev) => ({
        ...prev,
        campaignCommunications: prev.campaignCommunications.map((c) =>
          c.id === communicationId ? { ...c, approvalStatus } : c
        ),
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: comm.campaignId,
          action: approvalStatus === 'approved' ? 'تأیید پیام کمپین' : 'تغییر وضعیت تأیید پیام',
          target: comm.title,
          summary: `وضعیت تأیید ارتباط به ${approvalStatus} تغییر یافت.`,
        }),
      }));
      pushToast({ tone: approvalStatus === 'approved' ? 'success' : 'info', title: 'وضعیت تأیید پیام ثبت شد' });
      return { ok: true, message: 'وضعیت تأیید ثبت شد.' };
    },
    [activeWorkspaceId, canManageRole, canReviewRole, repo.campaignCommunications, appendCampaignHistory, pushToast]
  );

  const markCommunicationSimulatedSent = useCallback(
    (communicationId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز شبیه‌سازی ارسال ندارید.' };
      const comm = repo.campaignCommunications.find(
        (c) => c.id === communicationId && c.workspaceId === activeWorkspaceId
      );
      if (!comm) return { ok: false, message: 'ارتباط یافت نشد.' };
      if (comm.approvalStatus !== 'approved') {
        return { ok: false, message: 'پیش از شبیه‌سازی ارسال، ابتدا پیام باید تأیید شود.' };
      }

      const today = nowIsoDate();
      setRepo((prev) => ({
        ...prev,
        campaignCommunications: prev.campaignCommunications.map((c) =>
          c.id === communicationId
            ? {
                ...c,
                deliveryStatus: 'simulated_sent',
                isSimulated: true,
                completedAt: today,
                completedByName: user.fullName,
              }
            : c
        ),
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: comm.campaignId,
          action: 'ارسال شبیه‌سازی‌شده (Demo)',
          target: comm.title,
          summary: 'ارسال آزمایشی/شبیه‌سازی‌شده ثبت شد (تحویل خارجی واقعی از مرورگر انجام نمی‌شود).',
        }),
      }));
      pushToast({
        tone: 'info',
        title: 'ارسال شبیه‌سازی‌شده ثبت شد',
        description: 'این عملیات صرفاً وضعیت دمو را ثبت می‌کند و ایمیل/پیامک واقعی ارسال نمی‌شود.',
      });
      return { ok: true, message: 'ارسال شبیه‌سازی‌شده ثبت شد.' };
    },
    [activeWorkspaceId, canManageRole, repo.campaignCommunications, user.fullName, appendCampaignHistory, pushToast]
  );

  const markCommunicationManualCompleted = useCallback(
    (communicationId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ثبت اجرای دستی ندارید.' };
      const comm = repo.campaignCommunications.find(
        (c) => c.id === communicationId && c.workspaceId === activeWorkspaceId
      );
      if (!comm) return { ok: false, message: 'ارتباط یافت نشد.' };

      const today = nowIsoDate();
      setRepo((prev) => ({
        ...prev,
        campaignCommunications: prev.campaignCommunications.map((c) =>
          c.id === communicationId
            ? {
                ...c,
                deliveryStatus: 'manual_completed',
                isSimulated: false,
                completedAt: today,
                completedByName: user.fullName,
              }
            : c
        ),
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: comm.campaignId,
          action: 'تکمیل اجرای دستی ارتباط',
          target: comm.title,
          summary: `اطلاع‌رسانی دستی توسط ${user.fullName} تکمیل و ثبت شد.`,
        }),
      }));
      pushToast({ tone: 'success', title: 'اجرای دستی ارتباط ثبت شد' });
      return { ok: true, message: 'اجرای دستی ثبت شد.' };
    },
    [activeWorkspaceId, canManageRole, repo.campaignCommunications, user.fullName, appendCampaignHistory, pushToast]
  );

  const updateCampaignBudget = useCallback(
    (params: {
      campaignId: string;
      plannedAmountToman: number;
      approvedAmountToman: number | null;
      status: CampaignBudget['status'];
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ویرایش بودجه کمپین ندارید.' };
      if (!Number.isInteger(params.plannedAmountToman) || params.plannedAmountToman < 0) {
        return { ok: false, message: 'مبلغ بودجه برنامه‌ریزی‌شده باید عدد صحیح نامنفی (تومان) باشد.' };
      }
      if (
        params.approvedAmountToman !== null &&
        (!Number.isInteger(params.approvedAmountToman) || params.approvedAmountToman < 0)
      ) {
        return { ok: false, message: 'مبلغ بودجه مصوب باید عدد صحیح نامنفی (تومان) باشد.' };
      }

      setRepo((prev) => {
        const exists = prev.campaignBudgets.some(
          (b) => b.campaignId === params.campaignId && b.workspaceId === activeWorkspaceId
        );
        const nextBudgets = exists
          ? prev.campaignBudgets.map((b) =>
              b.campaignId === params.campaignId && b.workspaceId === activeWorkspaceId
                ? {
                    ...b,
                    plannedAmountToman: params.plannedAmountToman,
                    approvedAmountToman: params.approvedAmountToman,
                    status: params.status,
                  }
                : b
            )
          : [
              {
                id: makeId('cbdg'),
                workspaceId: activeWorkspaceId,
                campaignId: params.campaignId,
                plannedAmountToman: params.plannedAmountToman,
                approvedAmountToman: params.approvedAmountToman,
                status: params.status,
              },
              ...prev.campaignBudgets,
            ];
        return {
          ...prev,
          campaigns: prev.campaigns.map((c) =>
            c.id === params.campaignId ? { ...c, plannedBudgetToman: params.plannedAmountToman } : c
          ),
          campaignBudgets: nextBudgets,
          campaignHistory: appendCampaignHistory(prev, {
            campaignId: params.campaignId,
            action: 'بروزرسانی بودجه برنامه‌ریزی',
            target: `${params.plannedAmountToman.toLocaleString('fa-IR')} تومان`,
            summary: 'بودجه برنامه‌ریزی کمپین بروزرسانی شد (مجزا از دفتر کل مالی).',
          }),
        };
      });
      pushToast({ tone: 'success', title: 'بودجه برنامه‌ریزی کمپین ذخیره شد' });
      return { ok: true, message: 'بودجه ذخیره شد.' };
    },
    [activeWorkspaceId, canManageRole, appendCampaignHistory, pushToast]
  );

  const recordCampaignExpense = useCallback(
    (params: {
      campaignId: string;
      category: string;
      description: string;
      amountToman: number;
      isAdjustmentReversal?: boolean;
      incurredAt: string;
      relatedActivityId?: string | null;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ثبت هزینه کمپین ندارید.' };
      const amountCheck = validateExpenseAmount(params.amountToman, params.isAdjustmentReversal);
      if (!amountCheck.valid) {
        pushToast({ tone: 'warning', title: 'مبلغ هزینه نامعتبر', description: amountCheck.reason });
        return { ok: false, message: amountCheck.reason ?? 'مبلغ نامعتبر است.' };
      }
      if (!params.description.trim()) return { ok: false, message: 'شرح هزینه الزامی است.' };

      const exp: CampaignExpense = {
        id: makeId('cexp'),
        workspaceId: activeWorkspaceId,
        campaignId: params.campaignId,
        category: params.category.trim() || 'سایر هزینه‌های کمپین',
        description: params.description.trim(),
        amountToman: params.amountToman,
        isAdjustmentReversal: params.isAdjustmentReversal,
        incurredAt: params.incurredAt || nowIsoDate(),
        status: 'recorded',
        relatedActivityId: params.relatedActivityId ?? null,
        createdByUserId: user.id,
        createdByName: user.fullName,
      };

      setRepo((prev) => ({
        ...prev,
        campaignExpenses: [exp, ...prev.campaignExpenses],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: params.campaignId,
          action: params.isAdjustmentReversal ? 'ثبت تعدیل/برگشت هزینه' : 'ثبت هزینه برنامه‌ریزی کمپین',
          target: `${params.amountToman.toLocaleString('fa-IR')} تومان`,
          summary: `${exp.category}: ${exp.description} (بدون ایجاد سند در دفتر کل مالی)`,
        }),
      }));
      pushToast({ tone: 'success', title: 'هزینه برنامه‌ریزی کمپین ثبت شد' });
      return { ok: true, message: 'هزینه ثبت شد.', id: exp.id };
    },
    [activeWorkspaceId, canManageRole, user.id, user.fullName, appendCampaignHistory, pushToast]
  );

  const updateCampaignExpenseStatus = useCallback(
    (expenseId: string, status: CampaignExpense['status']): MutationOutcome => {
      if (!canReviewRole && !canManageRole) return { ok: false, message: 'مجوز تغییر وضعیت هزینه ندارید.' };
      setRepo((prev) => ({
        ...prev,
        campaignExpenses: prev.campaignExpenses.map((e) => (e.id === expenseId ? { ...e, status } : e)),
      }));
      pushToast({ tone: 'info', title: 'وضعیت هزینه کمپین بروزرسانی شد' });
      return { ok: true, message: 'وضعیت هزینه تغییر کرد.' };
    },
    [canManageRole, canReviewRole, pushToast]
  );

  const recordCampaignAttribution = useCallback(
    (params: {
      campaignId: string;
      outcomeType: AttributionOutcomeType;
      outcomeId: string;
      participantId: string | null;
      attributionRule: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ثبت انتساب نتیجه ندارید.' };
      const duplicate = repo.campaignAttributions.some(
        (a) =>
          a.campaignId === params.campaignId &&
          a.outcomeType === params.outcomeType &&
          a.outcomeId === params.outcomeId
      );
      if (duplicate) return { ok: false, message: 'این نتیجه قبلاً به همین کمپین منتسب شده است.' };

      const attr: CampaignAttribution = {
        id: makeId('cattr'),
        workspaceId: activeWorkspaceId,
        campaignId: params.campaignId,
        outcomeType: params.outcomeType,
        outcomeId: params.outcomeId,
        participantId: params.participantId,
        attributionSource: 'manual',
        attributionRule: params.attributionRule.trim() || 'انتساب دستی توسط مدیر کمپین',
        createdAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        campaignAttributions: [attr, ...prev.campaignAttributions],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: params.campaignId,
          action: 'ثبت انتساب نتیجه',
          target: `${params.outcomeType}:${params.outcomeId}`,
          summary: attr.attributionRule,
        }),
      }));
      pushToast({ tone: 'success', title: 'انتساب نتیجه به کمپین ثبت شد' });
      return { ok: true, message: 'انتساب ثبت شد.', id: attr.id };
    },
    [activeWorkspaceId, canManageRole, repo.campaignAttributions, appendCampaignHistory, pushToast]
  );

  const addCampaignMember = useCallback(
    (params: {
      campaignId: string;
      userId: string;
      userName: string;
      role: CampaignTeamRole;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز مدیریت تیم کمپین ندارید.' };
      const duplicate = repo.campaignMemberships.some(
        (m) => m.campaignId === params.campaignId && m.userId === params.userId && m.status === 'active'
      );
      if (duplicate) return { ok: false, message: 'این کاربر هم‌اکنون در تیم کمپین عضو است.' };

      const mem: CampaignMembership = {
        id: makeId('cmem'),
        campaignId: params.campaignId,
        workspaceId: activeWorkspaceId,
        userId: params.userId,
        userName: params.userName.trim(),
        role: params.role,
        assignedAt: nowIsoDate(),
        status: 'active',
      };
      setRepo((prev) => ({
        ...prev,
        campaignMemberships: [...prev.campaignMemberships, mem],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: params.campaignId,
          action: 'افزودن عضو تیم کمپین',
          target: mem.userName,
          summary: `نقش «${mem.role}» برای ${mem.userName} ثبت شد (دسترسی فضای کاری تغییر نمی‌کند).`,
        }),
      }));
      pushToast({ tone: 'success', title: 'عضو به تیم کمپین اضافه شد' });
      return { ok: true, message: 'عضو اضافه شد.', id: mem.id };
    },
    [activeWorkspaceId, canManageRole, repo.campaignMemberships, appendCampaignHistory, pushToast]
  );

  const removeCampaignMember = useCallback(
    (membershipId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز حذف عضو تیم کمپین ندارید.' };
      setRepo((prev) => ({
        ...prev,
        campaignMemberships: prev.campaignMemberships.map((m) =>
          m.id === membershipId ? { ...m, status: 'removed' } : m
        ),
      }));
      pushToast({ tone: 'info', title: 'عضو از تیم کمپین حذف شد' });
      return { ok: true, message: 'عضو حذف شد.' };
    },
    [canManageRole, pushToast]
  );

  const createTemplateFromCampaign = useCallback(
    (campaignId: string, templateName: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ساخت قالب کمپین ندارید.' };
      const campaign = repo.campaigns.find((c) => c.id === campaignId && c.workspaceId === activeWorkspaceId);
      if (!campaign) return { ok: false, message: 'کمپین یافت نشد.' };
      const cleanName = templateName.trim();
      if (!cleanName) return { ok: false, message: 'نام قالب الزامی است.' };

      const goals = repo.campaignGoals.filter((g) => g.campaignId === campaign.id && g.status !== 'cancelled');
      const acts = repo.campaignActivities.filter((a) => a.campaignId === campaign.id && a.status !== 'cancelled');
      const deps = repo.campaignActivityDependencies.filter((d) => d.campaignId === campaign.id);
      const links = repo.campaignResourceLinks.filter((l) => l.campaignId === campaign.id);

      const baseMs = new Date(`${campaign.startAt}T00:00:00Z`).getTime();
      const actKeyMap = new Map<string, string>();
      const activityDefinitions = acts.map((a, idx) => {
        const tempKey = `act_${idx + 1}`;
        actKeyMap.set(a.id, tempKey);
        const curMs = new Date(`${a.scheduledAt}T00:00:00Z`).getTime();
        const offset = Number.isNaN(baseMs) || Number.isNaN(curMs) ? idx * 3 : Math.max(0, Math.round((curMs - baseMs) / 86400000));
        return {
          tempKey,
          title: a.title,
          description: a.description,
          activityType: a.activityType,
          relativeDayOffset: offset,
        };
      });

      const dependencyDefinitions = deps
        .map((d) => {
          const pred = actKeyMap.get(d.predecessorActivityId);
          const succ = actKeyMap.get(d.successorActivityId);
          if (!pred || !succ) return null;
          return {
            predecessorTempKey: pred,
            successorTempKey: succ,
            dependencyType: d.dependencyType,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const tpl: CampaignTemplate = {
        id: makeId('ctpl'),
        workspaceId: activeWorkspaceId,
        name: cleanName,
        campaignType: campaign.campaignType,
        description: campaign.description,
        objective: campaign.objective,
        defaultGoals: goals.map((g) => ({
          name: g.name,
          metricKey: g.metricKey,
          targetValue: g.targetValue,
          unit: g.unit,
          measurementSource: g.measurementSource,
        })),
        activityDefinitions,
        dependencyDefinitions,
        suggestedResourceTypes: Array.from(new Set(links.map((l) => l.resourceType))),
        archived: false,
        createdAt: nowIsoDate(),
      };

      setRepo((prev) => ({
        ...prev,
        campaignTemplates: [tpl, ...prev.campaignTemplates],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: campaign.id,
          action: 'ذخیره به عنوان قالب کمپین',
          target: cleanName,
          summary: `ساختار اهداف و ${activityDefinitions.length} فعالیت (بدون کپی مخاطبان یا نتایج) به عنوان قالب ذخیره شد.`,
        }),
      }));
      pushToast({ tone: 'success', title: 'قالب جدید کمپین ذخیره شد', description: cleanName });
      return { ok: true, message: 'قالب ذخیره شد.', id: tpl.id };
    },
    [activeWorkspaceId, canManageRole, repo, appendCampaignHistory, pushToast]
  );

  const createCampaignFromTemplate = useCallback(
    (params: {
      templateId: string;
      name: string;
      code: string;
      startAt: string;
      endAt: string;
      plannedBudgetToman: number;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ساخت کمپین از قالب ندارید.' };
      const template = repo.campaignTemplates.find(
        (t) => t.id === params.templateId && t.workspaceId === activeWorkspaceId && !t.archived
      );
      if (!template) return { ok: false, message: 'قالب انتخابی یافت نشد یا بایگانی شده است.' };
      if (!params.name.trim()) return { ok: false, message: 'نام کمپین جدید الزامی است.' };
      if (!isCampaignCodeUnique(repo.campaigns, activeWorkspaceId, params.code)) {
        return { ok: false, message: `کد «${params.code}» در این فضای کاری تکراری است.` };
      }
      const sched = validateCampaignSchedule(params.startAt, params.endAt);
      if (!sched.valid) return { ok: false, message: sched.reason ?? 'بازه زمانی نامعتبر است.' };

      const built = instantiateCampaignFromTemplate({
        template,
        workspaceId: activeWorkspaceId,
        name: params.name,
        code: params.code,
        ownerUserId: user.id,
        ownerName: user.fullName,
        startAt: params.startAt,
        endAt: params.endAt,
        plannedBudgetToman: params.plannedBudgetToman,
        nowIso: nowIsoDate(),
        idFactory: makeId,
      });

      const ownerMembership: CampaignMembership = {
        id: makeId('cmem'),
        campaignId: built.campaign.id,
        workspaceId: activeWorkspaceId,
        userId: user.id,
        userName: user.fullName,
        role: 'owner',
        assignedAt: nowIsoDate(),
        status: 'active',
      };

      setRepo((prev) => ({
        ...prev,
        campaigns: [built.campaign, ...prev.campaigns],
        campaignMemberships: [ownerMembership, ...prev.campaignMemberships],
        campaignGoals: [...built.goals, ...prev.campaignGoals],
        campaignActivities: [...prev.campaignActivities, ...built.activities],
        campaignActivityDependencies: [...prev.campaignActivityDependencies, ...built.dependencies],
        campaignBudgets: [built.budget, ...prev.campaignBudgets],
        campaignHistory: appendCampaignHistory(prev, {
          campaignId: built.campaign.id,
          action: 'ایجاد کمپین از قالب',
          target: template.name,
          summary: `${built.goals.length} هدف، ${built.activities.length} فعالیت و ${built.dependencies.length} وابستگی با شناسه‌های کاملاً جدید ایجاد شد.`,
        }),
      }));
      pushToast({
        tone: 'success',
        title: 'کمپین جدید از قالب ایجاد شد',
        description: `${built.campaign.name} (${built.activities.length} فعالیت با وابستگی‌های نگاشت‌شده)`,
      });
      return { ok: true, message: 'کمپین از قالب ایجاد شد.', id: built.campaign.id };
    },
    [activeWorkspaceId, canManageRole, repo.campaignTemplates, repo.campaigns, user.id, user.fullName, appendCampaignHistory, pushToast]
  );

  const archiveCampaignTemplate = useCallback(
    (templateId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز بایگانی قالب ندارید.' };
      setRepo((prev) => ({
        ...prev,
        campaignTemplates: prev.campaignTemplates.map((t) =>
          t.id === templateId ? { ...t, archived: true } : t
        ),
      }));
      pushToast({ tone: 'info', title: 'قالب کمپین بایگانی شد' });
      return { ok: true, message: 'قالب بایگانی شد.' };
    },
    [canManageRole, pushToast]
  );

  /* ---------- Storage Export / Import / Reset ---------- */

  const dismissRecoveryNotice = useCallback(() => setLastRecoveryNotice(null), []);

  const exportRepositoryJson = useCallback(() => JSON.stringify(repo, null, 2), [repo]);

  const exportRepositoryBackup = useCallback(
    () =>
      JSON.stringify(
        buildRepositoryBackupSnapshot(repo, activeWorkspaceId, new Date().toISOString()),
        null,
        2
      ),
    [repo, activeWorkspaceId]
  );

  const importRepositoryJson = useCallback(
    (jsonText: string): MutationOutcome => {
      try {
        const normalized = normalizeRepositoryState(JSON.parse(jsonText));
        if (!normalized) {
          return { ok: false, message: 'ساختار JSON معتبر نیست.' };
        }
        setRepo(normalized);
        setLastRecoveryNotice(null);
        pushToast({ tone: 'success', title: 'داده‌های مخزن بازیابی شد' });
        return { ok: true, message: 'بازیابی انجام شد.' };
      } catch {
        return { ok: false, message: 'خطا در خواندن فایل JSON.' };
      }
    },
    [pushToast]
  );

  const restoreRepositoryFromBackup = useCallback(
    (jsonText: string): MutationOutcome => {
      const validation = validateRepositoryBackupJson(jsonText);
      if (!validation.ok || !validation.envelope?.repositoryState) {
        return { ok: false, message: validation.errors.join(' ') || 'فایل پشتیبان معتبر نیست.' };
      }
      const normalized = normalizeRepositoryState(validation.envelope.repositoryState);
      if (!normalized) {
        return { ok: false, message: 'نسخه اسکیما یا ساختار مخزن در فایل پشتیبان معتبر نیست.' };
      }
      setRepo(normalized);
      setLastRecoveryNotice(null);
      pushToast({
        tone: 'success',
        title: 'پشتیبان مخزن با موفقیت بازیابی شد',
        description: `نسخه اسکیما ${normalized.schemaVersion} بارگذاری و اعتبارسنجی شد.`,
      });
      return { ok: true, message: 'بازیابی پشتیبان با موفقیت انجام شد.' };
    },
    [pushToast]
  );

  const resetDemoRepository = useCallback(() => {
    const fresh = createInitialEngagementSeed();
    setRepo(fresh);
    setLastRecoveryNotice(null);
    pushToast({ tone: 'info', title: 'داده‌های اولیه بازنشانی شدند' });
  }, [pushToast]);

  // Workspace-scoped selectors (Strict Workspace ownership isolation!)
  const wsForms = useMemo(() => repo.forms.filter((x) => x.workspaceId === activeWorkspaceId), [repo.forms, activeWorkspaceId]);
  const wsSubmissions = useMemo(() => repo.formSubmissions.filter((x) => x.workspaceId === activeWorkspaceId), [repo.formSubmissions, activeWorkspaceId]);
  const wsPrograms = useMemo(() => repo.registrationPrograms.filter((x) => x.workspaceId === activeWorkspaceId), [repo.registrationPrograms, activeWorkspaceId]);
  const wsRegistrations = useMemo(() => repo.registrations.filter((x) => x.workspaceId === activeWorkspaceId), [repo.registrations, activeWorkspaceId]);
  const wsSurveys = useMemo(() => repo.surveys.filter((x) => x.workspaceId === activeWorkspaceId), [repo.surveys, activeWorkspaceId]);
  const wsSurveyResponses = useMemo(() => repo.surveyResponses.filter((x) => x.workspaceId === activeWorkspaceId), [repo.surveyResponses, activeWorkspaceId]);
  const wsEvents = useMemo(() => repo.events.filter((x) => x.workspaceId === activeWorkspaceId), [repo.events, activeWorkspaceId]);
  const wsAttendances = useMemo(() => repo.eventAttendances.filter((x) => x.workspaceId === activeWorkspaceId), [repo.eventAttendances, activeWorkspaceId]);
  const wsCompetitions = useMemo(() => repo.competitions.filter((x) => x.workspaceId === activeWorkspaceId), [repo.competitions, activeWorkspaceId]);
  const wsEntries = useMemo(() => repo.competitionEntries.filter((x) => x.workspaceId === activeWorkspaceId), [repo.competitionEntries, activeWorkspaceId]);
  const wsEvaluations = useMemo(() => repo.judgeEvaluations.filter((x) => x.workspaceId === activeWorkspaceId), [repo.judgeEvaluations, activeWorkspaceId]);
  const wsChallenges = useMemo(() => repo.challenges.filter((x) => x.workspaceId === activeWorkspaceId), [repo.challenges, activeWorkspaceId]);
  const wsParticipations = useMemo(() => repo.challengeParticipations.filter((x) => x.workspaceId === activeWorkspaceId), [repo.challengeParticipations, activeWorkspaceId]);
  const wsProgressRecords = useMemo(() => repo.challengeProgressRecords.filter((x) => x.workspaceId === activeWorkspaceId), [repo.challengeProgressRecords, activeWorkspaceId]);
  const wsEvidences = useMemo(() => repo.challengeEvidences.filter((x) => x.workspaceId === activeWorkspaceId), [repo.challengeEvidences, activeWorkspaceId]);
  const wsTeams = useMemo(() => repo.teams.filter((x) => x.workspaceId === activeWorkspaceId), [repo.teams, activeWorkspaceId]);
  const wsActivities = useMemo(() => repo.activityRecords.filter((x) => x.workspaceId === activeWorkspaceId), [repo.activityRecords, activeWorkspaceId]);

  const wsCampaigns = useMemo(() => repo.campaigns.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaigns, activeWorkspaceId]);
  const wsCampaignMemberships = useMemo(() => repo.campaignMemberships.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignMemberships, activeWorkspaceId]);
  const wsCampaignGoals = useMemo(() => repo.campaignGoals.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignGoals, activeWorkspaceId]);
  const wsAudiences = useMemo(() => repo.audiences.filter((x) => x.workspaceId === activeWorkspaceId), [repo.audiences, activeWorkspaceId]);
  const wsAudienceMemberships = useMemo(() => repo.audienceMemberships.filter((x) => x.workspaceId === activeWorkspaceId), [repo.audienceMemberships, activeWorkspaceId]);
  const wsCampaignAudiences = useMemo(() => repo.campaignAudiences.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignAudiences, activeWorkspaceId]);
  const wsParticipantConsents = useMemo(() => repo.participantConsents.filter((x) => x.workspaceId === activeWorkspaceId), [repo.participantConsents, activeWorkspaceId]);
  const wsCampaignActivities = useMemo(() => repo.campaignActivities.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignActivities, activeWorkspaceId]);
  const wsCampaignActivityDependencies = useMemo(() => repo.campaignActivityDependencies.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignActivityDependencies, activeWorkspaceId]);
  const wsCampaignResourceLinks = useMemo(() => repo.campaignResourceLinks.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignResourceLinks, activeWorkspaceId]);
  const wsCampaignCommunications = useMemo(() => repo.campaignCommunications.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignCommunications, activeWorkspaceId]);
  const wsCampaignBudgets = useMemo(() => repo.campaignBudgets.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignBudgets, activeWorkspaceId]);
  const wsCampaignExpenses = useMemo(() => repo.campaignExpenses.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignExpenses, activeWorkspaceId]);
  const wsCampaignMetricObservations = useMemo(() => repo.campaignMetricObservations.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignMetricObservations, activeWorkspaceId]);
  const wsCampaignAttributions = useMemo(() => repo.campaignAttributions.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignAttributions, activeWorkspaceId]);
  const wsCampaignHistory = useMemo(() => repo.campaignHistory.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignHistory, activeWorkspaceId]);
  const wsCampaignTemplates = useMemo(() => repo.campaignTemplates.filter((x) => x.workspaceId === activeWorkspaceId), [repo.campaignTemplates, activeWorkspaceId]);

  const value = useMemo<EngagementContextValue>(
    () => ({
      repo,
      activeWorkspaceId,
      demoRole,
      setDemoRole,
      canManageRole,
      canReviewRole,
      canJudgeRole,
      wsForms,
      wsSubmissions,
      wsPrograms,
      wsRegistrations,
      wsSurveys,
      wsSurveyResponses,
      wsEvents,
      wsAttendances,
      wsCompetitions,
      wsEntries,
      wsEvaluations,
      wsChallenges,
      wsParticipations,
      wsProgressRecords,
      wsEvidences,
      wsTeams,
      wsActivities,
      wsCampaigns,
      wsCampaignMemberships,
      wsCampaignGoals,
      wsAudiences,
      wsAudienceMemberships,
      wsCampaignAudiences,
      wsParticipantConsents,
      wsCampaignActivities,
      wsCampaignActivityDependencies,
      wsCampaignResourceLinks,
      wsCampaignCommunications,
      wsCampaignBudgets,
      wsCampaignExpenses,
      wsCampaignMetricObservations,
      wsCampaignAttributions,
      wsCampaignHistory,
      wsCampaignTemplates,
      upsertParticipant,
      createTeam,
      updateTeamMembers,
      createForm,
      duplicateForm,
      updateFormMeta,
      publishNewFormVersion,
      submitFormResponse,
      reviewFormSubmission,
      withdrawFormSubmission,
      createRegistrationProgram,
      registerParticipant,
      transitionRegistration,
      promoteWaitlistedRegistration,
      createSurvey,
      duplicateSurvey,
      updateSurveyStatus,
      submitSurveyResponse,
      createEvent,
      duplicateEvent,
      updateEventStatus,
      updateEventRegistrationState,
      addEventSession,
      recordEventAttendance,
      linkSurveyToEvent,
      createCompetition,
      duplicateCompetition,
      updateCompetitionStatus,
      addCompetitionCategory,
      addCompetitionJudge,
      assignEntriesToJudge,
      submitCompetitionEntry,
      withdrawCompetitionEntry,
      recordJudgeEvaluation,
      adjustEntryScore,
      publishCompetitionResults,
      createChallenge,
      joinChallenge,
      recordChallengeProgress,
      submitChallengeEvidence,
      reviewChallengeEvidence,
      withdrawChallengeParticipation,
      createCampaign,
      updateCampaign,
      transitionCampaignStatus,
      createCampaignGoal,
      updateCampaignGoalStatus,
      recordManualGoalObservation,
      createAudience,
      addAudienceMember,
      removeAudienceMember,
      refreshDynamicAudience,
      attachAudienceToCampaign,
      detachAudienceFromCampaign,
      upsertParticipantConsent,
      createCampaignActivity,
      updateCampaignActivityStatus,
      addCampaignActivityDependency,
      removeCampaignActivityDependency,
      linkCampaignResource,
      unlinkCampaignResource,
      createCampaignCommunication,
      updateCommunicationApproval,
      markCommunicationSimulatedSent,
      markCommunicationManualCompleted,
      updateCampaignBudget,
      recordCampaignExpense,
      updateCampaignExpenseStatus,
      recordCampaignAttribution,
      addCampaignMember,
      removeCampaignMember,
      createTemplateFromCampaign,
      createCampaignFromTemplate,
      archiveCampaignTemplate,
      lastRecoveryNotice,
      dismissRecoveryNotice,
      exportRepositoryJson,
      exportRepositoryBackup,
      importRepositoryJson,
      restoreRepositoryFromBackup,
      resetDemoRepository,
      updateRepo: setRepo,
    }),
    [
      repo,
      setRepo,
      activeWorkspaceId,
      demoRole,
      canManageRole,
      canReviewRole,
      canJudgeRole,
      wsForms,
      wsSubmissions,
      wsPrograms,
      wsRegistrations,
      wsSurveys,
      wsSurveyResponses,
      wsEvents,
      wsAttendances,
      wsCompetitions,
      wsEntries,
      wsEvaluations,
      wsChallenges,
      wsParticipations,
      wsProgressRecords,
      wsEvidences,
      wsTeams,
      wsActivities,
      wsCampaigns,
      wsCampaignMemberships,
      wsCampaignGoals,
      wsAudiences,
      wsAudienceMemberships,
      wsCampaignAudiences,
      wsParticipantConsents,
      wsCampaignActivities,
      wsCampaignActivityDependencies,
      wsCampaignResourceLinks,
      wsCampaignCommunications,
      wsCampaignBudgets,
      wsCampaignExpenses,
      wsCampaignMetricObservations,
      wsCampaignAttributions,
      wsCampaignHistory,
      wsCampaignTemplates,
      upsertParticipant,
      createTeam,
      updateTeamMembers,
      createForm,
      duplicateForm,
      updateFormMeta,
      publishNewFormVersion,
      submitFormResponse,
      reviewFormSubmission,
      withdrawFormSubmission,
      createRegistrationProgram,
      registerParticipant,
      transitionRegistration,
      promoteWaitlistedRegistration,
      createSurvey,
      duplicateSurvey,
      updateSurveyStatus,
      submitSurveyResponse,
      createEvent,
      duplicateEvent,
      updateEventStatus,
      updateEventRegistrationState,
      addEventSession,
      recordEventAttendance,
      linkSurveyToEvent,
      createCompetition,
      duplicateCompetition,
      updateCompetitionStatus,
      addCompetitionCategory,
      addCompetitionJudge,
      assignEntriesToJudge,
      submitCompetitionEntry,
      withdrawCompetitionEntry,
      recordJudgeEvaluation,
      adjustEntryScore,
      publishCompetitionResults,
      createChallenge,
      joinChallenge,
      recordChallengeProgress,
      submitChallengeEvidence,
      reviewChallengeEvidence,
      withdrawChallengeParticipation,
      createCampaign,
      updateCampaign,
      transitionCampaignStatus,
      createCampaignGoal,
      updateCampaignGoalStatus,
      recordManualGoalObservation,
      createAudience,
      addAudienceMember,
      removeAudienceMember,
      refreshDynamicAudience,
      attachAudienceToCampaign,
      detachAudienceFromCampaign,
      upsertParticipantConsent,
      createCampaignActivity,
      updateCampaignActivityStatus,
      addCampaignActivityDependency,
      removeCampaignActivityDependency,
      linkCampaignResource,
      unlinkCampaignResource,
      createCampaignCommunication,
      updateCommunicationApproval,
      markCommunicationSimulatedSent,
      markCommunicationManualCompleted,
      updateCampaignBudget,
      recordCampaignExpense,
      updateCampaignExpenseStatus,
      recordCampaignAttribution,
      addCampaignMember,
      removeCampaignMember,
      createTemplateFromCampaign,
      createCampaignFromTemplate,
      archiveCampaignTemplate,
      lastRecoveryNotice,
      dismissRecoveryNotice,
      exportRepositoryJson,
      exportRepositoryBackup,
      importRepositoryJson,
      restoreRepositoryFromBackup,
      resetDemoRepository,
    ]
  );

  return <EngagementContext.Provider value={value}>{children}</EngagementContext.Provider>;
};

export function useEngagement() {
  const ctx = useContext(EngagementContext);
  if (!ctx) throw new Error('useEngagement must be used inside EngagementProvider');
  return ctx;
}
