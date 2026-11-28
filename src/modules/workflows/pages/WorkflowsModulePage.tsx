import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  Clock,
  Download,
  FastForward,
  GitBranch,
  Plus,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { Button } from '../../../components/ui/Button';
import {
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { useWorkflows } from '../useWorkflows';
import { WorkflowDefinitionsTab } from '../components/WorkflowDefinitionsTab';
import { WorkflowTasksInboxTab } from '../components/WorkflowTasksInboxTab';
import { WorkflowInstancesTab } from '../components/WorkflowInstancesTab';
import { WorkflowAnalyticsAuditTab } from '../components/WorkflowAnalyticsAuditTab';

export const WorkflowsModulePage: React.FC = () => {
  const navigate = useNavigate();
  const wf = useWorkflows();
  const [activeTab, setActiveTab] = useState<'definitions' | 'tasks' | 'instances' | 'analytics'>(
    'definitions'
  );

  const handleExportJson = () => {
    const json = wf.exportWorkflowsJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tadbir-workflows-${wf.workspaceId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="موتور فرآیند و گردش کار (Workflows)"
        title="مدیریت گردش کار و اتوماسیون فرآیندها"
        subtitle={`فضای کاری ایزوله: ${wf.activeWorkspace.name} · ${toPersianDigits(
          wf.metrics.activeDefinitions
        )} فرآیند فعال · ${toPersianDigits(wf.metrics.activeInstances)} اجرای جاری`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Download className="w-4 h-4" />}
              onClick={handleExportJson}
            >
              خروجی JSON
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => navigate('/workflows/new')}
            >
              طراحی گردش کار جدید
            </Button>
          </div>
        }
        tabs={
          <OceanSegmentedTabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as typeof activeTab)}
            tabs={[
              { id: 'definitions', label: 'تعاریف و الگوها', count: wf.definitions.length },
              { id: 'tasks', label: 'کارتابل وظایف و تأییدیه‌ها', count: wf.metrics.teamAssignedTasks },
              { id: 'instances', label: 'اجراها و پایش زنده', count: wf.instances.length },
              { id: 'analytics', label: 'گزارش‌ها و ممیزی', count: wf.events.length },
            ]}
          />
        }
      />

      {/* Deterministic Local Simulation Clock Bar (Honest Browser-Prototype Control) */}
      <OceanPanel className="py-3 px-4 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-gradient-to-l from-[#EFF6FF]/70 via-white to-white dark:from-blue-950/30 dark:via-[#111B31] dark:to-[#111B31]">
        <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
          <Clock className="w-4 h-4 text-[#2563EB] shrink-0" />
          <span className="font-semibold text-[var(--ocean-ink)]">ساعت شبیه‌ساز قطعی (Demo Clock):</span>
          <span
            dir="ltr"
            className="px-2.5 py-0.5 rounded-lg bg-[var(--ocean-surface)] border border-[var(--ocean-border)] font-mono text-[12px] text-[#1D4ED8] dark:text-blue-300"
          >
            {wf.demoClockIso.slice(0, 16).replace('T', ' ')} UTC
          </span>
          <OceanStatusBadge
            tone="neutral"
            label={`${toPersianDigits(wf.timers.filter((t) => t.status === 'pending').length)} تایمر در انتظار`}
          />
          <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            (گام‌های انتظار و ارجاع تصاعدی هنگام اجرای برنامه یا جلو بردن ساعت ارزیابی می‌شوند)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant="secondary"
            icon={<FastForward className="w-3.5 h-3.5" />}
            onClick={() => wf.advanceDemoClockAndEvaluate(6)}
          >
            +۶ ساعت و ارزیابی SLA
          </Button>
          <Button
            size="sm"
            variant="subtle"
            icon={<FastForward className="w-3.5 h-3.5" />}
            onClick={() => wf.advanceDemoClockAndEvaluate(24)}
          >
            +۲۴ ساعت (آزمون Escalation)
          </Button>
        </div>
      </OceanPanel>

      {/* Derived KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <OceanPanel className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[12px] text-[var(--ocean-ink-muted)]">تعاریف فعال / کل</p>
            <p className="text-[22px] font-extrabold text-[var(--ocean-ink)] tabular-nums mt-0.5">
              {toPersianDigits(wf.metrics.activeDefinitions)} / {toPersianDigits(wf.metrics.totalDefinitions)}
            </p>
            <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
              الگوهای آماده: {toPersianDigits(wf.templates.length)} الگو
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
            <GitBranch className="w-5 h-5" />
          </div>
        </OceanPanel>

        <OceanPanel className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[12px] text-[var(--ocean-ink-muted)]">اجراهای فعال و در انتظار</p>
            <p className="text-[22px] font-extrabold text-[#2563EB] dark:text-blue-400 tabular-nums mt-0.5">
              {toPersianDigits(wf.metrics.activeInstances)} اجرا
            </p>
            <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
              کل تاریخچه اجرا: {toPersianDigits(wf.metrics.totalInstances)} مورد
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-300 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
        </OceanPanel>

        <OceanPanel className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[12px] text-[var(--ocean-ink-muted)]">وظایف باز کارتابل</p>
            <p className="text-[22px] font-extrabold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
              {toPersianDigits(wf.metrics.teamAssignedTasks)} وظیفه
            </p>
            <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
              ارجاع به من: {toPersianDigits(wf.metrics.myAssignedTasks)} · تأخیردار: {toPersianDigits(wf.metrics.overdueTasks)}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
        </OceanPanel>

        <OceanPanel className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[12px] text-[var(--ocean-ink-muted)]">تکمیل‌شده / میانگین زمان</p>
            <p className="text-[22px] font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
              {toPersianDigits(wf.metrics.completedInstances)} اجرا
            </p>
            <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
              میانگین تکمیل:{' '}
              {wf.metrics.avgCompletionHours !== null
                ? `${toPersianDigits(wf.metrics.avgCompletionHours)} ساعت`
                : 'N/A'}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </OceanPanel>
      </div>

      {/* Active Tab Content */}
      {activeTab === 'definitions' && <WorkflowDefinitionsTab wf={wf} />}
      {activeTab === 'tasks' && <WorkflowTasksInboxTab wf={wf} />}
      {activeTab === 'instances' && <WorkflowInstancesTab wf={wf} />}
      {activeTab === 'analytics' && <WorkflowAnalyticsAuditTab wf={wf} />}
    </div>
  );
};
