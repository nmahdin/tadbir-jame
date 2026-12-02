import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEmployee360Metrics,
  formatHrmDateJalali,
  isoToJalaliInputValue,
  jalaliInputValueToIso,
} from './hrmDateBridge';
import type { AttendanceRecord, EmploymentContract, PerformanceReview } from './types';

test('ISO <-> Jalali conversion round-trips accurately including leap year boundary', () => {
  const cases = [
    { iso: '2024-03-20', jalali: '۱۴۰۳/۰۱/۰۱' },
    { iso: '2025-03-20', jalali: '۱۴۰۳/۱۲/۳۰' }, // 1403 is a leap year
    { iso: '2026-06-15', jalali: '۱۴۰۵/۰۳/۲۵' },
  ];

  for (const c of cases) {
    assert.equal(isoToJalaliInputValue(c.iso), c.jalali);
    assert.equal(jalaliInputValueToIso(c.jalali), c.iso);
    assert.equal(formatHrmDateJalali(c.iso), c.jalali);
  }
});

test('date bridge handles empty and invalid dates safely', () => {
  assert.equal(isoToJalaliInputValue(''), '');
  assert.equal(isoToJalaliInputValue(null), '');
  assert.equal(jalaliInputValueToIso(''), '');
  assert.equal(jalaliInputValueToIso('invalid-date'), '');
  assert.equal(formatHrmDateJalali(null, 'نامشخص'), 'نامشخص');
});

test('buildEmployee360Metrics aggregates active contract, leave balance, hours, and latest score', () => {
  const contracts = [
    {
      id: 'ctr-1',
      contractNumber: 'CNT-1405',
      status: 'active',
      endDate: '2026-06-15',
    } as EmploymentContract,
  ];
  const attendanceRecords = [
    { id: 'att-1', workedMinutes: 480 } as AttendanceRecord,
    { id: 'att-2', workedMinutes: 510 } as AttendanceRecord,
  ];
  const reviews = [
    { id: 'rev-old', updatedAt: '2025-06-01', weightedScorePercent: 78 } as PerformanceReview,
    { id: 'rev-new', updatedAt: '2026-03-01', weightedScorePercent: 88 } as PerformanceReview,
  ];

  const metrics = buildEmployee360Metrics({
    contracts,
    availableLeaveDaysByType: [14, 5.5],
    attendanceRecords,
    reviews,
    authoritativeScoresByReviewId: { 'rev-new': 91, 'rev-old': 78 },
  });

  assert.equal(metrics.activeContractNumber, 'CNT-1405');
  assert.equal(metrics.activeContractEndJalali, '۱۴۰۵/۰۳/۲۵');
  assert.equal(metrics.totalAvailableLeaveDays, 19.5);
  assert.equal(metrics.recordedAttendanceHours, 16.5);
  assert.equal(metrics.latestReviewScorePercent, 91);
});
