/* ==================== Group D — Accounts Payable (/finance/payables) ==================== */
/* Suppliers, Purchase Invoices, Idempotent Procurement Import, Supplier Payments, Allocations & Aging */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, DownloadCloud, Plus } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import {
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { FinanceShellHeader, formatToman } from '../components/FinanceShellHeader';
import { PURCHASE_INVOICE_STATUS_LABELS } from '../types';
import { useFinance } from '../useFinance';

type ApTab = 'invoices' | 'payments' | 'procurement_import' | 'aging';

export const FinancePayablesPage: React.FC = () => {
  const navigate = useNavigate();
  const fin = useFinance();
  const [tab, setTab] = useState<ApTab>('invoices');

  const suppliers = fin.parties.filter(
    (p) => p.partyType === 'supplier' || p.partyType === 'contractor'
  );

  // Supplier payment form
  const [payPartyId, setPayPartyId] = useState(suppliers[0]?.id ?? '');
  const [payTreasuryId, setPayTreasuryId] = useState(fin.treasuryAccounts[0]?.id ?? '');
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payAllocInvId, setPayAllocInvId] = useState('');

  // Standalone allocation
  const [allocPayId, setAllocPayId] = useState('');
  const [allocInvId, setAllocInvId] = useState('');
  const [allocAmt, setAllocAmt] = useState('');

  return (
    <div className="space-y-5">
      <FinanceShellHeader
        activeGroup="payables"
        title="حساب‌های پرداختنی و تأمین‌کنندگان (Accounts Payable)"
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/finance/payables/invoices/new')}
          >
            ثبت فاکتور خرید جدید
          </Button>
        }
      />

      <OceanSegmentedTabs
        activeId={tab}
        onChange={(id) => setTab(id as ApTab)}
        tabs={[
          { id: 'invoices', label: 'فاکتورهای خرید و بدهی‌ها', count: fin.purchaseInvoices.length },
          { id: 'payments', label: 'پرداخت به تأمین‌کنندگان و تخصیص', count: fin.supplierPayments.length },
          { id: 'procurement_import', label: 'شناسایی از ماژول خرید و تدارکات', count: fin.procurementPurchaseInvoices.length },
          { id: 'aging', label: 'گزارش سنی بدهی‌ها (Aging)' },
        ]}
      />

      {/* TAB 1: Purchase Invoices */}
      {tab === 'invoices' && (
        <OceanPanel
          title="فاکتورهای خرید و تعهدات پرداختنی"
          subtitle="شناسایی بدهی (AP) به‌صورت یکتا انجام می‌شود و پرداخت‌ها مستقل به فاکتور تخصیص می‌یابند."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 text-right">
                  <th className="py-2 px-2">شماره فاکتور</th>
                  <th className="py-2 px-2">تأمین‌کننده</th>
                  <th className="py-2 px-2">سررسید</th>
                  <th className="py-2 px-2">جمع کل</th>
                  <th className="py-2 px-2">پرداخت‌شده</th>
                  <th className="py-2 px-2">مانده بدهی</th>
                  <th className="py-2 px-2">مرجع تدارکات</th>
                  <th className="py-2 px-2">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {fin.purchaseInvoices.map((inv) => {
                  const sup = fin.parties.find((p) => p.id === inv.financialPartyId);
                  const settle = fin.purchaseInvoiceSettlementMap.get(inv.id);
                  return (
                    <tr key={inv.id}>
                      <td className="py-2.5 px-2 font-mono font-semibold text-blue-700 dark:text-blue-400">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-2.5 px-2 font-medium text-slate-800 dark:text-slate-100">
                        {sup?.displayName ?? '—'}
                      </td>
                      <td className="py-2.5 px-2 tabular-nums text-[12px]">
                        {toPersianDigits(inv.dueDate)}
                      </td>
                      <td className="py-2.5 px-2 tabular-nums font-medium">{formatToman(inv.totalToman)}</td>
                      <td className="py-2.5 px-2 tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatToman(settle?.allocatedToman ?? 0)}
                      </td>
                      <td className="py-2.5 px-2 tabular-nums font-bold text-amber-700 dark:text-amber-400">
                        {formatToman(settle?.outstandingToman ?? inv.totalToman)}
                      </td>
                      <td className="py-2.5 px-2 font-mono text-[11px] text-slate-500">
                        {inv.procurementSupplierInvoiceId ?? 'ثبت مستقیم'}
                      </td>
                      <td className="py-2.5 px-2">
                        <OceanStatusBadge
                          tone={
                            settle?.derivedStatus === 'paid'
                              ? 'emerald'
                              : settle?.derivedStatus === 'partially_paid'
                                ? 'amber'
                                : 'blue'
                          }
                          label={PURCHASE_INVOICE_STATUS_LABELS[settle?.derivedStatus ?? inv.status]}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </OceanPanel>
      )}

      {/* TAB 2: Supplier Payments & Allocation */}
      {tab === 'payments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-4">
            <OceanPanel title="پرداخت‌های ثبت‌شده به تأمین‌کنندگان">
              {fin.supplierPayments.length === 0 ? (
                <div className="py-8 text-center text-[13px] text-slate-500">
                  هنوز پرداخت مستقلی ثبت نشده است. از فرم مقابل برای ثبت پرداخت استفاده کنید.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {fin.supplierPayments.map((p) => {
                    const sup = fin.parties.find((x) => x.id === p.financialPartyId);
                    const unapplied = fin.getPaymentUnapplied(p);
                    return (
                      <div
                        key={p.id}
                        className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-mono font-bold text-amber-700 dark:text-amber-400">
                            {p.paymentNumber} — <span className="font-sans text-slate-800 dark:text-slate-100">{sup?.displayName}</span>
                          </div>
                          <div className="text-[11.5px] text-slate-500 tabular-nums">
                            {toPersianDigits(p.paymentDate)} · پیگیری: {p.referenceCode}
                          </div>
                        </div>
                        <div className="text-left">
                          <div className="font-bold tabular-nums">{formatToman(p.amountToman)}</div>
                          <div className="text-[11.5px] text-slate-500 tabular-nums">
                            تخصیص‌نیافته: {formatToman(unapplied)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </OceanPanel>

            <OceanPanel title="تخصیص پرداخت به فاکتور خرید">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 items-end">
                <CustomSelect
                  value={allocPayId}
                  onChange={setAllocPayId}
                  placeholder="انتخاب پرداخت..."
                  options={fin.supplierPayments.map((p) => ({
                    value: p.id,
                    label: `${p.paymentNumber} (باز: ${formatToman(fin.getPaymentUnapplied(p))})`,
                  }))}
                />
                <CustomSelect
                  value={allocInvId}
                  onChange={setAllocInvId}
                  placeholder="انتخاب فاکتور خرید..."
                  options={fin.purchaseInvoices
                    .filter((i) => (fin.purchaseInvoiceSettlementMap.get(i.id)?.outstandingToman ?? 0) > 0)
                    .map((i) => ({
                      value: i.id,
                      label: `${i.invoiceNumber} (${formatToman(fin.purchaseInvoiceSettlementMap.get(i.id)?.outstandingToman ?? 0)})`,
                    }))}
                />
                <input
                  type="number"
                  value={allocAmt}
                  onChange={(e) => setAllocAmt(e.target.value)}
                  placeholder="مبلغ تخصیص"
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                />
                <Button
                  variant="primary"
                  onClick={() => {
                    const res = fin.allocatePaymentToInvoice(allocPayId, allocInvId, Number(allocAmt));
                    if (res.ok) setAllocAmt('');
                  }}
                >
                  تخصیص پرداخت
                </Button>
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-5">
            <OceanPanel title="ثبت پرداخت جدید به تأمین‌کننده" subtitle="ثبت خودکار گردش خزانه و سند دوبل (بدهکار پرداختنی / بستانکار بانک)">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.recordSupplierPayment({
                    financialPartyId: payPartyId,
                    treasuryAccountId: payTreasuryId,
                    paymentDate: fin.demoClockDate,
                    amountToman: Number(payAmount),
                    methodLabel: 'حواله بانکی',
                    referenceCode: payRef,
                    allocateToInvoiceId: payAllocInvId || null,
                  });
                  if (res.ok) {
                    setPayAmount('');
                    setPayRef('');
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">تأمین‌کننده</label>
                  <CustomSelect
                    value={payPartyId}
                    onChange={setPayPartyId}
                    options={suppliers.map((s) => ({ value: s.id, label: s.displayName }))}
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">حساب خزانه مبدأ</label>
                  <CustomSelect
                    value={payTreasuryId}
                    onChange={setPayTreasuryId}
                    options={fin.treasuryAccounts.map((t) => ({ value: t.id, label: t.name }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">مبلغ (تومان)</label>
                    <input
                      type="number"
                      min={1}
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">شماره پیگیری</label>
                    <input
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="SATNA-102"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">تخصیص مستقیم به فاکتور خرید</label>
                  <CustomSelect
                    value={payAllocInvId}
                    onChange={setPayAllocInvId}
                    options={[
                      { value: '', label: 'بدون تخصیص فوری (پیش‌پرداخت)' },
                      ...fin.purchaseInvoices
                        .filter(
                          (i) =>
                            i.financialPartyId === payPartyId &&
                            (fin.purchaseInvoiceSettlementMap.get(i.id)?.outstandingToman ?? 0) > 0
                        )
                        .map((i) => ({
                          value: i.id,
                          label: `${i.invoiceNumber} — مانده ${formatToman(fin.purchaseInvoiceSettlementMap.get(i.id)?.outstandingToman ?? 0)}`,
                        })),
                    ]}
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" icon={<ArrowUpRight className="w-4 h-4" />}>
                  ثبت پرداخت تأمین‌کننده
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 3: Procurement Idempotent Import */}
      {tab === 'procurement_import' && (
        <OceanPanel
          title="شناسایی یکتا (Idempotent) فاکتورهای تأمین‌کننده از ماژول خرید و تدارکات"
          subtitle="هر فاکتور تدارکات حداکثر یک بار می‌تواند به بدهی مالی (AP) تبدیل شود و تلاش مجدد مسدود می‌گردد."
        >
          <div className="space-y-2.5">
            {fin.procurementPurchaseInvoices.map((src) => {
              const recognized = fin.purchaseInvoices.find(
                (p) => p.procurementSupplierInvoiceId === src.id && p.status !== 'cancelled'
              );
              return (
                <div
                  key={src.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700"
                >
                  <div>
                    <div className="font-semibold text-[13px] text-slate-900 dark:text-white">
                      {src.purchaseNumber} — {src.supplierName}
                    </div>
                    <div className="text-[12px] text-slate-500 tabular-nums">
                      تاریخ تدارکات: {src.dateJalali} · مبلغ کل: {formatToman(src.totalAmount)}
                    </div>
                  </div>
                  {recognized ? (
                    <OceanStatusBadge
                      tone="emerald"
                      label={`شناسایی‌شده (${recognized.invoiceNumber})`}
                    />
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<DownloadCloud className="w-4 h-4" />}
                      onClick={() => fin.importProcurementInvoice(src.id)}
                    >
                      شناسایی بدهی در مالی
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </OceanPanel>
      )}

      {/* TAB 4: Aging */}
      {tab === 'aging' && (
        <OceanPanel title="گزارش سنی بدهی‌های تأمین‌کنندگان (Payables Aging)">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            {[
              { label: 'جاری', val: fin.payablesAging.currentToman, tone: 'text-emerald-700' },
              { label: '۱ تا ۳۰ روز معوق', val: fin.payablesAging.bucket1To30Toman, tone: 'text-amber-700' },
              { label: '۳۱ تا ۶۰ روز معوق', val: fin.payablesAging.bucket31To60Toman, tone: 'text-orange-700' },
              { label: '۶۱ تا ۹۰ روز معوق', val: fin.payablesAging.bucket61To90Toman, tone: 'text-rose-600' },
              { label: 'بیش از ۹۰ روز', val: fin.payablesAging.bucketOver90Toman, tone: 'text-rose-700' },
              { label: 'جمع پرداختنی باز', val: fin.payablesAging.totalOutstandingToman, tone: 'text-blue-700' },
            ].map((b) => (
              <div key={b.label} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5">
                <div className="text-[11.5px] text-slate-500">{b.label}</div>
                <div className={`text-[14.5px] font-bold mt-1 tabular-nums ${b.tone}`}>{formatToman(b.val)}</div>
              </div>
            ))}
          </div>
        </OceanPanel>
      )}
    </div>
  );
};
