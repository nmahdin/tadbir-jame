export type OperationalShell = 'workspace' | 'organization' | 'platform';

export type DensityMode = 'simple' | 'balanced' | 'professional';

export type ScopeType = 'personal' | 'organization' | 'workspace' | 'platform';

export type PermissionScope = 'platform' | 'organization' | 'workspace';

export type BillingOwnerType = 'personal' | 'organization';

export type BillingPeriod = 'monthly' | 'quarterly' | 'annual';

export type SubscriptionStatus =
  | 'active'
  | 'grace_period'
  | 'expired'
  | 'free'
  | 'scheduled_downgrade';

export type ModuleCategory = 'shared' | 'specialized';

export type ModuleLifecycleState =
  | 'activated'
  | 'entitled'
  | 'registered'
  | 'not_entitled'
  | 'not_available'
  | 'permission_denied';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  avatarInitials: string;
  jobTitle: string;
  locale: 'fa-IR' | 'en-US';
  timezone: string;
  mfaEnabled: boolean;
  emailVerified: boolean;
  createdAtJalali: string;
  lastLoginAtJalali: string;
  platformPermissions: string[];
}

export interface UserSession {
  id: string;
  device: string;
  ipAddress: string;
  location: string;
  lastActiveJalali: string;
  isCurrent: boolean;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: 'active' | 'suspended' | 'pending_review';
  memberCount: number;
  workspaceCount: number;
  myRoleKey: string;
  myRoleTitle: string;
  myPermissions: string[];
  subscriptionPlanName: string;
  subscriptionStatus: SubscriptionStatus;
  createdAtJalali: string;
}

export interface OrganizationMember {
  id: string;
  userId: string;
  organizationId: string;
  fullName: string;
  email: string;
  roleKey: string;
  roleTitle: string;
  isOwner: boolean;
  status: 'active' | 'suspended' | 'revoked';
  joinedAtJalali: string;
  lastActiveJalali: string;
  workspaceCount: number;
}

export interface OrganizationInvitation {
  id: string;
  organizationId: string;
  email: string;
  roleKey: string;
  roleTitle: string;
  invitedByName: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  sentAtJalali: string;
  expiresAtJalali: string;
  tokenPreview: string;
}

export interface RoleDefinition {
  id: string;
  key: string;
  title: string;
  description: string;
  scope: PermissionScope;
  isBuiltIn: boolean;
  assignedCount: number;
  permissions: string[];
}

export interface PermissionDescriptor {
  key: string;
  label: string;
  group: string;
  scope: PermissionScope;
  description: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description: string;
  ownerType: BillingOwnerType;
  ownerId: string;
  ownerName: string;
  status: 'active' | 'archived' | 'read_only_over_quota';
  memberCount: number;
  activeProjectsCount: number | null;
  storageUsedMb: number | null;
  iconKey: string;
  myWorkspaceRoleTitle: string;
  myWorkspacePermissions: string[];
  activatedModuleKeys: string[];
  entitledModuleKeys: string[];
  createdAtJalali: string;
  lastActivityJalali: string;
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  workspaceId: string;
  fullName: string;
  email: string;
  organizationRoleTitle?: string;
  workspaceRoleKey: string;
  workspaceRoleTitle: string;
  status: 'active' | 'suspended';
  addedAtJalali: string;
}

export interface RegisteredModule {
  key: string;
  titleFa: string;
  titleEn: string;
  category: ModuleCategory;
  summary: string;
  routeSlug: string;
  requiredPermission: string;
  backendActivationSupported: boolean;
}

export interface ResourceQuotaMetric {
  key: 'workspaces' | 'members' | 'active_projects' | 'storage_mb';
  label: string;
  unit: string;
  used: number | null;
  limit: number;
}

export interface PlanPeriodPrice {
  period: BillingPeriod;
  periodLabel: string;
  durationMonths: number;
  priceToman: number;
  published: boolean;
}

export interface PlanCatalogItem {
  id: string;
  code: string;
  name: string;
  targetOwner: BillingOwnerType;
  tier: 'free' | 'growth' | 'business' | 'enterprise';
  versionNumber: number;
  versionStatus: 'draft' | 'published' | 'archived';
  summary: string;
  limits: {
    workspaces: number;
    members: number;
    activeProjects: number;
    storageMb: number;
  };
  entitledModuleKeys: string[];
  prices: PlanPeriodPrice[];
  availableForPurchase: boolean;
  unavailableReason?: string;
}

export interface SubscriptionRecord {
  id: string;
  ownerType: BillingOwnerType;
  ownerId: string;
  ownerName: string;
  planCode: string;
  planName: string;
  planTier: 'free' | 'growth' | 'business' | 'enterprise';
  period: BillingPeriod | 'none';
  status: SubscriptionStatus;
  startsAtJalali: string;
  endsAtJalali: string | null;
  graceEndsAtJalali: string | null;
  graceDaysRemaining: number | null;
  manualRenewalEligible: boolean;
  earlyRenewalAvailable: boolean;
  scheduledDowngradePlanName: string | null;
  scheduledDowngradeEffectiveJalali: string | null;
  isOverQuota: boolean;
  overQuotaMetrics: string[];
}

export interface QuoteRecord {
  id: string;
  quoteNumber: string;
  ownerType: BillingOwnerType;
  ownerId: string;
  ownerName: string;
  planCode: string;
  planName: string;
  period: BillingPeriod;
  actionType: 'new_purchase' | 'manual_renewal' | 'immediate_upgrade';
  promotionCode: string | null;
  subtotalToman: number;
  discountToman: number;
  taxRatePercent: number;
  taxToman: number;
  finalAmountToman: number;
  status: 'active' | 'converted' | 'expired';
  expiresAtIso: string;
  expiresAtLabel: string;
  serverCalculated: boolean;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  quoteId: string;
  ownerType: BillingOwnerType;
  ownerId: string;
  ownerName: string;
  planName: string;
  period: BillingPeriod;
  actionType: 'new_purchase' | 'manual_renewal' | 'immediate_upgrade';
  subtotalToman: number;
  discountToman: number;
  taxToman: number;
  finalAmountToman: number;
  status: 'pending_review' | 'ready_for_payment' | 'paid' | 'cancelled' | 'expired';
  reviewExpiresAtIso: string;
  reviewExpiresAtLabel: string;
  createdAtJalali: string;
  canCancel: boolean;
  paymentInitiationEndpoint: string;
}

export interface PaymentAttempt {
  id: string;
  referenceCode: string;
  orderId: string;
  orderNumber: string;
  ownerName: string;
  amountToman: number;
  gatewayMode: 'sandbox';
  status: 'initiated' | 'pending' | 'verified_success' | 'failed' | 'unknown';
  backendVerified: boolean;
  providerRedirectUrl: string | null;
  createdAtJalali: string;
  verifiedAtJalali: string | null;
  failureReason?: string;
  retryAllowed: boolean;
}

export interface FinancialDocument {
  id: string;
  documentNumber: string;
  documentType: 'invoice' | 'receipt';
  orderNumber: string;
  subscriptionRef: string;
  ownerType: BillingOwnerType;
  ownerId: string;
  ownerName: string;
  issuedAtJalali: string;
  subtotalToman: number;
  discountToman: number;
  taxToman: number;
  finalAmountToman: number;
  status: 'issued' | 'pending_reconciliation' | 'void';
  renderFormat: 'rtl_snapshot';
  sellerInfo: {
    legalName: string;
    taxId: string;
    address: string;
  };
  lineItems: Array<{
    title: string;
    periodLabel: string;
    quantity: number;
    unitPriceToman: number;
    totalToman: number;
  }>;
}

export interface CoreActionRequest {
  id: string;
  code: string;
  sourceModule: string;
  title: string;
  summary: string;
  ownerScope: ScopeType;
  ownerId: string;
  priority: 'high' | 'normal';
  status: 'pending' | 'resolved';
  createdAtJalali: string;
  targetRoute: string;
}

export interface SystemMessage {
  id: string;
  code: string;
  title: string;
  body: string;
  severity: 'info' | 'warning' | 'critical';
  recipientScope: 'all_users' | 'org_admins' | 'billing_owners';
  status: 'draft' | 'published';
  requiresAcknowledgment: boolean;
  publishedAtJalali: string | null;
  readAtJalali: string | null;
  acknowledgedAtJalali: string | null;
  readCount?: number;
  acknowledgedCount?: number;
  targetRecipientCount?: number;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  requesterName: string;
  requesterEmail: string;
  organizationName: string | null;
  category: 'billing' | 'access' | 'technical' | 'workspace';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  createdAtJalali: string;
  updatedAtJalali: string;
  messages: Array<{
    id: string;
    authorName: string;
    authorRole: 'customer' | 'support_agent' | 'support_manager';
    isStaffOnlyNote: boolean;
    body: string;
    createdAtJalali: string;
  }>;
}

export interface TaxRule {
  id: string;
  code: string;
  title: string;
  ratePercent: number;
  isActive: boolean;
  effectiveFromJalali: string;
}

export interface PromotionCode {
  id: string;
  code: string;
  title: string;
  discountType: 'percent' | 'fixed_toman';
  discountValue: number;
  applicableOwner: 'all' | BillingOwnerType;
  maxRedemptions: number;
  redeemedCount: number;
  isActive: boolean;
  expiresAtJalali: string;
}

export interface ReconciliationFinding {
  id: string;
  code: string;
  orderNumber: string;
  paymentReference: string;
  discrepancyType: 'missing_receipt' | 'pending_settlement' | 'amount_mismatch';
  severity: 'warning' | 'critical';
  status: 'open' | 'under_review' | 'resolved';
  detectedAtJalali: string;
  summary: string;
}

export interface SecurityEventItem {
  id: string;
  eventType: 'mfa_policy_check' | 'step_up_required' | 'session_revoked' | 'unauthorized_attempt';
  actorEmail: string;
  scope: string;
  ipAddress: string;
  createdAtJalali: string;
  outcome: 'allowed' | 'blocked' | 'challenged';
}

export interface OpsHealthService {
  id: string;
  name: string;
  status: 'healthy' | 'degraded' | 'unknown';
  detail: string;
  checkedAtJalali: string;
}

export interface OpsIncident {
  id: string;
  code: string;
  title: string;
  severity: 'minor' | 'major' | 'critical';
  status: 'investigating' | 'monitoring' | 'resolved';
  startedAtJalali: string;
}

export interface OpsMaintenanceWindow {
  id: string;
  title: string;
  scheduledWindowJalali: string;
  status: 'scheduled' | 'completed';
  impact: string;
}

export interface OpsBackupRecord {
  id: string;
  backupCode: string;
  createdAtJalali: string;
  sizeLabel: string;
  verificationStatus: 'verified' | 'pending_verification';
  restorePreflightStatus: 'ready' | 'requires_backend_approval';
}

export interface SavedTableView {
  id: string;
  tableId: string;
  workspaceId?: string;
  ownerUserId?: string;
  organizationId?: string | null;
  operationalScope?: OperationalShell;
  name: string;
  visibility: 'personal' | 'team' | 'workspace_default';
  visibleColumnIds: string[];
  columnOrder: string[];
  sortKey: string | null;
  sortDir: 'asc' | 'desc';
  groupByKey: string | null;
  pageSize?: number;
  density?: DensityMode;
}

export interface ApiDependencyRecord {
  id: string;
  domain: string;
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  endpoint: string;
  purpose: string;
  status: 'unavailable_in_sandbox' | 'connected';
}

export interface ApiActionResult<T = unknown> {
  ok: boolean;
  code: 'OK' | 'BACKEND_UNAVAILABLE' | 'VALIDATION_ERROR' | 'FORBIDDEN' | 'CONFLICT' | 'QUOTA_EXCEEDED';
  message: string;
  endpoint?: string;
  method?: string;
  data?: T;
}

export interface PlatformUserRecord {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  jobTitle?: string;
  roleLabel?: string;
  status: 'active' | 'suspended';
  mfaEnabled: boolean;
  organizationsCount: number;
  personalPlan: string;
  lastLoginJalali: string;
  createdAtJalali?: string;
}

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  defaultLocale: 'fa-IR' | 'en-US';
  defaultTimezone: string;
  allowSelfSignup: boolean;
  requireEmailVerification: boolean;
  defaultPersonalPlanCode: string;
  requireAdminMfa: boolean;
  stepUpSessionMinutes: number;
  sessionIdleTimeoutMinutes: number;
  defaultVatPercent: number;
  invoicePrefix: string;
  maintenanceModeEnabled: boolean;
  maintenanceMessage: string;
}

export type PlatformSystemPageCategory = 'public' | 'auth' | 'legal' | 'status' | 'help';
export type PlatformSystemPageStatus = 'published' | 'draft' | 'archived';

export interface PlatformSystemPage {
  id: string;
  title: string;
  slug: string;
  routePath: string;
  category: PlatformSystemPageCategory;
  status: PlatformSystemPageStatus;
  seoTitle: string;
  seoDescription: string;
  heroHeadline: string;
  heroSubheadline: string;
  bodyContent: string;
  showAnnouncementBar: boolean;
  showPricingWidget: boolean;
  showFaqSection: boolean;
  showSupportCta: boolean;
  updatedAtJalali: string;
  updatedBy: string;
}

export type PlatformCmsContentType =
  | 'article'
  | 'guide'
  | 'faq'
  | 'release_note'
  | 'announcement';
export type PlatformCmsContentStatus = 'published' | 'draft' | 'scheduled';
export type PlatformCmsAudience = 'all' | 'organizations' | 'personal' | 'admins';

export interface PlatformCmsItem {
  id: string;
  title: string;
  slug: string;
  contentType: PlatformCmsContentType;
  status: PlatformCmsContentStatus;
  audience: PlatformCmsAudience;
  summary: string;
  body: string;
  featured: boolean;
  publishedAtJalali: string;
  updatedAtJalali: string;
  authorName: string;
  viewsCount: number;
}

export interface PlatformPagesGlobalConfig {
  siteTagline: string;
  brandPrimaryLabel: string;
  footerCopyrightText: string;
  headerAnnouncementEnabled: boolean;
  headerAnnouncementText: string;
  headerAnnouncementLink: string;
  showPublicStatusLink: boolean;
  showPricingInPublicNav: boolean;
  enableHelpCenterSearch: boolean;
  defaultSeoTitleSuffix: string;
  defaultOgDescription: string;
  supportPortalUrl: string;
}

export type PlatformModuleStatus = 'active' | 'maintenance' | 'disabled';

export interface PlatformModuleGovernanceRecord {
  moduleKey: string;
  status: PlatformModuleStatus;
  isBeta: boolean;
  defaultEnabledForNewWorkspaces: boolean;
  minPlanTier: 'free' | 'starter' | 'growth' | 'enterprise';
  maxStorageMbPerWorkspace: number;
  rateLimitPerMinute: number;
  usedStorageMb: number;
  monthlyApiCalls: number;
  cpuQuotaPercent: number;
  memoryUsageMb: number;
  maintenanceMessage: string;
  updatedAtJalali: string;
  updatedBy: string;
}

export interface PlatformModulesGlobalConfig {
  autoEnableCoreModules: boolean;
  enforceResourceQuotas: boolean;
  allowBetaOptIn: boolean;
  globalRateLimitPerMinute: number;
  alertThresholdPercent: number;
  defaultMaxStorageMbPerWorkspace: number;
}



