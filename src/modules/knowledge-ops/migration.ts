/* ==================== TADBIR Comprehensive — Notes, DAM & Content 2.0 Migration (v12 -> v13) ==================== */
/* Strictly non-destructive, idempotent, preserves all existing records & catalogs existing HRM/Engagement file refs into DAM */

import type { EngagementRepositoryState } from '../engagement/types';
import { createInitialKnowledgeOpsSeedSlice, KNOWLEDGE_OPS_CURRENT_SCHEMA_VERSION } from './seedData';
import type {
  AssetUsageReference,
  AssetVersion,
  DigitalAsset,
  DigitalAssetType,
  KnowledgeOpsMigrationRecord,
} from './types';

function inferAssetTypeFromMimeOrName(mimeType: string, fileName: string): DigitalAssetType {
  const m = (mimeType || '').toLowerCase();
  const f = (fileName || '').toLowerCase();
  if (m.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/.test(f)) return 'image';
  if (m.startsWith('video/') || /\.(mp4|webm|mov)$/.test(f)) return 'video';
  if (m.startsWith('audio/') || /\.(mp3|wav|ogg)$/.test(f)) return 'audio';
  if (/\.(xlsx?|csv)$/.test(f)) return 'spreadsheet';
  if (/\.(pptx?|key)$/.test(f)) return 'presentation';
  if (/\.(fig|sketch|psd|ai)$/.test(f)) return 'design_file';
  if (/\.(zip|rar|7z|tar\.gz)$/.test(f)) return 'archive';
  if (m.includes('pdf') || /\.(pdf|docx?|txt|md)$/.test(f)) return 'document';
  return 'other';
}

function getExtension(fileName: string): string | null {
  const parts = fileName.split('.');
  if (parts.length < 2) return null;
  return parts[parts.length - 1].toLowerCase().slice(0, 12);
}

/**
 * Safely upgrades any schemaVersion <= 12 repository to schemaVersion 13.
 * - Preserves all user-created Notes, DAM Assets, Content Items, and every other TADBIR module.
 * - Idempotently catalogs existing HRM EmployeeDocuments (`damAssetRef`) and Competition/Challenge attachments
 *   into DAM DigitalAsset (metadata_only) + AssetUsageReference using deterministic IDs so repeated runs create ZERO duplicates.
 * - Never downgrades schemaVersion if repo.schemaVersion > 13.
 */
export function migrateRepoToKnowledgeOpsV13(
  rawRepo: EngagementRepositoryState
): EngagementRepositoryState {
  const defaults = createInitialKnowledgeOpsSeedSlice();
  const prevVersion = rawRepo.schemaVersion ?? 12;
  const effectiveTargetVersion = Math.max(prevVersion, KNOWLEDGE_OPS_CURRENT_SCHEMA_VERSION);

  const pickArr = <T,>(existing: T[] | undefined, fallback: T[]): T[] =>
    Array.isArray(existing) ? existing : fallback;

  const existingAssets: DigitalAsset[] = [...pickArr(rawRepo.koAssets, defaults.koAssets)];
  const existingVersions: AssetVersion[] = [...pickArr(rawRepo.koAssetVersions, defaults.koAssetVersions)];
  const existingUsageRefs: AssetUsageReference[] = [
    ...pickArr(rawRepo.koAssetUsageRefs, defaults.koAssetUsageRefs),
  ];

  const assetIdSet = new Set(existingAssets.map((a) => a.id));
  const versionIdSet = new Set(existingVersions.map((v) => v.id));
  const usageIdSet = new Set(existingUsageRefs.map((u) => u.id));

  let catalogedCount = 0;

  // 1. Idempotently catalog existing HRM EmployeeDocument references (respecting confidentiality: visibility = 'restricted')
  const legacyHrmDocs =
    (
      rawRepo as unknown as {
        hrmEmployeeDocuments?: Array<{
          id: string;
          workspaceId: string;
          title?: string;
          fileName: string;
          mimeType?: string;
          sizeKb?: number;
          category: string;
          damAssetRef?: string | null;
        }>;
      }
    ).hrmEmployeeDocuments ?? [];
  for (const doc of legacyHrmDocs) {
    const assetId = `mig-dam-hrmdoc-${doc.id}`;
    const verId = `mig-damv-hrmdoc-${doc.id}`;
    const usageId = `mig-damu-hrmdoc-${doc.id}`;

    const docUploadedAt = (doc as { uploadedAt?: string }).uploadedAt || '2026-11-01';
    const docTitle = doc.title || doc.fileName;

    if (!assetIdSet.has(assetId)) {
      assetIdSet.add(assetId);
      catalogedCount += 1;
      existingAssets.push({
        id: assetId,
        workspaceId: doc.workspaceId,
        assetCode: `HRM-${doc.id.slice(-4).toUpperCase()}`,
        title: docTitle,
        description: 'فراداده دارایی مهاجرت‌شده از اسناد منابع انسانی (دسترسی محدود به مدیران مجاز HR).',
        assetType: inferAssetTypeFromMimeOrName(doc.mimeType || 'application/octet-stream', doc.fileName),
        mimeType: doc.mimeType || null,
        fileExtension: getExtension(doc.fileName),
        fileSizeBytes: typeof doc.sizeKb === 'number' ? doc.sizeKb * 1024 : null,
        dimensionsLabel: null,
        durationSeconds: null,
        language: 'fa',
        creatorAttribution: 'ماژول منابع انسانی (HRM)',
        sourceLabel: 'مهاجرت خودکار v13',
        keywords: ['HRM', doc.category],
        metadataProvenance: 'imported',
        currentVersionId: verId,
        ownerUserId: 'usr-1001',
        ownerName: 'سیستم منابع انسانی',
        folderId: null,
        categoryId: null,
        status: 'restricted',
        visibility: 'restricted', // Never expose confidential HR docs to all DAM users!
        storageProviderType: 'legacy_workspace_ref',
        storageReference: doc.damAssetRef || null,
        availabilityStatus: 'metadata_only',
        isFavorite: false,
        relatedProjectId: null,
        relatedCampaignId: null,
        createdAt: docUploadedAt,
        updatedAt: docUploadedAt,
        archivedAt: null,
      });
    }

    if (!versionIdSet.has(verId)) {
      versionIdSet.add(verId);
      existingVersions.push({
        id: verId,
        workspaceId: doc.workspaceId,
        assetId,
        versionNumber: 1,
        storageProviderType: 'legacy_workspace_ref',
        storageReference: doc.damAssetRef || null,
        originalFilename: doc.fileName,
        mimeType: doc.mimeType || 'application/octet-stream',
        fileSizeBytes: typeof doc.sizeKb === 'number' ? doc.sizeKb * 1024 : null,
        checksum: null,
        availabilityStatus: 'metadata_only',
        changeSummary: 'فهرست‌برداری خودکار ارجاع قبلی HRM (فقط فراداده)',
        createdByUserId: 'usr-1001',
        createdByName: 'مهاجرت v13',
        createdAt: docUploadedAt,
      });
    }

    if (!usageIdSet.has(usageId)) {
      usageIdSet.add(usageId);
      existingUsageRefs.push({
        id: usageId,
        workspaceId: doc.workspaceId,
        assetId,
        assetVersionId: verId,
        sourceModule: 'hrm',
        sourceEntityType: 'employee_document',
        sourceEntityId: doc.id,
        sourceEntityTitle: docTitle,
        usageType: doc.category,
        createdAt: docUploadedAt,
      });
    }
  }

  // 2. Idempotently catalog Competition Entry & Challenge Evidence attachment refs
  for (const entry of rawRepo.competitionEntries ?? []) {
    for (const att of entry.attachments ?? []) {
      const assetId = `mig-dam-comp-${att.id}`;
      const verId = `mig-damv-comp-${att.id}`;
      const usageId = `mig-damu-comp-${entry.id}-${att.id}`;

      if (!assetIdSet.has(assetId)) {
        assetIdSet.add(assetId);
        catalogedCount += 1;
        existingAssets.push({
          id: assetId,
          workspaceId: entry.workspaceId,
          assetCode: `CMP-${att.id.slice(-4).toUpperCase()}`,
          title: att.fileName,
          description: `فراداده پیوست اثر مسابقه‌ای «${entry.title}» (مالکیت اثر در ماژول مسابقات باقی می‌ماند).`,
          assetType: inferAssetTypeFromMimeOrName(att.mimeType, att.fileName),
          mimeType: att.mimeType || null,
          fileExtension: getExtension(att.fileName),
          fileSizeBytes: typeof att.sizeKb === 'number' ? att.sizeKb * 1024 : null,
          dimensionsLabel: null,
          durationSeconds: null,
          language: 'fa',
          creatorAttribution: 'ماژول مسابقات',
          sourceLabel: 'مهاجرت خودکار v13',
          keywords: ['مسابقه', 'پیوست اثر'],
          metadataProvenance: 'imported',
          currentVersionId: verId,
          ownerUserId: 'usr-1001',
          ownerName: 'سیستم مسابقات',
          folderId: null,
          categoryId: null,
          status: 'approved',
          visibility: 'workspace',
          storageProviderType: 'legacy_workspace_ref',
          storageReference: att.referenceUrl || null,
          availabilityStatus: 'metadata_only',
          isFavorite: false,
          relatedProjectId: null,
          relatedCampaignId: null,
          createdAt: att.uploadedAt || '2026-11-12',
          updatedAt: att.uploadedAt || '2026-11-12',
          archivedAt: null,
        });
      }

      if (!versionIdSet.has(verId)) {
        versionIdSet.add(verId);
        existingVersions.push({
          id: verId,
          workspaceId: entry.workspaceId,
          assetId,
          versionNumber: 1,
          storageProviderType: 'legacy_workspace_ref',
          storageReference: att.referenceUrl || null,
          originalFilename: att.fileName,
          mimeType: att.mimeType || 'application/octet-stream',
          fileSizeBytes: typeof att.sizeKb === 'number' ? att.sizeKb * 1024 : null,
          checksum: null,
          availabilityStatus: 'metadata_only',
          changeSummary: 'فهرست‌برداری خودکار پیوست اثر مسابقه‌ای',
          createdByUserId: 'usr-1001',
          createdByName: 'مهاجرت v13',
          createdAt: att.uploadedAt || '2026-11-12',
        });
      }

      if (!usageIdSet.has(usageId)) {
        usageIdSet.add(usageId);
        existingUsageRefs.push({
          id: usageId,
          workspaceId: entry.workspaceId,
          assetId,
          assetVersionId: verId,
          sourceModule: 'competitions',
          sourceEntityType: 'competition_entry',
          sourceEntityId: entry.id,
          sourceEntityTitle: entry.title,
          usageType: 'entry_attachment',
          createdAt: att.uploadedAt || '2026-11-12',
        });
      }
    }
  }

  for (const cev of rawRepo.challengeEvidences ?? []) {
    if (!cev.attachment) continue;
    const att = cev.attachment;
    const assetId = `mig-dam-chal-${att.id}`;
    const verId = `mig-damv-chal-${att.id}`;
    const usageId = `mig-damu-chal-${cev.id}-${att.id}`;

    if (!assetIdSet.has(assetId)) {
      assetIdSet.add(assetId);
      catalogedCount += 1;
      existingAssets.push({
        id: assetId,
        workspaceId: cev.workspaceId,
        assetCode: `CHL-${att.id.slice(-4).toUpperCase()}`,
        title: att.fileName,
        description: `فراداده مدرک چالش «${cev.summary}» (مالکیت مدرک در ماژول چالش‌ها باقی می‌ماند).`,
        assetType: inferAssetTypeFromMimeOrName(att.mimeType, att.fileName),
        mimeType: att.mimeType || null,
        fileExtension: getExtension(att.fileName),
        fileSizeBytes: typeof att.sizeKb === 'number' ? att.sizeKb * 1024 : null,
        dimensionsLabel: null,
        durationSeconds: null,
        language: 'fa',
        creatorAttribution: 'ماژول چالش‌ها',
        sourceLabel: 'مهاجرت خودکار v13',
        keywords: ['چالش', 'مدرک'],
        metadataProvenance: 'imported',
        currentVersionId: verId,
        ownerUserId: 'usr-1001',
        ownerName: 'سیستم چالش‌ها',
        folderId: null,
        categoryId: null,
        status: 'approved',
        visibility: 'workspace',
        storageProviderType: 'legacy_workspace_ref',
        storageReference: att.referenceUrl || null,
        availabilityStatus: 'metadata_only',
        isFavorite: false,
        relatedProjectId: null,
        relatedCampaignId: null,
        createdAt: att.uploadedAt || cev.submittedAt || '2026-11-18',
        updatedAt: att.uploadedAt || cev.submittedAt || '2026-11-18',
        archivedAt: null,
      });
    }

    if (!versionIdSet.has(verId)) {
      versionIdSet.add(verId);
      existingVersions.push({
        id: verId,
        workspaceId: cev.workspaceId,
        assetId,
        versionNumber: 1,
        storageProviderType: 'legacy_workspace_ref',
        storageReference: att.referenceUrl || null,
        originalFilename: att.fileName,
        mimeType: att.mimeType || 'application/octet-stream',
        fileSizeBytes: typeof att.sizeKb === 'number' ? att.sizeKb * 1024 : null,
        checksum: null,
        availabilityStatus: 'metadata_only',
        changeSummary: 'فهرست‌برداری خودکار مدرک چالش',
        createdByUserId: 'usr-1001',
        createdByName: 'مهاجرت v13',
        createdAt: att.uploadedAt || cev.submittedAt || '2026-11-18',
      });
    }

    if (!usageIdSet.has(usageId)) {
      usageIdSet.add(usageId);
      existingUsageRefs.push({
        id: usageId,
        workspaceId: cev.workspaceId,
        assetId,
        assetVersionId: verId,
        sourceModule: 'challenges',
        sourceEntityType: 'challenge_evidence',
        sourceEntityId: cev.id,
        sourceEntityTitle: cev.summary,
        usageType: 'evidence_attachment',
        createdAt: att.uploadedAt || cev.submittedAt || '2026-11-18',
      });
    }
  }

  const prevHistory = Array.isArray(rawRepo.koMigrationHistory) ? rawRepo.koMigrationHistory : [];
  const alreadyRecordedV13 = prevHistory.some((h) => h.toVersion === KNOWLEDGE_OPS_CURRENT_SCHEMA_VERSION);
  const nextHistory: KnowledgeOpsMigrationRecord[] = alreadyRecordedV13
    ? prevHistory
    : [
        ...prevHistory,
        {
          fromVersion: prevVersion,
          toVersion: KNOWLEDGE_OPS_CURRENT_SCHEMA_VERSION,
          migratedAt: new Date().toISOString(),
          preservedRecordsCount:
            (rawRepo.koNotes?.length ?? 0) +
            (rawRepo.koAssets?.length ?? 0) +
            (rawRepo.koContentItems?.length ?? 0),
          catalogedLegacyAssetRefsCount: catalogedCount,
          notes: [
            `ارتقای غیرمخرب مخزن از نسخه ${prevVersion} به نسخه ${KNOWLEDGE_OPS_CURRENT_SCHEMA_VERSION} برای سامانه‌های Notes، DAM و Content 2.0.`,
            `تعداد ${catalogedCount} ارجاع فایلی موجود در ماژول‌های HRM، مسابقات و چالش‌ها به‌صورت فقط‌فراداده و بدون تکثیر در DAM ثبت شد.`,
          ],
        },
      ];

  return {
    ...rawRepo,
    schemaVersion: effectiveTargetVersion,

    // Notes
    koNotebooks: pickArr(rawRepo.koNotebooks, defaults.koNotebooks),
    koNotes: pickArr(rawRepo.koNotes, defaults.koNotes),
    koNoteRevisions: pickArr(rawRepo.koNoteRevisions, defaults.koNoteRevisions),
    koNoteCollections: pickArr(rawRepo.koNoteCollections, defaults.koNoteCollections),
    koNoteCollectionMemberships: pickArr(
      rawRepo.koNoteCollectionMemberships,
      defaults.koNoteCollectionMemberships
    ),
    koNoteCategories: pickArr(rawRepo.koNoteCategories, defaults.koNoteCategories),
    koNoteTags: pickArr(rawRepo.koNoteTags, defaults.koNoteTags),
    koNoteTagAssignments: pickArr(rawRepo.koNoteTagAssignments, defaults.koNoteTagAssignments),
    koNoteLinks: pickArr(rawRepo.koNoteLinks, defaults.koNoteLinks),
    koNoteComments: pickArr(rawRepo.koNoteComments, defaults.koNoteComments),
    koNoteShares: pickArr(rawRepo.koNoteShares, defaults.koNoteShares),
    koNoteTemplates: pickArr(rawRepo.koNoteTemplates, defaults.koNoteTemplates),
    koNoteReviews: pickArr(rawRepo.koNoteReviews, defaults.koNoteReviews),
    koNoteSavedFilters: pickArr(rawRepo.koNoteSavedFilters, defaults.koNoteSavedFilters),
    koNoteAuditEvents: pickArr(rawRepo.koNoteAuditEvents, defaults.koNoteAuditEvents),

    // DAM
    koAssetFolders: pickArr(rawRepo.koAssetFolders, defaults.koAssetFolders),
    koAssets: existingAssets,
    koAssetVersions: existingVersions,
    koAssetCategories: pickArr(rawRepo.koAssetCategories, defaults.koAssetCategories),
    koAssetCollections: pickArr(rawRepo.koAssetCollections, defaults.koAssetCollections),
    koAssetCollectionMemberships: pickArr(
      rawRepo.koAssetCollectionMemberships,
      defaults.koAssetCollectionMemberships
    ),
    koAssetMetadataDefinitions: pickArr(
      rawRepo.koAssetMetadataDefinitions,
      defaults.koAssetMetadataDefinitions
    ),
    koAssetMetadataValues: pickArr(rawRepo.koAssetMetadataValues, defaults.koAssetMetadataValues),
    koAssetTags: pickArr(rawRepo.koAssetTags, defaults.koAssetTags),
    koAssetTagAssignments: pickArr(rawRepo.koAssetTagAssignments, defaults.koAssetTagAssignments),
    koAssetRights: pickArr(rawRepo.koAssetRights, defaults.koAssetRights),
    koAssetReviews: pickArr(rawRepo.koAssetReviews, defaults.koAssetReviews),
    koAssetUsageRefs: existingUsageRefs,
    koAssetSavedSearches: pickArr(rawRepo.koAssetSavedSearches, defaults.koAssetSavedSearches),
    koAssetAuditEvents: pickArr(rawRepo.koAssetAuditEvents, defaults.koAssetAuditEvents),

    // Content Operations
    koContentTypes: pickArr(rawRepo.koContentTypes, defaults.koContentTypes),
    koContentCategories: pickArr(rawRepo.koContentCategories, defaults.koContentCategories),
    koContentIdeas: pickArr(rawRepo.koContentIdeas, defaults.koContentIdeas),
    koContentItems: pickArr(rawRepo.koContentItems, defaults.koContentItems),
    koContentBriefs: pickArr(rawRepo.koContentBriefs, defaults.koContentBriefs),
    koContentRevisions: pickArr(rawRepo.koContentRevisions, defaults.koContentRevisions),
    koContentVariants: pickArr(rawRepo.koContentVariants, defaults.koContentVariants),
    koContentAssignments: pickArr(rawRepo.koContentAssignments, defaults.koContentAssignments),
    koContentReviews: pickArr(rawRepo.koContentReviews, defaults.koContentReviews),
    koContentChecklists: pickArr(rawRepo.koContentChecklists, defaults.koContentChecklists),
    koContentChannels: pickArr(rawRepo.koContentChannels, defaults.koContentChannels),
    koContentPublicationPlans: pickArr(
      rawRepo.koContentPublicationPlans,
      defaults.koContentPublicationPlans
    ),
    koContentPublications: pickArr(rawRepo.koContentPublications, defaults.koContentPublications),
    koContentAssetLinks: pickArr(rawRepo.koContentAssetLinks, defaults.koContentAssetLinks),
    koContentMetrics: pickArr(rawRepo.koContentMetrics, defaults.koContentMetrics),
    koContentTemplates: pickArr(rawRepo.koContentTemplates, defaults.koContentTemplates),
    koContentAuditEvents: pickArr(rawRepo.koContentAuditEvents, defaults.koContentAuditEvents),

    // Settings & History
    koSettingsByWorkspace: {
      ...defaults.koSettingsByWorkspace,
      ...(rawRepo.koSettingsByWorkspace ?? {}),
    },
    koMigrationHistory: nextHistory,
  };
}
