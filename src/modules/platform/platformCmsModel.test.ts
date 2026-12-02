import test from 'node:test';
import assert from 'node:assert/strict';
import type { PlatformCmsItem, PlatformSystemPage } from '../../core/types';
import {
  computePlatformCmsSummary,
  filterPlatformCmsItems,
  filterPlatformSystemPages,
  normalizeCmsRoutePath,
  normalizeCmsSlug,
  validatePlatformCmsItemInput,
  validatePlatformSystemPageInput,
} from './platformCmsModel';

const SAMPLE_PAGES: PlatformSystemPage[] = [
  {
    id: 'pg-1',
    title: 'صفحه اصلی و معرفی سامانه',
    slug: 'home',
    routePath: '/',
    category: 'public',
    status: 'published',
    seoTitle: 'سامانه یکپارچه مدیریت سازمانی',
    seoDescription: 'مدیریت پروژه‌ها، ارتباط با مشتریان و منابع انسانی',
    heroHeadline: 'همه ابزارهای سازمان در یک فضا',
    heroSubheadline: 'زیرساخت یکپارچه برای تیم‌های چابک',
    bodyContent: 'متن معرفی سامانه برای بازدیدکنندگان عمومی.',
    showAnnouncementBar: true,
    showPricingWidget: true,
    showFaqSection: true,
    showSupportCta: true,
    updatedAtJalali: '۱۴۰۴/۰۹/۰۵',
    updatedBy: 'سارا رضایی',
  },
  {
    id: 'pg-2',
    title: 'صفحه قوانین و حریم خصوصی',
    slug: 'privacy',
    routePath: '/legal/privacy',
    category: 'legal',
    status: 'draft',
    seoTitle: 'سیاست حریم خصوصی سامانه',
    seoDescription: 'تعهدات حفاظت از داده‌های سازمانی',
    heroHeadline: 'حریم خصوصی و امنیت داده‌ها',
    heroSubheadline: 'شفافیت کامل در نگهداری اطلاعات',
    bodyContent: 'متن پیش‌نویس سیاست حریم خصوصی نسخه جدید.',
    showAnnouncementBar: false,
    showPricingWidget: false,
    showFaqSection: false,
    showSupportCta: true,
    updatedAtJalali: '۱۴۰۴/۰۹/۰۳',
    updatedBy: 'سارا رضایی',
  },
];

const SAMPLE_ITEMS: PlatformCmsItem[] = [
  {
    id: 'cms-1',
    title: 'راهنمای شروع کار با فضاهای کاری',
    slug: 'getting-started-workspaces',
    contentType: 'guide',
    status: 'published',
    audience: 'all',
    summary: 'آشنایی گام‌به‌گام با ساخت سازمان و فعال‌سازی ماژول‌ها.',
    body: 'در این راهنما نحوه ایجاد فضای کاری و تنظیم دسترسی اعضا توضیح داده شده است.',
    featured: true,
    publishedAtJalali: '۱۴۰۴/۰۹/۰۱',
    updatedAtJalali: '۱۴۰۴/۰۹/۰۴',
    authorName: 'سارا رضایی',
    viewsCount: 1420,
  },
  {
    id: 'cms-2',
    title: 'یادداشت انتشار نسخه پاییز ۱۴۰۴',
    slug: 'release-autumn-1404',
    contentType: 'release_note',
    status: 'scheduled',
    audience: 'organizations',
    summary: 'معرفی امکانات جدید پنل سازمان و سیستم تیکتینگ پیشرفته.',
    body: 'در این به‌روزرسانی مدیریت اشتراک‌ها و جزئیات تیکت‌ها بازطراحی شده است.',
    featured: false,
    publishedAtJalali: '۱۴۰۴/۰۹/۱۵',
    updatedAtJalali: '۱۴۰۴/۰۹/۰۵',
    authorName: 'تیم محصول',
    viewsCount: 280,
  },
];

test('normalizeCmsSlug and normalizeCmsRoutePath clean spaces and slashes predictably', () => {
  assert.equal(normalizeCmsSlug('  Pricing Plans 2026! '), 'pricing-plans-2026');
  assert.equal(normalizeCmsSlug('راهنمای شروع کار'), 'راهنمای-شروع-کار');
  assert.equal(normalizeCmsRoutePath('legal//privacy/'), '/legal/privacy');
  assert.equal(normalizeCmsRoutePath('/'), '/');
});

test('computePlatformCmsSummary aggregates pages, contents, featured items, and views', () => {
  const summary = computePlatformCmsSummary(SAMPLE_PAGES, SAMPLE_ITEMS);
  assert.equal(summary.totalPages, 2);
  assert.equal(summary.publishedPages, 1);
  assert.equal(summary.draftPages, 1);
  assert.equal(summary.totalContents, 2);
  assert.equal(summary.publishedContents, 1);
  assert.equal(summary.featuredContents, 1);
  assert.equal(summary.totalViews, 1700);
});

test('filterPlatformSystemPages and filterPlatformCmsItems filter accurately by query and facets', () => {
  const legalOnly = filterPlatformSystemPages(SAMPLE_PAGES, {
    query: 'حریم',
    category: 'legal',
    status: 'draft',
  });
  assert.equal(legalOnly.length, 1);
  assert.equal(legalOnly[0].id, 'pg-2');

  const orgNotes = filterPlatformCmsItems(SAMPLE_ITEMS, {
    query: 'پاییز',
    contentType: 'release_note',
    status: 'scheduled',
    audience: 'organizations',
  });
  assert.equal(orgNotes.length, 1);
  assert.equal(orgNotes[0].id, 'cms-2');
});

test('validation rejects duplicate slugs/routes and allows editing own record', () => {
  const dupRouteErr = validatePlatformSystemPageInput({
    title: 'صفحه جدید',
    slug: 'new-privacy',
    routePath: '/legal/privacy',
    seoTitle: 'عنوان سئو معتبر',
    existingPages: SAMPLE_PAGES,
  });
  assert.ok(dupRouteErr);

  const editSelfOk = validatePlatformSystemPageInput({
    title: 'صفحه قوانین و حریم خصوصی',
    slug: 'privacy',
    routePath: '/legal/privacy',
    seoTitle: 'سیاست حریم خصوصی سامانه',
    existingPages: SAMPLE_PAGES,
    editingPageId: 'pg-2',
  });
  assert.equal(editSelfOk, null);

  const dupContentErr = validatePlatformCmsItemInput({
    title: 'مطلب تکراری',
    slug: 'getting-started-workspaces',
    summary: 'خلاصه معتبر برای بررسی یکتایی شناسه.',
    body: 'متن کامل مطلب برای بررسی یکتایی شناسه در سامانه.',
    existingItems: SAMPLE_ITEMS,
  });
  assert.ok(dupContentErr);
});
