import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyVariantPriceDelta,
  findMatchingInvoiceLineIndex,
  findVariableAttributeValue,
  formatVariantDisplayLabel,
  getActiveProductVariants,
  getProductVariableAttributes,
  pickNextUnusedVariant,
  resolveLineAvailableStock,
} from './productVariants';
import type { Product, ProductVariant } from './types';

const SAMPLE_VARIANTS: ProductVariant[] = [
  {
    id: 'v-green-l',
    title: 'بزرگ · پالت خاکی و زیتونی',
    sku: 'WT-101-GRN-L',
    colorName: 'خاکی و زیتونی',
    colorHex: '#6B8E5A',
    sizeLabel: 'بزرگ (۱۰ تکه)',
    woodFinish: 'روغن گیاهی مات',
    weightGrams: 1180,
    priceDelta: 0,
    stockQty: 14,
    active: true,
  },
  {
    id: 'v-blue-m',
    title: 'متوسط · آبی آسمانی',
    sku: 'WT-101-BLU-M',
    colorName: 'آبی آسمانی',
    colorHex: '#4F86C6',
    sizeLabel: 'متوسط (۶ تکه)',
    woodFinish: 'روغن گیاهی مات',
    weightGrams: 760,
    priceDelta: -220_000,
    stockQty: 8,
    active: true,
  },
  {
    id: 'v-inactive',
    title: 'قدیمی غیرفعال',
    sku: 'WT-101-OLD',
    colorName: 'قدیمی',
    sizeLabel: 'کوچک',
    woodFinish: 'خام',
    weightGrams: 500,
    priceDelta: 0,
    active: false,
  },
];

test('getProductVariableAttributes migrates missing material, ageGroup, and dimensionsCm without duplicates', () => {
  const attrs = getProductVariableAttributes({
    material: 'چوب راش طبیعی',
    ageGroup: '۲ تا ۶ سال',
    dimensionsCm: '۳۲ × ۱۶ × ۶ سانتی‌متر',
    attributes: [
      {
        id: 'a1',
        label: 'جنس اصلی',
        value: 'چوب راش گرجستان',
        group: 'جنس و ساخت',
        showOnStorefront: true,
      },
    ],
  });

  // جنس اصلی already exists -> should not duplicate; رده سنی و ابعاد بسته should be appended
  const labels = attrs.map((a) => a.label);
  assert.equal(labels.filter((l) => l.includes('جنس')).length, 1);
  assert.ok(labels.includes('رده سنی پیشنهادی'));
  assert.ok(labels.includes('ابعاد بسته'));
  assert.equal(
    findVariableAttributeValue({ attributes: attrs }, ['رده سنی']),
    '۲ تا ۶ سال'
  );
});

test('products without variants return empty active variants and null next variant', () => {
  const simpleProduct: Pick<Product, 'id' | 'variants'> = {
    id: 'prod-simple',
    variants: [],
  };
  assert.deepEqual(getActiveProductVariants(simpleProduct), []);
  assert.equal(pickNextUnusedVariant(simpleProduct, [], 'wh-central'), null);
});

test('formatVariantDisplayLabel combines color and size cleanly', () => {
  assert.equal(
    formatVariantDisplayLabel(SAMPLE_VARIANTS[0]),
    'رنگ خاکی و زیتونی · اندازه بزرگ (۱۰ تکه)'
  );
  assert.equal(
    formatVariantDisplayLabel({ title: 'نسخه ویژه', colorName: 'گردویی' }),
    'رنگ گردویی'
  );
  assert.equal(
    formatVariantDisplayLabel({ title: 'نسخه ویژه' }),
    'نسخه ویژه'
  );
});

test('applyVariantPriceDelta adjusts base price safely and floors at zero', () => {
  assert.equal(applyVariantPriceDelta(1_280_000, SAMPLE_VARIANTS[0]), 1_280_000);
  assert.equal(applyVariantPriceDelta(1_280_000, SAMPLE_VARIANTS[1]), 1_060_000);
  assert.equal(applyVariantPriceDelta(100_000, { priceDelta: -250_000 }), 0);
  assert.equal(applyVariantPriceDelta(950_000, null), 950_000);
});

test('invoice lines with same product but different variants remain distinct and support independent quantities', () => {
  const lines = [
    { productId: 'prod-rainbow', warehouseId: 'wh-central', variantId: 'v-green-l' },
  ];

  // Same product + same variant -> matches line 0
  assert.equal(
    findMatchingInvoiceLineIndex(lines, 'prod-rainbow', 'wh-central', 'v-green-l'),
    0
  );
  // Same product + DIFFERENT color/size variant -> distinct (-1)
  assert.equal(
    findMatchingInvoiceLineIndex(lines, 'prod-rainbow', 'wh-central', 'v-blue-m'),
    -1
  );
  // Next unused variant picks the second active variant (ignoring inactive)
  const next = pickNextUnusedVariant(
    { id: 'prod-rainbow', variants: SAMPLE_VARIANTS },
    lines,
    'wh-central'
  );
  assert.equal(next?.id, 'v-blue-m');

  // Stock resolution respects per-variant stock bounded by warehouse stock
  assert.equal(resolveLineAvailableStock(32, SAMPLE_VARIANTS[1]), 8);
  assert.equal(resolveLineAvailableStock(5, SAMPLE_VARIANTS[1]), 5);
  assert.equal(resolveLineAvailableStock(20, null), 20);
});
