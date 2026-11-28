/* ==================== TADBIR Comprehensive — Unified Workspace Finance Hook ==================== */
/* Workspace-isolated domain actions, double-entry posting, cross-module linking & audit trail */

import { useCallback, useMemo } from 'react';
import { useTadbir } from '../../core/context/TadbirContext';
import { useAdminStore } from '../../services/store';
import { useEngagement, type MutationOutcome } from '../engagement/EngagementContext';
import type { EngagementRepositoryState } from '../engagement/types';
import {
  advanceDateByFrequency,
  buildReversalJournal,
  canTransitionExpenseStatus,
  checkFinanceCapability,
  checkProcurementPayableIdempotency,
  computeAccountLedger,
  computeAgingBuckets,
  computeBalanceSheet,
  computeBudgetControlRows,
  computeCashFlowStatement,
  computeInvoiceTotalsWithTaxSnapshot,
  computePaymentUnappliedToman,
  computeProfitAndLoss,
  computeProjectFinancialSummary,
  computePurchaseInvoiceSettlement,
  computeReceiptUnappliedToman,
  computeSalesInvoiceSettlement,
  computeTreasuryAccountBalance,
  computeTrialBalance,
  defaultNormalBalanceForType,
  evaluateReconciliationExceptions,
  findDueRecurringOccurrences,
  findPeriodForDate,
  finMakeId,
  runFinanceIntegrityChecks,
  toIntegerToman,
  validateAccountHierarchy,
  validateAccountingPeriodRange,
  validateCostCenterHierarchy,
  validateIncomeNotDoubleCounted,
  validateJournalEntry,
  validatePayableAllocation,
  validatePeriodClose,
  validateReceivableAllocation,
  validateTreasuryTransfer,
  type FinanceCapability,
} from './engine';
import { migrateLegacyFinanceData } from './migration';
import type {
  AccountingPeriod,
  Budget,
  BudgetLine,
  CashFlowClassification,
  CustomerReceipt,
  ExpenseRecord,
  ExpenseRecordStatus,
  ExternalPartyReferenceType,
  FinanceAccount,
  FinanceAccountType,
  FinanceAttachmentRef,
  FinanceAuditEvent,
  FinanceCategory,
  FinanceCostCenter,
  FinanceProjectRef,
  FinancePurchaseInvoice,
  FinanceRepositorySlice,
  FinanceRolePolicy,
  FinanceSalesInvoice,
  FinancialParty,
  FinancialPartyType,
  FinancialSourceLink,
  IncomeRecord,
  JournalEntry,
  JournalLine,
  NumberingRule,
  PayableAllocation,
  ProcurementCommitment,
  ReceivableAllocation,
  ReconciliationSession,
  RecurringFinanceRule,
  RecurringFrequency,
  RecurringRuleType,
  SalesCreditNote,
  SupplierCreditNote,
  SupplierPayment,
  TaxAppliesTo,
  TaxRule,
  TreasuryAccount,
  TreasuryAccountType,
  TreasuryTransaction,
  TreasuryTransfer,
} from './types';

function extractFinanceSlice(repo: EngagementRepositoryState): FinanceRepositorySlice {
  return {
    financeParties: repo.financeParties,
    financeFiscalYears: repo.financeFiscalYears,
    financePeriods: repo.financePeriods,
    financeAccounts: repo.financeAccounts,
    financeJournals: repo.financeJournals,
    financeJournalLines: repo.financeJournalLines,
    financeCategories: repo.financeCategories,
    financeTaxRules: repo.financeTaxRules,
    financeNumberingRules: repo.financeNumberingRules,
    financeCostCenters: repo.financeCostCenters,
    financeProjects: repo.financeProjects,
    financeBudgets: repo.financeBudgets,
    financeBudgetLines: repo.financeBudgetLines,
    financeCommitments: repo.financeCommitments,
    financeSalesInvoices: repo.financeSalesInvoices,
    financeCustomerReceipts: repo.financeCustomerReceipts,
    financeReceivableAllocations: repo.financeReceivableAllocations,
    financeSalesCreditNotes: repo.financeSalesCreditNotes,
    financePurchaseInvoices: repo.financePurchaseInvoices,
    financeSupplierPayments: repo.financeSupplierPayments,
    financePayableAllocations: repo.financePayableAllocations,
    financeSupplierCreditNotes: repo.financeSupplierCreditNotes,
    financeTreasuryAccounts: repo.financeTreasuryAccounts,
    financeTreasuryTransactions: repo.financeTreasuryTransactions,
    financeTreasuryTransfers: repo.financeTreasuryTransfers,
    financeReconciliations: repo.financeReconciliations,
    financeIncomeRecords: repo.financeIncomeRecords,
    financeExpenseRecords: repo.financeExpenseRecords,
    financeRecurringRules: repo.financeRecurringRules,
    financeSourceLinks: repo.financeSourceLinks,
    financeAuditEvents: repo.financeAuditEvents,
    financeRolePolicies: repo.financeRolePolicies,
    financeLegacyOperationalRecords: repo.financeLegacyOperationalRecords,
    financeMigrationMeta: repo.financeMigrationMeta,
    financeDemoClockDate: repo.financeDemoClockDate,
  };
}

function nextSequenceNumber(
  rules: NumberingRule[],
  workspaceId: string,
  entityKind: NumberingRule['entityKind']
): { formatted: string; updatedRules: NumberingRule[] } {
  const existing = rules.find(
    (r) => r.workspaceId === workspaceId && r.entityKind === entityKind
  );
  if (!existing) {
    const fallbackPrefix = entityKind.slice(0, 3).toUpperCase();
    const newRule: NumberingRule = {
      id: finMakeId('num'),
      workspaceId,
      entityKind,
      prefix: fallbackPrefix,
      nextSequence: 1002,
      padding: 4,
    };
    return {
      formatted: `${fallbackPrefix}-1001`,
      updatedRules: [...rules, newRule],
    };
  }
  const formatted = `${existing.prefix}-${String(existing.nextSequence).padStart(existing.padding, '0')}`;
  const updatedRules = rules.map((r) =>
    r.id === existing.id ? { ...r, nextSequence: r.nextSequence + 1 } : r
  );
  return { formatted, updatedRules };
}

export function useFinance() {
  const { activeWorkspace, user, pushToast: rawPushToast } = useTadbir();
  const { repo, updateRepo } = useEngagement();
  const adminStore = useAdminStore();

  const pushToast = useCallback(
    (title: string, tone: 'success' | 'info' | 'warning' | 'danger' | 'error' = 'info') => {
      rawPushToast({
        title,
        tone: tone === 'error' ? 'danger' : tone,
      });
    },
    [rawPushToast]
  );

  const workspaceId = activeWorkspace.id;
  const actorUserId = user.id;
  const actorName = user.fullName;
  const demoClockDate = repo.financeDemoClockDate || '2026-11-26';

  /* ==================== Workspace-Isolated Collections ==================== */

  const rolePolicy = useMemo<FinanceRolePolicy>(() => {
    return (
      repo.financeRolePolicies.find((p) => p.workspaceId === workspaceId) ?? {
        workspaceId,
        enforceSeparationOfDuties: false,
        autoPostInvoicesOnIssue: true,
        reconciliationToleranceToman: 0,
        activeActorRole: 'finance_admin',
      }
    );
  }, [repo.financeRolePolicies, workspaceId]);

  const fiscalYears = useMemo(
    () => repo.financeFiscalYears.filter((f) => f.workspaceId === workspaceId),
    [repo.financeFiscalYears, workspaceId]
  );
  const periods = useMemo(
    () =>
      repo.financePeriods
        .filter((p) => p.workspaceId === workspaceId)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    [repo.financePeriods, workspaceId]
  );
  const accounts = useMemo(
    () =>
      repo.financeAccounts
        .filter((a) => a.workspaceId === workspaceId)
        .sort((a, b) => a.code.localeCompare(b.code)),
    [repo.financeAccounts, workspaceId]
  );
  const categories = useMemo(
    () => repo.financeCategories.filter((c) => c.workspaceId === workspaceId),
    [repo.financeCategories, workspaceId]
  );
  const taxRules = useMemo(
    () => repo.financeTaxRules.filter((t) => t.workspaceId === workspaceId),
    [repo.financeTaxRules, workspaceId]
  );
  const numberingRules = useMemo(
    () => repo.financeNumberingRules.filter((n) => n.workspaceId === workspaceId),
    [repo.financeNumberingRules, workspaceId]
  );
  const parties = useMemo(
    () => repo.financeParties.filter((p) => p.workspaceId === workspaceId),
    [repo.financeParties, workspaceId]
  );
  const costCenters = useMemo(
    () => repo.financeCostCenters.filter((c) => c.workspaceId === workspaceId),
    [repo.financeCostCenters, workspaceId]
  );
  const projects = useMemo(
    () => repo.financeProjects.filter((p) => p.workspaceId === workspaceId),
    [repo.financeProjects, workspaceId]
  );
  const journals = useMemo(
    () =>
      repo.financeJournals
        .filter((j) => j.workspaceId === workspaceId)
        .sort((a, b) => b.entryDate.localeCompare(a.entryDate) || b.journalNumber.localeCompare(a.journalNumber)),
    [repo.financeJournals, workspaceId]
  );
  const journalLines = useMemo(
    () => repo.financeJournalLines.filter((l) => l.workspaceId === workspaceId),
    [repo.financeJournalLines, workspaceId]
  );
  const salesInvoices = useMemo(
    () =>
      repo.financeSalesInvoices
        .filter((i) => i.workspaceId === workspaceId)
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
    [repo.financeSalesInvoices, workspaceId]
  );
  const customerReceipts = useMemo(
    () =>
      repo.financeCustomerReceipts
        .filter((r) => r.workspaceId === workspaceId)
        .sort((a, b) => b.receiptDate.localeCompare(a.receiptDate)),
    [repo.financeCustomerReceipts, workspaceId]
  );
  const receivableAllocations = useMemo(
    () => repo.financeReceivableAllocations.filter((a) => a.workspaceId === workspaceId),
    [repo.financeReceivableAllocations, workspaceId]
  );
  const salesCreditNotes = useMemo(
    () => repo.financeSalesCreditNotes.filter((c) => c.workspaceId === workspaceId),
    [repo.financeSalesCreditNotes, workspaceId]
  );
  const purchaseInvoices = useMemo(
    () =>
      repo.financePurchaseInvoices
        .filter((i) => i.workspaceId === workspaceId)
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
    [repo.financePurchaseInvoices, workspaceId]
  );
  const supplierPayments = useMemo(
    () =>
      repo.financeSupplierPayments
        .filter((p) => p.workspaceId === workspaceId)
        .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate)),
    [repo.financeSupplierPayments, workspaceId]
  );
  const payableAllocations = useMemo(
    () => repo.financePayableAllocations.filter((a) => a.workspaceId === workspaceId),
    [repo.financePayableAllocations, workspaceId]
  );
  const supplierCreditNotes = useMemo(
    () => repo.financeSupplierCreditNotes.filter((c) => c.workspaceId === workspaceId),
    [repo.financeSupplierCreditNotes, workspaceId]
  );
  const treasuryAccounts = useMemo(
    () => repo.financeTreasuryAccounts.filter((t) => t.workspaceId === workspaceId),
    [repo.financeTreasuryAccounts, workspaceId]
  );
  const treasuryTransactions = useMemo(
    () =>
      repo.financeTreasuryTransactions
        .filter((t) => t.workspaceId === workspaceId)
        .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate)),
    [repo.financeTreasuryTransactions, workspaceId]
  );
  const treasuryTransfers = useMemo(
    () =>
      repo.financeTreasuryTransfers
        .filter((t) => t.workspaceId === workspaceId)
        .sort((a, b) => b.transferDate.localeCompare(a.transferDate)),
    [repo.financeTreasuryTransfers, workspaceId]
  );
  const reconciliations = useMemo(
    () =>
      repo.financeReconciliations
        .filter((r) => r.workspaceId === workspaceId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [repo.financeReconciliations, workspaceId]
  );
  const budgets = useMemo(
    () => repo.financeBudgets.filter((b) => b.workspaceId === workspaceId),
    [repo.financeBudgets, workspaceId]
  );
  const budgetLines = useMemo(
    () => repo.financeBudgetLines.filter((l) => l.workspaceId === workspaceId),
    [repo.financeBudgetLines, workspaceId]
  );
  const commitments = useMemo(
    () => repo.financeCommitments.filter((c) => c.workspaceId === workspaceId),
    [repo.financeCommitments, workspaceId]
  );
  const incomeRecords = useMemo(
    () =>
      repo.financeIncomeRecords
        .filter((i) => i.workspaceId === workspaceId)
        .sort((a, b) => b.incomeDate.localeCompare(a.incomeDate)),
    [repo.financeIncomeRecords, workspaceId]
  );
  const expenseRecords = useMemo(
    () =>
      repo.financeExpenseRecords
        .filter((e) => e.workspaceId === workspaceId)
        .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)),
    [repo.financeExpenseRecords, workspaceId]
  );
  const recurringRules = useMemo(
    () => repo.financeRecurringRules.filter((r) => r.workspaceId === workspaceId),
    [repo.financeRecurringRules, workspaceId]
  );
  const sourceLinks = useMemo(
    () => repo.financeSourceLinks.filter((s) => s.workspaceId === workspaceId),
    [repo.financeSourceLinks, workspaceId]
  );
  const auditEvents = useMemo(
    () => repo.financeAuditEvents.filter((e) => e.workspaceId === workspaceId),
    [repo.financeAuditEvents, workspaceId]
  );
  const legacyOperationalRecords = useMemo(
    () => repo.financeLegacyOperationalRecords.filter((l) => l.workspaceId === workspaceId),
    [repo.financeLegacyOperationalRecords, workspaceId]
  );

  // Cross-module workspace views for explicit linking
  const crmContacts = useMemo(
    () => repo.crmContacts.filter((c) => c.workspaceId === workspaceId),
    [repo.crmContacts, workspaceId]
  );
  const crmCompanies = useMemo(
    () => repo.crmCompanies.filter((c) => c.workspaceId === workspaceId),
    [repo.crmCompanies, workspaceId]
  );
  const hrmEmployees = useMemo(
    () => repo.hrmEmployees.filter((e) => e.workspaceId === workspaceId),
    [repo.hrmEmployees, workspaceId]
  );
  const hrmDepartments = useMemo(
    () => repo.hrmDepartments.filter((d) => d.workspaceId === workspaceId),
    [repo.hrmDepartments, workspaceId]
  );
  const campaigns = useMemo(
    () => repo.campaigns.filter((c) => c.workspaceId === workspaceId),
    [repo.campaigns, workspaceId]
  );
  const campaignExpenses = useMemo(
    () => repo.campaignExpenses.filter((e) => e.workspaceId === workspaceId),
    [repo.campaignExpenses, workspaceId]
  );
  const events = useMemo(
    () => repo.events.filter((e) => e.workspaceId === workspaceId),
    [repo.events, workspaceId]
  );

  /* ==================== Derived Accounting & Financial Analytics ==================== */

  const trialBalance = useMemo(
    () =>
      computeTrialBalance({
        workspaceId,
        accounts,
        journals,
        journalLines,
      }),
    [workspaceId, accounts, journals, journalLines]
  );

  const profitAndLoss = useMemo(
    () =>
      computeProfitAndLoss({
        workspaceId,
        accounts,
        journals,
        journalLines,
        fromDate: '2026-01-01',
        toDate: '2026-12-31',
      }),
    [workspaceId, accounts, journals, journalLines]
  );

  const balanceSheet = useMemo(
    () =>
      computeBalanceSheet({
        workspaceId,
        accounts,
        journals,
        journalLines,
        asOfDate: '2026-12-31',
      }),
    [workspaceId, accounts, journals, journalLines]
  );

  const cashFlow = useMemo(
    () =>
      computeCashFlowStatement({
        workspaceId,
        treasuryTransactions,
        fromDate: '2026-01-01',
        toDate: '2026-12-31',
      }),
    [workspaceId, treasuryTransactions]
  );

  const diagnostics = useMemo(
    () =>
      runFinanceIntegrityChecks({
        workspaceId,
        accounts,
        periods,
        journals,
        journalLines,
        treasuryAccounts,
        treasuryTransactions,
      }),
    [workspaceId, accounts, periods, journals, journalLines, treasuryAccounts, treasuryTransactions]
  );

  const treasuryBalanceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const acc of treasuryAccounts) {
      map.set(acc.id, computeTreasuryAccountBalance(acc.id, treasuryTransactions));
    }
    return map;
  }, [treasuryAccounts, treasuryTransactions]);

  const totalCashAndBankToman = useMemo(() => {
    let sum = 0;
    for (const v of treasuryBalanceMap.values()) sum += v;
    return sum;
  }, [treasuryBalanceMap]);

  const salesInvoiceSettlementMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeSalesInvoiceSettlement>>();
    for (const inv of salesInvoices) {
      map.set(
        inv.id,
        computeSalesInvoiceSettlement({
          invoice: inv,
          allocations: receivableAllocations,
          creditNotes: salesCreditNotes,
          asOfDate: demoClockDate,
        })
      );
    }
    return map;
  }, [salesInvoices, receivableAllocations, salesCreditNotes, demoClockDate]);

  const purchaseInvoiceSettlementMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computePurchaseInvoiceSettlement>>();
    for (const inv of purchaseInvoices) {
      map.set(
        inv.id,
        computePurchaseInvoiceSettlement({
          invoice: inv,
          allocations: payableAllocations,
          creditNotes: supplierCreditNotes,
          asOfDate: demoClockDate,
        })
      );
    }
    return map;
  }, [purchaseInvoices, payableAllocations, supplierCreditNotes, demoClockDate]);

  const receivablesAging = useMemo(() => {
    const items = salesInvoices
      .filter((i) => i.status !== 'draft' && i.status !== 'cancelled')
      .map((i) => {
        const s = salesInvoiceSettlementMap.get(i.id)!;
        return { outstandingToman: s.outstandingToman, daysPastDue: s.daysPastDue };
      });
    return computeAgingBuckets(items);
  }, [salesInvoices, salesInvoiceSettlementMap]);

  const payablesAging = useMemo(() => {
    const items = purchaseInvoices
      .filter((i) => i.status !== 'draft' && i.status !== 'cancelled' && i.status !== 'approved')
      .map((i) => {
        const s = purchaseInvoiceSettlementMap.get(i.id)!;
        return { outstandingToman: s.outstandingToman, daysPastDue: s.daysPastDue };
      });
    return computeAgingBuckets(items);
  }, [purchaseInvoices, purchaseInvoiceSettlementMap]);

  const projectSummaries = useMemo(
    () =>
      projects.map((project) =>
        computeProjectFinancialSummary({
          project,
          budgetLines,
          commitments,
          purchaseInvoices,
          expenses: expenseRecords,
          salesInvoices,
          receivableAllocations,
          creditNotes: salesCreditNotes,
          incomeRecords,
          asOfDate: demoClockDate,
        })
      ),
    [
      projects,
      budgetLines,
      commitments,
      purchaseInvoices,
      expenseRecords,
      salesInvoices,
      receivableAllocations,
      salesCreditNotes,
      incomeRecords,
      demoClockDate,
    ]
  );

  /* ==================== Internal Helpers ==================== */

  const guardCap = useCallback(
    (capability: FinanceCapability, createdByUserId?: string): MutationOutcome | null => {
      const check = checkFinanceCapability({
        policy: rolePolicy,
        capability,
        createdByUserId,
        actorUserId,
      });
      if (!check.ok) {
        pushToast(check.message, 'warning');
        return { ok: false, message: check.message };
      }
      return null;
    },
    [rolePolicy, actorUserId, pushToast]
  );

  const findAccountByCode = useCallback(
    (code: string, fallbackType: FinanceAccountType): FinanceAccount | undefined =>
      accounts.find((a) => a.code === code && a.postingAllowed && a.status === 'active') ??
      accounts.find((a) => a.accountType === fallbackType && a.postingAllowed && a.status === 'active'),
    [accounts]
  );

  const makeAudit = useCallback(
    (
      entityType: string,
      entityId: string,
      action: FinanceAuditEvent['action'],
      summary: string,
      extra?: Partial<FinanceAuditEvent>
    ): FinanceAuditEvent => ({
      id: finMakeId('faud'),
      workspaceId,
      actorUserId,
      actorName,
      entityType,
      entityId,
      action,
      occurredAt: new Date().toISOString(),
      summary,
      ...extra,
    }),
    [workspaceId, actorUserId, actorName]
  );

  /* ==================== 1. Accounts & Periods Actions ==================== */

  const createAccount = useCallback(
    (input: {
      code: string;
      name: string;
      accountType: FinanceAccountType;
      parentAccountId: string | null;
      postingAllowed: boolean;
      description?: string;
    }): MutationOutcome => {
      const denied = guardCap('manage_accounts');
      if (denied) return denied;

      const check = validateAccountHierarchy({
        accounts: repo.financeAccounts,
        workspaceId,
        code: input.code,
        parentAccountId: input.parentAccountId,
      });
      if (!check.ok) {
        pushToast(check.message, 'warning');
        return { ok: false, message: check.message };
      }

      const id = finMakeId('facc');
      const acc: FinanceAccount = {
        id,
        workspaceId,
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        accountType: input.accountType,
        parentAccountId: input.parentAccountId,
        normalBalance: defaultNormalBalanceForType(input.accountType),
        postingAllowed: input.postingAllowed,
        status: 'active',
        description: input.description?.trim(),
        createdAt: demoClockDate,
        updatedAt: demoClockDate,
      };
      updateRepo((prev) => ({
        ...prev,
        financeAccounts: [...prev.financeAccounts, acc],
        financeAuditEvents: [
          makeAudit('account', id, 'account_created', `ایجاد حساب ${acc.code} — ${acc.name}`),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast(`حساب «${acc.code} - ${acc.name}» در کدینگ ثبت شد.`, 'success');
      return { ok: true, message: 'حساب ایجاد شد.', id };
    },
    [guardCap, repo.financeAccounts, workspaceId, demoClockDate, updateRepo, makeAudit, pushToast]
  );

  const toggleAccountStatus = useCallback(
    (accountId: string): MutationOutcome => {
      const denied = guardCap('manage_accounts');
      if (denied) return denied;
      const target = accounts.find((a) => a.id === accountId);
      if (!target) return { ok: false, message: 'حساب یافت نشد.' };

      const nextStatus = target.status === 'active' ? 'inactive' : 'active';
      updateRepo((prev) => ({
        ...prev,
        financeAccounts: prev.financeAccounts.map((a) =>
          a.id === accountId ? { ...a, status: nextStatus, updatedAt: demoClockDate } : a
        ),
        financeAuditEvents: [
          makeAudit(
            'account',
            accountId,
            'account_changed',
            `تغییر وضعیت حساب ${target.code} به ${nextStatus === 'active' ? 'فعال' : 'غیرفعال'}`
          ),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast(`وضعیت حساب ${target.code} به‌روزرسانی شد.`, 'success');
      return { ok: true, message: 'وضعیت حساب تغییر کرد.' };
    },
    [guardCap, accounts, updateRepo, demoClockDate, makeAudit, pushToast]
  );

  const createPeriod = useCallback(
    (input: { fiscalYearId: string; name: string; startsAt: string; endsAt: string }): MutationOutcome => {
      const denied = guardCap('manage_periods');
      if (denied) return denied;

      const check = validateAccountingPeriodRange({
        periods: repo.financePeriods,
        workspaceId,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
      });
      if (!check.ok) {
        pushToast(check.message, 'warning');
        return { ok: false, message: check.message };
      }

      const id = finMakeId('per');
      const period: AccountingPeriod = {
        id,
        fiscalYearId: input.fiscalYearId,
        workspaceId,
        name: input.name.trim(),
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        status: 'open',
      };
      updateRepo((prev) => ({
        ...prev,
        financePeriods: [...prev.financePeriods, period],
        financeAuditEvents: [
          makeAudit('accounting_period', id, 'settings_updated', `تعریف دوره حسابداری «${period.name}»`),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast(`دوره «${period.name}» ایجاد شد.`, 'success');
      return { ok: true, message: 'دوره ایجاد شد.', id };
    },
    [guardCap, repo.financePeriods, workspaceId, updateRepo, makeAudit, pushToast]
  );

  const closePeriod = useCallback(
    (periodId: string): MutationOutcome => {
      const denied = guardCap('manage_periods');
      if (denied) return denied;
      const period = periods.find((p) => p.id === periodId);
      if (!period) return { ok: false, message: 'دوره یافت نشد.' };

      const check = validatePeriodClose({ period, journals, journalLines });
      if (!check.canClose) {
        const msg = check.issues.join(' | ');
        pushToast(msg, 'warning');
        return { ok: false, message: msg };
      }
      updateRepo((prev) => ({
        ...prev,
        financePeriods: prev.financePeriods.map((p) =>
          p.id === periodId
            ? { ...p, status: 'closed', closedAt: new Date().toISOString(), closedByUserId: actorUserId }
            : p
        ),
        financeAuditEvents: [
          makeAudit('accounting_period', periodId, 'period_closed', `بستن قطعی دوره «${period.name}»`),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast(`دوره «${period.name}» با موفقیت بسته شد.`, 'success');
      return { ok: true, message: 'دوره بسته شد.' };
    },
    [guardCap, periods, journals, journalLines, updateRepo, actorUserId, makeAudit, pushToast]
  );

  const reopenPeriod = useCallback(
    (periodId: string, reason: string): MutationOutcome => {
      const denied = guardCap('manage_periods');
      if (denied) return denied;
      const period = periods.find((p) => p.id === periodId);
      if (!period) return { ok: false, message: 'دوره یافت نشد.' };
      if (!reason.trim()) {
        pushToast('ذکر دلیل ممیزی برای بازگشایی دوره بسته‌شده الزامی است.', 'warning');
        return { ok: false, message: 'دلیل الزامی است.' };
      }
      updateRepo((prev) => ({
        ...prev,
        financePeriods: prev.financePeriods.map((p) =>
          p.id === periodId
            ? { ...p, status: 'open', reopenedAt: new Date().toISOString(), reopenedReason: reason.trim() }
            : p
        ),
        financeAuditEvents: [
          makeAudit(
            'accounting_period',
            periodId,
            'period_reopened',
            `بازگشایی دوره «${period.name}» — دلیل: ${reason.trim()}`,
            { reason: reason.trim() }
          ),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast(`دوره «${period.name}» با ثبت ممیزی بازگشایی شد.`, 'success');
      return { ok: true, message: 'دوره بازگشایی شد.' };
    },
    [guardCap, periods, updateRepo, makeAudit, pushToast]
  );

  /* ==================== 2. Journals & Opening Balances ==================== */

  const saveJournalEntry = useCallback(
    (input: {
      journalId?: string;
      entryDate: string;
      periodId: string;
      description: string;
      sourceType?: JournalEntry['sourceType'];
      postImmediately: boolean;
      lines: Array<{
        accountId: string;
        debitToman: number;
        creditToman: number;
        description: string;
        financialPartyId?: string | null;
        costCenterId?: string | null;
        projectId?: string | null;
        campaignId?: string | null;
      }>;
    }): MutationOutcome => {
      const denied = guardCap(input.postImmediately ? 'post_journal' : 'create_journal_draft');
      if (denied) return denied;

      if (!input.description.trim()) {
        pushToast('شرح کلی سند حسابداری الزامی است.', 'warning');
        return { ok: false, message: 'شرح سند الزامی است.' };
      }

      if (input.postImmediately) {
        const check = validateJournalEntry({
          workspaceId,
          entryDate: input.entryDate,
          periodId: input.periodId,
          lines: input.lines,
          accounts,
          periods,
        });
        if (!check.valid) {
          pushToast(check.errors[0], 'warning');
          return { ok: false, message: check.errors.join(' | ') };
        }
      }

      let createdId = input.journalId ?? finMakeId('jrn');
      let journalNum = '';

      updateRepo((prev) => {
        const existing = input.journalId
          ? prev.financeJournals.find((j) => j.id === input.journalId && j.workspaceId === workspaceId)
          : undefined;
        if (existing && existing.status !== 'draft') {
          return prev; // immutable posted entry
        }

        let updatedRules = prev.financeNumberingRules;
        if (existing) {
          journalNum = existing.journalNumber;
          createdId = existing.id;
        } else {
          const seq = nextSequenceNumber(prev.financeNumberingRules, workspaceId, 'journal');
          journalNum = seq.formatted;
          updatedRules = seq.updatedRules;
        }

        const entry: JournalEntry = {
          id: createdId,
          workspaceId,
          journalNumber: journalNum,
          entryDate: input.entryDate,
          periodId: input.periodId,
          description: input.description.trim(),
          sourceType: input.sourceType ?? existing?.sourceType ?? 'manual',
          sourceId: existing?.sourceId ?? null,
          status: input.postImmediately ? 'posted' : 'draft',
          createdByUserId: existing?.createdByUserId ?? actorUserId,
          createdByName: existing?.createdByName ?? actorName,
          postedByUserId: input.postImmediately ? actorUserId : null,
          postedByName: input.postImmediately ? actorName : null,
          postedAt: input.postImmediately ? new Date().toISOString() : null,
          reversalOfEntryId: null,
          createdAt: existing?.createdAt ?? demoClockDate,
        };

        const builtLines: JournalLine[] = input.lines.map((l) => ({
          id: finMakeId('jln'),
          journalEntryId: createdId,
          workspaceId,
          accountId: l.accountId,
          debitToman: toIntegerToman(l.debitToman),
          creditToman: toIntegerToman(l.creditToman),
          description: l.description.trim() || entry.description,
          financialPartyId: l.financialPartyId ?? null,
          costCenterId: l.costCenterId ?? null,
          projectId: l.projectId ?? null,
          campaignId: l.campaignId ?? null,
        }));

        const nextJournals = existing
          ? prev.financeJournals.map((j) => (j.id === createdId ? entry : j))
          : [entry, ...prev.financeJournals];
        const nextLines = [
          ...prev.financeJournalLines.filter((l) => l.journalEntryId !== createdId),
          ...builtLines,
        ];

        return {
          ...prev,
          financeNumberingRules: updatedRules,
          financeJournals: nextJournals,
          financeJournalLines: nextLines,
          financeAuditEvents: [
            makeAudit(
              'journal_entry',
              createdId,
              input.postImmediately ? 'journal_posted' : 'journal_drafted',
              `${input.postImmediately ? 'ثبت قطعی' : 'ذخیره پیش‌نویس'} سند ${journalNum}: ${entry.description}`
            ),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });

      pushToast(
        input.postImmediately
          ? `سند ${journalNum} با تراز کامل ثبت قطعی (Posted) شد.`
          : `پیش‌نویس سند ${journalNum} ذخیره شد.`,
        'success'
      );
      return { ok: true, message: 'سند ذخیره شد.', id: createdId };
    },
    [guardCap, workspaceId, accounts, periods, updateRepo, actorUserId, actorName, demoClockDate, makeAudit, pushToast]
  );

  const postDraftJournal = useCallback(
    (journalId: string): MutationOutcome => {
      const entry = journals.find((j) => j.id === journalId);
      if (!entry) return { ok: false, message: 'سند یافت نشد.' };
      if (entry.status !== 'draft') {
        pushToast('فقط اسناد پیش‌نویس قابل ثبت قطعی هستند.', 'warning');
        return { ok: false, message: 'سند پیش‌نویس نیست.' };
      }
      const denied = guardCap('post_journal', entry.createdByUserId);
      if (denied) return denied;

      const lines = journalLines.filter((l) => l.journalEntryId === journalId);
      const check = validateJournalEntry({
        workspaceId,
        entryDate: entry.entryDate,
        periodId: entry.periodId,
        lines,
        accounts,
        periods,
      });
      if (!check.valid) {
        pushToast(check.errors[0], 'warning');
        return { ok: false, message: check.errors.join(' | ') };
      }

      updateRepo((prev) => ({
        ...prev,
        financeJournals: prev.financeJournals.map((j) =>
          j.id === journalId
            ? {
                ...j,
                status: 'posted',
                postedByUserId: actorUserId,
                postedByName: actorName,
                postedAt: new Date().toISOString(),
              }
            : j
        ),
        financeAuditEvents: [
          makeAudit('journal_entry', journalId, 'journal_posted', `ثبت قطعی سند ${entry.journalNumber}`),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast(`سند ${entry.journalNumber} با موفقیت ثبت قطعی شد.`, 'success');
      return { ok: true, message: 'ثبت قطعی انجام شد.' };
    },
    [journals, journalLines, guardCap, workspaceId, accounts, periods, updateRepo, actorUserId, actorName, makeAudit, pushToast]
  );

  const reverseJournalEntry = useCallback(
    (journalId: string, reason: string): MutationOutcome => {
      const denied = guardCap('reverse_journal');
      if (denied) return denied;

      const original = journals.find((j) => j.id === journalId);
      if (!original) return { ok: false, message: 'سند یافت نشد.' };
      if (!reason.trim()) {
        pushToast('وارد کردن دلیل برگشت سند الزامی است.', 'warning');
        return { ok: false, message: 'دلیل الزامی است.' };
      }

      const openPeriod =
        findPeriodForDate(periods, workspaceId, demoClockDate) ??
        periods.find((p) => p.status === 'open');
      if (!openPeriod || openPeriod.status !== 'open') {
        pushToast('دوره حسابداری بازی برای ثبت سند برگشتی وجود ندارد.', 'warning');
        return { ok: false, message: 'دوره باز یافت نشد.' };
      }

      const origLines = journalLines.filter((l) => l.journalEntryId === journalId);
      const seq = nextSequenceNumber(repo.financeNumberingRules, workspaceId, 'journal');
      const rev = buildReversalJournal({
        originalEntry: original,
        originalLines: origLines,
        reversalJournalNumber: seq.formatted,
        reversalDate: demoClockDate,
        periodId: openPeriod.id,
        actorUserId,
        actorName,
        reason: reason.trim(),
        periods,
        accounts,
      });

      if (!rev.ok || !rev.data) {
        pushToast(rev.message, 'warning');
        return { ok: false, message: rev.message };
      }

      const { reversalEntry, reversalLines } = rev.data;
      updateRepo((prev) => {
        const nextSeq = nextSequenceNumber(prev.financeNumberingRules, workspaceId, 'journal');
        const finalRevEntry = { ...reversalEntry, journalNumber: nextSeq.formatted };
        return {
          ...prev,
          financeNumberingRules: nextSeq.updatedRules,
          financeJournals: [
            finalRevEntry,
            ...prev.financeJournals.map((j) =>
              j.id === original.id
                ? { ...j, status: 'reversed' as const, reversedByEntryId: finalRevEntry.id }
                : j
            ),
          ],
          financeJournalLines: [...prev.financeJournalLines, ...reversalLines],
          financeAuditEvents: [
            makeAudit(
              'journal_entry',
              original.id,
              'journal_reversed',
              `برگشت سند ${original.journalNumber} با سند معکوس ${finalRevEntry.journalNumber} — دلیل: ${reason.trim()}`,
              { reason: reason.trim() }
            ),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });

      pushToast(`سند برگشتی برای ${original.journalNumber} با تراز کامل ثبت شد.`, 'success');
      return { ok: true, message: 'سند برگشت خورد.', id: reversalEntry.id };
    },
    [guardCap, journals, periods, workspaceId, demoClockDate, journalLines, repo.financeNumberingRules, actorUserId, actorName, accounts, updateRepo, makeAudit, pushToast]
  );

  /* ==================== 3. Financial Parties & External Linking ==================== */

  const createParty = useCallback(
    (input: {
      displayName: string;
      partyType: FinancialPartyType;
      code: string;
      contactReference: string;
      phone?: string;
      email?: string;
      externalReferenceType?: ExternalPartyReferenceType | null;
      externalReferenceId?: string | null;
      sourceLabel?: string;
    }): MutationOutcome => {
      const denied = guardCap('manage_receivables');
      if (denied) return denied;
      if (!input.displayName.trim()) {
        pushToast('نام طرف حساب الزامی است.', 'warning');
        return { ok: false, message: 'نام الزامی است.' };
      }
      if (input.externalReferenceType && input.externalReferenceId) {
        const dup = parties.find(
          (p) =>
            p.externalReferenceType === input.externalReferenceType &&
            p.externalReferenceId === input.externalReferenceId
        );
        if (dup) {
          pushToast(`این رکورد قبلاً به طرف حساب مالی «${dup.displayName}» متصل شده است.`, 'warning');
          return { ok: false, message: 'اتصال تکراری مسدود شد.' };
        }
      }

      const id = finMakeId('fparty');
      const party: FinancialParty = {
        id,
        workspaceId,
        partyType: input.partyType,
        displayName: input.displayName.trim(),
        code: input.code.trim().toUpperCase() || `PTY-${Date.now().toString().slice(-4)}`,
        externalReferenceType: input.externalReferenceType ?? null,
        externalReferenceId: input.externalReferenceId ?? null,
        status: 'active',
        contactReference: input.contactReference.trim() || 'ثبت مستقیم در ماژول مالی',
        phone: input.phone?.trim(),
        email: input.email?.trim(),
        createdAt: demoClockDate,
        updatedAt: demoClockDate,
      };

      updateRepo((prev) => {
        const extraLinks: FinancialSourceLink[] =
          input.externalReferenceType && input.externalReferenceId
            ? [
                {
                  id: finMakeId('fsl'),
                  workspaceId,
                  sourceModule:
                    input.externalReferenceType === 'hrm_employee'
                      ? 'hrm'
                      : input.externalReferenceType === 'procurement_supplier'
                        ? 'procurement'
                        : 'crm',
                  sourceEntityType: input.externalReferenceType,
                  sourceEntityId: input.externalReferenceId,
                  sourceLabel: input.sourceLabel || party.displayName,
                  financeEntityType: 'financial_party',
                  financeEntityId: id,
                  recognitionType: 'explicit_party_link',
                  createdAt: demoClockDate,
                },
              ]
            : [];
        return {
          ...prev,
          financeParties: [party, ...prev.financeParties],
          financeSourceLinks: [...extraLinks, ...prev.financeSourceLinks],
          financeAuditEvents: [
            makeAudit(
              'financial_party',
              id,
              extraLinks.length > 0 ? 'source_record_linked' : 'settings_updated',
              `ثبت طرف حساب مالی «${party.displayName}» (${party.code})`
            ),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });
      pushToast(`طرف حساب «${party.displayName}» ایجاد شد.`, 'success');
      return { ok: true, message: 'طرف حساب ثبت شد.', id };
    },
    [guardCap, parties, workspaceId, demoClockDate, updateRepo, makeAudit, pushToast]
  );

  /* ==================== 4. Accounts Receivable (Sales Invoices, Receipts, Allocations, Credit Notes) ==================== */

  const saveSalesInvoice = useCallback(
    (input: {
      financialPartyId: string;
      issueDate: string;
      dueDate: string;
      projectId?: string | null;
      campaignId?: string | null;
      eventId?: string | null;
      notes?: string;
      issueImmediately: boolean;
      lines: Array<{
        description: string;
        quantity: number;
        unitPriceToman: number;
        discountToman: number;
        taxRuleId: string | null;
        revenueAccountId: string;
        costCenterId?: string | null;
      }>;
    }): MutationOutcome => {
      const denied = guardCap('manage_receivables');
      if (denied) return denied;
      if (!input.financialPartyId || input.lines.length === 0) {
        pushToast('انتخاب مشتری و ثبت حداقل یک ردیف الزامی است.', 'warning');
        return { ok: false, message: 'اطلاعات ناقص است.' };
      }

      const period = findPeriodForDate(periods, workspaceId, input.issueDate);
      if (input.issueImmediately && (!period || period.status !== 'open')) {
        pushToast('دوره حسابداری تاریخ صدور باز نیست و امکان ثبت قطعی فاکتور وجود ندارد.', 'warning');
        return { ok: false, message: 'دوره باز نیست.' };
      }

      const arAcc = findAccountByCode('1201', 'asset');
      const taxLiabAcc = findAccountByCode('2201', 'liability');
      if (input.issueImmediately && !arAcc) {
        pushToast('حساب دریافتنی تجاری (1201) فعال نیست.', 'warning');
        return { ok: false, message: 'حساب دریافتنی یافت نشد.' };
      }

      const calc = computeInvoiceTotalsWithTaxSnapshot({
        lines: input.lines.map((l) => ({
          quantity: l.quantity,
          unitPriceToman: l.unitPriceToman,
          discountToman: l.discountToman,
          taxRule: l.taxRuleId ? taxRules.find((t) => t.id === l.taxRuleId) ?? null : null,
        })),
        issueDate: input.issueDate,
      });

      const invId = finMakeId('fsinv');
      let invNum = '';
      const party = parties.find((p) => p.id === input.financialPartyId);

      updateRepo((prev) => {
        const seqInv = nextSequenceNumber(prev.financeNumberingRules, workspaceId, 'sales_invoice');
        invNum = seqInv.formatted;
        let nextRules = seqInv.updatedRules;

        let createdJournal: JournalEntry | null = null;
        let createdJournalLines: JournalLine[] = [];

        if (input.issueImmediately && period && arAcc && calc.totalToman > 0) {
          const seqJrn = nextSequenceNumber(nextRules, workspaceId, 'journal');
          nextRules = seqJrn.updatedRules;
          const jrnId = finMakeId('jrn');
          createdJournal = {
            id: jrnId,
            workspaceId,
            journalNumber: seqJrn.formatted,
            entryDate: input.issueDate,
            periodId: period.id,
            description: `صدور فاکتور فروش ${invNum} — ${party?.displayName ?? 'مشتری'}`,
            sourceType: 'sales_invoice',
            sourceId: invId,
            status: 'posted',
            createdByUserId: actorUserId,
            createdByName: actorName,
            postedByUserId: actorUserId,
            postedByName: actorName,
            postedAt: new Date().toISOString(),
            reversalOfEntryId: null,
            createdAt: demoClockDate,
          };

          // Debit AR for grand total
          createdJournalLines.push({
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: arAcc.id,
            debitToman: calc.totalToman,
            creditToman: 0,
            description: `حساب دریافتنی فاکتور ${invNum}`,
            financialPartyId: input.financialPartyId,
            costCenterId: input.lines[0]?.costCenterId ?? null,
            projectId: input.projectId ?? null,
            campaignId: input.campaignId ?? null,
          });

          // Credit Revenue per line
          input.lines.forEach((l, idx) => {
            const taxable = calc.lineResults[idx].taxableToman;
            if (taxable > 0) {
              createdJournalLines.push({
                id: finMakeId('jln'),
                journalEntryId: jrnId,
                workspaceId,
                accountId: l.revenueAccountId,
                debitToman: 0,
                creditToman: taxable,
                description: l.description.trim() || `درآمد فاکتور ${invNum}`,
                financialPartyId: input.financialPartyId,
                costCenterId: l.costCenterId ?? null,
                projectId: input.projectId ?? null,
                campaignId: input.campaignId ?? null,
              });
            }
          });

          // Credit Tax Payable if tax > 0
          if (calc.taxToman > 0 && taxLiabAcc) {
            createdJournalLines.push({
              id: finMakeId('jln'),
              journalEntryId: jrnId,
              workspaceId,
              accountId: taxLiabAcc.id,
              debitToman: 0,
              creditToman: calc.taxToman,
              description: `مالیات فاکتور فروش ${invNum}`,
              financialPartyId: input.financialPartyId,
              costCenterId: null,
              projectId: input.projectId ?? null,
              campaignId: input.campaignId ?? null,
            });
          }
        }

        const invoice: FinanceSalesInvoice = {
          id: invId,
          workspaceId,
          invoiceNumber: invNum,
          financialPartyId: input.financialPartyId,
          issueDate: input.issueDate,
          dueDate: input.dueDate,
          status: input.issueImmediately ? 'issued' : 'draft',
          subtotalToman: calc.subtotalToman,
          discountToman: calc.discountToman,
          taxToman: calc.taxToman,
          totalToman: calc.totalToman,
          taxSnapshot: calc.taxSnapshot,
          lines: input.lines.map((l, idx) => ({
            id: finMakeId('fsil'),
            salesInvoiceId: invId,
            description: l.description.trim(),
            quantity: Math.max(1, Math.round(l.quantity)),
            unitPriceToman: toIntegerToman(l.unitPriceToman),
            discountToman: calc.lineResults[idx].discountToman,
            taxRuleId: l.taxRuleId,
            taxRatePercent: calc.lineResults[idx].taxRatePercent,
            taxAmountToman: calc.lineResults[idx].taxAmountToman,
            lineTotalToman: calc.lineResults[idx].lineTotalToman,
            revenueAccountId: l.revenueAccountId,
            costCenterId: l.costCenterId ?? null,
            projectId: input.projectId ?? null,
            campaignId: input.campaignId ?? null,
          })),
          journalEntryId: createdJournal?.id ?? null,
          projectId: input.projectId ?? null,
          campaignId: input.campaignId ?? null,
          eventId: input.eventId ?? null,
          notes: input.notes?.trim(),
          createdByUserId: actorUserId,
          issuedAt: input.issueImmediately ? input.issueDate : null,
          createdAt: demoClockDate,
        };

        return {
          ...prev,
          financeNumberingRules: nextRules,
          financeSalesInvoices: [invoice, ...prev.financeSalesInvoices],
          financeJournals: createdJournal ? [createdJournal, ...prev.financeJournals] : prev.financeJournals,
          financeJournalLines: [...prev.financeJournalLines, ...createdJournalLines],
          financeAuditEvents: [
            makeAudit(
              'sales_invoice',
              invId,
              'invoice_issued',
              `${input.issueImmediately ? 'صدور قطعی' : 'ثبت پیش‌نویس'} فاکتور فروش ${invNum} به مبلغ ${calc.totalToman.toLocaleString('en-US')} تومان`
            ),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });

      pushToast(
        input.issueImmediately
          ? `فاکتور فروش ${invNum} صادر و سند حسابداری دوبل آن ثبت شد.`
          : `پیش‌نویس فاکتور فروش ${invNum} ذخیره شد.`,
        'success'
      );
      return { ok: true, message: 'فاکتور فروش ثبت شد.', id: invId };
    },
    [guardCap, periods, workspaceId, findAccountByCode, taxRules, parties, updateRepo, actorUserId, actorName, demoClockDate, makeAudit, pushToast]
  );

  const recordCustomerReceipt = useCallback(
    (input: {
      financialPartyId: string;
      treasuryAccountId: string;
      receiptDate: string;
      amountToman: number;
      methodLabel: string;
      referenceCode: string;
      notes?: string;
      allocateToInvoiceId?: string | null;
    }): MutationOutcome => {
      const denied = guardCap('manage_receivables');
      if (denied) return denied;

      const amt = toIntegerToman(input.amountToman);
      if (amt <= 0) {
        pushToast('مبلغ دریافت باید بزرگ‌تر از صفر باشد.', 'warning');
        return { ok: false, message: 'مبلغ نامعتبر است.' };
      }

      const period = findPeriodForDate(periods, workspaceId, input.receiptDate);
      if (!period || period.status !== 'open') {
        pushToast('دوره حسابداری تاریخ دریافت باز نیست.', 'warning');
        return { ok: false, message: 'دوره باز نیست.' };
      }

      const trAcc = treasuryAccounts.find((t) => t.id === input.treasuryAccountId);
      const arAcc = findAccountByCode('1201', 'asset');
      if (!trAcc || !arAcc) {
        pushToast('حساب خزانه یا حساب دریافتنی معتبر یافت نشد.', 'warning');
        return { ok: false, message: 'حساب یافت نشد.' };
      }

      const rcpId = finMakeId('rcp');
      const trTxId = finMakeId('trtx');
      const jrnId = finMakeId('jrn');
      let rcpNum = '';
      const party = parties.find((p) => p.id === input.financialPartyId);

      updateRepo((prev) => {
        const seqRcp = nextSequenceNumber(prev.financeNumberingRules, workspaceId, 'receipt');
        rcpNum = seqRcp.formatted;
        const seqJrn = nextSequenceNumber(seqRcp.updatedRules, workspaceId, 'journal');

        const journal: JournalEntry = {
          id: jrnId,
          workspaceId,
          journalNumber: seqJrn.formatted,
          entryDate: input.receiptDate,
          periodId: period.id,
          description: `رسید دریافت از مشتری ${rcpNum} — ${party?.displayName ?? ''}`,
          sourceType: 'customer_receipt',
          sourceId: rcpId,
          status: 'posted',
          createdByUserId: actorUserId,
          createdByName: actorName,
          postedByUserId: actorUserId,
          postedByName: actorName,
          postedAt: new Date().toISOString(),
          reversalOfEntryId: null,
          createdAt: demoClockDate,
        };

        const jLines: JournalLine[] = [
          {
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: trAcc.relatedLedgerAccountId,
            debitToman: amt,
            creditToman: 0,
            description: `واریز رسید ${rcpNum} به ${trAcc.name}`,
            financialPartyId: input.financialPartyId,
            costCenterId: null,
            projectId: null,
            campaignId: null,
          },
          {
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: arAcc.id,
            debitToman: 0,
            creditToman: amt,
            description: `بستانکار حساب دریافتنی — ${rcpNum}`,
            financialPartyId: input.financialPartyId,
            costCenterId: null,
            projectId: null,
            campaignId: null,
          },
        ];

        const trTx: TreasuryTransaction = {
          id: trTxId,
          workspaceId,
          treasuryAccountId: trAcc.id,
          transactionType: 'inflow',
          amountToman: amt,
          transactionDate: input.receiptDate,
          financialPartyId: input.financialPartyId,
          cashFlowClass: 'operating',
          sourceType: 'customer_receipt',
          sourceId: rcpId,
          description: `دریافت از ${party?.displayName ?? 'مشتری'} (${rcpNum})`,
          referenceCode: input.referenceCode.trim() || rcpNum,
          status: 'confirmed',
          journalEntryId: jrnId,
          createdAt: demoClockDate,
        };

        const receipt: CustomerReceipt = {
          id: rcpId,
          workspaceId,
          receiptNumber: rcpNum,
          financialPartyId: input.financialPartyId,
          treasuryAccountId: trAcc.id,
          receiptDate: input.receiptDate,
          amountToman: amt,
          methodLabel: input.methodLabel || 'حواله بانکی',
          referenceCode: input.referenceCode.trim() || rcpNum,
          status: 'confirmed',
          journalEntryId: jrnId,
          treasuryTransactionId: trTxId,
          notes: input.notes?.trim(),
          createdByUserId: actorUserId,
          createdAt: demoClockDate,
        };

        const nextAllocs = [...prev.financeReceivableAllocations];
        let nextSalesInvoices = prev.financeSalesInvoices;
        if (input.allocateToInvoiceId) {
          const targetInv = prev.financeSalesInvoices.find((i) => i.id === input.allocateToInvoiceId);
          if (targetInv && targetInv.financialPartyId === input.financialPartyId) {
            const settle = computeSalesInvoiceSettlement({
              invoice: targetInv,
              allocations: prev.financeReceivableAllocations,
              creditNotes: prev.financeSalesCreditNotes,
              asOfDate: demoClockDate,
            });
            const allocAmt = Math.min(amt, settle.outstandingToman);
            if (allocAmt > 0) {
              const newAlloc: ReceivableAllocation = {
                id: finMakeId('ralloc'),
                workspaceId,
                receiptId: rcpId,
                salesInvoiceId: targetInv.id,
                amountToman: allocAmt,
                status: 'active',
                createdAt: demoClockDate,
              };
              nextAllocs.unshift(newAlloc);
              const updatedSettle = computeSalesInvoiceSettlement({
                invoice: targetInv,
                allocations: nextAllocs,
                creditNotes: prev.financeSalesCreditNotes,
                asOfDate: demoClockDate,
              });
              nextSalesInvoices = prev.financeSalesInvoices.map((inv) =>
                inv.id === targetInv.id ? { ...inv, status: updatedSettle.derivedStatus } : inv
              );
            }
          }
        }

        return {
          ...prev,
          financeNumberingRules: seqJrn.updatedRules,
          financeCustomerReceipts: [receipt, ...prev.financeCustomerReceipts],
          financeTreasuryTransactions: [trTx, ...prev.financeTreasuryTransactions],
          financeJournals: [journal, ...prev.financeJournals],
          financeJournalLines: [...prev.financeJournalLines, ...jLines],
          financeReceivableAllocations: nextAllocs,
          financeSalesInvoices: nextSalesInvoices,
          financeAuditEvents: [
            makeAudit(
              'customer_receipt',
              rcpId,
              'receipt_allocated',
              `ثبت رسید دریافت ${rcpNum} به مبلغ ${amt.toLocaleString('en-US')} تومان`
            ),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });

      pushToast(`رسید دریافت ${rcpNum} با سند حسابداری و گردش خزانه ثبت شد.`, 'success');
      return { ok: true, message: 'رسید دریافت ثبت شد.', id: rcpId };
    },
    [guardCap, periods, workspaceId, treasuryAccounts, findAccountByCode, parties, updateRepo, actorUserId, actorName, demoClockDate, makeAudit, pushToast]
  );

  const allocateReceiptToInvoice = useCallback(
    (receiptId: string, salesInvoiceId: string, amountToman: number): MutationOutcome => {
      const denied = guardCap('manage_receivables');
      if (denied) return denied;
      const receipt = customerReceipts.find((r) => r.id === receiptId);
      const invoice = salesInvoices.find((i) => i.id === salesInvoiceId);
      if (!receipt || !invoice) return { ok: false, message: 'رسید یا فاکتور یافت نشد.' };

      const check = validateReceivableAllocation({
        receipt,
        invoice,
        amountToman,
        existingAllocations: receivableAllocations,
        creditNotes: salesCreditNotes,
        asOfDate: demoClockDate,
      });
      if (!check.ok) {
        pushToast(check.message, 'warning');
        return { ok: false, message: check.message };
      }

      const alloc: ReceivableAllocation = {
        id: finMakeId('ralloc'),
        workspaceId,
        receiptId,
        salesInvoiceId,
        amountToman: toIntegerToman(amountToman),
        status: 'active',
        createdAt: demoClockDate,
      };

      updateRepo((prev) => {
        const nextAllocs = [alloc, ...prev.financeReceivableAllocations];
        const updatedSettle = computeSalesInvoiceSettlement({
          invoice,
          allocations: nextAllocs,
          creditNotes: prev.financeSalesCreditNotes,
          asOfDate: demoClockDate,
        });
        return {
          ...prev,
          financeReceivableAllocations: nextAllocs,
          financeSalesInvoices: prev.financeSalesInvoices.map((i) =>
            i.id === invoice.id ? { ...i, status: updatedSettle.derivedStatus } : i
          ),
          financeAuditEvents: [
            makeAudit(
              'receivable_allocation',
              alloc.id,
              'receipt_allocated',
              `تخصیص ${alloc.amountToman.toLocaleString('en-US')} تومان از ${receipt.receiptNumber} به فاکتور ${invoice.invoiceNumber}`
            ),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });
      pushToast(`تخصیص دریافت به فاکتور ${invoice.invoiceNumber} انجام شد.`, 'success');
      return { ok: true, message: 'تخصیص انجام شد.', id: alloc.id };
    },
    [guardCap, customerReceipts, salesInvoices, receivableAllocations, salesCreditNotes, demoClockDate, workspaceId, updateRepo, makeAudit, pushToast]
  );

  const reverseReceivableAllocation = useCallback(
    (allocationId: string, reason: string): MutationOutcome => {
      const denied = guardCap('manage_receivables');
      if (denied) return denied;
      const alloc = receivableAllocations.find((a) => a.id === allocationId);
      if (!alloc || alloc.status !== 'active') return { ok: false, message: 'تخصیص فعال یافت نشد.' };

      updateRepo((prev) => {
        const nextAllocs = prev.financeReceivableAllocations.map((a) =>
          a.id === allocationId
            ? { ...a, status: 'reversed' as const, reversedAt: demoClockDate, reversalReason: reason }
            : a
        );
        const inv = prev.financeSalesInvoices.find((i) => i.id === alloc.salesInvoiceId);
        const nextInvs = inv
          ? prev.financeSalesInvoices.map((i) =>
              i.id === inv.id
                ? {
                    ...i,
                    status: computeSalesInvoiceSettlement({
                      invoice: inv,
                      allocations: nextAllocs,
                      creditNotes: prev.financeSalesCreditNotes,
                      asOfDate: demoClockDate,
                    }).derivedStatus,
                  }
                : i
            )
          : prev.financeSalesInvoices;
        return {
          ...prev,
          financeReceivableAllocations: nextAllocs,
          financeSalesInvoices: nextInvs,
          financeAuditEvents: [
            makeAudit('receivable_allocation', allocationId, 'receipt_allocated', `برگشت تخصیص دریافت: ${reason}`),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });
      pushToast('تخصیص دریافت برگشت خورد و مانده فاکتور به‌روزرسانی شد.', 'success');
      return { ok: true, message: 'تخصیص برگشت خورد.' };
    },
    [guardCap, receivableAllocations, updateRepo, demoClockDate, makeAudit, pushToast]
  );

  const issueSalesCreditNote = useCallback(
    (salesInvoiceId: string, amountToman: number, reason: string): MutationOutcome => {
      const denied = guardCap('manage_receivables');
      if (denied) return denied;
      const inv = salesInvoices.find((i) => i.id === salesInvoiceId);
      if (!inv) return { ok: false, message: 'فاکتور یافت نشد.' };
      const amt = toIntegerToman(amountToman);
      const settle = salesInvoiceSettlementMap.get(inv.id);
      if (amt <= 0 || !settle || amt > settle.outstandingToman) {
        pushToast('مبلغ اعلامیه بستانکار باید مثبت و حداکثر برابر مانده باز فاکتور باشد.', 'warning');
        return { ok: false, message: 'مبلغ نامعتبر است.' };
      }

      const period = findPeriodForDate(periods, workspaceId, demoClockDate);
      const arAcc = findAccountByCode('1201', 'asset');
      const revAcc = findAccountByCode('4101', 'revenue');
      if (!period || period.status !== 'open' || !arAcc || !revAcc) {
        pushToast('دوره باز یا حساب‌های دفتر کل برای ثبت اعلامیه یافت نشد.', 'warning');
        return { ok: false, message: 'دوره باز نیست.' };
      }

      const cnId = finMakeId('scn');
      const jrnId = finMakeId('jrn');

      updateRepo((prev) => {
        const seqCn = nextSequenceNumber(prev.financeNumberingRules, workspaceId, 'credit_note');
        const seqJrn = nextSequenceNumber(seqCn.updatedRules, workspaceId, 'journal');
        const cn: SalesCreditNote = {
          id: cnId,
          workspaceId,
          creditNoteNumber: seqCn.formatted,
          salesInvoiceId: inv.id,
          financialPartyId: inv.financialPartyId,
          issueDate: demoClockDate,
          amountToman: amt,
          reason: reason.trim() || 'تعدیل و تخفیف پس از فروش',
          status: 'issued',
          journalEntryId: jrnId,
          createdAt: demoClockDate,
        };
        const journal: JournalEntry = {
          id: jrnId,
          workspaceId,
          journalNumber: seqJrn.formatted,
          entryDate: demoClockDate,
          periodId: period.id,
          description: `اعلامیه بستانکار فروش ${cn.creditNoteNumber} بابت ${inv.invoiceNumber}`,
          sourceType: 'sales_credit_note',
          sourceId: cnId,
          status: 'posted',
          createdByUserId: actorUserId,
          createdByName: actorName,
          postedByUserId: actorUserId,
          postedByName: actorName,
          postedAt: new Date().toISOString(),
          reversalOfEntryId: null,
          createdAt: demoClockDate,
        };
        const lines: JournalLine[] = [
          {
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: revAcc.id,
            debitToman: amt,
            creditToman: 0,
            description: `کاهش درآمد — ${cn.creditNoteNumber}`,
            financialPartyId: inv.financialPartyId,
            costCenterId: null,
            projectId: inv.projectId,
            campaignId: inv.campaignId,
          },
          {
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: arAcc.id,
            debitToman: 0,
            creditToman: amt,
            description: `کاهش دریافتنی مشتری — ${inv.invoiceNumber}`,
            financialPartyId: inv.financialPartyId,
            costCenterId: null,
            projectId: inv.projectId,
            campaignId: inv.campaignId,
          },
        ];
        const nextCns = [cn, ...prev.financeSalesCreditNotes];
        const updatedSettle = computeSalesInvoiceSettlement({
          invoice: inv,
          allocations: prev.financeReceivableAllocations,
          creditNotes: nextCns,
          asOfDate: demoClockDate,
        });
        return {
          ...prev,
          financeNumberingRules: seqJrn.updatedRules,
          financeSalesCreditNotes: nextCns,
          financeSalesInvoices: prev.financeSalesInvoices.map((i) =>
            i.id === inv.id ? { ...i, status: updatedSettle.derivedStatus } : i
          ),
          financeJournals: [journal, ...prev.financeJournals],
          financeJournalLines: [...prev.financeJournalLines, ...lines],
          financeAuditEvents: [
            makeAudit('sales_credit_note', cnId, 'invoice_issued', `صدور اعلامیه بستانکار ${cn.creditNoteNumber}`),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });

      pushToast('اعلامیه بستانکار فروش با سند معکوس ثبت شد.', 'success');
      return { ok: true, message: 'اعلامیه بستانکار صادر شد.', id: cnId };
    },
    [guardCap, salesInvoices, salesInvoiceSettlementMap, periods, workspaceId, demoClockDate, findAccountByCode, updateRepo, actorUserId, actorName, makeAudit, pushToast]
  );

  /* ==================== 5. Accounts Payable & Procurement Integration ==================== */

  const savePurchaseInvoice = useCallback(
    (input: {
      financialPartyId: string;
      issueDate: string;
      dueDate: string;
      costCenterId?: string | null;
      projectId?: string | null;
      campaignId?: string | null;
      procurementSupplierInvoiceId?: string | null;
      procurementPoId?: string | null;
      notes?: string;
      recognizeImmediately: boolean;
      lines: Array<{
        description: string;
        quantity: number;
        unitCostToman: number;
        discountToman: number;
        taxRuleId: string | null;
        expenseOrAssetAccountId: string;
      }>;
    }): MutationOutcome => {
      const denied = guardCap('manage_payables');
      if (denied) return denied;

      if (input.procurementSupplierInvoiceId) {
        const idem = checkProcurementPayableIdempotency({
          workspaceId,
          procurementSupplierInvoiceId: input.procurementSupplierInvoiceId,
          existingPurchaseInvoices: purchaseInvoices,
        });
        if (!idem.ok) {
          pushToast(idem.message, 'warning');
          return { ok: false, message: idem.message };
        }
      }

      const period = findPeriodForDate(periods, workspaceId, input.issueDate);
      const apAcc = findAccountByCode('2101', 'liability');
      if (input.recognizeImmediately && (!period || period.status !== 'open' || !apAcc)) {
        pushToast('دوره باز یا حساب پرداختنی تأمین‌کنندگان (2101) آماده نیست.', 'warning');
        return { ok: false, message: 'دوره یا حساب پرداختنی نامعتبر است.' };
      }

      const calc = computeInvoiceTotalsWithTaxSnapshot({
        lines: input.lines.map((l) => ({
          quantity: l.quantity,
          unitPriceToman: l.unitCostToman,
          discountToman: l.discountToman,
          taxRule: l.taxRuleId ? taxRules.find((t) => t.id === l.taxRuleId) ?? null : null,
        })),
        issueDate: input.issueDate,
      });

      const pinvId = finMakeId('fpinv');
      let pinvNum = '';
      const party = parties.find((p) => p.id === input.financialPartyId);

      updateRepo((prev) => {
        const seqPinv = nextSequenceNumber(prev.financeNumberingRules, workspaceId, 'purchase_invoice');
        pinvNum = seqPinv.formatted;
        let nextRules = seqPinv.updatedRules;

        let createdJournal: JournalEntry | null = null;
        const createdLines: JournalLine[] = [];

        if (input.recognizeImmediately && period && apAcc && calc.totalToman > 0) {
          const seqJrn = nextSequenceNumber(nextRules, workspaceId, 'journal');
          nextRules = seqJrn.updatedRules;
          const jrnId = finMakeId('jrn');
          createdJournal = {
            id: jrnId,
            workspaceId,
            journalNumber: seqJrn.formatted,
            entryDate: input.issueDate,
            periodId: period.id,
            description: `شناسایی بدهی فاکتور خرید ${pinvNum} — ${party?.displayName ?? 'تأمین‌کننده'}`,
            sourceType: 'purchase_invoice',
            sourceId: pinvId,
            status: 'posted',
            createdByUserId: actorUserId,
            createdByName: actorName,
            postedByUserId: actorUserId,
            postedByName: actorName,
            postedAt: new Date().toISOString(),
            reversalOfEntryId: null,
            createdAt: demoClockDate,
          };

          input.lines.forEach((l, idx) => {
            const lineAmt = calc.lineResults[idx].lineTotalToman;
            if (lineAmt > 0) {
              createdLines.push({
                id: finMakeId('jln'),
                journalEntryId: jrnId,
                workspaceId,
                accountId: l.expenseOrAssetAccountId,
                debitToman: lineAmt,
                creditToman: 0,
                description: l.description.trim() || `هزینه خرید ${pinvNum}`,
                financialPartyId: input.financialPartyId,
                costCenterId: input.costCenterId ?? null,
                projectId: input.projectId ?? null,
                campaignId: input.campaignId ?? null,
              });
            }
          });
          createdLines.push({
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: apAcc.id,
            debitToman: 0,
            creditToman: calc.totalToman,
            description: `حساب پرداختنی تأمین‌کننده — ${pinvNum}`,
            financialPartyId: input.financialPartyId,
            costCenterId: input.costCenterId ?? null,
            projectId: input.projectId ?? null,
            campaignId: input.campaignId ?? null,
          });
        }

        const pinv: FinancePurchaseInvoice = {
          id: pinvId,
          workspaceId,
          invoiceNumber: pinvNum,
          financialPartyId: input.financialPartyId,
          issueDate: input.issueDate,
          dueDate: input.dueDate,
          status: input.recognizeImmediately ? 'recognized' : 'draft',
          subtotalToman: calc.subtotalToman,
          discountToman: calc.discountToman,
          taxToman: calc.taxToman,
          totalToman: calc.totalToman,
          taxSnapshot: calc.taxSnapshot,
          lines: input.lines.map((l, idx) => ({
            id: finMakeId('fpil'),
            purchaseInvoiceId: pinvId,
            description: l.description.trim(),
            quantity: Math.max(1, Math.round(l.quantity)),
            unitCostToman: toIntegerToman(l.unitCostToman),
            discountToman: calc.lineResults[idx].discountToman,
            taxRuleId: l.taxRuleId,
            taxRatePercent: calc.lineResults[idx].taxRatePercent,
            taxAmountToman: calc.lineResults[idx].taxAmountToman,
            lineTotalToman: calc.lineResults[idx].lineTotalToman,
            expenseOrAssetAccountId: l.expenseOrAssetAccountId,
            costCenterId: input.costCenterId ?? null,
            projectId: input.projectId ?? null,
            campaignId: input.campaignId ?? null,
          })),
          journalEntryId: createdJournal?.id ?? null,
          procurementSupplierInvoiceId: input.procurementSupplierInvoiceId ?? null,
          procurementPoId: input.procurementPoId ?? null,
          matchingStatus: input.procurementSupplierInvoiceId ? 'matched' : 'not_applicable',
          costCenterId: input.costCenterId ?? null,
          projectId: input.projectId ?? null,
          campaignId: input.campaignId ?? null,
          notes: input.notes?.trim(),
          createdByUserId: actorUserId,
          approvedByUserId: input.recognizeImmediately ? actorUserId : null,
          createdAt: demoClockDate,
        };

        const extraLinks: FinancialSourceLink[] = input.procurementSupplierInvoiceId
          ? [
              {
                id: finMakeId('fsl'),
                workspaceId,
                sourceModule: 'procurement',
                sourceEntityType: 'supplier_invoice',
                sourceEntityId: input.procurementSupplierInvoiceId,
                sourceLabel: `${pinvNum} — ${party?.displayName ?? 'تأمین‌کننده'}`,
                financeEntityType: 'purchase_invoice',
                financeEntityId: pinvId,
                recognitionType: 'payable_recognition',
                createdAt: demoClockDate,
              },
            ]
          : [];

        return {
          ...prev,
          financeNumberingRules: nextRules,
          financePurchaseInvoices: [pinv, ...prev.financePurchaseInvoices],
          financeJournals: createdJournal ? [createdJournal, ...prev.financeJournals] : prev.financeJournals,
          financeJournalLines: [...prev.financeJournalLines, ...createdLines],
          financeSourceLinks: [...extraLinks, ...prev.financeSourceLinks],
          financeAuditEvents: [
            makeAudit(
              'purchase_invoice',
              pinvId,
              'payable_recognized',
              `${input.recognizeImmediately ? 'شناسایی قطعی بدهی' : 'ذخیره پیش‌نویس'} فاکتور خرید ${pinvNum} به مبلغ ${calc.totalToman.toLocaleString('en-US')} تومان`
            ),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });

      pushToast(`فاکتور خرید ${pinvNum} با موفقیت ثبت شد.`, 'success');
      return { ok: true, message: 'فاکتور خرید ثبت شد.', id: pinvId };
    },
    [guardCap, workspaceId, purchaseInvoices, periods, findAccountByCode, taxRules, parties, updateRepo, actorUserId, actorName, demoClockDate, makeAudit, pushToast]
  );

  const importProcurementInvoice = useCallback(
    (adminPurchaseInvoiceId: string): MutationOutcome => {
      const src = adminStore.purchaseInvoices.find((p) => p.id === adminPurchaseInvoiceId);
      if (!src) return { ok: false, message: 'فاکتور تأمین‌کننده در تدارکات یافت نشد.' };

      const idem = checkProcurementPayableIdempotency({
        workspaceId,
        procurementSupplierInvoiceId: src.id,
        existingPurchaseInvoices: purchaseInvoices,
      });
      if (!idem.ok) {
        pushToast(idem.message, 'warning');
        return { ok: false, message: idem.message };
      }

      // Ensure supplier party exists
      let supplierParty = parties.find(
        (p) => p.externalReferenceId === src.supplierId || p.displayName === src.supplierName
      );
      if (!supplierParty) {
        const created = createParty({
          displayName: src.supplierName,
          partyType: 'supplier',
          code: `SUP-${src.supplierId.slice(-4).toUpperCase()}`,
          contactReference: 'شناسایی خودکار از ماژول خرید و تدارکات',
          externalReferenceType: 'procurement_supplier',
          externalReferenceId: src.supplierId,
          sourceLabel: src.supplierName,
        });
        if (!created.ok || !created.id) return created;
        supplierParty = { id: created.id } as FinancialParty;
      }

      const expAcc = findAccountByCode('5101', 'expense');
      return savePurchaseInvoice({
        financialPartyId: supplierParty.id,
        issueDate: demoClockDate,
        dueDate: advanceDateByFrequency(demoClockDate, 'monthly'),
        procurementSupplierInvoiceId: src.id,
        notes: `شناسایی یکتای بدهی از فاکتور تدارکات ${src.purchaseNumber} (${src.dateJalali})`,
        recognizeImmediately: true,
        lines: src.items.map((it) => ({
          description: it.productName,
          quantity: it.quantity,
          unitCostToman: Math.round(it.unitCost),
          discountToman: 0,
          taxRuleId: null,
          expenseOrAssetAccountId: expAcc?.id ?? accounts[0]?.id ?? '',
        })),
      });
    },
    [adminStore.purchaseInvoices, workspaceId, purchaseInvoices, pushToast, parties, createParty, findAccountByCode, savePurchaseInvoice, demoClockDate, accounts]
  );

  const recordSupplierPayment = useCallback(
    (input: {
      financialPartyId: string;
      treasuryAccountId: string;
      paymentDate: string;
      amountToman: number;
      methodLabel: string;
      referenceCode: string;
      notes?: string;
      allocateToInvoiceId?: string | null;
    }): MutationOutcome => {
      const denied = guardCap('manage_payables');
      if (denied) return denied;
      const amt = toIntegerToman(input.amountToman);
      if (amt <= 0) {
        pushToast('مبلغ پرداخت باید مثبت باشد.', 'warning');
        return { ok: false, message: 'مبلغ نامعتبر است.' };
      }

      const period = findPeriodForDate(periods, workspaceId, input.paymentDate);
      const trAcc = treasuryAccounts.find((t) => t.id === input.treasuryAccountId);
      const apAcc = findAccountByCode('2101', 'liability');
      if (!period || period.status !== 'open' || !trAcc || !apAcc) {
        pushToast('دوره باز یا حساب‌های پرداختنی/خزانه آماده نیست.', 'warning');
        return { ok: false, message: 'شرایط ثبت پرداخت برقرار نیست.' };
      }

      const payId = finMakeId('spay');
      const trTxId = finMakeId('trtx');
      const jrnId = finMakeId('jrn');
      let payNum = '';
      const party = parties.find((p) => p.id === input.financialPartyId);

      updateRepo((prev) => {
        const seqPay = nextSequenceNumber(prev.financeNumberingRules, workspaceId, 'payment');
        payNum = seqPay.formatted;
        const seqJrn = nextSequenceNumber(seqPay.updatedRules, workspaceId, 'journal');

        const journal: JournalEntry = {
          id: jrnId,
          workspaceId,
          journalNumber: seqJrn.formatted,
          entryDate: input.paymentDate,
          periodId: period.id,
          description: `پرداخت به تأمین‌کننده ${payNum} — ${party?.displayName ?? ''}`,
          sourceType: 'supplier_payment',
          sourceId: payId,
          status: 'posted',
          createdByUserId: actorUserId,
          createdByName: actorName,
          postedByUserId: actorUserId,
          postedByName: actorName,
          postedAt: new Date().toISOString(),
          reversalOfEntryId: null,
          createdAt: demoClockDate,
        };
        const jLines: JournalLine[] = [
          {
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: apAcc.id,
            debitToman: amt,
            creditToman: 0,
            description: `تسویه حساب پرداختنی — ${payNum}`,
            financialPartyId: input.financialPartyId,
            costCenterId: null,
            projectId: null,
            campaignId: null,
          },
          {
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: trAcc.relatedLedgerAccountId,
            debitToman: 0,
            creditToman: amt,
            description: `برداشت از ${trAcc.name} — ${payNum}`,
            financialPartyId: input.financialPartyId,
            costCenterId: null,
            projectId: null,
            campaignId: null,
          },
        ];

        const trTx: TreasuryTransaction = {
          id: trTxId,
          workspaceId,
          treasuryAccountId: trAcc.id,
          transactionType: 'outflow',
          amountToman: amt,
          transactionDate: input.paymentDate,
          financialPartyId: input.financialPartyId,
          cashFlowClass: 'operating',
          sourceType: 'supplier_payment',
          sourceId: payId,
          description: `پرداخت به ${party?.displayName ?? 'تأمین‌کننده'} (${payNum})`,
          referenceCode: input.referenceCode.trim() || payNum,
          status: 'confirmed',
          journalEntryId: jrnId,
          createdAt: demoClockDate,
        };

        const payment: SupplierPayment = {
          id: payId,
          workspaceId,
          paymentNumber: payNum,
          financialPartyId: input.financialPartyId,
          treasuryAccountId: trAcc.id,
          paymentDate: input.paymentDate,
          amountToman: amt,
          methodLabel: input.methodLabel || 'حواله بانکی',
          referenceCode: input.referenceCode.trim() || payNum,
          status: 'confirmed',
          journalEntryId: jrnId,
          treasuryTransactionId: trTxId,
          notes: input.notes?.trim(),
          createdByUserId: actorUserId,
          createdAt: demoClockDate,
        };

        const nextAllocs = [...prev.financePayableAllocations];
        let nextPinvs = prev.financePurchaseInvoices;
        if (input.allocateToInvoiceId) {
          const target = prev.financePurchaseInvoices.find((p) => p.id === input.allocateToInvoiceId);
          if (target && target.financialPartyId === input.financialPartyId) {
            const settle = computePurchaseInvoiceSettlement({
              invoice: target,
              allocations: prev.financePayableAllocations,
              creditNotes: prev.financeSupplierCreditNotes,
              asOfDate: demoClockDate,
            });
            const allocAmt = Math.min(amt, settle.outstandingToman);
            if (allocAmt > 0) {
              nextAllocs.unshift({
                id: finMakeId('palloc'),
                workspaceId,
                paymentId: payId,
                purchaseInvoiceId: target.id,
                amountToman: allocAmt,
                status: 'active',
                createdAt: demoClockDate,
              });
              const updated = computePurchaseInvoiceSettlement({
                invoice: target,
                allocations: nextAllocs,
                creditNotes: prev.financeSupplierCreditNotes,
                asOfDate: demoClockDate,
              });
              nextPinvs = prev.financePurchaseInvoices.map((i) =>
                i.id === target.id ? { ...i, status: updated.derivedStatus } : i
              );
            }
          }
        }

        return {
          ...prev,
          financeNumberingRules: seqJrn.updatedRules,
          financeSupplierPayments: [payment, ...prev.financeSupplierPayments],
          financeTreasuryTransactions: [trTx, ...prev.financeTreasuryTransactions],
          financeJournals: [journal, ...prev.financeJournals],
          financeJournalLines: [...prev.financeJournalLines, ...jLines],
          financePayableAllocations: nextAllocs,
          financePurchaseInvoices: nextPinvs,
          financeAuditEvents: [
            makeAudit(
              'supplier_payment',
              payId,
              'payment_recorded',
              `ثبت پرداخت تأمین‌کننده ${payNum} به مبلغ ${amt.toLocaleString('en-US')} تومان`
            ),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });

      pushToast(`پرداخت ${payNum} با سند حسابداری و گردش خزانه ثبت شد.`, 'success');
      return { ok: true, message: 'پرداخت ثبت شد.', id: payId };
    },
    [guardCap, periods, workspaceId, treasuryAccounts, findAccountByCode, parties, updateRepo, actorUserId, actorName, demoClockDate, makeAudit, pushToast]
  );

  const allocatePaymentToInvoice = useCallback(
    (paymentId: string, purchaseInvoiceId: string, amountToman: number): MutationOutcome => {
      const denied = guardCap('manage_payables');
      if (denied) return denied;
      const payment = supplierPayments.find((p) => p.id === paymentId);
      const invoice = purchaseInvoices.find((i) => i.id === purchaseInvoiceId);
      if (!payment || !invoice) return { ok: false, message: 'پرداخت یا فاکتور خرید یافت نشد.' };

      const check = validatePayableAllocation({
        payment,
        invoice,
        amountToman,
        existingAllocations: payableAllocations,
        creditNotes: supplierCreditNotes,
        asOfDate: demoClockDate,
      });
      if (!check.ok) {
        pushToast(check.message, 'warning');
        return { ok: false, message: check.message };
      }

      const alloc: PayableAllocation = {
        id: finMakeId('palloc'),
        workspaceId,
        paymentId,
        purchaseInvoiceId,
        amountToman: toIntegerToman(amountToman),
        status: 'active',
        createdAt: demoClockDate,
      };
      updateRepo((prev) => {
        const nextAllocs = [alloc, ...prev.financePayableAllocations];
        const updated = computePurchaseInvoiceSettlement({
          invoice,
          allocations: nextAllocs,
          creditNotes: prev.financeSupplierCreditNotes,
          asOfDate: demoClockDate,
        });
        return {
          ...prev,
          financePayableAllocations: nextAllocs,
          financePurchaseInvoices: prev.financePurchaseInvoices.map((i) =>
            i.id === invoice.id ? { ...i, status: updated.derivedStatus } : i
          ),
          financeAuditEvents: [
            makeAudit(
              'payable_allocation',
              alloc.id,
              'payment_recorded',
              `تخصیص ${alloc.amountToman.toLocaleString('en-US')} تومان از ${payment.paymentNumber} به ${invoice.invoiceNumber}`
            ),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });
      pushToast(`پرداخت به فاکتور خرید ${invoice.invoiceNumber} تخصیص یافت.`, 'success');
      return { ok: true, message: 'تخصیص انجام شد.', id: alloc.id };
    },
    [guardCap, supplierPayments, purchaseInvoices, payableAllocations, supplierCreditNotes, demoClockDate, workspaceId, updateRepo, makeAudit, pushToast]
  );

  /* ==================== 6. Treasury, Transfers & Reconciliation ==================== */

  const createTreasuryAccount = useCallback(
    (input: {
      name: string;
      accountType: TreasuryAccountType;
      bankDisplayName?: string;
      fictionalAccountRef?: string;
      fictionalIbanRef?: string;
      notes?: string;
    }): MutationOutcome => {
      const denied = guardCap('manage_treasury');
      if (denied) return denied;
      if (!input.name.trim()) {
        pushToast('نام حساب خزانه الزامی است.', 'warning');
        return { ok: false, message: 'نام الزامی است.' };
      }

      const parentBank = accounts.find((a) => a.code === '1100') ?? accounts.find((a) => a.accountType === 'asset');
      const nextCode = `11${30 + treasuryAccounts.length}`;
      const ledgerId = finMakeId('facc');
      const trId = finMakeId('tracc');

      const ledgerAcc: FinanceAccount = {
        id: ledgerId,
        workspaceId,
        code: nextCode,
        name: `حساب خزانه: ${input.name.trim()}`,
        accountType: 'asset',
        parentAccountId: parentBank?.id ?? null,
        normalBalance: 'debit',
        postingAllowed: true,
        status: 'active',
        createdAt: demoClockDate,
        updatedAt: demoClockDate,
      };
      const trAcc: TreasuryAccount = {
        id: trId,
        workspaceId,
        name: input.name.trim(),
        accountType: input.accountType,
        relatedLedgerAccountId: ledgerId,
        currency: 'TOMAN',
        bankDisplayName: input.bankDisplayName?.trim() || 'حساب دمو',
        fictionalAccountRef: input.fictionalAccountRef?.trim() || `DEMO-${nextCode}`,
        fictionalIbanRef: input.fictionalIbanRef?.trim(),
        status: 'active',
        notes: input.notes?.trim(),
        createdAt: demoClockDate,
      };

      updateRepo((prev) => ({
        ...prev,
        financeAccounts: [...prev.financeAccounts, ledgerAcc],
        financeTreasuryAccounts: [trAcc, ...prev.financeTreasuryAccounts],
        financeAuditEvents: [
          makeAudit('treasury_account', trId, 'account_created', `ایجاد حساب خزانه «${trAcc.name}» و اتصال به حساب کل ${nextCode}`),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast(`حساب خزانه «${trAcc.name}» ایجاد و به دفتر کل متصل شد.`, 'success');
      return { ok: true, message: 'حساب خزانه ایجاد شد.', id: trId };
    },
    [guardCap, accounts, treasuryAccounts.length, workspaceId, demoClockDate, updateRepo, makeAudit, pushToast]
  );

  const executeTreasuryTransfer = useCallback(
    (input: {
      sourceTreasuryAccountId: string;
      destinationTreasuryAccountId: string;
      amountToman: number;
      transferDate: string;
      description: string;
      referenceCode: string;
      idempotencyKey?: string;
    }): MutationOutcome => {
      const denied = guardCap('manage_treasury');
      if (denied) return denied;

      const idemKey =
        input.idempotencyKey?.trim() ||
        `trf-${input.sourceTreasuryAccountId}-${input.destinationTreasuryAccountId}-${input.amountToman}-${input.transferDate}-${input.referenceCode}`;

      const check = validateTreasuryTransfer({
        workspaceId,
        sourceTreasuryAccountId: input.sourceTreasuryAccountId,
        destinationTreasuryAccountId: input.destinationTreasuryAccountId,
        amountToman: input.amountToman,
        idempotencyKey: idemKey,
        treasuryAccounts,
        existingTransfers: treasuryTransfers,
      });
      if (!check.ok) {
        pushToast(check.message, 'warning');
        return { ok: false, message: check.message };
      }

      const period = findPeriodForDate(periods, workspaceId, input.transferDate);
      if (!period || period.status !== 'open') {
        pushToast('دوره حسابداری تاریخ انتقال باز نیست.', 'warning');
        return { ok: false, message: 'دوره باز نیست.' };
      }

      const src = treasuryAccounts.find((t) => t.id === input.sourceTreasuryAccountId)!;
      const dst = treasuryAccounts.find((t) => t.id === input.destinationTreasuryAccountId)!;
      const amt = toIntegerToman(input.amountToman);
      const trfId = finMakeId('trf');
      const outId = finMakeId('trtx');
      const inId = finMakeId('trtx');
      const jrnId = finMakeId('jrn');
      let trfNum = '';

      updateRepo((prev) => {
        const seqTrf = nextSequenceNumber(prev.financeNumberingRules, workspaceId, 'transfer');
        trfNum = seqTrf.formatted;
        const seqJrn = nextSequenceNumber(seqTrf.updatedRules, workspaceId, 'journal');

        const journal: JournalEntry = {
          id: jrnId,
          workspaceId,
          journalNumber: seqJrn.formatted,
          entryDate: input.transferDate,
          periodId: period.id,
          description: `انتقال داخلی خزانه ${trfNum}: از ${src.name} به ${dst.name}`,
          sourceType: 'treasury_transfer',
          sourceId: trfId,
          status: 'posted',
          createdByUserId: actorUserId,
          createdByName: actorName,
          postedByUserId: actorUserId,
          postedByName: actorName,
          postedAt: new Date().toISOString(),
          reversalOfEntryId: null,
          createdAt: demoClockDate,
        };
        const jLines: JournalLine[] = [
          {
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: dst.relatedLedgerAccountId,
            debitToman: amt,
            creditToman: 0,
            description: `ورود انتقال داخلی از ${src.name}`,
            financialPartyId: null,
            costCenterId: null,
            projectId: null,
            campaignId: null,
          },
          {
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: src.relatedLedgerAccountId,
            debitToman: 0,
            creditToman: amt,
            description: `خروج انتقال داخلی به ${dst.name}`,
            financialPartyId: null,
            costCenterId: null,
            projectId: null,
            campaignId: null,
          },
        ];

        const outTx: TreasuryTransaction = {
          id: outId,
          workspaceId,
          treasuryAccountId: src.id,
          transactionType: 'transfer_out',
          amountToman: amt,
          transactionDate: input.transferDate,
          financialPartyId: null,
          cashFlowClass: 'operating',
          sourceType: 'treasury_transfer',
          sourceId: trfId,
          description: input.description.trim() || `انتقال داخلی به ${dst.name}`,
          referenceCode: input.referenceCode.trim() || trfNum,
          status: 'confirmed',
          journalEntryId: jrnId,
          createdAt: demoClockDate,
        };
        const inTx: TreasuryTransaction = {
          id: inId,
          workspaceId,
          treasuryAccountId: dst.id,
          transactionType: 'transfer_in',
          amountToman: amt,
          transactionDate: input.transferDate,
          financialPartyId: null,
          cashFlowClass: 'operating',
          sourceType: 'treasury_transfer',
          sourceId: trfId,
          description: input.description.trim() || `دریافت انتقال داخلی از ${src.name}`,
          referenceCode: input.referenceCode.trim() || trfNum,
          status: 'confirmed',
          journalEntryId: jrnId,
          createdAt: demoClockDate,
        };
        const transfer: TreasuryTransfer = {
          id: trfId,
          workspaceId,
          transferNumber: trfNum,
          sourceTreasuryAccountId: src.id,
          destinationTreasuryAccountId: dst.id,
          amountToman: amt,
          transferDate: input.transferDate,
          description: input.description.trim() || `انتقال داخلی ${trfNum}`,
          referenceCode: input.referenceCode.trim() || trfNum,
          status: 'confirmed',
          outflowTransactionId: outId,
          inflowTransactionId: inId,
          journalEntryId: jrnId,
          idempotencyKey: idemKey,
          createdByUserId: actorUserId,
          createdAt: demoClockDate,
        };

        return {
          ...prev,
          financeNumberingRules: seqJrn.updatedRules,
          financeTreasuryTransfers: [transfer, ...prev.financeTreasuryTransfers],
          financeTreasuryTransactions: [inTx, outTx, ...prev.financeTreasuryTransactions],
          financeJournals: [journal, ...prev.financeJournals],
          financeJournalLines: [...prev.financeJournalLines, ...jLines],
          financeAuditEvents: [
            makeAudit(
              'treasury_transfer',
              trfId,
              'transfer_executed',
              `انتقال داخلی ${trfNum} به مبلغ ${amt.toLocaleString('en-US')} تومان (بدون اثر روی سود و زیان)`
            ),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });

      pushToast(`انتقال داخلی ${trfNum} با سند تراز ثبت شد (اثر روی سود و زیان: صفر).`, 'success');
      return { ok: true, message: 'انتقال ثبت شد.', id: trfId };
    },
    [guardCap, workspaceId, treasuryAccounts, treasuryTransfers, periods, updateRepo, actorUserId, actorName, demoClockDate, makeAudit, pushToast]
  );

  const createReconciliationSession = useCallback(
    (input: {
      treasuryAccountId: string;
      sessionTitle: string;
      statementClosingDate: string;
      statementEndingBalanceToman: number;
    }): MutationOutcome => {
      const denied = guardCap('reconcile_bank');
      if (denied) return denied;
      const bookBal = treasuryBalanceMap.get(input.treasuryAccountId) ?? 0;
      const id = finMakeId('rec');
      const session: ReconciliationSession = {
        id,
        workspaceId,
        treasuryAccountId: input.treasuryAccountId,
        periodId: findPeriodForDate(periods, workspaceId, input.statementClosingDate)?.id ?? null,
        sessionTitle: input.sessionTitle.trim() || `مغایرت‌گیری ${input.statementClosingDate}`,
        statementClosingDate: input.statementClosingDate,
        statementEndingBalanceToman: toIntegerToman(input.statementEndingBalanceToman),
        bookEndingBalanceToman: bookBal,
        status: 'open',
        statementRows: [],
        matches: [],
        exceptions: [],
        createdByUserId: actorUserId,
        finalizedAt: null,
        createdAt: demoClockDate,
      };
      updateRepo((prev) => ({
        ...prev,
        financeReconciliations: [session, ...prev.financeReconciliations],
      }));
      pushToast(`جلسه مغایرت‌گیری «${session.sessionTitle}» ایجاد شد.`, 'success');
      return { ok: true, message: 'جلسه مغایرت‌گیری ایجاد شد.', id };
    },
    [guardCap, treasuryBalanceMap, workspaceId, periods, actorUserId, demoClockDate, updateRepo, pushToast]
  );

  const addStatementRowToReconciliation = useCallback(
    (sessionId: string, row: { statementDate: string; description: string; referenceCode: string; amountToman: number }): MutationOutcome => {
      const denied = guardCap('reconcile_bank');
      if (denied) return denied;
      updateRepo((prev) => ({
        ...prev,
        financeReconciliations: prev.financeReconciliations.map((s) =>
          s.id === sessionId && s.status === 'open'
            ? {
                ...s,
                statementRows: [
                  ...s.statementRows,
                  {
                    id: finMakeId('srow'),
                    statementDate: row.statementDate,
                    description: row.description.trim(),
                    referenceCode: row.referenceCode.trim(),
                    amountToman: toIntegerToman(row.amountToman),
                    matchedTransactionId: null,
                  },
                ],
              }
            : s
        ),
      }));
      pushToast('ردیف صورت‌حساب بانکی (نمایشی) اضافه شد.', 'success');
      return { ok: true, message: 'ردیف اضافه شد.' };
    },
    [guardCap, updateRepo, pushToast]
  );

  const matchReconciliationRow = useCallback(
    (sessionId: string, statementRowId: string, treasuryTransactionId: string): MutationOutcome => {
      const denied = guardCap('reconcile_bank');
      if (denied) return denied;
      const session = reconciliations.find((s) => s.id === sessionId);
      const tx = treasuryTransactions.find((t) => t.id === treasuryTransactionId);
      if (!session || !tx) return { ok: false, message: 'جلسه یا تراکنش یافت نشد.' };
      const sRow = session.statementRows.find((r) => r.id === statementRowId);
      if (!sRow) return { ok: false, message: 'ردیف صورت‌حساب یافت نشد.' };

      const signedTx =
        tx.transactionType === 'inflow' || tx.transactionType === 'transfer_in'
          ? tx.amountToman
          : -tx.amountToman;
      const variance = sRow.amountToman - signedTx;

      updateRepo((prev) => ({
        ...prev,
        financeReconciliations: prev.financeReconciliations.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                statementRows: s.statementRows.map((r) =>
                  r.id === statementRowId ? { ...r, matchedTransactionId: treasuryTransactionId } : r
                ),
                matches: [
                  ...s.matches.filter((m) => m.statementRowId !== statementRowId),
                  {
                    id: finMakeId('rmat'),
                    statementRowId,
                    treasuryTransactionId,
                    matchedAmountToman: signedTx,
                    varianceToman: variance,
                    matchedAt: demoClockDate,
                  },
                ],
              }
            : s
        ),
      }));
      pushToast(
        variance === 0
          ? 'تطبیق کامل (بدون مغایرت) ثبت شد.'
          : `تطبیق با اختلاف ${Math.abs(variance).toLocaleString('en-US')} تومان ثبت شد.`,
        variance === 0 ? 'success' : 'warning'
      );
      return { ok: true, message: 'تطبیق ثبت شد.' };
    },
    [guardCap, reconciliations, treasuryTransactions, updateRepo, demoClockDate, pushToast]
  );

  const finalizeReconciliationSession = useCallback(
    (sessionId: string): MutationOutcome => {
      const denied = guardCap('reconcile_bank');
      if (denied) return denied;
      const session = reconciliations.find((s) => s.id === sessionId);
      if (!session || session.status !== 'open') return { ok: false, message: 'جلسه باز نیست.' };

      const exceptions = evaluateReconciliationExceptions({
        session,
        bookTransactions: treasuryTransactions,
      });
      const matchedTxIds = new Set(session.matches.map((m) => m.treasuryTransactionId));

      updateRepo((prev) => ({
        ...prev,
        financeReconciliations: prev.financeReconciliations.map((s) =>
          s.id === sessionId
            ? { ...s, status: 'finalized', exceptions, finalizedAt: new Date().toISOString() }
            : s
        ),
        financeTreasuryTransactions: prev.financeTreasuryTransactions.map((t) =>
          matchedTxIds.has(t.id)
            ? { ...t, status: 'reconciled', reconciliationSessionId: sessionId }
            : t
        ),
        financeAuditEvents: [
          makeAudit(
            'reconciliation',
            sessionId,
            'reconciliation_finalized',
            `نهایی‌سازی مغایرت‌گیری «${session.sessionTitle}» (${session.matches.length} تطبیق، ${exceptions.length} مغایرت)`
          ),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast('جلسه مغایرت‌گیری نهایی شد و تراکنش‌های تطبیق‌یافته علامت‌گذاری شدند.', 'success');
      return { ok: true, message: 'نهایی‌سازی انجام شد.' };
    },
    [guardCap, reconciliations, treasuryTransactions, updateRepo, makeAudit, pushToast]
  );

  /* ==================== 7. Income, Expenses & Recurring ==================== */

  const createIncomeRecord = useCallback(
    (input: {
      categoryId: string;
      financialPartyId: string | null;
      amountToman: number;
      incomeDate: string;
      description: string;
      treasuryAccountId: string | null;
      relatedProjectId?: string | null;
      relatedEventId?: string | null;
      relatedCampaignId?: string | null;
      sourceType?: IncomeRecord['sourceType'];
      sourceId?: string | null;
      confirmImmediately: boolean;
    }): MutationOutcome => {
      const denied = guardCap('manage_income');
      if (denied) return denied;
      const amt = toIntegerToman(input.amountToman);
      if (amt <= 0) {
        pushToast('مبلغ درآمد باید مثبت باشد.', 'warning');
        return { ok: false, message: 'مبلغ نامعتبر است.' };
      }

      const id = finMakeId('finc');
      const draftInc: IncomeRecord = {
        id,
        workspaceId,
        financialPartyId: input.financialPartyId,
        categoryId: input.categoryId,
        amountToman: amt,
        incomeDate: input.incomeDate,
        description: input.description.trim(),
        status: input.confirmImmediately ? 'confirmed' : 'draft',
        relatedProjectId: input.relatedProjectId ?? null,
        relatedEventId: input.relatedEventId ?? null,
        relatedCampaignId: input.relatedCampaignId ?? null,
        sourceType: input.sourceType ?? 'manual',
        sourceId: input.sourceId ?? null,
        treasuryAccountId: input.treasuryAccountId,
        journalEntryId: null,
        createdByUserId: actorUserId,
        createdAt: demoClockDate,
      };

      const dupCheck = validateIncomeNotDoubleCounted({ income: draftInc, salesInvoices });
      if (!dupCheck.ok) {
        pushToast(dupCheck.message, 'warning');
        return { ok: false, message: dupCheck.message };
      }

      const period = findPeriodForDate(periods, workspaceId, input.incomeDate);
      const cat = categories.find((c) => c.id === input.categoryId);
      const trAcc = treasuryAccounts.find((t) => t.id === input.treasuryAccountId) ?? treasuryAccounts[0];
      const revAccId = cat?.defaultAccountId ?? findAccountByCode('4101', 'revenue')?.id;

      if (input.confirmImmediately && (!period || period.status !== 'open' || !trAcc || !revAccId)) {
        pushToast('دوره باز یا حساب‌های درآمد/خزانه آماده نیست.', 'warning');
        return { ok: false, message: 'امکان ثبت قطعی درآمد نیست.' };
      }

      updateRepo((prev) => {
        let nextRules = prev.financeNumberingRules;
        let journal: JournalEntry | null = null;
        let jLines: JournalLine[] = [];
        let trTx: TreasuryTransaction | null = null;

        if (input.confirmImmediately && period && trAcc && revAccId) {
          const seqJrn = nextSequenceNumber(nextRules, workspaceId, 'journal');
          nextRules = seqJrn.updatedRules;
          const jrnId = finMakeId('jrn');
          draftInc.journalEntryId = jrnId;
          journal = {
            id: jrnId,
            workspaceId,
            journalNumber: seqJrn.formatted,
            entryDate: input.incomeDate,
            periodId: period.id,
            description: `شناسایی درآمد عملیاتی: ${draftInc.description}`,
            sourceType: 'income_record',
            sourceId: id,
            status: 'posted',
            createdByUserId: actorUserId,
            createdByName: actorName,
            postedByUserId: actorUserId,
            postedByName: actorName,
            postedAt: new Date().toISOString(),
            reversalOfEntryId: null,
            createdAt: demoClockDate,
          };
          jLines = [
            {
              id: finMakeId('jln'),
              journalEntryId: jrnId,
              workspaceId,
              accountId: trAcc.relatedLedgerAccountId,
              debitToman: amt,
              creditToman: 0,
              description: `واریز درآمد به ${trAcc.name}`,
              financialPartyId: input.financialPartyId,
              costCenterId: null,
              projectId: input.relatedProjectId ?? null,
              campaignId: input.relatedCampaignId ?? null,
            },
            {
              id: finMakeId('jln'),
              journalEntryId: jrnId,
              workspaceId,
              accountId: revAccId,
              debitToman: 0,
              creditToman: amt,
              description: draftInc.description,
              financialPartyId: input.financialPartyId,
              costCenterId: null,
              projectId: input.relatedProjectId ?? null,
              campaignId: input.relatedCampaignId ?? null,
            },
          ];
          trTx = {
            id: finMakeId('trtx'),
            workspaceId,
            treasuryAccountId: trAcc.id,
            transactionType: 'inflow',
            amountToman: amt,
            transactionDate: input.incomeDate,
            financialPartyId: input.financialPartyId,
            cashFlowClass: 'operating',
            sourceType: 'income_record',
            sourceId: id,
            description: draftInc.description,
            referenceCode: seqJrn.formatted,
            status: 'confirmed',
            journalEntryId: jrnId,
            createdAt: demoClockDate,
          };
        }

        return {
          ...prev,
          financeNumberingRules: nextRules,
          financeIncomeRecords: [draftInc, ...prev.financeIncomeRecords],
          financeJournals: journal ? [journal, ...prev.financeJournals] : prev.financeJournals,
          financeJournalLines: [...prev.financeJournalLines, ...jLines],
          financeTreasuryTransactions: trTx ? [trTx, ...prev.financeTreasuryTransactions] : prev.financeTreasuryTransactions,
          financeAuditEvents: [
            makeAudit('income_record', id, 'invoice_issued', `ثبت درآمد ${draftInc.description} (${amt.toLocaleString('en-US')} تومان)`),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });

      pushToast('رکورد درآمد با موفقیت ثبت شد.', 'success');
      return { ok: true, message: 'درآمد ثبت شد.', id };
    },
    [guardCap, workspaceId, actorUserId, demoClockDate, salesInvoices, periods, categories, treasuryAccounts, findAccountByCode, updateRepo, actorName, makeAudit, pushToast]
  );

  const createExpenseRecord = useCallback(
    (input: {
      categoryId: string;
      financialPartyId: string | null;
      amountToman: number;
      expenseDate: string;
      description: string;
      costCenterId: string | null;
      projectId: string | null;
      campaignId: string | null;
      campaignExpenseSourceId?: string | null;
      hrmEmployeeId?: string | null;
      isReimbursement?: boolean;
      attachmentFileName?: string;
    }): MutationOutcome => {
      const denied = guardCap('manage_expenses');
      if (denied) return denied;
      const amt = toIntegerToman(input.amountToman);
      if (amt <= 0 || !input.description.trim()) {
        pushToast('شرح و مبلغ مثبت هزینه الزامی است.', 'warning');
        return { ok: false, message: 'اطلاعات ناقص است.' };
      }

      const id = finMakeId('fexp');
      const attachments: FinanceAttachmentRef[] = input.attachmentFileName?.trim()
        ? [
            {
              id: finMakeId('att'),
              fileName: input.attachmentFileName.trim(),
              mimeType: 'application/pdf',
              sizeLabel: '180 KB',
              refCode: `DOC-${Date.now().toString().slice(-4)}`,
            },
          ]
        : [];

      const exp: ExpenseRecord = {
        id,
        workspaceId,
        categoryId: input.categoryId,
        financialPartyId: input.financialPartyId,
        amountToman: amt,
        expenseDate: input.expenseDate,
        description: input.description.trim(),
        status: 'submitted',
        paymentStatus: 'unpaid',
        costCenterId: input.costCenterId,
        projectId: input.projectId,
        campaignId: input.campaignId,
        campaignExpenseSourceId: input.campaignExpenseSourceId ?? null,
        procurementReferenceId: null,
        hrmEmployeeId: input.hrmEmployeeId ?? null,
        isReimbursement: Boolean(input.isReimbursement),
        attachments,
        journalEntryId: null,
        createdByUserId: actorUserId,
        createdAt: demoClockDate,
      };

      updateRepo((prev) => ({
        ...prev,
        financeExpenseRecords: [exp, ...prev.financeExpenseRecords],
        financeAuditEvents: [
          makeAudit('expense_record', id, 'expense_recorded', `ارسال درخواست هزینه: ${exp.description} (${amt.toLocaleString('en-US')} تومان)`),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast('هزینه ثبت و برای تأیید مالی ارسال شد (تأیید و پرداخت جداگانه انجام می‌شود).', 'success');
      return { ok: true, message: 'هزینه ثبت شد.', id };
    },
    [guardCap, workspaceId, actorUserId, demoClockDate, updateRepo, makeAudit, pushToast]
  );

  const transitionExpenseStatus = useCallback(
    (expenseId: string, nextStatus: ExpenseRecordStatus, reason?: string): MutationOutcome => {
      const exp = expenseRecords.find((e) => e.id === expenseId);
      if (!exp) return { ok: false, message: 'هزینه یافت نشد.' };

      if (!canTransitionExpenseStatus(exp.status, nextStatus)) {
        pushToast(`تغییر وضعیت هزینه از «${exp.status}» به «${nextStatus}» مجاز نیست.`, 'warning');
        return { ok: false, message: 'انتقال وضعیت نامعتبر است.' };
      }

      if (nextStatus === 'approved' || nextStatus === 'rejected') {
        const denied = guardCap('approve_expenses', exp.createdByUserId);
        if (denied) return denied;
      } else {
        const denied = guardCap('manage_expenses');
        if (denied) return denied;
      }

      if (nextStatus === 'recorded') {
        const period = findPeriodForDate(periods, workspaceId, exp.expenseDate);
        const cat = categories.find((c) => c.id === exp.categoryId);
        const expAccId = cat?.defaultAccountId ?? findAccountByCode('5301', 'expense')?.id;
        const otherPayableAcc = findAccountByCode('2301', 'liability');
        if (!period || period.status !== 'open' || !expAccId || !otherPayableAcc) {
          pushToast('دوره باز یا حساب‌های هزینه/بدهی آماده نیست.', 'warning');
          return { ok: false, message: 'امکان ثبت حسابداری هزینه نیست.' };
        }

        const jrnId = finMakeId('jrn');
        updateRepo((prev) => {
          const seqJrn = nextSequenceNumber(prev.financeNumberingRules, workspaceId, 'journal');
          const journal: JournalEntry = {
            id: jrnId,
            workspaceId,
            journalNumber: seqJrn.formatted,
            entryDate: exp.expenseDate,
            periodId: period.id,
            description: `شناسایی هزینه تأییدشده: ${exp.description}`,
            sourceType: 'expense_record',
            sourceId: exp.id,
            status: 'posted',
            createdByUserId: actorUserId,
            createdByName: actorName,
            postedByUserId: actorUserId,
            postedByName: actorName,
            postedAt: new Date().toISOString(),
            reversalOfEntryId: null,
            createdAt: demoClockDate,
          };
          const jLines: JournalLine[] = [
            {
              id: finMakeId('jln'),
              journalEntryId: jrnId,
              workspaceId,
              accountId: expAccId,
              debitToman: exp.amountToman,
              creditToman: 0,
              description: exp.description,
              financialPartyId: exp.financialPartyId,
              costCenterId: exp.costCenterId,
              projectId: exp.projectId,
              campaignId: exp.campaignId,
            },
            {
              id: finMakeId('jln'),
              journalEntryId: jrnId,
              workspaceId,
              accountId: otherPayableAcc.id,
              debitToman: 0,
              creditToman: exp.amountToman,
              description: `بدهی هزینه ثبت‌شده (در انتظار تسویه نقدی)`,
              financialPartyId: exp.financialPartyId,
              costCenterId: exp.costCenterId,
              projectId: exp.projectId,
              campaignId: exp.campaignId,
            },
          ];
          return {
            ...prev,
            financeNumberingRules: seqJrn.updatedRules,
            financeExpenseRecords: prev.financeExpenseRecords.map((e) =>
              e.id === exp.id ? { ...e, status: 'recorded', journalEntryId: jrnId } : e
            ),
            financeJournals: [journal, ...prev.financeJournals],
            financeJournalLines: [...prev.financeJournalLines, ...jLines],
            financeAuditEvents: [
              makeAudit('expense_record', exp.id, 'expense_recorded', `ثبت قطعی حسابداری هزینه «${exp.description}» (تسویه نقدی: پرداخت‌نشده)`),
              ...prev.financeAuditEvents,
            ].slice(0, 600),
          };
        });
        pushToast('هزینه در دفتر کل ثبت شد (تسویه نقدی به‌صورت جداگانه انجام می‌شود).', 'success');
        return { ok: true, message: 'هزینه ثبت حسابداری شد.' };
      }

      updateRepo((prev) => ({
        ...prev,
        financeExpenseRecords: prev.financeExpenseRecords.map((e) =>
          e.id === expenseId
            ? {
                ...e,
                status: nextStatus,
                approvedByUserId: nextStatus === 'approved' ? actorUserId : e.approvedByUserId,
                approvedAt: nextStatus === 'approved' ? demoClockDate : e.approvedAt,
                rejectionReason: nextStatus === 'rejected' ? reason?.trim() || 'رد توسط تأییدکننده' : e.rejectionReason,
              }
            : e
        ),
        financeAuditEvents: [
          makeAudit('expense_record', expenseId, 'expense_approved', `تغییر وضعیت هزینه «${exp.description}» به ${nextStatus}`),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast('وضعیت هزینه به‌روزرسانی شد.', 'success');
      return { ok: true, message: 'وضعیت تغییر کرد.' };
    },
    [expenseRecords, guardCap, periods, workspaceId, categories, findAccountByCode, updateRepo, actorUserId, actorName, demoClockDate, makeAudit, pushToast]
  );

  const settleExpenseRecord = useCallback(
    (expenseId: string, treasuryAccountId: string): MutationOutcome => {
      const denied = guardCap('manage_treasury');
      if (denied) return denied;
      const exp = expenseRecords.find((e) => e.id === expenseId);
      if (!exp || exp.status !== 'recorded' || exp.paymentStatus === 'paid') {
        pushToast('فقط هزینه‌های ثبت حسابداری‌شده و تسویه‌نشده قابل پرداخت هستند.', 'warning');
        return { ok: false, message: 'قابل تسویه نیست.' };
      }
      const period = findPeriodForDate(periods, workspaceId, demoClockDate);
      const trAcc = treasuryAccounts.find((t) => t.id === treasuryAccountId);
      const otherPayableAcc = findAccountByCode('2301', 'liability');
      if (!period || period.status !== 'open' || !trAcc || !otherPayableAcc) {
        pushToast('دوره باز یا حساب خزانه آماده نیست.', 'warning');
        return { ok: false, message: 'دوره یا حساب آماده نیست.' };
      }

      const jrnId = finMakeId('jrn');
      const trTxId = finMakeId('trtx');
      updateRepo((prev) => {
        const seqJrn = nextSequenceNumber(prev.financeNumberingRules, workspaceId, 'journal');
        const journal: JournalEntry = {
          id: jrnId,
          workspaceId,
          journalNumber: seqJrn.formatted,
          entryDate: demoClockDate,
          periodId: period.id,
          description: `تسویه نقدی هزینه: ${exp.description}`,
          sourceType: 'expense_record',
          sourceId: exp.id,
          status: 'posted',
          createdByUserId: actorUserId,
          createdByName: actorName,
          postedByUserId: actorUserId,
          postedByName: actorName,
          postedAt: new Date().toISOString(),
          reversalOfEntryId: null,
          createdAt: demoClockDate,
        };
        const jLines: JournalLine[] = [
          {
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: otherPayableAcc.id,
            debitToman: exp.amountToman,
            creditToman: 0,
            description: `بستن بدهی هزینه تسویه‌شده`,
            financialPartyId: exp.financialPartyId,
            costCenterId: exp.costCenterId,
            projectId: exp.projectId,
            campaignId: exp.campaignId,
          },
          {
            id: finMakeId('jln'),
            journalEntryId: jrnId,
            workspaceId,
            accountId: trAcc.relatedLedgerAccountId,
            debitToman: 0,
            creditToman: exp.amountToman,
            description: `پرداخت از ${trAcc.name}`,
            financialPartyId: exp.financialPartyId,
            costCenterId: exp.costCenterId,
            projectId: exp.projectId,
            campaignId: exp.campaignId,
          },
        ];
        const trTx: TreasuryTransaction = {
          id: trTxId,
          workspaceId,
          treasuryAccountId: trAcc.id,
          transactionType: 'outflow',
          amountToman: exp.amountToman,
          transactionDate: demoClockDate,
          financialPartyId: exp.financialPartyId,
          cashFlowClass: 'operating',
          sourceType: 'expense_record',
          sourceId: exp.id,
          description: `تسویه هزینه: ${exp.description}`,
          referenceCode: seqJrn.formatted,
          status: 'confirmed',
          journalEntryId: jrnId,
          createdAt: demoClockDate,
        };
        return {
          ...prev,
          financeNumberingRules: seqJrn.updatedRules,
          financeExpenseRecords: prev.financeExpenseRecords.map((e) =>
            e.id === exp.id ? { ...e, paymentStatus: 'paid', treasuryTransactionId: trTxId } : e
          ),
          financeTreasuryTransactions: [trTx, ...prev.financeTreasuryTransactions],
          financeJournals: [journal, ...prev.financeJournals],
          financeJournalLines: [...prev.financeJournalLines, ...jLines],
          financeAuditEvents: [
            makeAudit('expense_record', exp.id, 'payment_recorded', `تسویه نقدی هزینه «${exp.description}» از ${trAcc.name}`),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });
      pushToast('تسویه نقدی هزینه با سند دوبل و گردش خزانه انجام شد.', 'success');
      return { ok: true, message: 'تسویه انجام شد.' };
    },
    [guardCap, expenseRecords, periods, workspaceId, demoClockDate, treasuryAccounts, findAccountByCode, updateRepo, actorUserId, actorName, makeAudit, pushToast]
  );

  const syncCampaignExpenseToFinance = useCallback(
    (campaignExpenseId: string): MutationOutcome => {
      const ce = campaignExpenses.find((e) => e.id === campaignExpenseId);
      if (!ce) return { ok: false, message: 'هزینه کمپین یافت نشد.' };
      const exists = expenseRecords.some((e) => e.campaignExpenseSourceId === ce.id);
      if (exists) {
        pushToast('این هزینه کمپین قبلاً به ماژول مالی منتقل شده است (جلوگیری از تکرار).', 'warning');
        return { ok: false, message: 'قبلاً منتقل شده است.' };
      }
      const mktCat = categories.find((c) => c.code === 'EXP-MKT') ?? categories.find((c) => c.kind === 'expense');
      const mktCc = costCenters.find((c) => c.code === 'CC-MKT') ?? costCenters[0];
      return createExpenseRecord({
        categoryId: mktCat?.id ?? '',
        financialPartyId: null,
        amountToman: ce.amountToman,
        expenseDate: ce.incurredAt || demoClockDate,
        description: `[کمپین] ${ce.description || ce.category}`,
        costCenterId: mktCc?.id ?? null,
        projectId: null,
        campaignId: ce.campaignId,
        campaignExpenseSourceId: ce.id,
      });
    },
    [campaignExpenses, expenseRecords, pushToast, categories, costCenters, createExpenseRecord, demoClockDate]
  );

  const createRecurringRule = useCallback(
    (input: {
      name: string;
      ruleType: RecurringRuleType;
      frequency: RecurringFrequency;
      nextDueAt: string;
      amountToman: number;
      categoryId?: string | null;
      costCenterId?: string | null;
    }): MutationOutcome => {
      const denied = guardCap('manage_expenses');
      if (denied) return denied;
      const id = finMakeId('recrule');
      const rule: RecurringFinanceRule = {
        id,
        workspaceId,
        name: input.name.trim(),
        ruleType: input.ruleType,
        frequency: input.frequency,
        nextDueAt: input.nextDueAt,
        endAt: null,
        status: 'active',
        generatedOccurrenceKeys: [],
        sourceTemplate: {
          title: input.name.trim(),
          amountToman: toIntegerToman(input.amountToman),
          categoryId: input.categoryId ?? null,
          costCenterId: input.costCenterId ?? null,
        },
        createdAt: demoClockDate,
      };
      updateRepo((prev) => ({
        ...prev,
        financeRecurringRules: [rule, ...prev.financeRecurringRules],
      }));
      pushToast(`قاعده تکرارشونده «${rule.name}» ثبت شد.`, 'success');
      return { ok: true, message: 'قاعده ثبت شد.', id };
    },
    [guardCap, workspaceId, demoClockDate, updateRepo, pushToast]
  );

  const advanceDemoClockAndEvaluateRecurring = useCallback(
    (newDateIso: string): MutationOutcome => {
      const due = findDueRecurringOccurrences(recurringRules, workspaceId, newDateIso);
      updateRepo((prev) => {
        const createdExpenses: ExpenseRecord[] = [];
        const createdIncomes: IncomeRecord[] = [];
        const updatedRules = prev.financeRecurringRules.map((r) => {
          const hit = due.find((d) => d.rule.id === r.id);
          if (!hit) return r;
          if (r.ruleType === 'expense') {
            createdExpenses.push({
              id: finMakeId('fexp'),
              workspaceId,
              categoryId: r.sourceTemplate.categoryId || categories.find((c) => c.kind === 'expense')?.id || '',
              financialPartyId: null,
              amountToman: r.sourceTemplate.amountToman,
              expenseDate: hit.dueDate,
              description: `[تکرارشونده] ${r.sourceTemplate.title} (${hit.dueDate})`,
              status: 'submitted',
              paymentStatus: 'unpaid',
              costCenterId: r.sourceTemplate.costCenterId ?? null,
              projectId: r.sourceTemplate.projectId ?? null,
              campaignId: r.sourceTemplate.campaignId ?? null,
              procurementReferenceId: null,
              attachments: [],
              journalEntryId: null,
              createdByUserId: actorUserId,
              createdAt: newDateIso,
            });
          } else if (r.ruleType === 'income') {
            createdIncomes.push({
              id: finMakeId('finc'),
              workspaceId,
              financialPartyId: null,
              categoryId: r.sourceTemplate.categoryId || categories.find((c) => c.kind === 'income')?.id || '',
              amountToman: r.sourceTemplate.amountToman,
              incomeDate: hit.dueDate,
              description: `[تکرارشونده] ${r.sourceTemplate.title} (${hit.dueDate})`,
              status: 'draft',
              relatedProjectId: null,
              relatedEventId: null,
              relatedCampaignId: null,
              sourceType: 'recurring',
              sourceId: r.id,
              treasuryAccountId: null,
              journalEntryId: null,
              createdByUserId: actorUserId,
              createdAt: newDateIso,
            });
          }
          return {
            ...r,
            generatedOccurrenceKeys: [...r.generatedOccurrenceKeys, hit.occurrenceKey],
            nextDueAt: advanceDateByFrequency(r.nextDueAt, r.frequency),
          };
        });
        return {
          ...prev,
          financeDemoClockDate: newDateIso,
          financeRecurringRules: updatedRules,
          financeExpenseRecords: [...createdExpenses, ...prev.financeExpenseRecords],
          financeIncomeRecords: [...createdIncomes, ...prev.financeIncomeRecords],
        };
      });
      pushToast(
        `تاریخ دمو مالی به ${newDateIso} تغییر یافت (${due.length} رخداد تکرارشونده بدون تکرار تولید شد).`,
        'success'
      );
      return { ok: true, message: `تعداد ${due.length} رخداد تولید شد.` };
    },
    [recurringRules, workspaceId, updateRepo, categories, actorUserId, pushToast]
  );

  /* ==================== 8. Budgets, Cost Centers, Projects & Commitments ==================== */

  const createCostCenter = useCallback(
    (input: {
      code: string;
      name: string;
      parentCostCenterId: string | null;
      managerName: string;
      hrmDepartmentId?: string | null;
      description?: string;
    }): MutationOutcome => {
      const denied = guardCap('manage_budgets');
      if (denied) return denied;
      const check = validateCostCenterHierarchy({
        costCenters: repo.financeCostCenters,
        workspaceId,
        code: input.code,
        parentCostCenterId: input.parentCostCenterId,
      });
      if (!check.ok) {
        pushToast(check.message, 'warning');
        return { ok: false, message: check.message };
      }
      const id = finMakeId('fcc');
      const cc: FinanceCostCenter = {
        id,
        workspaceId,
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        parentCostCenterId: input.parentCostCenterId,
        managerUserId: actorUserId,
        managerName: input.managerName.trim() || actorName,
        hrmDepartmentId: input.hrmDepartmentId ?? null,
        description: input.description?.trim(),
        status: 'active',
        createdAt: demoClockDate,
      };
      updateRepo((prev) => ({
        ...prev,
        financeCostCenters: [...prev.financeCostCenters, cc],
      }));
      pushToast(`مرکز هزینه «${cc.code} - ${cc.name}» ایجاد شد.`, 'success');
      return { ok: true, message: 'مرکز هزینه ایجاد شد.', id };
    },
    [guardCap, repo.financeCostCenters, workspaceId, actorUserId, actorName, demoClockDate, updateRepo, pushToast]
  );

  const createBudget = useCallback(
    (input: { name: string; code: string; fiscalYearId: string; notes?: string }): MutationOutcome => {
      const denied = guardCap('manage_budgets');
      if (denied) return denied;
      const id = finMakeId('bdg');
      const bdg: Budget = {
        id,
        workspaceId,
        name: input.name.trim(),
        code: input.code.trim().toUpperCase() || `BDG-${Date.now().toString().slice(-3)}`,
        fiscalYearId: input.fiscalYearId,
        status: 'submitted',
        createdByUserId: actorUserId,
        approvedByUserId: null,
        approvedAt: null,
        notes: input.notes?.trim(),
        createdAt: demoClockDate,
        updatedAt: demoClockDate,
      };
      updateRepo((prev) => ({ ...prev, financeBudgets: [bdg, ...prev.financeBudgets] }));
      pushToast(`بودجه «${bdg.name}» ثبت شد.`, 'success');
      return { ok: true, message: 'بودجه ثبت شد.', id };
    },
    [guardCap, workspaceId, actorUserId, demoClockDate, updateRepo, pushToast]
  );

  const approveBudget = useCallback(
    (budgetId: string): MutationOutcome => {
      const bdg = budgets.find((b) => b.id === budgetId);
      if (!bdg) return { ok: false, message: 'بودجه یافت نشد.' };
      const denied = guardCap('approve_budgets', bdg.createdByUserId);
      if (denied) return denied;
      updateRepo((prev) => ({
        ...prev,
        financeBudgets: prev.financeBudgets.map((b) =>
          b.id === budgetId
            ? { ...b, status: 'approved', approvedByUserId: actorUserId, approvedAt: demoClockDate, updatedAt: demoClockDate }
            : b
        ),
        financeAuditEvents: [
          makeAudit('budget', budgetId, 'budget_approved', `تصویب رسمی بودجه «${bdg.name}»`),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast(`بودجه «${bdg.name}» تصویب شد.`, 'success');
      return { ok: true, message: 'بودجه تصویب شد.' };
    },
    [budgets, guardCap, updateRepo, actorUserId, demoClockDate, makeAudit, pushToast]
  );

  const addBudgetLine = useCallback(
    (input: {
      budgetId: string;
      categoryId: string;
      costCenterId: string | null;
      projectId: string | null;
      campaignId: string | null;
      plannedAmountToman: number;
      notes?: string;
    }): MutationOutcome => {
      const denied = guardCap('manage_budgets');
      if (denied) return denied;
      const amt = toIntegerToman(input.plannedAmountToman);
      if (amt <= 0) return { ok: false, message: 'مبلغ بودجه باید مثبت باشد.' };
      const id = finMakeId('bdgl');
      const line: BudgetLine = {
        id,
        workspaceId,
        budgetId: input.budgetId,
        categoryId: input.categoryId,
        costCenterId: input.costCenterId,
        projectId: input.projectId,
        campaignId: input.campaignId,
        periodId: periods.find((p) => p.status === 'open')?.id ?? null,
        plannedAmountToman: amt,
        revisedAmountToman: amt,
        notes: input.notes?.trim(),
      };
      updateRepo((prev) => ({ ...prev, financeBudgetLines: [...prev.financeBudgetLines, line] }));
      pushToast('ردیف بودجه جدید اضافه شد.', 'success');
      return { ok: true, message: 'ردیف اضافه شد.', id };
    },
    [guardCap, workspaceId, periods, updateRepo, pushToast]
  );

  const createCommitment = useCallback(
    (input: {
      sourceCode: string;
      title: string;
      committedAmountToman: number;
      costCenterId: string | null;
      projectId: string | null;
      campaignId: string | null;
      categoryId: string | null;
    }): MutationOutcome => {
      const denied = guardCap('manage_budgets');
      if (denied) return denied;
      const id = finMakeId('comm');
      const comm: ProcurementCommitment = {
        id,
        workspaceId,
        sourceType: 'purchase_order',
        sourceId: id,
        sourceCode: input.sourceCode.trim().toUpperCase() || `PO-${Date.now().toString().slice(-4)}`,
        title: input.title.trim(),
        supplierPartyId: null,
        categoryId: input.categoryId,
        costCenterId: input.costCenterId,
        projectId: input.projectId,
        campaignId: input.campaignId,
        committedAmountToman: toIntegerToman(input.committedAmountToman),
        status: 'committed_po',
        commitmentDate: demoClockDate,
      };
      updateRepo((prev) => ({ ...prev, financeCommitments: [comm, ...prev.financeCommitments] }));
      pushToast(`تعهد خرید «${comm.sourceCode}» ثبت شد (تفکیک‌شده از فاکتور و پرداخت).`, 'success');
      return { ok: true, message: 'تعهد ثبت شد.', id };
    },
    [guardCap, workspaceId, demoClockDate, updateRepo, pushToast]
  );

  /* ==================== 9. Admin Settings, Tax, Roles, Migration & Backup ==================== */

  const createTaxRule = useCallback(
    (input: {
      code: string;
      name: string;
      ratePercent: number;
      appliesTo: TaxAppliesTo;
      isExempt: boolean;
      effectiveFrom: string;
    }): MutationOutcome => {
      const denied = guardCap('manage_settings');
      if (denied) return denied;
      const id = finMakeId('tax');
      const rule: TaxRule = {
        id,
        workspaceId,
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        ratePercent: input.isExempt ? 0 : Math.max(0, Number(input.ratePercent) || 0),
        appliesTo: input.appliesTo,
        effectiveFrom: input.effectiveFrom || demoClockDate,
        effectiveTo: null,
        isExempt: input.isExempt,
        status: 'active',
        createdAt: demoClockDate,
      };
      updateRepo((prev) => ({
        ...prev,
        financeTaxRules: [...prev.financeTaxRules, rule],
        financeAuditEvents: [
          makeAudit('tax_rule', id, 'settings_updated', `تعریف قاعده مالیاتی «${rule.name}» (${rule.ratePercent}٪)`),
          ...prev.financeAuditEvents,
        ].slice(0, 600),
      }));
      pushToast(`قاعده مالیاتی «${rule.name}» ذخیره شد (فاکتورهای صادرشده قبلی بدون تغییر می‌مانند).`, 'success');
      return { ok: true, message: 'قاعده مالیاتی ثبت شد.', id };
    },
    [guardCap, workspaceId, demoClockDate, updateRepo, makeAudit, pushToast]
  );

  const updateRolePolicy = useCallback(
    (patch: Partial<FinanceRolePolicy>): MutationOutcome => {
      updateRepo((prev) => {
        const exists = prev.financeRolePolicies.some((p) => p.workspaceId === workspaceId);
        const nextPolicies = exists
          ? prev.financeRolePolicies.map((p) => (p.workspaceId === workspaceId ? { ...p, ...patch } : p))
          : [...prev.financeRolePolicies, { ...rolePolicy, ...patch, workspaceId }];
        return {
          ...prev,
          financeRolePolicies: nextPolicies,
          financeAuditEvents: [
            makeAudit('finance_policy', workspaceId, 'settings_updated', `به‌روزرسانی سیاست نقش و کنترل‌های مالی`),
            ...prev.financeAuditEvents,
          ].slice(0, 600),
        };
      });
      pushToast('تنظیمات نقش و کنترل مالی ذخیره شد.', 'success');
      return { ok: true, message: 'سیاست ذخیره شد.' };
    },
    [updateRepo, workspaceId, rolePolicy, makeAudit, pushToast]
  );

  const runLegacyMigrationNow = useCallback((): MutationOutcome => {
    let summaryMsg = '';
    updateRepo((prev) => {
      const slice = extractFinanceSlice(prev);
      const res = migrateLegacyFinanceData(slice, {
        workspaceId,
        actorUserId,
        actorName,
        migratedAtIso: new Date().toISOString(),
        legacyAccounts: adminStore.financialAccounts,
        legacyTransactions: adminStore.transactions,
        legacyCostCenters: adminStore.costCenters,
        legacySalesInvoices: adminStore.invoices,
        legacyPurchaseInvoices: adminStore.purchaseInvoices,
        legacyPettyCash: adminStore.pettyCashEntries,
      });
      const added =
        res.addedAccounts +
        res.addedCostCenters +
        res.addedSalesInvoices +
        res.addedPurchaseInvoices +
        res.addedLegacyOperational;
      summaryMsg =
        added === 0
          ? `همه ${res.skippedAlreadyMigrated} رکورد قدیمی قبلاً بدون تکرار منتقل شده‌اند (تضمین Idempotency).`
          : `${added} رکورد جدید با موفقیت مهاجرت یافت (${res.skippedAlreadyMigrated} رکورد تکراری رد شد).`;
      return { ...prev, ...res.slice };
    });
    pushToast(summaryMsg, 'success');
    return { ok: true, message: summaryMsg };
  }, [updateRepo, workspaceId, actorUserId, actorName, adminStore, pushToast]);

  const exportFinanceJson = useCallback((): string => {
    const slice = extractFinanceSlice(repo);
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        workspaceId,
        schemaVersion: 6,
        data: slice,
      },
      null,
      2
    );
  }, [repo, workspaceId]);

  const getAccountLedger = useCallback(
    (accountId: string) =>
      computeAccountLedger({
        workspaceId,
        accountId,
        accounts,
        journals,
        journalLines,
      }),
    [workspaceId, accounts, journals, journalLines]
  );

  const getBudgetControlRows = useCallback(
    (budget: Budget) =>
      computeBudgetControlRows({
        budget,
        lines: budgetLines,
        commitments,
        purchaseInvoices,
        payableAllocations,
        expenses: expenseRecords,
      }),
    [budgetLines, commitments, purchaseInvoices, payableAllocations, expenseRecords]
  );

  const getReceiptUnapplied = useCallback(
    (receipt: CustomerReceipt) => computeReceiptUnappliedToman(receipt, receivableAllocations),
    [receivableAllocations]
  );

  const getPaymentUnapplied = useCallback(
    (payment: SupplierPayment) => computePaymentUnappliedToman(payment, payableAllocations),
    [payableAllocations]
  );

  return {
    workspaceId,
    workspaceName: activeWorkspace.name,
    actorUserId,
    actorName,
    demoClockDate,
    rolePolicy,
    migrationMeta: repo.financeMigrationMeta,

    // Workspace-scoped collections
    fiscalYears,
    periods,
    accounts,
    categories,
    taxRules,
    numberingRules,
    parties,
    costCenters,
    projects,
    journals,
    journalLines,
    salesInvoices,
    customerReceipts,
    receivableAllocations,
    salesCreditNotes,
    purchaseInvoices,
    supplierPayments,
    payableAllocations,
    supplierCreditNotes,
    treasuryAccounts,
    treasuryTransactions,
    treasuryTransfers,
    reconciliations,
    budgets,
    budgetLines,
    commitments,
    incomeRecords,
    expenseRecords,
    recurringRules,
    sourceLinks,
    auditEvents,
    legacyOperationalRecords,

    // Cross-module links
    crmContacts,
    crmCompanies,
    hrmEmployees,
    hrmDepartments,
    campaigns,
    campaignExpenses,
    events,
    procurementPurchaseInvoices: adminStore.purchaseInvoices,

    // Derived analytics
    trialBalance,
    profitAndLoss,
    balanceSheet,
    cashFlow,
    diagnostics,
    treasuryBalanceMap,
    totalCashAndBankToman,
    salesInvoiceSettlementMap,
    purchaseInvoiceSettlementMap,
    receivablesAging,
    payablesAging,
    projectSummaries,

    // Query helpers
    getAccountLedger,
    getBudgetControlRows,
    getReceiptUnapplied,
    getPaymentUnapplied,

    // Actions
    createAccount,
    toggleAccountStatus,
    createPeriod,
    closePeriod,
    reopenPeriod,
    saveJournalEntry,
    postDraftJournal,
    reverseJournalEntry,
    createParty,
    saveSalesInvoice,
    recordCustomerReceipt,
    allocateReceiptToInvoice,
    reverseReceivableAllocation,
    issueSalesCreditNote,
    savePurchaseInvoice,
    importProcurementInvoice,
    recordSupplierPayment,
    allocatePaymentToInvoice,
    createTreasuryAccount,
    executeTreasuryTransfer,
    createReconciliationSession,
    addStatementRowToReconciliation,
    matchReconciliationRow,
    finalizeReconciliationSession,
    createIncomeRecord,
    createExpenseRecord,
    transitionExpenseStatus,
    settleExpenseRecord,
    syncCampaignExpenseToFinance,
    createRecurringRule,
    advanceDemoClockAndEvaluateRecurring,
    createCostCenter,
    createBudget,
    approveBudget,
    addBudgetLine,
    createCommitment,
    createTaxRule,
    updateRolePolicy,
    runLegacyMigrationNow,
    exportFinanceJson,
  };
}
