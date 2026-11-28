/* ==================== Group A — Financial Overview (/finance) ==================== */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  FilePlus2,
  Landmark,
  PieChart,
  Receipt,
  Scale,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { OceanPanel, OceanStatusBadge } from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { FinanceShellHeader, formatToman } from '../components/FinanceShellHeader';
import { ACCOUNTING_PERIOD_STATUS_LABELS, JOURNAL_STATUS_LABELS } from '../types';
import { useFinance } from '../useFinance';

export const FinanceOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const fin = useFinance();

  const openPeriods = fin.periods.filter((p) => p.status === 'open');
  const closedPeriods = fin.periods.filter((p) => p.status === 'closed');
  const pendingApprovalExpenses = fin.expenseRecords.filter((e) => e.status === 'submitted');
  const openReconciliations = fin.reconciliations.filter((r) => r.status === 'open');
  const errorDiagnostics = fin.diagnostics.filter((d) => d.severity === 'error');
  const warningDiagnostics = fin.diagnostics.filter((d) => d.severity === 'warning');

  const activeBudget = fin.budgets[0];
  const budgetRows = activeBudget ? fin.getBudgetControlRows(activeBudget) : [];
  const totalBudgetPlanned = budgetRows.reduce((s, r) => s + r.revisedToman, 0);
  const totalBudgetExposure = budgetRows.reduce((s, r) => s + r.totalExposureToman, 0);
  const budgetUtilPct =
    totalBudgetPlanned > 0 ? Math.round((totalBudgetExposure / totalBudgetPlanned) * 100) : 0;

  return (
    <div className="space-y-5">
      <FinanceShellHeader
        activeGroup="overview"
        title="داشبورد جامع مدیریت مالی و حسابداری"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<FilePlus2 className="w-4 h-4" />}
              onClick={() => navigate('/finance/receivables/invoices/new')}
            >
              صدور فاکتور فروش
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<BookOpen className="w-4 h-4" />}
              onClick={() => navigate('/finance/journals/new')}
            >
              ثبت سند حسابداری جدید
            </Button>
          </div>
        }
      />

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="woodsy-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-slate-500 dark:text-slate-400">
            <span>موجودی نقد و بانک</span>
            <Landmark className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-[16px] font-bold text-slate-900 dark:text-white tabular-nums">
            {formatToman(fin.totalCashAndBankToman)}
          </div>
          <div className="text-[11px] text-slate-500">
            {toPersianDigits(fin.treasuryAccounts.length)} حساب خزانه متصل به دفتر کل
          </div>
        </div>

        <div className="woodsy-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-slate-500 dark:text-slate-400">
            <span>دریافتنی‌های باز (AR)</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-[16px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {formatToman(fin.receivablesAging.totalOutstandingToman)}
          </div>
          <div className="text-[11px] text-slate-500">
            {toPersianDigits(fin.receivablesAging.overdueCount)} فاکتور سررسید گذشته
          </div>
        </div>

        <div className="woodsy-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-slate-500 dark:text-slate-400">
            <span>پرداختنی‌های باز (AP)</span>
            <ArrowUpRight className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-[16px] font-bold text-amber-700 dark:text-amber-400 tabular-nums">
            {formatToman(fin.payablesAging.totalOutstandingToman)}
          </div>
          <div className="text-[11px] text-slate-500">
            {toPersianDigits(fin.purchaseInvoices.length)} فاکتور خرید شناسایی‌شده
          </div>
        </div>

        <div className="woodsy-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-slate-500 dark:text-slate-400">
            <span>درآمد قطعی دوره</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-[16px] font-bold text-slate-900 dark:text-white tabular-nums">
            {formatToman(fin.profitAndLoss.totalRevenueToman)}
          </div>
          <div className="text-[11px] text-slate-500">مبتنی بر اسناد Posted</div>
        </div>

        <div className="woodsy-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-slate-500 dark:text-slate-400">
            <span>هزینه قطعی دوره</span>
            <Receipt className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-[16px] font-bold text-rose-700 dark:text-rose-400 tabular-nums">
            {formatToman(fin.profitAndLoss.totalExpenseToman)}
          </div>
          <div className="text-[11px] text-slate-500">
            {toPersianDigits(pendingApprovalExpenses.length)} هزینه در انتظار تأیید
          </div>
        </div>

        <div className="woodsy-card p-4 space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-slate-500 dark:text-slate-400">
            <span>سود (زیان) خالص دوره</span>
            <Scale className="w-4 h-4 text-blue-600" />
          </div>
          <div
            className={`text-[16px] font-bold tabular-nums ${
              fin.profitAndLoss.netResultToman >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatToman(fin.profitAndLoss.netResultToman)}
          </div>
          <div className="text-[11px] text-slate-500">
            معادله ترازنامه: {fin.balanceSheet.isEquationBalanced ? 'متوازن' : 'نیاز به بررسی'}
          </div>
        </div>
      </div>

      {/* Main Grid: Accounting Health + Budget & Periods + Quick Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left 7 cols: Recent Posted Journals & Operational Integrity */}
        <div className="lg:col-span-7 space-y-4">
          <OceanPanel
            title="آخرین اسناد حسابداری دفتر کل"
            subtitle="کلیه گزارش‌های رسمی صرفاً از اسناد ثبت قطعی‌شده (Posted) محاسبه می‌شوند."
            actions={
              <Button
                variant="ghost"
                size="sm"
                icon={<ArrowLeft className="w-3.5 h-3.5" />}
                onClick={() => navigate('/finance/accounting')}
              >
                مشاهده دفتر روزنامه
              </Button>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-700/70 text-slate-500 text-right">
                    <th className="py-2 px-2 font-medium">شماره سند</th>
                    <th className="py-2 px-2 font-medium">تاریخ</th>
                    <th className="py-2 px-2 font-medium">شرح سند</th>
                    <th className="py-2 px-2 font-medium">جمع بدهکار</th>
                    <th className="py-2 px-2 font-medium">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {fin.journals.slice(0, 6).map((j) => {
                    const lines = fin.journalLines.filter((l) => l.journalEntryId === j.id);
                    const totalDebit = lines.reduce((s, l) => s + l.debitToman, 0);
                    return (
                      <tr key={j.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-2 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                          {j.journalNumber}
                        </td>
                        <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                          {toPersianDigits(j.entryDate)}
                        </td>
                        <td className="py-2.5 px-2 text-slate-800 dark:text-slate-100 max-w-[190px] truncate" title={j.description}>
                          {j.description}
                        </td>
                        <td className="py-2.5 px-2 font-medium tabular-nums whitespace-nowrap">
                          {formatToman(totalDebit)}
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <OceanStatusBadge
                            tone={
                              j.status === 'posted'
                                ? 'emerald'
                                : j.status === 'reversed'
                                  ? 'amber'
                                  : 'slate'
                            }
                            label={
                              j.status === 'posted'
                                ? 'ثبت قطعی'
                                : j.status === 'reversed'
                                  ? 'برگشتی'
                                  : 'پیش‌نویس'
                            }
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </OceanPanel>

          <OceanPanel
            title="وضعیت تفکیک دامنه‌ها و داده‌های مهاجرت‌یافته"
            subtitle="مرز میان مدیریت مالی فضای کاری، صورتحساب اشتراک پلتفرم، و رکوردهای تاریخی نسخه قبلی"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[12.5px]">
              <div className="rounded-xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/50 dark:bg-blue-950/30 p-3.5 space-y-1">
                <div className="font-semibold text-blue-900 dark:text-blue-200">
                  ایزوله‌سازی کامل از صورتحساب اشتراک پلتفرم
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  دفاتر حسابداری این فضای کاری هیچ تداخلی با سفارش‌ها و فاکتورهای اشتراک SaaS در بخش «مدیریت مالی پلتفرم (/billing)» ندارند.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/30 p-3.5 space-y-1">
                <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                  حفظ شفاف رکوردهای تاریخی نسخه قبلی ({toPersianDigits(fin.legacyOperationalRecords.length)} رکورد)
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  حساب‌ها، مراکز هزینه و فاکتورهای نسخه قبلی با شناسه اصلی منتقل شده و تراکنش‌های تک‌طرفه بدون ساخت سند جعلی حفظ شده‌اند.
                </p>
              </div>
            </div>
          </OceanPanel>
        </div>

        {/* Right 5 cols: Periods, Budget Health, Reconciliation & Diagnostics */}
        <div className="lg:col-span-5 space-y-4">
          <OceanPanel
            title="سلامت کنترل‌های حسابداری و دوره‌ها"
            actions={
              <Button variant="ghost" size="sm" onClick={() => navigate('/finance/admin')}>
                تشخیص کامل
              </Button>
            }
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[12.5px] p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-600 dark:text-slate-300">دوره‌های حسابداری</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {toPersianDigits(openPeriods.length)} باز · {toPersianDigits(closedPeriods.length)} بسته
                </span>
              </div>
              {fin.periods.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-[12px] px-2.5 py-2 rounded-xl border border-slate-200/70 dark:border-slate-700/60"
                >
                  <div>
                    <div className="font-medium text-slate-800 dark:text-slate-100">{p.name}</div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {toPersianDigits(p.startsAt)} تا {toPersianDigits(p.endsAt)}
                    </div>
                  </div>
                  <OceanStatusBadge
                    tone={p.status === 'open' ? 'emerald' : 'slate'}
                    label={ACCOUNTING_PERIOD_STATUS_LABELS[p.status]}
                  />
                </div>
              ))}

              <div className="pt-1 space-y-1.5">
                {fin.diagnostics.slice(0, 4).map((d) => (
                  <div
                    key={d.id}
                    className="flex items-start gap-2 text-[12px] p-2 rounded-xl bg-slate-50/70 dark:bg-slate-800/40"
                  >
                    {d.severity === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : d.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <span className="text-slate-700 dark:text-slate-200">{d.message}</span>
                  </div>
                ))}
                {errorDiagnostics.length === 0 && warningDiagnostics.length === 0 && (
                  <div className="text-[11.5px] text-emerald-700 dark:text-emerald-400">
                    هیچ خطای ساختاری یا مغایرت تراز کل در این فضای کاری یافت نشد.
                  </div>
                )}
              </div>
            </div>
          </OceanPanel>

          <OceanPanel
            title="پایش بودجه و مغایرت‌گیری بانکی"
            actions={
              <Button variant="ghost" size="sm" onClick={() => navigate('/finance/budgets')}>
                جزئیات بودجه
              </Button>
            }
          >
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="text-slate-600 dark:text-slate-300">
                    مصرف و تعهدات بودجه ({activeBudget?.code ?? '—'})
                  </span>
                  <span className="font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                    {toPersianDigits(budgetUtilPct)}٪
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      budgetUtilPct > 100 ? 'bg-rose-500' : 'bg-blue-600'
                    }`}
                    style={{ width: `${Math.min(100, budgetUtilPct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11.5px] text-slate-500 tabular-nums">
                  <span>تعهد + هزینه: {formatToman(totalBudgetExposure)}</span>
                  <span>سقف بودجه: {formatToman(totalBudgetPlanned)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/finance/treasury')}
                  className="text-right p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/70 hover:border-blue-400 transition-colors cursor-pointer"
                >
                  <div className="text-[11.5px] text-slate-500">جلسات مغایرت باز</div>
                  <div className="text-[15px] font-bold text-slate-900 dark:text-white mt-0.5">
                    {toPersianDigits(openReconciliations.length)} جلسه
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/finance/reports')}
                  className="text-right p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/70 hover:border-blue-400 transition-colors cursor-pointer"
                >
                  <div className="text-[11.5px] text-slate-500 flex items-center gap-1">
                    <BarChart3 className="w-3.5 h-3.5 text-blue-600" />
                    صورت‌های مالی رسمی
                  </div>
                  <div className="text-[13px] font-semibold text-blue-700 dark:text-blue-400 mt-0.5">
                    سود و زیان / ترازنامه / نقد
                  </div>
                </button>
              </div>
            </div>
          </OceanPanel>

          {/* Legacy quick links compatibility */}
          <div className="woodsy-card p-3.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <PieChart className="w-4 h-4 text-blue-600" />
              ابزارهای مکمل سازگار با نسخه قبلی:
            </span>
            <div className="flex flex-wrap gap-1.5">
              <Button variant="subtle" size="sm" onClick={() => navigate('/finance/due-calendar')}>
                تقویم سررسید
              </Button>
              <Button variant="subtle" size="sm" onClick={() => navigate('/finance/cashflow')}>
                جریان نقد عملیاتی
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
