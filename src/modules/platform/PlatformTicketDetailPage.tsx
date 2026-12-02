import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  MessageSquare,
  Send,
  Sparkles,
  User,
  UserCheck,
  UserCog,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  evaluateSupportAgentActions,
  formatToman,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type { SupportTicket } from '../../core/types';
import {
  OceanButton,
  OceanField,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import {
  getTicketCategoryLabel,
  getTicketPriorityPresentation,
  getTicketStatusPresentation,
} from './platformModel';

const SUPPORT_AGENTS = [
  { value: 'usr-sara', label: 'سارا رضایی (مدیر پشتیبانی)' },
  { value: 'usr-agent-mahsa', label: 'مهسا جلالی (پشتیبانی فنی)' },
  { value: 'usr-agent-ali', label: 'علی شریفی (مالی و اشتراک)' },
];

const CANNED_RESPONSES = [
  {
    id: 'canned-gateway',
    label: 'استعلام درگاه پرداخت',
    text: 'با سلام، وضعیت تراکنش شما از سمت درگاه بانکی استعلام شد و در صف تطبیق نهایی قرار گرفت. پس از تأیید خودکار، رسید رسمی صادر خواهد شد.',
  },
  {
    id: 'canned-ownership',
    label: 'مراحل انتقال مالکیت',
    text: 'با سلام، جهت انتقال مالکیت سازمان لطفاً ایمیل مالک جدید را تأیید فرمایید تا لینک تأیید امنیتی دوطرفه برای هر دو حساب ارسال شود.',
  },
  {
    id: 'canned-resolved',
    label: 'اعلام رفع مشکل',
    text: 'با سلام، بررسی و اقدام لازم روی درخواست شما انجام شد. لطفاً نتیجه را بررسی کرده و در صورت نیاز به راهنمایی بیشتر پاسخ دهید.',
  },
];

export const PlatformTicketDetailPage: React.FC = () => {
  const { ticketId } = useParams<{ ticketId: string }>();
  const navigate = useNavigate();
  const {
    user,
    supportTickets,
    platformUsers,
    organizations,
    orders,
    claimSupportTicket,
    reassignSupportTicket,
    replySupportTicket,
    updateSupportTicketStatus,
    updateSupportTicketPriority,
    updateSupportTicketCategory,
  } = useTadbir();

  const ticket = useMemo(
    () => supportTickets.find((t) => t.id === ticketId) ?? null,
    [supportTickets, ticketId]
  );

  const [threadFilter, setThreadFilter] = useState<'all' | 'public' | 'internal'>('all');
  const [composerMode, setComposerMode] = useState<'public' | 'internal'>('public');
  const [messageBody, setMessageBody] = useState('');
  const [reassignAgentId, setReassignAgentId] = useState(
    ticket?.assignedAgentId ?? 'usr-agent-mahsa'
  );

  const matchedUser = useMemo(() => {
    if (!ticket) return null;
    return (
      platformUsers.find(
        (u) => u.email.toLowerCase() === ticket.requesterEmail.toLowerCase()
      ) ?? null
    );
  }, [platformUsers, ticket]);

  const matchedOrg = useMemo(() => {
    if (!ticket || !ticket.organizationName) return null;
    return organizations.find((o) => o.name === ticket.organizationName) ?? null;
  }, [organizations, ticket]);

  const relatedOrders = useMemo(() => {
    if (!ticket) return [];
    return orders
      .filter(
        (o) =>
          (ticket.organizationName && o.ownerName === ticket.organizationName) ||
          ticket.subject.includes(o.orderNumber)
      )
      .slice(0, 3);
  }, [orders, ticket]);

  if (!ticket) {
    return (
      <PageSurface>
        <PageHeader
          eyebrow="مدیریت پلتفرم · پشتیبانی"
          title="تیکت پشتیبانی یافت نشد"
          backTo="/platform/support"
          backLabel="بازگشت به صف پشتیبانی"
        />
        <OceanPanel className="text-center py-10 space-y-3">
          <p className="text-[14px] text-[var(--tadbir-text-secondary)]">
            تیکتی با این شناسه در سامانه پشتیبانی ثبت نشده است.
          </p>
          <OceanButton variant="primary" onClick={() => navigate('/platform/support')}>
            بازگشت به صف تیکت‌ها
          </OceanButton>
        </OceanPanel>
      </PageSurface>
    );
  }

  const statusPres = getTicketStatusPresentation(ticket.status);
  const priorityPres = getTicketPriorityPresentation(ticket.priority);
  const agentActions = evaluateSupportAgentActions(ticket, user.platformPermissions);

  const visibleMessages = ticket.messages.filter((m) => {
    if (threadFilter === 'public') return !m.isStaffOnlyNote;
    if (threadFilter === 'internal') return m.isStaffOnlyNote;
    return true;
  });

  const handleSendMessage = (alsoResolve = false) => {
    if (!messageBody.trim()) return;
    const isInternal = composerMode === 'internal';
    const res = replySupportTicket(ticket.id, messageBody, isInternal);
    if (res.ok) {
      setMessageBody('');
      if (alsoResolve && !isInternal) {
        updateSupportTicketStatus(ticket.id, 'resolved');
      }
    }
  };

  return (
    <PageSurface>
      <PageHeader
        eyebrow="مدیریت پلتفرم · میزکار رسیدگی به تیکت"
        title={ticket.subject}
        subtitle="رسیدگی کامل، مدیریت وضعیت و اولویت، ثبت یادداشت داخلی کارشناسان و مشاهده سوابق کاربر و سازمان مرتبط."
        backTo="/platform/support"
        backLabel="بازگشت به صف پشتیبانی"
        meta={
          <span className="inline-flex items-center gap-2 flex-wrap">
            <span dir="ltr" className="font-mono text-[12px] font-semibold">
              {ticket.ticketNumber}
            </span>
            <OceanStatusBadge tone={statusPres.tone} label={statusPres.label} />
            <OceanStatusBadge tone={priorityPres.tone} label={`اولویت ${priorityPres.label}`} />
          </span>
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {agentActions.canClaimUnassigned && (
              <OceanButton
                variant="primary"
                icon={<UserCheck className="w-4 h-4" />}
                onClick={() => claimSupportTicket(ticket.id)}
              >
                پذیرش تیکت توسط من
              </OceanButton>
            )}
            {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
              <OceanButton
                variant="secondary"
                icon={<CheckCircle2 className="w-4 h-4" />}
                onClick={() => updateSupportTicketStatus(ticket.id, 'resolved')}
              >
                علامت‌گذاری حل‌شده
              </OceanButton>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        {/* Main Column: Conversation Thread + Rich Composer */}
        <div className="xl:col-span-2 space-y-5">
          <OceanPanel
            title="تاریخچه گفتگو و یادداشت‌ها"
            subtitle={`${toPersianDigits(ticket.messages.length)} پیام ثبت‌شده · آخرین به‌روزرسانی: ${ticket.updatedAtJalali}`}
            actions={
              <OceanSegmentedTabs
                ariaLabel="فیلتر پیام‌های تیکت"
                activeId={threadFilter}
                onChange={(id) => setThreadFilter(id as 'all' | 'public' | 'internal')}
                tabs={[
                  { id: 'all', label: 'همه', count: ticket.messages.length },
                  {
                    id: 'public',
                    label: 'مکالمات رسمی',
                    count: ticket.messages.filter((m) => !m.isStaffOnlyNote).length,
                  },
                  {
                    id: 'internal',
                    label: 'یادداشت‌های داخلی',
                    count: ticket.messages.filter((m) => m.isStaffOnlyNote).length,
                  },
                ]}
              />
            }
          >
            <div className="space-y-3">
              {visibleMessages.length === 0 ? (
                <p className="text-[13px] text-[var(--tadbir-text-muted)] text-center py-6">
                  پیامی در این فیلتر ثبت نشده است.
                </p>
              ) : (
                visibleMessages.map((m) => {
                  const isStaff = m.authorRole !== 'customer';
                  return (
                    <div
                      key={m.id}
                      className={`rounded-[16px] p-4 border text-[13px] space-y-2 ${
                        m.isStaffOnlyNote
                          ? 'bg-[var(--tadbir-warning-bg)] border-[var(--tadbir-warning-border)]'
                          : isStaff
                            ? 'bg-[var(--tadbir-primary-subtle)]/45 border-[var(--tadbir-primary-border)]'
                            : 'bg-[var(--tadbir-surface-subtle)]/65 border-[var(--tadbir-border-subtle)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[var(--tadbir-text-primary)]">
                            {m.authorName}
                          </span>
                          {m.isStaffOnlyNote ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-[var(--tadbir-warning-fg)]">
                              <Lock className="w-3 h-3" /> یادداشت داخلی تیم پشتیبانی
                            </span>
                          ) : isStaff ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)]">
                              کارشناس پشتیبانی
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-white/80 dark:bg-white/10 text-[var(--tadbir-text-secondary)]">
                              درخواست‌کننده
                            </span>
                          )}
                        </div>
                        <span className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {m.createdAtJalali}
                        </span>
                      </div>
                      <p className="text-[var(--tadbir-text-secondary)] leading-relaxed whitespace-pre-line">
                        {m.body}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </OceanPanel>

          {/* Advanced Composer */}
          <OceanPanel
            title="ارسال پاسخ یا یادداشت داخلی"
            subtitle="نوع پیام را انتخاب کنید و در صورت نیاز از پاسخ‌های آماده استفاده نمایید."
            actions={
              <OceanSegmentedTabs
                ariaLabel="نوع پیام ارسالی"
                activeId={composerMode}
                onChange={(id) => setComposerMode(id as 'public' | 'internal')}
                tabs={[
                  { id: 'public', label: 'پاسخ رسمی به کاربر' },
                  { id: 'internal', label: 'یادداشت داخلی کارشناسان' },
                ]}
              />
            }
          >
            <div className="space-y-3.5">
              {composerMode === 'public' && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11.5px] text-[var(--tadbir-text-muted)] inline-flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                    پاسخ‌های آماده:
                  </span>
                  {CANNED_RESPONSES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setMessageBody(c.text)}
                      className="px-2.5 py-1 rounded-[10px] text-[11.5px] font-medium border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/65 hover:border-[var(--tadbir-primary-border)] hover:text-[var(--tadbir-primary-text)] transition-colors cursor-pointer"
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              )}

              <OceanField
                label={
                  composerMode === 'public'
                    ? 'متن پاسخ رسمی (برای کاربر ارسال و نمایش داده می‌شود)'
                    : 'متن یادداشت داخلی (فقط برای کارشناسان پشتیبانی قابل مشاهده است)'
                }
                htmlFor="ticket-workspace-composer"
              >
                <OceanTextarea
                  id="ticket-workspace-composer"
                  rows={4}
                  value={messageBody}
                  onChange={(e) => setMessageBody(e.target.value)}
                  placeholder={
                    composerMode === 'public'
                      ? 'پاسخ شفاف و کامل برای کاربر بنویسید...'
                      : 'گزارش فنی یا یادداشت محرمانه برای تیم پشتیبانی...'
                  }
                />
              </OceanField>

              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <span className="text-[12px] text-[var(--tadbir-text-muted)] inline-flex items-center gap-1.5">
                  {composerMode === 'internal' ? (
                    <>
                      <Lock className="w-3.5 h-3.5 text-[var(--tadbir-warning-fg)]" />
                      این یادداشت به درخواست‌کننده نمایش داده نمی‌شود.
                    </>
                  ) : (
                    <>
                      <MessageSquare className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                      پس از ارسال، اعلان پاسخ برای درخواست‌کننده ارسال می‌شود.
                    </>
                  )}
                </span>

                <div className="flex items-center gap-2">
                  {composerMode === 'public' && (
                    <OceanButton
                      variant="secondary"
                      disabled={!messageBody.trim() || !agentActions.canReplyCustomer}
                      icon={<CheckCircle2 className="w-4 h-4" />}
                      onClick={() => handleSendMessage(true)}
                    >
                      ارسال و حل‌شده
                    </OceanButton>
                  )}
                  <OceanButton
                    variant="primary"
                    disabled={
                      !messageBody.trim() ||
                      (composerMode === 'public'
                        ? !agentActions.canReplyCustomer
                        : !agentActions.canAddStaffNote)
                    }
                    icon={
                      composerMode === 'internal' ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )
                    }
                    onClick={() => handleSendMessage(false)}
                  >
                    {composerMode === 'internal' ? 'ثبت یادداشت داخلی' : 'ارسال پاسخ رسمی'}
                  </OceanButton>
                </div>
              </div>
            </div>
          </OceanPanel>
        </div>

        {/* Side Column: Ticket Controls + Requester / Org Context */}
        <div className="space-y-5">
          <OceanPanel title="مدیریت و تنظیمات تیکت">
            <div className="space-y-4">
              <OceanField label="وضعیت رسیدگی" htmlFor="td-status">
                <OceanSelect
                  id="td-status"
                  value={ticket.status}
                  onChange={(e) =>
                    updateSupportTicketStatus(ticket.id, e.target.value as SupportTicket['status'])
                  }
                  options={[
                    { value: 'open', label: 'باز' },
                    { value: 'in_progress', label: 'در حال بررسی' },
                    { value: 'waiting_customer', label: 'در انتظار پاسخ کاربر' },
                    { value: 'resolved', label: 'حل‌شده' },
                    { value: 'closed', label: 'بسته‌شده' },
                  ]}
                />
              </OceanField>

              <OceanField label="اولویت تیکت" htmlFor="td-priority">
                <OceanSelect
                  id="td-priority"
                  value={ticket.priority}
                  onChange={(e) =>
                    updateSupportTicketPriority(
                      ticket.id,
                      e.target.value as SupportTicket['priority']
                    )
                  }
                  options={[
                    { value: 'low', label: 'کم' },
                    { value: 'normal', label: 'عادی' },
                    { value: 'high', label: 'بالا' },
                    { value: 'urgent', label: 'بحرانی' },
                  ]}
                />
              </OceanField>

              <OceanField label="دسته‌بندی موضوع" htmlFor="td-category">
                <OceanSelect
                  id="td-category"
                  value={ticket.category}
                  onChange={(e) =>
                    updateSupportTicketCategory(
                      ticket.id,
                      e.target.value as SupportTicket['category']
                    )
                  }
                  options={[
                    { value: 'billing', label: getTicketCategoryLabel('billing') },
                    { value: 'access', label: getTicketCategoryLabel('access') },
                    { value: 'technical', label: getTicketCategoryLabel('technical') },
                    { value: 'workspace', label: getTicketCategoryLabel('workspace') },
                  ]}
                />
              </OceanField>

              <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] space-y-2.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="text-[var(--tadbir-text-muted)]">کارشناس مسئول فعلی</span>
                  <strong className="text-[var(--tadbir-text-primary)]">
                    {ticket.assignedAgentName ?? 'تخصیص‌نیافته'}
                  </strong>
                </div>

                {agentActions.canManagerReassign && (
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <OceanSelect
                        id="td-reassign"
                        size="sm"
                        value={reassignAgentId}
                        onChange={(e) => setReassignAgentId(e.target.value)}
                        options={SUPPORT_AGENTS}
                      />
                    </div>
                    <OceanButton
                      variant="secondary"
                      size="sm"
                      icon={<UserCog className="w-3.5 h-3.5" />}
                      onClick={() => {
                        const found = SUPPORT_AGENTS.find((a) => a.value === reassignAgentId);
                        reassignSupportTicket(
                          ticket.id,
                          reassignAgentId,
                          found?.label.split(' (')[0] ?? 'کارشناس پشتیبانی'
                        );
                      }}
                    >
                      ارجاع
                    </OceanButton>
                  </div>
                )}
              </div>
            </div>
          </OceanPanel>

          <OceanPanel title="اطلاعات درخواست‌کننده و سازمان">
            <div className="space-y-3 text-[13px]">
              <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)]/65 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--tadbir-text-primary)]">
                    <User className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                    {ticket.requesterName}
                  </span>
                  {matchedUser && (
                    <OceanButton
                      variant="ghost"
                      size="xs"
                      icon={<ExternalLink className="w-3.5 h-3.5" />}
                      onClick={() => navigate(`/platform/users/${matchedUser.id}`)}
                    >
                      پرونده
                    </OceanButton>
                  )}
                </div>
                <p dir="ltr" className="text-[12px] font-mono text-[var(--tadbir-text-muted)] text-right">
                  {ticket.requesterEmail}
                </p>
              </div>

              {ticket.organizationName && (
                <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)]/65 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--tadbir-text-primary)]">
                      <Building2 className="w-4 h-4 text-[var(--tadbir-info-fg)]" />
                      {ticket.organizationName}
                    </span>
                    {matchedOrg && (
                      <OceanButton
                        variant="ghost"
                        size="xs"
                        icon={<ExternalLink className="w-3.5 h-3.5" />}
                        onClick={() => navigate(`/platform/organizations/${matchedOrg.id}`)}
                      >
                        سازمان
                      </OceanButton>
                    )}
                  </div>
                  {matchedOrg && (
                    <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                      طرح: {matchedOrg.subscriptionPlanName}
                    </p>
                  )}
                </div>
              )}

              {relatedOrders.length > 0 && (
                <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] space-y-2">
                  <p className="text-[12px] font-semibold text-[var(--tadbir-text-muted)]">
                    سفارش‌های مرتبط اخیر
                  </p>
                  {relatedOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-[10px] border border-[var(--tadbir-border-subtle)] px-3 py-2 text-[12px] flex items-center justify-between"
                    >
                      <span dir="ltr" className="font-mono font-medium">
                        {ord.orderNumber}
                      </span>
                      <span className="tabular-nums text-[var(--tadbir-text-secondary)]">
                        {formatToman(ord.finalAmountToman)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </OceanPanel>
        </div>
      </div>
    </PageSurface>
  );
};
