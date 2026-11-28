/* ==================== TADBIR Comprehensive — Interactive Gantt, Timeline & Critical Path (CPM) View ==================== */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Diamond,
  GitMerge,
  Link2,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanEmptyState } from '../../../shared/ocean-ui/OceanOverlays';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { diffDays, type ProjectScheduleReport } from '../engine';
import {
  DEPENDENCY_TYPE_LABELS,
  TASK_STATUS_LABELS,
  type PmBaselineSnapshot,
  type PmDependencyType,
  type PmMilestone,
  type PmProject,
  type PmTask,
  type PmTaskDependency,
} from '../types';

interface ProjectGanttAndCpmViewProps {
  project: PmProject;
  tasks: PmTask[];
  milestones: PmMilestone[];
  dependencies: PmTaskDependency[];
  baselines: PmBaselineSnapshot[];
  schedule: ProjectScheduleReport;
  canEdit: boolean;
  onAddDependency: (input: {
    projectId: string | null;
    predecessorTaskId: string;
    successorTaskId: string;
    dependencyType: PmDependencyType;
    lagDays: number;
  }) => { ok: boolean; message: string };
  onRemoveDependency: (depId: string) => void;
  onUpdateTaskDates?: (taskId: string, startDate: string, dueDate: string) => void;
}

export const ProjectGanttAndCpmView: React.FC<ProjectGanttAndCpmViewProps> = ({
  project,
  tasks,
  milestones,
  dependencies,
  baselines,
  schedule,
  canEdit,
  onAddDependency,
  onRemoveDependency,
}) => {
  const [selectedBaselineId, setSelectedBaselineId] = useState<string>(baselines[0]?.id ?? '');
  const [predId, setPredId] = useState<string>(tasks[0]?.id ?? '');
  const [succId, setSuccId] = useState<string>(tasks[1]?.id ?? '');
  const [depType, setDepType] = useState<PmDependencyType>('FS');
  const [lagDays, setLagDays] = useState<string>('0');
  const [depError, setDepError] = useState<string>('');

  const selectedBaseline = useMemo(
    () => baselines.find((b) => b.id === selectedBaselineId) ?? null,
    [baselines, selectedBaselineId]
  );

  const baselineTaskMap = useMemo(() => {
    const map = new Map<string, { start: string; end: string }>();
    if (selectedBaseline) {
      for (const bt of selectedBaseline.tasks) {
        map.set(bt.taskId, { start: bt.plannedStartDate, end: bt.plannedEndDate });
      }
    }
    return map;
  }, [selectedBaseline]);

  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const totalSpanDays = Math.max(
    14,
    schedule.totalDurationDays,
    diffDays(project.plannedStartDate, project.plannedEndDate) + 5
  );

  const handleCreateDep = () => {
    setDepError('');
    if (!predId || !succId) {
      setDepError('لطفاً هر دو وظیفه پیش‌نیاز و پس‌نیاز را انتخاب کنید.');
      return;
    }
    const res = onAddDependency({
      projectId: project.id,
      predecessorTaskId: predId,
      successorTaskId: succId,
      dependencyType: depType,
      lagDays: Number(lagDays) || 0,
    });
    if (!res.ok) setDepError(res.message);
  };

  return (
    <div className="space-y-4">
      {/* CPM Executive Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">مدت محاسبه‌شده (CPM)</p>
          <p className="text-[17px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
            {toPersianDigits(schedule.totalDurationDays)} روز
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">تاریخ اتمام پیش‌بینی‌شده</p>
          <p className="text-[15px] font-bold text-[#2563EB] dark:text-blue-400 font-mono mt-0.5" dir="ltr">
            {schedule.computedFinishDate}
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">انحراف از برنامه (Variance)</p>
          <p
            className={`text-[16px] font-bold tabular-nums mt-0.5 ${
              schedule.scheduleVarianceDays > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {schedule.scheduleVarianceDays > 0
              ? `+${toPersianDigits(schedule.scheduleVarianceDays)} روز تأخیر`
              : `${toPersianDigits(Math.abs(schedule.scheduleVarianceDays))} روز حاشیه`}
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">وظایف مسیر بحرانی (Float=0)</p>
          <p className="text-[17px] font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
            {toPersianDigits(schedule.criticalTaskIds.length)} وظیفه
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">وظایف دارای تأخیر سررسید</p>
          <p className="text-[17px] font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
            {toPersianDigits(schedule.overdueTaskIds.length)} وظیفه
          </p>
        </OceanPanel>
      </div>

      {/* Gantt Chart Panel */}
      <OceanPanel
        title="نمودار گانت، مسیر بحرانی (CPM) و مقایسه خط مبنا"
        subtitle="میله‌های قرمز وظایف روی مسیر بحرانی (شناوری کل صفر) و نوار خاکستری خط مبنای مصوب را نمایش می‌دهند."
        actions={
          baselines.length > 0 ? (
            <div className="w-60">
              <OceanSelect
                value={selectedBaselineId}
                onChange={(e) => setSelectedBaselineId(e.target.value)}
                aria-label="انتخاب خط مبنا جهت مقایسه در گانت"
              >
                <option value="">بدون نمایش خط مبنا</option>
                {baselines.map((b) => (
                  <option key={b.id} value={b.id}>
                    مقایسه با: {b.name}
                  </option>
                ))}
              </OceanSelect>
            </div>
          ) : undefined
        }
      >
        {schedule.nodes.length === 0 ? (
          <OceanEmptyState
            title="وظیفه‌ای برای ترسیم نمودار گانت وجود ندارد"
            description="پس از افزودن وظایف و تاریخ‌های شروع و پایان، نمودار گانت و محاسبه مسیر بحرانی به صورت خودکار نمایش داده می‌شود."
          />
        ) : (
          <div className="space-y-3 overflow-x-auto">
            {/* Timeline Legend */}
            <div className="flex flex-wrap items-center gap-4 text-[11.5px] text-[var(--ocean-ink-muted)] pb-2 border-b border-[var(--ocean-border-subtle)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-rose-500 inline-block" />
                مسیر بحرانی (Critical Path)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-[#2563EB] inline-block" />
                وظیفه عادی (دارای شناوری)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2 rounded bg-slate-400/70 inline-block" />
                خط مبنای مصوب (Baseline)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Diamond className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                مایلستون
              </span>
            </div>

            <div className="min-w-[680px] space-y-2">
              {/* Task Bars */}
              {schedule.nodes.map((node) => {
                const task = taskById.get(node.taskId);
                const leftPct = Math.min(95, Math.max(0, (node.earlyStartDay / totalSpanDays) * 100));
                const widthPct = Math.max(4, Math.min(100 - leftPct, (node.durationDays / totalSpanDays) * 100));
                const floatPct = Math.min(100 - leftPct - widthPct, (node.totalFloatDays / totalSpanDays) * 100);

                const bsl = baselineTaskMap.get(node.taskId);
                const bslStartOffset = bsl ? Math.max(0, diffDays(schedule.anchorDate, bsl.start)) : 0;
                const bslDur = bsl ? Math.max(1, diffDays(bsl.start, bsl.end)) : 0;
                const bslLeftPct = bsl ? Math.min(96, (bslStartOffset / totalSpanDays) * 100) : 0;
                const bslWidthPct = bsl ? Math.max(3, Math.min(100 - bslLeftPct, (bslDur / totalSpanDays) * 100)) : 0;

                return (
                  <div
                    key={node.taskId}
                    className="grid grid-cols-12 items-center gap-3 py-1.5 px-2 rounded-xl hover:bg-[var(--ocean-surface-2)]/70 transition-colors"
                  >
                    <div className="col-span-4 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-[var(--ocean-ink-muted)] shrink-0">
                          {node.code}
                        </span>
                        <span className="text-[12.5px] font-semibold text-[var(--ocean-ink)] truncate">
                          {node.title}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[var(--ocean-ink-muted)]">
                        <span>{task ? TASK_STATUS_LABELS[task.status] : ''}</span>
                        <span>·</span>
                        <span dir="ltr" className="font-mono">
                          {node.computedStartDate} → {node.computedEndDate}
                        </span>
                        {node.isOverdue && (
                          <span className="text-rose-600 dark:text-rose-400 font-semibold">
                            ({toPersianDigits(node.overdueDays)} روز تأخیر)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="col-span-8 relative h-9 bg-[var(--ocean-surface-2)] rounded-xl border border-[var(--ocean-border-subtle)] overflow-hidden" dir="ltr">
                      {/* Float extension bar */}
                      {!node.isCritical && floatPct > 0.5 && (
                        <div
                          className="absolute top-2.5 h-3 rounded-r border border-dashed border-blue-400/70 bg-blue-100/40 dark:bg-blue-900/20"
                          style={{ left: `${leftPct + widthPct}%`, width: `${floatPct}%` }}
                          title={`شناوری کل: ${node.totalFloatDays} روز`}
                        />
                      )}
                      {/* Main task bar */}
                      <div
                        className={`absolute top-1.5 h-4 rounded-md shadow-xs flex items-center px-1.5 text-[10px] font-bold text-white truncate ${
                          node.isCritical
                            ? 'bg-rose-500'
                            : task?.status === 'done'
                              ? 'bg-emerald-500'
                              : 'bg-[#2563EB]'
                        }`}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        title={`${node.title} | ES:${node.earlyStartDay} EF:${node.earlyFinishDay} Float:${node.totalFloatDays}d`}
                      >
                        {node.isCritical ? 'CPM' : `${node.durationDays}d`}
                      </div>
                      {/* Baseline overlay bar */}
                      {bsl && (
                        <div
                          className="absolute bottom-1 h-1.5 rounded-full bg-slate-500/75 dark:bg-slate-400/75"
                          style={{ left: `${bslLeftPct}%`, width: `${bslWidthPct}%` }}
                          title={`خط مبنا: ${bsl.start} تا ${bsl.end}`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Milestone Diamonds */}
              {milestones.map((ms) => {
                const offset = Math.max(0, diffDays(schedule.anchorDate, ms.targetDate));
                const leftPct = Math.min(97, Math.max(1, (offset / totalSpanDays) * 100));
                return (
                  <div
                    key={ms.id}
                    className="grid grid-cols-12 items-center gap-3 py-1 px-2"
                  >
                    <div className="col-span-4 flex items-center gap-1.5 text-[12px] text-amber-700 dark:text-amber-300 font-semibold truncate">
                      <Diamond className="w-3.5 h-3.5 fill-amber-400 shrink-0" />
                      <span className="truncate">{ms.title}</span>
                    </div>
                    <div className="col-span-8 relative h-6 bg-amber-50/40 dark:bg-amber-950/20 rounded-lg border border-amber-200/50 dark:border-amber-800/30" dir="ltr">
                      <div
                        className="absolute top-1 -translate-x-1/2 flex items-center gap-1"
                        style={{ left: `${leftPct}%` }}
                      >
                        <Diamond className="w-3.5 h-3.5 text-amber-600 fill-amber-400" />
                        <span className="text-[10px] font-mono text-amber-800 dark:text-amber-200 whitespace-nowrap">
                          {ms.targetDate}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </OceanPanel>

      {/* CPM Analytical Table + Dependency Builder */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <OceanPanel
          className="xl:col-span-2"
          title="جدول محاسبات مسیر بحرانی (ES / EF / LS / LF / Float)"
          subtitle="تمامی مقادیر بر اساس گراف وابستگی‌های FS/SS/FF/SF و قیود زمانی محاسبه می‌شوند."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="border-b border-[var(--ocean-border-subtle)] text-[var(--ocean-ink-muted)] text-right">
                  <th className="py-2 px-2">کد و وظیفه</th>
                  <th className="py-2 px-2">مدت</th>
                  <th className="py-2 px-2">ES / EF</th>
                  <th className="py-2 px-2">LS / LF</th>
                  <th className="py-2 px-2">شناوری (Float)</th>
                  <th className="py-2 px-2">وضعیت مسیر</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
                {schedule.nodes.map((n) => (
                  <tr key={n.taskId}>
                    <td className="py-2 px-2 font-medium text-[var(--ocean-ink)]">
                      <span className="font-mono text-[11px] text-[var(--ocean-ink-muted)] ml-1.5">
                        {n.code}
                      </span>
                      {n.title}
                    </td>
                    <td className="py-2 px-2 tabular-nums">{toPersianDigits(n.durationDays)} روز</td>
                    <td className="py-2 px-2 font-mono" dir="ltr">
                      {n.earlyStartDay} → {n.earlyFinishDay}
                    </td>
                    <td className="py-2 px-2 font-mono" dir="ltr">
                      {n.lateStartDay} → {n.lateFinishDay}
                    </td>
                    <td className="py-2 px-2 tabular-nums font-semibold">
                      {toPersianDigits(n.totalFloatDays)} روز
                    </td>
                    <td className="py-2 px-2">
                      <div className="flex flex-wrap gap-1">
                        {n.isCritical ? (
                          <OceanStatusBadge tone="danger" label="مسیر بحرانی" />
                        ) : (
                          <OceanStatusBadge tone="info" label="دارای شناوری" />
                        )}
                        {n.hasConstraintConflict && (
                          <OceanStatusBadge tone="warning" label="تضاد قید زمانی" />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </OceanPanel>

        {/* Dependency Manager with Cycle Prevention */}
        <OceanPanel
          title="وابستگی‌های زمان‌بندی (ضد حلقه)"
          subtitle="ایجاد ارتباط FS/SS/FF/SF با بررسی خودکار جلوگیری از چرخه."
        >
          <div className="space-y-3">
            {canEdit && tasks.length >= 2 && (
              <div className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-2.5">
                <OceanField label="وظیفه پیش‌نیاز (Predecessor)">
                  <OceanSelect value={predId} onChange={(e) => setPredId(e.target.value)}>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} — {t.title}
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
                <OceanField label="وظیفه پس‌نیاز (Successor)">
                  <OceanSelect value={succId} onChange={(e) => setSuccId(e.target.value)}>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} — {t.title}
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
                <div className="grid grid-cols-2 gap-2">
                  <OceanField label="نوع وابستگی">
                    <OceanSelect
                      value={depType}
                      onChange={(e) => setDepType(e.target.value as PmDependencyType)}
                    >
                      {(Object.keys(DEPENDENCY_TYPE_LABELS) as PmDependencyType[]).map((k) => (
                        <option key={k} value={k}>
                          {DEPENDENCY_TYPE_LABELS[k]}
                        </option>
                      ))}
                    </OceanSelect>
                  </OceanField>
                  <OceanField label="تأخیر/Lag (روز)">
                    <OceanInput
                      type="number"
                      value={lagDays}
                      onChange={(e) => setLagDays(e.target.value)}
                    />
                  </OceanField>
                </div>
                {depError && (
                  <p className="text-[12px] text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{depError}</span>
                  </p>
                )}
                <OceanButton
                  size="sm"
                  variant="primary"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={handleCreateDep}
                  className="w-full"
                >
                  افزودن وابستگی زمان‌بندی
                </OceanButton>
              </div>
            )}

            <div className="space-y-2">
              {dependencies.length === 0 ? (
                <p className="text-[12px] text-[var(--ocean-ink-muted)] text-center py-4">
                  هنوز وابستگی بین وظایف ثبت نشده است.
                </p>
              ) : (
                dependencies.map((d) => {
                  const pred = taskById.get(d.predecessorTaskId);
                  const succ = taskById.get(d.successorTaskId);
                  return (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface)] text-[12px]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-semibold text-[var(--ocean-ink)]">
                          <Link2 className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                          <span className="truncate">{pred?.code ?? d.predecessorTaskId}</span>
                          <GitMerge className="w-3 h-3 text-[var(--ocean-ink-muted)]" />
                          <span className="truncate">{succ?.code ?? d.successorTaskId}</span>
                        </div>
                        <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
                          {DEPENDENCY_TYPE_LABELS[d.dependencyType]}
                          {d.lagDays !== 0 ? ` · Lag: ${toPersianDigits(d.lagDays)} روز` : ''}
                        </p>
                      </div>
                      {canEdit && (
                        <OceanButton
                          size="xs"
                          variant="ghost"
                          icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                          onClick={() => onRemoveDependency(d.id)}
                          aria-label="حذف وابستگی"
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </OceanPanel>
      </div>
    </div>
  );
};
