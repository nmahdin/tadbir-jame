import React, { useMemo, useState } from 'react';
import {
  Award,
  Banknote,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Edit3,
  Plus,
  Send,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { CurrencyInput, Field, Input, Textarea } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Modal } from '../../components/ui/Modal';
import { StatusText } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import {
  calculatePayrollNetPay,
  computeStaffProductivityMetrics,
  computeStaffSalesCommissions,
} from '../../domain/phase7Engines';
import type {
  PayrollRecord,
  PettyCashEntryType,
  SalesTargetRule,
} from '../../domain/types';
import { useAdminStore } from '../../services/store';

export type PayrollHrTabId = 'payroll' | 'commissions' | 'petty_cash' | 'productivity';

const PAYROLL_STATUS_META: Record<
  PayrollRecord['status'],
  { label: string; tone: 'neutral' | 'info' | 'success' }
> = {
  draft: { label: 'پیش‌نویس محاسبه', tone: 'neutral' },
  approved: { label: 'تأییدشده (آماده پرداخت)', tone: 'info' },
  paid: { label: 'پرداخت‌شده', tone: 'success' },
};

const PETTY_TYPE_LABELS: Record<PettyCashEntryType, string> = {
  advance: 'مساعده حقوق',
  petty_cash_imprest: 'شارژ تنخواه عملیاتی',
  expense_voucher: 'سند هزینه تنخواه',
};

const CHANNEL_SCOPE_LABELS: Record<SalesTargetRule['channelScope'], string> = {
  all: 'کل کانال‌های فروش',
  wholesale: 'فروش عمده و همکاران',
  retail: 'فروش حضوری و خرده‌فروشی',
};

export function PayrollAndHrPage({
  defaultTab = 'payroll',
}: {
  defaultTab?: PayrollHrTabId;
}) {
  const {
    payrollRecords,
    salesTargets,
    pettyCashEntries,
    financialAccounts,
    costCenters,
    staffUsers,
    invoices,
    operationalTasks,
    savePayrollRecord,
    payPayrollRecord,
    updateSalesTarget,
    applyCommissionToPayroll,
    createPettyCashEntry,
    settlePettyCashEntry,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<PayrollHrTabId>(defaultTab);

  // Edit Payroll Modal
  const [editingPayroll, setEditingPayroll] = useState<PayrollRecord | null>(null);

  // Pay Payroll Modal
  const [payingPayroll, setPayingPayroll] = useState<PayrollRecord | null>(null);
  const [payAccountId, setPayAccountId] = useState(financialAccounts[0]?.id ?? '');
  const [payDate, setPayDate] = useState(CURRENT_JALALI_TODAY);
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payErr, setPayErr] = useState<string | null>(null);

  // Edit Sales Target Modal
  const [editingTarget, setEditingTarget] = useState<SalesTargetRule | null>(null);

  // New Petty Cash / Advance Modal
  const [pettyModalOpen, setPettyModalOpen] = useState(false);
  const [pcStaffId, setPcStaffId] = useState(staffUsers[1]?.id ?? staffUsers[0]?.id ?? '');
  const [pcType, setPcType] = useState<PettyCashEntryType>('advance');
  const [pcTitle, setPcTitle] = useState('');
  const [pcAmount, setPcAmount] = useState(0);
  const [pcDate, setPcDate] = useState(CURRENT_JALALI_TODAY);
  const [pcAccountId, setPcAccountId] = useState(
    financialAccounts.find((a) => a.type === 'cash')?.id ?? financialAccounts[0]?.id ?? ''
  );
  const [pcReceipt, setPcReceipt] = useState('');
  const [pcCostCenterId, setPcCostCenterId] = useState(costCenters[0]?.id ?? 'none');
  const [pcNote, setPcNote] = useState('');
  const [pcErr, setPcErr] = useState<string | null>(null);

  const commissionResults = useMemo(
    () => computeStaffSalesCommissions(salesTargets, invoices),
    [salesTargets, invoices]
  );

  const productivityMetrics = useMemo(
    () => computeStaffProductivityMetrics(staffUsers, operationalTasks, invoices),
    [staffUsers, operationalTasks, invoices]
  );

  const kpis = useMemo(() => {
    const totalPayroll = payrollRecords.reduce((s, r) => s + r.netPayable, 0);
    const unpaidPayroll = payrollRecords
      .filter((r) => r.status !== 'paid')
      .reduce((s, r) => s + r.netPayable, 0);
    const totalPayableCommissions = commissionResults.reduce(
      (s, c) => s + c.payableCommissionToman,
      0
    );
    const openPettyCash = pettyCashEntries
      .filter((e) => e.status === 'open')
      .reduce((s, e) => s + e.amount, 0);
    const avgProductivity =
      productivityMetrics.length > 0
        ? Math.round(
            productivityMetrics.reduce((s, m) => s + m.productivityScore, 0) /
              productivityMetrics.length
          )
        : 0;
    return {
      totalPayroll,
      unpaidPayroll,
      totalPayableCommissions,
      openPettyCash,
      avgProductivity,
    };
  }, [payrollRecords, commissionResults, pettyCashEntries, productivityMetrics]);

  const handleSavePayrollEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayroll) return;
    const { netPayable: _ignored, ...rest } = editingPayroll;
    savePayrollRecord(rest);
    setEditingPayroll(null);
  };

  const handleConfirmPayPayroll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingPayroll) return;
    const res = payPayrollRecord({
      payrollId: payingPayroll.id,
      accountId: payAccountId,
      dateJalali: payDate,
      referenceCode: payRef,
      note: payNote,
    });
    if (!res.ok) {
      setPayErr(res.error ?? 'خطا در پرداخت حقوق');
      return;
    }
    setPayingPayroll(null);
    setPayRef('');
    setPayNote('');
    setPayErr(null);
  };

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTarget) return;
    updateSalesTarget(editingTarget.id, {
      monthlyTargetToman: editingTarget.monthlyTargetToman,
      baseCommissionPercent: editingTarget.baseCommissionPercent,
      acceleratorPercent: editingTarget.acceleratorPercent,
      acceleratorThresholdPercent: editingTarget.acceleratorThresholdPercent,
      channelScope: editingTarget.channelScope,
      active: editingTarget.active,
    });
    setEditingTarget(null);
  };

  const handleCreatePettyCash = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pcTitle.trim()) {
      setPcErr('عنوان سند تنخواه یا مساعده را وارد کنید.');
      return;
    }
    if (pcAmount <= 0) {
      setPcErr('مبلغ باید بزرگ‌تر از صفر باشد.');
      return;
    }
    const staff = staffUsers.find((u) => u.id === pcStaffId);
    const cc = pcCostCenterId !== 'none' ? costCenters.find((c) => c.id === pcCostCenterId) : undefined;
    createPettyCashEntry({
      staffId: pcStaffId,
      staffName: staff?.fullName ?? 'کارمند',
      entryType: pcType,
      title: pcTitle.trim(),
      amount: pcAmount,
      dateJalali: pcDate || CURRENT_JALALI_TODAY,
      accountId: pcAccountId,
      costCenterId: cc?.id,
      costCenterName: cc?.name,
      status: pcType === 'expense_voucher' ? 'settled' : 'open',
      receiptRef: pcReceipt.trim() || undefined,
      note: pcNote.trim() || undefined,
    });
    setPettyModalOpen(false);
    setPcTitle('');
    setPcAmount(0);
    setPcReceipt('');
    setPcNote('');
    setPcErr(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="حقوق و دستمزد، پورسانت فروش و تنخواه پرسنل"
        subtitle="محاسبه و پرداخت فیش حقوقی متصل به حساب‌های بانکی، پورسانت فروش بر مبنای فاکتورهای تسویه‌شده، تنخواه و مساعده و گزارش بهره‌وری تیم."
        meta="دوره فعال: آبان ۱۴۰۴"
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setPcErr(null);
              setPettyModalOpen(true);
            }}
          >
            ثبت مساعده / تنخواه جدید
          </Button>
        }
      />

      {/* Unified KPI Strip */}
      <section className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">مجموع لیست حقوق دوره</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
            {formatToman(kpis.totalPayroll)}
          </p>
          <p className="text-[12px] text-[var(--tadbir-warning-fg)] tabular-nums mt-0.5">
            مانده پرداخت‌نشده: {formatToman(kpis.unpaidPayroll)}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">پورسانت قابل پرداخت (فقط تسویه‌شده)</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1">
            {formatToman(kpis.totalPayableCommissions)}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
            بر مبنای وصولی واقعی فاکتورها
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">تنخواه و مساعده باز پرسنل</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
            {formatToman(kpis.openPettyCash)}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
            متصل به صندوق و کسر از حقوق پایان ماه
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">میانگین امتیاز بهره‌وری تیم</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
            {formatPersianNumber(kpis.avgProductivity)} از ۱۰۰
          </p>
          <p className="text-[12px] text-[var(--tadbir-success-fg)] mt-0.5">
            وظایف تکمیل‌شده، وصول مطالبات و دقت ثبت
          </p>
        </div>
      </section>

      <AnimatedTabs<PayrollHrTabId>
        layoutId="payroll-hr-tabs"
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: 'payroll',
            label: 'حقوق و دستمزد',
            count: payrollRecords.length,
            icon: <Banknote className="w-4 h-4" />,
          },
          {
            id: 'commissions',
            label: 'پورسانت و اهداف فروش (KPI)',
            count: salesTargets.length,
            icon: <Award className="w-4 h-4" />,
          },
          {
            id: 'petty_cash',
            label: 'تنخواه و مساعده',
            count: pettyCashEntries.length,
            icon: <Wallet className="w-4 h-4" />,
          },
          {
            id: 'productivity',
            label: 'گزارش بهره‌وری عملیاتی',
            count: productivityMetrics.length,
            icon: <BarChart3 className="w-4 h-4" />,
          },
        ]}
      />

      <AnimatedTabPanel activeKey={activeTab}>
        {/* TAB 1: PAYROLL */}
        {activeTab === 'payroll' && (
          <section className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                  لیست فیش‌های حقوقی پرسنل — آبان ۱۴۰۴
                </h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  با پرداخت هر فیش، مبلغ خالص از حساب بانکی انتخابی کسر و به‌عنوان سند هزینه حقوق در تراکنش‌های مالی ثبت می‌شود.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[920px]">
                <thead>
                  <tr className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-right text-[12px] font-semibold text-[var(--tadbir-text-secondary)]">
                    <th className="py-3 px-4">کارمند و سمت</th>
                    <th className="py-3 px-3 text-left">حقوق پایه</th>
                    <th className="py-3 px-3 text-left">اضافه‌کار و پاداش</th>
                    <th className="py-3 px-3 text-left">پورسانت فروش</th>
                    <th className="py-3 px-3 text-left">کسورات و مساعده</th>
                    <th className="py-3 px-3 text-left">خالص پرداختی</th>
                    <th className="py-3 px-3">وضعیت</th>
                    <th className="py-3 px-4 text-left">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--tadbir-border-subtle)] text-[13px]">
                  {payrollRecords.map((rec) => {
                    const st = PAYROLL_STATUS_META[rec.status];
                    const extras = rec.overtimeAmount + rec.bonusAmount;
                    const deductions =
                      rec.insuranceDeduction + rec.advanceDeduction + rec.otherDeductions;
                    return (
                      <tr key={rec.id} className="hover:bg-[var(--tadbir-glass-subtle)] transition-colors">
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[var(--tadbir-text-primary)]">{rec.staffName}</p>
                          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">{rec.roleTitle}</p>
                        </td>
                        <td className="py-3.5 px-3 text-left tabular-nums text-[var(--tadbir-text-secondary)]">
                          {formatToman(rec.baseSalary, { withUnit: false })}
                        </td>
                        <td className="py-3.5 px-3 text-left tabular-nums text-[var(--tadbir-success-fg)]">
                          +{formatToman(extras, { withUnit: false })}
                        </td>
                        <td className="py-3.5 px-3 text-left tabular-nums font-medium text-[var(--tadbir-primary-text)]">
                          +{formatToman(rec.commissionAmount, { withUnit: false })}
                        </td>
                        <td className="py-3.5 px-3 text-left tabular-nums text-[var(--tadbir-error-fg)]">
                          −{formatToman(deductions, { withUnit: false })}
                          {rec.advanceDeduction > 0 && (
                            <span className="block text-[10.5px] text-[#7A8499]">
                              شامل {formatToman(rec.advanceDeduction)} مساعده
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-left tabular-nums font-bold text-[var(--tadbir-text-primary)]">
                          {formatToman(rec.netPayable)}
                        </td>
                        <td className="py-3.5 px-3">
                          <StatusText tone={st.tone} label={st.label} />
                          {rec.paidAtJalali && (
                            <p className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums mt-0.5">
                              {rec.paidAtJalali} · {rec.referenceCode}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            {rec.status !== 'paid' && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  icon={<Edit3 className="w-3.5 h-3.5" />}
                                  onClick={() => setEditingPayroll({ ...rec })}
                                >
                                  ویرایش
                                </Button>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  icon={<CreditCard className="w-3.5 h-3.5" />}
                                  onClick={() => {
                                    setPayErr(null);
                                    setPayingPayroll(rec);
                                  }}
                                >
                                  پرداخت
                                </Button>
                              </>
                            )}
                            {rec.status === 'paid' && (
                              <span className="text-[11.5px] text-[var(--tadbir-success-fg)] font-medium">
                                تسویه‌شده
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 2: SALES KPI & SETTLED-ONLY COMMISSIONS */}
        {activeTab === 'commissions' && (
          <div className="space-y-4">
            <div className="woodsy-card p-4 bg-[#F5F8FE] border-[#D6E1F5] flex items-start gap-3">
              <TrendingUp className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0 mt-0.5" />
              <div className="text-[12.5px] text-[var(--tadbir-text-primary)] leading-relaxed">
                <strong>قاعده محاسبه پورسانت امن:</strong> پورسانت کارشناسان فروش منحصراً بر اساس مبالغ{' '}
                <strong>وصول و تسویه‌شده (Paid)</strong> فاکتورها محاسبه می‌شود و مانده‌های پرداخت‌نشده تا زمان تسویه مشتری در پورسانت لحاظ نمی‌گردد. با تحقق ۱۰۰٪ هدف ماهانه، نرخ تشویقی (Accelerator) فعال می‌شود.
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {commissionResults.map((item) => {
                const rule = salesTargets.find((r) => r.id === item.ruleId)!;
                const pctBar = Math.min(100, item.achievementPercent);
                return (
                  <div key={item.ruleId} className="woodsy-card p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">{item.staffName}</h3>
                          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                            {CHANNEL_SCOPE_LABELS[item.channelScope]} · {rule.periodLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingTarget({ ...rule })}
                          className="p-1.5 rounded-lg text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-glass-subtle)] cursor-pointer"
                          aria-label={`ویرایش هدف ${item.staffName}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Target Progress Bar */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="text-[var(--tadbir-text-secondary)]">تحقق هدف (فقط وصولی نقدی)</span>
                          <span
                            className={`font-bold tabular-nums ${
                              item.acceleratorTriggered ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-primary-text)]'
                            }`}
                          >
                            {formatPersianNumber(item.achievementPercent)}٪
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[var(--tadbir-surface-subtle)] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              item.acceleratorTriggered ? 'bg-[var(--tadbir-success-fg)]' : 'bg-[var(--tadbir-primary)]'
                            }`}
                            style={{ width: `${pctBar}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                          <span>وصولی: {formatToman(item.settledRevenueToman)}</span>
                          <span>هدف: {formatToman(item.monthlyTargetToman)}</span>
                        </div>
                      </div>

                      {/* Detailed Breakdown */}
                      <div className="rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] p-3 space-y-1.5 text-[12px]">
                        <div className="flex justify-between">
                          <span className="text-[var(--tadbir-text-muted)]">کل فاکتورهای صادرشده</span>
                          <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                            {formatToman(item.issuedRevenueToman)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[var(--tadbir-text-muted)]">مانده تسویه‌نشده (فاقد پورسانت)</span>
                          <span className="tabular-nums text-[var(--tadbir-warning-fg)]">
                            {formatToman(item.unsettledRevenueToman)}
                          </span>
                        </div>
                        <div className="flex justify-between pt-1.5 border-t border-[var(--tadbir-border-subtle)]">
                          <span className="text-[var(--tadbir-text-secondary)]">نرخ پورسانت اعمال‌شده</span>
                          <span className="tabular-nums font-semibold text-[var(--tadbir-primary-text)]">
                            {formatPersianNumber(item.appliedRatePercent)}٪{' '}
                            {item.acceleratorTriggered ? '(نرخ تشویقی فعال)' : '(نرخ پایه)'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-[var(--tadbir-text-muted)]">پورسانت قابل پرداخت</p>
                        <p className="text-[16px] font-bold text-[var(--tadbir-success-fg)] tabular-nums">
                          {formatToman(item.payableCommissionToman)}
                        </p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Send className="w-3.5 h-3.5" />}
                        onClick={() =>
                          applyCommissionToPayroll(item.staffId, item.payableCommissionToman)
                        }
                      >
                        انتقال به فیش حقوقی
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: PETTY CASH & STAFF ADVANCES */}
        {activeTab === 'petty_cash' && (
          <section className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                  دفتر تنخواه، اسناد هزینه و مساعده‌های پرسنلی
                </h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  هر مساعده به‌طور خودکار در فیش حقوقی باز کارمند به عنوان کسورات لحاظ و در حساب مالی ثبت می‌شود.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setPettyModalOpen(true)}
              >
                ثبت سند جدید
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[820px]">
                <thead>
                  <tr className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-right text-[12px] font-semibold text-[var(--tadbir-text-secondary)]">
                    <th className="py-3 px-4">کد و تاریخ</th>
                    <th className="py-3 px-3">کارمند</th>
                    <th className="py-3 px-3">نوع سند و شرح</th>
                    <th className="py-3 px-3">حساب مالی متصل</th>
                    <th className="py-3 px-3 text-left">مبلغ</th>
                    <th className="py-3 px-3">وضعیت تسویه</th>
                    <th className="py-3 px-4 text-left">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--tadbir-border-subtle)] text-[13px]">
                  {pettyCashEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-[var(--tadbir-glass-subtle)]">
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-[12px] font-semibold text-[var(--tadbir-primary-text)] block">
                          {entry.code}
                        </span>
                        <span className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                          {entry.dateJalali}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-medium text-[var(--tadbir-text-primary)]">{entry.staffName}</td>
                      <td className="py-3.5 px-3">
                        <p className="font-medium text-[var(--tadbir-text-primary)]">{entry.title}</p>
                        <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                          {PETTY_TYPE_LABELS[entry.entryType]}
                          {entry.costCenterName ? ` · مرکز هزینه: ${entry.costCenterName}` : ''}
                          {entry.receiptRef ? ` · رسید ${entry.receiptRef}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-[12.5px] text-[var(--tadbir-text-secondary)]">
                        {entry.accountName}
                      </td>
                      <td className="py-3.5 px-3 text-left tabular-nums font-semibold text-[var(--tadbir-text-primary)]">
                        {formatToman(entry.amount)}
                      </td>
                      <td className="py-3.5 px-3">
                        <StatusText
                          tone={
                            entry.status === 'settled' || entry.status === 'deducted_from_payroll'
                              ? 'success'
                              : 'warning'
                          }
                          label={
                            entry.status === 'deducted_from_payroll'
                              ? 'کسرشده از حقوق'
                              : entry.status === 'settled'
                                ? 'تسویه‌شده'
                                : 'باز (در انتظار تسویه)'
                          }
                        />
                      </td>
                      <td className="py-3.5 px-4 text-left">
                        {entry.status === 'open' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<CheckCircle2 className="w-3.5 h-3.5 text-[var(--tadbir-success-fg)]" />}
                            onClick={() => settlePettyCashEntry(entry.id, 'settled')}
                          >
                            ثبت تسویه
                          </Button>
                        ) : (
                          <span className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                            {entry.settledAtJalali ?? '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 4: OPERATIONAL PRODUCTIVITY REPORT */}
        {activeTab === 'productivity' && (
          <div className="space-y-5">
            <section className="woodsy-card p-5">
              <div className="pb-3 mb-4 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                    مقایسه امتیاز بهره‌وری عملیاتی اعضای تیم
                  </h2>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                    ترکیب وزن‌دار نرخ تکمیل وظایف (۴۵٪)، نرخ وصول مطالبات (۴۰٪) و دقت ثبت اسناد (۱۵٪)
                  </p>
                </div>
                <Users className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              </div>

              <div className="h-[240px]" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={productivityMetrics}
                    margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--tadbir-border)" vertical={false} />
                    <XAxis
                      dataKey="staffName"
                      tick={{ fill: '#3A4458', fontSize: 12, fontFamily: 'Vazirmatn' }}
                      axisLine={{ stroke: 'var(--tadbir-border)' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tickFormatter={(v: number) => formatPersianNumber(v)}
                      tick={{ fill: 'var(--tadbir-text-muted)', fontSize: 11, fontFamily: 'Vazirmatn' }}
                      axisLine={false}
                      tickLine={false}
                      width={34}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload as (typeof productivityMetrics)[number];
                        return (
                          <div
                            dir="rtl"
                            className="bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-control-border)] rounded-xl px-3.5 py-2.5 shadow-md text-[12px] space-y-1"
                          >
                            <p className="font-bold text-[var(--tadbir-text-primary)]">{row.staffName}</p>
                            <p className="text-[var(--tadbir-primary-text)] tabular-nums">
                              امتیاز کل بهره‌وری: {formatPersianNumber(row.productivityScore)} از ۱۰۰
                            </p>
                            <p className="text-[var(--tadbir-success-fg)] tabular-nums">
                              نرخ تکمیل وظایف: {formatPersianNumber(row.taskCompletionRate)}٪
                            </p>
                            <p className="text-[var(--tadbir-text-secondary)] tabular-nums">
                              نرخ وصول مطالبات: {formatPersianNumber(row.receivableCollectionRate)}٪
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="productivityScore"
                      name="امتیاز بهره‌وری"
                      fill="var(--tadbir-primary)"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={42}
                    />
                    <Bar
                      dataKey="receivableCollectionRate"
                      name="وصول مطالبات"
                      fill="#1D7A56"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={42}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="woodsy-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse min-w-[760px]">
                  <thead>
                    <tr className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-right text-[12px] font-semibold text-[var(--tadbir-text-secondary)]">
                      <th className="py-3 px-4">کارمند</th>
                      <th className="py-3 px-3">واحد</th>
                      <th className="py-3 px-3 text-center">وظایف تکمیل‌شده</th>
                      <th className="py-3 px-3 text-center">سرعت/نرخ وصول مطالبات</th>
                      <th className="py-3 px-3 text-center">نرخ خطا یا تغییر دستی</th>
                      <th className="py-3 px-4 text-left">امتیاز نهایی</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--tadbir-border-subtle)] text-[13px]">
                    {productivityMetrics.map((m) => (
                      <tr key={m.staffId} className="hover:bg-[var(--tadbir-glass-subtle)]">
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[var(--tadbir-text-primary)]">{m.staffName}</p>
                          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">{m.roleTitle}</p>
                        </td>
                        <td className="py-3.5 px-3 text-[var(--tadbir-text-secondary)]">{m.department}</td>
                        <td className="py-3.5 px-3 text-center tabular-nums">
                          {formatPersianNumber(m.tasksCompleted)} از {formatPersianNumber(m.tasksAssigned)}{' '}
                          <span className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                            ({formatPersianNumber(m.taskCompletionRate)}٪)
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-center tabular-nums font-medium text-[var(--tadbir-success-fg)]">
                          {formatPersianNumber(m.receivableCollectionRate)}٪
                        </td>
                        <td className="py-3.5 px-3 text-center tabular-nums">
                          <span
                            className={
                              m.registrationErrorRate > 8 ? 'text-[var(--tadbir-error-fg)] font-semibold' : 'text-[var(--tadbir-text-secondary)]'
                            }
                          >
                            {formatPersianNumber(m.registrationErrorRate)}٪
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-left">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-xl bg-[var(--tadbir-glass-subtle)] text-[var(--tadbir-text-primary)] font-bold tabular-nums text-[12.5px]">
                            {formatPersianNumber(m.productivityScore)} / ۱۰۰
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </AnimatedTabPanel>

      {/* MODAL 1: EDIT PAYSLIP */}
      <Modal
        open={Boolean(editingPayroll)}
        onClose={() => setEditingPayroll(null)}
        title={`ویرایش فیش حقوقی — ${editingPayroll?.staffName ?? ''}`}
        subtitle="جزئیات حقوق پایه، اضافه‌کار، پاداش، پورسانت و کسورات را تنظیم کنید."
        size="lg"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setEditingPayroll(null)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" type="submit" form="edit-payroll-form">
              ذخیره فیش حقوقی
            </Button>
          </>
        }
      >
        {editingPayroll && (
          <form id="edit-payroll-form" onSubmit={handleSavePayrollEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="حقوق پایه (تومان)">
                <CurrencyInput
                  value={editingPayroll.baseSalary}
                  onChange={(v) => setEditingPayroll({ ...editingPayroll, baseSalary: v })}
                />
              </Field>
              <Field label="اضافه‌کار (تومان)">
                <CurrencyInput
                  value={editingPayroll.overtimeAmount}
                  onChange={(v) => setEditingPayroll({ ...editingPayroll, overtimeAmount: v })}
                />
              </Field>
              <Field label="پاداش عملکردی (تومان)">
                <CurrencyInput
                  value={editingPayroll.bonusAmount}
                  onChange={(v) => setEditingPayroll({ ...editingPayroll, bonusAmount: v })}
                />
              </Field>
              <Field label="پورسانت فروش (تومان)">
                <CurrencyInput
                  value={editingPayroll.commissionAmount}
                  onChange={(v) => setEditingPayroll({ ...editingPayroll, commissionAmount: v })}
                />
              </Field>
              <Field label="بیمه سهم کارمند (تومان)">
                <CurrencyInput
                  value={editingPayroll.insuranceDeduction}
                  onChange={(v) => setEditingPayroll({ ...editingPayroll, insuranceDeduction: v })}
                />
              </Field>
              <Field label="کسر مساعده (تومان)">
                <CurrencyInput
                  value={editingPayroll.advanceDeduction}
                  onChange={(v) => setEditingPayroll({ ...editingPayroll, advanceDeduction: v })}
                />
              </Field>
            </div>

            <div className="p-4 rounded-2xl bg-[#F5F8FE] border border-[#D4DFEE] flex items-center justify-between">
              <span className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">
                خالص قابل پرداخت محاسبه‌شده
              </span>
              <span className="text-[18px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
                {formatToman(calculatePayrollNetPay(editingPayroll))}
              </span>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL 2: PAY PAYSLIP FROM FINANCIAL ACCOUNT */}
      <Modal
        open={Boolean(payingPayroll)}
        onClose={() => setPayingPayroll(null)}
        title={`پرداخت حقوق ${payingPayroll?.staffName ?? ''}`}
        subtitle="با تأیید پرداخت، موجودی حساب بانکی کسر شده و تراکنش هزینه حقوق ثبت می‌گردد."
        size="md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setPayingPayroll(null)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" type="submit" form="pay-payroll-form">
              تأیید و پرداخت حقوق
            </Button>
          </>
        }
      >
        {payingPayroll && (
          <form id="pay-payroll-form" onSubmit={handleConfirmPayPayroll} className="space-y-4">
            {payErr && (
              <p className="text-[12.5px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] rounded-xl px-3 py-2">
                {payErr}
              </p>
            )}
            <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] flex items-center justify-between">
              <span className="text-[12.5px] text-[var(--tadbir-text-secondary)]">مبلغ خالص قابل واریز</span>
              <span className="text-[17px] font-bold text-[var(--tadbir-success-fg)] tabular-nums">
                {formatToman(payingPayroll.netPayable)}
              </span>
            </div>

            <Field label="حساب بانکی پرداخت‌کننده" required>
              <CustomSelect
                value={payAccountId}
                onChange={setPayAccountId}
                options={financialAccounts.map((a) => ({
                  value: a.id,
                  label: `${a.bankName} — مانده ${formatToman(a.balanceToman)}`,
                }))}
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="تاریخ واریز" required>
                <JalaliDatePicker value={payDate} onChange={setPayDate} />
              </Field>
              <Field label="شماره پیگیری پایا / شبا">
                <Input
                  dir="ltr"
                  className="text-left font-mono"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="PAY-1404-..."
                />
              </Field>
            </div>

            <Field label="یادداشت حسابداری">
              <Textarea
                rows={2}
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="مثلاً: واریز حقوق آبان‌ماه به حساب شبا"
              />
            </Field>
          </form>
        )}
      </Modal>

      {/* MODAL 3: EDIT SALES KPI TARGET */}
      <Modal
        open={Boolean(editingTarget)}
        onClose={() => setEditingTarget(null)}
        title={`تنظیم هدف فروش و پورسانت — ${editingTarget?.staffName ?? ''}`}
        size="md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setEditingTarget(null)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" type="submit" form="edit-target-form">
              ذخیره هدف فروش
            </Button>
          </>
        }
      >
        {editingTarget && (
          <form id="edit-target-form" onSubmit={handleSaveTarget} className="space-y-4">
            <Field label="کانال تحت پوشش">
              <CustomSelect
                value={editingTarget.channelScope}
                onChange={(v) =>
                  setEditingTarget({
                    ...editingTarget,
                    channelScope: v as SalesTargetRule['channelScope'],
                  })
                }
                options={[
                  { value: 'wholesale', label: 'فروش عمده و همکاران' },
                  { value: 'retail', label: 'فروش حضوری و خرده‌فروشی' },
                  { value: 'all', label: 'کل کانال‌های فروش' },
                ]}
              />
            </Field>
            <Field label="هدف فروش تسویه‌شده ماهانه (تومان)">
              <CurrencyInput
                value={editingTarget.monthlyTargetToman}
                onChange={(v) => setEditingTarget({ ...editingTarget, monthlyTargetToman: v })}
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="نرخ پایه (٪)">
                <Input
                  type="number"
                  step="0.5"
                  dir="ltr"
                  value={String(editingTarget.baseCommissionPercent)}
                  onChange={(e) =>
                    setEditingTarget({
                      ...editingTarget,
                      baseCommissionPercent: Number(e.target.value) || 0,
                    })
                  }
                />
              </Field>
              <Field label="نرخ تشویقی (٪)">
                <Input
                  type="number"
                  step="0.5"
                  dir="ltr"
                  value={String(editingTarget.acceleratorPercent)}
                  onChange={(e) =>
                    setEditingTarget({
                      ...editingTarget,
                      acceleratorPercent: Number(e.target.value) || 0,
                    })
                  }
                />
              </Field>
              <Field label="آستانه تشویقی (٪)">
                <Input
                  type="number"
                  dir="ltr"
                  value={String(editingTarget.acceleratorThresholdPercent)}
                  onChange={(e) =>
                    setEditingTarget({
                      ...editingTarget,
                      acceleratorThresholdPercent: Number(e.target.value) || 100,
                    })
                  }
                />
              </Field>
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="text-[13px] text-[var(--tadbir-text-secondary)]">طرح پورسانت فعال باشد</span>
              <ToggleSwitch
                checked={editingTarget.active}
                onChange={(checked) => setEditingTarget({ ...editingTarget, active: checked })}
                ariaLabel="فعال بودن طرح پورسانت"
              />
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL 4: NEW PETTY CASH / ADVANCE */}
      <Modal
        open={pettyModalOpen}
        onClose={() => setPettyModalOpen(false)}
        title="ثبت مساعده پرسنلی، شارژ تنخواه یا سند هزینه"
        subtitle="مبلغ بلافاصله از حساب انتخابی کسر و در دفتر هزینه‌ها ثبت می‌شود."
        size="md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setPettyModalOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" type="submit" form="petty-cash-form">
              ثبت سند و اتصال به حساب
            </Button>
          </>
        }
      >
        <form id="petty-cash-form" onSubmit={handleCreatePettyCash} className="space-y-4">
          {pcErr && (
            <p className="text-[12.5px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] rounded-xl px-3 py-2">
              {pcErr}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="نوع سند" required>
              <CustomSelect
                value={pcType}
                onChange={(v) => setPcType(v as PettyCashEntryType)}
                options={[
                  { value: 'advance', label: 'مساعده حقوق (کسر خودکار از فیش)' },
                  { value: 'petty_cash_imprest', label: 'شارژ تنخواه عملیاتی' },
                  { value: 'expense_voucher', label: 'سند هزینه / فاکتور تنخواه' },
                ]}
              />
            </Field>
            <Field label="کارمند ذینفع / تنخواه‌دار" required>
              <CustomSelect
                value={pcStaffId}
                onChange={setPcStaffId}
                options={staffUsers.map((u) => ({ value: u.id, label: u.fullName }))}
              />
            </Field>
          </div>
          <Field label="شرح سند" required>
            <Input
              value={pcTitle}
              onChange={(e) => setPcTitle(e.target.value)}
              placeholder="مثلاً: خرید لوازم بسته‌بندی یا مساعده میانه ماه"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="مبلغ (تومان)" required>
              <CurrencyInput value={pcAmount} onChange={setPcAmount} />
            </Field>
            <Field label="تاریخ سند" required>
              <JalaliDatePicker value={pcDate} onChange={setPcDate} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="حساب مالی پرداخت‌کننده" required>
              <CustomSelect
                value={pcAccountId}
                onChange={setPcAccountId}
                options={financialAccounts.map((a) => ({ value: a.id, label: a.name }))}
              />
            </Field>
            <Field label="شماره رسید / فاکتور">
              <Input
                dir="ltr"
                className="text-left font-mono"
                value={pcReceipt}
                onChange={(e) => setPcReceipt(e.target.value)}
                placeholder="VCH-..."
              />
            </Field>
          </div>
          <Field label="مرکز هزینه مرتبط (Cost Center)">
            <CustomSelect
              value={pcCostCenterId}
              onChange={setPcCostCenterId}
              ariaLabel="مرکز هزینه مرتبط"
              options={[
                { value: 'none', label: 'بدون تخصیص به مرکز هزینه' },
                ...costCenters
                  .filter((c) => c.active)
                  .map((c) => ({ value: c.id, label: `${c.name} (${c.code})` })),
              ]}
            />
          </Field>
          <Field label="توضیحات">
            <Textarea rows={2} value={pcNote} onChange={(e) => setPcNote(e.target.value)} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
