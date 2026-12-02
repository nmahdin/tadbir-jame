import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  MessageSquare,
  RotateCcw,
  UserCheck,
  UserMinus,
  XCircle,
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
  APPROVAL_DECISION_LABELS,
  APPROVAL_MODE_LABELS,
  WORKFLOW_TASK_STATUS_LABELS,
  type ApprovalDecisionChoice,
} from '../types';

type WorkflowsState = ReturnType<typeof useWorkflows>;

export const WorkflowTasksInboxTab: React.FC<{ wf: WorkflowsState }> = ({ wf }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'open' | 'mine' | 'overdue' | 'completed'>('open');
  const [actingUserId, setActingUserId] = useState<string>(wf.currentUser.id);
  const [commentByTask, setCommentByTask] = useState<Record<string, string>>({});
  const [reassignTargetByTask, setReassignTargetByTask] = useState<Record<string, string>>({});

  const actingUser = useMemo(() => {
    const found = wf.actorDirectory.workspaceUsers.find((u) => u.userId === actingUserId);
    return found ?? { userId: wf.currentUser.id, fullName: wf.currentUser.fullName };
  }, [actingUserId, wf.actorDirectory.workspaceUsers, wf.currentUser]);

  const nowMs = Date.parse(wf.demoClockIso);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wf.tasks.filter((t) => {
      const isOpen = t.status === 'available' || t.status === 'claimed' || t.status === 'in_progress';
      const isOverdue = isOpen && Boolean(t.dueAt && Date.parse(t.dueAt) < nowMs);
      let matchesScope = true;
      if (scopeFilter === 'open') matchesScope = isOpen;
      else if (scopeFilter === 'mine') {
        matchesScope = isOpen && (t.assigneeUserId === actingUser.userId || t.candidateUserIds.includes(actingUser.userId));
      } else if (scopeFilter === 'overdue') matchesScope = isOverdue;
      else matchesScope = !isOpen;
      if (!matchesScope) return false;
      if (!q) return true;
      return t.title.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q);
    });
  }, [wf.tasks, scopeFilter, actingUser.userId, nowMs, searchQuery]);

  const handleDecision = (taskId: string, decision: ApprovalDecisionChoice) => {
    wf.submitTaskDecision({
      taskId,
      decision,
      comment: commentByTask[taskId] ?? '',
      actorOverrideUserId: actingUser.userId,
      actorOverrideName: actingUser.fullName,
    });
    setCommentByTask((prev) => ({ ...prev, [taskId]: '' }));
  };

  return (
    <div className="space-y-5">
      <OceanPanel className="space-y-4">
        <div>
          <h2 className="text-[15px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <UserCheck className="w-4.5 h-4.5 text-[#2563EB]" />
            <span>کارتابل وظایف انسانی و تأییدیه‌ها ({toPersianDigits(filteredTasks.length)})</span>
          </h2>
          <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
            وظایف گردش کار مستقل از ماژول وظایف عمومی هستند و تصمیم تأیید فقط با اقدام صریح ثبت می‌شود (مشاهده هرگز به‌معنای تأیید نیست).
          </p>
        </div>

        <OceanFilterBar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="جستجو در عنوان یا شرح وظیفه تأیید..."
          activeFilterCount={scopeFilter !== 'open' ? 1 : 0}
          onResetFilters={() => setScopeFilter('open')}
          filterColumns={2}
        >
          <OceanField label="محدوده کارتابل">
            <CustomSelect
              value={scopeFilter}
              onChange={(val) => setScopeFilter(val as 'open' | 'mine' | 'overdue' | 'completed')}
              ariaLabel="فیلتر کارتابل"
              options={[
                { value: 'open', label: 'همه وظایف باز تیم' },
                { value: 'mine', label: 'ارجاع‌شده به من' },
                { value: 'overdue', label: 'دارای تأخیر در مهلت' },
                { value: 'completed', label: 'تکمیل / بسته‌شده' },
              ]}
            />
          </OceanField>
          <OceanField label="اقدام در نقش کاربر">
            <CustomSelect
              value={actingUserId}
              onChange={setActingUserId}
              ariaLabel="انتخاب کاربر اقدام‌کننده"
              options={wf.actorDirectory.workspaceUsers.map((u) => ({
                value: u.userId,
                label: u.fullName,
              }))}
            />
          </OceanField>
        </OceanFilterBar>

        {filteredTasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--ocean-border)] p-8 text-center">
            <p className="text-[13.5px] font-semibold text-[var(--ocean-ink)]">
              وظیفه‌ای در این نما وجود ندارد.
            </p>
            <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-1">
              می‌توانید از تب «اجراها و پایش زنده» یک گردش کار دستی یا مبتنی بر رویداد آغاز کنید.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredTasks.map((task) => {
              const inst = wf.instances.find((i) => i.id === task.workflowInstanceId);
              const taskApprovals = wf.approvals.filter((a) => a.workflowTaskId === task.id);
              const taskAssigns = wf.assignments.filter((a) => a.workflowTaskId === task.id);
              const isOpen =
                task.status === 'available' || task.status === 'claimed' || task.status === 'in_progress';
              const isOverdue = isOpen && Boolean(task.dueAt && Date.parse(task.dueAt) < nowMs);
              const reassignChoice = reassignTargetByTask[task.id] ?? '';

              return (
                <div
                  key={task.id}
                  className={`rounded-2xl border p-4 space-y-3.5 transition-colors ${
                    isOverdue
                      ? 'border-rose-300/90 bg-rose-50/40 dark:border-rose-500/40 dark:bg-rose-950/15'
                      : 'border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]/45'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-bold text-[var(--ocean-ink)]">
                          {task.title}
                        </span>
                        <OceanStatusBadge
                          tone={
                            task.status === 'completed'
                              ? 'success'
                              : task.status === 'expired' || isOverdue
                                ? 'danger'
                                : 'info'
                          }
                          label={isOverdue ? 'تأخیر در مهلت' : WORKFLOW_TASK_STATUS_LABELS[task.status]}
                        />
                        {task.approvalMode && (
                          <span className="text-[11px] px-2 py-0.5 rounded-lg bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300 font-medium">
                            {APPROVAL_MODE_LABELS[task.approvalMode]}
                            {task.approvalMode === 'sequential' && task.sequentialApproverIds
                              ? ` (مرحله ${toPersianDigits((task.sequentialIndex ?? 0) + 1)} از ${toPersianDigits(
                                  task.sequentialApproverIds.length
                                )})`
                              : ''}
                          </span>
                        )}
                        {task.escalatedCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 font-medium">
                            <AlertTriangle className="w-3 h-3" />
                            ارجاع تصاعدی ({toPersianDigits(task.escalatedCount)})
                          </span>
                        )}
                      </div>

                      <p className="text-[12px] text-[var(--ocean-ink-secondary)]">
                        {task.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[var(--ocean-ink-muted)] pt-0.5">
                        <span>مسئول فعلی: <strong className="text-[var(--ocean-ink)]">{task.assigneeName}</strong></span>
                        <span>·</span>
                        <span>
                          دور بررسی: <strong className="text-[var(--ocean-ink)]">{toPersianDigits(task.approvalRound)}</strong>
                        </span>
                        {task.dueAt && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              مهلت: <span dir="ltr">{task.dueAt.slice(0, 16).replace('T', ' ')}</span>
                            </span>
                          </>
                        )}
                        {inst && (
                          <>
                            <span>·</span>
                            <Link
                              to={`/workflows/instances/${inst.id}`}
                              className="text-[#2563EB] hover:underline inline-flex items-center gap-1 font-medium"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>پرونده اجرا (v{toPersianDigits(inst.versionNumber)})</span>
                            </Link>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Claim / Release / Reassign Controls */}
                    {isOpen && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {task.status === 'available' ? (
                          <Button
                            size="sm"
                            variant="subtle"
                            icon={<UserCheck className="w-3.5 h-3.5" />}
                            onClick={() => wf.claimOrReleaseTask(task.id, 'claim')}
                          >
                            پذیرش وظیفه
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={<UserMinus className="w-3.5 h-3.5" />}
                            onClick={() => wf.claimOrReleaseTask(task.id, 'release')}
                          >
                            آزادسازی
                          </Button>
                        )}

                        <CustomSelect
                          value={reassignChoice}
                          onChange={(uid) => {
                            setReassignTargetByTask((prev) => ({ ...prev, [task.id]: uid }));
                            const u = wf.actorDirectory.workspaceUsers.find((x) => x.userId === uid);
                            if (u) {
                              wf.claimOrReleaseTask(task.id, 'claim', {
                                userId: u.userId,
                                fullName: u.fullName,
                              });
                            }
                          }}
                          placeholder="بازارجاع به..."
                          ariaLabel="بازارجاع وظیفه"
                          size="sm"
                          className="w-[155px]"
                          options={wf.actorDirectory.workspaceUsers.map((u) => ({
                            value: u.userId,
                            label: `بازارجاع: ${u.fullName}`,
                          }))}
                        />
                      </div>
                    )}
                  </div>

                  {/* Approval / Completion Action Row */}
                  {isOpen && (
                    <div className="pt-3 border-t border-[var(--ocean-border-subtle)] flex flex-col md:flex-row md:items-center gap-2.5">
                      <div className="flex-1 relative">
                        <MessageSquare className="w-3.5 h-3.5 text-[var(--ocean-ink-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <OceanInput
                          value={commentByTask[task.id] ?? ''}
                          onChange={(e) =>
                            setCommentByTask((prev) => ({ ...prev, [task.id]: e.target.value }))
                          }
                          placeholder="یادداشت تصمیم یا توضیحات تکمیل گام (اختیاری)..."
                          className="pr-8 h-9 text-[12.5px]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {task.stepType === 'approval' ? (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              onClick={() => handleDecision(task.id, 'approve')}
                            >
                              تأیید ({actingUser.fullName})
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<RotateCcw className="w-3.5 h-3.5" />}
                              onClick={() => handleDecision(task.id, 'request_changes')}
                            >
                              درخواست اصلاح
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              icon={<XCircle className="w-3.5 h-3.5" />}
                              onClick={() => handleDecision(task.id, 'reject')}
                            >
                              رد درخواست
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="primary"
                            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                            onClick={() => handleDecision(task.id, 'approve')}
                          >
                            تکمیل وظیفه
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Recorded Decisions & Assignment Trail */}
                  {(taskApprovals.length > 0 || taskAssigns.length > 1) && (
                    <div className="pt-2 border-t border-[var(--ocean-border-subtle)] flex flex-wrap gap-2 text-[11px] text-[var(--ocean-ink-muted)]">
                      {taskApprovals.map((app) => (
                        <span
                          key={app.id}
                          className="px-2 py-0.5 rounded-lg bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]"
                        >
                          {app.approverName}: <strong>{APPROVAL_DECISION_LABELS[app.decision]}</strong>
                          {app.comment ? ` («${app.comment}»)` : ''}
                        </span>
                      ))}
                      {taskAssigns.length > 1 && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-50/70 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300">
                          تاریخچه ارجاع: {toPersianDigits(taskAssigns.length)} رکورد حفظ‌شده
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </OceanPanel>
    </div>
  );
};
