/* ==================== Group H — Financial Reports (/finance/reports) ==================== */
/* Official P&L, Balance Sheet (Equation Verified, Zero Plugs), Cash Flow Statement (Excl. Transfers), Trial Balance & Export */

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, FileDown, Scale, ShieldAlert } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import {
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { triggerReportPdfPrint } from '../../../shared/utils/printReport';
import { FinanceShellHeader, formatToman } from '../components/FinanceShellHeader';
import { computeBalanceSheet, computeCashFlowStatement, computeProfitAndLoss } from '../engine';
import { CASH_FLOW_CLASS_LABELS, type CashFlowClassification } from '../types';
import { useFinance } from '../useFinance';

type ReportTab = 'pnl' | 'balance_sheet' | 'cash_flow' | 'trial_balance';

export const FinanceReportsPage: React.FC = () => {
  const fin = useFinance();
  const [tab, setTab] = useState<ReportTab>('pnl');
  const [fromDate, setFromDate] = useState('2026-10-01');
  const [toDate, setToDate] = useState('2026-12-31');

  const pnl = useMemo(
    () =>
      computeProfitAndLoss({
        workspaceId: fin.workspaceId,
        accounts: fin.accounts,
        journals: fin.journals,
        journalLines: fin.journalLines,
        fromDate,
        toDate,
      }),
    [fin.workspaceId, fin.accounts, fin.journals, fin.journalLines, fromDate, toDate]
  );

  const bs = useMemo(
    () =>
      computeBalanceSheet({
        workspaceId: fin.workspaceId,
        accounts: fin.accounts,
        journals: fin.journals,
        journalLines: fin.journalLines,
        asOfDate: toDate,
      }),
    [fin.workspaceId, fin.accounts, fin.journals, fin.journalLines, toDate]
  );

  const cf = useMemo(
    () =>
      computeCashFlowStatement({
        workspaceId: fin.workspaceId,
        treasuryTransactions: fin.treasuryTransactions,
        fromDate,
        toDate,
      }),
    [fin.workspaceId, fin.treasuryTransactions, fromDate, toDate]
  );

  const exportCsvTrialBalance = () => {
    const header = 'Code,AccountName,Type,TotalDebitToman,TotalCreditToman,ClosingDebit,ClosingCredit\n';
    const body = fin.trialBalance.rows
      .map(
        (r) =>
          `${r.account.code},"${r.account.name}",${r.account.accountType},${r.totalDebitToman},${r.totalCreditToman},${r.closingDebitToman},${r.closingCreditToman}`
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + body], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tadbir-trial-balance-${fin.workspaceId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    const tabLabels: Record<ReportTab, string> = {
      pnl: 'صورت-سود-و-زیان',
      balance_sheet: 'ترازنامه',
      cash_flow: 'جریان-وجوه-نقد',
      trial_balance: 'تراز-آزمایشی',
    };
    triggerReportPdfPrint(`گزارش-مالی-${tabLabels[tab]}-${fromDate}-${toDate}`);
  };

  return (
    <div className="space-y-5">
      {/* Print-Only Formal Financial Statement Header */}
      <div className="print-only border-b-2 border-slate-900 pb-3 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[18px] font-bold text-slate-900">صورت‌های مالی رسمی — {fin.workspaceName}</h1>
            <p className="text-[11px] text-slate-600 mt-0.5">
              بازه گزارش: {toPersianDigits(fromDate)} تا {toPersianDigits(toDate)} · وضعیت تراز کل:{' '}
              {fin.trialBalance.isBalanced ? 'متوازن' : 'نیازمند بررسی'}
            </p>
          </div>
          <div className="text-left text-[11px] text-slate-500">
            <p className="font-semibold text-slate-800">تدبیر جامع — خروجی PDF مالی</p>
            <p>تاریخ مبنا: {toPersianDigits(fin.demoClockDate)}</p>
          </div>
        </div>
      </div>

      <FinanceShellHeader
        activeGroup="reports"
        title="صورت‌های مالی رسمی و گزارش‌های تحلیلی"
        subtitle="کلیه ارقام صرفاً از اسناد قطعی (Posted) استخراج می‌شوند؛ اسناد پیش‌نویس در هیچ گزارش رسمی لحاظ نمی‌شوند."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={<Download className="w-4 h-4" />}
              onClick={exportCsvTrialBalance}
            >
              خروجی CSV تراز
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<FileDown className="w-4 h-4" />}
              onClick={handleDownloadPdf}
            >
              دانلود PDF
            </Button>
          </>
        }
      />

      {/* Date Range Filter Bar */}
      <div className="no-print woodsy-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <OceanSegmentedTabs
          activeId={tab}
          onChange={(id) => setTab(id as ReportTab)}
          tabs={[
            { id: 'pnl', label: 'صورت سود و زیان (P&L)' },
            { id: 'balance_sheet', label: 'ترازنامه (Balance Sheet)' },
            { id: 'cash_flow', label: 'جریان وجوه نقد (Cash Flow)' },
            { id: 'trial_balance', label: 'تراز آزمایشی (Trial Balance)' },
          ]}
        />
        <div className="flex items-center gap-2 text-[12px]">
          <span className="text-slate-500">از:</span>
          <input
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-8.5 w-32 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] font-mono"
          />
          <span className="text-slate-500">تا:</span>
          <input
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-8.5 w-32 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] font-mono"
          />
        </div>
      </div>

      {/* Profit & Loss */}
      {tab === 'pnl' && (
        <OceanPanel title="صورت سود و زیان (Profit & Loss)" subtitle={pnl.sourceNote}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <div className="font-bold text-[13.5px] text-emerald-700 dark:text-emerald-400 border-b border-emerald-200 pb-1.5">
                درآمدها (Revenues)
              </div>
              {pnl.revenueRows.map((r) => (
                <div key={r.account.id} className="flex justify-between text-[13px] py-1">
                  <span>
                    <span className="font-mono text-slate-400 ml-1.5">{r.account.code}</span>
                    {r.account.name}
                  </span>
                  <span className="font-medium tabular-nums">{formatToman(r.amountToman)}</span>
                </div>
              ))}
              <div className="flex justify-between font-bold pt-2 border-t border-slate-200 dark:border-slate-700">
                <span>جمع کل درآمدها</span>
                <span className="tabular-nums text-emerald-700">{formatToman(pnl.totalRevenueToman)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-[13.5px] text-rose-700 dark:text-rose-400 border-b border-rose-200 pb-1.5">
                هزینه‌ها (Expenses)
              </div>
              {pnl.expenseRows.map((r) => (
                <div key={r.account.id} className="flex justify-between text-[13px] py-1">
                  <span>
                    <span className="font-mono text-slate-400 ml-1.5">{r.account.code}</span>
                    {r.account.name}
                  </span>
                  <span className="font-medium tabular-nums">{formatToman(r.amountToman)}</span>
                </div>
              ))}
              <div className="flex justify-between font-bold pt-2 border-t border-slate-200 dark:border-slate-700">
                <span>جمع کل هزینه‌ها</span>
                <span className="tabular-nums text-rose-600">{formatToman(pnl.totalExpenseToman)}</span>
              </div>
            </div>
          </div>

          <div className="mt-5 p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 flex items-center justify-between">
            <span className="font-bold text-[14.5px]">سود (زیان) خالص دوره</span>
            <span
              className={`font-bold text-[17px] tabular-nums ${
                pnl.netResultToman >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'
              }`}
            >
              {formatToman(pnl.netResultToman)}
            </span>
          </div>
        </OceanPanel>
      )}

      {/* Balance Sheet */}
      {tab === 'balance_sheet' && (
        <OceanPanel
          title={`ترازنامه تا تاریخ ${toPersianDigits(bs.asOfDate)}`}
          subtitle={bs.sourceNote}
          actions={
            <OceanStatusBadge
              tone={bs.isEquationBalanced ? 'emerald' : 'rose'}
              label={
                bs.isEquationBalanced
                  ? 'معادله دارایی = بدهی + حقوق صاحبان سهام کاملاً متوازن است'
                  : `عدم توازن: ${formatToman(bs.equationDifferenceToman)}`
              }
            />
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <div className="font-bold text-[14px] text-blue-700 dark:text-blue-400 border-b border-blue-200 pb-1.5">
                دارایی‌ها (Assets)
              </div>
              {bs.assetRows.map((r) => (
                <div key={r.account.id} className="flex justify-between text-[13px] py-1">
                  <span>
                    <span className="font-mono text-slate-400 ml-1.5">{r.account.code}</span>
                    {r.account.name}
                  </span>
                  <span className="font-medium tabular-nums">{formatToman(r.balanceToman)}</span>
                </div>
              ))}
              <div className="flex justify-between font-bold pt-2.5 border-t border-slate-200 dark:border-slate-700 text-[14px]">
                <span>جمع کل دارایی‌ها</span>
                <span className="tabular-nums text-blue-700 dark:text-blue-400">
                  {formatToman(bs.totalAssetsToman)}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="font-bold text-[14px] text-amber-700 dark:text-amber-400 border-b border-amber-200 pb-1.5">
                  بدهی‌ها (Liabilities)
                </div>
                {bs.liabilityRows.map((r) => (
                  <div key={r.account.id} className="flex justify-between text-[13px] py-1">
                    <span>
                      <span className="font-mono text-slate-400 ml-1.5">{r.account.code}</span>
                      {r.account.name}
                    </span>
                    <span className="font-medium tabular-nums">{formatToman(r.balanceToman)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-semibold pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60">
                  <span>جمع بدهی‌ها</span>
                  <span className="tabular-nums">{formatToman(bs.totalLiabilitiesToman)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-[14px] text-indigo-700 dark:text-indigo-400 border-b border-indigo-200 pb-1.5">
                  حقوق صاحبان سهام (Equity)
                </div>
                {bs.equityRows.map((r) => (
                  <div key={r.account.id} className="flex justify-between text-[13px] py-1">
                    <span>
                      <span className="font-mono text-slate-400 ml-1.5">{r.account.code}</span>
                      {r.account.name}
                    </span>
                    <span className="font-medium tabular-nums">{formatToman(r.balanceToman)}</span>
                  </div>
                ))}
                <div className="flex justify-between text-[13px] py-1 text-emerald-700 dark:text-emerald-400">
                  <span>سود (زیان) جاری دوره</span>
                  <span className="font-semibold tabular-nums">
                    {formatToman(bs.retainedEarningsCurrentPeriodToman)}
                  </span>
                </div>
                <div className="flex justify-between font-bold pt-2.5 border-t border-slate-200 dark:border-slate-700 text-[14px]">
                  <span>جمع بدهی‌ها و حقوق صاحبان سهام</span>
                  <span className="tabular-nums text-indigo-700 dark:text-indigo-400">
                    {formatToman(bs.totalLiabilitiesToman + bs.totalEquityIncludingRetainedToman)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 text-[12.5px]">
            {bs.isEquationBalanced ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-rose-600" />
            )}
            <span className="text-slate-600 dark:text-slate-300">
              اختلاف معادله ترازنامه: <strong>{formatToman(bs.equationDifferenceToman)}</strong> (هیچ رقم تعدیل ساختگی اضافه نشده است).
            </span>
          </div>
        </OceanPanel>
      )}

      {/* Cash Flow Statement */}
      {tab === 'cash_flow' && (
        <OceanPanel title="صورت جریان وجوه نقد (Cash Flow Statement)" subtitle={cf.sourceNote}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
            {(['operating', 'investing', 'financing', 'unclassified'] as CashFlowClassification[]).map(
              (key) => {
                const sec = cf.sections[key];
                return (
                  <div key={key} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-2">
                    <div className="font-bold text-[13px]">{CASH_FLOW_CLASS_LABELS[key]}</div>
                    <div className="text-[12px] flex justify-between text-emerald-700">
                      <span>ورودی نقد:</span>
                      <span className="tabular-nums">{formatToman(sec.inflowToman)}</span>
                    </div>
                    <div className="text-[12px] flex justify-between text-rose-600">
                      <span>خروجی نقد:</span>
                      <span className="tabular-nums">{formatToman(sec.outflowToman)}</span>
                    </div>
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between font-bold text-[13px]">
                      <span>خالص بخش:</span>
                      <span className="tabular-nums">{formatToman(sec.netToman)}</span>
                    </div>
                  </div>
                );
              }
            )}
          </div>
          <div className="mt-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[12.5px] text-slate-600 dark:text-slate-300">
              حجم انتقال‌های داخلی حذف‌شده از خالص جریان نقد:{' '}
              <strong className="tabular-nums">{formatToman(cf.excludedInternalTransferVolumeToman)}</strong>
            </div>
            <div className="font-bold text-[15px] text-blue-700 dark:text-blue-400 tabular-nums">
              خالص تغییر وجوه نقد دوره: {formatToman(cf.netCashChangeToman)}
            </div>
          </div>
        </OceanPanel>
      )}

      {/* Trial Balance */}
      {tab === 'trial_balance' && (
        <OceanPanel
          title="تراز آزمایشی جامع دفتر کل"
          subtitle="تمامی مانده‌ها مستقیماً از ردیف اسناد ثبت قطعی‌شده استخراج شده‌اند."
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
                      <td className="py-2 px-2 font-mono text-blue-700">{r.account.code}</td>
                      <td className="py-2 px-2 font-medium">{r.account.name}</td>
                      <td className="py-2 px-2 tabular-nums">{formatToman(r.totalDebitToman)}</td>
                      <td className="py-2 px-2 tabular-nums">{formatToman(r.totalCreditToman)}</td>
                      <td className="py-2 px-2 tabular-nums">
                        {r.closingDebitToman > 0 ? formatToman(r.closingDebitToman) : '—'}
                      </td>
                      <td className="py-2 px-2 tabular-nums">
                        {r.closingCreditToman > 0 ? formatToman(r.closingCreditToman) : '—'}
                      </td>
                    </tr>
                  ))}
                <tr className="bg-blue-50/70 dark:bg-blue-950/30 font-bold">
                  <td colSpan={2} className="py-2.5 px-2 flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-blue-600" />
                    جمع کل
                  </td>
                  <td className="py-2.5 px-2 tabular-nums">{formatToman(fin.trialBalance.totalDebitToman)}</td>
                  <td className="py-2.5 px-2 tabular-nums">{formatToman(fin.trialBalance.totalCreditToman)}</td>
                  <td className="py-2.5 px-2 tabular-nums">{formatToman(fin.trialBalance.totalClosingDebitToman)}</td>
                  <td className="py-2.5 px-2 tabular-nums">{formatToman(fin.trialBalance.totalClosingCreditToman)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </OceanPanel>
      )}
    </div>
  );
};
