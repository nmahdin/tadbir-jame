import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  DatabaseBackup,
  Headphones,
  Lock,
  Plus,
  Send,
  Shield,
  UserCheck,
  UserCog,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  evaluateSupportAgentActions,
  hasVerifiedPermission,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type {
  SecurityEventItem,
  SupportTicket,
  SystemMessage,
} from '../../core/types';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import {
  OceanBackendNotice,
  OceanDialog,
  OceanDrawer,
  OceanForbiddenState,
} from '../../shared/ocean-ui/OceanOverlays';
import { OceanColumn, OceanDataTable } from '../../shared/ocean-ui/OceanDataTable';

/* ==================== 1. Platform System Messages (SYS-MSG) ==================== */

export const PlatformMessagesPage: React.FC = () => {
  const { user, systemMessages, isBackendConnected, runBackendAction } = useTadbir();

  const canManage = hasVerifiedPermission(
    user.platformPermissions,
    'platform',
    'platform.messages.manage'
  );

  const [composeOpen, setComposeOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [severity, setSeverity] = useState<'info' | 'warning' | 'critical'>('info');
  const [requiresAck, setRequiresAck] = useState(true);

  if (!canManage) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به مدیریت پیام‌های سیستمی مجاز نیست"
          permissionKey="platform.messages.manage"
        />
      </PageSurface>
    );
  }

  const columns: OceanColumn<SystemMessage>[] = [
    {
      id: 'title',
      label: 'پیام سیستمی',
      render: (row) => (
        <div>
          <p dir="ltr" className="text-[11px] font-mono text-[var(--ocean-primary)] text-right">
            {row.code}
          </p>
          <p className="font-semibold text-[var(--ocean-ink)]">{row.title}</p>
        </div>
      ),
    },
    {
      id: 'status',
      label: 'وضعیت انتشار',
      groupValue: (row) => (row.status === 'published' ? 'منتشرشده' : 'پیش‌نویس'),
      render: (row) =>
        row.status === 'published' ? (
          <OceanStatusBadge tone="success" label="منتشرشده" />
        ) : (
          <OceanStatusBadge tone="warning" label="پیش‌نویس" />
        ),
    },
    {
      id: 'evidence',
      label: 'آمار خواندن در برابر تأیید رسمی (Ack)',
      render: (row) => (
        <div className="text-[12px] tabular-nums space-y-0.5">
          <p className="text-[var(--ocean-ink-secondary)]">
            خوانده‌شده: {toPersianDigits(row.readCount ?? 0)} از {toPersianDigits(row.targetRecipientCount ?? 0)}
          </p>
          {row.requiresAcknowledgment ? (
            <p className="text-[var(--ocean-primary)] font-medium">
              تأیید رسمی (Ack): {toPersianDigits(row.acknowledgedCount ?? 0)}
            </p>
          ) : (
            <p className="text-[var(--ocean-ink-muted)]">نیازمند تأیید رسمی نیست</p>
          )}
        </div>
      ),
    },
    {
      id: 'actions',
      label: 'اقدام',
      align: 'left',
      render: (row) =>
        row.status === 'draft' ? (
          <OceanButton
            variant="primary"
            size="sm"
            onClick={() =>
              runBackendAction({
                method: 'POST',
                endpoint: `/api/v1/platform/system-messages/${row.id}/publish`,
                operationLabelFa: `انتشار پیام سیستمی ${row.code}`,
              })
            }
          >
            انتشار رسمی
          </OceanButton>
        ) : (
          <span className="text-[12px] text-[var(--ocean-ink-muted)]">{row.publishedAtJalali}</span>
        ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · SYS-MSG"
        title="مدیریت پیام‌های رسمی سیستمی"
        subtitle="ارسال اطلاعیه‌های رسمی با تفکیک دقیق بین وضعیت «خوانده‌شده» و «تأیید رسمی دریافت (Explicit Acknowledgment)»."
        actions={
          <OceanButton
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setComposeOpen(true)}
          >
            ایجاد پیش‌نویس پیام جدید
          </OceanButton>
        }
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint="POST /api/v1/platform/system-messages" compact />
      )}

      <OceanDataTable tableId="platform-sys-messages" rows={systemMessages} columns={columns} />

      <OceanDialog
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="ایجاد پیش‌نویس پیام سیستمی (SYS-MSG)"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setComposeOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              disabled={!title.trim() || !body.trim()}
              onClick={async () => {
                await runBackendAction({
                  method: 'POST',
                  endpoint: '/api/v1/platform/system-messages',
                  body: {
                    title: title.trim(),
                    body: body.trim(),
                    severity,
                    requiresAcknowledgment: requiresAck,
                  },
                  operationLabelFa: 'ثبت پیش‌نویس پیام سیستمی',
                });
                setComposeOpen(false);
                setTitle('');
                setBody('');
              }}
            >
              ذخیره پیش‌نویس
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <OceanField label="عنوان پیام" htmlFor="sysmsg-title" required>
            <OceanInput id="sysmsg-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </OceanField>
          <OceanField label="سطح اهمیت" htmlFor="sysmsg-sev">
            <OceanSelect
              id="sysmsg-sev"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as 'info' | 'warning' | 'critical')}
              options={[
                { value: 'info', label: 'اطلاع‌رسانی عمومی' },
                { value: 'warning', label: 'هشدار عملیاتی' },
                { value: 'critical', label: 'حیاتی (الزام‌آور)' },
              ]}
            />
          </OceanField>
          <OceanField label="متن پیام" htmlFor="sysmsg-body" required>
            <OceanTextarea id="sysmsg-body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
          </OceanField>
          <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
            <input
              type="checkbox"
              checked={requiresAck}
              onChange={(e) => setRequiresAck(e.target.checked)}
              className="accent-[#2563EB]"
            />
            <span>الزام به ثبت تأیید رسمی مطالعه (Explicit Acknowledgment) توسط گیرندگان</span>
          </label>
        </div>
      </OceanDialog>
    </PageSurface>
  );
};

/* ==================== 2. Platform Support Queue (SUP) ==================== */

export const PlatformSupportPage: React.FC = () => {
  const { user, supportTickets, isBackendConnected, runBackendAction } = useTadbir();

  const canOperate = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.support.manage');

  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');
  const [staffNoteText, setStaffNoteText] = useState('');
  const [reassignAgentId, setReassignAgentId] = useState('agent-2');

  if (!canOperate) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به صف پشتیبانی پلتفرم مجاز نیست"
          permissionKey="platform.support.manage"
        />
      </PageSurface>
    );
  }

  const columns: OceanColumn<SupportTicket>[] = [
    {
      id: 'ticket',
      label: 'تیکت و موضوع',
      render: (row) => (
        <div>
          <p dir="ltr" className="text-[11px] font-mono text-[var(--ocean-primary)] text-right">
            {row.ticketNumber}
          </p>
          <p className="font-semibold text-[var(--ocean-ink)]">{row.subject}</p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            {row.requesterName} {row.organizationName ? `· ${row.organizationName}` : '· حساب شخصی'}
          </p>
        </div>
      ),
    },
    {
      id: 'assignee',
      label: 'کارشناس مسئول',
      groupValue: (row) => row.assignedAgentName ?? 'تخصیص‌نیافته',
      render: (row) =>
        row.assignedAgentName ? (
          <span className="text-[12.5px]">{row.assignedAgentName}</span>
        ) : (
          <OceanStatusBadge tone="warning" label="تخصیص‌نیافته" />
        ),
    },
    {
      id: 'priority',
      label: 'اولویت',
      groupValue: (row) => row.priority,
      render: (row) => (
        <OceanStatusBadge
          tone={row.priority === 'urgent' || row.priority === 'high' ? 'danger' : 'neutral'}
          label={row.priority === 'urgent' ? 'فوری' : row.priority === 'high' ? 'بالا' : 'عادی'}
        />
      ),
    },
    {
      id: 'status',
      label: 'وضعیت',
      groupValue: (row) => row.status,
      render: (row) => (
        <OceanStatusBadge
          tone={row.status === 'resolved' || row.status === 'closed' ? 'success' : 'info'}
          label={row.status}
        />
      ),
    },
  ];

  const agentActions = selectedTicket
    ? evaluateSupportAgentActions(selectedTicket, user.platformPermissions)
    : null;

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · SUP"
        title="صف عملیات پشتیبانی پلتفرم"
        subtitle="پذیرش تیکت‌های تخصیص‌نیافته، ارجاع مجدد توسط مدیر پشتیبانی، پاسخ به کاربر و ثبت یادداشت‌های داخلی مخصوص کارشناسان (Staff-Only Notes)."
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint="GET /api/v1/platform/support/tickets" compact />
      )}

      <OceanDataTable
        tableId="platform-support-queue"
        rows={supportTickets}
        columns={columns}
        searchPlaceholder="جستجوی شماره تیکت، موضوع یا درخواست‌کننده..."
        searchPredicate={(row, q) =>
          row.ticketNumber.toLowerCase().includes(q) ||
          row.subject.toLowerCase().includes(q) ||
          row.requesterName.toLowerCase().includes(q)
        }
        onRowClick={(row) => setSelectedTicket(row)}
      />

      <OceanDrawer
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket?.subject ?? ''}
        subtitle={
          selectedTicket
            ? `${selectedTicket.ticketNumber} · ${selectedTicket.requesterName} (${selectedTicket.requesterEmail})`
            : ''
        }
      >
        {selectedTicket && agentActions && (
          <div className="space-y-4">
            {/* Claim / Manager Reassign Controls */}
            <OceanPanel className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                <span className="text-[var(--ocean-ink-muted)]">کارشناس مسئول فعلی:</span>
                <strong>{selectedTicket.assignedAgentName ?? 'تخصیص‌نیافته'}</strong>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {agentActions.canClaimUnassigned && (
                  <OceanButton
                    variant="primary"
                    size="sm"
                    icon={<UserCheck className="w-3.5 h-3.5" />}
                    onClick={() =>
                      runBackendAction({
                        method: 'POST',
                        endpoint: `/api/v1/platform/support/tickets/${selectedTicket.id}/claim`,
                        operationLabelFa: `پذیرش تیکت ${selectedTicket.ticketNumber}`,
                      })
                    }
                  >
                    پذیرش تیکت (Claim)
                  </OceanButton>
                )}

                {agentActions.canManagerReassign && (
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <OceanSelect
                      aria-label="انتخاب کارشناس برای ارجاع مجدد"
                      value={reassignAgentId}
                      onChange={(e) => setReassignAgentId(e.target.value)}
                      className="h-8 text-[12px]"
                      options={[
                        { value: 'agent-1', label: 'رضا کریمی (پشتیبانی مالی)' },
                        { value: 'agent-2', label: 'مهسا جلالی (پشتیبانی فنی)' },
                      ]}
                    />
                    <OceanButton
                      variant="secondary"
                      size="sm"
                      icon={<UserCog className="w-3.5 h-3.5" />}
                      onClick={() =>
                        runBackendAction({
                          method: 'POST',
                          endpoint: `/api/v1/platform/support/tickets/${selectedTicket.id}/reassign`,
                          body: { agentId: reassignAgentId },
                          operationLabelFa: `ارجاع مجدد تیکت ${selectedTicket.ticketNumber}`,
                        })
                      }
                    >
                      ارجاع مجدد
                    </OceanButton>
                  </div>
                )}
              </div>
            </OceanPanel>

            {/* Full Thread including Staff-Only Internal Notes */}
            <div className="space-y-2.5">
              {selectedTicket.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-[14px] p-3 border text-[12.5px] ${
                    m.isStaffOnlyNote
                      ? 'bg-[#FDF5E7] dark:bg-amber-950/30 border-[#F2D9AE] dark:border-amber-800/60'
                      : 'bg-[var(--ocean-panel)] border-[var(--ocean-border)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ocean-ink-muted)] mb-1">
                    <span className="font-semibold text-[var(--ocean-ink)] flex items-center gap-1.5">
                      {m.isStaffOnlyNote && <Lock className="w-3 h-3 text-[#9A5809]" />}
                      {m.authorName}
                      {m.isStaffOnlyNote && ' (یادداشت داخلی کارشناسان — مخفی از کاربر)'}
                    </span>
                    <span>{m.createdAtJalali}</span>
                  </div>
                  <p className="text-[var(--ocean-ink-secondary)] leading-relaxed">{m.body}</p>
                </div>
              ))}
            </div>

            {/* Customer Reply vs Staff-Only Note */}
            <div className="space-y-3 pt-2 border-t border-[var(--ocean-border-subtle)]">
              <OceanField label="پاسخ رسمی به کاربر" htmlFor="agent-customer-reply">
                <OceanTextarea
                  id="agent-customer-reply"
                  rows={2}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="این متن برای کاربر درخواست‌کننده قابل مشاهده خواهد بود..."
                />
              </OceanField>
              <OceanButton
                variant="primary"
                size="sm"
                disabled={!replyText.trim() || !agentActions.canReplyCustomer}
                icon={<Send className="w-3.5 h-3.5" />}
                onClick={async () => {
                  await runBackendAction({
                    method: 'POST',
                    endpoint: `/api/v1/platform/support/tickets/${selectedTicket.id}/reply`,
                    body: { body: replyText.trim(), isStaffOnlyNote: false },
                    operationLabelFa: `ارسال پاسخ به کاربر در تیکت ${selectedTicket.ticketNumber}`,
                  });
                  setReplyText('');
                }}
              >
                ارسال پاسخ به کاربر
              </OceanButton>

              <OceanField label="یادداشت داخلی تیم پشتیبانی (Staff-Only)" htmlFor="agent-staff-note">
                <OceanTextarea
                  id="agent-staff-note"
                  rows={2}
                  value={staffNoteText}
                  onChange={(e) => setStaffNoteText(e.target.value)}
                  placeholder="یادداشت محرمانه داخلی (برای مشتری نمایش داده نمی‌شود)..."
                />
              </OceanField>
              <OceanButton
                variant="secondary"
                size="sm"
                disabled={!staffNoteText.trim() || !agentActions.canAddStaffNote}
                icon={<Lock className="w-3.5 h-3.5" />}
                onClick={async () => {
                  await runBackendAction({
                    method: 'POST',
                    endpoint: `/api/v1/platform/support/tickets/${selectedTicket.id}/notes`,
                    body: { body: staffNoteText.trim(), isStaffOnlyNote: true },
                    operationLabelFa: `ثبت یادداشت داخلی برای تیکت ${selectedTicket.ticketNumber}`,
                  });
                  setStaffNoteText('');
                }}
              >
                ثبت یادداشت داخلی
              </OceanButton>
            </div>
          </div>
        )}
      </OceanDrawer>
    </PageSurface>
  );
};

/* ==================== 3. Platform Security Administration ==================== */

export const PlatformSecurityPage: React.FC = () => {
  const { user, securityEvents, sessions, isBackendConnected, runBackendAction } = useTadbir();

  const canView = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.security.view');
  if (!canView) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به مرکز امنیت پلتفرم مجاز نیست"
          permissionKey="platform.security.view"
        />
      </PageSurface>
    );
  }

  const eventColumns: OceanColumn<SecurityEventItem>[] = [
    {
      id: 'type',
      label: 'رویداد امنیتی',
      groupValue: (row) => row.eventType,
      render: (row) => <span dir="ltr" className="font-mono text-[12px]">{row.eventType}</span>,
    },
    {
      id: 'actor',
      label: 'عامل / نشانی IP',
      render: (row) => (
        <div>
          <p dir="ltr" className="font-mono text-[12px] text-right">{row.actorEmail}</p>
          <p dir="ltr" className="font-mono text-[11px] text-[var(--ocean-ink-muted)] text-right">{row.ipAddress}</p>
        </div>
      ),
    },
    { id: 'scope', label: 'محدوده', render: (row) => <span className="text-[12.5px]">{row.scope}</span> },
    {
      id: 'outcome',
      label: 'نتیجه',
      render: (row) => (
        <OceanStatusBadge
          tone={row.outcome === 'allowed' ? 'success' : row.outcome === 'challenged' ? 'warning' : 'danger'}
          label={row.outcome === 'allowed' ? 'مجاز' : row.outcome === 'challenged' ? 'نیازمند تأیید مجدد' : 'مسدودشده'}
        />
      ),
    },
    { id: 'date', label: 'زمان', hideInSimple: true, render: (row) => <span className="text-[12px]">{row.createdAtJalali}</span> },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · امنیت"
        title="سیاست‌های MFA، احراز هویت مجدد (Step-Up) و رویدادهای امنیتی"
        subtitle="نظارت بر سیاست‌های احراز هویت دومرحله‌ای، نشست‌های فعال و گزارش رویدادهای امنیتی پلتفرم."
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint="GET /api/v1/platform/security/events" compact />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <OceanWidget className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[var(--ocean-primary)]" />
            <h2 className="text-[15px] font-bold text-[var(--ocean-ink)]">الزام MFA برای مدیران پلتفرم</h2>
          </div>
          <p className="text-[12.5px] text-[var(--ocean-ink-secondary)] leading-relaxed">
            اقدامات حساس مالی، تعلیق سازمان و بازیابی نسخه پشتیبان نیازمند احراز هویت مجدد (Step-Up Verification) توسط سرور بک‌اند هستند.
          </p>
          <OceanButton
            variant="secondary"
            size="sm"
            onClick={() =>
              runBackendAction({
                method: 'POST',
                endpoint: '/api/v1/platform/security/step-up/challenge',
                operationLabelFa: 'درخواست چالش احراز هویت مجدد (Step-Up)',
              })
            }
          >
            آزمون درخواست Step-Up به سرور
          </OceanButton>
        </OceanWidget>

        <OceanWidget className="space-y-2.5">
          <h2 className="text-[15px] font-bold text-[var(--ocean-ink)]">نشست‌های فعال ثبت‌شده</h2>
          <p className="text-[12.5px] text-[var(--ocean-ink-muted)] tabular-nums">
            {toPersianDigits(sessions.length)} نشست فعال در داده‌های مرجع فعلی.
          </p>
          <div className="space-y-1.5">
            {sessions.map((s) => (
              <OceanPanel key={s.id} className="py-2 px-3 flex items-center justify-between text-[12px]">
                <span>{s.device}</span>
                <span dir="ltr" className="font-mono text-[var(--ocean-ink-muted)]">{s.ipAddress}</span>
              </OceanPanel>
            ))}
          </div>
        </OceanWidget>
      </div>

      <OceanDataTable tableId="platform-security-events" rows={securityEvents} columns={eventColumns} />
    </PageSurface>
  );
};

/* ==================== 4. Platform Operations (Health, Incidents, Maintenance, Backups) ==================== */

export const PlatformOperationsPage: React.FC = () => {
  const {
    user,
    opsHealth,
    opsIncidents,
    opsMaintenance,
    opsBackups,
    isBackendConnected,
    runBackendAction,
  } = useTadbir();

  const canView = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.operations.view');
  if (!canView) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به پایش سلامت و عملیات سیستم مجاز نیست"
          permissionKey="platform.operations.view"
        />
      </PageSurface>
    );
  }

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · عملیات سیستم"
        title="سلامت سرویس‌ها، رخدادها، پنجره نگهداری و پشتیبان‌گیری"
        subtitle="تمام عملیات حساس بازیابی (Restore Preflight) و حالت نگهداری صرفاً تحت قرارداد صریح سرور بک‌اند اجرا می‌شوند."
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint="GET /api/v1/platform/operations/health" compact />
      )}

      {/* Service Health */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {opsHealth.map((svc) => (
          <OceanWidget key={svc.id} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[14px] text-[var(--ocean-ink)] flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[var(--ocean-primary)]" />
                {svc.name}
              </span>
              <OceanStatusBadge
                tone={svc.status === 'healthy' ? 'success' : svc.status === 'degraded' ? 'warning' : 'neutral'}
                label={svc.status === 'healthy' ? 'سالم' : svc.status === 'degraded' ? 'کاهش کارایی' : 'نامشخص'}
              />
            </div>
            <p className="text-[12px] text-[var(--ocean-ink-secondary)] leading-relaxed">{svc.detail}</p>
            <p className="text-[11px] text-[var(--ocean-ink-muted)]">آخرین بررسی: {svc.checkedAtJalali}</p>
          </OceanWidget>
        ))}
      </div>

      {/* Incidents & Maintenance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <OceanWidget className="space-y-3">
          <h2 className="text-[15px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[var(--ocean-primary)]" />
            رخدادها و هشدارهای عملیاتی
          </h2>
          <div className="space-y-2.5">
            {opsIncidents.map((inc) => (
              <OceanPanel key={inc.id} className="flex items-start justify-between gap-3">
                <div>
                  <p dir="ltr" className="font-mono text-[11px] text-[var(--ocean-ink-muted)] text-right">
                    {inc.code}
                  </p>
                  <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">{inc.title}</p>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">شروع: {inc.startedAtJalali}</p>
                </div>
                <OceanStatusBadge
                  tone={inc.status === 'resolved' ? 'success' : 'warning'}
                  label={inc.status === 'resolved' ? 'برطرف‌شده' : 'تحت پایش'}
                />
              </OceanPanel>
            ))}
          </div>
        </OceanWidget>

        <OceanWidget className="space-y-3">
          <h2 className="text-[15px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[var(--ocean-primary)]" />
            پنجره‌های نگهداری برنامه‌ریزی‌شده
          </h2>
          <div className="space-y-2.5">
            {opsMaintenance.map((m) => (
              <OceanPanel key={m.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">{m.title}</p>
                  <OceanStatusBadge tone="info" label={m.status === 'scheduled' ? 'زمان‌بندی‌شده' : 'تکمیل‌شده'} />
                </div>
                <p className="text-[12px] text-[var(--ocean-ink-muted)]">{m.scheduledWindowJalali}</p>
                <p className="text-[12px] text-[var(--ocean-ink-secondary)]">{m.impact}</p>
              </OceanPanel>
            ))}
          </div>
        </OceanWidget>
      </div>

      {/* Backups & Restore Preflight */}
      <OceanWidget className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <DatabaseBackup className="w-4 h-4 text-[var(--ocean-primary)]" />
            نسخه‌های پشتیبان و پیش‌بررسی بازیابی (Restore Preflight)
          </h2>
          <OceanButton
            variant="secondary"
            size="sm"
            onClick={() =>
              runBackendAction({
                method: 'POST',
                endpoint: '/api/v1/platform/operations/backups',
                operationLabelFa: 'درخواست ایجاد نسخه پشتیبان جدید به سرور',
              })
            }
          >
            درخواست پشتیبان‌گیری جدید
          </OceanButton>
        </div>

        <div className="space-y-2.5">
          {opsBackups.map((bk) => (
            <OceanPanel
              key={bk.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p dir="ltr" className="font-mono text-[12.5px] font-semibold text-[var(--ocean-ink)] text-right">
                  {bk.backupCode}
                </p>
                <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                  تاریخ: {bk.createdAtJalali} · حجم: {bk.sizeLabel}
                </p>
              </div>
              <div className="flex items-center flex-wrap gap-2">
                <OceanStatusBadge
                  tone={bk.verificationStatus === 'verified' ? 'success' : 'warning'}
                  label={bk.verificationStatus === 'verified' ? 'تأیید یکپارچگی شده' : 'در انتظار تأیید'}
                />
                <OceanButton
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    runBackendAction({
                      method: 'POST',
                      endpoint: `/api/v1/platform/operations/backups/${bk.id}/restore-preflight`,
                      operationLabelFa: `اجرای پیش‌بررسی بازیابی (Preflight) برای ${bk.backupCode}`,
                    })
                  }
                >
                  پیش‌بررسی بازیابی (Preflight)
                </OceanButton>
              </div>
            </OceanPanel>
          ))}
        </div>
      </OceanWidget>
    </PageSurface>
  );
};
