import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  Bug,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  ExternalLink,
  Search,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { EmptyState } from '../../components/ui/StateViews';
import {
  BUG_REPORT_CATEGORY_LABELS,
  BUG_REPORT_SEVERITY_LABELS,
  BUG_REPORT_STATUS_LABELS,
  BUG_REPORTS_UPDATED_EVENT,
  formatBugReportForCopy,
  loadBugReportsFromStorage,
  nextBugReportStatus,
  saveBugReportsToStorage,
  type BugReportRecord,
  type BugReportSeverity,
  type BugReportStatus,
} from '../../domain/bugReports';
import { formatPersianNumber } from '../../domain/formatters';
import { useAdminStore } from '../../services/store';

const SEVERITY_BADGE_CLASS: Record<BugReportSeverity, string> = {
  low: 'bg-slate-100 text-slate-700 dark:bg-slate-700/70 dark:text-slate-200',
  medium: 'bg-amber-50 text-amber-700 dark:bg-amber-500/18 dark:text-amber-300',
  high: 'bg-orange-50 text-orange-700 dark:bg-orange-500/18 dark:text-orange-300',
  critical: 'bg-rose-50 text-rose-700 dark:bg-rose-500/18 dark:text-rose-300',
};

const STATUS_BADGE_CLASS: Record<BugReportStatus, string> = {
  open: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  investigating:
    'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  resolved:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
};

export function BugReportsPage() {
  const navigate = useNavigate();
  const { pushToast } = useAdminStore();

  const [reports, setReports] = useState<BugReportRecord[]>(() => loadBugReportsFromStorage());
  const [statusFilter, setStatusFilter] = useState<'all' | BugReportStatus>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | BugReportSeverity>('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setReports(loadBugReportsFromStorage());
    window.addEventListener(BUG_REPORTS_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(BUG_REPORTS_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const stats = useMemo(() => {
    const openCount = reports.filter((r) => r.status === 'open').length;
    const investigatingCount = reports.filter((r) => r.status === 'investigating').length;
    const resolvedCount = reports.filter((r) => r.status === 'resolved').length;
    return {
      total: reports.length,
      openCount,
      investigatingCount,
      resolvedCount,
    };
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (severityFilter !== 'all' && r.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.trackingCode.toLowerCase().includes(q) ||
        r.diagnostics.pageTitle.toLowerCase().includes(q) ||
        r.diagnostics.routePath.toLowerCase().includes(q)
      );
    });
  }, [reports, statusFilter, severityFilter, search]);

  const handleCycleStatus = (id: string) => {
    const next = reports.map((r) =>
      r.id === id ? { ...r, status: nextBugReportStatus(r.status) } : r
    );
    setReports(next);
    saveBugReportsToStorage(next);
  };

  const handleDeleteReport = (id: string) => {
    const next = reports.filter((r) => r.id !== id);
    setReports(next);
    saveBugReportsToStorage(next);
    pushToast({
      tone: 'info',
      title: 'گزارش خطا حذف شد',
    });
  };

  const handleCopyReport = (report: BugReportRecord) => {
    const text = formatBugReportForCopy(report);
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(report.id);
    window.setTimeout(() => setCopiedId((cur) => (cur === report.id ? null : cur)), 1800);
    pushToast({
      tone: 'info',
      title: `خلاصه گزارش ${report.trackingCode} کپی شد`,
      description: 'آماده ارسال به تیم فنی یا سامانه مدیریت تسک است.',
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="گزارش‌های خطا و باگ سامانه"
        subtitle="فهرست کامل گزارش‌های ثبت‌شده از طریق دکمه شناور گزارش خطا در صفحات پنل، همراه با پیگیری وضعیت و مشخصات فنی."
        meta={`${formatPersianNumber(stats.total)} گزارش ثبت‌شده · ${formatPersianNumber(
          stats.openCount + stats.investigatingCount
        )} مورد باز`}
      />

      {/* KPI Strip */}
      <section className="woodsy-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-[#E8ECF4] dark:divide-slate-800">
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-[12.5px] text-[#64748B] dark:text-slate-400">
            <span>کل گزارش‌ها</span>
            <Bug className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
          </div>
          <p className="text-[20px] font-bold text-[#0F172A] dark:text-slate-100 tabular-nums mt-1.5">
            {formatPersianNumber(stats.total)} مورد
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-[12.5px] text-[#64748B] dark:text-slate-400">
            <span>ثبت‌شده (باز)</span>
            <AlertOctagon className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <p className="text-[20px] font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-1.5">
            {formatPersianNumber(stats.openCount)} مورد
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-[12.5px] text-[#64748B] dark:text-slate-400">
            <span>در حال بررسی</span>
            <Clock className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
          </div>
          <p className="text-[20px] font-bold text-[#2563EB] dark:text-blue-400 tabular-nums mt-1.5">
            {formatPersianNumber(stats.investigatingCount)} مورد
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between text-[12.5px] text-[#64748B] dark:text-slate-400">
            <span>برطرف‌شده</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-[20px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1.5">
            {formatPersianNumber(stats.resolvedCount)} مورد
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <AnimatedTabs<'all' | BugReportStatus>
            layoutId="bug-reports-status-tabs"
            activeId={statusFilter}
            onChange={setStatusFilter}
            tabs={[
              { id: 'all', label: 'همه گزارش‌ها', count: stats.total },
              { id: 'open', label: BUG_REPORT_STATUS_LABELS.open, count: stats.openCount },
              {
                id: 'investigating',
                label: BUG_REPORT_STATUS_LABELS.investigating,
                count: stats.investigatingCount,
              },
              {
                id: 'resolved',
                label: BUG_REPORT_STATUS_LABELS.resolved,
                count: stats.resolvedCount,
              },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-none sm:w-64">
              <Search className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در عنوان، کد پیگیری یا مسیر..."
                className="w-full h-9 bg-white dark:bg-[#111B31] border border-[#D4DFF2] dark:border-slate-700/80 rounded-xl pr-9 pl-3 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none transition-colors"
              />
            </div>
            <div className="w-full sm:w-44">
              <CustomSelect
                size="sm"
                value={severityFilter}
                onChange={(v) => setSeverityFilter(v as typeof severityFilter)}
                ariaLabel="فیلتر شدت خطا"
                options={[
                  { value: 'all', label: 'همه اولویت‌ها' },
                  { value: 'critical', label: `شدت: ${BUG_REPORT_SEVERITY_LABELS.critical}` },
                  { value: 'high', label: `شدت: ${BUG_REPORT_SEVERITY_LABELS.high}` },
                  { value: 'medium', label: `شدت: ${BUG_REPORT_SEVERITY_LABELS.medium}` },
                  { value: 'low', label: `شدت: ${BUG_REPORT_SEVERITY_LABELS.low}` },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Reports List */}
        {filteredReports.length === 0 ? (
          <div className="woodsy-card">
            <EmptyState
              icon={<Bug className="w-5 h-5" />}
              title={
                reports.length === 0
                  ? 'هنوز هیچ گزارش خطایی ثبت نشده است'
                  : 'گزارشی مطابق فیلتر انتخاب‌شده پیدا نشد'
              }
              description={
                reports.length === 0
                  ? 'کاربران در تمام صفحات می‌توانند از دکمه شناور پایین سمت چپ گزارش خطا یا باگ ثبت کنند تا در این صفحه فهرست و پیگیری شود.'
                  : 'فیلتر وضعیت، اولویت یا عبارت جستجو را تغییر دهید.'
              }
            />
          </div>
        ) : (
          <div className="space-y-3">
            {filteredReports.map((rep) => (
              <article key={rep.id} className="woodsy-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        dir="ltr"
                        className="text-[11.5px] font-mono font-bold text-[#2563EB] dark:text-blue-300"
                      >
                        {rep.trackingCode}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold ${SEVERITY_BADGE_CLASS[rep.severity]}`}
                      >
                        اولویت {BUG_REPORT_SEVERITY_LABELS[rep.severity]}
                      </span>
                      <span className="text-[11.5px] text-[#64748B] dark:text-slate-400">
                        {BUG_REPORT_CATEGORY_LABELS[rep.category]}
                      </span>
                    </div>
                    <h2 className="text-[14.5px] font-semibold text-[#0F172A] dark:text-slate-100">
                      {rep.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCycleStatus(rep.id)}
                    title="کلیک برای تغییر وضعیت پیگیری"
                    className={`px-3 py-1.5 rounded-xl border text-[11.5px] font-semibold transition-colors cursor-pointer shrink-0 ${STATUS_BADGE_CLASS[rep.status]}`}
                  >
                    {BUG_REPORT_STATUS_LABELS[rep.status]}
                  </button>
                </div>

                <p className="text-[13px] text-[#334155] dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {rep.description}
                </p>

                {rep.stepsToReproduce && (
                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0E1629] border border-[#E6ECF5] dark:border-slate-800 px-3.5 py-2.5">
                    <p className="text-[11.5px] font-semibold text-[#475569] dark:text-slate-300 mb-1">
                      مراحل بازتولید خطا:
                    </p>
                    <p className="text-[12.5px] text-[#475569] dark:text-slate-400 whitespace-pre-line leading-relaxed">
                      {rep.stepsToReproduce}
                    </p>
                  </div>
                )}

                {rep.screenshotDataUrl && (
                  <img
                    src={rep.screenshotDataUrl}
                    alt={rep.screenshotName ?? 'پیوست خطا'}
                    className="max-h-44 rounded-xl border border-[#E2E8F0] dark:border-slate-700 object-contain"
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#EDF0F6] dark:border-slate-800 text-[12px] text-[#64748B] dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <button
                      type="button"
                      onClick={() => navigate(rep.diagnostics.routePath)}
                      className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400 font-medium hover:underline cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{rep.diagnostics.pageTitle}</span>
                    </button>
                    <span>·</span>
                    <span dir="ltr" className="font-mono text-[11.5px]">
                      {rep.diagnostics.routePath}
                    </span>
                    {rep.includeDiagnostics && (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">
                          {rep.diagnostics.viewport} ({rep.diagnostics.themeMode === 'dark' ? 'تاریک' : 'روشن'})
                        </span>
                      </>
                    )}
                    <span>·</span>
                    <span className="tabular-nums">
                      {rep.createdAtJalali} ({rep.createdAtTime})
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={
                        copiedId === rep.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <ClipboardCopy className="w-3.5 h-3.5" />
                        )
                      }
                      onClick={() => handleCopyReport(rep)}
                    >
                      {copiedId === rep.id ? 'کپی شد' : 'کپی گزارش'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`حذف گزارش ${rep.trackingCode}`}
                      icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                      onClick={() => handleDeleteReport(rep.id)}
                    >
                      حذف
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
