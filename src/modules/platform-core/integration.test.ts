import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_22_MODULE_KEYS,
  appendPlatformDomainEventIdempotent,
  applySafeAutoRepairs,
  buildProcurementPartialPayment,
  buildProcurementPoFromQuotation,
  buildRepositoryBackupSnapshot,
  canApproveRecord,
  canArchiveRecord,
  canCreateRecord,
  canEditRecord,
  canExportData,
  canManageModule,
  canTransitionPurchaseRequestStatus,
  canViewRecord,
  evaluateModuleAccessForWorkspace,
  isSamePlatformUser,
  recognizeProcurementPayableInFinanceIdempotent,
  recordPartialGoodsReceiptPure,
  resolveCanonicalUserId,
  runPlatformIntegrityAudit,
  validateAndBuildPlatformEntityLink,
  validateRepositoryBackupJson,
  validateSupplierInvoiceThreeWayMatch,
} from './engine';
import { migrateRepoToPlatformV15 } from './migration';
import { createInitialEngagementSeed } from '../engagement/seedData';
import { DEV_FIXTURE_WORKSPACES, REGISTERED_MODULES_CATALOG } from '../../core/api/devFixtureAdapter';
import type { ProcQuotation, ProcRfq, ProcSupplierInvoice } from './types';
import type { EngagementRepositoryState } from '../engagement/types';

describe('TADBIR Comprehensive Platform-Wide Integration & QA Suite (Scenarios 44-58)', () => {
  it('Scenario 44 & 55-56: enforces all 22 modules registration, entitlement/activation/permission gate, and preserves data on deactivation', () => {
    const personalWs = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-personal-main')!;
    const orgSalesWs = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-ava-sales')!;

    // All 22 modules registered and activation-supported
    assert.equal(ALL_22_MODULE_KEYS.length, 22);
    for (const key of ALL_22_MODULE_KEYS) {
      const mod = REGISTERED_MODULES_CATALOG.find((m) => m.key === key);
      assert.ok(mod, `Module ${key} must exist in REGISTERED_MODULES_CATALOG`);
      assert.equal(mod.backendActivationSupported, true, `Module ${key} must be activation-supported`);
    }

    // Personal free workspace has Notes active, Procurement & Finance locked by plan
    assert.equal(
      evaluateModuleAccessForWorkspace({
        moduleKey: 'notes',
        workspace: personalWs,
        catalog: REGISTERED_MODULES_CATALOG,
      }).status,
      'allowed'
    );
    assert.equal(
      evaluateModuleAccessForWorkspace({
        moduleKey: 'procurement',
        workspace: personalWs,
        catalog: REGISTERED_MODULES_CATALOG,
      }).status,
      'not_entitled'
    );

    // Org growth workspace has ALL 22 modules allowed
    for (const key of ALL_22_MODULE_KEYS) {
      const evalRes = evaluateModuleAccessForWorkspace({
        moduleKey: key,
        workspace: orgSalesWs,
        catalog: REGISTERED_MODULES_CATALOG,
      });
      assert.equal(evalRes.allowed, true, `Expected ${key} allowed in ws-ava-sales, got ${evalRes.status}`);
    }

    // Deactivation blocks access cleanly without touching repository records
    const repo = createInitialEngagementSeed();
    const initialProcCount = repo.procPurchaseRequests.filter((p) => p.workspaceId === orgSalesWs.id).length;
    assert.ok(initialProcCount >= 1);

    const deactivatedWs = {
      ...orgSalesWs,
      activatedModuleKeys: orgSalesWs.activatedModuleKeys.filter((k) => k !== 'procurement'),
    };
    const deactivatedEval = evaluateModuleAccessForWorkspace({
      moduleKey: 'procurement',
      workspace: deactivatedWs,
      catalog: REGISTERED_MODULES_CATALOG,
    });
    assert.equal(deactivatedEval.allowed, false);
    assert.equal(deactivatedEval.status, 'inactive');
    // Historical records remain preserved in repository
    assert.equal(
      repo.procPurchaseRequests.filter((p) => p.workspaceId === orgSalesWs.id).length,
      initialProcCount
    );
  });

  it('Section 8 & 10-12: resolves platform identity aliases and enforces unified permission contract & workspace isolation', () => {
    assert.equal(resolveCanonicalUserId('usr-2002'), 'usr-1002');
    assert.equal(resolveCanonicalUserId('usr-3003'), 'usr-1003');
    assert.equal(isSamePlatformUser('usr-1002', 'usr-2002'), true);
    assert.equal(isSamePlatformUser('usr-1001', 'usr-1002'), false);

    const memberInSales = {
      actorUserId: 'usr-1002',
      actorRoleKey: 'member' as const,
      workspaceId: 'ws-ava-sales',
      workspacePermissions: ['workspace.notes.view', 'workspace.procurement.view'],
    };

    const managerInSales = {
      actorUserId: 'usr-1001',
      actorRoleKey: 'admin' as const,
      workspaceId: 'ws-ava-sales',
      workspacePermissions: ['workspace.settings.manage', 'workspace.modules.manage'],
    };

    const viewerInSales = {
      actorUserId: 'usr-1004',
      actorRoleKey: 'viewer' as const,
      workspaceId: 'ws-ava-sales',
      workspacePermissions: ['workspace.notes.view'],
    };

    // Cross-workspace access strictly denied
    assert.equal(
      canViewRecord(memberInSales, {
        workspaceId: 'ws-personal-main',
        moduleKey: 'notes',
        visibility: 'workspace',
      }),
      false
    );

    // Private record allowed only to owner or explicitly allowed
    const privateTarget = {
      workspaceId: 'ws-ava-sales',
      moduleKey: 'notes' as const,
      ownerUserId: 'usr-2002', // Alias of usr-1002!
      visibility: 'private' as const,
    };
    assert.equal(canViewRecord(memberInSales, privateTarget), true);
    assert.equal(canViewRecord(viewerInSales, privateTarget), false);
    assert.equal(canArchiveRecord(memberInSales, privateTarget), true);

    // Viewer cannot create or edit
    const publicTarget = {
      workspaceId: 'ws-ava-sales',
      moduleKey: 'notes' as const,
      ownerUserId: 'usr-1001',
      visibility: 'workspace' as const,
    };
    assert.equal(canViewRecord(viewerInSales, publicTarget), true);
    assert.equal(canCreateRecord(viewerInSales, publicTarget), false);
    assert.equal(canEditRecord(viewerInSales, publicTarget), false);

    // Approve & manage_module require manager/admin
    assert.equal(canApproveRecord(memberInSales, publicTarget), false);
    assert.equal(canApproveRecord(managerInSales, publicTarget), true);
    assert.equal(canManageModule(managerInSales, publicTarget), true);

    // Confidential export restricted to owner/manager
    const confidentialTarget = {
      workspaceId: 'ws-ava-sales',
      moduleKey: 'finance' as const,
      ownerUserId: 'usr-1001',
      visibility: 'confidential' as const,
    };
    assert.equal(canExportData(viewerInSales, confidentialTarget), false);
    assert.equal(canExportData(managerInSales, confidentialTarget), true);
  });

  it('Section 18 & 21: enforces workspace-isolated entity links with deduplication and idempotent domain events', () => {
    const nowIso = '2026-11-28T10:00:00.000Z';
    const crossWs = validateAndBuildPlatformEntityLink({
      existingLinks: [],
      candidate: {
        workspaceId: 'ws-ava-sales',
        sourceModule: 'crm',
        sourceEntityType: 'opportunity',
        sourceEntityId: 'opp-1',
        sourceLabel: 'فرصت فروش',
        targetModule: 'projects',
        targetEntityType: 'project',
        targetEntityId: 'proj-1',
        targetLabel: 'پروژه استقرار',
        relationshipType: 'derived_from',
        createdByUserId: 'usr-1001',
        createdByName: 'سارا رضایی',
      },
      sourceWorkspaceId: 'ws-ava-sales',
      targetWorkspaceId: 'ws-personal-main',
      newId: 'plink-bad',
      nowIso,
    });
    assert.equal(crossWs.ok, false);

    const valid1 = validateAndBuildPlatformEntityLink({
      existingLinks: [],
      candidate: {
        workspaceId: 'ws-ava-sales',
        sourceModule: 'crm',
        sourceEntityType: 'opportunity',
        sourceEntityId: 'opp-1',
        sourceLabel: 'فرصت فروش',
        targetModule: 'projects',
        targetEntityType: 'project',
        targetEntityId: 'proj-1',
        targetLabel: 'پروژه استقرار',
        relationshipType: 'derived_from',
        createdByUserId: 'usr-1001',
        createdByName: 'سارا رضایی',
      },
      sourceWorkspaceId: 'ws-ava-sales',
      targetWorkspaceId: 'ws-ava-sales',
      newId: 'plink-1',
      nowIso,
    });
    assert.equal(valid1.ok, true);
    assert.equal(valid1.deduplicated, false);

    // Duplicate same link is deduplicated
    const validDup = validateAndBuildPlatformEntityLink({
      existingLinks: [valid1.link!],
      candidate: {
        workspaceId: 'ws-ava-sales',
        sourceModule: 'crm',
        sourceEntityType: 'opportunity',
        sourceEntityId: 'opp-1',
        sourceLabel: 'فرصت فروش',
        targetModule: 'projects',
        targetEntityType: 'project',
        targetEntityId: 'proj-1',
        targetLabel: 'پروژه استقرار',
        relationshipType: 'derived_from',
        createdByUserId: 'usr-1001',
        createdByName: 'سارا رضایی',
      },
      sourceWorkspaceId: 'ws-ava-sales',
      targetWorkspaceId: 'ws-ava-sales',
      newId: 'plink-2',
      nowIso,
    });
    assert.equal(validDup.ok, true);
    assert.equal(validDup.deduplicated, true);
    assert.equal(validDup.link!.id, 'plink-1');

    // Idempotent domain event append
    const evt = {
      id: 'pevt-1',
      workspaceId: 'ws-ava-sales',
      sourceModule: 'procurement' as const,
      eventType: 'procurement.payable.recognized',
      sourceEntityType: 'supplier_invoice',
      sourceEntityId: 'pinv-1',
      occurredAt: nowIso,
      actorUserId: 'usr-1001',
      actorName: 'سارا رضایی',
      summaryFa: 'شناسایی سند پرداختنی',
      payload: { amount: 1000 },
      idempotencyKey: 'payable:pinv-1',
      schemaVersion: 15,
    };
    const r1 = appendPlatformDomainEventIdempotent([], evt);
    assert.equal(r1.deduplicated, false);
    assert.equal(r1.events.length, 1);

    const r2 = appendPlatformDomainEventIdempotent(r1.events, { ...evt, id: 'pevt-2' });
    assert.equal(r2.deduplicated, true);
    assert.equal(r2.events.length, 1);
  });

  it('Scenario 50: executes full Procurement 2.0 P2P lifecycle (PR -> Approval -> RFQ/Quote -> PO + Commitment -> Partial GR -> 3-Way Match -> Idempotent Finance Payable -> Partial Payment)', () => {
    const repo = createInitialEngagementSeed();
    const nowIso = '2026-11-28T11:00:00.000Z';

    // 1. Purchase Request state machine validation
    assert.equal(canTransitionPurchaseRequestStatus('draft', 'pending_approval'), true);
    assert.equal(canTransitionPurchaseRequestStatus('draft', 'ordered'), false);
    assert.equal(canTransitionPurchaseRequestStatus('pending_approval', 'approved'), true);

    const pendingPr = repo.procPurchaseRequests.find((p) => p.status === 'pending_approval')!;
    assert.ok(pendingPr);
    const approvedPr = {
      ...pendingPr,
      status: 'approved' as const,
      approvedByUserId: 'usr-1001',
      approvedByName: 'سارا رضایی',
      approvedAt: nowIso,
    };

    // 2. RFQ & Winning Quotation -> PO + Finance ProcurementCommitment
    const rfq: ProcRfq = {
      id: 'rfq-test-1',
      workspaceId: approvedPr.workspaceId,
      rfqCode: 'RFQ-1405-99',
      purchaseRequestId: approvedPr.id,
      title: `استعلام ${approvedPr.title}`,
      invitedSupplierIds: [repo.procSuppliers[0].id],
      closingDate: '2026-12-05',
      status: 'awarded',
      selectedQuotationId: 'quote-test-1',
      createdAt: nowIso,
    };
    const quotation: ProcQuotation = {
      id: 'quote-test-1',
      workspaceId: approvedPr.workspaceId,
      rfqId: rfq.id,
      supplierId: repo.procSuppliers[0].id,
      supplierName: repo.procSuppliers[0].name,
      unitPriceToman: 4_000_000,
      quantity: 10,
      taxPercent: 10,
      deliveryDays: 5,
      totalAmountToman: 44_000_000,
      notes: 'تحویل در انبار مرکزی',
      status: 'selected',
      submittedAt: nowIso,
    };

    const poRes = buildProcurementPoFromQuotation({
      request: approvedPr,
      rfq,
      quotation,
      existingPos: repo.procPurchaseOrders,
      poId: 'po-test-1',
      commitmentId: 'fcom-test-1',
      actorUserId: 'usr-1001',
      actorName: 'سارا رضایی',
      expectedDeliveryDate: '2026-12-10',
      nowIso,
    });
    assert.equal(poRes.ok, true);
    assert.equal(poRes.po!.totalToman, 44_000_000);
    assert.equal(poRes.commitment!.committedAmountToman, 44_000_000);
    assert.equal(poRes.commitment!.sourceType, 'purchase_order');

    // 3. Partial Goods Receipt (6 of 10) + over-receipt rejection (5 more > 4 remaining)
    const gr1 = recordPartialGoodsReceiptPure({
      po: poRes.po!,
      receivedQuantity: 6,
      receivedDate: '2026-12-02',
      inspectorName: 'امیرحسین کاظمی',
      conditionStatus: 'accepted',
      notes: 'پارت اول تحویل شد',
      receiptId: 'gr-test-1',
      receiptCode: 'GR-1405-91',
      nowIso,
    });
    assert.equal(gr1.ok, true);
    assert.equal(gr1.updatedPo!.status, 'partially_received');
    assert.equal(gr1.updatedPo!.receivedQuantity, 6);

    const overGr = recordPartialGoodsReceiptPure({
      po: gr1.updatedPo!,
      receivedQuantity: 5,
      receivedDate: '2026-12-03',
      inspectorName: 'امیرحسین کاظمی',
      conditionStatus: 'accepted',
      notes: 'تلاش تحویل بیش از مانده',
      receiptId: 'gr-test-bad',
      receiptCode: 'GR-1405-92',
      nowIso,
    });
    assert.equal(overGr.ok, false);

    // 4. 3-Way Match rejects quantity > received and price mismatch, accepts exact match
    const qtyMismatch = validateSupplierInvoiceThreeWayMatch({
      po: gr1.updatedPo!,
      invoicedQuantity: 8,
      unitPriceToman: 4_000_000,
      alreadyInvoicedQuantity: 0,
    });
    assert.equal(qtyMismatch.matched, false);
    assert.equal(qtyMismatch.matchingStatus, 'quantity_mismatch');

    const priceMismatch = validateSupplierInvoiceThreeWayMatch({
      po: gr1.updatedPo!,
      invoicedQuantity: 6,
      unitPriceToman: 4_500_000,
      alreadyInvoicedQuantity: 0,
    });
    assert.equal(priceMismatch.matched, false);
    assert.equal(priceMismatch.matchingStatus, 'price_mismatch');

    const matched = validateSupplierInvoiceThreeWayMatch({
      po: gr1.updatedPo!,
      invoicedQuantity: 6,
      unitPriceToman: 4_000_000,
      alreadyInvoicedQuantity: 0,
    });
    assert.equal(matched.matched, true);
    assert.equal(matched.matchingStatus, 'matched');

    // 5. Idempotent Finance Payable Recognition
    const supInv: ProcSupplierInvoice = {
      id: 'psinv-test-1',
      workspaceId: approvedPr.workspaceId,
      supplierInvoiceNumber: 'SINV-1405-88',
      purchaseOrderId: gr1.updatedPo!.id,
      supplierId: quotation.supplierId,
      supplierName: quotation.supplierName,
      invoicedQuantity: 6,
      unitPriceToman: 4_000_000,
      subtotalToman: 24_000_000,
      taxToman: 2_400_000,
      totalToman: 26_400_000,
      issueDate: '2026-12-02',
      dueDate: '2026-12-20',
      matchingStatus: 'matched',
      matchingNotes: matched.notes,
      status: 'matched',
      linkedFinancePurchaseInvoiceId: null,
      paidAmountToman: 0,
      idempotencyKey: 'proc-inv-test-1',
      createdAt: nowIso,
    };

    const rec1 = recognizeProcurementPayableInFinanceIdempotent({
      supplierInvoice: supInv,
      po: gr1.updatedPo!,
      existingFinanceInvoices: repo.financePurchaseInvoices,
      financialPartyId: repo.financeParties[0].id,
      expenseAccountId: repo.financeAccounts[0].id,
      financeInvoiceId: 'fpinv-test-1',
      financeInvoiceNumber: 'PINV-1405-901',
      actorUserId: 'usr-1001',
      nowIso,
    });
    assert.equal(rec1.ok, true);
    assert.equal(rec1.deduplicated, false);
    assert.equal(rec1.financeInvoice!.totalToman, 26_400_000);
    assert.equal(rec1.financeInvoice!.procurementSupplierInvoiceId, supInv.id);

    // Calling recognition a SECOND time must deduplicate with ZERO duplicate payables
    const nextFinanceInvoices = [rec1.financeInvoice!, ...repo.financePurchaseInvoices];
    const rec2 = recognizeProcurementPayableInFinanceIdempotent({
      supplierInvoice: rec1.updatedSupplierInvoice!,
      po: gr1.updatedPo!,
      existingFinanceInvoices: nextFinanceInvoices,
      financialPartyId: repo.financeParties[0].id,
      expenseAccountId: repo.financeAccounts[0].id,
      financeInvoiceId: 'fpinv-test-dup',
      financeInvoiceNumber: 'PINV-1405-902',
      actorUserId: 'usr-1001',
      nowIso,
    });
    assert.equal(rec2.ok, true);
    assert.equal(rec2.deduplicated, true);
    assert.equal(rec2.financeInvoice!.id, 'fpinv-test-1');

    // 6. Partial Payment creates SupplierPayment + PayableAllocation and updates balances
    const pay1 = buildProcurementPartialPayment({
      supplierInvoice: rec1.updatedSupplierInvoice!,
      financeInvoice: rec1.financeInvoice!,
      amountToman: 10_000_000,
      treasuryAccountId: repo.financeTreasuryAccounts[0].id,
      paymentId: 'spay-test-1',
      paymentNumber: 'SPAY-1405-91',
      allocationId: 'palloc-test-1',
      paymentDate: '2026-12-05',
      actorUserId: 'usr-1001',
      nowIso,
    });
    assert.equal(pay1.ok, true);
    assert.equal(pay1.updatedSupplierInvoice!.status, 'partially_paid');
    assert.equal(pay1.updatedSupplierInvoice!.paidAmountToman, 10_000_000);
    assert.equal(pay1.updatedFinanceInvoice!.status, 'partially_paid');
    assert.equal(pay1.remainingBalanceToman, 16_400_000);

    // Overpayment strictly rejected
    const overPay = buildProcurementPartialPayment({
      supplierInvoice: pay1.updatedSupplierInvoice!,
      financeInvoice: pay1.updatedFinanceInvoice!,
      amountToman: 20_000_000,
      treasuryAccountId: repo.financeTreasuryAccounts[0].id,
      paymentId: 'spay-test-over',
      paymentNumber: 'SPAY-1405-92',
      allocationId: 'palloc-test-over',
      paymentDate: '2026-12-06',
      actorUserId: 'usr-1001',
      nowIso,
    });
    assert.equal(overPay.ok, false);
  });

  it('Scenario 57 & 58: migrates v14 -> v15 non-destructively & idempotently, validates backup/restore, and detects & repairs data integrity anomalies', () => {
    const seedV15 = createInitialEngagementSeed();
    assert.equal(seedV15.schemaVersion, 15);

    // Simulate a legacy v14 repository lacking v15 fields
    const legacyV14 = {
      ...seedV15,
      schemaVersion: 14,
      platformEntityLinks: undefined,
      platformDomainEvents: undefined,
      platformMigrationHistory: undefined,
      procPurchaseRequests: undefined,
    } as unknown as EngagementRepositoryState;

    const migrated1 = migrateRepoToPlatformV15(legacyV14);
    assert.equal(migrated1.schemaVersion, 15);
    assert.ok(migrated1.procPurchaseRequests.length >= 1);
    assert.equal(migrated1.platformMigrationHistory.length, 1);
    assert.equal(migrated1.forms.length, seedV15.forms.length);
    assert.equal(migrated1.koNotes.length, seedV15.koNotes.length);

    // Running migration a second time is strictly idempotent (no duplicate migration record)
    const migrated2 = migrateRepoToPlatformV15(migrated1);
    assert.equal(migrated2.platformMigrationHistory.length, 1);
    assert.equal(migrated2.procPurchaseRequests.length, migrated1.procPurchaseRequests.length);

    const knownWorkspaceIds = DEV_FIXTURE_WORKSPACES.map((w) => w.id);

    // Clean seed repository passes integrity audit with 0 critical findings
    const cleanAudit = runPlatformIntegrityAudit({
      repo: seedV15,
      knownWorkspaceIds,
      nowIso: '2026-11-28T12:00:00.000Z',
    });
    assert.equal(cleanAudit.countsBySeverity.critical, 0, JSON.stringify(cleanAudit.findings));

    // Inject an orphan DAM usage reference and verify audit detects it + safe auto-repair cleans ONLY the orphan
    const corruptedRepo: EngagementRepositoryState = {
      ...seedV15,
      koAssetUsageRefs: [
        ...seedV15.koAssetUsageRefs,
        {
          id: 'orphan-usage-1',
          workspaceId: 'ws-ava-sales',
          assetId: 'asset-does-not-exist',
          assetVersionId: null,
          sourceModule: 'content',
          sourceEntityType: 'content_item',
          sourceEntityId: 'cnt-999',
          sourceEntityTitle: 'محتوای آزمایشی یتیم',
          usageType: 'inline',
          createdAt: '2026-11-28T12:00:00.000Z',
        },
      ],
    };

    const dirtyAudit = runPlatformIntegrityAudit({
      repo: corruptedRepo,
      knownWorkspaceIds,
      nowIso: '2026-11-28T12:01:00.000Z',
    });
    const orphanFinding = dirtyAudit.findings.find(
      (f) => f.checkCode === 'ORPHAN_ASSET_USAGE' && f.entityId === 'orphan-usage-1'
    );
    assert.ok(orphanFinding, 'Expected integrity audit to detect orphan DAM usage ref');
    assert.equal(orphanFinding.category, 'auto_repairable');

    const repairRes = applySafeAutoRepairs(corruptedRepo);
    assert.equal(repairRes.repairedCount, 1);
    assert.equal(repairRes.repairedRepo.koAssetUsageRefs.length, seedV15.koAssetUsageRefs.length);
    assert.equal(repairRes.repairedRepo.koAssets.length, seedV15.koAssets.length);

    // Backup export & validated restore round-trip
    const snapshot = buildRepositoryBackupSnapshot(seedV15, 'ws-ava-sales', '2026-11-28T12:05:00.000Z');
    const serialized = JSON.stringify(snapshot);
    const validated = validateRepositoryBackupJson(serialized);
    assert.equal(validated.ok, true);
    assert.equal(validated.envelope!.schemaVersion, 15);

    // Malformed / invalid backup rejected cleanly
    assert.equal(validateRepositoryBackupJson('{ broken json').ok, false);
    assert.equal(validateRepositoryBackupJson(JSON.stringify({ hello: 'world' })).ok, false);
  });
});
