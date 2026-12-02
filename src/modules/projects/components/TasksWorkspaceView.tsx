/* ==================== TADBIR Comprehensive — Multi-View Advanced Task Management Workspace ==================== */
/* List (Hierarchical Subtasks & Checklists), Kanban Board, Calendar Grid, Timeline, Saved Views, Bulk Ops & Live Timer */

import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Columns3,
  GanttChart,
  Layers,
  ListChecks,
  Play,
  Plus,
  Repeat,
  Search,
  Sparkles,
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
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanEmptyState } from '../../../shared/ocean-ui/OceanOverlays';
import { OceanFilterBar } from '../../../shared/ocean-ui/OceanFilterBar';
import { Checkbox } from '../../../components/ui/Checkbox';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { diffDays } from '../engine';
import type { Employee } from '../../hrm/types';
import {
  RECURRENCE_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
  type PmPhase,
  type PmProject,
  type PmRecurrenceFrequency,
  type PmSavedView,
  type PmTask,
  type PmTaskPriority,
  type PmTaskStatus,
  type PmTaskTypeKey,
  type PmTaskViewMode,
} from '../types';

interface TasksWorkspaceViewProps {
  tasks: PmTask[];
  projects: PmProject[];
  phases: PmPhase[];
  employees: Employee[];
  savedViews: PmSavedView[];
  referenceTodayIso: string;
  fixedProjectId?: string | null;
  canEdit: boolean;
  onCreateTask: (input: {
    projectId: string | null;
    phaseId?: string | null;
    parentTaskId?: string | null;
    title: string;
    description?: string;
    taskType?: PmTaskTypeKey;
    priority: PmTaskPriority;
    assigneeEmployeeId: string | null;
    startDate: string;
    dueDate: string;
    estimatedHours: number;
    recurrence?: PmRecurrenceFrequency;
  }) => { ok: boolean; message: string };
  onUpdateStatus: (taskId: string, status: PmTaskStatus) => void;
  onBulkUpdate: (
    taskIds: string[],
    patch: { status?: PmTaskStatus; priority?: PmTaskPriority; assigneeEmployeeId?: string | null }
  ) => void;
  onToggleChecklist: (taskId: string, itemId: string) => void;
  onAddChecklist: (taskId: string, title: string) => void;
  onStartTimer: (input: { projectId: string | null; taskId: string | null; taskTitle: string; employeeId?: string | null }) => void;
  onSaveView: (input: Omit<PmSavedView, 'id' | 'workspaceId' | 'createdByName' | 'createdAt'>) => void;
  onDeleteView: (viewId: string) => void;
}

const KANBAN_COLUMNS: PmTaskStatus[] = ['todo', 'in_progress', 'in_review', 'blocked', 'done'];

export const TasksWorkspaceView: React.FC<TasksWorkspaceViewProps> = ({
  tasks,
  projects,
  phases,
  employees,
  savedViews,
  referenceTodayIso,
  fixedProjectId = null,
  canEdit,
  onCreateTask,
  onUpdateStatus,
  onBulkUpdate,
  onToggleChecklist,
  onAddChecklist,
  onStartTimer,
  onSaveView,
  onDeleteView,
}) => {
  const [viewMode, setViewMode] = useState<PmTaskViewMode>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>(fixedProjectId ?? 'all');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [onlyStandalone, setOnlyStandalone] = useState(false);

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<PmTaskStatus>('in_progress');
  const [bulkPriority, setBulkPriority] = useState<PmTaskPriority>('high');

  // Create task form state
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newProjectId, setNewProjectId] = useState<string>(fixedProjectId ?? '');
  const [newParentTaskId, setNewParentTaskId] = useState<string>('');
  const [newPhaseId, setNewPhaseId] = useState<string>('');
  const [newTaskType, setNewTaskType] = useState<PmTaskTypeKey>('task');
  const [newPriority, setNewPriority] = useState<PmTaskPriority>('medium');
  const [newAssigneeId, setNewAssigneeId] = useState<string>(employees[0]?.id ?? '');
  const [newStart, setNewStart] = useState(referenceTodayIso);
  const [newDue, setNewDue] = useState('2026-12-10');
  const [newHours, setNewHours] = useState('8');
  const [newRecurrence, setNewRecurrence] = useState<PmRecurrenceFrequency>('none');
  const [checklistDrafts, setChecklistDrafts] = useState<Record<string, string>>({});
  const [newViewName, setNewViewName] = useState('');

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (fixedProjectId && t.projectId !== fixedProjectId) return false;
      if (!fixedProjectId && projectFilter !== 'all') {
        if (projectFilter === 'standalone' && t.projectId !== null) return false;
        if (projectFilter !== 'standalone' && t.projectId !== projectFilter) return false;
      }
      if (onlyStandalone && t.projectId !== null) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (onlyOverdue && (t.status === 'done' || diffDays(t.dueDate, referenceTodayIso) <= 0)) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !t.title.toLowerCase().includes(q) &&
          !t.code.toLowerCase().includes(q) &&
          !t.assigneeName.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, fixedProjectId, projectFilter, onlyStandalone, statusFilter, priorityFilter, onlyOverdue, referenceTodayIso, search]);

  const topLevelTasks = useMemo(() => {
    const filteredIds = new Set(filteredTasks.map((t) => t.id));
    return filteredTasks.filter((t) => !t.parentTaskId || !filteredIds.has(t.parentTaskId));
  }, [filteredTasks]);

  const subtasksByParent = useMemo(() => {
    const map = new Map<string, PmTask[]>();
    for (const t of filteredTasks) {
      if (t.parentTaskId) {
        const list = map.get(t.parentTaskId) ?? [];
        list.push(t);
        map.set(t.parentTaskId, list);
      }
    }
    return map;
  }, [filteredTasks]);

  const calendarGroups = useMemo(() => {
    const map = new Map<string, PmTask[]>();
    for (const t of filteredTasks) {
      const list = map.get(t.dueDate) ?? [];
      list.push(t);
      map.set(t.dueDate, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredTasks]);

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) => (checked ? Array.from(new Set([...prev, id])) : prev.filter((x) => x !== id)));
  };

  const applySavedView = (view: PmSavedView) => {
    setViewMode(view.viewMode);
    setStatusFilter(view.filters.status ?? 'all');
    setPriorityFilter(view.filters.priority ?? 'all');
    if (!fixedProjectId) {
      setProjectFilter(view.filters.projectId ?? 'all');
    }
    setOnlyOverdue(Boolean(view.filters.onlyOverdue));
    setOnlyStandalone(Boolean(view.filters.onlyStandalone));
  };

  const handleSaveCurrentView = () => {
    if (!newViewName.trim()) return;
    onSaveView({
      scope: 'tasks',
      name: newViewName.trim(),
      viewMode,
      filters: {
        status: statusFilter !== 'all' ? statusFilter : undefined,
        priority: priorityFilter !== 'all' ? priorityFilter : undefined,
        projectId: !fixedProjectId && projectFilter !== 'all' && projectFilter !== 'standalone' ? projectFilter : undefined,
        onlyOverdue: onlyOverdue || undefined,
        onlyStandalone: onlyStandalone || undefined,
      },
    });
    setNewViewName('');
  };

  const handleCreateSubmit = () => {
    const targetProjectId = fixedProjectId ?? (newProjectId || null);
    const res = onCreateTask({
      projectId: targetProjectId,
      phaseId: newPhaseId || null,
      parentTaskId: newParentTaskId || null,
      title: newTitle,
      taskType: newTaskType,
      priority: newPriority,
      assigneeEmployeeId: newAssigneeId || null,
      startDate: newStart,
      dueDate: newDue,
      estimatedHours: Number(newHours) || 6,
      recurrence: newRecurrence,
    });
    if (res.ok) {
      setNewTitle('');
      setNewParentTaskId('');
      setShowCreate(false);
    }
  };

  const activePhasesForNew = phases.filter(
    (ph) => ph.projectId === (fixedProjectId ?? newProjectId)
  );

  const priorityTone = (p: PmTaskPriority) =>
    p === 'urgent' ? 'danger' : p === 'high' ? 'warning' : p === 'medium' ? 'info' : 'neutral';

  const statusTone = (s: PmTaskStatus) =>
    s === 'done'
      ? 'success'
      : s === 'blocked'
        ? 'danger'
        : s === 'in_review'
          ? 'warning'
          : s === 'in_progress'
            ? 'info'
            : 'neutral';

  return (
    <div className="space-y-4">
      {/* Toolbar: View Switcher, Filters, Saved Views & Create Button */}
      <OceanPanel className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <OceanSegmentedTabs
            activeId={viewMode}
            onChange={(id) => setViewMode(id as PmTaskViewMode)}
            tabs={[
              { id: 'list', label: 'فهرست و زیروظایف', icon: <ListChecks className="w-3.5 h-3.5" /> },
              { id: 'kanban', label: 'برد کانبان', icon: <Columns3 className="w-3.5 h-3.5" /> },
              { id: 'calendar', label: 'نمای تقویمی', icon: <CalendarDays className="w-3.5 h-3.5" /> },
              { id: 'gantt', label: 'نوار زمانی', icon: <GanttChart className="w-3.5 h-3.5" /> },
            ]}
          />

          {canEdit && (
            <OceanButton
              size="sm"
              variant="primary"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowCreate((v) => !v)}
            >
              {showCreate ? 'بستن فرم وظیفه' : 'ایجاد وظیفه / زیروظیفه جدید'}
            </OceanButton>
          )}
        </div>

        {/* Saved Views Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
          <span className="text-[11.5px] font-semibold text-[var(--ocean-ink-muted)] inline-flex items-center gap-1">
            <Bookmark className="w-3.5 h-3.5" />
            نماهای ذخیره‌شده:
          </span>
          {savedViews.map((sv) => (
            <div
              key={sv.id}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-2)] px-2.5 py-1 text-[11.5px]"
            >
              <button
                type="button"
                onClick={() => applySavedView(sv)}
                className="font-medium text-[var(--ocean-ink)] hover:text-[#2563EB] cursor-pointer"
              >
                {sv.name}
              </button>
              <button
                type="button"
                onClick={() => onDeleteView(sv.id)}
                className="text-[var(--ocean-ink-muted)] hover:text-rose-500 cursor-pointer"
                aria-label="حذف نمای ذخیره‌شده"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          <div className="flex items-center gap-1.5 mr-auto">
            <OceanInput
              value={newViewName}
              onChange={(e) => setNewViewName(e.target.value)}
              placeholder="نام نمای جدید..."
              className="!h-8 !w-40 !text-[12px]"
            />
            <OceanButton size="xs" variant="secondary" onClick={handleSaveCurrentView}>
              ذخیره نما
            </OceanButton>
          </div>
        </div>

        {/* Unified Search + Collapsible Filters Bar */}
        <OceanFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="جستجوی عنوان، کد یا مسئول..."
          activeFilterCount={
            (statusFilter !== 'all' ? 1 : 0) +
            (priorityFilter !== 'all' ? 1 : 0) +
            (!fixedProjectId && projectFilter !== 'all' ? 1 : 0) +
            (onlyOverdue ? 1 : 0) +
            (!fixedProjectId && onlyStandalone ? 1 : 0)
          }
          onResetFilters={() => {
            setSearch('');
            setStatusFilter('all');
            setPriorityFilter('all');
            if (!fixedProjectId) setProjectFilter('all');
            setOnlyOverdue(false);
            setOnlyStandalone(false);
          }}
          filterColumns={fixedProjectId ? 2 : 3}
        >
          <OceanField label="وضعیت وظیفه" htmlFor="tsk-status-filter">
            <OceanSelect
              id="tsk-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">همه وضعیت‌ها</option>
              {(Object.keys(TASK_STATUS_LABELS) as PmTaskStatus[]).map((st) => (
                <option key={st} value={st}>
                  {TASK_STATUS_LABELS[st]}
                </option>
              ))}
            </OceanSelect>
          </OceanField>
          <OceanField label="اولویت" htmlFor="tsk-priority-filter">
            <OceanSelect
              id="tsk-priority-filter"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="all">همه اولویت‌ها</option>
              {(Object.keys(TASK_PRIORITY_LABELS) as PmTaskPriority[]).map((pr) => (
                <option key={pr} value={pr}>
                  {TASK_PRIORITY_LABELS[pr]}
                </option>
              ))}
            </OceanSelect>
          </OceanField>
          {!fixedProjectId && (
            <OceanField label="پروژه مرتبط" htmlFor="tsk-project-filter">
              <OceanSelect
                id="tsk-project-filter"
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
              >
                <option value="all">همه پروژه‌ها و وظایف مستقل</option>
                <option value="standalone">فقط وظایف مستقل فضای کاری</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </OceanSelect>
            </OceanField>
          )}
          <div className="flex flex-col items-start gap-2 pt-1">
            <Checkbox
              size="sm"
              checked={onlyOverdue}
              onChange={setOnlyOverdue}
              label="فقط وظایف دارای تأخیر"
            />
            {!fixedProjectId && (
              <Checkbox
                size="sm"
                checked={onlyStandalone}
                onChange={setOnlyStandalone}
                label="فقط وظایف مستقل (بدون پروژه)"
              />
            )}
          </div>
        </OceanFilterBar>
      </OceanPanel>

      {/* Create Task Form */}
      {showCreate && canEdit && (
        <OceanPanel
          title="ثبت وظیفه جدید (پروژه‌ای، زیروظیفه، یا وظیفه مستقل فضای کاری)"
          subtitle="پشتیبانی از زیروظایف درختی، تکرار خودکار و برآورد نفر-ساعت."
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <OceanField label="عنوان وظیفه" required>
                <OceanInput
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="مثلاً: طراحی مستند آزمون پذیرش نهایی..."
                />
              </OceanField>
            </div>
            <OceanField label="نوع وظیفه">
              <OceanSelect value={newTaskType} onChange={(e) => setNewTaskType(e.target.value as PmTaskTypeKey)}>
                {(Object.keys(TASK_TYPE_LABELS) as PmTaskTypeKey[]).map((k) => (
                  <option key={k} value={k}>
                    {TASK_TYPE_LABELS[k]}
                  </option>
                ))}
              </OceanSelect>
            </OceanField>

            {!fixedProjectId && (
              <OceanField label="پروژه مرتبط (یا خالی = وظیفه مستقل)">
                <OceanSelect value={newProjectId} onChange={(e) => setNewProjectId(e.target.value)}>
                  <option value="">وظیفه مستقل فضای کاری (بدون پروژه)</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </OceanSelect>
              </OceanField>
            )}

            <OceanField label="فاز پروژه">
              <OceanSelect value={newPhaseId} onChange={(e) => setNewPhaseId(e.target.value)}>
                <option value="">بدون فاز مشخص</option>
                {activePhasesForNew.map((ph) => (
                  <option key={ph.id} value={ph.id}>
                    {ph.code} — {ph.name}
                  </option>
                ))}
              </OceanSelect>
            </OceanField>

            <OceanField label="وظیفه والد (برای ایجاد زیروظیفه)">
              <OceanSelect value={newParentTaskId} onChange={(e) => setNewParentTaskId(e.target.value)}>
                <option value="">وظیفه سطح اصلی</option>
                {filteredTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} — {t.title}
                  </option>
                ))}
              </OceanSelect>
            </OceanField>

            <OceanField label="مسئول اجرا (از HRM)">
              <OceanSelect value={newAssigneeId} onChange={(e) => setNewAssigneeId(e.target.value)}>
                <option value="">کاربر فعلی</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} ({e.employeeCode})
                  </option>
                ))}
              </OceanSelect>
            </OceanField>

            <OceanField label="اولویت">
              <OceanSelect value={newPriority} onChange={(e) => setNewPriority(e.target.value as PmTaskPriority)}>
                {(Object.keys(TASK_PRIORITY_LABELS) as PmTaskPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </OceanSelect>
            </OceanField>

            <OceanField label="تکرارپذیری (Recurring)">
              <OceanSelect
                value={newRecurrence}
                onChange={(e) => setNewRecurrence(e.target.value as PmRecurrenceFrequency)}
              >
                {(Object.keys(RECURRENCE_LABELS) as PmRecurrenceFrequency[]).map((r) => (
                  <option key={r} value={r}>
                    {RECURRENCE_LABELS[r]}
                  </option>
                ))}
              </OceanSelect>
            </OceanField>

            <OceanField label="تاریخ شروع">
              <OceanInput type="date" value={newStart} onChange={(e) => setNewStart(e.target.value)} />
            </OceanField>
            <OceanField label="تاریخ سررسید">
              <OceanInput type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} />
            </OceanField>
            <OceanField label="برآورد نفر-ساعت">
              <OceanInput type="number" min="1" value={newHours} onChange={(e) => setNewHours(e.target.value)} />
            </OceanField>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <OceanButton size="sm" variant="secondary" onClick={() => setShowCreate(false)}>
              انصراف
            </OceanButton>
            <OceanButton size="sm" variant="primary" onClick={handleCreateSubmit}>
              ذخیره وظیفه
            </OceanButton>
          </div>
        </OceanPanel>
      )}

      {/* Bulk Operations Bar */}
      {selectedIds.length > 0 && canEdit && (
        <div className="rounded-2xl border border-blue-300 dark:border-blue-800 bg-blue-50/90 dark:bg-blue-950/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[12.5px] font-bold text-blue-900 dark:text-blue-200">
            <Sparkles className="w-4 h-4" />
            <span>{toPersianDigits(selectedIds.length)} وظیفه برای ویرایش گروهی انتخاب شده است</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <OceanSelect
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as PmTaskStatus)}
              >
                {(Object.keys(TASK_STATUS_LABELS) as PmTaskStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {TASK_STATUS_LABELS[st]}
                  </option>
                ))}
              </OceanSelect>
            </div>
            <OceanButton
              size="sm"
              variant="primary"
              onClick={() => {
                onBulkUpdate(selectedIds, { status: bulkStatus });
                setSelectedIds([]);
              }}
            >
              اعمال وضعیت گروهی
            </OceanButton>
            <div className="w-32">
              <OceanSelect
                value={bulkPriority}
                onChange={(e) => setBulkPriority(e.target.value as PmTaskPriority)}
              >
                {(Object.keys(TASK_PRIORITY_LABELS) as PmTaskPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </OceanSelect>
            </div>
            <OceanButton
              size="sm"
              variant="secondary"
              onClick={() => {
                onBulkUpdate(selectedIds, { priority: bulkPriority });
                setSelectedIds([]);
              }}
            >
              اعمال اولویت
            </OceanButton>
            <OceanButton size="xs" variant="ghost" onClick={() => setSelectedIds([])}>
              لغو انتخاب
            </OceanButton>
          </div>
        </div>
      )}

      {/* VIEW 1: Hierarchical List with Subtasks & Inline Checklists */}
      {viewMode === 'list' && (
        <div className="space-y-2.5">
          {topLevelTasks.length === 0 ? (
            <OceanPanel>
              <OceanEmptyState
                title="وظیفه‌ای مطابق فیلترهای فعلی یافت نشد"
                description="می‌توانید فیلترها را تغییر دهید یا یک وظیفه جدید ثبت کنید."
              />
            </OceanPanel>
          ) : (
            topLevelTasks.map((task) => {
              const subs = subtasksByParent.get(task.id) ?? [];
              const overdueDays = task.status !== 'done' ? Math.max(0, diffDays(task.dueDate, referenceTodayIso)) : 0;
              const proj = task.projectId ? projectMap.get(task.projectId) : null;
              const doneChecklist = task.checklist.filter((c) => c.isDone).length;

              return (
                <OceanPanel key={task.id} className="!p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <Checkbox
                        size="sm"
                        checked={selectedIds.includes(task.id)}
                        onChange={(checked) => toggleSelect(task.id, checked)}
                        ariaLabel={`انتخاب وظیفه ${task.title}`}
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-[var(--ocean-ink-muted)]">
                            {task.code}
                          </span>
                          <span className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                            {task.title}
                          </span>
                          <OceanStatusBadge tone={statusTone(task.status)} label={TASK_STATUS_LABELS[task.status]} />
                          <OceanStatusBadge tone={priorityTone(task.priority)} label={TASK_PRIORITY_LABELS[task.priority]} />
                          {proj ? (
                            <OceanStatusBadge tone="neutral" label={proj.code} />
                          ) : (
                            <OceanStatusBadge tone="info" label="وظیفه مستقل فضا" />
                          )}
                          {task.recurrence !== 'none' && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                              <Repeat className="w-3 h-3" />
                              {RECURRENCE_LABELS[task.recurrence]}
                            </span>
                          )}
                          {overdueDays > 0 && (
                            <OceanStatusBadge
                              tone="danger"
                              label={`${toPersianDigits(overdueDays)} روز تأخیر سررسید`}
                            />
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--ocean-ink-muted)]">
                          <span>مسئول: {task.assigneeName}</span>
                          <span>
                            بازه: <span className="font-mono" dir="ltr">{task.startDate} → {task.dueDate}</span>
                          </span>
                          <span>
                            کارکرد / برآورد: {toPersianDigits(task.loggedHours)} / {toPersianDigits(task.estimatedHours)} ساعت
                          </span>
                          {task.checklist.length > 0 && (
                            <span>
                              چک‌لیست: {toPersianDigits(doneChecklist)} از {toPersianDigits(task.checklist.length)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <OceanButton
                        size="xs"
                        variant="secondary"
                        icon={<Play className="w-3 h-3 text-emerald-600" />}
                        onClick={() =>
                          onStartTimer({
                            projectId: task.projectId,
                            taskId: task.id,
                            taskTitle: `${task.code}: ${task.title}`,
                            employeeId: task.assigneeEmployeeId,
                          })
                        }
                      >
                        تایمر
                      </OceanButton>
                      {canEdit && (
                        <div className="w-36">
                          <OceanSelect
                            value={task.status}
                            onChange={(e) => onUpdateStatus(task.id, e.target.value as PmTaskStatus)}
                            aria-label={`وضعیت ${task.code}`}
                          >
                            {(Object.keys(TASK_STATUS_LABELS) as PmTaskStatus[]).map((st) => (
                              <option key={st} value={st}>
                                {TASK_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </OceanSelect>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Inline Checklist */}
                  {(task.checklist.length > 0 || canEdit) && (
                    <div className="pr-7 pt-2 border-t border-[var(--ocean-border-subtle)] space-y-1.5">
                      {task.checklist.map((item) => (
                        <div key={item.id} className="flex items-center gap-2 text-[12px]">
                          <Checkbox
                            size="sm"
                            checked={item.isDone}
                            onChange={() => onToggleChecklist(task.id, item.id)}
                            label={
                              <span className={item.isDone ? 'line-through text-[var(--ocean-ink-muted)]' : ''}>
                                {item.title}
                              </span>
                            }
                          />
                        </div>
                      ))}
                      {canEdit && (
                        <div className="flex items-center gap-2 pt-1">
                          <OceanInput
                            value={checklistDrafts[task.id] ?? ''}
                            onChange={(e) =>
                              setChecklistDrafts((prev) => ({ ...prev, [task.id]: e.target.value }))
                            }
                            placeholder="افزودن مورد جدید به چک‌لیست..."
                            className="!h-8 !max-w-xs !text-[12px]"
                          />
                          <OceanButton
                            size="xs"
                            variant="ghost"
                            onClick={() => {
                              const txt = checklistDrafts[task.id] ?? '';
                              if (txt.trim()) {
                                onAddChecklist(task.id, txt);
                                setChecklistDrafts((prev) => ({ ...prev, [task.id]: '' }));
                              }
                            }}
                          >
                            افزودن
                          </OceanButton>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Nested Subtasks */}
                  {subs.length > 0 && (
                    <div className="pr-7 space-y-1.5">
                      <p className="text-[11px] font-bold text-[var(--ocean-ink-muted)] flex items-center gap-1">
                        <Layers className="w-3 h-3" />
                        زیروظایف ({toPersianDigits(subs.length)})
                      </p>
                      {subs.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] text-[12px]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-[var(--ocean-ink-muted)]">{sub.code}</span>
                            <span className="font-semibold text-[var(--ocean-ink)]">{sub.title}</span>
                            <OceanStatusBadge tone={statusTone(sub.status)} label={TASK_STATUS_LABELS[sub.status]} />
                            <span className="text-[11px] text-[var(--ocean-ink-muted)]">{sub.assigneeName}</span>
                          </div>
                          {canEdit && (
                            <OceanButton
                              size="xs"
                              variant={sub.status === 'done' ? 'secondary' : 'primary'}
                              icon={<CheckCircle2 className="w-3 h-3" />}
                              onClick={() => onUpdateStatus(sub.id, sub.status === 'done' ? 'in_progress' : 'done')}
                            >
                              {sub.status === 'done' ? 'بازگشایی' : 'تکمیل زیروظیفه'}
                            </OceanButton>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </OceanPanel>
              );
            })
          )}
        </div>
      )}

      {/* VIEW 2: Kanban Board */}
      {viewMode === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          {KANBAN_COLUMNS.map((colStatus) => {
            const colTasks = filteredTasks.filter((t) => t.status === colStatus);
            return (
              <div
                key={colStatus}
                className="ocean-panel !p-3 flex flex-col gap-2.5 min-h-[340px]"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[var(--ocean-border-subtle)]">
                  <span className="text-[12.5px] font-bold text-[var(--ocean-ink)]">
                    {TASK_STATUS_LABELS[colStatus]}
                  </span>
                  <OceanStatusBadge tone={statusTone(colStatus)} label={toPersianDigits(colTasks.length)} />
                </div>
                <div className="space-y-2 flex-1">
                  {colTasks.map((t) => {
                    const overdueDays = t.status !== 'done' ? Math.max(0, diffDays(t.dueDate, referenceTodayIso)) : 0;
                    return (
                      <div
                        key={t.id}
                        className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[10.5px] text-[var(--ocean-ink-muted)]">{t.code}</span>
                          <OceanStatusBadge tone={priorityTone(t.priority)} label={TASK_PRIORITY_LABELS[t.priority]} />
                        </div>
                        <p className="text-[12.5px] font-semibold text-[var(--ocean-ink)] leading-snug">
                          {t.title}
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-[var(--ocean-ink-muted)]">
                          <span>{t.assigneeName}</span>
                          <span className={`font-mono ${overdueDays > 0 ? 'text-rose-600 font-bold' : ''}`} dir="ltr">
                            {t.dueDate}
                          </span>
                        </div>
                        {canEdit && (
                          <div className="flex items-center gap-1 pt-1">
                            {colStatus !== 'done' && (
                              <OceanButton
                                size="xs"
                                variant="secondary"
                                onClick={() =>
                                  onUpdateStatus(
                                    t.id,
                                    colStatus === 'todo'
                                      ? 'in_progress'
                                      : colStatus === 'in_progress'
                                        ? 'in_review'
                                        : 'done'
                                  )
                                }
                                className="flex-1"
                              >
                                مرحله بعد
                              </OceanButton>
                            )}
                            <OceanButton
                              size="xs"
                              variant="ghost"
                              icon={<Play className="w-3 h-3 text-emerald-600" />}
                              onClick={() =>
                                onStartTimer({
                                  projectId: t.projectId,
                                  taskId: t.id,
                                  taskTitle: t.title,
                                  employeeId: t.assigneeEmployeeId,
                                })
                              }
                              aria-label="شروع زمان‌سنج"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: Calendar Due-Date Schedule Grid */}
      {viewMode === 'calendar' && (
        <OceanPanel
          title="تقویم سررسید وظایف"
          subtitle="گروه‌بندی زمانی وظایف بر اساس تاریخ سررسید همراه با هشدار تأخیر."
        >
          {calendarGroups.length === 0 ? (
            <OceanEmptyState
              title="وظیفه‌ای در تقویم یافت نشد"
              description="وظایف با تاریخ سررسید مشخص در این تقویم نمایش داده می‌شوند."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {calendarGroups.map(([dateKey, dayTasks]) => {
                const isPast = diffDays(dateKey, referenceTodayIso) > 0;
                return (
                  <div
                    key={dateKey}
                    className={`p-3.5 rounded-2xl border space-y-2 ${
                      isPast && dayTasks.some((t) => t.status !== 'done')
                        ? 'border-rose-300 bg-rose-50/50 dark:border-rose-800/60 dark:bg-rose-950/20'
                        : 'border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-2)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[13px] font-bold text-[var(--ocean-ink)]" dir="ltr">
                        {dateKey}
                      </span>
                      <OceanStatusBadge
                        tone={isPast && dayTasks.some((t) => t.status !== 'done') ? 'danger' : 'info'}
                        label={`${toPersianDigits(dayTasks.length)} وظیفه`}
                      />
                    </div>
                    <div className="space-y-1.5">
                      {dayTasks.map((t) => (
                        <div
                          key={t.id}
                          className="p-2 rounded-xl bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)] text-[12px] flex items-center justify-between gap-2"
                        >
                          <span className="font-medium text-[var(--ocean-ink)] truncate">
                            {t.code} · {t.title}
                          </span>
                          <OceanStatusBadge tone={statusTone(t.status)} label={TASK_STATUS_LABELS[t.status]} />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </OceanPanel>
      )}

      {/* VIEW 4: Timeline Strip */}
      {viewMode === 'gantt' && (
        <OceanPanel
          title="نوار زمانی یکپارچه وظایف (Timeline)"
          subtitle="مقایسه بازه اجرا و میزان تکمیل برآورد نفر-ساعت هر وظیفه."
        >
          <div className="space-y-2.5">
            {filteredTasks.map((t) => {
              const pct =
                t.status === 'done'
                  ? 100
                  : t.estimatedHours > 0
                    ? Math.min(95, Math.round((t.loggedHours / t.estimatedHours) * 100))
                    : 0;
              return (
                <div
                  key={t.id}
                  className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                    <span className="font-semibold text-[var(--ocean-ink)]">
                      {t.code} — {t.title}
                    </span>
                    <span className="font-mono text-[11.5px] text-[var(--ocean-ink-muted)]" dir="ltr">
                      {t.startDate} → {t.dueDate} ({toPersianDigits(pct)}٪)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        t.status === 'done'
                          ? 'bg-emerald-500'
                          : t.status === 'blocked'
                            ? 'bg-rose-500'
                            : 'bg-[#2563EB]'
                      }`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>
      )}
    </div>
  );
};
