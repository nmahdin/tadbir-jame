import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  CheckCircle2,
  Copy,
  Download,
  FilePlus2,
  GitBranch,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { toPersianDigits } from '../../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog, OceanEmptyState } from '../../../shared/ocean-ui/OceanOverlays';
import { OceanDataTable, type OceanColumn } from '../../../shared/ocean-ui/OceanDataTable';
import { ToggleSwitch } from '../../../components/ui/ToggleSwitch';
import { useEngagement } from '../EngagementContext';
import { buildVersionAwareExportRows, detectCircularFieldDependencies } from '../rules';
import { EngagementToolbar } from '../components/EngagementToolbar';
import { SharedFormRenderer } from '../components/SharedFormRenderer';
import { useEngagementV2 } from '../v2/useEngagementV2';
import {
  FormsAnalyticsAndGovernancePanel,
  FormsTemplatesPanel,
} from '../v2/components/FormsV2Panels';
import type {
  ConditionOperator,
  FormDefinition,
  FormField,
  FormFieldType,
  FormLifecycleStatus,
  FormSubmission,
} from '../types';

const FIELD_TYPE_OPTIONS: Array<{ value: FormFieldType; label: string }> = [
  { value: 'short_text', label: 'متن کوتاه (Short Text)' },
  { value: 'long_text', label: 'متن بلند (Long Text)' },
  { value: 'number', label: 'عدد (Number)' },
  { value: 'email', label: 'ایمیل (Email)' },
  { value: 'phone', label: 'تلفن همراه (Phone)' },
  { value: 'url', label: 'نشانی اینترنتی (URL)' },
  { value: 'date', label: 'تاریخ (Date)' },
  { value: 'time', label: 'ساعت (Time)' },
  { value: 'datetime', label: 'تاریخ و ساعت (DateTime)' },
  { value: 'single_choice', label: 'تک‌انتخابی (Single Choice)' },
  { value: 'multiple_choice', label: 'چندانتخابی (Multiple Choice)' },
  { value: 'dropdown', label: 'فهرست کشویی (Dropdown)' },
  { value: 'yes_no', label: 'بله / خیر (Yes/No)' },
  { value: 'rating', label: 'امتیاز ستاره‌ای (Rating)' },
  { value: 'scale', label: 'مقیاس عددی (Scale)' },
  { value: 'file_meta', label: 'فایل پیوست - متادیتا (File)' },
  { value: 'consent', label: 'تأییدیه و رضایت‌نامه (Consent)' },
  { value: 'address', label: 'نشانی پستی (Address)' },
  { value: 'repeating_group', label: 'گروه تکرارشونده (Repeating Group)' },
  { value: 'section_heading', label: 'سرعنوان بخش (Section Heading)' },
  { value: 'info_text', label: 'متن راهنما (Info Text)' },
  { value: 'hidden', label: 'فیلد پنهان (Hidden)' },
];

const PURPOSE_LABELS: Record<FormDefinition['purpose'], string> = {
  general: 'عمومی',
  event_registration: 'ثبت‌نام رویداد',
  competition_registration: 'ثبت‌نام مسابقه',
  survey: 'نظرسنجی',
  challenge_participation: 'مشارکت چالش',
  application: 'درخواست / پذیرش',
  feedback: 'بازخورد',
};

const FORM_STATUS_META: Record<
  FormLifecycleStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }
> = {
  draft: { label: 'پیش‌نویس', tone: 'neutral' },
  published: { label: 'منتشرشده', tone: 'success' },
  paused: { label: 'متوقف‌شده', tone: 'warning' },
  closed: { label: 'بسته‌شده', tone: 'danger' },
  archived: { label: 'بایگانی', tone: 'neutral' },
};

function downloadCsv(filename: string, rows: Array<Record<string, string>>) {
  if (rows.length === 0) return;
  const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [
    headers.map(esc).join(','),
    ...rows.map((r) => headers.map((h) => esc(r[h] ?? '')).join(',')),
  ].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const FormsModulePage: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useTadbir();
  const v2 = useEngagementV2();
  const {
    repo,
    wsForms,
    wsSubmissions,
    canManageRole,
    canReviewRole,
    createForm,
    duplicateForm,
    updateFormMeta,
    publishNewFormVersion,
    submitFormResponse,
    reviewFormSubmission,
    withdrawFormSubmission,
    upsertParticipant,
  } = useEngagement();

  const [selectedFormId, setSelectedFormId] = useState<string>(wsForms[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<string>('builder');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Create Form modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState('عمومی');
  const [newPurpose, setNewPurpose] = useState<FormDefinition['purpose']>('general');

  // Active form derived
  const selectedForm = useMemo(
    () => wsForms.find((f) => f.id === selectedFormId) ?? wsForms[0] ?? null,
    [wsForms, selectedFormId]
  );

  const currentVersion = useMemo(() => {
    if (!selectedForm) return null;
    return (
      selectedForm.versions.find((v) => v.id === selectedForm.currentVersionId) ??
      selectedForm.versions[selectedForm.versions.length - 1] ??
      null
    );
  }, [selectedForm]);

  // Draft editor state synced when switching forms
  const [draftForFormId, setDraftForFormId] = useState<string>('');
  const [draftFields, setDraftFields] = useState<FormField[]>([]);
  const [versionNote, setVersionNote] = useState('');

  if (selectedForm && currentVersion && draftForFormId !== `${selectedForm.id}:${currentVersion.id}`) {
    setDraftForFormId(`${selectedForm.id}:${currentVersion.id}`);
    setDraftFields(currentVersion.fields.map((f) => ({ ...f })));
  }

  // Add new field mini-form
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<FormFieldType>('short_text');
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [newFieldOptions, setNewFieldOptions] = useState('گزینه ۱، گزینه ۲');
  const [condSourceId, setCondSourceId] = useState('');
  const [condOperator, setCondOperator] = useState<ConditionOperator>('equals');
  const [condValue, setCondValue] = useState('');
  const [condMode, setCondMode] = useState<'none' | 'visible' | 'required'>('none');

  // Live runner participant state
  const [runnerParticipantMode, setRunnerParticipantMode] = useState<'existing' | 'external'>('existing');
  const [selectedParticipantId, setSelectedParticipantId] = useState<string>(
    repo.participants[0]?.id ?? ''
  );
  const [extName, setExtName] = useState('');
  const [extEmail, setExtEmail] = useState('');
  const [extPhone, setExtPhone] = useState('');

  // Submission detail modal
  const [inspectSub, setInspectSub] = useState<FormSubmission | null>(null);

  const filteredForms = useMemo(() => {
    if (statusFilter === 'all') return wsForms;
    return wsForms.filter((f) => f.status === statusFilter);
  }, [wsForms, statusFilter]);

  const formSubmissions = useMemo(
    () => (selectedForm ? wsSubmissions.filter((s) => s.formId === selectedForm.id) : []),
    [wsSubmissions, selectedForm]
  );

  const circularFields = useMemo(() => detectCircularFieldDependencies(draftFields), [draftFields]);

  const handleCreateForm = () => {
    const res = createForm({
      title: newTitle,
      description: newDesc,
      category: newCategory,
      purpose: newPurpose,
    });
    if (res.ok && res.id) {
      setSelectedFormId(res.id);
      setCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
    } else if (!res.ok) {
      pushToast({ tone: 'warning', title: 'خطا در ایجاد فرم', description: res.message });
    }
  };

  const handleAddFieldToDraft = () => {
    const label = newFieldLabel.trim();
    if (!label) {
      pushToast({ tone: 'warning', title: 'عنوان فیلد الزامی است' });
      return;
    }
    const id = `fld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const needsOptions = ['single_choice', 'multiple_choice', 'dropdown', 'ranking'].includes(newFieldType);
    const parsedOptions = needsOptions
      ? newFieldOptions
          .split(/[،,]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;

    const conditionObj =
      condMode !== 'none' && condSourceId
        ? [{ sourceFieldId: condSourceId, operator: condOperator, value: condValue }]
        : undefined;

    const field: FormField = {
      id,
      label,
      type: newFieldType,
      required: newFieldRequired,
      order: draftFields.length + 1,
      includeInExport: newFieldType !== 'section_heading' && newFieldType !== 'info_text',
      options: parsedOptions,
      min: newFieldType === 'rating' ? 1 : newFieldType === 'scale' ? 1 : undefined,
      max: newFieldType === 'rating' ? 5 : newFieldType === 'scale' ? 10 : undefined,
      repeatingSubFields:
        newFieldType === 'repeating_group'
          ? [
              { id: 'col_a', label: 'عنوان ردیف', placeholder: 'مقدار اول' },
              { id: 'col_b', label: 'توضیح تکمیلی', placeholder: 'مقدار دوم' },
            ]
          : undefined,
      visibilityConditions: condMode === 'visible' ? conditionObj : undefined,
      conditionalRequiredRules: condMode === 'required' ? conditionObj : undefined,
    };

    setDraftFields((prev) => [...prev, field]);
    setNewFieldLabel('');
    setCondMode('none');
    setCondSourceId('');
    setCondValue('');
  };

  const handlePublishVersion = () => {
    if (!selectedForm) return;
    const res = publishNewFormVersion(
      selectedForm.id,
      draftFields,
      versionNote.trim() || 'انتشار نسخه جدید با حفظ کامل پاسخ‌های نسخه‌های پیشین'
    );
    if (res.ok) {
      setVersionNote('');
    }
  };

  const handleExportCsv = () => {
    if (!selectedForm) return;
    const { rows } = buildVersionAwareExportRows({
      versions: selectedForm.versions,
      submissions: formSubmissions,
    });
    if (rows.length === 0) {
      pushToast({ tone: 'info', title: 'پاسخی برای خروجی وجود ندارد' });
      return;
    }
    downloadCsv(`form-${selectedForm.id}-versioned-export.csv`, rows);
    pushToast({
      tone: 'success',
      title: 'خروجی CSV با تفکیک نسخه دانلود شد',
      description: `${toPersianDigits(rows.length)} ردیف با ستون نسخه فرم تولید شد.`,
    });
  };

  const formColumns: OceanColumn<FormDefinition>[] = [
    {
      id: 'title',
      label: 'عنوان فرم',
      sortable: true,
      sortValue: (f) => f.title,
      render: (f) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">{f.title}</p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] truncate max-w-[260px]">
            {f.description || 'بدون توضیحات'}
          </p>
        </div>
      ),
    },
    {
      id: 'purpose',
      label: 'کاربرد',
      groupValue: (f) => PURPOSE_LABELS[f.purpose],
      render: (f) => <span className="text-[12.5px]">{PURPOSE_LABELS[f.purpose]}</span>,
    },
    {
      id: 'version',
      label: 'نسخه فعال',
      render: (f) => {
        const cur = f.versions.find((v) => v.id === f.currentVersionId);
        return (
          <span className="inline-flex items-center gap-1 text-[12px] font-medium tabular-nums text-[var(--ocean-primary)]">
            <GitBranch className="w-3.5 h-3.5" />v{toPersianDigits(cur?.versionNumber ?? 1)} (
            {toPersianDigits(f.versions.length)} نسخه)
          </span>
        );
      },
    },
    {
      id: 'subs',
      label: 'پاسخ‌ها',
      sortable: true,
      sortValue: (f) => wsSubmissions.filter((s) => s.formId === f.id).length,
      render: (f) => {
        const count = wsSubmissions.filter((s) => s.formId === f.id).length;
        return <span className="tabular-nums font-semibold">{toPersianDigits(count)}</span>;
      },
    },
    {
      id: 'status',
      label: 'وضعیت',
      render: (f) => (
        <OceanStatusBadge
          tone={FORM_STATUS_META[f.status].tone}
          label={FORM_STATUS_META[f.status].label}
        />
      ),
    },
    {
      id: 'actions',
      label: 'عملیات',
      align: 'left',
      render: (f) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <OceanButton
            size="sm"
            variant={selectedForm?.id === f.id ? 'primary' : 'secondary'}
            onClick={() => setSelectedFormId(f.id)}
          >
            مدیریت
          </OceanButton>
          {canManageRole && (
            <OceanButton
              size="sm"
              variant="ghost"
              icon={<Copy className="w-3.5 h-3.5" />}
              onClick={() => duplicateForm(f.id)}
              title="کپی فرم"
            />
          )}
        </div>
      ),
    },
  ];

  const submissionColumns: OceanColumn<FormSubmission>[] = [
    {
      id: 'participant',
      label: 'ارسال‌کننده',
      render: (s) => {
        const p = s.participantId ? repo.participants.find((x) => x.id === s.participantId) : null;
        return (
          <div>
            <p className="font-medium text-[var(--ocean-ink)]">{p ? p.fullName : 'ناشناس / عمومی'}</p>
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">{p?.email || s.id}</p>
          </div>
        );
      },
    },
    {
      id: 'version',
      label: 'نسخه ثبت‌شده',
      render: (s) => {
        const ver = selectedForm?.versions.find((v) => v.id === s.formVersionId);
        return (
          <OceanStatusBadge
            tone={ver?.status === 'published' ? 'info' : 'neutral'}
            label={`v${toPersianDigits(ver?.versionNumber ?? 1)} (${
              ver?.status === 'superseded' ? 'نسخه پیشین محفوظ' : 'نسخه فعال'
            })`}
          />
        );
      },
    },
    {
      id: 'status',
      label: 'وضعیت ارسال',
      render: (s) => (
        <OceanStatusBadge
          tone={s.status === 'submitted' ? 'success' : s.status === 'withdrawn' ? 'danger' : 'warning'}
          label={s.status === 'submitted' ? 'ثبت نهایی' : s.status === 'withdrawn' ? 'بازپس‌گرفته‌شده' : 'پیش‌نویس'}
        />
      ),
    },
    {
      id: 'review',
      label: 'نتیجه بررسی',
      render: (s) => (
        <OceanStatusBadge
          tone={
            s.reviewStatus === 'approved'
              ? 'success'
              : s.reviewStatus === 'rejected'
                ? 'danger'
                : 'warning'
          }
          label={
            s.reviewStatus === 'approved'
              ? 'تأییدشده'
              : s.reviewStatus === 'rejected'
                ? 'ردشده'
                : 'در انتظار بررسی'
          }
        />
      ),
    },
    {
      id: 'date',
      label: 'تاریخ ثبت',
      render: (s) => <span className="tabular-nums text-[12px]">{toPersianDigits(s.submittedAt)}</span>,
    },
    {
      id: 'ops',
      label: 'اقدامات',
      align: 'left',
      render: (s) => (
        <div className="flex items-center justify-end gap-1">
          <OceanButton size="sm" variant="secondary" onClick={() => setInspectSub(s)}>
            جزئیات
          </OceanButton>
          {canReviewRole && s.status === 'submitted' && (
            <>
              <OceanButton
                size="sm"
                variant="ghost"
                icon={<CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                onClick={() => reviewFormSubmission(s.id, 'approved')}
                title="تأیید پاسخ"
              />
              <OceanButton
                size="sm"
                variant="ghost"
                icon={<XCircle className="w-3.5 h-3.5 text-rose-600" />}
                onClick={() => reviewFormSubmission(s.id, 'rejected', 'نیاز به اصلاح مدارک')}
                title="رد پاسخ"
              />
            </>
          )}
          {s.status !== 'withdrawn' && selectedForm?.allowWithdrawal && (
            <OceanButton
              size="sm"
              variant="ghost"
              onClick={() => withdrawFormSubmission(s.id)}
            >
              انصراف
            </OceanButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow="ماژول فرم‌ساز جامع تدبیر"
        title="فرم‌ساز پویا، نسخه‌بندی پایدار و مدیریت ارسال‌ها"
        subtitle="ساخت فرم‌های چندمنظوره با ۲۲ نوع فیلد، منطق شرطی مبتنی بر شناسه پایدار فیلد، حفظ کامل پاسخ‌های نسخه‌های قبلی هنگام انتشار نسخه جدید و خروجی CSV/JSON با تفکیک نسخه."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {selectedForm && (
              <OceanButton
                variant="secondary"
                icon={<Sparkles className="w-4 h-4" />}
                onClick={() => navigate(`/forms/${selectedForm.id}/studio`)}
              >
                استودیو طراحی پیشرفته
              </OceanButton>
            )}
            <OceanButton
              variant="primary"
              icon={<FilePlus2 className="w-4 h-4" />}
              disabled={!canManageRole}
              onClick={() => setCreateOpen(true)}
            >
              ایجاد فرم جدید
            </OceanButton>
          </div>
        }
      />

      <EngagementToolbar moduleLabel="فرم‌ساز" />

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <OceanPanel>
          <p className="text-[12px] text-[var(--ocean-ink-muted)]">کل فرم‌های فضای کاری</p>
          <p className="text-[22px] font-bold text-[var(--ocean-ink)] mt-1 tabular-nums">
            {toPersianDigits(wsForms.length)}
          </p>
        </OceanPanel>
        <OceanPanel>
          <p className="text-[12px] text-[var(--ocean-ink-muted)]">فرم‌های منتشرشده فعال</p>
          <p className="text-[22px] font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {toPersianDigits(wsForms.filter((f) => f.status === 'published').length)}
          </p>
        </OceanPanel>
        <OceanPanel>
          <p className="text-[12px] text-[var(--ocean-ink-muted)]">کل نسخه‌های ثبت‌شده</p>
          <p className="text-[22px] font-bold text-[var(--ocean-primary)] mt-1 tabular-nums">
            {toPersianDigits(wsForms.reduce((acc, f) => acc + f.versions.length, 0))}
          </p>
        </OceanPanel>
        <OceanPanel>
          <p className="text-[12px] text-[var(--ocean-ink-muted)]">پاسخ‌های دریافتی</p>
          <p className="text-[22px] font-bold text-[var(--ocean-ink)] mt-1 tabular-nums">
            {toPersianDigits(wsSubmissions.length)}
          </p>
        </OceanPanel>
      </div>

      {/* Forms Directory */}
      <OceanWidget className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-[15px] font-bold text-[var(--ocean-ink)]">فهرست فرم‌های فضای کاری</h2>
          <OceanSelect
            aria-label="فیلتر وضعیت فرم"
            fullWidth={false}
            className="h-8 text-[12px]"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'همه وضعیت‌ها' },
              { value: 'published', label: 'منتشرشده' },
              { value: 'draft', label: 'پیش‌نویس' },
              { value: 'paused', label: 'متوقف‌شده' },
              { value: 'closed', label: 'بسته‌شده' },
              { value: 'archived', label: 'بایگانی' },
            ]}
          />
        </div>

        <OceanDataTable
          tableId="engagement-forms-list"
          rows={filteredForms}
          columns={formColumns}
          searchPlaceholder="جستجو در عنوان یا توضیحات فرم..."
          searchPredicate={(f, q) =>
            f.title.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)
          }
          onRowClick={(f) => setSelectedFormId(f.id)}
          enableViewConfig={false}
          emptyTitle="فرمی در این فضای کاری ثبت نشده است"
          emptyDescription="برای شروع، دکمه ایجاد فرم جدید را بزنید."
        />
      </OceanWidget>

      {/* Selected Form Workspace */}
      {selectedForm && currentVersion ? (
        <OceanWidget className="space-y-4">
          <div className="flex flex-col gap-3 pb-3 border-b border-[var(--ocean-border-subtle)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[16px] font-bold text-[var(--ocean-ink)]">
                    {selectedForm.title}
                  </h2>
                  <OceanStatusBadge
                    tone={FORM_STATUS_META[selectedForm.status].tone}
                    label={FORM_STATUS_META[selectedForm.status].label}
                  />
                  <OceanStatusBadge
                    tone="info"
                    label={`نسخه فعال: v${toPersianDigits(currentVersion.versionNumber)}`}
                  />
                </div>
                <p className="text-[12.5px] text-[var(--ocean-ink-muted)] mt-1">
                  {selectedForm.description} — تعداد فیلدهای نسخه فعال:{' '}
                  {toPersianDigits(currentVersion.fields.length)} | پاسخ‌های کل:{' '}
                  {toPersianDigits(formSubmissions.length)}
                </p>
              </div>
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<Sparkles className="w-3.5 h-3.5" />}
                onClick={() => navigate(`/forms/${selectedForm.id}/studio`)}
              >
                باز کردن در استودیو ۲.۰
              </OceanButton>
            </div>

            <div className="self-start max-w-full">
              <OceanSegmentedTabs
                activeId={activeTab}
                onChange={setActiveTab}
                tabs={[
                  { id: 'builder', label: 'طراح و نسخه‌ها', count: draftFields.length },
                  { id: 'runner', label: 'اجرای زنده فرم' },
                  { id: 'submissions', label: 'پاسخ‌ها و بررسی', count: formSubmissions.length },
                  { id: 'templates', label: 'الگوهای آماده (۱۲)' },
                  { id: 'analytics_v2', label: 'تحلیل، بازبینی و CRM' },
                  { id: 'settings', label: 'تنظیمات و خروجی' },
                ]}
              />
            </div>
          </div>

          {/* TAB 1: Builder & Immutable Versioning */}
          {activeTab === 'builder' && (
            <div className="space-y-4">
              {/* Version History Strip */}
              <div className="rounded-[14px] border border-[var(--ocean-border)] bg-[var(--ocean-panel)] p-3.5 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[12.5px] font-semibold text-[var(--ocean-ink)] flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[var(--ocean-primary)]" />
                    تاریخچه نسخه‌های غیرقابل تغییر فرم (پاسخ‌های قدیمی به نسخه زمان ثبت خود متصل می‌مانند)
                  </span>
                </div>
                <div className="flex items-center flex-wrap gap-2">
                  {selectedForm.versions.map((ver) => {
                    const count = formSubmissions.filter((s) => s.formVersionId === ver.id).length;
                    return (
                      <div
                        key={ver.id}
                        className="px-3 py-1.5 rounded-[12px] bg-[var(--ocean-surface)] border border-[var(--ocean-border)] text-[12px] flex items-center gap-2"
                      >
                        <strong className="text-[var(--ocean-primary)]">
                          v{toPersianDigits(ver.versionNumber)}
                        </strong>
                        <span className="text-[var(--ocean-ink-muted)]">
                          {ver.status === 'published' ? 'فعال' : 'نسخه قبلی محفوظ'}
                        </span>
                        <span className="text-[11px] text-[var(--ocean-ink-secondary)] tabular-nums">
                          ({toPersianDigits(ver.fields.length)} فیلد · {toPersianDigits(count)} پاسخ)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {circularFields.length > 0 && (
                <div className="rounded-[12px] border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-[12.5px] text-amber-800 dark:text-amber-200">
                  هشدار منطق شرطی: وابستگی حلقوی بین فیلدهای {circularFields.join('، ')} شناسایی شد. انتشار نسخه جدید تا رفع چرخه مسدود است.
                </div>
              )}

              {/* Field List */}
              <div className="space-y-2">
                {draftFields.map((fld, index) => (
                  <div
                    key={fld.id}
                    className="rounded-[14px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-mono text-[var(--ocean-ink-muted)]" dir="ltr">
                          #{toPersianDigits(index + 1)} · {fld.id}
                        </span>
                        <span className="text-[13.5px] font-semibold text-[var(--ocean-ink)]">
                          {fld.label}
                        </span>
                        <OceanStatusBadge
                          tone="neutral"
                          label={FIELD_TYPE_OPTIONS.find((o) => o.value === fld.type)?.label ?? fld.type}
                        />
                        {fld.required && <OceanStatusBadge tone="danger" label="الزامی" />}
                      </div>
                      {(fld.visibilityConditions?.length || fld.conditionalRequiredRules?.length) && (
                        <p className="text-[11.5px] text-[var(--ocean-primary)]">
                          {fld.visibilityConditions?.length
                            ? `شرط نمایش: اگر فیلد ${fld.visibilityConditions[0].sourceFieldId} ${fld.visibilityConditions[0].operator} «${String(fld.visibilityConditions[0].value)}» باشد`
                            : ''}
                          {fld.conditionalRequiredRules?.length
                            ? ` · شرط الزامی شدن: بر اساس ${fld.conditionalRequiredRules[0].sourceFieldId}`
                            : ''}
                        </p>
                      )}
                    </div>
                    {canManageRole && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <OceanButton
                          size="sm"
                          variant="ghost"
                          disabled={index === 0}
                          onClick={() => {
                            const next = [...draftFields];
                            [next[index - 1], next[index]] = [next[index], next[index - 1]];
                            setDraftFields(next);
                          }}
                        >
                          بالا
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="ghost"
                          disabled={index === draftFields.length - 1}
                          onClick={() => {
                            const next = [...draftFields];
                            [next[index + 1], next[index]] = [next[index], next[index + 1]];
                            setDraftFields(next);
                          }}
                        >
                          پایین
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="ghost"
                          icon={<Trash2 className="w-3.5 h-3.5 text-rose-600" />}
                          onClick={() => setDraftFields((prev) => prev.filter((x) => x.id !== fld.id))}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Add Field Box */}
              {canManageRole && (
                <OceanPanel className="space-y-3">
                  <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                    افزودن فیلد جدید به پیش‌نویس نسخه بعدی
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <OceanField label="عنوان فیلد" required>
                      <OceanInput
                        value={newFieldLabel}
                        onChange={(e) => setNewFieldLabel(e.target.value)}
                        placeholder="مثلاً: نام تیم یا سابقه فعالیت"
                      />
                    </OceanField>
                    <OceanField label="نوع فیلد (۲۲ نوع پشتیبانی‌شده)">
                      <OceanSelect
                        value={newFieldType}
                        onChange={(e) => setNewFieldType(e.target.value as FormFieldType)}
                        options={FIELD_TYPE_OPTIONS}
                      />
                    </OceanField>
                    <OceanField label="الزام و گزینه‌ها">
                      <div className="flex items-center gap-2.5 h-10">
                        <ToggleSwitch
                          checked={newFieldRequired}
                          onChange={setNewFieldRequired}
                          ariaLabel="فیلد الزامی است"
                        />
                        <span className="text-[12.5px] text-[var(--ocean-ink)]">فیلد الزامی است</span>
                      </div>
                    </OceanField>
                  </div>

                  {['single_choice', 'multiple_choice', 'dropdown', 'ranking'].includes(newFieldType) && (
                    <OceanField label="گزینه‌ها (با ویرگول فارسی یا انگلیسی جدا کنید)">
                      <OceanInput
                        value={newFieldOptions}
                        onChange={(e) => setNewFieldOptions(e.target.value)}
                        placeholder="حضوری، آنلاین، ترکیبی"
                      />
                    </OceanField>
                  )}

                  {/* Conditional Rule */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 pt-2 border-t border-[var(--ocean-border-subtle)]">
                    <OceanField label="منطق شرطی فیلد">
                      <OceanSelect
                        value={condMode}
                        onChange={(e) => setCondMode(e.target.value as 'none' | 'visible' | 'required')}
                        options={[
                          { value: 'none', label: 'بدون شرط' },
                          { value: 'visible', label: 'نمایش شرطی (Show/Hide)' },
                          { value: 'required', label: 'الزامی شدن شرطی' },
                        ]}
                      />
                    </OceanField>
                    {condMode !== 'none' && (
                      <>
                        <OceanField label="بر اساس فیلد منبع (شناسه پایدار)">
                          <OceanSelect
                            value={condSourceId}
                            onChange={(e) => setCondSourceId(e.target.value)}
                            options={[
                              { value: '', label: 'انتخاب فیلد...' },
                              ...draftFields.map((f) => ({ value: f.id, label: `${f.label} (${f.id})` })),
                            ]}
                          />
                        </OceanField>
                        <OceanField label="عملگر شرط">
                          <OceanSelect
                            value={condOperator}
                            onChange={(e) => setCondOperator(e.target.value as ConditionOperator)}
                            options={[
                              { value: 'equals', label: 'برابر باشد با' },
                              { value: 'not_equals', label: 'برابر نباشد با' },
                              { value: 'includes', label: 'شامل باشد' },
                              { value: 'is_truthy', label: 'تیک خورده / پر باشد' },
                            ]}
                          />
                        </OceanField>
                        <OceanField label="مقدار مقایسه">
                          <OceanInput
                            value={condValue}
                            onChange={(e) => setCondValue(e.target.value)}
                            placeholder="مقدار هدف..."
                          />
                        </OceanField>
                      </>
                    )}
                  </div>

                  <div className="flex items-center justify-between flex-wrap gap-3 pt-2">
                    <OceanButton
                      variant="secondary"
                      icon={<Plus className="w-4 h-4" />}
                      onClick={handleAddFieldToDraft}
                    >
                      افزودن به ساختار فرم
                    </OceanButton>

                    <div className="flex items-center flex-wrap gap-2">
                      <OceanInput
                        className="w-64 h-9"
                        value={versionNote}
                        onChange={(e) => setVersionNote(e.target.value)}
                        placeholder="یادداشت تغییرات نسخه جدید..."
                      />
                      <OceanButton
                        variant="primary"
                        icon={<GitBranch className="w-4 h-4" />}
                        onClick={handlePublishVersion}
                        disabled={circularFields.length > 0 || draftFields.length === 0}
                      >
                        انتشار نسخه v{toPersianDigits(currentVersion.versionNumber + 1)}
                      </OceanButton>
                    </div>
                  </div>
                </OceanPanel>
              )}
            </div>
          )}

          {/* TAB 2: Live Form Runner */}
          {activeTab === 'runner' && (
            <div className="space-y-4">
              <OceanPanel className="space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">
                    انتخاب یا ثبت شرکت‌کننده ارسال‌کننده فرم
                  </p>
                  <OceanSegmentedTabs
                    activeId={runnerParticipantMode}
                    onChange={(id) => setRunnerParticipantMode(id as 'existing' | 'external')}
                    tabs={[
                      { id: 'existing', label: 'شرکت‌کننده ثبت‌شده' },
                      { id: 'external', label: 'شرکت‌کننده خارجی جدید (بدون ایجاد حساب تدبیر)' },
                    ]}
                  />
                </div>

                {runnerParticipantMode === 'existing' ? (
                  <OceanSelect
                    aria-label="انتخاب شرکت‌کننده"
                    value={selectedParticipantId}
                    onChange={(e) => setSelectedParticipantId(e.target.value)}
                    options={repo.participants.map((p) => ({
                      value: p.id,
                      label: `${p.fullName} — ${p.email}${p.tadbirUserId ? ' (کاربر تدبیر)' : ' (شرکت‌کننده خارجی)'}`,
                    }))}
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <OceanInput
                      value={extName}
                      onChange={(e) => setExtName(e.target.value)}
                      placeholder="نام و نام خانوادگی شرکت‌کننده"
                    />
                    <OceanInput
                      dir="ltr"
                      value={extEmail}
                      onChange={(e) => setExtEmail(e.target.value)}
                      placeholder="email@example.ir"
                    />
                    <OceanInput
                      dir="ltr"
                      value={extPhone}
                      onChange={(e) => setExtPhone(e.target.value)}
                      placeholder="09120000000"
                    />
                  </div>
                )}
              </OceanPanel>

              <SharedFormRenderer
                key={currentVersion.id}
                version={currentVersion}
                pages={v2.wsFormPages.filter((p) => p.formVersionId === currentVersion.id)}
                sections={v2.wsFormSections.filter((s) => s.formVersionId === currentVersion.id)}
                fieldExtensions={v2.wsFormFieldExtensions.filter(
                  (ext) => ext.formVersionId === currentVersion.id
                )}
                conditionalRules={v2.wsFormConditionalRules.filter(
                  (r) => r.formVersionId === currentVersion.id
                )}
                calculationRules={v2.wsFormCalculationRules.filter(
                  (c) => c.formVersionId === currentVersion.id
                )}
                allowDraft
                submitLabel={`ثبت پاسخ در نسخه v${toPersianDigits(currentVersion.versionNumber)}`}
                onSubmit={({ answers, attachments, status }) => {
                  let pid: string | null = selectedParticipantId || null;
                  if (runnerParticipantMode === 'external') {
                    if (!extName.trim() || !extEmail.trim()) {
                      return { ok: false, message: 'نام و ایمیل شرکت‌کننده خارجی الزامی است.' };
                    }
                    const created = upsertParticipant({
                      fullName: extName,
                      email: extEmail,
                      phone: extPhone || '09120000000',
                    });
                    pid = created.id;
                  }
                  return submitFormResponse({
                    formId: selectedForm.id,
                    participantId: pid,
                    answers,
                    attachments,
                    status,
                  });
                }}
              />
            </div>
          )}

          {/* TAB 3: Submissions Review */}
          {activeTab === 'submissions' && (
            <OceanDataTable
              tableId={`form-subs-${selectedForm.id}`}
              rows={formSubmissions}
              columns={submissionColumns}
              searchPlaceholder="جستجو در شناسه یا نام ارسال‌کننده..."
              searchPredicate={(s, q) => {
                const p = repo.participants.find((x) => x.id === s.participantId);
                return (
                  s.id.toLowerCase().includes(q) ||
                  (p?.fullName.toLowerCase().includes(q) ?? false)
                );
              }}
              enableViewConfig={false}
              emptyTitle="هنوز پاسخی برای این فرم ثبت نشده است"
              emptyDescription="از تب اجرای زنده فرم می‌توانید پاسخ جدید ثبت کنید."
            />
          )}

          {/* TAB 4: Settings & Version-Aware Export */}
          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <OceanPanel className="space-y-3">
                <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                  وضعیت چرخه حیات و سیاست‌های ارسال
                </h3>
                <div className="flex items-center flex-wrap gap-2">
                  {(['published', 'paused', 'closed', 'archived'] as FormLifecycleStatus[]).map((st) => (
                    <OceanButton
                      key={st}
                      size="sm"
                      variant={selectedForm.status === st ? 'primary' : 'secondary'}
                      disabled={!canManageRole}
                      icon={
                        st === 'archived' ? (
                          <Archive className="w-3.5 h-3.5" />
                        ) : st === 'published' ? (
                          <RotateCcw className="w-3.5 h-3.5" />
                        ) : undefined
                      }
                      onClick={() =>
                        updateFormMeta(selectedForm.id, {
                          status: st,
                          submissionsEnabled: st === 'published',
                        })
                      }
                    >
                      {FORM_STATUS_META[st].label}
                    </OceanButton>
                  ))}
                </div>

                <div className="space-y-2.5 pt-2 text-[13px]">
                  <div className="flex items-center gap-2.5">
                    <ToggleSwitch
                      disabled={!canManageRole}
                      checked={selectedForm.preventDuplicateByParticipant}
                      onChange={(next) =>
                        updateFormMeta(selectedForm.id, {
                          preventDuplicateByParticipant: next,
                        })
                      }
                      ariaLabel="جلوگیری از ارسال تکراری برای یک شرکت‌کننده"
                    />
                    <span className="text-[var(--ocean-ink)]">
                      جلوگیری از ارسال تکراری برای یک شرکت‌کننده
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ToggleSwitch
                      disabled={!canManageRole}
                      checked={selectedForm.allowWithdrawal}
                      onChange={(next) =>
                        updateFormMeta(selectedForm.id, { allowWithdrawal: next })
                      }
                      ariaLabel="امکان بازپس‌گیری پاسخ ثبت‌شده"
                    />
                    <span className="text-[var(--ocean-ink)]">
                      امکان بازپس‌گیری (Withdrawal) پاسخ ثبت‌شده
                    </span>
                  </div>
                </div>
              </OceanPanel>

              <OceanPanel className="space-y-3">
                <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                  خروجی داده‌ها با حفظ نگاشت نسخه‌ها
                </h3>
                <p className="text-[12.5px] text-[var(--ocean-ink-muted)] leading-relaxed">
                  در خروجی CSV، پاسخ‌های نسخه v1 و v2 هرکدام با ستون مشخص <code>FormVersion</code> و برچسب دقیق فیلدهای همان نسخه تفسیر و ذخیره می‌شوند تا تغییرات بعدی فرم باعث تخریب داده‌های تاریخی نشود.
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <OceanButton
                    variant="primary"
                    icon={<Download className="w-4 h-4" />}
                    onClick={handleExportCsv}
                  >
                    دانلود خروجی CSV با تفکیک نسخه ({toPersianDigits(formSubmissions.length)} ردیف)
                  </OceanButton>
                </div>
              </OceanPanel>
            </div>
          )}

          {/* TAB 5: Templates Gallery (12 Templates) */}
          {activeTab === 'templates' && (
            <FormsTemplatesPanel
              onInstantiated={(newFormId) => {
                setSelectedFormId(newFormId);
                setActiveTab('runner');
              }}
            />
          )}

          {/* TAB 6: Analytics, Multi-Round Review, CRM Conversion & Schema v7 Governance */}
          {activeTab === 'analytics_v2' && (
            <FormsAnalyticsAndGovernancePanel activeForm={selectedForm} />
          )}
        </OceanWidget>
      ) : (
        <OceanEmptyState
          title="فرمی انتخاب نشده است"
          description="یک فرم جدید در این فضای کاری بسازید تا طراح، نسخه‌بندی و پاسخ‌ها فعال شود."
        />
      )}

      {/* Create Form Modal */}
      <OceanDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ایجاد فرم جدید"
        description="فرم جدید با نسخه اولیه v1 در فضای کاری فعلی ساخته و منتشر می‌شود."
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setCreateOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateForm}>
              ساخت فرم
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="عنوان فرم" required>
            <OceanInput
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="مثلاً: فرم درخواست غرفه نمایشگاه فناوری"
            />
          </OceanField>
          <OceanField label="توضیحات">
            <OceanTextarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="هدف و راهنمای تکمیل فرم..."
            />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="دسته‌بندی">
              <OceanInput value={newCategory} onChange={(e) => setNewCategory(e.target.value)} />
            </OceanField>
            <OceanField label="کاربرد ماژولی">
              <OceanSelect
                value={newPurpose}
                onChange={(e) => setNewPurpose(e.target.value as FormDefinition['purpose'])}
                options={Object.entries(PURPOSE_LABELS).map(([value, label]) => ({ value, label }))}
              />
            </OceanField>
          </div>
        </div>
      </OceanDialog>

      {/* Submission Inspector Modal */}
      <OceanDialog
        open={Boolean(inspectSub)}
        onClose={() => setInspectSub(null)}
        title="جزئیات پاسخ ثبت‌شده (تفسیر بر اساس نسخه زمان ارسال)"
        maxWidthClass="max-w-2xl"
      >
        {inspectSub && selectedForm && (
          <div className="space-y-3">
            {(() => {
              const ver = selectedForm.versions.find((v) => v.id === inspectSub.formVersionId);
              return (
                <>
                  <div className="flex items-center gap-2 flex-wrap text-[12px]">
                    <OceanStatusBadge
                      tone="info"
                      label={`نسخه مرجع پاسخ: v${toPersianDigits(ver?.versionNumber ?? 1)}`}
                    />
                    <span className="text-[var(--ocean-ink-muted)]">
                      تاریخ ثبت: {toPersianDigits(inspectSub.submittedAt)}
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--ocean-border-subtle)] rounded-[12px] border border-[var(--ocean-border)]">
                    {(ver?.fields ?? []).map((fld) => {
                      const val = inspectSub.answers[fld.id];
                      if (fld.type === 'section_heading' || fld.type === 'info_text') return null;
                      return (
                        <div key={fld.id} className="p-3 flex items-start justify-between gap-4 text-[13px]">
                          <span className="text-[var(--ocean-ink-muted)]">{fld.label}</span>
                          <span className="font-medium text-[var(--ocean-ink)] text-left">
                            {Array.isArray(val)
                              ? val.join('، ')
                              : typeof val === 'boolean'
                                ? val
                                  ? 'بله / تأییدشده'
                                  : 'خیر'
                                : val === undefined || val === null || val === ''
                                  ? '—'
                                  : typeof val === 'object'
                                    ? JSON.stringify(val)
                                    : String(val)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </OceanDialog>
    </PageSurface>
  );
};
