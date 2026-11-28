/**
 * Pure Jalali (Shamsi) Calendar Engine for Persian RTL Date Pickers & Filtering.
 * Zero external runtime dependencies; deterministic and unit-tested.
 */

import { toEnglishDigits, toPersianDigits } from './formatters';

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const JALALI_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;

export const CURRENT_JALALI_TODAY = '۱۴۰۴/۰۸/۲۱';

export interface JalaliDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

/**
 * Official Iranian 33-year Jalali leap year check (exact for 1244..1472 Shamsi, including 1399, 1403, 1408).
 */
const JALALI_LEAP_REMAINDERS_33 = new Set([1, 5, 9, 13, 17, 22, 26, 30]);

export function isJalaliLeapYear(jy: number): boolean {
  const rem = ((jy % 33) + 33) % 33;
  return JALALI_LEAP_REMAINDERS_33.has(rem);
}

export function getJalaliMonthDays(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

/**
 * Converts a Jalali date to Julian Day Number synchronized with the official Iranian 33-year leap calendar.
 * Anchor: 1403/01/01 (Nowruz 1403) === 2024-03-20 === JDN 2460390.
 */
const JDN_FARVARDIN_1_1403 = 2460390;

export function jalaliToJdn(jy: number, jm: number, jd: number): number {
  let jdn = JDN_FARVARDIN_1_1403;
  if (jy > 1403) {
    for (let y = 1403; y < jy; y += 1) {
      jdn += isJalaliLeapYear(y) ? 366 : 365;
    }
  } else if (jy < 1403) {
    for (let y = jy; y < 1403; y += 1) {
      jdn -= isJalaliLeapYear(y) ? 366 : 365;
    }
  }
  const dayOffsetInYear = (jm <= 7 ? (jm - 1) * 31 : (jm - 1) * 30 + 6) + (jd - 1);
  return jdn + dayOffsetInYear;
}

/**
 * Returns 0 for Saturday (شنبه) through 6 for Friday (جمعه).
 */
export function getJalaliWeekdayIndex(jy: number, jm: number, jd: number): number {
  const jdn = jalaliToJdn(jy, jm, jd);
  // JDN 0 was Monday; Saturday is (jdn + 2) % 7
  return ((jdn + 2) % 7 + 7) % 7;
}

export function getJalaliMonthFirstWeekday(jy: number, jm: number): number {
  return getJalaliWeekdayIndex(jy, jm, 1);
}

export function parseJalaliDate(raw: string | null | undefined): JalaliDateParts | null {
  if (!raw) return null;
  const normalized = toEnglishDigits(raw.trim()).replace(/-/g, '/');
  const match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return null;
  const maxDay = getJalaliMonthDays(year, month);
  if (day < 1 || day > maxDay) return null;
  return { year, month, day };
}

export function formatJalaliDate(year: number, month: number, day: number): string {
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return toPersianDigits(`${year}/${m}/${d}`);
}

export function compareJalaliDates(a: string, b: string): number {
  const pa = parseJalaliDate(a);
  const pb = parseJalaliDate(b);
  if (!pa || !pb) return a.localeCompare(b);
  if (pa.year !== pb.year) return pa.year - pb.year;
  if (pa.month !== pb.month) return pa.month - pb.month;
  return pa.day - pb.day;
}

export function diffJalaliDays(fromJalali: string, toJalali: string): number {
  const pf = parseJalaliDate(fromJalali);
  const pt = parseJalaliDate(toJalali);
  if (!pf || !pt) return 0;
  return jalaliToJdn(pt.year, pt.month, pt.day) - jalaliToJdn(pf.year, pf.month, pf.day);
}

export function isJalaliDateInRange(
  date: string,
  fromDate?: string | null,
  toDate?: string | null
): boolean {
  if (fromDate && parseJalaliDate(fromDate) && compareJalaliDates(date, fromDate) < 0) {
    return false;
  }
  if (toDate && parseJalaliDate(toDate) && compareJalaliDates(date, toDate) > 0) {
    return false;
  }
  return true;
}

export function addJalaliDays(dateStr: string, offsetDays: number): string {
  const parts = parseJalaliDate(dateStr);
  if (!parts) return dateStr;
  let { year, month, day } = parts;
  let remaining = offsetDays;

  while (remaining > 0) {
    const daysInMonth = getJalaliMonthDays(year, month);
    if (day + remaining <= daysInMonth) {
      day += remaining;
      remaining = 0;
    } else {
      remaining -= daysInMonth - day + 1;
      day = 1;
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
  }

  while (remaining < 0) {
    if (day + remaining >= 1) {
      day += remaining;
      remaining = 0;
    } else {
      remaining += day;
      month -= 1;
      if (month < 1) {
        month = 12;
        year -= 1;
      }
      day = getJalaliMonthDays(year, month);
    }
  }

  return formatJalaliDate(year, month, day);
}

/* ==================== Bidirectional Gregorian ↔ Jalali (JDN) Conversion ==================== */

export interface GregorianDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export const GREGORIAN_MONTHS_FA = [
  'ژانویه',
  'فوریه',
  'مارس',
  'آوریل',
  'مه',
  'ژوئن',
  'ژوئیه',
  'اوت',
  'سپتامبر',
  'اکتبر',
  'نوامبر',
  'دسامبر',
] as const;

export function gregorianToJdn(gy: number, gm: number, gd: number): number {
  const a = Math.floor((14 - gm) / 12);
  const y = gy + 4800 - a;
  const m = gm + 12 * a - 3;
  return (
    gd +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): GregorianDateParts {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

export function jdnToJalali(jdn: number): JalaliDateParts {
  const g = jdnToGregorian(jdn);
  let jy = g.year - 621;
  // Find Farvardin 1 JDN for candidate Jalali year
  let far1 = jalaliToJdn(jy, 1, 1);
  if (jdn < far1) {
    jy -= 1;
    far1 = jalaliToJdn(jy, 1, 1);
  } else {
    const nextFar1 = jalaliToJdn(jy + 1, 1, 1);
    if (jdn >= nextFar1) {
      jy += 1;
      far1 = nextFar1;
    }
  }
  const dayOfYear = jdn - far1; // 0-indexed
  let jm: number;
  let jd: number;
  if (dayOfYear < 186) {
    jm = 1 + Math.floor(dayOfYear / 31);
    jd = 1 + (dayOfYear % 31);
  } else {
    const rem = dayOfYear - 186;
    jm = 7 + Math.floor(rem / 30);
    jd = 1 + (rem % 30);
  }
  return { year: jy, month: jm, day: jd };
}

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDateParts {
  return jdnToJalali(gregorianToJdn(gy, gm, gd));
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): GregorianDateParts {
  return jdnToGregorian(jalaliToJdn(jy, jm, jd));
}

export function parseIsoDate(raw: string | null | undefined): GregorianDateParts | null {
  if (!raw) return null;
  const clean = toEnglishDigits(raw.trim()).slice(0, 10);
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const maxDays = getGregorianMonthDays(year, month);
  if (day > maxDays) return null;
  return { year, month, day };
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getGregorianMonthDays(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function getGregorianMonthFirstWeekdaySat0(year: number, month: number): number {
  // Returns 0 = Saturday .. 6 = Friday to match Persian RTL calendar grid
  const jdn = gregorianToJdn(year, month, 1);
  return ((jdn + 2) % 7 + 7) % 7;
}

export function isoDateToJalali(iso: string | null | undefined): JalaliDateParts | null {
  const g = parseIsoDate(iso);
  if (!g) return null;
  return gregorianToJalali(g.year, g.month, g.day);
}

export function jalaliPartsToIso(jy: number, jm: number, jd: number): string {
  const g = jalaliToGregorian(jy, jm, jd);
  return formatIsoDate(g.year, g.month, g.day);
}

export function formatIsoAsJalaliLabel(iso: string | null | undefined): string {
  const j = isoDateToJalali(iso);
  if (!j) return iso ? toPersianDigits(iso) : '';
  return formatJalaliDate(j.year, j.month, j.day);
}

