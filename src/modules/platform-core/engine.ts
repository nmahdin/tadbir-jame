import type { RegisteredModule, Workspace } from '../../core/types';
import type { EngagementRepositoryState } from '../engagement/types';
import type {
  FinancePurchaseInvoice,
  PayableAllocation,
  ProcurementCommitment,
  SupplierPayment,
} from '../finance/types';
import {
  IntegrityAuditReport,
  IntegrityFinding,
  IntegrityFindingCategory,
  IntegritySeverity,
  ModuleAccessEvaluation,
  PermissionDecision,
  PermissionSubjectContext,
  PlatformDomainEvent,
  PlatformEntityLink,
  PlatformIdentityRecord,
  PlatformModuleKey,
  PlatformPermissionAction,
  ProcGoodsReceipt,
  ProcPurchaseOrder,
  ProcPurchaseRequest,
  ProcPurchaseRequestStatus,
  ProcQuotation,
  ProcRfq,
  ProcSupplierInvoice,
  RecordAuthorizationTarget,
  RepositoryBackupEnvelope,
} from './types';

/* ==========================================================================
 * 1. Unified Authoritative Platform Identity Directory (Section 8)
 *    Keeps Platform Users strictly separate from Employees, Contacts,
 *    Participants, Candidates, Suppliers, and FinancialParties.
 * ========================================================================== */

export const PLATFORM_IDENTITY_DIRECTORY: PlatformIdentityRecord[] = [
  {
    canonicalUserId: 'usr-1001',
    aliasUserIds: ['usr-1001'],
    fullName: 'سارا رضایی',
    email: 'sara.rezaei@tadbir.ir',
    defaultRoleTitle: 'مالک و مدیر عملیات',
    isPlatformAdmin: true,
  },
  {
    canonicalUserId: 'usr-1002',
    aliasUserIds: ['usr-1002', 'usr-2002'],
    fullName: 'امیرحسین کاظمی',
    email: 'a.kazemi@avapars.ir',
    defaultRoleTitle: 'مدیر مالی، اجرا و هماهنگی',
    isPlatformAdmin: false,
  },
  {
    canonicalUserId: 'usr-1003',
    aliasUserIds: ['usr-1003', 'usr-3003'],
    fullName: 'نیلوفر شریفی',
    email: 'n.sharifi@avapars.ir',
    defaultRoleTitle: 'عضو عملیاتی',
    isPlatformAdmin: false,
  },
  {
    canonicalUserId: 'usr-1004',
    aliasUserIds: ['usr-1004'],
    fullName: 'پویا مرادی',
    email: 'p.moradi@avapars.ir',
    defaultRoleTitle: 'عضو سازمان',
    isPlatformAdmin: false,
  },
];

export function resolveCanonicalUserId(userId: string | null | undefined): string | null {
  if (!userId) return null;
  const trimmed = userId.trim();
  const match = PLATFORM_IDENTITY_DIRECTORY.find(
    (u) => u.canonicalUserId === trimmed || u.aliasUserIds.includes(trimmed)
  );
  return match ? match.canonicalUserId : trimmed;
}

export function getPlatformUserProfile(userId: string | null | undefined): PlatformIdentityRecord | null {
  const canonical = resolveCanonicalUserId(userId);
  if (!canonical) return null;
  return PLATFORM_IDENTITY_DIRECTORY.find((u) => u.canonicalUserId === canonical) ?? null;
}

export function isSamePlatformUser(a: string | null | undefined, b: string | null | undefined): boolean {
  const ca = resolveCanonicalUserId(a);
  const cb = resolveCanonicalUserId(b);
  return Boolean(ca && cb && ca === cb);
}

/* ==========================================================================
 * 2. Unified Permission & Module Entitlement/Activation Contract (Sections 10-12)
 * ========================================================================== */

const MODULE_PERMISSION_MAP: Record<string, string> = {
  projects: 'workspace.projects.view',
  tasks: 'workspace.tasks.view',
  calendar: 'workspace.calendar.view',
  goals: 'workspace.goals.view',
  habits: 'workspace.habits.view',
  notes: 'workspace.notes.view',
  finance: 'workspace.finance.view',
  crm: 'workspace.crm.view',
  hrm: 'workspace.hrm.view',
  forms: 'workspace.forms.view',
  workflows: 'workspace.workflows.view',
  meetings: 'workspace.meetings.view',
  content: 'workspace.content.view',
  dam: 'workspace.dam.view',
  chat: 'workspace.chat.view',
  'operational-records': 'workspace.records.view',
  events: 'workspace.events.view',
  competitions: 'workspace.competitions.view',
  challenges: 'workspace.challenges.view',
  surveys: 'workspace.surveys.view',
  campaigns: 'workspace.campaigns.view',
  procurement: 'workspace.procurement.view',
};

export function evaluateModuleAccessForWorkspace(params: {
  moduleKey: string;
  workspace: Workspace | null | undefined;
  catalog: readonly RegisteredModule[];
}): ModuleAccessEvaluation {
  const { moduleKey, workspace, catalog } = params;
  const mod = catalog.find((m) => m.key === moduleKey) ?? null;
  if (!mod) {
    return {
      moduleKey,
      moduleMeta: null,
      status: 'unknown_module',
      allowed: false,
      messageFa: `ماژول «${moduleKey}» در فهرست رسمی ۲۲ ماژول ثبت نشده است.`,
    };
  }
  if (!workspace) {
    return {
      moduleKey,
      moduleMeta: mod,
      status: 'permission_denied',
      allowed: false,
      messageFa: 'فضای کاری فعالی انتخاب نشده است.',
    };
  }
  if (!mod.backendActivationSupported) {
    return {
      moduleKey,
      moduleMeta: mod,
      status: 'unavailable',
      allowed: false,
      messageFa: `ماژول «${mod.titleFa}» در نسخه فعلی آماده فعال‌سازی نیست.`,
    };
  }
  const isEntitled = workspace.entitledModuleKeys.includes(mod.key);
  if (!isEntitled) {
    return {
      moduleKey,
      moduleMeta: mod,
      status: 'not_entitled',
      allowed: false,
      messageFa: `ماژول «${mod.titleFa}» در طرح اشتراک فعلی فضای کاری «${workspace.name}» گنجانده نشده است. داده‌های تاریخی (در صورت وجود) محفوظ می‌مانند.`,
    };
  }
  const isActivated = workspace.activatedModuleKeys.includes(mod.key);
  if (!isActivated) {
    return {
      moduleKey,
      moduleMeta: mod,
      status: 'inactive',
      allowed: false,
      messageFa: `ماژول «${mod.titleFa}» در فضای کاری «${workspace.name}» غیرفعال شده است. کلیه سوابق و داده‌های پیشین شما محفوظ مانده و با فعال‌سازی مجدد بلافاصله در دسترس خواهند بود.`,
    };
  }
  const requiredPerm = mod.requiredPermission || MODULE_PERMISSION_MAP[mod.key];
  const hasPerm =
    !requiredPerm ||
    workspace.myWorkspacePermissions.includes(requiredPerm) ||
    workspace.myWorkspacePermissions.includes('workspace.modules.manage');

  if (!hasPerm) {
    return {
      moduleKey,
      moduleMeta: mod,
      status: 'permission_denied',
      allowed: false,
      messageFa: `نقش فعلی شما در فضای کاری «${workspace.name}» مجوز دسترسی به ماژول «${mod.titleFa}» را ندارد.`,
    };
  }

  return {
    moduleKey,
    moduleMeta: mod,
    status: 'allowed',
    allowed: true,
    messageFa: 'دسترسی مجاز است.',
  };
}

export function evaluatePlatformPermission(
  action: PlatformPermissionAction,
  subject: PermissionSubjectContext,
  target: RecordAuthorizationTarget
): PermissionDecision {
  // Strict Workspace Scope Isolation (Section 9)
  if (subject.workspaceId !== target.workspaceId) {
    return {
      allowed: false,
      reason: 'عدم تطابق محدوده فضای کاری (Workspace Isolation).',
    };
  }

  const isManagerOrAdmin =
    subject.actorRoleKey === 'admin' ||
    subject.actorRoleKey === 'manager' ||
    subject.workspacePermissions.includes('workspace.settings.manage') ||
    subject.workspacePermissions.includes('workspace.modules.manage');

  const isOwner = isSamePlatformUser(subject.actorUserId, target.ownerUserId);
  const isAssignee = isSamePlatformUser(subject.actorUserId, target.assigneeUserId);
  const isExplicitlyAllowed = (target.allowedUserIds ?? []).some((uid) =>
    isSamePlatformUser(uid, subject.actorUserId)
  );

  // Confidential / Private Record Guard
  if (target.visibility === 'private') {
    if (!isOwner && !isExplicitlyAllowed) {
      return {
        allowed: false,
        reason: 'این رکورد خصوصی است و فقط مالک یا افراد مجاز مشخص‌شده به آن دسترسی دارند.',
      };
    }
  }
  if (target.visibility === 'confidential' || target.visibility === 'restricted') {
    if (!isOwner && !isAssignee && !isExplicitlyAllowed && !isManagerOrAdmin) {
      return {
        allowed: false,
        reason: 'دسترسی به رکوردهای محرمانه محدود به مالک، مسئول اجرا و مدیران مجاز است.',
      };
    }
  }

  if (action === 'view') {
    const reqPerm = MODULE_PERMISSION_MAP[target.moduleKey];
    if (
      reqPerm &&
      subject.workspacePermissions.length > 0 &&
      !subject.workspacePermissions.includes(reqPerm) &&
      !isManagerOrAdmin
    ) {
      return { allowed: false, reason: `مجوز مشاهده ماژول ${target.moduleKey} یافت نشد.` };
    }
    return { allowed: true };
  }

  if (action === 'create') {
    if (subject.actorRoleKey === 'viewer') {
      return { allowed: false, reason: 'نقش مشاهده‌گر مجاز به ایجاد رکورد جدید نیست.' };
    }
    return { allowed: true };
  }

  if (action === 'edit') {
    if (subject.actorRoleKey === 'viewer') {
      return { allowed: false, reason: 'نقش مشاهده‌گر مجاز به ویرایش نیست.' };
    }
    if (target.isArchived && !isManagerOrAdmin) {
      return { allowed: false, reason: 'رکورد بایگانی‌شده قابل ویرایش نیست.' };
    }
    return { allowed: true };
  }

  if (action === 'archive') {
    if (!isManagerOrAdmin && !isOwner) {
      return { allowed: false, reason: 'فقط مالک رکورد یا مدیر فضای کاری مجاز به بایگانی است.' };
    }
    return { allowed: true };
  }

  if (action === 'approve' || action === 'manage_module') {
    if (!isManagerOrAdmin) {
      return { allowed: false, reason: 'این عملیات نیازمند سطح دسترسی مدیر فضای کاری است.' };
    }
    return { allowed: true };
  }

  if (action === 'export') {
    if (target.visibility === 'confidential' && !isManagerOrAdmin && !isOwner) {
      return { allowed: false, reason: 'خروجی‌گیری از رکورد محرمانه مجاز نیست.' };
    }
    return { allowed: true };
  }

  return { allowed: false, reason: 'عملیات ناشناخته است.' };
}

export const canViewRecord = (s: PermissionSubjectContext, t: RecordAuthorizationTarget) =>
  evaluatePlatformPermission('view', s, t).allowed;
export const canCreateRecord = (s: PermissionSubjectContext, t: RecordAuthorizationTarget) =>
  evaluatePlatformPermission('create', s, t).allowed;
export const canEditRecord = (s: PermissionSubjectContext, t: RecordAuthorizationTarget) =>
  evaluatePlatformPermission('edit', s, t).allowed;
export const canArchiveRecord = (s: PermissionSubjectContext, t: RecordAuthorizationTarget) =>
  evaluatePlatformPermission('archive', s, t).allowed;
export const canApproveRecord = (s: PermissionSubjectContext, t: RecordAuthorizationTarget) =>
  evaluatePlatformPermission('approve', s, t).allowed;
export const canManageModule = (s: PermissionSubjectContext, t: RecordAuthorizationTarget) =>
  evaluatePlatformPermission('manage_module', s, t).allowed;
export const canExportData = (s: PermissionSubjectContext, t: RecordAuthorizationTarget) =>
  evaluatePlatformPermission('export', s, t).allowed;

/* ==========================================================================
 * 3. Shared Cross-Module Entity Reference & Event Builders (Sections 18, 21)
 * ========================================================================== */

export function validateAndBuildPlatformEntityLink(params: {
  existingLinks: readonly PlatformEntityLink[];
  candidate: Omit<PlatformEntityLink, 'id' | 'createdAt'>;
  sourceWorkspaceId: string;
  targetWorkspaceId: string;
  newId: string;
  nowIso: string;
}): { ok: boolean; link?: PlatformEntityLink; deduplicated?: boolean; error?: string } {
  const { existingLinks, candidate, sourceWorkspaceId, targetWorkspaceId, newId, nowIso } = params;

  if (
    candidate.workspaceId !== sourceWorkspaceId ||
    candidate.workspaceId !== targetWorkspaceId
  ) {
    return {
      ok: false,
      error: 'ایجاد پیوند بین رکوردهای دو فضای کاری متفاوت مجاز نیست (Workspace Isolation).',
    };
  }
  if (
    candidate.sourceModule === candidate.targetModule &&
    candidate.sourceEntityType === candidate.targetEntityType &&
    candidate.sourceEntityId === candidate.targetEntityId
  ) {
    return { ok: false, error: 'پیوند یک رکورد به خودش مجاز نیست.' };
  }

  const duplicate = existingLinks.find(
    (l) =>
      !l.archivedAt &&
      l.workspaceId === candidate.workspaceId &&
      l.sourceModule === candidate.sourceModule &&
      l.sourceEntityId === candidate.sourceEntityId &&
      l.targetModule === candidate.targetModule &&
      l.targetEntityId === candidate.targetEntityId &&
      l.relationshipType === candidate.relationshipType
  );
  if (duplicate) {
    return { ok: true, link: duplicate, deduplicated: true };
  }

  return {
    ok: true,
    deduplicated: false,
    link: {
      ...candidate,
      id: newId,
      createdAt: nowIso,
      archivedAt: null,
    },
  };
}

export function appendPlatformDomainEventIdempotent(
  existingEvents: readonly PlatformDomainEvent[],
  event: PlatformDomainEvent
): { events: PlatformDomainEvent[]; deduplicated: boolean } {
  if (event.idempotencyKey) {
    const dup = existingEvents.find(
      (e) => e.workspaceId === event.workspaceId && e.idempotencyKey === event.idempotencyKey
    );
    if (dup) {
      return { events: [...existingEvents], deduplicated: true };
    }
  }
  return { events: [event, ...existingEvents], deduplicated: false };
}

/* ==========================================================================
 * 4. Procurement 2.0 Domain Engine (Sections 19, 25, 50)
 *    PurchaseRequest -> Workflow Approval -> RFQ -> Quotation -> PO ->
 *    Partial Goods Receipt -> 3-Way Supplier Invoice Match ->
 *    Idempotent Finance Payable Recognition -> Partial Payment
 * ========================================================================== */

export function canTransitionPurchaseRequestStatus(
  from: ProcPurchaseRequestStatus,
  to: ProcPurchaseRequestStatus
): boolean {
  const map: Record<ProcPurchaseRequestStatus, ProcPurchaseRequestStatus[]> = {
    draft: ['pending_approval', 'cancelled'],
    pending_approval: ['approved', 'rejected', 'cancelled'],
    approved: ['rfq_issued', 'ordered', 'cancelled'],
    rejected: ['draft'],
    rfq_issued: ['ordered', 'cancelled'],
    ordered: [],
    cancelled: [],
  };
  return map[from].includes(to);
}

export function buildProcurementPoFromQuotation(params: {
  request: ProcPurchaseRequest;
  rfq: ProcRfq;
  quotation: ProcQuotation;
  existingPos: readonly ProcPurchaseOrder[];
  poId: string;
  commitmentId: string;
  actorUserId: string;
  actorName: string;
  expectedDeliveryDate: string;
  nowIso: string;
}): { ok: boolean; po?: ProcPurchaseOrder; commitment?: ProcurementCommitment; error?: string } {
  const {
    request,
    rfq,
    quotation,
    existingPos,
    poId,
    commitmentId,
    actorUserId,
    actorName,
    expectedDeliveryDate,
    nowIso,
  } = params;

  if (request.workspaceId !== rfq.workspaceId || rfq.workspaceId !== quotation.workspaceId) {
    return { ok: false, error: 'عدم تطابق فضای کاری در اسناد تدارکات.' };
  }
  if (request.status !== 'approved' && request.status !== 'rfq_issued') {
    return { ok: false, error: 'فقط برای درخواست خرید تأییدشده یا استعلام‌دار می‌توان سفارش خرید (PO) صادر کرد.' };
  }

  const wsPos = existingPos.filter((p) => p.workspaceId === request.workspaceId);
  let seq = wsPos.length + 1;
  const year = nowIso.slice(0, 4);
  const used = new Set(wsPos.map((p) => p.poNumber));
  let poNumber = `PO-${year}-${String(seq).padStart(4, '0')}`;
  while (used.has(poNumber)) {
    seq += 1;
    poNumber = `PO-${year}-${String(seq).padStart(4, '0')}`;
  }

  const subtotalToman = Math.trunc(quotation.quantity * quotation.unitPriceToman);
  const taxToman = Math.trunc(Math.round((subtotalToman * quotation.taxPercent) / 100));
  const totalToman = subtotalToman + taxToman;

  const po: ProcPurchaseOrder = {
    id: poId,
    workspaceId: request.workspaceId,
    poNumber,
    purchaseRequestId: request.id,
    rfqId: rfq.id,
    quotationId: quotation.id,
    supplierId: quotation.supplierId,
    supplierName: quotation.supplierName,
    projectId: request.projectId,
    costCenterId: request.costCenterId,
    itemName: request.itemName,
    orderedQuantity: quotation.quantity,
    receivedQuantity: 0,
    unitPriceToman: quotation.unitPriceToman,
    taxPercent: quotation.taxPercent,
    subtotalToman,
    taxToman,
    totalToman,
    expectedDeliveryDate,
    status: 'issued',
    linkedFinanceCommitmentId: commitmentId,
    issuedByUserId: actorUserId,
    issuedByName: actorName,
    issuedAt: nowIso,
  };

  const commitment: ProcurementCommitment = {
    id: commitmentId,
    workspaceId: request.workspaceId,
    sourceType: 'purchase_order',
    sourceId: poId,
    sourceCode: poNumber,
    title: `تعهد خرید ${poNumber} — ${request.itemName}`,
    supplierPartyId: null,
    categoryId: null,
    costCenterId: request.costCenterId,
    projectId: request.projectId,
    campaignId: null,
    committedAmountToman: totalToman,
    status: 'committed_po',
    commitmentDate: nowIso.slice(0, 10),
    linkedPurchaseInvoiceId: null,
  };

  return { ok: true, po, commitment };
}

export function recordPartialGoodsReceiptPure(params: {
  po: ProcPurchaseOrder;
  receivedQuantity: number;
  receivedDate: string;
  inspectorName: string;
  conditionStatus: 'accepted' | 'partial_damage';
  notes: string;
  receiptId: string;
  receiptCode: string;
  nowIso: string;
}): { ok: boolean; updatedPo?: ProcPurchaseOrder; receipt?: ProcGoodsReceipt; error?: string } {
  const { po, receivedQuantity, receivedDate, inspectorName, conditionStatus, notes, receiptId, receiptCode, nowIso } = params;

  if (po.status === 'cancelled' || po.status === 'closed') {
    return { ok: false, error: 'برای سفارش خرید لغو یا بسته‌شده نمی‌توان رسید تحویل ثبت کرد.' };
  }
  const qty = Math.trunc(receivedQuantity);
  if (qty <= 0) {
    return { ok: false, error: 'تعداد تحویلی باید بزرگ‌تر از صفر باشد.' };
  }
  const remaining = po.orderedQuantity - po.receivedQuantity;
  if (qty > remaining) {
    return {
      ok: false,
      error: `تعداد تحویلی (${qty}) از مانده سفارش (${remaining}) بیشتر است.`,
    };
  }

  const nextReceived = po.receivedQuantity + qty;
  const nextStatus = nextReceived >= po.orderedQuantity ? 'received' : 'partially_received';

  const receipt: ProcGoodsReceipt = {
    id: receiptId,
    workspaceId: po.workspaceId,
    receiptCode,
    purchaseOrderId: po.id,
    receivedQuantity: qty,
    receivedDate,
    inspectorName,
    conditionStatus,
    notes,
    createdAt: nowIso,
  };

  return {
    ok: true,
    receipt,
    updatedPo: {
      ...po,
      receivedQuantity: nextReceived,
      status: nextStatus,
    },
  };
}

export function validateSupplierInvoiceThreeWayMatch(params: {
  po: ProcPurchaseOrder;
  invoicedQuantity: number;
  unitPriceToman: number;
  alreadyInvoicedQuantity: number;
}): {
  matched: boolean;
  matchingStatus: ProcSupplierInvoice['matchingStatus'];
  notes: string;
} {
  const { po, invoicedQuantity, unitPriceToman, alreadyInvoicedQuantity } = params;
  const maxInvoiceableQty = po.receivedQuantity - alreadyInvoicedQuantity;

  if (invoicedQuantity <= 0 || invoicedQuantity > maxInvoiceableQty) {
    return {
      matched: false,
      matchingStatus: 'quantity_mismatch',
      notes: `مغایرت تعداد: تعداد فاکتور (${invoicedQuantity}) بیش از کالای تحویل‌شده و فاکتورنشده (${Math.max(0, maxInvoiceableQty)}) است.`,
    };
  }
  if (Math.trunc(unitPriceToman) !== Math.trunc(po.unitPriceToman)) {
    return {
      matched: false,
      matchingStatus: 'price_mismatch',
      notes: `مغایرت قیمت واحد: قیمت فاکتور (${unitPriceToman}) با قیمت مصوب سفارش خرید (${po.unitPriceToman}) برابر نیست.`,
    };
  }
  return {
    matched: true,
    matchingStatus: 'matched',
    notes: 'تطبیق سه‌جانبه (PO ↔ رسید کالا ↔ فاکتور تأمین‌کننده) با موفقیت تأیید شد.',
  };
}

export function recognizeProcurementPayableInFinanceIdempotent(params: {
  supplierInvoice: ProcSupplierInvoice;
  po: ProcPurchaseOrder;
  existingFinanceInvoices: readonly FinancePurchaseInvoice[];
  financialPartyId: string;
  expenseAccountId: string;
  financeInvoiceId: string;
  financeInvoiceNumber: string;
  actorUserId: string;
  nowIso: string;
}): {
  ok: boolean;
  deduplicated?: boolean;
  financeInvoice?: FinancePurchaseInvoice;
  updatedSupplierInvoice?: ProcSupplierInvoice;
  error?: string;
} {
  const {
    supplierInvoice,
    po,
    existingFinanceInvoices,
    financialPartyId,
    expenseAccountId,
    financeInvoiceId,
    financeInvoiceNumber,
    actorUserId,
    nowIso,
  } = params;

  if (supplierInvoice.matchingStatus !== 'matched') {
    return {
      ok: false,
      error: 'فقط فاکتور تأمین‌کننده‌ای که تطبیق سه‌جانبه (3-Way Match) آن تأیید شده مجاز به شناسایی در حساب‌های پرداختنی است.',
    };
  }

  // Strictly Idempotent check by procurementSupplierInvoiceId
  const existing = existingFinanceInvoices.find(
    (fi) =>
      fi.workspaceId === supplierInvoice.workspaceId &&
      fi.procurementSupplierInvoiceId === supplierInvoice.id
  );
  if (existing) {
    return {
      ok: true,
      deduplicated: true,
      financeInvoice: existing,
      updatedSupplierInvoice: {
        ...supplierInvoice,
        status:
          supplierInvoice.status === 'paid' || supplierInvoice.status === 'partially_paid'
            ? supplierInvoice.status
            : 'recognized_in_finance',
        linkedFinancePurchaseInvoiceId: existing.id,
      },
    };
  }

  const finInv: FinancePurchaseInvoice = {
    id: financeInvoiceId,
    workspaceId: supplierInvoice.workspaceId,
    invoiceNumber: financeInvoiceNumber,
    financialPartyId,
    issueDate: supplierInvoice.issueDate,
    dueDate: supplierInvoice.dueDate,
    status: 'recognized',
    subtotalToman: supplierInvoice.subtotalToman,
    discountToman: 0,
    taxToman: supplierInvoice.taxToman,
    totalToman: supplierInvoice.totalToman,
    taxSnapshot: {
      taxRuleId: null,
      taxRuleName: 'مالیات تدارکات',
      ratePercent: po.taxPercent,
      isExempt: po.taxPercent === 0,
      taxAmountToman: supplierInvoice.taxToman,
    },
    lines: [
      {
        id: `${financeInvoiceId}-l1`,
        purchaseInvoiceId: financeInvoiceId,
        description: `${po.poNumber} · ${po.itemName}`,
        quantity: supplierInvoice.invoicedQuantity,
        unitCostToman: supplierInvoice.unitPriceToman,
        discountToman: 0,
        taxRuleId: null,
        taxRatePercent: po.taxPercent,
        taxAmountToman: supplierInvoice.taxToman,
        lineTotalToman: supplierInvoice.totalToman,
        expenseOrAssetAccountId: expenseAccountId,
        costCenterId: po.costCenterId,
        projectId: po.projectId,
        campaignId: null,
      },
    ],
    journalEntryId: null,
    procurementSupplierInvoiceId: supplierInvoice.id,
    procurementPoId: po.id,
    matchingStatus: 'matched',
    costCenterId: po.costCenterId,
    projectId: po.projectId,
    campaignId: null,
    notes: `شناسایی یکتا از فاکتور تأمین‌کننده ${supplierInvoice.supplierInvoiceNumber} (سفارش ${po.poNumber})`,
    createdByUserId: actorUserId,
    approvedByUserId: actorUserId,
    createdAt: nowIso,
  };

  return {
    ok: true,
    deduplicated: false,
    financeInvoice: finInv,
    updatedSupplierInvoice: {
      ...supplierInvoice,
      status: 'recognized_in_finance',
      linkedFinancePurchaseInvoiceId: finInv.id,
    },
  };
}

export function buildProcurementPartialPayment(params: {
  supplierInvoice: ProcSupplierInvoice;
  financeInvoice: FinancePurchaseInvoice;
  amountToman: number;
  treasuryAccountId: string;
  paymentId: string;
  paymentNumber: string;
  allocationId: string;
  paymentDate: string;
  actorUserId: string;
  nowIso: string;
}): {
  ok: boolean;
  payment?: SupplierPayment;
  allocation?: PayableAllocation;
  updatedFinanceInvoice?: FinancePurchaseInvoice;
  updatedSupplierInvoice?: ProcSupplierInvoice;
  remainingBalanceToman?: number;
  error?: string;
} {
  const {
    supplierInvoice,
    financeInvoice,
    amountToman,
    treasuryAccountId,
    paymentId,
    paymentNumber,
    allocationId,
    paymentDate,
    actorUserId,
    nowIso,
  } = params;

  const payAmt = Math.trunc(amountToman);
  const outstanding = Math.max(0, supplierInvoice.totalToman - supplierInvoice.paidAmountToman);
  if (payAmt <= 0) {
    return { ok: false, error: 'مبلغ پرداخت باید بزرگ‌تر از صفر باشد.' };
  }
  if (payAmt > outstanding) {
    return { ok: false, error: `مبلغ پرداخت (${payAmt}) از مانده بدهی (${outstanding}) بیشتر است.` };
  }

  const nextPaid = supplierInvoice.paidAmountToman + payAmt;
  const remaining = supplierInvoice.totalToman - nextPaid;
  const isFullyPaid = remaining === 0;

  const payment: SupplierPayment = {
    id: paymentId,
    workspaceId: supplierInvoice.workspaceId,
    paymentNumber,
    financialPartyId: financeInvoice.financialPartyId,
    treasuryAccountId,
    paymentDate,
    amountToman: payAmt,
    methodLabel: 'حواله بانکی (شبیه‌سازی محلی)',
    referenceCode: `PAY-${supplierInvoice.supplierInvoiceNumber}`,
    status: 'confirmed',
    journalEntryId: null,
    treasuryTransactionId: null,
    notes: `پرداخت ${isFullyPaid ? 'کامل' : 'جزئی'} بابت فاکتور ${supplierInvoice.supplierInvoiceNumber}`,
    createdByUserId: actorUserId,
    createdAt: nowIso,
  };

  const allocation: PayableAllocation = {
    id: allocationId,
    workspaceId: supplierInvoice.workspaceId,
    paymentId,
    purchaseInvoiceId: financeInvoice.id,
    amountToman: payAmt,
    status: 'active',
    createdAt: nowIso,
  };

  return {
    ok: true,
    payment,
    allocation,
    remainingBalanceToman: remaining,
    updatedFinanceInvoice: {
      ...financeInvoice,
      status: isFullyPaid ? 'paid' : 'partially_paid',
    },
    updatedSupplierInvoice: {
      ...supplierInvoice,
      paidAmountToman: nextPaid,
      status: isFullyPaid ? 'paid' : 'partially_paid',
    },
  };
}

/* ==========================================================================
 * 5. Platform-Wide Data Integrity Audit & Safe Recovery (Sections 36, 57)
 * ========================================================================== */

export function runPlatformIntegrityAudit(params: {
  repo: EngagementRepositoryState;
  knownWorkspaceIds: readonly string[];
  nowIso: string;
}): IntegrityAuditReport {
  const { repo, knownWorkspaceIds, nowIso } = params;
  const wsSet = new Set(knownWorkspaceIds);
  const findings: IntegrityFinding[] = [];
  let totalChecksRun = 0;

  const addFinding = (f: Omit<IntegrityFinding, 'id'>) => {
    findings.push({
      ...f,
      id: `aud-${findings.length + 1}-${f.checkCode}`,
    });
  };

  // Helper: check duplicate IDs & missing workspaceId in a collection
  const auditCollectionIdsAndWorkspace = (
    moduleKey: string,
    entityType: string,
    items: readonly { id?: string; workspaceId?: string }[] | undefined
  ) => {
    totalChecksRun += 1;
    if (!Array.isArray(items)) return;
    const seen = new Set<string>();
    for (const item of items) {
      if (!item || typeof item !== 'object') {
        addFinding({
          workspaceId: null,
          moduleKey,
          checkCode: 'MALFORMED_RECORD',
          severity: 'critical',
          category: 'unrecoverable',
          entityType,
          entityId: 'unknown',
          titleFa: `رکورد معیوب در ${entityType}`,
          detailFa: 'ساختار رکورد ذخیره‌شده با الگوی معتبر مطابقت ندارد و بدون حذف خودکار گزارش شد.',
          suggestedActionFa: 'از نسخه پشتیبان بازیابی کنید یا رکورد را در گزارش بررسی نمایید.',
        });
        continue;
      }
      if (item.id) {
        if (seen.has(item.id)) {
          addFinding({
            workspaceId: item.workspaceId ?? null,
            moduleKey,
            checkCode: 'DUPLICATE_ID',
            severity: 'critical',
            category: 'user_choice',
            entityType,
            entityId: item.id,
            titleFa: `شناسه داخلی تکراری در ${entityType}`,
            detailFa: `شناسه «${item.id}» بیش از یک بار ثبت شده است.`,
            suggestedActionFa: 'رکورد تکراری را بررسی و ادغام یا بایگانی کنید.',
          });
        }
        seen.add(item.id);
      }
      if (item.workspaceId && wsSet.size > 0 && !wsSet.has(item.workspaceId)) {
        addFinding({
          workspaceId: item.workspaceId,
          moduleKey,
          checkCode: 'UNKNOWN_WORKSPACE',
          severity: 'warning',
          category: 'historical_preserved',
          entityType,
          entityId: item.id || 'unknown',
          titleFa: `ارجاع به فضای کاری ناشناخته (${item.workspaceId})`,
          detailFa: `رکورد ${entityType} به فضای کاری «${item.workspaceId}» متصل است که در فهرست فضاهای فعال نیست.`,
          suggestedActionFa: 'رکورد برای تحلیل تاریخی حفظ شده است.',
        });
      }
    }
  };

  auditCollectionIdsAndWorkspace('forms', 'FormDefinition', repo.forms);
  auditCollectionIdsAndWorkspace('registrations', 'RegistrationRecord', repo.registrations);
  auditCollectionIdsAndWorkspace('crm', 'CrmLead', repo.crmLeads);
  auditCollectionIdsAndWorkspace('hrm', 'HrmEmployee', repo.hrmEmployees);
  auditCollectionIdsAndWorkspace('projects', 'PmProject', repo.pmProjects);
  auditCollectionIdsAndWorkspace('tasks', 'PmTask', repo.pmTasks);
  auditCollectionIdsAndWorkspace('calendar', 'CalendarEntry', repo.calEntries);
  auditCollectionIdsAndWorkspace('meetings', 'Meeting', repo.mtgMeetings);
  auditCollectionIdsAndWorkspace('goals', 'Goal', repo.ghGoals);
  auditCollectionIdsAndWorkspace('habits', 'Habit', repo.ghHabits);
  auditCollectionIdsAndWorkspace('notes', 'Note', repo.koNotes);
  auditCollectionIdsAndWorkspace('dam', 'DigitalAsset', repo.koAssets);
  auditCollectionIdsAndWorkspace('content', 'ContentItem', repo.koContentItems);
  auditCollectionIdsAndWorkspace('chat', 'ChatConversation', repo.chatConversations);
  auditCollectionIdsAndWorkspace('operational-records', 'OperationalRecord', repo.opsRecords);
  auditCollectionIdsAndWorkspace('workflows', 'WorkflowInstance', repo.workflowInstances);
  auditCollectionIdsAndWorkspace('finance', 'JournalEntry', repo.financeJournals);
  auditCollectionIdsAndWorkspace('procurement', 'ProcPurchaseOrder', repo.procPurchaseOrders);

  // Check 1: Duplicate Operational Record numbers per workspace
  totalChecksRun += 1;
  const opsNumSet = new Set<string>();
  for (const r of repo.opsRecords ?? []) {
    const key = `${r.workspaceId}::${r.recordNumber}`;
    if (opsNumSet.has(key)) {
      addFinding({
        workspaceId: r.workspaceId,
        moduleKey: 'operational-records',
        checkCode: 'DUPLICATE_BUSINESS_CODE',
        severity: 'critical',
        category: 'user_choice',
        entityType: 'OperationalRecord',
        entityId: r.id,
        titleFa: `شماره پرونده تکراری (${r.recordNumber})`,
        detailFa: `شماره کسب‌وکار ${r.recordNumber} در فضای کاری ${r.workspaceId} تکرار شده است.`,
        suggestedActionFa: 'تداخل شماره پرونده را بررسی و اصلاح نمایید.',
      });
    }
    opsNumSet.add(key);
  }

  // Check 2: Finance Posted Journal Balance (Debit === Credit)
  totalChecksRun += 1;
  for (const j of repo.financeJournals ?? []) {
    if (j.status !== 'posted') continue;
    const lines = (repo.financeJournalLines ?? []).filter((l) => l.journalEntryId === j.id);
    const debit = lines.reduce((s, l) => s + Math.trunc(l.debitToman || 0), 0);
    const credit = lines.reduce((s, l) => s + Math.trunc(l.creditToman || 0), 0);
    if (debit !== credit || lines.length === 0) {
      addFinding({
        workspaceId: j.workspaceId,
        moduleKey: 'finance',
        checkCode: 'UNBALANCED_JOURNAL',
        severity: 'critical',
        category: 'user_choice',
        entityType: 'JournalEntry',
        entityId: j.id,
        titleFa: `سند حسابداری نامتوازن (${j.journalNumber})`,
        detailFa: `جمع بدهکار (${debit}) با جمع بستانکار (${credit}) برابر نیست.`,
        suggestedActionFa: 'با ثبت سند اصلاحی یا معکوس، تراز دفتر کل را برقرار کنید.',
      });
    }
  }

  // Check 3: Registration Overcapacity
  totalChecksRun += 1;
  for (const prog of repo.registrationPrograms ?? []) {
    if (typeof prog.capacity === 'number' && prog.capacity > 0) {
      const approved = (repo.registrations ?? []).filter(
        (r) => r.programId === prog.id && r.status === 'approved'
      ).length;
      if (approved > prog.capacity) {
        addFinding({
          workspaceId: prog.workspaceId,
          moduleKey: 'registrations',
          checkCode: 'REGISTRATION_OVERCAPACITY',
          severity: 'warning',
          category: 'user_choice',
          entityType: 'RegistrationProgram',
          entityId: prog.id,
          titleFa: `عبور از ظرفیت برنامه ثبت‌نام (${prog.title})`,
          detailFa: `تعداد تأییدشده (${approved}) از ظرفیت مصوب (${prog.capacity}) بیشتر است.`,
          suggestedActionFa: 'ظرفیت برنامه را افزایش دهید یا وضعیت ثبت‌نام‌های مازاد را بازبینی کنید.',
        });
      }
    }
  }

  // Check 4: DAM AssetUsageReference pointing to missing Asset
  totalChecksRun += 1;
  const assetIds = new Set((repo.koAssets ?? []).map((a) => a.id));
  for (const u of repo.koAssetUsageRefs ?? []) {
    if (!assetIds.has(u.assetId)) {
      addFinding({
        workspaceId: u.workspaceId,
        moduleKey: 'dam',
        checkCode: 'ORPHAN_ASSET_USAGE',
        severity: 'warning',
        category: 'auto_repairable',
        entityType: 'AssetUsageReference',
        entityId: u.id,
        titleFa: 'ارجاع مصرف به دارایی دیجیتال ناموجود',
        detailFa: `ارجاع مصرف «${u.sourceEntityTitle}» به شناسه دارایی «${u.assetId}» اشاره دارد که یافت نشد.`,
        suggestedActionFa: 'می‌توانید ارجاع یتیم را با تعمیر ایمن نشانه‌گذاری/پاکسازی کنید.',
      });
    }
  }

  // Check 5: Meeting Action Item -> PmTask cross-module reference validity
  totalChecksRun += 1;
  const taskIds = new Set((repo.pmTasks ?? []).map((t) => t.id));
  for (const act of repo.mtgActionItems ?? []) {
    if (act.taskId && !taskIds.has(act.taskId)) {
      addFinding({
        workspaceId: act.workspaceId,
        moduleKey: 'meetings',
        checkCode: 'BROKEN_MEETING_TASK_LINK',
        severity: 'warning',
        category: 'historical_preserved',
        entityType: 'MeetingActionItem',
        entityId: act.id,
        titleFa: `پیوند وظیفه مفقود در مصوبه جلسه (${act.title})`,
        detailFa: `شناسه وظیفه متصل «${act.taskId}» در ماژول وظایف یافت نشد.`,
        suggestedActionFa: 'پیوند برای سابقه تاریخی حفظ شده یا قابل اتصال مجدد است.',
      });
    }
  }

  // Check 6: OperationalRecord -> SchemaVersion reference
  totalChecksRun += 1;
  const schemaIds = new Set((repo.opsSchemaVersions ?? []).map((s) => s.id));
  for (const rec of repo.opsRecords ?? []) {
    if (!schemaIds.has(rec.schemaVersionId)) {
      addFinding({
        workspaceId: rec.workspaceId,
        moduleKey: 'operational-records',
        checkCode: 'MISSING_SCHEMA_VERSION',
        severity: 'critical',
        category: 'unrecoverable',
        entityType: 'OperationalRecord',
        entityId: rec.id,
        titleFa: `اسکیمای مفقود برای پرونده ${rec.recordNumber}`,
        detailFa: `اسکیما نسخه «${rec.schemaVersionId}» در مخزن یافت نشد.`,
        suggestedActionFa: 'اسکیمای مفقود را از نسخه پشتیبان بازیابی کنید.',
      });
    }
  }

  // Check 7: Procurement SupplierInvoice -> FinancePurchaseInvoice linkage consistency
  totalChecksRun += 1;
  const finPurIds = new Set((repo.financePurchaseInvoices ?? []).map((i) => i.id));
  for (const sinv of repo.procSupplierInvoices ?? []) {
    if (sinv.linkedFinancePurchaseInvoiceId && !finPurIds.has(sinv.linkedFinancePurchaseInvoiceId)) {
      addFinding({
        workspaceId: sinv.workspaceId,
        moduleKey: 'procurement',
        checkCode: 'BROKEN_PROC_FINANCE_LINK',
        severity: 'critical',
        category: 'user_choice',
        entityType: 'ProcSupplierInvoice',
        entityId: sinv.id,
        titleFa: `ارجاع مالی مفقود در فاکتور تأمین‌کننده ${sinv.supplierInvoiceNumber}`,
        detailFa: `فاکتور پرداختنی متصل «${sinv.linkedFinancePurchaseInvoiceId}» در ماژول مالی یافت نشد.`,
        suggestedActionFa: 'مجدداً فاکتور را در ماژول مالی شناسایی یا از پشتیبان بازیابی کنید.',
      });
    }
  }

  // Check 8: WorkflowInstance -> WorkflowVersion reference
  totalChecksRun += 1;
  const wfVerIds = new Set((repo.workflowVersions ?? []).map((v) => v.id));
  for (const inst of repo.workflowInstances ?? []) {
    if (inst.workflowVersionId && !wfVerIds.has(inst.workflowVersionId)) {
      addFinding({
        workspaceId: inst.workspaceId,
        moduleKey: 'workflows',
        checkCode: 'MISSING_WORKFLOW_VERSION',
        severity: 'warning',
        category: 'historical_preserved',
        entityType: 'WorkflowInstance',
        entityId: inst.id,
        titleFa: `نسخه گردش کار مفقود (${inst.workflowNameSnapshot || inst.id})`,
        detailFa: `نسخه «${inst.workflowVersionId}» یافت نشد؛ اجرای تاریخی حفظ شده است.`,
        suggestedActionFa: 'برای ممیزی تاریخی نگهداری می‌شود.',
      });
    }
  }

  const countsByCategory: Record<IntegrityFindingCategory, number> = {
    auto_repairable: 0,
    user_choice: 0,
    historical_preserved: 0,
    unrecoverable: 0,
  };
  const countsBySeverity: Record<IntegritySeverity, number> = {
    critical: 0,
    warning: 0,
    info: 0,
  };
  for (const f of findings) {
    countsByCategory[f.category] += 1;
    countsBySeverity[f.severity] += 1;
  }

  const moduleRecordCounts: Record<string, number> = {
    projects: (repo.pmProjects ?? []).length,
    tasks: (repo.pmTasks ?? []).length,
    calendar: (repo.calEntries ?? []).length,
    goals: (repo.ghGoals ?? []).length,
    habits: (repo.ghHabits ?? []).length,
    notes: (repo.koNotes ?? []).length,
    finance: (repo.financeJournals ?? []).length + (repo.financeSalesInvoices ?? []).length + (repo.financePurchaseInvoices ?? []).length,
    crm: (repo.crmLeads ?? []).length + (repo.crmContacts ?? []).length + (repo.crmCompanies ?? []).length + (repo.crmOpportunities ?? []).length,
    hrm: (repo.hrmEmployees ?? []).length + (repo.hrmLeaveRequests ?? []).length,
    forms: (repo.forms ?? []).length + (repo.formSubmissions ?? []).length,
    workflows: (repo.workflowDefinitions ?? []).length + (repo.workflowInstances ?? []).length,
    meetings: (repo.mtgMeetings ?? []).length,
    content: (repo.koContentItems ?? []).length,
    dam: (repo.koAssets ?? []).length,
    chat: (repo.chatConversations ?? []).length + (repo.chatMessages ?? []).length,
    'operational-records': (repo.opsRecords ?? []).length,
    events: (repo.events ?? []).length,
    competitions: (repo.competitions ?? []).length,
    challenges: (repo.challenges ?? []).length,
    surveys: (repo.surveys ?? []).length,
    campaigns: (repo.campaigns ?? []).length,
    procurement: (repo.procPurchaseRequests ?? []).length + (repo.procPurchaseOrders ?? []).length,
  };

  return {
    executedAt: nowIso,
    schemaVersion: repo.schemaVersion,
    totalChecksRun,
    healthyChecks: Math.max(0, totalChecksRun - findings.length),
    findings,
    countsByCategory,
    countsBySeverity,
    moduleRecordCounts,
  };
}

export function applySafeAutoRepairs(repo: EngagementRepositoryState): {
  repairedRepo: EngagementRepositoryState;
  repairedCount: number;
  summaryLines: string[];
} {
  const assetIds = new Set((repo.koAssets ?? []).map((a) => a.id));
  const validUsageRefs = (repo.koAssetUsageRefs ?? []).filter((u) => assetIds.has(u.assetId));
  const removedOrphanUsages = (repo.koAssetUsageRefs ?? []).length - validUsageRefs.length;

  const summaryLines: string[] = [];
  if (removedOrphanUsages > 0) {
    summaryLines.push(`${removedOrphanUsages} ارجاع یتیم مصرف دارایی DAM پاکسازی ایمن شد (بدون حذف هیچ دارایی یا محتوایی).`);
  }

  return {
    repairedRepo:
      removedOrphanUsages > 0 ? { ...repo, koAssetUsageRefs: validUsageRefs } : repo,
    repairedCount: removedOrphanUsages,
    summaryLines,
  };
}

/* ==========================================================================
 * 6. Full Repository Recovery Backup & Validated Restore (Sections 15, 34, 57)
 * ========================================================================== */

export function buildRepositoryBackupSnapshot(
  repo: EngagementRepositoryState,
  activeWorkspaceId: string,
  nowIso: string
): RepositoryBackupEnvelope {
  const counts: Record<string, number> = {};
  for (const [key, val] of Object.entries(repo)) {
    if (Array.isArray(val)) counts[key] = val.length;
  }
  return {
    format: 'tadbir_comprehensive_backup_v1',
    exportedAt: nowIso,
    schemaVersion: repo.schemaVersion,
    activeWorkspaceId,
    noteFa:
      'نسخه پشتیبان فراداده و رکوردهای مخزن محلی تدبیر جامع. فایل‌های باینری دارایی‌های DAM در localStorage ذخیره نمی‌شوند و فقط فراداده آن‌ها صادر شده است.',
    collectionCounts: counts,
    repositoryState: repo,
  };
}

export function validateRepositoryBackupJson(rawText: string): {
  ok: boolean;
  envelope?: RepositoryBackupEnvelope;
  errors: string[];
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<RepositoryBackupEnvelope> & Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, errors: ['ساختار JSON معتبر نیست.'] };
    }
    const candidateState =
      parsed.format === 'tadbir_comprehensive_backup_v1' && parsed.repositoryState
        ? (parsed.repositoryState as Record<string, unknown>)
        : parsed;

    if (
      typeof candidateState.schemaVersion !== 'number' ||
      candidateState.schemaVersion < 1 ||
      !Array.isArray(candidateState.forms)
    ) {
      return {
        ok: false,
        errors: ['فایل انتخابی فاقد نسخه اسکیما معتبر یا ساختار مخزن تدبیر جامع است.'],
      };
    }

    return {
      ok: true,
      errors: [],
      envelope: {
        format: 'tadbir_comprehensive_backup_v1',
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
        schemaVersion: candidateState.schemaVersion,
        activeWorkspaceId:
          typeof parsed.activeWorkspaceId === 'string' ? parsed.activeWorkspaceId : 'ws-personal-main',
        noteFa: typeof parsed.noteFa === 'string' ? parsed.noteFa : '',
        collectionCounts: {},
        repositoryState: candidateState,
      },
    };
  } catch {
    return { ok: false, errors: ['خطا در خواندن JSON فایل پشتیبان (ساختار خراب است).'] };
  }
}

export const ALL_22_MODULE_KEYS: PlatformModuleKey[] = [
  'projects',
  'tasks',
  'calendar',
  'goals',
  'habits',
  'notes',
  'finance',
  'crm',
  'hrm',
  'forms',
  'workflows',
  'meetings',
  'content',
  'dam',
  'chat',
  'operational-records',
  'events',
  'competitions',
  'challenges',
  'surveys',
  'campaigns',
  'procurement',
];
