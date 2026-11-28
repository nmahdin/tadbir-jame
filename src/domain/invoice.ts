import type {
  DiscountMode,
  InvoiceLineItem,
  InvoicePayment,
  PaymentStatus,
  StockTransferInput,
  WarehouseStock,
} from './types';

export interface LineItemCalculation {
  grossTotal: number;
  discountAmount: number;
  netTotal: number;
}

export interface InvoiceTotalsCalculation {
  subtotal: number;
  itemDiscountsTotal: number;
  afterItemDiscounts: number;
  invoiceDiscountAmount: number;
  netTotal: number;
  totalQuantity: number;
}

export interface PaymentStateCalculation {
  paidAmount: number;
  remainingAmount: number;
  paymentStatus: PaymentStatus;
}

/**
 * Computes gross, discount, and net total for a single invoice line item (integer Toman).
 */
export function calculateLineItem(
  item: Pick<InvoiceLineItem, 'quantity' | 'unitPrice' | 'discountMode' | 'discountValue'>
): LineItemCalculation {
  const safeQty = Math.max(0, Math.floor(item.quantity));
  const safeUnitPrice = Math.max(0, Math.round(item.unitPrice));
  const grossTotal = safeQty * safeUnitPrice;

  let discountAmount = 0;
  if (item.discountMode === 'percent') {
    const clampedPct = Math.min(100, Math.max(0, item.discountValue));
    discountAmount = Math.round((grossTotal * clampedPct) / 100);
  } else {
    discountAmount = Math.min(grossTotal, Math.max(0, Math.round(item.discountValue)));
  }

  return {
    grossTotal,
    discountAmount,
    netTotal: Math.max(0, grossTotal - discountAmount),
  };
}

/**
 * Computes full invoice totals using strict integer Toman math.
 */
export function calculateInvoiceTotals(
  items: Array<Pick<InvoiceLineItem, 'quantity' | 'unitPrice' | 'discountMode' | 'discountValue'>>,
  invoiceDiscountMode: DiscountMode,
  invoiceDiscountValue: number
): InvoiceTotalsCalculation {
  let subtotal = 0;
  let itemDiscountsTotal = 0;
  let totalQuantity = 0;

  for (const item of items) {
    const calc = calculateLineItem(item);
    subtotal += calc.grossTotal;
    itemDiscountsTotal += calc.discountAmount;
    totalQuantity += Math.max(0, Math.floor(item.quantity));
  }

  const afterItemDiscounts = Math.max(0, subtotal - itemDiscountsTotal);

  let invoiceDiscountAmount = 0;
  if (invoiceDiscountMode === 'percent') {
    const clampedPct = Math.min(100, Math.max(0, invoiceDiscountValue));
    invoiceDiscountAmount = Math.round((afterItemDiscounts * clampedPct) / 100);
  } else {
    invoiceDiscountAmount = Math.min(
      afterItemDiscounts,
      Math.max(0, Math.round(invoiceDiscountValue))
    );
  }

  const netTotal = Math.max(0, afterItemDiscounts - invoiceDiscountAmount);

  return {
    subtotal,
    itemDiscountsTotal,
    afterItemDiscounts,
    invoiceDiscountAmount,
    netTotal,
    totalQuantity,
  };
}

/**
 * Computes payment status & remaining balance from netTotal and recorded payments.
 * Supports unpaid, partial, and fully paid invoices.
 */
export function calculatePaymentState(
  netTotal: number,
  payments: Array<Pick<InvoicePayment, 'amount'>>
): PaymentStateCalculation {
  const safeNet = Math.max(0, Math.round(netTotal));
  const paidAmount = payments.reduce((sum, p) => sum + Math.max(0, Math.round(p.amount)), 0);
  const remainingAmount = Math.max(0, safeNet - paidAmount);

  let paymentStatus: PaymentStatus = 'unpaid';
  if (safeNet > 0 && paidAmount >= safeNet) {
    paymentStatus = 'paid';
  } else if (paidAmount > 0 && paidAmount < safeNet) {
    paymentStatus = 'partial';
  }

  return {
    paidAmount,
    remainingAmount,
    paymentStatus,
  };
}

/**
 * Derives available stock from physical and reserved stock.
 */
export function getAvailableStock(stock: Pick<WarehouseStock, 'physicalQty' | 'reservedQty'>): number {
  return Math.max(0, stock.physicalQty - stock.reservedQty);
}

/**
 * Computes total physical, reserved, and available stock for a product across all warehouses or one warehouse.
 */
export function computeProductStockSummary(
  stocks: WarehouseStock[],
  productId: string,
  warehouseId?: string
): { physicalQty: number; reservedQty: number; availableQty: number } {
  const filtered = stocks.filter(
    (s) => s.productId === productId && (!warehouseId || s.warehouseId === warehouseId)
  );
  const physicalQty = filtered.reduce((acc, s) => acc + s.physicalQty, 0);
  const reservedQty = filtered.reduce((acc, s) => acc + s.reservedQty, 0);
  const availableQty = Math.max(0, physicalQty - reservedQty);
  return { physicalQty, reservedQty, availableQty };
}

/**
 * Validates a stock transfer request between warehouses against available (unreserved) stock.
 */
export function validateStockTransfer(
  input: StockTransferInput,
  stocks: WarehouseStock[]
): { valid: boolean; error?: string; availableInSource: number } {
  if (!input.productId) {
    return { valid: false, error: 'لطفاً کالا را انتخاب کنید.', availableInSource: 0 };
  }
  if (!input.fromWarehouseId || !input.toWarehouseId) {
    return { valid: false, error: 'انبار مبدأ و مقصد را انتخاب کنید.', availableInSource: 0 };
  }
  if (input.fromWarehouseId === input.toWarehouseId) {
    return {
      valid: false,
      error: 'انبار مبدأ و انبار مقصد نمی‌توانند یکسان باشند.',
      availableInSource: 0,
    };
  }
  const sourceRecord = stocks.find(
    (s) => s.productId === input.productId && s.warehouseId === input.fromWarehouseId
  );
  const availableInSource = sourceRecord ? getAvailableStock(sourceRecord) : 0;

  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    return {
      valid: false,
      error: 'تعداد انتقال باید یک عدد صحیح بزرگ‌تر از صفر باشد.',
      availableInSource,
    };
  }
  if (input.quantity > availableInSource) {
    return {
      valid: false,
      error: `موجودی قابل انتقال در انبار مبدأ کافی نیست (حداکثر ${availableInSource} عدد).`,
      availableInSource,
    };
  }

  return { valid: true, availableInSource };
}
