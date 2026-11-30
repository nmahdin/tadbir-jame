import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Eye,
  KeyRound,
  Link2,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Field, Input, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { useAdminStore } from '../../services/store';
import { formatPersianNumber, toPersianDigits } from '../../domain/formatters';
import type { CatalogAccessMode, PartnerCatalog } from '../../domain/types';

interface CatalogFormState {
  id?: string;
  code?: string;
  name: string;
  slug: string;
  description: string;
  priceListId: string;
  accessMode: CatalogAccessMode;
  accessCode: string;
  productIds: string[];
  showPrices: boolean;
  showStockCount: boolean;
  showWholesaleTiers: boolean;
  active: boolean;
  assignedPartnersCount: number;
  viewsCount: number;
}

const ACCESS_MODE_LABELS: Record<CatalogAccessMode, string> = {
  public_link: 'لینک عمومی اختصاصی',
  password_protected: 'محافظت‌شده با رمز عبور',
  partner_only: 'فقط همکاران تأییدشده',
};

export function PartnerCatalogsPage() {
  const {
    partnerCatalogs,
    products,
    priceLists,
    savePartnerCatalog,
    togglePartnerCatalog,
    deletePartnerCatalog,
    pushToast,
  } = useAdminStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState<CatalogFormState>(() => ({
    name: '',
    slug: '',
    description: '',
    priceListId: priceLists[0]?.id ?? '',
    accessMode: 'password_protected',
    accessCode: '',
    productIds: products.slice(0, 4).map((p) => p.id),
    showPrices: true,
    showStockCount: true,
    showWholesaleTiers: true,
    active: true,
    assignedPartnersCount: 0,
    viewsCount: 0,
  }));

  const filteredCatalogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return partnerCatalogs;
    return partnerCatalogs.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.priceListName.toLowerCase().includes(q)
    );
  }, [partnerCatalogs, searchQuery]);

  const filteredModalProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );
  }, [productSearch, products]);

  const totalViews = useMemo(
    () => partnerCatalogs.reduce((s, c) => s + c.viewsCount, 0),
    [partnerCatalogs]
  );

  const openCreateModal = () => {
    setForm({
      name: '',
      slug: '',
      description: '',
      priceListId: priceLists[0]?.id ?? '',
      accessMode: 'password_protected',
      accessCode: `WT-${Math.floor(1000 + Math.random() * 9000)}`,
      productIds: products.slice(0, 4).map((p) => p.id),
      showPrices: true,
      showStockCount: true,
      showWholesaleTiers: true,
      active: true,
      assignedPartnersCount: 0,
      viewsCount: 0,
    });
    setProductSearch('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (cat: PartnerCatalog) => {
    setForm({
      id: cat.id,
      code: cat.code,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      priceListId: cat.priceListId,
      accessMode: cat.accessMode,
      accessCode: cat.accessCode ?? '',
      productIds: [...cat.productIds],
      showPrices: cat.showPrices,
      showStockCount: cat.showStockCount,
      showWholesaleTiers: cat.showWholesaleTiers,
      active: cat.active,
      assignedPartnersCount: cat.assignedPartnersCount,
      viewsCount: cat.viewsCount,
    });
    setProductSearch('');
    setFormError('');
    setModalOpen(true);
  };

  const handleCopyUrl = async (cat: PartnerCatalog) => {
    const url = `https://woodsytoys.ir/catalog/${cat.slug}`;
    try {
      await navigator.clipboard?.writeText(url);
    } catch {
      // Fallback gracefully inside restricted iframes
    }
    setCopiedId(cat.id);
    pushToast({
      tone: 'success',
      title: 'لینک اختصاصی کاتالوگ کپی شد',
      description: url,
    });
    window.setTimeout(() => setCopiedId((prev) => (prev === cat.id ? null : prev)), 2200);
  };

  const toggleProductInForm = (prodId: string) => {
    setForm((prev) => ({
      ...prev,
      productIds: prev.productIds.includes(prodId)
        ? prev.productIds.filter((id) => id !== prodId)
        : [...prev.productIds, prodId],
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = form.name.trim();
    const cleanSlug = form.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!cleanName) {
      setFormError('نام کاتالوگ اختصاصی الزامی است.');
      return;
    }
    if (!cleanSlug) {
      setFormError('نامک آدرس انگلیسی (Slug) برای ساخت لینک اختصاصی الزامی است.');
      return;
    }
    if (form.productIds.length === 0) {
      setFormError('حداقل یک محصول را برای نمایش در کاتالوگ انتخاب کنید.');
      return;
    }
    if (form.accessMode === 'password_protected' && !form.accessCode.trim()) {
      setFormError('برای حالت رمزدار، کد دسترسی الزامی است.');
      return;
    }

    const derivedCategoryIds = Array.from(
      new Set(
        products
          .filter((p) => form.productIds.includes(p.id))
          .map((p) => p.categoryId)
      )
    );

    savePartnerCatalog({
      id: form.id,
      code: form.code,
      name: cleanName,
      slug: cleanSlug,
      description: form.description.trim(),
      priceListId: form.priceListId || priceLists[0]?.id || '',
      accessMode: form.accessMode,
      accessCode: form.accessMode === 'password_protected' ? form.accessCode.trim() : undefined,
      productIds: form.productIds,
      categoryIds: derivedCategoryIds,
      showPrices: form.showPrices,
      showStockCount: form.showStockCount,
      showWholesaleTiers: form.showWholesaleTiers,
      active: form.active,
      assignedPartnersCount: form.assignedPartnersCount,
      viewsCount: form.viewsCount,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت کاتالوگ‌های اختصاصی همکاران و فروش"
        subtitle="تعریف چند کاتالوگ مجزا با لینک اختصاصی برای فروشگاه‌های همکار، ویزیتورها و کمپین‌های فصلی به همراه اتصال مستقیم به لیست قیمت و تنظیمات دسترسی."
        eyebrow="کاتالوگ فروش B2B و همکاران"
        icon={<BookOpen className="w-5 h-5" />}
        meta={`${formatPersianNumber(partnerCatalogs.length)} کاتالوگ`}
        actions={
          <Button variant="primary" onClick={openCreateModal} icon={<Plus className="w-4 h-4" />}>
            <span>ساخت کاتالوگ جدید</span>
          </Button>
        }
      />

      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">تعداد کاتالوگ‌های فعال</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
            {formatPersianNumber(partnerCatalogs.filter((c) => c.active).length)}{' '}
            <span className="text-[13px] font-normal text-[var(--tadbir-text-muted)]">
              از {formatPersianNumber(partnerCatalogs.length)}
            </span>
          </p>
        </div>
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">بازدید کل لینک‌های اختصاصی</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
            {formatPersianNumber(totalViews)} بازدید
          </p>
        </div>
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">لیست‌های قیمت متصل</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1">
            {formatPersianNumber(new Set(partnerCatalogs.map((c) => c.priceListId)).size)} تعرفه
          </p>
        </div>
      </section>

      {/* Search Bar */}
      <section className="ocean-panel p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[var(--tadbir-text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجوی نام کاتالوگ، کد، نامک لینک یا لیست قیمت..."
            aria-label="جستجوی کاتالوگ‌های همکاران"
            className="w-full h-10 bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-control-border)] rounded-xl pr-10 pl-3.5 text-[13.5px] text-[var(--tadbir-text-primary)] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
          />
        </div>
      </section>

      {/* Catalog Cards Grid */}
      {filteredCatalogs.length === 0 ? (
        <EmptyState
          title="کاتالوگی یافت نشد"
          description="یک کاتالوگ اختصاصی جدید برای همکاران یا تیم فروش تعریف کنید."
          action={
            <Button size="sm" onClick={openCreateModal}>
              ساخت کاتالوگ جدید
            </Button>
          }
        />
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredCatalogs.map((cat) => {
            const shareUrl = `woodsytoys.ir/catalog/${cat.slug}`;
            const isCopied = copiedId === cat.id;

            return (
              <article
                key={cat.id}
                className="ocean-panel p-5 flex flex-col gap-4 hover:border-[var(--tadbir-control-border-hover)] transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)]">{cat.code}</span>
                      <StatusText
                        tone={cat.active ? 'success' : 'neutral'}
                        label={cat.active ? 'فعال' : 'متوقف'}
                      />
                    </div>
                    <h2 className="text-[16px] font-bold text-[var(--tadbir-text-primary)] mt-1">{cat.name}</h2>
                    {cat.description && (
                      <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] mt-1 leading-relaxed">
                        {cat.description}
                      </p>
                    )}
                  </div>
                  <ToggleSwitch
                    checked={cat.active}
                    onChange={() => togglePartnerCatalog(cat.id)}
                    ariaLabel={`تغییر وضعیت کاتالوگ ${cat.name}`}
                  />
                </div>

                {/* Dedicated Shareable URL Row */}
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F7FC] border border-[#E2E8F4] px-3.5 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Link2 className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0" />
                    <span className="text-[12.5px] font-mono text-[var(--tadbir-text-primary)] truncate" dir="ltr">
                      https://{shareUrl}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(cat)}
                    className="h-8 px-2.5 rounded-lg bg-[var(--tadbir-surface)] border border-[var(--tadbir-control-border)] hover:bg-[var(--tadbir-surface-selected)] text-[var(--tadbir-primary-text)] text-[12px] font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[var(--tadbir-success-fg)]" />
                        <span className="text-[var(--tadbir-success-fg)]">کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>کپی لینک</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[12px]">
                  <div className="rounded-xl border border-[var(--tadbir-border-subtle)] px-3 py-2">
                    <p className="text-[var(--tadbir-text-muted)]">لیست قیمت متصل</p>
                    <p className="font-semibold text-[var(--tadbir-text-primary)] mt-0.5 truncate">{cat.priceListName}</p>
                  </div>
                  <div className="rounded-xl border border-[var(--tadbir-border-subtle)] px-3 py-2">
                    <p className="text-[var(--tadbir-text-muted)]">نحوه دسترسی</p>
                    <p className="font-semibold text-[var(--tadbir-text-primary)] mt-0.5 flex items-center gap-1">
                      {cat.accessMode === 'password_protected' && (
                        <KeyRound className="w-3.5 h-3.5 text-[var(--tadbir-warning-fg)] shrink-0" />
                      )}
                      {cat.accessMode === 'partner_only' && (
                        <Lock className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)] shrink-0" />
                      )}
                      <span className="truncate">{ACCESS_MODE_LABELS[cat.accessMode]}</span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--tadbir-border-subtle)] px-3 py-2 col-span-2 sm:col-span-1">
                    <p className="text-[var(--tadbir-text-muted)]">اقلام کاتالوگ</p>
                    <p className="font-semibold text-[var(--tadbir-primary-text)] mt-0.5 tabular-nums">
                      {formatPersianNumber(cat.productIds.length)} محصول
                    </p>
                  </div>
                </div>

                {/* Display Permissions + Footer Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Eye className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)]" />
                      {formatPersianNumber(cat.viewsCount)} بازدید
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)]" />
                      {formatPersianNumber(cat.assignedPartnersCount)} همکار
                    </span>
                    {cat.accessMode === 'password_protected' && cat.accessCode && (
                      <span className="font-mono text-[var(--tadbir-warning-fg)]" dir="ltr">
                        کد: {cat.accessCode}
                      </span>
                    )}
                    <span className="text-[var(--tadbir-text-muted)]">
                      بروزرسانی: {toPersianDigits(cat.updatedAtJalali)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button variant="secondary" size="sm" onClick={() => openEditModal(cat)}>
                      <Pencil className="w-3.5 h-3.5" />
                      <span>ویرایش</span>
                    </Button>
                    <button
                      type="button"
                      onClick={() => deletePartnerCatalog(cat.id)}
                      aria-label={`حذف کاتالوگ ${cat.name}`}
                      className="w-8 h-8 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-surface)] hover:bg-[var(--tadbir-error-bg)] text-[var(--tadbir-error-fg)] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Create / Edit Partner Catalog Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'ویرایش کاتالوگ اختصاصی' : 'ایجاد کاتالوگ اختصاصی جدید'}
        subtitle="لینک، لیست قیمت، سطح دسترسی و محصولات نمایش‌داده‌شده در این کاتالوگ را تنظیم کنید."
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <p role="alert" className="text-[12.5px] text-[var(--tadbir-error-fg)] bg-[#FDF2F4] border border-[#F3CCD3] rounded-xl px-3.5 py-2.5">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="عنوان کاتالوگ" required>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="مثلاً: کاتالوگ بهاره فروشگاه‌های همکار"
              />
            </Field>
            <Field label="نامک لینک اختصاصی (Slug)" required helperText="woodsytoys.ir/catalog/<slug>">
              <Input
                dir="ltr"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                placeholder="spring-partners-1404"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="لیست قیمت متصل" required>
              <CustomSelect
                value={form.priceListId}
                onChange={(v) => setForm((f) => ({ ...f, priceListId: v }))}
                ariaLabel="انتخاب لیست قیمت"
                options={priceLists.map((pl) => ({
                  value: pl.id,
                  label: pl.name,
                  description: pl.code,
                }))}
              />
            </Field>
            <Field label="حالت دسترسی به کاتالوگ" required>
              <CustomSelect
                value={form.accessMode}
                onChange={(v) => setForm((f) => ({ ...f, accessMode: v as CatalogAccessMode }))}
                ariaLabel="انتخاب حالت دسترسی"
                options={[
                  { value: 'public_link', label: 'لینک عمومی اختصاصی' },
                  { value: 'password_protected', label: 'محافظت‌شده با رمز عبور' },
                  { value: 'partner_only', label: 'فقط همکاران تأییدشده' },
                ]}
              />
            </Field>
          </div>

          {form.accessMode === 'password_protected' && (
            <Field label="کد دسترسی / رمز کاتالوگ" required>
              <Input
                dir="ltr"
                value={form.accessCode}
                onChange={(e) => setForm((f) => ({ ...f, accessCode: e.target.value }))}
                placeholder="WT-2026"
              />
            </Field>
          )}

          <Field label="توضیحات معرفی کاتالوگ">
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="شرح شرایط همکاری، حداقل سفارش یا مخاطبان این کاتالوگ..."
            />
          </Field>

          {/* Visibility Toggles */}
          <div className="rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] p-3.5 space-y-2.5">
            <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)]">تنظیمات نمایش در کاتالوگ</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <Checkbox
                checked={form.showPrices}
                onChange={(checked) => setForm((f) => ({ ...f, showPrices: checked }))}
                label="نمایش قیمت واحد"
              />
              <Checkbox
                checked={form.showStockCount}
                onChange={(checked) => setForm((f) => ({ ...f, showStockCount: checked }))}
                label="نمایش وضعیت موجودی"
              />
              <Checkbox
                checked={form.showWholesaleTiers}
                onChange={(checked) => setForm((f) => ({ ...f, showWholesaleTiers: checked }))}
                label="نمایش پله‌های تخفیف عمده"
              />
            </div>
          </div>

          {/* Product Picker with Rounded Checkboxes */}
          <div className="rounded-xl border border-[var(--tadbir-border-subtle)] overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                محصولات عضو کاتالوگ ({formatPersianNumber(form.productIds.length)} از{' '}
                {formatPersianNumber(products.length)})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, productIds: products.map((p) => p.id) }))}
                  className="text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
                >
                  انتخاب همه
                </button>
                <span className="text-[var(--tadbir-text-disabled)]">|</span>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, productIds: [] }))}
                  className="text-[12px] text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] cursor-pointer"
                >
                  پاک کردن
                </button>
              </div>
            </div>
            <div className="p-2.5 border-b border-[var(--tadbir-border-subtle)]">
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="جستجو در محصولات..."
                className="w-full h-8.5 rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-surface)] px-3 text-[12.5px] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>
            <div className="max-h-48 overflow-y-auto divide-y divide-[#F1F4FA]">
              {filteredModalProducts.map((prod) => {
                const selected = form.productIds.includes(prod.id);
                return (
                  <div
                    key={prod.id}
                    onClick={() => toggleProductInForm(prod.id)}
                    className="px-3.5 py-2 flex items-center justify-between gap-3 hover:bg-[var(--tadbir-glass-subtle)] cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          size="sm"
                          checked={selected}
                          onChange={() => toggleProductInForm(prod.id)}
                          ariaLabel={`انتخاب ${prod.name}`}
                        />
                      </span>
                      <span className="text-[13px] text-[var(--tadbir-text-primary)] truncate">{prod.name}</span>
                    </div>
                    <span className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)] shrink-0">{prod.sku}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--tadbir-border-subtle)]">
            <div className="flex items-center gap-2.5">
              <ToggleSwitch
                checked={form.active}
                onChange={(next) => setForm((f) => ({ ...f, active: next }))}
                ariaLabel="فعال بودن کاتالوگ"
              />
              <span className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">
                {form.active ? 'لینک کاتالوگ فعال باشد' : 'غیرفعال'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                انصراف
              </Button>
              <Button type="submit">{form.id ? 'ذخیره تغییرات' : 'ایجاد کاتالوگ'}</Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
