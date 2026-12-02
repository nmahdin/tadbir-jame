import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileCheck2,
  PackageCheck,
  Plus,
  Receipt,
  Send,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { useEngagement } from '../../engagement/EngagementContext';
import { formatToman, toPersianDigits } from '../../../core/logic/platformRules';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import {
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  PageHeader,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanFilterBar } from '../../../shared/ocean-ui/OceanFilterBar';
import {
  appendPlatformDomainEventIdempotent,
  buildProcurementPartialPayment,
  buildProcurementPoFromQuotation,
  canTransitionPurchaseRequestStatus,
  recordPartialGoodsReceiptPure,
  recognizeProcurementPayableInFinanceIdempotent,
  validateAndBuildPlatformEntityLink,
  validateSupplierInvoiceThreeWayMatch,
} from '../engine';
import {
  PROC_INVOICE_STATUS_LABELS,
  PROC_PO_STATUS_LABELS,
  PROC_REQUEST_STATUS_LABELS,
  type ProcPurchaseRequest,
  type ProcQuotation,
  type ProcRfq,
  type ProcSupplierInvoice,
} from '../types';
import type { WorkflowActionInboxItem } from '../../workflows/types';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const ProcurementWorkspacePage: React.FC = () => {
  const { activeWorkspace, user, pushToast } = useTadbir();
  const { repo, updateRepo } = useEngagement();
  const wsId = activeWorkspace.id;

  const [tab, setTab] = useState<'requests' | 'rfq' | 'po_receipt' | 'invoices_ap' | 'suppliers'>('requests');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reqSearch, setReqSearch] = useState('');
  const [reqStatusFilter, setReqStatusFilter] = useState('all');

  // Scoped Procurement Data
  const suppliers = useMemo(() => (repo.procSuppliers ?? []).filter((s) => s.workspaceId === wsId), [repo.procSuppliers, wsId]);
  const requests = useMemo(() => (repo.procPurchaseRequests ?? []).filter((r) => r.workspaceId === wsId), [repo.procPurchaseRequests, wsId]);
  const filteredRequests = useMemo(
    () =>
      requests.filter((r) => {
        if (reqStatusFilter !== 'all' && r.status !== reqStatusFilter) return false;
        const q = reqSearch.trim().toLowerCase();
        if (!q) return true;
        return (
          r.title.toLowerCase().includes(q) ||
          r.requestCode.toLowerCase().includes(q) ||
          r.itemName.toLowerCase().includes(q)
        );
      }),
    [requests, reqSearch, reqStatusFilter]
  );
  const rfqs = useMemo(() => (repo.procRfqs ?? []).filter((r) => r.workspaceId === wsId), [repo.procRfqs, wsId]);
  const quotations = useMemo(() => (repo.procQuotations ?? []).filter((q) => q.workspaceId === wsId), [repo.procQuotations, wsId]);
  const purchaseOrders = useMemo(() => (repo.procPurchaseOrders ?? []).filter((p) => p.workspaceId === wsId), [repo.procPurchaseOrders, wsId]);
  const goodsReceipts = useMemo(() => (repo.procGoodsReceipts ?? []).filter((g) => g.workspaceId === wsId), [repo.procGoodsReceipts, wsId]);
  const supplierInvoices = useMemo(() => (repo.procSupplierInvoices ?? []).filter((i) => i.workspaceId === wsId), [repo.procSupplierInvoices, wsId]);
  const auditEvents = useMemo(() => (repo.procAuditEvents ?? []).filter((a) => a.workspaceId === wsId), [repo.procAuditEvents, wsId]);

  const wsProjects = useMemo(() => (repo.pmProjects ?? []).filter((p) => p.workspaceId === wsId), [repo.pmProjects, wsId]);
  const wsFinanceParties = useMemo(() => (repo.financeParties ?? []).filter((p) => p.workspaceId === wsId), [repo.financeParties, wsId]);
  const wsExpenseAccounts = useMemo(() => (repo.financeAccounts ?? []).filter((a) => a.workspaceId === wsId), [repo.financeAccounts, wsId]);
  const wsTreasuryAccounts = useMemo(() => (repo.financeTreasuryAccounts ?? []).filter((a) => a.workspaceId === wsId), [repo.financeTreasuryAccounts, wsId]);

  // Form states
  const [reqTitle, setReqTitle] = useState('');
  const [reqItem, setReqItem] = useState('');
  const [reqQty, setReqQty] = useState('5');
  const [reqUnitCost, setReqUnitCost] = useState('12000000');
  const [reqDate, setReqDate] = useState('2026-12-15');
  const [reqProjectId, setReqProjectId] = useState('');

  const [quoteRfqId, setQuoteRfqId] = useState(rfqs[0]?.id ?? '');
  const [quoteSupplierId, setQuoteSupplierId] = useState(suppliers[0]?.id ?? '');
  const [quoteUnitPrice, setQuoteUnitPrice] = useState('11500000');
  const [quoteDeliveryDays, setQuoteDeliveryDays] = useState('7');

  const [receiptPoId, setReceiptPoId] = useState(purchaseOrders[0]?.id ?? '');
  const [receiptQty, setReceiptQty] = useState('1');
  const [receiptDate, setReceiptDate] = useState('2026-11-28');

  const [invPoId, setInvPoId] = useState(purchaseOrders[0]?.id ?? '');
  const [invNumber, setInvNumber] = useState('');
  const [invQty, setInvQty] = useState('1');
  const [invUnitPrice, setInvUnitPrice] = useState('');
  const [payAmounts, setPayAmounts] = useState<Record<string, string>>({});

  // Actions
  const handleCreateRequest = () => {
    const cleanTitle = reqTitle.trim();
    const cleanItem = reqItem.trim() || cleanTitle;
    const qty = Math.max(1, Math.trunc(Number(reqQty) || 0));
    const unitCost = Math.max(1, Math.trunc(Number(reqUnitCost) || 0));
    if (!cleanTitle) {
      setFeedback('عنوان درخواست خرید الزامی است.');
      return;
    }
    const ts = new Date().toISOString();
    const id = makeId('pr');
    const code = `PR-${ts.slice(0, 4)}-${String(requests.length + 1).padStart(4, '0')}`;
    const nextReq: ProcPurchaseRequest = {
      id,
      workspaceId: wsId,
      requestCode: code,
      title: cleanTitle,
      description: `درخواست تأمین ${qty} واحد ${cleanItem}`,
      requesterUserId: user.id,
      requesterName: user.fullName,
      departmentName: 'عملیات و مهندسی',
      projectId: reqProjectId || null,
      costCenterId: null,
      itemName: cleanItem,
      quantity: qty,
      unitLabel: 'عدد',
      estimatedUnitCostToman: unitCost,
      estimatedTotalToman: qty * unitCost,
      neededByDate: reqDate,
      status: 'draft',
      workflowInstanceId: null,
      approvedByUserId: null,
      approvedByName: null,
      approvedAt: null,
      createdAt: ts,
      updatedAt: ts,
    };

    updateRepo((prev) => ({
      ...prev,
      procPurchaseRequests: [nextReq, ...(prev.procPurchaseRequests ?? [])],
      procAuditEvents: [
        {
          id: makeId('paud'),
          workspaceId: wsId,
          entityType: 'purchase_request',
          entityId: id,
          action: 'request_created',
          actorUserId: user.id,
          actorName: user.fullName,
          summary: `درخواست خرید ${code} («${cleanTitle}») ثبت شد.`,
          occurredAt: ts,
        },
        ...(prev.procAuditEvents ?? []),
      ],
    }));
    setReqTitle('');
    setReqItem('');
    setFeedback(`درخواست خرید ${code} ثبت شد.`);
    pushToast({ tone: 'success', title: 'درخواست خرید ثبت شد', description: code });
  };

  const handleSubmitForApproval = (req: ProcPurchaseRequest) => {
    if (!canTransitionPurchaseRequestStatus(req.status, 'pending_approval')) return;
    const ts = new Date().toISOString();
    const wfInstId = `wf-proc-${req.id}`;
    const inboxItem: WorkflowActionInboxItem = {
      id: makeId('wfinb'),
      workspaceId: wsId,
      workflowInstanceId: wfInstId,
      workflowTaskId: `wftask-${req.id}`,
      title: `تأیید درخواست خرید ${req.requestCode}: ${req.title}`,
      detail: `مبلغ برآوردی: ${formatToman(req.estimatedTotalToman)} — درخواست‌کننده: ${req.requesterName}`,
      assigneeUserId: user.id,
      status: 'open',
      createdAt: ts,
      resolvedAt: null,
    };
    updateRepo((prev) => ({
      ...prev,
      procPurchaseRequests: (prev.procPurchaseRequests ?? []).map((r) =>
        r.id === req.id ? { ...r, status: 'pending_approval', workflowInstanceId: wfInstId, updatedAt: ts } : r
      ),
      workflowActionInboxItems: [inboxItem, ...(prev.workflowActionInboxItems ?? [])],
    }));
    setFeedback(`درخواست ${req.requestCode} به گردش کار و کارتابل اقدامات ارسال شد.`);
  };

  const handleApproveRequest = (req: ProcPurchaseRequest) => {
    if (!canTransitionPurchaseRequestStatus(req.status, 'approved')) return;
    const ts = new Date().toISOString();
    updateRepo((prev) => ({
      ...prev,
      procPurchaseRequests: (prev.procPurchaseRequests ?? []).map((r) =>
        r.id === req.id
          ? { ...r, status: 'approved', approvedByUserId: user.id, approvedByName: user.fullName, approvedAt: ts, updatedAt: ts }
          : r
      ),
      workflowActionInboxItems: (prev.workflowActionInboxItems ?? []).map((item) =>
        item.workflowTaskId === `wftask-${req.id}` ? { ...item, status: 'resolved', resolvedAt: ts } : item
      ),
      platformDomainEvents: appendPlatformDomainEventIdempotent(prev.platformDomainEvents ?? [], {
        id: makeId('pdev'),
        workspaceId: wsId,
        sourceModule: 'procurement',
        eventType: 'procurement.request.approved',
        sourceEntityType: 'ProcPurchaseRequest',
        sourceEntityId: req.id,
        occurredAt: ts,
        actorUserId: user.id,
        actorName: user.fullName,
        summaryFa: `درخواست خرید ${req.requestCode} تأیید شد.`,
        payload: { requestCode: req.requestCode, estimatedTotalToman: req.estimatedTotalToman },
        idempotencyKey: `proc-req-approved-${req.id}`,
        schemaVersion: 15,
      }).events,
    }));
    setFeedback(`درخواست خرید ${req.requestCode} تأیید شد و آماده صدور RFQ است.`);
  };

  const handleIssueRfq = (req: ProcPurchaseRequest) => {
    if (req.status !== 'approved') return;
    const ts = new Date().toISOString();
    const rfqId = makeId('rfq');
    const rfqCode = `RFQ-${ts.slice(0, 4)}-${String(rfqs.length + 1).padStart(4, '0')}`;
    const nextRfq: ProcRfq = {
      id: rfqId,
      workspaceId: wsId,
      rfqCode,
      purchaseRequestId: req.id,
      title: `استعلام بهای ${req.title}`,
      invitedSupplierIds: suppliers.map((s) => s.id),
      closingDate: req.neededByDate,
      status: 'open',
      selectedQuotationId: null,
      createdAt: ts,
    };
    updateRepo((prev) => ({
      ...prev,
      procRfqs: [nextRfq, ...(prev.procRfqs ?? [])],
      procPurchaseRequests: (prev.procPurchaseRequests ?? []).map((r) =>
        r.id === req.id ? { ...r, status: 'rfq_issued', updatedAt: ts } : r
      ),
    }));
    setQuoteRfqId(rfqId);
    setTab('rfq');
    setFeedback(`استعلام بهای ${rfqCode} صادر شد.`);
  };

  const handleRecordQuotation = () => {
    const targetRfq = rfqs.find((r) => r.id === quoteRfqId) ?? rfqs[0];
    const supplier = suppliers.find((s) => s.id === quoteSupplierId) ?? suppliers[0];
    if (!targetRfq || !supplier) {
      setFeedback('ابتدا استعلام بها و تأمین‌کننده معتبر انتخاب کنید.');
      return;
    }
    const req = requests.find((r) => r.id === targetRfq.purchaseRequestId);
    const qty = req?.quantity ?? 1;
    const unitPrice = Math.max(1, Math.trunc(Number(quoteUnitPrice) || 0));
    const taxPercent = 10;
    const subtotal = qty * unitPrice;
    const total = subtotal + Math.round((subtotal * taxPercent) / 100);
    const ts = new Date().toISOString();
    const q: ProcQuotation = {
      id: makeId('quot'),
      workspaceId: wsId,
      rfqId: targetRfq.id,
      supplierId: supplier.id,
      supplierName: supplier.name,
      unitPriceToman: unitPrice,
      quantity: qty,
      taxPercent,
      deliveryDays: Math.max(1, Math.trunc(Number(quoteDeliveryDays) || 5)),
      totalAmountToman: total,
      notes: 'پیشنهاد قیمت رسمی تأمین‌کننده',
      status: 'submitted',
      submittedAt: ts,
    };
    updateRepo((prev) => ({
      ...prev,
      procQuotations: [q, ...(prev.procQuotations ?? [])],
    }));
    setFeedback(`پیشنهاد قیمت از «${supplier.name}» با جمع ${formatToman(total)} ثبت شد.`);
  };

  const handleAwardQuotationAndIssuePo = (quotation: ProcQuotation) => {
    const rfq = rfqs.find((r) => r.id === quotation.rfqId);
    const req = rfq ? requests.find((r) => r.id === rfq.purchaseRequestId) : undefined;
    if (!rfq || !req) return;
    const ts = new Date().toISOString();
    const built = buildProcurementPoFromQuotation({
      request: req,
      rfq,
      quotation,
      existingPos: repo.procPurchaseOrders ?? [],
      poId: makeId('po'),
      commitmentId: makeId('fcom'),
      actorUserId: user.id,
      actorName: user.fullName,
      expectedDeliveryDate: req.neededByDate,
      nowIso: ts,
    });
    if (!built.ok || !built.po || !built.commitment) {
      setFeedback(built.error ?? 'صدور PO انجام نشد.');
      return;
    }
    const po = built.po;
    const commitment = built.commitment;
    updateRepo((prev) => {
      const linkBuilt = validateAndBuildPlatformEntityLink({
        existingLinks: prev.platformEntityLinks ?? [],
        candidate: {
          workspaceId: wsId,
          sourceModule: 'procurement',
          sourceEntityType: 'ProcPurchaseOrder',
          sourceEntityId: po.id,
          sourceLabel: `${po.poNumber} · ${po.itemName}`,
          targetModule: 'finance',
          targetEntityType: 'ProcurementCommitment',
          targetEntityId: commitment.id,
          targetLabel: commitment.title,
          relationshipType: 'funds',
          createdByUserId: user.id,
          createdByName: user.fullName,
        },
        sourceWorkspaceId: wsId,
        targetWorkspaceId: wsId,
        newId: makeId('plink'),
        nowIso: ts,
      });
      return {
        ...prev,
        procPurchaseOrders: [po, ...(prev.procPurchaseOrders ?? [])],
        financeCommitments: [commitment, ...(prev.financeCommitments ?? [])],
        procPurchaseRequests: (prev.procPurchaseRequests ?? []).map((r) =>
          r.id === req.id ? { ...r, status: 'ordered', updatedAt: ts } : r
        ),
        procRfqs: (prev.procRfqs ?? []).map((r) =>
          r.id === rfq.id ? { ...r, status: 'awarded', selectedQuotationId: quotation.id } : r
        ),
        procQuotations: (prev.procQuotations ?? []).map((q) =>
          q.rfqId === rfq.id ? { ...q, status: q.id === quotation.id ? 'selected' : 'rejected' } : q
        ),
        platformEntityLinks:
          linkBuilt.ok && linkBuilt.link && !linkBuilt.deduplicated
            ? [linkBuilt.link, ...(prev.platformEntityLinks ?? [])]
            : prev.platformEntityLinks ?? [],
      };
    });
    setReceiptPoId(po.id);
    setInvPoId(po.id);
    setTab('po_receipt');
    setFeedback(`سفارش خرید ${po.poNumber} و تعهد بودجه مالی (${formatToman(po.totalToman)}) ثبت شد.`);
  };

  const handleRecordGoodsReceipt = () => {
    const po = purchaseOrders.find((p) => p.id === receiptPoId) ?? purchaseOrders[0];
    if (!po) {
      setFeedback('سفارش خرید معتبری انتخاب نشده است.');
      return;
    }
    const ts = new Date().toISOString();
    const res = recordPartialGoodsReceiptPure({
      po,
      receivedQuantity: Number(receiptQty) || 0,
      receivedDate: receiptDate,
      inspectorName: user.fullName,
      conditionStatus: 'accepted',
      notes: 'تحویل و کنترل کیفی در انبار',
      receiptId: makeId('grn'),
      receiptCode: `GRN-${ts.slice(0, 4)}-${String(goodsReceipts.length + 1).padStart(4, '0')}`,
      nowIso: ts,
    });
    if (!res.ok || !res.receipt || !res.updatedPo) {
      setFeedback(res.error ?? 'ثبت رسید کالا انجام نشد.');
      return;
    }
    updateRepo((prev) => ({
      ...prev,
      procGoodsReceipts: [res.receipt!, ...(prev.procGoodsReceipts ?? [])],
      procPurchaseOrders: (prev.procPurchaseOrders ?? []).map((p) =>
        p.id === po.id ? res.updatedPo! : p
      ),
    }));
    setFeedback(`رسید کالا ${res.receipt.receiptCode} برای ${toPersianDigits(res.receipt.receivedQuantity)} واحد ثبت شد.`);
  };

  const handleSubmitSupplierInvoice = () => {
    const po = purchaseOrders.find((p) => p.id === invPoId) ?? purchaseOrders[0];
    if (!po) {
      setFeedback('سفارش خرید انتخاب نشده است.');
      return;
    }
    const qty = Math.max(1, Math.trunc(Number(invQty) || 0));
    const unitPrice = Math.trunc(Number(invUnitPrice) || po.unitPriceToman);
    const alreadyInvoicedQty = supplierInvoices
      .filter((i) => i.purchaseOrderId === po.id && i.matchingStatus === 'matched')
      .reduce((s, i) => s + i.invoicedQuantity, 0);

    const match = validateSupplierInvoiceThreeWayMatch({
      po,
      invoicedQuantity: qty,
      unitPriceToman: unitPrice,
      alreadyInvoicedQuantity: alreadyInvoicedQty,
    });

    const subtotal = qty * unitPrice;
    const tax = Math.round((subtotal * po.taxPercent) / 100);
    const total = subtotal + tax;
    const ts = new Date().toISOString();
    const sinvNum = invNumber.trim() || `SINV-${ts.slice(0, 4)}-${String(supplierInvoices.length + 1).padStart(4, '0')}`;
    const sinv: ProcSupplierInvoice = {
      id: makeId('sinv'),
      workspaceId: wsId,
      supplierInvoiceNumber: sinvNum,
      purchaseOrderId: po.id,
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      invoicedQuantity: qty,
      unitPriceToman: unitPrice,
      subtotalToman: subtotal,
      taxToman: tax,
      totalToman: total,
      issueDate: ts.slice(0, 10),
      dueDate: '2026-12-30',
      matchingStatus: match.matchingStatus,
      matchingNotes: match.notes,
      status: match.matched ? 'matched' : 'variance_blocked',
      linkedFinancePurchaseInvoiceId: null,
      paidAmountToman: 0,
      idempotencyKey: `sinv-${po.id}-${sinvNum}`,
      createdAt: ts,
    };

    updateRepo((prev) => ({
      ...prev,
      procSupplierInvoices: [sinv, ...(prev.procSupplierInvoices ?? [])],
    }));
    setInvNumber('');
    setFeedback(`${sinvNum}: ${match.notes}`);
  };

  const handleRecognizeInFinance = (sinv: ProcSupplierInvoice) => {
    const po = purchaseOrders.find((p) => p.id === sinv.purchaseOrderId);
    if (!po) return;
    const supplier = suppliers.find((s) => s.id === sinv.supplierId);
    const partyId = supplier?.linkedFinancialPartyId ?? wsFinanceParties[0]?.id ?? 'fp-default';
    const expAccId = wsExpenseAccounts.find((a) => a.accountType === 'expense')?.id ?? wsExpenseAccounts[0]?.id ?? 'acc-exp';
    const ts = new Date().toISOString();

    const res = recognizeProcurementPayableInFinanceIdempotent({
      supplierInvoice: sinv,
      po,
      existingFinanceInvoices: repo.financePurchaseInvoices ?? [],
      financialPartyId: partyId,
      expenseAccountId: expAccId,
      financeInvoiceId: makeId('fpinv'),
      financeInvoiceNumber: `AP-${sinv.supplierInvoiceNumber}`,
      actorUserId: user.id,
      nowIso: ts,
    });
    if (!res.ok || !res.financeInvoice || !res.updatedSupplierInvoice) {
      setFeedback(res.error ?? 'شناسایی در مالی انجام نشد.');
      return;
    }

    updateRepo((prev) => ({
      ...prev,
      financePurchaseInvoices: res.deduplicated
        ? prev.financePurchaseInvoices ?? []
        : [res.financeInvoice!, ...(prev.financePurchaseInvoices ?? [])],
      procSupplierInvoices: (prev.procSupplierInvoices ?? []).map((i) =>
        i.id === sinv.id ? res.updatedSupplierInvoice! : i
      ),
      financeCommitments: (prev.financeCommitments ?? []).map((c) =>
        c.id === po.linkedFinanceCommitmentId
          ? { ...c, status: 'invoiced' as const, linkedPurchaseInvoiceId: res.financeInvoice!.id }
          : c
      ),
    }));
    setFeedback(
      res.deduplicated
        ? 'این فاکتور قبلاً به‌صورت یکتا در حساب‌های پرداختنی مالی شناسایی شده بود (جلوگیری از ثبت تکراری).'
        : `فاکتور پرداختنی ${res.financeInvoice.invoiceNumber} در ماژول مالی شناسایی شد.`
    );
  };

  const handlePartialPayment = (sinv: ProcSupplierInvoice) => {
    const finInv = (repo.financePurchaseInvoices ?? []).find((f) => f.id === sinv.linkedFinancePurchaseInvoiceId);
    if (!finInv) {
      setFeedback('ابتدا فاکتور را در ماژول مالی (AP) شناسایی کنید.');
      return;
    }
    const amt = Math.trunc(Number(payAmounts[sinv.id]) || Math.round((sinv.totalToman - sinv.paidAmountToman) / 2));
    const ts = new Date().toISOString();
    const built = buildProcurementPartialPayment({
      supplierInvoice: sinv,
      financeInvoice: finInv,
      amountToman: amt,
      treasuryAccountId: wsTreasuryAccounts[0]?.id ?? 'tr-default',
      paymentId: makeId('fspay'),
      paymentNumber: `SPAY-${ts.slice(0, 4)}-${String((repo.financeSupplierPayments ?? []).length + 1).padStart(4, '0')}`,
      allocationId: makeId('falloc'),
      paymentDate: ts.slice(0, 10),
      actorUserId: user.id,
      nowIso: ts,
    });
    if (!built.ok || !built.payment || !built.allocation) {
      setFeedback(built.error ?? 'ثبت پرداخت انجام نشد.');
      return;
    }
    updateRepo((prev) => ({
      ...prev,
      financeSupplierPayments: [built.payment!, ...(prev.financeSupplierPayments ?? [])],
      financePayableAllocations: [built.allocation!, ...(prev.financePayableAllocations ?? [])],
      financePurchaseInvoices: (prev.financePurchaseInvoices ?? []).map((f) =>
        f.id === finInv.id ? built.updatedFinanceInvoice! : f
      ),
      procSupplierInvoices: (prev.procSupplierInvoices ?? []).map((i) =>
        i.id === sinv.id ? built.updatedSupplierInvoice! : i
      ),
    }));
    setFeedback(
      `پرداخت ${formatToman(built.payment.amountToman)} ثبت شد. مانده بدهی: ${formatToman(built.remainingBalanceToman ?? 0)}.`
    );
  };

  const totalCommittedToman = purchaseOrders.reduce((s, p) => s + p.totalToman, 0);
  const totalPayableRemaining = supplierInvoices
    .filter((i) => i.matchingStatus === 'matched')
    .reduce((s, i) => s + Math.max(0, i.totalToman - i.paidAmountToman), 0);

  return (
    <PageSurface>
      <PageHeader
        eyebrow="تدارکات و خرید سازمانی"
        title="چرخه یکپارچه خرید تا پرداخت"
        subtitle="درخواست خرید ← تأیید گردش کار ← استعلام و پیشنهاد قیمت ← سفارش خرید و تعهد مالی ← رسید جزئی کالا ← تطبیق سه‌جانبه ← پرداختنی مالی"
        actions={
          <Link to="/finance">
            <Button variant="secondary" size="sm">
              مشاهده دفتر مالی و پرداختنی‌ها
            </Button>
          </Link>
        }
      />

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-2.5 text-xs text-blue-900 dark:text-blue-200 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold mr-3">بستن</button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <OceanPanel>
          <div className="text-xs text-slate-500">درخواست‌های خرید</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {toPersianDigits(requests.length)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">سفارش‌های خرید</div>
          <div className="text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
            {toPersianDigits(purchaseOrders.length)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">کل تعهد خرید صادرشده</div>
          <div className="text-lg font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {formatToman(totalCommittedToman)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">مانده پرداختنی تطبیق‌یافته</div>
          <div className="text-lg font-bold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
            {formatToman(totalPayableRemaining)}
          </div>
        </OceanPanel>
      </div>

      <OceanSegmentedTabs
        activeId={tab}
        onChange={(id) => setTab(id as typeof tab)}
        tabs={[
          { id: 'requests', label: 'درخواست خرید و تأیید', count: requests.length },
          { id: 'rfq', label: 'استعلام و پیشنهاد قیمت', count: rfqs.length },
          { id: 'po_receipt', label: 'سفارش خرید و رسید کالا', count: purchaseOrders.length },
          { id: 'invoices_ap', label: 'تطبیق سه‌جانبه و پرداخت مالی', count: supplierInvoices.length },
          { id: 'suppliers', label: 'تأمین‌کنندگان و ممیزی', count: suppliers.length },
        ]}
      />

      {tab === 'requests' && (
        <div className="space-y-4">
          <OceanPanel title="ثبت درخواست خرید جدید">
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="md:col-span-2">
                <OceanField label="عنوان درخواست" required>
                  <OceanInput value={reqTitle} onChange={(e) => setReqTitle(e.target.value)} placeholder="مثلاً: خرید سرور پشتیبان و UPS" />
                </OceanField>
              </div>
              <OceanField label="نام کالا / خدمت">
                <OceanInput value={reqItem} onChange={(e) => setReqItem(e.target.value)} placeholder="سرور رکمونت" />
              </OceanField>
              <OceanField label="تعداد">
                <OceanInput type="number" value={reqQty} onChange={(e) => setReqQty(e.target.value)} />
              </OceanField>
              <OceanField label="بهای واحد برآوردی (تومان)">
                <OceanInput type="number" value={reqUnitCost} onChange={(e) => setReqUnitCost(e.target.value)} />
              </OceanField>
              <OceanField label="تاریخ نیاز">
                <OceanInput type="date" value={reqDate} onChange={(e) => setReqDate(e.target.value)} />
              </OceanField>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="w-64">
                <CustomSelect
                  value={reqProjectId}
                  onChange={setReqProjectId}
                  options={[
                    { value: '', label: 'بدون اتصال به پروژه' },
                    ...wsProjects.map((p) => ({ value: p.id, label: p.name })),
                  ]}
                />
              </div>
              <Button size="sm" variant="primary" onClick={handleCreateRequest}>
                <Plus className="w-4 h-4 ml-1" />
                ثبت درخواست خرید
              </Button>
            </div>
          </OceanPanel>

          <OceanPanel
            title={`فهرست درخواست‌های خرید (${toPersianDigits(filteredRequests.length)})`}
            className="space-y-3.5"
          >
            <OceanFilterBar
              searchValue={reqSearch}
              onSearchChange={setReqSearch}
              searchPlaceholder="جستجو بر اساس عنوان، کد درخواست یا نام کالا..."
              activeFilterCount={reqStatusFilter !== 'all' ? 1 : 0}
              onResetFilters={() => {
                setReqSearch('');
                setReqStatusFilter('all');
              }}
              filterColumns={2}
            >
              <OceanField label="وضعیت درخواست" htmlFor="proc-req-status">
                <OceanSelect
                  id="proc-req-status"
                  value={reqStatusFilter}
                  onChange={(e) => setReqStatusFilter(e.target.value)}
                >
                  <option value="all">همه وضعیت‌ها</option>
                  {(Object.keys(PROC_REQUEST_STATUS_LABELS) as Array<keyof typeof PROC_REQUEST_STATUS_LABELS>).map((k) => (
                    <option key={k} value={k}>
                      {PROC_REQUEST_STATUS_LABELS[k]}
                    </option>
                  ))}
                </OceanSelect>
              </OceanField>
            </OceanFilterBar>

            <div className="space-y-2.5">
              {filteredRequests.length === 0 && (
                <p className="text-center text-[12.5px] text-slate-500 py-6">
                  درخواست خریدی مطابق جستجو و فیلتر فعلی یافت نشد.
                </p>
              )}
              {filteredRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-500">{req.requestCode}</span>
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">{req.title}</span>
                      <OceanStatusBadge
                        tone={req.status === 'approved' || req.status === 'ordered' ? 'success' : req.status === 'pending_approval' ? 'warning' : 'neutral'}
                        label={PROC_REQUEST_STATUS_LABELS[req.status]}
                      />
                    </div>
                    <div className="text-slate-500 mt-1">
                      {req.itemName} · {toPersianDigits(req.quantity)} {req.unitLabel} · برآورد: {formatToman(req.estimatedTotalToman)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {req.status === 'draft' && (
                      <Button size="sm" variant="secondary" onClick={() => handleSubmitForApproval(req)}>
                        <Send className="w-3.5 h-3.5 ml-1" />
                        ارسال به گردش کار تأیید
                      </Button>
                    )}
                    {req.status === 'pending_approval' && (
                      <Button size="sm" variant="primary" onClick={() => handleApproveRequest(req)}>
                        <CheckCircle2 className="w-3.5 h-3.5 ml-1" />
                        تأیید درخواست
                      </Button>
                    )}
                    {req.status === 'approved' && (
                      <Button size="sm" variant="primary" onClick={() => handleIssueRfq(req)}>
                        <ClipboardList className="w-3.5 h-3.5 ml-1" />
                        صدور استعلام بها (RFQ)
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>
      )}

      {tab === 'rfq' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <OceanPanel title="ثبت پیشنهاد قیمت تأمین‌کننده">
            <div className="space-y-3">
              <OceanField label="استعلام بها (RFQ)">
                <CustomSelect
                  value={quoteRfqId}
                  onChange={setQuoteRfqId}
                  options={rfqs.map((r) => ({ value: r.id, label: `${r.rfqCode} · ${r.title}` }))}
                />
              </OceanField>
              <OceanField label="تأمین‌کننده">
                <CustomSelect
                  value={quoteSupplierId}
                  onChange={setQuoteSupplierId}
                  options={suppliers.map((s) => ({ value: s.id, label: `${s.supplierCode} · ${s.name}` }))}
                />
              </OceanField>
              <div className="grid grid-cols-2 gap-3">
                <OceanField label="قیمت واحد پیشنهادی (تومان)">
                  <OceanInput type="number" value={quoteUnitPrice} onChange={(e) => setQuoteUnitPrice(e.target.value)} />
                </OceanField>
                <OceanField label="زمان تحویل (روز)">
                  <OceanInput type="number" value={quoteDeliveryDays} onChange={(e) => setQuoteDeliveryDays(e.target.value)} />
                </OceanField>
              </div>
              <Button size="sm" variant="primary" onClick={handleRecordQuotation}>
                ثبت پیشنهاد قیمت
              </Button>
            </div>
          </OceanPanel>

          <OceanPanel title="مقایسه پیشنهادها و صدور سفارش خرید (PO)">
            <div className="space-y-2.5">
              {quotations.map((q) => (
                <div key={q.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{q.supplierName}</div>
                    <div className="text-slate-500 mt-0.5">
                      {toPersianDigits(q.quantity)} واحد × {formatToman(q.unitPriceToman)} · جمع با مالیات: {formatToman(q.totalAmountToman)} · تحویل {toPersianDigits(q.deliveryDays)} روزه
                    </div>
                  </div>
                  {q.status === 'selected' ? (
                    <OceanStatusBadge tone="success" label="برنده و تبدیل به PO" />
                  ) : q.status === 'submitted' ? (
                    <Button size="sm" variant="primary" onClick={() => handleAwardQuotationAndIssuePo(q)}>
                      <ShoppingCart className="w-3.5 h-3.5 ml-1" />
                      انتخاب و صدور PO
                    </Button>
                  ) : (
                    <OceanStatusBadge tone="neutral" label="ردشده" />
                  )}
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>
      )}

      {tab === 'po_receipt' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <OceanPanel title="سفارش‌های خرید صادرشده (با تعهد مالی)">
            <div className="space-y-2.5">
              {purchaseOrders.map((po) => (
                <div key={po.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-white">{po.poNumber} · {po.itemName}</span>
                    <OceanStatusBadge
                      tone={po.status === 'received' || po.status === 'closed' ? 'success' : po.status === 'partially_received' ? 'info' : 'warning'}
                      label={PROC_PO_STATUS_LABELS[po.status]}
                    />
                  </div>
                  <div className="text-slate-500">
                    تأمین‌کننده: {po.supplierName} · مبلغ کل: {formatToman(po.totalToman)}
                  </div>
                  <div className="text-slate-700 dark:text-slate-200 font-medium">
                    تحویل‌شده: {toPersianDigits(po.receivedQuantity)} از {toPersianDigits(po.orderedQuantity)} واحد
                  </div>
                </div>
              ))}
            </div>
          </OceanPanel>

          <OceanPanel title="ثبت رسید کالای جزئی یا کامل (Goods Receipt)">
            <div className="space-y-3">
              <OceanField label="سفارش خرید (PO)">
                <CustomSelect
                  value={receiptPoId}
                  onChange={setReceiptPoId}
                  options={purchaseOrders.map((p) => ({
                    value: p.id,
                    label: `${p.poNumber} (تحویل ${toPersianDigits(p.receivedQuantity)}/${toPersianDigits(p.orderedQuantity)})`,
                  }))}
                />
              </OceanField>
              <div className="grid grid-cols-2 gap-3">
                <OceanField label="تعداد تحویلی این محموله">
                  <OceanInput type="number" value={receiptQty} onChange={(e) => setReceiptQty(e.target.value)} />
                </OceanField>
                <OceanField label="تاریخ تحویل">
                  <OceanInput type="date" value={receiptDate} onChange={(e) => setReceiptDate(e.target.value)} />
                </OceanField>
              </div>
              <Button size="sm" variant="primary" onClick={handleRecordGoodsReceipt}>
                <PackageCheck className="w-4 h-4 ml-1" />
                ثبت رسید تحویل کالا
              </Button>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="text-xs font-semibold">رسیدهای ثبت‌شده ({toPersianDigits(goodsReceipts.length)})</div>
                {goodsReceipts.map((g) => (
                  <div key={g.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs flex justify-between">
                    <span>{g.receiptCode} · {toPersianDigits(g.receivedQuantity)} واحد</span>
                    <span className="text-slate-500">{toPersianDigits(g.receivedDate)} · {g.inspectorName}</span>
                  </div>
                ))}
              </div>
            </div>
          </OceanPanel>
        </div>
      )}

      {tab === 'invoices_ap' && (
        <div className="space-y-4">
          <OceanPanel title="ثبت فاکتور تأمین‌کننده و تطبیق سه‌جانبه (3-Way Match: PO ↔ رسید ↔ فاکتور)">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <OceanField label="سفارش خرید (PO)">
                <CustomSelect
                  value={invPoId}
                  onChange={setInvPoId}
                  options={purchaseOrders.map((p) => ({
                    value: p.id,
                    label: `${p.poNumber} (رسید: ${toPersianDigits(p.receivedQuantity)} · واحد: ${formatToman(p.unitPriceToman)})`,
                  }))}
                />
              </OceanField>
              <OceanField label="شماره فاکتور تأمین‌کننده">
                <OceanInput value={invNumber} onChange={(e) => setInvNumber(e.target.value)} placeholder="SINV-1404-205" />
              </OceanField>
              <OceanField label="تعداد فاکتورشده">
                <OceanInput type="number" value={invQty} onChange={(e) => setInvQty(e.target.value)} />
              </OceanField>
              <OceanField label="قیمت واحد فاکتور (خالی = قیمت PO)">
                <OceanInput type="number" value={invUnitPrice} onChange={(e) => setInvUnitPrice(e.target.value)} placeholder="قیمت مصوب PO" />
              </OceanField>
            </div>
            <div className="flex justify-end mt-3">
              <Button size="sm" variant="primary" onClick={handleSubmitSupplierInvoice}>
                <FileCheck2 className="w-4 h-4 ml-1" />
                ثبت و اجرای تطبیق سه‌جانبه
              </Button>
            </div>
          </OceanPanel>

          <OceanPanel title="فاکتورهای تأمین‌کننده و تسویه حساب‌های پرداختنی (AP)">
            <div className="space-y-3">
              {supplierInvoices.map((sinv) => {
                const remaining = Math.max(0, sinv.totalToman - sinv.paidAmountToman);
                return (
                  <div key={sinv.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-blue-600" />
                        <span className="font-bold text-sm text-slate-900 dark:text-white">{sinv.supplierInvoiceNumber}</span>
                        <span className="text-slate-500">· {sinv.supplierName}</span>
                      </div>
                      <OceanStatusBadge
                        tone={sinv.status === 'paid' ? 'success' : sinv.matchingStatus === 'matched' ? 'info' : 'danger'}
                        label={PROC_INVOICE_STATUS_LABELS[sinv.status]}
                      />
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">{sinv.matchingNotes}</div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="space-x-reverse space-x-4">
                        <span>مبلغ کل: <strong>{formatToman(sinv.totalToman)}</strong></span>
                        <span>پرداخت‌شده: <strong className="text-emerald-700 dark:text-emerald-400">{formatToman(sinv.paidAmountToman)}</strong></span>
                        <span>مانده: <strong className="text-amber-700 dark:text-amber-400">{formatToman(remaining)}</strong></span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {sinv.matchingStatus === 'matched' && !sinv.linkedFinancePurchaseInvoiceId && (
                          <Button size="sm" variant="primary" onClick={() => handleRecognizeInFinance(sinv)}>
                            شناسایی یکتا در مالی (AP)
                          </Button>
                        )}
                        {sinv.linkedFinancePurchaseInvoiceId && remaining > 0 && (
                          <>
                            <div className="w-36">
                              <OceanInput
                                type="number"
                                value={payAmounts[sinv.id] ?? String(Math.round(remaining / 2))}
                                onChange={(e) => setPayAmounts((prev) => ({ ...prev, [sinv.id]: e.target.value }))}
                                placeholder="مبلغ پرداخت"
                              />
                            </div>
                            <Button size="sm" variant="primary" onClick={() => handlePartialPayment(sinv)}>
                              <CreditCard className="w-3.5 h-3.5 ml-1" />
                              ثبت پرداخت جزئی/کامل
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </OceanPanel>
        </div>
      )}

      {tab === 'suppliers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <OceanPanel
            title="فهرست تأمین‌کنندگان (جدا از سازمان‌های پلتفرم)"
            subtitle="تأمین‌کنندگان به‌صورت مستقل مدل شده‌اند و صرفاً از طریق پیوند صریح به طرف‌حساب مالی متصل می‌شوند."
          >
            <div className="space-y-2">
              {suppliers.map((sup) => (
                <div key={sup.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex justify-between items-center">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{sup.supplierCode} · {sup.name}</div>
                    <div className="text-slate-500 mt-0.5">{sup.category} · {sup.contactName} · {sup.phone}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-blue-600" />
                    <OceanStatusBadge tone="success" label="فعال" />
                  </div>
                </div>
              ))}
            </div>
          </OceanPanel>

          <OceanPanel title="تاریخچه ممیزی تدارکات">
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {auditEvents.map((ev) => (
                <div key={ev.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs">
                  <div className="font-medium text-slate-900 dark:text-white">{ev.summary}</div>
                  <div className="text-slate-500 mt-0.5">{ev.actorName} · {ev.action}</div>
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>
      )}
    </PageSurface>
  );
};
