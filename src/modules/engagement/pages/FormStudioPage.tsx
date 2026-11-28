/* ==================== TADBIR Comprehensive — Full-Page Form Studio 2.0 ==================== */
/* Dedicated full-page form builder for multi-page structure, extended fields, grouped AND/OR
   conditional logic, safe calculated fields, access policies & version publishing */

import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Eye,
  GitBranch,
  KeyRound,
  Layers,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  PageHeader,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { ToggleSwitch } from '../../../components/ui/ToggleSwitch';
import { useEngagement } from '../EngagementContext';
import { useEngagementV2 } from '../v2/useEngagementV2';
import { SharedFormRenderer } from '../components/SharedFormRenderer';
import { detectFormRuleCycles, v2MakeId } from '../v2/engine';
import type { FormField, FormFieldType } from '../types';
import type {
  AdvancedConditionOperator,
  CalculationOperation,
  ConditionalActionType,
  ExtendedFormFieldType,
  FormCalculationRule,
  FormConditionalRule,
  FormFieldMetadataExtension,
  FormPage,
  FormSection,
} from '../v2/types';
import { toPersianDigits } from '../../../core/logic/platformRules';

type StudioTab = 'builder' | 'logic' | 'calculations' | 'access' | 'preview';

const FIELD_TYPE_OPTIONS: Array<{ value: FormFieldType; label: string; ext?: ExtendedFormFieldType }> = [
  { value: 'short_text', label: 'متن کوتاه' },
  { value: 'long_text', label: 'متن بلند (پاراگراف)' },
  { value: 'email', label: 'ایمیل' },
  { value: 'phone', label: 'شماره تماس' },
  { value: 'url', label: 'نشانی وب (URL)' },
  { value: 'number', label: 'عدد / مبلغ (تومان)' },
  { value: 'date', label: 'تاریخ' },
  { value: 'time', label: 'ساعت' },
  { value: 'single_choice', label: 'تک‌انتخابی (رادیو)' },
  { value: 'multiple_choice', label: 'چندانتخابی (چک‌باکس)' },
  { value: 'dropdown', label: 'فهرست بازشو' },
  { value: 'yes_no', label: 'بله / خیر' },
  { value: 'rating', label: 'امتیاز ۱ تا ۵' },
  { value: 'nps', label: 'شاخص NPS (۰ تا ۱۰)' },
  { value: 'likert', label: 'طیف لیکرت' },
  { value: 'matrix', label: 'ماتریس (ردیف × ستون)' },
  { value: 'ranking', label: 'اولویت‌بندی (رتبه‌بندی)' },
  { value: 'repeating_group', label: 'گروه تکرارشونده (مثل اعضای تیم)' },
  { value: 'file_meta', label: 'پیوست فایل (متادیتا)' },
  { value: 'consent', label: 'تأییدیه و رضایت‌نامه' },
  { value: 'section_heading', label: 'سرتیتر بخش' },
];

const OPERATOR_OPTIONS: Array<{ value: AdvancedConditionOperator; label: string }> = [
  { value: 'equals', label: 'برابر باشد با' },
  { value: 'not_equals', label: 'مخالف باشد با' },
  { value: 'gt', label: 'بزرگ‌تر از' },
  { value: 'lt', label: 'کوچک‌تر از' },
  { value: 'gte', label: 'بزرگ‌تر یا مساوی' },
  { value: 'lte', label: 'کوچک‌تر یا مساوی' },
  { value: 'contains', label: 'شامل باشد' },
  { value: 'is_empty', label: 'خالی باشد' },
  { value: 'is_not_empty', label: 'خالی نباشد' },
  { value: 'is_truthy', label: 'تأیید/فعال باشد' },
];

const ACTION_OPTIONS: Array<{ value: ConditionalActionType; label: string }> = [
  { value: 'show_field', label: 'نمایش فیلد' },
  { value: 'hide_field', label: 'پنهان کردن فیلد' },
  { value: 'require_field', label: 'الزامی کردن فیلد' },
  { value: 'optional_field', label: 'اختیاری کردن فیلد' },
  { value: 'skip_page', label: 'رد کردن صفحه' },
  { value: 'reject_combination', label: 'مسدودسازی ترکیب نامعتبر' },
];

const CALC_OPS: Array<{ value: CalculationOperation; label: string }> = [
  { value: 'sum', label: 'مجموع (Sum)' },
  { value: 'multiply', label: 'حاصل‌ضرب (تعداد × قیمت)' },
  { value: 'average', label: 'میانگین (Average)' },
  { value: 'weighted_sum', label: 'جمع وزنی' },
  { value: 'percentage', label: 'درصد (نسبت)' },
  { value: 'divide', label: 'تقسیم امن' },
  { value: 'count', label: 'تعداد فیلدهای تکمیل‌شده' },
  { value: 'date_diff_days', label: 'اختلاف روز بین دو تاریخ' },
];

export const FormStudioPage: React.FC = () => {
  const { formId } = useParams<{ formId: string }>();
  const navigate = useNavigate();
  const { wsForms } = useEngagement();
  const v2 = useEngagementV2();

  const form = useMemo(() => wsForms.find((f) => f.id === formId) ?? wsForms[0] ?? null, [wsForms, formId]);
  const activeVersion = useMemo(
    () =>
      form
        ? form.versions.find((v) => v.id === form.currentVersionId) ?? form.versions[form.versions.length - 1]
        : null,
    [form]
  );

  const policy = useMemo(
    () => v2.wsFormAccessPolicies.find((p) => p.formId === form?.id) ?? null,
    [v2.wsFormAccessPolicies, form]
  );

  const initialPages = useMemo<FormPage[]>(() => {
    if (!form || !activeVersion) return [];
    const existing = v2.wsFormPages.filter((p) => p.formVersionId === activeVersion.id);
    if (existing.length > 0) return [...existing].sort((a, b) => a.order - b.order);
    return [
      {
        id: `pg-init-${activeVersion.id}`,
        formId: form.id,
        formVersionId: activeVersion.id,
        title: 'صفحه ۱: اطلاعات اصلی',
        order: 1,
        required: true,
      },
    ];
  }, [form, activeVersion, v2.wsFormPages]);

  const initialSections = useMemo<FormSection[]>(() => {
    if (!form || !activeVersion) return [];
    const existing = v2.wsFormSections.filter((s) => s.formVersionId === activeVersion.id);
    if (existing.length > 0) return [...existing].sort((a, b) => a.order - b.order);
    return [
      {
        id: `sec-init-${activeVersion.id}`,
        formId: form.id,
        formVersionId: activeVersion.id,
        pageId: initialPages[0]?.id ?? '',
        title: 'بخش اصلی',
        order: 1,
      },
    ];
  }, [form, activeVersion, v2.wsFormSections, initialPages]);

  const [tab, setTab] = useState<StudioTab>('builder');
  const [formCode, setFormCode] = useState(policy?.formCode ?? 'FRM-NEW');
  const [changeNote, setChangeNote] = useState('');
  const [pages, setPages] = useState<FormPage[]>(initialPages);
  const [sections, setSections] = useState<FormSection[]>(initialSections);
  const [selectedPageId, setSelectedPageId] = useState<string>(initialPages[0]?.id ?? '');
  const [fields, setFields] = useState<FormField[]>(activeVersion?.fields ?? []);
  const [fieldExtensions, setFieldExtensions] = useState<FormFieldMetadataExtension[]>(
    activeVersion ? v2.wsFormFieldExtensions.filter((e) => e.formVersionId === activeVersion.id) : []
  );
  const [conditionalRules, setConditionalRules] = useState<FormConditionalRule[]>(
    activeVersion ? v2.wsFormConditionalRules.filter((r) => r.formVersionId === activeVersion.id) : []
  );
  const [calculationRules, setCalculationRules] = useState<FormCalculationRule[]>(
    activeVersion ? v2.wsFormCalculationRules.filter((r) => r.formVersionId === activeVersion.id) : []
  );

  // Add-field draft state
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<FormFieldType>('short_text');
  const [newFieldExtended, setNewFieldExtended] = useState<string>('standard');
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [newFieldOptions, setNewFieldOptions] = useState('');

  // Add-rule draft state
  const [ruleName, setRuleName] = useState('');
  const [ruleSourceId, setRuleSourceId] = useState(fields[0]?.id ?? '');
  const [ruleOp, setRuleOp] = useState<AdvancedConditionOperator>('equals');
  const [ruleValue, setRuleValue] = useState('');
  const [ruleAction, setRuleAction] = useState<ConditionalActionType>('show_field');
  const [ruleTargetId, setRuleTargetId] = useState(fields[1]?.id ?? fields[0]?.id ?? '');
  const [ruleErrorMsg, setRuleErrorMsg] = useState('');

  // Add-calculation draft state
  const [calcLabel, setCalcLabel] = useState('');
  const [calcTargetId, setCalcTargetId] = useState('');
  const [calcOp, setCalcOp] = useState<CalculationOperation>('multiply');
  const [calcOpA, setCalcOpA] = useState('');
  const [calcOpB, setCalcOpB] = useState('');
  const [calcCurrency, setCalcCurrency] = useState(true);

  // Invitation token draft
  const [inviteLabel, setInviteLabel] = useState('');
  const [inviteOneTime, setInviteOneTime] = useState(true);

  if (!form || !activeVersion) {
    return (
      <div className="p-6">
        <OceanPanel title="فرم یافت نشد">
          <p className="text-[13px] text-[var(--ocean-ink-secondary)] mb-4">
            فرم درخواستی در فضای کاری فعال موجود نیست.
          </p>
          <OceanButton onClick={() => navigate('/forms')}>بازگشت به فرم‌ساز</OceanButton>
        </OceanPanel>
      </div>
    );
  }

  const cycleCheck = useMemo(
    () => detectFormRuleCycles({ fields, conditionalRules, calculationRules }),
    [fields, conditionalRules, calculationRules]
  );

  const previewVersion: typeof activeVersion = useMemo(
    () => ({
      ...activeVersion,
      fields,
    }),
    [activeVersion, fields]
  );

  const handleAddPage = () => {
    const pid = v2MakeId('fpg');
    const nextOrder = pages.length + 1;
    const newPg: FormPage = {
      id: pid,
      formId: form.id,
      formVersionId: activeVersion.id,
      title: `صفحه ${toPersianDigits(nextOrder)}: گام جدید`,
      order: nextOrder,
      required: true,
    };
    setPages((prev) => [...prev, newPg]);
    setSections((prev) => [
      ...prev,
      {
        id: v2MakeId('fsec'),
        formId: form.id,
        formVersionId: activeVersion.id,
        pageId: pid,
        title: `بخش صفحه ${toPersianDigits(nextOrder)}`,
        order: 1,
      },
    ]);
    setSelectedPageId(pid);
  };

  const handleAddField = () => {
    if (!newFieldLabel.trim()) return;
    const fid = v2MakeId('fld');
    const opts = newFieldOptions
      .split('،')
      .flatMap((s) => s.split(','))
      .map((s) => s.trim())
      .filter(Boolean);

    const field: FormField = {
      id: fid,
      label: newFieldLabel.trim(),
      type: newFieldExtended === 'calculated' || newFieldExtended === 'currency_toman' ? 'number' : newFieldType,
      required: newFieldExtended === 'calculated' ? false : newFieldRequired,
      options:
        ['single_choice', 'multiple_choice', 'dropdown', 'ranking'].includes(newFieldType)
          ? opts.length > 0
            ? opts
            : ['گزینه ۱', 'گزینه ۲']
          : undefined,
      matrixRows: newFieldType === 'matrix' ? ['بعد ۱', 'بعد ۲'] : undefined,
      matrixCols: newFieldType === 'matrix' ? ['ضعیف', 'متوسط', 'عالی'] : undefined,
      repeatingSubFields:
        newFieldType === 'repeating_group'
          ? [
              { id: 'itemName', label: 'نام / عنوان' },
              { id: 'itemDetail', label: 'توضیح / نقش' },
            ]
          : undefined,
      min: newFieldType === 'rating' ? 1 : newFieldType === 'nps' ? 0 : undefined,
      max: newFieldType === 'rating' ? 5 : newFieldType === 'nps' ? 10 : undefined,
      order: fields.length + 1,
      includeInExport: newFieldType !== 'section_heading' && newFieldType !== 'file_meta',
    };

    const targetPageId = selectedPageId || pages[0]?.id;
    const targetSecId = sections.find((s) => s.pageId === targetPageId)?.id;

    setFields((prev) => [...prev, field]);
    setFieldExtensions((prev) => [
      ...prev,
      {
        fieldId: fid,
        formVersionId: activeVersion.id,
        pageId: targetPageId,
        sectionRefId: targetSecId,
        extendedType:
          newFieldExtended === 'calculated'
            ? 'calculated'
            : newFieldExtended === 'currency_toman'
              ? 'currency_toman'
              : undefined,
        readOnly: newFieldExtended === 'calculated',
        minItems: newFieldType === 'repeating_group' ? 1 : undefined,
        maxItems: newFieldType === 'repeating_group' ? 6 : undefined,
      },
    ]);
    setNewFieldLabel('');
    setNewFieldOptions('');
  };

  const handleAddConditionalRule = () => {
    if (!ruleSourceId || !ruleTargetId) return;
    setConditionalRules((prev) => [
      ...prev,
      {
        id: v2MakeId('fcond'),
        formId: form.id,
        formVersionId: activeVersion.id,
        name: ruleName.trim() || `قاعده شرطی ${toPersianDigits(prev.length + 1)}`,
        conditionGroup: {
          logic: 'AND',
          clauses: [{ sourceFieldId: ruleSourceId, operator: ruleOp, value: ruleValue }],
        },
        actionType: ruleAction,
        targetId: ruleTargetId,
        errorMessageFa: ruleAction === 'reject_combination' ? ruleErrorMsg.trim() || 'ترکیب مقادیر مجاز نیست.' : undefined,
      },
    ]);
    setRuleName('');
    setRuleValue('');
    setRuleErrorMsg('');
  };

  const handleAddCalcRule = () => {
    if (!calcTargetId || !calcOpA) return;
    const operands = [calcOpA, ...(calcOpB ? [calcOpB] : [])];
    setCalculationRules((prev) => [
      ...prev,
      {
        id: v2MakeId('fcalc'),
        formId: form.id,
        formVersionId: activeVersion.id,
        targetFieldId: calcTargetId,
        label: calcLabel.trim() || 'محاسبه خودکار',
        operation: calcOp,
        operandFieldIds: operands,
        isCurrencyToman: calcCurrency,
      },
    ]);
    // Ensure target field is marked calculated
    setFieldExtensions((prev) => {
      const exists = prev.some((e) => e.fieldId === calcTargetId);
      if (exists) {
        return prev.map((e) =>
          e.fieldId === calcTargetId ? { ...e, extendedType: 'calculated', readOnly: true } : e
        );
      }
      return [
        ...prev,
        { fieldId: calcTargetId, formVersionId: activeVersion.id, pageId: pages[0]?.id, extendedType: 'calculated', readOnly: true },
      ];
    });
    setCalcLabel('');
  };

  const handleSave = (publishImmediately: boolean) => {
    v2.saveFormStudioVersion({
      formId: form.id,
      formCode,
      fields,
      pages,
      sections,
      fieldExtensions,
      conditionalRules,
      calculationRules,
      changeNote: changeNote.trim() || `ویرایش استودیو (${pages.length} صفحه، ${fields.length} فیلد)`,
      publishImmediately,
    });
  };

  const fieldsOnSelectedPage = fields.filter((f) => {
    const ext = fieldExtensions.find((e) => e.fieldId === f.id);
    return (ext?.pageId ?? pages[0]?.id) === selectedPageId;
  });

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={`استودیو طراحی فرم: ${form.title}`}
        subtitle={`کد فرم: ${formCode} • نسخه فعلی: ${toPersianDigits(activeVersion.versionNumber)} • ${toPersianDigits(pages.length)} صفحه و ${toPersianDigits(fields.length)} فیلد`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OceanButton variant="ghost" icon={<ArrowRight className="w-4 h-4" />} onClick={() => navigate('/forms')}>
              بازگشت به فرم‌ساز
            </OceanButton>
            <OceanButton variant="secondary" icon={<Save className="w-4 h-4" />} onClick={() => handleSave(false)}>
              ذخیره پیش‌نویس نسخه جدید
            </OceanButton>
            <OceanButton variant="primary" icon={<Send className="w-4 h-4" />} onClick={() => handleSave(true)}>
              انتشار نسخه جدید
            </OceanButton>
          </div>
        }
      />

      {cycleCheck.errors.length > 0 && (
        <div className="rounded-xl p-3.5 bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 text-[13px] text-rose-700 dark:text-rose-300">
          {cycleCheck.errors.join(' ')}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <OceanSegmentedTabs
          activeId={tab}
          onChange={(val) => setTab(val as StudioTab)}
          tabs={[
            { id: 'builder', label: 'صفحات و فیلدها', count: fields.length },
            { id: 'logic', label: 'منطق شرطی', count: conditionalRules.length },
            { id: 'calculations', label: 'فیلدهای محاسباتی', count: calculationRules.length },
            { id: 'access', label: 'دسترسی، کد فرم و دعوت‌نامه‌ها' },
            { id: 'preview', label: 'پیش‌نمایش زنده چندصفحه‌ای' },
          ]}
        />
        <div className="flex items-center gap-2">
          <OceanInput
            value={changeNote}
            onChange={(e) => setChangeNote(e.target.value)}
            placeholder="یادداشت تغییرات این نسخه..."
            className="w-64"
          />
        </div>
      </div>

      {/* TAB 1: MULTI-PAGE BUILDER */}
      {tab === 'builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Pages sidebar */}
          <div className="lg:col-span-3 space-y-3">
            <OceanPanel
              title="صفحات فرم (Wizard)"
              actions={
                <OceanButton size="sm" variant="secondary" icon={<Plus className="w-3.5 h-3.5" />} onClick={handleAddPage}>
                  صفحه جدید
                </OceanButton>
              }
            >
              <div className="space-y-2">
                {pages.map((pg, idx) => {
                  const count = fields.filter((f) => (fieldExtensions.find((e) => e.fieldId === f.id)?.pageId ?? pages[0]?.id) === pg.id).length;
                  const active = pg.id === selectedPageId;
                  return (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => setSelectedPageId(pg.id)}
                      className={`w-full text-right rounded-xl p-3 border transition cursor-pointer ${
                        active
                          ? 'border-[var(--ocean-primary)] bg-sky-50/70 dark:bg-sky-950/35'
                          : 'border-[var(--ocean-border-subtle)] hover:bg-[var(--ocean-surface-hover)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[var(--ocean-ink)]">{pg.title}</span>
                        <OceanStatusBadge tone={active ? 'info' : 'neutral'} label={`${toPersianDigits(count)} فیلد`} />
                      </div>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
                        گام {toPersianDigits(idx + 1)} از {toPersianDigits(pages.length)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </OceanPanel>

            <OceanPanel title="افزودن فیلد به صفحه فعال">
              <div className="space-y-3">
                <OceanField label="عنوان فیلد" required>
                  <OceanInput
                    value={newFieldLabel}
                    onChange={(e) => setNewFieldLabel(e.target.value)}
                    placeholder="مثلاً: مبلغ کل یا اعضای تیم"
                  />
                </OceanField>
                <OceanField label="نوع فیلد">
                  <OceanSelect
                    value={newFieldType}
                    onValueChange={(v) => setNewFieldType(v as FormFieldType)}
                    options={FIELD_TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                  />
                </OceanField>
                <OceanField label="رفتار تخصصی فیلد">
                  <OceanSelect
                    value={newFieldExtended}
                    onValueChange={setNewFieldExtended}
                    options={[
                      { value: 'standard', label: 'عادی' },
                      { value: 'currency_toman', label: 'مبلغ صحیح به تومان' },
                      { value: 'calculated', label: 'محاسباتی خودکار (فقط خواندنی)' },
                    ]}
                  />
                </OceanField>
                {['single_choice', 'multiple_choice', 'dropdown', 'ranking'].includes(newFieldType) && (
                  <OceanField label="گزینه‌ها (جداشده با ویرگول)">
                    <OceanInput
                      value={newFieldOptions}
                      onChange={(e) => setNewFieldOptions(e.target.value)}
                      placeholder="گزینه اول، گزینه دوم، گزینه سوم"
                    />
                  </OceanField>
                )}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[12.5px] text-[var(--ocean-ink-secondary)]">فیلد الزامی است</span>
                  <ToggleSwitch checked={newFieldRequired} onChange={setNewFieldRequired} />
                </div>
                <OceanButton variant="primary" className="w-full" icon={<Plus className="w-4 h-4" />} onClick={handleAddField}>
                  افزودن به این صفحه
                </OceanButton>
              </div>
            </OceanPanel>
          </div>

          {/* Fields Canvas */}
          <div className="lg:col-span-9">
            <OceanPanel
              title={pages.find((p) => p.id === selectedPageId)?.title ?? 'فیلدهای صفحه'}
              subtitle="چیدمان فیلدهای صفحه انتخاب‌شده — پس از اتمام، «انتشار نسخه جدید» را بزنید تا نسخه‌های پیشین دست‌نخورده بمانند."
            >
              {fieldsOnSelectedPage.length === 0 ? (
                <p className="text-[13px] text-[var(--ocean-ink-muted)] py-8 text-center">
                  این صفحه هنوز فیلدی ندارد. از پنل کنار یک فیلد اضافه کنید.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {fieldsOnSelectedPage.map((f, idx) => {
                    const ext = fieldExtensions.find((e) => e.fieldId === f.id);
                    return (
                      <div
                        key={f.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5 border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-elevated)]"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[12px] font-bold tabular-nums text-[var(--ocean-ink-muted)]">
                              #{toPersianDigits(idx + 1)}
                            </span>
                            <span className="text-[13.5px] font-semibold text-[var(--ocean-ink)]">{f.label}</span>
                            {f.required && <OceanStatusBadge tone="danger" label="الزامی" />}
                            {ext?.extendedType === 'calculated' && <OceanStatusBadge tone="info" label="محاسباتی" />}
                            {ext?.extendedType === 'currency_toman' && <OceanStatusBadge tone="emerald" label="تومان" />}
                          </div>
                          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                            شناسه: <span className="font-mono">{f.id}</span> • نوع: {f.type}
                            {f.options?.length ? ` • گزینه‌ها: ${f.options.join(' / ')}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <OceanButton
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setFields((prev) =>
                                prev.map((item) => (item.id === f.id ? { ...item, required: !item.required } : item))
                              )
                            }
                          >
                            {f.required ? 'اختیاری کن' : 'الزامی کن'}
                          </OceanButton>
                          <OceanButton
                            size="sm"
                            variant="ghost"
                            icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                            onClick={() => setFields((prev) => prev.filter((item) => item.id !== f.id))}
                          >
                            حذف
                          </OceanButton>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 2: CONDITIONAL LOGIC */}
      {tab === 'logic' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5">
            <OceanPanel title="تعریف قاعده شرطی جدید (بدون کدنویسی)">
              <div className="space-y-3">
                <OceanField label="عنوان قاعده">
                  <OceanInput value={ruleName} onChange={(e) => setRuleName(e.target.value)} placeholder="مثلاً: رد کردن صفحه تیم برای حضور فردی" />
                </OceanField>
                <OceanField label="اگر فیلد منبع">
                  <OceanSelect
                    value={ruleSourceId}
                    onValueChange={setRuleSourceId}
                    options={fields.map((f) => ({ value: f.id, label: f.label }))}
                  />
                </OceanField>
                <OceanField label="عملگر شرطی">
                  <OceanSelect value={ruleOp} onValueChange={(v) => setRuleOp(v as AdvancedConditionOperator)} options={OPERATOR_OPTIONS} />
                </OceanField>
                <OceanField label="مقدار مقایسه">
                  <OceanInput value={ruleValue} onChange={(e) => setRuleValue(e.target.value)} placeholder="مثلاً: حضوری یا 10" />
                </OceanField>
                <OceanField label="اقدام (Action)">
                  <OceanSelect value={ruleAction} onValueChange={(v) => setRuleAction(v as ConditionalActionType)} options={ACTION_OPTIONS} />
                </OceanField>
                <OceanField label={ruleAction === 'skip_page' ? 'صفحه هدف' : 'فیلد هدف'}>
                  <OceanSelect
                    value={ruleTargetId}
                    onValueChange={setRuleTargetId}
                    options={
                      ruleAction === 'skip_page'
                        ? pages.map((p) => ({ value: p.id, label: p.title }))
                        : fields.map((f) => ({ value: f.id, label: f.label }))
                    }
                  />
                </OceanField>
                {ruleAction === 'reject_combination' && (
                  <OceanField label="پیام خطای فارسی">
                    <OceanInput value={ruleErrorMsg} onChange={(e) => setRuleErrorMsg(e.target.value)} placeholder="توضیح خطا برای کاربر..." />
                  </OceanField>
                )}
                <OceanButton variant="primary" className="w-full" icon={<Plus className="w-4 h-4" />} onClick={handleAddConditionalRule}>
                  افزودن قاعده شرطی
                </OceanButton>
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-7">
            <OceanPanel title="فهرست قواعد شرطی فعال در این نسخه">
              {conditionalRules.length === 0 ? (
                <p className="text-[13px] text-[var(--ocean-ink-muted)] py-6 text-center">هنوز قاعده شرطی تعریف نشده است.</p>
              ) : (
                <div className="space-y-2.5">
                  {conditionalRules.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl p-3.5 border border-[var(--ocean-border-subtle)]">
                      <div>
                        <p className="text-[13.5px] font-semibold text-[var(--ocean-ink)]">{r.name}</p>
                        <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                          اقدام: <span className="font-mono">{r.actionType}</span> → هدف: <span className="font-mono">{r.targetId}</span>
                        </p>
                      </div>
                      <OceanButton
                        size="sm"
                        variant="ghost"
                        icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                        onClick={() => setConditionalRules((prev) => prev.filter((item) => item.id !== r.id))}
                      >
                        حذف
                      </OceanButton>
                    </div>
                  ))}
                </div>
              )}
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 3: CALCULATED FIELDS */}
      {tab === 'calculations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5">
            <OceanPanel title="تعریف فرمول محاسباتی امن (بدون eval)">
              <div className="space-y-3">
                <OceanField label="شرح فرمول">
                  <OceanInput value={calcLabel} onChange={(e) => setCalcLabel(e.target.value)} placeholder="مثلاً: مبلغ کل = تعداد × بهای واحد" />
                </OceanField>
                <OceanField label="فیلد خروجی (هدف)">
                  <OceanSelect
                    value={calcTargetId}
                    onValueChange={setCalcTargetId}
                    options={fields.map((f) => ({ value: f.id, label: f.label }))}
                  />
                </OceanField>
                <OceanField label="عملگر محاسباتی">
                  <OceanSelect value={calcOp} onValueChange={(v) => setCalcOp(v as CalculationOperation)} options={CALC_OPS} />
                </OceanField>
                <OceanField label="فیلد ورودی اول">
                  <OceanSelect
                    value={calcOpA}
                    onValueChange={setCalcOpA}
                    options={fields.map((f) => ({ value: f.id, label: f.label }))}
                  />
                </OceanField>
                <OceanField label="فیلد ورودی دوم (اختیاری)">
                  <OceanSelect
                    value={calcOpB}
                    onValueChange={setCalcOpB}
                    options={[{ value: '', label: '— بدون ورودی دوم —' }, ...fields.map((f) => ({ value: f.id, label: f.label }))]}
                  />
                </OceanField>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[12.5px] text-[var(--ocean-ink-secondary)]">گردکردن به عدد صحیح تومان</span>
                  <ToggleSwitch checked={calcCurrency} onChange={setCalcCurrency} />
                </div>
                <OceanButton variant="primary" className="w-full" icon={<Plus className="w-4 h-4" />} onClick={handleAddCalcRule}>
                  افزودن فرمول محاسباتی
                </OceanButton>
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-7">
            <OceanPanel title="فرمول‌های محاسباتی فعال">
              {calculationRules.length === 0 ? (
                <p className="text-[13px] text-[var(--ocean-ink-muted)] py-6 text-center">هنوز فیلد محاسباتی تعریف نشده است.</p>
              ) : (
                <div className="space-y-2.5">
                  {calculationRules.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl p-3.5 border border-[var(--ocean-border-subtle)]">
                      <div>
                        <p className="text-[13.5px] font-semibold text-[var(--ocean-ink)]">{c.label}</p>
                        <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                          عملگر: {c.operation} • هدف: <span className="font-mono">{c.targetFieldId}</span> • ورودی‌ها: {c.operandFieldIds.join(' ، ')}
                        </p>
                      </div>
                      <OceanButton
                        size="sm"
                        variant="ghost"
                        icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                        onClick={() => setCalculationRules((prev) => prev.filter((item) => item.id !== c.id))}
                      >
                        حذف
                      </OceanButton>
                    </div>
                  ))}
                </div>
              )}
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 4: ACCESS POLICY & INVITATION TOKENS */}
      {tab === 'access' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6">
            <OceanPanel title="سیاست دسترسی، کد یکتا و بازبینی فرم">
              <div className="space-y-3">
                <OceanField label="کد یکتای فرم در فضای کاری" required>
                  <OceanInput dir="ltr" value={formCode} onChange={(e) => setFormCode(e.target.value)} />
                </OceanField>
                <OceanField label="حالت دسترسی">
                  <OceanSelect
                    value={policy?.accessMode ?? 'workspace_members'}
                    onValueChange={(v) =>
                      v2.updateFormAccessPolicy(form.id, {
                        accessMode: v as NonNullable<typeof policy>['accessMode'],
                      })
                    }
                    options={[
                      { value: 'workspace_members', label: 'اعضای فضای کاری' },
                      { value: 'organization_members', label: 'اعضای سازمان' },
                      { value: 'selected_participants', label: 'شرکت‌کنندگان منتخب' },
                      { value: 'invitation_only', label: 'فقط با لینک/کد دعوت (شبیه‌سازی محلی)' },
                      { value: 'public_local_sim', label: 'لینک عمومی (شبیه‌سازی محلی در مرورگر)' },
                      { value: 'registration_linked', label: 'متصل به برنامه ثبت‌نام' },
                    ]}
                  />
                </OceanField>
                <OceanField label="الگوی بازبینی پاسخ‌ها">
                  <OceanSelect
                    value={policy?.reviewMode ?? 'single_reviewer'}
                    onValueChange={(v) =>
                      v2.updateFormAccessPolicy(form.id, {
                        reviewMode: v as NonNullable<typeof policy>['reviewMode'],
                      })
                    }
                    options={[
                      { value: 'none', label: 'بدون نیاز به بازبینی' },
                      { value: 'single_reviewer', label: 'تک‌بازبین' },
                      { value: 'sequential', label: 'چندمرحله‌ای ترتیبی' },
                      { value: 'parallel', label: 'چندبازبین موازی' },
                      { value: 'workflow', label: 'متصل به موتور گردش‌کار تدبیر' },
                    ]}
                  />
                </OceanField>
                <div className="rounded-xl p-3 bg-[var(--ocean-surface-elevated)] border border-[var(--ocean-border-subtle)] text-[12px] text-[var(--ocean-ink-secondary)]">
                  نشانی محلی شبیه‌سازی‌شده: <span className="font-mono text-[var(--ocean-ink)]">{policy?.simulatedPublicSlug ?? `local://forms/${formCode}`}</span>
                </div>
              </div>
            </OceanPanel>
          </div>

          <div className="lg:col-span-6">
            <OceanPanel title="صدور توکن دعوت محلی (Simulated Invitation Tokens)">
              <div className="space-y-3 mb-4">
                <OceanField label="برچسب دعوت‌نامه">
                  <OceanInput value={inviteLabel} onChange={(e) => setInviteLabel(e.target.value)} placeholder="مثلاً: دعوت‌نامه گروه اول داوران" />
                </OceanField>
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] text-[var(--ocean-ink-secondary)]">توکن یک‌بارمصرف باشد</span>
                  <ToggleSwitch checked={inviteOneTime} onChange={setInviteOneTime} />
                </div>
                <OceanButton
                  variant="secondary"
                  icon={<KeyRound className="w-4 h-4" />}
                  onClick={() => {
                    v2.createFormInvitationToken(form.id, inviteLabel, inviteOneTime);
                    setInviteLabel('');
                  }}
                >
                  صدور توکن دعوت جدید
                </OceanButton>
              </div>

              <div className="space-y-2">
                {(policy?.invitationTokens ?? []).map((tok) => (
                  <div key={tok.token} className="flex items-center justify-between rounded-xl p-2.5 border border-[var(--ocean-border-subtle)] text-[12.5px]">
                    <div>
                      <span className="font-mono font-bold text-[var(--ocean-ink)]">{tok.token}</span>
                      <span className="text-[var(--ocean-ink-muted)] mr-2">— {tok.label}</span>
                    </div>
                    <OceanStatusBadge tone={tok.usedAt ? 'neutral' : 'success'} label={tok.usedAt ? 'مصرف‌شده' : tok.oneTime ? 'یک‌بارمصرف' : 'چندبارمصرف'} />
                  </div>
                ))}
              </div>
            </OceanPanel>
          </div>
        </div>
      )}

      {/* TAB 5: LIVE MULTI-PAGE PREVIEW */}
      {tab === 'preview' && (
        <OceanPanel
          title="پیش‌نمایش زنده فرم چندصفحه‌ای"
          subtitle="تمامی قواعد شرطی، رد کردن صفحات، گروه تکرارشونده و محاسبات خودکار به صورت زنده اجرا می‌شوند."
        >
          <SharedFormRenderer
            version={previewVersion}
            pages={pages}
            sections={sections}
            fieldExtensions={fieldExtensions}
            conditionalRules={conditionalRules}
            calculationRules={calculationRules}
            submitLabel="آزمایش اعتبارسنجی (بدون ثبت در مخزن)"
            onSubmit={() => ({
              ok: true,
              message: 'تمام فیلدها، محاسبات و قواعد شرطی این فرم با موفقیت اعتبارسنجی شدند.',
            })}
          />
        </OceanPanel>
      )}
    </div>
  );
};
