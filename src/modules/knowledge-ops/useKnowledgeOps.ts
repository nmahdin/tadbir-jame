import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTadbir } from '../../core/context/TadbirContext';
import { useEngagement } from '../engagement/EngagementContext';
import type { PmTask } from '../projects/types';
import type { WorkflowActionInboxItem } from '../workflows/types';
import {
  applyBoundedRevisionRetention,
  buildRestoredNoteRevision,
  canAccessAsset,
  canAccessContentItem,
  canAccessNote,
  canDestructivelyDeleteAsset,
  canEditNote,
  cloneStructuredDocumentFresh,
  computeContentReport,
  computeDamReport,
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
  isSafeReferenceUrl,
  normalizeTagKey,
  resolveHonestPublicationStatus,
  sanitizePlainText,
  searchAuthorizedKnowledgeOps,
  validateNoteLinkCreation,
  wouldCreateAssetFolderCycle,
  wouldCreateNotebookCycle,
} from './engine';
import type {
  AssetAvailabilityStatus,
  AssetAuditEvent,
  AssetCollection,
  AssetFolder,
  AssetLicenseType,
  AssetLifecycleStatus,
  AssetMetadataDefinition,
  AssetReview,
  AssetRightsRecord,
  AssetSmartCollectionCriteria,
  AssetStorageProviderType,
  AssetTag,
  AssetUsageReference,
  AssetUsageSourceModule,
  AssetVersion,
  AssetVisibility,
  ContentAssetLink,
  ContentAssetUsageRole,
  ContentAssignment,
  ContentAssignmentRole,
  ContentAuditEvent,
  ContentBrief,
  ContentChannel,
  ContentChannelType,
  ContentEditorialChecklist,
  ContentEditorialStatus,
  ContentIdea,
  ContentIdeaStatus,
  ContentItem,
  ContentMetricRecord,
  ContentMetricSourceType,
  ContentMetricType,
  ContentPriority,
  ContentPublication,
  ContentPublicationAggregateStatus,
  ContentPublicationMode,
  ContentPublicationPlan,
  ContentReview,
  ContentRevision,
  ContentTemplate,
  ContentVariant,
  ContentVariantType,
  DigitalAsset,
  DigitalAssetType,
  KnowledgeOpsSettings,
  Note,
  NoteAuditEvent,
  NoteCollection,
  NoteComment,
  NoteLink,
  NoteLinkRelationshipType,
  NoteReview,
  NoteRevision,
  NoteSavedFilter,
  NoteShare,
  NoteShareRole,
  NoteStatus,
  NoteTag,
  NoteTemplate,
  NoteType,
  NoteVisibility,
  Notebook,
  PublicationPlanStatus,
  StructuredDocument,
} from './types';

export interface KoOutcome {
  ok: boolean;
  message: string;
  id?: string;
}

export interface KoDemoViewer {
  userId: string;
  name: string;
  roleLabel: string;
  isAdminOrManager: boolean;
}

export const KO_DEMO_VIEWERS: KoDemoViewer[] = [
  {
    userId: 'usr-1001',
    name: 'سارا رضایی',
    roleLabel: 'مالک / مدیر فضای کاری',
    isAdminOrManager: true,
  },
  {
    userId: 'usr-2002',
    name: 'امیرحسین کاظمی',
    roleLabel: 'همکار / سردبیر تحریریه',
    isAdminOrManager: true,
  },
  {
    userId: 'usr-3003',
    name: 'نیلوفر شریفی',
    roleLabel: 'عضو عادی (بدون دسترسی محرمانه)',
    isAdminOrManager: false,
  },
];

const KO_VIEWER_STORAGE_KEY = 'tadbir_ko_demo_viewer_v1';
const KO_AUTOSAVE_PREFIX = 'tadbir_ko_autosave_note_v1::';

// Ephemeral in-memory map for browser-session temporary Blob URLs (never serialized to localStorage!)
const sessionBlobUrlRegistry = new Map<string, { objectUrl: string; fileName: string; mimeType: string }>();

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function loadDemoViewerId(): string {
  try {
    const raw = window.localStorage.getItem(KO_VIEWER_STORAGE_KEY);
    if (raw && KO_DEMO_VIEWERS.some((v) => v.userId === raw)) return raw;
  } catch {
    // ignore
  }
  return 'usr-1001';
}

export function getSessionBlobPreview(assetId: string, versionId?: string | null) {
  if (versionId && sessionBlobUrlRegistry.has(versionId)) {
    return sessionBlobUrlRegistry.get(versionId) ?? null;
  }
  return sessionBlobUrlRegistry.get(assetId) ?? null;
}

export interface NoteAutosaveDraft {
  noteId: string;
  baseRevisionId: string;
  title: string;
  document: StructuredDocument;
  savedAt: string;
}

export function loadNoteAutosaveDraft(noteId: string): NoteAutosaveDraft | null {
  try {
    const raw = window.localStorage.getItem(`${KO_AUTOSAVE_PREFIX}${noteId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NoteAutosaveDraft;
    if (parsed && parsed.noteId === noteId && parsed.document?.format === 'tadbir_blocks_v1') {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveNoteAutosaveDraft(draft: NoteAutosaveDraft): void {
  try {
    window.localStorage.setItem(`${KO_AUTOSAVE_PREFIX}${draft.noteId}`, JSON.stringify(draft));
  } catch {
    // ignore storage quota
  }
}

export function clearNoteAutosaveDraft(noteId: string): void {
  try {
    window.localStorage.removeItem(`${KO_AUTOSAVE_PREFIX}${noteId}`);
  } catch {
    // ignore
  }
}

function deriveAggregatePublicationStatus(
  itemId: string,
  plans: ContentPublicationPlan[],
  publications: ContentPublication[]
): ContentPublicationAggregateStatus {
  const itemPubs = publications.filter((p) => p.contentItemId === itemId);
  const itemPlans = plans.filter((p) => p.contentItemId === itemId && p.status !== 'cancelled');
  const activePubs = itemPubs.filter(
    (p) =>
      p.status === 'simulated_published' ||
      p.status === 'externally_reported_published' ||
      p.status === 'verified_published'
  );
  if (activePubs.length > 0) {
    const hasPendingPlan = itemPlans.some((pl) => pl.status === 'planned' || pl.status === 'ready');
    if (hasPendingPlan) return 'partially_published';
    if (activePubs.some((p) => p.status === 'externally_reported_published' || p.status === 'verified_published')) {
      return 'published_external_confirmed';
    }
    return 'published_simulated';
  }
  if (itemPubs.some((p) => p.status === 'withdrawn')) return 'withdrawn';
  if (itemPlans.some((pl) => pl.status === 'planned' || pl.status === 'ready')) return 'scheduled';
  return 'not_scheduled';
}

export function useKnowledgeOps() {
  const { activeWorkspaceId } = useTadbir();
  const { repo, updateRepo } = useEngagement();

  const [viewerUserId, setViewerUserIdState] = useState<string>(loadDemoViewerId);
  const [, setBlobTick] = useState(0);

  const setDemoViewerUserId = useCallback((userId: string) => {
    setViewerUserIdState(userId);
    try {
      window.localStorage.setItem(KO_VIEWER_STORAGE_KEY, userId);
      window.dispatchEvent(new CustomEvent('tadbir_ko_viewer_changed', { detail: userId }));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const handler = (ev: Event) => {
      const next = (ev as CustomEvent<string>).detail;
      if (next && KO_DEMO_VIEWERS.some((v) => v.userId === next)) {
        setViewerUserIdState(next);
      }
    };
    window.addEventListener('tadbir_ko_viewer_changed', handler);
    return () => window.removeEventListener('tadbir_ko_viewer_changed', handler);
  }, []);

  const currentViewer = useMemo(
    () => KO_DEMO_VIEWERS.find((v) => v.userId === viewerUserId) ?? KO_DEMO_VIEWERS[0],
    [viewerUserId]
  );

  const actorUserId = currentViewer.userId;
  const actorName = currentViewer.name;
  const viewerIsAdminOrManager = currentViewer.isAdminOrManager;

  const settings: KnowledgeOpsSettings = useMemo(() => {
    const map = repo.koSettingsByWorkspace ?? {};
    return (
      map[activeWorkspaceId] ?? {
        workspaceId: activeWorkspaceId,
        noteRevisionRetentionLimit: 25,
        requireNoteReviewBeforeInternalApprove: false,
        requireRightsCheckBeforePublish: true,
        allowSimulatedPublications: true,
        defaultTimezone: 'Asia/Tehran',
        demoReferenceDate: '2026-11-28',
      }
    );
  }, [repo.koSettingsByWorkspace, activeWorkspaceId]);

  const nowDate = settings.demoReferenceDate || '2026-11-28';

  /* ==================== WORKSPACE-SCOPED & AUTHORIZED COLLECTIONS ==================== */

  // Notes
  const allWsNotebooks = useMemo(
    () => (repo.koNotebooks ?? []).filter((n) => n.workspaceId === activeWorkspaceId),
    [repo.koNotebooks, activeWorkspaceId]
  );
  const notebooks = useMemo(
    () =>
      allWsNotebooks.filter(
        (nb) => nb.ownerUserId === actorUserId || nb.visibility !== 'private'
      ),
    [allWsNotebooks, actorUserId]
  );

  const allWsNoteShares = useMemo(
    () => (repo.koNoteShares ?? []).filter((s) => s.workspaceId === activeWorkspaceId),
    [repo.koNoteShares, activeWorkspaceId]
  );

  const allWsNotes = useMemo(
    () => (repo.koNotes ?? []).filter((n) => n.workspaceId === activeWorkspaceId),
    [repo.koNotes, activeWorkspaceId]
  );

  const notes = useMemo(
    () =>
      allWsNotes.filter((n) =>
        canAccessNote({
          note: n,
          shares: allWsNoteShares,
          viewerUserId: actorUserId,
          workspaceId: activeWorkspaceId,
        })
      ),
    [allWsNotes, allWsNoteShares, actorUserId, activeWorkspaceId]
  );

  const visibleNoteIds = useMemo(() => new Set(notes.map((n) => n.id)), [notes]);

  const noteRevisions = useMemo(
    () =>
      (repo.koNoteRevisions ?? []).filter(
        (r) => r.workspaceId === activeWorkspaceId && visibleNoteIds.has(r.noteId)
      ),
    [repo.koNoteRevisions, activeWorkspaceId, visibleNoteIds]
  );

  const noteCollections = useMemo(
    () => (repo.koNoteCollections ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.koNoteCollections, activeWorkspaceId]
  );
  const noteCollectionMemberships = useMemo(
    () =>
      (repo.koNoteCollectionMemberships ?? []).filter(
        (m) => m.workspaceId === activeWorkspaceId && visibleNoteIds.has(m.noteId)
      ),
    [repo.koNoteCollectionMemberships, activeWorkspaceId, visibleNoteIds]
  );
  const noteCategories = useMemo(
    () => (repo.koNoteCategories ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.koNoteCategories, activeWorkspaceId]
  );
  const noteTags = useMemo(
    () =>
      (repo.koNoteTags ?? []).filter(
        (t) => t.workspaceId === activeWorkspaceId && (t.scope === 'workspace' || t.ownerUserId === actorUserId)
      ),
    [repo.koNoteTags, activeWorkspaceId, actorUserId]
  );
  const noteTagAssignments = useMemo(
    () =>
      (repo.koNoteTagAssignments ?? []).filter(
        (a) => a.workspaceId === activeWorkspaceId && visibleNoteIds.has(a.noteId)
      ),
    [repo.koNoteTagAssignments, activeWorkspaceId, visibleNoteIds]
  );
  const noteLinks = useMemo(
    () =>
      (repo.koNoteLinks ?? []).filter(
        (l) =>
          l.workspaceId === activeWorkspaceId &&
          visibleNoteIds.has(l.sourceNoteId) &&
          visibleNoteIds.has(l.targetNoteId)
      ),
    [repo.koNoteLinks, activeWorkspaceId, visibleNoteIds]
  );
  const noteComments = useMemo(
    () =>
      (repo.koNoteComments ?? []).filter(
        (c) => c.workspaceId === activeWorkspaceId && visibleNoteIds.has(c.noteId)
      ),
    [repo.koNoteComments, activeWorkspaceId, visibleNoteIds]
  );
  const noteTemplates = useMemo(
    () => (repo.koNoteTemplates ?? []).filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.koNoteTemplates, activeWorkspaceId]
  );
  const noteReviews = useMemo(
    () =>
      (repo.koNoteReviews ?? []).filter(
        (r) => r.workspaceId === activeWorkspaceId && visibleNoteIds.has(r.noteId)
      ),
    [repo.koNoteReviews, activeWorkspaceId, visibleNoteIds]
  );
  const noteSavedFilters = useMemo(
    () =>
      (repo.koNoteSavedFilters ?? []).filter(
        (f) => f.workspaceId === activeWorkspaceId && f.ownerUserId === actorUserId
      ),
    [repo.koNoteSavedFilters, activeWorkspaceId, actorUserId]
  );
  const noteAuditEvents = useMemo(
    () =>
      (repo.koNoteAuditEvents ?? [])
        .filter((e) => e.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [repo.koNoteAuditEvents, activeWorkspaceId]
  );

  // DAM
  const assetFolders = useMemo(
    () => (repo.koAssetFolders ?? []).filter((f) => f.workspaceId === activeWorkspaceId),
    [repo.koAssetFolders, activeWorkspaceId]
  );
  const assets = useMemo(
    () =>
      (repo.koAssets ?? []).filter((a) =>
        canAccessAsset({
          asset: a,
          viewerUserId: actorUserId,
          viewerIsAdminOrManager,
          workspaceId: activeWorkspaceId,
        })
      ),
    [repo.koAssets, actorUserId, viewerIsAdminOrManager, activeWorkspaceId]
  );
  const visibleAssetIds = useMemo(() => new Set(assets.map((a) => a.id)), [assets]);

  const assetVersions = useMemo(
    () =>
      (repo.koAssetVersions ?? []).filter(
        (v) => v.workspaceId === activeWorkspaceId && visibleAssetIds.has(v.assetId)
      ),
    [repo.koAssetVersions, activeWorkspaceId, visibleAssetIds]
  );
  const assetCategories = useMemo(
    () => (repo.koAssetCategories ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.koAssetCategories, activeWorkspaceId]
  );
  const assetCollections = useMemo(
    () => (repo.koAssetCollections ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.koAssetCollections, activeWorkspaceId]
  );
  const assetCollectionMemberships = useMemo(
    () =>
      (repo.koAssetCollectionMemberships ?? []).filter(
        (m) => m.workspaceId === activeWorkspaceId && visibleAssetIds.has(m.assetId)
      ),
    [repo.koAssetCollectionMemberships, activeWorkspaceId, visibleAssetIds]
  );
  const assetMetadataDefinitions = useMemo(
    () => (repo.koAssetMetadataDefinitions ?? []).filter((d) => d.workspaceId === activeWorkspaceId),
    [repo.koAssetMetadataDefinitions, activeWorkspaceId]
  );
  const assetMetadataValues = useMemo(
    () =>
      (repo.koAssetMetadataValues ?? []).filter(
        (v) => v.workspaceId === activeWorkspaceId && visibleAssetIds.has(v.assetId)
      ),
    [repo.koAssetMetadataValues, activeWorkspaceId, visibleAssetIds]
  );
  const assetTags = useMemo(
    () => (repo.koAssetTags ?? []).filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.koAssetTags, activeWorkspaceId]
  );
  const assetTagAssignments = useMemo(
    () =>
      (repo.koAssetTagAssignments ?? []).filter(
        (a) => a.workspaceId === activeWorkspaceId && visibleAssetIds.has(a.assetId)
      ),
    [repo.koAssetTagAssignments, activeWorkspaceId, visibleAssetIds]
  );
  const assetRights = useMemo(
    () =>
      (repo.koAssetRights ?? []).filter(
        (r) => r.workspaceId === activeWorkspaceId && visibleAssetIds.has(r.assetId)
      ),
    [repo.koAssetRights, activeWorkspaceId, visibleAssetIds]
  );
  const assetReviews = useMemo(
    () =>
      (repo.koAssetReviews ?? []).filter(
        (r) => r.workspaceId === activeWorkspaceId && visibleAssetIds.has(r.assetId)
      ),
    [repo.koAssetReviews, activeWorkspaceId, visibleAssetIds]
  );
  const assetUsageRefs = useMemo(
    () =>
      (repo.koAssetUsageRefs ?? []).filter(
        (u) => u.workspaceId === activeWorkspaceId && visibleAssetIds.has(u.assetId)
      ),
    [repo.koAssetUsageRefs, activeWorkspaceId, visibleAssetIds]
  );
  const assetAuditEvents = useMemo(
    () =>
      (repo.koAssetAuditEvents ?? [])
        .filter((e) => e.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [repo.koAssetAuditEvents, activeWorkspaceId]
  );

  // Content Operations
  const contentTypes = useMemo(
    () => (repo.koContentTypes ?? []).filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.koContentTypes, activeWorkspaceId]
  );
  const contentCategories = useMemo(
    () => (repo.koContentCategories ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.koContentCategories, activeWorkspaceId]
  );
  const contentIdeas = useMemo(
    () => (repo.koContentIdeas ?? []).filter((i) => i.workspaceId === activeWorkspaceId),
    [repo.koContentIdeas, activeWorkspaceId]
  );
  const contentAssignments = useMemo(
    () => (repo.koContentAssignments ?? []).filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.koContentAssignments, activeWorkspaceId]
  );
  const contentItems = useMemo(
    () =>
      (repo.koContentItems ?? []).filter((item) =>
        canAccessContentItem({
          item,
          assignments: contentAssignments,
          viewerUserId: actorUserId,
          viewerIsEditorOrAdmin: viewerIsAdminOrManager,
          workspaceId: activeWorkspaceId,
        })
      ),
    [repo.koContentItems, contentAssignments, actorUserId, viewerIsAdminOrManager, activeWorkspaceId]
  );
  const visibleContentIds = useMemo(() => new Set(contentItems.map((c) => c.id)), [contentItems]);

  const contentBriefs = useMemo(
    () =>
      (repo.koContentBriefs ?? []).filter(
        (b) => b.workspaceId === activeWorkspaceId && visibleContentIds.has(b.contentItemId)
      ),
    [repo.koContentBriefs, activeWorkspaceId, visibleContentIds]
  );
  const contentRevisions = useMemo(
    () =>
      (repo.koContentRevisions ?? []).filter(
        (r) => r.workspaceId === activeWorkspaceId && visibleContentIds.has(r.contentItemId)
      ),
    [repo.koContentRevisions, activeWorkspaceId, visibleContentIds]
  );
  const contentVariants = useMemo(
    () =>
      (repo.koContentVariants ?? []).filter(
        (v) => v.workspaceId === activeWorkspaceId && visibleContentIds.has(v.contentItemId)
      ),
    [repo.koContentVariants, activeWorkspaceId, visibleContentIds]
  );
  const contentReviews = useMemo(
    () =>
      (repo.koContentReviews ?? []).filter(
        (r) => r.workspaceId === activeWorkspaceId && visibleContentIds.has(r.contentItemId)
      ),
    [repo.koContentReviews, activeWorkspaceId, visibleContentIds]
  );
  const contentChecklists = useMemo(
    () =>
      (repo.koContentChecklists ?? []).filter(
        (c) => c.workspaceId === activeWorkspaceId && visibleContentIds.has(c.contentItemId)
      ),
    [repo.koContentChecklists, activeWorkspaceId, visibleContentIds]
  );
  const contentChannels = useMemo(
    () => (repo.koContentChannels ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.koContentChannels, activeWorkspaceId]
  );
  const contentPublicationPlans = useMemo(
    () =>
      (repo.koContentPublicationPlans ?? []).filter(
        (p) => p.workspaceId === activeWorkspaceId && visibleContentIds.has(p.contentItemId)
      ),
    [repo.koContentPublicationPlans, activeWorkspaceId, visibleContentIds]
  );
  const contentPublications = useMemo(
    () =>
      (repo.koContentPublications ?? []).filter(
        (p) => p.workspaceId === activeWorkspaceId && visibleContentIds.has(p.contentItemId)
      ),
    [repo.koContentPublications, activeWorkspaceId, visibleContentIds]
  );
  const contentAssetLinks = useMemo(
    () =>
      (repo.koContentAssetLinks ?? []).filter(
        (l) => l.workspaceId === activeWorkspaceId && visibleContentIds.has(l.contentItemId)
      ),
    [repo.koContentAssetLinks, activeWorkspaceId, visibleContentIds]
  );
  const contentMetrics = useMemo(
    () => (repo.koContentMetrics ?? []).filter((m) => m.workspaceId === activeWorkspaceId),
    [repo.koContentMetrics, activeWorkspaceId]
  );
  const contentTemplates = useMemo(
    () => (repo.koContentTemplates ?? []).filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.koContentTemplates, activeWorkspaceId]
  );
  const contentAuditEvents = useMemo(
    () =>
      (repo.koContentAuditEvents ?? [])
        .filter((e) => e.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [repo.koContentAuditEvents, activeWorkspaceId]
  );

  // Cross-module context lists (Campaigns, Projects, Events, Meetings)
  const workspaceCampaigns = useMemo(
    () => (repo.campaigns ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.campaigns, activeWorkspaceId]
  );
  const workspaceProjects = useMemo(
    () => (repo.pmProjects ?? []).filter((p) => p.workspaceId === activeWorkspaceId),
    [repo.pmProjects, activeWorkspaceId]
  );
  const workspaceEvents = useMemo(
    () => (repo.events ?? []).filter((e) => e.workspaceId === activeWorkspaceId),
    [repo.events, activeWorkspaceId]
  );
  const workspaceMeetings = useMemo(
    () => (repo.mtgMeetings ?? []).filter((m) => m.workspaceId === activeWorkspaceId),
    [repo.mtgMeetings, activeWorkspaceId]
  );

  /* ==================== DERIVED REPORTS & ANALYTICS ==================== */

  const notesReport = useMemo(
    () =>
      computeNotesReport({
        visibleNotes: notes,
        notebooks,
        categories: noteCategories,
        links: noteLinks,
        revisions: noteRevisions,
      }),
    [notes, notebooks, noteCategories, noteLinks, noteRevisions]
  );

  const orphanNotes = useMemo(() => findOrphanNotes(notes, noteLinks), [notes, noteLinks]);

  const damReport = useMemo(
    () =>
      computeDamReport({
        assets,
        versions: assetVersions,
        rights: assetRights,
        usageRefs: assetUsageRefs,
        nowDate,
      }),
    [assets, assetVersions, assetRights, assetUsageRefs, nowDate]
  );

  const duplicateAssetCandidates = useMemo(
    () => detectAssetDuplicateCandidates(assets, assetVersions),
    [assets, assetVersions]
  );

  const contentReport = useMemo(
    () =>
      computeContentReport({
        ideas: contentIdeas,
        items: contentItems,
        revisions: contentRevisions,
        plans: contentPublicationPlans,
        publications: contentPublications,
        channels: contentChannels,
        metrics: contentMetrics,
        nowDate,
      }),
    [
      contentIdeas,
      contentItems,
      contentRevisions,
      contentPublicationPlans,
      contentPublications,
      contentChannels,
      contentMetrics,
      nowDate,
    ]
  );

  /* ==================== AUDIT HELPERS ==================== */

  const addNoteAudit = (
    prev: NoteAuditEvent[],
    entityType: NoteAuditEvent['entityType'],
    entityId: string,
    action: string,
    summary: string
  ): NoteAuditEvent[] => [
    {
      id: makeId('naud'),
      workspaceId: activeWorkspaceId,
      domain: 'notes',
      entityType,
      entityId,
      actorUserId,
      actorName,
      action,
      summary,
      timestamp: nowIso(),
    },
    ...prev,
  ];

  const addAssetAudit = (
    prev: AssetAuditEvent[],
    entityType: AssetAuditEvent['entityType'],
    entityId: string,
    action: string,
    summary: string
  ): AssetAuditEvent[] => [
    {
      id: makeId('aaud'),
      workspaceId: activeWorkspaceId,
      domain: 'dam',
      entityType,
      entityId,
      actorUserId,
      actorName,
      action,
      summary,
      timestamp: nowIso(),
    },
    ...prev,
  ];

  const addContentAudit = (
    prev: ContentAuditEvent[],
    entityType: ContentAuditEvent['entityType'],
    entityId: string,
    action: string,
    summary: string
  ): ContentAuditEvent[] => [
    {
      id: makeId('caud'),
      workspaceId: activeWorkspaceId,
      domain: 'content',
      entityType,
      entityId,
      actorUserId,
      actorName,
      action,
      summary,
      timestamp: nowIso(),
    },
    ...prev,
  ];

  /* ==================== SETTINGS & UNIFIED SEARCH ==================== */

  const updateSettings = useCallback(
    (patch: Partial<KnowledgeOpsSettings>): KoOutcome => {
      updateRepo((prev) => ({
        ...prev,
        koSettingsByWorkspace: {
          ...(prev.koSettingsByWorkspace ?? {}),
          [activeWorkspaceId]: {
            ...settings,
            ...patch,
            workspaceId: activeWorkspaceId,
          },
        },
      }));
      return { ok: true, message: 'تنظیمات ماژول دانش و محتوا ذخیره شد.' };
    },
    [activeWorkspaceId, settings, updateRepo]
  );

  const searchAllAuthorized = useCallback(
    (query: string) =>
      searchAuthorizedKnowledgeOps({
        query,
        workspaceId: activeWorkspaceId,
        viewerUserId: actorUserId,
        viewerIsAdminOrEditor: viewerIsAdminOrManager,
        notes: allWsNotes,
        noteRevisions: repo.koNoteRevisions ?? [],
        noteShares: allWsNoteShares,
        assets: repo.koAssets ?? [],
        contentItems: repo.koContentItems ?? [],
        contentAssignments,
      }),
    [
      activeWorkspaceId,
      actorUserId,
      viewerIsAdminOrManager,
      allWsNotes,
      repo.koNoteRevisions,
      allWsNoteShares,
      repo.koAssets,
      repo.koContentItems,
      contentAssignments,
    ]
  );

  /* ==================== PART I: NOTES MUTATIONS ==================== */

  const createNote = useCallback(
    (input: {
      title: string;
      noteType: NoteType;
      visibility: NoteVisibility;
      notebookId?: string | null;
      categoryId?: string | null;
      templateId?: string | null;
      initialDocument?: StructuredDocument;
      linkedMeetingId?: string | null;
      linkedProjectId?: string | null;
      linkedCampaignId?: string | null;
    }): KoOutcome => {
      const cleanTitle = sanitizePlainText(input.title);
      if (!cleanTitle) return { ok: false, message: 'عنوان یادداشت الزامی است.' };

      const template = input.templateId
        ? noteTemplates.find((t) => t.id === input.templateId)
        : undefined;

      const doc: StructuredDocument = input.initialDocument
        ? cloneStructuredDocumentFresh(input.initialDocument)
        : template
          ? cloneStructuredDocumentFresh(template.defaultDocument)
          : {
              format: 'tadbir_blocks_v1',
              blocks: [{ id: makeId('blk'), type: 'paragraph', text: '' }],
            };

      const noteId = makeId('note');
      const revId = makeId('nrev');
      const ts = nowIso();
      const seqNum = (repo.koNotes ?? []).filter((n) => n.workspaceId === activeWorkspaceId).length + 1;
      const noteCode = `NOTE-${String(seqNum).padStart(3, '0')}`;

      const newNote: Note = {
        id: noteId,
        workspaceId: activeWorkspaceId,
        noteCode,
        ownerUserId: actorUserId,
        ownerName: actorName,
        notebookId: input.notebookId ?? null,
        title: cleanTitle,
        noteType: template?.noteType ?? input.noteType,
        status: 'draft',
        visibility: input.visibility,
        currentRevisionId: revId,
        categoryId: input.categoryId ?? template?.defaultCategoryId ?? null,
        isPinned: false,
        isFavorite: false,
        customFields: {},
        linkedMeetingId: input.linkedMeetingId ?? null,
        linkedProjectId: input.linkedProjectId ?? null,
        linkedCampaignId: input.linkedCampaignId ?? null,
        createdByUserId: actorUserId,
        createdAt: ts,
        updatedAt: ts,
        archivedAt: null,
      };

      const newRev: NoteRevision = {
        id: revId,
        workspaceId: activeWorkspaceId,
        noteId,
        versionNumber: 1,
        titleSnapshot: cleanTitle,
        contentSnapshot: doc,
        createdByUserId: actorUserId,
        createdByName: actorName,
        createdAt: ts,
        changeSummary: template ? `ایجاد از قالب «${template.name}»` : 'ایجاد نسخه اولیه یادداشت',
        restoredFromRevisionId: null,
      };

      updateRepo((prev) => ({
        ...prev,
        koNotes: [newNote, ...(prev.koNotes ?? [])],
        koNoteRevisions: [...(prev.koNoteRevisions ?? []), newRev],
        koNoteAuditEvents: addNoteAudit(
          prev.koNoteAuditEvents ?? [],
          'note',
          noteId,
          'note_created',
          `یادداشت ${noteCode} («${cleanTitle}») ایجاد شد.`
        ),
      }));

      return { ok: true, message: `یادداشت «${cleanTitle}» با کد ${noteCode} ایجاد شد.`, id: noteId };
    },
    [activeWorkspaceId, actorUserId, actorName, noteTemplates, repo.koNotes, updateRepo]
  );

  const saveNoteRevision = useCallback(
    (input: {
      noteId: string;
      baseRevisionId: string;
      title: string;
      document: StructuredDocument;
      changeSummary?: string;
      forceOverwriteConflict?: boolean;
    }): KoOutcome & { conflictDetected?: boolean } => {
      const note = allWsNotes.find((n) => n.id === input.noteId);
      if (!note) return { ok: false, message: 'یادداشت یافت نشد.' };
      if (
        !canEditNote({
          note,
          shares: allWsNoteShares,
          viewerUserId: actorUserId,
          workspaceId: activeWorkspaceId,
        })
      ) {
        return { ok: false, message: 'شما مجوز ویرایش این یادداشت را ندارید.' };
      }

      if (
        !input.forceOverwriteConflict &&
        detectRevisionConflict(input.baseRevisionId, note.currentRevisionId)
      ) {
        return {
          ok: false,
          conflictDetected: true,
          message:
            'تضاد ویرایش شناسایی شد: نسخه جدیدتری از این یادداشت ذخیره شده است. لطفاً مقایسه یا ذخیره اجباری را انتخاب کنید.',
        };
      }

      const cleanTitle = sanitizePlainText(input.title) || note.title;
      const existingRevs = (repo.koNoteRevisions ?? []).filter((r) => r.noteId === note.id);
      const maxVer = existingRevs.reduce((acc, r) => Math.max(acc, r.versionNumber), 0);
      const revId = makeId('nrev');
      const ts = nowIso();

      const newRev: NoteRevision = {
        id: revId,
        workspaceId: activeWorkspaceId,
        noteId: note.id,
        versionNumber: maxVer + 1,
        titleSnapshot: cleanTitle,
        contentSnapshot: JSON.parse(JSON.stringify(input.document)) as StructuredDocument,
        createdByUserId: actorUserId,
        createdByName: actorName,
        createdAt: ts,
        changeSummary: sanitizePlainText(input.changeSummary || '') || `ذخیره نسخه v${maxVer + 1}`,
        restoredFromRevisionId: null,
      };

      // Sync DAM AssetUsageReferences for any asset_ref blocks inside the Note
      const referencedAssetIds = Array.from(
        new Set(
          input.document.blocks
            .filter((b) => b.type === 'asset_ref' && b.assetId)
            .map((b) => b.assetId as string)
        )
      );

      updateRepo((prev) => {
        const nextRevs = applyBoundedRevisionRetention(
          [...(prev.koNoteRevisions ?? []), newRev],
          note.id,
          settings.noteRevisionRetentionLimit || 25
        );
        const keptUsage = (prev.koAssetUsageRefs ?? []).filter(
          (u) => !(u.sourceModule === 'notes' && u.sourceEntityId === note.id)
        );
        const newUsage: AssetUsageReference[] = referencedAssetIds.map((assetId) => ({
          id: `usage-note-${note.id}-${assetId}`,
          workspaceId: activeWorkspaceId,
          assetId,
          assetVersionId: null,
          sourceModule: 'notes',
          sourceEntityType: 'note',
          sourceEntityId: note.id,
          sourceEntityTitle: cleanTitle,
          usageType: 'embedded_block_reference',
          createdAt: ts,
        }));

        return {
          ...prev,
          koNotes: (prev.koNotes ?? []).map((n) =>
            n.id === note.id
              ? {
                  ...n,
                  title: cleanTitle,
                  currentRevisionId: revId,
                  status: n.status === 'draft' ? 'active' : n.status,
                  updatedAt: ts,
                }
              : n
          ),
          koNoteRevisions: nextRevs,
          koAssetUsageRefs: [...keptUsage, ...newUsage],
          koNoteAuditEvents: addNoteAudit(
            prev.koNoteAuditEvents ?? [],
            'revision',
            revId,
            'revision_saved',
            `نسخه v${newRev.versionNumber} یادداشت «${cleanTitle}» ذخیره شد.`
          ),
        };
      });

      clearNoteAutosaveDraft(note.id);
      return { ok: true, message: `نسخه v${newRev.versionNumber} با موفقیت ثبت شد.`, id: revId };
    },
    [
      activeWorkspaceId,
      actorUserId,
      actorName,
      allWsNotes,
      allWsNoteShares,
      repo.koNoteRevisions,
      settings.noteRevisionRetentionLimit,
      updateRepo,
    ]
  );

  const restoreNoteRevision = useCallback(
    (noteId: string, targetRevisionId: string): KoOutcome => {
      const note = allWsNotes.find((n) => n.id === noteId);
      if (!note) return { ok: false, message: 'یادداشت یافت نشد.' };
      if (
        !canEditNote({
          note,
          shares: allWsNoteShares,
          viewerUserId: actorUserId,
          workspaceId: activeWorkspaceId,
        })
      ) {
        return { ok: false, message: 'مجوز بازیابی نسخه برای شما فعال نیست.' };
      }

      const revId = makeId('nrev');
      const ts = nowIso();
      const built = buildRestoredNoteRevision({
        note,
        revisions: repo.koNoteRevisions ?? [],
        targetRevisionId,
        actorUserId,
        actorName,
        nowIso: ts,
        newRevisionId: revId,
      });

      if (!built.ok || !built.revision) {
        return { ok: false, message: built.error ?? 'خطا در بازیابی نسخه.' };
      }

      const restored = built.revision;
      updateRepo((prev) => ({
        ...prev,
        koNotes: (prev.koNotes ?? []).map((n) =>
          n.id === noteId
            ? {
                ...n,
                title: restored.titleSnapshot,
                currentRevisionId: restored.id,
                updatedAt: ts,
              }
            : n
        ),
        koNoteRevisions: [...(prev.koNoteRevisions ?? []), restored],
        koNoteAuditEvents: addNoteAudit(
          prev.koNoteAuditEvents ?? [],
          'revision',
          restored.id,
          'revision_restored',
          `نسخه v${restored.versionNumber} از طریق بازیابی غیرمخرب ایجاد شد.`
        ),
      }));

      return {
        ok: true,
        message: `بازیابی غیرمخرب انجام شد: نسخه جدید v${restored.versionNumber} بدون حذف تاریخچه قبلی ثبت گردید.`,
        id: restored.id,
      };
    },
    [activeWorkspaceId, actorUserId, actorName, allWsNotes, allWsNoteShares, repo.koNoteRevisions, updateRepo]
  );

  const updateNoteMeta = useCallback(
    (
      noteId: string,
      patch: Partial<
        Pick<
          Note,
          | 'notebookId'
          | 'categoryId'
          | 'noteType'
          | 'status'
          | 'visibility'
          | 'isPinned'
          | 'isFavorite'
          | 'linkedMeetingId'
          | 'linkedProjectId'
          | 'linkedCampaignId'
          | 'customFields'
        >
      >
    ): KoOutcome => {
      const note = allWsNotes.find((n) => n.id === noteId);
      if (!note) return { ok: false, message: 'یادداشت یافت نشد.' };
      if (
        !canEditNote({
          note,
          shares: allWsNoteShares,
          viewerUserId: actorUserId,
          workspaceId: activeWorkspaceId,
        })
      ) {
        return { ok: false, message: 'شما مجوز تغییر تنظیمات این یادداشت را ندارید.' };
      }
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        koNotes: (prev.koNotes ?? []).map((n) =>
          n.id === noteId
            ? {
                ...n,
                ...patch,
                archivedAt: patch.status === 'archived' ? ts : patch.status ? null : n.archivedAt,
                updatedAt: ts,
              }
            : n
        ),
      }));
      return { ok: true, message: 'اطلاعات یادداشت به‌روزرسانی شد.' };
    },
    [activeWorkspaceId, actorUserId, allWsNotes, allWsNoteShares, updateRepo]
  );

  const createNotebook = useCallback(
    (input: {
      name: string;
      description: string;
      parentNotebookId: string | null;
      visibility: NoteVisibility;
    }): KoOutcome => {
      const name = sanitizePlainText(input.name);
      if (!name) return { ok: false, message: 'نام دفترچه الزامی است.' };
      const id = makeId('nb');
      if (wouldCreateNotebookCycle(allWsNotebooks, id, input.parentNotebookId)) {
        return { ok: false, message: 'ایجاد چرخه در سلسله‌مراتب دفترچه‌ها مجاز نیست.' };
      }
      const nb: Notebook = {
        id,
        workspaceId: activeWorkspaceId,
        name,
        description: sanitizePlainText(input.description),
        parentNotebookId: input.parentNotebookId,
        ownerUserId: actorUserId,
        ownerName: actorName,
        visibility: input.visibility,
        status: 'active',
        archivedNotePolicy: 'keep_visible_flagged',
        createdAt: nowIso(),
        archivedAt: null,
      };
      updateRepo((prev) => ({
        ...prev,
        koNotebooks: [...(prev.koNotebooks ?? []), nb],
        koNoteAuditEvents: addNoteAudit(
          prev.koNoteAuditEvents ?? [],
          'notebook',
          id,
          'notebook_created',
          `دفترچه «${name}» ایجاد شد.`
        ),
      }));
      return { ok: true, message: `دفترچه «${name}» ایجاد شد.`, id };
    },
    [activeWorkspaceId, actorUserId, actorName, allWsNotebooks, updateRepo]
  );

  const archiveNotebook = useCallback(
    (notebookId: string, policy: 'keep_visible_flagged' | 'move_to_unassigned'): KoOutcome => {
      const nb = allWsNotebooks.find((x) => x.id === notebookId);
      if (!nb) return { ok: false, message: 'دفترچه یافت نشد.' };
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        koNotebooks: (prev.koNotebooks ?? []).map((x) =>
          x.id === notebookId ? { ...x, status: 'archived', archivedAt: ts, archivedNotePolicy: policy } : x
        ),
        koNotes:
          policy === 'move_to_unassigned'
            ? (prev.koNotes ?? []).map((n) => (n.notebookId === notebookId ? { ...n, notebookId: null } : n))
            : prev.koNotes ?? [],
      }));
      return {
        ok: true,
        message:
          policy === 'move_to_unassigned'
            ? 'دفترچه بایگانی شد و یادداشت‌های آن به بخش «بدون دفترچه» منتقل گردید.'
            : 'دفترچه بایگانی شد؛ یادداشت‌های داخل آن با نشان دفترچه بایگانی‌شده قابل دسترسی هستند.',
      };
    },
    [allWsNotebooks, updateRepo]
  );

  const createNoteTag = useCallback(
    (name: string, scope: 'workspace' | 'personal' = 'workspace'): KoOutcome => {
      const normalizedKey = normalizeTagKey(name);
      if (!normalizedKey) return { ok: false, message: 'نام برچسب معتبر نیست.' };
      const existing = (repo.koNoteTags ?? []).find(
        (t) => t.workspaceId === activeWorkspaceId && t.normalizedKey === normalizedKey
      );
      if (existing) {
        return { ok: true, message: `برچسب «${existing.name}» از قبل موجود است.`, id: existing.id };
      }
      const id = makeId('ntag');
      const tag: NoteTag = {
        id,
        workspaceId: activeWorkspaceId,
        name: sanitizePlainText(name),
        normalizedKey,
        scope,
        ownerUserId: scope === 'personal' ? actorUserId : null,
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({ ...prev, koNoteTags: [...(prev.koNoteTags ?? []), tag] }));
      return { ok: true, message: `برچسب «${tag.name}» ایجاد شد.`, id };
    },
    [activeWorkspaceId, actorUserId, repo.koNoteTags, updateRepo]
  );

  const toggleNoteTag = useCallback(
    (noteId: string, tagId: string): KoOutcome => {
      const exists = (repo.koNoteTagAssignments ?? []).find(
        (a) => a.workspaceId === activeWorkspaceId && a.noteId === noteId && a.tagId === tagId
      );
      updateRepo((prev) => ({
        ...prev,
        koNoteTagAssignments: exists
          ? (prev.koNoteTagAssignments ?? []).filter((a) => a.id !== exists.id)
          : [
              ...(prev.koNoteTagAssignments ?? []),
              {
                id: makeId('nta'),
                workspaceId: activeWorkspaceId,
                noteId,
                tagId,
                assignedAt: nowIso(),
              },
            ],
      }));
      return { ok: true, message: exists ? 'برچسب از یادداشت حذف شد.' : 'برچسب به یادداشت متصل شد.' };
    },
    [activeWorkspaceId, repo.koNoteTagAssignments, updateRepo]
  );

  const createNoteCollection = useCallback(
    (name: string, description: string): KoOutcome => {
      const clean = sanitizePlainText(name);
      if (!clean) return { ok: false, message: 'نام مجموعه الزامی است.' };
      const id = makeId('ncol');
      const col: NoteCollection = {
        id,
        workspaceId: activeWorkspaceId,
        name: clean,
        description: sanitizePlainText(description),
        ownerUserId: actorUserId,
        status: 'active',
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({ ...prev, koNoteCollections: [...(prev.koNoteCollections ?? []), col] }));
      return { ok: true, message: `مجموعه «${clean}» ایجاد شد.`, id };
    },
    [activeWorkspaceId, actorUserId, updateRepo]
  );

  const toggleNoteInCollection = useCallback(
    (noteId: string, collectionId: string): KoOutcome => {
      const exists = (repo.koNoteCollectionMemberships ?? []).find(
        (m) => m.workspaceId === activeWorkspaceId && m.noteId === noteId && m.collectionId === collectionId
      );
      updateRepo((prev) => ({
        ...prev,
        koNoteCollectionMemberships: exists
          ? (prev.koNoteCollectionMemberships ?? []).filter((m) => m.id !== exists.id)
          : [
              ...(prev.koNoteCollectionMemberships ?? []),
              {
                id: makeId('ncm'),
                workspaceId: activeWorkspaceId,
                collectionId,
                noteId,
                addedAt: nowIso(),
              },
            ],
      }));
      return { ok: true, message: exists ? 'از مجموعه خارج شد.' : 'به مجموعه اضافه شد.' };
    },
    [activeWorkspaceId, repo.koNoteCollectionMemberships, updateRepo]
  );

  const addNoteLink = useCallback(
    (sourceNoteId: string, targetNoteId: string, relationshipType: NoteLinkRelationshipType): KoOutcome => {
      const check = validateNoteLinkCreation({
        links: repo.koNoteLinks ?? [],
        notes: allWsNotes,
        workspaceId: activeWorkspaceId,
        sourceNoteId,
        targetNoteId,
        relationshipType,
      });
      if (!check.ok) return { ok: false, message: check.error ?? 'پیوند نامعتبر است.' };
      const id = makeId('nlnk');
      const link: NoteLink = {
        id,
        workspaceId: activeWorkspaceId,
        sourceNoteId,
        targetNoteId,
        relationshipType,
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({ ...prev, koNoteLinks: [...(prev.koNoteLinks ?? []), link] }));
      return { ok: true, message: 'پیوند میان دو یادداشت ثبت شد.', id };
    },
    [activeWorkspaceId, allWsNotes, repo.koNoteLinks, updateRepo]
  );

  const removeNoteLink = useCallback(
    (linkId: string): KoOutcome => {
      updateRepo((prev) => ({
        ...prev,
        koNoteLinks: (prev.koNoteLinks ?? []).filter((l) => l.id !== linkId),
      }));
      return { ok: true, message: 'پیوند حذف شد.' };
    },
    [updateRepo]
  );

  const getBacklinksForNote = useCallback(
    (targetNoteId: string) =>
      getAuthorizedNoteBacklinks({
        targetNoteId,
        links: repo.koNoteLinks ?? [],
        notes: allWsNotes,
        shares: allWsNoteShares,
        viewerUserId: actorUserId,
        workspaceId: activeWorkspaceId,
      }),
    [activeWorkspaceId, actorUserId, allWsNotes, allWsNoteShares, repo.koNoteLinks]
  );

  const addNoteComment = useCallback(
    (noteId: string, content: string, parentCommentId: string | null = null): KoOutcome => {
      const clean = sanitizePlainText(content);
      if (!clean) return { ok: false, message: 'متن دیدگاه نمی‌تواند خالی باشد.' };
      const id = makeId('ncmt');
      const ts = nowIso();
      const comment: NoteComment = {
        id,
        workspaceId: activeWorkspaceId,
        noteId,
        parentCommentId,
        authorUserId: actorUserId,
        authorName: actorName,
        content: clean,
        status: 'open',
        createdAt: ts,
        updatedAt: ts,
      };
      updateRepo((prev) => ({ ...prev, koNoteComments: [...(prev.koNoteComments ?? []), comment] }));
      return { ok: true, message: 'دیدگاه ثبت شد.', id };
    },
    [activeWorkspaceId, actorUserId, actorName, updateRepo]
  );

  const toggleNoteCommentStatus = useCallback(
    (commentId: string): KoOutcome => {
      updateRepo((prev) => ({
        ...prev,
        koNoteComments: (prev.koNoteComments ?? []).map((c) =>
          c.id === commentId
            ? { ...c, status: c.status === 'open' ? 'resolved' : 'open', updatedAt: nowIso() }
            : c
        ),
      }));
      return { ok: true, message: 'وضعیت دیدگاه به‌روزرسانی شد.' };
    },
    [updateRepo]
  );

  const grantNoteShare = useCallback(
    (noteId: string, targetUserId: string, role: NoteShareRole): KoOutcome => {
      const note = allWsNotes.find((n) => n.id === noteId);
      if (!note) return { ok: false, message: 'یادداشت یافت نشد.' };
      if (note.ownerUserId !== actorUserId && !viewerIsAdminOrManager) {
        return { ok: false, message: 'فقط مالک یادداشت می‌تواند اشتراک‌گذاری را مدیریت کند.' };
      }
      const targetViewer = KO_DEMO_VIEWERS.find((v) => v.userId === targetUserId);
      if (!targetViewer) return { ok: false, message: 'کاربر مقصد یافت نشد.' };
      const ts = nowIso();
      const existing = allWsNoteShares.find(
        (s) => s.noteId === noteId && s.targetUserId === targetUserId && s.revokedAt === null
      );
      updateRepo((prev) => ({
        ...prev,
        koNotes: (prev.koNotes ?? []).map((n) =>
          n.id === noteId && n.visibility === 'private'
            ? { ...n, visibility: 'shared_selected', updatedAt: ts }
            : n
        ),
        koNoteShares: existing
          ? (prev.koNoteShares ?? []).map((s) => (s.id === existing.id ? { ...s, role } : s))
          : [
              ...(prev.koNoteShares ?? []),
              {
                id: makeId('nshr'),
                workspaceId: activeWorkspaceId,
                noteId,
                targetUserId,
                targetUserName: targetViewer.name,
                role,
                grantedByUserId: actorUserId,
                grantedAt: ts,
                revokedAt: null,
              },
            ],
        koNoteAuditEvents: addNoteAudit(
          prev.koNoteAuditEvents ?? [],
          'share',
          noteId,
          'share_granted',
          `دسترسی «${role}» برای ${targetViewer.name} ثبت شد.`
        ),
      }));
      return { ok: true, message: `اشتراک‌گذاری با ${targetViewer.name} ثبت شد.` };
    },
    [activeWorkspaceId, actorUserId, allWsNotes, allWsNoteShares, viewerIsAdminOrManager, updateRepo]
  );

  const revokeNoteShare = useCallback(
    (shareId: string): KoOutcome => {
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        koNoteShares: (prev.koNoteShares ?? []).map((s) =>
          s.id === shareId ? { ...s, revokedAt: ts } : s
        ),
      }));
      return { ok: true, message: 'دسترسی اشتراک‌گذاری لغو شد.' };
    },
    [updateRepo]
  );

  const submitNoteForReview = useCallback(
    (noteId: string, reviewerUserId: string, comments: string): KoOutcome => {
      const note = allWsNotes.find((n) => n.id === noteId);
      if (!note) return { ok: false, message: 'یادداشت یافت نشد.' };
      const reviewer = KO_DEMO_VIEWERS.find((v) => v.userId === reviewerUserId) ?? KO_DEMO_VIEWERS[1];
      const reviewId = makeId('nreview');
      const ts = nowIso();

      const review: NoteReview = {
        id: reviewId,
        workspaceId: activeWorkspaceId,
        noteId,
        revisionId: note.currentRevisionId,
        reviewerUserId: reviewer.userId,
        reviewerName: reviewer.name,
        decision: 'pending',
        comments: sanitizePlainText(comments),
        workflowInstanceId: `wf-note-${reviewId}`,
        createdAt: ts,
        reviewedAt: null,
      };

      const inboxItem: WorkflowActionInboxItem = {
        id: makeId('wfinb'),
        workspaceId: activeWorkspaceId,
        workflowInstanceId: review.workflowInstanceId ?? reviewId,
        workflowTaskId: reviewId,
        title: `بازبینی یادداشت دانش: ${note.title}`,
        detail: `ارسال‌شده توسط ${actorName} (${note.noteCode}) — ${comments || 'نیازمند بررسی و تأیید داخلی'}`,
        assigneeUserId: reviewer.userId,
        status: 'open',
        createdAt: ts,
        resolvedAt: null,
      };

      updateRepo((prev) => ({
        ...prev,
        koNotes: (prev.koNotes ?? []).map((n) =>
          n.id === noteId ? { ...n, status: 'in_review', updatedAt: ts } : n
        ),
        koNoteReviews: [review, ...(prev.koNoteReviews ?? [])],
        workflowActionInboxItems: [inboxItem, ...(prev.workflowActionInboxItems ?? [])],
        koNoteAuditEvents: addNoteAudit(
          prev.koNoteAuditEvents ?? [],
          'review',
          reviewId,
          'review_submitted',
          `یادداشت «${note.title}» برای بازبینی به ${reviewer.name} ارسال شد.`
        ),
      }));
      return { ok: true, message: `درخواست بازبینی برای ${reviewer.name} و کارتابل گردش کار ثبت شد.`, id: reviewId };
    },
    [activeWorkspaceId, actorName, allWsNotes, updateRepo]
  );

  const decideNoteReview = useCallback(
    (reviewId: string, decision: 'approved' | 'changes_requested' | 'rejected', comments: string): KoOutcome => {
      const review = (repo.koNoteReviews ?? []).find((r) => r.id === reviewId);
      if (!review) return { ok: false, message: 'درخواست بازبینی یافت نشد.' };
      const ts = nowIso();
      const nextStatus: NoteStatus =
        decision === 'approved'
          ? 'approved_internal'
          : decision === 'changes_requested'
            ? 'changes_requested'
            : 'active';

      updateRepo((prev) => ({
        ...prev,
        koNoteReviews: (prev.koNoteReviews ?? []).map((r) =>
          r.id === reviewId
            ? { ...r, decision, comments: sanitizePlainText(comments) || r.comments, reviewedAt: ts }
            : r
        ),
        koNotes: (prev.koNotes ?? []).map((n) =>
          n.id === review.noteId ? { ...n, status: nextStatus, updatedAt: ts } : n
        ),
        workflowActionInboxItems: (prev.workflowActionInboxItems ?? []).map((item) =>
          item.workflowTaskId === reviewId
            ? { ...item, status: 'resolved', resolvedAt: ts }
            : item
        ),
        koNoteAuditEvents: addNoteAudit(
          prev.koNoteAuditEvents ?? [],
          'review',
          reviewId,
          `review_${decision}`,
          `تصمیم بازبینی یادداشت ثبت شد: ${decision}`
        ),
      }));
      return { ok: true, message: 'تصمیم بازبینی یادداشت ثبت و اعمال شد.' };
    },
    [repo.koNoteReviews, updateRepo]
  );

  const saveNoteAsTemplate = useCallback(
    (noteId: string, templateName: string, description: string): KoOutcome => {
      const note = notes.find((n) => n.id === noteId);
      const rev = noteRevisions.find((r) => r.id === note?.currentRevisionId);
      if (!note || !rev) return { ok: false, message: 'یادداشت یا نسخه فعلی یافت نشد.' };
      const cleanName = sanitizePlainText(templateName);
      if (!cleanName) return { ok: false, message: 'نام قالب الزامی است.' };
      const id = makeId('ntpl');
      const tpl: NoteTemplate = {
        id,
        workspaceId: activeWorkspaceId,
        name: cleanName,
        description: sanitizePlainText(description),
        noteType: note.noteType,
        defaultCategoryId: note.categoryId,
        defaultDocument: cloneStructuredDocumentFresh(rev.contentSnapshot),
        isSystem: false,
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({ ...prev, koNoteTemplates: [tpl, ...(prev.koNoteTemplates ?? [])] }));
      return { ok: true, message: `قالب «${cleanName}» ذخیره شد.`, id };
    },
    [activeWorkspaceId, notes, noteRevisions, updateRepo]
  );

  const saveNoteFilter = useCallback(
    (filter: Omit<NoteSavedFilter, 'id' | 'workspaceId' | 'ownerUserId' | 'createdAt'>): KoOutcome => {
      const clean = sanitizePlainText(filter.name);
      if (!clean) return { ok: false, message: 'نام فیلتر ذخیره‌شده الزامی است.' };
      const id = makeId('nflt');
      const rec: NoteSavedFilter = {
        ...filter,
        id,
        workspaceId: activeWorkspaceId,
        ownerUserId: actorUserId,
        name: clean,
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({ ...prev, koNoteSavedFilters: [rec, ...(prev.koNoteSavedFilters ?? [])] }));
      return { ok: true, message: `فیلتر «${clean}» ذخیره شد.`, id };
    },
    [activeWorkspaceId, actorUserId, updateRepo]
  );

  /** Idempotent conversion of a Note checklist item into a Projects/Tasks PmTask (never duplicates!) */
  const convertNoteChecklistItemToTask = useCallback(
    (noteId: string, blockId: string, itemId: string, projectId: string | null = null): KoOutcome => {
      const note = allWsNotes.find((n) => n.id === noteId);
      const rev = (repo.koNoteRevisions ?? []).find((r) => r.id === note?.currentRevisionId);
      if (!note || !rev) return { ok: false, message: 'یادداشت یافت نشد.' };

      const block = rev.contentSnapshot.blocks.find((b) => b.id === blockId && b.type === 'checklist');
      const item = block?.checklistItems?.find((c) => c.id === itemId);
      if (!block || !item) return { ok: false, message: 'آیتم چک‌لیست یافت نشد.' };

      // Idempotency guard: if already converted to a task, return existing link!
      if (item.linkedTaskId) {
        const existingTask = (repo.pmTasks ?? []).find((t) => t.id === item.linkedTaskId);
        if (existingTask) {
          return {
            ok: false,
            message: `این مورد قبلاً به وظیفه «${existingTask.code}» تبدیل شده است (جلوگیری از تکرار).`,
            id: existingTask.id,
          };
        }
      }

      const taskId = makeId('task');
      const ts = nowIso();
      const seq = (repo.pmTasks ?? []).filter((t) => t.workspaceId === activeWorkspaceId).length + 1;
      const newTask: PmTask = {
        id: taskId,
        workspaceId: activeWorkspaceId,
        projectId: projectId ?? note.linkedProjectId ?? null,
        phaseId: null,
        workPackageId: null,
        parentTaskId: null,
        code: `TSK-NT-${String(seq).padStart(3, '0')}`,
        title: item.text,
        description: `تبدیل‌شده از یادداشت ${note.noteCode} («${note.title}») — پیوند زنده بدون حذف یادداشت مبدأ.`,
        taskType: 'task',
        status: item.checked ? 'done' : 'todo',
        customStatusLabel: null,
        priority: 'medium',
        assigneeEmployeeId: null,
        assigneeName: actorName,
        reporterName: actorName,
        startDate: nowDate,
        dueDate: nowDate,
        completedAt: item.checked ? ts : null,
        estimatedHours: 2,
        loggedHours: 0,
        weight: 1,
        checklist: [],
        recurrence: 'none',
        nextRecurrenceDate: null,
        constraintType: 'asap',
        constraintDate: null,
        tags: ['from-note', note.noteCode],
        customFieldValues: { sourceNoteId: note.id },
        history: [
          {
            id: makeId('thist'),
            timestamp: ts,
            actorName,
            action: `ایجادشده از چک‌لیست یادداشت ${note.noteCode}`,
          },
        ],
        createdAt: ts,
        updatedAt: ts,
      };

      const nextDoc: StructuredDocument = {
        format: 'tadbir_blocks_v1',
        blocks: rev.contentSnapshot.blocks.map((b) =>
          b.id === blockId
            ? {
                ...b,
                checklistItems: (b.checklistItems ?? []).map((c) =>
                  c.id === itemId ? { ...c, linkedTaskId: taskId } : c
                ),
              }
            : b
        ),
      };

      updateRepo((prev) => ({
        ...prev,
        pmTasks: [newTask, ...(prev.pmTasks ?? [])],
        koNoteRevisions: (prev.koNoteRevisions ?? []).map((r) =>
          r.id === rev.id ? { ...r, contentSnapshot: nextDoc } : r
        ),
        koNoteAuditEvents: addNoteAudit(
          prev.koNoteAuditEvents ?? [],
          'note',
          note.id,
          'checklist_converted_to_task',
          `آیتم چک‌لیست به وظیفه ${newTask.code} در ماژول وظایف تبدیل شد.`
        ),
      }));

      return { ok: true, message: `وظیفه «${newTask.code}» در ماژول پروژه‌ها و وظایف ایجاد و متصل شد.`, id: taskId };
    },
    [activeWorkspaceId, actorName, allWsNotes, nowDate, repo.koNoteRevisions, repo.pmTasks, updateRepo]
  );

  /** Converts a Note into a ContentIdea idempotently while strictly preserving the original Note intact */
  const convertNoteToContentIdea = useCallback(
    (noteId: string): KoOutcome => {
      const note = notes.find((n) => n.id === noteId);
      if (!note) return { ok: false, message: 'یادداشت یافت نشد.' };

      const existing = (repo.koContentIdeas ?? []).find(
        (i) => i.workspaceId === activeWorkspaceId && i.sourceType === 'note' && i.sourceId === noteId
      );
      if (existing) {
        return {
          ok: false,
          message: `این یادداشت قبلاً به ایده محتوایی ${existing.ideaCode} تبدیل شده است.`,
          id: existing.id,
        };
      }

      const rev = noteRevisions.find((r) => r.id === note.currentRevisionId);
      const id = makeId('cidea');
      const ts = nowIso();
      const seq = (repo.koContentIdeas ?? []).filter((i) => i.workspaceId === activeWorkspaceId).length + 1;
      const defaultTypeId = contentTypes[0]?.id ?? 'ctype-article';

      const idea: ContentIdea = {
        id,
        workspaceId: activeWorkspaceId,
        ideaCode: `IDEA-${String(seq).padStart(3, '0')}`,
        title: note.title,
        description:
          (rev?.contentSnapshot.blocks.find((b) => b.text)?.text ?? '').slice(0, 240) ||
          `تبدیل‌شده از یادداشت ${note.noteCode}`,
        sourceType: 'note',
        sourceId: note.id,
        sourceLabel: `${note.noteCode} — ${note.title}`,
        suggestedContentTypeId: defaultTypeId,
        suggestedChannelType: 'blog',
        ownerUserId: actorUserId,
        ownerName: actorName,
        status: 'new',
        rejectionReason: null,
        convertedContentItemId: null,
        createdAt: ts,
        updatedAt: ts,
      };

      updateRepo((prev) => ({
        ...prev,
        koContentIdeas: [idea, ...(prev.koContentIdeas ?? [])],
        koContentAuditEvents: addContentAudit(
          prev.koContentAuditEvents ?? [],
          'idea',
          id,
          'idea_from_note',
          `ایده ${idea.ideaCode} از یادداشت ${note.noteCode} ایجاد شد (یادداشت اصلی حفظ گردید).`
        ),
      }));

      return { ok: true, message: `ایده محتوایی ${idea.ideaCode} ایجاد شد و یادداشت مبدأ بدون تغییر حفظ گردید.`, id };
    },
    [activeWorkspaceId, actorUserId, actorName, contentTypes, notes, noteRevisions, repo.koContentIdeas, updateRepo]
  );

  /** Exports authorized Notes JSON — NEVER exports unauthorized private notes */
  const exportAuthorizedNotesJson = useCallback(
    (includeOwnPrivate: boolean): string => {
      const exportNotes = notes.filter((n) => (n.visibility === 'private' ? includeOwnPrivate && n.ownerUserId === actorUserId : true));
      const exportIds = new Set(exportNotes.map((n) => n.id));
      const payload = {
        exportedAt: nowIso(),
        exportFormat: 'tadbir_notes_v13',
        workspaceId: activeWorkspaceId,
        exportedBy: actorName,
        includesPrivateOwnerNotes: includeOwnPrivate,
        notes: exportNotes,
        revisions: noteRevisions.filter((r) => exportIds.has(r.noteId)),
        notebooks,
      };
      return JSON.stringify(payload, null, 2);
    },
    [activeWorkspaceId, actorName, actorUserId, notes, noteRevisions, notebooks]
  );

  const importNotesJson = useCallback(
    (rawJson: string): KoOutcome => {
      try {
        const parsed = JSON.parse(rawJson) as {
          notes?: Array<{ title?: string; noteType?: NoteType; visibility?: NoteVisibility }>;
          revisions?: Array<{ noteId?: string; contentSnapshot?: StructuredDocument }>;
        };
        if (!parsed || !Array.isArray(parsed.notes) || parsed.notes.length === 0) {
          return { ok: false, message: 'فایل JSON معتبر نیست یا شامل هیچ یادداشتی نیست.' };
        }
        let importedCount = 0;
        const ts = nowIso();
        const newNotes: Note[] = [];
        const newRevs: NoteRevision[] = [];
        const baseSeq = (repo.koNotes ?? []).filter((n) => n.workspaceId === activeWorkspaceId).length;

        for (const item of parsed.notes.slice(0, 50)) {
          const cleanTitle = sanitizePlainText(item.title || '');
          if (!cleanTitle) continue;
          importedCount += 1;
          const noteId = makeId('note-imp');
          const revId = makeId('nrev-imp');
          const matchedRev = Array.isArray(parsed.revisions)
            ? parsed.revisions.find((r) => r.contentSnapshot?.format === 'tadbir_blocks_v1')
            : undefined;

          newNotes.push({
            id: noteId,
            workspaceId: activeWorkspaceId,
            noteCode: `NOTE-IMP-${String(baseSeq + importedCount).padStart(3, '0')}`,
            ownerUserId: actorUserId,
            ownerName: actorName,
            notebookId: null,
            title: cleanTitle,
            noteType: item.noteType ?? 'general',
            status: 'draft',
            visibility: item.visibility ?? 'workspace',
            currentRevisionId: revId,
            categoryId: null,
            isPinned: false,
            isFavorite: false,
            customFields: {},
            createdByUserId: actorUserId,
            createdAt: ts,
            updatedAt: ts,
            archivedAt: null,
          });
          newRevs.push({
            id: revId,
            workspaceId: activeWorkspaceId,
            noteId,
            versionNumber: 1,
            titleSnapshot: cleanTitle,
            contentSnapshot: matchedRev?.contentSnapshot
              ? cloneStructuredDocumentFresh(matchedRev.contentSnapshot)
              : {
                  format: 'tadbir_blocks_v1',
                  blocks: [{ id: makeId('blk'), type: 'paragraph', text: 'واردشده از فایل JSON' }],
                },
            createdByUserId: actorUserId,
            createdByName: actorName,
            createdAt: ts,
            changeSummary: 'ورود اطلاعات از JSON معتبر',
          });
        }

        if (importedCount === 0) return { ok: false, message: 'هیچ یادداشت معتبری برای ورود یافت نشد.' };

        updateRepo((prev) => ({
          ...prev,
          koNotes: [...newNotes, ...(prev.koNotes ?? [])],
          koNoteRevisions: [...(prev.koNoteRevisions ?? []), ...newRevs],
          koNoteAuditEvents: addNoteAudit(
            prev.koNoteAuditEvents ?? [],
            'import_export',
            activeWorkspaceId,
            'notes_imported',
            `${importedCount} یادداشت به‌صورت ایمن وارد فضای کاری شد.`
          ),
        }));

        return { ok: true, message: `${importedCount} یادداشت با موفقیت وارد شد.` };
      } catch {
        return { ok: false, message: 'ساختار JSON نامعتبر است.' };
      }
    },
    [activeWorkspaceId, actorUserId, actorName, repo.koNotes, updateRepo]
  );

  /* ==================== PART II: DAM MUTATIONS ==================== */

  const registerDigitalAsset = useCallback(
    (input: {
      title: string;
      description: string;
      assetType: DigitalAssetType;
      originalFilename: string;
      mimeType: string;
      fileSizeBytes: number | null;
      dimensionsLabel?: string | null;
      creatorAttribution: string;
      sourceLabel: string;
      keywords: string[];
      folderId: string | null;
      categoryId: string | null;
      visibility: AssetVisibility;
      storageProviderType: AssetStorageProviderType;
      storageReference: string | null;
      checksum?: string | null;
      licenseType: AssetLicenseType;
      rightsHolder: string;
      usageScope: AssetRightsRecord['usageScope'];
      allowedChannelTypes: ContentChannelType[];
      validUntil: string | null;
      attributionRequired: boolean;
      attributionText: string;
      browserSessionFile?: File | null;
      relatedCampaignId?: string | null;
      relatedProjectId?: string | null;
    }): KoOutcome => {
      const cleanTitle = sanitizePlainText(input.title);
      if (!cleanTitle) return { ok: false, message: 'عنوان دارایی دیجیتال الزامی است.' };
      if (input.storageReference && !isSafeReferenceUrl(input.storageReference)) {
        return { ok: false, message: 'نشانی ارجاع ذخیره‌ساز نامعتبر یا غیرایمن است.' };
      }

      const assetId = makeId('dam');
      const verId = makeId('dver');
      const rightsId = makeId('dright');
      const ts = nowIso();
      const seq = (repo.koAssets ?? []).filter((a) => a.workspaceId === activeWorkspaceId).length + 1;
      const assetCode = `DAM-${String(seq).padStart(3, '0')}`;

      let effProvider: AssetStorageProviderType = input.storageProviderType;
      let effAvailability: AssetAvailabilityStatus =
        input.storageProviderType === 'external_provider_reference' && input.storageReference
          ? 'provider_backed_accessible'
          : 'metadata_only';
      let effFilename = sanitizePlainText(input.originalFilename) || `${assetCode}.meta`;
      let effMime = input.mimeType || 'application/octet-stream';
      let effSize = input.fileSizeBytes;
      let effProvenance: DigitalAsset['metadataProvenance'] = 'user_entered';

      // Honest browser-session temporary File handling: NEVER serialize Base64 into localStorage!
      if (input.browserSessionFile) {
        const f = input.browserSessionFile;
        const objectUrl = URL.createObjectURL(f);
        sessionBlobUrlRegistry.set(assetId, { objectUrl, fileName: f.name, mimeType: f.type });
        sessionBlobUrlRegistry.set(verId, { objectUrl, fileName: f.name, mimeType: f.type });
        effProvider = 'browser_session_object_url';
        effAvailability = 'browser_session_temporary';
        effFilename = f.name;
        effMime = f.type || effMime;
        effSize = f.size;
        effProvenance = 'extracted';
        setBlobTick((t) => t + 1);
      }

      const ext = effFilename.includes('.') ? effFilename.split('.').pop()?.toLowerCase() ?? null : null;

      const asset: DigitalAsset = {
        id: assetId,
        workspaceId: activeWorkspaceId,
        assetCode,
        title: cleanTitle,
        description: sanitizePlainText(input.description),
        assetType: input.assetType,
        mimeType: effMime,
        fileExtension: ext,
        fileSizeBytes: effSize,
        dimensionsLabel: input.dimensionsLabel || null,
        durationSeconds: null,
        language: 'fa',
        creatorAttribution: sanitizePlainText(input.creatorAttribution) || actorName,
        sourceLabel: sanitizePlainText(input.sourceLabel) || 'ثبت مستقیم در کتابخانه DAM',
        keywords: input.keywords.map((k) => sanitizePlainText(k)).filter(Boolean),
        metadataProvenance: effProvenance,
        currentVersionId: verId,
        ownerUserId: actorUserId,
        ownerName: actorName,
        folderId: input.folderId,
        categoryId: input.categoryId,
        status: 'draft_metadata',
        visibility: input.visibility,
        storageProviderType: effProvider,
        storageReference: input.storageReference ? input.storageReference.trim() : null,
        availabilityStatus: effAvailability,
        isFavorite: false,
        relatedCampaignId: input.relatedCampaignId ?? null,
        relatedProjectId: input.relatedProjectId ?? null,
        createdAt: ts,
        updatedAt: ts,
        archivedAt: null,
      };

      const version: AssetVersion = {
        id: verId,
        workspaceId: activeWorkspaceId,
        assetId,
        versionNumber: 1,
        storageProviderType: effProvider,
        storageReference: asset.storageReference,
        originalFilename: effFilename,
        mimeType: effMime,
        fileSizeBytes: effSize,
        checksum: input.checksum?.trim() || null,
        availabilityStatus: effAvailability,
        changeSummary: input.browserSessionFile
          ? 'ثبت فراداده + پیش‌نمایش موقت نشست مرورگر (بدون ذخیره باینری در localStorage)'
          : 'ثبت نسخه اولیه فراداده دارایی',
        createdByUserId: actorUserId,
        createdByName: actorName,
        createdAt: ts,
      };

      const rightsRecord: AssetRightsRecord = {
        id: rightsId,
        workspaceId: activeWorkspaceId,
        assetId,
        licenseType: input.licenseType,
        rightsHolder: sanitizePlainText(input.rightsHolder) || actorName,
        usageScope: input.usageScope,
        allowedChannelTypes: input.allowedChannelTypes,
        attributionRequired: input.attributionRequired,
        attributionText: sanitizePlainText(input.attributionText),
        validFrom: nowDate,
        validUntil: input.validUntil || null,
        restrictions: '',
        status: 'active',
        updatedByUserId: actorUserId,
        updatedByName: actorName,
        updatedAt: ts,
      };

      updateRepo((prev) => ({
        ...prev,
        koAssets: [asset, ...(prev.koAssets ?? [])],
        koAssetVersions: [...(prev.koAssetVersions ?? []), version],
        koAssetRights: [...(prev.koAssetRights ?? []), rightsRecord],
        koAssetAuditEvents: addAssetAudit(
          prev.koAssetAuditEvents ?? [],
          'asset',
          assetId,
          'asset_registered',
          `دارایی ${assetCode} («${cleanTitle}») با وضعیت دسترسی «${effAvailability}» ثبت شد.`
        ),
      }));

      return {
        ok: true,
        message: input.browserSessionFile
          ? `دارایی ${assetCode} ثبت شد (پیش‌نمایش موقت نشست مرورگر فعال است؛ فایل در localStorage ذخیره نمی‌شود).`
          : `دارایی ${assetCode} ثبت شد (حالت فراداده بدون فایل باینری).`,
        id: assetId,
      };
    },
    [activeWorkspaceId, actorUserId, actorName, nowDate, repo.koAssets, updateRepo]
  );

  const registerAssetNewVersion = useCallback(
    (input: {
      assetId: string;
      originalFilename: string;
      mimeType: string;
      fileSizeBytes: number | null;
      checksum?: string | null;
      storageReference?: string | null;
      changeSummary: string;
      browserSessionFile?: File | null;
    }): KoOutcome => {
      const asset = assets.find((a) => a.id === input.assetId);
      if (!asset) return { ok: false, message: 'دارایی یافت نشد.' };
      const existing = assetVersions.filter((v) => v.assetId === asset.id);
      const maxVer = existing.reduce((acc, v) => Math.max(acc, v.versionNumber), 0);
      const verId = makeId('dver');
      const ts = nowIso();

      let effProvider = asset.storageProviderType;
      let effAvailability: AssetAvailabilityStatus =
        input.storageReference && asset.storageProviderType === 'external_provider_reference'
          ? 'provider_backed_accessible'
          : 'metadata_only';
      let effFilename = sanitizePlainText(input.originalFilename) || `${asset.assetCode}_v${maxVer + 1}`;
      let effMime = input.mimeType || asset.mimeType || 'application/octet-stream';
      let effSize = input.fileSizeBytes;

      if (input.browserSessionFile) {
        const f = input.browserSessionFile;
        const objectUrl = URL.createObjectURL(f);
        sessionBlobUrlRegistry.set(asset.id, { objectUrl, fileName: f.name, mimeType: f.type });
        sessionBlobUrlRegistry.set(verId, { objectUrl, fileName: f.name, mimeType: f.type });
        effProvider = 'browser_session_object_url';
        effAvailability = 'browser_session_temporary';
        effFilename = f.name;
        effMime = f.type || effMime;
        effSize = f.size;
        setBlobTick((t) => t + 1);
      }

      const newVer: AssetVersion = {
        id: verId,
        workspaceId: activeWorkspaceId,
        assetId: asset.id,
        versionNumber: maxVer + 1,
        storageProviderType: effProvider,
        storageReference: input.storageReference?.trim() || asset.storageReference,
        originalFilename: effFilename,
        mimeType: effMime,
        fileSizeBytes: effSize,
        checksum: input.checksum?.trim() || null,
        availabilityStatus: effAvailability,
        changeSummary: sanitizePlainText(input.changeSummary) || `نسخه v${maxVer + 1}`,
        createdByUserId: actorUserId,
        createdByName: actorName,
        createdAt: ts,
      };

      updateRepo((prev) => ({
        ...prev,
        koAssetVersions: [...(prev.koAssetVersions ?? []), newVer],
        koAssets: (prev.koAssets ?? []).map((a) =>
          a.id === asset.id
            ? {
                ...a,
                currentVersionId: verId,
                fileSizeBytes: effSize ?? a.fileSizeBytes,
                mimeType: effMime,
                storageProviderType: effProvider,
                availabilityStatus: effAvailability,
                updatedAt: ts,
              }
            : a
        ),
        koAssetAuditEvents: addAssetAudit(
          prev.koAssetAuditEvents ?? [],
          'version',
          verId,
          'version_registered',
          `نسخه v${newVer.versionNumber} برای دارایی ${asset.assetCode} ثبت شد.`
        ),
      }));
      return { ok: true, message: `نسخه v${newVer.versionNumber} ثبت و به‌عنوان نسخه جاری تنظیم شد.`, id: verId };
    },
    [activeWorkspaceId, actorUserId, actorName, assets, assetVersions, updateRepo]
  );

  const restoreAssetVersionAsNew = useCallback(
    (assetId: string, sourceVersionId: string): KoOutcome => {
      const asset = assets.find((a) => a.id === assetId);
      const target = assetVersions.find((v) => v.id === sourceVersionId && v.assetId === assetId);
      if (!asset || !target) return { ok: false, message: 'نسخه انتخاب‌شده یافت نشد.' };
      const maxVer = assetVersions
        .filter((v) => v.assetId === assetId)
        .reduce((acc, v) => Math.max(acc, v.versionNumber), 0);
      const verId = makeId('dver');
      const ts = nowIso();
      const restored: AssetVersion = {
        ...target,
        id: verId,
        versionNumber: maxVer + 1,
        changeSummary: `بازیابی غیرمخرب از نسخه v${target.versionNumber}`,
        createdByUserId: actorUserId,
        createdByName: actorName,
        createdAt: ts,
      };
      updateRepo((prev) => ({
        ...prev,
        koAssetVersions: [...(prev.koAssetVersions ?? []), restored],
        koAssets: (prev.koAssets ?? []).map((a) =>
          a.id === assetId
            ? { ...a, currentVersionId: verId, availabilityStatus: restored.availabilityStatus, updatedAt: ts }
            : a
        ),
        koAssetAuditEvents: addAssetAudit(
          prev.koAssetAuditEvents ?? [],
          'version',
          verId,
          'version_restored',
          `نسخه v${target.versionNumber} به‌عنوان نسخه جدید v${restored.versionNumber} بازیابی شد.`
        ),
      }));
      return { ok: true, message: `نسخه v${target.versionNumber} به‌صورت غیرمخرب در v${restored.versionNumber} بازیابی شد.` };
    },
    [actorUserId, actorName, assets, assetVersions, updateRepo]
  );

  const updateAssetMeta = useCallback(
    (
      assetId: string,
      patch: Partial<
        Pick<
          DigitalAsset,
          | 'title'
          | 'description'
          | 'folderId'
          | 'categoryId'
          | 'status'
          | 'visibility'
          | 'availabilityStatus'
          | 'isFavorite'
          | 'keywords'
          | 'creatorAttribution'
        >
      >
    ): KoOutcome => {
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        koAssets: (prev.koAssets ?? []).map((a) =>
          a.id === assetId
            ? {
                ...a,
                ...patch,
                archivedAt: patch.status === 'archived' ? ts : patch.status ? null : a.archivedAt,
                availabilityStatus:
                  patch.status === 'archived' ? 'archived' : patch.availabilityStatus ?? a.availabilityStatus,
                updatedAt: ts,
              }
            : a
        ),
      }));
      return { ok: true, message: 'فراداده دارایی به‌روزرسانی شد.' };
    },
    [updateRepo]
  );

  const deleteAssetSafely = useCallback(
    (assetId: string): KoOutcome => {
      const guard = canDestructivelyDeleteAsset(assetId, repo.koAssetUsageRefs ?? []);
      if (!guard.allowed) {
        return { ok: false, message: guard.messageFa };
      }
      updateRepo((prev) => ({
        ...prev,
        koAssets: (prev.koAssets ?? []).filter((a) => a.id !== assetId),
        koAssetVersions: (prev.koAssetVersions ?? []).filter((v) => v.assetId !== assetId),
        koAssetRights: (prev.koAssetRights ?? []).filter((r) => r.assetId !== assetId),
        koAssetAuditEvents: addAssetAudit(
          prev.koAssetAuditEvents ?? [],
          'asset',
          assetId,
          'asset_deleted',
          `دارایی بدون ارجاع فعال (${assetId}) با تأیید ایمن حذف شد.`
        ),
      }));
      return { ok: true, message: 'دارایی بدون ارجاع فعال حذف شد.' };
    },
    [repo.koAssetUsageRefs, updateRepo]
  );

  const updateAssetRights = useCallback(
    (
      assetId: string,
      input: {
        licenseType: AssetLicenseType;
        rightsHolder: string;
        usageScope: AssetRightsRecord['usageScope'];
        allowedChannelTypes: ContentChannelType[];
        attributionRequired: boolean;
        attributionText: string;
        validUntil: string | null;
        restrictions: string;
        status: AssetRightsRecord['status'];
      }
    ): KoOutcome => {
      const ts = nowIso();
      const existing = assetRights.find((r) => r.assetId === assetId);
      const nextRec: AssetRightsRecord = {
        id: existing?.id ?? makeId('dright'),
        workspaceId: activeWorkspaceId,
        assetId,
        licenseType: input.licenseType,
        rightsHolder: sanitizePlainText(input.rightsHolder) || actorName,
        usageScope: input.usageScope,
        allowedChannelTypes: input.allowedChannelTypes,
        attributionRequired: input.attributionRequired,
        attributionText: sanitizePlainText(input.attributionText),
        validFrom: existing?.validFrom ?? nowDate,
        validUntil: input.validUntil || null,
        restrictions: sanitizePlainText(input.restrictions),
        status: input.status,
        updatedByUserId: actorUserId,
        updatedByName: actorName,
        updatedAt: ts,
      };
      updateRepo((prev) => ({
        ...prev,
        koAssetRights: existing
          ? (prev.koAssetRights ?? []).map((r) => (r.id === existing.id ? nextRec : r))
          : [...(prev.koAssetRights ?? []), nextRec],
        koAssetAuditEvents: addAssetAudit(
          prev.koAssetAuditEvents ?? [],
          'rights',
          nextRec.id,
          'rights_updated',
          `سابقه حقوق مصرف دارایی (${assetId}) به‌روزرسانی شد.`
        ),
      }));
      return { ok: true, message: 'حقوق مصرف و مجوز دارایی ذخیره شد.' };
    },
    [activeWorkspaceId, actorUserId, actorName, assetRights, nowDate, updateRepo]
  );

  const submitAssetForReview = useCallback(
    (assetId: string, reviewerUserId: string, comments: string): KoOutcome => {
      const asset = assets.find((a) => a.id === assetId);
      if (!asset) return { ok: false, message: 'دارایی یافت نشد.' };
      const reviewer = KO_DEMO_VIEWERS.find((v) => v.userId === reviewerUserId) ?? KO_DEMO_VIEWERS[1];
      const reviewId = makeId('areview');
      const ts = nowIso();
      const review: AssetReview = {
        id: reviewId,
        workspaceId: activeWorkspaceId,
        assetId,
        assetVersionId: asset.currentVersionId,
        reviewerUserId: reviewer.userId,
        reviewerName: reviewer.name,
        decision: 'pending',
        comments: sanitizePlainText(comments),
        workflowInstanceId: `wf-dam-${reviewId}`,
        createdAt: ts,
        reviewedAt: null,
      };
      const inboxItem: WorkflowActionInboxItem = {
        id: makeId('wfinb'),
        workspaceId: activeWorkspaceId,
        workflowInstanceId: review.workflowInstanceId ?? reviewId,
        workflowTaskId: reviewId,
        title: `بازبینی دارایی دیجیتال (DAM): ${asset.title}`,
        detail: `${asset.assetCode} — بررسی برند و حقوق مصرف توسط ${reviewer.name}`,
        assigneeUserId: reviewer.userId,
        status: 'open',
        createdAt: ts,
        resolvedAt: null,
      };
      updateRepo((prev) => ({
        ...prev,
        koAssets: (prev.koAssets ?? []).map((a) =>
          a.id === assetId ? { ...a, status: 'pending_review', updatedAt: ts } : a
        ),
        koAssetReviews: [review, ...(prev.koAssetReviews ?? [])],
        workflowActionInboxItems: [inboxItem, ...(prev.workflowActionInboxItems ?? [])],
        koAssetAuditEvents: addAssetAudit(
          prev.koAssetAuditEvents ?? [],
          'review',
          reviewId,
          'asset_review_submitted',
          `دارایی ${asset.assetCode} برای بازبینی به ${reviewer.name} ارسال شد.`
        ),
      }));
      return { ok: true, message: `درخواست بازبینی دارایی به ${reviewer.name} و کارتابل گردش کار ارسال شد.`, id: reviewId };
    },
    [activeWorkspaceId, assets, updateRepo]
  );

  const decideAssetReview = useCallback(
    (reviewId: string, decision: 'approved' | 'changes_requested' | 'rejected', comments: string): KoOutcome => {
      const review = (repo.koAssetReviews ?? []).find((r) => r.id === reviewId);
      if (!review) return { ok: false, message: 'رکورد بازبینی یافت نشد.' };
      const ts = nowIso();
      const nextStatus: AssetLifecycleStatus =
        decision === 'approved' ? 'approved' : decision === 'rejected' ? 'rejected' : 'draft_metadata';
      updateRepo((prev) => ({
        ...prev,
        koAssetReviews: (prev.koAssetReviews ?? []).map((r) =>
          r.id === reviewId
            ? { ...r, decision, comments: sanitizePlainText(comments) || r.comments, reviewedAt: ts }
            : r
        ),
        koAssets: (prev.koAssets ?? []).map((a) =>
          a.id === review.assetId ? { ...a, status: nextStatus, updatedAt: ts } : a
        ),
        workflowActionInboxItems: (prev.workflowActionInboxItems ?? []).map((item) =>
          item.workflowTaskId === reviewId ? { ...item, status: 'resolved', resolvedAt: ts } : item
        ),
        koAssetAuditEvents: addAssetAudit(
          prev.koAssetAuditEvents ?? [],
          'review',
          reviewId,
          `asset_review_${decision}`,
          `نتیجه بازبینی دارایی ثبت شد: ${decision}`
        ),
      }));
      return { ok: true, message: 'نتیجه بازبینی دارایی اعمال شد.' };
    },
    [repo.koAssetReviews, updateRepo]
  );

  const createAssetFolder = useCallback(
    (name: string, parentFolderId: string | null, visibility: AssetVisibility): KoOutcome => {
      const clean = sanitizePlainText(name);
      if (!clean) return { ok: false, message: 'نام پوشه الزامی است.' };
      const id = makeId('afld');
      if (wouldCreateAssetFolderCycle(assetFolders, id, parentFolderId)) {
        return { ok: false, message: 'ساختار چرخه‌ای در پوشه‌های DAM مجاز نیست.' };
      }
      const folder: AssetFolder = {
        id,
        workspaceId: activeWorkspaceId,
        name: clean,
        parentFolderId,
        visibility,
        status: 'active',
        createdAt: nowIso(),
        archivedAt: null,
      };
      updateRepo((prev) => ({ ...prev, koAssetFolders: [...(prev.koAssetFolders ?? []), folder] }));
      return { ok: true, message: `پوشه «${clean}» ایجاد شد.`, id };
    },
    [activeWorkspaceId, assetFolders, updateRepo]
  );

  const createAssetCollection = useCallback(
    (input: {
      name: string;
      description: string;
      collectionKind: 'manual' | 'smart';
      criteria?: AssetSmartCollectionCriteria;
    }): KoOutcome => {
      const clean = sanitizePlainText(input.name);
      if (!clean) return { ok: false, message: 'نام مجموعه دارایی الزامی است.' };
      const id = makeId('acol');
      const col: AssetCollection = {
        id,
        workspaceId: activeWorkspaceId,
        name: clean,
        description: sanitizePlainText(input.description),
        collectionKind: input.collectionKind,
        criteria: input.collectionKind === 'smart' ? input.criteria ?? {} : undefined,
        ownerUserId: actorUserId,
        ownerName: actorName,
        status: 'active',
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({ ...prev, koAssetCollections: [...(prev.koAssetCollections ?? []), col] }));
      return {
        ok: true,
        message:
          input.collectionKind === 'smart'
            ? `مجموعه هوشمند «${clean}» ایجاد شد (عضویت پویا بدون تکثیر دارایی).`
            : `مجموعه دستی «${clean}» ایجاد شد.`,
        id,
      };
    },
    [activeWorkspaceId, actorUserId, actorName, updateRepo]
  );

  const toggleAssetInCollection = useCallback(
    (assetId: string, collectionId: string): KoOutcome => {
      const exists = (repo.koAssetCollectionMemberships ?? []).find(
        (m) => m.workspaceId === activeWorkspaceId && m.assetId === assetId && m.collectionId === collectionId
      );
      updateRepo((prev) => ({
        ...prev,
        koAssetCollectionMemberships: exists
          ? (prev.koAssetCollectionMemberships ?? []).filter((m) => m.id !== exists.id)
          : [
              ...(prev.koAssetCollectionMemberships ?? []),
              {
                id: makeId('acm'),
                workspaceId: activeWorkspaceId,
                collectionId,
                assetId,
                addedAt: nowIso(),
              },
            ],
      }));
      return { ok: true, message: exists ? 'دارایی از مجموعه حذف شد.' : 'دارایی به مجموعه اضافه شد.' };
    },
    [activeWorkspaceId, repo.koAssetCollectionMemberships, updateRepo]
  );

  const createAssetTag = useCallback(
    (name: string, groupLabel = 'عمومی'): KoOutcome => {
      const normalizedKey = normalizeTagKey(name);
      if (!normalizedKey) return { ok: false, message: 'نام برچسب معتبر نیست.' };
      const existing = assetTags.find((t) => t.normalizedKey === normalizedKey);
      if (existing) return { ok: true, message: 'این برچسب از قبل ثبت شده است.', id: existing.id };
      const id = makeId('atag');
      const tag: AssetTag = {
        id,
        workspaceId: activeWorkspaceId,
        name: sanitizePlainText(name),
        normalizedKey,
        groupLabel: sanitizePlainText(groupLabel) || 'عمومی',
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({ ...prev, koAssetTags: [...(prev.koAssetTags ?? []), tag] }));
      return { ok: true, message: `برچسب واژگان کنترل‌شده «${tag.name}» ایجاد شد.`, id };
    },
    [activeWorkspaceId, assetTags, updateRepo]
  );

  const toggleAssetTag = useCallback(
    (assetId: string, tagId: string): KoOutcome => {
      const exists = (repo.koAssetTagAssignments ?? []).find(
        (a) => a.workspaceId === activeWorkspaceId && a.assetId === assetId && a.tagId === tagId
      );
      updateRepo((prev) => ({
        ...prev,
        koAssetTagAssignments: exists
          ? (prev.koAssetTagAssignments ?? []).filter((a) => a.id !== exists.id)
          : [
              ...(prev.koAssetTagAssignments ?? []),
              {
                id: makeId('ata'),
                workspaceId: activeWorkspaceId,
                assetId,
                tagId,
                assignedAt: nowIso(),
              },
            ],
      }));
      return { ok: true, message: exists ? 'برچسب حذف شد.' : 'برچسب متصل شد.' };
    },
    [activeWorkspaceId, repo.koAssetTagAssignments, updateRepo]
  );

  const addAssetUsageRef = useCallback(
    (input: {
      assetId: string;
      sourceModule: AssetUsageSourceModule;
      sourceEntityType: string;
      sourceEntityId: string;
      sourceEntityTitle: string;
      usageType: string;
    }): KoOutcome => {
      const id = makeId('ausg');
      const rec: AssetUsageReference = {
        id,
        workspaceId: activeWorkspaceId,
        assetId: input.assetId,
        assetVersionId: null,
        sourceModule: input.sourceModule,
        sourceEntityType: input.sourceEntityType,
        sourceEntityId: input.sourceEntityId,
        sourceEntityTitle: sanitizePlainText(input.sourceEntityTitle),
        usageType: input.usageType,
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({ ...prev, koAssetUsageRefs: [...(prev.koAssetUsageRefs ?? []), rec] }));
      return { ok: true, message: 'ارجاع مصرف دارایی ثبت شد.', id };
    },
    [activeWorkspaceId, updateRepo]
  );

  const createAssetMetadataDefinition = useCallback(
    (label: string, fieldType: AssetMetadataDefinition['fieldType'], required: boolean): KoOutcome => {
      const clean = sanitizePlainText(label);
      if (!clean) return { ok: false, message: 'نام فیلد فراداده الزامی است.' };
      const id = makeId('amdef');
      const def: AssetMetadataDefinition = {
        id,
        workspaceId: activeWorkspaceId,
        fieldKey: normalizeTagKey(clean) || id,
        label: clean,
        fieldType,
        required,
      };
      updateRepo((prev) => ({
        ...prev,
        koAssetMetadataDefinitions: [...(prev.koAssetMetadataDefinitions ?? []), def],
      }));
      return { ok: true, message: `فیلد فراداده «${clean}» اضافه شد.`, id };
    },
    [activeWorkspaceId, updateRepo]
  );

  const exportDamMetadataJson = useCallback((): string => {
    return JSON.stringify(
      {
        exportedAt: nowIso(),
        exportFormat: 'tadbir_dam_metadata_v13',
        honestyNote: 'This export contains structured DAM metadata, versions, rights, and usage references only (no binary files).',
        workspaceId: activeWorkspaceId,
        assets,
        versions: assetVersions,
        rights: assetRights,
        usageRefs: assetUsageRefs,
      },
      null,
      2
    );
  }, [activeWorkspaceId, assets, assetVersions, assetRights, assetUsageRefs]);

  /* ==================== PART III: CONTENT OPERATIONS MUTATIONS ==================== */

  const createContentIdea = useCallback(
    (input: {
      title: string;
      description: string;
      suggestedContentTypeId: string;
      suggestedChannelType: ContentChannelType;
      sourceType?: ContentIdea['sourceType'];
      sourceId?: string | null;
      sourceLabel?: string | null;
    }): KoOutcome => {
      const clean = sanitizePlainText(input.title);
      if (!clean) return { ok: false, message: 'عنوان ایده محتوا الزامی است.' };
      const id = makeId('cidea');
      const ts = nowIso();
      const seq = (repo.koContentIdeas ?? []).filter((i) => i.workspaceId === activeWorkspaceId).length + 1;
      const idea: ContentIdea = {
        id,
        workspaceId: activeWorkspaceId,
        ideaCode: `IDEA-${String(seq).padStart(3, '0')}`,
        title: clean,
        description: sanitizePlainText(input.description),
        sourceType: input.sourceType ?? 'manual',
        sourceId: input.sourceId ?? null,
        sourceLabel: input.sourceLabel ?? null,
        suggestedContentTypeId: input.suggestedContentTypeId || contentTypes[0]?.id || 'ctype-article',
        suggestedChannelType: input.suggestedChannelType,
        ownerUserId: actorUserId,
        ownerName: actorName,
        status: 'new',
        rejectionReason: null,
        convertedContentItemId: null,
        createdAt: ts,
        updatedAt: ts,
      };
      updateRepo((prev) => ({
        ...prev,
        koContentIdeas: [idea, ...(prev.koContentIdeas ?? [])],
        koContentAuditEvents: addContentAudit(
          prev.koContentAuditEvents ?? [],
          'idea',
          id,
          'idea_created',
          `ایده ${idea.ideaCode} («${clean}») ثبت شد.`
        ),
      }));
      return { ok: true, message: `ایده ${idea.ideaCode} ثبت شد.`, id };
    },
    [activeWorkspaceId, actorUserId, actorName, contentTypes, repo.koContentIdeas, updateRepo]
  );

  const updateContentIdeaStatus = useCallback(
    (ideaId: string, status: ContentIdeaStatus, rejectionReason?: string): KoOutcome => {
      updateRepo((prev) => ({
        ...prev,
        koContentIdeas: (prev.koContentIdeas ?? []).map((i) =>
          i.id === ideaId
            ? {
                ...i,
                status,
                rejectionReason: status === 'rejected' ? sanitizePlainText(rejectionReason || '') : i.rejectionReason,
                updatedAt: nowIso(),
              }
            : i
        ),
      }));
      return { ok: true, message: 'وضعیت ایده به‌روزرسانی شد.' };
    },
    [updateRepo]
  );

  /** Idempotent conversion of a ContentIdea into a ContentItem + Brief + Revision v1 + Checklist */
  const convertIdeaToContentItem = useCallback(
    (ideaId: string, templateId?: string | null): KoOutcome => {
      const idea = contentIdeas.find((i) => i.id === ideaId);
      if (!idea) return { ok: false, message: 'ایده یافت نشد.' };
      if (idea.convertedContentItemId) {
        return {
          ok: false,
          message: 'این ایده قبلاً به آیتم محتوایی تبدیل شده است (جلوگیری از ایجاد رکورد تکراری).',
          id: idea.convertedContentItemId,
        };
      }

      const tpl = templateId ? contentTemplates.find((t) => t.id === templateId) : undefined;
      const itemId = makeId('cnt');
      const revId = makeId('crev');
      const briefId = makeId('cbrf');
      const chkId = makeId('cchk');
      const ts = nowIso();
      const seq = (repo.koContentItems ?? []).filter((c) => c.workspaceId === activeWorkspaceId).length + 1;
      const code = `CNT-${String(seq).padStart(3, '0')}`;

      const item: ContentItem = {
        id: itemId,
        workspaceId: activeWorkspaceId,
        contentCode: code,
        title: idea.title,
        summary: idea.description,
        contentTypeId: tpl?.contentTypeId ?? idea.suggestedContentTypeId,
        categoryId: contentCategories[0]?.id ?? null,
        primaryOwnerUserId: actorUserId,
        primaryOwnerName: actorName,
        campaignId: idea.sourceType === 'campaign' ? idea.sourceId : null,
        projectId: null,
        eventId: idea.sourceType === 'event' ? idea.sourceId : null,
        sourceIdeaId: idea.id,
        sourceNoteId: idea.sourceType === 'note' ? idea.sourceId : null,
        currentRevisionId: revId,
        approvedRevisionId: null,
        editorialStatus: 'briefing',
        publicationStatus: 'not_scheduled',
        priority: 'medium',
        visibility: 'workspace',
        plannedPublicationAt: null,
        tags: [],
        linkedTaskIds: [],
        linkedNoteIds: idea.sourceType === 'note' && idea.sourceId ? [idea.sourceId] : [],
        createdAt: ts,
        updatedAt: ts,
        archivedAt: null,
      };

      const brief: ContentBrief = {
        id: briefId,
        workspaceId: activeWorkspaceId,
        contentItemId: itemId,
        purpose: tpl?.defaultBriefTemplate.purpose || `تبدیل ایده ${idea.ideaCode} به محتوای رسمی`,
        targetAudience: tpl?.defaultBriefTemplate.targetAudience || 'مخاطبان هدف فضای کاری',
        keyMessages: idea.description,
        desiredOutcome: 'انتشار استاندارد پس از تأیید تحریریه و بررسی حقوق دارایی‌ها',
        contentRequirements: tpl?.defaultBriefTemplate.contentRequirements || 'رعایت لحن برند و استاندارد ویراستاری',
        relevantKeywords: [],
        channelRequirements: `کانال پیشنهادی: ${idea.suggestedChannelType}`,
        references: idea.sourceLabel || '',
        dueAt: nowDate,
        preparedByUserId: actorUserId,
        preparedByName: actorName,
        status: 'draft',
        updatedAt: ts,
      };

      const rev: ContentRevision = {
        id: revId,
        workspaceId: activeWorkspaceId,
        contentItemId: itemId,
        versionNumber: 1,
        titleSnapshot: item.title,
        summarySnapshot: item.summary,
        bodySnapshot: tpl
          ? cloneStructuredDocumentFresh(tpl.suggestedOutline)
          : {
              format: 'tadbir_blocks_v1',
              blocks: [
                { id: makeId('blk'), type: 'heading', level: 1, text: item.title },
                { id: makeId('blk'), type: 'paragraph', text: item.summary || 'پیش‌نویس اولیه محتوا...' },
              ],
            },
        metadataSnapshot: {
          categoryId: item.categoryId,
          tags: [],
          contentTypeId: item.contentTypeId,
        },
        isLockedApprovedSnapshot: false,
        createdByUserId: actorUserId,
        createdByName: actorName,
        createdAt: ts,
        changeSummary: `ایجاد نسخه v1 از ایده ${idea.ideaCode}`,
      };

      const checklistLabels = tpl?.defaultChecklistLabels ?? [
        'تطابق محتوا با اهداف بریف تحریریه',
        'بازبینی املا، نگارش و لحن برند',
        'بررسی اعتبار مجوز و حقوق مصرف دارایی‌های DAM متصل',
      ];
      const checklist: ContentEditorialChecklist = {
        id: chkId,
        workspaceId: activeWorkspaceId,
        contentItemId: itemId,
        items: checklistLabels.map((lbl, idx) => ({
          id: `chk-${itemId}-${idx + 1}`,
          label: lbl,
          required: true,
          checked: false,
          checkedByName: null,
          checkedAt: null,
        })),
        updatedAt: ts,
      };

      updateRepo((prev) => ({
        ...prev,
        koContentIdeas: (prev.koContentIdeas ?? []).map((i) =>
          i.id === idea.id
            ? { ...i, status: 'converted', convertedContentItemId: itemId, updatedAt: ts }
            : i
        ),
        koContentItems: [item, ...(prev.koContentItems ?? [])],
        koContentBriefs: [...(prev.koContentBriefs ?? []), brief],
        koContentRevisions: [...(prev.koContentRevisions ?? []), rev],
        koContentChecklists: [...(prev.koContentChecklists ?? []), checklist],
        koContentAuditEvents: addContentAudit(
          prev.koContentAuditEvents ?? [],
          'content_item',
          itemId,
          'converted_from_idea',
          `آیتم محتوا ${code} از ایده ${idea.ideaCode} ایجاد شد.`
        ),
      }));

      return { ok: true, message: `آیتم محتوایی ${code} با بریف و نسخه v1 ایجاد شد.`, id: itemId };
    },
    [
      activeWorkspaceId,
      actorUserId,
      actorName,
      contentCategories,
      contentIdeas,
      contentTemplates,
      nowDate,
      repo.koContentItems,
      updateRepo,
    ]
  );

  const createContentItemDirect = useCallback(
    (input: {
      title: string;
      summary: string;
      contentTypeId: string;
      categoryId: string | null;
      priority: ContentPriority;
      templateId?: string | null;
      campaignId?: string | null;
      projectId?: string | null;
      eventId?: string | null;
    }): KoOutcome => {
      const cleanTitle = sanitizePlainText(input.title);
      if (!cleanTitle) return { ok: false, message: 'عنوان محتوا الزامی است.' };
      const tpl = input.templateId ? contentTemplates.find((t) => t.id === input.templateId) : undefined;
      const itemId = makeId('cnt');
      const revId = makeId('crev');
      const briefId = makeId('cbrf');
      const chkId = makeId('cchk');
      const ts = nowIso();
      const seq = (repo.koContentItems ?? []).filter((c) => c.workspaceId === activeWorkspaceId).length + 1;
      const code = `CNT-${String(seq).padStart(3, '0')}`;

      const item: ContentItem = {
        id: itemId,
        workspaceId: activeWorkspaceId,
        contentCode: code,
        title: cleanTitle,
        summary: sanitizePlainText(input.summary),
        contentTypeId: tpl?.contentTypeId ?? input.contentTypeId,
        categoryId: input.categoryId,
        primaryOwnerUserId: actorUserId,
        primaryOwnerName: actorName,
        campaignId: input.campaignId ?? null,
        projectId: input.projectId ?? null,
        eventId: input.eventId ?? null,
        sourceIdeaId: null,
        sourceNoteId: null,
        currentRevisionId: revId,
        approvedRevisionId: null,
        editorialStatus: 'draft',
        publicationStatus: 'not_scheduled',
        priority: input.priority,
        visibility: 'workspace',
        plannedPublicationAt: null,
        tags: [],
        linkedTaskIds: [],
        linkedNoteIds: [],
        createdAt: ts,
        updatedAt: ts,
        archivedAt: null,
      };

      const brief: ContentBrief = {
        id: briefId,
        workspaceId: activeWorkspaceId,
        contentItemId: itemId,
        purpose: tpl?.defaultBriefTemplate.purpose || '',
        targetAudience: tpl?.defaultBriefTemplate.targetAudience || '',
        keyMessages: sanitizePlainText(input.summary),
        desiredOutcome: '',
        contentRequirements: tpl?.defaultBriefTemplate.contentRequirements || '',
        relevantKeywords: [],
        channelRequirements: '',
        references: '',
        dueAt: nowDate,
        preparedByUserId: actorUserId,
        preparedByName: actorName,
        status: 'draft',
        updatedAt: ts,
      };

      const rev: ContentRevision = {
        id: revId,
        workspaceId: activeWorkspaceId,
        contentItemId: itemId,
        versionNumber: 1,
        titleSnapshot: cleanTitle,
        summarySnapshot: item.summary,
        bodySnapshot: tpl
          ? cloneStructuredDocumentFresh(tpl.suggestedOutline)
          : {
              format: 'tadbir_blocks_v1',
              blocks: [
                { id: makeId('blk'), type: 'heading', level: 1, text: cleanTitle },
                { id: makeId('blk'), type: 'paragraph', text: item.summary || '' },
              ],
            },
        metadataSnapshot: {
          categoryId: input.categoryId,
          tags: [],
          contentTypeId: item.contentTypeId,
        },
        isLockedApprovedSnapshot: false,
        createdByUserId: actorUserId,
        createdByName: actorName,
        createdAt: ts,
        changeSummary: tpl ? `ایجاد از قالب «${tpl.name}»` : 'ایجاد پیش‌نویس نسخه v1',
      };

      const checklistLabels = tpl?.defaultChecklistLabels ?? [
        'بازبینی املا، لحن و ساختار متن',
        'تأیید حقوق مصرف دارایی‌های DAM متصل',
        'انطباق با بریف و پیام‌های کلیدی',
      ];
      const checklist: ContentEditorialChecklist = {
        id: chkId,
        workspaceId: activeWorkspaceId,
        contentItemId: itemId,
        items: checklistLabels.map((lbl, idx) => ({
          id: `chk-${itemId}-${idx + 1}`,
          label: lbl,
          required: true,
          checked: false,
          checkedByName: null,
          checkedAt: null,
        })),
        updatedAt: ts,
      };

      updateRepo((prev) => ({
        ...prev,
        koContentItems: [item, ...(prev.koContentItems ?? [])],
        koContentBriefs: [...(prev.koContentBriefs ?? []), brief],
        koContentRevisions: [...(prev.koContentRevisions ?? []), rev],
        koContentChecklists: [...(prev.koContentChecklists ?? []), checklist],
        koContentAuditEvents: addContentAudit(
          prev.koContentAuditEvents ?? [],
          'content_item',
          itemId,
          'content_created',
          `محتوای ${code} («${cleanTitle}») ایجاد شد.`
        ),
      }));

      return { ok: true, message: `آیتم محتوا ${code} ایجاد شد.`, id: itemId };
    },
    [activeWorkspaceId, actorUserId, actorName, contentTemplates, nowDate, repo.koContentItems, updateRepo]
  );

  /** Saves a NEW ContentRevision; never mutates an approved locked revision & invalidates prior approval for the new draft */
  const saveNewContentRevision = useCallback(
    (input: {
      contentItemId: string;
      title: string;
      summary: string;
      bodySnapshot: StructuredDocument;
      changeSummary: string;
    }): KoOutcome => {
      const item = contentItems.find((c) => c.id === input.contentItemId);
      if (!item) return { ok: false, message: 'آیتم محتوا یافت نشد.' };
      const revs = contentRevisions.filter((r) => r.contentItemId === item.id);
      const maxVer = revs.reduce((acc, r) => Math.max(acc, r.versionNumber), 0);
      const revId = makeId('crev');
      const ts = nowIso();
      const cleanTitle = sanitizePlainText(input.title) || item.title;
      const cleanSummary = sanitizePlainText(input.summary);

      const newRev: ContentRevision = {
        id: revId,
        workspaceId: activeWorkspaceId,
        contentItemId: item.id,
        versionNumber: maxVer + 1,
        titleSnapshot: cleanTitle,
        summarySnapshot: cleanSummary,
        bodySnapshot: JSON.parse(JSON.stringify(input.bodySnapshot)) as StructuredDocument,
        metadataSnapshot: {
          categoryId: item.categoryId,
          tags: item.tags,
          contentTypeId: item.contentTypeId,
        },
        isLockedApprovedSnapshot: false,
        createdByUserId: actorUserId,
        createdByName: actorName,
        createdAt: ts,
        changeSummary: sanitizePlainText(input.changeSummary) || `ایجاد نسخه v${maxVer + 1}`,
      };

      // Note: If item was previously 'approved', creating a new revision moves editorialStatus back to 'in_production'
      // so the NEW revision explicitly requires fresh version-specific approval!
      const nextEditorialStatus: ContentEditorialStatus =
        item.editorialStatus === 'approved' ? 'in_production' : item.editorialStatus === 'idea' || item.editorialStatus === 'briefing' ? 'draft' : item.editorialStatus;

      updateRepo((prev) => ({
        ...prev,
        koContentRevisions: [...(prev.koContentRevisions ?? []), newRev],
        koContentItems: (prev.koContentItems ?? []).map((c) =>
          c.id === item.id
            ? {
                ...c,
                title: cleanTitle,
                summary: cleanSummary,
                currentRevisionId: revId,
                editorialStatus: nextEditorialStatus,
                updatedAt: ts,
              }
            : c
        ),
        koContentAuditEvents: addContentAudit(
          prev.koContentAuditEvents ?? [],
          'revision',
          revId,
          'revision_created',
          `نسخه v${newRev.versionNumber} برای محتوای ${item.contentCode} ثبت شد (نیازمند تأیید اختصاصی همین نسخه).`
        ),
      }));

      return {
        ok: true,
        message: `نسخه جدید v${newRev.versionNumber} ذخیره شد. تأیید نسخه‌های قبلی برای این نسخه اعمال نمی‌شود.`,
        id: revId,
      };
    },
    [activeWorkspaceId, actorUserId, actorName, contentItems, contentRevisions, updateRepo]
  );

  const updateContentBrief = useCallback(
    (contentItemId: string, patch: Partial<Omit<ContentBrief, 'id' | 'workspaceId' | 'contentItemId'>>): KoOutcome => {
      const existing = contentBriefs.find((b) => b.contentItemId === contentItemId);
      const ts = nowIso();
      if (!existing) {
        const id = makeId('cbrf');
        const created: ContentBrief = {
          id,
          workspaceId: activeWorkspaceId,
          contentItemId,
          purpose: patch.purpose ?? '',
          targetAudience: patch.targetAudience ?? '',
          keyMessages: patch.keyMessages ?? '',
          desiredOutcome: patch.desiredOutcome ?? '',
          contentRequirements: patch.contentRequirements ?? '',
          relevantKeywords: patch.relevantKeywords ?? [],
          channelRequirements: patch.channelRequirements ?? '',
          references: patch.references ?? '',
          dueAt: patch.dueAt ?? nowDate,
          preparedByUserId: actorUserId,
          preparedByName: actorName,
          status: patch.status ?? 'draft',
          updatedAt: ts,
        };
        updateRepo((prev) => ({ ...prev, koContentBriefs: [...(prev.koContentBriefs ?? []), created] }));
        return { ok: true, message: 'بریف محتوا ایجاد شد.' };
      }
      updateRepo((prev) => ({
        ...prev,
        koContentBriefs: (prev.koContentBriefs ?? []).map((b) =>
          b.id === existing.id ? { ...b, ...patch, updatedAt: ts } : b
        ),
      }));
      return { ok: true, message: 'بریف تحریریه ذخیره شد.' };
    },
    [activeWorkspaceId, actorUserId, actorName, contentBriefs, nowDate, updateRepo]
  );

  const updateContentItemMeta = useCallback(
    (
      contentItemId: string,
      patch: Partial<
        Pick<
          ContentItem,
          | 'editorialStatus'
          | 'priority'
          | 'categoryId'
          | 'campaignId'
          | 'projectId'
          | 'eventId'
          | 'tags'
          | 'visibility'
        >
      >
    ): KoOutcome => {
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        koContentItems: (prev.koContentItems ?? []).map((c) =>
          c.id === contentItemId
            ? {
                ...c,
                ...patch,
                archivedAt: patch.editorialStatus === 'archived' ? ts : c.archivedAt,
                updatedAt: ts,
              }
            : c
        ),
      }));
      return { ok: true, message: 'تنظیمات محتوا به‌روزرسانی شد.' };
    },
    [updateRepo]
  );

  const toggleContentChecklistItem = useCallback(
    (contentItemId: string, checkItemId: string): KoOutcome => {
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        koContentChecklists: (prev.koContentChecklists ?? []).map((chk) =>
          chk.contentItemId === contentItemId
            ? {
                ...chk,
                updatedAt: ts,
                items: chk.items.map((it) =>
                  it.id === checkItemId
                    ? {
                        ...it,
                        checked: !it.checked,
                        checkedByName: !it.checked ? actorName : null,
                        checkedAt: !it.checked ? ts : null,
                      }
                    : it
                ),
              }
            : chk
        ),
      }));
      return { ok: true, message: 'چک‌لیست کیفیت به‌روزرسانی شد.' };
    },
    [actorName, updateRepo]
  );

  const addContentAssignment = useCallback(
    (contentItemId: string, userId: string, role: ContentAssignmentRole, dueAt: string | null): KoOutcome => {
      const viewer = KO_DEMO_VIEWERS.find((v) => v.userId === userId);
      if (!viewer) return { ok: false, message: 'کاربر انتخاب‌شده معتبر نیست.' };
      const id = makeId('casg');
      const rec: ContentAssignment = {
        id,
        workspaceId: activeWorkspaceId,
        contentItemId,
        userId: viewer.userId,
        userName: viewer.name,
        role,
        assignedAt: nowIso(),
        dueAt,
        status: 'active',
      };
      updateRepo((prev) => ({
        ...prev,
        koContentAssignments: [...(prev.koContentAssignments ?? []), rec],
      }));
      return { ok: true, message: `نقش «${role}» به ${viewer.name} تخصیص داده شد.`, id };
    },
    [activeWorkspaceId, updateRepo]
  );

  const createContentVariant = useCallback(
    (input: {
      contentItemId: string;
      targetChannelId: string | null;
      variantType: ContentVariantType;
      title: string;
      contentSnapshot: string;
    }): KoOutcome => {
      const item = contentItems.find((c) => c.id === input.contentItemId);
      if (!item) return { ok: false, message: 'محتوا یافت نشد.' };
      const cleanTitle = sanitizePlainText(input.title);
      if (!cleanTitle) return { ok: false, message: 'عنوان نسخه کانالی الزامی است.' };
      const id = makeId('cvar');
      const ts = nowIso();
      const variant: ContentVariant = {
        id,
        workspaceId: activeWorkspaceId,
        contentItemId: item.id,
        sourceRevisionId: item.currentRevisionId,
        targetChannelId: input.targetChannelId,
        variantType: input.variantType,
        title: cleanTitle,
        contentSnapshot: sanitizePlainText(input.contentSnapshot),
        status: 'draft',
        createdAt: ts,
        updatedAt: ts,
      };
      updateRepo((prev) => ({
        ...prev,
        koContentVariants: [variant, ...(prev.koContentVariants ?? [])],
      }));
      return { ok: true, message: `نسخه کانالی «${cleanTitle}» ایجاد شد.`, id };
    },
    [activeWorkspaceId, contentItems, updateRepo]
  );

  const linkDamAssetToContent = useCallback(
    (contentItemId: string, assetId: string, usageRole: ContentAssetUsageRole, assetVersionId: string | null = null): KoOutcome => {
      const item = contentItems.find((c) => c.id === contentItemId);
      const asset = assets.find((a) => a.id === assetId);
      if (!item || !asset) return { ok: false, message: 'محتوا یا دارایی DAM یافت نشد.' };
      const exists = contentAssetLinks.find(
        (l) => l.contentItemId === contentItemId && l.assetId === assetId && l.usageRole === usageRole
      );
      if (exists) return { ok: false, message: 'این دارایی با همین نقش قبلاً متصل شده است.' };
      const linkId = makeId('calnk');
      const ts = nowIso();
      const link: ContentAssetLink = {
        id: linkId,
        workspaceId: activeWorkspaceId,
        contentItemId,
        assetId,
        assetVersionId,
        usageRole,
        createdAt: ts,
      };
      const usageRef: AssetUsageReference = {
        id: `usage-cnt-${linkId}`,
        workspaceId: activeWorkspaceId,
        assetId,
        assetVersionId,
        sourceModule: 'content',
        sourceEntityType: 'content_item',
        sourceEntityId: contentItemId,
        sourceEntityTitle: item.title,
        usageType: usageRole,
        createdAt: ts,
      };
      updateRepo((prev) => ({
        ...prev,
        koContentAssetLinks: [...(prev.koContentAssetLinks ?? []), link],
        koAssetUsageRefs: [...(prev.koAssetUsageRefs ?? []), usageRef],
        koContentAuditEvents: addContentAudit(
          prev.koContentAuditEvents ?? [],
          'asset_link',
          linkId,
          'dam_asset_linked',
          `دارایی ${asset.assetCode} با نقش ${usageRole} به محتوای ${item.contentCode} متصل شد.`
        ),
      }));
      return { ok: true, message: `دارایی «${asset.title}» متصل و در نقشه مصرف DAM ثبت شد.`, id: linkId };
    },
    [activeWorkspaceId, assets, contentAssetLinks, contentItems, updateRepo]
  );

  const unlinkDamAssetFromContent = useCallback(
    (linkId: string): KoOutcome => {
      const link = contentAssetLinks.find((l) => l.id === linkId);
      if (!link) return { ok: false, message: 'پیوند دارایی یافت نشد.' };
      updateRepo((prev) => ({
        ...prev,
        koContentAssetLinks: (prev.koContentAssetLinks ?? []).filter((l) => l.id !== linkId),
        koAssetUsageRefs: (prev.koAssetUsageRefs ?? []).filter(
          (u) =>
            !(
              u.sourceModule === 'content' &&
              u.sourceEntityId === link.contentItemId &&
              u.assetId === link.assetId &&
              u.usageType === link.usageRole
            )
        ),
      }));
      return { ok: true, message: 'اتصال دارایی برداشته شد و ارجاع DAM به‌روزرسانی گردید.' };
    },
    [contentAssetLinks, updateRepo]
  );

  const submitContentForReview = useCallback(
    (contentItemId: string, reviewerUserId: string, noteText: string): KoOutcome => {
      const item = contentItems.find((c) => c.id === contentItemId);
      if (!item) return { ok: false, message: 'آیتم محتوا یافت نشد.' };
      const reviewer = KO_DEMO_VIEWERS.find((v) => v.userId === reviewerUserId) ?? KO_DEMO_VIEWERS[1];
      const ts = nowIso();
      const wfTaskId = makeId('crevreq');
      const inboxItem: WorkflowActionInboxItem = {
        id: makeId('wfinb'),
        workspaceId: activeWorkspaceId,
        workflowInstanceId: `wf-content-${item.id}`,
        workflowTaskId: wfTaskId,
        title: `تأیید تحریریه محتوا: ${item.title}`,
        detail: `${item.contentCode} — ارسال توسط ${actorName}. ${noteText || ''}`,
        assigneeUserId: reviewer.userId,
        status: 'open',
        createdAt: ts,
        resolvedAt: null,
      };
      updateRepo((prev) => ({
        ...prev,
        koContentItems: (prev.koContentItems ?? []).map((c) =>
          c.id === item.id ? { ...c, editorialStatus: 'in_review', updatedAt: ts } : c
        ),
        workflowActionInboxItems: [inboxItem, ...(prev.workflowActionInboxItems ?? [])],
        koContentAuditEvents: addContentAudit(
          prev.koContentAuditEvents ?? [],
          'review',
          item.id,
          'submitted_for_review',
          `نسخه جاری محتوای ${item.contentCode} برای بازبینی به ${reviewer.name} ارسال شد.`
        ),
      }));
      return { ok: true, message: `محتوا به وضعیت «در حال بازبینی» رفت و کارتابل ${reviewer.name} اطلاع‌رسانی شد.` };
    },
    [activeWorkspaceId, actorName, contentItems, updateRepo]
  );

  /** Records a VERSION-SPECIFIC editorial review; approving locks that exact ContentRevision snapshot */
  const recordContentReviewDecision = useCallback(
    (input: {
      contentItemId: string;
      contentRevisionId: string;
      reviewType: ContentReview['reviewType'];
      decision: ContentReview['decision'];
      comments: string;
    }): KoOutcome => {
      const item = contentItems.find((c) => c.id === input.contentItemId);
      const rev = contentRevisions.find(
        (r) => r.id === input.contentRevisionId && r.contentItemId === input.contentItemId
      );
      if (!item || !rev) return { ok: false, message: 'محتوا یا نسخه تحریریه یافت نشد.' };

      const id = makeId('crevdec');
      const ts = nowIso();
      const review: ContentReview = {
        id,
        workspaceId: activeWorkspaceId,
        contentItemId: item.id,
        contentRevisionId: rev.id,
        reviewerUserId: actorUserId,
        reviewerName: actorName,
        reviewType: input.reviewType,
        decision: input.decision,
        comments: sanitizePlainText(input.comments),
        workflowInstanceId: `wf-content-${item.id}`,
        reviewedAt: ts,
      };

      const nextStatus: ContentEditorialStatus =
        input.decision === 'approve'
          ? 'approved'
          : input.decision === 'request_changes'
            ? 'changes_requested'
            : input.decision === 'reject'
              ? 'rejected'
              : item.editorialStatus;

      updateRepo((prev) => ({
        ...prev,
        koContentReviews: [review, ...(prev.koContentReviews ?? [])],
        koContentRevisions: (prev.koContentRevisions ?? []).map((r) =>
          r.id === rev.id && input.decision === 'approve'
            ? { ...r, isLockedApprovedSnapshot: true }
            : r
        ),
        koContentItems: (prev.koContentItems ?? []).map((c) =>
          c.id === item.id
            ? {
                ...c,
                editorialStatus: nextStatus,
                approvedRevisionId: input.decision === 'approve' ? rev.id : c.approvedRevisionId,
                updatedAt: ts,
              }
            : c
        ),
        workflowActionInboxItems: (prev.workflowActionInboxItems ?? []).map((w) =>
          w.workflowInstanceId === `wf-content-${item.id}` && w.status === 'open'
            ? { ...w, status: 'resolved', resolvedAt: ts }
            : w
        ),
        koContentAuditEvents: addContentAudit(
          prev.koContentAuditEvents ?? [],
          'review',
          id,
          `review_${input.decision}`,
          `تصمیم ${input.decision} برای نسخه v${rev.versionNumber} محتوای ${item.contentCode} ثبت شد.`
        ),
      }));

      return {
        ok: true,
        message:
          input.decision === 'approve'
            ? `نسخه v${rev.versionNumber} تأیید و به‌عنوان Snapshot رسمی قفل شد.`
            : `تصمیم بازبینی روی نسخه v${rev.versionNumber} ثبت شد.`,
        id,
      };
    },
    [activeWorkspaceId, actorUserId, actorName, contentItems, contentRevisions, updateRepo]
  );

  const createContentChannel = useCallback(
    (name: string, channelType: ContentChannelType, audienceLabel: string, requiresRightsCheck: boolean): KoOutcome => {
      const clean = sanitizePlainText(name);
      if (!clean) return { ok: false, message: 'نام کانال انتشار الزامی است.' };
      const id = makeId('cchn');
      const channel: ContentChannel = {
        id,
        workspaceId: activeWorkspaceId,
        name: clean,
        channelType,
        status: 'active',
        configurationMetadata: {
          audienceLabel: sanitizePlainText(audienceLabel),
          requiresRightsCheck,
          integrationState: 'organizational_target_only',
        },
        createdAt: nowIso(),
      };
      updateRepo((prev) => ({ ...prev, koContentChannels: [...(prev.koContentChannels ?? []), channel] }));
      return { ok: true, message: `کانال «${clean}» به فهرست اهداف انتشار اضافه شد.`, id };
    },
    [activeWorkspaceId, updateRepo]
  );

  /** Authoritative ContentPublicationPlan creation — automatically projected into /calendar with zero duplication */
  const createPublicationPlan = useCallback(
    (input: {
      contentItemId: string;
      targetChannelId: string;
      plannedAt: string; // YYYY-MM-DD or YYYY-MM-DDTHH:mm
      notes: string;
    }): KoOutcome => {
      const item = contentItems.find((c) => c.id === input.contentItemId);
      const channel = contentChannels.find((ch) => ch.id === input.targetChannelId);
      if (!item || !channel) return { ok: false, message: 'محتوا یا کانال انتخاب‌شده یافت نشد.' };
      if (!input.plannedAt.trim()) return { ok: false, message: 'تاریخ برنامه‌ریزی انتشار الزامی است.' };

      const id = makeId('cplan');
      const ts = nowIso();
      const plan: ContentPublicationPlan = {
        id,
        workspaceId: activeWorkspaceId,
        contentItemId: item.id,
        contentRevisionId: item.approvedRevisionId ?? item.currentRevisionId,
        targetChannelId: channel.id,
        plannedAt: input.plannedAt.trim(),
        timezone: settings.defaultTimezone,
        assignedPublisherUserId: actorUserId,
        assignedPublisherName: actorName,
        status: 'planned',
        calendarEntryId: `proj-cplan-${id}`,
        notes: sanitizePlainText(input.notes),
        createdAt: ts,
        updatedAt: ts,
      };

      updateRepo((prev) => {
        const nextPlans = [plan, ...(prev.koContentPublicationPlans ?? [])];
        const nextPubStatus = deriveAggregatePublicationStatus(
          item.id,
          nextPlans,
          prev.koContentPublications ?? []
        );
        return {
          ...prev,
          koContentPublicationPlans: nextPlans,
          koContentItems: (prev.koContentItems ?? []).map((c) =>
            c.id === item.id
              ? { ...c, plannedPublicationAt: plan.plannedAt, publicationStatus: nextPubStatus, updatedAt: ts }
              : c
          ),
          koContentAuditEvents: addContentAudit(
            prev.koContentAuditEvents ?? [],
            'plan',
            id,
            'plan_created',
            `برنامه انتشار ${item.contentCode} در کانال «${channel.name}» برای ${plan.plannedAt} ثبت و به تقویم همگام شد.`
          ),
        };
      });

      return { ok: true, message: 'برنامه انتشار ثبت و به‌صورت خودکار در تقویم اصلی نمایش داده شد.', id };
    },
    [activeWorkspaceId, actorUserId, actorName, contentChannels, contentItems, settings.defaultTimezone, updateRepo]
  );

  const rescheduleOrUpdatePlan = useCallback(
    (planId: string, patch: { plannedAt?: string; status?: PublicationPlanStatus; notes?: string }): KoOutcome => {
      const plan = contentPublicationPlans.find((p) => p.id === planId);
      if (!plan) return { ok: false, message: 'برنامه انتشار یافت نشد.' };
      const ts = nowIso();
      updateRepo((prev) => {
        const nextPlans = (prev.koContentPublicationPlans ?? []).map((p) =>
          p.id === planId
            ? {
                ...p,
                plannedAt: patch.plannedAt ?? p.plannedAt,
                status: patch.status ?? p.status,
                notes: patch.notes !== undefined ? sanitizePlainText(patch.notes) : p.notes,
                updatedAt: ts,
              }
            : p
        );
        const nextPubStatus = deriveAggregatePublicationStatus(
          plan.contentItemId,
          nextPlans,
          prev.koContentPublications ?? []
        );
        return {
          ...prev,
          koContentPublicationPlans: nextPlans,
          koContentItems: (prev.koContentItems ?? []).map((c) =>
            c.id === plan.contentItemId
              ? {
                  ...c,
                  plannedPublicationAt: patch.plannedAt ?? c.plannedPublicationAt,
                  publicationStatus: nextPubStatus,
                  updatedAt: ts,
                }
              : c
          ),
        };
      });
      return { ok: true, message: 'برنامه انتشار و تقویم همگام‌شده به‌روزرسانی شد.' };
    },
    [contentPublicationPlans, updateRepo]
  );

  /** Executes publication through the strict Editorial Quality & DAM Rights Gate with honest mode separation */
  const executeContentPublication = useCallback(
    (input: {
      contentItemId: string;
      channelId: string;
      publicationPlanId?: string | null;
      publicationMode: ContentPublicationMode;
      externalReference: string;
      evidenceNote: string;
    }): KoOutcome & { blockingErrors?: string[] } => {
      const item = contentItems.find((c) => c.id === input.contentItemId);
      const channel = contentChannels.find((ch) => ch.id === input.channelId);
      if (!item || !channel) return { ok: false, message: 'محتوا یا کانال یافت نشد.' };

      const rev = contentRevisions.find((r) => r.id === item.currentRevisionId) ?? null;
      const cType = contentTypes.find((t) => t.id === item.contentTypeId) ?? null;
      const checklist = contentChecklists.find((c) => c.contentItemId === item.id) ?? null;

      // 1. Run Editorial Quality & DAM Rights Gate
      const gate = evaluateEditorialQualityGate({
        item,
        revision: rev,
        contentType: cType,
        checklist,
        reviews: contentReviews,
        contentAssetLinks,
        assets,
        versions: assetVersions,
        rights: assetRights,
        targetChannelType: channel.channelType,
        nowDate,
        requireRightsCheck:
          settings.requireRightsCheckBeforePublish || channel.configurationMetadata.requiresRightsCheck,
      });

      if (!gate.passed) {
        return {
          ok: false,
          blockingErrors: gate.blockingErrors,
          message: `انتشار توسط دروازه کیفیت و حقوق مصرف مسدود شد: ${gate.blockingErrors[0]}`,
        };
      }

      // 2. Enforce honest publication mode
      const modeCheck = resolveHonestPublicationStatus({
        mode: input.publicationMode,
        externalReference: input.externalReference,
        hasRealProviderIntegration: false,
      });
      if (!modeCheck.ok || !modeCheck.status) {
        return { ok: false, message: modeCheck.error ?? 'حالت انتشار مجاز نیست.' };
      }

      if (input.externalReference && !isSafeReferenceUrl(input.externalReference)) {
        return { ok: false, message: 'نشانی ارجاع بیرونی معتبر نیست.' };
      }

      const pubId = makeId('cpub');
      const ts = nowIso();
      const pub: ContentPublication = {
        id: pubId,
        workspaceId: activeWorkspaceId,
        contentItemId: item.id,
        contentRevisionId: rev!.id,
        channelId: channel.id,
        publicationPlanId: input.publicationPlanId ?? null,
        publicationMode: input.publicationMode,
        status: modeCheck.status,
        publishedAt: ts,
        externalReference: input.externalReference.trim() || null,
        evidenceNote: sanitizePlainText(input.evidenceNote),
        recordedByUserId: actorUserId,
        recordedByName: actorName,
        withdrawnAt: null,
        withdrawalReason: null,
        createdAt: ts,
      };

      updateRepo((prev) => {
        const nextPubs = [pub, ...(prev.koContentPublications ?? [])];
        const nextPlans = input.publicationPlanId
          ? (prev.koContentPublicationPlans ?? []).map((pl) =>
              pl.id === input.publicationPlanId ? { ...pl, status: 'completed' as const, updatedAt: ts } : pl
            )
          : prev.koContentPublicationPlans ?? [];
        const aggStatus = deriveAggregatePublicationStatus(item.id, nextPlans, nextPubs);
        return {
          ...prev,
          koContentPublications: nextPubs,
          koContentPublicationPlans: nextPlans,
          koContentItems: (prev.koContentItems ?? []).map((c) =>
            c.id === item.id ? { ...c, publicationStatus: aggStatus, updatedAt: ts } : c
          ),
          koContentAuditEvents: addContentAudit(
            prev.koContentAuditEvents ?? [],
            'publication',
            pubId,
            'publication_recorded',
            `انتشار (${modeCheck.status}) برای ${item.contentCode} نسخه v${rev!.versionNumber} در «${channel.name}» ثبت شد.`
          ),
        };
      });

      return {
        ok: true,
        message:
          modeCheck.status === 'simulated_published'
            ? `انتشار شبیه‌سازی‌شده در «${channel.name}» ثبت شد (آزمایشی و غیرمتصل به API بیرونی).`
            : `انتشار با تأیید دستی بیرونی در «${channel.name}» ثبت شد.`,
        id: pubId,
      };
    },
    [
      activeWorkspaceId,
      actorUserId,
      actorName,
      assetRights,
      assets,
      assetVersions,
      contentAssetLinks,
      contentChannels,
      contentChecklists,
      contentItems,
      contentReviews,
      contentRevisions,
      contentTypes,
      nowDate,
      settings.requireRightsCheckBeforePublish,
      updateRepo,
    ]
  );

  /** Withdraws a publication without erasing its audit history */
  const withdrawContentPublication = useCallback(
    (publicationId: string, reason: string): KoOutcome => {
      const pub = contentPublications.find((p) => p.id === publicationId);
      if (!pub) return { ok: false, message: 'سابقه انتشار یافت نشد.' };
      const ts = nowIso();
      updateRepo((prev) => {
        const nextPubs = (prev.koContentPublications ?? []).map((p) =>
          p.id === publicationId
            ? {
                ...p,
                status: 'withdrawn' as const,
                withdrawnAt: ts,
                withdrawalReason: sanitizePlainText(reason) || 'برداشته‌شده توسط تحریریه',
              }
            : p
        );
        const aggStatus = deriveAggregatePublicationStatus(
          pub.contentItemId,
          prev.koContentPublicationPlans ?? [],
          nextPubs
        );
        return {
          ...prev,
          koContentPublications: nextPubs,
          koContentItems: (prev.koContentItems ?? []).map((c) =>
            c.id === pub.contentItemId ? { ...c, publicationStatus: aggStatus, updatedAt: ts } : c
          ),
          koContentAuditEvents: addContentAudit(
            prev.koContentAuditEvents ?? [],
            'publication',
            publicationId,
            'publication_withdrawn',
            `انتشار ${publicationId} با حفظ تاریخچه لغو انتشار (Withdrawn) شد.`
          ),
        };
      });
      return { ok: true, message: 'انتشار با حفظ کامل تاریخچه به وضعیت «برداشته‌شده» تغییر یافت.' };
    },
    [contentPublications, updateRepo]
  );

  /** Records a grounded content performance metric (strictly labeled manual_import or simulated; idempotent by dedupeKey) */
  const recordContentMetric = useCallback(
    (input: {
      publicationId: string;
      metricType: ContentMetricType;
      metricValue: number;
      measuredAt: string;
      sourceType: ContentMetricSourceType;
      sourceReference?: string | null;
    }): KoOutcome => {
      if (input.sourceType === 'verified_provider') {
        return {
          ok: false,
          message: 'ثبت شاخص از «درگاه تأییدشده» نیازمند اتصال واقعی API است؛ از «ورود دستی» یا «شبیه‌سازی‌شده» استفاده کنید.',
        };
      }
      if (!Number.isFinite(input.metricValue) || input.metricValue < 0) {
        return { ok: false, message: 'مقدار شاخص باید عدد غیرمنفی باشد.' };
      }
      const dedupeKey = `${input.publicationId}::${input.metricType}::${input.measuredAt}::${input.sourceType}`;
      const existing = contentMetrics.find((m) => m.dedupeKey === dedupeKey);
      const id = existing?.id ?? makeId('cmet');
      const rec: ContentMetricRecord = {
        id,
        workspaceId: activeWorkspaceId,
        publicationId: input.publicationId,
        metricType: input.metricType,
        metricValue: input.metricValue,
        measuredAt: input.measuredAt || nowDate,
        sourceType: input.sourceType,
        sourceReference: input.sourceReference?.trim() || null,
        recordedByUserId: actorUserId,
        recordedByName: actorName,
        dedupeKey,
      };
      updateRepo((prev) => ({
        ...prev,
        koContentMetrics: existing
          ? (prev.koContentMetrics ?? []).map((m) => (m.id === existing.id ? rec : m))
          : [rec, ...(prev.koContentMetrics ?? [])],
        koContentAuditEvents: addContentAudit(
          prev.koContentAuditEvents ?? [],
          'metric',
          id,
          'metric_recorded',
          `شاخص ${input.metricType} = ${input.metricValue} (${input.sourceType}) ثبت شد.`
        ),
      }));
      return {
        ok: true,
        message: existing ? 'شاخص تکراری همین تاریخ به‌روزرسانی شد.' : 'شاخص عملکرد محتوا ثبت شد.',
        id,
      };
    },
    [activeWorkspaceId, actorUserId, actorName, contentMetrics, nowDate, updateRepo]
  );

  const evaluateSmartCollection = useCallback(
    (col: AssetCollection) =>
      evaluateSmartCollectionAssets({
        collection: col,
        assets,
        tagAssignments: assetTagAssignments,
        rightsRecords: assetRights,
        nowDate,
      }),
    [assets, assetTagAssignments, assetRights, nowDate]
  );

  const getAssetRightsEval = useCallback(
    (asset: DigitalAsset, targetChannelType?: ContentChannelType | null) =>
      evaluateAssetRights({
        asset,
        rightsRecords: assetRights,
        targetChannelType,
        nowDate,
      }),
    [assetRights, nowDate]
  );

  const getContentQualityGate = useCallback(
    (contentItemId: string, targetChannelType?: ContentChannelType | null) => {
      const item = contentItems.find((c) => c.id === contentItemId);
      if (!item) {
        return { passed: false, blockingErrors: ['محتوا یافت نشد.'], warnings: [] };
      }
      const rev = contentRevisions.find((r) => r.id === item.currentRevisionId) ?? null;
      const cType = contentTypes.find((t) => t.id === item.contentTypeId) ?? null;
      const checklist = contentChecklists.find((c) => c.contentItemId === item.id) ?? null;
      return evaluateEditorialQualityGate({
        item,
        revision: rev,
        contentType: cType,
        checklist,
        reviews: contentReviews,
        contentAssetLinks,
        assets,
        versions: assetVersions,
        rights: assetRights,
        targetChannelType,
        nowDate,
        requireRightsCheck: settings.requireRightsCheckBeforePublish,
      });
    },
    [
      assetRights,
      assets,
      assetVersions,
      contentAssetLinks,
      contentChecklists,
      contentItems,
      contentReviews,
      contentRevisions,
      contentTypes,
      nowDate,
      settings.requireRightsCheckBeforePublish,
    ]
  );

  const getContentAssetsHealth = useCallback(
    (contentItemId: string, targetChannelType?: ContentChannelType | null) =>
      evaluateContentLinkedAssetsHealth({
        contentItemId,
        contentAssetLinks,
        assets,
        versions: assetVersions,
        rights: assetRights,
        targetChannelType,
        nowDate,
        requireRightsCheck: settings.requireRightsCheckBeforePublish,
      }),
    [assetRights, assets, assetVersions, contentAssetLinks, nowDate, settings.requireRightsCheckBeforePublish]
  );

  const checkRevisionApproved = useCallback(
    (contentItemId: string, revisionId: string) =>
      isContentRevisionApproved(contentItemId, revisionId, contentReviews),
    [contentReviews]
  );

  return {
    activeWorkspaceId,
    currentViewer,
    actorUserId,
    actorName,
    viewerIsAdminOrManager,
    setDemoViewerUserId,
    settings,
    nowDate,
    updateSettings,
    searchAllAuthorized,

    // Cross-module references
    workspaceCampaigns,
    workspaceProjects,
    workspaceEvents,
    workspaceMeetings,
    migrationHistory: repo.koMigrationHistory ?? [],

    // Notes State & Actions
    notebooks,
    notes,
    noteRevisions,
    noteCollections,
    noteCollectionMemberships,
    noteCategories,
    noteTags,
    noteTagAssignments,
    noteLinks,
    noteComments,
    noteShares: allWsNoteShares,
    noteTemplates,
    noteReviews,
    noteSavedFilters,
    noteAuditEvents,
    notesReport,
    orphanNotes,
    createNote,
    saveNoteRevision,
    restoreNoteRevision,
    updateNoteMeta,
    createNotebook,
    archiveNotebook,
    createNoteTag,
    toggleNoteTag,
    createNoteCollection,
    toggleNoteInCollection,
    addNoteLink,
    removeNoteLink,
    getBacklinksForNote,
    addNoteComment,
    toggleNoteCommentStatus,
    grantNoteShare,
    revokeNoteShare,
    submitNoteForReview,
    decideNoteReview,
    saveNoteAsTemplate,
    saveNoteFilter,
    convertNoteChecklistItemToTask,
    convertNoteToContentIdea,
    exportAuthorizedNotesJson,
    importNotesJson,

    // DAM State & Actions
    assetFolders,
    assets,
    assetVersions,
    assetCategories,
    assetCollections,
    assetCollectionMemberships,
    assetMetadataDefinitions,
    assetMetadataValues,
    assetTags,
    assetTagAssignments,
    assetRights,
    assetReviews,
    assetUsageRefs,
    assetAuditEvents,
    damReport,
    duplicateAssetCandidates,
    registerDigitalAsset,
    registerAssetNewVersion,
    restoreAssetVersionAsNew,
    updateAssetMeta,
    deleteAssetSafely,
    updateAssetRights,
    submitAssetForReview,
    decideAssetReview,
    createAssetFolder,
    createAssetCollection,
    toggleAssetInCollection,
    createAssetTag,
    toggleAssetTag,
    addAssetUsageRef,
    createAssetMetadataDefinition,
    evaluateSmartCollection,
    getAssetRightsEval,
    exportDamMetadataJson,

    // Content Operations State & Actions
    contentTypes,
    contentCategories,
    contentIdeas,
    contentItems,
    contentBriefs,
    contentRevisions,
    contentVariants,
    contentAssignments,
    contentReviews,
    contentChecklists,
    contentChannels,
    contentPublicationPlans,
    contentPublications,
    contentAssetLinks,
    contentMetrics,
    contentTemplates,
    contentAuditEvents,
    contentReport,
    createContentIdea,
    updateContentIdeaStatus,
    convertIdeaToContentItem,
    createContentItemDirect,
    saveNewContentRevision,
    updateContentBrief,
    updateContentItemMeta,
    toggleContentChecklistItem,
    addContentAssignment,
    createContentVariant,
    linkDamAssetToContent,
    unlinkDamAssetFromContent,
    submitContentForReview,
    recordContentReviewDecision,
    createContentChannel,
    createPublicationPlan,
    rescheduleOrUpdatePlan,
    executeContentPublication,
    withdrawContentPublication,
    recordContentMetric,
    getContentQualityGate,
    getContentAssetsHealth,
    checkRevisionApproved,
  };
}
