import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCrmExtendedSlice } from './extendedSeedData';
import { createInitialCrmV2Slice } from './seedData';
import { createInitialEngagementSeed } from '../../engagement/seedData';
import {
  buildRenewedContract,
  buildSafeCsvContent,
  computeCaseSatisfactionMetrics,
  computeContractEffectiveStatus,
  computeJourneyFunnelMetrics,
  computeOrderItemTotalToman,
  computeOrderTotalsToman,
  evaluateAutomationRulesForEvent,
  evaluateServiceCaseSla,
  executeCustomCrmReport,
  filterBulkDispatchRecipients,
  matchKnowledgeArticlesForCase,
  renderTemplateText,
  resolveProductPriceToman,
  runSlaBreachEscalationBatch,
} from './extendedEngine';

test('Products & Pricebooks — resolveProductPriceToman applies overrides and default discount deterministically', () => {
  const ext = createInitialCrmExtendedSlice();
  const prd1 = ext.crmProducts.find((p) => p.id === 'crm-prd-pers-1')!;
  const prd2 = ext.crmProducts.find((p) => p.id === 'crm-prd-pers-2')!;
  const pbPartner = ext.crmPricebooks.find((pb) => pb.id === 'crm-pb-pers-2')!;

  // Explicit override on prd1
  assert.equal(resolveProductPriceToman({ product: prd1, pricebook: pbPartner }), 38_000_000);
  // 15% default discount on prd2 (32,000,000 * 0.85 = 27,200,000)
  assert.equal(resolveProductPriceToman({ product: prd2, pricebook: pbPartner }), 27_200_000);
  // Base price when no pricebook
  assert.equal(resolveProductPriceToman({ product: prd2, pricebook: null }), 32_000_000);

  const lineTotal = computeOrderItemTotalToman({
    quantity: 2,
    unitPriceToman: 10_000_000,
    discountToman: 1_000_000,
    taxToman: 1_900_000,
  });
  assert.equal(lineTotal, 20_900_000);

  const totals = computeOrderTotalsToman([
    {
      id: 'i1',
      productId: prd1.id,
      description: prd1.name,
      quantity: 2,
      unit: 'دوره',
      unitPriceToman: 10_000_000,
      discountToman: 1_000_000,
      taxToman: 1_900_000,
      lineTotalToman: 20_900_000,
    },
  ]);
  assert.equal(totals.subtotalToman, 20_000_000);
  assert.equal(totals.discountToman, 1_000_000);
  assert.equal(totals.taxToman, 1_900_000);
  assert.equal(totals.totalToman, 20_900_000);
});

test('Contracts — effective expiring_soon / expired calculation & renewal clones cleanly', () => {
  const ext = createInitialCrmExtendedSlice();
  const ctr = ext.crmCustomerContracts.find((c) => c.id === 'crm-ctr-pers-1')!;

  // End date is 2026-12-10, autoRemindDaysBefore is 15 -> on 2026-11-30 (10 days left) it is expiring_soon
  assert.equal(computeContractEffectiveStatus(ctr, '2026-11-30'), 'expiring_soon');
  // Past end date -> expired
  assert.equal(computeContractEffectiveStatus(ctr, '2026-12-12'), 'expired');

  const { updatedSource, renewedContract } = buildRenewedContract({
    sourceContract: ctr,
    newId: 'crm-ctr-renew-1',
    newContractNumber: 'CTR-1404-018-R1',
    newStartDate: '2026-12-11',
    newEndDate: '2027-12-11',
    nowIso: '2026-11-30',
  });
  assert.equal(updatedSource.status, 'renewed');
  assert.equal(renewedContract.status, 'active');
  assert.equal(renewedContract.renewalCount, 1);
  assert.equal(renewedContract.parentContractId, ctr.id);
});

test('SLA Engine — detects breached cases, escalates automatically, and matches KB & CSAT/NPS', () => {
  const v2 = createInitialCrmV2Slice();
  const baseCase = v2.crmServiceCases.find((c) => c.id === 'crm-case-pers-1')!;
  const urgentCase = {
    ...baseCase,
    id: 'case-breach-test',
    priority: 'urgent' as const,
    openedAt: '2026-11-25',
    firstResponseAt: null,
    status: 'open' as const,
  };

  // On 2026-11-30 -> 120 hours elapsed > 24h urgent SLA -> breached
  const evalRes = evaluateServiceCaseSla({
    serviceCase: urgentCase,
    policies: v2.crmSlaPolicies,
    referenceDateIso: '2026-11-30',
  });
  assert.equal(evalRes.status, 'breached');

  const batch = runSlaBreachEscalationBatch({
    workspaceId: 'ws-personal-main',
    cases: [urgentCase],
    policies: v2.crmSlaPolicies,
    referenceDateIso: '2026-11-30',
    actorUserId: 'usr-1001',
    actorName: 'سیستم پایش SLA',
  });
  assert.deepEqual(batch.escalatedCaseIds, ['case-breach-test']);
  assert.equal(batch.updatedCases[0].status, 'escalated');
  assert.equal(batch.createdEvents.length, 1);

  const kbMatches = matchKnowledgeArticlesForCase({
    serviceCase: baseCase,
    articles: v2.crmKnowledgeArticles,
  });
  assert.ok(kbMatches.length >= 1);
  assert.equal(kbMatches[0].id, 'crm-kb-pers-1');

  const csat = computeCaseSatisfactionMetrics([
    ...v2.crmCaseFeedbacks,
    {
      id: 'f2',
      workspaceId: 'ws-personal-main',
      caseId: 'c2',
      contactId: null,
      csatScore: 4,
      npsScore: 10,
      comment: 'خوب',
      submittedAt: '2026-11-30',
    },
  ]);
  assert.equal(csat.count, 2);
  assert.equal(csat.avgCsat, 4.5);
  assert.equal(csat.npsScore, 100);
});

test('Templates, Bulk Opt-Out Compliance, Journeys & Automation Rules evaluate accurately', () => {
  const seed = createInitialEngagementSeed();
  const v2 = createInitialCrmV2Slice();

  const rendered = renderTemplateText('سلام {{contactName}} از {{companyName}}', {
    contactName: 'آرش محمدی',
    companyName: 'استودیو پارس',
  });
  assert.equal(rendered, 'سلام آرش محمدی از استودیو پارس');

  // Opt-out guard for email
  const wsContacts = seed.crmContacts.filter((c) => c.workspaceId === 'ws-personal-main');
  const profilesWithOptOut = v2.crmContactProfiles.map((p, idx) =>
    idx === 0
      ? { ...p, contactPreferences: { ...p.contactPreferences, doNotEmail: true } }
      : p
  );
  const recipients = filterBulkDispatchRecipients({
    contacts: wsContacts,
    profiles: profilesWithOptOut,
    channel: 'email',
  });
  assert.equal(recipients.skippedOptOut.length, 1);
  assert.equal(recipients.eligible.length, wsContacts.length - 1);

  const funnel = computeJourneyFunnelMetrics(v2.crmCustomerJourneys[0]);
  assert.equal(funnel.stepsCount, 4);
  assert.equal(funnel.completionRatePercent, 38);

  const autoMatches = evaluateAutomationRulesForEvent({
    workspaceId: 'ws-personal-main',
    triggerEvent: 'lead_qualified',
    rules: v2.crmAutomationRules,
    context: { priority: 'high' },
  });
  assert.equal(autoMatches.length, 1);
  assert.equal(autoMatches[0].matched, true);
  assert.equal(autoMatches[0].actionType, 'create_follow_up_activity');
});

test('Custom Report Builder & Safe CSV Export project, group, and neutralize formula injection', () => {
  const seed = createInitialEngagementSeed();
  const v2 = createInitialCrmV2Slice();

  const result = executeCustomCrmReport({
    definition: v2.crmCustomReports[0],
    contacts: seed.crmContacts.filter((c) => c.workspaceId === 'ws-personal-main'),
    companies: seed.crmCompanies.filter((c) => c.workspaceId === 'ws-personal-main'),
    leads: seed.crmLeads.filter((l) => l.workspaceId === 'ws-personal-main'),
    opportunities: seed.crmOpportunities.filter((o) => o.workspaceId === 'ws-personal-main'),
    proposals: v2.crmSalesProposals.filter((p) => p.workspaceId === 'ws-personal-main'),
    orders: v2.crmSalesOrders.filter((o) => o.workspaceId === 'ws-personal-main'),
    contracts: v2.crmCustomerContracts.filter((c) => c.workspaceId === 'ws-personal-main'),
    serviceCases: v2.crmServiceCases.filter((s) => s.workspaceId === 'ws-personal-main'),
  });
  assert.ok(result.totalRows >= 1);
  assert.ok(result.groupedSummary.length >= 1);

  const csv = buildSafeCsvContent(
    [{ key: 'name', label: 'نام' }],
    [{ name: '=CMD("calc")' }]
  );
  assert.ok(csv.startsWith('\uFEFFنام\r\n'));
  assert.ok(csv.includes("'=CMD"));
});
