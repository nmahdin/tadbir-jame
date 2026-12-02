import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  FileEdit,
  FileText,
  Globe,
  LayoutTemplate,
  Megaphone,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import type {
  PlatformCmsAudience,
  PlatformCmsContentStatus,
  PlatformCmsContentType,
  PlatformCmsItem,
  PlatformPagesGlobalConfig,
  PlatformSystemPage,
  PlatformSystemPageCategory,
  PlatformSystemPageStatus,
} from '../../core/types';
import { hasVerifiedPermission, toPersianDigits } from '../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { OceanFilterBar } from '../../shared/ocean-ui/OceanFilterBar';
import { OceanTable, type OceanColumn } from '../../shared/ocean-ui/OceanTable';
import { OceanDialog, OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import {
  computePlatformCmsSummary,
  filterPlatformCmsItems,
  filterPlatformSystemPages,
  getCmsAudienceLabel,
  getCmsContentStatusPresentation,
  getCmsContentTypeLabel,
  getSystemPageCategoryLabel,
  getSystemPageStatusPresentation,
  normalizeCmsRoutePath,
  normalizeCmsSlug,
  validatePlatformCmsItemInput,
  validatePlatformSystemPageInput,
} from './platformCmsModel';

type CmsHubTab = 'pages' | 'contents' | 'settings';

export const PlatformCmsHubPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    platformSystemPages,
    platformCmsItems,
    platformPagesConfig,
    togglePlatformSystemPageStatus,
    deletePlatformSystemPage,
    togglePlatformCmsItemStatus,
    deletePlatformCmsItem,
    updatePlatformPagesConfig,
  } = useTadbir();

  const canManage =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.overview.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.messages.manage');

  const [activeTab, setActiveTab] = useState<CmsHubTab>('pages');

  // System Pages Filters
  const [pageQuery, setPageQuery] = useState('');
  const [pageCategory, setPageCategory] = useState<'all' | PlatformSystemPageCategory>('all');
  const [pageStatus, setPageStatus] = useState<'all' | PlatformSystemPageStatus>('all');
  const [deletePageTarget, setDeletePageTarget] = useState<PlatformSystemPage | null>(null);

  // CMS Content Filters
  const [contentQuery, setContentQuery] = useState('');
  const [contentType, setContentType] = useState<'all' | PlatformCmsContentType>('all');
  const [contentStatus, setContentStatus] = useState<'all' | PlatformCmsContentStatus>('all');
  const [contentAudience, setContentAudience] = useState<'all' | PlatformCmsAudience>('all');
  const [deleteContentTarget, setDeleteContentTarget] = useState<PlatformCmsItem | null>(null);

  // Global Page Settings Draft
  const [configDraft, setConfigDraft] = useState<PlatformPagesGlobalConfig>(() => ({
    ...platformPagesConfig,
  }));

  const summary = useMemo(
    () => computePlatformCmsSummary(platformSystemPages, platformCmsItems),
    [platformSystemPages, platformCmsItems]
  );

  const filteredPages = useMemo(
    () =>
      filterPlatformSystemPages(platformSystemPages, {
        query: pageQuery,
        category: pageCategory,
        status: pageStatus,
      }),
    [platformSystemPages, pageQuery, pageCategory, pageStatus]
  );

  const filteredContents = useMemo(
    () =>
      filterPlatformCmsItems(platformCmsItems, {
        query: contentQuery,
        contentType,
        status: contentStatus,
        audience: contentAudience,
      }),
    [platformCmsItems, contentQuery, contentType, contentStatus, contentAudience]
  );

  if (!canManage) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به مدیریت محتوا و صفحات سامانه مجاز نیست"
          permissionKey="platform.overview.view"
        />
      </PageSurface>
    );
  }

  const pageActiveFilters = (pageCategory !== 'all' ? 1 : 0) + (pageStatus !== 'all' ? 1 : 0);
  const contentActiveFilters =
    (contentType !== 'all' ? 1 : 0) +
    (contentStatus !== 'all' ? 1 : 0) +
    (contentAudience !== 'all' ? 1 : 0);

  const pageColumns: OceanColumn<PlatformSystemPage>[] = [
    {
      key: 'title',
      header: 'عنوان و مسیر صفحه',
      render: (row) => (
        <div className="space-y-0.5 min-w-[200px]">
          <p className="font-semibold text-[var(--tadbir-text-primary)]">{row.title}</p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
            <span dir="ltr" className="font-mono text-[var(--tadbir-text-secondary)]">
              {row.routePath}
            </span>
            <span>·</span>
            <span>{row.seoTitle}</span>
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'دسته صفحه',
      render: (row) => (
        <OceanStatusBadge tone="neutral" label={getSystemPageCategoryLabel(row.category)} />
      ),
    },
    {
      key: 'blocks',
      header: 'بخش‌های فعال صفحه',
      render: (row) => {
        const blocks: string[] = [];
        if (row.showAnnouncementBar) blocks.push('بنر اطلاعیه');
        if (row.showPricingWidget) blocks.push('تعرفه‌ها');
        if (row.showFaqSection) blocks.push('پرسش متداول');
        if (row.showSupportCta) blocks.push('تماس پشتیبانی');
        return (
          <span className="text-[12px] text-[var(--tadbir-text-secondary)]">
            {blocks.length > 0 ? blocks.join(' · ') : 'فقط محتوای اصلی'}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'وضعیت انتشار',
      render: (row) => {
        const st = getSystemPageStatusPresentation(row.status);
        return <OceanStatusBadge tone={st.tone} label={st.label} />;
      },
    },
    {
      key: 'updated',
      header: 'آخرین ویرایش',
      render: (row) => (
        <div className="text-[12px] text-[var(--tadbir-text-muted)]">
          <p className="tabular-nums">{row.updatedAtJalali}</p>
          <p className="text-[11px]">{row.updatedBy}</p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'عملیات',
      align: 'end',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <OceanButton
            variant="secondary"
            size="xs"
            icon={<FileEdit className="w-3.5 h-3.5" />}
            onClick={() => navigate(`/platform/cms/pages/${row.id}/edit`)}
          >
            ویرایش صفحه
          </OceanButton>
          <OceanButton
            variant="ghost"
            size="xs"
            onClick={() => togglePlatformSystemPageStatus(row.id)}
          >
            {row.status === 'published' ? 'پیش‌نویس' : 'انتشار'}
          </OceanButton>
          <OceanButton
            variant="ghost"
            size="xs"
            aria-label={`حذف صفحه ${row.title}`}
            onClick={() => setDeletePageTarget(row)}
          >
            <Trash2 className="w-3.5 h-3.5 text-[var(--tadbir-error-fg)]" />
          </OceanButton>
        </div>
      ),
    },
  ];

  const contentColumns: OceanColumn<PlatformCmsItem>[] = [
    {
      key: 'title',
      header: 'عنوان و خلاصه محتوا',
      render: (row) => (
        <div className="space-y-0.5 min-w-[230px]">
          <div className="flex items-center gap-1.5">
            {row.featured && (
              <Star className="w-3.5 h-3.5 text-[var(--tadbir-warning-fg)] fill-current shrink-0" />
            )}
            <p className="font-semibold text-[var(--tadbir-text-primary)]">{row.title}</p>
          </div>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] line-clamp-1">{row.summary}</p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'نوع محتوا',
      render: (row) => (
        <OceanStatusBadge tone="info" label={getCmsContentTypeLabel(row.contentType)} />
      ),
    },
    {
      key: 'audience',
      header: 'مخاطب هدف',
      render: (row) => (
        <span className="text-[12px] text-[var(--tadbir-text-secondary)]">
          {getCmsAudienceLabel(row.audience)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت',
      render: (row) => {
        const st = getCmsContentStatusPresentation(row.status);
        return <OceanStatusBadge tone={st.tone} label={st.label} />;
      },
    },
    {
      key: 'stats',
      header: 'انتشار و بازدید',
      render: (row) => (
        <div className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
          <p>{row.publishedAtJalali}</p>
          <p className="text-[11px] flex items-center gap-1">
            <Eye className="w-3 h-3" />
            <span>{toPersianDigits(row.viewsCount.toLocaleString('en-US'))} بازدید</span>
          </p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'عملیات',
      align: 'end',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <OceanButton
            variant="secondary"
            size="xs"
            icon={<FileEdit className="w-3.5 h-3.5" />}
            onClick={() => navigate(`/platform/cms/contents/${row.id}/edit`)}
          >
            ویرایش
          </OceanButton>
          <OceanButton
            variant="ghost"
            size="xs"
            onClick={() => togglePlatformCmsItemStatus(row.id)}
          >
            {row.status === 'published' ? 'لغو انتشار' : 'انتشار'}
          </OceanButton>
          <OceanButton
            variant="ghost"
            size="xs"
            aria-label={`حذف محتوای ${row.title}`}
            onClick={() => setDeleteContentTarget(row)}
          >
            <Trash2 className="w-3.5 h-3.5 text-[var(--tadbir-error-fg)]" />
          </OceanButton>
        </div>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="کنسول مدیریت پلتفرم · مدیریت محتوا"
        title="مدیریت محتوا و صفحات سامانه"
        subtitle="ویرایش ساختار و سئوی صفحات رسمی سامانه، انتشار راهنماها، پرسش‌های متداول، یادداشت‌های انتشار و تنظیمات سراسری صفحات."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => navigate('/platform/cms/pages/new')}
            >
              صفحه جدید
            </OceanButton>
            <OceanButton
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => navigate('/platform/cms/contents/new')}
            >
              محتوای جدید
            </OceanButton>
          </div>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <OceanWidget className="space-y-2">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>صفحات فعال سامانه</span>
            <LayoutTemplate className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(summary.publishedPages)} از {toPersianDigits(summary.totalPages)} صفحه
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
            {toPersianDigits(summary.draftPages)} صفحه در حالت پیش‌نویس
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-2">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>مطالب و راهنماهای منتشرشده</span>
            <BookOpen className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(summary.publishedContents)} از {toPersianDigits(summary.totalContents)} محتوا
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
            {toPersianDigits(summary.featuredContents)} محتوای برگزیده در مرکز راهنما
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-2">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>بازدید کل پایگاه دانش</span>
            <Eye className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(summary.totalViews.toLocaleString('en-US'))} بازدید
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            مجموع بازدید راهنماها، مقالات و یادداشت‌ها
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-2">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>نوار اطلاعیه سراسری صفحات</span>
            <Megaphone className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <div className="flex items-center gap-2">
            <OceanStatusBadge
              tone={platformPagesConfig.headerAnnouncementEnabled ? 'success' : 'neutral'}
              label={platformPagesConfig.headerAnnouncementEnabled ? 'فعال در صفحات عمومی' : 'غیرفعال'}
            />
          </div>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">
            {platformPagesConfig.headerAnnouncementText}
          </p>
        </OceanWidget>
      </div>

      {/* White-boxed Capsule Tabs */}
      <OceanSegmentedTabs
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as CmsHubTab)}
        ariaLabel="بخش‌های مدیریت محتوا و صفحات سامانه"
        tabs={[
          { id: 'pages', label: 'صفحات سامانه', count: platformSystemPages.length },
          { id: 'contents', label: 'محتوا و راهنماها', count: platformCmsItems.length },
          { id: 'settings', label: 'تنظیمات عمومی صفحات' },
        ]}
      />

      {activeTab === 'pages' && (
        <div className="space-y-4">
          <OceanFilterBar
            searchValue={pageQuery}
            onSearchChange={setPageQuery}
            searchPlaceholder="جستجو در عنوان، مسیر یا عنوان سئوی صفحات سامانه..."
            activeFilterCount={pageActiveFilters}
            onResetFilters={() => {
              setPageCategory('all');
              setPageStatus('all');
            }}
            filterColumns={2}
          >
            <OceanField label="دسته‌بندی صفحه">
              <OceanSelect
                value={pageCategory}
                onChange={(e) =>
                  setPageCategory(e.target.value as 'all' | PlatformSystemPageCategory)
                }
                options={[
                  { value: 'all', label: 'همه دسته‌ها' },
                  { value: 'public', label: 'صفحات عمومی و معرفی' },
                  { value: 'auth', label: 'ورود و ثبت‌نام' },
                  { value: 'help', label: 'مرکز راهنما' },
                  { value: 'legal', label: 'قوانین و حریم خصوصی' },
                  { value: 'status', label: 'وضعیت سرویس و نگهداری' },
                ]}
              />
            </OceanField>
            <OceanField label="وضعیت انتشار">
              <OceanSelect
                value={pageStatus}
                onChange={(e) =>
                  setPageStatus(e.target.value as 'all' | PlatformSystemPageStatus)
                }
                options={[
                  { value: 'all', label: 'همه وضعیت‌ها' },
                  { value: 'published', label: 'منتشرشده' },
                  { value: 'draft', label: 'پیش‌نویس' },
                  { value: 'archived', label: 'بایگانی‌شده' },
                ]}
              />
            </OceanField>
          </OceanFilterBar>

          <OceanTable
            data={filteredPages}
            columns={pageColumns}
            keyExtractor={(row) => row.id}
            onRowClick={(row) => navigate(`/platform/cms/pages/${row.id}/edit`)}
            emptyTitle="صفحه‌ای با این شرایط یافت نشد"
            emptyDescription="فیلترهای جستجو را تغییر دهید یا یک صفحه جدید برای سامانه تعریف کنید."
          />
        </div>
      )}

      {activeTab === 'contents' && (
        <div className="space-y-4">
          <OceanFilterBar
            searchValue={contentQuery}
            onSearchChange={setContentQuery}
            searchPlaceholder="جستجو در عنوان، خلاصه یا نویسنده مطالب و راهنماها..."
            activeFilterCount={contentActiveFilters}
            onResetFilters={() => {
              setContentType('all');
              setContentStatus('all');
              setContentAudience('all');
            }}
            filterColumns={3}
          >
            <OceanField label="نوع محتوا">
              <OceanSelect
                value={contentType}
                onChange={(e) =>
                  setContentType(e.target.value as 'all' | PlatformCmsContentType)
                }
                options={[
                  { value: 'all', label: 'همه نوع‌ها' },
                  { value: 'guide', label: 'راهنمای کاربری' },
                  { value: 'article', label: 'مقاله تخصصی' },
                  { value: 'faq', label: 'پرسش متداول' },
                  { value: 'release_note', label: 'یادداشت انتشار' },
                  { value: 'announcement', label: 'اطلاعیه سامانه' },
                ]}
              />
            </OceanField>
            <OceanField label="وضعیت انتشار">
              <OceanSelect
                value={contentStatus}
                onChange={(e) =>
                  setContentStatus(e.target.value as 'all' | PlatformCmsContentStatus)
                }
                options={[
                  { value: 'all', label: 'همه وضعیت‌ها' },
                  { value: 'published', label: 'منتشرشده' },
                  { value: 'draft', label: 'پیش‌نویس' },
                  { value: 'scheduled', label: 'زمان‌بندی‌شده' },
                ]}
              />
            </OceanField>
            <OceanField label="مخاطب هدف">
              <OceanSelect
                value={contentAudience}
                onChange={(e) =>
                  setContentAudience(e.target.value as 'all' | PlatformCmsAudience)
                }
                options={[
                  { value: 'all', label: 'همه مخاطبان' },
                  { value: 'organizations', label: 'مدیران و اعضای سازمان‌ها' },
                  { value: 'personal', label: 'کاربران حساب شخصی' },
                  { value: 'admins', label: 'مدیران پلتفرم' },
                ]}
              />
            </OceanField>
          </OceanFilterBar>

          <OceanTable
            data={filteredContents}
            columns={contentColumns}
            keyExtractor={(row) => row.id}
            onRowClick={(row) => navigate(`/platform/cms/contents/${row.id}/edit`)}
            emptyTitle="محتوایی مطابق فیلترهای انتخاب‌شده یافت نشد"
            emptyDescription="می‌توانید فیلترها را پاک کنید یا یک راهنما، مقاله یا یادداشت انتشار جدید بنویسید."
          />
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <OceanPanel
              title="هویت بصری و ناوبری صفحات عمومی سامانه"
              subtitle="تنظیمات مشترک هدر، فوتر، شعار معرفی و لینک‌های نمایش‌داده‌شده در صفحات رسمی سامانه."
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <OceanField label="نام نمایشی برند در صفحات عمومی">
                  <OceanInput
                    value={configDraft.brandPrimaryLabel}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({ ...prev, brandPrimaryLabel: e.target.value }))
                    }
                  />
                </OceanField>
                <OceanField label="پسوند پیش‌فرض عنوان سئو">
                  <OceanInput
                    value={configDraft.defaultSeoTitleSuffix}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        defaultSeoTitleSuffix: e.target.value,
                      }))
                    }
                  />
                </OceanField>
                <OceanField label="شعار معرفی سامانه" className="sm:col-span-2">
                  <OceanInput
                    value={configDraft.siteTagline}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({ ...prev, siteTagline: e.target.value }))
                    }
                  />
                </OceanField>
                <OceanField label="توضیحات پیش‌فرض اشتراک‌گذاری و سئو" className="sm:col-span-2">
                  <OceanTextarea
                    rows={3}
                    value={configDraft.defaultOgDescription}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({
                        ...prev,
                        defaultOgDescription: e.target.value,
                      }))
                    }
                  />
                </OceanField>
                <OceanField label="متن کپی‌رایت فوتر">
                  <OceanInput
                    value={configDraft.footerCopyrightText}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({ ...prev, footerCopyrightText: e.target.value }))
                    }
                  />
                </OceanField>
                <OceanField label="مسیر مرکز راهنما و پشتیبانی">
                  <OceanInput
                    dir="ltr"
                    value={configDraft.supportPortalUrl}
                    onChange={(e) =>
                      setConfigDraft((prev) => ({ ...prev, supportPortalUrl: e.target.value }))
                    }
                  />
                </OceanField>
              </div>
            </OceanPanel>

            <OceanPanel
              title="نوار اطلاعیه بالای صفحات و نمایش بخش‌های عمومی"
              subtitle="کنترل دقیق نمایش بنر اطلاعیه و آیتم‌های کلیدی در صفحات ورود، معرفی و مرکز راهنما."
            >
              <div className="space-y-4">
                <ToggleSwitch
                  checked={configDraft.headerAnnouncementEnabled}
                  onChange={(checked) =>
                    setConfigDraft((prev) => ({ ...prev, headerAnnouncementEnabled: checked }))
                  }
                  label="نمایش نوار اطلاعیه در بالای صفحات عمومی سامانه"
                />
                {configDraft.headerAnnouncementEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <OceanField label="متن نوار اطلاعیه" className="sm:col-span-2">
                      <OceanInput
                        value={configDraft.headerAnnouncementText}
                        onChange={(e) =>
                          setConfigDraft((prev) => ({
                            ...prev,
                            headerAnnouncementText: e.target.value,
                          }))
                        }
                      />
                    </OceanField>
                    <OceanField label="مسیر لینک اطلاعیه">
                      <OceanInput
                        dir="ltr"
                        value={configDraft.headerAnnouncementLink}
                        onChange={(e) =>
                          setConfigDraft((prev) => ({
                            ...prev,
                            headerAnnouncementLink: e.target.value,
                          }))
                        }
                      />
                    </OceanField>
                  </div>
                )}

                <div className="border-t border-[var(--tadbir-border-subtle)] pt-4 space-y-3">
                  <ToggleSwitch
                    checked={configDraft.showPricingInPublicNav}
                    onChange={(checked) =>
                      setConfigDraft((prev) => ({ ...prev, showPricingInPublicNav: checked }))
                    }
                    label="نمایش لینک صفحه تعرفه‌ها در منوی عمومی سامانه"
                  />
                  <ToggleSwitch
                    checked={configDraft.showPublicStatusLink}
                    onChange={(checked) =>
                      setConfigDraft((prev) => ({ ...prev, showPublicStatusLink: checked }))
                    }
                    label="نمایش لینک صفحه وضعیت سرویس‌ها در فوتر سامانه"
                  />
                  <ToggleSwitch
                    checked={configDraft.enableHelpCenterSearch}
                    onChange={(checked) =>
                      setConfigDraft((prev) => ({ ...prev, enableHelpCenterSearch: checked }))
                    }
                    label="فعال‌سازی جستجوی زنده در مرکز راهنما و پرسش‌های متداول"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--tadbir-border-subtle)]">
                  <OceanButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfigDraft({ ...platformPagesConfig })}
                  >
                    بازگردانی
                  </OceanButton>
                  <OceanButton
                    variant="primary"
                    size="sm"
                    icon={<Save className="w-4 h-4" />}
                    onClick={() => updatePlatformPagesConfig(configDraft)}
                  >
                    ذخیره تنظیمات صفحات
                  </OceanButton>
                </div>
              </div>
            </OceanPanel>
          </div>

          <div className="space-y-4">
            <OceanPanel
              title="پیش‌نمایش نوار و سئوی صفحات"
              subtitle="تصویر لحظه‌ای از نحوه نمایش هدر عمومی و نتیجه جستجو"
            >
              <div className="space-y-4">
                {configDraft.headerAnnouncementEnabled && (
                  <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] px-3 py-2.5 text-[12px] text-[var(--tadbir-text-primary)] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0" />
                    <span className="leading-relaxed">{configDraft.headerAnnouncementText}</span>
                  </div>
                )}

                <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/50 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--tadbir-text-muted)]">
                    <Globe className="w-3.5 h-3.5" />
                    <span dir="ltr">oceanhub.ir</span>
                  </div>
                  <p className="text-[14px] font-bold text-[var(--tadbir-primary-text)] leading-snug">
                    {configDraft.brandPrimaryLabel}
                    {configDraft.defaultSeoTitleSuffix}
                  </p>
                  <p className="text-[12px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                    {configDraft.defaultOgDescription}
                  </p>
                </div>

                <div className="text-[11.5px] text-[var(--tadbir-text-muted)] pt-2 border-t border-[var(--tadbir-border-subtle)]">
                  {configDraft.footerCopyrightText}
                </div>
              </div>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* Lightweight Delete Confirmation Modals */}
      <OceanDialog
        open={Boolean(deletePageTarget)}
        onClose={() => setDeletePageTarget(null)}
        title="حذف صفحه سامانه"
        description="این عملیات صفحه انتخاب‌شده را از فهرست صفحات مدیریت‌شده حذف می‌کند."
        footer={
          <>
            <OceanButton variant="secondary" size="sm" onClick={() => setDeletePageTarget(null)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="danger"
              size="sm"
              onClick={() => {
                if (deletePageTarget) {
                  deletePlatformSystemPage(deletePageTarget.id);
                  setDeletePageTarget(null);
                }
              }}
            >
              تأیید و حذف صفحه
            </OceanButton>
          </>
        }
      >
        <p className="text-[13px] text-[var(--tadbir-text-secondary)] leading-relaxed">
          آیا از حذف صفحه «<strong>{deletePageTarget?.title}</strong>» با مسیر{' '}
          <span dir="ltr" className="font-mono">
            {deletePageTarget?.routePath}
          </span>{' '}
          اطمینان دارید؟
        </p>
      </OceanDialog>

      <OceanDialog
        open={Boolean(deleteContentTarget)}
        onClose={() => setDeleteContentTarget(null)}
        title="حذف محتوای سامانه"
        description="محتوای حذف‌شده دیگر در مرکز راهنما و صفحات سامانه نمایش داده نمی‌شود."
        footer={
          <>
            <OceanButton variant="secondary" size="sm" onClick={() => setDeleteContentTarget(null)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="danger"
              size="sm"
              onClick={() => {
                if (deleteContentTarget) {
                  deletePlatformCmsItem(deleteContentTarget.id);
                  setDeleteContentTarget(null);
                }
              }}
            >
              تأیید و حذف محتوا
            </OceanButton>
          </>
        }
      >
        <p className="text-[13px] text-[var(--tadbir-text-secondary)] leading-relaxed">
          آیا از حذف «<strong>{deleteContentTarget?.title}</strong>» اطمینان دارید؟
        </p>
      </OceanDialog>
    </PageSurface>
  );
};

/**
 * Dedicated Full-Page Editor for Platform System Pages (Create & Edit).
 */
export const PlatformCmsPageEditorPage: React.FC<{ mode: 'create' | 'edit' }> = ({ mode }) => {
  const { pageId } = useParams<{ pageId: string }>();
  const navigate = useNavigate();
  const {
    user,
    platformSystemPages,
    platformPagesConfig,
    createPlatformSystemPage,
    updatePlatformSystemPage,
  } = useTadbir();

  const canManage =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.overview.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.messages.manage');

  const existing = useMemo(
    () => (mode === 'edit' ? platformSystemPages.find((p) => p.id === pageId) : undefined),
    [mode, pageId, platformSystemPages]
  );

  const [title, setTitle] = useState(existing?.title ?? '');
  const [slug, setSlug] = useState(existing?.slug ?? '');
  const [routePath, setRoutePath] = useState(existing?.routePath ?? '/');
  const [category, setCategory] = useState<PlatformSystemPageCategory>(
    existing?.category ?? 'public'
  );
  const [status, setStatus] = useState<PlatformSystemPageStatus>(existing?.status ?? 'draft');
  const [seoTitle, setSeoTitle] = useState(existing?.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(existing?.seoDescription ?? '');
  const [heroHeadline, setHeroHeadline] = useState(existing?.heroHeadline ?? '');
  const [heroSubheadline, setHeroSubheadline] = useState(existing?.heroSubheadline ?? '');
  const [bodyContent, setBodyContent] = useState(existing?.bodyContent ?? '');
  const [showAnnouncementBar, setShowAnnouncementBar] = useState(
    existing?.showAnnouncementBar ?? true
  );
  const [showPricingWidget, setShowPricingWidget] = useState(existing?.showPricingWidget ?? false);
  const [showFaqSection, setShowFaqSection] = useState(existing?.showFaqSection ?? true);
  const [showSupportCta, setShowSupportCta] = useState(existing?.showSupportCta ?? true);
  const [errorText, setErrorText] = useState<string | null>(null);

  if (!canManage) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به ویرایش صفحات سامانه مجاز نیست"
          permissionKey="platform.overview.view"
        />
      </PageSurface>
    );
  }

  if (mode === 'edit' && !existing) {
    return (
      <PageSurface className="space-y-4">
        <PageHeader
          title="صفحه مورد نظر یافت نشد"
          subtitle="ممکن است این صفحه حذف شده باشد یا شناسه مسیر معتبر نباشد."
          actions={
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<ArrowRight className="w-4 h-4" />}
              onClick={() => navigate('/platform/cms')}
            >
              بازگشت به مدیریت محتوا
            </OceanButton>
          }
        />
      </PageSurface>
    );
  }

  const handleSave = () => {
    const normalizedSlug = normalizeCmsSlug(slug || title);
    const normalizedRoute = normalizeCmsRoutePath(routePath);
    const validationError = validatePlatformSystemPageInput({
      title,
      slug: normalizedSlug,
      routePath: normalizedRoute,
      seoTitle: seoTitle || title,
      existingPages: platformSystemPages,
      editingPageId: existing?.id,
    });
    if (validationError) {
      setErrorText(validationError);
      return;
    }
    setErrorText(null);

    const payload = {
      title: title.trim(),
      slug: normalizedSlug,
      routePath: normalizedRoute,
      category,
      status,
      seoTitle: (seoTitle || title).trim(),
      seoDescription: seoDescription.trim(),
      heroHeadline: heroHeadline.trim(),
      heroSubheadline: heroSubheadline.trim(),
      bodyContent: bodyContent.trim(),
      showAnnouncementBar,
      showPricingWidget,
      showFaqSection,
      showSupportCta,
    };

    const res =
      mode === 'edit' && existing
        ? updatePlatformSystemPage(existing.id, payload)
        : createPlatformSystemPage(payload);

    if (res.ok) {
      navigate('/platform/cms');
    }
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت محتوا و صفحات سامانه"
        title={mode === 'edit' ? `ویرایش صفحه: ${existing?.title}` : 'ایجاد صفحه جدید سامانه'}
        subtitle="تنظیم مسیر، محتوای اصلی، بلوک‌های قابل نمایش و مشخصات سئوی صفحه در یک صفحه کامل."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<ArrowRight className="w-4 h-4" />}
              onClick={() => navigate('/platform/cms')}
            >
              بازگشت
            </OceanButton>
            <OceanButton
              variant="primary"
              size="sm"
              icon={<Save className="w-4 h-4" />}
              onClick={handleSave}
            >
              {mode === 'edit' ? 'ذخیره تغییرات صفحه' : 'ثبت و ایجاد صفحه'}
            </OceanButton>
          </div>
        }
      />

      {errorText && (
        <div className="rounded-[14px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-4 py-3 text-[13px] text-[var(--tadbir-error-fg)]">
          {errorText}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          <OceanPanel title="مشخصات پایه و مسیردهی صفحه">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <OceanField label="عنوان صفحه" required className="sm:col-span-2">
                <OceanInput
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (mode === 'create' && !slug) {
                      setSlug(normalizeCmsSlug(e.target.value));
                    }
                  }}
                  placeholder="مثلاً: صفحه معرفی امکانات سازمانی"
                />
              </OceanField>
              <OceanField label="شناسه آدرس" required>
                <OceanInput
                  dir="ltr"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="enterprise-features"
                />
              </OceanField>
              <OceanField label="مسیر نمایش در سامانه" required>
                <OceanInput
                  dir="ltr"
                  value={routePath}
                  onChange={(e) => setRoutePath(e.target.value)}
                  placeholder="/features"
                />
              </OceanField>
              <OceanField label="دسته‌بندی صفحه">
                <OceanSelect
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PlatformSystemPageCategory)}
                  options={[
                    { value: 'public', label: 'صفحات عمومی و معرفی' },
                    { value: 'auth', label: 'ورود و ثبت‌نام' },
                    { value: 'help', label: 'مرکز راهنما' },
                    { value: 'legal', label: 'قوانین و حریم خصوصی' },
                    { value: 'status', label: 'وضعیت سرویس و نگهداری' },
                  ]}
                />
              </OceanField>
              <OceanField label="وضعیت انتشار">
                <OceanSelect
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PlatformSystemPageStatus)}
                  options={[
                    { value: 'published', label: 'منتشرشده' },
                    { value: 'draft', label: 'پیش‌نویس' },
                    { value: 'archived', label: 'بایگانی‌شده' },
                  ]}
                />
              </OceanField>
            </div>
          </OceanPanel>

          <OceanPanel title="سرتیتر و محتوای اصلی صفحه">
            <div className="space-y-4">
              <OceanField label="تیتر اصلی بخش بالای صفحه">
                <OceanInput
                  value={heroHeadline}
                  onChange={(e) => setHeroHeadline(e.target.value)}
                  placeholder="تیتر کلیدی که کاربر در اولین نگاه می‌بیند..."
                />
              </OceanField>
              <OceanField label="زیرتیتر توضیحی">
                <OceanInput
                  value={heroSubheadline}
                  onChange={(e) => setHeroSubheadline(e.target.value)}
                  placeholder="توضیح کوتاه تکمیلی زیر تیتر اصلی..."
                />
              </OceanField>
              <OceanField label="متن و بلوک محتوای صفحه">
                <OceanTextarea
                  rows={6}
                  value={bodyContent}
                  onChange={(e) => setBodyContent(e.target.value)}
                  placeholder="محتوای کامل، توضیحات یا بندهای رسمی این صفحه را وارد کنید..."
                />
              </OceanField>
            </div>
          </OceanPanel>

          <OceanPanel title="تنظیمات سئو و چیدمان بلوک‌ها">
            <div className="space-y-4">
              <OceanField
                label="عنوان سئو"
                required
                hint={`${toPersianDigits(seoTitle.length)} کاراکتر (پیشنهادی زیر ۶۵ کاراکتر)`}
              >
                <OceanInput
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder="عنوان نمایشی در مرورگر و موتورهای جستجو..."
                />
              </OceanField>
              <OceanField
                label="توضیحات متای سئو"
                hint={`${toPersianDigits(seoDescription.length)} کاراکتر (پیشنهادی زیر ۱۶۰ کاراکتر)`}
              >
                <OceanTextarea
                  rows={3}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  placeholder="توضیح خلاصه برای نمایش در نتایج جستجو و شبکه‌های اجتماعی..."
                />
              </OceanField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--tadbir-border-subtle)]">
                <ToggleSwitch
                  checked={showAnnouncementBar}
                  onChange={setShowAnnouncementBar}
                  label="نمایش نوار اطلاعیه بالای صفحه"
                />
                <ToggleSwitch
                  checked={showPricingWidget}
                  onChange={setShowPricingWidget}
                  label="نمایش بخش تعرفه‌ها و طرح‌ها"
                />
                <ToggleSwitch
                  checked={showFaqSection}
                  onChange={setShowFaqSection}
                  label="نمایش بخش پرسش‌های متداول"
                />
                <ToggleSwitch
                  checked={showSupportCta}
                  onChange={setShowSupportCta}
                  label="نمایش دکمه تماس با پشتیبانی"
                />
              </div>
            </div>
          </OceanPanel>
        </div>

        {/* Live Preview Sidebar */}
        <div className="space-y-4 lg:sticky lg:top-6">
          <OceanPanel title="پیش‌نمایش زنده صفحه و سئو">
            <div className="space-y-4">
              <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/60 p-3.5 space-y-1.5">
                <p className="text-[11px] text-[var(--tadbir-text-muted)]" dir="ltr">
                  oceanhub.ir{normalizeCmsRoutePath(routePath)}
                </p>
                <p className="text-[14px] font-bold text-[var(--tadbir-primary-text)] leading-snug">
                  {(seoTitle || title || 'عنوان صفحه').trim()}
                  {platformPagesConfig.defaultSeoTitleSuffix}
                </p>
                <p className="text-[12px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                  {seoDescription || platformPagesConfig.defaultOgDescription}
                </p>
              </div>

              <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-4 space-y-2.5 bg-white dark:bg-[var(--tadbir-surface)]">
                <div className="flex items-center justify-between gap-2">
                  <OceanStatusBadge
                    tone={getSystemPageStatusPresentation(status).tone}
                    label={getSystemPageStatusPresentation(status).label}
                  />
                  <span className="text-[11px] text-[var(--tadbir-text-muted)]">
                    {getSystemPageCategoryLabel(category)}
                  </span>
                </div>
                <p className="text-[15px] font-bold text-[var(--tadbir-text-primary)] leading-snug">
                  {heroHeadline || title || 'تیتر اصلی صفحه'}
                </p>
                <p className="text-[12px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                  {heroSubheadline || 'زیرتیتر معرفی صفحه در این بخش نمایش داده می‌شود.'}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--tadbir-border-subtle)]">
                  {showAnnouncementBar && <OceanStatusBadge tone="info" label="نوار اطلاعیه" />}
                  {showPricingWidget && <OceanStatusBadge tone="success" label="تعرفه‌ها" />}
                  {showFaqSection && <OceanStatusBadge tone="neutral" label="پرسش متداول" />}
                  {showSupportCta && <OceanStatusBadge tone="warning" label="پشتیبانی" />}
                </div>
              </div>
            </div>
          </OceanPanel>
        </div>
      </div>
    </PageSurface>
  );
};

/**
 * Dedicated Full-Page Editor for Platform CMS Content Items (Guides, Articles, FAQs, Release Notes).
 */
export const PlatformCmsContentEditorPage: React.FC<{ mode: 'create' | 'edit' }> = ({ mode }) => {
  const { contentId } = useParams<{ contentId: string }>();
  const navigate = useNavigate();
  const {
    user,
    platformCmsItems,
    createPlatformCmsItem,
    updatePlatformCmsItem,
  } = useTadbir();

  const canManage =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.overview.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.messages.manage');

  const existing = useMemo(
    () => (mode === 'edit' ? platformCmsItems.find((i) => i.id === contentId) : undefined),
    [mode, contentId, platformCmsItems]
  );

  const [title, setTitle] = useState(existing?.title ?? '');
  const [slug, setSlug] = useState(existing?.slug ?? '');
  const [contentType, setContentType] = useState<PlatformCmsContentType>(
    existing?.contentType ?? 'guide'
  );
  const [status, setStatus] = useState<PlatformCmsContentStatus>(existing?.status ?? 'draft');
  const [audience, setAudience] = useState<PlatformCmsAudience>(existing?.audience ?? 'all');
  const [publishedAtJalali, setPublishedAtJalali] = useState(
    existing?.publishedAtJalali ?? '1404/09/05'
  );
  const [authorName, setAuthorName] = useState(existing?.authorName ?? user.fullName);
  const [featured, setFeatured] = useState(existing?.featured ?? false);
  const [summary, setSummary] = useState(existing?.summary ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [errorText, setErrorText] = useState<string | null>(null);

  if (!canManage) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به ویرایش محتوای سامانه مجاز نیست"
          permissionKey="platform.overview.view"
        />
      </PageSurface>
    );
  }

  if (mode === 'edit' && !existing) {
    return (
      <PageSurface className="space-y-4">
        <PageHeader
          title="محتوای مورد نظر یافت نشد"
          subtitle="ممکن است این مطلب حذف شده باشد یا شناسه آن معتبر نباشد."
          actions={
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<ArrowRight className="w-4 h-4" />}
              onClick={() => navigate('/platform/cms')}
            >
              بازگشت به مدیریت محتوا
            </OceanButton>
          }
        />
      </PageSurface>
    );
  }

  const handleSave = () => {
    const normalizedSlug = normalizeCmsSlug(slug || title);
    const validationError = validatePlatformCmsItemInput({
      title,
      slug: normalizedSlug,
      summary,
      body,
      existingItems: platformCmsItems,
      editingItemId: existing?.id,
    });
    if (validationError) {
      setErrorText(validationError);
      return;
    }
    setErrorText(null);

    const payload = {
      title: title.trim(),
      slug: normalizedSlug,
      contentType,
      status,
      audience,
      summary: summary.trim(),
      body: body.trim(),
      featured,
      publishedAtJalali: toPersianDigits(publishedAtJalali || '۱۴۰۴/۰۹/۰۵'),
      authorName: authorName.trim() || user.fullName,
    };

    const res =
      mode === 'edit' && existing
        ? updatePlatformCmsItem(existing.id, payload)
        : createPlatformCmsItem(payload);

    if (res.ok) {
      navigate('/platform/cms');
    }
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت محتوا و صفحات سامانه"
        title={mode === 'edit' ? `ویرایش محتوا: ${existing?.title}` : 'ایجاد محتوای جدید سامانه'}
        subtitle="انتشار مقالات، راهنماهای کاربری، پرسش‌های متداول و یادداشت‌های انتشار با هدف‌گذاری مخاطب و تاریخ انتشار شمسی."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<ArrowRight className="w-4 h-4" />}
              onClick={() => navigate('/platform/cms')}
            >
              بازگشت
            </OceanButton>
            <OceanButton
              variant="primary"
              size="sm"
              icon={<Save className="w-4 h-4" />}
              onClick={handleSave}
            >
              {mode === 'edit' ? 'ذخیره تغییرات' : 'ثبت و ذخیره محتوا'}
            </OceanButton>
          </div>
        }
      />

      {errorText && (
        <div className="rounded-[14px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-4 py-3 text-[13px] text-[var(--tadbir-error-fg)]">
          {errorText}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          <OceanPanel title="اطلاعات اصلی و متن محتوا">
            <div className="space-y-4">
              <OceanField label="عنوان محتوا" required>
                <OceanInput
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (mode === 'create' && !slug) {
                      setSlug(normalizeCmsSlug(e.target.value));
                    }
                  }}
                  placeholder="مثلاً: راهنمای تعریف نقش‌های سفارشی در سازمان"
                />
              </OceanField>
              <OceanField label="شناسه یکتا در آدرس" required>
                <OceanInput
                  dir="ltr"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="guide-custom-org-roles"
                />
              </OceanField>
              <OceanField label="خلاصه کوتاه محتوا" required>
                <OceanTextarea
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="خلاصه‌ای که در فهرست مرکز راهنما و نتایج جستجو نمایش داده می‌شود..."
                />
              </OceanField>
              <OceanField label="متن کامل محتوا" required>
                <OceanTextarea
                  rows={9}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="متن کامل راهنما، مقاله، پاسخ پرسش متداول یا جزئیات یادداشت انتشار..."
                />
              </OceanField>
            </div>
          </OceanPanel>
        </div>

        <div className="space-y-4 lg:sticky lg:top-6">
          <OceanPanel title="تنظیمات انتشار و دسته‌بندی">
            <div className="space-y-4">
              <OceanField label="نوع محتوا">
                <OceanSelect
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as PlatformCmsContentType)}
                  options={[
                    { value: 'guide', label: 'راهنمای کاربری' },
                    { value: 'article', label: 'مقاله تخصصی' },
                    { value: 'faq', label: 'پرسش متداول' },
                    { value: 'release_note', label: 'یادداشت انتشار' },
                    { value: 'announcement', label: 'اطلاعیه سامانه' },
                  ]}
                />
              </OceanField>

              <OceanField label="وضعیت انتشار">
                <OceanSelect
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PlatformCmsContentStatus)}
                  options={[
                    { value: 'published', label: 'منتشرشده' },
                    { value: 'draft', label: 'پیش‌نویس' },
                    { value: 'scheduled', label: 'زمان‌بندی‌شده' },
                  ]}
                />
              </OceanField>

              <OceanField label="مخاطب هدف">
                <OceanSelect
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as PlatformCmsAudience)}
                  options={[
                    { value: 'all', label: 'همه کاربران و بازدیدکنندگان' },
                    { value: 'organizations', label: 'مدیران و اعضای سازمان‌ها' },
                    { value: 'personal', label: 'کاربران حساب شخصی' },
                    { value: 'admins', label: 'مدیران پلتفرم' },
                  ]}
                />
              </OceanField>

              <OceanField label="تاریخ انتشار">
                <JalaliDatePicker
                  value={publishedAtJalali}
                  onChange={setPublishedAtJalali}
                />
              </OceanField>

              <OceanField label="نویسنده">
                <OceanInput value={authorName} onChange={(e) => setAuthorName(e.target.value)} />
              </OceanField>

              <div className="pt-2 border-t border-[var(--tadbir-border-subtle)]">
                <ToggleSwitch
                  checked={featured}
                  onChange={setFeatured}
                  label="نمایش به‌عنوان محتوای برگزیده"
                />
              </div>
            </div>
          </OceanPanel>

          <OceanPanel title="خلاصه وضعیت">
            <div className="space-y-2.5 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">نوع</span>
                <OceanStatusBadge tone="info" label={getCmsContentTypeLabel(contentType)} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">وضعیت</span>
                <OceanStatusBadge
                  tone={getCmsContentStatusPresentation(status).tone}
                  label={getCmsContentStatusPresentation(status).label}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">تعداد واژه‌ها</span>
                <strong className="tabular-nums text-[var(--tadbir-text-primary)]">
                  {toPersianDigits(
                    body
                      .trim()
                      .split(/\s+/)
                      .filter(Boolean).length
                  )}{' '}
                  واژه
                </strong>
              </div>
              {existing && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--tadbir-border-subtle)]">
                  <span className="text-[var(--tadbir-text-muted)]">بازدید ثبت‌شده</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tadbir-success-fg)]" />
                    {toPersianDigits(existing.viewsCount.toLocaleString('en-US'))}
                  </span>
                </div>
              )}
            </div>
          </OceanPanel>
        </div>
      </div>
    </PageSurface>
  );
};
