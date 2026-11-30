import type {
  CRMCompany,
  CRMContact,
  CRMLead,
  CRMOpportunity,
} from '../types';
import type {
  CRMContactProfileExtension,
  CRMSalesProposal,
  CRMServiceCase,
  CRMServiceCaseEvent,
} from './types';
import type {
  CRMAutomationActionType,
  CRMAutomationRule,
  CRMAutomationTriggerEvent,
  CRMBulkDispatchChannel,
  CRMCaseSatisfactionFeedback,
  CRMContractStatus,
  CRMCustomReportDefinition,
  CRMCustomReportSource,
  CRMCustomerContract,
  CRMCustomerJourney,
  CRMKnowledgeArticle,
  CRMPricebook,
  CRMProduct,
  CRMSalesOrder,
  CRMSalesOrderItem,
  CRMSlaPolicy,
} from './extendedTypes';

/* ==================== 1. Products, Pricebooks & Sales Orders ==================== */

export function resolveProductPriceToman(params: {
  product: CRMProduct;
  pricebook?: CRMPricebook | null;
}): number {
  const { product, pricebook } = params;
  if (!pricebook || !pricebook.active) return Math.max(0, Math.round(product.basePriceToman));
  const override = pricebook.productOverrides.find((o) => o.productId === product.id);
  if (override) return Math.max(0, Math.round(override.customPriceToman));
  const disc = Math.max(0, Math.min(90, pricebook.defaultDiscountPercent));
  return Math.max(0, Math.round((product.basePriceToman * (100 - disc)) / 100));
}

export function computeOrderItemTotalToman(item: {
  quantity: number;
  unitPriceToman: number;
  discountToman: number;
  taxToman: number;
}): number {
  const qty = Math.max(1, Math.round(item.quantity));
  const unitPrice = Math.max(0, Math.round(item.unitPriceToman));
  const gross = qty * unitPrice;
  const discount = Math.max(0, Math.min(gross, Math.round(item.discountToman)));
  const tax = Math.max(0, Math.round(item.taxToman));
  return gross - discount + tax;
}

export function computeOrderTotalsToman(items: CRMSalesOrderItem[]): {
  subtotalToman: number;
  discountToman: number;
  taxToman: number;
  totalToman: number;
} {
  let subtotalToman = 0;
  let discountToman = 0;
  let taxToman = 0;
  let totalToman = 0;

  for (const it of items) {
    const qty = Math.max(1, Math.round(it.quantity));
    const unitPrice = Math.max(0, Math.round(it.unitPriceToman));
    const gross = qty * unitPrice;
    const disc = Math.max(0, Math.min(gross, Math.round(it.discountToman)));
    const tax = Math.max(0, Math.round(it.taxToman));
    subtotalToman += gross;
    discountToman += disc;
    taxToman += tax;
    totalToman += gross - disc + tax;
  }

  return { subtotalToman, discountToman, taxToman, totalToman };
}

/* ==================== 2. Customer Contracts Lifecycle & Renewal ==================== */

export function computeContractEffectiveStatus(
  contract: CRMCustomerContract,
  referenceDateIso: string
): CRMContractStatus {
  if (contract.status === 'terminated' || contract.status === 'renewed' || contract.status === 'draft' || contract.status === 'pending_signature') {
    return contract.status;
  }
  const refMs = Date.parse(referenceDateIso.slice(0, 10));
  const endMs = Date.parse(contract.endDate.slice(0, 10));
  if (!Number.isFinite(refMs) || !Number.isFinite(endMs)) return contract.status;
  const daysLeft = Math.round((endMs - refMs) / 86_400_000);
  if (daysLeft < 0) return 'expired';
  if (daysLeft <= Math.max(1, contract.autoRemindDaysBefore)) return 'expiring_soon';
  return 'active';
}

export function buildRenewedContract(params: {
  sourceContract: CRMCustomerContract;
  newId: string;
  newContractNumber: string;
  newStartDate: string;
  newEndDate: string;
  newValueToman?: number;
  nowIso: string;
}): { updatedSource: CRMCustomerContract; renewedContract: CRMCustomerContract } {
  const { sourceContract, newId, newContractNumber, newStartDate, newEndDate, newValueToman, nowIso } = params;
  const updatedSource: CRMCustomerContract = {
    ...sourceContract,
    status: 'renewed',
    updatedAt: nowIso,
  };
  const renewedContract: CRMCustomerContract = {
    ...sourceContract,
    id: newId,
    contractNumber: newContractNumber,
    status: 'active',
    startDate: newStartDate,
    endDate: newEndDate,
    contractValueToman:
      typeof newValueToman === 'number' && newValueToman >= 0
        ? Math.round(newValueToman)
        : sourceContract.contractValueToman,
    renewalCount: sourceContract.renewalCount + 1,
    parentContractId: sourceContract.id,
    signedAt: nowIso,
    terminationReason: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return { updatedSource, renewedContract };
}

/* ==================== 3. Service Case SLA Engine, KB Matching & CSAT ==================== */

export interface ServiceCaseSlaEvaluation {
  policyName: string | null;
  firstResponseTargetHours: number | null;
  resolutionTargetHours: number | null;
  firstResponseDueDate: string | null;
  resolutionDueDate: string | null;
  elapsedHours: number;
  remainingResolutionHours: number | null;
  status: 'met' | 'on_track' | 'at_risk' | 'breached' | 'no_policy';
}

function addHoursToIsoDate(dateIso: string, hours: number): string {
  const baseMs = Date.parse(dateIso.slice(0, 10));
  if (!Number.isFinite(baseMs)) return dateIso.slice(0, 10);
  return new Date(baseMs + hours * 3_600_000).toISOString().slice(0, 10);
}

export function evaluateServiceCaseSla(params: {
  serviceCase: CRMServiceCase;
  policies: CRMSlaPolicy[];
  referenceDateIso: string;
}): ServiceCaseSlaEvaluation {
  const { serviceCase, policies, referenceDateIso } = params;
  const policy = policies.find(
    (p) => p.workspaceId === serviceCase.workspaceId && p.active && p.priority === serviceCase.priority
  );
  if (!policy) {
    return {
      policyName: null,
      firstResponseTargetHours: null,
      resolutionTargetHours: null,
      firstResponseDueDate: null,
      resolutionDueDate: null,
      elapsedHours: 0,
      remainingResolutionHours: null,
      status: 'no_policy',
    };
  }

  const openedMs = Date.parse(serviceCase.openedAt.slice(0, 10));
  const refMs = Date.parse(referenceDateIso.slice(0, 10));
  const endMs =
    serviceCase.resolvedAt || serviceCase.closedAt
      ? Date.parse((serviceCase.resolvedAt ?? serviceCase.closedAt)!.slice(0, 10))
      : refMs;

  const elapsedHours =
    Number.isFinite(openedMs) && Number.isFinite(endMs)
      ? Math.max(0, Math.round((endMs - openedMs) / 3_600_000))
      : 0;

  const firstResponseDueDate = addHoursToIsoDate(serviceCase.openedAt, policy.firstResponseTargetHours);
  const resolutionDueDate = addHoursToIsoDate(serviceCase.openedAt, policy.resolutionTargetHours);
  const remainingResolutionHours = policy.resolutionTargetHours - elapsedHours;

  const isDone =
    serviceCase.status === 'resolved' ||
    serviceCase.status === 'closed' ||
    serviceCase.status === 'cancelled';

  const firstResponseBreached =
    !serviceCase.firstResponseAt && elapsedHours > policy.firstResponseTargetHours;
  const resolutionBreached = elapsedHours > policy.resolutionTargetHours;

  if (isDone) {
    return {
      policyName: policy.name,
      firstResponseTargetHours: policy.firstResponseTargetHours,
      resolutionTargetHours: policy.resolutionTargetHours,
      firstResponseDueDate,
      resolutionDueDate,
      elapsedHours,
      remainingResolutionHours,
      status: resolutionBreached ? 'breached' : 'met',
    };
  }

  let status: ServiceCaseSlaEvaluation['status'] = 'on_track';
  if (firstResponseBreached || resolutionBreached) {
    status = 'breached';
  } else if (remainingResolutionHours <= Math.max(4, Math.round(policy.resolutionTargetHours * 0.25))) {
    status = 'at_risk';
  }

  return {
    policyName: policy.name,
    firstResponseTargetHours: policy.firstResponseTargetHours,
    resolutionTargetHours: policy.resolutionTargetHours,
    firstResponseDueDate,
    resolutionDueDate,
    elapsedHours,
    remainingResolutionHours,
    status,
  };
}

export function runSlaBreachEscalationBatch(params: {
  workspaceId: string;
  cases: CRMServiceCase[];
  policies: CRMSlaPolicy[];
  referenceDateIso: string;
  actorUserId: string;
  actorName: string;
}): {
  updatedCases: CRMServiceCase[];
  createdEvents: CRMServiceCaseEvent[];
  escalatedCaseIds: string[];
} {
  const { workspaceId, cases, policies, referenceDateIso, actorUserId, actorName } = params;
  const escalatedCaseIds: string[] = [];
  const createdEvents: CRMServiceCaseEvent[] = [];

  const updatedCases = cases.map((sc) => {
    if (sc.workspaceId !== workspaceId) return sc;
    if (
      sc.status === 'escalated' ||
      sc.status === 'resolved' ||
      sc.status === 'closed' ||
      sc.status === 'cancelled'
    ) {
      return sc;
    }
    const policy = policies.find((p) => p.workspaceId === workspaceId && p.active && p.priority === sc.priority);
    if (!policy || !policy.autoEscalateOnBreach) return sc;

    const evalRes = evaluateServiceCaseSla({
      serviceCase: sc,
      policies,
      referenceDateIso,
    });
    if (evalRes.status !== 'breached') return sc;

    escalatedCaseIds.push(sc.id);
    createdEvents.push({
      id: `crm-ce-sla-${sc.id}-${Date.now().toString(36)}`,
      workspaceId,
      caseId: sc.id,
      eventType: 'escalated',
      actorUserId,
      actorName,
      summary: `تشدید خودکار به دلیل نقض مهلت «${policy.name}» (${evalRes.elapsedHours} ساعت از ثبت پرونده گذشته است).`,
      isInternal: true,
      createdAt: referenceDateIso,
    });

    return {
      ...sc,
      status: 'escalated' as const,
      escalationReason: `نقض مهلت SLA (${policy.name})`,
      assignedUserId: policy.escalateToUserId ?? sc.assignedUserId,
      updatedAt: referenceDateIso,
    };
  });

  return { updatedCases, createdEvents, escalatedCaseIds };
}

export function matchKnowledgeArticlesForCase(params: {
  serviceCase: CRMServiceCase;
  articles: CRMKnowledgeArticle[];
}): CRMKnowledgeArticle[] {
  const { serviceCase, articles } = params;
  const queryWords = `${serviceCase.subject} ${serviceCase.description}`
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  return articles
    .filter((a) => a.workspaceId === serviceCase.workspaceId && a.published)
    .map((a) => {
      let score = a.relatedCaseTypes.includes(serviceCase.caseType) ? 5 : 0;
      const hay = `${a.title} ${a.summary} ${a.tags.join(' ')}`.toLowerCase();
      for (const word of queryWords) {
        if (hay.includes(word)) score += 2;
      }
      return { article: a, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.article);
}

export function computeCaseSatisfactionMetrics(feedbacks: CRMCaseSatisfactionFeedback[]): {
  count: number;
  avgCsat: number | null;
  npsScore: number | null;
} {
  if (feedbacks.length === 0) return { count: 0, avgCsat: null, npsScore: null };
  const csatSum = feedbacks.reduce((acc, f) => acc + f.csatScore, 0);
  const avgCsat = Math.round((csatSum / feedbacks.length) * 10) / 10;

  let promoters = 0;
  let detractors = 0;
  for (const f of feedbacks) {
    if (f.npsScore >= 9) promoters += 1;
    else if (f.npsScore <= 6) detractors += 1;
  }
  const npsScore = Math.round(((promoters - detractors) / feedbacks.length) * 100);
  return { count: feedbacks.length, avgCsat, npsScore };
}

/* ==================== 4. Template Variable Rendering & Bulk Dispatch Filtering ==================== */

export function renderTemplateText(
  templateBody: string,
  variables: Record<string, string | number | null | undefined>
): string {
  return templateBody.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const val = variables[key];
    return val !== undefined && val !== null && String(val).trim() !== '' ? String(val) : '—';
  });
}

export function filterBulkDispatchRecipients(params: {
  contacts: CRMContact[];
  profiles: CRMContactProfileExtension[];
  channel: CRMBulkDispatchChannel;
}): {
  eligible: CRMContact[];
  skippedOptOut: CRMContact[];
} {
  const eligible: CRMContact[] = [];
  const skippedOptOut: CRMContact[] = [];

  for (const contact of params.contacts) {
    if (contact.status !== 'active') continue;
    const prof = params.profiles.find((p) => p.contactId === contact.id);
    const blocked =
      (params.channel === 'email' && Boolean(prof?.contactPreferences.doNotEmail)) ||
      (params.channel === 'sms' && Boolean(prof?.contactPreferences.doNotCall));

    if (blocked) {
      skippedOptOut.push(contact);
    } else {
      eligible.push(contact);
    }
  }

  return { eligible, skippedOptOut };
}

/* ==================== 5. Customer Journey Funnel Metrics ==================== */

export function computeJourneyFunnelMetrics(journey: CRMCustomerJourney): {
  completionRatePercent: number | null;
  dealConversionRatePercent: number | null;
  stepsCount: number;
} {
  const enrolled = journey.enrolledContactsCount;
  return {
    stepsCount: journey.steps.length,
    completionRatePercent:
      enrolled > 0 ? Math.round((journey.completedContactsCount / enrolled) * 100) : null,
    dealConversionRatePercent:
      enrolled > 0 ? Math.round((journey.convertedDealsCount / enrolled) * 100) : null,
  };
}

/* ==================== 6. Automation Rule Evaluation ==================== */

export function evaluateAutomationRulesForEvent(params: {
  workspaceId: string;
  triggerEvent: CRMAutomationTriggerEvent;
  rules: CRMAutomationRule[];
  context: {
    priority?: string;
    expectedValueToman?: number | null;
    sourceType?: string;
  };
}): Array<{
  rule: CRMAutomationRule;
  matched: boolean;
  actionType: CRMAutomationActionType;
  reason: string;
}> {
  const { workspaceId, triggerEvent, rules, context } = params;
  return rules
    .filter((r) => r.workspaceId === workspaceId && r.active && r.triggerEvent === triggerEvent)
    .map((rule) => {
      let matched = true;
      let reason = 'شرط قاعده برقرار است.';

      if (rule.conditionField === 'priority_high_urgent') {
        matched = context.priority === 'high' || context.priority === 'urgent';
        reason = matched ? 'اولویت زیاد/فوری تأیید شد.' : 'اولویت رکورد کمتر از آستانه rule است.';
      } else if (rule.conditionField === 'expected_value_over_50m') {
        matched = (context.expectedValueToman ?? 0) >= 50_000_000;
        reason = matched ? 'ارزش معامله بالای ۵۰ میلیون تومان است.' : 'ارزش معامله زیر ۵۰ میلیون تومان است.';
      } else if (rule.conditionField === 'source_form_or_landing') {
        matched = context.sourceType === 'form_submission' || context.sourceType === 'campaign';
        reason = matched ? 'منبع ورودی فرم یا کمپین است.' : 'منبع ورودی با شرط تطابق نداشت.';
      }

      return {
        rule,
        matched,
        actionType: rule.actionType,
        reason,
      };
    });
}

/* ==================== 7. Custom Report Builder & Safe CSV Export ==================== */

export interface CustomReportColumnMeta {
  key: string;
  label: string;
  isNumeric?: boolean;
}

export const CUSTOM_REPORT_COLUMNS_BY_SOURCE: Record<CRMCustomReportSource, CustomReportColumnMeta[]> = {
  contacts: [
    { key: 'displayName', label: 'نام مخاطب' },
    { key: 'contactType', label: 'نوع مخاطب' },
    { key: 'jobTitle', label: 'سمت شغلی' },
    { key: 'ownerName', label: 'مسئول' },
    { key: 'source', label: 'منبع جذب' },
    { key: 'status', label: 'وضعیت' },
    { key: 'createdAt', label: 'تاریخ ثبت' },
  ],
  companies: [
    { key: 'name', label: 'نام شرکت' },
    { key: 'companyType', label: 'نوع حساب' },
    { key: 'industry', label: 'صنعت' },
    { key: 'ownerName', label: 'مسئول' },
    { key: 'status', label: 'وضعیت' },
    { key: 'createdAt', label: 'تاریخ ثبت' },
  ],
  leads: [
    { key: 'title', label: 'عنوان سرنخ' },
    { key: 'status', label: 'وضعیت' },
    { key: 'priority', label: 'اولویت' },
    { key: 'sourceType', label: 'منبع' },
    { key: 'assignedUserName', label: 'مسئول' },
    { key: 'score', label: 'امتیاز صلاحیت', isNumeric: true },
    { key: 'expectedValueToman', label: 'ارزش تخمینی (تومان)', isNumeric: true },
  ],
  opportunities: [
    { key: 'title', label: 'عنوان فرصت' },
    { key: 'status', label: 'وضعیت' },
    { key: 'ownerName', label: 'مالک' },
    { key: 'probabilityPercent', label: 'احتمال ٪', isNumeric: true },
    { key: 'expectedValueToman', label: 'ارزش معامله (تومان)', isNumeric: true },
    { key: 'expectedCloseDate', label: 'تاریخ بسته شدن' },
  ],
  proposals: [
    { key: 'proposalNumber', label: 'شماره پیشنهاد' },
    { key: 'customerPartyReference', label: 'مشتری' },
    { key: 'status', label: 'وضعیت' },
    { key: 'revisionNumber', label: 'نسخه', isNumeric: true },
    { key: 'totalToman', label: 'مبلغ کل (تومان)', isNumeric: true },
    { key: 'validUntil', label: 'اعتبار تا' },
  ],
  orders: [
    { key: 'orderNumber', label: 'شماره سفارش' },
    { key: 'customerPartyReference', label: 'مشتری' },
    { key: 'status', label: 'وضعیت' },
    { key: 'orderDate', label: 'تاریخ سفارش' },
    { key: 'totalToman', label: 'مبلغ کل (تومان)', isNumeric: true },
  ],
  contracts: [
    { key: 'contractNumber', label: 'شماره قرارداد' },
    { key: 'title', label: 'عنوان قرارداد' },
    { key: 'status', label: 'وضعیت' },
    { key: 'startDate', label: 'شروع' },
    { key: 'endDate', label: 'پایان' },
    { key: 'contractValueToman', label: 'ارزش قرارداد (تومان)', isNumeric: true },
  ],
  service_cases: [
    { key: 'caseNumber', label: 'شماره پرونده' },
    { key: 'subject', label: 'موضوع' },
    { key: 'caseType', label: 'نوع' },
    { key: 'priority', label: 'اولویت' },
    { key: 'status', label: 'وضعیت' },
    { key: 'assignedUserName', label: 'مسئول' },
    { key: 'openedAt', label: 'تاریخ ثبت' },
  ],
};

export interface CustomReportExecutionResult {
  columns: CustomReportColumnMeta[];
  rows: Array<Record<string, string | number>>;
  groupedSummary: Array<{ groupKey: string; count: number; numericSum: number }>;
  totalRows: number;
}

export function executeCustomCrmReport(params: {
  definition: CRMCustomReportDefinition;
  contacts: CRMContact[];
  companies: CRMCompany[];
  leads: CRMLead[];
  opportunities: CRMOpportunity[];
  proposals: CRMSalesProposal[];
  orders: CRMSalesOrder[];
  contracts: CRMCustomerContract[];
  serviceCases: CRMServiceCase[];
}): CustomReportExecutionResult {
  const { definition } = params;
  const availableCols = CUSTOM_REPORT_COLUMNS_BY_SOURCE[definition.source];
  const columns =
    definition.selectedColumns.length > 0
      ? availableCols.filter((c) => definition.selectedColumns.includes(c.key))
      : availableCols;
  const finalCols = columns.length > 0 ? columns : availableCols;

  let rawObjects: Array<Record<string, string | number>> = [];

  if (definition.source === 'contacts') {
    rawObjects = params.contacts.map((c) => ({
      displayName: c.displayName,
      contactType: c.contactType,
      jobTitle: c.jobTitle || '—',
      ownerName: c.ownerName ?? 'تخصیص‌نیافته',
      source: c.source,
      status: c.status,
      createdAt: c.createdAt,
    }));
  } else if (definition.source === 'companies') {
    rawObjects = params.companies.map((c) => ({
      name: c.name,
      companyType: c.companyType,
      industry: c.industry ?? '—',
      ownerName: c.ownerName ?? 'تخصیص‌نیافته',
      status: c.status,
      createdAt: c.createdAt,
    }));
  } else if (definition.source === 'leads') {
    rawObjects = params.leads.map((l) => ({
      title: l.title,
      status: l.status,
      priority: l.priority,
      sourceType: l.sourceType,
      assignedUserName: l.assignedUserName ?? 'تخصیص‌نیافته',
      score: l.qualification.score,
      expectedValueToman: l.expectedValueToman ?? 0,
    }));
  } else if (definition.source === 'opportunities') {
    rawObjects = params.opportunities.map((o) => ({
      title: o.title,
      status: o.status,
      ownerName: o.ownerName,
      probabilityPercent: o.probabilityPercent,
      expectedValueToman: o.expectedValueToman,
      expectedCloseDate: o.expectedCloseDate ?? '—',
    }));
  } else if (definition.source === 'proposals') {
    rawObjects = params.proposals.map((p) => ({
      proposalNumber: p.proposalNumber,
      customerPartyReference: p.customerPartyReference,
      status: p.status,
      revisionNumber: p.revisionNumber,
      totalToman: p.totalToman,
      validUntil: p.validUntil,
    }));
  } else if (definition.source === 'orders') {
    rawObjects = params.orders.map((o) => ({
      orderNumber: o.orderNumber,
      customerPartyReference: o.customerPartyReference,
      status: o.status,
      orderDate: o.orderDate,
      totalToman: o.totalToman,
    }));
  } else if (definition.source === 'contracts') {
    rawObjects = params.contracts.map((c) => ({
      contractNumber: c.contractNumber,
      title: c.title,
      status: c.status,
      startDate: c.startDate,
      endDate: c.endDate,
      contractValueToman: c.contractValueToman,
    }));
  } else if (definition.source === 'service_cases') {
    rawObjects = params.serviceCases.map((s) => ({
      caseNumber: s.caseNumber,
      subject: s.subject,
      caseType: s.caseType,
      priority: s.priority,
      status: s.status,
      assignedUserName: s.assignedUserName ?? 'تخصیص‌نیافته',
      openedAt: s.openedAt,
    }));
  }

  const filtered =
    definition.statusFilter && definition.statusFilter !== 'all'
      ? rawObjects.filter((r) => String(r.status) === definition.statusFilter)
      : rawObjects;

  const numericCol = finalCols.find((c) => c.isNumeric);
  const groupField = definition.groupByField;
  const groupMap = new Map<string, { count: number; numericSum: number }>();

  if (groupField) {
    for (const row of filtered) {
      const key = String(row[groupField] ?? 'سایر');
      const prev = groupMap.get(key) ?? { count: 0, numericSum: 0 };
      const numVal = numericCol ? Number(row[numericCol.key] ?? 0) : 0;
      groupMap.set(key, {
        count: prev.count + 1,
        numericSum: prev.numericSum + (Number.isFinite(numVal) ? numVal : 0),
      });
    }
  }

  return {
    columns: finalCols,
    rows: filtered,
    groupedSummary: Array.from(groupMap.entries()).map(([groupKey, val]) => ({
      groupKey,
      count: val.count,
      numericSum: val.numericSum,
    })),
    totalRows: filtered.length,
  };
}

function escapeCsvCell(raw: string | number | null | undefined): string {
  const s = raw === null || raw === undefined ? '' : String(raw);
  const formulaSafe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export function buildSafeCsvContent(
  columns: Array<{ key: string; label: string }>,
  rows: Array<Record<string, string | number>>
): string {
  const header = columns.map((c) => escapeCsvCell(c.label)).join(',');
  const lines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(row[c.key])).join(',')
  );
  // UTF-8 BOM for clean Persian rendering in Excel
  return `\uFEFF${[header, ...lines].join('\r\n')}`;
}
