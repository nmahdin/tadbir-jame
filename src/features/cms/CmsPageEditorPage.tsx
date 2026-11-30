import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Megaphone,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Field, Input, Textarea } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { MediaPickerModal } from '../media/MediaPickerModal';
import { formatPersianNumber } from '../../domain/formatters';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { PRODUCT_IMAGES } from '../../data/mockData';
import type { CmsPageBlock, CmsPageBlockType, CmsPageItem, CmsPublishStatus } from '../../domain/types';
import { useAdminStore } from '../../services/store';

const BLOCK_TYPE_CATALOG: Array<{
  type: CmsPageBlockType;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    type: 'hero',
    label: 'بنر اصلی (Hero)',
    desc: 'تیتر بزرگ، زیرعنوان، تصویر پس‌زمینه و دکمه اقدام',
    icon: <Sparkles className="w-4 h-4" />,
  },
  {
    type: 'rich_text',
    label: 'متن و راهنمای غنی',
    desc: 'پاراگراف‌های تشریحی، راهنمای خرید یا معرفی برند',
    icon: <FileText className="w-4 h-4" />,
  },
  {
    type: 'product_showcase',
    label: 'ویترین محصولات دسته‌بندی',
    desc: 'اتصال خودکار به یک دسته‌بندی کاتالوگ محصولات',
    icon: <LayoutGrid className="w-4 h-4" />,
  },
  {
    type: 'faq',
    label: 'سوالات متداول (FAQ)',
    desc: 'پاسخ به پرسش‌های پرتکرار خریداران و همکاران',
    icon: <HelpCircle className="w-4 h-4" />,
  },
  {
    type: 'cta',
    label: 'دعوت به اقدام (CTA)',
    desc: 'بنر میانی یا پایانی جهت ثبت سفارش یا همکاری',
    icon: <Megaphone className="w-4 h-4" />,
  },
  {
    type: 'gallery',
    label: 'گالری تصاویر کارگاه',
    desc: 'نمایش تصاویر منتخب از کتابخانه رسانه',
    icon: <ImageIcon className="w-4 h-4" />,
  },
  {
    type: 'notice',
    label: 'باکس اطلاعیه / قوانین',
    desc: 'کادر برجسته برای شرایط ارسال، گارانتی یا اطلاع‌رسانی',
    icon: <Layers className="w-4 h-4" />,
  },
];

function createDefaultBlock(type: CmsPageBlockType): CmsPageBlock {
  const id = `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  switch (type) {
    case 'hero':
      return {
        id,
        type,
        heading: 'عنوان اصلی بنر صفحه',
        subheading: 'توضیح کوتاه و جذاب برای مخاطب صفحه',
        imageUrl: PRODUCT_IMAGES.rainbow,
        ctaLabel: 'مشاهده جزئیات',
        ctaUrl: '/products',
        visible: true,
      };
    case 'product_showcase':
      return {
        id,
        type,
        heading: 'محصولات منتخب این صفحه',
        subheading: 'بارگذاری خودکار از دسته‌بندی متصل',
        categorySlug: 'montessori',
        visible: true,
      };
    case 'faq':
      return {
        id,
        type,
        heading: 'پرسش‌های پرتکرار مشتریان',
        body: 'متن پاسخ‌های کلیدی درباره جنس چوب، ارسال و گارانتی...',
        visible: true,
      };
    case 'cta':
      return {
        id,
        type,
        heading: 'آماده ثبت سفارش یا دریافت کاتالوگ هستید؟',
        subheading: 'تیم پشتیبانی وودزی تویز پاسخگوی سوالات شماست.',
        ctaLabel: 'تماس با فروش',
        ctaUrl: '/contact',
        visible: true,
      };
    case 'gallery':
      return {
        id,
        type,
        heading: 'نگارخانه تصاویر محصول و کارگاه',
        imageUrl: PRODUCT_IMAGES.blocks,
        visible: true,
      };
    case 'notice':
      return {
        id,
        type,
        heading: 'نکته مهم ارسال و بسته‌بندی',
        body: 'تمامی سفارش‌های تهران ظرف ۲۴ ساعت و شهرستان‌ها با بسته‌بندی ضدضربه ارسال می‌شوند.',
        visible: true,
      };
    default:
      return {
        id,
        type: 'rich_text',
        heading: 'بخش متنی جدید',
        body: 'متن اصلی این بخش را اینجا بنویسید...',
        visible: true,
      };
  }
}

export function CmsPageEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { cmsPages, categories, saveCmsPage } = useAdminStore();

  const existing = useMemo(
    () => (id ? cmsPages.find((p) => p.id === id) ?? null : null),
    [cmsPages, id]
  );

  const [title, setTitle] = useState(existing?.title ?? '');
  const [slug, setSlug] = useState(existing?.slug ?? '/landing/new-page');
  const [template, setTemplate] = useState<CmsPageItem['template']>(
    existing?.template ?? 'home_landing'
  );
  const [status, setStatus] = useState<CmsPublishStatus>(existing?.status ?? 'draft');
  const [publishDateJalali, setPublishDateJalali] = useState(
    existing?.publishDateJalali ?? CURRENT_JALALI_TODAY
  );
  const [summary, setSummary] = useState(existing?.summary ?? '');
  const [featuredImageUrl, setFeaturedImageUrl] = useState(
    existing?.featuredImageUrl ?? PRODUCT_IMAGES.rainbow
  );
  const [seoTitle, setSeoTitle] = useState(existing?.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(existing?.seoDescription ?? '');
  const [canonicalUrl, setCanonicalUrl] = useState(existing?.canonicalUrl ?? '');
  const [ogTitle, setOgTitle] = useState(existing?.ogTitle ?? '');
  const [noIndex, setNoIndex] = useState(Boolean(existing?.noIndex));

  const [blocks, setBlocks] = useState<CmsPageBlock[]>(
    existing?.blocks && existing.blocks.length > 0
      ? existing.blocks
      : [createDefaultBlock('hero'), createDefaultBlock('rich_text')]
  );

  // Media picker target: either 'featured' or blockId
  const [mediaTarget, setMediaTarget] = useState<string | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  const addBlock = (type: CmsPageBlockType) => {
    setBlocks((prev) => [...prev, createDefaultBlock(type)]);
  };

  const updateBlock = (blockId: string, patch: Partial<CmsPageBlock>) => {
    setBlocks((prev) => prev.map((b) => (b.id === blockId ? { ...b, ...patch } : b)));
  };

  const moveBlock = (index: number, direction: 'up' | 'down') => {
    setBlocks((prev) => {
      const targetIdx = direction === 'up' ? index - 1 : index + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIdx];
      copy[targetIdx] = temp;
      return copy;
    });
  };

  const duplicateBlock = (index: number) => {
    setBlocks((prev) => {
      const orig = prev[index];
      const clone: CmsPageBlock = {
        ...orig,
        id: `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        heading: `${orig.heading} (کپی)`,
      };
      const copy = [...prev];
      copy.splice(index + 1, 0, clone);
      return copy;
    });
  };

  const removeBlock = (blockId: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== blockId));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormErr('عنوان صفحه الزامی است.');
      return;
    }
    if (!slug.trim()) {
      setFormErr('نشانی مسیر (Slug) الزامی است.');
      return;
    }
    setFormErr(null);
    saveCmsPage({
      id: existing?.id,
      title: title.trim(),
      slug: slug.startsWith('/') ? slug.trim() : `/${slug.trim()}`,
      template,
      status,
      publishDateJalali,
      summary: summary.trim(),
      featuredImageUrl,
      seoTitle: seoTitle.trim() || title.trim(),
      seoDescription: seoDescription.trim(),
      canonicalUrl: canonicalUrl.trim() || undefined,
      ogTitle: ogTitle.trim() || undefined,
      noIndex,
      sectionsCount: blocks.length,
      blocks,
    });
    navigate('/cms');
  };

  const blockMetaByType = useMemo(
    () => new Map(BLOCK_TYPE_CATALOG.map((b) => [b.type, b])),
    []
  );

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <PageHeader
        title={existing ? `ویرایشگر صفحه: ${existing.title}` : 'ایجاد صفحه جدید با صفحه‌ساز بلوکی'}
        subtitle="چیدمان اختصاصی بلوک‌های صفحه، تصویر شاخص، زمان‌بندی انتشار و تنظیمات پیشرفته سئو (ویژه مدیریت محتوا — بدون نمایش ویترین عمومی)."
        meta={`${formatPersianNumber(blocks.length)} بلوک در چیدمان`}
        backTo="/cms"
        backLabel="بازگشت به فهرست صفحات"
        actions={
          <Button variant="primary" size="sm" type="submit" icon={<Save className="w-4 h-4" />}>
            ذخیره و انتشار تغییرات
          </Button>
        }
      />

      {formErr && (
        <div className="rounded-2xl bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] px-4 py-3 text-[13px] text-[var(--tadbir-error-fg)]">
          {formErr}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* MAIN COLUMN: Page Core + Dedicated Block Builder */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Core Details */}
          <section className="woodsy-card p-5 space-y-4">
            <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)] pb-3 border-b border-[var(--tadbir-border-subtle)]">
              مشخصات پایه و مسیر صفحه
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="عنوان صفحه" required>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: راهنمای انتخاب اسباب‌بازی مونته‌سوری"
                />
              </Field>
              <Field label="نشانی مسیر (URL Slug)" required>
                <Input
                  dir="ltr"
                  className="text-left font-mono"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="/guides/montessori"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="قالب ساختاری صفحه">
                <CustomSelect
                  value={template}
                  onChange={(v) => setTemplate(v as CmsPageItem['template'])}
                  options={[
                    { value: 'home_landing', label: 'لندینگ و کمپین تبلیغاتی' },
                    { value: 'editorial_guide', label: 'صفحه راهنما و محتوای آموزشی' },
                    { value: 'wholesale_info', label: 'اطلاع‌رسانی فروش عمده و همکاران' },
                    { value: 'legal_policy', label: 'قوانین، گارانتی و سیاست‌ها' },
                  ]}
                />
              </Field>
              <Field label="خلاصه داخلی صفحه (برای تیم محتوا)">
                <Input
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="هدف این صفحه و ساختار کلی آن..."
                />
              </Field>
            </div>
          </section>

          {/* Block Palette */}
          <section className="woodsy-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--tadbir-border-subtle)]">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                  ویرایشگر بلوکی اختصاصی صفحه (Block Builder)
                </h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  بلوک‌های مورد نظر را اضافه کنید و ترتیب آن‌ها را با دکمه‌های بالا/پایین تغییر دهید.
                </p>
              </div>
              <span className="text-[12px] font-medium text-[var(--tadbir-primary-text)] tabular-nums">
                {formatPersianNumber(blocks.filter((b) => b.visible).length)} بلوک فعال
              </span>
            </div>

            {/* Add Block Toolbar */}
            <div className="flex flex-wrap gap-2">
              {BLOCK_TYPE_CATALOG.map((bt) => (
                <button
                  key={bt.type}
                  type="button"
                  onClick={() => addBlock(bt.type)}
                  className="h-9 px-3 rounded-xl bg-[var(--tadbir-glass-subtle)] hover:bg-[#E9EFFA] border border-[#DCE3F1] text-[12.5px] font-medium text-[var(--tadbir-text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                  {bt.icon}
                  <span>{bt.label}</span>
                </button>
              ))}
            </div>

            {/* Block Stack */}
            <div className="space-y-3.5 pt-2">
              {blocks.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-[#D8E0EE] p-8 text-center text-[13px] text-[var(--tadbir-text-muted)]">
                  هنوز بلوکی به این صفحه اضافه نشده است. از دکمه‌های بالا یک بلوک اضافه کنید.
                </div>
              ) : (
                blocks.map((blk, idx) => {
                  const meta = blockMetaByType.get(blk.type);
                  return (
                    <div
                      key={blk.id}
                      className={`rounded-2xl border transition-all ${
                        blk.visible
                          ? 'border-[var(--tadbir-control-border)] bg-[var(--tadbir-surface)]'
                          : 'border-[var(--tadbir-border-subtle)] bg-[#F8F9FC] opacity-70'
                      }`}
                    >
                      {/* Block Header Bar */}
                      <div className="px-4 py-3 border-b border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] rounded-t-2xl flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-[var(--tadbir-glass-subtle)] text-[var(--tadbir-primary-text)] text-[11.5px] font-bold flex items-center justify-center tabular-nums shrink-0">
                            {formatPersianNumber(idx + 1)}
                          </span>
                          <span className="text-[var(--tadbir-primary-text)] shrink-0">{meta?.icon}</span>
                          <span className="text-[13px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                            {meta?.label ?? blk.type}
                          </span>
                          {!blk.visible && (
                            <span className="text-[11px] text-[var(--tadbir-text-muted)]">(مخفی در خروجی)</span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            title="جابه‌جایی به بالا"
                            onClick={() => moveBlock(idx, 'up')}
                            className="p-1.5 rounded-lg text-[var(--tadbir-text-secondary)] hover:bg-[#EAEFF8] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === blocks.length - 1}
                            title="جابه‌جایی به پایین"
                            onClick={() => moveBlock(idx, 'down')}
                            className="p-1.5 rounded-lg text-[var(--tadbir-text-secondary)] hover:bg-[#EAEFF8] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="تکثیر بلوک"
                            onClick={() => duplicateBlock(idx)}
                            className="p-1.5 rounded-lg text-[var(--tadbir-text-secondary)] hover:bg-[#EAEFF8] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title={blk.visible ? 'مخفی کردن بلوک' : 'نمایش بلوک'}
                            onClick={() => updateBlock(blk.id, { visible: !blk.visible })}
                            className="p-1.5 rounded-lg text-[var(--tadbir-text-secondary)] hover:bg-[#EAEFF8] cursor-pointer"
                          >
                            {blk.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            title="حذف بلوک"
                            onClick={() => removeBlock(blk.id)}
                            className="p-1.5 rounded-lg text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Block Body Fields */}
                      <div className="p-4 space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <Field label="تیتر / عنوان بلوک">
                            <Input
                              value={blk.heading}
                              onChange={(e) => updateBlock(blk.id, { heading: e.target.value })}
                            />
                          </Field>
                          {(blk.type === 'hero' ||
                            blk.type === 'product_showcase' ||
                            blk.type === 'cta') && (
                            <Field label="زیرعنوان">
                              <Input
                                value={blk.subheading ?? ''}
                                onChange={(e) =>
                                  updateBlock(blk.id, { subheading: e.target.value })
                                }
                              />
                            </Field>
                          )}
                          {blk.type === 'product_showcase' && (
                            <Field label="دسته‌بندی متصل محصولات">
                              <CustomSelect
                                value={blk.categorySlug ?? categories[0]?.slug ?? ''}
                                onChange={(v) => updateBlock(blk.id, { categorySlug: v })}
                                options={categories.map((c) => ({
                                  value: c.slug,
                                  label: c.name,
                                }))}
                              />
                            </Field>
                          )}
                        </div>

                        {(blk.type === 'rich_text' ||
                          blk.type === 'faq' ||
                          blk.type === 'notice') && (
                          <Field label="متن محتوای بلوک">
                            <Textarea
                              rows={3}
                              value={blk.body ?? ''}
                              onChange={(e) => updateBlock(blk.id, { body: e.target.value })}
                            />
                          </Field>
                        )}

                        {(blk.type === 'hero' || blk.type === 'cta') && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <Field label="متن دکمه (CTA)">
                              <Input
                                value={blk.ctaLabel ?? ''}
                                onChange={(e) =>
                                  updateBlock(blk.id, { ctaLabel: e.target.value })
                                }
                              />
                            </Field>
                            <Field label="نشانی لینک دکمه">
                              <Input
                                dir="ltr"
                                className="text-left font-mono"
                                value={blk.ctaUrl ?? ''}
                                onChange={(e) => updateBlock(blk.id, { ctaUrl: e.target.value })}
                              />
                            </Field>
                          </div>
                        )}

                        {(blk.type === 'hero' || blk.type === 'gallery') && (
                          <div className="flex items-center gap-3.5 p-3 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
                            <ProgressiveImage
                              src={blk.imageUrl}
                              alt={blk.heading}
                              containerClassName="w-20 h-14 rounded-lg border border-[var(--tadbir-control-border)] shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[12px] font-medium text-[var(--tadbir-text-primary)]">تصویر بلوک</p>
                              <p className="text-[11px] text-[var(--tadbir-text-muted)] font-mono truncate" dir="ltr">
                                {blk.imageUrl || 'انتخاب نشده'}
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              icon={<ImageIcon className="w-3.5 h-3.5" />}
                              onClick={() => setMediaTarget(blk.id)}
                            >
                              انتخاب تصویر
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* SIDEBAR COLUMN: Publish, Featured Image & Advanced SEO */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
          {/* Publish Settings */}
          <section className="woodsy-card p-5 space-y-4">
            <h2 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              <span>تنظیمات انتشار و زمان‌بندی</span>
            </h2>

            <Field label="وضعیت انتشار">
              <CustomSelect
                value={status}
                onChange={(v) => setStatus(v as CmsPublishStatus)}
                options={[
                  { value: 'published', label: 'منتشرشده در سایت' },
                  { value: 'scheduled', label: 'زمان‌بندی‌شده برای انتشار' },
                  { value: 'draft', label: 'پیش‌نویس داخلی' },
                ]}
              />
            </Field>

            <Field label="تاریخ انتشار / زمان‌بندی (شمسی)">
              <JalaliDatePicker
                value={publishDateJalali}
                onChange={setPublishDateJalali}
              />
            </Field>
          </section>

          {/* Featured Image */}
          <section className="woodsy-card p-5 space-y-3.5">
            <h2 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              <span>تصویر شاخص صفحه (Featured Image)</span>
            </h2>

            <div className="rounded-2xl overflow-hidden border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] aspect-[16/10]">
              <ProgressiveImage
                src={featuredImageUrl}
                alt={title || 'تصویر شاخص صفحه'}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="flex-1"
                icon={<ImageIcon className="w-3.5 h-3.5" />}
                onClick={() => setMediaTarget('featured')}
              >
                انتخاب از کتابخانه رسانه
              </Button>
              {featuredImageUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFeaturedImageUrl('')}
                >
                  حذف
                </Button>
              )}
            </div>
          </section>

          {/* Advanced SEO Settings + Live Google SERP Preview */}
          <section className="woodsy-card p-5 space-y-4">
            <h2 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)] pb-2.5 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
              <Search className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              <span>تنظیمات پیشرفته سئو (SEO)</span>
            </h2>

            {/* Live Google SERP Preview */}
            <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[#E4E9F2] space-y-1">
              <p className="text-[11px] text-[var(--tadbir-success-fg)] font-mono truncate" dir="ltr">
                https://woodsytoys.ir{slug.startsWith('/') ? slug : `/${slug}`}
              </p>
              <p className="text-[14px] font-semibold text-[#1A4B9C] leading-snug line-clamp-1">
                {seoTitle || title || 'عنوان سئو صفحه در نتایج جستجو'}
              </p>
              <p className="text-[12px] text-[var(--tadbir-text-secondary)] leading-relaxed line-clamp-2">
                {seoDescription ||
                  summary ||
                  'توضیحات متا (Meta Description) برای افزایش نرخ کلیک کاربران در نتایج گوگل...'}
              </p>
            </div>

            <Field
              label={`عنوان سئو (Meta Title — ${formatPersianNumber(
                (seoTitle || title).length
              )} از ۶۰ کاراکتر)`}
            >
              <Input
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="عنوان بهینه‌شده برای گوگل..."
              />
            </Field>

            <Field
              label={`توضیحات متا (${formatPersianNumber(
                seoDescription.length
              )} از ۱۶۰ کاراکتر)`}
            >
              <Textarea
                rows={3}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="خلاصه جذاب صفحه برای نمایش در نتایج موتور جستجو..."
              />
            </Field>

            <Field label="عنوان اشتراک‌گذاری شبکه‌های اجتماعی (OG Title)">
              <Input
                value={ogTitle}
                onChange={(e) => setOgTitle(e.target.value)}
                placeholder="اختیاری (در صورت خالی بودن از عنوان سئو استفاده می‌شود)"
              />
            </Field>

            <Field label="نشانی کانونیکال (Canonical URL)">
              <Input
                dir="ltr"
                className="text-left font-mono text-[12px]"
                value={canonicalUrl}
                onChange={(e) => setCanonicalUrl(e.target.value)}
                placeholder="https://woodsytoys.ir/..."
              />
            </Field>

            <Checkbox
              checked={noIndex}
              onChange={setNoIndex}
              label="عدم ایندکس در موتورهای جستجو (noindex / nofollow)"
            />
          </section>
        </aside>
      </div>

      <MediaPickerModal
        open={Boolean(mediaTarget)}
        onClose={() => setMediaTarget(null)}
        title="انتخاب تصویر برای صفحه CMS"
        onSelect={(asset) => {
          if (mediaTarget === 'featured') {
            setFeaturedImageUrl(asset.url);
          } else if (mediaTarget) {
            updateBlock(mediaTarget, { imageUrl: asset.url });
          }
          setMediaTarget(null);
        }}
      />
    </form>
  );
}
