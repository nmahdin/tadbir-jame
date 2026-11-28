/**
 * Pure Operational Intelligence & Financial Planning Engines
 * - Receivables & Payables Due-Date Calendar
 * - Product Profitability & Cost-Margin Analysis
 * - Smart Inventory Reorder Point (ROP) Engine
 * - Supplier Performance Comparison Engine
 */

import { compareJalaliDates, CURRENT_JALALI_TODAY, parseJalaliDate } from './jalali';
import { calculateLineItem, computeProductStockSummary } from './invoice';
import { reconcileSettlementStages } from './settlement';
import type {
  FinancialTransaction,
  Party,
  Product,
  PurchaseInvoice,
  SalesInvoice,
  WarehouseStock,
} from './types';

/* -------------------------------------------------------------------------- */
/* 1. Due-Date Calendar (Receivables & Payables)                              */
/* -------------------------------------------------------------------------- */

export interface DueCalendarItem {
  id: string;
  direction: 'receivable' | 'payable';
  sourceKind: 'sales_invoice' | 'purchase_invoice' | 'pending_transaction';
  sourceId: string;
  documentNumber: string;
  title: string;
  partyName: string;
  partyId?: string;
  dueDateJalali: string;
  amount: number;
  status: 'overdue' | 'due_today' | 'upcoming';
  stageLabel?: string;
  routePath: string;
}

export function buildDueCalendarItems(params: {
  invoices: SalesInvoice[];
  purchaseInvoices: PurchaseInvoice[];
  transactions: FinancialTransaction[];
  todayJalali?: string;
}): DueCalendarItem[] {
  const today = params.todayJalali || CURRENT_JALALI_TODAY;
  const items: DueCalendarItem[] = [];

  const classifyStatus = (dueDate: string): DueCalendarItem['status'] => {
    const cmp = compareJalaliDates(dueDate, today);
    if (cmp < 0) return 'overdue';
    if (cmp === 0) return 'due_today';
    return 'upcoming';
  };

  // Sales invoices -> Receivables
  for (const inv of params.invoices) {
    if (inv.status !== 'issued' || inv.remainingAmount <= 0) continue;

    if (inv.settlementPlan && inv.settlementPlan.length > 0) {
      const reconciled = reconcileSettlementStages({
        stages: inv.settlementPlan,
        totalDocumentAmount: inv.netTotal,
        totalPaidAmount: inv.paidAmount,
        todayJalali: today,
      });
      for (const stg of reconciled.stages) {
        if (stg.remainingAmount <= 0) continue;
        items.push({
          id: `due-sales-${inv.id}-${stg.id}`,
          direction: 'receivable',
          sourceKind: 'sales_invoice',
          sourceId: inv.id,
          documentNumber: inv.invoiceNumber,
          title: `دریافت ${stg.title}`,
          partyName: inv.partyName,
          partyId: inv.partyId,
          dueDateJalali: stg.dueDateJalali,
          amount: stg.remainingAmount,
          status: classifyStatus(stg.dueDateJalali),
          stageLabel: stg.title,
          routePath: `/sales/invoices/${inv.id}`,
        });
      }
    } else {
      items.push({
        id: `due-sales-${inv.id}`,
        direction: 'receivable',
        sourceKind: 'sales_invoice',
        sourceId: inv.id,
        documentNumber: inv.invoiceNumber,
        title: `مانده فاکتور فروش ${inv.invoiceNumber}`,
        partyName: inv.partyName,
        partyId: inv.partyId,
        dueDateJalali: inv.dueDateJalali,
        amount: inv.remainingAmount,
        status: classifyStatus(inv.dueDateJalali),
        routePath: `/sales/invoices/${inv.id}`,
      });
    }
  }

  // Purchase invoices -> Payables
  for (const po of params.purchaseInvoices) {
    const remaining = Math.max(0, po.totalAmount - po.paidAmount);
    if (remaining <= 0) continue;

    if (po.settlementPlan && po.settlementPlan.length > 0) {
      const reconciled = reconcileSettlementStages({
        stages: po.settlementPlan,
        totalDocumentAmount: po.totalAmount,
        totalPaidAmount: po.paidAmount,
        todayJalali: today,
      });
      for (const stg of reconciled.stages) {
        if (stg.remainingAmount <= 0) continue;
        items.push({
          id: `due-po-${po.id}-${stg.id}`,
          direction: 'payable',
          sourceKind: 'purchase_invoice',
          sourceId: po.id,
          documentNumber: po.purchaseNumber,
          title: `پرداخت ${stg.title}`,
          partyName: po.supplierName,
          partyId: po.supplierId,
          dueDateJalali: stg.dueDateJalali,
          amount: stg.remainingAmount,
          status: classifyStatus(stg.dueDateJalali),
          stageLabel: stg.title,
          routePath: `/purchasing/invoices/${po.id}`,
        });
      }
    } else {
      const due = po.dueDateJalali || po.dateJalali;
      items.push({
        id: `due-po-${po.id}`,
        direction: 'payable',
        sourceKind: 'purchase_invoice',
        sourceId: po.id,
        documentNumber: po.purchaseNumber,
        title: `تسویه سند خرید ${po.purchaseNumber}`,
        partyName: po.supplierName,
        partyId: po.supplierId,
        dueDateJalali: due,
        amount: remaining,
        status: classifyStatus(due),
        routePath: `/purchasing/invoices/${po.id}`,
      });
    }
  }

  // Pending standalone transactions (e.g., cheques / pending bills not linked to a sales/purchase doc)
  for (const tr of params.transactions) {
    if (tr.status !== 'pending') continue;
    if (tr.relatedDocType === 'sales_invoice' || tr.relatedDocType === 'purchase_invoice') continue;
    const isReceivable = tr.type === 'receipt';
    items.push({
      id: `due-tr-${tr.id}`,
      direction: isReceivable ? 'receivable' : 'payable',
      sourceKind: 'pending_transaction',
      sourceId: tr.id,
      documentNumber: tr.referenceCode,
      title: tr.title,
      partyName: tr.partyName,
      partyId: tr.partyId,
      dueDateJalali: tr.dateJalali,
      amount: tr.amount,
      status: classifyStatus(tr.dateJalali),
      routePath: '/finance/transactions',
    });
  }

  return items.sort((a, b) => compareJalaliDates(a.dueDateJalali, b.dueDateJalali));
}

export function groupDueItemsByDay(
  items: DueCalendarItem[],
  year: number,
  month: number
): Record<number, DueCalendarItem[]> {
  const map: Record<number, DueCalendarItem[]> = {};
  for (const item of items) {
    const parsed = parseJalaliDate(item.dueDateJalali);
    if (!parsed || parsed.year !== year || parsed.month !== month) continue;
    if (!map[parsed.day]) map[parsed.day] = [];
    map[parsed.day].push(item);
  }
  return map;
}

/* -------------------------------------------------------------------------- */
/* 2. Product Profitability & Cost-Margin Analysis                            */
/* -------------------------------------------------------------------------- */

export interface ProductProfitabilityRow {
  productId: string;
  sku: string;
  name: string;
  categoryName: string;
  imageUrl: string;
  retailPrice: number;
  wholesaleGoldPrice: number;
  unitCostAvg: number;
  lastPurchaseCost: number;
  retailUnitProfit: number;
  retailMarginPercent: number;
  wholesaleMarginPercent: number;
  unitsSold: number;
  realizedRevenue: number;
  realizedCogs: number;
  realizedGrossProfit: number;
  realizedMarginPercent: number;
  availableStock: number;
  inventoryPotentialProfit: number;
}

export function computeProductProfitability(params: {
  products: Product[];
  invoices: SalesInvoice[];
  stocks: WarehouseStock[];
  channelFilter?: 'all' | 'retail' | 'wholesale';
}): ProductProfitabilityRow[] {
  const channel = params.channelFilter ?? 'all';
  const issuedInvoices = params.invoices.filter(
    (inv) => inv.status === 'issued' && (channel === 'all' || inv.salesChannel === channel)
  );

  // Aggregate actual sales per productId
  const salesMap = new Map<string, { units: number; revenue: number }>();
  for (const inv of issuedInvoices) {
    // Apportion invoice-level discount ratio cleanly across lines
    const preInvoiceNet = inv.items.reduce((s, li) => s + calculateLineItem(li).netTotal, 0);
    const invoiceFactor = preInvoiceNet > 0 ? inv.netTotal / preInvoiceNet : 1;
    for (const li of inv.items) {
      const lineNet = Math.round(calculateLineItem(li).netTotal * invoiceFactor);
      const prev = salesMap.get(li.productId) ?? { units: 0, revenue: 0 };
      salesMap.set(li.productId, {
        units: prev.units + li.quantity,
        revenue: prev.revenue + lineNet,
      });
    }
  }

  return params.products.map((prod) => {
    const unitCostAvg = Math.max(0, prod.pricing.averageInventoryValuation);
    const lastPurchaseCost = Math.max(0, prod.pricing.lastPurchasePrice);
    const retailPrice = Math.max(0, prod.pricing.retailStandardPrice);
    const wholesaleGoldPrice =
      prod.pricing.wholesalePartnerPrices['pl-wholesale-gold'] ?? Math.round(retailPrice * 0.78);

    const retailUnitProfit = retailPrice - unitCostAvg;
    const retailMarginPercent =
      retailPrice > 0 ? Math.round((retailUnitProfit / retailPrice) * 1000) / 10 : 0;
    const wholesaleMarginPercent =
      wholesaleGoldPrice > 0
        ? Math.round(((wholesaleGoldPrice - unitCostAvg) / wholesaleGoldPrice) * 1000) / 10
        : 0;

    const sold = salesMap.get(prod.id) ?? { units: 0, revenue: 0 };
    const realizedCogs = sold.units * unitCostAvg;
    const realizedGrossProfit = sold.revenue - realizedCogs;
    const realizedMarginPercent =
      sold.revenue > 0 ? Math.round((realizedGrossProfit / sold.revenue) * 1000) / 10 : retailMarginPercent;

    const stockSummary = computeProductStockSummary(params.stocks, prod.id);
    const inventoryPotentialProfit = stockSummary.availableQty * Math.max(0, retailUnitProfit);

    return {
      productId: prod.id,
      sku: prod.sku,
      name: prod.name,
      categoryName: prod.categoryName,
      imageUrl: prod.imageUrl,
      retailPrice,
      wholesaleGoldPrice,
      unitCostAvg,
      lastPurchaseCost,
      retailUnitProfit,
      retailMarginPercent,
      wholesaleMarginPercent,
      unitsSold: sold.units,
      realizedRevenue: sold.revenue,
      realizedCogs,
      realizedGrossProfit,
      realizedMarginPercent,
      availableStock: stockSummary.availableQty,
      inventoryPotentialProfit,
    };
  });
}

/* -------------------------------------------------------------------------- */
/* 3. Smart Inventory Reorder Point (ROP) Suggestions                         */
/* -------------------------------------------------------------------------- */

export type ReorderUrgency = 'critical' | 'reorder_now' | 'watch' | 'healthy';

export interface ReorderSuggestion {
  productId: string;
  sku: string;
  name: string;
  categoryName: string;
  imageUrl: string;
  availableQty: number;
  reservedQty: number;
  lowStockThreshold: number;
  dailyVelocity: number;
  leadTimeDays: number;
  safetyStock: number;
  reorderPoint: number;
  daysOfCover: number;
  urgency: ReorderUrgency;
  recommendedOrderQty: number;
  preferredSupplierId: string | null;
  preferredSupplierName: string;
  unitCost: number;
  estimatedOrderBudget: number;
}

export function computeReorderSuggestions(params: {
  products: Product[];
  stocks: WarehouseStock[];
  invoices: SalesInvoice[];
  safetyBufferDays?: number;
  targetCoverDays?: number;
}): ReorderSuggestion[] {
  const safetyDays = Math.max(2, Math.min(30, params.safetyBufferDays ?? 7));
  const targetDays = Math.max(14, Math.min(90, params.targetCoverDays ?? 30));

  // Derive 30-day sales demand per product from issued invoices (with realistic floor)
  const sold30Map = new Map<string, number>();
  for (const inv of params.invoices) {
    if (inv.status !== 'issued') continue;
    for (const li of inv.items) {
      sold30Map.set(li.productId, (sold30Map.get(li.productId) ?? 0) + li.quantity);
    }
  }

  const urgencyWeight: Record<ReorderUrgency, number> = {
    critical: 0,
    reorder_now: 1,
    watch: 2,
    healthy: 3,
  };

  return params.products
    .map((prod) => {
      const stock = computeProductStockSummary(params.stocks, prod.id);
      const soldRecent = sold30Map.get(prod.id) ?? 0;
      // Blend actual invoice velocity with catalog baseline so dormant SKUs still have sensible ROP
      const monthlyDemand = Math.max(soldRecent * 2, prod.lowStockThreshold * 1.4, 6);
      const dailyVelocity = Math.round((monthlyDemand / 30) * 100) / 100;

      // Pick fastest/lowest-cost supplier as preferred
      const sortedSuppliers = [...prod.pricing.supplierPrices].sort(
        (a, b) => a.unitCost - b.unitCost || a.leadTimeDays - b.leadTimeDays
      );
      const preferred = sortedSuppliers[0] ?? null;
      const leadTimeDays = preferred?.leadTimeDays ?? 7;
      const unitCost = preferred?.unitCost ?? prod.pricing.lastPurchasePrice;

      const safetyStock = Math.max(
        Math.ceil(dailyVelocity * safetyDays),
        Math.ceil(prod.lowStockThreshold * 0.6)
      );
      const reorderPoint = Math.max(
        prod.lowStockThreshold,
        Math.ceil(dailyVelocity * leadTimeDays) + safetyStock
      );

      const daysOfCover =
        dailyVelocity > 0 ? Math.floor(stock.availableQty / dailyVelocity) : 999;

      let urgency: ReorderUrgency;
      if (stock.availableQty === 0 || stock.availableQty <= Math.ceil(safetyStock * 0.5)) {
        urgency = 'critical';
      } else if (stock.availableQty <= reorderPoint) {
        urgency = 'reorder_now';
      } else if (stock.availableQty <= Math.ceil(reorderPoint * 1.35)) {
        urgency = 'watch';
      } else {
        urgency = 'healthy';
      }

      const targetStock = Math.ceil(dailyVelocity * (targetDays + leadTimeDays));
      const rawDeficit = Math.max(0, targetStock - stock.availableQty);
      // Round reorder qty to clean multiples of 5 units when > 0
      const recommendedOrderQty =
        urgency === 'healthy'
          ? 0
          : Math.max(5, Math.ceil(Math.max(rawDeficit, prod.lowStockThreshold) / 5) * 5);

      return {
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        categoryName: prod.categoryName,
        imageUrl: prod.imageUrl,
        availableQty: stock.availableQty,
        reservedQty: stock.reservedQty,
        lowStockThreshold: prod.lowStockThreshold,
        dailyVelocity,
        leadTimeDays,
        safetyStock,
        reorderPoint,
        daysOfCover,
        urgency,
        recommendedOrderQty,
        preferredSupplierId: preferred?.supplierId ?? null,
        preferredSupplierName: preferred?.supplierName ?? 'تأمین‌کننده عمومی',
        unitCost,
        estimatedOrderBudget: recommendedOrderQty * unitCost,
      };
    })
    .sort((a, b) => urgencyWeight[a.urgency] - urgencyWeight[b.urgency] || a.daysOfCover - b.daysOfCover);
}

/* -------------------------------------------------------------------------- */
/* 4. Supplier Performance Comparison Engine                                  */
/* -------------------------------------------------------------------------- */

export interface SupplierPerformanceMetrics {
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  city: string;
  contactPerson: string;
  phone: string;
  purchaseOrdersCount: number;
  totalUnitsPurchased: number;
  totalPurchaseVolume: number;
  totalPaidToSupplier: number;
  payableBalance: number;
  settlementRatioPercent: number;
  suppliedSkusCount: number;
  avgLeadTimeDays: number;
  avgUnitCost: number;
  bestPriceSkusCount: number;
  priceCompetitivenessScore: number; // 0..100
  speedScore: number; // 0..100
  overallScore: number; // 0..100
  lastPurchaseDateJalali: string;
}

export function computeSupplierPerformance(params: {
  parties: Party[];
  products: Product[];
  purchaseInvoices: PurchaseInvoice[];
}): SupplierPerformanceMetrics[] {
  const suppliers = params.parties.filter((p) => p.type === 'supplier');

  // Precompute lowest supplier cost per product for price competitiveness scoring
  const productMinCost = new Map<string, number>();
  for (const prod of params.products) {
    if (prod.pricing.supplierPrices.length > 0) {
      const minC = Math.min(...prod.pricing.supplierPrices.map((sp) => sp.unitCost));
      productMinCost.set(prod.id, minC);
    }
  }

  return suppliers
    .map((sup) => {
      const supPos = params.purchaseInvoices.filter((po) => po.supplierId === sup.id);
      const purchaseOrdersCount = supPos.length;
      const totalPurchaseVolume = supPos.reduce((s, po) => s + po.totalAmount, 0);
      const totalPaidToSupplier = supPos.reduce((s, po) => s + po.paidAmount, 0);
      const totalUnitsPurchased = supPos.reduce(
        (s, po) => s + po.items.reduce((ls, li) => ls + li.quantity, 0),
        0
      );
      const payableBalance = Math.abs(Math.min(0, sup.balanceToman));
      const settlementRatioPercent =
        totalPurchaseVolume > 0
          ? Math.min(100, Math.round((totalPaidToSupplier / totalPurchaseVolume) * 100))
          : 100;

      // Catalog quotes from this supplier
      const catalogOffers: Array<{ productId: string; unitCost: number; leadTimeDays: number }> = [];
      for (const prod of params.products) {
        for (const sp of prod.pricing.supplierPrices) {
          if (sp.supplierId === sup.id) {
            catalogOffers.push({
              productId: prod.id,
              unitCost: sp.unitCost,
              leadTimeDays: sp.leadTimeDays,
            });
          }
        }
      }

      const suppliedSkusCount = catalogOffers.length;
      const avgLeadTimeDays =
        suppliedSkusCount > 0
          ? Math.round(
              (catalogOffers.reduce((s, o) => s + o.leadTimeDays, 0) / suppliedSkusCount) * 10
            ) / 10
          : 7;
      const avgUnitCost =
        suppliedSkusCount > 0
          ? Math.round(catalogOffers.reduce((s, o) => s + o.unitCost, 0) / suppliedSkusCount)
          : 0;

      let bestPriceSkusCount = 0;
      let priceScoreSum = 0;
      for (const offer of catalogOffers) {
        const minC = productMinCost.get(offer.productId) ?? offer.unitCost;
        if (offer.unitCost <= minC) bestPriceSkusCount++;
        const ratio = offer.unitCost > 0 ? Math.min(1, minC / offer.unitCost) : 1;
        priceScoreSum += ratio * 100;
      }
      const priceCompetitivenessScore =
        suppliedSkusCount > 0 ? Math.round(priceScoreSum / suppliedSkusCount) : 75;

      // Faster lead time -> higher speed score (3 days = 100, 14+ days = 40)
      const speedScore = Math.max(
        40,
        Math.min(100, Math.round(100 - Math.max(0, avgLeadTimeDays - 3) * 5.5))
      );

      // Reliability & activity bonus from completed POs
      const activityScore = Math.min(100, 65 + purchaseOrdersCount * 10);
      const overallScore = Math.round(
        priceCompetitivenessScore * 0.4 + speedScore * 0.35 + activityScore * 0.25
      );

      const sortedDates = supPos
        .map((po) => po.dateJalali)
        .sort((a, b) => compareJalaliDates(b, a));

      return {
        supplierId: sup.id,
        supplierCode: sup.code,
        supplierName: sup.name,
        city: sup.city,
        contactPerson: sup.contactPerson,
        phone: sup.phone,
        purchaseOrdersCount,
        totalUnitsPurchased,
        totalPurchaseVolume,
        totalPaidToSupplier,
        payableBalance,
        settlementRatioPercent,
        suppliedSkusCount,
        avgLeadTimeDays,
        avgUnitCost,
        bestPriceSkusCount,
        priceCompetitivenessScore,
        speedScore,
        overallScore,
        lastPurchaseDateJalali: sortedDates[0] ?? '—',
      };
    })
    .sort((a, b) => b.overallScore - a.overallScore || b.totalPurchaseVolume - a.totalPurchaseVolume);
}
