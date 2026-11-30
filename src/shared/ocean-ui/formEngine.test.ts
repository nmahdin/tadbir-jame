import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildScopedDraftStorageKey,
  clearScopedFormDraft,
  createSubmitGuard,
  isFormDirty,
  readScopedFormDraft,
  resolveRecordLookup,
  validateFormFields,
  writeScopedFormDraft,
  type FormFieldDescriptor,
} from './formEngine';

interface SampleContactDraft extends Record<string, unknown> {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  expectedValue: string;
  website: string;
  followUpDate: string;
}

const CONTACT_DESCRIPTORS: FormFieldDescriptor<SampleContactDraft>[] = [
  { name: 'firstName', label: 'نام', fieldId: 'c-first', required: true, minLength: 2 },
  { name: 'lastName', label: 'نام خانوادگی', fieldId: 'c-last', required: true },
  { name: 'email', label: 'ایمیل', fieldId: 'c-email', kind: 'email', sectionId: 'contact-methods' },
  { name: 'phone', label: 'شماره تماس', fieldId: 'c-phone', kind: 'phone', sectionId: 'contact-methods' },
  { name: 'expectedValue', label: 'ارزش برآوردی', fieldId: 'c-val', kind: 'number', min: 0 },
  { name: 'website', label: 'وب‌سایت', fieldId: 'c-web', kind: 'url', sectionId: 'extra-info' },
  { name: 'followUpDate', label: 'تاریخ پیگیری', fieldId: 'c-date', kind: 'isoDate', sectionId: 'extra-info' },
];

test('validateFormFields enforces required, format, number range, cross-field rules, and orders focus target', () => {
  const result = validateFormFields<SampleContactDraft>(
    {
      firstName: ' ',
      lastName: 'رضایی',
      email: 'invalid-email',
      phone: '123',
      expectedValue: '-500',
      website: 'ftp://bad.ir',
      followUpDate: '2026-02-31',
    },
    CONTACT_DESCRIPTORS
  );

  assert.equal(result.valid, false);
  assert.equal(result.firstInvalidFieldId, 'c-first');
  assert.ok(result.errorsByField.firstName);
  assert.equal(result.errorsByField.lastName, undefined);
  assert.ok(result.errorsByField.email);
  assert.ok(result.errorsByField.phone);
  assert.ok(result.errorsByField.expectedValue);
  assert.ok(result.errorsByField.website);
  assert.ok(result.errorsByField.followUpDate);
  assert.deepEqual(result.sectionsToExpand, ['contact-methods', 'extra-info']);
});

test('validateFormFields passes valid Persian/LTR inputs and reports collapsed error sections cleanly', () => {
  const valid = validateFormFields<SampleContactDraft>(
    {
      firstName: 'سارا',
      lastName: 'احمدی',
      email: 'sara@tadbir.ir',
      phone: '۰۹۱۲۳۴۵۶۷۸۹',
      expectedValue: '25000000',
      website: 'https://tadbir.ir',
      followUpDate: '2026-11-30',
    },
    CONTACT_DESCRIPTORS
  );

  assert.equal(valid.valid, true);
  assert.equal(valid.orderedErrors.length, 0);
  assert.equal(valid.firstInvalidFieldId, null);

  // When only an optional collapsed section field is invalid, firstInvalidFieldId & sectionsToExpand target it
  const collapsedOnly = validateFormFields<SampleContactDraft>(
    {
      firstName: 'سارا',
      lastName: 'احمدی',
      email: 'bad',
      phone: '',
      expectedValue: '',
      website: '',
      followUpDate: '',
    },
    CONTACT_DESCRIPTORS
  );
  assert.equal(collapsedOnly.valid, false);
  assert.equal(collapsedOnly.firstInvalidFieldId, 'c-email');
  assert.deepEqual(collapsedOnly.sectionsToExpand, ['contact-methods']);
});

test('isFormDirty treats null/undefined/empty consistently and detects real changes', () => {
  const initial: { name: string; note?: string; tags: string[] } = {
    name: 'آریا',
    note: '',
    tags: ['vip'],
  };
  assert.equal(isFormDirty(initial, { name: 'آریا', note: undefined, tags: ['vip'] }), false);
  assert.equal(isFormDirty(initial, { name: 'آریا پارس', note: '', tags: ['vip'] }), true);
  assert.equal(isFormDirty(initial, { name: 'آریا', note: '', tags: ['vip', 'b2b'] }), true);
});

test('createSubmitGuard prevents concurrent duplicate submits and unlocks after recoverable failure', async () => {
  const guard = createSubmitGuard();
  let calls = 0;

  let resolveFirst!: () => void;
  const firstPromise = guard.run(
    () =>
      new Promise<string>((resolve) => {
        calls += 1;
        resolveFirst = () => resolve('created');
      })
  );

  // Second rapid click while first is still running must be ignored
  const secondResult = await guard.run(async () => {
    calls += 1;
    return 'duplicate';
  });
  assert.equal(secondResult.executed, false);
  assert.equal(calls, 1);

  resolveFirst();
  const firstResult = await firstPromise;
  assert.equal(firstResult.executed, true);
  assert.equal(firstResult.result, 'created');
  assert.equal(guard.isSubmitting, false);

  // Recoverable failure releases lock so user can retry
  const failed = await guard.run(async () => {
    throw new Error('network');
  });
  assert.equal(failed.executed, true);
  assert.equal(guard.isSubmitting, false);

  const retried = await guard.run(async () => 'ok-after-retry');
  assert.equal(retried.executed, true);
  assert.equal(retried.result, 'ok-after-retry');
});

test('scoped form drafts isolate by userId, workspaceId, formScope, and recordId', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };

  writeScopedFormDraft({
    storage: mockStorage,
    userId: 'user-1',
    workspaceId: 'ws-a',
    formScope: 'crm-lead',
    recordId: 'lead-9',
    values: { title: 'پیش‌نویس سرنخ' },
  });

  // Same user & workspace reads draft
  assert.deepEqual(
    readScopedFormDraft({
      storage: mockStorage,
      userId: 'user-1',
      workspaceId: 'ws-a',
      formScope: 'crm-lead',
      recordId: 'lead-9',
    }),
    { title: 'پیش‌نویس سرنخ' }
  );

  // Different user or workspace never sees draft
  assert.equal(
    readScopedFormDraft({
      storage: mockStorage,
      userId: 'user-2',
      workspaceId: 'ws-a',
      formScope: 'crm-lead',
      recordId: 'lead-9',
    }),
    null
  );
  assert.equal(
    readScopedFormDraft({
      storage: mockStorage,
      userId: 'user-1',
      workspaceId: 'ws-b',
      formScope: 'crm-lead',
      recordId: 'lead-9',
    }),
    null
  );

  // Even tampered storage key cannot cross-read mismatched metadata
  const tamperedKey = buildScopedDraftStorageKey({
    userId: 'user-2',
    workspaceId: 'ws-a',
    formScope: 'crm-lead',
    recordId: 'lead-9',
  });
  mockStorage.setItem(
    tamperedKey,
    JSON.stringify({
      userId: 'user-1',
      workspaceId: 'ws-a',
      formScope: 'crm-lead',
      recordId: 'lead-9',
      updatedAtIso: '2026-11-30T00:00:00Z',
      values: { title: 'leaked' },
    })
  );
  assert.equal(
    readScopedFormDraft({
      storage: mockStorage,
      userId: 'user-2',
      workspaceId: 'ws-a',
      formScope: 'crm-lead',
      recordId: 'lead-9',
    }),
    null
  );

  clearScopedFormDraft({
    storage: mockStorage,
    userId: 'user-1',
    workspaceId: 'ws-a',
    formScope: 'crm-lead',
    recordId: 'lead-9',
  });
  assert.equal(
    readScopedFormDraft({
      storage: mockStorage,
      userId: 'user-1',
      workspaceId: 'ws-a',
      formScope: 'crm-lead',
      recordId: 'lead-9',
    }),
    null
  );
});

test('resolveRecordLookup returns not_found or restricted instead of falling back to record[0]', () => {
  const list = [{ id: 'rec-1', title: 'اول' }, { id: 'rec-2', title: 'دوم' }];

  assert.deepEqual(resolveRecordLookup(list, 'missing-id', true), {
    status: 'not_found',
    record: null,
  });
  assert.deepEqual(resolveRecordLookup(list, undefined, true), {
    status: 'not_found',
    record: null,
  });
  assert.deepEqual(resolveRecordLookup(list, 'rec-1', false), {
    status: 'restricted',
    record: null,
  });
  assert.deepEqual(resolveRecordLookup(list, 'rec-2', true), {
    status: 'ready',
    record: list[1],
  });
});
