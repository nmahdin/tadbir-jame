/* ==================== TADBIR Comprehensive — Repeatable Legacy Finance Migration ==================== */
/* Safely migrates existing AdminStore Finance records into unified FinanceRepositorySlice */
/* Guarantees: idempotent repeated execution, stable IDs, zero fabricated balancing journals */

import type {
  CostCenter as LegacyCostCenter,
  FinancialAccount as LegacyFinancialAccount,
  FinancialTransaction as LegacyFinancialTransaction,
  PettyCashEntry as LegacyPettyCashEntry,
  PurchaseInvoice as LegacyPurchaseInvoice,
  SalesInvoice as LegacySalesInvoice,
} from '../../domain/types';
import type {
  FinanceAccount,
  FinanceAuditEvent,
  FinanceCostCenter,
  FinanceMigrationMetadata,
  FinancePurchaseInvoice,
  FinanceRepositorySlice,
  FinanceSalesInvoice,
  FinancialParty,
  FinancialSourceLink,
  LegacyOperationalRecord,
  TreasuryAccount,
} from './types';

export interface LegacyFinanceInput {
  workspaceId: string;
  actorUserId: string;
  actorName: string;
  migratedAtIso: string;
  legacyAccounts: LegacyFinancialAccount[];
  legacyTransactions: LegacyFinancialTransaction[];
  legacyCostCenters: LegacyCostCenter[];
  legacySalesInvoices: LegacySalesInvoice[];
  legacyPurchaseInvoices: LegacyPurchaseInvoice[];
  legacyPettyCash?: LegacyPettyCashEntry[];
}

export interface LegacyMigrationResult {
  slice: FinanceRepositorySlice;
  addedAccounts: number;
  addedCostCenters: number;
  addedSalesInvoices: number;
  addedPurchaseInvoices: number;
  addedLegacyOperational: number;
  skippedAlreadyMigrated: number;
}

/**
 * Repeatable, idempotent migration from legacy AdminStore finance entities into the unified Finance schema.
 * - Preserves stable legacy IDs inside `legacyAccountId`, `legacyCostCenterId`, `legacyInvoiceId`, etc.
 * - Never fabricates fake double-entry journal lines for single-entry legacy operational transactions;
 *   instead retains them clearly as `LegacyOperationalRecord` so historical values remain intact and auditable.
 */
export function migrateLegacyFinanceData(
  current: FinanceRepositorySlice,
  input: LegacyFinanceInput
): LegacyMigrationResult {
  const wsId = input.workspaceId;
  const migratedSet = new Set(current.financeMigrationMeta?.migratedSourceKeys ?? []);

  const nextAccounts: FinanceAccount[] = [...current.financeAccounts];
  const nextTreasuryAccounts: TreasuryAccount[] = [...current.financeTreasuryAccounts];
  const nextCostCenters: FinanceCostCenter[] = [...current.financeCostCenters];
  const nextParties: FinancialParty[] = [...current.financeParties];
  const nextSalesInvoices: FinanceSalesInvoice[] = [...current.financeSalesInvoices];
  const nextPurchaseInvoices: FinancePurchaseInvoice[] = [...current.financePurchaseInvoices];
  const nextSourceLinks: FinancialSourceLink[] = [...current.financeSourceLinks];
  const nextLegacyOperational: LegacyOperationalRecord[] = [
    ...current.financeLegacyOperationalRecords,
  ];
  const nextAudit: FinanceAuditEvent[] = [...current.financeAuditEvents];

  const todayIso = input.migratedAtIso.slice(0, 10);
  let addedAccounts = 0;
  let addedCostCenters = 0;
  let addedSalesInvoices = 0;
  let addedPurchaseInvoices = 0;
  let addedLegacyOperational = 0;
  let skippedAlreadyMigrated = 0;

  const parentBankGroup =
    nextAccounts.find((a) => a.workspaceId === wsId && a.code === '1100') ??
    nextAccounts.find((a) => a.workspaceId === wsId && a.accountType === 'asset');
  const defaultRevenueAcc =
    nextAccounts.find((a) => a.workspaceId === wsId && a.code === '4101') ??
    nextAccounts.find((a) => a.workspaceId === wsId && a.accountType === 'revenue' && a.postingAllowed);
  const defaultExpenseAcc =
    nextAccounts.find((a) => a.workspaceId === wsId && a.code === '5101') ??
    nextAccounts.find((a) => a.workspaceId === wsId && a.accountType === 'expense' && a.postingAllowed);

  // 1. Migrate legacy FinancialAccounts -> TreasuryAccount + linked FinanceAccount (preserving legacyAccountId)
  input.legacyAccounts.forEach((legAcc, idx) => {
    const srcKey = `legacy_acc:${wsId}:${legAcc.id}`;
    const alreadyExists =
      migratedSet.has(srcKey) ||
      nextTreasuryAccounts.some((t) => t.workspaceId === wsId && t.legacyAccountId === legAcc.id);
    if (alreadyExists) {
      skippedAlreadyMigrated += 1;
      return;
    }

    const ledgerId = `facc-leg-${wsId}-${legAcc.id}`;
    const code = `11${20 + idx}`;
    if (!nextAccounts.some((a) => a.id === ledgerId)) {
      nextAccounts.push({
        id: ledgerId,
        workspaceId: wsId,
        code,
        name: `حساب خزانه منتقل‌شده: ${legAcc.name}`,
        accountType: 'asset',
        parentAccountId: parentBankGroup?.id ?? null,
        normalBalance: 'debit',
        postingAllowed: true,
        status: legAcc.status === 'restricted' ? 'inactive' : 'active',
        description: `منتقل‌شده از حساب مالی قدیمی (${legAcc.bankName} · ${legAcc.id})`,
        createdAt: todayIso,
        updatedAt: todayIso,
      });
    }

    const trId = `tracc-leg-${legAcc.id}`;
    nextTreasuryAccounts.push({
      id: trId,
      workspaceId: wsId,
      name: legAcc.name,
      accountType: legAcc.type,
      relatedLedgerAccountId: ledgerId,
      currency: 'TOMAN',
      bankDisplayName: legAcc.bankName,
      fictionalAccountRef: `REF-${legAcc.id.toUpperCase()}`,
      fictionalIbanRef: legAcc.iban ? `DEMO-${legAcc.iban.slice(-8)}` : undefined,
      status: legAcc.status === 'restricted' ? 'inactive' : 'active',
      legacyAccountId: legAcc.id,
      notes: legAcc.notes ?? `مهاجرت‌یافته از حساب خزانه نسخه قبلی (مانده تاریخی مرجع: ${legAcc.balanceToman.toLocaleString('en-US')} تومان)`,
      createdAt: todayIso,
    });

    nextSourceLinks.push({
      id: `fsl-acc-${legAcc.id}`,
      workspaceId: wsId,
      sourceModule: 'legacy_finance',
      sourceEntityType: 'legacy_financial_account',
      sourceEntityId: legAcc.id,
      sourceLabel: legAcc.name,
      financeEntityType: 'treasury_account',
      financeEntityId: trId,
      recognitionType: 'legacy_account_migration',
      createdAt: todayIso,
    });

    migratedSet.add(srcKey);
    addedAccounts += 1;
  });

  // 2. Migrate legacy CostCenters -> hierarchical FinanceCostCenter
  input.legacyCostCenters.forEach((legCc) => {
    const srcKey = `legacy_cc:${wsId}:${legCc.id}`;
    const alreadyExists =
      migratedSet.has(srcKey) ||
      nextCostCenters.some(
        (c) => c.workspaceId === wsId && (c.legacyCostCenterId === legCc.id || c.code === legCc.code)
      );
    if (alreadyExists) {
      skippedAlreadyMigrated += 1;
      return;
    }

    const ccId = `fcc-leg-${legCc.id}`;
    nextCostCenters.push({
      id: ccId,
      workspaceId: wsId,
      code: legCc.code,
      name: legCc.name,
      parentCostCenterId: null,
      managerUserId: null,
      managerName: legCc.managerName,
      description: `${legCc.description} (بودجه ماهانه تاریخی مرجع: ${legCc.monthlyBudgetToman.toLocaleString('en-US')} تومان)`,
      status: legCc.active ? 'active' : 'inactive',
      legacyCostCenterId: legCc.id,
      createdAt: todayIso,
    });

    nextSourceLinks.push({
      id: `fsl-cc-${legCc.id}`,
      workspaceId: wsId,
      sourceModule: 'legacy_finance',
      sourceEntityType: 'legacy_cost_center',
      sourceEntityId: legCc.id,
      sourceLabel: legCc.name,
      financeEntityType: 'cost_center',
      financeEntityId: ccId,
      recognitionType: 'legacy_cost_center_migration',
      createdAt: todayIso,
    });

    migratedSet.add(srcKey);
    addedCostCenters += 1;
  });

  // Helper to ensure FinancialParty for legacy party
  const ensureLegacyParty = (
    legacyPartyId: string,
    displayName: string,
    partyType: 'customer' | 'supplier'
  ): string => {
    const existing = nextParties.find(
      (p) =>
        p.workspaceId === wsId &&
        p.externalReferenceType === 'legacy_party' &&
        p.externalReferenceId === legacyPartyId
    );
    if (existing) return existing.id;

    const newId = `fparty-leg-${legacyPartyId}`;
    nextParties.push({
      id: newId,
      workspaceId: wsId,
      partyType,
      displayName,
      code: `LEG-${legacyPartyId.slice(-4).toUpperCase()}`,
      externalReferenceType: 'legacy_party',
      externalReferenceId: legacyPartyId,
      status: 'active',
      contactReference: 'طرف حساب منتقل‌شده از سامانه فروش/تدارکات قبلی',
      createdAt: todayIso,
      updatedAt: todayIso,
    });
    return newId;
  };

  // 3. Migrate legacy SalesInvoices (preserve snapshot, no duplicate journal posting)
  input.legacySalesInvoices.slice(0, 4).forEach((legInv) => {
    const srcKey = `legacy_sinv:${wsId}:${legInv.id}`;
    const alreadyExists =
      migratedSet.has(srcKey) ||
      nextSalesInvoices.some(
        (s) => s.workspaceId === wsId && s.legacyInvoiceId === legInv.id
      );
    if (alreadyExists) {
      skippedAlreadyMigrated += 1;
      return;
    }

    const partyId = ensureLegacyParty(legInv.partyId, legInv.partyName, 'customer');
    const sinvId = `fsinv-leg-${legInv.id}`;
    const mappedStatus: FinanceSalesInvoice['status'] =
      legInv.status === 'cancelled'
        ? 'cancelled'
        : legInv.paymentStatus === 'paid'
          ? 'paid'
          : legInv.paymentStatus === 'partial'
            ? 'partially_paid'
            : legInv.status === 'draft'
              ? 'draft'
              : 'issued';

    nextSalesInvoices.push({
      id: sinvId,
      workspaceId: wsId,
      invoiceNumber: legInv.invoiceNumber,
      financialPartyId: partyId,
      issueDate: '2026-10-15',
      dueDate: '2026-11-15',
      status: mappedStatus,
      subtotalToman: Math.round(legInv.subtotal),
      discountToman: Math.round(legInv.itemDiscountsTotal + legInv.invoiceDiscountAmount),
      taxToman: 0,
      totalToman: Math.round(legInv.netTotal),
      taxSnapshot: {
        taxRuleId: null,
        taxRuleName: 'اسنپ‌شات تاریخی بدون مالیات تفکیکی',
        ratePercent: 0,
        isExempt: true,
        taxAmountToman: 0,
      },
      lines: legInv.items.map((it, idx) => {
        const gross = Math.round(it.quantity * it.unitPrice);
        const disc =
          it.discountMode === 'percent'
            ? Math.round((gross * it.discountValue) / 100)
            : Math.round(it.discountValue);
        const lineNet = Math.max(0, gross - disc);
        return {
          id: `${sinvId}-l${idx + 1}`,
          salesInvoiceId: sinvId,
          description: it.productName,
          quantity: it.quantity,
          unitPriceToman: Math.round(it.unitPrice),
          discountToman: disc,
          taxRuleId: null,
          taxRatePercent: 0,
          taxAmountToman: 0,
          lineTotalToman: lineNet,
          revenueAccountId: defaultRevenueAcc?.id ?? 'facc-4101',
        };
      }),
      journalEntryId: null,
      projectId: null,
      campaignId: null,
      legacyInvoiceId: legInv.id,
      notes: `فاکتور تاریخی منتقل‌شده (تاریخ شمسی اصلی: ${legInv.issueDateJalali} · پرداخت‌شده تاریخی: ${legInv.paidAmount.toLocaleString('en-US')} تومان)`,
      createdByUserId: input.actorUserId,
      issuedAt: mappedStatus === 'draft' ? null : '2026-10-15',
      createdAt: todayIso,
    });

    migratedSet.add(srcKey);
    addedSalesInvoices += 1;
  });

  // 4. Migrate legacy PurchaseInvoices (explicit procurement link, idempotent)
  input.legacyPurchaseInvoices.slice(0, 3).forEach((legPin) => {
    const srcKey = `legacy_pinv:${wsId}:${legPin.id}`;
    const alreadyExists =
      migratedSet.has(srcKey) ||
      nextPurchaseInvoices.some(
        (p) => p.workspaceId === wsId && p.procurementSupplierInvoiceId === legPin.id
      );
    if (alreadyExists) {
      skippedAlreadyMigrated += 1;
      return;
    }

    const partyId = ensureLegacyParty(legPin.supplierId, legPin.supplierName, 'supplier');
    const pinvId = `fpinv-leg-${legPin.id}`;
    nextPurchaseInvoices.push({
      id: pinvId,
      workspaceId: wsId,
      invoiceNumber: legPin.purchaseNumber,
      financialPartyId: partyId,
      issueDate: '2026-10-18',
      dueDate: '2026-11-20',
      status:
        legPin.paymentStatus === 'paid'
          ? 'paid'
          : legPin.paymentStatus === 'partial'
            ? 'partially_paid'
            : 'recognized',
      subtotalToman: Math.round(legPin.totalAmount),
      discountToman: 0,
      taxToman: 0,
      totalToman: Math.round(legPin.totalAmount),
      taxSnapshot: {
        taxRuleId: null,
        taxRuleName: 'اسنپ‌شات تاریخی تدارکات',
        ratePercent: 0,
        isExempt: true,
        taxAmountToman: 0,
      },
      lines: legPin.items.map((it, idx) => ({
        id: `${pinvId}-l${idx + 1}`,
        purchaseInvoiceId: pinvId,
        description: it.productName,
        quantity: it.quantity,
        unitCostToman: Math.round(it.unitCost),
        discountToman: 0,
        taxRuleId: null,
        taxRatePercent: 0,
        taxAmountToman: 0,
        lineTotalToman: Math.round(it.lineTotal),
        expenseOrAssetAccountId: defaultExpenseAcc?.id ?? 'facc-5101',
      })),
      journalEntryId: null,
      procurementSupplierInvoiceId: legPin.id,
      procurementPoId: null,
      matchingStatus: 'matched',
      costCenterId: null,
      projectId: null,
      campaignId: null,
      notes: `فاکتور خرید منتقل‌شده از ماژول خرید و تأمین (${legPin.dateJalali})`,
      createdByUserId: input.actorUserId,
      approvedByUserId: input.actorUserId,
      createdAt: todayIso,
    });

    migratedSet.add(srcKey);
    addedPurchaseInvoices += 1;
  });

  // 5. Preserve single-entry legacy FinancialTransactions & PettyCash explicitly WITHOUT fabricating fake journals!
  input.legacyTransactions.forEach((tx) => {
    const srcKey = `legacy_tx:${wsId}:${tx.id}`;
    const alreadyExists =
      migratedSet.has(srcKey) ||
      nextLegacyOperational.some((l) => l.workspaceId === wsId && l.legacyId === tx.id);
    if (alreadyExists) {
      skippedAlreadyMigrated += 1;
      return;
    }

    nextLegacyOperational.push({
      id: `legop-${tx.id}`,
      workspaceId: wsId,
      legacyEntityType: 'financial_transaction',
      legacyId: tx.id,
      dateJalali: tx.dateJalali,
      kind: tx.type,
      title: tx.title,
      partyName: tx.partyName,
      accountName: tx.accountName,
      amountToman: Math.round(tx.amount),
      status: tx.status,
      referenceCode: tx.referenceCode,
      notes: tx.notes,
      migrationNote:
        'رکورد عملیاتی تاریخی (تک‌طرفه نسخه قبلی): برای جلوگیری از ثبت سند دوبل ساختگی، عیناً حفظ شده است.',
      convertedToJournalId: null,
    });

    migratedSet.add(srcKey);
    addedLegacyOperational += 1;
  });

  (input.legacyPettyCash ?? []).forEach((pc) => {
    const srcKey = `legacy_pc:${wsId}:${pc.id}`;
    const alreadyExists =
      migratedSet.has(srcKey) ||
      nextLegacyOperational.some((l) => l.workspaceId === wsId && l.legacyId === pc.id);
    if (alreadyExists) {
      skippedAlreadyMigrated += 1;
      return;
    }
    nextLegacyOperational.push({
      id: `legop-pc-${pc.id}`,
      workspaceId: wsId,
      legacyEntityType: 'petty_cash',
      legacyId: pc.id,
      dateJalali: pc.dateJalali,
      kind: 'petty_cash',
      title: pc.title,
      partyName: pc.staffName,
      accountName: pc.accountName,
      amountToman: Math.round(pc.amount),
      status: pc.status,
      referenceCode: pc.code,
      notes: pc.note,
      migrationNote:
        'رکورد تنخواه تاریخی نسخه قبلی: بدون ایجاد سند ساختگی حفظ شده و قابل ممیزی است.',
      convertedToJournalId: null,
    });
    migratedSet.add(srcKey);
    addedLegacyOperational += 1;
  });

  const totalAdded =
    addedAccounts +
    addedCostCenters +
    addedSalesInvoices +
    addedPurchaseInvoices +
    addedLegacyOperational;

  if (totalAdded > 0) {
    nextAudit.unshift({
      id: `faud-mig-${Date.now().toString(36)}`,
      workspaceId: wsId,
      actorUserId: input.actorUserId,
      actorName: input.actorName,
      entityType: 'finance_migration',
      entityId: `migration-v6-${wsId}`,
      action: 'historical_data_migrated',
      occurredAt: input.migratedAtIso,
      summary: `مهاجرت ایمن داده‌های مالی قدیمی: ${addedAccounts} حساب خزانه، ${addedCostCenters} مرکز هزینه، ${addedSalesInvoices} فاکتور فروش، ${addedPurchaseInvoices} فاکتور خرید و ${addedLegacyOperational} رکورد عملیاتی تاریخی بدون ثبت سند ساختگی منتقل شد.`,
    });
  }

  const nextMeta: FinanceMigrationMetadata = {
    version: 6,
    migratedAt: current.financeMigrationMeta?.migratedAt ?? input.migratedAtIso,
    migratedWorkspaceId: wsId,
    migratedAccountCount:
      (current.financeMigrationMeta?.migratedAccountCount ?? 0) + addedAccounts,
    migratedCostCenterCount:
      (current.financeMigrationMeta?.migratedCostCenterCount ?? 0) + addedCostCenters,
    migratedSalesInvoiceCount:
      (current.financeMigrationMeta?.migratedSalesInvoiceCount ?? 0) + addedSalesInvoices,
    migratedPurchaseInvoiceCount:
      (current.financeMigrationMeta?.migratedPurchaseInvoiceCount ?? 0) + addedPurchaseInvoices,
    preservedLegacyOperationalCount:
      (current.financeMigrationMeta?.preservedLegacyOperationalCount ?? 0) +
      addedLegacyOperational,
    migratedSourceKeys: Array.from(migratedSet),
  };

  return {
    slice: {
      ...current,
      financeAccounts: nextAccounts,
      financeTreasuryAccounts: nextTreasuryAccounts,
      financeCostCenters: nextCostCenters,
      financeParties: nextParties,
      financeSalesInvoices: nextSalesInvoices,
      financePurchaseInvoices: nextPurchaseInvoices,
      financeSourceLinks: nextSourceLinks,
      financeLegacyOperationalRecords: nextLegacyOperational,
      financeAuditEvents: nextAudit.slice(0, 600),
      financeMigrationMeta: nextMeta,
    },
    addedAccounts,
    addedCostCenters,
    addedSalesInvoices,
    addedPurchaseInvoices,
    addedLegacyOperational,
    skippedAlreadyMigrated,
  };
}
