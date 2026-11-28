import { resolvePriceByMode } from './phase8Engines';
import { computeProductStockSummary } from './invoice';
import type {
  B2BPortalLink,
  B2BPreOrder,
  B2BPreOrderLine,
  Party,
  PriceList,
  Product,
  WarehouseStock,
} from './types';

export interface PartnerOrderSheetRow {
  product: Product;
  unitPrice: number;
  retailReferencePrice: number;
  discountPercent: number;
  pricingSourceLabel: string;
  availableQty: number;
  inStock: boolean;
}

/**
 * Computes live product pricing & real-time warehouse availability for a partner's B2B order sheet.
 */
export function buildPartnerOrderSheetCatalog(
  products: Product[],
  stocks: WarehouseStock[],
  party: Party | null,
  priceLists: PriceList[],
  link: B2BPortalLink
): PartnerOrderSheetRow[] {
  return products
    .filter((p) => p.status === 'published')
    .map((product) => {
      const resolved = resolvePriceByMode({
        mode: `pricelist:${link.priceListId}`,
        product,
        salesChannel: 'wholesale',
        quantity: 1,
        party,
        priceLists,
      });

      // Check stock in the designated portal warehouse (or fallback to overall stock if warehouseId === 'all')
      let availableQty = 0;
      if (link.warehouseId === 'all') {
        availableQty = computeProductStockSummary(stocks, product.id).availableQty;
      } else {
        const whRow = stocks.find(
          (s) => s.productId === product.id && s.warehouseId === link.warehouseId
        );
        availableQty = whRow ? Math.max(0, whRow.physicalQty - whRow.reservedQty) : 0;
      }

      const retail = product.pricing.retailStandardPrice;
      const discountPercent =
        retail > 0 && resolved.unitPrice < retail
          ? Math.round(((retail - resolved.unitPrice) / retail) * 100)
          : 0;

      return {
        product,
        unitPrice: resolved.unitPrice,
        retailReferencePrice: retail,
        discountPercent,
        pricingSourceLabel: resolved.sourceLabel,
        availableQty,
        inStock: availableQty > 0,
      };
    });
}

export interface B2BOrderValidationResult {
  valid: boolean;
  error?: string;
  lines: B2BPreOrderLine[];
  totalAmount: number;
  totalQty: number;
}

/**
 * Validates partner self-service draft quantities against live stock and minimum order amount.
 */
export function validateB2BPreOrderSubmission(
  link: B2BPortalLink,
  quantities: Record<string, number>,
  catalogRows: PartnerOrderSheetRow[]
): B2BOrderValidationResult {
  if (!link.active) {
    return {
      valid: false,
      error: 'این لینک اختصاصی همکار غیرفعال شده است و امکان ثبت پیش‌سفارش ندارد.',
      lines: [],
      totalAmount: 0,
      totalQty: 0,
    };
  }

  const lines: B2BPreOrderLine[] = [];
  let totalAmount = 0;
  let totalQty = 0;

  for (const row of catalogRows) {
    const rawQty = quantities[row.product.id] ?? 0;
    const qty = Math.max(0, Math.floor(rawQty));
    if (qty <= 0) continue;

    if (qty > row.availableQty) {
      return {
        valid: false,
        error: `تعداد درخواستی برای «${row.product.name}» (${qty} عدد) بیشتر از موجودی لحظه‌ای (${row.availableQty} عدد) است.`,
        lines: [],
        totalAmount: 0,
        totalQty: 0,
      };
    }

    const lineTotal = qty * row.unitPrice;
    totalAmount += lineTotal;
    totalQty += qty;

    lines.push({
      id: `b2b-line-${row.product.id}`,
      productId: row.product.id,
      sku: row.product.sku,
      productName: row.product.name,
      imageUrl: row.product.imageUrl,
      quantity: qty,
      unitPrice: row.unitPrice,
      retailReferencePrice: row.retailReferencePrice,
      lineTotal,
      pricingSourceLabel: row.pricingSourceLabel,
    });
  }

  if (lines.length === 0) {
    return {
      valid: false,
      error: 'لطفاً حداقل یک کالا را به برگه پیش‌سفارش اضافه کنید.',
      lines: [],
      totalAmount: 0,
      totalQty: 0,
    };
  }

  if (link.minOrderAmountToman > 0 && totalAmount < link.minOrderAmountToman) {
    return {
      valid: false,
      error: `حداقل مبلغ ثبت سفارش برای این همکار ${link.minOrderAmountToman.toLocaleString('fa-IR')} تومان است.`,
      lines,
      totalAmount,
      totalQty,
    };
  }

  return {
    valid: true,
    lines,
    totalAmount,
    totalQty,
  };
}

export interface PreOrderStockCheck {
  allSufficient: boolean;
  shortages: Array<{
    productId: string;
    productName: string;
    requestedQty: number;
    availableQty: number;
  }>;
}

/**
 * Verifies live warehouse stock for every item in a pending B2B pre-order prior to invoice conversion.
 */
export function checkPreOrderStockAvailability(
  preOrder: B2BPreOrder,
  stocks: WarehouseStock[]
): PreOrderStockCheck {
  const shortages: PreOrderStockCheck['shortages'] = [];

  for (const item of preOrder.items) {
    const whRow = stocks.find(
      (s) => s.productId === item.productId && s.warehouseId === preOrder.warehouseId
    );
    const availableQty = whRow ? Math.max(0, whRow.physicalQty - whRow.reservedQty) : 0;
    if (item.quantity > availableQty) {
      shortages.push({
        productId: item.productId,
        productName: item.productName,
        requestedQty: item.quantity,
        availableQty,
      });
    }
  }

  return {
    allSufficient: shortages.length === 0,
    shortages,
  };
}

/**
 * Generates a clean, URL-safe portal access token for a partner order sheet.
 */
export function generatePortalToken(partnerSlug: string, numericSeed: number): string {
  const safePrefix = partnerSlug
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 6) || 'b2b';
  const suffix = Math.abs(Math.floor(numericSeed)).toString(36).padStart(4, '0').slice(-4);
  return `wt-${safePrefix}-${suffix}`;
}
