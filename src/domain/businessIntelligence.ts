/**
 * Pure Business Intelligence & Operations Engines
 * - What-If Commercial Decision Simulator (Price change, Bulk purchase, Partner discount)
 * - Cashflow Forecast Engine (14/30/60-day liquidity projection)
 * - Anomaly & Irregularity Detection Engine
 * - Bundle Stock & Margin Calculator
 * - Effective Supplier Offer Cost Calculator
 * - Catalog Data Quality Audit Engine
 * - Basket Affinity & Complementary Product Analyzer
 * - Product Revision Field Diff Engine
 */

import { addJalaliDays, compareJalaliDates, CURRENT_JALALI_TODAY } from './jalali';
import { computeProductStockSummary } from './invoice';
import { buildDueCalendarItems } from './operationsIntelligence';
import type {
  FinancialAccount,
  FinancialTransaction,
  Product,
  ProductBundle,
  ProductRevisionSnapshot,
  PurchaseInvoice,
  SalesInvoice,
  WarehouseStock,
} from './types';

/* -------------------------------------------------------------------------- */
/* 1. What-If Commercial Decision Simulator                                   */
/* -------------------------------------------------------------------------- */

export interface PriceWhatIfResult {
  currentPrice: number;
  simulatedPrice: number;
  unitCost: number;
  currentMarginPercent: number;
  simulatedMarginPercent: number;
  marginDeltaPoints: number;
  currentMonthlyProfit: number;
  simulatedMonthlyProfit: number;
  monthlyProfitDelta: number;
  projectedMonthlyUnits: number;
}

export function simulatePriceChange(params: {
  currentPrice: number;
  unitCost: number;
  monthlyUnitsBaseline: number;
  priceChangePercent: number; // e.g., +10 or -10
  demandElasticity?: number; // e.g. -0.35 means +10% price -> -3.5% volume
}): PriceWhatIfResult {
  const currentPrice = Math.max(1, Math.round(params.currentPrice));
  const unitCost = Math.max(0, Math.round(params.unitCost));
  const baseUnits = Math.max(1, Math.round(params.monthlyUnitsBaseline));
  const elasticity = params.demandElasticity ?? -0.3;

  const simulatedPrice = Math.max(
    1,
    Math.round(currentPrice * (1 + params.priceChangePercent / 100))
  );
  const currentMarginPercent =
    Math.round(((currentPrice - unitCost) / currentPrice) * 1000) / 10;
  const simulatedMarginPercent =
    Math.round(((simulatedPrice - unitCost) / simulatedPrice) * 1000) / 10;

  const volumeMultiplier = Math.max(0.2, 1 + (params.priceChangePercent / 100) * elasticity);
  const projectedMonthlyUnits = Math.max(1, Math.round(baseUnits * volumeMultiplier));

  const currentMonthlyProfit = (currentPrice - unitCost) * baseUnits;
  const simulatedMonthlyProfit = (simulatedPrice - unitCost) * projectedMonthlyUnits;

  return {
    currentPrice,
    simulatedPrice,
    unitCost,
    currentMarginPercent,
    simulatedMarginPercent,
    marginDeltaPoints: Math.round((simulatedMarginPercent - currentMarginPercent) * 10) / 10,
    currentMonthlyProfit,
    simulatedMonthlyProfit,
    monthlyProfitDelta: simulatedMonthlyProfit - currentMonthlyProfit,
    projectedMonthlyUnits,
  };
}

export interface BulkPurchaseWhatIfResult {
  totalPurchaseCost: number;
  immediateCashNeeded: number;
  deferredPayable: number;
  currentLiquidCash: number;
  postPurchaseLiquidCash: number;
  newWeightedAverageCost: number;
  breakEvenUnitsAtRetail: number;
  cashCoverageAlert: boolean;
}

export function simulateBulkPurchase(params: {
  orderQty: number;
  unitCost: number;
  upfrontPercent: number; // 0..100
  currentStockQty: number;
  currentAvgCost: number;
  retailPrice: number;
  currentLiquidCash: number;
}): BulkPurchaseWhatIfResult {
  const qty = Math.max(1, Math.round(params.orderQty));
  const cost = Math.max(0, Math.round(params.unitCost));
  const upfrontPct = Math.min(100, Math.max(0, params.upfrontPercent));
  const totalPurchaseCost = qty * cost;
  const immediateCashNeeded = Math.round((totalPurchaseCost * upfrontPct) / 100);
  const deferredPayable = Math.max(0, totalPurchaseCost - immediateCashNeeded);
  const postPurchaseLiquidCash = params.currentLiquidCash - immediateCashNeeded;

  const prevQty = Math.max(0, params.currentStockQty);
  const newWeightedAverageCost =
    prevQty + qty > 0
      ? Math.round((prevQty * params.currentAvgCost + qty * cost) / (prevQty + qty))
      : cost;

  const retailUnit = Math.max(1, Math.round(params.retailPrice));
  const breakEvenUnitsAtRetail = Math.ceil(totalPurchaseCost / retailUnit);

  return {
    totalPurchaseCost,
    immediateCashNeeded,
    deferredPayable,
    currentLiquidCash: params.currentLiquidCash,
    postPurchaseLiquidCash,
    newWeightedAverageCost,
    breakEvenUnitsAtRetail,
    cashCoverageAlert: postPurchaseLiquidCash < 5_000_000,
  };
}

export interface PartnerDiscountWhatIfResult {
  grossOrderRevenue: number;
  discountAmount: number;
  netOrderRevenue: number;
  totalCogs: number;
  netGrossProfit: number;
  marginPercent: number;
  isBelowSafeMargin: boolean;
}

export function simulatePartnerDiscount(params: {
  baseUnitPrice: number;
  unitCost: number;
  quantity: number;
  discountPercent: number;
  safeMarginFloorPercent?: number;
}): PartnerDiscountWhatIfResult {
  const qty = Math.max(1, Math.round(params.quantity));
  const grossOrderRevenue = qty * Math.max(0, Math.round(params.baseUnitPrice));
  const pct = Math.min(80, Math.max(0, params.discountPercent));
  const discountAmount = Math.round((grossOrderRevenue * pct) / 100);
  const netOrderRevenue = Math.max(0, grossOrderRevenue - discountAmount);
  const totalCogs = qty * Math.max(0, Math.round(params.unitCost));
  const netGrossProfit = netOrderRevenue - totalCogs;
  const marginPercent =
    netOrderRevenue > 0 ? Math.round((netGrossProfit / netOrderRevenue) * 1000) / 10 : 0;
  const floor = params.safeMarginFloorPercent ?? 18;

  return {
    grossOrderRevenue,
    discountAmount,
    netOrderRevenue,
    totalCogs,
    netGrossProfit,
    marginPercent,
    isBelowSafeMargin: marginPercent < floor,
  };
}

/* -------------------------------------------------------------------------- */
/* 2. Cashflow Liquidity Forecast                                             */
/* -------------------------------------------------------------------------- */

export interface CashflowForecastPoint {
  dateJalali: string;
  shortLabel: string;
  inflow: number;
  outflow: number;
  netChange: number;
  projectedBalance: number;
}

export interface CashflowForecastSummary {
  startingBalance: number;
  endingBalance: number;
  lowestBalance: number;
  lowestBalanceDate: string;
  totalExpectedInflow: number;
  totalExpectedOutflow: number;
  netCashflow: number;
  points: CashflowForecastPoint[];
}

export function computeCashflowForecast(params: {
  financialAccounts: FinancialAccount[];
  invoices: SalesInvoice[];
  purchaseInvoices: PurchaseInvoice[];
  transactions: FinancialTransaction[];
  horizonDays: 14 | 30 | 60;
  todayJalali?: string;
}): CashflowForecastSummary {
  const today = params.todayJalali || CURRENT_JALALI_TODAY;
  const startingBalance = params.financialAccounts
    .filter((a) => a.status === 'active')
    .reduce((s, a) => s + a.balanceToman, 0);

  const dueItems = buildDueCalendarItems({
    invoices: params.invoices,
    purchaseInvoices: params.purchaseInvoices,
    transactions: params.transactions,
    todayJalali: today,
  });

  const endDate = addJalaliDays(today, params.horizonDays);
  const stepDays = params.horizonDays === 60 ? 5 : params.horizonDays === 30 ? 3 : 2;
  const points: CashflowForecastPoint[] = [];

  let running = startingBalance;
  let totalExpectedInflow = 0;
  let totalExpectedOutflow = 0;
  let lowestBalance = startingBalance;
  let lowestBalanceDate = today;

  // Include overdue items in the first bucket (today) as immediate backlog if settled
  for (let offset = 0; offset <= params.horizonDays; offset += stepDays) {
    const bucketStart = offset === 0 ? '0000/00/00' : addJalaliDays(today, offset - stepDays + 1);
    const bucketEnd = offset === 0 ? today : addJalaliDays(today, Math.min(offset, params.horizonDays));

    let inflow = 0;
    let outflow = 0;

    for (const item of dueItems) {
      if (compareJalaliDates(item.dueDateJalali, endDate) > 0) continue;
      const inBucket =
        offset === 0
          ? compareJalaliDates(item.dueDateJalali, today) <= 0
          : compareJalaliDates(item.dueDateJalali, bucketStart) >= 0 &&
            compareJalaliDates(item.dueDateJalali, bucketEnd) <= 0;
      if (!inBucket) continue;
      if (item.direction === 'receivable') inflow += item.amount;
      else outflow += item.amount;
    }

    const netChange = inflow - outflow;
    running += netChange;
    totalExpectedInflow += inflow;
    totalExpectedOutflow += outflow;

    if (running < lowestBalance) {
      lowestBalance = running;
      lowestBalanceDate = bucketEnd;
    }

    const parts = bucketEnd.split('/');
    points.push({
      dateJalali: bucketEnd,
      shortLabel: parts.length === 3 ? `${parts[1]}/${parts[2]}` : bucketEnd,
      inflow,
      outflow,
      netChange,
      projectedBalance: running,
    });
  }

  return {
    startingBalance,
    endingBalance: running,
    lowestBalance,
    lowestBalanceDate,
    totalExpectedInflow,
    totalExpectedOutflow,
    netCashflow: totalExpectedInflow - totalExpectedOutflow,
    points,
  };
}

/* -------------------------------------------------------------------------- */
/* 3. Anomaly & Irregularity Detection Engine                                 */
/* -------------------------------------------------------------------------- */

export interface OperationalAnomaly {
  id: string;
  severity: 'high' | 'medium' | 'low';
  category: 'pricing' | 'payment' | 'inventory' | 'receivable';
  title: string;
  description: string;
  documentRef: string;
  documentId: string;
  docType: 'sales_invoice' | 'purchase_invoice' | 'product' | 'warehouse';
  routePath: string;
  detectedMetric: string;
}

export function detectOperationalAnomalies(params: {
  products: Product[];
  invoices: SalesInvoice[];
  stocks: WarehouseStock[];
  transactions: FinancialTransaction[];
  todayJalali?: string;
}): OperationalAnomaly[] {
  const today = params.todayJalali || CURRENT_JALALI_TODAY;
  const anomalies: OperationalAnomaly[] = [];
  const productMap = new Map(params.products.map((p) => [p.id, p]));

  // Rule A: Abnormally low unit price or excessive discount on issued/draft sales invoices
  for (const inv of params.invoices) {
    for (const item of inv.items) {
      const prod = productMap.get(item.productId);
      if (!prod) continue;
      const cost = prod.pricing.averageInventoryValuation;
      const retail = prod.pricing.retailStandardPrice;
      const effectivePrice =
        item.discountMode === 'percent'
          ? Math.round(item.unitPrice * (1 - item.discountValue / 100))
          : Math.max(0, item.unitPrice - Math.round(item.discountValue / Math.max(1, item.quantity)));

      if (effectivePrice <= cost * 1.05) {
        anomalies.push({
          id: `anom-lowprice-${inv.id}-${item.id}`,
          severity: 'high',
          category: 'pricing',
          title: `قیمت فروش بسیار نزدیک به بهای تمام‌شده در ${inv.invoiceNumber}`,
          description: `کالای «${item.productName}» با نرخ مؤثر کمتر از ۱۰۵٪ بهای تمام‌شده انبار ثبت شده است.`,
          documentRef: inv.invoiceNumber,
          documentId: inv.id,
          docType: 'sales_invoice',
          routePath: `/sales/invoices/${inv.id}`,
          detectedMetric: `فروش ${effectivePrice.toLocaleString('en-US')} / بها ${cost.toLocaleString('en-US')}`,
        });
      } else if (
        item.priceSource === 'manual_override' &&
        retail > 0 &&
        effectivePrice < retail * 0.72
      ) {
        anomalies.push({
          id: `anom-override-${inv.id}-${item.id}`,
          severity: 'medium',
          category: 'pricing',
          title: `تغییر دستی قیمت بیش از ۲۸٪ زیر نرخ استاندارد در ${inv.invoiceNumber}`,
          description: `برای «${item.productName}» تخفیف/ویرایش دستی قابل‌توجه اعمال شده و نیازمند بازبینی مدیر فروش است.`,
          documentRef: inv.invoiceNumber,
          documentId: inv.id,
          docType: 'sales_invoice',
          routePath: `/sales/invoices/${inv.id}`,
          detectedMetric: `اختلاف ${Math.round(((retail - effectivePrice) / retail) * 100)}٪`,
        });
      }
    }

    // Rule B: Overdue high-balance invoice
    if (
      inv.status === 'issued' &&
      inv.remainingAmount >= 3_000_000 &&
      compareJalaliDates(inv.dueDateJalali, today) < 0
    ) {
      anomalies.push({
        id: `anom-overdue-${inv.id}`,
        severity: 'high',
        category: 'receivable',
        title: `فاکتور سررسیدگذشته با مانده قابل‌توجه (${inv.invoiceNumber})`,
        description: `مطالبه از ${inv.partyName} از تاریخ سررسید ${inv.dueDateJalali} عبور کرده است.`,
        documentRef: inv.invoiceNumber,
        documentId: inv.id,
        docType: 'sales_invoice',
        routePath: `/sales/invoices/${inv.id}`,
        detectedMetric: `${inv.remainingAmount.toLocaleString('en-US')} تومان`,
      });
    }
  }

  // Rule C: Potential duplicate receipts/payments (same party + same amount + same date)
  const txGroups = new Map<string, FinancialTransaction[]>();
  for (const tr of params.transactions) {
    const key = `${tr.type}|${tr.partyName}|${tr.amount}|${tr.dateJalali}`;
    const list = txGroups.get(key) ?? [];
    list.push(tr);
    txGroups.set(key, list);
  }
  for (const [, list] of txGroups.entries()) {
    if (list.length >= 2) {
      const sample = list[0];
      anomalies.push({
        id: `anom-duptx-${sample.id}`,
        severity: 'high',
        category: 'payment',
        title: `احتمال ثبت تکراری تراکنش مالی برای ${sample.partyName}`,
        description: `${list.length} تراکنش هم‌مبلغ در تاریخ ${sample.dateJalali} ثبت شده است؛ لطفاً فیش بانکی بررسی شود.`,
        documentRef: sample.referenceCode,
        documentId: sample.id,
        docType: 'sales_invoice',
        routePath: '/finance/transactions',
        detectedMetric: `${list.length} مورد هم‌مبلغ`,
      });
    }
  }

  // Rule D: Unexpected inventory anomaly (zero available with high reserved or reserved > 50% physical)
  for (const prod of params.products) {
    const st = computeProductStockSummary(params.stocks, prod.id);
    if (st.reservedQty > st.physicalQty) {
      anomalies.push({
        id: `anom-inv-neg-${prod.id}`,
        severity: 'high',
        category: 'inventory',
        title: `اختلاف بحرانی موجودی رزرو و فیزیکی: ${prod.name}`,
        description: `تعداد رزرو (${st.reservedQty}) از کل موجودی فیزیکی (${st.physicalQty}) بیشتر شده است.`,
        documentRef: prod.sku,
        documentId: prod.id,
        docType: 'product',
        routePath: `/products/${prod.id}/edit`,
        detectedMetric: `رزرو ${st.reservedQty} / فیزیکی ${st.physicalQty}`,
      });
    } else if (st.availableQty === 0 && prod.status === 'published') {
      anomalies.push({
        id: `anom-inv-oos-${prod.id}`,
        severity: 'medium',
        category: 'inventory',
        title: `محصول منتشرشده با موجودی قابل فروش صفر: ${prod.name}`,
        description: `این محصول همچنان در وضعیت منتشرشده قرار دارد اما موجودی قابل فروش آن به صفر رسیده است.`,
        documentRef: prod.sku,
        documentId: prod.id,
        docType: 'product',
        routePath: `/products/${prod.id}/edit`,
        detectedMetric: `فیزیکی ${st.physicalQty} / رزرو ${st.reservedQty}`,
      });
    }
  }

  const order = { high: 0, medium: 1, low: 2 };
  return anomalies.sort((a, b) => order[a.severity] - order[b.severity]);
}

/* -------------------------------------------------------------------------- */
/* 4. Product Bundles Calculator (Separate Component Stock Integrity)         */
/* -------------------------------------------------------------------------- */

export interface BundleEvaluation {
  bundle: ProductBundle;
  componentDetails: Array<{
    productId: string;
    productName: string;
    sku: string;
    imageUrl: string;
    qtyPerBundle: number;
    availableStock: number;
    maxBundlesFromThisComponent: number;
    componentRetailPrice: number;
    componentUnitCost: number;
  }>;
  availableBundleUnits: number;
  limitingProductName: string;
  sumOfRetailPrices: number;
  bundleSavingsAmount: number;
  bundleSavingsPercent: number;
  totalComponentCost: number;
  bundleGrossProfit: number;
  bundleMarginPercent: number;
}

export function evaluateProductBundle(
  bundle: ProductBundle,
  products: Product[],
  stocks: WarehouseStock[]
): BundleEvaluation {
  const details = bundle.components.map((comp) => {
    const prod = products.find((p) => p.id === comp.productId);
    const stock = prod ? computeProductStockSummary(stocks, prod.id) : { availableQty: 0 };
    const req = Math.max(1, comp.quantity);
    const maxFromComp = Math.floor(stock.availableQty / req);
    return {
      productId: comp.productId,
      productName: prod?.name ?? 'کالای نامشخص',
      sku: prod?.sku ?? '—',
      imageUrl: prod?.imageUrl ?? '',
      qtyPerBundle: req,
      availableStock: stock.availableQty,
      maxBundlesFromThisComponent: maxFromComp,
      componentRetailPrice: prod?.pricing.retailStandardPrice ?? 0,
      componentUnitCost: prod?.pricing.averageInventoryValuation ?? 0,
    };
  });

  const availableBundleUnits =
    details.length > 0 ? Math.min(...details.map((d) => d.maxBundlesFromThisComponent)) : 0;
  const limiting = details.find((d) => d.maxBundlesFromThisComponent === availableBundleUnits);

  const sumOfRetailPrices = details.reduce(
    (s, d) => s + d.componentRetailPrice * d.qtyPerBundle,
    0
  );
  const totalComponentCost = details.reduce(
    (s, d) => s + d.componentUnitCost * d.qtyPerBundle,
    0
  );
  const bundleSavingsAmount = Math.max(0, sumOfRetailPrices - bundle.bundlePrice);
  const bundleSavingsPercent =
    sumOfRetailPrices > 0 ? Math.round((bundleSavingsAmount / sumOfRetailPrices) * 1000) / 10 : 0;
  const bundleGrossProfit = bundle.bundlePrice - totalComponentCost;
  const bundleMarginPercent =
    bundle.bundlePrice > 0 ? Math.round((bundleGrossProfit / bundle.bundlePrice) * 1000) / 10 : 0;

  return {
    bundle,
    componentDetails: details,
    availableBundleUnits,
    limitingProductName: limiting?.productName ?? '—',
    sumOfRetailPrices,
    bundleSavingsAmount,
    bundleSavingsPercent,
    totalComponentCost,
    bundleGrossProfit,
    bundleMarginPercent,
  };
}

/* -------------------------------------------------------------------------- */
/* 5. Effective Supplier Offer Cost Calculator                                */
/* -------------------------------------------------------------------------- */

export interface SupplierOfferInput {
  supplierId: string;
  supplierName: string;
  unitPrice: number;
  leadTimeDays: number;
  shippingPerUnit: number;
  paymentTermDays: number; // e.g., 0 = cash, 30 = 30-day credit
  minOrderQty: number;
  reliabilityScore: number; // 0..100
}

export interface EvaluatedSupplierOffer extends SupplierOfferInput {
  financingBenefitPerUnit: number;
  leadTimeDelayPenaltyPerUnit: number;
  effectiveUnitCost: number;
  totalOrderEffectiveCost: number;
  isRecommended: boolean;
}

export function evaluateSupplierOffers(
  offers: SupplierOfferInput[],
  orderQuantity: number,
  monthlyCostOfCapitalPercent = 3
): EvaluatedSupplierOffer[] {
  const qty = Math.max(1, Math.round(orderQuantity));
  const dailyRate = monthlyCostOfCapitalPercent / 100 / 30;

  const evaluated = offers.map((offer) => {
    const financingBenefitPerUnit = Math.round(offer.unitPrice * dailyRate * offer.paymentTermDays);
    // Modest carrying/stockout risk penalty for slower lead time (> 4 days)
    const extraDays = Math.max(0, offer.leadTimeDays - 4);
    const leadTimeDelayPenaltyPerUnit = Math.round(offer.unitPrice * 0.002 * extraDays);
    const effectiveUnitCost = Math.max(
      1,
      Math.round(
        offer.unitPrice +
          offer.shippingPerUnit +
          leadTimeDelayPenaltyPerUnit -
          financingBenefitPerUnit
      )
    );
    return {
      ...offer,
      financingBenefitPerUnit,
      leadTimeDelayPenaltyPerUnit,
      effectiveUnitCost,
      totalOrderEffectiveCost: effectiveUnitCost * qty,
      isRecommended: false,
    };
  });

  if (evaluated.length > 0) {
    evaluated.sort((a, b) => a.effectiveUnitCost - b.effectiveUnitCost);
    evaluated[0].isRecommended = true;
  }
  return evaluated;
}

/* -------------------------------------------------------------------------- */
/* 6. Catalog Data Quality Audit Engine                                       */
/* -------------------------------------------------------------------------- */

export interface CatalogQualityIssue {
  code: 'missing_image' | 'short_description' | 'missing_attributes' | 'invalid_sku' | 'invalid_price';
  severity: 'error' | 'warning';
  label: string;
}

export interface ProductQualityAuditRow {
  productId: string;
  sku: string;
  name: string;
  status: Product['status'];
  imageUrl: string;
  score: number; // 0..100
  issues: CatalogQualityIssue[];
}

export function auditCatalogQuality(products: Product[]): ProductQualityAuditRow[] {
  const skuCounts = new Map<string, number>();
  for (const p of products) {
    const norm = p.sku.trim().toUpperCase();
    skuCounts.set(norm, (skuCounts.get(norm) ?? 0) + 1);
  }

  return products
    .map((p) => {
      const issues: CatalogQualityIssue[] = [];
      const normSku = p.sku.trim().toUpperCase();

      if (!p.imageUrl || p.imageUrl.trim().length < 5) {
        issues.push({ code: 'missing_image', severity: 'error', label: 'فاقد تصویر اصلی' });
      }
      if (!p.description || p.description.trim().length < 40) {
        issues.push({
          code: 'short_description',
          severity: 'warning',
          label: 'توضیحات محصول ناکافی (کمتر از ۴۰ کاراکتر)',
        });
      }
      if (!p.attributes || p.attributes.length < 3) {
        issues.push({
          code: 'missing_attributes',
          severity: 'warning',
          label: 'ویژگی‌های فنی ضروری ناقص (کمتر از ۳ ویژگی)',
        });
      }
      if (!normSku || normSku.length < 4 || (skuCounts.get(normSku) ?? 0) > 1) {
        issues.push({
          code: 'invalid_sku',
          severity: 'error',
          label: (skuCounts.get(normSku) ?? 0) > 1 ? 'کد SKU تکراری' : 'کد SKU نامعتبر',
        });
      }
      if (
        p.pricing.retailStandardPrice <= 0 ||
        p.pricing.retailStandardPrice <= p.pricing.averageInventoryValuation
      ) {
        issues.push({
          code: 'invalid_price',
          severity: 'error',
          label: 'قیمت فروش نامعتبر یا پایین‌تر از بهای تمام‌شده',
        });
      }

      const penalty = issues.reduce((s, i) => s + (i.severity === 'error' ? 25 : 15), 0);
      return {
        productId: p.id,
        sku: p.sku,
        name: p.name,
        status: p.status,
        imageUrl: p.imageUrl,
        score: Math.max(0, 100 - penalty),
        issues,
      };
    })
    .sort((a, b) => a.score - b.score);
}

/* -------------------------------------------------------------------------- */
/* 7. Basket Affinity & Complementary Products Engine                         */
/* -------------------------------------------------------------------------- */

export interface BasketAffinityPair {
  pairKey: string;
  productAId: string;
  productAName: string;
  productAImage: string;
  productBId: string;
  productBName: string;
  productBImage: string;
  coOccurrenceCount: number;
  supportPercent: number;
  confidencePercent: number;
  combinedRetailPrice: number;
  suggestedBundlePrice: number;
}

export function analyzeBasketAffinity(
  invoices: SalesInvoice[],
  products: Product[]
): BasketAffinityPair[] {
  const validInvoices = invoices.filter((inv) => inv.status !== 'cancelled' && inv.items.length >= 2);
  const totalOrders = Math.max(1, invoices.filter((inv) => inv.status !== 'cancelled').length);
  const prodMap = new Map(products.map((p) => [p.id, p]));

  const singleCounts = new Map<string, number>();
  const pairCounts = new Map<string, { a: string; b: string; count: number }>();

  for (const inv of validInvoices) {
    const uniqueIds = Array.from(new Set(inv.items.map((i) => i.productId))).sort();
    for (const id of uniqueIds) {
      singleCounts.set(id, (singleCounts.get(id) ?? 0) + 1);
    }
    for (let i = 0; i < uniqueIds.length; i++) {
      for (let j = i + 1; j < uniqueIds.length; j++) {
        const a = uniqueIds[i];
        const b = uniqueIds[j];
        const key = `${a}__${b}`;
        const prev = pairCounts.get(key);
        pairCounts.set(key, { a, b, count: (prev?.count ?? 0) + 1 });
      }
    }
  }

  const pairs: BasketAffinityPair[] = [];
  for (const [key, entry] of pairCounts.entries()) {
    const prodA = prodMap.get(entry.a);
    const prodB = prodMap.get(entry.b);
    if (!prodA || !prodB) continue;
    const baseCount = Math.max(1, singleCounts.get(entry.a) ?? 1);
    const combinedRetailPrice =
      prodA.pricing.retailStandardPrice + prodB.pricing.retailStandardPrice;
    pairs.push({
      pairKey: key,
      productAId: prodA.id,
      productAName: prodA.name,
      productAImage: prodA.imageUrl,
      productBId: prodB.id,
      productBName: prodB.name,
      productBImage: prodB.imageUrl,
      coOccurrenceCount: entry.count,
      supportPercent: Math.round((entry.count / totalOrders) * 100),
      confidencePercent: Math.min(100, Math.round((entry.count / baseCount) * 100)),
      combinedRetailPrice,
      suggestedBundlePrice: Math.round((combinedRetailPrice * 0.9) / 10_000) * 10_000,
    });
  }

  return pairs.sort(
    (a, b) => b.coOccurrenceCount - a.coOccurrenceCount || b.confidencePercent - a.confidencePercent
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Product Revision Diff Utility                                           */
/* -------------------------------------------------------------------------- */

export interface RevisionFieldDiff {
  fieldLabel: string;
  oldValue: string;
  newValue: string;
}

export function diffProductSnapshots(
  older: ProductRevisionSnapshot,
  newer: ProductRevisionSnapshot
): RevisionFieldDiff[] {
  const diffs: RevisionFieldDiff[] = [];
  if (older.name !== newer.name) {
    diffs.push({ fieldLabel: 'نام محصول', oldValue: older.name, newValue: newer.name });
  }
  if (older.sku !== newer.sku) {
    diffs.push({ fieldLabel: 'کد SKU', oldValue: older.sku, newValue: newer.sku });
  }
  if (older.status !== newer.status) {
    diffs.push({ fieldLabel: 'وضعیت انتشار', oldValue: older.status, newValue: newer.status });
  }
  if (older.retailStandardPrice !== newer.retailStandardPrice) {
    diffs.push({
      fieldLabel: 'قیمت خرده‌فروشی',
      oldValue: `${older.retailStandardPrice.toLocaleString('en-US')} تومان`,
      newValue: `${newer.retailStandardPrice.toLocaleString('en-US')} تومان`,
    });
  }
  if (older.promotionalPrice !== newer.promotionalPrice) {
    diffs.push({
      fieldLabel: 'قیمت فروش ویژه',
      oldValue: older.promotionalPrice ? `${older.promotionalPrice.toLocaleString('en-US')} تومان` : 'غیرفعال',
      newValue: newer.promotionalPrice ? `${newer.promotionalPrice.toLocaleString('en-US')} تومان` : 'غیرفعال',
    });
  }
  if (older.description !== newer.description) {
    diffs.push({
      fieldLabel: 'توضیحات معرفی',
      oldValue: older.description.slice(0, 60) || '—',
      newValue: newer.description.slice(0, 60) || '—',
    });
  }
  if (older.attributesCount !== newer.attributesCount) {
    diffs.push({
      fieldLabel: 'تعداد ویژگی‌های فنی',
      oldValue: String(older.attributesCount),
      newValue: String(newer.attributesCount),
    });
  }
  return diffs;
}
