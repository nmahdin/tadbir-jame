import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Link2,
  Maximize2,
  Plus,
  Tag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Field, Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { formatPersianNumber } from '../../domain/formatters';
import { buildHierarchicalFolderOptions, getFileExtension } from '../../domain/mediaExplorer';
import type { MediaAsset, MediaFolder, MediaFolderItem } from '../../domain/types';

export interface FilePropertiesModalProps {
  asset: MediaAsset | null;
  folders: MediaFolderItem[];
  currentIndex: number;
  totalCount: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSave: (
    id: string,
    patch: { name: string; altText: string; folder: MediaFolder; tags: string[] }
  ) => void;
  onDelete: (id: string) => void;
  onCopyUrl: (asset: MediaAsset) => void;
  onOpenLightbox: (asset: MediaAsset) => void;
}

export function FilePropertiesModal({
  asset,
  folders,
  currentIndex,
  totalCount,
  onClose,
  onPrev,
  onNext,
  onSave,
  onDelete,
  onCopyUrl,
  onOpenLightbox,
}: FilePropertiesModalProps) {
  const [editName, setEditName] = useState('');
  const [editAlt, setEditAlt] = useState('');
  const [editFolder, setEditFolder] = useState<MediaFolder>('products');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!asset) return;
    setEditName(asset.name);
    setEditAlt(asset.altText);
    setEditFolder(asset.folder);
    setTags(asset.tags ?? []);
    setTagInput('');
    setCopiedUrl(false);
  }, [asset]);

  const fileUrl = asset ? asset.url || `/storage/media/${asset.folder}/${asset.name}` : '';
  const extension = asset ? getFileExtension(asset.name, asset.mimeType) : '';

  const handleAddTag = () => {
    const parts = tagInput
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setTags((prev) => Array.from(new Set([...prev, ...parts])));
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleCopy = () => {
    if (!asset) return;
    onCopyUrl(asset);
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset) return;
    const pendingTags = tagInput
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const mergedTags = Array.from(new Set([...tags, ...pendingTags]));
    onSave(asset.id, {
      name: editName.trim() || asset.name,
      altText: editAlt.trim(),
      folder: editFolder,
      tags: mergedTags,
    });
    onClose();
  };

  return (
    <Modal
      open={Boolean(asset)}
      onClose={onClose}
      title={asset ? `مشخصات فایل — ${asset.name}` : 'مشخصات فایل'}
      subtitle={
        asset
          ? `فایل ${formatPersianNumber(currentIndex + 1)} از ${formatPersianNumber(totalCount)} · ${asset.sizeLabel} · ${extension}`
          : undefined
      }
      size="xl"
      footer={
        asset && (
          <div className="w-full flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                variant="danger"
                size="sm"
                icon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() => {
                  onDelete(asset.id);
                  onClose();
                }}
              >
                حذف دائمی فایل
              </Button>
              {totalCount > 1 && (
                <div className="hidden sm:flex items-center gap-1 pr-2 border-r border-[#E2E8F0] dark:border-slate-700/80">
                  <button
                    type="button"
                    aria-label="فایل قبلی"
                    onClick={onPrev}
                    className="h-8 px-2.5 rounded-xl text-[12px] font-medium text-[#475569] dark:text-slate-300 bg-white dark:bg-slate-800 border border-[var(--tadbir-control-border)] hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] dark:hover:bg-blue-500/20 dark:hover:text-blue-200 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                    <span>قبلی</span>
                  </button>
                  <button
                    type="button"
                    aria-label="فایل بعدی"
                    onClick={onNext}
                    className="h-8 px-2.5 rounded-xl text-[12px] font-medium text-[#475569] dark:text-slate-300 bg-white dark:bg-slate-800 border border-[var(--tadbir-control-border)] hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] dark:hover:bg-blue-500/20 dark:hover:text-blue-200 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>بعدی</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={onClose}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" type="submit" form="file-properties-form">
                ذخیره تغییرات
              </Button>
            </div>
          </div>
        )
      }
    >
      {asset && (
        <form
          id="file-properties-form"
          onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          {/* Left/Start Preview & Technical Info Column */}
          <div className="lg:col-span-5 space-y-4">
            <div className="relative rounded-2xl overflow-hidden border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] aspect-[4/3] flex items-center justify-center group">
              {asset.type === 'image' && asset.url ? (
                <>
                  <ProgressiveImage
                    src={asset.url}
                    alt={asset.altText}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label="نمایش تمام‌صفحه تصویر"
                    onClick={() => onOpenLightbox(asset)}
                    className="absolute top-3 left-3 h-8 px-2.5 rounded-xl bg-[#0F172A]/75 hover:bg-[#0F172A] text-white text-[11.5px] font-medium flex items-center gap-1.5 backdrop-blur-xs transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>بزرگنمایی</span>
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center gap-2.5 text-[#2563EB] dark:text-blue-400">
                  <div className="w-16 h-16 rounded-2xl bg-[#EBF2FF] dark:bg-blue-500/15 border border-[#BFDBFE] dark:border-blue-500/30 flex items-center justify-center">
                    <FileText className="w-8 h-8" />
                  </div>
                  <span className="text-[12px] font-mono font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-[var(--tadbir-control-border)] text-[#334155] dark:text-slate-200">
                    {extension}
                  </span>
                </div>
              )}
              <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded-lg bg-white/92 dark:bg-slate-900/90 border border-[#E2E8F0] dark:border-slate-700 text-[10.5px] font-mono font-semibold text-[#334155] dark:text-slate-200">
                {extension}
              </span>
            </div>

            {/* Direct URL & Download Actions */}
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-700/80 bg-[#F8FAFC] dark:bg-[#0F172A]/60 p-3 space-y-2.5">
              <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#475569] dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
                  نشانی مستقیم فایل (URL)
                </span>
                {copiedUrl && (
                  <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 text-[11px]">
                    <Check className="w-3 h-3" />
                    کپی شد
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  dir="ltr"
                  value={fileUrl}
                  aria-label="نشانی مستقیم فایل"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-xl bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-control-border)] text-[11.5px] font-mono text-[#334155] dark:text-slate-300 focus:outline-none"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<Copy className="w-3.5 h-3.5" />}
                  onClick={handleCopy}
                >
                  کپی
                </Button>
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                {asset.url ? (
                  <a
                    href={asset.url}
                    download={asset.name}
                    className="flex-1 h-8 rounded-xl bg-white dark:bg-slate-800 border border-[var(--tadbir-control-border)] hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] dark:hover:bg-blue-500/20 dark:hover:text-blue-200 text-[#334155] dark:text-slate-200 text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>دانلود فایل</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex-1 h-8 rounded-xl bg-white dark:bg-slate-800 border border-[var(--tadbir-control-border)] hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] dark:hover:bg-blue-500/20 dark:hover:text-blue-200 text-[#334155] dark:text-slate-200 text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>کپی مسیر مخزن</span>
                  </button>
                )}
              </div>
            </div>

            {/* Technical Specs Card */}
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-700/80 bg-[var(--tadbir-glass-surface)] divide-y divide-[#F1F5F9] dark:divide-slate-800 text-[12px]">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5" />
                  حجم فایل
                </span>
                <span className="font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                  {asset.sizeLabel}
                </span>
              </div>
              {asset.dimensions && (
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5" />
                    ابعاد تصویر
                  </span>
                  <span className="font-mono font-medium text-[#0F172A] dark:text-slate-100" dir="ltr">
                    {asset.dimensions}
                  </span>
                </div>
              )}
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  نوع MIME
                </span>
                <span className="font-mono text-[11.5px] text-[#334155] dark:text-slate-300" dir="ltr">
                  {asset.mimeType}
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  آپلودکننده
                </span>
                <span className="font-medium text-[#0F172A] dark:text-slate-100">
                  {asset.uploadedBy}
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  تاریخ بارگذاری
                </span>
                <span className="font-medium text-[#0F172A] dark:text-slate-100 tabular-nums">
                  {asset.uploadedAtJalali}
                </span>
              </div>
            </div>
          </div>

          {/* Right/End Editable Metadata & Usage Column */}
          <div className="lg:col-span-7 space-y-4">
            <Field label="نام فایل (با پسوند)">
              <Input
                dir="ltr"
                className="text-left font-mono text-[13px]"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </Field>

            <Field
              label="عنوان و متن جایگزین (Alt / سئو تصویر)"
              helperText="برای دسترس‌پذیری و رتبه‌بندی تصاویر در فروشگاه آنلاین استفاده می‌شود."
            >
              <Input
                value={editAlt}
                onChange={(e) => setEditAlt(e.target.value)}
                placeholder="توضیح کوتاه و دقیق از محتوای فایل..."
              />
            </Field>

            <Field label="پوشه نگهداری">
              <CustomSelect
                value={editFolder}
                onChange={setEditFolder}
                ariaLabel="پوشه نگهداری فایل"
                options={buildHierarchicalFolderOptions(folders)}
              />
            </Field>

            {/* Interactive Tag Chips */}
            <div className="space-y-2">
              <label className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
                <span>برچسب‌های جستجو</span>
              </label>
              <div className="flex items-center gap-2">
                <Input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="برچسب جدید بنویسید و Enter بزنید..."
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={handleAddTag}
                >
                  افزودن
                </Button>
              </div>
              {tags.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#EEF4FF] dark:bg-blue-500/15 border border-[#BFDBFE] dark:border-blue-500/30 text-[12px] font-medium text-[#1D4ED8] dark:text-blue-300"
                    >
                      <span>#{tag}</span>
                      <button
                        type="button"
                        aria-label={`حذف برچسب ${tag}`}
                        onClick={() => handleRemoveTag(tag)}
                        className="w-4 h-4 rounded-md hover:bg-[#DBEAFE] dark:hover:bg-blue-500/30 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[11.5px] text-[#64748B] dark:text-slate-400">
                  هنوز برچسبی ثبت نشده است.
                </p>
              )}
            </div>

            {/* Linked Entities Card */}
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-700/80 bg-[#F8FAFC] dark:bg-[#0F172A]/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[12.5px] font-semibold text-[#0F172A] dark:text-slate-100 flex items-center gap-1.5">
                  <FolderOpen className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
                  <span>محل‌های استفاده در سامانه</span>
                </h3>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#475569] dark:text-slate-300 tabular-nums">
                  {formatPersianNumber(asset.linkedEntities.length)} مورد
                </span>
              </div>
              {asset.linkedEntities.length === 0 ? (
                <p className="text-[12px] text-[#64748B] dark:text-slate-400">
                  این فایل در حال حاضر به هیچ محصول یا صفحه‌ای متصل نیست و قابل پاک‌سازی است.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {asset.linkedEntities.map((ent, idx) => (
                    <li
                      key={idx}
                      className="px-3 py-2 rounded-xl bg-[var(--tadbir-glass-surface)] border border-[#E2E8F0] dark:border-slate-700/70 text-[12.5px] text-[#1E293B] dark:text-slate-200 flex items-center gap-2"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] dark:bg-blue-400 shrink-0" />
                      <span className="truncate">{ent}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
