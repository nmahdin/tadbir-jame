import { formatPersianNumber, formatToman } from './formatters';
import { computeProductStockSummary } from './invoice';
import { diffJalaliDays } from './jalali';
import type { B2BPreOrder, Product, SalesInvoice, WarehouseStock } from './types';

export type MorningBriefPriority = 'critical' | 'high' | 'medium';
export type MorningBriefCategory = 'b2b' | 'stock' | 'payment';

export interface MorningBriefItem {
  sourceId: string;
  category: MorningBriefCategory;
  priority: MorningBriefPriority;
  title: string;
  reason: string;
  metricBadge: string;
  actionLabel: string;
  route: string;
}

export interface MorningBriefResponse {
  generatedAt: string;
  model: string;
  headline: string;
  executiveSummary: string;
  items: MorningBriefItem[];
}

export interface MorningBriefInputItem {
  id: string;
  title: string;
  detail: string;
  amountOrQty: string;
  route: string;
  daysOverdue?: number;
}

export interface MorningBriefPayload {
  todayJalali: string;
  pendingB2BOrders: MorningBriefInputItem[];
  urgentStockIssues: MorningBriefInputItem[];
  overduePayments: MorningBriefInputItem[];
  counts: {
    b2b: number;
    stock: number;
    payment: number;
    total: number;
  };
}

export function buildMorningBriefPayload(params: {
  todayJalali: string;
  b2bPreOrders: B2BPreOrder[];
  products: Product[];
  stocks: WarehouseStock[];
  invoices: SalesInvoice[];
}): MorningBriefPayload {
  const { todayJalali, b2bPreOrders, products, stocks, invoices } = params;

  const pendingB2BOrders: MorningBriefInputItem[] = b2bPreOrders
    .filter((o) => o.status === 'pending_approval')
    .map((o) => ({
      id: o.id,
      title: `پیش‌سفارش همکار ${o.partnerName} (${o.orderCode})`,
      detail: `${formatPersianNumber(o.items.length)} ردیف کالا · ثبت در ${o.submittedDateJalali}${o.partnerNote ? ` · ${o.partnerNote}` : ''}`,
      amountOrQty: formatToman(o.totalAmount),
      route: '/sales/b2b-portal',
    }));

  const urgentStockIssues: MorningBriefInputItem[] = products
    .map((p) => {
      const summary = computeProductStockSummary(stocks, p.id);
      return { product: p, availableQty: summary.availableQty };
    })
    .filter(({ product, availableQty }) => availableQty <= product.lowStockThreshold)
    .sort((a, b) => a.availableQty - b.availableQty)
    .map(({ product, availableQty }) => ({
      id: product.id,
      title: `${product.name} (${product.sku})`,
      detail: `موجودی قابل فروش ${formatPersianNumber(availableQty)} عدد از آستانه ${formatPersianNumber(product.lowStockThreshold)} عدد`,
      amountOrQty: `${formatPersianNumber(availableQty)} عدد`,
      route: `/products/${product.id}`,
    }));

  const overduePayments: MorningBriefInputItem[] = invoices
    .filter((inv) => inv.status === 'issued' && inv.remainingAmount > 0)
    .map((inv) => {
      const daysUntilDue = diffJalaliDays(todayJalali, inv.dueDateJalali);
      const daysOverdue = daysUntilDue < 0 ? Math.abs(daysUntilDue) : 0;
      return { inv, daysOverdue };
    })
    .sort((a, b) => b.daysOverdue - a.daysOverdue || b.inv.remainingAmount - a.inv.remainingAmount)
    .map(({ inv, daysOverdue }) => ({
      id: inv.id,
      title: `فاکتور ${inv.invoiceNumber} — ${inv.partyName}`,
      detail:
        daysOverdue > 0
          ? `${formatPersianNumber(daysOverdue)} روز گذشته از سررسید (${inv.dueDateJalali})`
          : `سررسید ${inv.dueDateJalali} · مانده تسویه‌نشده`,
      amountOrQty: formatToman(inv.remainingAmount),
      route: `/sales/invoices/${inv.id}`,
      daysOverdue,
    }));

  return {
    todayJalali,
    pendingB2BOrders,
    urgentStockIssues,
    overduePayments,
    counts: {
      b2b: pendingB2BOrders.length,
      stock: urgentStockIssues.length,
      payment: overduePayments.length,
      total: pendingB2BOrders.length + urgentStockIssues.length + overduePayments.length,
    },
  };
}

export function normalizeMorningBriefResponse(raw: unknown): MorningBriefResponse | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const headline = typeof obj.headline === 'string' ? obj.headline.trim() : '';
  const executiveSummary = typeof obj.executiveSummary === 'string' ? obj.executiveSummary.trim() : '';
  if (!headline || !executiveSummary) return null;

  const validCategories = new Set<MorningBriefCategory>(['b2b', 'stock', 'payment']);
  const validPriorities = new Set<MorningBriefPriority>(['critical', 'high', 'medium']);

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: MorningBriefItem[] = rawItems
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const cat = String(item.category ?? '').toLowerCase() as MorningBriefCategory;
      const prio = String(item.priority ?? '').toLowerCase() as MorningBriefPriority;
      const route = typeof item.route === 'string' && item.route.startsWith('/') ? item.route : '/';
      return {
        sourceId: typeof item.sourceId === 'string' && item.sourceId ? item.sourceId : `item-${idx}`,
        category: validCategories.has(cat) ? cat : 'payment',
        priority: validPriorities.has(prio) ? prio : 'medium',
        title: typeof item.title === 'string' ? item.title : 'اقدام عملیاتی',
        reason: typeof item.reason === 'string' ? item.reason : '',
        metricBadge: typeof item.metricBadge === 'string' ? item.metricBadge : '',
        actionLabel: typeof item.actionLabel === 'string' ? item.actionLabel : 'مشاهده',
        route,
      };
    });

  return {
    generatedAt: typeof obj.generatedAt === 'string' ? obj.generatedAt : new Date().toISOString(),
    model: typeof obj.model === 'string' ? obj.model : 'gemini-4-hydrogen',
    headline,
    executiveSummary,
    items,
  };
}
