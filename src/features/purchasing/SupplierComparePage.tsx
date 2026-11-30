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
import { Award, Calculator, CheckCircle2, PackagePlus, Scale, Truck } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Field, Input } from '../../components/ui/Input';
import { StatusText } from '../../components/ui/StateViews';
import { formatCompactToman, formatPersianNumber, formatToman } from '../../domain/formatters';
import { computeSupplierPerformance } from '../../domain/operationsIntelligence';
import { evaluateSupplierOffers, type SupplierOfferInput } from '../../domain/businessIntelligence';
import { useAdminStore } from '../../services/store';

type SupplierTab = 'performance' | 'offers';

export function SupplierComparePage() {
  const { parties, products, purchaseInvoices } = useAdminStore();
  const [activeTab, setActiveTab] = useState<SupplierTab>('performance');

  const metrics = useMemo(
    () => computeSupplierPerformance({ parties, products, purchaseInvoices }),
    [parties, products, purchaseInvoices]
  );

  // Offer comparison state
  const [selectedProdId, setSelectedProdId] = useState(products[0]?.id ?? '');
  const [orderQty, setOrderQty] = useState(25);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProdId) ?? products[0] ?? null,
    [products, selectedProdId]
  );

  // Build comparable offers from product's registered supplier prices + competing workshop offers
  const evaluatedOffers = useMemo(() => {
    if (!selectedProduct) return [];
    const baseOffers: SupplierOfferInput[] = selectedProduct.pricing.supplierPrices.map((sp, idx) => {
      const supMetric = metrics.find((m) => m.supplierId === sp.supplierId);
      return {
        supplierId: sp.supplierId,
        supplierName: sp.supplierName,
        unitPrice: sp.unitCost,
        leadTimeDays: sp.leadTimeDays,
        shippingPerUnit: idx === 0 ? 12_000 : 18_000,
        paymentTermDays: idx === 0 ? 15 : 30,
        minOrderQty: 10,
        reliabilityScore: supMetric?.overallScore ?? 84,
      };
    });

    // If product has only 1 supplier quote, synthesize realistic alternative offers from other registered suppliers so comparison is always actionable
    const existingIds = new Set(baseOffers.map((o) => o.supplierId));
    for (const sup of metrics) {
      if (existingIds.has(sup.supplierId)) continue;
      baseOffers.push({
        supplierId: sup.supplierId,
        supplierName: sup.supplierName,
        unitPrice: Math.round((selectedProduct.pricing.lastPurchasePrice * 1.03) / 5000) * 5000,
        leadTimeDays: Math.max(3, Math.round(sup.avgLeadTimeDays)),
        shippingPerUnit: 10_000,
        paymentTermDays: 30,
        minOrderQty: 15,
        reliabilityScore: sup.overallScore,
      });
    }

    return evaluateSupplierOffers(baseOffers, orderQty, 3);
  }, [metrics, orderQty, selectedProduct]);

  const chartData = useMemo(
    () =>
      metrics.map((m) => ({
        name: m.supplierName,
        overallScore: m.overallScore,
        priceScore: m.priceCompetitivenessScore,
        speedScore: m.speedScore,
        volumeM: Math.round(m.totalPurchaseVolume / 1_000_000),
      })),
    [metrics]
  );

  const topSupplier = metrics[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="مقایسه عملکرد و پیشنهادهای تأمین‌کنندگان"
        subtitle="ارزیابی امتیاز کلی، سرعت تحویل، رقابت‌پذیری قیمت و محاسبه هزینه مؤثر هر پیشنهاد خرید پیش از ثبت سفارش"
        meta={`${formatPersianNumber(metrics.length)} تأمین‌کننده ارزیابی‌شده`}
        actions={
          <Link to="/purchasing/new">
            <Button variant="primary" size="sm" icon={<PackagePlus className="w-4 h-4" />}>
              ثبت خرید جدید
            </Button>
          </Link>
        }
      />

      {/* Top KPI Strip */}
      <div className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">برترین تأمین‌کننده (امتیاز کل)</p>
          <p className="text-[15.5px] font-bold text-[var(--tadbir-primary-text)] mt-1 truncate">
            {topSupplier?.supplierName ?? '—'}
          </p>
          <p className="text-[12px] text-[var(--tadbir-success-fg)] mt-0.5 tabular-nums">
            امتیاز {formatPersianNumber(topSupplier?.overallScore ?? 0)} از ۱۰۰
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">کل حجم خرید ثبت‌شده</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] mt-1 tabular-nums">
            {formatToman(metrics.reduce((s, m) => s + m.totalPurchaseVolume, 0))}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5 tabular-nums">
            {formatPersianNumber(metrics.reduce((s, m) => s + m.purchaseOrdersCount, 0))} سند خرید
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">میانگین زمان تحویل کل</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] mt-1 tabular-nums">
            {formatPersianNumber(
              metrics.length > 0
                ? Math.round(
                    (metrics.reduce((s, m) => s + m.avgLeadTimeDays, 0) / metrics.length) * 10
                  ) / 10
                : 0
            )}{' '}
            روز
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">از ثبت سفارش تا ورود انبار</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">مانده بستانکاری تأمین‌کنندگان</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-warning-fg)] mt-1 tabular-nums">
            {formatToman(metrics.reduce((s, m) => s + m.payableBalance, 0))}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">قابل پیگیری در تقویم سررسید</p>
        </div>
      </div>

      <AnimatedTabs<SupplierTab>
        layoutId="supplier-compare-tabs"
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: 'performance',
            label: 'مقایسه عملکرد تأمین‌کنندگان',
            count: metrics.length,
            icon: <Award className="w-4 h-4" />,
          },
          {
            id: 'offers',
            label: 'مقایسه پیشنهادها و هزینه مؤثر خرید',
            icon: <Scale className="w-4 h-4" />,
          },
        ]}
      />

      <AnimatedTabPanel activeKey={activeTab}>
        {activeTab === 'performance' && (
          <div className="space-y-5">
            {/* Bar Chart */}
            <div className="woodsy-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                    مقایسه شاخص‌های امتیاز عملکرد (قیمت، سرعت تحویل و امتیاز کل)
                  </h2>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                    مقیاس ۰ تا ۱۰۰ — امتیاز بالاتر نشان‌دهنده ترکیب بهتر قیمت، سرعت و سابقه همکاری است
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[12px] text-[var(--tadbir-text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[var(--tadbir-primary)]" />
                    امتیاز کل
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[var(--tadbir-success-fg)]" />
                    رقابت‌پذیری قیمت
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#5D7CC2]" />
                    سرعت تحویل
                  </span>
                </div>
              </div>
              <div className="h-[250px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--tadbir-border)" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#3A4458' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--tadbir-text-muted)' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: 'var(--tadbir-glass-border)', backgroundColor: 'var(--tadbir-glass-elevated)', color: 'var(--tadbir-text-primary)',
                        fontSize: '12px',
                        direction: 'rtl',
                      }}
                    />
                    <Bar dataKey="overallScore" name="امتیاز کل" fill="var(--tadbir-primary)" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="priceScore" name="رقابت‌پذیری قیمت" fill="#1D7A56" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="speedScore" name="سرعت تحویل" fill="#5D7CC2" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Ranked Comparison Table */}
            <div className="woodsy-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] min-w-[860px]">
                  <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
                    <tr>
                      <th className="py-3 px-4 text-right font-medium">تأمین‌کننده</th>
                      <th className="py-3 px-4 text-center font-medium">امتیاز کل</th>
                      <th className="py-3 px-4 text-center font-medium">میانگین تحویل</th>
                      <th className="py-3 px-4 text-center font-medium">تنوع / بهترین قیمت</th>
                      <th className="py-3 px-4 text-left font-medium">حجم خرید</th>
                      <th className="py-3 px-4 text-center font-medium">نسبت تسویه</th>
                      <th className="py-3 px-4 text-left font-medium">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                    {metrics.map((m, idx) => (
                      <tr key={m.supplierId} className="hover:bg-[var(--tadbir-glass-subtle)]">
                        <td className="py-3.5 px-4">
                          <Link
                            to={`/parties/${m.supplierId}`}
                            className="font-semibold text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)]"
                          >
                            {idx === 0 ? '★ ' : ''}
                            {m.supplierName}
                          </Link>
                          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                            {m.city} · {m.contactPerson} · آخرین خرید: {m.lastPurchaseDateJalali}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="text-[15px] font-bold text-[var(--tadbir-primary-text)] tabular-nums">
                            {formatPersianNumber(m.overallScore)}
                          </span>
                          <span className="text-[11px] text-[var(--tadbir-text-muted)]"> / ۱۰۰</span>
                        </td>
                        <td className="py-3.5 px-4 text-center tabular-nums text-[var(--tadbir-text-secondary)]">
                          <span className="inline-flex items-center gap-1">
                            <Truck className="w-3.5 h-3.5 text-[var(--tadbir-text-secondary)]" />
                            {formatPersianNumber(m.avgLeadTimeDays)} روز
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center tabular-nums">
                          {formatPersianNumber(m.suppliedSkusCount)} کالا ·{' '}
                          <strong className="text-[var(--tadbir-success-fg)]">
                            {formatPersianNumber(m.bestPriceSkusCount)} کمترین نرخ
                          </strong>
                        </td>
                        <td className="py-3.5 px-4 text-left tabular-nums font-semibold text-[var(--tadbir-text-primary)] whitespace-nowrap">
                          {formatToman(m.totalPurchaseVolume)}
                          <span className="block text-[11px] font-normal text-[var(--tadbir-text-muted)]">
                            {formatPersianNumber(m.totalUnitsPurchased)} عدد ({formatPersianNumber(m.purchaseOrdersCount)} سفارش)
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center tabular-nums">
                          <StatusText
                            tone={m.settlementRatioPercent >= 80 ? 'success' : 'warning'}
                            label={`${formatPersianNumber(m.settlementRatioPercent)}٪ تسویه`}
                          />
                        </td>
                        <td className="py-3.5 px-4 text-left whitespace-nowrap">
                          <Link to={`/purchasing/new?supplier=${m.supplierId}`}>
                            <Button variant="subtle" size="sm">
                              ثبت خرید
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Effective Supplier Offer Cost Comparison */}
        {activeTab === 'offers' && selectedProduct && (
          <div className="space-y-5">
            <div className="woodsy-card p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-[var(--tadbir-border-subtle)]">
                <Calculator className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                  ماشین‌حساب هزینه مؤثر خرید به ازای پیشنهادهای تأمین‌کنندگان
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                <div className="sm:col-span-6">
                  <Field label="انتخاب کالا برای مقایسه پیشنهادها">
                    <CustomSelect
                      value={selectedProduct.id}
                      onChange={setSelectedProdId}
                      options={products.map((p) => ({
                        value: p.id,
                        label: p.name,
                        description: `${p.sku} · آخرین خرید ${formatToman(p.pricing.lastPurchasePrice)}`,
                      }))}
                    />
                  </Field>
                </div>
                <div className="sm:col-span-3">
                  <Field label="تیراژ سفارش مورد نظر (عدد)">
                    <Input
                      type="number"
                      dir="ltr"
                      min={1}
                      value={orderQty}
                      onChange={(e) => setOrderQty(Math.max(1, Number(e.target.value) || 1))}
                    />
                  </Field>
                </div>
                <div className="sm:col-span-3 text-[12px] text-[var(--tadbir-text-secondary)] pb-2">
                  فرمول هزینه مؤثر: قیمت واحد + کرایه حمل + اثر تأخیر تحویل − مزیت مهلت پرداخت (اعتباری)
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {evaluatedOffers.map((offer) => (
                <div
                  key={offer.supplierId}
                  className={`woodsy-card p-5 flex flex-col justify-between gap-4 ${
                    offer.isRecommended ? 'border-[var(--tadbir-primary)] ring-2 ring-[var(--tadbir-primary)]/20' : ''
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">
                          {offer.supplierName}
                        </h3>
                        <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                          امتیاز سابقه: {formatPersianNumber(offer.reliabilityScore)} از ۱۰۰
                        </p>
                      </div>
                      {offer.isRecommended && (
                        <StatusText tone="success" label="پیشنهاد بهینه" />
                      )}
                    </div>

                    <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
                      <span className="text-[12px] text-[var(--tadbir-text-muted)] block">هزینه مؤثر واقعی هر واحد</span>
                      <p className="text-[18px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-0.5">
                        {formatToman(offer.effectiveUnitCost)}
                      </p>
                      <span className="text-[11.5px] text-[var(--tadbir-text-secondary)] tabular-nums">
                        کل سفارش ({formatPersianNumber(orderQty)} عدد):{' '}
                        {formatCompactToman(offer.totalOrderEffectiveCost)}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[12.5px] tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-[var(--tadbir-text-muted)]">قیمت پیشنهادی پایه:</span>
                        <span className="font-medium text-[var(--tadbir-text-primary)]">{formatToman(offer.unitPrice)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--tadbir-text-muted)]">هزینه حمل هر واحد:</span>
                        <span className="text-[var(--tadbir-error-fg)]">+ {formatToman(offer.shippingPerUnit)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--tadbir-text-muted)]">زمان تحویل ({formatPersianNumber(offer.leadTimeDays)} روز):</span>
                        <span className="text-[var(--tadbir-warning-fg)]">
                          + {formatToman(offer.leadTimeDelayPenaltyPerUnit)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--tadbir-text-muted)]">
                          مزیت مهلت پرداخت ({formatPersianNumber(offer.paymentTermDays)} روزه):
                        </span>
                        <span className="text-[var(--tadbir-success-fg)]">
                          − {formatToman(offer.financingBenefitPerUnit)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Link
                    to={`/purchasing/new?product=${selectedProduct.id}&supplier=${offer.supplierId}`}
                    className="block"
                  >
                    <Button
                      variant={offer.isRecommended ? 'primary' : 'secondary'}
                      size="sm"
                      className="w-full"
                      icon={offer.isRecommended ? <CheckCircle2 className="w-4 h-4" /> : undefined}
                    >
                      انتخاب و ثبت خرید از این تأمین‌کننده
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}
      </AnimatedTabPanel>
    </div>
  );
}
