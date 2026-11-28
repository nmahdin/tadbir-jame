/* ==================== TADBIR Comprehensive — Pure Double-Entry Finance Engine ==================== */
/* UI-independent, deterministic integer-Toman accounting, AR/AP, Treasury, Budgets & Reporting */

import type {
  AccountingPeriod,
  Budget,
  BudgetLine,
  CashFlowClassification,
  CustomerReceipt,
  ExpenseRecord,
  ExpenseRecordStatus,
  FinanceAccount,
  FinanceAccountType,
  FinanceCostCenter,
  FinanceProjectRef,
  FinancePurchaseInvoice,
  FinanceRolePolicy,
  FinanceSalesInvoice,
  IncomeRecord,
  JournalEntry,
  JournalLine,
  PayableAllocation,
  ProcurementCommitment,
  ReceivableAllocation,
  ReconciliationException,
  ReconciliationSession,
  RecurringFinanceRule,
  SalesCreditNote,
  SupplierCreditNote,
  SupplierPayment,
  TaxCalculationSnapshot,
  TaxRule,
  TreasuryAccount,
  TreasuryTransaction,
  TreasuryTransfer,
} from './types';

export interface EngineResult<T = void> {
  ok: boolean;
  message: string;
  data?: T;
}

/* ==================== 1. Deterministic Integer Toman & Tax Math ==================== */

export function toIntegerToman(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

export function roundPercentOfToman(baseToman: number, ratePercent: number): number {
  const safeBase = toIntegerToman(baseToman);
  const basisPoints = Math.round(ratePercent * 100); // e.g., 9.5% -> 950 bps
  return Math.round((safeBase * basisPoints) / 10000);
}

export function isDateInRange(date: string, from: string, to: string | null): boolean {
  if (date < from) return false;
  if (to && date > to) return false;
  return true;
}

export function computeInvoiceTotalsWithTaxSnapshot(params: {
  lines: Array<{
    quantity: number;
    unitPriceToman: number;
    discountToman: number;
    taxRule?: TaxRule | null;
  }>;
  issueDate: string;
}): {
  subtotalToman: number;
  discountToman: number;
  taxToman: number;
  totalToman: number;
  lineResults: Array<{
    grossToman: number;
    discountToman: number;
    taxableToman: number;
    taxRatePercent: number;
    taxAmountToman: number;
    lineTotalToman: number;
  }>;
  taxSnapshot: TaxCalculationSnapshot;
} {
  let subtotalToman = 0;
  let discountToman = 0;
  let taxToman = 0;
  let primaryRule: TaxRule | null = null;

  const lineResults = params.lines.map((line) => {
    const qty = Math.max(1, Math.round(line.quantity));
    const unit = Math.max(0, toIntegerToman(line.unitPriceToman));
    const grossToman = qty * unit;
    const disc = Math.min(grossToman, Math.max(0, toIntegerToman(line.discountToman)));
    const taxableToman = grossToman - disc;

    let effectiveRate = 0;
    if (
      line.taxRule &&
      line.taxRule.status === 'active' &&
      !line.taxRule.isExempt &&
      isDateInRange(params.issueDate, line.taxRule.effectiveFrom, line.taxRule.effectiveTo)
    ) {
      effectiveRate = line.taxRule.ratePercent;
      if (!primaryRule) primaryRule = line.taxRule;
    } else if (line.taxRule && !primaryRule) {
      primaryRule = line.taxRule;
    }

    const taxAmountToman = effectiveRate > 0 ? roundPercentOfToman(taxableToman, effectiveRate) : 0;
    const lineTotalToman = taxableToman + taxAmountToman;

    subtotalToman += grossToman;
    discountToman += disc;
    taxToman += taxAmountToman;

    return {
      grossToman,
      discountToman: disc,
      taxableToman,
      taxRatePercent: effectiveRate,
      taxAmountToman,
      lineTotalToman,
    };
  });

  const totalToman = subtotalToman - discountToman + taxToman;
  const resolvedPrimary = primaryRule as TaxRule | null;

  return {
    subtotalToman,
    discountToman,
    taxToman,
    totalToman,
    lineResults,
    taxSnapshot: {
      taxRuleId: resolvedPrimary?.id ?? null,
      taxRuleName: resolvedPrimary?.name ?? 'بدون مالیات / معاف',
      ratePercent: resolvedPrimary && !resolvedPrimary.isExempt ? resolvedPrimary.ratePercent : 0,
      isExempt: resolvedPrimary ? resolvedPrimary.isExempt : true,
      taxAmountToman: taxToman,
    },
  };
}

export function defaultNormalBalanceForType(type: FinanceAccountType): 'debit' | 'credit' {
  return type === 'asset' || type === 'expense' ? 'debit' : 'credit';
}

export function finMakeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/* ==================== 2. Hierarchy & Cycle Validation (Sections 9, 24) ==================== */

export function validateAccountHierarchy(params: {
  accounts: FinanceAccount[];
  workspaceId: string;
  accountId?: string;
  code: string;
  parentAccountId: string | null;
}): EngineResult {
  const cleanCode = params.code.trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, message: 'کد حساب الزامی است.' };
  }
  const wsAccounts = params.accounts.filter((a) => a.workspaceId === params.workspaceId);
  const duplicate = wsAccounts.find(
    (a) => a.code.trim().toUpperCase() === cleanCode && a.id !== params.accountId
  );
  if (duplicate) {
    return { ok: false, message: `کد حساب «${cleanCode}» در این فضای کاری تکراری است.` };
  }
  if (!params.parentAccountId) return { ok: true, message: 'معتبر' };
  if (params.accountId && params.parentAccountId === params.accountId) {
    return { ok: false, message: 'یک حساب نمی‌تواند والد خودش باشد.' };
  }

  const byId = new Map(wsAccounts.map((a) => [a.id, a]));
  if (!byId.has(params.parentAccountId)) {
    return { ok: false, message: 'حساب والد انتخاب‌شده در این فضای کاری وجود ندارد.' };
  }
  const visited = new Set<string>();
  let cursor: string | null = params.parentAccountId;
  while (cursor) {
    if (params.accountId && cursor === params.accountId) {
      return { ok: false, message: 'حلقه (Cycle) در ساختار درختی کدینگ حساب‌ها مجاز نیست.' };
    }
    if (visited.has(cursor)) {
      return { ok: false, message: 'حلقه در زنجیره حساب‌های والد تشخیص داده شد.' };
    }
    visited.add(cursor);
    cursor = byId.get(cursor)?.parentAccountId ?? null;
  }
  return { ok: true, message: 'ساختار حساب معتبر است.' };
}

export function validateCostCenterHierarchy(params: {
  costCenters: FinanceCostCenter[];
  workspaceId: string;
  costCenterId?: string;
  code: string;
  parentCostCenterId: string | null;
}): EngineResult {
  const cleanCode = params.code.trim().toUpperCase();
  if (!cleanCode) return { ok: false, message: 'کد مرکز هزینه الزامی است.' };
  const scoped = params.costCenters.filter((c) => c.workspaceId === params.workspaceId);
  const dup = scoped.find(
    (c) => c.code.trim().toUpperCase() === cleanCode && c.id !== params.costCenterId
  );
  if (dup) return { ok: false, message: `کد مرکز هزینه «${cleanCode}» تکراری است.` };
  if (!params.parentCostCenterId) return { ok: true, message: 'معتبر' };
  if (params.costCenterId && params.parentCostCenterId === params.costCenterId) {
    return { ok: false, message: 'مرکز هزینه نمی‌تواند والد خودش باشد.' };
  }

  const byId = new Map(scoped.map((c) => [c.id, c]));
  const visited = new Set<string>();
  let cursor: string | null = params.parentCostCenterId;
  while (cursor) {
    if (params.costCenterId && cursor === params.costCenterId) {
      return { ok: false, message: 'حلقه در سلسله‌مراتب مراکز هزینه مجاز نیست.' };
    }
    if (visited.has(cursor)) return { ok: false, message: 'حلقه در مراکز هزینه والد شناسایی شد.' };
    visited.add(cursor);
    cursor = byId.get(cursor)?.parentCostCenterId ?? null;
  }
  return { ok: true, message: 'معتبر' };
}

/* ==================== 3. Accounting Periods (Section 12) ==================== */

export function periodsOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function validateAccountingPeriodRange(params: {
  periods: AccountingPeriod[];
  workspaceId: string;
  startsAt: string;
  endsAt: string;
  excludePeriodId?: string;
}): EngineResult {
  if (!params.startsAt || !params.endsAt || params.startsAt > params.endsAt) {
    return { ok: false, message: 'بازه تاریخ دوره حسابداری نامعتبر است.' };
  }
  const conflict = params.periods.find(
    (p) =>
      p.workspaceId === params.workspaceId &&
      p.id !== params.excludePeriodId &&
      periodsOverlap(params.startsAt, params.endsAt, p.startsAt, p.endsAt)
  );
  if (conflict) {
    return {
      ok: false,
      message: `بازه انتخاب‌شده با دوره «${conflict.name}» (${conflict.startsAt} تا ${conflict.endsAt}) هم‌پوشانی دارد.`,
    };
  }
  return { ok: true, message: 'بازه دوره معتبر است.' };
}

export function findPeriodForDate(
  periods: AccountingPeriod[],
  workspaceId: string,
  date: string
): AccountingPeriod | undefined {
  return periods.find(
    (p) => p.workspaceId === workspaceId && date >= p.startsAt && date <= p.endsAt
  );
}

export function validatePeriodClose(params: {
  period: AccountingPeriod;
  journals: JournalEntry[];
  journalLines: JournalLine[];
}): { canClose: boolean; issues: string[] } {
  const issues: string[] = [];
  if (params.period.status === 'closed') {
    issues.push('این دوره هم‌اکنون بسته است.');
  }
  const periodDrafts = params.journals.filter(
    (j) =>
      j.workspaceId === params.period.workspaceId &&
      j.periodId === params.period.id &&
      j.status === 'draft'
  );
  if (periodDrafts.length > 0) {
    issues.push(
      `${periodDrafts.length} سند حسابداری پیش‌نویس در این دوره ثبت‌نشده باقی مانده است.`
    );
  }
  const postedInPeriod = params.journals.filter(
    (j) =>
      j.workspaceId === params.period.workspaceId &&
      j.periodId === params.period.id &&
      (j.status === 'posted' || j.status === 'reversed')
  );
  for (const j of postedInPeriod) {
    const lines = params.journalLines.filter((l) => l.journalEntryId === j.id);
    const debit = lines.reduce((s, l) => s + l.debitToman, 0);
    const credit = lines.reduce((s, l) => s + l.creditToman, 0);
    if (debit !== credit) {
      issues.push(`سند ${j.journalNumber} تراز نیست (اختلاف ${Math.abs(debit - credit)} تومان).`);
    }
  }
  return { canClose: issues.length === 0, issues };
}

/* ==================== 4. Double-Entry Journal Validation, Posting & Reversal ==================== */

export interface JournalValidationReport {
  valid: boolean;
  totalDebitToman: number;
  totalCreditToman: number;
  differenceToman: number;
  errors: string[];
}

export function validateJournalEntry(params: {
  workspaceId: string;
  entryDate: string;
  periodId: string;
  lines: Array<{
    accountId: string;
    debitToman: number;
    creditToman: number;
  }>;
  accounts: FinanceAccount[];
  periods: AccountingPeriod[];
}): JournalValidationReport {
  const errors: string[] = [];
  const wsAccounts = new Map(
    params.accounts.filter((a) => a.workspaceId === params.workspaceId).map((a) => [a.id, a])
  );
  const period = params.periods.find(
    (p) => p.id === params.periodId && p.workspaceId === params.workspaceId
  );

  if (!period) {
    errors.push('دوره حسابداری معتبر برای این فضای کاری انتخاب نشده است.');
  } else {
    if (period.status !== 'open') {
      errors.push(`ثبت قطعی سند در دوره بسته‌شده یا در حال بستن «${period.name}» مجاز نیست.`);
    }
    if (params.entryDate < period.startsAt || params.entryDate > period.endsAt) {
      errors.push(
        `تاریخ سند (${params.entryDate}) خارج از بازه دوره «${period.name}» (${period.startsAt} تا ${period.endsAt}) است.`
      );
    }
  }

  if (params.lines.length < 2) {
    errors.push('هر سند حسابداری دوبل باید حداقل دارای ۲ ردیف باشد.');
  }

  let totalDebitToman = 0;
  let totalCreditToman = 0;

  params.lines.forEach((line, idx) => {
    const rowNo = idx + 1;
    const acc = wsAccounts.get(line.accountId);
    if (!acc) {
      errors.push(`ردیف ${rowNo}: حساب انتخاب‌شده متعلق به این فضای کاری نیست.`);
    } else {
      if (!acc.postingAllowed) {
        errors.push(`ردیف ${rowNo}: ثبت سند روی حساب کل/گروه غیرقابل‌ثبت «${acc.code} - ${acc.name}» ممنوع است.`);
      }
      if (acc.status !== 'active') {
        errors.push(`ردیف ${rowNo}: حساب «${acc.code} - ${acc.name}» غیرفعال است.`);
      }
    }

    if (!Number.isInteger(line.debitToman) || !Number.isInteger(line.creditToman)) {
      errors.push(`ردیف ${rowNo}: مبالغ بدهکار و بستانکار باید عدد صحیح تومان باشند.`);
    }
    if (line.debitToman < 0 || line.creditToman < 0) {
      errors.push(`ردیف ${rowNo}: مبلغ منفی در ردیف سند مجاز نیست.`);
    }
    if (line.debitToman > 0 && line.creditToman > 0) {
      errors.push(`ردیف ${rowNo}: یک ردیف نمی‌تواند هم‌زمان دارای بدهکار و بستانکار مثبت باشد.`);
    }
    if (line.debitToman === 0 && line.creditToman === 0) {
      errors.push(`ردیف ${rowNo}: مبلغ ردیف نمی‌تواند صفر باشد.`);
    }

    totalDebitToman += toIntegerToman(line.debitToman);
    totalCreditToman += toIntegerToman(line.creditToman);
  });

  const differenceToman = Math.abs(totalDebitToman - totalCreditToman);
  if (totalDebitToman <= 0 || totalCreditToman <= 0) {
    errors.push('جمع بدهکار و بستانکار سند باید بزرگ‌تر از صفر باشد.');
  }
  if (differenceToman !== 0) {
    errors.push(
      `سند تراز نیست: جمع بدهکار (${totalDebitToman.toLocaleString('en-US')}) با جمع بستانکار (${totalCreditToman.toLocaleString('en-US')}) برابر نیست.`
    );
  }

  return {
    valid: errors.length === 0,
    totalDebitToman,
    totalCreditToman,
    differenceToman,
    errors,
  };
}

export function buildReversalJournal(params: {
  originalEntry: JournalEntry;
  originalLines: JournalLine[];
  reversalJournalNumber: string;
  reversalDate: string;
  periodId: string;
  actorUserId: string;
  actorName: string;
  reason: string;
  periods: AccountingPeriod[];
  accounts: FinanceAccount[];
}): EngineResult<{ reversalEntry: JournalEntry; reversalLines: JournalLine[] }> {
  if (params.originalEntry.status !== 'posted') {
    return {
      ok: false,
      message:
        params.originalEntry.status === 'reversed'
          ? 'این سند قبلاً برگشت خورده است و امکان برگشت تکراری وجود ندارد.'
          : 'فقط اسناد ثبت قطعی‌شده (Posted) قابل برگشت هستند.',
    };
  }
  if (params.originalEntry.reversedByEntryId) {
    return { ok: false, message: 'برای این سند قبلاً سند برگشتی ثبت شده است.' };
  }

  const revId = finMakeId('jrn');
  const reversalLines: JournalLine[] = params.originalLines.map((l) => ({
    id: finMakeId('jln'),
    journalEntryId: revId,
    workspaceId: params.originalEntry.workspaceId,
    accountId: l.accountId,
    debitToman: l.creditToman,
    creditToman: l.debitToman,
    description: `برگشت: ${l.description}`,
    financialPartyId: l.financialPartyId,
    costCenterId: l.costCenterId,
    projectId: l.projectId,
    campaignId: l.campaignId,
  }));

  const validation = validateJournalEntry({
    workspaceId: params.originalEntry.workspaceId,
    entryDate: params.reversalDate,
    periodId: params.periodId,
    lines: reversalLines,
    accounts: params.accounts,
    periods: params.periods,
  });
  if (!validation.valid) {
    return { ok: false, message: validation.errors[0] ?? 'امکان ثبت سند برگشتی در این دوره نیست.' };
  }

  const reversalEntry: JournalEntry = {
    id: revId,
    workspaceId: params.originalEntry.workspaceId,
    journalNumber: params.reversalJournalNumber,
    entryDate: params.reversalDate,
    periodId: params.periodId,
    description: `سند برگشتی بابت ${params.originalEntry.journalNumber} — ${params.reason}`,
    sourceType: 'reversal',
    sourceId: params.originalEntry.id,
    status: 'posted',
    createdByUserId: params.actorUserId,
    createdByName: params.actorName,
    postedByUserId: params.actorUserId,
    postedByName: params.actorName,
    postedAt: new Date().toISOString(),
    reversalOfEntryId: params.originalEntry.id,
    reversalReason: params.reason,
    createdAt: params.reversalDate,
  };

  return {
    ok: true,
    message: `سند برگشتی ${reversalEntry.journalNumber} با تراز کامل ثبت شد.`,
    data: { reversalEntry, reversalLines },
  };
}

/* ==================== 5. Derived General Ledger, Account Balances & Trial Balance ==================== */

export interface AccountBalanceRow {
  account: FinanceAccount;
  openingDebitToman: number;
  openingCreditToman: number;
  periodDebitToman: number;
  periodCreditToman: number;
  totalDebitToman: number;
  totalCreditToman: number;
  /** Signed balance in account's normal direction (positive = normal side) */
  netNormalBalanceToman: number;
  closingDebitToman: number;
  closingCreditToman: number;
  postedLineCount: number;
}

export function isJournalPostedForLedger(j: JournalEntry): boolean {
  // Reversed entries remain in ledger because their mirror reversal entry is also posted;
  // together they net to zero while maintaining immutable auditability.
  return j.status === 'posted' || j.status === 'reversed';
}

export function computeTrialBalance(params: {
  workspaceId: string;
  accounts: FinanceAccount[];
  journals: JournalEntry[];
  journalLines: JournalLine[];
  fromDate?: string;
  toDate?: string;
  periodId?: string;
}): {
  rows: AccountBalanceRow[];
  totalDebitToman: number;
  totalCreditToman: number;
  totalClosingDebitToman: number;
  totalClosingCreditToman: number;
  isBalanced: boolean;
  unbalancedDraftCount: number;
} {
  const wsAccounts = params.accounts
    .filter((a) => a.workspaceId === params.workspaceId)
    .sort((a, b) => a.code.localeCompare(b.code));

  const wsJournals = params.journals.filter((j) => j.workspaceId === params.workspaceId);
  const postedMap = new Map<string, JournalEntry>();
  let unbalancedDraftCount = 0;

  for (const j of wsJournals) {
    if (j.status === 'draft') {
      const lines = params.journalLines.filter((l) => l.journalEntryId === j.id);
      const d = lines.reduce((s, l) => s + l.debitToman, 0);
      const c = lines.reduce((s, l) => s + l.creditToman, 0);
      if (d !== c || lines.length < 2) unbalancedDraftCount += 1;
      continue;
    }
    if (!isJournalPostedForLedger(j)) continue;
    if (params.toDate && j.entryDate > params.toDate) continue;
    if (params.periodId && j.periodId !== params.periodId) continue;
    postedMap.set(j.id, j);
  }

  const accStats = new Map<
    string,
    {
      openD: number;
      openC: number;
      perD: number;
      perC: number;
      count: number;
    }
  >();

  for (const line of params.journalLines) {
    if (line.workspaceId !== params.workspaceId) continue;
    const journal = postedMap.get(line.journalEntryId);
    if (!journal) continue;

    const cur = accStats.get(line.accountId) ?? {
      openD: 0,
      openC: 0,
      perD: 0,
      perC: 0,
      count: 0,
    };
    const isOpening =
      journal.sourceType === 'opening_balance' ||
      Boolean(params.fromDate && journal.entryDate < params.fromDate);
    if (isOpening) {
      cur.openD += line.debitToman;
      cur.openC += line.creditToman;
    } else {
      cur.perD += line.debitToman;
      cur.perC += line.creditToman;
    }
    cur.count += 1;
    accStats.set(line.accountId, cur);
  }

  let totalDebitToman = 0;
  let totalCreditToman = 0;
  let totalClosingDebitToman = 0;
  let totalClosingCreditToman = 0;

  const rows: AccountBalanceRow[] = wsAccounts.map((account) => {
    const s = accStats.get(account.id) ?? { openD: 0, openC: 0, perD: 0, perC: 0, count: 0 };
    const totalD = s.openD + s.perD;
    const totalC = s.openC + s.perC;
    const rawDiff = totalD - totalC;
    const closingDebitToman = rawDiff > 0 ? rawDiff : 0;
    const closingCreditToman = rawDiff < 0 ? Math.abs(rawDiff) : 0;
    const netNormalBalanceToman =
      account.normalBalance === 'debit' ? totalD - totalC : totalC - totalD;

    totalDebitToman += totalD;
    totalCreditToman += totalC;
    totalClosingDebitToman += closingDebitToman;
    totalClosingCreditToman += closingCreditToman;

    return {
      account,
      openingDebitToman: s.openD,
      openingCreditToman: s.openC,
      periodDebitToman: s.perD,
      periodCreditToman: s.perC,
      totalDebitToman: totalD,
      totalCreditToman: totalC,
      netNormalBalanceToman,
      closingDebitToman,
      closingCreditToman,
      postedLineCount: s.count,
    };
  });

  return {
    rows,
    totalDebitToman,
    totalCreditToman,
    totalClosingDebitToman,
    totalClosingCreditToman,
    isBalanced:
      totalDebitToman === totalCreditToman && totalClosingDebitToman === totalClosingCreditToman,
    unbalancedDraftCount,
  };
}

export interface LedgerEntryRow {
  lineId: string;
  journalEntryId: string;
  journalNumber: string;
  entryDate: string;
  accountId: string;
  accountCode: string;
  accountName: string;
  description: string;
  debitToman: number;
  creditToman: number;
  runningBalanceToman: number;
  sourceType: JournalEntry['sourceType'];
  journalStatus: JournalEntry['status'];
}

export function computeAccountLedger(params: {
  workspaceId: string;
  accountId: string;
  accounts: FinanceAccount[];
  journals: JournalEntry[];
  journalLines: JournalLine[];
}): LedgerEntryRow[] {
  const account = params.accounts.find(
    (a) => a.id === params.accountId && a.workspaceId === params.workspaceId
  );
  if (!account) return [];
  const postedMap = new Map(
    params.journals
      .filter((j) => j.workspaceId === params.workspaceId && isJournalPostedForLedger(j))
      .map((j) => [j.id, j])
  );

  const matched = params.journalLines
    .filter(
      (l) =>
        l.workspaceId === params.workspaceId &&
        l.accountId === params.accountId &&
        postedMap.has(l.journalEntryId)
    )
    .map((l) => ({ line: l, journal: postedMap.get(l.journalEntryId)! }))
    .sort((a, b) => {
      const cmp = a.journal.entryDate.localeCompare(b.journal.entryDate);
      if (cmp !== 0) return cmp;
      return a.journal.journalNumber.localeCompare(b.journal.journalNumber);
    });

  let running = 0;
  return matched.map(({ line, journal }) => {
    running +=
      account.normalBalance === 'debit'
        ? line.debitToman - line.creditToman
        : line.creditToman - line.debitToman;
    return {
      lineId: line.id,
      journalEntryId: journal.id,
      journalNumber: journal.journalNumber,
      entryDate: journal.entryDate,
      accountId: account.id,
      accountCode: account.code,
      accountName: account.name,
      description: line.description || journal.description,
      debitToman: line.debitToman,
      creditToman: line.creditToman,
      runningBalanceToman: running,
      sourceType: journal.sourceType,
      journalStatus: journal.status,
    };
  });
}

/* ==================== 6. Receivables & Payables Settlement Math (Sections 16–18) ==================== */

export function computeSalesInvoiceSettlement(params: {
  invoice: FinanceSalesInvoice;
  allocations: ReceivableAllocation[];
  creditNotes: SalesCreditNote[];
  asOfDate: string;
}): {
  allocatedToman: number;
  creditedToman: number;
  outstandingToman: number;
  isOverdue: boolean;
  daysPastDue: number;
  derivedStatus: FinanceSalesInvoice['status'];
} {
  const allocatedToman = params.allocations
    .filter((a) => a.salesInvoiceId === params.invoice.id && a.status === 'active')
    .reduce((s, a) => s + a.amountToman, 0);
  const creditedToman = params.creditNotes
    .filter((c) => c.salesInvoiceId === params.invoice.id && c.status === 'issued')
    .reduce((s, c) => s + c.amountToman, 0);

  const outstandingToman = Math.max(0, params.invoice.totalToman - allocatedToman - creditedToman);
  const daysPastDue = diffIsoDays(params.invoice.dueDate, params.asOfDate);
  const isOverdue =
    params.invoice.status !== 'draft' &&
    params.invoice.status !== 'cancelled' &&
    outstandingToman > 0 &&
    daysPastDue > 0;

  let derivedStatus = params.invoice.status;
  if (params.invoice.status !== 'draft' && params.invoice.status !== 'cancelled') {
    if (creditedToman >= params.invoice.totalToman && params.invoice.totalToman > 0) {
      derivedStatus = 'credited';
    } else if (outstandingToman === 0 && params.invoice.totalToman > 0) {
      derivedStatus = 'paid';
    } else if (allocatedToman > 0 || creditedToman > 0) {
      derivedStatus = 'partially_paid';
    } else {
      derivedStatus = 'issued';
    }
  }

  return {
    allocatedToman,
    creditedToman,
    outstandingToman,
    isOverdue,
    daysPastDue: Math.max(0, daysPastDue),
    derivedStatus,
  };
}

export function computeReceiptUnappliedToman(
  receipt: CustomerReceipt,
  allocations: ReceivableAllocation[]
): number {
  if (receipt.status !== 'confirmed') return 0;
  const used = allocations
    .filter((a) => a.receiptId === receipt.id && a.status === 'active')
    .reduce((s, a) => s + a.amountToman, 0);
  return Math.max(0, receipt.amountToman - used);
}

export function validateReceivableAllocation(params: {
  receipt: CustomerReceipt;
  invoice: FinanceSalesInvoice;
  amountToman: number;
  existingAllocations: ReceivableAllocation[];
  creditNotes: SalesCreditNote[];
  asOfDate: string;
}): EngineResult {
  const amt = toIntegerToman(params.amountToman);
  if (amt <= 0) return { ok: false, message: 'مبلغ تخصیص باید عدد صحیح مثبت باشد.' };
  if (params.receipt.status !== 'confirmed') {
    return { ok: false, message: 'فقط رسیدهای تأییدشده قابل تخصیص هستند.' };
  }
  if (params.invoice.status === 'draft' || params.invoice.status === 'cancelled') {
    return { ok: false, message: 'فاکتور پیش‌نویس یا باطل‌شده قابل تخصیص دریافت نیست.' };
  }
  if (params.receipt.financialPartyId !== params.invoice.financialPartyId) {
    return { ok: false, message: 'طرف حساب رسید با طرف حساب فاکتور مطابقت ندارد.' };
  }

  const unapplied = computeReceiptUnappliedToman(params.receipt, params.existingAllocations);
  if (amt > unapplied) {
    return {
      ok: false,
      message: `مبلغ تخصیص (${amt.toLocaleString('en-US')}) بیش از مانده تخصیص‌نیافته رسید (${unapplied.toLocaleString('en-US')}) است.`,
    };
  }

  const invSettle = computeSalesInvoiceSettlement({
    invoice: params.invoice,
    allocations: params.existingAllocations,
    creditNotes: params.creditNotes,
    asOfDate: params.asOfDate,
  });
  if (amt > invSettle.outstandingToman) {
    return {
      ok: false,
      message: `مبلغ تخصیص بیش از مانده باز فاکتور (${invSettle.outstandingToman.toLocaleString('en-US')} تومان) است.`,
    };
  }
  return { ok: true, message: 'تخصیص دریافت معتبر است.' };
}

export function computePurchaseInvoiceSettlement(params: {
  invoice: FinancePurchaseInvoice;
  allocations: PayableAllocation[];
  creditNotes: SupplierCreditNote[];
  asOfDate: string;
}): {
  allocatedToman: number;
  creditedToman: number;
  outstandingToman: number;
  isOverdue: boolean;
  daysPastDue: number;
  derivedStatus: FinancePurchaseInvoice['status'];
} {
  const allocatedToman = params.allocations
    .filter((a) => a.purchaseInvoiceId === params.invoice.id && a.status === 'active')
    .reduce((s, a) => s + a.amountToman, 0);
  const creditedToman = params.creditNotes
    .filter((c) => c.purchaseInvoiceId === params.invoice.id && c.status === 'issued')
    .reduce((s, c) => s + (c.noteType === 'credit_note' ? c.amountToman : -c.amountToman), 0);

  const outstandingToman = Math.max(0, params.invoice.totalToman - allocatedToman - creditedToman);
  const daysPastDue = diffIsoDays(params.invoice.dueDate, params.asOfDate);
  const isOverdue =
    params.invoice.status !== 'draft' &&
    params.invoice.status !== 'cancelled' &&
    outstandingToman > 0 &&
    daysPastDue > 0;

  let derivedStatus = params.invoice.status;
  if (
    params.invoice.status !== 'draft' &&
    params.invoice.status !== 'cancelled' &&
    params.invoice.status !== 'approved'
  ) {
    if (outstandingToman === 0 && params.invoice.totalToman > 0) {
      derivedStatus = 'paid';
    } else if (allocatedToman > 0 || creditedToman > 0) {
      derivedStatus = 'partially_paid';
    } else {
      derivedStatus = 'recognized';
    }
  }

  return {
    allocatedToman,
    creditedToman,
    outstandingToman,
    isOverdue,
    daysPastDue: Math.max(0, daysPastDue),
    derivedStatus,
  };
}

export function computePaymentUnappliedToman(
  payment: SupplierPayment,
  allocations: PayableAllocation[]
): number {
  if (payment.status !== 'confirmed') return 0;
  const used = allocations
    .filter((a) => a.paymentId === payment.id && a.status === 'active')
    .reduce((s, a) => s + a.amountToman, 0);
  return Math.max(0, payment.amountToman - used);
}

export function validatePayableAllocation(params: {
  payment: SupplierPayment;
  invoice: FinancePurchaseInvoice;
  amountToman: number;
  existingAllocations: PayableAllocation[];
  creditNotes: SupplierCreditNote[];
  asOfDate: string;
}): EngineResult {
  const amt = toIntegerToman(params.amountToman);
  if (amt <= 0) return { ok: false, message: 'مبلغ تخصیص پرداخت باید عدد صحیح مثبت باشد.' };
  if (params.payment.status !== 'confirmed') {
    return { ok: false, message: 'فقط پرداخت‌های تأییدشده قابل تخصیص هستند.' };
  }
  if (
    params.invoice.status === 'draft' ||
    params.invoice.status === 'cancelled' ||
    params.invoice.status === 'approved'
  ) {
    return {
      ok: false,
      message: 'ابتدا باید بدهی فاکتور خرید در حساب‌ها شناسایی (Recognize) شود.',
    };
  }
  if (params.payment.financialPartyId !== params.invoice.financialPartyId) {
    return { ok: false, message: 'طرف حساب پرداخت با تأمین‌کننده فاکتور مطابقت ندارد.' };
  }
  const unapplied = computePaymentUnappliedToman(params.payment, params.existingAllocations);
  if (amt > unapplied) {
    return { ok: false, message: 'مبلغ تخصیص بیش از مانده تخصیص‌نیافته پرداخت است.' };
  }
  const invSettle = computePurchaseInvoiceSettlement({
    invoice: params.invoice,
    allocations: params.existingAllocations,
    creditNotes: params.creditNotes,
    asOfDate: params.asOfDate,
  });
  if (amt > invSettle.outstandingToman) {
    return { ok: false, message: 'مبلغ تخصیص بیش از مانده بدهی فاکتور خرید است.' };
  }
  return { ok: true, message: 'تخصیص پرداخت معتبر است.' };
}

export function checkProcurementPayableIdempotency(params: {
  workspaceId: string;
  procurementSupplierInvoiceId: string;
  existingPurchaseInvoices: FinancePurchaseInvoice[];
}): EngineResult {
  const existing = params.existingPurchaseInvoices.find(
    (inv) =>
      inv.workspaceId === params.workspaceId &&
      inv.procurementSupplierInvoiceId === params.procurementSupplierInvoiceId &&
      inv.status !== 'cancelled'
  );
  if (existing) {
    return {
      ok: false,
      message: `برای فاکتور تأمین‌کننده تدارکات (${params.procurementSupplierInvoiceId}) قبلاً بدهی فعال (${existing.invoiceNumber}) شناسایی شده است.`,
    };
  }
  return { ok: true, message: 'مجاز برای شناسایی یکتای بدهی.' };
}

export interface AgingBucketsSummary {
  currentToman: number;
  bucket1To30Toman: number;
  bucket31To60Toman: number;
  bucket61To90Toman: number;
  bucketOver90Toman: number;
  totalOutstandingToman: number;
  overdueCount: number;
}

export function diffIsoDays(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.floor((b - a) / 86400000);
}

export function computeAgingBuckets(
  items: Array<{ outstandingToman: number; daysPastDue: number }>
): AgingBucketsSummary {
  const res: AgingBucketsSummary = {
    currentToman: 0,
    bucket1To30Toman: 0,
    bucket31To60Toman: 0,
    bucket61To90Toman: 0,
    bucketOver90Toman: 0,
    totalOutstandingToman: 0,
    overdueCount: 0,
  };
  for (const item of items) {
    if (item.outstandingToman <= 0) continue;
    res.totalOutstandingToman += item.outstandingToman;
    if (item.daysPastDue <= 0) {
      res.currentToman += item.outstandingToman;
    } else {
      res.overdueCount += 1;
      if (item.daysPastDue <= 30) res.bucket1To30Toman += item.outstandingToman;
      else if (item.daysPastDue <= 60) res.bucket31To60Toman += item.outstandingToman;
      else if (item.daysPastDue <= 90) res.bucket61To90Toman += item.outstandingToman;
      else res.bucketOver90Toman += item.outstandingToman;
    }
  }
  return res;
}

/* ==================== 7. Treasury, Transfers & Reconciliation (Sections 19–21) ==================== */

export function computeTreasuryAccountBalance(
  treasuryAccountId: string,
  transactions: TreasuryTransaction[]
): number {
  return transactions
    .filter(
      (tx) =>
        tx.treasuryAccountId === treasuryAccountId &&
        (tx.status === 'confirmed' || tx.status === 'reconciled')
    )
    .reduce((bal, tx) => {
      if (tx.transactionType === 'inflow' || tx.transactionType === 'transfer_in') {
        return bal + tx.amountToman;
      }
      return bal - tx.amountToman;
    }, 0);
}

export function validateTreasuryTransfer(params: {
  workspaceId: string;
  sourceTreasuryAccountId: string;
  destinationTreasuryAccountId: string;
  amountToman: number;
  idempotencyKey: string;
  treasuryAccounts: TreasuryAccount[];
  existingTransfers: TreasuryTransfer[];
}): EngineResult {
  const amt = toIntegerToman(params.amountToman);
  if (amt <= 0) return { ok: false, message: 'مبلغ انتقال باید عدد صحیح مثبت باشد.' };
  if (params.sourceTreasuryAccountId === params.destinationTreasuryAccountId) {
    return { ok: false, message: 'حساب مبدأ و مقصد انتقال نمی‌توانند یکسان باشند.' };
  }
  const src = params.treasuryAccounts.find(
    (a) => a.id === params.sourceTreasuryAccountId && a.workspaceId === params.workspaceId
  );
  const dst = params.treasuryAccounts.find(
    (a) => a.id === params.destinationTreasuryAccountId && a.workspaceId === params.workspaceId
  );
  if (!src || !dst) return { ok: false, message: 'حساب مبدأ یا مقصد در این فضای کاری یافت نشد.' };
  if (src.status !== 'active' || dst.status !== 'active') {
    return { ok: false, message: 'هر دو حساب مبدأ و مقصد باید فعال باشند.' };
  }
  const duplicate = params.existingTransfers.find(
    (t) => t.workspaceId === params.workspaceId && t.idempotencyKey === params.idempotencyKey
  );
  if (duplicate) {
    return {
      ok: false,
      message: `انتقال با شناسه یکتای «${params.idempotencyKey}» قبلاً ثبت شده است (${duplicate.transferNumber}).`,
    };
  }
  return { ok: true, message: 'انتقال بین حساب‌ها معتبر است.' };
}

export function evaluateReconciliationExceptions(params: {
  session: ReconciliationSession;
  bookTransactions: TreasuryTransaction[];
}): ReconciliationException[] {
  const exceptions: ReconciliationException[] = [];
  const matchedBookIds = new Set(params.session.matches.map((m) => m.treasuryTransactionId));
  const matchedRowIds = new Set(params.session.matches.map((m) => m.statementRowId));

  for (const m of params.session.matches) {
    if (m.varianceToman !== 0) {
      exceptions.push({
        id: `exc-var-${m.id}`,
        statementRowId: m.statementRowId,
        treasuryTransactionId: m.treasuryTransactionId,
        exceptionType: 'amount_difference',
        varianceToman: m.varianceToman,
        note: `اختلاف مبلغ به میزان ${Math.abs(m.varianceToman).toLocaleString('en-US')} تومان`,
        resolved: false,
      });
    }
  }

  for (const row of params.session.statementRows) {
    if (!matchedRowIds.has(row.id)) {
      exceptions.push({
        id: `exc-stmt-${row.id}`,
        statementRowId: row.id,
        treasuryTransactionId: null,
        exceptionType: 'unmatched_statement',
        varianceToman: row.amountToman,
        note: `ردیف صورت‌حساب بانکی «${row.description}» بدون تطبیق دفتری`,
        resolved: false,
      });
    }
  }

  for (const tx of params.bookTransactions) {
    if (
      tx.treasuryAccountId === params.session.treasuryAccountId &&
      tx.status === 'confirmed' &&
      tx.transactionDate <= params.session.statementClosingDate &&
      !matchedBookIds.has(tx.id)
    ) {
      const signedAmt =
        tx.transactionType === 'inflow' || tx.transactionType === 'transfer_in'
          ? tx.amountToman
          : -tx.amountToman;
      exceptions.push({
        id: `exc-book-${tx.id}`,
        statementRowId: null,
        treasuryTransactionId: tx.id,
        exceptionType: 'unmatched_book',
        varianceToman: signedAmt,
        note: `تراکنش دفتری «${tx.description}» در صورت‌حساب بانکی یافت نشد`,
        resolved: false,
      });
    }
  }

  return exceptions;
}

/* ==================== 8. Income, Expense & Recurring Rules (Sections 14, 15, 32) ==================== */

const VALID_EXPENSE_TRANSITIONS: Record<ExpenseRecordStatus, ExpenseRecordStatus[]> = {
  draft: ['submitted'],
  submitted: ['approved', 'rejected', 'draft'],
  approved: ['recorded', 'rejected'],
  rejected: ['draft'],
  recorded: ['reversed'],
  reversed: [],
};

export function canTransitionExpenseStatus(
  from: ExpenseRecordStatus,
  to: ExpenseRecordStatus
): boolean {
  if (from === to) return true;
  return VALID_EXPENSE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function validateIncomeNotDoubleCounted(params: {
  income: IncomeRecord;
  salesInvoices: FinanceSalesInvoice[];
}): EngineResult {
  if (params.income.sourceType === 'sales_invoice_link' && params.income.sourceId) {
    const linkedInv = params.salesInvoices.find((i) => i.id === params.income.sourceId);
    if (linkedInv && linkedInv.journalEntryId) {
      return {
        ok: false,
        message: `درآمد فاکتور فروش ${linkedInv.invoiceNumber} قبلاً در دفتر کل شناسایی شده است؛ برای جلوگیری از دوباره‌شماری، ثبت درآمد مجدد مسدود شد.`,
      };
    }
  }
  return { ok: true, message: 'مجاز برای شناسایی درآمد.' };
}

export function advanceDateByFrequency(
  isoDate: string,
  frequency: RecurringFinanceRule['frequency']
): string {
  const dt = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  if (frequency === 'weekly') dt.setUTCDate(dt.getUTCDate() + 7);
  else if (frequency === 'monthly') dt.setUTCMonth(dt.getUTCMonth() + 1);
  else if (frequency === 'quarterly') dt.setUTCMonth(dt.getUTCMonth() + 3);
  else dt.setUTCFullYear(dt.getUTCFullYear() + 1);
  return dt.toISOString().slice(0, 10);
}

export function findDueRecurringOccurrences(
  rules: RecurringFinanceRule[],
  workspaceId: string,
  asOfDate: string
): Array<{ rule: RecurringFinanceRule; occurrenceKey: string; dueDate: string }> {
  const due: Array<{ rule: RecurringFinanceRule; occurrenceKey: string; dueDate: string }> = [];
  for (const r of rules) {
    if (r.workspaceId !== workspaceId || r.status !== 'active') continue;
    if (r.endAt && r.nextDueAt > r.endAt) continue;
    if (r.nextDueAt <= asOfDate) {
      const occurrenceKey = `${r.id}@${r.nextDueAt}`;
      if (!r.generatedOccurrenceKeys.includes(occurrenceKey)) {
        due.push({ rule: r, occurrenceKey, dueDate: r.nextDueAt });
      }
    }
  }
  return due;
}

/* ==================== 9. Budgets, Commitments, Projects & Campaigns (Sections 22–26) ==================== */

export interface BudgetControlRow {
  line: BudgetLine;
  plannedToman: number;
  revisedToman: number;
  /** Distinct stage 1: Open Procurement PO commitments not yet invoiced */
  committedToman: number;
  /** Distinct stage 2: Recognized Purchase Invoices linked to this scope */
  invoicedToman: number;
  /** Distinct stage 3: Recorded standalone Finance Expenses (excluding PO-linked duplicates) */
  postedExpenseToman: number;
  /** Distinct stage 4: Actual settled payments */
  paidToman: number;
  /** Combined non-duplicated exposure = open commitments + invoiced + standalone posted expenses */
  totalExposureToman: number;
  availableToman: number;
  varianceToman: number;
  utilizationPercent: number;
  overBudget: boolean;
}

export function computeBudgetControlRows(params: {
  budget: Budget;
  lines: BudgetLine[];
  commitments: ProcurementCommitment[];
  purchaseInvoices: FinancePurchaseInvoice[];
  payableAllocations: PayableAllocation[];
  expenses: ExpenseRecord[];
}): BudgetControlRow[] {
  const budgetLines = params.lines.filter((l) => l.budgetId === params.budget.id);

  return budgetLines.map((line) => {
    const matchesScope = (item: {
      costCenterId?: string | null;
      projectId?: string | null;
      campaignId?: string | null;
      categoryId?: string | null;
    }) => {
      if (line.costCenterId && item.costCenterId !== line.costCenterId) return false;
      if (line.projectId && item.projectId !== line.projectId) return false;
      if (line.campaignId && item.campaignId !== line.campaignId) return false;
      if (!line.costCenterId && !line.projectId && !line.campaignId && item.categoryId) {
        return item.categoryId === line.categoryId;
      }
      return true;
    };

    // 1. Committed (Issued POs not cancelled)
    const matchingCommitments = params.commitments.filter(
      (c) =>
        c.workspaceId === params.budget.workspaceId &&
        c.sourceType === 'purchase_order' &&
        c.status !== 'cancelled' &&
        matchesScope(c)
    );
    const committedToman = matchingCommitments.reduce((s, c) => s + c.committedAmountToman, 0);
    const openCommittedOnlyToman = matchingCommitments
      .filter((c) => c.status === 'committed_po')
      .reduce((s, c) => s + c.committedAmountToman, 0);

    // 2. Invoiced (Recognized / Paid Purchase Invoices)
    const matchingPurchaseInvoices = params.purchaseInvoices.filter(
      (inv) =>
        inv.workspaceId === params.budget.workspaceId &&
        inv.status !== 'draft' &&
        inv.status !== 'cancelled' &&
        matchesScope({
          costCenterId: inv.costCenterId,
          projectId: inv.projectId,
          campaignId: inv.campaignId,
        })
    );
    const invoicedToman = matchingPurchaseInvoices.reduce((s, inv) => s + inv.totalToman, 0);

    // 3. Standalone Posted Expenses (exclude procurement-referenced duplicates!)
    const matchingExpenses = params.expenses.filter(
      (exp) =>
        exp.workspaceId === params.budget.workspaceId &&
        exp.status === 'recorded' &&
        !exp.procurementReferenceId &&
        matchesScope(exp)
    );
    const postedExpenseToman = matchingExpenses.reduce((s, e) => s + e.amountToman, 0);

    // 4. Paid (Active Payable Allocations on matching purchase invoices + Paid standalone expenses)
    const invIdSet = new Set(matchingPurchaseInvoices.map((i) => i.id));
    const paidFromInvoices = params.payableAllocations
      .filter((a) => a.status === 'active' && invIdSet.has(a.purchaseInvoiceId))
      .reduce((s, a) => s + a.amountToman, 0);
    const paidFromExpenses = matchingExpenses
      .filter((e) => e.paymentStatus === 'paid')
      .reduce((s, e) => s + e.amountToman, 0);
    const paidToman = paidFromInvoices + paidFromExpenses;

    const effectiveBudget = line.revisedAmountToman > 0 ? line.revisedAmountToman : line.plannedAmountToman;
    const totalExposureToman = openCommittedOnlyToman + invoicedToman + postedExpenseToman;
    const availableToman = effectiveBudget - totalExposureToman;
    const varianceToman = effectiveBudget - (invoicedToman + postedExpenseToman);
    const utilizationPercent =
      effectiveBudget > 0 ? Math.round((totalExposureToman / effectiveBudget) * 100) : 0;

    return {
      line,
      plannedToman: line.plannedAmountToman,
      revisedToman: effectiveBudget,
      committedToman,
      invoicedToman,
      postedExpenseToman,
      paidToman,
      totalExposureToman,
      availableToman,
      varianceToman,
      utilizationPercent,
      overBudget: availableToman < 0,
    };
  });
}

export interface ProjectFinancialSummary {
  project: FinanceProjectRef;
  plannedBudgetToman: number;
  committedToman: number;
  recordedCostToman: number;
  recognizedIncomeToman: number;
  receivablesOutstandingToman: number;
  budgetVarianceToman: number;
  netProjectResultToman: number;
}

export function computeProjectFinancialSummary(params: {
  project: FinanceProjectRef;
  budgetLines: BudgetLine[];
  commitments: ProcurementCommitment[];
  purchaseInvoices: FinancePurchaseInvoice[];
  expenses: ExpenseRecord[];
  salesInvoices: FinanceSalesInvoice[];
  receivableAllocations: ReceivableAllocation[];
  creditNotes: SalesCreditNote[];
  incomeRecords: IncomeRecord[];
  asOfDate: string;
}): ProjectFinancialSummary {
  const pid = params.project.id;
  const plannedBudgetToman = params.budgetLines
    .filter((l) => l.projectId === pid)
    .reduce((s, l) => s + (l.revisedAmountToman || l.plannedAmountToman), 0);

  const committedToman = params.commitments
    .filter((c) => c.projectId === pid && c.status !== 'cancelled')
    .reduce((s, c) => s + c.committedAmountToman, 0);

  const invCosts = params.purchaseInvoices
    .filter((i) => i.projectId === pid && i.status !== 'draft' && i.status !== 'cancelled')
    .reduce((s, i) => s + i.totalToman, 0);

  const expCosts = params.expenses
    .filter((e) => e.projectId === pid && e.status === 'recorded' && !e.procurementReferenceId)
    .reduce((s, e) => s + e.amountToman, 0);

  const recordedCostToman = invCosts + expCosts;

  const projectSalesInvoices = params.salesInvoices.filter(
    (s) => s.projectId === pid && s.status !== 'draft' && s.status !== 'cancelled'
  );
  const invoicedIncome = projectSalesInvoices.reduce((s, i) => s + i.totalToman, 0);
  const directIncome = params.incomeRecords
    .filter(
      (inc) =>
        inc.relatedProjectId === pid &&
        inc.status === 'confirmed' &&
        inc.sourceType !== 'sales_invoice_link'
    )
    .reduce((s, inc) => s + inc.amountToman, 0);

  const recognizedIncomeToman = invoicedIncome + directIncome;

  const receivablesOutstandingToman = projectSalesInvoices.reduce((sum, inv) => {
    const settle = computeSalesInvoiceSettlement({
      invoice: inv,
      allocations: params.receivableAllocations,
      creditNotes: params.creditNotes,
      asOfDate: params.asOfDate,
    });
    return sum + settle.outstandingToman;
  }, 0);

  return {
    project: params.project,
    plannedBudgetToman,
    committedToman,
    recordedCostToman,
    recognizedIncomeToman,
    receivablesOutstandingToman,
    budgetVarianceToman: plannedBudgetToman - recordedCostToman,
    netProjectResultToman: recognizedIncomeToman - recordedCostToman,
  };
}

/* ==================== 10. Official Financial Reports (Sections 34–37) ==================== */

export interface ProfitAndLossReport {
  fromDate: string;
  toDate: string;
  revenueRows: Array<{ account: FinanceAccount; amountToman: number }>;
  expenseRows: Array<{ account: FinanceAccount; amountToman: number }>;
  totalRevenueToman: number;
  totalExpenseToman: number;
  netResultToman: number;
  sourceNote: string;
}

export function computeProfitAndLoss(params: {
  workspaceId: string;
  accounts: FinanceAccount[];
  journals: JournalEntry[];
  journalLines: JournalLine[];
  fromDate: string;
  toDate: string;
}): ProfitAndLossReport {
  const wsAccounts = new Map(
    params.accounts.filter((a) => a.workspaceId === params.workspaceId).map((a) => [a.id, a])
  );
  const postedIds = new Set(
    params.journals
      .filter(
        (j) =>
          j.workspaceId === params.workspaceId &&
          isJournalPostedForLedger(j) &&
          j.entryDate >= params.fromDate &&
          j.entryDate <= params.toDate
      )
      .map((j) => j.id)
  );

  const totals = new Map<string, number>();
  for (const line of params.journalLines) {
    if (line.workspaceId !== params.workspaceId || !postedIds.has(line.journalEntryId)) continue;
    const acc = wsAccounts.get(line.accountId);
    if (!acc || (acc.accountType !== 'revenue' && acc.accountType !== 'expense')) continue;
    const delta =
      acc.accountType === 'revenue'
        ? line.creditToman - line.debitToman
        : line.debitToman - line.creditToman;
    totals.set(acc.id, (totals.get(acc.id) ?? 0) + delta);
  }

  const revenueRows: Array<{ account: FinanceAccount; amountToman: number }> = [];
  const expenseRows: Array<{ account: FinanceAccount; amountToman: number }> = [];
  let totalRevenueToman = 0;
  let totalExpenseToman = 0;

  for (const [accId, amountToman] of totals.entries()) {
    const account = wsAccounts.get(accId)!;
    if (amountToman === 0) continue;
    if (account.accountType === 'revenue') {
      revenueRows.push({ account, amountToman });
      totalRevenueToman += amountToman;
    } else {
      expenseRows.push({ account, amountToman });
      totalExpenseToman += amountToman;
    }
  }

  revenueRows.sort((a, b) => a.account.code.localeCompare(b.account.code));
  expenseRows.sort((a, b) => a.account.code.localeCompare(b.account.code));

  return {
    fromDate: params.fromDate,
    toDate: params.toDate,
    revenueRows,
    expenseRows,
    totalRevenueToman,
    totalExpenseToman,
    netResultToman: totalRevenueToman - totalExpenseToman,
    sourceNote: 'استخراج‌شده صرفاً از اسناد ثبت قطعی‌شده (Posted) حساب‌های درآمد و هزینه (اسناد پیش‌نویس حذف شده‌اند).',
  };
}

export interface BalanceSheetReport {
  asOfDate: string;
  assetRows: Array<{ account: FinanceAccount; balanceToman: number }>;
  liabilityRows: Array<{ account: FinanceAccount; balanceToman: number }>;
  equityRows: Array<{ account: FinanceAccount; balanceToman: number }>;
  retainedEarningsCurrentPeriodToman: number;
  totalAssetsToman: number;
  totalLiabilitiesToman: number;
  totalEquityIncludingRetainedToman: number;
  equationDifferenceToman: number;
  isEquationBalanced: boolean;
  sourceNote: string;
}

export function computeBalanceSheet(params: {
  workspaceId: string;
  accounts: FinanceAccount[];
  journals: JournalEntry[];
  journalLines: JournalLine[];
  asOfDate: string;
}): BalanceSheetReport {
  const tb = computeTrialBalance({
    workspaceId: params.workspaceId,
    accounts: params.accounts,
    journals: params.journals,
    journalLines: params.journalLines,
    toDate: params.asOfDate,
  });

  const assetRows: Array<{ account: FinanceAccount; balanceToman: number }> = [];
  const liabilityRows: Array<{ account: FinanceAccount; balanceToman: number }> = [];
  const equityRows: Array<{ account: FinanceAccount; balanceToman: number }> = [];

  let totalAssetsToman = 0;
  let totalLiabilitiesToman = 0;
  let totalRecordedEquityToman = 0;
  let revenueNet = 0;
  let expenseNet = 0;

  for (const row of tb.rows) {
    const val = row.netNormalBalanceToman;
    if (row.account.accountType === 'asset') {
      if (val !== 0) assetRows.push({ account: row.account, balanceToman: val });
      totalAssetsToman += val;
    } else if (row.account.accountType === 'liability') {
      if (val !== 0) liabilityRows.push({ account: row.account, balanceToman: val });
      totalLiabilitiesToman += val;
    } else if (row.account.accountType === 'equity') {
      if (val !== 0) equityRows.push({ account: row.account, balanceToman: val });
      totalRecordedEquityToman += val;
    } else if (row.account.accountType === 'revenue') {
      revenueNet += val;
    } else if (row.account.accountType === 'expense') {
      expenseNet += val;
    }
  }

  const retainedEarningsCurrentPeriodToman = revenueNet - expenseNet;
  const totalEquityIncludingRetainedToman =
    totalRecordedEquityToman + retainedEarningsCurrentPeriodToman;
  const equationDifferenceToman =
    totalAssetsToman - (totalLiabilitiesToman + totalEquityIncludingRetainedToman);

  return {
    asOfDate: params.asOfDate,
    assetRows,
    liabilityRows,
    equityRows,
    retainedEarningsCurrentPeriodToman,
    totalAssetsToman,
    totalLiabilitiesToman,
    totalEquityIncludingRetainedToman,
    equationDifferenceToman,
    isEquationBalanced: equationDifferenceToman === 0,
    sourceNote:
      'محاسبه‌شده از مانده قطعی دارایی‌ها، بدهی‌ها، حقوق صاحبان سهام و سود انباشته جاری (بدون درج رقم تعدیل ساختگی).',
  };
}

export interface CashFlowReport {
  fromDate: string;
  toDate: string;
  sections: Record<
    CashFlowClassification,
    { inflowToman: number; outflowToman: number; netToman: number; count: number }
  >;
  excludedInternalTransferVolumeToman: number;
  netCashChangeToman: number;
  sourceNote: string;
}

export function computeCashFlowStatement(params: {
  workspaceId: string;
  treasuryTransactions: TreasuryTransaction[];
  fromDate: string;
  toDate: string;
}): CashFlowReport {
  const sections: CashFlowReport['sections'] = {
    operating: { inflowToman: 0, outflowToman: 0, netToman: 0, count: 0 },
    investing: { inflowToman: 0, outflowToman: 0, netToman: 0, count: 0 },
    financing: { inflowToman: 0, outflowToman: 0, netToman: 0, count: 0 },
    unclassified: { inflowToman: 0, outflowToman: 0, netToman: 0, count: 0 },
  };

  let excludedInternalTransferVolumeToman = 0;

  for (const tx of params.treasuryTransactions) {
    if (tx.workspaceId !== params.workspaceId) continue;
    if (tx.status !== 'confirmed' && tx.status !== 'reconciled') continue;
    if (tx.transactionDate < params.fromDate || tx.transactionDate > params.toDate) continue;

    // Internal transfers between owned cash/bank accounts MUST NOT inflate net cash flow!
    if (tx.transactionType === 'transfer_in' || tx.transactionType === 'transfer_out') {
      if (tx.transactionType === 'transfer_out') {
        excludedInternalTransferVolumeToman += tx.amountToman;
      }
      continue;
    }

    const bucket = sections[tx.cashFlowClass] ?? sections.unclassified;
    if (tx.transactionType === 'inflow') {
      bucket.inflowToman += tx.amountToman;
      bucket.netToman += tx.amountToman;
    } else {
      bucket.outflowToman += tx.amountToman;
      bucket.netToman -= tx.amountToman;
    }
    bucket.count += 1;
  }

  const netCashChangeToman =
    sections.operating.netToman +
    sections.investing.netToman +
    sections.financing.netToman +
    sections.unclassified.netToman;

  return {
    fromDate: params.fromDate,
    toDate: params.toDate,
    sections,
    excludedInternalTransferVolumeToman,
    netCashChangeToman,
    sourceNote:
      'محاسبه‌شده از گردش‌های نقد و بانک تأییدشده با طبقه‌بندی عملیاتی/سرمایه‌گذاری/تأمین مالی (انتقال‌های داخلی از خالص جریان نقد حذف شده‌اند).',
  };
}

/* ==================== 11. Separation of Duties & Data Validation (Sections 41, 3) ==================== */

export type FinanceCapability =
  | 'view_overview'
  | 'manage_accounts'
  | 'create_journal_draft'
  | 'post_journal'
  | 'reverse_journal'
  | 'manage_income'
  | 'manage_expenses'
  | 'approve_expenses'
  | 'manage_receivables'
  | 'manage_payables'
  | 'manage_treasury'
  | 'reconcile_bank'
  | 'manage_budgets'
  | 'approve_budgets'
  | 'manage_periods'
  | 'manage_settings';

export function checkFinanceCapability(params: {
  policy: FinanceRolePolicy;
  capability: FinanceCapability;
  createdByUserId?: string;
  actorUserId?: string;
}): EngineResult {
  const role = params.policy.activeActorRole;
  if (role === 'viewer' && params.capability !== 'view_overview') {
    return { ok: false, message: 'نقش «ناظر مالی» فقط دسترسی مشاهده و گزارش‌گیری دارد.' };
  }
  if (
    role === 'accountant' &&
    (params.capability === 'approve_expenses' ||
      params.capability === 'approve_budgets' ||
      params.capability === 'manage_periods')
  ) {
    return {
      ok: false,
      message: 'در نقش «حسابدار» امکان تأیید نهایی هزینه، تصویب بودجه یا بستن دوره وجود ندارد.',
    };
  }
  if (
    role === 'treasury_officer' &&
    (params.capability === 'manage_accounts' ||
      params.capability === 'post_journal' ||
      params.capability === 'manage_periods')
  ) {
    return {
      ok: false,
      message: 'مسئول خزانه مجاز به تغییر کدینگ حسابداری، ثبت قطعی سند دستی یا بستن دوره نیست.',
    };
  }

  // Separation of duties check (Section 41)
  if (
    params.policy.enforceSeparationOfDuties &&
    params.createdByUserId &&
    params.actorUserId &&
    params.createdByUserId === params.actorUserId &&
    (params.capability === 'approve_expenses' ||
      params.capability === 'approve_budgets' ||
      params.capability === 'post_journal')
  ) {
    return {
      ok: false,
      message:
        'کنترل تفکیک وظایف فعال است: ایجادکننده رکورد نمی‌تواند به‌تنهایی آن را تأیید یا ثبت قطعی کند (نقش تأییدکننده را تغییر دهید یا سیاست را تنظیم کنید).',
    };
  }

  return { ok: true, message: 'مجاز' };
}

export interface FinanceDiagnosticFinding {
  id: string;
  severity: 'ok' | 'warning' | 'error';
  category: string;
  message: string;
}

export function runFinanceIntegrityChecks(params: {
  workspaceId: string;
  accounts: FinanceAccount[];
  periods: AccountingPeriod[];
  journals: JournalEntry[];
  journalLines: JournalLine[];
  treasuryAccounts: TreasuryAccount[];
  treasuryTransactions: TreasuryTransaction[];
}): FinanceDiagnosticFinding[] {
  const findings: FinanceDiagnosticFinding[] = [];
  const tb = computeTrialBalance({
    workspaceId: params.workspaceId,
    accounts: params.accounts,
    journals: params.journals,
    journalLines: params.journalLines,
  });

  findings.push({
    id: 'diag-tb-balance',
    severity: tb.isBalanced ? 'ok' : 'error',
    category: 'تراز آزمایشی دفتر کل',
    message: tb.isBalanced
      ? `تراز آزمایشی کاملاً متوازن است (جمع بدهکار و بستانکار: ${tb.totalDebitToman.toLocaleString('en-US')} تومان).`
      : `عدم توازن در تراز آزمایشی: بدهکار ${tb.totalDebitToman} در برابر بستانکار ${tb.totalCreditToman}.`,
  });

  if (tb.unbalancedDraftCount > 0) {
    findings.push({
      id: 'diag-unbalanced-drafts',
      severity: 'warning',
      category: 'اسناد پیش‌نویس',
      message: `${tb.unbalancedDraftCount} سند پیش‌نویس ترازنشده وجود دارد (روی گزارش‌های رسمی اثری ندارند).`,
    });
  } else {
    findings.push({
      id: 'diag-drafts-ok',
      severity: 'ok',
      category: 'اسناد پیش‌نویس',
      message: 'هیچ سند پیش‌نویس نامعتبری شناسایی نشد.',
    });
  }

  const wsPeriods = params.periods.filter((p) => p.workspaceId === params.workspaceId);
  let overlapFound = false;
  for (let i = 0; i < wsPeriods.length; i++) {
    for (let j = i + 1; j < wsPeriods.length; j++) {
      if (
        periodsOverlap(
          wsPeriods[i].startsAt,
          wsPeriods[i].endsAt,
          wsPeriods[j].startsAt,
          wsPeriods[j].endsAt
        )
      ) {
        overlapFound = true;
      }
    }
  }
  findings.push({
    id: 'diag-periods',
    severity: overlapFound ? 'error' : 'ok',
    category: 'دوره‌های حسابداری',
    message: overlapFound
      ? 'هم‌پوشانی بین بازه دوره‌های حسابداری شناسایی شد.'
      : `${wsPeriods.length} دوره حسابداری بدون هم‌پوشانی پیکربندی شده است.`,
  });

  // Check Treasury vs Ledger alignment
  const wsTreasury = params.treasuryAccounts.filter((t) => t.workspaceId === params.workspaceId);
  for (const ta of wsTreasury) {
    const trBal = computeTreasuryAccountBalance(ta.id, params.treasuryTransactions);
    const ledgerRow = tb.rows.find((r) => r.account.id === ta.relatedLedgerAccountId);
    const ledgerBal = ledgerRow?.netNormalBalanceToman ?? 0;
    if (trBal !== ledgerBal) {
      findings.push({
        id: `diag-tr-${ta.id}`,
        severity: 'warning',
        category: 'تطبیق خزانه و دفتر کل',
        message: `مانده خزانه «${ta.name}» (${trBal.toLocaleString('en-US')}) با حساب دفتر کل متناظر (${ledgerBal.toLocaleString('en-US')}) اختلاف دارد.`,
      });
    }
  }

  return findings;
}
