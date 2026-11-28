import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CreditCard, Eye, FileCheck2, FileEdit, Plus, RefreshCw, Truck } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { AdvancedDataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { StatusText } from '../../components/ui/StateViews';
import { useAdminStore } from '../../services/store';
import { CURRENT_JALALI_TODAY, isJalaliDateInRange } from '../../domain/jalali';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import {
  deriveInvoiceLifecycle,
  INVOICE_LIFECYCLE_FILTER_LABELS,
  type InvoiceLifecycleStage,
} from '../../domain/invoiceLifecycle';
import {
  evaluateProformaValidity,
  SHIPMENT_STATUS_LABELS,
} from '../../domain/salesWorkflowEngine';
import type { SalesChannel, SalesInvoice } from '../../domain/types';
import { RecordPaymentModal } from './InvoiceModals';

type InvoiceListStatusFilter = 'all' | 'proforma' | 'draft' | 'unpaid' | 'partial' | 'paid';

export function InvoicesListPage({
  filterChannel,
  defaultStatusFilter = 'all',
  embeddedInHub = false,
}: {
  filterChannel?: SalesChannel;
  defaultStatusFilter?: InvoiceListStatusFilter;
  embeddedInHub?: boolean;
}) {
  const navigate = useNavigate();
  const { invoices, recordInvoicePayment, convertProformaToInvoice, pushToast } = useAdminStore();

  const [query, setQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | SalesChannel>(
    filterChannel ?? 'all'
  );
  const [statusFilter, setStatusFilter] = useState<InvoiceListStatusFilter>(defaultStatusFilter);
  const [lifecycleFilter, setLifecycleFilter] = useState<'all' | InvoiceLifecycleStage>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(false);
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);

  useEffect(() => {
    setStatusFilter(defaultStatusFilter);
  }, [defaultStatusFilter]);

  const effectiveChannel = filterChannel ?? channelFilter;
  const isProformaMode = defaultStatusFilter === 'proforma';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (effectiveChannel !== 'all' && inv.salesChannel !== effectiveChannel) return false;
      if (statusFilter === 'proforma' && inv.status !== 'proforma') return false;
      if (statusFilter === 'draft' && inv.status !== 'draft') return false;
      if (statusFilter === 'unpaid' && (inv.status !== 'issued' || inv.paymentStatus !== 'unpaid'))
        return false;
      if (statusFilter === 'partial' && (inv.status !== 'issued' || inv.paymentStatus !== 'partial'))
        return false;
      if (statusFilter === 'paid' && (inv.status !== 'issued' || inv.paymentStatus !== 'paid'))
        return false;
      if (lifecycleFilter !== 'all') {
        const lc = deriveInvoiceLifecycle(inv, CURRENT_JALALI_TODAY);
        if (lc.stage !== lifecycleFilter) return false;
      }
      if (!isJalaliDateInRange(inv.issueDateJalali, dateFrom, dateTo)) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.partyName.toLowerCase().includes(q) ||
        inv.partyPhone.includes(q) ||
        (inv.shipment?.trackingCode ?? '').toLowerCase().includes(q)
      );
    });
  }, [invoices, effectiveChannel, statusFilter, lifecycleFilter, dateFrom, dateTo, query]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (!filterChannel && channelFilter !== 'all') count++;
    if (statusFilter !== defaultStatusFilter) count++;
    if (lifecycleFilter !== 'all') count++;
    if (dateFrom) count++;
    if (dateTo) count++;
    return count;
  }, [filterChannel, channelFilter, statusFilter, defaultStatusFilter, lifecycleFilter, dateFrom, dateTo]);

  const payInvoice = useMemo(
    () => (payInvoiceId ? invoices.find((i) => i.id === payInvoiceId) ?? null : null),
    [payInvoiceId, invoices]
  );

  const handleRefresh = () => {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 420);
  };

  const handleQuickConvert = (inv: SalesInvoice) => {
    const res = convertProformaToInvoice(inv.id, true);
    if (!res.ok) {
      pushToast({
        tone: 'error',
        title: 'خطا در تبدیل پیش‌فاکتور',
        description: res.error,
      });
    }
  };

  const columns = useMemo<DataTableColumn<SalesInvoice>[]>(
    () => [
      {
        id: 'number',
        header: 'شماره سند',
        sortable: true,
        sortValue: (inv) => inv.invoiceNumber,
        csvValue: (inv) => inv.invoiceNumber,
        render: (inv) => (
          <Link
            to={`/sales/invoices/${inv.id}`}
            onClick={(e) => e.stopPropagation()}
            className="font-mono font-semibold text-[#354B7C] dark:text-[#8FB0F0] hover:underline whitespace-nowrap"
          >
            {inv.invoiceNumber}
          </Link>
        ),
      },
      {
        id: 'party',
        header: 'خریدار / فروشگاه',
        sortable: true,
        sortValue: (inv) => inv.partyName,
        csvValue: (inv) => inv.partyName,
        render: (inv) => (
          <div className="max-w-[178px]">
            <Link
              to={`/parties/${inv.partyId}`}
              onClick={(e) => e.stopPropagation()}
              className="font-medium text-[#171F2E] dark:text-slate-100 hover:text-[#354B7C] dark:hover:text-[#8FB0F0] truncate block"
            >
              {inv.partyName}
            </Link>
            <p className="text-[11.5px] text-[#6F7A90] dark:text-slate-400 mt-0.5 truncate">
              {inv.salesChannel === 'wholesale' ? 'عمده‌فروشی' : 'خرده‌فروشی'} · {inv.priceListName}
            </p>
          </div>
        ),
      },
      {
        id: 'lifecycle',
        header: 'مرحله هوشمند سند',
        sortable: true,
        sortValue: (inv) => deriveInvoiceLifecycle(inv, CURRENT_JALALI_TODAY).stepIndex,
        csvValue: (inv) => deriveInvoiceLifecycle(inv, CURRENT_JALALI_TODAY).label,
        render: (inv) => {
          const lc = deriveInvoiceLifecycle(inv, CURRENT_JALALI_TODAY);
          const barActiveColor =
            lc.tone === 'success'
              ? 'bg-[#1D7A56] dark:bg-emerald-500'
              : lc.tone === 'danger'
                ? 'bg-[#C23B4B] dark:bg-rose-500'
                : lc.tone === 'warning'
                  ? 'bg-[#C27D1A] dark:bg-amber-400'
                  : lc.tone === 'info'
                    ? 'bg-[#354B7C] dark:bg-[#6A8CD8]'
                    : 'bg-[#8A94A8] dark:bg-slate-500';
          return (
            <div className="min-w-[122px]">
              <StatusText tone={lc.tone} label={lc.shortLabel} />
              <div
                className="flex items-center gap-1 mt-1.5"
                title={`گام ${formatPersianNumber(lc.stepIndex)} از ۵ — ${lc.explanation}`}
              >
                {[1, 2, 3, 4, 5].map((step) => (
                  <span
                    key={step}
                    className={`h-1.5 flex-1 rounded-full ${
                      step <= lc.stepIndex
                        ? barActiveColor
                        : 'bg-[#E5E9F2] dark:bg-slate-800'
                    }`}
                  />
                ))}
                <span className="text-[10.5px] text-[#6F7A90] dark:text-slate-400 tabular-nums mr-1">
                  {formatPersianNumber(lc.stepIndex)}/۵
                </span>
              </div>
            </div>
          );
        },
      },
      {
        id: 'date',
        header: 'تاریخ صدور',
        sortable: true,
        sortValue: (inv) => inv.issueDateJalali,
        csvValue: (inv) => inv.issueDateJalali,
        render: (inv) => (
          <div className="tabular-nums whitespace-nowrap">
            <p className="text-[#171F2E] dark:text-slate-100">{inv.issueDateJalali}</p>
            <p className="text-[11.5px] text-[#6F7A90] dark:text-slate-400">
              {inv.status === 'proforma'
                ? `اعتبار تا: ${inv.proformaValidUntilJalali ?? inv.dueDateJalali}`
                : `سررسید: ${inv.dueDateJalali}`}
            </p>
          </div>
        ),
      },
      {
        id: 'items',
        header: 'اقلام',
        align: 'center',
        defaultHidden: true,
        csvValue: (inv) => inv.items.length,
        render: (inv) => (
          <span className="tabular-nums text-[#535E73] dark:text-slate-300">
            {formatPersianNumber(inv.items.length)} قلم
          </span>
        ),
      },
      {
        id: 'netTotal',
        header: 'مبلغ نهایی',
        align: 'left',
        sortable: true,
        sortValue: (inv) => inv.netTotal,
        csvValue: (inv) => inv.netTotal,
        render: (inv) => (
          <div className="tabular-nums whitespace-nowrap">
            <p className="font-semibold text-[#171F2E] dark:text-slate-100">
              {formatToman(inv.netTotal)}
            </p>
            <p
              className={`text-[11px] mt-0.5 ${
                inv.status === 'proforma'
                  ? 'text-[#6F7A90] dark:text-slate-400'
                  : inv.remainingAmount > 0
                    ? 'text-[#A86B14] dark:text-amber-400 font-medium'
                    : 'text-[#1D7A56] dark:text-emerald-400'
              }`}
            >
              {inv.status === 'proforma'
                ? 'در انتظار تأیید'
                : inv.remainingAmount > 0
                  ? `مانده: ${formatToman(inv.remainingAmount)}`
                  : 'تسویه کامل'}
            </p>
          </div>
        ),
      },
      {
        id: 'remaining',
        header: 'مانده باز',
        align: 'left',
        defaultHidden: true,
        sortable: true,
        sortValue: (inv) => inv.remainingAmount,
        csvValue: (inv) => inv.remainingAmount,
        render: (inv) =>
          inv.status === 'proforma' ? (
            <span className="text-[12px] text-[#6F7A90] dark:text-slate-400">در انتظار تأیید</span>
          ) : (
            <span
              className={`tabular-nums font-medium whitespace-nowrap ${
                inv.remainingAmount > 0
                  ? 'text-[#A86B14] dark:text-amber-400'
                  : 'text-[#1D7A56] dark:text-emerald-400'
              }`}
            >
              {inv.remainingAmount > 0 ? formatToman(inv.remainingAmount) : 'تسویه'}
            </span>
          ),
      },
      {
        id: 'shipment',
        header: 'وضعیت ارسال',
        defaultHidden: true,
        sortable: true,
        sortValue: (inv) => inv.shipment?.status ?? '',
        csvValue: (inv) => (inv.shipment ? SHIPMENT_STATUS_LABELS[inv.shipment.status] : '—'),
        render: (inv) => {
          if (inv.status !== 'issued') {
            return <span className="text-[12px] text-[#8B96AC]">—</span>;
          }
          if (!inv.shipment) {
            return <span className="text-[12px] text-[#8B96AC]">ثبت‌نشده</span>;
          }
          const tone =
            inv.shipment.status === 'delivered'
              ? 'success'
              : inv.shipment.status === 'handed_to_carrier'
                ? 'info'
                : inv.shipment.status === 'packing'
                  ? 'warning'
                  : 'neutral';
          return (
            <div>
              <StatusText tone={tone} label={SHIPMENT_STATUS_LABELS[inv.shipment.status]} />
              {inv.shipment.trackingCode && (
                <p
                  className="text-[11px] font-mono text-[#6F7A90] dark:text-slate-400 mt-0.5 inline-flex items-center gap-1"
                  dir="ltr"
                >
                  <Truck className="w-3 h-3 shrink-0" />
                  {inv.shipment.trackingCode}
                </p>
              )}
            </div>
          );
        },
      },
      {
        id: 'status',
        header: 'وضعیت مالی',
        sortable: true,
        sortValue: (inv) => `${inv.status}-${inv.paymentStatus}`,
        csvValue: (inv) =>
          inv.status === 'draft'
            ? 'پیش‌نویس'
            : inv.status === 'proforma'
              ? 'پیش‌فاکتور رسمی'
              : inv.paymentStatus === 'paid'
                ? 'تسویه کامل'
                : inv.paymentStatus === 'partial'
                  ? 'پرداخت جزئی'
                  : 'پرداخت‌نشده',
        render: (inv) => {
          if (inv.status === 'draft') return <StatusText tone="neutral" label="پیش‌نویس" />;
          if (inv.status === 'proforma') {
            const validity = evaluateProformaValidity(
              inv.proformaValidUntilJalali,
              CURRENT_JALALI_TODAY
            );
            return (
              <div>
                <StatusText tone={validity.tone} label={validity.statusLabel} />
                <p className="text-[11px] text-[#6F7A90] dark:text-slate-400 tabular-nums mt-0.5">
                  {validity.isExpired
                    ? `${formatPersianNumber(Math.abs(validity.daysRemaining))} روز گذشته`
                    : `${formatPersianNumber(validity.daysRemaining)} روز مانده`}
                </p>
              </div>
            );
          }
          return inv.paymentStatus === 'paid' ? (
            <StatusText tone="success" label="تسویه کامل" />
          ) : inv.paymentStatus === 'partial' ? (
            <StatusText tone="warning" label="پرداخت جزئی" />
          ) : (
            <StatusText tone="danger" label="پرداخت‌نشده" />
          );
        },
      },
      {
        id: 'actions',
        header: 'عملیات',
        align: 'left',
        render: (inv) => (
          <div className="inline-flex items-center gap-1 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
            {inv.status === 'draft' ? (
              <Link to={`/sales/invoices/new?draft=${inv.id}`}>
                <Button variant="subtle" size="sm" icon={<FileEdit className="w-3.5 h-3.5" />}>
                  تکمیل
                </Button>
              </Link>
            ) : inv.status === 'proforma' ? (
              <Button
                variant="subtle"
                size="sm"
                icon={<FileCheck2 className="w-3.5 h-3.5" />}
                onClick={() => handleQuickConvert(inv)}
              >
                تبدیل
              </Button>
            ) : (
              <>
                {inv.remainingAmount > 0 && (
                  <Button
                    variant="subtle"
                    size="sm"
                    icon={<CreditCard className="w-3.5 h-3.5" />}
                    onClick={() => setPayInvoiceId(inv.id)}
                  >
                    پرداخت
                  </Button>
                )}
                <Link to={`/sales/invoices/${inv.id}/edit`} aria-label={`ویرایش ${inv.invoiceNumber}`} title="ویرایش فاکتور">
                  <Button variant="ghost" size="sm" icon={<FileEdit className="w-3.5 h-3.5" />} />
                </Link>
              </>
            )}
            <Link to={`/sales/invoices/${inv.id}`} aria-label={`مشاهده ${inv.invoiceNumber}`} title="مشاهده جزئیات">
              <Button variant="ghost" size="sm" icon={<Eye className="w-3.5 h-3.5" />} />
            </Link>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      {!embeddedInHub && (
        <PageHeader
          title={
            isProformaMode
              ? 'پیش‌فاکتورهای رسمی فروش'
              : filterChannel === 'wholesale'
                ? 'فاکتورهای فروش عمده و همکاران'
                : 'فاکتورهای فروش'
          }
          subtitle={
            isProformaMode
              ? 'مدیریت پیش‌فاکتورهای رسمی دارای تاریخ اعتبار برای همکاران و مهدکودک‌ها با امکان تبدیل یک‌کلیکی به فاکتور فروش.'
              : 'مشاهده جزئیات اسناد فروش، مرحله هوشمند چرخه سفارش، رهگیری ارسال و فیلتر پیشرفته بر اساس تاریخ جلالی.'
          }
          meta={<span>{formatPersianNumber(filtered.length)} سند</span>}
          actions={
            <>
              <Button
                variant="secondary"
                size="sm"
                loading={loading}
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={handleRefresh}
              >
                بروزرسانی
              </Button>
              <Link to="/sales/invoices/new">
                <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
                  {isProformaMode ? 'صدور پیش‌فاکتور / فاکتور جدید' : 'صدور فاکتور فروش'}
                </Button>
              </Link>
            </>
          }
        />
      )}

      <AdvancedDataTable
        data={filtered}
        columns={columns}
        getRowId={(inv) => inv.id}
        loading={loading}
        searchValue={query}
        onSearchChange={setQuery}
        activeFiltersCount={activeFiltersCount}
        searchPlaceholder="جستجو با شماره سند، نام خریدار، موبایل یا کد پیگیری ارسال..."
        csvFilename={isProformaMode ? 'woodsy-proforma-invoices.csv' : 'woodsy-sales-invoices.csv'}
        onRowClick={(inv) => navigate(`/sales/invoices/${inv.id}`)}
        toolbarFilters={
          <div className="flex flex-wrap items-center gap-2">
            {!filterChannel && (
              <div className="w-40">
                <CustomSelect
                  size="sm"
                  value={channelFilter}
                  onChange={(v) => setChannelFilter(v as typeof channelFilter)}
                  ariaLabel="فیلتر کانال فروش"
                  options={[
                    { value: 'all', label: 'همه کانال‌ها' },
                    { value: 'retail', label: 'خرده‌فروشی' },
                    { value: 'wholesale', label: 'عمده / همکار' },
                  ]}
                />
              </div>
            )}

            <div className="w-44">
              <CustomSelect
                size="sm"
                value={statusFilter}
                onChange={(v) => setStatusFilter(v as InvoiceListStatusFilter)}
                ariaLabel="فیلتر وضعیت سند"
                options={[
                  { value: 'all', label: 'همه وضعیت‌ها' },
                  { value: 'proforma', label: 'پیش‌فاکتور رسمی' },
                  { value: 'draft', label: 'پیش‌نویس' },
                  { value: 'unpaid', label: 'پرداخت‌نشده' },
                  { value: 'partial', label: 'پرداخت جزئی' },
                  { value: 'paid', label: 'تسویه کامل' },
                ]}
              />
            </div>

            <div className="w-48">
              <CustomSelect
                size="sm"
                value={lifecycleFilter}
                onChange={(v) => setLifecycleFilter(v as typeof lifecycleFilter)}
                ariaLabel="فیلتر مرحله هوشمند سند"
                options={[
                  { value: 'all', label: 'همه مراحل هوشمند' },
                  ...(Object.keys(INVOICE_LIFECYCLE_FILTER_LABELS) as InvoiceLifecycleStage[]).map(
                    (stage) => ({
                      value: stage,
                      label: INVOICE_LIFECYCLE_FILTER_LABELS[stage],
                    })
                  ),
                ]}
              />
            </div>

            <div className="w-36">
              <JalaliDatePicker
                size="sm"
                value={dateFrom}
                onChange={setDateFrom}
                clearable
                placeholder="از تاریخ..."
                ariaLabel="از تاریخ صدور"
              />
            </div>

            <div className="w-36">
              <JalaliDatePicker
                size="sm"
                value={dateTo}
                onChange={setDateTo}
                clearable
                placeholder="تا تاریخ..."
                ariaLabel="تا تاریخ صدور"
              />
            </div>
          </div>
        }
        footerSummary={
          <span className="tabular-nums font-medium text-[#171F2E] dark:text-slate-100">
            مجموع مبالغ: {formatToman(filtered.reduce((s, i) => s + i.netTotal, 0))}
          </span>
        }
      />

      <RecordPaymentModal
        open={Boolean(payInvoice)}
        onClose={() => setPayInvoiceId(null)}
        invoice={payInvoice}
        onSubmitPayment={recordInvoicePayment}
      />
    </div>
  );
}
