import type { DailySalesPoint, SalesInvoice } from './types';
import { compareJalaliDates } from './jalali';

export interface BaseDailySalesSeed {
  dateJalali: string;
  shortLabel: string;
  baseRetailSales: number;
  baseWholesaleSales: number;
  baseInvoiceCount: number;
}

export const LAST_7_DAYS_SALES_SEED: BaseDailySalesSeed[] = [
  {
    dateJalali: '۱۴۰۴/۰۸/۱۵',
    shortLabel: '۱۵ آبان',
    baseRetailSales: 3_420_000,
    baseWholesaleSales: 5_800_000,
    baseInvoiceCount: 5,
  },
  {
    dateJalali: '۱۴۰۴/۰۸/۱۶',
    shortLabel: '۱۶ آبان',
    baseRetailSales: 4_180_000,
    baseWholesaleSales: 7_200_000,
    baseInvoiceCount: 6,
  },
  {
    dateJalali: '۱۴۰۴/۰۸/۱۷',
    shortLabel: '۱۷ آبان',
    baseRetailSales: 3_650_000,
    baseWholesaleSales: 6_450_000,
    baseInvoiceCount: 5,
  },
  {
    dateJalali: '۱۴۰۴/۰۸/۱۸',
    shortLabel: '۱۸ آبان',
    baseRetailSales: 2_980_000,
    baseWholesaleSales: 0,
    baseInvoiceCount: 3,
  },
  {
    dateJalali: '۱۴۰۴/۰۸/۱۹',
    shortLabel: '۱۹ آبان',
    baseRetailSales: 4_820_000,
    baseWholesaleSales: 6_100_000,
    baseInvoiceCount: 6,
  },
  {
    dateJalali: '۱۴۰۴/۰۸/۲۰',
    shortLabel: '۲۰ آبان',
    baseRetailSales: 5_240_000,
    baseWholesaleSales: 8_950_000,
    baseInvoiceCount: 7,
  },
  {
    dateJalali: '۱۴۰۴/۰۸/۲۱',
    shortLabel: '۲۱ آبان',
    baseRetailSales: 3_960_000,
    baseWholesaleSales: 11_400_000,
    baseInvoiceCount: 6,
  },
];

/**
 * Builds the 7-day daily sales revenue series combining realistic daily operational baseline
 * with any live issued invoices recorded in the store on those dates.
 */
export function buildDailySalesSeries(
  invoices: SalesInvoice[],
  seed: BaseDailySalesSeed[] = LAST_7_DAYS_SALES_SEED
): DailySalesPoint[] {
  const issued = invoices.filter((inv) => inv.status === 'issued');

  return seed.map((day) => {
    const dayInvoices = issued.filter(
      (inv) => compareJalaliDates(inv.issueDateJalali, day.dateJalali) === 0
    );
    const liveRetail = dayInvoices
      .filter((i) => i.salesChannel === 'retail')
      .reduce((sum, i) => sum + i.netTotal, 0);
    const liveWholesale = dayInvoices
      .filter((i) => i.salesChannel === 'wholesale')
      .reduce((sum, i) => sum + i.netTotal, 0);

    const retailSales = day.baseRetailSales + liveRetail;
    const wholesaleSales = day.baseWholesaleSales + liveWholesale;

    return {
      dateJalali: day.dateJalali,
      shortLabel: day.shortLabel,
      retailSales,
      wholesaleSales,
      totalSales: retailSales + wholesaleSales,
      invoiceCount: day.baseInvoiceCount + dayInvoices.length,
    };
  });
}

/**
 * Calculates updated lastPurchasePrice and Weighted Average Cost (integer Toman)
 * when recording a new purchase batch for an existing product.
 */
export function computeUpdatedPurchaseValuation(params: {
  currentPhysicalQty: number;
  currentAverageCost: number;
  purchasedQty: number;
  purchaseUnitCost: number;
}): { lastPurchasePrice: number; averageInventoryValuation: number } {
  const { currentPhysicalQty, currentAverageCost, purchasedQty, purchaseUnitCost } = params;
  const safeExistingQty = Math.max(0, Math.round(currentPhysicalQty));
  const safePurchasedQty = Math.max(1, Math.round(purchasedQty));
  const safeUnitCost = Math.max(0, Math.round(purchaseUnitCost));

  const totalQty = safeExistingQty + safePurchasedQty;
  const totalValue =
    safeExistingQty * Math.max(0, Math.round(currentAverageCost)) +
    safePurchasedQty * safeUnitCost;

  return {
    lastPurchasePrice: safeUnitCost,
    averageInventoryValuation: totalQty > 0 ? Math.round(totalValue / totalQty) : safeUnitCost,
  };
}

/**
 * Generates a UTF-8 BOM CSV string so Persian text opens cleanly in Microsoft Excel.
 */
export function buildCsvContent(headers: string[], rows: Array<Array<string | number>>): string {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function triggerCsvDownload(
  headers: string[],
  rows: Array<Array<string | number>>,
  filename: string
): void {
  const content = buildCsvContent(headers, rows);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
