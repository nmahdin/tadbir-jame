import { useCallback, useMemo } from 'react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { useEngagement, type MutationOutcome } from '../../engagement/EngagementContext';
import { useCrm } from '../useCrm';
import { useCrmExtended } from './useCrmExtended';
import {
  getParticipantContextForContact,
  isActivityOverdue,
  mergeContactsPure,
  normalizeEmail,
  normalizePhone,
  normalizeTextKey,
} from '../rules';
import type {
  CRMActivity,
  CRMActivityType,
  CRMAuditEvent,
  CRMCompany,
  CRMContact,
  CRMFieldConflictChoice,
  CRMLeadPriority,
  CRMLeadSourceType,
  CRMRepositorySlice,
} from '../types';
import {
  buildProposalRevisionClone,
  canAddCompanyRelationship,
  canTransitionLeadStage,
  canTransitionProposalStatus,
  canTransitionServiceCaseStatus,
  computeCrmV2ComprehensiveReport,
  computeProposalItemTotalToman,
  computeProposalTotalsToman,
  computeSalesTargetProgress,
  evaluateLeadQualificationWeighted,
  mapExtendedStageToV1LeadStatus,
  migrateAndRemovePipelineStage,
  repointCrmV2RecordsOnContactMerge,
  resolveAssignmentRuleUser,
  type CRMExtendedLeadStage,
} from './engine';
import { createCrmRecoveryExportJson } from './migration';
import type {
  CRMAllowedContactPurpose,
  CRMAssignmentStrategy,
  CRMCompanyProfileExtension,
  CRMCompanyRelationKind,
  CRMContactLifecycleStatus,
  CRMContactMethodKind,
  CRMContactMethodV2,
  CRMContactMethodVerification,
  CRMLeadQualificationAssessment,
  CRMPermissionKey,
  CRMProposalItem,
  CRMProposalStatus,
  CRMSalesProposal,
  CRMSalesTargetMetric,
  CRMSalesTargetScope,
  CRMServiceCase,
  CRMServiceCaseEvent,
  CRMServiceCasePriority,
  CRMServiceCaseStatus,
  CRMServiceCaseType,
  CRMSettingsConfig,
  CRMStakeholderInfluence,
} from './types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface UnifiedTimelineEntry {
  id: string;
  occurredAt: string;
  category:
    | 'activity'
    | 'interaction'
    | 'note'
    | 'lead'
    | 'opportunity'
    | 'proposal'
    | 'service_case'
    | 'form'
    | 'event'
    | 'survey'
    | 'campaign';
  modeLabel: 'ثبت دستی' | 'برنامه‌ریزی‌شده' | 'شبیه‌سازی‌شده' | 'رویداد تأییدشده منبع';
  title: string;
  detail: string;
  actorName: string;
  sourceModule: string;
}

export function useCrmV2() {
  const crm = useCrm();
  const { user, pushToast } = useTadbir();
  const { repo, updateRepo, activeWorkspaceId, demoRole } = useEngagement();

  const today = todayIso();
  const actorName = user.fullName || 'کارشناس CRM';

  /* ==================== Workspace-Scoped CRM 2.0 Collections ==================== */
  const contactMethodsV2 = useMemo(
    () => (repo.crmContactMethodsV2 ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmContactMethodsV2, activeWorkspaceId]
  );
  const contactProfiles = useMemo(
    () => (repo.crmContactProfiles ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmContactProfiles, activeWorkspaceId]
  );
  const customerCategories = useMemo(
    () => (repo.crmCustomerCategories ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmCustomerCategories, activeWorkspaceId]
  );
  const contactGroups = useMemo(
    () => (repo.crmContactGroups ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmContactGroups, activeWorkspaceId]
  );
  const companyRelationships = useMemo(
    () => (repo.crmCompanyRelationships ?? []).filter((x) => x.workspaceId === activeWorkspaceId && x.active),
    [repo.crmCompanyRelationships, activeWorkspaceId]
  );
  const companyProfiles = useMemo(
    () => (repo.crmCompanyProfiles ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmCompanyProfiles, activeWorkspaceId]
  );
  const leadSources = useMemo(
    () => (repo.crmLeadSources ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmLeadSources, activeWorkspaceId]
  );
  const qualificationCriteria = useMemo(
    () => (repo.crmQualificationCriteria ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmQualificationCriteria, activeWorkspaceId]
  );
  const qualificationAssessments = useMemo(
    () => (repo.crmLeadQualificationAssessments ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmLeadQualificationAssessments, activeWorkspaceId]
  );
  const leadExtensions = useMemo(
    () => (repo.crmLeadExtensions ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmLeadExtensions, activeWorkspaceId]
  );
  const lossReasons = useMemo(
    () => (repo.crmLossReasons ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmLossReasons, activeWorkspaceId]
  );
  const stakeholders = useMemo(
    () => (repo.crmOpportunityStakeholders ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmOpportunityStakeholders, activeWorkspaceId]
  );
  const opportunityExtensions = useMemo(
    () => (repo.crmOpportunityExtensions ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmOpportunityExtensions, activeWorkspaceId]
  );
  const proposals = useMemo(
    () => (repo.crmSalesProposals ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmSalesProposals, activeWorkspaceId]
  );
  const activityTypeConfigs = useMemo(
    () => (repo.crmActivityTypeConfigs ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmActivityTypeConfigs, activeWorkspaceId]
  );
  const activityExtensions = useMemo(
    () => (repo.crmActivityExtensions ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmActivityExtensions, activeWorkspaceId]
  );
  const serviceCases = useMemo(
    () => (repo.crmServiceCases ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmServiceCases, activeWorkspaceId]
  );
  const serviceCaseEvents = useMemo(
    () => (repo.crmServiceCaseEvents ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmServiceCaseEvents, activeWorkspaceId]
  );
  const assignmentRules = useMemo(
    () =>
      (repo.crmAssignmentRules ?? [])
        .filter((x) => x.workspaceId === activeWorkspaceId)
        .sort((a, b) => a.priorityOrder - b.priorityOrder),
    [repo.crmAssignmentRules, activeWorkspaceId]
  );
  const salesTargets = useMemo(
    () => (repo.crmSalesTargets ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmSalesTargets, activeWorkspaceId]
  );
  const sourceLinks = useMemo(
    () => (repo.crmSourceLinks ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmSourceLinks, activeWorkspaceId]
  );
  const permissionRoles = useMemo(
    () => (repo.crmPermissionRoles ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmPermissionRoles, activeWorkspaceId]
  );
  const duplicateRules = useMemo(
    () => (repo.crmDuplicateRules ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.crmDuplicateRules, activeWorkspaceId]
  );
  const settings: CRMSettingsConfig = useMemo(
    () =>
      (repo.crmSettingsConfigs ?? []).find((x) => x.workspaceId === activeWorkspaceId) ?? {
        workspaceId: activeWorkspaceId,
        defaultCurrencyLabel: 'تومان (عدد صحیح قطعی)',
        defaultQualificationPassScore: 65,
        requireLossReasonOnLost: true,
        allowReopenClosedOpportunity: true,
        autoAssignNewLeads: true,
        enforceManualOwnerLock: true,
        proposalDefaultValidityDays: 30,
        proposalDefaultTaxPercent: 10,
        updatedAt: today,
      },
    [repo.crmSettingsConfigs, activeWorkspaceId, today]
  );
  const financeParties = useMemo(
    () => (repo.financeParties ?? []).filter((p) => p.workspaceId === activeWorkspaceId),
    [repo.financeParties, activeWorkspaceId]
  );

  /* ==================== Permission Simulator Helper (Section 23) ==================== */
  const hasPermission = useCallback(
    (perm: CRMPermissionKey): boolean => {
      const roleCfg = permissionRoles.find((r) => r.roleKey === demoRole);
      if (roleCfg) return Boolean(roleCfg.permissions[perm]);
      return crm.canManageRole;
    },
    [permissionRoles, demoRole, crm.canManageRole]
  );

  /* ==================== Helper: Audit Event ==================== */
  const makeAudit = useCallback(
    (
      entityType: CRMAuditEvent['entityType'],
      entityId: string,
      action: string,
      summary: string
    ): CRMAuditEvent => ({
      id: makeId('crm-aud'),
      workspaceId: activeWorkspaceId,
      actorUserId: user.id,
      actorName,
      entityType,
      entityId,
      action,
      summary,
      timestamp: today,
    }),
    [activeWorkspaceId, user.id, actorName, today]
  );

  const ext = useCrmExtended({
    crm,
    repo,
    updateRepo,
    activeWorkspaceId,
    user,
    today,
    actorName,
    hasPermission,
    pushToast,
    contactProfiles,
    proposals,
    serviceCases,
  });

  /* ==================== Comprehensive 19-Metric Report & Targets ==================== */
  const computeFilteredReport = useCallback(
    (filters?: { ownerUserId?: string; pipelineId?: string }) =>
      computeCrmV2ComprehensiveReport({
        workspaceId: activeWorkspaceId,
        referenceDateIso: today,
        contacts: repo.crmContacts,
        companies: repo.crmCompanies,
        companyProfiles: repo.crmCompanyProfiles ?? [],
        leads: repo.crmLeads,
        leadExtensions: repo.crmLeadExtensions ?? [],
        pipelines: repo.crmPipelines,
        stages: repo.crmPipelineStages,
        opportunities: repo.crmOpportunities,
        opportunityExtensions: repo.crmOpportunityExtensions ?? [],
        stageHistories: repo.crmStageHistories,
        proposals: repo.crmSalesProposals ?? [],
        activities: repo.crmActivities,
        activityExtensions: repo.crmActivityExtensions ?? [],
        serviceCases: repo.crmServiceCases ?? [],
        campaigns: repo.campaigns,
        financeSalesInvoices: repo.financeSalesInvoices,
        financeCustomerReceipts: repo.financeCustomerReceipts,
        filterOwnerUserId: filters?.ownerUserId || undefined,
        filterPipelineId: filters?.pipelineId || undefined,
      }),
    [activeWorkspaceId, today, repo]
  );

  const comprehensiveReport = useMemo(() => computeFilteredReport(), [computeFilteredReport]);

  const targetProgressList = useMemo(
    () =>
      salesTargets.map((target) => ({
        target,
        ...computeSalesTargetProgress({
          target,
          opportunities: crm.wsOpportunities,
          leads: crm.wsLeads,
          activities: crm.wsCrmActivities,
        }),
      })),
    [salesTargets, crm.wsOpportunities, crm.wsLeads, crm.wsCrmActivities]
  );

  /* ==================== Unified 360 Customer & Company Timeline (Section 14) ==================== */
  const buildUnifiedTimeline = useCallback(
    (target: { contactId?: string; companyId?: string }): UnifiedTimelineEntry[] => {
      const entries: UnifiedTimelineEntry[] = [];
      const matchContact = (cid: string | null) => Boolean(target.contactId && cid === target.contactId);
      const matchCompany = (coid: string | null) => Boolean(target.companyId && coid === target.companyId);

      // 1. Activities
      for (const a of crm.wsCrmActivities) {
        if (matchContact(a.contactId) || matchCompany(a.companyId)) {
          entries.push({
            id: `tl-act-${a.id}`,
            occurredAt: a.completedAt ?? a.scheduledAt ?? a.createdAt,
            category: 'activity',
            modeLabel: a.status === 'completed' ? 'ثبت دستی' : 'برنامه‌ریزی‌شده',
            title: `فعالیت: ${a.title}`,
            detail: a.outcome || a.description || `وضعیت: ${a.status}`,
            actorName: a.assignedUserName ?? 'تخصیص‌نیافته',
            sourceModule: 'CRM فعالیت‌ها',
          });
        }
      }

      // 2. Interactions
      for (const i of crm.wsInteractions) {
        if (matchContact(i.contactId) || matchCompany(i.companyId)) {
          entries.push({
            id: `tl-int-${i.id}`,
            occurredAt: i.occurredAt,
            category: i.interactionType === 'form_submission' ? 'form' : 'interaction',
            modeLabel:
              i.communicationMode === 'recorded_manual'
                ? 'ثبت دستی'
                : i.communicationMode === 'planned'
                  ? 'برنامه‌ریزی‌شده'
                  : i.communicationMode === 'simulated'
                    ? 'شبیه‌سازی‌شده'
                    : 'رویداد تأییدشده منبع',
            title: `تعامل: ${i.summary}`,
            detail: `منبع: ${i.sourceType}`,
            actorName: i.recordedByName,
            sourceModule: 'CRM تعاملات',
          });
        }
      }

      // 3. Notes
      for (const n of crm.wsNotes) {
        if (
          (target.contactId && n.entityType === 'contact' && n.entityId === target.contactId) ||
          (target.companyId && n.entityType === 'company' && n.entityId === target.companyId)
        ) {
          entries.push({
            id: `tl-note-${n.id}`,
            occurredAt: n.createdAt,
            category: 'note',
            modeLabel: 'ثبت دستی',
            title: 'یادداشت داخلی CRM',
            detail: n.content,
            actorName: n.authorName,
            sourceModule: 'CRM یادداشت‌ها',
          });
        }
      }

      // 4. Leads
      for (const l of crm.wsLeads) {
        if (matchContact(l.contactId) || matchCompany(l.companyId)) {
          entries.push({
            id: `tl-lead-${l.id}`,
            occurredAt: l.updatedAt,
            category: 'lead',
            modeLabel: l.sourceType === 'form_submission' ? 'رویداد تأییدشده منبع' : 'ثبت دستی',
            title: `سرنخ: ${l.title}`,
            detail: `وضعیت: ${l.status} · امتیاز صلاحیت: ${l.qualification.score}`,
            actorName: l.assignedUserName ?? 'تخصیص‌نیافته',
            sourceModule: 'CRM سرنخ‌ها',
          });
        }
      }

      // 5. Opportunities & Proposals
      for (const o of crm.wsOpportunities) {
        if (matchContact(o.contactId) || matchCompany(o.companyId)) {
          entries.push({
            id: `tl-opp-${o.id}`,
            occurredAt: o.updatedAt,
            category: 'opportunity',
            modeLabel: 'ثبت دستی',
            title: `فرصت فروش: ${o.title}`,
            detail: `وضعیت: ${o.status} · احتمال: ${o.probabilityPercent}%`,
            actorName: o.ownerName,
            sourceModule: 'CRM فرصت‌ها',
          });
          for (const p of proposals.filter((pr) => pr.opportunityId === o.id)) {
            entries.push({
              id: `tl-prop-${p.id}`,
              occurredAt: p.updatedAt,
              category: 'proposal',
              modeLabel: p.customerDecisionMode === 'manual_fictional' ? 'ثبت دستی' : 'برنامه‌ریزی‌شده',
              title: `پیشنهاد فروش ${p.proposalNumber} (نسخه ${p.revisionNumber})`,
              detail: `وضعیت: ${p.status} · جمع کل: ${p.totalToman.toLocaleString('fa-IR')} تومان`,
              actorName: p.createdByName,
              sourceModule: 'CRM پیشنهادهای فروش',
            });
          }
        }
      }

      // 6. CRM Service Cases
      for (const sc of serviceCases) {
        if (matchContact(sc.contactId) || matchCompany(sc.companyId)) {
          entries.push({
            id: `tl-case-${sc.id}`,
            occurredAt: sc.updatedAt,
            category: 'service_case',
            modeLabel: 'ثبت دستی',
            title: `پرونده خدمات ${sc.caseNumber}: ${sc.subject}`,
            detail: `وضعیت: ${sc.status} · اولویت: ${sc.priority}`,
            actorName: sc.assignedUserName ?? 'تخصیص‌نیافته',
            sourceModule: 'CRM خدمات مشتری',
          });
        }
      }

      // 7. Linked Participant Events & Identified Surveys (STRICTLY excludes anonymous surveys!)
      if (target.contactId) {
        const ctx = getParticipantContextForContact({
          contactId: target.contactId,
          workspaceId: activeWorkspaceId,
          participantLinks: crm.wsParticipantLinks,
          participants: crm.participants,
          registrations: crm.wsRegistrations,
          events: crm.wsEvents,
          surveys: crm.wsSurveys,
          surveyResponses: crm.wsSurveyResponses,
        });
        for (const ev of ctx.relatedEvents) {
          entries.push({
            id: `tl-ev-${ev.id}`,
            occurredAt: ev.startAt,
            category: 'event',
            modeLabel: 'رویداد تأییدشده منبع',
            title: `مشارکت در رویداد: ${ev.title}`,
            detail: `مکان: ${ev.location} (مالکیت رکورد در ماژول رویدادها محفوظ است)`,
            actorName: ev.ownerName,
            sourceModule: 'ماژول رویدادها',
          });
        }
        for (const sr of ctx.identifiedSurveyResponses) {
          entries.push({
            id: `tl-sr-${sr.id}`,
            occurredAt: sr.submittedAt,
            category: 'survey',
            modeLabel: 'رویداد تأییدشده منبع',
            title: `پاسخ نظرسنجی باهویت (${sr.surveyId})`,
            detail: 'تنها نظرسنجی‌های غیرناشناس مجاز به نمایش در خط زمانی هستند.',
            actorName: 'شرکت‌کننده متصل',
            sourceModule: 'ماژول نظرسنجی',
          });
        }
      }

      return entries.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
    },
    [crm, proposals, serviceCases, activeWorkspaceId]
  );

  /* ==================== Group B Mutations: Contact/Company Edit, Methods, Groups, Hierarchy, Bulk & Merge V2 ==================== */

  const updateContactProfile = useCallback(
    (params: {
      contactId: string;
      firstName: string;
      lastName: string;
      jobTitle: string;
      description: string;
      lifecycleStatus: CRMContactLifecycleStatus;
      categoryIds: string[];
      preferredChannel: CRMContactMethodKind;
      bestTimeToReach: string;
      doNotCall: boolean;
      doNotEmail: boolean;
      ownerLocked: boolean;
    }): MutationOutcome => {
      if (!hasPermission('manage_contacts')) {
        return { ok: false, message: 'نقش فعلی مجوز ویرایش مخاطب را ندارد.' };
      }
      const target = crm.wsContacts.find((c) => c.id === params.contactId);
      if (!target) return { ok: false, message: 'مخاطب یافت نشد.' };
      const displayName = `${params.firstName.trim()} ${params.lastName.trim()}`.trim();
      if (!displayName) return { ok: false, message: 'نام مخاطب نمی‌تواند خالی باشد.' };

      updateRepo((prev) => {
        const hasProf = (prev.crmContactProfiles ?? []).some((p) => p.contactId === target.id);
        const nextProfiles = hasProf
          ? prev.crmContactProfiles.map((p) =>
              p.contactId === target.id
                ? {
                    ...p,
                    lifecycleStatus: params.lifecycleStatus,
                    categoryIds: params.categoryIds,
                    ownerLocked: params.ownerLocked,
                    contactPreferences: {
                      preferredChannel: params.preferredChannel,
                      bestTimeToReach: params.bestTimeToReach.trim() || 'ساعات اداری',
                      doNotCall: params.doNotCall,
                      doNotEmail: params.doNotEmail,
                    },
                    updatedAt: today,
                  }
                : p
            )
          : [
              {
                contactId: target.id,
                workspaceId: activeWorkspaceId,
                contactCode: `CT-${Date.now().toString().slice(-4)}`,
                lifecycleStatus: params.lifecycleStatus,
                categoryIds: params.categoryIds,
                groupIds: [],
                preferredLanguage: 'fa' as const,
                timezone: 'Asia/Tehran',
                contactPreferences: {
                  preferredChannel: params.preferredChannel,
                  bestTimeToReach: params.bestTimeToReach.trim() || 'ساعات اداری',
                  doNotCall: params.doNotCall,
                  doNotEmail: params.doNotEmail,
                },
                ownerLocked: params.ownerLocked,
                lastInteractionAt: today,
                nextFollowUpAt: null,
                updatedAt: today,
              },
              ...(prev.crmContactProfiles ?? []),
            ];

        return {
          ...prev,
          crmContacts: prev.crmContacts.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  firstName: params.firstName.trim() || displayName,
                  lastName: params.lastName.trim(),
                  displayName,
                  jobTitle: params.jobTitle.trim(),
                  description: params.description.trim(),
                  updatedAt: today,
                }
              : c
          ),
          crmContactProfiles: nextProfiles,
          crmAuditEvents: [
            makeAudit('contact', target.id, 'contact_profile_updated', `پرونده مخاطب «${displayName}» ویرایش شد.`),
            ...prev.crmAuditEvents,
          ],
        };
      });
      pushToast({ tone: 'success', title: 'اطلاعات مخاطب ذخیره شد', description: displayName });
      return { ok: true, message: 'ویرایش مخاطب ذخیره شد.' };
    },
    [hasPermission, crm.wsContacts, updateRepo, today, activeWorkspaceId, makeAudit, pushToast]
  );

  const addContactMethodV2 = useCallback(
    (params: {
      ownerEntityType: 'contact' | 'company';
      ownerEntityId: string;
      methodType: CRMContactMethodKind;
      value: string;
      label: string;
      verificationStatus: CRMContactMethodVerification;
      allowedContactPurpose: CRMAllowedContactPurpose;
      isPrimary?: boolean;
    }): MutationOutcome => {
      if (!hasPermission('manage_contacts')) return { ok: false, message: 'مجوز ویرایش راه ارتباطی را ندارید.' };
      const clean = params.value.trim();
      if (!clean) return { ok: false, message: 'مقدار راه ارتباطی الزامی است.' };
      const normalized =
        params.methodType === 'email'
          ? normalizeEmail(clean)
          : params.methodType === 'mobile' || params.methodType === 'phone' || params.methodType === 'whatsapp'
            ? normalizePhone(clean)
            : normalizeTextKey(clean);

      const newMethod: CRMContactMethodV2 = {
        id: makeId('crm-cm2'),
        workspaceId: activeWorkspaceId,
        ownerEntityType: params.ownerEntityType,
        ownerEntityId: params.ownerEntityId,
        methodType: params.methodType,
        value: clean,
        normalizedValue: normalized,
        label: params.label.trim() || 'اصلی',
        isPrimary: Boolean(params.isPrimary),
        verificationStatus: params.verificationStatus,
        allowedContactPurpose: params.allowedContactPurpose,
        createdAt: today,
      };

      updateRepo((prev) => ({
        ...prev,
        crmContactMethodsV2: [newMethod, ...(prev.crmContactMethodsV2 ?? [])],
        // Keep v1 Contact arrays synced for email/mobile/phone so duplicate detector stays consistent
        crmContacts:
          params.ownerEntityType === 'contact' && (params.methodType === 'email' || params.methodType === 'mobile' || params.methodType === 'phone')
            ? prev.crmContacts.map((c) => {
                if (c.id !== params.ownerEntityId) return c;
                if (params.methodType === 'email') {
                  return {
                    ...c,
                    emailAddresses: [...c.emailAddresses, { id: newMethod.id, label: newMethod.label, value: clean, isPrimary: Boolean(params.isPrimary) }],
                    updatedAt: today,
                  };
                }
                return {
                  ...c,
                  phoneNumbers: [...c.phoneNumbers, { id: newMethod.id, label: newMethod.label, value: clean, isPrimary: Boolean(params.isPrimary) }],
                  updatedAt: today,
                };
              })
            : prev.crmContacts,
      }));
      pushToast({ tone: 'success', title: 'راه ارتباطی جدید ثبت شد', description: clean });
      return { ok: true, message: 'راه ارتباطی اضافه شد.', id: newMethod.id };
    },
    [hasPermission, activeWorkspaceId, today, updateRepo, pushToast]
  );

  const createCustomerCategory = useCallback(
    (params: { code: string; name: string; entityScope: 'contact' | 'company' | 'both'; description: string }): MutationOutcome => {
      if (!hasPermission('manage_crm_settings')) return { ok: false, message: 'مجوز مدیریت دسته‌بندی‌ها را ندارید.' };
      if (!params.name.trim()) return { ok: false, message: 'نام دسته‌بندی الزامی است.' };
      const id = makeId('crm-cat');
      updateRepo((prev) => ({
        ...prev,
        crmCustomerCategories: [
          {
            id,
            workspaceId: activeWorkspaceId,
            code: params.code.trim().toUpperCase() || `CAT-${Date.now().toString().slice(-3)}`,
            name: params.name.trim(),
            entityScope: params.entityScope,
            color: 'blue',
            description: params.description.trim(),
            active: true,
            createdAt: today,
          },
          ...(prev.crmCustomerCategories ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'دسته‌بندی مشتری ایجاد شد', description: params.name.trim() });
      return { ok: true, message: 'دسته‌بندی ایجاد شد.', id };
    },
    [hasPermission, activeWorkspaceId, today, updateRepo, pushToast]
  );

  const createContactGroup = useCallback(
    (params: { name: string; description: string; contactIds: string[] }): MutationOutcome => {
      if (!hasPermission('manage_contacts')) return { ok: false, message: 'مجوز ساخت گروه مخاطب را ندارید.' };
      if (!params.name.trim()) return { ok: false, message: 'نام گروه مخاطب الزامی است.' };
      const id = makeId('crm-grp');
      updateRepo((prev) => ({
        ...prev,
        crmContactGroups: [
          {
            id,
            workspaceId: activeWorkspaceId,
            name: params.name.trim(),
            description: params.description.trim(),
            contactIds: params.contactIds,
            ownerUserId: user.id,
            ownerName: actorName,
            archived: false,
            createdAt: today,
            updatedAt: today,
          },
          ...(prev.crmContactGroups ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'گروه مخاطبان ثبت شد', description: params.name.trim() });
      return { ok: true, message: 'گروه ایجاد شد.', id };
    },
    [hasPermission, activeWorkspaceId, user.id, actorName, today, updateRepo, pushToast]
  );

  const updateCompanyProfile = useCallback(
    (params: {
      companyId: string;
      name: string;
      industry: string;
      website: string;
      location: string;
      classification: CRMCompanyProfileExtension['classification'];
      customerStatus: CRMCompanyProfileExtension['customerStatus'];
      ownerUserId: string;
      financialPartyId: string | null;
      ownerLocked: boolean;
    }): MutationOutcome => {
      if (!hasPermission('manage_companies')) return { ok: false, message: 'مجوز ویرایش شرکت را ندارید.' };
      const target = crm.wsCompanies.find((c) => c.id === params.companyId);
      if (!target) return { ok: false, message: 'شرکت یافت نشد.' };
      const owner = crm.eligibleUsers.find((u) => u.userId === params.ownerUserId);

      updateRepo((prev) => {
        const hasProf = (prev.crmCompanyProfiles ?? []).some((p) => p.companyId === target.id);
        const nextProfiles = hasProf
          ? prev.crmCompanyProfiles.map((p) =>
              p.companyId === target.id
                ? {
                    ...p,
                    classification: params.classification,
                    customerStatus: params.customerStatus,
                    financialPartyId: params.financialPartyId || null,
                    ownerLocked: params.ownerLocked,
                    updatedAt: today,
                  }
                : p
            )
          : [
              {
                companyId: target.id,
                workspaceId: activeWorkspaceId,
                accountCode: `ACC-${Date.now().toString().slice(-4)}`,
                classification: params.classification,
                customerStatus: params.customerStatus,
                categoryIds: [],
                addresses: [],
                financialPartyId: params.financialPartyId || null,
                ownerLocked: params.ownerLocked,
                updatedAt: today,
              },
              ...(prev.crmCompanyProfiles ?? []),
            ];

        return {
          ...prev,
          crmCompanies: prev.crmCompanies.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  name: params.name.trim() || c.name,
                  industry: params.industry.trim() || undefined,
                  website: params.website.trim() || undefined,
                  location: params.location.trim() || undefined,
                  ownerUserId: owner?.userId ?? c.ownerUserId,
                  ownerName: owner?.fullName ?? c.ownerName,
                  updatedAt: today,
                }
              : c
          ),
          crmCompanyProfiles: nextProfiles,
          crmAuditEvents: [
            makeAudit('company', target.id, 'company_updated', `اطلاعات حساب شرکت «${params.name.trim() || target.name}» ویرایش شد.`),
            ...prev.crmAuditEvents,
          ],
        };
      });
      pushToast({ tone: 'success', title: 'اطلاعات شرکت ذخیره شد' });
      return { ok: true, message: 'ویرایش شرکت انجام شد.' };
    },
    [hasPermission, crm.wsCompanies, crm.eligibleUsers, updateRepo, today, activeWorkspaceId, makeAudit, pushToast]
  );

  const addCompanyRelationship = useCallback(
    (params: {
      fromCompanyId: string;
      toCompanyId: string;
      relationType: CRMCompanyRelationKind;
      notes: string;
    }): MutationOutcome => {
      if (!hasPermission('manage_companies')) return { ok: false, message: 'مجوز ثبت رابطه شرکتی را ندارید.' };
      const check = canAddCompanyRelationship({
        workspaceId: activeWorkspaceId,
        fromCompanyId: params.fromCompanyId,
        toCompanyId: params.toCompanyId,
        relationType: params.relationType,
        companies: repo.crmCompanies,
        existingRelationships: repo.crmCompanyRelationships ?? [],
      });
      if (!check.ok) {
        pushToast({ tone: 'warning', title: 'رابطه شرکتی مسدود شد', description: check.message });
        return { ok: false, message: check.message };
      }
      const id = makeId('crm-corel');
      updateRepo((prev) => ({
        ...prev,
        crmCompanyRelationships: [
          {
            id,
            workspaceId: activeWorkspaceId,
            fromCompanyId: params.fromCompanyId,
            toCompanyId: params.toCompanyId,
            relationType: params.relationType,
            notes: params.notes.trim(),
            active: true,
            createdAt: today,
          },
          ...(prev.crmCompanyRelationships ?? []),
        ],
        crmAuditEvents: [
          makeAudit('company', params.fromCompanyId, 'company_relationship_added', `رابطه شرکتی (${params.relationType}) ثبت شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'رابطه بین شرکت‌ها ثبت شد' });
      return { ok: true, message: 'رابطه ثبت شد.', id };
    },
    [hasPermission, activeWorkspaceId, repo.crmCompanies, repo.crmCompanyRelationships, updateRepo, today, makeAudit, pushToast]
  );

  const mergeContactsV2 = useCallback(
    (
      survivingContactId: string,
      mergedContactId: string,
      conflictChoices: CRMFieldConflictChoice[]
    ): MutationOutcome => {
      if (!hasPermission('merge_contacts')) {
        return { ok: false, message: 'نقش فعلی مجوز ادغام مخاطبان را ندارد.' };
      }
      const res = mergeContactsPure({
        slice: repo as CRMRepositorySlice,
        survivingContactId,
        mergedContactId,
        conflictChoices,
        actorUserId: user.id,
        actorName,
        nowIso: today,
      });
      if (!res.ok) {
        pushToast({ tone: 'warning', title: 'ادغام انجام نشد', description: res.message });
        return { ok: false, message: res.message };
      }
      const nextV2 = repointCrmV2RecordsOnContactMerge({
        v2: repo,
        survivingContactId,
        mergedContactId,
        nowIso: today,
      });
      updateRepo((prev) => ({
        ...prev,
        ...res.nextSlice,
        crmOpportunityStakeholders: nextV2.crmOpportunityStakeholders,
        crmServiceCases: nextV2.crmServiceCases,
        crmContactMethodsV2: nextV2.crmContactMethodsV2,
        crmContactGroups: nextV2.crmContactGroups,
        crmSourceLinks: nextV2.crmSourceLinks,
        crmContactProfiles: nextV2.crmContactProfiles,
      }));
      pushToast({
        tone: 'success',
        title: 'ادغام کامل مخاطبان (CRM 2.0) انجام شد',
        description: 'سرنخ‌ها، فرصت‌ها، ذی‌نفعان، فعالیت‌ها و پرونده‌های خدمات بدون یتیم‌شدن منتقل شدند.',
      });
      return { ok: true, message: 'ادغام کامل انجام شد.' };
    },
    [hasPermission, repo, user.id, actorName, today, updateRepo, pushToast]
  );

  const bulkReassignContacts = useCallback(
    (contactIds: string[], newOwnerUserId: string): MutationOutcome => {
      if (!hasPermission('manage_contacts')) return { ok: false, message: 'مجوز بازتخصیص گروهی را ندارید.' };
      const owner = crm.eligibleUsers.find((u) => u.userId === newOwnerUserId);
      if (!owner) return { ok: false, message: 'کاربر مقصد عضو مجاز این فضای کاری نیست.' };
      const lockedSet = new Set(
        contactProfiles.filter((p) => p.ownerLocked).map((p) => p.contactId)
      );
      const eligibleIds = contactIds.filter((id) => !settings.enforceManualOwnerLock || !lockedSet.has(id));
      if (eligibleIds.length === 0) {
        return { ok: false, message: 'تمامی مخاطبان انتخاب‌شده دارای قفل مالک دستی هستند.' };
      }
      const idSet = new Set(eligibleIds);
      updateRepo((prev) => ({
        ...prev,
        crmContacts: prev.crmContacts.map((c) =>
          c.workspaceId === activeWorkspaceId && idSet.has(c.id)
            ? { ...c, ownerUserId: owner.userId, ownerName: owner.fullName, updatedAt: today }
            : c
        ),
        crmAuditEvents: [
          makeAudit('contact', eligibleIds[0], 'bulk_reassigned', `${eligibleIds.length} مخاطب به ${owner.fullName} بازتخصیص داده شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'بازتخصیص گروهی انجام شد', description: `${eligibleIds.length} مخاطب به ${owner.fullName}` });
      return { ok: true, message: `${eligibleIds.length} مخاطب بازتخصیص شد.` };
    },
    [hasPermission, crm.eligibleUsers, contactProfiles, settings.enforceManualOwnerLock, updateRepo, activeWorkspaceId, today, makeAudit, pushToast]
  );

  const bulkTagContacts = useCallback(
    (contactIds: string[], tagName: string): MutationOutcome => {
      if (!hasPermission('manage_contacts')) return { ok: false, message: 'مجوز برچسب‌گذاری گروهی را ندارید.' };
      const clean = tagName.trim();
      if (!clean || contactIds.length === 0) return { ok: false, message: 'نام برچسب و حداقل یک مخاطب الزامی است.' };
      const idSet = new Set(contactIds);
      const norm = normalizeTextKey(clean);
      updateRepo((prev) => ({
        ...prev,
        crmContacts: prev.crmContacts.map((c) => {
          if (c.workspaceId !== activeWorkspaceId || !idSet.has(c.id)) return c;
          if (c.tags.some((t) => normalizeTextKey(t) === norm)) return c;
          return { ...c, tags: [...c.tags, clean], updatedAt: today };
        }),
        crmAuditEvents: [
          makeAudit('contact', contactIds[0], 'bulk_tagged', `برچسب «${clean}» به ${contactIds.length} مخاطب افزوده شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'برچسب‌گذاری گروهی انجام شد' });
      return { ok: true, message: 'برچسب گروهی ثبت شد.' };
    },
    [hasPermission, updateRepo, activeWorkspaceId, today, makeAudit, pushToast]
  );

  /* ==================== Group C Mutations: Leads V2, Weighted Qualification & Assignment ==================== */

  const createLeadV2 = useCallback(
    (params: {
      title: string;
      contactId?: string | null;
      companyId?: string | null;
      sourceType: CRMLeadSourceType;
      leadSourceId?: string | null;
      campaignId?: string | null;
      assignedUserId?: string | null;
      priority: CRMLeadPriority;
      expectedValueToman?: number | null;
      expectedDecisionDate?: string | null;
      description?: string;
      useAssignmentRule?: boolean;
    }): MutationOutcome => {
      if (!hasPermission('manage_leads')) return { ok: false, message: 'مجوز ثبت سرنخ را ندارید.' };

      let chosenOwnerId = params.assignedUserId ?? null;
      let matchedRuleId: string | null = null;
      let nextCursor: number | null = null;

      if (!chosenOwnerId && (params.useAssignmentRule ?? settings.autoAssignNewLeads)) {
        const auto = resolveAssignmentRuleUser({
          rules: assignmentRules,
          workspaceId: activeWorkspaceId,
          entityType: 'lead',
          sourceType: params.sourceType,
          priority: params.priority,
          eligibleWorkspaceUserIds: crm.eligibleUsers.map((u) => u.userId),
        });
        if (auto.selectedUserId) {
          chosenOwnerId = auto.selectedUserId;
          matchedRuleId = auto.matchedRuleId;
          nextCursor = auto.nextCursor;
        }
      }

      const res = crm.createLead({
        title: params.title,
        contactId: params.contactId,
        companyId: params.companyId,
        sourceType: params.sourceType,
        campaignId: params.campaignId,
        assignedUserId: chosenOwnerId,
        priority: params.priority,
        expectedValueToman: params.expectedValueToman,
        description: params.description,
      });
      if (!res.ok || !res.id) return res;

      const leadId = res.id;
      const code = `LD-${today.slice(0, 4)}-${String(crm.wsLeads.length + 1).padStart(3, '0')}`;
      updateRepo((prev) => ({
        ...prev,
        crmLeadExtensions: [
          {
            leadId,
            workspaceId: activeWorkspaceId,
            leadCode: code,
            extendedStage: chosenOwnerId ? 'assigned' : 'new',
            leadSourceId: params.leadSourceId ?? null,
            registrationId: null,
            expectedDecisionDate: params.expectedDecisionDate || null,
            disqualificationReason: null,
            ownerLocked: Boolean(params.assignedUserId),
            contactAttemptsCount: 0,
            lastContactedAt: null,
            updatedAt: today,
          },
          ...(prev.crmLeadExtensions ?? []),
        ],
        crmAssignmentRules:
          matchedRuleId && nextCursor !== null
            ? (prev.crmAssignmentRules ?? []).map((r) =>
                r.id === matchedRuleId ? { ...r, roundRobinCursor: nextCursor!, updatedAt: today } : r
              )
            : prev.crmAssignmentRules,
      }));
      return res;
    },
    [hasPermission, settings.autoAssignNewLeads, assignmentRules, activeWorkspaceId, crm, today, updateRepo]
  );

  const transitionLeadStageV2 = useCallback(
    (params: {
      leadId: string;
      nextStage: CRMExtendedLeadStage;
      disqualificationReason?: string;
      incrementContactAttempt?: boolean;
    }): MutationOutcome => {
      if (!hasPermission('manage_leads')) return { ok: false, message: 'مجوز تغییر وضعیت سرنخ را ندارید.' };
      const lead = crm.wsLeads.find((l) => l.id === params.leadId);
      if (!lead) return { ok: false, message: 'سرنخ یافت نشد.' };
      const ext = leadExtensions.find((e) => e.leadId === lead.id);
      const currentStage: CRMExtendedLeadStage = ext?.extendedStage ?? lead.status;

      const guard = canTransitionLeadStage(currentStage, params.nextStage);
      if (!guard.ok) {
        pushToast({ tone: 'warning', title: 'انتقال وضعیت مجاز نیست', description: guard.message });
        return { ok: false, message: guard.message };
      }

      if (params.nextStage === 'unqualified' && !params.disqualificationReason?.trim()) {
        return { ok: false, message: 'ثبت دلیل رد / فاقد شرایط بودن سرنخ الزامی است.' };
      }

      const v1Status = mapExtendedStageToV1LeadStatus(params.nextStage);
      const res = crm.updateLeadStatusAndQualification({
        leadId: lead.id,
        status: v1Status,
        qualification:
          params.nextStage === 'unqualified'
            ? { result: 'unqualified', notes: params.disqualificationReason?.trim() || lead.qualification.notes }
            : params.nextStage === 'qualified'
              ? { result: 'qualified' }
              : undefined,
      });
      if (!res.ok) return res;

      updateRepo((prev) => ({
        ...prev,
        crmLeadExtensions: (prev.crmLeadExtensions ?? []).map((e) =>
          e.leadId === lead.id
            ? {
                ...e,
                extendedStage: params.nextStage,
                disqualificationReason:
                  params.nextStage === 'unqualified'
                    ? params.disqualificationReason?.trim() || 'فاقد شرایط'
                    : e.disqualificationReason,
                contactAttemptsCount:
                  e.contactAttemptsCount + (params.incrementContactAttempt || params.nextStage === 'contacted' ? 1 : 0),
                lastContactedAt:
                  params.incrementContactAttempt || params.nextStage === 'contacted' ? today : e.lastContactedAt,
                updatedAt: today,
              }
            : e
        ),
      }));
      pushToast({ tone: 'success', title: 'چرخه عمر سرنخ به‌روزرسانی شد' });
      return { ok: true, message: 'وضعیت سرنخ تغییر یافت.' };
    },
    [hasPermission, crm, leadExtensions, pushToast, updateRepo, today]
  );

  const runWeightedLeadQualification = useCallback(
    (params: {
      leadId: string;
      responses: Record<string, string>;
      reasonCode: string;
      notes: string;
    }): MutationOutcome => {
      if (!hasPermission('manage_leads')) return { ok: false, message: 'مجوز صلاحیت‌سنجی سرنخ را ندارید.' };
      const lead = crm.wsLeads.find((l) => l.id === params.leadId);
      if (!lead) return { ok: false, message: 'سرنخ یافت نشد.' };
      if (lead.status === 'converted') {
        return { ok: false, message: 'سرنخ تبدیل‌شده قابل ارزیابی مجدد نیست.' };
      }

      const evalRes = evaluateLeadQualificationWeighted({
        criteria: qualificationCriteria,
        responses: params.responses,
        passScoreThreshold: settings.defaultQualificationPassScore,
      });

      const assessment: CRMLeadQualificationAssessment = {
        id: makeId('crm-lqa'),
        workspaceId: activeWorkspaceId,
        leadId: lead.id,
        evaluatedByUserId: user.id,
        evaluatedByName: actorName,
        evaluatedAt: today,
        responses: params.responses,
        computedWeightedScore: evalRes.computedWeightedScore,
        missingRequiredCriterionIds: evalRes.missingRequiredCriterionIds,
        result: evalRes.result,
        reasonCode: params.reasonCode.trim() || (evalRes.result === 'qualified' ? 'SCORE_PASS' : 'NEEDS_REVIEW'),
        notes: params.notes.trim(),
      };

      const nextStatus =
        evalRes.result === 'qualified'
          ? 'qualified'
          : evalRes.result === 'unqualified'
            ? 'unqualified'
            : 'in_qualification';

      crm.updateLeadStatusAndQualification({
        leadId: lead.id,
        status: nextStatus,
        qualification: {
          score: evalRes.computedWeightedScore,
          result: evalRes.result,
          notes: params.notes.trim() || lead.qualification.notes,
        },
      });

      updateRepo((prev) => ({
        ...prev,
        crmLeadQualificationAssessments: [assessment, ...(prev.crmLeadQualificationAssessments ?? [])],
        crmLeadExtensions: (prev.crmLeadExtensions ?? []).map((e) =>
          e.leadId === lead.id ? { ...e, extendedStage: nextStatus, updatedAt: today } : e
        ),
      }));

      pushToast({
        tone: evalRes.result === 'qualified' ? 'success' : 'info',
        title: `امتیاز وزنی صلاحیت‌سنجی: ${evalRes.computedWeightedScore} / ۱۰۰`,
        description:
          evalRes.missingRequiredCriterionIds.length > 0
            ? `${evalRes.missingRequiredCriterionIds.length} معیار الزامی هنوز تکمیل نشده است.`
            : evalRes.result === 'qualified'
              ? 'سرنخ واجد شرایط تبدیل به فرصت شد.'
              : 'سرنخ به حد نصاب امتیاز نرسید.',
      });
      if (evalRes.result === 'qualified') {
        ext.triggerAutomationEvent({
          triggerEvent: 'lead_qualified',
          entityRef: `lead:${lead.id}`,
          entityLabel: lead.title,
          context: { priority: lead.priority, expectedValueToman: lead.expectedValueToman, sourceType: lead.sourceType },
        });
      }
      return { ok: true, message: 'ارزیابی صلاحیت‌سنجی ثبت شد.', id: assessment.id };
    },
    [hasPermission, crm, qualificationCriteria, settings.defaultQualificationPassScore, activeWorkspaceId, user.id, actorName, today, updateRepo, pushToast, ext]
  );

  const assignLeadViaRules = useCallback(
    (leadId: string): MutationOutcome => {
      if (!hasPermission('manage_leads')) return { ok: false, message: 'مجوز تخصیص سرنخ را ندارید.' };
      const lead = crm.wsLeads.find((l) => l.id === leadId);
      if (!lead) return { ok: false, message: 'سرنخ یافت نشد.' };
      const ext = leadExtensions.find((e) => e.leadId === lead.id);

      const res = resolveAssignmentRuleUser({
        rules: assignmentRules,
        workspaceId: activeWorkspaceId,
        entityType: 'lead',
        sourceType: lead.sourceType,
        priority: lead.priority,
        eligibleWorkspaceUserIds: crm.eligibleUsers.map((u) => u.userId),
        currentOwnerUserId: lead.assignedUserId,
        ownerLocked: ext?.ownerLocked ?? false,
      });

      if (res.blockedByManualLock) {
        const msg = 'مالک این سرنخ به‌صورت دستی قفل شده است و قاعده تخصیص خودکار آن را بازنویسی نمی‌کند.';
        pushToast({ tone: 'warning', title: 'محافظت از قفل مالک دستی', description: msg });
        return { ok: false, message: msg };
      }
      if (!res.selectedUserId) {
        return { ok: false, message: 'هیچ قاعده تخصیص فعال و متناسبی یافت نشد.' };
      }

      const owner = crm.eligibleUsers.find((u) => u.userId === res.selectedUserId);
      if (!owner) return { ok: false, message: 'کاربر منتخب عضو مجاز فضای کاری نیست.' };

      updateRepo((prev) => ({
        ...prev,
        crmLeads: prev.crmLeads.map((l) =>
          l.id === lead.id
            ? { ...l, assignedUserId: owner.userId, assignedUserName: owner.fullName, updatedAt: today }
            : l
        ),
        crmAssignmentRules:
          res.matchedRuleId && res.nextCursor !== null
            ? (prev.crmAssignmentRules ?? []).map((r) =>
                r.id === res.matchedRuleId ? { ...r, roundRobinCursor: res.nextCursor!, updatedAt: today } : r
              )
            : prev.crmAssignmentRules,
        crmAuditEvents: [
          makeAudit('lead', lead.id, 'lead_auto_assigned', `سرنخ «${lead.title}» بر اساس قاعده تخصیص به ${owner.fullName} واگذار شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'تخصیص سرنخ انجام شد', description: `مسئول: ${owner.fullName}` });
      return { ok: true, message: `سرنخ به ${owner.fullName} واگذار شد.` };
    },
    [hasPermission, crm.wsLeads, crm.eligibleUsers, leadExtensions, assignmentRules, activeWorkspaceId, pushToast, updateRepo, today, makeAudit]
  );

  const createLeadSource = useCallback(
    (params: { code: string; name: string; channelType: CRMLeadSourceType; description: string }): MutationOutcome => {
      if (!hasPermission('manage_crm_settings')) return { ok: false, message: 'مجوز تعریف منبع سرنخ را ندارید.' };
      if (!params.name.trim()) return { ok: false, message: 'نام منبع سرنخ الزامی است.' };
      const id = makeId('crm-ls');
      updateRepo((prev) => ({
        ...prev,
        crmLeadSources: [
          {
            id,
            workspaceId: activeWorkspaceId,
            code: params.code.trim().toUpperCase() || `SRC-${Date.now().toString().slice(-3)}`,
            name: params.name.trim(),
            channelType: params.channelType,
            active: true,
            description: params.description.trim(),
            createdAt: today,
          },
          ...(prev.crmLeadSources ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'منبع سرنخ جدید ثبت شد' });
      return { ok: true, message: 'منبع سرنخ ایجاد شد.', id };
    },
    [hasPermission, activeWorkspaceId, today, updateRepo, pushToast]
  );

  /* ==================== Group D Mutations: Pipeline Stages, Stakeholders, Reopen & Proposals ==================== */

  const reorderPipelineStage = useCallback(
    (pipelineId: string, stageId: string, direction: 'up' | 'down'): MutationOutcome => {
      if (!hasPermission('manage_pipelines')) return { ok: false, message: 'مجوز ویرایش مراحل پایپ‌لاین را ندارید.' };
      const pipeStages = crm.wsStages
        .filter((s) => s.pipelineId === pipelineId && !s.isTerminal)
        .sort((a, b) => a.position - b.position);
      const idx = pipeStages.findIndex((s) => s.id === stageId);
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || targetIdx < 0 || targetIdx >= pipeStages.length) {
        return { ok: false, message: 'امکان جابه‌جایی بیشتر این مرحله وجود ندارد.' };
      }
      const swapped = [...pipeStages];
      [swapped[idx], swapped[targetIdx]] = [swapped[targetIdx], swapped[idx]];
      const posMap = new Map(swapped.map((s, i) => [s.id, i + 1]));

      updateRepo((prev) => ({
        ...prev,
        crmPipelineStages: prev.crmPipelineStages.map((s) =>
          posMap.has(s.id) ? { ...s, position: posMap.get(s.id)! } : s
        ),
        crmAuditEvents: [
          makeAudit('pipeline', pipelineId, 'stage_reordered', 'ترتیب مراحل پایپ‌لاین بدون تغییر تاریخچه فرصت‌ها بازچینی شد.'),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'ترتیب مراحل پایپ‌لاین ذخیره شد' });
      return { ok: true, message: 'ترتیب مراحل تغییر یافت.' };
    },
    [hasPermission, crm.wsStages, updateRepo, makeAudit, pushToast]
  );

  const removePipelineStageWithMigration = useCallback(
    (stageIdToRemove: string, targetMigrationStageId: string | null): MutationOutcome => {
      if (!hasPermission('manage_pipelines')) return { ok: false, message: 'مجوز حذف مرحله پایپ‌لاین را ندارید.' };
      const res = migrateAndRemovePipelineStage({
        stageIdToRemove,
        targetMigrationStageId,
        stages: repo.crmPipelineStages,
        opportunities: repo.crmOpportunities,
        nowIso: today,
      });
      if (!res.ok) {
        pushToast({ tone: 'warning', title: 'حذف مرحله مسدود شد', description: res.message });
        return { ok: false, message: res.message };
      }
      updateRepo((prev) => ({
        ...prev,
        crmPipelineStages: res.nextStages,
        crmOpportunities: res.nextOpportunities,
        crmAuditEvents: [
          makeAudit(
            'pipeline',
            stageIdToRemove,
            'stage_removed_with_migration',
            `مرحله حذف شد و ${res.migratedCount} فرصت به مرحله مقصد منتقل گردید (تاریخچه مراحل حفظ شد).`
          ),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'مرحله حذف و فرصت‌ها منتقل شدند' });
      return { ok: true, message: 'حذف و انتقال انجام شد.' };
    },
    [hasPermission, repo.crmPipelineStages, repo.crmOpportunities, today, updateRepo, makeAudit, pushToast]
  );

  const addOpportunityStakeholder = useCallback(
    (params: {
      opportunityId: string;
      contactId: string;
      role: string;
      influenceType: CRMStakeholderInfluence;
      isDecisionMaker: boolean;
      notes: string;
    }): MutationOutcome => {
      if (!hasPermission('manage_opportunities')) return { ok: false, message: 'مجوز مدیریت ذی‌نفعان فرصت را ندارید.' };
      const opp = crm.wsOpportunities.find((o) => o.id === params.opportunityId);
      const ct = crm.wsContacts.find((c) => c.id === params.contactId);
      if (!opp || !ct) {
        return { ok: false, message: 'فرصت و مخاطب ذی‌نفع باید متعلق به همین فضای کاری باشند.' };
      }
      if (stakeholders.some((s) => s.opportunityId === opp.id && s.contactId === ct.id)) {
        return { ok: false, message: 'این مخاطب قبلاً به‌عنوان ذی‌نفع فرصت ثبت شده است.' };
      }
      const id = makeId('crm-stk');
      updateRepo((prev) => ({
        ...prev,
        crmOpportunityStakeholders: [
          {
            id,
            workspaceId: activeWorkspaceId,
            opportunityId: opp.id,
            contactId: ct.id,
            role: params.role.trim() || ct.jobTitle || 'ذی‌نفع',
            influenceType: params.influenceType,
            isDecisionMaker: params.isDecisionMaker,
            notes: params.notes.trim(),
            createdAt: today,
          },
          ...(prev.crmOpportunityStakeholders ?? []),
        ],
        crmAuditEvents: [
          makeAudit('opportunity', opp.id, 'stakeholder_added', `مخاطب «${ct.displayName}» به ذی‌نفعان فرصت اضافه شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'ذی‌نفع فرصت ثبت شد', description: ct.displayName });
      return { ok: true, message: 'ذی‌نفع اضافه شد.', id };
    },
    [hasPermission, crm.wsOpportunities, crm.wsContacts, stakeholders, activeWorkspaceId, today, updateRepo, makeAudit, pushToast]
  );

  const reopenClosedOpportunity = useCallback(
    (opportunityId: string, targetWorkingStageId: string, reason: string): MutationOutcome => {
      if (!hasPermission('manage_opportunities')) return { ok: false, message: 'مجوز بازگشایی فرصت را ندارید.' };
      if (!settings.allowReopenClosedOpportunity) {
        return { ok: false, message: 'بازگشایی فرصت‌های بسته‌شده در تنظیمات CRM غیرفعال است.' };
      }
      const opp = crm.wsOpportunities.find((o) => o.id === opportunityId);
      if (!opp || opp.status === 'open') return { ok: false, message: 'فرصت در وضعیت بسته قرار ندارد.' };
      const stage = crm.wsStages.find(
        (s) => s.id === targetWorkingStageId && s.pipelineId === opp.pipelineId && !s.isTerminal
      );
      if (!stage) return { ok: false, message: 'مرحله مقصد بازگشایی باید یک مرحله کاری فعال در همان پایپ‌لاین باشد.' };
      if (reason.trim().length < 3) return { ok: false, message: 'ثبت دلیل بازگشایی فرصت الزامی است.' };

      const res = crm.moveOpportunityStage({
        opportunityId: opp.id,
        toStageId: stage.id,
        note: `بازگشایی کنترل‌شده فرصت: ${reason.trim()}`,
      });
      if (!res.ok) return res;

      updateRepo((prev) => ({
        ...prev,
        crmOpportunityExtensions: (prev.crmOpportunityExtensions ?? []).map((e) =>
          e.opportunityId === opp.id
            ? {
                ...e,
                reopenCount: e.reopenCount + 1,
                lastReopenedAt: today,
                lastReopenReason: reason.trim(),
                updatedAt: today,
              }
            : e
        ),
      }));
      pushToast({ tone: 'info', title: 'فرصت فروش با ثبت سابقه بازگشایی شد' });
      return { ok: true, message: 'فرصت بازگشایی شد.' };
    },
    [hasPermission, settings.allowReopenClosedOpportunity, crm, updateRepo, today, pushToast]
  );

  const createSalesProposal = useCallback(
    (params: {
      opportunityId: string;
      validUntil: string;
      customerPartyReference: string;
      commercialTerms: string;
      items: Array<Omit<CRMProposalItem, 'id' | 'proposalId' | 'lineTotalToman'>>;
    }): MutationOutcome => {
      if (!hasPermission('manage_opportunities')) return { ok: false, message: 'مجوز ایجاد پیشنهاد فروش را ندارید.' };
      const opp = crm.wsOpportunities.find((o) => o.id === params.opportunityId);
      if (!opp) return { ok: false, message: 'فرصت فروش معتبر نیست.' };
      if (params.items.length === 0) return { ok: false, message: 'حداقل یک ردیف تجاری در پیشنهاد الزامی است.' };

      const id = makeId('crm-prop');
      const num = `PRP-${today.slice(0, 4)}-${String(proposals.length + 1).padStart(3, '0')}`;
      const builtItems: CRMProposalItem[] = params.items.map((it, idx) => ({
        id: `${id}-it-${idx + 1}`,
        proposalId: id,
        description: it.description.trim() || `ردیف ${idx + 1}`,
        quantity: Math.max(1, it.quantity),
        unit: it.unit.trim() || 'عدد',
        unitPriceToman: Math.max(0, Math.round(it.unitPriceToman)),
        discountToman: Math.max(0, Math.round(it.discountToman)),
        taxToman: Math.max(0, Math.round(it.taxToman)),
        lineTotalToman: computeProposalItemTotalToman(it),
      }));
      const totals = computeProposalTotalsToman(builtItems);

      const newProp: CRMSalesProposal = {
        id,
        workspaceId: activeWorkspaceId,
        opportunityId: opp.id,
        proposalNumber: num,
        revisionNumber: 1,
        parentProposalId: null,
        status: 'draft',
        issueDate: today,
        validUntil: params.validUntil || today,
        customerPartyReference: params.customerPartyReference.trim() || opp.title,
        ...totals,
        commercialTerms: params.commercialTerms.trim(),
        items: builtItems,
        lockedSnapshot: null,
        internalApprovedByName: null,
        internalApprovedAt: null,
        customerDecisionMode: null,
        customerDecisionAt: null,
        customerDecisionNote: null,
        financeInvoiceRequestId: null,
        createdByUserId: user.id,
        createdByName: actorName,
        createdAt: today,
        updatedAt: today,
      };

      updateRepo((prev) => ({
        ...prev,
        crmSalesProposals: [newProp, ...(prev.crmSalesProposals ?? [])],
        crmAuditEvents: [
          makeAudit('opportunity', opp.id, 'proposal_created', `پیشنهاد فروش ${num} (نسخه ۱) به مبلغ ${totals.totalToman.toLocaleString('fa-IR')} تومان ایجاد شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: `پیشنهاد فروش ${num} ایجاد شد` });
      return { ok: true, message: 'پیشنهاد فروش ثبت شد.', id };
    },
    [hasPermission, crm.wsOpportunities, today, proposals.length, activeWorkspaceId, user.id, actorName, updateRepo, makeAudit, pushToast]
  );

  const transitionProposalStatus = useCallback(
    (proposalId: string, nextStatus: CRMProposalStatus, note?: string): MutationOutcome => {
      const prop = proposals.find((p) => p.id === proposalId);
      if (!prop) return { ok: false, message: 'پیشنهاد فروش یافت نشد.' };
      if (nextStatus === 'approved' && !hasPermission('approve_proposals')) {
        return { ok: false, message: 'نقش فعلی مجوز تأیید داخلی پیشنهاد فروش را ندارد.' };
      }
      const guard = canTransitionProposalStatus(prop.status, nextStatus);
      if (!guard.ok) {
        pushToast({ tone: 'warning', title: 'تغییر وضعیت پیشنهاد مجاز نیست', description: guard.message });
        return { ok: false, message: guard.message };
      }

      const shouldLock =
        !prop.lockedSnapshot &&
        (nextStatus === 'approved' || nextStatus === 'presented' || nextStatus === 'accepted');

      updateRepo((prev) => ({
        ...prev,
        crmSalesProposals: (prev.crmSalesProposals ?? []).map((p) =>
          p.id === prop.id
            ? {
                ...p,
                status: nextStatus,
                lockedSnapshot: shouldLock
                  ? {
                      lockedAt: today,
                      lockedByName: actorName,
                      subtotalToman: p.subtotalToman,
                      discountToman: p.discountToman,
                      taxToman: p.taxToman,
                      totalToman: p.totalToman,
                      itemCount: p.items.length,
                    }
                  : p.lockedSnapshot,
                internalApprovedByName: nextStatus === 'approved' ? actorName : p.internalApprovedByName,
                internalApprovedAt: nextStatus === 'approved' ? today : p.internalApprovedAt,
                customerDecisionMode:
                  nextStatus === 'accepted' || nextStatus === 'rejected'
                    ? 'manual_fictional'
                    : p.customerDecisionMode,
                customerDecisionAt:
                  nextStatus === 'accepted' || nextStatus === 'rejected' ? today : p.customerDecisionAt,
                customerDecisionNote:
                  nextStatus === 'accepted' || nextStatus === 'rejected'
                    ? note?.trim() || 'ثبت دستی/نمایشی تصمیم مشتری'
                    : p.customerDecisionNote,
                updatedAt: today,
              }
            : p
        ),
        crmOpportunityExtensions:
          nextStatus === 'accepted'
            ? (prev.crmOpportunityExtensions ?? []).map((e) =>
                e.opportunityId === prop.opportunityId
                  ? { ...e, acceptedProposalId: prop.id, updatedAt: today }
                  : e
              )
            : prev.crmOpportunityExtensions,
        crmAuditEvents: [
          makeAudit(
            'opportunity',
            prop.opportunityId,
            `proposal_${nextStatus}`,
            `پیشنهاد ${prop.proposalNumber} (نسخه ${prop.revisionNumber}) به وضعیت ${nextStatus} تغییر یافت.`
          ),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: `وضعیت پیشنهاد ${prop.proposalNumber} به‌روزرسانی شد` });
      if (nextStatus === 'accepted') {
        ext.triggerAutomationEvent({
          triggerEvent: 'proposal_accepted',
          entityRef: `proposal:${prop.id}`,
          entityLabel: `${prop.proposalNumber} (${prop.customerPartyReference})`,
          context: { expectedValueToman: prop.totalToman },
        });
      }
      return { ok: true, message: 'وضعیت پیشنهاد تغییر یافت.' };
    },
    [proposals, hasPermission, pushToast, updateRepo, today, actorName, makeAudit]
  );

  const reviseSalesProposal = useCallback(
    (sourceProposalId: string): MutationOutcome => {
      if (!hasPermission('manage_opportunities')) return { ok: false, message: 'مجوز ایجاد بازنگری پیشنهاد را ندارید.' };
      const src = proposals.find((p) => p.id === sourceProposalId);
      if (!src) return { ok: false, message: 'پیشنهاد مبدأ یافت نشد.' };
      const newId = makeId('crm-prop');
      const rev = buildProposalRevisionClone({
        sourceProposal: src,
        newProposalId: newId,
        actorUserId: user.id,
        actorName,
        nowIso: today,
      });
      updateRepo((prev) => ({
        ...prev,
        crmSalesProposals: [rev, ...(prev.crmSalesProposals ?? [])],
        crmAuditEvents: [
          makeAudit(
            'opportunity',
            src.opportunityId,
            'proposal_revised',
            `نسخه بازنگری ${rev.revisionNumber} از پیشنهاد ${src.proposalNumber} بدون تغییر نسخه قبلی ایجاد شد.`
          ),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: `نسخه ${rev.revisionNumber} پیشنهاد ایجاد شد` });
      return { ok: true, message: 'بازنگری پیشنهاد ساخته شد.', id: newId };
    },
    [hasPermission, proposals, user.id, actorName, today, updateRepo, makeAudit, pushToast]
  );

  const createExplicitFinanceInvoiceRequest = useCallback(
    (proposalId: string): MutationOutcome => {
      if (!hasPermission('manage_opportunities')) return { ok: false, message: 'مجوز ثبت درخواست فاکتور مالی را ندارید.' };
      const prop = proposals.find((p) => p.id === proposalId);
      if (!prop || prop.status !== 'accepted') {
        return { ok: false, message: 'تنها برای پیشنهادهای فروش پذیرفته‌شده می‌توان درخواست صریح صدور فاکتور مالی ثبت کرد.' };
      }
      if (prop.financeInvoiceRequestId) {
        return { ok: false, message: 'برای این پیشنهاد قبلاً درخواست صدور فاکتور ثبت شده است.' };
      }
      const reqRef = `FIN-REQ-${Date.now().toString().slice(-5)}`;
      updateRepo((prev) => ({
        ...prev,
        crmSalesProposals: (prev.crmSalesProposals ?? []).map((p) =>
          p.id === prop.id ? { ...p, financeInvoiceRequestId: reqRef, updatedAt: today } : p
        ),
        crmOpportunityExtensions: (prev.crmOpportunityExtensions ?? []).map((e) =>
          e.opportunityId === prop.opportunityId ? { ...e, financeInvoiceRequestRef: reqRef, updatedAt: today } : e
        ),
        crmSourceLinks: [
          {
            id: makeId('crm-sl'),
            workspaceId: activeWorkspaceId,
            crmEntityType: 'proposal',
            crmEntityId: prop.id,
            sourceModule: 'finance',
            sourceRecordId: reqRef,
            relationshipLabel: `درخواست صریح صدور فاکتور مالی برای ${prop.proposalNumber} (بدون شناسایی خودکار درآمد یا پرداخت)`,
            createdAt: today,
          },
          ...(prev.crmSourceLinks ?? []),
        ],
        crmAuditEvents: [
          makeAudit(
            'opportunity',
            prop.opportunityId,
            'finance_invoice_requested',
            `درخواست صریح فاکتور مالی (${reqRef}) برای پیشنهاد ${prop.proposalNumber} ثبت شد؛ ماژول مالی مرجع نهایی صدور و وصول است.`
          ),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({
        tone: 'info',
        title: `درخواست فاکتور ${reqRef} ثبت شد`,
        description: 'این درخواست هیچ فاکتور یا دریافت نقدی خودکاری در مالی ایجاد نمی‌کند.',
      });
      return { ok: true, message: 'درخواست صریح فاکتور ثبت شد.', id: reqRef };
    },
    [hasPermission, proposals, updateRepo, today, activeWorkspaceId, makeAudit, pushToast]
  );

  /* ==================== Group E Mutations: Activities Reschedule, Cancel, Blocked & Follow-Up ==================== */

  const rescheduleActivity = useCallback(
    (activityId: string, newScheduledAt: string, nextAction?: string): MutationOutcome => {
      if (!hasPermission('manage_activities')) return { ok: false, message: 'مجوز زمان‌بندی مجدد فعالیت را ندارید.' };
      if (!newScheduledAt) return { ok: false, message: 'تاریخ جدید الزامی است.' };
      updateRepo((prev) => ({
        ...prev,
        crmActivities: prev.crmActivities.map((a) =>
          a.id === activityId ? { ...a, scheduledAt: newScheduledAt, status: 'planned', updatedAt: today } : a
        ),
        crmActivityExtensions: [
          ...(prev.crmActivityExtensions ?? []).filter((e) => e.activityId !== activityId),
          {
            ...(prev.crmActivityExtensions ?? []).find((e) => e.activityId === activityId),
            activityId,
            workspaceId: activeWorkspaceId,
            isBlocked: false,
            blockedReason: null,
            startedAt: null,
            dueTime: null,
            nextAction: nextAction?.trim() || null,
            parentActivityId: null,
            serviceCaseId: null,
            proposalId: null,
            updatedAt: today,
          },
        ],
        crmAuditEvents: [
          makeAudit('activity', activityId, 'activity_rescheduled', `تاریخ فعالیت به ${newScheduledAt} تغییر یافت.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'فعالیت زمان‌بندی مجدد شد' });
      return { ok: true, message: 'زمان‌بندی به‌روزرسانی شد.' };
    },
    [hasPermission, updateRepo, today, activeWorkspaceId, makeAudit, pushToast]
  );

  const cancelActivity = useCallback(
    (activityId: string, reason: string): MutationOutcome => {
      if (!hasPermission('manage_activities')) return { ok: false, message: 'مجوز لغو فعالیت را ندارید.' };
      updateRepo((prev) => ({
        ...prev,
        crmActivities: prev.crmActivities.map((a) =>
          a.id === activityId
            ? { ...a, status: 'cancelled', outcome: reason.trim() || 'لغوشده', updatedAt: today }
            : a
        ),
        crmAuditEvents: [
          makeAudit('activity', activityId, 'activity_cancelled', `فعالیت لغو شد: ${reason.trim() || 'بدون توضیح'}`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'info', title: 'فعالیت لغو شد' });
      return { ok: true, message: 'فعالیت لغو شد.' };
    },
    [hasPermission, updateRepo, today, makeAudit, pushToast]
  );

  const toggleActivityBlocked = useCallback(
    (activityId: string, blocked: boolean, reason?: string): MutationOutcome => {
      if (!hasPermission('manage_activities')) return { ok: false, message: 'مجوز تغییر وضعیت مسدودی فعالیت را ندارید.' };
      updateRepo((prev) => {
        const existing = (prev.crmActivityExtensions ?? []).find((e) => e.activityId === activityId);
        const updatedExt = {
          activityId,
          workspaceId: activeWorkspaceId,
          isBlocked: blocked,
          blockedReason: blocked ? reason?.trim() || 'در انتظار پاسخ طرف مقابل' : null,
          startedAt: existing?.startedAt ?? null,
          dueTime: existing?.dueTime ?? null,
          nextAction: existing?.nextAction ?? null,
          parentActivityId: existing?.parentActivityId ?? null,
          serviceCaseId: existing?.serviceCaseId ?? null,
          proposalId: existing?.proposalId ?? null,
          updatedAt: today,
        };
        return {
          ...prev,
          crmActivityExtensions: [
            ...(prev.crmActivityExtensions ?? []).filter((e) => e.activityId !== activityId),
            updatedExt,
          ],
        };
      });
      pushToast({ tone: 'info', title: blocked ? 'فعالیت مسدود (Blocked) علامت‌گذاری شد' : 'رفع مسدودی فعالیت ثبت شد' });
      return { ok: true, message: 'وضعیت مسدودی به‌روزرسانی شد.' };
    },
    [hasPermission, updateRepo, activeWorkspaceId, today, pushToast]
  );

  const generateFollowUpActivity = useCallback(
    (sourceActivity: CRMActivity, followUpTitle: string, followUpDate: string): MutationOutcome => {
      if (!hasPermission('manage_activities')) return { ok: false, message: 'مجوز ایجاد پیگیری بعدی را ندارید.' };
      const res = crm.createActivity({
        activityType: 'follow_up',
        title: followUpTitle.trim() || `پیگیری: ${sourceActivity.title}`,
        description: `پیگیری ایجادشده از فعالیت قبلی (${sourceActivity.title})`,
        contactId: sourceActivity.contactId,
        companyId: sourceActivity.companyId,
        leadId: sourceActivity.leadId,
        opportunityId: sourceActivity.opportunityId,
        scheduledAt: followUpDate || today,
      });
      if (!res.ok || !res.id) return res;

      updateRepo((prev) => ({
        ...prev,
        crmActivityExtensions: [
          {
            activityId: res.id!,
            workspaceId: activeWorkspaceId,
            isBlocked: false,
            blockedReason: null,
            startedAt: null,
            dueTime: null,
            nextAction: null,
            parentActivityId: sourceActivity.id,
            serviceCaseId: null,
            proposalId: null,
            updatedAt: today,
          },
          ...(prev.crmActivityExtensions ?? []),
        ],
      }));
      return res;
    },
    [hasPermission, crm, today, updateRepo, activeWorkspaceId]
  );

  /* ==================== Group G Mutations: CRM Customer Service Cases (Section 15) ==================== */

  const createServiceCase = useCallback(
    (params: {
      subject: string;
      description: string;
      caseType: CRMServiceCaseType;
      priority: CRMServiceCasePriority;
      contactId?: string | null;
      companyId?: string | null;
      opportunityId?: string | null;
      assignedUserId?: string | null;
    }): MutationOutcome => {
      if (!hasPermission('manage_service_cases')) return { ok: false, message: 'مجوز ثبت پرونده خدمات مشتری را ندارید.' };
      if (params.subject.trim().length < 3) return { ok: false, message: 'عنوان پرونده خدمات باید حداقل ۳ کاراکتر باشد.' };

      const assignee =
        crm.eligibleUsers.find((u) => u.userId === params.assignedUserId) ??
        { userId: user.id, fullName: actorName };
      const id = makeId('crm-case');
      const num = `CS-${today.slice(0, 4)}-${String(serviceCases.length + 1).padStart(3, '0')}`;

      const newCase: CRMServiceCase = {
        id,
        workspaceId: activeWorkspaceId,
        caseNumber: num,
        contactId: params.contactId || null,
        companyId: params.companyId || null,
        opportunityId: params.opportunityId || null,
        subject: params.subject.trim(),
        description: params.description.trim(),
        caseType: params.caseType,
        priority: params.priority,
        status: 'new',
        assignedUserId: assignee.userId,
        assignedUserName: assignee.fullName,
        openedAt: today,
        firstResponseAt: null,
        resolvedAt: null,
        closedAt: null,
        reopenCount: 0,
        escalationReason: null,
        resolutionSummary: null,
        updatedAt: today,
      };
      const ev: CRMServiceCaseEvent = {
        id: makeId('crm-ce'),
        workspaceId: activeWorkspaceId,
        caseId: id,
        eventType: 'created',
        actorUserId: user.id,
        actorName,
        summary: `پرونده خدمات ${num} ثبت و به ${assignee.fullName} تخصیص داده شد.`,
        isInternal: false,
        createdAt: today,
      };

      updateRepo((prev) => ({
        ...prev,
        crmServiceCases: [newCase, ...(prev.crmServiceCases ?? [])],
        crmServiceCaseEvents: [ev, ...(prev.crmServiceCaseEvents ?? [])],
        crmAuditEvents: [
          makeAudit('contact', params.contactId || id, 'service_case_created', `پرونده خدمات ${num}: ${newCase.subject}`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: `پرونده خدمات ${num} ثبت شد` });
      ext.triggerAutomationEvent({
        triggerEvent: 'service_case_created',
        entityRef: `case:${id}`,
        entityLabel: `${num}: ${newCase.subject}`,
        context: { priority: params.priority },
      });
      return { ok: true, message: 'پرونده خدمات ایجاد شد.', id };
    },
    [hasPermission, crm.eligibleUsers, user.id, actorName, today, serviceCases.length, activeWorkspaceId, updateRepo, makeAudit, pushToast, ext]
  );

  const transitionServiceCaseStatus = useCallback(
    (caseId: string, nextStatus: CRMServiceCaseStatus, note?: string): MutationOutcome => {
      if (!hasPermission('manage_service_cases')) return { ok: false, message: 'مجوز تغییر وضعیت پرونده خدمات را ندارید.' };
      const target = serviceCases.find((c) => c.id === caseId);
      if (!target) return { ok: false, message: 'پرونده خدمات یافت نشد.' };

      const guard = canTransitionServiceCaseStatus(target.status, nextStatus);
      if (!guard.ok) {
        pushToast({ tone: 'warning', title: 'تغییر وضعیت پرونده مجاز نیست', description: guard.message });
        return { ok: false, message: guard.message };
      }

      const isReopen = (target.status === 'resolved' || target.status === 'closed') && nextStatus === 'open';
      const evType: CRMServiceCaseEvent['eventType'] =
        nextStatus === 'escalated'
          ? 'escalated'
          : nextStatus === 'resolved'
            ? 'resolved'
            : nextStatus === 'closed'
              ? 'closed'
              : isReopen
                ? 'reopened'
                : 'status_change';

      updateRepo((prev) => ({
        ...prev,
        crmServiceCases: (prev.crmServiceCases ?? []).map((c) =>
          c.id === target.id
            ? {
                ...c,
                status: nextStatus,
                firstResponseAt: c.firstResponseAt ?? today,
                resolvedAt: nextStatus === 'resolved' ? today : isReopen ? null : c.resolvedAt,
                closedAt: nextStatus === 'closed' ? today : isReopen ? null : c.closedAt,
                reopenCount: isReopen ? c.reopenCount + 1 : c.reopenCount,
                escalationReason:
                  nextStatus === 'escalated' ? note?.trim() || 'ارجاع جهت بررسی تخصصی' : c.escalationReason,
                resolutionSummary:
                  nextStatus === 'resolved' ? note?.trim() || 'پرونده با موفقیت حل شد.' : c.resolutionSummary,
                updatedAt: today,
              }
            : c
        ),
        crmServiceCaseEvents: [
          {
            id: makeId('crm-ce'),
            workspaceId: activeWorkspaceId,
            caseId: target.id,
            eventType: evType,
            actorUserId: user.id,
            actorName,
            summary: note?.trim() || `تغییر وضعیت پرونده از ${target.status} به ${nextStatus}`,
            isInternal: nextStatus === 'escalated',
            createdAt: today,
          },
          ...(prev.crmServiceCaseEvents ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: `وضعیت پرونده ${target.caseNumber} به‌روزرسانی شد` });
      return { ok: true, message: 'وضعیت پرونده تغییر یافت.' };
    },
    [hasPermission, serviceCases, pushToast, updateRepo, today, activeWorkspaceId, user.id, actorName]
  );

  const addServiceCaseNote = useCallback(
    (caseId: string, summary: string, isInternal: boolean): MutationOutcome => {
      if (!hasPermission('manage_service_cases')) return { ok: false, message: 'مجوز ثبت یادداشت پرونده را ندارید.' };
      if (!summary.trim()) return { ok: false, message: 'متن به‌روزرسانی الزامی است.' };
      updateRepo((prev) => ({
        ...prev,
        crmServiceCaseEvents: [
          {
            id: makeId('crm-ce'),
            workspaceId: activeWorkspaceId,
            caseId,
            eventType: isInternal ? 'internal_note' : 'customer_update',
            actorUserId: user.id,
            actorName,
            summary: summary.trim(),
            isInternal,
            createdAt: today,
          },
          ...(prev.crmServiceCaseEvents ?? []),
        ],
        crmServiceCases: (prev.crmServiceCases ?? []).map((c) =>
          c.id === caseId ? { ...c, firstResponseAt: c.firstResponseAt ?? today, updatedAt: today } : c
        ),
      }));
      pushToast({ tone: 'success', title: isInternal ? 'یادداشت داخلی پرونده ثبت شد' : 'گزارش پیگیری مشتری ثبت شد' });
      return { ok: true, message: 'ثبت شد.' };
    },
    [hasPermission, updateRepo, activeWorkspaceId, user.id, actorName, today, pushToast]
  );

  /* ==================== Group H & I Mutations: Targets, Assignment Rules, Settings, Permissions ==================== */

  const createSalesTarget = useCallback(
    (params: {
      name: string;
      scope: CRMSalesTargetScope;
      ownerUserId?: string | null;
      teamLabel?: string | null;
      metric: CRMSalesTargetMetric;
      periodLabel: string;
      periodStart: string;
      periodEnd: string;
      targetValue: number;
    }): MutationOutcome => {
      if (!hasPermission('manage_crm_settings')) return { ok: false, message: 'مجوز تعریف هدف فروش را ندارید.' };
      if (!params.name.trim() || params.targetValue <= 0) {
        return { ok: false, message: 'عنوان و مقدار هدف مثبت الزامی است.' };
      }
      const owner = params.ownerUserId
        ? crm.eligibleUsers.find((u) => u.userId === params.ownerUserId)
        : null;
      const id = makeId('crm-tgt');
      updateRepo((prev) => ({
        ...prev,
        crmSalesTargets: [
          {
            id,
            workspaceId: activeWorkspaceId,
            name: params.name.trim(),
            scope: params.scope,
            ownerUserId: owner?.userId ?? null,
            ownerName: owner?.fullName ?? null,
            teamLabel: params.teamLabel?.trim() || null,
            metric: params.metric,
            periodLabel: params.periodLabel.trim() || today.slice(0, 7),
            periodStart: params.periodStart || `${today.slice(0, 4)}-01-01`,
            periodEnd: params.periodEnd || `${today.slice(0, 4)}-12-31`,
            targetValue: Math.round(params.targetValue),
            active: true,
            createdAt: today,
          },
          ...(prev.crmSalesTargets ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'هدف فروش جدید ثبت شد' });
      return { ok: true, message: 'هدف فروش ایجاد شد.', id };
    },
    [hasPermission, crm.eligibleUsers, activeWorkspaceId, today, updateRepo, pushToast]
  );

  const createAssignmentRule = useCallback(
    (params: {
      name: string;
      entityType: 'lead' | 'opportunity' | 'service_case';
      strategy: CRMAssignmentStrategy;
      matchSourceTypes: string[];
      eligibleUserIds: string[];
      respectManualOwnerLock: boolean;
    }): MutationOutcome => {
      if (!hasPermission('manage_crm_settings')) return { ok: false, message: 'مجوز مدیریت قواعد تخصیص را ندارید.' };
      if (!params.name.trim() || params.eligibleUserIds.length === 0) {
        return { ok: false, message: 'عنوان قاعده و حداقل یک کاربر مجاز فضای کاری الزامی است.' };
      }
      const id = makeId('crm-ar');
      updateRepo((prev) => ({
        ...prev,
        crmAssignmentRules: [
          {
            id,
            workspaceId: activeWorkspaceId,
            name: params.name.trim(),
            entityType: params.entityType,
            strategy: params.strategy,
            active: true,
            priorityOrder: assignmentRules.length + 1,
            matchSourceTypes: params.matchSourceTypes,
            matchPriorities: [],
            eligibleUserIds: params.eligibleUserIds,
            roundRobinCursor: 0,
            respectManualOwnerLock: params.respectManualOwnerLock,
            createdAt: today,
            updatedAt: today,
          },
          ...(prev.crmAssignmentRules ?? []),
        ],
      }));
      pushToast({ tone: 'success', title: 'قاعده تخصیص خودکار ذخیره شد' });
      return { ok: true, message: 'قاعده تخصیص ثبت شد.', id };
    },
    [hasPermission, activeWorkspaceId, assignmentRules.length, today, updateRepo, pushToast]
  );

  const updateCrmSettings = useCallback(
    (patch: Partial<CRMSettingsConfig>): MutationOutcome => {
      if (!hasPermission('manage_crm_settings')) return { ok: false, message: 'مجوز تغییر تنظیمات CRM را ندارید.' };
      updateRepo((prev) => {
        const exists = (prev.crmSettingsConfigs ?? []).some((s) => s.workspaceId === activeWorkspaceId);
        const nextCfg: CRMSettingsConfig = { ...settings, ...patch, workspaceId: activeWorkspaceId, updatedAt: today };
        return {
          ...prev,
          crmSettingsConfigs: exists
            ? (prev.crmSettingsConfigs ?? []).map((s) => (s.workspaceId === activeWorkspaceId ? nextCfg : s))
            : [nextCfg, ...(prev.crmSettingsConfigs ?? [])],
        };
      });
      pushToast({ tone: 'success', title: 'تنظیمات CRM ذخیره شد' });
      return { ok: true, message: 'تنظیمات ذخیره شد.' };
    },
    [hasPermission, updateRepo, activeWorkspaceId, settings, today, pushToast]
  );

  const togglePermissionFlag = useCallback(
    (roleConfigId: string, key: CRMPermissionKey): MutationOutcome => {
      if (!hasPermission('manage_crm_settings')) return { ok: false, message: 'مجوز ویرایش ماتریس دسترسی را ندارید.' };
      updateRepo((prev) => ({
        ...prev,
        crmPermissionRoles: (prev.crmPermissionRoles ?? []).map((r) =>
          r.id === roleConfigId
            ? { ...r, permissions: { ...r.permissions, [key]: !r.permissions[key] } }
            : r
        ),
      }));
      return { ok: true, message: 'مجوز به‌روزرسانی شد.' };
    },
    [hasPermission, updateRepo]
  );

  const createQualificationCriterion = useCallback(
    (params: { code: string; label: string; weightPercent: number; requiredForQualification: boolean }): MutationOutcome => {
      if (!hasPermission('manage_crm_settings')) return { ok: false, message: 'مجوز ویرایش معیارهای صلاحیت‌سنجی را ندارید.' };
      if (!params.label.trim()) return { ok: false, message: 'عنوان معیار الزامی است.' };
      const id = makeId('crm-qc');
      updateRepo((prev) => ({
        ...prev,
        crmQualificationCriteria: [
          ...(prev.crmQualificationCriteria ?? []),
          {
            id,
            workspaceId: activeWorkspaceId,
            code: params.code.trim().toUpperCase() || `CRIT-${Date.now().toString().slice(-3)}`,
            label: params.label.trim(),
            description: 'معیار سفارشی صلاحیت‌سنجی سرنخ',
            weightPercent: Math.max(5, Math.min(100, Math.round(params.weightPercent))),
            requiredForQualification: params.requiredForQualification,
            active: true,
            options: [
              { value: 'high', label: 'تطابق کامل (۱۰۰)', points: 100 },
              { value: 'medium', label: 'تطابق متوسط (۶۵)', points: 65 },
              { value: 'low', label: 'تطابق ضعیف (۲۵)', points: 25 },
            ],
            createdAt: today,
          },
        ],
      }));
      pushToast({ tone: 'success', title: 'معیار صلاحیت‌سنجی جدید افزوده شد' });
      return { ok: true, message: 'معیار ایجاد شد.', id };
    },
    [hasPermission, activeWorkspaceId, today, updateRepo, pushToast]
  );

  const exportFullRecoveryJson = useCallback(
    () => createCrmRecoveryExportJson(repo, activeWorkspaceId),
    [repo, activeWorkspaceId]
  );

  // Quick derived sets for Overview / My Work / Today's Follow-Ups / Overdue
  const myWorkSummary = useMemo(() => {
    const myActivities = crm.wsCrmActivities.filter((a) => a.assignedUserId === user.id);
    const todayFollowUps = crm.wsCrmActivities.filter(
      (a) => a.status !== 'completed' && a.status !== 'cancelled' && a.scheduledAt?.slice(0, 10) === today
    );
    const overdueActivities = crm.wsCrmActivities.filter((a) => isActivityOverdue(a, today));
    const myOpenLeads = crm.wsLeads.filter(
      (l) => l.assignedUserId === user.id && l.status !== 'converted' && l.status !== 'closed'
    );
    const myOpenOpps = crm.wsOpportunities.filter((o) => o.ownerUserId === user.id && o.status === 'open');
    const myOpenCases = serviceCases.filter(
      (c) => c.assignedUserId === user.id && c.status !== 'resolved' && c.status !== 'closed' && c.status !== 'cancelled'
    );
    return { myActivities, todayFollowUps, overdueActivities, myOpenLeads, myOpenOpps, myOpenCases };
  }, [crm.wsCrmActivities, crm.wsLeads, crm.wsOpportunities, serviceCases, user.id, today]);

  return {
    crm,
    today,
    user,
    demoRole,
    schemaVersion: repo.schemaVersion,
    migrationReport: repo.crmMigrationReport ?? null,
    // Collections
    contactMethodsV2,
    contactProfiles,
    customerCategories,
    contactGroups,
    companyRelationships,
    companyProfiles,
    leadSources,
    qualificationCriteria,
    qualificationAssessments,
    leadExtensions,
    lossReasons,
    stakeholders,
    opportunityExtensions,
    proposals,
    activityTypeConfigs,
    activityExtensions,
    serviceCases,
    serviceCaseEvents,
    assignmentRules,
    salesTargets,
    sourceLinks,
    permissionRoles,
    duplicateRules,
    settings,
    financeParties,
    // Analytics & Helpers
    hasPermission,
    comprehensiveReport,
    computeFilteredReport,
    targetProgressList,
    myWorkSummary,
    buildUnifiedTimeline,
    // Mutations
    updateContactProfile,
    addContactMethodV2,
    createCustomerCategory,
    createContactGroup,
    updateCompanyProfile,
    addCompanyRelationship,
    mergeContactsV2,
    bulkReassignContacts,
    bulkTagContacts,
    createLeadV2,
    transitionLeadStageV2,
    runWeightedLeadQualification,
    assignLeadViaRules,
    createLeadSource,
    reorderPipelineStage,
    removePipelineStageWithMigration,
    addOpportunityStakeholder,
    reopenClosedOpportunity,
    createSalesProposal,
    transitionProposalStatus,
    reviseSalesProposal,
    createExplicitFinanceInvoiceRequest,
    rescheduleActivity,
    cancelActivity,
    toggleActivityBlocked,
    generateFollowUpActivity,
    createServiceCase,
    transitionServiceCaseStatus,
    addServiceCaseNote,
    createSalesTarget,
    createAssignmentRule,
    updateCrmSettings,
    togglePermissionFlag,
    createQualificationCriterion,
    exportFullRecoveryJson,
    ext,
  };
}

export type UseCrmV2Return = ReturnType<typeof useCrmV2>;
