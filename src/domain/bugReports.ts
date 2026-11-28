export type BugReportCategory = 'ui' | 'functional' | 'performance' | 'suggestion';
export type BugReportSeverity = 'low' | 'medium' | 'high' | 'critical';
export type BugReportStatus = 'open' | 'investigating' | 'resolved';

export interface BugReportDiagnosticContext {
  routePath: string;
  pageTitle: string;
  themeMode: 'light' | 'dark';
  viewport: string;
  reporterName: string;
  capturedAtJalali: string;
}

export interface BugReportRecord {
  id: string;
  trackingCode: string;
  title: string;
  description: string;
  stepsToReproduce?: string;
  category: BugReportCategory;
  severity: BugReportSeverity;
  status: BugReportStatus;
  includeDiagnostics: boolean;
  diagnostics: BugReportDiagnosticContext;
  screenshotName?: string;
  screenshotDataUrl?: string;
  createdAtJalali: string;
  createdAtTime: string;
}

export interface BugReportValidationResult {
  valid: boolean;
  error?: string;
}

export const BUG_REPORT_CATEGORY_LABELS: Record<BugReportCategory, string> = {
  ui: 'خطای نمایشی / UI',
  functional: 'باگ عملکردی',
  performance: 'کندی یا خطای شبکه',
  suggestion: 'پیشنهاد بهبود',
};

export const BUG_REPORT_SEVERITY_LABELS: Record<BugReportSeverity, string> = {
  low: 'کم',
  medium: 'متوسط',
  high: 'بالا',
  critical: 'بحرانی',
};

export const BUG_REPORT_STATUS_LABELS: Record<BugReportStatus, string> = {
  open: 'ثبت‌شده (باز)',
  investigating: 'در حال بررسی',
  resolved: 'برطرف‌شده',
};

export function generateBugTrackingCode(existingCount: number): string {
  const safeCount = Number.isFinite(existingCount) && existingCount >= 0 ? Math.floor(existingCount) : 0;
  const seq = 101 + safeCount;
  return `BUG-1404-${seq}`;
}

export function validateBugReportInput(input: {
  title: string;
  description: string;
}): BugReportValidationResult {
  const title = input.title.trim();
  const description = input.description.trim();

  if (title.length < 4) {
    return {
      valid: false,
      error: 'لطفاً یک عنوان کوتاه و واضح (حداقل ۴ کاراکتر) برای خطا وارد کنید.',
    };
  }
  if (description.length < 10) {
    return {
      valid: false,
      error: 'لطفاً شرح دقیق‌تری از مشکل (حداقل ۱۰ کاراکتر) بنویسید تا بررسی سریع‌تر انجام شود.',
    };
  }
  return { valid: true };
}

export function formatBugReportForCopy(report: BugReportRecord): string {
  const lines: string[] = [
    `[${report.trackingCode}] ${report.title}`,
    `دسته‌بندی: ${BUG_REPORT_CATEGORY_LABELS[report.category]} | شدت: ${BUG_REPORT_SEVERITY_LABELS[report.severity]} | وضعیت: ${BUG_REPORT_STATUS_LABELS[report.status]}`,
    `زمان ثبت: ${report.createdAtJalali} ساعت ${report.createdAtTime}`,
    '',
    'شرح مشکل:',
    report.description,
  ];

  if (report.stepsToReproduce && report.stepsToReproduce.trim()) {
    lines.push('', 'مراحل بازتولید:', report.stepsToReproduce.trim());
  }

  if (report.includeDiagnostics) {
    lines.push(
      '',
      'اطلاعات فنی صفحه:',
      `- مسیر صفحه: ${report.diagnostics.routePath}`,
      `- عنوان صفحه: ${report.diagnostics.pageTitle}`,
      `- تم فعال: ${report.diagnostics.themeMode === 'dark' ? 'تاریک (Dark)' : 'روشن (Light)'}`,
      `- ابعاد نمایشگر: ${report.diagnostics.viewport}`,
      `- گزارش‌دهنده: ${report.diagnostics.reporterName}`
    );
  }

  if (report.screenshotName) {
    lines.push(`- پیوست تصویر: ${report.screenshotName}`);
  }

  return lines.join('\n');
}

export function parseStoredBugReports(raw: string | null): BugReportRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is BugReportRecord =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof item.id === 'string' &&
            typeof item.trackingCode === 'string' &&
            typeof item.title === 'string' &&
            typeof item.description === 'string'
        )
    );
  } catch {
    return [];
  }
}

export const BUG_REPORTS_STORAGE_KEY = 'woodsy_bug_reports_v1';
export const BUG_REPORTS_UPDATED_EVENT = 'woodsy:bug-reports-updated';

export function nextBugReportStatus(current: BugReportStatus): BugReportStatus {
  if (current === 'open') return 'investigating';
  if (current === 'investigating') return 'resolved';
  return 'open';
}

export function loadBugReportsFromStorage(): BugReportRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    return parseStoredBugReports(window.localStorage.getItem(BUG_REPORTS_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function saveBugReportsToStorage(reports: BugReportRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BUG_REPORTS_STORAGE_KEY, JSON.stringify(reports));
    window.dispatchEvent(new CustomEvent(BUG_REPORTS_UPDATED_EVENT));
  } catch {
    // ignore storage quota errors
  }
}
