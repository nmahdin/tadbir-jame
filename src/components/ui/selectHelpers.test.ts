import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampFloatingPanelWidth,
  DEFAULT_REQUIRED_SELECT_MESSAGE,
  evaluateRequiredSelectValidity,
  filterSelectOptions,
  getFirstEnabledOptionIndex,
  getLastEnabledOptionIndex,
  getNextEnabledOptionIndex,
  getSelectEmptyState,
  type SelectableOptionLike,
} from './selectHelpers';

const SAMPLE_OPTIONS: SelectableOptionLike[] = [
  { value: 'a', label: 'کسب‌وکار کوچک', description: 'ویژه تیم‌های تازه' },
  { value: 'b', label: 'گزینه غیرفعال', disabled: true },
  { value: 'c', label: 'پشتیبانی تخصصی یکپارچه' },
  { value: 'd', label: 'غیرفعال انتهایی', disabled: true },
];

test('filterSelectOptions normalizes Arabic/Persian yeh & kaf and searches descriptions', () => {
  const kafHits = filterSelectOptions(SAMPLE_OPTIONS, 'كسب');
  assert.deepEqual(
    kafHits.map((o) => o.value),
    ['a']
  );

  const yehHits = filterSelectOptions(SAMPLE_OPTIONS, 'پشتيباني');
  assert.deepEqual(
    yehHits.map((o) => o.value),
    ['c']
  );

  const descHits = filterSelectOptions(SAMPLE_OPTIONS, 'تازه');
  assert.deepEqual(
    descHits.map((o) => o.value),
    ['a']
  );

  assert.equal(filterSelectOptions(SAMPLE_OPTIONS, '   ').length, SAMPLE_OPTIONS.length);
});

test('keyboard navigation helpers skip disabled options cleanly on ArrowDown, ArrowUp, Home, and End', () => {
  assert.equal(getFirstEnabledOptionIndex(SAMPLE_OPTIONS), 0);
  assert.equal(getLastEnabledOptionIndex(SAMPLE_OPTIONS), 2);

  assert.equal(getNextEnabledOptionIndex(SAMPLE_OPTIONS, 0, 1), 2);
  assert.equal(getNextEnabledOptionIndex(SAMPLE_OPTIONS, 2, 1), 0);
  assert.equal(getNextEnabledOptionIndex(SAMPLE_OPTIONS, 0, -1), 2);
  assert.equal(getNextEnabledOptionIndex(SAMPLE_OPTIONS, 2, -1), 0);

  const allDisabled: SelectableOptionLike[] = [
    { value: 'x', label: 'X', disabled: true },
    { value: 'y', label: 'Y', disabled: true },
  ];
  assert.equal(getFirstEnabledOptionIndex(allDisabled), -1);
  assert.equal(getLastEnabledOptionIndex(allDisabled), -1);
  assert.equal(getNextEnabledOptionIndex(allDisabled, 0, 1), -1);
});

test('getSelectEmptyState distinguishes loading, error, empty-catalog, and no-matches', () => {
  assert.equal(
    getSelectEmptyState({ totalOptionsCount: 0, filteredOptionsCount: 0, loading: true }),
    'loading'
  );
  assert.equal(
    getSelectEmptyState({
      totalOptionsCount: 0,
      filteredOptionsCount: 0,
      errorMessage: 'خطای شبکه',
    }),
    'error'
  );
  assert.equal(
    getSelectEmptyState({ totalOptionsCount: 0, filteredOptionsCount: 0 }),
    'empty-catalog'
  );
  assert.equal(
    getSelectEmptyState({ totalOptionsCount: 5, filteredOptionsCount: 0 }),
    'no-matches'
  );
  assert.equal(
    getSelectEmptyState({ totalOptionsCount: 5, filteredOptionsCount: 2 }),
    'has-options'
  );
});

test('clampFloatingPanelWidth prevents mobile viewport overflow at 390px', () => {
  assert.equal(clampFloatingPanelWidth(312, 390, 10), 312);
  assert.equal(clampFloatingPanelWidth(420, 390, 10), 370);
  assert.equal(clampFloatingPanelWidth(280, 320, 12), 280);
  assert.equal(clampFloatingPanelWidth(350, 320, 12), 296);
});

test('evaluateRequiredSelectValidity enforces UI-032 required validation cleanly', () => {
  // Required + empty fails with default Persian message
  assert.deepEqual(
    evaluateRequiredSelectValidity({ required: true, value: '' }),
    { valid: false, message: DEFAULT_REQUIRED_SELECT_MESSAGE }
  );

  // Required + whitespace-only fails without auto-selecting
  assert.deepEqual(
    evaluateRequiredSelectValidity({ required: true, value: '   ' }),
    { valid: false, message: DEFAULT_REQUIRED_SELECT_MESSAGE }
  );

  // Required + custom message uses trimmed custom message
  assert.deepEqual(
    evaluateRequiredSelectValidity({
      required: true,
      value: '',
      requiredMessage: '  لطفاً نوع پرونده را مشخص کنید.  ',
    }),
    { valid: false, message: 'لطفاً نوع پرونده را مشخص کنید.' }
  );

  // Required + non-empty passes
  assert.deepEqual(
    evaluateRequiredSelectValidity({ required: true, value: 'opt-1' }),
    { valid: true, message: null }
  );

  // Optional + empty passes
  assert.deepEqual(
    evaluateRequiredSelectValidity({ required: false, value: '' }),
    { valid: true, message: null }
  );

  // Disabled required + empty is exempt per HTML5 constraint validation
  assert.deepEqual(
    evaluateRequiredSelectValidity({ required: true, disabled: true, value: '' }),
    { valid: true, message: null }
  );
});

