/* ==================== TADBIR Comprehensive — Unified Engagement 2.0 React Hook ==================== */
/* Modular workspace-scoped hook for Forms 2.0, Registrations 2.0, Surveys 2.0, Events 2.0,
   Competitions 2.0, Challenges 2.0, Cross-Module Links, Audit & Schema v7 Migration */

import { useCallback, useMemo } from 'react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { useEngagement, type MutationOutcome } from '../EngagementContext';
import type { FormField, FormSubmission, FormVersion, SurveyDefinition } from '../types';
import {
  buildAmendedResultSnapshotFromAppeal,
  buildRegistrationConfirmation,
  canLinkSurveyResponseToCrm,
  computeChallengeProgressV2,
  computeFormAnalytics,
  computeOptionalChallengeLeaderboard,
  computeRoundRankingsWithTieBreak,
  computeSurveyAdvancedAnalytics,
  detectChallengeMilestoneCycles,
  detectEventScheduleConflicts,
  detectJudgeEntryConflict,
  evaluateAchievementAwardIdempotency,
  evaluateIdempotentRegistrationApproval,
  evaluateRegistrationEligibility,
  instantiateFormFromTemplate,
  selectAdvancingEntriesForRound,
  v2MakeId,
  validateAdvancedFormSubmission,
  validateDomainEntityLink,
  validateEventCheckIn,
  validateEventSessionEnrollment,
  validateFormStructureBeforePublish,
} from './engine';
import { createRecoveryExportJson, migrateEngagementRepoToV7 } from './migration';
import type {
  ChallengeAchievementDef,
  ChallengeMilestoneExtension,
  CompetitionAppeal,
  CompetitionResultSnapshot,
  CompetitionRound,
  CompetitionRoundStage,
  DomainEntityLink,
  DomainModuleName,
  EngagementAuditEvent,
  EventAnnouncementRecord,
  EventResourceRequirement,
  EventSessionExtension,
  EventSpeaker,
  EventTrack,
  EventVenue,
  FormAccessPolicy,
  FormCalculationRule,
  FormConditionalRule,
  FormFieldMetadataExtension,
  FormPage,
  FormReviewRecord,
  FormSection,
  JudgeConflictDeclaration,
  ParticipantProfileExtension,
  RegistrationEligibilityRule,
  SurveyInvitation,
} from './types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function useEngagementV2() {
  const { activeWorkspaceId, user, pushToast } = useTadbir();
  const eng = useEngagement();
  const { repo, updateRepo } = eng;
  const actorUserId = user?.id ?? 'usr-1001';
  const actorName = user?.fullName ?? 'کاربر تدبیر';

  const appendAudit = useCallback(
    (
      prevEvents: EngagementAuditEvent[],
      item: Omit<EngagementAuditEvent, 'id' | 'workspaceId' | 'actorUserId' | 'actorName' | 'occurredAt'>
    ): EngagementAuditEvent[] => [
      {
        id: v2MakeId('eaud'),
        workspaceId: activeWorkspaceId,
        actorUserId,
        actorName,
        occurredAt: todayIso(),
        ...item,
      },
      ...prevEvents,
    ],
    [activeWorkspaceId, actorName, actorUserId]
  );

  /* ==================== Workspace-Scoped Selectors ==================== */
  const wsFormIds = useMemo(
    () => new Set(repo.forms.filter((f) => f.workspaceId === activeWorkspaceId).map((f) => f.id)),
    [repo.forms, activeWorkspaceId]
  );
  const wsEventIds = useMemo(
    () => new Set(repo.events.filter((e) => e.workspaceId === activeWorkspaceId).map((e) => e.id)),
    [repo.events, activeWorkspaceId]
  );
  const wsProgramIds = useMemo(
    () => new Set(repo.registrationPrograms.filter((p) => p.workspaceId === activeWorkspaceId).map((p) => p.id)),
    [repo.registrationPrograms, activeWorkspaceId]
  );
  const wsChallengeIds = useMemo(
    () => new Set(repo.challenges.filter((c) => c.workspaceId === activeWorkspaceId).map((c) => c.id)),
    [repo.challenges, activeWorkspaceId]
  );

  const wsFormPages = useMemo(
    () => (repo.formPages ?? []).filter((p) => wsFormIds.has(p.formId)),
    [repo.formPages, wsFormIds]
  );
  const wsFormSections = useMemo(
    () => (repo.formSections ?? []).filter((s) => wsFormIds.has(s.formId)),
    [repo.formSections, wsFormIds]
  );
  const wsFormFieldExtensions = useMemo(
    () => repo.formFieldExtensions ?? [],
    [repo.formFieldExtensions]
  );
  const wsFormConditionalRules = useMemo(
    () => (repo.formConditionalRules ?? []).filter((r) => wsFormIds.has(r.formId)),
    [repo.formConditionalRules, wsFormIds]
  );
  const wsFormCalculationRules = useMemo(
    () => (repo.formCalculationRules ?? []).filter((r) => wsFormIds.has(r.formId)),
    [repo.formCalculationRules, wsFormIds]
  );
  const wsFormAccessPolicies = useMemo(
    () => (repo.formAccessPolicies ?? []).filter((p) => p.workspaceId === activeWorkspaceId),
    [repo.formAccessPolicies, activeWorkspaceId]
  );
  const wsFormReviews = useMemo(
    () => (repo.formReviews ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.formReviews, activeWorkspaceId]
  );
  const wsFormTemplates = useMemo(
    () => (repo.formTemplates ?? []).filter((t) => t.workspaceId === null || t.workspaceId === activeWorkspaceId),
    [repo.formTemplates, activeWorkspaceId]
  );
  const wsFormSubmissionExtensions = useMemo(
    () => repo.formSubmissionExtensions ?? [],
    [repo.formSubmissionExtensions]
  );

  const wsEligibilityRules = useMemo(
    () => (repo.registrationEligibilityRules ?? []).filter((r) => wsProgramIds.has(r.programId)),
    [repo.registrationEligibilityRules, wsProgramIds]
  );
  const wsConfirmations = useMemo(
    () => (repo.registrationConfirmations ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.registrationConfirmations, activeWorkspaceId]
  );
  const wsParticipantExtensions = useMemo(
    () => repo.participantProfileExtensions ?? [],
    [repo.participantProfileExtensions]
  );

  const wsSurveyInvitations = useMemo(
    () => (repo.surveyInvitations ?? []).filter((i) => i.workspaceId === activeWorkspaceId),
    [repo.surveyInvitations, activeWorkspaceId]
  );
  const wsSurveyPolicies = useMemo(
    () => (repo.surveyPolicyExtensions ?? []).filter((p) => p.workspaceId === activeWorkspaceId),
    [repo.surveyPolicyExtensions, activeWorkspaceId]
  );
  const wsSurveyTemplates = useMemo(
    () => (repo.surveyTemplates ?? []).filter((t) => t.workspaceId === null || t.workspaceId === activeWorkspaceId),
    [repo.surveyTemplates, activeWorkspaceId]
  );

  const wsVenues = useMemo(
    () => (repo.eventVenues ?? []).filter((v) => v.workspaceId === activeWorkspaceId),
    [repo.eventVenues, activeWorkspaceId]
  );
  const wsTracks = useMemo(
    () => (repo.eventTracks ?? []).filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.eventTracks, activeWorkspaceId]
  );
  const wsSpeakers = useMemo(
    () => (repo.eventSpeakers ?? []).filter((s) => s.workspaceId === activeWorkspaceId),
    [repo.eventSpeakers, activeWorkspaceId]
  );
  const wsSessionExtensions = useMemo(
    () => (repo.eventSessionExtensions ?? []).filter((e) => wsEventIds.has(e.eventId)),
    [repo.eventSessionExtensions, wsEventIds]
  );
  const wsSessionEnrollments = useMemo(
    () => (repo.eventSessionEnrollments ?? []).filter((e) => e.workspaceId === activeWorkspaceId),
    [repo.eventSessionEnrollments, activeWorkspaceId]
  );
  const wsEventAnnouncements = useMemo(
    () => (repo.eventAnnouncements ?? []).filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.eventAnnouncements, activeWorkspaceId]
  );
  const wsEventResources = useMemo(
    () => (repo.eventResourceRequirements ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.eventResourceRequirements, activeWorkspaceId]
  );

  const wsCompetitionRounds = useMemo(
    () => (repo.competitionRounds ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.competitionRounds, activeWorkspaceId]
  );
  const wsJudgeConflicts = useMemo(
    () => (repo.judgeConflictDeclarations ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.judgeConflictDeclarations, activeWorkspaceId]
  );
  const wsEntryScreenings = useMemo(
    () => (repo.entryScreenings ?? []).filter((s) => s.workspaceId === activeWorkspaceId),
    [repo.entryScreenings, activeWorkspaceId]
  );
  const wsRoundEvalLinks = useMemo(
    () => repo.roundEvaluationLinks ?? [],
    [repo.roundEvaluationLinks]
  );
  const wsResultSnapshots = useMemo(
    () => (repo.competitionResultSnapshots ?? []).filter((s) => s.workspaceId === activeWorkspaceId),
    [repo.competitionResultSnapshots, activeWorkspaceId]
  );
  const wsAppeals = useMemo(
    () => (repo.competitionAppeals ?? []).filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.competitionAppeals, activeWorkspaceId]
  );

  const wsMilestoneExtensions = useMemo(
    () => (repo.challengeMilestoneExtensions ?? []).filter((m) => wsChallengeIds.has(m.challengeId)),
    [repo.challengeMilestoneExtensions, wsChallengeIds]
  );
  const wsChallengePolicies = useMemo(
    () => (repo.challengePolicyExtensions ?? []).filter((p) => wsChallengeIds.has(p.challengeId)),
    [repo.challengePolicyExtensions, wsChallengeIds]
  );
  const wsEvidenceRevisions = useMemo(
    () => (repo.challengeEvidenceRevisions ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.challengeEvidenceRevisions, activeWorkspaceId]
  );
  const wsAchievementDefs = useMemo(
    () => (repo.challengeAchievementDefs ?? []).filter((d) => d.workspaceId === activeWorkspaceId),
    [repo.challengeAchievementDefs, activeWorkspaceId]
  );
  const wsAchievementAwards = useMemo(
    () => (repo.challengeAchievementAwards ?? []).filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.challengeAchievementAwards, activeWorkspaceId]
  );

  const wsDomainLinks = useMemo(
    () => (repo.domainEntityLinks ?? []).filter((l) => l.workspaceId === activeWorkspaceId),
    [repo.domainEntityLinks, activeWorkspaceId]
  );
  const wsAuditEvents = useMemo(
    () => (repo.engagementAuditEvents ?? []).filter((e) => e.workspaceId === activeWorkspaceId),
    [repo.engagementAuditEvents, activeWorkspaceId]
  );

  /* ==================== 1. FORMS 2.0 ACTIONS ==================== */

  const createFormFromTemplate = useCallback(
    (templateId: string, customTitle?: string, customCode?: string): MutationOutcome => {
      const tpl = (repo.formTemplates ?? []).find((t) => t.id === templateId);
      if (!tpl) return { ok: false, message: 'الگوی فرم انتخاب‌شده یافت نشد.' };

      const inst = instantiateFormFromTemplate({
        template: tpl,
        workspaceId: activeWorkspaceId,
        ownerName: actorName,
        customTitle,
        customCode,
        nowIso: todayIso(),
      });

      const existingCodes = (repo.formAccessPolicies ?? [])
        .filter((p) => p.workspaceId === activeWorkspaceId)
        .map((p) => p.formCode);
      const uniqueCode = existingCodes.includes(inst.formCode)
        ? `${inst.formCode}-${Math.floor(10 + Math.random() * 89)}`
        : inst.formCode;

      const policy: FormAccessPolicy = {
        id: v2MakeId('fap'),
        workspaceId: activeWorkspaceId,
        formId: inst.form.id,
        formCode: uniqueCode,
        accessMode: 'workspace_members',
        maxTotalResponses: null,
        maxResponsesPerParticipant: 1,
        allowDraftContinuation: true,
        allowEditAfterSubmit: true,
        reviewMode: 'single_reviewer',
        linkedWorkflowDefinitionId: null,
        retentionDays: 365,
        simulatedPublicSlug: `local://forms/${uniqueCode}`,
        invitationTokens: [],
        updatedAt: todayIso(),
      };

      updateRepo((prev) => ({
        ...prev,
        forms: [inst.form, ...prev.forms],
        formPages: [...(prev.formPages ?? []), ...inst.pages],
        formSections: [...(prev.formSections ?? []), ...inst.sections],
        formFieldExtensions: [...(prev.formFieldExtensions ?? []), ...inst.fieldExtensions],
        formCalculationRules: [...(prev.formCalculationRules ?? []), ...inst.calculationRules],
        formAccessPolicies: [policy, ...(prev.formAccessPolicies ?? [])],
        engagementAuditEvents: appendAudit(prev.engagementAuditEvents ?? [], {
          module: 'forms',
          entityType: 'form',
          entityId: inst.form.id,
          eventType: 'instantiated_from_template',
          fromStatus: null,
          toStatus: 'draft',
          summary: `فرم «${inst.form.title}» با کد ${uniqueCode} از الگوی «${tpl.name}» ساخته شد.`,
        }),
      }));

      pushToast({
        title: 'فرم جدید از الگو ساخته شد',
        description: `کد فرم: ${uniqueCode} (${inst.pages.length} صفحه، ${inst.form.versions[0].fields.length} فیلد)`,
        tone: 'success',
      });
      return { ok: true, id: inst.form.id, message: `فرم «${inst.form.title}» با موفقیت ایجاد شد.` };
    },
    [repo.formTemplates, repo.formAccessPolicies, activeWorkspaceId, actorName, updateRepo, appendAudit, pushToast]
  );

  const saveFormStudioVersion = useCallback(
    (input: {
      formId: string;
      formCode: string;
      fields: FormField[];
      pages: FormPage[];
      sections: FormSection[];
      fieldExtensions: FormFieldMetadataExtension[];
      conditionalRules: FormConditionalRule[];
      calculationRules: FormCalculationRule[];
      changeNote: string;
      publishImmediately: boolean;
    }): MutationOutcome => {
      const form = repo.forms.find((f) => f.id === input.formId && f.workspaceId === activeWorkspaceId);
      if (!form) return { ok: false, message: 'فرم در فضای کاری فعال یافت نشد.' };

      const otherCodes = (repo.formAccessPolicies ?? [])
        .filter((p) => p.workspaceId === activeWorkspaceId && p.formId !== input.formId)
        .map((p) => p.formCode);

      const newVerId = v2MakeId('fv');
      const nextNum = Math.max(0, ...form.versions.map((v) => v.versionNumber)) + 1;
      const newVersion: FormVersion = {
        id: newVerId,
        formId: form.id,
        versionNumber: nextNum,
        status: input.publishImmediately ? 'published' : 'draft',
        fields: input.fields.map((f, idx) => ({ ...f, order: idx + 1 })),
        crossFieldRules: form.versions.find((v) => v.id === form.currentVersionId)?.crossFieldRules ?? [],
        publishedAt: input.publishImmediately ? todayIso() : null,
        changeNote: input.changeNote || `نسخه ${nextNum} استودیو فرم`,
      };

      const check = validateFormStructureBeforePublish({
        formCode: input.formCode,
        existingFormCodesInWorkspace: otherCodes,
        version: newVersion,
        pages: input.pages,
        sections: input.sections,
        conditionalRules: input.conditionalRules,
        calculationRules: input.calculationRules,
      });
      if (!check.valid) {
        pushToast({ title: 'خطای ساختار فرم', description: check.errors[0], tone: 'danger' });
        return { ok: false, message: check.errors.join(' ') };
      }

      // Re-bind versionId on pages/sections/extensions/rules so historical versions remain immutable!
      const remappedPages = input.pages.map((p, i) => ({
        ...p,
        id: p.formVersionId === newVerId ? p.id : `${p.id}_v${nextNum}`,
        formId: form.id,
        formVersionId: newVerId,
        order: i + 1,
      }));
      const pageIdMap = new Map(input.pages.map((p, i) => [p.id, remappedPages[i].id]));

      const remappedSections = input.sections.map((s, i) => ({
        ...s,
        id: s.formVersionId === newVerId ? s.id : `${s.id}_v${nextNum}`,
        formId: form.id,
        formVersionId: newVerId,
        pageId: pageIdMap.get(s.pageId) ?? remappedPages[0]?.id ?? s.pageId,
        order: i + 1,
      }));
      const secIdMap = new Map(input.sections.map((s, i) => [s.id, remappedSections[i].id]));

      const remappedFieldExts = input.fieldExtensions.map((fe) => ({
        ...fe,
        formVersionId: newVerId,
        pageId: fe.pageId ? pageIdMap.get(fe.pageId) ?? fe.pageId : remappedPages[0]?.id,
        sectionRefId: fe.sectionRefId ? secIdMap.get(fe.sectionRefId) ?? fe.sectionRefId : undefined,
      }));

      const remappedConds = input.conditionalRules.map((cr) => ({
        ...cr,
        id: v2MakeId('fcond'),
        formId: form.id,
        formVersionId: newVerId,
        targetId:
          cr.actionType === 'skip_page' || cr.actionType === 'route_to_page'
            ? pageIdMap.get(cr.targetId) ?? cr.targetId
            : cr.actionType === 'show_section' || cr.actionType === 'hide_section'
              ? secIdMap.get(cr.targetId) ?? cr.targetId
              : cr.targetId,
      }));

      const remappedCalcs = input.calculationRules.map((c) => ({
        ...c,
        id: v2MakeId('fcalc'),
        formId: form.id,
        formVersionId: newVerId,
      }));

      updateRepo((prev) => ({
        ...prev,
        forms: prev.forms.map((f) => {
          if (f.id !== form.id) return f;
          const updatedVersions = input.publishImmediately
            ? f.versions.map((v) => (v.status === 'published' ? { ...v, status: 'superseded' as const } : v))
            : f.versions;
          return {
            ...f,
            status: input.publishImmediately ? 'published' : f.status,
            submissionsEnabled: input.publishImmediately ? true : f.submissionsEnabled,
            currentVersionId: newVerId,
            versions: [...updatedVersions, newVersion],
            updatedAt: todayIso(),
          };
        }),
        formPages: [...(prev.formPages ?? []), ...remappedPages],
        formSections: [...(prev.formSections ?? []), ...remappedSections],
        formFieldExtensions: [...(prev.formFieldExtensions ?? []), ...remappedFieldExts],
        formConditionalRules: [...(prev.formConditionalRules ?? []), ...remappedConds],
        formCalculationRules: [...(prev.formCalculationRules ?? []), ...remappedCalcs],
        formAccessPolicies: (prev.formAccessPolicies ?? []).map((p) =>
          p.formId === form.id ? { ...p, formCode: input.formCode.trim(), updatedAt: todayIso() } : p
        ),
        engagementAuditEvents: appendAudit(prev.engagementAuditEvents ?? [], {
          module: 'forms',
          entityType: 'form_version',
          entityId: newVerId,
          eventType: input.publishImmediately ? 'version_published' : 'draft_version_saved',
          fromStatus: form.status,
          toStatus: input.publishImmediately ? 'published' : 'draft',
          summary: `نسخه ${nextNum} فرم «${form.title}» (${remappedPages.length} صفحه، ${newVersion.fields.length} فیلد) ${input.publishImmediately ? 'منتشر' : 'ذخیره'} شد.`,
        }),
      }));

      pushToast({
        title: input.publishImmediately ? `نسخه ${nextNum} فرم منتشر شد` : `پیش‌نویس نسخه ${nextNum} ذخیره شد`,
        description: 'پاسخ‌های نسخه‌های قبلی به‌صورت کامل و غیرمخرب حفظ شدند.',
        tone: 'success',
      });
      return { ok: true, id: newVerId, message: `نسخه ${nextNum} ذخیره شد.` };
    },
    [repo.forms, repo.formAccessPolicies, activeWorkspaceId, updateRepo, appendAudit, pushToast]
  );

  const submitAdvancedForm = useCallback(
    (input: {
      formId: string;
      participantId: string | null;
      answers: Record<string, unknown>;
      asDraft?: boolean;
      existingSubmissionId?: string;
      idempotencyKey?: string;
      currentPageIndex?: number;
    }): MutationOutcome => {
      const form = repo.forms.find((f) => f.id === input.formId && f.workspaceId === activeWorkspaceId);
      if (!form) return { ok: false, message: 'فرم یافت نشد.' };
      if (!input.asDraft && (!form.submissionsEnabled || form.status !== 'published')) {
        return { ok: false, message: 'دریافت پاسخ برای این فرم در وضعیت فعلی فعال نیست.' };
      }

      const idemKey = input.idempotencyKey || `idem-${form.id}-${input.participantId ?? 'anon'}-${Date.now()}`;
      if (!input.asDraft && input.idempotencyKey) {
        const dupIdem = (repo.formSubmissionExtensions ?? []).find((e) => e.idempotencyKey === input.idempotencyKey);
        if (dupIdem) {
          return { ok: false, id: dupIdem.submissionId, message: 'این پاسخ قبلاً با همین کلید یکتا ثبت شده است.' };
        }
      }

      const ver = form.versions.find((v) => v.id === form.currentVersionId) ?? form.versions[form.versions.length - 1];
      const pages = (repo.formPages ?? []).filter((p) => p.formVersionId === ver.id);
      const sections = (repo.formSections ?? []).filter((s) => s.formVersionId === ver.id);
      const fieldExts = (repo.formFieldExtensions ?? []).filter((e) => e.formVersionId === ver.id);
      const condRules = (repo.formConditionalRules ?? []).filter((r) => r.formVersionId === ver.id);
      const calcRules = (repo.formCalculationRules ?? []).filter((r) => r.formVersionId === ver.id);

      const validation = validateAdvancedFormSubmission({
        version: ver,
        pages,
        sections,
        fieldExtensions: fieldExts,
        conditionalRules: condRules,
        calculationRules: calcRules,
        answers: input.answers,
      });

      if (!input.asDraft && !validation.valid) {
        const firstErr = Object.values(validation.fieldErrors)[0] || validation.crossFieldErrors[0];
        return { ok: false, message: firstErr || 'برخی فیلدهای فرم معتبر نیستند.' };
      }

      const finalAnswers = { ...input.answers, ...validation.computedAnswers };
      const subId = input.existingSubmissionId || v2MakeId('fsub');
      const subNum = `SUB-1404-${String((repo.formSubmissions ?? []).length + 1).padStart(4, '0')}`;
      const newSub: FormSubmission = {
        id: subId,
        workspaceId: activeWorkspaceId,
        formId: form.id,
        formVersionId: ver.id,
        participantId: input.participantId,
        answers: finalAnswers,
        attachments: [],
        consentRecords: [],
        status: input.asDraft ? 'draft' : 'submitted',
        reviewStatus: 'pending',
        submittedAt: input.asDraft ? '' : todayIso(),
        updatedAt: todayIso(),
      };

      updateRepo((prev) => {
        const exists = prev.formSubmissions.some((s) => s.id === subId);
        const nextSubs = exists
          ? prev.formSubmissions.map((s) => (s.id === subId ? newSub : s))
          : [newSub, ...prev.formSubmissions];
        const prevExts = prev.formSubmissionExtensions ?? [];
        const extExists = prevExts.some((e) => e.submissionId === subId);
        const nextExt = {
          submissionId: subId,
          submissionNumber: extExists
            ? prevExts.find((e) => e.submissionId === subId)!.submissionNumber
            : subNum,
          idempotencyKey: idemKey,
          currentPageIndex: input.currentPageIndex ?? 0,
          workflowState: (input.asDraft ? 'draft' : 'pending_review') as 'draft' | 'pending_review',
          overrideHistory: [],
          crmLeadId: null,
          workflowInstanceId: null,
          startedAt: todayIso(),
          lastSavedAt: todayIso(),
          reviewedAt: null,
          withdrawnAt: null,
        };
        const nextExts = extExists
          ? prevExts.map((e) => (e.submissionId === subId ? { ...e, ...nextExt } : e))
          : [nextExt, ...prevExts];
        return {
          ...prev,
          formSubmissions: nextSubs,
          formSubmissionExtensions: nextExts,
          engagementAuditEvents: appendAudit(prev.engagementAuditEvents ?? [], {
            module: 'forms',
            entityType: 'form_submission',
            entityId: subId,
            eventType: input.asDraft ? 'draft_saved' : 'submitted',
            fromStatus: null,
            toStatus: newSub.status,
            summary: `${input.asDraft ? 'ذخیره پیش‌نویس' : 'ثبت نهایی'} پاسخ ${subNum} برای فرم «${form.title}».`,
          }),
        };
      });

      pushToast({
        title: input.asDraft ? 'پیش‌نویس فرم ذخیره شد' : 'پاسخ فرم با موفقیت ثبت شد',
        description: `شماره پیگیری: ${subNum}`,
        tone: 'success',
      });
      return { ok: true, id: subId, message: input.asDraft ? 'پیش‌نویس ذخیره شد.' : 'پاسخ ثبت شد.' };
    },
    [repo, activeWorkspaceId, updateRepo, appendAudit, pushToast]
  );

  const recordFormReviewDecision = useCallback(
    (submissionId: string, decision: FormReviewRecord['decision'], comment: string): MutationOutcome => {
      const sub = repo.formSubmissions.find((s) => s.id === submissionId && s.workspaceId === activeWorkspaceId);
      if (!sub) return { ok: false, message: 'پاسخ فرم یافت نشد.' };

      const priorCount = (repo.formReviews ?? []).filter((r) => r.submissionId === submissionId).length;
      const review: FormReviewRecord = {
        id: v2MakeId('frev'),
        workspaceId: activeWorkspaceId,
        submissionId,
        formId: sub.formId,
        reviewerUserId: actorUserId,
        reviewerName: actorName,
        decision,
        comment: comment.trim() || 'ثبت تصمیم بازبین',
        reviewRound: priorCount + 1,
        decidedAt: todayIso(),
      };

      const mappedReviewStatus: FormSubmission['reviewStatus'] =
        decision === 'approve'
          ? 'approved'
          : decision === 'reject'
            ? 'rejected'
            : 'pending';

      const mappedWorkflowState =
        decision === 'approve'
          ? 'approved'
          : decision === 'reject'
            ? 'rejected'
            : decision === 'request_changes'
              ? 'changes_requested'
              : 'pending_review';

      updateRepo((prev) => ({
        ...prev,
        formSubmissions: prev.formSubmissions.map((s) =>
          s.id === submissionId
            ? { ...s, reviewStatus: mappedReviewStatus, reviewComment: review.comment, updatedAt: todayIso() }
            : s
        ),
        formReviews: [review, ...(prev.formReviews ?? [])],
        formSubmissionExtensions: (prev.formSubmissionExtensions ?? []).map((e) =>
          e.submissionId === submissionId
            ? { ...e, workflowState: mappedWorkflowState, reviewedAt: todayIso() }
            : e
        ),
        engagementAuditEvents: appendAudit(prev.engagementAuditEvents ?? [], {
          module: 'forms',
          entityType: 'form_review',
          entityId: review.id,
          eventType: `review_${decision}`,
          fromStatus: sub.reviewStatus,
          toStatus: mappedWorkflowState,
          summary: `بازبینی مرحله ${review.reviewRound} پاسخ ${submissionId}: ${decision}`,
        }),
      }));

      pushToast({ title: 'تصمیم بازبینی ثبت شد', description: `مرحله ${review.reviewRound}: ${review.comment}`, tone: 'success' });
      return { ok: true, id: review.id, message: 'بازبینی ثبت شد.' };
    },
    [repo.formSubmissions, repo.formReviews, activeWorkspaceId, actorUserId, actorName, updateRepo, appendAudit, pushToast]
  );

  const updateFormAccessPolicy = useCallback(
    (formId: string, patch: Partial<FormAccessPolicy>): MutationOutcome => {
      if (patch.formCode) {
        const dup = (repo.formAccessPolicies ?? []).find(
          (p) => p.workspaceId === activeWorkspaceId && p.formId !== formId && p.formCode === patch.formCode?.trim()
        );
        if (dup) return { ok: false, message: `کد فرم «${patch.formCode}» در این فضای کاری تکراری است.` };
      }
      updateRepo((prev) => ({
        ...prev,
        formAccessPolicies: (prev.formAccessPolicies ?? []).map((p) =>
          p.formId === formId ? { ...p, ...patch, updatedAt: todayIso() } : p
        ),
      }));
      pushToast({ title: 'سیاست دسترسی فرم به‌روزرسانی شد', tone: 'success' });
      return { ok: true, message: 'سیاست دسترسی ذخیره شد.' };
    },
    [repo.formAccessPolicies, activeWorkspaceId, updateRepo, pushToast]
  );

  const createFormInvitationToken = useCallback(
    (formId: string, label: string, oneTime: boolean): MutationOutcome => {
      const token = `INV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      updateRepo((prev) => ({
        ...prev,
        formAccessPolicies: (prev.formAccessPolicies ?? []).map((p) =>
          p.formId === formId
            ? {
                ...p,
                invitationTokens: [
                  { token, label: label.trim() || 'دعوت‌نامه محلی', oneTime, usedAt: null, createdAt: todayIso() },
                  ...p.invitationTokens,
                ],
                updatedAt: todayIso(),
              }
            : p
        ),
      }));
      pushToast({ title: 'توکن دعوت شبیه‌سازی محلی صادر شد', description: token, tone: 'success' });
      return { ok: true, id: token, message: `توکن ${token} صادر شد.` };
    },
    [updateRepo, pushToast]
  );

  /** Idempotent Form Submission -> CRM Lead conversion (strictly non-anonymous, workspace-scoped) */
  const convertSubmissionToCrmLead = useCallback(
    (submissionId: string): MutationOutcome => {
      const sub = repo.formSubmissions.find((s) => s.id === submissionId && s.workspaceId === activeWorkspaceId);
      if (!sub) return { ok: false, message: 'پاسخ فرم یافت نشد.' };
      const form = repo.forms.find((f) => f.id === sub.formId);
      if (!form) return { ok: false, message: 'فرم مرتبط یافت نشد.' };
      if (form.purpose === 'survey') {
        const linkedSurvey = repo.surveys.find((s) => s.formId === form.id);
        if (linkedSurvey?.anonymous) {
          return { ok: false, message: 'پاسخ‌های نظرسنجی ناشناس هرگز قابل تبدیل به سرنخ CRM نیستند.' };
        }
      }
      const existingLead = (repo.crmLeads ?? []).find(
        (l) => l.workspaceId === activeWorkspaceId && l.sourceFormSubmissionId === submissionId
      );
      if (existingLead) {
        pushToast({ title: 'سرنخ CRM قبلاً ایجاد شده است', description: `کد سرنخ: ${existingLead.id}`, tone: 'info' });
        return { ok: false, id: existingLead.id, message: 'این پاسخ قبلاً به سرنخ CRM تبدیل شده است (بدون تکرار).' };
      }

      const part = repo.participants.find((p) => p.id === sub.participantId);
      const ansName = String(
        sub.answers.fld_full_name ?? sub.answers.full_name ?? part?.fullName ?? 'متقاضی فرم'
      );
      const ansEmail = String(sub.answers.fld_email ?? sub.answers.email ?? part?.email ?? '');
      const leadId = v2MakeId('lead');
      const linkedContact = (repo.crmContactParticipantLinks ?? []).find(
        (lnk) => lnk.workspaceId === activeWorkspaceId && lnk.participantId === sub.participantId
      );

      updateRepo((prev) => ({
        ...prev,
        crmLeads: [
          {
            id: leadId,
            workspaceId: activeWorkspaceId,
            title: `سرنخ فرم: ${ansName} (${form.title})`,
            contactId: linkedContact?.contactId ?? null,
            companyId: null,
            sourceType: 'form_submission',
            sourceId: form.id,
            sourceFormSubmissionId: submissionId,
            campaignId: null,
            assignedUserId: actorUserId,
            assignedUserName: actorName,
            status: 'new',
            qualification: {
              interest: form.title,
              need: 'ثبت درخواست از طریق فرم‌ساز ۲.۰',
              budgetRange: 'نامشخص',
              expectedTimeframe: 'کوتاه‌مدت',
              decisionMakerStatus: 'unknown',
              relevantProductOrService: form.category || 'خدمات تدبیر',
              score: 50,
              result: 'needs_more_info',
              notes: `تبدیل صریح و یکتا از پاسخ فرم ${submissionId}${ansEmail ? ` (${ansEmail})` : ''}`,
              evaluatedAt: null,
            },
            priority: 'medium',
            expectedValueToman: null,
            convertedOpportunityId: null,
            description: `تبدیل صریح و یکتا از پاسخ فرم ${submissionId} — متقاضی: ${ansName}${ansEmail ? ` (${ansEmail})` : ''}`,
            createdAt: todayIso(),
            updatedAt: todayIso(),
            qualifiedAt: null,
            closedAt: null,
          },
          ...(prev.crmLeads ?? []),
        ],
        formSubmissionExtensions: (prev.formSubmissionExtensions ?? []).map((e) =>
          e.submissionId === submissionId ? { ...e, crmLeadId: leadId } : e
        ),
        domainEntityLinks: [
          {
            id: v2MakeId('dlink'),
            workspaceId: activeWorkspaceId,
            sourceModule: 'forms',
            sourceEntityType: 'form_submission',
            sourceEntityId: submissionId,
            targetModule: 'crm',
            targetEntityType: 'lead',
            targetEntityId: leadId,
            relationshipType: 'converted_to_crm_lead',
            createdAt: todayIso(),
            createdByUserId: actorUserId,
            createdByName: actorName,
          },
          ...(prev.domainEntityLinks ?? []),
        ],
        engagementAuditEvents: appendAudit(prev.engagementAuditEvents ?? [], {
          module: 'forms',
          entityType: 'crm_conversion',
          entityId: leadId,
          eventType: 'submission_to_crm_lead',
          summary: `پاسخ فرم ${submissionId} به‌صورت یکتا به سرنخ CRM (${leadId}) تبدیل شد.`,
        }),
      }));

      pushToast({ title: 'سرنخ جدید در CRM ثبت شد', description: `${ansName} — شناسه ${leadId}`, tone: 'success' });
      return { ok: true, id: leadId, message: 'سرنخ CRM با موفقیت ایجاد شد.' };
    },
    [repo, activeWorkspaceId, actorUserId, actorName, updateRepo, appendAudit, pushToast]
  );

  /* ==================== 2. REGISTRATIONS 2.0 ACTIONS ==================== */

  const addRegistrationEligibilityRule = useCallback(
    (rule: Omit<RegistrationEligibilityRule, 'id'>): MutationOutcome => {
      const id = v2MakeId('relig');
      updateRepo((prev) => ({
        ...prev,
        registrationEligibilityRules: [{ id, ...rule }, ...(prev.registrationEligibilityRules ?? [])],
      }));
      pushToast({ title: 'قاعده احراز شرایط ثبت‌نام افزوده شد', tone: 'success' });
      return { ok: true, id, message: 'قاعده احراز شرایط ثبت شد.' };
    },
    [updateRepo, pushToast]
  );

  const approveRegistrationIdempotently = useCallback(
    (registrationId: string): MutationOutcome => {
      const reg = repo.registrations.find((r) => r.id === registrationId && r.workspaceId === activeWorkspaceId);
      if (!reg) return { ok: false, message: 'رکورد ثبت‌نام یافت نشد.' };
      const program = repo.registrationPrograms.find((p) => p.id === reg.programId);
      if (!program) return { ok: false, message: 'برنامه ثبت‌نام یافت نشد.' };

      const check = evaluateIdempotentRegistrationApproval({
        program,
        registrations: repo.registrations,
        registrationId,
      });
      if (!check.canApprove) {
        pushToast({
          title: check.idempotentAlreadyApproved ? 'ثبت‌نام قبلاً تأیید شده است' : 'امکان تأیید ثبت‌نام وجود ندارد',
          description: check.reason,
          tone: check.idempotentAlreadyApproved ? 'info' : 'warning',
        });
        return { ok: false, message: check.reason || 'امکان تأیید نیست.' };
      }

      const approvedReg = { ...reg, status: 'approved' as const, updatedAt: todayIso() };
      const hasConf = (repo.registrationConfirmations ?? []).some((c) => c.registrationId === registrationId);
      const newConf = hasConf
        ? null
        : buildRegistrationConfirmation({
            workspaceId: activeWorkspaceId,
            registration: approvedReg,
            nowIso: todayIso(),
          });

      updateRepo((prev) => ({
        ...prev,
        registrations: prev.registrations.map((r) =>
          r.id === registrationId
            ? {
                ...r,
                status: 'approved',
                updatedAt: todayIso(),
                statusHistory: [
                  ...r.statusHistory,
                  { from: r.status, to: 'approved', changedBy: actorName, changedAt: todayIso(), reason: 'تأیید یکتا با صدور تأییدیه' },
                ],
              }
            : r
        ),
        registrationConfirmations: newConf
          ? [newConf, ...(prev.registrationConfirmations ?? [])]
          : prev.registrationConfirmations ?? [],
        engagementAuditEvents: appendAudit(prev.engagementAuditEvents ?? [], {
          module: 'registrations',
          entityType: 'registration',
          entityId: registrationId,
          eventType: 'approved_idempotent',
          fromStatus: reg.status,
          toStatus: 'approved',
          summary: `ثبت‌نام ${registrationId} تأیید شد${newConf ? ` و تأییدیه ${newConf.confirmationNumber} صادر گردید` : ''}.`,
        }),
      }));

      pushToast({
        title: 'ثبت‌نام تأیید و تأییدیه صادر شد',
        description: newConf ? `شماره تأییدیه: ${newConf.confirmationNumber}` : undefined,
        tone: 'success',
      });
      return { ok: true, id: newConf?.id, message: 'ثبت‌نام با موفقیت تأیید شد.' };
    },
    [repo, activeWorkspaceId, actorName, updateRepo, appendAudit, pushToast]
  );

  const upsertParticipantExtension = useCallback(
    (ext: ParticipantProfileExtension): MutationOutcome => {
      updateRepo((prev) => {
        const list = prev.participantProfileExtensions ?? [];
        const exists = list.some((p) => p.participantId === ext.participantId);
        return {
          ...prev,
          participantProfileExtensions: exists
            ? list.map((p) => (p.participantId === ext.participantId ? ext : p))
            : [ext, ...list],
        };
      });
      pushToast({ title: 'پروفایل تکمیلی شرکت‌کننده ذخیره شد', tone: 'success' });
      return { ok: true, message: 'ذخیره شد.' };
    },
    [updateRepo, pushToast]
  );

  /* ==================== 3. SURVEYS 2.0 ACTIONS ==================== */

  const createSurveyFromTemplate = useCallback(
    (surveyTemplateId: string, customTitle?: string): MutationOutcome => {
      const stpl = (repo.surveyTemplates ?? []).find((t) => t.id === surveyTemplateId);
      if (!stpl) return { ok: false, message: 'الگوی نظرسنجی یافت نشد.' };
      const ftpl = (repo.formTemplates ?? []).find((t) => t.id === stpl.formTemplateId);
      if (!ftpl) return { ok: false, message: 'الگوی پرسشنامه مرتبط یافت نشد.' };

      const formInst = instantiateFormFromTemplate({
        template: ftpl,
        workspaceId: activeWorkspaceId,
        ownerName: actorName,
        customTitle: `پرسشنامه: ${customTitle?.trim() || stpl.name}`,
        nowIso: todayIso(),
      });
      const publishedForm = {
        ...formInst.form,
        status: 'published' as const,
        submissionsEnabled: true,
        versions: formInst.form.versions.map((v) => ({ ...v, status: 'published' as const, publishedAt: todayIso() })),
      };
      const surveyId = v2MakeId('sur');
      const newSurvey: SurveyDefinition = {
        id: surveyId,
        workspaceId: activeWorkspaceId,
        title: customTitle?.trim() || stpl.name,
        description: stpl.description,
        ownerName: actorName,
        status: 'published',
        formId: publishedForm.id,
        formVersionId: publishedForm.currentVersionId,
        audienceType: stpl.audienceTypeDefault,
        invitedParticipantIds: [],
        openAt: todayIso(),
        closeAt: '2026-12-30',
        anonymous: stpl.anonymousDefault,
        allowMultipleResponses: false,
        allowDraft: true,
        allowWithdrawal: false,
        maxResponses: 300,
        createdAt: todayIso(),
      };

      updateRepo((prev) => ({
        ...prev,
        forms: [publishedForm, ...prev.forms],
        formPages: [...(prev.formPages ?? []), ...formInst.pages],
        formSections: [...(prev.formSections ?? []), ...formInst.sections],
        formFieldExtensions: [...(prev.formFieldExtensions ?? []), ...formInst.fieldExtensions],
        surveys: [newSurvey, ...prev.surveys],
        surveyPolicyExtensions: [
          {
            surveyId,
            workspaceId: activeWorkspaceId,
            smallGroupSuppressionThreshold: stpl.anonymousDefault ? 3 : 0,
            allowEditAfterSubmit: false,
            allowCrmContactLinking: !stpl.anonymousDefault,
            templateSourceId: stpl.id,
          },
          ...(prev.surveyPolicyExtensions ?? []),
        ],
      }));

      pushToast({ title: 'نظرسنجی جدید از الگو ساخته شد', description: newSurvey.title, tone: 'success' });
      return { ok: true, id: surveyId, message: 'نظرسنجی ساخته شد.' };
    },
    [repo.surveyTemplates, repo.formTemplates, activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  const sendSurveyInvitation = useCallback(
    (surveyId: string, participantId: string): MutationOutcome => {
      const dup = (repo.surveyInvitations ?? []).find(
        (i) => i.surveyId === surveyId && i.participantId === participantId
      );
      if (dup) return { ok: false, message: 'برای این شرکت‌کننده قبلاً دعوت‌نامه صادر شده است.' };
      const inv: SurveyInvitation = {
        id: v2MakeId('sinv'),
        workspaceId: activeWorkspaceId,
        surveyId,
        participantId,
        invitationCode: `SUR-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        status: 'invited',
        invitedAt: todayIso(),
        respondedAt: null,
      };
      updateRepo((prev) => ({
        ...prev,
        surveyInvitations: [inv, ...(prev.surveyInvitations ?? [])],
        surveys: prev.surveys.map((s) =>
          s.id === surveyId && !s.invitedParticipantIds.includes(participantId)
            ? { ...s, invitedParticipantIds: [...s.invitedParticipantIds, participantId] }
            : s
        ),
      }));
      pushToast({ title: 'دعوت‌نامه نظرسنجی صادر شد (شبیه‌سازی محلی)', description: inv.invitationCode, tone: 'success' });
      return { ok: true, id: inv.id, message: 'دعوت‌نامه ثبت شد.' };
    },
    [repo.surveyInvitations, activeWorkspaceId, updateRepo, pushToast]
  );

  const updateSurveySuppressionThreshold = useCallback(
    (surveyId: string, threshold: number): MutationOutcome => {
      updateRepo((prev) => {
        const list = prev.surveyPolicyExtensions ?? [];
        const exists = list.some((p) => p.surveyId === surveyId);
        const survey = prev.surveys.find((s) => s.id === surveyId);
        return {
          ...prev,
          surveyPolicyExtensions: exists
            ? list.map((p) =>
                p.surveyId === surveyId ? { ...p, smallGroupSuppressionThreshold: Math.max(0, threshold) } : p
              )
            : [
                {
                  surveyId,
                  workspaceId: activeWorkspaceId,
                  smallGroupSuppressionThreshold: Math.max(0, threshold),
                  allowEditAfterSubmit: false,
                  allowCrmContactLinking: !(survey?.anonymous ?? true),
                },
                ...list,
              ],
        };
      });
      pushToast({ title: 'آستانه حفاظت حریم خصوصی گروه کوچک ذخیره شد', tone: 'success' });
      return { ok: true, message: 'ذخیره شد.' };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  /* ==================== 4. EVENTS 2.0 ACTIONS ==================== */

  const addEventVenue = useCallback(
    (input: Omit<EventVenue, 'id' | 'workspaceId' | 'status' | 'createdAt'>): MutationOutcome => {
      const v: EventVenue = {
        id: v2MakeId('ven'),
        workspaceId: activeWorkspaceId,
        status: 'active',
        createdAt: todayIso(),
        ...input,
      };
      updateRepo((prev) => ({ ...prev, eventVenues: [v, ...(prev.eventVenues ?? [])] }));
      pushToast({ title: 'سالن/مکان جدید ثبت شد', description: v.name, tone: 'success' });
      return { ok: true, id: v.id, message: 'مکان ثبت شد.' };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const addEventTrack = useCallback(
    (input: Omit<EventTrack, 'id' | 'workspaceId'>): MutationOutcome => {
      const t: EventTrack = { id: v2MakeId('trk'), workspaceId: activeWorkspaceId, ...input };
      updateRepo((prev) => ({ ...prev, eventTracks: [...(prev.eventTracks ?? []), t] }));
      pushToast({ title: 'مسیر موضوعی (Track) افزوده شد', description: t.name, tone: 'success' });
      return { ok: true, id: t.id, message: 'مسیر افزوده شد.' };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const addEventSpeaker = useCallback(
    (input: Omit<EventSpeaker, 'id' | 'workspaceId' | 'createdAt'>): MutationOutcome => {
      const s: EventSpeaker = { id: v2MakeId('spk'), workspaceId: activeWorkspaceId, createdAt: todayIso(), ...input };
      updateRepo((prev) => ({ ...prev, eventSpeakers: [s, ...(prev.eventSpeakers ?? [])] }));
      pushToast({ title: 'سخنران جدید به فهرست اضافه شد', description: s.fullName, tone: 'success' });
      return { ok: true, id: s.id, message: 'سخنران ثبت شد.' };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const upsertSessionExtension = useCallback(
    (ext: EventSessionExtension): MutationOutcome => {
      updateRepo((prev) => {
        const list = prev.eventSessionExtensions ?? [];
        const exists = list.some((e) => e.sessionId === ext.sessionId);
        return {
          ...prev,
          eventSessionExtensions: exists
            ? list.map((e) => (e.sessionId === ext.sessionId ? ext : e))
            : [...list, ext],
        };
      });
      pushToast({ title: 'تنظیمات نشست به‌روزرسانی شد', tone: 'success' });
      return { ok: true, message: 'ذخیره شد.' };
    },
    [updateRepo, pushToast]
  );

  const enrollParticipantInSession = useCallback(
    (eventId: string, sessionId: string, participantId: string): MutationOutcome => {
      const ev = repo.events.find((e) => e.id === eventId && e.workspaceId === activeWorkspaceId);
      const sess = ev?.sessions.find((s) => s.id === sessionId);
      if (!ev || !sess) return { ok: false, message: 'رویداد یا نشست یافت نشد.' };

      const sessExt = (repo.eventSessionExtensions ?? []).find((e) => e.sessionId === sessionId);
      const res = validateEventSessionEnrollment({
        event: ev,
        session: sess,
        sessionExtension: sessExt,
        participantId,
        eventRegistrations: repo.registrations,
        existingEnrollments: repo.eventSessionEnrollments ?? [],
      });
      if (!res.ok || !res.targetStatus) {
        pushToast({ title: 'ثبت‌نام در نشست انجام نشد', description: res.reason, tone: 'warning' });
        return { ok: false, message: res.reason || 'خطا در ثبت‌نام نشست.' };
      }

      const enrId = v2MakeId('senr');
      updateRepo((prev) => ({
        ...prev,
        eventSessionEnrollments: [
          {
            id: enrId,
            workspaceId: activeWorkspaceId,
            eventId,
            sessionId,
            participantId,
            registrationId: res.registrationId || '',
            status: res.targetStatus!,
            enrolledAt: todayIso(),
            updatedAt: todayIso(),
          },
          ...(prev.eventSessionEnrollments ?? []),
        ],
      }));
      pushToast({
        title: res.targetStatus === 'waitlisted' ? 'شرکت‌کننده در صف انتظار نشست قرار گرفت' : 'ثبت‌نام نشست انجام شد',
        description: sess.title,
        tone: res.targetStatus === 'waitlisted' ? 'warning' : 'success',
      });
      return { ok: true, id: enrId, message: 'ثبت‌نام نشست ذخیره شد.' };
    },
    [repo, activeWorkspaceId, updateRepo, pushToast]
  );

  const guardedEventCheckIn = useCallback(
    (eventId: string, sessionId: string | null, participantId: string, status: 'checked_in' | 'no_show' | 'cancelled'): MutationOutcome => {
      const check = validateEventCheckIn({
        eventId,
        sessionId,
        participantId,
        existingAttendances: repo.eventAttendances,
        status,
      });
      if (!check.ok) {
        pushToast({ title: 'جلوگیری از ورود تکراری', description: check.reason, tone: 'warning' });
        return { ok: false, message: check.reason || 'تکراری است.' };
      }
      const outcome = eng.recordEventAttendance({ eventId, sessionId, participantId, status });
      if (outcome.ok && status === 'checked_in' && sessionId) {
        updateRepo((prev) => ({
          ...prev,
          eventSessionEnrollments: (prev.eventSessionEnrollments ?? []).map((e) =>
            e.sessionId === sessionId && e.participantId === participantId
              ? { ...e, status: 'attended', updatedAt: todayIso() }
              : e
          ),
        }));
      }
      return outcome;
    },
    [repo.eventAttendances, eng, updateRepo, pushToast]
  );

  const postEventAnnouncement = useCallback(
    (input: Omit<EventAnnouncementRecord, 'id' | 'workspaceId' | 'createdByName' | 'createdAt'>): MutationOutcome => {
      const rec: EventAnnouncementRecord = {
        id: v2MakeId('eann'),
        workspaceId: activeWorkspaceId,
        createdByName: actorName,
        createdAt: todayIso(),
        ...input,
      };
      updateRepo((prev) => ({ ...prev, eventAnnouncements: [rec, ...(prev.eventAnnouncements ?? [])] }));
      pushToast({ title: 'اطلاعیه رویداد ثبت شد (محلی)', description: rec.title, tone: 'success' });
      return { ok: true, id: rec.id, message: 'اطلاعیه ثبت شد.' };
    },
    [activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  const addEventResource = useCallback(
    (input: Omit<EventResourceRequirement, 'id' | 'workspaceId'>): MutationOutcome => {
      const rec: EventResourceRequirement = { id: v2MakeId('eres'), workspaceId: activeWorkspaceId, ...input };
      updateRepo((prev) => ({ ...prev, eventResourceRequirements: [rec, ...(prev.eventResourceRequirements ?? [])] }));
      pushToast({ title: 'نیازمندی اجرایی رویداد ثبت شد', tone: 'success' });
      return { ok: true, id: rec.id, message: 'ثبت شد.' };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  /* ==================== 5. COMPETITIONS 2.0 ACTIONS ==================== */

  const screenCompetitionEntry = useCallback(
    (competitionId: string, entryId: string, decision: 'eligible' | 'ineligible' | 'changes_requested' | 'disqualified', reason: string): MutationOutcome => {
      const recId = v2MakeId('escr');
      updateRepo((prev) => ({
        ...prev,
        entryScreenings: [
          {
            id: recId,
            workspaceId: activeWorkspaceId,
            competitionId,
            entryId,
            screenerName: actorName,
            decision,
            reason: reason.trim() || 'بررسی اولیه غربالگری',
            checklistPassed: decision === 'eligible',
            screenedAt: todayIso(),
          },
          ...(prev.entryScreenings ?? []),
        ],
        competitionEntries: prev.competitionEntries.map((e) =>
          e.id === entryId
            ? {
                ...e,
                status:
                  decision === 'eligible'
                    ? 'qualified'
                    : decision === 'disqualified'
                      ? 'disqualified'
                      : 'under_review',
              }
            : e
        ),
      }));
      pushToast({ title: 'نتیجه غربالگری اثر ثبت شد', tone: 'success' });
      return { ok: true, id: recId, message: 'غربالگری ثبت شد.' };
    },
    [activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  const createCompetitionRound = useCallback(
    (input: {
      competitionId: string;
      categoryId: string | null;
      name: string;
      stage: CompetitionRoundStage;
      advancementPolicy: CompetitionRound['advancementPolicy'];
      advancementTopN?: number;
      advancementMinScore?: number;
      tieBreakerPolicy: CompetitionRound['tieBreakerPolicy'];
      minEvaluationsRequired: number;
    }): MutationOutcome => {
      const existing = (repo.competitionRounds ?? []).filter((r) => r.competitionId === input.competitionId);
      const round: CompetitionRound = {
        id: v2MakeId('rnd'),
        workspaceId: activeWorkspaceId,
        competitionId: input.competitionId,
        categoryId: input.categoryId,
        name: input.name.trim(),
        stage: input.stage,
        order: existing.length + 1,
        status: 'open',
        startAt: todayIso(),
        endAt: '2026-12-30',
        advancementPolicy: input.advancementPolicy,
        advancementTopN: input.advancementTopN,
        advancementMinScore: input.advancementMinScore,
        minEvaluationsRequired: Math.max(1, input.minEvaluationsRequired),
        tieBreakerPolicy: input.tieBreakerPolicy,
        eligibleEntryIds: [],
        advancedEntryIds: [],
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        competitionRounds: [...(prev.competitionRounds ?? []), round],
      }));
      pushToast({ title: 'مرحله جدید داوری ایجاد شد', description: round.name, tone: 'success' });
      return { ok: true, id: round.id, message: 'مرحله ایجاد شد.' };
    },
    [repo.competitionRounds, activeWorkspaceId, updateRepo, pushToast]
  );

  const declareJudgeConflict = useCallback(
    (input: {
      competitionId: string;
      judgeId: string;
      entryId: string;
      reasonType: JudgeConflictDeclaration['reasonType'];
      reasonDetail: string;
    }): MutationOutcome => {
      const id = v2MakeId('jcoi');
      updateRepo((prev) => ({
        ...prev,
        judgeConflictDeclarations: [
          {
            id,
            workspaceId: activeWorkspaceId,
            status: 'active_block',
            declaredAt: todayIso(),
            ...input,
          },
          ...(prev.judgeConflictDeclarations ?? []),
        ],
        engagementAuditEvents: appendAudit(prev.engagementAuditEvents ?? [], {
          module: 'competitions',
          entityType: 'judge_conflict',
          entityId: id,
          eventType: 'conflict_declared',
          toStatus: 'active_block',
          summary: `تعارض منافع داور ${input.judgeId} برای اثر ${input.entryId} ثبت و مسدود شد.`,
        }),
      }));
      pushToast({ title: 'تعارض منافع داور ثبت و ارزیابی مسدود شد', tone: 'warning' });
      return { ok: true, id, message: 'تعارض منافع ثبت شد.' };
    },
    [activeWorkspaceId, updateRepo, appendAudit, pushToast]
  );

  const guardedRecordJudgeEvaluation = useCallback(
    (input: {
      competitionId: string;
      roundId: string | null;
      entryId: string;
      judgeId: string;
      scoresByCriterion: Record<string, number>;
      writtenFeedback: string;
      submittedFinal: boolean;
    }): MutationOutcome => {
      const comp = repo.competitions.find((c) => c.id === input.competitionId);
      const entry = repo.competitionEntries.find((e) => e.id === input.entryId);
      if (!comp || !entry) return { ok: false, message: 'مسابقه یا اثر یافت نشد.' };

      const coi = detectJudgeEntryConflict({
        competition: comp,
        judgeId: input.judgeId,
        entry,
        participants: repo.participants,
        teams: repo.teams,
        declaredConflicts: repo.judgeConflictDeclarations ?? [],
      });
      if (coi.hasConflict) {
        pushToast({ title: 'مسدودسازی به دلیل تعارض منافع', description: coi.reason, tone: 'danger' });
        return { ok: false, message: coi.reason || 'داور دارای تعارض منافع با این اثر است.' };
      }

      const res = eng.recordJudgeEvaluation({
        competitionId: input.competitionId,
        entryId: input.entryId,
        judgeId: input.judgeId,
        scoresByCriterion: input.scoresByCriterion,
        writtenFeedback: input.writtenFeedback,
        submittedFinal: input.submittedFinal,
      });
      if (res.ok && res.id && input.roundId) {
        updateRepo((prev) => ({
          ...prev,
          roundEvaluationLinks: [
            ...(prev.roundEvaluationLinks ?? []).filter((l) => l.evaluationId !== res.id),
            { evaluationId: res.id!, roundId: input.roundId!, rubricVersionTag: 'v1' },
          ],
        }));
      }
      return res;
    },
    [repo, eng, updateRepo, pushToast]
  );

  const advanceRoundEntries = useCallback(
    (roundId: string, nextRoundId?: string): MutationOutcome => {
      const round = (repo.competitionRounds ?? []).find((r) => r.id === roundId);
      if (!round) return { ok: false, message: 'مرحله یافت نشد.' };
      const comp = repo.competitions.find((c) => c.id === round.competitionId);
      const cat = comp?.categories.find((c) => c.id === round.categoryId) ?? comp?.categories[0];
      if (!comp || !cat) return { ok: false, message: 'رشته مسابقه یافت نشد.' };

      const roundEvalIds = new Set(
        (repo.roundEvaluationLinks ?? []).filter((l) => l.roundId === roundId).map((l) => l.evaluationId)
      );
      const rankings = computeRoundRankingsWithTieBreak({
        competition: comp,
        category: cat,
        round,
        entries: repo.competitionEntries,
        evaluations: repo.judgeEvaluations,
        roundEvaluationIds: roundEvalIds.size > 0 ? roundEvalIds : undefined,
        declaredConflicts: repo.judgeConflictDeclarations ?? [],
      });
      const advanced = selectAdvancingEntriesForRound({ round, rankings });
      if (advanced.length === 0) {
        return { ok: false, message: 'هیچ اثری شرایط صعود به مرحله بعد را احراز نکرده است.' };
      }

      updateRepo((prev) => ({
        ...prev,
        competitionRounds: (prev.competitionRounds ?? []).map((r) => {
          if (r.id === roundId) return { ...r, status: 'completed', advancedEntryIds: advanced };
          if (nextRoundId && r.id === nextRoundId) {
            return { ...r, status: 'judging', eligibleEntryIds: Array.from(new Set([...r.eligibleEntryIds, ...advanced])) };
          }
          return r;
        }),
      }));

      pushToast({ title: `${advanced.length} اثر به مرحله بعد صعود کرد`, tone: 'success' });
      return { ok: true, message: `${advanced.length} اثر صعود کرد.` };
    },
    [repo, updateRepo, pushToast]
  );

  const publishImmutableResultSnapshot = useCallback(
    (competitionId: string, categoryId: string, roundId: string): MutationOutcome => {
      const comp = repo.competitions.find((c) => c.id === competitionId);
      const cat = comp?.categories.find((c) => c.id === categoryId);
      const round = (repo.competitionRounds ?? []).find((r) => r.id === roundId);
      if (!comp || !cat || !round) return { ok: false, message: 'اطلاعات مسابقه، رشته یا مرحله ناقص است.' };

      const roundEvalIds = new Set(
        (repo.roundEvaluationLinks ?? []).filter((l) => l.roundId === roundId).map((l) => l.evaluationId)
      );
      const rankings = computeRoundRankingsWithTieBreak({
        competition: comp,
        category: cat,
        round,
        entries: repo.competitionEntries,
        evaluations: repo.judgeEvaluations,
        roundEvaluationIds: roundEvalIds.size > 0 ? roundEvalIds : undefined,
        declaredConflicts: repo.judgeConflictDeclarations ?? [],
      });
      const priorSnaps = (repo.competitionResultSnapshots ?? []).filter(
        (s) => s.competitionId === competitionId && s.categoryId === categoryId
      );
      const latestSnap = priorSnaps[0] ?? null;

      const snapshot: CompetitionResultSnapshot = {
        id: v2MakeId('rsnap'),
        workspaceId: activeWorkspaceId,
        competitionId,
        categoryId,
        roundId,
        revisionNumber: (latestSnap?.revisionNumber ?? 0) + 1,
        scoringConfigSummary: `${cat.rankingRule} (${cat.criteria.length} معیار)`,
        tieBreakerApplied: round.tieBreakerPolicy,
        rankings: rankings.map((r) => ({
          entryId: r.entryId,
          entryTitle: r.entryTitle,
          participantId: r.participantId,
          teamId: r.teamId,
          rank: r.rank,
          isTied: r.isTied,
          finalScore: r.finalScore,
          evaluationCount: r.evaluationCount,
          awardLabel: r.awardLabel,
          certificateMetaCode: r.rank <= 3 && r.finalScore > 0 ? `CERT-${comp.id.slice(-4).toUpperCase()}-R${r.rank}` : undefined,
        })),
        approvedByName: actorName,
        publishedAt: todayIso(),
        supersedesSnapshotId: latestSnap?.id ?? null,
      };

      updateRepo((prev) => ({
        ...prev,
        competitionResultSnapshots: [snapshot, ...(prev.competitionResultSnapshots ?? [])],
        competitionRounds: (prev.competitionRounds ?? []).map((r) =>
          r.id === roundId ? { ...r, status: 'published' } : r
        ),
        competitions: prev.competitions.map((c) =>
          c.id === competitionId ? { ...c, status: 'results_published' } : c
        ),
        engagementAuditEvents: appendAudit(prev.engagementAuditEvents ?? [], {
          module: 'competitions',
          entityType: 'result_snapshot',
          entityId: snapshot.id,
          eventType: 'result_snapshot_published',
          toStatus: `rev_${snapshot.revisionNumber}`,
          summary: `نسخه رسمی شماره ${snapshot.revisionNumber} نتایج رشته «${cat.name}» منتشر شد.`,
        }),
      }));

      pushToast({ title: `اسنپ‌شات رسمی نتایج (نسخه ${snapshot.revisionNumber}) منتشر شد`, tone: 'success' });
      return { ok: true, id: snapshot.id, message: 'نتایج رسمی منتشر شد.' };
    },
    [repo, activeWorkspaceId, actorName, updateRepo, appendAudit, pushToast]
  );

  const submitCompetitionAppeal = useCallback(
    (input: { competitionId: string; categoryId: string; entryId: string; participantId: string; challengedSnapshotId: string | null; reason: string }): MutationOutcome => {
      const appeal: CompetitionAppeal = {
        id: v2MakeId('cappl'),
        workspaceId: activeWorkspaceId,
        status: 'submitted',
        assignedReviewerName: actorName,
        submittedAt: todayIso(),
        decidedAt: null,
        ...input,
      };
      updateRepo((prev) => ({ ...prev, competitionAppeals: [appeal, ...(prev.competitionAppeals ?? [])] }));
      pushToast({ title: 'اعتراض به نتیجه مسابقه ثبت شد', tone: 'info' });
      return { ok: true, id: appeal.id, message: 'اعتراض ثبت شد.' };
    },
    [activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  const decideCompetitionAppeal = useCallback(
    (appealId: string, decision: 'upheld' | 'amended' | 'dismissed', decisionSummary: string, scoreBonusForEntry?: number): MutationOutcome => {
      const appeal = (repo.competitionAppeals ?? []).find((a) => a.id === appealId);
      if (!appeal) return { ok: false, message: 'اعتراض یافت نشد.' };

      let newSnapshot: CompetitionResultSnapshot | null = null;
      if (decision === 'amended') {
        const prevSnap = (repo.competitionResultSnapshots ?? []).find(
          (s) => s.id === appeal.challengedSnapshotId || (s.competitionId === appeal.competitionId && s.categoryId === appeal.categoryId)
        );
        if (prevSnap) {
          const bonus = scoreBonusForEntry ?? 2;
          const updatedRankings = prevSnap.rankings
            .map((r) => (r.entryId === appeal.entryId ? { ...r, finalScore: Number((r.finalScore + bonus).toFixed(2)) } : r))
            .sort((a, b) => b.finalScore - a.finalScore)
            .map((r, idx) => ({ ...r, rank: idx + 1 }));
          newSnapshot = buildAmendedResultSnapshotFromAppeal({
            previousSnapshot: prevSnap,
            appeal,
            updatedRankings,
            approvedByName: actorName,
            revisionReason: decisionSummary,
            nowIso: todayIso(),
          });
        }
      }

      updateRepo((prev) => ({
        ...prev,
        competitionAppeals: (prev.competitionAppeals ?? []).map((a) =>
          a.id === appealId
            ? {
                ...a,
                status: decision,
                decisionSummary,
                decidedAt: todayIso(),
                resultingSnapshotId: newSnapshot?.id ?? null,
              }
            : a
        ),
        competitionResultSnapshots: newSnapshot
          ? [newSnapshot, ...(prev.competitionResultSnapshots ?? [])]
          : prev.competitionResultSnapshots ?? [],
        engagementAuditEvents: appendAudit(prev.engagementAuditEvents ?? [], {
          module: 'competitions',
          entityType: 'appeal',
          entityId: appealId,
          eventType: `appeal_${decision}`,
          toStatus: decision,
          summary: `رای اعتراض ${appealId}: ${decision}${newSnapshot ? ` (انتشار نسخه اصلاحی ${newSnapshot.revisionNumber} با حفظ نسخه قبلی)` : ''}`,
        }),
      }));

      pushToast({
        title: newSnapshot ? `اعتراض پذیرفته شد و نسخه ${newSnapshot.revisionNumber} منتشر گردید` : 'رای بررسی اعتراض ثبت شد',
        tone: 'success',
      });
      return { ok: true, id: newSnapshot?.id ?? appealId, message: 'رای ثبت شد.' };
    },
    [repo, actorName, updateRepo, appendAudit, pushToast]
  );

  /* ==================== 6. CHALLENGES 2.0 ACTIONS ==================== */

  const updateMilestoneExtension = useCallback(
    (ext: ChallengeMilestoneExtension): MutationOutcome => {
      const others = (repo.challengeMilestoneExtensions ?? []).filter(
        (m) => m.challengeId === ext.challengeId && m.milestoneId !== ext.milestoneId
      );
      const cycle = detectChallengeMilestoneCycles([...others, ext]);
      if (cycle.length > 0) {
        pushToast({ title: 'چرخه در پیش‌نیازهای مایلستون مجاز نیست', tone: 'danger' });
        return { ok: false, message: 'وابستگی چرخه‌ای میان مایلستون‌ها شناسایی شد.' };
      }
      updateRepo((prev) => {
        const list = prev.challengeMilestoneExtensions ?? [];
        const exists = list.some((m) => m.milestoneId === ext.milestoneId);
        return {
          ...prev,
          challengeMilestoneExtensions: exists
            ? list.map((m) => (m.milestoneId === ext.milestoneId ? ext : m))
            : [...list, ext],
        };
      });
      pushToast({ title: 'پیش‌نیاز و وزن مایلستون ذخیره شد', tone: 'success' });
      return { ok: true, message: 'ذخیره شد.' };
    },
    [repo.challengeMilestoneExtensions, updateRepo, pushToast]
  );

  const resubmitChallengeEvidence = useCallback(
    (evidenceId: string, updatedSummary: string, fileName: string): MutationOutcome => {
      const ev = repo.challengeEvidences.find((e) => e.id === evidenceId && e.workspaceId === activeWorkspaceId);
      if (!ev) return { ok: false, message: 'مدرک یافت نشد.' };
      const revCount = (repo.challengeEvidenceRevisions ?? []).filter((r) => r.evidenceId === evidenceId).length;
      const newAtt = {
        id: v2MakeId('att'),
        fileName: fileName.trim() || `resubmission-rev${revCount + 1}.pdf`,
        mimeType: 'application/pdf',
        sizeKb: 240,
        referenceUrl: `local://challenges/${ev.challengeId}/rev${revCount + 1}.pdf`,
        uploadedAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        challengeEvidences: prev.challengeEvidences.map((e) =>
          e.id === evidenceId
            ? { ...e, summary: updatedSummary.trim(), attachment: newAtt, reviewStatus: 'pending', submittedAt: todayIso() }
            : e
        ),
        challengeEvidenceRevisions: [
          {
            id: v2MakeId('cevr'),
            workspaceId: activeWorkspaceId,
            evidenceId,
            challengeId: ev.challengeId,
            participationId: ev.participationId,
            milestoneId: ev.milestoneId,
            revisionNumber: revCount + 1,
            summary: updatedSummary.trim(),
            attachment: newAtt,
            decision: 'submitted',
            createdAt: todayIso(),
          },
          ...(prev.challengeEvidenceRevisions ?? []),
        ],
      }));
      pushToast({ title: `نسخه اصلاح‌شده مدرک (بازنگری ${revCount + 1}) ارسال شد`, tone: 'success' });
      return { ok: true, message: 'مدرک مجدداً ارسال شد.' };
    },
    [repo, activeWorkspaceId, updateRepo, pushToast]
  );

  const createChallengeAchievementDef = useCallback(
    (input: Omit<ChallengeAchievementDef, 'id' | 'workspaceId'>): MutationOutcome => {
      const def: ChallengeAchievementDef = { id: v2MakeId('cach'), workspaceId: activeWorkspaceId, ...input };
      updateRepo((prev) => ({ ...prev, challengeAchievementDefs: [def, ...(prev.challengeAchievementDefs ?? [])] }));
      pushToast({ title: 'نشان/دستاورد چالش تعریف شد', description: def.title, tone: 'success' });
      return { ok: true, id: def.id, message: 'تعریف شد.' };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const awardChallengeAchievementIdempotently = useCallback(
    (achievementDefId: string, participationId: string, qualifyingEventKey: string): MutationOutcome => {
      const def = (repo.challengeAchievementDefs ?? []).find((d) => d.id === achievementDefId);
      const part = repo.challengeParticipations.find((p) => p.id === participationId);
      if (!def || !part) return { ok: false, message: 'نشان یا مشارکت یافت نشد.' };

      const check = evaluateAchievementAwardIdempotency({
        existingAwards: repo.challengeAchievementAwards ?? [],
        achievementDef: def,
        participationId,
        qualifyingEventKey,
      });
      if (!check.canAward) {
        pushToast({ title: 'نشان قبلاً اعطا شده است (بدون تکرار)', description: check.reason, tone: 'info' });
        return { ok: false, message: check.reason || 'تکراری است.' };
      }

      const awardId = v2MakeId('caward');
      const certCode = `CERT-${def.code}-${Math.floor(100 + Math.random() * 899)}`;
      updateRepo((prev) => ({
        ...prev,
        challengeAchievementAwards: [
          {
            id: awardId,
            workspaceId: activeWorkspaceId,
            challengeId: def.challengeId,
            achievementDefId: def.id,
            participationId,
            participantId: part.participantId,
            teamId: part.teamId,
            qualifyingEventKey,
            certificateMetaCode: certCode,
            awardedAt: todayIso(),
            awardedByName: actorName,
          },
          ...(prev.challengeAchievementAwards ?? []),
        ],
        challengeParticipations: prev.challengeParticipations.map((p) =>
          p.id === participationId && !p.achievements.includes(def.title)
            ? { ...p, achievements: [...p.achievements, def.title] }
            : p
        ),
      }));
      pushToast({ title: 'نشان و گواهی اعطا شد', description: `${def.title} (${certCode})`, tone: 'success' });
      return { ok: true, id: awardId, message: 'نشان اعطا شد.' };
    },
    [repo, activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  /* ==================== 7. CROSS-MODULE LINKS & MIGRATION RECOVERY ==================== */

  const createDomainLink = useCallback(
    (input: {
      sourceModule: DomainModuleName;
      sourceEntityType: string;
      sourceEntityId: string;
      targetModule: DomainModuleName;
      targetEntityType: string;
      targetEntityId: string;
      relationshipType: string;
      note?: string;
    }): MutationOutcome => {
      const candidate: Omit<DomainEntityLink, 'id' | 'createdAt'> = {
        workspaceId: activeWorkspaceId,
        createdByUserId: actorUserId,
        createdByName: actorName,
        ...input,
      };
      const check = validateDomainEntityLink({
        candidate,
        existingLinks: repo.domainEntityLinks ?? [],
        sourceWorkspaceId: activeWorkspaceId,
        targetWorkspaceId: activeWorkspaceId,
      });
      if (!check.ok) {
        pushToast({ title: 'خطا در ایجاد پیوند بین‌ماژولی', description: check.reason, tone: 'warning' });
        return { ok: false, message: check.reason || 'پیوند نامعتبر است.' };
      }
      const id = v2MakeId('dlink');
      updateRepo((prev) => ({
        ...prev,
        domainEntityLinks: [{ id, createdAt: todayIso(), ...candidate }, ...(prev.domainEntityLinks ?? [])],
      }));
      pushToast({ title: 'پیوند بین‌ماژولی ثبت شد', tone: 'success' });
      return { ok: true, id, message: 'ثبت شد.' };
    },
    [activeWorkspaceId, actorUserId, actorName, repo.domainEntityLinks, updateRepo, pushToast]
  );

  const removeDomainLink = useCallback(
    (linkId: string) => {
      updateRepo((prev) => ({
        ...prev,
        domainEntityLinks: (prev.domainEntityLinks ?? []).filter((l) => l.id !== linkId),
      }));
      pushToast({ title: 'پیوند حذف شد', tone: 'info' });
    },
    [updateRepo, pushToast]
  );

  const reRunIdempotentMigration = useCallback(() => {
    updateRepo((prev) => migrateEngagementRepoToV7(prev, { explicitReRun: true }));
    pushToast({
      title: 'مهاجرت یکتا (Schema v7) با موفقیت بازبینی شد',
      description: 'تمام رکوردهای قدیمی بدون تکرار یا حذف حفظ شدند.',
      tone: 'success',
    });
  }, [updateRepo, pushToast]);

  const exportRecoverySnapshotJson = useCallback(() => createRecoveryExportJson(repo), [repo]);

  return {
    // Workspace-scoped v2 collections
    wsFormPages,
    wsFormSections,
    wsFormFieldExtensions,
    wsFormConditionalRules,
    wsFormCalculationRules,
    wsFormAccessPolicies,
    wsFormReviews,
    wsFormTemplates,
    wsFormSubmissionExtensions,
    wsEligibilityRules,
    wsConfirmations,
    wsParticipantExtensions,
    wsSurveyInvitations,
    wsSurveyPolicies,
    wsSurveyTemplates,
    wsVenues,
    wsTracks,
    wsSpeakers,
    wsSessionExtensions,
    wsSessionEnrollments,
    wsEventAnnouncements,
    wsEventResources,
    wsCompetitionRounds,
    wsJudgeConflicts,
    wsEntryScreenings,
    wsRoundEvalLinks,
    wsResultSnapshots,
    wsAppeals,
    wsMilestoneExtensions,
    wsChallengePolicies,
    wsEvidenceRevisions,
    wsAchievementDefs,
    wsAchievementAwards,
    wsDomainLinks,
    wsAuditEvents,
    migrationReport: repo.engagementMigrationReport ?? null,

    // Pure analytical helpers bound for UI convenience
    computeFormAnalytics,
    evaluateRegistrationEligibility,
    computeSurveyAdvancedAnalytics,
    canLinkSurveyResponseToCrm,
    detectEventScheduleConflicts,
    computeRoundRankingsWithTieBreak,
    computeChallengeProgressV2,
    computeOptionalChallengeLeaderboard,

    // Mutations
    createFormFromTemplate,
    saveFormStudioVersion,
    submitAdvancedForm,
    recordFormReviewDecision,
    updateFormAccessPolicy,
    createFormInvitationToken,
    convertSubmissionToCrmLead,
    addRegistrationEligibilityRule,
    approveRegistrationIdempotently,
    upsertParticipantExtension,
    createSurveyFromTemplate,
    sendSurveyInvitation,
    updateSurveySuppressionThreshold,
    addEventVenue,
    addEventTrack,
    addEventSpeaker,
    upsertSessionExtension,
    enrollParticipantInSession,
    guardedEventCheckIn,
    postEventAnnouncement,
    addEventResource,
    screenCompetitionEntry,
    createCompetitionRound,
    declareJudgeConflict,
    guardedRecordJudgeEvaluation,
    advanceRoundEntries,
    publishImmutableResultSnapshot,
    submitCompetitionAppeal,
    decideCompetitionAppeal,
    updateMilestoneExtension,
    resubmitChallengeEvidence,
    createChallengeAchievementDef,
    awardChallengeAchievementIdempotently,
    createDomainLink,
    removeDomainLink,
    reRunIdempotentMigration,
    exportRecoverySnapshotJson,
  };
}
