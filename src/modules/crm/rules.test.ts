import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canArchivePipeline,
  canChangeCustomFieldType,
  canLinkSurveyResponseToCrmContact,
  computeCrmForecastAndReports,
  computeWeightedValueToman,
  convertLeadToOpportunityPure,
  detectCompanyDuplicates,
  detectContactDuplicates,
  evaluateCrmSegmentContacts,
  findContactMergeConflicts,
  getParticipantContextForContact,
  mergeContactsPure,
  previewCrmContactsImport,
  processFormSubmissionToCrm,
} from './rules';
import { createInitialCrmSeedSlice } from './seedData';
import type { CRMFormMapping, CRMLead, CRMOpportunity } from './types';
import type { FormSubmission, SurveyDefinition, SurveyResponseRecord } from '../engagement/types';

test('Scenario A — Form-to-CRM lead capture enforces consent, matches contacts, preserves FormSubmission reference & prevents duplicate Leads on replay', () => {
  const slice = createInitialCrmSeedSlice();
  const mapping: CRMFormMapping = slice.crmFormMappings.find((m) => m.id === 'crm-fmap-pers-1')!;

  const submissionWithoutConsent: FormSubmission = {
    id: 'sub-test-noconsent',
    workspaceId: 'ws-personal-main',
    formId: 'form-pers-reg',
    formVersionId: 'fv-pers-reg-v2',
    participantId: 'part-999',
    answers: {
      fld_full_name: 'پویا رضوی',
      fld_email: 'pouya@test.ir',
      fld_consent: false,
    },
    attachments: [],
    status: 'submitted',
    reviewStatus: 'pending',
    consentRecords: [{ fieldId: 'fld_consent', accepted: false, recordedAt: '2026-11-25' }],
    submittedAt: '2026-11-25',
    updatedAt: '2026-11-25',
  };

  const blocked = processFormSubmissionToCrm({
    slice,
    mapping,
    submission: submissionWithoutConsent,
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-25',
  });
  assert.equal(blocked.ok, false);

  const validSubmission: FormSubmission = {
    ...submissionWithoutConsent,
    id: 'sub-test-valid',
    answers: {
      fld_full_name: 'پویا رضوی',
      fld_email: 'pouya@test.ir',
      fld_consent: true,
    },
    consentRecords: [{ fieldId: 'fld_consent', accepted: true, recordedAt: '2026-11-25' }],
  };

  const firstRun = processFormSubmissionToCrm({
    slice,
    mapping,
    submission: validSubmission,
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-25',
  });
  assert.equal(firstRun.ok, true);
  if (!firstRun.ok) return;
  assert.equal(firstRun.skippedDuplicateLead, false);
  assert.ok(firstRun.leadId);
  const createdLead = firstRun.nextSlice.crmLeads.find((l) => l.id === firstRun.leadId)!;
  assert.equal(createdLead.sourceFormSubmissionId, 'sub-test-valid');
  assert.equal(createdLead.campaignId, 'cmp-pers-1');

  // Re-processing the EXACT same FormSubmission must NEVER create a duplicate Lead
  const replay = processFormSubmissionToCrm({
    slice: firstRun.nextSlice,
    mapping,
    submission: validSubmission,
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-25',
  });
  assert.equal(replay.ok, true);
  if (!replay.ok) return;
  assert.equal(replay.skippedDuplicateLead, true);
  assert.equal(
    replay.nextSlice.crmLeads.filter((l) => l.sourceFormSubmissionId === 'sub-test-valid').length,
    1
  );
});

test('Scenario B — Lead conversion requires qualification, preserves Lead & Campaign attribution, starts Open, and blocks duplicate conversion', () => {
  const slice = createInitialCrmSeedSlice();

  // Unqualified lead cannot be converted
  const unqualAttempt = convertLeadToOpportunityPure({
    slice,
    leadId: 'crm-ld-pers-3',
    pipelineId: 'crm-pipe-pers-1',
    stageId: 'stg-p1-1',
    opportunityTitle: 'فرصت نامعتبر',
    expectedValueToman: 10_000_000,
    expectedCloseDate: '2026-12-20',
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-25',
  });
  assert.equal(unqualAttempt.ok, false);

  // Qualified lead converts cleanly
  const conv = convertLeadToOpportunityPure({
    slice,
    leadId: 'crm-ld-pers-2',
    pipelineId: 'crm-pipe-pers-2',
    stageId: 'stg-p2-1',
    opportunityTitle: 'حمایت زمستانه شتاب‌دهنده فردای روشن',
    expectedValueToman: 32_000_000,
    expectedCloseDate: '2026-12-25',
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-25',
  });
  assert.equal(conv.ok, true);
  if (!conv.ok) return;

  const opp = conv.nextSlice.crmOpportunities.find((o) => o.id === conv.opportunityId)!;
  const origLead = conv.nextSlice.crmLeads.find((l) => l.id === 'crm-ld-pers-2')!;
  assert.equal(opp.status, 'open'); // Never auto-marked Won
  assert.equal(opp.originatingLeadId, 'crm-ld-pers-2');
  assert.equal(opp.sourceCampaignId, 'cmp-pers-1');
  assert.equal(origLead.status, 'converted');
  assert.equal(origLead.convertedOpportunityId, opp.id);

  // Repeated conversion MUST be blocked
  const repeat = convertLeadToOpportunityPure({
    slice: conv.nextSlice,
    leadId: 'crm-ld-pers-2',
    pipelineId: 'crm-pipe-pers-2',
    stageId: 'stg-p2-1',
    opportunityTitle: 'تکرار غیرمجاز',
    expectedValueToman: 32_000_000,
    expectedCloseDate: '2026-12-25',
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-25',
  });
  assert.equal(repeat.ok, false);
});

test('Scenario C & D — Deterministic integer weighted forecast, open pipeline excludes won/lost, pipeline archive guard & zero-denominator N/A', () => {
  const slice = createInitialCrmSeedSlice();

  // Deterministic integer rounding: 33_333_333 * 33 / 100 = 10_999_999.89 -> 11_000_000
  assert.equal(computeWeightedValueToman(33_333_333, 33), 11_000_000);
  assert.equal(computeWeightedValueToman(55_000_000, 50), 27_500_000);

  // Pipeline archive guard blocks archiving pipeline with active open opportunity
  const blockedArchive = canArchivePipeline('crm-pipe-pers-1', slice.crmOpportunities);
  assert.equal(blockedArchive.ok, false);
  const allowedArchive = canArchivePipeline('crm-pipe-pers-2', slice.crmOpportunities);
  assert.equal(allowedArchive.ok, true);

  // Forecast for ws-personal-main: 1 open (55M @ 50% = 27.5M), 1 won (24M excluded from open!)
  const report = computeCrmForecastAndReports({
    workspaceId: 'ws-personal-main',
    contacts: slice.crmContacts,
    leads: slice.crmLeads,
    opportunities: slice.crmOpportunities,
    pipelines: slice.crmPipelines,
    stages: slice.crmPipelineStages,
    activities: slice.crmActivities,
    campaigns: [
      {
        id: 'cmp-pers-1',
        workspaceId: 'ws-personal-main',
        name: 'کمپین کارگاه طراحی محصول',
        code: 'CMP-PERS-1404-01',
        description: '',
        campaignType: 'event_promotion',
        objective: '',
        ownerUserId: 'usr-1001',
        ownerName: 'سارا رضایی',
        status: 'active',
        priority: 'high',
        startAt: '2026-10-15',
        endAt: '2026-12-20',
        timezone: 'Asia/Tehran',
        targetAudienceId: null,
        plannedBudgetToman: 18_500_000,
        tags: [],
        createdByUserId: 'usr-1001',
        createdAt: '2026-10-15',
        updatedAt: '2026-11-15',
        archivedAt: null,
        finalReportSnapshot: null,
      },
    ],
    participantLinks: slice.crmContactParticipantLinks,
    registrations: [],
    events: [],
    referenceDateIso: '2026-11-26',
  });

  assert.equal(report.openPipelineCount, 1);
  assert.equal(report.openPipelineValueToman, 55_000_000);
  assert.equal(report.weightedPipelineValueToman, 27_500_000);
  assert.equal(report.wonValueToman, 24_000_000);
  assert.equal(report.overdueActivitiesCount, 1); // crm-act-pers-1 scheduled 2026-11-20 < 2026-11-26
  // Campaign attribution deduplicates contacts across Contact + Lead + Opportunity
  assert.equal(report.campaignAttribution[0].uniqueContactsCount, 3);
  assert.equal(report.campaignAttribution[0].uniqueLeadsCount, 3);
  assert.equal(report.campaignAttribution[0].uniqueOpportunitiesCount, 2);

  // Zero denominator returns null instead of inventing 0%
  const emptyReport = computeCrmForecastAndReports({
    workspaceId: 'ws-empty',
    contacts: [],
    leads: [],
    opportunities: [],
    pipelines: [],
    stages: [],
    activities: [],
    campaigns: [],
    participantLinks: [],
    registrations: [],
    events: [],
    referenceDateIso: '2026-11-26',
  });
  assert.equal(emptyReport.leadConversionRatePercent, null);
  assert.equal(emptyReport.opportunityWinRatePercent, null);
  assert.equal(emptyReport.averageOpenDealValueToman, null);
});

test('Scenario E — Anonymous survey responses are never linked to identifiable CRM Contacts & Participant link preserves identity separation', () => {
  const anonSurvey: SurveyDefinition = {
    id: 'surv-anon',
    workspaceId: 'ws-personal-main',
    title: 'نظرسنجی ناشناس',
    description: '',
    ownerName: 'سارا رضایی',
    status: 'published',
    formId: 'form-pers-survey',
    formVersionId: 'fv-pers-sur-v1',
    audienceType: 'all_eligible',
    invitedParticipantIds: [],
    anonymous: true,
    allowMultipleResponses: false,
    allowDraft: false,
    allowWithdrawal: false,
    maxResponses: null,
    openAt: '2026-10-01',
    closeAt: '2026-12-30',
    createdAt: '2026-10-01',
  };
  const anonResponse: SurveyResponseRecord = {
    id: 'sr-1',
    workspaceId: 'ws-personal-main',
    surveyId: 'surv-anon',
    surveyVersionId: 'fv-pers-sur-v1',
    participantId: null,
    anonymousDedupeKey: 'anon-hash-1',
    answers: {},
    status: 'submitted',
    submittedAt: '2026-11-12',
  };
  const guard = canLinkSurveyResponseToCrmContact(anonSurvey, anonResponse);
  assert.equal(guard.ok, false);

  const slice = createInitialCrmSeedSlice();
  const ctx = getParticipantContextForContact({
    contactId: 'crm-ct-pers-1',
    workspaceId: 'ws-personal-main',
    participantLinks: slice.crmContactParticipantLinks,
    participants: [
      {
        id: 'part-102',
        tadbirUserId: null,
        type: 'individual',
        fullName: 'آرش محمدی',
        email: 'arash.mohammadi@example.ir',
        phone: '۰۹۱۲۱۱۱۱۲۲۲',
        createdAt: '2026-10-15',
      },
    ],
    registrations: [],
    events: [],
    surveys: [anonSurvey],
    surveyResponses: [anonResponse],
  });
  assert.equal(ctx.linkedParticipants.length, 1);
  assert.equal(ctx.linkedParticipants[0].tadbirUserId, null); // Remains external participant, never auto TADBIR user
  assert.equal(ctx.identifiedSurveyResponses.length, 0); // Anonymous survey excluded
});

test('Scenario F — Duplicate detection, explicit conflict resolution & Contact merge repoints all Leads, Opportunities, Activities & Notes without orphans', () => {
  const slice = createInitialCrmSeedSlice();
  const dupContact = {
    ...slice.crmContacts.find((c) => c.id === 'crm-ct-pers-1')!,
    id: 'crm-ct-pers-dup',
    jobTitle: 'طراح ارشد رابط کاربری',
    description: 'توضیح متناقض جهت بررسی سیاست حل تعارض',
    phoneNumbers: [{ id: 'ph-dup', label: 'دوم', value: '۰۹۱۲۹۹۹۸۸۷۷', isPrimary: true }],
  };
  const extraLead: CRMLead = {
    ...slice.crmLeads[0],
    id: 'crm-ld-dup',
    contactId: 'crm-ct-pers-dup',
    status: 'new',
    convertedOpportunityId: null,
  };
  const extraOpp: CRMOpportunity = {
    ...slice.crmOpportunities[0],
    id: 'crm-opp-dup',
    contactId: 'crm-ct-pers-dup',
  };

  const extendedSlice = {
    ...slice,
    crmContacts: [...slice.crmContacts, dupContact],
    crmLeads: [...slice.crmLeads, extraLead],
    crmOpportunities: [...slice.crmOpportunities, extraOpp],
    crmNotes: [
      ...slice.crmNotes,
      {
        id: 'note-dup',
        workspaceId: 'ws-personal-main',
        entityType: 'contact' as const,
        entityId: 'crm-ct-pers-dup',
        authorUserId: 'usr-1001',
        authorName: 'سارا رضایی',
        content: 'یادداشت مخاطب تکراری',
        visibility: 'workspace' as const,
        archived: false,
        createdAt: '2026-11-20',
        updatedAt: '2026-11-20',
      },
    ],
  };

  const dups = detectContactDuplicates(extendedSlice.crmContacts);
  assert.ok(dups.some((d) => d.primaryId === 'crm-ct-pers-1' && d.duplicateId === 'crm-ct-pers-dup' && d.strength === 'exact_match'));

  const conflicts = findContactMergeConflicts(
    extendedSlice.crmContacts.find((c) => c.id === 'crm-ct-pers-1')!,
    dupContact
  );
  assert.ok(conflicts.length >= 2);

  // Merge without conflict choices MUST fail (never silently overwrite nonempty fields)
  const blockedMerge = mergeContactsPure({
    slice: extendedSlice,
    survivingContactId: 'crm-ct-pers-1',
    mergedContactId: 'crm-ct-pers-dup',
    conflictChoices: [],
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-26',
  });
  assert.equal(blockedMerge.ok, false);

  // Explicit conflict resolution succeeds and repoints ALL references
  const mergedRes = mergeContactsPure({
    slice: extendedSlice,
    survivingContactId: 'crm-ct-pers-1',
    mergedContactId: 'crm-ct-pers-dup',
    conflictChoices: conflicts.map((c) => ({ field: c.field, chosenSource: 'surviving' })),
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-26',
  });
  assert.equal(mergedRes.ok, true);
  if (!mergedRes.ok) return;

  const surv = mergedRes.nextSlice.crmContacts.find((c) => c.id === 'crm-ct-pers-1')!;
  const merged = mergedRes.nextSlice.crmContacts.find((c) => c.id === 'crm-ct-pers-dup')!;
  assert.equal(merged.status, 'merged');
  assert.equal(merged.mergedIntoContactId, 'crm-ct-pers-1');
  assert.equal(surv.phoneNumbers.length, 2); // Both unique phone numbers preserved
  assert.equal(mergedRes.nextSlice.crmLeads.find((l) => l.id === 'crm-ld-dup')?.contactId, 'crm-ct-pers-1');
  assert.equal(mergedRes.nextSlice.crmOpportunities.find((o) => o.id === 'crm-opp-dup')?.contactId, 'crm-ct-pers-1');
  assert.equal(mergedRes.nextSlice.crmNotes.find((n) => n.id === 'note-dup')?.entityId, 'crm-ct-pers-1');

  // Cross-workspace merge MUST be rejected
  const crossWsMerge = mergeContactsPure({
    slice: extendedSlice,
    survivingContactId: 'crm-ct-pers-1',
    mergedContactId: 'crm-ct-ava-1',
    conflictChoices: [],
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-26',
  });
  assert.equal(crossWsMerge.ok, false);
});

test('Scenario G & H — Workspace isolation, dynamic segments, custom field type guard & safe import validation', () => {
  const slice = createInitialCrmSeedSlice();

  // Company duplicate detection respects workspace boundaries
  const companyDups = detectCompanyDuplicates(slice.crmCompanies);
  assert.equal(companyDups.length, 0);

  // Dynamic segment in ws-personal-main NEVER leaks ws-ava-sales contacts
  const seg = slice.crmSegments.find((s) => s.id === 'crm-seg-pers-1')!;
  const matched = evaluateCrmSegmentContacts({
    segment: seg,
    workspaceId: 'ws-personal-main',
    contacts: slice.crmContacts,
    leads: slice.crmLeads,
    opportunities: slice.crmOpportunities,
    interactions: slice.crmInteractions,
    participantLinks: slice.crmContactParticipantLinks,
    registrations: [],
    events: [],
  });
  assert.equal(matched.length, 3);
  assert.ok(matched.every((c) => c.workspaceId === 'ws-personal-main'));

  // Custom field with stored historical values blocks incompatible type change
  const cfDef = slice.crmCustomFieldDefinitions.find((d) => d.id === 'crm-cf-pers-1')!;
  assert.equal(canChangeCustomFieldType(cfDef, 'number', slice.crmCustomFieldValues).ok, false);

  // Import rejects forbidden password/auth fields
  const forbiddenImport = previewCrmContactsImport({
    rawJsonOrCsv: JSON.stringify([{ firstName: 'تست', password: '123' }]),
    workspaceId: 'ws-personal-main',
    existingContacts: slice.crmContacts,
  });
  assert.equal(forbiddenImport.ok, false);

  // Import classifies ready, duplicate & rejected rows accurately
  const validCsv = [
    'firstName,lastName,email,phone,jobTitle',
    'مریم,کریمی,maryam.k@test.ir,09120001122,مدیر محصول',
    'آرش,محمدی,arash.mohammadi@example.ir,09121111222,تکراری',
    ',,bad-email,,بدون نام',
  ].join('\n');
  const preview = previewCrmContactsImport({
    rawJsonOrCsv: validCsv,
    workspaceId: 'ws-personal-main',
    existingContacts: slice.crmContacts,
  });
  assert.equal(preview.ok, true);
  assert.equal(preview.readyCount, 1);
  assert.equal(preview.duplicateCount, 1);
  assert.equal(preview.rejectedCount, 1);
});
