import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  INITIAL_AUDIT_ACTIONS,
  INITIAL_CATEGORIES,
  INITIAL_INVOICES,
  INITIAL_PARTIES,
  INITIAL_PERMISSIONS,
  INITIAL_PRICE_LISTS,
  INITIAL_PRODUCTS,
  INITIAL_STOCK_MOVEMENTS,
  INITIAL_STOCKS,
  INITIAL_TRANSACTIONS,
  INITIAL_WAREHOUSES,
  PRODUCT_IMAGES,
} from '../data/mockData';
import {
  EXTRA_INITIAL_TRANSACTIONS,
  INITIAL_BUSINESS_SETTINGS,
  INITIAL_FINANCIAL_ACCOUNTS,
  INITIAL_MEDIA_ASSETS,
  INITIAL_PURCHASE_INVOICES,
  INITIAL_STAFF_USERS,
} from '../data/extendedMockData';
import {
  INITIAL_CMS_ARTICLES,
  INITIAL_CMS_BANNERS,
  INITIAL_CMS_MENUS,
  INITIAL_CMS_PAGES,
  INITIAL_ROLES,
} from '../data/cmsAndRolesData';
import {
  INITIAL_AUTOMATION_RULES,
  INITIAL_OPERATIONAL_TASKS,
  INITIAL_PRODUCT_BUNDLES,
  INITIAL_PRODUCT_REVISIONS,
  INITIAL_QUALITY_DAMAGES,
} from '../data/intelligenceMockData';
import {
  INITIAL_CMS_PAGE_BLOCKS,
  INITIAL_CONTENT_STUDIO_ITEMS,
  INITIAL_MEDIA_FOLDERS,
  INITIAL_PARTNER_CATALOGS,
  INITIAL_PAYROLL_RECORDS,
  INITIAL_PETTY_CASH_ENTRIES,
  INITIAL_SALES_TARGET_RULES,
} from '../data/phase7MockData';
import {
  INITIAL_CONSIGNMENT_PLACEMENTS,
  INITIAL_COST_CENTERS,
  INITIAL_PARTNER_RESTOCK_CADENCES,
} from '../data/phase8MockData';
import {
  INITIAL_B2B_PORTAL_LINKS,
  INITIAL_B2B_PRE_ORDERS,
} from '../data/b2bPortalMockData';
import {
  ENRICHED_INITIAL_AUDIT_ACTIONS,
  INITIAL_B2B_PIPELINE_LEADS,
  INITIAL_INVOICE_SHIPMENTS,
  INITIAL_PROFORMA_INVOICES,
  INITIAL_SALES_RETURNS,
  INITIAL_TASK_ENRICHMENTS,
} from '../data/salesExpansionMockData';
import {
  checkPreOrderStockAvailability,
  generatePortalToken,
} from '../domain/b2bPortalEngine';
import {
  SHIPMENT_STATUS_LABELS,
  validateAndComputeSalesReturn,
  type SalesReturnRequestLine,
} from '../domain/salesWorkflowEngine';
import { formatToman } from '../domain/formatters';
import { computeUpdatedPurchaseValuation } from '../domain/analytics';
import { detectOperationalAnomalies } from '../domain/businessIntelligence';
import { calculatePayrollNetPay } from '../domain/phase7Engines';
import { computeB2BRestockReminders, computeConsignmentSummary } from '../domain/phase8Engines';
import {
  calculateInvoiceTotals,
  calculatePaymentState,
  computeProductStockSummary,
  validateStockTransfer,
} from '../domain/invoice';
import { addJalaliDays, compareJalaliDates, CURRENT_JALALI_TODAY } from '../domain/jalali';
import { applyPaymentDelete, applyPaymentEdit } from '../domain/paymentReconciliation';
import {
  computeIssuedInvoiceStockDeltas,
  reconcileEditedInvoiceFinancials,
} from '../domain/invoiceEditEngine';
import type {
  AdminPermissions,
  AuditAction,
  AuditChangeCategory,
  AutomationRule,
  B2BPipelineLead,
  B2BPipelineStage,
  B2BPortalLink,
  B2BPreOrder,
  B2BPreOrderLine,
  BusinessSettings,
  Category,
  CmsArticle,
  CmsBannerSlot,
  CmsMenuItem,
  CmsPageItem,
  ConsignmentPlacement,
  ContentStage,
  ContentStudioItem,
  CostCenter,
  DamageDisposition,
  DamageInspectionStatus,
  DiscountMode,
  FinancialAccount,
  FinancialTransaction,
  InvoiceLineItem,
  InvoicePayment,
  InvoiceShipment,
  MediaAsset,
  MediaFolderItem,
  OperationalTask,
  OperationalTaskStatus,
  PartnerCatalog,
  PartnerRestockCadence,
  Party,
  PartyType,
  PaymentStage,
  PayrollRecord,
  PermissionKey,
  PettyCashEntry,
  PettyCashStatus,
  PriceList,
  Product,
  ProductBundle,
  ProductRevision,
  ProductStatus,
  PurchaseInvoice,
  PurchaseLineItem,
  QualityDamageRecord,
  RoleDefinition,
  SalesChannel,
  SalesInvoice,
  SalesReturn,
  SalesTargetRule,
  StaffUser,
  StockMovement,
  StockTransferInput,
  Warehouse,
  WarehouseStock,
} from '../domain/types';

export interface ToastItem {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}

export interface SaveInvoicePayload {
  id?: string;
  salesChannel: SalesChannel;
  partyId: string;
  warehouseId: string;
  issueDateJalali: string;
  dueDateJalali: string;
  items: InvoiceLineItem[];
  invoiceDiscountMode: DiscountMode;
  invoiceDiscountValue: number;
  notes: string;
  deductStockOnIssue?: boolean;
}

export interface QuickCreatePartyPayload {
  name: string;
  contactPerson: string;
  type: PartyType;
  phone: string;
  city: string;
  address: string;
  priceListId: string | null;
}

export interface RecordPaymentPayload {
  invoiceId: string;
  amount: number;
  method: InvoicePayment['method'];
  accountName: string;
  referenceNumber: string;
  note?: string;
}

export interface RecordPurchasePayload {
  supplierId: string;
  warehouseId: string;
  dateJalali: string;
  items: Array<{
    productId: string;
    quantity: number;
    unitCost: number;
  }>;
  paidAmount?: number;
  accountName?: string;
  settlementPlan?: PaymentStage[];
  notes?: string;
}

export interface UpdatePaymentPayload {
  documentKind: 'sales' | 'purchase';
  documentId: string;
  paymentId: string;
  amount: number;
  dateJalali: string;
  method: InvoicePayment['method'];
  accountName: string;
  referenceNumber: string;
  note?: string;
}

export interface WarehouseStockEntryInput {
  warehouseId: string;
  physicalQty: number;
  reservedQty: number;
}

export interface RecordTransactionPayload {
  dateJalali: string;
  type: FinancialTransaction['type'];
  title: string;
  partyId?: string;
  partyName: string;
  accountId?: string;
  accountName: string;
  amount: number;
  feeToman?: number;
  methodLabel?: string;
  categoryLabel?: string;
  costCenterId?: string;
  costCenterName?: string;
  relatedDocType?: FinancialTransaction['relatedDocType'];
  relatedDocId?: string;
  relatedDocNumber?: string;
  referenceCode: string;
  status: FinancialTransaction['status'];
  notes?: string;
}

export interface SavePartyPayload {
  id?: string;
  name: string;
  contactPerson: string;
  type: PartyType;
  categoryLabel: string;
  phone: string;
  secondaryPhone?: string;
  email?: string;
  province?: string;
  city: string;
  postalCode?: string;
  address: string;
  nationalOrEconomicId?: string;
  priceListId: string | null;
  creditLimitToman: number;
  paymentTermsDays?: number;
  consignmentEnabled?: boolean;
  notes?: string;
}

export interface CreateConsignmentPayload {
  partnerId: string;
  warehouseId: string;
  placedDateJalali: string;
  commissionPercent: number;
  notes?: string;
  items: Array<{ productId: string; deliveredQty: number; unitWholesalePrice: number }>;
}

export interface RecordPurchasePaymentPayload {
  purchaseId: string;
  amount: number;
  dateJalali: string;
  method: InvoicePayment['method'];
  accountName: string;
  referenceNumber: string;
  note?: string;
}

export interface TransferBetweenAccountsPayload {
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  dateJalali: string;
  referenceCode?: string;
  note?: string;
}

export interface CreateStaffUserPayload {
  fullName: string;
  roleId: StaffUser['roleId'];
  roleTitle: string;
  department: string;
  branchName: string;
  email: string;
  phone: string;
  twoFactorEnabled?: boolean;
  notes?: string;
}

interface AdminStoreValue {
  products: Product[];
  categories: Category[];
  priceLists: PriceList[];
  warehouses: Warehouse[];
  stocks: WarehouseStock[];
  stockMovements: StockMovement[];
  parties: Party[];
  invoices: SalesInvoice[];
  purchaseInvoices: PurchaseInvoice[];
  transactions: FinancialTransaction[];
  financialAccounts: FinancialAccount[];
  mediaAssets: MediaAsset[];
  auditActions: AuditAction[];
  permissions: AdminPermissions;
  roles: RoleDefinition[];
  staffUsers: StaffUser[];
  cmsPages: CmsPageItem[];
  cmsBanners: CmsBannerSlot[];
  cmsMenus: CmsMenuItem[];
  cmsArticles: CmsArticle[];
  productBundles: ProductBundle[];
  qualityDamages: QualityDamageRecord[];
  productRevisions: ProductRevision[];
  operationalTasks: OperationalTask[];
  automationRules: AutomationRule[];
  payrollRecords: PayrollRecord[];
  salesTargets: SalesTargetRule[];
  pettyCashEntries: PettyCashEntry[];
  contentItems: ContentStudioItem[];
  partnerCatalogs: PartnerCatalog[];
  mediaFolders: MediaFolderItem[];
  costCenters: CostCenter[];
  consignments: ConsignmentPlacement[];
  restockCadences: PartnerRestockCadence[];
  b2bPortalLinks: B2BPortalLink[];
  b2bPreOrders: B2BPreOrder[];
  b2bLeads: B2BPipelineLead[];
  salesReturns: SalesReturn[];
  businessSettings: BusinessSettings;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  togglePermission: (key: PermissionKey) => void;
  createRole: (payload: Omit<RoleDefinition, 'id' | 'updatedAtJalali'>) => RoleDefinition;
  updateRole: (roleId: string, patch: Partial<Pick<RoleDefinition, 'name' | 'code' | 'description'>>) => void;
  deleteRole: (roleId: string) => { ok: boolean; error?: string };
  toggleRolePermission: (roleId: string, key: PermissionKey) => void;
  assignUserRole: (userId: string, roleId: string, syncPermissions?: boolean) => void;
  bulkAssignUsersRole: (userIds: string[], roleId: string) => void;
  applyRoleToSession: (roleId: string) => void;
  saveDraftInvoice: (payload: SaveInvoicePayload) => SalesInvoice;
  saveProformaInvoice: (payload: SaveInvoicePayload, validUntilJalali: string) => SalesInvoice;
  convertProformaToInvoice: (
    proformaId: string,
    deductStock?: boolean
  ) => { ok: boolean; error?: string; invoice?: SalesInvoice };
  updateInvoiceShipment: (
    invoiceId: string,
    shipment: InvoiceShipment
  ) => { ok: boolean; error?: string };
  createSalesReturn: (payload: {
    invoiceId: string;
    returnDateJalali: string;
    lines: SalesReturnRequestLine[];
    note?: string;
  }) => { ok: boolean; error?: string; salesReturn?: SalesReturn };
  createB2BLead: (payload: {
    storeName: string;
    storeType: B2BPipelineLead['storeType'];
    contactPerson: string;
    phone: string;
    city: string;
    estimatedMonthlyOrderToman: number;
    assignedRepId: string;
    nextFollowUpJalali: string;
    priceListInterest?: string;
    initialNote?: string;
  }) => B2BPipelineLead;
  moveB2BLeadStage: (leadId: string, stage: B2BPipelineStage) => void;
  addB2BLeadNote: (leadId: string, text: string, nextFollowUpJalali?: string) => void;
  convertB2BLeadToPartner: (leadId: string) => { ok: boolean; error?: string; party?: Party };
  toggleTaskSubtask: (taskId: string, subtaskId: string) => void;
  addTaskSubtask: (taskId: string, title: string) => void;
  addTaskComment: (taskId: string, text: string) => void;
  reassignOperationalTask: (taskId: string, assigneeId: string) => void;
  issueInvoice: (payload: SaveInvoicePayload) => SalesInvoice;
  updateIssuedInvoice: (payload: SaveInvoicePayload) => { ok: boolean; error?: string; invoice?: SalesInvoice };
  recordInvoicePayment: (payload: RecordPaymentPayload) => { ok: boolean; error?: string; invoice?: SalesInvoice };
  recordPurchasePayment: (payload: RecordPurchasePaymentPayload) => { ok: boolean; error?: string; purchase?: PurchaseInvoice };
  updateDocumentPayment: (payload: UpdatePaymentPayload) => { ok: boolean; error?: string };
  deleteDocumentPayment: (documentKind: 'sales' | 'purchase', documentId: string, paymentId: string) => { ok: boolean; error?: string };
  setDocumentSettlementPlan: (kind: 'sales' | 'purchase', docId: string, stages: PaymentStage[]) => void;
  quickCreateParty: (payload: QuickCreatePartyPayload) => Party;
  saveParty: (payload: SavePartyPayload) => Party;
  updatePartyNotes: (partyId: string, notes: string) => void;
  updateProduct: (updated: Product) => void;
  createProduct: (product: Omit<Product, 'id' | 'updatedAtJalali'>, initialStocks?: WarehouseStockEntryInput[]) => Product;
  adjustProductWarehouseStocks: (productId: string, entries: WarehouseStockEntryInput[], reason?: string) => void;
  bulkUpdateProductsStatus: (productIds: string[], status: ProductStatus) => void;
  updateProductPricing: (productId: string, updater: (prev: Product['pricing']) => Product['pricing']) => void;
  restoreProductRevision: (revisionId: string) => { ok: boolean; error?: string };
  createPriceList: (payload: Omit<PriceList, 'id' | 'assignedPartiesCount' | 'updatedAtJalali'>) => PriceList;
  updatePriceList: (id: string, patch: Partial<Omit<PriceList, 'id'>>) => void;
  deletePriceList: (id: string) => { ok: boolean; error?: string };
  createWarehouse: (payload: Omit<Warehouse, 'id'>) => Warehouse;
  updateWarehouse: (id: string, patch: Partial<Omit<Warehouse, 'id'>>) => void;
  setDefaultWarehouse: (id: string) => void;
  deleteWarehouse: (id: string) => { ok: boolean; error?: string };
  saveProductBundle: (bundle: Omit<ProductBundle, 'id' | 'updatedAtJalali'> & { id?: string }) => void;
  toggleProductBundle: (id: string) => void;
  deleteProductBundle: (id: string) => void;
  reportQualityDamage: (
    payload: Omit<QualityDamageRecord, 'id' | 'code' | 'productName' | 'sku' | 'warehouseName' | 'reportedAtJalali' | 'reportedBy'>
  ) => { ok: boolean; error?: string };
  updateQualityDamage: (
    id: string,
    patch: Partial<{ status: DamageInspectionStatus; disposition: DamageDisposition; notes: string }>
  ) => void;
  createOperationalTask: (
    payload: Omit<OperationalTask, 'id' | 'code' | 'createdAtJalali' | 'createdBy'>
  ) => OperationalTask;
  updateOperationalTaskStatus: (id: string, status: OperationalTaskStatus) => void;
  deleteOperationalTask: (id: string) => void;
  toggleAutomationRule: (id: string) => void;
  createAutomationRule: (
    payload: Omit<AutomationRule, 'id' | 'runsCount' | 'lastRunJalali'>
  ) => AutomationRule;
  runAutomationRulesNow: () => { createdCount: number };
  createStockTransfer: (input: StockTransferInput) => { ok: boolean; error?: string };
  recordProductPurchase: (payload: RecordPurchasePayload) => { ok: boolean; error?: string; purchase?: PurchaseInvoice };
  recordFinancialTransaction: (payload: RecordTransactionPayload) => FinancialTransaction;
  settleTransaction: (transactionId: string) => void;
  transferBetweenAccounts: (payload: TransferBetweenAccountsPayload) => { ok: boolean; error?: string };
  updateFinancialAccount: (
    accountId: string,
    patch: Partial<Pick<FinancialAccount, 'notes' | 'status' | 'lastReconciledJalali' | 'branchName'>>
  ) => void;
  createStaffUser: (payload: CreateStaffUserPayload) => StaffUser;
  updateStaffUser: (
    userId: string,
    patch: Partial<
      Pick<
        StaffUser,
        'fullName' | 'roleId' | 'roleTitle' | 'department' | 'branchName' | 'email' | 'phone' | 'notes' | 'twoFactorEnabled'
      >
    >
  ) => void;
  toggleStaffUserStatus: (userId: string) => void;
  updateStaffUserPermission: (userId: string, key: PermissionKey) => void;
  terminateStaffSession: (userId: string, sessionId: string) => void;
  bulkUpdateStaffStatus: (userIds: string[], status: StaffUser['status']) => void;
  saveCmsPage: (page: Omit<CmsPageItem, 'id' | 'updatedAtJalali' | 'updatedBy'> & { id?: string }) => void;
  deleteCmsPage: (id: string) => void;
  saveCmsBanner: (banner: Omit<CmsBannerSlot, 'id'> & { id?: string }) => void;
  toggleCmsBanner: (id: string) => void;
  reorderCmsBanner: (id: string, direction: 'up' | 'down') => void;
  deleteCmsBanner: (id: string) => void;
  saveCmsMenuItem: (item: Omit<CmsMenuItem, 'id'> & { id?: string }) => void;
  toggleCmsMenuItem: (id: string) => void;
  deleteCmsMenuItem: (id: string) => void;
  saveCmsArticle: (article: Omit<CmsArticle, 'id'> & { id?: string }) => void;
  deleteCmsArticle: (id: string) => void;
  updateBusinessSettings: (patch: Partial<BusinessSettings>) => void;
  uploadMediaAsset: (asset: Omit<MediaAsset, 'id' | 'uploadedAtJalali'>) => MediaAsset;
  deleteMediaAsset: (id: string) => void;
  updateMediaAsset: (
    id: string,
    patch: Partial<Pick<MediaAsset, 'name' | 'altText' | 'folder' | 'tags'>>
  ) => void;
  bulkDeleteMediaAssets: (ids: string[]) => void;
  bulkMoveMediaAssets: (ids: string[], folderId: string) => void;
  createMediaFolder: (label: string, parentId?: string | null) => MediaFolderItem;
  renameMediaFolder: (id: string, label: string) => void;
  deleteMediaFolder: (id: string) => { ok: boolean; error?: string };
  createCategory: (payload: Omit<Category, 'id' | 'productCount'>) => Category;
  updateCategory: (id: string, patch: Partial<Omit<Category, 'id' | 'productCount'>>) => void;
  deleteCategory: (id: string) => { ok: boolean; error?: string };
  savePayrollRecord: (record: Omit<PayrollRecord, 'netPayable'>) => void;
  payPayrollRecord: (payload: {
    payrollId: string;
    accountId: string;
    dateJalali: string;
    referenceCode?: string;
    note?: string;
  }) => { ok: boolean; error?: string };
  updateSalesTarget: (ruleId: string, patch: Partial<Omit<SalesTargetRule, 'id'>>) => void;
  applyCommissionToPayroll: (staffId: string, commissionAmount: number) => void;
  createPettyCashEntry: (
    payload: Omit<PettyCashEntry, 'id' | 'code' | 'accountName'>
  ) => PettyCashEntry;
  settlePettyCashEntry: (id: string, nextStatus: PettyCashStatus) => void;
  saveContentItem: (item: Omit<ContentStudioItem, 'id' | 'code'> & { id?: string; code?: string }) => ContentStudioItem;
  moveContentItemStage: (id: string, stage: ContentStage) => void;
  deleteContentItem: (id: string) => void;
  savePartnerCatalog: (
    catalog: Omit<PartnerCatalog, 'id' | 'code' | 'priceListName' | 'updatedAtJalali'> & {
      id?: string;
      code?: string;
    }
  ) => PartnerCatalog;
  togglePartnerCatalog: (id: string) => void;
  deletePartnerCatalog: (id: string) => void;
  saveCostCenter: (payload: Omit<CostCenter, 'id' | 'code'> & { id?: string; code?: string }) => CostCenter;
  toggleCostCenter: (id: string) => void;
  createConsignmentPlacement: (payload: CreateConsignmentPayload) => { ok: boolean; error?: string; placement?: ConsignmentPlacement };
  updateConsignmentItemReport: (placementId: string, itemId: string, soldQty: number, returnedQty: number) => void;
  settleConsignmentMonthlySales: (placementId: string) => { ok: boolean; error?: string; invoice?: SalesInvoice };
  createRestockFollowUpTask: (cadenceId: string) => OperationalTask | null;
  bulkCreateOverdueRestockTasks: () => number;
  createB2BPortalLink: (payload: {
    partnerId: string;
    priceListId: string;
    warehouseId: string;
    minOrderAmountToman: number;
    expiresAtJalali: string;
    note?: string;
  }) => { ok: boolean; error?: string; link?: B2BPortalLink };
  toggleB2BPortalLink: (linkId: string) => void;
  regenerateB2BPortalToken: (linkId: string) => void;
  submitB2BPreOrder: (payload: {
    portalLinkId: string;
    items: B2BPreOrderLine[];
    requestedDeliveryJalali: string;
    partnerNote?: string;
  }) => { ok: boolean; error?: string; preOrder?: B2BPreOrder };
  approveB2BPreOrderToInvoice: (
    preOrderId: string,
    adminNote?: string
  ) => { ok: boolean; error?: string; invoice?: SalesInvoice };
  rejectB2BPreOrder: (preOrderId: string, adminNote: string) => void;
}

const AdminStoreContext = createContext<AdminStoreValue | null>(null);

const PAYMENT_METHOD_LABELS: Record<InvoicePayment['method'], string> = {
  bank_transfer: 'انتقال بانکی (پایا/ساتنا)',
  pos_card: 'کارت‌خوان فروشگاهی',
  cash: 'پرداخت نقدی',
  cheque: 'چک صیادی',
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function AdminStoreProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(() =>
    INITIAL_CATEGORIES.map((c, idx) => ({
      ...c,
      active: c.active ?? true,
      sortOrder: c.sortOrder ?? idx + 1,
      imageUrl:
        c.imageUrl ??
        INITIAL_PRODUCTS.find((p) => p.categoryId === c.id)?.imageUrl ??
        PRODUCT_IMAGES.rainbow,
    }))
  );
  const [priceLists, setPriceLists] = useState<PriceList[]>(INITIAL_PRICE_LISTS);
  const [warehouses, setWarehouses] = useState<Warehouse[]>(INITIAL_WAREHOUSES);
  const [stocks, setStocks] = useState<WarehouseStock[]>(INITIAL_STOCKS);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(INITIAL_STOCK_MOVEMENTS);
  const [parties, setParties] = useState<Party[]>(INITIAL_PARTIES);
  const [invoices, setInvoices] = useState<SalesInvoice[]>(() => [
    ...INITIAL_PROFORMA_INVOICES,
    ...INITIAL_INVOICES.map((inv) => ({
      ...inv,
      shipment: inv.shipment ?? INITIAL_INVOICE_SHIPMENTS[inv.id],
    })),
  ]);
  const [purchaseInvoices, setPurchaseInvoices] = useState<PurchaseInvoice[]>(INITIAL_PURCHASE_INVOICES);
  const [costCenters, setCostCenters] = useState<CostCenter[]>(INITIAL_COST_CENTERS);
  const [consignments, setConsignments] = useState<ConsignmentPlacement[]>(
    INITIAL_CONSIGNMENT_PLACEMENTS
  );
  const [restockCadences] = useState<PartnerRestockCadence[]>(INITIAL_PARTNER_RESTOCK_CADENCES);
  const [b2bPortalLinks, setB2bPortalLinks] = useState<B2BPortalLink[]>(INITIAL_B2B_PORTAL_LINKS);
  const [b2bPreOrders, setB2bPreOrders] = useState<B2BPreOrder[]>(INITIAL_B2B_PRE_ORDERS);
  const [b2bLeads, setB2bLeads] = useState<B2BPipelineLead[]>(INITIAL_B2B_PIPELINE_LEADS);
  const [salesReturns, setSalesReturns] = useState<SalesReturn[]>(INITIAL_SALES_RETURNS);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>(() => {
    const base = [...INITIAL_TRANSACTIONS, ...EXTRA_INITIAL_TRANSACTIONS];
    const expenseCenters = ['cc-production', 'cc-retail-store', 'cc-online', 'cc-marketing', 'cc-wholesale'];
    let expIdx = 0;
    return base.map((tr) => {
      if ((tr.type === 'expense' || tr.type === 'payment') && !tr.costCenterId) {
        const ccId =
          tr.title.includes('بسته‌بندی') || tr.title.includes('چوب') || tr.title.includes('کارگاه')
            ? 'cc-production'
            : tr.title.includes('اجاره') || tr.title.includes('شعبه')
              ? 'cc-retail-store'
              : tr.title.includes('اینستاگرام') || tr.title.includes('تبلیغ')
                ? 'cc-marketing'
                : expenseCenters[expIdx++ % expenseCenters.length];
        const cc = INITIAL_COST_CENTERS.find((c) => c.id === ccId);
        return { ...tr, costCenterId: cc?.id, costCenterName: cc?.name };
      }
      return tr;
    });
  });
  const [financialAccounts, setFinancialAccounts] = useState<FinancialAccount[]>(
    INITIAL_FINANCIAL_ACCOUNTS
  );
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>(INITIAL_MEDIA_ASSETS);
  const [mediaFolders, setMediaFolders] = useState<MediaFolderItem[]>(INITIAL_MEDIA_FOLDERS);
  const [auditActions, setAuditActions] = useState<AuditAction[]>(() => [
    ...ENRICHED_INITIAL_AUDIT_ACTIONS,
    ...INITIAL_AUDIT_ACTIONS,
  ]);
  const [permissions, setPermissions] = useState<AdminPermissions>({
    ...INITIAL_PERMISSIONS,
    canManageFinance: true,
    canManageUsers: true,
    canEditInvoicePayments: true,
    canManageCms: true,
    canAdjustInventory: true,
    canManageRoles: true,
  });
  const [roles, setRoles] = useState<RoleDefinition[]>(INITIAL_ROLES);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>(INITIAL_STAFF_USERS);
  const [cmsPages, setCmsPages] = useState<CmsPageItem[]>(() =>
    INITIAL_CMS_PAGES.map((pg) => ({
      ...pg,
      featuredImageUrl: pg.featuredImageUrl ?? PRODUCT_IMAGES.rainbow,
      publishDateJalali: pg.publishDateJalali ?? pg.updatedAtJalali,
      blocks: pg.blocks ?? INITIAL_CMS_PAGE_BLOCKS[pg.id] ?? [
        {
          id: `blk-init-${pg.id}`,
          type: 'rich_text',
          heading: pg.title,
          body: pg.summary,
          visible: true,
        },
      ],
    }))
  );
  const [cmsBanners, setCmsBanners] = useState<CmsBannerSlot[]>(INITIAL_CMS_BANNERS);
  const [cmsMenus, setCmsMenus] = useState<CmsMenuItem[]>(INITIAL_CMS_MENUS);
  const [cmsArticles, setCmsArticles] = useState<CmsArticle[]>(INITIAL_CMS_ARTICLES);
  const [productBundles, setProductBundles] = useState<ProductBundle[]>(INITIAL_PRODUCT_BUNDLES);
  const [qualityDamages, setQualityDamages] = useState<QualityDamageRecord[]>(INITIAL_QUALITY_DAMAGES);
  const [productRevisions, setProductRevisions] = useState<ProductRevision[]>(INITIAL_PRODUCT_REVISIONS);
  const [operationalTasks, setOperationalTasks] = useState<OperationalTask[]>(() =>
    INITIAL_OPERATIONAL_TASKS.map((t) => {
      const enrich = INITIAL_TASK_ENRICHMENTS[t.id];
      return enrich
        ? {
            ...t,
            category: t.category ?? enrich.category,
            estimatedMinutes: t.estimatedMinutes ?? enrich.estimatedMinutes,
            subtasks: t.subtasks ?? enrich.subtasks,
            comments: t.comments ?? enrich.comments,
          }
        : t;
    })
  );
  const [automationRules, setAutomationRules] = useState<AutomationRule[]>(INITIAL_AUTOMATION_RULES);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>(INITIAL_PAYROLL_RECORDS);
  const [salesTargets, setSalesTargets] = useState<SalesTargetRule[]>(INITIAL_SALES_TARGET_RULES);
  const [pettyCashEntries, setPettyCashEntries] = useState<PettyCashEntry[]>(() =>
    INITIAL_PETTY_CASH_ENTRIES.map((pc, idx) => {
      if (pc.costCenterId) return pc;
      const cc = INITIAL_COST_CENTERS[idx % INITIAL_COST_CENTERS.length];
      return { ...pc, costCenterId: cc.id, costCenterName: cc.name };
    })
  );
  const [contentItems, setContentItems] = useState<ContentStudioItem[]>(INITIAL_CONTENT_STUDIO_ITEMS);
  const [partnerCatalogs, setPartnerCatalogs] = useState<PartnerCatalog[]>(INITIAL_PARTNER_CATALOGS);
  const [businessSettings, setBusinessSettings] = useState<BusinessSettings>(INITIAL_BUSINESS_SETTINGS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = makeId('toast');
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const appendAudit = useCallback(
    (
      actionTitle: string,
      entityRef: string,
      module: AuditAction['module'],
      meta?: {
        changeCategory?: AuditChangeCategory;
        beforeSummary?: string;
        afterSummary?: string;
        entityPath?: string;
        actorRole?: string;
      }
    ) => {
      const inferredCategory: AuditChangeCategory =
        meta?.changeCategory ??
        (module === 'pricing'
          ? 'pricing'
          : module === 'inventory'
            ? 'inventory'
            : module === 'sales'
              ? 'invoice'
              : 'general');

      setAuditActions((prev) => [
        {
          id: makeId('act'),
          timestampJalali: `${CURRENT_JALALI_TODAY} · اکنون`,
          actorName: 'سعید محمدی',
          actorRole: meta?.actorRole ?? 'مدیر عملیات و فروش',
          actionTitle,
          entityRef,
          module,
          changeCategory: inferredCategory,
          beforeSummary: meta?.beforeSummary,
          afterSummary: meta?.afterSummary,
          entityPath: meta?.entityPath,
        },
        ...prev,
      ]);
    },
    []
  );

  const togglePermission = useCallback(
    (key: keyof Omit<AdminPermissions, 'roleName'>) => {
      setPermissions((prev) => {
        const nextVal = !prev[key];
        return { ...prev, [key]: nextVal };
      });
    },
    []
  );

  const buildInvoiceObject = useCallback(
    (
      payload: SaveInvoicePayload,
      status: 'draft' | 'proforma' | 'issued',
      proformaValidUntilJalali?: string
    ): SalesInvoice => {
      const party = parties.find((p) => p.id === payload.partyId);
      const warehouse = warehouses.find((w) => w.id === payload.warehouseId);
      const totals = calculateInvoiceTotals(
        payload.items,
        payload.invoiceDiscountMode,
        payload.invoiceDiscountValue
      );

      const existing = payload.id ? invoices.find((inv) => inv.id === payload.id) : undefined;
      const existingPayments = existing?.payments ?? [];
      const payState = calculatePaymentState(totals.netTotal, existingPayments);

      const nextSeq = 1043 + invoices.filter((i) => i.status === 'issued').length;
      const draftSeq = 20 + invoices.filter((i) => i.status === 'draft').length;
      const proformaSeq = 203 + invoices.filter((i) => i.status === 'proforma').length;
      const invoiceNumber =
        existing && existing.status === status
          ? existing.invoiceNumber
          : status === 'issued'
            ? `INV-1404-${nextSeq}`
            : status === 'proforma'
              ? `PRF-1404-${proformaSeq}`
              : `DRF-1404-0${draftSeq}`;

      // Deep-clone line items so historical issued invoice prices stay immutable
      const snapshotItems = payload.items.map((item) => ({ ...item }));

      return {
        id: existing?.id ?? makeId('inv'),
        invoiceNumber,
        salesChannel: payload.salesChannel,
        status,
        paymentStatus: payState.paymentStatus,
        partyId: payload.partyId,
        partyName: party?.name ?? 'مشتری نامشخص',
        partyPhone: party?.phone ?? '',
        priceListName: party?.priceListName ?? 'خرده‌فروشی استاندارد',
        warehouseId: payload.warehouseId,
        warehouseName: warehouse?.name ?? 'انبار مرکزی تهران',
        issueDateJalali: payload.issueDateJalali,
        dueDateJalali: payload.dueDateJalali,
        items: snapshotItems,
        invoiceDiscountMode: payload.invoiceDiscountMode,
        invoiceDiscountValue: payload.invoiceDiscountValue,
        subtotal: totals.subtotal,
        itemDiscountsTotal: totals.itemDiscountsTotal,
        invoiceDiscountAmount: totals.invoiceDiscountAmount,
        netTotal: totals.netTotal,
        paidAmount: payState.paidAmount,
        remainingAmount: payState.remainingAmount,
        payments: existingPayments,
        notes: payload.notes,
        stockDeducted: status === 'issued' ? Boolean(payload.deductStockOnIssue) : false,
        createdBy: 'سعید محمدی',
        priceSnapshotLocked: status === 'issued',
        proformaValidUntilJalali:
          status === 'proforma'
            ? proformaValidUntilJalali || addJalaliDays(payload.issueDateJalali, 7)
            : existing?.proformaValidUntilJalali,
        proformaShareToken:
          status === 'proforma'
            ? existing?.proformaShareToken ?? `prf-${Math.random().toString(36).slice(2, 8)}`
            : existing?.proformaShareToken,
        shipment:
          status === 'issued'
            ? existing?.shipment ?? {
                status: 'pending_pack',
                carrierType: payload.salesChannel === 'wholesale' ? 'freight' : 'tipax',
                carrierName: '',
                trackingCode: '',
                shippingCostToman: 0,
              }
            : existing?.shipment,
        returnedTotalToman: existing?.returnedTotalToman ?? 0,
      };
    },
    [invoices, parties, warehouses]
  );

  const saveDraftInvoice = useCallback(
    (payload: SaveInvoicePayload): SalesInvoice => {
      // Business rule: saving/editing a draft NEVER reduces or reserves inventory stock.
      const draft = buildInvoiceObject(payload, 'draft');
      setInvoices((prev) => {
        const exists = prev.some((inv) => inv.id === draft.id);
        return exists ? prev.map((inv) => (inv.id === draft.id ? draft : inv)) : [draft, ...prev];
      });
      appendAudit(`ذخیره پیش‌نویس فاکتور برای ${draft.partyName}`, draft.invoiceNumber, 'sales');
      pushToast({
        tone: 'info',
        title: 'پیش‌نویس فاکتور ذخیره شد (شبیه‌سازی)',
        description: `شماره ${draft.invoiceNumber} بدون تغییر در موجودی انبار ذخیره شد.`,
      });
      return draft;
    },
    [appendAudit, buildInvoiceObject, pushToast]
  );

  const issueInvoice = useCallback(
    (payload: SaveInvoicePayload): SalesInvoice => {
      const issued = buildInvoiceObject(payload, 'issued');
      setInvoices((prev) => {
        const exists = prev.some((inv) => inv.id === issued.id);
        return exists ? prev.map((inv) => (inv.id === issued.id ? issued : inv)) : [issued, ...prev];
      });

      // Increase customer receivable balance (invoice can remain unpaid until payment is recorded)
      setParties((prev) =>
        prev.map((p) =>
          p.id === issued.partyId ? { ...p, balanceToman: p.balanceToman + issued.remainingAmount } : p
        )
      );

      // Distinct business operation: only reserve/deduct stock if explicitly selected on issuance
      if (payload.deductStockOnIssue) {
        setStocks((prev) =>
          prev.map((st) => {
            const matchingItems = issued.items.filter(
              (li) => li.productId === st.productId && li.warehouseId === st.warehouseId
            );
            if (matchingItems.length === 0) return st;
            const totalQty = matchingItems.reduce((sum, li) => sum + li.quantity, 0);
            return {
              ...st,
              reservedQty: st.reservedQty + totalQty,
            };
          })
        );

        const newMovements: StockMovement[] = issued.items.map((li) => {
          const wh = warehouses.find((w) => w.id === li.warehouseId);
          return {
            id: makeId('mv'),
            dateJalali: issued.issueDateJalali,
            productId: li.productId,
            productName: li.productName,
            sku: li.sku,
            warehouseId: li.warehouseId,
            warehouseName: wh?.name ?? issued.warehouseName,
            type: 'reservation',
            quantityDelta: -li.quantity,
            referenceCode: issued.invoiceNumber,
            note: `رزرو موجودی بابت صدور فاکتور ${issued.partyName}`,
            actorName: 'سعید محمدی',
          };
        });
        setStockMovements((prev) => [...newMovements, ...prev]);
      }

      appendAudit(`صدور فاکتور فروش برای ${issued.partyName}`, issued.invoiceNumber, 'sales', {
        changeCategory: 'invoice',
        beforeSummary: 'سند جدید',
        afterSummary: formatToman(issued.netTotal),
        entityPath: `/sales/invoices/${issued.id}`,
      });
      pushToast({
        tone: 'success',
        title: `فاکتور ${issued.invoiceNumber} صادر شد (شبیه‌سازی)`,
        description: payload.deductStockOnIssue
          ? 'وضعیت پرداخت «پرداخت‌نشده» ثبت شد و اقلام در انبار رزرو شدند.'
          : 'فاکتور بدون رزرو خودکار انبار صادر شد؛ می‌توانید پرداخت را جداگانه ثبت کنید.',
      });
      return issued;
    },
    [appendAudit, buildInvoiceObject, pushToast, warehouses]
  );

  const saveProformaInvoice = useCallback(
    (payload: SaveInvoicePayload, validUntilJalali: string): SalesInvoice => {
      const proforma = buildInvoiceObject(payload, 'proforma', validUntilJalali);
      setInvoices((prev) => {
        const exists = prev.some((inv) => inv.id === proforma.id);
        return exists ? prev.map((inv) => (inv.id === proforma.id ? proforma : inv)) : [proforma, ...prev];
      });
      appendAudit(`صدور پیش‌فاکتور رسمی برای ${proforma.partyName}`, proforma.invoiceNumber, 'sales', {
        changeCategory: 'invoice',
        beforeSummary: 'پیش‌فاکتور جدید',
        afterSummary: `${formatToman(proforma.netTotal)} · اعتبار تا ${proforma.proformaValidUntilJalali}`,
        entityPath: `/sales/invoices/${proforma.id}`,
      });
      pushToast({
        tone: 'success',
        title: `پیش‌فاکتور رسمی ${proforma.invoiceNumber} ثبت شد`,
        description: `دارای اعتبار تا ${proforma.proformaValidUntilJalali} بدون کسر از موجودی انبار.`,
      });
      return proforma;
    },
    [appendAudit, buildInvoiceObject, pushToast]
  );

  const convertProformaToInvoice = useCallback(
    (
      proformaId: string,
      deductStock = true
    ): { ok: boolean; error?: string; invoice?: SalesInvoice } => {
      const proforma = invoices.find((inv) => inv.id === proformaId);
      if (!proforma) {
        return { ok: false, error: 'پیش‌فاکتور موردنظر یافت نشد.' };
      }
      if (proforma.status !== 'proforma') {
        return { ok: false, error: 'این سند در وضعیت پیش‌فاکتور رسمی نیست.' };
      }

      const nextSeq = 1043 + invoices.filter((i) => i.status === 'issued').length;
      const newNumber = `INV-1404-${nextSeq}`;
      const converted: SalesInvoice = {
        ...proforma,
        invoiceNumber: newNumber,
        status: 'issued',
        issueDateJalali: CURRENT_JALALI_TODAY,
        priceSnapshotLocked: true,
        stockDeducted: deductStock,
        shipment: proforma.shipment ?? {
          status: 'pending_pack',
          carrierType: proforma.salesChannel === 'wholesale' ? 'freight' : 'tipax',
          carrierName: '',
          trackingCode: '',
          shippingCostToman: 0,
        },
        notes: `${proforma.notes ? `${proforma.notes} | ` : ''}تبدیل‌شده از پیش‌فاکتور ${proforma.invoiceNumber}`,
      };

      setInvoices((prev) => prev.map((inv) => (inv.id === proformaId ? converted : inv)));
      setParties((prev) =>
        prev.map((p) =>
          p.id === converted.partyId
            ? { ...p, balanceToman: p.balanceToman + converted.remainingAmount }
            : p
        )
      );

      if (deductStock) {
        setStocks((prev) =>
          prev.map((st) => {
            const matchingItems = converted.items.filter(
              (li) => li.productId === st.productId && li.warehouseId === st.warehouseId
            );
            if (matchingItems.length === 0) return st;
            const totalQty = matchingItems.reduce((sum, li) => sum + li.quantity, 0);
            return { ...st, reservedQty: st.reservedQty + totalQty };
          })
        );
        const movements: StockMovement[] = converted.items.map((li) => {
          const wh = warehouses.find((w) => w.id === li.warehouseId);
          return {
            id: makeId('mv'),
            dateJalali: CURRENT_JALALI_TODAY,
            productId: li.productId,
            productName: li.productName,
            sku: li.sku,
            warehouseId: li.warehouseId,
            warehouseName: wh?.name ?? converted.warehouseName,
            type: 'reservation',
            quantityDelta: -li.quantity,
            referenceCode: newNumber,
            note: `رزرو موجودی بابت تبدیل پیش‌فاکتور ${proforma.invoiceNumber}`,
            actorName: 'سعید محمدی',
          };
        });
        setStockMovements((prev) => [...movements, ...prev]);
      }

      appendAudit(
        `تبدیل پیش‌فاکتور ${proforma.invoiceNumber} به فاکتور رسمی ${newNumber}`,
        newNumber,
        'sales',
        {
          changeCategory: 'invoice',
          beforeSummary: `پیش‌فاکتور ${proforma.invoiceNumber}`,
          afterSummary: `فاکتور صادرشده ${newNumber} (${formatToman(converted.netTotal)})`,
          entityPath: `/sales/invoices/${converted.id}`,
        }
      );
      pushToast({
        tone: 'success',
        title: `پیش‌فاکتور به فاکتور ${newNumber} تبدیل شد`,
        description: 'مبلغ فاکتور در حساب مشتری ثبت و اقلام در انبار رزرو شدند.',
      });
      return { ok: true, invoice: converted };
    },
    [appendAudit, invoices, pushToast, warehouses]
  );

  const updateInvoiceShipment = useCallback(
    (invoiceId: string, shipment: InvoiceShipment): { ok: boolean; error?: string } => {
      const target = invoices.find((inv) => inv.id === invoiceId);
      if (!target) {
        return { ok: false, error: 'فاکتور موردنظر یافت نشد.' };
      }
      const prevStatusLabel = target.shipment
        ? SHIPMENT_STATUS_LABELS[target.shipment.status]
        : 'ثبت‌نشده';
      const nextStatusLabel = SHIPMENT_STATUS_LABELS[shipment.status];

      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoiceId ? { ...inv, shipment } : inv))
      );
      appendAudit(
        `به‌روزرسانی وضعیت ارسال فاکتور ${target.invoiceNumber}`,
        target.invoiceNumber,
        'sales',
        {
          changeCategory: 'invoice',
          beforeSummary: prevStatusLabel,
          afterSummary: `${nextStatusLabel}${shipment.trackingCode ? ` · کد رهگیری ${shipment.trackingCode}` : ''}`,
          entityPath: `/sales/invoices/${target.id}`,
        }
      );
      pushToast({
        tone: 'success',
        title: 'اطلاعات ارسال و باربری ذخیره شد',
        description: `وضعیت بسته: ${nextStatusLabel}`,
      });
      return { ok: true };
    },
    [appendAudit, invoices, pushToast]
  );

  const createSalesReturn = useCallback(
    (payload: {
      invoiceId: string;
      returnDateJalali: string;
      lines: SalesReturnRequestLine[];
      note?: string;
    }): { ok: boolean; error?: string; salesReturn?: SalesReturn } => {
      const invoice = invoices.find((inv) => inv.id === payload.invoiceId);
      if (!invoice) {
        return { ok: false, error: 'فاکتور انتخاب‌شده یافت نشد.' };
      }
      const computed = validateAndComputeSalesReturn(invoice, salesReturns, payload.lines);
      if (!computed.ok) {
        return { ok: false, error: computed.error };
      }

      const returnNumber = `RET-1404-00${salesReturns.length + 1}`;
      const newDamages: QualityDamageRecord[] = computed.damagedQuarantineItems.map((item, idx) => {
        const wh = warehouses.find((w) => w.id === item.warehouseId);
        const dmgCode = `DMG-404-0${21 + qualityDamages.length + idx}`;
        return {
          id: makeId('dmg'),
          code: dmgCode,
          productId: item.productId,
          productName: item.productName,
          sku: item.sku,
          warehouseId: item.warehouseId,
          warehouseName: wh?.name ?? invoice.warehouseName,
          quantity: item.quantity,
          reason: `${item.reason} (مرجوعی فاکتور ${invoice.invoiceNumber} — سند ${returnNumber})`,
          category: 'customer_return',
          photoUrl: item.imageUrl || PRODUCT_IMAGES.rainbow,
          status: 'reported',
          disposition: 'pending',
          reportedBy: 'سعید محمدی',
          reportedAtJalali: payload.returnDateJalali || CURRENT_JALALI_TODAY,
          notes: payload.note?.trim() || 'انتقال خودکار از سند برگشت از فروش',
        };
      });

      let dmgIdx = 0;
      const finalizedItems = computed.items.map((it) => {
        if (it.condition === 'damaged') {
          const linkedDmg = newDamages[dmgIdx++];
          return { ...it, quarantineRecordCode: linkedDmg?.code };
        }
        return it;
      });

      const createdReturn: SalesReturn = {
        id: makeId('ret'),
        returnNumber,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        partyId: invoice.partyId,
        partyName: invoice.partyName,
        warehouseId: invoice.warehouseId,
        warehouseName: invoice.warehouseName,
        returnDateJalali: payload.returnDateJalali || CURRENT_JALALI_TODAY,
        items: finalizedItems,
        totalCreditToman: computed.totalCreditToman,
        healthyUnitsCount: computed.healthyUnitsCount,
        damagedUnitsCount: computed.damagedUnitsCount,
        createdBy: 'سعید محمدی',
        note: payload.note?.trim() || undefined,
      };

      setSalesReturns((prev) => [createdReturn, ...prev]);

      // Update invoice returnedTotal & remaining balance
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoice.id
            ? {
                ...inv,
                returnedTotalToman: computed.updatedReturnedTotal,
                remainingAmount: computed.updatedRemainingAmount,
                paymentStatus: computed.updatedPaymentStatus,
              }
            : inv
        )
      );

      // Deduct return credit directly from customer's receivable balance
      setParties((prev) =>
        prev.map((p) =>
          p.id === invoice.partyId
            ? { ...p, balanceToman: Math.max(0, p.balanceToman - computed.partyBalanceDeduction) }
            : p
        )
      );

      // Route healthy items back to sellable warehouse inventory
      if (computed.healthyRestockDeltas.length > 0) {
        setStocks((prev) =>
          prev.map((st) => {
            const matches = computed.healthyRestockDeltas.filter(
              (d) => d.productId === st.productId && d.warehouseId === st.warehouseId
            );
            if (matches.length === 0) return st;
            const addQty = matches.reduce((s, m) => s + m.quantity, 0);
            return { ...st, physicalQty: st.physicalQty + addQty };
          })
        );
        const restockMoves: StockMovement[] = computed.healthyRestockDeltas.map((d) => {
          const wh = warehouses.find((w) => w.id === d.warehouseId);
          return {
            id: makeId('mv'),
            dateJalali: createdReturn.returnDateJalali,
            productId: d.productId,
            productName: d.productName,
            sku: d.sku,
            warehouseId: d.warehouseId,
            warehouseName: wh?.name ?? invoice.warehouseName,
            type: 'adjustment',
            quantityDelta: d.quantity,
            referenceCode: returnNumber,
            note: `بازگشت سالم کالا از مرجوعی فاکتور ${invoice.invoiceNumber}`,
            actorName: 'سعید محمدی',
          };
        });
        setStockMovements((prev) => [...restockMoves, ...prev]);
      }

      // Route damaged items directly to Quarantine / Quality Control
      if (newDamages.length > 0) {
        setQualityDamages((prev) => [...newDamages, ...prev]);
      }

      appendAudit(
        `ثبت برگشت از فروش ${returnNumber} برای فاکتور ${invoice.invoiceNumber}`,
        returnNumber,
        'sales',
        {
          changeCategory: 'inventory',
          beforeSummary: `بدهی فاکتور: ${formatToman(invoice.remainingAmount)}`,
          afterSummary: `کسر ${formatToman(computed.totalCreditToman)} · ${computed.healthyUnitsCount} سالم به انبار + ${computed.damagedUnitsCount} آسیب‌دیده به قرنطینه`,
          entityPath: '/sales/returns',
        }
      );
      pushToast({
        tone: 'success',
        title: `سند برگشت از فروش ${returnNumber} ثبت شد`,
        description: `مبلغ ${formatToman(computed.totalCreditToman)} از بدهی ${invoice.partyName} کسر شد.`,
      });
      return { ok: true, salesReturn: createdReturn };
    },
    [appendAudit, invoices, pushToast, qualityDamages.length, salesReturns, warehouses]
  );

  const createB2BLead = useCallback(
    (payload: {
      storeName: string;
      storeType: B2BPipelineLead['storeType'];
      contactPerson: string;
      phone: string;
      city: string;
      estimatedMonthlyOrderToman: number;
      assignedRepId: string;
      nextFollowUpJalali: string;
      priceListInterest?: string;
      initialNote?: string;
    }): B2BPipelineLead => {
      const rep = staffUsers.find((u) => u.id === payload.assignedRepId) ?? staffUsers[0];
      const lead: B2BPipelineLead = {
        id: makeId('lead'),
        code: `B2B-404-0${17 + b2bLeads.length}`,
        storeName: payload.storeName.trim(),
        storeType: payload.storeType,
        contactPerson: payload.contactPerson.trim(),
        phone: payload.phone.trim(),
        city: payload.city.trim(),
        stage: 'initial_contact',
        estimatedMonthlyOrderToman: Math.max(0, Math.round(payload.estimatedMonthlyOrderToman)),
        assignedRepId: rep?.id ?? 'staff-1',
        assignedRepName: rep?.fullName ?? 'سعید محمدی',
        nextFollowUpJalali: payload.nextFollowUpJalali || addJalaliDays(CURRENT_JALALI_TODAY, 3),
        createdAtJalali: CURRENT_JALALI_TODAY,
        lastContactJalali: CURRENT_JALALI_TODAY,
        priceListInterest: payload.priceListInterest || 'همکار سطح نقره‌ای',
        notes: payload.initialNote?.trim()
          ? [
              {
                id: makeId('ln'),
                dateJalali: CURRENT_JALALI_TODAY,
                author: 'سعید محمدی',
                text: payload.initialNote.trim(),
              },
            ]
          : [],
      };
      setB2bLeads((prev) => [lead, ...prev]);
      appendAudit(`ثبت سرنخ همکار عمده جدید: ${lead.storeName}`, lead.code, 'sales', {
        changeCategory: 'general',
        beforeSummary: 'سرنخ جدید',
        afterSummary: `مرحله تماس اولیه · پتانسیل ${formatToman(lead.estimatedMonthlyOrderToman)}`,
        entityPath: '/sales/b2b-pipeline',
      });
      pushToast({
        tone: 'success',
        title: 'سرنخ همکار عمده ثبت شد',
        description: `${lead.storeName} به مرحله «تماس اولیه» اضافه شد.`,
      });
      return lead;
    },
    [appendAudit, b2bLeads.length, pushToast, staffUsers]
  );

  const moveB2BLeadStage = useCallback(
    (leadId: string, stage: B2BPipelineStage) => {
      const target = b2bLeads.find((l) => l.id === leadId);
      if (!target || target.stage === stage) return;
      setB2bLeads((prev) =>
        prev.map((l) =>
          l.id === leadId ? { ...l, stage, lastContactJalali: CURRENT_JALALI_TODAY } : l
        )
      );
      const stageLabels: Record<B2BPipelineStage, string> = {
        initial_contact: 'تماس اولیه',
        catalog_sent: 'ارسال کاتالوگ اختصاصی',
        sample_sent: 'ارسال نمونه',
        first_wholesale_order: 'اولین سفارش عمده',
      };
      appendAudit(
        `ارتقای مرحله سرنخ B2B «${target.storeName}»`,
        target.code,
        'sales',
        {
          changeCategory: 'general',
          beforeSummary: stageLabels[target.stage],
          afterSummary: stageLabels[stage],
          entityPath: '/sales/b2b-pipeline',
        }
      );
      pushToast({
        tone: 'info',
        title: 'مرحله مذاکره به‌روزرسانی شد',
        description: `${target.storeName} ← ${stageLabels[stage]}`,
      });
    },
    [appendAudit, b2bLeads, pushToast]
  );

  const addB2BLeadNote = useCallback(
    (leadId: string, text: string, nextFollowUpJalali?: string) => {
      if (!text.trim()) return;
      setB2bLeads((prev) =>
        prev.map((l) =>
          l.id === leadId
            ? {
                ...l,
                lastContactJalali: CURRENT_JALALI_TODAY,
                nextFollowUpJalali: nextFollowUpJalali || l.nextFollowUpJalali,
                notes: [
                  {
                    id: makeId('ln'),
                    dateJalali: CURRENT_JALALI_TODAY,
                    author: 'سعید محمدی',
                    text: text.trim(),
                  },
                  ...l.notes,
                ],
              }
            : l
        )
      );
      pushToast({ tone: 'success', title: 'گزارش مذاکره ثبت شد' });
    },
    [pushToast]
  );

  const convertB2BLeadToPartner = useCallback(
    (leadId: string): { ok: boolean; error?: string; party?: Party } => {
      const lead = b2bLeads.find((l) => l.id === leadId);
      if (!lead) return { ok: false, error: 'سرنخ موردنظر یافت نشد.' };
      if (lead.convertedPartyId) {
        const existingParty = parties.find((p) => p.id === lead.convertedPartyId);
        if (existingParty) return { ok: true, party: existingParty };
      }

      const matchedPl =
        priceLists.find((pl) => pl.name === lead.priceListInterest) ??
        priceLists.find((pl) => pl.id === 'pl-wholesale-silver') ??
        priceLists[0];

      const newParty: Party = {
        id: makeId('party'),
        code: `PRT-WHS-${110 + parties.length}`,
        name: lead.storeName,
        contactPerson: lead.contactPerson,
        type: 'partner_store',
        categoryLabel: lead.storeType,
        phone: lead.phone,
        city: lead.city,
        address: `${lead.city} — ثبت‌شده از قیف فروش عمده (${lead.code})`,
        priceListId: matchedPl?.id ?? 'pl-wholesale-silver',
        priceListName: matchedPl?.name ?? 'همکار سطح نقره‌ای',
        balanceToman: 0,
        creditLimitToman: Math.max(25_000_000, lead.estimatedMonthlyOrderToman),
        paymentTermsDays: 14,
        notes: `تبدیل‌شده از سرنخ ${lead.code} در تاریخ ${CURRENT_JALALI_TODAY}`,
      };

      setParties((prev) => [newParty, ...prev]);
      setB2bLeads((prev) =>
        prev.map((l) =>
          l.id === leadId
            ? {
                ...l,
                stage: 'first_wholesale_order',
                convertedPartyId: newParty.id,
                lastContactJalali: CURRENT_JALALI_TODAY,
              }
            : l
        )
      );
      appendAudit(`تبدیل سرنخ B2B «${lead.storeName}» به همکار فعال`, newParty.code, 'parties', {
        changeCategory: 'general',
        beforeSummary: lead.code,
        afterSummary: `طرف حساب همکار ${newParty.code}`,
        entityPath: `/parties/${newParty.id}`,
      });
      pushToast({
        tone: 'success',
        title: `${lead.storeName} به همکار فعال تبدیل شد`,
        description: `طرف حساب جدید با لیست قیمت «${newParty.priceListName}» ایجاد گردید.`,
      });
      return { ok: true, party: newParty };
    },
    [appendAudit, b2bLeads, parties, priceLists, pushToast]
  );

  const toggleTaskSubtask = useCallback((taskId: string, subtaskId: string) => {
    setOperationalTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const nextSubs = (t.subtasks ?? []).map((s) =>
          s.id === subtaskId ? { ...s, done: !s.done } : s
        );
        const allDone = nextSubs.length > 0 && nextSubs.every((s) => s.done);
        return {
          ...t,
          subtasks: nextSubs,
          status: allDone ? 'done' : t.status === 'open' ? 'in_progress' : t.status,
        };
      })
    );
  }, []);

  const addTaskSubtask = useCallback((taskId: string, title: string) => {
    if (!title.trim()) return;
    setOperationalTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: [
                ...(t.subtasks ?? []),
                { id: makeId('sub'), title: title.trim(), done: false },
              ],
            }
          : t
      )
    );
  }, []);

  const addTaskComment = useCallback(
    (taskId: string, text: string) => {
      if (!text.trim()) return;
      setOperationalTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                comments: [
                  ...(t.comments ?? []),
                  {
                    id: makeId('cmt'),
                    author: 'سعید محمدی',
                    dateJalali: CURRENT_JALALI_TODAY,
                    text: text.trim(),
                  },
                ],
              }
            : t
        )
      );
      pushToast({ tone: 'info', title: 'یادداشت روی وظیفه ثبت شد' });
    },
    [pushToast]
  );

  const reassignOperationalTask = useCallback(
    (taskId: string, assigneeId: string) => {
      const staff = staffUsers.find((u) => u.id === assigneeId);
      if (!staff) return;
      setOperationalTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, assigneeId: staff.id, assigneeName: staff.fullName } : t
        )
      );
      pushToast({
        tone: 'info',
        title: 'مسئول وظیفه تغییر کرد',
        description: `وظیفه به ${staff.fullName} واگذار شد.`,
      });
    },
    [pushToast, staffUsers]
  );

  const updateIssuedInvoice = useCallback(
    (payload: SaveInvoicePayload): { ok: boolean; error?: string; invoice?: SalesInvoice } => {
      if (!payload.id) {
        return { ok: false, error: 'شناسه فاکتور برای ویرایش مشخص نشده است.' };
      }
      const existing = invoices.find((inv) => inv.id === payload.id);
      if (!existing) {
        return { ok: false, error: 'فاکتور موردنظر یافت نشد.' };
      }
      if (existing.status !== 'issued') {
        return { ok: false, error: 'تنها فاکتورهای صادرشده از این مسیر قابل ویرایش هستند.' };
      }
      if (payload.items.length === 0) {
        return { ok: false, error: 'فاکتور باید حداقل یک قلم کالا داشته باشد.' };
      }

      const totals = calculateInvoiceTotals(
        payload.items,
        payload.invoiceDiscountMode,
        payload.invoiceDiscountValue
      );

      const rec = reconcileEditedInvoiceFinancials(existing, totals.netTotal);
      if (!rec.ok) {
        return { ok: false, error: rec.error };
      }

      const party = parties.find((p) => p.id === payload.partyId);
      const warehouse = warehouses.find((w) => w.id === payload.warehouseId) ?? warehouses[0];
      const newStockDeducted =
        payload.deductStockOnIssue !== undefined ? payload.deductStockOnIssue : existing.stockDeducted;

      const updatedInvoice: SalesInvoice = {
        ...existing,
        salesChannel: payload.salesChannel,
        partyId: payload.partyId,
        partyName: party?.name ?? existing.partyName,
        partyPhone: party?.phone ?? existing.partyPhone,
        priceListName: party?.priceListName ?? existing.priceListName,
        warehouseId: payload.warehouseId,
        warehouseName: warehouse?.name ?? existing.warehouseName,
        issueDateJalali: payload.issueDateJalali,
        dueDateJalali: payload.dueDateJalali,
        items: payload.items,
        subtotal: totals.subtotal,
        itemDiscountsTotal: totals.itemDiscountsTotal,
        invoiceDiscountMode: payload.invoiceDiscountMode,
        invoiceDiscountValue: payload.invoiceDiscountValue,
        invoiceDiscountAmount: totals.invoiceDiscountAmount,
        netTotal: totals.netTotal,
        paidAmount: rec.paidAmount,
        remainingAmount: rec.remainingAmount,
        paymentStatus: rec.paymentStatus,
        stockDeducted: newStockDeducted,
        notes: payload.notes,
      };

      setInvoices((prev) => prev.map((inv) => (inv.id === updatedInvoice.id ? updatedInvoice : inv)));

      // Reconcile party receivable balance (supports both same-party and changed-party edits)
      if (existing.partyId === updatedInvoice.partyId) {
        if (rec.partyBalanceDelta !== 0) {
          setParties((prev) =>
            prev.map((p) =>
              p.id === updatedInvoice.partyId
                ? { ...p, balanceToman: Math.max(0, p.balanceToman + rec.partyBalanceDelta) }
                : p
            )
          );
        }
      } else {
        setParties((prev) =>
          prev.map((p) => {
            if (p.id === existing.partyId) {
              return { ...p, balanceToman: Math.max(0, p.balanceToman - existing.remainingAmount) };
            }
            if (p.id === updatedInvoice.partyId) {
              return { ...p, balanceToman: Math.max(0, p.balanceToman + rec.remainingAmount) };
            }
            return p;
          })
        );
      }

      // Compute & apply exact stock deltas across warehouses
      const deltas = computeIssuedInvoiceStockDeltas(
        existing.items,
        payload.items,
        existing.stockDeducted,
        newStockDeducted
      );

      if (deltas.length > 0) {
        setStocks((prev) =>
          prev.map((st) => {
            const match = deltas.find(
              (d) => d.productId === st.productId && d.warehouseId === st.warehouseId
            );
            if (!match) return st;
            return {
              ...st,
              physicalQty: Math.max(0, st.physicalQty - match.netDeductionDelta),
            };
          })
        );

        const adjustmentMovements: StockMovement[] = deltas.map((d) => {
          const wh = warehouses.find((w) => w.id === d.warehouseId);
          return {
            id: makeId('mv'),
            dateJalali: CURRENT_JALALI_TODAY,
            productId: d.productId,
            productName: d.productName,
            sku: d.sku,
            warehouseId: d.warehouseId,
            warehouseName: wh?.name ?? updatedInvoice.warehouseName,
            type: 'adjustment',
            quantityDelta: -d.netDeductionDelta,
            referenceCode: updatedInvoice.invoiceNumber,
            note: `تعدیل موجودی بابت ویرایش فاکتور صادرشده ${updatedInvoice.invoiceNumber}`,
            actorName: 'سعید محمدی',
          };
        });
        setStockMovements((prev) => [...adjustmentMovements, ...prev]);
      }

      appendAudit(
        `ویرایش فاکتور صادرشده برای ${updatedInvoice.partyName}`,
        updatedInvoice.invoiceNumber,
        'sales',
        {
          changeCategory: 'invoice',
          beforeSummary: formatToman(existing.netTotal),
          afterSummary: formatToman(updatedInvoice.netTotal),
          entityPath: `/sales/invoices/${updatedInvoice.id}`,
        }
      );
      pushToast({
        tone: 'success',
        title: `تغییرات فاکتور ${updatedInvoice.invoiceNumber} ذخیره شد`,
        description:
          deltas.length > 0
            ? 'موجودی انبار و مانده حساب مشتری به‌صورت خودکار تعدیل شدند.'
            : 'اقلام و مانده مالی فاکتور با موفقیت به‌روزرسانی شدند.',
      });

      return { ok: true, invoice: updatedInvoice };
    },
    [appendAudit, invoices, parties, pushToast, warehouses]
  );

  const recordInvoicePayment = useCallback(
    (payload: RecordPaymentPayload) => {
      const target = invoices.find((inv) => inv.id === payload.invoiceId);
      if (!target) {
        return { ok: false, error: 'فاکتور مورد نظر یافت نشد.' };
      }
      if (target.status !== 'issued') {
        return { ok: false, error: 'ثبت پرداخت تنها برای فاکتورهای صادرشده مجاز است.' };
      }
      if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
        return { ok: false, error: 'مبلغ پرداخت باید بزرگ‌تر از صفر باشد.' };
      }
      if (payload.amount > target.remainingAmount) {
        return { ok: false, error: 'مبلغ پرداخت نمی‌تواند از مانده قابل پرداخت فاکتور بیشتر باشد.' };
      }

      const newPayment: InvoicePayment = {
        id: makeId('pay'),
        dateJalali: '۱۴۰۴/۰۸/۲۱',
        amount: Math.round(payload.amount),
        method: payload.method,
        methodLabel: PAYMENT_METHOD_LABELS[payload.method],
        accountName: payload.accountName,
        referenceNumber: payload.referenceNumber.trim() || `RC-${Math.floor(100000 + Math.random() * 900000)}`,
        note: payload.note?.trim() || undefined,
      };

      const updatedPayments = [...target.payments, newPayment];
      const payState = calculatePaymentState(target.netTotal, updatedPayments);
      const updatedInvoice: SalesInvoice = {
        ...target,
        payments: updatedPayments,
        paidAmount: payState.paidAmount,
        remainingAmount: payState.remainingAmount,
        paymentStatus: payState.paymentStatus,
      };

      setInvoices((prev) => prev.map((inv) => (inv.id === updatedInvoice.id ? updatedInvoice : inv)));
      setParties((prev) =>
        prev.map((p) =>
          p.id === target.partyId
            ? { ...p, balanceToman: Math.max(0, p.balanceToman - newPayment.amount) }
            : p
        )
      );
      const matchedAccount = financialAccounts.find((acc) => acc.name === newPayment.accountName);
      setTransactions((prev) => [
        {
          id: makeId('tr'),
          dateJalali: newPayment.dateJalali,
          type: 'receipt',
          title: `دریافت وجه بابت فاکتور ${target.invoiceNumber}`,
          partyId: target.partyId,
          partyName: target.partyName,
          accountId: matchedAccount?.id,
          accountName: newPayment.accountName,
          amount: newPayment.amount,
          feeToman: 0,
          methodLabel: newPayment.methodLabel,
          categoryLabel: target.salesChannel === 'wholesale' ? 'فروش عمده / همکار' : 'فروش خرده‌فروشی',
          relatedDocType: 'sales_invoice',
          relatedDocId: target.id,
          relatedDocNumber: target.invoiceNumber,
          referenceCode: newPayment.referenceNumber,
          status: 'settled',
          recordedBy: 'سعید محمدی',
          notes: newPayment.note,
        },
        ...prev,
      ]);
      setFinancialAccounts((prev) =>
        prev.map((acc) =>
          acc.name === newPayment.accountName
            ? {
                ...acc,
                balanceToman: acc.balanceToman + newPayment.amount,
                monthlyInflow: acc.monthlyInflow + newPayment.amount,
              }
            : acc
        )
      );

      appendAudit(
        `ثبت دریافتی ${payState.paymentStatus === 'paid' ? 'تسویه کامل' : 'پرداخت جزئی'} فاکتور`,
        target.invoiceNumber,
        'finance'
      );
      pushToast({
        tone: 'success',
        title: 'دریافت وجه ثبت شد (شبیه‌سازی)',
        description:
          payState.paymentStatus === 'paid'
            ? `فاکتور ${target.invoiceNumber} به طور کامل تسویه شد.`
            : `پرداخت جزئی ثبت شد و مانده فاکتور به‌روزرسانی گردید.`,
      });

      return { ok: true, invoice: updatedInvoice };
    },
    [appendAudit, financialAccounts, invoices, pushToast]
  );

  const recordPurchasePayment = useCallback(
    (payload: RecordPurchasePaymentPayload) => {
      const target = purchaseInvoices.find((po) => po.id === payload.purchaseId);
      if (!target) {
        return { ok: false, error: 'سند خرید مورد نظر یافت نشد.' };
      }
      const currentRemaining = Math.max(0, target.totalAmount - target.paidAmount);
      if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
        return { ok: false, error: 'مبلغ پرداختی باید بزرگ‌تر از صفر باشد.' };
      }
      if (payload.amount > currentRemaining) {
        return { ok: false, error: 'مبلغ پرداخت نمی‌تواند از مانده بدهی سند خرید بیشتر باشد.' };
      }

      const newPayment: InvoicePayment = {
        id: makeId('ppay'),
        dateJalali: payload.dateJalali || CURRENT_JALALI_TODAY,
        amount: Math.round(payload.amount),
        method: payload.method,
        methodLabel: PAYMENT_METHOD_LABELS[payload.method],
        accountName: payload.accountName,
        referenceNumber:
          payload.referenceNumber.trim() || `PY-404-${Math.floor(300 + Math.random() * 699)}`,
        note: payload.note?.trim() || undefined,
      };

      const existingPayments = target.payments ?? [];
      const updatedPayments = [...existingPayments, newPayment];
      const nextPaid = Math.min(target.totalAmount, target.paidAmount + newPayment.amount);
      const nextRemaining = Math.max(0, target.totalAmount - nextPaid);
      const payState = calculatePaymentState(target.totalAmount, [{ amount: nextPaid }]);

      const updatedPurchase: PurchaseInvoice = {
        ...target,
        payments: updatedPayments,
        paidAmount: nextPaid,
        remainingAmount: nextRemaining,
        paymentStatus: payState.paymentStatus,
      };

      setPurchaseInvoices((prev) =>
        prev.map((po) => (po.id === updatedPurchase.id ? updatedPurchase : po))
      );

      // Reduce payable balance owed to supplier (supplier balance is negative when we owe them)
      setParties((prev) =>
        prev.map((p) =>
          p.id === target.supplierId
            ? { ...p, balanceToman: Math.min(0, p.balanceToman + newPayment.amount) }
            : p
        )
      );

      const matchedAccount = financialAccounts.find((acc) => acc.name === newPayment.accountName);
      setTransactions((prev) => [
        {
          id: makeId('tr'),
          dateJalali: newPayment.dateJalali,
          type: 'payment',
          title: `پرداخت مرحله‌ای بابت سند خرید ${target.purchaseNumber}`,
          partyId: target.supplierId,
          partyName: target.supplierName,
          accountId: matchedAccount?.id,
          accountName: newPayment.accountName,
          amount: newPayment.amount,
          feeToman: 0,
          methodLabel: newPayment.methodLabel,
          categoryLabel: 'تأمین کالا و کارگاه',
          relatedDocType: 'purchase_invoice',
          relatedDocId: target.id,
          relatedDocNumber: target.purchaseNumber,
          referenceCode: newPayment.referenceNumber,
          status: 'settled',
          recordedBy: 'سعید محمدی',
          notes: newPayment.note,
        },
        ...prev,
      ]);

      setFinancialAccounts((prev) =>
        prev.map((acc) =>
          acc.name === newPayment.accountName
            ? {
                ...acc,
                balanceToman: Math.max(0, acc.balanceToman - newPayment.amount),
                monthlyOutflow: acc.monthlyOutflow + newPayment.amount,
              }
            : acc
        )
      );

      appendAudit(
        `ثبت پرداخت ${payState.paymentStatus === 'paid' ? 'تسویه کامل' : 'مرحله‌ای'} خرید ${target.purchaseNumber}`,
        target.purchaseNumber,
        'finance'
      );
      pushToast({
        tone: 'success',
        title: 'پرداخت سند خرید ثبت شد',
        description:
          payState.paymentStatus === 'paid'
            ? `سند خرید ${target.purchaseNumber} به طور کامل تسویه گردید.`
            : `پرداخت ثبت شد و مانده بدهی به ${target.supplierName} کاهش یافت.`,
      });

      return { ok: true, purchase: updatedPurchase };
    },
    [appendAudit, financialAccounts, purchaseInvoices, pushToast]
  );

  const setDocumentSettlementPlan = useCallback(
    (kind: 'sales' | 'purchase', docId: string, stages: PaymentStage[]) => {
      if (kind === 'sales') {
        const target = invoices.find((inv) => inv.id === docId);
        setInvoices((prev) =>
          prev.map((inv) => (inv.id === docId ? { ...inv, settlementPlan: stages } : inv))
        );
        if (target) {
          appendAudit(
            `تنظیم برنامه تسویه ${stages.length} مرحله‌ای فاکتور فروش`,
            target.invoiceNumber,
            'sales'
          );
        }
      } else {
        const target = purchaseInvoices.find((po) => po.id === docId);
        setPurchaseInvoices((prev) =>
          prev.map((po) => (po.id === docId ? { ...po, settlementPlan: stages } : po))
        );
        if (target) {
          appendAudit(
            `تنظیم برنامه تسویه ${stages.length} مرحله‌ای سند خرید`,
            target.purchaseNumber,
            'finance'
          );
        }
      }
      pushToast({
        tone: 'success',
        title: 'برنامه تسویه چندمرحله‌ای ذخیره شد',
        description: `${stages.length} مرحله تسویه با سررسید مشخص تنظیم گردید.`,
      });
    },
    [appendAudit, invoices, purchaseInvoices, pushToast]
  );

  const quickCreateParty = useCallback(
    (payload: QuickCreatePartyPayload): Party => {
      const priceList = priceLists.find((pl) => pl.id === payload.priceListId);
      const nextCode =
        payload.type === 'partner_store'
          ? `PT-${204 + parties.length}`
          : payload.type === 'supplier'
            ? `SP-${303 + parties.length}`
            : `PT-${104 + parties.length}`;

      const created: Party = {
        id: makeId('party'),
        code: nextCode,
        name: payload.name.trim(),
        contactPerson: payload.contactPerson.trim() || payload.name.trim(),
        type: payload.type,
        categoryLabel:
          payload.type === 'partner_store'
            ? 'فروشگاه همکار جدید'
            : payload.type === 'supplier'
              ? 'تأمین‌کننده'
              : 'مشتری خرده‌فروشی',
        phone: payload.phone.trim(),
        city: payload.city.trim() || 'تهران',
        address: payload.address.trim() || 'ثبت سریع از فاکتور',
        priceListId: priceList?.id ?? 'pl-retail-std',
        priceListName: priceList?.name ?? 'خرده‌فروشی استاندارد',
        balanceToman: 0,
        creditLimitToman: payload.type === 'partner_store' ? 20_000_000 : 0,
      };

      setParties((prev) => [created, ...prev]);
      appendAudit(`افزودن طرف حساب جدید: ${created.name}`, created.code, 'parties');
      pushToast({
        tone: 'success',
        title: 'طرف حساب جدید ایجاد شد (شبیه‌سازی)',
        description: `${created.name} به فهرست طرف‌های حساب اضافه و انتخاب شد.`,
      });
      return created;
    },
    [appendAudit, parties.length, priceLists, pushToast]
  );

  const saveParty = useCallback(
    (payload: SavePartyPayload): Party => {
      const priceList = priceLists.find((pl) => pl.id === payload.priceListId);
      if (payload.id) {
        let updatedParty: Party | null = null;
        setParties((prev) =>
          prev.map((p) => {
            if (p.id !== payload.id) return p;
            updatedParty = {
              ...p,
              name: payload.name.trim(),
              contactPerson: payload.contactPerson.trim() || payload.name.trim(),
              type: payload.type,
              categoryLabel: payload.categoryLabel.trim() || p.categoryLabel,
              phone: payload.phone.trim(),
              secondaryPhone: payload.secondaryPhone?.trim() || undefined,
              email: payload.email?.trim() || undefined,
              province: payload.province?.trim() || undefined,
              city: payload.city.trim() || 'تهران',
              postalCode: payload.postalCode?.trim() || undefined,
              address: payload.address.trim(),
              nationalOrEconomicId: payload.nationalOrEconomicId?.trim() || undefined,
              priceListId: priceList?.id ?? payload.priceListId ?? null,
              priceListName:
                priceList?.name ??
                (payload.type === 'supplier' ? 'تأمین‌کننده (بهای خرید)' : 'خرده‌فروشی استاندارد'),
              creditLimitToman: Math.max(0, Math.round(payload.creditLimitToman)),
              paymentTermsDays: payload.paymentTermsDays,
              consignmentEnabled: Boolean(payload.consignmentEnabled),
              notes: payload.notes?.trim() || '',
            };
            return updatedParty;
          })
        );
        appendAudit(`ویرایش پرونده طرف حساب: ${payload.name}`, payload.id, 'parties');
        pushToast({
          tone: 'success',
          title: 'اطلاعات طرف حساب ذخیره شد',
          description: `تغییرات پرونده «${payload.name}» با موفقیت ثبت شد.`,
        });
        return updatedParty ?? parties.find((p) => p.id === payload.id)!;
      }

      const nextCode =
        payload.type === 'partner_store'
          ? `PT-${210 + parties.length}`
          : payload.type === 'supplier'
            ? `SP-${310 + parties.length}`
            : `PT-${110 + parties.length}`;

      const created: Party = {
        id: makeId('party'),
        code: nextCode,
        name: payload.name.trim(),
        contactPerson: payload.contactPerson.trim() || payload.name.trim(),
        type: payload.type,
        categoryLabel:
          payload.categoryLabel.trim() ||
          (payload.type === 'partner_store'
            ? 'فروشگاه همکار'
            : payload.type === 'supplier'
              ? 'تأمین‌کننده چوب و تولید'
              : 'مشتری خرده‌فروشی'),
        phone: payload.phone.trim(),
        secondaryPhone: payload.secondaryPhone?.trim() || undefined,
        email: payload.email?.trim() || undefined,
        province: payload.province?.trim() || undefined,
        city: payload.city.trim() || 'تهران',
        postalCode: payload.postalCode?.trim() || undefined,
        address: payload.address.trim() || '—',
        nationalOrEconomicId: payload.nationalOrEconomicId?.trim() || undefined,
        priceListId:
          payload.type === 'supplier' ? null : (priceList?.id ?? payload.priceListId ?? 'pl-retail-std'),
        priceListName:
          payload.type === 'supplier'
            ? 'تأمین‌کننده (بهای خرید)'
            : (priceList?.name ?? 'خرده‌فروشی استاندارد'),
        balanceToman: 0,
        creditLimitToman: Math.max(0, Math.round(payload.creditLimitToman)),
        paymentTermsDays: payload.paymentTermsDays ?? 15,
        consignmentEnabled: Boolean(payload.consignmentEnabled),
        notes: payload.notes?.trim() || '',
      };

      setParties((prev) => [created, ...prev]);
      appendAudit(`ایجاد پرونده طرف حساب: ${created.name}`, created.code, 'parties');
      pushToast({
        tone: 'success',
        title: 'طرف حساب جدید ثبت شد',
        description: `پرونده «${created.name}» با کد ${created.code} ایجاد شد.`,
      });
      return created;
    },
    [appendAudit, parties, priceLists, pushToast]
  );

  const updateProduct = useCallback(
    (updated: Product) => {
      const prevProd = products.find((p) => p.id === updated.id);
      if (prevProd) {
        setProductRevisions((revs) => {
          const count = revs.filter((r) => r.productId === prevProd.id).length;
          return [
            {
              id: makeId('rev'),
              productId: prevProd.id,
              versionNumber: count + 1,
              changedAtJalali: CURRENT_JALALI_TODAY,
              changedBy: 'سعید محمدی',
              changeSummary: 'ذخیره نسخه پیشین هنگام ویرایش مشخصات محصول',
              snapshot: {
                name: prevProd.name,
                sku: prevProd.sku,
                status: prevProd.status,
                retailStandardPrice: prevProd.pricing.retailStandardPrice,
                promotionalPrice: prevProd.pricing.promotionalPrice,
                description: prevProd.description,
                imageUrl: prevProd.imageUrl,
                attributesCount: prevProd.attributes.length,
              },
            },
            ...revs,
          ];
        });
      }
      const stamped: Product = { ...updated, updatedAtJalali: CURRENT_JALALI_TODAY };
      setProducts((prev) => prev.map((p) => (p.id === stamped.id ? stamped : p)));
      appendAudit(`ویرایش مشخصات محصول ${stamped.name}`, stamped.sku, 'pricing');
      pushToast({
        tone: 'success',
        title: 'تغییرات محصول ذخیره شد',
        description: 'نسخه قبلی در تاریخچه نسخه‌ها ثبت شد و قیمت فاکتورهای صادرشده قبلی ثابت ماند.',
      });
    },
    [appendAudit, products, pushToast]
  );

  const createProduct = useCallback(
    (
      product: Omit<Product, 'id' | 'updatedAtJalali'>,
      initialStocks?: WarehouseStockEntryInput[]
    ): Product => {
      const created: Product = {
        ...product,
        id: makeId('prod'),
        updatedAtJalali: CURRENT_JALALI_TODAY,
      };
      setProducts((prev) => [created, ...prev]);
      setStocks((prev) => [
        ...prev,
        ...warehouses.map((w) => {
          const override = initialStocks?.find((e) => e.warehouseId === w.id);
          return {
            productId: created.id,
            warehouseId: w.id,
            physicalQty: override ? Math.max(0, Math.round(override.physicalQty)) : w.isDefault ? 10 : 0,
            reservedQty: override ? Math.max(0, Math.round(override.reservedQty)) : 0,
          };
        }),
      ]);
      appendAudit(`افزودن محصول جدید: ${created.name}`, created.sku, 'inventory');
      pushToast({
        tone: 'success',
        title: 'محصول جدید ثبت شد (شبیه‌سازی)',
        description: `${created.name} با کد ${created.sku} به کاتالوگ اضافه شد.`,
      });
      return created;
    },
    [appendAudit, pushToast, warehouses]
  );

  const adjustProductWarehouseStocks = useCallback(
    (productId: string, entries: WarehouseStockEntryInput[], reason = 'تعدیل موجودی از ویرایش محصول') => {
      const prod = products.find((p) => p.id === productId);
      if (!prod) return;

      const generatedMovements: StockMovement[] = [];
      setStocks((prev) => {
        const next = [...prev];
        for (const entry of entries) {
          const phys = Math.max(0, Math.round(entry.physicalQty));
          const res = Math.min(phys, Math.max(0, Math.round(entry.reservedQty)));
          const idx = next.findIndex(
            (s) => s.productId === productId && s.warehouseId === entry.warehouseId
          );
          const oldPhys = idx >= 0 ? next[idx].physicalQty : 0;
          if (idx >= 0) {
            next[idx] = { ...next[idx], physicalQty: phys, reservedQty: res };
          } else {
            next.push({ productId, warehouseId: entry.warehouseId, physicalQty: phys, reservedQty: res });
          }
          const delta = phys - oldPhys;
          if (delta !== 0) {
            const wh = warehouses.find((w) => w.id === entry.warehouseId);
            generatedMovements.push({
              id: makeId('mv'),
              dateJalali: CURRENT_JALALI_TODAY,
              productId: prod.id,
              productName: prod.name,
              sku: prod.sku,
              warehouseId: entry.warehouseId,
              warehouseName: wh?.name ?? 'انبار',
              type: 'adjustment',
              quantityDelta: delta,
              referenceCode: `ADJ-${prod.sku}`,
              note: reason,
              actorName: 'سعید محمدی',
            });
          }
        }
        return next;
      });

      if (generatedMovements.length > 0) {
        setStockMovements((prev) => [...generatedMovements, ...prev]);
        const netDelta = generatedMovements.reduce((s, m) => s + m.quantityDelta, 0);
        appendAudit(`تعدیل موجودی انبارهای محصول ${prod.name}`, prod.sku, 'inventory', {
          changeCategory: 'inventory',
          beforeSummary: reason,
          afterSummary: `تغییر خالص: ${netDelta >= 0 ? '+' : ''}${netDelta} عدد`,
          entityPath: `/products/${prod.id}`,
        });
        pushToast({
          tone: 'success',
          title: 'موجودی انبارهای محصول به‌روزرسانی شد',
          description: `${generatedMovements.length} سند تعدیل در تاریخچه گردش کالا ثبت گردید.`,
        });
      }
    },
    [appendAudit, products, pushToast, warehouses]
  );

  const createPriceList = useCallback(
    (payload: Omit<PriceList, 'id' | 'assignedPartiesCount' | 'updatedAtJalali'>): PriceList => {
      const created: PriceList = {
        ...payload,
        id: makeId('pl'),
        assignedPartiesCount: 0,
        updatedAtJalali: CURRENT_JALALI_TODAY,
      };
      setPriceLists((prev) => [...prev, created]);
      appendAudit(`تعریف نوع قیمت‌گذاری جدید: ${created.name}`, created.code, 'pricing');
      pushToast({
        tone: 'success',
        title: 'نوع قیمت‌گذاری جدید ایجاد شد',
        description: `${created.name} (${created.code}) در ماتریس قیمت‌گذاری فعال شد.`,
      });
      return created;
    },
    [appendAudit, pushToast]
  );

  const updatePriceList = useCallback(
    (id: string, patch: Partial<Omit<PriceList, 'id'>>) => {
      setPriceLists((prev) =>
        prev.map((pl) =>
          pl.id === id ? { ...pl, ...patch, updatedAtJalali: CURRENT_JALALI_TODAY } : pl
        )
      );
      pushToast({
        tone: 'success',
        title: 'تغییرات نوع قیمت‌گذاری ذخیره شد',
      });
    },
    [pushToast]
  );

  const deletePriceList = useCallback(
    (id: string): { ok: boolean; error?: string } => {
      const target = priceLists.find((p) => p.id === id);
      if (!target) return { ok: false, error: 'لیست قیمت یافت نشد.' };
      if (['pl-retail-std', 'pl-wholesale-gold', 'pl-wholesale-silver'].includes(id)) {
        return { ok: false, error: 'لیست‌های قیمت پایه سامانه قابل حذف نیستند؛ می‌توانید غیرفعال کنید.' };
      }
      setPriceLists((prev) => prev.filter((p) => p.id !== id));
      appendAudit(`حذف نوع قیمت‌گذاری: ${target.name}`, target.code, 'pricing');
      pushToast({ tone: 'info', title: 'لیست قیمت حذف شد', description: target.name });
      return { ok: true };
    },
    [appendAudit, priceLists, pushToast]
  );

  const updateProductPricing = useCallback(
    (productId: string, updater: (prev: Product['pricing']) => Product['pricing']) => {
      const target = products.find((p) => p.id === productId);
      if (!target) return;
      const nextPricing = updater(target.pricing);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? { ...p, pricing: nextPricing, updatedAtJalali: CURRENT_JALALI_TODAY }
            : p
        )
      );
      appendAudit(`به‌روزرسانی ساختار قیمت ${target.name}`, target.sku, 'pricing', {
        changeCategory: 'pricing',
        beforeSummary: `خرده: ${formatToman(target.pricing.retailStandardPrice)}`,
        afterSummary: `خرده: ${formatToman(nextPricing.retailStandardPrice)}`,
        entityPath: `/products/${target.id}`,
      });
      pushToast({
        tone: 'success',
        title: 'قیمت‌گذاری به‌روزرسانی شد (شبیه‌سازی)',
        description: 'قیمت فاکتورهای صادرشده پیشین بدون تغییر و قفل باقی می‌ماند.',
      });
    },
    [appendAudit, products, pushToast]
  );

  const createStockTransfer = useCallback(
    (input: StockTransferInput) => {
      const validation = validateStockTransfer(input, stocks);
      if (!validation.valid) {
        return { ok: false, error: validation.error };
      }

      const product = products.find((p) => p.id === input.productId);
      const fromWh = warehouses.find((w) => w.id === input.fromWarehouseId);
      const toWh = warehouses.find((w) => w.id === input.toWarehouseId);
      if (!product || !fromWh || !toWh) {
        return { ok: false, error: 'اطلاعات کالا یا انبار معتبر نیست.' };
      }

      setStocks((prev) => {
        const hasDest = prev.some(
          (s) => s.productId === input.productId && s.warehouseId === input.toWarehouseId
        );
        const mapped = prev.map((s) => {
          if (s.productId === input.productId && s.warehouseId === input.fromWarehouseId) {
            return { ...s, physicalQty: s.physicalQty - input.quantity };
          }
          if (s.productId === input.productId && s.warehouseId === input.toWarehouseId) {
            return { ...s, physicalQty: s.physicalQty + input.quantity };
          }
          return s;
        });
        if (!hasDest) {
          mapped.push({
            productId: input.productId,
            warehouseId: input.toWarehouseId,
            physicalQty: input.quantity,
            reservedQty: 0,
          });
        }
        return mapped;
      });

      const refCode = `TR-1404-0${25 + stockMovements.length}`;
      const outMove: StockMovement = {
        id: makeId('mv'),
        dateJalali: '۱۴۰۴/۰۸/۲۱',
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        warehouseId: fromWh.id,
        warehouseName: fromWh.name,
        type: 'transfer_out',
        quantityDelta: -input.quantity,
        referenceCode: refCode,
        note: input.note.trim() || `انتقال به ${toWh.name}`,
        actorName: 'سعید محمدی',
      };
      const inMove: StockMovement = {
        id: makeId('mv'),
        dateJalali: '۱۴۰۴/۰۸/۲۱',
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        warehouseId: toWh.id,
        warehouseName: toWh.name,
        type: 'transfer_in',
        quantityDelta: input.quantity,
        referenceCode: refCode,
        note: input.note.trim() || `دریافت از ${fromWh.name}`,
        actorName: 'سعید محمدی',
      };

      setStockMovements((prev) => [inMove, outMove, ...prev]);
      appendAudit(
        `انتقال ${input.quantity} عدد ${product.name} از ${fromWh.name} به ${toWh.name}`,
        refCode,
        'inventory',
        {
          changeCategory: 'inventory',
          beforeSummary: `مبدأ: ${fromWh.name}`,
          afterSummary: `مقصد: ${toWh.name} (+${input.quantity} عدد)`,
          entityPath: '/inventory/transfers',
        }
      );
      pushToast({
        tone: 'success',
        title: 'حواله انتقال انبار ثبت شد (شبیه‌سازی)',
        description: `شماره سند ${refCode} در تاریخچه گردش کالا ثبت گردید.`,
      });

      return { ok: true };
    },
    [appendAudit, products, pushToast, stockMovements.length, stocks, warehouses]
  );

  const updatePartyNotes = useCallback(
    (partyId: string, notes: string) => {
      setParties((prev) => prev.map((p) => (p.id === partyId ? { ...p, notes } : p)));
      pushToast({
        tone: 'success',
        title: 'یادداشت طرف حساب ذخیره شد',
      });
    },
    [pushToast]
  );

  const bulkUpdateProductsStatus = useCallback(
    (productIds: string[], status: ProductStatus) => {
      const idSet = new Set(productIds);
      setProducts((prev) =>
        prev.map((p) => (idSet.has(p.id) ? { ...p, status, updatedAtJalali: '۱۴۰۴/۰۸/۲۱' } : p))
      );
      pushToast({
        tone: 'success',
        title: `وضعیت ${productIds.length} محصول بروزرسانی شد`,
        description:
          status === 'published'
            ? 'محصولات انتخاب‌شده منتشر شدند.'
            : status === 'draft'
              ? 'محصولات انتخاب‌شده به پیش‌نویس منتقل شدند.'
              : 'محصولات انتخاب‌شده بایگانی شدند.',
      });
    },
    [pushToast]
  );

  const recordProductPurchase = useCallback(
    (payload: RecordPurchasePayload): { ok: boolean; error?: string; purchase?: PurchaseInvoice } => {
      const supplier = parties.find((p) => p.id === payload.supplierId);
      const warehouse = warehouses.find((w) => w.id === payload.warehouseId);
      if (!supplier) return { ok: false, error: 'تأمین‌کننده معتبر انتخاب نشده است.' };
      if (!warehouse) return { ok: false, error: 'انبار مقصد انتخاب نشده است.' };
      if (!payload.items.length) return { ok: false, error: 'حداقل یک کالا باید به فاکتور خرید اضافه شود.' };

      const lineItems: PurchaseLineItem[] = [];
      for (const item of payload.items) {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod) continue;
        const qty = Math.max(1, Math.round(item.quantity));
        const cost = Math.max(0, Math.round(item.unitCost));
        lineItems.push({
          id: makeId('pli'),
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          imageUrl: prod.imageUrl,
          quantity: qty,
          unitCost: cost,
          lineTotal: qty * cost,
        });
      }

      if (!lineItems.length) {
        return { ok: false, error: 'اقلام انتخاب‌شده معتبر نیستند.' };
      }

      const totalAmount = lineItems.reduce((sum, li) => sum + li.lineTotal, 0);
      const paidAmount = Math.min(totalAmount, Math.max(0, Math.round(payload.paidAmount ?? 0)));
      const paymentStatus = calculatePaymentState(
        totalAmount,
        paidAmount > 0 ? [{ amount: paidAmount }] : []
      ).paymentStatus;
      const purchaseNumber = `PO-404-0${90 + purchaseInvoices.length}`;
      const issueDate = payload.dateJalali || CURRENT_JALALI_TODAY;
      const initialAccountName =
        payload.accountName || financialAccounts[0]?.name || 'حساب جاری بانک سامان (فروش عمده)';
      const initialPayments: InvoicePayment[] =
        paidAmount > 0
          ? [
              {
                id: makeId('ppay'),
                dateJalali: issueDate,
                amount: paidAmount,
                method: 'bank_transfer',
                methodLabel: PAYMENT_METHOD_LABELS.bank_transfer,
                accountName: initialAccountName,
                referenceNumber: purchaseNumber,
                note: 'پیش‌پرداخت هم‌زمان با ثبت سند خرید',
              },
            ]
          : [];

      const purchase: PurchaseInvoice = {
        id: makeId('po'),
        purchaseNumber,
        supplierId: supplier.id,
        supplierName: supplier.name,
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        dateJalali: issueDate,
        dueDateJalali: addJalaliDays(issueDate, businessSettings.defaultDueDays || 15),
        items: lineItems,
        totalAmount,
        paidAmount,
        remainingAmount: Math.max(0, totalAmount - paidAmount),
        paymentStatus,
        payments: initialPayments,
        settlementPlan: payload.settlementPlan && payload.settlementPlan.length > 0 ? payload.settlementPlan : undefined,
        notes: payload.notes?.trim() ?? '',
        createdBy: 'سعید محمدی',
      };

      // 1. Update warehouse stock (+physicalQty)
      setStocks((prev) => {
        const next = [...prev];
        for (const li of lineItems) {
          const idx = next.findIndex(
            (s) => s.productId === li.productId && s.warehouseId === warehouse.id
          );
          if (idx >= 0) {
            next[idx] = { ...next[idx], physicalQty: next[idx].physicalQty + li.quantity };
          } else {
            next.push({
              productId: li.productId,
              warehouseId: warehouse.id,
              physicalQty: li.quantity,
              reservedQty: 0,
            });
          }
        }
        return next;
      });

      // 2. Append purchase_in stock movements
      const newMovements: StockMovement[] = lineItems.map((li) => ({
        id: makeId('mv'),
        dateJalali: purchase.dateJalali,
        productId: li.productId,
        productName: li.productName,
        sku: li.sku,
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        type: 'purchase_in',
        quantityDelta: li.quantity,
        referenceCode: purchaseNumber,
        note: `ورود خرید از ${supplier.name}`,
        actorName: 'سعید محمدی',
      }));
      setStockMovements((prev) => [...newMovements, ...prev]);

      // 3. Update product purchaseHistory, lastPurchasePrice & WAC valuation
      setProducts((prev) =>
        prev.map((prod) => {
          const matchedLine = lineItems.find((li) => li.productId === prod.id);
          if (!matchedLine) return prod;
          const summary = computeProductStockSummary(stocks, prod.id);
          const valuation = computeUpdatedPurchaseValuation({
            currentPhysicalQty: summary.physicalQty,
            currentAverageCost: prod.pricing.averageInventoryValuation,
            purchasedQty: matchedLine.quantity,
            purchaseUnitCost: matchedLine.unitCost,
          });
          const nextSupplierPrices = prod.pricing.supplierPrices.some(
            (sp) => sp.supplierId === supplier.id
          )
            ? prod.pricing.supplierPrices.map((sp) =>
                sp.supplierId === supplier.id
                  ? { ...sp, unitCost: matchedLine.unitCost, updatedAtJalali: purchase.dateJalali }
                  : sp
              )
            : [
                {
                  supplierId: supplier.id,
                  supplierName: supplier.name,
                  unitCost: matchedLine.unitCost,
                  leadTimeDays: 7,
                  updatedAtJalali: purchase.dateJalali,
                },
                ...prod.pricing.supplierPrices,
              ];

          return {
            ...prod,
            updatedAtJalali: purchase.dateJalali,
            pricing: {
              ...prod.pricing,
              lastPurchasePrice: valuation.lastPurchasePrice,
              averageInventoryValuation: valuation.averageInventoryValuation,
              supplierPrices: nextSupplierPrices,
              purchaseHistory: [
                {
                  id: makeId('ph'),
                  supplierId: supplier.id,
                  supplierName: supplier.name,
                  unitCost: matchedLine.unitCost,
                  quantityPurchased: matchedLine.quantity,
                  dateJalali: purchase.dateJalali,
                  invoiceRef: purchaseNumber,
                },
                ...prod.pricing.purchaseHistory,
              ],
            },
          };
        })
      );

      // 4. Update supplier payable balance (negative = we owe supplier)
      const unpaidDelta = totalAmount - paidAmount;
      if (unpaidDelta > 0) {
        setParties((prev) =>
          prev.map((p) =>
            p.id === supplier.id ? { ...p, balanceToman: p.balanceToman - unpaidDelta } : p
          )
        );
      }

      // 5. If paidAmount > 0, record payment transaction and deduct from account
      if (paidAmount > 0) {
        const accountName = initialAccountName;
        const matchedAccount = financialAccounts.find((acc) => acc.name === accountName);
        const tx: FinancialTransaction = {
          id: makeId('tr'),
          dateJalali: purchase.dateJalali,
          type: 'payment',
          title: `پرداخت بابت فاکتور خرید ${purchaseNumber}`,
          partyId: supplier.id,
          partyName: supplier.name,
          accountId: matchedAccount?.id,
          accountName,
          amount: paidAmount,
          feeToman: 0,
          methodLabel: PAYMENT_METHOD_LABELS.bank_transfer,
          categoryLabel: 'تأمین کالا و کارگاه',
          relatedDocType: 'purchase_invoice',
          relatedDocId: purchase.id,
          relatedDocNumber: purchaseNumber,
          referenceCode: purchaseNumber,
          status: 'settled',
          recordedBy: 'سعید محمدی',
          notes: purchase.notes || undefined,
        };
        setTransactions((prev) => [tx, ...prev]);
        setFinancialAccounts((prev) =>
          prev.map((acc) =>
            acc.name === accountName
              ? {
                  ...acc,
                  balanceToman: Math.max(0, acc.balanceToman - paidAmount),
                  monthlyOutflow: acc.monthlyOutflow + paidAmount,
                }
              : acc
          )
        );
      }

      setPurchaseInvoices((prev) => [purchase, ...prev]);
      appendAudit(
        `ثبت خرید جدید ${purchaseNumber} از ${supplier.name} (${lineItems.length} قلم)`,
        purchaseNumber,
        'inventory'
      );
      pushToast({
        tone: 'success',
        title: `سند خرید ${purchaseNumber} ثبت شد`,
        description: `موجودی ${warehouse.name} افزایش یافت و تاریخچه قیمت خرید کالا بروزرسانی شد.`,
      });

      return { ok: true, purchase };
    },
    [
      appendAudit,
      businessSettings.defaultDueDays,
      financialAccounts,
      parties,
      products,
      purchaseInvoices.length,
      pushToast,
      stocks,
      warehouses,
    ]
  );

  const recordFinancialTransaction = useCallback(
    (payload: RecordTransactionPayload): FinancialTransaction => {
      const matchedAccount = financialAccounts.find(
        (acc) => acc.id === payload.accountId || acc.name === payload.accountName
      );
      const matchedParty = parties.find(
        (p) => p.id === payload.partyId || p.name === payload.partyName
      );
      const matchedCenter = costCenters.find((c) => c.id === payload.costCenterId);
      const tx: FinancialTransaction = {
        id: makeId('tr'),
        ...payload,
        accountId: matchedAccount?.id ?? payload.accountId,
        accountName: matchedAccount?.name ?? payload.accountName,
        partyId: matchedParty?.id ?? payload.partyId,
        costCenterId: matchedCenter?.id ?? payload.costCenterId,
        costCenterName: matchedCenter?.name ?? payload.costCenterName,
        feeToman: payload.feeToman ?? 0,
        methodLabel: payload.methodLabel || 'انتقال بانکی (پایا/ساتنا)',
        categoryLabel:
          payload.categoryLabel ||
          (payload.type === 'receipt'
            ? 'دریافتی فروش'
            : payload.type === 'payment'
              ? 'پرداخت به تأمین‌کننده'
              : 'هزینه عملیاتی'),
        recordedBy: 'سعید محمدی',
      };
      setTransactions((prev) => [tx, ...prev]);
      if (tx.status === 'settled') {
        const netImpact = tx.amount + (tx.type === 'receipt' ? 0 : tx.feeToman ?? 0);
        setFinancialAccounts((prev) =>
          prev.map((acc) => {
            if (acc.id !== tx.accountId && acc.name !== tx.accountName) return acc;
            if (tx.type === 'receipt') {
              return {
                ...acc,
                balanceToman: acc.balanceToman + tx.amount,
                monthlyInflow: acc.monthlyInflow + tx.amount,
              };
            }
            return {
              ...acc,
              balanceToman: Math.max(0, acc.balanceToman - netImpact),
              monthlyOutflow: acc.monthlyOutflow + netImpact,
            };
          })
        );
      }
      appendAudit(`ثبت تراکنش مالی: ${tx.title}`, tx.referenceCode || tx.id, 'finance');
      pushToast({
        tone: 'success',
        title: 'تراکنش مالی با موفقیت ثبت شد',
        description: `${tx.title} در دفتر حساب ثبت گردید.`,
      });
      return tx;
    },
    [appendAudit, financialAccounts, parties, pushToast]
  );

  const settleTransaction = useCallback(
    (transactionId: string) => {
      const target = transactions.find((t) => t.id === transactionId);
      if (!target || target.status === 'settled') return;

      setTransactions((prev) =>
        prev.map((tx) => (tx.id === transactionId ? { ...tx, status: 'settled' } : tx))
      );

      setFinancialAccounts((prev) =>
        prev.map((acc) => {
          if (acc.id !== target.accountId && acc.name !== target.accountName) return acc;
          if (target.type === 'receipt') {
            return {
              ...acc,
              balanceToman: acc.balanceToman + target.amount,
              monthlyInflow: acc.monthlyInflow + target.amount,
            };
          }
          const totalOut = target.amount + (target.feeToman ?? 0);
          return {
            ...acc,
            balanceToman: Math.max(0, acc.balanceToman - totalOut),
            monthlyOutflow: acc.monthlyOutflow + totalOut,
          };
        })
      );

      appendAudit(`تایید و تسویه تراکنش: ${target.title}`, target.referenceCode, 'finance');
      pushToast({
        tone: 'success',
        title: 'تراکنش تأیید و در مانده حساب اعمال شد',
        description: `${target.title} به وضعیت تسویه‌شده تغییر یافت.`,
      });
    },
    [appendAudit, pushToast, transactions]
  );

  const transferBetweenAccounts = useCallback(
    (payload: TransferBetweenAccountsPayload): { ok: boolean; error?: string } => {
      if (payload.fromAccountId === payload.toAccountId) {
        return { ok: false, error: 'حساب مبدأ و مقصد نمی‌توانند یکسان باشند.' };
      }
      if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
        return { ok: false, error: 'مبلغ انتقال باید بزرگ‌تر از صفر باشد.' };
      }
      const fromAcc = financialAccounts.find((a) => a.id === payload.fromAccountId);
      const toAcc = financialAccounts.find((a) => a.id === payload.toAccountId);
      if (!fromAcc || !toAcc) {
        return { ok: false, error: 'حساب‌های انتخاب‌شده معتبر نیستند.' };
      }
      if (payload.amount > fromAcc.balanceToman) {
        return { ok: false, error: 'موجودی حساب مبدأ برای انجام این انتقال کافی نیست.' };
      }

      const amount = Math.round(payload.amount);
      const refCode =
        payload.referenceCode?.trim() || `TRF-404-${Math.floor(100 + Math.random() * 899)}`;
      const date = payload.dateJalali || CURRENT_JALALI_TODAY;

      setFinancialAccounts((prev) =>
        prev.map((acc) => {
          if (acc.id === fromAcc.id) {
            return {
              ...acc,
              balanceToman: acc.balanceToman - amount,
              monthlyOutflow: acc.monthlyOutflow + amount,
            };
          }
          if (acc.id === toAcc.id) {
            return {
              ...acc,
              balanceToman: acc.balanceToman + amount,
              monthlyInflow: acc.monthlyInflow + amount,
            };
          }
          return acc;
        })
      );

      const outTx: FinancialTransaction = {
        id: makeId('tr'),
        dateJalali: date,
        type: 'payment',
        title: `انتقال داخلی به ${toAcc.name}`,
        partyName: toAcc.name,
        accountId: fromAcc.id,
        accountName: fromAcc.name,
        amount,
        feeToman: 0,
        methodLabel: 'انتقال بین‌حسابی داخلی',
        categoryLabel: 'جابه‌جایی خزانه',
        relatedDocType: 'transfer',
        relatedDocId: toAcc.id,
        relatedDocNumber: refCode,
        referenceCode: refCode,
        status: 'settled',
        recordedBy: 'سعید محمدی',
        notes: payload.note?.trim() || `انتقال وجه از ${fromAcc.name} به ${toAcc.name}`,
      };
      const inTx: FinancialTransaction = {
        id: makeId('tr'),
        dateJalali: date,
        type: 'receipt',
        title: `دریافت انتقال داخلی از ${fromAcc.name}`,
        partyName: fromAcc.name,
        accountId: toAcc.id,
        accountName: toAcc.name,
        amount,
        feeToman: 0,
        methodLabel: 'انتقال بین‌حسابی داخلی',
        categoryLabel: 'جابه‌جایی خزانه',
        relatedDocType: 'transfer',
        relatedDocId: fromAcc.id,
        relatedDocNumber: refCode,
        referenceCode: refCode,
        status: 'settled',
        recordedBy: 'سعید محمدی',
        notes: payload.note?.trim() || `واریز داخلی از ${fromAcc.name}`,
      };

      setTransactions((prev) => [inTx, outTx, ...prev]);
      appendAudit(`انتقال داخلی از ${fromAcc.name} به ${toAcc.name}`, refCode, 'finance');
      pushToast({
        tone: 'success',
        title: 'انتقال بین حساب‌ها انجام شد',
        description: `سند انتقال ${refCode} در گردش هر دو حساب ثبت گردید.`,
      });
      return { ok: true };
    },
    [appendAudit, financialAccounts, pushToast]
  );

  const updateFinancialAccount = useCallback(
    (
      accountId: string,
      patch: Partial<Pick<FinancialAccount, 'notes' | 'status' | 'lastReconciledJalali' | 'branchName'>>
    ) => {
      const target = financialAccounts.find((a) => a.id === accountId);
      setFinancialAccounts((prev) =>
        prev.map((acc) => (acc.id === accountId ? { ...acc, ...patch } : acc))
      );
      if (target) {
        appendAudit(`به‌روزرسانی اطلاعات حساب ${target.name}`, target.id.toUpperCase(), 'finance');
      }
      pushToast({
        tone: 'success',
        title: 'تغییرات حساب مالی ذخیره شد',
      });
    },
    [appendAudit, financialAccounts, pushToast]
  );

  const createStaffUser = useCallback(
    (payload: CreateStaffUserPayload): StaffUser => {
      const parts = payload.fullName.trim().split(/\s+/);
      const initials =
        parts.length >= 2
          ? `${parts[0].charAt(0)}\u200c${parts[parts.length - 1].charAt(0)}`
          : payload.fullName.trim().slice(0, 2);

      const defaultPermsByRole: Record<StaffUser['roleId'], AdminPermissions> = {
        super_admin: {
          roleName: payload.roleTitle,
          canOverrideInvoicePrice: true,
          canEditPriceLists: true,
          canIssueInvoice: true,
          canTransferStock: true,
          canManageFinance: true,
          canManageUsers: true,
        },
        sales_manager: {
          roleName: payload.roleTitle,
          canOverrideInvoicePrice: true,
          canEditPriceLists: true,
          canIssueInvoice: true,
          canTransferStock: false,
          canManageFinance: false,
          canManageUsers: false,
        },
        store_supervisor: {
          roleName: payload.roleTitle,
          canOverrideInvoicePrice: false,
          canEditPriceLists: false,
          canIssueInvoice: true,
          canTransferStock: true,
          canManageFinance: false,
          canManageUsers: false,
        },
        warehouse_lead: {
          roleName: payload.roleTitle,
          canOverrideInvoicePrice: false,
          canEditPriceLists: false,
          canIssueInvoice: false,
          canTransferStock: true,
          canManageFinance: false,
          canManageUsers: false,
        },
        accountant: {
          roleName: payload.roleTitle,
          canOverrideInvoicePrice: false,
          canEditPriceLists: false,
          canIssueInvoice: false,
          canTransferStock: false,
          canManageFinance: true,
          canManageUsers: false,
        },
      };

      const matchedRole = roles.find((r) => r.id === payload.roleId);
      const resolvedRoleTitle = matchedRole?.name ?? payload.roleTitle.trim();
      const resolvedPermissions: AdminPermissions = matchedRole
        ? {
            roleName: matchedRole.name,
            ...matchedRole.permissions,
          }
        : defaultPermsByRole[payload.roleId as keyof typeof defaultPermsByRole] ?? {
            roleName: resolvedRoleTitle,
            canOverrideInvoicePrice: false,
            canEditPriceLists: false,
            canIssueInvoice: false,
            canTransferStock: false,
            canManageFinance: false,
            canManageUsers: false,
          };

      const created: StaffUser = {
        id: makeId('usr'),
        code: `STF-${101 + staffUsers.length}`,
        fullName: payload.fullName.trim(),
        avatarInitials: initials,
        roleId: payload.roleId,
        roleTitle: resolvedRoleTitle,
        department: payload.department.trim(),
        branchName: payload.branchName.trim(),
        email: payload.email.trim(),
        phone: payload.phone.trim(),
        status: 'active',
        joinedAtJalali: CURRENT_JALALI_TODAY,
        lastActiveJalali: `${CURRENT_JALALI_TODAY} · دعوت‌شده`,
        twoFactorEnabled: Boolean(payload.twoFactorEnabled),
        permissions: resolvedPermissions,
        sessions: [],
        notes: payload.notes?.trim() || undefined,
      };

      setStaffUsers((prev) => [created, ...prev]);
      appendAudit(`افزودن کاربر جدید: ${created.fullName} (${created.roleTitle})`, created.code, 'settings');
      pushToast({
        tone: 'success',
        title: 'کاربر جدید به تیم اضافه شد',
        description: `${created.fullName} با کد پرسنلی ${created.code} ثبت گردید.`,
      });
      return created;
    },
    [appendAudit, pushToast, roles, staffUsers.length]
  );

  const updateStaffUser = useCallback(
    (
      userId: string,
      patch: Partial<
        Pick<
          StaffUser,
          'fullName' | 'roleId' | 'roleTitle' | 'department' | 'branchName' | 'email' | 'phone' | 'notes' | 'twoFactorEnabled'
        >
      >
    ) => {
      const target = staffUsers.find((u) => u.id === userId);
      const matchedRole = patch.roleId ? roles.find((r) => r.id === patch.roleId) : undefined;
      setStaffUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? {
                ...u,
                ...patch,
                roleTitle: matchedRole ? matchedRole.name : (patch.roleTitle ?? u.roleTitle),
                permissions: matchedRole
                  ? { roleName: matchedRole.name, ...matchedRole.permissions }
                  : patch.roleTitle
                    ? { ...u.permissions, roleName: patch.roleTitle }
                    : u.permissions,
              }
            : u
        )
      );
      if (target) {
        appendAudit(`ویرایش پروفایل کاربر ${patch.fullName ?? target.fullName}`, target.code, 'settings');
      }
      pushToast({
        tone: 'success',
        title: 'اطلاعات کاربر ذخیره شد',
      });
    },
    [appendAudit, pushToast, roles, staffUsers]
  );

  const toggleStaffUserStatus = useCallback(
    (userId: string) => {
      const target = staffUsers.find((u) => u.id === userId);
      if (!target) return;
      const nextStatus: StaffUser['status'] = target.status === 'active' ? 'inactive' : 'active';
      setStaffUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? {
                ...u,
                status: nextStatus,
                sessions: nextStatus === 'inactive' ? [] : u.sessions,
              }
            : u
        )
      );
      appendAudit(
        `${nextStatus === 'active' ? 'فعال‌سازی' : 'غیرفعال‌سازی'} حساب کاربر ${target.fullName}`,
        target.code,
        'settings'
      );
      pushToast({
        tone: nextStatus === 'active' ? 'success' : 'warning',
        title: nextStatus === 'active' ? 'حساب کاربر فعال شد' : 'دسترسی کاربر غیرفعال شد',
        description: target.fullName,
      });
    },
    [appendAudit, pushToast, staffUsers]
  );

  const updateStaffUserPermission = useCallback(
    (userId: string, key: keyof Omit<AdminPermissions, 'roleName'>) => {
      const target = staffUsers.find((u) => u.id === userId);
      setStaffUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? {
                ...u,
                permissions: {
                  ...u.permissions,
                  [key]: !u.permissions[key],
                },
              }
            : u
        )
      );
      if (target) {
        appendAudit(`به‌روزرسانی سطح دسترسی ${target.fullName}`, target.code, 'settings');
      }
    },
    [appendAudit, staffUsers]
  );

  const terminateStaffSession = useCallback(
    (userId: string, sessionId: string) => {
      const target = staffUsers.find((u) => u.id === userId);
      setStaffUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? { ...u, sessions: u.sessions.filter((s) => s.id !== sessionId) }
            : u
        )
      );
      if (target) {
        appendAudit(`خاتمه نشست فعال کاربر ${target.fullName}`, target.code, 'settings');
      }
      pushToast({
        tone: 'info',
        title: 'نشست انتخاب‌شده خاتمه یافت',
      });
    },
    [appendAudit, pushToast, staffUsers]
  );

  const bulkUpdateStaffStatus = useCallback(
    (userIds: string[], status: StaffUser['status']) => {
      const idSet = new Set(userIds);
      setStaffUsers((prev) =>
        prev.map((u) =>
          idSet.has(u.id)
            ? { ...u, status, sessions: status === 'inactive' ? [] : u.sessions }
            : u
        )
      );
      pushToast({
        tone: 'success',
        title: `وضعیت ${userIds.length} کاربر به‌روزرسانی شد`,
      });
    },
    [pushToast]
  );

  const updateBusinessSettings = useCallback(
    (patch: Partial<BusinessSettings>) => {
      setBusinessSettings((prev) => ({ ...prev, ...patch }));
      appendAudit('به‌روزرسانی پیکربندی و تنظیمات سامانه', 'SETTINGS', 'settings');
      pushToast({
        tone: 'success',
        title: 'تنظیمات کسب‌وکار ذخیره شد',
        description: 'تغییرات پیکربندی با موفقیت اعمال گردید.',
      });
    },
    [appendAudit, pushToast]
  );

  const uploadMediaAsset = useCallback(
    (asset: Omit<MediaAsset, 'id' | 'uploadedAtJalali'>): MediaAsset => {
      const created: MediaAsset = {
        ...asset,
        id: makeId('media'),
        uploadedAtJalali: '۱۴۰۴/۰۸/۲۱',
      };
      setMediaAssets((prev) => [created, ...prev]);
      pushToast({
        tone: 'success',
        title: 'فایل جدید به کتابخانه اضافه شد',
        description: created.name,
      });
      return created;
    },
    [pushToast]
  );

  const deleteMediaAsset = useCallback(
    (id: string) => {
      setMediaAssets((prev) => prev.filter((m) => m.id !== id));
      pushToast({
        tone: 'info',
        title: 'فایل از کتابخانه حذف شد',
      });
    },
    [pushToast]
  );

  const updateMediaAsset = useCallback(
    (id: string, patch: Partial<Pick<MediaAsset, 'name' | 'altText' | 'folder' | 'tags'>>) => {
      setMediaAssets((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
      pushToast({
        tone: 'success',
        title: 'مشخصات فایل ذخیره شد',
      });
    },
    [pushToast]
  );

  const bulkDeleteMediaAssets = useCallback(
    (ids: string[]) => {
      const setIds = new Set(ids);
      setMediaAssets((prev) => prev.filter((m) => !setIds.has(m.id)));
      pushToast({
        tone: 'info',
        title: `${ids.length} فایل از کتابخانه حذف شد`,
      });
    },
    [pushToast]
  );

  const bulkMoveMediaAssets = useCallback(
    (ids: string[], folderId: string) => {
      const setIds = new Set(ids);
      setMediaAssets((prev) =>
        prev.map((m) => (setIds.has(m.id) ? { ...m, folder: folderId } : m))
      );
      pushToast({
        tone: 'success',
        title: `${ids.length} فایل به پوشه مقصد منتقل شد`,
      });
    },
    [pushToast]
  );

  const createMediaFolder = useCallback(
    (label: string, parentId?: string | null): MediaFolderItem => {
      const created: MediaFolderItem = {
        id: makeId('fld'),
        label: label.trim(),
        parentId: parentId || null,
        isSystem: false,
      };
      setMediaFolders((prev) => [...prev, created]);
      pushToast({
        tone: 'success',
        title: parentId ? 'زیرپوشه جدید ایجاد شد' : 'پوشه جدید ایجاد شد',
        description: created.label,
      });
      return created;
    },
    [pushToast]
  );

  const renameMediaFolder = useCallback(
    (id: string, label: string) => {
      setMediaFolders((prev) =>
        prev.map((f) => (f.id === id ? { ...f, label: label.trim() } : f))
      );
      pushToast({ tone: 'success', title: 'نام پوشه ویرایش شد' });
    },
    [pushToast]
  );

  const deleteMediaFolder = useCallback(
    (id: string): { ok: boolean; error?: string } => {
      const target = mediaFolders.find((f) => f.id === id);
      if (!target) return { ok: false, error: 'پوشه یافت نشد.' };
      if (target.isSystem) {
        return { ok: false, error: 'پوشه‌های سیستمی پایه قابل حذف نیستند.' };
      }
      const fallbackFolder = target.parentId || 'documents';
      setMediaAssets((prev) =>
        prev.map((m) => (m.folder === id ? { ...m, folder: fallbackFolder } : m))
      );
      setMediaFolders((prev) =>
        prev
          .filter((f) => f.id !== id)
          .map((f) => (f.parentId === id ? { ...f, parentId: target.parentId ?? null } : f))
      );
      pushToast({
        tone: 'info',
        title: `پوشه «${target.label}» حذف شد`,
        description: 'فایل‌ها و زیرپوشه‌های آن به پوشه والد منتقل شدند.',
      });
      return { ok: true };
    },
    [mediaFolders, pushToast]
  );

  const updateDocumentPayment = useCallback(
    (payload: UpdatePaymentPayload): { ok: boolean; error?: string } => {
      const methodLabel = PAYMENT_METHOD_LABELS[payload.method];
      if (payload.documentKind === 'sales') {
        const target = invoices.find((inv) => inv.id === payload.documentId);
        if (!target) return { ok: false, error: 'فاکتور فروش یافت نشد.' };
        const res = applyPaymentEdit({
          documentTotal: target.netTotal,
          payments: target.payments,
          paymentId: payload.paymentId,
          patch: {
            amount: payload.amount,
            dateJalali: payload.dateJalali,
            method: payload.method,
            methodLabel,
            accountName: payload.accountName,
            referenceNumber: payload.referenceNumber,
            note: payload.note,
          },
        });
        if (!res.ok || !res.payments || !res.oldPayment || !res.updatedPayment) {
          return { ok: false, error: res.error };
        }
        const delta = res.amountDelta ?? 0;
        const oldPay = res.oldPayment;
        const newPay = res.updatedPayment;

        setInvoices((prev) =>
          prev.map((inv) =>
            inv.id === target.id
              ? {
                  ...inv,
                  payments: res.payments!,
                  paidAmount: res.paidAmount!,
                  remainingAmount: res.remainingAmount!,
                  paymentStatus: res.paymentStatus!,
                }
              : inv
          )
        );
        if (delta !== 0) {
          setParties((prev) =>
            prev.map((p) =>
              p.id === target.partyId
                ? { ...p, balanceToman: Math.max(0, p.balanceToman - delta) }
                : p
            )
          );
        }
        setFinancialAccounts((prev) =>
          prev.map((acc) => {
            if (oldPay.accountName === newPay.accountName && acc.name === newPay.accountName) {
              return {
                ...acc,
                balanceToman: Math.max(0, acc.balanceToman + delta),
                monthlyInflow: Math.max(0, acc.monthlyInflow + delta),
              };
            }
            if (acc.name === oldPay.accountName) {
              return {
                ...acc,
                balanceToman: Math.max(0, acc.balanceToman - oldPay.amount),
                monthlyInflow: Math.max(0, acc.monthlyInflow - oldPay.amount),
              };
            }
            if (acc.name === newPay.accountName) {
              return {
                ...acc,
                balanceToman: acc.balanceToman + newPay.amount,
                monthlyInflow: acc.monthlyInflow + newPay.amount,
              };
            }
            return acc;
          })
        );
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.relatedDocId === target.id && tx.referenceCode === oldPay.referenceNumber
              ? {
                  ...tx,
                  amount: newPay.amount,
                  dateJalali: newPay.dateJalali,
                  accountName: newPay.accountName,
                  methodLabel: newPay.methodLabel,
                  referenceCode: newPay.referenceNumber,
                  notes: newPay.note,
                }
              : tx
          )
        );
        appendAudit(`ویرایش سابقه پرداخت فاکتور ${target.invoiceNumber}`, target.invoiceNumber, 'finance');
        pushToast({
          tone: 'success',
          title: 'سابقه پرداخت فاکتور ویرایش شد',
          description: `مانده فاکتور و موجودی حساب بانکی به‌روزرسانی گردید.`,
        });
        return { ok: true };
      }

      // Purchase invoice payment edit
      const target = purchaseInvoices.find((po) => po.id === payload.documentId);
      if (!target) return { ok: false, error: 'سند خرید یافت نشد.' };
      const res = applyPaymentEdit({
        documentTotal: target.totalAmount,
        payments: target.payments ?? [],
        paymentId: payload.paymentId,
        patch: {
          amount: payload.amount,
          dateJalali: payload.dateJalali,
          method: payload.method,
          methodLabel,
          accountName: payload.accountName,
          referenceNumber: payload.referenceNumber,
          note: payload.note,
        },
      });
      if (!res.ok || !res.payments || !res.oldPayment || !res.updatedPayment) {
        return { ok: false, error: res.error };
      }
      const delta = res.amountDelta ?? 0;
      const oldPay = res.oldPayment;
      const newPay = res.updatedPayment;

      setPurchaseInvoices((prev) =>
        prev.map((po) =>
          po.id === target.id
            ? {
                ...po,
                payments: res.payments!,
                paidAmount: res.paidAmount!,
                remainingAmount: res.remainingAmount!,
                paymentStatus: res.paymentStatus!,
              }
            : po
        )
      );
      if (delta !== 0) {
        setParties((prev) =>
          prev.map((p) =>
            p.id === target.supplierId
              ? { ...p, balanceToman: Math.min(0, p.balanceToman + delta) }
              : p
          )
        );
      }
      setFinancialAccounts((prev) =>
        prev.map((acc) => {
          if (oldPay.accountName === newPay.accountName && acc.name === newPay.accountName) {
            return {
              ...acc,
              balanceToman: Math.max(0, acc.balanceToman - delta),
              monthlyOutflow: Math.max(0, acc.monthlyOutflow + delta),
            };
          }
          if (acc.name === oldPay.accountName) {
            return {
              ...acc,
              balanceToman: acc.balanceToman + oldPay.amount,
              monthlyOutflow: Math.max(0, acc.monthlyOutflow - oldPay.amount),
            };
          }
          if (acc.name === newPay.accountName) {
            return {
              ...acc,
              balanceToman: Math.max(0, acc.balanceToman - newPay.amount),
              monthlyOutflow: acc.monthlyOutflow + newPay.amount,
            };
          }
          return acc;
        })
      );
      setTransactions((prev) =>
        prev.map((tx) =>
          tx.relatedDocId === target.id && tx.referenceCode === oldPay.referenceNumber
            ? {
                ...tx,
                amount: newPay.amount,
                dateJalali: newPay.dateJalali,
                accountName: newPay.accountName,
                methodLabel: newPay.methodLabel,
                referenceCode: newPay.referenceNumber,
                notes: newPay.note,
              }
            : tx
        )
      );
      appendAudit(`ویرایش سابقه پرداخت خرید ${target.purchaseNumber}`, target.purchaseNumber, 'finance');
      pushToast({
        tone: 'success',
        title: 'سابقه پرداخت خرید ویرایش شد',
        description: 'بدهی تأمین‌کننده و گردش حساب بانکی به‌روزرسانی گردید.',
      });
      return { ok: true };
    },
    [appendAudit, invoices, purchaseInvoices, pushToast]
  );

  const deleteDocumentPayment = useCallback(
    (
      documentKind: 'sales' | 'purchase',
      documentId: string,
      paymentId: string
    ): { ok: boolean; error?: string } => {
      if (documentKind === 'sales') {
        const target = invoices.find((inv) => inv.id === documentId);
        if (!target) return { ok: false, error: 'فاکتور فروش یافت نشد.' };
        const res = applyPaymentDelete({
          documentTotal: target.netTotal,
          payments: target.payments,
          paymentId,
        });
        if (!res.ok || !res.payments || !res.removedPayment) {
          return { ok: false, error: res.error };
        }
        const removed = res.removedPayment;
        setInvoices((prev) =>
          prev.map((inv) =>
            inv.id === target.id
              ? {
                  ...inv,
                  payments: res.payments!,
                  paidAmount: res.paidAmount!,
                  remainingAmount: res.remainingAmount!,
                  paymentStatus: res.paymentStatus!,
                }
              : inv
          )
        );
        setParties((prev) =>
          prev.map((p) =>
            p.id === target.partyId ? { ...p, balanceToman: p.balanceToman + removed.amount } : p
          )
        );
        setFinancialAccounts((prev) =>
          prev.map((acc) =>
            acc.name === removed.accountName
              ? {
                  ...acc,
                  balanceToman: Math.max(0, acc.balanceToman - removed.amount),
                  monthlyInflow: Math.max(0, acc.monthlyInflow - removed.amount),
                }
              : acc
          )
        );
        setTransactions((prev) =>
          prev.filter(
            (tx) => !(tx.relatedDocId === target.id && tx.referenceCode === removed.referenceNumber)
          )
        );
        appendAudit(`حذف سابقه پرداخت فاکتور ${target.invoiceNumber}`, target.invoiceNumber, 'finance');
        pushToast({
          tone: 'warning',
          title: 'سابقه پرداخت حذف شد',
          description: `مبلغ به مانده فاکتور ${target.invoiceNumber} بازگردانده شد.`,
        });
        return { ok: true };
      }

      const target = purchaseInvoices.find((po) => po.id === documentId);
      if (!target) return { ok: false, error: 'سند خرید یافت نشد.' };
      const res = applyPaymentDelete({
        documentTotal: target.totalAmount,
        payments: target.payments ?? [],
        paymentId,
      });
      if (!res.ok || !res.payments || !res.removedPayment) {
        return { ok: false, error: res.error };
      }
      const removed = res.removedPayment;
      setPurchaseInvoices((prev) =>
        prev.map((po) =>
          po.id === target.id
            ? {
                ...po,
                payments: res.payments!,
                paidAmount: res.paidAmount!,
                remainingAmount: res.remainingAmount!,
                paymentStatus: res.paymentStatus!,
              }
            : po
        )
      );
      setParties((prev) =>
        prev.map((p) =>
          p.id === target.supplierId ? { ...p, balanceToman: p.balanceToman - removed.amount } : p
        )
      );
      setFinancialAccounts((prev) =>
        prev.map((acc) =>
          acc.name === removed.accountName
            ? {
                ...acc,
                balanceToman: acc.balanceToman + removed.amount,
                monthlyOutflow: Math.max(0, acc.monthlyOutflow - removed.amount),
              }
            : acc
        )
      );
      setTransactions((prev) =>
        prev.filter(
          (tx) => !(tx.relatedDocId === target.id && tx.referenceCode === removed.referenceNumber)
        )
      );
      appendAudit(`حذف سابقه پرداخت خرید ${target.purchaseNumber}`, target.purchaseNumber, 'finance');
      pushToast({
        tone: 'warning',
        title: 'سابقه پرداخت خرید حذف شد',
        description: `مانده بستانکاری ${target.supplierName} و مانده حساب بانکی اصلاح شد.`,
      });
      return { ok: true };
    },
    [appendAudit, invoices, purchaseInvoices, pushToast]
  );

  /* ==================== Advanced Roles & RBAC Actions ==================== */
  const createRole = useCallback(
    (payload: Omit<RoleDefinition, 'id' | 'updatedAtJalali'>): RoleDefinition => {
      const created: RoleDefinition = {
        ...payload,
        id: makeId('role'),
        updatedAtJalali: CURRENT_JALALI_TODAY,
      };
      setRoles((prev) => [...prev, created]);
      appendAudit(`ایجاد نقش سازمانی جدید: ${created.name}`, created.code, 'settings');
      pushToast({
        tone: 'success',
        title: 'نقش جدید ایجاد شد',
        description: `${created.name} به ماتریس مجوزها اضافه گردید.`,
      });
      return created;
    },
    [appendAudit, pushToast]
  );

  const updateRole = useCallback(
    (roleId: string, patch: Partial<Pick<RoleDefinition, 'name' | 'code' | 'description'>>) => {
      setRoles((prev) =>
        prev.map((r) =>
          r.id === roleId ? { ...r, ...patch, updatedAtJalali: CURRENT_JALALI_TODAY } : r
        )
      );
      if (patch.name) {
        setStaffUsers((prev) =>
          prev.map((u) => (u.roleId === roleId ? { ...u, roleTitle: patch.name! } : u))
        );
      }
      pushToast({ tone: 'success', title: 'اطلاعات نقش به‌روزرسانی شد' });
    },
    [pushToast]
  );

  const deleteRole = useCallback(
    (roleId: string): { ok: boolean; error?: string } => {
      const target = roles.find((r) => r.id === roleId);
      if (!target) return { ok: false, error: 'نقش موردنظر یافت نشد.' };
      if (target.isSystem) {
        return { ok: false, error: 'نقش‌های سیستمی پیش‌فرض قابل حذف نیستند.' };
      }
      const assignedCount = staffUsers.filter((u) => u.roleId === roleId).length;
      if (assignedCount > 0) {
        return {
          ok: false,
          error: `ابتدا ${assignedCount} کاربر منتسب به این نقش را به نقش دیگری منتقل کنید.`,
        };
      }
      setRoles((prev) => prev.filter((r) => r.id !== roleId));
      appendAudit(`حذف نقش سفارشی: ${target.name}`, target.code, 'settings');
      pushToast({ tone: 'info', title: 'نقش حذف شد', description: target.name });
      return { ok: true };
    },
    [appendAudit, pushToast, roles, staffUsers]
  );

  const toggleRolePermission = useCallback(
    (roleId: string, key: PermissionKey) => {
      const target = roles.find((r) => r.id === roleId);
      if (!target) return;
      const nextVal = !target.permissions[key];
      setRoles((prev) =>
        prev.map((r) =>
          r.id === roleId
            ? {
                ...r,
                updatedAtJalali: CURRENT_JALALI_TODAY,
                permissions: { ...r.permissions, [key]: nextVal },
              }
            : r
        )
      );
      // Sync permission to staff users assigned to this role
      setStaffUsers((prev) =>
        prev.map((u) =>
          u.roleId === roleId
            ? { ...u, permissions: { ...u.permissions, [key]: nextVal } }
            : u
        )
      );
      appendAudit(`تغییر مجوز در نقش ${target.name}`, target.code, 'settings');
    },
    [appendAudit, roles]
  );

  const assignUserRole = useCallback(
    (userId: string, roleId: string, syncPermissions = true) => {
      const role = roles.find((r) => r.id === roleId);
      const user = staffUsers.find((u) => u.id === userId);
      if (!role || !user) return;
      setStaffUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? {
                ...u,
                roleId: role.id,
                roleTitle: role.name,
                permissions: syncPermissions
                  ? { roleName: role.name, ...role.permissions }
                  : { ...u.permissions, roleName: role.name },
              }
            : u
        )
      );
      appendAudit(`انتساب نقش «${role.name}» به ${user.fullName}`, user.code, 'settings');
      pushToast({
        tone: 'success',
        title: 'نقش کاربر تغییر یافت',
        description: `${user.fullName} اکنون دارای نقش ${role.name} است.`,
      });
    },
    [appendAudit, pushToast, roles, staffUsers]
  );

  const bulkAssignUsersRole = useCallback(
    (userIds: string[], roleId: string) => {
      const role = roles.find((r) => r.id === roleId);
      if (!role || userIds.length === 0) return;
      const idSet = new Set(userIds);
      setStaffUsers((prev) =>
        prev.map((u) =>
          idSet.has(u.id)
            ? {
                ...u,
                roleId: role.id,
                roleTitle: role.name,
                permissions: { roleName: role.name, ...role.permissions },
              }
            : u
        )
      );
      appendAudit(`انتساب گروهی نقش ${role.name} به ${userIds.length} کاربر`, role.code, 'settings');
      pushToast({
        tone: 'success',
        title: `نقش ${userIds.length} کاربر به‌روزرسانی شد`,
        description: `مجوزهای نقش «${role.name}» همگام‌سازی گردید.`,
      });
    },
    [appendAudit, pushToast, roles]
  );

  const applyRoleToSession = useCallback(
    (roleId: string) => {
      const role = roles.find((r) => r.id === roleId);
      if (!role) return;
      setPermissions({ roleName: role.name, ...role.permissions });
      pushToast({
        tone: 'info',
        title: `پیش‌نمایش نشست با نقش «${role.name}» فعال شد`,
        description: 'محدودیت‌های این نقش اکنون در کل پنل قابل آزمایش است.',
      });
    },
    [pushToast, roles]
  );

  /* ==================== Admin CMS Management Actions ==================== */
  const saveCmsPage = useCallback(
    (page: Omit<CmsPageItem, 'id' | 'updatedAtJalali' | 'updatedBy'> & { id?: string }) => {
      if (page.id) {
        setCmsPages((prev) =>
          prev.map((p) =>
            p.id === page.id
              ? { ...p, ...page, updatedAtJalali: CURRENT_JALALI_TODAY, updatedBy: 'سعید محمدی' }
              : p
          )
        );
        appendAudit(`ویرایش صفحه CMS: ${page.title}`, page.slug, 'cms');
        pushToast({ tone: 'success', title: 'تغییرات صفحه ذخیره شد', description: page.title });
      } else {
        const created: CmsPageItem = {
          ...page,
          id: makeId('cms-pg'),
          updatedAtJalali: CURRENT_JALALI_TODAY,
          updatedBy: 'سعید محمدی',
        };
        setCmsPages((prev) => [created, ...prev]);
        appendAudit(`ایجاد صفحه جدید CMS: ${created.title}`, created.slug, 'cms');
        pushToast({ tone: 'success', title: 'صفحه جدید ثبت شد', description: created.title });
      }
    },
    [appendAudit, pushToast]
  );

  const deleteCmsPage = useCallback(
    (id: string) => {
      const target = cmsPages.find((p) => p.id === id);
      setCmsPages((prev) => prev.filter((p) => p.id !== id));
      if (target) appendAudit(`حذف صفحه CMS: ${target.title}`, target.slug, 'cms');
      pushToast({ tone: 'info', title: 'صفحه از مدیریت محتوا حذف شد' });
    },
    [appendAudit, cmsPages, pushToast]
  );

  const saveCmsBanner = useCallback(
    (banner: Omit<CmsBannerSlot, 'id'> & { id?: string }) => {
      if (banner.id) {
        setCmsBanners((prev) => prev.map((b) => (b.id === banner.id ? { ...b, ...banner } : b)));
        pushToast({ tone: 'success', title: 'تنظیمات بنر ذخیره شد', description: banner.title });
      } else {
        const created: CmsBannerSlot = { ...banner, id: makeId('cms-bn') };
        setCmsBanners((prev) => [...prev, created]);
        appendAudit(`افزودن بنر جدید سایت: ${created.title}`, created.placement, 'cms');
        pushToast({ tone: 'success', title: 'بنر جدید اضافه شد', description: created.title });
      }
    },
    [appendAudit, pushToast]
  );

  const toggleCmsBanner = useCallback((id: string) => {
    setCmsBanners((prev) => prev.map((b) => (b.id === id ? { ...b, active: !b.active } : b)));
  }, []);

  const reorderCmsBanner = useCallback((id: string, direction: 'up' | 'down') => {
    setCmsBanners((prev) => {
      const sorted = [...prev].sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = sorted.findIndex((b) => b.id === id);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return prev;
      const temp = sorted[idx];
      sorted[idx] = sorted[swapIdx];
      sorted[swapIdx] = temp;
      return sorted.map((b, i) => ({ ...b, sortOrder: i + 1 }));
    });
  }, []);

  const deleteCmsBanner = useCallback(
    (id: string) => {
      setCmsBanners((prev) => prev.filter((b) => b.id !== id));
      pushToast({ tone: 'info', title: 'بنر حذف شد' });
    },
    [pushToast]
  );

  const saveCmsMenuItem = useCallback(
    (item: Omit<CmsMenuItem, 'id'> & { id?: string }) => {
      if (item.id) {
        setCmsMenus((prev) => prev.map((m) => (m.id === item.id ? { ...m, ...item } : m)));
        pushToast({ tone: 'success', title: 'آیتم منو ویرایش شد' });
      } else {
        setCmsMenus((prev) => [...prev, { ...item, id: makeId('mn') }]);
        pushToast({ tone: 'success', title: 'لینک جدید به منوی سایت اضافه شد' });
      }
    },
    [pushToast]
  );

  const toggleCmsMenuItem = useCallback((id: string) => {
    setCmsMenus((prev) => prev.map((m) => (m.id === id ? { ...m, active: !m.active } : m)));
  }, []);

  const deleteCmsMenuItem = useCallback(
    (id: string) => {
      setCmsMenus((prev) => prev.filter((m) => m.id !== id));
      pushToast({ tone: 'info', title: 'آیتم منو حذف شد' });
    },
    [pushToast]
  );

  const saveCmsArticle = useCallback(
    (article: Omit<CmsArticle, 'id'> & { id?: string }) => {
      if (article.id) {
        setCmsArticles((prev) => prev.map((a) => (a.id === article.id ? { ...a, ...article } : a)));
        appendAudit(`ویرایش مقاله وبلاگ: ${article.title}`, article.slug, 'cms');
        pushToast({ tone: 'success', title: 'مقاله به‌روزرسانی شد', description: article.title });
      } else {
        const created: CmsArticle = { ...article, id: makeId('art') };
        setCmsArticles((prev) => [created, ...prev]);
        appendAudit(`ثبت مقاله جدید وبلاگ: ${created.title}`, created.slug, 'cms');
        pushToast({ tone: 'success', title: 'مقاله جدید ایجاد شد', description: created.title });
      }
    },
    [appendAudit, pushToast]
  );

  const deleteCmsArticle = useCallback(
    (id: string) => {
      setCmsArticles((prev) => prev.filter((a) => a.id !== id));
      pushToast({ tone: 'info', title: 'مقاله حذف شد' });
    },
    [pushToast]
  );

  const createWarehouse = useCallback(
    (payload: Omit<Warehouse, 'id'>): Warehouse => {
      const created: Warehouse = {
        ...payload,
        id: makeId('wh'),
        active: payload.active ?? true,
      };
      setWarehouses((prev) => {
        const base = created.isDefault ? prev.map((w) => ({ ...w, isDefault: false })) : prev;
        return [...base, created];
      });
      setStocks((prev) => [
        ...prev,
        ...products.map((p) => ({
          productId: p.id,
          warehouseId: created.id,
          physicalQty: 0,
          reservedQty: 0,
        })),
      ]);
      appendAudit(`افزودن انبار جدید: ${created.name}`, created.code, 'inventory');
      pushToast({
        tone: 'success',
        title: 'انبار جدید ثبت شد',
        description: `${created.name} (${created.city}) به فهرست انبارها اضافه گردید.`,
      });
      return created;
    },
    [appendAudit, products, pushToast]
  );

  const updateWarehouse = useCallback(
    (id: string, patch: Partial<Omit<Warehouse, 'id'>>) => {
      setWarehouses((prev) =>
        prev.map((w) => {
          if (w.id === id) return { ...w, ...patch };
          if (patch.isDefault) return { ...w, isDefault: false };
          return w;
        })
      );
      pushToast({ tone: 'success', title: 'مشخصات انبار به‌روزرسانی شد' });
    },
    [pushToast]
  );

  const setDefaultWarehouse = useCallback(
    (id: string) => {
      const target = warehouses.find((w) => w.id === id);
      if (!target) return;
      setWarehouses((prev) => prev.map((w) => ({ ...w, isDefault: w.id === id })));
      appendAudit(`تغییر انبار پیش‌فرض به ${target.name}`, target.code, 'inventory');
      pushToast({
        tone: 'success',
        title: 'انبار پیش‌فرض تغییر یافت',
        description: `${target.name} به عنوان انبار پیش‌فرض فروش و خرید انتخاب شد.`,
      });
    },
    [appendAudit, pushToast, warehouses]
  );

  const deleteWarehouse = useCallback(
    (id: string): { ok: boolean; error?: string } => {
      const target = warehouses.find((w) => w.id === id);
      if (!target) return { ok: false, error: 'انبار یافت نشد.' };
      if (target.isDefault) {
        return {
          ok: false,
          error: 'انبار پیش‌فرض سامانه قابل حذف نیست؛ ابتدا انبار دیگری را به عنوان پیش‌فرض انتخاب کنید.',
        };
      }
      const totalStock = stocks
        .filter((s) => s.warehouseId === id)
        .reduce((sum, s) => sum + s.physicalQty, 0);
      if (totalStock > 0) {
        return {
          ok: false,
          error: `این انبار هنوز دارای ${totalStock} عدد موجودی فیزیکی است. ابتدا کالاها را به انبار دیگر منتقل کنید.`,
        };
      }
      setWarehouses((prev) => prev.filter((w) => w.id !== id));
      setStocks((prev) => prev.filter((s) => s.warehouseId !== id));
      appendAudit(`حذف انبار خالی: ${target.name}`, target.code, 'inventory');
      pushToast({ tone: 'info', title: 'انبار حذف شد', description: target.name });
      return { ok: true };
    },
    [appendAudit, pushToast, stocks, warehouses]
  );

  const restoreProductRevision = useCallback(
    (revisionId: string): { ok: boolean; error?: string } => {
      const rev = productRevisions.find((r) => r.id === revisionId);
      if (!rev) return { ok: false, error: 'نسخه موردنظر یافت نشد.' };
      const current = products.find((p) => p.id === rev.productId);
      if (!current) return { ok: false, error: 'محصول مرتبط یافت نشد.' };

      // Record pre-restore snapshot first so restore itself is reversible
      setProductRevisions((prev) => {
        const count = prev.filter((r) => r.productId === current.id).length;
        return [
          {
            id: makeId('rev'),
            productId: current.id,
            versionNumber: count + 1,
            changedAtJalali: CURRENT_JALALI_TODAY,
            changedBy: 'سعید محمدی',
            changeSummary: `ثبت خودکار پیش از بازگردانی به نسخه ${rev.versionNumber}`,
            snapshot: {
              name: current.name,
              sku: current.sku,
              status: current.status,
              retailStandardPrice: current.pricing.retailStandardPrice,
              promotionalPrice: current.pricing.promotionalPrice,
              description: current.description,
              imageUrl: current.imageUrl,
              attributesCount: current.attributes.length,
            },
          },
          ...prev,
        ];
      });

      setProducts((prev) =>
        prev.map((p) =>
          p.id === current.id
            ? {
                ...p,
                name: rev.snapshot.name,
                status: rev.snapshot.status,
                description: rev.snapshot.description,
                imageUrl: rev.snapshot.imageUrl || p.imageUrl,
                pricing: {
                  ...p.pricing,
                  retailStandardPrice: rev.snapshot.retailStandardPrice,
                  promotionalPrice: rev.snapshot.promotionalPrice,
                },
                updatedAtJalali: CURRENT_JALALI_TODAY,
              }
            : p
        )
      );
      appendAudit(`بازگردانی اطلاعات محصول ${current.name} به نسخه ${rev.versionNumber}`, current.sku, 'pricing');
      pushToast({
        tone: 'success',
        title: `نسخه ${rev.versionNumber} بازگردانی شد`,
        description: 'اطلاعات محصول بازیابی شد؛ اسناد مالی و فاکتورهای صادرشده قبلی بدون دستکاری باقی ماندند.',
      });
      return { ok: true };
    },
    [appendAudit, productRevisions, products, pushToast]
  );

  const saveProductBundle = useCallback(
    (bundle: Omit<ProductBundle, 'id' | 'updatedAtJalali'> & { id?: string }) => {
      if (bundle.id) {
        setProductBundles((prev) =>
          prev.map((b) =>
            b.id === bundle.id ? { ...b, ...bundle, updatedAtJalali: CURRENT_JALALI_TODAY } : b
          )
        );
        appendAudit(`ویرایش بسته محصول: ${bundle.name}`, bundle.code, 'pricing');
        pushToast({ tone: 'success', title: 'بسته محصول به‌روزرسانی شد', description: bundle.name });
      } else {
        const created: ProductBundle = {
          ...bundle,
          id: makeId('bnd'),
          updatedAtJalali: CURRENT_JALALI_TODAY,
        };
        setProductBundles((prev) => [created, ...prev]);
        appendAudit(`تعریف بسته محصول جدید: ${created.name}`, created.code, 'pricing');
        pushToast({ tone: 'success', title: 'بسته محصول جدید ثبت شد', description: created.name });
      }
    },
    [appendAudit, pushToast]
  );

  const toggleProductBundle = useCallback((id: string) => {
    setProductBundles((prev) =>
      prev.map((b) => (b.id === id ? { ...b, active: !b.active } : b))
    );
  }, []);

  const deleteProductBundle = useCallback(
    (id: string) => {
      setProductBundles((prev) => prev.filter((b) => b.id !== id));
      pushToast({ tone: 'info', title: 'بسته محصول حذف شد' });
    },
    [pushToast]
  );

  const reportQualityDamage = useCallback(
    (
      payload: Omit<
        QualityDamageRecord,
        'id' | 'code' | 'productName' | 'sku' | 'warehouseName' | 'reportedAtJalali' | 'reportedBy'
      >
    ): { ok: boolean; error?: string } => {
      const prod = products.find((p) => p.id === payload.productId);
      const wh = warehouses.find((w) => w.id === payload.warehouseId);
      if (!prod || !wh) return { ok: false, error: 'محصول یا انبار انتخاب‌شده معتبر نیست.' };
      const qty = Math.max(1, Math.round(payload.quantity));
      const summary = computeProductStockSummary(stocks, prod.id, wh.id);
      if (qty > summary.availableQty) {
        return {
          ok: false,
          error: `موجودی قابل فروش این کالا در ${wh.name} تنها ${summary.availableQty} عدد است.`,
        };
      }

      const code = `QC-404-0${15 + qualityDamages.length}`;
      const record: QualityDamageRecord = {
        ...payload,
        id: makeId('dmg'),
        code,
        quantity: qty,
        productName: prod.name,
        sku: prod.sku,
        warehouseName: wh.name,
        reportedBy: 'سعید محمدی',
        reportedAtJalali: CURRENT_JALALI_TODAY,
      };
      setQualityDamages((prev) => [record, ...prev]);

      // Quarantine units immediately by increasing reservedQty (separates from sellable available stock!)
      setStocks((prev) =>
        prev.map((s) =>
          s.productId === prod.id && s.warehouseId === wh.id
            ? { ...s, reservedQty: s.reservedQty + qty }
            : s
        )
      );
      setStockMovements((prev) => [
        {
          id: makeId('mv'),
          dateJalali: CURRENT_JALALI_TODAY,
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          warehouseId: wh.id,
          warehouseName: wh.name,
          type: 'adjustment',
          quantityDelta: -qty,
          referenceCode: code,
          note: `جداسازی قرنطینه کیفیت (${record.reason})`,
          actorName: 'سعید محمدی',
        },
        ...prev,
      ]);
      appendAudit(`ثبت گزارش آسیب‌دیدگی و قرنطینه ${qty} عدد ${prod.name}`, code, 'inventory');
      pushToast({
        tone: 'warning',
        title: `گزارش کیفیت ${code} ثبت شد`,
        description: `${qty} عدد از موجودی قابل فروش ${wh.name} جدا و قرنطینه گردید.`,
      });
      return { ok: true };
    },
    [appendAudit, products, pushToast, qualityDamages.length, stocks, warehouses]
  );

  const updateQualityDamage = useCallback(
    (
      id: string,
      patch: Partial<{ status: DamageInspectionStatus; disposition: DamageDisposition; notes: string }>
    ) => {
      const prevRec = qualityDamages.find((d) => d.id === id);
      setQualityDamages((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));

      // If resolved as repair, release quarantine back to sellable; if write_off/return_supplier, reduce physical + reserved
      if (prevRec && prevRec.status !== 'resolved' && patch.status === 'resolved') {
        const disp = patch.disposition ?? prevRec.disposition;
        if (disp === 'repair') {
          setStocks((prev) =>
            prev.map((s) =>
              s.productId === prevRec.productId && s.warehouseId === prevRec.warehouseId
                ? { ...s, reservedQty: Math.max(0, s.reservedQty - prevRec.quantity) }
                : s
            )
          );
        } else if (disp === 'write_off' || disp === 'return_supplier') {
          setStocks((prev) =>
            prev.map((s) =>
              s.productId === prevRec.productId && s.warehouseId === prevRec.warehouseId
                ? {
                    ...s,
                    physicalQty: Math.max(0, s.physicalQty - prevRec.quantity),
                    reservedQty: Math.max(0, s.reservedQty - prevRec.quantity),
                  }
                : s
            )
          );
        }
      }
      pushToast({ tone: 'success', title: 'وضعیت پرونده کیفیت به‌روزرسانی شد' });
    },
    [pushToast, qualityDamages]
  );

  const createOperationalTask = useCallback(
    (payload: Omit<OperationalTask, 'id' | 'code' | 'createdAtJalali' | 'createdBy'>): OperationalTask => {
      const created: OperationalTask = {
        ...payload,
        id: makeId('tsk'),
        code: `TSK-404-0${24 + operationalTasks.length}`,
        createdBy: 'سعید محمدی',
        createdAtJalali: CURRENT_JALALI_TODAY,
      };
      setOperationalTasks((prev) => [created, ...prev]);
      appendAudit(`واگذاری وظیفه «${created.title}» به ${created.assigneeName}`, created.code, 'settings');
      pushToast({
        tone: 'success',
        title: 'وظیفه پیگیری ثبت شد',
        description: `به ${created.assigneeName} با موعد ${created.dueDateJalali} واگذار شد.`,
      });
      return created;
    },
    [appendAudit, operationalTasks.length, pushToast]
  );

  const updateOperationalTaskStatus = useCallback(
    (id: string, status: OperationalTaskStatus) => {
      setOperationalTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
      pushToast({
        tone: 'info',
        title: status === 'done' ? 'وظیفه تکمیل شد' : 'وضعیت وظیفه تغییر یافت',
      });
    },
    [pushToast]
  );

  const deleteOperationalTask = useCallback(
    (id: string) => {
      setOperationalTasks((prev) => prev.filter((t) => t.id !== id));
      pushToast({ tone: 'info', title: 'وظیفه حذف شد' });
    },
    [pushToast]
  );

  const toggleAutomationRule = useCallback((id: string) => {
    setAutomationRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  }, []);

  const createAutomationRule = useCallback(
    (payload: Omit<AutomationRule, 'id' | 'runsCount' | 'lastRunJalali'>): AutomationRule => {
      const created: AutomationRule = {
        ...payload,
        id: makeId('rule'),
        runsCount: 0,
      };
      setAutomationRules((prev) => [created, ...prev]);
      pushToast({ tone: 'success', title: 'قانون اتوماسیون داخلی اضافه شد', description: created.name });
      return created;
    },
    [pushToast]
  );

  const runAutomationRulesNow = useCallback((): { createdCount: number } => {
    const newTasks: OperationalTask[] = [];
    const existingKeys = new Set(
      operationalTasks.filter((t) => t.status !== 'done').map((t) => `${t.sourceRuleId}|${t.linkedDocId}`)
    );

    const nextRules = automationRules.map((rule) => {
      if (!rule.enabled) return rule;
      let triggered = 0;

      if (rule.triggerType === 'low_stock_below_threshold') {
        for (const prod of products) {
          const st = computeProductStockSummary(stocks, prod.id);
          const threshold = rule.thresholdValue ?? prod.lowStockThreshold;
          if (st.availableQty <= threshold) {
            const key = `${rule.id}|${prod.id}`;
            if (!existingKeys.has(key)) {
              existingKeys.add(key);
              triggered++;
              newTasks.push({
                id: makeId('tsk'),
                code: `TSK-404-0${25 + operationalTasks.length + newTasks.length}`,
                title: `بررسی تأمین فوری: ${prod.name}`,
                description: `موجودی قابل فروش (${st.availableQty} عدد) به زیر حد آستانه (${threshold} عدد) رسیده است.`,
                assigneeId: rule.defaultAssigneeId,
                assigneeName: rule.defaultAssigneeName,
                dueDateJalali: addJalaliDays(CURRENT_JALALI_TODAY, 2),
                priority: 'high',
                status: 'open',
                linkedDocType: 'product',
                linkedDocId: prod.id,
                linkedDocLabel: prod.sku,
                linkedRoute: `/purchasing/new?product=${prod.id}`,
                createdBy: 'موتور اتوماسیون داخلی',
                createdAtJalali: CURRENT_JALALI_TODAY,
                sourceRuleId: rule.id,
              });
            }
          }
        }
      } else if (rule.triggerType === 'invoice_overdue') {
        for (const inv of invoices) {
          if (
            inv.status === 'issued' &&
            inv.remainingAmount > 0 &&
            compareJalaliDates(inv.dueDateJalali, CURRENT_JALALI_TODAY) < 0
          ) {
            const key = `${rule.id}|${inv.id}`;
            if (!existingKeys.has(key)) {
              existingKeys.add(key);
              triggered++;
              newTasks.push({
                id: makeId('tsk'),
                code: `TSK-404-0${25 + operationalTasks.length + newTasks.length}`,
                title: `پیگیری سررسید فاکتور ${inv.invoiceNumber} (${inv.partyName})`,
                description: `سررسید ${inv.dueDateJalali} گذشته و مانده تسویه‌نشده دارد.`,
                assigneeId: rule.defaultAssigneeId,
                assigneeName: rule.defaultAssigneeName,
                dueDateJalali: addJalaliDays(CURRENT_JALALI_TODAY, 1),
                priority: 'high',
                status: 'open',
                linkedDocType: 'sales_invoice',
                linkedDocId: inv.id,
                linkedDocLabel: inv.invoiceNumber,
                linkedRoute: `/sales/invoices/${inv.id}`,
                createdBy: 'موتور اتوماسیون داخلی',
                createdAtJalali: CURRENT_JALALI_TODAY,
                sourceRuleId: rule.id,
              });
            }
          }
        }
      } else if (rule.triggerType === 'anomaly_detected') {
        const anomalies = detectOperationalAnomalies({
          products,
          invoices,
          stocks,
          transactions,
        }).filter((a) => a.severity === 'high');
        for (const an of anomalies) {
          const key = `${rule.id}|${an.id}`;
          if (!existingKeys.has(key)) {
            existingKeys.add(key);
            triggered++;
            newTasks.push({
              id: makeId('tsk'),
              code: `TSK-404-0${25 + operationalTasks.length + newTasks.length}`,
              title: `بازبینی مغایرت: ${an.title}`,
              description: an.description,
              assigneeId: rule.defaultAssigneeId,
              assigneeName: rule.defaultAssigneeName,
              dueDateJalali: addJalaliDays(CURRENT_JALALI_TODAY, 1),
              priority: 'high',
              status: 'open',
              linkedDocType: 'anomaly',
              linkedDocId: an.id,
              linkedDocLabel: an.documentRef,
              linkedRoute: an.routePath,
              createdBy: 'موتور اتوماسیون داخلی',
              createdAtJalali: CURRENT_JALALI_TODAY,
              sourceRuleId: rule.id,
            });
          }
        }
      }

      return triggered > 0
        ? { ...rule, runsCount: rule.runsCount + triggered, lastRunJalali: CURRENT_JALALI_TODAY }
        : rule;
    });

    setAutomationRules(nextRules);
    if (newTasks.length > 0) {
      setOperationalTasks((prev) => [...newTasks, ...prev]);
      appendAudit(`اجرای موتور اتوماسیون و تولید ${newTasks.length} وظیفه جدید`, 'AUTO-ENGINE', 'settings');
      pushToast({
        tone: 'success',
        title: `${newTasks.length} وظیفه خودکار جدید ایجاد شد`,
        description: 'قوانین فعال روی موجودی انبار، سررسیدها و مغایرت‌ها اجرا شدند.',
      });
    } else {
      pushToast({
        tone: 'info',
        title: 'همه موارد تحت پوشش هستند',
        description: 'قوانین اتوماسیون بررسی شدند و مورد تکراری جدیدی برای ایجاد وظیفه نبود.',
      });
    }
    return { createdCount: newTasks.length };
  }, [appendAudit, automationRules, invoices, operationalTasks, products, pushToast, stocks, transactions]);

  /* ==================== Phase 7 Callbacks ==================== */

  const createCategory = useCallback(
    (payload: Omit<Category, 'id' | 'productCount'>): Category => {
      const created: Category = {
        ...payload,
        id: makeId('cat'),
        productCount: 0,
        active: payload.active ?? true,
        sortOrder: payload.sortOrder ?? categories.length + 1,
      };
      setCategories((prev) => [...prev, created]);
      appendAudit(`افزودن دسته‌بندی محصول: ${created.name}`, created.slug, 'inventory');
      pushToast({ tone: 'success', title: 'دسته‌بندی جدید ثبت شد', description: created.name });
      return created;
    },
    [appendAudit, categories.length, pushToast]
  );

  const updateCategory = useCallback(
    (id: string, patch: Partial<Omit<Category, 'id' | 'productCount'>>) => {
      setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
      if (patch.name) {
        setProducts((prev) =>
          prev.map((p) => (p.categoryId === id ? { ...p, categoryName: patch.name! } : p))
        );
      }
      pushToast({ tone: 'success', title: 'تغییرات دسته‌بندی ذخیره شد' });
    },
    [pushToast]
  );

  const deleteCategory = useCallback(
    (id: string): { ok: boolean; error?: string } => {
      const linkedCount = products.filter((p) => p.categoryId === id).length;
      if (linkedCount > 0) {
        return {
          ok: false,
          error: `این دسته‌بندی دارای ${linkedCount} محصول فعال است. ابتدا دسته‌بندی محصولات مرتبط را تغییر دهید.`,
        };
      }
      const target = categories.find((c) => c.id === id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      if (target) appendAudit(`حذف دسته‌بندی: ${target.name}`, target.slug, 'inventory');
      pushToast({ tone: 'info', title: 'دسته‌بندی حذف شد' });
      return { ok: true };
    },
    [appendAudit, categories, products, pushToast]
  );

  const savePayrollRecord = useCallback(
    (record: Omit<PayrollRecord, 'netPayable'>) => {
      const computed: PayrollRecord = {
        ...record,
        netPayable: calculatePayrollNetPay(record),
      };
      setPayrollRecords((prev) => {
        const exists = prev.some((r) => r.id === computed.id);
        return exists
          ? prev.map((r) => (r.id === computed.id ? computed : r))
          : [computed, ...prev];
      });
      pushToast({
        tone: 'success',
        title: `فیش حقوقی ${computed.staffName} ذخیره شد`,
        description: `خالص پرداختی: ${computed.netPayable.toLocaleString('fa-IR')} تومان`,
      });
    },
    [pushToast]
  );

  const payPayrollRecord = useCallback(
    (payload: {
      payrollId: string;
      accountId: string;
      dateJalali: string;
      referenceCode?: string;
      note?: string;
    }): { ok: boolean; error?: string } => {
      const target = payrollRecords.find((r) => r.id === payload.payrollId);
      if (!target) return { ok: false, error: 'فیش حقوقی یافت نشد.' };
      if (target.status === 'paid') return { ok: false, error: 'این فیش قبلاً پرداخت شده است.' };
      const acc = financialAccounts.find((a) => a.id === payload.accountId);
      if (!acc) return { ok: false, error: 'حساب بانکی پرداخت انتخاب نشده است.' };

      const refCode =
        payload.referenceCode?.trim() || `PAY-1404-${Math.floor(400 + Math.random() * 500)}`;

      setPayrollRecords((prev) =>
        prev.map((r) =>
          r.id === target.id
            ? {
                ...r,
                status: 'paid',
                paidAtJalali: payload.dateJalali || CURRENT_JALALI_TODAY,
                paidAccountId: acc.id,
                paidAccountName: acc.name,
                referenceCode: refCode,
                note: payload.note?.trim() || r.note,
              }
            : r
        )
      );

      // Deduct from selected FinancialAccount
      setFinancialAccounts((prev) =>
        prev.map((a) =>
          a.id === acc.id
            ? {
                ...a,
                balanceToman: Math.max(0, a.balanceToman - target.netPayable),
                monthlyOutflow: a.monthlyOutflow + target.netPayable,
              }
            : a
        )
      );

      // Post live FinancialTransaction
      setTransactions((prev) => [
        {
          id: makeId('tr'),
          dateJalali: payload.dateJalali || CURRENT_JALALI_TODAY,
          type: 'expense',
          title: `پرداخت حقوق و دستمزد ${target.periodLabel} — ${target.staffName}`,
          partyName: target.staffName,
          accountId: acc.id,
          accountName: acc.name,
          amount: target.netPayable,
          feeToman: 0,
          methodLabel: 'انتقال بانکی (پایا/ساتنا)',
          categoryLabel: 'حقوق و دستمزد پرسنل',
          relatedDocType: 'expense',
          relatedDocNumber: refCode,
          referenceCode: refCode,
          status: 'settled',
          recordedBy: 'سعید محمدی',
          notes: payload.note?.trim() || `پرداخت خالص فیش حقوقی ${target.periodLabel}`,
        },
        ...prev,
      ]);

      // Mark open advances for this staff as deducted if advanceDeduction > 0
      if (target.advanceDeduction > 0) {
        setPettyCashEntries((prev) =>
          prev.map((e) =>
            e.staffId === target.staffId && e.entryType === 'advance' && e.status === 'open'
              ? { ...e, status: 'deducted_from_payroll', settledAtJalali: payload.dateJalali || CURRENT_JALALI_TODAY }
              : e
          )
        );
      }

      appendAudit(`پرداخت حقوق ${target.staffName} (${target.periodLabel})`, refCode, 'finance');
      pushToast({
        tone: 'success',
        title: `حقوق ${target.staffName} پرداخت شد`,
        description: `مبلغ از ${acc.bankName} کسر و سند هزینه در تراکنش‌ها ثبت گردید.`,
      });
      return { ok: true };
    },
    [appendAudit, financialAccounts, payrollRecords, pushToast]
  );

  const updateSalesTarget = useCallback(
    (ruleId: string, patch: Partial<Omit<SalesTargetRule, 'id'>>) => {
      setSalesTargets((prev) => prev.map((r) => (r.id === ruleId ? { ...r, ...patch } : r)));
      pushToast({ tone: 'success', title: 'هدف فروش و نرخ پورسانت به‌روزرسانی شد' });
    },
    [pushToast]
  );

  const applyCommissionToPayroll = useCallback(
    (staffId: string, commissionAmount: number) => {
      setPayrollRecords((prev) =>
        prev.map((r) => {
          if (r.staffId !== staffId || r.status === 'paid') return r;
          const next = { ...r, commissionAmount: Math.max(0, Math.round(commissionAmount)) };
          return { ...next, netPayable: calculatePayrollNetPay(next) };
        })
      );
      pushToast({
        tone: 'success',
        title: 'پورسانت تسویه‌شده به فیش حقوقی منتقل شد',
        description: 'خالص پرداختی فیش حقوقی باز به‌روزرسانی گردید.',
      });
    },
    [pushToast]
  );

  const createPettyCashEntry = useCallback(
    (payload: Omit<PettyCashEntry, 'id' | 'code' | 'accountName'>): PettyCashEntry => {
      const acc = financialAccounts.find((a) => a.id === payload.accountId);
      const matchedCenter = costCenters.find((c) => c.id === payload.costCenterId);
      const prefix =
        payload.entryType === 'advance'
          ? 'ADV'
          : payload.entryType === 'petty_cash_imprest'
            ? 'IMP'
            : 'VCH';
      const created: PettyCashEntry = {
        ...payload,
        id: makeId('pc'),
        code: `${prefix}-1404-0${25 + pettyCashEntries.length}`,
        accountName: acc?.name ?? 'صندوق نقدی و تنخواه فروشگاه',
        costCenterId: matchedCenter?.id ?? payload.costCenterId,
        costCenterName: matchedCenter?.name ?? payload.costCenterName,
      };
      setPettyCashEntries((prev) => [created, ...prev]);

      // Connect directly to financial account & expenses ledger
      if (acc) {
        setFinancialAccounts((prev) =>
          prev.map((a) =>
            a.id === acc.id
              ? {
                  ...a,
                  balanceToman: Math.max(0, a.balanceToman - created.amount),
                  monthlyOutflow: a.monthlyOutflow + created.amount,
                }
              : a
          )
        );
      }
      setTransactions((prev) => [
        {
          id: makeId('tr'),
          dateJalali: created.dateJalali,
          type: 'expense',
          title: `${created.entryType === 'advance' ? 'مساعده پرسنلی' : created.entryType === 'petty_cash_imprest' ? 'شارژ تنخواه' : 'سند هزینه تنخواه'}: ${created.title}`,
          partyName: created.staffName,
          accountId: acc?.id,
          accountName: created.accountName,
          costCenterId: created.costCenterId,
          costCenterName: created.costCenterName,
          amount: created.amount,
          feeToman: 0,
          methodLabel: 'پرداخت نقدی / تنخواه',
          categoryLabel: created.entryType === 'advance' ? 'مساعده کارکنان' : 'تنخواه و هزینه‌های جاری',
          relatedDocType: 'expense',
          relatedDocNumber: created.code,
          referenceCode: created.receiptRef || created.code,
          status: 'settled',
          recordedBy: 'سعید محمدی',
          notes: created.note,
        },
        ...prev,
      ]);

      // If advance, reflect in open payroll record automatically
      if (created.entryType === 'advance') {
        setPayrollRecords((prev) =>
          prev.map((r) => {
            if (r.staffId !== created.staffId || r.status === 'paid') return r;
            const next = { ...r, advanceDeduction: r.advanceDeduction + created.amount };
            return { ...next, netPayable: calculatePayrollNetPay(next) };
          })
        );
      }

      appendAudit(`ثبت ${created.title} برای ${created.staffName}`, created.code, 'finance');
      pushToast({
        tone: 'success',
        title: 'سند تنخواه / مساعده ثبت و به حساب مالی متصل شد',
        description: `کد سند ${created.code} در تراکنش‌ها و موجودی حساب اعمال گردید.`,
      });
      return created;
    },
    [appendAudit, financialAccounts, pettyCashEntries.length, pushToast]
  );

  const settlePettyCashEntry = useCallback(
    (id: string, nextStatus: PettyCashStatus) => {
      setPettyCashEntries((prev) =>
        prev.map((e) =>
          e.id === id ? { ...e, status: nextStatus, settledAtJalali: CURRENT_JALALI_TODAY } : e
        )
      );
      pushToast({ tone: 'success', title: 'وضعیت تسویه تنخواه به‌روزرسانی شد' });
    },
    [pushToast]
  );

  const saveContentItem = useCallback(
    (
      item: Omit<ContentStudioItem, 'id' | 'code'> & { id?: string; code?: string }
    ): ContentStudioItem => {
      if (item.id) {
        const updated: ContentStudioItem = {
          ...item,
          id: item.id,
          code: item.code || `CNT-1404-${contentItems.length + 1}`,
        };
        setContentItems((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        appendAudit(`ویرایش محتوای چندکاناله: ${updated.title}`, updated.code, 'cms');
        pushToast({ tone: 'success', title: 'محتوا به‌روزرسانی شد', description: updated.title });
        return updated;
      }
      const created: ContentStudioItem = {
        ...item,
        id: makeId('cnt'),
        code: `CNT-1404-0${contentItems.length + 1}`,
      };
      setContentItems((prev) => [created, ...prev]);
      appendAudit(`افزودن محتوای جدید: ${created.title}`, created.code, 'cms');
      pushToast({ tone: 'success', title: 'محتوای جدید به تقویم اضافه شد', description: created.title });
      return created;
    },
    [appendAudit, contentItems.length, pushToast]
  );

  const moveContentItemStage = useCallback(
    (id: string, stage: ContentStage) => {
      setContentItems((prev) => prev.map((c) => (c.id === id ? { ...c, stage } : c)));
      pushToast({ tone: 'info', title: 'مرحله گردش‌کار محتوا تغییر یافت' });
    },
    [pushToast]
  );

  const deleteContentItem = useCallback(
    (id: string) => {
      setContentItems((prev) => prev.filter((c) => c.id !== id));
      pushToast({ tone: 'info', title: 'آیتم محتوایی حذف شد' });
    },
    [pushToast]
  );

  const savePartnerCatalog = useCallback(
    (
      catalog: Omit<PartnerCatalog, 'id' | 'code' | 'priceListName' | 'updatedAtJalali'> & {
        id?: string;
        code?: string;
      }
    ): PartnerCatalog => {
      const pl = priceLists.find((p) => p.id === catalog.priceListId);
      const priceListName = pl?.name ?? 'خرده‌فروشی استاندارد';
      if (catalog.id) {
        const updated: PartnerCatalog = {
          ...catalog,
          id: catalog.id,
          code: catalog.code || `CAT-0${partnerCatalogs.length + 1}`,
          priceListName,
          updatedAtJalali: CURRENT_JALALI_TODAY,
        };
        setPartnerCatalogs((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        appendAudit(`ویرایش کاتالوگ اختصاصی: ${updated.name}`, updated.code, 'pricing');
        pushToast({ tone: 'success', title: 'کاتالوگ اختصاصی ذخیره شد', description: updated.name });
        return updated;
      }
      const created: PartnerCatalog = {
        ...catalog,
        id: makeId('catlg'),
        code: `CAT-B2B-0${partnerCatalogs.length + 1}`,
        priceListName,
        updatedAtJalali: CURRENT_JALALI_TODAY,
      };
      setPartnerCatalogs((prev) => [created, ...prev]);
      appendAudit(`تعریف کاتالوگ اختصاصی جدید: ${created.name}`, created.code, 'pricing');
      pushToast({
        tone: 'success',
        title: 'کاتالوگ اختصاصی جدید ایجاد شد',
        description: `آدرس: woodsytoys.ir/catalog/${created.slug}`,
      });
      return created;
    },
    [appendAudit, partnerCatalogs.length, priceLists, pushToast]
  );

  const togglePartnerCatalog = useCallback((id: string) => {
    setPartnerCatalogs((prev) => prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c)));
  }, []);

  const deletePartnerCatalog = useCallback(
    (id: string) => {
      setPartnerCatalogs((prev) => prev.filter((c) => c.id !== id));
      pushToast({ tone: 'info', title: 'کاتالوگ اختصاصی حذف شد' });
    },
    [pushToast]
  );

  /* ==================== Phase 8: Cost Centers, Consignment & Restock Reminders ==================== */

  const saveCostCenter = useCallback(
    (payload: Omit<CostCenter, 'id' | 'code'> & { id?: string; code?: string }): CostCenter => {
      if (payload.id) {
        let updated: CostCenter | null = null;
        setCostCenters((prev) =>
          prev.map((cc) => {
            if (cc.id !== payload.id) return cc;
            updated = { ...cc, ...payload, id: cc.id, code: payload.code || cc.code };
            return updated;
          })
        );
        pushToast({ tone: 'success', title: 'مرکز هزینه بروزرسانی شد', description: payload.name });
        return updated ?? costCenters.find((c) => c.id === payload.id)!;
      }
      const created: CostCenter = {
        ...payload,
        id: makeId('cc'),
        code: payload.code?.trim() || `CC-${106 + costCenters.length}`,
      };
      setCostCenters((prev) => [...prev, created]);
      appendAudit(`تعریف مرکز هزینه جدید: ${created.name}`, created.code, 'finance');
      pushToast({ tone: 'success', title: 'مرکز هزینه جدید ثبت شد', description: created.name });
      return created;
    },
    [appendAudit, costCenters, pushToast]
  );

  const toggleCostCenter = useCallback((id: string) => {
    setCostCenters((prev) => prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c)));
  }, []);

  const createConsignmentPlacement = useCallback(
    (payload: CreateConsignmentPayload): { ok: boolean; error?: string; placement?: ConsignmentPlacement } => {
      const partner = parties.find((p) => p.id === payload.partnerId);
      const warehouse = warehouses.find((w) => w.id === payload.warehouseId);
      if (!partner || !warehouse) return { ok: false, error: 'همکار یا انبار انتخابی معتبر نیست.' };
      const validLines = payload.items.filter((i) => i.deliveredQty > 0);
      if (validLines.length === 0) return { ok: false, error: 'حداقل یک کالا با تعداد معتبر وارد کنید.' };

      const builtItems = validLines.map((line) => {
        const prod = products.find((p) => p.id === line.productId);
        return {
          id: makeId('cns-i'),
          productId: line.productId,
          sku: prod?.sku ?? 'SKU',
          productName: prod?.name ?? 'کالا',
          imageUrl: prod?.imageUrl ?? PRODUCT_IMAGES.rainbow,
          deliveredQty: line.deliveredQty,
          soldQty: 0,
          returnedQty: 0,
          settledQty: 0,
          unitWholesalePrice: line.unitWholesalePrice,
        };
      });

      const created: ConsignmentPlacement = {
        id: makeId('cns'),
        code: `CNS-1404-0${consignments.length + 1}`,
        partnerId: partner.id,
        partnerName: partner.name,
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        placedDateJalali: payload.placedDateJalali || CURRENT_JALALI_TODAY,
        lastReportDateJalali: payload.placedDateJalali || CURRENT_JALALI_TODAY,
        commissionPercent: Math.max(0, Math.min(50, payload.commissionPercent)),
        status: 'active',
        items: builtItems,
        settledInvoiceIds: [],
        notes: payload.notes?.trim() || '',
      };

      // Deduct delivered stock from source warehouse
      setStocks((prev) =>
        prev.map((s) => {
          if (s.warehouseId !== warehouse.id) return s;
          const match = builtItems.find((bi) => bi.productId === s.productId);
          if (!match) return s;
          return { ...s, physicalQty: Math.max(0, s.physicalQty - match.deliveredQty) };
        })
      );

      setStockMovements((prev) => [
        ...builtItems.map((bi) => ({
          id: makeId('mv'),
          dateJalali: created.placedDateJalali,
          productId: bi.productId,
          productName: bi.productName,
          sku: bi.sku,
          warehouseId: warehouse.id,
          warehouseName: warehouse.name,
          type: 'transfer_out' as const,
          quantityDelta: -bi.deliveredQty,
          referenceCode: created.code,
          note: `تحویل امانی به ${partner.name}`,
          actorName: 'سعید محمدی',
        })),
        ...prev,
      ]);

      setConsignments((prev) => [created, ...prev]);
      appendAudit(`ثبت تحویل امانی ${created.code} برای ${partner.name}`, created.code, 'sales');
      pushToast({
        tone: 'success',
        title: 'حواله تحویل امانی ثبت شد',
        description: `کالاها از ${warehouse.name} به حساب امانی «${partner.name}» منتقل شد.`,
      });
      return { ok: true, placement: created };
    },
    [appendAudit, consignments.length, parties, products, pushToast, warehouses]
  );

  const updateConsignmentItemReport = useCallback(
    (placementId: string, itemId: string, soldQty: number, returnedQty: number) => {
      setConsignments((prev) =>
        prev.map((pl) => {
          if (pl.id !== placementId) return pl;
          const nextItems = pl.items.map((it) => {
            if (it.id !== itemId) return it;
            const safeReturned = Math.max(0, Math.min(it.deliveredQty - it.settledQty, Math.round(returnedQty)));
            const maxSold = Math.max(it.settledQty, it.deliveredQty - safeReturned);
            const safeSold = Math.max(it.settledQty, Math.min(maxSold, Math.round(soldQty)));
            return { ...it, soldQty: safeSold, returnedQty: safeReturned };
          });
          return { ...pl, items: nextItems, lastReportDateJalali: CURRENT_JALALI_TODAY };
        })
      );
      pushToast({
        tone: 'info',
        title: 'گزارش فروش ماهانه امانی بروزرسانی شد',
        description: 'مبلغ آماده صدور فاکتور تسویه مجدداً محاسبه شد.',
      });
    },
    [pushToast]
  );

  const settleConsignmentMonthlySales = useCallback(
    (placementId: string): { ok: boolean; error?: string; invoice?: SalesInvoice } => {
      const placement = consignments.find((c) => c.id === placementId);
      if (!placement) return { ok: false, error: 'قرارداد امانی یافت نشد.' };

      const summary = computeConsignmentSummary(placement);
      if (summary.unsettledSoldQty <= 0) {
        return { ok: false, error: 'فروش تسویه‌نشده‌ای برای صدور فاکتور ماهانه ثبت نشده است.' };
      }

      const invoiceItems: InvoiceLineItem[] = placement.items
        .map((it) => {
          const qtyToBill = Math.max(0, it.soldQty - it.settledQty);
          if (qtyToBill <= 0) return null;
          return {
            id: makeId('li'),
            productId: it.productId,
            sku: it.sku,
            productName: it.productName,
            imageUrl: it.imageUrl,
            warehouseId: placement.warehouseId,
            quantity: qtyToBill,
            unitPrice: it.unitWholesalePrice,
            autoResolvedPrice: it.unitWholesalePrice,
            pricingMode: 'auto' as const,
            priceSource: 'wholesale_pricelist' as const,
            priceSourceLabel: `تسویه فروش امانی (${placement.code})`,
            priceExplanation: `تسویه ${qtyToBill} عدد فروش گزارش‌شده از حواله امانی ${placement.code}`,
            isPriceOverridden: false,
            discountMode: 'percent' as const,
            discountValue: placement.commissionPercent,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const issued = issueInvoice({
        salesChannel: 'wholesale',
        partyId: placement.partnerId,
        warehouseId: placement.warehouseId,
        issueDateJalali: CURRENT_JALALI_TODAY,
        dueDateJalali: addJalaliDays(CURRENT_JALALI_TODAY, 15),
        items: invoiceItems,
        invoiceDiscountMode: 'amount',
        invoiceDiscountValue: 0,
        notes: `فاکتور تسویه فروش ماهانه امانی — قرارداد ${placement.code} (کارمزد همکار ${placement.commissionPercent}٪ لحاظ شد)`,
        deductStockOnIssue: false, // Stock was already deducted upon consignment placement!
      });

      setConsignments((prev) =>
        prev.map((pl) => {
          if (pl.id !== placementId) return pl;
          const nextItems = pl.items.map((it) => ({ ...it, settledQty: it.soldQty }));
          const allDone = nextItems.every((it) => it.deliveredQty - it.soldQty - it.returnedQty === 0);
          return {
            ...pl,
            items: nextItems,
            status: allDone ? 'closed' : 'partially_settled',
            settledInvoiceIds: [...pl.settledInvoiceIds, issued.id],
          };
        })
      );

      pushToast({
        tone: 'success',
        title: `فاکتور تسویه امانی ${issued.invoiceNumber} صادر شد`,
        description: `صرفاً برای ${summary.unsettledSoldQty} قلم فروخته‌شده بدون کسر مجدد از انبار.`,
      });
      return { ok: true, invoice: issued };
    },
    [consignments, issueInvoice, pushToast]
  );

  const createRestockFollowUpTask = useCallback(
    (cadenceId: string): OperationalTask | null => {
      const reminders = computeB2BRestockReminders(restockCadences, CURRENT_JALALI_TODAY, operationalTasks);
      const item = reminders.find((r) => r.cadence.id === cadenceId);
      if (!item || item.hasOpenTask) return null;

      const { cadence, daysSinceLastOrder, overdueDays } = item;
      const created = createOperationalTask({
        title: `پیگیری خرید مجدد ${cadence.partnerName} — ${cadence.productName}`,
        description: `این همکار معمولاً هر ${cadence.averageCycleDays} روز حدود ${cadence.typicalQty} عدد «${cadence.productName}» سفارش می‌دهد. اکنون ${daysSinceLastOrder} روز از آخرین سفارش (${cadence.lastOrderDateJalali}) گذشته (${overdueDays} روز تأخیر). تماس جهت ارسال پیش‌فاکتور.`,
        assigneeId: cadence.salesRepId,
        assigneeName: cadence.salesRepName,
        dueDateJalali: addJalaliDays(CURRENT_JALALI_TODAY, 2),
        priority: overdueDays >= 5 ? 'high' : 'medium',
        status: 'open',
        linkedDocType: 'sales_invoice',
        linkedDocId: cadence.partnerId,
        linkedDocLabel: cadence.partnerName,
        linkedRoute: `/parties/${cadence.partnerId}`,
        sourceRuleId: `restock-${cadence.id}`,
      });
      return created;
    },
    [createOperationalTask, operationalTasks, restockCadences]
  );

  const bulkCreateOverdueRestockTasks = useCallback((): number => {
    const reminders = computeB2BRestockReminders(restockCadences, CURRENT_JALALI_TODAY, operationalTasks);
    const overduePending = reminders.filter((r) => r.urgency === 'overdue' && !r.hasOpenTask);
    for (const item of overduePending) {
      createRestockFollowUpTask(item.cadence.id);
    }
    if (overduePending.length === 0) {
      pushToast({
        tone: 'info',
        title: 'وظیفه‌ای برای ایجاد خودکار وجود ندارد',
        description: 'برای همه همکاران دارای تأخیر، وظیفه پیگیری فعال ثبت شده است.',
      });
    }
    return overduePending.length;
  }, [createRestockFollowUpTask, operationalTasks, pushToast, restockCadences]);

  const createB2BPortalLink = useCallback(
    (payload: {
      partnerId: string;
      priceListId: string;
      warehouseId: string;
      minOrderAmountToman: number;
      expiresAtJalali: string;
      note?: string;
    }): { ok: boolean; error?: string; link?: B2BPortalLink } => {
      const partner = parties.find((p) => p.id === payload.partnerId);
      const priceList = priceLists.find((pl) => pl.id === payload.priceListId);
      const warehouse = warehouses.find((w) => w.id === payload.warehouseId);
      if (!partner) return { ok: false, error: 'فروشگاه همکار معتبر انتخاب نشده است.' };
      if (!priceList) return { ok: false, error: 'لیست قیمت معتبر انتخاب نشده است.' };
      if (!warehouse) return { ok: false, error: 'انبار تأمین موجودی معتبر نیست.' };

      const token = generatePortalToken(partner.id.replace('party-', ''), Date.now() + b2bPortalLinks.length * 73);
      const created: B2BPortalLink = {
        id: makeId('b2b-lnk'),
        token,
        partnerId: partner.id,
        partnerName: partner.name,
        priceListId: priceList.id,
        priceListName: priceList.name,
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        minOrderAmountToman: Math.max(0, Math.round(payload.minOrderAmountToman)),
        active: true,
        createdAtJalali: CURRENT_JALALI_TODAY,
        expiresAtJalali: payload.expiresAtJalali || '۱۴۰۴/۱۲/۲۹',
        lastVisitJalali: 'هنوز مشاهده نشده',
        ordersSubmittedCount: 0,
        note: payload.note?.trim() || undefined,
      };
      setB2bPortalLinks((prev) => [created, ...prev]);
      appendAudit(`ایجاد لینک اختصاصی پورتال B2B برای ${partner.name}`, created.token, 'sales');
      pushToast({
        tone: 'success',
        title: 'لینک اختصاصی همکار ایجاد شد',
        description: `تعرفه «${priceList.name}» برای ${partner.name} فعال گردید.`,
      });
      return { ok: true, link: created };
    },
    [appendAudit, b2bPortalLinks.length, parties, priceLists, pushToast, warehouses]
  );

  const toggleB2BPortalLink = useCallback(
    (linkId: string) => {
      setB2bPortalLinks((prev) =>
        prev.map((lnk) => (lnk.id === linkId ? { ...lnk, active: !lnk.active } : lnk))
      );
      pushToast({
        tone: 'info',
        title: 'وضعیت دسترسی لینک اختصاصی همکار بروزرسانی شد',
      });
    },
    [pushToast]
  );

  const regenerateB2BPortalToken = useCallback(
    (linkId: string) => {
      const target = b2bPortalLinks.find((l) => l.id === linkId);
      if (!target) return;
      const nextToken = generatePortalToken(
        target.partnerId.replace('party-', ''),
        Date.now() + Math.floor(Math.random() * 9999)
      );
      setB2bPortalLinks((prev) =>
        prev.map((l) => (l.id === linkId ? { ...l, token: nextToken } : l))
      );
      appendAudit(`بازسازی توکن امنیتی لینک B2B (${target.partnerName})`, nextToken, 'sales');
      pushToast({
        tone: 'success',
        title: 'توکن امنیتی جدید ساخته شد',
        description: 'لینک قبلی همکار باطل گردید و آدرس جدید آماده اشتراک‌گذاری است.',
      });
    },
    [appendAudit, b2bPortalLinks, pushToast]
  );

  const submitB2BPreOrder = useCallback(
    (payload: {
      portalLinkId: string;
      items: B2BPreOrderLine[];
      requestedDeliveryJalali: string;
      partnerNote?: string;
    }): { ok: boolean; error?: string; preOrder?: B2BPreOrder } => {
      const link = b2bPortalLinks.find((l) => l.id === payload.portalLinkId);
      if (!link) return { ok: false, error: 'لینک پورتال همکار یافت نشد.' };
      if (!link.active) return { ok: false, error: 'این لینک غیرفعال است.' };
      if (!payload.items.length) return { ok: false, error: 'حداقل یک کالا باید انتخاب شود.' };

      const totalAmount = payload.items.reduce((s, it) => s + it.lineTotal, 0);
      if (link.minOrderAmountToman > 0 && totalAmount < link.minOrderAmountToman) {
        return {
          ok: false,
          error: `جمع سفارش کمتر از حداقل مجاز (${link.minOrderAmountToman.toLocaleString('fa-IR')} تومان) است.`,
        };
      }

      const nextSeq = 205 + b2bPreOrders.length;
      const preOrder: B2BPreOrder = {
        id: makeId('b2b-ord'),
        orderCode: `B2B-1404-${nextSeq}`,
        portalLinkId: link.id,
        partnerId: link.partnerId,
        partnerName: link.partnerName,
        priceListId: link.priceListId,
        priceListName: link.priceListName,
        warehouseId: link.warehouseId,
        warehouseName: link.warehouseName,
        submittedDateJalali: CURRENT_JALALI_TODAY,
        requestedDeliveryJalali: payload.requestedDeliveryJalali || addJalaliDays(CURRENT_JALALI_TODAY, 3),
        status: 'pending_approval',
        items: payload.items,
        totalAmount,
        partnerNote: payload.partnerNote?.trim() || undefined,
      };

      setB2bPreOrders((prev) => [preOrder, ...prev]);
      setB2bPortalLinks((prev) =>
        prev.map((l) =>
          l.id === link.id
            ? {
                ...l,
                lastVisitJalali: CURRENT_JALALI_TODAY,
                ordersSubmittedCount: l.ordersSubmittedCount + 1,
              }
            : l
        )
      );
      appendAudit(`ثبت پیش‌سفارش خودخدمت B2B توسط ${link.partnerName}`, preOrder.orderCode, 'sales');
      pushToast({
        tone: 'success',
        title: `پیش‌سفارش ${preOrder.orderCode} ثبت شد`,
        description: 'در صف تأیید مدیریت قرار گرفت و آماده تبدیل مستقیم به فاکتور فروش است.',
      });
      return { ok: true, preOrder };
    },
    [appendAudit, b2bPortalLinks, b2bPreOrders.length, pushToast]
  );

  const approveB2BPreOrderToInvoice = useCallback(
    (
      preOrderId: string,
      adminNote?: string
    ): { ok: boolean; error?: string; invoice?: SalesInvoice } => {
      const target = b2bPreOrders.find((o) => o.id === preOrderId);
      if (!target) return { ok: false, error: 'پیش‌سفارش یافت نشد.' };
      if (target.status !== 'pending_approval') {
        return { ok: false, error: 'این پیش‌سفارش قبلاً تعیین تکلیف شده است.' };
      }

      const stockCheck = checkPreOrderStockAvailability(target, stocks);
      if (!stockCheck.allSufficient) {
        const first = stockCheck.shortages[0];
        return {
          ok: false,
          error: `موجودی لحظه‌ای «${first.productName}» (${first.availableQty} عدد) کمتر از درخواست همکار (${first.requestedQty} عدد) است.`,
        };
      }

      const invoiceItems: InvoiceLineItem[] = target.items.map((it) => ({
        id: makeId('li'),
        productId: it.productId,
        sku: it.sku,
        productName: it.productName,
        imageUrl: it.imageUrl,
        warehouseId: target.warehouseId,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        autoResolvedPrice: it.unitPrice,
        pricingMode: `pricelist:${target.priceListId}`,
        priceSource: 'wholesale_pricelist',
        priceSourceLabel: it.pricingSourceLabel,
        priceExplanation: `تبدیل مستقیم از پیش‌سفارش خودخدمت ${target.orderCode} (${target.priceListName})`,
        isPriceOverridden: false,
        discountMode: 'amount',
        discountValue: 0,
      }));

      const issued = issueInvoice({
        salesChannel: 'wholesale',
        partyId: target.partnerId,
        warehouseId: target.warehouseId,
        issueDateJalali: CURRENT_JALALI_TODAY,
        dueDateJalali: addJalaliDays(CURRENT_JALALI_TODAY, businessSettings.defaultDueDays || 15),
        items: invoiceItems,
        invoiceDiscountMode: 'amount',
        invoiceDiscountValue: 0,
        notes: `صادرشده از پورتال خودخدمت همکاران (کد ${target.orderCode})${target.partnerNote ? ` — یادداشت همکار: ${target.partnerNote}` : ''}`,
        deductStockOnIssue: true,
      });

      setB2bPreOrders((prev) =>
        prev.map((o) =>
          o.id === preOrderId
            ? {
                ...o,
                status: 'approved_invoiced',
                adminNote: adminNote?.trim() || 'تأیید و مستقیم به فاکتور فروش رسمی تبدیل شد.',
                convertedInvoiceId: issued.id,
                convertedInvoiceNumber: issued.invoiceNumber,
              }
            : o
        )
      );

      appendAudit(
        `تأیید پیش‌سفارش ${target.orderCode} و صدور فاکتور ${issued.invoiceNumber}`,
        issued.invoiceNumber,
        'sales'
      );
      pushToast({
        tone: 'success',
        title: `فاکتور ${issued.invoiceNumber} از پیش‌سفارش همکار صادر شد`,
        description: `موجودی انبار ${target.warehouseName} کسر و به حساب ${target.partnerName} منظور گردید.`,
      });
      return { ok: true, invoice: issued };
    },
    [appendAudit, b2bPreOrders, businessSettings.defaultDueDays, issueInvoice, pushToast, stocks]
  );

  const rejectB2BPreOrder = useCallback(
    (preOrderId: string, adminNote: string) => {
      const target = b2bPreOrders.find((o) => o.id === preOrderId);
      if (!target) return;
      setB2bPreOrders((prev) =>
        prev.map((o) =>
          o.id === preOrderId
            ? {
                ...o,
                status: 'rejected',
                adminNote: adminNote.trim() || 'درخواست جهت اصلاح اقلام به همکار بازگردانده شد.',
              }
            : o
        )
      );
      appendAudit(`رد / بازگرداندن پیش‌سفارش ${target.orderCode}`, target.orderCode, 'sales');
      pushToast({
        tone: 'warning',
        title: `پیش‌سفارش ${target.orderCode} رد شد`,
        description: 'یادداشت علت عدم تأیید برای پیگیری ثبت گردید.',
      });
    },
    [appendAudit, b2bPreOrders, pushToast]
  );

  const value = useMemo<AdminStoreValue>(
    () => ({
      products,
      categories,
      priceLists,
      warehouses,
      stocks,
      stockMovements,
      parties,
      invoices,
      purchaseInvoices,
      transactions,
      financialAccounts,
      mediaAssets,
      auditActions,
      permissions,
      roles,
      staffUsers,
      cmsPages,
      cmsBanners,
      cmsMenus,
      cmsArticles,
      productBundles,
      qualityDamages,
      productRevisions,
      operationalTasks,
      automationRules,
      payrollRecords,
      salesTargets,
      pettyCashEntries,
      contentItems,
      partnerCatalogs,
      mediaFolders,
      costCenters,
      consignments,
      restockCadences,
      b2bPortalLinks,
      b2bPreOrders,
      b2bLeads,
      salesReturns,
      businessSettings,
      toasts,
      dismissToast,
      pushToast,
      togglePermission,
      createRole,
      updateRole,
      deleteRole,
      toggleRolePermission,
      assignUserRole,
      bulkAssignUsersRole,
      applyRoleToSession,
      saveDraftInvoice,
      saveProformaInvoice,
      convertProformaToInvoice,
      updateInvoiceShipment,
      createSalesReturn,
      createB2BLead,
      moveB2BLeadStage,
      addB2BLeadNote,
      convertB2BLeadToPartner,
      toggleTaskSubtask,
      addTaskSubtask,
      addTaskComment,
      reassignOperationalTask,
      issueInvoice,
      updateIssuedInvoice,
      recordInvoicePayment,
      recordPurchasePayment,
      updateDocumentPayment,
      deleteDocumentPayment,
      setDocumentSettlementPlan,
      quickCreateParty,
      saveParty,
      updatePartyNotes,
      updateProduct,
      createProduct,
      adjustProductWarehouseStocks,
      bulkUpdateProductsStatus,
      updateProductPricing,
      restoreProductRevision,
      createPriceList,
      updatePriceList,
      deletePriceList,
      createWarehouse,
      updateWarehouse,
      setDefaultWarehouse,
      deleteWarehouse,
      saveProductBundle,
      toggleProductBundle,
      deleteProductBundle,
      reportQualityDamage,
      updateQualityDamage,
      createOperationalTask,
      updateOperationalTaskStatus,
      deleteOperationalTask,
      toggleAutomationRule,
      createAutomationRule,
      runAutomationRulesNow,
      createStockTransfer,
      recordProductPurchase,
      recordFinancialTransaction,
      settleTransaction,
      transferBetweenAccounts,
      updateFinancialAccount,
      createStaffUser,
      updateStaffUser,
      toggleStaffUserStatus,
      updateStaffUserPermission,
      terminateStaffSession,
      bulkUpdateStaffStatus,
      saveCmsPage,
      deleteCmsPage,
      saveCmsBanner,
      toggleCmsBanner,
      reorderCmsBanner,
      deleteCmsBanner,
      saveCmsMenuItem,
      toggleCmsMenuItem,
      deleteCmsMenuItem,
      saveCmsArticle,
      deleteCmsArticle,
      updateBusinessSettings,
      uploadMediaAsset,
      deleteMediaAsset,
      updateMediaAsset,
      bulkDeleteMediaAssets,
      bulkMoveMediaAssets,
      createMediaFolder,
      renameMediaFolder,
      deleteMediaFolder,
      createCategory,
      updateCategory,
      deleteCategory,
      savePayrollRecord,
      payPayrollRecord,
      updateSalesTarget,
      applyCommissionToPayroll,
      createPettyCashEntry,
      settlePettyCashEntry,
      saveContentItem,
      moveContentItemStage,
      deleteContentItem,
      savePartnerCatalog,
      togglePartnerCatalog,
      deletePartnerCatalog,
      saveCostCenter,
      toggleCostCenter,
      createConsignmentPlacement,
      updateConsignmentItemReport,
      settleConsignmentMonthlySales,
      createRestockFollowUpTask,
      bulkCreateOverdueRestockTasks,
      createB2BPortalLink,
      toggleB2BPortalLink,
      regenerateB2BPortalToken,
      submitB2BPreOrder,
      approveB2BPreOrderToInvoice,
      rejectB2BPreOrder,
    }),
    [
      products,
      categories,
      priceLists,
      warehouses,
      stocks,
      stockMovements,
      parties,
      invoices,
      purchaseInvoices,
      transactions,
      financialAccounts,
      mediaAssets,
      auditActions,
      permissions,
      roles,
      staffUsers,
      cmsPages,
      cmsBanners,
      cmsMenus,
      cmsArticles,
      productBundles,
      qualityDamages,
      productRevisions,
      operationalTasks,
      automationRules,
      payrollRecords,
      salesTargets,
      pettyCashEntries,
      contentItems,
      partnerCatalogs,
      mediaFolders,
      costCenters,
      consignments,
      restockCadences,
      b2bPortalLinks,
      b2bPreOrders,
      b2bLeads,
      salesReturns,
      businessSettings,
      toasts,
      dismissToast,
      pushToast,
      togglePermission,
      createRole,
      updateRole,
      deleteRole,
      toggleRolePermission,
      assignUserRole,
      bulkAssignUsersRole,
      applyRoleToSession,
      saveDraftInvoice,
      saveProformaInvoice,
      convertProformaToInvoice,
      updateInvoiceShipment,
      createSalesReturn,
      createB2BLead,
      moveB2BLeadStage,
      addB2BLeadNote,
      convertB2BLeadToPartner,
      toggleTaskSubtask,
      addTaskSubtask,
      addTaskComment,
      reassignOperationalTask,
      issueInvoice,
      updateIssuedInvoice,
      recordInvoicePayment,
      recordPurchasePayment,
      updateDocumentPayment,
      deleteDocumentPayment,
      setDocumentSettlementPlan,
      quickCreateParty,
      saveParty,
      updatePartyNotes,
      updateProduct,
      createProduct,
      adjustProductWarehouseStocks,
      bulkUpdateProductsStatus,
      updateProductPricing,
      restoreProductRevision,
      createPriceList,
      updatePriceList,
      deletePriceList,
      createWarehouse,
      updateWarehouse,
      setDefaultWarehouse,
      deleteWarehouse,
      saveProductBundle,
      toggleProductBundle,
      deleteProductBundle,
      reportQualityDamage,
      updateQualityDamage,
      createOperationalTask,
      updateOperationalTaskStatus,
      deleteOperationalTask,
      toggleAutomationRule,
      createAutomationRule,
      runAutomationRulesNow,
      createStockTransfer,
      recordProductPurchase,
      recordFinancialTransaction,
      settleTransaction,
      transferBetweenAccounts,
      updateFinancialAccount,
      createStaffUser,
      updateStaffUser,
      toggleStaffUserStatus,
      updateStaffUserPermission,
      terminateStaffSession,
      bulkUpdateStaffStatus,
      saveCmsPage,
      deleteCmsPage,
      saveCmsBanner,
      toggleCmsBanner,
      reorderCmsBanner,
      deleteCmsBanner,
      saveCmsMenuItem,
      toggleCmsMenuItem,
      deleteCmsMenuItem,
      saveCmsArticle,
      deleteCmsArticle,
      updateBusinessSettings,
      uploadMediaAsset,
      deleteMediaAsset,
      updateMediaAsset,
      bulkDeleteMediaAssets,
      bulkMoveMediaAssets,
      createMediaFolder,
      renameMediaFolder,
      deleteMediaFolder,
      createCategory,
      updateCategory,
      deleteCategory,
      savePayrollRecord,
      payPayrollRecord,
      updateSalesTarget,
      applyCommissionToPayroll,
      createPettyCashEntry,
      settlePettyCashEntry,
      saveContentItem,
      moveContentItemStage,
      deleteContentItem,
      savePartnerCatalog,
      togglePartnerCatalog,
      deletePartnerCatalog,
      saveCostCenter,
      toggleCostCenter,
      createConsignmentPlacement,
      updateConsignmentItemReport,
      settleConsignmentMonthlySales,
      createRestockFollowUpTask,
      bulkCreateOverdueRestockTasks,
      createB2BPortalLink,
      toggleB2BPortalLink,
      regenerateB2BPortalToken,
      submitB2BPreOrder,
      approveB2BPreOrderToInvoice,
      rejectB2BPreOrder,
    ]
  );

  return <AdminStoreContext.Provider value={value}>{children}</AdminStoreContext.Provider>;
}

export function useAdminStore(): AdminStoreValue {
  const ctx = useContext(AdminStoreContext);
  if (!ctx) {
    throw new Error('useAdminStore must be used inside AdminStoreProvider');
  }
  return ctx;
}
