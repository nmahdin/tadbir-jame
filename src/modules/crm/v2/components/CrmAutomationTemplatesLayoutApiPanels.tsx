import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  CheckCheck,
  Copy,
  FileText,
  KeyRound,
  LayoutGrid,
  Play,
  Plus,
  RefreshCw,
  Webhook,
  Workflow,
} from 'lucide-react';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import {
  OceanButton,
  OceanCheckbox,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { renderTemplateText } from '../extendedEngine';
import type { CRMEntityType } from '../../types';
import {
  AUTOMATION_ACTION_LABELS,
  AUTOMATION_TRIGGER_LABELS,
  TEMPLATE_CATEGORY_LABELS,
  type CRMApiScope,
  type CRMAutomationActionType,
  type CRMAutomationTriggerEvent,
  type CRMFormLayoutFieldConfig,
  type CRMTemplateCategory,
} from '../types';
import type { UseCrmV2Return } from '../useCrmV2';

/* ==================== 1. Automation Rules & System Notifications ==================== */

export const CrmAutomationRulesPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { ext } = v2;
  const [name, setName] = useState('');
  const [triggerEvent, setTriggerEvent] = useState<CRMAutomationTriggerEvent>('lead_qualified');
  const [conditionField, setConditionField] = useState<'none' | 'priority_high_urgent' | 'expected_value_over_50m' | 'source_form_or_landing'>('none');
  const [actionType, setActionType] = useState<CRMAutomationActionType>('send_internal_notification');
  const [actionSummary, setActionSummary] = useState('');
  const [testEvent, setTestEvent] = useState<CRMAutomationTriggerEvent>('lead_qualified');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <OceanPanel className="xl:col-span-5 p-4 space-y-3">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <Workflow className="w-4 h-4 text-[#2563EB]" />
            <span>تعریف قانون اتوماسیون شرطی (If-This-Then-That)</span>
          </h3>
          <OceanField label="نام قانون اتوماسیون" required>
            <OceanInput value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً هشدار معامله بالای ۵۰ میلیون..." />
          </OceanField>
          <OceanField label="رویداد آغازگر (Trigger)">
            <OceanSelect
              value={triggerEvent}
              onValueChange={(v) => setTriggerEvent(v as CRMAutomationTriggerEvent)}
              options={Object.entries(AUTOMATION_TRIGGER_LABELS).map(([k, label]) => ({ value: k, label }))}
            />
          </OceanField>
          <OceanField label="شرط فیلتر (Condition)">
            <OceanSelect
              value={conditionField}
              onValueChange={(v) => setConditionField(v as typeof conditionField)}
              options={[
                { value: 'none', label: 'بدون شرط اضافه (اجرا روی همه رویدادها)' },
                { value: 'priority_high_urgent', label: 'فقط اولویت زیاد یا فوری' },
                { value: 'expected_value_over_50m', label: 'ارزش معامله بالای ۵۰ میلیون تومان' },
                { value: 'source_form_or_landing', label: 'ورودی از فرم وب یا کمپین' },
              ]}
            />
          </OceanField>
          <OceanField label="اقدام خودکار (Action)">
            <OceanSelect
              value={actionType}
              onValueChange={(v) => setActionType(v as CRMAutomationActionType)}
              options={Object.entries(AUTOMATION_ACTION_LABELS).map(([k, label]) => ({ value: k, label }))}
            />
          </OceanField>
          <OceanField label="توضیح اقدام">
            <OceanInput value={actionSummary} onChange={(e) => setActionSummary(e.target.value)} placeholder="خلاصه کاری که قانون انجام می‌دهد..." />
          </OceanField>
          <OceanButton
            size="sm"
            variant="primary"
            disabled={!name.trim()}
            onClick={() => {
              const res = ext.createAutomationRule({
                name,
                triggerEvent,
                conditionField,
                actionType,
                actionSummary,
                templateId: ext.messageTemplates[0]?.id ?? null,
              });
              if (res.ok) {
                setName('');
                setActionSummary('');
              }
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ثبت قانون اتوماسیون</span>
          </OceanButton>
        </OceanPanel>

        <OceanPanel className="xl:col-span-7 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">قوانین فعال و اجرای آزمایشی رویداد</h3>
            <div className="flex items-center gap-2">
              <OceanSelect
                size="sm"
                fullWidth={false}
                value={testEvent}
                onValueChange={(v) => setTestEvent(v as CRMAutomationTriggerEvent)}
                options={Object.entries(AUTOMATION_TRIGGER_LABELS).map(([k, label]) => ({ value: k, label }))}
              />
              <OceanButton
                size="sm"
                variant="secondary"
                onClick={() =>
                  ext.triggerAutomationEvent({
                    triggerEvent: testEvent,
                    entityRef: `TEST-${Date.now().toString(36).slice(-4)}`,
                    entityLabel: 'رکورد تست سناریوی اتوماسیون',
                    context: {
                      priority: 'urgent',
                      expectedValueToman: 95_000_000,
                      sourceType: 'form_submission',
                    },
                  })
                }
              >
                <Play className="w-3.5 h-3.5" />
                <span>تست اجرای رویداد</span>
              </OceanButton>
            </div>
          </div>

          <div className="space-y-2">
            {ext.automationRules.map((rule) => (
              <div
                key={rule.id}
                className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[var(--ocean-ink)]">{rule.name}</span>
                    <OceanStatusBadge
                      tone={rule.active ? 'success' : 'neutral'}
                      label={rule.active ? 'فعال' : 'متوقف'}
                    />
                  </div>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                    رویداد: {AUTOMATION_TRIGGER_LABELS[rule.triggerEvent]} → {AUTOMATION_ACTION_LABELS[rule.actionType]} · تعداد اجرا: {toPersianDigits(rule.executionCount)}
                  </p>
                </div>
                <OceanButton size="sm" variant="secondary" onClick={() => ext.toggleAutomationRule(rule.id)}>
                  {rule.active ? 'توقف' : 'فعال‌سازی'}
                </OceanButton>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>

      {/* Notifications & Run Logs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <OceanPanel className="xl:col-span-6 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#2563EB]" />
              <span>اعلان‌های سیستمی CRM</span>
            </h3>
            <OceanButton size="sm" variant="ghost" onClick={ext.markAllNotificationsRead}>
              <CheckCheck className="w-3.5 h-3.5" />
              <span>خواندن همه</span>
            </OceanButton>
          </div>
          <div className="space-y-2 max-h-[260px] overflow-y-auto pe-1">
            {ext.systemNotifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-2.5 text-[12px] flex items-start justify-between gap-2 ${
                  n.read
                    ? 'border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] opacity-75'
                    : 'border-[#2563EB]/40 bg-[#2563EB]/8'
                }`}
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-[var(--ocean-ink)]">{n.title}</p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">{n.message}</p>
                </div>
                {!n.read && (
                  <OceanButton size="sm" variant="ghost" onClick={() => ext.markNotificationRead(n.id)}>
                    خوانده شد
                  </OceanButton>
                )}
              </div>
            ))}
          </div>
        </OceanPanel>

        <OceanPanel className="xl:col-span-6 p-4 space-y-2.5">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">لاگ اجرای قوانین اتوماسیون</h3>
          <div className="space-y-2 max-h-[260px] overflow-y-auto pe-1">
            {ext.automationLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-2.5 text-[12px] flex items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-[var(--ocean-ink)]">{log.ruleName}</p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">{log.detail}</p>
                </div>
                <OceanStatusBadge
                  tone={log.outcome === 'executed' ? 'success' : 'neutral'}
                  label={log.outcome === 'executed' ? 'اجرا شد' : 'رد شرط'}
                />
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>
    </div>
  );
};

/* ==================== 2. Message & Document Templates Manager ==================== */

export const CrmTemplatesManagerPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { ext } = v2;
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CRMTemplateCategory>('email');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('سلام {{contactName}}، پیشنهاد یا پیام برای شرکت {{companyName}} آماده است.');

  const previewText = useMemo(
    () =>
      renderTemplateText(body, {
        contactName: 'مهندس سارا رضایی',
        companyName: 'فناوری اطلاعات تدبیر',
        proposalNumber: 'PRP-1405-001',
        validUntil: '2026-12-30',
        caseNumber: 'CASE-1002',
        ownerName: v2.user.fullName,
      }),
    [body, v2.user.fullName]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <OceanPanel className="xl:col-span-5 p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-[#2563EB]" />
          <span>ساخت قالب ایمیل، پیامک و اسناد CRM</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <OceanField label="نام قالب" required>
            <OceanInput value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً دعوت به تمدید قرارداد" />
          </OceanField>
          <OceanField label="دسته‌بندی قالب">
            <OceanSelect
              value={category}
              onValueChange={(v) => setCategory(v as CRMTemplateCategory)}
              options={Object.entries(TEMPLATE_CATEGORY_LABELS).map(([k, label]) => ({ value: k, label }))}
            />
          </OceanField>
        </div>
        <OceanField label="عنوان / موضوع قالب">
          <OceanInput value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="مثلاً پیشنهاد همکاری {{companyName}}" />
        </OceanField>
        <OceanField label="متن الگو (با متغیرهای {{...}})">
          <OceanTextarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
        </OceanField>
        <div className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-2.5 text-[11.5px]">
          <span className="font-semibold text-[var(--ocean-ink-muted)]">پیش‌نمایش نمونه: </span>
          <span className="text-[var(--ocean-ink)]">{previewText}</span>
        </div>
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!name.trim() || !body.trim()}
          onClick={() => {
            const res = ext.createMessageTemplate({ name, category, subject, body });
            if (res.ok) {
              setName('');
              setSubject('');
            }
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>ذخیره قالب جدید</span>
        </OceanButton>
      </OceanPanel>

      <OceanPanel className="xl:col-span-7 p-4 space-y-2.5">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">فهرست قالب‌های فعال و غیرفعال</h3>
        <div className="space-y-2">
          {ext.messageTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex flex-wrap items-start justify-between gap-2 text-[12px]"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[var(--ocean-ink)]">{tpl.name}</span>
                  <OceanStatusBadge tone="info" label={TEMPLATE_CATEGORY_LABELS[tpl.category]} />
                  <OceanStatusBadge tone={tpl.active ? 'success' : 'neutral'} label={tpl.active ? 'فعال' : 'غیرفعال'} />
                </div>
                <p className="text-[11px] text-[var(--ocean-ink-muted)]">{tpl.body}</p>
              </div>
              <OceanButton size="sm" variant="secondary" onClick={() => ext.toggleMessageTemplateActive(tpl.id)}>
                {tpl.active ? 'غیرفعال' : 'فعال‌سازی'}
              </OceanButton>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};

/* ==================== 3. Form Layout Designer & Live Preview ==================== */

const DEFAULT_FIELDS_BY_ENTITY: Record<CRMEntityType, CRMFormLayoutFieldConfig[]> = {
  contact: [
    { fieldKey: 'displayName', label: 'نام و نام خانوادگی', sectionTitle: 'اطلاعات هویتی', visible: true, required: true, order: 1, width: 'half' },
    { fieldKey: 'jobTitle', label: 'سمت سازمانی', sectionTitle: 'اطلاعات هویتی', visible: true, required: false, order: 2, width: 'half' },
    { fieldKey: 'phone', label: 'شماره تماس اصلی', sectionTitle: 'راه‌های ارتباطی', visible: true, required: true, order: 3, width: 'half' },
    { fieldKey: 'email', label: 'ایمیل سازمانی', sectionTitle: 'راه‌های ارتباطی', visible: true, required: false, order: 4, width: 'half' },
  ],
  company: [
    { fieldKey: 'name', label: 'نام حقوقی شرکت', sectionTitle: 'مشخصات حساب', visible: true, required: true, order: 1, width: 'half' },
    { fieldKey: 'industry', label: 'حوزه صنعت', sectionTitle: 'مشخصات حساب', visible: true, required: false, order: 2, width: 'half' },
    { fieldKey: 'website', label: 'وب‌سایت', sectionTitle: 'مشخصات حساب', visible: true, required: false, order: 3, width: 'half' },
  ],
  lead: [
    { fieldKey: 'title', label: 'عنوان سرنخ', sectionTitle: 'ورودی سرنخ', visible: true, required: true, order: 1, width: 'full' },
    { fieldKey: 'sourceType', label: 'منبع جذب', sectionTitle: 'ورودی سرنخ', visible: true, required: true, order: 2, width: 'half' },
    { fieldKey: 'expectedValueToman', label: 'ارزش تخمینی', sectionTitle: 'ارزیابی', visible: true, required: false, order: 3, width: 'half' },
  ],
  opportunity: [
    { fieldKey: 'title', label: 'عنوان فرصت فروش', sectionTitle: 'مشخصات معامله', visible: true, required: true, order: 1, width: 'full' },
    { fieldKey: 'expectedValueToman', label: 'ارزش معامله (تومان)', sectionTitle: 'مشخصات معامله', visible: true, required: true, order: 2, width: 'half' },
    { fieldKey: 'expectedCloseDate', label: 'تاریخ بسته شدن', sectionTitle: 'مشخصات معامله', visible: true, required: false, order: 3, width: 'half' },
  ],
};

export const CrmFormLayoutDesignerPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { ext } = v2;
  const [entityType, setEntityType] = useState<CRMEntityType>('lead');

  const savedLayout = useMemo(
    () => ext.formLayouts.find((l) => l.entityType === entityType),
    [ext.formLayouts, entityType]
  );

  const [columnsCount, setColumnsCount] = useState<1 | 2>(savedLayout?.columnsCount ?? 2);
  const [fields, setFields] = useState<CRMFormLayoutFieldConfig[]>(
    savedLayout?.fields ?? DEFAULT_FIELDS_BY_ENTITY.lead
  );

  const switchEntity = (next: CRMEntityType) => {
    setEntityType(next);
    const found = ext.formLayouts.find((l) => l.entityType === next);
    setColumnsCount(found?.columnsCount ?? 2);
    setFields(found?.fields ?? DEFAULT_FIELDS_BY_ENTITY[next]);
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    setFields((prev) => {
      const targetIdx = idx + dir;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy.map((f, i) => ({ ...f, order: i + 1 }));
    });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <OceanPanel className="xl:col-span-7 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <LayoutGrid className="w-4 h-4 text-[#2563EB]" />
            <span>طراح چیدمان و ستون‌بندی فرم‌های CRM</span>
          </h3>
          <div className="flex items-center gap-2">
            <OceanSelect
              size="sm"
              fullWidth={false}
              value={entityType}
              onValueChange={(v) => switchEntity(v as CRMEntityType)}
              options={[
                { value: 'lead', label: 'فرم سرنخ' },
                { value: 'contact', label: 'فرم مخاطب' },
                { value: 'company', label: 'فرم شرکت' },
                { value: 'opportunity', label: 'فرم فرصت فروش' },
              ]}
            />
            <OceanSelect
              size="sm"
              fullWidth={false}
              value={String(columnsCount)}
              onValueChange={(v) => setColumnsCount(v === '1' ? 1 : 2)}
              options={[
                { value: '2', label: 'چیدمان ۲ ستونه' },
                { value: '1', label: 'چیدمان ۱ ستونه' },
              ]}
            />
          </div>
        </div>

        <div className="space-y-2">
          {fields.map((f, idx) => (
            <div
              key={f.fieldKey}
              className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]"
            >
              <div className="flex items-center gap-2">
                <span className="font-bold text-[var(--ocean-ink)]">{f.label}</span>
                <span className="text-[11px] text-[var(--ocean-ink-muted)]">({f.sectionTitle})</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <OceanCheckbox
                  size="sm"
                  checked={f.visible}
                  onChange={(chk) =>
                    setFields((prev) => prev.map((x) => (x.fieldKey === f.fieldKey ? { ...x, visible: chk } : x)))
                  }
                  label="نمایش"
                />
                <OceanCheckbox
                  size="sm"
                  checked={f.required}
                  onChange={(chk) =>
                    setFields((prev) => prev.map((x) => (x.fieldKey === f.fieldKey ? { ...x, required: chk } : x)))
                  }
                  label="الزامی"
                />
                <OceanButton size="sm" variant="ghost" disabled={idx === 0} onClick={() => moveField(idx, -1)}>
                  <ArrowUp className="w-3.5 h-3.5" />
                </OceanButton>
                <OceanButton
                  size="sm"
                  variant="ghost"
                  disabled={idx === fields.length - 1}
                  onClick={() => moveField(idx, 1)}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </OceanButton>
              </div>
            </div>
          ))}
        </div>

        <OceanButton
          size="sm"
          variant="primary"
          onClick={() => ext.updateFormLayoutConfig({ entityType, columnsCount, fields })}
        >
          <span>ذخیره چیدمان فرم</span>
        </OceanButton>
      </OceanPanel>

      <OceanPanel className="xl:col-span-5 p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">پیش‌نمایش زنده فرم ذخیره‌شده</h3>
        <div className={`grid gap-2.5 ${columnsCount === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
          {fields
            .filter((f) => f.visible)
            .map((f) => (
              <div key={f.fieldKey} className={f.width === 'full' && columnsCount === 2 ? 'sm:col-span-2' : ''}>
                <OceanField label={f.label} required={f.required}>
                  <OceanInput readOnly value={`فیلد ${f.label}`} />
                </OceanField>
              </div>
            ))}
        </div>
      </OceanPanel>
    </div>
  );
};

/* ==================== 4. API Keys, Webhooks & Message Queue ==================== */

const ALL_API_SCOPES: Array<{ key: CRMApiScope; label: string }> = [
  { key: 'contacts:read', label: 'خواندن مخاطبان' },
  { key: 'contacts:write', label: 'ویرایش مخاطبان' },
  { key: 'leads:write', label: 'ثبت سرنخ‌ها' },
  { key: 'opportunities:read', label: 'مشاهده فرصت‌ها' },
  { key: 'reports:read', label: 'دریافت گزارش‌ها' },
  { key: 'webhooks:manage', label: 'مدیریت وب‌هوک' },
];

export const CrmApiWebhooksQueuePanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { ext } = v2;
  const [keyName, setKeyName] = useState('');
  const [scopes, setScopes] = useState<CRMApiScope[]>(['contacts:read', 'leads:write']);
  const [rawKeyOnce, setRawKeyOnce] = useState<string | null>(null);

  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('https://api.example.ir/webhooks/crm');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Scoped API Keys */}
        <OceanPanel className="xl:col-span-6 p-4 space-y-3">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-[#2563EB]" />
            <span>مدیریت کلیدهای API با دسترسی محدود (Scoped API Keys)</span>
          </h3>
          <OceanField label="عنوان کلید دسترسی" required>
            <OceanInput value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="مثلاً اتصال به پورتال فروش" />
          </OceanField>
          <div className="grid grid-cols-2 gap-1.5">
            {ALL_API_SCOPES.map((sc) => (
              <OceanCheckbox
                key={sc.key}
                size="sm"
                checked={scopes.includes(sc.key)}
                onChange={(chk) =>
                  setScopes((prev) =>
                    chk ? Array.from(new Set([...prev, sc.key])) : prev.filter((x) => x !== sc.key)
                  )
                }
                label={sc.label}
              />
            ))}
          </div>
          <OceanButton
            size="sm"
            variant="primary"
            disabled={!keyName.trim()}
            onClick={() => {
              const res = ext.createApiKey({ name: keyName, scopes });
              if (res.outcome.ok && res.rawKeyOnce) {
                setRawKeyOnce(res.rawKeyOnce);
                setKeyName('');
              }
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>صدور کلید API جدید</span>
          </OceanButton>

          {rawKeyOnce && (
            <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/10 p-3 space-y-1 text-[12px]">
              <p className="font-bold text-[var(--ocean-ink)]">کلید جدید فقط یک‌بار نمایش داده می‌شود — اکنون کپی کنید:</p>
              <div className="flex items-center justify-between gap-2">
                <code className="font-mono text-[11.5px] text-[var(--ocean-ink)]" dir="ltr">
                  {rawKeyOnce}
                </code>
                <OceanButton
                  size="sm"
                  variant="secondary"
                  onClick={() => navigator.clipboard?.writeText(rawKeyOnce).catch(() => undefined)}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی</span>
                </OceanButton>
              </div>
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
            {ext.apiKeys.map((k) => (
              <div
                key={k.id}
                className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[var(--ocean-ink)]">{k.name}</span>
                    <OceanStatusBadge tone={k.status === 'active' ? 'success' : 'danger'} label={k.status === 'active' ? 'فعال' : 'ابطال‌شده'} />
                  </div>
                  <p className="font-mono text-[11px] text-[var(--ocean-ink-muted)]" dir="ltr">
                    {k.maskedKey} · {k.scopes.join(', ')}
                  </p>
                </div>
                {k.status === 'active' && (
                  <OceanButton size="sm" variant="ghost" onClick={() => ext.revokeApiKey(k.id)}>
                    ابطال کلید
                  </OceanButton>
                )}
              </div>
            ))}
          </div>
        </OceanPanel>

        {/* Webhooks */}
        <OceanPanel className="xl:col-span-6 p-4 space-y-3">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <Webhook className="w-4 h-4 text-[#2563EB]" />
            <span>وب‌هوک‌های خروجی (Webhooks)</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <OceanField label="نام وب‌هوک" required>
              <OceanInput value={whName} onChange={(e) => setWhName(e.target.value)} placeholder="مثلاً اتصال به سامانه مالی" />
            </OceanField>
            <OceanField label="آدرس مقصد (Endpoint URL)" required>
              <OceanInput value={whUrl} onChange={(e) => setWhUrl(e.target.value)} dir="ltr" />
            </OceanField>
          </div>
          <OceanButton
            size="sm"
            variant="primary"
            disabled={!whName.trim() || !whUrl.trim()}
            onClick={() => {
              const res = ext.createWebhookEndpoint({
                name: whName,
                targetUrl: whUrl,
                events: ['lead_created', 'opportunity_won', 'service_case_sla_breached'],
              });
              if (res.ok) setWhName('');
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ثبت نقطه پایانی وب‌هوک</span>
          </OceanButton>

          <div className="space-y-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
            {ext.webhookEndpoints.map((wh) => (
              <div
                key={wh.id}
                className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="font-bold text-[var(--ocean-ink)]">{wh.name}</p>
                  <p className="font-mono text-[11px] text-[var(--ocean-ink-muted)] truncate" dir="ltr">
                    {wh.targetUrl} · {wh.lastStatusCode ? `HTTP ${wh.lastStatusCode}` : 'هنوز تست نشده'}
                  </p>
                </div>
                <OceanButton size="sm" variant="secondary" onClick={() => ext.testFireWebhook(wh.id)}>
                  <Play className="w-3.5 h-3.5" />
                  <span>ارسال آزمایشی</span>
                </OceanButton>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>

      {/* Outbound Message Queue */}
      <OceanPanel className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">صف پیام‌های خروجی CRM (ایمیل / پیامک / پیام‌رسان / وب‌هوک)</h3>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              تمامی ارسال‌ها در محیط مرورگر با برچسب شفاف «شبیه‌سازی صف داخلی» نگهداری و پردازش می‌شوند.
            </p>
          </div>
          <OceanButton size="sm" variant="primary" onClick={ext.processMessageQueueBatch}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>پردازش دستی پیام‌های در صف</span>
          </OceanButton>
        </div>

        <div className="space-y-2 max-h-[260px] overflow-y-auto pe-1">
          {ext.messageQueue.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[var(--ocean-ink)]">{item.subjectOrEvent}</span>
                  <OceanStatusBadge tone="neutral" label={item.channel} />
                  <OceanStatusBadge
                    tone={item.status === 'delivered_sim' ? 'success' : item.status === 'failed' ? 'danger' : 'warning'}
                    label={item.status === 'delivered_sim' ? 'ارسال‌شده (شبیه‌سازی)' : item.status === 'failed' ? 'خطا' : 'در صف انتظار'}
                  />
                </div>
                <p className="text-[11px] text-[var(--ocean-ink-muted)] truncate">
                  گیرنده: {item.recipient} · {item.payloadPreview}
                </p>
              </div>
              <span className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums" dir="ltr">
                {item.updatedAt}
              </span>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};
