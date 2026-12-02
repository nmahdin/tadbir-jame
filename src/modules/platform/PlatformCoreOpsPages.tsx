import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  DatabaseBackup,
  Eye,
  Headphones,
  Inbox,
  MessageSquare,
  Pencil,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  UserX,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  hasVerifiedPermission,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type {
  OpsIncident,
  SecurityEventItem,
  SupportTicket,
  SystemMessage,
  UserSession,
} from '../../core/types';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import {
  OceanConfirmDialog,
  OceanDialog,
  OceanForbiddenState,
} from '../../shared/ocean-ui/OceanOverlays';
import { OceanColumn, OceanDataTable } from '../../shared/ocean-ui/OceanDataTable';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { PlatformFilterBar } from './PlatformFilterBar';
import {
  getSecurityEventTypeLabel,
  getTicketCategoryLabel,
  getTicketPriorityPresentation,
  getTicketStatusPresentation,
} from './platformModel';

/* ==================== 1. Platform System Messages ==================== */

interface MsgFormState {
  title: string;
  body: string;
  severity: 'info' | 'warning' | 'critical';
  recipientScope: SystemMessage['recipientScope'];
  requiresAcknowledgment: boolean;
}

const EMPTY_MSG_FORM: MsgFormState = {
  title: '',
  body: '',
  severity: 'info',
  recipientScope: 'all_users',
  requiresAcknowledgment: true,
};

function getRecipientScopeLabel(scope: SystemMessage['recipientScope']): string {
  if (scope === 'all_users') return 'همه کاربران پلتفرم';
  if (scope === 'org_admins') return 'مدیران سازمان‌ها';
  return 'مالکان اشتراک و مالی';
}

export const PlatformMessagesPage: React.FC = () => {
  const {
    user,
    systemMessages,
    createSystemMessage,
    updateSystemMessage,
    publishSystemMessage,
    deleteSystemMessage,
  } = useTadbir();

  const canManage = hasVerifiedPermission(
    user.platformPermissions,
    'platform',
    'platform.messages.manage'
  );

  const [detailMsgId, setDetailMsgId] = useState<string | null>(null);
  const [formModal, setFormModal] = useState<{ mode: 'create' | 'edit'; id?: string } | null>(null);
  const [formState, setFormState] = useState<MsgFormState>(EMPTY_MSG_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [confirmPublish, setConfirmPublish] = useState<SystemMessage | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SystemMessage | null>(null);

  const detailMsg = useMemo(
    () => (detailMsgId ? systemMessages.find((m) => m.id === detailMsgId) ?? null : null),
    [detailMsgId, systemMessages]
  );

  if (!canManage) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به مدیریت پیام‌های سراسری مجاز نیست"
          permissionKey="platform.messages.manage"
        />
      </PageSurface>
    );
  }

  const openCreateModal = () => {
    setFormState(EMPTY_MSG_FORM);
    setFormErrors({});
    setFormModal({ mode: 'create' });
  };

  const openEditModal = (msg: SystemMessage) => {
    setFormState({
      title: msg.title,
      body: msg.body,
      severity: msg.severity,
      recipientScope: msg.recipientScope,
      requiresAcknowledgment: msg.requiresAcknowledgment,
    });
    setFormErrors({});
    setFormModal({ mode: 'edit', id: msg.id });
  };

  const handleSubmit = () => {
    const errs: Record<string, string> = {};
    if (formState.title.trim().length < 3) errs.title = 'عنوان پیام باید حداقل ۳ کاراکتر باشد.';
    if (formState.body.trim().length < 6) errs.body = 'متن پیام باید حداقل ۶ کاراکتر باشد.';
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    if (formModal?.mode === 'create') {
      createSystemMessage(formState);
    } else if (formModal?.mode === 'edit' && formModal.id) {
      updateSystemMessage(formModal.id, {
        title: formState.title.trim(),
        body: formState.body.trim(),
        severity: formState.severity,
        recipientScope: formState.recipientScope,
        requiresAcknowledgment: formState.requiresAcknowledgment,
      });
    }
    setFormModal(null);
  };

  const columns: OceanColumn<SystemMessage>[] = [
    {
      id: 'title',
      label: 'پیام سراسری',
      render: (row) => (
        <div>
          <p dir="ltr" className="text-[11px] font-mono text-[var(--tadbir-primary-text)] text-right">
            {row.code}
          </p>
          <p className="font-semibold text-[var(--tadbir-text-primary)]">{row.title}</p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            مخاطبان: {getRecipientScopeLabel(row.recipientScope)}
          </p>
        </div>
      ),
    },
    {
      id: 'severity',
      label: 'سطح اهمیت',
      hideInSimple: true,
      render: (row) => (
        <OceanStatusBadge
          tone={row.severity === 'critical' ? 'danger' : row.severity === 'warning' ? 'warning' : 'info'}
          label={row.severity === 'critical' ? 'حیاتی' : row.severity === 'warning' ? 'هشدار' : 'اطلاع‌رسانی'}
        />
      ),
    },
    {
      id: 'status',
      label: 'وضعیت',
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
      label: 'آمار خواندن و تأیید',
      render: (row) => (
        <div className="text-[12px] tabular-nums space-y-0.5">
          <p className="text-[var(--tadbir-text-secondary)]">
            خوانده‌شده: {toPersianDigits(row.readCount ?? 0)} از {toPersianDigits(row.targetRecipientCount ?? 0)}
          </p>
          {row.requiresAcknowledgment ? (
            <p className="text-[var(--tadbir-primary-text)] font-medium">
              تأیید رسمی: {toPersianDigits(row.acknowledgedCount ?? 0)}
            </p>
          ) : (
            <p className="text-[var(--tadbir-text-muted)]">بدون الزام تأیید</p>
          )}
        </div>
      ),
    },
    {
      id: 'actions',
      label: 'عملیات',
      align: 'left',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <OceanButton
            variant="ghost"
            size="xs"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => setDetailMsgId(row.id)}
          >
            جزئیات
          </OceanButton>
          {row.status === 'draft' && (
            <>
              <OceanButton
                variant="secondary"
                size="xs"
                icon={<Pencil className="w-3.5 h-3.5" />}
                onClick={() => openEditModal(row)}
              >
                ویرایش
              </OceanButton>
              <OceanButton
                variant="primary"
                size="xs"
                onClick={() => setConfirmPublish(row)}
              >
                انتشار
              </OceanButton>
              <OceanButton
                variant="ghost"
                size="xs"
                icon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() => setConfirmDelete(row)}
              >
                حذف
              </OceanButton>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · اطلاع‌رسانی"
        title="پیام‌های رسمی سراسری"
        subtitle="ارسال اطلاعیه‌های رسمی به کاربران و مدیران سازمان‌ها با تفکیک دقیق وضعیت خوانده‌شدن و تأیید رسمی دریافت."
        actions={
          <OceanButton variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreateModal}>
            ایجاد پیش‌نویس پیام جدید
          </OceanButton>
        }
      />

      <OceanDataTable
        tableId="platform-sys-messages"
        rows={systemMessages}
        columns={columns}
        searchPlaceholder="جستجوی عنوان یا کد پیام..."
        searchPredicate={(row, q) =>
          row.title.toLowerCase().includes(q) || row.code.toLowerCase().includes(q)
        }
        onRowClick={(row) => setDetailMsgId(row.id)}
      />

      {/* Message Detail Modal */}
      <OceanDialog
        open={Boolean(detailMsg)}
        onClose={() => setDetailMsgId(null)}
        title={detailMsg?.title ?? ''}
        description={
          detailMsg
            ? `${detailMsg.code} · مخاطبان: ${getRecipientScopeLabel(detailMsg.recipientScope)}`
            : ''
        }
        maxWidthClass="max-w-xl"
        footer={
          detailMsg ? (
            <>
              <OceanButton variant="secondary" onClick={() => setDetailMsgId(null)}>
                بستن
              </OceanButton>
              {detailMsg.status === 'draft' && (
                <OceanButton
                  variant="primary"
                  onClick={() => {
                    const target = detailMsg;
                    setDetailMsgId(null);
                    setConfirmPublish(target);
                  }}
                >
                  انتشار سراسری
                </OceanButton>
              )}
            </>
          ) : undefined
        }
      >
        {detailMsg && (
          <div className="space-y-4 text-[13px]">
            <OceanPanel className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">وضعیت انتشار</span>
                <OceanStatusBadge
                  tone={detailMsg.status === 'published' ? 'success' : 'warning'}
                  label={detailMsg.status === 'published' ? 'منتشرشده' : 'پیش‌نویس'}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">زمان انتشار</span>
                <span>{detailMsg.publishedAtJalali ?? 'هنوز منتشر نشده'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">آمار مطالعه</span>
                <span className="tabular-nums">
                  {toPersianDigits(detailMsg.readCount ?? 0)} از {toPersianDigits(detailMsg.targetRecipientCount ?? 0)} گیرنده
                </span>
              </div>
              {detailMsg.requiresAcknowledgment && (
                <div className="flex items-center justify-between">
                  <span className="text-[var(--tadbir-text-muted)]">تأیید رسمی مطالعه</span>
                  <strong className="tabular-nums text-[var(--tadbir-primary-text)]">
                    {toPersianDigits(detailMsg.acknowledgedCount ?? 0)} مورد
                  </strong>
                </div>
              )}
            </OceanPanel>

            <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-4 bg-[var(--tadbir-surface-subtle)]/55 text-[var(--tadbir-text-secondary)] leading-relaxed">
              {detailMsg.body}
            </div>
          </div>
        )}
      </OceanDialog>

      {/* Create / Edit Message Modal */}
      <OceanDialog
        open={Boolean(formModal)}
        onClose={() => setFormModal(null)}
        title={formModal?.mode === 'create' ? 'ایجاد پیش‌نویس پیام سراسری' : 'ویرایش پیش‌نویس پیام'}
        maxWidthClass="max-w-xl"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setFormModal(null)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleSubmit}>
              {formModal?.mode === 'create' ? 'ذخیره پیش‌نویس' : 'ذخیره تغییرات'}
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <OceanField label="عنوان پیام" htmlFor="sysmsg-title" required error={formErrors.title}>
            <OceanInput
              id="sysmsg-title"
              value={formState.title}
              onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
              placeholder="مثلاً: اطلاعیه به‌روزرسانی سرویس‌های سامانه"
              hasError={Boolean(formErrors.title)}
            />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <OceanField label="سطح اهمیت" htmlFor="sysmsg-sev">
              <OceanSelect
                id="sysmsg-sev"
                value={formState.severity}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, severity: e.target.value as MsgFormState['severity'] }))
                }
                options={[
                  { value: 'info', label: 'اطلاع‌رسانی عمومی' },
                  { value: 'warning', label: 'هشدار عملیاتی' },
                  { value: 'critical', label: 'حیاتی (الزام‌آور)' },
                ]}
              />
            </OceanField>
            <OceanField label="گروه گیرندگان" htmlFor="sysmsg-scope">
              <OceanSelect
                id="sysmsg-scope"
                value={formState.recipientScope}
                onChange={(e) =>
                  setFormState((s) => ({
                    ...s,
                    recipientScope: e.target.value as SystemMessage['recipientScope'],
                  }))
                }
                options={[
                  { value: 'all_users', label: 'همه کاربران پلتفرم' },
                  { value: 'org_admins', label: 'مدیران سازمان‌ها' },
                  { value: 'billing_owners', label: 'مالکان اشتراک و مالی' },
                ]}
              />
            </OceanField>
          </div>
          <OceanField label="متن پیام" htmlFor="sysmsg-body" required error={formErrors.body}>
            <OceanTextarea
              id="sysmsg-body"
              rows={4}
              value={formState.body}
              onChange={(e) => setFormState((s) => ({ ...s, body: e.target.value }))}
              placeholder="متن کامل اطلاعیه رسمی را وارد کنید..."
            />
          </OceanField>
          <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/65 p-3.5">
            <ToggleSwitch
              checked={formState.requiresAcknowledgment}
              onChange={(next) => setFormState((s) => ({ ...s, requiresAcknowledgment: next }))}
              label="الزام به ثبت تأیید رسمی مطالعه توسط گیرندگان"
              description="گیرندگان باید علاوه بر خواندن پیام، دکمه تأیید رسمی دریافت را ثبت کنند."
            />
          </div>
        </div>
      </OceanDialog>

      <OceanConfirmDialog
        open={Boolean(confirmPublish)}
        onClose={() => setConfirmPublish(null)}
        onConfirm={() => {
          if (confirmPublish) publishSystemMessage(confirmPublish.id);
        }}
        title="تأیید انتشار پیام سراسری"
        message={
          confirmPublish
            ? `پیام «${confirmPublish.title}» برای «${getRecipientScopeLabel(confirmPublish.recipientScope)}» منتشر خواهد شد.`
            : ''
        }
        confirmLabel="انتشار سراسری"
      />

      <OceanConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteSystemMessage(confirmDelete.id);
        }}
        danger
        title="حذف پیش‌نویس پیام"
        message={confirmDelete ? `آیا از حذف پیش‌نویس «${confirmDelete.title}» اطمینان دارید؟` : ''}
        confirmLabel="حذف پیش‌نویس"
      />
    </PageSurface>
  );
};

/* ==================== 2. Platform Support Queue ==================== */

export const PlatformSupportPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, supportTickets } = useTadbir();

  const canOperate = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.support.manage');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicket['status']>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | SupportTicket['priority']>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SupportTicket['category']>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<'all' | 'unassigned' | string>('all');

  const knownAssignees = useMemo(() => {
    const names = Array.from(
      new Set(supportTickets.map((t) => t.assignedAgentName).filter(Boolean) as string[])
    );
    return names;
  }, [supportTickets]);

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (priorityFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (assigneeFilter !== 'all' ? 1 : 0);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return supportTickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (assigneeFilter === 'unassigned' && t.assignedAgentId) return false;
      if (assigneeFilter !== 'all' && assigneeFilter !== 'unassigned' && t.assignedAgentName !== assigneeFilter) {
        return false;
      }
      if (q) {
        const hay = `${t.ticketNumber} ${t.subject} ${t.requesterName} ${t.requesterEmail} ${t.organizationName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [supportTickets, searchQuery, statusFilter, priorityFilter, categoryFilter, assigneeFilter]);

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setCategoryFilter('all');
    setAssigneeFilter('all');
  };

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

  const openCount = supportTickets.filter(
    (t) => t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_customer'
  ).length;
  const unassignedCount = supportTickets.filter(
    (t) => !t.assignedAgentId && t.status !== 'resolved' && t.status !== 'closed'
  ).length;
  const waitingCount = supportTickets.filter((t) => t.status === 'waiting_customer').length;
  const resolvedCount = supportTickets.filter(
    (t) => t.status === 'resolved' || t.status === 'closed'
  ).length;

  const columns: OceanColumn<SupportTicket>[] = [
    {
      id: 'ticket',
      label: 'تیکت و موضوع',
      sortable: true,
      sortValue: (row) => row.ticketNumber,
      render: (row) => (
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span dir="ltr" className="text-[11px] font-mono text-[var(--tadbir-primary-text)]">
              {row.ticketNumber}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
              <MessageSquare className="w-3 h-3" />
              {toPersianDigits(row.messages.length)}
            </span>
          </div>
          <p className="font-semibold text-[var(--tadbir-text-primary)] mt-0.5">{row.subject}</p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            {row.requesterName} {row.organizationName ? `· ${row.organizationName}` : '· حساب شخصی'}
          </p>
        </div>
      ),
    },
    {
      id: 'category',
      label: 'دسته‌بندی',
      hideInSimple: true,
      groupValue: (row) => getTicketCategoryLabel(row.category),
      render: (row) => <span className="text-[12.5px]">{getTicketCategoryLabel(row.category)}</span>,
    },
    {
      id: 'assignee',
      label: 'کارشناس مسئول',
      groupValue: (row) => row.assignedAgentName ?? 'تخصیص‌نیافته',
      render: (row) =>
        row.assignedAgentName ? (
          <span className="text-[12.5px] font-medium">{row.assignedAgentName}</span>
        ) : (
          <OceanStatusBadge tone="warning" label="تخصیص‌نیافته" />
        ),
    },
    {
      id: 'priority',
      label: 'اولویت',
      groupValue: (row) => getTicketPriorityPresentation(row.priority).label,
      render: (row) => {
        const pr = getTicketPriorityPresentation(row.priority);
        return <OceanStatusBadge tone={pr.tone} label={pr.label} />;
      },
    },
    {
      id: 'status',
      label: 'وضعیت',
      groupValue: (row) => getTicketStatusPresentation(row.status).label,
      render: (row) => {
        const st = getTicketStatusPresentation(row.status);
        return <OceanStatusBadge tone={st.tone} label={st.label} />;
      },
    },
    {
      id: 'updated',
      label: 'آخرین بروزرسانی',
      hideInSimple: true,
      render: (row) => (
        <span className="text-[12px] text-[var(--tadbir-text-muted)]">{row.updatedAtJalali}</span>
      ),
    },
    {
      id: 'actions',
      label: 'عملیات',
      align: 'left',
      render: (row) => (
        <OceanButton
          variant="secondary"
          size="xs"
          icon={<Eye className="w-3.5 h-3.5" />}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/platform/support/${row.id}`);
          }}
        >
          ورود به تیکت
        </OceanButton>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · مرکز تیکتینگ و پشتیبانی"
        title="صف عملیات پشتیبانی پلتفرم"
        subtitle="فیلتر پیشرفته تیکت‌ها، اولویت‌بندی، تخصیص کارشناس و رسیدگی تخصصی به مکالمات و یادداشت‌های داخلی در صفحه مستقل."
      />

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>تیکت‌های در جریان</span>
            <Inbox className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(openCount)}
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>تخصیص‌نیافته</span>
            <UserX className="w-4 h-4 text-[var(--tadbir-warning-icon)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(unassignedCount)}
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>در انتظار پاسخ کاربر</span>
            <Clock className="w-4 h-4 text-[var(--tadbir-info-icon)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(waitingCount)}
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>حل‌شده و بسته</span>
            <Headphones className="w-4 h-4 text-[var(--tadbir-success-icon)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(resolvedCount)}
          </p>
        </OceanWidget>
      </div>

      {/* Unified Search + Expandable Filter Bar */}
      <PlatformFilterBar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="جستجوی شماره تیکت، موضوع، نام درخواست‌کننده یا سازمان..."
        activeFilterCount={activeFilterCount}
        onResetFilters={resetFilters}
      >
        <OceanField label="وضعیت تیکت" htmlFor="sup-filter-status">
          <OceanSelect
            id="sup-filter-status"
            size="sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            options={[
              { value: 'all', label: 'همه وضعیت‌ها' },
              { value: 'open', label: 'باز' },
              { value: 'in_progress', label: 'در حال بررسی' },
              { value: 'waiting_customer', label: 'در انتظار پاسخ کاربر' },
              { value: 'resolved', label: 'حل‌شده' },
              { value: 'closed', label: 'بسته‌شده' },
            ]}
          />
        </OceanField>

        <OceanField label="اولویت" htmlFor="sup-filter-priority">
          <OceanSelect
            id="sup-filter-priority"
            size="sm"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
            options={[
              { value: 'all', label: 'همه اولویت‌ها' },
              { value: 'urgent', label: 'فوری' },
              { value: 'high', label: 'بالا' },
              { value: 'normal', label: 'عادی' },
              { value: 'low', label: 'پایین' },
            ]}
          />
        </OceanField>

        <OceanField label="دسته‌بندی" htmlFor="sup-filter-category">
          <OceanSelect
            id="sup-filter-category"
            size="sm"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
            options={[
              { value: 'all', label: 'همه دسته‌بندی‌ها' },
              { value: 'billing', label: 'مالی و اشتراک' },
              { value: 'access', label: 'دسترسی و نقش‌ها' },
              { value: 'technical', label: 'فنی و عملیاتی' },
              { value: 'workspace', label: 'فضای کاری و ماژول‌ها' },
            ]}
          />
        </OceanField>

        <OceanField label="کارشناس مسئول" htmlFor="sup-filter-assignee">
          <OceanSelect
            id="sup-filter-assignee"
            size="sm"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            options={[
              { value: 'all', label: 'همه کارشناسان' },
              { value: 'unassigned', label: 'تخصیص‌نیافته' },
              ...knownAssignees.map((name) => ({ value: name, label: name })),
            ]}
          />
        </OceanField>
      </PlatformFilterBar>

      <OceanDataTable
        tableId="platform-support-queue"
        rows={filteredTickets}
        columns={columns}
        totalUnfilteredCount={supportTickets.length}
        onResetFilters={resetFilters}
        onRowClick={(row) => navigate(`/platform/support/${row.id}`)}
      />
    </PageSurface>
  );
};

/* ==================== 3. Platform Security Administration ==================== */

export const PlatformSecurityPage: React.FC = () => {
  const {
    user,
    securityEvents,
    sessions,
    platformSettings,
    revokeSessionById,
    runStepUpChallenge,
  } = useTadbir();

  const canView = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.security.view');

  const [selectedEvent, setSelectedEvent] = useState<SecurityEventItem | null>(null);
  const [revokeSessionTarget, setRevokeSessionTarget] = useState<UserSession | null>(null);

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
      groupValue: (row) => getSecurityEventTypeLabel(row.eventType),
      render: (row) => (
        <span className="font-semibold text-[var(--tadbir-text-primary)]">
          {getSecurityEventTypeLabel(row.eventType)}
        </span>
      ),
    },
    {
      id: 'actor',
      label: 'عامل / نشانی IP',
      render: (row) => (
        <div>
          <p dir="ltr" className="font-mono text-[12px] text-right">{row.actorEmail}</p>
          <p dir="ltr" className="font-mono text-[11px] text-[var(--tadbir-text-muted)] text-right">
            {row.ipAddress}
          </p>
        </div>
      ),
    },
    { id: 'scope', label: 'محدوده اقدام', render: (row) => <span className="text-[12.5px]">{row.scope}</span> },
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
    {
      id: 'date',
      label: 'زمان',
      hideInSimple: true,
      render: (row) => <span className="text-[12px] text-[var(--tadbir-text-muted)]">{row.createdAtJalali}</span>,
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · امنیت"
        title="امنیت، احراز هویت دومرحله‌ای و نشست‌ها"
        subtitle="پایش نشست‌های فعال مدیریتی، بررسی گزارش رویدادهای امنیتی و اجرای آزمون احراز هویت مجدد."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <OceanWidget className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">
                سیاست تأیید دومرحله‌ای مدیران
              </h2>
            </div>
            <OceanStatusBadge
              tone={platformSettings.requireAdminMfa ? 'success' : 'warning'}
              label={platformSettings.requireAdminMfa ? 'الزامی' : 'اختیاری'}
            />
          </div>
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] leading-relaxed">
            مدت اعتبار احراز هویت مجدد برابر{' '}
            <strong className="tabular-nums">{toPersianDigits(platformSettings.stepUpSessionMinutes)} دقیقه</strong> و
            انقضای نشست غیرفعال برابر{' '}
            <strong className="tabular-nums">{toPersianDigits(platformSettings.sessionIdleTimeoutMinutes)} دقیقه</strong>{' '}
            تنظیم شده است.
          </p>
          <OceanButton
            variant="secondary"
            size="sm"
            icon={<ShieldCheck className="w-3.5 h-3.5" />}
            onClick={() => runStepUpChallenge()}
          >
            اجرای آزمون احراز هویت مجدد
          </OceanButton>
        </OceanWidget>

        <OceanWidget className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">نشست‌های فعال</h2>
            <span className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
              {toPersianDigits(sessions.length)} نشست
            </span>
          </div>
          <div className="space-y-2">
            {sessions.map((s) => (
              <OceanPanel key={s.id} className="py-2.5 px-3.5 flex items-center justify-between gap-3 text-[12px]">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--tadbir-text-primary)] truncate">
                    {s.device}
                    {s.isCurrent && ' (نشست فعلی)'}
                  </p>
                  <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                    <span dir="ltr" className="font-mono">{s.ipAddress}</span> · آخرین فعالیت: {s.lastActiveJalali}
                  </p>
                </div>
                {s.isCurrent ? (
                  <OceanStatusBadge tone="success" label="فعال فعلی" />
                ) : (
                  <OceanButton
                    variant="ghost"
                    size="xs"
                    onClick={() => setRevokeSessionTarget(s)}
                  >
                    لغو نشست
                  </OceanButton>
                )}
              </OceanPanel>
            ))}
          </div>
        </OceanWidget>
      </div>

      <OceanDataTable
        tableId="platform-security-events"
        rows={securityEvents}
        columns={eventColumns}
        searchPlaceholder="جستجوی ایمیل، IP یا محدوده رویداد..."
        searchPredicate={(r, q) =>
          r.actorEmail.toLowerCase().includes(q) ||
          r.ipAddress.toLowerCase().includes(q) ||
          r.scope.toLowerCase().includes(q) ||
          getSecurityEventTypeLabel(r.eventType).toLowerCase().includes(q)
        }
        onRowClick={(row) => setSelectedEvent(row)}
      />

      {/* Security Event Detail Modal */}
      <OceanDialog
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent ? getSecurityEventTypeLabel(selectedEvent.eventType) : ''}
        footer={
          <OceanButton variant="secondary" onClick={() => setSelectedEvent(null)}>
            بستن
          </OceanButton>
        }
      >
        {selectedEvent && (
          <OceanPanel className="space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">عامل</span>
              <span dir="ltr" className="font-mono">{selectedEvent.actorEmail}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">نشانی IP</span>
              <span dir="ltr" className="font-mono">{selectedEvent.ipAddress}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">زمان ثبت</span>
              <span>{selectedEvent.createdAtJalali}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">نتیجه بررسی</span>
              <OceanStatusBadge
                tone={
                  selectedEvent.outcome === 'allowed'
                    ? 'success'
                    : selectedEvent.outcome === 'challenged'
                      ? 'warning'
                      : 'danger'
                }
                label={
                  selectedEvent.outcome === 'allowed'
                    ? 'مجاز'
                    : selectedEvent.outcome === 'challenged'
                      ? 'نیازمند تأیید مجدد'
                      : 'مسدودشده'
                }
              />
            </div>
            <p className="pt-2 border-t border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-secondary)]">
              محدوده: {selectedEvent.scope}
            </p>
          </OceanPanel>
        )}
      </OceanDialog>

      <OceanConfirmDialog
        open={Boolean(revokeSessionTarget)}
        onClose={() => setRevokeSessionTarget(null)}
        onConfirm={() => {
          if (revokeSessionTarget) revokeSessionById(revokeSessionTarget.id);
        }}
        danger
        title="تأیید لغو نشست فعال"
        message={
          revokeSessionTarget
            ? `نشست «${revokeSessionTarget.device}» با نشانی ${revokeSessionTarget.ipAddress} بلافاصله خاتمه داده خواهد شد.`
            : ''
        }
        confirmLabel="لغو نشست"
      />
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
    createOpsIncident,
    resolveOpsIncident,
    createOpsMaintenance,
    completeOpsMaintenance,
    createOpsBackup,
    verifyOpsBackup,
    runBackupRestorePreflight,
  } = useTadbir();

  const canView = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.operations.view');

  const [tab, setTab] = useState<'health' | 'incidents' | 'maintenance' | 'backups'>('health');

  // New Incident modal
  const [incModalOpen, setIncModalOpen] = useState(false);
  const [incTitle, setIncTitle] = useState('');
  const [incSeverity, setIncSeverity] = useState<OpsIncident['severity']>('minor');
  const [incError, setIncError] = useState('');

  // New Maintenance modal
  const [mntModalOpen, setMntModalOpen] = useState(false);
  const [mntTitle, setMntTitle] = useState('');
  const [mntDate, setMntDate] = useState('1404/09/10');
  const [mntWindowTime, setMntWindowTime] = useState('ساعت ۰۲:۰۰ تا ۰۳:۰۰');
  const [mntImpact, setMntImpact] = useState('');
  const [mntError, setMntError] = useState('');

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

  const handleCreateIncident = () => {
    if (incTitle.trim().length < 4) {
      setIncError('عنوان رخداد باید حداقل ۴ کاراکتر باشد.');
      return;
    }
    createOpsIncident({ title: incTitle, severity: incSeverity });
    setIncTitle('');
    setIncSeverity('minor');
    setIncError('');
    setIncModalOpen(false);
  };

  const handleCreateMaintenance = () => {
    if (mntTitle.trim().length < 4) {
      setMntError('عنوان پنجره نگهداری باید حداقل ۴ کاراکتر باشد.');
      return;
    }
    createOpsMaintenance({
      title: mntTitle,
      scheduledWindowJalali: `${toPersianDigits(mntDate)} · ${mntWindowTime.trim() || '۰۲:۰۰ تا ۰۳:۰۰'}`,
      impact: mntImpact.trim() || 'بدون قطعی در داده‌های کاربران',
    });
    setMntTitle('');
    setMntImpact('');
    setMntError('');
    setMntModalOpen(false);
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · عملیات سیستم"
        title="عملیات، سلامت سرویس‌ها و پشتیبان‌گیری"
        subtitle="پایش زنده سرویس‌های سامانه، ثبت و پیگیری رخدادهای عملیاتی، زمان‌بندی نگهداری و مدیریت نسخه‌های پشتیبان."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'incidents' && (
              <OceanButton
                variant="primary"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => {
                  setIncError('');
                  setIncModalOpen(true);
                }}
              >
                ثبت رخداد جدید
              </OceanButton>
            )}
            {tab === 'maintenance' && (
              <OceanButton
                variant="primary"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => {
                  setMntError('');
                  setMntModalOpen(true);
                }}
              >
                زمان‌بندی نگهداری جدید
              </OceanButton>
            )}
            {tab === 'backups' && (
              <OceanButton
                variant="primary"
                icon={<DatabaseBackup className="w-4 h-4" />}
                onClick={() => createOpsBackup()}
              >
                ایجاد نسخه پشتیبان جدید
              </OceanButton>
            )}
          </div>
        }
      />

      <OceanSegmentedTabs
        ariaLabel="بخش‌های عملیات سیستم"
        activeId={tab}
        onChange={(id) => setTab(id as typeof tab)}
        tabs={[
          { id: 'health', label: 'سلامت سرویس‌ها', count: opsHealth.length },
          { id: 'incidents', label: 'رخدادهای عملیاتی', count: opsIncidents.length },
          { id: 'maintenance', label: 'پنجره‌های نگهداری', count: opsMaintenance.length },
          { id: 'backups', label: 'نسخه‌های پشتیبان', count: opsBackups.length },
        ]}
      />

      {tab === 'health' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {opsHealth.map((svc) => (
            <OceanWidget key={svc.id} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[14.5px] text-[var(--tadbir-text-primary)] flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                  {svc.name}
                </span>
                <OceanStatusBadge
                  tone={svc.status === 'healthy' ? 'success' : svc.status === 'degraded' ? 'warning' : 'neutral'}
                  label={svc.status === 'healthy' ? 'سالم' : svc.status === 'degraded' ? 'کاهش کارایی' : 'نامشخص'}
                />
              </div>
              <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] leading-relaxed">{svc.detail}</p>
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">آخرین بررسی: {svc.checkedAtJalali}</p>
            </OceanWidget>
          ))}
        </div>
      )}

      {tab === 'incidents' && (
        <OceanWidget className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              رخدادها و هشدارهای عملیاتی
            </h2>
          </div>
          <div className="space-y-2.5">
            {opsIncidents.map((inc) => (
              <OceanPanel key={inc.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span dir="ltr" className="font-mono text-[11px] text-[var(--tadbir-text-muted)]">
                      {inc.code}
                    </span>
                    <OceanStatusBadge
                      tone={inc.severity === 'critical' ? 'danger' : inc.severity === 'major' ? 'warning' : 'info'}
                      label={inc.severity === 'critical' ? 'بحرانی' : inc.severity === 'major' ? 'مهم' : 'جزئی'}
                    />
                  </div>
                  <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)] mt-1">
                    {inc.title}
                  </p>
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">شروع: {inc.startedAtJalali}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <OceanStatusBadge
                    tone={inc.status === 'resolved' ? 'success' : 'warning'}
                    label={inc.status === 'resolved' ? 'برطرف‌شده' : 'تحت پایش'}
                  />
                  {inc.status !== 'resolved' && (
                    <OceanButton
                      variant="secondary"
                      size="xs"
                      icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                      onClick={() => resolveOpsIncident(inc.id)}
                    >
                      ثبت رفع رخداد
                    </OceanButton>
                  )}
                </div>
              </OceanPanel>
            ))}
          </div>
        </OceanWidget>
      )}

      {tab === 'maintenance' && (
        <OceanWidget className="space-y-3">
          <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
            پنجره‌های نگهداری برنامه‌ریزی‌شده
          </h2>
          <div className="space-y-2.5">
            {opsMaintenance.map((m) => (
              <OceanPanel key={m.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">{m.title}</p>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">{m.scheduledWindowJalali}</p>
                  <p className="text-[12px] text-[var(--tadbir-text-secondary)]">{m.impact}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <OceanStatusBadge
                    tone={m.status === 'completed' ? 'success' : 'info'}
                    label={m.status === 'completed' ? 'تکمیل‌شده' : 'زمان‌بندی‌شده'}
                  />
                  {m.status !== 'completed' && (
                    <OceanButton
                      variant="secondary"
                      size="xs"
                      icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                      onClick={() => completeOpsMaintenance(m.id)}
                    >
                      ثبت تکمیل
                    </OceanButton>
                  )}
                </div>
              </OceanPanel>
            ))}
          </div>
        </OceanWidget>
      )}

      {tab === 'backups' && (
        <OceanWidget className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)] flex items-center gap-2">
              <DatabaseBackup className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              نسخه‌های پشتیبان و پیش‌بررسی بازیابی
            </h2>
          </div>

          <div className="space-y-2.5">
            {opsBackups.map((bk) => (
              <OceanPanel
                key={bk.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p dir="ltr" className="font-mono text-[12.5px] font-semibold text-[var(--tadbir-text-primary)] text-right">
                    {bk.backupCode}
                  </p>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                    تاریخ: {bk.createdAtJalali} · حجم: {bk.sizeLabel}
                  </p>
                </div>
                <div className="flex items-center flex-wrap gap-2">
                  <OceanStatusBadge
                    tone={bk.verificationStatus === 'verified' ? 'success' : 'warning'}
                    label={bk.verificationStatus === 'verified' ? 'تأیید یکپارچگی شده' : 'در انتظار تأیید'}
                  />
                  {bk.verificationStatus !== 'verified' && (
                    <OceanButton
                      variant="primary"
                      size="xs"
                      onClick={() => verifyOpsBackup(bk.id)}
                    >
                      تأیید یکپارچگی
                    </OceanButton>
                  )}
                  <OceanButton
                    variant="secondary"
                    size="xs"
                    onClick={() => runBackupRestorePreflight(bk.id)}
                  >
                    پیش‌بررسی بازیابی
                  </OceanButton>
                </div>
              </OceanPanel>
            ))}
          </div>
        </OceanWidget>
      )}

      {/* New Incident Modal */}
      <OceanDialog
        open={incModalOpen}
        onClose={() => setIncModalOpen(false)}
        title="ثبت رخداد عملیاتی جدید"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setIncModalOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateIncident}>
              ثبت رخداد
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <OceanField label="عنوان رخداد" htmlFor="inc-title" required error={incError}>
            <OceanInput
              id="inc-title"
              value={incTitle}
              onChange={(e) => setIncTitle(e.target.value)}
              placeholder="مثلاً: افزایش زمان پاسخ سرویس ارسال اعلان‌ها"
              hasError={Boolean(incError)}
            />
          </OceanField>
          <OceanField label="سطح شدت" htmlFor="inc-sev">
            <OceanSelect
              id="inc-sev"
              value={incSeverity}
              onChange={(e) => setIncSeverity(e.target.value as OpsIncident['severity'])}
              options={[
                { value: 'minor', label: 'جزئی' },
                { value: 'major', label: 'مهم' },
                { value: 'critical', label: 'بحرانی' },
              ]}
            />
          </OceanField>
        </div>
      </OceanDialog>

      {/* New Maintenance Window Modal */}
      <OceanDialog
        open={mntModalOpen}
        onClose={() => setMntModalOpen(false)}
        title="زمان‌بندی پنجره نگهداری جدید"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setMntModalOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateMaintenance}>
              ثبت زمان‌بندی
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <OceanField label="عنوان عملیات نگهداری" htmlFor="mnt-title" required error={mntError}>
            <OceanInput
              id="mnt-title"
              value={mntTitle}
              onChange={(e) => setMntTitle(e.target.value)}
              placeholder="مثلاً: ارتقای امنیتی پایگاه داده اصلی"
              hasError={Boolean(mntError)}
            />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <OceanField label="تاریخ اجرا" htmlFor="mnt-date">
              <JalaliDatePicker
                id="mnt-date"
                value={mntDate}
                onChange={setMntDate}
              />
            </OceanField>
            <OceanField label="بازه ساعتی" htmlFor="mnt-time">
              <OceanInput
                id="mnt-time"
                value={mntWindowTime}
                onChange={(e) => setMntWindowTime(e.target.value)}
                placeholder="ساعت ۰۲:۰۰ تا ۰۳:۰۰"
              />
            </OceanField>
          </div>
          <OceanField label="تأثیر روی سرویس‌دهی" htmlFor="mnt-impact">
            <OceanTextarea
              id="mnt-impact"
              rows={2}
              value={mntImpact}
              onChange={(e) => setMntImpact(e.target.value)}
              placeholder="مثلاً: قطعی کوتاه ۵ دقیقه‌ای در ورود کاربران جدید"
            />
          </OceanField>
        </div>
      </OceanDialog>
    </PageSurface>
  );
};
