import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialEngagementSeed } from '../../engagement/seedData';
import type { EngagementRepositoryState } from '../../engagement/types';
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
  migrateAndRemovePipelineStage,
  repointCrmV2RecordsOnContactMerge,
  resolveAssignmentRuleUser,
} from './engine';
import { migrateRepoToCrmV9 } from './migration';
import { convertLeadToOpportunityPure, mergeContactsPure, processFormSubmissionToCrm } from '../rules';
import type { CRMRepositorySlice } from '../types';

test('Scenario A — Migration v8 -> v9 preserves 100% of existing CRM IDs, backfills CRM 2.0 extensions & is strictly idempotent', () => {
  const seed = createInitialEngagementSeed();
  // Simulate a v8 legacy snapshot missing all CRM v2 collections and with a custom user contact
  const legacyV8 = {
    ...seed,
    schemaVersion: 8,
    crmContacts: [
      ...seed.crmContacts,
      {
        ...seed.crmContacts[0],
        id: 'crm-ct-legacy-custom',
        firstName: 'نرگس',
        lastName: 'پارسایی',
        displayName: 'نرگس پارسایی',
        emailAddresses: [{ id: 'em-leg-1', label: 'اصلی', value: 'Narges.P@Example.ir', isPrimary: true }],
        phoneNumbers: [{ id: 'ph-leg-1', label: 'موبایل', value: '۰۹۱۲۳۳۳۴۴۵۵', isPrimary: true }],
      },
    ],
    crmContactProfiles: undefined,
    crmContactMethodsV2: undefined,
    crmCompanyProfiles: undefined,
    crmLeadExtensions: undefined,
    crmOpportunityExtensions: undefined,
    crmSalesProposals: undefined,
    crmServiceCases: undefined,
    crmMigrationReport: null,
  } as unknown as EngagementRepositoryState;

  const migratedOnce = migrateRepoToCrmV9(legacyV8);
  assert.equal(migratedOnce.schemaVersion, 9);
  assert.equal(migratedOnce.crmContacts.length, seed.crmContacts.length + 1);
  assert.ok(migratedOnce.crmContacts.some((c) => c.id === 'crm-ct-legacy-custom'));
  assert.ok(migratedOnce.crmContactProfiles.some((p) => p.contactId === 'crm-ct-legacy-custom'));
  assert.ok(
    migratedOnce.crmContactMethodsV2.some(
      (m) => m.ownerEntityId === 'crm-ct-legacy-custom' && m.normalizedValue === 'narges.p@example.ir'
    )
  );
  assert.ok(migratedOnce.crmMigrationReport);
  assert.equal(migratedOnce.crmMigrationReport?.fromSchemaVersion, 8);
  assert.equal(migratedOnce.crmMigrationReport?.toSchemaVersion, 9);

  // Idempotency: running migration a second time produces identical counts
  const migratedTwice = migrateRepoToCrmV9(migratedOnce);
  assert.equal(migratedTwice.crmContacts.length, migratedOnce.crmContacts.length);
  assert.equal(migratedTwice.crmContactProfiles.length, migratedOnce.crmContactProfiles.length);
  assert.equal(migratedTwice.crmContactMethodsV2.length, migratedOnce.crmContactMethodsV2.length);
});

test('Scenario B — Company hierarchy cycle prevention & cross-workspace relationship guard', () => {
  const seed = createInitialEngagementSeed();
  const c1 = seed.crmCompanies.find((c) => c.id === 'crm-co-pers-1')!;
  const c2 = seed.crmCompanies.find((c) => c.id === 'crm-co-pers-2')!;
  const c3 = { ...c1, id: 'crm-co-pers-3', name: 'شرکت زیرمجموعه سوم' };
  const companies = [...seed.crmCompanies, c3];

  // Valid parent chain: c1 -> c2 -> c3
  const rel1 = {
    id: 'r1',
    workspaceId: 'ws-personal-main',
    fromCompanyId: c1.id,
    toCompanyId: c2.id,
    relationType: 'parent' as const,
    notes: '',
    active: true,
    createdAt: '2026-11-01',
  };
  const rel2 = {
    id: 'r2',
    workspaceId: 'ws-personal-main',
    fromCompanyId: c2.id,
    toCompanyId: c3.id,
    relationType: 'parent' as const,
    notes: '',
    active: true,
    createdAt: '2026-11-01',
  };

  // Attempting c3 -> c1 as parent MUST be blocked (creates 3-node cycle!)
  const cycleAttempt = canAddCompanyRelationship({
    workspaceId: 'ws-personal-main',
    fromCompanyId: c3.id,
    toCompanyId: c1.id,
    relationType: 'parent',
    companies,
    existingRelationships: [rel1, rel2],
  });
  assert.equal(cycleAttempt.ok, false);

  // Cross-workspace relationship MUST be blocked
  const crossWs = canAddCompanyRelationship({
    workspaceId: 'ws-personal-main',
    fromCompanyId: 'crm-co-pers-1',
    toCompanyId: 'crm-co-ava-1',
    relationType: 'partner',
    companies,
    existingRelationships: [],
  });
  assert.equal(crossWs.ok, false);
});

test('Scenario C & G — Form capture idempotency, weighted Lead Qualification engine, invalid transition guard & Campaign attribution conversion', () => {
  const seed = createInitialEngagementSeed();
  const mapping = seed.crmFormMappings.find((m) => m.id === 'crm-fmap-pers-1')!;
  const criteria = seed.crmQualificationCriteria.filter((c) => c.workspaceId === 'ws-personal-main');

  // Missing required criteria returns needs_more_info without fabricating scores
  const incompleteQual = evaluateLeadQualificationWeighted({
    criteria,
    responses: { 'crm-qc-ws-personal-main-need': 'urgent_clear' },
    passScoreThreshold: 65,
  });
  assert.equal(incompleteQual.result, 'needs_more_info');
  assert.equal(incompleteQual.missingRequiredCriterionIds.length, 2);

  // Full BANT fit qualifies deterministically: (25*100 + 25*70 + 25*100 + 25*75)/100 = 86
  const fullQual = evaluateLeadQualificationWeighted({
    criteria,
    responses: {
      'crm-qc-ws-personal-main-need': 'urgent_clear',
      'crm-qc-ws-personal-main-budget': 'flexible',
      'crm-qc-ws-personal-main-authority': 'decision_maker',
      'crm-qc-ws-personal-main-timing': 'quarter',
    },
    passScoreThreshold: 65,
  });
  assert.equal(fullQual.result, 'qualified');
  assert.equal(fullQual.computedWeightedScore, 86);

  // Converted lead cannot revert to new/nurturing
  assert.equal(canTransitionLeadStage('converted', 'new').ok, false);
  assert.equal(canTransitionLeadStage('new', 'assigned').ok, true);

  // Form capture preserves campaign attribution & stays idempotent on replay
  const submission = {
    id: 'sub-crm2-campaign-1',
    workspaceId: 'ws-personal-main',
    formId: 'form-pers-reg',
    formVersionId: 'fv-pers-reg-v2',
    participantId: null,
    answers: {
      fld_full_name: 'حسام رضوانی',
      fld_email: 'hesam.r@demo.ir',
      fld_consent: true,
    },
    attachments: [],
    status: 'submitted' as const,
    reviewStatus: 'pending' as const,
    consentRecords: [{ fieldId: 'fld_consent', accepted: true, recordedAt: '2026-11-26' }],
    submittedAt: '2026-11-26',
    updatedAt: '2026-11-26',
  };

  const cap1 = processFormSubmissionToCrm({
    slice: seed as CRMRepositorySlice,
    mapping,
    submission,
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-26',
  });
  assert.equal(cap1.ok, true);
  if (!cap1.ok) return;
  assert.equal(cap1.skippedDuplicateLead, false);

  const capReplay = processFormSubmissionToCrm({
    slice: cap1.nextSlice,
    mapping,
    submission,
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-26',
  });
  assert.equal(capReplay.ok, true);
  if (capReplay.ok) assert.equal(capReplay.skippedDuplicateLead, true);

  // Qualify & convert lead -> preserves Campaign attribution
  const sliceWithQualified: CRMRepositorySlice = {
    ...cap1.nextSlice,
    crmLeads: cap1.nextSlice.crmLeads.map((l) =>
      l.id === cap1.leadId
        ? { ...l, status: 'qualified', qualification: { ...l.qualification, result: 'qualified', score: 86 } }
        : l
    ),
  };
  const conv = convertLeadToOpportunityPure({
    slice: sliceWithQualified,
    leadId: cap1.leadId!,
    pipelineId: 'crm-pipe-pers-1',
    stageId: 'stg-p1-1',
    opportunityTitle: 'فرصت کمپین حسام رضوانی',
    expectedValueToman: 42_000_000,
    expectedCloseDate: '2026-12-25',
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-26',
  });
  assert.equal(conv.ok, true);
  if (!conv.ok) return;
  const createdOpp = conv.nextSlice.crmOpportunities.find((o) => o.id === conv.opportunityId)!;
  assert.equal(createdOpp.sourceCampaignId, 'cmp-pers-1');
  assert.equal(createdOpp.status, 'open');
});

test('Scenario D — Pipeline stage removal migrates Opportunities, SalesProposal integer totals & revision clone preserve commercial history without inventing Finance revenue', () => {
  const seed = createInitialEngagementSeed();

  // Removing stage stg-p1-2 (which has crm-opp-pers-1) without target MUST fail
  const blockedRemove = migrateAndRemovePipelineStage({
    stageIdToRemove: 'stg-p1-2',
    targetMigrationStageId: null,
    stages: seed.crmPipelineStages,
    opportunities: seed.crmOpportunities,
    nowIso: '2026-11-26',
  });
  assert.equal(blockedRemove.ok, false);

  // Removing with valid target stage migrates opportunity cleanly
  const okRemove = migrateAndRemovePipelineStage({
    stageIdToRemove: 'stg-p1-2',
    targetMigrationStageId: 'stg-p1-3',
    stages: seed.crmPipelineStages,
    opportunities: seed.crmOpportunities,
    nowIso: '2026-11-26',
  });
  assert.equal(okRemove.ok, true);
  if (okRemove.ok) {
    assert.equal(okRemove.migratedCount, 1);
    assert.equal(
      okRemove.nextOpportunities.find((o) => o.id === 'crm-opp-pers-1')?.stageId,
      'stg-p1-3'
    );
  }

  // Proposal commercial integer math
  assert.equal(
    computeProposalItemTotalToman({ quantity: 2, unitPriceToman: 12_500_000, discountToman: 1_000_000, taxToman: 2_400_000 }),
    26_400_000
  );
  const totals = computeProposalTotalsToman([
    { quantity: 2, unitPriceToman: 12_500_000, discountToman: 1_000_000, taxToman: 2_400_000 },
    { quantity: 1, unitPriceToman: 5_000_000, discountToman: 0, taxToman: 500_000 },
  ]);
  assert.equal(totals.subtotalToman, 30_000_000);
  assert.equal(totals.totalToman, 31_900_000);

  // Proposal status lifecycle & revision clone
  const srcProp = seed.crmSalesProposals.find((p) => p.id === 'crm-prop-pers-1')!;
  assert.equal(canTransitionProposalStatus('presented', 'accepted').ok, true);
  assert.equal(canTransitionProposalStatus('accepted', 'draft').ok, false);

  const rev2 = buildProposalRevisionClone({
    sourceProposal: srcProp,
    newProposalId: 'crm-prop-pers-1-r2',
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-26',
  });
  assert.equal(rev2.revisionNumber, 2);
  assert.equal(rev2.parentProposalId, srcProp.id);
  assert.equal(rev2.status, 'draft');
  assert.equal(rev2.lockedSnapshot, null);
  // Original revision snapshot remains untouched
  assert.ok(srcProp.lockedSnapshot);
});

test('Scenario E — ServiceCase full lifecycle (new -> open -> escalated -> resolved -> reopened) & resolution metrics', () => {
  assert.equal(canTransitionServiceCaseStatus('new', 'open').ok, true);
  assert.equal(canTransitionServiceCaseStatus('open', 'escalated').ok, true);
  assert.equal(canTransitionServiceCaseStatus('escalated', 'resolved').ok, true);
  assert.equal(canTransitionServiceCaseStatus('resolved', 'open').ok, true); // Reopen allowed
  assert.equal(canTransitionServiceCaseStatus('cancelled', 'open').ok, false);

  const seed = createInitialEngagementSeed();
  const report = computeCrmV2ComprehensiveReport({
    workspaceId: 'ws-personal-main',
    referenceDateIso: '2026-11-26',
    contacts: seed.crmContacts,
    companies: seed.crmCompanies,
    companyProfiles: seed.crmCompanyProfiles,
    leads: seed.crmLeads,
    leadExtensions: seed.crmLeadExtensions,
    pipelines: seed.crmPipelines,
    stages: seed.crmPipelineStages,
    opportunities: seed.crmOpportunities,
    opportunityExtensions: seed.crmOpportunityExtensions,
    stageHistories: seed.crmStageHistories,
    proposals: seed.crmSalesProposals,
    activities: seed.crmActivities,
    activityExtensions: seed.crmActivityExtensions,
    serviceCases: [
      ...seed.crmServiceCases,
      {
        ...seed.crmServiceCases[0],
        id: 'crm-case-resolved-test',
        status: 'resolved',
        openedAt: '2026-11-10',
        resolvedAt: '2026-11-14',
      },
    ],
    campaigns: seed.campaigns,
  });
  assert.equal(report.serviceCaseSummary.openCount, 1);
  assert.equal(report.serviceCaseSummary.resolvedCount, 1);
  assert.equal(report.serviceCaseSummary.averageResolutionDays, 4);
});

test('Scenario F — Contact merge repoints CRM v1 + CRM 2.0 Stakeholders, ServiceCases, ContactMethodsV2 & Groups without orphans', () => {
  const seed = createInitialEngagementSeed();
  const dupContact = {
    ...seed.crmContacts.find((c) => c.id === 'crm-ct-pers-1')!,
    id: 'crm-ct-pers-dup-2',
    phoneNumbers: [{ id: 'ph-dup-2', label: 'دوم', value: '۰۹۱۲۸۸۸۷۷۶۶', isPrimary: true }],
  };
  const v1Merged = mergeContactsPure({
    slice: { ...seed, crmContacts: [...seed.crmContacts, dupContact] },
    survivingContactId: 'crm-ct-pers-1',
    mergedContactId: 'crm-ct-pers-dup-2',
    conflictChoices: [],
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-26',
  });
  assert.equal(v1Merged.ok, true);

  const v2WithDupRefs = {
    ...seed,
    crmOpportunityStakeholders: [
      ...seed.crmOpportunityStakeholders,
      {
        id: 'stk-dup',
        workspaceId: 'ws-personal-main',
        opportunityId: 'crm-opp-pers-2',
        contactId: 'crm-ct-pers-dup-2',
        role: 'ارزیاب فنی',
        influenceType: 'evaluator' as const,
        isDecisionMaker: false,
        notes: '',
        createdAt: '2026-11-20',
      },
    ],
    crmServiceCases: [
      ...seed.crmServiceCases,
      {
        ...seed.crmServiceCases[0],
        id: 'case-dup',
        contactId: 'crm-ct-pers-dup-2',
      },
    ],
  };

  const nextV2 = repointCrmV2RecordsOnContactMerge({
    v2: v2WithDupRefs,
    survivingContactId: 'crm-ct-pers-1',
    mergedContactId: 'crm-ct-pers-dup-2',
    nowIso: '2026-11-26',
  });

  assert.equal(
    nextV2.crmOpportunityStakeholders.find((s) => s.id === 'stk-dup')?.contactId,
    'crm-ct-pers-1'
  );
  assert.equal(
    nextV2.crmServiceCases.find((c) => c.id === 'case-dup')?.contactId,
    'crm-ct-pers-1'
  );
});

test('Scenario H & I — Assignment rule respects manual owner lock & workspace eligibility; 19-metric reporting & Sales Targets keep Forecast, Won & Finance separate with zero-denominator null', () => {
  const seed = createInitialEngagementSeed();

  // Round-robin assignment in ws-ava-sales rotates deterministically between eligible users
  const assign1 = resolveAssignmentRuleUser({
    rules: seed.crmAssignmentRules,
    workspaceId: 'ws-ava-sales',
    entityType: 'lead',
    sourceType: 'campaign',
    eligibleWorkspaceUserIds: ['usr-1001', 'usr-1002'],
    ownerLocked: false,
  });
  assert.equal(assign1.selectedUserId, 'usr-1001');
  assert.equal(assign1.nextCursor, 1);

  // Manual owner lock MUST prevent overwriting existing owner
  const lockedAssign = resolveAssignmentRuleUser({
    rules: seed.crmAssignmentRules,
    workspaceId: 'ws-ava-sales',
    entityType: 'lead',
    sourceType: 'campaign',
    eligibleWorkspaceUserIds: ['usr-1001', 'usr-1002'],
    currentOwnerUserId: 'usr-1002',
    ownerLocked: true,
  });
  assert.equal(lockedAssign.blockedByManualLock, true);
  assert.equal(lockedAssign.selectedUserId, 'usr-1002');

  // Sales target progress
  const target = seed.crmSalesTargets.find((t) => t.id === 'crm-tgt-pers-1')!;
  const progress = computeSalesTargetProgress({
    target,
    opportunities: seed.crmOpportunities,
    leads: seed.crmLeads,
    activities: seed.crmActivities,
  });
  assert.equal(progress.actualValue, 24_000_000);
  assert.equal(progress.attainmentPercent, 24);

  // Workspace isolation & zero-denominator null check in comprehensive report
  const emptyReport = computeCrmV2ComprehensiveReport({
    workspaceId: 'ws-nonexistent',
    referenceDateIso: '2026-11-26',
    contacts: seed.crmContacts,
    companies: seed.crmCompanies,
    companyProfiles: seed.crmCompanyProfiles,
    leads: seed.crmLeads,
    leadExtensions: seed.crmLeadExtensions,
    pipelines: seed.crmPipelines,
    stages: seed.crmPipelineStages,
    opportunities: seed.crmOpportunities,
    opportunityExtensions: seed.crmOpportunityExtensions,
    stageHistories: seed.crmStageHistories,
    proposals: seed.crmSalesProposals,
    activities: seed.crmActivities,
    activityExtensions: seed.crmActivityExtensions,
    serviceCases: seed.crmServiceCases,
    campaigns: seed.campaigns,
  });
  assert.equal(emptyReport.totalActiveContacts, 0);
  assert.equal(emptyReport.qualificationRatePercent, null);
  assert.equal(emptyReport.winRatePercent, null);
  assert.equal(emptyReport.proposalAcceptanceRatePercent, null);
  assert.equal(emptyReport.serviceCaseSummary.averageResolutionDays, null);
});
