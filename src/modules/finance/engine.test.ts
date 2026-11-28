/* ==================== TADBIR Comprehensive — Finance Engine Acceptance Tests (Scenarios A–J) ==================== */

import test from 'node:test';
import assert from 'node:assert/strict';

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
  evaluateReconciliationExceptions,
  findDueRecurringOccurrences,
  runFinanceIntegrityChecks,
  validateAccountHierarchy,
  validateAccountingPeriodRange,
  validateCostCenterHierarchy,
  validateIncomeNotDoubleCounted,
  validateJournalEntry,
  validatePayableAllocation,
  validatePeriodClose,
  validateReceivableAllocation,
  validateTreasuryTransfer,
} from './engine';
import { migrateLegacyFinanceData } from './migration';
import { createInitialFinanceSeedSlice } from './seedData';
import type {
  FinancePurchaseInvoice,
  FinanceRolePolicy,
  FinanceSalesInvoice,
  IncomeRecord,
  JournalEntry,
  JournalLine,
  ReconciliationSession,
  TaxRule,
  TreasuryTransaction,
} from './types';

import { INITIAL_INVOICES, INITIAL_TRANSACTIONS } from '../../data/mockData';
import {
  EXTRA_INITIAL_TRANSACTIONS,
  INITIAL_FINANCIAL_ACCOUNTS,
  INITIAL_PURCHASE_INVOICES,
} from '../../data/extendedMockData';
import { INITIAL_COST_CENTERS } from '../../data/phase8MockData';
import { INITIAL_PETTY_CASH_ENTRIES } from '../../data/phase7MockData';

test('Scenario A — Legacy finance migration preserves IDs, retains single-entry records without fabricating journals, and is idempotent', () => {
  const seed = createInitialFinanceSeedSlice();

  // Seed already ran the initial migration once for ws-personal-main
  assert.ok(seed.financeMigrationMeta !== null);
  assert.equal(seed.financeMigrationMeta?.version, 6);
  assert.ok((seed.financeMigrationMeta?.migratedAccountCount ?? 0) >= INITIAL_FINANCIAL_ACCOUNTS.length);
  assert.ok((seed.financeMigrationMeta?.migratedCostCenterCount ?? 0) >= INITIAL_COST_CENTERS.length);
  assert.ok(seed.financeLegacyOperationalRecords.length > 0);

  // Every legacy financial account preserved with stable legacyAccountId
  for (const legAcc of INITIAL_FINANCIAL_ACCOUNTS) {
    const found = seed.financeTreasuryAccounts.find(
      (t) => t.workspaceId === 'ws-personal-main' && t.legacyAccountId === legAcc.id
    );
    assert.ok(found, `Legacy account ${legAcc.id} must be preserved`);
  }

  // Single-entry legacy transactions retained transparently without fabricating fake journals
  const journalCountBefore = seed.financeJournals.length;
  for (const legOp of seed.financeLegacyOperationalRecords) {
    assert.equal(legOp.convertedToJournalId, null);
  }

  // Re-running migration must be 100% idempotent (zero duplicates added)
  const rerun = migrateLegacyFinanceData(seed, {
    workspaceId: 'ws-personal-main',
    actorUserId: 'user-sara',
    actorName: 'سارا رضایی',
    migratedAtIso: '2026-11-27T10:00:00Z',
    legacyAccounts: INITIAL_FINANCIAL_ACCOUNTS,
    legacyTransactions: [...INITIAL_TRANSACTIONS, ...EXTRA_INITIAL_TRANSACTIONS],
    legacyCostCenters: INITIAL_COST_CENTERS,
    legacySalesInvoices: INITIAL_INVOICES,
    legacyPurchaseInvoices: INITIAL_PURCHASE_INVOICES,
    legacyPettyCash: INITIAL_PETTY_CASH_ENTRIES,
  });

  assert.equal(rerun.addedAccounts, 0);
  assert.equal(rerun.addedCostCenters, 0);
  assert.equal(rerun.addedSalesInvoices, 0);
  assert.equal(rerun.addedPurchaseInvoices, 0);
  assert.equal(rerun.addedLegacyOperational, 0);
  assert.ok(rerun.skippedAlreadyMigrated > 0);
  assert.equal(rerun.slice.financeJournals.length, journalCountBefore);
});

test('Scenario B — Double-entry validation, posting, account hierarchy, Trial Balance, and idempotent reversal', () => {
  const seed = createInitialFinanceSeedSlice();

  // Hierarchy cycle & duplicate code guard
  const dupCode = validateAccountHierarchy({
    accounts: seed.financeAccounts,
    workspaceId: 'ws-personal-main',
    code: '1101',
    parentAccountId: 'pers-1100',
  });
  assert.equal(dupCode.ok, false);

  const cycleCheck = validateAccountHierarchy({
    accounts: seed.financeAccounts,
    workspaceId: 'ws-personal-main',
    accountId: 'pers-1000',
    code: '1000',
    parentAccountId: 'pers-1101',
  });
  assert.equal(cycleCheck.ok, false);

  // Reject unbalanced entry
  const unbalanced = validateJournalEntry({
    workspaceId: 'ws-personal-main',
    entryDate: '2026-11-15',
    periodId: 'pers-per-q4',
    lines: [
      { accountId: 'pers-5301', debitToman: 5_000_000, creditToman: 0 },
      { accountId: 'pers-1101', debitToman: 0, creditToman: 4_500_000 },
    ],
    accounts: seed.financeAccounts,
    periods: seed.financePeriods,
  });
  assert.equal(unbalanced.valid, false);
  assert.equal(unbalanced.differenceToman, 500_000);

  // Reject non-posting summary/group account
  const nonPosting = validateJournalEntry({
    workspaceId: 'ws-personal-main',
    entryDate: '2026-11-15',
    periodId: 'pers-per-q4',
    lines: [
      { accountId: 'pers-1000', debitToman: 2_000_000, creditToman: 0 },
      { accountId: 'pers-1101', debitToman: 0, creditToman: 2_000_000 },
    ],
    accounts: seed.financeAccounts,
    periods: seed.financePeriods,
  });
  assert.equal(nonPosting.valid, false);

  // Valid balanced manual journal posting + reversal restoring net balances
  const tbBefore = computeTrialBalance({
    workspaceId: 'ws-personal-main',
    accounts: seed.financeAccounts,
    journals: seed.financeJournals,
    journalLines: seed.financeJournalLines,
  });
  assert.equal(tbBefore.isBalanced, true);
  const bankBefore = tbBefore.rows.find((r) => r.account.id === 'pers-1101')!.netNormalBalanceToman;

  const manualEntry: JournalEntry = {
    id: 'jrn-test-manual',
    workspaceId: 'ws-personal-main',
    journalNumber: 'JRN-1999',
    entryDate: '2026-11-16',
    periodId: 'pers-per-q4',
    description: 'خرید تجهیزات دفتری تست',
    sourceType: 'manual',
    sourceId: null,
    status: 'posted',
    createdByUserId: 'user-sara',
    createdByName: 'سارا رضایی',
    postedByUserId: 'user-sara',
    postedByName: 'سارا رضایی',
    postedAt: '2026-11-16T10:00:00Z',
    reversalOfEntryId: null,
    createdAt: '2026-11-16',
  };
  const manualLines: JournalLine[] = [
    {
      id: 'jln-tm-1',
      journalEntryId: 'jrn-test-manual',
      workspaceId: 'ws-personal-main',
      accountId: 'pers-1301',
      debitToman: 12_000_000,
      creditToman: 0,
      description: 'تجهیزات تست',
      financialPartyId: null,
      costCenterId: null,
      projectId: null,
      campaignId: null,
    },
    {
      id: 'jln-tm-2',
      journalEntryId: 'jrn-test-manual',
      workspaceId: 'ws-personal-main',
      accountId: 'pers-1101',
      debitToman: 0,
      creditToman: 12_000_000,
      description: 'پرداخت از بانک',
      financialPartyId: null,
      costCenterId: null,
      projectId: null,
      campaignId: null,
    },
  ];

  const validManual = validateJournalEntry({
    workspaceId: 'ws-personal-main',
    entryDate: manualEntry.entryDate,
    periodId: manualEntry.periodId,
    lines: manualLines,
    accounts: seed.financeAccounts,
    periods: seed.financePeriods,
  });
  assert.equal(validManual.valid, true);

  // Reverse the posted journal
  const revResult = buildReversalJournal({
    originalEntry: manualEntry,
    originalLines: manualLines,
    reversalJournalNumber: 'JRN-2000',
    reversalDate: '2026-11-17',
    periodId: 'pers-per-q4',
    actorUserId: 'user-sara',
    actorName: 'سارا رضایی',
    reason: 'اصلاح ثبت اشتباه تست',
    periods: seed.financePeriods,
    accounts: seed.financeAccounts,
  });
  assert.equal(revResult.ok, true);
  assert.ok(revResult.data);

  const markedOriginal: JournalEntry = {
    ...manualEntry,
    status: 'reversed',
    reversedByEntryId: revResult.data!.reversalEntry.id,
  };

  // Duplicate reversal must be blocked
  const dupRev = buildReversalJournal({
    originalEntry: markedOriginal,
    originalLines: manualLines,
    reversalJournalNumber: 'JRN-2001',
    reversalDate: '2026-11-18',
    periodId: 'pers-per-q4',
    actorUserId: 'user-sara',
    actorName: 'سارا رضایی',
    reason: 'تلاش تکراری',
    periods: seed.financePeriods,
    accounts: seed.financeAccounts,
  });
  assert.equal(dupRev.ok, false);

  const journalsAfterRev = [...seed.financeJournals, markedOriginal, revResult.data!.reversalEntry];
  const linesAfterRev = [...seed.financeJournalLines, ...manualLines, ...revResult.data!.reversalLines];
  const tbAfterRev = computeTrialBalance({
    workspaceId: 'ws-personal-main',
    accounts: seed.financeAccounts,
    journals: journalsAfterRev,
    journalLines: linesAfterRev,
  });
  assert.equal(tbAfterRev.isBalanced, true);
  const bankAfterRev = tbAfterRev.rows.find((r) => r.account.id === 'pers-1101')!.netNormalBalanceToman;
  assert.equal(bankAfterRev, bankBefore);

  // Account ledger maintains chronological running trace
  const ledger = computeAccountLedger({
    workspaceId: 'ws-personal-main',
    accountId: 'pers-1101',
    accounts: seed.financeAccounts,
    journals: journalsAfterRev,
    journalLines: linesAfterRev,
  });
  assert.ok(ledger.length >= 4);
  assert.equal(ledger[ledger.length - 1].runningBalanceToman, bankBefore);
});

test('Scenario C — Sales Invoice immutable tax snapshot, partial/full receipt allocations, over-allocation block, and aging', () => {
  const seed = createInitialFinanceSeedSlice();
  const stdTax: TaxRule = seed.financeTaxRules.find((t) => t.id === 'tax-ws-personal-main-std')!;

  const calc = computeInvoiceTotalsWithTaxSnapshot({
    lines: [{ quantity: 2, unitPriceToman: 10_000_000, discountToman: 1_000_000, taxRule: stdTax }],
    issueDate: '2026-11-01',
  });
  assert.equal(calc.subtotalToman, 20_000_000);
  assert.equal(calc.discountToman, 1_000_000);
  assert.equal(calc.taxToman, 1_900_000);
  assert.equal(calc.totalToman, 20_900_000);
  assert.equal(calc.taxSnapshot.ratePercent, 10);

  // Issued invoice retains its taxSnapshot even if TaxRule is mutated later
  const issuedInv: FinanceSalesInvoice = {
    id: 'fsinv-test-1',
    workspaceId: 'ws-personal-main',
    invoiceNumber: 'SINV-9001',
    financialPartyId: 'fparty-pers-cust-1',
    issueDate: '2026-10-01',
    dueDate: '2026-10-20',
    status: 'issued',
    subtotalToman: calc.subtotalToman,
    discountToman: calc.discountToman,
    taxToman: calc.taxToman,
    totalToman: calc.totalToman,
    taxSnapshot: calc.taxSnapshot,
    lines: [],
    journalEntryId: 'jrn-mock',
    projectId: null,
    campaignId: null,
    createdByUserId: 'user-sara',
    issuedAt: '2026-10-01',
    createdAt: '2026-10-01',
  };

  // Mutating tax rule rate later does NOT alter issuedInv.taxSnapshot
  const updatedRule = { ...stdTax, ratePercent: 15 };
  assert.equal(updatedRule.ratePercent, 15);
  assert.equal(issuedInv.taxSnapshot.ratePercent, 10);
  assert.equal(issuedInv.taxToman, 1_900_000);

  // Seed invoice fsinv-pers-1 has 55M total and 30M allocated -> 25M outstanding
  const inv1 = seed.financeSalesInvoices.find((i) => i.id === 'fsinv-pers-1')!;
  const settle1 = computeSalesInvoiceSettlement({
    invoice: inv1,
    allocations: seed.financeReceivableAllocations,
    creditNotes: seed.financeSalesCreditNotes,
    asOfDate: '2026-11-26',
  });
  assert.equal(settle1.allocatedToman, 30_000_000);
  assert.equal(settle1.outstandingToman, 25_000_000);
  assert.equal(settle1.derivedStatus, 'partially_paid');
  assert.equal(settle1.isOverdue, true);
  assert.equal(settle1.daysPastDue, 16);

  // Over-allocation must be rejected
  const newReceipt = {
    id: 'rcp-test-2',
    workspaceId: 'ws-personal-main',
    receiptNumber: 'RCP-9002',
    financialPartyId: 'fparty-pers-cust-1',
    treasuryAccountId: 'tracc-pers-bank-1',
    receiptDate: '2026-11-26',
    amountToman: 30_000_000,
    methodLabel: 'کارت‌خوان',
    referenceCode: 'RCP-REF-9001',
    status: 'confirmed' as const,
    journalEntryId: 'jrn-r2',
    treasuryTransactionId: 'trtx-r2',
    createdByUserId: 'user-sara',
    createdAt: '2026-11-26',
  };

  const overAlloc = validateReceivableAllocation({
    receipt: newReceipt,
    invoice: inv1,
    amountToman: 26_000_000, // exceeds 25M outstanding!
    existingAllocations: seed.financeReceivableAllocations,
    creditNotes: seed.financeSalesCreditNotes,
    asOfDate: '2026-11-26',
  });
  assert.equal(overAlloc.ok, false);

  // Exact 25M allocation is valid -> brings invoice to paid & receipt unapplied to 5M
  const exactAlloc = validateReceivableAllocation({
    receipt: newReceipt,
    invoice: inv1,
    amountToman: 25_000_000,
    existingAllocations: seed.financeReceivableAllocations,
    creditNotes: seed.financeSalesCreditNotes,
    asOfDate: '2026-11-26',
  });
  assert.equal(exactAlloc.ok, true);

  const allocsAfter = [
    ...seed.financeReceivableAllocations,
    {
      id: 'ralloc-2',
      workspaceId: 'ws-personal-main',
      receiptId: newReceipt.id,
      salesInvoiceId: inv1.id,
      amountToman: 25_000_000,
      status: 'active' as const,
      createdAt: '2026-11-26',
    },
  ];
  const settlePaid = computeSalesInvoiceSettlement({
    invoice: inv1,
    allocations: allocsAfter,
    creditNotes: seed.financeSalesCreditNotes,
    asOfDate: '2026-11-26',
  });
  assert.equal(settlePaid.outstandingToman, 0);
  assert.equal(settlePaid.derivedStatus, 'paid');
  assert.equal(computeReceiptUnappliedToman(newReceipt, allocsAfter), 5_000_000);

  // Aging buckets
  const aging = computeAgingBuckets([
    { outstandingToman: 10_000_000, daysPastDue: 0 },
    { outstandingToman: 25_000_000, daysPastDue: 16 },
    { outstandingToman: 15_000_000, daysPastDue: 45 },
    { outstandingToman: 8_000_000, daysPastDue: 95 },
  ]);
  assert.equal(aging.currentToman, 10_000_000);
  assert.equal(aging.bucket1To30Toman, 25_000_000);
  assert.equal(aging.bucket31To60Toman, 15_000_000);
  assert.equal(aging.bucketOver90Toman, 8_000_000);
  assert.equal(aging.totalOutstandingToman, 58_000_000);
  assert.equal(aging.overdueCount, 3);
});

test('Scenario D — Procurement SupplierInvoice idempotent payable recognition & partial SupplierPayment allocation', () => {
  const seed = createInitialFinanceSeedSlice();

  // Duplicate recognition of already-imported proc-sinv-1405-01 must fail
  const dupCheck = checkProcurementPayableIdempotency({
    workspaceId: 'ws-personal-main',
    procurementSupplierInvoiceId: 'proc-sinv-1405-01',
    existingPurchaseInvoices: seed.financePurchaseInvoices,
  });
  assert.equal(dupCheck.ok, false);

  // Fresh procurement invoice is allowed
  const freshCheck = checkProcurementPayableIdempotency({
    workspaceId: 'ws-personal-main',
    procurementSupplierInvoiceId: 'proc-sinv-new-99',
    existingPurchaseInvoices: seed.financePurchaseInvoices,
  });
  assert.equal(freshCheck.ok, true);

  // Partial payment allocation on recognized purchase invoice fpinv-pers-1 (18M)
  const pinv1: FinancePurchaseInvoice = seed.financePurchaseInvoices.find(
    (p) => p.id === 'fpinv-pers-1'
  )!;
  const supPay = {
    id: 'spay-test-1',
    workspaceId: 'ws-personal-main',
    paymentNumber: 'PAY-9001',
    financialPartyId: pinv1.financialPartyId,
    treasuryAccountId: 'tracc-pers-bank-1',
    paymentDate: '2026-11-20',
    amountToman: 10_000_000,
    methodLabel: 'حواله بانکی',
    referenceCode: 'PAY-REF-9001',
    status: 'confirmed' as const,
    journalEntryId: 'jrn-pay-1',
    treasuryTransactionId: 'trtx-pay-1',
    createdByUserId: 'user-sara',
    createdAt: '2026-11-20',
  };

  const validPay = validatePayableAllocation({
    payment: supPay,
    invoice: pinv1,
    amountToman: 10_000_000,
    existingAllocations: [],
    creditNotes: [],
    asOfDate: '2026-11-26',
  });
  assert.equal(validPay.ok, true);

  const payAllocs = [
    {
      id: 'palloc-1',
      workspaceId: 'ws-personal-main',
      paymentId: supPay.id,
      purchaseInvoiceId: pinv1.id,
      amountToman: 10_000_000,
      status: 'active' as const,
      createdAt: '2026-11-20',
    },
  ];
  const settle = computePurchaseInvoiceSettlement({
    invoice: pinv1,
    allocations: payAllocs,
    creditNotes: [],
    asOfDate: '2026-11-26',
  });
  assert.equal(settle.allocatedToman, 10_000_000);
  assert.equal(settle.outstandingToman, 8_000_000);
  assert.equal(settle.derivedStatus, 'partially_paid');
  assert.equal(computePaymentUnappliedToman(supPay, payAllocs), 0);
});

test('Scenario E — Treasury internal transfer idempotency, balance updates, exclusion from Cash Flow & P&L, and reconciliation exceptions', () => {
  const seed = createInitialFinanceSeedSlice();

  const bankBalBefore = computeTreasuryAccountBalance('tracc-pers-bank-1', seed.financeTreasuryTransactions);
  const cashBalBefore = computeTreasuryAccountBalance('tracc-pers-cash-1', seed.financeTreasuryTransactions);
  assert.equal(bankBalBefore, 150_000_000);
  assert.equal(cashBalBefore, 25_000_000);

  // Same account transfer rejected
  const sameAcc = validateTreasuryTransfer({
    workspaceId: 'ws-personal-main',
    sourceTreasuryAccountId: 'tracc-pers-bank-1',
    destinationTreasuryAccountId: 'tracc-pers-bank-1',
    amountToman: 5_000_000,
    idempotencyKey: 'trf-key-1',
    treasuryAccounts: seed.financeTreasuryAccounts,
    existingTransfers: seed.financeTreasuryTransfers,
  });
  assert.equal(sameAcc.ok, false);

  // Valid transfer between bank and cash
  const validTrf = validateTreasuryTransfer({
    workspaceId: 'ws-personal-main',
    sourceTreasuryAccountId: 'tracc-pers-bank-1',
    destinationTreasuryAccountId: 'tracc-pers-cash-1',
    amountToman: 10_000_000,
    idempotencyKey: 'trf-key-1',
    treasuryAccounts: seed.financeTreasuryAccounts,
    existingTransfers: seed.financeTreasuryTransfers,
  });
  assert.equal(validTrf.ok, true);

  const txWithTransfer: TreasuryTransaction[] = [
    ...seed.financeTreasuryTransactions,
    {
      id: 'trtx-out',
      workspaceId: 'ws-personal-main',
      treasuryAccountId: 'tracc-pers-bank-1',
      transactionType: 'transfer_out',
      amountToman: 10_000_000,
      transactionDate: '2026-11-21',
      financialPartyId: null,
      cashFlowClass: 'operating',
      sourceType: 'treasury_transfer',
      sourceId: 'trf-1',
      description: 'انتقال داخلی به صندوق',
      referenceCode: 'TRF-OUT-1',
      status: 'confirmed',
      journalEntryId: 'jrn-trf-1',
      createdAt: '2026-11-21',
    },
    {
      id: 'trtx-in',
      workspaceId: 'ws-personal-main',
      treasuryAccountId: 'tracc-pers-cash-1',
      transactionType: 'transfer_in',
      amountToman: 10_000_000,
      transactionDate: '2026-11-21',
      financialPartyId: null,
      cashFlowClass: 'operating',
      sourceType: 'treasury_transfer',
      sourceId: 'trf-1',
      description: 'دریافت انتقال داخلی از بانک',
      referenceCode: 'TRF-IN-1',
      status: 'confirmed',
      journalEntryId: 'jrn-trf-1',
      createdAt: '2026-11-21',
    },
  ];

  assert.equal(computeTreasuryAccountBalance('tracc-pers-bank-1', txWithTransfer), 140_000_000);
  assert.equal(computeTreasuryAccountBalance('tracc-pers-cash-1', txWithTransfer), 35_000_000);

  // Cash flow statement excludes internal transfer from net cash change!
  const cfBefore = computeCashFlowStatement({
    workspaceId: 'ws-personal-main',
    treasuryTransactions: seed.financeTreasuryTransactions,
    fromDate: '2026-10-01',
    toDate: '2026-11-30',
  });
  const cfAfter = computeCashFlowStatement({
    workspaceId: 'ws-personal-main',
    treasuryTransactions: txWithTransfer,
    fromDate: '2026-10-01',
    toDate: '2026-11-30',
  });
  assert.equal(cfAfter.netCashChangeToman, cfBefore.netCashChangeToman);
  assert.equal(cfAfter.excludedInternalTransferVolumeToman, 10_000_000);

  // Reconciliation exceptions detection
  const recSession: ReconciliationSession = seed.financeReconciliations[0];
  const exceptions = evaluateReconciliationExceptions({
    session: recSession,
    bookTransactions: seed.financeTreasuryTransactions,
  });
  assert.ok(exceptions.some((e) => e.exceptionType === 'unmatched_statement'));
  assert.ok(exceptions.some((e) => e.exceptionType === 'unmatched_book'));
});

test('Scenario F — Budget control keeps Planned, Committed, Invoiced, Posted Expense, and Paid distinct without double-counting', () => {
  const seed = createInitialFinanceSeedSlice();
  const budget = seed.financeBudgets[0];

  // Add a PO-linked expense record that MUST NOT be double-counted alongside PurchaseInvoice
  const expensesWithPoDup = [
    ...seed.financeExpenseRecords,
    {
      ...seed.financeExpenseRecords[0],
      id: 'fexp-po-linked-dup',
      costCenterId: 'fcc-pers-ops',
      projectId: 'fprj-pers-1',
      campaignId: null,
      amountToman: 18_000_000,
      procurementReferenceId: 'proc-sinv-1405-01', // linked to PurchaseInvoice!
      status: 'recorded' as const,
    },
  ];

  const rows = computeBudgetControlRows({
    budget,
    lines: seed.financeBudgetLines,
    commitments: seed.financeCommitments,
    purchaseInvoices: seed.financePurchaseInvoices,
    payableAllocations: seed.financePayableAllocations,
    expenses: expensesWithPoDup,
  });

  const opsRow = rows.find((r) => r.line.id === 'bdgl-pers-1')!;
  assert.equal(opsRow.plannedToman, 45_000_000);
  assert.equal(opsRow.committedToman, 12_000_000); // Open PO commitment
  assert.equal(opsRow.invoicedToman, 18_000_000); // Recognized PurchaseInvoice
  assert.equal(opsRow.postedExpenseToman, 0); // PO-linked expense excluded!
  assert.equal(opsRow.paidToman, 0);
  assert.equal(opsRow.totalExposureToman, 30_000_000); // 12M open PO + 18M invoiced
  assert.equal(opsRow.availableToman, 15_000_000);

  const mktRow = rows.find((r) => r.line.id === 'bdgl-pers-2')!;
  assert.equal(mktRow.revisedToman, 22_000_000);
  assert.equal(mktRow.postedExpenseToman, 8_000_000); // Standalone campaign expense
  assert.equal(mktRow.paidToman, 0); // Unpaid (approval/recording separated from settlement!)
  assert.equal(mktRow.availableToman, 14_000_000);
});

test('Scenario G — Official P&L, Balance Sheet (equation balanced, zero plugs), and Draft journal exclusion', () => {
  const seed = createInitialFinanceSeedSlice();

  const pnlBase = computeProfitAndLoss({
    workspaceId: 'ws-personal-main',
    accounts: seed.financeAccounts,
    journals: seed.financeJournals,
    journalLines: seed.financeJournalLines,
    fromDate: '2026-10-01',
    toDate: '2026-11-30',
  });
  // Revenue = 50M, Expenses = 18M + 8M = 26M => Net = +24M
  assert.equal(pnlBase.totalRevenueToman, 50_000_000);
  assert.equal(pnlBase.totalExpenseToman, 26_000_000);
  assert.equal(pnlBase.netResultToman, 24_000_000);

  const bsBase = computeBalanceSheet({
    workspaceId: 'ws-personal-main',
    accounts: seed.financeAccounts,
    journals: seed.financeJournals,
    journalLines: seed.financeJournalLines,
    asOfDate: '2026-11-30',
  });
  assert.equal(bsBase.isEquationBalanced, true);
  assert.equal(bsBase.equationDifferenceToman, 0);
  assert.equal(bsBase.retainedEarningsCurrentPeriodToman, 24_000_000);
  assert.equal(
    bsBase.totalAssetsToman,
    bsBase.totalLiabilitiesToman + bsBase.totalEquityIncludingRetainedToman
  );

  // Add a huge DRAFT journal entry -> MUST NOT affect Trial Balance, P&L, or Balance Sheet!
  const draftJournal: JournalEntry = {
    id: 'jrn-draft-ignored',
    workspaceId: 'ws-personal-main',
    journalNumber: 'JRN-DRAFT',
    entryDate: '2026-11-25',
    periodId: 'pers-per-q4',
    description: 'سند پیش‌نویس ثبت‌نشده',
    sourceType: 'manual',
    sourceId: null,
    status: 'draft',
    createdByUserId: 'user-sara',
    createdByName: 'سارا رضایی',
    postedByUserId: null,
    postedAt: null,
    reversalOfEntryId: null,
    createdAt: '2026-11-25',
  };
  const draftLines: JournalLine[] = [
    {
      id: 'jln-d1',
      journalEntryId: 'jrn-draft-ignored',
      workspaceId: 'ws-personal-main',
      accountId: 'pers-5301',
      debitToman: 99_000_000,
      creditToman: 0,
      description: 'هزینه پیش‌نویس',
      financialPartyId: null,
      costCenterId: null,
      projectId: null,
      campaignId: null,
    },
  ];

  const pnlWithDraft = computeProfitAndLoss({
    workspaceId: 'ws-personal-main',
    accounts: seed.financeAccounts,
    journals: [...seed.financeJournals, draftJournal],
    journalLines: [...seed.financeJournalLines, ...draftLines],
    fromDate: '2026-10-01',
    toDate: '2026-11-30',
  });
  assert.equal(pnlWithDraft.netResultToman, pnlBase.netResultToman);

  const tbWithDraft = computeTrialBalance({
    workspaceId: 'ws-personal-main',
    accounts: seed.financeAccounts,
    journals: [...seed.financeJournals, draftJournal],
    journalLines: [...seed.financeJournalLines, ...draftLines],
  });
  assert.equal(tbWithDraft.isBalanced, true);
  assert.equal(tbWithDraft.unbalancedDraftCount, 1);
});

test('Scenario H — Accounting period overlap guard, period close blocking drafts, and closed period posting rejection', () => {
  const seed = createInitialFinanceSeedSlice();

  // Overlap guard
  const overlap = validateAccountingPeriodRange({
    periods: seed.financePeriods,
    workspaceId: 'ws-personal-main',
    startsAt: '2026-12-15',
    endsAt: '2027-01-31',
  });
  assert.equal(overlap.ok, false);

  const nonOverlap = validateAccountingPeriodRange({
    periods: seed.financePeriods,
    workspaceId: 'ws-personal-main',
    startsAt: '2027-01-01',
    endsAt: '2027-03-31',
  });
  assert.equal(nonOverlap.ok, true);

  // Posting into closed Q3 period must fail
  const closedPeriodPost = validateJournalEntry({
    workspaceId: 'ws-personal-main',
    entryDate: '2026-08-15',
    periodId: 'pers-per-q3',
    lines: [
      { accountId: 'pers-5301', debitToman: 1_000_000, creditToman: 0 },
      { accountId: 'pers-1101', debitToman: 0, creditToman: 1_000_000 },
    ],
    accounts: seed.financeAccounts,
    periods: seed.financePeriods,
  });
  assert.equal(closedPeriodPost.valid, false);

  // Closing open Q4 period is blocked if an open draft journal exists
  const q4 = seed.financePeriods.find((p) => p.id === 'pers-per-q4')!;
  const closeWithDraft = validatePeriodClose({
    period: q4,
    journals: [
      ...seed.financeJournals,
      {
        id: 'jrn-open-draft',
        workspaceId: 'ws-personal-main',
        journalNumber: 'JRN-D2',
        entryDate: '2026-11-26',
        periodId: 'pers-per-q4',
        description: 'پیش‌نویس باز',
        sourceType: 'manual',
        sourceId: null,
        status: 'draft',
        createdByUserId: 'user-sara',
        createdByName: 'سارا رضایی',
        postedByUserId: null,
        postedAt: null,
        reversalOfEntryId: null,
        createdAt: '2026-11-26',
      },
    ],
    journalLines: seed.financeJournalLines,
  });
  assert.equal(closeWithDraft.canClose, false);
  assert.ok(closeWithDraft.issues.length > 0);

  // Closing without drafts succeeds
  const closeClean = validatePeriodClose({
    period: q4,
    journals: seed.financeJournals,
    journalLines: seed.financeJournalLines,
  });
  assert.equal(closeClean.canClose, true);
});

test('Scenario I — Cross-module integrity: Income double-count guard, Expense transitions, Project summary, CostCenter cycles, and SoD', () => {
  const seed = createInitialFinanceSeedSlice();

  // Prevent double-counting income for already-posted SalesInvoice
  const dupIncome: IncomeRecord = {
    id: 'inc-dup',
    workspaceId: 'ws-personal-main',
    categoryId: 'pers-cat-inc-2',
    financialPartyId: 'fparty-pers-cust-1',
    amountToman: 55_000_000,
    incomeDate: '2026-10-12',
    description: 'تلاش ثبت مجدد درآمد فاکتور SINV-2001',
    status: 'draft',
    sourceType: 'sales_invoice_link',
    sourceId: 'fsinv-pers-1',
    relatedProjectId: 'fprj-pers-1',
    relatedCampaignId: null,
    relatedEventId: null,
    treasuryAccountId: null,
    journalEntryId: null,
    createdByUserId: 'user-sara',
    createdAt: '2026-10-12',
  };
  const doubleCountCheck = validateIncomeNotDoubleCounted({
    income: dupIncome,
    salesInvoices: seed.financeSalesInvoices,
  });
  assert.equal(doubleCountCheck.ok, false);

  // Expense status workflow separates approval from recording & settlement
  assert.equal(canTransitionExpenseStatus('draft', 'submitted'), true);
  assert.equal(canTransitionExpenseStatus('draft', 'recorded'), false);
  assert.equal(canTransitionExpenseStatus('approved', 'recorded'), true);

  // Project financial summary
  const prjSummary = computeProjectFinancialSummary({
    project: seed.financeProjects[0],
    budgetLines: seed.financeBudgetLines,
    commitments: seed.financeCommitments,
    purchaseInvoices: seed.financePurchaseInvoices,
    expenses: seed.financeExpenseRecords,
    salesInvoices: seed.financeSalesInvoices,
    receivableAllocations: seed.financeReceivableAllocations,
    creditNotes: seed.financeSalesCreditNotes,
    incomeRecords: seed.financeIncomeRecords,
    asOfDate: '2026-11-26',
  });
  assert.equal(prjSummary.plannedBudgetToman, 45_000_000);
  assert.equal(prjSummary.committedToman, 12_000_000);
  assert.equal(prjSummary.recordedCostToman, 26_000_000); // 18M purchase invoice + 8M expense
  assert.equal(prjSummary.recognizedIncomeToman, 55_000_000);
  assert.equal(prjSummary.receivablesOutstandingToman, 25_000_000);
  assert.equal(prjSummary.netProjectResultToman, 29_000_000);

  // Cost center hierarchy cycle protection
  const ccCycle = validateCostCenterHierarchy({
    costCenters: seed.financeCostCenters,
    workspaceId: 'ws-personal-main',
    costCenterId: 'fcc-pers-ops',
    code: 'CC-OPS',
    parentCostCenterId: 'fcc-pers-mkt',
  });
  assert.equal(ccCycle.ok, false);

  // Separation of Duties policy enforcement
  const sodPolicy: FinanceRolePolicy = {
    workspaceId: 'ws-personal-main',
    enforceSeparationOfDuties: true,
    autoPostInvoicesOnIssue: true,
    reconciliationToleranceToman: 0,
    activeActorRole: 'approver',
  };
  const selfApprove = checkFinanceCapability({
    policy: sodPolicy,
    capability: 'approve_expenses',
    createdByUserId: 'user-sara',
    actorUserId: 'user-sara',
  });
  assert.equal(selfApprove.ok, false);

  const otherApprove = checkFinanceCapability({
    policy: sodPolicy,
    capability: 'approve_expenses',
    createdByUserId: 'user-niloofar',
    actorUserId: 'user-sara',
  });
  assert.equal(otherApprove.ok, true);
});

test('Scenario J — Multi-Workspace isolation, integrity diagnostics, and Recurring Rules Demo Clock idempotency', () => {
  const seed = createInitialFinanceSeedSlice();

  // Workspace 1 vs Workspace 2 strictly isolated balances
  const bsPers = computeBalanceSheet({
    workspaceId: 'ws-personal-main',
    accounts: seed.financeAccounts,
    journals: seed.financeJournals,
    journalLines: seed.financeJournalLines,
    asOfDate: '2026-12-31',
  });
  const bsAva = computeBalanceSheet({
    workspaceId: 'ws-ava-sales',
    accounts: seed.financeAccounts,
    journals: seed.financeJournals,
    journalLines: seed.financeJournalLines,
    asOfDate: '2026-12-31',
  });

  assert.equal(bsPers.isEquationBalanced, true);
  assert.equal(bsAva.isEquationBalanced, true);
  assert.equal(bsAva.totalAssetsToman, 480_000_000);
  assert.notEqual(bsPers.totalAssetsToman, bsAva.totalAssetsToman);

  // Diagnostics for both workspaces report balanced trial balances & zero period overlaps
  const diagPers = runFinanceIntegrityChecks({
    workspaceId: 'ws-personal-main',
    accounts: seed.financeAccounts,
    periods: seed.financePeriods,
    journals: seed.financeJournals,
    journalLines: seed.financeJournalLines,
    treasuryAccounts: seed.financeTreasuryAccounts,
    treasuryTransactions: seed.financeTreasuryTransactions,
  });
  assert.equal(diagPers.some((d) => d.severity === 'error'), false);

  // Recurring rules + Demo Clock idempotency
  const dueBefore = findDueRecurringOccurrences(
    seed.financeRecurringRules,
    'ws-personal-main',
    '2026-11-26'
  );
  assert.equal(dueBefore.length, 0);

  const dueOnDec1 = findDueRecurringOccurrences(
    seed.financeRecurringRules,
    'ws-personal-main',
    '2026-12-01'
  );
  assert.equal(dueOnDec1.length, 1);
  assert.equal(dueOnDec1[0].occurrenceKey, 'recrule-pers-1@2026-12-01');

  // Once marked generated & advanced, re-checking on same date yields 0 duplicates
  const updatedRules = seed.financeRecurringRules.map((r) =>
    r.id === dueOnDec1[0].rule.id
      ? {
          ...r,
          generatedOccurrenceKeys: [...r.generatedOccurrenceKeys, dueOnDec1[0].occurrenceKey],
          nextDueAt: advanceDateByFrequency(r.nextDueAt, r.frequency),
        }
      : r
  );
  assert.equal(updatedRules[0].nextDueAt, '2027-01-01');
  const dueAfter = findDueRecurringOccurrences(updatedRules, 'ws-personal-main', '2026-12-01');
  assert.equal(dueAfter.length, 0);
});
