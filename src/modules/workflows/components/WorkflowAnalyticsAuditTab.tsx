import React, { useMemo, useState } from 'react';
import { BarChart3, Clock, FileClock, ShieldAlert } from 'lucide-react';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { OceanPanel, OceanStatusBadge } from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import type { useWorkflows } from '../useWorkflows';
import { WORKFLOW_EVENT_TYPE_LABELS, type WorkflowEventType } from '../types';

type WorkflowsState = ReturnType<typeof useWorkflows>;

export const WorkflowAnalyticsAuditTab: React.FC<{ wf: WorkflowsState }> = ({ wf }) => {
  const [eventFilter, setEventFilter] = useState<'all' | WorkflowEventType>('all');

  const filteredEvents = useMemo(() => {
    if (eventFilter === 'all') return wf.events;
    return wf.events.filter((e) => e.eventType === eventFilter);
  }, [wf.events, eventFilter]);

  return (
    <div className="space-y-5">
      {/* Derived Monitoring Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <OceanPanel className="space-y-2">
          <div className="flex items-center gap-2 text-[var(--ocean-ink-muted)] text-[12px]">
            <Clock className="w-4 h-4 text-[#2563EB]" />
            <span>میانگین زمان تکمیل فرآیندها</span>
          </div>
          <p className="text-[22px] font-extrabold text-[var(--ocean-ink)] tabular-nums">
            {wf.metrics.avgCompletionHours !== null
              ? `${toPersianDigits(wf.metrics.avgCompletionHours)} ساعت`
              : 'N/A'}
          </p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            محاسبه‌شده صرفاً از اجراهای تکمیل‌شده ذخیره‌شده ({toPersianDigits(wf.metrics.completedInstances)} اجرا)
          </p>
        </OceanPanel>

        <OceanPanel className="space-y-2">
          <div className="flex items-center gap-2 text-[var(--ocean-ink-muted)] text-[12px]">
            <BarChart3 className="w-4 h-4 text-teal-600" />
            <span>میانگین زمان پاسخ تأییدیه‌ها</span>
          </div>
          <p className="text-[22px] font-extrabold text-[var(--ocean-ink)] tabular-nums">
            {wf.metrics.avgApprovalTurnaroundHours !== null
              ? `${toPersianDigits(wf.metrics.avgApprovalTurnaroundHours)} ساعت`
              : 'N/A'}
          </p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            از زمان ارجاع تا ثبت تصمیم صریح ({toPersianDigits(wf.approvals.length)} تصمیم ثبت‌شده)
          </p>
        </OceanPanel>

        <OceanPanel className="space-y-2">
          <div className="flex items-center gap-2 text-[var(--ocean-ink-muted)] text-[12px]">
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            <span>تعداد ردشدن، خطا و اتمام مهلت</span>
          </div>
          <p className="text-[22px] font-extrabold text-[var(--ocean-ink)] tabular-nums">
            {toPersianDigits(wf.metrics.rejectedInstances)} / {toPersianDigits(wf.metrics.failedInstances)} /{' '}
            {toPersianDigits(wf.metrics.timeoutCount)}
          </p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            ردشده · ناموفق · رویدادهای Timeout / Escalation
          </p>
        </OceanPanel>
      </div>

      {/* Action Inbox Sync Contract */}
      <OceanPanel className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
              اقلام همگام‌شده با صندوق اقدامات مرکزی (Action Inbox Contract)
            </h3>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              هر وظیفه گردش کار یک مورد اقدام متصل ایجاد می‌کند و پس از تکمیل به‌صورت خودکار بسته می‌شود (بدون ارسال ایمیل/پیامک خارجی).
            </p>
          </div>
          <OceanStatusBadge
            tone="info"
            label={`${toPersianDigits(wf.actionInboxItems.filter((i) => i.status === 'open').length)} باز`}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {wf.actionInboxItems.slice(0, 6).map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]/50 p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold text-[var(--ocean-ink)] truncate">
                  {item.title}
                </p>
                <p className="text-[11px] text-[var(--ocean-ink-muted)] truncate">{item.detail}</p>
              </div>
              <OceanStatusBadge
                tone={item.status === 'open' ? 'warning' : item.status === 'resolved' ? 'success' : 'neutral'}
                label={item.status === 'open' ? 'باز' : item.status === 'resolved' ? 'تکمیل‌شده' : 'لغوشده'}
              />
            </div>
          ))}
        </div>
      </OceanPanel>

      {/* Immutable Audit Trail */}
      <OceanPanel className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <FileClock className="w-4.5 h-4.5 text-[#2563EB]" />
              <span>گزارش ممیزی و تاریخچه تغییرناپذیر ({toPersianDigits(filteredEvents.length)})</span>
            </h3>
            <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
              تمامی رویدادهای نسخه، اجرا، تأیید، عملیات خودکار و ارجاع تصاعدی بدون ذخیره داده‌های حساس ثبت می‌شوند.
            </p>
          </div>

          <CustomSelect
            value={eventFilter}
            onChange={(v) => setEventFilter(v as 'all' | WorkflowEventType)}
            ariaLabel="فیلتر نوع رویداد ممیزی"
            size="sm"
            className="w-[215px]"
            options={[
              { value: 'all', label: 'همه رویدادهای ممیزی' },
              { value: 'version_published', label: WORKFLOW_EVENT_TYPE_LABELS.version_published },
              { value: 'instance_started', label: WORKFLOW_EVENT_TYPE_LABELS.instance_started },
              { value: 'approval_recorded', label: WORKFLOW_EVENT_TYPE_LABELS.approval_recorded },
              { value: 'action_executed', label: WORKFLOW_EVENT_TYPE_LABELS.action_executed },
              { value: 'action_failed', label: WORKFLOW_EVENT_TYPE_LABELS.action_failed },
              { value: 'timeout_triggered', label: WORKFLOW_EVENT_TYPE_LABELS.timeout_triggered },
              { value: 'escalation_performed', label: WORKFLOW_EVENT_TYPE_LABELS.escalation_performed },
              { value: 'instance_completed', label: WORKFLOW_EVENT_TYPE_LABELS.instance_completed },
            ]}
          />
        </div>

        <div className="space-y-2 max-h-[420px] overflow-y-auto pl-1">
          {filteredEvents.map((evt) => (
            <div
              key={evt.id}
              className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]/40 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px]"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#1D4ED8] dark:text-blue-300">
                    {WORKFLOW_EVENT_TYPE_LABELS[evt.eventType]}
                  </span>
                  <span className="text-[var(--ocean-ink-muted)]">·</span>
                  <span className="text-[var(--ocean-ink)]">{evt.actorName}</span>
                </div>
                <p className="text-[var(--ocean-ink-secondary)] leading-relaxed">{evt.payloadSummary}</p>
              </div>
              <span className="text-[11px] text-[var(--ocean-ink-muted)] shrink-0" dir="ltr">
                {evt.occurredAt.slice(0, 19).replace('T', ' ')}
              </span>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};
