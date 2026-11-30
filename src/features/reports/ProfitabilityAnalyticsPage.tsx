import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  ArrowUpDown,
  BarChart3,
  ExternalLink,
  Layers,
  PackagePlus,
  Search,
  ShoppingBasket,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import {
  formatCompactToman,
  formatPersianNumber,
  formatToman,
  toPersianDigits,
} from '../../domain/formatters';
import { analyzeBasketAffinity } from '../../domain/businessIntelligence';
import { computeProductProfitability } from '../../domain/operationsIntelligence';
import { useAdminStore } from '../../services/store';

type AnalyticsTab = 'profitability' | 'basket';

export function ProfitabilityAnalyticsPage({
  defaultTab = 'profitability',
}: {
  defaultTab?: AnalyticsTab;
}) {
  const navigate = useNavigate();
  const { products, invoices, stocks, saveProductBundle, productBundles } = useAdminStore();

  const [activeTab, setActiveTab] = useState<AnalyticsTab>(defaultTab);
  const [channelFilter, setChannelFilter] = useState<'all' | 'retail' | 'wholesale'>('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'profit' | 'margin' | 'revenue' | 'potential'>('profit');

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const profitabilityRows = useMemo(
    () =>
      computeProductProfitability({
        products,
        invoices,
        stocks,
        channelFilter,
      }),
    [products, invoices, stocks, channelFilter]
  );

  const filteredProfitRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = profitabilityRows.filter((r) => {
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.categoryName.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'margin') return b.realizedMarginPercent - a.realizedMarginPercent;
      if (sortBy === 'revenue') return b.realizedRevenue - a.realizedRevenue;
      if (sortBy === 'potential') return b.inventoryPotentialProfit - a.inventoryPotentialProfit;
      return b.realizedGrossProfit - a.realizedGrossProfit;
    });
  }, [profitabilityRows, query, sortBy]);

  const kpis = useMemo(() => {
    const totalRevenue = profitabilityRows.reduce((s, r) => s + r.realizedRevenue, 0);
    const totalCogs = profitabilityRows.reduce((s, r) => s + r.realizedCogs, 0);
    const totalGrossProfit = totalRevenue - totalCogs;
    const weightedMargin =
      totalRevenue > 0 ? Math.round((totalGrossProfit / totalRevenue) * 1000) / 10 : 0;
    const totalPotential = profitabilityRows.reduce((s, r) => s + r.inventoryPotentialProfit, 0);
    return { totalRevenue, totalCogs, totalGrossProfit, weightedMargin, totalPotential };
  }, [profitabilityRows]);

  const chartData = useMemo(
    () =>
      [...profitabilityRows]
        .sort((a, b) => b.realizedGrossProfit - a.realizedGrossProfit)
        .slice(0, 7)
        .map((r) => ({
          name: r.name.length > 16 ? `${r.name.slice(0, 15)}…` : r.name,
          fullName: r.name,
          revenue: r.realizedRevenue,
          cogs: r.realizedCogs,
          profit: r.realizedGrossProfit,
          margin: r.realizedMarginPercent,
        })),
    [profitabilityRows]
  );

  const basketPairs = useMemo(
    () => analyzeBasketAffinity(invoices, products),
    [invoices, products]
  );

  const handleQuickCreateBundle = (pair: (typeof basketPairs)[number]) => {
    const bundleCode = `BND-${String(productBundles.length + 101)}`;
    saveProductBundle({
      code: bundleCode,
      name: `بسته ترکیبی ${pair.productAName.split(' ').slice(0, 2).join(' ')} و ${pair.productBName
        .split(' ')
        .slice(0, 2)
        .join(' ')}`,
      description: `ساخته‌شده از تحلیل سبد خرید مشتریان (${toPersianDigits(
        pair.coOccurrenceCount
      )} خرید هم‌زمان با اطمینان ${toPersianDigits(pair.confidencePercent)}٪).`,
      imageUrl: pair.productAImage,
      bundlePrice: pair.suggestedBundlePrice,
      components: [
        { productId: pair.productAId, quantity: 1 },
        { productId: pair.productBId, quantity: 1 },
      ],
      active: true,
    });
    navigate('/products/bundles');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="تحلیل سودآوری محصولات و سبد خرید"
        subtitle="ارزیابی حاشیه سود واقعی هر کالا بر اساس میانگین بهای تمام‌شده انبار و شناسایی محصولات مکمل پرتکرار در سبد خرید مشتریان."
        actions={
          <div className="flex items-center gap-2">
            <Link to="/reports/simulator">
              <Button variant="secondary" size="sm" icon={<TrendingUp className="w-4 h-4" />}>
                شبیه‌ساز قیمت و سود
              </Button>
            </Link>
            <Link to="/products/bundles">
              <Button variant="primary" size="sm" icon={<Layers className="w-4 h-4" />}>
                مدیریت بسته‌های محصول
              </Button>
            </Link>
          </div>
        }
      />

      <AnimatedTabs
        layoutId="profitability-analytics-tabs"
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as AnalyticsTab)}
        tabs={[
          {
            id: 'profitability',
            label: 'تحلیل سود هر محصول (COGS)',
            icon: <BarChart3 className="w-4 h-4" />,
            badge: toPersianDigits(profitabilityRows.length),
          },
          {
            id: 'basket',
            label: 'تحلیل سبد خرید و محصولات مکمل',
            icon: <ShoppingBasket className="w-4 h-4" />,
            badge: toPersianDigits(basketPairs.length),
          },
        ]}
      />

      <AnimatedTabPanel tabKey={activeTab}>
        {activeTab === 'profitability' ? (
          <div className="space-y-5">
            {/* KPI Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="ocean-panel p-4">
                <p className="text-[12px] text-[#6B768B]">درآمد فروش تحقق‌یافته</p>
                <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
                  {formatToman(kpis.totalRevenue)}
                </p>
                <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">
                  بهای تمام‌شده: {formatToman(kpis.totalCogs)}
                </p>
              </div>
              <div className="ocean-panel p-4">
                <p className="text-[12px] text-[#6B768B]">سود ناخالص تحقق‌یافته</p>
                <p className="text-[20px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1.5">
                  {formatToman(kpis.totalGrossProfit)}
                </p>
                <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">بر اساس فاکتورهای صادرشده</p>
              </div>
              <div className="ocean-panel p-4">
                <p className="text-[12px] text-[#6B768B]">میانگین وزنی حاشیه سود</p>
                <p className="text-[20px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1.5">
                  {toPersianDigits(kpis.weightedMargin)}٪
                </p>
                <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">سود ناخالص به فروش خالص</p>
              </div>
              <div className="ocean-panel p-4">
                <p className="text-[12px] text-[#6B768B]">سود بالقوه موجودی فعلی انبار</p>
                <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
                  {formatToman(kpis.totalPotential)}
                </p>
                <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">مبتنی بر نرخ خرده‌فروشی فعلی</p>
              </div>
            </div>

            {/* Chart: Revenue vs Gross Profit per top products */}
            <div className="ocean-panel p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                    مقایسه درآمد فروش، بهای تمام‌شده و سود ناخالص کالاهای برتر
                  </h2>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                    نمایش ۷ محصول اول بر اساس بیشترین سهم در سود ناخالص فروشگاه
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[12px] text-[var(--tadbir-text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[var(--tadbir-primary)]" />
                    درآمد فروش
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#CBD5E7]" />
                    بهای تمام‌شده
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#21825B]" />
                    سود ناخالص
                  </span>
                </div>
              </div>
              <div className="h-[260px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9EDF5" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: 'var(--tadbir-text-muted)' }}
                      axisLine={{ stroke: 'var(--tadbir-border)' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v: number) => formatCompactToman(v)}
                      tick={{ fontSize: 11, fill: 'var(--tadbir-text-muted)' }}
                      axisLine={false}
                      tickLine={false}
                      width={64}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '14px',
                        border: '1px solid #DCE3F0',
                        boxShadow: '0 8px 24px -8px rgba(23,31,46,0.12)',
                        direction: 'rtl',
                        textAlign: 'right',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, name?: unknown) => {
                        const label =
                          name === 'revenue'
                            ? 'درآمد فروش'
                            : name === 'cogs'
                              ? 'بهای تمام‌شده'
                              : 'سود ناخالص';
                        return [formatToman(Number(val) || 0), label];
                      }}
                    />
                    <Bar dataKey="revenue" fill="var(--tadbir-primary)" radius={[6, 6, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="cogs" fill="#CBD5E7" radius={[6, 6, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="profit" fill="#21825B" radius={[6, 6, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Filter Toolbar + Detailed Table */}
            <div className="ocean-panel overflow-hidden">
              <div className="p-4 border-b border-[#EEF1F7] flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-4 h-4 text-[#7B869B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="جستجوی نام محصول، SKU یا دسته‌بندی..."
                    className="w-full h-9 bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-control-border)] rounded-xl pr-9 pl-3 text-[13px] text-[var(--tadbir-text-primary)] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="w-44">
                    <CustomSelect
                      size="sm"
                      value={channelFilter}
                      onChange={(v) => setChannelFilter(v as 'all' | 'retail' | 'wholesale')}
                      options={[
                        { value: 'all', label: 'همه کانال‌های فروش' },
                        { value: 'retail', label: 'فقط خرده‌فروشی' },
                        { value: 'wholesale', label: 'فقط فروش عمده' },
                      ]}
                    />
                  </div>
                  <div className="w-48">
                    <CustomSelect
                      size="sm"
                      value={sortBy}
                      onChange={(v) => setSortBy(v as typeof sortBy)}
                      options={[
                        { value: 'profit', label: 'مرتب‌سازی: بیشترین سود کل' },
                        { value: 'margin', label: 'مرتب‌سازی: بالاترین حاشیه ٪' },
                        { value: 'revenue', label: 'مرتب‌سازی: بیشترین درآمد' },
                        { value: 'potential', label: 'مرتب‌سازی: سود بالقوه انبار' },
                      ]}
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFD] border-b border-[#EAEEF6] text-[12px] text-[#647087]">
                      <th className="py-3 px-4 font-medium">محصول</th>
                      <th className="py-3 px-3 font-medium">قیمت فروش</th>
                      <th className="py-3 px-3 font-medium">بهای تمام‌شده (میانگین)</th>
                      <th className="py-3 px-3 font-medium">سود واحد</th>
                      <th className="py-3 px-3 font-medium">فروش (تعداد)</th>
                      <th className="py-3 px-3 font-medium">سود کل تحقق‌یافته</th>
                      <th className="py-3 px-3 font-medium">حاشیه سود</th>
                      <th className="py-3 px-4 font-medium text-left">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFF2F8] text-[13px]">
                    {filteredProfitRows.map((row) => {
                      const tone =
                        row.realizedMarginPercent >= 32
                          ? 'success'
                          : row.realizedMarginPercent >= 20
                            ? 'info'
                            : 'warning';
                      return (
                        <tr key={row.productId} className="hover:bg-[var(--tadbir-glass-subtle)] transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3 min-w-[200px]">
                              <ProductThumb src={row.imageUrl} alt={row.name} size="sm" />
                              <div className="min-w-0">
                                <Link
                                  to={`/products/${row.productId}`}
                                  className="font-medium text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] block truncate"
                                >
                                  {row.name}
                                </Link>
                                <span className="text-[11px] text-[var(--tadbir-text-muted)] font-mono" dir="ltr">
                                  {row.sku}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 tabular-nums text-[var(--tadbir-text-primary)]">
                            <div>{formatToman(row.retailPrice, { withUnit: false })}</div>
                            <div className="text-[11px] text-[var(--tadbir-text-muted)]">
                              عمده: {formatToman(row.wholesaleGoldPrice, { withUnit: false })}
                            </div>
                          </td>
                          <td className="py-3 px-3 tabular-nums text-[var(--tadbir-text-secondary)]">
                            <div>{formatToman(row.unitCostAvg, { withUnit: false })}</div>
                            <div className="text-[11px] text-[var(--tadbir-text-muted)]">
                              آخرین خرید: {formatToman(row.lastPurchaseCost, { withUnit: false })}
                            </div>
                          </td>
                          <td className="py-3 px-3 tabular-nums font-medium text-[var(--tadbir-success-fg)]">
                            {formatToman(row.retailUnitProfit, { withUnit: false })}
                          </td>
                          <td className="py-3 px-3 tabular-nums text-[var(--tadbir-text-primary)]">
                            <div>{formatPersianNumber(row.unitsSold)} عدد</div>
                            <div className="text-[11px] text-[var(--tadbir-text-muted)]">
                              موجودی: {formatPersianNumber(row.availableStock)}
                            </div>
                          </td>
                          <td className="py-3 px-3 tabular-nums font-semibold text-[var(--tadbir-text-primary)]">
                            {formatToman(row.realizedGrossProfit)}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-col gap-1 min-w-[92px]">
                              <StatusText
                                tone={tone}
                                label={`${toPersianDigits(row.realizedMarginPercent)}٪`}
                              />
                              <div className="h-1.5 w-full rounded-full bg-[#EDF1F8] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    tone === 'success'
                                      ? 'bg-[#21825B]'
                                      : tone === 'info'
                                        ? 'bg-[var(--tadbir-primary)]'
                                        : 'bg-[#C47C1A]'
                                  }`}
                                  style={{
                                    width: `${Math.min(100, Math.max(6, row.realizedMarginPercent * 1.6))}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-left">
                            <Link
                              to="/pricing"
                              className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline"
                            >
                              بازبینی قیمت
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="ocean-panel p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                  الگوهای خرید هم‌زمان مشتریان (Basket Affinity)
                </h2>
                <p className="text-[12.5px] text-[#68738A] mt-1">
                  زوج‌کالاهایی که بیشترین تکرار هم‌زمان را در فاکتورهای صادرشده داشته‌اند؛ می‌توانید هر پیشنهاد را با یک کلیک به بسته ترکیبی (Bundle) تبدیل کنید.
                </p>
              </div>
              <div className="flex items-center gap-2 text-[12px] text-[var(--tadbir-text-secondary)]">
                <ArrowUpDown className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <span>تحلیل بر پایه {toPersianDigits(invoices.length)} فاکتور ثبت‌شده</span>
              </div>
            </div>

            {basketPairs.length === 0 ? (
              <EmptyState
                icon={<ShoppingBasket className="w-6 h-6" />}
                title="الگوی تکرارشونده‌ای ثبت نشده است"
                description="برای شناسایی محصولات مکمل، حداقل به چند فاکتور چندقلمی نیاز است."
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {basketPairs.map((pair) => (
                  <div
                    key={pair.pairKey}
                    className="ocean-panel p-4 flex flex-col justify-between gap-4 hover:border-[#C5D1E8] transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2.5 flex-1 min-w-0 bg-[var(--tadbir-glass-subtle)] rounded-xl p-2.5 border border-[#ECEFF6]">
                        <ProductThumb src={pair.productAImage} alt={pair.productAName} size="sm" />
                        <span className="text-[12.5px] font-medium text-[var(--tadbir-text-primary)] truncate">
                          {pair.productAName}
                        </span>
                      </div>
                      <span className="text-[13px] font-bold text-[var(--tadbir-primary-text)] shrink-0">+</span>
                      <div className="flex items-center gap-2.5 flex-1 min-w-0 bg-[var(--tadbir-glass-subtle)] rounded-xl p-2.5 border border-[#ECEFF6]">
                        <ProductThumb src={pair.productBImage} alt={pair.productBName} size="sm" />
                        <span className="text-[12.5px] font-medium text-[var(--tadbir-text-primary)] truncate">
                          {pair.productBName}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center bg-[var(--tadbir-glass-subtle)] rounded-xl p-3 border border-[#EFF2F8]">
                      <div>
                        <p className="text-[11px] text-[#727D93]">تعداد خرید هم‌زمان</p>
                        <p className="text-[14px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-0.5">
                          {toPersianDigits(pair.coOccurrenceCount)} فاکتور
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#727D93]">ضریب اطمینان</p>
                        <p className="text-[14px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-0.5">
                          {toPersianDigits(pair.confidencePercent)}٪
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#727D93]">سهم از کل سفارش‌ها</p>
                        <p className="text-[14px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-0.5">
                          {toPersianDigits(pair.supportPercent)}٪
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#EFF2F8]">
                      <div className="text-[12px] text-[var(--tadbir-text-secondary)]">
                        <span>مجموع تک‌فروشی: </span>
                        <span className="line-through text-[var(--tadbir-text-muted)] tabular-nums">
                          {formatToman(pair.combinedRetailPrice)}
                        </span>
                        <span className="mx-2 text-[var(--tadbir-text-disabled)]">|</span>
                        <span>پیشنهاد بسته (۱۰٪ تخفیف): </span>
                        <strong className="text-[var(--tadbir-text-primary)] tabular-nums">
                          {formatToman(pair.suggestedBundlePrice)}
                        </strong>
                      </div>
                      <Button
                        size="sm"
                        variant="subtle"
                        icon={<PackagePlus className="w-3.5 h-3.5" />}
                        onClick={() => handleQuickCreateBundle(pair)}
                      >
                        ساخت بسته ترکیبی
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </AnimatedTabPanel>
    </div>
  );
}
