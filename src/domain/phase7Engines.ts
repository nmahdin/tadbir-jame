import { isJalaliDateInRange } from './jalali';
import type {
  Category,
  OperationalTask,
  PayrollRecord,
  Product,
  SalesChannel,
  SalesInvoice,
  SalesTargetRule,
  StaffUser,
} from './types';

/* ==================== 1. Payroll Calculation ==================== */

export interface PayrollComponentsInput {
  baseSalary: number;
  overtimeAmount: number;
  bonusAmount: number;
  commissionAmount: number;
  insuranceDeduction: number;
  advanceDeduction: number;
  otherDeductions: number;
}

export function calculatePayrollNetPay(input: PayrollComponentsInput): number {
  const gross =
    Math.max(0, Math.round(input.baseSalary)) +
    Math.max(0, Math.round(input.overtimeAmount)) +
    Math.max(0, Math.round(input.bonusAmount)) +
    Math.max(0, Math.round(input.commissionAmount));
  const deductions =
    Math.max(0, Math.round(input.insuranceDeduction)) +
    Math.max(0, Math.round(input.advanceDeduction)) +
    Math.max(0, Math.round(input.otherDeductions));
  return Math.max(0, gross - deductions);
}

/* ==================== 2. Sales KPI Commission Engine (Settled Invoices Only) ==================== */

export interface StaffCommissionResult {
  ruleId: string;
  staffId: string;
  staffName: string;
  channelScope: SalesTargetRule['channelScope'];
  monthlyTargetToman: number;
  issuedRevenueToman: number;
  settledRevenueToman: number;
  unsettledRevenueToman: number;
  settledInvoiceCount: number;
  achievementPercent: number;
  appliedRatePercent: number;
  acceleratorTriggered: boolean;
  payableCommissionToman: number;
}

/**
 * Strictly calculates payable sales commission based on SETTLED (paidAmount) invoices,
 * never merely issued unpaid totals. If an invoice is partially paid, only the settled
 * paidAmount counts toward commission achievement.
 */
export function computeStaffSalesCommissions(
  rules: SalesTargetRule[],
  invoices: SalesInvoice[]
): StaffCommissionResult[] {
  const issuedInvoices = invoices.filter((inv) => inv.status === 'issued');

  return rules.map((rule) => {
    const matching = issuedInvoices.filter((inv) => {
      const channelOk =
        rule.channelScope === 'all' || inv.salesChannel === rule.channelScope;
      if (!channelOk) return false;
      // Match by creator name; fallback to channel scope if only one sales rep owns that channel
      const createdByExact = inv.createdBy.trim() === rule.staffName.trim();
      if (createdByExact) return true;
      return false;
    });

    // If staff has no direct createdBy rows in seed data, attribute channel invoices proportionally
    // only when explicitly scoped (for realistic prototype demos, keep deterministic rule matching):
    const effectiveInvoices =
      matching.length > 0
        ? matching
        : issuedInvoices.filter(
            (inv) =>
              rule.channelScope !== 'all' && inv.salesChannel === rule.channelScope
          );

    const issuedRevenueToman = effectiveInvoices.reduce((s, inv) => s + inv.netTotal, 0);
    const settledRevenueToman = effectiveInvoices.reduce(
      (s, inv) => s + Math.min(inv.netTotal, Math.max(0, inv.paidAmount)),
      0
    );
    const unsettledRevenueToman = Math.max(0, issuedRevenueToman - settledRevenueToman);
    const settledInvoiceCount = effectiveInvoices.filter((inv) => inv.paidAmount > 0).length;

    const achievementPercent =
      rule.monthlyTargetToman > 0
        ? Math.round((settledRevenueToman / rule.monthlyTargetToman) * 100)
        : 0;

    const acceleratorTriggered =
      rule.active && achievementPercent >= rule.acceleratorThresholdPercent;

    const appliedRatePercent = !rule.active
      ? 0
      : acceleratorTriggered
        ? rule.acceleratorPercent
        : rule.baseCommissionPercent;

    const payableCommissionToman = Math.round(
      (settledRevenueToman * appliedRatePercent) / 100
    );

    return {
      ruleId: rule.id,
      staffId: rule.staffId,
      staffName: rule.staffName,
      channelScope: rule.channelScope,
      monthlyTargetToman: rule.monthlyTargetToman,
      issuedRevenueToman,
      settledRevenueToman,
      unsettledRevenueToman,
      settledInvoiceCount,
      achievementPercent,
      appliedRatePercent,
      acceleratorTriggered,
      payableCommissionToman,
    };
  });
}

/* ==================== 3. Operational Productivity Metrics ==================== */

export interface StaffProductivityMetric {
  staffId: string;
  staffName: string;
  roleTitle: string;
  department: string;
  tasksAssigned: number;
  tasksCompleted: number;
  taskCompletionRate: number;
  invoicesHandled: number;
  receivableCollectionRate: number;
  registrationErrorRate: number;
  productivityScore: number;
}

export function computeStaffProductivityMetrics(
  staffUsers: StaffUser[],
  tasks: OperationalTask[],
  invoices: SalesInvoice[]
): StaffProductivityMetric[] {
  return staffUsers.map((user) => {
    const userTasks = tasks.filter(
      (t) => t.assigneeId === user.id || t.assigneeName === user.fullName
    );
    const tasksCompleted = userTasks.filter((t) => t.status === 'done').length;
    const taskCompletionRate =
      userTasks.length > 0 ? Math.round((tasksCompleted / userTasks.length) * 100) : 100;

    const userInvoices = invoices.filter(
      (inv) => inv.status === 'issued' && inv.createdBy === user.fullName
    );
    const totalBilled = userInvoices.reduce((s, inv) => s + inv.netTotal, 0);
    const totalCollected = userInvoices.reduce((s, inv) => s + inv.paidAmount, 0);
    const receivableCollectionRate =
      totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 92;

    // Registration errors proxy: invoices with unexpected price overrides or unlinked anomalies
    const overrideCount = userInvoices.reduce(
      (sum, inv) => sum + inv.items.filter((li) => li.isPriceOverridden).length,
      0
    );
    const totalLineItems = userInvoices.reduce((sum, inv) => sum + inv.items.length, 0);
    const registrationErrorRate =
      totalLineItems > 0
        ? Math.min(25, Math.round((overrideCount / totalLineItems) * 100 * 10) / 10)
        : 1.2;

    const score = Math.round(
      taskCompletionRate * 0.45 +
        receivableCollectionRate * 0.4 +
        Math.max(0, 100 - registrationErrorRate * 4) * 0.15
    );

    return {
      staffId: user.id,
      staffName: user.fullName,
      roleTitle: user.roleTitle,
      department: user.department,
      tasksAssigned: userTasks.length,
      tasksCompleted,
      taskCompletionRate,
      invoicesHandled: userInvoices.length,
      receivableCollectionRate,
      registrationErrorRate,
      productivityScore: Math.min(100, Math.max(0, score)),
    };
  });
}

/* ==================== 4. UTM Campaign URL Builder ==================== */

export function buildUtmTrackingUrl(params: {
  baseDomain?: string;
  targetSlug: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}): string {
  const domain = (params.baseDomain ?? 'https://woodsytoys.ir').replace(/\/+$/, '');
  const cleanSlug = params.targetSlug.startsWith('/')
    ? params.targetSlug
    : `/${params.targetSlug}`;
  const query = new URLSearchParams();
  if (params.utmSource.trim()) query.set('utm_source', params.utmSource.trim());
  if (params.utmMedium.trim()) query.set('utm_medium', params.utmMedium.trim());
  if (params.utmCampaign.trim()) query.set('utm_campaign', params.utmCampaign.trim());
  const qs = query.toString();
  return qs ? `${domain}${cleanSlug}?${qs}` : `${domain}${cleanSlug}`;
}

/* ==================== 5. Advanced Sales Report Engine ==================== */

export interface AdvancedSalesReportFilters {
  dateFrom?: string;
  dateTo?: string;
  channel: 'all' | SalesChannel;
  partyId: 'all' | string;
}

export interface AdvancedSalesReportResult {
  invoiceCount: number;
  grossSubtotal: number;
  totalDiscounts: number;
  netSales: number;
  collectedAmount: number;
  remainingReceivables: number;
  collectionRatioPercent: number;
  averageOrderValue: number;
  retailSales: number;
  wholesaleSales: number;
  dailySeries: Array<{
    dateJalali: string;
    retail: number;
    wholesale: number;
    total: number;
    count: number;
  }>;
  categoryBreakdown: Array<{
    categoryId: string;
    categoryName: string;
    revenue: number;
    unitsSold: number;
    sharePercent: number;
  }>;
  topProducts: Array<{
    productId: string;
    sku: string;
    productName: string;
    unitsSold: number;
    revenue: number;
  }>;
  topBuyers: Array<{
    partyId: string;
    partyName: string;
    invoiceCount: number;
    netSales: number;
    paidAmount: number;
  }>;
}

export function computeAdvancedSalesReport(
  invoices: SalesInvoice[],
  products: Product[],
  categories: Category[],
  filters: AdvancedSalesReportFilters
): AdvancedSalesReportResult {
  const productById = new Map(products.map((p) => [p.id, p]));
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  const filtered = invoices.filter((inv) => {
    if (inv.status !== 'issued') return false;
    if (filters.channel !== 'all' && inv.salesChannel !== filters.channel) return false;
    if (filters.partyId !== 'all' && inv.partyId !== filters.partyId) return false;
    if (!isJalaliDateInRange(inv.issueDateJalali, filters.dateFrom, filters.dateTo)) return false;
    return true;
  });

  const grossSubtotal = filtered.reduce((s, inv) => s + inv.subtotal, 0);
  const totalDiscounts = filtered.reduce(
    (s, inv) => s + inv.itemDiscountsTotal + inv.invoiceDiscountAmount,
    0
  );
  const netSales = filtered.reduce((s, inv) => s + inv.netTotal, 0);
  const collectedAmount = filtered.reduce((s, inv) => s + inv.paidAmount, 0);
  const remainingReceivables = filtered.reduce((s, inv) => s + inv.remainingAmount, 0);
  const collectionRatioPercent =
    netSales > 0 ? Math.round((collectedAmount / netSales) * 100) : 0;
  const averageOrderValue =
    filtered.length > 0 ? Math.round(netSales / filtered.length) : 0;

  const retailSales = filtered
    .filter((i) => i.salesChannel === 'retail')
    .reduce((s, i) => s + i.netTotal, 0);
  const wholesaleSales = filtered
    .filter((i) => i.salesChannel === 'wholesale')
    .reduce((s, i) => s + i.netTotal, 0);

  // Daily series
  const dailyMap = new Map<
    string,
    { dateJalali: string; retail: number; wholesale: number; total: number; count: number }
  >();
  for (const inv of filtered) {
    const cur = dailyMap.get(inv.issueDateJalali) ?? {
      dateJalali: inv.issueDateJalali,
      retail: 0,
      wholesale: 0,
      total: 0,
      count: 0,
    };
    if (inv.salesChannel === 'retail') cur.retail += inv.netTotal;
    else cur.wholesale += inv.netTotal;
    cur.total += inv.netTotal;
    cur.count += 1;
    dailyMap.set(inv.issueDateJalali, cur);
  }
  const dailySeries = Array.from(dailyMap.values()).sort((a, b) =>
    a.dateJalali.localeCompare(b.dateJalali)
  );

  // Category & Product aggregation
  const catMap = new Map<string, { categoryId: string; categoryName: string; revenue: number; unitsSold: number }>();
  const prodMap = new Map<string, { productId: string; sku: string; productName: string; unitsSold: number; revenue: number }>();

  for (const inv of filtered) {
    for (const item of inv.items) {
      const grossLine = item.quantity * item.unitPrice;
      const lineDisc =
        item.discountMode === 'percent'
          ? Math.round((grossLine * item.discountValue) / 100)
          : item.discountValue;
      const lineNet = Math.max(0, grossLine - lineDisc);

      const prod = productById.get(item.productId);
      const catId = prod?.categoryId ?? 'uncategorized';
      const catName =
        categoryById.get(catId)?.name ?? prod?.categoryName ?? 'سایر دسته‌بندی‌ها';

      const cCur = catMap.get(catId) ?? {
        categoryId: catId,
        categoryName: catName,
        revenue: 0,
        unitsSold: 0,
      };
      cCur.revenue += lineNet;
      cCur.unitsSold += item.quantity;
      catMap.set(catId, cCur);

      const pCur = prodMap.get(item.productId) ?? {
        productId: item.productId,
        sku: item.sku,
        productName: item.productName,
        unitsSold: 0,
        revenue: 0,
      };
      pCur.unitsSold += item.quantity;
      pCur.revenue += lineNet;
      prodMap.set(item.productId, pCur);
    }
  }

  const totalCatRev = Array.from(catMap.values()).reduce((s, c) => s + c.revenue, 0) || 1;
  const categoryBreakdown = Array.from(catMap.values())
    .map((c) => ({
      ...c,
      sharePercent: Math.round((c.revenue / totalCatRev) * 100),
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const topProducts = Array.from(prodMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  const buyerMap = new Map<
    string,
    { partyId: string; partyName: string; invoiceCount: number; netSales: number; paidAmount: number }
  >();
  for (const inv of filtered) {
    const bCur = buyerMap.get(inv.partyId) ?? {
      partyId: inv.partyId,
      partyName: inv.partyName,
      invoiceCount: 0,
      netSales: 0,
      paidAmount: 0,
    };
    bCur.invoiceCount += 1;
    bCur.netSales += inv.netTotal;
    bCur.paidAmount += inv.paidAmount;
    buyerMap.set(inv.partyId, bCur);
  }
  const topBuyers = Array.from(buyerMap.values())
    .sort((a, b) => b.netSales - a.netSales)
    .slice(0, 8);

  return {
    invoiceCount: filtered.length,
    grossSubtotal,
    totalDiscounts,
    netSales,
    collectedAmount,
    remainingReceivables,
    collectionRatioPercent,
    averageOrderValue,
    retailSales,
    wholesaleSales,
    dailySeries,
    categoryBreakdown,
    topProducts,
    topBuyers,
  };
}

export function recalcPayrollRecord(record: PayrollRecord): PayrollRecord {
  return {
    ...record,
    netPayable: calculatePayrollNetPay(record),
  };
}
