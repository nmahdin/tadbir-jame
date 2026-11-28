/* ==========================================================================
 * TADBIR Comprehensive — Platform Core Integration, Governance & Procurement Types
 * Schema v15 slice stored inside the shared tadbir_engagement_repo_v1 repository
 * ========================================================================== */

import type { RegisteredModule } from '../../core/types';

/* ---------- 1. Unified Platform Identity Directory (Section 8) ---------- */

export interface PlatformIdentityRecord {
  canonicalUserId: string;
  aliasUserIds: string[];
  fullName: string;
  email: string;
  defaultRoleTitle: string;
  isPlatformAdmin: boolean;
}

export type ExternalEntityKind =
  | 'employee'
  | 'crm_contact'
  | 'crm_company'
  | 'participant'
  | 'candidate'
  | 'supplier'
  | 'financial_party'
  | 'competition_judge';

/* ---------- 2. Unified Permission & Module Access Contract (Sections 10-12) ---------- */

export type PlatformPermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'archive'
  | 'approve'
  | 'manage_module'
  | 'export';

export interface PermissionSubjectContext {
  actorUserId: string;
  workspaceId: string;
  workspacePermissions: readonly string[];
  platformPermissions?: readonly string[];
  actorRoleKey?: 'admin' | 'manager' | 'member' | 'viewer';
}

export interface RecordAuthorizationTarget {
  workspaceId: string;
  moduleKey: string;
  ownerUserId?: string | null;
  assigneeUserId?: string | null;
  visibility?: 'public' | 'workspace' | 'private' | 'restricted' | 'confidential';
  allowedUserIds?: readonly string[];
  isArchived?: boolean;
}

export interface PermissionDecision {
  allowed: boolean;
  reason?: string;
}

export type ModuleAccessStatus =
  | 'allowed'
  | 'not_entitled'
  | 'inactive'
  | 'permission_denied'
  | 'unavailable'
  | 'unknown_module';

export interface ModuleAccessEvaluation {
  moduleKey: string;
  moduleMeta: RegisteredModule | null;
  status: ModuleAccessStatus;
  allowed: boolean;
  messageFa: string;
}

/* ---------- 3. Shared Cross-Module Entity Reference & Domain Events (Sections 18, 21) ---------- */

export type PlatformModuleKey =
  | 'projects'
  | 'tasks'
  | 'calendar'
  | 'goals'
  | 'habits'
  | 'notes'
  | 'finance'
  | 'crm'
  | 'hrm'
  | 'forms'
  | 'workflows'
  | 'meetings'
  | 'content'
  | 'dam'
  | 'chat'
  | 'operational-records'
  | 'events'
  | 'competitions'
  | 'challenges'
  | 'surveys'
  | 'campaigns'
  | 'procurement'
  | 'registrations';

export interface PlatformEntityLink {
  id: string;
  workspaceId: string;
  sourceModule: PlatformModuleKey;
  sourceEntityType: string;
  sourceEntityId: string;
  sourceLabel: string;
  targetModule: PlatformModuleKey;
  targetEntityType: string;
  targetEntityId: string;
  targetLabel: string;
  relationshipType:
    | 'derived_from'
    | 'references'
    | 'blocks'
    | 'approves'
    | 'funds'
    | 'fulfills'
    | 'discusses'
    | 'evidences'
    | 'schedules';
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  archivedAt?: string | null;
}

export interface PlatformDomainEvent {
  id: string;
  workspaceId: string;
  sourceModule: PlatformModuleKey;
  eventType: string;
  sourceEntityType: string;
  sourceEntityId: string;
  occurredAt: string;
  actorUserId: string;
  actorName: string;
  summaryFa: string;
  payload: Record<string, string | number | boolean | null>;
  idempotencyKey?: string;
  schemaVersion: number;
}

export interface PlatformMigrationRecord {
  id: string;
  fromVersion: number;
  toVersion: number;
  executedAt: string;
  status: 'completed' | 'recovered';
  summaryFa: string;
  preservedCollectionsCount: number;
}

/* ---------- 4. Procurement 2.0 Domain Entities (Sections 19, 25, 50) ---------- */

export interface ProcSupplier {
  id: string;
  workspaceId: string;
  supplierCode: string;
  name: string;
  category: string;
  contactName: string;
  phone: string;
  email: string;
  /** Explicit optional link to Finance FinancialParty — never merged with Platform Organization */
  linkedFinancialPartyId: string | null;
  status: 'active' | 'suspended' | 'archived';
  rating: number;
  createdAt: string;
}

export type ProcPurchaseRequestStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'rfq_issued'
  | 'ordered'
  | 'cancelled';

export interface ProcPurchaseRequest {
  id: string;
  workspaceId: string;
  requestCode: string;
  title: string;
  description: string;
  requesterUserId: string;
  requesterName: string;
  departmentName: string;
  projectId: string | null;
  costCenterId: string | null;
  itemName: string;
  quantity: number;
  unitLabel: string;
  estimatedUnitCostToman: number;
  estimatedTotalToman: number;
  neededByDate: string;
  status: ProcPurchaseRequestStatus;
  workflowInstanceId: string | null;
  approvedByUserId: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProcRfq {
  id: string;
  workspaceId: string;
  rfqCode: string;
  purchaseRequestId: string;
  title: string;
  invitedSupplierIds: string[];
  closingDate: string;
  status: 'open' | 'evaluated' | 'awarded' | 'cancelled';
  selectedQuotationId: string | null;
  createdAt: string;
}

export interface ProcQuotation {
  id: string;
  workspaceId: string;
  rfqId: string;
  supplierId: string;
  supplierName: string;
  unitPriceToman: number;
  quantity: number;
  taxPercent: number;
  deliveryDays: number;
  totalAmountToman: number;
  notes: string;
  status: 'submitted' | 'selected' | 'rejected';
  submittedAt: string;
}

export type ProcPurchaseOrderStatus =
  | 'issued'
  | 'partially_received'
  | 'received'
  | 'invoiced'
  | 'closed'
  | 'cancelled';

export interface ProcPurchaseOrder {
  id: string;
  workspaceId: string;
  poNumber: string;
  purchaseRequestId: string;
  rfqId: string | null;
  quotationId: string | null;
  supplierId: string;
  supplierName: string;
  projectId: string | null;
  costCenterId: string | null;
  itemName: string;
  orderedQuantity: number;
  receivedQuantity: number;
  unitPriceToman: number;
  taxPercent: number;
  subtotalToman: number;
  taxToman: number;
  totalToman: number;
  expectedDeliveryDate: string;
  status: ProcPurchaseOrderStatus;
  linkedFinanceCommitmentId: string | null;
  issuedByUserId: string;
  issuedByName: string;
  issuedAt: string;
}

export interface ProcGoodsReceipt {
  id: string;
  workspaceId: string;
  receiptCode: string;
  purchaseOrderId: string;
  receivedQuantity: number;
  receivedDate: string;
  inspectorName: string;
  conditionStatus: 'accepted' | 'partial_damage';
  notes: string;
  createdAt: string;
}

export type ProcSupplierInvoiceStatus =
  | 'submitted'
  | 'matched'
  | 'variance_blocked'
  | 'recognized_in_finance'
  | 'partially_paid'
  | 'paid';

export interface ProcSupplierInvoice {
  id: string;
  workspaceId: string;
  supplierInvoiceNumber: string;
  purchaseOrderId: string;
  supplierId: string;
  supplierName: string;
  invoicedQuantity: number;
  unitPriceToman: number;
  subtotalToman: number;
  taxToman: number;
  totalToman: number;
  issueDate: string;
  dueDate: string;
  matchingStatus: 'pending' | 'matched' | 'quantity_mismatch' | 'price_mismatch';
  matchingNotes: string;
  status: ProcSupplierInvoiceStatus;
  linkedFinancePurchaseInvoiceId: string | null;
  paidAmountToman: number;
  idempotencyKey: string;
  createdAt: string;
}

export interface ProcAuditEvent {
  id: string;
  workspaceId: string;
  entityType: 'supplier' | 'purchase_request' | 'rfq' | 'quotation' | 'purchase_order' | 'goods_receipt' | 'supplier_invoice';
  entityId: string;
  action: string;
  actorUserId: string;
  actorName: string;
  summary: string;
  occurredAt: string;
}

/* ---------- 5. Platform Data Integrity Audit & Recovery (Sections 36-38, 57) ---------- */

export type IntegrityFindingCategory =
  | 'auto_repairable'
  | 'user_choice'
  | 'historical_preserved'
  | 'unrecoverable';

export type IntegritySeverity = 'critical' | 'warning' | 'info';

export interface IntegrityFinding {
  id: string;
  workspaceId: string | null;
  moduleKey: string;
  checkCode: string;
  severity: IntegritySeverity;
  category: IntegrityFindingCategory;
  entityType: string;
  entityId: string;
  titleFa: string;
  detailFa: string;
  suggestedActionFa: string;
}

export interface IntegrityAuditReport {
  executedAt: string;
  schemaVersion: number;
  totalChecksRun: number;
  healthyChecks: number;
  findings: IntegrityFinding[];
  countsByCategory: Record<IntegrityFindingCategory, number>;
  countsBySeverity: Record<IntegritySeverity, number>;
  moduleRecordCounts: Record<string, number>;
}

export interface RepositoryBackupEnvelope {
  format: 'tadbir_comprehensive_backup_v1';
  exportedAt: string;
  schemaVersion: number;
  activeWorkspaceId: string;
  noteFa: string;
  collectionCounts: Record<string, number>;
  repositoryState: unknown;
}

export interface PlatformIntegrationRepositorySlice {
  platformEntityLinks: PlatformEntityLink[];
  platformDomainEvents: PlatformDomainEvent[];
  platformIdempotencyKeys: Record<string, string>;
  platformMigrationHistory: PlatformMigrationRecord[];
  // Procurement 2.0 (Module #22)
  procSuppliers: ProcSupplier[];
  procPurchaseRequests: ProcPurchaseRequest[];
  procRfqs: ProcRfq[];
  procQuotations: ProcQuotation[];
  procPurchaseOrders: ProcPurchaseOrder[];
  procGoodsReceipts: ProcGoodsReceipt[];
  procSupplierInvoices: ProcSupplierInvoice[];
  procAuditEvents: ProcAuditEvent[];
}

export const PROC_REQUEST_STATUS_LABELS: Record<ProcPurchaseRequestStatus, string> = {
  draft: 'پیش‌نویس',
  pending_approval: 'در انتظار تأیید گردش کار',
  approved: 'تأییدشده',
  rejected: 'ردشده',
  rfq_issued: 'استعلام بها صادر شد',
  ordered: 'سفارش خرید صادر شد',
  cancelled: 'لغوشده',
};

export const PROC_PO_STATUS_LABELS: Record<ProcPurchaseOrderStatus, string> = {
  issued: 'صادرشده (تعهد خرید)',
  partially_received: 'تحویل جزئی',
  received: 'تحویل کامل',
  invoiced: 'فاکتور تطبیق‌یافته',
  closed: 'بسته‌شده',
  cancelled: 'لغوشده',
};

export const PROC_INVOICE_STATUS_LABELS: Record<ProcSupplierInvoiceStatus, string> = {
  submitted: 'ثبت‌شده',
  matched: 'تطبیق سه‌جانبه موفق',
  variance_blocked: 'مسدود (اختلاف تطبیق)',
  recognized_in_finance: 'شناسایی در حساب‌های پرداختنی (AP)',
  partially_paid: 'پرداخت جزئی',
  paid: 'تسویه‌شده',
};
