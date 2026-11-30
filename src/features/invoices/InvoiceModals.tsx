import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, CreditCard, PackageCheck } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { CurrencyInput, Field, Input, Select, Textarea } from '../../components/ui/Input';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import type {
  InvoiceLineItem,
  InvoicePayment,
  Party,
  PartyType,
  PriceList,
  SalesChannel,
  SalesInvoice,
} from '../../domain/types';
import type { InvoiceTotalsCalculation } from '../../domain/invoice';

interface QuickCreateCustomerModalProps {
  open: boolean;
  onClose: () => void;
  defaultChannel: SalesChannel;
  priceLists: PriceList[];
  onCreate: (payload: {
    name: string;
    contactPerson: string;
    type: PartyType;
    phone: string;
    city: string;
    address: string;
    priceListId: string | null;
  }) => void;
}

export function QuickCreateCustomerModal({
  open,
  onClose,
  defaultChannel,
  priceLists,
  onCreate,
}: QuickCreateCustomerModalProps) {
  const [type, setType] = useState<PartyType>(
    defaultChannel === 'wholesale' ? 'partner_store' : 'retail_customer'
  );
  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('تهران');
  const [address, setAddress] = useState('');
  const [priceListId, setPriceListId] = useState<string>(
    defaultChannel === 'wholesale' ? 'pl-wholesale-silver' : 'pl-retail-std'
  );
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});

  useEffect(() => {
    if (open) {
      const nextType: PartyType =
        defaultChannel === 'wholesale' ? 'partner_store' : 'retail_customer';
      setType(nextType);
      setPriceListId(defaultChannel === 'wholesale' ? 'pl-wholesale-silver' : 'pl-retail-std');
      setName('');
      setContactPerson('');
      setPhone('');
      setCity('تهران');
      setAddress('');
      setErrors({});
    }
  }, [open, defaultChannel]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; phone?: string } = {};
    if (!name.trim()) nextErrors.name = 'وارد کردن نام مشتری یا فروشگاه الزامی است.';
    if (!phone.trim() || phone.trim().length < 8) {
      nextErrors.phone = 'شماره تماس معتبر وارد کنید.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onCreate({
      name: name.trim(),
      contactPerson: contactPerson.trim() || name.trim(),
      type,
      phone: phone.trim(),
      city: city.trim() || 'تهران',
      address: address.trim(),
      priceListId,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="افزودن سریع مشتری یا فروشگاه همکار"
      subtitle="طرف حساب جدید بلافاصله ثبت شده و در فاکتور فعلی انتخاب می‌شود (شبیه‌سازی)."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            انصراف
          </Button>
          <Button variant="primary" type="submit" form="quick-customer-form">
            ثبت و انتخاب مشتری
          </Button>
        </>
      }
    >
      <form id="quick-customer-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 p-1 bg-[var(--tadbir-glass-subtle)] rounded-xl">
          <button
            type="button"
            onClick={() => {
              setType('retail_customer');
              setPriceListId('pl-retail-std');
            }}
            className={`h-9 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
              type === 'retail_customer'
                ? 'bg-[var(--tadbir-surface)] text-[var(--tadbir-text-primary)] shadow-xs'
                : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]'
            }`}
          >
            مشتری خرده‌فروشی
          </button>
          <button
            type="button"
            onClick={() => {
              setType('partner_store');
              setPriceListId('pl-wholesale-silver');
            }}
            className={`h-9 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
              type === 'partner_store'
                ? 'bg-[var(--tadbir-surface)] text-[var(--tadbir-text-primary)] shadow-xs'
                : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]'
            }`}
          >
            فروشگاه همکار / عمده
          </button>
        </div>

        <Field
          label={type === 'partner_store' ? 'نام فروشگاه یا مجموعه' : 'نام و نام خانوادگی'}
          htmlFor="qc-name"
          required
          error={errors.name}
        >
          <Input
            id="qc-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder={
              type === 'partner_store' ? 'مثلاً: شهر اسباب‌بازی نارون' : 'مثلاً: نیلوفر احمدی'
            }
            hasError={Boolean(errors.name)}
          />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="شماره تماس" htmlFor="qc-phone" required error={errors.phone}>
            <Input
              id="qc-phone"
              dir="ltr"
              className="text-left tabular-nums"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              placeholder="09123456789"
              hasError={Boolean(errors.phone)}
            />
          </Field>

          <Field label="شهر" htmlFor="qc-city">
            <Input
              id="qc-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="تهران"
            />
          </Field>
        </div>

        {type === 'partner_store' && (
          <Field label="نام رابط / مسئول خرید" htmlFor="qc-contact">
            <Input
              id="qc-contact"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              placeholder="مثلاً: کیوان جلالی"
            />
          </Field>
        )}

        <Field label="لیست قیمت اختصاص‌یافته" htmlFor="qc-pricelist">
          <Select
            id="qc-pricelist"
            value={priceListId}
            onChange={(e) => setPriceListId(e.target.value)}
          >
            {priceLists.map((pl) => (
              <option key={pl.id} value={pl.id}>
                {pl.name} ({pl.channel === 'wholesale' ? 'عمده‌فروشی' : 'خرده‌فروشی'})
              </option>
            ))}
          </Select>
        </Field>

        <Field label="نشانی ارسال (اختیاری)" htmlFor="qc-address">
          <Input
            id="qc-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="خیابان، پلاک، واحد"
          />
        </Field>
      </form>
    </Modal>
  );
}

interface InvoiceReviewModalProps {
  open: boolean;
  onClose: () => void;
  salesChannel: SalesChannel;
  party: Party | null;
  warehouseName: string;
  issueDateJalali: string;
  dueDateJalali: string;
  items: InvoiceLineItem[];
  totals: InvoiceTotalsCalculation;
  notes: string;
  hasStockShortage: boolean;
  deductStockOnIssue: boolean;
  onChangeDeductStock: (val: boolean) => void;
  onConfirmIssue: () => void;
}

export function InvoiceReviewModal({
  open,
  onClose,
  salesChannel,
  party,
  warehouseName,
  issueDateJalali,
  dueDateJalali,
  items,
  totals,
  notes,
  hasStockShortage,
  deductStockOnIssue,
  onChangeDeductStock,
  onConfirmIssue,
}: InvoiceReviewModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="بازبینی نهایی و صدور فاکتور فروش"
      subtitle="لطفاً اقلام، قیمت‌های اعمال‌شده و جمع کل را پیش از صدور بررسی کنید."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            بازگشت به ویرایش
          </Button>
          <Button
            variant="primary"
            icon={<CheckCircle2 className="w-4 h-4" />}
            onClick={onConfirmIssue}
          >
            تأیید و صدور فاکتور (شبیه‌سازی)
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Header Metadata */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-[var(--tadbir-border-subtle)]">
          <div>
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">خریدار</p>
            <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)] mt-0.5">
              {party?.name ?? '—'}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">نوع فروش</p>
            <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)] mt-0.5">
              {salesChannel === 'wholesale' ? 'عمده‌فروشی / همکار' : 'خرده‌فروشی'}
            </p>
          </div>
          <div>
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">انبار مبدأ پیش‌فرض</p>
            <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)] mt-0.5">{warehouseName}</p>
          </div>
          <div>
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">تاریخ صدور / سررسید</p>
            <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)] mt-0.5 tabular-nums">
              {issueDateJalali} · {dueDateJalali}
            </p>
          </div>
        </div>

        {/* Line Items Summary Table */}
        <div className="border border-[var(--tadbir-border-subtle)] rounded-xl overflow-hidden">
          <table className="w-full text-[13px]">
            <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-secondary)]">
              <tr>
                <th className="py-2.5 px-3 text-right font-medium">شرح کالا و منبع قیمت</th>
                <th className="py-2.5 px-3 text-center font-medium">تعداد</th>
                <th className="py-2.5 px-3 text-left font-medium">فی واحد</th>
                <th className="py-2.5 px-3 text-left font-medium">جمع ردیف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
              {items.map((item) => {
                const gross = item.quantity * item.unitPrice;
                const disc =
                  item.discountMode === 'percent'
                    ? Math.round((gross * item.discountValue) / 100)
                    : Math.min(gross, item.discountValue);
                return (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-[var(--tadbir-text-primary)]">{item.productName}</p>
                      {item.variantId && (
                        <p className="text-[11.5px] text-[var(--tadbir-text-primary)] mt-0.5 inline-flex items-center gap-1.5">
                          {item.variantColorHex && (
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: item.variantColorHex }}
                            />
                          )}
                          <span>
                            {[item.variantColorName, item.variantSizeLabel]
                              .filter(Boolean)
                              .join(' · ') || item.variantTitle}
                          </span>
                        </p>
                      )}
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                        {item.priceSourceLabel}
                        {disc > 0 && ` · تخفیف ردیف: ${formatToman(disc)}`}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-center tabular-nums">
                      {formatPersianNumber(item.quantity)}
                    </td>
                    <td className="py-2.5 px-3 text-left tabular-nums">
                      {formatToman(item.unitPrice, { withUnit: false })}
                    </td>
                    <td className="py-2.5 px-3 text-left font-medium tabular-nums">
                      {formatToman(gross - disc)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] rounded-lg p-4 space-y-2 text-[13.5px]">
          <div className="flex justify-between text-[var(--tadbir-text-secondary)]">
            <span>جمع ناخالص اقلام ({formatPersianNumber(totals.totalQuantity)} عدد)</span>
            <span className="tabular-nums">{formatToman(totals.subtotal)}</span>
          </div>
          {totals.itemDiscountsTotal > 0 && (
            <div className="flex justify-between text-[var(--tadbir-warning-fg)]">
              <span>مجموع تخفیف ردیف‌ها</span>
              <span className="tabular-nums">− {formatToman(totals.itemDiscountsTotal)}</span>
            </div>
          )}
          {totals.invoiceDiscountAmount > 0 && (
            <div className="flex justify-between text-[var(--tadbir-warning-fg)]">
              <span>تخفیف کلی فاکتور</span>
              <span className="tabular-nums">− {formatToman(totals.invoiceDiscountAmount)}</span>
            </div>
          )}
          <div className="pt-2.5 mt-1 border-t border-[var(--tadbir-control-border)] flex justify-between text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
            <span>مبلغ نهایی قابل پرداخت</span>
            <span className="tabular-nums text-[var(--tadbir-primary-text)]">{formatToman(totals.netTotal)}</span>
          </div>
        </div>

        {notes.trim() && (
          <div className="text-[12.5px] text-[var(--tadbir-text-secondary)] bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] rounded-lg px-3.5 py-2.5">
            <span className="font-medium text-[var(--tadbir-text-primary)]">یادداشت سفارش: </span>
            {notes}
          </div>
        )}

        {/* Explicit Separation of Invoice Issuance, Stock Movement & Payment */}
        <div className="border border-[var(--tadbir-border-subtle)] rounded-lg p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <PackageCheck className="w-4 h-4 text-[var(--tadbir-primary-text)] mt-0.5 shrink-0" />
            <div className="flex-1">
              <Checkbox
                checked={deductStockOnIssue}
                onChange={onChangeDeductStock}
                label="رزرو خودکار موجودی انبار هم‌زمان با صدور فاکتور"
              />
              <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1 leading-relaxed">
                صدور فاکتور، خروج انبار و دریافت وجه عملیات مستقل هستند. پس از صدور، فاکتور با
                وضعیت «پرداخت‌نشده» ثبت می‌شود و قیمت ردیف‌ها برای تاریخچه قفل خواهد شد.
              </p>
            </div>
          </div>

          {hasStockShortage && (
            <div className="flex items-start gap-2 text-[12.5px] text-[var(--tadbir-warning-fg)] bg-[#FDF8EE] border border-[#EEDCB8] rounded-lg px-3 py-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                تعداد درخواستی در برخی ردیف‌ها از موجودی قابل فروش انبار انتخاب‌شده بیشتر است.
                می‌توانید فاکتور را صادر کرده و انتقال انبار را پس از آن انجام دهید.
              </span>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

interface RecordPaymentModalProps {
  open: boolean;
  onClose: () => void;
  invoice: SalesInvoice | null;
  initialAmount?: number;
  initialNote?: string;
  accountOptions?: string[];
  onSubmitPayment: (payload: {
    invoiceId: string;
    amount: number;
    method: InvoicePayment['method'];
    accountName: string;
    referenceNumber: string;
    note?: string;
  }) => { ok: boolean; error?: string };
}

export function RecordPaymentModal({
  open,
  onClose,
  invoice,
  initialAmount,
  initialNote,
  accountOptions,
  onSubmitPayment,
}: RecordPaymentModalProps) {
  const accounts =
    accountOptions && accountOptions.length > 0
      ? accountOptions
      : [
          'حساب جاری بانک سامان (فروش عمده)',
          'حساب ملت (فروشگاه غرب)',
          'صندوق نقدی دفتر مرکزی',
        ];
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<InvoicePayment['method']>('bank_transfer');
  const [accountName, setAccountName] = useState(accounts[0]);
  const [referenceNumber, setReferenceNumber] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && invoice) {
      const nextAmt =
        initialAmount !== undefined && initialAmount > 0
          ? Math.min(invoice.remainingAmount, initialAmount)
          : invoice.remainingAmount;
      setAmount(nextAmt);
      setMethod(invoice.salesChannel === 'wholesale' ? 'bank_transfer' : 'pos_card');
      setAccountName(
        invoice.salesChannel === 'wholesale'
          ? accounts[0]
          : accounts[1] ?? accounts[0]
      );
      setReferenceNumber('');
      setNote(initialNote ?? '');
      setError(null);
    }
  }, [open, invoice, initialAmount, initialNote]);

  if (!invoice) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onSubmitPayment({
      invoiceId: invoice.id,
      amount,
      method,
      accountName,
      referenceNumber,
      note,
    });
    if (!res.ok) {
      setError(res.error ?? 'خطا در ثبت پرداخت.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`ثبت دریافت وجه — ${invoice.invoiceNumber}`}
      subtitle={`خریدار: ${invoice.partyName} · مانده قابل پرداخت: ${formatToman(invoice.remainingAmount)}`}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            انصراف
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="record-payment-form"
            icon={<CreditCard className="w-4 h-4" />}
          >
            ثبت دریافتی (شبیه‌سازی)
          </Button>
        </>
      }
    >
      <form id="record-payment-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center justify-between bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] rounded-lg px-3.5 py-2.5 text-[13px]">
          <span className="text-[var(--tadbir-text-secondary)]">مانده فعلی فاکتور</span>
          <span className="font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
            {formatToman(invoice.remainingAmount)}
          </span>
        </div>

        <Field
          label="مبلغ دریافتی (تومان)"
          htmlFor="pay-amount"
          required
          helperText="امکان ثبت پرداخت جزئی (علی‌الحساب)، مرحله‌ای یا تسویه کامل وجود دارد."
          error={error ?? undefined}
        >
          <div className="space-y-2">
            <CurrencyInput
              id="pay-amount"
              value={amount}
              onChange={(val) => {
                setAmount(val);
                setError(null);
              }}
              hasError={Boolean(error)}
            />
            <div className="flex items-center gap-2 text-[12px]">
              <button
                type="button"
                onClick={() => setAmount(invoice.remainingAmount)}
                className="text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
              >
                تسویه کامل ({formatToman(invoice.remainingAmount)})
              </button>
              <span className="text-[var(--tadbir-text-disabled)]">·</span>
              <button
                type="button"
                onClick={() => setAmount(Math.round(invoice.remainingAmount / 2))}
                className="text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
              >
                ۵۰٪ مبلغ ({formatToman(Math.round(invoice.remainingAmount / 2))})
              </button>
            </div>
          </div>
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="روش پرداخت" htmlFor="pay-method">
            <Select
              id="pay-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as InvoicePayment['method'])}
            >
              <option value="bank_transfer">انتقال بانکی (پایا/ساتنا)</option>
              <option value="pos_card">کارت‌خوان فروشگاهی</option>
              <option value="cash">پرداخت نقدی</option>
              <option value="cheque">چک صیادی</option>
            </Select>
          </Field>

          <Field label="حساب مالی مقصد" htmlFor="pay-account">
            <Select
              id="pay-account"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
            >
              {accounts.map((acc) => (
                <option key={acc} value={acc}>
                  {acc}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="شماره پیگیری / مرجع بانکی" htmlFor="pay-ref">
          <Input
            id="pay-ref"
            dir="ltr"
            className="text-left font-mono"
            value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value)}
            placeholder="مثلاً: SH-994210"
          />
        </Field>

        <Field label="توضیحات دریافت (اختیاری)" htmlFor="pay-note">
          <Textarea
            id="pay-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="توضیح تکمیلی برای سند مالی..."
            className="min-h-[70px]"
          />
        </Field>
      </form>
    </Modal>
  );
}
