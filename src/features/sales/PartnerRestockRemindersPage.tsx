import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FilePlus2,
  Filter,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { StatusText } from '../../components/ui/StateViews';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { computeB2BRestockReminders } from '../../domain/phase8Engines';
import { useAdminStore } from '../../services/store';

export function PartnerRestockRemindersPage() {
  const {
    restockCadences,
    operationalTasks,
    createRestockFollowUpTask,
    bulkCreateOverdueRestockTasks,
  } = useAdminStore();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | 'overdue' | 'due_soon' | 'healthy'>('all');

  const reminders = useMemo(
    () => computeB2BRestockReminders(restockCadences, CURRENT_JALALI_TODAY, operationalTasks),
    [operationalTasks, restockCadences]
  );

  const filtered = useMemo(
    () =>
      reminders.filter((r) => (urgencyFilter === 'all' ? true : r.urgency === urgencyFilter)),
    [reminders, urgencyFilter]
  );

  const kpis = useMemo(() => {
    const overdue = reminders.filter((r) => r.urgency === 'overdue');
    const dueSoon = reminders.filter((r) => r.urgency === 'due_soon');
    const overdueWithoutTask = overdue.filter((r) => !r.hasOpenTask);
    const opportunityValue = [...overdue, ...dueSoon].reduce(
      (s, r) => s + r.estimatedOrderValueToman,
      0
    );
    return {
      overdueCount: overdue.length,
      dueSoonCount: dueSoon.length,
      overdueWithoutTaskCount: overdueWithoutTask.length,
      opportunityValue,
    };
  }, [reminders]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="پیشنهاد خرید مجدد خودکار همکاران (B2B Restock)"
        subtitle="پایش هوشمند چرخه سفارش هر فروشگاه همکار؛ با عبور از میانگین دوره خرید هر کالا، وظیفه پیگیری خودکار برای کارشناس فروش عمده ایجاد می‌شود."
        meta={<span>مبنای تحلیل امروز: {CURRENT_JALALI_TODAY}</span>}
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Filter className="w-4 h-4" />}
              onClick={() => setFiltersOpen((v) => !v)}
            >
              فیلترها
            </Button>
            <Button
              variant="primary"
              disabled={kpis.overdueWithoutTaskCount === 0}
              icon={<Sparkles className="w-4 h-4" />}
              onClick={bulkCreateOverdueRestockTasks}
            >
              ایجاد خودکار وظایف تأخیردار ({formatPersianNumber(kpis.overdueWithoutTaskCount)})
            </Button>
          </>
        }
      />

      {filtersOpen && (
        <div className="woodsy-card p-4 flex flex-wrap items-center gap-3">
          <span className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">فیلتر وضعیت دوره خرید:</span>
          <div className="w-56">
            <CustomSelect
              size="sm"
              value={urgencyFilter}
              onChange={(v) => setUrgencyFilter(v as typeof urgencyFilter)}
              ariaLabel="فیلتر فوریت یادآوری"
              options={[
                { value: 'all', label: 'همه همکاران و کالاها' },
                { value: 'overdue', label: 'گذشته از موعد خرید (تأخیردار)' },
                { value: 'due_soon', label: 'نزدیک به موعد (کمتر از ۷ روز)' },
                { value: 'healthy', label: 'در محدوده عادی چرخه' },
              ]}
            />
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[12.5px] text-[var(--tadbir-text-muted)]">
            <span>موارد گذشته از چرخه خرید</span>
            <AlertTriangle className="w-4 h-4 text-[var(--tadbir-error-fg)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-error-fg)] tabular-nums mt-2">
            {formatPersianNumber(kpis.overdueCount)} مورد
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1">
            نیازمند تماس فوری کارشناس فروش عمده
          </p>
        </div>

        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[12.5px] text-[var(--tadbir-text-muted)]">
            <span>نزدیک به سررسید سفارش مجدد</span>
            <Clock className="w-4 h-4 text-[var(--tadbir-warning-fg)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-warning-fg)] tabular-nums mt-2">
            {formatPersianNumber(kpis.dueSoonCount)} مورد
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1">
            کمتر از ۷ روز تا موعد معمول سفارش بعدی
          </p>
        </div>

        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[12.5px] text-[var(--tadbir-text-muted)]">
            <span>ارزش بالقوه سفارش‌های قابل بازیابی</span>
            <TrendingUp className="w-4 h-4 text-[var(--tadbir-success-fg)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-2">
            {formatToman(kpis.opportunityValue)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1">
            برآورد بر اساس تیراژ معمول سفارش هر همکار
          </p>
        </div>

        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[12.5px] text-[var(--tadbir-text-muted)]">
            <span>تأخیردارهای بدون وظیفه پیگیری</span>
            <BellRing className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-2">
            {formatPersianNumber(kpis.overdueWithoutTaskCount)} مورد
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1">
            قابل تبدیل یک‌کلیکی به وظیفه در مرکز عملیات
          </p>
        </div>
      </div>

      {/* Restock Reminder Cards */}
      <div className="space-y-4">
        {filtered.map((item) => {
          const { cadence } = item;
          const tone =
            item.urgency === 'overdue'
              ? 'danger'
              : item.urgency === 'due_soon'
                ? 'warning'
                : 'success';
          const statusLabel =
            item.urgency === 'overdue'
              ? `${formatPersianNumber(item.overdueDays)} روز تأخیر از چرخه`
              : item.urgency === 'due_soon'
                ? 'نزدیک به موعد خرید'
                : 'در محدوده عادی';
          const barWidth = Math.min(100, item.cycleProgressPercent);
          const barColor =
            item.urgency === 'overdue'
              ? 'bg-[#C23B4B]'
              : item.urgency === 'due_soon'
                ? 'bg-[#D97706]'
                : 'bg-[var(--tadbir-success-fg)]';

          return (
            <div key={cadence.id} className="woodsy-card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <ProductThumb src={cadence.imageUrl} alt={cadence.productName} size="lg" />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        to={`/parties/${cadence.partnerId}`}
                        className="text-[15.5px] font-bold text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)]"
                      >
                        {cadence.partnerName}
                      </Link>
                      <StatusText tone={tone} label={statusLabel} />
                    </div>
                    <p className="text-[13.5px] font-medium text-[var(--tadbir-primary-text)]">
                      {cadence.productName}{' '}
                      <span className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)]">({cadence.sku})</span>
                    </p>
                    <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                      کارشناس فروش عمده: <span className="text-[var(--tadbir-text-primary)] font-medium">{cadence.salesRepName}</span> ·
                      آخرین خرید: <span className="tabular-nums">{cadence.lastOrderDateJalali}</span> · تیراژ معمول:{' '}
                      <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                        {formatPersianNumber(cadence.typicalQty)} عدد
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="text-left pl-3 border-l border-[var(--tadbir-border-subtle)]">
                    <p className="text-[11px] text-[var(--tadbir-text-muted)]">ارزش برآوردی سفارش مجدد</p>
                    <p className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
                      {formatToman(item.estimatedOrderValueToman)}
                    </p>
                  </div>

                  {item.hasOpenTask ? (
                    <Link to="/operations/tasks">
                      <Button
                        variant="subtle"
                        size="sm"
                        icon={<CheckCircle2 className="w-4 h-4 text-[var(--tadbir-success-fg)]" />}
                      >
                        وظیفه پیگیری باز است
                      </Button>
                    </Link>
                  ) : (
                    <Button
                      variant={item.urgency === 'overdue' ? 'primary' : 'secondary'}
                      size="sm"
                      icon={<ClipboardCheck className="w-4 h-4" />}
                      onClick={() => createRestockFollowUpTask(cadence.id)}
                    >
                      ایجاد وظیفه پیگیری
                    </Button>
                  )}

                  <Link to="/sales/invoices/new">
                    <Button variant="secondary" size="sm" icon={<FilePlus2 className="w-4 h-4" />}>
                      صدور پیش‌فاکتور
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Cycle Progress Bar */}
              <div className="bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] rounded-xl p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="text-[var(--tadbir-text-secondary)]">
                    چرخه معمول سفارش این همکار:{' '}
                    <strong className="text-[var(--tadbir-text-primary)] tabular-nums">
                      هر {formatPersianNumber(cadence.averageCycleDays)} روز یک‌بار
                    </strong>
                  </span>
                  <span className="tabular-nums font-semibold text-[var(--tadbir-text-primary)]">
                    {formatPersianNumber(item.daysSinceLastOrder)} روز از آخرین خرید گذشته (
                    {formatPersianNumber(item.cycleProgressPercent)}٪ چرخه)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#E8ECF4] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
