/* ==================== Group B — Accounting (/finance/accounting) ==================== */
/* Chart of Accounts, Journal Entries, General Ledger, Trial Balance, Opening Balances & Periods */

import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  FolderTree,
  Lock,
  Plus,
  RotateCcw,
  Scale,
  Unlock,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { ToggleSwitch } from '../../../components/ui/ToggleSwitch';
import {
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { FinanceShellHeader, formatToman } from '../components/FinanceShellHeader';
import {
  ACCOUNTING_PERIOD_STATUS_LABELS,
  FINANCE_ACCOUNT_TYPE_LABELS,
  JOURNAL_STATUS_LABELS,
  type FinanceAccountType,
} from '../types';
import { useFinance } from '../useFinance';

type AccountingTab = 'coa' | 'journals' | 'ledger' | 'trial_balance' | 'periods';

export const FinanceAccountingPage: React.FC = () => {
  const navigate = useNavigate();
  const fin = useFinance();

  const [tab, setTab] = useState<AccountingTab>('coa');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    fin.accounts.find((a) => a.postingAllowed)?.id ?? ''
  );

  // New account inline form
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<FinanceAccountType>('expense');
  const [newParentId, setNewParentId] = useState<string>('');
  const [newPostingAllowed, setNewPostingAllowed] = useState(true);

  // Journal reversal inline state
  const [reversingId, setReversingId] = useState<string | null>(null);
  const [reversalReason, setReversalReason] = useState('');

  // Reopen period inline state
  const [reopeningPeriodId, setReopeningPeriodId] = useState<string | null>(null);
  const [reopenReason, setReopenReason] = useState('');

  // New period form
  const [periodName, setPeriodName] = useState('');
  const [periodStart, setPeriodStart] = useState('2027-01-01');
  const [periodEnd, setPeriodEnd] = useState('2027-03-31');

  const balanceByAccountId = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of fin.trialBalance.rows) {
      map.set(r.account.id, r.netNormalBalanceToman);
    }
    return map;
  }, [fin.trialBalance.rows]);

  const ledgerRows = useMemo(
    () => (selectedAccountId ? fin.getAccountLedger(selectedAccountId) : []),
    [fin, selectedAccountId]
  );

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const res = fin.createAccount({
      code: newCode,
      name: newName,
      accountType: newType,
      parentAccountId: newParentId || null,
      postingAllowed: newPostingAllowed,
    });
    if (res.ok) {
      setNewCode('');
      setNewName('');
    }
  };

  return (
    <div className="space-y-5">
      <FinanceShellHeader
        activeGroup="accounting"
        title="حسابداری دوبل، کدینگ حساب‌ها و دفاتر قانونی"
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/finance/journals/new')}
          >
            سند حسابداری جدید (ویرایشگر تمام‌صفحه)
          </Button>
        }
      />

      <OceanSegmentedTabs
        activeId={tab}
        onChange={(id) => setTab(id as AccountingTab)}
        tabs={[
          { id: 'coa', label: 'کدینگ حساب‌ها (CoA)', count: fin.accounts.length },
          { id: 'journals', label: 'دفتر روزنامه و اسناد', count: fin.journals.length },
          { id: 'ledger', label: 'دفتر کل (گردش حساب)' },
          { id: 'trial_balance', label: 'تراز آزمایشی' },
          { id: 'periods', label: 'دوره‌های حسابداری', count: fin.periods.length },
        ]}
      />

      {/* TAB 1: Chart of Accounts */}
      {tab === 'coa' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8">
            <OceanPanel
              title="ساختار درختی کدینگ حساب‌ها"
              subtitle="ثبت سند صرفاً روی حساب‌های فعال با مجوز ثبت (Posting Enabled) مجاز است."
            >
              <div className="overflow-x-auto">
                <table className="w-full text-[12.5px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 text-right">
                      <th className="py-2 px-2">کد</th>
                      <th className="py-2 px-2">عنوان حساب</th>
                      <th className="py-2 px-2">نوع</th>
                      <th className="py-2 px-2">ماهیت</th>
                      <th className="py-2 px-2">مانده قطعی</th>
                      <th className="py-2 px-2">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {fin.accounts.map((acc) => {
                      const bal = balanceByAccountId.get(acc.id) ?? 0;
                      const isGroup = !acc.postingAllowed;
                      return (
                        <tr
                          key={acc.id}
                          className={
                            isGroup
                              ? 'bg-slate-50/90 dark:bg-slate-800/50 font-semibold'
                              : 'hover:bg-blue-50/40 dark:hover:bg-slate-800/30'
                          }
                        >
                          <td className="py-2.5 px-2 font-mono text-blue-700 dark:text-blue-400">
                            {acc.code}
                          </td>
                          <td className="py-2.5 px-2 text-slate-800 dark:text-slate-100">
                            <span className={acc.parentAccountId ? 'pr-3' : ''}>{acc.name}</span>
                            {isGroup && (
                              <span className="mr-2 text-[10.5px] text-slate-500 font-normal">
                                (حساب کل / غیرقابل‌ثبت)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">
                            {FINANCE_ACCOUNT_TYPE_LABELS[acc.accountType]}
                          </td>
                          <td className="py-2.5 px-2 text-slate-500">
                            {acc.normalBalance === 'debit' ? 'بدهکار' : 'بستانکار'}
                          </td>
                          <td className="py-2.5 px-2 font-medium tabular-nums">
                            {isGroup ? '—' : formatToman(bal)}
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="flex items-center gap-1.5">
                              {acc.postingAllowed && (
                                <Button
                                  variant="subtle"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedAccountId(acc.id);
                                    setTab('ledger');
                                  }}
                                >
                                  گردش حساب
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => fin.toggleAccountStatus(acc.id)}
                              >
                                {acc.status === 'active' ? 'غیرفعال' : 'فعال'}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-4">
            <OceanPanel
              title="افزودن حساب جدید به کدینگ"
              subtitle="کنترل یکتایی کد و جلوگیری از حلقه سلسله‌مراتبی"
            >
              <form onSubmit={handleCreateAccount} className="space-y-3">
                <div>
                  <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    کد حساب (یکتا در فضای کاری)
                  </label>
                  <input
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="مثلاً 5501"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    نام حساب
                  </label>
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="مثلاً هزینه خدمات ابری و سرور"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    طبقه حساب
                  </label>
                  <CustomSelect
                    value={newType}
                    onChange={(v) => setNewType(v as FinanceAccountType)}
                    options={(Object.keys(FINANCE_ACCOUNT_TYPE_LABELS) as FinanceAccountType[]).map((k) => ({
                      value: k,
                      label: FINANCE_ACCOUNT_TYPE_LABELS[k],
                    }))}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    حساب والد (اختیاری)
                  </label>
                  <CustomSelect
                    value={newParentId}
                    onChange={setNewParentId}
                    options={[
                      { value: '', label: 'بدون والد (سطح اول)' },
                      ...fin.accounts.map((a) => ({ value: a.id, label: `${a.code} — ${a.name}` })),
                    ]}
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[12.5px] text-slate-700 dark:text-slate-200">
                    مجاز برای ثبت ردیف سند (Posting Allowed)
                  </span>
                  <ToggleSwitch
                    checked={newPostingAllowed}
                    onChange={setNewPostingAllowed}
                    ariaLabel="مجاز برای ثبت سند"
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" icon={<FolderTree className="w-4 h-4" />}>
                  ثبت حساب جدید
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 2: Journals */}
      {tab === 'journals' && (
        <OceanPanel
          title="دفتر روزنامه و اسناد حسابداری"
          subtitle="اسناد ثبت قطعی‌شده غیرقابل‌ویرایش هستند و صرفاً از طریق سند برگشتی (Reversal) اصلاح می‌شوند."
        >
          <div className="space-y-3">
            {fin.journals.map((j) => {
              const lines = fin.journalLines.filter((l) => l.journalEntryId === j.id);
              const debit = lines.reduce((s, l) => s + l.debitToman, 0);
              const credit = lines.reduce((s, l) => s + l.creditToman, 0);
              return (
                <div
                  key={j.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-3 bg-white/80 dark:bg-slate-900/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono font-bold text-blue-700 dark:text-blue-400 text-[13.5px]">
                        {j.journalNumber}
                      </span>
                      <OceanStatusBadge
                        tone={
                          j.status === 'posted'
                            ? 'emerald'
                            : j.status === 'reversed'
                              ? 'amber'
                              : 'slate'
                        }
                        label={JOURNAL_STATUS_LABELS[j.status]}
                      />
                      <span className="text-[12px] text-slate-500 tabular-nums">
                        {toPersianDigits(j.entryDate)}
                      </span>
                      <span className="text-[13px] font-medium text-slate-800 dark:text-slate-100">
                        {j.description}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {j.status === 'draft' && (
                        <>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => navigate(`/finance/journals/${j.id}/edit`)}
                          >
                            ویرایش پیش‌نویس
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            onClick={() => fin.postDraftJournal(j.id)}
                          >
                            ثبت قطعی (Post)
                          </Button>
                        </>
                      )}
                      {j.status === 'posted' && !j.reversedByEntryId && (
                        <Button
                          variant="danger"
                          size="sm"
                          icon={<RotateCcw className="w-3.5 h-3.5" />}
                          onClick={() => {
                            setReversingId(reversingId === j.id ? null : j.id);
                            setReversalReason('');
                          }}
                        >
                          ثبت سند برگشتی
                        </Button>
                      )}
                    </div>
                  </div>

                  {reversingId === j.id && (
                    <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
                      <input
                        value={reversalReason}
                        onChange={(e) => setReversalReason(e.target.value)}
                        placeholder="دلیل ممیزی برگشت سند را وارد کنید..."
                        className="flex-1 min-w-[220px] h-9 px-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-[var(--tadbir-glass-surface)] text-[12.5px]"
                      />
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          const res = fin.reverseJournalEntry(j.id, reversalReason);
                          if (res.ok) {
                            setReversingId(null);
                            setReversalReason('');
                          }
                        }}
                      >
                        تأیید و صدور سند معکوس
                      </Button>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-[12px]">
                      <thead>
                        <tr className="text-slate-500 border-b border-slate-200/70 dark:border-slate-700/60 text-right">
                          <th className="py-1.5 px-2">حساب</th>
                          <th className="py-1.5 px-2">شرح ردیف</th>
                          <th className="py-1.5 px-2">بدهکار</th>
                          <th className="py-1.5 px-2">بستانکار</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                        {lines.map((l) => {
                          const acc = fin.accounts.find((a) => a.id === l.accountId);
                          return (
                            <tr key={l.id}>
                              <td className="py-1.5 px-2 font-medium text-slate-800 dark:text-slate-200">
                                <span className="font-mono text-blue-700 dark:text-blue-400 ml-1.5">
                                  {acc?.code ?? '—'}
                                </span>
                                {acc?.name ?? l.accountId}
                              </td>
                              <td className="py-1.5 px-2 text-slate-600 dark:text-slate-300">
                                {l.description}
                              </td>
                              <td className="py-1.5 px-2 tabular-nums font-medium">
                                {l.debitToman > 0 ? formatToman(l.debitToman) : '—'}
                              </td>
                              <td className="py-1.5 px-2 tabular-nums font-medium">
                                {l.creditToman > 0 ? formatToman(l.creditToman) : '—'}
                              </td>
                            </tr>
                          );
                        })}
                        <tr className="bg-slate-50/90 dark:bg-slate-800/40 font-bold">
                          <td colSpan={2} className="py-1.5 px-2 text-slate-700 dark:text-slate-200">
                            جمع سند ({debit === credit ? 'تراز کامل' : 'نامتوازن!'})
                          </td>
                          <td className="py-1.5 px-2 tabular-nums">{formatToman(debit)}</td>
                          <td className="py-1.5 px-2 tabular-nums">{formatToman(credit)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>
      )}

      {/* TAB 3: General Ledger */}
      {tab === 'ledger' && (
        <OceanPanel
          title="دفتر کل و گردش حساب (General Ledger)"
          subtitle="مانده تجمعی صرفاً از اسناد ثبت قطعی‌شده و برگشتی استخراج می‌شود."
        >
          <div className="max-w-md mb-4">
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              انتخاب حساب برای مشاهده گردش
            </label>
            <CustomSelect
              value={selectedAccountId}
              onChange={setSelectedAccountId}
              options={fin.accounts
                .filter((a) => a.postingAllowed)
                .map((a) => ({ value: a.id, label: `${a.code} — ${a.name}` }))}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 text-right">
                  <th className="py-2 px-2">تاریخ</th>
                  <th className="py-2 px-2">شماره سند</th>
                  <th className="py-2 px-2">شرح</th>
                  <th className="py-2 px-2">بدهکار</th>
                  <th className="py-2 px-2">بستانکار</th>
                  <th className="py-2 px-2">مانده جاری</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {ledgerRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      برای این حساب تاکنون گردش ثبت قطعی‌شده‌ای وجود ندارد.
                    </td>
                  </tr>
                ) : (
                  ledgerRows.map((row) => (
                    <tr key={row.lineId}>
                      <td className="py-2.5 px-2 tabular-nums">{toPersianDigits(row.entryDate)}</td>
                      <td className="py-2.5 px-2 font-mono font-semibold text-blue-700 dark:text-blue-400">
                        {row.journalNumber}
                      </td>
                      <td className="py-2.5 px-2 text-slate-800 dark:text-slate-100">{row.description}</td>
                      <td className="py-2.5 px-2 tabular-nums">
                        {row.debitToman > 0 ? formatToman(row.debitToman) : '—'}
                      </td>
                      <td className="py-2.5 px-2 tabular-nums">
                        {row.creditToman > 0 ? formatToman(row.creditToman) : '—'}
                      </td>
                      <td className="py-2.5 px-2 font-bold tabular-nums">
                        {formatToman(row.runningBalanceToman)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </OceanPanel>
      )}

      {/* TAB 4: Trial Balance */}
      {tab === 'trial_balance' && (
        <OceanPanel
          title="تراز آزمایشی (Trial Balance)"
          subtitle={
            fin.trialBalance.isBalanced
              ? 'تراز کامل بین مجموع گردش‌ها و مانده‌های بدهکار و بستانکار برقرار است.'
              : 'هشدار: عدم توازن در تراز آزمایشی!'
          }
          actions={
            <OceanStatusBadge
              tone={fin.trialBalance.isBalanced ? 'emerald' : 'rose'}
              label={fin.trialBalance.isBalanced ? 'تراز متوازن' : 'نامتوازن'}
            />
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 text-right">
                  <th className="py-2 px-2">کد</th>
                  <th className="py-2 px-2">نام حساب</th>
                  <th className="py-2 px-2">جمع بدهکار</th>
                  <th className="py-2 px-2">جمع بستانکار</th>
                  <th className="py-2 px-2">مانده بدهکار</th>
                  <th className="py-2 px-2">مانده بستانکار</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {fin.trialBalance.rows
                  .filter((r) => r.totalDebitToman > 0 || r.totalCreditToman > 0)
                  .map((r) => (
                    <tr key={r.account.id}>
                      <td className="py-2 px-2 font-mono text-blue-700 dark:text-blue-400">
                        {r.account.code}
                      </td>
                      <td className="py-2 px-2 font-medium text-slate-800 dark:text-slate-100">
                        {r.account.name}
                      </td>
                      <td className="py-2 px-2 tabular-nums">{formatToman(r.totalDebitToman)}</td>
                      <td className="py-2 px-2 tabular-nums">{formatToman(r.totalCreditToman)}</td>
                      <td className="py-2 px-2 tabular-nums font-semibold">
                        {r.closingDebitToman > 0 ? formatToman(r.closingDebitToman) : '—'}
                      </td>
                      <td className="py-2 px-2 tabular-nums font-semibold">
                        {r.closingCreditToman > 0 ? formatToman(r.closingCreditToman) : '—'}
                      </td>
                    </tr>
                  ))}
                <tr className="bg-blue-50/70 dark:bg-blue-950/30 font-bold text-slate-900 dark:text-white">
                  <td colSpan={2} className="py-2.5 px-2 flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-blue-600" />
                    جمع کل تراز آزمایشی
                  </td>
                  <td className="py-2.5 px-2 tabular-nums">{formatToman(fin.trialBalance.totalDebitToman)}</td>
                  <td className="py-2.5 px-2 tabular-nums">{formatToman(fin.trialBalance.totalCreditToman)}</td>
                  <td className="py-2.5 px-2 tabular-nums">
                    {formatToman(fin.trialBalance.totalClosingDebitToman)}
                  </td>
                  <td className="py-2.5 px-2 tabular-nums">
                    {formatToman(fin.trialBalance.totalClosingCreditToman)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </OceanPanel>
      )}

      {/* TAB 5: Accounting Periods */}
      {tab === 'periods' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8">
            <OceanPanel
              title="مدیریت دوره‌های حسابداری و کنترل بستن دوره"
              subtitle="ثبت سند در دوره‌های بسته‌شده مسدود می‌شود و بازگشایی دوره نیازمند ثبت دلیل ممیزی است."
            >
              <div className="space-y-3">
                {fin.periods.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white text-[13.5px]">
                          {p.name}
                        </div>
                        <div className="text-[12px] text-slate-500 tabular-nums">
                          بازه: {toPersianDigits(p.startsAt)} تا {toPersianDigits(p.endsAt)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <OceanStatusBadge
                          tone={p.status === 'open' ? 'emerald' : 'slate'}
                          label={ACCOUNTING_PERIOD_STATUS_LABELS[p.status]}
                        />
                        {p.status === 'open' ? (
                          <Button
                            variant="danger"
                            size="sm"
                            icon={<Lock className="w-3.5 h-3.5" />}
                            onClick={() => fin.closePeriod(p.id)}
                          >
                            بستن دوره
                          </Button>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<Unlock className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setReopeningPeriodId(reopeningPeriodId === p.id ? null : p.id);
                              setReopenReason('');
                            }}
                          >
                            بازگشایی با ممیزی
                          </Button>
                        )}
                      </div>
                    </div>
                    {reopeningPeriodId === p.id && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                        <input
                          value={reopenReason}
                          onChange={(e) => setReopenReason(e.target.value)}
                          placeholder="دلیل رسمی بازگشایی دوره بسته‌شده..."
                          className="flex-1 min-w-[200px] h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px]"
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            const res = fin.reopenPeriod(p.id, reopenReason);
                            if (res.ok) setReopeningPeriodId(null);
                          }}
                        >
                          ثبت بازگشایی
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </OceanPanel>
          </div>
          <div className="lg:col-span-4">
            <OceanPanel title="تعریف دوره حسابداری جدید" subtitle="کنترل خودکار عدم هم‌پوشانی تاریخ‌ها">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fyId = fin.fiscalYears[0]?.id ?? 'fy-default';
                  const res = fin.createPeriod({
                    fiscalYearId: fyId,
                    name: periodName,
                    startsAt: periodStart,
                    endsAt: periodEnd,
                  });
                  if (res.ok) setPeriodName('');
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    نام دوره
                  </label>
                  <input
                    value={periodName}
                    onChange={(e) => setPeriodName(e.target.value)}
                    placeholder="مثلاً فصل اول ۱۴۰۶"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      شروع (YYYY-MM-DD)
                    </label>
                    <input
                      value={periodStart}
                      onChange={(e) => setPeriodStart(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      پایان (YYYY-MM-DD)
                    </label>
                    <input
                      value={periodEnd}
                      onChange={(e) => setPeriodEnd(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                      required
                    />
                  </div>
                </div>
                <Button type="submit" variant="primary" className="w-full" icon={<BookOpen className="w-4 h-4" />}>
                  ایجاد دوره جدید
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}
    </div>
  );
};
