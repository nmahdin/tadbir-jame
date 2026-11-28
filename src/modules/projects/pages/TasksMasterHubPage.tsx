/* ==================== TADBIR Comprehensive — Master Tasks Hub (/tasks) ==================== */
/* Unified Workspace Task Management: Project Tasks + Standalone Workspace Tasks, List/Kanban/Calendar/Timeline, Bulk Ops & Saved Views */

import React from 'react';
import {
  OceanPanel,
  PageHeader,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { ProjectsNavigationBar } from '../components/ProjectsNavigationBar';
import { TasksWorkspaceView } from '../components/TasksWorkspaceView';
import { useProjects } from '../useProjects';

export const TasksMasterHubPage: React.FC = () => {
  const pm = useProjects();
  const canEdit = pm.simulatedRole !== 'viewer' && pm.simulatedRole !== 'non_member';

  return (
    <PageSurface className="space-y-5">
      <ProjectsNavigationBar
        activeTimers={pm.activeTimers}
        onStopTimer={pm.stopTimerAndLog}
        simulatedRole={pm.simulatedRole}
        onChangeRole={pm.setSimulatedRole}
        workspaceName={pm.activeWorkspace.name}
        schemaVersion={pm.schemaVersion}
      />

      <PageHeader
        eyebrow="کارتابل جامع وظایف فضای کاری · پروژه‌ای و مستقل"
        title="مدیریت پیشرفته وظایف (Tasks Hub)"
        subtitle="پشتیبانی از وظایف پروژه‌ای و وظایف مستقل فضای کاری، زیروظایف درختی، چک‌لیست‌ها، وظایف تکرارشونده، عملیات گروهی، زمان‌سنج زنده و ۴ نمای کاری."
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">کل وظایف فعال فضا</p>
          <p className="text-[18px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
            {toPersianDigits(pm.portfolioAnalytics.totalTasks)} وظیفه
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">تکمیل‌شده</p>
          <p className="text-[18px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
            {toPersianDigits(pm.portfolioAnalytics.completedTasks)} وظیفه
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">دارای تأخیر سررسید</p>
          <p className="text-[18px] font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
            {toPersianDigits(pm.portfolioAnalytics.overdueTasksCount)} وظیفه
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">وظایف مستقل (بدون پروژه)</p>
          <p className="text-[18px] font-bold text-[#2563EB] dark:text-blue-400 tabular-nums mt-0.5">
            {toPersianDigits(pm.portfolioAnalytics.standaloneTasksCount)} وظیفه
          </p>
        </OceanPanel>
      </div>

      <TasksWorkspaceView
        tasks={pm.tasks}
        projects={pm.projects}
        phases={pm.phases}
        employees={pm.wsEmployees}
        savedViews={pm.savedViews}
        referenceTodayIso={pm.referenceTodayIso}
        canEdit={canEdit}
        onCreateTask={pm.createTask}
        onUpdateStatus={pm.updateTaskStatus}
        onBulkUpdate={pm.bulkUpdateTasks}
        onToggleChecklist={pm.toggleTaskChecklistItem}
        onAddChecklist={pm.addTaskChecklistItem}
        onStartTimer={pm.startTimer}
        onSaveView={pm.saveTaskView}
        onDeleteView={pm.deleteSavedView}
      />
    </PageSurface>
  );
};
