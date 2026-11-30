/* ==================== Group C — Accounts Receivable (/finance/receivables) ==================== */
/* Customers & CRM Linking, Sales Invoices, Customer Receipts, Allocations, Credit Notes & Aging */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  Link2,
  Plus,
  Receipt,
  RotateCcw,
  UserPlus,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import {
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { FinanceShellHeader, formatToman } from '../components/FinanceShellHeader';
import { SALES_INVOICE_STATUS_LABELS } from '../types';
import { useFinance } from '../useFinance';

type ArTab = 'invoices' | 'receipts' | 'customers' | 'aging';

export const FinanceReceivablesPage: React.FC = () => {
  const navigate = useNavigate();
  const fin = useFinance();
  const [tab, setTab] = useState<ArTab>('invoices');

  const customers = fin.parties.filter((p) => p.partyType === 'customer' || p.partyType === 'other');

  // Receipt form state
  const [rcpPartyId, setRcpPartyId] = useState(customers[0]?.id ?? '');
  const [rcpTreasuryId, setRcpTreasuryId] = useState(fin.treasuryAccounts[0]?.id ?? '');
  const [rcpAmount, setRcpAmount] = useState('');
  const [rcpRef, setRcpRef] = useState('');
  const [rcpAllocInvId, setRcpAllocInvId] = useState('');

  // Standalone allocation state
  const [allocReceiptId, setAllocReceiptId] = useState('');
  const [allocInvoiceId, setAllocInvoiceId] = useState('');
  const [allocAmount, setAllocAmount] = useState('');

  // Credit note inline state
  const [cnInvoiceId, setCnInvoiceId] = useState<string | null>(null);
  const [cnAmount, setCnAmount] = useState('');
  const [cnReason, setCnReason] = useState('');

  // New customer / CRM link state
  const [custName, setCustName] = useState('');
  const [custCode, setCustCode] = useState('');
  const [custPhone, setCustPhone] = useState('');

  return (
    <div className="space-y-5">
      <FinanceShellHeader
        activeGroup="receivables"
        title="حساب‌های دریافتنی مشتریان (Accounts Receivable)"
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/finance/receivables/invoices/new')}
          >
            صدور فاکتور فروش جدید
          </Button>
        }
      />

      <OceanSegmentedTabs
        activeId={tab}
        onChange={(id) => setTab(id as ArTab)}
        tabs={[
          { id: 'invoices', label: 'فاکتورهای فروش و اعلامیه بستانکار', count: fin.salesInvoices.length },
          { id: 'receipts', label: 'رسیدهای دریافت و تخصیص تسویه', count: fin.customerReceipts.length },
          { id: 'customers', label: 'مشتریان و اتصال به CRM', count: customers.length },
          { id: 'aging', label: 'گزارش سنی مطالبات (Aging)' },
        ]}
      />

      {/* TAB 1: Sales Invoices */}
      {tab === 'invoices' && (
        <OceanPanel
          title="فهرست فاکتورهای فروش فضای کاری"
          subtitle="مانده باز هر فاکتور به‌صورت پویا از مجموع تخصیص‌های فعال رسیدها و اعلامیه‌های بستانکار محاسبه می‌شود."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 text-right">
                  <th className="py-2 px-2">شماره فاکتور</th>
                  <th className="py-2 px-2">مشتری</th>
                  <th className="py-2 px-2">صدور / سررسید</th>
                  <th className="py-2 px-2">جمع کل (با مالیات)</th>
                  <th className="py-2 px-2">تخصیص‌یافته</th>
                  <th className="py-2 px-2">مانده باز</th>
                  <th className="py-2 px-2">وضعیت</th>
                  <th className="py-2 px-2">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {fin.salesInvoices.map((inv) => {
                  const party = fin.parties.find((p) => p.id === inv.financialPartyId);
                  const settle = fin.salesInvoiceSettlementMap.get(inv.id);
                  return (
                    <React.Fragment key={inv.id}>
                      <tr>
                        <td className="py-2.5 px-2 font-mono font-semibold text-blue-700 dark:text-blue-400">
                          {inv.invoiceNumber}
                          {inv.legacyInvoiceId && (
                            <span className="block text-[10px] font-sans text-slate-400">
                              مهاجرت‌یافته ({inv.legacyInvoiceId})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 font-medium text-slate-800 dark:text-slate-100">
                          {party?.displayName ?? '—'}
                        </td>
                        <td className="py-2.5 px-2 tabular-nums text-[12px] text-slate-600 dark:text-slate-300">
                          <div>{toPersianDigits(inv.issueDate)}</div>
                          <div className={settle?.isOverdue ? 'text-rose-600 font-semibold' : 'text-slate-400'}>
                            سررسید: {toPersianDigits(inv.dueDate)}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 tabular-nums font-medium">
                          {formatToman(inv.totalToman)}
                          <span className="block text-[10.5px] text-slate-400">
                            مالیات اسنپ‌شات: {toPersianDigits(inv.taxSnapshot.ratePercent)}٪
                          </span>
                        </td>
                        <td className="py-2.5 px-2 tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatToman(settle?.allocatedToman ?? 0)}
                        </td>
                        <td className="py-2.5 px-2 tabular-nums font-bold">
                          {formatToman(settle?.outstandingToman ?? inv.totalToman)}
                        </td>
                        <td className="py-2.5 px-2">
                          <OceanStatusBadge
                            tone={
                              settle?.derivedStatus === 'paid'
                                ? 'emerald'
                                : settle?.derivedStatus === 'partially_paid'
                                  ? 'amber'
                                  : settle?.isOverdue
                                    ? 'rose'
                                    : 'blue'
                            }
                            label={SALES_INVOICE_STATUS_LABELS[settle?.derivedStatus ?? inv.status]}
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          {(settle?.outstandingToman ?? 0) > 0 && inv.status !== 'draft' && (
                            <Button
                              variant="subtle"
                              size="sm"
                              onClick={() => {
                                setCnInvoiceId(cnInvoiceId === inv.id ? null : inv.id);
                                setCnAmount('');
                                setCnReason('');
                              }}
                            >
                              اعلامیه بستانکار
                            </Button>
                          )}
                        </td>
                      </tr>
                      {cnInvoiceId === inv.id && (
                        <tr>
                          <td colSpan={8} className="p-3 bg-blue-50/50 dark:bg-blue-950/20">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="number"
                                value={cnAmount}
                                onChange={(e) => setCnAmount(e.target.value)}
                                placeholder="مبلغ تعدیل (تومان)"
                                className="w-44 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                              />
                              <input
                                value={cnReason}
                                onChange={(e) => setCnReason(e.target.value)}
                                placeholder="علت صدور اعلامیه بستانکار..."
                                className="flex-1 min-w-[200px] h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px]"
                              />
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  const res = fin.issueSalesCreditNote(inv.id, Number(cnAmount), cnReason);
                                  if (res.ok) setCnInvoiceId(null);
                                }}
                              >
                                صدور اعلامیه و سند معکوس
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </OceanPanel>
      )}

      {/* TAB 2: Receipts & Allocations */}
      {tab === 'receipts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-4">
            <OceanPanel title="رسیدهای دریافتی مشتریان" subtitle="نمایش مانده تخصیص‌نیافته هر رسید">
              <div className="space-y-2.5">
                {fin.customerReceipts.map((r) => {
                  const party = fin.parties.find((p) => p.id === r.financialPartyId);
                  const unapplied = fin.getReceiptUnapplied(r);
                  const relAllocs = fin.receivableAllocations.filter((a) => a.receiptId === r.id);
                  return (
                    <div
                      key={r.id}
                      className="rounded-2xl border border-slate-200/80 dark:border-slate-700/70 p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 ml-2">
                            {r.receiptNumber}
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {party?.displayName ?? '—'}
                          </span>
                          <span className="text-[11.5px] text-slate-500 mr-2 tabular-nums">
                            {toPersianDigits(r.receiptDate)}
                          </span>
                        </div>
                        <div className="text-left">
                          <div className="font-bold text-[13.5px] tabular-nums">{formatToman(r.amountToman)}</div>
                          <div className="text-[11.5px] text-amber-700 dark:text-amber-400 tabular-nums">
                            تخصیص‌نیافته: {formatToman(unapplied)}
                          </div>
                        </div>
                      </div>
                      {relAllocs.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                          {relAllocs.map((a) => {
                            const inv = fin.salesInvoices.find((i) => i.id === a.salesInvoiceId);
                            return (
                              <div key={a.id} className="flex items-center justify-between text-[12px]">
                                <span className={a.status === 'reversed' ? 'line-through text-slate-400' : 'text-slate-600 dark:text-slate-300'}>
                                  تخصیص به {inv?.invoiceNumber ?? a.salesInvoiceId}: {formatToman(a.amountToman)}
                                </span>
                                {a.status === 'active' && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    icon={<RotateCcw className="w-3 h-3" />}
                                    onClick={() => fin.reverseReceivableAllocation(a.id, 'اصلاح تخصیص توسط کاربر')}
                                  >
                                    برگشت تخصیص
                                  </Button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </OceanPanel>

            <OceanPanel title="تخصیص رسید موجود به فاکتور فروش باز" subtitle="کنترل جلوگیری از تخصیص مازاد (Over-allocation)">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 items-end">
                <CustomSelect
                  value={allocReceiptId}
                  onChange={setAllocReceiptId}
                  placeholder="انتخاب رسید..."
                  options={fin.customerReceipts.map((r) => ({
                    value: r.id,
                    label: `${r.receiptNumber} (باز: ${formatToman(fin.getReceiptUnapplied(r))})`,
                  }))}
                />
                <CustomSelect
                  value={allocInvoiceId}
                  onChange={setAllocInvoiceId}
                  placeholder="انتخاب فاکتور..."
                  options={fin.salesInvoices
                    .filter((i) => (fin.salesInvoiceSettlementMap.get(i.id)?.outstandingToman ?? 0) > 0)
                    .map((i) => ({
                      value: i.id,
                      label: `${i.invoiceNumber} (مانده: ${formatToman(fin.salesInvoiceSettlementMap.get(i.id)?.outstandingToman ?? 0)})`,
                    }))}
                />
                <input
                  type="number"
                  value={allocAmount}
                  onChange={(e) => setAllocAmount(e.target.value)}
                  placeholder="مبلغ تخصیص (تومان)"
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                />
                <Button
                  variant="primary"
                  onClick={() => {
                    const res = fin.allocateReceiptToInvoice(allocReceiptId, allocInvoiceId, Number(allocAmount));
                    if (res.ok) setAllocAmount('');
                  }}
                >
                  ثبت تخصیص
                </Button>
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-5">
            <OceanPanel title="ثبت رسید دریافت جدید از مشتری" subtitle="ثبت هم‌زمان در خزانه و سند حسابداری دوبل (بدهکار بانک / بستانکار دریافتنی)">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.recordCustomerReceipt({
                    financialPartyId: rcpPartyId,
                    treasuryAccountId: rcpTreasuryId,
                    receiptDate: fin.demoClockDate,
                    amountToman: Number(rcpAmount),
                    methodLabel: 'حواله بانکی',
                    referenceCode: rcpRef,
                    allocateToInvoiceId: rcpAllocInvId || null,
                  });
                  if (res.ok) {
                    setRcpAmount('');
                    setRcpRef('');
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">مشتری</label>
                  <CustomSelect
                    value={rcpPartyId}
                    onChange={setRcpPartyId}
                    options={customers.map((c) => ({ value: c.id, label: c.displayName }))}
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">حساب خزانه مقصد</label>
                  <CustomSelect
                    value={rcpTreasuryId}
                    onChange={setRcpTreasuryId}
                    options={fin.treasuryAccounts.map((t) => ({ value: t.id, label: t.name }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">مبلغ (تومان)</label>
                    <input
                      type="number"
                      min={1}
                      value={rcpAmount}
                      onChange={(e) => setRcpAmount(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">شماره پیگیری</label>
                    <input
                      value={rcpRef}
                      onChange={(e) => setRcpRef(e.target.value)}
                      placeholder="مثلاً PAYA-9921"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">
                    تخصیص خودکار به فاکتور باز (اختیاری)
                  </label>
                  <CustomSelect
                    value={rcpAllocInvId}
                    onChange={setRcpAllocInvId}
                    options={[
                      { value: '', label: 'نگهداری به‌عنوان پیش‌دریافت تخصیص‌نیافته' },
                      ...fin.salesInvoices
                        .filter(
                          (i) =>
                            i.financialPartyId === rcpPartyId &&
                            (fin.salesInvoiceSettlementMap.get(i.id)?.outstandingToman ?? 0) > 0
                        )
                        .map((i) => ({
                          value: i.id,
                          label: `${i.invoiceNumber} — مانده ${formatToman(fin.salesInvoiceSettlementMap.get(i.id)?.outstandingToman ?? 0)}`,
                        })),
                    ]}
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" icon={<ArrowDownLeft className="w-4 h-4" />}>
                  ثبت رسید دریافت
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 3: Customers & CRM Linking */}
      {tab === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-4">
            <OceanPanel title="طرف‌حساب‌های مشتری در ماژول مالی">
              <div className="space-y-2.5">
                {customers.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/70"
                  >
                    <div>
                      <div className="font-semibold text-[13px] text-slate-900 dark:text-white">
                        {c.displayName} <span className="font-mono text-[11.5px] text-blue-600">({c.code})</span>
                      </div>
                      <div className="text-[11.5px] text-slate-500">{c.contactReference}</div>
                    </div>
                    {c.externalReferenceType && (
                      <OceanStatusBadge tone="blue" label={`متصل: ${c.externalReferenceType}`} />
                    )}
                  </div>
                ))}
              </div>
            </OceanPanel>

            <OceanPanel
              title="اتصال صریح شرکت‌ها و مخاطبین CRM به طرف‌حساب مالی"
              subtitle="جلوگیری از ایجاد تکراری و حفظ مرز مستقل بین CRM و حسابداری"
            >
              <div className="space-y-2">
                {fin.crmCompanies.map((comp) => {
                  const already = fin.parties.some(
                    (p) => p.externalReferenceType === 'crm_company' && p.externalReferenceId === comp.id
                  );
                  return (
                    <div
                      key={comp.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-[12.5px]"
                    >
                      <span>{comp.name}</span>
                      {already ? (
                        <OceanStatusBadge tone="emerald" label="متصل‌شده" />
                      ) : (
                        <Button
                          variant="subtle"
                          size="sm"
                          icon={<Link2 className="w-3.5 h-3.5" />}
                          onClick={() =>
                            fin.createParty({
                              displayName: comp.name,
                              partyType: 'customer',
                              code: `CRM-${comp.id.slice(-4).toUpperCase()}`,
                              contactReference: comp.industry || 'شرکت متصل از CRM',
                              externalReferenceType: 'crm_company',
                              externalReferenceId: comp.id,
                              sourceLabel: comp.name,
                            })
                          }
                        >
                          اتصال به مالی
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-5">
            <OceanPanel title="تعریف مستقیم مشتری جدید">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.createParty({
                    displayName: custName,
                    partyType: 'customer',
                    code: custCode,
                    contactReference: custPhone || 'مشتری مستقیم مالی',
                    phone: custPhone,
                  });
                  if (res.ok) {
                    setCustName('');
                    setCustCode('');
                    setCustPhone('');
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">نام مشتری</label>
                  <input
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="مثلاً شرکت فناوری افق"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">کد تفصیلی</label>
                    <input
                      value={custCode}
                      onChange={(e) => setCustCode(e.target.value)}
                      placeholder="CUST-105"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">تلفن / مرجع تماس</label>
                    <input
                      value={custPhone}
                      onChange={(e) => setCustPhone(e.target.value)}
                      placeholder="021-..."
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                    />
                  </div>
                </div>
                <Button type="submit" variant="primary" className="w-full" icon={<UserPlus className="w-4 h-4" />}>
                  ثبت طرف حساب مشتری
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 4: Aging */}
      {tab === 'aging' && (
        <OceanPanel
          title="گزارش سنی مطالبات (Receivables Aging)"
          subtitle={`محاسبه‌شده بر اساس تاریخ مبنا: ${toPersianDigits(fin.demoClockDate)}`}
        >
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            {[
              { label: 'جاری (سررسید نرسیده)', val: fin.receivablesAging.currentToman, tone: 'text-emerald-700' },
              { label: '۱ تا ۳۰ روز معوق', val: fin.receivablesAging.bucket1To30Toman, tone: 'text-amber-700' },
              { label: '۳۱ تا ۶۰ روز معوق', val: fin.receivablesAging.bucket31To60Toman, tone: 'text-orange-700' },
              { label: '۶۱ تا ۹۰ روز معوق', val: fin.receivablesAging.bucket61To90Toman, tone: 'text-rose-600' },
              { label: 'بیش از ۹۰ روز معوق', val: fin.receivablesAging.bucketOver90Toman, tone: 'text-rose-700' },
              { label: 'جمع مطالبات باز', val: fin.receivablesAging.totalOutstandingToman, tone: 'text-blue-700' },
            ].map((b) => (
              <div key={b.label} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5">
                <div className="text-[11.5px] text-slate-500">{b.label}</div>
                <div className={`text-[14.5px] font-bold mt-1 tabular-nums ${b.tone}`}>{formatToman(b.val)}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2 text-[12px] text-slate-500">
            <Receipt className="w-4 h-4 text-blue-600" />
            <span>
              تعداد فاکتورهای سررسید گذشته: {toPersianDigits(fin.receivablesAging.overdueCount)} فقره
            </span>
          </div>
        </OceanPanel>
      )}
    </div>
  );
};
