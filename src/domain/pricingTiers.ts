import type { QuantityPriceTier, TierPricingMode } from './types';
import { formatPersianNumber } from './formatters';

export interface TierValidationIssue {
  tierIndex: number;
  message: string;
}

/**
 * Computes the effective integer Toman unit price for a quantity tier
 * given a base reference price (retail or wholesale list base).
 */
export function computeTierUnitPrice(
  tier: Pick<QuantityPriceTier, 'unitPrice' | 'pricingMode' | 'value'>,
  basePrice: number
): number {
  const safeBase = Math.max(0, Math.round(basePrice));
  const mode: TierPricingMode = tier.pricingMode ?? 'fixed_price';
  const val = typeof tier.value === 'number' ? tier.value : tier.unitPrice;

  if (mode === 'percent_discount') {
    const clampedPct = Math.min(95, Math.max(0, val));
    return Math.max(0, Math.round((safeBase * (100 - clampedPct)) / 100));
  }
  if (mode === 'amount_discount') {
    return Math.max(0, Math.round(safeBase - Math.max(0, val)));
  }
  return Math.max(0, Math.round(val || tier.unitPrice));
}

/**
 * Validates a list of quantity tiers for inverted ranges, overlaps within the same channel,
 * or non-positive unit prices.
 */
export function validateQuantityTiers(
  tiers: QuantityPriceTier[],
  basePrice: number
): TierValidationIssue[] {
  const issues: TierValidationIssue[] = [];

  tiers.forEach((tier, idx) => {
    if (!Number.isFinite(tier.minQty) || tier.minQty < 2) {
      issues.push({
        tierIndex: idx,
        message: `پله ${formatPersianNumber(idx + 1)}: حداقل تعداد باید حداقل ۲ عدد باشد.`,
      });
    }
    if (tier.maxQty !== null && tier.maxQty < tier.minQty) {
      issues.push({
        tierIndex: idx,
        message: `پله ${formatPersianNumber(idx + 1)}: حداکثر تعداد نمی‌تواند از حداقل تعداد کمتر باشد.`,
      });
    }
    const effectivePrice = computeTierUnitPrice(tier, basePrice);
    if (effectivePrice <= 0) {
      issues.push({
        tierIndex: idx,
        message: `پله ${formatPersianNumber(idx + 1)}: قیمت نهایی هر واحد باید بزرگ‌تر از صفر باشد.`,
      });
    }
  });

  // Check range overlaps within compatible channels for active tiers
  for (let i = 0; i < tiers.length; i++) {
    const a = tiers[i];
    if (a.active === false) continue;
    const aMax = a.maxQty ?? Number.POSITIVE_INFINITY;
    for (let j = i + 1; j < tiers.length; j++) {
      const b = tiers[j];
      if (b.active === false) continue;
      const sameChannel =
        a.channel === b.channel || a.channel === 'all' || b.channel === 'all';
      const samePriceList = (a.priceListId ?? null) === (b.priceListId ?? null);
      if (!sameChannel || !samePriceList) continue;
      const bMax = b.maxQty ?? Number.POSITIVE_INFINITY;
      const overlaps = a.minQty <= bMax && b.minQty <= aMax;
      if (overlaps) {
        issues.push({
          tierIndex: j,
          message: `تداخل بازه تعدادی بین پله ${formatPersianNumber(i + 1)} و پله ${formatPersianNumber(j + 1)}.`,
        });
      }
    }
  }

  return issues;
}

/**
 * Generates a clean non-overlapping 3-step quantity ladder preset from a base price.
 */
export function buildAutoTierLadder(
  basePrice: number,
  channel: 'all' | 'retail' | 'wholesale' = 'wholesale'
): QuantityPriceTier[] {
  const specs: Array<{ minQty: number; maxQty: number | null; pct: number; label: string }> =
    channel === 'retail'
      ? [
          { minQty: 2, maxQty: 4, pct: 5, label: 'پک ۲ تا ۴ عددی (۵٪ تخفیف)' },
          { minQty: 5, maxQty: 9, pct: 10, label: 'پک ۵ تا ۹ عددی (۱۰٪ تخفیف)' },
          { minQty: 10, maxQty: null, pct: 15, label: '۱۰ عدد به بالا (۱۵٪ تخفیف)' },
        ]
      : [
          { minQty: 6, maxQty: 14, pct: 18, label: 'کارتن ۶ تا ۱۴ عدد (۱۸٪ تخفیف)' },
          { minQty: 15, maxQty: 29, pct: 24, label: 'سفارش ۱۵ تا ۲۹ عدد (۲۴٪ تخفیف)' },
          { minQty: 30, maxQty: null, pct: 30, label: 'عمده ۳۰ عدد به بالا (۳۰٪ تخفیف)' },
        ];

  return specs.map((s, idx) => ({
    id: `tier-auto-${Date.now().toString(36)}-${idx}`,
    minQty: s.minQty,
    maxQty: s.maxQty,
    pricingMode: 'percent_discount',
    value: s.pct,
    unitPrice: computeTierUnitPrice({ pricingMode: 'percent_discount', value: s.pct, unitPrice: 0 }, basePrice),
    channel,
    active: true,
    label: s.label,
  }));
}
