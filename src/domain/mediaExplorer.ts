import { formatPersianNumber } from './formatters';
import type { MediaAsset, MediaFolderItem } from './types';

export type ExplorerSmartFilter = 'all' | 'image' | 'document' | 'unused';
export type ExplorerSortKey = 'newest' | 'name' | 'size' | 'usage';
export type ExplorerSortDir = 'asc' | 'desc';
export type ExplorerViewMode = 'grid-lg' | 'grid-sm' | 'list';

export interface ExplorerFilterOptions {
  activeFolder: string;
  smartFilter: ExplorerSmartFilter;
  query: string;
  sortBy: ExplorerSortKey;
  sortDir: ExplorerSortDir;
}

export interface StorageBreakdown {
  totalKb: number;
  imageKb: number;
  docKb: number;
  usedMb: number;
  quotaMb: number;
  totalPct: number;
  imagePct: number;
  docPct: number;
  imageCount: number;
  docCount: number;
  unusedCount: number;
}

export function getFileExtension(name: string, mimeType?: string): string {
  const match = name.trim().match(/\.([a-zA-Z0-9]+)$/);
  if (match) return match[1].toUpperCase();
  if (mimeType?.includes('pdf')) return 'PDF';
  if (mimeType?.includes('sheet') || mimeType?.includes('excel')) return 'XLSX';
  if (mimeType?.includes('word')) return 'DOCX';
  if (mimeType?.startsWith('image/')) return mimeType.split('/')[1].toUpperCase();
  return 'FILE';
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function resolveAssetSizeKb(asset: Pick<MediaAsset, 'sizeKb' | 'sizeLabel'>): number {
  if (typeof asset.sizeKb === 'number' && Number.isFinite(asset.sizeKb) && asset.sizeKb >= 0) {
    return asset.sizeKb;
  }
  const normalized = (asset.sizeLabel ?? '')
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/[,٬]/g, '');

  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  if (!match) return 0;
  const val = parseFloat(match[1]);
  if (!Number.isFinite(val)) return 0;

  const lower = normalized.toLowerCase();
  if (lower.includes('مگابایت') || lower.includes('mb')) {
    return Math.round(val * 1024);
  }
  if (lower.includes('گیگابایت') || lower.includes('gb')) {
    return Math.round(val * 1024 * 1024);
  }
  return Math.round(val);
}

export function formatStorageSize(kb: number): string {
  const safeKb = Number.isFinite(kb) && kb > 0 ? kb : 0;
  if (safeKb >= 1024) {
    const mb = Math.round((safeKb / 1024) * 100) / 100;
    return `${formatPersianNumber(mb)} مگابایت`;
  }
  return `${formatPersianNumber(Math.round(safeKb))} کیلوبایت`;
}

export function filterAndSortMediaAssets(
  assets: MediaAsset[],
  options: ExplorerFilterOptions
): MediaAsset[] {
  const { activeFolder, smartFilter, query, sortBy, sortDir } = options;
  const q = query.trim().toLowerCase();

  const filtered = assets.filter((m) => {
    if (activeFolder !== 'all' && m.folder !== activeFolder) return false;
    if (smartFilter === 'image' && m.type !== 'image') return false;
    if (smartFilter === 'document' && m.type !== 'document') return false;
    if (smartFilter === 'unused' && m.linkedEntities.length > 0) return false;

    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.altText.toLowerCase().includes(q) ||
      m.uploadedBy.toLowerCase().includes(q) ||
      (m.tags ?? []).some((t) => t.toLowerCase().includes(q)) ||
      m.linkedEntities.some((e) => e.toLowerCase().includes(q))
    );
  });

  const dir = sortDir === 'asc' ? 1 : -1;

  if (sortBy === 'newest') {
    return sortDir === 'desc' ? filtered : [...filtered].reverse();
  }

  return [...filtered].sort((a, b) => {
    if (sortBy === 'name') {
      return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) * dir;
    }
    if (sortBy === 'size') {
      return (resolveAssetSizeKb(a) - resolveAssetSizeKb(b)) * dir;
    }
    if (sortBy === 'usage') {
      return (a.linkedEntities.length - b.linkedEntities.length) * dir;
    }
    return 0;
  });
}

export function computeStorageBreakdown(
  assets: MediaAsset[],
  quotaMb = 500
): StorageBreakdown {
  let imageKb = 0;
  let docKb = 0;
  let imageCount = 0;
  let docCount = 0;
  let unusedCount = 0;

  for (const a of assets) {
    const kb = resolveAssetSizeKb(a);
    if (a.type === 'image') {
      imageKb += kb;
      imageCount += 1;
    } else {
      docKb += kb;
      docCount += 1;
    }
    if (a.linkedEntities.length === 0) {
      unusedCount += 1;
    }
  }

  const totalKb = imageKb + docKb;
  const usedMb = Math.round((totalKb / 1024) * 100) / 100;
  const quotaKb = quotaMb * 1024;
  const totalPct = Math.min(100, Math.round((totalKb / quotaKb) * 1000) / 10);
  const imagePct = totalKb > 0 ? Math.round((imageKb / totalKb) * 100) : 0;
  const docPct = totalKb > 0 ? 100 - imagePct : 0;

  return {
    totalKb,
    imageKb,
    docKb,
    usedMb,
    quotaMb,
    totalPct,
    imagePct,
    docPct,
    imageCount,
    docCount,
    unusedCount,
  };
}

export function resolveFolderLabel(
  folderId: string,
  folders: MediaFolderItem[]
): string {
  if (folderId === 'all') return 'همه فایل‌ها';
  return folders.find((f) => f.id === folderId)?.label ?? folderId;
}

export function getSmartFilterLabel(smartFilter: ExplorerSmartFilter): string | null {
  if (smartFilter === 'image') return 'تصاویر';
  if (smartFilter === 'document') return 'اسناد و فایل‌ها';
  if (smartFilter === 'unused') return 'فایل‌های استفاده‌نشده';
  return null;
}

export function getChildFolders(
  parentId: string | null,
  folders: MediaFolderItem[]
): MediaFolderItem[] {
  const target = parentId ?? null;
  return folders.filter((f) => (f.parentId ?? null) === target);
}

export function getDescendantFolderIds(
  folderId: string,
  folders: MediaFolderItem[]
): string[] {
  const result: string[] = [];
  const visited = new Set<string>([folderId]);
  const stack: string[] = [folderId];

  while (stack.length > 0) {
    const cur = stack.pop()!;
    for (const f of folders) {
      if ((f.parentId ?? null) === cur && !visited.has(f.id)) {
        visited.add(f.id);
        result.push(f.id);
        stack.push(f.id);
      }
    }
  }
  return result;
}

export function getFolderBreadcrumbPath(
  folderId: string,
  folders: MediaFolderItem[]
): MediaFolderItem[] {
  if (folderId === 'all') return [];
  const byId = new Map(folders.map((f) => [f.id, f]));
  const chain: MediaFolderItem[] = [];
  const visited = new Set<string>();
  let cur = byId.get(folderId);

  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    chain.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return chain;
}

export function countAssetsInFolderTree(
  folderId: string,
  folders: MediaFolderItem[],
  assets: MediaAsset[]
): number {
  const validIds = new Set<string>([folderId, ...getDescendantFolderIds(folderId, folders)]);
  return assets.filter((a) => validIds.has(a.folder)).length;
}

export function buildHierarchicalFolderOptions(
  folders: MediaFolderItem[],
  rootOption?: { value: string; label: string }
): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = rootOption ? [rootOption] : [];
  const visited = new Set<string>();

  const walk = (parentId: string | null, depth: number) => {
    for (const folder of getChildFolders(parentId, folders)) {
      if (visited.has(folder.id)) continue;
      visited.add(folder.id);
      const prefix = depth === 0 ? '' : `${'— '.repeat(depth)}↳ `;
      out.push({ value: folder.id, label: `${prefix}${folder.label}` });
      walk(folder.id, depth + 1);
    }
  };

  walk(null, 0);
  // Append any orphaned folders safely
  for (const folder of folders) {
    if (!visited.has(folder.id)) {
      out.push({ value: folder.id, label: folder.label });
    }
  }
  return out;
}
