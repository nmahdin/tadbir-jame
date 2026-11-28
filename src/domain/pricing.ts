import type {
  Party,
  PriceList,
  Product,
  ResolvedPriceResult,
  SalesChannel,
} from './types';
import { formatPersianNumber } from './formatters';
import { computeTierUnitPrice } from './pricingTiers';

export interface ResolvePriceParams {
  product: Product;
  salesChannel: SalesChannel;
  quantity: number;
  party?: Party | null;
  priceLists: PriceList[];
}

/**
 * Pure domain pricing resolution engine.
 *
 * Precedence order:
 * 1. Customer-specific negotiated price (for selected party)
 * 2. Quantity-tier pricing matching sales channel (or 'all') and quantity range
 * 3. Wholesale / partner price list assigned to customer (or default wholesale list in wholesale mode)
 * 4. Active promotional price (retail mode)
 * 5. Standard retail price
 */
export function resolveUnitPrice(params: ResolvePriceParams): ResolvedPriceResult {
  const { product, salesChannel, quantity, party, priceLists } = params;
  const safeQty = Math.max(1, Math.floor(quantity));
  const pricing = product.pricing;
  const baseRetail = pricing.retailStandardPrice;

  // 1. Customer-specific negotiated price
  if (party) {
    const negotiated = pricing.customerNegotiatedPrices.find(
      (entry) => entry.partyId === party.id
    );
    if (negotiated) {
      return {
        unitPrice: negotiated.unitPrice,
        baseReferencePrice: baseRetail,
        source: 'customer_negotiated',
        sourceLabel: 'قیمت توافقی اختصاصی مشتری',
        explanation: negotiated.note
          ? `قیمت توافقی ثبت‌شده برای ${party.name} (${negotiated.note})`
          : `قیمت توافقی اختصاصی برای ${party.name}`,
      };
    }
  }

  // 2. Quantity-tier pricing (pick highest qualifying active tier for this channel)
  const matchingTiers = pricing.quantityTiers
    .filter((tier) => {
      if (tier.active === false) return false;
      const channelMatches = tier.channel === 'all' || tier.channel === salesChannel;
      const listMatches = !tier.priceListId || tier.priceListId === party?.priceListId;
      const meetsMin = safeQty >= tier.minQty;
      const meetsMax = tier.maxQty === null || safeQty <= tier.maxQty;
      return channelMatches && listMatches && meetsMin && meetsMax;
    })
    .map((tier) => ({
      tier,
      effectivePrice: computeTierUnitPrice(tier, baseRetail),
    }))
    .sort((a, b) => b.tier.minQty - a.tier.minQty);

  const bestTierMatch = matchingTiers[0];

  // Determine applicable partner price list (if wholesale or party has an assigned wholesale list)
  let partnerPriceCandidate: { unitPrice: number; priceList: PriceList } | null = null;
  if (salesChannel === 'wholesale') {
    const targetListId = party?.priceListId ?? 'pl-wholesale-silver';
    const priceList = priceLists.find((pl) => pl.id === targetListId && pl.active);
    if (priceList) {
      const explicitPrice = pricing.wholesalePartnerPrices[priceList.id];
      let computedPrice: number;
      if (typeof explicitPrice === 'number' && explicitPrice > 0) {
        computedPrice = explicitPrice;
      } else if (priceList.strategy === 'cost_plus_margin' && pricing.averageInventoryValuation > 0) {
        const markup = priceList.defaultMarkupPercent ?? 25;
        computedPrice = Math.round((pricing.averageInventoryValuation * (100 + markup)) / 100);
      } else {
        computedPrice = Math.round((baseRetail * (100 - priceList.defaultDiscountPercent)) / 100);
      }
      partnerPriceCandidate = { unitPrice: computedPrice, priceList };
    }
  }

  // In wholesale mode, if a quantity tier gives an even better price than the partner list, apply the tier!
  if (
    bestTierMatch &&
    (!partnerPriceCandidate || bestTierMatch.effectivePrice <= partnerPriceCandidate.unitPrice)
  ) {
    return {
      unitPrice: bestTierMatch.effectivePrice,
      baseReferencePrice: baseRetail,
      source: 'quantity_tier',
      sourceLabel: `قیمت پلکانی (${formatPersianNumber(bestTierMatch.tier.minQty)}+ عدد)`,
      explanation: `اعمال خودکار پله تعدادی «${bestTierMatch.tier.label}» برای سفارش ${formatPersianNumber(safeQty)} عدد`,
      tierMinQty: bestTierMatch.tier.minQty,
    };
  }

  // 3. Wholesale / partner price list
  if (partnerPriceCandidate) {
    return {
      unitPrice: partnerPriceCandidate.unitPrice,
      baseReferencePrice: baseRetail,
      source: 'wholesale_pricelist',
      sourceLabel: `لیست قیمت ${partnerPriceCandidate.priceList.name}`,
      explanation: party
        ? `بر اساس لیست قیمت تخصیص‌یافته به ${party.name} (${partnerPriceCandidate.priceList.name})`
        : `قیمت پیش‌فرض فروش عمده (${partnerPriceCandidate.priceList.name})`,
      priceListId: partnerPriceCandidate.priceList.id,
    };
  }

  // 4. Promotional retail price
  if (salesChannel === 'retail' && pricing.promotionalPrice !== null && pricing.promotionalPrice < baseRetail) {
    return {
      unitPrice: pricing.promotionalPrice,
      baseReferencePrice: baseRetail,
      source: 'promotional',
      sourceLabel: 'قیمت فروش ویژه',
      explanation: pricing.promotionalLabel
        ? `قیمت تخفیف‌خورده کمپین «${pricing.promotionalLabel}»`
        : 'قیمت فروش ویژه فعال برای کانال خرده‌فروشی',
    };
  }

  // 5. Standard retail price
  return {
    unitPrice: baseRetail,
    baseReferencePrice: baseRetail,
    source: 'standard_retail',
    sourceLabel: 'قیمت خرده‌فروشی استاندارد',
    explanation: 'قیمت پایه فروش تک در لیست استاندارد وودزی تویز',
  };
}
