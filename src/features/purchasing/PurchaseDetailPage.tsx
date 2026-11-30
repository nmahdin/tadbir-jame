import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CreditCard,
  Edit3,
  Printer,
  Trash2,
  Warehouse,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CurrencyInput, Field, Input, Select, Textarea } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Modal } from '../../components/ui/Modal';
import { PaymentDeleteModal, PaymentEditModal } from '../../components/ui/PaymentEditModal';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { SettlementPlanCard } from '../../components/ui/SettlementPlanCard';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import type { InvoicePayment } from '../../domain/types';
import { useAdminStore } from '../../services/store';

export function PurchaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    purchaseInvoices,
    financialAccounts,
    permissions,
    recordPurchasePayment,
    setDocumentSettlementPlan,
  } = useAdminStore();
  const [editingPayment, setEditingPayment] = useState<InvoicePayment | null>(null);
  const [deletingPayment, setDeletingPayment] = useState<InvoicePayment | null>(null);
  const canEditPayments = Boolean(permissions.canEditInvoicePayments);

  const purchase = useMemo(
    () => purchaseInvoices.find((po) => po.id === id) ?? null,
    [purchaseInvoices, id]
  );

  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState(0);
  const [payDate, setPayDate] = useState(CURRENT_JALALI_TODAY);
  const [payMethod, setPayMethod] = useState<InvoicePayment['method']>('bank_transfer');
  const [payAccount, setPayAccount] = useState(
    financialAccounts[0]?.name ?? 'حساب جاری بانک سامان (فروش عمده)'
  );
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payError, setPayError] = useState<string | null>(null);

  const remaining = purchase ? Math.max(0, purchase.totalAmount - purchase.paidAmount) : 0;

  useEffect(() => {
    if (payOpen && purchase && payAmount === 0) {
      setPayAmount(remaining);
    }
  }, [payOpen, purchase, remaining, payAmount]);

  if (!purchase) {
    return (
      <div className="woodsy-card">
        <EmptyState
          title="سند خرید موردنظر یافت نشد"
          description="احتمالاً شناسه فاکتور خرید نامعتبر است یا هنوز ثبت نشده است."
          action={
            <Button variant="primary" onClick={() => navigate('/purchasing/invoices')}>
              بازگشت به فهرست خریدها
            </Button>
          }
        />
      </div>
    );
  }

  const openPaymentModal = (amount?: number, note?: string) => {
    setPayAmount(amount && amount > 0 ? Math.min(remaining, amount) : remaining);
    setPayDate(CURRENT_JALALI_TODAY);
    setPayMethod('bank_transfer');
    setPayAccount(financialAccounts[0]?.name ?? 'حساب جاری بانک سامان (فروش عمده)');
    setPayRef('');
    setPayNote(note ?? '');
    setPayError(null);
    setPayOpen(true);
  };

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordPurchasePayment({
      purchaseId: purchase.id,
      amount: payAmount,
      dateJalali: payDate,
      method: payMethod,
      accountName: payAccount,
      referenceNumber: payRef,
      note: payNote,
    });
    if (!res.ok) {
      setPayError(res.error ?? 'خطا در ثبت پرداخت.');
      return;
    }
    setPayOpen(false);
  };

  const paidPercent =
    purchase.totalAmount > 0
      ? Math.min(100, Math.round((purchase.paidAmount / purchase.totalAmount) * 100))
      : 0;
  const payments = purchase.payments ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`جزئیات سند خرید ${purchase.purchaseNumber}`}
        subtitle={`تأمین‌کننده: ${purchase.supplierName} · ورود به ${purchase.warehouseName}`}
        meta={
          <StatusText
            tone={
              purchase.paymentStatus === 'paid'
                ? 'success'
                : purchase.paymentStatus === 'partial'
                  ? 'warning'
                  : 'danger'
            }
            label={
              purchase.paymentStatus === 'paid'
                ? 'تسویه کامل'
                : purchase.paymentStatus === 'partial'
                  ? 'تسویه چندمرحله‌ای (در جریان)'
                  : 'پرداخت‌نشده'
            }
          />
        }
        backTo="/purchasing/invoices"
        backLabel="بازگشت به فهرست خریدها"
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Button
              variant="secondary"
              size="sm"
              icon={<Printer className="w-4 h-4" />}
              onClick={() => window.print()}
            >
              چاپ سند خرید
            </Button>
            {remaining > 0 && (
              <Button
                variant="primary"
                icon={<CreditCard className="w-4 h-4" />}
                onClick={() => openPaymentModal()}
              >
                ثبت پرداخت مرحله‌ای
              </Button>
            )}
          </div>
        }
      />

      {/* Top KPI Metadata Strip */}
      <section className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">تأمین‌کننده / کارگاه</p>
          <Link
            to={`/parties/${purchase.supplierId}`}
            className="text-[15px] font-semibold text-[var(--tadbir-primary-text)] hover:underline mt-1 inline-flex items-center gap-1.5"
          >
            <Building2 className="w-4 h-4 shrink-0" />
            <span>{purchase.supplierName}</span>
          </Link>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-1">ثبت‌کننده: {purchase.createdBy}</p>
        </div>

        <div className="p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">تاریخ خرید و سررسید نهایی</p>
          <p className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
            {purchase.dateJalali}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-1 tabular-nums">
            سررسید: {purchase.dueDateJalali ?? 'تعیین‌نشده'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">انبار مقصد و تعداد اقلام</p>
          <p className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)] mt-1 inline-flex items-center gap-1.5">
            <Warehouse className="w-4 h-4 text-[var(--tadbir-text-secondary)]" />
            <span>{purchase.warehouseName}</span>
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-1 tabular-nums">
            {formatPersianNumber(purchase.items.length)} ردیف ·{' '}
            {formatPersianNumber(purchase.items.reduce((s, li) => s + li.quantity, 0))} عدد واردشده
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">
            پیشرفت تسویه ({formatPersianNumber(paidPercent)}٪)
          </p>
          <p className="text-[17px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
            {formatToman(purchase.totalAmount)}
          </p>
          <div className="w-full h-1.5 bg-[var(--tadbir-surface-subtle)] rounded-full overflow-hidden mt-2">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                paidPercent >= 100 ? 'bg-[var(--tadbir-success-fg)]' : 'bg-[var(--tadbir-primary)]'
              }`}
              style={{ width: `${paidPercent}%` }}
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Purchased Items */}
          <section className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)]">
              <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">اقلام خریداری‌شده</h2>
              <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                بهای تمام‌شده هر کالا پس از ثبت در تاریخچه خرید و ارزیابی میانگین موزون لحاظ شده است.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
                  <tr>
                    <th className="py-3 px-4 text-right font-medium">محصول</th>
                    <th className="py-3 px-4 text-center font-medium">تعداد</th>
                    <th className="py-3 px-4 text-left font-medium">فی خرید واحد</th>
                    <th className="py-3 px-4 text-left font-medium">جمع ردیف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                  {purchase.items.map((item) => (
                    <tr key={item.id} className="hover:bg-[var(--tadbir-surface-hover)]">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <ProductThumb src={item.imageUrl} alt={item.productName} size="sm" />
                          <div className="min-w-0">
                            <Link
                              to={`/products/${item.productId}`}
                              className="font-medium text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)]"
                            >
                              {item.productName}
                            </Link>
                            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] font-mono mt-0.5">
                              {item.sku}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center tabular-nums font-medium">
                        {formatPersianNumber(item.quantity)}
                      </td>
                      <td className="py-3.5 px-4 text-left tabular-nums whitespace-nowrap">
                        {formatToman(item.unitCost)}
                      </td>
                      <td className="py-3.5 px-4 text-left tabular-nums font-semibold whitespace-nowrap">
                        {formatToman(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Multi-Stage Settlement Plan */}
          <SettlementPlanCard
            kind="purchase"
            totalAmount={purchase.totalAmount}
            paidAmount={purchase.paidAmount}
            issueDateJalali={purchase.dateJalali}
            stages={purchase.settlementPlan}
            canRecordPayment={remaining > 0}
            onSavePlan={(stages) => setDocumentSettlementPlan('purchase', purchase.id, stages)}
            onPayStage={(stg) =>
              openPaymentModal(stg.remainingAmount, `پرداخت ${stg.title}`)
            }
          />

          {/* Payment History */}
          <section className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                  سوابق پرداخت به تأمین‌کننده
                </h2>
                <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                  پرداخت‌های ثبت‌شده بابت این سند خرید و لینک مستقیم به گردش حساب
                </p>
              </div>
              {remaining > 0 && (
                <Button
                  variant="subtle"
                  size="sm"
                  icon={<CreditCard className="w-3.5 h-3.5" />}
                  onClick={() => openPaymentModal()}
                >
                  ثبت پرداخت جدید
                </Button>
              )}
            </div>

            {payments.length === 0 ? (
              <div className="px-5 py-8 text-center text-[13px] text-[var(--tadbir-text-muted)]">
                هنوز پرداختی برای این سند خرید ثبت نشده است.
              </div>
            ) : (
              <div className="divide-y divide-[var(--tadbir-border-subtle)]">
                {payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--tadbir-surface-hover)]"
                  >
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">
                        {pay.methodLabel} · {pay.accountName}
                      </p>
                      <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                        تاریخ: {pay.dateJalali} · کد مرجع:{' '}
                        <span className="font-mono">{pay.referenceNumber || '—'}</span>
                        {pay.note ? ` · ${pay.note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 no-print">
                      <span className="text-[14px] font-semibold text-[var(--tadbir-error-fg)] tabular-nums whitespace-nowrap">
                        − {formatToman(pay.amount)}
                      </span>
                      <div className="flex items-center gap-1 border-r border-[var(--tadbir-border-subtle)] pr-2.5">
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
                          className="p-1.5 rounded-lg text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-glass-subtle)] disabled:opacity-35 transition-colors cursor-pointer"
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
                          className="p-1.5 rounded-lg text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] disabled:opacity-35 transition-colors cursor-pointer"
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
        </div>

        {/* Left Column */}
        <div className="lg:col-span-4 space-y-6">
          <section className="woodsy-card p-5 space-y-3 text-[13px]">
            <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)] pb-3 border-b border-[var(--tadbir-border-subtle)]">
              خلاصه مالی خرید
            </h2>
            <div className="flex items-center justify-between text-[var(--tadbir-text-secondary)]">
              <span>جمع کل فاکتور خرید</span>
              <span className="font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                {formatToman(purchase.totalAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[var(--tadbir-success-fg)]">
              <span>جمع پرداخت‌شده تاکنون</span>
              <span className="font-medium tabular-nums">{formatToman(purchase.paidAmount)}</span>
            </div>
            <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] flex items-center justify-between">
              <span className="font-semibold text-[var(--tadbir-text-primary)]">مانده بدهی به تأمین‌کننده</span>
              <span
                className={`text-[16px] font-bold tabular-nums ${
                  remaining > 0 ? 'text-[var(--tadbir-error-fg)]' : 'text-[var(--tadbir-success-fg)]'
                }`}
              >
                {formatToman(remaining)}
              </span>
            </div>
          </section>

          <section className="woodsy-card p-5 space-y-2">
            <h3 className="text-[14px] font-semibold text-[var(--tadbir-text-primary)]">توضیحات خرید</h3>
            <p className="text-[13px] text-[var(--tadbir-text-secondary)] leading-relaxed">
              {purchase.notes || 'توضیحاتی برای این سند خرید ثبت نشده است.'}
            </p>
          </section>
        </div>
      </div>

      {/* Record Purchase Payment Modal */}
      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title={`ثبت پرداخت بابت ${purchase.purchaseNumber}`}
        subtitle={`تأمین‌کننده: ${purchase.supplierName} · مانده قابل پرداخت: ${formatToman(remaining)}`}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="purchase-payment-form"
              icon={<CreditCard className="w-4 h-4" />}
            >
              ثبت پرداخت مرحله‌ای
            </Button>
          </>
        }
      >
        <form id="purchase-payment-form" onSubmit={handleSubmitPayment} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="مبلغ پرداختی (تومان)" htmlFor="pp-amount" required error={payError ?? undefined}>
              <CurrencyInput
                id="pp-amount"
                value={payAmount}
                onChange={(val) => {
                  setPayAmount(val);
                  setPayError(null);
                }}
                hasError={Boolean(payError)}
              />
            </Field>

            <Field label="تاریخ پرداخت" htmlFor="pp-date" required>
              <JalaliDatePicker id="pp-date" value={payDate} onChange={setPayDate} />
            </Field>
          </div>

          <div className="flex items-center gap-2 text-[12px]">
            <button
              type="button"
              onClick={() => setPayAmount(remaining)}
              className="text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
            >
              تسویه کامل ({formatToman(remaining)})
            </button>
            <span className="text-[var(--tadbir-text-disabled)]">·</span>
            <button
              type="button"
              onClick={() => setPayAmount(Math.round(remaining / 2))}
              className="text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
            >
              ۵۰٪ مانده ({formatToman(Math.round(remaining / 2))})
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="روش پرداخت" htmlFor="pp-method">
              <Select
                id="pp-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as InvoicePayment['method'])}
              >
                <option value="bank_transfer">انتقال بانکی (پایا/ساتنا)</option>
                <option value="cheque">چک صیادی</option>
                <option value="cash">پرداخت نقدی</option>
                <option value="pos_card">کارت به کارت / پوز</option>
              </Select>
            </Field>

            <Field label="حساب مالی پرداخت‌کننده" htmlFor="pp-account">
              <Select
                id="pp-account"
                value={payAccount}
                onChange={(e) => setPayAccount(e.target.value)}
              >
                {financialAccounts.map((acc) => (
                  <option key={acc.id} value={acc.name}>
                    {acc.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="شماره پیگیری / چک" htmlFor="pp-ref">
            <Input
              id="pp-ref"
              dir="ltr"
              className="text-left font-mono"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="مثلاً: PY-404-312"
            />
          </Field>

          <Field label="شرح و توضیحات" htmlFor="pp-note">
            <Textarea
              id="pp-note"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder="توضیح مرحله تسویه..."
              className="min-h-[70px]"
            />
          </Field>
        </form>
      </Modal>

      <PaymentEditModal
        open={Boolean(editingPayment)}
        onClose={() => setEditingPayment(null)}
        documentKind="purchase"
        documentId={purchase.id}
        documentNumber={purchase.purchaseNumber}
        payment={editingPayment}
      />

      <PaymentDeleteModal
        open={Boolean(deletingPayment)}
        onClose={() => setDeletingPayment(null)}
        documentKind="purchase"
        documentId={purchase.id}
        documentNumber={purchase.purchaseNumber}
        payment={deletingPayment}
      />
    </div>
  );
}
