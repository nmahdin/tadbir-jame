import type {
  CRMActivity,
  CRMCompany,
  CRMContact,
  CRMLead,
  CRMLeadStatus,
  CRMOpportunity,
  CRMPipeline,
  CRMPipelineStage,
  CRMStageHistory,
} from '../types';
import { computeWeightedValueToman, isActivityOverdue } from '../rules';
import type { Campaign } from '../../engagement/types';
import type {
  CustomerReceipt as FinanceCustomerReceipt,
  FinanceSalesInvoice,
} from '../../finance/types';
import type {
  CRMActivityExtension,
  CRMAssignmentRule,
  CRMCompanyProfileExtension,
  CRMCompanyRelationKind,
  CRMCompanyRelationship,
  CRMLeadExtension,
  CRMOpportunityExtension,
  CRMProposalItem,
  CRMProposalStatus,
  CRMQualificationCriterion,
  CRMSalesProposal,
  CRMSalesTarget,
  CRMServiceCase,
  CRMServiceCaseStatus,
  CrmV2ComprehensiveReport,
  CrmV2Slice,
} from './types';

/* ==================== Date Utilities ==================== */

export function diffDaysIso(fromIso: string | null | undefined, toIso: string | null | undefined): number | null {
  if (!fromIso || !toIso) return null;
  const a = Date.parse(fromIso.slice(0, 10));
  const b = Date.parse(toIso.slice(0, 10));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

/* ==================== 1. Company Hierarchy Cycle Guard (Section 6) ==================== */

export function canAddCompanyRelationship(params: {
  workspaceId: string;
  fromCompanyId: string;
  toCompanyId: string;
  relationType: CRMCompanyRelationKind;
  companies: CRMCompany[];
  existingRelationships: CRMCompanyRelationship[];
}): { ok: true } | { ok: false; message: string } {
  const { workspaceId, fromCompanyId, toCompanyId, relationType, companies, existingRelationships } = params;

  if (fromCompanyId === toCompanyId) {
    return { ok: false, message: 'یک شرکت نمی‌تواند با خودش ارتباط سازمانی داشته باشد.' };
  }

  const fromCo = companies.find((c) => c.id === fromCompanyId && c.workspaceId === workspaceId && c.status !== 'merged');
  const toCo = companies.find((c) => c.id === toCompanyId && c.workspaceId === workspaceId && c.status !== 'merged');
  if (!fromCo || !toCo) {
    return { ok: false, message: 'هر دو شرکت باید فعال و متعلق به فضای کاری جاری باشند.' };
  }

  const duplicate = existingRelationships.find(
    (r) =>
      r.workspaceId === workspaceId &&
      r.active &&
      r.fromCompanyId === fromCompanyId &&
      r.toCompanyId === toCompanyId &&
      r.relationType === relationType
  );
  if (duplicate) {
    return { ok: false, message: 'این ارتباط میان دو شرکت قبلاً ثبت شده است.' };
  }

  // Enforce acyclic DAG for hierarchical relations (parent / subsidiary)
  if (relationType === 'parent' || relationType === 'subsidiary') {
    // Normalize directed edge as parentId -> childId
    const newParent = relationType === 'parent' ? fromCompanyId : toCompanyId;
    const newChild = relationType === 'parent' ? toCompanyId : fromCompanyId;

    const childrenMap = new Map<string, string[]>();
    const addEdge = (parent: string, child: string) => {
      const list = childrenMap.get(parent) ?? [];
      list.push(child);
      childrenMap.set(parent, list);
    };

    for (const rel of existingRelationships) {
      if (rel.workspaceId !== workspaceId || !rel.active) continue;
      if (rel.relationType === 'parent') {
        addEdge(rel.fromCompanyId, rel.toCompanyId);
      } else if (rel.relationType === 'subsidiary') {
        addEdge(rel.toCompanyId, rel.fromCompanyId);
      }
    }

    // Check if newParent is already reachable from newChild (which would create a cycle)
    const visited = new Set<string>();
    const queue = [newChild];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur === newParent) {
        return {
          ok: false,
          message: 'ثبت این رابطه مادر/زیرمجموعه باعث ایجاد چرخه سلسله‌مراتبی در ساختار شرکت‌ها می‌شود و مجاز نیست.',
        };
      }
      if (visited.has(cur)) continue;
      visited.add(cur);
      for (const next of childrenMap.get(cur) ?? []) {
        queue.push(next);
      }
    }
  }

  return { ok: true };
}

/* ==================== 2. Lead Lifecycle Transition State Machine (Section 7) ==================== */

export type CRMExtendedLeadStage = CRMLeadStatus | 'assigned' | 'nurturing';

const ALLOWED_LEAD_TRANSITIONS: Record<CRMExtendedLeadStage, CRMExtendedLeadStage[]> = {
  new: ['assigned', 'contacted', 'nurturing', 'in_qualification', 'qualified', 'unqualified', 'closed'],
  assigned: ['contacted', 'nurturing', 'in_qualification', 'qualified', 'unqualified', 'closed'],
  contacted: ['nurturing', 'in_qualification', 'qualified', 'unqualified', 'closed'],
  nurturing: ['contacted', 'in_qualification', 'qualified', 'unqualified', 'closed'],
  in_qualification: ['nurturing', 'qualified', 'unqualified', 'closed'],
  qualified: ['converted', 'unqualified', 'closed', 'nurturing'],
  unqualified: ['nurturing', 'in_qualification', 'closed'],
  converted: [], // Terminal: never revert converted lead
  closed: ['nurturing'],
};

export function mapExtendedStageToV1LeadStatus(stage: CRMExtendedLeadStage): CRMLeadStatus {
  if (stage === 'assigned') return 'new';
  if (stage === 'nurturing') return 'contacted';
  return stage;
}

export function canTransitionLeadStage(
  currentStage: CRMExtendedLeadStage,
  nextStage: CRMExtendedLeadStage
): { ok: true } | { ok: false; message: string } {
  if (currentStage === nextStage) return { ok: true };
  if (currentStage === 'converted') {
    return {
      ok: false,
      message: 'سرنخ تبدیل‌شده به فرصت فروش قابل تغییر وضعیت یا بازگشت به مرحله قبل نیست.',
    };
  }
  const allowed = ALLOWED_LEAD_TRANSITIONS[currentStage] ?? [];
  if (!allowed.includes(nextStage)) {
    return {
      ok: false,
      message: `انتقال وضعیت سرنخ از «${currentStage}» به «${nextStage}» طبق چرخه عمر سرنخ مجاز نیست.`,
    };
  }
  return { ok: true };
}

/* ==================== 3. Configurable Weighted Qualification Engine (Section 8) ==================== */

export function evaluateLeadQualificationWeighted(params: {
  criteria: CRMQualificationCriterion[];
  responses: Record<string, string>;
  passScoreThreshold: number;
}): {
  computedWeightedScore: number;
  missingRequiredCriterionIds: string[];
  result: 'qualified' | 'unqualified' | 'needs_more_info';
  answeredWeightPercent: number;
} {
  const activeCriteria = params.criteria.filter((c) => c.active);
  if (activeCriteria.length === 0) {
    return {
      computedWeightedScore: 0,
      missingRequiredCriterionIds: [],
      result: 'needs_more_info',
      answeredWeightPercent: 0,
    };
  }

  const missingRequiredCriterionIds: string[] = [];
  let totalWeight = 0;
  let weightedPointsSum = 0;
  let answeredWeightPercent = 0;

  for (const crit of activeCriteria) {
    const safeWeight = Math.max(0, Math.round(crit.weightPercent));
    totalWeight += safeWeight;
    const selectedVal = params.responses[crit.id];
    const matchedOpt = selectedVal ? crit.options.find((o) => o.value === selectedVal) : undefined;

    if (!matchedOpt) {
      if (crit.requiredForQualification) {
        missingRequiredCriterionIds.push(crit.id);
      }
      // Do NOT fabricate missing data; unanswered criteria contribute 0
      continue;
    }

    answeredWeightPercent += safeWeight;
    weightedPointsSum += safeWeight * Math.max(0, Math.min(100, Math.round(matchedOpt.points)));
  }

  const computedWeightedScore =
    totalWeight > 0 ? Math.round(weightedPointsSum / totalWeight) : 0;

  if (missingRequiredCriterionIds.length > 0) {
    return {
      computedWeightedScore,
      missingRequiredCriterionIds,
      result: 'needs_more_info',
      answeredWeightPercent,
    };
  }

  const result =
    computedWeightedScore >= Math.max(1, Math.min(100, Math.round(params.passScoreThreshold)))
      ? 'qualified'
      : 'unqualified';

  return {
    computedWeightedScore,
    missingRequiredCriterionIds,
    result,
    answeredWeightPercent,
  };
}

/* ==================== 4. Pipeline Stage Safe Removal & Opportunity Migration (Section 9) ==================== */

export function migrateAndRemovePipelineStage(params: {
  stageIdToRemove: string;
  targetMigrationStageId: string | null;
  stages: CRMPipelineStage[];
  opportunities: CRMOpportunity[];
  nowIso: string;
}):
  | {
      ok: true;
      nextStages: CRMPipelineStage[];
      nextOpportunities: CRMOpportunity[];
      migratedCount: number;
    }
  | { ok: false; message: string } {
  const { stageIdToRemove, targetMigrationStageId, stages, opportunities, nowIso } = params;
  const stage = stages.find((s) => s.id === stageIdToRemove);
  if (!stage) return { ok: false, message: 'مرحله مورد نظر یافت نشد.' };
  if (stage.isTerminal) {
    return { ok: false, message: 'مراحل پایانی (Won / Lost) پایپ‌لاین قابل حذف نیستند.' };
  }

  const siblingWorkingStages = stages.filter(
    (s) => s.pipelineId === stage.pipelineId && !s.isTerminal && s.id !== stage.id
  );
  if (siblingWorkingStages.length === 0) {
    return { ok: false, message: 'هر پایپ‌لاین باید حداقل یک مرحله کاری فعال داشته باشد.' };
  }

  const affectedOpps = opportunities.filter((o) => o.stageId === stage.id);
  if (affectedOpps.length > 0) {
    const targetStage = stages.find(
      (s) =>
        s.id === targetMigrationStageId &&
        s.pipelineId === stage.pipelineId &&
        s.id !== stage.id
    );
    if (!targetStage) {
      return {
        ok: false,
        message: `تعداد ${affectedOpps.length} فرصت در این مرحله قرار دارند؛ پیش از حذف باید مرحله مقصد انتقال فرصت‌ها انتخاب شود.`,
      };
    }

    const nextOpportunities = opportunities.map((o) =>
      o.stageId === stage.id
        ? {
            ...o,
            stageId: targetStage.id,
            probabilityPercent: targetStage.defaultProbabilityPercent,
            updatedAt: nowIso,
          }
        : o
    );
    const nextStages = stages
      .filter((s) => s.id !== stage.id)
      .sort((a, b) => a.position - b.position)
      .map((s, idx) =>
        s.pipelineId === stage.pipelineId ? { ...s, position: idx + 1 } : s
      );

    return {
      ok: true,
      nextStages,
      nextOpportunities,
      migratedCount: affectedOpps.length,
    };
  }

  const nextStages = stages.filter((s) => s.id !== stage.id);
  return {
    ok: true,
    nextStages,
    nextOpportunities: opportunities,
    migratedCount: 0,
  };
}

/* ==================== 5. SalesProposal Totals, State Machine & Revisions (Section 12) ==================== */

export function computeProposalItemTotalToman(item: {
  quantity: number;
  unitPriceToman: number;
  discountToman: number;
  taxToman: number;
}): number {
  const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
  const price = Number.isFinite(item.unitPriceToman) ? Math.max(0, Math.round(item.unitPriceToman)) : 0;
  const disc = Number.isFinite(item.discountToman) ? Math.max(0, Math.round(item.discountToman)) : 0;
  const tax = Number.isFinite(item.taxToman) ? Math.max(0, Math.round(item.taxToman)) : 0;
  const gross = Math.round(qty * price);
  return Math.max(0, gross - disc + tax);
}

export function computeProposalTotalsToman(items: Array<Pick<CRMProposalItem, 'quantity' | 'unitPriceToman' | 'discountToman' | 'taxToman'>>): {
  subtotalToman: number;
  discountToman: number;
  taxToman: number;
  totalToman: number;
} {
  let subtotalToman = 0;
  let discountToman = 0;
  let taxToman = 0;
  for (const item of items) {
    const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
    const price = Number.isFinite(item.unitPriceToman) ? Math.max(0, Math.round(item.unitPriceToman)) : 0;
    const disc = Number.isFinite(item.discountToman) ? Math.max(0, Math.round(item.discountToman)) : 0;
    const tax = Number.isFinite(item.taxToman) ? Math.max(0, Math.round(item.taxToman)) : 0;
    subtotalToman += Math.round(qty * price);
    discountToman += disc;
    taxToman += tax;
  }
  const totalToman = Math.max(0, subtotalToman - discountToman + taxToman);
  return { subtotalToman, discountToman, taxToman, totalToman };
}

const PROPOSAL_TRANSITIONS: Record<CRMProposalStatus, CRMProposalStatus[]> = {
  draft: ['pending_approval', 'approved', 'withdrawn'],
  pending_approval: ['approved', 'draft', 'withdrawn'],
  approved: ['presented', 'expired', 'withdrawn'],
  presented: ['accepted', 'rejected', 'expired', 'withdrawn'],
  accepted: [], // Locked commercial decision
  rejected: [],
  expired: [],
  withdrawn: [],
};

export function canTransitionProposalStatus(
  from: CRMProposalStatus,
  to: CRMProposalStatus
): { ok: true } | { ok: false; message: string } {
  if (from === to) return { ok: true };
  const allowed = PROPOSAL_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    return {
      ok: false,
      message: `تغییر وضعیت پیشنهاد از «${from}» به «${to}» مجاز نیست. برای تغییر مفاد پس از تأیید باید نسخه بازنگری جدید (Revision) ایجاد شود.`,
    };
  }
  return { ok: true };
}

export function buildProposalRevisionClone(params: {
  sourceProposal: CRMSalesProposal;
  newProposalId: string;
  actorUserId: string;
  actorName: string;
  nowIso: string;
}): CRMSalesProposal {
  const { sourceProposal, newProposalId, actorUserId, actorName, nowIso } = params;
  const nextRevision = sourceProposal.revisionNumber + 1;
  const clonedItems: CRMProposalItem[] = sourceProposal.items.map((it, idx) => ({
    ...it,
    id: `${newProposalId}-it-${idx + 1}`,
    proposalId: newProposalId,
  }));
  const totals = computeProposalTotalsToman(clonedItems);

  return {
    ...sourceProposal,
    id: newProposalId,
    revisionNumber: nextRevision,
    parentProposalId: sourceProposal.id,
    status: 'draft',
    issueDate: nowIso,
    items: clonedItems,
    ...totals,
    lockedSnapshot: null,
    internalApprovedByName: null,
    internalApprovedAt: null,
    customerDecisionMode: null,
    customerDecisionAt: null,
    customerDecisionNote: null,
    financeInvoiceRequestId: null,
    createdByUserId: actorUserId,
    createdByName: actorName,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/* ==================== 6. ServiceCase State Machine & Metrics (Section 15) ==================== */

const SERVICE_CASE_TRANSITIONS: Record<CRMServiceCaseStatus, CRMServiceCaseStatus[]> = {
  new: ['open', 'waiting_customer', 'waiting_internal', 'escalated', 'resolved', 'cancelled'],
  open: ['waiting_customer', 'waiting_internal', 'escalated', 'resolved', 'cancelled'],
  waiting_customer: ['open', 'waiting_internal', 'escalated', 'resolved', 'cancelled'],
  waiting_internal: ['open', 'waiting_customer', 'escalated', 'resolved', 'cancelled'],
  escalated: ['open', 'waiting_customer', 'waiting_internal', 'resolved', 'cancelled'],
  resolved: ['closed', 'open'], // Reopen explicitly allowed -> returns to 'open'
  closed: ['open'], // Controlled reopen allowed
  cancelled: [],
};

export function canTransitionServiceCaseStatus(
  from: CRMServiceCaseStatus,
  to: CRMServiceCaseStatus
): { ok: true } | { ok: false; message: string } {
  if (from === to) return { ok: true };
  if (!(SERVICE_CASE_TRANSITIONS[from] ?? []).includes(to)) {
    return {
      ok: false,
      message: `انتقال وضعیت پرونده خدمات از «${from}» به «${to}» مجاز نیست.`,
    };
  }
  return { ok: true };
}

/* ==================== 7. Deterministic Assignment Rule Resolver (Section 18) ==================== */

export function resolveAssignmentRuleUser(params: {
  rules: CRMAssignmentRule[];
  workspaceId: string;
  entityType: CRMAssignmentRule['entityType'];
  sourceType?: string;
  priority?: string;
  eligibleWorkspaceUserIds: string[];
  currentOwnerUserId?: string | null;
  ownerLocked?: boolean;
}): {
  matchedRuleId: string | null;
  selectedUserId: string | null;
  nextCursor: number | null;
  blockedByManualLock: boolean;
} {
  const {
    rules,
    workspaceId,
    entityType,
    sourceType,
    priority,
    eligibleWorkspaceUserIds,
    currentOwnerUserId,
    ownerLocked,
  } = params;

  const eligibleSet = new Set(eligibleWorkspaceUserIds);
  const matchingRules = rules
    .filter((r) => r.workspaceId === workspaceId && r.entityType === entityType && r.active)
    .sort((a, b) => a.priorityOrder - b.priorityOrder);

  for (const rule of matchingRules) {
    if (rule.respectManualOwnerLock && ownerLocked && currentOwnerUserId) {
      return {
        matchedRuleId: rule.id,
        selectedUserId: currentOwnerUserId,
        nextCursor: null,
        blockedByManualLock: true,
      };
    }

    const sourceMatch =
      rule.matchSourceTypes.length === 0 ||
      (sourceType ? rule.matchSourceTypes.includes(sourceType) : false);
    const priorityMatch =
      rule.matchPriorities.length === 0 ||
      (priority ? rule.matchPriorities.includes(priority) : false);

    if (!sourceMatch || !priorityMatch) continue;

    const validPool = rule.eligibleUserIds.filter((uid) => eligibleSet.has(uid));
    if (validPool.length === 0) continue;

    const idx = Math.abs(rule.roundRobinCursor) % validPool.length;
    const selectedUserId = validPool[idx];
    const nextCursor = (idx + 1) % validPool.length;

    return {
      matchedRuleId: rule.id,
      selectedUserId,
      nextCursor,
      blockedByManualLock: false,
    };
  }

  return {
    matchedRuleId: null,
    selectedUserId: currentOwnerUserId ?? null,
    nextCursor: null,
    blockedByManualLock: false,
  };
}

/* ==================== 8. Contact Merge Repointing for CRM 2.0 (Section 21) ==================== */

export function repointCrmV2RecordsOnContactMerge(params: {
  v2: CrmV2Slice;
  survivingContactId: string;
  mergedContactId: string;
  nowIso: string;
}): CrmV2Slice {
  const { v2, survivingContactId, mergedContactId, nowIso } = params;

  // Deduplicate stakeholders per opportunity
  const existingOppStakeholders = new Set(
    v2.crmOpportunityStakeholders
      .filter((s) => s.contactId === survivingContactId)
      .map((s) => s.opportunityId)
  );
  const nextStakeholders = v2.crmOpportunityStakeholders
    .map((s) => {
      if (s.contactId !== mergedContactId) return s;
      if (existingOppStakeholders.has(s.opportunityId)) return null;
      existingOppStakeholders.add(s.opportunityId);
      return { ...s, contactId: survivingContactId };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  // Repoint Service Cases
  const nextServiceCases = v2.crmServiceCases.map((sc) =>
    sc.contactId === mergedContactId
      ? { ...sc, contactId: survivingContactId, updatedAt: nowIso }
      : sc
  );

  // Repoint ContactMethodsV2 without duplicating normalizedValue+methodType
  const existingMethods = new Set(
    v2.crmContactMethodsV2
      .filter((m) => m.ownerEntityType === 'contact' && m.ownerEntityId === survivingContactId)
      .map((m) => `${m.methodType}:${m.normalizedValue}`)
  );
  const nextMethods = v2.crmContactMethodsV2
    .map((m) => {
      if (m.ownerEntityType !== 'contact' || m.ownerEntityId !== mergedContactId) return m;
      const key = `${m.methodType}:${m.normalizedValue}`;
      if (existingMethods.has(key)) return null;
      existingMethods.add(key);
      return { ...m, ownerEntityId: survivingContactId, isPrimary: false };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  // Repoint Contact Groups
  const nextGroups = v2.crmContactGroups.map((g) => {
    if (!g.contactIds.includes(mergedContactId)) return g;
    const nextIds = Array.from(
      new Set(g.contactIds.map((id) => (id === mergedContactId ? survivingContactId : id)))
    );
    return { ...g, contactIds: nextIds, updatedAt: nowIso };
  });

  // Repoint Source Links
  const nextSourceLinks = v2.crmSourceLinks.map((sl) =>
    sl.crmEntityType === 'contact' && sl.crmEntityId === mergedContactId
      ? { ...sl, crmEntityId: survivingContactId }
      : sl
  );

  // Mark merged profile inactive
  const nextProfiles = v2.crmContactProfiles.map((p) =>
    p.contactId === mergedContactId
      ? { ...p, lifecycleStatus: 'inactive' as const, updatedAt: nowIso }
      : p
  );

  return {
    ...v2,
    crmOpportunityStakeholders: nextStakeholders,
    crmServiceCases: nextServiceCases,
    crmContactMethodsV2: nextMethods,
    crmContactGroups: nextGroups,
    crmSourceLinks: nextSourceLinks,
    crmContactProfiles: nextProfiles,
  };
}

/* ==================== 9. Sales Target Progress Calculator (Section 19) ==================== */

export function computeSalesTargetProgress(params: {
  target: CRMSalesTarget;
  opportunities: CRMOpportunity[];
  leads: CRMLead[];
  activities: CRMActivity[];
}): { actualValue: number; attainmentPercent: number | null } {
  const { target, opportunities, leads, activities } = params;
  const inPeriod = (iso: string | null | undefined) =>
    Boolean(iso && iso.slice(0, 10) >= target.periodStart && iso.slice(0, 10) <= target.periodEnd);

  const matchOwner = (uid: string | null | undefined) =>
    target.scope !== 'individual' || !target.ownerUserId || uid === target.ownerUserId;

  let actualValue = 0;

  if (target.metric === 'won_deal_value') {
    actualValue = opportunities
      .filter(
        (o) =>
          o.workspaceId === target.workspaceId &&
          o.status === 'won' &&
          matchOwner(o.ownerUserId) &&
          inPeriod(o.closedAt ?? o.updatedAt)
      )
      .reduce((sum, o) => sum + Math.round(o.expectedValueToman), 0);
  } else if (target.metric === 'open_pipeline_value') {
    actualValue = opportunities
      .filter(
        (o) =>
          o.workspaceId === target.workspaceId &&
          o.status === 'open' &&
          matchOwner(o.ownerUserId)
      )
      .reduce((sum, o) => sum + computeWeightedValueToman(o.expectedValueToman, o.probabilityPercent), 0);
  } else if (target.metric === 'lead_conversions') {
    actualValue = leads.filter(
      (l) =>
        l.workspaceId === target.workspaceId &&
        l.status === 'converted' &&
        matchOwner(l.assignedUserId) &&
        inPeriod(l.closedAt ?? l.updatedAt)
    ).length;
  } else if (target.metric === 'completed_activities') {
    actualValue = activities.filter(
      (a) =>
        a.workspaceId === target.workspaceId &&
        a.status === 'completed' &&
        matchOwner(a.assignedUserId) &&
        inPeriod(a.completedAt ?? a.updatedAt)
    ).length;
  }

  const attainmentPercent =
    target.targetValue > 0 ? Math.round((actualValue / target.targetValue) * 100) : null;

  return { actualValue, attainmentPercent };
}

/* ==================== 10. Comprehensive 19-Metric CRM 2.0 Reports Engine (Section 20) ==================== */

export function computeCrmV2ComprehensiveReport(params: {
  workspaceId: string;
  referenceDateIso: string;
  contacts: CRMContact[];
  companies: CRMCompany[];
  companyProfiles: CRMCompanyProfileExtension[];
  leads: CRMLead[];
  leadExtensions: CRMLeadExtension[];
  pipelines: CRMPipeline[];
  stages: CRMPipelineStage[];
  opportunities: CRMOpportunity[];
  opportunityExtensions: CRMOpportunityExtension[];
  stageHistories: CRMStageHistory[];
  proposals: CRMSalesProposal[];
  activities: CRMActivity[];
  activityExtensions: CRMActivityExtension[];
  serviceCases: CRMServiceCase[];
  campaigns: Campaign[];
  financeSalesInvoices?: FinanceSalesInvoice[];
  financeCustomerReceipts?: FinanceCustomerReceipt[];
  filterOwnerUserId?: string;
  filterPipelineId?: string;
}): CrmV2ComprehensiveReport {
  const {
    workspaceId,
    referenceDateIso,
    contacts,
    companies,
    companyProfiles,
    leads,
    stages,
    opportunities,
    stageHistories,
    proposals,
    activities,
    activityExtensions,
    serviceCases,
    campaigns,
    financeSalesInvoices = [],
    financeCustomerReceipts = [],
    filterOwnerUserId,
    filterPipelineId,
  } = params;

  const wsContacts = contacts.filter(
    (c) =>
      c.workspaceId === workspaceId &&
      c.status !== 'merged' &&
      (!filterOwnerUserId || c.ownerUserId === filterOwnerUserId)
  );
  const wsCompanies = companies.filter((c) => c.workspaceId === workspaceId && c.status !== 'merged');
  const wsCompanyProfiles = companyProfiles.filter((p) => p.workspaceId === workspaceId);

  const wsLeads = leads.filter(
    (l) =>
      l.workspaceId === workspaceId &&
      (!filterOwnerUserId || l.assignedUserId === filterOwnerUserId)
  );
  const wsOpps = opportunities.filter(
    (o) =>
      o.workspaceId === workspaceId &&
      (!filterOwnerUserId || o.ownerUserId === filterOwnerUserId) &&
      (!filterPipelineId || o.pipelineId === filterPipelineId)
  );
  const wsProposals = proposals.filter((p) => p.workspaceId === workspaceId);
  const wsActivities = activities.filter(
    (a) =>
      a.workspaceId === workspaceId &&
      (!filterOwnerUserId || a.assignedUserId === filterOwnerUserId)
  );
  const wsCases = serviceCases.filter(
    (c) =>
      c.workspaceId === workspaceId &&
      (!filterOwnerUserId || c.assignedUserId === filterOwnerUserId)
  );
  const wsCampaigns = campaigns.filter((c) => c.workspaceId === workspaceId);

  // 1. Contacts & Companies
  const totalActiveContacts = wsContacts.filter((c) => c.status === 'active').length;
  const totalArchivedContacts = wsContacts.filter((c) => c.status === 'archived').length;
  const totalActiveCompanies = wsCompanies.filter((c) => c.status === 'active').length;

  const monthMap = new Map<string, number>();
  for (const c of wsContacts) {
    const m = c.createdAt.slice(0, 7);
    monthMap.set(m, (monthMap.get(m) ?? 0) + 1);
  }
  const contactGrowthByMonth = [...monthMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));

  const classMap = new Map<string, number>();
  for (const co of wsCompanies.filter((x) => x.status === 'active')) {
    const prof = wsCompanyProfiles.find((p) => p.companyId === co.id);
    const key = prof?.classification ?? co.companyType;
    classMap.set(key, (classMap.get(key) ?? 0) + 1);
  }
  const companiesByClassification = [...classMap.entries()].map(([classification, count]) => ({
    classification,
    count,
  }));

  const activeCustomersCount = wsCompanyProfiles.filter((p) => p.customerStatus === 'active_customer').length;
  const atRiskCustomersCount = wsCompanyProfiles.filter((p) => p.customerStatus === 'at_risk').length;
  const churnedCustomersCount = wsCompanyProfiles.filter((p) => p.customerStatus === 'churned').length;
  const retentionDenom = activeCustomersCount + atRiskCustomersCount + churnedCustomersCount;
  const retentionRatePercent =
    retentionDenom > 0 ? Math.round(((activeCustomersCount + atRiskCustomersCount) / retentionDenom) * 100) : null;

  // 2. Leads
  const leadSrcMap = new Map<string, number>();
  const leadStMap = new Map<string, number>();
  const leadOwnerMap = new Map<string, { ownerName: string; total: number; qualified: number; converted: number }>();

  for (const l of wsLeads) {
    leadSrcMap.set(l.sourceType, (leadSrcMap.get(l.sourceType) ?? 0) + 1);
    leadStMap.set(l.status, (leadStMap.get(l.status) ?? 0) + 1);
    const ownerKey = l.assignedUserName || 'تخصیص‌نیافته';
    const cur = leadOwnerMap.get(ownerKey) ?? { ownerName: ownerKey, total: 0, qualified: 0, converted: 0 };
    cur.total += 1;
    if (l.status === 'qualified' || l.status === 'converted' || l.qualification.result === 'qualified') {
      cur.qualified += 1;
    }
    if (l.status === 'converted') cur.converted += 1;
    leadOwnerMap.set(ownerKey, cur);
  }

  const qualifiedOrConvertedCount = wsLeads.filter(
    (l) => l.status === 'qualified' || l.status === 'converted' || l.qualification.result === 'qualified'
  ).length;
  const convertedLeadsCount = wsLeads.filter((l) => l.status === 'converted').length;

  const qualificationRatePercent =
    wsLeads.length > 0 ? Math.round((qualifiedOrConvertedCount / wsLeads.length) * 100) : null;
  const leadConversionRatePercent =
    wsLeads.length > 0 ? Math.round((convertedLeadsCount / wsLeads.length) * 100) : null;

  // 3. Opportunities, Weighted Forecast, Stage Aging, Sales Cycle & Loss Reasons
  const openOpps = wsOpps.filter((o) => o.status === 'open');
  const wonOpps = wsOpps.filter((o) => o.status === 'won');
  const lostOpps = wsOpps.filter((o) => o.status === 'lost');

  const openPipelineValueToman = openOpps.reduce((s, o) => s + Math.round(o.expectedValueToman), 0);
  const weightedForecastToman = openOpps.reduce(
    (s, o) => s + computeWeightedValueToman(o.expectedValueToman, o.probabilityPercent),
    0
  );
  const wonDealValueToman = wonOpps.reduce((s, o) => s + Math.round(o.expectedValueToman), 0);
  const lostDealValueToman = lostOpps.reduce((s, o) => s + Math.round(o.expectedValueToman), 0);

  const decidedCount = wonOpps.length + lostOpps.length;
  const winRatePercent = decidedCount > 0 ? Math.round((wonOpps.length / decidedCount) * 100) : null;
  const lossRatePercent = decidedCount > 0 ? Math.round((lostOpps.length / decidedCount) * 100) : null;
  const averageDealSizeToman = wonOpps.length > 0 ? Math.round(wonDealValueToman / wonOpps.length) : null;

  const cycleDaysList = wonOpps
    .map((o) => diffDaysIso(o.createdAt, o.closedAt ?? o.updatedAt))
    .filter((d): d is number => d !== null);
  const averageSalesCycleDays =
    cycleDaysList.length > 0
      ? Math.round(cycleDaysList.reduce((a, b) => a + b, 0) / cycleDaysList.length)
      : null;

  const wsStageHistories = stageHistories.filter((h) => h.workspaceId === workspaceId);
  const opportunitiesByStage = stages
    .filter((st) => !filterPipelineId || st.pipelineId === filterPipelineId)
    .map((st) => {
      const inStage = wsOpps.filter((o) => o.stageId === st.id);
      const ages = inStage
        .map((o) => {
          const entered = wsStageHistories
            .filter((h) => h.opportunityId === o.id && h.toStageId === st.id)
            .sort((a, b) => b.changedAt.localeCompare(a.changedAt))[0];
          return diffDaysIso(entered?.changedAt ?? o.createdAt, o.closedAt ?? referenceDateIso);
        })
        .filter((d): d is number => d !== null);

      return {
        stageId: st.id,
        stageName: st.name,
        pipelineId: st.pipelineId,
        count: inStage.length,
        valueToman: inStage.reduce((s, o) => s + Math.round(o.expectedValueToman), 0),
        weightedValueToman: inStage.reduce(
          (s, o) => s + computeWeightedValueToman(o.expectedValueToman, o.probabilityPercent),
          0
        ),
        avgAgingDays: ages.length > 0 ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length) : null,
      };
    })
    .filter((row) => row.count > 0);

  const lossReasonMap = new Map<string, { count: number; valueToman: number }>();
  for (const l of lostOpps) {
    const key = l.lostReason?.trim() || 'ثبت‌نشده';
    const cur = lossReasonMap.get(key) ?? { count: 0, valueToman: 0 };
    cur.count += 1;
    cur.valueToman += Math.round(l.expectedValueToman);
    lossReasonMap.set(key, cur);
  }
  const lossReasonsBreakdown = [...lossReasonMap.entries()].map(([reason, v]) => ({
    reason,
    count: v.count,
    valueToman: v.valueToman,
  }));

  // 4. Proposals
  const decidedProposals = wsProposals.filter((p) => p.status === 'accepted' || p.status === 'rejected');
  const acceptedProposals = wsProposals.filter((p) => p.status === 'accepted');
  const proposalAcceptanceRatePercent =
    decidedProposals.length > 0
      ? Math.round((acceptedProposals.length / decidedProposals.length) * 100)
      : null;
  const acceptedProposalTotalToman = acceptedProposals.reduce((s, p) => s + Math.round(p.totalToman), 0);

  // 5. Authoritative Finance Comparison (Read-Only, strictly separate from CRM Won Deals)
  const financeRecognizedRevenueToman = financeSalesInvoices
    .filter((inv) => inv.workspaceId === workspaceId && inv.status !== 'draft' && inv.status !== 'cancelled')
    .reduce((s, inv) => s + Math.round(inv.totalToman), 0);
  const financeCashCollectedToman = financeCustomerReceipts
    .filter((rec) => rec.workspaceId === workspaceId && rec.status === 'confirmed')
    .reduce((s, rec) => s + Math.round(rec.amountToman), 0);

  // 6. Salesperson & Activities
  const blockedActIds = new Set(
    activityExtensions.filter((e) => e.workspaceId === workspaceId && e.isBlocked).map((e) => e.activityId)
  );
  const completedActs = wsActivities.filter((a) => a.status === 'completed').length;
  const plannedActs = wsActivities.filter((a) => a.status === 'planned' || a.status === 'in_progress').length;
  const overdueActs = wsActivities.filter((a) => isActivityOverdue(a, referenceDateIso)).length;
  const blockedActs = wsActivities.filter((a) => blockedActIds.has(a.id) && a.status !== 'completed').length;
  const activityCompletionRatePercent =
    wsActivities.length > 0 ? Math.round((completedActs / wsActivities.length) * 100) : null;

  const spMap = new Map<
    string,
    {
      ownerUserId: string;
      ownerName: string;
      leadsCount: number;
      openOppsCount: number;
      weightedPipelineToman: number;
      wonValueToman: number;
      completedActivities: number;
      overdueActivities: number;
    }
  >();
  const touchSp = (uid: string | null, name: string | null) => {
    const key = uid || 'unassigned';
    let cur = spMap.get(key);
    if (!cur) {
      cur = {
        ownerUserId: key,
        ownerName: name || 'تخصیص‌نیافته',
        leadsCount: 0,
        openOppsCount: 0,
        weightedPipelineToman: 0,
        wonValueToman: 0,
        completedActivities: 0,
        overdueActivities: 0,
      };
      spMap.set(key, cur);
    }
    return cur;
  };
  for (const l of wsLeads) touchSp(l.assignedUserId, l.assignedUserName).leadsCount += 1;
  for (const o of wsOpps) {
    const sp = touchSp(o.ownerUserId, o.ownerName);
    if (o.status === 'open') {
      sp.openOppsCount += 1;
      sp.weightedPipelineToman += computeWeightedValueToman(o.expectedValueToman, o.probabilityPercent);
    } else if (o.status === 'won') {
      sp.wonValueToman += Math.round(o.expectedValueToman);
    }
  }
  for (const a of wsActivities) {
    const sp = touchSp(a.assignedUserId, a.assignedUserName);
    if (a.status === 'completed') sp.completedActivities += 1;
    if (isActivityOverdue(a, referenceDateIso)) sp.overdueActivities += 1;
  }

  // 7. Campaign Attribution
  const campaignAttribution = wsCampaigns.map((cmp) => {
    const contactSet = new Set<string>();
    const leadSet = new Set<string>();
    const oppSet = new Set<string>();
    let cmpWonCount = 0;
    let cmpWonVal = 0;

    for (const c of wsContacts) {
      if (c.sourceCampaignId === cmp.id) contactSet.add(c.id);
    }
    for (const l of wsLeads) {
      if (l.campaignId === cmp.id) {
        leadSet.add(l.id);
        if (l.contactId) contactSet.add(l.contactId);
      }
    }
    for (const o of wsOpps) {
      if (o.sourceCampaignId === cmp.id) {
        oppSet.add(o.id);
        if (o.contactId) contactSet.add(o.contactId);
        if (o.status === 'won') {
          cmpWonCount += 1;
          cmpWonVal += Math.round(o.expectedValueToman);
        }
      }
    }

    return {
      campaignId: cmp.id,
      campaignName: cmp.name,
      contactsCount: contactSet.size,
      leadsCount: leadSet.size,
      opportunitiesCount: oppSet.size,
      wonCount: cmpWonCount,
      wonValueToman: cmpWonVal,
    };
  });

  // 8. Service Cases Aging & Resolution
  const openCases = wsCases.filter(
    (c) => c.status !== 'resolved' && c.status !== 'closed' && c.status !== 'cancelled'
  );
  const escalatedCases = wsCases.filter((c) => c.status === 'escalated');
  const resolvedCases = wsCases.filter((c) => c.status === 'resolved' || Boolean(c.resolvedAt));
  const closedCases = wsCases.filter((c) => c.status === 'closed');

  const openAges = openCases
    .map((c) => diffDaysIso(c.openedAt, referenceDateIso))
    .filter((d): d is number => d !== null);
  const resolutionDurations = resolvedCases
    .map((c) => diffDaysIso(c.openedAt, c.resolvedAt))
    .filter((d): d is number => d !== null);

  return {
    totalActiveContacts,
    totalArchivedContacts,
    totalActiveCompanies,
    contactGrowthByMonth,
    companiesByClassification,
    customerRetention: {
      activeCustomersCount,
      atRiskCustomersCount,
      churnedCustomersCount,
      retentionRatePercent,
    },
    totalLeads: wsLeads.length,
    leadsBySource: [...leadSrcMap.entries()].map(([source, count]) => ({ source, count })),
    leadsByOwner: [...leadOwnerMap.values()],
    leadsByStatus: [...leadStMap.entries()].map(([status, count]) => ({ status, count })),
    qualificationRatePercent,
    leadConversionRatePercent,
    openOpportunitiesCount: openOpps.length,
    openPipelineValueToman,
    weightedForecastToman,
    wonOpportunitiesCount: wonOpps.length,
    wonDealValueToman,
    lostOpportunitiesCount: lostOpps.length,
    lostDealValueToman,
    winRatePercent,
    lossRatePercent,
    averageDealSizeToman,
    averageSalesCycleDays,
    opportunitiesByStage,
    lossReasonsBreakdown,
    totalProposals: wsProposals.length,
    acceptedProposalsCount: acceptedProposals.length,
    proposalAcceptanceRatePercent,
    acceptedProposalTotalToman,
    financeRecognizedRevenueToman,
    financeCashCollectedToman,
    salespersonPerformance: [...spMap.values()].sort((a, b) => b.wonValueToman - a.wonValueToman),
    activitySummary: {
      total: wsActivities.length,
      completed: completedActs,
      planned: plannedActs,
      overdue: overdueActs,
      blocked: blockedActs,
      completionRatePercent: activityCompletionRatePercent,
    },
    campaignAttribution,
    serviceCaseSummary: {
      total: wsCases.length,
      openCount: openCases.length,
      escalatedCount: escalatedCases.length,
      resolvedCount: resolvedCases.length,
      closedCount: closedCases.length,
      averageOpenAgeDays:
        openAges.length > 0 ? Math.round(openAges.reduce((a, b) => a + b, 0) / openAges.length) : null,
      averageResolutionDays:
        resolutionDurations.length > 0
          ? Math.round(resolutionDurations.reduce((a, b) => a + b, 0) / resolutionDurations.length)
          : null,
    },
  };
}
