import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ClipboardList,
  Download,
  FilePlus2,
  GitBranch,
  Inbox,
  Layers,
  MessageSquare,
  Play,
  Plus,
  Rocket,
  Upload,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { Checkbox } from '../../../components/ui/Checkbox';
import {
  OceanField,
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
  OceanTextarea,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { ChatOpsHeader } from '../components/ChatOpsHeaders';
import { CO_DEMO_VIEWERS, useChatOps } from '../useChatOps';
import {
  OPS_FIELD_TYPE_LABELS,
  OPS_PRIORITY_LABELS,
  type OperationalAccessPolicy,
  type OperationalFieldDefinition,
  type OperationalFieldType,
  type OperationalRecord,
  type OperationalRecordPriority,
} from '../types';
import { diffDaysIso } from '../engine';

/* ==================== 1. OPERATIONAL RECORDS DASHBOARD (/operational-records) ==================== */

export const OperationalRecordsDashboardPage: React.FC = () => {
  const co = useChatOps();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [registryFilter, setRegistryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [quickFilter, setQuickFilter] = useState<'all' | 'mine' | 'overdue' | 'high'>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create Record State
  const activeRegistries = useMemo(
    () => co.wsRegistries.filter((r) => r.status === 'active'),
    [co.wsRegistries]
  );
  const [newRegistryId, setNewRegistryId] = useState(activeRegistries[0]?.id || '');
  const typesForRegistry = useMemo(
    () => co.wsRecordTypes.filter((t) => t.registryId === (newRegistryId || activeRegistries[0]?.id)),
    [co.wsRecordTypes, newRegistryId, activeRegistries]
  );
  const [newTypeId, setNewTypeId] = useState(typesForRegistry[0]?.id || '');
  const resolvedTypeId = typesForRegistry.some((t) => t.id === newTypeId)
    ? newTypeId
    : typesForRegistry[0]?.id || '';
  const publishedSchema = useMemo(() => {
    const rt = co.wsRecordTypes.find((t) => t.id === resolvedTypeId);
    if (!rt) return null;
    return co.wsSchemaVersions.find((s) => s.id === rt.currentPublishedSchemaVersionId) ?? null;
  }, [co.wsRecordTypes, co.wsSchemaVersions, resolvedTypeId]);

  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPriority, setNewPriority] = useState<OperationalRecordPriority>('medium');
  const [newClassification, setNewClassification] = useState<OperationalRecord['classification']>('standard');
  const [newAssigneeId, setNewAssigneeId] = useState<string>('usr-2002');
  const [newDueAt, setNewDueAt] = useState<string>('2026-12-05');
  const [newFieldValues, setNewFieldValues] = useState<Record<string, unknown>>({});

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return co.authorizedOpsRecords.filter((rec) => {
      if (registryFilter !== 'all' && rec.registryId !== registryFilter) return false;
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      if (quickFilter === 'mine' && rec.assigneeUserId !== co.actorUserId && rec.ownerUserId !== co.actorUserId) {
        return false;
      }
      if (quickFilter === 'overdue') {
        const isClosed = rec.lifecycleStage === 'closed' || rec.lifecycleStage === 'resolved' || rec.lifecycleStage === 'cancelled' || rec.lifecycleStage === 'archived';
        if (isClosed || !rec.dueAt || diffDaysIso(rec.dueAt, co.referenceDate) <= 0) return false;
      }
      if (quickFilter === 'high' && rec.priority !== 'high' && rec.priority !== 'critical') return false;
      if (!q) return true;
      return (
        rec.recordNumber.toLowerCase().includes(q) ||
        rec.title.toLowerCase().includes(q) ||
        rec.description.toLowerCase().includes(q)
      );
    });
  }, [co.authorizedOpsRecords, co.actorUserId, co.referenceDate, search, registryFilter, statusFilter, quickFilter]);

  const handleCreateRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const targetRegId = newRegistryId || activeRegistries[0]?.id;
    if (!targetRegId || !resolvedTypeId) return;
    const res = co.createOperationalRecord({
      registryId: targetRegId,
      recordTypeId: resolvedTypeId,
      title: newTitle,
      description: newDescription,
      priority: newPriority,
      classification: newClassification,
      assigneeUserId: newAssigneeId || null,
      dueAt: newDueAt || null,
      initialStatus: 'submitted',
      fieldValues: newFieldValues,
    });
    if (res.ok && res.recordId) {
      setNewTitle('');
      setNewDescription('');
      setNewFieldValues({});
      setShowCreateForm(false);
      navigate(`/operational-records/${res.recordId}`);
    }
  };

  return (
    <div className="space-y-5">
      <ChatOpsHeader
        domain="operational-records"
        title="مدیریت سوابق و پرونده‌های عملیاتی (Operational Records 2.0)"
        subtitle="دفاتر ثبت قابل پیکربندی، اسکیماهای نسخه‌بندی‌شده تغییرناپذیر، چرخه عمر کنترل‌شده، اقدامات اصلاحی، شواهد و تصاعد تأخیر."
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowCreateForm((v) => !v)}
            className="whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 ml-1.5" />
            ثبت پرونده عملیاتی جدید
          </Button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'کل پرونده‌های مجاز', value: co.opsReport.totalRecords, sub: `${toPersianDigits(co.wsRegistries.length)} دفتر ثبت` },
          { label: 'پرونده‌های باز', value: co.opsReport.openRecords, sub: `${toPersianDigits(co.opsReport.actionsTotal - co.opsReport.actionsCompleted)} اقدام باز` },
          { label: 'معوق نسبت به تاریخ مرجع', value: co.opsReport.overdueRecords, sub: `تاریخ مرجع: ${co.referenceDate}` },
          { label: 'نرخ اختتام (Closure)', value: co.opsReport.closureRatePercent !== null ? `${toPersianDigits(co.opsReport.closureRatePercent)}٪` : '—', sub: `${toPersianDigits(co.opsReport.resolvedOrClosedCount)} حل یا مختومه‌شده` },
        ].map((kpi) => (
          <OceanPanel key={kpi.label} className="p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {typeof kpi.value === 'number' ? toPersianDigits(kpi.value) : kpi.value}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{kpi.sub}</div>
          </OceanPanel>
        ))}
      </div>

      {/* Dynamic Schema-Driven Create Record Panel */}
      {showCreateForm && (
        <OceanPanel className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              ثبت پرونده جدید {publishedSchema ? `(مطابق اسکیمای منتشرشده v${toPersianDigits(publishedSchema.versionNumber)})` : ''}
            </h2>
            <Button variant="ghost" size="sm" onClick={() => setShowCreateForm(false)}>
              بستن
            </Button>
          </div>
          <form onSubmit={handleCreateRecord} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <OceanField label="دفتر ثبت (Registry)">
                <CustomSelect
                  value={newRegistryId || activeRegistries[0]?.id || ''}
                  onChange={(v) => {
                    setNewRegistryId(v);
                    setNewFieldValues({});
                  }}
                  options={activeRegistries.map((rg) => ({ value: rg.id, label: `${rg.registryCode} — ${rg.name}` }))}
                />
              </OceanField>
              <OceanField label="نوع پرونده">
                <CustomSelect
                  value={resolvedTypeId}
                  onChange={(v) => {
                    setNewTypeId(v);
                    setNewFieldValues({});
                  }}
                  options={typesForRegistry.map((t) => ({ value: t.id, label: t.name }))}
                />
              </OceanField>
              <OceanField label="اولویت و محرمانگی">
                <div className="grid grid-cols-2 gap-2">
                  <CustomSelect
                    value={newPriority}
                    onChange={(v) => setNewPriority(v as OperationalRecordPriority)}
                    options={[
                      { value: 'low', label: 'عادی' },
                      { value: 'medium', label: 'متوسط' },
                      { value: 'high', label: 'بالا' },
                      { value: 'critical', label: 'بحرانی' },
                    ]}
                  />
                  <CustomSelect
                    value={newClassification}
                    onChange={(v) => setNewClassification(v as OperationalRecord['classification'])}
                    options={[
                      { value: 'standard', label: 'عادی' },
                      { value: 'internal', label: 'داخلی' },
                      { value: 'confidential', label: 'محرمانه' },
                    ]}
                  />
                </div>
              </OceanField>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <OceanField label="عنوان پرونده" required>
                  <OceanInput
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="شرح کوتاه رخداد، بازرسی یا پرونده عملیاتی..."
                  />
                </OceanField>
              </div>
              <OceanField label="مسئول اجرا و سررسید">
                <div className="grid grid-cols-2 gap-2">
                  <CustomSelect
                    value={newAssigneeId}
                    onChange={setNewAssigneeId}
                    options={[
                      { value: '', label: 'بدون تخصیص' },
                      ...CO_DEMO_VIEWERS.map((v) => ({ value: v.userId, label: v.name })),
                    ]}
                  />
                  <OceanInput
                    type="date"
                    value={newDueAt}
                    onChange={(e) => setNewDueAt(e.target.value)}
                    aria-label="تاریخ سررسید پرونده"
                  />
                </div>
              </OceanField>
            </div>

            <OceanField label="شرح کامل پرونده">
              <OceanTextarea
                rows={2}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="جزئیات زمینه، اثر عملیاتی و شرح اولیه..."
              />
            </OceanField>

            {/* Dynamic Schema Fields */}
            {publishedSchema && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  فیلدهای اختصاصی اسکیما نسخه v{toPersianDigits(publishedSchema.versionNumber)}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {publishedSchema.fieldDefinitionsSnapshot.map((field) => (
                    <DynamicOperationalFieldInput
                      key={field.key}
                      field={field}
                      value={newFieldValues[field.key]}
                      onChange={(val) =>
                        setNewFieldValues((prev) => ({ ...prev, [field.key]: val }))
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowCreateForm(false)}>
                انصراف
              </Button>
              <Button type="submit" variant="primary">
                ثبت پرونده و تخصیص شماره یکتا
              </Button>
            </div>
          </form>
        </OceanPanel>
      )}

      {/* Filter Bar */}
      <OceanPanel className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'all', label: 'همه پرونده‌ها' },
            { key: 'mine', label: 'ارجاع‌شده به من / مالکیت من' },
            { key: 'overdue', label: 'معوق (گذشته از سررسید)' },
            { key: 'high', label: 'اولویت بالا و بحرانی' },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setQuickFilter(f.key as typeof quickFilter)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                quickFilter === f.key
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6">
            <OceanInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو بر اساس شماره پرونده (INC-2026-...) یا عنوان..."
              aria-label="جستجوی پرونده‌های عملیاتی"
            />
          </div>
          <div className="md:col-span-3">
            <CustomSelect
              value={registryFilter}
              onChange={setRegistryFilter}
              options={[
                { value: 'all', label: 'همه دفاتر ثبت' },
                ...co.wsRegistries.map((rg) => ({ value: rg.id, label: rg.name })),
              ]}
            />
          </div>
          <div className="md:col-span-3">
            <CustomSelect
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'همه وضعیت‌ها' },
                { value: 'draft', label: 'پیش‌نویس' },
                { value: 'submitted', label: 'ثبت و ارسال‌شده' },
                { value: 'under_review', label: 'در حال بررسی' },
                { value: 'active', label: 'در دست اقدام' },
                { value: 'resolved', label: 'حل‌شده' },
                { value: 'closed', label: 'بسته‌شده' },
              ]}
            />
          </div>
        </div>
      </OceanPanel>

      {/* Records Table */}
      <OceanPanel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right" data-testid="ops-records-table">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 font-medium">شماره و اسکیما</th>
                <th className="px-4 py-3 font-medium">عنوان پرونده</th>
                <th className="px-4 py-3 font-medium">دفتر ثبت</th>
                <th className="px-4 py-3 font-medium">وضعیت و اولویت</th>
                <th className="px-4 py-3 font-medium">مسئول و سررسید</th>
                <th className="px-4 py-3 font-medium">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    هیچ پرونده مجازی با فیلترهای انتخابی یافت نشد.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const reg = co.wsRegistries.find((r) => r.id === rec.registryId);
                  const sch = co.wsSchemaVersions.find((s) => s.id === rec.schemaVersionId);
                  const statusDef = sch?.statusDefinitionsSnapshot.find((s) => s.key === rec.status);
                  const overdueDays =
                    rec.dueAt &&
                    rec.lifecycleStage !== 'closed' &&
                    rec.lifecycleStage !== 'resolved' &&
                    rec.lifecycleStage !== 'cancelled' &&
                    rec.lifecycleStage !== 'archived'
                      ? diffDaysIso(rec.dueAt, co.referenceDate)
                      : 0;
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">
                          {rec.recordNumber}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          اسکیما v{toPersianDigits(sch?.versionNumber ?? 1)}
                          {rec.classification === 'confidential' ? ' · محرمانه' : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 min-w-[220px]">
                        <button
                          type="button"
                          onClick={() => navigate(`/operational-records/${rec.id}`)}
                          className="text-right font-semibold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          {rec.title}
                        </button>
                        <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {rec.description}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {reg?.name || '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap space-y-1">
                        <div>
                          <OceanStatusBadge
                            tone={statusDef?.tone ?? 'info'}
                            label={statusDef?.label ?? rec.status}
                          />
                        </div>
                        <div className="text-[11px] text-slate-500">
                          اولویت: {OPS_PRIORITY_LABELS[rec.priority]}
                          {rec.escalationState === 'escalated' ? ' · تصاعدشده' : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="text-slate-800 dark:text-slate-200">
                          {rec.assigneeName || 'تخصیص‌نیافته'}
                        </div>
                        <div
                          className={`text-[11px] tabular-nums mt-0.5 ${
                            overdueDays > 0 ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500'
                          }`}
                        >
                          {rec.dueAt ? `سررسید: ${rec.dueAt}` : 'بدون سررسید'}
                          {overdueDays > 0 ? ` (${toPersianDigits(overdueDays)} روز تأخیر)` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => navigate(`/operational-records/${rec.id}`)}
                          >
                            مشاهده پرونده
                          </Button>
                          {rec.linkedChatConversationId && (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`گفتگوی متصل به ${rec.recordNumber}`}
                              onClick={() => navigate(`/chat?conv=${rec.linkedChatConversationId}`)}
                            >
                              <MessageSquare className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </OceanPanel>
    </div>
  );
};

/* ==================== DYNAMIC FIELD INPUT HELPER ==================== */

export const DynamicOperationalFieldInput: React.FC<{
  field: OperationalFieldDefinition;
  value: unknown;
  onChange: (val: unknown) => void;
}> = ({ field, value, onChange }) => {
  if (field.fieldType === 'long_text') {
    return (
      <OceanField label={field.label} required={field.required}>
        <OceanTextarea
          rows={2}
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
        />
      </OceanField>
    );
  }
  if (field.fieldType === 'single_select') {
    return (
      <OceanField label={field.label} required={field.required}>
        <CustomSelect
          value={String(value ?? '')}
          onChange={onChange}
          options={[
            { value: '', label: 'انتخاب کنید...' },
            ...(field.options ?? []).map((opt) => ({ value: opt, label: opt })),
          ]}
        />
      </OceanField>
    );
  }
  if (field.fieldType === 'multi_select') {
    const selected = Array.isArray(value) ? value.map(String) : [];
    return (
      <OceanField label={field.label} required={field.required}>
        <div className="flex flex-wrap gap-3 pt-1">
          {(field.options ?? []).map((opt) => (
            <Checkbox
              key={opt}
              checked={selected.includes(opt)}
              onChange={(checked) =>
                onChange(checked ? Array.from(new Set([...selected, opt])) : selected.filter((x) => x !== opt))
              }
              label={opt}
            />
          ))}
        </div>
      </OceanField>
    );
  }
  if (field.fieldType === 'boolean') {
    return (
      <div className="flex items-center pt-5">
        <Checkbox checked={Boolean(value)} onChange={onChange} label={field.label} />
      </div>
    );
  }
  if (field.fieldType === 'date') {
    return (
      <OceanField label={field.label} required={field.required}>
        <OceanInput
          type="date"
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
        />
      </OceanField>
    );
  }
  if (field.fieldType === 'integer' || field.fieldType === 'decimal') {
    return (
      <OceanField label={field.label} required={field.required}>
        <OceanInput
          type="number"
          value={value === undefined || value === null ? '' : String(value)}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        />
      </OceanField>
    );
  }
  return (
    <OceanField label={field.label} required={field.required}>
      <OceanInput
        value={String(value ?? '')}
        onChange={(e) => onChange(e.target.value)}
      />
    </OceanField>
  );
};

/* ==================== 2. REGISTRIES, SCHEMA STUDIO & TEMPLATES (/operational-records/registries) ==================== */

export const OperationalRegistriesSchemaPage: React.FC = () => {
  const co = useChatOps();

  // New Registry Form
  const [regCode, setRegCode] = useState('');
  const [regName, setRegName] = useState('');
  const [regCategory, setRegCategory] = useState('عملیات و کنترل');
  const [regPrefix, setRegPrefix] = useState('OPS');
  const [regPolicy, setRegPolicy] = useState<OperationalAccessPolicy>('workspace_all');
  const [typeName, setTypeName] = useState('');

  // Schema Studio State
  const [selectedTypeId, setSelectedTypeId] = useState(co.wsRecordTypes[0]?.id || '');
  const schemasForType = useMemo(
    () =>
      co.wsSchemaVersions
        .filter((s) => s.recordTypeId === selectedTypeId)
        .sort((a, b) => b.versionNumber - a.versionNumber),
    [co.wsSchemaVersions, selectedTypeId]
  );
  const draftSchema = useMemo(
    () => schemasForType.find((s) => s.status === 'draft') ?? null,
    [schemasForType]
  );
  const [newFieldKey, setNewFieldKey] = useState('');
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<OperationalFieldType>('text');
  const [newFieldRequired, setNewFieldRequired] = useState(false);

  const handleCreateRegistry = (e: React.FormEvent) => {
    e.preventDefault();
    const res = co.createRegistryWithTypeAndSchema({
      registryCode: regCode,
      name: regName,
      description: `دفتر ثبت اختصاصی ${regName}`,
      category: regCategory,
      prefix: regPrefix,
      accessPolicy: regPolicy,
      typeName: typeName || regName,
      typeCode: regPrefix,
    });
    if (res.ok) {
      setRegCode('');
      setRegName('');
      setTypeName('');
    }
  };

  const handleAddFieldToDraft = () => {
    if (!draftSchema || !newFieldKey.trim() || !newFieldLabel.trim()) return;
    const cleanKey = newFieldKey.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const nextFields: OperationalFieldDefinition[] = [
      ...draftSchema.fieldDefinitionsSnapshot,
      {
        key: cleanKey,
        label: newFieldLabel.trim(),
        fieldType: newFieldType,
        required: newFieldRequired,
        options: newFieldType === 'single_select' || newFieldType === 'multi_select' ? ['گزینه ۱', 'گزینه ۲'] : undefined,
        classification: 'standard',
        displayOrder: draftSchema.fieldDefinitionsSnapshot.length + 1,
      },
    ];
    co.updateDraftSchemaVersion(draftSchema.id, { fieldDefinitionsSnapshot: nextFields });
    setNewFieldKey('');
    setNewFieldLabel('');
    setNewFieldRequired(false);
  };

  return (
    <div className="space-y-5">
      <ChatOpsHeader
        domain="operational-records"
        title="دفاتر ثبت، استودیو نسخه‌بندی اسکیما و قالب‌ها"
        subtitle="پیکربندی دفاتر ثبت، تکامل نسخه‌بندی‌شده اسکیماها (v1 → v2 → v3 بدون شکستن پرونده‌های قدیمی) و شروع سریع از قالب‌ها."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Registries List + Create */}
        <div className="lg:col-span-5 space-y-5">
          <OceanPanel className="p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-600" />
              دفاتر ثبت فعال و بایگانی ({toPersianDigits(co.wsRegistries.length)})
            </h2>
            <div className="space-y-2.5">
              {co.wsRegistries.map((rg) => {
                const count = co.authorizedOpsRecords.filter((r) => r.registryId === rg.id).length;
                return (
                  <div
                    key={rg.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-300">
                          {rg.registryCode}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {rg.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {rg.category} · {toPersianDigits(count)} پرونده · {rg.status === 'active' ? 'فعال' : 'بایگانی'}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => co.toggleArchiveRegistry(rg.id)}
                      className="whitespace-nowrap shrink-0"
                    >
                      <Archive className="w-3.5 h-3.5 ml-1" />
                      {rg.status === 'active' ? 'بایگانی' : 'بازگردانی'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </OceanPanel>

          <OceanPanel className="p-5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              ایجاد دفتر ثبت جدید
            </h2>
            <form onSubmit={handleCreateRegistry} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <OceanField label="کد یکتا" required>
                  <OceanInput value={regCode} onChange={(e) => setRegCode(e.target.value)} placeholder="REG-AUD" />
                </OceanField>
                <OceanField label="پیشوند شماره‌گذاری" required>
                  <OceanInput value={regPrefix} onChange={(e) => setRegPrefix(e.target.value)} placeholder="AUD" />
                </OceanField>
              </div>
              <OceanField label="نام دفتر ثبت" required>
                <OceanInput value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="دفتر ثبت ممیزی داخلی" />
              </OceanField>
              <div className="grid grid-cols-2 gap-2.5">
                <OceanField label="دسته‌بندی">
                  <OceanInput value={regCategory} onChange={(e) => setRegCategory(e.target.value)} />
                </OceanField>
                <OceanField label="سیاست دسترسی">
                  <CustomSelect
                    value={regPolicy}
                    onChange={(v) => setRegPolicy(v as OperationalAccessPolicy)}
                    options={[
                      { value: 'workspace_all', label: 'همه اعضای فضای کاری' },
                      { value: 'assigned_and_managers', label: 'مسئولان و مدیران' },
                      { value: 'restricted_managers', label: 'محدود به مدیران' },
                    ]}
                  />
                </OceanField>
              </div>
              <OceanField label="نام نوع پرونده پیش‌فرض">
                <OceanInput value={typeName} onChange={(e) => setTypeName(e.target.value)} placeholder="پرونده ممیزی داخلی" />
              </OceanField>
              <Button type="submit" variant="primary" size="sm" className="w-full">
                ایجاد دفتر ثبت + اسکیمای منتشرشده v1
              </Button>
            </form>
          </OceanPanel>
        </div>

        {/* Immutable Schema Version Studio */}
        <div className="lg:col-span-7 space-y-5">
          <OceanPanel className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-blue-600" />
                  استودیو نسخه‌بندی اسکیما (تغییرناپذیر پس از انتشار)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  نسخه‌های منتشرشده قفل می‌شوند تا پرونده‌های قدیمی دقیقاً با اسکیمای زمان ثبت خود تفسیر شوند.
                </p>
              </div>
              <div className="w-60">
                <CustomSelect
                  value={selectedTypeId}
                  onChange={setSelectedTypeId}
                  options={co.wsRecordTypes.map((t) => ({ value: t.id, label: `${t.typeCode} — ${t.name}` }))}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                تعداد نسخه‌ها: {toPersianDigits(schemasForType.length)}
              </span>
              {!draftSchema && selectedTypeId && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => co.createDraftSchemaVersion(selectedTypeId)}
                >
                  <FilePlus2 className="w-4 h-4 ml-1.5" />
                  ایجاد نسخه پیش‌نویس جدید
                </Button>
              )}
            </div>

            {draftSchema && (
              <div className="p-4 rounded-xl border border-blue-300 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-blue-800 dark:text-blue-200">
                    ویرایش پیش‌نویس اسکیما نسخه v{toPersianDigits(draftSchema.versionNumber)}
                  </span>
                  <Button size="sm" variant="primary" onClick={() => co.publishSchemaVersion(draftSchema.id)}>
                    <Rocket className="w-3.5 h-3.5 ml-1.5" />
                    انتشار نهایی نسخه v{toPersianDigits(draftSchema.versionNumber)}
                  </Button>
                </div>

                <Checkbox
                  checked={draftSchema.workflowPolicySnapshot.requireApprovalOnClose}
                  onChange={(checked) =>
                    co.updateDraftSchemaVersion(draftSchema.id, {
                      workflowPolicySnapshot: {
                        ...draftSchema.workflowPolicySnapshot,
                        requireApprovalOnClose: checked,
                      },
                    })
                  }
                  label="الزام تأییدیه گردش کار (Workflow) قبل از بستن نهایی پرونده (Closed)"
                />

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                  <OceanField label="کلید پایدار (انگلیسی)">
                    <OceanInput
                      value={newFieldKey}
                      onChange={(e) => setNewFieldKey(e.target.value)}
                      placeholder="cost_estimate"
                    />
                  </OceanField>
                  <OceanField label="عنوان فیلد">
                    <OceanInput
                      value={newFieldLabel}
                      onChange={(e) => setNewFieldLabel(e.target.value)}
                      placeholder="برآورد خسارت"
                    />
                  </OceanField>
                  <OceanField label="نوع داده">
                    <CustomSelect
                      value={newFieldType}
                      onChange={(v) => setNewFieldType(v as OperationalFieldType)}
                      options={(['text', 'long_text', 'integer', 'decimal', 'date', 'boolean', 'single_select', 'multi_select'] as OperationalFieldType[]).map(
                        (ft) => ({ value: ft, label: OPS_FIELD_TYPE_LABELS[ft] })
                      )}
                    />
                  </OceanField>
                  <Button size="sm" variant="secondary" onClick={handleAddFieldToDraft}>
                    افزودن فیلد
                  </Button>
                </div>
              </div>
            )}

            {/* Schema Versions List */}
            <div className="space-y-2.5">
              {schemasForType.map((sch) => {
                const boundCount = co.authorizedOpsRecords.filter((r) => r.schemaVersionId === sch.id).length;
                return (
                  <div
                    key={sch.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          نسخه v{toPersianDigits(sch.versionNumber)}
                        </span>
                        <OceanStatusBadge
                          tone={
                            sch.status === 'published'
                              ? 'success'
                              : sch.status === 'draft'
                                ? 'warning'
                                : 'neutral'
                          }
                          label={
                            sch.status === 'published'
                              ? 'منتشرشده (فعال)'
                              : sch.status === 'draft'
                                ? 'پیش‌نویس قابل ویرایش'
                                : 'بازنشسته (حفظ پرونده‌های قدیمی)'
                          }
                        />
                      </div>
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {toPersianDigits(boundCount)} پرونده متصل · {toPersianDigits(sch.fieldDefinitionsSnapshot.length)} فیلد
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      {sch.fieldDefinitionsSnapshot.map((f) => (
                        <span
                          key={f.key}
                          className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800"
                        >
                          {f.label} ({OPS_FIELD_TYPE_LABELS[f.fieldType]}){f.required ? ' *' : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </OceanPanel>

          {/* Templates */}
          <OceanPanel className="p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              قالب‌های آماده دفاتر عملیاتی (ایجاد نمونه تازه بدون کپی پرونده‌های تاریخی)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {co.wsOpsTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{tpl.name}</div>
                    <p className="text-[11px] text-slate-500 mt-1">{tpl.description}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      co.createRegistryWithTypeAndSchema({
                        registryCode: `REG-${tpl.defaultPrefix}-${Math.floor(10 + Math.random() * 89)}`,
                        name: `${tpl.name} (جدید)`,
                        description: tpl.description,
                        category: tpl.category,
                        prefix: tpl.defaultPrefix,
                        accessPolicy: 'workspace_all',
                        typeName: tpl.name,
                        typeCode: tpl.defaultTypeCode,
                        initialFields: tpl.defaultFields,
                      })
                    }
                  >
                    ایجاد از این قالب
                  </Button>
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>
      </div>
    </div>
  );
};

/* ==================== 3. FORMS INTAKE, OVERDUE ESCALATION & WORKFLOWS (/operational-records/intake) ==================== */

export const OperationalIntakeEscalationPage: React.FC = () => {
  const co = useChatOps();
  const navigate = useNavigate();

  const [selectedFormId, setSelectedFormId] = useState(co.wsForms[0]?.id || '');
  const [selectedRegistryId, setSelectedRegistryId] = useState(co.wsRegistries[0]?.id || '');
  const selectedForm = co.wsForms.find((f) => f.id === selectedFormId);
  const currentFormVersion = selectedForm?.versions.find((v) => v.id === selectedForm.currentVersionId);
  const firstTextFieldId = currentFormVersion?.fields.find((f) => f.type === 'short_text')?.id || currentFormVersion?.fields[0]?.id || '';
  const [titleFieldId, setTitleFieldId] = useState(firstTextFieldId);

  const handleCreateMapping = (e: React.FormEvent) => {
    e.preventDefault();
    const reg = co.wsRegistries.find((r) => r.id === selectedRegistryId);
    const rt = co.wsRecordTypes.find((t) => t.registryId === selectedRegistryId);
    if (!selectedForm || !reg || !rt) return;
    co.createFormIntakeMapping({
      name: `ورودی خودکار از «${selectedForm.title}»`,
      formId: selectedForm.id,
      registryId: reg.id,
      recordTypeId: rt.id,
      titleFieldId: titleFieldId || firstTextFieldId,
      descriptionFieldId: null,
      fieldMappings: [],
    });
  };

  return (
    <div className="space-y-5">
      <ChatOpsHeader
        domain="operational-records"
        title="ورودی از فرم‌ها (Forms Intake)، تصاعد تأخیر و گردش کار"
        subtitle="تبدیل یکتا (Idempotent) پاسخ‌های واقعی فرم‌ها به پرونده عملیاتی، ارزیابی قطعی سررسیدها با ساعت شبیه‌ساز و صف تأییدیه‌های Workflows."
      />

      {/* Deterministic Overdue & Escalation Evaluator */}
      <OceanPanel className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              ارزیاب قطعی تأخیر و تصاعد (تاریخ مرجع: {co.referenceDate})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تأخیر نسبت به تاریخ مرجع بالا محاسبه می‌شود. اجرای تصاعد صرفاً برچسب تأخیر، اقدام پیگیری و اعلان ثبت می‌کند و هرگز پرونده را خودکار تأیید یا نمی‌بندد.
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={co.runOverdueEscalationCheck}>
            <Play className="w-4 h-4 ml-1.5" />
            اجرای ارزیابی و اعمال قواعد تصاعد
          </Button>
        </div>

        {co.overdueEvaluations.length === 0 ? (
          <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2.5 rounded-xl">
            در تاریخ مرجع {co.referenceDate} هیچ پرونده بازی دارای تأخیر نیست. برای آزمایش، تاریخ مرجع بالای صفحه را جلوتر ببرید.
          </p>
        ) : (
          <div className="space-y-2">
            {co.overdueEvaluations.map((ev) => (
              <div
                key={ev.recordId}
                className="p-3 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{ev.recordNumber}</span>
                  <span className="mx-1.5">·</span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">{ev.title}</span>
                  <div className="text-amber-800 dark:text-amber-300 mt-0.5">
                    {toPersianDigits(ev.overdueDays)} روز تأخیر · قواعد فعال‌شده:{' '}
                    {ev.triggeredRules.length > 0
                      ? ev.triggeredRules.map((r) => r.ruleName).join('، ')
                      : 'هنوز به آستانه تصاعد نرسیده'}
                  </div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => navigate(`/operational-records/${ev.recordId}`)}>
                  بررسی پرونده
                </Button>
              </div>
            ))}
          </div>
        )}
      </OceanPanel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Forms Intake Mapping & Idempotent Conversion */}
        <OceanPanel className="lg:col-span-7 p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Inbox className="w-4 h-4 text-blue-600" />
            نگاشت ورودی از ماژول فرم‌ها ({toPersianDigits(co.wsFormIntakeMappings.length)})
          </h2>

          <form onSubmit={handleCreateMapping} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
            <OceanField label="فرم مبدأ">
              <CustomSelect
                value={selectedFormId}
                onChange={setSelectedFormId}
                options={co.wsForms.map((f) => ({ value: f.id, label: f.title }))}
              />
            </OceanField>
            <OceanField label="دفتر ثبت مقصد">
              <CustomSelect
                value={selectedRegistryId}
                onChange={setSelectedRegistryId}
                options={co.wsRegistries.map((r) => ({ value: r.id, label: r.name }))}
              />
            </OceanField>
            <Button type="submit" variant="secondary" size="sm">
              ایجاد نگاشت ورودی
            </Button>
          </form>

          {co.wsFormIntakeMappings.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              {co.wsFormIntakeMappings.map((map) => {
                const matchingSubs = co.wsFormSubmissions.filter((s) => s.formId === map.formId);
                return (
                  <div
                    key={map.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
                  >
                    <div className="font-semibold text-slate-900 dark:text-white">{map.name}</div>
                    {matchingSubs.length === 0 ? (
                      <p className="text-slate-500">پاسخ ثبت‌شده‌ای برای این فرم یافت نشد.</p>
                    ) : (
                      matchingSubs.map((sub) => {
                        const existingRec = co.authorizedOpsRecords.find(
                          (r) => r.sourceFormSubmissionId === sub.id
                        );
                        return (
                          <div
                            key={sub.id}
                            className="flex items-center justify-between gap-2 py-1.5 border-t border-slate-100 dark:border-slate-800"
                          >
                            <span>
                              پاسخ <span className="font-mono">{sub.id}</span> ({sub.submittedAt})
                            </span>
                            {existingRec ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => navigate(`/operational-records/${existingRec.id}`)}
                              >
                                تبدیل‌شده: {existingRec.recordNumber}
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => co.runFormIntakeConversionIdempotent(map.id, sub.id)}
                              >
                                تبدیل به پرونده (یکتا)
                              </Button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </OceanPanel>

        {/* Workflows Approval Queue for Operational Records */}
        <OceanPanel className="lg:col-span-5 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
            صف تأییدیه‌های گردش کار متصل ({toPersianDigits(co.wsWorkflowInbox.filter((i) => i.workflowInstanceId.startsWith('wfi-ops-')).length)})
          </h2>
          {co.wsWorkflowInbox.filter((i) => i.workflowInstanceId.startsWith('wfi-ops-')).length === 0 ? (
            <p className="text-xs text-slate-500">
              هیچ درخواست تأیید گردش کاری از پرونده‌های عملیاتی در صف نیست.
            </p>
          ) : (
            co.wsWorkflowInbox
              .filter((i) => i.workflowInstanceId.startsWith('wfi-ops-'))
              .map((item) => {
                const recId = item.workflowInstanceId.replace('wfi-ops-', '');
                const targetStatus = item.workflowTaskId.replace('wft-ops-', '');
                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900 dark:text-white">{item.title}</span>
                      <OceanStatusBadge
                        tone={item.status === 'open' ? 'warning' : 'success'}
                        label={item.status === 'open' ? 'منتظر تأیید' : 'تأییدشده'}
                      />
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{item.detail}</p>
                    {item.status === 'open' && co.actorIsManager && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => co.approveWorkflowForRecord(recId, targetStatus)}
                      >
                        صدور تأییدیه گردش کار
                      </Button>
                    )}
                  </div>
                );
              })
          )}
        </OceanPanel>
      </div>
    </div>
  );
};

/* ==================== 4. OPERATIONAL REPORTS, IMPORT/EXPORT & AUDIT (/operational-records/reports) ==================== */

export const OperationalReportsAdminPage: React.FC = () => {
  const co = useChatOps();
  const [importJson, setImportJson] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const handleImport = () => {
    const res = co.importOperationalRecordsJson(importJson);
    if (res.ok) {
      setImportFeedback(`${toPersianDigits(res.importedCount)} پرونده معتبر با موفقیت وارد شد.`);
      setImportJson('');
    } else {
      setImportFeedback(res.errors.join(' · '));
    }
  };

  return (
    <div className="space-y-5">
      <ChatOpsHeader
        domain="operational-records"
        title="گزارش‌های تحلیلی، شماره‌گذاری، ممیزی و ورود/خروجی"
        subtitle="شاخص‌های مستند محاسبه‌شده از پرونده‌های واقعی بدون اعداد ساختگی، به همراه ممیزی کامل و ورود/خروجی معتبر JSON."
        actions={
          <Button variant="secondary" size="sm" onClick={co.exportOperationalRecordsJson}>
            <Download className="w-4 h-4 ml-1.5" />
            خروجی JSON
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'میانگین زمان حل (روز)', value: co.opsReport.averageResolutionDays !== null ? toPersianDigits(co.opsReport.averageResolutionDays) : '—' },
          { label: 'میانگین زمان بستن (روز)', value: co.opsReport.averageClosureDays !== null ? toPersianDigits(co.opsReport.averageClosureDays) : '—' },
          { label: 'تعداد بازگشایی (Reopen)', value: toPersianDigits(co.opsReport.reopenedRecordsCount) },
          { label: 'پرونده‌های تصاعدشده', value: toPersianDigits(co.opsReport.escalatedRecordsCount) },
        ].map((kpi) => (
          <OceanPanel key={kpi.label} className="p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {kpi.value}
            </div>
          </OceanPanel>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <OceanPanel className="lg:col-span-6 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            توزیع پرونده‌ها بر اساس مسئول اجرا
          </h2>
          <table className="w-full text-xs text-right">
            <thead className="text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2">مسئول</th>
                <th className="py-2">باز</th>
                <th className="py-2">معوق</th>
                <th className="py-2">مختومه</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {co.opsReport.byAssignee.map((row) => (
                <tr key={row.assigneeName}>
                  <td className="py-2.5 font-medium text-slate-900 dark:text-white">{row.assigneeName}</td>
                  <td className="py-2.5 tabular-nums">{toPersianDigits(row.openCount)}</td>
                  <td className="py-2.5 tabular-nums text-rose-600">{toPersianDigits(row.overdueCount)}</td>
                  <td className="py-2.5 tabular-nums text-emerald-600">{toPersianDigits(row.closedCount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </OceanPanel>

        <OceanPanel className="lg:col-span-6 p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Upload className="w-4 h-4 text-blue-600" />
            ورود ساختاریافته JSON (با اعتبارسنجی اسکیما و جلوگیری از تداخل شماره)
          </h2>
          <OceanTextarea
            rows={4}
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            placeholder='{"records":[{"registryId":"oreg-pers-inc","recordTypeId":"ort-pers-inc","title":"پرونده واردشده","fieldValues":{"incident_location":"انبار غرب","severity_level":"متوسط","occurred_date":"2026-11-28"}}]}'
          />
          <div className="flex items-center justify-between gap-2">
            <Button size="sm" variant="primary" onClick={handleImport}>
              اعتبارسنجی و ورود پرونده‌ها
            </Button>
            {importFeedback && <span className="text-xs text-slate-600 dark:text-slate-300">{importFeedback}</span>}
          </div>
        </OceanPanel>
      </div>

      {/* Audit Trail */}
      <OceanPanel className="p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-blue-600" />
          تاریخچه ممیزی سوابق عملیاتی ({toPersianDigits(co.wsOpsAuditEvents.length)})
        </h2>
        <div className="space-y-1.5 max-h-60 overflow-y-auto">
          {co.wsOpsAuditEvents.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-2 text-xs py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
            >
              <span className="text-slate-800 dark:text-slate-200">
                <strong className="font-semibold">{ev.actorName}:</strong> {ev.changeSummary}
              </span>
              <span className="text-slate-400 tabular-nums">{ev.occurredAt.slice(0, 16).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};
