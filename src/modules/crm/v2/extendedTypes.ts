/* ==================== TADBIR Comprehensive — CRM Extended Domain Types (Complete Feature Suite) ==================== */
import type { CRMEntityType } from '../types';
import type { CRMServiceCasePriority, CRMServiceCaseType } from './types';

/* ==================== 1. Products & Pricebooks ==================== */

export type CRMProductBillingCycle = 'one_time' | 'monthly' | 'quarterly' | 'annual';

export interface CRMProduct {
  id: string;
  workspaceId: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  basePriceToman: number;
  defaultTaxPercent: number;
  billingCycle: CRMProductBillingCycle;
  active: boolean;
  description: string;
  createdAt: string;
}

export interface CRMPricebook {
  id: string;
  workspaceId: string;
  name: string;
  tierLabel: string;
  defaultDiscountPercent: number;
  active: boolean;
  validUntil: string | null;
  productOverrides: Array<{
    productId: string;
    customPriceToman: number;
  }>;
  createdAt: string;
}

/* ==================== 2. Sales Orders & Customer Contracts ==================== */

export type CRMSalesOrderStatus =
  | 'draft'
  | 'confirmed'
  | 'in_fulfillment'
  | 'delivered'
  | 'cancelled';

export interface CRMSalesOrderItem {
  id: string;
  productId: string | null;
  description: string;
  quantity: number;
  unit: string;
  unitPriceToman: number;
  discountToman: number;
  taxToman: number;
  lineTotalToman: number;
}

export interface CRMSalesOrder {
  id: string;
  workspaceId: string;
  orderNumber: string;
  proposalId: string | null;
  opportunityId: string | null;
  contactId: string | null;
  companyId: string | null;
  customerPartyReference: string;
  status: CRMSalesOrderStatus;
  orderDate: string;
  expectedDeliveryDate: string | null;
  subtotalToman: number;
  discountToman: number;
  taxToman: number;
  totalToman: number;
  items: CRMSalesOrderItem[];
  financeInvoiceRequestId: string | null;
  notes: string;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export type CRMContractStatus =
  | 'draft'
  | 'pending_signature'
  | 'active'
  | 'expiring_soon'
  | 'renewed'
  | 'terminated'
  | 'expired';

export interface CRMCustomerContract {
  id: string;
  workspaceId: string;
  contractNumber: string;
  title: string;
  companyId: string | null;
  contactId: string | null;
  opportunityId: string | null;
  proposalId: string | null;
  orderId: string | null;
  status: CRMContractStatus;
  startDate: string;
  endDate: string;
  autoRemindDaysBefore: number;
  contractValueToman: number;
  renewalCount: number;
  parentContractId: string | null;
  signedByCustomerName: string | null;
  signedAt: string | null;
  termsSummary: string;
  terminationReason: string | null;
  ownerUserId: string;
  ownerName: string;
  createdAt: string;
  updatedAt: string;
}

/* ==================== 3. Marketing: Landing Pages, Bulk Dispatches & Customer Journeys ==================== */

export type CRMLandingPageStatus = 'draft' | 'published' | 'archived';

export interface CRMLandingPage {
  id: string;
  workspaceId: string;
  slug: string;
  title: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  linkedCampaignId: string | null;
  linkedFormId: string | null;
  defaultLeadSourceId: string | null;
  status: CRMLandingPageStatus;
  viewsCount: number;
  conversionsCount: number;
  collectCompany: boolean;
  collectPhone: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CRMBulkDispatchChannel = 'email' | 'sms' | 'in_app_message';

export interface CRMBulkDispatchRecord {
  id: string;
  workspaceId: string;
  title: string;
  campaignId: string | null;
  segmentId: string;
  templateId: string | null;
  channel: CRMBulkDispatchChannel;
  subject: string;
  bodySnapshot: string;
  targetedCount: number;
  eligibleCount: number;
  skippedOptOutCount: number;
  status: 'queued' | 'completed_simulated';
  executedByName: string;
  executedAt: string;
}

export type CRMJourneyStepKind =
  | 'entry_trigger'
  | 'wait_days'
  | 'send_template'
  | 'create_activity'
  | 'score_check'
  | 'lifecycle_upgrade';

export interface CRMCustomerJourneyStep {
  id: string;
  order: number;
  kind: CRMJourneyStepKind;
  title: string;
  configSummary: string;
  waitDays?: number;
  templateId?: string | null;
}

export interface CRMCustomerJourney {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  entryTriggerLabel: string;
  linkedCampaignId: string | null;
  status: 'draft' | 'active' | 'paused';
  steps: CRMCustomerJourneyStep[];
  enrolledContactsCount: number;
  completedContactsCount: number;
  convertedDealsCount: number;
  createdAt: string;
  updatedAt: string;
}

/* ==================== 4. Service Cases: SLA Policies, Knowledge Base & CSAT/NPS ==================== */

export interface CRMSlaPolicy {
  id: string;
  workspaceId: string;
  name: string;
  priority: CRMServiceCasePriority;
  firstResponseTargetHours: number;
  resolutionTargetHours: number;
  autoEscalateOnBreach: boolean;
  escalateToUserId: string | null;
  active: boolean;
  updatedAt: string;
}

export interface CRMKnowledgeArticle {
  id: string;
  workspaceId: string;
  code: string;
  title: string;
  category: 'onboarding' | 'technical' | 'billing' | 'faq';
  summary: string;
  content: string;
  tags: string[];
  relatedCaseTypes: CRMServiceCaseType[];
  published: boolean;
  helpfulCount: number;
  usedInCasesCount: number;
  authorName: string;
  updatedAt: string;
}

export interface CRMCaseSatisfactionFeedback {
  id: string;
  workspaceId: string;
  caseId: string;
  contactId: string | null;
  csatScore: number; // 1..5
  npsScore: number; // 0..10
  comment: string;
  submittedAt: string;
}

/* ==================== 5. Attachments, Call Center / Softphone & Messenger Threads ==================== */

export type CRMAttachmentEntityType =
  | CRMEntityType
  | 'proposal'
  | 'order'
  | 'contract'
  | 'service_case'
  | 'note';

export interface CRMAttachment {
  id: string;
  workspaceId: string;
  entityType: CRMAttachmentEntityType;
  entityId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string | null; // safe inline preview/download for small local files
  note: string;
  uploadedByUserId: string;
  uploadedByName: string;
  uploadedAt: string;
}

export type CRMMessengerChannel = 'whatsapp' | 'telegram' | 'webchat';

export interface CRMMessengerMessage {
  id: string;
  threadId: string;
  sender: 'customer' | 'agent' | 'system';
  senderName: string;
  body: string;
  sentAt: string;
}

export interface CRMMessengerThread {
  id: string;
  workspaceId: string;
  channel: CRMMessengerChannel;
  contactId: string | null;
  contactName: string;
  handleOrPhone: string;
  status: 'open' | 'waiting_customer' | 'resolved';
  assignedUserId: string | null;
  assignedUserName: string | null;
  lastMessageAt: string;
  messages: CRMMessengerMessage[];
}

/* ==================== 6. Automation Rules, Reminders, Notifications, Webhooks, Queue & API Keys ==================== */

export type CRMAutomationTriggerEvent =
  | 'lead_created'
  | 'lead_qualified'
  | 'opportunity_stage_changed'
  | 'opportunity_won'
  | 'proposal_accepted'
  | 'service_case_created'
  | 'service_case_sla_breached'
  | 'contract_expiring';

export type CRMAutomationActionType =
  | 'create_follow_up_activity'
  | 'create_reminder'
  | 'send_internal_notification'
  | 'queue_template_message'
  | 'fire_webhook'
  | 'escalate_priority';

export interface CRMAutomationRule {
  id: string;
  workspaceId: string;
  name: string;
  active: boolean;
  triggerEvent: CRMAutomationTriggerEvent;
  conditionField: 'none' | 'priority_high_urgent' | 'expected_value_over_50m' | 'source_form_or_landing';
  actionType: CRMAutomationActionType;
  actionSummary: string;
  templateId: string | null;
  executionCount: number;
  lastExecutedAt: string | null;
  createdAt: string;
}

export interface CRMAutomationRunLog {
  id: string;
  workspaceId: string;
  ruleId: string;
  ruleName: string;
  triggerEvent: CRMAutomationTriggerEvent;
  entityRef: string;
  outcome: 'executed' | 'skipped_condition';
  detail: string;
  executedAt: string;
}

export interface CRMReminder {
  id: string;
  workspaceId: string;
  title: string;
  entityType: CRMEntityType | 'service_case' | 'contract' | 'activity';
  entityId: string;
  dueAt: string; // YYYY-MM-DD HH:mm
  channel: 'in_app' | 'email_sim' | 'sms_sim';
  assignedUserId: string;
  assignedUserName: string;
  status: 'pending' | 'completed' | 'snoozed';
  createdAt: string;
}

export interface CRMSystemNotification {
  id: string;
  workspaceId: string;
  severity: 'info' | 'warning' | 'danger' | 'success';
  category: 'automation' | 'sla' | 'contract' | 'reminder' | 'webhook';
  title: string;
  message: string;
  relatedPath: string;
  read: boolean;
  createdAt: string;
}

export interface CRMWebhookEndpoint {
  id: string;
  workspaceId: string;
  name: string;
  targetUrl: string;
  secretHint: string;
  subscribedEvents: CRMAutomationTriggerEvent[];
  active: boolean;
  lastStatusCode: number | null;
  lastTriggeredAt: string | null;
  createdAt: string;
}

export interface CRMMessageQueueItem {
  id: string;
  workspaceId: string;
  channel: 'email' | 'sms' | 'webhook' | 'messenger';
  recipient: string;
  subjectOrEvent: string;
  payloadPreview: string;
  status: 'queued' | 'delivered_sim' | 'failed';
  attempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CRMApiScope = 'contacts:read' | 'contacts:write' | 'leads:write' | 'opportunities:read' | 'reports:read' | 'webhooks:manage';

export interface CRMApiKey {
  id: string;
  workspaceId: string;
  name: string;
  keyPrefix: string;
  maskedKey: string;
  scopes: CRMApiScope[];
  status: 'active' | 'revoked';
  lastUsedAt: string | null;
  createdByName: string;
  createdAt: string;
}

/* ==================== 7. Custom Reports, Share Links, Form Layouts & Templates ==================== */

export type CRMCustomReportSource =
  | 'contacts'
  | 'companies'
  | 'leads'
  | 'opportunities'
  | 'proposals'
  | 'orders'
  | 'contracts'
  | 'service_cases';

export interface CRMCustomReportDefinition {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  source: CRMCustomReportSource;
  selectedColumns: string[];
  statusFilter: string;
  groupByField: string | null;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CRMSharedReportLink {
  id: string;
  workspaceId: string;
  reportId: string | null;
  reportTitle: string;
  shareToken: string;
  shareUrl: string;
  accessScope: 'workspace_members' | 'readonly_link';
  expiresAt: string;
  active: boolean;
  createdByName: string;
  createdAt: string;
}

export interface CRMFormLayoutFieldConfig {
  fieldKey: string;
  label: string;
  sectionTitle: string;
  visible: boolean;
  required: boolean;
  order: number;
  width: 'full' | 'half';
}

export interface CRMFormLayoutConfig {
  id: string;
  workspaceId: string;
  entityType: CRMEntityType;
  columnsCount: 1 | 2;
  fields: CRMFormLayoutFieldConfig[];
  updatedAt: string;
}

export type CRMTemplateCategory = 'email' | 'sms' | 'proposal_document' | 'contract_document' | 'service_reply';

export interface CRMMessageTemplate {
  id: string;
  workspaceId: string;
  name: string;
  category: CRMTemplateCategory;
  subject: string;
  body: string;
  variables: string[];
  active: boolean;
  updatedAt: string;
}

/* ==================== Unified Extension Slice ==================== */

export interface CrmExtendedSlice {
  crmProducts: CRMProduct[];
  crmPricebooks: CRMPricebook[];
  crmSalesOrders: CRMSalesOrder[];
  crmCustomerContracts: CRMCustomerContract[];
  crmLandingPages: CRMLandingPage[];
  crmBulkDispatches: CRMBulkDispatchRecord[];
  crmCustomerJourneys: CRMCustomerJourney[];
  crmSlaPolicies: CRMSlaPolicy[];
  crmKnowledgeArticles: CRMKnowledgeArticle[];
  crmCaseFeedbacks: CRMCaseSatisfactionFeedback[];
  crmAttachments: CRMAttachment[];
  crmMessengerThreads: CRMMessengerThread[];
  crmAutomationRules: CRMAutomationRule[];
  crmAutomationLogs: CRMAutomationRunLog[];
  crmReminders: CRMReminder[];
  crmSystemNotifications: CRMSystemNotification[];
  crmWebhookEndpoints: CRMWebhookEndpoint[];
  crmMessageQueue: CRMMessageQueueItem[];
  crmApiKeys: CRMApiKey[];
  crmCustomReports: CRMCustomReportDefinition[];
  crmSharedReportLinks: CRMSharedReportLink[];
  crmFormLayouts: CRMFormLayoutConfig[];
  crmMessageTemplates: CRMMessageTemplate[];
}

/* ==================== Persian Dictionaries ==================== */

export const PRODUCT_BILLING_CYCLE_LABELS: Record<CRMProductBillingCycle, string> = {
  one_time: 'پرداخت یک‌باره',
  monthly: 'ماهانه',
  quarterly: 'فصلی',
  annual: 'سالانه',
};

export const SALES_ORDER_STATUS_META: Record<
  CRMSalesOrderStatus,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  draft: { label: 'پیش‌نویس سفارش', tone: 'neutral' },
  confirmed: { label: 'تأییدشده', tone: 'info' },
  in_fulfillment: { label: 'در حال تحویل / استقرار', tone: 'warning' },
  delivered: { label: 'تحویل کامل', tone: 'success' },
  cancelled: { label: 'لغوشده', tone: 'danger' },
};

export const CONTRACT_STATUS_META: Record<
  CRMCustomerContract['status'],
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  draft: { label: 'پیش‌نویس قرارداد', tone: 'neutral' },
  pending_signature: { label: 'در انتظار امضای مشتری', tone: 'warning' },
  active: { label: 'فعال', tone: 'success' },
  expiring_soon: { label: 'نزدیک به انقضا', tone: 'warning' },
  renewed: { label: 'تمدیدشده', tone: 'info' },
  terminated: { label: 'خاتمه‌یافته', tone: 'danger' },
  expired: { label: 'منقضی‌شده', tone: 'neutral' },
};

export const KB_CATEGORY_LABELS: Record<CRMKnowledgeArticle['category'], string> = {
  onboarding: 'راه‌اندازی و آموزش',
  technical: 'فنی و امنیت',
  billing: 'مالی و پیش‌فاکتور',
  faq: 'پرسش‌های پرتکرار',
};

export const AUTOMATION_TRIGGER_LABELS: Record<CRMAutomationTriggerEvent, string> = {
  lead_created: 'ثبت سرنخ جدید',
  lead_qualified: 'احراز صلاحیت سرنخ',
  opportunity_stage_changed: 'تغییر مرحله فرصت فروش',
  opportunity_won: 'برنده‌شدن معامله',
  proposal_accepted: 'پذیرش پیشنهاد فروش',
  service_case_created: 'ثبت پرونده خدمات مشتری',
  service_case_sla_breached: 'نقض مهلت SLA پرونده',
  contract_expiring: 'نزدیک‌شدن به انقضای قرارداد',
};

export const AUTOMATION_ACTION_LABELS: Record<CRMAutomationActionType, string> = {
  create_follow_up_activity: 'ایجاد خودکار فعالیت پیگیری',
  create_reminder: 'ثبت یادآور زمان‌بندی‌شده',
  send_internal_notification: 'ارسال اعلان سیستمی به کارشناس',
  queue_template_message: 'قراردادن پیام قالبی در صف ارسال',
  fire_webhook: 'فراخوانی وب‌هوک‌های فعال',
  escalate_priority: 'ارتقای اولویت / تشدید مورد',
};

export const TEMPLATE_CATEGORY_LABELS: Record<CRMTemplateCategory, string> = {
  email: 'قالب ایمیل',
  sms: 'قالب پیامک',
  proposal_document: 'سند پیشنهاد فروش',
  contract_document: 'متن قرارداد مشتری',
  service_reply: 'پاسخ استاندارد خدمات مشتری',
};

export const CUSTOM_REPORT_SOURCE_LABELS: Record<CRMCustomReportSource, string> = {
  contacts: 'مخاطبان',
  companies: 'شرکت‌ها و حساب‌ها',
  leads: 'سرنخ‌ها',
  opportunities: 'فرصت‌های فروش',
  proposals: 'پیشنهادهای فروش',
  orders: 'سفارش‌های فروش',
  contracts: 'قراردادهای مشتریان',
  service_cases: 'پرونده‌های خدمات و SLA',
};
