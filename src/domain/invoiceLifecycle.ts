import { formatPersianNumber } from './formatters';
import { compareJalaliDates, diffJalaliDays } from './jalali';
import { evaluateProformaValidity } from './salesWorkflowEngine';
import type {
  DailySalesPoint,
  Product,
  SalesInvoice,
  WarehouseStock,
} from './types';

function getProductAvailableQty(stocks: WarehouseStock[], productId: string): number {
  let total = 0;
  for (const s of stocks) {
    if (s.productId === productId) {
      total += Math.max(0, s.physicalQty - s.reservedQty);
    }
  }
  return total;
}

export type InvoiceLifecycleStage =
  | 'draft'
  | 'proforma_pending'
  | 'proforma_expired'
  | 'awaiting_packing'
  | 'packing'
  | 'in_transit'
  | 'delivered_unpaid'
  | 'payment_overdue'
  | 'completed'
  | 'cancelled';

export type InvoiceLifecycleTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export type InvoiceNextActionType =
  | 'complete_draft'
  | 'convert_proforma'
  | 'start_packing'
  | 'hand_to_carrier'
  | 'mark_delivered'
  | 'record_payment'
  | 'none';

export interface InvoiceLifecycleNextAction {
  type: InvoiceNextActionType;
  label: string;
}

export interface InvoiceLifecycleEvaluation {
  stage: InvoiceLifecycleStage;
  label: string;
  shortLabel: string;
  stepIndex: number; // 1..5 (0 for cancelled)
  totalSteps: 5;
  tone: InvoiceLifecycleTone;
  explanation: string;
  isOverdue: boolean;
  overdueDays: number;
  hasReturns: boolean;
  nextAction: InvoiceLifecycleNextAction;
}

export const INVOICE_LIFECYCLE_STEPS: ReadonlyArray<{ index: number; title: string }> = [
  { index: 1, title: 'ثبت / پیش‌فاکتور' },
  { index: 2, title: 'صدور رسمی' },
  { index: 3, title: 'بسته‌بندی' },
  { index: 4, title: 'ارسال و تحویل' },
  { index: 5, title: 'تسویه نهایی' },
];

export const INVOICE_LIFECYCLE_FILTER_LABELS: Record<InvoiceLifecycleStage, string> = {
  draft: 'پیش‌نویس',
  proforma_pending: 'پیش‌فاکتور معتبر',
  proforma_expired: 'پیش‌فاکتور منقضی',
  awaiting_packing: 'در صف بسته‌بندی',
  packing: 'در حال بسته‌بندی',
  in_transit: 'در مسیر باربری',
  delivered_unpaid: 'تحویل‌شده · منتظر تسویه',
  payment_overdue: 'تأخیر سررسید',
  completed: 'تکمیل و تسویه نهایی',
  cancelled: 'لغوشده',
};

/**
 * Pure smart-stage derivation engine for a SalesInvoice.
 * Infers the operational & financial lifecycle stage automatically from status,
 * proforma validity, fulfillment/shipment progress, due date, payments, and returns.
 */
export function deriveInvoiceLifecycle(
  invoice: SalesInvoice,
  todayJalali: string
): InvoiceLifecycleEvaluation {
  const hasReturns = (invoice.returnedTotalToman ?? 0) > 0;

  if (invoice.status === 'cancelled') {
    return {
      stage: 'cancelled',
      label: 'سند لغوشده',
      shortLabel: 'لغوشده',
      stepIndex: 0,
      totalSteps: 5,
      tone: 'neutral',
      explanation: 'این سند لغو شده و در جریان فروش فعال قرار ندارد.',
      isOverdue: false,
      overdueDays: 0,
      hasReturns,
      nextAction: { type: 'none', label: 'بدون اقدام' },
    };
  }

  if (invoice.status === 'draft') {
    return {
      stage: 'draft',
      label: 'پیش‌نویس اولیه',
      shortLabel: 'پیش‌نویس',
      stepIndex: 1,
      totalSteps: 5,
      tone: 'neutral',
      explanation: 'پیش‌نویس هنوز نهایی نشده و موجودی انبار کسر نگردیده است.',
      isOverdue: false,
      overdueDays: 0,
      hasReturns,
      nextAction: { type: 'complete_draft', label: 'تکمیل و صدور سند' },
    };
  }

  if (invoice.status === 'proforma') {
    const validity = evaluateProformaValidity(invoice.proformaValidUntilJalali, todayJalali);
    if (validity.isExpired) {
      return {
        stage: 'proforma_expired',
        label: 'پیش‌فاکتور منقضی‌شده',
        shortLabel: 'پیش‌فاکتور منقضی',
        stepIndex: 1,
        totalSteps: 5,
        tone: 'danger',
        explanation: `تاریخ اعتبار این پیش‌فاکتور (${invoice.proformaValidUntilJalali ?? '—'}) گذشته است؛ تمدید اعتبار یا تبدیل نهایی پیشنهاد می‌شود.`,
        isOverdue: true,
        overdueDays: Math.abs(validity.daysRemaining),
        hasReturns,
        nextAction: { type: 'convert_proforma', label: 'تبدیل به فاکتور فروش' },
      };
    }

    return {
      stage: 'proforma_pending',
      label: 'پیش‌فاکتور · منتظر تأیید مشتری',
      shortLabel: 'منتظر تأیید',
      stepIndex: 1,
      totalSteps: 5,
      tone: validity.daysRemaining <= 2 ? 'warning' : 'info',
      explanation:
        validity.daysRemaining === 0
          ? 'امروز آخرین روز اعتبار پیش‌فاکتور است؛ پیگیری تأیید مشتری پیشنهاد می‌شود.'
          : `پیش‌فاکتور رسمی معتبر است و پس از تأیید مشتری با یک کلیک به فاکتور تبدیل می‌شود.`,
      isOverdue: false,
      overdueDays: 0,
      hasReturns,
      nextAction: { type: 'convert_proforma', label: 'تبدیل به فاکتور فروش' },
    };
  }

  // Issued invoice signals
  const shipmentStatus = invoice.shipment?.status ?? 'pending_pack';
  const isSettled = invoice.remainingAmount <= 0 || invoice.paymentStatus === 'paid';
  const overdueDays =
    !isSettled && invoice.dueDateJalali
      ? Math.max(0, diffJalaliDays(invoice.dueDateJalali, todayJalali))
      : 0;
  const isOverdue = !isSettled && compareJalaliDates(todayJalali, invoice.dueDateJalali) > 0;

  // Fully delivered AND financially settled => Completed!
  if (isSettled && shipmentStatus === 'delivered') {
    return {
      stage: 'completed',
      label: hasReturns ? 'تکمیل‌شده (با مرجوعی)' : 'تکمیل و تسویه نهایی',
      shortLabel: hasReturns ? 'تکمیل با مرجوعی' : 'تکمیل‌شده',
      stepIndex: 5,
      totalSteps: 5,
      tone: 'success',
      explanation: hasReturns
        ? 'مرسوله تحویل داده شده، مرجوعی ثبت و مانده مالی کاملاً تسویه شده است.'
        : 'کالا تحویل مشتری شده و کل مبلغ فاکتور به‌طور کامل تسویه گردیده است.',
      isOverdue: false,
      overdueDays: 0,
      hasReturns,
      nextAction: { type: 'none', label: 'چرخه تکمیل است' },
    };
  }

  // Overdue payment gets high operational visibility if already delivered OR severely overdue
  if (isOverdue && shipmentStatus === 'delivered') {
    return {
      stage: 'payment_overdue',
      label: 'تأخیر در تسویه سررسید',
      shortLabel: 'سررسید گذشته',
      stepIndex: 4,
      totalSteps: 5,
      tone: 'danger',
      explanation: `مرسوله تحویل شده اما از سررسید تسویه (${invoice.dueDateJalali}) گذشته است؛ ثبت دریافتی فوری توصیه می‌شود.`,
      isOverdue: true,
      overdueDays,
      hasReturns,
      nextAction: { type: 'record_payment', label: 'ثبت دریافتی مانده' },
    };
  }

  // Fulfillment stages take operational precedence until delivery
  if (shipmentStatus === 'pending_pack') {
    return {
      stage: 'awaiting_packing',
      label: isSettled ? 'تسویه‌شده · در صف بسته‌بندی' : 'صادرشده · در صف بسته‌بندی',
      shortLabel: 'در صف بسته‌بندی',
      stepIndex: 2,
      totalSteps: 5,
      tone: isOverdue ? 'danger' : 'info',
      explanation: isSettled
        ? 'پرداخت فاکتور تکمیل شده و آماده شروع بسته‌بندی و ارسال از انبار است.'
        : 'فاکتور رسمی صادر و موجودی کسر شده؛ گام بعدی شروع بسته‌بندی در انبار است.',
      isOverdue,
      overdueDays,
      hasReturns,
      nextAction: { type: 'start_packing', label: 'شروع بسته‌بندی انبار' },
    };
  }

  if (shipmentStatus === 'packing') {
    return {
      stage: 'packing',
      label: 'در حال بسته‌بندی انبار',
      shortLabel: 'در حال بسته‌بندی',
      stepIndex: 3,
      totalSteps: 5,
      tone: 'warning',
      explanation: 'اقلام فاکتور در حال بسته‌بندی و کنترل کیفیت پیش از تحویل به باربری هستند.',
      isOverdue,
      overdueDays,
      hasReturns,
      nextAction: { type: 'hand_to_carrier', label: 'تحویل به باربری / پست' },
    };
  }

  if (shipmentStatus === 'handed_to_carrier') {
    return {
      stage: 'in_transit',
      label: 'تحویل به باربری · در مسیر ارسال',
      shortLabel: 'در مسیر ارسال',
      stepIndex: 4,
      totalSteps: 5,
      tone: 'info',
      explanation: invoice.shipment?.trackingCode
        ? `مرسوله با کد رهگیری ${invoice.shipment.trackingCode} در مسیر ارسال به خریدار است.`
        : 'مرسوله تحویل باربری شده و در انتظار تأیید تحویل نهایی به مشتری است.',
      isOverdue,
      overdueDays,
      hasReturns,
      nextAction: { type: 'mark_delivered', label: 'ثبت تحویل به مشتری' },
    };
  }

  // Delivered but not yet fully paid (and not overdue yet)
  return {
    stage: 'delivered_unpaid',
    label: 'تحویل‌شده · در انتظار تسویه',
    shortLabel: 'منتظر تسویه',
    stepIndex: 4,
    totalSteps: 5,
    tone: 'warning',
    explanation: `کالا به مشتری تحویل داده شده؛ مانده تسویه‌نشده تا سررسید ${invoice.dueDateJalali} قابل پیگیری است.`,
    isOverdue: false,
    overdueDays: 0,
    hasReturns,
    nextAction: { type: 'record_payment', label: 'ثبت دریافتی مانده' },
  };
}

export type DashboardUrgentCategory = 'finance' | 'proforma' | 'inventory';

export interface DashboardUrgentItem {
  id: string;
  category: DashboardUrgentCategory;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  subtitle: string;
  metricText: string;
  actionLabel: string;
  route: string;
  invoiceId?: string;
  priorityScore: number;
}

export interface DashboardUrgentSummary {
  items: DashboardUrgentItem[];
  counts: {
    all: number;
    finance: number;
    proforma: number;
    inventory: number;
  };
}

/**
 * Pure prioritizer for the Above-the-Fold "اقدامات فوری امروز" panel on the Dashboard.
 */
export function buildDashboardUrgentActions(params: {
  invoices: SalesInvoice[];
  products: Product[];
  stocks: WarehouseStock[];
  todayJalali: string;
}): DashboardUrgentSummary {
  const { invoices, products, stocks, todayJalali } = params;
  const items: DashboardUrgentItem[] = [];

  for (const inv of invoices) {
    if (inv.status === 'issued' && inv.remainingAmount > 0) {
      const overdueDays = diffJalaliDays(inv.dueDateJalali, todayJalali);
      const isOverdue = compareJalaliDates(todayJalali, inv.dueDateJalali) > 0;
      items.push({
        id: `urg-fin-${inv.id}`,
        category: 'finance',
        severity: isOverdue ? 'critical' : 'warning',
        title: inv.partyName,
        subtitle: isOverdue
          ? `${inv.invoiceNumber} · ${formatPersianNumber(overdueDays)} روز گذشته از سررسید`
          : `${inv.invoiceNumber} · سررسید ${inv.dueDateJalali}`,
        metricText: `${inv.remainingAmount}`,
        actionLabel: 'ثبت پرداخت',
        route: `/sales/invoices/${inv.id}`,
        invoiceId: inv.id,
        priorityScore: isOverdue ? 100 + Math.min(30, overdueDays) : 65,
      });
    } else if (inv.status === 'proforma') {
      const validity = evaluateProformaValidity(inv.proformaValidUntilJalali, todayJalali);
      items.push({
        id: `urg-prof-${inv.id}`,
        category: 'proforma',
        severity: validity.isExpired
          ? 'critical'
          : validity.daysRemaining <= 3
            ? 'warning'
            : 'info',
        title: inv.partyName,
        subtitle: validity.isExpired
          ? `${inv.invoiceNumber} · اعتبار پیش‌فاکتور منقضی شده`
          : `${inv.invoiceNumber} · ${formatPersianNumber(validity.daysRemaining)} روز تا پایان اعتبار`,
        metricText: `${inv.netTotal}`,
        actionLabel: 'تبدیل به فاکتور',
        route: `/sales/invoices/${inv.id}`,
        invoiceId: inv.id,
        priorityScore: validity.isExpired ? 92 : validity.daysRemaining <= 3 ? 78 : 50,
      });
    }
  }

  for (const prod of products) {
    const availableQty = getProductAvailableQty(stocks, prod.id);
    if (availableQty <= prod.lowStockThreshold) {
      const isZero = availableQty === 0;
      items.push({
        id: `urg-inv-${prod.id}`,
        category: 'inventory',
        severity: isZero ? 'critical' : 'warning',
        title: prod.name,
        subtitle: `${prod.sku} · آستانه هشدار ${formatPersianNumber(prod.lowStockThreshold)} عدد`,
        metricText: `${availableQty}`,
        actionLabel: 'بررسی انبار',
        route: `/products/${prod.id}`,
        priorityScore: isZero ? 96 : 72 + Math.max(0, prod.lowStockThreshold - availableQty),
      });
    }
  }

  items.sort((a, b) => b.priorityScore - a.priorityScore);

  const finance = items.filter((i) => i.category === 'finance').length;
  const proforma = items.filter((i) => i.category === 'proforma').length;
  const inventory = items.filter((i) => i.category === 'inventory').length;

  return {
    items,
    counts: {
      all: items.length,
      finance,
      proforma,
      inventory,
    },
  };
}

export interface KpiTrendSeries {
  deltaPercent: number;
  direction: 'up' | 'down' | 'flat';
  sparkline: number[];
}

export interface DashboardKpiTrends {
  revenue: KpiTrendSeries;
  receivables: KpiTrendSeries;
  availableStock: KpiTrendSeries;
  issuedCount: KpiTrendSeries;
}

function calcPercentChange(current: number, previous: number): {
  deltaPercent: number;
  direction: 'up' | 'down' | 'flat';
} {
  if (previous <= 0 && current <= 0) return { deltaPercent: 0, direction: 'flat' };
  if (previous <= 0) return { deltaPercent: 100, direction: 'up' };
  const raw = Math.round(((current - previous) / previous) * 100);
  if (raw === 0) return { deltaPercent: 0, direction: 'flat' };
  return { deltaPercent: raw, direction: raw > 0 ? 'up' : 'down' };
}

/**
 * Computes grounded sparkline data and period % change deltas for the 4 Dashboard KPI cards.
 */
export function computeDashboardKpiTrends(
  dailySales: DailySalesPoint[],
  invoices: SalesInvoice[],
  products: Product[],
  stocks: WarehouseStock[]
): DashboardKpiTrends {
  const revSpark = dailySales.map((d) => d.totalSales);
  const mid = Math.max(1, Math.floor(revSpark.length / 2));
  const firstHalfRev = revSpark.slice(0, mid).reduce((s, v) => s + v, 0);
  const secondHalfRev = revSpark.slice(mid).reduce((s, v) => s + v, 0);
  const revTrend = calcPercentChange(secondHalfRev, firstHalfRev);

  const countSpark = dailySales.map((d) => d.invoiceCount);
  const firstHalfCnt = countSpark.slice(0, mid).reduce((s, v) => s + v, 0);
  const secondHalfCnt = countSpark.slice(mid).reduce((s, v) => s + v, 0);
  const cntTrend = calcPercentChange(secondHalfCnt, firstHalfCnt);

  // Receivables trajectory derived from issued invoices ordered by issue date
  const issuedSorted = [...invoices]
    .filter((i) => i.status === 'issued')
    .sort((a, b) => compareJalaliDates(a.issueDateJalali, b.issueDateJalali));
  let runningOpen = 0;
  const recPoints = issuedSorted.map((inv) => {
    runningOpen += inv.remainingAmount;
    return runningOpen;
  });
  const receivablesSpark = recPoints.length >= 2 ? recPoints.slice(-7) : [0, runningOpen];
  const prevRec = receivablesSpark[Math.max(0, receivablesSpark.length - 2)] ?? 0;
  const currRec = receivablesSpark[receivablesSpark.length - 1] ?? 0;
  const recTrend = calcPercentChange(currRec, prevRec);

  // Stock health distribution across active products (sorted by available qty)
  const stockPoints = products.slice(0, 7).map((p) => getProductAvailableQty(stocks, p.id));
  const lowCount = products.filter(
    (p) => getProductAvailableQty(stocks, p.id) <= p.lowStockThreshold
  ).length;
  const healthyRatio =
    products.length > 0 ? Math.round(((products.length - lowCount) / products.length) * 100) : 100;

  return {
    revenue: {
      ...revTrend,
      sparkline: revSpark.length >= 2 ? revSpark : [0, 0],
    },
    receivables: {
      ...recTrend,
      sparkline: receivablesSpark,
    },
    availableStock: {
      deltaPercent: healthyRatio - 100,
      direction: lowCount > 0 ? 'down' : 'up',
      sparkline: stockPoints.length >= 2 ? stockPoints : [0, 0],
    },
    issuedCount: {
      ...cntTrend,
      sparkline: countSpark.length >= 2 ? countSpark : [0, 0],
    },
  };
}
