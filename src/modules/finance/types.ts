/* ==================== TADBIR Comprehensive — Unified Finance Domain Types ==================== */
/* Shared versioned localStorage repository slice (schemaVersion 6) */

export type FinanceAccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
export type NormalBalanceSide = 'debit' | 'credit';
export type FinanceEntityStatus = 'active' | 'inactive' | 'archived';

/* ---------- 1. Financial Parties (Section 7) ---------- */

export type FinancialPartyType =
  | 'customer'
  | 'supplier'
  | 'contractor'
  | 'employee_reimbursement'
  | 'other';

export type ExternalPartyReferenceType =
  | 'crm_contact'
  | 'crm_company'
  | 'procurement_supplier'
  | 'hrm_employee'
  | 'legacy_party';

export interface FinancialParty {
  id: string;
  workspaceId: string;
  partyType: FinancialPartyType;
  displayName: string;
  code: string;
  externalReferenceType?: ExternalPartyReferenceType | null;
  externalReferenceId?: string | null;
  status: FinanceEntityStatus;
  contactReference: string;
  phone?: string;
  email?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/* ---------- 2. Fiscal Years & Accounting Periods (Section 12) ---------- */

export type FiscalYearStatus = 'open' | 'closed';
export type AccountingPeriodStatus = 'open' | 'closing' | 'closed';

export interface FiscalYear {
  id: string;
  workspaceId: string;
  name: string;
  startsAt: string; // YYYY-MM-DD
  endsAt: string; // YYYY-MM-DD
  status: FiscalYearStatus;
  createdAt: string;
}

export interface AccountingPeriod {
  id: string;
  fiscalYearId: string;
  workspaceId: string;
  name: string;
  startsAt: string; // YYYY-MM-DD
  endsAt: string; // YYYY-MM-DD
  status: AccountingPeriodStatus;
  closedAt?: string | null;
  closedByUserId?: string | null;
  reopenedAt?: string | null;
  reopenedReason?: string | null;
}

/* ---------- 3. Chart of Accounts (Section 9) ---------- */

export interface FinanceAccount {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  accountType: FinanceAccountType;
  parentAccountId: string | null;
  normalBalance: NormalBalanceSide;
  postingAllowed: boolean;
  status: FinanceEntityStatus;
  description?: string;
  isSystemDefault?: boolean;
  createdAt: string;
  updatedAt: string;
}

/* ---------- 4. Double-Entry Journals (Sections 8, 10, 13, 39) ---------- */

export type JournalEntryStatus = 'draft' | 'posted' | 'reversed';

export type JournalSourceType =
  | 'manual'
  | 'opening_balance'
  | 'adjustment'
  | 'reversal'
  | 'sales_invoice'
  | 'customer_receipt'
  | 'sales_credit_note'
  | 'purchase_invoice'
  | 'supplier_payment'
  | 'supplier_credit_note'
  | 'treasury_transaction'
  | 'treasury_transfer'
  | 'income_record'
  | 'expense_record';

export interface JournalEntry {
  id: string;
  workspaceId: string;
  journalNumber: string;
  entryDate: string; // YYYY-MM-DD
  periodId: string;
  description: string;
  sourceType: JournalSourceType;
  sourceId: string | null;
  status: JournalEntryStatus;
  createdByUserId: string;
  createdByName: string;
  postedByUserId: string | null;
  postedByName?: string | null;
  postedAt: string | null;
  reversalOfEntryId: string | null;
  reversedByEntryId?: string | null;
  reversalReason?: string | null;
  createdAt: string;
}

export interface JournalLine {
  id: string;
  journalEntryId: string;
  workspaceId: string;
  accountId: string;
  debitToman: number; // Non-negative integer Toman
  creditToman: number; // Non-negative integer Toman
  description: string;
  financialPartyId: string | null;
  costCenterId: string | null;
  projectId: string | null;
  campaignId: string | null;
}

/* ---------- 5. Tax Rules & Numbering & Categories (Sections 33, 3) ---------- */

export type TaxAppliesTo = 'sales' | 'purchase' | 'both';

export interface TaxRule {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  ratePercent: number; // e.g., 9 or 10 (generic configurable)
  appliesTo: TaxAppliesTo;
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo: string | null;
  isExempt: boolean;
  exemptionReason?: string;
  status: FinanceEntityStatus;
  createdAt: string;
}

export interface FinanceCategory {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  kind: 'income' | 'expense';
  defaultAccountId: string;
  status: FinanceEntityStatus;
  description?: string;
}

export interface NumberingRule {
  id: string;
  workspaceId: string;
  entityKind:
    | 'journal'
    | 'sales_invoice'
    | 'purchase_invoice'
    | 'receipt'
    | 'payment'
    | 'transfer'
    | 'credit_note';
  prefix: string;
  nextSequence: number;
  padding: number;
}

/* ---------- 6. Cost Centers, Projects & Budgets (Sections 22–26) ---------- */

export interface FinanceCostCenter {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  parentCostCenterId: string | null;
  managerUserId: string | null;
  managerName: string;
  hrmDepartmentId?: string | null;
  description?: string;
  status: FinanceEntityStatus;
  legacyCostCenterId?: string | null;
  createdAt: string;
}

export interface FinanceProjectRef {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  costCenterId: string | null;
  status: 'active' | 'completed' | 'archived';
  managerName: string;
  estimatedCostToman: number;
  createdAt: string;
}

export type BudgetStatus = 'draft' | 'submitted' | 'approved' | 'revised' | 'archived';

export interface Budget {
  id: string;
  workspaceId: string;
  name: string;
  code: string;
  fiscalYearId: string;
  status: BudgetStatus;
  createdByUserId: string;
  approvedByUserId: string | null;
  approvedAt: string | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetLine {
  id: string;
  workspaceId: string;
  budgetId: string;
  categoryId: string;
  costCenterId: string | null;
  projectId: string | null;
  campaignId: string | null;
  periodId: string | null;
  plannedAmountToman: number;
  revisedAmountToman: number;
  notes?: string;
}

export type ProcurementCommitmentStatus =
  | 'planned_request'
  | 'committed_po'
  | 'partially_invoiced'
  | 'invoiced'
  | 'settled'
  | 'cancelled';

export interface ProcurementCommitment {
  id: string;
  workspaceId: string;
  sourceType: 'purchase_request' | 'purchase_order';
  sourceId: string;
  sourceCode: string;
  title: string;
  supplierPartyId: string | null;
  categoryId: string | null;
  costCenterId: string | null;
  projectId: string | null;
  campaignId: string | null;
  committedAmountToman: number;
  status: ProcurementCommitmentStatus;
  commitmentDate: string;
  linkedPurchaseInvoiceId?: string | null;
}

/* ---------- 7. Accounts Receivable (Sections 16–17) ---------- */

export type FinanceSalesInvoiceStatus =
  | 'draft'
  | 'issued'
  | 'partially_paid'
  | 'paid'
  | 'cancelled'
  | 'credited';

export interface TaxCalculationSnapshot {
  taxRuleId: string | null;
  taxRuleName: string;
  ratePercent: number;
  isExempt: boolean;
  taxAmountToman: number;
}

export interface FinanceSalesInvoiceLine {
  id: string;
  salesInvoiceId: string;
  description: string;
  quantity: number;
  unitPriceToman: number;
  discountToman: number;
  taxRuleId: string | null;
  taxRatePercent: number;
  taxAmountToman: number;
  lineTotalToman: number;
  revenueAccountId: string;
  costCenterId?: string | null;
  projectId?: string | null;
  campaignId?: string | null;
}

export interface FinanceSalesInvoice {
  id: string;
  workspaceId: string;
  invoiceNumber: string;
  financialPartyId: string;
  issueDate: string;
  dueDate: string;
  status: FinanceSalesInvoiceStatus;
  subtotalToman: number;
  discountToman: number;
  taxToman: number;
  totalToman: number;
  taxSnapshot: TaxCalculationSnapshot;
  lines: FinanceSalesInvoiceLine[];
  journalEntryId: string | null;
  projectId: string | null;
  campaignId: string | null;
  eventId?: string | null;
  crmOpportunityId?: string | null;
  legacyInvoiceId?: string | null;
  notes?: string;
  createdByUserId: string;
  issuedAt: string | null;
  createdAt: string;
}

export type SettlementRecordStatus = 'draft' | 'confirmed' | 'reversed';

export interface CustomerReceipt {
  id: string;
  workspaceId: string;
  receiptNumber: string;
  financialPartyId: string;
  treasuryAccountId: string;
  receiptDate: string;
  amountToman: number;
  methodLabel: string;
  referenceCode: string;
  status: SettlementRecordStatus;
  journalEntryId: string | null;
  treasuryTransactionId: string | null;
  notes?: string;
  createdByUserId: string;
  createdAt: string;
}

export interface ReceivableAllocation {
  id: string;
  workspaceId: string;
  receiptId: string;
  salesInvoiceId: string;
  amountToman: number;
  status: 'active' | 'reversed';
  reversedAt?: string | null;
  reversalReason?: string | null;
  createdAt: string;
}

export interface SalesCreditNote {
  id: string;
  workspaceId: string;
  creditNoteNumber: string;
  salesInvoiceId: string;
  financialPartyId: string;
  issueDate: string;
  amountToman: number;
  reason: string;
  status: 'draft' | 'issued' | 'reversed';
  journalEntryId: string | null;
  createdAt: string;
}

/* ---------- 8. Accounts Payable (Section 18 & 28) ---------- */

export type FinancePurchaseInvoiceStatus =
  | 'draft'
  | 'approved'
  | 'recognized'
  | 'partially_paid'
  | 'paid'
  | 'cancelled'
  | 'credited';

export interface FinancePurchaseInvoiceLine {
  id: string;
  purchaseInvoiceId: string;
  description: string;
  quantity: number;
  unitCostToman: number;
  discountToman: number;
  taxRuleId: string | null;
  taxRatePercent: number;
  taxAmountToman: number;
  lineTotalToman: number;
  expenseOrAssetAccountId: string;
  costCenterId?: string | null;
  projectId?: string | null;
  campaignId?: string | null;
}

export interface FinancePurchaseInvoice {
  id: string;
  workspaceId: string;
  invoiceNumber: string;
  financialPartyId: string;
  issueDate: string;
  dueDate: string;
  status: FinancePurchaseInvoiceStatus;
  subtotalToman: number;
  discountToman: number;
  taxToman: number;
  totalToman: number;
  taxSnapshot: TaxCalculationSnapshot;
  lines: FinancePurchaseInvoiceLine[];
  journalEntryId: string | null;
  procurementSupplierInvoiceId: string | null;
  procurementPoId: string | null;
  matchingStatus: 'not_applicable' | 'matched' | 'variance_pending';
  costCenterId: string | null;
  projectId: string | null;
  campaignId: string | null;
  notes?: string;
  createdByUserId: string;
  approvedByUserId: string | null;
  createdAt: string;
}

export interface SupplierPayment {
  id: string;
  workspaceId: string;
  paymentNumber: string;
  financialPartyId: string;
  treasuryAccountId: string;
  paymentDate: string;
  amountToman: number;
  methodLabel: string;
  referenceCode: string;
  status: SettlementRecordStatus;
  journalEntryId: string | null;
  treasuryTransactionId: string | null;
  notes?: string;
  createdByUserId: string;
  createdAt: string;
}

export interface PayableAllocation {
  id: string;
  workspaceId: string;
  paymentId: string;
  purchaseInvoiceId: string;
  amountToman: number;
  status: 'active' | 'reversed';
  reversedAt?: string | null;
  reversalReason?: string | null;
  createdAt: string;
}

export interface SupplierCreditNote {
  id: string;
  workspaceId: string;
  noteNumber: string;
  noteType: 'credit_note' | 'debit_adjustment';
  purchaseInvoiceId: string;
  financialPartyId: string;
  issueDate: string;
  amountToman: number;
  reason: string;
  status: 'draft' | 'issued' | 'reversed';
  journalEntryId: string | null;
  createdAt: string;
}

/* ---------- 9. Treasury, Transfers & Reconciliation (Sections 19–21, 37) ---------- */

export type TreasuryAccountType = 'cash' | 'bank' | 'pos';
export type CashFlowClassification = 'operating' | 'investing' | 'financing' | 'unclassified';

export interface TreasuryAccount {
  id: string;
  workspaceId: string;
  name: string;
  accountType: TreasuryAccountType;
  relatedLedgerAccountId: string;
  currency: 'TOMAN';
  /** Fictional non-sensitive display identifiers only */
  bankDisplayName?: string;
  fictionalAccountRef?: string;
  fictionalIbanRef?: string;
  status: FinanceEntityStatus;
  legacyAccountId?: string | null;
  notes?: string;
  createdAt: string;
}

export type TreasuryTransactionType = 'inflow' | 'outflow' | 'transfer_in' | 'transfer_out';
export type TreasuryTransactionStatus = 'draft' | 'confirmed' | 'reconciled' | 'reversed';

export interface TreasuryTransaction {
  id: string;
  workspaceId: string;
  treasuryAccountId: string;
  transactionType: TreasuryTransactionType;
  amountToman: number; // Positive integer Toman
  transactionDate: string;
  financialPartyId: string | null;
  cashFlowClass: CashFlowClassification;
  sourceType:
    | 'manual'
    | 'customer_receipt'
    | 'supplier_payment'
    | 'treasury_transfer'
    | 'income_record'
    | 'expense_record'
    | 'opening_balance';
  sourceId: string | null;
  description: string;
  referenceCode: string;
  status: TreasuryTransactionStatus;
  journalEntryId: string | null;
  reconciliationSessionId?: string | null;
  reversedByTxId?: string | null;
  createdAt: string;
}

export interface TreasuryTransfer {
  id: string;
  workspaceId: string;
  transferNumber: string;
  sourceTreasuryAccountId: string;
  destinationTreasuryAccountId: string;
  amountToman: number;
  transferDate: string;
  description: string;
  referenceCode: string;
  status: 'confirmed' | 'reversed';
  outflowTransactionId: string;
  inflowTransactionId: string;
  journalEntryId: string;
  reversalJournalEntryId?: string | null;
  idempotencyKey: string;
  createdByUserId: string;
  createdAt: string;
}

export interface ReconciliationStatementRow {
  id: string;
  statementDate: string;
  description: string;
  referenceCode: string;
  amountToman: number; // Positive = inflow, Negative = outflow
  matchedTransactionId: string | null;
}

export interface ReconciliationMatch {
  id: string;
  statementRowId: string;
  treasuryTransactionId: string;
  matchedAmountToman: number;
  varianceToman: number;
  matchedAt: string;
}

export interface ReconciliationException {
  id: string;
  statementRowId?: string | null;
  treasuryTransactionId?: string | null;
  exceptionType: 'unmatched_statement' | 'unmatched_book' | 'amount_difference';
  varianceToman: number;
  note: string;
  resolved: boolean;
  resolutionNote?: string;
}

export interface ReconciliationSession {
  id: string;
  workspaceId: string;
  treasuryAccountId: string;
  periodId: string | null;
  sessionTitle: string;
  statementClosingDate: string;
  statementEndingBalanceToman: number;
  bookEndingBalanceToman: number;
  status: 'open' | 'finalized';
  statementRows: ReconciliationStatementRow[];
  matches: ReconciliationMatch[];
  exceptions: ReconciliationException[];
  createdByUserId: string;
  finalizedAt: string | null;
  createdAt: string;
}

/* ---------- 10. Operational Income & Expenses (Sections 14–15, 32) ---------- */

export type IncomeRecordStatus = 'draft' | 'confirmed' | 'cancelled' | 'reversed';
export type ExpenseRecordStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'recorded'
  | 'reversed';

export interface FinanceAttachmentRef {
  id: string;
  fileName: string;
  mimeType: string;
  sizeLabel: string;
  refCode: string;
}

export interface IncomeRecord {
  id: string;
  workspaceId: string;
  financialPartyId: string | null;
  categoryId: string;
  amountToman: number;
  incomeDate: string;
  description: string;
  status: IncomeRecordStatus;
  relatedProjectId: string | null;
  relatedEventId: string | null;
  relatedCampaignId: string | null;
  sourceType: 'manual' | 'event' | 'project' | 'sales_invoice_link' | 'recurring' | null;
  sourceId: string | null;
  treasuryAccountId: string | null;
  journalEntryId: string | null;
  createdByUserId: string;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  workspaceId: string;
  categoryId: string;
  financialPartyId: string | null;
  amountToman: number;
  expenseDate: string;
  description: string;
  status: ExpenseRecordStatus;
  paymentStatus: 'unpaid' | 'paid';
  costCenterId: string | null;
  projectId: string | null;
  campaignId: string | null;
  campaignExpenseSourceId?: string | null;
  procurementReferenceId: string | null;
  hrmEmployeeId?: string | null;
  isReimbursement?: boolean;
  workflowInstanceId?: string | null;
  attachments: FinanceAttachmentRef[];
  journalEntryId: string | null;
  treasuryTransactionId?: string | null;
  createdByUserId: string;
  approvedByUserId?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
}

export type RecurringRuleType = 'income' | 'expense' | 'sales_invoice_draft' | 'payment_reminder';
export type RecurringFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface RecurringFinanceRule {
  id: string;
  workspaceId: string;
  name: string;
  ruleType: RecurringRuleType;
  frequency: RecurringFrequency;
  nextDueAt: string; // YYYY-MM-DD
  endAt: string | null;
  status: 'active' | 'paused' | 'completed';
  generatedOccurrenceKeys: string[];
  sourceTemplate: {
    title: string;
    amountToman: number;
    categoryId?: string | null;
    financialPartyId?: string | null;
    costCenterId?: string | null;
    projectId?: string | null;
    campaignId?: string | null;
  };
  createdAt: string;
}

/* ---------- 11. Source Links, Roles, Migration & Audit (Sections 39–43) ---------- */

export type FinanceSourceModule =
  | 'crm'
  | 'procurement'
  | 'projects'
  | 'campaigns'
  | 'hrm'
  | 'forms'
  | 'workflows'
  | 'events'
  | 'competitions'
  | 'challenges'
  | 'legacy_finance';

export interface FinancialSourceLink {
  id: string;
  workspaceId: string;
  sourceModule: FinanceSourceModule;
  sourceEntityType: string;
  sourceEntityId: string;
  sourceLabel: string;
  financeEntityType:
    | 'financial_party'
    | 'sales_invoice'
    | 'purchase_invoice'
    | 'expense_record'
    | 'income_record'
    | 'budget_line'
    | 'procurement_commitment'
    | 'treasury_account'
    | 'cost_center';
  financeEntityId: string;
  recognitionType: string;
  createdAt: string;
}

export interface FinanceAuditEvent {
  id: string;
  workspaceId: string;
  actorUserId: string;
  actorName: string;
  entityType: string;
  entityId: string;
  action:
    | 'account_created'
    | 'account_changed'
    | 'journal_drafted'
    | 'journal_posted'
    | 'journal_reversed'
    | 'invoice_issued'
    | 'receipt_allocated'
    | 'payment_recorded'
    | 'payable_recognized'
    | 'transfer_executed'
    | 'expense_approved'
    | 'expense_recorded'
    | 'budget_approved'
    | 'period_closed'
    | 'period_reopened'
    | 'reconciliation_finalized'
    | 'source_record_linked'
    | 'historical_data_migrated'
    | 'settings_updated';
  occurredAt: string;
  summary: string;
  previousState?: string | null;
  nextState?: string | null;
  reason?: string | null;
}

export interface FinanceRolePolicy {
  workspaceId: string;
  enforceSeparationOfDuties: boolean;
  autoPostInvoicesOnIssue: boolean;
  reconciliationToleranceToman: number;
  activeActorRole:
    | 'finance_admin'
    | 'accountant'
    | 'approver'
    | 'treasury_officer'
    | 'viewer';
}

/** Historical single-entry operational records preserved transparently without fabricated journals */
export interface LegacyOperationalRecord {
  id: string;
  workspaceId: string;
  legacyEntityType: 'financial_transaction' | 'petty_cash';
  legacyId: string;
  dateJalali: string;
  kind: 'receipt' | 'payment' | 'expense' | 'petty_cash';
  title: string;
  partyName: string;
  accountName: string;
  amountToman: number;
  status: string;
  referenceCode: string;
  notes?: string;
  migrationNote: string;
  convertedToJournalId?: string | null;
}

export interface FinanceMigrationMetadata {
  version: number;
  migratedAt: string;
  migratedWorkspaceId: string;
  migratedAccountCount: number;
  migratedCostCenterCount: number;
  migratedSalesInvoiceCount: number;
  migratedPurchaseInvoiceCount: number;
  preservedLegacyOperationalCount: number;
  migratedSourceKeys: string[];
}

export interface FinanceRepositorySlice {
  financeParties: FinancialParty[];
  financeFiscalYears: FiscalYear[];
  financePeriods: AccountingPeriod[];
  financeAccounts: FinanceAccount[];
  financeJournals: JournalEntry[];
  financeJournalLines: JournalLine[];
  financeCategories: FinanceCategory[];
  financeTaxRules: TaxRule[];
  financeNumberingRules: NumberingRule[];
  financeCostCenters: FinanceCostCenter[];
  financeProjects: FinanceProjectRef[];
  financeBudgets: Budget[];
  financeBudgetLines: BudgetLine[];
  financeCommitments: ProcurementCommitment[];
  financeSalesInvoices: FinanceSalesInvoice[];
  financeCustomerReceipts: CustomerReceipt[];
  financeReceivableAllocations: ReceivableAllocation[];
  financeSalesCreditNotes: SalesCreditNote[];
  financePurchaseInvoices: FinancePurchaseInvoice[];
  financeSupplierPayments: SupplierPayment[];
  financePayableAllocations: PayableAllocation[];
  financeSupplierCreditNotes: SupplierCreditNote[];
  financeTreasuryAccounts: TreasuryAccount[];
  financeTreasuryTransactions: TreasuryTransaction[];
  financeTreasuryTransfers: TreasuryTransfer[];
  financeReconciliations: ReconciliationSession[];
  financeIncomeRecords: IncomeRecord[];
  financeExpenseRecords: ExpenseRecord[];
  financeRecurringRules: RecurringFinanceRule[];
  financeSourceLinks: FinancialSourceLink[];
  financeAuditEvents: FinanceAuditEvent[];
  financeRolePolicies: FinanceRolePolicy[];
  financeLegacyOperationalRecords: LegacyOperationalRecord[];
  financeMigrationMeta: FinanceMigrationMetadata | null;
  financeDemoClockDate: string; // YYYY-MM-DD deterministic demo clock for recurring & aging
}

/* ==================== Persian Label Maps ==================== */

export const FINANCE_ACCOUNT_TYPE_LABELS: Record<FinanceAccountType, string> = {
  asset: 'دارایی (Asset)',
  liability: 'بدهی (Liability)',
  equity: 'حقوق صاحبان سهام (Equity)',
  revenue: 'درآمد (Revenue)',
  expense: 'هزینه (Expense)',
};

export const FINANCIAL_PARTY_TYPE_LABELS: Record<FinancialPartyType, string> = {
  customer: 'مشتری / بدهکار',
  supplier: 'تأمین‌کننده / بستانکار',
  contractor: 'پیمانکار / مشاور',
  employee_reimbursement: 'کارمند (تنخواه و بازپرداخت)',
  other: 'سایر طرف‌حساب‌ها',
};

export const ACCOUNTING_PERIOD_STATUS_LABELS: Record<AccountingPeriodStatus, string> = {
  open: 'باز (قابل ثبت)',
  closing: 'در حال بستن',
  closed: 'بسته‌شده (قفل)',
};

export const JOURNAL_STATUS_LABELS: Record<JournalEntryStatus, string> = {
  draft: 'پیش‌نویس',
  posted: 'ثبت قطعی (Posted)',
  reversed: 'برگشت‌خورده (Reversed)',
};

export const SALES_INVOICE_STATUS_LABELS: Record<FinanceSalesInvoiceStatus, string> = {
  draft: 'پیش‌نویس',
  issued: 'صادرشده (باز)',
  partially_paid: 'تسویه جزئی',
  paid: 'تسویه‌شده کامل',
  cancelled: 'باطل‌شده',
  credited: 'برگشت با اعلامیه بستانکار',
};

export const PURCHASE_INVOICE_STATUS_LABELS: Record<FinancePurchaseInvoiceStatus, string> = {
  draft: 'پیش‌نویس',
  approved: 'تأییدشده',
  recognized: 'شناسایی بدهی (باز)',
  partially_paid: 'پرداخت جزئی',
  paid: 'تسویه‌شده کامل',
  cancelled: 'لغوشده',
  credited: 'تعدیل با اعلامیه',
};

export const EXPENSE_STATUS_LABELS: Record<ExpenseRecordStatus, string> = {
  draft: 'پیش‌نویس',
  submitted: 'ارسال برای تأیید',
  approved: 'تأییدشده (در انتظار ثبت)',
  rejected: 'ردشده',
  recorded: 'ثبت حسابداری‌شده',
  reversed: 'برگشت‌خورده',
};

export const INCOME_STATUS_LABELS: Record<IncomeRecordStatus, string> = {
  draft: 'پیش‌نویس',
  confirmed: 'تأیید و ثبت‌شده',
  cancelled: 'لغوشده',
  reversed: 'برگشت‌خورده',
};

export const BUDGET_STATUS_LABELS: Record<BudgetStatus, string> = {
  draft: 'پیش‌نویس',
  submitted: 'در انتظار تصویب',
  approved: 'تصویب‌شده',
  revised: 'بازنگری‌شده',
  archived: 'بایگانی‌شده',
};

export const TREASURY_ACCOUNT_TYPE_LABELS: Record<TreasuryAccountType, string> = {
  bank: 'حساب بانکی',
  cash: 'صندوق نقدی',
  pos: 'حساب کارت‌خوان (POS)',
};

export const CASH_FLOW_CLASS_LABELS: Record<CashFlowClassification, string> = {
  operating: 'فعالیت‌های عملیاتی',
  investing: 'فعالیت‌های سرمایه‌گذاری',
  financing: 'فعالیت‌های تأمین مالی',
  unclassified: 'طبقه‌بندی‌نشده',
};

export const FINANCE_ROLE_LABELS: Record<FinanceRolePolicy['activeActorRole'], string> = {
  finance_admin: 'مدیر ارشد مالی (دسترسی کامل)',
  accountant: 'حسابدار (سند و دفاتر)',
  approver: 'تأییدکننده مالی (تفکیک وظایف)',
  treasury_officer: 'مسئول خزانه و دریافت/پرداخت',
  viewer: 'ناظر و گزارش‌گیری (فقط‌خواندنی)',
};
