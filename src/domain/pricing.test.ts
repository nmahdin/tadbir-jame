import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveUnitPrice } from './pricing';
import { formatToman, parseIntegerInput, toBackendCurrencyAmount } from './formatters';
import type { Party, PriceList, Product } from './types';

const samplePriceLists: PriceList[] = [
  {
    id: 'pl-retail',
    code: 'PL-RTL',
    name: 'خرده‌فروشی استاندارد',
    channel: 'retail',
    description: '',
    defaultDiscountPercent: 0,
    assignedPartiesCount: 10,
    active: true,
    updatedAtJalali: '۱۴۰۴/۰۸/۱۰',
  },
  {
    id: 'pl-wholesale-gold',
    code: 'PL-WHS-G',
    name: 'همکار طلایی',
    channel: 'wholesale',
    description: '',
    defaultDiscountPercent: 25,
    assignedPartiesCount: 4,
    active: true,
    updatedAtJalali: '۱۴۰۴/۰۸/۱۲',
  },
  {
    id: 'pl-wholesale-silver',
    code: 'PL-WHS-S',
    name: 'همکار نقره‌ای',
    channel: 'wholesale',
    description: '',
    defaultDiscountPercent: 18,
    assignedPartiesCount: 6,
    active: true,
    updatedAtJalali: '۱۴۰۴/۰۸/۱۲',
  },
];

const sampleProduct: Product = {
  id: 'prod-1',
  sku: 'WT-101',
  name: 'رنگین‌کمان چوبی مونته‌سوری ۱۰ تکه',
  englishName: 'Montessori Wooden Rainbow',
  categoryId: 'cat-1',
  categoryName: 'اسباب‌بازی مونته‌سوری',
  status: 'published',
  imageUrl: '',
  gallery: [],
  description: '',
  material: 'چوب راش',
  ageGroup: '۲ تا ۶ سال',
  dimensionsCm: '32x16x6',
  lowStockThreshold: 10,
  variants: [],
  attributes: [],
  pricing: {
    retailStandardPrice: 1_250_000,
    promotionalPrice: 1_120_000,
    promotionalLabel: 'جشنواره پاییزی',
    wholesalePartnerPrices: {
      'pl-wholesale-gold': 920_000,
      'pl-wholesale-silver': 1_000_000,
    },
    quantityTiers: [
      { minQty: 6, maxQty: 19, unitPrice: 950_000, channel: 'wholesale', label: '۶ تا ۱۹ عدد' },
      { minQty: 20, maxQty: null, unitPrice: 860_000, channel: 'wholesale', label: '۲۰ عدد به بالا' },
      { minQty: 3, maxQty: null, unitPrice: 1_080_000, channel: 'retail', label: 'پک ۳ عددی' },
    ],
    customerNegotiatedPrices: [
      {
        partyId: 'party-vip',
        partyName: 'فروشگاه بازی‌کده سپهر',
        unitPrice: 840_000,
        note: 'قرارداد فصلی پاییز',
      },
    ],
    lastPurchasePrice: 610_000,
    averageInventoryValuation: 595_000,
    supplierPrices: [],
    purchaseHistory: [],
  },
  seo: { metaTitle: '', metaDescription: '', slug: 'rainbow' },
  updatedAtJalali: '۱۴۰۴/۰۸/۲۰',
};

const partnerVip: Party = {
  id: 'party-vip',
  code: 'PT-201',
  name: 'فروشگاه بازی‌کده سپهر',
  contactPerson: 'مهدی کریمی',
  type: 'partner_store',
  categoryLabel: 'فروشگاه همکار',
  phone: '09121112233',
  city: 'تهران',
  address: 'تهران',
  priceListId: 'pl-wholesale-gold',
  priceListName: 'همکار طلایی',
  balanceToman: 0,
  creditLimitToman: 50_000_000,
};

const partnerGold: Party = {
  ...partnerVip,
  id: 'party-gold',
  name: 'دارکوب',
};

test('resolves promotional price for retail qty 1', () => {
  const res = resolveUnitPrice({
    product: sampleProduct,
    salesChannel: 'retail',
    quantity: 1,
    priceLists: samplePriceLists,
  });
  assert.equal(res.unitPrice, 1_120_000);
  assert.equal(res.source, 'promotional');
});

test('resolves retail quantity tier when qty meets threshold', () => {
  const res = resolveUnitPrice({
    product: sampleProduct,
    salesChannel: 'retail',
    quantity: 3,
    priceLists: samplePriceLists,
  });
  assert.equal(res.unitPrice, 1_080_000);
  assert.equal(res.source, 'quantity_tier');
});

test('resolves customer-specific negotiated price with highest precedence', () => {
  const res = resolveUnitPrice({
    product: sampleProduct,
    salesChannel: 'wholesale',
    quantity: 2,
    party: partnerVip,
    priceLists: samplePriceLists,
  });
  assert.equal(res.unitPrice, 840_000);
  assert.equal(res.source, 'customer_negotiated');
});

test('resolves wholesale partner price list for small qty and upgrades to bulk tier at 20+', () => {
  const resSmall = resolveUnitPrice({
    product: sampleProduct,
    salesChannel: 'wholesale',
    quantity: 4,
    party: partnerGold,
    priceLists: samplePriceLists,
  });
  assert.equal(resSmall.unitPrice, 920_000);
  assert.equal(resSmall.source, 'wholesale_pricelist');

  const resBulk = resolveUnitPrice({
    product: sampleProduct,
    salesChannel: 'wholesale',
    quantity: 25,
    party: partnerGold,
    priceLists: samplePriceLists,
  });
  assert.equal(resBulk.unitPrice, 860_000);
  assert.equal(resBulk.source, 'quantity_tier');
});

test('formats and parses Persian Toman integers cleanly without mixing Rial', () => {
  assert.equal(formatToman(1_250_000), '۱٬۲۵۰٬۰۰۰ تومان');
  assert.equal(parseIntegerInput('۱٬۲۵۰٬۰۰۰'), 1_250_000);
  assert.equal(
    toBackendCurrencyAmount(100_000, {
      displayUnit: 'IRT',
      storageUnit: 'IRR',
      conversionFactorToStorage: 10,
      labelFa: 'تومان',
    }),
    1_000_000
  );
});
