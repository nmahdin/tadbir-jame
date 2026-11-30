import React, { useMemo, useState } from 'react';
import {
  Ban,
  Copy,
  Download,
  FileSpreadsheet,
  Link2,
  Play,
  Plus,
  Printer,
  Save,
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
} from '../../../../shared/ocean-ui/OceanPrimitives';
import {
  CUSTOM_REPORT_COLUMNS_BY_SOURCE,
  buildSafeCsvContent,
  executeCustomCrmReport,
} from '../extendedEngine';
import {
  CUSTOM_REPORT_SOURCE_LABELS,
  type CRMCustomReportDefinition,
  type CRMCustomReportSource,
} from '../types';
import type { UseCrmV2Return } from '../useCrmV2';

function triggerBlobDownload(content: string, mimeType: string, fileName: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/* ==================== 1. Custom Report Builder & Executor ==================== */

export const CrmCustomReportBuilderPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const [name, setName] = useState('گزارش سفارشی فروش و مشتریان');
  const [description, setDescription] = useState('');
  const [source, setSource] = useState<CRMCustomReportSource>('opportunities');
  const [selectedColumns, setSelectedColumns] = useState<string[]>(
    CUSTOM_REPORT_COLUMNS_BY_SOURCE.opportunities.map((c) => c.key)
  );
  const [statusFilter, setStatusFilter] = useState('all');
  const [groupByField, setGroupByField] = useState<string>('status');

  const availableColumns = useMemo(
    () => CUSTOM_REPORT_COLUMNS_BY_SOURCE[source],
    [source]
  );

  const activeDefinition: CRMCustomReportDefinition = useMemo(
    () => ({
      id: 'preview-custom-report',
      workspaceId: v2.crm.activeWorkspaceId,
      name,
      description,
      source,
      selectedColumns,
      statusFilter,
      groupByField: groupByField || null,
      createdByName: v2.user.fullName,
      createdAt: '',
      updatedAt: '',
    }),
    [v2.crm.activeWorkspaceId, name, description, source, selectedColumns, statusFilter, groupByField, v2.user.fullName]
  );

  const executionResult = useMemo(
    () =>
      executeCustomCrmReport({
        definition: activeDefinition,
        contacts: crm.wsActiveContacts,
        companies: crm.wsCompanies,
        leads: crm.wsLeads,
        opportunities: crm.wsOpportunities,
        proposals: v2.proposals,
        orders: ext.salesOrders,
        contracts: ext.contracts,
        serviceCases: v2.serviceCases,
      }),
    [
      activeDefinition,
      crm.wsActiveContacts,
      crm.wsCompanies,
      crm.wsLeads,
      crm.wsOpportunities,
      v2.proposals,
      ext.salesOrders,
      ext.contracts,
      v2.serviceCases,
    ]
  );

  const toggleCol = (key: string, checked: boolean) => {
    setSelectedColumns((prev) => {
      if (checked) return Array.from(new Set([...prev, key]));
      const next = prev.filter((k) => k !== key);
      return next.length > 0 ? next : prev;
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <OceanPanel className="xl:col-span-5 p-4 space-y-3">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4 text-[#2563EB]" />
            <span>گزارش‌ساز سفارشی CRM</span>
          </h3>

          <OceanField label="عنوان گزارش" required>
            <OceanInput value={name} onChange={(e) => setName(e.target.value)} />
          </OceanField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <OceanField label="منبع داده">
              <OceanSelect
                value={source}
                onValueChange={(val) => {
                  const nextSrc = val as CRMCustomReportSource;
                  setSource(nextSrc);
                  setSelectedColumns(CUSTOM_REPORT_COLUMNS_BY_SOURCE[nextSrc].map((c) => c.key));
                  setGroupByField(CUSTOM_REPORT_COLUMNS_BY_SOURCE[nextSrc][1]?.key ?? '');
                }}
                options={Object.entries(CUSTOM_REPORT_SOURCE_LABELS).map(([k, label]) => ({
                  value: k,
                  label,
                }))}
              />
            </OceanField>
            <OceanField label="فیلتر وضعیت (اختیاری)">
              <OceanInput
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                placeholder="all یا نام وضعیت مثل open / active"
                dir="ltr"
              />
            </OceanField>
          </div>

          <OceanField label="گروه‌بندی بر اساس ستون">
            <OceanSelect
              value={groupByField}
              onValueChange={setGroupByField}
              options={[
                { value: '', label: 'بدون گروه‌بندی' },
                ...availableColumns
                  .filter((c) => !c.isNumeric)
                  .map((c) => ({ value: c.key, label: c.label })),
              ]}
            />
          </OceanField>

          <div className="space-y-1.5">
            <p className="text-[12px] font-semibold text-[var(--ocean-ink)]">ستون‌های گزارش</p>
            <div className="grid grid-cols-2 gap-1.5">
              {availableColumns.map((col) => (
                <OceanCheckbox
                  key={col.key}
                  size="sm"
                  checked={selectedColumns.includes(col.key)}
                  onChange={(chk) => toggleCol(col.key, chk)}
                  label={col.label}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <OceanButton
              size="sm"
              variant="primary"
              disabled={!name.trim()}
              onClick={() =>
                ext.saveCustomReport({
                  name,
                  description,
                  source,
                  selectedColumns,
                  statusFilter: statusFilter.trim() || 'all',
                  groupByField: groupByField || null,
                })
              }
            >
              <Save className="w-3.5 h-3.5" />
              <span>ذخیره الگوی گزارش</span>
            </OceanButton>
            <OceanButton
              size="sm"
              variant="secondary"
              onClick={() => {
                const csv = buildSafeCsvContent(executionResult.columns, executionResult.rows);
                triggerBlobDownload(csv, 'text/csv;charset=utf-8;', `${source}-custom-report.csv`);
              }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>خروجی CSV فارسی</span>
            </OceanButton>
          </div>
        </OceanPanel>

        {/* Live Saved Reports & Execution Preview */}
        <OceanPanel className="xl:col-span-7 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">گزارش‌های ذخیره‌شده و پیش‌نمایش زنده</h3>
            <OceanStatusBadge
              tone="info"
              label={`${toPersianDigits(executionResult.totalRows)} ردیف نتیجه`}
            />
          </div>

          {ext.customReports.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {ext.customReports.map((rep) => (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => {
                    setName(rep.name);
                    setDescription(rep.description);
                    setSource(rep.source);
                    setSelectedColumns(rep.selectedColumns);
                    setStatusFilter(rep.statusFilter);
                    setGroupByField(rep.groupByField ?? '');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] text-[12px] text-[var(--ocean-ink)] hover:border-[#2563EB] cursor-pointer"
                >
                  <Play className="w-3 h-3 text-[#2563EB]" />
                  <span>{rep.name}</span>
                </button>
              ))}
            </div>
          )}

          {executionResult.groupedSummary.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {executionResult.groupedSummary.map((grp) => (
                <div
                  key={grp.groupKey}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-2.5 text-[12px]"
                >
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">{grp.groupKey}</p>
                  <p className="font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
                    {toPersianDigits(grp.count)} مورد
                    {grp.numericSum > 0 && ` · جمع: ${toPersianDigits(grp.numericSum.toLocaleString('en-US'))}`}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-[var(--ocean-border-subtle)]">
            <table className="w-full text-[12px] text-right">
              <thead className="bg-[var(--tadbir-surface-subtle)] text-[var(--ocean-ink-muted)]">
                <tr>
                  {executionResult.columns.map((c) => (
                    <th key={c.key} className="px-3 py-2 font-semibold whitespace-nowrap">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
                {executionResult.rows.slice(0, 12).map((row, idx) => (
                  <tr key={idx} className="hover:bg-[var(--tadbir-surface-hover)]">
                    {executionResult.columns.map((c) => (
                      <td key={c.key} className="px-3 py-2 whitespace-nowrap tabular-nums text-[var(--ocean-ink)]">
                        {typeof row[c.key] === 'number'
                          ? toPersianDigits((row[c.key] as number).toLocaleString('en-US'))
                          : String(row[c.key] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))}
                {executionResult.rows.length === 0 && (
                  <tr>
                    <td colSpan={executionResult.columns.length} className="px-3 py-6 text-center text-[var(--ocean-ink-muted)]">
                      ردیفی مطابق فیلتر انتخاب‌شده یافت نشد.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </OceanPanel>
      </div>
    </div>
  );
};

/* ==================== 2. Export (CSV / JSON / Print) & Share Links ==================== */

export const CrmReportExportAndSharePanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const [exportSource, setExportSource] = useState<CRMCustomReportSource>('contracts');
  const [shareTitle, setShareTitle] = useState('گزارش وضعیت قیف فروش و قراردادها');
  const [accessScope, setAccessScope] = useState<'workspace_members' | 'readonly_link'>('workspace_members');
  const [expiresAt, setExpiresAt] = useState('2026-12-30');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const exportExecution = useMemo(
    () =>
      executeCustomCrmReport({
        definition: {
          id: 'export',
          workspaceId: v2.crm.activeWorkspaceId,
          name: shareTitle,
          description: '',
          source: exportSource,
          selectedColumns: CUSTOM_REPORT_COLUMNS_BY_SOURCE[exportSource].map((c) => c.key),
          statusFilter: 'all',
          groupByField: null,
          createdByName: v2.user.fullName,
          createdAt: '',
          updatedAt: '',
        },
        contacts: crm.wsActiveContacts,
        companies: crm.wsCompanies,
        leads: crm.wsLeads,
        opportunities: crm.wsOpportunities,
        proposals: v2.proposals,
        orders: ext.salesOrders,
        contracts: ext.contracts,
        serviceCases: v2.serviceCases,
      }),
    [
      exportSource,
      shareTitle,
      v2.crm.activeWorkspaceId,
      v2.user.fullName,
      crm.wsActiveContacts,
      crm.wsCompanies,
      crm.wsLeads,
      crm.wsOpportunities,
      v2.proposals,
      ext.salesOrders,
      ext.contracts,
      v2.serviceCases,
    ]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <OceanPanel className="xl:col-span-5 p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <Download className="w-4 h-4 text-[#2563EB]" />
          <span>خروجی مستقیم و چاپ گزارش‌های CRM</span>
        </h3>
        <OceanField label="مجموعه داده برای خروجی">
          <OceanSelect
            value={exportSource}
            onValueChange={(v) => setExportSource(v as CRMCustomReportSource)}
            options={Object.entries(CUSTOM_REPORT_SOURCE_LABELS).map(([k, label]) => ({
              value: k,
              label,
            }))}
          />
        </OceanField>
        <p className="text-[12px] text-[var(--ocean-ink-muted)] tabular-nums">
          تعداد رکورد آماده خروجی: {toPersianDigits(exportExecution.totalRows)} ردیف
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <OceanButton
            size="sm"
            variant="primary"
            onClick={() => {
              const csv = buildSafeCsvContent(exportExecution.columns, exportExecution.rows);
              triggerBlobDownload(csv, 'text/csv;charset=utf-8;', `tadbir-crm-${exportSource}.csv`);
            }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>دانلود اکسل (CSV)</span>
          </OceanButton>
          <OceanButton
            size="sm"
            variant="secondary"
            onClick={() => {
              const json = JSON.stringify(exportExecution.rows, null, 2);
              triggerBlobDownload(json, 'application/json;charset=utf-8;', `tadbir-crm-${exportSource}.json`);
            }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>دانلود JSON</span>
          </OceanButton>
          <OceanButton
            size="sm"
            variant="ghost"
            onClick={() => window.print()}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>چاپ صفحه گزارش</span>
          </OceanButton>
        </div>
      </OceanPanel>

      <OceanPanel className="xl:col-span-7 p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <Link2 className="w-4 h-4 text-[#2563EB]" />
          <span>ساخت و مدیریت لینک‌های اشتراک‌گذاری گزارش</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <OceanField label="عنوان لینک گزارش" required>
            <OceanInput value={shareTitle} onChange={(e) => setShareTitle(e.target.value)} />
          </OceanField>
          <OceanField label="سطح دسترسی">
            <OceanSelect
              value={accessScope}
              onValueChange={(v) => setAccessScope(v as typeof accessScope)}
              options={[
                { value: 'workspace_members', label: 'فقط اعضای فضای کاری' },
                { value: 'readonly_link', label: 'لینک فقط‌خواندنی داخل سیستم' },
              ]}
            />
          </OceanField>
          <OceanField label="تاریخ انقضای لینک">
            <OceanInput value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} dir="ltr" />
          </OceanField>
        </div>
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!shareTitle.trim()}
          onClick={() =>
            ext.createSharedReportLink({
              reportId: ext.customReports[0]?.id ?? null,
              reportTitle: shareTitle,
              accessScope,
              expiresAt,
            })
          }
        >
          <Plus className="w-3.5 h-3.5" />
          <span>صدور لینک اشتراک‌گذاری</span>
        </OceanButton>

        <div className="space-y-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
          {ext.sharedReportLinks.map((lnk) => (
            <div
              key={lnk.id}
              className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[var(--ocean-ink)]">{lnk.reportTitle}</span>
                  <OceanStatusBadge
                    tone={lnk.active ? 'success' : 'neutral'}
                    label={lnk.active ? 'فعال' : 'لغوشده'}
                  />
                </div>
                <p className="text-[11px] text-[var(--ocean-ink-muted)] font-mono truncate" dir="ltr">
                  {lnk.shareUrl} · انقضا: {lnk.expiresAt}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {lnk.active && (
                  <>
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        navigator.clipboard?.writeText(lnk.shareUrl).catch(() => undefined);
                        setCopiedId(lnk.id);
                      }}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedId === lnk.id ? 'کپی شد' : 'کپی لینک'}</span>
                    </OceanButton>
                    <OceanButton
                      size="sm"
                      variant="ghost"
                      onClick={() => ext.revokeSharedReportLink(lnk.id)}
                    >
                      <Ban className="w-3.5 h-3.5 text-rose-500" />
                      <span>لغو</span>
                    </OceanButton>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};
