import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Plus,
  ShieldCheck,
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
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { CURRENT_JALALI_TODAY, isJalaliDateInRange } from '../../domain/jalali';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import type { FinancialTransaction } from '../../domain/types';
import { useAdminStore } from '../../services/store';

export function AccountDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    financialAccounts,
    transactions,
    transferBetweenAccounts,
    recordFinancialTransaction,
    updateFinancialAccount,
    settleTransaction,
    pushToast,
  } = useAdminStore();

  const account = useMemo(
    () => financialAccounts.find((a) => a.id === id) ?? null,
    [financialAccounts, id]
  );

  const [activeTab, setActiveTab] = useState<'statement' | 'analytics' | 'details'>('statement');
  const [copiedIban, setCopiedIban] = useState(false);

  // Statement filters
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'receipt' | 'payment' | 'expense'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');

  // Transfer modal state
  const [transferOpen, setTransferOpen] = useState(false);
  const [toAccountId, setToAccountId] = useState('');
  const [transferAmount, setTransferAmount] = useState(0);
  const [transferDate, setTransferDate] = useState(CURRENT_JALALI_TODAY);
  const [transferRef, setTransferRef] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [transferError, setTransferError] = useState<string | null>(null);

  // Direct transaction modal state
  const [txOpen, setTxOpen] = useState(false);
  const [txType, setTxType] = useState<FinancialTransaction['type']>('receipt');
  const [txTitle, setTxTitle] = useState('');
  const [txParty, setTxParty] = useState('');
  const [txAmount, setTxAmount] = useState(0);
  const [txFee, setTxFee] = useState(0);
  const [txDate, setTxDate] = useState(CURRENT_JALALI_TODAY);
  const [txMethod, setTxMethod] = useState('انتقال بانکی (پایا/ساتنا)');
  const [txRef, setTxRef] = useState('');
  const [txError, setTxError] = useState<string | null>(null);

  // Account notes edit state
  const [notesDraft, setNotesDraft] = useState(account?.notes ?? '');

  const accountTransactions = useMemo(() => {
    if (!account) return [];
    return transactions.filter(
      (t) => t.accountId === account.id || t.accountName === account.name
    );
  }, [account, transactions]);

  const filteredStatement = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accountTransactions.filter((t) => {
      if (txTypeFilter !== 'all' && t.type !== txTypeFilter) return false;
      if (!isJalaliDateInRange(t.dateJalali, dateFrom, dateTo)) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.partyName.toLowerCase().includes(q) ||
        t.referenceCode.toLowerCase().includes(q)
      );
    });
  }, [accountTransactions, txTypeFilter, dateFrom, dateTo, search]);

  const balanceTrend = useMemo(() => {
    if (!account) return [];
    const sorted = [...accountTransactions].sort((a, b) =>
      a.dateJalali.localeCompare(b.dateJalali)
    );
    let running = account.openingBalanceToman ?? Math.max(0, account.balanceToman - account.monthlyInflow + account.monthlyOutflow);
    const pts = [{ label: 'ابتدای دوره', balance: running }];
    sorted.forEach((tr) => {
      if (tr.status !== 'settled') return;
      running =
        tr.type === 'receipt'
          ? running + tr.amount
          : Math.max(0, running - tr.amount - (tr.feeToman ?? 0));
      pts.push({
        label: tr.dateJalali.slice(5),
        balance: running,
      });
    });
    return pts;
  }, [account, accountTransactions]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { inflow: number; outflow: number; count: number }>();
    accountTransactions.forEach((t) => {
      const cat = t.categoryLabel || 'سایر عملیات';
      const cur = map.get(cat) ?? { inflow: 0, outflow: 0, count: 0 };
      if (t.type === 'receipt') cur.inflow += t.amount;
      else cur.outflow += t.amount;
      cur.count += 1;
      map.set(cat, cur);
    });
    return Array.from(map.entries()).map(([category, stats]) => ({ category, ...stats }));
  }, [accountTransactions]);

  const columns = useMemo<DataTableColumn<FinancialTransaction>[]>(
    () => [
      {
        id: 'date',
        header: 'تاریخ',
        sortable: true,
        sortValue: (t) => t.dateJalali,
        csvValue: (t) => t.dateJalali,
        render: (t) => <span className="tabular-nums text-[var(--tadbir-text-secondary)] whitespace-nowrap">{t.dateJalali}</span>,
      },
      {
        id: 'title',
        header: 'شرح گردش و طرف حساب',
        sortable: true,
        sortValue: (t) => t.title,
        csvValue: (t) => `${t.title} - ${t.partyName}`,
        render: (t) => (
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                t.type === 'receipt'
                  ? 'bg-[#ECF7F2] text-[var(--tadbir-success-fg)]'
                  : t.type === 'payment'
                    ? 'bg-[var(--tadbir-glass-subtle)] text-[var(--tadbir-primary-text)]'
                    : 'bg-[#FDF6E9] text-[var(--tadbir-warning-fg)]'
              }`}
            >
              {t.type === 'receipt' ? (
                <ArrowDownLeft className="w-3.5 h-3.5" />
              ) : (
                <ArrowUpRight className="w-3.5 h-3.5" />
              )}
            </span>
            <div className="min-w-0">
              <p className="font-medium text-[var(--tadbir-text-primary)] truncate">{t.title}</p>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">
                {t.partyName}
                {t.methodLabel ? ` · ${t.methodLabel}` : ''}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: 'category',
        header: 'دسته‌بندی',
        sortable: true,
        sortValue: (t) => t.categoryLabel ?? '',
        csvValue: (t) => t.categoryLabel ?? '',
        render: (t) => (
          <span className="text-[12.5px] text-[var(--tadbir-text-secondary)] whitespace-nowrap">
            {t.categoryLabel || 'عمومی'}
          </span>
        ),
      },
      {
        id: 'reference',
        header: 'شماره مرجع',
        csvValue: (t) => t.referenceCode,
        render: (t) => <span className="font-mono text-[12px] text-[var(--tadbir-text-secondary)]">{t.referenceCode}</span>,
      },
      {
        id: 'amount',
        header: 'مبلغ (تومان)',
        align: 'left',
        sortable: true,
        sortValue: (t) => t.amount,
        csvValue: (t) => t.amount,
        render: (t) => (
          <span
            className={`font-semibold tabular-nums whitespace-nowrap inline-flex items-center gap-1 ${
              t.type === 'receipt' ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-text-primary)]'
            }`}
          >
            <span dir="ltr">
              {t.type === 'receipt' ? '+' : '−'}
              {formatToman(t.amount, { withUnit: false })}
            </span>
            <span className="text-[11px] font-normal text-[var(--tadbir-text-muted)]">تومان</span>
          </span>
        ),
      },
      {
        id: 'status',
        header: 'وضعیت',
        sortable: true,
        sortValue: (t) => t.status,
        csvValue: (t) => (t.status === 'settled' ? 'تسویه‌شده' : 'در انتظار'),
        render: (t) => (
          <div className="flex items-center gap-2">
            <StatusText
              tone={t.status === 'settled' ? 'success' : 'warning'}
              label={t.status === 'settled' ? 'تسویه‌شده' : 'در انتظار'}
            />
            {t.status === 'pending' && (
              <Button
                variant="subtle"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  settleTransaction(t.id);
                }}
              >
                تأیید
              </Button>
            )}
          </div>
        ),
      },
    ],
    [settleTransaction]
  );

  if (!account) {
    return (
      <div className="woodsy-card">
        <EmptyState
          title="حساب مالی موردنظر یافت نشد"
          description="احتمالاً شناسه حساب نادرست است."
          action={
            <Button variant="primary" onClick={() => navigate('/finance/accounts')}>
              بازگشت به حساب‌های مالی
            </Button>
          }
        />
      </div>
    );
  }

  const otherAccounts = financialAccounts.filter((a) => a.id !== account.id);
  const netFlow = account.monthlyInflow - account.monthlyOutflow;

  const handleCopyIban = () => {
    if (!account.iban) return;
    navigator.clipboard?.writeText(account.iban.replace(/\s+/g, '')).catch(() => {});
    setCopiedIban(true);
    pushToast({ tone: 'info', title: 'شماره شبا در کلیپ‌بورد کپی شد' });
    window.setTimeout(() => setCopiedIban(false), 2000);
  };

  const handleOpenTransfer = () => {
    setToAccountId(otherAccounts[0]?.id ?? '');
    setTransferAmount(0);
    setTransferDate(CURRENT_JALALI_TODAY);
    setTransferRef('');
    setTransferNote('');
    setTransferError(null);
    setTransferOpen(true);
  };

  const handleSubmitTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const res = transferBetweenAccounts({
      fromAccountId: account.id,
      toAccountId,
      amount: transferAmount,
      dateJalali: transferDate,
      referenceCode: transferRef,
      note: transferNote,
    });
    if (!res.ok) {
      setTransferError(res.error ?? 'خطا در انتقال وجه.');
      return;
    }
    setTransferOpen(false);
  };

  const handleSubmitDirectTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!txTitle.trim()) {
      setTxError('شرح تراکنش را وارد کنید.');
      return;
    }
    if (txAmount <= 0) {
      setTxError('مبلغ باید بیشتر از صفر باشد.');
      return;
    }
    recordFinancialTransaction({
      dateJalali: txDate || CURRENT_JALALI_TODAY,
      type: txType,
      title: txTitle.trim(),
      partyName: txParty.trim() || 'متفرقه',
      accountId: account.id,
      accountName: account.name,
      amount: txAmount,
      feeToman: txFee,
      methodLabel: txMethod,
      referenceCode: txRef.trim() || `TR-${Date.now().toString().slice(-5)}`,
      status: 'settled',
    });
    setTxOpen(false);
    setTxTitle('');
    setTxParty('');
    setTxAmount(0);
    setTxFee(0);
    setTxRef('');
    setTxError(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={account.name}
        subtitle={`${account.bankName}${account.branchName ? ` · ${account.branchName}` : ''}${
          account.accountHolder ? ` · صاحب حساب: ${account.accountHolder}` : ''
        }`}
        meta={
          <span className="inline-flex items-center gap-2">
            <StatusText
              tone={account.status === 'restricted' ? 'warning' : 'success'}
              label={account.status === 'restricted' ? 'محدودشده' : 'حساب فعال'}
            />
            {account.lastReconciledJalali && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-[var(--tadbir-text-secondary)]">
                  آخرین مغایرت‌گیری: {account.lastReconciledJalali}
                </span>
              </>
            )}
          </span>
        }
        backTo="/finance/accounts"
        backLabel="بازگشت به حساب‌های مالی"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowLeftRight className="w-3.5 h-3.5" />}
              onClick={handleOpenTransfer}
            >
              انتقال به حساب دیگر
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setTxError(null);
                setTxOpen(true);
              }}
            >
              ثبت تراکنش در این حساب
            </Button>
          </div>
        }
      />

      {/* Banking Identity Bar + KPI Strip */}
      <section className="woodsy-card overflow-hidden">
        <div className="px-5 py-3.5 bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-4 text-[12.5px]">
          <div className="flex flex-wrap items-center gap-5">
            <div className="flex items-center gap-2">
              {account.type === 'pos' ? (
                <CreditCard className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              ) : account.type === 'cash' ? (
                <Wallet className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              ) : (
                <Building2 className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              )}
              <span className="text-[var(--tadbir-text-muted)]">شماره حساب:</span>
              <span className="font-mono font-semibold text-[var(--tadbir-text-primary)]" dir="ltr">
                {account.accountNumber}
              </span>
            </div>

            {account.iban && (
              <div className="flex items-center gap-2">
                <span className="text-[var(--tadbir-text-muted)]">شماره شبا:</span>
                <span className="font-mono font-medium text-[var(--tadbir-text-primary)]" dir="ltr">
                  {account.iban}
                </span>
                <button
                  type="button"
                  onClick={handleCopyIban}
                  className="inline-flex items-center gap-1 text-[11.5px] text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
                >
                  {copiedIban ? <Check className="w-3.5 h-3.5 text-[var(--tadbir-success-fg)]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedIban ? 'کپی شد' : 'کپی'}</span>
                </button>
              </div>
            )}

            {account.cardNumber && (
              <div className="flex items-center gap-2">
                <span className="text-[var(--tadbir-text-muted)]">شماره کارت:</span>
                <span className="font-mono font-medium text-[var(--tadbir-text-primary)]" dir="ltr">
                  {account.cardNumber}
                </span>
              </div>
            )}
          </div>

          <Button
            variant="subtle"
            size="sm"
            icon={<ShieldCheck className="w-3.5 h-3.5" />}
            onClick={() =>
              updateFinancialAccount(account.id, { lastReconciledJalali: CURRENT_JALALI_TODAY })
            }
          >
            تأیید مغایرت‌گیری امروز
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
          <div className="p-5">
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">موجودی فعلی حساب</p>
            <p className="text-[20px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
              {formatToman(account.balanceToman)}
            </p>
            {account.openingBalanceToman !== undefined && (
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
                مانده ابتدای دوره: {formatToman(account.openingBalanceToman)}
              </p>
            )}
          </div>

          <div className="p-5">
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">ورودی کل ماه جاری</p>
            <p className="text-[19px] font-semibold text-[var(--tadbir-success-fg)] tabular-nums mt-1">
              + {formatToman(account.monthlyInflow)}
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
              {formatPersianNumber(accountTransactions.filter((t) => t.type === 'receipt').length)} تراکنش واریزی
            </p>
          </div>

          <div className="p-5">
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">خروجی کل ماه جاری</p>
            <p className="text-[19px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
              − {formatToman(account.monthlyOutflow)}
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
              {formatPersianNumber(accountTransactions.filter((t) => t.type !== 'receipt').length)} تراکنش برداشتی
            </p>
          </div>

          <div className="p-5">
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">خالص گردش ماه جاری</p>
            <p
              className={`text-[19px] font-semibold tabular-nums mt-1 ${
                netFlow >= 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
              }`}
            >
              {netFlow >= 0 ? '+' : '−'} {formatToman(Math.abs(netFlow))}
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1">
              مجموع واریز منهای برداشت و کارمزد
            </p>
          </div>
        </div>
      </section>

      {/* Animated Tabs */}
      <AnimatedTabs
        layoutId="account-detail-tabs"
        variant="underline"
        activeId={activeTab}
        onChange={(v) => setActiveTab(v as typeof activeTab)}
        tabs={[
          {
            id: 'statement',
            label: 'صورت‌حساب و گردش حساب',
            count: accountTransactions.length,
          },
          { id: 'analytics', label: 'نمودار روند مانده و تفکیک' },
          { id: 'details', label: 'مشخصات بانکی و یادداشت' },
        ]}
      />

      <AnimatedTabPanel tabKey={activeTab}>
        {activeTab === 'statement' && (
          <AdvancedDataTable
            data={filteredStatement}
            columns={columns}
            getRowId={(t) => t.id}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="جستجو در گردش این حساب..."
            csvFilename={`account-${account.id}-statement.csv`}
            toolbarFilters={
              <div className="flex flex-wrap items-center gap-2">
                <AnimatedTabs
                  layoutId="account-tx-filter"
                  size="sm"
                  activeId={txTypeFilter}
                  onChange={(v) => setTxTypeFilter(v as typeof txTypeFilter)}
                  tabs={[
                    { id: 'all', label: 'همه' },
                    { id: 'receipt', label: 'واریزی' },
                    { id: 'payment', label: 'برداشتی' },
                    { id: 'expense', label: 'هزینه' },
                  ]}
                />
                <div className="w-36">
                  <JalaliDatePicker
                    size="sm"
                    value={dateFrom}
                    onChange={setDateFrom}
                    clearable
                    placeholder="از تاریخ..."
                  />
                </div>
                <div className="w-36">
                  <JalaliDatePicker
                    size="sm"
                    value={dateTo}
                    onChange={setDateTo}
                    clearable
                    placeholder="تا تاریخ..."
                  />
                </div>
              </div>
            }
            footerSummary={
              <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                تعداد تراکنش نمایش‌داده‌شده: {formatPersianNumber(filteredStatement.length)}
              </span>
            }
          />
        )}

        {activeTab === 'analytics' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 woodsy-card p-5">
              <div className="pb-3 border-b border-[var(--tadbir-border-subtle)] mb-4">
                <h3 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">روند تغییرات موجودی حساب</h3>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  نمایش مانده تجمعی پس از هر تراکنش تسویه‌شده (میلیون تومان)
                </p>
              </div>
              <div className="h-[260px]" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={balanceTrend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="accBalanceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--tadbir-primary)" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="var(--tadbir-primary)" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--tadbir-border)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: 'var(--tadbir-text-muted)', fontSize: 11.5, fontFamily: 'Vazirmatn' }}
                      axisLine={{ stroke: 'var(--tadbir-border)' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v: number) => formatPersianNumber(Math.round(v / 1_000_000))}
                      tick={{ fill: 'var(--tadbir-text-muted)', fontSize: 11, fontFamily: 'Vazirmatn' }}
                      axisLine={false}
                      tickLine={false}
                      width={38}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div
                            dir="rtl"
                            className="bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-control-border)] rounded-xl px-3.5 py-2.5 shadow-md text-[12px]"
                          >
                            <p className="text-[var(--tadbir-text-muted)]">{label}</p>
                            <p className="font-semibold text-[var(--tadbir-primary-text)] tabular-nums mt-0.5">
                              مانده: {formatToman(Number(payload[0]?.value ?? 0))}
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="balance"
                      stroke="var(--tadbir-primary)"
                      strokeWidth={2.2}
                      fill="url(#accBalanceGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="lg:col-span-5 woodsy-card p-5 space-y-4">
              <div className="pb-3 border-b border-[var(--tadbir-border-subtle)]">
                <h3 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">تفکیک بر اساس دسته‌بندی</h3>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  سهم ورودی و خروجی هر سرفصل مالی در این حساب
                </p>
              </div>

              <div className="divide-y divide-[var(--tadbir-border-subtle)]">
                {categoryBreakdown.length === 0 ? (
                  <p className="py-8 text-center text-[13px] text-[var(--tadbir-text-muted)]">
                    هنوز تراکنشی برای تحلیل ثبت نشده است.
                  </p>
                ) : (
                  categoryBreakdown.map((item) => (
                    <div key={item.category} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">{item.category}</p>
                        <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                          {formatPersianNumber(item.count)} تراکنش
                        </p>
                      </div>
                      <div className="text-left tabular-nums text-[12.5px]">
                        {item.inflow > 0 && (
                          <p className="text-[var(--tadbir-success-fg)] font-medium">+ {formatToman(item.inflow)}</p>
                        )}
                        {item.outflow > 0 && (
                          <p className="text-[var(--tadbir-primary-text)] font-medium">− {formatToman(item.outflow)}</p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'details' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 woodsy-card p-5 space-y-4">
              <h3 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)] pb-3 border-b border-[var(--tadbir-border-subtle)]">
                اطلاعات کامل حساب و یادداشت خزانه‌داری
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">بانک / نهاد مالی</p>
                  <p className="font-medium text-[var(--tadbir-text-primary)] mt-1">{account.bankName}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">شعبه</p>
                  <p className="font-medium text-[var(--tadbir-text-primary)] mt-1">{account.branchName || '—'}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">صاحب حساب</p>
                  <p className="font-medium text-[var(--tadbir-text-primary)] mt-1">{account.accountHolder || '—'}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">نوع حساب</p>
                  <p className="font-medium text-[var(--tadbir-text-primary)] mt-1">
                    {account.type === 'bank'
                      ? 'حساب بانکی جاری'
                      : account.type === 'pos'
                        ? 'متصل به کارت‌خوان / درگاه'
                        : 'صندوق و تنخواه نقدی'}
                  </p>
                </div>
              </div>

              <Field label="یادداشت عملیاتی حساب" htmlFor="acc-notes">
                <Textarea
                  id="acc-notes"
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className="min-h-[90px]"
                  placeholder="توضیحات نحوه استفاده، سقف برداشت روزانه یا مسئول امضای مجاز..."
                />
              </Field>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => updateFinancialAccount(account.id, { notes: notesDraft })}
                >
                  ذخیره یادداشت حساب
                </Button>
              </div>
            </section>

            <section className="lg:col-span-5 woodsy-card p-5 space-y-4">
              <h3 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)] pb-3 border-b border-[var(--tadbir-border-subtle)]">
                کنترل وضعیت و مغایرت‌گیری
              </h3>
              <div className="p-4 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] space-y-2 text-[13px]">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--tadbir-text-secondary)]">وضعیت فعلی حساب</span>
                  <StatusText
                    tone={account.status === 'restricted' ? 'warning' : 'success'}
                    label={account.status === 'restricted' ? 'محدودشده' : 'فعال'}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--tadbir-text-secondary)]">آخرین تاریخ مغایرت‌گیری</span>
                  <span className="font-medium text-[var(--tadbir-text-primary)] tabular-nums">
                    {account.lastReconciledJalali || 'ثبت‌نشده'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  onClick={() =>
                    updateFinancialAccount(account.id, {
                      lastReconciledJalali: CURRENT_JALALI_TODAY,
                    })
                  }
                >
                  ثبت مغایرت‌گیری امروز
                </Button>
                <Button
                  variant="subtle"
                  size="sm"
                  onClick={() =>
                    updateFinancialAccount(account.id, {
                      status: account.status === 'restricted' ? 'active' : 'restricted',
                    })
                  }
                >
                  {account.status === 'restricted' ? 'بازگردانی به حالت فعال' : 'محدودسازی موقت حساب'}
                </Button>
              </div>
            </section>
          </div>
        )}
      </AnimatedTabPanel>

      {/* Account Transfer Modal */}
      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="انتقال داخلی بین حساب‌های مالی"
        subtitle={`حساب مبدأ: ${account.name} · موجودی قابل انتقال: ${formatToman(account.balanceToman)}`}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTransferOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="account-transfer-form"
              icon={<ArrowLeftRight className="w-4 h-4" />}
            >
              ثبت انتقال داخلی
            </Button>
          </>
        }
      >
        <form id="account-transfer-form" onSubmit={handleSubmitTransfer} className="space-y-4">
          {transferError && (
            <div className="rounded-xl bg-[#FCEEEF] border border-[#F0D4D8] px-3.5 py-2.5 text-[12.5px] text-[var(--tadbir-error-fg)]">
              {transferError}
            </div>
          )}
          <Field label="حساب مقصد" required>
            <CustomSelect
              value={toAccountId}
              onChange={(v) => {
                setToAccountId(v);
                setTransferError(null);
              }}
              ariaLabel="انتخاب حساب مقصد"
              options={otherAccounts.map((a) => ({
                value: a.id,
                label: `${a.name} (${formatToman(a.balanceToman)})`,
              }))}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="مبلغ انتقال (تومان)" required>
              <CurrencyInput
                value={transferAmount}
                onChange={(val) => {
                  setTransferAmount(val);
                  setTransferError(null);
                }}
                ariaLabel="مبلغ انتقال"
              />
            </Field>
            <Field label="تاریخ انتقال" required>
              <JalaliDatePicker value={transferDate} onChange={setTransferDate} />
            </Field>
          </div>

          <Field label="کد پیگیری بانکی (اختیاری)">
            <Input
              dir="ltr"
              className="text-left font-mono"
              value={transferRef}
              onChange={(e) => setTransferRef(e.target.value)}
              placeholder="TRF-404-..."
            />
          </Field>

          <Field label="شرح انتقال">
            <Textarea
              value={transferNote}
              onChange={(e) => setTransferNote(e.target.value)}
              placeholder="مثلاً: شارژ تنخواه دفتر مرکزی یا انتقال درآمد فروش غرب"
              className="min-h-[70px]"
            />
          </Field>
        </form>
      </Modal>

      {/* Direct Account Transaction Modal */}
      <Modal
        open={txOpen}
        onClose={() => setTxOpen(false)}
        title={`ثبت تراکنش در ${account.bankName}`}
        subtitle={account.name}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTxOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" type="submit" form="direct-account-tx-form">
              ثبت در گردش حساب
            </Button>
          </>
        }
      >
        <form id="direct-account-tx-form" onSubmit={handleSubmitDirectTx} className="space-y-4">
          {txError && (
            <div className="rounded-xl bg-[#FCEEEF] border border-[#F0D4D8] px-3.5 py-2.5 text-[12.5px] text-[var(--tadbir-error-fg)]">
              {txError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="نوع تراکنش" required>
              <CustomSelect
                value={txType}
                onChange={(v) => setTxType(v as FinancialTransaction['type'])}
                options={[
                  { value: 'receipt', label: 'واریز / دریافت وجه' },
                  { value: 'payment', label: 'برداشت / پرداختی' },
                  { value: 'expense', label: 'هزینه عملیاتی' },
                ]}
              />
            </Field>
            <Field label="تاریخ" required>
              <JalaliDatePicker value={txDate} onChange={setTxDate} />
            </Field>
          </div>

          <Field label="شرح تراکنش" required>
            <Input
              value={txTitle}
              onChange={(e) => setTxTitle(e.target.value)}
              placeholder="مثلاً: واریز تسویه درگاه یا پرداخت قبض کارگاه"
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="مبلغ (تومان)" required>
              <CurrencyInput value={txAmount} onChange={setTxAmount} />
            </Field>
            <Field label="کارمزد بانکی (اختیاری)">
              <CurrencyInput value={txFee} onChange={setTxFee} />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="طرف حساب / ذینفع">
              <Input
                value={txParty}
                onChange={(e) => setTxParty(e.target.value)}
                placeholder="نام طرف حساب"
              />
            </Field>
            <Field label="روش انجام">
              <CustomSelect
                value={txMethod}
                onChange={setTxMethod}
                options={[
                  { value: 'انتقال بانکی (پایا/ساتنا)', label: 'انتقال بانکی (پایا/ساتنا)' },
                  { value: 'کارت‌خوان فروشگاهی', label: 'کارت‌خوان فروشگاهی' },
                  { value: 'درگاه اینترنتی شاپرک', label: 'درگاه اینترنتی شاپرک' },
                  { value: 'چک صیادی', label: 'چک صیادی' },
                  { value: 'پرداخت نقدی / تنخواه', label: 'پرداخت نقدی / تنخواه' },
                ]}
              />
            </Field>
          </div>

          <Field label="کد پیگیری">
            <Input
              dir="ltr"
              className="text-left font-mono"
              value={txRef}
              onChange={(e) => setTxRef(e.target.value)}
              placeholder="SH-404-..."
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
