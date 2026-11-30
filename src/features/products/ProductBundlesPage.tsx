import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Edit3,
  ImagePlus,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Modal } from '../../components/ui/Modal';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { MediaPickerModal } from '../media/MediaPickerModal';
import { evaluateProductBundle } from '../../domain/businessIntelligence';
import {
  formatPersianNumber,
  formatToman,
  parseIntegerInput,
  toPersianDigits,
} from '../../domain/formatters';
import type { ProductBundle, ProductBundleComponent } from '../../domain/types';
import { useAdminStore } from '../../services/store';

export function ProductBundlesPage() {
  const {
    productBundles,
    products,
    stocks,
    saveProductBundle,
    toggleProductBundle,
    deleteProductBundle,
  } = useAdminStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(products[0]?.imageUrl ?? '');
  const [bundlePriceInput, setBundlePriceInput] = useState('1500000');
  const [components, setComponents] = useState<ProductBundleComponent[]>([]);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProductBundle | null>(null);

  const evaluatedBundles = useMemo(
    () => productBundles.map((b) => evaluateProductBundle(b, products, stocks)),
    [productBundles, products, stocks]
  );

  const openCreateModal = () => {
    setEditingId(null);
    setCode(`BND-${productBundles.length + 101}`);
    setName('');
    setDescription('');
    setImageUrl(products[0]?.imageUrl ?? '');
    setBundlePriceInput('1850000');
    setComponents(
      products.slice(0, 2).map((p) => ({ productId: p.id, quantity: 1 }))
    );
    setModalOpen(true);
  };

  const openEditModal = (bundle: ProductBundle) => {
    setEditingId(bundle.id);
    setCode(bundle.code);
    setName(bundle.name);
    setDescription(bundle.description);
    setImageUrl(bundle.imageUrl);
    setBundlePriceInput(String(bundle.bundlePrice));
    setComponents(bundle.components.map((c) => ({ ...c })));
    setModalOpen(true);
  };

  const draftPreview = useMemo(() => {
    const tempBundle: ProductBundle = {
      id: editingId ?? 'draft',
      code: code || 'BND-NEW',
      name: name || 'بسته جدید',
      description,
      imageUrl,
      bundlePrice: parseIntegerInput(bundlePriceInput),
      components: components.filter((c) => c.productId && c.quantity > 0),
      active: true,
      updatedAtJalali: '',
    };
    return evaluateProductBundle(tempBundle, products, stocks);
  }, [editingId, code, name, description, imageUrl, bundlePriceInput, components, products, stocks]);

  const handleSaveBundle = () => {
    const validComps = components.filter((c) => c.productId && c.quantity > 0);
    if (!name.trim() || validComps.length < 2) return;
    saveProductBundle({
      id: editingId ?? undefined,
      code: code.trim() || `BND-${productBundles.length + 101}`,
      name: name.trim(),
      description: description.trim(),
      imageUrl: imageUrl || products[0]?.imageUrl || '',
      bundlePrice: parseIntegerInput(bundlePriceInput),
      components: validComps,
      active: true,
    });
    setModalOpen(false);
  };

  const productOptions = useMemo(
    () =>
      products.map((p) => ({
        value: p.id,
        label: p.name,
        description: `${p.sku} · ${formatToman(p.pricing.retailStandardPrice)}`,
      })),
    [products]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت مجموعه و بسته‌های محصول (Bundles)"
        subtitle="تعریف پکیج‌های آموزشی و هدیه ترکیبی؛ موجودی قابل تشکیل هر بسته به‌صورت زنده از موجودی واقعی اجزای انبار محاسبه می‌شود تا موجودی‌ها هرگز با هم تداخل نکنند."
        icon={<Layers className="w-5 h-5" />}
        actions={
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreateModal}>
            ایجاد بسته محصول جدید
          </Button>
        }
      />

      {/* Info Banner */}
      <div className="rounded-2xl bg-[var(--tadbir-glass-subtle)] border border-[#DCE4F2] px-4 py-3 text-[12.5px] text-[var(--tadbir-primary-text)] flex items-center gap-2.5">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>
          <strong>جداسازی کامل موجودی:</strong> بسته‌ها انبار جداگانه ندارند؛ ظرفیت فروش هر بسته برابر با کمترین ظرفیت میان کالاهای تشکیل‌دهنده است و با فروش بسته، دقیقاً از موجودی اجزای آن کسر می‌شود.
        </span>
      </div>

      {evaluatedBundles.length === 0 ? (
        <EmptyState
          icon={<Layers className="w-6 h-6" />}
          title="هنوز بسته‌ای تعریف نشده است"
          description="با ترکیب چند اسباب‌بازی مکمل، پکیج‌های آموزشی یا هدیه بسازید."
          action={
            <Button variant="primary" onClick={openCreateModal}>
              ساخت اولین بسته
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {evaluatedBundles.map((ev) => {
            const { bundle } = ev;
            return (
              <div
                key={bundle.id}
                className="ocean-panel overflow-hidden flex flex-col justify-between"
              >
                <div className="p-5 space-y-4">
                  <div className="flex items-start gap-4">
                    <div className="w-20 h-20 rounded-2xl overflow-hidden border border-[var(--tadbir-border-subtle)] shrink-0 bg-[var(--tadbir-glass-subtle)]">
                      <ProgressiveImage
                        src={bundle.imageUrl}
                        alt={bundle.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-[var(--tadbir-text-muted)]" dir="ltr">
                          {bundle.code}
                        </span>
                        <div className="flex items-center gap-2">
                          <StatusText
                            tone={bundle.active ? 'success' : 'neutral'}
                            label={bundle.active ? 'فعال' : 'متوقف'}
                          />
                          <ToggleSwitch
                            checked={bundle.active}
                            onChange={() => toggleProductBundle(bundle.id)}
                            ariaLabel={`وضعیت ${bundle.name}`}
                          />
                        </div>
                      </div>
                      <h3 className="text-[16px] font-bold text-[var(--tadbir-text-primary)] mt-1 truncate">
                        {bundle.name}
                      </h3>
                      <p className="text-[12.5px] text-[#647087] mt-1 line-clamp-2">
                        {bundle.description}
                      </p>
                    </div>
                  </div>

                  {/* Key Commercial Metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[#F8FAFD] rounded-xl p-3 border border-[#ECF0F7]">
                    <div>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)]">موجودی قابل تشکیل</p>
                      <p
                        className={`text-[15px] font-bold tabular-nums mt-0.5 ${
                          ev.availableBundleUnits <= 3 ? 'text-[var(--tadbir-error-fg)]' : 'text-[var(--tadbir-text-primary)]'
                        }`}
                      >
                        {formatPersianNumber(ev.availableBundleUnits)} بسته
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)]">قیمت مجموعه</p>
                      <p className="text-[15px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-0.5">
                        {formatToman(bundle.bundlePrice, { withUnit: false })}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)]">صرفه‌جویی خریدار</p>
                      <p className="text-[15px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-0.5">
                        {toPersianDigits(ev.bundleSavingsPercent)}٪
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)]">حاشیه سود بسته</p>
                      <p className="text-[15px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-0.5">
                        {toPersianDigits(ev.bundleMarginPercent)}٪
                      </p>
                    </div>
                  </div>

                  {/* Components Breakdown */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-[var(--tadbir-text-secondary)]">
                        اجزای تشکیل‌دهنده ({toPersianDigits(ev.componentDetails.length)} کالا)
                      </span>
                      <span className="text-[var(--tadbir-text-muted)]">
                        محدودکننده موجودی: <strong className="text-[var(--tadbir-text-secondary)]">{ev.limitingProductName}</strong>
                      </span>
                    </div>
                    <div className="divide-y divide-[#EFF2F8] rounded-xl border border-[#EAEEF6]">
                      {ev.componentDetails.map((comp) => (
                        <div
                          key={comp.productId}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-[12.5px]"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-[var(--tadbir-text-primary)]">{comp.productName}</span>
                            <span className="text-[11px] text-[var(--tadbir-text-muted)] mr-2">
                              × {toPersianDigits(comp.qtyPerBundle)} عدد در هر بسته
                            </span>
                          </div>
                          <div className="text-left shrink-0 tabular-nums text-[12px] text-[var(--tadbir-text-secondary)]">
                            موجودی جزء: <strong>{formatPersianNumber(comp.availableStock)}</strong>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3 bg-[var(--tadbir-glass-subtle)] border-t border-[#EEF1F7] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <div className="text-[var(--tadbir-text-secondary)] tabular-nums">
                    بهای تمام‌شده اجزا: <strong>{formatToman(ev.totalComponentCost)}</strong> · سود هر بسته:{' '}
                    <strong className="text-[var(--tadbir-success-fg)]">{formatToman(ev.bundleGrossProfit)}</strong>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Edit3 className="w-3.5 h-3.5" />}
                      onClick={() => openEditModal(bundle)}
                    >
                      ویرایش
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 className="w-3.5 h-3.5 text-[var(--tadbir-error-fg)]" />}
                      onClick={() => setDeleteTarget(bundle)}
                    >
                      حذف
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Bundle Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'ویرایش بسته محصول' : 'تعریف بسته محصول جدید'}
        subtitle="کالاهای زیرمجموعه و قیمت پیشنهادی پکیج را مشخص کنید تا حاشیه سود و موجودی واقعی بسته محاسبه شود."
        size="xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!name.trim() || components.length < 2}
              onClick={handleSaveBundle}
            >
              ذخیره بسته محصول
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">کد بسته</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                dir="ltr"
                className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] font-mono focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">عنوان بسته</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً: بسته آموزش اعداد و شمارش مونته‌سوری"
                className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">قیمت فروش بسته (تومان)</label>
              <input
                type="text"
                value={bundlePriceInput}
                onChange={(e) => setBundlePriceInput(e.target.value)}
                className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] tabular-nums focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl overflow-hidden border border-[var(--tadbir-control-border)] shrink-0 bg-[var(--tadbir-glass-subtle)]">
                {imageUrl && (
                  <ProgressiveImage src={imageUrl} alt="کاور بسته" className="w-full h-full object-cover" />
                )}
              </div>
              <Button
                variant="subtle"
                size="sm"
                icon={<ImagePlus className="w-4 h-4" />}
                onClick={() => setMediaOpen(true)}
              >
                انتخاب تصویر شاخص از کتابخانه
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">توضیحات بسته</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] p-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)]">
                کالاهای عضو بسته (حداقل ۲ قلم)
              </span>
              <Button
                size="sm"
                variant="subtle"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() =>
                  setComponents((prev) => [
                    ...prev,
                    { productId: products[0]?.id ?? '', quantity: 1 },
                  ])
                }
              >
                افزودن کالا
              </Button>
            </div>
            <div className="space-y-2">
              {components.map((comp, idx) => (
                <div key={idx} className="flex items-center gap-2.5">
                  <div className="flex-1">
                    <CustomSelect
                      size="sm"
                      value={comp.productId}
                      onChange={(val) =>
                        setComponents((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, productId: val } : item))
                        )
                      }
                      options={productOptions}
                      searchable
                    />
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={comp.quantity}
                    onChange={(e) =>
                      setComponents((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, quantity: Math.max(1, Number(e.target.value) || 1) }
                            : item
                        )
                      )
                    }
                    className="w-20 h-9 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-2.5 text-[13px] text-center tabular-nums"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={components.length <= 2}
                    onClick={() => setComponents((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="w-4 h-4 text-[var(--tadbir-error-fg)]" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Live Calculation Bar */}
          <div className="rounded-xl bg-[#EEF2FA] border border-[#D4DFF2] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
            <div>
              <span className="text-[var(--tadbir-text-secondary)] block">مجموع تک‌فروشی اجزا</span>
              <strong className="text-[var(--tadbir-text-primary)] tabular-nums">
                {formatToman(draftPreview.sumOfRetailPrices)}
              </strong>
            </div>
            <div>
              <span className="text-[var(--tadbir-text-secondary)] block">بهای تمام‌شده اجزا</span>
              <strong className="text-[var(--tadbir-text-primary)] tabular-nums">
                {formatToman(draftPreview.totalComponentCost)}
              </strong>
            </div>
            <div>
              <span className="text-[var(--tadbir-text-secondary)] block">موجودی قابل تشکیل</span>
              <strong className="text-[var(--tadbir-primary-text)] tabular-nums">
                {formatPersianNumber(draftPreview.availableBundleUnits)} بسته
              </strong>
            </div>
            <div>
              <span className="text-[var(--tadbir-text-secondary)] block">حاشیه سود بسته</span>
              <strong className="text-[var(--tadbir-success-fg)] tabular-nums">
                {toPersianDigits(draftPreview.bundleMarginPercent)}٪
              </strong>
            </div>
          </div>
        </div>
      </Modal>

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        selectedUrl={imageUrl}
        onSelect={(asset) => setImageUrl(asset.url)}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="حذف بسته محصول"
        subtitle="حذف بسته هیچ تغییری در موجودی محصولات تشکیل‌دهنده ایجاد نمی‌کند."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(null)}>
              انصراف
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (deleteTarget) deleteProductBundle(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              تأیید حذف
            </Button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--tadbir-text-secondary)]">
          آیا از حذف بسته <strong>{deleteTarget?.name}</strong> اطمینان دارید؟
        </p>
      </Modal>
    </div>
  );
}
