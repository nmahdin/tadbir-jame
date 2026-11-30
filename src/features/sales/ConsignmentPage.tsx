import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Filter,
  Package,
  Plus,
  Store,
  Trash2,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Field, Input, Textarea } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Modal } from '../../components/ui/Modal';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { StatusText } from '../../components/ui/StateViews';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { computeConsignmentSummary } from '../../domain/phase8Engines';
import { useAdminStore } from '../../services/store';

interface DraftConsignmentLine {
  productId: string;
  deliveredQty: number;
  unitWholesalePrice: number;
}

export function ConsignmentPage() {
  const {
    consignments,
    parties,
    warehouses,
    products,
    invoices,
    createConsignmentPlacement,
    updateConsignmentItemReport,
    settleConsignmentMonthlySales,
  } = useAdminStore();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'partially_settled' | 'closed'>('all');
  const [createOpen, setCreateOpen] = useState(false);

  // Create form state
  const partnerOptions = useMemo(
    () => parties.filter((p) => p.type === 'partner_store'),
    [parties]
  );
  const [partnerId, setPartnerId] = useState(partnerOptions[0]?.id ?? '');
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? '');
  const [placedDateJalali, setPlacedDateJalali] = useState(CURRENT_JALALI_TODAY);
  const [commissionPercent, setCommissionPercent] = useState(12);
  const [notes, setNotes] = useState('');
  const [draftLines, setDraftLines] = useState<DraftConsignmentLine[]>(() => {
    const first = products[0];
    return first
      ? [
          {
            productId: first.id,
            deliveredQty: 6,
            unitWholesalePrice:
              Object.values(first.pricing.wholesalePartnerPrices)[0] ??
              Math.round(first.pricing.retailStandardPrice * 0.8),
          },
        ]
      : [];
  });

  const filteredConsignments = useMemo(
    () =>
      consignments.filter((c) => (statusFilter === 'all' ? true : c.status === statusFilter)),
    [consignments, statusFilter]
  );

  const kpis = useMemo(() => {
    let onHandQty = 0;
    let onHandValue = 0;
    let unsettledQty = 0;
    let unsettledNet = 0;
    for (const c of consignments) {
      const s = computeConsignmentSummary(c);
      onHandQty += s.onHandAtPartnerQty;
      onHandValue += s.onHandValueToman;
      unsettledQty += s.unsettledSoldQty;
      unsettledNet += s.unsettledNetPayableToWoodsyToman;
    }
    return { onHandQty, onHandValue, unsettledQty, unsettledNet };
  }, [consignments]);

  const handleAddDraftLine = () => {
    const unused = products.find((p) => !draftLines.some((d) => d.productId === p.id)) ?? products[0];
    if (!unused) return;
    setDraftLines((prev) => [
      ...prev,
      {
        productId: unused.id,
        deliveredQty: 4,
        unitWholesalePrice:
          Object.values(unused.pricing.wholesalePartnerPrices)[0] ??
          Math.round(unused.pricing.retailStandardPrice * 0.8),
      },
    ]);
  };

  const handleCreatePlacement = () => {
    if (!partnerId || !warehouseId || draftLines.length === 0) return;
    const res = createConsignmentPlacement({
      partnerId,
      warehouseId,
      placedDateJalali,
      commissionPercent,
      notes: notes.trim() || undefined,
      items: draftLines.filter((d) => d.deliveredQty > 0),
    });
    if (res.ok) {
      setCreateOpen(false);
      setNotes('');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="حسابداری امانی همکاران (Consignment)"
        subtitle="ثبت کالاهای تحویلی به‌صورت امانی در کتاب‌فروشی‌ها و خانه‌های بازی، ثبت گزارش فروش ماهانه و صدور فاکتور تسویه صرفاً به میزان فروش واقعی."
        meta={<span>{formatPersianNumber(consignments.length)} پرونده امانی فعال</span>}
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Filter className="w-4 h-4" />}
              onClick={() => setFiltersOpen((v) => !v)}
            >
              فیلترها
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setCreateOpen(true)}
            >
              ثبت تحویل امانی جدید
            </Button>
          </>
        }
      />

      {filtersOpen && (
        <div className="woodsy-card p-4 flex flex-wrap items-center gap-3">
          <span className="text-[12.5px] text-[var(--tadbir-text-secondary)] font-medium">وضعیت پرونده امانی:</span>
          <div className="w-52">
            <CustomSelect
              size="sm"
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as typeof statusFilter)}
              ariaLabel="فیلتر وضعیت پرونده امانی"
              options={[
                { value: 'all', label: 'همه پرونده‌ها' },
                { value: 'active', label: 'فعال نزد همکار' },
                { value: 'partially_settled', label: 'تسویه‌شده مرحله‌ای' },
                { value: 'closed', label: 'بسته‌شده / تسویه کامل' },
              ]}
            />
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[12.5px] text-[var(--tadbir-text-muted)]">
            <span>موجودی امانی نزد همکاران</span>
            <Package className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-2">
            {formatPersianNumber(kpis.onHandQty)} عدد
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1">
            خارج‌شده از انبار و در قفسه فروشگاه‌های همکار
          </p>
        </div>

        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[12.5px] text-[var(--tadbir-text-muted)]">
            <span>ارزش کالای امانی در دست همکاران</span>
            <Store className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-2">
            {formatToman(kpis.onHandValue)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1">
            سرمایه در گردش امانی به نرخ همکاری
          </p>
        </div>

        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[12.5px] text-[var(--tadbir-text-muted)]">
            <span>فروش گزارش‌شده در انتظار فاکتور</span>
            <FileCheck2 className="w-4 h-4 text-[var(--tadbir-warning-fg)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-warning-fg)] tabular-nums mt-2">
            {formatPersianNumber(kpis.unsettledQty)} عدد
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1">
            آماده صدور فاکتور تسویه ماهانه بدون کسر مجدد انبار
          </p>
        </div>

        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[12.5px] text-[var(--tadbir-text-muted)]">
            <span>خالص قابل صدور فاکتور ماهانه</span>
            <Wallet className="w-4 h-4 text-[var(--tadbir-success-fg)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-2">
            {formatToman(kpis.unsettledNet)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1">
            پس از کسر کارمزد فروش امانی همکاران
          </p>
        </div>
      </div>

      {/* Placement Cards */}
      <div className="space-y-5">
        {filteredConsignments.map((placement) => {
          const summary = computeConsignmentSummary(placement);
          const statusTone =
            placement.status === 'closed'
              ? 'success'
              : placement.status === 'partially_settled'
                ? 'info'
                : 'warning';
          const statusLabel =
            placement.status === 'closed'
              ? 'تسویه کامل'
              : placement.status === 'partially_settled'
                ? 'تسویه مرحله‌ای'
                : 'فعال نزد همکار';

          return (
            <div key={placement.id} className="woodsy-card overflow-hidden">
              {/* Placement Header */}
              <div className="px-5 py-4 bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-[12px] text-[var(--tadbir-text-muted)]">{placement.code}</span>
                    <Link
                      to={`/parties/${placement.partnerId}`}
                      className="text-[15.5px] font-bold text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)]"
                    >
                      {placement.partnerName}
                    </Link>
                    <StatusText tone={statusTone} label={statusLabel} />
                  </div>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                    انبار مبدأ: {placement.warehouseName} · تحویل امانی: {placement.placedDateJalali} · آخرین گزارش:{' '}
                    {placement.lastReportDateJalali} · کارمزد همکار:{' '}
                    <span className="font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                      {formatPersianNumber(placement.commissionPercent)}٪
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-left pl-2 border-l border-[var(--tadbir-border-subtle)]">
                    <p className="text-[11px] text-[var(--tadbir-text-muted)]">خالص قابل تسویه این دوره</p>
                    <p className="text-[14.5px] font-bold text-[var(--tadbir-success-fg)] tabular-nums">
                      {formatToman(summary.unsettledNetPayableToWoodsyToman)}
                    </p>
                  </div>
                  <Button
                    variant={summary.unsettledSoldQty > 0 ? 'primary' : 'secondary'}
                    size="sm"
                    disabled={summary.unsettledSoldQty === 0}
                    icon={<FileCheck2 className="w-4 h-4" />}
                    onClick={() => settleConsignmentMonthlySales(placement.id)}
                  >
                    صدور فاکتور تسویه فروش ماهانه ({formatPersianNumber(summary.unsettledSoldQty)} عدد)
                  </Button>
                </div>
              </div>

              {/* Items Table with Inline Monthly Report Controls */}
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-muted)] bg-[var(--tadbir-surface)]">
                      <th className="py-3 px-4 font-medium">محصول</th>
                      <th className="py-3 px-4 font-medium text-center">تحویلی امانی</th>
                      <th className="py-3 px-4 font-medium text-center">فروخته‌شده کل (گزارش)</th>
                      <th className="py-3 px-4 font-medium text-center">مرجوعی</th>
                      <th className="py-3 px-4 font-medium text-center">باقی‌مانده نزد همکار</th>
                      <th className="py-3 px-4 font-medium text-center">فاکتورشده قبلی</th>
                      <th className="py-3 px-4 font-medium text-center">قابل تسویه جدید</th>
                      <th className="py-3 px-4 font-medium text-left">نرخ همکاری</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--tadbir-border-subtle)] text-[13px]">
                    {placement.items.map((item) => {
                      const onHand = Math.max(0, item.deliveredQty - item.soldQty - item.returnedQty);
                      const unsettled = Math.max(0, item.soldQty - item.settledQty);
                      return (
                        <tr key={item.id} className="hover:bg-[#F9FAFD]">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <ProductThumb src={item.imageUrl} alt={item.productName} size="sm" />
                              <div>
                                <p className="font-medium text-[var(--tadbir-text-primary)]">{item.productName}</p>
                                <p className="text-[11px] font-mono text-[var(--tadbir-text-muted)]">{item.sku}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                            {formatPersianNumber(item.deliveredQty)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <input
                              type="number"
                              min={item.settledQty}
                              max={item.deliveredQty - item.returnedQty}
                              value={item.soldQty}
                              aria-label={`تعداد فروش‌رفته ${item.productName}`}
                              onChange={(e) => {
                                const nextSold = Math.max(
                                  item.settledQty,
                                  Math.min(
                                    item.deliveredQty - item.returnedQty,
                                    Number(e.target.value) || 0
                                  )
                                );
                                updateConsignmentItemReport(
                                  placement.id,
                                  item.id,
                                  nextSold,
                                  item.returnedQty
                                );
                              }}
                              className="w-16 h-8 text-center tabular-nums rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-surface)] text-[13px] focus:border-[var(--tadbir-primary)] focus:outline-none"
                            />
                          </td>
                          <td className="py-3 px-4 text-center">
                            <input
                              type="number"
                              min={0}
                              max={item.deliveredQty - item.soldQty}
                              value={item.returnedQty}
                              aria-label={`تعداد مرجوعی ${item.productName}`}
                              onChange={(e) => {
                                const nextReturned = Math.max(
                                  0,
                                  Math.min(
                                    item.deliveredQty - item.soldQty,
                                    Number(e.target.value) || 0
                                  )
                                );
                                updateConsignmentItemReport(
                                  placement.id,
                                  item.id,
                                  item.soldQty,
                                  nextReturned
                                );
                              }}
                              className="w-16 h-8 text-center tabular-nums rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-surface)] text-[13px] focus:border-[var(--tadbir-primary)] focus:outline-none"
                            />
                          </td>
                          <td className="py-3 px-4 text-center tabular-nums font-semibold text-[var(--tadbir-primary-text)]">
                            {formatPersianNumber(onHand)}
                          </td>
                          <td className="py-3 px-4 text-center tabular-nums text-[var(--tadbir-text-muted)]">
                            {formatPersianNumber(item.settledQty)}
                          </td>
                          <td className="py-3 px-4 text-center tabular-nums">
                            {unsettled > 0 ? (
                              <span className="font-bold text-[var(--tadbir-success-fg)]">
                                +{formatPersianNumber(unsettled)}
                              </span>
                            ) : (
                              <span className="text-[#96A0B5]">۰</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-left tabular-nums text-[var(--tadbir-text-secondary)] whitespace-nowrap">
                            {formatToman(item.unitWholesalePrice)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Footer: Notes & Issued Settlement Invoices */}
              <div className="px-5 py-3 bg-[var(--tadbir-glass-subtle)] border-t border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-3 text-[12px]">
                <span className="text-[var(--tadbir-text-secondary)]">
                  {placement.notes || 'گزارش فروش ماهانه امانی با نرخ توافقی همکار محاسبه می‌شود.'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {placement.settledInvoiceIds.length > 0 ? (
                    placement.settledInvoiceIds.map((invId) => {
                      const inv = invoices.find((i) => i.id === invId);
                      return (
                        <Link
                          key={invId}
                          to={`/sales/invoices/${invId}`}
                          className="inline-flex items-center gap-1 text-[var(--tadbir-primary-text)] font-medium hover:underline"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tadbir-success-fg)]" />
                          فاکتور تسویه {inv?.invoiceNumber ?? invId}
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      );
                    })
                  ) : (
                    <span className="text-[#96A0B5]">هنوز فاکتور تسویه‌ای صادر نشده است</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create New Consignment Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ثبت تحویل کالای امانی به همکار"
        subtitle="موجودی کالاها از انبار انتخابی کسر و در کاردکس امانی فروشگاه همکار ثبت می‌شود."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" onClick={handleCreatePlacement}>
              ثبت تحویل امانی و کسر انبار
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="فروشگاه همکار (تحویل‌گیرنده)" required>
              <CustomSelect
                value={partnerId}
                onChange={setPartnerId}
                ariaLabel="فروشگاه همکار"
                searchable
                options={partnerOptions.map((p) => ({
                  value: p.id,
                  label: p.name,
                  description: `${p.city} · ${p.priceListName}`,
                }))}
              />
            </Field>
            <Field label="انبار مبدأ ارسال" required>
              <CustomSelect
                value={warehouseId}
                onChange={setWarehouseId}
                ariaLabel="انبار مبدأ ارسال"
                options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="تاریخ تحویل امانی">
              <JalaliDatePicker
                value={placedDateJalali}
                onChange={setPlacedDateJalali}
                ariaLabel="تاریخ تحویل امانی"
              />
            </Field>
            <Field label="درصد کارمزد فروش همکار (٪)">
              <Input
                type="number"
                min={0}
                max={45}
                dir="ltr"
                value={commissionPercent}
                onChange={(e) => setCommissionPercent(Math.max(0, Number(e.target.value) || 0))}
              />
            </Field>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">اقلام تحویلی امانی</span>
              <Button variant="subtle" size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={handleAddDraftLine}>
                افزودن کالا
              </Button>
            </div>
            {draftLines.map((line, index) => (
              <div
                key={`${line.productId}-${index}`}
                className="grid grid-cols-12 gap-2 items-center bg-[var(--tadbir-glass-subtle)] p-2.5 rounded-xl border border-[var(--tadbir-border-subtle)]"
              >
                <div className="col-span-6">
                  <CustomSelect
                    size="sm"
                    value={line.productId}
                    onChange={(pid) => {
                      const prod = products.find((p) => p.id === pid);
                      setDraftLines((prev) =>
                        prev.map((row, idx) =>
                          idx === index
                            ? {
                                ...row,
                                productId: pid,
                                unitWholesalePrice: prod
                                  ? Object.values(prod.pricing.wholesalePartnerPrices)[0] ??
                                    Math.round(prod.pricing.retailStandardPrice * 0.8)
                                  : row.unitWholesalePrice,
                              }
                            : row
                        )
                      );
                    }}
                    ariaLabel="انتخاب کالا"
                    searchable
                    options={products.map((p) => ({ value: p.id, label: p.name }))}
                  />
                </div>
                <div className="col-span-2">
                  <Input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={line.deliveredQty}
                    aria-label="تعداد"
                    onChange={(e) =>
                      setDraftLines((prev) =>
                        prev.map((row, idx) =>
                          idx === index ? { ...row, deliveredQty: Math.max(1, Number(e.target.value) || 1) } : row
                        )
                      )
                    }
                  />
                </div>
                <div className="col-span-3 text-left text-[12px] tabular-nums text-[var(--tadbir-text-secondary)]">
                  {formatToman(line.unitWholesalePrice)}
                </div>
                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    aria-label="حذف ردیف"
                    disabled={draftLines.length === 1}
                    onClick={() => setDraftLines((prev) => prev.filter((_, idx) => idx !== index))}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-[#96A0B5] hover:text-[var(--tadbir-error-fg)] disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <Field label="توضیحات قرارداد امانی">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="تاریخ گزارش‌گیری ماهانه، شرایط مرجوعی و..."
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
