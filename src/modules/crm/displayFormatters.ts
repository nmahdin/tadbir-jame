/**
 * Safe display-only formatters for CRM UI labels (TADBIR-UX-P04 Section 11).
 *
 * IMPORTANT:
 * - Never alters persisted stage IDs, pipeline seed data, or domain status keys (`won` / `lost`).
 * - Localizes legacy English parenthetical tags like `(Won)` and `(Lost)` strictly at UI render time.
 */

export function formatCrmStageDisplayName(rawName: string): string {
  const trimmed = rawName.trim();
  if (!trimmed) return '';

  // Exact standalone English stage names
  if (/^won$/i.test(trimmed)) return 'برنده‌شده';
  if (/^lost$/i.test(trimmed)) return 'ازدست‌رفته';

  // Strip parenthetical English tags "(Won)" or "(Lost)" from Persian labels
  const withoutParens = trimmed
    .replace(/\s*\(\s*(?:won|lost)\s*\)\s*/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (withoutParens) {
    return withoutParens;
  }

  return trimmed;
}
