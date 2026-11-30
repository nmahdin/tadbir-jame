/* ==================== Full-Page Double-Entry Journal Editor (/finance/journals/new & /:id/edit) ==================== */

import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Plus,
  Save,
  Scale,
  Trash2,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { OceanPanel, OceanStatusBadge } from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { FinanceShellHeader, formatToman } from '../components/FinanceShellHeader';
import { validateJournalEntry } from '../engine';
import { useFinance } from '../useFinance';

interface DraftLine {
  key: string;
  accountId: string;
  debitToman: string;
  creditToman: string;
  description: string;
  financialPartyId: string;
  costCenterId: string;
  projectId: string;
  campaignId: string;
}

export const JournalEditorPage: React.FC = () => {
  const navigate = useNavigate();
  const { journalId } = useParams<{ journalId?: string }>();
  const fin = useFinance();

  const existing = journalId ? fin.journals.find((j) => j.id === journalId) : undefined;
  const existingLines = useMemo(
    () => (existing ? fin.journalLines.filter((l) => l.journalEntryId === existing.id) : []),
    [existing, fin.journalLines]
  );

  const postingAccounts = useMemo(
    () => fin.accounts.filter((a) => a.postingAllowed && a.status === 'active'),
    [fin.accounts]
  );
  const openPeriod = fin.periods.find((p) => p.status === 'open') ?? fin.periods[0];

  const [entryDate, setEntryDate] = useState(existing?.entryDate ?? fin.demoClockDate);
  const [periodId, setPeriodId] = useState(existing?.periodId ?? openPeriod?.id ?? '');
  const [sourceType, setSourceType] = useState<'manual' | 'opening_balance' | 'adjustment'>(
    existing?.sourceType === 'opening_balance'
      ? 'opening_balance'
      : existing?.sourceType === 'adjustment'
        ? 'adjustment'
        : 'manual'
  );
  const [description, setDescription] = useState(existing?.description ?? '');

  const [lines, setLines] = useState<DraftLine[]>(() => {
    if (existingLines.length > 0) {
      return existingLines.map((l) => ({
        key: l.id,
        accountId: l.accountId,
        debitToman: l.debitToman ? String(l.debitToman) : '',
        creditToman: l.creditToman ? String(l.creditToman) : '',
        description: l.description,
        financialPartyId: l.financialPartyId ?? '',
        costCenterId: l.costCenterId ?? '',
        projectId: l.projectId ?? '',
        campaignId: l.campaignId ?? '',
      }));
    }
    return [
      {
        key: 'row-1',
        accountId: postingAccounts[0]?.id ?? '',
        debitToman: '',
        creditToman: '',
        description: '',
        financialPartyId: '',
        costCenterId: '',
        projectId: '',
        campaignId: '',
      },
      {
        key: 'row-2',
        accountId: postingAccounts[1]?.id ?? postingAccounts[0]?.id ?? '',
        debitToman: '',
        creditToman: '',
        description: '',
        financialPartyId: '',
        costCenterId: '',
        projectId: '',
        campaignId: '',
      },
    ];
  });

  const parsedLines = useMemo(
    () =>
      lines.map((l) => ({
        accountId: l.accountId,
        debitToman: Math.round(Number(l.debitToman || 0)) || 0,
        creditToman: Math.round(Number(l.creditToman || 0)) || 0,
        description: l.description,
        financialPartyId: l.financialPartyId || null,
        costCenterId: l.costCenterId || null,
        projectId: l.projectId || null,
        campaignId: l.campaignId || null,
      })),
    [lines]
  );

  const liveValidation = useMemo(
    () =>
      validateJournalEntry({
        workspaceId: fin.workspaceId,
        entryDate,
        periodId,
        lines: parsedLines,
        accounts: fin.accounts,
        periods: fin.periods,
      }),
    [fin.workspaceId, entryDate, periodId, parsedLines, fin.accounts, fin.periods]
  );

  const updateRow = (idx: number, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const addRow = () => {
    setLines((prev) => [
      ...prev,
      {
        key: `row-${Date.now()}-${prev.length}`,
        accountId: postingAccounts[0]?.id ?? '',
        debitToman: '',
        creditToman: '',
        description: '',
        financialPartyId: '',
        costCenterId: '',
        projectId: '',
        campaignId: '',
      },
    ]);
  };

  const handleSubmit = (postImmediately: boolean) => {
    const res = fin.saveJournalEntry({
      journalId: existing?.id,
      entryDate,
      periodId,
      description,
      sourceType,
      postImmediately,
      lines: parsedLines,
    });
    if (res.ok) {
      navigate('/finance/accounting');
    }
  };

  return (
    <div className="space-y-5">
      <FinanceShellHeader
        activeGroup="accounting"
        title={existing ? `ویرایش پیش‌نویس سند ${existing.journalNumber}` : 'ثبت سند حسابداری دوبل جدید'}
        subtitle="ویرایشگر کامل چندردیفی با کنترل زنده تراز بدهکار/بستانکار، تفصیلی، مرکز هزینه، پروژه و کمپین"
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<ArrowRight className="w-4 h-4" />}
            onClick={() => navigate('/finance/accounting')}
          >
            بازگشت به دفاتر
          </Button>
        }
      />

      {/* Header Metadata Panel */}
      <OceanPanel title="مشخصات سربرگ سند" subtitle="انتخاب تاریخ، دوره حسابداری باز و نوع سند">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              تاریخ سند (YYYY-MM-DD)
            </label>
            <input
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              دوره حسابداری
            </label>
            <CustomSelect
              value={periodId}
              onChange={setPeriodId}
              options={fin.periods.map((p) => ({
                value: p.id,
                label: `${p.name} (${p.status === 'open' ? 'باز' : 'بسته'})`,
              }))}
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              نوع سند
            </label>
            <CustomSelect
              value={sourceType}
              onChange={(v) => setSourceType(v as typeof sourceType)}
              options={[
                { value: 'manual', label: 'سند حسابداری دستی (Manual)' },
                { value: 'opening_balance', label: 'سند افتتاحیه (Opening Balance)' },
                { value: 'adjustment', label: 'سند اصلاحی / تعدیلی (Adjustment)' },
              ]}
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
              شرح کلی سند
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثلاً ثبت خرید تجهیزات دفتری از بانک اصلی"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
            />
          </div>
        </div>
      </OceanPanel>

      {/* Multi-line Journal Lines Editor */}
      <OceanPanel
        title="ردیف‌های سند حسابداری دوبل"
        subtitle="مبالغ به تومان عدد صحیح وارد شوند؛ یک ردیف نمی‌تواند هم‌زمان بدهکار و بستانکار مثبت داشته باشد."
        actions={
          <Button variant="subtle" size="sm" icon={<Plus className="w-4 h-4" />} onClick={addRow}>
            افزودن ردیف
          </Button>
        }
      >
        <div className="space-y-3">
          {lines.map((row, idx) => (
            <div
              key={row.key}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-700/70 p-3.5 bg-slate-50/50 dark:bg-slate-900/40 space-y-2.5"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                <div className="md:col-span-4">
                  <label className="block text-[11.5px] text-slate-500 mb-1">
                    ردیف {toPersianDigits(idx + 1)} — حساب معین/تفصیلی
                  </label>
                  <CustomSelect
                    value={row.accountId}
                    onChange={(v) => updateRow(idx, { accountId: v })}
                    options={postingAccounts.map((a) => ({
                      value: a.id,
                      label: `${a.code} — ${a.name}`,
                    }))}
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11.5px] text-slate-500 mb-1">شرح ردیف</label>
                  <input
                    value={row.description}
                    onChange={(e) => updateRow(idx, { description: e.target.value })}
                    placeholder="شرح عملیات این ردیف..."
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[12.5px]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11.5px] text-slate-500 mb-1">بدهکار (تومان)</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={row.debitToman}
                    onChange={(e) =>
                      updateRow(idx, { debitToman: e.target.value, creditToman: e.target.value ? '' : row.creditToman })
                    }
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11.5px] text-slate-500 mb-1">بستانکار (تومان)</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={row.creditToman}
                    onChange={(e) =>
                      updateRow(idx, { creditToman: e.target.value, debitToman: e.target.value ? '' : row.debitToman })
                    }
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                  />
                </div>
                <div className="md:col-span-1 flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={lines.length <= 2}
                    onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="حذف ردیف"
                  >
                    <Trash2 className="w-4 h-4 text-rose-500" />
                  </Button>
                </div>
              </div>

              {/* Optional analytical dimensions */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                <CustomSelect
                  size="sm"
                  value={row.financialPartyId}
                  onChange={(v) => updateRow(idx, { financialPartyId: v })}
                  options={[
                    { value: '', label: 'طرف حساب (اختیاری)' },
                    ...fin.parties.map((p) => ({ value: p.id, label: p.displayName })),
                  ]}
                />
                <CustomSelect
                  size="sm"
                  value={row.costCenterId}
                  onChange={(v) => updateRow(idx, { costCenterId: v })}
                  options={[
                    { value: '', label: 'مرکز هزینه (اختیاری)' },
                    ...fin.costCenters.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })),
                  ]}
                />
                <CustomSelect
                  size="sm"
                  value={row.projectId}
                  onChange={(v) => updateRow(idx, { projectId: v })}
                  options={[
                    { value: '', label: 'پروژه (اختیاری)' },
                    ...fin.projects.map((p) => ({ value: p.id, label: p.name })),
                  ]}
                />
                <CustomSelect
                  size="sm"
                  value={row.campaignId}
                  onChange={(v) => updateRow(idx, { campaignId: v })}
                  options={[
                    { value: '', label: 'کمپین (اختیاری)' },
                    ...fin.campaigns.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Live Balance Footer */}
        <div className="mt-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 text-[13px]">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-blue-600" />
              <span className="text-slate-500">جمع بدهکار:</span>
              <span className="font-bold tabular-nums">{formatToman(liveValidation.totalDebitToman)}</span>
            </div>
            <div>
              <span className="text-slate-500 ml-1.5">جمع بستانکار:</span>
              <span className="font-bold tabular-nums">{formatToman(liveValidation.totalCreditToman)}</span>
            </div>
            <div>
              <OceanStatusBadge
                tone={
                  liveValidation.valid
                    ? 'emerald'
                    : liveValidation.totalDebitToman === 0 && liveValidation.totalCreditToman === 0
                      ? 'amber'
                      : 'rose'
                }
                label={
                  liveValidation.valid
                    ? 'سند تراز و آماده ثبت قطعی است'
                    : liveValidation.totalDebitToman === 0 && liveValidation.totalCreditToman === 0
                      ? 'مبالغ ردیف‌های بدهکار و بستانکار را وارد کنید'
                      : `اختلاف تراز: ${formatToman(liveValidation.differenceToman)}`
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              icon={<Save className="w-4 h-4" />}
              onClick={() => handleSubmit(false)}
            >
              ذخیره به‌عنوان پیش‌نویس
            </Button>
            <Button
              variant="primary"
              icon={<CheckCircle2 className="w-4 h-4" />}
              disabled={!liveValidation.valid || !description.trim()}
              onClick={() => handleSubmit(true)}
            >
              ثبت قطعی در دفتر کل (Post)
            </Button>
          </div>
        </div>

        {liveValidation.errors.length > 0 && (
          <div className="mt-3 p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-1 text-[12px] text-amber-800 dark:text-amber-200">
            {liveValidation.errors.map((err, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{err}</span>
              </div>
            ))}
          </div>
        )}
      </OceanPanel>
    </div>
  );
};
