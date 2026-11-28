import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBugReportForCopy,
  generateBugTrackingCode,
  nextBugReportStatus,
  parseStoredBugReports,
  validateBugReportInput,
  type BugReportRecord,
} from './bugReports';

test('generateBugTrackingCode increments sequentially with safe bounds', () => {
  assert.equal(generateBugTrackingCode(0), 'BUG-1404-101');
  assert.equal(generateBugTrackingCode(4), 'BUG-1404-105');
  assert.equal(generateBugTrackingCode(-3), 'BUG-1404-101');
});

test('validateBugReportInput rejects short titles/descriptions and accepts valid input', () => {
  assert.equal(validateBugReportInput({ title: 'خطا', description: 'توضیح کامل خطای سامانه' }).valid, false);
  assert.equal(validateBugReportInput({ title: 'خطای ثبت فاکتور', description: 'کوتاه' }).valid, false);
  assert.equal(
    validateBugReportInput({
      title: 'تداخل ستون در صفحه محصولات',
      description: 'در عرض تبلت دکمه ویرایش کمی از کادر جدول بیرون می‌زند.',
    }).valid,
    true
  );
});

test('formatBugReportForCopy includes diagnostics and steps only when enabled', () => {
  const sample: BugReportRecord = {
    id: 'bug-1',
    trackingCode: 'BUG-1404-101',
    title: 'کندی بارگذاری فیلتر انبار',
    description: 'پس از انتخاب انبار کرج حدود ۳ ثانیه تأخیر دیده می‌شود.',
    stepsToReproduce: '۱. ورود به صفحه انبار\n۲. انتخاب انبار کرج',
    category: 'performance',
    severity: 'high',
    status: 'open',
    includeDiagnostics: true,
    diagnostics: {
      routePath: '/inventory',
      pageTitle: 'موجودی و کاردکس انبار',
      themeMode: 'dark',
      viewport: '1440×900',
      reporterName: 'سعید محمدی',
      capturedAtJalali: '۱۴۰۴/۰۸/۲۱',
    },
    createdAtJalali: '۱۴۰۴/۰۸/۲۱',
    createdAtTime: '۱۱:۲۰',
  };

  const fullText = formatBugReportForCopy(sample);
  assert.ok(fullText.includes('[BUG-1404-101]'));
  assert.ok(fullText.includes('/inventory'));
  assert.ok(fullText.includes('مراحل بازتولید:'));
  assert.ok(fullText.includes('تاریک (Dark)'));

  const minimalText = formatBugReportForCopy({ ...sample, includeDiagnostics: false, stepsToReproduce: '' });
  assert.ok(!minimalText.includes('اطلاعات فنی صفحه:'));
  assert.ok(!minimalText.includes('مراحل بازتولید:'));
});

test('parseStoredBugReports safely ignores malformed JSON and invalid items', () => {
  assert.deepEqual(parseStoredBugReports(null), []);
  assert.deepEqual(parseStoredBugReports('{bad-json'), []);
  assert.deepEqual(parseStoredBugReports(JSON.stringify([{ foo: 'bar' }])), []);
  assert.equal(nextBugReportStatus('open'), 'investigating');
  assert.equal(nextBugReportStatus('investigating'), 'resolved');
  assert.equal(nextBugReportStatus('resolved'), 'open');
});
