import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHierarchicalFolderOptions,
  computeStorageBreakdown,
  countAssetsInFolderTree,
  filterAndSortMediaAssets,
  getChildFolders,
  getDescendantFolderIds,
  getFileExtension,
  getFolderBreadcrumbPath,
  resolveAssetSizeKb,
  resolveFolderLabel,
} from './mediaExplorer';
import type { MediaAsset, MediaFolderItem } from './types';

const SAMPLE_ASSETS: MediaAsset[] = [
  {
    id: 'm1',
    name: 'zebra-toy.webp',
    folder: 'products-studio',
    type: 'image',
    mimeType: 'image/webp',
    url: '/img/zebra.webp',
    sizeKb: 240,
    sizeLabel: '۲۴۰ کیلوبایت',
    dimensions: '1200×1200',
    altText: 'اسباب‌بازی چوبی گورخر',
    uploadedBy: 'سعید محمدی',
    uploadedAtJalali: '۱۴۰۴/۱۲/۰۵',
    linkedEntities: ['محصول: گورخر چوبی', 'بنر صفحه اصلی'],
    tags: ['چوبی', 'حیوانات'],
  },
  {
    id: 'm2',
    name: 'catalog-2026.pdf',
    folder: 'documents',
    type: 'document',
    mimeType: 'application/pdf',
    url: '',
    sizeLabel: '۱.۵ مگابایت',
    altText: 'کاتالوگ عمده ۱۴۰۵',
    uploadedBy: 'نگار کریمی',
    uploadedAtJalali: '۱۴۰۴/۱۲/۰۱',
    linkedEntities: [],
    tags: ['عمده', 'کاتالوگ'],
  },
  {
    id: 'm3',
    name: 'alpha-blocks.png',
    folder: 'products',
    type: 'image',
    mimeType: 'image/png',
    url: '/img/blocks.png',
    sizeLabel: '۵۱۲ کیلوبایت',
    dimensions: '1600×1200',
    altText: 'بلوک حروف الفبا',
    uploadedBy: 'سعید محمدی',
    uploadedAtJalali: '۱۴۰۴/۱۱/۲۰',
    linkedEntities: ['محصول: بلوک الفبا'],
    tags: ['آموزشی'],
  },
];

const SAMPLE_FOLDERS: MediaFolderItem[] = [
  { id: 'products', label: 'تصاویر محصولات', parentId: null, isSystem: true },
  { id: 'products-studio', label: 'عکاسی استودیویی', parentId: 'products', isSystem: false },
  { id: 'products-studio-hd', label: 'نسخه چاپ باکیفیت', parentId: 'products-studio', isSystem: false },
  { id: 'documents', label: 'اسناد و کاتالوگ', parentId: null, isSystem: true },
];

test('filters by folder, smartFilter, and query accurately', () => {
  const unused = filterAndSortMediaAssets(SAMPLE_ASSETS, {
    activeFolder: 'all',
    smartFilter: 'unused',
    query: '',
    sortBy: 'newest',
    sortDir: 'desc',
  });
  assert.deepEqual(
    unused.map((a) => a.id),
    ['m2']
  );

  const byTag = filterAndSortMediaAssets(SAMPLE_ASSETS, {
    activeFolder: 'products',
    smartFilter: 'image',
    query: 'آموزشی',
    sortBy: 'newest',
    sortDir: 'desc',
  });
  assert.deepEqual(
    byTag.map((a) => a.id),
    ['m3']
  );
});

test('sorts by name, size, and usage in both asc and desc order', () => {
  const byNameAsc = filterAndSortMediaAssets(SAMPLE_ASSETS, {
    activeFolder: 'all',
    smartFilter: 'all',
    query: '',
    sortBy: 'name',
    sortDir: 'asc',
  });
  assert.deepEqual(
    byNameAsc.map((a) => a.id),
    ['m3', 'm2', 'm1']
  );

  const bySizeDesc = filterAndSortMediaAssets(SAMPLE_ASSETS, {
    activeFolder: 'all',
    smartFilter: 'all',
    query: '',
    sortBy: 'size',
    sortDir: 'desc',
  });
  assert.deepEqual(
    bySizeDesc.map((a) => a.id),
    ['m2', 'm3', 'm1']
  );

  const byUsageDesc = filterAndSortMediaAssets(SAMPLE_ASSETS, {
    activeFolder: 'all',
    smartFilter: 'all',
    query: '',
    sortBy: 'usage',
    sortDir: 'desc',
  });
  assert.deepEqual(
    byUsageDesc.map((a) => a.id),
    ['m1', 'm3', 'm2']
  );
});

test('computes storage breakdown and parses Persian sizeLabel when sizeKb is omitted', () => {
  assert.equal(resolveAssetSizeKb({ sizeLabel: '۳.۴ مگابایت' }), 3482);
  assert.equal(resolveAssetSizeKb({ sizeLabel: '۲۸۴ کیلوبایت' }), 284);

  const stats = computeStorageBreakdown(SAMPLE_ASSETS, 500);
  assert.equal(stats.imageCount, 2);
  assert.equal(stats.docCount, 1);
  assert.equal(stats.unusedCount, 1);
  assert.equal(stats.imageKb, 752);
  assert.equal(stats.docKb, 1536);
  assert.equal(stats.totalKb, 2288);
  assert.equal(Number.isNaN(stats.usedMb), false);
  assert.equal(getFileExtension('alpha-blocks.png'), 'PNG');
  assert.equal(getFileExtension('receipt', 'application/pdf'), 'PDF');
  assert.equal(resolveFolderLabel('products', SAMPLE_FOLDERS), 'تصاویر محصولات');
});

test('supports nested subfolders: breadcrumbs, descendants, recursive counts, and select options', () => {
  const crumb = getFolderBreadcrumbPath('products-studio-hd', SAMPLE_FOLDERS);
  assert.deepEqual(
    crumb.map((f) => f.id),
    ['products', 'products-studio', 'products-studio-hd']
  );

  const descendants = getDescendantFolderIds('products', SAMPLE_FOLDERS);
  assert.deepEqual(descendants.sort(), ['products-studio', 'products-studio-hd']);

  assert.equal(getChildFolders('products', SAMPLE_FOLDERS).length, 1);
  assert.equal(countAssetsInFolderTree('products', SAMPLE_FOLDERS, SAMPLE_ASSETS), 2);

  const options = buildHierarchicalFolderOptions(SAMPLE_FOLDERS);
  assert.equal(options[0].value, 'products');
  assert.equal(options[1].value, 'products-studio');
  assert.ok(options[1].label.includes('↳'));
});
