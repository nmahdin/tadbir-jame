import {
  formatJalaliDate,
  isoDateToJalali,
  jalaliPartsToIso,
  parseJalaliDate,
} from '../../domain/jalali';
import { toPersianDigits } from '../../core/logic/platformRules';
import type {
  AttendanceRecord,
  EmploymentContract,
  PerformanceReview,
} from './types';

/**
 * Converts an ISO date string (YYYY-MM-DD) stored in HRM rules/state into a
 * Jalali formatted string (e.g., "۱۴۰۵/۰۱/۲۶") for JalaliDatePicker.
 */
export function isoToJalaliInputValue(iso: string | null | undefined): string {
  if (!iso || !iso.trim()) return '';
  const j = isoDateToJalali(iso);
  if (!j) {
    const parsedJalali = parseJalaliDate(iso);
    return parsedJalali
      ? formatJalaliDate(parsedJalali.year, parsedJalali.month, parsedJalali.day)
      : '';
  }
  return formatJalaliDate(j.year, j.month, j.day);
}

/**
 * Converts a Jalali date string selected in JalaliDatePicker (e.g., "۱۴۰۵/۰۱/۲۶")
 * back into canonical ISO format (YYYY-MM-DD) for HRM business rules.
 */
export function jalaliInputValueToIso(jalali: string | null | undefined): string {
  if (!jalali || !jalali.trim()) return '';
  const parsed = parseJalaliDate(jalali);
  if (!parsed) return '';
  return jalaliPartsToIso(parsed.year, parsed.month, parsed.day);
}

/**
 * Formats an HRM ISO date string for Persian Shamsi display.
 */
export function formatHrmDateJalali(
  iso: string | null | undefined,
  fallback = '—'
): string {
  if (!iso || !iso.trim()) return fallback;
  const converted = isoToJalaliInputValue(iso);
  if (converted) return converted;
  return toPersianDigits(iso);
}

export interface Employee360Metrics {
  activeContractNumber: string | null;
  activeContractEndJalali: string | null;
  totalContractsCount: number;
  totalAvailableLeaveDays: number;
  recordedAttendanceHours: number;
  attendanceRecordsCount: number;
  latestReviewScorePercent: number | null;
  reviewsCount: number;
}

/**
 * Pure aggregator computing the 4 headline 360° KPI cards on an Employee's profile.
 */
export function buildEmployee360Metrics(params: {
  contracts: EmploymentContract[];
  availableLeaveDaysByType: number[];
  attendanceRecords: AttendanceRecord[];
  reviews: PerformanceReview[];
  authoritativeScoresByReviewId: Record<string, number | null>;
}): Employee360Metrics {
  const activeContract =
    params.contracts.find((c) => c.status === 'active') ?? params.contracts[0] ?? null;

  const totalAvailableLeaveDays = params.availableLeaveDaysByType.reduce(
    (sum, d) => sum + (Number.isFinite(d) ? d : 0),
    0
  );

  const totalMinutes = params.attendanceRecords.reduce(
    (sum, r) => sum + Math.max(0, r.workedMinutes || 0),
    0
  );
  const recordedAttendanceHours = Math.round((totalMinutes / 60) * 10) / 10;

  const sortedReviews = [...params.reviews].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
  const latestReview = sortedReviews[0] ?? null;
  const latestReviewScorePercent = latestReview
    ? params.authoritativeScoresByReviewId[latestReview.id] ??
      latestReview.weightedScorePercent ??
      null
    : null;

  return {
    activeContractNumber: activeContract?.contractNumber ?? null,
    activeContractEndJalali: activeContract
      ? activeContract.endDate
        ? formatHrmDateJalali(activeContract.endDate)
        : 'نامحدود'
      : null,
    totalContractsCount: params.contracts.length,
    totalAvailableLeaveDays: Math.round(totalAvailableLeaveDays * 10) / 10,
    recordedAttendanceHours,
    attendanceRecordsCount: params.attendanceRecords.length,
    latestReviewScorePercent,
    reviewsCount: params.reviews.length,
  };
}
