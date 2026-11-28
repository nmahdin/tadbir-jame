import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  FastForward,
  FileClock,
  GitBranch,
  Layers,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import {
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { useWorkflows } from '../useWorkflows';
import {
  ACTION_KEY_LABELS,
  APPROVAL_DECISION_LABELS,
  APPROVAL_MODE_LABELS,
  WORKFLOW_EVENT_TYPE_LABELS,
  WORKFLOW_INSTANCE_STATUS_LABELS,
  WORKFLOW_STEP_TYPE_LABELS,
  WORKFLOW_TASK_STATUS_LABELS,
  type ApprovalDecisionChoice,
} from '../types';

export const WorkflowInstanceDetailPage: React.FC = () => {
  const { instanceId } = useParams<{ instanceId: string }>();
  const wf = useWorkflows();

  const [actingUserId, setActingUserId] = useState(wf.currentUser.id);
  const [decisionComments, setDecisionComments] = useState<Record<string, string>>({});

  const instance = useMemo(
    () => wf.instances.find((i) => i.id === instanceId),
    [wf.instances, instanceId]
  );

  const version = useMemo(
    () =>
      instance ? wf.versions.find((v) => v.id === instance.workflowVersionId) : undefined,
    [wf.versions, instance]
  );

  const instTokens = useMemo(
    () => (instance ? wf.tokens.filter((t) => t.workflowInstanceId === instance.id) : []),
    [wf.tokens, instance]
  );

  const instTasks = useMemo(
    () => (instance ? wf.tasks.filter((t) => t.workflowInstanceId === instance.id) : []),
    [wf.tasks, instance]
  );

  const instApprovals = useMemo(
    () => (instance ? wf.approvals.filter((a) => a.workflowInstanceId === instance.id) : []),
    [wf.approvals, instance]
  );

  const instTimers = useMemo(
    () => (instance ? wf.timers.filter((t) => t.workflowInstanceId === instance.id) : []),
    [wf.timers, instance]
  );

  const instActions = useMemo(
    () =>
      instance
        ? wf.actionExecutions.filter((e) => e.workflowInstanceId === instance.id)
        : [],
    [wf.actionExecutions, instance]
  );

  const instEvents = useMemo(
    () => (instance ? wf.events.filter((e) => e.workflowInstanceId === instance.id) : []),
    [wf.events, instance]
  );

  const actingUser = useMemo(
    () =>
      wf.actorDirectory.workspaceUsers.find((u) => u.userId === actingUserId) ?? {
        userId: wf.currentUser.id,
        fullName: wf.currentUser.fullName,
      },
    [actingUserId, wf.actorDirectory.workspaceUsers, wf.currentUser]
  );

  if (!instance || !version) {
    return (
      <div className="space-y-4">
        <PageHeader
          eyebrow="پرونده اجرای گردش کار"
          title="اجرای مورد نظر یافت نشد"
          backTo="/workflows"
          backLabel="بازگشت به مرکز گردش کار"
        />
        <OceanPanel className="p-8 text-center">
          <p className="text-[13.5px] text-[var(--ocean-ink-secondary)]">
            این اجرا متعلق به فضای کاری فعلی نیست یا شناسه آن معتبر نمی‌باشد.
          </p>
        </OceanPanel>
      </div>
    );
  }

  const snapshot = version.configurationSnapshot;
  const activeStepIds = new Set(
    instTokens.filter((t) => t.status === 'active' || t.status === 'waiting').map((t) => t.currentStepId)
  );

  const handleTaskAction = (taskId: string, decision: ApprovalDecisionChoice) => {
    wf.submitTaskDecision({
      taskId,
      decision,
      comment: decisionComments[taskId] ?? '',
      actorOverrideUserId: actingUser.userId,
      actorOverrideName: actingUser.fullName,
    });
    setDecisionComments((prev) => ({ ...prev, [taskId]: '' }));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`بازرسی ۳۶۰ درجه اجرا · نسخه منجمد v${toPersianDigits(instance.versionNumber)}`}
        title={instance.workflowNameSnapshot}
        subtitle={`${instance.sourceEntityLabel || 'اجرای مستقل'} · آغازگر: ${instance.startedByName}`}
        backTo="/workflows"
        backLabel="بازگشت به مرکز گردش کار"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OceanStatusBadge
              tone={
                instance.status === 'completed'
                  ? 'success'
                  : instance.status === 'failed' || instance.status === 'rejected'
                    ? 'danger'
                    : instance.status === 'suspended'
                      ? 'warning'
                      : 'info'
              }
              label={WORKFLOW_INSTANCE_STATUS_LABELS[instance.status]}
            />
            {(instance.status === 'waiting' || instance.status === 'running') && (
              <Button
                size="sm"
                variant="secondary"
                icon={<PauseCircle className="w-3.5 h-3.5" />}
                onClick={() => wf.controlInstanceLifecycle(instance.id, 'suspend')}
              >
                تعلیق
              </Button>
            )}
            {instance.status === 'suspended' && (
              <Button
                size="sm"
                variant="primary"
                icon={<PlayCircle className="w-3.5 h-3.5" />}
                onClick={() => wf.controlInstanceLifecycle(instance.id, 'resume')}
              >
                ازسرگیری
              </Button>
            )}
            {(instance.status === 'waiting' ||
              instance.status === 'running' ||
              instance.status === 'suspended') && (
              <Button
                size="sm"
                variant="danger"
                icon={<Ban className="w-3.5 h-3.5" />}
                onClick={() => wf.controlInstanceLifecycle(instance.id, 'cancel')}
              >
                لغو فرآیند
              </Button>
            )}
          </div>
        }
      />

      {instance.failureReason && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 p-4 text-[12.5px] text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4.5 h-4.5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">اجرای فرآیند با خطای کسب‌وکار یا فنی متوقف شد:</p>
            <p className="mt-0.5">{instance.failureReason}</p>
          </div>
        </div>
      )}

      {/* Visual Step Execution Map on Frozen Version Snapshot */}
      <OceanPanel className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[var(--ocean-ink)]">
            <GitBranch className="w-4 h-4 text-[#2563EB]" />
            <h2 className="text-[14px] font-bold">
              نقشه اجرای گام‌ها روی اسنپ‌شات تغییرناپذیر نسخه v{toPersianDigits(instance.versionNumber)}
            </h2>
          </div>
          <Link
            to={`/workflows/${instance.workflowDefinitionId}/edit`}
            className="text-[12px] text-[#2563EB] hover:underline font-medium"
          >
            مشاهده تعریف و نسخه‌ها
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3 rounded-2xl bg-[var(--ocean-surface-muted)]/60 border border-[var(--ocean-border-subtle)]">
          {snapshot.steps.map((st, idx) => {
            const isActive = activeStepIds.has(st.id);
            const execCount = instance.stepExecutionCounts[st.id] ?? 0;
            const done = execCount > 0 && !isActive;
            const outgoingLabels = snapshot.transitions
              .filter((t) => t.sourceStepId === st.id)
              .map((t) => t.label);

            return (
              <div
                key={st.id}
                className={`px-3.5 py-2.5 rounded-xl border transition-colors flex flex-col justify-between gap-1 ${
                  isActive
                    ? 'bg-[#EFF6FF] dark:bg-blue-500/20 border-[#2563EB] shadow-xs'
                    : done
                      ? 'bg-emerald-50/80 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/35'
                      : 'bg-[var(--ocean-surface)] border-[var(--ocean-border-subtle)] opacity-80'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--ocean-ink-muted)]">
                  <span>
                    #{toPersianDigits(idx + 1)} · {WORKFLOW_STEP_TYPE_LABELS[st.stepType]}
                  </span>
                  {isActive ? (
                    <span className="text-[#1D4ED8] dark:text-blue-300 font-bold">● فعال</span>
                  ) : done ? (
                    <span className="text-emerald-700 dark:text-emerald-300 font-bold">✓ عبور</span>
                  ) : (
                    <span>در صف</span>
                  )}
                </div>
                <p className="text-[12.5px] font-bold text-[var(--ocean-ink)] truncate">{st.name}</p>
                {outgoingLabels.length > 0 && (
                  <p className="text-[10.5px] text-[var(--ocean-ink-muted)] truncate flex items-center gap-1">
                    <ArrowLeft className="w-3 h-3 shrink-0 text-[#2563EB]/70" />
                    <span>{outgoingLabels.join(' · ')}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Active Branch Tokens */}
        <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
          <span className="text-[var(--ocean-ink-muted)] font-medium">توکن‌های شاخه اجرا:</span>
          {instTokens.map((tk) => {
            const st = snapshot.steps.find((s) => s.id === tk.currentStepId);
            return (
              <span
                key={tk.id}
                className="px-2.5 py-0.5 rounded-lg bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)] text-[var(--ocean-ink)]"
              >
                شاخه <span dir="ltr" className="font-mono text-[#2563EB]">{tk.branchKey}</span>:{' '}
                {st?.name ?? tk.currentStepId} ({tk.status})
              </span>
            );
          })}
        </div>
      </OceanPanel>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 8 Cols: Human Tasks, Approvals, Action Executions, Audit */}
        <div className="xl:col-span-8 space-y-5">
          {/* Tasks & Inline Approval Decisions */}
          <OceanPanel className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#2563EB]" />
                <span>وظایف انسانی و تصمیمات تأیید ({toPersianDigits(instTasks.length)})</span>
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-[11.5px] text-[var(--ocean-ink-muted)]">اقدام در نقش:</span>
                <CustomSelect
                  value={actingUserId}
                  onChange={setActingUserId}
                  size="sm"
                  className="w-[175px]"
                  options={wf.actorDirectory.workspaceUsers.map((u) => ({
                    value: u.userId,
                    label: u.fullName,
                  }))}
                />
              </div>
            </div>

            {instTasks.length === 0 ? (
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">
                هنوز وظیفه انسانی برای این اجرا ایجاد نشده است.
              </p>
            ) : (
              <div className="space-y-3">
                {instTasks.map((tk) => {
                  const isOpen =
                    tk.status === 'available' || tk.status === 'claimed' || tk.status === 'in_progress';
                  const tkDecisions = instApprovals.filter((a) => a.workflowTaskId === tk.id);
                  const tkAssigns = wf.assignments.filter((a) => a.workflowTaskId === tk.id);

                  return (
                    <div
                      key={tk.id}
                      className="rounded-2xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]/45 p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{tk.title}</p>
                          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                            مسئول فعلی: <strong>{tk.assigneeName}</strong>
                            {tk.approvalMode ? ` · ${APPROVAL_MODE_LABELS[tk.approvalMode]}` : ''}
                            {tk.escalatedCount > 0
                              ? ` · ارجاع تصاعدی (${toPersianDigits(tk.escalatedCount)})`
                              : ''}
                          </p>
                        </div>
                        <OceanStatusBadge
                          tone={tk.status === 'completed' ? 'success' : 'info'}
                          label={WORKFLOW_TASK_STATUS_LABELS[tk.status]}
                        />
                      </div>

                      {isOpen && (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
                          <OceanInput
                            value={decisionComments[tk.id] ?? ''}
                            onChange={(e) =>
                              setDecisionComments((prev) => ({ ...prev, [tk.id]: e.target.value }))
                            }
                            placeholder="یادداشت تصمیم تأیید یا رد..."
                            className="h-9 text-[12px] flex-1"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="primary"
                              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              onClick={() => handleTaskAction(tk.id, 'approve')}
                            >
                              تأیید
                            </Button>
                            {tk.stepType === 'approval' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                                  onClick={() => handleTaskAction(tk.id, 'request_changes')}
                                >
                                  اصلاح
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  icon={<XCircle className="w-3.5 h-3.5" />}
                                  onClick={() => handleTaskAction(tk.id, 'reject')}
                                >
                                  رد
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      {(tkDecisions.length > 0 || tkAssigns.length > 0) && (
                        <div className="space-y-1.5 pt-2 border-t border-[var(--ocean-border-subtle)] text-[11.5px]">
                          {tkDecisions.map((d) => (
                            <p key={d.id} className="text-[var(--ocean-ink-secondary)]">
                              • تصمیم <strong>{d.approverName}</strong>:{' '}
                              <span className="font-bold text-[#1D4ED8] dark:text-blue-300">
                                {APPROVAL_DECISION_LABELS[d.decision]}
                              </span>
                              {d.comment ? ` — «${d.comment}»` : ''}
                            </p>
                          ))}
                          {tkAssigns.map((asg) => (
                            <p key={asg.id} className="text-[var(--ocean-ink-muted)]">
                              • ارجاع به {asg.assigneeName} ({asg.reason})
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </OceanPanel>

          {/* Controlled Automated Actions Log */}
          <OceanPanel className="space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-600" />
              <span>گزارش عملیات‌های خودکار کنترل‌شده ({toPersianDigits(instActions.length)})</span>
            </h3>
            {instActions.length === 0 ? (
              <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                هنوز عملیات خودکاری در این اجرا فراخوانی نشده است.
              </p>
            ) : (
              <div className="space-y-2">
                {instActions.map((ex) => (
                  <div
                    key={ex.id}
                    className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]/45 p-3 flex items-start justify-between gap-3 text-[12px]"
                  >
                    <div>
                      <p className="font-bold text-[var(--ocean-ink)]">
                        {ACTION_KEY_LABELS[ex.actionKey]}
                      </p>
                      <p className="text-[var(--ocean-ink-secondary)] mt-0.5">{ex.resultSummary}</p>
                      {ex.errorMessage && (
                        <p className="text-[#E11D48] mt-0.5">خطا: {ex.errorMessage}</p>
                      )}
                    </div>
                    <OceanStatusBadge
                      tone={ex.status === 'succeeded' ? 'success' : 'danger'}
                      label={ex.status === 'succeeded' ? 'موفق' : 'ناموفق'}
                    />
                  </div>
                ))}
              </div>
            )}
          </OceanPanel>

          {/* Audit Timeline */}
          <OceanPanel className="space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <FileClock className="w-4 h-4 text-[#2563EB]" />
              <span>تاریخچه رویدادهای این اجرا ({toPersianDigits(instEvents.length)})</span>
            </h3>
            <div className="space-y-2">
              {instEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]/40 px-3 py-2 flex items-center justify-between gap-2 text-[12px]"
                >
                  <div>
                    <span className="font-bold text-[#1D4ED8] dark:text-blue-300">
                      {WORKFLOW_EVENT_TYPE_LABELS[evt.eventType]}
                    </span>
                    <span className="mx-1.5 text-[var(--ocean-ink-muted)]">·</span>
                    <span className="text-[var(--ocean-ink-secondary)]">{evt.payloadSummary}</span>
                  </div>
                  <span className="text-[11px] text-[var(--ocean-ink-muted)] shrink-0" dir="ltr">
                    {evt.occurredAt.slice(0, 19).replace('T', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>

        {/* Right 4 Cols: Variables, Cross-Module Reference & Timers */}
        <div className="xl:col-span-4 space-y-5">
          <OceanPanel className="space-y-3">
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">متغیرهای ساختاری اجرا</h3>
            <div className="space-y-1.5 text-[12px]">
              {Object.entries(instance.currentVariables).length === 0 ? (
                <p className="text-[var(--ocean-ink-muted)]">متغیری ثبت نشده است.</p>
              ) : (
                Object.entries(instance.currentVariables).map(([k, v]) => (
                  <div
                    key={k}
                    className="flex items-center justify-between gap-2 py-1.5 border-b border-[var(--ocean-border-subtle)] last:border-b-0"
                  >
                    <span dir="ltr" className="font-mono text-[#2563EB] text-[11.5px]">
                      {k}
                    </span>
                    <span className="font-medium text-[var(--ocean-ink)] truncate max-w-[180px]">
                      {String(v ?? '—')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </OceanPanel>

          <OceanPanel className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>تایمرها و مهلت‌های SLA ({toPersianDigits(instTimers.length)})</span>
              </h3>
              <Button
                size="sm"
                variant="subtle"
                icon={<FastForward className="w-3.5 h-3.5" />}
                onClick={() => wf.advanceDemoClockAndEvaluate(24)}
              >
                +۲۴ ساعت
              </Button>
            </div>
            {instTimers.length === 0 ? (
              <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                تایمری برای این اجرا ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2">
                {instTimers.map((tm) => (
                  <div
                    key={tm.id}
                    className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]/50 p-2.5 text-[11.5px] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--ocean-ink)]">
                        {tm.waitConditionSummary}
                      </span>
                      <OceanStatusBadge
                        tone={tm.status === 'pending' ? 'warning' : tm.status === 'fired' ? 'info' : 'neutral'}
                        label={
                          tm.status === 'pending'
                            ? 'در انتظار'
                            : tm.status === 'fired'
                              ? 'فعال‌شده'
                              : 'لغوشده'
                        }
                      />
                    </div>
                    <p className="text-[var(--ocean-ink-muted)]" dir="ltr">
                      Fire at: {tm.fireAtIso.slice(0, 16).replace('T', ' ')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </OceanPanel>

          <OceanPanel className="space-y-2 text-[12px]">
            <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">مرجع مبدأ و Idempotency</h3>
            <p className="text-[var(--ocean-ink-secondary)]">
              ماژول مبدأ: <strong>{instance.sourceModule ?? 'workflows'}</strong>
            </p>
            <p className="text-[var(--ocean-ink-secondary)]">
              شناسه رکورد مبدأ: <span dir="ltr" className="font-mono">{instance.sourceEntityId ?? '—'}</span>
            </p>
            <p className="text-[var(--ocean-ink-muted)] text-[11px] break-all" dir="ltr">
              Idempotency: {instance.idempotencyKey ?? 'manual-unbounded'}
            </p>
          </OceanPanel>
        </div>
      </div>
    </div>
  );
};
