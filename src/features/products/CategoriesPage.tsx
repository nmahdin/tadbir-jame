import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpLeft,
  FolderTree,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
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
import { formatPersianNumber } from '../../domain/formatters';
import type { Category } from '../../domain/types';

interface CategoryFormState {
  id?: string;
  name: string;
  slug: string;
  parentId: string;
  ageRange: string;
  description: string;
  imageUrl: string;
  seoTitle: string;
  seoDescription: string;
  active: boolean;
}

const EMPTY_FORM: CategoryFormState = {
  name: '',
  slug: '',
  parentId: '',
  ageRange: '۱ تا ۵ سال',
  description: '',
  imageUrl: PRODUCT_IMAGES.rainbow,
  seoTitle: '',
  seoDescription: '',
  active: true,
};

export function CategoriesPage() {
  const { categories, products, createCategory, updateCategory, deleteCategory, pushToast } =
    useAdminStore();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [form, setForm] = useState<CategoryFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const productCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.categoryId, (map.get(p.categoryId) ?? 0) + 1);
    }
    return map;
  }, [products]);

  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories.filter((c) => {
      const isActive = c.active !== false;
      if (statusFilter === 'active' && !isActive) return false;
      if (statusFilter === 'inactive' && isActive) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    });
  }, [categories, query, statusFilter]);

  const activeCount = useMemo(
    () => categories.filter((c) => c.active !== false).length,
    [categories]
  );

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setForm({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      parentId: cat.parentId ?? '',
      ageRange: cat.ageRange,
      description: cat.description,
      imageUrl: cat.imageUrl || PRODUCT_IMAGES.rainbow,
      seoTitle: cat.seoTitle ?? '',
      seoDescription: cat.seoDescription ?? '',
      active: cat.active !== false,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = form.name.trim();
    const cleanSlug = form.slug.trim().toLowerCase().replace(/\s+/g, '-');
    if (!cleanName) {
      setFormError('عنوان دسته‌بندی الزامی است.');
      return;
    }
    if (!cleanSlug) {
      setFormError('نامک (Slug) انگلیسی برای آدرس دسته‌بندی الزامی است.');
      return;
    }

    const payload = {
      name: cleanName,
      slug: cleanSlug,
      parentId: form.parentId || null,
      ageRange: form.ageRange.trim() || 'همه سنین',
      description: form.description.trim(),
      imageUrl: form.imageUrl || PRODUCT_IMAGES.rainbow,
      seoTitle: form.seoTitle.trim() || undefined,
      seoDescription: form.seoDescription.trim() || undefined,
      active: form.active,
    };

    if (form.id) {
      updateCategory(form.id, payload);
    } else {
      createCategory(payload);
    }
    setModalOpen(false);
  };

  const handleDelete = (cat: Category) => {
    const res = deleteCategory(cat.id);
    if (!res.ok) {
      pushToast({
        tone: 'warning',
        title: 'حذف دسته‌بندی امکان‌پذیر نیست',
        description: res.error ?? 'ابتدا محصولات متصل به این دسته را منتقل کنید.',
      });
    }
  };

  const parentOptions = useMemo(() => {
    return [
      { value: '', label: 'بدون دسته والد (دسته اصلی)' },
      ...categories
        .filter((c) => c.id !== form.id)
        .map((c) => ({ value: c.id, label: c.name, description: `/${c.slug}` })),
    ];
  }, [categories, form.id]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت دسته‌بندی محصولات"
        subtitle="تعریف ساختار دسته‌بندی‌های اسباب‌بازی چوبی، رده سنی پیشنهادی، تصویر شاخص، متادیتای سئو و مشاهده محصولات هر دسته."
        eyebrow="ساختار کاتالوگ وودزی تویز"
        icon={<FolderTree className="w-5 h-5" />}
        meta={`${formatPersianNumber(categories.length)} دسته‌بندی`}
        actions={
          <Button variant="primary" onClick={openCreateModal} icon={<Plus className="w-4 h-4" />}>
            <span>دسته‌بندی جدید</span>
          </Button>
        }
      />

      {/* Compact Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">کل دسته‌بندی‌ها</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
            {formatPersianNumber(categories.length)}
          </p>
        </div>
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">دسته‌های فعال در کاتالوگ</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1">
            {formatPersianNumber(activeCount)}
          </p>
        </div>
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">کل محصولات دسته‌بندی‌شده</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
            {formatPersianNumber(products.length)} محصول
          </p>
        </div>
      </section>

      {/* Search & Collapsible Filters */}
      <section className="ocean-panel p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--tadbir-text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو بر اساس نام دسته، نامک (Slug) یا توضیحات..."
              aria-label="جستجو در دسته‌بندی‌ها"
              className="w-full h-9 bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-control-border)] rounded-xl pr-10 pl-3.5 text-[13px] text-[var(--tadbir-text-primary)] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>
          <Button
            variant={filtersOpen || statusFilter !== 'all' ? 'subtle' : 'secondary'}
            size="sm"
            icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((o) => !o)}
          >
            <span>فیلترها</span>
            {statusFilter !== 'all' && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md bg-[var(--tadbir-primary)] text-white text-[11px] font-semibold tabular-nums">
                {formatPersianNumber(1)}
              </span>
            )}
          </Button>
        </div>

        <AnimatePresence initial={false}>
          {filtersOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] flex flex-wrap items-center gap-3">
                <div className="w-full sm:w-56">
                  <CustomSelect
                    size="sm"
                    value={statusFilter}
                    onChange={(v) => setStatusFilter(v as 'all' | 'active' | 'inactive')}
                    ariaLabel="فیلتر وضعیت دسته‌بندی"
                    options={[
                      { value: 'all', label: 'همه وضعیت‌ها' },
                      { value: 'active', label: 'فقط دسته‌های فعال' },
                      { value: 'inactive', label: 'فقط غیرفعال' },
                    ]}
                  />
                </div>
                {statusFilter !== 'all' && (
                  <Button variant="ghost" size="sm" onClick={() => setStatusFilter('all')}>
                    پاک‌سازی فیلتر
                  </Button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Categories Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="دسته‌بندی مطابق جستجو پیدا نشد"
          description="عبارت جستجو را تغییر دهید یا یک دسته‌بندی جدید ایجاد کنید."
          action={
            <Button size="sm" onClick={openCreateModal}>
              ایجاد دسته‌بندی جدید
            </Button>
          }
        />
      ) : (
        <section className="ocean-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead className="bg-[var(--tadbir-glass-subtle)] text-[12px] text-[var(--tadbir-text-secondary)] border-b border-[var(--tadbir-border-subtle)]">
                <tr>
                  <th className="py-3.5 px-4 font-medium">دسته‌بندی</th>
                  <th className="py-3.5 px-4 font-medium">دسته والد</th>
                  <th className="py-3.5 px-4 font-medium">رده سنی</th>
                  <th className="py-3.5 px-4 font-medium">تعداد محصول</th>
                  <th className="py-3.5 px-4 font-medium">وضعیت</th>
                  <th className="py-3.5 px-4 font-medium text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF3FA] text-[13px]">
                {filtered.map((cat) => {
                  const liveCount = productCountByCategory.get(cat.id) ?? 0;
                  const parentName = cat.parentId ? categoryNameById.get(cat.parentId) : null;
                  const isActive = cat.active !== false;

                  return (
                    <tr key={cat.id} className="hover:bg-[#F9FBFE] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <div className="w-11 h-11 rounded-xl overflow-hidden border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] shrink-0">
                            <ProgressiveImage
                              src={cat.imageUrl || PRODUCT_IMAGES.rainbow}
                              alt={cat.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <Link
                              to={`/categories/${cat.id}`}
                              className="font-semibold text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] block truncate"
                            >
                              {cat.name}
                            </Link>
                            <p className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)] truncate" dir="ltr">
                              /{cat.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[var(--tadbir-text-secondary)] whitespace-nowrap">
                        {parentName ?? 'دسته اصلی'}
                      </td>
                      <td className="py-3.5 px-4 text-[#3F4A5E] whitespace-nowrap">
                        {cat.ageRange}
                      </td>
                      <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                        <Link
                          to={`/categories/${cat.id}`}
                          className="font-semibold text-[var(--tadbir-primary-text)] hover:underline"
                        >
                          {formatPersianNumber(liveCount)} محصول
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusText
                          tone={isActive ? 'success' : 'neutral'}
                          label={isActive ? 'فعال' : 'غیرفعال'}
                        />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/categories/${cat.id}`}
                            className="h-8 px-2.5 rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-surface)] hover:bg-[var(--tadbir-surface-hover)] text-[var(--tadbir-primary-text)] text-[12px] font-medium inline-flex items-center gap-1 transition-colors"
                          >
                            <span>جزئیات</span>
                            <ArrowUpLeft className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(cat)}
                            aria-label={`ویرایش ${cat.name}`}
                            className="w-8 h-8 rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-surface)] hover:bg-[var(--tadbir-surface-hover)] text-[var(--tadbir-text-secondary)] flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(cat)}
                            aria-label={`حذف ${cat.name}`}
                            className="w-8 h-8 rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-surface)] hover:bg-[var(--tadbir-error-bg)] text-[var(--tadbir-error-fg)] flex items-center justify-center transition-colors cursor-pointer"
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
        </section>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? 'ویرایش دسته‌بندی محصول' : 'ایجاد دسته‌بندی جدید'}
        subtitle="مشخصات دسته‌بندی، تصویر شاخص و تنظیمات سئو را وارد کنید."
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <p role="alert" className="text-[12.5px] text-[var(--tadbir-error-fg)] bg-[#FDF2F4] border border-[#F3CCD3] rounded-xl px-3.5 py-2.5">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="عنوان دسته‌بندی" required>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="مثلاً: اسباب‌بازی‌های مونته‌سوری"
              />
            </Field>
            <Field label="نامک آدرس (Slug)" required>
              <Input
                dir="ltr"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                placeholder="montessori-wooden-toys"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="دسته والد">
              <CustomSelect
                value={form.parentId}
                onChange={(v) => setForm((f) => ({ ...f, parentId: v }))}
                ariaLabel="انتخاب دسته والد"
                options={parentOptions}
              />
            </Field>
            <Field label="رده سنی پیشنهادی">
              <Input
                value={form.ageRange}
                onChange={(e) => setForm((f) => ({ ...f, ageRange: e.target.value }))}
                placeholder="مثلاً: ۱۸ ماه تا ۵ سال"
              />
            </Field>
          </div>

          {/* Featured Image Picker */}
          <div className="flex items-center gap-4 p-3.5 rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)]">
            <div className="w-16 h-16 rounded-xl overflow-hidden border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-surface)] shrink-0">
              <ProgressiveImage
                src={form.imageUrl}
                alt={form.name || 'تصویر شاخص دسته‌بندی'}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">تصویر شاخص دسته‌بندی</p>
              <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 truncate" dir="ltr">
                {form.imageUrl}
              </p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => setMediaOpen(true)}>
              <ImagePlus className="w-4 h-4" />
              <span>انتخاب از کتابخانه</span>
            </Button>
          </div>

          <Field label="توضیحات دسته‌بندی">
            <Textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="شرح کوتاه درباره نوع اسباب‌بازی‌ها و کاربرد آموزشی این دسته‌بندی..."
            />
          </Field>

          <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] space-y-3">
            <p className="text-[12.5px] font-semibold text-[var(--tadbir-primary-text)]">تنظیمات سئو (SEO Meta)</p>
            <Field label="عنوان سئو (Meta Title)">
              <Input
                value={form.seoTitle}
                onChange={(e) => setForm((f) => ({ ...f, seoTitle: e.target.value }))}
                placeholder="خرید اسباب‌بازی چوبی مونته‌سوری | وودزی تویز"
              />
            </Field>
            <Field label="توضیحات متا (Meta Description)">
              <Textarea
                rows={2}
                value={form.seoDescription}
                onChange={(e) => setForm((f) => ({ ...f, seoDescription: e.target.value }))}
                placeholder="توضیح مختصر برای نمایش در نتایج جستجوی گوگل..."
              />
            </Field>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--tadbir-border-subtle)]">
            <div className="flex items-center gap-2.5">
              <ToggleSwitch
                checked={form.active}
                onChange={(next) => setForm((f) => ({ ...f, active: next }))}
                ariaLabel="فعال بودن دسته‌بندی"
              />
              <span className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">
                {form.active ? 'دسته‌بندی فعال است' : 'دسته‌بندی غیرفعال است'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                انصراف
              </Button>
              <Button type="submit">{form.id ? 'ذخیره تغییرات' : 'ثبت دسته‌بندی'}</Button>
            </div>
          </div>
        </form>
      </Modal>

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        selectedUrl={form.imageUrl}
        title="انتخاب تصویر شاخص دسته‌بندی"
        onSelect={(asset) => {
          setForm((f) => ({ ...f, imageUrl: asset.url }));
          setMediaOpen(false);
        }}
      />
    </div>
  );
}
