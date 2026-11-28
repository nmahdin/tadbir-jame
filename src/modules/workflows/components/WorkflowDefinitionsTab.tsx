import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  Copy,
  Edit3,
  GitBranch,
  Layers,
  PauseCircle,
  Play,
  PlayCircle,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import {
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import type { useWorkflows } from '../useWorkflows';
import {
  WORKFLOW_DEF_STATUS_LABELS,
  WORKFLOW_TRIGGER_TYPE_LABELS,
  type WorkflowDefinitionStatus,
} from '../types';

type WorkflowsState = ReturnType<typeof useWorkflows>;

function defStatusTone(status: WorkflowDefinitionStatus) {
  if (status === 'active') return 'success' as const;
  if (status === 'paused') return 'warning' as const;
  if (status === 'draft') return 'info' as const;
  return 'neutral' as const;
}

export const WorkflowDefinitionsTab: React.FC<{ wf: WorkflowsState }> = ({ wf }) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkflowDefinitionStatus>('all');
  const [templateModuleFilter, setTemplateModuleFilter] = useState<string>('all');

  const filteredDefs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wf.definitions.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
  }, [wf.definitions, searchQuery, statusFilter]);

  const filteredTemplates = useMemo(() => {
    if (templateModuleFilter === 'all') return wf.templates;
    return wf.templates.filter((t) => t.sourceModule === templateModuleFilter);
  }, [wf.templates, templateModuleFilter]);

  return (
    <div className="space-y-5">
      {/* Workflow Definitions Directory */}
      <OceanPanel className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <GitBranch className="w-4.5 h-4.5 text-[#2563EB]" />
              <span>تعاریف گردش کار فضای فعال ({toPersianDigits(filteredDefs.length)})</span>
            </h2>
            <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
              نسخه‌های منتشرشده تغییرناپذیرند؛ ویرایش هر تعریف، نسخه پیش‌نویس جدید می‌سازد و اجراهای جاری را مختل نمی‌کند.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[210px]">
              <Search className="w-3.5 h-3.5 text-[var(--ocean-ink-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <OceanInput
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی نام، کد یا دسته..."
                className="pr-8 h-9 text-[12.5px]"
              />
            </div>

            <CustomSelect
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as 'all' | WorkflowDefinitionStatus)}
              ariaLabel="فیلتر وضعیت گردش کار"
              size="sm"
              className="w-[155px]"
              options={[
                { value: 'all', label: 'همه وضعیت‌ها' },
                { value: 'active', label: WORKFLOW_DEF_STATUS_LABELS.active },
                { value: 'draft', label: WORKFLOW_DEF_STATUS_LABELS.draft },
                { value: 'paused', label: WORKFLOW_DEF_STATUS_LABELS.paused },
                { value: 'retired', label: WORKFLOW_DEF_STATUS_LABELS.retired },
                { value: 'archived', label: WORKFLOW_DEF_STATUS_LABELS.archived },
              ]}
            />
          </div>
        </div>

        {filteredDefs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--ocean-border)] p-8 text-center space-y-2">
            <p className="text-[13.5px] font-semibold text-[var(--ocean-ink)]">
              تعریف گردش کاری با این فیلتر یافت نشد.
            </p>
            <p className="text-[12px] text-[var(--ocean-ink-muted)]">
              می‌توانید یک فرآیند جدید در طراح اختصاصی بسازید یا از گالری الگوهای آماده زیر شروع کنید.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--ocean-border-subtle)] text-[11.5px] text-[var(--ocean-ink-muted)]">
                  <th className="py-2.5 px-3 font-medium">نام و کد گردش کار</th>
                  <th className="py-2.5 px-3 font-medium">دسته‌بندی و محرک</th>
                  <th className="py-2.5 px-3 font-medium">نسخه منتشرشده</th>
                  <th className="py-2.5 px-3 font-medium">اجراها</th>
                  <th className="py-2.5 px-3 font-medium">وضعیت</th>
                  <th className="py-2.5 px-3 font-medium">اقدامات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
                {filteredDefs.map((def) => {
                  const pubVer = wf.versions.find((v) => v.id === def.publishedVersionId);
                  const latestVer = wf.versions.find((v) => v.id === def.latestVersionId);
                  const defInstances = wf.instances.filter((i) => i.workflowDefinitionId === def.id);
                  const activeInstCount = defInstances.filter(
                    (i) => i.status === 'running' || i.status === 'waiting'
                  ).length;
                  const firstTrigger = pubVer?.configurationSnapshot.triggers[0];

                  return (
                    <tr
                      key={def.id}
                      className="hover:bg-[var(--ocean-surface-muted)]/65 transition-colors"
                    >
                      <td className="py-3 px-3">
                        <Link
                          to={`/workflows/${def.id}/edit`}
                          className="font-bold text-[var(--ocean-ink)] hover:text-[#2563EB] transition-colors block"
                        >
                          {def.name}
                        </Link>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[var(--ocean-ink-muted)]">
                          <span dir="ltr" className="font-mono text-[#2563EB] dark:text-blue-400">
                            {def.code}
                          </span>
                          <span>·</span>
                          <span>مالک: {def.ownerName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-[var(--ocean-ink)]">{def.category}</p>
                        <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
                          {firstTrigger
                            ? WORKFLOW_TRIGGER_TYPE_LABELS[firstTrigger.triggerType]
                            : 'شروع دستی'}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        {pubVer ? (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EFF6FF] dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300 font-semibold text-[11.5px]">
                              <Layers className="w-3 h-3" />
                              v{toPersianDigits(pubVer.versionNumber)}
                            </span>
                            <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
                              {toPersianDigits(pubVer.configurationSnapshot.steps.length)} گام ·{' '}
                              {toPersianDigits(pubVer.configurationSnapshot.transitions.length)} انتقال
                            </p>
                          </div>
                        ) : (
                          <span className="text-[11.5px] text-amber-600 dark:text-amber-400">
                            منتشرنشده (v{toPersianDigits(latestVer?.versionNumber ?? 1)})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[var(--ocean-ink)] tabular-nums">
                          {toPersianDigits(defInstances.length)} کل
                        </p>
                        <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                          {toPersianDigits(activeInstCount)} در جریان
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <OceanStatusBadge
                          tone={defStatusTone(def.status)}
                          label={WORKFLOW_DEF_STATUS_LABELS[def.status]}
                        />
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 flex-nowrap">
                          {def.status === 'active' && def.publishedVersionId && (
                            <Button
                              size="sm"
                              variant="subtle"
                              icon={<Play className="w-3.5 h-3.5" />}
                              onClick={() => {
                                const res = wf.startManualInstance({
                                  definitionId: def.id,
                                  sourceModule: 'workflows',
                                  sourceEntityType: 'manual_run',
                                  sourceEntityLabel: `اجرای دستی ${def.name}`,
                                });
                                if (res.ok && res.id) {
                                  navigate(`/workflows/instances/${res.id}`);
                                }
                              }}
                            >
                              اجرا
                            </Button>
                          )}

                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<Edit3 className="w-3.5 h-3.5" />}
                            onClick={() => navigate(`/workflows/${def.id}/edit`)}
                          >
                            طراحی
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<Copy className="w-3.5 h-3.5" />}
                            title="کپی گردش کار"
                            aria-label={`کپی ${def.name}`}
                            onClick={() => wf.duplicateWorkflowDefinition(def.id)}
                          />

                          {def.status === 'active' ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={<PauseCircle className="w-3.5 h-3.5" />}
                              title="توقف موقت"
                              aria-label={`توقف ${def.name}`}
                              onClick={() => wf.updateWorkflowDefinitionStatus(def.id, 'paused')}
                            />
                          ) : def.status === 'paused' || def.status === 'archived' ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={
                                def.status === 'archived' ? (
                                  <RotateCcw className="w-3.5 h-3.5" />
                                ) : (
                                  <PlayCircle className="w-3.5 h-3.5" />
                                )
                              }
                              title={def.status === 'archived' ? 'بازیابی' : 'فعال‌سازی'}
                              aria-label={def.status === 'archived' ? `بازیابی ${def.name}` : `فعال‌سازی ${def.name}`}
                              onClick={() =>
                                wf.updateWorkflowDefinitionStatus(
                                  def.id,
                                  def.publishedVersionId ? 'active' : 'draft'
                                )
                              }
                            />
                          ) : null}

                          {def.status !== 'archived' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={<Archive className="w-3.5 h-3.5" />}
                              title="بایگانی"
                              aria-label={`بایگانی ${def.name}`}
                              onClick={() => wf.updateWorkflowDefinitionStatus(def.id, 'archived')}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </OceanPanel>

      {/* Reusable Workflow Templates Gallery */}
      <OceanPanel className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>الگوهای آماده و قابل تکرار گردش کار ({toPersianDigits(filteredTemplates.length)})</span>
            </h3>
            <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
              الگوهای آماده فقط‌خواندنی هستند؛ ساخت گردش کار از الگو تمام شناسه‌های گام و انتقال را بازتولید می‌کند و اجراهای قبلی را کپی نمی‌کند.
            </p>
          </div>

          <CustomSelect
            value={templateModuleFilter}
            onChange={setTemplateModuleFilter}
            ariaLabel="فیلتر ماژول الگو"
            size="sm"
            className="w-[185px]"
            options={[
              { value: 'all', label: 'همه حوزه‌ها' },
              { value: 'workflows', label: 'تأییدیه‌های عمومی' },
              { value: 'hrm', label: 'منابع انسانی (HRM)' },
              { value: 'crm', label: 'فروش و CRM' },
              { value: 'registrations', label: 'رویداد و ثبت‌نام' },
              { value: 'competitions', label: 'مسابقات و چالش‌ها' },
              { value: 'procurement', label: 'تدارکات و خرید' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-2xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]/55 p-4 flex flex-col justify-between gap-3 hover:border-[#2563EB]/40 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                    {tpl.category}
                  </span>
                  <span className="text-[11px] text-[var(--ocean-ink-muted)]">
                    {tpl.isSystemTemplate ? 'الگوی آماده محصول' : 'الگوی فضای کاری'}
                  </span>
                </div>
                <h4 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{tpl.name}</h4>
                <p className="text-[12px] text-[var(--ocean-ink-secondary)] leading-relaxed">
                  {tpl.description}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--ocean-border-subtle)]">
                <span className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                  {toPersianDigits(tpl.snapshot.steps.length)} گام ·{' '}
                  {toPersianDigits(tpl.snapshot.transitions.length)} مسیر
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const res = wf.createWorkflowFromTemplate(tpl.id);
                    if (res.ok && res.id) {
                      navigate(`/workflows/${res.id}/edit`);
                    }
                  }}
                >
                  ساخت از این الگو
                </Button>
              </div>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};
