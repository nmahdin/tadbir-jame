/* ==================== TADBIR Comprehensive — Notes, DAM & Content 2.0 Unit Tests ==================== */
/* Covers Acceptance Scenarios 68 through 77 with deterministic node:test assertions */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialEngagementSeed } from '../engagement/seedData';
import {
  buildRestoredNoteRevision,
  canAccessAsset,
  canAccessNote,
  canDestructivelyDeleteAsset,
  computeContentReport,
  computeDamReport,
  computeDocumentChecklistProgress,
  computeNotesReport,
  detectAssetDuplicateCandidates,
  detectRevisionConflict,
  evaluateAssetRights,
  evaluateContentLinkedAssetsHealth,
  evaluateEditorialQualityGate,
  evaluateSmartCollectionAssets,
  findOrphanNotes,
  getAuthorizedNoteBacklinks,
  isContentRevisionApproved,
  resolveHonestPublicationStatus,
  searchAuthorizedKnowledgeOps,
  validateNoteLinkCreation,
  wouldCreateAssetFolderCycle,
  wouldCreateNotebookCycle,
} from './engine';
import { migrateRepoToKnowledgeOpsV13 } from './migration';
import { createInitialKnowledgeOpsSeedSlice, KNOWLEDGE_OPS_CURRENT_SCHEMA_VERSION } from './seedData';

test('Scenario 68: Non-destructive v12 -> v13 migration preserves data, catalogs legacy refs & is strictly idempotent', () => {
  const baseSeed = createInitialEngagementSeed();
  const legacyV12 = { ...baseSeed, schemaVersion: 12 };
  // Simulate pre-v13 repo where ko* slices did not exist yet
  const stripped = { ...legacyV12 } as Record<string, unknown>;
  delete stripped.koNotes;
  delete stripped.koAssets;
  delete stripped.koAssetVersions;
  delete stripped.koAssetUsageRefs;
  delete stripped.koContentItems;
  delete stripped.koMigrationHistory;

  const first = migrateRepoToKnowledgeOpsV13(stripped as unknown as typeof baseSeed);
  assert.equal(first.schemaVersion, KNOWLEDGE_OPS_CURRENT_SCHEMA_VERSION);
  assert.ok(first.koNotes.length >= 4);
  assert.ok(first.koAssets.length >= 5);
  assert.ok(first.koContentItems.length >= 3);

  // Verify existing HRM/Competition/Challenge references were cataloged as metadata_only without exposing HR docs publicly
  const migratedHrmAssets = first.koAssets.filter((a) => a.id.startsWith('mig-dam-hrmdoc-'));
  for (const hrmAsset of migratedHrmAssets) {
    assert.equal(hrmAsset.availabilityStatus, 'metadata_only');
    assert.equal(hrmAsset.visibility, 'restricted');
  }
  const migratedCompAssets = first.koAssets.filter((a) => a.id.startsWith('mig-dam-comp-'));
  assert.ok(migratedCompAssets.length >= 1);

  // Re-run migration: must be strictly idempotent (zero duplicate assets/usage refs/history entries)
  const second = migrateRepoToKnowledgeOpsV13(first);
  assert.equal(second.koAssets.length, first.koAssets.length);
  assert.equal(second.koAssetUsageRefs.length, first.koAssetUsageRefs.length);
  assert.equal(second.koMigrationHistory.length, first.koMigrationHistory.length);
  // Existing unrelated modules intact
  assert.equal(second.forms.length, baseSeed.forms.length);
  assert.equal(second.ghGoals.length, baseSeed.ghGoals.length);
});

test('Scenario 69: Notes — Notebook cycle guard, structured checklists, non-destructive revision restore, backlinks & private isolation', () => {
  const slice = createInitialKnowledgeOpsSeedSlice();

  // 1. Notebook cycle prevention (nb-pers-root -> nb-pers-research; setting root's parent to research must be blocked)
  assert.equal(wouldCreateNotebookCycle(slice.koNotebooks, 'nb-pers-root', 'nb-pers-research'), true);
  assert.equal(wouldCreateNotebookCycle(slice.koNotebooks, 'nb-pers-research', 'nb-pers-root'), false);

  // 2. Checklist progress calculation on structured blocks
  const revV2 = slice.koNoteRevisions.find((r) => r.id === 'nrev-p1-v2')!;
  const chkProgress = computeDocumentChecklistProgress(revV2.contentSnapshot);
  assert.equal(chkProgress.total, 2);
  assert.equal(chkProgress.completed, 1);
  assert.equal(chkProgress.percent, 50);

  // 3. Restoring an earlier revision creates a NEW revision v3 without deleting v1 or v2
  const note1 = slice.koNotes.find((n) => n.id === 'note-pers-1')!;
  const restoreRes = buildRestoredNoteRevision({
    note: note1,
    revisions: slice.koNoteRevisions,
    targetRevisionId: 'nrev-p1-v1',
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    nowIso: '2026-11-28T06:00:00.000Z',
    newRevisionId: 'nrev-p1-v3',
  });
  assert.equal(restoreRes.ok, true);
  assert.equal(restoreRes.revision?.versionNumber, 3);
  assert.equal(restoreRes.revision?.restoredFromRevisionId, 'nrev-p1-v1');
  assert.equal(detectRevisionConflict('nrev-p1-v1', 'nrev-p1-v2'), true);

  // 4. Duplicate link prevention & cross-workspace link rejection
  const dupLink = validateNoteLinkCreation({
    links: slice.koNoteLinks,
    notes: slice.koNotes,
    workspaceId: 'ws-personal-main',
    sourceNoteId: 'note-pers-2',
    targetNoteId: 'note-pers-1',
    relationshipType: 'references',
  });
  assert.equal(dupLink.ok, false);

  const crossWsLink = validateNoteLinkCreation({
    links: slice.koNoteLinks,
    notes: slice.koNotes,
    workspaceId: 'ws-personal-main',
    sourceNoteId: 'note-pers-1',
    targetNoteId: 'note-ava-1',
    relationshipType: 'references',
  });
  assert.equal(crossWsLink.ok, false);

  // 5. Private Note isolation: unrelated user CANNOT access note-pers-private OR see it via backlinks
  const privateNote = slice.koNotes.find((n) => n.id === 'note-pers-private')!;
  assert.equal(
    canAccessNote({ note: privateNote, shares: slice.koNoteShares, viewerUserId: 'usr-1001', workspaceId: 'ws-personal-main' }),
    true
  );
  assert.equal(
    canAccessNote({ note: privateNote, shares: slice.koNoteShares, viewerUserId: 'usr-2002', workspaceId: 'ws-personal-main' }),
    false
  );
  // Private link pointing to public note-pers-1 must NOT reveal privateNote in backlinks for usr-2002
  const extendedLinks = [
    ...slice.koNoteLinks,
    {
      id: 'nlnk-priv',
      workspaceId: 'ws-personal-main',
      sourceNoteId: 'note-pers-private',
      targetNoteId: 'note-pers-1',
      relationshipType: 'references' as const,
      createdAt: '2026-11-27',
    },
  ];
  const backlinksForOwner = getAuthorizedNoteBacklinks({
    targetNoteId: 'note-pers-1',
    links: extendedLinks,
    notes: slice.koNotes,
    shares: slice.koNoteShares,
    viewerUserId: 'usr-1001',
    workspaceId: 'ws-personal-main',
  });
  const backlinksForCollab = getAuthorizedNoteBacklinks({
    targetNoteId: 'note-pers-1',
    links: extendedLinks,
    notes: slice.koNotes,
    shares: slice.koNoteShares,
    viewerUserId: 'usr-2002',
    workspaceId: 'ws-personal-main',
  });
  assert.equal(backlinksForOwner.some((b) => b.sourceNote.id === 'note-pers-private'), true);
  assert.equal(backlinksForCollab.some((b) => b.sourceNote.id === 'note-pers-private'), false);

  // 6. Orphan detection
  const orphans = findOrphanNotes(
    slice.koNotes.filter((n) => n.workspaceId === 'ws-personal-main'),
    slice.koNoteLinks
  );
  assert.equal(orphans.some((n) => n.id === 'note-pers-private'), true);
  assert.equal(orphans.some((n) => n.id === 'note-pers-1'), false);
});

test('Scenario 71 & 72: DAM — Folder cycle guard, Smart Collections, Duplicate distinction, Usage deletion guard & Expired Rights blocking', () => {
  const slice = createInitialKnowledgeOpsSeedSlice();

  // Folder cycle prevention
  assert.equal(wouldCreateAssetFolderCycle(slice.koAssetFolders, 'afld-pers-brand', 'afld-pers-brand-social'), true);
  assert.equal(wouldCreateAssetFolderCycle(slice.koAssetFolders, 'afld-pers-brand-social', 'afld-pers-brand'), false);

  // Smart collection live evaluation (expiring/expired licenses)
  const expiringCol = slice.koAssetCollections.find((c) => c.id === 'acol-pers-smart-expiring')!;
  const matchedExpiring = evaluateSmartCollectionAssets({
    collection: expiringCol,
    assets: slice.koAssets,
    tagAssignments: slice.koAssetTagAssignments,
    rightsRecords: slice.koAssetRights,
    nowDate: '2026-11-28',
  });
  assert.equal(matchedExpiring.some((a) => a.id === 'dam-pers-3'), true);
  assert.equal(matchedExpiring.some((a) => a.id === 'dam-pers-2'), false);

  // Destructive delete guard when Asset is referenced by Notes/Content/Campaigns
  const delGuard = canDestructivelyDeleteAsset('dam-pers-2', slice.koAssetUsageRefs);
  assert.equal(delGuard.allowed, false);
  assert.ok(delGuard.activeUsageCount >= 2);

  // Duplicate candidate distinction: confirmed (checksum match) vs possible (filename match only)
  const testAssets = [
    ...slice.koAssets,
    {
      ...slice.koAssets[1],
      id: 'dam-pers-2-same-name',
      assetCode: 'AST-998',
      currentVersionId: 'damv-same-name',
      storageReference: 'dam://ws-personal-main/other/okr-guide-hero.webp',
    },
    {
      ...slice.koAssets[1],
      id: 'dam-pers-2-same-hash',
      assetCode: 'AST-999',
      currentVersionId: 'damv-same-hash',
    },
  ];
  const testVersions = [
    ...slice.koAssetVersions,
    {
      ...slice.koAssetVersions[2],
      id: 'damv-same-name',
      assetId: 'dam-pers-2-same-name',
      checksum: 'sha256:different-hash',
    },
    {
      ...slice.koAssetVersions[2],
      id: 'damv-same-hash',
      assetId: 'dam-pers-2-same-hash',
      checksum: 'sha256:okr-hero-v1-003',
    },
  ];
  const dupCandidates = detectAssetDuplicateCandidates(testAssets, testVersions);
  assert.equal(
    dupCandidates.some(
      (d) =>
        (d.assetAId === 'dam-pers-2' || d.assetBId === 'dam-pers-2') &&
        (d.assetAId === 'dam-pers-2-same-hash' || d.assetBId === 'dam-pers-2-same-hash') &&
        d.confidence === 'confirmed_duplicate'
    ),
    true
  );
  assert.equal(
    dupCandidates.some(
      (d) =>
        (d.assetAId === 'dam-pers-2' || d.assetBId === 'dam-pers-2') &&
        (d.assetAId === 'dam-pers-2-same-name' || d.assetBId === 'dam-pers-2-same-name') &&
        d.confidence === 'possible_duplicate'
    ),
    true
  );

  // Expired license rights block publication
  const expiredAsset = slice.koAssets.find((a) => a.id === 'dam-pers-3')!;
  const rightsEval = evaluateAssetRights({
    asset: expiredAsset,
    rightsRecords: slice.koAssetRights,
    targetChannelType: 'blog',
    nowDate: '2026-11-28',
  });
  assert.equal(rightsEval.status, 'expired');
  assert.equal(rightsEval.isPublishable, false);

  // Archiving a linked asset is detected as blocking in Content health check
  const archivedAssets = slice.koAssets.map((a) =>
    a.id === 'dam-pers-2' ? { ...a, status: 'archived' as const, availabilityStatus: 'archived' as const } : a
  );
  const contentHealth = evaluateContentLinkedAssetsHealth({
    contentItemId: 'cnt-pers-1',
    contentAssetLinks: slice.koContentAssetLinks,
    assets: archivedAssets,
    versions: slice.koAssetVersions,
    rights: slice.koAssetRights,
    targetChannelType: 'blog',
    nowDate: '2026-11-28',
    requireRightsCheck: true,
  });
  assert.equal(contentHealth.hasBlockingIssues, true);
});

test('Scenario 73 & 75: Content Editorial — Version-specific approval, Rights Gate, Honest Publication Modes & Grounded Metrics', () => {
  const slice = createInitialKnowledgeOpsSeedSlice();

  // 1. Version-specific approval: v2 is approved, v1 is NOT approved, a hypothetical v3 is NOT approved
  assert.equal(isContentRevisionApproved('cnt-pers-1', 'crev-p1-v2', slice.koContentReviews), true);
  assert.equal(isContentRevisionApproved('cnt-pers-1', 'crev-p1-v1', slice.koContentReviews), false);
  assert.equal(isContentRevisionApproved('cnt-pers-1', 'crev-p1-v3', slice.koContentReviews), false);

  // 2. Quality Gate on cnt-pers-2 must FAIL because (a) v1 is not approved, (b) checklist incomplete, (c) linked DAM asset has expired license!
  const item2 = slice.koContentItems.find((c) => c.id === 'cnt-pers-2')!;
  const rev2 = slice.koContentRevisions.find((r) => r.id === item2.currentRevisionId)!;
  const cType2 = slice.koContentTypes.find((t) => t.id === item2.contentTypeId)!;
  const chk2 = slice.koContentChecklists.find((k) => k.contentItemId === item2.id)!;
  const gate2 = evaluateEditorialQualityGate({
    item: item2,
    revision: rev2,
    contentType: cType2,
    checklist: chk2,
    reviews: slice.koContentReviews,
    contentAssetLinks: slice.koContentAssetLinks,
    assets: slice.koAssets,
    versions: slice.koAssetVersions,
    rights: slice.koAssetRights,
    targetChannelType: 'newsletter',
    nowDate: '2026-11-28',
    requireRightsCheck: true,
  });
  assert.equal(gate2.passed, false);
  assert.ok(gate2.blockingErrors.length >= 3);

  // 3. Honest publication modes
  const simPub = resolveHonestPublicationStatus({ mode: 'simulated', externalReference: '' });
  assert.equal(simPub.ok, true);
  assert.equal(simPub.status, 'simulated_published');

  const extMissingRef = resolveHonestPublicationStatus({ mode: 'manual_external_confirmed', externalReference: '' });
  assert.equal(extMissingRef.ok, false);

  const extValid = resolveHonestPublicationStatus({
    mode: 'manual_external_confirmed',
    externalReference: 'https://blog.example.ir/okr-guide',
  });
  assert.equal(extValid.ok, true);
  assert.equal(extValid.status, 'externally_reported_published');

  const fakeVerified = resolveHonestPublicationStatus({
    mode: 'verified_provider_backed',
    externalReference: 'https://blog.example.ir/okr-guide',
    hasRealProviderIntegration: false,
  });
  assert.equal(fakeVerified.ok, false);

  // 4. Grounded Content Reporting: missing metric types MUST be null (unknown), NEVER fabricated 0
  const report = computeContentReport({
    ideas: slice.koContentIdeas.filter((i) => i.workspaceId === 'ws-personal-main'),
    items: slice.koContentItems.filter((i) => i.workspaceId === 'ws-personal-main'),
    revisions: slice.koContentRevisions,
    plans: slice.koContentPublicationPlans.filter((p) => p.workspaceId === 'ws-personal-main'),
    publications: slice.koContentPublications.filter((p) => p.workspaceId === 'ws-personal-main'),
    channels: slice.koContentChannels.filter((c) => c.workspaceId === 'ws-personal-main'),
    metrics: slice.koContentMetrics.filter((m) => m.workspaceId === 'ws-personal-main'),
    nowDate: '2026-11-28',
  });
  assert.equal(report.groundedMetricsTotals.views, 412);
  assert.equal(report.groundedMetricsTotals.conversions_attributed, null);
  assert.equal(report.groundedMetricsTotals.leads_attributed, null);
  assert.equal(report.publishedSimulatedCount, 1);
  assert.equal(report.publishedExternalConfirmedCount, 0);
});

test('Scenario 76 & 77: Cross-Workspace isolation, Authorized Unified Search & Stored-Data Reports', () => {
  const slice = createInitialKnowledgeOpsSeedSlice();

  // Cross-workspace asset access must fail
  const avaAsset = slice.koAssets.find((a) => a.id === 'dam-ava-1')!;
  assert.equal(
    canAccessAsset({
      asset: avaAsset,
      viewerUserId: 'usr-1001',
      viewerIsAdminOrManager: true,
      workspaceId: 'ws-personal-main',
    }),
    false
  );

  // Unified search must exclude private Notes for unrelated users
  const ownerHits = searchAuthorizedKnowledgeOps({
    query: 'بازاندیشی شخصی',
    workspaceId: 'ws-personal-main',
    viewerUserId: 'usr-1001',
    viewerIsAdminOrEditor: true,
    notes: slice.koNotes,
    noteRevisions: slice.koNoteRevisions,
    noteShares: slice.koNoteShares,
    assets: slice.koAssets,
    contentItems: slice.koContentItems,
    contentAssignments: slice.koContentAssignments,
  });
  assert.equal(ownerHits.length, 1);
  assert.equal(ownerHits[0].entityDomain, 'note');

  const otherUserHits = searchAuthorizedKnowledgeOps({
    query: 'بازاندیشی شخصی',
    workspaceId: 'ws-personal-main',
    viewerUserId: 'usr-2002',
    viewerIsAdminOrEditor: true,
    notes: slice.koNotes,
    noteRevisions: slice.koNoteRevisions,
    noteShares: slice.koNoteShares,
    assets: slice.koAssets,
    contentItems: slice.koContentItems,
    contentAssignments: slice.koContentAssignments,
  });
  assert.equal(otherUserHits.length, 0);

  // DAM report counts unknown sizes honestly (never fabricates)
  const damReport = computeDamReport({
    assets: slice.koAssets.filter((a) => a.workspaceId === 'ws-personal-main'),
    versions: slice.koAssetVersions,
    rights: slice.koAssetRights,
    usageRefs: slice.koAssetUsageRefs,
    nowDate: '2026-11-28',
  });
  assert.equal(damReport.totalAssets, 4);
  assert.equal(damReport.unknownSizeAssetsCount, 1); // dam-pers-4 has fileSizeBytes: null
  assert.equal(damReport.expiringOrExpiredLicensesCount, 1); // dam-pers-3 expired

  // Notes report derives strictly from visible notes
  const notesReport = computeNotesReport({
    visibleNotes: slice.koNotes.filter((n) => n.workspaceId === 'ws-personal-main'),
    notebooks: slice.koNotebooks.filter((nb) => nb.workspaceId === 'ws-personal-main'),
    categories: slice.koNoteCategories,
    links: slice.koNoteLinks,
    revisions: slice.koNoteRevisions,
  });
  assert.equal(notesReport.totalNotes, 4);
  assert.equal(notesReport.approvedInternalNotes, 1);
  assert.equal(notesReport.pendingReviewCount, 1);
});
