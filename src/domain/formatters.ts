import type { CurrencyPolicy } from './types';

export const DEFAULT_CURRENCY_POLICY: CurrencyPolicy = {
  displayUnit: 'IRT',
  storageUnit: 'IRT',
  conversionFactorToStorage: 1,
  labelFa: 'تومان',
};

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/**
 * Converts ASCII digits to Persian digits while preserving formatting.
 */
export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

/**
 * Converts Persian or Arabic-Indic digits back to ASCII digits for safe numeric parsing.
 */
export function toEnglishDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/**
 * Parses a Persian or English numeric string into a clean non-negative integer.
 */
export function parseIntegerInput(raw: string): number {
  const cleaned = toEnglishDigits(raw).replace(/[^\d]/g, '');
  if (!cleaned) return 0;
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

/**
 * Formats an integer number with thousands separators in Persian digits.
 */
export function formatPersianNumber(value: number): string {
  const rounded = Math.round(value);
  const abs = Math.abs(rounded);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  const sign = rounded < 0 ? '−' : '';
  return `${sign}${toPersianDigits(formatted)}`;
}

/**
 * Formats an integer Toman amount consistently across tables, summaries, and inputs.
 * Never mixes Rial and Toman inside calculations.
 */
export function formatToman(
  amount: number,
  options: { withUnit?: boolean; policy?: CurrencyPolicy } = {}
): string {
  const { withUnit = true, policy = DEFAULT_CURRENCY_POLICY } = options;
  const formattedNumber = formatPersianNumber(amount);
  return withUnit ? `${formattedNumber} ${policy.labelFa}` : formattedNumber;
}

/**
 * Converts a display Toman integer to backend storage integer using the active currency policy.
 */
export function toBackendCurrencyAmount(
  tomanAmount: number,
  policy: CurrencyPolicy = DEFAULT_CURRENCY_POLICY
): number {
  return Math.round(tomanAmount) * policy.conversionFactorToStorage;
}

/**
 * Formats large Toman amounts compactly for chart axes and compact cards (e.g. ۱۲٫۵ م / ۴۵۰ هزار).
 */
export function formatCompactToman(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '−' : '';
  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '').replace('.', '٫');
    return `${sign}${toPersianDigits(val)} م.ت`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', '٫');
    return `${sign}${toPersianDigits(val)} م`;
  }
  if (abs >= 1_000) {
    const val = Math.round(abs / 1_000);
    return `${sign}${toPersianDigits(val)} هزار`;
  }
  return `${sign}${toPersianDigits(Math.round(abs))}`;
}

