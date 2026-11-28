import type {
  CRMActivity,
  CRMCompany,
  CRMContact,
  CRMContactMethod,
  CRMCustomFieldDefinition,
  CRMCustomFieldType,
  CRMCustomFieldValue,
  CRMDuplicateCandidate,
  CRMFieldConflictChoice,
  CRMFormMapping,
  CRMInteraction,
  CRMLead,
  CRMOpportunity,
  CRMPipeline,
  CRMPipelineStage,
  CRMRepositorySlice,
  CRMSalesForecastReport,
  CRMSegment,
} from './types';
import type {
  Campaign,
  EventRecord,
  FormSubmission,
  Participant,
  RegistrationRecord,
  SurveyDefinition,
  SurveyResponseRecord,
} from '../engagement/types';

/* ==================== Normalization Utilities ==================== */

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeDigits(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function normalizePhone(raw: string): string {
  const digits = normalizeDigits(raw).replace(/[^\d+]/g, '');
  if (digits.startsWith('+98')) return `0${digits.slice(3)}`;
  if (digits.startsWith('0098')) return `0${digits.slice(4)}`;
  return digits;
}

export function normalizeTextKey(raw: string): string {
  return normalizeDigits(raw)
    .trim()
    .toLowerCase()
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/\s+/g, ' ');
}

export function normalizeDomain(website?: string): string {
  if (!website) return '';
  return website
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0];
}

export function isIsoDateOverdue(scheduledAt: string | null, referenceDateIso: string): boolean {
  if (!scheduledAt) return false;
  return scheduledAt.slice(0, 10) < referenceDateIso.slice(0, 10);
}

export function isActivityOverdue(activity: CRMActivity, referenceDateIso: string): boolean {
  if (activity.status === 'completed' || activity.status === 'cancelled') return false;
  return isIsoDateOverdue(activity.scheduledAt, referenceDateIso);
}

/* ==================== Deterministic Integer Monetary Math ==================== */

/**
 * Computes weighted value in deterministic integer Toman.
 * Never uses floating-point representation as authoritative money storage.
 */
export function computeWeightedValueToman(
  expectedValueToman: number,
  probabilityPercent: number
): number {
  const safeVal = Number.isFinite(expectedValueToman) ? Math.max(0, Math.round(expectedValueToman)) : 0;
  const safeProb = Number.isFinite(probabilityPercent)
    ? Math.max(0, Math.min(100, Math.round(probabilityPercent)))
    : 0;
  return Math.round((safeVal * safeProb) / 100);
}

/* ==================== Duplicate Detection (Contacts & Companies) ==================== */

export function detectContactDuplicates(contacts: CRMContact[]): CRMDuplicateCandidate[] {
  const active = contacts.filter((c) => c.status === 'active');
  const candidates: CRMDuplicateCandidate[] = [];

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      // Strict workspace boundary — never detect cross-workspace merges
      if (a.workspaceId !== b.workspaceId) continue;

      const emailsA = new Set(a.emailAddresses.map((e) => normalizeEmail(e.value)).filter(Boolean));
      const emailsB = new Set(b.emailAddresses.map((e) => normalizeEmail(e.value)).filter(Boolean));
      const matchingEmails = [...emailsA].filter((e) => emailsB.has(e));

      const phonesA = new Set(a.phoneNumbers.map((p) => normalizePhone(p.value)).filter(Boolean));
      const phonesB = new Set(b.phoneNumbers.map((p) => normalizePhone(p.value)).filter(Boolean));
      const matchingPhones = [...phonesA].filter((p) => phonesB.has(p));

      const sameName = normalizeTextKey(a.displayName) === normalizeTextKey(b.displayName);
      const sameCompany = Boolean(a.companyId && b.companyId && a.companyId === b.companyId);

      const reasons: string[] = [];
      let strength: 'exact_match' | 'possible_duplicate' | null = null;

      if (matchingEmails.length > 0) {
        reasons.push(`ایمیل یکسان (${matchingEmails[0]})`);
        strength = 'exact_match';
      }
      if (matchingPhones.length > 0) {
        reasons.push(`شماره تماس یکسان (${matchingPhones[0]})`);
        strength = 'exact_match';
      }
      if (sameName && sameCompany) {
        reasons.push('نام مشابه در شرکت یکسان');
        if (!strength) strength = 'possible_duplicate';
      } else if (sameName && reasons.length === 0) {
        // Similar name alone is only a possible duplicate for manual review, never auto-merged
        reasons.push('نام نمایشی مشابه (نیازمند بررسی دستی)');
        strength = 'possible_duplicate';
      }

      if (strength) {
        candidates.push({
          id: `dup-c-${a.id}-${b.id}`,
          entityType: 'contact',
          primaryId: a.id,
          duplicateId: b.id,
          strength,
          reasons,
        });
      }
    }
  }

  return candidates;
}

export function detectCompanyDuplicates(companies: CRMCompany[]): CRMDuplicateCandidate[] {
  const active = companies.filter((c) => c.status === 'active');
  const candidates: CRMDuplicateCandidate[] = [];

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      if (a.workspaceId !== b.workspaceId) continue;

      const reasons: string[] = [];
      let strength: 'exact_match' | 'possible_duplicate' | null = null;

      const domA = normalizeDomain(a.website);
      const domB = normalizeDomain(b.website);
      if (domA && domB && domA === domB) {
        reasons.push(`دامنه وب‌سایت یکسان (${domA})`);
        strength = 'exact_match';
      }
      if (a.externalRef && b.externalRef && normalizeTextKey(a.externalRef) === normalizeTextKey(b.externalRef)) {
        reasons.push(`شناسه خارجی یکسان (${a.externalRef})`);
        strength = 'exact_match';
      }
      if (normalizeTextKey(a.name) === normalizeTextKey(b.name)) {
        reasons.push('نام شرکت یکسان');
        if (!strength) strength = 'possible_duplicate';
      }

      if (strength) {
        candidates.push({
          id: `dup-co-${a.id}-${b.id}`,
          entityType: 'company',
          primaryId: a.id,
          duplicateId: b.id,
          strength,
          reasons,
        });
      }
    }
  }

  return candidates;
}

/* ==================== Record Merging (With Explicit Conflict Resolution) ==================== */

export interface MergeConflictItem {
  field: string;
  label: string;
  survivingValue: string;
  mergedValue: string;
}

export function findContactMergeConflicts(
  surviving: CRMContact,
  merged: CRMContact
): MergeConflictItem[] {
  const conflicts: MergeConflictItem[] = [];
  const check = (field: string, label: string, a?: string | null, b?: string | null) => {
    const va = (a ?? '').trim();
    const vb = (b ?? '').trim();
    if (va && vb && normalizeTextKey(va) !== normalizeTextKey(vb)) {
      conflicts.push({ field, label, survivingValue: va, mergedValue: vb });
    }
  };
  check('jobTitle', 'عنوان شغلی', surviving.jobTitle, merged.jobTitle);
  check('companyId', 'شرکت اصلی', surviving.companyId, merged.companyId);
  check('ownerUserId', 'مالک رکورد', surviving.ownerName ?? surviving.ownerUserId, merged.ownerName ?? merged.ownerUserId);
  check('description', 'توضیحات', surviving.description, merged.description);
  return conflicts;
}

function dedupeMethods(
  listA: CRMContactMethod[],
  listB: CRMContactMethod[],
  normalizer: (v: string) => string
): CRMContactMethod[] {
  const seen = new Set<string>();
  const out: CRMContactMethod[] = [];
  for (const item of [...listA, ...listB]) {
    const key = normalizer(item.value);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ ...item, isPrimary: out.length === 0 });
  }
  return out;
}

export function mergeContactsPure(params: {
  slice: CRMRepositorySlice;
  survivingContactId: string;
  mergedContactId: string;
  conflictChoices: CRMFieldConflictChoice[];
  actorUserId: string;
  actorName: string;
  nowIso: string;
}): { ok: true; nextSlice: CRMRepositorySlice } | { ok: false; message: string } {
  const { slice, survivingContactId, mergedContactId, conflictChoices, actorUserId, actorName, nowIso } =
    params;

  if (survivingContactId === mergedContactId) {
    return { ok: false, message: 'امکان ادغام یک مخاطب با خودش وجود ندارد.' };
  }

  const surviving = slice.crmContacts.find((c) => c.id === survivingContactId);
  const merged = slice.crmContacts.find((c) => c.id === mergedContactId);

  if (!surviving || !merged) {
    return { ok: false, message: 'یکی از مخاطبان انتخاب‌شده یافت نشد.' };
  }
  if (surviving.workspaceId !== merged.workspaceId) {
    return { ok: false, message: 'ادغام مخاطبان میان دو فضای کاری متفاوت مجاز نیست.' };
  }
  if (surviving.status === 'merged' || merged.status === 'merged') {
    return { ok: false, message: 'مخاطب قبلاً ادغام شده است.' };
  }

  const conflicts = findContactMergeConflicts(surviving, merged);
  const choiceMap = new Map(conflictChoices.map((c) => [c.field, c.chosenSource]));
  for (const conflict of conflicts) {
    if (!choiceMap.has(conflict.field)) {
      return {
        ok: false,
        message: `برای فیلد متناقض «${conflict.label}» باید سیاست حل تعارض به‌صورت صریح مشخص شود.`,
      };
    }
  }

  const pick = <T,>(field: string, survVal: T, mergedVal: T): T => {
    const isEmpty = (v: unknown) => v === null || v === undefined || String(v).trim() === '';
    if (isEmpty(survVal) && !isEmpty(mergedVal)) return mergedVal;
    if (!isEmpty(survVal) && isEmpty(mergedVal)) return survVal;
    return choiceMap.get(field) === 'merged' ? mergedVal : survVal;
  };

  const mergedEmails = dedupeMethods(surviving.emailAddresses, merged.emailAddresses, normalizeEmail);
  const mergedPhones = dedupeMethods(surviving.phoneNumbers, merged.phoneNumbers, normalizePhone);
  const mergedTags = Array.from(new Set([...surviving.tags, ...merged.tags]));
  const mergedTypes = Array.from(new Set([...surviving.contactTypes, ...merged.contactTypes]));

  const updatedSurviving: CRMContact = {
    ...surviving,
    contactTypes: mergedTypes,
    emailAddresses: mergedEmails,
    phoneNumbers: mergedPhones,
    jobTitle: pick('jobTitle', surviving.jobTitle, merged.jobTitle),
    companyId: pick('companyId', surviving.companyId, merged.companyId),
    ownerUserId: pick('ownerUserId', surviving.ownerUserId, merged.ownerUserId),
    ownerName:
      choiceMap.get('ownerUserId') === 'merged'
        ? merged.ownerName
        : surviving.ownerName ?? merged.ownerName,
    description: pick('description', surviving.description, merged.description),
    sourceCampaignId: surviving.sourceCampaignId ?? merged.sourceCampaignId,
    tags: mergedTags,
    updatedAt: nowIso,
  };

  const updatedMerged: CRMContact = {
    ...merged,
    status: 'merged',
    mergedIntoContactId: surviving.id,
    archivedAt: nowIso,
    updatedAt: nowIso,
  };

  // Repoint all related entities without orphaning any record
  const nextContacts = slice.crmContacts.map((c) =>
    c.id === surviving.id ? updatedSurviving : c.id === merged.id ? updatedMerged : c
  );

  // Deduplicate contact-company relations pointing to same company
  const seenRelCompanies = new Set(
    slice.crmContactCompanyRelations
      .filter((r) => r.contactId === surviving.id)
      .map((r) => `${r.companyId}:${r.relationshipStatus}`)
  );
  const nextRelations = slice.crmContactCompanyRelations
    .map((r) => {
      if (r.contactId !== merged.id) return r;
      const key = `${r.companyId}:${r.relationshipStatus}`;
      if (seenRelCompanies.has(key)) return null;
      seenRelCompanies.add(key);
      return { ...r, contactId: surviving.id, isPrimary: false };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  // Repoint participant links without duplicating same participantId
  const seenParticipants = new Set(
    slice.crmContactParticipantLinks
      .filter((l) => l.contactId === surviving.id)
      .map((l) => l.participantId)
  );
  const nextParticipantLinks = slice.crmContactParticipantLinks
    .map((l) => {
      if (l.contactId !== merged.id) return l;
      if (seenParticipants.has(l.participantId)) return null;
      seenParticipants.add(l.participantId);
      return { ...l, contactId: surviving.id };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const nextLeads = slice.crmLeads.map((l) =>
    l.contactId === merged.id ? { ...l, contactId: surviving.id, updatedAt: nowIso } : l
  );
  const nextOpps = slice.crmOpportunities.map((o) =>
    o.contactId === merged.id ? { ...o, contactId: surviving.id, updatedAt: nowIso } : o
  );
  const nextActivities = slice.crmActivities.map((a) =>
    a.contactId === merged.id ? { ...a, contactId: surviving.id, updatedAt: nowIso } : a
  );
  const nextInteractions = slice.crmInteractions.map((i) =>
    i.contactId === merged.id ? { ...i, contactId: surviving.id } : i
  );
  const nextNotes = slice.crmNotes.map((n) =>
    n.entityType === 'contact' && n.entityId === merged.id
      ? { ...n, entityId: surviving.id, updatedAt: nowIso }
      : n
  );

  // Preserve custom field values for fields not already populated on surviving contact
  const existingSurvivingFields = new Set(
    slice.crmCustomFieldValues
      .filter((v) => v.entityType === 'contact' && v.entityId === surviving.id && v.value !== null)
      .map((v) => v.fieldDefinitionId)
  );
  const nextCustomValues = slice.crmCustomFieldValues
    .map((v) => {
      if (v.entityType === 'contact' && v.entityId === merged.id) {
        if (existingSurvivingFields.has(v.fieldDefinitionId)) return null;
        return { ...v, entityId: surviving.id, updatedAt: nowIso };
      }
      return v;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const auditEvent = {
    id: `crm-aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    workspaceId: surviving.workspaceId,
    actorUserId,
    actorName,
    entityType: 'contact' as const,
    entityId: surviving.id,
    action: 'contact_merged',
    summary: `مخاطب «${merged.displayName}» (${merged.id}) با «${surviving.displayName}» ادغام شد و تمامی سرنخ‌ها، فرصت‌ها، فعالیت‌ها و یادداشت‌ها منتقل شدند.`,
    timestamp: nowIso,
  };

  return {
    ok: true,
    nextSlice: {
      ...slice,
      crmContacts: nextContacts,
      crmContactCompanyRelations: nextRelations,
      crmContactParticipantLinks: nextParticipantLinks,
      crmLeads: nextLeads,
      crmOpportunities: nextOpps,
      crmActivities: nextActivities,
      crmInteractions: nextInteractions,
      crmNotes: nextNotes,
      crmCustomFieldValues: nextCustomValues,
      crmAuditEvents: [auditEvent, ...slice.crmAuditEvents],
    },
  };
}

export function mergeCompaniesPure(params: {
  slice: CRMRepositorySlice;
  survivingCompanyId: string;
  mergedCompanyId: string;
  actorUserId: string;
  actorName: string;
  nowIso: string;
}): { ok: true; nextSlice: CRMRepositorySlice } | { ok: false; message: string } {
  const { slice, survivingCompanyId, mergedCompanyId, actorUserId, actorName, nowIso } = params;
  if (survivingCompanyId === mergedCompanyId) {
    return { ok: false, message: 'امکان ادغام یک شرکت با خودش وجود ندارد.' };
  }
  const surviving = slice.crmCompanies.find((c) => c.id === survivingCompanyId);
  const merged = slice.crmCompanies.find((c) => c.id === mergedCompanyId);
  if (!surviving || !merged) return { ok: false, message: 'شرکت مورد نظر یافت نشد.' };
  if (surviving.workspaceId !== merged.workspaceId) {
    return { ok: false, message: 'ادغام شرکت‌ها میان دو فضای کاری متفاوت مجاز نیست.' };
  }

  const updatedSurviving: CRMCompany = {
    ...surviving,
    website: surviving.website || merged.website,
    industry: surviving.industry || merged.industry,
    legalName: surviving.legalName || merged.legalName,
    location: surviving.location || merged.location,
    tags: Array.from(new Set([...surviving.tags, ...merged.tags])),
    updatedAt: nowIso,
  };

  const nextCompanies = slice.crmCompanies.map((c) =>
    c.id === surviving.id
      ? updatedSurviving
      : c.id === merged.id
        ? { ...c, status: 'merged' as const, mergedIntoCompanyId: surviving.id, archivedAt: nowIso, updatedAt: nowIso }
        : c
  );

  const nextContacts = slice.crmContacts.map((c) =>
    c.companyId === merged.id ? { ...c, companyId: surviving.id, updatedAt: nowIso } : c
  );
  const nextRelations = slice.crmContactCompanyRelations.map((r) =>
    r.companyId === merged.id ? { ...r, companyId: surviving.id } : r
  );
  const nextLeads = slice.crmLeads.map((l) =>
    l.companyId === merged.id ? { ...l, companyId: surviving.id, updatedAt: nowIso } : l
  );
  const nextOpps = slice.crmOpportunities.map((o) =>
    o.companyId === merged.id ? { ...o, companyId: surviving.id, updatedAt: nowIso } : o
  );
  const nextActivities = slice.crmActivities.map((a) =>
    a.companyId === merged.id ? { ...a, companyId: surviving.id, updatedAt: nowIso } : a
  );
  const nextInteractions = slice.crmInteractions.map((i) =>
    i.companyId === merged.id ? { ...i, companyId: surviving.id } : i
  );
  const nextNotes = slice.crmNotes.map((n) =>
    n.entityType === 'company' && n.entityId === merged.id
      ? { ...n, entityId: surviving.id, updatedAt: nowIso }
      : n
  );

  const auditEvent = {
    id: `crm-aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    workspaceId: surviving.workspaceId,
    actorUserId,
    actorName,
    entityType: 'company' as const,
    entityId: surviving.id,
    action: 'company_merged',
    summary: `شرکت «${merged.name}» با «${surviving.name}» ادغام شد و تمام روابط مخاطبان، سرنخ‌ها و فرصت‌ها منتقل گردید.`,
    timestamp: nowIso,
  };

  return {
    ok: true,
    nextSlice: {
      ...slice,
      crmCompanies: nextCompanies,
      crmContacts: nextContacts,
      crmContactCompanyRelations: nextRelations,
      crmLeads: nextLeads,
      crmOpportunities: nextOpps,
      crmActivities: nextActivities,
      crmInteractions: nextInteractions,
      crmNotes: nextNotes,
      crmAuditEvents: [auditEvent, ...slice.crmAuditEvents],
    },
  };
}

/* ==================== Form Submission → CRM Lead & Contact Capture (Section 15) ==================== */

export function processFormSubmissionToCrm(params: {
  slice: CRMRepositorySlice;
  mapping: CRMFormMapping;
  submission: FormSubmission;
  actorUserId: string;
  actorName: string;
  campaignIdOverride?: string | null;
  nowIso: string;
}):
  | {
      ok: true;
      nextSlice: CRMRepositorySlice;
      contactId: string;
      leadId: string | null;
      skippedDuplicateLead: boolean;
    }
  | { ok: false; message: string } {
  const { slice, mapping, submission, actorUserId, actorName, campaignIdOverride, nowIso } = params;

  if (!mapping.enabled) {
    return { ok: false, message: 'نگاشت فرم به CRM غیرفعال است.' };
  }
  if (mapping.workspaceId !== submission.workspaceId) {
    return { ok: false, message: 'فضای کاری پاسخ فرم با فضای کاری نگاشت CRM مطابقت ندارد.' };
  }
  if (mapping.formId !== submission.formId) {
    return { ok: false, message: 'شناسه فرم با نگاشت انتخاب‌شده منطبق نیست.' };
  }
  if (submission.status === 'withdrawn') {
    return { ok: false, message: 'پاسخ فرم انصراف‌داده قابل تبدیل به رکورد CRM نیست.' };
  }

  // Step 3: Check explicit consent requirement if configured
  if (mapping.requireConsentFieldId) {
    const consentVal = submission.answers[mapping.requireConsentFieldId];
    const consentRecordAccepted = submission.consentRecords?.some(
      (cr) => cr.fieldId === mapping.requireConsentFieldId && cr.accepted
    );
    if (
      consentVal !== true &&
      consentVal !== 'true' &&
      consentVal !== 'بله' &&
      !consentRecordAccepted
    ) {
      return {
        ok: false,
        message: 'رضایت لازم در فیلد تعهد/رضایت فرم تأیید نشده است؛ ثبت در CRM انجام نشد.',
      };
    }
  }

  // Step 4: Idempotency check — repeated processing of same submission must NEVER duplicate a Lead
  const existingLeadForSub = slice.crmLeads.find(
    (l) => l.workspaceId === mapping.workspaceId && l.sourceFormSubmissionId === submission.id
  );
  if (existingLeadForSub) {
    return {
      ok: true,
      nextSlice: slice,
      contactId: existingLeadForSub.contactId ?? '',
      leadId: existingLeadForSub.id,
      skippedDuplicateLead: true,
    };
  }

  const getStr = (fieldId?: string) => {
    if (!fieldId) return '';
    const v = submission.answers[fieldId];
    return typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '';
  };

  const fullNameRaw = getStr(mapping.contactFieldMap.fullNameFieldId);
  let firstName = getStr(mapping.contactFieldMap.firstNameFieldId);
  let lastName = getStr(mapping.contactFieldMap.lastNameFieldId);
  if (!firstName && fullNameRaw) {
    const parts = fullNameRaw.split(/\s+/);
    firstName = parts[0] ?? 'مخاطب';
    lastName = parts.slice(1).join(' ') || 'فرم';
  }
  const displayName = `${firstName} ${lastName}`.trim() || 'مخاطب دریافتی از فرم';
  const emailRaw = getStr(mapping.contactFieldMap.emailFieldId);
  const phoneRaw = getStr(mapping.contactFieldMap.phoneFieldId);
  const jobTitleRaw = getStr(mapping.contactFieldMap.jobTitleFieldId);

  const normEmail = normalizeEmail(emailRaw);
  const normPhone = normalizePhone(phoneRaw);

  // Match existing Contact inside same Workspace
  const matchedContact =
    mapping.duplicatePolicy !== 'create_new'
      ? slice.crmContacts.find(
          (c) =>
            c.workspaceId === mapping.workspaceId &&
            c.status === 'active' &&
            ((normEmail && c.emailAddresses.some((e) => normalizeEmail(e.value) === normEmail)) ||
              (normPhone && c.phoneNumbers.some((p) => normalizePhone(p.value) === normPhone)))
        )
      : undefined;

  const effectiveCampaignId = campaignIdOverride ?? mapping.defaultCampaignId ?? null;
  let nextContacts = [...slice.crmContacts];
  let contactId: string;

  if (matchedContact) {
    contactId = matchedContact.id;
    if (mapping.duplicatePolicy === 'match_update') {
      const nextEmails = normEmail
        ? dedupeMethods(
            matchedContact.emailAddresses,
            [{ id: `em-${Date.now()}`, label: 'فرم', value: emailRaw, isPrimary: false }],
            normalizeEmail
          )
        : matchedContact.emailAddresses;
      const nextPhones = normPhone
        ? dedupeMethods(
            matchedContact.phoneNumbers,
            [{ id: `ph-${Date.now()}`, label: 'فرم', value: phoneRaw, isPrimary: false }],
            normalizePhone
          )
        : matchedContact.phoneNumbers;

      nextContacts = nextContacts.map((c) =>
        c.id === matchedContact.id
          ? {
              ...c,
              emailAddresses: nextEmails,
              phoneNumbers: nextPhones,
              jobTitle: c.jobTitle || jobTitleRaw,
              sourceCampaignId: c.sourceCampaignId ?? effectiveCampaignId,
              updatedAt: nowIso,
            }
          : c
      );
    }
  } else {
    contactId = `crm-ct-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newContact: CRMContact = {
      id: contactId,
      workspaceId: mapping.workspaceId,
      firstName: firstName || displayName,
      lastName,
      displayName,
      contactType: 'prospect',
      contactTypes: ['prospect'],
      emailAddresses: emailRaw
        ? [{ id: `em-${Date.now()}`, label: 'اصلی', value: emailRaw, isPrimary: true }]
        : [],
      phoneNumbers: phoneRaw
        ? [{ id: `ph-${Date.now()}`, label: 'اصلی', value: phoneRaw, isPrimary: true }]
        : [],
      companyId: null,
      jobTitle: jobTitleRaw,
      ownerUserId: actorUserId,
      ownerName: actorName,
      status: 'active',
      source: 'form_submission',
      sourceReferenceId: submission.id,
      sourceCampaignId: effectiveCampaignId,
      tags: ['ورودی فرم'],
      description: `ایجادشده از نگاشت فرم (${mapping.businessPurpose})`,
      createdByUserId: actorUserId,
      createdAt: nowIso,
      updatedAt: nowIso,
      archivedAt: null,
    };
    nextContacts = [newContact, ...nextContacts];
  }

  let nextLeads = [...slice.crmLeads];
  let createdLeadId: string | null = null;

  if (mapping.createLead) {
    createdLeadId = `crm-ld-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const expectedRaw = getStr(mapping.leadFieldMap.expectedValueFieldId);
    const parsedVal = expectedRaw ? Number.parseInt(normalizeDigits(expectedRaw), 10) : NaN;
    const descFromForm = getStr(mapping.leadFieldMap.descriptionFieldId);

    const newLead: CRMLead = {
      id: createdLeadId,
      workspaceId: mapping.workspaceId,
      title: `${mapping.leadFieldMap.titlePrefix} — ${displayName}`,
      contactId,
      companyId: matchedContact?.companyId ?? null,
      sourceType: 'form_submission',
      sourceId: submission.formId,
      sourceFormSubmissionId: submission.id,
      campaignId: effectiveCampaignId,
      assignedUserId: actorUserId,
      assignedUserName: actorName,
      status: 'new',
      qualification: {
        interest: descFromForm || 'درخواست ثبت‌شده از طریق فرم',
        need: '',
        budgetRange: '',
        expectedTimeframe: '',
        decisionMakerStatus: 'unknown',
        relevantProductOrService: '',
        score: 40,
        result: 'needs_more_info',
        notes: `پاسخ مرجع فرم: ${submission.id}`,
        evaluatedAt: null,
      },
      priority: 'medium',
      expectedValueToman: Number.isFinite(parsedVal) && parsedVal >= 0 ? parsedVal : null,
      convertedOpportunityId: null,
      description: descFromForm || `سرنخ ایجادشده از پاسخ فرم ${submission.id}`,
      createdAt: nowIso,
      updatedAt: nowIso,
      qualifiedAt: null,
      closedAt: null,
    };
    nextLeads = [newLead, ...nextLeads];
  }

  // Record Form Submission interaction
  const interaction: CRMInteraction = {
    id: `crm-int-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    workspaceId: mapping.workspaceId,
    contactId,
    companyId: matchedContact?.companyId ?? null,
    interactionType: 'form_submission',
    communicationMode: 'verified_imported',
    sourceType: 'form_submission',
    sourceId: submission.id,
    summary: `ثبت پاسخ فرم (${submission.formId}) و همگام‌سازی صریح با CRM (${mapping.businessPurpose})`,
    occurredAt: submission.submittedAt,
    recordedByUserId: actorUserId,
    recordedByName: actorName,
  };

  const auditEvent = {
    id: `crm-aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    workspaceId: mapping.workspaceId,
    actorUserId,
    actorName,
    entityType: (createdLeadId ? 'lead' : 'contact') as 'lead' | 'contact',
    entityId: createdLeadId ?? contactId,
    action: 'form_submission_captured',
    summary: `پاسخ فرم ${submission.id} به مخاطب ${displayName}${createdLeadId ? ' و سرنخ جدید' : ''} نگاشت شد.`,
    timestamp: nowIso,
  };

  return {
    ok: true,
    nextSlice: {
      ...slice,
      crmContacts: nextContacts,
      crmLeads: nextLeads,
      crmInteractions: [interaction, ...slice.crmInteractions],
      crmAuditEvents: [auditEvent, ...slice.crmAuditEvents],
    },
    contactId,
    leadId: createdLeadId,
    skippedDuplicateLead: false,
  };
}

/* ==================== Lead Qualification & Conversion (Sections 6–7) ==================== */

export function convertLeadToOpportunityPure(params: {
  slice: CRMRepositorySlice;
  leadId: string;
  pipelineId: string;
  stageId: string;
  opportunityTitle: string;
  expectedValueToman: number;
  expectedCloseDate: string | null;
  actorUserId: string;
  actorName: string;
  nowIso: string;
}):
  | { ok: true; nextSlice: CRMRepositorySlice; opportunityId: string }
  | { ok: false; message: string } {
  const {
    slice,
    leadId,
    pipelineId,
    stageId,
    opportunityTitle,
    expectedValueToman,
    expectedCloseDate,
    actorUserId,
    actorName,
    nowIso,
  } = params;

  const lead = slice.crmLeads.find((l) => l.id === leadId);
  if (!lead) return { ok: false, message: 'سرنخ مورد نظر یافت نشد.' };

  // Prevent duplicate Opportunity creation on repeated conversion
  if (lead.status === 'converted' || lead.convertedOpportunityId) {
    return {
      ok: false,
      message: 'این سرنخ قبلاً به فرصت فروش تبدیل شده است؛ امکان ایجاد فرصت تکراری وجود ندارد.',
    };
  }
  if (lead.status !== 'qualified' && lead.qualification.result !== 'qualified') {
    return {
      ok: false,
      message: 'پیش از تبدیل سرنخ به فرصت، باید وضعیت صلاحیت‌سنجی آن به «واجد شرایط (Qualified)» تغییر یابد.',
    };
  }

  const pipeline = slice.crmPipelines.find(
    (p) => p.id === pipelineId && p.workspaceId === lead.workspaceId && p.status === 'active'
  );
  if (!pipeline) return { ok: false, message: 'پایپ‌لاین انتخاب‌شده معتبر یا فعال نیست.' };

  const stage = slice.crmPipelineStages.find(
    (s) => s.id === stageId && s.pipelineId === pipeline.id && !s.isTerminal
  );
  if (!stage) {
    return {
      ok: false,
      message: 'مرحله شروع فرصت باید یک مرحله فعال (غیرنهایی) در پایپ‌لاین انتخاب‌شده باشد.',
    };
  }

  const safeValue = Math.max(0, Math.round(expectedValueToman));
  const oppId = `crm-opp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  // Newly converted Opportunity is ALWAYS 'open' (never automatically marked Won)
  const newOpp: CRMOpportunity = {
    id: oppId,
    workspaceId: lead.workspaceId,
    title: opportunityTitle.trim() || lead.title,
    pipelineId: pipeline.id,
    stageId: stage.id,
    contactId: lead.contactId,
    companyId: lead.companyId,
    originatingLeadId: lead.id,
    sourceCampaignId: lead.campaignId,
    ownerUserId: lead.assignedUserId ?? actorUserId,
    ownerName: lead.assignedUserName ?? actorName,
    expectedValueToman: safeValue,
    probabilityPercent: stage.defaultProbabilityPercent,
    expectedCloseDate,
    status: 'open',
    lostReason: null,
    description: lead.description,
    createdAt: nowIso,
    updatedAt: nowIso,
    closedAt: null,
  };

  const nextLeads = slice.crmLeads.map((l) =>
    l.id === lead.id
      ? {
          ...l,
          status: 'converted' as const,
          convertedOpportunityId: oppId,
          closedAt: nowIso,
          updatedAt: nowIso,
        }
      : l
  );

  const stageHistory = {
    id: `crm-sh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    workspaceId: lead.workspaceId,
    opportunityId: oppId,
    fromStageId: null,
    toStageId: stage.id,
    fromStageName: null,
    toStageName: stage.name,
    changedByUserId: actorUserId,
    changedByName: actorName,
    changedAt: nowIso,
    note: `ایجاد از تبدیل سرنخ ${lead.id}`,
  };

  const auditEvent = {
    id: `crm-aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    workspaceId: lead.workspaceId,
    actorUserId,
    actorName,
    entityType: 'lead' as const,
    entityId: lead.id,
    action: 'lead_converted',
    summary: `سرنخ «${lead.title}» با حفظ منبع و انتساب به فرصت «${newOpp.title}» تبدیل شد.`,
    timestamp: nowIso,
  };

  return {
    ok: true,
    nextSlice: {
      ...slice,
      crmLeads: nextLeads,
      crmOpportunities: [newOpp, ...slice.crmOpportunities],
      crmStageHistories: [stageHistory, ...slice.crmStageHistories],
      crmAuditEvents: [auditEvent, ...slice.crmAuditEvents],
    },
    opportunityId: oppId,
  };
}

/* ==================== Pipeline Archive Guard & Custom Field Safety ==================== */

export function canArchivePipeline(
  pipelineId: string,
  opportunities: CRMOpportunity[]
): { ok: true } | { ok: false; message: string; activeCount: number } {
  const activeOpps = opportunities.filter((o) => o.pipelineId === pipelineId && o.status === 'open');
  if (activeOpps.length > 0) {
    return {
      ok: false,
      activeCount: activeOpps.length,
      message: `این پایپ‌لاین دارای ${activeOpps.length} فرصت باز است؛ پیش از بایگانی باید فرصت‌های فعال منتقل یا تعیین تکلیف شوند.`,
    };
  }
  return { ok: true };
}

export function canChangeCustomFieldType(
  definition: CRMCustomFieldDefinition,
  nextType: CRMCustomFieldType,
  values: CRMCustomFieldValue[]
): { ok: true } | { ok: false; message: string } {
  if (definition.fieldType === nextType) return { ok: true };
  const hasStoredValues = values.some(
    (v) => v.fieldDefinitionId === definition.id && v.value !== null && String(v.value).trim() !== ''
  );
  if (hasStoredValues) {
    return {
      ok: false,
      message:
        'برای این فیلد سفارشی مقادیر تاریخی ثبت شده است؛ تغییر مستقیم نوع فیلد برای جلوگیری از تفسیر نادرست داده‌ها مسدود است.',
    };
  }
  return { ok: true };
}

/* ==================== Anonymous Survey Privacy Guard (Section 20) ==================== */

export function canLinkSurveyResponseToCrmContact(
  survey: SurveyDefinition,
  response: SurveyResponseRecord
): { ok: true } | { ok: false; message: string } {
  if (survey.anonymous || Boolean(response.anonymousDedupeKey) || !response.participantId) {
    return {
      ok: false,
      message:
        'پاسخ‌های نظرسنجی ناشناس هرگز نباید به مخاطبان قابل شناسایی در CRM متصل شوند.',
    };
  }
  return { ok: true };
}

/* ==================== Dynamic CRM Segments Evaluator (Section 14) ==================== */

export function evaluateCrmSegmentContacts(params: {
  segment: CRMSegment;
  workspaceId: string;
  contacts: CRMContact[];
  leads: CRMLead[];
  opportunities: CRMOpportunity[];
  interactions: CRMInteraction[];
  participantLinks: CRMRepositorySlice['crmContactParticipantLinks'];
  registrations: RegistrationRecord[];
  events: EventRecord[];
}): CRMContact[] {
  const {
    segment,
    workspaceId,
    contacts,
    leads,
    opportunities,
    interactions,
    participantLinks,
    registrations,
    events,
  } = params;

  const activeWsContacts = contacts.filter(
    (c) => c.workspaceId === workspaceId && c.status === 'active'
  );

  if (segment.segmentType === 'static') {
    const allowed = new Set(segment.staticContactIds);
    return activeWsContacts.filter((c) => allowed.has(c.id));
  }

  if (segment.rules.length === 0) return activeWsContacts;

  return activeWsContacts.filter((contact) => {
    const contactLeads = leads.filter((l) => l.workspaceId === workspaceId && l.contactId === contact.id);
    const contactOpps = opportunities.filter(
      (o) => o.workspaceId === workspaceId && o.contactId === contact.id
    );
    const contactInteractions = interactions.filter(
      (i) => i.workspaceId === workspaceId && i.contactId === contact.id
    );
    const linkedParticipantIds = new Set(
      participantLinks
        .filter((l) => l.workspaceId === workspaceId && l.contactId === contact.id)
        .map((l) => l.participantId)
    );
    const contactRegs = registrations.filter(
      (r) => r.workspaceId === workspaceId && linkedParticipantIds.has(r.participantId)
    );

    const ruleMatches = segment.rules.map((rule) => {
      switch (rule.field) {
        case 'contactType':
          return contact.contactTypes.includes(rule.value as CRMContact['contactType']);
        case 'tag':
          return contact.tags.some((t) => normalizeTextKey(t) === normalizeTextKey(rule.value));
        case 'companyId':
          return contact.companyId === rule.value;
        case 'leadStatus':
          return contactLeads.some((l) => l.status === rule.value);
        case 'opportunityStageId':
          return contactOpps.some((o) => o.stageId === rule.value);
        case 'ownerUserId':
          return contact.ownerUserId === rule.value;
        case 'lastInteractionAfter':
          return contactInteractions.some((i) => i.occurredAt >= rule.value);
        case 'campaignId':
          return (
            contact.sourceCampaignId === rule.value ||
            contactLeads.some((l) => l.campaignId === rule.value) ||
            contactOpps.some((o) => o.sourceCampaignId === rule.value)
          );
        case 'eventId': {
          const ev = events.find((e) => e.id === rule.value && e.workspaceId === workspaceId);
          if (!ev) return false;
          return contactRegs.some((r) => r.targetType === 'event' && r.targetId === ev.id);
        }
        case 'registrationStatus':
          return contactRegs.some((r) => r.status === rule.value);
        default:
          return false;
      }
    });

    return segment.ruleCombinator === 'and'
      ? ruleMatches.every(Boolean)
      : ruleMatches.some(Boolean);
  });
}

/* ==================== Sales Forecasting & CRM Reporting (Sections 25–26) ==================== */

export function computeCrmForecastAndReports(params: {
  workspaceId: string;
  contacts: CRMContact[];
  leads: CRMLead[];
  opportunities: CRMOpportunity[];
  pipelines: CRMPipeline[];
  stages: CRMPipelineStage[];
  activities: CRMActivity[];
  campaigns: Campaign[];
  participantLinks: CRMRepositorySlice['crmContactParticipantLinks'];
  registrations: RegistrationRecord[];
  events: EventRecord[];
  referenceDateIso: string;
}): CRMSalesForecastReport {
  const {
    workspaceId,
    contacts,
    leads,
    opportunities,
    pipelines,
    stages,
    activities,
    campaigns,
    participantLinks,
    registrations,
    events,
    referenceDateIso,
  } = params;

  const wsContacts = contacts.filter((c) => c.workspaceId === workspaceId && c.status !== 'merged');
  const wsLeads = leads.filter((l) => l.workspaceId === workspaceId);
  const wsOpps = opportunities.filter((o) => o.workspaceId === workspaceId);
  const wsPipelines = pipelines.filter((p) => p.workspaceId === workspaceId);
  const wsActivities = activities.filter((a) => a.workspaceId === workspaceId);
  const wsCampaigns = campaigns.filter((c) => c.workspaceId === workspaceId);

  // Strictly exclude won, lost, cancelled from open pipeline totals
  const openOpps = wsOpps.filter((o) => o.status === 'open');
  const wonOpps = wsOpps.filter((o) => o.status === 'won');
  const lostOpps = wsOpps.filter((o) => o.status === 'lost');
  const cancelledOpps = wsOpps.filter((o) => o.status === 'cancelled');

  const openPipelineValueToman = openOpps.reduce((sum, o) => sum + Math.round(o.expectedValueToman), 0);
  const weightedPipelineValueToman = openOpps.reduce(
    (sum, o) => sum + computeWeightedValueToman(o.expectedValueToman, o.probabilityPercent),
    0
  );
  const wonValueToman = wonOpps.reduce((sum, o) => sum + Math.round(o.expectedValueToman), 0);
  const lostValueToman = lostOpps.reduce((sum, o) => sum + Math.round(o.expectedValueToman), 0);

  // Zero-denominator discipline: null (N/A) instead of fabricating 0% or NaN
  const convertedLeadsCount = wsLeads.filter((l) => l.status === 'converted').length;
  const leadConversionRatePercent =
    wsLeads.length > 0 ? Math.round((convertedLeadsCount / wsLeads.length) * 100) : null;

  const closedDecidedCount = wonOpps.length + lostOpps.length;
  const opportunityWinRatePercent =
    closedDecidedCount > 0 ? Math.round((wonOpps.length / closedDecidedCount) * 100) : null;

  const averageOpenDealValueToman =
    openOpps.length > 0 ? Math.round(openPipelineValueToman / openOpps.length) : null;
  const averageWonDealValueToman =
    wonOpps.length > 0 ? Math.round(wonValueToman / wonOpps.length) : null;

  const overdueActivitiesCount = wsActivities.filter((a) =>
    isActivityOverdue(a, referenceDateIso)
  ).length;

  // Expected close-period totals (YYYY-MM) for Open opportunities
  const periodMap = new Map<string, { openValueToman: number; weightedValueToman: number; count: number }>();
  for (const opp of openOpps) {
    const period = opp.expectedCloseDate ? opp.expectedCloseDate.slice(0, 7) : 'نامشخص';
    const cur = periodMap.get(period) ?? { openValueToman: 0, weightedValueToman: 0, count: 0 };
    cur.openValueToman += Math.round(opp.expectedValueToman);
    cur.weightedValueToman += computeWeightedValueToman(opp.expectedValueToman, opp.probabilityPercent);
    cur.count += 1;
    periodMap.set(period, cur);
  }
  const closePeriodTotals = [...periodMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, val]) => ({ period, ...val }));

  // Leads by Source & Status
  const sourceCounts = new Map<string, number>();
  const statusCounts = new Map<CRMLead['status'], number>();
  for (const l of wsLeads) {
    sourceCounts.set(l.sourceType, (sourceCounts.get(l.sourceType) ?? 0) + 1);
    statusCounts.set(l.status, (statusCounts.get(l.status) ?? 0) + 1);
  }

  // Opportunities by Pipeline
  const opportunitiesByPipeline = wsPipelines.map((p) => {
    const pOpen = openOpps.filter((o) => o.pipelineId === p.id);
    const pWon = wonOpps.filter((o) => o.pipelineId === p.id);
    return {
      pipelineId: p.id,
      pipelineName: p.name,
      openCount: pOpen.length,
      openValueToman: pOpen.reduce((s, o) => s + Math.round(o.expectedValueToman), 0),
      weightedValueToman: pOpen.reduce(
        (s, o) => s + computeWeightedValueToman(o.expectedValueToman, o.probabilityPercent),
        0
      ),
      wonValueToman: pWon.reduce((s, o) => s + Math.round(o.expectedValueToman), 0),
    };
  });

  // Opportunities by Stage
  const wsPipelineIds = new Set(wsPipelines.map((p) => p.id));
  const opportunitiesByStage = stages
    .filter((s) => wsPipelineIds.has(s.pipelineId))
    .sort((a, b) => a.position - b.position)
    .map((stage) => {
      const stageOpps = wsOpps.filter((o) => o.stageId === stage.id);
      return {
        stageId: stage.id,
        stageName: stage.name,
        pipelineId: stage.pipelineId,
        count: stageOpps.length,
        valueToman: stageOpps.reduce((s, o) => s + Math.round(o.expectedValueToman), 0),
      };
    });

  // Activities by Owner
  const ownerMap = new Map<string, { total: number; completed: number; overdue: number }>();
  for (const act of wsActivities) {
    const key = act.assignedUserName || 'تخصیص‌نیافته';
    const cur = ownerMap.get(key) ?? { total: 0, completed: 0, overdue: 0 };
    cur.total += 1;
    if (act.status === 'completed') cur.completed += 1;
    if (isActivityOverdue(act, referenceDateIso)) cur.overdue += 1;
    ownerMap.set(key, cur);
  }

  // Campaign Attribution (deduplicated per campaignId so one Opportunity/Lead is never double counted)
  const campaignAttribution = wsCampaigns.map((cmp) => {
    const cmpContactIds = new Set<string>();
    const cmpLeadIds = new Set<string>();
    const cmpOppIds = new Set<string>();

    wsContacts
      .filter((c) => c.sourceCampaignId === cmp.id)
      .forEach((c) => cmpContactIds.add(c.id));

    wsLeads
      .filter((l) => l.campaignId === cmp.id)
      .forEach((l) => {
        cmpLeadIds.add(l.id);
        if (l.contactId) cmpContactIds.add(l.contactId);
      });

    wsOpps
      .filter((o) => o.sourceCampaignId === cmp.id)
      .forEach((o) => {
        cmpOppIds.add(o.id);
        if (o.contactId) cmpContactIds.add(o.contactId);
      });

    const cmpWonValue = wsOpps
      .filter((o) => cmpOppIds.has(o.id) && o.status === 'won')
      .reduce((s, o) => s + Math.round(o.expectedValueToman), 0);

    return {
      campaignId: cmp.id,
      campaignName: cmp.name,
      uniqueContactsCount: cmpContactIds.size,
      uniqueLeadsCount: cmpLeadIds.size,
      uniqueOpportunitiesCount: cmpOppIds.size,
      wonValueToman: cmpWonValue,
    };
  });

  // Contacts created over time (YYYY-MM)
  const monthMap = new Map<string, number>();
  for (const c of wsContacts) {
    const month = c.createdAt.slice(0, 7);
    monthMap.set(month, (monthMap.get(month) ?? 0) + 1);
  }

  // Event-sourced contacts (either source === 'event' or linked to a Participant registered in an Event)
  const wsEventIds = new Set(events.filter((e) => e.workspaceId === workspaceId).map((e) => e.id));
  const eventParticipantIds = new Set(
    registrations
      .filter(
        (r) => r.workspaceId === workspaceId && r.targetType === 'event' && wsEventIds.has(r.targetId)
      )
      .map((r) => r.participantId)
  );
  const eventLinkedContactIds = new Set(
    participantLinks
      .filter((l) => l.workspaceId === workspaceId && eventParticipantIds.has(l.participantId))
      .map((l) => l.contactId)
  );
  const eventSourcedContactsCount = wsContacts.filter(
    (c) =>
      c.source === 'event' ||
      c.contactTypes.includes('event_participant') ||
      eventLinkedContactIds.has(c.id)
  ).length;

  return {
    openPipelineCount: openOpps.length,
    openPipelineValueToman,
    weightedPipelineValueToman,
    wonCount: wonOpps.length,
    wonValueToman,
    lostCount: lostOpps.length,
    lostValueToman,
    cancelledCount: cancelledOpps.length,
    leadConversionRatePercent,
    opportunityWinRatePercent,
    averageOpenDealValueToman,
    averageWonDealValueToman,
    overdueActivitiesCount,
    closePeriodTotals,
    leadsBySource: [...sourceCounts.entries()].map(([sourceType, count]) => ({ sourceType, count })),
    leadsByStatus: [...statusCounts.entries()].map(([status, count]) => ({ status, count })),
    opportunitiesByPipeline,
    opportunitiesByStage,
    activitiesByOwner: [...ownerMap.entries()].map(([ownerName, stat]) => ({ ownerName, ...stat })),
    campaignAttribution,
    contactsOverTime: [...monthMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count })),
    eventSourcedContactsCount,
  };
}

/* ==================== Structured Demo Import Validation & Preview (Section 27) ==================== */

const FORBIDDEN_IMPORT_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'accesstoken',
  'role',
  'membership',
  'permissions',
  'auth',
  'secret',
]);

export interface CRMImportPreviewRow {
  rowIndex: number;
  status: 'ready' | 'duplicate' | 'rejected';
  reason?: string;
  normalizedRecord?: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    jobTitle: string;
    companyName?: string;
  };
  duplicateContactId?: string;
}

export interface CRMImportPreviewResult {
  ok: boolean;
  error?: string;
  rows: CRMImportPreviewRow[];
  readyCount: number;
  duplicateCount: number;
  rejectedCount: number;
}

export function previewCrmContactsImport(params: {
  rawJsonOrCsv: string;
  workspaceId: string;
  existingContacts: CRMContact[];
  maxBytes?: number;
}): CRMImportPreviewResult {
  const { rawJsonOrCsv, workspaceId, existingContacts, maxBytes = 200_000 } = params;
  if (!rawJsonOrCsv.trim()) {
    return {
      ok: false,
      error: 'محتوای ورودی خالی است.',
      rows: [],
      readyCount: 0,
      duplicateCount: 0,
      rejectedCount: 0,
    };
  }
  if (rawJsonOrCsv.length > maxBytes) {
    return {
      ok: false,
      error: 'حجم فایل ورودی بیش از سقف مجاز (۲۰۰ کیلوبایت) است.',
      rows: [],
      readyCount: 0,
      duplicateCount: 0,
      rejectedCount: 0,
    };
  }

  let parsedRows: Array<Record<string, unknown>> = [];
  const trimmed = rawJsonOrCsv.trim();

  if (trimmed.startsWith('[')) {
    try {
      const json = JSON.parse(trimmed);
      if (!Array.isArray(json)) {
        return {
          ok: false,
          error: 'ساختار JSON باید آرایه‌ای از رکوردها باشد.',
          rows: [],
          readyCount: 0,
          duplicateCount: 0,
          rejectedCount: 0,
        };
      }
      parsedRows = json.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'));
    } catch {
      return {
        ok: false,
        error: 'ساختار JSON نامعتبر است.',
        rows: [],
        readyCount: 0,
        duplicateCount: 0,
        rejectedCount: 0,
      };
    }
  } else {
    // Simple RFC-like CSV parser (header line + comma-separated rows)
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return {
        ok: false,
        error: 'فرمت CSV باید شامل سطر سرستون و حداقل یک سطر داده باشد.',
        rows: [],
        readyCount: 0,
        duplicateCount: 0,
        rejectedCount: 0,
      };
    }
    const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
    for (let i = 1; i < lines.length; i += 1) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const obj: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] ?? '';
      });
      parsedRows.push(obj);
    }
  }

  // Reject any forbidden authentication/password/membership keys
  for (const row of parsedRows) {
    for (const k of Object.keys(row)) {
      if (FORBIDDEN_IMPORT_KEYS.has(k.toLowerCase().replace(/[\s_-]/g, ''))) {
        return {
          ok: false,
          error: `ورود فیلدهای حساس احراز هویت یا عضویت («${k}») از طریق ورود داده CRM مجاز نیست.`,
          rows: [],
          readyCount: 0,
          duplicateCount: 0,
          rejectedCount: 0,
        };
      }
    }
  }

  const wsContacts = existingContacts.filter(
    (c) => c.workspaceId === workspaceId && c.status === 'active'
  );

  const previewRows: CRMImportPreviewRow[] = parsedRows.map((row, idx) => {
    const firstName = String(row.firstName ?? row.first_name ?? row['نام'] ?? '').trim();
    const lastName = String(row.lastName ?? row.last_name ?? row['نام خانوادگی'] ?? '').trim();
    const email = String(row.email ?? row['ایمیل'] ?? '').trim();
    const phone = String(row.phone ?? row['تلفن'] ?? '').trim();
    const jobTitle = String(row.jobTitle ?? row.job_title ?? row['سمت'] ?? '').trim();
    const companyName = String(row.companyName ?? row.company ?? row['شرکت'] ?? '').trim();

    if (!firstName && !lastName) {
      return {
        rowIndex: idx + 1,
        status: 'rejected',
        reason: 'نام یا نام خانوادگی الزامی است.',
      };
    }
    if (email && !email.includes('@')) {
      return {
        rowIndex: idx + 1,
        status: 'rejected',
        reason: `قالب ایمیل نامعتبر است (${email}).`,
      };
    }

    const normEmail = normalizeEmail(email);
    const normPhone = normalizePhone(phone);
    const duplicate = wsContacts.find(
      (c) =>
        (normEmail && c.emailAddresses.some((e) => normalizeEmail(e.value) === normEmail)) ||
        (normPhone && c.phoneNumbers.some((p) => normalizePhone(p.value) === normPhone))
    );

    if (duplicate) {
      return {
        rowIndex: idx + 1,
        status: 'duplicate',
        reason: `مشابه با مخاطب موجود «${duplicate.displayName}»`,
        duplicateContactId: duplicate.id,
        normalizedRecord: { firstName, lastName, email, phone, jobTitle, companyName },
      };
    }

    return {
      rowIndex: idx + 1,
      status: 'ready',
      normalizedRecord: { firstName, lastName, email, phone, jobTitle, companyName },
    };
  });

  return {
    ok: true,
    rows: previewRows,
    readyCount: previewRows.filter((r) => r.status === 'ready').length,
    duplicateCount: previewRows.filter((r) => r.status === 'duplicate').length,
    rejectedCount: previewRows.filter((r) => r.status === 'rejected').length,
  };
}

/* ==================== Cross-Module Contact Context Helper ==================== */

export function getParticipantContextForContact(params: {
  contactId: string;
  workspaceId: string;
  participantLinks: CRMRepositorySlice['crmContactParticipantLinks'];
  participants: Participant[];
  registrations: RegistrationRecord[];
  events: EventRecord[];
  surveys: SurveyDefinition[];
  surveyResponses: SurveyResponseRecord[];
}) {
  const {
    contactId,
    workspaceId,
    participantLinks,
    participants,
    registrations,
    events,
    surveys,
    surveyResponses,
  } = params;

  const links = participantLinks.filter(
    (l) => l.workspaceId === workspaceId && l.contactId === contactId
  );
  const participantIds = new Set(links.map((l) => l.participantId));
  const linkedParticipants = participants.filter((p) => participantIds.has(p.id));

  // Only metadata/status references — never exposing raw private form answers
  const relatedRegistrations = registrations.filter(
    (r) => r.workspaceId === workspaceId && participantIds.has(r.participantId)
  );
  const relatedEvents = events.filter(
    (e) =>
      e.workspaceId === workspaceId &&
      relatedRegistrations.some((r) => r.targetType === 'event' && r.targetId === e.id)
  );

  // Strictly EXCLUDE anonymous survey responses (Section 20)
  const identifiedSurveyResponses = surveyResponses.filter((resp) => {
    if (
      resp.workspaceId !== workspaceId ||
      Boolean(resp.anonymousDedupeKey) ||
      !resp.participantId
    ) {
      return false;
    }
    if (!participantIds.has(resp.participantId)) return false;
    const survey = surveys.find((s) => s.id === resp.surveyId);
    return Boolean(survey && !survey.anonymous);
  });

  return {
    links,
    linkedParticipants,
    relatedRegistrations,
    relatedEvents,
    identifiedSurveyResponses,
  };
}
