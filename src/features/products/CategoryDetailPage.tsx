import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  FolderTree,
  Globe,
  ImagePlus,
  Package,
  Pencil,
  Plus,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Field, Input, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { MediaPickerModal } from '../media/MediaPickerModal';
import { useAdminStore } from '../../services/store';
import { PRODUCT_IMAGES } from '../../data/mockData';
import { computeProductStockSummary } from '../../domain/invoice';
import { formatPersianNumber, formatToman } from '../../domain/formatters';

export function CategoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { categories, products, stocks, invoices, updateCategory } = useAdminStore();

  const category = useMemo(() => categories.find((c) => c.id === id), [categories, id]);

  const [editOpen, setEditOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [parentId, setParentId] = useState('');
  const [ageRange, setAgeRange] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [active, setActive] = useState(true);

  const categoryProducts = useMemo(
    () => (category ? products.filter((p) => p.categoryId === category.id) : []),
    [category, products]
  );

  const subCategories = useMemo(
    () => (category ? categories.filter((c) => c.parentId === category.id) : []),
    [categories, category]
  );

  const parentCategory = useMemo(
    () =>
      category?.parentId ? categories.find((c) => c.id === category.parentId) ?? null : null,
    [categories, category]
  );

  const metrics = useMemo(() => {
    const prodIds = new Set(categoryProducts.map((p) => p.id));
    let totalAvailableStock = 0;
    for (const p of categoryProducts) {
      totalAvailableStock += computeProductStockSummary(stocks, p.id).availableQty;
    }

    let totalRevenue = 0;
    let totalUnitsSold = 0;
    for (const inv of invoices) {
      if (inv.status !== 'issued') continue;
      for (const item of inv.items) {
        if (!prodIds.has(item.productId)) continue;
        const gross = item.quantity * item.unitPrice;
        const disc =
          item.discountMode === 'percent'
            ? Math.round((gross * item.discountValue) / 100)
            : item.discountValue;
        totalRevenue += Math.max(0, gross - disc);
        totalUnitsSold += item.quantity;
      }
    }

    return { totalAvailableStock, totalRevenue, totalUnitsSold };
  }, [categoryProducts, invoices, stocks]);

  if (!category) {
    return (
      <div className="space-y-4">
        <EmptyState
          title="دسته‌بندی مورد نظر یافت نشد"
          description="ممکن است این دسته‌بندی حذف شده یا شناسه آن نادرست باشد."
          action={
            <Button variant="secondary" onClick={() => navigate('/categories')}>
              بازگشت به فهرست دسته‌بندی‌ها
            </Button>
          }
        />
      </div>
    );
  }

  const openEdit = () => {
    setName(category.name);
    setSlug(category.slug);
    setParentId(category.parentId ?? '');
    setAgeRange(category.ageRange);
    setDescription(category.description);
    setImageUrl(category.imageUrl || PRODUCT_IMAGES.rainbow);
    setSeoTitle(category.seoTitle ?? '');
    setSeoDescription(category.seoDescription ?? '');
    setActive(category.active !== false);
    setEditOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) return;
    updateCategory(category.id, {
      name: name.trim(),
      slug: slug.trim().toLowerCase().replace(/\s+/g, '-'),
      parentId: parentId || null,
      ageRange: ageRange.trim() || 'همه سنین',
      description: description.trim(),
      imageUrl,
      seoTitle: seoTitle.trim() || undefined,
      seoDescription: seoDescription.trim() || undefined,
      active,
    });
    setEditOpen(false);
  };

  const isActive = category.active !== false;

  return (
    <div className="space-y-6">
      <PageHeader
        title={category.name}
        subtitle={category.description || 'جزئیات دسته‌بندی، آمار فروش و محصولات عضو این گروه.'}
        eyebrow="جزئیات دسته‌بندی محصول"
        icon={<FolderTree className="w-5 h-5" />}
        meta={`رده سنی: ${category.ageRange}`}
        backTo="/categories"
        backLabel="بازگشت به فهرست دسته‌ها"
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={openEdit}>
              <Pencil className="w-4 h-4" />
              <span>ویرایش دسته‌بندی</span>
            </Button>
            <Link to="/products/new">
              <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
                <span>افزودن محصول جدید</span>
              </Button>
            </Link>
          </>
        }
      />

      {/* Hero Info + SEO Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 ocean-panel p-5 flex flex-col sm:flex-row gap-5">
          <div className="w-28 h-28 rounded-2xl overflow-hidden border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] shrink-0">
            <ProgressiveImage
              src={category.imageUrl || PRODUCT_IMAGES.rainbow}
              alt={category.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <StatusText tone={isActive ? 'success' : 'neutral'} label={isActive ? 'فعال در کاتالوگ' : 'غیرفعال'} />
              <span className="text-[12px] font-mono text-[var(--tadbir-text-muted)]" dir="ltr">
                woodsytoys.ir/category/{category.slug}
              </span>
            </div>
            <p className="text-[13.5px] text-[#3F4A5E] leading-relaxed">
              {category.description || 'توضیحی برای این دسته‌بندی ثبت نشده است.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-[12.5px] text-[var(--tadbir-text-secondary)]">
              <span>رده سنی: <strong className="text-[var(--tadbir-text-primary)]">{category.ageRange}</strong></span>
              {parentCategory && (
                <span>
                  دسته والد:{' '}
                  <Link to={`/categories/${parentCategory.id}`} className="text-[var(--tadbir-primary-text)] font-medium hover:underline">
                    {parentCategory.name}
                  </Link>
                </span>
              )}
              {subCategories.length > 0 && (
                <span>
                  زیرمجموعه‌ها: <strong className="text-[var(--tadbir-text-primary)] tabular-nums">{formatPersianNumber(subCategories.length)}</strong>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* SEO Preview Box */}
        <div className="lg:col-span-5 ocean-panel p-5">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--tadbir-text-primary)] mb-3">
            <Globe className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
            <span>پیش‌نمایش سئو در گوگل</span>
          </div>
          <div className="rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] p-3.5 space-y-1">
            <p className="text-[11.5px] text-[var(--tadbir-success-fg)] font-mono truncate" dir="ltr">
              https://woodsytoys.ir/category/{category.slug}
            </p>
            <p className="text-[14px] font-semibold text-[#1A4D99] leading-snug">
              {category.seoTitle || `${category.name} | فروشگاه اسباب‌بازی چوبی وودزی تویز`}
            </p>
            <p className="text-[12px] text-[var(--tadbir-text-secondary)] leading-relaxed line-clamp-2">
              {category.seoDescription || category.description || 'مجموعه کامل اسباب‌بازی‌های چوبی دست‌ساز و استاندارد.'}
            </p>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">تعداد محصولات این دسته</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
            {formatPersianNumber(categoryProducts.length)} محصول
          </p>
        </div>
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">مجموع موجودی قابل فروش (کل انبارها)</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
            {formatPersianNumber(metrics.totalAvailableStock)} عدد
          </p>
        </div>
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">درآمد فروش ثبت‌شده این دسته</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1">
            {formatToman(metrics.totalRevenue)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
            {formatPersianNumber(metrics.totalUnitsSold)} عدد فروش در فاکتورهای صادرشده
          </p>
        </div>
      </section>

      {/* Products in Category Table */}
      <section className="ocean-panel overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
            <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">
              محصولات زیرمجموعه «{category.name}»
            </h2>
          </div>
          <span className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
            {formatPersianNumber(categoryProducts.length)} کالا
          </span>
        </div>

        {categoryProducts.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="هنوز محصولی در این دسته‌بندی ثبت نشده است"
              description="می‌توانید محصول جدید بسازید یا محصولات موجود را به این دسته منتقل کنید."
              action={
                <Button size="sm" onClick={() => navigate('/products/new')}>
                  ثبت محصول جدید
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead className="bg-[var(--tadbir-glass-subtle)] text-[12px] text-[var(--tadbir-text-secondary)] border-b border-[var(--tadbir-border-subtle)]">
                <tr>
                  <th className="py-3 px-4 font-medium">کالا</th>
                  <th className="py-3 px-4 font-medium">قیمت خرده‌فروشی</th>
                  <th className="py-3 px-4 font-medium">موجودی قابل فروش</th>
                  <th className="py-3 px-4 font-medium">وضعیت</th>
                  <th className="py-3 px-4 font-medium text-left">اقدامات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF3FA] text-[13px]">
                {categoryProducts.map((prod) => {
                  const stockSummary = computeProductStockSummary(stocks, prod.id);
                  return (
                    <tr key={prod.id} className="hover:bg-[#F9FBFE] transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl overflow-hidden border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] shrink-0">
                            <ProgressiveImage
                              src={prod.imageUrl}
                              alt={prod.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <Link
                              to={`/products/${prod.id}`}
                              className="font-medium text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] block"
                            >
                              {prod.name}
                            </Link>
                            <span className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)]">{prod.sku}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                        {formatToman(prod.pricing.retailStandardPrice)}
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <span
                          className={`font-semibold ${
                            stockSummary.availableQty <= prod.lowStockThreshold
                              ? 'text-[var(--tadbir-error-fg)]'
                              : 'text-[var(--tadbir-text-primary)]'
                          }`}
                        >
                          {formatPersianNumber(stockSummary.availableQty)} عدد
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <StatusText
                          tone={
                            prod.status === 'published'
                              ? 'success'
                              : prod.status === 'draft'
                                ? 'warning'
                                : 'neutral'
                          }
                          label={
                            prod.status === 'published'
                              ? 'منتشرشده'
                              : prod.status === 'draft'
                                ? 'پیش‌نویس'
                                : 'بایگانی'
                          }
                        />
                      </td>
                      <td className="py-3 px-4 text-left whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/products/${prod.id}`}
                            className="text-[12.5px] font-medium text-[var(--tadbir-primary-text)] hover:underline"
                          >
                            مشاهده
                          </Link>
                          <span className="text-[var(--tadbir-text-disabled)]">|</span>
                          <Link
                            to={`/products/${prod.id}/edit`}
                            className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]"
                          >
                            ویرایش
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Edit Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`ویرایش دسته‌بندی «${category.name}»`}
        size="lg"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="عنوان دسته‌بندی" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="نامک آدرس (Slug)" required>
              <Input dir="ltr" value={slug} onChange={(e) => setSlug(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="دسته والد">
              <CustomSelect
                value={parentId}
                onChange={setParentId}
                ariaLabel="انتخاب دسته والد"
                options={[
                  { value: '', label: 'بدون دسته والد (دسته اصلی)' },
                  ...categories
                    .filter((c) => c.id !== category.id)
                    .map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </Field>
            <Field label="رده سنی">
              <Input value={ageRange} onChange={(e) => setAgeRange(e.target.value)} />
            </Field>
          </div>
          <div className="flex items-center gap-4 p-3 rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)]">
            <div className="w-14 h-14 rounded-xl overflow-hidden border border-[var(--tadbir-control-border)] shrink-0">
              <ProgressiveImage src={imageUrl} alt={name} className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 min-w-0 text-[12px] text-[var(--tadbir-text-muted)] truncate" dir="ltr">
              {imageUrl}
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => setMediaOpen(true)}>
              <ImagePlus className="w-4 h-4" />
              <span>تغییر تصویر</span>
            </Button>
          </div>
          <Field label="توضیحات">
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="عنوان سئو">
              <Input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
            </Field>
            <Field label="توضیحات سئو">
              <Input value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} />
            </Field>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-[var(--tadbir-border-subtle)]">
            <div className="flex items-center gap-2.5">
              <ToggleSwitch checked={active} onChange={setActive} ariaLabel="فعال بودن دسته" />
              <span className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">
                {active ? 'فعال' : 'غیرفعال'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditOpen(false)}>
                انصراف
              </Button>
              <Button type="submit">ذخیره تغییرات</Button>
            </div>
          </div>
        </form>
      </Modal>

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        selectedUrl={imageUrl}
        title="انتخاب تصویر شاخص دسته‌بندی"
        onSelect={(asset) => {
          setImageUrl(asset.url);
          setMediaOpen(false);
        }}
      />
    </div>
  );
}
