import type { InvoiceLineItem, Product, ProductAttribute, ProductVariant } from './types';

export interface VariantColorPreset {
  name: string;
  hex: string;
}

export const VARIANT_COLOR_PRESETS: VariantColorPreset[] = [
  { name: 'طبیعی راش', hex: '#D9B382' },
  { name: 'گردویی تیره', hex: '#7A5230' },
  { name: 'خاکی و زیتونی', hex: '#6B8E5A' },
  { name: 'آبی آسمانی', hex: '#4F86C6' },
  { name: 'سفالی گرم', hex: '#C96A4B' },
  { name: 'زرد عسلی', hex: '#E2AE3B' },
  { name: 'کرم شیری', hex: '#EFE6D5' },
  { name: 'پالت پاستلی', hex: '#9B8CE8' },
];

export const VARIANT_SIZE_PRESETS: string[] = [
  'کوچک (S)',
  'متوسط (M)',
  'بزرگ (L)',
  'ویژه / آموزشی (XL)',
  'تک‌سایز',
];

/**
 * Normalizes product variable attributes:
 * Returns dynamic attributes and ensures legacy material / ageGroup / dimensionsCm
 * fields appear cleanly as variable attributes if not already defined.
 */
export function getProductVariableAttributes(product: Pick<Product, 'attributes' | 'material' | 'ageGroup' | 'dimensionsCm'>): ProductAttribute[] {
  const existing = [...(product.attributes ?? [])];
  const hasLabel = (keywords: string[]) =>
    existing.some((attr) =>
      keywords.some((kw) => attr.label.trim().toLowerCase().includes(kw.toLowerCase()))
    );

  const prepended: ProductAttribute[] = [];

  if (product.material?.trim() && !hasLabel(['جنس اصلی', 'جنس چوب', 'نوع چوب'])) {
    prepended.push({
      id: 'legacy-attr-material',
      label: 'جنس اصلی',
      value: product.material.trim(),
      group: 'جنس و ساخت',
      showOnStorefront: true,
    });
  }

  if (product.ageGroup?.trim() && !hasLabel(['رده سنی'])) {
    prepended.push({
      id: 'legacy-attr-age',
      label: 'رده سنی پیشنهادی',
      value: product.ageGroup.trim(),
      group: 'آموزشی',
      showOnStorefront: true,
    });
  }

  if (product.dimensionsCm?.trim() && !hasLabel(['ابعاد بسته', 'ابعاد'])) {
    prepended.push({
      id: 'legacy-attr-dimensions',
      label: 'ابعاد بسته',
      value: product.dimensionsCm.trim(),
      group: 'مشخصات فیزیکی',
      showOnStorefront: true,
    });
  }

  return [...prepended, ...existing];
}

/**
 * Looks up a variable attribute value by one or more Persian label keywords.
 */
export function findVariableAttributeValue(
  product: Pick<Product, 'attributes' | 'material' | 'ageGroup' | 'dimensionsCm'>,
  keywords: string[]
): string | null {
  const all = getProductVariableAttributes(product);
  const found = all.find((attr) =>
    keywords.some((kw) => attr.label.trim().toLowerCase().includes(kw.toLowerCase()))
  );
  return found?.value?.trim() || null;
}

/**
 * Returns active variants for a product (empty array when the product has no variants).
 */
export function getActiveProductVariants(product: Pick<Product, 'variants'>): ProductVariant[] {
  return (product.variants ?? []).filter((v) => v.active !== false);
}

/**
 * Formats a concise human-readable label combining color and size for a variant.
 */
export function formatVariantDisplayLabel(variant: Pick<ProductVariant, 'title' | 'colorName' | 'sizeLabel'>): string {
  const parts: string[] = [];
  if (variant.colorName?.trim()) parts.push(`رنگ ${variant.colorName.trim()}`);
  if (variant.sizeLabel?.trim()) parts.push(`اندازه ${variant.sizeLabel.trim()}`);
  if (parts.length > 0) return parts.join(' · ');
  return variant.title?.trim() || 'مدل استاندارد';
}

/**
 * Applies a variant's integer Toman priceDelta on top of a base resolved unit price,
 * floored safely at 0 Toman.
 */
export function applyVariantPriceDelta(
  baseUnitPrice: number,
  variant?: Pick<ProductVariant, 'priceDelta'> | null
): number {
  const delta = variant?.priceDelta ?? 0;
  return Math.max(0, Math.round(baseUnitPrice + delta));
}

/**
 * Finds an existing invoice line matching (productId, warehouseId, variantId).
 * Different variants (different color/size) of the same product intentionally stay
 * as separate line items with independent quantities.
 */
export function findMatchingInvoiceLineIndex(
  items: Array<Pick<InvoiceLineItem, 'productId' | 'warehouseId' | 'variantId'>>,
  productId: string,
  warehouseId: string,
  variantId?: string
): number {
  const normalizedTarget = variantId ?? null;
  return items.findIndex(
    (li) =>
      li.productId === productId &&
      li.warehouseId === warehouseId &&
      (li.variantId ?? null) === normalizedTarget
  );
}

/**
 * Picks the next unused active variant for a product in the current invoice so adding
 * the same multi-variant product again immediately adds a distinct color/size row
 * when available, or returns the first active variant if all are already present.
 */
export function pickNextUnusedVariant(
  product: Pick<Product, 'id' | 'variants'>,
  items: Array<Pick<InvoiceLineItem, 'productId' | 'warehouseId' | 'variantId'>>,
  warehouseId: string
): ProductVariant | null {
  const active = getActiveProductVariants(product);
  if (active.length === 0) return null;

  const usedIds = new Set(
    items
      .filter((li) => li.productId === product.id && li.warehouseId === warehouseId && li.variantId)
      .map((li) => li.variantId!)
  );

  return active.find((v) => !usedIds.has(v.id)) ?? active[0];
}

/**
 * Resolves effective available stock for a line item, taking variant stock into account
 * when configured on the variant while staying bounded by the warehouse stock.
 */
export function resolveLineAvailableStock(
  warehouseAvailableQty: number,
  variant?: Pick<ProductVariant, 'stockQty'> | null
): number {
  const safeWh = Math.max(0, Math.floor(warehouseAvailableQty));
  if (variant && typeof variant.stockQty === 'number' && Number.isFinite(variant.stockQty)) {
    return Math.max(0, Math.min(safeWh, Math.floor(variant.stockQty)));
  }
  return safeWh;
}
