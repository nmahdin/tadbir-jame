import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPartnerOrderSheetCatalog,
  checkPreOrderStockAvailability,
  generatePortalToken,
  validateB2BPreOrderSubmission,
} from './b2bPortalEngine';
import { INITIAL_PARTIES, INITIAL_PRICE_LISTS, INITIAL_PRODUCTS, INITIAL_STOCKS } from '../data/mockData';
import type { B2BPortalLink, B2BPreOrder } from './types';

const sampleLink: B2BPortalLink = {
  id: 'lnk-test',
  token: 'wt-sepehr-88a1',
  partnerId: 'party-sepehr',
  partnerName: 'فروشگاه بازی‌کده سپهر',
  priceListId: 'pl-wholesale-gold',
  priceListName: 'همکار سطح طلایی',
  warehouseId: 'wh-central',
  warehouseName: 'انبار مرکزی تهران',
  minOrderAmountToman: 5_000_000,
  active: true,
  createdAtJalali: '۱۴۰۴/۰۸/۰۱',
  expiresAtJalali: '۱۴۰۴/۱۲/۲۹',
  lastVisitJalali: '۱۴۰۴/۰۸/۲۱',
  ordersSubmittedCount: 3,
};

test('buildPartnerOrderSheetCatalog resolves exact partner tier price and live warehouse stock', () => {
  const sepehr = INITIAL_PARTIES.find((p) => p.id === 'party-sepehr') ?? null;
  const rows = buildPartnerOrderSheetCatalog(
    INITIAL_PRODUCTS,
    INITIAL_STOCKS,
    sepehr,
    INITIAL_PRICE_LISTS,
    sampleLink
  );

  assert.ok(rows.length > 0);
  const rainbow = rows.find((r) => r.product.id === 'prod-rainbow');
  assert.ok(rainbow, 'published rainbow product must be present');
  assert.equal(rainbow.unitPrice, 940_000);
  assert.equal(rainbow.retailReferencePrice, 1_280_000);
  assert.ok(rainbow.discountPercent > 20);
  assert.ok(rainbow.availableQty >= 0);
});

test('validateB2BPreOrderSubmission rejects orders below minOrderAmount and accepts valid orders', () => {
  const sepehr = INITIAL_PARTIES.find((p) => p.id === 'party-sepehr') ?? null;
  const rows = buildPartnerOrderSheetCatalog(
    INITIAL_PRODUCTS,
    INITIAL_STOCKS,
    sepehr,
    INITIAL_PRICE_LISTS,
    sampleLink
  );
  const rainbow = rows.find((r) => r.product.id === 'prod-rainbow')!;

  // Below minimum threshold (1 * 940,000 < 5,000,000)
  const tooSmall = validateB2BPreOrderSubmission(sampleLink, { [rainbow.product.id]: 1 }, rows);
  assert.equal(tooSmall.valid, false);
  assert.match(tooSmall.error ?? '', /حداقل مبلغ/);

  // Above available stock
  const tooMany = validateB2BPreOrderSubmission(
    sampleLink,
    { [rainbow.product.id]: rainbow.availableQty + 50 },
    rows
  );
  assert.equal(tooMany.valid, false);
  assert.match(tooMany.error ?? '', /موجودی لحظه‌ای/);

  // Valid order (6 * 940,000 = 5,640,000 >= 5,000,000)
  const validQty = Math.min(6, rainbow.availableQty);
  if (validQty * rainbow.unitPrice >= sampleLink.minOrderAmountToman) {
    const okRes = validateB2BPreOrderSubmission(sampleLink, { [rainbow.product.id]: validQty }, rows);
    assert.equal(okRes.valid, true);
    assert.equal(okRes.totalAmount, validQty * rainbow.unitPrice);
    assert.equal(okRes.lines.length, 1);
  }
});

test('checkPreOrderStockAvailability detects stock shortages accurately', () => {
  const preOrder: B2BPreOrder = {
    id: 'b2b-po-test',
    orderCode: 'B2B-1404-99',
    portalLinkId: sampleLink.id,
    partnerId: sampleLink.partnerId,
    partnerName: sampleLink.partnerName,
    priceListId: sampleLink.priceListId,
    priceListName: sampleLink.priceListName,
    warehouseId: 'wh-central',
    warehouseName: 'انبار مرکزی تهران',
    submittedDateJalali: '۱۴۰۴/۰۸/۲۱',
    requestedDeliveryJalali: '۱۴۰۴/۰۸/۲۵',
    status: 'pending_approval',
    items: [
      {
        id: 'l1',
        productId: 'prod-rainbow',
        sku: 'WT-101',
        productName: 'رنگین‌کمان چوبی',
        imageUrl: '',
        quantity: 999,
        unitPrice: 940_000,
        retailReferencePrice: 1_280_000,
        lineTotal: 999 * 940_000,
        pricingSourceLabel: 'همکار سطح طلایی',
      },
    ],
    totalAmount: 999 * 940_000,
  };

  const check = checkPreOrderStockAvailability(preOrder, INITIAL_STOCKS);
  assert.equal(check.allSufficient, false);
  assert.equal(check.shortages.length, 1);
  assert.equal(check.shortages[0].productId, 'prod-rainbow');
});

test('generatePortalToken creates clean deterministic URL-safe tokens', () => {
  const t = generatePortalToken('Sepehr Toys!', 40921);
  assert.match(t, /^wt-[a-z0-9]{1,6}-[a-z0-9]{4}$/);
});
