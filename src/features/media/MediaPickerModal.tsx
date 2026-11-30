import React, { useMemo, useRef, useState } from 'react';
import { Check, ImagePlus, Search, Upload } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { useAdminStore } from '../../services/store';
import type { MediaAsset } from '../../domain/types';

interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  selectedUrl?: string;
  onSelect: (asset: MediaAsset) => void;
  title?: string;
}

export function MediaPickerModal({
  open,
  onClose,
  selectedUrl,
  onSelect,
  title = 'انتخاب تصویر از کتابخانه فایل‌ها',
}: MediaPickerModalProps) {
  const { mediaAssets, uploadMediaAsset } = useAdminStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(false);

  const imageAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mediaAssets.filter((m) => {
      if (m.type !== 'image') return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.altText.toLowerCase().includes(q)
      );
    });
  }, [mediaAssets, query]);

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const objectUrl = URL.createObjectURL(file);
    window.setTimeout(() => {
      const created = uploadMediaAsset({
        name: file.name,
        folder: 'products',
        type: 'image',
        mimeType: file.type || 'image/jpeg',
        url: objectUrl,
        sizeLabel: `${Math.max(12, Math.round(file.size / 1024))} کیلوبایت`,
        dimensions: 'تصویر آپلودشده',
        altText: file.name.replace(/\.[^.]+$/, ''),
        uploadedBy: 'سعید محمدی',
        linkedEntities: ['محصول در حال ویرایش'],
      });
      setUploading(false);
      onSelect(created);
      onClose();
    }, 380);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle="از تصاویر موجود در کتابخانه انتخاب کنید یا تصویر جدیدی از سیستم خود بارگذاری نمایید."
      size="xl"
      footer={
        <div className="w-full flex items-center justify-between gap-3">
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUploadFile}
            />
            <Button
              variant="subtle"
              size="sm"
              loading={uploading}
              icon={<Upload className="w-3.5 h-3.5" />}
              onClick={() => fileInputRef.current?.click()}
            >
              آپلود تصویر جدید
            </Button>
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            بستن
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#7B869B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو بر اساس نام فایل یا توضیح تصویر..."
            className="w-full h-10 bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-control-border)] rounded-xl pr-10 pl-4 text-[13px] text-[var(--tadbir-text-primary)] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
          />
        </div>

        {imageAssets.length === 0 ? (
          <div className="py-10 text-center text-[13px] text-[var(--tadbir-text-muted)] flex flex-col items-center gap-2">
            <ImagePlus className="w-6 h-6 text-[var(--tadbir-text-muted)]" />
            <span>تصویری با این جستجو پیدا نشد.</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {imageAssets.map((asset) => {
              const isSelected = selectedUrl === asset.url;
              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    onSelect(asset);
                    onClose();
                  }}
                  className={`group text-right rounded-2xl border overflow-hidden transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[var(--tadbir-primary)] ring-2 ring-[var(--tadbir-primary)]/20 bg-[var(--tadbir-glass-subtle)]/40'
                      : 'border-[var(--tadbir-border-subtle)] hover:border-[#B6C4E0] bg-[var(--tadbir-surface)]'
                  }`}
                >
                  <div className="aspect-square bg-[var(--tadbir-glass-subtle)] relative overflow-hidden">
                    <ProgressiveImage
                      src={asset.url}
                      alt={asset.altText}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                    />
                    {isSelected && (
                      <span className="absolute top-2 left-2 w-6 h-6 rounded-full bg-[var(--tadbir-primary)] text-white flex items-center justify-center shadow-sm">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="p-2.5">
                    <p className="text-[12px] font-medium text-[var(--tadbir-text-primary)] truncate" dir="ltr">
                      {asset.name}
                    </p>
                    <p className="text-[11px] text-[var(--tadbir-text-muted)] truncate mt-0.5">{asset.altText}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
