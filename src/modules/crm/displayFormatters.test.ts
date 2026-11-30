import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCrmStageDisplayName } from './displayFormatters';

test('formatCrmStageDisplayName safely localizes (Won)/(Lost) stage tags without touching Persian names', () => {
  assert.equal(formatCrmStageDisplayName('برنده‌شده (Won)'), 'برنده‌شده');
  assert.equal(formatCrmStageDisplayName('ازدست‌رفته (Lost)'), 'ازدست‌رفته');
  assert.equal(formatCrmStageDisplayName('قرارداد موفق (Won)'), 'قرارداد موفق');
  assert.equal(formatCrmStageDisplayName('عدم توافق (Lost)'), 'عدم توافق');
  assert.equal(formatCrmStageDisplayName('Won'), 'برنده‌شده');
  assert.equal(formatCrmStageDisplayName('Lost'), 'ازدست‌رفته');
  assert.equal(formatCrmStageDisplayName('نیازسنجی و دمو'), 'نیازسنجی و دمو');
  assert.equal(formatCrmStageDisplayName('ارائه پیشنهاد'), 'ارائه پیشنهاد');
  assert.equal(formatCrmStageDisplayName('  '), '');
});
