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
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FlaskConical,
  Percent,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Modal } from '../../components/ui/Modal';
import {
  formatCompactToman,
  formatPersianNumber,
  formatToman,
  toPersianDigits,
} from '../../domain/formatters';
import {
  simulateBulkPurchase,
  simulatePartnerDiscount,
  simulatePriceChange,
} from '../../domain/businessIntelligence';
import { computeProductStockSummary } from '../../domain/invoice';
import { useAdminStore } from '../../services/store';

type SimTab = 'price' | 'bulk_purchase' | 'partner_discount';

export function WhatIfSimulatorPage() {
  const {
    products,
    stocks,
    parties,
    financialAccounts,
    updateProductPricing,
    pushToast,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<SimTab>('price');

  // Scenario 1: Price change
  const [priceProductId, setPriceProductId] = useState(products[0]?.id ?? '');
  const [priceChangePct, setPriceChangePct] = useState(10);
  const [monthlyUnitsBaseline, setMonthlyUnitsBaseline] = useState(28);
  const [elasticity, setElasticity] = useState(-0.3);
  const [confirmApplyOpen, setConfirmApplyOpen] = useState(false);

  // Scenario 2: Bulk purchase
  const [bulkProductId, setBulkProductId] = useState(products[1]?.id ?? products[0]?.id ?? '');
  const [bulkQty, setBulkQty] = useState(50);
  const [bulkUnitCost, setBulkUnitCost] = useState<number | null>(null);
  const [upfrontPercent, setUpfrontPercent] = useState(50);

  // Scenario 3: Partner discount
  const partnerParties = useMemo(
    () => parties.filter((p) => p.type === 'partner_store'),
    [parties]
  );
  const [partnerId, setPartnerId] = useState(partnerParties[0]?.id ?? '');
  const [discountProductId, setDiscountProductId] = useState(products[0]?.id ?? '');
  const [discountQty, setDiscountQty] = useState(20);
  const [partnerDiscountPct, setPartnerDiscountPct] = useState(15);

  const totalLiquidCash = useMemo(
    () =>
      financialAccounts
        .filter((a) => a.status === 'active')
        .reduce((s, a) => s + a.balanceToman, 0),
    [financialAccounts]
  );

  const selectedPriceProduct = useMemo(
    () => products.find((p) => p.id === priceProductId) ?? products[0],
    [products, priceProductId]
  );

  const priceSim = useMemo(() => {
    if (!selectedPriceProduct) return null;
    return simulatePriceChange({
      currentPrice: selectedPriceProduct.pricing.retailStandardPrice,
      unitCost: selectedPriceProduct.pricing.averageInventoryValuation,
      monthlyUnitsBaseline,
      priceChangePercent: priceChangePct,
      demandElasticity: elasticity,
    });
  }, [selectedPriceProduct, monthlyUnitsBaseline, priceChangePct, elasticity]);

  const selectedBulkProduct = useMemo(
    () => products.find((p) => p.id === bulkProductId) ?? products[0],
    [products, bulkProductId]
  );
  const effectiveBulkUnitCost =
    bulkUnitCost ?? selectedBulkProduct?.pricing.lastPurchasePrice ?? 350_000;

  const bulkSim = useMemo(() => {
    if (!selectedBulkProduct) return null;
    const stock = computeProductStockSummary(stocks, selectedBulkProduct.id);
    return simulateBulkPurchase({
      orderQty: bulkQty,
      unitCost: effectiveBulkUnitCost,
      upfrontPercent,
      currentStockQty: stock.physicalQty,
      currentAvgCost: selectedBulkProduct.pricing.averageInventoryValuation,
      retailPrice: selectedBulkProduct.pricing.retailStandardPrice,
      currentLiquidCash: totalLiquidCash,
    });
  }, [
    selectedBulkProduct,
    stocks,
    bulkQty,
    effectiveBulkUnitCost,
    upfrontPercent,
    totalLiquidCash,
  ]);

  const selectedDiscountProduct = useMemo(
    () => products.find((p) => p.id === discountProductId) ?? products[0],
    [products, discountProductId]
  );
  const selectedPartner = useMemo(
    () => partnerParties.find((p) => p.id === partnerId) ?? partnerParties[0],
    [partnerParties, partnerId]
  );

  const partnerSim = useMemo(() => {
    if (!selectedDiscountProduct) return null;
    const plId = selectedPartner?.priceListId ?? 'pl-wholesale-gold';
    const baseWholesale =
      selectedDiscountProduct.pricing.wholesalePartnerPrices[plId] ??
      selectedDiscountProduct.pricing.retailStandardPrice;
    return simulatePartnerDiscount({
      baseUnitPrice: baseWholesale,
      unitCost: selectedDiscountProduct.pricing.averageInventoryValuation,
      quantity: discountQty,
      discountPercent: partnerDiscountPct,
      safeMarginFloorPercent: 18,
    });
  }, [selectedDiscountProduct, selectedPartner, discountQty, partnerDiscountPct]);

  const productOptions = useMemo(
    () =>
      products.map((p) => ({
        value: p.id,
        label: p.name,
        description: `${p.sku} · فروش ${formatToman(p.pricing.retailStandardPrice)}`,
      })),
    [products]
  );

  const handleConfirmApplyPrice = () => {
    if (!selectedPriceProduct || !priceSim) return;
    updateProductPricing(selectedPriceProduct.id, (prev) => ({
      ...prev,
      retailStandardPrice: priceSim.simulatedPrice,
    }));
    setConfirmApplyOpen(false);
    pushToast({
      tone: 'success',
      title: 'قیمت شبیه‌سازی‌شده با تأیید شما اعمال شد',
      description: `قیمت خرده‌فروشی «${selectedPriceProduct.name}» به ${formatToman(
        priceSim.simulatedPrice
      )} به‌روزرسانی شد.`,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="شبیه‌ساز تصمیم‌های تجاری (What-If Simulator)"
        subtitle="پیش‌نمایش دقیق اثر تغییر قیمت، خرید عمده و تخفیف‌های همکاری بر حاشیه سود و نقدینگی قبل از اعمال هرگونه تغییر در سامانه."
        icon={<FlaskConical className="w-5 h-5" />}
        eyebrow="هوش تجاری و شبیه‌سازی مالی"
      />

      {/* Safe Preview Notice */}
      <div className="rounded-2xl bg-[#EEF2FA] border border-[#D4DFF2] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-[13px] text-[#283B66]">
          <ShieldCheck className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0" />
          <span>
            <strong>حالت پیش‌نمایش امن فعال است:</strong> تمام محاسبات زیر صرفاً شبیه‌سازی بوده و تا زمان تأیید صریح شما هیچ تغییری در قیمت‌ها، انبار یا حساب‌های مالی اعمال نمی‌شود.
          </span>
        </div>
        <span className="text-[12px] text-[#4C5E85] tabular-nums">
          نقدینگی فعال فعلی: <strong>{formatToman(totalLiquidCash)}</strong>
        </span>
      </div>

      <AnimatedTabs
        layoutId="whatif-simulator-tabs"
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as SimTab)}
        tabs={[
          {
            id: 'price',
            label: 'شبیه‌ساز تغییر قیمت فروش',
            icon: <TrendingUp className="w-4 h-4" />,
          },
          {
            id: 'bulk_purchase',
            label: 'شبیه‌ساز خرید عمده و نقدینگی',
            icon: <ShoppingCart className="w-4 h-4" />,
          },
          {
            id: 'partner_discount',
            label: 'شبیه‌ساز تخفیف سفارش همکار',
            icon: <Percent className="w-4 h-4" />,
          },
        ]}
      />

      <AnimatedTabPanel tabKey={activeTab}>
        {activeTab === 'price' && priceSim && selectedPriceProduct && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Controls */}
            <div className="lg:col-span-5 ocean-panel p-5 space-y-5">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">پارامترهای سناریو قیمت</h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  محصول و درصد افزایش یا کاهش قیمت را تنظیم کنید.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">انتخاب محصول</label>
                <CustomSelect
                  value={priceProductId}
                  onChange={setPriceProductId}
                  options={productOptions}
                  searchable
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-medium text-[var(--tadbir-text-secondary)]">درصد تغییر قیمت فروش</span>
                  <span
                    className={`font-bold tabular-nums ${
                      priceChangePct >= 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
                    }`}
                  >
                    {priceChangePct > 0 ? `+${toPersianDigits(priceChangePct)}٪` : `${toPersianDigits(priceChangePct)}٪`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={40}
                  step={1}
                  value={priceChangePct}
                  onChange={(e) => setPriceChangePct(Number(e.target.value))}
                  className="w-full accent-[var(--tadbir-primary)] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-[#838EA3] tabular-nums">
                  <span>۳۰٪−</span>
                  <span>۰٪</span>
                  <span>+۱۰٪</span>
                  <span>+۲۵٪</span>
                  <span>+۴۰٪</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">
                    فروش ماهانه پایه (عدد)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={monthlyUnitsBaseline}
                    onChange={(e) => setMonthlyUnitsBaseline(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] tabular-nums focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">حساسیت تقاضا</label>
                  <CustomSelect
                    value={String(elasticity)}
                    onChange={(v) => setElasticity(Number(v))}
                    options={[
                      { value: '-0.15', label: 'تقاضای کم‌حساس (−۰٫۱۵)' },
                      { value: '-0.3', label: 'متعادل استاندارد (−۰٫۳۰)' },
                      { value: '-0.6', label: 'حساس به قیمت (−۰٫۶۰)' },
                    ]}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#EEF1F7] flex items-center justify-between gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setPriceChangePct(10);
                    setMonthlyUnitsBaseline(28);
                    setElasticity(-0.3);
                  }}
                >
                  بازنشانی سناریو
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={priceChangePct === 0}
                  onClick={() => setConfirmApplyOpen(true)}
                >
                  تأیید و اعمال قیمت جدید
                </Button>
              </div>
            </div>

            {/* Live Preview */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="ocean-panel p-4">
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">قیمت پیش‌بینی‌شده</p>
                  <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
                    {formatToman(priceSim.simulatedPrice)}
                  </p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
                    فعلی: {formatToman(priceSim.currentPrice)}
                  </p>
                </div>
                <div className="ocean-panel p-4">
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">حاشیه سود جدید</p>
                  <p className="text-[19px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
                    {toPersianDigits(priceSim.simulatedMarginPercent)}٪
                  </p>
                  <p
                    className={`text-[11px] font-medium mt-1 tabular-nums ${
                      priceSim.marginDeltaPoints >= 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
                    }`}
                  >
                    {priceSim.marginDeltaPoints >= 0 ? '+' : ''}
                    {toPersianDigits(priceSim.marginDeltaPoints)} واحد درصد نسبت به {toPersianDigits(priceSim.currentMarginPercent)}٪
                  </p>
                </div>
                <div className="ocean-panel p-4">
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">تغییر سود ماهانه</p>
                  <p
                    className={`text-[19px] font-bold tabular-nums mt-1 ${
                      priceSim.monthlyProfitDelta >= 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
                    }`}
                  >
                    {priceSim.monthlyProfitDelta >= 0 ? '+' : ''}
                    {formatToman(priceSim.monthlyProfitDelta)}
                  </p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">
                    حجم فروش تخمینی: {formatPersianNumber(priceSim.projectedMonthlyUnits)} عدد
                  </p>
                </div>
              </div>

              <div className="ocean-panel p-5">
                <h3 className="text-[14px] font-semibold text-[var(--tadbir-text-primary)] mb-3">
                  مقایسه سود ماهانه (وضعیت فعلی در برابر سناریو شبیه‌سازی)
                </h3>
                <div className="h-[210px] w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        {
                          label: 'وضعیت فعلی',
                          profit: priceSim.currentMonthlyProfit,
                        },
                        {
                          label: 'سناریو شبیه‌سازی',
                          profit: priceSim.simulatedMonthlyProfit,
                        },
                      ]}
                      margin={{ top: 8, right: 16, left: 8, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E9EDF5" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#47536A' }} axisLine={false} tickLine={false} />
                      <YAxis
                        tickFormatter={(v: number) => formatCompactToman(v)}
                        tick={{ fontSize: 11, fill: 'var(--tadbir-text-muted)' }}
                        axisLine={false}
                        tickLine={false}
                        width={64}
                      />
                      <Tooltip
                        formatter={(val: unknown) => [formatToman(Number(val) || 0), 'سود ماهانه']}
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #DCE3F0',
                          direction: 'rtl',
                          textAlign: 'right',
                        }}
                      />
                      <Bar dataKey="profit" fill="var(--tadbir-primary)" radius={[8, 8, 0, 0]} maxBarSize={68} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'bulk_purchase' && bulkSim && selectedBulkProduct && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 ocean-panel p-5 space-y-4">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                  پارامترهای خرید عمده پیشنهادی
                </h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  برآورد نیاز نقدینگی، اثر بر میانگین بهای تمام‌شده و نقطه سر‌به‌سر فروش
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">کالای هدف خرید</label>
                <CustomSelect
                  value={bulkProductId}
                  onChange={(v) => {
                    setBulkProductId(v);
                    setBulkUnitCost(null);
                  }}
                  options={productOptions}
                  searchable
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">تعداد سفارش (عدد)</label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={bulkQty}
                    onChange={(e) => setBulkQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] tabular-nums focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">
                    بهای خرید واحد (تومان)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={10000}
                    value={effectiveBulkUnitCost}
                    onChange={(e) => setBulkUnitCost(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] tabular-nums focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-[12.5px]">
                  <span className="font-medium text-[var(--tadbir-text-secondary)]">درصد پیش‌پرداخت نقدی</span>
                  <strong className="text-[var(--tadbir-primary-text)] tabular-nums">
                    {toPersianDigits(upfrontPercent)}٪
                  </strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={upfrontPercent}
                  onChange={(e) => setUpfrontPercent(Number(e.target.value))}
                  className="w-full accent-[var(--tadbir-primary)] cursor-pointer"
                />
              </div>

              <div className="pt-2 border-t border-[#EEF1F7] flex justify-end">
                <Link to={`/purchasing/new?productId=${selectedBulkProduct.id}&qty=${bulkQty}`}>
                  <Button variant="primary" size="sm" icon={<ArrowUpRight className="w-4 h-4" />}>
                    انتقال این سناریو به فرم ثبت خرید
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="ocean-panel p-4">
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">ارزش کل سفارش خرید</p>
                  <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
                    {formatToman(bulkSim.totalPurchaseCost)}
                  </p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">
                    تعهد مدت‌دار: {formatToman(bulkSim.deferredPayable)}
                  </p>
                </div>
                <div className="ocean-panel p-4">
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">نقدینگی فوری موردنیاز</p>
                  <p className="text-[20px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
                    {formatToman(bulkSim.immediateCashNeeded)}
                  </p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">
                    مانده نقدینگی پس از پرداخت: {formatToman(bulkSim.postPurchaseLiquidCash)}
                  </p>
                </div>
                <div className="ocean-panel p-4">
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">میانگین جدید بهای تمام‌شده (WAC)</p>
                  <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
                    {formatToman(bulkSim.newWeightedAverageCost)}
                  </p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">
                    بهای میانگین فعلی: {formatToman(selectedBulkProduct.pricing.averageInventoryValuation)}
                  </p>
                </div>
                <div className="ocean-panel p-4">
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">نقطه سربه‌سر فروش (تعداد)</p>
                  <p className="text-[20px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1">
                    {formatPersianNumber(bulkSim.breakEvenUnitsAtRetail)} عدد
                  </p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">
                    برای بازگشت کامل سرمایه خرید با نرخ خرده‌فروشی
                  </p>
                </div>
              </div>

              <div
                className={`rounded-2xl p-4 border flex items-start gap-3 ${
                  bulkSim.cashCoverageAlert
                    ? 'bg-[#FFF5F5] border-[#F4C7CC] text-[#9E2A37]'
                    : 'bg-[#F2FAF6] border-[#C5E8D8] text-[#196648]'
                }`}
              >
                {bulkSim.cashCoverageAlert ? (
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div className="text-[13px] leading-relaxed">
                  {bulkSim.cashCoverageAlert ? (
                    <>
                      <strong>هشدار فشار نقدینگی:</strong> با این درصد پیش‌پرداخت، مانده حساب‌های نقدی فروشگاه به زیر ۵ میلیون تومان می‌رسد. پیشنهاد می‌شود خرید به‌صورت مرحله‌ای یا با پیش‌پرداخت کمتر ثبت شود.
                    </>
                  ) : (
                    <>
                      <strong>پوشش نقدینگی مطلوب است:</strong> پس از پرداخت پیش‌پرداخت این سفارش، حاشیه نقدینگی امن فروشگاه حفظ می‌شود.
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'partner_discount' && partnerSim && selectedDiscountProduct && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 ocean-panel p-5 space-y-4">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                  پارامترهای تخفیف سفارش همکار
                </h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  قبل از توافق تخفیف ویژه با فروشگاه همکار، سود دقیق سفارش را بسنجید.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">فروشگاه همکار</label>
                <CustomSelect
                  value={partnerId}
                  onChange={setPartnerId}
                  options={partnerParties.map((p) => ({
                    value: p.id,
                    label: p.name,
                    description: p.city,
                  }))}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">محصول سفارش</label>
                <CustomSelect
                  value={discountProductId}
                  onChange={setDiscountProductId}
                  options={productOptions}
                  searchable
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">تعداد سفارش</label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={discountQty}
                    onChange={(e) => setDiscountQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] tabular-nums focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">درصد تخفیف ویژه</label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={partnerDiscountPct}
                    onChange={(e) =>
                      setPartnerDiscountPct(Math.min(60, Math.max(0, Number(e.target.value) || 0)))
                    }
                    className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] tabular-nums focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="ocean-panel p-4">
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">مبلغ خالص فاکتور همکار</p>
                  <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
                    {formatToman(partnerSim.netOrderRevenue)}
                  </p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">
                    میزان تخفیف: {formatToman(partnerSim.discountAmount)}
                  </p>
                </div>
                <div className="ocean-panel p-4">
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">سود ناخالص این سفارش</p>
                  <p
                    className={`text-[19px] font-bold tabular-nums mt-1 ${
                      partnerSim.netGrossProfit >= 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
                    }`}
                  >
                    {formatToman(partnerSim.netGrossProfit)}
                  </p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">
                    بهای تمام‌شده: {formatToman(partnerSim.totalCogs)}
                  </p>
                </div>
                <div className="ocean-panel p-4">
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">حاشیه سود نهایی سفارش</p>
                  <p
                    className={`text-[19px] font-bold tabular-nums mt-1 ${
                      partnerSim.isBelowSafeMargin ? 'text-[var(--tadbir-error-fg)]' : 'text-[var(--tadbir-primary-text)]'
                    }`}
                  >
                    {toPersianDigits(partnerSim.marginPercent)}٪
                  </p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">کف امن پیشنهادی: ۱۸٪</p>
                </div>
              </div>

              <div
                className={`rounded-2xl p-4 border flex items-start gap-3 ${
                  partnerSim.isBelowSafeMargin
                    ? 'bg-[#FFF5F5] border-[#F4C7CC] text-[#9E2A37]'
                    : 'bg-[#F2FAF6] border-[#C5E8D8] text-[#196648]'
                }`}
              >
                {partnerSim.isBelowSafeMargin ? (
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div className="text-[13px] leading-relaxed">
                  {partnerSim.isBelowSafeMargin ? (
                    <>
                      <strong>هشدار افت حاشیه سود:</strong> اعمال {toPersianDigits(partnerDiscountPct)}٪ تخفیف روی نرخ همکار باعث می‌شود حاشیه سود سفارش به زیر کف امن ۱۸٪ برسد. پیشنهاد می‌شود درصد تخفیف کاهش یابد یا تسویه نقدی شرط شود.
                    </>
                  ) : (
                    <>
                      <strong>سودآوری سفارش در محدوده امن است:</strong> حتی با اعمال {toPersianDigits(partnerDiscountPct)}٪ تخفیف ویژه برای «{selectedPartner?.name ?? 'همکار'}»، سود ناخالص مطلوب حفظ می‌شود.
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </AnimatedTabPanel>

      <Modal
        open={confirmApplyOpen}
        onClose={() => setConfirmApplyOpen(false)}
        title="تأیید نهایی اعمال قیمت شبیه‌سازی‌شده"
        subtitle="این اقدام قیمت فروش خرده‌فروشی محصول انتخاب‌شده را در سامانه به‌روزرسانی می‌کند."
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setConfirmApplyOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={handleConfirmApplyPrice}>
              تأیید و ثبت قیمت جدید
            </Button>
          </div>
        }
      >
        {selectedPriceProduct && priceSim && (
          <div className="space-y-3 text-[13px] text-[var(--tadbir-text-secondary)]">
            <p>
              آیا مایلید قیمت خرده‌فروشی <strong>{selectedPriceProduct.name}</strong> از{' '}
              <span className="tabular-nums font-medium">
                {formatToman(priceSim.currentPrice)}
              </span>{' '}
              به{' '}
              <strong className="text-[var(--tadbir-primary-text)] tabular-nums">
                {formatToman(priceSim.simulatedPrice)}
              </strong>{' '}
              تغییر یابد؟
            </p>
            <p className="text-[12px] text-[var(--tadbir-text-muted)]">
              تغییر قیمت به‌صورت خودکار در تاریخچه نسخه‌های محصول نیز ثبت خواهد شد و قابل بازگردانی است.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
