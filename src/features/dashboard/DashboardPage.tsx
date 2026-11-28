import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Boxes,
  CheckCircle2,
  CreditCard,
  Eye,
  FileCheck2,
  FileEdit,
  Flame,
  Plus,
  ReceiptText,
  RefreshCw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { KpiMetricCard } from '../../components/ui/Sparkline';
import {
  ChartSkeleton,
  DashboardSkeleton,
  StatusText,
} from '../../components/ui/StateViews';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAdminStore } from '../../services/store';
import { buildDailySalesSeries } from '../../domain/analytics';
import {
  buildDashboardUrgentActions,
  computeDashboardKpiTrends,
  deriveInvoiceLifecycle,
  type DashboardUrgentCategory,
} from '../../domain/invoiceLifecycle';
import { computeProductStockSummary } from '../../domain/invoice';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { RecordPaymentModal } from '../invoices/InvoiceModals';
import { AuditTrailCard } from './AuditTrailCard';
import { MorningBriefCard } from './MorningBriefCard';

type ChartMode = 'total' | 'split';
type UrgentFilter = 'all' | DashboardUrgentCategory;
type RecentTab = 'sales' | 'finance';

function formatAxisMillions(value: number): string {
  if (value === 0) return '۰';
  const m = value / 1_000_000;
  return formatPersianNumber(Number(m.toFixed(1)));
}

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    invoices,
    products,
    stocks,
    transactions,
    auditActions,
    financialAccounts,
    recordInvoicePayment,
    convertProformaToInvoice,
    pushToast,
  } = useAdminStore();

  const [refreshing, setRefreshing] = useState(false);
  const [chartMode, setChartMode] = useState<ChartMode>('total');
  const [urgentFilter, setUrgentFilter] = useState<UrgentFilter>('all');
  const [recentTab, setRecentTab] = useState<RecentTab>('sales');
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);

  const issuedInvoices = useMemo(
    () => invoices.filter((i) => i.status === 'issued'),
    [invoices]
  );

  const unpaidInvoices = useMemo(
    () => issuedInvoices.filter((i) => i.paymentStatus !== 'paid'),
    [issuedInvoices]
  );

  const totalSalesAmount = useMemo(
    () => issuedInvoices.reduce((sum, i) => sum + i.netTotal, 0),
    [issuedInvoices]
  );

  const totalReceivables = useMemo(
    () => unpaidInvoices.reduce((sum, i) => sum + i.remainingAmount, 0),
    [unpaidInvoices]
  );

  const totalAvailableStock = useMemo(() => {
    return products.reduce(
      (sum, p) => sum + computeProductStockSummary(stocks, p.id).availableQty,
      0
    );
  }, [products, stocks]);

  const lowStockCount = useMemo(() => {
    return products.filter(
      (p) => computeProductStockSummary(stocks, p.id).availableQty <= p.lowStockThreshold
    ).length;
  }, [products, stocks]);

  const dailySales = useMemo(() => buildDailySalesSeries(invoices), [invoices]);

  const sevenDayTotal = useMemo(
    () => dailySales.reduce((sum, d) => sum + d.totalSales, 0),
    [dailySales]
  );

  const sevenDayAverage = useMemo(
    () => (dailySales.length > 0 ? Math.round(sevenDayTotal / dailySales.length) : 0),
    [dailySales.length, sevenDayTotal]
  );

  const kpiTrends = useMemo(
    () => computeDashboardKpiTrends(dailySales, invoices, products, stocks),
    [dailySales, invoices, products, stocks]
  );

  const urgentSummary = useMemo(
    () =>
      buildDashboardUrgentActions({
        invoices,
        products,
        stocks,
        todayJalali: CURRENT_JALALI_TODAY,
      }),
    [invoices, products, stocks]
  );

  const visibleUrgentItems = useMemo(() => {
    const list =
      urgentFilter === 'all'
        ? urgentSummary.items
        : urgentSummary.items.filter((i) => i.category === urgentFilter);
    return list.slice(0, 5);
  }, [urgentSummary.items, urgentFilter]);

  const payInvoice = useMemo(
    () => (payInvoiceId ? invoices.find((i) => i.id === payInvoiceId) ?? null : null),
    [payInvoiceId, invoices]
  );

  const handleSimulatedRefresh = () => {
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 450);
  };

  const handleQuickConvertProforma = (invoiceId: string) => {
    const res = convertProformaToInvoice(invoiceId, true);
    if (!res.ok) {
      pushToast({
        tone: 'error',
        title: 'خطا در تبدیل پیش‌فاکتور',
        description: res.error,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Frameless Operational Header */}
      <PageHeader
        title="نمای کلی عملیات وودزی تویز"
        subtitle="شاخص‌های کلیدی با روند دوره‌ای، نمودار درآمد ۷ روزه و صف فشرده اقدامات فوری امروز."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              loading={refreshing}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={handleSimulatedRefresh}
            >
              بروزرسانی
            </Button>
            <Link to="/sales/invoices">
              <Button variant="secondary" size="sm" icon={<ReceiptText className="w-3.5 h-3.5" />}>
                اسناد فروش
              </Button>
            </Link>
            <Link to="/sales/invoices/new">
              <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
                صدور فاکتور فروش
              </Button>
            </Link>
          </>
        }
      />

      {refreshing ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* AI-Driven Morning Brief Card */}
          <MorningBriefCard onQuickPayInvoice={(id) => setPayInvoiceId(id)} />

          {/* 4-Column KPI Strip with % Period Deltas & SVG Sparklines */}
          <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            aria-label="شاخص‌های کلیدی عملیات"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
          >
            <KpiMetricCard
              variant="hero"
              icon={<TrendingUp className="w-4 h-4" />}
              label="فروش خالص صادرشده"
              value={formatToman(totalSalesAmount)}
              deltaPercent={kpiTrends.revenue.deltaPercent}
              deltaDirection={kpiTrends.revenue.direction}
              deltaGoodWhenUp
              deltaContext="نیمه دوم دوره"
              sparkline={kpiTrends.revenue.sparkline}
              sparklineTone="white"
            />

            <KpiMetricCard
              icon={<Wallet className="w-4 h-4" />}
              iconToneClass="bg-amber-500/14 text-[#D97706] dark:bg-amber-500/20 dark:text-amber-300"
              label="مطالبات و مانده باز"
              value={formatToman(totalReceivables)}
              valueToneClass="text-[#B45309] dark:text-amber-400"
              deltaPercent={kpiTrends.receivables.deltaPercent}
              deltaDirection={kpiTrends.receivables.direction}
              deltaGoodWhenUp={false}
              sparkline={kpiTrends.receivables.sparkline}
              sparklineTone="warning"
              footerAction={
                <Link
                  to="/finance/due-calendar"
                  className="text-[11.5px] font-semibold text-[#D97706] dark:text-amber-400 hover:underline"
                >
                  {formatPersianNumber(unpaidInvoices.length)} سند باز
                </Link>
              }
            />

            <KpiMetricCard
              icon={<Boxes className="w-4 h-4" />}
              iconToneClass="bg-teal-500/14 text-[#0D9488] dark:bg-teal-500/20 dark:text-teal-300"
              label="موجودی قابل فروش کل"
              value={`${formatPersianNumber(totalAvailableStock)} عدد`}
              deltaPercent={kpiTrends.availableStock.deltaPercent}
              deltaDirection={kpiTrends.availableStock.direction}
              deltaGoodWhenUp
              sparkline={kpiTrends.availableStock.sparkline}
              sparklineTone={lowStockCount > 0 ? 'warning' : 'success'}
              footerAction={
                <Link
                  to="/inventory"
                  className="text-[11.5px] font-semibold text-[#0D9488] dark:text-teal-400 hover:underline"
                >
                  {lowStockCount > 0
                    ? `${formatPersianNumber(lowStockCount)} هشدار انبار`
                    : 'انبار ایمن'}
                </Link>
              }
            />

            <KpiMetricCard
              icon={<ReceiptText className="w-4 h-4" />}
              iconToneClass="bg-violet-500/14 text-[#7C3AED] dark:bg-violet-500/20 dark:text-violet-300"
              label="فاکتورهای رسمی صادرشده"
              value={`${formatPersianNumber(issuedInvoices.length)} فاکتور`}
              deltaPercent={kpiTrends.issuedCount.deltaPercent}
              deltaDirection={kpiTrends.issuedCount.direction}
              deltaGoodWhenUp
              sparkline={kpiTrends.issuedCount.sparkline}
              sparklineTone="violet"
              footerAction={
                <Link
                  to="/sales/invoices"
                  className="text-[11.5px] font-semibold text-[#7C3AED] dark:text-violet-400 hover:underline"
                >
                  همه اسناد
                </Link>
              }
            />
          </motion.section>

          {/* Above-the-Fold 2-Column Hero Row: Sales Trend AreaChart + Urgent Today Queue */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.03, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
          >
            {/* Primary Chart (7 cols) */}
            <div
              aria-label="نمودار درآمد فروش ۷ روز گذشته"
              className="lg:col-span-7 woodsy-card overflow-hidden flex flex-col"
            >
              <div className="px-5 py-4 border-b border-[#E6ECF8] dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-400 flex items-center justify-center shrink-0">
                      <TrendingUp className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <h2 className="text-[15.5px] font-bold text-[#0F172A] dark:text-slate-100">
                      روند درآمد فروش ۷ روز اخیر
                    </h2>
                  </div>
                  <p className="text-[12px] text-[#64748B] dark:text-slate-400 mt-1 tabular-nums">
                    مجموع:{' '}
                    <strong className="text-[#0F172A] dark:text-slate-100 font-semibold">
                      {formatToman(sevenDayTotal)}
                    </strong>
                    <span className="mx-1.5 text-[#CBD5E1] dark:text-slate-600">·</span>
                    میانگین روزانه:{' '}
                    <strong className="text-[#2563EB] dark:text-blue-400 font-semibold">
                      {formatToman(sevenDayAverage)}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  {chartMode === 'split' && (
                    <div className="flex items-center gap-3 text-[11.5px] text-[#475569] dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-1 rounded-full bg-[#2563EB] dark:bg-blue-400" />
                        عمده
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-1 rounded-full bg-[#0D9488] dark:bg-teal-400" />
                        خرده
                      </span>
                    </div>
                  )}

                  <AnimatedTabs
                    layoutId="dashboard-chart-mode"
                    size="sm"
                    activeId={chartMode}
                    onChange={(v) => setChartMode(v as ChartMode)}
                    tabs={[
                      { id: 'total', label: 'فروش کل' },
                      { id: 'split', label: 'عمده و خرده' },
                    ]}
                  />
                </div>
              </div>

              {refreshing ? (
                <ChartSkeleton />
              ) : (
                <div className="p-5 pt-4 flex-1 flex items-center">
                  <div className="h-[275px] w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={dailySales}
                        margin={{ top: 10, right: 14, left: 4, bottom: 4 }}
                      >
                        <defs>
                          <linearGradient id="woodsySalesBlueGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                          </linearGradient>
                          <linearGradient id="woodsySalesTealGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0D9488" stopOpacity={0.26} />
                            <stop offset="95%" stopColor="#0D9488" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#94A3B8"
                          strokeOpacity={0.2}
                          vertical={false}
                        />
                        <XAxis
                          dataKey="shortLabel"
                          tick={{ fill: '#64748B', fontSize: 12, fontFamily: 'Vazirmatn' }}
                          axisLine={{ stroke: '#94A3B8', strokeOpacity: 0.28 }}
                          tickLine={false}
                          dy={6}
                        />
                        <YAxis
                          tickFormatter={formatAxisMillions}
                          tick={{ fill: '#64748B', fontSize: 11.5, fontFamily: 'Vazirmatn' }}
                          axisLine={false}
                          tickLine={false}
                          width={38}
                        />
                        <Tooltip
                          cursor={{ stroke: '#2563EB', strokeWidth: 1.5, strokeDasharray: '4 4' }}
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length) return null;
                            const row = payload[0].payload as (typeof dailySales)[number];
                            return (
                              <div
                                dir="rtl"
                                className="bg-white/95 dark:bg-[#131F3B]/95 backdrop-blur-xl border border-white/90 dark:border-slate-700 rounded-2xl px-4 py-3 shadow-[0_14px_32px_-8px_rgba(30,58,138,0.22)] dark:shadow-[0_16px_38px_-8px_rgba(0,0,0,0.68)] text-right min-w-[205px]"
                              >
                                <p className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-100 border-b border-[#E6ECF8] dark:border-slate-800 pb-1.5 mb-2">
                                  {row.shortLabel} ({row.dateJalali})
                                </p>
                                <div className="space-y-1 text-[12px] tabular-nums">
                                  <div className="flex items-center justify-between gap-4">
                                    <span className="text-[#55627A] dark:text-slate-400">فروش کل:</span>
                                    <span className="font-bold text-[#2563EB] dark:text-blue-400">
                                      {formatToman(row.totalSales)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-4">
                                    <span className="text-[#55627A] dark:text-slate-400">عمده‌فروشی:</span>
                                    <span className="text-[#0F172A] dark:text-slate-200">
                                      {formatToman(row.wholesaleSales)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-4">
                                    <span className="text-[#55627A] dark:text-slate-400">خرده‌فروشی:</span>
                                    <span className="text-[#0D9488] dark:text-teal-400">
                                      {formatToman(row.retailSales)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#E6ECF8] dark:border-slate-800 text-[#64748B] dark:text-slate-400">
                                    <span>تعداد فاکتور:</span>
                                    <span>{formatPersianNumber(row.invoiceCount)} سند</span>
                                  </div>
                                </div>
                              </div>
                            );
                          }}
                        />

                        {chartMode === 'total' ? (
                          <Area
                            type="monotone"
                            dataKey="totalSales"
                            name="فروش کل"
                            stroke="#2563EB"
                            strokeWidth={2.75}
                            fillOpacity={1}
                            fill="url(#woodsySalesBlueGrad)"
                            dot={{ r: 4, fill: '#FFFFFF', stroke: '#2563EB', strokeWidth: 2.25 }}
                            activeDot={{ r: 6, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2.5 }}
                          />
                        ) : (
                          <>
                            <Area
                              type="monotone"
                              dataKey="wholesaleSales"
                              name="فروش عمده"
                              stroke="#2563EB"
                              strokeWidth={2.5}
                              fillOpacity={1}
                              fill="url(#woodsySalesBlueGrad)"
                              dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#2563EB', strokeWidth: 2 }}
                              activeDot={{ r: 5.5, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
                            />
                            <Area
                              type="monotone"
                              dataKey="retailSales"
                              name="خرده‌فروشی"
                              stroke="#0D9488"
                              strokeWidth={2.5}
                              fillOpacity={1}
                              fill="url(#woodsySalesTealGrad)"
                              dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#0D9488', strokeWidth: 2 }}
                              activeDot={{ r: 5.5, fill: '#0D9488', stroke: '#FFFFFF', strokeWidth: 2 }}
                            />
                          </>
                        )}
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>

            {/* Compact Focused Action Queue: «اقدامات فوری امروز» (5 cols) */}
            <aside
              aria-label="اقدامات فوری امروز"
              className="lg:col-span-5 woodsy-card overflow-hidden flex flex-col"
            >
              <div className="px-5 py-4 border-b border-[#E6ECF8] dark:border-slate-800/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-amber-500/14 dark:bg-amber-500/20 text-[#D97706] dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Flame className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <h2 className="text-[15.5px] font-bold text-[#0F172A] dark:text-slate-100">
                      اقدامات فوری امروز
                    </h2>
                  </div>
                  <span className="text-[12px] font-semibold text-[#D97706] dark:text-amber-400 tabular-nums">
                    {formatPersianNumber(urgentSummary.counts.all)} مورد باز
                  </span>
                </div>

                {/* Compact Category Tabs */}
                <AnimatedTabs
                  layoutId="dashboard-urgent-filter"
                  size="sm"
                  activeId={urgentFilter}
                  onChange={(id) => setUrgentFilter(id as UrgentFilter)}
                  tabs={[
                    { id: 'all', label: 'همه', count: urgentSummary.counts.all },
                    { id: 'finance', label: 'تسویه', count: urgentSummary.counts.finance },
                    { id: 'proforma', label: 'پیش‌فاکتور', count: urgentSummary.counts.proforma },
                    { id: 'inventory', label: 'انبار', count: urgentSummary.counts.inventory },
                  ]}
                />
              </div>

              <div className="divide-y divide-[#EDF0F6] dark:divide-slate-800/75 flex-1 overflow-y-auto max-h-[300px]">
                {visibleUrgentItems.length === 0 ? (
                  <div className="px-5 py-12 text-center space-y-1.5">
                    <CheckCircle2 className="w-7 h-7 text-[#1D7A56] dark:text-emerald-400 mx-auto" />
                    <p className="text-[13.5px] font-medium text-[#171F2E] dark:text-slate-100">
                      مورد فوری در این دسته وجود ندارد
                    </p>
                    <p className="text-[12px] text-[#6F7A90] dark:text-slate-400">
                      تمامی کارهای اولویت‌دار این بخش رسیدگی شده‌اند.
                    </p>
                  </div>
                ) : (
                  visibleUrgentItems.map((item) => {
                    const iconTone =
                      item.severity === 'critical'
                        ? 'text-[#E11D48] dark:text-rose-400 bg-[#FFF1F2] dark:bg-rose-500/15'
                        : item.severity === 'warning'
                          ? 'text-[#D97706] dark:text-amber-300 bg-[#FFFBEB] dark:bg-amber-500/15'
                          : 'text-[#2563EB] dark:text-blue-400 bg-[#EFF6FF] dark:bg-blue-500/20';

                    return (
                      <div
                        key={item.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F4F7FE]/80 dark:hover:bg-slate-800/35 transition-colors"
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span
                            className={`w-7.5 h-7.5 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${iconTone}`}
                          >
                            {item.category === 'finance' ? (
                              <CreditCard className="w-3.5 h-3.5" />
                            ) : item.category === 'proforma' ? (
                              <FileCheck2 className="w-3.5 h-3.5" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <Link
                                to={item.route}
                                className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 hover:text-[#2563EB] dark:hover:text-blue-400 truncate"
                              >
                                {item.title}
                              </Link>
                              <span className="text-[12px] font-semibold text-[#334155] dark:text-slate-200 tabular-nums whitespace-nowrap shrink-0">
                                {item.category === 'inventory'
                                  ? `${formatPersianNumber(Number(item.metricText))} عدد`
                                  : formatToman(Number(item.metricText))}
                              </span>
                            </div>
                            <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 truncate mt-0.5 tabular-nums">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {item.category === 'finance' && item.invoiceId ? (
                            <Button
                              variant="subtle"
                              size="sm"
                              onClick={() => setPayInvoiceId(item.invoiceId!)}
                            >
                              پرداخت
                            </Button>
                          ) : item.category === 'proforma' && item.invoiceId ? (
                            <Button
                              variant="subtle"
                              size="sm"
                              onClick={() => handleQuickConvertProforma(item.invoiceId!)}
                            >
                              تبدیل
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={<Boxes className="w-3.5 h-3.5" />}
                              onClick={() => navigate(item.route)}
                            >
                              بررسی
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="px-4 py-2.5 bg-[#F6F8FE]/80 dark:bg-[#0E172C]/80 border-t border-[#E6ECF8] dark:border-slate-800/80 flex items-center justify-between text-[12px]">
                <Link
                  to={
                    urgentFilter === 'inventory'
                      ? '/inventory/reorder'
                      : urgentFilter === 'proforma'
                        ? '/sales/proformas'
                        : '/finance/due-calendar'
                  }
                  className="text-[#2563EB] dark:text-blue-400 font-semibold hover:underline inline-flex items-center gap-1"
                >
                  <span>
                    {urgentFilter === 'inventory'
                      ? 'مشاهده صف سفارش مجدد انبار'
                      : urgentFilter === 'proforma'
                        ? 'مشاهده همه پیش‌فاکتورهای رسمی'
                        : 'مشاهده تقویم سررسیدها'}
                  </span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
            </aside>
          </motion.section>

          {/* Consolidated Recent Activity Card (Tabs: Recent Sales with Smart Lifecycle | Financial Activity) */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="woodsy-card overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E6ECF8] dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <AnimatedTabs
                layoutId="dashboard-recent-activity"
                variant="underline"
                size="sm"
                activeId={recentTab}
                onChange={(id) => setRecentTab(id as RecentTab)}
                tabs={[
                  { id: 'sales', label: 'اسناد فروش اخیر (با مرحله هوشمند)', count: Math.min(6, invoices.length) },
                  { id: 'finance', label: 'گردش مالی اخیر', count: Math.min(6, transactions.length) },
                ]}
              />

              <Link
                to={recentTab === 'sales' ? '/sales/invoices' : '/finance/transactions'}
                className="text-[12.5px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{recentTab === 'sales' ? 'همه اسناد فروش' : 'همه تراکنش‌ها'}</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Link>
            </div>

            {recentTab === 'sales' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="bg-[#F5F8FE]/90 dark:bg-[#0E172C]/90 border-b border-[#DCE4F5] dark:border-slate-800 text-[12px] text-[#55627A] dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 px-4 text-right font-medium">شماره سند</th>
                      <th className="py-2.5 px-4 text-right font-medium">خریدار</th>
                      <th className="py-2.5 px-4 text-right font-medium">مرحله هوشمند سند</th>
                      <th className="py-2.5 px-4 text-left font-medium">مبلغ کل</th>
                      <th className="py-2.5 px-4 text-left font-medium">اقدام</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6ECF8] dark:divide-slate-800/70">
                    {invoices.slice(0, 6).map((inv) => {
                      const lc = deriveInvoiceLifecycle(inv, CURRENT_JALALI_TODAY);
                      return (
                        <tr
                          key={inv.id}
                          className="h-[52px] hover:bg-[#F4F7FE]/75 dark:hover:bg-slate-800/35 transition-colors"
                        >
                          <td className="px-4 font-mono text-[#2563EB] dark:text-blue-400 font-semibold whitespace-nowrap">
                            <Link to={`/sales/invoices/${inv.id}`} className="hover:underline">
                              {inv.invoiceNumber}
                            </Link>
                          </td>
                          <td className="px-4">
                            <Link
                              to={`/parties/${inv.partyId}`}
                              className="font-medium text-[#0F172A] dark:text-slate-100 hover:text-[#2563EB] dark:hover:text-blue-400"
                            >
                              {inv.partyName}
                            </Link>
                          </td>
                          <td className="px-4 whitespace-nowrap">
                            <div className="flex flex-col gap-1">
                              <StatusText tone={lc.tone} label={lc.shortLabel} />
                              <div className="flex items-center gap-0.5 w-20" aria-hidden="true">
                                {[1, 2, 3, 4, 5].map((step) => (
                                  <span
                                    key={step}
                                    className={`h-1 flex-1 rounded-full ${
                                      step <= lc.stepIndex
                                        ? lc.tone === 'success'
                                          ? 'bg-[#0D9488] dark:bg-teal-400'
                                          : lc.tone === 'danger'
                                            ? 'bg-[#E11D48] dark:bg-rose-400'
                                            : lc.tone === 'warning'
                                              ? 'bg-[#D97706] dark:bg-amber-400'
                                              : 'bg-[#2563EB] dark:bg-blue-400'
                                        : 'bg-[#DCE4F5] dark:bg-slate-700/80'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 text-left tabular-nums font-semibold text-[#0F172A] dark:text-slate-100 whitespace-nowrap">
                            {formatToman(inv.netTotal)}
                          </td>
                          <td className="px-4 text-left whitespace-nowrap">
                            {inv.status === 'draft' ? (
                              <Link
                                to={`/sales/invoices/new?draft=${inv.id}`}
                                className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400 hover:underline font-semibold"
                              >
                                <FileEdit className="w-3.5 h-3.5" />
                                <span>تکمیل</span>
                              </Link>
                            ) : inv.status === 'issued' && inv.remainingAmount > 0 ? (
                              <button
                                type="button"
                                onClick={() => setPayInvoiceId(inv.id)}
                                className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>ثبت پرداخت</span>
                              </button>
                            ) : (
                              <Link
                                to={`/sales/invoices/${inv.id}`}
                                className="inline-flex items-center gap-1 text-[#55627A] dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-blue-400"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>جزئیات</span>
                              </Link>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="divide-y divide-[#EDF0F6] dark:divide-slate-800/70">
                {transactions.slice(0, 6).map((tr) => (
                  <div
                    key={tr.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#171F2E] dark:text-slate-100 truncate">
                        {tr.title}
                      </p>
                      <p className="text-[12px] text-[#6F7A90] dark:text-slate-400 mt-0.5 tabular-nums">
                        {tr.partyName} · {tr.dateJalali}
                      </p>
                    </div>
                    <span
                      className={`text-[13px] font-semibold tabular-nums whitespace-nowrap inline-flex items-center gap-1 ${
                        tr.type === 'receipt'
                          ? 'text-[#1D7A56] dark:text-emerald-400'
                          : 'text-[#535E73] dark:text-slate-300'
                      }`}
                    >
                      <span dir="ltr">
                        {tr.type === 'receipt' ? '+' : '−'}
                        {formatToman(tr.amount, { withUnit: false })}
                      </span>
                      <span className="text-[12px] font-normal">تومان</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </motion.section>

          {/* Full-Width System Audit Trail / Activity Log */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <AuditTrailCard auditActions={auditActions} />
          </motion.div>
        </>
      )}

      <RecordPaymentModal
        open={Boolean(payInvoice)}
        onClose={() => setPayInvoiceId(null)}
        invoice={payInvoice}
        accountOptions={financialAccounts.map((a) => a.name)}
        onSubmitPayment={recordInvoicePayment}
      />
    </div>
  );
}
