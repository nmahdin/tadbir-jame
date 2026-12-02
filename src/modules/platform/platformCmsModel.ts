import type {
  PlatformCmsAudience,
  PlatformCmsContentStatus,
  PlatformCmsContentType,
  PlatformCmsItem,
  PlatformSystemPage,
  PlatformSystemPageCategory,
  PlatformSystemPageStatus,
} from '../../core/types';
import type { OceanStatusTone as StatusTone } from '../../shared/ocean-ui/OceanPrimitives';

export interface PlatformCmsSummary {
  totalPages: number;
  publishedPages: number;
  draftPages: number;
  totalContents: number;
  publishedContents: number;
  featuredContents: number;
  totalViews: number;
}

export function normalizeCmsSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\u0600-\u06ff-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'page';
}

export function normalizeCmsRoutePath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '/') return '/';
  const collapsed = trimmed
    .replace(/\s+/g, '-')
    .replace(/\/+/g, '/')
    .replace(/\/$/, '');
  return collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
}

export function computePlatformCmsSummary(
  pages: PlatformSystemPage[],
  contents: PlatformCmsItem[]
): PlatformCmsSummary {
  const publishedPages = pages.filter((p) => p.status === 'published').length;
  const draftPages = pages.filter((p) => p.status === 'draft').length;
  const publishedContents = contents.filter((c) => c.status === 'published').length;
  const featuredContents = contents.filter((c) => c.featured).length;
  const totalViews = contents.reduce((acc, item) => acc + (item.viewsCount || 0), 0);

  return {
    totalPages: pages.length,
    publishedPages,
    draftPages,
    totalContents: contents.length,
    publishedContents,
    featuredContents,
    totalViews,
  };
}

export function filterPlatformSystemPages(
  pages: PlatformSystemPage[],
  filters: {
    query: string;
    category: 'all' | PlatformSystemPageCategory;
    status: 'all' | PlatformSystemPageStatus;
  }
): PlatformSystemPage[] {
  const q = filters.query.trim().toLowerCase();
  return pages.filter((page) => {
    if (filters.category !== 'all' && page.category !== filters.category) return false;
    if (filters.status !== 'all' && page.status !== filters.status) return false;
    if (!q) return true;
    return (
      page.title.toLowerCase().includes(q) ||
      page.slug.toLowerCase().includes(q) ||
      page.routePath.toLowerCase().includes(q) ||
      page.seoTitle.toLowerCase().includes(q)
    );
  });
}

export function filterPlatformCmsItems(
  items: PlatformCmsItem[],
  filters: {
    query: string;
    contentType: 'all' | PlatformCmsContentType;
    status: 'all' | PlatformCmsContentStatus;
    audience: 'all' | PlatformCmsAudience;
  }
): PlatformCmsItem[] {
  const q = filters.query.trim().toLowerCase();
  return items.filter((item) => {
    if (filters.contentType !== 'all' && item.contentType !== filters.contentType) return false;
    if (filters.status !== 'all' && item.status !== filters.status) return false;
    if (filters.audience !== 'all' && item.audience !== filters.audience) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.slug.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.authorName.toLowerCase().includes(q)
    );
  });
}

export function validatePlatformSystemPageInput(input: {
  title: string;
  slug: string;
  routePath: string;
  seoTitle: string;
  existingPages: PlatformSystemPage[];
  editingPageId?: string;
}): string | null {
  if (input.title.trim().length < 2) {
    return 'عنوان صفحه باید حداقل ۲ کاراکتر باشد.';
  }
  const normalizedSlug = normalizeCmsSlug(input.slug);
  const normalizedRoute = normalizeCmsRoutePath(input.routePath);
  if (!normalizedSlug) {
    return 'شناسه آدرس (اسلاگ) معتبر نیست.';
  }
  const duplicateSlug = input.existingPages.some(
    (p) => p.id !== input.editingPageId && p.slug.toLowerCase() === normalizedSlug.toLowerCase()
  );
  if (duplicateSlug) {
    return 'این شناسه آدرس قبلاً برای صفحه دیگری ثبت شده است.';
  }
  const duplicateRoute = input.existingPages.some(
    (p) => p.id !== input.editingPageId && p.routePath.toLowerCase() === normalizedRoute.toLowerCase()
  );
  if (duplicateRoute) {
    return 'این مسیر صفحه قبلاً توسط صفحه دیگری استفاده شده است.';
  }
  if (input.seoTitle.trim().length < 3) {
    return 'عنوان سئو صفحه باید حداقل ۳ کاراکتر باشد.';
  }
  return null;
}

export function validatePlatformCmsItemInput(input: {
  title: string;
  slug: string;
  summary: string;
  body: string;
  existingItems: PlatformCmsItem[];
  editingItemId?: string;
}): string | null {
  if (input.title.trim().length < 3) {
    return 'عنوان محتوا باید حداقل ۳ کاراکتر باشد.';
  }
  const normalizedSlug = normalizeCmsSlug(input.slug);
  const duplicateSlug = input.existingItems.some(
    (c) => c.id !== input.editingItemId && c.slug.toLowerCase() === normalizedSlug.toLowerCase()
  );
  if (duplicateSlug) {
    return 'این شناسه یکتا قبلاً برای محتوای دیگری ثبت شده است.';
  }
  if (input.summary.trim().length < 8) {
    return 'خلاصه محتوا باید حداقل ۸ کاراکتر باشد.';
  }
  if (input.body.trim().length < 12) {
    return 'متن اصلی محتوا نباید خالی یا بیش از حد کوتاه باشد.';
  }
  return null;
}

export function getSystemPageCategoryLabel(cat: PlatformSystemPageCategory): string {
  switch (cat) {
    case 'public':
      return 'صفحات عمومی و معرفی';
    case 'auth':
      return 'ورود و ثبت‌نام';
    case 'legal':
      return 'قوانین و حریم خصوصی';
    case 'status':
      return 'وضعیت سرویس و نگهداری';
    case 'help':
      return 'مرکز راهنما';
  }
}

export function getSystemPageStatusPresentation(status: PlatformSystemPageStatus): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'published':
      return { label: 'منتشرشده', tone: 'success' };
    case 'draft':
      return { label: 'پیش‌نویس', tone: 'warning' };
    case 'archived':
      return { label: 'بایگانی‌شده', tone: 'neutral' };
  }
}

export function getCmsContentTypeLabel(type: PlatformCmsContentType): string {
  switch (type) {
    case 'article':
      return 'مقاله تخصصی';
    case 'guide':
      return 'راهنمای کاربری';
    case 'faq':
      return 'پرسش متداول';
    case 'release_note':
      return 'یادداشت انتشار';
    case 'announcement':
      return 'اطلاعیه سامانه';
  }
}

export function getCmsContentStatusPresentation(status: PlatformCmsContentStatus): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'published':
      return { label: 'منتشرشده', tone: 'success' };
    case 'draft':
      return { label: 'پیش‌نویس', tone: 'neutral' };
    case 'scheduled':
      return { label: 'زمان‌بندی‌شده', tone: 'info' };
  }
}

export function getCmsAudienceLabel(audience: PlatformCmsAudience): string {
  switch (audience) {
    case 'all':
      return 'همه کاربران و بازدیدکنندگان';
    case 'organizations':
      return 'مدیران و اعضای سازمان‌ها';
    case 'personal':
      return 'کاربران حساب شخصی';
    case 'admins':
      return 'مدیران پلتفرم';
  }
}
