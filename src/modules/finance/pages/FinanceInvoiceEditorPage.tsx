/* ==================== Full-Page Sales & Purchase Invoice Composer ==================== */
/* /finance/receivables/invoices/new  and  /finance/payables/invoices/new */

import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileText, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { OceanPanel } from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { FinanceShellHeader, formatToman } from '../components/FinanceShellHeader';
import { computeInvoiceTotalsWithTaxSnapshot } from '../engine';
import { useFinance } from '../useFinance';

interface ComposerLine {
  key: string;
  description: string;
  quantity: string;
  unitPriceToman: string;
  discountToman: string;
  taxRuleId: string;
  accountId: string;
}

export const FinanceInvoiceEditorPage: React.FC<{ mode: 'sales' | 'purchase' }> = ({ mode }) => {
  const navigate = useNavigate();
  const fin = useFinance();

  const isSales = mode === 'sales';
  const eligibleParties = useMemo(
    () =>
      fin.parties.filter((p) =>
        isSales ? p.partyType === 'customer' || p.partyType === 'other' : p.partyType === 'supplier' || p.partyType === 'contractor'
      ),
    [fin.parties, isSales]
  );

  const eligibleAccounts = useMemo(
    () =>
      fin.accounts.filter(
        (a) =>
          a.postingAllowed &&
          a.status === 'active' &&
          (isSales ? a.accountType === 'revenue' : a.accountType === 'expense' || a.accountType === 'asset')
      ),
    [fin.accounts, isSales]
  );

  const applicableTaxRules = useMemo(
    () =>
      fin.taxRules.filter(
        (t) =>
          t.status === 'active' &&
          (t.appliesTo === 'both' || (isSales ? t.appliesTo === 'sales' : t.appliesTo === 'purchase'))
      ),
    [fin.taxRules, isSales]
  );

  const [partyId, setPartyId] = useState(eligibleParties[0]?.id ?? '');
  const [issueDate, setIssueDate] = useState(fin.demoClockDate);
  const [dueDate, setDueDate] = useState('2026-12-26');
  const [costCenterId, setCostCenterId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [notes, setNotes] = useState('');

  const [lines, setLines] = useState<ComposerLine[]>([
    {
      key: 'line-1',
      description: '',
      quantity: '1',
      unitPriceToman: '',
      discountToman: '0',
      taxRuleId: applicableTaxRules[0]?.id ?? '',
      accountId: eligibleAccounts[0]?.id ?? '',
    },
  ]);

  const preview = useMemo(
    () =>
      computeInvoiceTotalsWithTaxSnapshot({
        issueDate,
        lines: lines.map((l) => ({
          quantity: Number(l.quantity) || 1,
          unitPriceToman: Number(l.unitPriceToman) || 0,
          discountToman: Number(l.discountToman) || 0,
          taxRule: l.taxRuleId ? fin.taxRules.find((t) => t.id === l.taxRuleId) ?? null : null,
        })),
      }),
    [issueDate, lines, fin.taxRules]
  );

  const updateLine = (idx: number, patch: Partial<ComposerLine>) => {
    setLines((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      {
        key: `line-${Date.now()}-${prev.length}`,
        description: '',
        quantity: '1',
        unitPriceToman: '',
        discountToman: '0',
        taxRuleId: applicableTaxRules[0]?.id ?? '',
        accountId: eligibleAccounts[0]?.id ?? '',
      },
    ]);
  };

  const handleSave = (finalize: boolean) => {
    if (isSales) {
      const res = fin.saveSalesInvoice({
        financialPartyId: partyId,
        issueDate,
        dueDate,
        projectId: projectId || null,
        campaignId: campaignId || null,
        notes,
        issueImmediately: finalize,
        lines: lines.map((l) => ({
          description: l.description || 'کالا / خدمات',
          quantity: Number(l.quantity) || 1,
          unitPriceToman: Number(l.unitPriceToman) || 0,
          discountToman: Number(l.discountToman) || 0,
          taxRuleId: l.taxRuleId || null,
          revenueAccountId: l.accountId,
          costCenterId: costCenterId || null,
        })),
      });
      if (res.ok) navigate('/finance/receivables');
    } else {
      const res = fin.savePurchaseInvoice({
        financialPartyId: partyId,
        issueDate,
        dueDate,
        costCenterId: costCenterId || null,
        projectId: projectId || null,
        campaignId: campaignId || null,
        notes,
        recognizeImmediately: finalize,
        lines: lines.map((l) => ({
          description: l.description || 'اقلام خریداری‌شده',
          quantity: Number(l.quantity) || 1,
          unitCostToman: Number(l.unitPriceToman) || 0,
          discountToman: Number(l.discountToman) || 0,
          taxRuleId: l.taxRuleId || null,
          expenseOrAssetAccountId: l.accountId,
        })),
      });
      if (res.ok) navigate('/finance/payables');
    }
  };

  return (
    <div className="space-y-5">
      <FinanceShellHeader
        activeGroup={isSales ? 'receivables' : 'payables'}
        title={isSales ? 'صدور فاکتور فروش جدید (AR)' : 'ثبت فاکتور خرید تأمین‌کننده (AP)'}
        subtitle="ویرایشگر جامع چندردیفی با اسنپ‌شات غیرقابل‌تغییر مالیات (Tax Snapshot) و ثبت خودکار سند حسابداری دوبل"
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<ArrowRight className="w-4 h-4" />}
            onClick={() => navigate(isSales ? '/finance/receivables' : '/finance/payables')}
          >
            بازگشت
          </Button>
        }
      />

      <OceanPanel title="اطلاعات سربرگ و ابعاد تحلیلی">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              {isSales ? 'مشتری / طرف حساب دریافتنی' : 'تأمین‌کننده / طرف حساب پرداختنی'}
            </label>
            <CustomSelect
              value={partyId}
              onChange={setPartyId}
              options={eligibleParties.map((p) => ({
                value: p.id,
                label: `${p.displayName} (${p.code})`,
              }))}
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              تاریخ صدور (YYYY-MM-DD)
            </label>
            <input
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              تاریخ سررسید (YYYY-MM-DD)
            </label>
            <input
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              مرکز هزینه (اختیاری)
            </label>
            <CustomSelect
              value={costCenterId}
              onChange={setCostCenterId}
              options={[
                { value: '', label: 'بدون مرکز هزینه' },
                ...fin.costCenters.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })),
              ]}
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              پروژه مرتبط (اختیاری)
            </label>
            <CustomSelect
              value={projectId}
              onChange={setProjectId}
              options={[
                { value: '', label: 'بدون پروژه' },
                ...fin.projects.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` })),
              ]}
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              کمپین مرتبط (اختیاری)
            </label>
            <CustomSelect
              value={campaignId}
              onChange={setCampaignId}
              options={[
                { value: '', label: 'بدون کمپین' },
                ...fin.campaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>
        </div>
      </OceanPanel>

      <OceanPanel
        title="اقلام و ردیف‌های فاکتور"
        subtitle="نرخ مالیات انتخاب‌شده هنگام صدور به‌صورت Snapshot غیرقابل‌تغییر ذخیره می‌شود."
        actions={
          <Button variant="subtle" size="sm" icon={<Plus className="w-4 h-4" />} onClick={addLine}>
            افزودن ردیف
          </Button>
        }
      >
        <div className="space-y-3">
          {lines.map((line, idx) => (
            <div
              key={line.key}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-700/70 p-3.5 bg-slate-50/50 dark:bg-slate-900/40 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
            >
              <div className="md:col-span-3">
                <label className="block text-[11.5px] text-slate-500 mb-1">
                  شرح ردیف {toPersianDigits(idx + 1)}
                </label>
                <input
                  value={line.description}
                  onChange={(e) => updateLine(idx, { description: e.target.value })}
                  placeholder="مثلاً خدمات طراحی و مشاوره"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11.5px] text-slate-500 mb-1">
                  {isSales ? 'حساب درآمد' : 'حساب هزینه/دارایی'}
                </label>
                <CustomSelect
                  size="sm"
                  value={line.accountId}
                  onChange={(v) => updateLine(idx, { accountId: v })}
                  options={eligibleAccounts.map((a) => ({
                    value: a.id,
                    label: `${a.code} — ${a.name}`,
                  }))}
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-[11.5px] text-slate-500 mb-1">تعداد</label>
                <input
                  type="number"
                  min={1}
                  value={line.quantity}
                  onChange={(e) => updateLine(idx, { quantity: e.target.value })}
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11.5px] text-slate-500 mb-1">فی واحد (تومان)</label>
                <input
                  type="number"
                  min={0}
                  value={line.unitPriceToman}
                  onChange={(e) => updateLine(idx, { unitPriceToman: e.target.value })}
                  placeholder="0"
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-[11.5px] text-slate-500 mb-1">تخفیف</label>
                <input
                  type="number"
                  min={0}
                  value={line.discountToman}
                  onChange={(e) => updateLine(idx, { discountToman: e.target.value })}
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px] font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11.5px] text-slate-500 mb-1">قاعده مالیاتی</label>
                <CustomSelect
                  size="sm"
                  value={line.taxRuleId}
                  onChange={(v) => updateLine(idx, { taxRuleId: v })}
                  options={[
                    { value: '', label: 'بدون مالیات (۰٪)' },
                    ...applicableTaxRules.map((t) => ({
                      value: t.id,
                      label: `${t.name}`,
                    })),
                  ]}
                />
              </div>
              <div className="md:col-span-1 flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={lines.length <= 1}
                  onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="w-4 h-4 text-rose-500" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div className="md:col-span-7">
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              توضیحات و یادداشت فاکتور
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="شرایط تسویه، شماره قرارداد یا ارجاعات..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px]"
            />
          </div>

          <div className="md:col-span-5 rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-2 text-[13px]">
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>جمع ناخالص:</span>
              <span className="tabular-nums font-medium">{formatToman(preview.subtotalToman)}</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>تخفیف کل:</span>
              <span className="tabular-nums font-medium">{formatToman(preview.discountToman)}</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>مالیات ({preview.taxSnapshot.taxRuleName}):</span>
              <span className="tabular-nums font-medium">{formatToman(preview.taxToman)}</span>
            </div>
            <div className="pt-2 border-t border-blue-200/80 dark:border-blue-800/60 flex justify-between font-bold text-[15px] text-slate-900 dark:text-white">
              <span>جمع کل قابل تسویه:</span>
              <span className="tabular-nums text-blue-700 dark:text-blue-400">
                {formatToman(preview.totalToman)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" icon={<Save className="w-4 h-4" />} onClick={() => handleSave(false)}>
            ذخیره پیش‌نویس
          </Button>
          <Button
            variant="primary"
            icon={isSales ? <FileText className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            disabled={!partyId || preview.totalToman <= 0}
            onClick={() => handleSave(true)}
          >
            {isSales ? 'صدور قطعی فاکتور و ثبت سند فروش' : 'شناسایی بدهی و ثبت سند خرید'}
          </Button>
        </div>
      </OceanPanel>
    </div>
  );
};
