import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, PackageCheck, ShieldAlert } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Modal } from '../../components/ui/Modal';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import {
  getAlreadyReturnedQtyByLine,
  validateAndComputeSalesReturn,
  type SalesReturnRequestLine,
} from '../../domain/salesWorkflowEngine';
import type { SalesInvoice, SalesReturnCondition } from '../../domain/types';
import { useAdminStore } from '../../services/store';

interface SalesReturnModalProps {
  open: boolean;
  onClose: () => void;
  lockedInvoice?: SalesInvoice | null;
}

interface EditableReturnRow {
  invoiceLineId: string;
  quantity: number;
  condition: SalesReturnCondition;
  reason: string;
}

export function SalesReturnModal({ open, onClose, lockedInvoice }: SalesReturnModalProps) {
  const { invoices, salesReturns, createSalesReturn } = useAdminStore();

  const issuedInvoices = useMemo(
    () => invoices.filter((i) => i.status === 'issued'),
    [invoices]
  );

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(
    lockedInvoice?.id ?? issuedInvoices[0]?.id ?? ''
  );
  const [returnDate, setReturnDate] = useState<string>(CURRENT_JALALI_TODAY);
  const [note, setNote] = useState('');
  const [rows, setRows] = useState<EditableReturnRow[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeInvoice = useMemo(
    () =>
      lockedInvoice ??
      issuedInvoices.find((i) => i.id === selectedInvoiceId) ??
      issuedInvoices[0] ??
      null,
    [lockedInvoice, issuedInvoices, selectedInvoiceId]
  );

  const prevReturnedMap = useMemo(
    () => (activeInvoice ? getAlreadyReturnedQtyByLine(activeInvoice.id, salesReturns) : {}),
    [activeInvoice, salesReturns]
  );

  useEffect(() => {
    if (!open) return;
    if (lockedInvoice) {
      setSelectedInvoiceId(lockedInvoice.id);
    }
    setErrorMsg(null);
    setNote('');
  }, [open, lockedInvoice]);

  useEffect(() => {
    if (!activeInvoice) {
      setRows([]);
      return;
    }
    setRows(
      activeInvoice.items.map((item) => ({
        invoiceLineId: item.id,
        quantity: 0,
        condition: 'healthy',
        reason: '',
      }))
    );
    setErrorMsg(null);
  }, [activeInvoice]);

  const preview = useMemo(() => {
    if (!activeInvoice) return null;
    const reqLines: SalesReturnRequestLine[] = rows.filter((r) => r.quantity > 0);
    if (reqLines.length === 0) return null;
    return validateAndComputeSalesReturn(activeInvoice, salesReturns, reqLines);
  }, [activeInvoice, rows, salesReturns]);

  const updateRow = (lineId: string, patch: Partial<EditableReturnRow>) => {
    setRows((prev) =>
      prev.map((r) => (r.invoiceLineId === lineId ? { ...r, ...patch } : r))
    );
    setErrorMsg(null);
  };

  const handleSubmit = () => {
    if (!activeInvoice) return;
    const reqLines = rows.filter((r) => r.quantity > 0);
    const res = createSalesReturn({
      invoiceId: activeInvoice.id,
      returnDateJalali: returnDate,
      lines: reqLines,
      note,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'خطا در ثبت سند برگشت از فروش.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="ثبت سند برگشت از فروش (مرجوعی)"
      subtitle="کالاهای سالم به انبار فروش بازگردانده می‌شوند و کالاهای آسیب‌دیده به‌صورت خودکار وارد قرنطینه کیفیت شده و مبلغ از بدهی مشتری کسر می‌گردد."
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[12.5px] tabular-nums">
            {preview?.ok ? (
              <span className="text-[#171F2E]">
                مبلغ کسر از بدهی مشتری:{' '}
                <strong className="text-[#1D7A56]">{formatToman(preview.totalCreditToman)}</strong>
              </span>
            ) : (
              <span className="text-[#6F7A90]">تعداد برگشتی اقلام را مشخص کنید</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              انصراف
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!preview?.ok}
              onClick={handleSubmit}
            >
              ثبت سند برگشت از فروش
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[#374258]">فاکتور مرجع</label>
            {lockedInvoice ? (
              <div className="h-10 rounded-xl border border-[#DCE2EE] bg-[#F5F7FB] px-3 flex items-center justify-between text-[13px]">
                <span className="font-mono font-semibold text-[#354B7C]">
                  {lockedInvoice.invoiceNumber}
                </span>
                <span className="text-[#535E73] truncate">{lockedInvoice.partyName}</span>
              </div>
            ) : (
              <CustomSelect
                value={activeInvoice?.id ?? ''}
                onChange={setSelectedInvoiceId}
                options={issuedInvoices.map((inv) => ({
                  value: inv.id,
                  label: `${inv.invoiceNumber} — ${inv.partyName}`,
                  description: `مبلغ کل: ${formatToman(inv.netTotal)}`,
                }))}
              />
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[#374258]">تاریخ برگشت (شمسی)</label>
            <JalaliDatePicker value={returnDate} onChange={setReturnDate} />
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-[#FFF1F2] border border-[#F8CFD4] px-3.5 py-2.5 text-[12.5px] text-[#B83242] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Line Items Return Selection */}
        {activeInvoice && (
          <div className="border border-[#E3E7F0] rounded-xl overflow-hidden divide-y divide-[#EDF0F6]">
            {activeInvoice.items.map((line) => {
              const row = rows.find((r) => r.invoiceLineId === line.id) ?? {
                invoiceLineId: line.id,
                quantity: 0,
                condition: 'healthy' as SalesReturnCondition,
                reason: '',
              };
              const alreadyRet = prevReturnedMap[line.id] ?? 0;
              const maxRet = Math.max(0, line.quantity - alreadyRet);

              return (
                <div key={line.id} className="p-3.5 bg-white space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductThumb src={line.imageUrl} alt={line.productName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#171F2E] truncate">
                          {line.productName}
                        </p>
                        <p className="text-[11.5px] text-[#6F7A90] tabular-nums">
                          تعداد در فاکتور: {formatPersianNumber(line.quantity)} · قابل برگشت:{' '}
                          <strong className="text-[#354B7C]">{formatPersianNumber(maxRet)}</strong>{' '}
                          · فی: {formatToman(line.unitPrice)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[12px] text-[#5B657A]">تعداد برگشتی:</span>
                      <div className="inline-flex items-center border border-[#DCE2EE] rounded-xl overflow-hidden bg-[#F7F9FC]">
                        <button
                          type="button"
                          disabled={row.quantity <= 0}
                          onClick={() =>
                            updateRow(line.id, { quantity: Math.max(0, row.quantity - 1) })
                          }
                          className="w-8 h-8 flex items-center justify-center text-[#374258] hover:bg-[#EDF1F9] disabled:opacity-40 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-10 text-center text-[13px] font-semibold tabular-nums text-[#171F2E]">
                          {formatPersianNumber(row.quantity)}
                        </span>
                        <button
                          type="button"
                          disabled={row.quantity >= maxRet}
                          onClick={() =>
                            updateRow(line.id, { quantity: Math.min(maxRet, row.quantity + 1) })
                          }
                          className="w-8 h-8 flex items-center justify-center text-[#374258] hover:bg-[#EDF1F9] disabled:opacity-40 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  {row.quantity > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#F1F4F9]">
                      <div>
                        <label className="text-[11.5px] text-[#5B657A] block mb-1">
                          وضعیت سلامت و مقصد کالا
                        </label>
                        <CustomSelect
                          size="sm"
                          value={row.condition}
                          onChange={(v) =>
                            updateRow(line.id, { condition: v as SalesReturnCondition })
                          }
                          options={[
                            {
                              value: 'healthy',
                              label: 'سالم — بازگشت به انبار فروش',
                              description: 'افزایش موجودی قابل فروش انبار',
                            },
                            {
                              value: 'damaged',
                              label: 'آسیب‌دیده — انتقال خودکار به قرنطینه و کیفیت',
                              description: 'ثبت پرونده در بخش قرنطینه و کیفیت',
                            },
                          ]}
                        />
                      </div>
                      <div>
                        <label className="text-[11.5px] text-[#5B657A] block mb-1">علت برگشت</label>
                        <input
                          type="text"
                          value={row.reason}
                          onChange={(e) => updateRow(line.id, { reason: e.target.value })}
                          placeholder={
                            row.condition === 'damaged'
                              ? 'مثلاً: شکستگی در باربری یا آسیب بسته‌بندی'
                              : 'مثلاً: مازاد سفارش یا تعویض مدل'
                          }
                          className="w-full h-8.5 rounded-xl border border-[#DCE2EE] bg-[#F7F9FC] px-3 text-[12.5px] focus:bg-white focus:border-[#354B7C] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Live Routing & Credit Preview */}
        {preview?.ok && (
          <div className="rounded-xl bg-[#F5F8FD] border border-[#D8E2F2] p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px]">
            <div className="flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-[#1D7A56] shrink-0" />
              <div>
                <span className="text-[#5B657A] block">بازگشت به انبار فروش</span>
                <strong className="text-[#1D7A56] tabular-nums">
                  {formatPersianNumber(preview.healthyUnitsCount)} عدد سالم
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#C23B4B] shrink-0" />
              <div>
                <span className="text-[#5B657A] block">انتقال به قرنطینه کیفیت</span>
                <strong className="text-[#C23B4B] tabular-nums">
                  {formatPersianNumber(preview.damagedUnitsCount)} عدد آسیب‌دیده
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#354B7C] shrink-0" />
              <div>
                <span className="text-[#5B657A] block">مانده جدید فاکتور</span>
                <strong className="text-[#171F2E] tabular-nums">
                  {formatToman(preview.updatedRemainingAmount)}
                </strong>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-1">
          <label className="text-[12px] font-medium text-[#374258]">توضیحات تکمیلی سند</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="شرح تحویل‌گیرنده یا هماهنگی با مشتری..."
            className="w-full h-9.5 rounded-xl border border-[#DCE2EE] bg-[#F7F9FC] px-3 text-[13px] focus:bg-white focus:border-[#354B7C] focus:outline-none"
          />
        </div>
      </div>
    </Modal>
  );
}
