import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarRange,
  Edit3,
  FileText,
  Image as ImageIcon,
  Menu as MenuIcon,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { FieldLabel, TextArea, TextInput } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Modal } from '../../components/ui/Modal';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import {
  CmsSectionSkeleton,
  ContentLoadingOverlay,
  EmptyState,
  StatusText,
} from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { MediaPickerModal } from '../media/MediaPickerModal';
import { formatPersianNumber } from '../../domain/formatters';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import type {
  CmsArticle,
  CmsBannerSlot,
  CmsMenuItem,
  CmsPageItem,
  CmsPublishStatus,
} from '../../domain/types';
import { useAdminStore } from '../../services/store';

export type CmsTabId = 'pages' | 'banners' | 'menus' | 'articles';

const STATUS_META: Record<CmsPublishStatus, { label: string; tone: 'success' | 'neutral' | 'info' }> = {
  published: { label: 'منتشرشده', tone: 'success' },
  draft: { label: 'پیش‌نویس', tone: 'neutral' },
  scheduled: { label: 'زمان‌بندی‌شده', tone: 'info' },
};

const TEMPLATE_LABELS: Record<CmsPageItem['template'], string> = {
  home_landing: 'لندینگ و کمپین',
  editorial_guide: 'صفحه راهنما و آموزشی',
  legal_policy: 'قوانین و سیاست‌ها',
  wholesale_info: 'اطلاع‌رسانی عمده‌فروشی',
};

const PLACEMENT_LABELS: Record<CmsBannerSlot['placement'], string> = {
  hero_slider: 'اسلایدر اصلی بالای سایت',
  mid_promo: 'بنر میانی معرفی طرح‌ها',
  announcement_bar: 'نوار اطلاع‌رسانی بالای هدر',
};

const MENU_LOCATION_LABELS: Record<CmsMenuItem['location'], string> = {
  header: 'منوی اصلی هدر سایت',
  footer_quick: 'فوتر — دسترسی سریع',
  footer_support: 'فوتر — پشتیبانی و قوانین',
};

export function CmsManagementPage({ defaultTab = 'pages' }: { defaultTab?: CmsTabId }) {
  const navigate = useNavigate();
  const {
    cmsPages,
    cmsBanners,
    cmsMenus,
    cmsArticles,
    permissions,
    deleteCmsPage,
    saveCmsBanner,
    toggleCmsBanner,
    reorderCmsBanner,
    deleteCmsBanner,
    saveCmsMenuItem,
    toggleCmsMenuItem,
    deleteCmsMenuItem,
    saveCmsArticle,
    deleteCmsArticle,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<CmsTabId>(defaultTab);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Media Picker shared state
  const [mediaTarget, setMediaTarget] = useState<'banner' | 'article' | null>(null);

  // Banner Modal State
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [bannerDraft, setBannerDraft] = useState<Partial<CmsBannerSlot>>({});

  // Menu Modal State
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [menuDraft, setMenuDraft] = useState<Partial<CmsMenuItem>>({});

  // Article Modal State
  const [articleModalOpen, setArticleModalOpen] = useState(false);
  const [articleDraft, setArticleDraft] = useState<Partial<CmsArticle> & { tagsText?: string }>({});

  // Delete confirmation
  const [deleteConfirm, setDeleteConfirm] = useState<{
    kind: 'page' | 'banner' | 'menu' | 'article';
    id: string;
    title: string;
  } | null>(null);

  const canManage = Boolean(permissions.canManageCms);

  const triggerSync = () => {
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 420);
  };

  const filteredPages = useMemo(
    () => (statusFilter === 'all' ? cmsPages : cmsPages.filter((p) => p.status === statusFilter)),
    [cmsPages, statusFilter]
  );

  const filteredArticles = useMemo(
    () =>
      statusFilter === 'all'
        ? cmsArticles
        : cmsArticles.filter((a) => a.status === statusFilter),
    [cmsArticles, statusFilter]
  );

  const menusByLocation = useMemo(() => {
    const groups: Record<CmsMenuItem['location'], CmsMenuItem[]> = {
      header: [],
      footer_quick: [],
      footer_support: [],
    };
    for (const item of cmsMenus) {
      groups[item.location].push(item);
    }
    for (const key of Object.keys(groups) as Array<CmsMenuItem['location']>) {
      groups[key].sort((a, b) => a.sortOrder - b.sortOrder);
    }
    return groups;
  }, [cmsMenus]);

  const openPageEditor = (page?: CmsPageItem) => {
    if (page) {
      navigate(`/cms/pages/${page.id}/edit`);
    } else {
      navigate('/cms/pages/new');
    }
  };

  const openBannerEditor = (banner?: CmsBannerSlot) => {
    setBannerDraft(
      banner
        ? { ...banner }
        : {
            title: '',
            subtitle: '',
            placement: 'hero_slider',
            imageUrl: cmsBanners[0]?.imageUrl ?? '',
            targetUrl: '/categories/montessori-toys',
            startDateJalali: CURRENT_JALALI_TODAY,
            endDateJalali: '۱۴۰۴/۱۰/۳۰',
            sortOrder: cmsBanners.length + 1,
            active: true,
          }
    );
    setBannerModalOpen(true);
  };

  const handleSaveBanner = () => {
    if (!bannerDraft.title?.trim()) return;
    saveCmsBanner({
      id: bannerDraft.id,
      title: bannerDraft.title.trim(),
      subtitle: bannerDraft.subtitle?.trim() || '',
      placement: bannerDraft.placement ?? 'hero_slider',
      imageUrl: bannerDraft.imageUrl || cmsBanners[0]?.imageUrl || '',
      targetUrl: bannerDraft.targetUrl?.trim() || '/',
      startDateJalali: bannerDraft.startDateJalali || CURRENT_JALALI_TODAY,
      endDateJalali: bannerDraft.endDateJalali || '۱۴۰۴/۱۰/۳۰',
      sortOrder: bannerDraft.sortOrder ?? cmsBanners.length + 1,
      active: bannerDraft.active ?? true,
    });
    setBannerModalOpen(false);
  };

  const openMenuEditor = (item?: CmsMenuItem, defaultLoc: CmsMenuItem['location'] = 'header') => {
    setMenuDraft(
      item
        ? { ...item }
        : {
            label: '',
            url: '/',
            location: defaultLoc,
            sortOrder: cmsMenus.filter((m) => m.location === defaultLoc).length + 1,
            openInNewTab: false,
            active: true,
          }
    );
    setMenuModalOpen(true);
  };

  const handleSaveMenu = () => {
    if (!menuDraft.label?.trim() || !menuDraft.url?.trim()) return;
    saveCmsMenuItem({
      id: menuDraft.id,
      label: menuDraft.label.trim(),
      url: menuDraft.url.trim(),
      location: menuDraft.location ?? 'header',
      sortOrder: Number(menuDraft.sortOrder) || 1,
      openInNewTab: Boolean(menuDraft.openInNewTab),
      active: menuDraft.active ?? true,
    });
    setMenuModalOpen(false);
  };

  const openArticleEditor = (article?: CmsArticle) => {
    if (article) {
      navigate(`/cms/articles/${article.id}/edit`);
    } else {
      navigate('/cms/articles/new');
    }
  };

  const handleSaveArticle = () => {
    if (!articleDraft.title?.trim()) return;
    const tags = (articleDraft.tagsText ?? '')
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    saveCmsArticle({
      id: articleDraft.id,
      title: articleDraft.title.trim(),
      slug:
        articleDraft.slug?.trim() ||
        `article-${Date.now().toString(36)}`,
      category: articleDraft.category?.trim() || 'روانشناسی و بازی',
      authorName: articleDraft.authorName?.trim() || 'سعید محمدی',
      coverImageUrl: articleDraft.coverImageUrl || cmsArticles[0]?.coverImageUrl || '',
      excerpt: articleDraft.excerpt?.trim() || '',
      body: articleDraft.body?.trim() || '',
      publishDateJalali: articleDraft.publishDateJalali || CURRENT_JALALI_TODAY,
      status: articleDraft.status ?? 'draft',
      readMinutes: Number(articleDraft.readMinutes) || 4,
      seoTags: tags,
    });
    setArticleModalOpen(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteConfirm) return;
    if (deleteConfirm.kind === 'page') deleteCmsPage(deleteConfirm.id);
    if (deleteConfirm.kind === 'banner') deleteCmsBanner(deleteConfirm.id);
    if (deleteConfirm.kind === 'menu') deleteCmsMenuItem(deleteConfirm.id);
    if (deleteConfirm.kind === 'article') deleteCmsArticle(deleteConfirm.id);
    setDeleteConfirm(null);
  };

  const primaryActionLabel =
    activeTab === 'pages'
      ? 'صفحه جدید'
      : activeTab === 'banners'
        ? 'بنر جدید'
        : activeTab === 'menus'
          ? 'لینک منو جدید'
          : 'مقاله جدید';

  const handlePrimaryAction = () => {
    if (activeTab === 'pages') openPageEditor();
    else if (activeTab === 'banners') openBannerEditor();
    else if (activeTab === 'menus') openMenuEditor();
    else openArticleEditor();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت محتوای سایت (CMS)"
        subtitle="پیکربندی ساختار صفحات، بنرهای تبلیغاتی، منوهای ناوبری و مقالات وبلاگ woodsytoys.ir — ویژه تیم مدیریت محتوا (بدون نمایش ویترین فروشگاهی)"
        meta={`${formatPersianNumber(cmsPages.length)} صفحه · ${formatPersianNumber(
          cmsBanners.filter((b) => b.active).length
        )} بنر فعال`}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<CalendarRange className="w-4 h-4" />}
              onClick={() => navigate('/cms/content-studio')}
            >
              استودیو و تقویم محتوا
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={refreshing}
              icon={<RefreshCw className="w-4 h-4" />}
              onClick={triggerSync}
            >
              همگام‌سازی با سایت
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!canManage}
              icon={<Plus className="w-4 h-4" />}
              onClick={handlePrimaryAction}
            >
              {primaryActionLabel}
            </Button>
          </>
        }
      />

      {!canManage && (
        <div className="bg-[#FDF8EE] border border-[#EFE0BE] rounded-2xl px-4 py-3 text-[13px] text-[#8E5A0E]">
          دسترسی ویرایش محتوای سایت (CMS) برای نشست فعلی غیرفعال است. برای آزمایش، از بخش «نقش‌ها و دسترسی‌ها» مجوز CMS را فعال کنید.
        </div>
      )}

      {/* Summary KPI strip */}
      <div className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">صفحات و لندینگ‌ها</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] mt-1 tabular-nums">
            {formatPersianNumber(cmsPages.length)} صفحه
          </p>
          <p className="text-[12px] text-[var(--tadbir-success-fg)] mt-0.5 tabular-nums">
            {formatPersianNumber(cmsPages.filter((p) => p.status === 'published').length)} منتشرشده
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">جایگاه‌های بنر و اسلایدر</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] mt-1 tabular-nums">
            {formatPersianNumber(cmsBanners.length)} بنر
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5 tabular-nums">
            {formatPersianNumber(cmsBanners.filter((b) => b.active).length)} فعال در سایت
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">لینک‌های ناوبری</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] mt-1 tabular-nums">
            {formatPersianNumber(cmsMenus.length)} آیتم
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">هدر و دو ستون فوتر</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">مقالات مجله وودزی</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] mt-1 tabular-nums">
            {formatPersianNumber(cmsArticles.length)} مقاله
          </p>
          <p className="text-[12px] text-[var(--tadbir-info-fg)] mt-0.5 tabular-nums">
            {formatPersianNumber(cmsArticles.filter((a) => a.status === 'scheduled').length)} در صف انتشار
          </p>
        </div>
      </div>

      {/* Tabs + optional status filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <AnimatedTabs<CmsTabId>
          layoutId="cms-section-tabs"
          activeId={activeTab}
          onChange={(t) => {
            setActiveTab(t);
            setStatusFilter('all');
          }}
          tabs={[
            {
              id: 'pages',
              label: 'صفحات و لندینگ‌ها',
              count: cmsPages.length,
              icon: <FileText className="w-4 h-4" />,
            },
            {
              id: 'banners',
              label: 'بنرها و اسلایدرها',
              count: cmsBanners.length,
              icon: <ImageIcon className="w-4 h-4" />,
            },
            {
              id: 'menus',
              label: 'منوها و ناوبری',
              count: cmsMenus.length,
              icon: <MenuIcon className="w-4 h-4" />,
            },
            {
              id: 'articles',
              label: 'مقالات وبلاگ',
              count: cmsArticles.length,
              icon: <BookOpen className="w-4 h-4" />,
            },
          ]}
        />

        {(activeTab === 'pages' || activeTab === 'articles') && (
          <CustomSelect
            size="sm"
            value={statusFilter}
            onChange={setStatusFilter}
            ariaLabel="فیلتر وضعیت انتشار"
            className="w-48"
            options={[
              { value: 'all', label: 'همه وضعیت‌ها' },
              { value: 'published', label: 'منتشرشده' },
              { value: 'scheduled', label: 'زمان‌بندی‌شده' },
              { value: 'draft', label: 'پیش‌نویس' },
            ]}
          />
        )}
      </div>

      {refreshing ? (
        <CmsSectionSkeleton />
      ) : (
        <AnimatedTabPanel activeKey={activeTab} className="relative">
          <ContentLoadingOverlay active={refreshing} />

          {/* TAB 1: PAGES & LANDINGS */}
          {activeTab === 'pages' && (
            <div className="woodsy-card overflow-hidden">
              {filteredPages.length === 0 ? (
                <EmptyState
                  title="صفحه‌ای با این وضعیت یافت نشد"
                  description="فیلتر وضعیت را تغییر دهید یا یک صفحه مدیریت‌شده جدید ایجاد کنید."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse min-w-[780px]">
                    <thead>
                      <tr className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-right text-[12px] font-semibold text-[var(--tadbir-text-secondary)]">
                        <th className="py-3 px-5">عنوان و خلاصه محتوا</th>
                        <th className="py-3 px-4">مسیر (Slug)</th>
                        <th className="py-3 px-4">قالب ساختاری</th>
                        <th className="py-3 px-4">بخش‌ها</th>
                        <th className="py-3 px-4">وضعیت انتشار</th>
                        <th className="py-3 px-4">آخرین ویرایش</th>
                        <th className="py-3 px-4 text-left">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                      {filteredPages.map((pg) => {
                        const st = STATUS_META[pg.status];
                        return (
                          <tr key={pg.id} className="hover:bg-[var(--tadbir-glass-subtle)] transition-colors">
                            <td className="py-3.5 px-5 max-w-[320px]">
                              <div className="flex items-center gap-3 min-w-0">
                                {pg.featuredImageUrl && (
                                  <ProgressiveImage
                                    src={pg.featuredImageUrl}
                                    alt={pg.title}
                                    containerClassName="w-11 h-9 rounded-lg border border-[var(--tadbir-border-subtle)] shrink-0"
                                  />
                                )}
                                <div className="min-w-0">
                                  <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                                    {pg.title}
                                  </p>
                                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 line-clamp-1">
                                    {pg.summary || pg.seoTitle}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                dir="ltr"
                                className="inline-block text-[12px] font-mono text-[var(--tadbir-primary-text)] bg-[#F3F6FB] px-2 py-0.5 rounded-lg"
                              >
                                {pg.slug}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-[12.5px] text-[var(--tadbir-text-secondary)]">
                              {TEMPLATE_LABELS[pg.template]}
                            </td>
                            <td className="py-3.5 px-4 text-[13px] text-[var(--tadbir-text-secondary)] tabular-nums">
                              {formatPersianNumber(pg.blocks?.length ?? pg.sectionsCount)} بلوک
                            </td>
                            <td className="py-3.5 px-4">
                              <StatusText tone={st.tone} label={st.label} />
                            </td>
                            <td className="py-3.5 px-4 text-[12px] text-[var(--tadbir-text-muted)]">
                              <span className="block tabular-nums">{pg.updatedAtJalali}</span>
                              <span>{pg.updatedBy}</span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={!canManage}
                                  icon={<Edit3 className="w-3.5 h-3.5" />}
                                  onClick={() => openPageEditor(pg)}
                                >
                                  ویرایش
                                </Button>
                                <button
                                  type="button"
                                  disabled={!canManage}
                                  aria-label={`حذف صفحه ${pg.title}`}
                                  onClick={() =>
                                    setDeleteConfirm({ kind: 'page', id: pg.id, title: pg.title })
                                  }
                                  className="p-2 rounded-lg text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] disabled:opacity-40 cursor-pointer"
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
              )}
            </div>
          )}

          {/* TAB 2: BANNERS & SLIDERS */}
          {activeTab === 'banners' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {cmsBanners.map((banner, idx) => (
                <div
                  key={banner.id}
                  className="woodsy-card p-4 flex flex-col sm:flex-row gap-4 justify-between"
                >
                  <div className="flex gap-3.5 min-w-0 flex-1">
                    <ProgressiveImage
                      src={banner.imageUrl}
                      alt={banner.title}
                      containerClassName="w-28 h-24 rounded-xl border border-[var(--tadbir-border-subtle)] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11.5px] font-medium text-[var(--tadbir-primary-text)]">
                          {PLACEMENT_LABELS[banner.placement]}
                        </span>
                        <span className="text-[var(--tadbir-text-disabled)]">·</span>
                        <span className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                          ترتیب {formatPersianNumber(banner.sortOrder)}
                        </span>
                      </div>
                      <h3 className="text-[14px] font-semibold text-[var(--tadbir-text-primary)] mt-1">
                        {banner.title}
                      </h3>
                      <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5 line-clamp-2 leading-relaxed">
                        {banner.subtitle}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11.5px] text-[var(--tadbir-text-muted)]">
                        <span className="tabular-nums">
                          بازه نمایش: {banner.startDateJalali} تا {banner.endDateJalali}
                        </span>
                        <span dir="ltr" className="font-mono text-[#466099]">
                          {banner.targetUrl}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 pt-3 sm:pt-0 border-t sm:border-t-0 border-[var(--tadbir-border-subtle)] shrink-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] text-[var(--tadbir-text-secondary)]">
                        {banner.active ? 'فعال' : 'غیرفعال'}
                      </span>
                      <ToggleSwitch
                        checked={banner.active}
                        disabled={!canManage}
                        ariaLabel={`تغییر وضعیت نمایش ${banner.title}`}
                        onChange={() => toggleCmsBanner(banner.id)}
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!canManage || idx === 0}
                        title="انتقال به بالا"
                        onClick={() => reorderCmsBanner(banner.id, 'up')}
                        className="p-1.5 rounded-lg text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-glass-subtle)] disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!canManage || idx === cmsBanners.length - 1}
                        title="انتقال به پایین"
                        onClick={() => reorderCmsBanner(banner.id, 'down')}
                        className="p-1.5 rounded-lg text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-glass-subtle)] disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!canManage}
                        title="ویرایش بنر"
                        onClick={() => openBannerEditor(banner)}
                        className="p-1.5 rounded-lg text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-glass-subtle)] disabled:opacity-40 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!canManage}
                        title="حذف بنر"
                        onClick={() =>
                          setDeleteConfirm({ kind: 'banner', id: banner.id, title: banner.title })
                        }
                        className="p-1.5 rounded-lg text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: NAVIGATION MENUS */}
          {activeTab === 'menus' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {(['header', 'footer_quick', 'footer_support'] as const).map((loc) => {
                const items = menusByLocation[loc];
                return (
                  <div key={loc} className="woodsy-card overflow-hidden flex flex-col">
                    <div className="px-4 py-3.5 border-b border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">
                          {MENU_LOCATION_LABELS[loc]}
                        </h3>
                        <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                          {formatPersianNumber(items.length)} لینک ثبت‌شده
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!canManage}
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => openMenuEditor(undefined, loc)}
                      >
                        افزودن
                      </Button>
                    </div>
                    <div className="divide-y divide-[var(--tadbir-border-subtle)] flex-1">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--tadbir-glass-subtle)]"
                        >
                          <div className="min-w-0">
                            <p
                              className={`text-[13px] font-medium truncate ${
                                item.active ? 'text-[var(--tadbir-text-primary)]' : 'text-[var(--tadbir-text-muted)] line-through'
                              }`}
                            >
                              {item.label}
                            </p>
                            <p dir="ltr" className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)] truncate">
                              {item.url}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <ToggleSwitch
                              checked={item.active}
                              disabled={!canManage}
                              ariaLabel={`فعال‌سازی ${item.label}`}
                              onChange={() => toggleCmsMenuItem(item.id)}
                            />
                            <button
                              type="button"
                              disabled={!canManage}
                              onClick={() => openMenuEditor(item)}
                              className="p-1.5 rounded-lg text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-glass-subtle)] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!canManage}
                              onClick={() =>
                                setDeleteConfirm({ kind: 'menu', id: item.id, title: item.label })
                              }
                              className="p-1.5 rounded-lg text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: BLOG ARTICLES */}
          {activeTab === 'articles' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredArticles.map((art) => {
                const st = STATUS_META[art.status];
                return (
                  <div key={art.id} className="woodsy-card p-4 flex flex-col gap-3.5">
                    <div className="flex gap-3.5">
                      <ProgressiveImage
                        src={art.coverImageUrl}
                        alt={art.title}
                        containerClassName="w-28 h-24 rounded-xl border border-[var(--tadbir-border-subtle)] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11.5px] font-medium text-[var(--tadbir-primary-text)]">
                            {art.category}
                          </span>
                          <StatusText tone={st.tone} label={st.label} />
                        </div>
                        <h3 className="text-[14px] font-semibold text-[var(--tadbir-text-primary)] mt-1 leading-snug">
                          {art.title}
                        </h3>
                        <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-1 line-clamp-2 leading-relaxed">
                          {art.excerpt}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--tadbir-text-muted)]">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span>نویسنده: {art.authorName}</span>
                        <span>·</span>
                        <span className="tabular-nums">انتشار: {art.publishDateJalali}</span>
                        <span>·</span>
                        <span className="tabular-nums">
                          {formatPersianNumber(art.readMinutes)} دقیقه مطالعه
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={!canManage}
                          icon={<Edit3 className="w-3.5 h-3.5" />}
                          onClick={() => openArticleEditor(art)}
                        >
                          ویرایش
                        </Button>
                        <button
                          type="button"
                          disabled={!canManage}
                          onClick={() =>
                            setDeleteConfirm({ kind: 'article', id: art.id, title: art.title })
                          }
                          className="p-1.5 rounded-lg text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </AnimatedTabPanel>
      )}

      {/* Pages are edited in dedicated full-page block editor (/cms/pages/:id/edit) */}

      {/* BANNER EDITOR MODAL */}
      <Modal
        open={bannerModalOpen}
        onClose={() => setBannerModalOpen(false)}
        title={bannerDraft.id ? 'ویرایش بنر تبلیغاتی' : 'افزودن بنر جدید به سایت'}
        subtitle="تصویر را از کتابخانه رسانه انتخاب کنید و بازه نمایش شمسی را تعیین نمایید."
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" size="sm" onClick={() => setBannerModalOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveBanner}>
              ذخیره بنر
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
            <ProgressiveImage
              src={bannerDraft.imageUrl}
              alt={bannerDraft.title || 'پیش‌نمایش بنر'}
              containerClassName="w-28 h-20 rounded-xl border border-[var(--tadbir-control-border)] shrink-0"
            />
            <div className="space-y-2">
              <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">تصویر بنر</p>
              <Button
                variant="secondary"
                size="sm"
                icon={<ImageIcon className="w-3.5 h-3.5" />}
                onClick={() => setMediaTarget('banner')}
              >
                انتخاب از کتابخانه تصاویر
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>عنوان اصلی بنر</FieldLabel>
              <TextInput
                value={bannerDraft.title ?? ''}
                onChange={(e) => setBannerDraft((b) => ({ ...b, title: e.target.value }))}
              />
            </div>
            <div>
              <FieldLabel>جایگاه نمایش در سایت</FieldLabel>
              <CustomSelect
                value={bannerDraft.placement ?? 'hero_slider'}
                onChange={(v) =>
                  setBannerDraft((b) => ({ ...b, placement: v as CmsBannerSlot['placement'] }))
                }
                options={[
                  { value: 'hero_slider', label: 'اسلایدر اصلی بالای سایت' },
                  { value: 'mid_promo', label: 'بنر میانی معرفی طرح‌ها' },
                  { value: 'announcement_bar', label: 'نوار اطلاع‌رسانی بالای هدر' },
                ]}
              />
            </div>
          </div>

          <div>
            <FieldLabel>زیرعنوان / متن توضیحی</FieldLabel>
            <TextInput
              value={bannerDraft.subtitle ?? ''}
              onChange={(e) => setBannerDraft((b) => ({ ...b, subtitle: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <FieldLabel>نشانی مقصد (URL)</FieldLabel>
              <TextInput
                dir="ltr"
                value={bannerDraft.targetUrl ?? ''}
                onChange={(e) => setBannerDraft((b) => ({ ...b, targetUrl: e.target.value }))}
              />
            </div>
            <div>
              <FieldLabel>تاریخ شروع نمایش</FieldLabel>
              <JalaliDatePicker
                value={bannerDraft.startDateJalali ?? CURRENT_JALALI_TODAY}
                onChange={(d) => setBannerDraft((b) => ({ ...b, startDateJalali: d }))}
              />
            </div>
            <div>
              <FieldLabel>تاریخ پایان نمایش</FieldLabel>
              <JalaliDatePicker
                value={bannerDraft.endDateJalali ?? '۱۴۰۴/۱۰/۳۰'}
                onChange={(d) => setBannerDraft((b) => ({ ...b, endDateJalali: d }))}
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* MENU EDITOR MODAL */}
      <Modal
        open={menuModalOpen}
        onClose={() => setMenuModalOpen(false)}
        title={menuDraft.id ? 'ویرایش لینک منو' : 'افزودن لینک به ناوبری سایت'}
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" size="sm" onClick={() => setMenuModalOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveMenu}>
              ذخیره لینک
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <FieldLabel required>عنوان نمایشی لینک</FieldLabel>
            <TextInput
              value={menuDraft.label ?? ''}
              onChange={(e) => setMenuDraft((m) => ({ ...m, label: e.target.value }))}
              placeholder="مثلاً: راهنمای خرید مونته‌سوری"
            />
          </div>
          <div>
            <FieldLabel required>نشانی مسیر</FieldLabel>
            <TextInput
              dir="ltr"
              value={menuDraft.url ?? ''}
              onChange={(e) => setMenuDraft((m) => ({ ...m, url: e.target.value }))}
              placeholder="/guides/montessori"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>محل قرارگیری در سایت</FieldLabel>
              <CustomSelect
                value={menuDraft.location ?? 'header'}
                onChange={(v) =>
                  setMenuDraft((m) => ({ ...m, location: v as CmsMenuItem['location'] }))
                }
                options={[
                  { value: 'header', label: 'منوی اصلی هدر سایت' },
                  { value: 'footer_quick', label: 'فوتر — دسترسی سریع' },
                  { value: 'footer_support', label: 'فوتر — پشتیبانی و قوانین' },
                ]}
              />
            </div>
            <div>
              <FieldLabel>ترتیب نمایش</FieldLabel>
              <TextInput
                type="number"
                dir="ltr"
                min={1}
                value={String(menuDraft.sortOrder ?? 1)}
                onChange={(e) =>
                  setMenuDraft((m) => ({ ...m, sortOrder: Number(e.target.value) || 1 }))
                }
              />
            </div>
          </div>
          <Checkbox
            checked={Boolean(menuDraft.openInNewTab)}
            onChange={(checked) => setMenuDraft((m) => ({ ...m, openInNewTab: checked }))}
            label="باز شدن لینک در زبانه جدید مرورگر"
          />
        </div>
      </Modal>

      {/* ARTICLE EDITOR MODAL */}
      <Modal
        open={articleModalOpen}
        onClose={() => setArticleModalOpen(false)}
        title={articleDraft.id ? 'ویرایش مقاله وبلاگ' : 'ثبت مقاله جدید برای مجله وودزی'}
        size="xl"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" size="sm" onClick={() => setArticleModalOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveArticle}>
              ذخیره مقاله
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
            <ProgressiveImage
              src={articleDraft.coverImageUrl}
              alt={articleDraft.title || 'کاور مقاله'}
              containerClassName="w-28 h-20 rounded-xl border border-[var(--tadbir-control-border)] shrink-0"
            />
            <div className="space-y-2">
              <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">تصویر شاخص مقاله</p>
              <Button
                variant="secondary"
                size="sm"
                icon={<ImageIcon className="w-3.5 h-3.5" />}
                onClick={() => setMediaTarget('article')}
              >
                انتخاب تصویر از کتابخانه
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>عنوان مقاله</FieldLabel>
              <TextInput
                value={articleDraft.title ?? ''}
                onChange={(e) => setArticleDraft((a) => ({ ...a, title: e.target.value }))}
              />
            </div>
            <div>
              <FieldLabel>نامک انگلیسی (Slug)</FieldLabel>
              <TextInput
                dir="ltr"
                value={articleDraft.slug ?? ''}
                onChange={(e) => setArticleDraft((a) => ({ ...a, slug: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <FieldLabel>دسته‌بندی موضوعی</FieldLabel>
              <CustomSelect
                value={articleDraft.category ?? 'روانشناسی و بازی'}
                onChange={(v) => setArticleDraft((a) => ({ ...a, category: v }))}
                options={[
                  { value: 'روانشناسی و بازی', label: 'روانشناسی و بازی' },
                  { value: 'نگهداری و ایمنی', label: 'نگهداری و ایمنی' },
                  { value: 'ایده بازی خانگی', label: 'ایده بازی خانگی' },
                  { value: 'اخبار کارگاه وودزی', label: 'اخبار کارگاه وودزی' },
                ]}
              />
            </div>
            <div>
              <FieldLabel>وضعیت انتشار</FieldLabel>
              <CustomSelect
                value={articleDraft.status ?? 'draft'}
                onChange={(v) =>
                  setArticleDraft((a) => ({ ...a, status: v as CmsPublishStatus }))
                }
                options={[
                  { value: 'published', label: 'منتشرشده' },
                  { value: 'scheduled', label: 'زمان‌بندی‌شده' },
                  { value: 'draft', label: 'پیش‌نویس' },
                ]}
              />
            </div>
            <div>
              <FieldLabel>تاریخ انتشار</FieldLabel>
              <JalaliDatePicker
                value={articleDraft.publishDateJalali ?? CURRENT_JALALI_TODAY}
                onChange={(d) => setArticleDraft((a) => ({ ...a, publishDateJalali: d }))}
              />
            </div>
          </div>

          <div>
            <FieldLabel>خلاصه مقاله (Excerpt)</FieldLabel>
            <TextArea
              rows={2}
              value={articleDraft.excerpt ?? ''}
              onChange={(e) => setArticleDraft((a) => ({ ...a, excerpt: e.target.value }))}
            />
          </div>
          <div>
            <FieldLabel>متن مقاله</FieldLabel>
            <TextArea
              rows={4}
              value={articleDraft.body ?? ''}
              onChange={(e) => setArticleDraft((a) => ({ ...a, body: e.target.value }))}
            />
          </div>
          <div>
            <FieldLabel>برچسب‌های سئو (با ویرگول جدا کنید)</FieldLabel>
            <TextInput
              value={articleDraft.tagsText ?? ''}
              onChange={(e) => setArticleDraft((a) => ({ ...a, tagsText: e.target.value }))}
            />
          </div>
        </div>
      </Modal>

      {/* MEDIA PICKER FOR BANNERS & ARTICLES */}
      <MediaPickerModal
        open={mediaTarget !== null}
        onClose={() => setMediaTarget(null)}
        selectedUrl={
          mediaTarget === 'banner' ? bannerDraft.imageUrl : articleDraft.coverImageUrl
        }
        onSelect={(asset) => {
          if (mediaTarget === 'banner') {
            setBannerDraft((b) => ({ ...b, imageUrl: asset.url }));
          } else if (mediaTarget === 'article') {
            setArticleDraft((a) => ({ ...a, coverImageUrl: asset.url }));
          }
        }}
      />

      {/* DELETE CONFIRM MODAL */}
      <Modal
        open={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        title="تأیید حذف آیتم CMS"
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" size="sm" onClick={() => setDeleteConfirm(null)}>
              انصراف
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmDelete}>
              حذف نهایی
            </Button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--tadbir-text-secondary)] leading-relaxed">
          آیا از حذف <strong className="text-[var(--tadbir-text-primary)]">{deleteConfirm?.title}</strong> از مدیریت محتوای سایت اطمینان دارید؟
        </p>
      </Modal>
    </div>
  );
}
