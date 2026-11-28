import { resolveUnitPrice } from './pricing';
import { compareJalaliDates, parseJalaliDate } from './jalali';
import type {
  ConsignmentPlacement,
  CostCenter,
  FinancialTransaction,
  InvoicePricingMode,
  OperationalTask,
  PartnerRestockCadence,
  Party,
  PettyCashEntry,
  PriceList,
  Product,
  ResolvedPriceResult,
  SalesChannel,
  SalesInvoice,
} from './types';

/* ==================== 1. Selectable Pricing Mode Resolver ==================== */

export interface ResolvePriceByModeInput {
  mode: InvoicePricingMode;
  product: Product;
  salesChannel: SalesChannel;
  quantity: number;
  party: Party | null;
  priceLists: PriceList[];
  manualPrice?: number;
}

export function resolvePriceByMode(input: ResolvePriceByModeInput): ResolvedPriceResult {
  const { mode, product, salesChannel, quantity, party, priceLists, manualPrice } = input;
  const standardRetail = product.pricing.retailStandardPrice;

  if (mode === 'auto') {
    return resolveUnitPrice({ product, salesChannel, quantity, party, priceLists });
  }

  if (mode === 'retail_standard') {
    return {
      unitPrice: standardRetail,
      baseReferencePrice: standardRetail,
      source: 'standard_retail',
      sourceLabel: 'قیمت استاندارد خرده‌فروشی (انتخابی)',
      explanation: 'قیمت پایه استاندارد فروشگاه به‌صورت مستقیم انتخاب شد.',
    };
  }

  if (mode === 'promotional') {
    const promo = product.pricing.promotionalPrice;
    if (promo !== null && promo > 0) {
      return {
        unitPrice: promo,
        baseReferencePrice: standardRetail,
        source: 'promotional',
        sourceLabel: 'قیمت فروش ویژه / کمپین (انتخابی)',
        explanation: 'قیمت کمپین فروش ویژه محصول اعمال شد.',
      };
    }
    return {
      unitPrice: standardRetail,
      baseReferencePrice: standardRetail,
      source: 'standard_retail',
      sourceLabel: 'فروش ویژه تعریف نشده (قیمت پایه)',
      explanation: 'این محصول قیمت فروش ویژه ندارد؛ قیمت استاندارد اعمال شد.',
    };
  }

  if (mode === 'customer_negotiated') {
    const negotiated = party
      ? product.pricing.customerNegotiatedPrices.find((n) => n.partyId === party.id)
      : undefined;
    if (negotiated) {
      return {
        unitPrice: negotiated.unitPrice,
        baseReferencePrice: standardRetail,
        source: 'customer_negotiated',
        sourceLabel: 'قیمت توافقی اختصاصی مشتری',
        explanation: `توافق ثبت‌شده برای ${party?.name ?? 'مشتری'}${negotiated.note ? ` (${negotiated.note})` : ''}`,
      };
    }
    return resolveUnitPrice({ product, salesChannel, quantity, party, priceLists });
  }

  if (mode === 'quantity_tier') {
    const matchingTiers = product.pricing.quantityTiers
      .filter((t) => t.active !== false && quantity >= t.minQty && (t.maxQty === null || quantity <= t.maxQty))
      .sort((a, b) => b.minQty - a.minQty);
    const tier = matchingTiers[0] ?? product.pricing.quantityTiers[0];
    if (tier) {
      return {
        unitPrice: tier.unitPrice,
        baseReferencePrice: standardRetail,
        source: 'quantity_tier',
        sourceLabel: `قیمت پلکانی (${tier.label})`,
        explanation: `بر مبنای پله تعدادی از ${tier.minQty} عدد`,
        tierMinQty: tier.minQty,
      };
    }
    return {
      unitPrice: standardRetail,
      baseReferencePrice: standardRetail,
      source: 'standard_retail',
      sourceLabel: 'بدون پله تعدادی (قیمت پایه)',
      explanation: 'پله تعدادی برای این کالا تعریف نشده است.',
    };
  }

  if (mode.startsWith('pricelist:')) {
    const plId = mode.slice('pricelist:'.length);
    const pl = priceLists.find((l) => l.id === plId);
    const explicit = product.pricing.wholesalePartnerPrices[plId];
    if (explicit !== undefined) {
      return {
        unitPrice: explicit,
        baseReferencePrice: standardRetail,
        source: 'wholesale_pricelist',
        sourceLabel: `لیست قیمت: ${pl?.name ?? plId}`,
        explanation: `قیمت مستقیم ثبت‌شده در تعرفه «${pl?.name ?? plId}»`,
        priceListId: plId,
      };
    }
    if (pl) {
      const computed =
        pl.strategy === 'cost_plus_margin'
          ? Math.round(
              product.pricing.averageInventoryValuation *
                (1 + (pl.defaultMarkupPercent ?? 30) / 100)
            )
          : Math.round(standardRetail * (1 - (pl.defaultDiscountPercent ?? 10) / 100));
      return {
        unitPrice: Math.max(0, computed),
        baseReferencePrice: standardRetail,
        source: 'wholesale_pricelist',
        sourceLabel: `لیست قیمت: ${pl.name}`,
        explanation:
          pl.strategy === 'cost_plus_margin'
            ? `محاسبه‌شده از بهای تمام‌شده + ${pl.defaultMarkupPercent ?? 30}٪ سود`
            : `محاسبه‌شده با ${pl.defaultDiscountPercent ?? 10}٪ تخفیف نسبت به خرده‌فروشی`,
        priceListId: pl.id,
      };
    }
  }

  if (mode === 'manual') {
    const price = Math.max(0, Math.round(manualPrice ?? standardRetail));
    return {
      unitPrice: price,
      baseReferencePrice: standardRetail,
      source: 'manual_override',
      sourceLabel: 'قیمت دستی سفارشی',
      explanation: 'قیمت به‌صورت دستی توسط کاربر ثبت شده است.',
    };
  }

  return resolveUnitPrice({ product, salesChannel, quantity, party, priceLists });
}

/* ==================== 2. Cost Centers Profitability & ROI Engine ==================== */

export interface CostCenterReportRow {
  costCenter: CostCenter;
  allocatedRevenueToman: number;
  directExpensesToman: number;
  pettyCashToman: number;
  totalCostToman: number;
  netContributionToman: number;
  roiPercent: number | null;
  budgetUtilizationPercent: number;
  voucherCount: number;
}

export function computeCostCenterReport(
  costCenters: CostCenter[],
  transactions: FinancialTransaction[],
  pettyCashEntries: PettyCashEntry[],
  invoices: SalesInvoice[]
): CostCenterReportRow[] {
  const issuedInvoices = invoices.filter((i) => i.status === 'issued');
  const retailRev = issuedInvoices
    .filter((i) => i.salesChannel === 'retail')
    .reduce((s, i) => s + i.netTotal, 0);
  const wholesaleRev = issuedInvoices
    .filter((i) => i.salesChannel === 'wholesale')
    .reduce((s, i) => s + i.netTotal, 0);
  const totalRev = retailRev + wholesaleRev;

  return costCenters.map((cc) => {
    const matchingTx = transactions.filter(
      (t) => (t.type === 'expense' || t.type === 'payment') && t.costCenterId === cc.id
    );
    const directExpensesToman = matchingTx.reduce((s, t) => s + t.amount, 0);

    const matchingPetty = pettyCashEntries.filter((p) => p.costCenterId === cc.id);
    const pettyCashToman = matchingPetty.reduce((s, p) => s + p.amount, 0);

    const totalCostToman = directExpensesToman + pettyCashToman;

    // Channel revenue attribution based on center channel type
    let allocatedRevenueToman = 0;
    if (cc.channelType === 'wholesale_b2b') {
      allocatedRevenueToman = wholesaleRev;
    } else if (cc.channelType === 'online_sales') {
      allocatedRevenueToman = Math.round(retailRev * 0.62);
    } else if (cc.channelType === 'retail_store') {
      allocatedRevenueToman = Math.round(retailRev * 0.38);
    } else if (cc.channelType === 'marketing') {
      allocatedRevenueToman = Math.round(totalRev * 0.28);
    } else if (cc.channelType === 'production') {
      allocatedRevenueToman = Math.round(totalRev * 0.45);
    }

    const netContributionToman = allocatedRevenueToman - totalCostToman;
    const roiPercent =
      totalCostToman > 0
        ? Math.round(((allocatedRevenueToman - totalCostToman) / totalCostToman) * 100)
        : null;

    const budgetUtilizationPercent =
      cc.monthlyBudgetToman > 0
        ? Math.round((totalCostToman / cc.monthlyBudgetToman) * 100)
        : 0;

    return {
      costCenter: cc,
      allocatedRevenueToman,
      directExpensesToman,
      pettyCashToman,
      totalCostToman,
      netContributionToman,
      roiPercent,
      budgetUtilizationPercent,
      voucherCount: matchingTx.length + matchingPetty.length,
    };
  });
}

/* ==================== 3. Partner Consignment Accounting Engine ==================== */

export interface ConsignmentSummary {
  totalDeliveredQty: number;
  totalSoldQty: number;
  totalReturnedQty: number;
  totalSettledQty: number;
  onHandAtPartnerQty: number;
  unsettledSoldQty: number;
  onHandValueToman: number;
  unsettledBillableGrossToman: number;
  unsettledPartnerCommissionToman: number;
  unsettledNetPayableToWoodsyToman: number;
}

export function computeConsignmentSummary(placement: ConsignmentPlacement): ConsignmentSummary {
  let totalDeliveredQty = 0;
  let totalSoldQty = 0;
  let totalReturnedQty = 0;
  let totalSettledQty = 0;
  let onHandAtPartnerQty = 0;
  let unsettledSoldQty = 0;
  let onHandValueToman = 0;
  let unsettledBillableGrossToman = 0;

  for (const item of placement.items) {
    const safeSold = Math.min(item.deliveredQty - item.returnedQty, Math.max(0, item.soldQty));
    const safeReturned = Math.min(item.deliveredQty - safeSold, Math.max(0, item.returnedQty));
    const safeSettled = Math.min(safeSold, Math.max(0, item.settledQty));
    const onHand = Math.max(0, item.deliveredQty - safeSold - safeReturned);
    const unsettled = Math.max(0, safeSold - safeSettled);

    totalDeliveredQty += item.deliveredQty;
    totalSoldQty += safeSold;
    totalReturnedQty += safeReturned;
    totalSettledQty += safeSettled;
    onHandAtPartnerQty += onHand;
    unsettledSoldQty += unsettled;
    onHandValueToman += onHand * item.unitWholesalePrice;
    unsettledBillableGrossToman += unsettled * item.unitWholesalePrice;
  }

  const unsettledPartnerCommissionToman = Math.round(
    (unsettledBillableGrossToman * Math.max(0, placement.commissionPercent)) / 100
  );
  const unsettledNetPayableToWoodsyToman = Math.max(
    0,
    unsettledBillableGrossToman - unsettledPartnerCommissionToman
  );

  return {
    totalDeliveredQty,
    totalSoldQty,
    totalReturnedQty,
    totalSettledQty,
    onHandAtPartnerQty,
    unsettledSoldQty,
    onHandValueToman,
    unsettledBillableGrossToman,
    unsettledPartnerCommissionToman,
    unsettledNetPayableToWoodsyToman,
  };
}

/* ==================== 4. Automated B2B Partner Restock Reminder Engine ==================== */

export interface B2BRestockReminderItem {
  cadence: PartnerRestockCadence;
  daysSinceLastOrder: number;
  overdueDays: number;
  cycleProgressPercent: number;
  urgency: 'overdue' | 'due_soon' | 'healthy';
  estimatedOrderValueToman: number;
  hasOpenTask: boolean;
}

/**
 * Computes approximate day count between two Jalali dates (YYYY/MM/DD) deterministically.
 */
export function diffJalaliDays(earlierJalali: string, laterJalali: string): number {
  const a = parseJalaliDate(earlierJalali);
  const b = parseJalaliDate(laterJalali);
  if (!a || !b) return 0;

  const toOrdinal = (y: number, m: number, d: number): number => {
    const yearDays = y * 365 + Math.floor(y / 4);
    const monthDays =
      m <= 7 ? (m - 1) * 31 : 6 * 31 + (m - 7) * 30;
    return yearDays + monthDays + d;
  };

  if (compareJalaliDates(laterJalali, earlierJalali) < 0) return 0;
  return Math.max(0, toOrdinal(b.year, b.month, b.day) - toOrdinal(a.year, a.month, a.day));
}

export function computeB2BRestockReminders(
  cadences: PartnerRestockCadence[],
  todayJalali: string,
  tasks: OperationalTask[]
): B2BRestockReminderItem[] {
  const urgencyRank = { overdue: 0, due_soon: 1, healthy: 2 } as const;

  return cadences
    .map((cadence) => {
      const daysSinceLastOrder = diffJalaliDays(cadence.lastOrderDateJalali, todayJalali);
      const overdueDays = Math.max(0, daysSinceLastOrder - cadence.averageCycleDays);
      const cycleProgressPercent =
        cadence.averageCycleDays > 0
          ? Math.min(180, Math.round((daysSinceLastOrder / cadence.averageCycleDays) * 100))
          : 0;

      const urgency: B2BRestockReminderItem['urgency'] =
        overdueDays > 0
          ? 'overdue'
          : cadence.averageCycleDays - daysSinceLastOrder <= 7
            ? 'due_soon'
            : 'healthy';

      const hasOpenTask = tasks.some(
        (t) =>
          t.status !== 'done' &&
          t.sourceRuleId === `restock-${cadence.id}`
      );

      return {
        cadence,
        daysSinceLastOrder,
        overdueDays,
        cycleProgressPercent,
        urgency,
        estimatedOrderValueToman: cadence.typicalQty * cadence.unitPriceToman,
        hasOpenTask,
      };
    })
    .sort((a, b) => {
      const rankDiff = urgencyRank[a.urgency] - urgencyRank[b.urgency];
      if (rankDiff !== 0) return rankDiff;
      return b.overdueDays - a.overdueDays;
    });
}

/* ==================== 5. Article Editor Reading Time Estimator ==================== */

export function estimatePersianReadingStats(body: string): {
  wordCount: number;
  readMinutes: number;
} {
  const cleaned = body
    .replace(/[#*_>`~[\]()\-!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return { wordCount: 0, readMinutes: 1 };
  const wordCount = cleaned.split(' ').filter(Boolean).length;
  const readMinutes = Math.max(1, Math.ceil(wordCount / 180));
  return { wordCount, readMinutes };
}
