import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  FolderOpen,
  ImagePlus,
  Lock,
  Minus,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
  Warehouse,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { CurrencyInput, Field, Input, Select, Textarea } from '../../components/ui/Input';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { MediaPickerModal } from '../media/MediaPickerModal';
import { useAdminStore } from '../../services/store';
import { PRODUCT_IMAGES } from '../../data/mockData';
import { computeProductStockSummary } from '../../domain/invoice';
import {
  getProductVariableAttributes,
  VARIANT_COLOR_PRESETS,
  VARIANT_SIZE_PRESETS,
} from '../../domain/productVariants';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import type {
  MediaAsset,
  Product,
  ProductAttribute,
  ProductStatus,
  ProductVariant,
} from '../../domain/types';

const ATTRIBUTE_GROUPS = [
  { value: 'جنس و ساخت', label: 'جنس و ساخت' },
  { value: 'مشخصات فیزیکی', label: 'مشخصات فیزیکی' },
  { value: 'ایمنی و کیفیت', label: 'ایمنی و کیفیت' },
  { value: 'آموزشی', label: 'آموزشی و مهارتی' },
  { value: 'بسته‌بندی', label: 'بسته‌بندی و ارسال' },
];

const QUICK_ATTRIBUTE_PRESETS: Array<{ label: string; group: string; placeholder: string }> = [
  { label: 'جنس اصلی', group: 'جنس و ساخت', placeholder: 'چوب راش طبیعی و رنگ پایه آب' },
  { label: 'رده سنی پیشنهادی', group: 'آموزشی', placeholder: '۲ تا ۶ سال' },
  { label: 'ابعاد بسته', group: 'مشخصات فیزیکی', placeholder: '۳۲ × ۱۶ × ۶ سانتی‌متر' },
  { label: 'استاندارد ایمنی رنگ', group: 'ایمنی و کیفیت', placeholder: 'رنگ پایه آب غیرسمی EN-71' },
  { label: 'تعداد قطعات', group: 'مشخصات فیزیکی', placeholder: '۱۲ قطعه' },
  { label: 'نوع بسته‌بندی', group: 'بسته‌بندی', placeholder: 'جعبه کرافت هدیه' },
];

export function ProductEditorPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const isNew = !id || id === 'new';

  const {
    products,
    categories,
    warehouses,
    stocks,
    priceLists,
    permissions,
    updateProduct,
    createProduct,
    adjustProductWarehouseStocks,
  } = useAdminStore();

  const existing = useMemo(
    () => (isNew ? null : products.find((p) => p.id === id) ?? null),
    [id, isNew, products]
  );

  const [name, setName] = useState(existing?.name ?? '');
  const [englishName, setEnglishName] = useState(existing?.englishName ?? '');
  const [sku, setSku] = useState(existing?.sku ?? `WT-${108 + products.length}`);
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? categories[0]?.id ?? '');
  const [status, setStatus] = useState<ProductStatus>(existing?.status ?? 'published');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [lowStockThreshold, setLowStockThreshold] = useState(existing?.lowStockThreshold ?? 10);
  const [imageUrl, setImageUrl] = useState<string>(existing?.imageUrl ?? PRODUCT_IMAGES.rainbow);
  const [gallery, setGallery] = useState<string[]>(
    existing?.gallery && existing.gallery.length > 0 ? existing.gallery : [existing?.imageUrl ?? PRODUCT_IMAGES.rainbow]
  );

  const [retailPrice, setRetailPrice] = useState(existing?.pricing.retailStandardPrice ?? 950_000);
  const [promoPrice, setPromoPrice] = useState<number>(existing?.pricing.promotionalPrice ?? 0);

  // Dynamic price lists map (all non-retail-std lists)
  const configurablePriceLists = useMemo(
    () => priceLists.filter((pl) => pl.id !== 'pl-retail-std' && pl.active),
    [priceLists]
  );
  const [listPrices, setListPrices] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const pl of priceLists) {
      if (pl.id === 'pl-retail-std') continue;
      initial[pl.id] =
        existing?.pricing.wholesalePartnerPrices[pl.id] ??
        (pl.id === 'pl-wholesale-gold'
          ? 710_000
          : pl.id === 'pl-wholesale-silver'
            ? 780_000
            : Math.round(
                (existing?.pricing.retailStandardPrice ?? 950_000) *
                  (1 - (pl.defaultDiscountPercent ?? 10) / 100)
              ));
    }
    return initial;
  });

  // Editable warehouse stock state per warehouse (both for editing existing & setting initial stock on new)
  const [warehouseStocksDraft, setWarehouseStocksDraft] = useState<
    Record<string, { physicalQty: number; reservedQty: number }>
  >(() => {
    const map: Record<string, { physicalQty: number; reservedQty: number }> = {};
    for (const wh of warehouses) {
      if (existing) {
        const st = computeProductStockSummary(stocks, existing.id, wh.id);
        map[wh.id] = { physicalQty: st.physicalQty, reservedQty: st.reservedQty };
      } else {
        map[wh.id] = { physicalQty: wh.isDefault ? 10 : 0, reservedQty: 0 };
      }
    }
    return map;
  });
  const [stockAdjustReason, setStockAdjustReason] = useState('بروزرسانی موجودی در صفحه ویرایش محصول');
  const [stockDirty, setStockDirty] = useState(false);

  const totalDraftPhysical = useMemo(
    () => Object.values(warehouseStocksDraft).reduce((s, e) => s + e.physicalQty, 0),
    [warehouseStocksDraft]
  );
  const totalDraftAvailable = useMemo(
    () =>
      Object.values(warehouseStocksDraft).reduce(
        (s, e) => s + Math.max(0, e.physicalQty - e.reservedQty),
        0
      ),
    [warehouseStocksDraft]
  );

  const updateWarehouseDraft = (
    whId: string,
    patch: Partial<{ physicalQty: number; reservedQty: number }>
  ) => {
    setStockDirty(true);
    setWarehouseStocksDraft((prev) => {
      const cur = prev[whId] ?? { physicalQty: 0, reservedQty: 0 };
      const nextPhys = Math.max(0, patch.physicalQty ?? cur.physicalQty);
      const nextRes = Math.min(nextPhys, Math.max(0, patch.reservedQty ?? cur.reservedQty));
      return { ...prev, [whId]: { physicalQty: nextPhys, reservedQty: nextRes } };
    });
  };

  const [hasVariants, setHasVariants] = useState<boolean>(
    existing ? (existing.variants?.length ?? 0) > 0 : false
  );
  const [variants, setVariants] = useState<ProductVariant[]>(existing?.variants ?? []);

  const [attributes, setAttributes] = useState<ProductAttribute[]>(() =>
    existing
      ? getProductVariableAttributes(existing)
      : [
          {
            id: 'attr-init-mat',
            label: 'جنس اصلی',
            value: 'چوب راش طبیعی و رنگ پایه آب',
            group: 'جنس و ساخت',
            showOnStorefront: true,
          },
          {
            id: 'attr-init-age',
            label: 'رده سنی پیشنهادی',
            value: '۲ تا ۶ سال',
            group: 'آموزشی',
            showOnStorefront: true,
          },
          {
            id: 'attr-init-dim',
            label: 'ابعاد بسته',
            value: '۲۸ × ۱۶ × ۶ سانتی‌متر',
            group: 'مشخصات فیزیکی',
            showOnStorefront: true,
          },
        ]
  );
  const [newAttrLabel, setNewAttrLabel] = useState('');
  const [newAttrValue, setNewAttrValue] = useState('');
  const [newAttrGroup, setNewAttrGroup] = useState('مشخصات فیزیکی');
  const [newAttrVisible, setNewAttrVisible] = useState(true);

  const [seoTitle, setSeoTitle] = useState(existing?.seo.metaTitle ?? '');
  const [seoDesc, setSeoDesc] = useState(existing?.seo.metaDescription ?? '');
  const [seoSlug, setSeoSlug] = useState(existing?.seo.slug ?? '');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [mediaPickerMode, setMediaPickerMode] = useState<'main' | 'gallery' | null>(null);

  if (!isNew && !existing) {
    return (
      <div className="woodsy-card">
        <EmptyState
          title="محصول مورد نظر یافت نشد"
          description="کالای درخواستی در کاتالوگ موجود نیست یا حذف شده است."
          action={
            <Link to="/products">
              <Button variant="primary" size="sm">
                بازگشت به فهرست محصولات
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const handleAddAttribute = () => {
    if (!newAttrLabel.trim() || !newAttrValue.trim()) return;
    setAttributes((prev) => [
      ...prev,
      {
        id: `attr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        label: newAttrLabel.trim(),
        value: newAttrValue.trim(),
        group: newAttrGroup,
        showOnStorefront: newAttrVisible,
      },
    ]);
    setNewAttrLabel('');
    setNewAttrValue('');
  };

  const handleApplyPreset = (preset: { label: string; group: string; placeholder: string }) => {
    setNewAttrLabel(preset.label);
    setNewAttrGroup(preset.group);
    setNewAttrValue(preset.placeholder);
  };

  const handleMediaPicked = (asset: MediaAsset) => {
    if (mediaPickerMode === 'main') {
      setImageUrl(asset.url);
      setGallery((prev) => (prev.includes(asset.url) ? prev : [asset.url, ...prev]));
    } else if (mediaPickerMode === 'gallery') {
      setGallery((prev) => (prev.includes(asset.url) ? prev : [...prev, asset.url]));
    }
    setMediaPickerMode(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sku.trim()) {
      setFormError('نام محصول و کد SKU الزامی هستند.');
      return;
    }
    if (retailPrice <= 0) {
      setFormError('قیمت فروش استاندارد باید بزرگ‌تر از صفر باشد.');
      return;
    }
    setFormError(null);
    setSaving(true);

    const cat = categories.find((c) => c.id === categoryId) ?? categories[0];

    const pricing: Product['pricing'] = existing
      ? {
          ...existing.pricing,
          retailStandardPrice: retailPrice,
          promotionalPrice: promoPrice > 0 && promoPrice < retailPrice ? promoPrice : null,
          wholesalePartnerPrices: {
            ...existing.pricing.wholesalePartnerPrices,
            ...listPrices,
          },
        }
      : {
          retailStandardPrice: retailPrice,
          promotionalPrice: promoPrice > 0 && promoPrice < retailPrice ? promoPrice : null,
          wholesalePartnerPrices: { ...listPrices },
          quantityTiers: [],
          customerNegotiatedPrices: [],
          lastPurchasePrice: Math.round(retailPrice * 0.5),
          averageInventoryValuation: Math.round(retailPrice * 0.5),
          supplierPrices: [],
          purchaseHistory: [],
        };

    const cleanedAttributes = attributes.filter((a) => a.label.trim() && a.value.trim());
    const finalGallery = gallery.includes(imageUrl) ? gallery : [imageUrl, ...gallery];
    const finalVariants = hasVariants
      ? variants.map((v, idx) => ({
          ...v,
          title:
            v.title.trim() ||
            [v.colorName, v.sizeLabel].filter(Boolean).join(' - ') ||
            `تنوع ${idx + 1}`,
          sku: v.sku.trim() || `${sku.trim()}-V${idx + 1}`,
        }))
      : [];

    const payload: Omit<Product, 'id' | 'updatedAtJalali'> = {
      sku: sku.trim(),
      name: name.trim(),
      englishName: englishName.trim(),
      categoryId: cat.id,
      categoryName: cat.name,
      status,
      imageUrl,
      gallery: finalGallery,
      description: description.trim(),
      material: undefined,
      ageGroup: undefined,
      dimensionsCm: undefined,
      lowStockThreshold,
      variants: finalVariants,
      attributes: cleanedAttributes,
      pricing,
      seo: {
        metaTitle: seoTitle.trim() || `${name.trim()} | وودزی تویز`,
        metaDescription: seoDesc.trim(),
        slug: seoSlug.trim() || sku.trim().toLowerCase(),
      },
    };

    const stockEntries = warehouses.map((wh) => ({
      warehouseId: wh.id,
      physicalQty: warehouseStocksDraft[wh.id]?.physicalQty ?? 0,
      reservedQty: warehouseStocksDraft[wh.id]?.reservedQty ?? 0,
    }));

    window.setTimeout(() => {
      if (isNew) {
        const created = createProduct(payload, stockEntries);
        setSaving(false);
        navigate(`/products/${created.id}`);
      } else if (existing) {
        updateProduct({ ...existing, ...payload });
        if (stockDirty && permissions.canAdjustInventory) {
          adjustProductWarehouseStocks(
            existing.id,
            stockEntries,
            stockAdjustReason.trim() || 'تعدیل موجودی از صفحه ویرایش محصول'
          );
        }
        setSaving(false);
        navigate(`/products/${existing.id}`);
      }
    }, 180);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <PageHeader
        title={isNew ? 'افزودن محصول جدید' : `ویرایش: ${existing?.name ?? ''}`}
        subtitle={
          isNew
            ? 'تعریف محصول جدید در کاتالوگ وودزی تویز همراه با ویژگی‌های پویا، قیمت‌گذاری و گالری تصاویر.'
            : `کد کالا: ${existing?.sku} · آخرین بروزرسانی: ${existing?.updatedAtJalali}`
        }
        backTo={isNew ? '/products' : `/products/${existing?.id}`}
        backLabel={isNew ? 'بازگشت به فهرست محصولات' : 'بازگشت به جزئیات محصول'}
        actions={
          <Button
            variant="primary"
            type="submit"
            loading={saving}
            icon={<Save className="w-4 h-4" />}
          >
            ذخیره تغییرات
          </Button>
        }
      />

      {formError && (
        <div
          role="alert"
          className="bg-[#FDF2F3] border border-[#F2C6CC] text-[#A22938] rounded-xl px-4 py-3 text-[13px]"
        >
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main 8 Columns */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Basic Info */}
          <section className="woodsy-card p-5 space-y-4">
            <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)] pb-3 border-b border-[var(--tadbir-border-subtle)]">
              ۱. اطلاعات پایه محصول
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="نام فارسی محصول" htmlFor="p-name" required>
                <Input
                  id="p-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً: برج تعادل چوبی مونته‌سوری"
                />
              </Field>
              <Field label="نام لاتین (اختیاری)" htmlFor="p-en-name">
                <Input
                  id="p-en-name"
                  dir="ltr"
                  className="text-left"
                  value={englishName}
                  onChange={(e) => setEnglishName(e.target.value)}
                  placeholder="Wooden Montessori Tower"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="کد SKU" htmlFor="p-sku" required>
                <Input
                  id="p-sku"
                  dir="ltr"
                  className="text-left font-mono"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                />
              </Field>
              <Field label="دسته‌بندی" htmlFor="p-cat">
                <Select
                  id="p-cat"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label="توضیحات معرفی محصول" htmlFor="p-desc">
              <Textarea
                id="p-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
          </section>

          {/* 2. Dynamic Product Attributes Builder */}
          <section className="woodsy-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--tadbir-border-subtle)]">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)] flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                  <span>۲. ویژگی‌های فنی و مشخصات پویا</span>
                </h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  هر ویژگی دلخواه را به محصول اضافه، ویرایش یا برای نمایش در فروشگاه woodsytoys.ir فعال کنید.
                </p>
              </div>
              <span className="text-[12px] font-medium text-[var(--tadbir-primary-text)] tabular-nums">
                {formatPersianNumber(attributes.length)} ویژگی ثبت‌شده
              </span>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11.5px] text-[var(--tadbir-text-muted)] ml-1">افزودن سریع:</span>
              {QUICK_ATTRIBUTE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className="h-7 px-2.5 rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] hover:bg-[var(--tadbir-glass-subtle)] hover:border-[#C2CDE2] text-[12px] text-[#33405A] transition-colors cursor-pointer"
                >
                  + {preset.label}
                </button>
              ))}
            </div>

            {/* Add New Attribute Row */}
            <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-3">
                <Field label="گروه ویژگی" htmlFor="new-attr-group">
                  <CustomSelect
                    id="new-attr-group"
                    size="sm"
                    value={newAttrGroup}
                    onChange={setNewAttrGroup}
                    options={ATTRIBUTE_GROUPS}
                  />
                </Field>
              </div>
              <div className="sm:col-span-3">
                <Field label="عنوان ویژگی" htmlFor="new-attr-label">
                  <Input
                    id="new-attr-label"
                    value={newAttrLabel}
                    onChange={(e) => setNewAttrLabel(e.target.value)}
                    placeholder="مثلاً: گواهی ایمنی"
                    className="h-9 text-[13px]"
                  />
                </Field>
              </div>
              <div className="sm:col-span-4">
                <Field label="مقدار ویژگی" htmlFor="new-attr-value">
                  <Input
                    id="new-attr-value"
                    value={newAttrValue}
                    onChange={(e) => setNewAttrValue(e.target.value)}
                    placeholder="مثلاً: استاندارد EN-71 اروپا"
                    className="h-9 text-[13px]"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddAttribute();
                      }
                    }}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setNewAttrVisible((v) => !v)}
                  title={newAttrVisible ? 'نمایش در فروشگاه فعال' : 'فقط داخلی در پنل'}
                  aria-label="تغییر وضعیت نمایش ویژگی در فروشگاه"
                  className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    newAttrVisible
                      ? 'bg-[var(--tadbir-glass-subtle)] border-[#C6D2EA] text-[var(--tadbir-primary-text)]'
                      : 'bg-[var(--tadbir-surface)] border-[var(--tadbir-control-border)] text-[#8B96AC]'
                  }`}
                >
                  {newAttrVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="flex-1 h-9"
                  disabled={!newAttrLabel.trim() || !newAttrValue.trim()}
                  onClick={handleAddAttribute}
                  icon={<Plus className="w-3.5 h-3.5" />}
                >
                  افزودن
                </Button>
              </div>
            </div>

            {/* Existing Dynamic Attributes List */}
            {attributes.length === 0 ? (
              <p className="text-[13px] text-[var(--tadbir-text-muted)] py-3 text-center">
                هنوز ویژگی فنی اضافه نشده است. از فرم بالا اولین ویژگی را ثبت کنید.
              </p>
            ) : (
              <div className="divide-y divide-[var(--tadbir-border-subtle)] border border-[var(--tadbir-border-subtle)] rounded-xl overflow-hidden">
                {attributes.map((attr, idx) => (
                  <div
                    key={attr.id}
                    className="p-3 bg-[var(--tadbir-surface)] hover:bg-[var(--tadbir-glass-subtle)] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center transition-colors"
                  >
                    <div className="sm:col-span-3">
                      <CustomSelect
                        size="sm"
                        ariaLabel={`گروه ویژگی ${idx + 1}`}
                        value={attr.group}
                        onChange={(val) =>
                          setAttributes((prev) =>
                            prev.map((a) => (a.id === attr.id ? { ...a, group: val } : a))
                          )
                        }
                        options={ATTRIBUTE_GROUPS}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        aria-label={`عنوان ویژگی ${idx + 1}`}
                        value={attr.label}
                        onChange={(e) =>
                          setAttributes((prev) =>
                            prev.map((a) => (a.id === attr.id ? { ...a, label: e.target.value } : a))
                          )
                        }
                        className="h-9 text-[13px]"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <Input
                        aria-label={`مقدار ویژگی ${idx + 1}`}
                        value={attr.value}
                        onChange={(e) =>
                          setAttributes((prev) =>
                            prev.map((a) => (a.id === attr.id ? { ...a, value: e.target.value } : a))
                          )
                        }
                        className="h-9 text-[13px]"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setAttributes((prev) =>
                            prev.map((a) =>
                              a.id === attr.id
                                ? { ...a, showOnStorefront: !a.showOnStorefront }
                                : a
                            )
                          )
                        }
                        title={attr.showOnStorefront ? 'قابل مشاهده در فروشگاه' : 'مخفی در فروشگاه'}
                        aria-label={`نمایش ویژگی ${attr.label} در فروشگاه`}
                        className={`h-8 px-2 rounded-lg text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          attr.showOnStorefront
                            ? 'bg-[var(--tadbir-glass-subtle)] text-[var(--tadbir-primary-text)]'
                            : 'bg-[#F3F5FA] text-[var(--tadbir-text-muted)]'
                        }`}
                      >
                        {attr.showOnStorefront ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden xl:inline">
                          {attr.showOnStorefront ? 'عمومی' : 'داخلی'}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`حذف ویژگی ${attr.label}`}
                        onClick={() => setAttributes((prev) => prev.filter((a) => a.id !== attr.id))}
                        className="p-1.5 rounded-lg text-[#8B96AC] hover:text-[var(--tadbir-error-fg)] hover:bg-[#FDF2F3] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Optional Color & Size Variants */}
          <section id="variants" className="woodsy-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--tadbir-border-subtle)]">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                  ۳. تنوع‌های رنگ و اندازه (اختیاری)
                </h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  اگر کالا تک‌مدل است، تنوع را غیرفعال بگذارید؛ در غیر این صورت می‌توانید رنگ، اندازه و اختلاف قیمت هر تنوع را تعریف کنید.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#334155] dark:text-slate-200 cursor-pointer">
                  <span>این محصول دارای تنوع است</span>
                  <ToggleSwitch
                    ariaLabel="فعال‌سازی تنوع رنگ و اندازه برای محصول"
                    checked={hasVariants}
                    onChange={(enabled) => {
                      setHasVariants(enabled);
                      if (enabled && variants.length === 0) {
                        const preset = VARIANT_COLOR_PRESETS[0];
                        setVariants([
                          {
                            id: `var-${Date.now().toString(36)}`,
                            title: `${preset.name} — متوسط`,
                            sku: `${sku}-V1`,
                            colorName: preset.name,
                            colorHex: preset.hex,
                            sizeLabel: 'متوسط (M)',
                            woodFinish: 'روغن گیاهی مات',
                            weightGrams: 950,
                            priceDelta: 0,
                            stockQty: 10,
                            active: true,
                          },
                        ]);
                      }
                    }}
                  />
                </label>
                {hasVariants && (
                  <Button
                    variant="subtle"
                    size="sm"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => {
                      const preset =
                        VARIANT_COLOR_PRESETS[variants.length % VARIANT_COLOR_PRESETS.length];
                      setVariants((prev) => [
                        ...prev,
                        {
                          id: `var-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
                          title: `${preset.name} — تنوع ${prev.length + 1}`,
                          sku: `${sku}-V${prev.length + 1}`,
                          colorName: preset.name,
                          colorHex: preset.hex,
                          sizeLabel: VARIANT_SIZE_PRESETS[prev.length % 3],
                          woodFinish: 'روغن گیاهی مات',
                          weightGrams: 900,
                          priceDelta: 0,
                          stockQty: 10,
                          active: true,
                        },
                      ]);
                    }}
                  >
                    افزودن تنوع
                  </Button>
                )}
              </div>
            </div>

            {!hasVariants ? (
              <div className="rounded-2xl border border-dashed border-[#D4DFF2] dark:border-slate-700 bg-[#F8FAFE] dark:bg-slate-800/40 px-4 py-5 text-center space-y-1.5">
                <p className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">
                  حالت محصول تک‌مدل (بدون تنوع) فعال است
                </p>
                <p className="text-[12px] text-[#64748B] dark:text-slate-400">
                  این کالا بدون انتخاب رنگ یا اندازه و مستقیم با کد SKU اصلی در فاکتور فروش و انبار ثبت می‌شود.
                </p>
              </div>
            ) : variants.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D4DFF2] dark:border-slate-700 bg-[#F8FAFE] dark:bg-slate-800/40 px-4 py-5 text-center space-y-2.5">
                <p className="text-[12.5px] text-[#64748B] dark:text-slate-400">
                  هنوز تنوعی ثبت نشده است. با دکمه «افزودن تنوع» اولین رنگ/اندازه را اضافه کنید یا کلید بالا را خاموش نمایید.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {variants.map((variant, idx) => (
                  <div
                    key={variant.id}
                    className="p-4 rounded-2xl border border-[#E2E8F4] dark:border-slate-700/80 bg-[var(--tadbir-glass-subtle)] space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--tadbir-border-subtle)]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                          style={{ backgroundColor: variant.colorHex || '#D9B382' }}
                          aria-hidden="true"
                        />
                        <span className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                          تنوع {formatPersianNumber(idx + 1)}
                          {variant.colorName ? ` · ${variant.colorName}` : ''}
                          {variant.sizeLabel ? ` (${variant.sizeLabel})` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`حذف تنوع ${variant.title}`}
                        onClick={() =>
                          setVariants((prev) => {
                            const next = prev.filter((v) => v.id !== variant.id);
                            if (next.length === 0) setHasVariants(false);
                            return next;
                          })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] text-[#8B96AC] hover:text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف تنوع</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-5">
                        <Field label="عنوان تنوع" htmlFor={`var-title-${variant.id}`}>
                          <Input
                            id={`var-title-${variant.id}`}
                            value={variant.title}
                            placeholder="مثلاً: پالت زیتونی سایز بزرگ"
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((v) =>
                                  v.id === variant.id ? { ...v, title: e.target.value } : v
                                )
                              )
                            }
                          />
                        </Field>
                      </div>
                      <div className="sm:col-span-4">
                        <Field label="کد SKU تنوع" htmlFor={`var-sku-${variant.id}`}>
                          <Input
                            id={`var-sku-${variant.id}`}
                            dir="ltr"
                            className="text-left font-mono text-[12.5px]"
                            value={variant.sku}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((v) =>
                                  v.id === variant.id ? { ...v, sku: e.target.value } : v
                                )
                              )
                            }
                          />
                        </Field>
                      </div>
                      <div className="sm:col-span-3">
                        <Field label="موجودی تنوع (عدد)" htmlFor={`var-stock-${variant.id}`}>
                          <Input
                            id={`var-stock-${variant.id}`}
                            type="number"
                            dir="ltr"
                            min={0}
                            className="text-center tabular-nums"
                            value={variant.stockQty ?? ''}
                            placeholder="نامحدود"
                            onChange={(e) => {
                              const raw = e.target.value;
                              setVariants((prev) =>
                                prev.map((v) =>
                                  v.id === variant.id
                                    ? {
                                        ...v,
                                        stockQty:
                                          raw === '' ? undefined : Math.max(0, Number(raw) || 0),
                                      }
                                    : v
                                )
                              );
                            }}
                          />
                        </Field>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      {/* Color Name + Picker */}
                      <div className="sm:col-span-4">
                        <Field label="رنگ تنوع" htmlFor={`var-color-${variant.id}`}>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              aria-label={`کد رنگ تنوع ${idx + 1}`}
                              value={variant.colorHex || '#D9B382'}
                              onChange={(e) =>
                                setVariants((prev) =>
                                  prev.map((v) =>
                                    v.id === variant.id ? { ...v, colorHex: e.target.value } : v
                                  )
                                )
                              }
                              className="w-10 h-10 p-1 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-surface)] cursor-pointer shrink-0"
                            />
                            <Input
                              id={`var-color-${variant.id}`}
                              value={variant.colorName ?? ''}
                              placeholder="مثلاً: آبی آسمانی"
                              onChange={(e) =>
                                setVariants((prev) =>
                                  prev.map((v) =>
                                    v.id === variant.id ? { ...v, colorName: e.target.value } : v
                                  )
                                )
                              }
                            />
                          </div>
                        </Field>
                      </div>

                      {/* Size Label */}
                      <div className="sm:col-span-4">
                        <Field label="اندازه / سایز" htmlFor={`var-size-${variant.id}`}>
                          <Input
                            id={`var-size-${variant.id}`}
                            value={variant.sizeLabel ?? ''}
                            placeholder="مثلاً: بزرگ (L) یا ۱۲ تکه"
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((v) =>
                                  v.id === variant.id ? { ...v, sizeLabel: e.target.value } : v
                                )
                              )
                            }
                          />
                        </Field>
                      </div>

                      {/* Price Delta */}
                      <div className="sm:col-span-4">
                        <Field
                          label="اختلاف قیمت (تومان، +/-)"
                          htmlFor={`var-delta-${variant.id}`}
                        >
                          <Input
                            id={`var-delta-${variant.id}`}
                            type="number"
                            dir="ltr"
                            step={10000}
                            className="text-left font-mono tabular-nums"
                            value={variant.priceDelta}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((v) =>
                                  v.id === variant.id
                                    ? { ...v, priceDelta: Number(e.target.value) || 0 }
                                    : v
                                )
                              )
                            }
                          />
                        </Field>
                      </div>
                    </div>

                    {/* Quick Color Swatch & Size Presets */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                          رنگ‌های آماده:
                        </span>
                        {VARIANT_COLOR_PRESETS.map((preset) => (
                          <button
                            key={preset.name}
                            type="button"
                            title={preset.name}
                            aria-label={`انتخاب رنگ ${preset.name}`}
                            onClick={() =>
                              setVariants((prev) =>
                                prev.map((v) =>
                                  v.id === variant.id
                                    ? { ...v, colorName: preset.name, colorHex: preset.hex }
                                    : v
                                )
                              )
                            }
                            className={`w-5.5 h-5.5 rounded-full border transition-transform hover:scale-110 cursor-pointer ${
                              variant.colorHex === preset.hex
                                ? 'ring-2 ring-[#2563EB] ring-offset-1 border-white'
                                : 'border-black/15 dark:border-white/20'
                            }`}
                            style={{ backgroundColor: preset.hex }}
                          />
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        {VARIANT_SIZE_PRESETS.slice(0, 4).map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() =>
                              setVariants((prev) =>
                                prev.map((v) =>
                                  v.id === variant.id ? { ...v, sizeLabel: sz } : v
                                )
                              )
                            }
                            className={`px-2 py-0.5 rounded-lg text-[11px] border transition-colors cursor-pointer ${
                              variant.sizeLabel === sz
                                ? 'bg-[#EFF6FF] dark:bg-blue-500/20 border-[#2563EB] text-[#1D4ED8] dark:text-blue-200 font-semibold'
                                : 'bg-white dark:bg-slate-800 border-[var(--tadbir-control-border)] text-[#475569] dark:text-slate-300 hover:bg-[#EFF6FF] dark:hover:bg-slate-700'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Selling Prices */}
          <section className="woodsy-card p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--tadbir-border-subtle)]">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">۴. قیمت‌های فروش</h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  تغییر قیمت‌ها صرفاً برای فاکتورهای جدید اعمال می‌شود و تاریخچه فاکتورهای قبلی ثابت می‌ماند.
                </p>
              </div>
              <Link to="/pricing" className="text-[12.5px] font-medium text-[var(--tadbir-primary-text)] hover:underline">
                تنظیمات کامل قیمت‌گذاری
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="قیمت خرده‌فروشی استاندارد" htmlFor="p-retail" required>
                <CurrencyInput id="p-retail" value={retailPrice} onChange={setRetailPrice} />
              </Field>
              <Field
                label="قیمت فروش ویژه (اختیاری)"
                htmlFor="p-promo"
                helperText="اگر صفر باشد، فروش ویژه غیرفعال است."
              >
                <CurrencyInput id="p-promo" value={promoPrice} onChange={setPromoPrice} />
              </Field>
              {configurablePriceLists.map((pl) => (
                <Field
                  key={pl.id}
                  label={pl.name}
                  htmlFor={`p-pl-${pl.id}`}
                  helperText={pl.code}
                >
                  <CurrencyInput
                    id={`p-pl-${pl.id}`}
                    value={listPrices[pl.id] ?? 0}
                    onChange={(val) => setListPrices((prev) => ({ ...prev, [pl.id]: val }))}
                  />
                </Field>
              ))}
            </div>

            {existing && existing.pricing.quantityTiers.length > 0 && (
              <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[12.5px] font-medium text-[#33405A] mb-1.5">
                    پله‌های قیمت تعدادی فعال
                  </p>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-[var(--tadbir-text-secondary)]">
                    {existing.pricing.quantityTiers.map((t, i) => (
                      <span key={i} className="tabular-nums">
                        {t.label}: <strong className="text-[var(--tadbir-text-primary)]">{formatToman(t.unitPrice)}</strong>
                      </span>
                    ))}
                  </div>
                </div>
                <Link
                  to="/pricing"
                  className="text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline shrink-0"
                >
                  ویرایش پلکانی پیشرفته
                </Link>
              </div>
            )}
          </section>

          {/* 5. Warehouse Inventory & Stock Management */}
          <section className="woodsy-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--tadbir-border-subtle)]">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)] flex items-center gap-2">
                  <Warehouse className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                  <span>۵. مدیریت انبار و موجودی محصول</span>
                </h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  {isNew
                    ? 'موجودی اولیه این محصول را در هر انبار مشخص کنید.'
                    : 'موجودی فیزیکی و رزروشده هر انبار را مستقیم تعدیل کنید؛ تغییرات به شکل خودکار در تاریخچه گردش کالا ثبت می‌شوند.'}
                </p>
              </div>
              <div className="text-left text-[12.5px] tabular-nums">
                <span className="text-[var(--tadbir-text-muted)]">کل قابل فروش: </span>
                <strong className="text-[var(--tadbir-success-fg)]">
                  {formatPersianNumber(totalDraftAvailable)} عدد
                </strong>
                <span className="text-[var(--tadbir-text-disabled)] mx-1.5">·</span>
                <span className="text-[var(--tadbir-text-secondary)]">
                  فیزیکی: {formatPersianNumber(totalDraftPhysical)}
                </span>
              </div>
            </div>

            {!isNew && !permissions.canAdjustInventory && (
              <div className="p-3 rounded-xl bg-[#FDF8EE] border border-[#EFE0BE] flex items-center gap-2 text-[12.5px] text-[#8E5A0E]">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  مجوز تعدیل مستقیم موجودی انبار برای نقش فعلی شما غیرفعال است (فقط نمایش).
                </span>
              </div>
            )}

            <div className="space-y-3">
              {warehouses.map((wh) => {
                const entry = warehouseStocksDraft[wh.id] ?? { physicalQty: 0, reservedQty: 0 };
                const available = Math.max(0, entry.physicalQty - entry.reservedQty);
                const disabledAdjust = !isNew && !permissions.canAdjustInventory;
                return (
                  <div
                    key={wh.id}
                    className="p-3.5 rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">{wh.name}</p>
                        {wh.isDefault && (
                          <span className="text-[11px] text-[var(--tadbir-primary-text)] font-medium">
                            (انبار پیش‌فرض)
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                        {wh.city} ·{' '}
                        <StatusText
                          tone={
                            available === 0
                              ? 'danger'
                              : available <= lowStockThreshold
                                ? 'warning'
                                : 'success'
                          }
                          label={`${formatPersianNumber(available)} عدد قابل فروش`}
                          className="inline-flex"
                        />
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div>
                        <span className="block text-[11px] text-[var(--tadbir-text-muted)] mb-1">موجودی فیزیکی</span>
                        <div className="inline-flex items-center rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-surface)] overflow-hidden">
                          <button
                            type="button"
                            disabled={disabledAdjust || entry.physicalQty <= 0}
                            aria-label={`کاهش موجودی فیزیکی ${wh.name}`}
                            onClick={() =>
                              updateWarehouseDraft(wh.id, { physicalQty: entry.physicalQty - 1 })
                            }
                            className="w-8 h-8 flex items-center justify-center text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-glass-subtle)] disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            dir="ltr"
                            min={0}
                            disabled={disabledAdjust}
                            aria-label={`تعداد فیزیکی در ${wh.name}`}
                            value={entry.physicalQty}
                            onChange={(e) =>
                              updateWarehouseDraft(wh.id, {
                                physicalQty: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-14 h-8 text-center text-[13px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums focus:outline-none disabled:bg-[#F3F5FA]"
                          />
                          <button
                            type="button"
                            disabled={disabledAdjust}
                            aria-label={`افزایش موجودی فیزیکی ${wh.name}`}
                            onClick={() =>
                              updateWarehouseDraft(wh.id, { physicalQty: entry.physicalQty + 1 })
                            }
                            className="w-8 h-8 flex items-center justify-center text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-glass-subtle)] disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <span className="block text-[11px] text-[var(--tadbir-text-muted)] mb-1">تعداد رزرو</span>
                        <input
                          type="number"
                          dir="ltr"
                          min={0}
                          max={entry.physicalQty}
                          disabled={disabledAdjust}
                          aria-label={`تعداد رزرو در ${wh.name}`}
                          value={entry.reservedQty}
                          onChange={(e) =>
                            updateWarehouseDraft(wh.id, {
                              reservedQty: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 h-8 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-surface)] text-center text-[13px] text-[var(--tadbir-text-secondary)] tabular-nums focus:border-[var(--tadbir-primary)] focus:outline-none disabled:bg-[#F3F5FA]"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {!isNew && stockDirty && permissions.canAdjustInventory && (
              <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1">
                  <Field label="علت تعدیل موجودی (ثبت در سند گردش کالا)" htmlFor="stock-adj-reason">
                    <Input
                      id="stock-adj-reason"
                      value={stockAdjustReason}
                      onChange={(e) => setStockAdjustReason(e.target.value)}
                      placeholder="مثلاً: شمارش انبارگردانی آبان‌ماه"
                    />
                  </Field>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (!existing) return;
                    const entries = warehouses.map((wh) => ({
                      warehouseId: wh.id,
                      physicalQty: warehouseStocksDraft[wh.id]?.physicalQty ?? 0,
                      reservedQty: warehouseStocksDraft[wh.id]?.reservedQty ?? 0,
                    }));
                    adjustProductWarehouseStocks(existing.id, entries, stockAdjustReason);
                    setStockDirty(false);
                  }}
                >
                  ثبت فوری تعدیل موجودی
                </Button>
              </div>
            )}
          </section>

          {/* 6. SEO Settings */}
          <section className="woodsy-card p-5 space-y-4">
            <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)] pb-3 border-b border-[var(--tadbir-border-subtle)]">
              ۶. تنظیمات سئو فروشگاه (woodsytoys.ir)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="عنوان سئو (Meta Title)" htmlFor="p-seo-title">
                <Input
                  id="p-seo-title"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder="عنوان نمایش در نتایج جستجو"
                />
              </Field>
              <Field label="نامک آدرس (URL Slug)" htmlFor="p-seo-slug">
                <Input
                  id="p-seo-slug"
                  dir="ltr"
                  className="text-left font-mono text-[12.5px]"
                  value={seoSlug}
                  onChange={(e) => setSeoSlug(e.target.value)}
                />
              </Field>
            </div>
            <Field label="توضیحات متا (Meta Description)" htmlFor="p-seo-desc">
              <Textarea
                id="p-seo-desc"
                value={seoDesc}
                onChange={(e) => setSeoDesc(e.target.value)}
                className="min-h-[72px]"
              />
            </Field>
          </section>
        </div>

        {/* Side 4 Columns: Status, Images & Media Picker, Inventory Summary */}
        <div className="lg:col-span-4 space-y-6">
          {/* Status & Threshold */}
          <section className="woodsy-card p-5 space-y-4">
            <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)] pb-3 border-b border-[var(--tadbir-border-subtle)]">
              وضعیت انتشار
            </h2>
            <Field label="وضعیت در فروشگاه و پنل" htmlFor="p-status">
              <Select
                id="p-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProductStatus)}
              >
                <option value="published">منتشرشده (فعال برای فروش)</option>
                <option value="draft">پیش‌نویس (مخفی در فروشگاه)</option>
                <option value="archived">بایگانی‌شده</option>
              </Select>
            </Field>
            <Field label="آستانه هشدار کمبود موجودی" htmlFor="p-threshold">
              <Input
                id="p-threshold"
                type="number"
                min={1}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(Math.max(1, Number(e.target.value) || 1))}
              />
            </Field>
          </section>

          {/* Product Images + Media Library Picker */}
          <section className="woodsy-card p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--tadbir-border-subtle)]">
              <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">تصاویر و گالری محصول</h2>
              <Button
                type="button"
                variant="subtle"
                size="sm"
                icon={<FolderOpen className="w-3.5 h-3.5" />}
                onClick={() => setMediaPickerMode('main')}
              >
                از مدیریت فایل‌ها
              </Button>
            </div>

            <div className="flex items-center gap-4">
              <ProductThumb src={imageUrl} alt={name || 'تصویر محصول'} size="lg" />
              <div className="text-[12.5px] text-[var(--tadbir-text-muted)] space-y-1.5 min-w-0">
                <p className="font-medium text-[var(--tadbir-text-primary)]">تصویر شاخص محصول</p>
                <p className="text-[12px]">نسبت مربعی ۱:۱ با پس‌زمینه خنثی</p>
                <button
                  type="button"
                  onClick={() => setMediaPickerMode('main')}
                  className="text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
                >
                  تغییر تصویر شاخص از کتابخانه رسانه
                </button>
              </div>
            </div>

            {/* Gallery Strip */}
            <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-medium text-[#33405A]">
                  گالری تصاویر ({formatPersianNumber(gallery.length)})
                </span>
                <button
                  type="button"
                  onClick={() => setMediaPickerMode('gallery')}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>افزودن به گالری</span>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {gallery.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className={`relative group rounded-lg p-0.5 border-2 transition-colors ${
                      imageUrl === url ? 'border-[var(--tadbir-primary)]' : 'border-[var(--tadbir-border-subtle)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setImageUrl(url)}
                      aria-label={`انتخاب تصویر گالری ${idx + 1} به عنوان تصویر اصلی`}
                      className="block w-full cursor-pointer"
                    >
                      <ProgressiveImage
                        src={url}
                        alt={`تصویر ${idx + 1}`}
                        containerClassName="w-full aspect-square rounded-md"
                      />
                    </button>
                    {gallery.length > 1 && (
                      <button
                        type="button"
                        aria-label={`حذف تصویر ${idx + 1} از گالری`}
                        onClick={() => {
                          const next = gallery.filter((g) => g !== url);
                          setGallery(next);
                          if (imageUrl === url && next[0]) {
                            setImageUrl(next[0]);
                          }
                        }}
                        className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-[#171F2E] text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Inventory Summary per Warehouse */}
          {existing && (
            <section className="woodsy-card p-5 space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--tadbir-border-subtle)]">
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">خلاصه موجودی انبارها</h2>
                <Link to="/inventory" className="text-[12px] text-[var(--tadbir-primary-text)] hover:underline">
                  مدیریت انبار
                </Link>
              </div>

              <div className="divide-y divide-[var(--tadbir-border-subtle)]">
                {warehouses.map((wh) => {
                  const st = computeProductStockSummary(stocks, existing.id, wh.id);
                  return (
                    <div key={wh.id} className="py-2.5 flex items-center justify-between text-[13px]">
                      <div>
                        <p className="font-medium text-[var(--tadbir-text-primary)]">{wh.name}</p>
                        <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                          فیزیکی {formatPersianNumber(st.physicalQty)} · رزرو{' '}
                          {formatPersianNumber(st.reservedQty)}
                        </p>
                      </div>
                      <StatusText
                        tone={st.availableQty === 0 ? 'danger' : st.availableQty <= 5 ? 'warning' : 'success'}
                        label={`${formatPersianNumber(st.availableQty)} قابل فروش`}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
                لیست‌های قیمت فعال مرتبط: {formatPersianNumber(priceLists.length)} لیست
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Media Picker Modal */}
      <MediaPickerModal
        open={mediaPickerMode !== null}
        onClose={() => setMediaPickerMode(null)}
        onSelect={handleMediaPicked}
        selectedUrl={mediaPickerMode === 'main' ? imageUrl : undefined}
        title={
          mediaPickerMode === 'main'
            ? 'انتخاب تصویر شاخص محصول از مدیریت فایل‌ها'
            : 'افزودن تصویر به گالری محصول'
        }
      />
    </form>
  );
}
