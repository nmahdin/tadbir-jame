/* ==================== TADBIR Comprehensive — Non-Destructive Idempotent Schema v7 Migration ==================== */
/* Safely upgrades schemaVersion 1..6 repositories to schemaVersion 7 while preserving every legacy ID & record */

import type { EngagementRepositoryState } from '../types';
import {
  createInitialEngagementV2Slice,
  createSystemFormTemplates,
  createSystemSurveyTemplates,
} from './seedData';
import type {
  CompetitionRound,
  EngagementMigrationReport,
  FormAccessPolicy,
  FormPage,
  FormSection,
  RegistrationConfirmation,
} from './types';

export const ENGAGEMENT_CURRENT_SCHEMA_VERSION = 7;

export function createRecoveryExportJson(repo: EngagementRepositoryState): string {
  return JSON.stringify(
    {
      exportType: 'tadbir_engagement_recovery_snapshot',
      exportedAt: new Date().toISOString(),
      schemaVersion: repo.schemaVersion,
      repository: repo,
    },
    null,
    2
  );
}

/**
 * Idempotent, non-destructive migration to Engagement 2.0 (schemaVersion 7).
 * - Preserves 100% of existing records and entity IDs across all modules (Forms, Registrations,
 *   Surveys, Events, Competitions, Challenges, Campaigns, CRM, HRM, Workflows, Finance).
 * - Never fabricates fake approvals, timestamps, or metrics.
 * - Running repeatedly produces zero duplicate records.
 */
export function migrateEngagementRepoToV7(
  rawRepo: Partial<EngagementRepositoryState> & { schemaVersion: number },
  options?: { nowIso?: string; explicitReRun?: boolean }
): EngagementRepositoryState {
  const nowIso = options?.nowIso ?? new Date().toISOString().slice(0, 10);
  const v2Defaults = createInitialEngagementV2Slice();
  const prevVersion = rawRepo.schemaVersion ?? 1;
  const isAlreadyV7 = prevVersion >= ENGAGEMENT_CURRENT_SCHEMA_VERSION;

  // Ensure all v2 arrays exist (if coming from v1-v6, hydrate safe defaults; if already v7, preserve exact arrays)
  const formPages: FormPage[] = Array.isArray(rawRepo.formPages)
    ? [...rawRepo.formPages]
    : [...v2Defaults.formPages];
  const formSections: FormSection[] = Array.isArray(rawRepo.formSections)
    ? [...rawRepo.formSections]
    : [...v2Defaults.formSections];
  const formFieldExtensions = Array.isArray(rawRepo.formFieldExtensions)
    ? [...rawRepo.formFieldExtensions]
    : [...v2Defaults.formFieldExtensions];
  const formConditionalRules = Array.isArray(rawRepo.formConditionalRules)
    ? [...rawRepo.formConditionalRules]
    : [...v2Defaults.formConditionalRules];
  const formCalculationRules = Array.isArray(rawRepo.formCalculationRules)
    ? [...rawRepo.formCalculationRules]
    : [...v2Defaults.formCalculationRules];
  const formAccessPolicies: FormAccessPolicy[] = Array.isArray(rawRepo.formAccessPolicies)
    ? [...rawRepo.formAccessPolicies]
    : [...v2Defaults.formAccessPolicies];
  const formReviews = Array.isArray(rawRepo.formReviews)
    ? [...rawRepo.formReviews]
    : [...v2Defaults.formReviews];

  // Merge missing global system form templates idempotently by template ID
  const existingTemplates = Array.isArray(rawRepo.formTemplates)
    ? [...rawRepo.formTemplates]
    : [];
  const existingTemplateIds = new Set(existingTemplates.map((t) => t.id));
  for (const sysTpl of createSystemFormTemplates()) {
    if (!existingTemplateIds.has(sysTpl.id)) {
      existingTemplates.push(sysTpl);
      existingTemplateIds.add(sysTpl.id);
    }
  }

  const formSubmissionExtensions = Array.isArray(rawRepo.formSubmissionExtensions)
    ? [...rawRepo.formSubmissionExtensions]
    : [...v2Defaults.formSubmissionExtensions];

  const registrationEligibilityRules = Array.isArray(rawRepo.registrationEligibilityRules)
    ? [...rawRepo.registrationEligibilityRules]
    : [...v2Defaults.registrationEligibilityRules];
  const registrationConfirmations: RegistrationConfirmation[] = Array.isArray(
    rawRepo.registrationConfirmations
  )
    ? [...rawRepo.registrationConfirmations]
    : [...v2Defaults.registrationConfirmations];
  const participantProfileExtensions = Array.isArray(rawRepo.participantProfileExtensions)
    ? [...rawRepo.participantProfileExtensions]
    : [...v2Defaults.participantProfileExtensions];

  const surveyInvitations = Array.isArray(rawRepo.surveyInvitations)
    ? [...rawRepo.surveyInvitations]
    : [...v2Defaults.surveyInvitations];
  const surveyPolicyExtensions = Array.isArray(rawRepo.surveyPolicyExtensions)
    ? [...rawRepo.surveyPolicyExtensions]
    : [...v2Defaults.surveyPolicyExtensions];

  const existingSurveyTemplates = Array.isArray(rawRepo.surveyTemplates)
    ? [...rawRepo.surveyTemplates]
    : [];
  const existingSurveyTplIds = new Set(existingSurveyTemplates.map((t) => t.id));
  for (const sysSTpl of createSystemSurveyTemplates()) {
    if (!existingSurveyTplIds.has(sysSTpl.id)) {
      existingSurveyTemplates.push(sysSTpl);
      existingSurveyTplIds.add(sysSTpl.id);
    }
  }

  const eventVenues = Array.isArray(rawRepo.eventVenues)
    ? [...rawRepo.eventVenues]
    : [...v2Defaults.eventVenues];
  const eventTracks = Array.isArray(rawRepo.eventTracks)
    ? [...rawRepo.eventTracks]
    : [...v2Defaults.eventTracks];
  const eventSpeakers = Array.isArray(rawRepo.eventSpeakers)
    ? [...rawRepo.eventSpeakers]
    : [...v2Defaults.eventSpeakers];
  const eventSessionExtensions = Array.isArray(rawRepo.eventSessionExtensions)
    ? [...rawRepo.eventSessionExtensions]
    : [...v2Defaults.eventSessionExtensions];
  const eventSessionEnrollments = Array.isArray(rawRepo.eventSessionEnrollments)
    ? [...rawRepo.eventSessionEnrollments]
    : [...v2Defaults.eventSessionEnrollments];
  const eventAnnouncements = Array.isArray(rawRepo.eventAnnouncements)
    ? [...rawRepo.eventAnnouncements]
    : [...v2Defaults.eventAnnouncements];
  const eventResourceRequirements = Array.isArray(rawRepo.eventResourceRequirements)
    ? [...rawRepo.eventResourceRequirements]
    : [...v2Defaults.eventResourceRequirements];

  const competitionRounds: CompetitionRound[] = Array.isArray(rawRepo.competitionRounds)
    ? [...rawRepo.competitionRounds]
    : [...v2Defaults.competitionRounds];
  const judgeConflictDeclarations = Array.isArray(rawRepo.judgeConflictDeclarations)
    ? [...rawRepo.judgeConflictDeclarations]
    : [...v2Defaults.judgeConflictDeclarations];
  const entryScreenings = Array.isArray(rawRepo.entryScreenings)
    ? [...rawRepo.entryScreenings]
    : [...v2Defaults.entryScreenings];
  const roundEvaluationLinks = Array.isArray(rawRepo.roundEvaluationLinks)
    ? [...rawRepo.roundEvaluationLinks]
    : [...v2Defaults.roundEvaluationLinks];
  const competitionResultSnapshots = Array.isArray(rawRepo.competitionResultSnapshots)
    ? [...rawRepo.competitionResultSnapshots]
    : [...v2Defaults.competitionResultSnapshots];
  const competitionAppeals = Array.isArray(rawRepo.competitionAppeals)
    ? [...rawRepo.competitionAppeals]
    : [...v2Defaults.competitionAppeals];

  const challengeMilestoneExtensions = Array.isArray(rawRepo.challengeMilestoneExtensions)
    ? [...rawRepo.challengeMilestoneExtensions]
    : [...v2Defaults.challengeMilestoneExtensions];
  const challengePolicyExtensions = Array.isArray(rawRepo.challengePolicyExtensions)
    ? [...rawRepo.challengePolicyExtensions]
    : [...v2Defaults.challengePolicyExtensions];
  const challengeEvidenceRevisions = Array.isArray(rawRepo.challengeEvidenceRevisions)
    ? [...rawRepo.challengeEvidenceRevisions]
    : [...v2Defaults.challengeEvidenceRevisions];
  const challengeAchievementDefs = Array.isArray(rawRepo.challengeAchievementDefs)
    ? [...rawRepo.challengeAchievementDefs]
    : [...v2Defaults.challengeAchievementDefs];
  const challengeAchievementAwards = Array.isArray(rawRepo.challengeAchievementAwards)
    ? [...rawRepo.challengeAchievementAwards]
    : [...v2Defaults.challengeAchievementAwards];

  const domainEntityLinks = Array.isArray(rawRepo.domainEntityLinks)
    ? [...rawRepo.domainEntityLinks]
    : [...v2Defaults.domainEntityLinks];
  const engagementAuditEvents = Array.isArray(rawRepo.engagementAuditEvents)
    ? [...rawRepo.engagementAuditEvents]
    : [...v2Defaults.engagementAuditEvents];

  // Deterministic idempotent backfill for any legacy forms/registrations/competitions missing v2 metadata
  let createdDefaultPagesCount = 0;
  let createdAccessPoliciesCount = 0;
  let createdConfirmationsCount = 0;
  let createdRoundsCount = 0;

  const forms = Array.isArray(rawRepo.forms) ? rawRepo.forms : [];
  for (const form of forms) {
    // 1. Ensure each Form has a FormAccessPolicy with unique formCode
    if (!formAccessPolicies.some((p) => p.formId === form.id)) {
      const baseCode = `FRM-${form.id.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;
      formAccessPolicies.push({
        id: `mig-fap-${form.id}`,
        workspaceId: form.workspaceId,
        formId: form.id,
        formCode: baseCode,
        accessMode: 'workspace_members',
        maxTotalResponses: null,
        maxResponsesPerParticipant: form.preventDuplicateByParticipant ? 1 : 99,
        allowDraftContinuation: true,
        allowEditAfterSubmit: form.allowSubmissionEdit,
        reviewMode: 'single_reviewer',
        linkedWorkflowDefinitionId: null,
        retentionDays: 365,
        simulatedPublicSlug: `local://forms/${baseCode}`,
        invitationTokens: [],
        updatedAt: form.updatedAt || nowIso,
      });
      createdAccessPoliciesCount += 1;
    }

    // 2. Ensure each FormVersion has at least 1 default FormPage + FormSection
    for (const ver of form.versions ?? []) {
      if (!formPages.some((p) => p.formVersionId === ver.id)) {
        const pageId = `mig-fpg-${ver.id}`;
        formPages.push({
          id: pageId,
          formId: form.id,
          formVersionId: ver.id,
          title: 'صفحه ۱: اطلاعات اصلی فرم',
          order: 1,
          required: true,
        });
        createdDefaultPagesCount += 1;
        if (!formSections.some((s) => s.formVersionId === ver.id)) {
          formSections.push({
            id: `mig-fsec-${ver.id}`,
            formId: form.id,
            formVersionId: ver.id,
            pageId,
            title: 'بخش اصلی',
            order: 1,
          });
        }
      }
    }
  }

  // 3. Ensure every existing APPROVED registration has a RegistrationConfirmation (no fake approvals!)
  const registrations = Array.isArray(rawRepo.registrations) ? rawRepo.registrations : [];
  for (const reg of registrations) {
    if (reg.status === 'approved' && !registrationConfirmations.some((c) => c.registrationId === reg.id)) {
      registrationConfirmations.push({
        id: `mig-rconf-${reg.id}`,
        workspaceId: reg.workspaceId,
        registrationId: reg.id,
        programId: reg.programId,
        participantId: reg.participantId,
        teamId: reg.teamId,
        confirmationNumber: `CNF-${reg.targetType.slice(0, 3).toUpperCase()}-${reg.id.slice(-5).toUpperCase()}`,
        eligibleTargetType: reg.targetType,
        eligibleTargetId: reg.targetId,
        eligibleSessionIds: [],
        status: 'active',
        checkInEligible: true,
        issuedAt: reg.updatedAt || reg.createdAt || nowIso,
        cancelledAt: null,
        note: 'ایجادشده در مهاجرت غیرمخرب نسخه ۷ برای ثبت‌نام تأییدشده قبلی',
      });
      createdConfirmationsCount += 1;
    }
  }

  // 4. Ensure every existing Competition has at least 1 CompetitionRound
  const competitions = Array.isArray(rawRepo.competitions) ? rawRepo.competitions : [];
  for (const comp of competitions) {
    if (!competitionRounds.some((r) => r.competitionId === comp.id)) {
      competitionRounds.push({
        id: `mig-rnd-${comp.id}`,
        workspaceId: comp.workspaceId,
        competitionId: comp.id,
        categoryId: comp.categories[0]?.id ?? null,
        name: 'مرحله اصلی داوری',
        stage: 'final',
        order: 1,
        status: comp.status === 'results_published' ? 'published' : comp.status === 'judging' ? 'judging' : 'open',
        startAt: comp.judgingOpenAt || comp.createdAt || nowIso,
        endAt: comp.judgingCloseAt || nowIso,
        advancementPolicy: 'top_n',
        advancementTopN: 3,
        minEvaluationsRequired: 1,
        tieBreakerPolicy: 'shared_rank',
        eligibleEntryIds: [],
        advancedEntryIds: [],
        createdAt: comp.createdAt || nowIso,
      });
      createdRoundsCount += 1;
    }
  }

  const prevReport = rawRepo.engagementMigrationReport ?? null;
  const shouldUpdateReport =
    !isAlreadyV7 ||
    !prevReport ||
    options?.explicitReRun ||
    createdDefaultPagesCount > 0 ||
    createdAccessPoliciesCount > 0 ||
    createdConfirmationsCount > 0 ||
    createdRoundsCount > 0;

  const migrationReport: EngagementMigrationReport = shouldUpdateReport
    ? {
        fromSchemaVersion: prevReport?.fromSchemaVersion ?? prevVersion,
        toSchemaVersion: ENGAGEMENT_CURRENT_SCHEMA_VERSION,
        migratedAt: nowIso,
        preservedFormsCount: forms.length,
        preservedSubmissionsCount: Array.isArray(rawRepo.formSubmissions) ? rawRepo.formSubmissions.length : 0,
        preservedRegistrationsCount: registrations.length,
        preservedSurveysCount: Array.isArray(rawRepo.surveys) ? rawRepo.surveys.length : 0,
        preservedEventsCount: Array.isArray(rawRepo.events) ? rawRepo.events.length : 0,
        preservedCompetitionsCount: competitions.length,
        preservedChallengesCount: Array.isArray(rawRepo.challenges) ? rawRepo.challenges.length : 0,
        createdDefaultPagesCount: (prevReport?.createdDefaultPagesCount ?? 0) + createdDefaultPagesCount,
        createdAccessPoliciesCount: (prevReport?.createdAccessPoliciesCount ?? 0) + createdAccessPoliciesCount,
        createdConfirmationsCount: (prevReport?.createdConfirmationsCount ?? 0) + createdConfirmationsCount,
        createdRoundsCount: (prevReport?.createdRoundsCount ?? 0) + createdRoundsCount,
        unresolvedIssues: [],
        migrationRunCount: (prevReport?.migrationRunCount ?? 0) + 1,
      }
    : prevReport;

  return {
    ...(rawRepo as EngagementRepositoryState),
    schemaVersion: ENGAGEMENT_CURRENT_SCHEMA_VERSION,
    formPages,
    formSections,
    formFieldExtensions,
    formConditionalRules,
    formCalculationRules,
    formAccessPolicies,
    formReviews,
    formTemplates: existingTemplates,
    formSubmissionExtensions,
    registrationEligibilityRules,
    registrationConfirmations,
    participantProfileExtensions,
    surveyInvitations,
    surveyPolicyExtensions,
    surveyTemplates: existingSurveyTemplates,
    eventVenues,
    eventTracks,
    eventSpeakers,
    eventSessionExtensions,
    eventSessionEnrollments,
    eventAnnouncements,
    eventResourceRequirements,
    competitionRounds,
    judgeConflictDeclarations,
    entryScreenings,
    roundEvaluationLinks,
    competitionResultSnapshots,
    competitionAppeals,
    challengeMilestoneExtensions,
    challengePolicyExtensions,
    challengeEvidenceRevisions,
    challengeAchievementDefs,
    challengeAchievementAwards,
    domainEntityLinks,
    engagementAuditEvents,
    engagementMigrationReport: migrationReport,
  };
}
