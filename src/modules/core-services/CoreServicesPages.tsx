import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CheckCheck,
  CheckCircle2,
  Headphones,
  Inbox,
  Plus,
  Send,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { useEngagement } from '../engagement/EngagementContext';
import { getSystemMessageReceiptState, toPersianDigits } from '../../core/logic/platformRules';
import type { CoreActionRequest, SupportTicket } from '../../core/types';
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
import { OceanBackendNotice, OceanDialog, OceanDrawer } from '../../shared/ocean-ui/OceanOverlays';
import { OceanColumn, OceanDataTable } from '../../shared/ocean-ui/OceanDataTable';

/* ==================== 1. Central Action Inbox (CORE-REQ) ==================== */

interface ConsolidatedActionRow extends CoreActionRequest {
  isLiveModuleItem?: boolean;
}

export const ActionInboxPage: React.FC = () => {
  const navigate = useNavigate();
  const { actionInbox, activeWorkspaceId, activeWorkspace, isBackendConnected, runBackendAction } = useTadbir();
  const { repo } = useEngagement();

  const consolidatedRows = useMemo<ConsolidatedActionRow[]>(() => {
    const liveItems: ConsolidatedActionRow[] = [];

    const wsOwnerScope = activeWorkspace?.ownerType ?? 'organization';
    const wsOwnerId = activeWorkspace?.ownerId ?? activeWorkspaceId;

    // 1. Open Workflow approval & task inbox items in active workspace
    (repo.workflowActionInboxItems ?? [])
      .filter((item) => item.workspaceId === activeWorkspaceId && item.status === 'open')
      .forEach((item) => {
        liveItems.push({
          id: `live-wf-${item.id}`,
          code: `WF-${item.id.slice(-5).toUpperCase()}`,
          title: item.title,
          summary: item.detail || 'اقدام گردش کار در انتظار بررسی',
          sourceModule: 'گردش کار (Workflows)',
          ownerScope: wsOwnerScope,
          ownerId: wsOwnerId,
          priority: 'high',
          status: 'pending',
          createdAtJalali: item.createdAt.slice(0, 10),
          targetRoute: `/workflows/instances/${item.workflowInstanceId}`,
          isLiveModuleItem: true,
        });
      });

    // 2. Pending Procurement Purchase Requests awaiting approval
    (repo.procPurchaseRequests ?? [])
      .filter((pr) => pr.workspaceId === activeWorkspaceId && pr.status === 'pending_approval')
      .forEach((pr) => {
        liveItems.push({
          id: `live-pr-${pr.id}`,
          code: pr.requestCode,
          title: `تأیید درخواست خرید: ${pr.title}`,
          summary: `درخواست‌کننده: ${pr.requesterName} · برآورد: ${toPersianDigits(pr.estimatedTotalToman.toLocaleString())} تومان`,
          sourceModule: 'تدارکات و خرید (Procurement)',
          ownerScope: wsOwnerScope,
          ownerId: wsOwnerId,
          priority: pr.estimatedTotalToman >= 50000000 ? 'high' : 'normal',
          status: 'pending',
          createdAtJalali: pr.createdAt.slice(0, 10),
          targetRoute: '/procurement',
          isLiveModuleItem: true,
        });
      });

    // 3. Pending HRM Leave Requests
    const empById = new Map((repo.hrmEmployees ?? []).map((e) => [e.id, `${e.firstName} ${e.lastName}`]));
    (repo.hrmLeaveRequests ?? [])
      .filter((lr) => lr.workspaceId === activeWorkspaceId && lr.status === 'submitted')
      .forEach((lr) => {
        const empName = empById.get(lr.employeeId) ?? lr.employeeId;
        liveItems.push({
          id: `live-hr-${lr.id}`,
          code: `HR-LV-${lr.id.slice(-4).toUpperCase()}`,
          title: `درخواست مرخصی ${empName}`,
          summary: `${lr.startDate} تا ${lr.endDate} (${toPersianDigits(lr.requestedWorkingDays)} روز کاری)`,
          sourceModule: 'منابع انسانی (HRM)',
          ownerScope: wsOwnerScope,
          ownerId: wsOwnerId,
          priority: 'normal',
          status: 'pending',
          createdAtJalali: lr.createdAt.slice(0, 10),
          targetRoute: '/hrm/leave',
          isLiveModuleItem: true,
        });
      });

    // 4. Open High/Critical Operational Records
    (repo.opsRecords ?? [])
      .filter(
        (rec) =>
          rec.workspaceId === activeWorkspaceId &&
          !rec.closedAt &&
          !rec.archivedAt &&
          (rec.priority === 'critical' || rec.priority === 'high')
      )
      .slice(0, 6)
      .forEach((rec) => {
        liveItems.push({
          id: `live-ops-${rec.id}`,
          code: rec.recordNumber,
          title: rec.title,
          summary: `پرونده عملیاتی با اولویت ${rec.priority === 'critical' ? 'بحرانی' : 'بالا'} · وضعیت: ${rec.status}`,
          sourceModule: 'سوابق عملیاتی (Records)',
          ownerScope: wsOwnerScope,
          ownerId: wsOwnerId,
          priority: 'high',
          status: 'pending',
          createdAtJalali: rec.createdAt.slice(0, 10),
          targetRoute: `/operational-records/${rec.id}`,
          isLiveModuleItem: true,
        });
      });

    // 5. Content items awaiting review/approval
    (repo.koContentItems ?? [])
      .filter(
        (item) =>
          item.workspaceId === activeWorkspaceId &&
          !item.archivedAt &&
          (item.editorialStatus === 'ready_for_review' || item.editorialStatus === 'in_review')
      )
      .slice(0, 4)
      .forEach((item) => {
        liveItems.push({
          id: `live-cnt-${item.id}`,
          code: item.contentCode,
          title: `بازبینی محتوا: ${item.title}`,
          summary: `مسئول محتوا: ${item.primaryOwnerName} · مرحله: ${item.editorialStatus === 'ready_for_review' ? 'آماده بازبینی' : 'در حال بازبینی'}`,
          sourceModule: 'عملیات محتوا (Content)',
          ownerScope: wsOwnerScope,
          ownerId: wsOwnerId,
          priority: item.priority === 'urgent' || item.priority === 'high' ? 'high' : 'normal',
          status: 'pending',
          createdAtJalali: item.createdAt.slice(0, 10),
          targetRoute: '/content/workflow',
          isLiveModuleItem: true,
        });
      });

    return [...liveItems, ...actionInbox];
  }, [
    repo.workflowActionInboxItems,
    repo.procPurchaseRequests,
    repo.hrmEmployees,
    repo.hrmLeaveRequests,
    repo.opsRecords,
    repo.koContentItems,
    activeWorkspaceId,
    actionInbox,
  ]);

  const liveCount = consolidatedRows.filter((r) => r.isLiveModuleItem).length;

  const columns: OceanColumn<ConsolidatedActionRow>[] = [
    {
      id: 'code',
      label: 'شناسه و عنوان اقدام',
      sortable: true,
      sortValue: (row) => row.title,
      render: (row) => (
        <div>
          <div className="flex items-center gap-2">
            <span dir="ltr" className="font-mono text-[11px] text-[var(--ocean-primary)]">
              {row.code}
            </span>
            <span className="font-semibold text-[var(--ocean-ink)]">{row.title}</span>
          </div>
          <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">{row.summary}</p>
        </div>
      ),
    },
    {
      id: 'source',
      label: 'منبع (ماژول / هسته)',
      groupValue: (row) => row.sourceModule,
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <span className="text-[12.5px]">{row.sourceModule}</span>
          {row.isLiveModuleItem && <OceanStatusBadge tone="info" label="زنده" />}
        </div>
      ),
    },
    {
      id: 'priority',
      label: 'اولویت',
      groupValue: (row) => (row.priority === 'high' ? 'فوری' : 'عادی'),
      render: (row) =>
        row.priority === 'high' ? (
          <OceanStatusBadge tone="danger" label="اولویت بالا" />
        ) : (
          <OceanStatusBadge tone="neutral" label="عادی" />
        ),
    },
    {
      id: 'status',
      label: 'وضعیت',
      groupValue: (row) => (row.status === 'pending' ? 'در انتظار اقدام' : 'انجام‌شده'),
      render: (row) =>
        row.status === 'pending' ? (
          <OceanStatusBadge tone="warning" label="در انتظار اقدام" />
        ) : (
          <OceanStatusBadge tone="success" label="رسیدگی‌شده" />
        ),
    },
    {
      id: 'actions',
      label: 'رسیدگی',
      align: 'left',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <OceanButton
            variant="secondary"
            size="sm"
            icon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => navigate(row.targetRoute)}
          >
            {row.isLiveModuleItem ? 'رسیدگی در ماژول' : 'مشاهده منبع'}
          </OceanButton>
          {!row.isLiveModuleItem && row.status === 'pending' && (
            <OceanButton
              variant="ghost"
              size="sm"
              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
              onClick={() =>
                runBackendAction({
                  method: 'POST',
                  endpoint: `/api/v1/core/action-inbox/${row.id}/resolve`,
                  operationLabelFa: `ثبت اتمام اقدام ${row.code}`,
                })
              }
            >
              تکمیل
            </OceanButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={`خدمات مشترک هسته · CORE-REQ · ${activeWorkspace?.name ?? 'فضای کاری فعال'}`}
        title="صندوق مرکزی اقدامات و درخواست‌ها"
        subtitle={`تجمیع بدون تکرار وضعیت: ${toPersianDigits(liveCount)} اقدام زنده از ماژول‌های فضای کاری فعال (گردش کار، تدارکات، منابع انسانی، محتوا و سوابق عملیاتی) همراه با درخواست‌های هسته.`}
      />
      {!isBackendConnected && (
        <OceanBackendNotice endpoint="GET /api/v1/core/action-inbox" compact />
      )}
      <OceanDataTable
        tableId="core-action-inbox"
        rows={consolidatedRows}
        columns={columns}
        searchPlaceholder="جستجو در اقدامات زنده و هسته..."
        searchPredicate={(row, q) =>
          row.title.toLowerCase().includes(q) ||
          row.summary.toLowerCase().includes(q) ||
          row.code.toLowerCase().includes(q) ||
          row.sourceModule.toLowerCase().includes(q)
        }
        emptyTitle="اقدام معلقی وجود ندارد"
        emptyDescription="همه درخواست‌های ارجاع‌شده به شما بررسی شده‌اند."
      />
    </PageSurface>
  );
};

/* ==================== 2. System Messages (SYS-MSG: Read vs Explicit Ack) ==================== */

export const SystemMessagesPage: React.FC = () => {
  const { systemMessages, isBackendConnected, runBackendAction } = useTadbir();
  const published = systemMessages.filter((m) => m.status === 'published');

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="خدمات مشترک هسته · SYS-MSG"
        title="پیام‌های رسمی سیستمی"
        subtitle="در تدبیر جامع، وضعیت «خوانده‌شده» از «تأیید رسمی دریافت (Acknowledgment)» کاملاً تفکیک شده است؛ برخی اطلاعیه‌های حیاتی نیازمند ثبت تأیید صریح کاربر هستند."
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint="GET /api/v1/core/system-messages" compact />
      )}

      <div className="space-y-4">
        {published.map((msg) => {
          const receipt = getSystemMessageReceiptState(msg);
          return (
            <OceanWidget key={msg.id} className="space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Bell className="w-4 h-4 text-[var(--ocean-primary)]" />
                    <span dir="ltr" className="font-mono text-[11px] text-[var(--ocean-ink-muted)]">
                      {msg.code}
                    </span>
                    <OceanStatusBadge
                      tone={
                        msg.severity === 'critical'
                          ? 'danger'
                          : msg.severity === 'warning'
                            ? 'warning'
                            : 'info'
                      }
                      label={
                        msg.severity === 'critical'
                          ? 'اطلاعیه حیاتی'
                          : msg.severity === 'warning'
                            ? 'هشدار عملیاتی'
                            : 'اطلاع‌رسانی'
                      }
                    />
                  </div>
                  <h2 className="text-[15.5px] font-bold text-[var(--ocean-ink)]">{msg.title}</h2>
                </div>

                <OceanStatusBadge
                  tone={
                    receipt.state === 'acknowledged'
                      ? 'success'
                      : receipt.state === 'read_only'
                        ? 'warning'
                        : 'neutral'
                  }
                  label={receipt.labelFa}
                />
              </div>

              <p className="text-[13px] text-[var(--ocean-ink-secondary)] leading-relaxed">{msg.body}</p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--ocean-border-subtle)] text-[12px] text-[var(--ocean-ink-muted)]">
                <div className="flex items-center flex-wrap gap-3">
                  <span>انتشار: {msg.publishedAtJalali}</span>
                  {msg.readAtJalali && <span>زمان خواندن: {msg.readAtJalali}</span>}
                  {msg.acknowledgedAtJalali && <span>تأیید رسمی: {msg.acknowledgedAtJalali}</span>}
                </div>

                <div className="flex items-center gap-2">
                  {!msg.readAtJalali && (
                    <OceanButton
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        runBackendAction({
                          method: 'POST',
                          endpoint: `/api/v1/core/system-messages/${msg.id}/read`,
                          operationLabelFa: `ثبت خوانده‌شدن پیام ${msg.code}`,
                        })
                      }
                    >
                      علامت به‌عنوان خوانده‌شده
                    </OceanButton>
                  )}
                  {msg.requiresAcknowledgment && !msg.acknowledgedAtJalali && (
                    <OceanButton
                      variant="primary"
                      size="sm"
                      icon={<CheckCheck className="w-3.5 h-3.5" />}
                      onClick={() =>
                        runBackendAction({
                          method: 'POST',
                          endpoint: `/api/v1/core/system-messages/${msg.id}/acknowledge`,
                          operationLabelFa: `ثبت تأیید رسمی (Ack) برای پیام ${msg.code}`,
                        })
                      }
                    >
                      تأیید رسمی مطالعه و پذیرش
                    </OceanButton>
                  )}
                </div>
              </div>
            </OceanWidget>
          );
        })}
      </div>
    </PageSurface>
  );
};

/* ==================== 3. User-Facing Platform Support (SUP) ==================== */

export const UserSupportPage: React.FC = () => {
  const { supportTickets, user, isBackendConnected, runBackendAction } = useTadbir();

  const [newOpen, setNewOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<'billing' | 'access' | 'technical' | 'workspace'>('billing');
  const [body, setBody] = useState('');
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');

  const myTickets = supportTickets.filter((t) => t.requesterEmail === user.email || t.requesterName === user.fullName);

  const columns: OceanColumn<SupportTicket>[] = [
    {
      id: 'ticket',
      label: 'شماره و موضوع تیکت',
      sortable: true,
      sortValue: (row) => row.subject,
      render: (row) => (
        <div>
          <p dir="ltr" className="font-mono text-[11px] text-[var(--ocean-primary)] text-right">
            {row.ticketNumber}
          </p>
          <p className="font-semibold text-[var(--ocean-ink)]">{row.subject}</p>
        </div>
      ),
    },
    {
      id: 'category',
      label: 'دسته‌بندی',
      groupValue: (row) => row.category,
      render: (row) => (
        <span className="text-[12.5px]">
          {row.category === 'billing'
            ? 'اشتراک و مالی'
            : row.category === 'access'
              ? 'دسترسی و مجوز'
              : row.category === 'workspace'
                ? 'فضای کاری'
                : 'فنی'}
        </span>
      ),
    },
    {
      id: 'status',
      label: 'وضعیت',
      groupValue: (row) => row.status,
      render: (row) => (
        <OceanStatusBadge
          tone={
            row.status === 'resolved' || row.status === 'closed'
              ? 'success'
              : row.status === 'waiting_customer'
                ? 'warning'
                : 'info'
          }
          label={
            row.status === 'open'
              ? 'باز'
              : row.status === 'in_progress'
                ? 'در دست بررسی تیم تدبیر'
                : row.status === 'waiting_customer'
                  ? 'در انتظار پاسخ شما'
                  : 'بسته‌شده'
          }
        />
      ),
    },
    {
      id: 'updated',
      label: 'آخرین بروزرسانی',
      hideInSimple: true,
      render: (row) => <span className="text-[12px] text-[var(--ocean-ink-muted)]">{row.updatedAtJalali}</span>,
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="پشتیبانی رسمی پلتفرم تدبیر · SUP"
        title="درخواست‌های پشتیبانی پلتفرم"
        subtitle="این بخش منحصراً برای ارتباط با تیم پشتیبانی پلتفرم تدبیر جامع است و از ماژول تیکتینگ داخلی سازمان‌ها مستقل است."
        actions={
          <OceanButton
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setNewOpen(true)}
          >
            ثبت درخواست پشتیبانی جدید
          </OceanButton>
        }
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint="POST /api/v1/support/tickets" compact />
      )}

      <OceanDataTable
        tableId="user-platform-support"
        rows={myTickets}
        columns={columns}
        searchPlaceholder="جستجو در تیکت‌های پشتیبانی..."
        searchPredicate={(row, q) =>
          row.subject.toLowerCase().includes(q) || row.ticketNumber.toLowerCase().includes(q)
        }
        onRowClick={(row) => setActiveTicket(row)}
        emptyTitle="تیکت پشتیبانی ثبت نشده است"
        emptyDescription="در صورت نیاز به راهنمایی درباره اشتراک، دسترسی یا فضای کاری می‌توانید درخواست جدید ثبت کنید."
      />

      {/* New Support Ticket Dialog */}
      <OceanDialog
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="ثبت درخواست جدید پشتیبانی پلتفرم"
        description="پاسخ تیم پشتیبانی تدبیر از طریق همین بخش و صندوق اقدامات قابل پیگیری خواهد بود."
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setNewOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              disabled={!subject.trim() || !body.trim()}
              icon={<Send className="w-4 h-4" />}
              onClick={async () => {
                await runBackendAction({
                  method: 'POST',
                  endpoint: '/api/v1/support/tickets',
                  body: { subject: subject.trim(), category, body: body.trim() },
                  operationLabelFa: 'ثبت تیکت جدید پشتیبانی پلتفرم',
                });
                setNewOpen(false);
                setSubject('');
                setBody('');
              }}
            >
              ارسال درخواست
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <OceanField label="موضوع درخواست" htmlFor="sup-subject" required>
            <OceanInput
              id="sup-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="مثلاً: پرسش درباره زمان‌بندی تمدید اشتراک سازمان"
            />
          </OceanField>
          <OceanField label="دسته‌بندی" htmlFor="sup-category">
            <OceanSelect
              id="sup-category"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as 'billing' | 'access' | 'technical' | 'workspace')
              }
              options={[
                { value: 'billing', label: 'اشتراک، صورت‌حساب و پرداخت' },
                { value: 'access', label: 'دسترسی، نقش‌ها و دعوت‌نامه' },
                { value: 'workspace', label: 'فضای کاری و ماژول‌ها' },
                { value: 'technical', label: 'مسئله فنی پلتفرم' },
              ]}
            />
          </OceanField>
          <OceanField label="شرح کامل درخواست" htmlFor="sup-body" required>
            <OceanTextarea
              id="sup-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="جزئیات درخواست یا شماره سفارش/سازمان را بنویسید..."
            />
          </OceanField>
        </div>
      </OceanDialog>

      {/* Ticket Thread Drawer (Strictly filters out staff-only internal notes!) */}
      <OceanDrawer
        open={Boolean(activeTicket)}
        onClose={() => setActiveTicket(null)}
        title={activeTicket?.subject ?? ''}
        subtitle={activeTicket ? `${activeTicket.ticketNumber} · ثبت: ${activeTicket.createdAtJalali}` : ''}
      >
        {activeTicket && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              {activeTicket.messages
                .filter((m) => !m.isStaffOnlyNote)
                .map((m) => (
                  <OceanPanel
                    key={m.id}
                    className={
                      m.authorRole === 'customer'
                        ? 'bg-[var(--ocean-primary-soft)] border-[var(--ocean-primary)]/30'
                        : ''
                    }
                  >
                    <div className="flex items-center justify-between text-[11.5px] text-[var(--ocean-ink-muted)] mb-1">
                      <span className="font-semibold text-[var(--ocean-ink)]">{m.authorName}</span>
                      <span>{m.createdAtJalali}</span>
                    </div>
                    <p className="text-[13px] text-[var(--ocean-ink-secondary)] leading-relaxed">{m.body}</p>
                  </OceanPanel>
                ))}
            </div>

            <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
              <OceanField label="ارسال پاسخ جدید" htmlFor="user-ticket-reply">
                <OceanTextarea
                  id="user-ticket-reply"
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="پاسخ یا اطلاعات تکمیلی خود را بنویسید..."
                />
              </OceanField>
              <OceanButton
                variant="primary"
                size="sm"
                disabled={!replyText.trim()}
                icon={<Send className="w-3.5 h-3.5" />}
                onClick={async () => {
                  await runBackendAction({
                    method: 'POST',
                    endpoint: `/api/v1/support/tickets/${activeTicket.id}/messages`,
                    body: { body: replyText.trim() },
                    operationLabelFa: `ارسال پاسخ در تیکت ${activeTicket.ticketNumber}`,
                  });
                  setReplyText('');
                }}
              >
                ارسال پاسخ
              </OceanButton>
            </div>
          </div>
        )}
      </OceanDrawer>
    </PageSurface>
  );
};
