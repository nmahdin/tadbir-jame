/* ==================== TADBIR Comprehensive — Portfolio, Directory, Planning & Resources Specialist Pages ==================== */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  FolderPlus,
  Layers,
  Lock,
  Plus,
  Sparkles,
  Users,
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
import { OceanEmptyState } from '../../../shared/ocean-ui/OceanOverlays';
import { OceanFilterBar } from '../../../shared/ocean-ui/OceanFilterBar';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { ProjectsNavigationBar } from '../components/ProjectsNavigationBar';
import { ProjectGanttAndCpmView } from '../components/ProjectGanttAndCpmView';
import {
  MILESTONE_STATUS_LABELS,
  PROGRESS_RULE_LABELS,
  PROJECT_CLASSIFICATION_LABELS,
  PROJECT_HEALTH_LABELS,
  PROJECT_PRIORITY_LABELS,
  PROJECT_STATUS_LABELS,
  PROJECT_VISIBILITY_LABELS,
  type PmDependencyType,
  type ProjectClassification,
  type ProjectPriority,
  type ProjectProgressRule,
  type ProjectVisibility,
} from '../types';
import { useProjects } from '../useProjects';

function formatToman(n: number): string {
  return `${toPersianDigits(Math.round(n).toLocaleString('en-US'))} تومان`;
}

/* ==================== 1. Portfolio Executive Overview (/projects) ==================== */

export const ProjectsPortfolioOverviewPage: React.FC = () => {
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
        eyebrow={`پورتفولیو مدیریت پروژه · ${pm.activeWorkspace.name}`}
        title="داشبورد تخصصی پورتفولیو و پروژه‌ها"
        subtitle="پایش یکپارچه سلامت پروژه‌ها، مسیر بحرانی، بار کاری منابع، تعهدات مالی و درخواست‌های تغییر بر اساس داده‌های واقعی مخزن."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/projects/list">
              <OceanButton size="sm" variant="primary" icon={<Plus className="w-3.5 h-3.5" />}>
                پروژه جدید / ایجاد از الگو
              </OceanButton>
            </Link>
            <Link to="/tasks">
              <OceanButton size="sm" variant="secondary">
                کارتابل جامع وظایف
              </OceanButton>
            </Link>
          </div>
        }
      />

      {/* Executive KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">پروژه‌های فعال / کل</p>
          <p className="text-[20px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
            {toPersianDigits(a.activeProjects)} / {toPersianDigits(a.totalProjects)}
          </p>
          <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
            {toPersianDigits(a.atRiskProjects)} پروژه در معرض ریسک
          </p>
        </OceanPanel>
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">میانگین پیشرفت پورتفولیو</p>
          <p className="text-[20px] font-bold text-[#2563EB] dark:text-blue-400 tabular-nums mt-0.5">
            {toPersianDigits(a.averageProgressPercent)}٪
          </p>
          <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
            تحقق مایلستون‌ها: {toPersianDigits(a.milestoneCompletionRate)}٪
          </p>
        </OceanPanel>
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">وظایف تأخیردار / منابع متراکم</p>
          <p className="text-[20px] font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
            {toPersianDigits(a.overdueTasksCount)} وظیفه · {toPersianDigits(a.overallocatedResourcesCount)} نفر
          </p>
          <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
            {toPersianDigits(a.openBlockersCount)} مانع باز · {toPersianDigits(a.pendingChangeRequestsCount)} تغییر منتظر تأیید
          </p>
        </OceanPanel>
        <OceanPanel className="py-3.5 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">بودجه مصوب کل پورتفولیو</p>
          <p className="text-[16px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
            {formatToman(a.totalApprovedBudgetToman)}
          </p>
          <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
            تعهد: {formatToman(a.totalCommitmentsToman)} · واقعی: {formatToman(a.totalActualExpensesToman)}
          </p>
        </OceanPanel>
      </div>

      {/* Active Portfolios & Projects Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <OceanPanel
          className="xl:col-span-2"
          title="پروژه‌های فضای کاری و شاخص‌های کلیدی"
          subtitle="کلیک روی هر پروژه، محیط کامل ۳۶۰ درجه آن (گانت، CPM، مالی، ریسک، Baseline و همکاری) را باز می‌کند."
        >
          <div className="space-y-3">
            {pm.projects.map((p) => {
              const prog = pm.projectProgressMap.get(p.id) ?? 0;
              const sched = pm.projectScheduleMap.get(p.id);
              const fin = pm.projectFinancialsMap.get(p.id);
              const canView = pm.checkProjectPermission(p, 'view_project');

              return (
                <div
                  key={p.id}
                  className="p-4 rounded-2xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#2563EB]">{p.code}</span>
                        <Link
                          to={`/projects/${p.id}`}
                          className="text-[14.5px] font-bold text-[var(--ocean-ink)] hover:text-[#2563EB] transition-colors"
                        >
                          {p.name}
                        </Link>
                        {!canView && (
                          <OceanStatusBadge tone="warning" label="دسترسی محدود" />
                        )}
                      </div>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                        مالک: {p.ownerName} · {PROJECT_CLASSIFICATION_LABELS[p.classification]} · بازه: <span className="font-mono" dir="ltr">{p.plannedStartDate} → {p.plannedEndDate}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <OceanStatusBadge
                        tone={p.health === 'on_track' || p.health === 'completed' ? 'success' : p.health === 'critical' ? 'danger' : 'warning'}
                        label={PROJECT_HEALTH_LABELS[p.health]}
                      />
                      <OceanStatusBadge tone="neutral" label={PROJECT_STATUS_LABELS[p.status]} />
                      <Link to={`/projects/${p.id}`}>
                        <OceanButton size="xs" variant="primary" icon={<ArrowLeft className="w-3 h-3" />}>
                          ورود به پروژه
                        </OceanButton>
                      </Link>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="text-[var(--ocean-ink-secondary)]">پیشرفت ({PROGRESS_RULE_LABELS[p.progressRule]})</span>
                      <span className="font-bold text-[var(--ocean-ink)] tabular-nums">{toPersianDigits(prog)}٪</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${Math.max(3, prog)}%` }} />
                    </div>
                  </div>

                  {/* Mini KPI Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11.5px]">
                    <div className="p-2 rounded-lg bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]">
                      <span className="text-[var(--ocean-ink-muted)] block">مسیر بحرانی</span>
                      <span className="font-bold text-rose-600">{toPersianDigits(sched?.criticalTaskIds.length ?? 0)} وظیفه</span>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]">
                      <span className="text-[var(--ocean-ink-muted)] block">بودجه مصوب</span>
                      <span className="font-bold text-[var(--ocean-ink)]">{formatToman(fin?.approvedBudgetToman ?? p.plannedBudgetToman)}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]">
                      <span className="text-[var(--ocean-ink-muted)] block">تعهدات تدارکات</span>
                      <span className="font-bold text-amber-600">{formatToman(fin?.procurementCommitmentsToman ?? 0)}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]">
                      <span className="text-[var(--ocean-ink-muted)] block">هزینه واقعی</span>
                      <span className="font-bold text-rose-600">{formatToman(fin?.actualExpensesToman ?? 0)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        {/* Right Rail: Portfolios + Workload Alerts + Recent Activity */}
        <div className="space-y-4">
          <OceanPanel title="پورتفولیوهای فعال" subtitle="دسته‌بندی راهبردی پروژه‌ها">
            <div className="space-y-2.5">
              {pm.portfolios.map((pf) => {
                const count = pm.projects.filter((p) => p.portfolioId === pf.id).length;
                return (
                  <div key={pf.id} className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[13px] text-[var(--ocean-ink)]">{pf.name}</span>
                      <OceanStatusBadge tone="info" label={`${toPersianDigits(count)} پروژه`} />
                    </div>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                      محور راهبردی: {pf.strategicTheme} · بودجه هدف: {formatToman(pf.targetBudgetToman)}
                    </p>
                  </div>
                );
              })}
            </div>
          </OceanPanel>

          <OceanPanel title="هشدارهای بار کاری و منابع متراکم">
            <div className="space-y-2">
              {pm.workloadMatrix.filter((w) => w.isOverallocated).length === 0 ? (
                <p className="text-[12px] text-emerald-700 dark:text-emerald-400">
                  در حال حاضر هیچ منبعی دچار انباشت بیش از ظرفیت نیست.
                </p>
              ) : (
                pm.workloadMatrix
                  .filter((w) => w.isOverallocated)
                  .map((w) => (
                    <div key={w.resourceKey} className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-[12px] space-y-1">
                      <div className="flex items-center justify-between font-bold text-rose-800 dark:text-rose-200">
                        <span>{w.displayName}</span>
                        <span>{toPersianDigits(w.utilizationPercent)}٪ ظرفیت</span>
                      </div>
                      <p className="text-[11.5px] text-rose-700 dark:text-rose-300">
                        تخصیص: {toPersianDigits(w.assignedPlannedHours)} ساعت از ظرفیت {toPersianDigits(w.weeklyCapacityHours)} ساعت هفتگی
                      </p>
                    </div>
                  ))
              )}
              <Link to="/projects/resources" className="inline-block pt-1 text-[12px] font-semibold text-[#2563EB] hover:underline">
                مشاهده ماتریس کامل منابع و تداخل‌ها ←
              </Link>
            </div>
          </OceanPanel>
        </div>
      </div>
    </PageSurface>
  );
};

/* ==================== 2. Projects Directory & Create-from-Template Studio (/projects/list) ==================== */

export const ProjectsDirectoryPage: React.FC = () => {
  const pm = useProjects();
  const navigate = useNavigate();

  // Directory filters
  const [dirSearch, setDirSearch] = useState('');
  const [dirStatusFilter, setDirStatusFilter] = useState('all');
  const [dirHealthFilter, setDirHealthFilter] = useState('all');

  const filteredProjects = pm.projects.filter((p) => {
    if (dirStatusFilter !== 'all' && p.status !== dirStatusFilter) return false;
    if (dirHealthFilter !== 'all' && p.health !== dirHealthFilter) return false;
    const q = dirSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.code.toLowerCase().includes(q) ||
      p.ownerName.toLowerCase().includes(q)
    );
  });

  // Template studio state
  const [tplId, setTplId] = useState(pm.templates[0]?.id ?? '');
  const [tplProjName, setTplProjName] = useState('');
  const [tplPortfolioId, setTplPortfolioId] = useState(pm.portfolios[0]?.id ?? '');
  const [tplStartDate, setTplStartDate] = useState(pm.referenceTodayIso);

  // Custom project state
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projClass, setProjClass] = useState<ProjectClassification>('client_delivery');
  const [projPrio, setProjPrio] = useState<ProjectPriority>('high');
  const [projVis, setProjVis] = useState<ProjectVisibility>('workspace_members');
  const [projRule, setProjRule] = useState<ProjectProgressRule>('task_completion_weighted');
  const [projStart, setProjStart] = useState(pm.referenceTodayIso);
  const [projEnd, setProjEnd] = useState('2027-01-15');
  const [projBudget, setProjBudget] = useState('40000000');
  const [projHours, setProjHours] = useState('100');

  // New portfolio state
  const [pfName, setPfName] = useState('');
  const [pfTheme, setPfTheme] = useState('');

  // Project dependency state
  const [depPred, setDepPred] = useState(pm.projects[0]?.id ?? '');
  const [depSucc, setDepSucc] = useState(pm.projects[1]?.id ?? '');
  const [depType, setDepType] = useState<PmDependencyType>('FS');

  const handleInstantiateTemplate = () => {
    const res = pm.createProjectFromTemplate({
      templateId: tplId,
      name: tplProjName,
      portfolioId: tplPortfolioId || null,
      startDate: tplStartDate,
      ownerEmployeeId: pm.wsEmployees[0]?.id ?? null,
    });
    if (res.ok && res.id) {
      setTplProjName('');
      navigate(`/projects/${res.id}`);
    }
  };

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
        eyebrow="فهرست پروژه‌ها، پورتفولیوها و استودیو ایجاد از الگو"
        title="مدیریت پروژه‌ها و الگوهای استاندارد"
        subtitle="ایجاد پروژه جدید با ساختار کامل فازها، مایلستون‌ها، تحویل‌شدنی‌ها، وظایف وابسته و ریسک‌های پیش‌فرض از الگوهای آماده."
        actions={
          <OceanButton
            size="sm"
            variant="secondary"
            icon={<FolderPlus className="w-3.5 h-3.5" />}
            onClick={() => setShowCustomForm((v) => !v)}
          >
            {showCustomForm ? 'بستن فرم پروژه سفارشی' : 'ایجاد پروژه سفارشی'}
          </OceanButton>
        }
      />

      {/* Quick Create from Reusable Template Studio */}
      <OceanPanel
        title="ایجاد سریع پروژه از الگوی استاندارد"
        subtitle="فازها، مایلستون‌ها، تحویل‌شدنی‌های الزامی، زنجیره وابستگی وظایف و ریسک‌های پایه به‌صورت خودکار ساخته می‌شوند."
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <OceanField label="انتخاب الگوی پروژه" required>
            <OceanSelect value={tplId} onChange={(e) => setTplId(e.target.value)}>
              {pm.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({toPersianDigits(t.phases.length)} فاز)
                </option>
              ))}
            </OceanSelect>
          </OceanField>
          <OceanField label="نام پروژه جدید" required>
            <OceanInput
              value={tplProjName}
              onChange={(e) => setTplProjName(e.target.value)}
              placeholder="مثلاً: استقرار سامانه مشتریان زمستان ۱۴۰۵"
            />
          </OceanField>
          <OceanField label="پورتفولیو و تاریخ شروع">
            <div className="grid grid-cols-2 gap-1.5">
              <OceanSelect value={tplPortfolioId} onChange={(e) => setTplPortfolioId(e.target.value)}>
                <option value="">بدون پورتفولیو</option>
                {pm.portfolios.map((pf) => (
                  <option key={pf.id} value={pf.id}>{pf.code}</option>
                ))}
              </OceanSelect>
              <OceanInput type="date" value={tplStartDate} onChange={(e) => setTplStartDate(e.target.value)} />
            </div>
          </OceanField>
          <OceanButton
            variant="primary"
            icon={<Sparkles className="w-4 h-4" />}
            onClick={handleInstantiateTemplate}
            className="h-10"
          >
            ساخت پروژه از الگو و ورود
          </OceanButton>
        </div>
      </OceanPanel>

      {/* Custom Blank Project Form */}
      {showCustomForm && (
        <OceanPanel title="فرم تعریف پروژه سفارشی جدید">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <OceanField label="عنوان پروژه" required>
              <OceanInput value={projName} onChange={(e) => setProjName(e.target.value)} placeholder="عنوان پروژه..." />
            </OceanField>
            <OceanField label="طبقه‌بندی پروژه">
              <OceanSelect value={projClass} onChange={(e) => setProjClass(e.target.value as ProjectClassification)}>
                {(Object.keys(PROJECT_CLASSIFICATION_LABELS) as ProjectClassification[]).map((k) => (
                  <option key={k} value={k}>{PROJECT_CLASSIFICATION_LABELS[k]}</option>
                ))}
              </OceanSelect>
            </OceanField>
            <OceanField label="اولویت">
              <OceanSelect value={projPrio} onChange={(e) => setProjPrio(e.target.value as ProjectPriority)}>
                {(Object.keys(PROJECT_PRIORITY_LABELS) as ProjectPriority[]).map((k) => (
                  <option key={k} value={k}>{PROJECT_PRIORITY_LABELS[k]}</option>
                ))}
              </OceanSelect>
            </OceanField>
            <OceanField label="سطح دسترسی">
              <OceanSelect value={projVis} onChange={(e) => setProjVis(e.target.value as ProjectVisibility)}>
                {(Object.keys(PROJECT_VISIBILITY_LABELS) as ProjectVisibility[]).map((k) => (
                  <option key={k} value={k}>{PROJECT_VISIBILITY_LABELS[k]}</option>
                ))}
              </OceanSelect>
            </OceanField>
            <OceanField label="قاعده محاسبه پیشرفت">
              <OceanSelect value={projRule} onChange={(e) => setProjRule(e.target.value as ProjectProgressRule)}>
                {(Object.keys(PROGRESS_RULE_LABELS) as ProjectProgressRule[]).map((k) => (
                  <option key={k} value={k}>{PROGRESS_RULE_LABELS[k]}</option>
                ))}
              </OceanSelect>
            </OceanField>
            <OceanField label="توضیح مختصر">
              <OceanInput value={projDesc} onChange={(e) => setProjDesc(e.target.value)} placeholder="اهداف و محدوده..." />
            </OceanField>
            <OceanField label="تاریخ شروع">
              <OceanInput type="date" value={projStart} onChange={(e) => setProjStart(e.target.value)} />
            </OceanField>
            <OceanField label="تاریخ پایان برنامه‌ریزی‌شده">
              <OceanInput type="date" value={projEnd} onChange={(e) => setProjEnd(e.target.value)} />
            </OceanField>
            <div className="grid grid-cols-2 gap-2">
              <OceanField label="بودجه (تومان)">
                <OceanInput type="number" value={projBudget} onChange={(e) => setProjBudget(e.target.value)} />
              </OceanField>
              <OceanField label="ساعت برنامه">
                <OceanInput type="number" value={projHours} onChange={(e) => setProjHours(e.target.value)} />
              </OceanField>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <OceanButton size="sm" variant="secondary" onClick={() => setShowCustomForm(false)}>انصراف</OceanButton>
            <OceanButton
              size="sm"
              variant="primary"
              onClick={() => {
                const res = pm.createProject({
                  name: projName,
                  description: projDesc,
                  portfolioId: pm.portfolios[0]?.id ?? null,
                  classification: projClass,
                  priority: projPrio,
                  visibility: projVis,
                  plannedStartDate: projStart,
                  plannedEndDate: projEnd,
                  plannedBudgetToman: Number(projBudget) || 0,
                  plannedEffortHours: Number(projHours) || 60,
                  progressRule: projRule,
                  ownerEmployeeId: pm.wsEmployees[0]?.id ?? null,
                });
                if (res.ok && res.id) {
                  setProjName('');
                  setShowCustomForm(false);
                  navigate(`/projects/${res.id}`);
                }
              }}
            >
              ذخیره و ورود به پروژه
            </OceanButton>
          </div>
        </OceanPanel>
      )}

      {/* Projects Table */}
      <OceanPanel
        title={`فهرست کل پروژه‌های فضای کاری (${toPersianDigits(filteredProjects.length)})`}
        className="space-y-4"
      >
        <OceanFilterBar
          searchValue={dirSearch}
          onSearchChange={setDirSearch}
          searchPlaceholder="جستجو بر اساس نام پروژه، کد یا نام مالک..."
          activeFilterCount={
            (dirStatusFilter !== 'all' ? 1 : 0) + (dirHealthFilter !== 'all' ? 1 : 0)
          }
          onResetFilters={() => {
            setDirSearch('');
            setDirStatusFilter('all');
            setDirHealthFilter('all');
          }}
          filterColumns={2}
        >
          <OceanField label="وضعیت پروژه" htmlFor="prj-dir-status">
            <OceanSelect
              id="prj-dir-status"
              value={dirStatusFilter}
              onChange={(e) => setDirStatusFilter(e.target.value)}
            >
              <option value="all">همه وضعیت‌ها</option>
              {(Object.keys(PROJECT_STATUS_LABELS) as Array<keyof typeof PROJECT_STATUS_LABELS>).map((k) => (
                <option key={k} value={k}>
                  {PROJECT_STATUS_LABELS[k]}
                </option>
              ))}
            </OceanSelect>
          </OceanField>
          <OceanField label="وضعیت سلامت" htmlFor="prj-dir-health">
            <OceanSelect
              id="prj-dir-health"
              value={dirHealthFilter}
              onChange={(e) => setDirHealthFilter(e.target.value)}
            >
              <option value="all">همه وضعیت‌های سلامت</option>
              {(Object.keys(PROJECT_HEALTH_LABELS) as Array<keyof typeof PROJECT_HEALTH_LABELS>).map((k) => (
                <option key={k} value={k}>
                  {PROJECT_HEALTH_LABELS[k]}
                </option>
              ))}
            </OceanSelect>
          </OceanField>
        </OceanFilterBar>

        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--ocean-border-subtle)] text-right text-[var(--ocean-ink-muted)]">
                <th className="py-2 px-2">کد و نام پروژه</th>
                <th className="py-2 px-2">وضعیت / سلامت</th>
                <th className="py-2 px-2">پیشرفت</th>
                <th className="py-2 px-2">بازه زمان‌بندی</th>
                <th className="py-2 px-2">بودجه مصوب</th>
                <th className="py-2 px-2">دسترسی</th>
                <th className="py-2 px-2">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
              {filteredProjects.map((p) => {
                const prog = pm.projectProgressMap.get(p.id) ?? 0;
                const canView = pm.checkProjectPermission(p, 'view_project');
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 px-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-[#2563EB]">{p.code}</span>
                        <Link to={`/projects/${p.id}`} className="font-bold text-[var(--ocean-ink)] hover:text-[#2563EB]">
                          {p.name}
                        </Link>
                      </div>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">مالک: {p.ownerName}</p>
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="flex flex-wrap gap-1">
                        <OceanStatusBadge tone="neutral" label={PROJECT_STATUS_LABELS[p.status]} />
                        <OceanStatusBadge
                          tone={p.health === 'on_track' || p.health === 'completed' ? 'success' : 'warning'}
                          label={PROJECT_HEALTH_LABELS[p.health]}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-2 font-bold tabular-nums">{toPersianDigits(prog)}٪</td>
                    <td className="py-2.5 px-2 font-mono text-[11.5px]" dir="ltr">
                      {p.plannedStartDate} → {p.plannedEndDate}
                    </td>
                    <td className="py-2.5 px-2 tabular-nums">{formatToman(p.plannedBudgetToman)}</td>
                    <td className="py-2.5 px-2">
                      {canView ? (
                        <OceanStatusBadge tone="info" label={PROJECT_VISIBILITY_LABELS[p.visibility]} />
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-600 font-semibold text-[11.5px]">
                          <Lock className="w-3.5 h-3.5" />
                          محدود
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2">
                      <Link to={`/projects/${p.id}`}>
                        <OceanButton size="xs" variant="secondary">
                          مدیریت ۳۶۰°
                        </OceanButton>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </OceanPanel>

      {/* Portfolio Creation & Cross-Project Dependencies */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <OceanPanel title="ایجاد پورتفولیو جدید">
          <div className="flex flex-wrap gap-2">
            <OceanInput value={pfName} onChange={(e) => setPfName(e.target.value)} placeholder="نام پورتفولیو..." className="flex-1" />
            <OceanInput value={pfTheme} onChange={(e) => setPfTheme(e.target.value)} placeholder="محور راهبردی..." className="flex-1" />
            <OceanButton
              size="sm"
              variant="primary"
              onClick={() => {
                if (pm.createPortfolio({ name: pfName, description: '', strategicTheme: pfTheme, targetBudgetToman: 50_000_000 }).ok) {
                  setPfName('');
                  setPfTheme('');
                }
              }}
            >
              ثبت پورتفولیو
            </OceanButton>
          </div>
        </OceanPanel>

        <OceanPanel title="وابستگی‌های میان‌پروژه‌ای (ضد حلقه)">
          <div className="space-y-2.5">
            {pm.projects.length >= 2 && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <OceanSelect value={depPred} onChange={(e) => setDepPred(e.target.value)}>
                  {pm.projects.map((p) => <option key={p.id} value={p.id}>{p.code}</option>)}
                </OceanSelect>
                <OceanSelect value={depSucc} onChange={(e) => setDepSucc(e.target.value)}>
                  {pm.projects.map((p) => <option key={p.id} value={p.id}>{p.code}</option>)}
                </OceanSelect>
                <OceanSelect value={depType} onChange={(e) => setDepType(e.target.value as PmDependencyType)}>
                  <option value="FS">FS</option>
                  <option value="SS">SS</option>
                  <option value="FF">FF</option>
                </OceanSelect>
                <OceanButton size="sm" variant="secondary" onClick={() => pm.addProjectDependency(depPred, depSucc, depType, 0, 'وابستگی بین‌پروژه‌ای')}>
                  اتصال
                </OceanButton>
              </div>
            )}
            {pm.projectDependencies.map((d) => {
              const p1 = pm.projects.find((p) => p.id === d.predecessorProjectId);
              const p2 = pm.projects.find((p) => p.id === d.successorProjectId);
              return (
                <div key={d.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-2)] text-[12px] flex items-center justify-between">
                  <span className="font-semibold">{p1?.code} → {p2?.code} ({d.dependencyType})</span>
                  <span className="text-[var(--ocean-ink-muted)]">{d.notes}</span>
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};

/* ==================== 3. Cross-Project Planning, Gantt & CPM Hub (/projects/planning) ==================== */

export const ProjectsPlanningHubPage: React.FC = () => {
  const pm = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState(pm.projects[0]?.id ?? '');
  const selectedProject = pm.projects.find((p) => p.id === selectedProjectId) ?? pm.projects[0] ?? null;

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
        eyebrow="موتور زمان‌بندی، نمودار گانت و تحلیل مسیر بحرانی"
        title="مرکز برنامه‌ریزی و زمان‌بندی پروژه‌ها"
        subtitle="انتخاب هر پروژه برای بررسی گراف وابستگی‌ها، مسیر بحرانی (CPM)، شناوری وظایف و مقایسه با خط مبنای مصوب."
        actions={
          pm.projects.length > 0 ? (
            <div className="w-72">
              <OceanSelect value={selectedProject?.id ?? ''} onChange={(e) => setSelectedProjectId(e.target.value)}>
                {pm.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                ))}
              </OceanSelect>
            </div>
          ) : undefined
        }
      />

      {selectedProject ? (
        <ProjectGanttAndCpmView
          project={selectedProject}
          tasks={pm.tasks.filter((t) => t.projectId === selectedProject.id)}
          milestones={pm.milestones.filter((m) => m.projectId === selectedProject.id)}
          dependencies={pm.taskDependencies.filter((d) => d.projectId === selectedProject.id)}
          baselines={pm.baselines.filter((b) => b.projectId === selectedProject.id)}
          schedule={pm.projectScheduleMap.get(selectedProject.id)!}
          canEdit={pm.checkProjectPermission(selectedProject, 'manage_tasks')}
          onAddDependency={pm.addTaskDependency}
          onRemoveDependency={pm.removeTaskDependency}
        />
      ) : (
        <OceanEmptyState title="پروژه‌ای برای برنامه‌ریزی وجود ندارد" description="ابتدا یک پروژه جدید ایجاد کنید." />
      )}

      {/* Cross-Project Milestones Watchlist */}
      <OceanPanel title="نقشه مایلستون‌های کل فضای کاری">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {pm.milestones.map((m) => {
            const proj = pm.projects.find((p) => p.id === m.projectId);
            return (
              <div key={m.id} className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[#2563EB] font-bold">{proj?.code}</span>
                  <OceanStatusBadge
                    tone={m.status === 'achieved' ? 'success' : m.status === 'at_risk' ? 'danger' : 'info'}
                    label={MILESTONE_STATUS_LABELS[m.status]}
                  />
                </div>
                <p className="text-[13px] font-bold text-[var(--ocean-ink)]">{m.title}</p>
                <p className="text-[11.5px] text-[var(--ocean-ink-muted)] font-mono" dir="ltr">
                  موعد: {m.targetDate}
                </p>
              </div>
            );
          })}
        </div>
      </OceanPanel>
    </PageSurface>
  );
};

/* ==================== 4. Resource Capacity, Workload & Conflict Matrix (/projects/resources) ==================== */

export const ProjectsResourcesPage: React.FC = () => {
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
        eyebrow="مدیریت منابع، ظرفیت هفتگی و تشخیص تداخل بار کاری"
        title="ماتریس بار کاری و ظرفیت منابع انسانی"
        subtitle="مقایسه ساعات برنامه‌ریزی‌شده وظایف فعال هر عضو با ظرفیت هفتگی او، همراه با تشخیص خودکار انباشت بیش از ظرفیت (Overallocation) و هم‌پوشانی زمانی."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <OceanPanel className="py-3 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">تعداد منابع فعال در پروژه‌ها</p>
          <p className="text-[19px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
            {toPersianDigits(pm.workloadMatrix.length)} نفر
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">منابع دارای انباشت (&gt;{toPersianDigits(pm.settings.overallocationThresholdPercent)}٪)</p>
          <p className="text-[19px] font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
            {toPersianDigits(pm.workloadMatrix.filter((w) => w.isOverallocated).length)} نفر
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-4">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">کل ساعات ثبت‌شده واقعی (بدون تکرار با HRM)</p>
          <p className="text-[19px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
            {toPersianDigits(pm.portfolioAnalytics.totalActualEffortHours)} ساعت
          </p>
        </OceanPanel>
      </div>

      <OceanPanel title="نقشه حرارتی بار کاری و تداخل منابع (Workload Heatmap)">
        <div className="space-y-3">
          {pm.workloadMatrix.map((w) => (
            <div
              key={w.resourceKey}
              className={`p-4 rounded-2xl border space-y-2.5 ${
                w.isOverallocated
                  ? 'border-rose-300 bg-rose-50/50 dark:border-rose-800/70 dark:bg-rose-950/20'
                  : 'border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-2)]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#2563EB]" />
                    <span className="text-[14px] font-bold text-[var(--ocean-ink)]">{w.displayName}</span>
                    <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">({w.roles.join(' · ')})</span>
                  </div>
                  <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                    {toPersianDigits(w.projectCount)} پروژه · {toPersianDigits(w.activeTasksCount)} وظیفه فعال · ظرفیت هفتگی: {toPersianDigits(w.weeklyCapacityHours)} ساعت
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <OceanStatusBadge
                    tone={w.isOverallocated ? 'danger' : w.utilizationPercent > 80 ? 'warning' : 'success'}
                    label={`نرخ اشغال: ${toPersianDigits(w.utilizationPercent)}٪`}
                  />
                  {w.isOverallocated && <OceanStatusBadge tone="danger" label="هشدار تراکم بیش از ظرفیت" />}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[12px]">
                <div className="p-2 rounded-lg bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]">
                  بار برنامه‌ریزی‌شده: <span className="font-bold">{toPersianDigits(w.assignedPlannedHours)} ساعت</span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]">
                  کارکرد واقعی ثبت‌شده: <span className="font-bold">{toPersianDigits(w.actualLoggedHours)} ساعت</span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]">
                  تعداد تداخل زمانی وظایف: <span className="font-bold text-rose-600">{toPersianDigits(w.overlappingConflictCount)} مورد</span>
                </div>
              </div>

              <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    w.isOverallocated ? 'bg-rose-500' : w.utilizationPercent > 80 ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(4, w.utilizationPercent))}%` }}
                />
              </div>

              {w.conflictDescriptions.length > 0 && (
                <div className="text-[11.5px] text-rose-700 dark:text-rose-300 space-y-0.5">
                  {w.conflictDescriptions.map((c, idx) => (
                    <p key={idx} className="flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{c}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </OceanPanel>
    </PageSurface>
  );
};
