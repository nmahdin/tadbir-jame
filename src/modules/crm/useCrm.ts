import { useCallback, useMemo } from 'react';
import { useTadbir } from '../../core/context/TadbirContext';
import { useEngagement, type MutationOutcome } from '../engagement/EngagementContext';
import type {
  CRMActivity,
  CRMActivityStatus,
  CRMActivityType,
  CRMAuditEvent,
  CRMCommunicationMode,
  CRMCompany,
  CRMCompanySizeCategory,
  CRMCompanyType,
  CRMContact,
  CRMContactType,
  CRMCustomFieldDefinition,
  CRMCustomFieldType,
  CRMDuplicateHandlingPolicy,
  CRMEntityType,
  CRMFieldConflictChoice,
  CRMFormMapping,
  CRMInteraction,
  CRMInteractionType,
  CRMLead,
  CRMLeadPriority,
  CRMLeadQualification,
  CRMLeadSourceType,
  CRMLeadStatus,
  CRMNote,
  CRMOpportunity,
  CRMOpportunityStatus,
  CRMPipeline,
  CRMPipelineStage,
  CRMRepositorySlice,
  CRMSegment,
  CRMSegmentRule,
  CRMStageCategory,
  CRMTag,
  ContactCompanyRelationship,
} from './types';
import {
  canArchivePipeline,
  canChangeCustomFieldType,
  computeCrmForecastAndReports,
  convertLeadToOpportunityPure,
  detectCompanyDuplicates,
  detectContactDuplicates,
  evaluateCrmSegmentContacts,
  mergeCompaniesPure,
  mergeContactsPure,
  normalizeTextKey,
  previewCrmContactsImport,
  processFormSubmissionToCrm,
} from './rules';

function nowIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useCrm() {
  const { user, activeWorkspace, workspaceMembers, pushToast } = useTadbir();
  const {
    repo,
    updateRepo,
    activeWorkspaceId,
    canManageRole,
    canReviewRole,
    wsForms,
    wsSubmissions,
    wsRegistrations,
    wsEvents,
    wsSurveys,
    wsSurveyResponses,
    wsCampaigns,
    wsCompetitions,
    wsChallenges,
  } = useEngagement();

  const eligibleUsers = useMemo(() => {
    const members = workspaceMembers.filter((m) => m.workspaceId === activeWorkspaceId);
    const list = members.map((m) => ({ userId: m.userId, fullName: m.fullName, roleTitle: m.workspaceRoleTitle }));
    if (!list.some((x) => x.userId === user.id)) {
      list.unshift({ userId: user.id, fullName: user.fullName, roleTitle: activeWorkspace.myWorkspaceRoleTitle });
    }
    return list;
  }, [workspaceMembers, activeWorkspaceId, user.id, user.fullName, activeWorkspace.myWorkspaceRoleTitle]);

  const resolveEligibleUser = useCallback(
    (userId: string | null | undefined): { userId: string; fullName: string } | null => {
      if (!userId) return null;
      const found = eligibleUsers.find((u) => u.userId === userId);
      return found ? { userId: found.userId, fullName: found.fullName } : null;
    },
    [eligibleUsers]
  );

  // Strictly Workspace-Scoped CRM Selectors (Section 2: Workspace Isolation)
  const wsContacts = useMemo(
    () => repo.crmContacts.filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.crmContacts, activeWorkspaceId]
  );
  const wsActiveContacts = useMemo(
    () => wsContacts.filter((c) => c.status === 'active'),
    [wsContacts]
  );
  const wsCompanies = useMemo(
    () => repo.crmCompanies.filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.crmCompanies, activeWorkspaceId]
  );
  const wsActiveCompanies = useMemo(
    () => wsCompanies.filter((c) => c.status === 'active'),
    [wsCompanies]
  );
  const wsContactCompanyRelations = useMemo(
    () => repo.crmContactCompanyRelations.filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.crmContactCompanyRelations, activeWorkspaceId]
  );
  const wsParticipantLinks = useMemo(
    () => repo.crmContactParticipantLinks.filter((l) => l.workspaceId === activeWorkspaceId),
    [repo.crmContactParticipantLinks, activeWorkspaceId]
  );
  const wsLeads = useMemo(
    () => repo.crmLeads.filter((l) => l.workspaceId === activeWorkspaceId),
    [repo.crmLeads, activeWorkspaceId]
  );
  const wsPipelines = useMemo(
    () => repo.crmPipelines.filter((p) => p.workspaceId === activeWorkspaceId),
    [repo.crmPipelines, activeWorkspaceId]
  );
  const wsPipelineIds = useMemo(() => new Set(wsPipelines.map((p) => p.id)), [wsPipelines]);
  const wsStages = useMemo(
    () =>
      repo.crmPipelineStages
        .filter((s) => wsPipelineIds.has(s.pipelineId))
        .sort((a, b) => a.position - b.position),
    [repo.crmPipelineStages, wsPipelineIds]
  );
  const wsOpportunities = useMemo(
    () => repo.crmOpportunities.filter((o) => o.workspaceId === activeWorkspaceId),
    [repo.crmOpportunities, activeWorkspaceId]
  );
  const wsStageHistories = useMemo(
    () => repo.crmStageHistories.filter((h) => h.workspaceId === activeWorkspaceId),
    [repo.crmStageHistories, activeWorkspaceId]
  );
  const wsCrmActivities = useMemo(
    () => repo.crmActivities.filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.crmActivities, activeWorkspaceId]
  );
  const wsInteractions = useMemo(
    () => repo.crmInteractions.filter((i) => i.workspaceId === activeWorkspaceId),
    [repo.crmInteractions, activeWorkspaceId]
  );
  const wsNotes = useMemo(
    () => repo.crmNotes.filter((n) => n.workspaceId === activeWorkspaceId && !n.archived),
    [repo.crmNotes, activeWorkspaceId]
  );
  const wsTags = useMemo(
    () => repo.crmTags.filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.crmTags, activeWorkspaceId]
  );
  const wsCustomFieldDefs = useMemo(
    () =>
      repo.crmCustomFieldDefinitions
        .filter((d) => d.workspaceId === activeWorkspaceId)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [repo.crmCustomFieldDefinitions, activeWorkspaceId]
  );
  const wsCustomFieldValues = useMemo(
    () => repo.crmCustomFieldValues.filter((v) => v.workspaceId === activeWorkspaceId),
    [repo.crmCustomFieldValues, activeWorkspaceId]
  );
  const wsSegments = useMemo(
    () => repo.crmSegments.filter((s) => s.workspaceId === activeWorkspaceId),
    [repo.crmSegments, activeWorkspaceId]
  );
  const wsFormMappings = useMemo(
    () => repo.crmFormMappings.filter((m) => m.workspaceId === activeWorkspaceId),
    [repo.crmFormMappings, activeWorkspaceId]
  );
  const wsAuditEvents = useMemo(
    () => repo.crmAuditEvents.filter((e) => e.workspaceId === activeWorkspaceId),
    [repo.crmAuditEvents, activeWorkspaceId]
  );

  const contactDuplicates = useMemo(() => detectContactDuplicates(wsContacts), [wsContacts]);
  const companyDuplicates = useMemo(() => detectCompanyDuplicates(wsCompanies), [wsCompanies]);

  const forecastReport = useMemo(
    () =>
      computeCrmForecastAndReports({
        workspaceId: activeWorkspaceId,
        contacts: repo.crmContacts,
        leads: repo.crmLeads,
        opportunities: repo.crmOpportunities,
        pipelines: repo.crmPipelines,
        stages: repo.crmPipelineStages,
        activities: repo.crmActivities,
        campaigns: repo.campaigns,
        participantLinks: repo.crmContactParticipantLinks,
        registrations: repo.registrations,
        events: repo.events,
        referenceDateIso: nowIsoDate(),
      }),
    [activeWorkspaceId, repo]
  );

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
      actorName: user.fullName,
      entityType,
      entityId,
      action,
      summary,
      timestamp: nowIsoDate(),
    }),
    [activeWorkspaceId, user.id, user.fullName]
  );

  /* ==================== Contacts & Companies CRUD ==================== */

  const createContact = useCallback(
    (params: {
      firstName: string;
      lastName: string;
      contactTypes: CRMContactType[];
      email?: string;
      phone?: string;
      companyId?: string | null;
      jobTitle?: string;
      ownerUserId?: string | null;
      source?: string;
      sourceCampaignId?: string | null;
      tags?: string[];
      description?: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد مخاطب در نقش فعلی ندارید.' };
      const first = params.firstName.trim();
      const last = params.lastName.trim();
      if (!first && !last) return { ok: false, message: 'وارد کردن نام یا نام خانوادگی الزامی است.' };

      const owner = params.ownerUserId
        ? resolveEligibleUser(params.ownerUserId)
        : { userId: user.id, fullName: user.fullName };
      if (params.ownerUserId && !owner) {
        return { ok: false, message: 'مالک انتخاب‌شده عضو مجاز این فضای کاری نیست.' };
      }

      if (params.companyId) {
        const company = wsCompanies.find((c) => c.id === params.companyId);
        if (!company) return { ok: false, message: 'شرکت انتخاب‌شده متعلق به این فضای کاری نیست.' };
      }

      const id = makeId('crm-ct');
      const now = nowIsoDate();
      const displayName = `${first} ${last}`.trim();
      const types: CRMContactType[] = params.contactTypes.length > 0 ? params.contactTypes : ['prospect'];
      const newContact: CRMContact = {
        id,
        workspaceId: activeWorkspaceId,
        firstName: first || displayName,
        lastName: last,
        displayName,
        contactType: types[0],
        contactTypes: types,
        emailAddresses: params.email?.trim()
          ? [{ id: makeId('em'), label: 'اصلی', value: params.email.trim(), isPrimary: true }]
          : [],
        phoneNumbers: params.phone?.trim()
          ? [{ id: makeId('ph'), label: 'موبایل', value: params.phone.trim(), isPrimary: true }]
          : [],
        companyId: params.companyId ?? null,
        jobTitle: params.jobTitle?.trim() || '',
        ownerUserId: owner?.userId ?? null,
        ownerName: owner?.fullName ?? null,
        status: 'active',
        source: params.source?.trim() || 'manual',
        sourceReferenceId: null,
        sourceCampaignId: params.sourceCampaignId ?? null,
        tags: params.tags ?? [],
        description: params.description?.trim() || '',
        createdByUserId: user.id,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      };

      const initialRel: ContactCompanyRelationship | null = params.companyId
        ? {
            id: makeId('crm-ccr'),
            workspaceId: activeWorkspaceId,
            contactId: id,
            companyId: params.companyId,
            roleTitle: params.jobTitle?.trim() || 'همکار',
            isPrimary: true,
            relationshipStatus: 'active',
            startedAt: now,
            endedAt: null,
          }
        : null;

      updateRepo((prev) => ({
        ...prev,
        crmContacts: [newContact, ...prev.crmContacts],
        crmContactCompanyRelations: initialRel
          ? [initialRel, ...prev.crmContactCompanyRelations]
          : prev.crmContactCompanyRelations,
        crmAuditEvents: [
          makeAudit('contact', id, 'contact_created', `مخاطب جدید «${displayName}» ثبت شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'مخاطب جدید ثبت شد', description: displayName });
      return { ok: true, message: 'مخاطب ثبت شد.', id };
    },
    [canManageRole, resolveEligibleUser, user.id, user.fullName, wsCompanies, activeWorkspaceId, updateRepo, makeAudit, pushToast]
  );

  const updateContactStatus = useCallback(
    (contactId: string, nextStatus: 'active' | 'archived'): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ویرایش وضعیت مخاطب را ندارید.' };
      const target = wsContacts.find((c) => c.id === contactId);
      if (!target || target.status === 'merged') {
        return { ok: false, message: 'مخاطب معتبر نیست یا قبلاً ادغام شده است.' };
      }
      const now = nowIsoDate();
      updateRepo((prev) => ({
        ...prev,
        crmContacts: prev.crmContacts.map((c) =>
          c.id === contactId
            ? { ...c, status: nextStatus, archivedAt: nextStatus === 'archived' ? now : null, updatedAt: now }
            : c
        ),
        crmAuditEvents: [
          makeAudit(
            'contact',
            contactId,
            nextStatus === 'archived' ? 'contact_archived' : 'contact_restored',
            nextStatus === 'archived'
              ? `مخاطب «${target.displayName}» بایگانی شد.`
              : `مخاطب «${target.displayName}» بازیابی شد.`
          ),
          ...prev.crmAuditEvents,
        ],
      }));
      return { ok: true, message: nextStatus === 'archived' ? 'مخاطب بایگانی شد.' : 'مخاطب بازیابی شد.' };
    },
    [canManageRole, wsContacts, updateRepo, makeAudit]
  );

  const addContactMethod = useCallback(
    (contactId: string, kind: 'email' | 'phone', label: string, value: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ویرایش مخاطب را ندارید.' };
      const clean = value.trim();
      if (!clean) return { ok: false, message: 'مقدار راه ارتباطی الزامی است.' };
      const target = wsContacts.find((c) => c.id === contactId);
      if (!target) return { ok: false, message: 'مخاطب یافت نشد.' };

      const now = nowIsoDate();
      updateRepo((prev) => ({
        ...prev,
        crmContacts: prev.crmContacts.map((c) => {
          if (c.id !== contactId) return c;
          if (kind === 'email') {
            return {
              ...c,
              emailAddresses: [
                ...c.emailAddresses,
                { id: makeId('em'), label: label.trim() || 'ایمیل', value: clean, isPrimary: c.emailAddresses.length === 0 },
              ],
              updatedAt: now,
            };
          }
          return {
            ...c,
            phoneNumbers: [
              ...c.phoneNumbers,
              { id: makeId('ph'), label: label.trim() || 'تلفن', value: clean, isPrimary: c.phoneNumbers.length === 0 },
            ],
            updatedAt: now,
          };
        }),
        crmAuditEvents: [
          makeAudit('contact', contactId, 'contact_updated', `راه ارتباطی جدید (${clean}) به «${target.displayName}» اضافه شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      return { ok: true, message: 'راه ارتباطی اضافه شد.' };
    },
    [canManageRole, wsContacts, updateRepo, makeAudit]
  );

  const assignContactOwner = useCallback(
    (contactId: string, ownerUserId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تغییر مالک را ندارید.' };
      const owner = resolveEligibleUser(ownerUserId);
      if (!owner) return { ok: false, message: 'کاربر انتخاب‌شده عضو مجاز این فضای کاری نیست.' };
      const target = wsContacts.find((c) => c.id === contactId);
      if (!target) return { ok: false, message: 'مخاطب یافت نشد.' };

      updateRepo((prev) => ({
        ...prev,
        crmContacts: prev.crmContacts.map((c) =>
          c.id === contactId
            ? { ...c, ownerUserId: owner.userId, ownerName: owner.fullName, updatedAt: nowIsoDate() }
            : c
        ),
        crmAuditEvents: [
          makeAudit('contact', contactId, 'owner_reassigned', `مالک مخاطب «${target.displayName}» به ${owner.fullName} تغییر یافت.`),
          ...prev.crmAuditEvents,
        ],
      }));
      return { ok: true, message: 'مالک مخاطب به‌روزرسانی شد.' };
    },
    [canManageRole, resolveEligibleUser, wsContacts, updateRepo, makeAudit]
  );

  const toggleContactTag = useCallback(
    (contactId: string, tagName: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ویرایش برچسب را ندارید.' };
      const clean = tagName.trim();
      if (!clean) return { ok: false, message: 'نام برچسب الزامی است.' };
      const norm = normalizeTextKey(clean);
      const target = wsContacts.find((c) => c.id === contactId);
      if (!target) return { ok: false, message: 'مخاطب یافت نشد.' };

      updateRepo((prev) => {
        const existingTag = prev.crmTags.find(
          (t) => t.workspaceId === activeWorkspaceId && t.normalizedName === norm
        );
        const canonicalName = existingTag ? existingTag.name : clean;
        const nextTagsCatalog: CRMTag[] = existingTag
          ? prev.crmTags
          : [
              {
                id: makeId('crm-tag'),
                workspaceId: activeWorkspaceId,
                name: canonicalName,
                normalizedName: norm,
                color: 'blue',
                createdAt: nowIsoDate(),
              },
              ...prev.crmTags,
            ];

        return {
          ...prev,
          crmTags: nextTagsCatalog,
          crmContacts: prev.crmContacts.map((c) => {
            if (c.id !== contactId) return c;
            const has = c.tags.some((t) => normalizeTextKey(t) === norm);
            return {
              ...c,
              tags: has
                ? c.tags.filter((t) => normalizeTextKey(t) !== norm)
                : [...c.tags, canonicalName],
              updatedAt: nowIsoDate(),
            };
          }),
        };
      });
      return { ok: true, message: 'برچسب به‌روزرسانی شد.' };
    },
    [canManageRole, wsContacts, activeWorkspaceId, updateRepo]
  );

  const createCompany = useCallback(
    (params: {
      name: string;
      legalName?: string;
      website?: string;
      industry?: string;
      companyType: CRMCompanyType;
      sizeCategory?: CRMCompanySizeCategory;
      location?: string;
      description?: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ثبت شرکت را ندارید.' };
      const cleanName = params.name.trim();
      if (cleanName.length < 2) return { ok: false, message: 'نام شرکت باید حداقل ۲ کاراکتر باشد.' };

      const id = makeId('crm-co');
      const now = nowIsoDate();
      const company: CRMCompany = {
        id,
        workspaceId: activeWorkspaceId,
        name: cleanName,
        legalName: params.legalName?.trim() || undefined,
        website: params.website?.trim() || undefined,
        industry: params.industry?.trim() || undefined,
        companyType: params.companyType,
        status: 'active',
        sizeCategory: params.sizeCategory,
        location: params.location?.trim() || undefined,
        ownerUserId: user.id,
        ownerName: user.fullName,
        description: params.description?.trim() || '',
        tags: [],
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      };

      updateRepo((prev) => ({
        ...prev,
        crmCompanies: [company, ...prev.crmCompanies],
        crmAuditEvents: [
          makeAudit('company', id, 'company_created', `شرکت «${cleanName}» ثبت شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'شرکت جدید ثبت شد', description: cleanName });
      return { ok: true, message: 'شرکت ثبت شد.', id };
    },
    [canManageRole, activeWorkspaceId, user.id, user.fullName, updateRepo, makeAudit, pushToast]
  );

  const addContactCompanyRelationship = useCallback(
    (params: {
      contactId: string;
      companyId: string;
      roleTitle: string;
      department?: string;
      isPrimary: boolean;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ثبت ارتباط مخاطب و شرکت را ندارید.' };
      const contact = wsContacts.find((c) => c.id === params.contactId);
      const company = wsCompanies.find((c) => c.id === params.companyId);
      if (!contact || !company) {
        return { ok: false, message: 'مخاطب و شرکت هر دو باید متعلق به فضای کاری فعال باشند.' };
      }

      const id = makeId('crm-ccr');
      const now = nowIsoDate();
      const rel: ContactCompanyRelationship = {
        id,
        workspaceId: activeWorkspaceId,
        contactId: contact.id,
        companyId: company.id,
        roleTitle: params.roleTitle.trim() || 'نماینده',
        department: params.department?.trim() || undefined,
        isPrimary: params.isPrimary,
        relationshipStatus: 'active',
        startedAt: now,
        endedAt: null,
      };

      updateRepo((prev) => ({
        ...prev,
        // Enforce at most one primary active relationship per contact
        crmContactCompanyRelations: [
          rel,
          ...prev.crmContactCompanyRelations.map((r) =>
            params.isPrimary && r.contactId === contact.id && r.relationshipStatus === 'active'
              ? { ...r, isPrimary: false }
              : r
          ),
        ],
        crmContacts: params.isPrimary
          ? prev.crmContacts.map((c) =>
              c.id === contact.id ? { ...c, companyId: company.id, updatedAt: now } : c
            )
          : prev.crmContacts,
        crmAuditEvents: [
          makeAudit(
            'contact',
            contact.id,
            'company_linked',
            `ارتباط «${contact.displayName}» با شرکت «${company.name}» (${rel.roleTitle}) ثبت شد.`
          ),
          ...prev.crmAuditEvents,
        ],
      }));
      return { ok: true, message: 'ارتباط مخاطب و شرکت ثبت شد.', id };
    },
    [canManageRole, wsContacts, wsCompanies, activeWorkspaceId, updateRepo, makeAudit]
  );

  const endContactCompanyRelationship = useCallback(
    (relationshipId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز پایان دادن به ارتباط را ندارید.' };
      const rel = wsContactCompanyRelations.find((r) => r.id === relationshipId);
      if (!rel) return { ok: false, message: 'ارتباط یافت نشد.' };
      const now = nowIsoDate();
      updateRepo((prev) => ({
        ...prev,
        crmContactCompanyRelations: prev.crmContactCompanyRelations.map((r) =>
          r.id === relationshipId
            ? { ...r, relationshipStatus: 'ended', isPrimary: false, endedAt: now }
            : r
        ),
        crmAuditEvents: [
          makeAudit(
            'contact',
            rel.contactId,
            'company_relationship_ended',
            `ارتباط با شرکت ${rel.companyId} با حفظ سابقه تاریخی خاتمه یافت.`
          ),
          ...prev.crmAuditEvents,
        ],
      }));
      return { ok: true, message: 'ارتباط خاتمه یافت (سابقه تاریخی حفظ شد).' };
    },
    [canManageRole, wsContactCompanyRelations, updateRepo, makeAudit]
  );

  const linkParticipantToContact = useCallback(
    (contactId: string, participantId: string, linkReason: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز اتصال شرکت‌کننده به CRM را ندارید.' };
      const contact = wsContacts.find((c) => c.id === contactId);
      const participant = repo.participants.find((p) => p.id === participantId);
      if (!contact || !participant) return { ok: false, message: 'مخاطب یا شرکت‌کننده یافت نشد.' };

      const already = wsParticipantLinks.find(
        (l) => l.contactId === contactId && l.participantId === participantId
      );
      if (already) return { ok: false, message: 'این شرکت‌کننده قبلاً به این مخاطب متصل شده است.' };

      const id = makeId('crm-cpl');
      updateRepo((prev) => ({
        ...prev,
        crmContactParticipantLinks: [
          {
            id,
            workspaceId: activeWorkspaceId,
            contactId,
            participantId,
            linkReason: linkReason.trim() || 'اتصال صریح و مجاز شرکت‌کننده به CRM',
            createdAt: nowIsoDate(),
          },
          ...prev.crmContactParticipantLinks,
        ],
        crmAuditEvents: [
          makeAudit(
            'contact',
            contactId,
            'participant_linked',
            `شرکت‌کننده «${participant.fullName}» بدون ایجاد کاربر تدبیر به مخاطب «${contact.displayName}» متصل شد.`
          ),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({
        tone: 'success',
        title: 'اتصال شرکت‌کننده ثبت شد',
        description: `${participant.fullName} ← ${contact.displayName}`,
      });
      return { ok: true, message: 'اتصال ثبت شد.', id };
    },
    [canManageRole, wsContacts, repo.participants, wsParticipantLinks, activeWorkspaceId, updateRepo, makeAudit, pushToast]
  );

  /* ==================== Duplicate Merge ==================== */

  const mergeContacts = useCallback(
    (
      survivingContactId: string,
      mergedContactId: string,
      conflictChoices: CRMFieldConflictChoice[]
    ): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ادغام مخاطبان را ندارید.' };
      const result = mergeContactsPure({
        slice: repo as CRMRepositorySlice,
        survivingContactId,
        mergedContactId,
        conflictChoices,
        actorUserId: user.id,
        actorName: user.fullName,
        nowIso: nowIsoDate(),
      });
      if (!result.ok) return { ok: false, message: result.message };
      updateRepo((prev) => ({ ...prev, ...result.nextSlice }));
      pushToast({ tone: 'success', title: 'ادغام مخاطبان انجام شد', description: 'تمام روابط و سوابق بدون نقص منتقل شدند.' });
      return { ok: true, message: 'ادغام انجام شد.' };
    },
    [canManageRole, repo, user.id, user.fullName, updateRepo, pushToast]
  );

  const mergeCompanies = useCallback(
    (survivingCompanyId: string, mergedCompanyId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ادغام شرکت‌ها را ندارید.' };
      const result = mergeCompaniesPure({
        slice: repo as CRMRepositorySlice,
        survivingCompanyId,
        mergedCompanyId,
        actorUserId: user.id,
        actorName: user.fullName,
        nowIso: nowIsoDate(),
      });
      if (!result.ok) return { ok: false, message: result.message };
      updateRepo((prev) => ({ ...prev, ...result.nextSlice }));
      pushToast({ tone: 'success', title: 'ادغام شرکت‌ها انجام شد' });
      return { ok: true, message: 'ادغام شرکت‌ها انجام شد.' };
    },
    [canManageRole, repo, user.id, user.fullName, updateRepo, pushToast]
  );

  /* ==================== Leads & Qualification & Conversion ==================== */

  const createLead = useCallback(
    (params: {
      title: string;
      contactId?: string | null;
      companyId?: string | null;
      sourceType: CRMLeadSourceType;
      campaignId?: string | null;
      assignedUserId?: string | null;
      priority: CRMLeadPriority;
      expectedValueToman?: number | null;
      description?: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ثبت سرنخ را ندارید.' };
      const cleanTitle = params.title.trim();
      if (cleanTitle.length < 3) return { ok: false, message: 'عنوان سرنخ باید حداقل ۳ کاراکتر باشد.' };

      const assignee = params.assignedUserId
        ? resolveEligibleUser(params.assignedUserId)
        : { userId: user.id, fullName: user.fullName };
      if (params.assignedUserId && !assignee) {
        return { ok: false, message: 'مسئول انتخاب‌شده عضو مجاز این فضای کاری نیست.' };
      }

      const id = makeId('crm-ld');
      const now = nowIsoDate();
      const lead: CRMLead = {
        id,
        workspaceId: activeWorkspaceId,
        title: cleanTitle,
        contactId: params.contactId ?? null,
        companyId: params.companyId ?? null,
        sourceType: params.sourceType,
        sourceId: params.campaignId ?? null,
        sourceFormSubmissionId: null,
        campaignId: params.campaignId ?? null,
        assignedUserId: assignee?.userId ?? null,
        assignedUserName: assignee?.fullName ?? null,
        status: 'new',
        qualification: {
          interest: '',
          need: '',
          budgetRange: '',
          expectedTimeframe: '',
          decisionMakerStatus: 'unknown',
          relevantProductOrService: '',
          score: 30,
          result: 'needs_more_info',
          notes: '',
          evaluatedAt: null,
        },
        priority: params.priority,
        expectedValueToman:
          typeof params.expectedValueToman === 'number' && params.expectedValueToman >= 0
            ? Math.round(params.expectedValueToman)
            : null,
        convertedOpportunityId: null,
        description: params.description?.trim() || '',
        createdAt: now,
        updatedAt: now,
        qualifiedAt: null,
        closedAt: null,
      };

      updateRepo((prev) => ({
        ...prev,
        crmLeads: [lead, ...prev.crmLeads],
        crmAuditEvents: [
          makeAudit('lead', id, 'lead_created', `سرنخ جدید «${cleanTitle}» ایجاد شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'سرنخ جدید ثبت شد', description: cleanTitle });
      return { ok: true, message: 'سرنخ ثبت شد.', id };
    },
    [canManageRole, resolveEligibleUser, user.id, user.fullName, activeWorkspaceId, updateRepo, makeAudit, pushToast]
  );

  const updateLeadStatusAndQualification = useCallback(
    (params: {
      leadId: string;
      status: CRMLeadStatus;
      qualification?: Partial<CRMLeadQualification>;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز به‌روزرسانی سرنخ را ندارید.' };
      const lead = wsLeads.find((l) => l.id === params.leadId);
      if (!lead) return { ok: false, message: 'سرنخ یافت نشد.' };
      if (lead.status === 'converted' && params.status !== 'converted') {
        return { ok: false, message: 'سرنخ تبدیل‌شده قابل بازگشت به وضعیت پیشین نیست.' };
      }

      const now = nowIsoDate();
      const nextQual: CRMLeadQualification = {
        ...lead.qualification,
        ...(params.qualification ?? {}),
        evaluatedAt:
          params.status === 'qualified' || params.status === 'unqualified'
            ? now
            : lead.qualification.evaluatedAt,
      };

      updateRepo((prev) => ({
        ...prev,
        crmLeads: prev.crmLeads.map((l) =>
          l.id === lead.id
            ? {
                ...l,
                status: params.status,
                qualification: nextQual,
                qualifiedAt: params.status === 'qualified' ? now : l.qualifiedAt,
                closedAt:
                  params.status === 'closed' || params.status === 'unqualified' ? now : null,
                updatedAt: now,
              }
            : l
        ),
        crmAuditEvents: [
          makeAudit(
            'lead',
            lead.id,
            params.status === 'qualified' ? 'lead_qualified' : 'lead_status_changed',
            `وضعیت سرنخ «${lead.title}» به ${params.status} (امتیاز صلاحیت: ${nextQual.score}) به‌روزرسانی شد.`
          ),
          ...prev.crmAuditEvents,
        ],
      }));
      return { ok: true, message: 'وضعیت و صلاحیت سرنخ ذخیره شد.' };
    },
    [canManageRole, wsLeads, updateRepo, makeAudit]
  );

  const convertLead = useCallback(
    (params: {
      leadId: string;
      pipelineId: string;
      stageId: string;
      opportunityTitle: string;
      expectedValueToman: number;
      expectedCloseDate: string | null;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تبدیل سرنخ به فرصت را ندارید.' };
      const res = convertLeadToOpportunityPure({
        slice: repo as CRMRepositorySlice,
        ...params,
        actorUserId: user.id,
        actorName: user.fullName,
        nowIso: nowIsoDate(),
      });
      if (!res.ok) return { ok: false, message: res.message };
      updateRepo((prev) => ({ ...prev, ...res.nextSlice }));
      pushToast({
        tone: 'success',
        title: 'سرنخ به فرصت فروش تبدیل شد',
        description: params.opportunityTitle,
      });
      return { ok: true, message: 'سرنخ تبدیل شد.', id: res.opportunityId };
    },
    [canManageRole, repo, user.id, user.fullName, updateRepo, pushToast]
  );

  /* ==================== Pipelines, Stages & Opportunities ==================== */

  const createPipeline = useCallback(
    (params: {
      name: string;
      description: string;
      isDefault?: boolean;
      stageNames: string[];
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد پایپ‌لاین را ندارید.' };
      const cleanName = params.name.trim();
      if (cleanName.length < 2) return { ok: false, message: 'نام پایپ‌لاین الزامی است.' };

      const pipeId = makeId('crm-pipe');
      const now = nowIsoDate();
      const workingNames =
        params.stageNames.map((s) => s.trim()).filter(Boolean).length > 0
          ? params.stageNames.map((s) => s.trim()).filter(Boolean)
          : ['کشف نیاز', 'ارائه پیشنهاد', 'مذاکره نهایی'];

      const step = Math.floor(80 / Math.max(1, workingNames.length));
      const newStages: CRMPipelineStage[] = [
        ...workingNames.map((name, idx) => ({
          id: makeId('stg'),
          pipelineId: pipeId,
          name,
          position: idx + 1,
          defaultProbabilityPercent: Math.min(85, (idx + 1) * step),
          stageCategory: 'working' as CRMStageCategory,
          isTerminal: false,
        })),
        {
          id: makeId('stg'),
          pipelineId: pipeId,
          name: 'برنده‌شده (Won)',
          position: workingNames.length + 1,
          defaultProbabilityPercent: 100,
          stageCategory: 'won',
          isTerminal: true,
        },
        {
          id: makeId('stg'),
          pipelineId: pipeId,
          name: 'ازدست‌رفته (Lost)',
          position: workingNames.length + 2,
          defaultProbabilityPercent: 0,
          stageCategory: 'lost',
          isTerminal: true,
        },
      ];

      const newPipe: CRMPipeline = {
        id: pipeId,
        workspaceId: activeWorkspaceId,
        name: cleanName,
        description: params.description.trim(),
        status: 'active',
        isDefault: Boolean(params.isDefault),
        createdAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        crmPipelines: [
          newPipe,
          ...prev.crmPipelines.map((p) =>
            params.isDefault && p.workspaceId === activeWorkspaceId ? { ...p, isDefault: false } : p
          ),
        ],
        crmPipelineStages: [...prev.crmPipelineStages, ...newStages],
        crmAuditEvents: [
          makeAudit('pipeline', pipeId, 'pipeline_created', `پایپ‌لاین «${cleanName}» با ${newStages.length} مرحله ساخته شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'پایپ‌لاین جدید ایجاد شد', description: cleanName });
      return { ok: true, message: 'پایپ‌لاین ایجاد شد.', id: pipeId };
    },
    [canManageRole, activeWorkspaceId, updateRepo, makeAudit, pushToast]
  );

  const archivePipeline = useCallback(
    (pipelineId: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز بایگانی پایپ‌لاین را ندارید.' };
      const check = canArchivePipeline(pipelineId, wsOpportunities);
      if (!check.ok) return { ok: false, message: check.message };

      updateRepo((prev) => ({
        ...prev,
        crmPipelines: prev.crmPipelines.map((p) =>
          p.id === pipelineId ? { ...p, status: 'archived', isDefault: false } : p
        ),
        crmAuditEvents: [
          makeAudit('pipeline', pipelineId, 'pipeline_archived', `پایپ‌لاین ${pipelineId} بایگانی شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      return { ok: true, message: 'پایپ‌لاین بایگانی شد.' };
    },
    [canManageRole, wsOpportunities, updateRepo, makeAudit]
  );

  const createOpportunity = useCallback(
    (params: {
      title: string;
      pipelineId: string;
      stageId: string;
      contactId?: string | null;
      companyId?: string | null;
      sourceCampaignId?: string | null;
      expectedValueToman: number;
      probabilityPercent?: number;
      expectedCloseDate?: string | null;
      description?: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد فرصت فروش را ندارید.' };
      const cleanTitle = params.title.trim();
      if (cleanTitle.length < 3) return { ok: false, message: 'عنوان فرصت فروش الزامی است.' };
      const stage = wsStages.find((s) => s.id === params.stageId && s.pipelineId === params.pipelineId);
      if (!stage) return { ok: false, message: 'مرحله پایپ‌لاین معتبر نیست.' };

      const id = makeId('crm-opp');
      const now = nowIsoDate();
      const opp: CRMOpportunity = {
        id,
        workspaceId: activeWorkspaceId,
        title: cleanTitle,
        pipelineId: params.pipelineId,
        stageId: stage.id,
        contactId: params.contactId ?? null,
        companyId: params.companyId ?? null,
        originatingLeadId: null,
        sourceCampaignId: params.sourceCampaignId ?? null,
        ownerUserId: user.id,
        ownerName: user.fullName,
        expectedValueToman: Math.max(0, Math.round(params.expectedValueToman)),
        probabilityPercent:
          typeof params.probabilityPercent === 'number'
            ? Math.max(0, Math.min(100, Math.round(params.probabilityPercent)))
            : stage.defaultProbabilityPercent,
        expectedCloseDate: params.expectedCloseDate || null,
        status: stage.stageCategory === 'won' ? 'won' : stage.stageCategory === 'lost' ? 'lost' : 'open',
        lostReason: null,
        description: params.description?.trim() || '',
        createdAt: now,
        updatedAt: now,
        closedAt: stage.isTerminal ? now : null,
      };

      updateRepo((prev) => ({
        ...prev,
        crmOpportunities: [opp, ...prev.crmOpportunities],
        crmStageHistories: [
          {
            id: makeId('crm-sh'),
            workspaceId: activeWorkspaceId,
            opportunityId: id,
            fromStageId: null,
            toStageId: stage.id,
            fromStageName: null,
            toStageName: stage.name,
            changedByUserId: user.id,
            changedByName: user.fullName,
            changedAt: now,
            note: 'ایجاد مستقیم فرصت فروش',
          },
          ...prev.crmStageHistories,
        ],
        crmAuditEvents: [
          makeAudit('opportunity', id, 'opportunity_created', `فرصت «${cleanTitle}» در مرحله «${stage.name}» ثبت شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'فرصت فروش ثبت شد', description: cleanTitle });
      return { ok: true, message: 'فرصت فروش ثبت شد.', id };
    },
    [canManageRole, wsStages, activeWorkspaceId, user.id, user.fullName, updateRepo, makeAudit, pushToast]
  );

  const moveOpportunityStage = useCallback(
    (params: {
      opportunityId: string;
      toStageId: string;
      expectedValueToman?: number;
      probabilityPercent?: number;
      lostReason?: string;
      note?: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تغییر مرحله فرصت را ندارید.' };
      const opp = wsOpportunities.find((o) => o.id === params.opportunityId);
      if (!opp) return { ok: false, message: 'فرصت فروش یافت نشد.' };
      const fromStage = wsStages.find((s) => s.id === opp.stageId);
      const toStage = wsStages.find((s) => s.id === params.toStageId && s.pipelineId === opp.pipelineId);
      if (!toStage) return { ok: false, message: 'مرحله مقصد متعلق به این پایپ‌لاین نیست.' };

      const nextStatus: CRMOpportunityStatus =
        toStage.stageCategory === 'won'
          ? 'won'
          : toStage.stageCategory === 'lost'
            ? 'lost'
            : 'open';
      const now = nowIsoDate();

      updateRepo((prev) => ({
        ...prev,
        crmOpportunities: prev.crmOpportunities.map((o) =>
          o.id === opp.id
            ? {
                ...o,
                stageId: toStage.id,
                status: nextStatus,
                expectedValueToman:
                  typeof params.expectedValueToman === 'number'
                    ? Math.max(0, Math.round(params.expectedValueToman))
                    : o.expectedValueToman,
                probabilityPercent:
                  typeof params.probabilityPercent === 'number'
                    ? Math.max(0, Math.min(100, Math.round(params.probabilityPercent)))
                    : toStage.defaultProbabilityPercent,
                lostReason: nextStatus === 'lost' ? params.lostReason?.trim() || 'عدم توافق' : null,
                closedAt: toStage.isTerminal ? now : null,
                updatedAt: now,
              }
            : o
        ),
        crmStageHistories: [
          {
            id: makeId('crm-sh'),
            workspaceId: activeWorkspaceId,
            opportunityId: opp.id,
            fromStageId: fromStage?.id ?? null,
            toStageId: toStage.id,
            fromStageName: fromStage?.name ?? null,
            toStageName: toStage.name,
            changedByUserId: user.id,
            changedByName: user.fullName,
            changedAt: now,
            note: params.note?.trim() || params.lostReason?.trim(),
          },
          ...prev.crmStageHistories,
        ],
        crmInteractions: [
          {
            id: makeId('crm-int'),
            workspaceId: activeWorkspaceId,
            contactId: opp.contactId,
            companyId: opp.companyId,
            interactionType: 'opportunity_status_change',
            communicationMode: 'recorded_manual',
            sourceType: 'crm_opportunity',
            sourceId: opp.id,
            summary: `تغییر مرحله فرصت «${opp.title}» به «${toStage.name}» (${nextStatus})`,
            occurredAt: now,
            recordedByUserId: user.id,
            recordedByName: user.fullName,
          },
          ...prev.crmInteractions,
        ],
        crmAuditEvents: [
          makeAudit(
            'opportunity',
            opp.id,
            nextStatus === 'won'
              ? 'opportunity_won'
              : nextStatus === 'lost'
                ? 'opportunity_lost'
                : 'stage_changed',
            `فرصت «${opp.title}» به مرحله «${toStage.name}» منتقل شد.`
          ),
          ...prev.crmAuditEvents,
        ],
      }));
      return { ok: true, message: `فرصت به مرحله «${toStage.name}» منتقل شد.` };
    },
    [canManageRole, wsOpportunities, wsStages, activeWorkspaceId, user.id, user.fullName, updateRepo, makeAudit]
  );

  /* ==================== Activities, Interactions & Notes ==================== */

  const createActivity = useCallback(
    (params: {
      activityType: CRMActivityType;
      title: string;
      description?: string;
      contactId?: string | null;
      companyId?: string | null;
      leadId?: string | null;
      opportunityId?: string | null;
      linkedTaskRef?: string | null;
      assignedUserId?: string | null;
      scheduledAt?: string | null;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ثبت فعالیت CRM را ندارید.' };
      const cleanTitle = params.title.trim();
      if (cleanTitle.length < 3) return { ok: false, message: 'عنوان فعالیت الزامی است.' };
      const assignee = params.assignedUserId
        ? resolveEligibleUser(params.assignedUserId)
        : { userId: user.id, fullName: user.fullName };

      const id = makeId('crm-act');
      const now = nowIsoDate();
      const act: CRMActivity = {
        id,
        workspaceId: activeWorkspaceId,
        activityType: params.activityType,
        title: cleanTitle,
        description: params.description?.trim() || '',
        contactId: params.contactId ?? null,
        companyId: params.companyId ?? null,
        leadId: params.leadId ?? null,
        opportunityId: params.opportunityId ?? null,
        linkedTaskRef: params.linkedTaskRef?.trim() || null,
        assignedUserId: assignee?.userId ?? null,
        assignedUserName: assignee?.fullName ?? null,
        status: 'planned',
        scheduledAt: params.scheduledAt || now,
        completedAt: null,
        outcome: null,
        createdAt: now,
        updatedAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        crmActivities: [act, ...prev.crmActivities],
        crmAuditEvents: [
          makeAudit('activity', id, 'activity_scheduled', `فعالیت «${cleanTitle}» برنامه‌ریزی شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'فعالیت پیگیری ثبت شد', description: cleanTitle });
      return { ok: true, message: 'فعالیت ثبت شد.', id };
    },
    [canManageRole, resolveEligibleUser, user.id, user.fullName, activeWorkspaceId, updateRepo, makeAudit, pushToast]
  );

  const completeActivity = useCallback(
    (activityId: string, status: CRMActivityStatus, outcome?: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تکمیل فعالیت را ندارید.' };
      const act = wsCrmActivities.find((a) => a.id === activityId);
      if (!act) return { ok: false, message: 'فعالیت یافت نشد.' };
      const now = nowIsoDate();

      updateRepo((prev) => ({
        ...prev,
        crmActivities: prev.crmActivities.map((a) =>
          a.id === activityId
            ? {
                ...a,
                status,
                completedAt: status === 'completed' ? now : a.completedAt,
                outcome: outcome?.trim() || a.outcome,
                updatedAt: now,
              }
            : a
        ),
        crmInteractions:
          status === 'completed'
            ? [
                {
                  id: makeId('crm-int'),
                  workspaceId: activeWorkspaceId,
                  contactId: act.contactId,
                  companyId: act.companyId,
                  interactionType:
                    act.activityType === 'call'
                      ? 'manual_call_log'
                      : act.activityType === 'meeting' || act.activityType === 'demo'
                        ? 'meeting_summary'
                        : act.activityType === 'email'
                          ? 'email_record'
                          : 'conversation_note',
                  communicationMode: 'recorded_manual',
                  sourceType: 'crm_activity',
                  sourceId: act.id,
                  summary: `ثبت دستی نتیجه فعالیت «${act.title}»: ${outcome?.trim() || 'انجام شد'}`,
                  occurredAt: now,
                  recordedByUserId: user.id,
                  recordedByName: user.fullName,
                },
                ...prev.crmInteractions,
              ]
            : prev.crmInteractions,
        crmAuditEvents: [
          makeAudit('activity', activityId, 'activity_completed', `وضعیت فعالیت «${act.title}» به ${status} تغییر یافت.`),
          ...prev.crmAuditEvents,
        ],
      }));
      return { ok: true, message: 'فعالیت به‌روزرسانی شد.' };
    },
    [canManageRole, wsCrmActivities, activeWorkspaceId, user.id, user.fullName, updateRepo, makeAudit]
  );

  const logInteraction = useCallback(
    (params: {
      contactId?: string | null;
      companyId?: string | null;
      interactionType: CRMInteractionType;
      communicationMode: CRMCommunicationMode;
      summary: string;
      occurredAt?: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ثبت تعامل را ندارید.' };
      const clean = params.summary.trim();
      if (clean.length < 3) return { ok: false, message: 'خلاصه تعامل الزامی است.' };

      const id = makeId('crm-int');
      const interaction: CRMInteraction = {
        id,
        workspaceId: activeWorkspaceId,
        contactId: params.contactId ?? null,
        companyId: params.companyId ?? null,
        interactionType: params.interactionType,
        communicationMode: params.communicationMode,
        sourceType: 'manual_log',
        sourceId: null,
        summary: clean,
        occurredAt: params.occurredAt || nowIsoDate(),
        recordedByUserId: user.id,
        recordedByName: user.fullName,
      };
      updateRepo((prev) => ({
        ...prev,
        crmInteractions: [interaction, ...prev.crmInteractions],
      }));
      return { ok: true, message: 'تعامل در تاریخچه ارتباطات ثبت شد.', id };
    },
    [canManageRole, activeWorkspaceId, user.id, user.fullName, updateRepo]
  );

  const addNote = useCallback(
    (entityType: CRMEntityType, entityId: string, content: string, visibility: 'workspace' | 'private' = 'workspace'): MutationOutcome => {
      if (!canReviewRole && !canManageRole) return { ok: false, message: 'مجوز ثبت یادداشت را ندارید.' };
      const clean = content.trim();
      if (!clean) return { ok: false, message: 'متن یادداشت نمی‌تواند خالی باشد.' };
      const id = makeId('crm-note');
      const now = nowIsoDate();
      const note: CRMNote = {
        id,
        workspaceId: activeWorkspaceId,
        entityType,
        entityId,
        authorUserId: user.id,
        authorName: user.fullName,
        content: clean,
        visibility,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({ ...prev, crmNotes: [note, ...prev.crmNotes] }));
      return { ok: true, message: 'یادداشت ثبت شد.', id };
    },
    [canManageRole, canReviewRole, activeWorkspaceId, user.id, user.fullName, updateRepo]
  );

  const archiveNote = useCallback(
    (noteId: string): MutationOutcome => {
      const note = wsNotes.find((n) => n.id === noteId);
      if (!note) return { ok: false, message: 'یادداشت یافت نشد.' };
      if (!canManageRole && note.authorUserId !== user.id) {
        return { ok: false, message: 'فقط نویسنده یا مدیر می‌تواند یادداشت را بایگانی کند.' };
      }
      updateRepo((prev) => ({
        ...prev,
        crmNotes: prev.crmNotes.map((n) => (n.id === noteId ? { ...n, archived: true, updatedAt: nowIsoDate() } : n)),
      }));
      return { ok: true, message: 'یادداشت بایگانی شد.' };
    },
    [wsNotes, canManageRole, user.id, updateRepo]
  );

  /* ==================== Segments, Form-to-CRM Mappings & Custom Fields ==================== */

  const createSegment = useCallback(
    (params: {
      name: string;
      description: string;
      segmentType: 'static' | 'dynamic';
      staticContactIds: string[];
      ruleCombinator: 'and' | 'or';
      rules: CRMSegmentRule[];
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ایجاد سگمنت CRM را ندارید.' };
      const clean = params.name.trim();
      if (clean.length < 2) return { ok: false, message: 'نام سگمنت الزامی است.' };

      const id = makeId('crm-seg');
      const now = nowIsoDate();
      const seg: CRMSegment = {
        id,
        workspaceId: activeWorkspaceId,
        name: clean,
        description: params.description.trim(),
        segmentType: params.segmentType,
        staticContactIds: params.staticContactIds,
        ruleCombinator: params.ruleCombinator,
        rules: params.rules,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        crmSegments: [seg, ...prev.crmSegments],
        crmAuditEvents: [
          makeAudit('segment', id, 'segment_created', `سگمنت «${clean}» (${params.segmentType}) ثبت شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      return { ok: true, message: 'سگمنت ایجاد شد.', id };
    },
    [canManageRole, activeWorkspaceId, updateRepo, makeAudit]
  );

  const saveFormMapping = useCallback(
    (params: {
      formId: string;
      formVersionId: string;
      enabled: boolean;
      fullNameFieldId?: string;
      emailFieldId?: string;
      phoneFieldId?: string;
      titlePrefix: string;
      createLead: boolean;
      defaultCampaignId: string | null;
      duplicatePolicy: CRMDuplicateHandlingPolicy;
      requireConsentFieldId: string | null;
      businessPurpose: string;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز پیکربندی نگاشت فرم به CRM را ندارید.' };
      const now = nowIsoDate();
      const existing = wsFormMappings.find((m) => m.formId === params.formId);
      const id = existing?.id ?? makeId('crm-fmap');

      const mapping: CRMFormMapping = {
        id,
        workspaceId: activeWorkspaceId,
        formId: params.formId,
        formVersionId: params.formVersionId,
        enabled: params.enabled,
        contactFieldMap: {
          fullNameFieldId: params.fullNameFieldId || undefined,
          emailFieldId: params.emailFieldId || undefined,
          phoneFieldId: params.phoneFieldId || undefined,
        },
        leadFieldMap: {
          titlePrefix: params.titlePrefix.trim() || 'ورودی فرم',
        },
        createLead: params.createLead,
        defaultCampaignId: params.defaultCampaignId,
        duplicatePolicy: params.duplicatePolicy,
        requireConsentFieldId: params.requireConsentFieldId,
        businessPurpose: params.businessPurpose.trim() || 'جذب سرنخ با رضایت صریح فرم',
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        crmFormMappings: existing
          ? prev.crmFormMappings.map((m) => (m.id === existing.id ? mapping : m))
          : [mapping, ...prev.crmFormMappings],
        crmAuditEvents: [
          makeAudit('form_mapping', id, 'form_mapping_saved', `نگاشت فرم ${params.formId} به CRM ذخیره شد.`),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({ tone: 'success', title: 'نگاشت فرم به CRM ذخیره شد' });
      return { ok: true, message: 'نگاشت ذخیره شد.', id };
    },
    [canManageRole, wsFormMappings, activeWorkspaceId, updateRepo, makeAudit, pushToast]
  );

  const captureFormSubmission = useCallback(
    (mappingId: string, submissionId: string, campaignIdOverride?: string | null): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز اجرای نگاشت فرم به CRM را ندارید.' };
      const mapping = wsFormMappings.find((m) => m.id === mappingId);
      const submission = wsSubmissions.find((s) => s.id === submissionId);
      if (!mapping || !submission) return { ok: false, message: 'نگاشت یا پاسخ فرم یافت نشد.' };

      const res = processFormSubmissionToCrm({
        slice: repo as CRMRepositorySlice,
        mapping,
        submission,
        actorUserId: user.id,
        actorName: user.fullName,
        campaignIdOverride,
        nowIso: nowIsoDate(),
      });
      if (!res.ok) return { ok: false, message: res.message };
      if (res.skippedDuplicateLead) {
        return {
          ok: true,
          message: 'این پاسخ فرم قبلاً به سرنخ CRM تبدیل شده بود؛ رکورد تکراری ایجاد نشد.',
          id: res.leadId ?? undefined,
        };
      }
      updateRepo((prev) => ({ ...prev, ...res.nextSlice }));
      pushToast({
        tone: 'success',
        title: 'پاسخ فرم به CRM نگاشت شد',
        description: res.leadId ? 'مخاطب و سرنخ جدید با حفظ منبع ایجاد شد.' : 'مخاطب ثبت/به‌روزرسانی شد.',
      });
      return { ok: true, message: 'پاسخ فرم ثبت شد.', id: res.leadId ?? res.contactId };
    },
    [canManageRole, wsFormMappings, wsSubmissions, repo, user.id, user.fullName, updateRepo, pushToast]
  );

  const createCustomField = useCallback(
    (params: {
      entityType: CRMEntityType;
      key: string;
      label: string;
      fieldType: CRMCustomFieldType;
      options?: string[];
      required?: boolean;
    }): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز تعریف فیلد سفارشی را ندارید.' };
      const cleanKey = params.key.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
      if (!cleanKey || !params.label.trim()) {
        return { ok: false, message: 'کلید پایدار انگلیسی و برچسب فارسی فیلد الزامی است.' };
      }
      const duplicateKey = wsCustomFieldDefs.some(
        (d) => d.entityType === params.entityType && d.key === cleanKey
      );
      if (duplicateKey) return { ok: false, message: 'کلید فیلد سفارشی در این موجودیت تکراری است.' };

      const id = makeId('crm-cf');
      const def: CRMCustomFieldDefinition = {
        id,
        workspaceId: activeWorkspaceId,
        entityType: params.entityType,
        key: cleanKey,
        label: params.label.trim(),
        fieldType: params.fieldType,
        options: params.fieldType === 'select' ? params.options : undefined,
        required: Boolean(params.required),
        active: true,
        displayOrder: wsCustomFieldDefs.length + 1,
        createdAt: nowIsoDate(),
      };
      updateRepo((prev) => ({
        ...prev,
        crmCustomFieldDefinitions: [...prev.crmCustomFieldDefinitions, def],
      }));
      return { ok: true, message: 'فیلد سفارشی ثبت شد.', id };
    },
    [canManageRole, wsCustomFieldDefs, activeWorkspaceId, updateRepo]
  );

  const updateCustomFieldType = useCallback(
    (fieldDefinitionId: string, nextType: CRMCustomFieldType): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ویرایش فیلد سفارشی را ندارید.' };
      const def = wsCustomFieldDefs.find((d) => d.id === fieldDefinitionId);
      if (!def) return { ok: false, message: 'تعریف فیلد یافت نشد.' };
      const check = canChangeCustomFieldType(def, nextType, wsCustomFieldValues);
      if (!check.ok) return { ok: false, message: check.message };

      updateRepo((prev) => ({
        ...prev,
        crmCustomFieldDefinitions: prev.crmCustomFieldDefinitions.map((d) =>
          d.id === fieldDefinitionId ? { ...d, fieldType: nextType } : d
        ),
      }));
      return { ok: true, message: 'نوع فیلد سفارشی به‌روزرسانی شد.' };
    },
    [canManageRole, wsCustomFieldDefs, wsCustomFieldValues, updateRepo]
  );

  const setCustomFieldValue = useCallback(
    (fieldDefinitionId: string, entityType: CRMEntityType, entityId: string, value: string | number | boolean | null): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ثبت مقدار فیلد سفارشی را ندارید.' };
      const now = nowIsoDate();
      updateRepo((prev) => {
        const existing = prev.crmCustomFieldValues.find(
          (v) =>
            v.workspaceId === activeWorkspaceId &&
            v.fieldDefinitionId === fieldDefinitionId &&
            v.entityId === entityId
        );
        if (existing) {
          return {
            ...prev,
            crmCustomFieldValues: prev.crmCustomFieldValues.map((v) =>
              v.id === existing.id ? { ...v, value, updatedAt: now } : v
            ),
          };
        }
        return {
          ...prev,
          crmCustomFieldValues: [
            {
              id: makeId('crm-cfv'),
              workspaceId: activeWorkspaceId,
              fieldDefinitionId,
              entityType,
              entityId,
              value,
              updatedAt: now,
            },
            ...prev.crmCustomFieldValues,
          ],
        };
      });
      return { ok: true, message: 'مقدار فیلد سفارشی ذخیره شد.' };
    },
    [canManageRole, activeWorkspaceId, updateRepo]
  );

  /* ==================== Structured Import & Export ==================== */

  const previewContactsImport = useCallback(
    (rawJsonOrCsv: string) =>
      previewCrmContactsImport({
        rawJsonOrCsv,
        workspaceId: activeWorkspaceId,
        existingContacts: repo.crmContacts,
      }),
    [activeWorkspaceId, repo.crmContacts]
  );

  const confirmContactsImport = useCallback(
    (rawJsonOrCsv: string): MutationOutcome => {
      if (!canManageRole) return { ok: false, message: 'مجوز ورود داده به CRM را ندارید.' };
      const preview = previewContactsImport(rawJsonOrCsv);
      if (!preview.ok) return { ok: false, message: preview.error || 'خطا در اعتبارسنجی فایل.' };

      const readyRows = preview.rows.filter((r) => r.status === 'ready' && r.normalizedRecord);
      if (readyRows.length === 0) {
        return {
          ok: false,
          message: 'هیچ سطر جدید معتبری برای ورود یافت نشد (موارد تکراری یا نامعتبر رد شدند).',
        };
      }

      const now = nowIsoDate();
      const created: CRMContact[] = readyRows.map((row) => {
        const rec = row.normalizedRecord!;
        const id = makeId('crm-ct');
        return {
          id,
          workspaceId: activeWorkspaceId,
          firstName: rec.firstName || rec.lastName,
          lastName: rec.lastName,
          displayName: `${rec.firstName} ${rec.lastName}`.trim(),
          contactType: 'prospect',
          contactTypes: ['prospect'],
          emailAddresses: rec.email
            ? [{ id: makeId('em'), label: 'ورودی', value: rec.email, isPrimary: true }]
            : [],
          phoneNumbers: rec.phone
            ? [{ id: makeId('ph'), label: 'ورودی', value: rec.phone, isPrimary: true }]
            : [],
          companyId: null,
          jobTitle: rec.jobTitle,
          ownerUserId: user.id,
          ownerName: user.fullName,
          status: 'active',
          source: 'import',
          sourceReferenceId: null,
          sourceCampaignId: null,
          tags: ['ورودی گروهی'],
          description: rec.companyName ? `شرکت ذکرشده در فایل: ${rec.companyName}` : '',
          createdByUserId: user.id,
          createdAt: now,
          updatedAt: now,
          archivedAt: null,
        };
      });

      updateRepo((prev) => ({
        ...prev,
        crmContacts: [...created, ...prev.crmContacts],
        crmAuditEvents: [
          makeAudit(
            'import',
            makeId('imp'),
            'contacts_imported',
            `${created.length} مخاطب جدید وارد شد (${preview.duplicateCount} تکراری و ${preview.rejectedCount} نامعتبر رد شدند).`
          ),
          ...prev.crmAuditEvents,
        ],
      }));
      pushToast({
        tone: 'success',
        title: 'ورود گروهی مخاطبان انجام شد',
        description: `${created.length} رکورد جدید ثبت شد.`,
      });
      return { ok: true, message: `${created.length} مخاطب وارد شد.` };
    },
    [canManageRole, previewContactsImport, activeWorkspaceId, user.id, user.fullName, updateRepo, makeAudit, pushToast]
  );

  const exportAuthorizedCrmJson = useCallback(
    (scope: 'all' | 'contacts' | 'companies' | 'leads' | 'opportunities') => {
      const payload =
        scope === 'contacts'
          ? { workspaceId: activeWorkspaceId, contacts: wsContacts }
          : scope === 'companies'
            ? { workspaceId: activeWorkspaceId, companies: wsCompanies }
            : scope === 'leads'
              ? { workspaceId: activeWorkspaceId, leads: wsLeads }
              : scope === 'opportunities'
                ? { workspaceId: activeWorkspaceId, opportunities: wsOpportunities }
                : {
                    workspaceId: activeWorkspaceId,
                    exportedAt: nowIsoDate(),
                    contacts: wsContacts,
                    companies: wsCompanies,
                    leads: wsLeads,
                    opportunities: wsOpportunities,
                    forecastReport,
                  };
      return JSON.stringify(payload, null, 2);
    },
    [activeWorkspaceId, wsContacts, wsCompanies, wsLeads, wsOpportunities, forecastReport]
  );

  const evaluateSegment = useCallback(
    (segment: CRMSegment) =>
      evaluateCrmSegmentContacts({
        segment,
        workspaceId: activeWorkspaceId,
        contacts: repo.crmContacts,
        leads: repo.crmLeads,
        opportunities: repo.crmOpportunities,
        interactions: repo.crmInteractions,
        participantLinks: repo.crmContactParticipantLinks,
        registrations: repo.registrations,
        events: repo.events,
      }),
    [activeWorkspaceId, repo]
  );

  return {
    activeWorkspace,
    activeWorkspaceId,
    canManageRole,
    canReviewRole,
    eligibleUsers,
    // Scoped CRM collections
    wsContacts,
    wsActiveContacts,
    wsCompanies,
    wsActiveCompanies,
    wsContactCompanyRelations,
    wsParticipantLinks,
    wsLeads,
    wsPipelines,
    wsStages,
    wsOpportunities,
    wsStageHistories,
    wsCrmActivities,
    wsInteractions,
    wsNotes,
    wsTags,
    wsCustomFieldDefs,
    wsCustomFieldValues,
    wsSegments,
    wsFormMappings,
    wsAuditEvents,
    // Cross-module read-only collections for active workspace
    wsForms,
    wsSubmissions,
    wsRegistrations,
    wsEvents,
    wsSurveys,
    wsSurveyResponses,
    wsCampaigns,
    wsCompetitions,
    wsChallenges,
    participants: repo.participants,
    // Computed intelligence
    contactDuplicates,
    companyDuplicates,
    forecastReport,
    // Mutations
    createContact,
    updateContactStatus,
    addContactMethod,
    assignContactOwner,
    toggleContactTag,
    createCompany,
    addContactCompanyRelationship,
    endContactCompanyRelationship,
    linkParticipantToContact,
    mergeContacts,
    mergeCompanies,
    createLead,
    updateLeadStatusAndQualification,
    convertLead,
    createPipeline,
    archivePipeline,
    createOpportunity,
    moveOpportunityStage,
    createActivity,
    completeActivity,
    logInteraction,
    addNote,
    archiveNote,
    createSegment,
    evaluateSegment,
    saveFormMapping,
    captureFormSubmission,
    createCustomField,
    updateCustomFieldType,
    setCustomFieldValue,
    previewContactsImport,
    confirmContactsImport,
    exportAuthorizedCrmJson,
  };
}
