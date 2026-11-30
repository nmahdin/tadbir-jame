import React, { useEffect, useMemo, useState } from 'react';
import { PackagePlus } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { CurrencyInput, Field, Input, Textarea } from '../../components/ui/Input';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { useAdminStore } from '../../services/store';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { formatPersianNumber, formatToman, parseIntegerInput } from '../../domain/formatters';
import { computeProductStockSummary } from '../../domain/invoice';
import type { Product } from '../../domain/types';

interface QuickPurchaseModalProps {
  open: boolean;
  onClose: () => void;
  product: Product | null;
}

export function QuickPurchaseModal({ open, onClose, product }: QuickPurchaseModalProps) {
  const { parties, warehouses, stocks, financialAccounts, recordProductPurchase } = useAdminStore();

  const suppliers = useMemo(() => parties.filter((p) => p.type === 'supplier'), [parties]);

  const [supplierId, setSupplierId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [dateJalali, setDateJalali] = useState(CURRENT_JALALI_TODAY);
  const [quantity, setQuantity] = useState(10);
  const [unitCost, setUnitCost] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [accountName, setAccountName] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !product) return;
    const defaultSup = product.pricing.supplierPrices[0]?.supplierId ?? suppliers[0]?.id ?? '';
    const defaultWh = warehouses.find((w) => w.isDefault)?.id ?? warehouses[0]?.id ?? '';
    setSupplierId(defaultSup);
    setWarehouseId(defaultWh);
    setDateJalali(CURRENT_JALALI_TODAY);
    setQuantity(15);
    setUnitCost(product.pricing.lastPurchasePrice || 0);
    setPaidAmount(0);
    setAccountName(financialAccounts[0]?.name ?? '');
    setNotes('');
    setError(null);
  }, [open, product, suppliers, warehouses, financialAccounts]);

  if (!product) return null;

  const lineTotal = Math.max(0, quantity) * Math.max(0, unitCost);
  const currentWhStock = computeProductStockSummary(stocks, product.id, warehouseId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      setError('لطفاً تأمین‌کننده را انتخاب کنید.');
      return;
    }
    if (quantity <= 0) {
      setError('تعداد خرید باید حداقل ۱ عدد باشد.');
      return;
    }
    if (unitCost <= 0) {
      setError('قیمت خرید واحد باید بیشتر از صفر باشد.');
      return;
    }

    setSubmitting(true);
    window.setTimeout(() => {
      const res = recordProductPurchase({
        supplierId,
        warehouseId,
        dateJalali,
        items: [{ productId: product.id, quantity, unitCost }],
        paidAmount,
        accountName,
        notes,
      });
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error ?? 'خطا در ثبت خرید');
        return;
      }
      onClose();
    }, 320);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="ثبت خرید جدید برای محصول"
      subtitle="موجودی انبار مقصد به‌صورت خودکار افزایش یافته و بهای تمام‌شده و تاریخچه خرید کالا بروزرسانی می‌شود."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            انصراف
          </Button>
          <Button
            variant="primary"
            loading={submitting}
            icon={<PackagePlus className="w-4 h-4" />}
            onClick={handleSubmit}
          >
            ثبت خرید و افزایش موجودی
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Selected Product Summary */}
        <div className="p-3.5 rounded-2xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ProductThumb src={product.imageUrl} alt={product.name} size="md" />
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)] truncate">{product.name}</p>
              <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                <span className="font-mono">{product.sku}</span> · آخرین قیمت خرید:{' '}
                {formatToman(product.pricing.lastPurchasePrice)}
              </p>
            </div>
          </div>
          <div className="text-left shrink-0">
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">موجودی فعلی انبار انتخابی</p>
            <p className="text-[13.5px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums">
              {formatPersianNumber(currentWhStock.physicalQty)} →{' '}
              {formatPersianNumber(currentWhStock.physicalQty + Math.max(0, quantity))} عدد
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-[12.5px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] rounded-xl px-3.5 py-2.5">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="تأمین‌کننده" required>
            <CustomSelect
              value={supplierId}
              onChange={setSupplierId}
              ariaLabel="انتخاب تأمین‌کننده"
              options={suppliers.map((s) => ({
                value: s.id,
                label: s.name,
                description: `${s.city} · ${s.phone}`,
              }))}
            />
          </Field>

          <Field label="انبار مقصد ورود کالا" required>
            <CustomSelect
              value={warehouseId}
              onChange={setWarehouseId}
              ariaLabel="انتخاب انبار مقصد"
              options={warehouses.map((w) => ({
                value: w.id,
                label: w.name,
                description: w.city,
              }))}
            />
          </Field>

          <Field label="تاریخ خرید (شمسی)" required>
            <JalaliDatePicker
              value={dateJalali}
              onChange={setDateJalali}
              ariaLabel="تاریخ فاکتور خرید"
            />
          </Field>

          <Field label="تعداد خرید (عدد)" required>
            <Input
              type="text"
              inputMode="numeric"
              dir="ltr"
              className="text-left tabular-nums"
              value={quantity > 0 ? formatPersianNumber(quantity) : ''}
              onChange={(e) => setQuantity(parseIntegerInput(e.target.value))}
            />
          </Field>

          <Field label="قیمت خرید هر واحد" required>
            <CurrencyInput
              value={unitCost}
              onChange={setUnitCost}
              ariaLabel="قیمت خرید هر واحد"
            />
          </Field>

          <Field label="مبلغ پرداخت‌شده هم‌اکنون (اختیاری)">
            <CurrencyInput
              value={paidAmount}
              onChange={(val) => setPaidAmount(Math.min(lineTotal, val))}
              ariaLabel="مبلغ پرداختی اولیه"
            />
          </Field>
        </div>

        {paidAmount > 0 && (
          <Field label="حساب بانکی / صندوق پرداخت">
            <CustomSelect
              value={accountName}
              onChange={setAccountName}
              ariaLabel="انتخاب حساب پرداخت"
              options={financialAccounts.map((acc) => ({
                value: acc.name,
                label: acc.name,
                description: `موجودی: ${formatToman(acc.balanceToman)}`,
              }))}
            />
          </Field>
        )}

        <Field label="توضیحات محموله / شماره بارنامه">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="مثلاً: بسته ۳۰ عددی چوب راش خشک‌شده با تحویل مستقیم..."
            className="min-h-[72px]"
          />
        </Field>

        {/* Summary Box */}
        <div className="p-4 rounded-2xl bg-[var(--tadbir-glass-subtle)] border border-[#DCE4F2] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[12px] text-[var(--tadbir-text-secondary)]">مبلغ کل خرید این قلم</p>
            <p className="text-[18px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
              {formatToman(lineTotal)}
            </p>
          </div>
          <div className="text-left text-[12.5px] text-[var(--tadbir-text-secondary)] tabular-nums">
            <p>مانده بستانکاری تأمین‌کننده: {formatToman(Math.max(0, lineTotal - paidAmount))}</p>
          </div>
        </div>
      </form>
    </Modal>
  );
}
