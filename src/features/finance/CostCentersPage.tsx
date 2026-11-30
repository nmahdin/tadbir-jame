import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Edit3,
  Filter,
  Layers,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { CurrencyInput, Field, Input, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { StatusText } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { computeCostCenterReport } from '../../domain/phase8Engines';
import type { CostCenter, CostCenterChannelType } from '../../domain/types';
import { useAdminStore } from '../../services/store';

const CHANNEL_TYPE_LABELS: Record<CostCenterChannelType, string> = {
  production: 'تولید و کارگاه چوب',
  retail_store: 'شعبه فروش حضوری',
  online_sales: 'فروش آنلاین و ارسال',
  wholesale_b2b: 'فروش عمده و همکاران',
  marketing: 'بازاریابی و محتوا',
  overhead: 'ستادی و اداری',
};

export function CostCentersPage() {
  const {
    costCenters,
    transactions,
    pettyCashEntries,
    invoices,
    saveCostCenter,
    toggleCostCenter,
  } = useAdminStore();

  const [selectedCenterId, setSelectedCenterId] = useState<string>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'expense' | 'petty_cash'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCenter, setEditingCenter] = useState<CostCenter | null>(null);
  const [name, setName] = useState('');
  const [channelType, setChannelType] = useState<CostCenterChannelType>('online_sales');
  const [monthlyBudgetToman, setMonthlyBudgetToman] = useState(25_000_000);
  const [managerName, setManagerName] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);

  const reportRows = useMemo(
    () => computeCostCenterReport(costCenters, transactions, pettyCashEntries, invoices),
    [costCenters, transactions, pettyCashEntries, invoices]
  );

  const totals = useMemo(() => {
    const totalCost = reportRows.reduce((s, r) => s + r.totalCostToman, 0);
    const totalBudget = reportRows.reduce((s, r) => s + r.costCenter.monthlyBudgetToman, 0);
    const bestRoiRow = [...reportRows]
      .filter((r) => r.roiPercent !== null && r.costCenter.active)
      .sort((a, b) => (b.roiPercent ?? -999) - (a.roiPercent ?? -999))[0];
    const totalVouchers = reportRows.reduce((s, r) => s + r.voucherCount, 0);
    return { totalCost, totalBudget, bestRoiRow, totalVouchers };
  }, [reportRows]);

  const chartData = useMemo(() => {
    const shortLabels: Record<CostCenterChannelType, string> = {
      production: 'کارگاه تولید',
      retail_store: 'شعبه حضوری',
      online_sales: 'فروش آنلاین',
      wholesale_b2b: 'فروش عمده',
      marketing: 'بازاریابی',
      overhead: 'ستادی',
    };
    return reportRows.map((row) => ({
      name:
        shortLabels[row.costCenter.channelType] ??
        row.costCenter.name.split(' ').slice(0, 2).join(' '),
      درآمد: Math.round(row.allocatedRevenueToman / 1_000_000),
      هزینه: Math.round(row.totalCostToman / 1_000_000),
      بودجه: Math.round(row.costCenter.monthlyBudgetToman / 1_000_000),
    }));
  }, [reportRows]);

  const allocatedVouchers = useMemo(() => {
    const expenseRows = transactions
      .filter((t) => (t.type === 'expense' || t.type === 'payment') && t.costCenterId)
      .map((t) => ({
        id: `tx-${t.id}`,
        dateJalali: t.dateJalali,
        source: 'expense' as const,
        sourceLabel: 'سند هزینه / پرداخت',
        title: t.title,
        partyName: t.partyName,
        costCenterId: t.costCenterId ?? '',
        costCenterName:
          t.costCenterName ??
          costCenters.find((c) => c.id === t.costCenterId)?.name ??
          'تخصیص‌نیافته',
        amount: t.amount,
        ref: t.referenceCode,
      }));

    const pettyRows = pettyCashEntries
      .filter((p) => p.costCenterId)
      .map((p) => ({
        id: `pc-${p.id}`,
        dateJalali: p.dateJalali,
        source: 'petty_cash' as const,
        sourceLabel: 'تنخواه / مساعده پرسنل',
        title: p.title,
        partyName: p.staffName,
        costCenterId: p.costCenterId ?? '',
        costCenterName:
          p.costCenterName ??
          costCenters.find((c) => c.id === p.costCenterId)?.name ??
          'تخصیص‌نیافته',
        amount: p.amount,
        ref: p.code,
      }));

    return [...expenseRows, ...pettyRows]
      .filter((row) => {
        if (selectedCenterId !== 'all' && row.costCenterId !== selectedCenterId) return false;
        if (sourceFilter !== 'all' && row.source !== sourceFilter) return false;
        return true;
      })
      .sort((a, b) => b.dateJalali.localeCompare(a.dateJalali));
  }, [costCenters, pettyCashEntries, selectedCenterId, sourceFilter, transactions]);

  const openCreateModal = () => {
    setEditingCenter(null);
    setName('');
    setChannelType('online_sales');
    setMonthlyBudgetToman(25_000_000);
    setManagerName('');
    setDescription('');
    setActive(true);
    setModalOpen(true);
  };

  const openEditModal = (center: CostCenter) => {
    setEditingCenter(center);
    setName(center.name);
    setChannelType(center.channelType);
    setMonthlyBudgetToman(center.monthlyBudgetToman);
    setManagerName(center.managerName);
    setDescription(center.description);
    setActive(center.active);
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!name.trim()) return;
    saveCostCenter({
      id: editingCenter?.id,
      code: editingCenter?.code,
      name: name.trim(),
      channelType,
      monthlyBudgetToman,
      managerName: managerName.trim() || 'مدیر مالی',
      description: description.trim(),
      active,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="مراکز هزینه و بازدهی کانال‌ها (Cost Centers)"
        subtitle="تخصیص هزینه‌ها و تنخواه‌های پرسنلی به کارگاه تولید، شعبه حضوری، فروش آنلاین، فروش عمده و بازاریابی برای سنجش دقیق ROI هر کانال."
        meta={<span>{formatPersianNumber(costCenters.length)} مرکز هزینه فعال</span>}
        actions={
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={openCreateModal}
          >
            تعریف مرکز هزینه جدید
          </Button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[var(--tadbir-text-muted)] text-[12.5px]">
            <span>مجموع هزینه‌های تخصیص‌یافته</span>
            <Wallet className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-2">
            {formatToman(totals.totalCost)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1">
            در قالب {formatPersianNumber(totals.totalVouchers)} سند هزینه و تنخواه
          </p>
        </div>

        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[var(--tadbir-text-muted)] text-[12.5px]">
            <span>بودجه ماهانه مصوب مراکز</span>
            <Layers className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-2">
            {formatToman(totals.totalBudget)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
            تحقق کلی بودجه:{' '}
            {formatPersianNumber(
              totals.totalBudget > 0 ? Math.round((totals.totalCost / totals.totalBudget) * 100) : 0
            )}
            ٪
          </p>
        </div>

        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[var(--tadbir-text-muted)] text-[12.5px]">
            <span>پربازده‌ترین کانال مالی</span>
            <TrendingUp className="w-4 h-4 text-[var(--tadbir-success-fg)]" />
          </div>
          <p className="text-[17px] font-bold text-[var(--tadbir-success-fg)] mt-2 truncate">
            {totals.bestRoiRow?.costCenter.name ?? '—'}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
            نرخ بازگشت هزینه (ROI):{' '}
            {totals.bestRoiRow?.roiPercent !== null && totals.bestRoiRow
              ? `${formatPersianNumber(totals.bestRoiRow.roiPercent)}٪`
              : '—'}
          </p>
        </div>

        <div className="woodsy-card p-4">
          <div className="flex items-center justify-between text-[var(--tadbir-text-muted)] text-[12.5px]">
            <span>میانگین هزینه به ازای هر مرکز</span>
            <BarChart3 className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-2">
            {formatToman(Math.round(totals.totalCost / Math.max(1, costCenters.length)))}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1">
            شامل هزینه‌های مستقیم و تنخواه شعب
          </p>
        </div>
      </div>

      {/* Chart + Cost Center Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Comparison Chart */}
        <div className="xl:col-span-5 woodsy-card p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
              مقایسه درآمد منتسب در برابر هزینه (میلیون تومان)
            </h2>
            <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
              سنجش بهره‌وری مالی هر بخش نسبت به بودجه و مخارج ثبت‌شده
            </p>
          </div>
          <div className="h-[310px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--tadbir-border)" vertical={false} />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tick={{ fill: '#535E73', fontSize: 11 }}
                  axisLine={{ stroke: '#E2E7F0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--tadbir-text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid var(--tadbir-glass-border)', backgroundColor: 'var(--tadbir-glass-elevated)', color: 'var(--tadbir-text-primary)',
                    fontSize: '12px',
                    direction: 'rtl',
                  }}
                  formatter={(value, seriesName) => [
                    `${formatPersianNumber(Number(value ?? 0))} میلیون تومان`,
                    String(seriesName ?? ''),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="درآمد" fill="var(--tadbir-primary)" radius={[6, 6, 0, 0]} maxBarSize={26} />
                <Bar dataKey="هزینه" fill="#D97706" radius={[6, 6, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cost Center Cards Grid */}
        <div className="xl:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
          {reportRows.map((row) => {
            const cc = row.costCenter;
            const isOverBudget = row.budgetUtilizationPercent > 100;
            const barWidth = Math.min(100, row.budgetUtilizationPercent);
            const isSelected = selectedCenterId === cc.id;

            return (
              <div
                key={cc.id}
                className={`woodsy-card p-4 flex flex-col justify-between gap-3 transition-all ${
                  isSelected ? 'ring-2 ring-[var(--tadbir-primary)]/30 border-[var(--tadbir-primary)]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-[var(--tadbir-text-muted)]">{cc.code}</span>
                      <StatusText
                        tone={cc.active ? 'success' : 'neutral'}
                        label={cc.active ? 'فعال' : 'غیرفعال'}
                      />
                    </div>
                    <h3 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)] mt-1 truncate">
                      {cc.name}
                    </h3>
                    <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                      {CHANNEL_TYPE_LABELS[cc.channelType]} · مسئول: {cc.managerName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditModal(cc)}
                    aria-label={`ویرایش ${cc.name}`}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-glass-subtle)] transition-colors cursor-pointer shrink-0"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[12px] bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] rounded-xl p-3">
                  <div>
                    <p className="text-[var(--tadbir-text-muted)]">هزینه کل (مستقیم + تنخواه)</p>
                    <p className="font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-0.5">
                      {formatToman(row.totalCostToman)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--tadbir-text-muted)]">درآمد منتسب کانال</p>
                    <p className="font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-0.5">
                      {formatToman(row.allocatedRevenueToman)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--tadbir-text-muted)]">سهم خالص کانال</p>
                    <p
                      className={`font-semibold tabular-nums mt-0.5 ${
                        row.netContributionToman >= 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
                      }`}
                    >
                      {row.netContributionToman >= 0 ? '+' : '−'}
                      {formatToman(Math.abs(row.netContributionToman))}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--tadbir-text-muted)]">بازدهی (ROI)</p>
                    <p className="font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-0.5">
                      {row.roiPercent !== null ? `${formatPersianNumber(row.roiPercent)}٪` : 'بدون هزینه'}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-[var(--tadbir-text-muted)]">مصرف بودجه ماهانه ({formatToman(cc.monthlyBudgetToman)})</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        isOverBudget ? 'text-[var(--tadbir-error-fg)]' : 'text-[var(--tadbir-primary-text)]'
                      }`}
                    >
                      {formatPersianNumber(row.budgetUtilizationPercent)}٪
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--tadbir-surface-subtle)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isOverBudget ? 'bg-[#C23B4B]' : 'bg-[var(--tadbir-primary)]'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCenterId(isSelected ? 'all' : cc.id)}
                    className="text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
                  >
                    {isSelected
                      ? 'نمایش اسناد همه مراکز'
                      : `مشاهده ${formatPersianNumber(row.voucherCount)} سند این مرکز`}
                  </button>
                  <ToggleSwitch
                    checked={cc.active}
                    onChange={() => toggleCostCenter(cc.id)}
                    ariaLabel={`تغییر وضعیت ${cc.name}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Allocated Expense & Petty Cash Ledger */}
      <div className="woodsy-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
              ریز اسناد هزینه و تنخواه به تفکیک مرکز هزینه
            </h2>
            <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
              {formatPersianNumber(allocatedVouchers.length)} سند ثبت‌شده در مراکز هزینه
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<Filter className="w-3.5 h-3.5" />}
            onClick={() => setFiltersOpen((v) => !v)}
          >
            فیلترها
          </Button>
        </div>

        {filtersOpen && (
          <div className="px-5 py-3.5 bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center gap-3">
            <div className="w-56">
              <CustomSelect
                size="sm"
                value={selectedCenterId}
                onChange={setSelectedCenterId}
                ariaLabel="فیلتر مرکز هزینه"
                options={[
                  { value: 'all', label: 'همه مراکز هزینه' },
                  ...costCenters.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>
            <div className="w-48">
              <CustomSelect
                size="sm"
                value={sourceFilter}
                onChange={(v) => setSourceFilter(v as typeof sourceFilter)}
                ariaLabel="نوع سند"
                options={[
                  { value: 'all', label: 'هزینه و تنخواه' },
                  { value: 'expense', label: 'فقط اسناد هزینه' },
                  { value: 'petty_cash', label: 'فقط تنخواه پرسنل' },
                ]}
              />
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-muted)]">
                <th className="py-3 px-4 font-medium">تاریخ</th>
                <th className="py-3 px-4 font-medium">مرکز هزینه</th>
                <th className="py-3 px-4 font-medium">شرح سند</th>
                <th className="py-3 px-4 font-medium">منبع</th>
                <th className="py-3 px-4 font-medium">طرف حساب / پرسنل</th>
                <th className="py-3 px-4 font-medium text-left">مبلغ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tadbir-border-subtle)] text-[13px]">
              {allocatedVouchers.map((row) => (
                <tr key={row.id} className="hover:bg-[#F9FAFD] transition-colors">
                  <td className="py-3 px-4 tabular-nums text-[var(--tadbir-text-secondary)] whitespace-nowrap">
                    {row.dateJalali}
                  </td>
                  <td className="py-3 px-4 font-medium text-[var(--tadbir-primary-text)] whitespace-nowrap">
                    {row.costCenterName}
                  </td>
                  <td className="py-3 px-4 text-[var(--tadbir-text-primary)]">{row.title}</td>
                  <td className="py-3 px-4 text-[12px] text-[var(--tadbir-text-muted)] whitespace-nowrap">
                    {row.sourceLabel}
                  </td>
                  <td className="py-3 px-4 text-[var(--tadbir-text-secondary)]">{row.partyName}</td>
                  <td className="py-3 px-4 text-left font-semibold tabular-nums text-[var(--tadbir-text-primary)] whitespace-nowrap">
                    {formatToman(row.amount)}
                  </td>
                </tr>
              ))}
              {allocatedVouchers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[13px] text-[var(--tadbir-text-muted)]">
                    سندی مطابق با فیلتر انتخابی یافت نشد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCenter ? `ویرایش مرکز هزینه: ${editingCenter.name}` : 'تعریف مرکز هزینه جدید'}
        subtitle="مرکز هزینه برای دسته‌بندی مخارج، تنخواه‌ها و تحلیل سودآوری هر کانال عملیاتی استفاده می‌شود."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" onClick={handleSave}>
              {editingCenter ? 'ذخیره تغییرات' : 'ایجاد مرکز هزینه'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="نام مرکز هزینه" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً: نمایشگاه‌ها و رویدادهای فروش"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="گروه کانال مرتبط">
              <CustomSelect
                value={channelType}
                onChange={(v) => setChannelType(v as CostCenterChannelType)}
                ariaLabel="گروه کانال مرتبط"
                options={(Object.keys(CHANNEL_TYPE_LABELS) as CostCenterChannelType[]).map((k) => ({
                  value: k,
                  label: CHANNEL_TYPE_LABELS[k],
                }))}
              />
            </Field>
            <Field label="مسئول مرکز هزینه">
              <Input
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                placeholder="مثلاً: نیلوفر مرادی"
              />
            </Field>
          </div>
          <Field label="بودجه ماهانه هدف">
            <CurrencyInput
              value={monthlyBudgetToman}
              onChange={setMonthlyBudgetToman}
              ariaLabel="بودجه ماهانه هدف"
            />
          </Field>
          <Field label="توضیحات و دامنه هزینه‌ها">
            <Textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="چه هزینه‌هایی باید به این مرکز تخصیص یابند؟"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
