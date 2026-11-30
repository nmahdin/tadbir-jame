import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  Plus,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { AdvancedDataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { CurrencyInput, Field, Input, Textarea } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Modal } from '../../components/ui/Modal';
import { StatusText } from '../../components/ui/StateViews';
import { useAdminStore } from '../../services/store';
import { CURRENT_JALALI_TODAY, isJalaliDateInRange } from '../../domain/jalali';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import type { FinancialTransaction } from '../../domain/types';

export function FinancePage({
  filterType = 'all',
}: {
  filterType: 'all' | 'receipt' | 'payment' | 'expense' | 'accounts';
}) {
  const {
    transactions,
    financialAccounts,
    costCenters,
    parties,
    recordFinancialTransaction,
    settleTransaction,
    transferBetweenAccounts,
  } = useAdminStore();

  const [typeFilter, setTypeFilter] = useState<'all' | 'receipt' | 'payment' | 'expense'>(
    filterType === 'accounts' ? 'all' : filterType
  );
  const [accountFilter, setAccountFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'settled' | 'pending'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [selectedTx, setSelectedTx] = useState<FinancialTransaction | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Quick transfer modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [fromAccId, setFromAccId] = useState(financialAccounts[0]?.id ?? '');
  const [toAccId, setToAccId] = useState(financialAccounts[1]?.id ?? '');
  const [transferAmt, setTransferAmt] = useState(0);
  const [transferDate, setTransferDate] = useState(CURRENT_JALALI_TODAY);
  const [transferNote, setTransferNote] = useState('');
  const [transferErr, setTransferErr] = useState<string | null>(null);

  // Create transaction modal form
  const [newType, setNewType] = useState<FinancialTransaction['type']>('receipt');
  const [newTitle, setNewTitle] = useState('');
  const [newPartyName, setNewPartyName] = useState(parties[0]?.name ?? '');
  const [newAccountName, setNewAccountName] = useState(financialAccounts[0]?.name ?? '');
  const [newAmount, setNewAmount] = useState(0);
  const [newFee, setNewFee] = useState(0);
  const [newMethod, setNewMethod] = useState('انتقال بانکی (پایا/ساتنا)');
  const [newCategory, setNewCategory] = useState('دریافتی فروش');
  const [newDate, setNewDate] = useState(CURRENT_JALALI_TODAY);
  const [newRef, setNewRef] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newStatus, setNewStatus] = useState<FinancialTransaction['status']>('settled');
  const [newCostCenterId, setNewCostCenterId] = useState<string>(costCenters[0]?.id ?? 'none');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveType = filterType === 'all' || filterType === 'accounts' ? typeFilter : filterType;

  const summary = useMemo(() => {
    const receipts = transactions
      .filter((t) => t.type === 'receipt')
      .reduce((s, t) => s + t.amount, 0);
    const payments = transactions
      .filter((t) => t.type === 'payment')
      .reduce((s, t) => s + t.amount, 0);
    const expenses = transactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const totalFees = transactions.reduce((s, t) => s + (t.feeToman ?? 0), 0);
    const pendingList = transactions.filter((t) => t.status === 'pending');
    const totalBalance = financialAccounts.reduce((s, a) => s + a.balanceToman, 0);
    return {
      receipts,
      payments,
      expenses,
      totalFees,
      pendingList,
      netCashflow: receipts - payments - expenses,
      totalBalance,
    };
  }, [transactions, financialAccounts]);

  const methodBreakdown = useMemo(() => {
    const map = new Map<string, { amount: number; count: number }>();
    transactions.forEach((tr) => {
      const key = tr.methodLabel || 'انتقال بانکی';
      const cur = map.get(key) ?? { amount: 0, count: 0 };
      cur.amount += tr.amount;
      cur.count += 1;
      map.set(key, cur);
    });
    const total = Array.from(map.values()).reduce((s, v) => s + v.amount, 0) || 1;
    return Array.from(map.entries())
      .map(([label, stats]) => ({
        label,
        amount: stats.amount,
        count: stats.count,
        percent: Math.round((stats.amount / total) * 100),
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 4);
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tr) => {
      if (effectiveType !== 'all' && tr.type !== effectiveType) return false;
      if (accountFilter !== 'all' && tr.accountName !== accountFilter) return false;
      if (statusFilter !== 'all' && tr.status !== statusFilter) return false;
      if (!isJalaliDateInRange(tr.dateJalali, dateFrom, dateTo)) return false;
      if (!q) return true;
      return (
        tr.title.toLowerCase().includes(q) ||
        tr.partyName.toLowerCase().includes(q) ||
        tr.referenceCode.toLowerCase().includes(q) ||
        tr.accountName.toLowerCase().includes(q) ||
        (tr.categoryLabel ?? '').toLowerCase().includes(q)
      );
    });
  }, [transactions, effectiveType, accountFilter, statusFilter, dateFrom, dateTo, search]);

  const accountChartData = useMemo(
    () =>
      financialAccounts.map((acc) => ({
        name: acc.bankName,
        inflow: acc.monthlyInflow,
        outflow: acc.monthlyOutflow,
      })),
    [financialAccounts]
  );

  const handleRefresh = () => {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 450);
  };

  const handleCreateTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setFormError('عنوان تراکنش را وارد کنید.');
      return;
    }
    if (newAmount <= 0) {
      setFormError('مبلغ تراکنش باید بیشتر از صفر باشد.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    window.setTimeout(() => {
      const selectedCc =
        newType !== 'receipt' && newCostCenterId !== 'none'
          ? costCenters.find((c) => c.id === newCostCenterId)
          : undefined;
      recordFinancialTransaction({
        dateJalali: newDate || CURRENT_JALALI_TODAY,
        type: newType,
        title: newTitle.trim(),
        partyName: newPartyName.trim() || 'متفرقه',
        accountName: newAccountName,
        amount: newAmount,
        feeToman: newFee,
        methodLabel: newMethod,
        categoryLabel: newCategory,
        costCenterId: selectedCc?.id,
        costCenterName: selectedCc?.name,
        referenceCode: newRef.trim() || `TR-${Date.now().toString().slice(-5)}`,
        status: newStatus,
        notes: newNotes.trim() || undefined,
      });
      setSubmitting(false);
      setCreateOpen(false);
      setNewTitle('');
      setNewAmount(0);
      setNewFee(0);
      setNewRef('');
      setNewNotes('');
    }, 250);
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = transferBetweenAccounts({
      fromAccountId: fromAccId,
      toAccountId: toAccId,
      amount: transferAmt,
      dateJalali: transferDate,
      note: transferNote,
    });
    if (!res.ok) {
      setTransferErr(res.error ?? 'خطا در انتقال وجه.');
      return;
    }
    setTransferOpen(false);
    setTransferAmt(0);
    setTransferNote('');
    setTransferErr(null);
  };

  const columns = useMemo<DataTableColumn<FinancialTransaction>[]>(
    () => [
      {
        id: 'date',
        header: 'تاریخ',
        sortable: true,
        sortValue: (tr) => tr.dateJalali,
        csvValue: (tr) => tr.dateJalali,
        render: (tr) => (
          <span className="tabular-nums text-[var(--tadbir-text-secondary)] whitespace-nowrap">{tr.dateJalali}</span>
        ),
      },
      {
        id: 'title',
        header: 'شرح تراکنش و طرف حساب',
        sortable: true,
        sortValue: (tr) => tr.title,
        csvValue: (tr) => `${tr.title} (${tr.partyName})`,
        render: (tr) => (
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                tr.type === 'receipt'
                  ? 'bg-[#ECF7F2] text-[var(--tadbir-success-fg)]'
                  : tr.type === 'payment'
                    ? 'bg-[var(--tadbir-glass-subtle)] text-[var(--tadbir-primary-text)]'
                    : 'bg-[#FDF6E9] text-[var(--tadbir-warning-fg)]'
              }`}
            >
              {tr.type === 'receipt' ? (
                <ArrowDownLeft className="w-4 h-4" />
              ) : (
                <ArrowUpRight className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0">
              <p className="font-medium text-[var(--tadbir-text-primary)] truncate">{tr.title}</p>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">
                {tr.partyName}
                {tr.relatedDocNumber ? ` · سند ${tr.relatedDocNumber}` : ''}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: 'category',
        header: 'دسته‌بندی و روش',
        sortable: true,
        sortValue: (tr) => tr.categoryLabel ?? '',
        csvValue: (tr) => `${tr.categoryLabel ?? ''} - ${tr.methodLabel ?? ''}`,
        render: (tr) => (
          <div className="min-w-0">
            <p className="text-[12.5px] text-[var(--tadbir-text-primary)] truncate">{tr.categoryLabel || 'عمومی'}</p>
            <p className="text-[11px] text-[var(--tadbir-text-muted)] truncate">{tr.methodLabel || 'انتقال بانکی'}</p>
          </div>
        ),
      },
      {
        id: 'account',
        header: 'حساب بانکی / صندوق',
        sortable: true,
        sortValue: (tr) => tr.accountName,
        csvValue: (tr) => tr.accountName,
        render: (tr) =>
          tr.accountId ? (
            <Link
              to={`/finance/accounts/${tr.accountId}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[var(--tadbir-primary-text)] hover:underline text-[12.5px]"
            >
              {tr.accountName}
            </Link>
          ) : (
            <span className="text-[var(--tadbir-text-secondary)] text-[12.5px]">{tr.accountName}</span>
          ),
      },
      {
        id: 'reference',
        header: 'کد پیگیری',
        defaultHidden: true,
        csvValue: (tr) => tr.referenceCode,
        render: (tr) => (
          <span className="font-mono text-[12px] text-[var(--tadbir-text-secondary)]">{tr.referenceCode}</span>
        ),
      },
      {
        id: 'fee',
        header: 'کارمزد',
        defaultHidden: true,
        align: 'left',
        csvValue: (tr) => tr.feeToman ?? 0,
        render: (tr) => (
          <span className="tabular-nums text-[12px] text-[var(--tadbir-text-muted)]">
            {tr.feeToman ? formatToman(tr.feeToman) : '۰'}
          </span>
        ),
      },
      {
        id: 'amount',
        header: 'مبلغ (تومان)',
        align: 'left',
        sortable: true,
        sortValue: (tr) => tr.amount,
        csvValue: (tr) => tr.amount,
        render: (tr) => (
          <span
            className={`font-semibold tabular-nums whitespace-nowrap inline-flex items-center gap-1 ${
              tr.type === 'receipt' ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-text-primary)]'
            }`}
          >
            <span dir="ltr">
              {tr.type === 'receipt' ? '+' : '−'}
              {formatToman(tr.amount, { withUnit: false })}
            </span>
            <span className="text-[11.5px] font-normal text-[var(--tadbir-text-muted)]">تومان</span>
          </span>
        ),
      },
      {
        id: 'status',
        header: 'وضعیت',
        sortable: true,
        sortValue: (tr) => tr.status,
        csvValue: (tr) => (tr.status === 'settled' ? 'تسویه‌شده' : 'در انتظار'),
        render: (tr) => (
          <StatusText
            tone={tr.status === 'settled' ? 'success' : 'warning'}
            label={tr.status === 'settled' ? 'تسویه‌شده' : 'در انتظار تأیید'}
          />
        ),
      },
      {
        id: 'actions',
        header: 'جزئیات',
        align: 'left',
        render: (tr) => (
          <Button
            variant="ghost"
            size="sm"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedTx(tr);
            }}
          >
            مشاهده
          </Button>
        ),
      },
    ],
    []
  );

  const pageTitle =
    filterType === 'accounts'
      ? 'حساب‌های مالی و نقدینگی'
      : filterType === 'receipt'
        ? 'دریافت‌های مالی'
        : filterType === 'payment'
          ? 'پرداخت‌ها به تأمین‌کنندگان'
          : filterType === 'expense'
            ? 'هزینه‌های عملیاتی'
            : 'تراکنش‌ها و جریان نقدی';

  const resolvedRelatedDocUrl = (tx: FinancialTransaction): string | null => {
    if (!tx.relatedDocId) return null;
    if (tx.relatedDocType === 'sales_invoice') return `/sales/invoices/${tx.relatedDocId}`;
    if (tx.relatedDocType === 'purchase_invoice') return `/purchasing/invoices/${tx.relatedDocId}`;
    if (tx.relatedDocType === 'transfer') return `/finance/accounts/${tx.relatedDocId}`;
    return null;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={pageTitle}
        subtitle="مدیریت یکپارچه دریافت‌ها، پرداخت‌ها، هزینه‌ها، مغایرت‌گیری و مانده حساب‌های بانکی وودزی تویز."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={handleRefresh}
            >
              بروزرسانی
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowLeftRight className="w-3.5 h-3.5" />}
              onClick={() => {
                setTransferErr(null);
                setTransferOpen(true);
              }}
            >
              انتقال بین‌حسابی
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setCreateOpen(true)}
            >
              ثبت تراکنش جدید
            </Button>
          </div>
        }
      />

      {/* Rich Cashflow KPI Strip — displayed ONLY on the main Financial Transactions page */}
      {filterType === 'all' && (
        <section className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
          <div className="p-5">
            <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">موجودی کل حساب‌ها و صندوق</p>
            <p className="text-[20px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
              {formatToman(summary.totalBalance)}
            </p>
            <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
              در {formatPersianNumber(financialAccounts.length)} حساب فعال · کارمزدها:{' '}
              {formatToman(summary.totalFees)}
            </p>
          </div>

          <div className="p-5">
            <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">مجموع دریافتی‌های دوره</p>
            <p className="text-[20px] font-semibold text-[var(--tadbir-success-fg)] tabular-nums mt-1.5">
              + {formatToman(summary.receipts)}
            </p>
            <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
              واریزی فاکتورهای فروش و درگاه آنلاین
            </p>
          </div>

          <div className="p-5">
            <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">پرداختی به تأمین‌کنندگان</p>
            <p className="text-[20px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums mt-1.5">
              − {formatToman(summary.payments)}
            </p>
            <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
              تسویه خریدهای مواد اولیه و کارگاه‌ها
            </p>
          </div>

          <div className="p-5">
            <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">هزینه‌های عملیاتی</p>
            <p className="text-[20px] font-semibold text-[var(--tadbir-warning-fg)] tabular-nums mt-1.5">
              − {formatToman(summary.expenses)}
            </p>
            <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
              بسته‌بندی، ارسال و عملیات روزمره انبار
            </p>
          </div>
        </section>
      )}

      {/* Pending Reconciliation Banner — shown only on main transactions overview */}
      {filterType === 'all' && summary.pendingList.length > 0 && (
        <section className="woodsy-card p-4 bg-[#FFFDF8] border-[#EEDCB8]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[var(--tadbir-warning-fg)] shrink-0 mt-0.5" />
              <div>
                <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">
                  {formatPersianNumber(summary.pendingList.length)} تراکنش در صف تأیید و مغایرت‌گیری
                  بانکی
                </p>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  با تأیید هر تراکنش، مبلغ آن به‌صورت خودکار در موجودی حساب مالی مرتبط اعمال می‌شود.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {summary.pendingList.slice(0, 2).map((tx) => (
                <Button
                  key={tx.id}
                  variant="secondary"
                  size="sm"
                  icon={<CheckCircle2 className="w-3.5 h-3.5 text-[var(--tadbir-success-fg)]" />}
                  onClick={() => settleTransaction(tx.id)}
                >
                  تأیید {tx.referenceCode} ({formatToman(tx.amount)})
                </Button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Accounts Overview + Inflow/Outflow Chart — shown on Main Transactions & Accounts pages only */}
      {(filterType === 'all' || filterType === 'accounts') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">حساب‌های بانکی و صندوق</h2>
              </div>
              <span className="text-[12px] text-[var(--tadbir-text-muted)]">برای صورت‌حساب کامل روی حساب کلیک کنید</span>
            </div>
            <div className="divide-y divide-[var(--tadbir-border-subtle)]">
              {financialAccounts.map((acc) => {
                const totalFlow = acc.monthlyInflow + acc.monthlyOutflow || 1;
                const inflowPct = Math.round((acc.monthlyInflow / totalFlow) * 100);
                return (
                  <Link
                    key={acc.id}
                    to={`/finance/accounts/${acc.id}`}
                    className="block px-5 py-3.5 hover:bg-[var(--tadbir-surface-hover)] transition-colors group"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-[var(--tadbir-glass-subtle)] text-[var(--tadbir-primary-text)] flex items-center justify-center shrink-0">
                          {acc.type === 'pos' ? (
                            <CreditCard className="w-4 h-4" />
                          ) : (
                            <Building2 className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)] group-hover:text-[var(--tadbir-primary-text)] truncate">
                              {acc.name}
                            </p>
                            <ArrowLeft className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                          </div>
                          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] font-mono mt-0.5">
                            {acc.accountNumber}
                            {acc.lastReconciledJalali ? ` · مغایرت‌گیری ${acc.lastReconciledJalali}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="text-left shrink-0 tabular-nums">
                        <p className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">
                          {formatToman(acc.balanceToman)}
                        </p>
                        <p className="text-[11.5px] text-[var(--tadbir-success-fg)]">
                          ورودی ماه: {formatToman(acc.monthlyInflow)}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-[var(--tadbir-surface-subtle)] rounded-full overflow-hidden flex">
                        <div className="bg-[var(--tadbir-success-fg)] h-full" style={{ width: `${inflowPct}%` }} />
                        <div
                          className="bg-[var(--tadbir-primary)]/50 h-full"
                          style={{ width: `${100 - inflowPct}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums shrink-0">
                        {formatPersianNumber(inflowPct)}٪ ورودی
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-5 woodsy-card p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="pb-3 border-b border-[var(--tadbir-border-subtle)] mb-3">
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                  مقایسه ورودی و خروجی حساب‌ها
                </h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  توزیع جریان نقدی ماه جاری بین حساب‌های اصلی (میلیون تومان)
                </p>
              </div>
              <div className="h-[190px]" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={accountChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--tadbir-border)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: 'var(--tadbir-text-muted)', fontSize: 11.5, fontFamily: 'Vazirmatn' }}
                      axisLine={{ stroke: 'var(--tadbir-border)' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v: number) => formatPersianNumber(Math.round(v / 1_000_000))}
                      tick={{ fill: 'var(--tadbir-text-muted)', fontSize: 11, fontFamily: 'Vazirmatn' }}
                      axisLine={false}
                      tickLine={false}
                      width={36}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div
                            dir="rtl"
                            className="bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-control-border)] rounded-xl px-3.5 py-2.5 shadow-md text-[12px] space-y-1"
                          >
                            <p className="font-semibold text-[var(--tadbir-text-primary)]">{label}</p>
                            <p className="text-[var(--tadbir-success-fg)] tabular-nums">
                              ورودی: {formatToman(Number(payload[0]?.value ?? 0))}
                            </p>
                            <p className="text-[var(--tadbir-primary-text)] tabular-nums">
                              خروجی: {formatToman(Number(payload[1]?.value ?? 0))}
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="inflow"
                      name="ورودی"
                      fill="#1D7A56"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={24}
                    />
                    <Bar
                      dataKey="outflow"
                      name="خروجی"
                      fill="var(--tadbir-primary)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={24}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Payment Method Distribution */}
            <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-2">
              <p className="text-[12px] font-semibold text-[var(--tadbir-text-primary)]">توزیع بر اساس روش پرداخت</p>
              <div className="space-y-1.5">
                {methodBreakdown.map((m) => (
                  <div key={m.label} className="flex items-center justify-between text-[12px] gap-2">
                    <span className="text-[var(--tadbir-text-secondary)] truncate">{m.label}</span>
                    <span className="tabular-nums text-[var(--tadbir-text-primary)] font-medium shrink-0">
                      {formatPersianNumber(m.percent)}٪ · {formatToman(m.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Advanced Transactions DataTable with Animated Tabs */}
      {filterType !== 'accounts' && (
        <div className="space-y-3">
          {filterType === 'all' && (
            <div className="flex items-center justify-between flex-wrap gap-3">
              <AnimatedTabs
                layoutId="finance-type-tabs"
                activeId={typeFilter}
                onChange={(v) => setTypeFilter(v as typeof typeFilter)}
                tabs={[
                  { id: 'all', label: 'همه تراکنش‌ها', count: transactions.length },
                  {
                    id: 'receipt',
                    label: 'دریافتی‌ها',
                    count: transactions.filter((t) => t.type === 'receipt').length,
                  },
                  {
                    id: 'payment',
                    label: 'پرداختی‌ها',
                    count: transactions.filter((t) => t.type === 'payment').length,
                  },
                  {
                    id: 'expense',
                    label: 'هزینه‌ها',
                    count: transactions.filter((t) => t.type === 'expense').length,
                  },
                ]}
              />
            </div>
          )}

          <AnimatedTabPanel tabKey={effectiveType}>
            <AdvancedDataTable
              data={filtered}
              columns={columns}
              getRowId={(tr) => tr.id}
              loading={loading}
              searchValue={search}
              onSearchChange={setSearch}
              searchPlaceholder="جستجو در شرح، طرف حساب، دسته‌بندی یا کد پیگیری..."
              csvFilename="woodsy-transactions.csv"
              onRowClick={(tr) => setSelectedTx(tr)}
              bulkActions={[
                {
                  id: 'settle',
                  label: 'تأیید و تسویه گروهی',
                  variant: 'subtle',
                  icon: <CheckCircle2 className="w-3.5 h-3.5" />,
                  onClick: (rows, clear) => {
                    rows.forEach((r) => {
                      if (r.status !== 'settled') settleTransaction(r.id);
                    });
                    clear();
                  },
                },
              ]}
              toolbarFilters={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-44">
                    <CustomSelect
                      size="sm"
                      value={accountFilter}
                      onChange={setAccountFilter}
                      ariaLabel="فیلتر حساب"
                      options={[
                        { value: 'all', label: 'همه حساب‌ها' },
                        ...financialAccounts.map((a) => ({ value: a.name, label: a.bankName })),
                      ]}
                    />
                  </div>

                  <div className="w-36">
                    <CustomSelect
                      size="sm"
                      value={statusFilter}
                      onChange={(v) => setStatusFilter(v as typeof statusFilter)}
                      ariaLabel="فیلتر وضعیت تسویه"
                      options={[
                        { value: 'all', label: 'همه وضعیت‌ها' },
                        { value: 'settled', label: 'تسویه‌شده' },
                        { value: 'pending', label: 'در انتظار' },
                      ]}
                    />
                  </div>

                  <div className="w-36">
                    <JalaliDatePicker
                      size="sm"
                      value={dateFrom}
                      onChange={setDateFrom}
                      clearable
                      placeholder="از تاریخ..."
                      ariaLabel="از تاریخ شمسی"
                    />
                  </div>

                  <div className="w-36">
                    <JalaliDatePicker
                      size="sm"
                      value={dateTo}
                      onChange={setDateTo}
                      clearable
                      placeholder="تا تاریخ..."
                      ariaLabel="تا تاریخ شمسی"
                    />
                  </div>
                </div>
              }
              footerSummary={
                <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                  جمع فیلترشده: {formatToman(filtered.reduce((s, r) => s + r.amount, 0))}
                </span>
              }
            />
          </AnimatedTabPanel>
        </div>
      )}

      {/* Rich Transaction Detail Modal */}
      <Modal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="جزئیات کامل سند تراکنش مالی"
        subtitle={
          selectedTx
            ? `کد پیگیری: ${selectedTx.referenceCode}${
                selectedTx.relatedDocNumber ? ` · سند مرجع: ${selectedTx.relatedDocNumber}` : ''
              }`
            : undefined
        }
        size="lg"
        footer={
          <div className="flex items-center gap-2">
            {selectedTx && selectedTx.status === 'pending' && (
              <Button
                variant="primary"
                size="sm"
                icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                onClick={() => {
                  settleTransaction(selectedTx.id);
                  setSelectedTx({ ...selectedTx, status: 'settled' });
                }}
              >
                تأیید و اعمال در مانده حساب
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => setSelectedTx(null)}>
              بستن
            </Button>
          </div>
        }
      >
        {selectedTx && (
          <div className="space-y-5 text-[13px]">
            {/* Amount Breakdown Card */}
            <div className="p-4 rounded-2xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">مبلغ اصلی تراکنش</p>
                <p
                  className={`text-[18px] font-bold tabular-nums mt-0.5 ${
                    selectedTx.type === 'receipt' ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-text-primary)]'
                  }`}
                >
                  {selectedTx.type === 'receipt' ? '+' : '−'} {formatToman(selectedTx.amount)}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">کارمزد بانکی / درگاه</p>
                <p className="text-[15px] font-semibold text-[var(--tadbir-text-secondary)] tabular-nums mt-0.5">
                  {selectedTx.feeToman ? formatToman(selectedTx.feeToman) : '۰ تومان'}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">اثر خالص بر مانده حساب</p>
                <p className="text-[15px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums mt-0.5">
                  {selectedTx.type === 'receipt' ? '+' : '−'}{' '}
                  {formatToman(
                    selectedTx.amount + (selectedTx.type === 'receipt' ? 0 : selectedTx.feeToman ?? 0)
                  )}
                </p>
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">شرح تراکنش</p>
                <p className="font-medium text-[var(--tadbir-text-primary)] mt-0.5">{selectedTx.title}</p>
              </div>
              <div>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">وضعیت تسویه</p>
                <div className="mt-0.5">
                  <StatusText
                    tone={selectedTx.status === 'settled' ? 'success' : 'warning'}
                    label={selectedTx.status === 'settled' ? 'تسویه‌شده و اعمال‌شده' : 'در انتظار تأیید'}
                  />
                </div>
              </div>
              <div>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">طرف حساب / ذینفع</p>
                {selectedTx.partyId ? (
                  <Link
                    to={`/parties/${selectedTx.partyId}`}
                    onClick={() => setSelectedTx(null)}
                    className="font-medium text-[var(--tadbir-primary-text)] hover:underline mt-0.5 inline-flex items-center gap-1"
                  >
                    <span>{selectedTx.partyName}</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                ) : (
                  <p className="font-medium text-[var(--tadbir-text-primary)] mt-0.5">{selectedTx.partyName}</p>
                )}
              </div>
              <div>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">حساب بانکی / صندوق</p>
                {selectedTx.accountId ? (
                  <Link
                    to={`/finance/accounts/${selectedTx.accountId}`}
                    onClick={() => setSelectedTx(null)}
                    className="font-medium text-[var(--tadbir-primary-text)] hover:underline mt-0.5 inline-flex items-center gap-1"
                  >
                    <span>{selectedTx.accountName}</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                ) : (
                  <p className="font-medium text-[var(--tadbir-text-primary)] mt-0.5">{selectedTx.accountName}</p>
                )}
              </div>
              <div>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">روش پرداخت و دسته‌بندی</p>
                <p className="font-medium text-[var(--tadbir-text-primary)] mt-0.5">
                  {selectedTx.methodLabel || 'انتقال بانکی'} · {selectedTx.categoryLabel || 'عمومی'}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">تاریخ و ثبت‌کننده</p>
                <p className="font-medium text-[var(--tadbir-text-primary)] tabular-nums mt-0.5">
                  {selectedTx.dateJalali} · {selectedTx.recordedBy || 'سعید محمدی'}
                </p>
              </div>
            </div>

            {resolvedRelatedDocUrl(selectedTx) && (
              <div className="p-3.5 rounded-xl bg-[#EEF3FB] border border-[#D4E0F4] flex items-center justify-between gap-3">
                <div>
                  <p className="text-[12px] text-[var(--tadbir-text-secondary)]">سند متصل به این تراکنش</p>
                  <p className="font-mono font-semibold text-[var(--tadbir-primary-text)] mt-0.5">
                    {selectedTx.relatedDocNumber || selectedTx.referenceCode}
                  </p>
                </div>
                <Link
                  to={resolvedRelatedDocUrl(selectedTx)!}
                  onClick={() => setSelectedTx(null)}
                >
                  <Button variant="secondary" size="sm" icon={<ExternalLink className="w-3.5 h-3.5" />}>
                    مشاهده سند مرتبط
                  </Button>
                </Link>
              </div>
            )}

            {selectedTx.notes && (
              <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mb-1">یادداشت و توضیحات حسابداری</p>
                <p className="text-[var(--tadbir-text-primary)] leading-relaxed">{selectedTx.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Quick Inter-Account Transfer Modal */}
      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="انتقال وجه بین حساب‌های بانکی و صندوق"
        subtitle="ثبت هم‌زمان سند برداشت از حساب مبدأ و واریز به حساب مقصد"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTransferOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="finance-transfer-form"
              icon={<ArrowLeftRight className="w-4 h-4" />}
            >
              انجام انتقال
            </Button>
          </>
        }
      >
        <form id="finance-transfer-form" onSubmit={handleTransferSubmit} className="space-y-4">
          {transferErr && (
            <p className="text-[12.5px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] rounded-xl px-3 py-2">
              {transferErr}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="از حساب (مبدأ)" required>
              <CustomSelect
                value={fromAccId}
                onChange={setFromAccId}
                options={financialAccounts.map((a) => ({ value: a.id, label: a.bankName }))}
              />
            </Field>
            <Field label="به حساب (مقصد)" required>
              <CustomSelect
                value={toAccId}
                onChange={setToAccId}
                options={financialAccounts.map((a) => ({ value: a.id, label: a.bankName }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="مبلغ انتقال (تومان)" required>
              <CurrencyInput value={transferAmt} onChange={setTransferAmt} />
            </Field>
            <Field label="تاریخ انتقال" required>
              <JalaliDatePicker value={transferDate} onChange={setTransferDate} />
            </Field>
          </div>
          <Field label="توضیحات">
            <Input
              value={transferNote}
              onChange={(e) => setTransferNote(e.target.value)}
              placeholder="مثلاً: شارژ صندوق تنخواه مرکزی"
            />
          </Field>
        </form>
      </Modal>

      {/* Record New Transaction Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ثبت تراکنش مالی جدید"
        subtitle="دریافت وجه، پرداخت به تأمین‌کننده یا ثبت هزینه عملیاتی جدید"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={submitting}>
              انصراف
            </Button>
            <Button variant="primary" loading={submitting} onClick={handleCreateTransaction}>
              ثبت تراکنش
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateTransaction} className="space-y-4">
          {formError && (
            <p className="text-[12.5px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] rounded-xl px-3 py-2">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="نوع تراکنش" required>
              <CustomSelect
                value={newType}
                onChange={(v) => setNewType(v as FinancialTransaction['type'])}
                ariaLabel="نوع تراکنش"
                options={[
                  { value: 'receipt', label: 'دریافت وجه' },
                  { value: 'payment', label: 'پرداختی' },
                  { value: 'expense', label: 'هزینه عملیاتی' },
                ]}
              />
            </Field>
            <Field label="تاریخ تراکنش" required>
              <JalaliDatePicker value={newDate} onChange={setNewDate} ariaLabel="تاریخ تراکنش" />
            </Field>
          </div>

          <Field label="شرح تراکنش" required>
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="مثلاً: هزینه ارسال مرسولات پست پیشتاز..."
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="مبلغ (تومان)" required>
              <CurrencyInput value={newAmount} onChange={setNewAmount} ariaLabel="مبلغ تراکنش" />
            </Field>
            <Field label="کارمزد بانکی (اختیاری)">
              <CurrencyInput value={newFee} onChange={setNewFee} ariaLabel="کارمزد بانکی" />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="طرف حساب / ذینفع">
              <Input
                value={newPartyName}
                onChange={(e) => setNewPartyName(e.target.value)}
                placeholder="نام مشتری، تأمین‌کننده یا پیمانکار"
              />
            </Field>
            <Field label="حساب بانکی / صندوق">
              <CustomSelect
                value={newAccountName}
                onChange={setNewAccountName}
                ariaLabel="حساب بانکی"
                options={financialAccounts.map((a) => ({ value: a.name, label: a.name }))}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="روش پرداخت">
              <CustomSelect
                value={newMethod}
                onChange={setNewMethod}
                options={[
                  { value: 'انتقال بانکی (پایا/ساتنا)', label: 'انتقال بانکی (پایا/ساتنا)' },
                  { value: 'کارت‌خوان فروشگاهی', label: 'کارت‌خوان فروشگاهی' },
                  { value: 'درگاه اینترنتی شاپرک', label: 'درگاه اینترنتی شاپرک' },
                  { value: 'چک صیادی', label: 'چک صیادی' },
                  { value: 'پرداخت نقدی / تنخواه', label: 'پرداخت نقدی / تنخواه' },
                ]}
              />
            </Field>
            <Field label="دسته‌بندی مالی">
              <CustomSelect
                value={newCategory}
                onChange={setNewCategory}
                options={[
                  { value: 'دریافتی فروش', label: 'دریافتی فروش' },
                  { value: 'تأمین کالا و کارگاه', label: 'تأمین کالا و کارگاه' },
                  { value: 'ارسال و لجستیک', label: 'ارسال و لجستیک' },
                  { value: 'تجهیزات و بسته‌بندی', label: 'تجهیزات و بسته‌بندی' },
                  { value: 'اجاره و هزینه‌های اداری', label: 'اجاره و هزینه‌های اداری' },
                ]}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="شماره پیگیری / فیش">
              <Input
                dir="ltr"
                className="text-left font-mono"
                value={newRef}
                onChange={(e) => setNewRef(e.target.value)}
                placeholder="SH-404-..."
              />
            </Field>
            <Field label="وضعیت تسویه">
              <CustomSelect
                value={newStatus}
                onChange={(v) => setNewStatus(v as FinancialTransaction['status'])}
                ariaLabel="وضعیت تسویه"
                options={[
                  { value: 'settled', label: 'تسویه‌شده' },
                  { value: 'pending', label: 'در انتظار تأیید' },
                ]}
              />
            </Field>
          </div>

          {newType !== 'receipt' && (
            <Field label="مرکز هزینه (Cost Center)">
              <CustomSelect
                value={newCostCenterId}
                onChange={setNewCostCenterId}
                ariaLabel="انتخاب مرکز هزینه"
                options={[
                  { value: 'none', label: 'بدون تخصیص به مرکز هزینه' },
                  ...costCenters
                    .filter((c) => c.active)
                    .map((c) => ({ value: c.id, label: `${c.name} (${c.code})` })),
                ]}
              />
            </Field>
          )}

          <Field label="یادداشت تکمیلی (اختیاری)">
            <Textarea
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="توضیح تکمیلی برای سند حسابداری..."
              className="min-h-[64px]"
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
