import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Edit3,
  FileCheck2,
  FileEdit,
  FileText,
  Info,
  Lock,
  Package,
  Printer,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  Truck,
  User,
  Warehouse,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { CurrencyInput, Field, Input } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { PaymentDeleteModal, PaymentEditModal } from '../../components/ui/PaymentEditModal';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { SettlementPlanCard } from '../../components/ui/SettlementPlanCard';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { useAdminStore } from '../../services/store';
import { calculateLineItem } from '../../domain/invoice';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import {
  CARRIER_TYPE_LABELS,
  evaluateProformaValidity,
  getShipmentStepIndex,
  SHIPMENT_STATUS_LABELS,
} from '../../domain/salesWorkflowEngine';
import {
  deriveInvoiceLifecycle,
  INVOICE_LIFECYCLE_STEPS,
} from '../../domain/invoiceLifecycle';
import type {
  CarrierType,
  InvoicePayment,
  InvoiceShipment,
  ShipmentStatus,
} from '../../domain/types';
import { RecordPaymentModal } from './InvoiceModals';
import { SalesReturnModal } from '../sales/SalesReturnModal';

const SHIPMENT_STEPS: Array<{ id: ShipmentStatus; label: string }> = [
  { id: 'pending_pack', label: 'در صف بسته‌بندی' },
  { id: 'packing', label: 'در حال بسته‌بندی' },
  { id: 'handed_to_carrier', label: 'تحویل به باربری' },
  { id: 'delivered', label: 'تحویل‌شده' },
];

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    invoices,
    parties,
    mediaAssets,
    financialAccounts,
    salesReturns,
    permissions,
    recordInvoicePayment,
    setDocumentSettlementPlan,
    convertProformaToInvoice,
    updateInvoiceShipment,
    pushToast,
  } = useAdminStore();

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payPrefill, setPayPrefill] = useState<{ amount?: number; note?: string }>({});
  const [editingPayment, setEditingPayment] = useState<InvoicePayment | null>(null);
  const [deletingPayment, setDeletingPayment] = useState<InvoicePayment | null>(null);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const canEditPayments = Boolean(permissions.canEditInvoicePayments);

  const openPaymentModal = (amount?: number, note?: string) => {
    setPayPrefill({ amount, note });
    setPayModalOpen(true);
  };

  const invoice = useMemo(() => invoices.find((inv) => inv.id === id) ?? null, [invoices, id]);
  const party = useMemo(
    () => (invoice ? parties.find((p) => p.id === invoice.partyId) ?? null : null),
    [invoice, parties]
  );

  const linkedReturns = useMemo(
    () => (invoice ? salesReturns.filter((r) => r.invoiceId === invoice.id) : []),
    [invoice, salesReturns]
  );

  // Shipment local form state synced with current invoice
  const [shipStatus, setShipStatus] = useState<ShipmentStatus>(
    invoice?.shipment?.status ?? 'pending_pack'
  );
  const [shipCarrierType, setShipCarrierType] = useState<CarrierType>(
    invoice?.shipment?.carrierType ?? 'tipax'
  );
  const [shipCarrierName, setShipCarrierName] = useState<string>(
    invoice?.shipment?.carrierName ?? ''
  );
  const [shipTrackingCode, setShipTrackingCode] = useState<string>(
    invoice?.shipment?.trackingCode ?? ''
  );
  const [shipCostToman, setShipCostToman] = useState<number>(
    invoice?.shipment?.shippingCostToman ?? 0
  );
  const [shipDispatchedDate, setShipDispatchedDate] = useState<string>(
    invoice?.shipment?.dispatchedAtJalali ?? ''
  );
  const [shipDeliveredDate, setShipDeliveredDate] = useState<string>(
    invoice?.shipment?.deliveredAtJalali ?? ''
  );
  const [shipNotes, setShipNotes] = useState<string>(invoice?.shipment?.recipientNote ?? '');

  useEffect(() => {
    if (!invoice) return;
    setShipStatus(invoice.shipment?.status ?? 'pending_pack');
    setShipCarrierType(invoice.shipment?.carrierType ?? 'tipax');
    setShipCarrierName(invoice.shipment?.carrierName ?? '');
    setShipTrackingCode(invoice.shipment?.trackingCode ?? '');
    setShipCostToman(invoice.shipment?.shippingCostToman ?? 0);
    setShipDispatchedDate(invoice.shipment?.dispatchedAtJalali ?? '');
    setShipDeliveredDate(invoice.shipment?.deliveredAtJalali ?? '');
    setShipNotes(invoice.shipment?.recipientNote ?? '');
  }, [invoice?.id, invoice?.shipment]);

  const attachedFiles = useMemo(() => {
    if (!invoice) return [];
    return mediaAssets.filter((m) =>
      m.linkedEntities.some(
        (ref) => ref.includes(invoice.invoiceNumber) || (party && ref.includes(party.name))
      )
    );
  }, [invoice, mediaAssets, party]);

  if (!invoice) {
    return (
      <div className="woodsy-card">
        <EmptyState
          title="فاکتور موردنظر یافت نشد"
          description="احتمالاً شناسه فاکتور نادرست است یا این سند حذف شده است."
          action={
            <Button variant="primary" onClick={() => navigate('/sales/invoices')}>
              بازگشت به فهرست فاکتورها
            </Button>
          }
        />
      </div>
    );
  }

  const isProforma = invoice.status === 'proforma';
  const isDraft = invoice.status === 'draft';
  const isIssued = invoice.status === 'issued';
  const proformaValidity = isProforma
    ? evaluateProformaValidity(invoice.proformaValidUntilJalali, CURRENT_JALALI_TODAY)
    : null;
  const shareUrl = `https://woodsytoys.ir/proforma/${invoice.proformaShareToken ?? invoice.invoiceNumber}`;

  const effectiveNetAfterReturns = Math.max(
    0,
    invoice.netTotal - (invoice.returnedTotalToman ?? 0)
  );
  const paidPercent =
    effectiveNetAfterReturns > 0
      ? Math.min(100, Math.round((invoice.paidAmount / effectiveNetAfterReturns) * 100))
      : invoice.returnedTotalToman && invoice.returnedTotalToman >= invoice.netTotal
        ? 100
        : 0;

  const currentShipStepIndex = getShipmentStepIndex(shipStatus);

  const handleConvertProforma = () => {
    const res = convertProformaToInvoice(invoice.id, true);
    if (!res.ok) {
      pushToast({
        tone: 'error',
        title: 'خطا در تبدیل پیش‌فاکتور',
        description: res.error,
      });
    }
  };

  const handleCopyShareLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    setCopiedShareLink(true);
    pushToast({
      tone: 'success',
      title: 'لینک پیش‌فاکتور رسمی کپی شد',
      description: 'می‌توانید این لینک را برای تأیید همکار یا مهدکودک ارسال کنید.',
    });
    window.setTimeout(() => setCopiedShareLink(false), 1800);
  };

  const handleCopyTracking = () => {
    if (!shipTrackingCode.trim()) return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shipTrackingCode.trim()).catch(() => {});
    }
    setCopiedTracking(true);
    pushToast({
      tone: 'info',
      title: 'کد پیگیری کپی شد',
      description: shipTrackingCode.trim(),
    });
    window.setTimeout(() => setCopiedTracking(false), 1800);
  };

  const handleSaveShipment = () => {
    const payload: InvoiceShipment = {
      status: shipStatus,
      carrierType: shipCarrierType,
      carrierName: shipCarrierName.trim() || CARRIER_TYPE_LABELS[shipCarrierType],
      trackingCode: shipTrackingCode.trim(),
      shippingCostToman: Math.max(0, shipCostToman),
      dispatchedAtJalali:
        shipDispatchedDate ||
        (shipStatus === 'handed_to_carrier' || shipStatus === 'delivered'
          ? CURRENT_JALALI_TODAY
          : undefined),
      deliveredAtJalali:
        shipDeliveredDate || (shipStatus === 'delivered' ? CURRENT_JALALI_TODAY : undefined),
      recipientNote: shipNotes.trim() || undefined,
    };
    updateInvoiceShipment(invoice.id, payload);
  };

  const lifecycle = deriveInvoiceLifecycle(invoice, CURRENT_JALALI_TODAY);

  const handleExecuteNextAction = () => {
    const actionType = lifecycle.nextAction.type;
    if (actionType === 'complete_draft') {
      navigate(`/sales/invoices/new?draft=${invoice.id}`);
      return;
    }
    if (actionType === 'convert_proforma') {
      handleConvertProforma();
      return;
    }
    if (actionType === 'record_payment') {
      openPaymentModal();
      return;
    }
    if (
      actionType === 'start_packing' ||
      actionType === 'hand_to_carrier' ||
      actionType === 'mark_delivered'
    ) {
      const nextStatus: ShipmentStatus =
        actionType === 'start_packing'
          ? 'packing'
          : actionType === 'hand_to_carrier'
            ? 'handed_to_carrier'
            : 'delivered';
      const payload: InvoiceShipment = {
        status: nextStatus,
        carrierType: shipCarrierType,
        carrierName: shipCarrierName.trim() || CARRIER_TYPE_LABELS[shipCarrierType],
        trackingCode: shipTrackingCode.trim(),
        shippingCostToman: Math.max(0, shipCostToman),
        dispatchedAtJalali:
          shipDispatchedDate ||
          (nextStatus === 'handed_to_carrier' || nextStatus === 'delivered'
            ? CURRENT_JALALI_TODAY
            : undefined),
        deliveredAtJalali:
          shipDeliveredDate || (nextStatus === 'delivered' ? CURRENT_JALALI_TODAY : undefined),
        recipientNote: shipNotes.trim() || undefined,
      };
      setShipStatus(nextStatus);
      updateInvoiceShipment(invoice.id, payload);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          isProforma
            ? `پیش‌فاکتور رسمی ${invoice.invoiceNumber}`
            : `جزئیات فاکتور ${invoice.invoiceNumber}`
        }
        subtitle={`صادرشده برای ${invoice.partyName} · کانال ${
          invoice.salesChannel === 'wholesale' ? 'عمده‌فروشی / همکار' : 'خرده‌فروشی'
        }`}
        meta={
          <span className="inline-flex items-center gap-2 flex-wrap">
            {isDraft ? (
              <StatusText tone="neutral" label="پیش‌نویس" />
            ) : isProforma && proformaValidity ? (
              <StatusText
                tone={proformaValidity.tone}
                label={`پیش‌فاکتور رسمی · ${proformaValidity.statusLabel}`}
              />
            ) : invoice.paymentStatus === 'paid' ? (
              <StatusText tone="success" label="تسویه کامل" />
            ) : invoice.paymentStatus === 'partial' ? (
              <StatusText tone="warning" label="پرداخت جزئی" />
            ) : (
              <StatusText tone="danger" label="پرداخت‌نشده" />
            )}
            {invoice.priceSnapshotLocked && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#354B7C]">
                  <Lock className="w-3 h-3" />
                  قیمت‌ها ثبت‌شده
                </span>
              </>
            )}
            {isIssued && invoice.shipment && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#47536A]">
                  <Truck className="w-3.5 h-3.5 text-[#354B7C]" />
                  {SHIPMENT_STATUS_LABELS[invoice.shipment.status]}
                </span>
              </>
            )}
          </span>
        }
        backTo={isProforma ? '/sales/proformas' : '/sales/invoices'}
        backLabel={isProforma ? 'بازگشت به فهرست پیش‌فاکتورها' : 'بازگشت به فهرست فاکتورها'}
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Button
              variant="secondary"
              size="sm"
              icon={<Printer className="w-4 h-4" />}
              onClick={() => window.print()}
            >
              {isProforma ? 'چاپ پیش‌فاکتور رسمی' : 'چاپ فاکتور'}
            </Button>
            {isDraft ? (
              <Link to={`/sales/invoices/new?draft=${invoice.id}`}>
                <Button variant="primary" icon={<FileEdit className="w-4 h-4" />}>
                  تکمیل و صدور
                </Button>
              </Link>
            ) : isProforma ? (
              <>
                <Link to={`/sales/invoices/new?draft=${invoice.id}`}>
                  <Button variant="secondary" size="sm" icon={<FileEdit className="w-4 h-4" />}>
                    ویرایش پیش‌فاکتور
                  </Button>
                </Link>
                <Button
                  variant="primary"
                  icon={<FileCheck2 className="w-4 h-4" />}
                  onClick={handleConvertProforma}
                >
                  تبدیل به فاکتور فروش رسمی
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<RotateCcw className="w-4 h-4" />}
                  onClick={() => setReturnModalOpen(true)}
                >
                  ثبت برگشت از فروش
                </Button>
                <Link to={`/sales/invoices/${invoice.id}/edit`}>
                  <Button variant="secondary" size="sm" icon={<FileEdit className="w-4 h-4" />}>
                    ویرایش فاکتور
                  </Button>
                </Link>
                {invoice.remainingAmount > 0 && (
                  <Button
                    variant="primary"
                    icon={<CreditCard className="w-4 h-4" />}
                    onClick={() => openPaymentModal()}
                  >
                    ثبت دریافتی جدید
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      {/* Smart 5-Step Invoice Lifecycle Bar */}
      <section
        aria-label="وضعیت هوشمند چرخه فاکتور"
        className="woodsy-card p-5 space-y-4 no-print"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#171F2E] dark:text-slate-100">
                <Sparkles className="w-4 h-4 text-[#354B7C] dark:text-[#8FB0F0]" aria-hidden="true" />
                <span>وضعیت هوشمند چرخه سند</span>
              </span>
              <span className="text-[#CBD3E3] dark:text-slate-600" aria-hidden="true">·</span>
              <StatusText tone={lifecycle.tone} label={lifecycle.label} />
              <span className="text-[#CBD3E3] dark:text-slate-600" aria-hidden="true">·</span>
              <span className="text-[12px] font-medium text-[#5B657A] dark:text-slate-400 tabular-nums">
                گام {formatPersianNumber(lifecycle.stepIndex)} از {formatPersianNumber(lifecycle.totalSteps)}
              </span>
            </div>
            <p className="text-[12.5px] text-[#5B657A] dark:text-slate-400 leading-relaxed">
              {lifecycle.explanation}
            </p>
          </div>

          {lifecycle.nextAction.type !== 'none' && (
            <div className="shrink-0">
              <Button
                variant="primary"
                size="sm"
                icon={<ArrowLeft className="w-3.5 h-3.5" />}
                onClick={handleExecuteNextAction}
              >
                اقدام پیشنهادی: {lifecycle.nextAction.label}
              </Button>
            </div>
          )}
        </div>

        {/* 5-Step Horizontal Visual Track */}
        <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {INVOICE_LIFECYCLE_STEPS.map((step) => {
            const isCompleted = lifecycle.stepIndex > step.index || lifecycle.stage === 'completed';
            const isCurrent =
              lifecycle.stepIndex === step.index && lifecycle.stage !== 'completed';
            return (
              <li
                key={step.index}
                className={`px-3 py-2.5 rounded-xl border transition-colors ${
                  isCompleted
                    ? 'bg-[#F2FAF6] dark:bg-emerald-500/10 border-[#C7E7D8] dark:border-emerald-500/30 text-[#1D7A56] dark:text-emerald-300'
                    : isCurrent
                      ? 'bg-[#EEF3FC] dark:bg-[#4663A2]/20 border-[#354B7C] dark:border-[#6B8BD6] text-[#171F2E] dark:text-slate-100'
                      : 'bg-[#FAFBFD] dark:bg-[#0F172A]/70 border-[#E6EAF3] dark:border-slate-800 text-[#7A859C] dark:text-slate-500'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold tabular-nums">
                    گام {formatPersianNumber(step.index)}
                  </span>
                  {isCompleted ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : isCurrent ? (
                    <span className="w-2 h-2 rounded-full bg-[#354B7C] dark:bg-[#8FB0F0]" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-[#D2D9E6] dark:bg-slate-700" />
                  )}
                </div>
                <p className="text-[12px] font-semibold mt-1 truncate">{step.title}</p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Formal Proforma Validity & 1-Click Conversion Banner */}
      {isProforma && proformaValidity && (
        <section
          className={`rounded-2xl border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print ${
            proformaValidity.isExpired
              ? 'bg-[#FFF5F5] dark:bg-rose-950/30 border-[#F4C8CE] dark:border-rose-900/60'
              : 'bg-[#F4F7FC] dark:bg-[#151F33] border-[#D6DFEE] dark:border-slate-700/80'
          }`}
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <Clock
                className={`w-4 h-4 shrink-0 ${
                  proformaValidity.isExpired
                    ? 'text-[#C23B4B] dark:text-rose-400'
                    : 'text-[#354B7C] dark:text-[#8FB0F0]'
                }`}
              />
              <h2 className="text-[14.5px] font-bold text-[#171F2E] dark:text-slate-100">
                پیش‌فاکتور رسمی فروش — بدون کسر موجودی انبار تا زمان تأیید نهایی
              </h2>
            </div>
            <p className="text-[12.5px] text-[#47536A] dark:text-slate-300 leading-relaxed">
              تاریخ اعتبار این پیش‌فاکتور تا{' '}
              <strong className="text-[#171F2E] dark:text-slate-100 tabular-nums">
                {invoice.proformaValidUntilJalali ?? 'ثبت‌نشده'}
              </strong>{' '}
              است (
              {proformaValidity.isExpired ? (
                <span className="text-[#C23B4B] dark:text-rose-400 font-semibold">
                  {formatPersianNumber(Math.abs(proformaValidity.daysRemaining))} روز از اعتبار آن
                  گذشته است
                </span>
              ) : proformaValidity.daysRemaining === 0 ? (
                <span className="text-[#A86B14] dark:text-amber-400 font-semibold">امروز آخرین روز اعتبار است</span>
              ) : (
                <span className="text-[#1D7A56] dark:text-emerald-400 font-semibold">
                  {formatPersianNumber(proformaValidity.daysRemaining)} روز باقی‌مانده
                </span>
              )}
              ). پس از تأیید مشتری، با یک کلیک موجودی کسر و سند به فاکتور فروش تبدیل می‌شود.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <code
                dir="ltr"
                className="text-[11.5px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#0F172A] border border-[#DCE2EE] dark:border-slate-700 text-[#354B7C] dark:text-[#8FB0F0] font-mono truncate max-w-full"
              >
                {shareUrl}
              </code>
              <Button
                variant="secondary"
                size="sm"
                icon={copiedShareLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                onClick={handleCopyShareLink}
              >
                {copiedShareLink ? 'کپی شد' : 'کپی لینک ارسال به مشتری'}
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="md"
              icon={<FileCheck2 className="w-4 h-4" />}
              onClick={handleConvertProforma}
            >
              تبدیل یک‌کلیکی به فاکتور فروش
            </Button>
          </div>
        </section>
      )}

      {/* Top Metadata Strip */}
      <section className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E8ECF4] dark:divide-slate-800/80">
        <div className="p-5">
          <p className="text-[12px] text-[#6F7A90] dark:text-slate-400">طرف حساب / خریدار</p>
          <Link
            to={`/parties/${invoice.partyId}`}
            className="text-[15px] font-semibold text-[#354B7C] dark:text-[#8FB0F0] hover:underline mt-1 inline-flex items-center gap-1.5"
          >
            <User className="w-4 h-4 shrink-0" />
            <span>{invoice.partyName}</span>
          </Link>
          <p className="text-[12px] text-[#5B657A] dark:text-slate-400 mt-1 tabular-nums">{invoice.partyPhone}</p>
        </div>

        <div className="p-5">
          <p className="text-[12px] text-[#6F7A90] dark:text-slate-400">
            {isProforma ? 'تاریخ صدور و اعتبار پیش‌فاکتور' : 'تاریخ صدور و سررسید'}
          </p>
          <p className="text-[14.5px] font-semibold text-[#171F2E] dark:text-slate-100 tabular-nums mt-1">
            {invoice.issueDateJalali}
          </p>
          <p className="text-[12px] text-[#5B657A] dark:text-slate-400 mt-1 tabular-nums">
            {isProforma
              ? `اعتبار تا: ${invoice.proformaValidUntilJalali ?? invoice.dueDateJalali}`
              : `سررسید تسویه: ${invoice.dueDateJalali}`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12px] text-[#6F7A90] dark:text-slate-400">انبار ارسال و وضعیت موجودی</p>
          <p className="text-[14.5px] font-semibold text-[#171F2E] dark:text-slate-100 mt-1 inline-flex items-center gap-1.5">
            <Warehouse className="w-4 h-4 text-[#5B657A] dark:text-slate-400" />
            <span>{invoice.warehouseName}</span>
          </p>
          <p className="text-[12px] text-[#5B657A] dark:text-slate-400 mt-1">
            {invoice.stockDeducted
              ? 'موجودی از انبار کسر شده است'
              : isProforma
                ? 'پیش‌فاکتور رسمی · موجودی هنوز رزرو/کسر نشده'
                : 'موجودی هنوز کسر نشده (پیش‌نویس)'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12px] text-[#6F7A90] dark:text-slate-400">
            {isProforma
              ? 'مبلغ کل پیش‌فاکتور'
              : `وضعیت تسویه مالی (${formatPersianNumber(paidPercent)}٪)`}
          </p>
          <p className="text-[17px] font-semibold text-[#171F2E] dark:text-slate-100 tabular-nums mt-1">
            {formatToman(invoice.netTotal)}
          </p>
          <div className="w-full h-1.5 bg-[#EDF0F6] dark:bg-slate-800 rounded-full overflow-hidden mt-2">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                paidPercent >= 100 ? 'bg-[#1D7A56] dark:bg-emerald-400' : 'bg-[#354B7C] dark:bg-[#7CA0E8]'
              }`}
              style={{ width: `${paidPercent}%` }}
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Column: Line Items + Shipment + Returns + Settlement + Payments Ledger */}
        <div className="lg:col-span-8 space-y-6">
          {/* Line Items Table */}
          <section className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EDF0F6] dark:border-slate-800/80 flex items-center justify-between">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[#171F2E] dark:text-slate-100">
                  {isProforma ? 'اقلام پیش‌فاکتور رسمی' : 'اقلام فاکتور'}
                </h2>
                <p className="text-[12.5px] text-[#6F7A90] dark:text-slate-400 mt-0.5 tabular-nums">
                  {formatPersianNumber(invoice.items.length)} ردیف کالا · مجموع{' '}
                  {formatPersianNumber(invoice.items.reduce((s, i) => s + i.quantity, 0))} عدد · لیست
                  قیمت: {invoice.priceListName}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-[#F7F9FC] dark:bg-[#111A2B]/90 border-b border-[#E3E7F0] dark:border-slate-800 text-[12px] text-[#5B657A] dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4 text-right font-medium">محصول و منبع قیمت</th>
                    <th className="py-3 px-4 text-center font-medium">تعداد</th>
                    <th className="py-3 px-4 text-left font-medium">قیمت واحد</th>
                    <th className="py-3 px-4 text-left font-medium">تخفیف ردیف</th>
                    <th className="py-3 px-4 text-left font-medium">جمع خالص</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF0F6] dark:divide-slate-800/70">
                  {invoice.items.map((line) => {
                    const calc = calculateLineItem(line);
                    return (
                      <tr key={line.id} className="hover:bg-[#F8FAFD] dark:hover:bg-slate-800/35 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-start gap-3">
                            <ProductThumb src={line.imageUrl} alt={line.productName} size="sm" />
                            <div className="min-w-0">
                              <Link
                                to={`/products/${line.productId}`}
                                className="font-medium text-[#171F2E] dark:text-slate-100 hover:text-[#354B7C] dark:hover:text-[#8FB0F0]"
                              >
                                {line.productName}
                              </Link>
                              {line.variantId && (
                                <p className="text-[12px] text-[#283A63] dark:text-slate-300 mt-0.5 inline-flex items-center gap-1.5">
                                  {line.variantColorHex && (
                                    <span
                                      className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                      style={{ backgroundColor: line.variantColorHex }}
                                    />
                                  )}
                                  <span>
                                    {[line.variantColorName, line.variantSizeLabel]
                                      .filter(Boolean)
                                      .join(' · ') || line.variantTitle}
                                  </span>
                                </p>
                              )}
                              <p className="text-[11.5px] text-[#6F7A90] dark:text-slate-400 font-mono mt-0.5">
                                {line.sku}
                              </p>
                              <p className="text-[11.5px] text-[#354B7C] dark:text-[#8FB0F0] mt-1 inline-flex items-center gap-1">
                                <Info className="w-3 h-3 shrink-0" />
                                <span>
                                  {line.priceSourceLabel}: {line.priceExplanation}
                                </span>
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center tabular-nums font-medium text-[#171F2E] dark:text-slate-100">
                          {formatPersianNumber(line.quantity)}
                        </td>
                        <td className="py-3.5 px-4 text-left tabular-nums text-[#171F2E] dark:text-slate-200 whitespace-nowrap">
                          {formatToman(line.unitPrice)}
                        </td>
                        <td className="py-3.5 px-4 text-left tabular-nums text-[#A86B14] dark:text-amber-400 whitespace-nowrap">
                          {calc.discountAmount > 0 ? `− ${formatToman(calc.discountAmount)}` : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-left tabular-nums font-semibold text-[#171F2E] dark:text-slate-100 whitespace-nowrap">
                          {formatToman(calc.netTotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Shipment, Carrier & Tracking Management Card (Issued Invoices) */}
          {isIssued && (
            <section className="woodsy-card overflow-hidden no-print">
              <div className="px-5 py-4 border-b border-[#EDF0F6] dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF2F9] dark:bg-[#4663A2]/25 text-[#354B7C] dark:text-[#8FB0F0] flex items-center justify-center shrink-0">
                    <Truck className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h2 className="text-[15.5px] font-semibold text-[#171F2E] dark:text-slate-100">
                      رهگیری ارسال، باربری و کد پیگیری پستی
                    </h2>
                    <p className="text-[12px] text-[#6F7A90] dark:text-slate-400 mt-0.5">
                      وضعیت بسته‌بندی، تحویل به باربری و کد رهگیری مرسوله را مستقیماً روی فاکتور ثبت کنید.
                    </p>
                  </div>
                </div>
                <StatusText
                  tone={
                    shipStatus === 'delivered'
                      ? 'success'
                      : shipStatus === 'handed_to_carrier'
                        ? 'info'
                        : shipStatus === 'packing'
                          ? 'warning'
                          : 'neutral'
                  }
                  label={SHIPMENT_STATUS_LABELS[shipStatus]}
                />
              </div>

              <div className="p-5 space-y-5">
                {/* Interactive 4-Step Fulfillment Stepper */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SHIPMENT_STEPS.map((step, idx) => {
                    const isCompleted = idx <= currentShipStepIndex;
                    const isCurrent = step.id === shipStatus;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => {
                          setShipStatus(step.id);
                          if (
                            (step.id === 'handed_to_carrier' || step.id === 'delivered') &&
                            !shipDispatchedDate
                          ) {
                            setShipDispatchedDate(CURRENT_JALALI_TODAY);
                          }
                          if (step.id === 'delivered' && !shipDeliveredDate) {
                            setShipDeliveredDate(CURRENT_JALALI_TODAY);
                          }
                        }}
                        className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                          isCurrent
                            ? 'bg-[#EEF2F9] dark:bg-[#4663A2]/25 border-[#354B7C] dark:border-[#6B8BD6] text-[#171F2E] dark:text-slate-100'
                            : isCompleted
                              ? 'bg-[#F4FBF8] dark:bg-emerald-500/10 border-[#C9E7DA] dark:border-emerald-500/30 text-[#1D7A56] dark:text-emerald-300'
                              : 'bg-[#FAFBFD] dark:bg-[#0F172A]/70 border-[#E4E8F1] dark:border-slate-800 text-[#6F7A90] dark:text-slate-400 hover:border-[#CBD3E3] dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold tabular-nums">
                            مرحله {formatPersianNumber(idx + 1)}
                          </span>
                          {isCompleted ? (
                            <CheckCircle2
                              className={`w-4 h-4 shrink-0 ${
                                isCurrent
                                  ? 'text-[#354B7C] dark:text-[#8FB0F0]'
                                  : 'text-[#1D7A56] dark:text-emerald-400'
                              }`}
                            />
                          ) : (
                            <Package className="w-3.5 h-3.5 opacity-50" />
                          )}
                        </div>
                        <p className="text-[12.5px] font-semibold mt-1">{step.label}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Carrier & Tracking Form */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Field label="روش ارسال / شرکت حمل" htmlFor="ship-carrier-type">
                    <CustomSelect
                      id="ship-carrier-type"
                      value={shipCarrierType}
                      onChange={(v) => setShipCarrierType(v as CarrierType)}
                      options={(Object.keys(CARRIER_TYPE_LABELS) as CarrierType[]).map((k) => ({
                        value: k,
                        label: CARRIER_TYPE_LABELS[k],
                      }))}
                    />
                  </Field>

                  <Field label="نام باربری یا شعبه" htmlFor="ship-carrier-name">
                    <Input
                      id="ship-carrier-name"
                      value={shipCarrierName}
                      onChange={(e) => setShipCarrierName(e.target.value)}
                      placeholder="مثلاً: تیپاکس شعبه غرب / باربری وطن"
                    />
                  </Field>

                  <Field label="کد پیگیری پستی / بارنامه" htmlFor="ship-tracking-code">
                    <div className="flex items-center gap-1.5">
                      <Input
                        id="ship-tracking-code"
                        dir="ltr"
                        value={shipTrackingCode}
                        onChange={(e) => setShipTrackingCode(e.target.value)}
                        placeholder="TPX-8841209"
                        className="font-mono text-left"
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!shipTrackingCode.trim()}
                        onClick={handleCopyTracking}
                        aria-label="کپی کد پیگیری"
                      >
                        {copiedTracking ? (
                          <Check className="w-4 h-4 text-[#1D7A56]" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </Field>

                  <Field label="هزینه ارسال (تومان)" htmlFor="ship-cost">
                    <CurrencyInput
                      value={shipCostToman}
                      onChange={setShipCostToman}
                      ariaLabel="هزینه ارسال"
                    />
                  </Field>

                  <Field label="تاریخ تحویل به باربری" htmlFor="ship-dispatched-date">
                    <JalaliDatePicker
                      id="ship-dispatched-date"
                      value={shipDispatchedDate}
                      onChange={setShipDispatchedDate}
                      clearable
                      placeholder="انتخاب تاریخ ارسال..."
                    />
                  </Field>

                  <Field label="تاریخ تحویل به مشتری" htmlFor="ship-delivered-date">
                    <JalaliDatePicker
                      id="ship-delivered-date"
                      value={shipDeliveredDate}
                      onChange={setShipDeliveredDate}
                      clearable
                      placeholder="انتخاب تاریخ تحویل..."
                    />
                  </Field>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EDF0F6] dark:border-slate-800/80">
                  <input
                    type="text"
                    value={shipNotes}
                    onChange={(e) => setShipNotes(e.target.value)}
                    placeholder="یادداشت بسته‌بندی یا شماره تماس راننده باربری..."
                    className="flex-1 h-9 rounded-lg border border-[#DCE2EE] dark:border-slate-700/80 bg-[#F7F9FC] dark:bg-[#0F172A] px-3 text-[12.5px] text-[#171F2E] dark:text-slate-100 placeholder:text-[#8A94A8] dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#111A2B] focus:border-[#354B7C] dark:focus:border-[#6B8BD6] focus:outline-none"
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Save className="w-3.5 h-3.5" />}
                    onClick={handleSaveShipment}
                  >
                    ذخیره اطلاعات ارسال
                  </Button>
                </div>
              </div>
            </section>
          )}

          {/* Linked Sales Returns Summary Card (when returns exist for this invoice) */}
          {linkedReturns.length > 0 && (
            <section className="woodsy-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EDF0F6] dark:border-slate-800/80 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#171F2E] dark:text-slate-100">
                    اسناد برگشت از فروش ثبت‌شده ({formatPersianNumber(linkedReturns.length)})
                  </h2>
                  <p className="text-[12px] text-[#6F7A90] dark:text-slate-400 mt-0.5">
                    مبلغ مرجوعی از بدهی مشتری کسر و اقلام به انبار فروش یا قرنطینه هدایت شده‌اند.
                  </p>
                </div>
                <Link
                  to="/sales/returns"
                  className="text-[12.5px] font-medium text-[#354B7C] dark:text-[#8FB0F0] hover:underline"
                >
                  مشاهده همه مرجوعی‌ها
                </Link>
              </div>
              <div className="divide-y divide-[#EDF0F6] dark:divide-slate-800/70">
                {linkedReturns.map((ret) => (
                  <div
                    key={ret.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                        <span className="font-mono font-semibold text-[#354B7C] dark:text-[#8FB0F0]" dir="ltr">
                          {ret.returnNumber}
                        </span>
                        <span className="text-[#CBD3E3] dark:text-slate-600">·</span>
                        <span className="text-[#6F7A90] dark:text-slate-400 tabular-nums">{ret.returnDateJalali}</span>
                        {ret.healthyUnitsCount > 0 && (
                          <span className="text-[11.5px] text-[#1D7A56] dark:text-emerald-400 font-medium">
                            {formatPersianNumber(ret.healthyUnitsCount)} عدد سالم ← انبار
                          </span>
                        )}
                        {ret.damagedUnitsCount > 0 && (
                          <Link
                            to="/inventory/quality"
                            className="inline-flex items-center gap-1 text-[11.5px] text-[#C23B4B] dark:text-rose-400 font-medium hover:underline"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            {formatPersianNumber(ret.damagedUnitsCount)} عدد آسیب‌دیده ← قرنطینه
                          </Link>
                        )}
                      </div>
                      {ret.note && <p className="text-[12px] text-[#5B657A] dark:text-slate-400">{ret.note}</p>}
                    </div>
                    <span className="text-[13.5px] font-semibold text-[#C23B4B] dark:text-rose-400 tabular-nums shrink-0">
                      − {formatToman(ret.totalCreditToman)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Multi-Stage Settlement Plan */}
          {!isProforma && (
            <SettlementPlanCard
              kind="sales"
              totalAmount={effectiveNetAfterReturns}
              paidAmount={invoice.paidAmount}
              issueDateJalali={invoice.issueDateJalali}
              stages={invoice.settlementPlan}
              canRecordPayment={isIssued && invoice.remainingAmount > 0}
              onSavePlan={(stages) => setDocumentSettlementPlan('sales', invoice.id, stages)}
              onPayStage={(stg) => openPaymentModal(stg.remainingAmount, `تسویه ${stg.title}`)}
            />
          )}

          {/* Payment History Ledger */}
          {!isProforma && (
            <section className="woodsy-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EDF0F6] dark:border-slate-800/80 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15.5px] font-semibold text-[#171F2E] dark:text-slate-100">
                    سوابق دریافتی‌ها و تسویه
                  </h2>
                  <p className="text-[12.5px] text-[#6F7A90] dark:text-slate-400 mt-0.5">
                    پرداخت‌های ثبت‌شده مستقل از صدور فاکتور
                  </p>
                </div>
                {isIssued && invoice.remainingAmount > 0 && (
                  <Button
                    variant="subtle"
                    size="sm"
                    icon={<CreditCard className="w-3.5 h-3.5" />}
                    onClick={() => openPaymentModal()}
                  >
                    ثبت دریافتی
                  </Button>
                )}
              </div>

              {invoice.payments.length === 0 ? (
                <div className="px-5 py-8 text-center text-[13px] text-[#6F7A90] dark:text-slate-400">
                  هنوز پرداختی برای این فاکتور ثبت نشده است.
                </div>
              ) : (
                <div className="divide-y divide-[#EDF0F6] dark:divide-slate-800/70">
                  {invoice.payments.map((pay) => (
                    <div
                      key={pay.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFD] dark:hover:bg-slate-800/35"
                    >
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-medium text-[#171F2E] dark:text-slate-100">
                          {pay.methodLabel} · {pay.accountName}
                        </p>
                        <p className="text-[12px] text-[#6F7A90] dark:text-slate-400 mt-0.5 tabular-nums">
                          تاریخ: {pay.dateJalali} · کد پیگیری:{' '}
                          <span className="font-mono">{pay.referenceNumber || '—'}</span>
                          {pay.note ? ` · ${pay.note}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0 no-print">
                        <span className="text-[14px] font-semibold text-[#1D7A56] dark:text-emerald-400 tabular-nums whitespace-nowrap">
                          + {formatToman(pay.amount)}
                        </span>
                        <div className="flex items-center gap-1 border-r border-[#E8ECF4] dark:border-slate-800 pr-2.5">
                          <button
                            type="button"
                            disabled={!canEditPayments}
                            title={
                              canEditPayments
                                ? 'ویرایش این پرداخت'
                                : 'مجوز ویرایش پرداخت برای نشست فعلی غیرفعال است'
                            }
                            aria-label={`ویرایش پرداخت ${pay.referenceNumber}`}
                            onClick={() => setEditingPayment(pay)}
                            className="p-1.5 rounded-lg text-[#5B657A] dark:text-slate-400 hover:text-[#354B7C] dark:hover:text-[#8FB0F0] hover:bg-[#EDF1F9] dark:hover:bg-slate-800 disabled:opacity-35 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!canEditPayments}
                            title={
                              canEditPayments
                                ? 'حذف این پرداخت و بازگردانی مانده'
                                : 'مجوز حذف پرداخت برای نشست فعلی غیرفعال است'
                            }
                            aria-label={`حذف پرداخت ${pay.referenceNumber}`}
                            onClick={() => setDeletingPayment(pay)}
                            className="p-1.5 rounded-lg text-[#C23B4B] dark:text-rose-400 hover:bg-[#FDF1F2] dark:hover:bg-rose-500/15 disabled:opacity-35 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Left Column: Financial Summary, Notes, Attached Files */}
        <div className="lg:col-span-4 space-y-6">
          <section className="woodsy-card p-5 space-y-4">
            <h2 className="text-[15.5px] font-semibold text-[#171F2E] dark:text-slate-100 pb-3 border-b border-[#EDF0F6] dark:border-slate-800/80">
              خلاصه مالی سند
            </h2>

            <div className="space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between text-[#535E73] dark:text-slate-300">
                <span>جمع ناخالص اقلام</span>
                <span className="tabular-nums">{formatToman(invoice.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-[#535E73] dark:text-slate-300">
                <span>مجموع تخفیف ردیف‌ها</span>
                <span className="tabular-nums text-[#A86B14] dark:text-amber-400">
                  {invoice.itemDiscountsTotal > 0
                    ? `− ${formatToman(invoice.itemDiscountsTotal)}`
                    : '۰ تومان'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#535E73] dark:text-slate-300">
                <span>تخفیف کلی فاکتور</span>
                <span className="tabular-nums text-[#A86B14] dark:text-amber-400">
                  {invoice.invoiceDiscountAmount > 0
                    ? `− ${formatToman(invoice.invoiceDiscountAmount)}`
                    : '۰ تومان'}
                </span>
              </div>

              {(invoice.returnedTotalToman ?? 0) > 0 && (
                <div className="flex items-center justify-between text-[#C23B4B] dark:text-rose-400">
                  <span>کسر بابت برگشت از فروش</span>
                  <span className="tabular-nums font-medium">
                    − {formatToman(invoice.returnedTotalToman ?? 0)}
                  </span>
                </div>
              )}

              <div className="pt-3 border-t border-[#E3E7F0] dark:border-slate-800 flex items-center justify-between">
                <span className="font-semibold text-[#171F2E] dark:text-slate-100">
                  {(invoice.returnedTotalToman ?? 0) > 0
                    ? 'خالص نهایی پس از مرجوعی'
                    : 'مبلغ قابل پرداخت'}
                </span>
                <span className="text-[17px] font-bold text-[#354B7C] dark:text-[#8FB0F0] tabular-nums">
                  {formatToman(effectiveNetAfterReturns)}
                </span>
              </div>

              {!isProforma && (
                <>
                  <div className="flex items-center justify-between text-[#1D7A56] dark:text-emerald-400">
                    <span>جمع پرداخت‌شده</span>
                    <span className="tabular-nums font-medium">
                      {formatToman(invoice.paidAmount)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#535E73] dark:text-slate-300">مانده قابل دریافت</span>
                    <span
                      className={`tabular-nums font-semibold ${
                        invoice.remainingAmount > 0
                          ? 'text-[#C23B4B] dark:text-rose-400'
                          : 'text-[#1D7A56] dark:text-emerald-400'
                      }`}
                    >
                      {formatToman(invoice.remainingAmount)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </section>

          <section className="woodsy-card p-5 space-y-2">
            <h3 className="text-[14px] font-semibold text-[#171F2E] dark:text-slate-100">یادداشت و جزئیات ثبت</h3>
            <p className="text-[13px] text-[#535E73] dark:text-slate-300 leading-relaxed">
              {invoice.notes || 'یادداشتی برای این فاکتور ثبت نشده است.'}
            </p>
            <p className="text-[12px] text-[#6F7A90] dark:text-slate-400 pt-2 border-t border-[#EDF0F6] dark:border-slate-800/80">
              ثبت‌کننده سند: <strong className="text-[#171F2E] dark:text-slate-100">{invoice.createdBy}</strong>
            </p>
          </section>

          <section className="woodsy-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-[#171F2E] dark:text-slate-100">پیوست‌ها و رسیدها</h3>
              <Link to="/media" className="text-[12px] text-[#354B7C] dark:text-[#8FB0F0] hover:underline">
                مدیریت فایل‌ها
              </Link>
            </div>
            {attachedFiles.length === 0 ? (
              <p className="text-[12.5px] text-[#6F7A90] dark:text-slate-400">
                رسید یا فایل پیوستی برای این فاکتور ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2">
                {attachedFiles.map((file) => (
                  <div
                    key={file.id}
                    className="p-2.5 rounded-xl bg-[#F7F9FC] dark:bg-[#0F172A] border border-[#E8ECF4] dark:border-slate-800 flex items-center gap-2.5"
                  >
                    <FileText className="w-4 h-4 text-[#354B7C] dark:text-[#8FB0F0] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] font-medium text-[#171F2E] dark:text-slate-100 truncate">
                        {file.name}
                      </p>
                      <p className="text-[11.5px] text-[#6F7A90] dark:text-slate-400">{file.altText}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <RecordPaymentModal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        invoice={invoice}
        initialAmount={payPrefill.amount}
        initialNote={payPrefill.note}
        accountOptions={financialAccounts.map((acc) => acc.name)}
        onSubmitPayment={recordInvoicePayment}
      />

      <SalesReturnModal
        open={returnModalOpen}
        onClose={() => setReturnModalOpen(false)}
        lockedInvoice={invoice}
      />

      <PaymentEditModal
        open={Boolean(editingPayment)}
        onClose={() => setEditingPayment(null)}
        documentKind="sales"
        documentId={invoice.id}
        documentNumber={invoice.invoiceNumber}
        payment={editingPayment}
      />

      <PaymentDeleteModal
        open={Boolean(deletingPayment)}
        onClose={() => setDeletingPayment(null)}
        documentKind="sales"
        documentId={invoice.id}
        documentNumber={invoice.invoiceNumber}
        payment={deletingPayment}
      />
    </div>
  );
}
