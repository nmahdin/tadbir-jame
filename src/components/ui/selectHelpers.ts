import { normalizeSearchText } from '../../core/navigation/navigationRegistry';

export interface SelectableOptionLike {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export type SelectEmptyStateKind =
  | 'loading'
  | 'error'
  | 'empty-catalog'
  | 'no-matches'
  | 'has-options';

/**
 * Filters selector options using TADBIR's canonical Persian/Arabic/Latin normalizer
 * (unifies ي/ی, ك/ک, ة/ه, Persian/Arabic numerals, ZWNJ, and Latin casing).
 */
export function filterSelectOptions<T extends SelectableOptionLike>(
  options: readonly T[],
  query: string
): T[] {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return [...options];
  return options.filter((opt) => {
    const labelHit = normalizeSearchText(opt.label).includes(normalizedQuery);
    if (labelHit) return true;
    if (opt.description) {
      return normalizeSearchText(opt.description).includes(normalizedQuery);
    }
    return false;
  });
}

/**
 * Returns the first non-disabled option index, or -1 if no enabled options exist.
 */
export function getFirstEnabledOptionIndex<T extends SelectableOptionLike>(
  options: readonly T[]
): number {
  return options.findIndex((opt) => !opt.disabled);
}

/**
 * Returns the last non-disabled option index, or -1 if no enabled options exist.
 */
export function getLastEnabledOptionIndex<T extends SelectableOptionLike>(
  options: readonly T[]
): number {
  for (let i = options.length - 1; i >= 0; i -= 1) {
    if (!options[i].disabled) return i;
  }
  return -1;
}

/**
 * Moves highlight forward (1) or backward (-1), skipping disabled options and wrapping cleanly.
 * Returns -1 when all options are disabled or the list is empty.
 */
export function getNextEnabledOptionIndex<T extends SelectableOptionLike>(
  options: readonly T[],
  currentIndex: number,
  direction: 1 | -1
): number {
  const len = options.length;
  if (len === 0) return -1;
  const start = currentIndex < 0 || currentIndex >= len ? (direction === 1 ? -1 : len) : currentIndex;
  for (let step = 1; step <= len; step += 1) {
    const candidate = (start + direction * step + len * 2) % len;
    if (!options[candidate].disabled) {
      return candidate;
    }
  }
  return -1;
}

/**
 * Strictly distinguishes loading, error, genuinely empty option catalogs, and
 * search queries that produced zero matches.
 */
export function getSelectEmptyState(params: {
  totalOptionsCount: number;
  filteredOptionsCount: number;
  loading?: boolean;
  errorMessage?: string | null;
}): SelectEmptyStateKind {
  if (params.loading) return 'loading';
  if (params.errorMessage) return 'error';
  if (params.totalOptionsCount === 0) return 'empty-catalog';
  if (params.filteredOptionsCount === 0) return 'no-matches';
  return 'has-options';
}

/**
 * Clamps floating panel width so dropdowns and date/time pickers never overflow
 * narrow mobile viewports (e.g. 390px) while maintaining comfortable padding.
 */
export function clampFloatingPanelWidth(
  desiredWidth: number,
  viewportWidth: number,
  margin = 10
): number {
  const maxAllowed = Math.max(120, viewportWidth - margin * 2);
  return Math.min(desiredWidth, maxAllowed);
}

export const DEFAULT_REQUIRED_SELECT_MESSAGE = 'انتخاب این مورد الزامی است.';

/**
 * Pure validation helper for UI-032 required selector constraint enforcement.
 * - Optional selectors never fail required validation.
 * - Disabled required selectors are exempt from submission blocking (matches HTML5 constraint validation).
 * - Never auto-selects an option; empty/whitespace values fail with the configured Persian message.
 */
export function evaluateRequiredSelectValidity(params: {
  required?: boolean;
  disabled?: boolean;
  value: string;
  requiredMessage?: string;
}): { valid: boolean; message: string | null } {
  if (!params.required || params.disabled) {
    return { valid: true, message: null };
  }
  const normalized = params.value.trim();
  if (normalized.length === 0) {
    return {
      valid: false,
      message: params.requiredMessage?.trim() || DEFAULT_REQUIRED_SELECT_MESSAGE,
    };
  }
  return { valid: true, message: null };
}
