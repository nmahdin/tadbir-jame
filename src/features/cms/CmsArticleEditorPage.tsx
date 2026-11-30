import React, { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Bold,
  BookOpen,
  Clock,
  Eye,
  FileText,
  Globe,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  Package,
  Quote,
  Save,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Field, Input, Textarea } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { MediaPickerModal } from '../media/MediaPickerModal';
import { PRODUCT_IMAGES } from '../../data/mockData';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { estimatePersianReadingStats } from '../../domain/phase8Engines';
import type { CmsPublishStatus } from '../../domain/types';
import { useAdminStore } from '../../services/store';

const ARTICLE_CATEGORIES = [
  'راهنمای خرید والدین',
  'آموزش مونته‌سوری',
  'نگهداری اسباب‌بازی چوبی',
  'اخبار کارگاه وودزی',
  'راهنمای همکاران فروش',
];

function renderArticlePreview(body: string, productMap: Map<string, { name: string; price: number; sku: string; imageUrl: string }>) {
  const lines = body.split('\n');
  return (
    <div className="space-y-3.5 text-[14px] leading-8 text-[#243047]">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} className="h-1" />;

        if (line.startsWith('## ')) {
          return (
            <h2 key={idx} className="text-[18px] font-bold text-[var(--tadbir-text-primary)] pt-2">
              {line.slice(3)}
            </h2>
          );
        }
        if (line.startsWith('### ')) {
          return (
            <h3 key={idx} className="text-[15.5px] font-semibold text-[var(--tadbir-primary-text)] pt-1">
              {line.slice(4)}
            </h3>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote
              key={idx}
              className="border-r-3 border-[var(--tadbir-primary)] bg-[#F5F7FC] rounded-l-xl px-4 py-2.5 text-[13.5px] text-[#33415C]"
            >
              {line.slice(2)}
            </blockquote>
          );
        }
        if (line.startsWith(':::tip ')) {
          return (
            <div
              key={idx}
              className="rounded-xl border border-[#D4E2F7] bg-[#F2F6FD] px-4 py-3 text-[13px] text-[#284070] flex items-start gap-2.5"
            >
              <Sparkles className="w-4 h-4 mt-1 shrink-0 text-[var(--tadbir-primary-text)]" />
              <span>{line.slice(7)}</span>
            </div>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pr-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--tadbir-primary)] mt-3 shrink-0" />
              <span>{line.slice(2)}</span>
            </div>
          );
        }
        if (line.startsWith('[[product:') && line.endsWith(']]')) {
          const sku = line.slice(10, -2).trim();
          const prod = productMap.get(sku);
          if (prod) {
            return (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] p-3 my-2"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ProductThumb src={prod.imageUrl} alt={prod.name} size="md" />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)] truncate">{prod.name}</p>
                    <p className="text-[11.5px] text-[var(--tadbir-text-muted)] font-mono">{prod.sku}</p>
                  </div>
                </div>
                <span className="text-[13px] font-bold text-[var(--tadbir-primary-text)] tabular-nums shrink-0">
                  {formatToman(prod.price)}
                </span>
              </div>
            );
          }
        }
        const imgMatch = line.match(/^!\[(.*?)\]\((.*?)\)$/);
        if (imgMatch) {
          return (
            <figure key={idx} className="my-2">
              <ProgressiveImage
                src={imgMatch[2]}
                alt={imgMatch[1] || 'تصویر مقاله'}
                containerClassName="aspect-[16/9] rounded-xl border border-[var(--tadbir-border-subtle)] max-w-lg"
              />
              {imgMatch[1] && (
                <figcaption className="text-[12px] text-[var(--tadbir-text-muted)] mt-1.5">{imgMatch[1]}</figcaption>
              )}
            </figure>
          );
        }
        return <p key={idx}>{line}</p>;
      })}
    </div>
  );
}

export function CmsArticleEditorPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { cmsArticles, products, staffUsers, saveCmsArticle, pushToast } = useAdminStore();

  const existing = useMemo(
    () => (id ? cmsArticles.find((a) => a.id === id) ?? null : null),
    [cmsArticles, id]
  );

  const [title, setTitle] = useState(existing?.title ?? '');
  const [slug, setSlug] = useState(existing?.slug ?? '/blog/new-article');
  const [category, setCategory] = useState(existing?.category ?? ARTICLE_CATEGORIES[0]);
  const [authorName, setAuthorName] = useState(
    existing?.authorName ?? staffUsers[0]?.fullName ?? 'تحریریه وودزی'
  );
  const [status, setStatus] = useState<CmsPublishStatus>(existing?.status ?? 'draft');
  const [publishDateJalali, setPublishDateJalali] = useState(
    existing?.publishDateJalali ?? CURRENT_JALALI_TODAY
  );
  const [coverImageUrl, setCoverImageUrl] = useState(
    existing?.coverImageUrl ?? PRODUCT_IMAGES.rainbow
  );
  const [excerpt, setExcerpt] = useState(existing?.excerpt ?? '');
  const [body, setBody] = useState(
    existing?.body ??
      '## مقدمه\nانتخاب اسباب‌بازی چوبی مناسب سن کودک تأثیر چشمگیری در پرورش خلاقیت و مهارت‌های حرکتی ظریف دارد.\n\n### نکات کلیدی هنگام انتخاب\n- استفاده از چوب طبیعی راش یا افرا با لبه‌های کاملاً گرد\n- رنگ‌های پایه آب بدون مواد شیمیایی و ایمن برای دهان کودک\n\n:::tip پیشنهاد کارشناسان وودزی: برای کودکان ۱ تا ۳ سال، اسباب‌بازی‌های بازپایان (Open-Ended) مانند رنگین‌کمان چوبی بهترین ماندگاری را دارند.'
  );
  const [seoTagsText, setSeoTagsText] = useState((existing?.seoTags ?? ['مونته‌سوری', 'اسباب‌بازی چوبی']).join('، '));
  const [seoTitle, setSeoTitle] = useState(existing?.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(existing?.seoDescription ?? '');
  const [canonicalUrl, setCanonicalUrl] = useState(existing?.canonicalUrl ?? '');
  const [linkedProductIds, setLinkedProductIds] = useState<string[]>(
    existing?.linkedProductIds ?? []
  );
  const [featured, setFeatured] = useState<boolean>(Boolean(existing?.featured));

  const [editorMode, setEditorMode] = useState<'write' | 'preview' | 'split'>('write');
  const [mediaTarget, setMediaTarget] = useState<'cover' | 'inline' | null>(null);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [errors, setErrors] = useState<{ title?: string; slug?: string }>({});

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const stats = useMemo(() => estimatePersianReadingStats(body), [body]);

  const productBySku = useMemo(() => {
    const map = new Map<string, { name: string; price: number; sku: string; imageUrl: string }>();
    for (const p of products) {
      map.set(p.sku, {
        name: p.name,
        price: p.pricing.retailStandardPrice,
        sku: p.sku,
        imageUrl: p.imageUrl,
      });
    }
    return map;
  }, [products]);

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      setBody((prev) => `${prev}\n${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const selected = body.slice(start, end) || placeholder;
    const next = `${body.slice(0, start)}${before}${selected}${after}${body.slice(end)}`;
    setBody(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + before.length + selected.length + after.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const toggleLinkedProduct = (productId: string) => {
    setLinkedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((item) => item !== productId) : [...prev, productId]
    );
  };

  const handleSave = (overrideStatus?: CmsPublishStatus) => {
    const nextErrors: { title?: string; slug?: string } = {};
    if (!title.trim()) nextErrors.title = 'عنوان مقاله الزامی است.';
    if (!slug.trim()) nextErrors.slug = 'نشانی (Slug) مقاله الزامی است.';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      pushToast({
        tone: 'error',
        title: 'اطلاعات مقاله ناقص است',
        description: 'لطفاً عنوان و نشانی مقاله را تکمیل کنید.',
      });
      return;
    }
    setErrors({});

    const parsedTags = seoTagsText
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const effectiveStatus = overrideStatus ?? status;
    saveCmsArticle({
      id: existing?.id,
      title: title.trim(),
      slug: slug.startsWith('/') ? slug.trim() : `/${slug.trim()}`,
      category,
      authorName,
      coverImageUrl,
      excerpt: excerpt.trim() || body.replace(/[#*_>`:\[\]]/g, '').slice(0, 150).trim(),
      body,
      publishDateJalali,
      status: effectiveStatus,
      readMinutes: stats.readMinutes,
      seoTags: parsedTags,
      seoTitle: seoTitle.trim() || title.trim(),
      seoDescription: seoDescription.trim() || excerpt.trim(),
      canonicalUrl: canonicalUrl.trim() || undefined,
      linkedProductIds,
      featured,
    });

    navigate('/cms');
  };

  const effectiveSeoTitle = seoTitle.trim() || title.trim() || 'عنوان مقاله در نتایج گوگل';
  const effectiveSeoDesc =
    seoDescription.trim() ||
    excerpt.trim() ||
    'توضیحات متا جهت نمایش در نتایج جستجو و افزایش نرخ کلیک مقالات مجله وودزی تویز.';

  return (
    <div className="space-y-6">
      <PageHeader
        title={existing ? `ویرایش مقاله: ${existing.title}` : 'نگارش مقاله جدید مجله'}
        subtitle="ویرایشگر پیشرفته محتوا، اتصال هوشمند به محصولات کاتالوگ، مدیریت تصویر شاخص و تنظیمات کامل سئو."
        meta={
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <FileText className="w-3.5 h-3.5" />
              {formatPersianNumber(stats.wordCount)} واژه
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              زمان مطالعه: {formatPersianNumber(stats.readMinutes)} دقیقه
            </span>
          </span>
        }
        backTo="/cms"
        backLabel="بازگشت به مدیریت محتوا"
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Save className="w-4 h-4" />}
              onClick={() => handleSave('draft')}
            >
              ذخیره پیش‌نویس
            </Button>
            <Button
              variant="primary"
              icon={<BookOpen className="w-4 h-4" />}
              onClick={() => handleSave(status === 'draft' ? 'published' : status)}
            >
              {existing ? 'ذخیره تغییرات مقاله' : 'ثبت و انتشار مقاله'}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Main Editorial Canvas */}
        <div className="xl:col-span-8 space-y-5">
          {/* Core Heading & Excerpt */}
          <div className="woodsy-card p-5 space-y-4">
            <Field label="عنوان مقاله" required error={errors.title}>
              <Input
                value={title}
                hasError={Boolean(errors.title)}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: راهنمای جامع انتخاب اسباب‌بازی مونته‌سوری برای کودکان ۲ تا ۴ سال"
              />
            </Field>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="نشانی اختصاصی (Slug)" required error={errors.slug}>
                <Input
                  dir="ltr"
                  value={slug}
                  hasError={Boolean(errors.slug)}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="/blog/montessori-buying-guide"
                />
              </Field>
              <Field label="چکیده و لید مقاله (Excerpt)">
                <Input
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="خلاصه ۱ تا ۲ خطی که در کارت مقاله نمایش داده می‌شود..."
                />
              </Field>
            </div>
          </div>

          {/* Rich Editor Card */}
          <div className="woodsy-card overflow-hidden">
            {/* Toolbar */}
            <div className="px-4 py-3 bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  title="تیتر سطح ۲"
                  aria-label="درج تیتر سطح ۲"
                  onClick={() => insertSnippet('\n## ', '', 'عنوان بخش جدید')}
                  className="h-8 px-2.5 rounded-lg text-[#3D4960] hover:bg-[#EDF1F8] hover:text-[var(--tadbir-text-primary)] inline-flex items-center gap-1 text-[12px] font-medium transition-colors cursor-pointer"
                >
                  <Heading2 className="w-3.5 h-3.5" />
                  H2
                </button>
                <button
                  type="button"
                  title="تیتر سطح ۳"
                  aria-label="درج تیتر سطح ۳"
                  onClick={() => insertSnippet('\n### ', '', 'زیرعنوان')}
                  className="h-8 px-2.5 rounded-lg text-[#3D4960] hover:bg-[#EDF1F8] hover:text-[var(--tadbir-text-primary)] inline-flex items-center gap-1 text-[12px] font-medium transition-colors cursor-pointer"
                >
                  <Heading3 className="w-3.5 h-3.5" />
                  H3
                </button>
                <span className="w-px h-4 bg-[#DCE2EE] mx-1" />
                <button
                  type="button"
                  title="بولد"
                  aria-label="بولد کردن متن"
                  onClick={() => insertSnippet('**', '**', 'متن برجسته')}
                  className="w-8 h-8 rounded-lg text-[#3D4960] hover:bg-[#EDF1F8] hover:text-[var(--tadbir-text-primary)] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="ایتالیک"
                  aria-label="مورب کردن متن"
                  onClick={() => insertSnippet('*', '*', 'متن تاکیدی')}
                  className="w-8 h-8 rounded-lg text-[#3D4960] hover:bg-[#EDF1F8] hover:text-[var(--tadbir-text-primary)] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="نقل‌قول"
                  aria-label="درج نقل‌قول"
                  onClick={() => insertSnippet('\n> ', '', 'نقل‌قول تخصصی یا نکته آموزشی')}
                  className="w-8 h-8 rounded-lg text-[#3D4960] hover:bg-[#EDF1F8] hover:text-[var(--tadbir-text-primary)] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Quote className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="فهرست بولت"
                  aria-label="درج فهرست"
                  onClick={() => insertSnippet('\n- ', '', 'آیتم اول\n- آیتم دوم')}
                  className="w-8 h-8 rounded-lg text-[#3D4960] hover:bg-[#EDF1F8] hover:text-[var(--tadbir-text-primary)] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <span className="w-px h-4 bg-[#DCE2EE] mx-1" />
                <button
                  type="button"
                  onClick={() => insertSnippet('\n:::tip ', '', 'نکته کاربردی برای والدین و مربیان')}
                  className="h-8 px-2.5 rounded-lg text-[var(--tadbir-primary-text)] bg-[#EEF2FA] hover:bg-[#E2E9F6] inline-flex items-center gap-1 text-[12px] font-medium transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  کادر نکته
                </button>
                <button
                  type="button"
                  onClick={() => setMediaTarget('inline')}
                  className="h-8 px-2.5 rounded-lg text-[#3D4960] hover:bg-[#EDF1F8] inline-flex items-center gap-1 text-[12px] font-medium transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  تصویر
                </button>
                <button
                  type="button"
                  onClick={() => setProductPickerOpen((v) => !v)}
                  className="h-8 px-2.5 rounded-lg text-[#3D4960] hover:bg-[#EDF1F8] inline-flex items-center gap-1 text-[12px] font-medium transition-colors cursor-pointer"
                >
                  <Package className="w-3.5 h-3.5" />
                  کارت محصول
                </button>
              </div>

              <AnimatedTabs
                layoutId="article-editor-mode-tabs"
                size="sm"
                activeId={editorMode}
                onChange={(v) => setEditorMode(v as typeof editorMode)}
                tabs={[
                  { id: 'write', label: 'نگارش' },
                  { id: 'split', label: 'دوتایی' },
                  { id: 'preview', label: 'پیش‌نمایش', icon: <Eye className="w-3.5 h-3.5" /> },
                ]}
              />
            </div>

            {productPickerOpen && (
              <div className="px-4 py-3 bg-[#F6F8FC] border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">
                  درج کارت محصول در متن مقاله:
                </span>
                {products.slice(0, 6).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      insertSnippet(`\n[[product:${p.sku}]]\n`);
                      if (!linkedProductIds.includes(p.id)) {
                        setLinkedProductIds((prev) => [...prev, p.id]);
                      }
                      setProductPickerOpen(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[var(--tadbir-surface)] border border-[var(--tadbir-control-border)] hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] text-[12px] text-[var(--tadbir-text-primary)] transition-colors cursor-pointer"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}

            <div
              className={`grid ${
                editorMode === 'split' ? 'grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-[#E6EAF2]' : 'grid-cols-1'
              }`}
            >
              {(editorMode === 'write' || editorMode === 'split') && (
                <div className="p-4">
                  <textarea
                    ref={textareaRef}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={16}
                    aria-label="متن اصلی مقاله"
                    placeholder="متن مقاله را با ساختار تیتر، فهرست و کارت محصول بنویسید..."
                    className="w-full min-h-[380px] resize-y bg-transparent text-[14px] leading-8 text-[var(--tadbir-text-primary)] placeholder:text-[#96A0B5] focus:outline-none"
                  />
                </div>
              )}

              {(editorMode === 'preview' || editorMode === 'split') && (
                <div className="p-6 bg-[#FCFDFF] min-h-[380px]">
                  <div className="mb-4 pb-3 border-b border-[var(--tadbir-border-subtle)]">
                    <p className="text-[11.5px] font-medium text-[var(--tadbir-primary-text)]">{category}</p>
                    <h1 className="text-[20px] font-bold text-[var(--tadbir-text-primary)] mt-1">
                      {title || 'عنوان پیش‌نمایش مقاله'}
                    </h1>
                    <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
                      نویسنده: {authorName} · {publishDateJalali} · {formatPersianNumber(stats.readMinutes)} دقیقه مطالعه
                    </p>
                  </div>
                  {renderArticlePreview(body, productBySku)}
                </div>
              )}
            </div>
          </div>

          {/* SEO & SERP Preview */}
          <div className="woodsy-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                  تنظیمات سئو و پیش‌نمایش در گوگل (SERP)
                </h2>
              </div>
              <span className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
                طول عنوان: {formatPersianNumber(effectiveSeoTitle.length)} کاراکتر
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="عنوان سئو (Meta Title)">
                <Input
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder="در صورت خالی بودن از عنوان اصلی استفاده می‌شود"
                />
              </Field>
              <Field label="نشانی کانونیکال (Canonical URL)">
                <Input
                  dir="ltr"
                  value={canonicalUrl}
                  onChange={(e) => setCanonicalUrl(e.target.value)}
                  placeholder="https://woodsytoys.ir/blog/..."
                />
              </Field>
            </div>

            <Field label="توضیحات متا (Meta Description)">
              <Textarea
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="توضیح ۱۵۰ تا ۱۶۰ کاراکتری جذاب جهت نمایش در نتایج جستجوی گوگل..."
              />
            </Field>

            <Field
              label="برچسب‌ها و کلمات کلیدی (با کاما یا ویرگول جدا کنید)"
              helperText="برای اتصال به صفحات دسته‌بندی و پیشنهاد مقالات مرتبط استفاده می‌شود."
            >
              <Input
                startIcon={<Tag className="w-4 h-4" />}
                value={seoTagsText}
                onChange={(e) => setSeoTagsText(e.target.value)}
              />
            </Field>

            {/* Google SERP Preview */}
            <div className="rounded-2xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--tadbir-text-secondary)]" dir="ltr">
                <Globe className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                <span>https://woodsytoys.ir{slug.startsWith('/') ? slug : `/${slug}`}</span>
              </div>
              <p className="text-[15.5px] font-semibold text-[#1A4B9C] leading-snug">
                {effectiveSeoTitle}
              </p>
              <p className="text-[12.5px] text-[#4A5568] leading-relaxed line-clamp-2">
                {effectiveSeoDesc}
              </p>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Publishing, Cover Image & Linked Products */}
        <div className="xl:col-span-4 space-y-5">
          {/* Publishing Settings */}
          <div className="woodsy-card p-5 space-y-4">
            <h2 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">وضعیت انتشار و دسته‌بندی</h2>

            <Field label="وضعیت مقاله">
              <CustomSelect
                value={status}
                onChange={(v) => setStatus(v as CmsPublishStatus)}
                ariaLabel="وضعیت مقاله"
                options={[
                  { value: 'published', label: 'منتشرشده در مجله' },
                  { value: 'draft', label: 'پیش‌نویس داخلی' },
                  { value: 'scheduled', label: 'زمان‌بندی‌شده برای انتشار' },
                ]}
              />
            </Field>

            <Field label="دسته‌بندی موضوعی">
              <CustomSelect
                value={category}
                onChange={setCategory}
                ariaLabel="دسته‌بندی موضوعی"
                options={ARTICLE_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </Field>

            <Field label="نویسنده / کارشناس">
              <CustomSelect
                value={authorName}
                onChange={setAuthorName}
                ariaLabel="نویسنده مقاله"
                options={[
                  ...staffUsers.map((s) => ({ value: s.fullName, label: `${s.fullName} (${s.roleTitle})` })),
                  { value: 'تحریریه وودزی', label: 'تحریریه وودزی' },
                ]}
              />
            </Field>

            <Field label="تاریخ انتشار (شمسی)">
              <JalaliDatePicker
                value={publishDateJalali}
                onChange={setPublishDateJalali}
                ariaLabel="تاریخ انتشار مقاله"
              />
            </Field>

            <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">نمایش در مقالات برگزیده</p>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">سنجاق شدن در بالای فهرست مجله</p>
              </div>
              <ToggleSwitch
                checked={featured}
                onChange={setFeatured}
                ariaLabel="نمایش در مقالات برگزیده"
              />
            </div>
          </div>

          {/* Featured Cover Image */}
          <div className="woodsy-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">تصویر شاخص مقاله</h2>
              <Button
                variant="subtle"
                size="sm"
                icon={<ImageIcon className="w-3.5 h-3.5" />}
                onClick={() => setMediaTarget('cover')}
              >
                انتخاب از رسانه
              </Button>
            </div>

            <ProgressiveImage
              src={coverImageUrl}
              alt={title || 'تصویر شاخص مقاله'}
              containerClassName="aspect-[16/10] rounded-2xl border border-[var(--tadbir-border-subtle)]"
            />

            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              نسبت پیشنهادی ۱۶:۹ (حداقل ۱۲۰۰×۶۷۵ پیکسل) برای نمایش شفاف در مجله و اشتراک‌گذاری.
            </p>
          </div>

          {/* Linked Products */}
          <div className="woodsy-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <h2 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">محصولات مرتبط</h2>
              </div>
              <span className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
                {formatPersianNumber(linkedProductIds.length)} کالا
              </span>
            </div>
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">
              کالاهای انتخاب‌شده در باکس پیشنهادی پایان مقاله به خوانندگان نمایش داده می‌شوند.
            </p>

            <div className="space-y-2 max-h-64 overflow-y-auto pl-1">
              {products.map((product) => {
                const checked = linkedProductIds.includes(product.id);
                return (
                  <div
                    key={product.id}
                    className={`flex items-center justify-between gap-2.5 p-2 rounded-xl border transition-colors ${
                      checked
                        ? 'border-[var(--tadbir-primary)]/35 bg-[var(--tadbir-glass-subtle)]'
                        : 'border-[var(--tadbir-border-subtle)] hover:border-[#D5DCE8]'
                    }`}
                  >
                    <Checkbox
                      checked={checked}
                      onChange={() => toggleLinkedProduct(product.id)}
                      label={product.name}
                    />
                    <span className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums shrink-0">
                      {formatToman(product.pricing.retailStandardPrice)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <MediaPickerModal
        open={mediaTarget !== null}
        onClose={() => setMediaTarget(null)}
        title={mediaTarget === 'cover' ? 'انتخاب تصویر شاخص مقاله' : 'درج تصویر در متن مقاله'}
        onSelect={(asset) => {
          if (mediaTarget === 'cover') {
            setCoverImageUrl(asset.url);
          } else if (mediaTarget === 'inline') {
            insertSnippet(`\n![${asset.altText || asset.name}](${asset.url})\n`);
          }
          setMediaTarget(null);
        }}
      />
    </div>
  );
}
