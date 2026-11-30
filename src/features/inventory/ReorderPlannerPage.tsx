import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackagePlus, RefreshCw, SlidersHorizontal, TrendingDown } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { StatusText } from '../../components/ui/StateViews';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import {
  computeReorderSuggestions,
  type ReorderUrgency,
} from '../../domain/operationsIntelligence';
import { useAdminStore } from '../../services/store';

const URGENCY_META: Record<ReorderUrgency, { label: string; tone: 'danger' | 'warning' | 'info' | 'success' }> = {
  critical: { label: 'بحرانی (سفارش فوری)', tone: 'danger' },
  reorder_now: { label: 'رسیده به نقطه سفارش', tone: 'warning' },
  watch: { label: 'نزدیک نقطه سفارش', tone: 'info' },
  healthy: { label: 'موجودی مطلوب', tone: 'success' },
};

export function ReorderPlannerPage() {
  const { products, stocks, invoices } = useAdminStore();

  const [safetyBufferDays, setSafetyBufferDays] = useState(7);
  const [targetCoverDays, setTargetCoverDays] = useState(30);
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | 'actionable' | ReorderUrgency>('all');

  const suggestions = useMemo(
    () =>
      computeReorderSuggestions({
        products,
        stocks,
        invoices,
        safetyBufferDays,
        targetCoverDays,
      }),
    [invoices, products, safetyBufferDays, stocks, targetCoverDays]
  );

  const filtered = useMemo(() => {
    if (urgencyFilter === 'all') return suggestions;
    if (urgencyFilter === 'actionable') {
      return suggestions.filter((s) => s.urgency === 'critical' || s.urgency === 'reorder_now');
    }
    return suggestions.filter((s) => s.urgency === urgencyFilter);
  }, [suggestions, urgencyFilter]);

  const kpis = useMemo(() => {
    const critical = suggestions.filter((s) => s.urgency === 'critical').length;
    const reorderNow = suggestions.filter((s) => s.urgency === 'reorder_now').length;
    const totalQty = suggestions.reduce((s, i) => s + i.recommendedOrderQty, 0);
    const totalBudget = suggestions.reduce((s, i) => s + i.estimatedOrderBudget, 0);
    return { critical, reorderNow, totalQty, totalBudget };
  }, [suggestions]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="برنامه‌ریز هوشمند تأمین و نقطه سفارش مجدد (ROP)"
        subtitle="محاسبه هوشمند نقطه سفارش مجدد بر اساس سرعت فروش، زمان تحویل تأمین‌کننده (Lead Time) و موجودی اطمینان — با ثبت خرید فوری"
        meta={`${formatPersianNumber(kpis.critical + kpis.reorderNow)} کالا نیازمند سفارش`}
        actions={
          <Link to="/purchasing/new">
            <Button variant="primary" size="sm" icon={<PackagePlus className="w-4 h-4" />}>
              ثبت سفارش خرید دستی
            </Button>
          </Link>
        }
      />

      {/* KPI Summary Strip */}
      <div className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">کالاهای وضعیت بحرانی</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-error-fg)] mt-1 tabular-nums">
            {formatPersianNumber(kpis.critical)} کالا
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">کمتر از نصف موجودی اطمینان</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">رسیده به نقطه سفارش مجدد</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-warning-fg)] mt-1 tabular-nums">
            {formatPersianNumber(kpis.reorderNow)} کالا
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">پیشنهاد ثبت خرید در این هفته</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">مجموع تیراژ پیشنهادی خرید</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] mt-1 tabular-nums">
            {formatPersianNumber(kpis.totalQty)} عدد
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">
            پوشش {formatPersianNumber(targetCoverDays)} روز فروش
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">بودجه برآوردی تأمین پیشنهادی</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-primary-text)] mt-1 tabular-nums">
            {formatToman(kpis.totalBudget)}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">بر اساس بهترین نرخ تأمین‌کننده</p>
        </div>
      </div>

      {/* Planning Controls */}
      <div className="woodsy-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[13px] font-medium text-[var(--tadbir-text-primary)] inline-flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
            پارامترهای محاسبه:
          </span>
          <CustomSelect
            size="sm"
            value={String(safetyBufferDays)}
            onChange={(v) => setSafetyBufferDays(Number(v))}
            className="w-48"
            options={[
              { value: '4', label: 'حاشیه اطمینان: ۴ روز' },
              { value: '7', label: 'حاشیه اطمینان: ۷ روز (پیشنهادی)' },
              { value: '12', label: 'حاشیه اطمینان: ۱۲ روز (محافظه‌کارانه)' },
            ]}
          />
          <CustomSelect
            size="sm"
            value={String(targetCoverDays)}
            onChange={(v) => setTargetCoverDays(Number(v))}
            className="w-48"
            options={[
              { value: '20', label: 'پوشش موجودی هدف: ۲۰ روز' },
              { value: '30', label: 'پوشش موجودی هدف: ۳۰ روز' },
              { value: '45', label: 'پوشش موجودی هدف: ۴۵ روز' },
            ]}
          />
        </div>

        <CustomSelect
          size="sm"
          value={urgencyFilter}
          onChange={(v) => setUrgencyFilter(v as typeof urgencyFilter)}
          className="w-52"
          options={[
            { value: 'all', label: 'همه کالاهای کاتالوگ' },
            { value: 'actionable', label: 'فقط نیازمند سفارش (بحرانی + ROP)' },
            { value: 'critical', label: 'فقط بحرانی' },
            { value: 'reorder_now', label: 'رسیده به نقطه سفارش' },
            { value: 'healthy', label: 'موجودی مطلوب' },
          ]}
        />
      </div>

      {/* Suggestions Table */}
      <div className="woodsy-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] min-w-[920px]">
            <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
              <tr>
                <th className="py-3 px-4 text-right font-medium">محصول و تأمین‌کننده پیشنهادی</th>
                <th className="py-3 px-4 text-center font-medium">موجودی قابل فروش</th>
                <th className="py-3 px-4 text-center font-medium">نقطه سفارش (ROP)</th>
                <th className="py-3 px-4 text-center font-medium">سرعت فروش / تحویل</th>
                <th className="py-3 px-4 text-center font-medium">پوشش باقی‌مانده</th>
                <th className="py-3 px-4 text-right font-medium">وضعیت</th>
                <th className="py-3 px-4 text-left font-medium">تعداد و بودجه پیشنهادی</th>
                <th className="py-3 px-4 text-left font-medium">ثبت خرید</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
              {filtered.map((row) => {
                const meta = URGENCY_META[row.urgency];
                const buyUrl = `/purchasing/new?product=${row.productId}${
                  row.preferredSupplierId ? `&supplier=${row.preferredSupplierId}` : ''
                }`;
                return (
                  <tr key={row.productId} className="hover:bg-[var(--tadbir-glass-subtle)]">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <ProductThumb src={row.imageUrl} alt={row.name} size="sm" />
                        <div className="min-w-0">
                          <Link
                            to={`/products/${row.productId}`}
                            className="font-semibold text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] block truncate max-w-[230px]"
                          >
                            {row.name}
                          </Link>
                          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                            {row.preferredSupplierName} ·{' '}
                            <span className="font-mono">{row.sku}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center tabular-nums">
                      <span className="font-bold text-[var(--tadbir-text-primary)]">
                        {formatPersianNumber(row.availableQty)}
                      </span>
                      <span className="block text-[11px] text-[var(--tadbir-text-muted)]">
                        رزرو: {formatPersianNumber(row.reservedQty)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center tabular-nums font-semibold text-[var(--tadbir-primary-text)]">
                      {formatPersianNumber(row.reorderPoint)} عدد
                      <span className="block text-[11px] font-normal text-[var(--tadbir-text-muted)]">
                        اطمینان: {formatPersianNumber(row.safetyStock)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center tabular-nums text-[var(--tadbir-text-secondary)]">
                      <span>{formatPersianNumber(row.dailyVelocity)} عدد/روز</span>
                      <span className="block text-[11px] text-[var(--tadbir-text-muted)]">
                        تحویل: {formatPersianNumber(row.leadTimeDays)} روز
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center tabular-nums">
                      <span
                        className={`font-semibold inline-flex items-center gap-1 ${
                          row.daysOfCover <= row.leadTimeDays ? 'text-[var(--tadbir-error-fg)]' : 'text-[var(--tadbir-text-primary)]'
                        }`}
                      >
                        {row.daysOfCover <= row.leadTimeDays && (
                          <TrendingDown className="w-3.5 h-3.5" />
                        )}
                        {formatPersianNumber(row.daysOfCover)} روز
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText tone={meta.tone} label={meta.label} />
                    </td>
                    <td className="py-3.5 px-4 text-left tabular-nums whitespace-nowrap">
                      {row.recommendedOrderQty > 0 ? (
                        <>
                          <p className="font-bold text-[var(--tadbir-text-primary)]">
                            {formatPersianNumber(row.recommendedOrderQty)} عدد
                          </p>
                          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                            {formatToman(row.estimatedOrderBudget)}
                          </p>
                        </>
                      ) : (
                        <span className="text-[var(--tadbir-text-muted)]">فعلاً نیاز نیست</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-left whitespace-nowrap">
                      <Link to={buyUrl}>
                        <Button
                          variant={row.recommendedOrderQty > 0 ? 'primary' : 'ghost'}
                          size="sm"
                          icon={<RefreshCw className="w-3.5 h-3.5" />}
                        >
                          ثبت خرید
                        </Button>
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
  );
}
