/* ==================== Group F — Income & Expenses (/finance/income-expenses) ==================== */
/* Income Records (double-count guarded), Expense Lifecycle (Approval != Recording != Payment), Campaign Sync & Recurring Rules */

import React, { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FilePlus2,
  Paperclip,
  RefreshCw,
  Repeat,
  XCircle,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Checkbox } from '../../../components/ui/Checkbox';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import {
  OceanField,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanFilterBar } from '../../../shared/ocean-ui/OceanFilterBar';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { FinanceShellHeader, formatToman } from '../components/FinanceShellHeader';
import {
  EXPENSE_STATUS_LABELS,
  INCOME_STATUS_LABELS,
  type RecurringFrequency,
  type RecurringRuleType,
} from '../types';
import { useFinance } from '../useFinance';

type IncExpTab = 'expenses' | 'income' | 'campaign_sync' | 'recurring';

export const FinanceIncomeExpensesPage: React.FC<{ initialTab?: IncExpTab }> = ({
  initialTab = 'expenses',
}) => {
  const fin = useFinance();
  const [tab, setTab] = useState<IncExpTab>(initialTab);
  const [expSearch, setExpSearch] = useState('');
  const [expStatusFilter, setExpStatusFilter] = useState<'all' | 'submitted' | 'approved' | 'recorded' | 'rejected'>('all');
  const [expPaymentFilter, setExpPaymentFilter] = useState<'all' | 'paid' | 'unpaid'>('all');

  const filteredExpenses = fin.expenseRecords.filter((exp) => {
    if (expStatusFilter !== 'all' && exp.status !== expStatusFilter) return false;
    if (expPaymentFilter !== 'all' && exp.paymentStatus !== expPaymentFilter) return false;
    const q = expSearch.trim().toLowerCase();
    if (!q) return true;
    return exp.description.toLowerCase().includes(q);
  });

  const expenseCategories = fin.categories.filter((c) => c.kind === 'expense');
  const incomeCategories = fin.categories.filter((c) => c.kind === 'income');

  // New Expense form
  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [expCatId, setExpCatId] = useState(expenseCategories[0]?.id ?? '');
  const [expCcId, setExpCcId] = useState(fin.costCenters[0]?.id ?? '');
  const [expPrjId, setExpPrjId] = useState('');
  const [expCmpId, setExpCmpId] = useState('');
  const [expReimb, setExpReimb] = useState(false);
  const [expAttach, setExpAttach] = useState('');
  const [settleTreasuryId, setSettleTreasuryId] = useState(fin.treasuryAccounts[0]?.id ?? '');

  // New Income form
  const [incDesc, setIncDesc] = useState('');
  const [incAmt, setIncAmt] = useState('');
  const [incCatId, setIncCatId] = useState(incomeCategories[0]?.id ?? '');
  const [incTreasuryId, setIncTreasuryId] = useState(fin.treasuryAccounts[0]?.id ?? '');
  const [incPrjId, setIncPrjId] = useState('');
  const [incEventId, setIncEventId] = useState('');

  // Recurring rule & Demo Clock
  const [recName, setRecName] = useState('');
  const [recType, setRecType] = useState<RecurringRuleType>('expense');
  const [recFreq, setRecFreq] = useState<RecurringFrequency>('monthly');
  const [recDue, setRecDue] = useState('2026-12-01');
  const [recAmt, setRecAmt] = useState('');
  const [nextClockDate, setNextClockDate] = useState('2026-12-05');

  return (
    <div className="space-y-5">
      <FinanceShellHeader
        activeGroup="income_expenses"
        title="مدیریت درآمدها، هزینه‌ها و قواعد تکرارشونده"
        subtitle="تفکیک دقیق تأیید هزینه، ثبت حسابداری در دفتر کل و تسویه نقدی · جلوگیری از دوباره‌شماری درآمد و کمپین"
      />

      <OceanSegmentedTabs
        activeId={tab}
        onChange={(id) => setTab(id as IncExpTab)}
        tabs={[
          { id: 'expenses', label: 'هزینه‌ها و تأیید/تسویه', count: fin.expenseRecords.length },
          { id: 'income', label: 'درآمدهای عملیاتی', count: fin.incomeRecords.length },
          { id: 'campaign_sync', label: 'همگام‌سازی هزینه‌های کمپین', count: fin.campaignExpenses.length },
          { id: 'recurring', label: 'قواعد تکرارشونده و ساعت دمو', count: fin.recurringRules.length },
        ]}
      />

      {/* TAB 1: Expenses */}
      {tab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 space-y-3">
            <OceanPanel
              title="فهرست هزینه‌ها (تفکیک چرخه تأیید، ثبت سند و پرداخت)"
              subtitle="تأیید هزینه صرفاً مجوز است؛ ثبت حسابداری بدهی ایجاد می‌کند و تسویه نقدی به‌صورت مستقل انجام می‌شود."
              actions={
                <div className="w-56">
                  <CustomSelect
                    size="sm"
                    value={settleTreasuryId}
                    onChange={setSettleTreasuryId}
                    options={fin.treasuryAccounts.map((t) => ({ value: t.id, label: `خزانه تسویه: ${t.name}` }))}
                  />
                </div>
              }
            >
              <div className="space-y-3">
                <OceanFilterBar
                  searchValue={expSearch}
                  onSearchChange={setExpSearch}
                  searchPlaceholder="جستجو در شرح هزینه‌ها..."
                  activeFilterCount={
                    (expStatusFilter !== 'all' ? 1 : 0) + (expPaymentFilter !== 'all' ? 1 : 0)
                  }
                  onResetFilters={() => {
                    setExpSearch('');
                    setExpStatusFilter('all');
                    setExpPaymentFilter('all');
                  }}
                  filterColumns={2}
                >
                  <OceanField label="وضعیت تأیید و ثبت" htmlFor="fin-exp-status">
                    <OceanSelect
                      id="fin-exp-status"
                      value={expStatusFilter}
                      onValueChange={(v) => setExpStatusFilter(v as typeof expStatusFilter)}
                      options={[
                        { value: 'all', label: 'همه وضعیت‌ها' },
                        { value: 'submitted', label: 'در انتظار تأیید' },
                        { value: 'approved', label: 'تأییدشده' },
                        { value: 'recorded', label: 'ثبت‌شده در دفتر کل' },
                        { value: 'rejected', label: 'ردشده' },
                      ]}
                    />
                  </OceanField>
                  <OceanField label="وضعیت تسویه نقدی" htmlFor="fin-exp-payment">
                    <OceanSelect
                      id="fin-exp-payment"
                      value={expPaymentFilter}
                      onValueChange={(v) => setExpPaymentFilter(v as typeof expPaymentFilter)}
                      options={[
                        { value: 'all', label: 'همه وضعیت‌های تسویه' },
                        { value: 'paid', label: 'تسویه‌شده' },
                        { value: 'unpaid', label: 'پرداخت‌نشده' },
                      ]}
                    />
                  </OceanField>
                </OceanFilterBar>

                {filteredExpenses.length === 0 && (
                  <p className="text-center text-[12.5px] text-slate-500 py-6">
                    هزینه‌ای مطابق جستجو و فیلتر انتخاب‌شده یافت نشد.
                  </p>
                )}

                {filteredExpenses.map((exp) => {
                  const cat = fin.categories.find((c) => c.id === exp.categoryId);
                  const cc = fin.costCenters.find((c) => c.id === exp.costCenterId);
                  return (
                    <div
                      key={exp.id}
                      className="rounded-2xl border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="font-semibold text-[13.5px] text-slate-900 dark:text-white">
                            {exp.description}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-slate-500">
                            <span>{toPersianDigits(exp.expenseDate)}</span>
                            <span>· دسته: {cat?.name ?? '—'}</span>
                            {cc && <span>· مرکز هزینه: {cc.code}</span>}
                            {exp.isReimbursement && (
                              <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                                · بازپرداخت کارمند
                              </span>
                            )}
                            {exp.attachments.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-blue-600">
                                <Paperclip className="w-3 h-3" />
                                {exp.attachments[0].fileName}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-left space-y-1">
                          <div className="font-bold text-[14.5px] tabular-nums">
                            {formatToman(exp.amountToman)}
                          </div>
                          <div className="flex items-center justify-end gap-1.5">
                            <OceanStatusBadge
                              tone={
                                exp.status === 'recorded'
                                  ? 'emerald'
                                  : exp.status === 'approved'
                                    ? 'blue'
                                    : exp.status === 'rejected'
                                      ? 'rose'
                                      : 'amber'
                              }
                              label={EXPENSE_STATUS_LABELS[exp.status]}
                            />
                            <OceanStatusBadge
                              tone={exp.paymentStatus === 'paid' ? 'emerald' : 'slate'}
                              label={exp.paymentStatus === 'paid' ? 'تسویه‌شده' : 'پرداخت‌نشده'}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {exp.status === 'submitted' && (
                          <>
                            <Button
                              variant="primary"
                              size="sm"
                              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              onClick={() => fin.transitionExpenseStatus(exp.id, 'approved')}
                            >
                              تأیید هزینه (مرحله ۱)
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              icon={<XCircle className="w-3.5 h-3.5" />}
                              onClick={() => fin.transitionExpenseStatus(exp.id, 'rejected', 'نیاز به مدارک بیشتر')}
                            >
                              رد هزینه
                            </Button>
                          </>
                        )}
                        {exp.status === 'approved' && (
                          <Button
                            variant="primary"
                            size="sm"
                            icon={<FilePlus2 className="w-3.5 h-3.5" />}
                            onClick={() => fin.transitionExpenseStatus(exp.id, 'recorded')}
                          >
                            ثبت حسابداری در دفتر کل (مرحله ۲)
                          </Button>
                        )}
                        {exp.status === 'recorded' && exp.paymentStatus === 'unpaid' && (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<CreditCard className="w-3.5 h-3.5" />}
                            onClick={() => fin.settleExpenseRecord(exp.id, settleTreasuryId)}
                          >
                            تسویه نقدی از خزانه انتخابی (مرحله ۳)
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-4">
            <OceanPanel title="ثبت درخواست هزینه جدید">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.createExpenseRecord({
                    categoryId: expCatId,
                    financialPartyId: null,
                    amountToman: Number(expAmt),
                    expenseDate: fin.demoClockDate,
                    description: expDesc,
                    costCenterId: expCcId || null,
                    projectId: expPrjId || null,
                    campaignId: expCmpId || null,
                    isReimbursement: expReimb,
                    attachmentFileName: expAttach,
                  });
                  if (res.ok) {
                    setExpDesc('');
                    setExpAmt('');
                    setExpAttach('');
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">شرح هزینه</label>
                  <input
                    value={expDesc}
                    onChange={(e) => setExpDesc(e.target.value)}
                    placeholder="مثلاً خرید اشتراک ابزار طراحی"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">مبلغ (تومان)</label>
                    <input
                      type="number"
                      min={1}
                      value={expAmt}
                      onChange={(e) => setExpAmt(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">دسته‌بندی هزینه</label>
                    <CustomSelect
                      value={expCatId}
                      onChange={setExpCatId}
                      options={expenseCategories.map((c) => ({ value: c.id, label: c.name }))}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">مرکز هزینه</label>
                  <CustomSelect
                    value={expCcId}
                    onChange={setExpCcId}
                    options={[
                      { value: '', label: 'بدون مرکز هزینه' },
                      ...fin.costCenters.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })),
                    ]}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <CustomSelect
                    size="sm"
                    value={expPrjId}
                    onChange={setExpPrjId}
                    options={[
                      { value: '', label: 'پروژه (اختیاری)' },
                      ...fin.projects.map((p) => ({ value: p.id, label: p.name })),
                    ]}
                  />
                  <CustomSelect
                    size="sm"
                    value={expCmpId}
                    onChange={setExpCmpId}
                    options={[
                      { value: '', label: 'کمپین (اختیاری)' },
                      ...fin.campaigns.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">مرجع پیوست سند (متادیتا)</label>
                  <input
                    value={expAttach}
                    onChange={(e) => setExpAttach(e.target.value)}
                    placeholder="مثلاً invoice-scan-1405.pdf"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px]"
                  />
                </div>
                <Checkbox
                  checked={expReimb}
                  onChange={setExpReimb}
                  label="بازپرداخت تنخواه / هزینه کارمند (مرتبط با منابع انسانی، خارج از حقوق و دستمزد)"
                />
                <Button type="submit" variant="primary" className="w-full">
                  ثبت و ارسال برای تأیید مالی
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 2: Income Records */}
      {tab === 'income' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7">
            <OceanPanel
              title="درآمدهای عملیاتی مستقیم (خارج از فاکتور فروش)"
              subtitle="برای جلوگیری از دوباره‌شماری، درآمد فاکتورهای فروش صادرشده در بخش دریافتنی‌ها ثبت می‌شود."
            >
              {fin.incomeRecords.length === 0 ? (
                <div className="py-8 text-center text-[13px] text-slate-500">
                  درآمد عملیاتی مستقیمی ثبت نشده است (درآمدهای فاکتوری در دریافتنی‌ها نگهداری می‌شوند).
                </div>
              ) : (
                <div className="space-y-2.5">
                  {fin.incomeRecords.map((inc) => (
                    <div
                      key={inc.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-[13px]">{inc.description}</div>
                        <div className="text-[11.5px] text-slate-500 tabular-nums">
                          {toPersianDigits(inc.incomeDate)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {formatToman(inc.amountToman)}
                        </span>
                        <OceanStatusBadge
                          tone={inc.status === 'confirmed' ? 'emerald' : 'slate'}
                          label={INCOME_STATUS_LABELS[inc.status]}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </OceanPanel>
          </div>
          <div className="lg:col-span-5">
            <OceanPanel title="ثبت درآمد عملیاتی مستقیم">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.createIncomeRecord({
                    categoryId: incCatId,
                    financialPartyId: null,
                    amountToman: Number(incAmt),
                    incomeDate: fin.demoClockDate,
                    description: incDesc,
                    treasuryAccountId: incTreasuryId,
                    relatedProjectId: incPrjId || null,
                    relatedEventId: incEventId || null,
                    confirmImmediately: true,
                  });
                  if (res.ok) {
                    setIncDesc('');
                    setIncAmt('');
                  }
                }}
                className="space-y-3"
              >
                <input
                  value={incDesc}
                  onChange={(e) => setIncDesc(e.target.value)}
                  placeholder="شرح درآمد (مثلاً حمایت مالی رویداد یا کارگاه)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                  required
                />
                <input
                  type="number"
                  min={1}
                  value={incAmt}
                  onChange={(e) => setIncAmt(e.target.value)}
                  placeholder="مبلغ درآمد (تومان)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                  required
                />
                <CustomSelect
                  value={incCatId}
                  onChange={setIncCatId}
                  options={incomeCategories.map((c) => ({ value: c.id, label: c.name }))}
                />
                <CustomSelect
                  value={incTreasuryId}
                  onChange={setIncTreasuryId}
                  options={fin.treasuryAccounts.map((t) => ({ value: t.id, label: t.name }))}
                />
                <div className="grid grid-cols-2 gap-2">
                  <CustomSelect
                    size="sm"
                    value={incPrjId}
                    onChange={setIncPrjId}
                    options={[
                      { value: '', label: 'پروژه (اختیاری)' },
                      ...fin.projects.map((p) => ({ value: p.id, label: p.name })),
                    ]}
                  />
                  <CustomSelect
                    size="sm"
                    value={incEventId}
                    onChange={setIncEventId}
                    options={[
                      { value: '', label: 'رویداد (اختیاری)' },
                      ...fin.events.map((ev) => ({ value: ev.id, label: ev.title })),
                    ]}
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full">
                  ثبت قطعی درآمد و سند حسابداری
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 3: Campaign Expense Sync */}
      {tab === 'campaign_sync' && (
        <OceanPanel
          title="همگام‌سازی صریح هزینه‌های ثبت‌شده در ماژول کمپین‌ها"
          subtitle="هر هزینه کمپین حداکثر یک بار به ماژول مالی منتقل می‌شود تا از دوباره‌شماری جلوگیری شود."
        >
          {fin.campaignExpenses.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-slate-500">
              هزینه کمپینی در این فضای کاری یافت نشد.
            </div>
          ) : (
            <div className="space-y-2.5">
              {fin.campaignExpenses.map((ce) => {
                const synced = fin.expenseRecords.some((e) => e.campaignExpenseSourceId === ce.id);
                const cmp = fin.campaigns.find((c) => c.id === ce.campaignId);
                return (
                  <div
                    key={ce.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700"
                  >
                    <div>
                      <div className="font-semibold text-[13px]">{ce.description || ce.category}</div>
                      <div className="text-[11.5px] text-slate-500">
                        کمپین: {cmp?.name ?? ce.campaignId} · مبلغ: {formatToman(ce.amountToman)}
                      </div>
                    </div>
                    {synced ? (
                      <OceanStatusBadge tone="emerald" label="منتقل‌شده به مالی" />
                    ) : (
                      <Button
                        variant="subtle"
                        size="sm"
                        icon={<RefreshCw className="w-3.5 h-3.5" />}
                        onClick={() => fin.syncCampaignExpenseToFinance(ce.id)}
                      >
                        انتقال به هزینه‌های مالی
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </OceanPanel>
      )}

      {/* TAB 4: Recurring Rules & Demo Clock */}
      {tab === 'recurring' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-4">
            <OceanPanel
              title="ساعت دمو و اجرای قطعی (Idempotent) قواعد تکرارشونده"
              subtitle="تغییر تاریخ دمو تنها رخدادهای سررسیدشده‌ای را تولید می‌کند که قبلاً ایجاد نشده‌اند."
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[12.5px] text-slate-600 dark:text-slate-300">
                  تاریخ فعلی: <strong className="font-mono">{fin.demoClockDate}</strong>
                </span>
                <input
                  value={nextClockDate}
                  onChange={(e) => setNextClockDate(e.target.value)}
                  className="h-9 w-36 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                />
                <Button
                  variant="primary"
                  size="sm"
                  icon={<CalendarClock className="w-4 h-4" />}
                  onClick={() => fin.advanceDemoClockAndEvaluateRecurring(nextClockDate)}
                >
                  به‌روزرسانی ساعت دمو و تولید رخدادهای سررسید
                </Button>
              </div>
            </OceanPanel>

            <OceanPanel title="قواعد مالی تکرارشونده فعال">
              <div className="space-y-2.5">
                {fin.recurringRules.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-[13px]">{r.name}</div>
                      <div className="text-[11.5px] text-slate-500">
                        دوره: {r.frequency} · سررسید بعدی: {toPersianDigits(r.nextDueAt)} · تولیدشده: {toPersianDigits(r.generatedOccurrenceKeys.length)} بار
                      </div>
                    </div>
                    <div className="font-bold tabular-nums">{formatToman(r.sourceTemplate.amountToman)}</div>
                  </div>
                ))}
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-5">
            <OceanPanel title="تعریف قاعده تکرارشونده جدید">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.createRecurringRule({
                    name: recName,
                    ruleType: recType,
                    frequency: recFreq,
                    nextDueAt: recDue,
                    amountToman: Number(recAmt),
                    categoryId: expenseCategories[0]?.id ?? null,
                    costCenterId: fin.costCenters[0]?.id ?? null,
                  });
                  if (res.ok) {
                    setRecName('');
                    setRecAmt('');
                  }
                }}
                className="space-y-3"
              >
                <input
                  value={recName}
                  onChange={(e) => setRecName(e.target.value)}
                  placeholder="عنوان قاعده (مثلاً اشتراک ماهانه سرور ابری)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                  required
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <CustomSelect
                    value={recType}
                    onChange={(v) => setRecType(v as RecurringRuleType)}
                    options={[
                      { value: 'expense', label: 'هزینه تکرارشونده' },
                      { value: 'income', label: 'درآمد تکرارشونده' },
                    ]}
                  />
                  <CustomSelect
                    value={recFreq}
                    onChange={(v) => setRecFreq(v as RecurringFrequency)}
                    options={[
                      { value: 'weekly', label: 'هفتگی' },
                      { value: 'monthly', label: 'ماهانه' },
                      { value: 'quarterly', label: 'فصلی' },
                      { value: 'yearly', label: 'سالانه' },
                    ]}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    value={recDue}
                    onChange={(e) => setRecDue(e.target.value)}
                    placeholder="2026-12-01"
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                    required
                  />
                  <input
                    type="number"
                    min={1}
                    value={recAmt}
                    onChange={(e) => setRecAmt(e.target.value)}
                    placeholder="مبلغ (تومان)"
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                    required
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" icon={<Repeat className="w-4 h-4" />}>
                  ثبت قاعده تکرارشونده
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}
    </div>
  );
};
