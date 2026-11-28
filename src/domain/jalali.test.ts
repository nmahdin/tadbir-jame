import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIsoAsJalaliLabel,
  gregorianToJalali,
  isoDateToJalali,
  jalaliPartsToIso,
  jalaliToGregorian,
  parseIsoDate,
} from './jalali';

test('Gregorian <-> Jalali round-trip across leap and non-leap years', () => {
  const sampleDates = [
    '2025-03-21', // 1404/01/01 (Nowruz 1404)
    '2026-03-20', // 1404/12/29
    '2026-03-21', // 1405/01/01 (Nowruz 1405)
    '2026-11-28', // 1405/09/07
    '2024-03-20', // 1403/01/01 (1403 leap year)
    '2025-03-20', // 1403/12/30 (leap Esfand 30!)
  ];

  for (const iso of sampleDates) {
    const g = parseIsoDate(iso);
    assert.ok(g, `Should parse ${iso}`);
    const j = gregorianToJalali(g.year, g.month, g.day);
    const back = jalaliPartsToIso(j.year, j.month, j.day);
    assert.equal(back, iso, `Round-trip failed for ${iso} -> ${j.year}/${j.month}/${j.day}`);
  }
});

test('Known historical anchor dates match official Iranian calendar', () => {
  // 2025-03-20 is 1403/12/30 (leap Esfand)
  const leapEnd = isoDateToJalali('2025-03-20');
  assert.deepEqual(leapEnd, { year: 1403, month: 12, day: 30 });

  // 2025-03-21 is 1404/01/01
  const nowruz1404 = isoDateToJalali('2025-03-21');
  assert.deepEqual(nowruz1404, { year: 1404, month: 1, day: 1 });

  // 1405/09/07 -> 2026-11-28
  const g = jalaliToGregorian(1405, 9, 7);
  assert.deepEqual(g, { year: 2026, month: 11, day: 28 });

  assert.equal(formatIsoAsJalaliLabel('2026-11-28'), '۱۴۰۵/۰۹/۰۷');
});
