import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';
import { CustomSelect } from './CustomSelect';
import { CurrencyInput, FieldLabel, TextArea, TextInput } from './Input';
import { JalaliDatePicker } from './JalaliDatePicker';
import { Modal } from './Modal';
import { formatToman } from '../../domain/formatters';
import type { InvoicePayment } from '../../domain/types';
import { useAdminStore } from '../../services/store';

interface PaymentEditModalProps {
  open: boolean;
  onClose: () => void;
  documentKind: 'sales' | 'purchase';
  documentId: string;
  documentNumber: string;
  payment: InvoicePayment | null;
}

const PAYMENT_METHOD_OPTIONS: Array<{ value: InvoicePayment['method']; label: string }> = [
  { value: 'bank_transfer', label: 'انتقال بانکی (پایا/ساتنا)' },
  { value: 'pos_card', label: 'کارت‌خوان فروشگاهی' },
  { value: 'cash', label: 'پرداخت نقدی' },
  { value: 'cheque', label: 'چک صیادی' },
];

export function PaymentEditModal({
  open,
  onClose,
  documentKind,
  documentId,
  documentNumber,
  payment,
}: PaymentEditModalProps) {
  const { financialAccounts, updateDocumentPayment } = useAdminStore();

  const [amount, setAmount] = useState(0);
  const [dateJalali, setDateJalali] = useState('');
  const [method, setMethod] = useState<InvoicePayment['method']>('bank_transfer');
  const [accountName, setAccountName] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (payment && open) {
      setAmount(payment.amount);
      setDateJalali(payment.dateJalali);
      setMethod(payment.method);
      setAccountName(payment.accountName);
      setReferenceNumber(payment.referenceNumber);
      setNote(payment.note ?? '');
      setError(null);
    }
  }, [payment, open]);

  const accountOptions = financialAccounts.map((acc) => ({
    value: acc.name,
    label: acc.name,
    description: `${acc.bankName} · مانده ${formatToman(acc.balanceToman)}`,
  }));

  const handleSubmit = () => {
    if (!payment) return;
    const res = updateDocumentPayment({
      documentKind,
      documentId,
      paymentId: payment.id,
      amount,
      dateJalali,
      method,
      accountName,
      referenceNumber,
      note,
    });
    if (!res.ok) {
      setError(res.error ?? 'خطا در ویرایش پرداخت.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open && Boolean(payment)}
      onClose={onClose}
      title={`ویرایش سابقه ${documentKind === 'sales' ? 'دریافتی' : 'پرداخت'} سند ${documentNumber}`}
      subtitle="مبلغ، حساب بانکی، تاریخ یا شماره پیگیری این پرداخت را اصلاح کنید. مانده سند، حساب مالی و طرف حساب به‌صورت خودکار تطبیق داده می‌شوند."
      size="md"
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <Button variant="secondary" size="sm" onClick={onClose}>
            انصراف
          </Button>
          <Button variant="primary" size="sm" onClick={handleSubmit}>
            ثبت اصلاح پرداخت
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {error && (
          <div className="bg-[#FDF1F2] border border-[#F1CDD2] rounded-xl px-3.5 py-2.5 text-[12.5px] text-[#A83240]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel required>مبلغ اصلاح‌شده (تومان)</FieldLabel>
            <CurrencyInput value={amount} onChange={setAmount} />
          </div>
          <div>
            <FieldLabel required>تاریخ پرداخت</FieldLabel>
            <JalaliDatePicker value={dateJalali} onChange={setDateJalali} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel required>روش پرداخت</FieldLabel>
            <CustomSelect
              value={method}
              onChange={(v) => setMethod(v as InvoicePayment['method'])}
              options={PAYMENT_METHOD_OPTIONS}
            />
          </div>
          <div>
            <FieldLabel required>شماره پیگیری / فیش</FieldLabel>
            <TextInput
              dir="ltr"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
            />
          </div>
        </div>

        <div>
          <FieldLabel required>حساب مالی</FieldLabel>
          <CustomSelect
            value={accountName}
            onChange={setAccountName}
            options={accountOptions}
          />
        </div>

        <div>
          <FieldLabel>توضیحات / علت ویرایش</FieldLabel>
          <TextArea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="مثلاً: اصلاح شماره ارجاع بانکی یا تصحیح مبلغ فیش واریزی"
          />
        </div>
      </div>
    </Modal>
  );
}

interface PaymentDeleteModalProps {
  open: boolean;
  onClose: () => void;
  documentKind: 'sales' | 'purchase';
  documentId: string;
  documentNumber: string;
  payment: InvoicePayment | null;
}

export function PaymentDeleteModal({
  open,
  onClose,
  documentKind,
  documentId,
  documentNumber,
  payment,
}: PaymentDeleteModalProps) {
  const { deleteDocumentPayment, pushToast } = useAdminStore();

  const handleDelete = () => {
    if (!payment) return;
    const res = deleteDocumentPayment(documentKind, documentId, payment.id);
    if (!res.ok && res.error) {
      pushToast({ tone: 'error', title: 'خطا در حذف پرداخت', description: res.error });
    }
    onClose();
  };

  return (
    <Modal
      open={open && Boolean(payment)}
      onClose={onClose}
      title="تأیید حذف سابقه پرداخت"
      subtitle={`سند ${documentNumber} — این عملیات مانده فاکتور و موجودی حساب مالی را بازگردانی می‌کند.`}
      size="sm"
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <Button variant="secondary" size="sm" onClick={onClose}>
            انصراف
          </Button>
          <Button variant="danger" size="sm" onClick={handleDelete}>
            حذف و بازگردانی مانده
          </Button>
        </div>
      }
    >
      {payment && (
        <div className="space-y-3">
          <div className="p-3.5 rounded-xl bg-[#FDF8EE] border border-[#EFE0BE] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#A86B14] shrink-0 mt-0.5" />
            <p className="text-[12.5px] text-[#7A4E0B] leading-relaxed">
              با حذف این ردیف، مبلغ{' '}
              <strong className="tabular-nums">{formatToman(payment.amount)}</strong> به مانده قابل پرداخت سند بازمی‌گردد و تراکنش متناظر از دفتر مالی حذف می‌شود.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--tadbir-border)] p-3 text-[12.5px] space-y-1.5 bg-[var(--tadbir-surface-subtle)]">
            <div className="flex justify-between">
              <span className="text-[var(--tadbir-text-muted)]">مبلغ:</span>
              <span className="font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                {formatToman(payment.amount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--tadbir-text-muted)]">حساب مالی:</span>
              <span className="text-[var(--tadbir-text-primary)]">{payment.accountName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--tadbir-text-muted)]">تاریخ / پیگیری:</span>
              <span className="text-[var(--tadbir-text-primary)] tabular-nums">
                {payment.dateJalali} · {payment.referenceNumber}
              </span>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
