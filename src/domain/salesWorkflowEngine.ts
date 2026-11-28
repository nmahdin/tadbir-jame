import { calculateLineItem, calculatePaymentState } from './invoice';
import { compareJalaliDates, diffJalaliDays } from './jalali';
import type {
  B2BPipelineLead,
  B2BPipelineStage,
  CarrierType,
  OperationalTask,
  PaymentStatus,
  SalesInvoice,
  SalesReturn,
  SalesReturnCondition,
  SalesReturnItem,
  ShipmentStatus,
} from './types';

/* ==================== Formal Proforma Validity Engine ==================== */

export interface ProformaValidityResult {
  isExpired: boolean;
  daysRemaining: number; // negative if expired
  statusLabel: string;
  tone: 'success' | 'warning' | 'danger';
}

export function evaluateProformaValidity(
  validUntilJalali: string | undefined,
  todayJalali: string
): ProformaValidityResult {
  if (!validUntilJalali) {
    return {
      isExpired: false,
      daysRemaining: 7,
      statusLabel: 'معتبر',
      tone: 'success',
    };
  }
  const daysRemaining = diffJalaliDays(todayJalali, validUntilJalali);
  if (daysRemaining < 0) {
    return {
      isExpired: true,
      daysRemaining,
      statusLabel: 'منقضی‌شده',
      tone: 'danger',
    };
  }
  if (daysRemaining <= 2) {
    return {
      isExpired: false,
      daysRemaining,
      statusLabel: daysRemaining === 0 ? 'آخرین روز اعتبار' : 'نزدیک انقضا',
      tone: 'warning',
    };
  }
  return {
    isExpired: false,
    daysRemaining,
    statusLabel: 'معتبر و آماده تأیید',
    tone: 'success',
  };
}

/* ==================== Sales Returns & Quarantine Routing Engine ==================== */

export interface SalesReturnRequestLine {
  invoiceLineId: string;
  quantity: number;
  condition: SalesReturnCondition;
  reason: string;
}

export interface ComputedSalesReturnResult {
  ok: boolean;
  error?: string;
  items: SalesReturnItem[];
  totalCreditToman: number;
  healthyUnitsCount: number;
  damagedUnitsCount: number;
  healthyRestockDeltas: Array<{
    productId: string;
    sku: string;
    productName: string;
    warehouseId: string;
    quantity: number;
  }>;
  damagedQuarantineItems: Array<{
    productId: string;
    sku: string;
    productName: string;
    imageUrl: string;
    warehouseId: string;
    quantity: number;
    reason: string;
  }>;
  updatedReturnedTotal: number;
  updatedRemainingAmount: number;
  updatedPaymentStatus: PaymentStatus;
  partyBalanceDeduction: number;
}

export function getAlreadyReturnedQtyByLine(
  invoiceId: string,
  existingReturns: SalesReturn[]
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const ret of existingReturns) {
    if (ret.invoiceId !== invoiceId) continue;
    for (const item of ret.items) {
      map[item.invoiceLineId] = (map[item.invoiceLineId] ?? 0) + item.quantity;
    }
  }
  return map;
}

export function validateAndComputeSalesReturn(
  invoice: SalesInvoice,
  existingReturns: SalesReturn[],
  requestedLines: SalesReturnRequestLine[]
): ComputedSalesReturnResult {
  const emptyFail = (error: string): ComputedSalesReturnResult => ({
    ok: false,
    error,
    items: [],
    totalCreditToman: 0,
    healthyUnitsCount: 0,
    damagedUnitsCount: 0,
    healthyRestockDeltas: [],
    damagedQuarantineItems: [],
    updatedReturnedTotal: invoice.returnedTotalToman ?? 0,
    updatedRemainingAmount: invoice.remainingAmount,
    updatedPaymentStatus: invoice.paymentStatus,
    partyBalanceDeduction: 0,
  });

  if (invoice.status !== 'issued') {
    return emptyFail('ثبت برگشت از فروش فقط برای فاکتورهای صادرشده امکان‌پذیر است.');
  }

  const activeRequests = requestedLines.filter((r) => r.quantity > 0);
  if (activeRequests.length === 0) {
    return emptyFail('حداقل یک قلم با تعداد برگشتی بزرگ‌تر از صفر انتخاب کنید.');
  }

  const prevReturnedMap = getAlreadyReturnedQtyByLine(invoice.id, existingReturns);
  const computedItems: SalesReturnItem[] = [];
  const healthyRestockDeltas: ComputedSalesReturnResult['healthyRestockDeltas'] = [];
  const damagedQuarantineItems: ComputedSalesReturnResult['damagedQuarantineItems'] = [];

  // Proportional invoice-level discount ratio so return credit accurately reflects invoiced net
  const afterLineDiscountSubtotal = Math.max(1, invoice.subtotal - invoice.itemDiscountsTotal);
  const invoiceDiscountRatio =
    invoice.invoiceDiscountAmount > 0
      ? Math.min(1, invoice.invoiceDiscountAmount / afterLineDiscountSubtotal)
      : 0;

  let totalCreditToman = 0;
  let healthyUnitsCount = 0;
  let damagedUnitsCount = 0;

  for (const req of activeRequests) {
    const invLine = invoice.items.find((l) => l.id === req.invoiceLineId);
    if (!invLine) {
      return emptyFail('ردیف انتخاب‌شده در اقلام فاکتور یافت نشد.');
    }
    const qty = Math.floor(req.quantity);
    const alreadyReturned = prevReturnedMap[invLine.id] ?? 0;
    const maxReturnable = Math.max(0, invLine.quantity - alreadyReturned);
    if (qty <= 0 || qty > maxReturnable) {
      return emptyFail(
        `تعداد برگشتی برای «${invLine.productName}» نمی‌تواند بیشتر از ${maxReturnable} عدد باشد.`
      );
    }

    const lineCalc = calculateLineItem(invLine);
    const lineUnitAfterLineDiscount =
      invLine.quantity > 0 ? lineCalc.netTotal / invLine.quantity : invLine.unitPrice;
    const effectiveUnitNet = Math.max(
      0,
      Math.round(lineUnitAfterLineDiscount * (1 - invoiceDiscountRatio))
    );
    const lineCredit = effectiveUnitNet * qty;
    totalCreditToman += lineCredit;

    computedItems.push({
      id: `sri-${invLine.id}-${qty}`,
      invoiceLineId: invLine.id,
      productId: invLine.productId,
      sku: invLine.sku,
      productName: invLine.productName,
      imageUrl: invLine.imageUrl,
      warehouseId: invLine.warehouseId,
      quantity: qty,
      unitNetPrice: effectiveUnitNet,
      lineCreditTotal: lineCredit,
      condition: req.condition,
      reason: req.reason.trim() || (req.condition === 'damaged' ? 'آسیب‌دیدگی در ارسال' : 'برگشت سالم کالا'),
    });

    if (req.condition === 'healthy') {
      healthyUnitsCount += qty;
      healthyRestockDeltas.push({
        productId: invLine.productId,
        sku: invLine.sku,
        productName: invLine.productName,
        warehouseId: invLine.warehouseId,
        quantity: qty,
      });
    } else {
      damagedUnitsCount += qty;
      damagedQuarantineItems.push({
        productId: invLine.productId,
        sku: invLine.sku,
        productName: invLine.productName,
        imageUrl: invLine.imageUrl,
        warehouseId: invLine.warehouseId,
        quantity: qty,
        reason: req.reason.trim() || 'مرجوعی آسیب‌دیده از فاکتور فروش',
      });
    }
  }

  const prevReturnedTotal = invoice.returnedTotalToman ?? 0;
  const updatedReturnedTotal = Math.min(invoice.netTotal, prevReturnedTotal + totalCreditToman);
  const effectiveNetAfterReturns = Math.max(0, invoice.netTotal - updatedReturnedTotal);
  const payState = calculatePaymentState(effectiveNetAfterReturns, invoice.payments);

  return {
    ok: true,
    items: computedItems,
    totalCreditToman,
    healthyUnitsCount,
    damagedUnitsCount,
    healthyRestockDeltas,
    damagedQuarantineItems,
    updatedReturnedTotal,
    updatedRemainingAmount: payState.remainingAmount,
    updatedPaymentStatus: payState.paymentStatus,
    partyBalanceDeduction: totalCreditToman,
  };
}

/* ==================== B2B Sales Pipeline Funnel Engine ==================== */

export const B2B_PIPELINE_STAGES: Array<{
  id: B2BPipelineStage;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'initial_contact',
    label: 'تماس اولیه',
    shortLabel: 'تماس اولیه',
    description: 'معرفی برند وودزی تویز و بررسی نیاز فروشگاه',
  },
  {
    id: 'catalog_sent',
    label: 'ارسال کاتالوگ اختصاصی',
    shortLabel: 'ارسال کاتالوگ',
    description: 'ارسال کاتالوگ قیمت عمده و شرایط همکاری',
  },
  {
    id: 'sample_sent',
    label: 'ارسال نمونه',
    shortLabel: 'ارسال نمونه',
    description: 'ارسال بسته نمونه چوب راش و ارزیابی کیفیت توسط فروشگاه',
  },
  {
    id: 'first_wholesale_order',
    label: 'اولین سفارش عمده',
    shortLabel: 'همکار فعال',
    description: 'تبدیل به همکار عمده و ثبت اولین پیش‌فاکتور یا سفارش',
  },
];

export interface PipelineMetricsSummary {
  totalLeads: number;
  activeProspects: number;
  nearConversionCount: number; // in sample_sent stage
  convertedCount: number; // in first_wholesale_order
  conversionRatePercent: number;
  totalEstimatedMonthlyVolume: number;
  nearConversionVolume: number;
  countsByStage: Record<B2BPipelineStage, number>;
  volumeByStage: Record<B2BPipelineStage, number>;
}

export function computePipelineMetrics(leads: B2BPipelineLead[]): PipelineMetricsSummary {
  const countsByStage: Record<B2BPipelineStage, number> = {
    initial_contact: 0,
    catalog_sent: 0,
    sample_sent: 0,
    first_wholesale_order: 0,
  };
  const volumeByStage: Record<B2BPipelineStage, number> = {
    initial_contact: 0,
    catalog_sent: 0,
    sample_sent: 0,
    first_wholesale_order: 0,
  };

  let totalEstimatedMonthlyVolume = 0;
  for (const lead of leads) {
    countsByStage[lead.stage] += 1;
    volumeByStage[lead.stage] += lead.estimatedMonthlyOrderToman;
    totalEstimatedMonthlyVolume += lead.estimatedMonthlyOrderToman;
  }

  const totalLeads = leads.length;
  const convertedCount = countsByStage.first_wholesale_order;
  const nearConversionCount = countsByStage.sample_sent;
  const activeProspects = totalLeads - convertedCount;
  const conversionRatePercent =
    totalLeads > 0 ? Math.round((convertedCount / totalLeads) * 100) : 0;

  return {
    totalLeads,
    activeProspects,
    nearConversionCount,
    convertedCount,
    conversionRatePercent,
    totalEstimatedMonthlyVolume,
    nearConversionVolume: volumeByStage.sample_sent,
    countsByStage,
    volumeByStage,
  };
}

/* ==================== Shipment Tracking Helpers ==================== */

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  pending_pack: 'در صف بسته‌بندی',
  packing: 'در حال بسته‌بندی',
  handed_to_carrier: 'تحویل به باربری',
  delivered: 'تحویل‌شده به مشتری',
};

export const CARRIER_TYPE_LABELS: Record<CarrierType, string> = {
  tipax: 'تیپاکس',
  post: 'پست پیشتاز',
  freight: 'باربری عمده (بین‌شهری)',
  courier: 'پیک اختصاصی تهران',
  pickup: 'تحویل حضوری از انبار/فروشگاه',
};

export function getShipmentStepIndex(status: ShipmentStatus | undefined): number {
  if (!status || status === 'pending_pack') return 0;
  if (status === 'packing') return 1;
  if (status === 'handed_to_carrier') return 2;
  return 3;
}

/* ==================== Staff Task Workload Engine ==================== */

export interface StaffTaskWorkload {
  assigneeId: string;
  assigneeName: string;
  totalTasks: number;
  openCount: number;
  inProgressCount: number;
  doneCount: number;
  overdueCount: number;
  highPriorityOpenCount: number;
  completionRatePercent: number;
}

export function isTaskOverdue(task: OperationalTask, todayJalali: string): boolean {
  if (task.status === 'done') return false;
  return compareJalaliDates(task.dueDateJalali, todayJalali) < 0;
}

export function getTaskSubtaskProgress(task: OperationalTask): {
  total: number;
  done: number;
  percent: number;
} {
  const subs = task.subtasks ?? [];
  const total = subs.length;
  const done = subs.filter((s) => s.done).length;
  const percent = total > 0 ? Math.round((done / total) * 100) : task.status === 'done' ? 100 : 0;
  return { total, done, percent };
}

export function computeTaskWorkloadByAssignee(
  tasks: OperationalTask[],
  todayJalali: string
): StaffTaskWorkload[] {
  const map = new Map<string, StaffTaskWorkload>();

  for (const task of tasks) {
    let entry = map.get(task.assigneeId);
    if (!entry) {
      entry = {
        assigneeId: task.assigneeId,
        assigneeName: task.assigneeName,
        totalTasks: 0,
        openCount: 0,
        inProgressCount: 0,
        doneCount: 0,
        overdueCount: 0,
        highPriorityOpenCount: 0,
        completionRatePercent: 0,
      };
      map.set(task.assigneeId, entry);
    }

    entry.totalTasks += 1;
    if (task.status === 'open') entry.openCount += 1;
    else if (task.status === 'in_progress') entry.inProgressCount += 1;
    else if (task.status === 'done') entry.doneCount += 1;

    if (isTaskOverdue(task, todayJalali)) {
      entry.overdueCount += 1;
    }
    if (task.status !== 'done' && task.priority === 'high') {
      entry.highPriorityOpenCount += 1;
    }
  }

  return Array.from(map.values())
    .map((w) => ({
      ...w,
      completionRatePercent:
        w.totalTasks > 0 ? Math.round((w.doneCount / w.totalTasks) * 100) : 0,
    }))
    .sort((a, b) => b.openCount + b.inProgressCount - (a.openCount + a.inProgressCount));
}
