import React, { useMemo, useState } from 'react';
import { Calculator, ChevronLeft, ChevronRight, Paperclip, Plus, Trash2 } from 'lucide-react';
import { isFieldEffectivelyRequired, isFieldVisible, validateFormSubmission } from '../rules';
import {
  evaluateCalculatedFields,
  getVisiblePagesForAnswers,
  validateAdvancedFormSubmission,
} from '../v2/engine';
import type { AttachmentMeta, FormField, FormVersion } from '../types';
import type {
  FormCalculationRule,
  FormConditionalRule,
  FormFieldMetadataExtension,
  FormPage,
  FormSection,
} from '../v2/types';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';

interface SharedFormRendererProps {
  version: FormVersion;
  initialAnswers?: Record<string, unknown>;
  allowDraft?: boolean;
  submitLabel?: string;
  pages?: FormPage[];
  sections?: FormSection[];
  fieldExtensions?: FormFieldMetadataExtension[];
  conditionalRules?: FormConditionalRule[];
  calculationRules?: FormCalculationRule[];
  initialPageIndex?: number;
  onSubmit: (payload: {
    answers: Record<string, unknown>;
    attachments: AttachmentMeta[];
    status: 'draft' | 'submitted';
    currentPageIndex?: number;
  }) => { ok: boolean; message: string };
}

export const SharedFormRenderer: React.FC<SharedFormRendererProps> = ({
  version,
  initialAnswers,
  allowDraft = true,
  submitLabel = 'ثبت و ارسال پاسخ',
  pages = [],
  sections = [],
  fieldExtensions = [],
  conditionalRules = [],
  calculationRules = [],
  initialPageIndex = 0,
  onSubmit,
}) => {
  const defaultMap = useMemo(() => {
    const map: Record<string, unknown> = { ...(initialAnswers ?? {}) };
    for (const f of version.fields) {
      if (map[f.id] === undefined && f.defaultValue !== undefined) {
        map[f.id] = f.defaultValue;
      }
    }
    return map;
  }, [version.fields, initialAnswers]);

  const [answers, setAnswers] = useState<Record<string, unknown>>(defaultMap);
  const [attachments, setAttachments] = useState<AttachmentMeta[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [crossErrors, setCrossErrors] = useState<string[]>([]);
  const [pageIdx, setPageIdx] = useState<number>(initialPageIndex);
  const [formBanner, setFormBanner] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null
  );

  const hasV2Structure =
    pages.length > 0 ||
    fieldExtensions.length > 0 ||
    conditionalRules.length > 0 ||
    calculationRules.length > 0;

  const computedAnswers = useMemo(
    () =>
      calculationRules.length > 0
        ? evaluateCalculatedFields({ calculationRules, answers })
        : {},
    [calculationRules, answers]
  );

  const effectiveAnswers = useMemo(
    () => ({ ...answers, ...computedAnswers }),
    [answers, computedAnswers]
  );

  const visiblePages = useMemo(
    () =>
      pages.length > 0
        ? getVisiblePagesForAnswers({ pages, conditionalRules, answers: effectiveAnswers })
        : [],
    [pages, conditionalRules, effectiveAnswers]
  );

  const safePageIdx = visiblePages.length > 0 ? Math.min(pageIdx, visiblePages.length - 1) : 0;
  const activePage = visiblePages[safePageIdx] ?? null;

  const extByFieldId = useMemo(
    () => new Map(fieldExtensions.map((e) => [e.fieldId, e])),
    [fieldExtensions]
  );

  const sortedFields = useMemo(
    () => [...version.fields].sort((a, b) => a.order - b.order),
    [version.fields]
  );

  const activeFields = useMemo(() => {
    if (!activePage || visiblePages.length <= 1) return sortedFields;
    const defaultPageId = pages[0]?.id;
    return sortedFields.filter((f) => {
      const fPageId = extByFieldId.get(f.id)?.pageId ?? defaultPageId;
      return fPageId === activePage.id;
    });
  }, [sortedFields, activePage, visiblePages.length, pages, extByFieldId]);

  const setValue = (fieldId: string, val: unknown) => {
    setAnswers((prev) => ({ ...prev, [fieldId]: val }));
    setFieldErrors((prev) => {
      if (!prev[fieldId]) return prev;
      const copy = { ...prev };
      delete copy[fieldId];
      return copy;
    });
  };

  const handleNextPage = () => {
    setFormBanner(null);
    if (activePage) {
      const stepCheck = validateAdvancedFormSubmission({
        version,
        pages,
        sections,
        fieldExtensions,
        conditionalRules,
        calculationRules,
        answers: effectiveAnswers,
        onlyPageId: activePage.id,
      });
      if (!stepCheck.valid) {
        setFieldErrors(stepCheck.fieldErrors);
        setFormBanner({ tone: 'error', text: 'لطفاً فیلدهای الزامی این صفحه را پیش از ادامه تکمیل کنید.' });
        return;
      }
    }
    setFieldErrors({});
    setPageIdx((i) => Math.min(visiblePages.length - 1, i + 1));
  };

  const handleAction = (status: 'draft' | 'submitted') => {
    setFormBanner(null);
    if (status === 'submitted') {
      const check = hasV2Structure
        ? validateAdvancedFormSubmission({
            version,
            pages,
            sections,
            fieldExtensions,
            conditionalRules,
            calculationRules,
            answers: effectiveAnswers,
          })
        : validateFormSubmission({ version, answers: effectiveAnswers });
      if (!check.valid) {
        setFieldErrors(check.fieldErrors);
        setCrossErrors(check.crossFieldErrors);
        setFormBanner({
          tone: 'error',
          text: 'لطفاً خطاهای مشخص‌شده در فیلدها را پیش از ارسال برطرف کنید.',
        });
        return;
      }
    }
    setFieldErrors({});
    setCrossErrors([]);
    const res = onSubmit({
      answers: effectiveAnswers,
      attachments,
      status,
      currentPageIndex: safePageIdx,
    });
    if (!res.ok) {
      setFormBanner({ tone: 'error', text: res.message });
    } else {
      setFormBanner({ tone: 'success', text: res.message });
      if (status === 'submitted') {
        setAnswers(defaultMap);
        setAttachments([]);
        setPageIdx(0);
      }
    }
  };

  const renderFieldInput = (field: FormField) => {
    const ext = extByFieldId.get(field.id);
    const val = effectiveAnswers[field.id];

    if (ext?.extendedType === 'calculated') {
      const numVal = Number(val ?? 0);
      return (
        <div className="flex items-center justify-between rounded-xl px-3.5 py-2.5 bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/50">
          <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--ocean-ink-secondary)]">
            <Calculator className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            مقدار محاسبه‌شده خودکار
          </span>
          <span className="font-bold tabular-nums text-[15px] text-[var(--ocean-ink)]">
            {toPersianDigits(numVal.toLocaleString('en-US'))}
          </span>
        </div>
      );
    }

    if (ext?.extendedType === 'divider') {
      return <hr className="border-[var(--ocean-border-subtle)] my-2" />;
    }

    switch (field.type) {
      case 'section_heading':
        return (
          <div className="pt-3 pb-1 border-b border-[var(--ocean-border-subtle)]">
            <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">{field.label}</h3>
            {field.description && (
              <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">{field.description}</p>
            )}
          </div>
        );

      case 'info_text':
        return (
          <OceanPanel className="text-[12.5px] text-[var(--ocean-ink-secondary)]">
            <strong className="block text-[var(--ocean-ink)] mb-0.5">{field.label}</strong>
            {field.description}
          </OceanPanel>
        );

      case 'hidden':
        return null;

      case 'long_text':
      case 'address':
        return (
          <OceanTextarea
            rows={field.type === 'address' ? 2 : 3}
            value={String(val ?? '')}
            placeholder={field.placeholder ?? (field.type === 'address' ? 'استان، شهر، نشانی کامل...' : '')}
            onChange={(e) => setValue(field.id, e.target.value)}
          />
        );

      case 'number':
        return (
          <OceanInput
            type="number"
            min={field.min}
            max={field.max}
            value={val === undefined || val === null ? '' : String(val)}
            placeholder={field.placeholder}
            onChange={(e) => setValue(field.id, e.target.value === '' ? '' : Number(e.target.value))}
          />
        );

      case 'email':
        return (
          <OceanInput
            type="email"
            dir="ltr"
            value={String(val ?? '')}
            placeholder={field.placeholder ?? 'name@example.ir'}
            onChange={(e) => setValue(field.id, e.target.value)}
          />
        );

      case 'phone':
        return (
          <OceanInput
            type="tel"
            dir="ltr"
            value={String(val ?? '')}
            placeholder={field.placeholder ?? '09120000000'}
            onChange={(e) => setValue(field.id, e.target.value)}
          />
        );

      case 'url':
        return (
          <OceanInput
            type="url"
            dir="ltr"
            value={String(val ?? '')}
            placeholder={field.placeholder ?? 'https://example.ir'}
            onChange={(e) => setValue(field.id, e.target.value)}
          />
        );

      case 'date':
      case 'time':
      case 'datetime':
        return (
          <OceanInput
            type={field.type === 'datetime' ? 'datetime-local' : field.type}
            dir="ltr"
            value={String(val ?? '')}
            onChange={(e) => setValue(field.id, e.target.value)}
          />
        );

      case 'dropdown':
        return (
          <OceanSelect
            value={String(val ?? '')}
            onChange={(e) => setValue(field.id, e.target.value)}
            options={[
              { value: '', label: 'انتخاب کنید...' },
              ...(field.options ?? []).map((opt) => ({ value: opt, label: opt })),
            ]}
          />
        );

      case 'single_choice':
      case 'likert': {
        const opts =
          field.options && field.options.length > 0
            ? field.options
            : ['کاملاً مخالفم', 'مخالفم', 'نظری ندارم', 'موافقم', 'کاملاً موافقم'];
        return (
          <div className="flex flex-wrap gap-2">
            {opts.map((opt) => {
              const selected = String(val ?? '') === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setValue(field.id, opt)}
                  className={`px-3 py-1.5 rounded-xl text-[12.5px] border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold'
                      : 'bg-[var(--ocean-surface)] text-[var(--ocean-ink-secondary)] border-[var(--ocean-border)] hover:bg-[var(--tadbir-surface-selected)] dark:hover:bg-white/10'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        );
      }

      case 'yes_no':
        return (
          <div className="flex items-center gap-2">
            {['بله', 'خیر'].map((opt) => {
              const selected = String(val ?? '') === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setValue(field.id, opt)}
                  className={`h-9 px-4 rounded-xl text-[12.5px] border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold'
                      : 'bg-[var(--ocean-surface)] text-[var(--ocean-ink-secondary)] border-[var(--ocean-border)] hover:bg-[var(--tadbir-surface-selected)] dark:hover:bg-white/10'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        );

      case 'multiple_choice':
      case 'ranking': {
        const selectedArr = Array.isArray(val) ? val.map(String) : [];
        const opts = field.options ?? [];
        const toggleOpt = (opt: string) => {
          if (selectedArr.includes(opt)) {
            setValue(
              field.id,
              selectedArr.filter((x) => x !== opt)
            );
          } else {
            setValue(field.id, [...selectedArr, opt]);
          }
        };
        return (
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-2">
              {opts.map((opt) => {
                const idx = selectedArr.indexOf(opt);
                const selected = idx !== -1;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => toggleOpt(opt)}
                    className={`px-3 py-1.5 rounded-xl text-[12.5px] border transition-colors cursor-pointer flex items-center gap-1.5 ${
                      selected
                        ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold'
                        : 'bg-[var(--ocean-surface)] text-[var(--ocean-ink-secondary)] border-[var(--ocean-border)] hover:bg-[var(--tadbir-surface-selected)] dark:hover:bg-white/10'
                    }`}
                  >
                    {field.type === 'ranking' && selected && (
                      <span className="w-5 h-5 rounded-md bg-white/20 text-[11px] flex items-center justify-center tabular-nums">
                        {toPersianDigits(idx + 1)}
                      </span>
                    )}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
            {field.type === 'ranking' && (
              <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                گزینه‌ها را به ترتیب اولویت انتخاب کنید.
              </p>
            )}
          </div>
        );
      }

      case 'rating':
      case 'scale':
      case 'satisfaction':
      case 'opinion_rating':
      case 'nps': {
        const min = field.type === 'nps' ? 0 : field.min ?? 1;
        const max = field.type === 'nps' ? 10 : field.max ?? 5;
        const nums: number[] = [];
        for (let i = min; i <= max; i++) nums.push(i);
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            {nums.map((n) => {
              const active = Number(val) === n && val !== '' && val !== undefined;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => setValue(field.id, n)}
                  className={`w-9 h-9 rounded-xl text-[12.5px] font-semibold tabular-nums border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[var(--ocean-surface)] text-[var(--ocean-ink-secondary)] border-[var(--ocean-border)] hover:bg-[var(--tadbir-surface-selected)] dark:hover:bg-white/10'
                  }`}
                >
                  {toPersianDigits(n)}
                </button>
              );
            })}
          </div>
        );
      }

      case 'matrix': {
        const rows = field.matrixRows ?? ['کیفیت محتوا', 'نظم اجرا'];
        const cols = field.matrixCols ?? ['ضعیف', 'متوسط', 'خوب', 'عالی'];
        const currentObj =
          val && typeof val === 'object' && !Array.isArray(val)
            ? (val as Record<string, string>)
            : {};
        return (
          <div className="overflow-x-auto border border-[var(--ocean-border)] rounded-xl">
            <table className="w-full text-[12px]">
              <thead className="bg-[var(--ocean-panel)]">
                <tr>
                  <th className="text-right px-3 py-2 font-semibold">شاخص</th>
                  {cols.map((c) => (
                    <th key={c} className="text-center px-2 py-2 font-medium">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
                {rows.map((r) => (
                  <tr key={r}>
                    <td className="px-3 py-2 font-medium">{r}</td>
                    {cols.map((c) => (
                      <td key={c} className="text-center px-2 py-2">
                        <input
                          type="radio"
                          name={`${field.id}-${r}`}
                          checked={currentObj[r] === c}
                          onChange={() => setValue(field.id, { ...currentObj, [r]: c })}
                          className="cursor-pointer"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }

      case 'consent':
        return (
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(val)}
              onChange={(e) => setValue(field.id, e.target.checked)}
              className="m-0 w-4 h-4 rounded accent-[#2563EB] cursor-pointer shrink-0"
            />
            <span className="text-[13px] text-[var(--ocean-ink)] leading-snug">
              {field.label}
            </span>
          </label>
        );

      case 'file_meta':
        return (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <OceanInput
                placeholder="نام فایل پیوست (فقط متادیتا ذخیره می‌شود، مثال: portfolio.pdf)"
                value={String(val ?? '')}
                onChange={(e) => {
                  const fname = e.target.value;
                  setValue(field.id, fname);
                  if (fname.trim()) {
                    setAttachments([
                      {
                        id: `att-${field.id}`,
                        fileName: fname.trim(),
                        mimeType: 'application/octet-stream',
                        sizeKb: 240,
                        referenceUrl: `local://attachments/${fname.trim()}`,
                        uploadedAt: new Date().toISOString().slice(0, 10),
                      },
                    ]);
                  } else {
                    setAttachments([]);
                  }
                }}
              />
            </div>
            <p className="text-[11px] text-[var(--ocean-ink-muted)] flex items-center gap-1">
              <Paperclip className="w-3 h-3" />
              در نمونه مرورگری فقط متادیتا و نشانی مرجع فایل ذخیره می‌شود (بدون ذخیره باینری حجیم در localStorage).
            </p>
          </div>
        );

      case 'repeating_group': {
        const items = Array.isArray(val) ? (val as Array<Record<string, string>>) : [{}];
        const subFields = field.repeatingSubFields ?? [
          { id: 'item_title', label: 'عنوان' },
          { id: 'item_detail', label: 'توضیح' },
        ];
        return (
          <div className="space-y-2">
            {items.map((row, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl border border-[var(--ocean-border)] bg-[var(--ocean-panel)] grid grid-cols-1 sm:grid-cols-2 gap-2 relative"
              >
                {subFields.map((sf) => (
                  <OceanInput
                    key={sf.id}
                    placeholder={sf.placeholder ?? sf.label}
                    value={row[sf.id] ?? ''}
                    onChange={(e) => {
                      const next = items.map((r, rIdx) =>
                        rIdx === idx ? { ...r, [sf.id]: e.target.value } : r
                      );
                      setValue(field.id, next);
                    }}
                  />
                ))}
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setValue(field.id, items.filter((_, rIdx) => rIdx !== idx))}
                    className="text-rose-500 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    حذف ردیف
                  </button>
                )}
              </div>
            ))}
            <OceanButton
              size="sm"
              variant="secondary"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setValue(field.id, [...items, {}])}
            >
              افزودن ردیف جدید
            </OceanButton>
          </div>
        );
      }

      default:
        return (
          <OceanInput
            value={String(val ?? '')}
            placeholder={field.placeholder}
            onChange={(e) => setValue(field.id, e.target.value)}
          />
        );
    }
  };

  const isMultiPage = visiblePages.length > 1;
  const isLastPage = !isMultiPage || safePageIdx >= visiblePages.length - 1;

  return (
    <div className="space-y-4">
      {isMultiPage && activePage && (
        <div className="rounded-xl p-3.5 bg-[var(--ocean-surface-elevated)] border border-[var(--ocean-border-subtle)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{activePage.title}</p>
              {activePage.description && (
                <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">{activePage.description}</p>
              )}
            </div>
            <OceanStatusBadge
              tone="info"
              label={`صفحه ${toPersianDigits(safePageIdx + 1)} از ${toPersianDigits(visiblePages.length)}`}
            />
          </div>
          <div className="flex gap-1.5">
            {visiblePages.map((pg, idx) => (
              <div
                key={pg.id}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  idx <= safePageIdx ? 'bg-[var(--ocean-primary)]' : 'bg-[var(--ocean-border-subtle)]'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {activeFields.map((field) => {
        if (!isFieldVisible(field, sortedFields, effectiveAnswers)) return null;
        if (field.type === 'hidden') return null;
        const ext = extByFieldId.get(field.id);
        if (ext?.extendedType === 'hidden_calculated') return null;

        if (
          field.type === 'section_heading' ||
          field.type === 'info_text' ||
          field.type === 'consent' ||
          ext?.extendedType === 'divider'
        ) {
          return (
            <div key={field.id} className="space-y-1">
              {renderFieldInput(field)}
              {fieldErrors[field.id] && (
                <p className="text-[12px] text-[#C03546]">{fieldErrors[field.id]}</p>
              )}
            </div>
          );
        }

        const effectiveRequired = isFieldEffectivelyRequired(field, sortedFields, effectiveAnswers);

        return (
          <OceanField
            key={field.id}
            label={field.label}
            hint={field.description}
            required={effectiveRequired}
            error={fieldErrors[field.id]}
          >
            {renderFieldInput(field)}
          </OceanField>
        );
      })}

      {crossErrors.length > 0 && (
        <div className="rounded-xl p-3 bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 text-[12.5px] text-rose-700 dark:text-rose-300 space-y-1">
          {crossErrors.map((err, i) => (
            <p key={i}>{err}</p>
          ))}
        </div>
      )}

      {formBanner && (
        <div
          className={`rounded-xl p-3 text-[12.5px] border ${
            formBanner.tone === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {formBanner.text}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-2">
          {isMultiPage && safePageIdx > 0 && (
            <OceanButton
              variant="secondary"
              icon={<ChevronRight className="w-4 h-4" />}
              onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
            >
              صفحه قبل
            </OceanButton>
          )}
          {allowDraft && (
            <OceanButton variant="ghost" onClick={() => handleAction('draft')}>
              ذخیره پیش‌نویس
            </OceanButton>
          )}
        </div>
        <div className="flex items-center gap-2">
          {!isLastPage ? (
            <OceanButton
              variant="primary"
              icon={<ChevronLeft className="w-4 h-4" />}
              onClick={handleNextPage}
            >
              صفحه بعد
            </OceanButton>
          ) : (
            <OceanButton variant="primary" onClick={() => handleAction('submitted')}>
              {submitLabel}
            </OceanButton>
          )}
        </div>
      </div>
    </div>
  );
};
