/* ==================== TADBIR Comprehensive — Financials, Risks/CRs, Executive Reports & PM Admin Pages ==================== */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  GitPullRequest,
  Plus,
  RefreshCw,
  Settings,
  Wallet,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  PageHeader,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { ToggleSwitch } from '../../../components/ui/ToggleSwitch';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { ProjectsNavigationBar } from '../components/ProjectsNavigationBar';
import {
  CHANGE_REQUEST_STATUS_LABELS,
  ISSUE_STATUS_LABELS,
  PROJECT_CLASSIFICATION_LABELS,
  PROJECT_HEALTH_LABELS,
  RISK_CATEGORY_LABELS,
  RISK_STATUS_LABELS,
  type ProjectClassification,
} from '../types';
import { useProjects } from '../useProjects';

function formatToman(n: number): string {
  return `${toPersianDigits(Math.round(n).toLocaleString('en-US'))} تومان`;
}

/* ==================== 1. Portfolio Financial Control (/projects/financials) ==================== */

export const ProjectsFinancialControlPage: React.FC = () => {
  const pm = useProjects();
  const a = pm.portfolioAnalytics;

  return (
    <PageSurface className="space-y-5">
      <ProjectsNavigationBar
        activeTimers={pm.activeTimers}
        onStopTimer={pm.stopTimerAndLog}
        simulatedRole={pm.simulatedRole}
        onChangeRole={pm.setSimulatedRole}
        workspaceName={pm.activeWorkspace.name}
        schemaVersion={pm.schemaVersion}
      />

      <PageHeader
        eyebrow="کنترل مالی پروژه‌ها · تفکیک ۴ لایه بودجه، تعهدات، هزینه واقعی و پرداخت نقدی"
        title="کنترل مالی و تدارکات پورتفولیو"
        subtitle="ارقام مستقیماً از مراجع معتبر ماژول مالی (Budgets، Commitments، Expenses، Purchase Invoices و Payments) محاسبه می‌شوند و هرگز با هم ادغام نمی‌شوند."
        actions={
          <Link to="/finance/budgets">
            <OceanButton size="sm" variant="secondary" icon={<Wallet className="w-3.5 h-3.5" />}>
              مشاهده بودجه‌ها در ماژول مالی
            </OceanButton>
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <OceanPanel className="border-r-4 border-r-[#2563EB]">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">۱. بودجه مصوب کل</p>
          <p className="text-[17px] font-bold text-[var(--ocean-ink)] mt-1">{formatToman(a.totalApprovedBudgetToman)}</p>
        </OceanPanel>
        <OceanPanel className="border-r-4 border-r-amber-500">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">۲. تعهدات باز تدارکات (PO/PR)</p>
          <p className="text-[17px] font-bold text-amber-600 dark:text-amber-400 mt-1">{formatToman(a.totalCommitmentsToman)}</p>
        </OceanPanel>
        <OceanPanel className="border-r-4 border-r-rose-500">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">۳. هزینه واقعی شناسایی‌شده</p>
          <p className="text-[17px] font-bold text-rose-600 dark:text-rose-400 mt-1">{formatToman(a.totalActualExpensesToman)}</p>
        </OceanPanel>
        <OceanPanel className="border-r-4 border-r-emerald-500">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">۴. پرداخت نقدی قطعی</p>
          <p className="text-[17px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">{formatToman(a.totalCashPaymentsToman)}</p>
        </OceanPanel>
      </div>

      <OceanPanel title="جدول مقایسه مالی پروژه به پروژه (Budget ≠ Commitments ≠ Actual ≠ Cash)">
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--ocean-border-subtle)] text-right text-[var(--ocean-ink-muted)]">
                <th className="py-2 px-2">پروژه</th>
                <th className="py-2 px-2">بودجه مصوب</th>
                <th className="py-2 px-2">تعهدات تدارکات</th>
                <th className="py-2 px-2">هزینه واقعی</th>
                <th className="py-2 px-2">پرداخت نقدی</th>
                <th className="py-2 px-2">مانده پس از تعهدات</th>
                <th className="py-2 px-2">درصد مصرف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
              {pm.projects.map((p) => {
                const fin = pm.projectFinancialsMap.get(p.id)!;
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 px-2">
                      <Link to={`/projects/${p.id}`} className="font-bold text-[var(--ocean-ink)] hover:text-[#2563EB]">
                        {p.code} — {p.name}
                      </Link>
                    </td>
                    <td className="py-2.5 px-2 tabular-nums">{formatToman(fin.approvedBudgetToman)}</td>
                    <td className="py-2.5 px-2 tabular-nums text-amber-600 font-semibold">{formatToman(fin.procurementCommitmentsToman)}</td>
                    <td className="py-2.5 px-2 tabular-nums text-rose-600 font-semibold">{formatToman(fin.actualExpensesToman)}</td>
                    <td className="py-2.5 px-2 tabular-nums text-emerald-600 font-semibold">{formatToman(fin.cashPaymentsToman)}</td>
                    <td className={`py-2.5 px-2 tabular-nums font-bold ${fin.isOverBudget ? 'text-rose-600' : 'text-[var(--ocean-ink)]'}`}>
                      {formatToman(fin.remainingBudgetAfterCommitmentsToman)}
                    </td>
                    <td className="py-2.5 px-2">
                      <OceanStatusBadge
                        tone={fin.isOverBudget ? 'danger' : fin.budgetUtilizationPercent > 80 ? 'warning' : 'success'}
                        label={`${toPersianDigits(fin.budgetUtilizationPercent)}٪`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </OceanPanel>
    </PageSurface>
  );
};

/* ==================== 2. Portfolio Risks, Issues & Change Requests (/projects/risks) ==================== */

export const ProjectsRisksAndChangesPage: React.FC = () => {
  const pm = useProjects();

  return (
    <PageSurface className="space-y-5">
      <ProjectsNavigationBar
        activeTimers={pm.activeTimers}
        onStopTimer={pm.stopTimerAndLog}
        simulatedRole={pm.simulatedRole}
        onChangeRole={pm.setSimulatedRole}
        workspaceName={pm.activeWorkspace.name}
        schemaVersion={pm.schemaVersion}
      />

      <PageHeader
        eyebrow="حاکمیت پروژه · ریسک، مسائل بحرانی و کنترل تغییر (Change Control)"
        title="ثبت جامع ریسک‌ها، موانع و درخواست‌های تغییر"
        subtitle="پایش ریسک‌های با امتیاز بالا، موانع اجرایی باز و تصمیم‌گیری روی درخواست‌های تغییر (CR) در سطح پورتفولیو."
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <OceanPanel title={`درخواست‌های تغییر پورتفولیو (${toPersianDigits(pm.changeRequests.length)})`}>
          <div className="space-y-2.5">
            {pm.changeRequests.map((cr) => {
              const proj = pm.projects.find((p) => p.id === cr.projectId);
              const canApprove = pm.checkProjectPermission(proj, 'approve_change_request');
              return (
                <div key={cr.id} className="p-3.5 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-[#2563EB] ml-1.5">{cr.code}</span>
                      <span className="font-bold text-[13px] text-[var(--ocean-ink)]">{cr.title}</span>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">پروژه: {proj?.name}</p>
                    </div>
                    <OceanStatusBadge
                      tone={cr.status === 'implemented' || cr.status === 'approved' ? 'success' : cr.status === 'rejected' ? 'danger' : 'warning'}
                      label={CHANGE_REQUEST_STATUS_LABELS[cr.status]}
                    />
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11.5px] font-semibold">
                    <span>اثر زمان: +{toPersianDigits(cr.scheduleImpactDays)} روز</span>
                    <span>اثر بودجه: +{formatToman(cr.budgetImpactToman)}</span>
                    <span>اثر تلاش: +{toPersianDigits(cr.effortImpactHours)} ساعت</span>
                  </div>
                  {canApprove && (cr.status === 'submitted' || cr.status === 'under_review') && (
                    <div className="flex gap-2">
                      <OceanButton
                        size="xs"
                        variant="primary"
                        icon={<GitPullRequest className="w-3.5 h-3.5" />}
                        onClick={() => pm.decideChangeRequest(cr.id, 'approved', 'تأیید از پنل حاکمیت پورتفولیو', true)}
                      >
                        تأیید و اعمال اثر
                      </OceanButton>
                      <OceanButton
                        size="xs"
                        variant="danger"
                        onClick={() => pm.decideChangeRequest(cr.id, 'rejected', 'رد درخواست تغییر', false)}
                      >
                        رد
                      </OceanButton>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </OceanPanel>

        <OceanPanel title={`ماتریس ریسک‌ها و مسائل باز (${toPersianDigits(pm.risks.length)} ریسک · ${toPersianDigits(pm.issues.length)} مسئله)`}>
          <div className="space-y-2.5">
            {pm.risks.map((r) => {
              const proj = pm.projects.find((p) => p.id === r.projectId);
              return (
                <div key={r.id} className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[12.5px] text-[var(--ocean-ink)]">{r.code} · {r.title}</span>
                    <OceanStatusBadge
                      tone={r.score >= 15 ? 'danger' : r.score >= 9 ? 'warning' : 'info'}
                      label={`امتیاز ${toPersianDigits(r.score)}`}
                    />
                  </div>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                    {proj?.code} · {RISK_CATEGORY_LABELS[r.category]} · {RISK_STATUS_LABELS[r.status]}
                  </p>
                </div>
              );
            })}
            {pm.issues.map((iss) => (
              <div key={iss.id} className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2 text-[12px]">
                <div>
                  <span className="font-bold text-[var(--ocean-ink)]">{iss.code} · {iss.title}</span>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">{iss.description}</p>
                </div>
                <OceanStatusBadge tone={iss.status === 'resolved' ? 'success' : 'danger'} label={ISSUE_STATUS_LABELS[iss.status]} />
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};

/* ==================== 3. Executive PM Reports & Delivery Forecasts (/projects/reports) ==================== */

export const ProjectsReportsPage: React.FC = () => {
  const pm = useProjects();
  const a = pm.portfolioAnalytics;

  return (
    <PageSurface className="space-y-5">
      <ProjectsNavigationBar
        activeTimers={pm.activeTimers}
        onStopTimer={pm.stopTimerAndLog}
        simulatedRole={pm.simulatedRole}
        onChangeRole={pm.setSimulatedRole}
        workspaceName={pm.activeWorkspace.name}
        schemaVersion={pm.schemaVersion}
      />

      <PageHeader
        eyebrow="تحلیل‌های مدیریتی بر مبنای داده‌های واقعی ذخیره‌شده"
        title="گزارش‌های تخصصی و پیش‌بینی تحویل پروژه‌ها"
        subtitle="خلاصه سلامت پورتفولیو، انحراف زمان‌بندی (CPM)، انحراف نفر-ساعت، تحقق مایلستون‌ها و عملکرد مالی."
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <OceanPanel className="py-3 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">نرخ تکمیل وظایف</p>
          <p className="text-[19px] font-bold text-[#2563EB] tabular-nums mt-0.5">
            {a.totalTasks > 0 ? toPersianDigits(Math.round((a.completedTasks / a.totalTasks) * 100)) : '۰'}٪
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">نرخ تحقق مایلستون‌ها</p>
          <p className="text-[19px] font-bold text-emerald-600 tabular-nums mt-0.5">
            {toPersianDigits(a.milestoneCompletionRate)}٪ ({toPersianDigits(a.achievedMilestones)}/{toPersianDigits(a.totalMilestones)})
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">انحراف تلاش (واقعی / برآورد)</p>
          <p className="text-[17px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
            {toPersianDigits(a.totalActualEffortHours)} / {toPersianDigits(a.totalPlannedEffortHours)} ساعت
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">ریسک‌های بحرانی باز (≥۱۲)</p>
          <p className="text-[19px] font-bold text-rose-600 tabular-nums mt-0.5">
            {toPersianDigits(a.openHighRisksCount)} ریسک
          </p>
        </OceanPanel>
      </div>

      <OceanPanel title="گزارش پیش‌بینی تحویل (Delivery Forecast) و انحراف پروژه به پروژه">
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--ocean-border-subtle)] text-right text-[var(--ocean-ink-muted)]">
                <th className="py-2 px-2">پروژه</th>
                <th className="py-2 px-2">سلامت</th>
                <th className="py-2 px-2">پیشرفت</th>
                <th className="py-2 px-2">پایان برنامه</th>
                <th className="py-2 px-2">پایان پیش‌بینی CPM</th>
                <th className="py-2 px-2">انحراف زمان</th>
                <th className="py-2 px-2">انحراف بودجه</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
              {pm.projects.map((p) => {
                const sched = pm.projectScheduleMap.get(p.id)!;
                const fin = pm.projectFinancialsMap.get(p.id)!;
                const prog = pm.projectProgressMap.get(p.id) ?? 0;
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 px-2 font-bold text-[var(--ocean-ink)]">
                      <Link to={`/projects/${p.id}`} className="hover:text-[#2563EB]">
                        {p.code} — {p.name}
                      </Link>
                    </td>
                    <td className="py-2.5 px-2">
                      <OceanStatusBadge
                        tone={p.health === 'on_track' || p.health === 'completed' ? 'success' : 'warning'}
                        label={PROJECT_HEALTH_LABELS[p.health]}
                      />
                    </td>
                    <td className="py-2.5 px-2 font-bold tabular-nums">{toPersianDigits(prog)}٪</td>
                    <td className="py-2.5 px-2 font-mono text-[11.5px]" dir="ltr">{p.plannedEndDate}</td>
                    <td className="py-2.5 px-2 font-mono text-[11.5px] font-bold text-[#2563EB]" dir="ltr">
                      {sched.computedFinishDate}
                    </td>
                    <td className={`py-2.5 px-2 font-bold ${sched.scheduleVarianceDays > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {sched.scheduleVarianceDays > 0
                        ? `+${toPersianDigits(sched.scheduleVarianceDays)} روز تأخیر`
                        : 'مطابق برنامه'}
                    </td>
                    <td className={`py-2.5 px-2 tabular-nums font-bold ${fin.budgetVarianceToman < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {formatToman(fin.budgetVarianceToman)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </OceanPanel>
    </PageSurface>
  );
};

/* ==================== 4. Specialist PM Administration (/projects/admin) ==================== */

export const ProjectsAdminPage: React.FC = () => {
  const pm = useProjects();
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplClass, setTplClass] = useState<ProjectClassification>('internal');
  const [tplDays, setTplDays] = useState('30');
  const [tplBudget, setTplBudget] = useState('25000000');

  const [cfTarget, setCfTarget] = useState<'project' | 'task'>('project');
  const [cfKey, setCfKey] = useState('');
  const [cfLabel, setCfLabel] = useState('');
  const [backupPreview, setBackupPreview] = useState('');

  return (
    <PageSurface className="space-y-5">
      <ProjectsNavigationBar
        activeTimers={pm.activeTimers}
        onStopTimer={pm.stopTimerAndLog}
        simulatedRole={pm.simulatedRole}
        onChangeRole={pm.setSimulatedRole}
        workspaceName={pm.activeWorkspace.name}
        schemaVersion={pm.schemaVersion}
      />

      <PageHeader
        eyebrow="تنظیمات تخصصی، الگوها، فیلدهای سفارشی و سلامت مخزن v10"
        title="مدیریت و پیکربندی ماژول پروژه‌ها و وظایف"
        subtitle="پیکربندی قواعد شماره‌گذاری، همگام‌سازی خودکار تایم‌شیت HRM، دروازه اختتام پروژه، الگوهای قابل استفاده مجدد و پشتیبان‌گیری."
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Governance & Module Settings */}
        <OceanPanel title="قواعد عملیاتی، شماره‌گذاری و همگام‌سازی">
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <OceanField label="پیشوند کد پروژه">
                <OceanInput
                  value={pm.settings.projectCodePrefix}
                  onChange={(e) => pm.updateSettings({ projectCodePrefix: e.target.value })}
                />
              </OceanField>
              <OceanField label="پیشوند کد وظیفه">
                <OceanInput
                  value={pm.settings.taskCodePrefix}
                  onChange={(e) => pm.updateSettings({ taskCodePrefix: e.target.value })}
                />
              </OceanField>
              <OceanField label="ظرفیت هفتگی پیش‌فرض">
                <OceanInput
                  type="number"
                  value={String(pm.settings.defaultWeeklyCapacityHours)}
                  onChange={(e) => pm.updateSettings({ defaultWeeklyCapacityHours: Number(e.target.value) || 40 })}
                />
              </OceanField>
            </div>

            <div className="space-y-3 pt-2 border-t border-[var(--ocean-border-subtle)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">همگام‌سازی خودکار زمان کارکرد با تایم‌شیت HRM</p>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">با کنترل جلوگیری از ایجاد رکورد تکراری</p>
                </div>
                <ToggleSwitch
                  checked={pm.settings.autoSyncTimeToHrm}
                  onChange={(v) => pm.updateSettings({ autoSyncTimeToHrm: v })}
                  ariaLabel="همگام‌سازی با تایم‌شیت HRM"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">الزام تأیید تحویل‌شدنی‌ها برای اختتام پروژه</p>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">جلوگیری از مختومه‌شدن پروژه صرفاً با رسیدن پیشرفت به ۱۰۰٪</p>
                </div>
                <ToggleSwitch
                  checked={pm.settings.requireDeliverableSignOffForClosure}
                  onChange={(v) => pm.updateSettings({ requireDeliverableSignOffForClosure: v })}
                  ariaLabel="الزام تأیید تحویل‌شدنی برای اختتام"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">اتصال درخواست‌های تغییر (CR) به موتور گردش کار</p>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">ارسال رویداد project_change_request_submitted به ماژول Workflows</p>
                </div>
                <ToggleSwitch
                  checked={pm.settings.requireWorkflowForChangeRequests}
                  onChange={(v) => pm.updateSettings({ requireWorkflowForChangeRequests: v })}
                  ariaLabel="اتصال CR به Workflows"
                />
              </div>
            </div>
          </div>
        </OceanPanel>

        {/* Reusable Project Templates Administration */}
        <OceanPanel title={`الگوهای پروژه قابل استفاده مجدد (${toPersianDigits(pm.templates.length)})`}>
          <div className="space-y-2.5">
            {pm.templates.map((t) => (
              <div key={t.id} className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] flex items-center justify-between gap-2 text-[12px]">
                <div>
                  <p className="font-bold text-[var(--ocean-ink)]">{t.code} · {t.name}</p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                    {toPersianDigits(t.phases.length)} فاز · {toPersianDigits(t.estimatedDurationDays)} روز · {formatToman(t.estimatedBudgetToman)}
                  </p>
                </div>
                <OceanStatusBadge tone="info" label={PROJECT_CLASSIFICATION_LABELS[t.classification]} />
              </div>
            ))}
            <div className="p-3 rounded-xl border border-dashed border-[var(--ocean-border-subtle)] space-y-2">
              <p className="text-[12px] font-bold text-[var(--ocean-ink)]">تعریف الگوی جدید فضای کاری</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <OceanInput value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="نام الگوی جدید..." />
                <OceanSelect value={tplClass} onChange={(e) => setTplClass(e.target.value as ProjectClassification)}>
                  {(Object.keys(PROJECT_CLASSIFICATION_LABELS) as ProjectClassification[]).map((k) => (
                    <option key={k} value={k}>{PROJECT_CLASSIFICATION_LABELS[k]}</option>
                  ))}
                </OceanSelect>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <OceanInput value={tplDesc} onChange={(e) => setTplDesc(e.target.value)} placeholder="توضیح..." />
                <OceanInput type="number" value={tplDays} onChange={(e) => setTplDays(e.target.value)} placeholder="روز" />
                <OceanInput type="number" value={tplBudget} onChange={(e) => setTplBudget(e.target.value)} placeholder="بودجه" />
              </div>
              <OceanButton
                size="xs"
                variant="primary"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (pm.createProjectTemplate({ name: tplName, description: tplDesc, classification: tplClass, estimatedDurationDays: Number(tplDays) || 30, estimatedBudgetToman: Number(tplBudget) || 20_000_000 }).ok) {
                    setTplName('');
                    setTplDesc('');
                  }
                }}
              >
                ذخیره الگو
              </OceanButton>
            </div>
          </div>
        </OceanPanel>

        {/* Custom Fields */}
        <OceanPanel title="فیلدهای سفارشی (Custom Fields)">
          <div className="space-y-2.5">
            {pm.customFields.map((cf) => (
              <div key={cf.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-2)] flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[var(--ocean-ink)]">{cf.label} (<span className="font-mono">{cf.key}</span>)</span>
                <OceanStatusBadge tone="neutral" label={cf.entityTarget === 'project' ? 'پروژه' : 'وظیفه'} />
              </div>
            ))}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
              <OceanSelect value={cfTarget} onChange={(e) => setCfTarget(e.target.value as 'project' | 'task')}>
                <option value="project">پروژه</option>
                <option value="task">وظیفه</option>
              </OceanSelect>
              <OceanInput value={cfKey} onChange={(e) => setCfKey(e.target.value)} placeholder="کلید لاتین" />
              <OceanInput value={cfLabel} onChange={(e) => setCfLabel(e.target.value)} placeholder="برچسب فارسی" />
              <OceanButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (pm.addCustomField({ entityTarget: cfTarget, key: cfKey, label: cfLabel, fieldType: 'text' }).ok) {
                    setCfKey('');
                    setCfLabel('');
                  }
                }}
              >
                افزودن فیلد
              </OceanButton>
            </div>
          </div>
        </OceanPanel>

        {/* Schema v10 Non-Destructive Migration & Backup */}
        <OceanPanel title="مخزن مشترک یکپارچه (Schema v10) و پشتیبان‌گیری">
          <div className="space-y-3 text-[12.5px]">
            <div className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-1">
              <p className="font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
                <Database className="w-4 h-4 text-[#2563EB]" />
                نسخه فعال مخزن localStorage: v{toPersianDigits(pm.schemaVersion)}
              </p>
              {pm.migrationReport && (
                <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                  مراجع مالی حفظ‌شده: {toPersianDigits(pm.migrationReport.preservedFinanceProjectRefs)} · تایم‌شیت‌های HRM حفظ‌شده: {toPersianDigits(pm.migrationReport.preservedHrmTimesheets)}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <OceanButton size="sm" variant="primary" icon={<RefreshCw className="w-3.5 h-3.5" />} onClick={pm.runNonDestructiveV10Sync}>
                همگام‌سازی غیرمخرب با مالی و HRM
              </OceanButton>
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={() => setBackupPreview(pm.exportProjectsBackup())}
              >
                تهیه خروجی پشتیبان JSON
              </OceanButton>
            </div>
            {backupPreview && (
              <pre dir="ltr" className="max-h-36 overflow-auto p-2.5 rounded-xl bg-slate-900 text-emerald-300 text-[10.5px] font-mono">
                {backupPreview.slice(0, 1200)}
              </pre>
            )}
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};
