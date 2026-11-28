/**
 * Woodsy Toys Admin — Domain Types
 * Designed to map cleanly onto the future Laravel Modular Monolith REST API
 * Base URL: https://woodsytoys.ir/api/v1/admin
 */

export type CurrencyUnit = 'IRT'; // Iranian Toman stored as integer in prototype

export interface CurrencyPolicy {
  displayUnit: CurrencyUnit;
  storageUnit: 'IRT' | 'IRR';
  conversionFactorToStorage: number; // 1 if stored as Toman, 10 if backend stores Rial
  labelFa: string;
}

export type SalesChannel = 'retail' | 'wholesale';

export type ProductStatus = 'published' | 'draft' | 'archived';

export type PartyType = 'retail_customer' | 'partner_store' | 'supplier';

export type InvoiceStatus = 'draft' | 'proforma' | 'issued' | 'cancelled';

export type ShipmentStatus = 'pending_pack' | 'packing' | 'handed_to_carrier' | 'delivered';

export type CarrierType = 'tipax' | 'post' | 'freight' | 'courier' | 'pickup';

export interface InvoiceShipment {
  status: ShipmentStatus;
  carrierType: CarrierType;
  carrierName: string;
  trackingCode: string;
  shippingCostToman: number;
  dispatchedAtJalali?: string;
  deliveredAtJalali?: string;
  recipientNote?: string;
}

export type PaymentStatus = 'unpaid' | 'partial' | 'paid';

export type DiscountMode = 'amount' | 'percent';

export type PriceSource =
  | 'customer_negotiated'
  | 'quantity_tier'
  | 'wholesale_pricelist'
  | 'promotional'
  | 'standard_retail'
  | 'manual_override';

export interface Category {
  id: string;
  name: string;
  slug: string;
  ageRange: string;
  productCount: number;
  description: string;
  imageUrl?: string;
  parentId?: string | null;
  seoTitle?: string;
  seoDescription?: string;
  active?: boolean;
  sortOrder?: number;
}

export interface ProductVariant {
  id: string;
  title: string;
  sku: string;
  colorName?: string;
  colorHex?: string;
  sizeLabel?: string;
  woodFinish: string;
  weightGrams: number;
  priceDelta: number; // integer Toman delta from base retail price
  stockQty?: number;
  active: boolean;
}

export interface PurchasePriceRecord {
  id: string;
  supplierId: string;
  supplierName: string;
  unitCost: number; // integer Toman
  quantityPurchased: number;
  dateJalali: string;
  invoiceRef: string;
}

export type TierPricingMode = 'fixed_price' | 'percent_discount' | 'amount_discount';

export interface QuantityPriceTier {
  id?: string;
  minQty: number;
  maxQty: number | null;
  unitPrice: number; // integer Toman (resolved or explicit)
  pricingMode?: TierPricingMode;
  value?: number; // Toman if fixed_price/amount_discount, 0..100 if percent_discount
  channel: SalesChannel | 'all';
  priceListId?: string | null;
  validFromJalali?: string;
  validUntilJalali?: string;
  active?: boolean;
  label: string;
}

export interface CustomerNegotiatedPrice {
  partyId: string;
  partyName: string;
  unitPrice: number; // integer Toman
  validUntilJalali?: string;
  note?: string;
}

export interface ProductPricing {
  retailStandardPrice: number; // integer Toman
  promotionalPrice: number | null;
  promotionalLabel?: string;
  wholesalePartnerPrices: Record<string, number>; // priceListId -> integer Toman
  quantityTiers: QuantityPriceTier[];
  customerNegotiatedPrices: CustomerNegotiatedPrice[];
  lastPurchasePrice: number;
  averageInventoryValuation: number; // informational WAC integer Toman
  supplierPrices: Array<{
    supplierId: string;
    supplierName: string;
    unitCost: number;
    leadTimeDays: number;
    updatedAtJalali: string;
  }>;
  purchaseHistory: PurchasePriceRecord[];
}

export interface ProductAttribute {
  id: string;
  label: string;
  value: string;
  group: string;
  showOnStorefront: boolean;
}

export interface ProductSeo {
  metaTitle: string;
  metaDescription: string;
  slug: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  englishName: string;
  categoryId: string;
  categoryName: string;
  status: ProductStatus;
  imageUrl: string;
  gallery: string[];
  description: string;
  /** Optional legacy summary fields — managed as variable dynamic attributes in `attributes` */
  material?: string;
  ageGroup?: string;
  dimensionsCm?: string;
  lowStockThreshold: number;
  attributes: ProductAttribute[];
  variants: ProductVariant[];
  pricing: ProductPricing;
  seo: ProductSeo;
  updatedAtJalali: string;
}

export type PriceListStrategy = 'fixed_matrix' | 'percent_off_retail' | 'cost_plus_margin';

export interface PriceList {
  id: string;
  code: string;
  name: string;
  channel: SalesChannel;
  description: string;
  strategy?: PriceListStrategy;
  defaultDiscountPercent: number;
  defaultMarkupPercent?: number;
  priority?: number;
  assignedPartiesCount: number;
  active: boolean;
  updatedAtJalali: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  managerName: string;
  phone?: string;
  capacityUnits?: number;
  active?: boolean;
  notes?: string;
  isDefault: boolean;
}

export interface WarehouseStock {
  productId: string;
  warehouseId: string;
  physicalQty: number;
  reservedQty: number;
  // availableQty is always derived: Math.max(0, physicalQty - reservedQty)
}

export type StockMovementType =
  | 'purchase_in'
  | 'sales_out'
  | 'transfer_out'
  | 'transfer_in'
  | 'reservation'
  | 'adjustment';

export interface StockMovement {
  id: string;
  dateJalali: string;
  productId: string;
  productName: string;
  sku: string;
  warehouseId: string;
  warehouseName: string;
  type: StockMovementType;
  quantityDelta: number;
  referenceCode: string;
  note: string;
  actorName: string;
}

export interface Party {
  id: string;
  code: string;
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
  priceListName: string;
  /** Positive = receivable from customer (بدهکار به ما), Negative = payable to supplier/credit (بستانکار از ما) */
  balanceToman: number;
  creditLimitToman: number;
  paymentTermsDays?: number;
  consignmentEnabled?: boolean;
  notes?: string;
}

export type InvoicePricingMode =
  | 'auto'
  | 'retail_standard'
  | 'promotional'
  | 'quantity_tier'
  | 'customer_negotiated'
  | 'manual'
  | `pricelist:${string}`;

export interface ResolvedPriceResult {
  unitPrice: number;
  baseReferencePrice: number;
  source: PriceSource;
  sourceLabel: string;
  explanation: string;
  priceListId?: string;
  tierMinQty?: number;
}

export interface InvoiceLineItem {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  imageUrl: string;
  warehouseId: string;
  variantId?: string;
  variantTitle?: string;
  variantColorName?: string;
  variantColorHex?: string;
  variantSizeLabel?: string;
  variantPriceDelta?: number;
  quantity: number;
  unitPrice: number; // integer Toman (either auto-resolved or overridden)
  autoResolvedPrice: number;
  pricingMode?: InvoicePricingMode;
  priceSource: PriceSource;
  priceSourceLabel: string;
  priceExplanation: string;
  isPriceOverridden: boolean;
  discountMode: DiscountMode;
  discountValue: number; // integer Toman if amount, 0..100 if percent
}

export interface InvoicePayment {
  id: string;
  dateJalali: string;
  amount: number; // integer Toman
  method: 'bank_transfer' | 'pos_card' | 'cash' | 'cheque';
  methodLabel: string;
  accountName: string;
  referenceNumber: string;
  note?: string;
}

export interface PaymentStage {
  id: string;
  title: string;
  dueDateJalali: string;
  plannedAmount: number; // integer Toman
  note?: string;
}

export interface SalesInvoice {
  id: string;
  invoiceNumber: string;
  salesChannel: SalesChannel;
  status: InvoiceStatus;
  paymentStatus: PaymentStatus;
  partyId: string;
  partyName: string;
  partyPhone: string;
  priceListName: string;
  warehouseId: string;
  warehouseName: string;
  issueDateJalali: string;
  dueDateJalali: string;
  items: InvoiceLineItem[];
  invoiceDiscountMode: DiscountMode;
  invoiceDiscountValue: number;
  subtotal: number;
  itemDiscountsTotal: number;
  invoiceDiscountAmount: number;
  netTotal: number;
  paidAmount: number;
  remainingAmount: number;
  payments: InvoicePayment[];
  settlementPlan?: PaymentStage[];
  notes: string;
  stockDeducted: boolean;
  createdBy: string;
  priceSnapshotLocked: boolean;
  proformaValidUntilJalali?: string;
  proformaShareToken?: string;
  shipment?: InvoiceShipment;
  returnedTotalToman?: number;
}

export interface FinancialTransaction {
  id: string;
  dateJalali: string;
  type: 'receipt' | 'payment' | 'expense';
  title: string;
  partyId?: string;
  partyName: string;
  accountId?: string;
  accountName: string;
  amount: number; // positive integer Toman
  feeToman?: number;
  methodLabel?: string;
  categoryLabel?: string;
  costCenterId?: string;
  costCenterName?: string;
  relatedDocType?: 'sales_invoice' | 'purchase_invoice' | 'transfer' | 'expense';
  relatedDocId?: string;
  relatedDocNumber?: string;
  referenceCode: string;
  status: 'settled' | 'pending';
  recordedBy?: string;
  notes?: string;
}

export type AuditChangeCategory = 'invoice' | 'pricing' | 'inventory' | 'general';

export interface AuditAction {
  id: string;
  timestampJalali: string;
  actorName: string;
  actorRole?: string;
  actionTitle: string;
  entityRef: string;
  module: 'sales' | 'inventory' | 'pricing' | 'finance' | 'parties' | 'cms' | 'settings';
  changeCategory?: AuditChangeCategory;
  beforeSummary?: string;
  afterSummary?: string;
  entityPath?: string;
}

export interface AdminPermissions {
  roleName: string;
  canOverrideInvoicePrice: boolean;
  canEditPriceLists: boolean;
  canIssueInvoice: boolean;
  canTransferStock: boolean;
  canManageFinance?: boolean;
  canManageUsers?: boolean;
  canEditInvoicePayments?: boolean;
  canManageCms?: boolean;
  canAdjustInventory?: boolean;
  canManageRoles?: boolean;
}

export type PermissionKey = keyof Omit<AdminPermissions, 'roleName'>;

export interface RoleDefinition {
  id: string;
  code: string;
  name: string;
  description: string;
  isSystem?: boolean;
  permissions: Record<PermissionKey, boolean>;
  updatedAtJalali: string;
}

export interface StockTransferInput {
  productId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  quantity: number;
  note: string;
}

export interface PurchaseLineItem {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  imageUrl: string;
  quantity: number;
  unitCost: number; // integer Toman
  lineTotal: number;
}

export interface PurchaseInvoice {
  id: string;
  purchaseNumber: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  warehouseName: string;
  dateJalali: string;
  dueDateJalali?: string;
  items: PurchaseLineItem[];
  totalAmount: number;
  paidAmount: number;
  remainingAmount?: number;
  paymentStatus: PaymentStatus;
  payments?: InvoicePayment[];
  settlementPlan?: PaymentStage[];
  notes: string;
  createdBy: string;
}

export type MediaFolder = 'products' | 'receipts' | 'documents' | (string & {});

export interface MediaFolderItem {
  id: string;
  label: string;
  parentId?: string | null;
  isSystem?: boolean;
}

export interface MediaAsset {
  id: string;
  name: string;
  folder: MediaFolder;
  type: 'image' | 'document';
  mimeType: string;
  url: string;
  sizeLabel: string;
  sizeKb?: number;
  dimensions?: string;
  uploadedAtJalali: string;
  altText: string;
  uploadedBy: string;
  linkedEntities: string[];
  tags?: string[];
}

export interface DailySalesPoint {
  dateJalali: string;
  shortLabel: string;
  retailSales: number;
  wholesaleSales: number;
  totalSales: number;
  invoiceCount: number;
}

export interface FinancialAccount {
  id: string;
  name: string;
  bankName: string;
  accountNumber: string;
  iban?: string;
  cardNumber?: string;
  branchName?: string;
  accountHolder?: string;
  type: 'bank' | 'pos' | 'cash';
  status?: 'active' | 'restricted';
  balanceToman: number;
  openingBalanceToman?: number;
  monthlyInflow: number;
  monthlyOutflow: number;
  lastReconciledJalali?: string;
  notes?: string;
}

export interface StaffSession {
  id: string;
  device: string;
  location: string;
  ipAddress: string;
  lastSeenJalali: string;
  current?: boolean;
}

export interface StaffUser {
  id: string;
  code: string;
  fullName: string;
  avatarInitials: string;
  roleId: string;
  roleTitle: string;
  department: string;
  branchName: string;
  email: string;
  phone: string;
  status: 'active' | 'inactive' | 'invited';
  joinedAtJalali: string;
  lastActiveJalali: string;
  twoFactorEnabled: boolean;
  permissions: AdminPermissions;
  sessions: StaffSession[];
  notes?: string;
}

export interface BusinessSettings {
  brandNameFa: string;
  brandNameEn: string;
  legalEntityName: string;
  economicCode: string;
  supportPhone: string;
  supportEmail: string;
  headquartersAddress: string;
  workingHours: string;
  invoiceFooterNote: string;
  salesInvoicePrefix: string;
  purchaseInvoicePrefix: string;
  defaultDueDays: number;
  defaultWholesaleStages: number;
  defaultVatPercent: number;
  lockPriceSnapshotOnIssue: boolean;
  autoDeductStockOnIssue: boolean;
  defaultLowStockThreshold: number;
  defaultOnlineWarehouseId: string;
  enabledShippingMethods: string[];
  notifyLowStock: boolean;
  notifyDueInstallments: boolean;
  notifyBankReconciliation: boolean;
  sendCustomerInvoiceSms: boolean;
  storefrontMaintenanceMode: boolean;
  webhookUrl: string;
  webhookEnabled: boolean;
}

/* ==================== CMS Management Domain (Admin-Only) ==================== */

export type CmsPublishStatus = 'published' | 'draft' | 'scheduled';

export type CmsPageBlockType =
  | 'hero'
  | 'rich_text'
  | 'product_showcase'
  | 'faq'
  | 'cta'
  | 'gallery'
  | 'notice';

export interface CmsPageBlock {
  id: string;
  type: CmsPageBlockType;
  heading: string;
  subheading?: string;
  body?: string;
  imageUrl?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  categorySlug?: string;
  visible: boolean;
}

export interface CmsPageItem {
  id: string;
  title: string;
  slug: string;
  template: 'home_landing' | 'editorial_guide' | 'wholesale_info' | 'legal_policy';
  status: CmsPublishStatus;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl?: string;
  ogTitle?: string;
  noIndex?: boolean;
  featuredImageUrl?: string;
  publishDateJalali?: string;
  sectionsCount: number;
  summary: string;
  blocks?: CmsPageBlock[];
  updatedAtJalali: string;
  updatedBy: string;
}

export interface CmsBannerSlot {
  id: string;
  title: string;
  subtitle: string;
  placement: 'hero_slider' | 'mid_promo' | 'announcement_bar';
  imageUrl: string;
  targetUrl: string;
  startDateJalali: string;
  endDateJalali: string;
  sortOrder: number;
  active: boolean;
}

export interface CmsMenuItem {
  id: string;
  label: string;
  url: string;
  location: 'header' | 'footer_quick' | 'footer_support';
  sortOrder: number;
  openInNewTab: boolean;
  active: boolean;
}

export interface CmsArticle {
  id: string;
  title: string;
  slug: string;
  category: string;
  authorName: string;
  coverImageUrl: string;
  excerpt: string;
  body: string;
  publishDateJalali: string;
  status: CmsPublishStatus;
  readMinutes: number;
  seoTags: string[];
  seoTitle?: string;
  seoDescription?: string;
  canonicalUrl?: string;
  linkedProductIds?: string[];
  featured?: boolean;
}

export interface ProductBundleComponent {
  productId: string;
  quantity: number;
}

export interface ProductBundle {
  id: string;
  code: string;
  name: string;
  description: string;
  imageUrl: string;
  bundlePrice: number; // integer Toman
  components: ProductBundleComponent[];
  active: boolean;
  updatedAtJalali: string;
}

export type DamageInspectionStatus = 'reported' | 'inspecting' | 'resolved';
export type DamageDisposition =
  | 'pending'
  | 'repair'
  | 'discount_outlet'
  | 'return_supplier'
  | 'write_off';

export interface QualityDamageRecord {
  id: string;
  code: string;
  productId: string;
  productName: string;
  sku: string;
  warehouseId: string;
  warehouseName: string;
  quantity: number;
  reason: string;
  category: 'shipping_damage' | 'packaging_incomplete' | 'manufacturing_defect' | 'customer_return';
  photoUrl: string;
  status: DamageInspectionStatus;
  disposition: DamageDisposition;
  reportedBy: string;
  reportedAtJalali: string;
  notes?: string;
}

export interface ProductRevisionSnapshot {
  name: string;
  sku: string;
  status: ProductStatus;
  retailStandardPrice: number;
  promotionalPrice: number | null;
  description: string;
  imageUrl: string;
  attributesCount: number;
}

export interface ProductRevision {
  id: string;
  productId: string;
  versionNumber: number;
  changedAtJalali: string;
  changedBy: string;
  changeSummary: string;
  snapshot: ProductRevisionSnapshot;
}

export type OperationalTaskStatus = 'open' | 'in_progress' | 'done';
export type OperationalTaskPriority = 'high' | 'medium' | 'low';
export type OperationalTaskDocType =
  | 'sales_invoice'
  | 'purchase_invoice'
  | 'product'
  | 'warehouse'
  | 'anomaly'
  | 'quality_damage'
  | 'b2b_lead'
  | 'sales_return';

export interface OperationalTaskSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface OperationalTaskComment {
  id: string;
  author: string;
  dateJalali: string;
  text: string;
}

export interface OperationalTask {
  id: string;
  code: string;
  title: string;
  description: string;
  assigneeId: string;
  assigneeName: string;
  dueDateJalali: string;
  priority: OperationalTaskPriority;
  status: OperationalTaskStatus;
  linkedDocType: OperationalTaskDocType;
  linkedDocId: string;
  linkedDocLabel: string;
  linkedRoute: string;
  createdBy: string;
  createdAtJalali: string;
  sourceRuleId?: string;
  category?: 'sales' | 'inventory' | 'finance' | 'content' | 'general';
  estimatedMinutes?: number;
  subtasks?: OperationalTaskSubtask[];
  comments?: OperationalTaskComment[];
}

export type AutomationTriggerType =
  | 'low_stock_below_threshold'
  | 'invoice_overdue'
  | 'stock_transfer_completed'
  | 'anomaly_detected';

export interface AutomationRule {
  id: string;
  name: string;
  description: string;
  triggerType: AutomationTriggerType;
  conditionSummary: string;
  actionSummary: string;
  thresholdValue?: number;
  defaultAssigneeId: string;
  defaultAssigneeName: string;
  enabled: boolean;
  runsCount: number;
  lastRunJalali?: string;
}

/* ==================== Phase 7: Payroll, KPI Commissions & Petty Cash ==================== */

export type PayrollStatus = 'draft' | 'approved' | 'paid';

export interface PayrollRecord {
  id: string;
  staffId: string;
  staffName: string;
  roleTitle: string;
  department: string;
  periodLabel: string;
  baseSalary: number;
  overtimeAmount: number;
  bonusAmount: number;
  commissionAmount: number;
  insuranceDeduction: number;
  advanceDeduction: number;
  otherDeductions: number;
  netPayable: number;
  status: PayrollStatus;
  paidAtJalali?: string;
  paidAccountId?: string;
  paidAccountName?: string;
  referenceCode?: string;
  note?: string;
}

export interface SalesTargetRule {
  id: string;
  staffId: string;
  staffName: string;
  channelScope: 'all' | 'retail' | 'wholesale';
  periodLabel: string;
  monthlyTargetToman: number;
  baseCommissionPercent: number;
  acceleratorPercent: number;
  acceleratorThresholdPercent: number;
  active: boolean;
}

export type PettyCashEntryType = 'advance' | 'petty_cash_imprest' | 'expense_voucher';
export type PettyCashStatus = 'open' | 'settled' | 'deducted_from_payroll';

export interface PettyCashEntry {
  id: string;
  code: string;
  staffId: string;
  staffName: string;
  entryType: PettyCashEntryType;
  title: string;
  amount: number;
  dateJalali: string;
  accountId: string;
  accountName: string;
  costCenterId?: string;
  costCenterName?: string;
  status: PettyCashStatus;
  settledAtJalali?: string;
  receiptRef?: string;
  note?: string;
}

/* ==================== Phase 7: Multi-Channel Content Studio ==================== */

export type ContentChannel =
  | 'instagram_post'
  | 'instagram_reel'
  | 'instagram_story'
  | 'telegram'
  | 'eitaa'
  | 'website_blog';

export type ContentStage = 'idea' | 'drafting' | 'review' | 'scheduled' | 'published';

export interface ContentStudioItem {
  id: string;
  code: string;
  title: string;
  channel: ContentChannel;
  stage: ContentStage;
  scheduledDateJalali: string;
  ownerName: string;
  linkedProductId?: string | null;
  linkedBundleId?: string | null;
  mediaUrl: string;
  aspectRatio: '1:1' | '9:16' | '16:9';
  caption: string;
  hashtags: string[];
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  targetSlug: string;
  clicksCount: number;
  attributedOrdersCount: number;
  attributedRevenueToman: number;
  notes?: string;
}

/* ==================== Phase 7: Partner & Sales Dedicated Catalogs ==================== */

export type CatalogAccessMode = 'public_link' | 'password_protected' | 'partner_only';

export interface PartnerCatalog {
  id: string;
  code: string;
  name: string;
  slug: string;
  description: string;
  priceListId: string;
  priceListName: string;
  accessMode: CatalogAccessMode;
  accessCode?: string;
  productIds: string[];
  categoryIds: string[];
  showPrices: boolean;
  showStockCount: boolean;
  showWholesaleTiers: boolean;
  active: boolean;
  assignedPartnersCount: number;
  viewsCount: number;
  updatedAtJalali: string;
}

/* ==================== Phase 8: Cost Centers, Consignment & B2B Restock ==================== */

export type CostCenterChannelType =
  | 'production'
  | 'retail_store'
  | 'online_sales'
  | 'wholesale_b2b'
  | 'marketing'
  | 'overhead';

export interface CostCenter {
  id: string;
  code: string;
  name: string;
  channelType: CostCenterChannelType;
  monthlyBudgetToman: number;
  managerName: string;
  description: string;
  active: boolean;
}

export type ConsignmentStatus = 'active' | 'partially_settled' | 'closed';

export interface ConsignmentLineItem {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  imageUrl: string;
  deliveredQty: number;
  soldQty: number;
  returnedQty: number;
  settledQty: number;
  unitWholesalePrice: number;
}

export interface ConsignmentPlacement {
  id: string;
  code: string;
  partnerId: string;
  partnerName: string;
  warehouseId: string;
  warehouseName: string;
  placedDateJalali: string;
  lastReportDateJalali: string;
  commissionPercent: number;
  status: ConsignmentStatus;
  items: ConsignmentLineItem[];
  settledInvoiceIds: string[];
  notes?: string;
}

export interface PartnerRestockCadence {
  id: string;
  partnerId: string;
  partnerName: string;
  productId: string;
  productName: string;
  sku: string;
  imageUrl: string;
  averageCycleDays: number;
  lastOrderDateJalali: string;
  typicalQty: number;
  unitPriceToman: number;
  salesRepId: string;
  salesRepName: string;
}

/* ==================== B2B Self-Service Order Sheet Portal ==================== */

export interface B2BPortalLink {
  id: string;
  token: string;
  partnerId: string;
  partnerName: string;
  priceListId: string;
  priceListName: string;
  warehouseId: string;
  warehouseName: string;
  minOrderAmountToman: number;
  active: boolean;
  createdAtJalali: string;
  expiresAtJalali: string;
  lastVisitJalali: string;
  ordersSubmittedCount: number;
  note?: string;
}

export interface B2BPreOrderLine {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  retailReferencePrice: number;
  lineTotal: number;
  pricingSourceLabel: string;
}

export type B2BPreOrderStatus = 'pending_approval' | 'approved_invoiced' | 'rejected';

export interface B2BPreOrder {
  id: string;
  orderCode: string;
  portalLinkId: string;
  partnerId: string;
  partnerName: string;
  priceListId: string;
  priceListName: string;
  warehouseId: string;
  warehouseName: string;
  submittedDateJalali: string;
  requestedDeliveryJalali: string;
  status: B2BPreOrderStatus;
  items: B2BPreOrderLine[];
  totalAmount: number;
  partnerNote?: string;
  adminNote?: string;
  convertedInvoiceId?: string;
  convertedInvoiceNumber?: string;
}

/* ==================== B2B Sales Pipeline & Sales Returns ==================== */

export type B2BPipelineStage =
  | 'initial_contact'
  | 'catalog_sent'
  | 'sample_sent'
  | 'first_wholesale_order';

export interface B2BLeadNote {
  id: string;
  dateJalali: string;
  author: string;
  text: string;
}

export interface B2BPipelineLead {
  id: string;
  code: string;
  storeName: string;
  storeType: 'کتاب‌فروشی' | 'فروشگاه اسباب‌بازی' | 'مهدکودک / خانه بازی' | 'فروشگاه هدیه و تحریر';
  contactPerson: string;
  phone: string;
  city: string;
  stage: B2BPipelineStage;
  estimatedMonthlyOrderToman: number;
  assignedRepId: string;
  assignedRepName: string;
  nextFollowUpJalali: string;
  createdAtJalali: string;
  lastContactJalali: string;
  sampleItemsSummary?: string;
  priceListInterest?: string;
  convertedPartyId?: string;
  notes: B2BLeadNote[];
}

export type SalesReturnCondition = 'healthy' | 'damaged';

export interface SalesReturnItem {
  id: string;
  invoiceLineId: string;
  productId: string;
  sku: string;
  productName: string;
  imageUrl: string;
  warehouseId: string;
  quantity: number;
  unitNetPrice: number; // effective net unit price after line discount
  lineCreditTotal: number;
  condition: SalesReturnCondition;
  reason: string;
  quarantineRecordCode?: string;
}

export interface SalesReturn {
  id: string;
  returnNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  partyId: string;
  partyName: string;
  warehouseId: string;
  warehouseName: string;
  returnDateJalali: string;
  items: SalesReturnItem[];
  totalCreditToman: number;
  healthyUnitsCount: number;
  damagedUnitsCount: number;
  createdBy: string;
  note?: string;
}








