import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertOctagon,
  Bug,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Gauge,
  ImagePlus,
  LayoutTemplate,
  Lightbulb,
  Monitor,
  Send,
  Settings,
  X,
} from 'lucide-react';
import {
  BUG_REPORT_CATEGORY_LABELS,
  BUG_REPORT_SEVERITY_LABELS,
  BUG_REPORTS_UPDATED_EVENT,
  formatBugReportForCopy,
  generateBugTrackingCode,
  loadBugReportsFromStorage,
  saveBugReportsToStorage,
  validateBugReportInput,
  type BugReportCategory,
  type BugReportRecord,
  type BugReportSeverity,
} from '../../domain/bugReports';
import { formatPersianNumber, toPersianDigits } from '../../domain/formatters';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { useAdminStore } from '../../services/store';
import { resolveBreadcrumbs } from './navigationConfig';
import { Button } from '../ui/Button';
import { Field, Input, Textarea } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { ToggleSwitch } from '../ui/ToggleSwitch';
import { OCEAN_TOOLTIP_MOTION } from '../ui/motionPresets';

interface FloatingBugReporterProps {
  themeMode: 'light' | 'dark';
}

const CATEGORY_OPTIONS: Array<{
  id: BugReportCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'functional', label: BUG_REPORT_CATEGORY_LABELS.functional, icon: AlertOctagon },
  { id: 'ui', label: BUG_REPORT_CATEGORY_LABELS.ui, icon: LayoutTemplate },
  { id: 'performance', label: BUG_REPORT_CATEGORY_LABELS.performance, icon: Gauge },
  { id: 'suggestion', label: BUG_REPORT_CATEGORY_LABELS.suggestion, icon: Lightbulb },
];

const SEVERITY_OPTIONS: Array<{
  id: BugReportSeverity;
  label: string;
  activeClass: string;
}> = [
  {
    id: 'low',
    label: BUG_REPORT_SEVERITY_LABELS.low,
    activeClass:
      'bg-slate-100 dark:bg-slate-700/80 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-500',
  },
  {
    id: 'medium',
    label: BUG_REPORT_SEVERITY_LABELS.medium,
    activeClass:
      'bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-500/50',
  },
  {
    id: 'high',
    label: BUG_REPORT_SEVERITY_LABELS.high,
    activeClass:
      'bg-orange-50 dark:bg-orange-500/20 text-orange-800 dark:text-orange-200 border-orange-300 dark:border-orange-500/50',
  },
  {
    id: 'critical',
    label: BUG_REPORT_SEVERITY_LABELS.critical,
    activeClass:
      'bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-200 border-rose-300 dark:border-rose-500/50',
  },
];

function getCurrentTimeString(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return toPersianDigits(`${hh}:${mm}`);
}

export function FloatingBugReporter({ themeMode }: FloatingBugReporterProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { pushToast } = useAdminStore();
  const screenshotInputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [reports, setReports] = useState<BugReportRecord[]>(() => loadBugReportsFromStorage());

  // Form state
  const [category, setCategory] = useState<BugReportCategory>('functional');
  const [severity, setSeverity] = useState<BugReportSeverity>('medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [stepsToReproduce, setStepsToReproduce] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [screenshotName, setScreenshotName] = useState<string | undefined>(undefined);
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastSubmitted, setLastSubmitted] = useState<BugReportRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Sync open count when reports are modified in Settings -> Bug Reports page
  useEffect(() => {
    const syncFromStorage = () => setReports(loadBugReportsFromStorage());
    window.addEventListener(BUG_REPORTS_UPDATED_EVENT, syncFromStorage);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.removeEventListener(BUG_REPORTS_UPDATED_EVENT, syncFromStorage);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  const breadcrumbs = useMemo(() => resolveBreadcrumbs(location.pathname), [location.pathname]);
  const currentPageLabel = breadcrumbs[breadcrumbs.length - 1]?.label ?? 'صفحه فعلی';
  const viewportLabel =
    typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : '1440×900';

  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status !== 'resolved').length,
    [reports]
  );

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setStepsToReproduce('');
    setCategory('functional');
    setSeverity('medium');
    setIncludeDiagnostics(true);
    setScreenshotName(undefined);
    setScreenshotDataUrl(undefined);
    setFormError(null);
    setLastSubmitted(null);
  };

  const handleOpenModal = () => {
    setFormError(null);
    setLastSubmitted(null);
    setOpen(true);
  };

  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScreenshotName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScreenshotDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateBugReportInput({ title, description });
    if (!validation.valid) {
      setFormError(validation.error ?? 'اطلاعات گزارش کامل نیست.');
      return;
    }

    const latestReports = loadBugReportsFromStorage();
    const record: BugReportRecord = {
      id: `bug-${Date.now()}`,
      trackingCode: generateBugTrackingCode(latestReports.length),
      title: title.trim(),
      description: description.trim(),
      stepsToReproduce: stepsToReproduce.trim() || undefined,
      category,
      severity,
      status: 'open',
      includeDiagnostics,
      diagnostics: {
        routePath: location.pathname,
        pageTitle: currentPageLabel,
        themeMode,
        viewport: viewportLabel,
        reporterName: 'سعید محمدی',
        capturedAtJalali: CURRENT_JALALI_TODAY,
      },
      screenshotName,
      screenshotDataUrl,
      createdAtJalali: CURRENT_JALALI_TODAY,
      createdAtTime: getCurrentTimeString(),
    };

    const nextList = [record, ...latestReports];
    setReports(nextList);
    saveBugReportsToStorage(nextList);
    setLastSubmitted(record);
    setFormError(null);
    pushToast({
      tone: 'success',
      title: `گزارش خطا با کد ${record.trackingCode} ثبت شد`,
      description: `مربوط به بخش «${currentPageLabel}» — از بخش تنظیمات قابل مشاهده و پیگیری است.`,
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
    <>
      {/* Persistent Left-Side Floating Bug & Issue Report Button */}
      <div
        className="no-print fixed left-3.5 bottom-3.5 sm:left-5 sm:bottom-5 z-40"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <button
          type="button"
          onClick={handleOpenModal}
          aria-label="گزارش خطا و باگ سامانه"
          title="گزارش خطا و باگ"
          className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-full backdrop-blur-xl border active:scale-95 flex items-center justify-center transition-all duration-150 motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
            hovered
              ? 'bg-rose-600 dark:bg-rose-500 text-white border-rose-600 dark:border-rose-500 shadow-[0_6px_18px_-4px_rgba(225,29,72,0.42)] scale-105'
              : 'bg-white/92 dark:bg-slate-900/90 text-rose-600 dark:text-rose-400 border-rose-200/80 dark:border-rose-500/25 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.16)] hover:bg-rose-600 hover:text-white hover:border-rose-600'
          }`}
        >
          <Bug className="w-5 h-5" />
          {openReportsCount > 0 && (
            <span
              aria-label={`${formatPersianNumber(openReportsCount)} گزارش باز`}
              className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-rose-600 text-white text-[10.5px] font-bold tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-slate-900"
            >
              {formatPersianNumber(openReportsCount)}
            </span>
          )}
        </button>

        <AnimatePresence>
          {hovered && !open && (
            <motion.div
              {...OCEAN_TOOLTIP_MOTION}
              className="pointer-events-none absolute left-full ml-2.5 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0F172A]/95 dark:bg-[#19294B] text-white text-[12px] font-medium shadow-[0_10px_24px_-8px_rgba(15,23,42,0.45)] border border-white/10 whitespace-nowrap"
            >
              <span>گزارش خطا و باگ</span>
              <span className="text-[10.5px] text-rose-300">· {currentPageLabel}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bug & Issue Report Modal — New Submission Only */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="ثبت گزارش خطا و باگ جدید"
        subtitle="مشکلات نمایشی یا عملکردی این صفحه را برای بررسی تیم فنی ثبت کنید. لیست گزارش‌ها در تنظیمات قابل مشاهده است."
        size="lg"
        footer={
          !lastSubmitted ? (
            <div className="w-full flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">
                مسیر فعلی:{' '}
                <span dir="ltr" className="font-mono text-[var(--tadbir-primary-text)]">
                  {location.pathname}
                </span>
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
                  انصراف
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  type="submit"
                  form="global-bug-report-form"
                  icon={<Send className="w-3.5 h-3.5" />}
                >
                  ثبت گزارش خطا
                </Button>
              </div>
            </div>
          ) : (
            <div className="w-full flex items-center justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
                بستن
              </Button>
            </div>
          )
        }
      >
        {lastSubmitted ? (
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-5 text-center space-y-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-[15px] font-bold text-[#0F172A] dark:text-slate-100">
                گزارش شما با موفقیت ثبت شد
              </p>
              <p className="text-[12.5px] text-[#475569] dark:text-slate-300">
                کد پیگیری:{' '}
                <span dir="ltr" className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                  {lastSubmitted.trackingCode}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                icon={
                  copiedId === lastSubmitted.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <ClipboardCopy className="w-3.5 h-3.5" />
                  )
                }
                onClick={() => handleCopyReport(lastSubmitted)}
              >
                {copiedId === lastSubmitted.id ? 'کپی شد' : 'کپی خلاصه فنی'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Settings className="w-3.5 h-3.5" />}
                onClick={() => {
                  setOpen(false);
                  navigate('/settings/bug-reports');
                }}
              >
                مشاهده در تنظیمات
              </Button>
              <Button variant="primary" size="sm" onClick={resetForm}>
                ثبت گزارش جدید
              </Button>
            </div>
          </div>
        ) : (
          <form id="global-bug-report-form" onSubmit={handleSubmit} className="space-y-4">
            {/* Category Grid */}
            <div className="space-y-1.5">
              <label className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">
                نوع گزارش
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CATEGORY_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = category === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCategory(opt.id)}
                      className={`p-2.5 rounded-xl border text-[12px] font-medium flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--tadbir-primary)] bg-[var(--tadbir-surface-selected)] text-[var(--tadbir-primary-text)]'
                          : 'border-[var(--tadbir-control-border)] bg-[var(--tadbir-control-bg)] text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Severity Row */}
            <div className="space-y-1.5">
              <label className="text-[12.5px] font-medium text-[var(--tadbir-text-secondary)]">
                شدت و اولویت خطا
              </label>
              <div className="grid grid-cols-4 gap-2">
                {SEVERITY_OPTIONS.map((opt) => {
                  const active = severity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSeverity(opt.id)}
                      className={`h-9 rounded-xl border text-[12px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? opt.activeClass
                          : 'border-[var(--tadbir-control-border)] bg-[var(--tadbir-control-bg)] text-[var(--tadbir-text-muted)] hover:bg-[var(--tadbir-surface-hover)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Field label="عنوان کوتاه مشکل" htmlFor="bug-title" required>
              <Input
                id="bug-title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="مثلاً: خطا در ذخیره تخفیف درصدی فاکتور فروش"
              />
            </Field>

            <Field label="شرح دقیق خطا یا رفتار غیرمنتظره" htmlFor="bug-desc" required>
              <Textarea
                id="bug-desc"
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="توضیح دهید چه انتظاری داشتید و در عمل چه اتفاقی افتاد..."
              />
            </Field>

            <Field label="مراحل بازتولید خطا (اختیاری)" htmlFor="bug-steps">
              <Textarea
                id="bug-steps"
                rows={2}
                value={stepsToReproduce}
                onChange={(e) => setStepsToReproduce(e.target.value)}
                placeholder="۱. ورود به صفحه... ۲. کلیک روی دکمه..."
              />
            </Field>

            {/* Optional Screenshot Attachment */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {screenshotDataUrl ? (
                  <img
                    src={screenshotDataUrl}
                    alt="پیش‌نمایش اسکرین‌شات"
                    className="w-10 h-10 rounded-lg object-cover border border-[var(--tadbir-border)] shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] flex items-center justify-center shrink-0">
                    <ImagePlus className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                    {screenshotName ?? 'پیوست تصویر از صفحه خطا (اختیاری)'}
                  </p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                    فرمت‌های PNG، JPG یا WebP
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  ref={screenshotInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleScreenshotChange}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => screenshotInputRef.current?.click()}
                >
                  {screenshotName ? 'تغییر تصویر' : 'انتخاب اسکرین‌شات'}
                </Button>
                {screenshotName && (
                  <button
                    type="button"
                    aria-label="حذف تصویر پیوست"
                    onClick={() => {
                      setScreenshotName(undefined);
                      setScreenshotDataUrl(undefined);
                    }}
                    className="w-8 h-8 rounded-xl text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Auto-Captured Technical Diagnostic Strip */}
            <div className="rounded-2xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--tadbir-text-primary)]">
                  <Monitor className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                  <span>ضمیمه خودکار اطلاعات فنی صفحه</span>
                </div>
                <ToggleSwitch
                  checked={includeDiagnostics}
                  onChange={setIncludeDiagnostics}
                  ariaLabel="ضمیمه خودکار اطلاعات فنی صفحه"
                />
              </div>
              {includeDiagnostics && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--tadbir-text-muted)]">
                  <span>
                    بخش: <strong className="text-[var(--tadbir-text-secondary)]">{currentPageLabel}</strong>
                  </span>
                  <span>·</span>
                  <span dir="ltr" className="font-mono text-[var(--tadbir-primary-text)]">
                    {location.pathname}
                  </span>
                  <span>·</span>
                  <span>تم: {themeMode === 'dark' ? 'تاریک' : 'روشن'}</span>
                  <span>·</span>
                  <span dir="ltr" className="tabular-nums">
                    {viewportLabel}
                  </span>
                </div>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] px-3.5 py-2.5 text-[12.5px] text-[var(--tadbir-error-fg)]"
              >
                {formError}
              </div>
            )}
          </form>
        )}
      </Modal>
    </>
  );
}
