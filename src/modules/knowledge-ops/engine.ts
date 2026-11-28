/* ==================== TADBIR Comprehensive — Notes, DAM & Content 2.0 Pure Domain Engine ==================== */
/* Deterministic pure logic for Notes, DAM, Content Operations, Privacy/Workspace Isolation, Rights Gates & Reports */

import type {
  AssetAvailabilityStatus,
  AssetCollection,
  AssetFolder,
  AssetRightsRecord,
  AssetTagAssignment,
  AssetUsageReference,
  AssetVersion,
  ContentAssetLink,
  ContentAssignment,
  ContentChannel,
  ContentChannelType,
  ContentEditorialChecklist,
  ContentIdea,
  ContentItem,
  ContentMetricRecord,
  ContentPublication,
  ContentPublicationMode,
  ContentPublicationPlan,
  ContentReview,
  ContentRevision,
  ContentType,
  DigitalAsset,
  Note,
  Notebook,
  NoteLink,
  NoteLinkRelationshipType,
  NoteRevision,
  NoteShare,
  StructuredBlock,
  StructuredDocument,
} from './types';

/* ==================== 1. SHARED UTILITIES & STRUCTURED DOCUMENT HELPERS ==================== */

export function normalizeTagKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/[\u200c\s_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function diffIsoDays(startIso: string, endIso: string): number {
  const s = Date.parse(startIso.slice(0, 10) + 'T00:00:00Z');
  const e = Date.parse(endIso.slice(0, 10) + 'T00:00:00Z');
  if (Number.isNaN(s) || Number.isNaN(e)) return 0;
  return Math.round((e - s) / 86_400_000);
}

/** Extracts searchable plain text from a StructuredDocument without executing or storing raw HTML */
export function extractStructuredDocumentText(doc: StructuredDocument | null | undefined): string {
  if (!doc || !Array.isArray(doc.blocks)) return '';
  const parts: string[] = [];
  for (const b of doc.blocks) {
    if (b.text) parts.push(b.text);
    if (b.linkLabel) parts.push(b.linkLabel);
    if (b.caption) parts.push(b.caption);
    if (Array.isArray(b.items)) parts.push(b.items.join(' '));
    if (Array.isArray(b.checklistItems)) {
      parts.push(b.checklistItems.map((c) => c.text).join(' '));
    }
    if (Array.isArray(b.headers)) parts.push(b.headers.join(' '));
    if (Array.isArray(b.rows)) {
      for (const r of b.rows) {
        if (Array.isArray(r)) parts.push(r.join(' '));
      }
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export function computeDocumentChecklistProgress(doc: StructuredDocument | null | undefined): {
  total: number;
  completed: number;
  percent: number | null;
} {
  if (!doc || !Array.isArray(doc.blocks)) return { total: 0, completed: 0, percent: null };
  let total = 0;
  let completed = 0;
  for (const b of doc.blocks) {
    if (b.type === 'checklist' && Array.isArray(b.checklistItems)) {
      for (const item of b.checklistItems) {
        total += 1;
        if (item.checked) completed += 1;
      }
    }
  }
  return {
    total,
    completed,
    percent: total > 0 ? Math.round((completed / total) * 100) : null,
  };
}

/** Deep clones a StructuredDocument generating fresh block & checklist IDs (for templates / conversions) */
export function cloneStructuredDocumentFresh(doc: StructuredDocument, idPrefix = 'blk'): StructuredDocument {
  let seq = 1;
  const freshBlocks: StructuredBlock[] = (doc.blocks ?? []).map((b) => ({
    ...b,
    id: `${idPrefix}-${Date.now().toString(36)}-${seq++}`,
    items: b.items ? [...b.items] : undefined,
    headers: b.headers ? [...b.headers] : undefined,
    rows: b.rows ? b.rows.map((r) => [...r]) : undefined,
    checklistItems: b.checklistItems
      ? b.checklistItems.map((c) => ({
          id: `chk-${Date.now().toString(36)}-${seq++}`,
          text: c.text,
          checked: false,
          checkedAt: null,
          linkedTaskId: null,
        }))
      : undefined,
  }));
  return { format: 'tadbir_blocks_v1', blocks: freshBlocks };
}

/** Sanitizes user-supplied text to prevent script injection if ever rendered or exported */
export function sanitizePlainText(input: string): string {
  return input.replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '').trim();
}

export function isSafeReferenceUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return true;
  if (trimmed.startsWith('javascript:') || trimmed.startsWith('data:text/html')) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('dam://') ||
    trimmed.startsWith('local://')
  );
}

/* ==================== 2. NOTES DOMAIN ENGINE ==================== */

/**
 * Enforces strict workspace boundary and private Note isolation.
 * Private notes are NEVER exposed to other users or org/workspace admins unless explicitly shared via an active NoteShare.
 */
export function canAccessNote(params: {
  note: Note;
  shares: NoteShare[];
  viewerUserId: string;
  workspaceId: string;
}): boolean {
  const { note, shares, viewerUserId, workspaceId } = params;
  if (note.workspaceId !== workspaceId) return false;
  if (note.ownerUserId === viewerUserId) return true;
  if (note.visibility === 'workspace') return true;
  if (note.visibility === 'shared_selected') {
    return shares.some(
      (s) =>
        s.workspaceId === workspaceId &&
        s.noteId === note.id &&
        s.targetUserId === viewerUserId &&
        s.revokedAt === null
    );
  }
  return false;
}

export function canEditNote(params: {
  note: Note;
  shares: NoteShare[];
  viewerUserId: string;
  workspaceId: string;
}): boolean {
  const { note, shares, viewerUserId, workspaceId } = params;
  if (note.workspaceId !== workspaceId) return false;
  if (note.ownerUserId === viewerUserId) return true;
  if (note.visibility === 'workspace') return true;
  if (note.visibility === 'shared_selected') {
    return shares.some(
      (s) =>
        s.workspaceId === workspaceId &&
        s.noteId === note.id &&
        s.targetUserId === viewerUserId &&
        s.role === 'editor' &&
        s.revokedAt === null
    );
  }
  return false;
}

/** Prevents direct or indirect cycles when creating/moving a Notebook under a parent */
export function wouldCreateNotebookCycle(
  notebooks: Notebook[],
  notebookId: string,
  proposedParentId: string | null
): boolean {
  if (!proposedParentId) return false;
  if (notebookId === proposedParentId) return true;
  const parentById = new Map<string, string | null>();
  for (const nb of notebooks) {
    parentById.set(nb.id, nb.parentNotebookId);
  }
  let curr: string | null = proposedParentId;
  const visited = new Set<string>();
  while (curr) {
    if (curr === notebookId) return true;
    if (visited.has(curr)) return true;
    visited.add(curr);
    curr = parentById.get(curr) ?? null;
  }
  return false;
}

/** Prevents cycles on hierarchical Note links (parent_child) and duplicate identical links */
export function validateNoteLinkCreation(params: {
  links: NoteLink[];
  notes: Note[];
  workspaceId: string;
  sourceNoteId: string;
  targetNoteId: string;
  relationshipType: NoteLinkRelationshipType;
}): { ok: boolean; error?: string } {
  const { links, notes, workspaceId, sourceNoteId, targetNoteId, relationshipType } = params;
  if (sourceNoteId === targetNoteId) {
    return { ok: false, error: 'یادداشت نمی‌تواند به خودش پیوند داده شود.' };
  }
  const src = notes.find((n) => n.id === sourceNoteId);
  const tgt = notes.find((n) => n.id === targetNoteId);
  if (!src || !tgt) {
    return { ok: false, error: 'یادداشت مبدأ یا مقصد یافت نشد.' };
  }
  if (src.workspaceId !== workspaceId || tgt.workspaceId !== workspaceId) {
    return { ok: false, error: 'پیوند میان فضاهای کاری مختلف مجاز نیست.' };
  }
  const duplicate = links.some(
    (l) =>
      l.workspaceId === workspaceId &&
      l.sourceNoteId === sourceNoteId &&
      l.targetNoteId === targetNoteId &&
      l.relationshipType === relationshipType
  );
  if (duplicate) {
    return { ok: false, error: 'این پیوند قبلاً ثبت شده است.' };
  }
  if (relationshipType === 'parent_child') {
    const adj = new Map<string, string[]>();
    for (const l of links) {
      if (l.workspaceId === workspaceId && l.relationshipType === 'parent_child') {
        const arr = adj.get(l.sourceNoteId) ?? [];
        arr.push(l.targetNoteId);
        adj.set(l.sourceNoteId, arr);
      }
    }
    const stack = [targetNoteId];
    const visited = new Set<string>();
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (node === sourceNoteId) {
        return { ok: false, error: 'ایجاد رابطه والد-فرزند چرخه‌ای میان یادداشت‌ها مجاز نیست.' };
      }
      if (visited.has(node)) continue;
      visited.add(node);
      for (const next of adj.get(node) ?? []) stack.push(next);
    }
  }
  return { ok: true };
}

/**
 * Returns authorized backlinks pointing to targetNoteId.
 * Strictly filters out source notes that the viewer cannot access so private note titles are never disclosed.
 */
export function getAuthorizedNoteBacklinks(params: {
  targetNoteId: string;
  links: NoteLink[];
  notes: Note[];
  shares: NoteShare[];
  viewerUserId: string;
  workspaceId: string;
}): Array<{ link: NoteLink; sourceNote: Note }> {
  const { targetNoteId, links, notes, shares, viewerUserId, workspaceId } = params;
  const incoming = links.filter((l) => l.workspaceId === workspaceId && l.targetNoteId === targetNoteId);
  const result: Array<{ link: NoteLink; sourceNote: Note }> = [];
  for (const link of incoming) {
    const sourceNote = notes.find((n) => n.id === link.sourceNoteId);
    if (
      sourceNote &&
      canAccessNote({ note: sourceNote, shares, viewerUserId, workspaceId })
    ) {
      result.push({ link, sourceNote });
    }
  }
  return result;
}

/** Returns active authorized notes with zero outgoing and zero incoming links */
export function findOrphanNotes(notes: Note[], links: NoteLink[]): Note[] {
  const linkedIds = new Set<string>();
  for (const l of links) {
    linkedIds.add(l.sourceNoteId);
    linkedIds.add(l.targetNoteId);
  }
  return notes.filter((n) => n.status !== 'archived' && !linkedIds.has(n.id));
}

/**
 * Restores an earlier NoteRevision by appending a NEW incremented NoteRevision.
 * Never deletes or mutates subsequent historical revisions.
 */
export function buildRestoredNoteRevision(params: {
  note: Note;
  revisions: NoteRevision[];
  targetRevisionId: string;
  actorUserId: string;
  actorName: string;
  nowIso: string;
  newRevisionId: string;
}): { ok: boolean; error?: string; revision?: NoteRevision } {
  const { note, revisions, targetRevisionId, actorUserId, actorName, nowIso, newRevisionId } = params;
  const noteRevs = revisions.filter((r) => r.noteId === note.id);
  const target = noteRevs.find((r) => r.id === targetRevisionId);
  if (!target) {
    return { ok: false, error: 'نسخه انتخاب‌شده برای بازیابی یافت نشد.' };
  }
  const maxVersion = noteRevs.reduce((acc, r) => Math.max(acc, r.versionNumber), 0);
  const restored: NoteRevision = {
    id: newRevisionId,
    workspaceId: note.workspaceId,
    noteId: note.id,
    versionNumber: maxVersion + 1,
    titleSnapshot: target.titleSnapshot,
    contentSnapshot: JSON.parse(JSON.stringify(target.contentSnapshot)) as StructuredDocument,
    createdByUserId: actorUserId,
    createdByName: actorName,
    createdAt: nowIso,
    changeSummary: `بازیابی از نسخه ${target.versionNumber} (بدون حذف تاریخچه قبلی)`,
    restoredFromRevisionId: target.id,
  };
  return { ok: true, revision: restored };
}

/** Detects local competing revision conflicts before overwriting saved changes */
export function detectRevisionConflict(baseRevisionId: string, latestRevisionId: string): boolean {
  return Boolean(baseRevisionId && latestRevisionId && baseRevisionId !== latestRevisionId);
}

/** Prunes oldest non-pinned revisions only above retention limit while keeping v1 and latest */
export function applyBoundedRevisionRetention(
  noteRevisions: NoteRevision[],
  noteId: string,
  limit = 25
): NoteRevision[] {
  const others = noteRevisions.filter((r) => r.noteId !== noteId);
  const target = noteRevisions
    .filter((r) => r.noteId === noteId)
    .sort((a, b) => a.versionNumber - b.versionNumber);
  if (target.length <= limit) return noteRevisions;
  const first = target[0];
  const tail = target.slice(-(limit - 1));
  return [...others, first, ...tail];
}

export interface NotesReportSummary {
  totalNotes: number;
  activeNotes: number;
  draftNotes: number;
  approvedInternalNotes: number;
  pendingReviewCount: number;
  archivedNotes: number;
  sharedNotesCount: number;
  privateNotesCount: number;
  orphanNotesCount: number;
  totalRevisions: number;
  byNotebook: Array<{ notebookId: string | null; label: string; count: number }>;
  byCategory: Array<{ categoryId: string | null; label: string; count: number }>;
}

export function computeNotesReport(params: {
  visibleNotes: Note[];
  notebooks: Notebook[];
  categories: Array<{ id: string; name: string }>;
  links: NoteLink[];
  revisions: NoteRevision[];
}): NotesReportSummary {
  const { visibleNotes, notebooks, categories, links, revisions } = params;
  const visibleIds = new Set(visibleNotes.map((n) => n.id));
  const nbMap = new Map<string | null, number>();
  const catMap = new Map<string | null, number>();

  for (const n of visibleNotes) {
    nbMap.set(n.notebookId, (nbMap.get(n.notebookId) ?? 0) + 1);
    catMap.set(n.categoryId, (catMap.get(n.categoryId) ?? 0) + 1);
  }

  return {
    totalNotes: visibleNotes.length,
    activeNotes: visibleNotes.filter((n) => n.status === 'active').length,
    draftNotes: visibleNotes.filter((n) => n.status === 'draft').length,
    approvedInternalNotes: visibleNotes.filter((n) => n.status === 'approved_internal').length,
    pendingReviewCount: visibleNotes.filter((n) => n.status === 'in_review').length,
    archivedNotes: visibleNotes.filter((n) => n.status === 'archived').length,
    sharedNotesCount: visibleNotes.filter((n) => n.visibility !== 'private').length,
    privateNotesCount: visibleNotes.filter((n) => n.visibility === 'private').length,
    orphanNotesCount: findOrphanNotes(visibleNotes, links).length,
    totalRevisions: revisions.filter((r) => visibleIds.has(r.noteId)).length,
    byNotebook: Array.from(nbMap.entries()).map(([nbId, count]) => ({
      notebookId: nbId,
      label: nbId ? notebooks.find((nb) => nb.id === nbId)?.name ?? 'دفترچه حذف‌شده' : 'بدون دفترچه',
      count,
    })),
    byCategory: Array.from(catMap.entries()).map(([catId, count]) => ({
      categoryId: catId,
      label: catId ? categories.find((c) => c.id === catId)?.name ?? 'دسته‌بندی نامشخص' : 'بدون دسته‌بندی',
      count,
    })),
  };
}

/* ==================== 3. DAM DOMAIN ENGINE ==================== */

export function canAccessAsset(params: {
  asset: DigitalAsset;
  viewerUserId: string;
  viewerIsAdminOrManager: boolean;
  workspaceId: string;
}): boolean {
  const { asset, viewerUserId, viewerIsAdminOrManager, workspaceId } = params;
  if (asset.workspaceId !== workspaceId) return false;
  if (asset.ownerUserId === viewerUserId) return true;
  if (asset.visibility === 'private') return false;
  if (asset.visibility === 'restricted') return viewerIsAdminOrManager;
  return true; // team or workspace
}

export function wouldCreateAssetFolderCycle(
  folders: AssetFolder[],
  folderId: string,
  proposedParentId: string | null
): boolean {
  if (!proposedParentId) return false;
  if (folderId === proposedParentId) return true;
  const parentById = new Map<string, string | null>();
  for (const f of folders) {
    parentById.set(f.id, f.parentFolderId);
  }
  let curr: string | null = proposedParentId;
  const visited = new Set<string>();
  while (curr) {
    if (curr === folderId) return true;
    if (visited.has(curr)) return true;
    visited.add(curr);
    curr = parentById.get(curr) ?? null;
  }
  return false;
}

export interface AssetRightsEvaluation {
  status: 'valid' | 'expiring_soon' | 'expired' | 'restricted_channel' | 'missing_rights' | 'revoked';
  isPublishable: boolean;
  daysUntilExpiry: number | null;
  messageFa: string;
  activeRecord: AssetRightsRecord | null;
}

/**
 * Evaluates license validity, expiry, and target-channel authorization for a DAM Asset.
 * Never silently permits publication of assets with expired, revoked, or channel-restricted rights.
 */
export function evaluateAssetRights(params: {
  asset: DigitalAsset;
  rightsRecords: AssetRightsRecord[];
  targetChannelType?: ContentChannelType | null;
  nowDate: string;
  expiringWindowDays?: number;
}): AssetRightsEvaluation {
  const { asset, rightsRecords, targetChannelType, nowDate, expiringWindowDays = 30 } = params;
  const records = rightsRecords
    .filter((r) => r.assetId === asset.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const latest = records[0] ?? null;

  if (!latest) {
    return {
      status: 'missing_rights',
      isPublishable: false,
      daysUntilExpiry: null,
      messageFa: 'سابقه حقوق مصرف و مجوز برای این دارایی ثبت نشده است.',
      activeRecord: null,
    };
  }

  if (latest.status === 'revoked') {
    return {
      status: 'revoked',
      isPublishable: false,
      daysUntilExpiry: null,
      messageFa: 'مجوز مصرف این دارایی لغو (Revoked) شده است.',
      activeRecord: latest,
    };
  }

  let daysUntilExpiry: number | null = null;
  if (latest.validUntil) {
    daysUntilExpiry = diffIsoDays(nowDate, latest.validUntil);
    if (daysUntilExpiry < 0 || latest.status === 'expired') {
      return {
        status: 'expired',
        isPublishable: false,
        daysUntilExpiry,
        messageFa: `اعتبار مجوز در تاریخ ${latest.validUntil} منقضی شده است.`,
        activeRecord: latest,
      };
    }
  } else if (latest.status === 'expired') {
    return {
      status: 'expired',
      isPublishable: false,
      daysUntilExpiry: -1,
      messageFa: 'مجوز این دارایی منقضی علامت‌گذاری شده است.',
      activeRecord: latest,
    };
  }

  if (latest.usageScope === 'restricted' || asset.status === 'restricted') {
    return {
      status: 'restricted_channel',
      isPublishable: false,
      daysUntilExpiry,
      messageFa: 'این دارایی دارای محدودیت مصرف بوده و برای انتشار عمومی مجاز نیست.',
      activeRecord: latest,
    };
  }

  if (
    targetChannelType &&
    latest.usageScope !== 'all_channels' &&
    latest.allowedChannelTypes.length > 0 &&
    !latest.allowedChannelTypes.includes(targetChannelType)
  ) {
    return {
      status: 'restricted_channel',
      isPublishable: false,
      daysUntilExpiry,
      messageFa: `مجوز این دارایی برای کانال هدف (${targetChannelType}) صادر نشده است.`,
      activeRecord: latest,
    };
  }

  if (daysUntilExpiry !== null && daysUntilExpiry <= expiringWindowDays) {
    return {
      status: 'expiring_soon',
      isPublishable: true,
      daysUntilExpiry,
      messageFa: `مجوز معتبر است اما تا ${daysUntilExpiry} روز دیگر منقضی می‌شود.`,
      activeRecord: latest,
    };
  }

  return {
    status: 'valid',
    isPublishable: true,
    daysUntilExpiry,
    messageFa: 'مجوز مصرف معتبر و مجاز است.',
    activeRecord: latest,
  };
}

/** Evaluates dynamic Smart Collection membership from saved criteria without duplicating assets */
export function evaluateSmartCollectionAssets(params: {
  collection: AssetCollection;
  assets: DigitalAsset[];
  tagAssignments: AssetTagAssignment[];
  rightsRecords: AssetRightsRecord[];
  nowDate: string;
}): DigitalAsset[] {
  const { collection, assets, tagAssignments, rightsRecords, nowDate } = params;
  if (collection.collectionKind !== 'smart' || !collection.criteria) return [];
  const c = collection.criteria;

  return assets.filter((a) => {
    if (a.workspaceId !== collection.workspaceId) return false;
    if (c.assetType && c.assetType !== 'all' && a.assetType !== c.assetType) return false;
    if (c.categoryId && c.categoryId !== 'all' && a.categoryId !== c.categoryId) return false;
    if (c.status && c.status !== 'all' && a.status !== c.status) return false;
    if (c.ownerUserId && c.ownerUserId !== 'all' && a.ownerUserId !== c.ownerUserId) return false;
    if (c.campaignId && c.campaignId !== 'all' && a.relatedCampaignId !== c.campaignId) return false;
    if (c.tagId && c.tagId !== 'all') {
      const hasTag = tagAssignments.some((t) => t.assetId === a.id && t.tagId === c.tagId);
      if (!hasTag) return false;
    }
    if (typeof c.expiringWithinDays === 'number' && c.expiringWithinDays > 0) {
      const evalRes = evaluateAssetRights({
        asset: a,
        rightsRecords,
        nowDate,
        expiringWindowDays: c.expiringWithinDays,
      });
      if (evalRes.status !== 'expiring_soon' && evalRes.status !== 'expired') return false;
    }
    return true;
  });
}

export interface DuplicateAssetCandidate {
  id: string;
  assetAId: string;
  assetBId: string;
  confidence: 'confirmed_duplicate' | 'possible_duplicate';
  reasonFa: string;
}

/**
 * Identifies confirmed duplicates (matching non-empty checksum or provider storageReference)
 * separately from possible duplicates (matching filename + type). Never auto-merges.
 */
export function detectAssetDuplicateCandidates(
  assets: DigitalAsset[],
  versions: AssetVersion[]
): DuplicateAssetCandidate[] {
  const activeAssets = assets.filter((a) => a.status !== 'archived');
  const candidates: DuplicateAssetCandidate[] = [];
  const seenPairs = new Set<string>();

  const currentVerByAsset = new Map<string, AssetVersion>();
  for (const a of activeAssets) {
    const v = versions.find((ver) => ver.id === a.currentVersionId);
    if (v) currentVerByAsset.set(a.id, v);
  }

  for (let i = 0; i < activeAssets.length; i++) {
    for (let j = i + 1; j < activeAssets.length; j++) {
      const a = activeAssets[i];
      const b = activeAssets[j];
      if (a.workspaceId !== b.workspaceId) continue;
      const pairKey = [a.id, b.id].sort().join('::');
      if (seenPairs.has(pairKey)) continue;

      const va = currentVerByAsset.get(a.id);
      const vb = currentVerByAsset.get(b.id);

      if (va?.checksum && vb?.checksum && va.checksum === vb.checksum) {
        seenPairs.add(pairKey);
        candidates.push({
          id: `dup-${pairKey}`,
          assetAId: a.id,
          assetBId: b.id,
          confidence: 'confirmed_duplicate',
          reasonFa: `اثر انگشت فایل (Checksum) یکسان: ${va.checksum}`,
        });
        continue;
      }

      if (
        a.storageReference &&
        b.storageReference &&
        a.storageProviderType === 'external_provider_reference' &&
        a.storageReference === b.storageReference
      ) {
        seenPairs.add(pairKey);
        candidates.push({
          id: `dup-${pairKey}`,
          assetAId: a.id,
          assetBId: b.id,
          confidence: 'confirmed_duplicate',
          reasonFa: `ارجاع ذخیره‌ساز یکسان: ${a.storageReference}`,
        });
        continue;
      }

      const nameA = (va?.originalFilename || a.title).trim().toLowerCase();
      const nameB = (vb?.originalFilename || b.title).trim().toLowerCase();
      if (nameA && nameA === nameB && a.assetType === b.assetType) {
        seenPairs.add(pairKey);
        candidates.push({
          id: `dup-${pairKey}`,
          assetAId: a.id,
          assetBId: b.id,
          confidence: 'possible_duplicate',
          reasonFa: `نام فایل و نوع دارایی مشابه («${va?.originalFilename || a.title}») — نیازمند بررسی دستی`,
        });
      }
    }
  }
  return candidates;
}

/** Blocks destructive deletion when active cross-module usage references still depend on the asset */
export function canDestructivelyDeleteAsset(
  assetId: string,
  usageRefs: AssetUsageReference[]
): { allowed: boolean; activeUsageCount: number; messageFa: string } {
  const activeRefs = usageRefs.filter((u) => u.assetId === assetId);
  if (activeRefs.length > 0) {
    return {
      allowed: false,
      activeUsageCount: activeRefs.length,
      messageFa: `حذف کامل مجاز نیست: این دارایی در ${activeRefs.length} رکورد فعال استفاده شده است. ابتدا ارجاعات را بازنگری یا دارایی را بایگانی کنید.`,
    };
  }
  return { allowed: true, activeUsageCount: 0, messageFa: 'حذف مجاز است.' };
}

export interface DamReportSummary {
  totalAssets: number;
  approvedAssets: number;
  pendingReviewAssets: number;
  restrictedAssets: number;
  archivedAssets: number;
  expiringOrExpiredLicensesCount: number;
  unusedAssetsCount: number;
  missingOrMetadataOnlyCount: number;
  totalVersionsCount: number;
  /** Strictly sums known supplied fileSizeBytes for non-missing assets — never fabricates unknown sizes */
  knownMetadataSizeBytes: number;
  unknownSizeAssetsCount: number;
  byType: Array<{ type: DigitalAsset['assetType']; count: number }>;
  byAvailability: Array<{ availability: AssetAvailabilityStatus; count: number }>;
  topUsedAssets: Array<{ assetId: string; title: string; usageCount: number }>;
}

export function computeDamReport(params: {
  assets: DigitalAsset[];
  versions: AssetVersion[];
  rights: AssetRightsRecord[];
  usageRefs: AssetUsageReference[];
  nowDate: string;
}): DamReportSummary {
  const { assets, versions, rights, usageRefs, nowDate } = params;
  const assetIds = new Set(assets.map((a) => a.id));
  const usageCountByAsset = new Map<string, number>();
  for (const u of usageRefs) {
    if (assetIds.has(u.assetId)) {
      usageCountByAsset.set(u.assetId, (usageCountByAsset.get(u.assetId) ?? 0) + 1);
    }
  }

  const typeMap = new Map<DigitalAsset['assetType'], number>();
  const availMap = new Map<AssetAvailabilityStatus, number>();
  let knownBytes = 0;
  let unknownSizeCount = 0;
  let expiringOrExpired = 0;

  for (const a of assets) {
    typeMap.set(a.assetType, (typeMap.get(a.assetType) ?? 0) + 1);
    availMap.set(a.availabilityStatus, (availMap.get(a.availabilityStatus) ?? 0) + 1);
    if (typeof a.fileSizeBytes === 'number' && a.fileSizeBytes > 0) {
      knownBytes += a.fileSizeBytes;
    } else {
      unknownSizeCount += 1;
    }
    const rEval = evaluateAssetRights({ asset: a, rightsRecords: rights, nowDate });
    if (rEval.status === 'expired' || rEval.status === 'expiring_soon' || rEval.status === 'revoked') {
      expiringOrExpired += 1;
    }
  }

  const topUsedAssets = assets
    .map((a) => ({ assetId: a.id, title: a.title, usageCount: usageCountByAsset.get(a.id) ?? 0 }))
    .filter((x) => x.usageCount > 0)
    .sort((a, b) => b.usageCount - a.usageCount)
    .slice(0, 6);

  return {
    totalAssets: assets.length,
    approvedAssets: assets.filter((a) => a.status === 'approved').length,
    pendingReviewAssets: assets.filter((a) => a.status === 'pending_review').length,
    restrictedAssets: assets.filter((a) => a.status === 'restricted').length,
    archivedAssets: assets.filter((a) => a.status === 'archived').length,
    expiringOrExpiredLicensesCount: expiringOrExpired,
    unusedAssetsCount: assets.filter((a) => a.status !== 'archived' && (usageCountByAsset.get(a.id) ?? 0) === 0)
      .length,
    missingOrMetadataOnlyCount: assets.filter(
      (a) => a.availabilityStatus === 'metadata_only' || a.availabilityStatus === 'missing_or_unavailable'
    ).length,
    totalVersionsCount: versions.filter((v) => assetIds.has(v.assetId)).length,
    knownMetadataSizeBytes: knownBytes,
    unknownSizeAssetsCount: unknownSizeCount,
    byType: Array.from(typeMap.entries()).map(([type, count]) => ({ type, count })),
    byAvailability: Array.from(availMap.entries()).map(([availability, count]) => ({ availability, count })),
    topUsedAssets,
  };
}

/* ==================== 4. CONTENT OPERATIONS ENGINE ==================== */

export function canAccessContentItem(params: {
  item: ContentItem;
  assignments: ContentAssignment[];
  viewerUserId: string;
  viewerIsEditorOrAdmin: boolean;
  workspaceId: string;
}): boolean {
  const { item, assignments, viewerUserId, viewerIsEditorOrAdmin, workspaceId } = params;
  if (item.workspaceId !== workspaceId) return false;
  if (item.visibility === 'workspace') return true;
  if (viewerIsEditorOrAdmin) return true;
  if (item.primaryOwnerUserId === viewerUserId) return true;
  return assignments.some(
    (a) => a.contentItemId === item.id && a.userId === viewerUserId && a.status === 'active'
  );
}

/**
 * Checks whether an EXACT ContentRevision has an authoritative approval review.
 * Approving Revision 2 does NOT approve Revision 3!
 */
export function isContentRevisionApproved(
  contentItemId: string,
  revisionId: string,
  reviews: ContentReview[]
): boolean {
  const revReviews = reviews
    .filter((r) => r.contentItemId === contentItemId && r.contentRevisionId === revisionId)
    .sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt));
  if (revReviews.length === 0) return false;
  // Latest decision for that exact revision must be 'approve'
  return revReviews[0].decision === 'approve';
}

export interface ContentAssetHealthFinding {
  linkId: string;
  assetId: string;
  assetTitle: string;
  severity: 'ok' | 'warning' | 'blocking';
  messageFa: string;
}

/**
 * Evaluates every linked DAM asset on a Content Item for archive/availability status and license rights.
 * Detects unavailable, archived, expired, or channel-restricted assets honestly.
 */
export function evaluateContentLinkedAssetsHealth(params: {
  contentItemId: string;
  contentAssetLinks: ContentAssetLink[];
  assets: DigitalAsset[];
  versions: AssetVersion[];
  rights: AssetRightsRecord[];
  targetChannelType?: ContentChannelType | null;
  nowDate: string;
  requireRightsCheck: boolean;
}): { findings: ContentAssetHealthFinding[]; hasBlockingIssues: boolean; hasWarnings: boolean } {
  const {
    contentItemId,
    contentAssetLinks,
    assets,
    versions,
    rights,
    targetChannelType,
    nowDate,
    requireRightsCheck,
  } = params;

  const links = contentAssetLinks.filter((l) => l.contentItemId === contentItemId);
  const findings: ContentAssetHealthFinding[] = [];

  for (const link of links) {
    const asset = assets.find((a) => a.id === link.assetId);
    if (!asset) {
      findings.push({
        linkId: link.id,
        assetId: link.assetId,
        assetTitle: 'دارایی یافت‌نشده',
        severity: 'blocking',
        messageFa: 'دارایی متصل‌شده در کتابخانه DAM یافت نشد (ارجاع شکسته).',
      });
      continue;
    }

    if (asset.status === 'archived' || asset.availabilityStatus === 'archived') {
      findings.push({
        linkId: link.id,
        assetId: asset.id,
        assetTitle: asset.title,
        severity: 'blocking',
        messageFa: 'این دارایی در DAM بایگانی شده و برای انتشار فعال در دسترس نیست.',
      });
      continue;
    }

    if (asset.status === 'rejected') {
      findings.push({
        linkId: link.id,
        assetId: asset.id,
        assetTitle: asset.title,
        severity: 'blocking',
        messageFa: 'این دارایی در بازبینی DAM رد شده است.',
      });
      continue;
    }

    const pinnedVer = link.assetVersionId
      ? versions.find((v) => v.id === link.assetVersionId)
      : versions.find((v) => v.id === asset.currentVersionId);

    const effAvailability = pinnedVer?.availabilityStatus ?? asset.availabilityStatus;
    if (effAvailability === 'missing_or_unavailable') {
      findings.push({
        linkId: link.id,
        assetId: asset.id,
        assetTitle: asset.title,
        severity: 'blocking',
        messageFa: 'فایل نسخه انتخاب‌شده مفقود یا غیرقابل دسترس است.',
      });
      continue;
    }

    const rightsEval = evaluateAssetRights({
      asset,
      rightsRecords: rights,
      targetChannelType,
      nowDate,
    });

    if (requireRightsCheck && !rightsEval.isPublishable) {
      findings.push({
        linkId: link.id,
        assetId: asset.id,
        assetTitle: asset.title,
        severity: 'blocking',
        messageFa: `محدودیت حقوق مصرف: ${rightsEval.messageFa}`,
      });
      continue;
    }

    if (effAvailability === 'metadata_only' || effAvailability === 'browser_session_temporary') {
      findings.push({
        linkId: link.id,
        assetId: asset.id,
        assetTitle: asset.title,
        severity: 'warning',
        messageFa:
          effAvailability === 'metadata_only'
            ? 'فقط فراداده ثبت شده (فایل باینری روی سرور ذخیره نشده است).'
            : 'فایل فقط به‌صورت موقت در نشست فعلی مرورگر موجود است.',
      });
      continue;
    }

    if (rightsEval.status === 'expiring_soon') {
      findings.push({
        linkId: link.id,
        assetId: asset.id,
        assetTitle: asset.title,
        severity: 'warning',
        messageFa: rightsEval.messageFa,
      });
      continue;
    }

    findings.push({
      linkId: link.id,
      assetId: asset.id,
      assetTitle: asset.title,
      severity: 'ok',
      messageFa: 'دارایی معتبر و دارای مجوز فعال است.',
    });
  }

  return {
    findings,
    hasBlockingIssues: findings.some((f) => f.severity === 'blocking'),
    hasWarnings: findings.some((f) => f.severity === 'warning'),
  };
}

export interface EditorialQualityGateResult {
  passed: boolean;
  blockingErrors: string[];
  warnings: string[];
}

/**
 * Structured Editorial Quality & Rights Validation Gate before scheduling/publication.
 */
export function evaluateEditorialQualityGate(params: {
  item: ContentItem;
  revision: ContentRevision | null;
  contentType: ContentType | null;
  checklist: ContentEditorialChecklist | null;
  reviews: ContentReview[];
  contentAssetLinks: ContentAssetLink[];
  assets: DigitalAsset[];
  versions: AssetVersion[];
  rights: AssetRightsRecord[];
  targetChannelType?: ContentChannelType | null;
  nowDate: string;
  requireRightsCheck: boolean;
}): EditorialQualityGateResult {
  const {
    item,
    revision,
    contentType,
    checklist,
    reviews,
    contentAssetLinks,
    assets,
    versions,
    rights,
    targetChannelType,
    nowDate,
    requireRightsCheck,
  } = params;

  const blockingErrors: string[] = [];
  const warnings: string[] = [];

  if (!item.title.trim()) blockingErrors.push('عنوان محتوا الزامی است.');
  if (!item.summary.trim()) blockingErrors.push('خلاصه محتوا (Summary) برای انتشار الزامی است.');
  if (!item.categoryId) warnings.push('دسته‌بندی محتوا هنوز انتخاب نشده است.');
  if (!revision) blockingErrors.push('هیچ نسخه تحریریه‌ای (Revision) یافت نشد.');

  if (contentType?.requiresApprovalForPublish) {
    if (!revision || !isContentRevisionApproved(item.id, revision.id, reviews)) {
      blockingErrors.push(
        `نسخه فعلی (v${revision?.versionNumber ?? '?'}) هنوز تأیید تحریریه ندارد. تأیید نسخه‌های قبلی برای نسخه جدید معتبر نیست.`
      );
    }
  }

  if (contentType?.requiresFeaturedAsset) {
    const hasFeatured = contentAssetLinks.some(
      (l) => l.contentItemId === item.id && l.usageRole === 'featured_image'
    );
    if (!hasFeatured) {
      blockingErrors.push('این نوع محتوا نیازمند اتصال تصویر شاخص از کتابخانه DAM است.');
    }
  }

  if (checklist) {
    const uncheckedRequired = checklist.items.filter((i) => i.required && !i.checked);
    if (uncheckedRequired.length > 0) {
      blockingErrors.push(
        `${uncheckedRequired.length} مورد الزامی در چک‌لیست کیفیت تحریریه هنوز تکمیل نشده است.`
      );
    }
  }

  const assetHealth = evaluateContentLinkedAssetsHealth({
    contentItemId: item.id,
    contentAssetLinks,
    assets,
    versions,
    rights,
    targetChannelType,
    nowDate,
    requireRightsCheck,
  });

  for (const f of assetHealth.findings) {
    if (f.severity === 'blocking') {
      blockingErrors.push(`دارایی «${f.assetTitle}»: ${f.messageFa}`);
    } else if (f.severity === 'warning') {
      warnings.push(`دارایی «${f.assetTitle}»: ${f.messageFa}`);
    }
  }

  return {
    passed: blockingErrors.length === 0,
    blockingErrors,
    warnings,
  };
}

/**
 * Validates publication mode honesty:
 * - 'simulated' ALWAYS yields status 'simulated_published' (never falsely labeled verified external).
 * - 'manual_external_confirmed' requires external reference/note and yields 'externally_reported_published'.
 * - 'verified_provider_backed' is blocked in local-only mode without an active real provider integration.
 */
export function resolveHonestPublicationStatus(params: {
  mode: ContentPublicationMode;
  externalReference: string;
  hasRealProviderIntegration?: boolean;
}): { ok: boolean; status?: ContentPublication['status']; error?: string } {
  const { mode, externalReference, hasRealProviderIntegration = false } = params;
  if (mode === 'simulated') {
    return { ok: true, status: 'simulated_published' };
  }
  if (mode === 'manual_external_confirmed') {
    if (!externalReference.trim()) {
      return {
        ok: false,
        error: 'برای ثبت انتشار دستی بیرونی، درج نشانی یا شناسه ارجاع بیرونی الزامی است.',
      };
    }
    return { ok: true, status: 'externally_reported_published' };
  }
  if (mode === 'verified_provider_backed') {
    if (!hasRealProviderIntegration) {
      return {
        ok: false,
        error:
          'انتشار تأییدشده درگاهی نیازمند اتصال واقعی به سرویس کانال/CMS است که در این نسخه محلی فعال نیست. از حالت «شبیه‌سازی‌شده» یا «تأیید دستی بیرونی» استفاده کنید.',
      };
    }
    return { ok: true, status: 'verified_published' };
  }
  return { ok: false, error: 'حالت انتشار نامعتبر است.' };
}

export interface ContentReportSummary {
  ideasCreated: number;
  ideasAcceptedOrConverted: number;
  itemsTotal: number;
  itemsInProduction: number;
  pendingReviews: number;
  approvedItems: number;
  scheduledPlans: number;
  missedPlans: number;
  publishedSimulatedCount: number;
  publishedExternalConfirmedCount: number;
  withdrawnPublicationsCount: number;
  totalRevisions: number;
  /** Average days from item creation to first publication, or null if none published */
  averageEditorialCycleDays: number | null;
  byChannel: Array<{ channelId: string; channelName: string; publishedCount: number; scheduledCount: number }>;
  byOwner: Array<{ ownerName: string; count: number }>;
  /** Strictly grounded metrics — null when no records exist (never fabricated zero) */
  groundedMetricsTotals: {
    views: number | null;
    clicks: number | null;
    engagements: number | null;
    shares: number | null;
    leads_attributed: number | null;
    conversions_attributed: number | null;
    simulatedRecordsCount: number;
    manualImportRecordsCount: number;
  };
}

export function computeContentReport(params: {
  ideas: ContentIdea[];
  items: ContentItem[];
  revisions: ContentRevision[];
  plans: ContentPublicationPlan[];
  publications: ContentPublication[];
  channels: ContentChannel[];
  metrics: ContentMetricRecord[];
  nowDate: string;
}): ContentReportSummary {
  const { ideas, items, revisions, plans, publications, channels, metrics, nowDate } = params;
  const itemIds = new Set(items.map((i) => i.id));
  const pubIds = new Set(publications.map((p) => p.id));

  const missedPlans = plans.filter(
    (p) =>
      p.status === 'missed' ||
      ((p.status === 'planned' || p.status === 'ready') && diffIsoDays(p.plannedAt.slice(0, 10), nowDate) > 0)
  ).length;

  // Editorial cycle time (creation -> first publication)
  const cycleDays: number[] = [];
  for (const item of items) {
    const itemPubs = publications
      .filter(
        (p) =>
          p.contentItemId === item.id &&
          (p.status === 'simulated_published' ||
            p.status === 'externally_reported_published' ||
            p.status === 'verified_published') &&
          p.publishedAt
      )
      .sort((a, b) => (a.publishedAt ?? '').localeCompare(b.publishedAt ?? ''));
    if (itemPubs.length > 0 && itemPubs[0].publishedAt) {
      cycleDays.push(Math.max(0, diffIsoDays(item.createdAt, itemPubs[0].publishedAt)));
    }
  }

  const byOwnerMap = new Map<string, number>();
  for (const it of items) {
    byOwnerMap.set(it.primaryOwnerName, (byOwnerMap.get(it.primaryOwnerName) ?? 0) + 1);
  }

  const validMetrics = metrics.filter((m) => pubIds.has(m.publicationId));
  const sumOrNull = (type: ContentMetricRecord['metricType']): number | null => {
    const matched = validMetrics.filter((m) => m.metricType === type);
    if (matched.length === 0) return null;
    return matched.reduce((acc, m) => acc + m.metricValue, 0);
  };

  return {
    ideasCreated: ideas.length,
    ideasAcceptedOrConverted: ideas.filter((i) => i.status === 'accepted' || i.status === 'converted').length,
    itemsTotal: items.length,
    itemsInProduction: items.filter(
      (i) =>
        i.editorialStatus === 'briefing' ||
        i.editorialStatus === 'draft' ||
        i.editorialStatus === 'in_production' ||
        i.editorialStatus === 'changes_requested'
    ).length,
    pendingReviews: items.filter(
      (i) => i.editorialStatus === 'ready_for_review' || i.editorialStatus === 'in_review'
    ).length,
    approvedItems: items.filter((i) => i.editorialStatus === 'approved').length,
    scheduledPlans: plans.filter((p) => p.status === 'planned' || p.status === 'ready').length,
    missedPlans,
    publishedSimulatedCount: publications.filter((p) => p.status === 'simulated_published').length,
    publishedExternalConfirmedCount: publications.filter((p) => p.status === 'externally_reported_published')
      .length,
    withdrawnPublicationsCount: publications.filter((p) => p.status === 'withdrawn').length,
    totalRevisions: revisions.filter((r) => itemIds.has(r.contentItemId)).length,
    averageEditorialCycleDays:
      cycleDays.length > 0
        ? Math.round((cycleDays.reduce((a, b) => a + b, 0) / cycleDays.length) * 10) / 10
        : null,
    byChannel: channels.map((ch) => ({
      channelId: ch.id,
      channelName: ch.name,
      publishedCount: publications.filter(
        (p) =>
          p.channelId === ch.id &&
          (p.status === 'simulated_published' ||
            p.status === 'externally_reported_published' ||
            p.status === 'verified_published')
      ).length,
      scheduledCount: plans.filter(
        (p) => p.targetChannelId === ch.id && (p.status === 'planned' || p.status === 'ready')
      ).length,
    })),
    byOwner: Array.from(byOwnerMap.entries()).map(([ownerName, count]) => ({ ownerName, count })),
    groundedMetricsTotals: {
      views: sumOrNull('views'),
      clicks: sumOrNull('clicks'),
      engagements: sumOrNull('engagements'),
      shares: sumOrNull('shares'),
      leads_attributed: sumOrNull('leads_attributed'),
      conversions_attributed: sumOrNull('conversions_attributed'),
      simulatedRecordsCount: validMetrics.filter((m) => m.sourceType === 'simulated').length,
      manualImportRecordsCount: validMetrics.filter((m) => m.sourceType === 'manual_import').length,
    },
  };
}

/* ==================== 5. UNIFIED CROSS-DOMAIN AUTHORIZED SEARCH ==================== */

export interface UnifiedKnowledgeSearchHit {
  entityDomain: 'note' | 'dam_asset' | 'content_item';
  entityId: string;
  code: string;
  title: string;
  snippet: string;
  statusLabel: string;
  updatedAt: string;
  route: string;
}

/**
 * Searches authorized Notes, DAM Assets, and Content Items while preserving owning domain types
 * and strictly excluding private/restricted records unauthorized for viewerUserId.
 */
export function searchAuthorizedKnowledgeOps(params: {
  query: string;
  workspaceId: string;
  viewerUserId: string;
  viewerIsAdminOrEditor: boolean;
  notes: Note[];
  noteRevisions: NoteRevision[];
  noteShares: NoteShare[];
  assets: DigitalAsset[];
  contentItems: ContentItem[];
  contentAssignments: ContentAssignment[];
}): UnifiedKnowledgeSearchHit[] {
  const {
    query,
    workspaceId,
    viewerUserId,
    viewerIsAdminOrEditor,
    notes,
    noteRevisions,
    noteShares,
    assets,
    contentItems,
    contentAssignments,
  } = params;

  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: UnifiedKnowledgeSearchHit[] = [];

  for (const n of notes) {
    if (!canAccessNote({ note: n, shares: noteShares, viewerUserId, workspaceId })) continue;
    const rev = noteRevisions.find((r) => r.id === n.currentRevisionId);
    const bodyText = extractStructuredDocumentText(rev?.contentSnapshot);
    const hay = `${n.noteCode} ${n.title} ${bodyText}`.toLowerCase();
    if (hay.includes(q)) {
      hits.push({
        entityDomain: 'note',
        entityId: n.id,
        code: n.noteCode,
        title: n.title,
        snippet: bodyText.slice(0, 120),
        statusLabel: n.status,
        updatedAt: n.updatedAt,
        route: `/notes/${n.id}`,
      });
    }
  }

  for (const a of assets) {
    if (
      !canAccessAsset({
        asset: a,
        viewerUserId,
        viewerIsAdminOrManager: viewerIsAdminOrEditor,
        workspaceId,
      })
    ) {
      continue;
    }
    const hay = `${a.assetCode} ${a.title} ${a.description} ${a.keywords.join(' ')} ${a.creatorAttribution}`.toLowerCase();
    if (hay.includes(q)) {
      hits.push({
        entityDomain: 'dam_asset',
        entityId: a.id,
        code: a.assetCode,
        title: a.title,
        snippet: a.description.slice(0, 120),
        statusLabel: a.status,
        updatedAt: a.updatedAt,
        route: `/dam/${a.id}`,
      });
    }
  }

  for (const c of contentItems) {
    if (
      !canAccessContentItem({
        item: c,
        assignments: contentAssignments,
        viewerUserId,
        viewerIsEditorOrAdmin: viewerIsAdminOrEditor,
        workspaceId,
      })
    ) {
      continue;
    }
    const hay = `${c.contentCode} ${c.title} ${c.summary} ${c.tags.join(' ')}`.toLowerCase();
    if (hay.includes(q)) {
      hits.push({
        entityDomain: 'content_item',
        entityId: c.id,
        code: c.contentCode,
        title: c.title,
        snippet: c.summary.slice(0, 120),
        statusLabel: c.editorialStatus,
        updatedAt: c.updatedAt,
        route: `/content/${c.id}`,
      });
    }
  }

  return hits.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
