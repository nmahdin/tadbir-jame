/* ==================== Group G — Budgets & Cost Control (/finance/budgets) ==================== */
/* Budgets (Planned / Committed / Invoiced / Expense / Paid), Hierarchical Cost Centers, Commitments & Project Financial Summary */

import React, { useState } from 'react';
import { Briefcase, CheckCircle2, FolderTree, PieChart, Plus } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import {
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { FinanceShellHeader, formatToman } from '../components/FinanceShellHeader';
import { BUDGET_STATUS_LABELS } from '../types';
import { useFinance } from '../useFinance';

type BudgetsTab = 'budgets' | 'cost_centers' | 'commitments' | 'projects';

export const FinanceBudgetsPage: React.FC<{ initialTab?: BudgetsTab }> = ({
  initialTab = 'budgets',
}) => {
  const fin = useFinance();
  const [tab, setTab] = useState<BudgetsTab>(initialTab);
  const [selectedBudgetId, setSelectedBudgetId] = useState(fin.budgets[0]?.id ?? '');

  // New budget & budget line
  const [bdgName, setBdgName] = useState('');
  const [bdgCode, setBdgCode] = useState('');
  const [lineCatId, setLineCatId] = useState(
    fin.categories.find((c) => c.kind === 'expense')?.id ?? ''
  );
  const [lineCcId, setLineCcId] = useState(fin.costCenters[0]?.id ?? '');
  const [linePrjId, setLinePrjId] = useState('');
  const [lineAmt, setLineAmt] = useState('');

  // New cost center
  const [ccCode, setCcCode] = useState('');
  const [ccName, setCcName] = useState('');
  const [ccParentId, setCcParentId] = useState('');
  const [ccHrmDeptId, setCcHrmDeptId] = useState('');

  // New commitment
  const [commCode, setCommCode] = useState('');
  const [commTitle, setCommTitle] = useState('');
  const [commAmt, setCommAmt] = useState('');
  const [commCcId, setCommCcId] = useState(fin.costCenters[0]?.id ?? '');
  const [commPrjId, setCommPrjId] = useState(fin.projects[0]?.id ?? '');

  const activeBudget = fin.budgets.find((b) => b.id === selectedBudgetId) ?? fin.budgets[0];
  const controlRows = activeBudget ? fin.getBudgetControlRows(activeBudget) : [];

  return (
    <div className="space-y-5">
      <FinanceShellHeader
        activeGroup="budgets"
        title="کنترل بودجه، مراکز هزینه، تعهدات خرید و پروژه‌ها"
        subtitle="تفکیک شفاف میان بودجه مصوب، تعهد سفارش خرید (PO)، فاکتور خرید، هزینه مستقل و مبلغ پرداخت‌شده (بدون دوباره‌شماری)"
      />

      <OceanSegmentedTabs
        activeId={tab}
        onChange={(id) => setTab(id as BudgetsTab)}
        tabs={[
          { id: 'budgets', label: 'بودجه‌ها و انحراف بودجه', count: fin.budgets.length },
          { id: 'cost_centers', label: 'مراکز هزینه سلسله‌مراتبی', count: fin.costCenters.length },
          { id: 'commitments', label: 'تعهدات خرید (PO Commitments)', count: fin.commitments.length },
          { id: 'projects', label: 'خلاصه مالی پروژه‌ها', count: fin.projects.length },
        ]}
      />

      {/* TAB 1: Budgets & 5-Stage Utilization */}
      {tab === 'budgets' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8">
              {activeBudget ? (
                <OceanPanel
                  title={`${activeBudget.name} (${activeBudget.code})`}
                  subtitle="نمایش ۵ مرحله مجزا برای هر ردیف بودجه بدون دوباره‌شماری فاکتور خرید و هزینه"
                  actions={
                    <div className="flex items-center gap-2">
                      <OceanStatusBadge
                        tone={activeBudget.status === 'approved' ? 'emerald' : 'amber'}
                        label={BUDGET_STATUS_LABELS[activeBudget.status]}
                      />
                      {activeBudget.status !== 'approved' && (
                        <Button
                          variant="primary"
                          size="sm"
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          onClick={() => fin.approveBudget(activeBudget.id)}
                        >
                          تصویب بودجه
                        </Button>
                      )}
                    </div>
                  }
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-[12px]">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 text-right">
                          <th className="py-2 px-2">محدوده / ردیف</th>
                          <th className="py-2 px-2">بودجه بازنگری</th>
                          <th className="py-2 px-2">تعهد باز (PO)</th>
                          <th className="py-2 px-2">فاکتور خرید</th>
                          <th className="py-2 px-2">هزینه مستقل</th>
                          <th className="py-2 px-2">پرداخت‌شده</th>
                          <th className="py-2 px-2">مانده آزاد</th>
                          <th className="py-2 px-2">مصرف</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {controlRows.map((row) => {
                          const cc = fin.costCenters.find((c) => c.id === row.line.costCenterId);
                          const prj = fin.projects.find((p) => p.id === row.line.projectId);
                          const cmp = fin.campaigns.find((c) => c.id === row.line.campaignId);
                          return (
                            <tr key={row.line.id}>
                              <td className="py-2.5 px-2">
                                <div className="font-semibold text-slate-800 dark:text-slate-100">
                                  {row.line.notes || cc?.name || 'ردیف بودجه'}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {cc ? `مرکز: ${cc.code}` : ''} {prj ? `· پروژه: ${prj.code}` : ''}{' '}
                                  {cmp ? `· کمپین: ${cmp.code}` : ''}
                                </div>
                              </td>
                              <td className="py-2.5 px-2 tabular-nums font-semibold">
                                {formatToman(row.revisedToman)}
                              </td>
                              <td className="py-2.5 px-2 tabular-nums text-indigo-700 dark:text-indigo-400">
                                {formatToman(row.committedToman)}
                              </td>
                              <td className="py-2.5 px-2 tabular-nums text-amber-700 dark:text-amber-400">
                                {formatToman(row.invoicedToman)}
                              </td>
                              <td className="py-2.5 px-2 tabular-nums text-rose-600">
                                {formatToman(row.postedExpenseToman)}
                              </td>
                              <td className="py-2.5 px-2 tabular-nums text-emerald-700 dark:text-emerald-400">
                                {formatToman(row.paidToman)}
                              </td>
                              <td
                                className={`py-2.5 px-2 tabular-nums font-bold ${
                                  row.overBudget ? 'text-rose-600' : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {formatToman(row.availableToman)}
                              </td>
                              <td className="py-2.5 px-2">
                                <OceanStatusBadge
                                  tone={row.overBudget ? 'rose' : row.utilizationPercent > 80 ? 'amber' : 'emerald'}
                                  label={`${toPersianDigits(row.utilizationPercent)}٪`}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </OceanPanel>
              ) : null}
            </div>

            <div className="lg:col-span-4 space-y-4">
              {activeBudget && (
                <OceanPanel title="افزودن ردیف به بودجه انتخابی">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const res = fin.addBudgetLine({
                        budgetId: activeBudget.id,
                        categoryId: lineCatId,
                        costCenterId: lineCcId || null,
                        projectId: linePrjId || null,
                        campaignId: null,
                        plannedAmountToman: Number(lineAmt),
                      });
                      if (res.ok) setLineAmt('');
                    }}
                    className="space-y-2.5"
                  >
                    <CustomSelect
                      size="sm"
                      value={lineCatId}
                      onChange={setLineCatId}
                      options={fin.categories
                        .filter((c) => c.kind === 'expense')
                        .map((c) => ({ value: c.id, label: c.name }))}
                    />
                    <CustomSelect
                      size="sm"
                      value={lineCcId}
                      onChange={setLineCcId}
                      options={[
                        { value: '', label: 'بدون مرکز هزینه' },
                        ...fin.costCenters.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })),
                      ]}
                    />
                    <CustomSelect
                      size="sm"
                      value={linePrjId}
                      onChange={setLinePrjId}
                      options={[
                        { value: '', label: 'بدون پروژه' },
                        ...fin.projects.map((p) => ({ value: p.id, label: p.name })),
                      ]}
                    />
                    <input
                      type="number"
                      min={1}
                      value={lineAmt}
                      onChange={(e) => setLineAmt(e.target.value)}
                      placeholder="سقف بودجه ردیف (تومان)"
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                      required
                    />
                    <Button type="submit" variant="primary" size="sm" className="w-full" icon={<Plus className="w-3.5 h-3.5" />}>
                      افزودن ردیف بودجه
                    </Button>
                  </form>
                </OceanPanel>
              )}

              <OceanPanel title="تعریف بودجه جدید">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const res = fin.createBudget({
                      name: bdgName,
                      code: bdgCode,
                      fiscalYearId: fin.fiscalYears[0]?.id ?? 'fy',
                    });
                    if (res.ok && res.id) {
                      setSelectedBudgetId(res.id);
                      setBdgName('');
                      setBdgCode('');
                    }
                  }}
                  className="space-y-2.5"
                >
                  <input
                    value={bdgName}
                    onChange={(e) => setBdgName(e.target.value)}
                    placeholder="عنوان بودجه (مثلاً بودجه زمستان ۱۴۰۵)"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px]"
                    required
                  />
                  <input
                    value={bdgCode}
                    onChange={(e) => setBdgCode(e.target.value)}
                    placeholder="کد بودجه (BDG-1405-W)"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                  />
                  <Button type="submit" variant="secondary" size="sm" className="w-full" icon={<PieChart className="w-3.5 h-3.5" />}>
                    ایجاد بودجه
                  </Button>
                </form>
              </OceanPanel>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Hierarchical Cost Centers */}
      {tab === 'cost_centers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8">
            <OceanPanel title="مراکز هزینه (شامل مراکز مهاجرت‌یافته و متصل به واحدهای HRM)">
              <div className="space-y-2.5">
                {fin.costCenters.map((cc) => {
                  const parent = fin.costCenters.find((p) => p.id === cc.parentCostCenterId);
                  const dept = fin.hrmDepartments.find((d) => d.id === cc.hrmDepartmentId);
                  return (
                    <div
                      key={cc.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-[13.5px]">
                          <span className="font-mono text-blue-700 dark:text-blue-400 ml-2">{cc.code}</span>
                          {cc.name}
                        </div>
                        <div className="text-[11.5px] text-slate-500">
                          مسئول: {cc.managerName}
                          {parent ? ` · والد: ${parent.code}` : ' · سطح ریشه'}
                          {dept ? ` · متصل به واحد HRM: ${dept.name}` : ''}
                        </div>
                      </div>
                      <OceanStatusBadge
                        tone={cc.status === 'active' ? 'emerald' : 'slate'}
                        label={cc.status === 'active' ? 'فعال' : 'غیرفعال'}
                      />
                    </div>
                  );
                })}
              </div>
            </OceanPanel>
          </div>
          <div className="lg:col-span-4">
            <OceanPanel title="ایجاد مرکز هزینه جدید">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.createCostCenter({
                    code: ccCode,
                    name: ccName,
                    parentCostCenterId: ccParentId || null,
                    managerName: fin.actorName,
                    hrmDepartmentId: ccHrmDeptId || null,
                  });
                  if (res.ok) {
                    setCcCode('');
                    setCcName('');
                  }
                }}
                className="space-y-3"
              >
                <input
                  value={ccCode}
                  onChange={(e) => setCcCode(e.target.value)}
                  placeholder="کد یکتا (مثلاً CC-RND)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                  required
                />
                <input
                  value={ccName}
                  onChange={(e) => setCcName(e.target.value)}
                  placeholder="نام مرکز هزینه"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                  required
                />
                <CustomSelect
                  value={ccParentId}
                  onChange={setCcParentId}
                  options={[
                    { value: '', label: 'بدون والد (سطح اول)' },
                    ...fin.costCenters.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })),
                  ]}
                />
                <CustomSelect
                  value={ccHrmDeptId}
                  onChange={setCcHrmDeptId}
                  options={[
                    { value: '', label: 'اتصال به واحد سازمانی HRM (اختیاری)' },
                    ...fin.hrmDepartments.map((d) => ({ value: d.id, label: d.name })),
                  ]}
                />
                <Button type="submit" variant="primary" className="w-full" icon={<FolderTree className="w-4 h-4" />}>
                  ثبت مرکز هزینه
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 3: Procurement Commitments */}
      {tab === 'commitments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7">
            <OceanPanel title="تعهدات خرید باز (Purchase Order Commitments)">
              <div className="space-y-2.5">
                {fin.commitments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold text-[13px]">
                        <span className="font-mono text-indigo-600 ml-2">{c.sourceCode}</span>
                        {c.title}
                      </div>
                      <div className="text-[11.5px] text-slate-500">
                        تاریخ تعهد: {toPersianDigits(c.commitmentDate)}
                      </div>
                    </div>
                    <div className="font-bold tabular-nums text-indigo-700 dark:text-indigo-400">
                      {formatToman(c.committedAmountToman)}
                    </div>
                  </div>
                ))}
              </div>
            </OceanPanel>
          </div>
          <div className="lg:col-span-5">
            <OceanPanel title="ثبت تعهد سفارش خرید جدید (PO)">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.createCommitment({
                    sourceCode: commCode,
                    title: commTitle,
                    committedAmountToman: Number(commAmt),
                    costCenterId: commCcId || null,
                    projectId: commPrjId || null,
                    campaignId: null,
                    categoryId: fin.categories.find((c) => c.kind === 'expense')?.id ?? null,
                  });
                  if (res.ok) {
                    setCommCode('');
                    setCommTitle('');
                    setCommAmt('');
                  }
                }}
                className="space-y-3"
              >
                <input
                  value={commCode}
                  onChange={(e) => setCommCode(e.target.value)}
                  placeholder="شماره سفارش خرید (PO-1405-20)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                  required
                />
                <input
                  value={commTitle}
                  onChange={(e) => setCommTitle(e.target.value)}
                  placeholder="شرح تعهد خرید"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                  required
                />
                <input
                  type="number"
                  min={1}
                  value={commAmt}
                  onChange={(e) => setCommAmt(e.target.value)}
                  placeholder="مبلغ تعهد (تومان)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <CustomSelect
                    size="sm"
                    value={commCcId}
                    onChange={setCommCcId}
                    options={[
                      { value: '', label: 'مرکز هزینه' },
                      ...fin.costCenters.map((c) => ({ value: c.id, label: c.code })),
                    ]}
                  />
                  <CustomSelect
                    size="sm"
                    value={commPrjId}
                    onChange={setCommPrjId}
                    options={[
                      { value: '', label: 'پروژه' },
                      ...fin.projects.map((p) => ({ value: p.id, label: p.code })),
                    ]}
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full">
                  ثبت تعهد خرید در کنترل بودجه
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 4: Project Financial Summary */}
      {tab === 'projects' && (
        <OceanPanel
          title="گزارش مالی تجمیعی پروژه‌ها"
          subtitle="برآورد بودجه، تعهدات خرید، هزینه‌های قطعی، درآمد واقعی شناسایی‌شده (بدون درآمد ساختگی) و مطالبات باز"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {fin.projectSummaries.map((s) => (
              <div
                key={s.project.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-[14px] flex items-center gap-1.5">
                      <Briefcase className="w-4 h-4 text-blue-600" />
                      {s.project.name}
                    </div>
                    <div className="text-[11.5px] text-slate-500 font-mono">{s.project.code}</div>
                  </div>
                  <OceanStatusBadge
                    tone={s.netProjectResultToman >= 0 ? 'emerald' : 'rose'}
                    label={`نتیجه خالص: ${formatToman(s.netProjectResultToman)}`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-[12px]">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <div className="text-slate-500">بودجه مصوب</div>
                    <div className="font-bold tabular-nums">{formatToman(s.plannedBudgetToman)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <div className="text-slate-500">تعهد خرید (PO)</div>
                    <div className="font-bold tabular-nums text-indigo-600">{formatToman(s.committedToman)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <div className="text-slate-500">هزینه ثبت‌شده</div>
                    <div className="font-bold tabular-nums text-rose-600">{formatToman(s.recordedCostToman)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <div className="text-slate-500">درآمد شناسایی‌شده</div>
                    <div className="font-bold tabular-nums text-emerald-700">{formatToman(s.recognizedIncomeToman)}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </OceanPanel>
      )}
    </div>
  );
};
