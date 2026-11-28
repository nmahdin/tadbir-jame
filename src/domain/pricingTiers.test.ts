import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAutoTierLadder,
  computeTierUnitPrice,
  validateQuantityTiers,
} from './pricingTiers';
import type { QuantityPriceTier } from './types';

test('computeTierUnitPrice handles fixed_price, percent_discount, and amount_discount accurately', () => {
  assert.equal(
    computeTierUnitPrice({ pricingMode: 'fixed_price', value: 850_000, unitPrice: 850_000 }, 1_000_000),
    850_000
  );
  assert.equal(
    computeTierUnitPrice({ pricingMode: 'percent_discount', value: 15, unitPrice: 0 }, 1_000_000),
    850_000
  );
  assert.equal(
    computeTierUnitPrice({ pricingMode: 'amount_discount', value: 120_000, unitPrice: 0 }, 1_000_000),
    880_000
  );
});

test('validateQuantityTiers detects overlapping and inverted ranges', () => {
  const tiers: QuantityPriceTier[] = [
    { minQty: 5, maxQty: 15, unitPrice: 900_000, channel: 'wholesale', label: 'پله ۱', active: true },
    { minQty: 10, maxQty: 20, unitPrice: 850_000, channel: 'wholesale', label: 'پله ۲', active: true },
    { minQty: 25, maxQty: 20, unitPrice: 800_000, channel: 'retail', label: 'پله ۳', active: true },
  ];
  const issues = validateQuantityTiers(tiers, 1_000_000);
  assert.equal(issues.length, 2);
  assert.ok(issues.some((i) => i.message.includes('تداخل')));
  assert.ok(issues.some((i) => i.message.includes('حداکثر تعداد')));
});

test('buildAutoTierLadder generates non-overlapping valid tiers with decreasing prices', () => {
  const ladder = buildAutoTierLadder(1_000_000, 'wholesale');
  assert.equal(ladder.length, 3);
  const issues = validateQuantityTiers(ladder, 1_000_000);
  assert.equal(issues.length, 0);
  assert.ok(ladder[0].unitPrice > ladder[1].unitPrice);
  assert.ok(ladder[1].unitPrice > ladder[2].unitPrice);
});
