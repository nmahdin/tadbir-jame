import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  List,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { formatCompactToman, formatPersianNumber, formatToman, toPersianDigits } from '../../domain/formatters';
import {
  CURRENT_JALALI_TODAY,
  formatJalaliDate,
  getJalaliMonthDays,
  getJalaliMonthFirstWeekday,
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  parseJalaliDate,
} from '../../domain/jalali';
import { buildDueCalendarItems, groupDueItemsByDay } from '../../domain/operationsIntelligence';
import { computeCashflowForecast } from '../../domain/businessIntelligence';
import { useAdminStore } from '../../services/store';

type FinanceCalTab = 'calendar' | 'forecast';

export function DueCalendarPage({ defaultTab = 'calendar' }: { defaultTab?: FinanceCalTab }) {
  const { invoices, purchaseInvoices, transactions, financialAccounts } = useAdminStore();

  const [activeTab, setActiveTab] = useState<FinanceCalTab>(defaultTab);
  const todayParts = useMemo(() => parseJalaliDate(CURRENT_JALALI_TODAY)!, []);
  const [viewYear, setViewYear] = useState(todayParts.year);
  const [viewMonth, setViewMonth] = useState(todayParts.month);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'receivable' | 'payable' | 'overdue'>('all');
  const [horizonDays, setHorizonDays] = useState<14 | 30 | 60>(30);

  const allDueItems = useMemo(
    () =>
      buildDueCalendarItems({
        invoices,
        purchaseInvoices,
        transactions,
        todayJalali: CURRENT_JALALI_TODAY,
      }),
    [invoices, purchaseInvoices, transactions]
  );

  const filteredItems = useMemo(() => {
    return allDueItems.filter((item) => {
      if (directionFilter === 'receivable') return item.direction === 'receivable';
      if (directionFilter === 'payable') return item.direction === 'payable';
      if (directionFilter === 'overdue') return item.status === 'overdue';
      return true;
    });
  }, [allDueItems, directionFilter]);

  const monthDayMap = useMemo(
    () => groupDueItemsByDay(filteredItems, viewYear, viewMonth),
    [filteredItems, viewMonth, viewYear]
  );

  const monthGrid = useMemo(() => {
    const first = getJalaliMonthFirstWeekday(viewYear, viewMonth);
    const total = getJalaliMonthDays(viewYear, viewMonth);
    const cells: Array<number | null> = [];
    for (let i = 0; i < first; i++) cells.push(null);
    for (let d = 1; d <= total; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const kpis = useMemo(() => {
    const receivables = allDueItems
      .filter((i) => i.direction === 'receivable')
      .reduce((s, i) => s + i.amount, 0);
    const payables = allDueItems
      .filter((i) => i.direction === 'payable')
      .reduce((s, i) => s + i.amount, 0);
    const overdueCount = allDueItems.filter((i) => i.status === 'overdue').length;
    return {
      receivables,
      payables,
      netFlow: receivables - payables,
      overdueCount,
    };
  }, [allDueItems]);

  const selectedDayItems = useMemo(() => {
    if (selectedDay === null) return filteredItems;
    const keyDate = formatJalaliDate(viewYear, viewMonth, selectedDay);
    return filteredItems.filter((i) => i.dueDateJalali === keyDate);
  }, [filteredItems, selectedDay, viewMonth, viewYear]);

  const forecast = useMemo(
    () =>
      computeCashflowForecast({
        financialAccounts,
        invoices,
        purchaseInvoices,
        transactions,
        horizonDays,
        todayJalali: CURRENT_JALALI_TODAY,
      }),
    [financialAccounts, horizonDays, invoices, purchaseInvoices, transactions]
  );

  const goPrevMonth = () => {
    setSelectedDay(null);
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    setSelectedDay(null);
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="تقویم سررسیدها و پیش‌بینی نقدینگی"
        subtitle="پایش روزانه سررسید طلب‌های فروش، پرداخت‌های مرحله‌ای خرید و پیش‌بینی روند موجودی نقدی حساب‌ها در هفته‌های آینده"
        meta={`${formatPersianNumber(allDueItems.length)} سررسید باز · امروز ${CURRENT_JALALI_TODAY}`}
        actions={
          <Link to="/finance/transactions">
            <Button variant="secondary" size="sm">
              دفتر تراکنش‌های مالی
            </Button>
          </Link>
        }
      />

      {/* Unified Hairline KPI Strip */}
      <div className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">مجموع دریافتی‌های در سررسید</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-success-fg)] mt-1 tabular-nums">
            + {formatToman(kpis.receivables)}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">از فاکتورها و اقساط فروش</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">مجموع پرداختی‌های در سررسید</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-error-fg)] mt-1 tabular-nums">
            − {formatToman(kpis.payables)}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">بدهی خرید و اقساط کارگاه‌ها</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">تراز خالص سررسیدهای باز</p>
          <p
            className={`text-[19px] font-bold mt-1 tabular-nums ${
              kpis.netFlow >= 0 ? 'text-[var(--tadbir-primary-text)]' : 'text-[var(--tadbir-error-fg)]'
            }`}
          >
            {kpis.netFlow >= 0 ? '+' : '−'} {formatToman(Math.abs(kpis.netFlow))}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">دریافتی منهای پرداختی</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">سررسیدهای گذشته (نیازمند پیگیری)</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-warning-fg)] mt-1 tabular-nums">
            {formatPersianNumber(kpis.overdueCount)} مورد
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">پیش از تاریخ {CURRENT_JALALI_TODAY}</p>
        </div>
      </div>

      <AnimatedTabs<FinanceCalTab>
        layoutId="due-calendar-tabs"
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: 'calendar',
            label: 'تقویم سررسید دریافت و پرداخت',
            count: allDueItems.length,
            icon: <CalendarDays className="w-4 h-4" />,
          },
          {
            id: 'forecast',
            label: 'پیش‌بینی نقدینگی فروشگاه',
            icon: <TrendingUp className="w-4 h-4" />,
          },
        ]}
      />

      <AnimatedTabPanel activeKey={activeTab}>
        {activeTab === 'calendar' && (
          <div className="space-y-5">
            {/* Toolbar */}
            <div className="woodsy-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={goPrevMonth} aria-label="ماه قبل">
                  <ChevronRight className="w-4 h-4" />
                </Button>
                <span className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)] min-w-[130px] text-center">
                  {JALALI_MONTHS[viewMonth - 1]} {toPersianDigits(String(viewYear))}
                </span>
                <Button variant="secondary" size="sm" onClick={goNextMonth} aria-label="ماه بعد">
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setViewYear(todayParts.year);
                    setViewMonth(todayParts.month);
                    setSelectedDay(null);
                  }}
                >
                  امروز
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <CustomSelect
                  size="sm"
                  value={directionFilter}
                  onChange={(v) => setDirectionFilter(v as typeof directionFilter)}
                  className="w-48"
                  options={[
                    { value: 'all', label: 'همه سررسیدها' },
                    { value: 'receivable', label: 'فقط دریافتی‌ها (فروش)' },
                    { value: 'payable', label: 'فقط پرداختی‌ها (خرید)' },
                    { value: 'overdue', label: 'فقط سررسید گذشته' },
                  ]}
                />
                <div className="inline-flex rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      viewMode === 'grid' ? 'bg-[var(--tadbir-surface)] text-[var(--tadbir-text-primary)] shadow-xs' : 'text-[var(--tadbir-text-secondary)]'
                    }`}
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    تقویم ماهانه
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                      viewMode === 'list' ? 'bg-[var(--tadbir-surface)] text-[var(--tadbir-text-primary)] shadow-xs' : 'text-[var(--tadbir-text-secondary)]'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    فهرست زمانی
                  </button>
                </div>
              </div>
            </div>

            {viewMode === 'grid' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Calendar Matrix */}
                <div className="lg:col-span-7 woodsy-card p-4">
                  <div className="grid grid-cols-7 gap-1.5 mb-2">
                    {JALALI_WEEKDAYS_SHORT.map((wd) => (
                      <div
                        key={wd}
                        className="text-center text-[12px] font-semibold text-[var(--tadbir-text-muted)] py-1.5"
                      >
                        {wd}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {monthGrid.map((day, idx) => {
                      if (day === null) {
                        return <div key={`e-${idx}`} className="min-h-[76px] rounded-xl bg-[var(--tadbir-glass-subtle)]/60" />;
                      }
                      const dayItems = monthDayMap[day] ?? [];
                      const recSum = dayItems
                        .filter((i) => i.direction === 'receivable')
                        .reduce((s, i) => s + i.amount, 0);
                      const paySum = dayItems
                        .filter((i) => i.direction === 'payable')
                        .reduce((s, i) => s + i.amount, 0);
                      const isToday =
                        viewYear === todayParts.year &&
                        viewMonth === todayParts.month &&
                        day === todayParts.day;
                      const isSelected = selectedDay === day;

                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => setSelectedDay(isSelected ? null : day)}
                          className={`min-h-[76px] p-2 rounded-xl border text-right flex flex-col justify-between transition-all cursor-pointer ${
                            isSelected
                              ? 'border-[var(--tadbir-primary)] bg-[var(--tadbir-glass-subtle)] ring-2 ring-[var(--tadbir-primary)]/20'
                              : isToday
                                ? 'border-[#9AB0DC] bg-[#F5F8FE]'
                                : dayItems.length > 0
                                  ? 'border-[var(--tadbir-control-border)] bg-[var(--tadbir-surface)] hover:border-[var(--tadbir-primary)]/50'
                                  : 'border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface)] hover:bg-[var(--tadbir-glass-subtle)]'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-[12.5px] tabular-nums font-semibold ${
                                isToday ? 'text-[var(--tadbir-primary-text)]' : 'text-[var(--tadbir-text-primary)]'
                              }`}
                            >
                              {toPersianDigits(String(day))}
                            </span>
                            {dayItems.length > 0 && (
                              <span className="text-[10.5px] font-medium text-[var(--tadbir-text-secondary)] tabular-nums">
                                {formatPersianNumber(dayItems.length)}
                              </span>
                            )}
                          </div>
                          <div className="space-y-0.5 text-[10.5px] tabular-nums">
                            {recSum > 0 && (
                              <div className="text-[var(--tadbir-success-fg)] font-medium truncate">
                                +{formatCompactToman(recSum)}
                              </div>
                            )}
                            {paySum > 0 && (
                              <div className="text-[var(--tadbir-error-fg)] font-medium truncate">
                                −{formatCompactToman(paySum)}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Day / Month Details */}
                <div className="lg:col-span-5 woodsy-card overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between">
                    <div>
                      <h3 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">
                        {selectedDay
                          ? `سررسیدهای روز ${formatJalaliDate(viewYear, viewMonth, selectedDay)}`
                          : 'همه سررسیدهای پیش‌رو و باز'}
                      </h3>
                      <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                        {formatPersianNumber(selectedDayItems.length)} سند مالی
                      </p>
                    </div>
                    {selectedDay && (
                      <Button variant="ghost" size="sm" onClick={() => setSelectedDay(null)}>
                        نمایش همه
                      </Button>
                    )}
                  </div>
                  {selectedDayItems.length === 0 ? (
                    <EmptyState
                      title="سررسیدی در این تاریخ ثبت نشده"
                      description="روز دیگری از تقویم را انتخاب کنید یا فیلتر نوع را روی «همه» قرار دهید."
                    />
                  ) : (
                    <div className="divide-y divide-[var(--tadbir-border-subtle)] max-h-[520px] overflow-y-auto">
                      {selectedDayItems.map((item) => (
                        <div
                          key={item.id}
                          className="p-4 flex items-start justify-between gap-3 hover:bg-[var(--tadbir-glass-subtle)]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {item.direction === 'receivable' ? (
                                <ArrowDownLeft className="w-4 h-4 text-[var(--tadbir-success-fg)] shrink-0" />
                              ) : (
                                <ArrowUpRight className="w-4 h-4 text-[var(--tadbir-error-fg)] shrink-0" />
                              )}
                              <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                                {item.title}
                              </p>
                            </div>
                            <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">
                              {item.partyName} ·{' '}
                              <span className="font-mono text-[var(--tadbir-text-muted)]">{item.documentNumber}</span>
                            </p>
                            <div className="flex items-center gap-2 mt-1.5">
                              <span className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                                سررسید: {item.dueDateJalali}
                              </span>
                              <StatusText
                                tone={
                                  item.status === 'overdue'
                                    ? 'danger'
                                    : item.status === 'due_today'
                                      ? 'warning'
                                      : 'info'
                                }
                                label={
                                  item.status === 'overdue'
                                    ? 'سررسید گذشته'
                                    : item.status === 'due_today'
                                      ? 'امروز'
                                      : 'پیش‌رو'
                                }
                              />
                            </div>
                          </div>
                          <div className="text-left shrink-0 space-y-1.5">
                            <p
                              className={`text-[13.5px] font-bold tabular-nums whitespace-nowrap ${
                                item.direction === 'receivable'
                                  ? 'text-[var(--tadbir-success-fg)]'
                                  : 'text-[var(--tadbir-error-fg)]'
                              }`}
                            >
                              {item.direction === 'receivable' ? '+' : '−'}{' '}
                              {formatToman(item.amount)}
                            </p>
                            <Link
                              to={item.routePath}
                              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--tadbir-primary-text)] hover:underline"
                            >
                              ثبت تسویه
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {viewMode === 'list' && (
              <div className="woodsy-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px] min-w-[760px]">
                    <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
                      <tr>
                        <th className="py-3 px-4 text-right font-medium">تاریخ سررسید</th>
                        <th className="py-3 px-4 text-right font-medium">نوع</th>
                        <th className="py-3 px-4 text-right font-medium">شرح و سند مرجع</th>
                        <th className="py-3 px-4 text-right font-medium">طرف حساب</th>
                        <th className="py-3 px-4 text-right font-medium">وضعیت</th>
                        <th className="py-3 px-4 text-left font-medium">مبلغ</th>
                        <th className="py-3 px-4 text-left font-medium">اقدام</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                      {filteredItems.map((item) => (
                        <tr key={item.id} className="hover:bg-[var(--tadbir-glass-subtle)]">
                          <td className="py-3.5 px-4 tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                            {item.dueDateJalali}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`text-[12.5px] font-medium ${
                                item.direction === 'receivable' ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
                              }`}
                            >
                              {item.direction === 'receivable' ? 'دریافتی' : 'پرداختی'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-[var(--tadbir-text-primary)]">{item.title}</p>
                            <p className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)]">
                              {item.documentNumber}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-[var(--tadbir-text-secondary)]">{item.partyName}</td>
                          <td className="py-3.5 px-4">
                            <StatusText
                              tone={
                                item.status === 'overdue'
                                  ? 'danger'
                                  : item.status === 'due_today'
                                    ? 'warning'
                                    : 'info'
                              }
                              label={
                                item.status === 'overdue'
                                  ? 'سررسید گذشته'
                                  : item.status === 'due_today'
                                    ? 'سررسید امروز'
                                    : 'آتی'
                              }
                            />
                          </td>
                          <td
                            className={`py-3.5 px-4 text-left font-semibold tabular-nums whitespace-nowrap ${
                              item.direction === 'receivable' ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
                            }`}
                          >
                            {item.direction === 'receivable' ? '+' : '−'} {formatToman(item.amount)}
                          </td>
                          <td className="py-3.5 px-4 text-left">
                            <Link
                              to={item.routePath}
                              className="text-[12.5px] font-medium text-[var(--tadbir-primary-text)] hover:underline"
                            >
                              مشاهده سند
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Cashflow Liquidity Forecast */}
        {activeTab === 'forecast' && (
          <div className="space-y-5">
            <div className="woodsy-card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--tadbir-border-subtle)]">
                <div>
                  <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                    نمودار پیش‌بینی روند نقدینگی فروشگاه
                  </h2>
                  <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                    محاسبه‌شده از مانده نقد فعلی حساب‌های فعال + دریافتی‌های سررسیددار − پرداختی‌های برنامه‌ریزی‌شده
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {([14, 30, 60] as const).map((days) => (
                    <Button
                      key={days}
                      size="sm"
                      variant={horizonDays === days ? 'primary' : 'secondary'}
                      onClick={() => setHorizonDays(days)}
                    >
                      {formatPersianNumber(days)} روز آینده
                    </Button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-[12.5px]">
                <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
                  <span className="text-[var(--tadbir-text-muted)]">موجودی نقد فعلی حساب‌ها</span>
                  <p className="text-[16px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
                    {formatToman(forecast.startingBalance)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
                  <span className="text-[var(--tadbir-text-muted)]">پیش‌بینی مانده پایان دوره</span>
                  <p className="text-[16px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
                    {formatToman(forecast.endingBalance)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
                  <span className="text-[var(--tadbir-text-muted)]">کمترین سطح نقدینگی دوره</span>
                  <p
                    className={`text-[16px] font-bold tabular-nums mt-1 ${
                      forecast.lowestBalance < 10_000_000 ? 'text-[var(--tadbir-error-fg)]' : 'text-[var(--tadbir-success-fg)]'
                    }`}
                  >
                    {formatToman(forecast.lowestBalance)}
                  </p>
                  <span className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
                    در تاریخ {forecast.lowestBalanceDate}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
                  <span className="text-[var(--tadbir-text-muted)]">خالص جریان نقدی دوره</span>
                  <p
                    className={`text-[16px] font-bold tabular-nums mt-1 ${
                      forecast.netCashflow >= 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
                    }`}
                  >
                    {forecast.netCashflow >= 0 ? '+' : '−'}{' '}
                    {formatToman(Math.abs(forecast.netCashflow))}
                  </p>
                </div>
              </div>

              <div className="h-[290px] w-full pt-2" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={forecast.points} margin={{ top: 10, right: 12, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="cashflowIndigo" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--tadbir-primary)" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="var(--tadbir-primary)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--tadbir-border)" />
                    <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: 'var(--tadbir-text-muted)' }} />
                    <YAxis
                      tickFormatter={(v) => formatCompactToman(Number(v))}
                      tick={{ fontSize: 11, fill: 'var(--tadbir-text-muted)' }}
                      width={74}
                    />
                    <Tooltip
                      formatter={(val: unknown) => [formatToman(Number(val) || 0), 'مانده نقد پیش‌بینی‌شده']}
                      labelFormatter={(label) => `بازه منتهی به ${label}`}
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: 'var(--tadbir-glass-border)', backgroundColor: 'var(--tadbir-glass-elevated)', color: 'var(--tadbir-text-primary)',
                        fontSize: '12px',
                        direction: 'rtl',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="projectedBalance"
                      stroke="var(--tadbir-primary)"
                      strokeWidth={2.5}
                      fill="url(#cashflowIndigo)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Period Breakdown Table */}
            <div className="woodsy-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--tadbir-border-subtle)]">
                <h3 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">
                  جزئیات ورودی و خروجی نقدی به تفکیک بازه
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] min-w-[640px]">
                  <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
                    <tr>
                      <th className="py-3 px-4 text-right font-medium">تاریخ پایان بازه</th>
                      <th className="py-3 px-4 text-left font-medium">ورودی پیش‌بینی‌شده</th>
                      <th className="py-3 px-4 text-left font-medium">خروجی پیش‌بینی‌شده</th>
                      <th className="py-3 px-4 text-left font-medium">تغییر خالص</th>
                      <th className="py-3 px-4 text-left font-medium">مانده نقدی پایان بازه</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                    {forecast.points.map((pt) => (
                      <tr key={pt.dateJalali} className="hover:bg-[var(--tadbir-glass-subtle)]">
                        <td className="py-3 px-4 tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                          {pt.dateJalali}
                        </td>
                        <td className="py-3 px-4 text-left tabular-nums text-[var(--tadbir-success-fg)]">
                          {pt.inflow > 0 ? `+ ${formatToman(pt.inflow)}` : '—'}
                        </td>
                        <td className="py-3 px-4 text-left tabular-nums text-[var(--tadbir-error-fg)]">
                          {pt.outflow > 0 ? `− ${formatToman(pt.outflow)}` : '—'}
                        </td>
                        <td
                          className={`py-3 px-4 text-left tabular-nums font-medium ${
                            pt.netChange >= 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
                          }`}
                        >
                          {pt.netChange === 0
                            ? 'بدون تغییر'
                            : `${pt.netChange > 0 ? '+' : '−'} ${formatToman(Math.abs(pt.netChange))}`}
                        </td>
                        <td className="py-3 px-4 text-left tabular-nums font-semibold text-[var(--tadbir-text-primary)]">
                          {formatToman(pt.projectedBalance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </AnimatedTabPanel>
    </div>
  );
}
