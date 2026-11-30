/* ==================== Group I — Financial Administration (/finance/admin) ==================== */
/* Tax Rules, Roles & Separation of Duties, Data Validation Diagnostics, Idempotent Legacy Migration, Backup & Audit Trail */

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  History,
  Percent,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { ToggleSwitch } from '../../../components/ui/ToggleSwitch';
import {
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { FinanceShellHeader } from '../components/FinanceShellHeader';
import {
  FINANCE_ROLE_LABELS,
  type FinanceRolePolicy,
  type TaxAppliesTo,
} from '../types';
import { useFinance } from '../useFinance';

type AdminTab = 'roles_controls' | 'tax_numbering' | 'diagnostics_migration' | 'audit';

export const FinanceAdminPage: React.FC = () => {
  const fin = useFinance();
  const [tab, setTab] = useState<AdminTab>('roles_controls');

  // Tax rule form
  const [taxCode, setTaxCode] = useState('');
  const [taxName, setTaxName] = useState('');
  const [taxRate, setTaxRate] = useState('9');
  const [taxAppliesTo, setTaxAppliesTo] = useState<TaxAppliesTo>('both');
  const [taxExempt, setTaxExempt] = useState(false);

  const handleExportJson = () => {
    const json = fin.exportFinanceJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tadbir-finance-${fin.workspaceId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <FinanceShellHeader
        activeGroup="admin"
        title="تنظیمات مالی، کنترل‌های داخلی، مهاجرت و تاریخچه ممیزی"
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<Download className="w-4 h-4" />}
            onClick={handleExportJson}
          >
            پشتیبان JSON مالی
          </Button>
        }
      />

      <OceanSegmentedTabs
        activeId={tab}
        onChange={(id) => setTab(id as AdminTab)}
        tabs={[
          { id: 'roles_controls', label: 'نقش‌ها و تفکیک وظایف (SoD)' },
          { id: 'tax_numbering', label: 'قواعد مالیاتی و شماره‌گذاری', count: fin.taxRules.length },
          { id: 'diagnostics_migration', label: 'تشخیص یکپارچگی و مهاجرت' },
          { id: 'audit', label: 'تاریخچه ممیزی مالی (Audit)', count: fin.auditEvents.length },
        ]}
      />

      {/* TAB 1: Roles & Separation of Duties */}
      {tab === 'roles_controls' && (
        <OceanPanel
          title="سیاست نقش‌های مالی و کنترل تفکیک وظایف (Separation of Duties)"
          subtitle="می‌توانید نقش کاربر فعال را برای آزمایش مجوزهای مالی و کنترل تفکیک ایجادکننده/تأییدکننده تنظیم کنید."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                  نقش مالی فعال در این فضای کاری
                </label>
                <CustomSelect
                  value={fin.rolePolicy.activeActorRole}
                  onChange={(v) =>
                    fin.updateRolePolicy({
                      activeActorRole: v as FinanceRolePolicy['activeActorRole'],
                    })
                  }
                  options={(Object.keys(FINANCE_ROLE_LABELS) as FinanceRolePolicy['activeActorRole'][]).map(
                    (k) => ({ value: k, label: FINANCE_ROLE_LABELS[k] })
                  )}
                />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div>
                  <div className="font-semibold text-[13px]">اعمال سخت‌گیرانه تفکیک وظایف (SoD)</div>
                  <div className="text-[11.5px] text-slate-500">
                    در صورت فعال بودن، ایجادکننده هزینه/بودجه/سند نمی‌تواند به‌تنهایی آن را تأیید یا ثبت قطعی کند.
                  </div>
                </div>
                <ToggleSwitch
                  checked={fin.rolePolicy.enforceSeparationOfDuties}
                  onChange={(next) => fin.updateRolePolicy({ enforceSeparationOfDuties: next })}
                  ariaLabel="تفکیک وظایف مالی"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div>
                  <div className="font-semibold text-[13px]">ثبت خودکار سند حسابداری هنگام صدور فاکتور</div>
                  <div className="text-[11.5px] text-slate-500">
                    صدور فاکتور فروش/خرید بلافاصله سند دوبل متوازن را در دوره باز ثبت می‌کند.
                  </div>
                </div>
                <ToggleSwitch
                  checked={fin.rolePolicy.autoPostInvoicesOnIssue}
                  onChange={(next) => fin.updateRolePolicy({ autoPostInvoicesOnIssue: next })}
                  ariaLabel="ثبت خودکار سند فاکتور"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-2 text-[12.5px]">
              <div className="font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                مرزهای معماری تضمین‌شده در سامانه مالی
              </div>
              <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc pr-4">
                <li>کلیه محاسبات پولی با عدد صحیح تومان (Integer Toman) انجام می‌شوند.</li>
                <li>این ماژول صرفاً مالی فضای کاری است و از اشتراک/صورتحساب پلتفرم (/billing) کاملاً جداست.</li>
                <li>محاسبه حقوق و دستمزد قانونی (Statutory Payroll) در این ماژول ادعا یا شبیه‌سازی نشده است.</li>
                <li>هیچ کلید، رمز بانکی یا اتصال واقعی به شبکه بانکی در محیط مرورگر ذخیره نمی‌شود.</li>
              </ul>
            </div>
          </div>
        </OceanPanel>
      )}

      {/* TAB 2: Generic Tax Rules & Numbering */}
      {tab === 'tax_numbering' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-4">
            <OceanPanel
              title="قواعد مالیاتی پیکربندی‌پذیر (Generic Configurable Tax Rules)"
              subtitle="تغییر یا افزودن نرخ جدید هرگز اسنپ‌شات مالیاتی فاکتورهای صادرشده قبلی را تغییر نمی‌دهد."
            >
              <div className="space-y-2.5">
                {fin.taxRules.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700"
                  >
                    <div>
                      <div className="font-semibold text-[13px]">
                        <span className="font-mono text-blue-600 ml-1.5">{t.code}</span>
                        {t.name}
                      </div>
                      <div className="text-[11.5px] text-slate-500">
                        اعمال روی: {t.appliesTo} · تاریخ اجرا از: {toPersianDigits(t.effectiveFrom)}
                      </div>
                    </div>
                    <OceanStatusBadge
                      tone={t.isExempt ? 'slate' : 'blue'}
                      label={t.isExempt ? 'معاف (۰٪)' : `${toPersianDigits(t.ratePercent)}٪`}
                    />
                  </div>
                ))}
              </div>
            </OceanPanel>

            <OceanPanel title="قواعد شماره‌گذاری خودکار اسناد">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[12px]">
                {fin.numberingRules.map((n) => (
                  <div
                    key={n.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700"
                  >
                    <div className="text-slate-500">{n.entityKind}</div>
                    <div className="font-mono font-bold text-blue-700 dark:text-blue-400 mt-0.5">
                      {n.prefix}-{String(n.nextSequence).padStart(n.padding, '0')}
                    </div>
                  </div>
                ))}
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-5">
            <OceanPanel title="تعریف قاعده مالیاتی جدید">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = fin.createTaxRule({
                    code: taxCode,
                    name: taxName,
                    ratePercent: Number(taxRate),
                    appliesTo: taxAppliesTo,
                    isExempt: taxExempt,
                    effectiveFrom: fin.demoClockDate,
                  });
                  if (res.ok) {
                    setTaxCode('');
                    setTaxName('');
                  }
                }}
                className="space-y-3"
              >
                <input
                  value={taxCode}
                  onChange={(e) => setTaxCode(e.target.value)}
                  placeholder="کد قاعده (مثلاً TAX-CUSTOM-9)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                  required
                />
                <input
                  value={taxName}
                  onChange={(e) => setTaxName(e.target.value)}
                  placeholder="عنوان نمایشی قاعده مالیاتی"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px]"
                  required
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    disabled={taxExempt}
                    value={taxRate}
                    onChange={(e) => setTaxRate(e.target.value)}
                    placeholder="درصد نرخ"
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-[13px] font-mono"
                  />
                  <CustomSelect
                    value={taxAppliesTo}
                    onChange={(v) => setTaxAppliesTo(v as TaxAppliesTo)}
                    options={[
                      { value: 'both', label: 'فروش و خرید' },
                      { value: 'sales', label: 'فقط فروش' },
                      { value: 'purchase', label: 'فقط خرید' },
                    ]}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px]">معاف از مالیات (Exempt 0%)</span>
                  <ToggleSwitch checked={taxExempt} onChange={setTaxExempt} ariaLabel="معاف از مالیات" />
                </div>
                <Button type="submit" variant="primary" className="w-full" icon={<Percent className="w-4 h-4" />}>
                  ذخیره قاعده مالیاتی
                </Button>
              </form>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 3: Diagnostics & Repeatable Legacy Migration */}
      {tab === 'diagnostics_migration' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7">
            <OceanPanel title="تشخیص سلامت و یکپارچگی داده‌های حسابداری">
              <div className="space-y-2.5">
                {fin.diagnostics.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700"
                  >
                    {d.severity === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : d.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold text-[12.5px]">{d.category}</div>
                      <div className="text-[12px] text-slate-600 dark:text-slate-300">{d.message}</div>
                    </div>
                  </div>
                ))}
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-5">
            <OceanPanel
              title="مهاجرت ایمن و تکرارپذیر داده‌های مالی نسخه قبلی"
              subtitle="تضمین Idempotency: اجرای مجدد مهاجرت هرگز رکورد تکراری یا سند دوبل ساختگی تولید نمی‌کند."
            >
              <div className="space-y-3 text-[12.5px]">
                {fin.migrationMeta && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                    <div>نسخه اسکیما: <strong>v{fin.migrationMeta.version}</strong></div>
                    <div>حساب‌های منتقل‌شده: <strong>{toPersianDigits(fin.migrationMeta.migratedAccountCount)}</strong></div>
                    <div>مراکز هزینه منتقل‌شده: <strong>{toPersianDigits(fin.migrationMeta.migratedCostCenterCount)}</strong></div>
                    <div>سوابق تک‌طرفه حفظ‌شده: <strong>{toPersianDigits(fin.migrationMeta.preservedLegacyOperationalCount)}</strong></div>
                  </div>
                )}
                <Button
                  variant="primary"
                  className="w-full"
                  icon={<RefreshCw className="w-4 h-4" />}
                  onClick={() => fin.runLegacyMigrationNow()}
                >
                  اجرای مجدد همگام‌سازی و مهاجرت ایمن (Idempotent)
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  icon={<DatabaseBackup className="w-4 h-4" />}
                  onClick={handleExportJson}
                >
                  دانلود فایل پشتیبان JSON فضای کاری
                </Button>
              </div>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 4: Audit History */}
      {tab === 'audit' && (
        <OceanPanel
          title="گزارش کامل ممیزی رویدادهای مالی (Financial Audit Trail)"
          subtitle="ثبت خودکار تمامی تغییرات حسابداری، صدور فاکتور، برگشت سند، بستن/بازگشایی دوره و مهاجرت داده‌ها"
        >
          <div className="space-y-2">
            {fin.auditEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/70 text-[12.5px]"
              >
                <div className="flex items-start gap-2">
                  <History className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-slate-800 dark:text-slate-100">{ev.summary}</div>
                    <div className="text-[11px] text-slate-500">
                      انجام‌دهنده: {ev.actorName} · نوع: <span className="font-mono">{ev.action}</span>
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  {ev.occurredAt.slice(0, 19).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        </OceanPanel>
      )}
    </div>
  );
};
