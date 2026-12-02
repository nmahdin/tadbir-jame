import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Layers,
  MapPin,
  Plus,
  Settings2,
  Users,
  Wallet,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { toPersianDigits } from '../../core/logic/platformRules';
import {
  buildDefaultProgramModules,
  computeProgramKpis,
  getProgramStatusPresentation,
  type IntegratedProgram,
  type ProgramLifecycleStatus,
  type ProgramSectionKey,
} from './programHubModel';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog, OceanEmptyState } from '../../shared/ocean-ui/OceanOverlays';
import { OceanFilterBar } from '../../shared/ocean-ui/OceanFilterBar';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Checkbox } from '../../components/ui/Checkbox';

function formatToman(amount: number): string {
  return `${toPersianDigits(amount.toLocaleString('en-US'))} تومان`;
}

export const ProgramHubDirectoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeWorkspace, integratedPrograms, createIntegratedProgram } = useTadbir();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProgramLifecycleStatus>('all');
  const [createOpen, setCreateOpen] = useState(false);

  // Create form state
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState('همایش و رویداد حضوری');
  const [location, setLocation] = useState('');
  const [startDateJalali, setStartDateJalali] = useState('۱۴۰۵/۱۱/۲۰');
  const [endDateJalali, setEndDateJalali] = useState('۱۴۰۵/۱۱/۲۰');
  const [budgetInput, setBudgetInput] = useState('45000000');
  const [enabledSections, setEnabledSections] = useState<
    Exclude<ProgramSectionKey, 'overview' | 'modules'>[]
  >(['form', 'audience', 'tasks', 'finance', 'procurement', 'content', 'survey']);
  const [formError, setFormError] = useState<string | null>(null);

  const defaultModuleCatalog = useMemo(() => buildDefaultProgramModules(), []);

  const scopedPrograms = useMemo(() => {
    const byWs = integratedPrograms.filter((p) => p.workspaceId === activeWorkspace.id);
    return byWs.length > 0 ? byWs : integratedPrograms;
  }, [integratedPrograms, activeWorkspace.id]);

  const filteredPrograms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedPrograms.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q)
      );
    });
  }, [scopedPrograms, search, statusFilter]);

  const aggregateStats = useMemo(() => {
    let totalRegistrants = 0;
    let totalBudget = 0;
    let totalTasks = 0;
    let doneTasks = 0;
    for (const p of scopedPrograms) {
      const kpi = computeProgramKpis(p);
      totalRegistrants += kpi.totalRegistrants;
      totalBudget += p.budgetToman;
      totalTasks += kpi.tasksTotal;
      doneTasks += kpi.tasksDone;
    }
    return {
      activeCount: scopedPrograms.filter((p) => p.status !== 'completed').length,
      totalRegistrants,
      totalBudget,
      tasksPercent: totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0,
    };
  }, [scopedPrograms]);

  const toggleSectionSelection = (key: Exclude<ProgramSectionKey, 'overview' | 'modules'>) => {
    setEnabledSections((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleCreateProgram = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('عنوان برنامه یا رویداد الزامی است.');
      return;
    }
    const parsedBudget = Math.max(0, Number(budgetInput.replace(/[^0-9]/g, '')) || 0);
    const created = createIntegratedProgram({
      title: title.trim(),
      subtitle:
        subtitle.trim() || 'میز یکپارچه مدیریت فرم ثبت‌نام، مخاطبان، کارها، مالی و تدارکات برنامه.',
      category: category.trim() || 'برنامه اجرایی',
      location: location.trim() || 'تهران / آنلاین',
      startDateJalali,
      endDateJalali,
      budgetToman: parsedBudget,
      enabledSections,
    });
    setCreateOpen(false);
    setTitle('');
    setSubtitle('');
    setLocation('');
    setFormError(null);
    if (created.createdId) {
      navigate(`/programs/${created.createdId}`);
    }
  };

  const renderProgramCard = (program: IntegratedProgram) => {
    const kpi = computeProgramKpis(program);
    const statusMeta = getProgramStatusPresentation(program.status);
    const activeModules = program.modules.filter((m) => m.enabled);

    return (
      <article
        key={program.id}
        className="rounded-[20px] bg-white dark:bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] shadow-[var(--tadbir-shadow-card)] p-5 flex flex-col justify-between gap-4 transition-all hover:border-[var(--tadbir-primary-border)]"
      >
        <div className="space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-[8px] bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] text-[11px] font-medium text-[var(--tadbir-text-secondary)]">
                  {program.category}
                </span>
                <OceanStatusBadge tone={statusMeta.tone} label={statusMeta.label} />
              </div>
              <h2 className="text-[16px] font-bold text-[var(--tadbir-text-primary)] leading-snug pt-0.5">
                {program.title}
              </h2>
              <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] line-clamp-2 leading-relaxed">
                {program.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-[var(--tadbir-text-muted)]">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
              <span>
                {program.startDateJalali}
                {program.endDateJalali && program.endDateJalali !== program.startDateJalali
                  ? ` تا ${program.endDateJalali}`
                  : ''}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
              <span className="truncate max-w-[260px]">{program.location}</span>
            </span>
          </div>

          {/* Mini Live Progress Strip */}
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)]/75 border border-[var(--tadbir-border-subtle)] p-2.5 space-y-1">
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">مخاطبان / ظرفیت</p>
              <p className="text-[13px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
                {toPersianDigits(kpi.totalRegistrants)} از{' '}
                {toPersianDigits(program.registrationForm.capacity)}
              </p>
              <div className="h-1.5 rounded-full bg-[var(--tadbir-border)]/70 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#2563EB]"
                  style={{ width: `${kpi.capacityPercent}%` }}
                />
              </div>
            </div>

            <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)]/75 border border-[var(--tadbir-border-subtle)] p-2.5 space-y-1">
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">پیشرفت کارها</p>
              <p className="text-[13px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
                {toPersianDigits(kpi.tasksDone)} از {toPersianDigits(kpi.tasksTotal)} (
                {toPersianDigits(kpi.tasksProgressPercent)}٪)
              </p>
              <div className="h-1.5 rounded-full bg-[var(--tadbir-border)]/70 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${kpi.tasksProgressPercent}%` }}
                />
              </div>
            </div>

            <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)]/75 border border-[var(--tadbir-border-subtle)] p-2.5 space-y-1">
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">مصرف بودجه</p>
              <p className="text-[13px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
                {toPersianDigits(kpi.budgetUsedPercent)}٪
              </p>
              <div className="h-1.5 rounded-full bg-[var(--tadbir-border)]/70 overflow-hidden">
                <div
                  className={`h-full rounded-full ${kpi.budgetUsedPercent > 85 ? 'bg-amber-500' : 'bg-indigo-500'}`}
                  style={{ width: `${kpi.budgetUsedPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Active Modules Tags */}
          <div className="space-y-1.5">
            <p className="text-[11.5px] font-medium text-[var(--tadbir-text-muted)]">
              بخش‌های فعال در سایدبار این برنامه ({toPersianDigits(activeModules.length)} از{' '}
              {toPersianDigits(program.modules.length)}):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {activeModules.map((mod) => (
                <span
                  key={mod.sectionKey}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#EFF6FF] dark:bg-blue-950/40 text-[#1D4ED8] dark:text-blue-300 text-[11px] font-medium"
                >
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>{mod.titleFa}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-3.5 border-t border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<ClipboardList className="w-3.5 h-3.5" />}
              onClick={() => navigate(`/programs/${program.id}/form`)}
            >
              فرم ثبت‌نام
            </OceanButton>
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<Settings2 className="w-3.5 h-3.5" />}
              onClick={() => navigate(`/programs/${program.id}/modules`)}
            >
              ماژول‌ها
            </OceanButton>
          </div>
          <OceanButton
            variant="primary"
            size="sm"
            icon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => navigate(`/programs/${program.id}`)}
          >
            ورود به میز یکپارچه
          </OceanButton>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      <PageSurface className="space-y-5">
        <PageHeader
          eyebrow={`فضای کاری ${activeWorkspace.name} · مدیریت یکپارچه اجرا`}
          title="میزهای یکپارچه برنامه و رویداد"
          subtitle="هر برنامه دارای یک محیط مستقل با سایدبار اختصاصی است که فرم ثبت‌نام، لیست مخاطبان و اعضا، کارها، مالی و بودجه، لیست خریدها، محتوا، نظرسنجی و تنظیمات ماژول‌های فعال را یکجا در دسترس قرار می‌دهد."
          actions={
            <OceanButton
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setCreateOpen(true)}
            >
              ایجاد میز یکپارچه جدید
            </OceanButton>
          }
        />

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <OceanPanel className="py-3.5 px-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">برنامه‌های فعال</p>
              <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-0.5">
                {toPersianDigits(aggregateStats.activeCount)} برنامه
              </p>
            </div>
            <span className="w-10 h-10 rounded-[12px] bg-[#EFF6FF] dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-300 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </span>
          </OceanPanel>

          <OceanPanel className="py-3.5 px-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">کل مخاطبان ثبت‌نام‌شده</p>
              <p className="text-[20px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                {toPersianDigits(aggregateStats.totalRegistrants)} نفر
              </p>
            </div>
            <span className="w-10 h-10 rounded-[12px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </span>
          </OceanPanel>

          <OceanPanel className="py-3.5 px-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">مجموع بودجه برنامه‌ها</p>
              <p className="text-[17px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-0.5">
                {formatToman(aggregateStats.totalBudget)}
              </p>
            </div>
            <span className="w-10 h-10 rounded-[12px] bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </span>
          </OceanPanel>

          <OceanPanel className="py-3.5 px-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">نرخ تکمیل کارها</p>
              <p className="text-[20px] font-bold text-[#2563EB] dark:text-blue-400 tabular-nums mt-0.5">
                {toPersianDigits(aggregateStats.tasksPercent)}٪
              </p>
            </div>
            <span className="w-10 h-10 rounded-[12px] bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </span>
          </OceanPanel>
        </div>

        <OceanFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="جستجو بر اساس عنوان برنامه، مکان یا دسته‌بندی..."
          activeFilterCount={statusFilter !== 'all' ? 1 : 0}
          onResetFilters={() => {
            setSearch('');
            setStatusFilter('all');
          }}
          filterColumns={2}
        >
          <OceanField label="وضعیت اجرایی برنامه" htmlFor="prg-dir-status">
            <OceanSelect
              id="prg-dir-status"
              value={statusFilter}
              onValueChange={(val) => setStatusFilter(val as 'all' | ProgramLifecycleStatus)}
              options={[
                { value: 'all', label: 'همه وضعیت‌ها' },
                { value: 'planning', label: 'در حال برنامه‌ریزی' },
                { value: 'registration_open', label: 'ثبت‌نام فعال' },
                { value: 'in_progress', label: 'در حال برگزاری' },
                { value: 'completed', label: 'پایان‌یافته' },
              ]}
            />
          </OceanField>
        </OceanFilterBar>

        {filteredPrograms.length === 0 ? (
          <OceanEmptyState
            title="برنامه‌ای با این مشخصات یافت نشد"
            description="فیلترها را بازنشانی کنید یا یک میز یکپارچه جدید برای برنامه بعدی خود بسازید."
            action={
              <OceanButton variant="primary" onClick={() => setCreateOpen(true)}>
                ایجاد میز یکپارچه جدید
              </OceanButton>
            }
          />
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {filteredPrograms.map(renderProgramCard)}
          </div>
        )}
      </PageSurface>

      {/* Create Integrated Program Dialog */}
      <OceanDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ایجاد میز یکپارچه برنامه جدید"
        description="مشخصات پایه و ماژول‌های مورد نیاز این برنامه را انتخاب کنید تا سایدبار اختصاصی آن ساخته شود."
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setCreateOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateProgram}>
              ساخت و ورود به میز یکپارچه
            </OceanButton>
          </>
        }
      >
        <form onSubmit={handleCreateProgram} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <OceanField label="عنوان برنامه یا رویداد" htmlFor="new-prg-title" required error={formError ?? undefined}>
              <OceanInput
                id="new-prg-title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFormError(null);
                }}
                placeholder="مثلاً: گردهمایی تابستانی مشتریان ۱۴۰۵"
              />
            </OceanField>

            <OceanField label="دسته‌بندی برنامه" htmlFor="new-prg-cat">
              <OceanSelect
                id="new-prg-cat"
                value={category}
                onValueChange={setCategory}
                options={[
                  { value: 'همایش و رویداد حضوری', label: 'همایش و رویداد حضوری' },
                  { value: 'کارگاه آنلاین', label: 'کارگاه آنلاین' },
                  { value: 'رویداد ترکیبی', label: 'رویداد ترکیبی' },
                  { value: 'کمپین و برنامه اجرایی', label: 'کمپین و برنامه اجرایی' },
                ]}
              />
            </OceanField>
          </div>

          <OceanField label="توضیحات کوتاه" htmlFor="new-prg-sub">
            <OceanTextarea
              id="new-prg-sub"
              rows={2}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="هدف برگزاری، مخاطبان و محورهای اصلی برنامه..."
            />
          </OceanField>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <OceanField label="تاریخ شروع (شمسی)" htmlFor="new-prg-start">
              <JalaliDatePicker
                id="new-prg-start"
                value={startDateJalali}
                onChange={setStartDateJalali}
                size="sm"
              />
            </OceanField>

            <OceanField label="تاریخ پایان (شمسی)" htmlFor="new-prg-end">
              <JalaliDatePicker
                id="new-prg-end"
                value={endDateJalali}
                onChange={setEndDateJalali}
                size="sm"
              />
            </OceanField>

            <OceanField label="بودجه مصوب (تومان)" htmlFor="new-prg-budget">
              <OceanInput
                id="new-prg-budget"
                dir="ltr"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                placeholder="45000000"
              />
            </OceanField>
          </div>

          <OceanField label="محل برگزاری یا لینک نشست" htmlFor="new-prg-loc">
            <OceanInput
              id="new-prg-loc"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="مثلاً: تهران — مرکز همایش‌های نوآوری"
            />
          </OceanField>

          <div className="space-y-2 pt-1">
            <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)]">
              بخش‌ها و ماژول‌های فعال در سایدبار اختصاصی برنامه
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {defaultModuleCatalog.map((mod) => {
                const checked = enabledSections.includes(mod.sectionKey);
                return (
                  <div
                    key={mod.sectionKey}
                    className={`rounded-[12px] border px-3 py-2.5 transition-colors ${
                      checked
                        ? 'bg-[#EFF6FF]/60 dark:bg-blue-950/30 border-[#BFDBFE] dark:border-blue-800/60'
                        : 'bg-[var(--tadbir-surface-subtle)]/50 border-[var(--tadbir-border-subtle)]'
                    }`}
                  >
                    <Checkbox
                      checked={checked}
                      onChange={() => toggleSectionSelection(mod.sectionKey)}
                      label={mod.titleFa}
                      description={mod.descriptionFa}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </form>
      </OceanDialog>
    </div>
  );
};

export default ProgramHubDirectoryPage;
