import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Building2,
  CreditCard,
  Edit3,
  ExternalLink,
  KeyRound,
  Layers,
  LifeBuoy,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { formatToman, toPersianDigits } from '../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanConfirmDialog, OceanDialog } from '../../shared/ocean-ui/OceanOverlays';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import {
  getDocumentStatusPresentation,
  getOrderStatusPresentation,
  getSubscriptionStatusPresentation,
  getTicketCategoryLabel,
  getTicketPriorityPresentation,
  getTicketStatusPresentation,
} from './platformModel';

type UserDetailTab = 'overview' | 'orgs_workspaces' | 'billing' | 'tickets';

export const PlatformUserDetailPage: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const {
    platformUsers,
    organizations,
    orgMembers,
    workspaces,
    subscriptions,
    orders,
    payments,
    documents,
    supportTickets,
    sessions,
    plans,
    updatePlatformUser,
    togglePlatformUserStatus,
    togglePlatformUserMfa,
    revokePlatformUserSessions,
    revokeSessionById,
  } = useTadbir();

  const targetUser = useMemo(
    () => platformUsers.find((u) => u.id === userId) ?? null,
    [platformUsers, userId]
  );

  const [activeTab, setActiveTab] = useState<UserDetailTab>('overview');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [suspendConfirmOpen, setSuspendConfirmOpen] = useState(false);
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false);

  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    jobTitle: '',
    roleLabel: 'کاربر عادی',
    personalPlan: 'رایگان شخصی',
    mfaEnabled: false,
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  const personalPlanOptions = useMemo(() => {
    const names = Array.from(
      new Set([
        'رایگان شخصی',
        'حرفه‌ای شخصی',
        ...plans.filter((p) => p.targetOwner === 'personal').map((p) => p.name),
      ])
    );
    return names.map((name) => ({ value: name, label: name }));
  }, [plans]);

  const userMemberships = useMemo(() => {
    if (!targetUser) return [];
    const emailLower = targetUser.email.toLowerCase();
    return orgMembers.filter(
      (m) => m.email.toLowerCase() === emailLower || m.userId === targetUser.id
    );
  }, [orgMembers, targetUser]);

  const userOrganizations = useMemo(() => {
    const ids = new Set(userMemberships.map((m) => m.organizationId));
    return organizations.filter((o) => ids.has(o.id));
  }, [organizations, userMemberships]);

  const userWorkspaces = useMemo(() => {
    if (!targetUser) return [];
    const orgIds = new Set(userOrganizations.map((o) => o.id));
    return workspaces.filter(
      (w) =>
        (w.ownerType === 'organization' && orgIds.has(w.ownerId)) ||
        (w.ownerType === 'personal' && targetUser.email === 'sara.rezaei@tadbir.ir')
    );
  }, [workspaces, userOrganizations, targetUser]);

  const userSubscriptions = useMemo(() => {
    if (!targetUser) return [];
    const orgIds = new Set(userOrganizations.map((o) => o.id));
    return subscriptions.filter(
      (s) =>
        (s.ownerType === 'organization' && orgIds.has(s.ownerId)) ||
        (s.ownerType === 'personal' &&
          (s.ownerId === targetUser.id || targetUser.email === 'sara.rezaei@tadbir.ir'))
    );
  }, [subscriptions, userOrganizations, targetUser]);

  const userOrders = useMemo(() => {
    if (!targetUser) return [];
    const orgNames = new Set(userOrganizations.map((o) => o.name));
    return orders.filter(
      (o) =>
        orgNames.has(o.ownerName) ||
        o.ownerName.includes(targetUser.fullName) ||
        (o.ownerType === 'personal' && targetUser.email === 'sara.rezaei@tadbir.ir')
    );
  }, [orders, userOrganizations, targetUser]);

  const userPayments = useMemo(() => {
    const orderIds = new Set(userOrders.map((o) => o.id));
    return payments.filter((p) => orderIds.has(p.orderId));
  }, [payments, userOrders]);

  const userDocuments = useMemo(() => {
    if (!targetUser) return [];
    const orgNames = new Set(userOrganizations.map((o) => o.name));
    return documents.filter(
      (d) =>
        orgNames.has(d.ownerName) ||
        d.ownerName.includes(targetUser.fullName)
    );
  }, [documents, userOrganizations, targetUser]);

  const userTickets = useMemo(() => {
    if (!targetUser) return [];
    const emailLower = targetUser.email.toLowerCase();
    return supportTickets.filter(
      (t) =>
        t.requesterEmail.toLowerCase() === emailLower ||
        t.requesterName === targetUser.fullName
    );
  }, [supportTickets, targetUser]);

  const totalPaidToman = useMemo(
    () =>
      userOrders
        .filter((o) => o.status === 'paid')
        .reduce((acc, o) => acc + o.finalAmountToman, 0),
    [userOrders]
  );

  if (!targetUser) {
    return (
      <PageSurface>
        <PageHeader
          eyebrow="مدیریت پلتفرم · کاربران"
          title="کاربر مورد نظر یافت نشد"
          backTo="/platform/users"
          backLabel="بازگشت به فهرست کاربران"
        />
        <OceanPanel className="text-center py-10 space-y-3">
          <p className="text-[14px] text-[var(--tadbir-text-secondary)]">
            حساب کاربری با این شناسه در فهرست کاربران پلتفرم وجود ندارد.
          </p>
          <OceanButton variant="primary" onClick={() => navigate('/platform/users')}>
            بازگشت به فهرست کاربران
          </OceanButton>
        </OceanPanel>
      </PageSurface>
    );
  }

  const openEditModal = () => {
    setEditForm({
      fullName: targetUser.fullName,
      email: targetUser.email,
      phone: targetUser.phone ?? '',
      jobTitle: targetUser.jobTitle ?? '',
      roleLabel: targetUser.roleLabel ?? 'کاربر عادی',
      personalPlan: targetUser.personalPlan,
      mfaEnabled: targetUser.mfaEnabled,
    });
    setEditErrors({});
    setEditModalOpen(true);
  };

  const handleSaveEdit = () => {
    const errs: Record<string, string> = {};
    if (editForm.fullName.trim().length < 2) {
      errs.fullName = 'نام و نام خانوادگی باید حداقل ۲ کاراکتر باشد.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.email.trim())) {
      errs.email = 'نشانی ایمیل معتبر نیست.';
    }
    if (Object.keys(errs).length > 0) {
      setEditErrors(errs);
      return;
    }
    const res = updatePlatformUser(targetUser.id, {
      fullName: editForm.fullName.trim(),
      email: editForm.email.trim().toLowerCase(),
      phone: editForm.phone.trim(),
      jobTitle: editForm.jobTitle.trim(),
      roleLabel: editForm.roleLabel,
      personalPlan: editForm.personalPlan,
      mfaEnabled: editForm.mfaEnabled,
    });
    if (res.ok) setEditModalOpen(false);
  };

  return (
    <PageSurface>
      <PageHeader
        eyebrow="مدیریت پلتفرم · پرونده جامع کاربر"
        title={targetUser.fullName}
        subtitle="نمای ۳۶۰ درجه حساب کاربری شامل وضعیت امنیتی، سازمان‌ها، فضاهای کاری، اشتراک‌ها، تاریخچه پرداخت‌ها و تیکت‌های پشتیبانی."
        backTo="/platform/users"
        backLabel="بازگشت به کاربران پلتفرم"
        meta={
          <span className="inline-flex items-center gap-2">
            <span dir="ltr" className="font-mono text-[12px]">
              {targetUser.email}
            </span>
            <OceanStatusBadge
              tone={targetUser.status === 'active' ? 'success' : 'danger'}
              label={targetUser.status === 'active' ? 'فعال' : 'معلق'}
            />
          </span>
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <OceanButton
              variant="secondary"
              icon={<Edit3 className="w-4 h-4" />}
              onClick={openEditModal}
            >
              ویرایش مشخصات
            </OceanButton>
            <OceanButton
              variant="secondary"
              icon={<KeyRound className="w-4 h-4" />}
              onClick={() => togglePlatformUserMfa(targetUser.id)}
            >
              {targetUser.mfaEnabled ? 'غیرفعال‌سازی MFA' : 'فعال‌سازی MFA'}
            </OceanButton>
            <OceanButton
              variant={targetUser.status === 'active' ? 'danger' : 'primary'}
              icon={
                targetUser.status === 'active' ? (
                  <UserX className="w-4 h-4" />
                ) : (
                  <UserCheck className="w-4 h-4" />
                )
              }
              onClick={() => setSuspendConfirmOpen(true)}
            >
              {targetUser.status === 'active' ? 'تعلیق حساب' : 'رفع تعلیق'}
            </OceanButton>
          </div>
        }
      />

      {/* Executive Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>سازمان‌ها و فضاها</span>
            <Building2 className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(Math.max(userOrganizations.length, targetUser.organizationsCount))} سازمان ·{' '}
            {toPersianDigits(userWorkspaces.length)} فضا
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            طرح شخصی: {targetUser.personalPlan}
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>مجموع پرداخت‌های مرتبط</span>
            <CreditCard className="w-4 h-4 text-[var(--tadbir-success-fg)]" />
          </div>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {formatToman(totalPaidToman)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            {toPersianDigits(userOrders.length)} سفارش · {toPersianDigits(userDocuments.length)} سند مالی
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>تیکت‌های پشتیبانی</span>
            <LifeBuoy className="w-4 h-4 text-[var(--tadbir-warning-fg)]" />
          </div>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(userTickets.length)} تیکت
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            {toPersianDigits(
              userTickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed').length
            )}{' '}
            مورد در جریان
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>امنیت و احراز هویت</span>
            <ShieldCheck className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <div className="pt-0.5 flex items-center gap-2">
            <OceanStatusBadge
              tone={targetUser.mfaEnabled ? 'success' : 'warning'}
              label={targetUser.mfaEnabled ? 'MFA فعال' : 'MFA غیرفعال'}
            />
          </div>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
            آخرین ورود: {targetUser.lastLoginJalali}
          </p>
        </OceanWidget>
      </div>

      {/* White-Box Capsule Tabs */}
      <div className="flex justify-start">
        <OceanSegmentedTabs
          ariaLabel="بخش‌های پرونده کاربر"
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as UserDetailTab)}
          tabs={[
            { id: 'overview', label: 'اطلاعات و امنیت' },
            {
              id: 'orgs_workspaces',
              label: 'سازمان‌ها و فضاهای کاری',
              count: userOrganizations.length + userWorkspaces.length,
            },
            {
              id: 'billing',
              label: 'اشتراک‌ها و تاریخچه پرداخت‌ها',
              count: userOrders.length,
            },
            {
              id: 'tickets',
              label: 'تیکت‌های پشتیبانی',
              count: userTickets.length,
            },
          ]}
        />
      </div>

      {/* Tab 1: Overview & Security */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <OceanPanel
            title="مشخصات هویتی و تماس"
            subtitle="اطلاعات ثبت‌شده حساب کاربری در پلتفرم"
            actions={
              <OceanButton variant="ghost" size="sm" onClick={openEditModal}>
                ویرایش
              </OceanButton>
            }
          >
            <div className="divide-y divide-[var(--tadbir-border-subtle)] text-[13px]">
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[var(--tadbir-text-muted)]">نام و نام خانوادگی</span>
                <strong className="text-[var(--tadbir-text-primary)]">{targetUser.fullName}</strong>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[var(--tadbir-text-muted)] inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> ایمیل
                </span>
                <span dir="ltr" className="font-mono text-[12.5px] text-[var(--tadbir-text-primary)]">
                  {targetUser.email}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[var(--tadbir-text-muted)] inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" /> شماره تماس
                </span>
                <span className="tabular-nums text-[var(--tadbir-text-primary)]">
                  {targetUser.phone || 'ثبت نشده'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[var(--tadbir-text-muted)]">نقش و سمت شغلی</span>
                <span className="font-medium text-[var(--tadbir-text-primary)]">
                  {targetUser.roleLabel ?? 'کاربر عادی'}
                  {targetUser.jobTitle ? ` · ${targetUser.jobTitle}` : ''}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[var(--tadbir-text-muted)]">طرح اشتراک شخصی</span>
                <strong className="text-[var(--tadbir-text-primary)]">{targetUser.personalPlan}</strong>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-[var(--tadbir-text-muted)]">تاریخ عضویت</span>
                <span className="tabular-nums text-[var(--tadbir-text-primary)]">
                  {targetUser.createdAtJalali ?? '۱۴۰۳/۰۶/۱۲'}
                </span>
              </div>
            </div>
          </OceanPanel>

          <OceanPanel
            title="نشست‌های فعال و کنترل امنیتی"
            subtitle="مدیریت نشست‌های متصل به حساب و الزام تأیید دومرحله‌ای"
            actions={
              <OceanButton
                variant="secondary"
                size="sm"
                icon={<LogOut className="w-3.5 h-3.5" />}
                onClick={() => setRevokeConfirmOpen(true)}
              >
                خاتمه همه نشست‌ها
              </OceanButton>
            }
          >
            <div className="space-y-3">
              {sessions.length === 0 ? (
                <p className="text-[13px] text-[var(--tadbir-text-muted)] py-6 text-center">
                  نشست فعالی برای این حساب ثبت نشده است.
                </p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                        {s.device}
                      </p>
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                        {s.location} · <span dir="ltr" className="font-mono">{s.ipAddress}</span> ·{' '}
                        {s.lastActiveJalali}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {s.isCurrent ? (
                        <OceanStatusBadge tone="info" label="نشست جاری" />
                      ) : (
                        <OceanButton
                          variant="ghost"
                          size="xs"
                          onClick={() => revokeSessionById(s.id)}
                        >
                          لغو نشست
                        </OceanButton>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </OceanPanel>
        </div>
      )}

      {/* Tab 2: Organizations & Workspaces */}
      {activeTab === 'orgs_workspaces' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <OceanPanel
            title="عضویت در سازمان‌ها"
            subtitle="سازمان‌هایی که این کاربر در آن‌ها نقش فعال دارد"
          >
            {userOrganizations.length === 0 ? (
              <p className="text-[13px] text-[var(--tadbir-text-muted)] py-6 text-center">
                این کاربر عضو هیچ سازمانی نیست و تنها از حساب شخصی استفاده می‌کند.
              </p>
            ) : (
              <div className="space-y-2.5">
                {userOrganizations.map((org) => {
                  const membership = userMemberships.find((m) => m.organizationId === org.id);
                  return (
                    <div
                      key={org.id}
                      className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 flex items-center justify-between gap-3 hover:border-[var(--tadbir-primary-border)] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <strong className="text-[13.5px] text-[var(--tadbir-text-primary)]">
                            {org.name}
                          </strong>
                          <OceanStatusBadge
                            tone={org.status === 'active' ? 'success' : 'danger'}
                            label={org.status === 'active' ? 'فعال' : 'معلق'}
                          />
                        </div>
                        <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
                          نقش: {membership?.roleTitle ?? org.myRoleTitle} · طرح: {org.subscriptionPlanName}
                        </p>
                      </div>
                      <OceanButton
                        variant="secondary"
                        size="xs"
                        icon={<ExternalLink className="w-3.5 h-3.5" />}
                        onClick={() => navigate(`/platform/organizations/${org.id}`)}
                      >
                        جزئیات سازمان
                      </OceanButton>
                    </div>
                  );
                })}
              </div>
            )}
          </OceanPanel>

          <OceanPanel
            title="فضاهای کاری مرتبط"
            subtitle="فضاهای کاری شخصی و سازمانی در دسترس این کاربر"
          >
            {userWorkspaces.length === 0 ? (
              <p className="text-[13px] text-[var(--tadbir-text-muted)] py-6 text-center">
                فضای کاری اختصاصی برای نمایش ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2.5">
                {userWorkspaces.map((ws) => (
                  <div
                    key={ws.id}
                    className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0" />
                        <strong className="text-[13px] text-[var(--tadbir-text-primary)] truncate">
                          {ws.name}
                        </strong>
                      </div>
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
                        {ws.ownerName} · {toPersianDigits(ws.activatedModuleKeys.length)} ماژول فعال ·{' '}
                        {toPersianDigits(ws.memberCount)} عضو
                      </p>
                    </div>
                    <OceanStatusBadge
                      tone={ws.ownerType === 'personal' ? 'neutral' : 'info'}
                      label={ws.ownerType === 'personal' ? 'شخصی' : 'سازمانی'}
                    />
                  </div>
                ))}
              </div>
            )}
          </OceanPanel>
        </div>
      )}

      {/* Tab 3: Subscriptions & Payment History */}
      {activeTab === 'billing' && (
        <div className="space-y-5">
          <OceanPanel
            title="اشتراک‌های مرتبط"
            subtitle="طرح‌های اشتراک شخصی و سازمانی متصل به این کاربر"
          >
            {userSubscriptions.length === 0 ? (
              <p className="text-[13px] text-[var(--tadbir-text-muted)] py-4 text-center">
                اشتراک پولی فعالی ثبت نشده است (طرح شخصی: {targetUser.personalPlan}).
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {userSubscriptions.map((sub) => {
                  const st = getSubscriptionStatusPresentation(sub.status);
                  return (
                    <div
                      key={sub.id}
                      className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/45 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-[13.5px] text-[var(--tadbir-text-primary)]">
                          {sub.planName}
                        </strong>
                        <OceanStatusBadge tone={st.tone} label={st.label} />
                      </div>
                      <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                        مالک: {sub.ownerName} ({sub.ownerType === 'personal' ? 'شخصی' : 'سازمانی'})
                      </p>
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                        شروع: {sub.startsAtJalali} · انقضا: {sub.endsAtJalali ?? 'بدون انقضا'}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </OceanPanel>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <OceanPanel title="تاریخچه سفارش‌ها و پرداخت‌ها">
              {userOrders.length === 0 ? (
                <p className="text-[13px] text-[var(--tadbir-text-muted)] py-6 text-center">
                  سفارشی برای این کاربر ثبت نشده است.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {userOrders.map((ord) => {
                    const st = getOrderStatusPresentation(ord.status);
                    const matchingPayment = userPayments.find((p) => p.orderId === ord.id);
                    return (
                      <div
                        key={ord.id}
                        className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">
                            <span dir="ltr" className="font-mono">{ord.orderNumber}</span> · {ord.planName}
                          </p>
                          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                            {ord.createdAtJalali} · مبلغ: {formatToman(ord.finalAmountToman)}
                            {matchingPayment ? ` · پیگیری: ${matchingPayment.referenceCode}` : ''}
                          </p>
                        </div>
                        <OceanStatusBadge tone={st.tone} label={st.label} />
                      </div>
                    );
                  })}
                </div>
              )}
            </OceanPanel>

            <OceanPanel title="اسناد مالی و صورت‌حساب‌ها">
              {userDocuments.length === 0 ? (
                <p className="text-[13px] text-[var(--tadbir-text-muted)] py-6 text-center">
                  سند مالی صادرشده‌ای وجود ندارد.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {userDocuments.map((doc) => {
                    const st = getDocumentStatusPresentation(doc.status);
                    return (
                      <div
                        key={doc.id}
                        className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">
                            <span dir="ltr" className="font-mono">{doc.documentNumber}</span>
                          </p>
                          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                            {doc.issuedAtJalali} · {formatToman(doc.finalAmountToman)}
                          </p>
                        </div>
                        <OceanStatusBadge tone={st.tone} label={st.label} />
                      </div>
                    );
                  })}
                </div>
              )}
            </OceanPanel>
          </div>
        </div>
      )}

      {/* Tab 4: Support Tickets */}
      {activeTab === 'tickets' && (
        <OceanPanel
          title="تیکت‌های پشتیبانی کاربر"
          subtitle="تمامی درخواست‌های پشتیبانی ثبت‌شده توسط این کاربر"
        >
          {userTickets.length === 0 ? (
            <p className="text-[13px] text-[var(--tadbir-text-muted)] py-8 text-center">
              تیکتی توسط این کاربر ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-2.5">
              {userTickets.map((t) => {
                const st = getTicketStatusPresentation(t.status);
                const pr = getTicketPriorityPresentation(t.priority);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => navigate(`/platform/support/${t.id}`)}
                    className="w-full text-right rounded-[14px] border border-[var(--tadbir-border-subtle)] hover:border-[var(--tadbir-primary-border)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">
                        <span dir="ltr" className="font-mono text-[12px] text-[var(--tadbir-primary-text)] ml-2">
                          {t.ticketNumber}
                        </span>
                        {t.subject}
                      </p>
                      <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
                        دسته‌بندی: {getTicketCategoryLabel(t.category)} · مسئول:{' '}
                        {t.assignedAgentName ?? 'تخصیص‌نیافته'} · آخرین به‌روزرسانی: {t.updatedAtJalali}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <OceanStatusBadge tone={pr.tone} label={pr.label} />
                      <OceanStatusBadge tone={st.tone} label={st.label} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </OceanPanel>
      )}

      {/* Lightweight Quick Edit Modal */}
      <OceanDialog
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="ویرایش مشخصات کاربر"
        maxWidthClass="max-w-xl"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setEditModalOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleSaveEdit}>
              ذخیره تغییرات
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <OceanField label="نام و نام خانوادگی" htmlFor="edit-u-name" required error={editErrors.fullName}>
              <OceanInput
                id="edit-u-name"
                value={editForm.fullName}
                onChange={(e) => setEditForm((s) => ({ ...s, fullName: e.target.value }))}
                hasError={Boolean(editErrors.fullName)}
              />
            </OceanField>
            <OceanField label="نشانی ایمیل" htmlFor="edit-u-email" required error={editErrors.email}>
              <OceanInput
                id="edit-u-email"
                type="email"
                dir="ltr"
                className="text-right"
                value={editForm.email}
                onChange={(e) => setEditForm((s) => ({ ...s, email: e.target.value }))}
                hasError={Boolean(editErrors.email)}
              />
            </OceanField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <OceanField label="شماره تماس" htmlFor="edit-u-phone">
              <OceanInput
                id="edit-u-phone"
                value={editForm.phone}
                onChange={(e) => setEditForm((s) => ({ ...s, phone: e.target.value }))}
              />
            </OceanField>
            <OceanField label="سمت شغلی" htmlFor="edit-u-job">
              <OceanInput
                id="edit-u-job"
                value={editForm.jobTitle}
                onChange={(e) => setEditForm((s) => ({ ...s, jobTitle: e.target.value }))}
              />
            </OceanField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <OceanField label="نقش پلتفرم" htmlFor="edit-u-role">
              <OceanSelect
                id="edit-u-role"
                value={editForm.roleLabel}
                onChange={(e) => setEditForm((s) => ({ ...s, roleLabel: e.target.value }))}
                options={[
                  { value: 'کاربر عادی', label: 'کاربر عادی' },
                  { value: 'مدیر سازمان', label: 'مدیر سازمان' },
                  { value: 'کارشناس پشتیبانی', label: 'کارشناس پشتیبانی' },
                  { value: 'مدیر ارشد پلتفرم', label: 'مدیر ارشد پلتفرم' },
                ]}
              />
            </OceanField>
            <OceanField label="طرح شخصی" htmlFor="edit-u-plan">
              <OceanSelect
                id="edit-u-plan"
                value={editForm.personalPlan}
                onChange={(e) => setEditForm((s) => ({ ...s, personalPlan: e.target.value }))}
                options={personalPlanOptions}
              />
            </OceanField>
          </div>
          <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/60 p-3.5">
            <ToggleSwitch
              checked={editForm.mfaEnabled}
              onChange={(next) => setEditForm((s) => ({ ...s, mfaEnabled: next }))}
              label="تأیید دومرحله‌ای (MFA) فعال باشد"
            />
          </div>
        </div>
      </OceanDialog>

      <OceanConfirmDialog
        open={suspendConfirmOpen}
        onClose={() => setSuspendConfirmOpen(false)}
        onConfirm={() => togglePlatformUserStatus(targetUser.id)}
        danger={targetUser.status === 'active'}
        title={targetUser.status === 'active' ? 'تعلیق حساب کاربری' : 'رفع تعلیق حساب کاربری'}
        message={
          targetUser.status === 'active'
            ? `آیا از تعلیق حساب «${targetUser.fullName}» اطمینان دارید؟ دسترسی کاربر تا رفع تعلیق مسدود می‌شود.`
            : `آیا حساب «${targetUser.fullName}» مجدداً فعال شود؟`
        }
        confirmLabel={targetUser.status === 'active' ? 'تعلیق حساب' : 'فعال‌سازی مجدد'}
      />

      <OceanConfirmDialog
        open={revokeConfirmOpen}
        onClose={() => setRevokeConfirmOpen(false)}
        onConfirm={() => revokePlatformUserSessions(targetUser.id)}
        danger
        title="خاتمه تمام نشست‌های فعال"
        message={`تمام نشست‌های باز «${targetUser.fullName}» لغو شده و کاربر ناچار به ورود مجدد خواهد شد.`}
        confirmLabel="خاتمه نشست‌ها"
      />
    </PageSurface>
  );
};
