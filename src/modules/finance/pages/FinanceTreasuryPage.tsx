/* ==================== Group E — Treasury & Banking (/finance/treasury) ==================== */
/* Cash & Bank Accounts, Treasury Transactions, Internal Transfers, Manual Bank Reconciliation & Preserved Legacy Records */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  CheckCircle2,
  Landmark,
  Plus,
  ShieldCheck,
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
import { evaluateReconciliationExceptions } from '../engine';
import {
  CASH_FLOW_CLASS_LABELS,
  TREASURY_ACCOUNT_TYPE_LABELS,
  type TreasuryAccountType,
} from '../types';
import { useFinance } from '../useFinance';

type TreasuryTab = 'accounts' | 'transactions' | 'transfers' | 'reconciliation' | 'legacy';

export const FinanceTreasuryPage: React.FC<{ initialTab?: TreasuryTab }> = ({
  initialTab = 'accounts',
}) => {
  const navigate = useNavigate();
  const fin = useFinance();
  const [tab, setTab] = useState<TreasuryTab>(initialTab);

  // New treasury account
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<TreasuryAccountType>('bank');
  const [bankName, setBankName] = useState('');
  const [accRef, setAccRef] = useState('');

  // Internal transfer
  const [srcAccId, setSrcAccId] = useState(fin.treasuryAccounts[0]?.id ?? '');
  const [dstAccId, setDstAccId] = useState(fin.treasuryAccounts[1]?.id ?? fin.treasuryAccounts[0]?.id ?? '');
  const [trfAmt, setTrfAmt] = useState('');
  const [trfDesc, setTrfDesc] = useState('');
  const [trfRef, setTrfRef] = useState('');

  // Reconciliation session & statement row
  const [recAccId, setRecAccId] = useState(fin.treasuryAccounts[0]?.id ?? '');
  const [recTitle, setRecTitle] = useState('');
  const [recStmtBal, setRecStmtBal] = useState('');
  const [activeRecId, setActiveRecId] = useState(fin.reconciliations[0]?.id ?? '');
  const [rowDesc, setRowDesc] = useState('');
  const [rowRef, setRowRef] = useState('');
  const [rowAmt, setRowAmt] = useState('');

  const activeSession = fin.reconciliations.find((r) => r.id === activeRecId) ?? fin.reconciliations[0];
  const liveExceptions = activeSession
    ? evaluateReconciliationExceptions({
        session: activeSession,
        bookTransactions: fin.treasuryTransactions,
      })
    : [];

  return (
    <div className="space-y-5">
      <FinanceShellHeader
        activeGroup="treasury"
        title="خزانه‌داری، حساب‌های بانکی و مغایرت‌گیری"
        subtitle="پشتیبانی از صندوق، بانک و کارت‌خوان با شناسه‌های نمایشی غیرحساس (بدون ادعای اتصال واقعی بانکی)"
      />

      <OceanSegmentedTabs
        activeId={tab}
        onChange={(id) => setTab(id as TreasuryTab)}
        tabs={[
          { id: 'accounts', label: 'حساب‌های نقد و بانک', count: fin.treasuryAccounts.length },
          { id: 'transactions', label: 'گردش‌های خزانه', count: fin.treasuryTransactions.length },
          { id: 'transfers', label: 'انتقال بین حساب‌ها', count: fin.treasuryTransfers.length },
          { id: 'reconciliation', label: 'مغایرت‌گیری بانکی دستی', count: fin.reconciliations.length },
          { id: 'legacy', label: 'سوابق تاریخی تک‌طرفه', count: fin.legacyOperationalRecords.length },
        ]}
      />

      {/* TAB 1: Accounts */}
      {tab === 'accounts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {fin.treasuryAccounts.map((acc) => {
              const bal = fin.treasuryBalanceMap.get(acc.id) ?? 0;
              const ledgerAcc = fin.accounts.find((a) => a.id === acc.relatedLedgerAccountId);
              return (
                <div
                  key={acc.id}
                  className="woodsy-card p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[14px] text-slate-900 dark:text-white">
                        {acc.name}
                      </span>
                      <OceanStatusBadge
                        tone={acc.status === 'active' ? 'emerald' : 'slate'}
                        label={TREASURY_ACCOUNT_TYPE_LABELS[acc.accountType]}
                      />
                    </div>
                    <div className="text-[11.5px] text-slate-500">
                      {acc.bankDisplayName} · شناسه نمایشی: <span className="font-mono">{acc.fictionalAccountRef}</span>
                    </div>
                    <div className="text-[11.5px] text-blue-700 dark:text-blue-400">
                      حساب دفتر کل متصل: {ledgerAcc ? `${ledgerAcc.code} — ${ledgerAcc.name}` : acc.relatedLedgerAccountId}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-slate-500">مانده خزانه</div>
                      <div className="text-[15.5px] font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatToman(bal)}
                      </div>
                    </div>
                    <Button
                      variant="subtle"
                      size="sm"
                      onClick={() => navigate(`/finance/accounts/${acc.id}`)}
                    >
                      جزئیات و گردش
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4">
            <OceanPanel title="تعریف حساب نقد/بانک جدید" subtitle="اتصال خودکار به کدینگ دارایی‌های نقدی">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.createTreasuryAccount({
                    name: accName,
                    accountType: accType,
                    bankDisplayName: bankName,
                    fictionalAccountRef: accRef,
                  });
                  if (res.ok) {
                    setAccName('');
                    setBankName('');
                    setAccRef('');
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">نام حساب</label>
                  <input
                    value={accName}
                    onChange={(e) => setAccName(e.target.value)}
                    placeholder="مثلاً بانک ملت — حساب تنخواه"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">نوع حساب خزانه</label>
                  <CustomSelect
                    value={accType}
                    onChange={(v) => setAccType(v as TreasuryAccountType)}
                    options={[
                      { value: 'bank', label: 'حساب بانکی' },
                      { value: 'cash', label: 'صندوق نقدی' },
                      { value: 'pos', label: 'حساب کارت‌خوان (POS)' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">نام بانک / مرجع نمایشی</label>
                  <input
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="نام نمایشی غیرواقعی"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">کد ارجاع دمو (غیرحساس)</label>
                  <input
                    value={accRef}
                    onChange={(e) => setAccRef(e.target.value)}
                    placeholder="DEMO-ACC-02"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" icon={<Landmark className="w-4 h-4" />}>
                  ایجاد حساب خزانه
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 2: Treasury Transactions */}
      {tab === 'transactions' && (
        <OceanPanel title="دفتر گردش‌های نقد و بانک فضای کاری">
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 text-right">
                  <th className="py-2 px-2">تاریخ</th>
                  <th className="py-2 px-2">حساب خزانه</th>
                  <th className="py-2 px-2">نوع</th>
                  <th className="py-2 px-2">شرح</th>
                  <th className="py-2 px-2">طبقه‌بندی جریان نقد</th>
                  <th className="py-2 px-2">مبلغ</th>
                  <th className="py-2 px-2">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {fin.treasuryTransactions.map((tx) => {
                  const acc = fin.treasuryAccounts.find((a) => a.id === tx.treasuryAccountId);
                  const isIn = tx.transactionType === 'inflow' || tx.transactionType === 'transfer_in';
                  return (
                    <tr key={tx.id}>
                      <td className="py-2.5 px-2 tabular-nums">{toPersianDigits(tx.transactionDate)}</td>
                      <td className="py-2.5 px-2 font-medium">{acc?.name ?? '—'}</td>
                      <td className="py-2.5 px-2">
                        <OceanStatusBadge
                          tone={
                            tx.transactionType === 'transfer_in' || tx.transactionType === 'transfer_out'
                              ? 'blue'
                              : isIn
                                ? 'emerald'
                                : 'rose'
                          }
                          label={
                            tx.transactionType === 'inflow'
                              ? 'ورودی نقد'
                              : tx.transactionType === 'outflow'
                                ? 'خروجی نقد'
                                : tx.transactionType === 'transfer_in'
                                  ? 'انتقال داخلی (ورود)'
                                  : 'انتقال داخلی (خروج)'
                          }
                        />
                      </td>
                      <td className="py-2.5 px-2">{tx.description}</td>
                      <td className="py-2.5 px-2 text-slate-500">
                        {tx.transactionType.startsWith('transfer')
                          ? 'انتقال داخلی (حذف از خالص جریان نقد)'
                          : CASH_FLOW_CLASS_LABELS[tx.cashFlowClass]}
                      </td>
                      <td className={`py-2.5 px-2 font-bold tabular-nums ${isIn ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {isIn ? '+' : '−'} {formatToman(tx.amountToman)}
                      </td>
                      <td className="py-2.5 px-2">
                        <OceanStatusBadge
                          tone={tx.status === 'reconciled' ? 'emerald' : 'slate'}
                          label={tx.status === 'reconciled' ? 'تطبیق‌شده' : 'تأییدشده'}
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

      {/* TAB 3: Internal Transfers */}
      {tab === 'transfers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7">
            <OceanPanel
              title="تاریخچه انتقال‌های داخلی بین حساب‌های خزانه"
              subtitle="انتقال داخلی هرگز به‌عنوان درآمد یا هزینه در سود و زیان شناسایی نمی‌شود و خالص جریان نقد را تورم نمی‌دهد."
            >
              {fin.treasuryTransfers.length === 0 ? (
                <div className="py-8 text-center text-[13px] text-slate-500">
                  هنوز انتقال داخلی ثبت نشده است.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {fin.treasuryTransfers.map((trf) => {
                    const src = fin.treasuryAccounts.find((a) => a.id === trf.sourceTreasuryAccountId);
                    const dst = fin.treasuryAccounts.find((a) => a.id === trf.destinationTreasuryAccountId);
                    return (
                      <div
                        key={trf.id}
                        className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-mono font-bold text-blue-700 dark:text-blue-400">
                            {trf.transferNumber} — <span className="font-sans text-slate-800 dark:text-slate-100">{src?.name} ← {dst?.name}</span>
                          </div>
                          <div className="text-[12px] text-slate-500">
                            {toPersianDigits(trf.transferDate)} · {trf.description}
                          </div>
                        </div>
                        <div className="font-bold text-[14px] tabular-nums">{formatToman(trf.amountToman)}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </OceanPanel>
          </div>
          <div className="lg:col-span-5">
            <OceanPanel title="ثبت انتقال داخلی جدید (Idempotent)">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.executeTreasuryTransfer({
                    sourceTreasuryAccountId: srcAccId,
                    destinationTreasuryAccountId: dstAccId,
                    amountToman: Number(trfAmt),
                    transferDate: fin.demoClockDate,
                    description: trfDesc,
                    referenceCode: trfRef,
                  });
                  if (res.ok) {
                    setTrfAmt('');
                    setTrfDesc('');
                    setTrfRef('');
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">حساب مبدأ</label>
                  <CustomSelect
                    value={srcAccId}
                    onChange={setSrcAccId}
                    options={fin.treasuryAccounts.map((t) => ({
                      value: t.id,
                      label: `${t.name} (${formatToman(fin.treasuryBalanceMap.get(t.id) ?? 0)})`,
                    }))}
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">حساب مقصد</label>
                  <CustomSelect
                    value={dstAccId}
                    onChange={setDstAccId}
                    options={fin.treasuryAccounts.map((t) => ({ value: t.id, label: t.name }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">مبلغ انتقال (تومان)</label>
                    <input
                      type="number"
                      min={1}
                      value={trfAmt}
                      onChange={(e) => setTrfAmt(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">کد مرجع یکتا</label>
                    <input
                      value={trfRef}
                      onChange={(e) => setTrfRef(e.target.value)}
                      placeholder="TRF-REF-01"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] text-slate-600 dark:text-slate-300 mb-1">شرح انتقال</label>
                  <input
                    value={trfDesc}
                    onChange={(e) => setTrfDesc(e.target.value)}
                    placeholder="شارژ صندوق نقدی از حساب بانکی"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" icon={<ArrowLeftRight className="w-4 h-4" />}>
                  اجرای انتقال داخلی و ثبت سند تراز
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 4: Bank Reconciliation */}
      {tab === 'reconciliation' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 space-y-4">
            {activeSession ? (
              <OceanPanel
                title={activeSession.sessionTitle}
                subtitle={`تاریخ پایان صورت‌حساب: ${toPersianDigits(activeSession.statementClosingDate)} · مانده صورت‌حساب: ${formatToman(activeSession.statementEndingBalanceToman)}`}
                actions={
                  <div className="flex items-center gap-2">
                    <OceanStatusBadge
                      tone={activeSession.status === 'finalized' ? 'emerald' : 'amber'}
                      label={activeSession.status === 'finalized' ? 'نهایی‌شده' : 'در حال تطبیق'}
                    />
                    {activeSession.status === 'open' && (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<CheckCircle2 className="w-4 h-4" />}
                        onClick={() => fin.finalizeReconciliationSession(activeSession.id)}
                      >
                        نهایی‌سازی مغایرت‌گیری
                      </Button>
                    )}
                  </div>
                }
              >
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-200">
                      ردیف‌های صورت‌حساب بانکی (نمایشی/دستی) و تطبیق با دفتر خزانه
                    </div>
                    {activeSession.statementRows.map((sRow) => {
                      const accountTxs = fin.treasuryTransactions.filter(
                        (t) => t.treasuryAccountId === activeSession.treasuryAccountId && t.status !== 'reversed'
                      );
                      return (
                        <div
                          key={sRow.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap items-center justify-between gap-2.5"
                        >
                          <div>
                            <div className="font-medium text-[13px]">{sRow.description}</div>
                            <div className="text-[11.5px] text-slate-500 tabular-nums">
                              {toPersianDigits(sRow.statementDate)} · مرجع: {sRow.referenceCode} · مبلغ: {formatToman(sRow.amountToman)}
                            </div>
                          </div>
                          <div className="w-64">
                            <CustomSelect
                              size="sm"
                              disabled={activeSession.status === 'finalized'}
                              value={sRow.matchedTransactionId ?? ''}
                              onChange={(txId) => {
                                if (txId) fin.matchReconciliationRow(activeSession.id, sRow.id, txId);
                              }}
                              placeholder="انتخاب تراکنش دفتری متناظر..."
                              options={accountTxs.map((tx) => ({
                                value: tx.id,
                                label: `${tx.description} (${formatToman(tx.amountToman)})`,
                              }))}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {activeSession.status === 'open' && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                      <input
                        value={rowDesc}
                        onChange={(e) => setRowDesc(e.target.value)}
                        placeholder="شرح ردیف صورت‌حساب دمو"
                        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px]"
                      />
                      <input
                        value={rowRef}
                        onChange={(e) => setRowRef(e.target.value)}
                        placeholder="کد پیگیری"
                        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px]"
                      />
                      <input
                        type="number"
                        value={rowAmt}
                        onChange={(e) => setRowAmt(e.target.value)}
                        placeholder="مبلغ (+ واریز / − برداشت)"
                        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                      />
                      <Button
                        variant="subtle"
                        size="sm"
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => {
                          if (!rowDesc.trim()) return;
                          fin.addStatementRowToReconciliation(activeSession.id, {
                            statementDate: fin.demoClockDate,
                            description: rowDesc,
                            referenceCode: rowRef || 'STMT-DEMO',
                            amountToman: Number(rowAmt),
                          });
                          setRowDesc('');
                          setRowRef('');
                          setRowAmt('');
                        }}
                      >
                        افزودن ردیف صورت‌حساب
                      </Button>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                    <div className="text-[12px] font-semibold text-amber-700 dark:text-amber-400">
                      مغایرت‌ها و ردیف‌های تطبیق‌نیافته ({toPersianDigits(liveExceptions.length)} مورد)
                    </div>
                    {liveExceptions.slice(0, 5).map((ex) => (
                      <div key={ex.id} className="text-[12px] text-slate-600 dark:text-slate-300">
                        • {ex.note}
                      </div>
                    ))}
                  </div>
                </div>
              </OceanPanel>
            ) : null}
          </div>

          <div className="lg:col-span-4 space-y-4">
            <OceanPanel title="جلسات مغایرت‌گیری">
              <div className="space-y-2 mb-4">
                {fin.reconciliations.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveRecId(s.id)}
                    className={`w-full text-right p-3 rounded-xl border transition-colors cursor-pointer ${
                      activeSession?.id === s.id
                        ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="font-semibold text-[12.5px]">{s.sessionTitle}</div>
                    <div className="text-[11px] text-slate-500">{toPersianDigits(s.statementClosingDate)}</div>
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.createReconciliationSession({
                    treasuryAccountId: recAccId,
                    sessionTitle: recTitle,
                    statementClosingDate: fin.demoClockDate,
                    statementEndingBalanceToman: Number(recStmtBal),
                  });
                  if (res.ok && res.id) {
                    setActiveRecId(res.id);
                    setRecTitle('');
                    setRecStmtBal('');
                  }
                }}
                className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-700"
              >
                <div className="text-[12px] font-semibold">ایجاد جلسه مغایرت‌گیری جدید</div>
                <CustomSelect
                  size="sm"
                  value={recAccId}
                  onChange={setRecAccId}
                  options={fin.treasuryAccounts.map((t) => ({ value: t.id, label: t.name }))}
                />
                <input
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  placeholder="عنوان جلسه (مثلاً آذر ۱۴۰۵)"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px]"
                  required
                />
                <input
                  type="number"
                  value={recStmtBal}
                  onChange={(e) => setRecStmtBal(e.target.value)}
                  placeholder="مانده پایان صورت‌حساب بانکی (تومان)"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                  required
                />
                <Button type="submit" variant="primary" size="sm" className="w-full" icon={<ShieldCheck className="w-4 h-4" />}>
                  شروع جلسه جدید
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 5: Preserved Legacy Single-Entry Records */}
      {tab === 'legacy' && (
        <OceanPanel
          title="سوابق عملیاتی تاریخی مهاجرت‌یافته (تک‌طرفه نسخه قبلی)"
          subtitle="این رکوردها برای حفظ کامل تاریخچه مالی نسخه قبلی بدون ساخت سند دوبل ساختگی حفظ شده‌اند."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 text-right">
                  <th className="py-2 px-2">شناسه اصلی</th>
                  <th className="py-2 px-2">تاریخ شمسی</th>
                  <th className="py-2 px-2">عنوان</th>
                  <th className="py-2 px-2">طرف حساب</th>
                  <th className="py-2 px-2">حساب قبلی</th>
                  <th className="py-2 px-2">مبلغ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {fin.legacyOperationalRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2 px-2 font-mono text-[11.5px] text-slate-500">{rec.legacyId}</td>
                    <td className="py-2 px-2 tabular-nums">{rec.dateJalali}</td>
                    <td className="py-2 px-2 font-medium">{rec.title}</td>
                    <td className="py-2 px-2 text-slate-600 dark:text-slate-300">{rec.partyName}</td>
                    <td className="py-2 px-2 text-slate-500">{rec.accountName}</td>
                    <td className="py-2 px-2 font-bold tabular-nums">{formatToman(rec.amountToman)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </OceanPanel>
      )}
    </div>
  );
};
