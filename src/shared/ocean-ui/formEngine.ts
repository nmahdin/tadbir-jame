import { toPersianDigits } from '../../core/logic/platformRules';
import { toEnglishDigits } from '../../domain/formatters';

export type FormFieldKind = 'text' | 'email' | 'phone' | 'url' | 'isoDate' | 'number';

export interface FormFieldDescriptor<T extends Record<string, unknown>> {
  name: keyof T & string;
  label: string;
  fieldId: string;
  sectionId?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  kind?: FormFieldKind;
  requiredMessage?: string;
  validate?: (value: unknown, values: T) => string | null;
}

export interface FormValidationIssue {
  field: string;
  fieldId: string;
  label: string;
  message: string;
  sectionId?: string;
}

export interface FormValidationResult {
  valid: boolean;
  errorsByField: Record<string, string>;
  orderedErrors: FormValidationIssue[];
  sectionsToExpand: string[];
  firstInvalidFieldId: string | null;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValueEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'number') return Number.isNaN(value);
  return false;
}

export function isValidEmailFormat(raw: string): boolean {
  const clean = raw.trim();
  if (!clean) return true;
  return EMAIL_REGEX.test(clean);
}

export function isValidPhoneFormat(raw: string): boolean {
  const clean = toEnglishDigits(raw.trim());
  if (!clean) return true;
  if (!/^[+\d\s()-]+$/.test(clean)) return false;
  const digits = clean.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function isValidUrlFormat(raw: string): boolean {
  const clean = raw.trim();
  if (!clean) return true;
  try {
    const url = new URL(clean);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidIsoDateFormat(raw: string): boolean {
  const clean = toEnglishDigits(raw.trim());
  if (!clean) return true;
  if (!ISO_DATE_REGEX.test(clean)) return false;
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateSingleField<T extends Record<string, unknown>>(
  descriptor: FormFieldDescriptor<T>,
  values: T
): string | null {
  const val = values[descriptor.name];
  const empty = isValueEmpty(val);

  if (descriptor.required && empty) {
    return descriptor.requiredMessage ?? `وارد کردن «${descriptor.label}» الزامی است.`;
  }

  if (!empty && typeof val === 'string') {
    const trimmed = val.trim();
    if (descriptor.minLength !== undefined && trimmed.length < descriptor.minLength) {
      return `«${descriptor.label}» باید حداقل ${toPersianDigits(descriptor.minLength)} کاراکتر باشد.`;
    }
    if (descriptor.maxLength !== undefined && trimmed.length > descriptor.maxLength) {
      return `«${descriptor.label}» نباید بیش از ${toPersianDigits(descriptor.maxLength)} کاراکتر باشد.`;
    }
    if (descriptor.kind === 'email' && !isValidEmailFormat(trimmed)) {
      return `قالب ایمیل در «${descriptor.label}» معتبر نیست.`;
    }
    if (descriptor.kind === 'phone' && !isValidPhoneFormat(trimmed)) {
      return `شماره تماس در «${descriptor.label}» معتبر نیست.`;
    }
    if (descriptor.kind === 'url' && !isValidUrlFormat(trimmed)) {
      return `نشانی اینترنتی در «${descriptor.label}» باید با http:// یا https:// شروع شود.`;
    }
    if (descriptor.kind === 'isoDate' && !isValidIsoDateFormat(trimmed)) {
      return `تاریخ انتخاب‌شده در «${descriptor.label}» معتبر نیست.`;
    }
  }

  if (!empty && (descriptor.kind === 'number' || typeof val === 'number')) {
    const num =
      typeof val === 'number'
        ? val
        : Number(toEnglishDigits(String(val)).replace(/[,٬\s]/g, ''));
    if (Number.isNaN(num)) {
      return `مقدار «${descriptor.label}» باید عدد معتبر باشد.`;
    }
    if (descriptor.min !== undefined && num < descriptor.min) {
      return `مقدار «${descriptor.label}» نباید کمتر از ${toPersianDigits(descriptor.min)} باشد.`;
    }
    if (descriptor.max !== undefined && num > descriptor.max) {
      return `مقدار «${descriptor.label}» نباید بیشتر از ${toPersianDigits(descriptor.max)} باشد.`;
    }
  }

  if (descriptor.validate) {
    return descriptor.validate(val, values);
  }

  return null;
}

export function validateFormFields<T extends Record<string, unknown>>(
  values: T,
  descriptors: readonly FormFieldDescriptor<T>[],
  crossRules: readonly ((values: T) => FormValidationIssue | null)[] = []
): FormValidationResult {
  const errorsByField: Record<string, string> = {};
  const orderedErrors: FormValidationIssue[] = [];
  const sectionSet = new Set<string>();

  for (const descriptor of descriptors) {
    const msg = validateSingleField(descriptor, values);
    if (msg) {
      errorsByField[descriptor.name] = msg;
      orderedErrors.push({
        field: descriptor.name,
        fieldId: descriptor.fieldId,
        label: descriptor.label,
        message: msg,
        sectionId: descriptor.sectionId,
      });
      if (descriptor.sectionId) {
        sectionSet.add(descriptor.sectionId);
      }
    }
  }

  for (const rule of crossRules) {
    const issue = rule(values);
    if (issue) {
      if (!errorsByField[issue.field]) {
        errorsByField[issue.field] = issue.message;
      }
      orderedErrors.push(issue);
      if (issue.sectionId) {
        sectionSet.add(issue.sectionId);
      }
    }
  }

  return {
    valid: orderedErrors.length === 0,
    errorsByField,
    orderedErrors,
    sectionsToExpand: Array.from(sectionSet),
    firstInvalidFieldId: orderedErrors[0]?.fieldId ?? null,
  };
}

function normalizeComparable(val: unknown): unknown {
  if (val === undefined || val === null) return '';
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) return val.map(normalizeComparable);
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b)
    );
    const out: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      out[k] = normalizeComparable(v);
    }
    return out;
  }
  return val;
}

function deepEqualNormalized(a: unknown, b: unknown): boolean {
  const na = normalizeComparable(a);
  const nb = normalizeComparable(b);
  if (Object.is(na, nb)) return true;
  if (typeof na !== typeof nb || na === null || nb === null) return false;
  if (Array.isArray(na) && Array.isArray(nb)) {
    if (na.length !== nb.length) return false;
    return na.every((item, idx) => deepEqualNormalized(item, nb[idx]));
  }
  if (typeof na === 'object' && typeof nb === 'object') {
    const keysA = Object.keys(na as Record<string, unknown>);
    const keysB = Object.keys(nb as Record<string, unknown>);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((k) =>
      deepEqualNormalized(
        (na as Record<string, unknown>)[k],
        (nb as Record<string, unknown>)[k]
      )
    );
  }
  return false;
}

export function isFormDirty<T>(initialValues: T, currentValues: T): boolean {
  return !deepEqualNormalized(initialValues, currentValues);
}

export interface SubmitGuard {
  readonly isSubmitting: boolean;
  run: <R>(task: () => Promise<R> | R) => Promise<{ executed: boolean; result?: R; error?: unknown }>;
}

export function createSubmitGuard(): SubmitGuard {
  let locked = false;
  return {
    get isSubmitting() {
      return locked;
    },
    async run<R>(task: () => Promise<R> | R) {
      if (locked) {
        return { executed: false };
      }
      locked = true;
      try {
        const result = await task();
        return { executed: true, result };
      } catch (error) {
        return { executed: true, error };
      } finally {
        locked = false;
      }
    },
  };
}

export interface ScopedFormDraft<T> {
  userId: string;
  workspaceId: string;
  formScope: string;
  recordId: string | null;
  updatedAtIso: string;
  values: T;
}

export function buildScopedDraftStorageKey(params: {
  userId: string;
  workspaceId: string;
  formScope: string;
  recordId?: string | null;
}): string {
  return `tadbir_form_draft_v1:${params.userId}:${params.workspaceId}:${params.formScope}:${params.recordId ?? 'new'}`;
}

export function readScopedFormDraft<T>(params: {
  storage?: Pick<Storage, 'getItem'> | null;
  userId: string;
  workspaceId: string;
  formScope: string;
  recordId?: string | null;
}): T | null {
  const storage = params.storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!storage) return null;
  const key = buildScopedDraftStorageKey(params);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ScopedFormDraft<T>;
    if (
      parsed.userId !== params.userId ||
      parsed.workspaceId !== params.workspaceId ||
      parsed.formScope !== params.formScope ||
      (parsed.recordId ?? null) !== (params.recordId ?? null)
    ) {
      return null;
    }
    return parsed.values ?? null;
  } catch {
    return null;
  }
}

export function writeScopedFormDraft<T>(params: {
  storage?: Pick<Storage, 'setItem'> | null;
  userId: string;
  workspaceId: string;
  formScope: string;
  recordId?: string | null;
  values: T;
}): void {
  const storage = params.storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!storage) return;
  const key = buildScopedDraftStorageKey(params);
  const payload: ScopedFormDraft<T> = {
    userId: params.userId,
    workspaceId: params.workspaceId,
    formScope: params.formScope,
    recordId: params.recordId ?? null,
    updatedAtIso: new Date().toISOString(),
    values: params.values,
  };
  try {
    storage.setItem(key, JSON.stringify(payload));
  } catch {
    // ignore quota errors
  }
}

export function clearScopedFormDraft(params: {
  storage?: Pick<Storage, 'removeItem'> | null;
  userId: string;
  workspaceId: string;
  formScope: string;
  recordId?: string | null;
}): void {
  const storage = params.storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!storage) return;
  const key = buildScopedDraftStorageKey(params);
  try {
    storage.removeItem(key);
  } catch {
    // ignore
  }
}

export type RecordLookupResolution<T> =
  | { status: 'restricted'; record: null }
  | { status: 'not_found'; record: null }
  | { status: 'ready'; record: T };

/**
 * Resolves a record strictly by targetId inside the already workspace-scoped array.
 * Never falls back to `records[0]` when targetId is missing or unknown.
 */
export function resolveRecordLookup<T extends { id: string }>(
  records: readonly T[],
  targetId: string | undefined | null,
  canView: boolean
): RecordLookupResolution<T> {
  if (!canView) {
    return { status: 'restricted', record: null };
  }
  if (!targetId) {
    return { status: 'not_found', record: null };
  }
  const found = records.find((r) => r.id === targetId) ?? null;
  if (!found) {
    return { status: 'not_found', record: null };
  }
  return { status: 'ready', record: found };
}
