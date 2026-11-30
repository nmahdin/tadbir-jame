import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpLeft,
  BarChart3,
  Download,
  FileDown,
  RotateCcw,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { triggerReportPdfPrint } from '../../shared/utils/printReport';
import { AnimatePresence, motion } from 'motion/react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { EmptyState } from '../../components/ui/StateViews';
import { useAdminStore } from '../../services/store';
import { computeAdvancedSalesReport } from '../../domain/phase7Engines';
import {
  formatCompactToman,
  formatPersianNumber,
  formatToman,
  toPersianDigits,
} from '../../domain/formatters';
import type { SalesChannel } from '../../domain/types';

export function AdvancedSalesReportPage() {
  const { invoices, products, categories, parties, pushToast } = useAdminStore();

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [channel, setChannel] = useState<'all' | SalesChannel>('all');
  const [partyId, setPartyId] = useState<string>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const buyerOptions = useMemo(() => {
    const buyers = parties.filter((p) => p.type !== 'supplier');
    return [
      { value: 'all', label: 'همه مشتریان و فروشگاه‌های همکار' },
      ...buyers.map((b) => ({
        value: b.id,
        label: b.name,
        description: `${b.categoryLabel} · ${b.city}`,
      })),
    ];
  }, [parties]);

  const report = useMemo(
    () =>
      computeAdvancedSalesReport(invoices, products, categories, {
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        channel,
        partyId,
      }),
    [categories, channel, dateFrom, dateTo, invoices, partyId, products]
  );

  const activeFilterCount =
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (channel !== 'all' ? 1 : 0) +
    (partyId !== 'all' ? 1 : 0);
  const hasActiveFilters = activeFilterCount > 0;

  const handleResetFilters = () => {
    setDateFrom('');
    setDateTo('');
    setChannel('all');
    setPartyId('all');
  };

  const handleExportCsv = () => {
    const rows = [
      ['تاریخ شمسی', 'فروش خرده‌فروشی (تومان)', 'فروش عمده (تومان)', 'جمع کل (تومان)', 'تعداد فاکتور'],
      ...report.dailySeries.map((d) => [
        d.dateJalali,
        String(d.retail),
        String(d.wholesale),
        String(d.total),
        String(d.count),
      ]),
    ];
    const csv = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `woodsy-sales-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      tone: 'success',
      title: 'خروجی گزارش فروش آماده شد',
      description: 'فایل CSV شامل تفکیک روزانه فروش خرده‌فروشی و عمده دانلود شد.',
    });
  };

  const handleDownloadPdf = () => {
    triggerReportPdfPrint('گزارش-پیشرفته-فروش-تدبیر', () => {
      pushToast({
        tone: 'info',
        title: 'نمای چاپ و ذخیره PDF گزارش فروش آماده شد',
        description: 'در پنجره چاپ مرورگر گزینه Save as PDF را انتخاب کنید.',
      });
    });
  };

  const retailShare =
    report.netSales > 0 ? Math.round((report.retailSales / report.netSales) * 100) : 0;
  const wholesaleShare = report.netSales > 0 ? Math.max(0, 100 - retailShare) : 0;

  return (
    <div className="space-y-6">
      {/* Print-Only Formal Report Header */}
      <div className="print-only border-b-2 border-slate-900 pb-3 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[18px] font-bold text-slate-900">گزارش پیشرفته فروش و کانال‌های درآمدی</h1>
            <p className="text-[11px] text-slate-600 mt-0.5">
              بازه: {dateFrom ? toPersianDigits(dateFrom) : 'ابتدا'} تا {dateTo ? toPersianDigits(dateTo) : 'امروز'} · کانال:{' '}
              {channel === 'all' ? 'همه کانال‌ها' : channel === 'retail' ? 'خرده‌فروشی' : 'عمده‌فروشی'} · تعداد فاکتور:{' '}
              {formatPersianNumber(report.invoiceCount)}
            </p>
          </div>
          <div className="text-left text-[11px] text-slate-500">
            <p className="font-semibold text-slate-800">تدبیر جامع — خروجی رسمی PDF</p>
            <p>فروش خالص: {formatToman(report.netSales)}</p>
          </div>
        </div>
      </div>

      <PageHeader
        title="گزارش پیشرفته فروش و کانال‌های درآمدی"
        subtitle="تحلیل دقیق فروش خرده‌فروشی در برابر فروش عمده، نرخ وصول نقدی، عملکرد دسته‌بندی‌ها و رتبه‌بندی مشتریان بر اساس بازه تاریخ شمسی."
        eyebrow="تحلیل فروش و هوش تجاری"
        icon={<BarChart3 className="w-5 h-5" />}
        meta={`${formatPersianNumber(report.invoiceCount)} فاکتور صادرشده`}
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <Button
              variant={filtersOpen || hasActiveFilters ? 'subtle' : 'secondary'}
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((o) => !o)}
              icon={<SlidersHorizontal className="w-4 h-4" />}
            >
              <span>فیلترها</span>
              {hasActiveFilters && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md bg-[var(--tadbir-primary)] text-white text-[11px] font-semibold tabular-nums">
                  {formatPersianNumber(activeFilterCount)}
                </span>
              )}
            </Button>
            <Button variant="secondary" onClick={handleExportCsv} icon={<Download className="w-4 h-4" />}>
              <span>خروجی CSV</span>
            </Button>
            <Button variant="primary" onClick={handleDownloadPdf} icon={<FileDown className="w-4 h-4" />}>
              <span>دانلود PDF</span>
            </Button>
          </div>
        }
      />

      {/* Collapsible Filter Panel — Hidden by Default */}
      <AnimatePresence initial={false}>
        {filtersOpen && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden no-print"
          >
            <div className="ocean-panel p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--tadbir-text-primary)]">
                  <SlidersHorizontal className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                  <span>فیلترهای تحلیل فروش</span>
                </div>
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={handleResetFilters}>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>پاک‌سازی فیلترها</span>
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div>
                  <label className="block text-[12px] font-medium text-[var(--tadbir-text-secondary)] mb-1.5">از تاریخ شمسی</label>
                  <JalaliDatePicker
                    value={dateFrom}
                    onChange={setDateFrom}
                    placeholder="همه تاریخ‌ها"
                    ariaLabel="فیلتر از تاریخ شمسی"
                    clearable
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--tadbir-text-secondary)] mb-1.5">تا تاریخ شمسی</label>
                  <JalaliDatePicker
                    value={dateTo}
                    onChange={setDateTo}
                    placeholder="امروز"
                    ariaLabel="فیلتر تا تاریخ شمسی"
                    clearable
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--tadbir-text-secondary)] mb-1.5">کانال فروش</label>
                  <CustomSelect
                    value={channel}
                    onChange={(v) => setChannel(v as 'all' | SalesChannel)}
                    ariaLabel="فیلتر کانال فروش"
                    options={[
                      { value: 'all', label: 'همه کانال‌ها (خرده + عمده)' },
                      { value: 'retail', label: 'فروش خرده‌فروشی (B2C)' },
                      { value: 'wholesale', label: 'فروش عمده و همکاران (B2B)' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--tadbir-text-secondary)] mb-1.5">مشتری / فروشگاه همکار</label>
                  <CustomSelect
                    value={partyId}
                    onChange={setPartyId}
                    ariaLabel="فیلتر مشتری یا فروشگاه همکار"
                    searchable
                    options={buyerOptions}
                  />
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* 5-Metric Executive KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">فروش خالص دوره</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
            {formatToman(report.netSales)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-secondary)] mt-1 tabular-nums">
            ناخالص: {formatCompactToman(report.grossSubtotal)}
          </p>
        </div>

        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">میانگین ارزش سبد (AOV)</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1.5">
            {formatToman(report.averageOrderValue)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-secondary)] mt-1 tabular-nums">
            در {formatPersianNumber(report.invoiceCount)} فاکتور
          </p>
        </div>

        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">نرخ وصول نقدی</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1.5">
            {formatPersianNumber(report.collectionRatioPercent)}٪
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-secondary)] mt-1 tabular-nums">
            وصول‌شده: {formatCompactToman(report.collectedAmount)}
          </p>
        </div>

        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">مجموع تخفیف‌ها</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-warning-fg)] tabular-nums mt-1.5">
            {formatToman(report.totalDiscounts)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-secondary)] mt-1 tabular-nums">
            مانده مطالبات: {formatCompactToman(report.remainingReceivables)}
          </p>
        </div>

        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">سهم کانال عمده / خرده</p>
          <div className="flex items-baseline gap-2 mt-1.5">
            <span className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
              {formatPersianNumber(wholesaleShare)}٪
            </span>
            <span className="text-[12px] text-[var(--tadbir-text-muted)]">عمده</span>
            <span className="text-[var(--tadbir-text-disabled)]">/</span>
            <span className="text-[15px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums">
              {formatPersianNumber(retailShare)}٪
            </span>
            <span className="text-[12px] text-[var(--tadbir-text-muted)]">خرده</span>
          </div>
          <div className="mt-2.5 h-2 rounded-full bg-[var(--tadbir-glass-subtle)] overflow-hidden flex">
            <div
              className="h-full bg-[var(--tadbir-success-fg)] transition-all duration-300"
              style={{ width: `${wholesaleShare}%` }}
            />
            <div
              className="h-full bg-[var(--tadbir-primary)] transition-all duration-300"
              style={{ width: `${retailShare}%` }}
            />
          </div>
        </div>
      </section>

      {report.invoiceCount === 0 ? (
        <EmptyState
          title="فاکتور صادرشده‌ای در این فیلتر یافت نشد"
          description="بازه تاریخ، کانال فروش یا مشتری انتخابی را تغییر دهید تا داده‌های فروش نمایش داده شوند."
          action={
            <Button variant="secondary" size="sm" onClick={handleResetFilters}>
              نمایش همه فاکتورها
            </Button>
          }
        />
      ) : (
        <>
          {/* Charts Row */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Retail vs Wholesale Trend */}
            <div className="lg:col-span-7 ocean-panel p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                    <span>روند فروش روزانه به تفکیک کانال</span>
                  </h2>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                    مقایسه درآمد خرده‌فروشی و فروش عمده بر اساس تاریخ صدور فاکتور
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[12px] text-[var(--tadbir-text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[var(--tadbir-primary)]" />
                    خرده‌فروشی
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[var(--tadbir-success-fg)]" />
                    عمده و همکاران
                  </span>
                </div>
              </div>

              <div className="h-[270px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={report.dailySeries}
                    margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="retailGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--tadbir-primary)" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="var(--tadbir-primary)" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="wholesaleGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1D7A56" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#1D7A56" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EDF1F7" vertical={false} />
                    <XAxis
                      dataKey="dateJalali"
                      tick={{ fontSize: 11, fill: 'var(--tadbir-text-muted)' }}
                      tickFormatter={(v) => toPersianDigits(String(v).slice(5))}
                      axisLine={{ stroke: 'var(--tadbir-border)' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: 'var(--tadbir-text-muted)' }}
                      tickFormatter={(v) => formatCompactToman(Number(v))}
                      axisLine={false}
                      tickLine={false}
                      width={68}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--tadbir-glass-elevated)',
                        borderColor: 'var(--tadbir-glass-border)',
                        color: 'var(--tadbir-text-primary)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        direction: 'rtl',
                        textAlign: 'right',
                      }}
                      labelFormatter={(label) => `تاریخ: ${toPersianDigits(String(label))}`}
                      formatter={(val, name) => [
                        formatToman(Number(val ?? 0)),
                        name === 'retail' ? 'فروش خرده‌فروشی' : 'فروش عمده',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="wholesale"
                      stroke="#1D7A56"
                      strokeWidth={2.2}
                      fill="url(#wholesaleGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="retail"
                      stroke="var(--tadbir-primary)"
                      strokeWidth={2.2}
                      fill="url(#retailGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Category Breakdown */}
            <div className="lg:col-span-5 ocean-panel p-5 flex flex-col">
              <div className="mb-4">
                <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">سهم فروش بر اساس دسته‌بندی</h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  توزیع درآمد خالص و تعداد اقلام فروخته‌شده در هر دسته
                </p>
              </div>

              <div className="h-[190px] w-full mb-3" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.categoryBreakdown.slice(0, 6)}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--tadbir-border)" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 10.5, fill: 'var(--tadbir-text-muted)' }}
                      tickFormatter={(v) => formatCompactToman(Number(v))}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="categoryName"
                      tick={{ fontSize: 11, fill: 'var(--tadbir-text-secondary)' }}
                      width={108}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--tadbir-glass-elevated)',
                        borderColor: 'var(--tadbir-glass-border)',
                        color: 'var(--tadbir-text-primary)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        direction: 'rtl',
                        textAlign: 'right',
                      }}
                      formatter={(val: unknown) => [formatToman(Number(val ?? 0)), 'فروش خالص']}
                    />
                    <Bar dataKey="revenue" fill="var(--tadbir-primary)" radius={[0, 6, 6, 0]} barSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="divide-y divide-[var(--tadbir-border-subtle)] border-t border-[var(--tadbir-border-subtle)] mt-auto">
                {report.categoryBreakdown.slice(0, 4).map((cat) => (
                  <div key={cat.categoryId} className="py-2 flex items-center justify-between text-[12.5px]">
                    <div className="min-w-0">
                      <Link
                        to={`/categories/${cat.categoryId}`}
                        className="font-medium text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] truncate block"
                      >
                        {cat.categoryName}
                      </Link>
                      <span className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                        {formatPersianNumber(cat.unitsSold)} عدد فروش
                      </span>
                    </div>
                    <div className="text-left shrink-0">
                      <p className="font-semibold text-[var(--tadbir-text-primary)] tabular-nums">{formatToman(cat.revenue)}</p>
                      <p className="text-[11px] text-[var(--tadbir-primary-text)] tabular-nums">
                        سهم {formatPersianNumber(cat.sharePercent)}٪
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Bottom Tables: Top Products & Top Buyers */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top Products */}
            <div className="ocean-panel overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">پرفروش‌ترین محصولات دوره</h2>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">مرتب‌سازی بر اساس بیشترین درآمد فروش</p>
                </div>
                <Link
                  to="/products"
                  className="text-[12.5px] font-medium text-[var(--tadbir-primary-text)] hover:underline inline-flex items-center gap-1"
                >
                  <span>همه محصولات</span>
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right">
                  <thead className="bg-[var(--tadbir-glass-subtle)] text-[12px] text-[var(--tadbir-text-secondary)] border-b border-[var(--tadbir-border-subtle)]">
                    <tr>
                      <th className="py-3 px-4 font-medium">محصول</th>
                      <th className="py-3 px-4 font-medium">تعداد فروش</th>
                      <th className="py-3 px-4 font-medium text-left">درآمد خالص</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFF3FA] text-[13px]">
                    {report.topProducts.map((item) => (
                      <tr key={item.productId} className="hover:bg-[#F9FBFE] transition-colors">
                        <td className="py-3 px-4">
                          <Link
                            to={`/products/${item.productId}`}
                            className="font-medium text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] block"
                          >
                            {item.productName}
                          </Link>
                          <span className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)]">{item.sku}</span>
                        </td>
                        <td className="py-3 px-4 tabular-nums text-[#3F4A5E]">
                          {formatPersianNumber(item.unitsSold)} عدد
                        </td>
                        <td className="py-3 px-4 text-left font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                          {formatToman(item.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Top Buyers */}
            <div className="ocean-panel overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">برترین مشتریان و فروشگاه‌های همکار</h2>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">عملکرد خرید و نسبت تسویه مالی هر خریدار</p>
                </div>
                <Link
                  to="/parties"
                  className="text-[12.5px] font-medium text-[var(--tadbir-primary-text)] hover:underline inline-flex items-center gap-1"
                >
                  <span>فهرست طرف‌های حساب</span>
                  <ArrowUpLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right">
                  <thead className="bg-[var(--tadbir-glass-subtle)] text-[12px] text-[var(--tadbir-text-secondary)] border-b border-[var(--tadbir-border-subtle)]">
                    <tr>
                      <th className="py-3 px-4 font-medium">نام خریدار</th>
                      <th className="py-3 px-4 font-medium">تعداد فاکتور</th>
                      <th className="py-3 px-4 font-medium">نسبت وصول</th>
                      <th className="py-3 px-4 font-medium text-left">مجموع خرید</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFF3FA] text-[13px]">
                    {report.topBuyers.map((buyer) => {
                      const pct =
                        buyer.netSales > 0
                          ? Math.round((buyer.paidAmount / buyer.netSales) * 100)
                          : 0;
                      return (
                        <tr key={buyer.partyId} className="hover:bg-[#F9FBFE] transition-colors">
                          <td className="py-3 px-4">
                            <Link
                              to={`/parties/${buyer.partyId}`}
                              className="font-medium text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)]"
                            >
                              {buyer.partyName}
                            </Link>
                          </td>
                          <td className="py-3 px-4 tabular-nums text-[#3F4A5E]">
                            {formatPersianNumber(buyer.invoiceCount)} فاکتور
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <span
                              className={`text-[12px] font-medium ${
                                pct >= 90
                                  ? 'text-[var(--tadbir-success-fg)]'
                                  : pct >= 50
                                    ? 'text-[var(--tadbir-warning-fg)]'
                                    : 'text-[var(--tadbir-error-fg)]'
                              }`}
                            >
                              {formatPersianNumber(pct)}٪
                            </span>
                          </td>
                          <td className="py-3 px-4 text-left font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                            {formatToman(buyer.netSales)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
