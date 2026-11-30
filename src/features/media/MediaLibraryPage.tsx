import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowUp,
  ArrowUpNarrowWide,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  Copy,
  Edit3,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Grid2X2,
  HardDrive,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  List,
  Maximize2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Field, Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { EmptyState, MediaGridSkeleton } from '../../components/ui/StateViews';
import { formatPersianNumber } from '../../domain/formatters';
import {
  buildHierarchicalFolderOptions,
  computeStorageBreakdown,
  countAssetsInFolderTree,
  filterAndSortMediaAssets,
  formatStorageSize,
  getChildFolders,
  getFileExtension,
  getFolderBreadcrumbPath,
  getSmartFilterLabel,
  resolveAssetSizeKb,
  resolveFolderLabel,
  type ExplorerSmartFilter,
  type ExplorerSortDir,
  type ExplorerSortKey,
  type ExplorerViewMode,
} from '../../domain/mediaExplorer';
import type { MediaAsset, MediaFolderItem } from '../../domain/types';
import { useAdminStore } from '../../services/store';
import { FilePropertiesModal } from './FilePropertiesModal';

const INTERNAL_DRAG_MIME = 'application/x-woodsy-media-ids';

export function MediaLibraryPage() {
  const {
    mediaAssets,
    mediaFolders,
    uploadMediaAsset,
    deleteMediaAsset,
    updateMediaAsset,
    bulkDeleteMediaAssets,
    bulkMoveMediaAssets,
    createMediaFolder,
    renameMediaFolder,
    deleteMediaFolder,
    pushToast,
  } = useAdminStore();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeFolder, setActiveFolder] = useState<string>('all');
  const [smartFilter, setSmartFilter] = useState<ExplorerSmartFilter>('all');
  const [sortBy, setSortBy] = useState<ExplorerSortKey>('newest');
  const [sortDir, setSortDir] = useState<ExplorerSortDir>('desc');
  const [viewMode, setViewMode] = useState<ExplorerViewMode>('grid-lg');
  const [query, setQuery] = useState('');

  // File Properties Modal state (no persistent side inspector)
  const [inspectAssetId, setInspectAssetId] = useState<string | null>(null);
  const [lightboxAsset, setLightboxAsset] = useState<MediaAsset | null>(null);

  // Multi-select & drag-to-folder state
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [bulkMoveTarget, setBulkMoveTarget] = useState<string>(mediaFolders[0]?.id ?? 'products');
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [isExternalFileDrag, setIsExternalFileDrag] = useState(false);

  // Upload progress & refresh
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadCountLabel, setUploadCountLabel] = useState('');
  const [loading, setLoading] = useState(false);

  // Folder Create/Rename Modal & Tree Expansion
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [folderParentInput, setFolderParentInput] = useState<string>('root');
  const [expandedFolderIds, setExpandedFolderIds] = useState<string[]>(['products', 'documents']);

  // Keyboard shortcuts (Escape clears selection when no modal is open)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !inspectAssetId && !lightboxAsset && !folderModalOpen) {
        if (checkedIds.length > 0) setCheckedIds([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkedIds.length, inspectAssetId, lightboxAsset, folderModalOpen]);

  const filtered = useMemo(
    () =>
      filterAndSortMediaAssets(mediaAssets, {
        activeFolder,
        smartFilter,
        query,
        sortBy,
        sortDir,
      }),
    [mediaAssets, activeFolder, smartFilter, query, sortBy, sortDir]
  );

  const storage = useMemo(() => computeStorageBreakdown(mediaAssets, 500), [mediaAssets]);

  const folderTreeCounts = useMemo(() => {
    const counts: Record<string, number> = { all: mediaAssets.length };
    for (const f of mediaFolders) {
      counts[f.id] = countAssetsInFolderTree(f.id, mediaFolders, mediaAssets);
    }
    return counts;
  }, [mediaAssets, mediaFolders]);

  const hierarchicalFolderOptions = useMemo(
    () => buildHierarchicalFolderOptions(mediaFolders),
    [mediaFolders]
  );

  const parentSelectOptions = useMemo(
    () =>
      buildHierarchicalFolderOptions(mediaFolders, {
        value: 'root',
        label: 'مسیر اصلی (پوشه سطح اول)',
      }),
    [mediaFolders]
  );

  const breadcrumbFolders = useMemo(
    () => getFolderBreadcrumbPath(activeFolder, mediaFolders),
    [activeFolder, mediaFolders]
  );

  const currentFolderObj = useMemo(
    () => (activeFolder === 'all' ? null : mediaFolders.find((f) => f.id === activeFolder) ?? null),
    [activeFolder, mediaFolders]
  );

  const currentChildFolders = useMemo(
    () => getChildFolders(activeFolder === 'all' ? null : activeFolder, mediaFolders),
    [activeFolder, mediaFolders]
  );

  const toggleExpandFolder = (folderId: string) => {
    setExpandedFolderIds((prev) =>
      prev.includes(folderId) ? prev.filter((id) => id !== folderId) : [...prev, folderId]
    );
  };

  const openCreateFolderModal = (parentId: string | null = null) => {
    setEditingFolderId(null);
    setFolderNameInput('');
    setFolderParentInput(parentId && parentId !== 'all' ? parentId : 'root');
    setFolderModalOpen(true);
  };

  const navigateToFolder = (folderId: string) => {
    setActiveFolder(folderId);
    setSmartFilter('all');
    if (folderId !== 'all') {
      const ancestors = getFolderBreadcrumbPath(folderId, mediaFolders).map((f) => f.id);
      setExpandedFolderIds((prev) => Array.from(new Set([...prev, ...ancestors])));
    }
  };

  const inspectedIndex = useMemo(
    () => (inspectAssetId ? filtered.findIndex((a) => a.id === inspectAssetId) : -1),
    [filtered, inspectAssetId]
  );

  const inspectedAsset = useMemo(
    () => (inspectAssetId ? mediaAssets.find((m) => m.id === inspectAssetId) ?? null : null),
    [mediaAssets, inspectAssetId]
  );

  const visibleTotalKb = useMemo(
    () => filtered.reduce((acc, item) => acc + resolveAssetSizeKb(item), 0),
    [filtered]
  );

  const selectedTotalKb = useMemo(
    () =>
      mediaAssets
        .filter((a) => checkedIds.includes(a.id))
        .reduce((acc, item) => acc + resolveAssetSizeKb(item), 0),
    [mediaAssets, checkedIds]
  );

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((a) => checkedIds.includes(a.id));

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setCheckedIds([]);
    } else {
      setCheckedIds(filtered.map((a) => a.id));
    }
  };

  const handleSortHeaderClick = (key: ExplorerSortKey) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  };

  const handleFilesSelected = (files: FileList | null, targetFolderOverride?: string) => {
    if (!files || files.length === 0) return;
    const fileArr = Array.from(files);
    const destFolder = targetFolderOverride ?? activeFolder;
    setUploadCountLabel(`${formatPersianNumber(fileArr.length)} فایل`);
    setUploadProgress(24);
    window.setTimeout(() => setUploadProgress(72), 160);
    window.setTimeout(() => {
      setUploadProgress(100);
      for (const file of fileArr) {
        const isImage = file.type.startsWith('image/');
        const previewUrl = isImage ? URL.createObjectURL(file) : '';
        const sizeKb = Math.max(12, Math.round(file.size / 1024));
        uploadMediaAsset({
          name: file.name,
          folder: destFolder === 'all' ? (isImage ? 'products' : 'documents') : destFolder,
          type: isImage ? 'image' : 'document',
          mimeType: file.type || 'application/octet-stream',
          url: previewUrl,
          sizeKb,
          sizeLabel: formatStorageSize(sizeKb),
          dimensions: isImage ? 'تصویر بارگذاری‌شده' : undefined,
          altText: file.name.replace(/\.[^.]+$/, ''),
          uploadedBy: 'سعید محمدی',
          linkedEntities: [],
          tags: [isImage ? 'تصویر' : 'سند'],
        });
      }
      window.setTimeout(() => setUploadProgress(null), 240);
    }, 380);
  };

  const handleRefresh = () => {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 320);
  };

  const handleCopyUrl = (asset: MediaAsset) => {
    const urlText = asset.url || `/storage/media/${asset.folder}/${asset.name}`;
    navigator.clipboard?.writeText(urlText).catch(() => {});
    pushToast({
      tone: 'info',
      title: 'نشانی فایل کپی شد',
      description: urlText,
    });
  };

  const handleCopySelectedUrls = () => {
    const urls = mediaAssets
      .filter((a) => checkedIds.includes(a.id))
      .map((a) => a.url || `/storage/media/${a.folder}/${a.name}`)
      .join('\n');
    if (!urls) return;
    navigator.clipboard?.writeText(urls).catch(() => {});
    pushToast({
      tone: 'info',
      title: `${formatPersianNumber(checkedIds.length)} نشانی فایل کپی شد`,
      description: 'فهرست آدرس فایل‌های انتخاب‌شده در حافظه قرار گرفت.',
    });
  };

  const handleSaveFolder = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!folderNameInput.trim()) return;
    if (editingFolderId) {
      renameMediaFolder(editingFolderId, folderNameInput.trim());
    } else {
      const parentId = folderParentInput === 'root' ? null : folderParentInput;
      const created = createMediaFolder(folderNameInput.trim(), parentId);
      if (parentId) {
        const ancestors = getFolderBreadcrumbPath(parentId, mediaFolders).map((f) => f.id);
        setExpandedFolderIds((prev) => Array.from(new Set([...prev, ...ancestors, parentId])));
      }
      setActiveFolder(created.id);
      setSmartFilter('all');
    }
    setFolderModalOpen(false);
    setFolderNameInput('');
    setEditingFolderId(null);
  };

  // Drag internal media file(s) onto a folder
  const handleAssetDragStart = (e: React.DragEvent, asset: MediaAsset) => {
    const dragIds = checkedIds.includes(asset.id) ? checkedIds : [asset.id];
    e.dataTransfer.setData(INTERNAL_DRAG_MIME, JSON.stringify(dragIds));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleFolderDragOver = (e: React.DragEvent, folderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragOverFolderId !== folderId) {
      setDragOverFolderId(folderId);
    }
  };

  const handleFolderDrop = (e: React.DragEvent, folderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverFolderId(null);
    setIsExternalFileDrag(false);

    const internalRaw = e.dataTransfer.getData(INTERNAL_DRAG_MIME);
    if (internalRaw) {
      try {
        const ids = JSON.parse(internalRaw) as string[];
        if (Array.isArray(ids) && ids.length > 0) {
          bulkMoveMediaAssets(ids, folderId);
          setCheckedIds((prev) => prev.filter((id) => !ids.includes(id)));
        }
      } catch {
        // ignore malformed drag payload
      }
      return;
    }

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesSelected(e.dataTransfer.files, folderId);
    }
  };

  const handleCanvasDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      if (!isExternalFileDrag) setIsExternalFileDrag(true);
    }
  };

  const handleCanvasDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsExternalFileDrag(false);
    }
  };

  const handleCanvasDrop = (e: React.DragEvent) => {
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
      setIsExternalFileDrag(false);
      handleFilesSelected(e.dataTransfer.files);
    } else {
      setIsExternalFileDrag(false);
    }
  };

  const handleStepModal = (delta: -1 | 1) => {
    if (filtered.length <= 1 || inspectedIndex < 0) return;
    const nextIdx = (inspectedIndex + delta + filtered.length) % filtered.length;
    setInspectAssetId(filtered[nextIdx].id);
  };

  const activeFolderLabel = resolveFolderLabel(activeFolder, mediaFolders);
  const activeSmartLabel = getSmartFilterLabel(smartFilter);
  const canNavigateUp = activeFolder !== 'all' || smartFilter !== 'all' || query.trim() !== '';
  const showChildFolderTiles =
    viewMode !== 'list' &&
    smartFilter === 'all' &&
    !query.trim() &&
    currentChildFolders.length > 0;

  const handleNavigateUp = () => {
    if (query.trim() !== '') {
      setQuery('');
      return;
    }
    if (smartFilter !== 'all') {
      setSmartFilter('all');
      return;
    }
    if (activeFolder !== 'all') {
      setActiveFolder(currentFolderObj?.parentId ?? 'all');
    }
  };

  const renderFolderTree = (parentId: string | null, depth: number): React.ReactNode => {
    const items = getChildFolders(parentId, mediaFolders);
    if (items.length === 0) return null;

    return items.map((folder: MediaFolderItem) => {
      const children = getChildFolders(folder.id, mediaFolders);
      const hasChildren = children.length > 0;
      const isExpanded = expandedFolderIds.includes(folder.id);
      const isActive = activeFolder === folder.id;
      const isDropTarget = dragOverFolderId === folder.id;

      return (
        <div key={folder.id} className="space-y-0.5">
          <div
            onDragOver={(e) => handleFolderDragOver(e, folder.id)}
            onDragLeave={() => setDragOverFolderId((cur) => (cur === folder.id ? null : cur))}
            onDrop={(e) => handleFolderDrop(e, folder.id)}
            style={{ paddingRight: `${depth * 14 + 4}px` }}
            className={`group rounded-xl flex items-center justify-between transition-all ${
              isDropTarget
                ? 'bg-[#DBEAFE] dark:bg-blue-500/30 ring-2 ring-[#2563EB] text-[#1D4ED8] dark:text-blue-100'
                : isActive
                ? 'bg-[#EBF2FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-200'
                : 'text-[#334155] dark:text-slate-300 hover:bg-[#EFF4FB] dark:hover:bg-slate-800/70'
            }`}
          >
            <div className="flex items-center min-w-0 flex-1">
              {hasChildren ? (
                <button
                  type="button"
                  aria-label={isExpanded ? `بستن زیرپوشه‌های ${folder.label}` : `باز کردن زیرپوشه‌های ${folder.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpandFolder(folder.id);
                  }}
                  className="w-5 h-5 rounded-md text-[#64748B] dark:text-slate-400 hover:bg-white/70 dark:hover:bg-slate-700/70 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronLeft className="w-3.5 h-3.5" />
                  )}
                </button>
              ) : (
                <span className="w-5 h-5 shrink-0" aria-hidden="true" />
              )}

              <button
                type="button"
                onClick={() => navigateToFolder(folder.id)}
                className="flex-1 min-w-0 h-8.5 px-1.5 text-[12.5px] font-medium flex items-center gap-2 text-right cursor-pointer"
              >
                {isActive || isDropTarget ? (
                  <FolderOpen className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
                ) : (
                  <Folder className="w-4 h-4 text-[#D97706] dark:text-amber-400 shrink-0" />
                )}
                <span className="truncate">{folder.label}</span>
              </button>
            </div>

            <div className="flex items-center gap-0.5 pl-1.5 shrink-0">
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  title={`ایجاد زیرپوشه داخل ${folder.label}`}
                  aria-label={`ایجاد زیرپوشه داخل ${folder.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openCreateFolderModal(folder.id);
                  }}
                  className="w-6 h-6 rounded-lg hover:bg-[var(--tadbir-surface)] dark:hover:bg-slate-700 text-[#2563EB] dark:text-blue-300 flex items-center justify-center cursor-pointer"
                >
                  <FolderPlus className="w-3 h-3" />
                </button>
                {!folder.isSystem && (
                  <>
                    <button
                      type="button"
                      aria-label={`تغییر نام پوشه ${folder.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingFolderId(folder.id);
                        setFolderNameInput(folder.label);
                        setFolderModalOpen(true);
                      }}
                      className="w-6 h-6 rounded-lg hover:bg-[var(--tadbir-surface)] dark:hover:bg-slate-700 text-[#475569] dark:text-slate-300 flex items-center justify-center cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف پوشه ${folder.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        const fallbackParent = folder.parentId ?? 'all';
                        const res = deleteMediaFolder(folder.id);
                        if (res.ok && activeFolder === folder.id) setActiveFolder(fallbackParent);
                      }}
                      className="w-6 h-6 rounded-lg hover:bg-[var(--tadbir-error-bg)] text-[#E11D48] dark:text-rose-400 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </>
                )}
              </div>
              <span className="text-[11px] tabular-nums text-[#64748B] dark:text-slate-400 px-1.5">
                {formatPersianNumber(folderTreeCounts[folder.id] ?? 0)}
              </span>
            </div>
          </div>

          {hasChildren && isExpanded && (
            <div className="space-y-0.5">{renderFolderTree(folder.id, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  const smartViews: {
    id: ExplorerSmartFilter;
    label: string;
    count: number;
    icon: React.ReactNode;
    accent: string;
  }[] = [
    {
      id: 'all',
      label: 'همه فایل‌ها',
      count: mediaAssets.length,
      icon: <HardDrive className="w-4 h-4" />,
      accent: 'text-[#2563EB] dark:text-blue-400',
    },
    {
      id: 'image',
      label: 'تصاویر',
      count: storage.imageCount,
      icon: <ImageIcon className="w-4 h-4" />,
      accent: 'text-[#0891B2] dark:text-cyan-400',
    },
    {
      id: 'document',
      label: 'اسناد و PDF',
      count: storage.docCount,
      icon: <FileText className="w-4 h-4" />,
      accent: 'text-[#D97706] dark:text-amber-400',
    },
    {
      id: 'unused',
      label: 'استفاده‌نشده',
      count: storage.unusedCount,
      icon: <Sparkles className="w-4 h-4" />,
      accent: 'text-[#7C3AED] dark:text-violet-400',
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="فایل منیجر و کتابخانه رسانه"
        subtitle="مدیریت حرفه‌ای پوشه‌ها، تصاویر محصولات، بنرهای CMS و اسناد؛ فایل‌ها را بکشید و روی پوشه‌ها رها کنید یا روی هر فایل کلیک کنید تا پنجره مشخصات باز شود."
        meta={
          <span>
            {formatPersianNumber(mediaAssets.length)} فایل در {formatPersianNumber(mediaFolders.length)} پوشه ·{' '}
            {formatStorageSize(storage.totalKb)}
          </span>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<FolderPlus className="w-4 h-4" />}
              onClick={() => openCreateFolderModal(activeFolder === 'all' ? null : activeFolder)}
            >
              {activeFolder === 'all' ? 'پوشه جدید' : 'زیرپوشه جدید'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={handleRefresh}
            >
              بروزرسانی
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx,.xlsx"
              className="hidden"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />
            <Button
              variant="primary"
              size="sm"
              icon={<Upload className="w-4 h-4" />}
              onClick={() => fileInputRef.current?.click()}
            >
              آپلود فایل
            </Button>
          </>
        }
      />

      {/* Upload Progress Toast-like Inline Banner */}
      {uploadProgress !== null && (
        <div className="woodsy-card p-3.5 flex items-center gap-4">
          <div className="w-9 h-9 rounded-xl bg-[#EEF4FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 flex items-center justify-center shrink-0">
            <Upload className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="font-semibold text-[#1D4ED8] dark:text-blue-300">
                در حال بارگذاری {uploadCountLabel} در «{activeFolderLabel}»...
              </span>
              <span className="tabular-nums font-medium text-[#475569] dark:text-slate-300">
                {formatPersianNumber(uploadProgress)}٪
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#E2E8F0] dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2563EB] rounded-full transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Full-Width Desktop File Explorer Shell */}
      <div className="woodsy-card overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[560px]">
        {/* RTL Start Pane: Navigation Tree + Quick Views + Storage Quota */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-l border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] flex flex-col justify-between">
          <div className="p-3.5 space-y-5">
            {/* Quick Smart Filters */}
            <div>
              <p className="px-2.5 pb-1.5 text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                دسترسی سریع
              </p>
              <nav aria-label="فیلترهای سریع کتابخانه رسانه" className="space-y-0.5">
                {smartViews.map((item) => {
                  const isActive = activeFolder === 'all' && smartFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveFolder('all');
                        setSmartFilter(item.id);
                      }}
                      className={`w-full h-9 px-2.5 rounded-xl text-[12.5px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#EBF2FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-200 font-semibold'
                          : 'text-[#334155] dark:text-slate-300 hover:bg-[#EFF4FB] dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className={isActive ? 'text-[#2563EB] dark:text-blue-300' : item.accent}>
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span
                        className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-md ${
                          isActive
                            ? 'bg-white/90 dark:bg-blue-500/25 text-[#1D4ED8] dark:text-blue-200'
                            : 'text-[#64748B] dark:text-slate-400'
                        }`}
                      >
                        {formatPersianNumber(item.count)}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Nested Folder Tree (with Drag-to-Folder Drop Targets) */}
            <div>
              <div className="flex items-center justify-between px-2.5 pb-1.5">
                <p className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                  درخت پوشه‌ها ({formatPersianNumber(mediaFolders.length)})
                </p>
                <button
                  type="button"
                  aria-label="ایجاد پوشه جدید"
                  onClick={() => openCreateFolderModal(activeFolder === 'all' ? null : activeFolder)}
                  className="w-6 h-6 rounded-lg text-[#64748B] dark:text-slate-400 hover:bg-[var(--tadbir-surface-selected)] hover:text-[#2563EB] dark:hover:bg-blue-500/20 dark:hover:text-blue-300 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-0.5">{renderFolderTree(null, 0)}</div>
            </div>
          </div>

          {/* Storage Breakdown Meter */}
          <div className="p-3.5 border-t border-[var(--tadbir-border-subtle)] space-y-2.5 bg-white/60 dark:bg-[#0D1526]/70">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#0F172A] dark:text-slate-100 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
                فضای ذخیره‌سازی
              </span>
              <span className="text-[11px] font-semibold text-[#2563EB] dark:text-blue-300 tabular-nums">
                {formatPersianNumber(storage.usedMb)} / {formatPersianNumber(storage.quotaMb)} MB
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#E6ECF5] dark:bg-slate-800 overflow-hidden flex">
              <div
                className="h-full bg-[#2563EB]"
                style={{ width: `${Math.max(storage.imageCount > 0 ? 6 : 0, (storage.imagePct * Math.max(8, storage.totalPct)) / 100)}%` }}
                title="تصاویر"
              />
              <div
                className="h-full bg-[#F59E0B]"
                style={{ width: `${Math.max(storage.docCount > 0 ? 4 : 0, (storage.docPct * Math.max(8, storage.totalPct)) / 100)}%` }}
                title="اسناد"
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                تصاویر ({formatPersianNumber(storage.imageCount)})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
                اسناد ({formatPersianNumber(storage.docCount)})
              </span>
            </div>
          </div>
        </aside>

        {/* Main Explorer Canvas */}
        <section
          className="lg:col-span-9 flex flex-col min-w-0 relative bg-[var(--tadbir-glass-surface)]"
          onDragOver={handleCanvasDragOver}
          onDragLeave={handleCanvasDragLeave}
          onDrop={handleCanvasDrop}
        >
          {/* External File Drag-and-Drop Overlay */}
          {isExternalFileDrag && (
            <div className="absolute inset-3 z-30 rounded-2xl border-2 border-dashed border-[#2563EB] bg-[#EBF2FF]/92 dark:bg-[#111E38]/92 backdrop-blur-xs flex flex-col items-center justify-center gap-3 pointer-events-none">
              <div className="w-14 h-14 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center shadow-sm">
                <Upload className="w-7 h-7" />
              </div>
              <p className="text-[15px] font-bold text-[#1E3A8A] dark:text-blue-200">
                فایل‌ها را اینجا رها کنید
              </p>
              <p className="text-[12.5px] text-[#3B82F6] dark:text-blue-300">
                مستقیماً در پوشه «{activeFolderLabel}» بارگذاری خواهند شد
              </p>
            </div>
          )}

          {/* Explorer Top Address Bar + Command Toolbar */}
          <div className="px-4 py-3 border-b border-[var(--tadbir-border-subtle)] space-y-3 bg-[#FCFDFE] dark:bg-[var(--tadbir-glass-surface)]">
            {/* Row 1: Up Button + Breadcrumb Path Bar + View Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  disabled={!canNavigateUp}
                  aria-label="بازگشت یک سطح به بالا"
                  title="بازگشت یک سطح به بالا"
                  onClick={handleNavigateUp}
                  className="w-8 h-8 rounded-xl border border-[var(--tadbir-control-border)] bg-white dark:bg-slate-800/80 text-[#475569] dark:text-slate-300 hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] dark:hover:bg-blue-500/20 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>

                {/* Multi-Level Address / Breadcrumb Bar */}
                <div
                  aria-label="مسیر فعلی فایل منیجر"
                  className="flex-1 min-w-0 h-8 px-3 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[#E2E8F0] dark:border-slate-700/80 flex items-center gap-1.5 text-[12px] overflow-x-auto no-scrollbar"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFolder('all');
                      setSmartFilter('all');
                    }}
                    className={`shrink-0 cursor-pointer transition-colors ${
                      activeFolder === 'all' && !activeSmartLabel
                        ? 'font-semibold text-[#0F172A] dark:text-slate-100'
                        : 'text-[#475569] dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-blue-300 font-medium'
                    }`}
                  >
                    کتابخانه رسانه
                  </button>
                  {breadcrumbFolders.length === 0 ? (
                    <>
                      <ChevronLeft className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                      <span className="font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                        همه فایل‌ها
                      </span>
                    </>
                  ) : (
                    breadcrumbFolders.map((crumb, idx) => {
                      const isLast = idx === breadcrumbFolders.length - 1;
                      return (
                        <React.Fragment key={crumb.id}>
                          <ChevronLeft className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                          {isLast ? (
                            <span className="font-semibold text-[#0F172A] dark:text-slate-100 shrink-0">
                              {crumb.label}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => navigateToFolder(crumb.id)}
                              className="text-[#475569] dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-blue-300 font-medium shrink-0 cursor-pointer"
                            >
                              {crumb.label}
                            </button>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                  {activeSmartLabel && (
                    <>
                      <ChevronLeft className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EBF2FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-300 font-medium shrink-0">
                        {activeSmartLabel}
                        <button
                          type="button"
                          aria-label="حذف فیلتر هوشمند"
                          onClick={() => setSmartFilter('all')}
                          className="hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* 3-Way Explorer View Switcher */}
              <div
                role="group"
                aria-label="حالت نمایش فایل‌ها"
                className="inline-flex p-1 bg-[var(--tadbir-glass-subtle)] border border-[#E1E7F2] dark:border-slate-700/80 rounded-xl shrink-0"
              >
                <button
                  type="button"
                  aria-label="نمای کارت بزرگ"
                  title="نمای کارت بزرگ"
                  onClick={() => setViewMode('grid-lg')}
                  className={`w-8 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    viewMode === 'grid-lg'
                      ? 'bg-white dark:bg-slate-800 text-[#2563EB] dark:text-blue-400 shadow-xs'
                      : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                  }`}
                >
                  <Grid2X2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="نمای کاشی فشرده"
                  title="نمای کاشی فشرده"
                  onClick={() => setViewMode('grid-sm')}
                  className={`w-8 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    viewMode === 'grid-sm'
                      ? 'bg-white dark:bg-slate-800 text-[#2563EB] dark:text-blue-400 shadow-xs'
                      : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="نمای جزئیات جدولی"
                  title="نمای جزئیات جدولی"
                  onClick={() => setViewMode('list')}
                  className={`w-8 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-white dark:bg-slate-800 text-[#2563EB] dark:text-blue-400 shadow-xs'
                      : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Row 2: Select All + Search + Sort + Direction */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 pl-2.5 border-l border-[var(--tadbir-border-subtle)]">
                <Checkbox
                  size="sm"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAllVisible}
                  ariaLabel="انتخاب همه فایل‌های این نما"
                />
                <span className="text-[12px] text-[#475569] dark:text-slate-300">همه</span>
              </div>

              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="جستجو در نام فایل، متن Alt، برچسب، آپلودکننده یا محصول متصل..."
                  className="w-full h-9 bg-white dark:bg-[#0E1626] border border-[var(--tadbir-control-border)] focus:border-[#2563EB] dark:focus:border-blue-500 rounded-xl pr-9 pl-8 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] focus:outline-none transition-colors"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="پاک کردن جستجو"
                    onClick={() => setQuery('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="w-36">
                <CustomSelect
                  size="sm"
                  value={sortBy}
                  onChange={(v) => setSortBy(v as ExplorerSortKey)}
                  ariaLabel="مرتب‌سازی فایل‌ها"
                  options={[
                    { value: 'newest', label: 'تاریخ بارگذاری' },
                    { value: 'name', label: 'نام فایل' },
                    { value: 'size', label: 'حجم فایل' },
                    { value: 'usage', label: 'تعداد استفاده' },
                  ]}
                />
              </div>

              <button
                type="button"
                aria-label={sortDir === 'desc' ? 'مرتب‌سازی نزولی (کلیک برای صعودی)' : 'مرتب‌سازی صعودی (کلیک برای نزولی)'}
                title={sortDir === 'desc' ? 'نزولی' : 'صعودی'}
                onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
                className="h-9 px-2.5 rounded-xl bg-white dark:bg-[#0E1626] border border-[var(--tadbir-control-border)] text-[#475569] dark:text-slate-300 hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] dark:hover:bg-blue-500/20 dark:hover:text-blue-200 transition-colors flex items-center gap-1.5 text-[12px] font-medium cursor-pointer"
              >
                {sortDir === 'desc' ? (
                  <ArrowDownWideNarrow className="w-4 h-4" />
                ) : (
                  <ArrowUpNarrowWide className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">{sortDir === 'desc' ? 'نزولی' : 'صعودی'}</span>
              </button>
            </div>
          </div>

          {/* Bulk Selection Action Bar */}
          {checkedIds.length > 0 && (
            <div className="px-4 py-2.5 bg-[#EEF4FF] dark:bg-blue-500/15 border-b border-[#BFDBFE] dark:border-blue-500/30 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#1D4ED8] dark:text-blue-200">
                <CheckSquare className="w-4 h-4" />
                <span>
                  {formatPersianNumber(checkedIds.length)} فایل انتخاب شده ({formatStorageSize(selectedTotalKb)})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-48">
                  <CustomSelect
                    size="sm"
                    value={bulkMoveTarget}
                    onChange={setBulkMoveTarget}
                    ariaLabel="پوشه مقصد انتقال گروهی"
                    options={hierarchicalFolderOptions}
                  />
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<FolderInput className="w-3.5 h-3.5" />}
                  onClick={() => {
                    bulkMoveMediaAssets(checkedIds, bulkMoveTarget);
                    setCheckedIds([]);
                  }}
                >
                  انتقال
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Copy className="w-3.5 h-3.5" />}
                  onClick={handleCopySelectedUrls}
                >
                  کپی نشانی‌ها
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() => {
                    bulkDeleteMediaAssets(checkedIds);
                    if (inspectAssetId && checkedIds.includes(inspectAssetId)) {
                      setInspectAssetId(null);
                    }
                    setCheckedIds([]);
                  }}
                >
                  حذف
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setCheckedIds([])}>
                  لغو
                </Button>
              </div>
            </div>
          )}

          {/* Explorer Body Canvas */}
          <div className="flex-1 p-4 sm:p-5 overflow-y-auto">
            {loading ? (
              <MediaGridSkeleton />
            ) : (
              <div className="space-y-5">
                {/* Folder & Subfolder Tiles Strip (works at root AND inside any parent folder) */}
                {showChildFolderTiles && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[12px] font-semibold text-[#64748B] dark:text-slate-400">
                        {activeFolder === 'all' ? 'پوشه‌های اصلی' : `زیرپوشه‌های «${activeFolderLabel}»`}
                      </h2>
                      <div className="flex items-center gap-3">
                        <span className="hidden sm:inline text-[11px] text-[#94A3B8] dark:text-slate-500">
                          فایل‌ها را می‌توانید روی هر پوشه بکشید و رها کنید
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            openCreateFolderModal(activeFolder === 'all' ? null : activeFolder)
                          }
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          <FolderPlus className="w-3.5 h-3.5" />
                          <span>{activeFolder === 'all' ? 'پوشه جدید' : 'زیرپوشه جدید'}</span>
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                      {currentChildFolders.map((folder) => {
                        const isDrop = dragOverFolderId === folder.id;
                        const childSubCount = getChildFolders(folder.id, mediaFolders).length;
                        return (
                          <button
                            key={folder.id}
                            type="button"
                            onClick={() => navigateToFolder(folder.id)}
                            onDragOver={(e) => handleFolderDragOver(e, folder.id)}
                            onDragLeave={() =>
                              setDragOverFolderId((cur) => (cur === folder.id ? null : cur))
                            }
                            onDrop={(e) => handleFolderDrop(e, folder.id)}
                            className={`p-3 rounded-2xl border text-right flex items-center gap-3 transition-all cursor-pointer ${
                              isDrop
                                ? 'border-[#2563EB] bg-[#EBF2FF] dark:bg-blue-500/25 ring-2 ring-[#2563EB]/30'
                                : 'border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] hover:border-[#93C5FD] hover:bg-[#F3F8FF] dark:hover:border-blue-500/40 dark:hover:bg-blue-500/10'
                            }`}
                          >
                            <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] dark:bg-amber-500/15 text-[#D97706] dark:text-amber-400 flex items-center justify-center shrink-0">
                              <Folder className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                                {folder.label}
                              </p>
                              <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 tabular-nums mt-0.5 truncate">
                                {formatPersianNumber(folderTreeCounts[folder.id] ?? 0)} فایل
                                {childSubCount > 0 &&
                                  ` · ${formatPersianNumber(childSubCount)} زیرپوشه`}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Files Area */}
                {filtered.length === 0 ? (
                  showChildFolderTiles ? (
                    <div className="rounded-2xl border border-dashed border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-4 py-6 text-center space-y-2">
                      <p className="text-[12.5px] font-medium text-[#475569] dark:text-slate-300">
                        فایل مستقیمی در ریشه «{activeFolderLabel}» وجود ندارد؛ می‌توانید یکی از زیرپوشه‌های بالا را باز کنید یا فایل جدید آپلود کنید.
                      </p>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Upload className="w-3.5 h-3.5" />}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        آپلود فایل در این پوشه
                      </Button>
                    </div>
                  ) : (
                    <EmptyState
                      icon={<FolderOpen className="w-5 h-5" />}
                      title="فایلی در این مسیر یافت نشد"
                      description="عبارت جستجو یا فیلتر را تغییر دهید، یا فایل‌های جدیدی از رایانه بکشید و اینجا رها کنید."
                      action={
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Upload className="w-3.5 h-3.5" />}
                          onClick={() => fileInputRef.current?.click()}
                        >
                          آپلود فایل جدید
                        </Button>
                      }
                    />
                  )
                ) : viewMode === 'list' ? (
                  /* Detailed Explorer Table View */
                  <div className="rounded-2xl border border-[var(--tadbir-border-subtle)] overflow-x-auto">
                    <table className="w-full text-right border-collapse min-w-[720px]">
                      <thead>
                        <tr className="bg-[#F8FAFC] dark:bg-[#0F172A] border-b border-[var(--tadbir-border-subtle)] text-[11.5px] font-semibold text-[#64748B] dark:text-slate-400">
                          <th className="py-2.5 pr-3 pl-2 w-10">
                            <Checkbox
                              size="sm"
                              checked={allVisibleSelected}
                              onChange={toggleSelectAllVisible}
                              ariaLabel="انتخاب همه ردیف‌ها"
                            />
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleSortHeaderClick('name')}
                              className="inline-flex items-center gap-1 hover:text-[#2563EB] dark:hover:text-blue-300 cursor-pointer"
                            >
                              <span>نام فایل</span>
                            </button>
                          </th>
                          <th className="py-2.5 px-3">پوشه</th>
                          <th className="py-2.5 px-3">فرمت / ابعاد</th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleSortHeaderClick('size')}
                              className="inline-flex items-center gap-1 hover:text-[#2563EB] dark:hover:text-blue-300 cursor-pointer"
                            >
                              <span>حجم</span>
                            </button>
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleSortHeaderClick('newest')}
                              className="inline-flex items-center gap-1 hover:text-[#2563EB] dark:hover:text-blue-300 cursor-pointer"
                            >
                              <span>تاریخ و آپلودکننده</span>
                            </button>
                          </th>
                          <th className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => handleSortHeaderClick('usage')}
                              className="inline-flex items-center gap-1 hover:text-[#2563EB] dark:hover:text-blue-300 cursor-pointer"
                            >
                              <span>استفاده</span>
                            </button>
                          </th>
                          <th className="py-2.5 pl-3 pr-2 text-left">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF2F7] dark:divide-slate-800/80 text-[12.5px]">
                        {filtered.map((asset) => {
                          const isChecked = checkedIds.includes(asset.id);
                          const ext = getFileExtension(asset.name, asset.mimeType);
                          return (
                            <tr
                              key={asset.id}
                              draggable
                              onDragStart={(e) => handleAssetDragStart(e, asset)}
                              onClick={() => setInspectAssetId(asset.id)}
                              className={`transition-colors cursor-pointer ${
                                isChecked
                                  ? 'bg-[#EEF4FF]/80 dark:bg-blue-500/15'
                                  : 'hover:bg-[#F5F9FF] dark:hover:bg-slate-800/50'
                              }`}
                            >
                              <td
                                className="py-2.5 pr-3 pl-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Checkbox
                                  size="sm"
                                  checked={isChecked}
                                  onChange={() => toggleChecked(asset.id)}
                                  ariaLabel={`انتخاب ${asset.name}`}
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  {asset.type === 'image' && asset.url ? (
                                    <div className="w-9 h-9 rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-slate-700 bg-[var(--tadbir-glass-subtle)] shrink-0">
                                      <ProgressiveImage
                                        src={asset.url}
                                        alt={asset.altText}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                  ) : (
                                    <div className="w-9 h-9 rounded-xl bg-[#FEF3C7] dark:bg-amber-500/15 text-[#D97706] dark:text-amber-400 flex items-center justify-center shrink-0">
                                      <FileText className="w-4 h-4" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p
                                      className="font-semibold text-[#0F172A] dark:text-slate-100 truncate max-w-[230px]"
                                      dir="ltr"
                                    >
                                      {asset.name}
                                    </p>
                                    <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 truncate max-w-[230px]">
                                      {asset.altText}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F1F5F9] dark:bg-slate-800 text-[#334155] dark:text-slate-300 text-[11.5px] font-medium">
                                  {resolveFolderLabel(asset.folder, mediaFolders)}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-1.5">
                                  <span className="px-1.5 py-0.5 rounded-md bg-[#EBF2FF] dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300 text-[10.5px] font-mono font-semibold">
                                    {ext}
                                  </span>
                                  {asset.dimensions && (
                                    <span className="text-[11.5px] text-[#64748B] dark:text-slate-400 font-mono" dir="ltr">
                                      {asset.dimensions}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 tabular-nums text-[#334155] dark:text-slate-300 whitespace-nowrap">
                                {asset.sizeLabel}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <p className="text-[12px] text-[#0F172A] dark:text-slate-200 tabular-nums">
                                  {asset.uploadedAtJalali}
                                </p>
                                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                                  {asset.uploadedBy}
                                </p>
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`text-[11.5px] font-medium tabular-nums ${
                                    asset.linkedEntities.length > 0
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-[#94A3B8] dark:text-slate-500'
                                  }`}
                                >
                                  {asset.linkedEntities.length > 0
                                    ? `${formatPersianNumber(asset.linkedEntities.length)} مورد`
                                    : 'استفاده‌نشده'}
                                </span>
                              </td>
                              <td
                                className="py-2.5 pl-3 pr-2"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    aria-label={`مشخصات ${asset.name}`}
                                    title="مشخصات و ویرایش"
                                    onClick={() => setInspectAssetId(asset.id)}
                                    className="w-7 h-7 rounded-lg text-[#475569] dark:text-slate-300 hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] dark:hover:bg-blue-500/20 dark:hover:text-blue-200 flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Info className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`کپی نشانی ${asset.name}`}
                                    title="کپی نشانی"
                                    onClick={() => handleCopyUrl(asset)}
                                    className="w-7 h-7 rounded-lg text-[#475569] dark:text-slate-300 hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] dark:hover:bg-blue-500/20 dark:hover:text-blue-200 flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`حذف ${asset.name}`}
                                    title="حذف فایل"
                                    onClick={() => {
                                      deleteMediaAsset(asset.id);
                                      setCheckedIds((prev) => prev.filter((x) => x !== asset.id));
                                    }}
                                    className="w-7 h-7 rounded-lg text-[#E11D48] dark:text-rose-400 hover:bg-[var(--tadbir-error-bg)] flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  /* Grid Large & Compact Tiles Views */
                  <div className="space-y-2.5">
                    {showChildFolderTiles && (
                      <h2 className="text-[12px] font-semibold text-[#64748B] dark:text-slate-400">
                        فایل‌ها ({formatPersianNumber(filtered.length)})
                      </h2>
                    )}
                    <div
                      className={
                        viewMode === 'grid-lg'
                          ? 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5'
                          : 'grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-5 gap-2.5'
                      }
                    >
                      {filtered.map((asset) => {
                        const isChecked = checkedIds.includes(asset.id);
                        const ext = getFileExtension(asset.name, asset.mimeType);
                        return (
                          <div
                            key={asset.id}
                            draggable
                            onDragStart={(e) => handleAssetDragStart(e, asset)}
                            className={`relative rounded-2xl border overflow-hidden transition-all group ${
                              isChecked
                                ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20 bg-[#F5F9FF] dark:bg-blue-500/10'
                                : 'border-[var(--tadbir-border-subtle)] hover:border-[#93C5FD] dark:hover:border-blue-500/50 bg-[var(--tadbir-glass-surface)]'
                            }`}
                          >
                            {/* Top Overlay Controls */}
                            <div
                              className="absolute top-2.5 right-2.5 z-10"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Checkbox
                                size="sm"
                                checked={isChecked}
                                onChange={() => toggleChecked(asset.id)}
                                ariaLabel={`انتخاب ${asset.name}`}
                              />
                            </div>

                            <div className="absolute top-2 left-2 z-10 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                              <button
                                type="button"
                                aria-label={`کپی نشانی ${asset.name}`}
                                title="کپی نشانی"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyUrl(asset);
                                }}
                                className="w-7 h-7 rounded-lg bg-[#0F172A]/72 hover:bg-[#0F172A] text-white flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              {asset.type === 'image' && asset.url && (
                                <button
                                  type="button"
                                  aria-label={`بزرگنمایی ${asset.name}`}
                                  title="بزرگنمایی"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setLightboxAsset(asset);
                                  }}
                                  className="w-7 h-7 rounded-lg bg-[#0F172A]/72 hover:bg-[#0F172A] text-white flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Maximize2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            {/* Accessible Card Button Opening File Properties Modal */}
                            <button
                              type="button"
                              aria-label={`باز کردن مشخصات فایل ${asset.name}`}
                              onClick={() => setInspectAssetId(asset.id)}
                              className="w-full text-right block cursor-pointer focus:outline-none"
                            >
                              <div
                                className={`relative bg-[var(--tadbir-glass-subtle)] flex items-center justify-center overflow-hidden ${
                                  viewMode === 'grid-lg' ? 'aspect-[4/3]' : 'aspect-square'
                                }`}
                              >
                                {asset.type === 'image' && asset.url ? (
                                  <ProgressiveImage
                                    src={asset.url}
                                    alt={asset.altText}
                                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                                  />
                                ) : (
                                  <div className="flex flex-col items-center gap-1.5 text-[#D97706] dark:text-amber-400">
                                    <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] dark:bg-amber-500/15 flex items-center justify-center">
                                      <FileText className="w-5 h-5" />
                                    </div>
                                    <span className="text-[10.5px] font-mono font-semibold uppercase">
                                      {ext}
                                    </span>
                                  </div>
                                )}
                                <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-md bg-white/90 dark:bg-slate-900/85 border border-[#E2E8F0] dark:border-slate-700 text-[10px] font-mono font-semibold text-[#334155] dark:text-slate-200">
                                  {ext}
                                </span>
                              </div>

                              <div className={viewMode === 'grid-lg' ? 'p-3' : 'p-2.5'}>
                                <p
                                  className="text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100 truncate"
                                  dir="ltr"
                                >
                                  {asset.name}
                                </p>
                                <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#64748B] dark:text-slate-400">
                                  <span className="truncate">{asset.sizeLabel}</span>
                                  <span className="shrink-0 tabular-nums">
                                    {viewMode === 'grid-lg'
                                      ? asset.uploadedAtJalali
                                      : resolveFolderLabel(asset.folder, mediaFolders)}
                                  </span>
                                </div>
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Explorer Status Bar Footer */}
          <footer className="px-4 py-2 border-t border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B] dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <span>
                نمایش <strong className="text-[#0F172A] dark:text-slate-200">{formatPersianNumber(filtered.length)}</strong> از{' '}
                {formatPersianNumber(mediaAssets.length)} مورد
              </span>
              <span className="text-[#CBD5E1] dark:text-slate-700">|</span>
              <span>حجم این نما: {formatStorageSize(visibleTotalKb)}</span>
              {checkedIds.length > 0 && (
                <>
                  <span className="text-[#CBD5E1] dark:text-slate-700">|</span>
                  <span className="text-[#1D4ED8] dark:text-blue-300 font-medium">
                    {formatPersianNumber(checkedIds.length)} مورد انتخاب شده ({formatStorageSize(selectedTotalKb)})
                  </span>
                </>
              )}
            </div>
            <span className="hidden md:inline text-[11px] text-[#94A3B8] dark:text-slate-500">
              برای مشاهده مشخصات روی هر فایل کلیک کنید · برای انتقال، فایل را روی پوشه بکشید
            </span>
          </footer>
        </section>
      </div>

      {/* File Properties & Preview Modal (Replaces Side Inspector) */}
      <FilePropertiesModal
        asset={inspectedAsset}
        folders={mediaFolders}
        currentIndex={inspectedIndex >= 0 ? inspectedIndex : 0}
        totalCount={filtered.length}
        onClose={() => setInspectAssetId(null)}
        onPrev={() => handleStepModal(-1)}
        onNext={() => handleStepModal(1)}
        onSave={(id, patch) => updateMediaAsset(id, patch)}
        onDelete={(id) => {
          deleteMediaAsset(id);
          setCheckedIds((prev) => prev.filter((x) => x !== id));
        }}
        onCopyUrl={handleCopyUrl}
        onOpenLightbox={(a) => setLightboxAsset(a)}
      />

      {/* Create / Rename Custom Folder Modal */}
      <Modal
        open={folderModalOpen}
        onClose={() => setFolderModalOpen(false)}
        title={
          editingFolderId
            ? 'تغییر نام پوشه رسانه'
            : folderParentInput !== 'root'
              ? 'ایجاد زیرپوشه جدید'
              : 'ایجاد پوشه جدید'
        }
        subtitle="برای دسته‌بندی چندسطحی تصاویر کمپین‌ها، عکاسی محصولات و اسناد، پوشه یا زیرپوشه اختصاصی بسازید."
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setFolderModalOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={() => handleSaveFolder()}>
              {editingFolderId ? 'ذخیره نام جدید' : 'ایجاد پوشه'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveFolder} className="space-y-4">
          {!editingFolderId && (
            <Field label="پوشه والد">
              <CustomSelect
                value={folderParentInput}
                onChange={setFolderParentInput}
                ariaLabel="انتخاب پوشه والد"
                options={parentSelectOptions}
              />
            </Field>
          )}
          <Field label="عنوان پوشه" required>
            <Input
              value={folderNameInput}
              onChange={(e) => setFolderNameInput(e.target.value)}
              placeholder="مثلاً: تصاویر کمپین یلدا ۱۴۰۴"
              autoFocus
            />
          </Field>
        </form>
      </Modal>

      {/* Fullscreen Lightbox Image Preview Modal */}
      <Modal
        open={Boolean(lightboxAsset)}
        onClose={() => setLightboxAsset(null)}
        title={lightboxAsset?.altText || lightboxAsset?.name || 'پیش‌نمایش فایل'}
        subtitle={
          lightboxAsset
            ? `${lightboxAsset.name} · ${lightboxAsset.sizeLabel}${
                lightboxAsset.dimensions ? ` · ${lightboxAsset.dimensions}` : ''
              }`
            : undefined
        }
        size="xl"
        footer={
          lightboxAsset && (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={<Copy className="w-3.5 h-3.5" />}
                onClick={() => handleCopyUrl(lightboxAsset)}
              >
                کپی نشانی
              </Button>
              <Button variant="primary" size="sm" onClick={() => setLightboxAsset(null)}>
                بستن پیش‌نمایش
              </Button>
            </div>
          )
        }
      >
        {lightboxAsset && (
          <div className="rounded-2xl overflow-hidden bg-[var(--tadbir-glass-subtle)] border border-[#E2E8F0] dark:border-slate-700 max-h-[65vh] flex items-center justify-center p-2">
            <ProgressiveImage
              src={lightboxAsset.url}
              alt={lightboxAsset.altText}
              className="max-h-[62vh] w-auto object-contain rounded-xl"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
