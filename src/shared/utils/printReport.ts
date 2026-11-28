/* ==================== TADBIR Comprehensive — Report PDF Print Helper ==================== */
/* Leverages the application's @media print stylesheet for clean A4 Persian PDF export without popup windows */

export function triggerReportPdfPrint(reportTitle: string, onAfterTrigger?: () => void): void {
  const prevTitle = document.title;
  const safeTitle = reportTitle.trim() || prevTitle;

  const restore = () => {
    document.title = prevTitle;
    window.removeEventListener('afterprint', restore);
  };

  window.addEventListener('afterprint', restore);
  document.title = safeTitle;

  // Allow React state/title commit before invoking print dialog
  window.setTimeout(() => {
    window.print();
    onAfterTrigger?.();
    // Safety fallback in headless/non-firing afterprint environments
    window.setTimeout(restore, 1500);
  }, 60);
}
