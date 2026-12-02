import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  Ban,
  Eye,
  PauseCircle,
  Play,
  PlayCircle,
  Zap,
} from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import {
  OceanField,
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanFilterBar } from '../../../shared/ocean-ui/OceanFilterBar';
import { toPersianDigits } from '../../../core/logic/platformRules';
import type { useWorkflows } from '../useWorkflows';
import {
  WORKFLOW_INSTANCE_STATUS_LABELS,
  type WorkflowInstanceStatus,
  type WorkflowSourceModule,
} from '../types';

type WorkflowsState = ReturnType<typeof useWorkflows>;

function instanceTone(status: WorkflowInstanceStatus) {
  if (status === 'completed') return 'success' as const;
  if (status === 'running' || status === 'waiting') return 'info' as const;
  if (status === 'suspended') return 'warning' as const;
  if (status === 'failed' || status === 'rejected') return 'danger' as const;
  return 'neutral' as const;
}

export const WorkflowInstancesTab: React.FC<{ wf: WorkflowsState }> = ({ wf }) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkflowInstanceStatus>('all');

  // Manual Start State
  const activeDefs = useMemo(
    () => wf.definitions.filter((d) => d.status === 'active' && d.publishedVersionId),
    [wf.definitions]
  );
  const [selectedDefId, setSelectedDefId] = useState<string>(activeDefs[0]?.id ?? '');
  const [manualLabel, setManualLabel] = useState('درخواست عملیاتی جدید');

  // Cross-Module Event Trigger Console (with explicit Event ID to test idempotency!)
  const [triggerPreset, setTriggerPreset] = useState<
    'hr_leave' | 'registration' | 'crm_lead' | 'form_submission'
  >('hr_leave');
  const [triggerEventId, setTriggerEventId] = useState('evt-demo-1001');
  const [selectedLeaveId, setSelectedLeaveId] = useState(wf.wsHrmLeaveRequests[0]?.id ?? '');
  const [selectedRegId, setSelectedRegId] = useState(wf.wsRegistrations[0]?.id ?? '');
  const [selectedLeadId, setSelectedLeadId] = useState(wf.wsCrmLeads[0]?.id ?? '');
  const [selectedFormId, setSelectedFormId] = useState(wf.wsForms[0]?.id ?? '');

  const filteredInstances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wf.instances.filter((i) => {
      if (statusFilter !== 'all' && i.status !== statusFilter) return false;
      if (!q) return true;
      return (
        i.workflowNameSnapshot.toLowerCase().includes(q) ||
        (i.sourceEntityLabel ?? '').toLowerCase().includes(q) ||
        i.id.toLowerCase().includes(q)
      );
    });
  }, [wf.instances, statusFilter, searchQuery]);

  const handleEmitTrigger = () => {
    const cleanEvtId = triggerEventId.trim() || `evt-${Date.now().toString(36)}`;
    let sourceModule: WorkflowSourceModule = 'hrm';
    let sourceEvent = 'hr_leave_submitted';
    let sourceEntityType = 'hrm_leave_request';
    let sourceEntityId = selectedLeaveId || 'lr-demo';
    let sourceEntityLabel = 'درخواست مرخصی HRM';
    let variables: Record<string, unknown> = {};
    let formId: string | null = null;

    if (triggerPreset === 'hr_leave') {
      const req = wf.wsHrmLeaveRequests.find((r) => r.id === selectedLeaveId) ?? wf.wsHrmLeaveRequests[0];
      const emp = req ? wf.wsHrmEmployees.find((e) => e.id === req.employeeId) : undefined;
      sourceModule = 'hrm';
      sourceEvent = 'hr_leave_submitted';
      sourceEntityType = 'hrm_leave_request';
      sourceEntityId = req?.id ?? 'lr-demo-1';
      sourceEntityLabel = emp
        ? `مرخصی ${emp.firstName} ${emp.lastName} (${req?.requestedWorkingDays ?? 1} روز)`
        : 'درخواست مرخصی نمونه';
      variables = {
        employeeId: req?.employeeId ?? wf.wsHrmEmployees[0]?.id ?? 'emp-demo',
        leaveRequestId: sourceEntityId,
        days: req?.requestedWorkingDays ?? 2,
      };
    } else if (triggerPreset === 'registration') {
      const reg = wf.wsRegistrations.find((r) => r.id === selectedRegId) ?? wf.wsRegistrations[0];
      sourceModule = 'registrations';
      sourceEvent = 'registration_submitted';
      sourceEntityType = 'registration';
      sourceEntityId = reg?.id ?? 'reg-demo-1';
      sourceEntityLabel = `بررسی ثبت‌نام (${reg?.id ?? 'نمونه'})`;
      variables = { registrationId: sourceEntityId };
    } else if (triggerPreset === 'crm_lead') {
      const lead = wf.wsCrmLeads.find((l) => l.id === selectedLeadId) ?? wf.wsCrmLeads[0];
      sourceModule = 'crm';
      sourceEvent = 'crm_lead_qualified';
      sourceEntityType = 'crm_lead';
      sourceEntityId = lead?.id ?? 'lead-demo-1';
      sourceEntityLabel = lead ? `سرنخ CRM: ${lead.title}` : 'سرنخ احرازشده نمونه';
      variables = { leadId: sourceEntityId, score: lead?.qualification?.score ?? 82 };
    } else {
      const form = wf.wsForms.find((f) => f.id === selectedFormId) ?? wf.wsForms[0];
      sourceModule = 'forms';
      sourceEvent = 'form_submission';
      sourceEntityType = 'form_submission';
      sourceEntityId = form?.id ?? 'form-demo';
      sourceEntityLabel = form ? `پاسخ فرم: ${form.title}` : 'پاسخ فرم منتشرشده';
      formId = form?.id ?? null;
      variables = { formId: form?.id, formVersionId: form?.currentVersionId };
    }

    const res = wf.emitCrossModuleTrigger({
      sourceModule,
      sourceEvent,
      sourceEntityType,
      sourceEntityId,
      sourceEntityLabel,
      triggerEventId: cleanEvtId,
      variables,
      formId,
    });
    if (res.ok && res.id) {
      navigate(`/workflows/instances/${res.id}`);
    }
  };

  return (
    <div className="space-y-5">
      {/* Launchers: Manual Start + Cross-Module Event Trigger Console */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel className="space-y-3.5">
          <div className="flex items-center gap-2 text-[var(--ocean-ink)]">
            <Play className="w-4 h-4 text-[#2563EB]" />
            <h3 className="text-[14px] font-bold">آغاز دستی اجرای گردش کار</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="گردش کار فعال">
              <CustomSelect
                value={selectedDefId || activeDefs[0]?.id || ''}
                onChange={setSelectedDefId}
                ariaLabel="انتخاب گردش کار برای شروع دستی"
                options={activeDefs.map((d) => ({
                  value: d.id,
                  label: `${d.name} (${d.code})`,
                }))}
              />
            </OceanField>
            <OceanField label="عنوان پرونده اجرا">
              <OceanInput
                value={manualLabel}
                onChange={(e) => setManualLabel(e.target.value)}
                placeholder="مثلاً بررسی درخواست خرید..."
              />
            </OceanField>
          </div>
          <div className="flex justify-end">
            <Button
              variant="primary"
              size="sm"
              icon={<Play className="w-3.5 h-3.5" />}
              disabled={activeDefs.length === 0}
              onClick={() => {
                const targetId = selectedDefId || activeDefs[0]?.id;
                if (!targetId) return;
                const res = wf.startManualInstance({
                  definitionId: targetId,
                  sourceModule: 'workflows',
                  sourceEntityType: 'manual_request',
                  sourceEntityLabel: manualLabel.trim() || 'درخواست دستی',
                  variables: { requestTitle: manualLabel.trim() || 'درخواست دستی' },
                });
                if (res.ok && res.id) {
                  navigate(`/workflows/instances/${res.id}`);
                }
              }}
            >
              شروع اجرای جدید
            </Button>
          </div>
        </OceanPanel>

        <OceanPanel className="space-y-3.5">
          <div className="flex items-center gap-2 text-[var(--ocean-ink)]">
            <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <h3 className="text-[14px] font-bold">شبیه‌ساز محرک رویداد بین‌ماژولی (Idempotent)</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="نوع رویداد محلی">
              <CustomSelect
                value={triggerPreset}
                onChange={(v) =>
                  setTriggerPreset(v as 'hr_leave' | 'registration' | 'crm_lead' | 'form_submission')
                }
                ariaLabel="نوع رویداد محرک"
                options={[
                  { value: 'hr_leave', label: 'HRM: ثبت درخواست مرخصی' },
                  { value: 'registration', label: 'ثبت‌نام: درخواست ثبت‌نام جدید' },
                  { value: 'crm_lead', label: 'CRM: احراز صلاحیت سرنخ' },
                  { value: 'form_submission', label: 'فرم‌ساز: ارسال فرم منتشرشده' },
                ]}
              />
            </OceanField>

            <OceanField
              label="شناسه رویداد (آزمون Idempotency)"
              hint="ارسال مجدد شناسه تکراری از شروع دوباره جلوگیری می‌کند."
            >
              <OceanInput
                dir="ltr"
                value={triggerEventId}
                onChange={(e) => setTriggerEventId(e.target.value)}
              />
            </OceanField>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex-1">
              {triggerPreset === 'hr_leave' && wf.wsHrmLeaveRequests.length > 0 && (
                <OceanField label="رکورد مرخصی HRM">
                  <CustomSelect
                    value={selectedLeaveId || wf.wsHrmLeaveRequests[0].id}
                    onChange={setSelectedLeaveId}
                    size="sm"
                    options={wf.wsHrmLeaveRequests.map((r) => ({
                      value: r.id,
                      label: `${r.startDate} تا ${r.endDate} (${toPersianDigits(r.requestedWorkingDays)} روز · ${r.status})`,
                    }))}
                  />
                </OceanField>
              )}
              {triggerPreset === 'registration' && wf.wsRegistrations.length > 0 && (
                <OceanField label="رکورد ثبت‌نام">
                  <CustomSelect
                    value={selectedRegId || wf.wsRegistrations[0].id}
                    onChange={setSelectedRegId}
                    size="sm"
                    options={wf.wsRegistrations.map((r) => ({
                      value: r.id,
                      label: `ثبت‌نام ${r.id} (وضعیت: ${r.status})`,
                    }))}
                  />
                </OceanField>
              )}
              {triggerPreset === 'crm_lead' && wf.wsCrmLeads.length > 0 && (
                <OceanField label="سرنخ CRM">
                  <CustomSelect
                    value={selectedLeadId || wf.wsCrmLeads[0].id}
                    onChange={setSelectedLeadId}
                    size="sm"
                    options={wf.wsCrmLeads.map((l) => ({
                      value: l.id,
                      label: `${l.title} (امتیاز ${toPersianDigits(l.qualification?.score ?? 0)})`,
                    }))}
                  />
                </OceanField>
              )}
              {triggerPreset === 'form_submission' && wf.wsForms.length > 0 && (
                <OceanField label="فرم منتشرشده">
                  <CustomSelect
                    value={selectedFormId || wf.wsForms[0].id}
                    onChange={setSelectedFormId}
                    size="sm"
                    options={wf.wsForms.map((f) => ({
                      value: f.id,
                      label: f.title,
                    }))}
                  />
                </OceanField>
              )}
            </div>

            <Button
              variant="secondary"
              size="sm"
              icon={<Zap className="w-3.5 h-3.5" />}
              onClick={handleEmitTrigger}
            >
              ارسال رویداد محلی
            </Button>
          </div>
        </OceanPanel>
      </div>

      {/* Instances Table */}
      <OceanPanel className="space-y-4">
        <div>
          <h2 className="text-[15px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <Activity className="w-4.5 h-4.5 text-[#2563EB]" />
            <span>فهرست اجراهای گردش کار ({toPersianDigits(filteredInstances.length)})</span>
          </h2>
          <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
            هر اجرا به نسخه منتشرشده زمان شروع خود قفل است و تاریخچه کامل آن حفظ می‌شود.
          </p>
        </div>

        <OceanFilterBar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="جستجو در نام گردش کار یا عنوان پرونده..."
          activeFilterCount={statusFilter !== 'all' ? 1 : 0}
          onResetFilters={() => setStatusFilter('all')}
          filterColumns={3}
        >
          <OceanField label="وضعیت اجرا">
            <CustomSelect
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as 'all' | WorkflowInstanceStatus)}
              ariaLabel="فیلتر وضعیت اجرا"
              options={[
                { value: 'all', label: 'همه وضعیت‌های اجرا' },
                { value: 'waiting', label: WORKFLOW_INSTANCE_STATUS_LABELS.waiting },
                { value: 'running', label: WORKFLOW_INSTANCE_STATUS_LABELS.running },
                { value: 'completed', label: WORKFLOW_INSTANCE_STATUS_LABELS.completed },
                { value: 'rejected', label: WORKFLOW_INSTANCE_STATUS_LABELS.rejected },
                { value: 'suspended', label: WORKFLOW_INSTANCE_STATUS_LABELS.suspended },
                { value: 'failed', label: WORKFLOW_INSTANCE_STATUS_LABELS.failed },
                { value: 'cancelled', label: WORKFLOW_INSTANCE_STATUS_LABELS.cancelled },
              ]}
            />
          </OceanField>
        </OceanFilterBar>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--ocean-border-subtle)] text-[11.5px] text-[var(--ocean-ink-muted)]">
                <th className="py-2.5 px-3 font-medium">فرآیند و پرونده مرتبط</th>
                <th className="py-2.5 px-3 font-medium">نسخه منجمد</th>
                <th className="py-2.5 px-3 font-medium">شاخه‌های فعال / وظایف باز</th>
                <th className="py-2.5 px-3 font-medium">آغاز</th>
                <th className="py-2.5 px-3 font-medium">وضعیت</th>
                <th className="py-2.5 px-3 font-medium">اقدامات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
              {filteredInstances.map((inst) => {
                const openTasks = wf.tasks.filter(
                  (t) =>
                    t.workflowInstanceId === inst.id &&
                    (t.status === 'available' || t.status === 'claimed' || t.status === 'in_progress')
                );
                const liveTokens = wf.tokens.filter(
                  (tk) =>
                    tk.workflowInstanceId === inst.id &&
                    (tk.status === 'active' || tk.status === 'waiting')
                );

                return (
                  <tr
                    key={inst.id}
                    className="hover:bg-[var(--ocean-surface-muted)]/60 transition-colors"
                  >
                    <td className="py-3 px-3">
                      <Link
                        to={`/workflows/instances/${inst.id}`}
                        className="font-bold text-[var(--ocean-ink)] hover:text-[#2563EB] block"
                      >
                        {inst.workflowNameSnapshot}
                      </Link>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                        {inst.sourceEntityLabel || 'اجرای مستقل'}
                        {inst.failureReason && (
                          <span className="text-[#E11D48] mr-2">· خطا: {inst.failureReason}</span>
                        )}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-lg bg-[#EFF6FF] dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300 text-[11.5px] font-semibold">
                        v{toPersianDigits(inst.versionNumber)}
                      </span>
                    </td>
                    <td className="py-3 px-3 tabular-nums text-[12px]">
                      {toPersianDigits(liveTokens.length)} شاخه · {toPersianDigits(openTasks.length)} وظیفه باز
                    </td>
                    <td className="py-3 px-3 text-[11.5px] text-[var(--ocean-ink-muted)]" dir="ltr">
                      {inst.startedAt.slice(0, 16).replace('T', ' ')}
                    </td>
                    <td className="py-3 px-3">
                      <OceanStatusBadge
                        tone={instanceTone(inst.status)}
                        label={WORKFLOW_INSTANCE_STATUS_LABELS[inst.status]}
                      />
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Eye className="w-3.5 h-3.5" />}
                          onClick={() => navigate(`/workflows/instances/${inst.id}`)}
                        >
                          بازرسی ۳۶۰°
                        </Button>
                        {(inst.status === 'waiting' || inst.status === 'running') && (
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<PauseCircle className="w-3.5 h-3.5" />}
                            aria-label="تعلیق اجرا"
                            onClick={() => wf.controlInstanceLifecycle(inst.id, 'suspend')}
                          />
                        )}
                        {inst.status === 'suspended' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<PlayCircle className="w-3.5 h-3.5" />}
                            aria-label="ازسرگیری اجرا"
                            onClick={() => wf.controlInstanceLifecycle(inst.id, 'resume')}
                          />
                        )}
                        {(inst.status === 'waiting' ||
                          inst.status === 'running' ||
                          inst.status === 'suspended') && (
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<Ban className="w-3.5 h-3.5 text-rose-500" />}
                            aria-label="لغو اجرا"
                            onClick={() => wf.controlInstanceLifecycle(inst.id, 'cancel')}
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
      </OceanPanel>
    </div>
  );
};
