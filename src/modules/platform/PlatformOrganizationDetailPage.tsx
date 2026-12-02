import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Ban,
  Building2,
  CheckCircle2,
  CreditCard,
  Edit3,
  ExternalLink,
  HardDrive,
  Layers,
  Shield,
  Sparkles,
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
  OceanTextarea,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanConfirmDialog, OceanDialog } from '../../shared/ocean-ui/OceanOverlays';
import {
  getDocumentStatusPresentation,
  getOrderStatusPresentation,
  getSubscriptionStatusPresentation,
} from './platformModel';

type OrgDetailTab = 'members' | 'workspaces' | 'subscription' | 'billing';

export const PlatformOrganizationDetailPage: React.FC = () => {
  const { orgId } = useParams<{ orgId: string }>();
  const navigate = useNavigate();
  const {
    organizations,
    orgMembers,
    platformUsers,
    workspaces,
    subscriptions,
    orders,
    payments,
    documents,
    plans,
    updatePlatformOrganization,
    togglePlatformOrganizationStatus,
  } = useTadbir();

  const targetOrg = useMemo(
    () => organizations.find((o) => o.id === orgId) ?? null,
    [organizations, orgId]
  );

  const [activeTab, setActiveTab] = useState<OrgDetailTab>('members');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [statusConfirmOpen, setStatusConfirmOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    slug: '',
    description: '',
    subscriptionPlanCode: '',
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  const orgPlans = useMemo(
    () => plans.filter((p) => p.targetOwner === 'organization'),
    [plans]
  );

  const members = useMemo(
    () => (targetOrg ? orgMembers.filter((m) => m.organizationId === targetOrg.id) : []),
    [orgMembers, targetOrg]
  );

  const orgWorkspaces = useMemo(
    () =>
      targetOrg
        ? workspaces.filter((w) => w.ownerType === 'organization' && w.ownerId === targetOrg.id)
        : [],
    [workspaces, targetOrg]
  );

  const orgSubscription = useMemo(
    () =>
      targetOrg
        ? subscriptions.find(
            (s) => s.ownerType === 'organization' && s.ownerId === targetOrg.id
          )
        : undefined,
    [subscriptions, targetOrg]
  );

  const orgOrders = useMemo(
    () =>
      targetOrg
        ? orders.filter(
            (o) =>
              o.ownerType === 'organization' &&
              (o.ownerId === targetOrg.id || o.ownerName === targetOrg.name)
          )
        : [],
    [orders, targetOrg]
  );

  const orgPayments = useMemo(() => {
    const orderIds = new Set(orgOrders.map((o) => o.id));
    return payments.filter((p) => orderIds.has(p.orderId));
  }, [payments, orgOrders]);

  const orgDocuments = useMemo(
    () =>
      targetOrg
        ? documents.filter(
            (d) =>
              d.ownerName === targetOrg.name ||
              orgOrders.some((o) => o.orderNumber === d.orderNumber)
          )
        : [],
    [documents, targetOrg, orgOrders]
  );

  const totalPaidToman = useMemo(
    () => orgOrders.filter((o) => o.status === 'paid').reduce((a, o) => a + o.finalAmountToman, 0),
    [orgOrders]
  );

  const orgPlan = useMemo(() => {
    if (!targetOrg) return undefined;
    return plans.find(
      (p) =>
        (orgSubscription && p.code === orgSubscription.planCode) ||
        p.name === targetOrg.subscriptionPlanName
    );
  }, [plans, orgSubscription, targetOrg]);

  const orgLimits = useMemo(
    () =>
      orgPlan?.limits ?? {
        workspaces: 5,
        members: 25,
        activeProjects: 50,
        storageMb: 20480,
      },
    [orgPlan]
  );

  const resourceMetrics = useMemo(() => {
    if (!targetOrg) return [];
    const usedWorkspaces = Math.max(orgWorkspaces.length, targetOrg.workspaceCount);
    const usedMembers = Math.max(members.length, targetOrg.memberCount);
    const usedProjects = Math.min(orgLimits.activeProjects, Math.max(2, usedWorkspaces * 4 + 3));
    const usedStorageMb = Math.min(orgLimits.storageMb, Math.max(256, usedWorkspaces * 1200 + usedMembers * 180));
    const storageLimitGb = Math.max(1, Math.round((orgLimits.storageMb / 1024) * 10) / 10);
    const usedStorageGb = Math.round((usedStorageMb / 1024) * 10) / 10;
    return [
      {
        label: 'فضاهای کاری',
        used: usedWorkspaces,
        limit: orgLimits.workspaces,
        unit: 'فضا',
        icon: <Layers className="w-4 h-4 text-[var(--tadbir-primary-text)]" />,
      },
      {
        label: 'کاربران و اعضای فعال',
        used: usedMembers,
        limit: orgLimits.members,
        unit: 'نفر',
        icon: <Users className="w-4 h-4 text-[var(--tadbir-info-fg)]" />,
      },
      {
        label: 'پروژه‌های فعال',
        used: usedProjects,
        limit: orgLimits.activeProjects,
        unit: 'پروژه',
        icon: <Sparkles className="w-4 h-4 text-[var(--tadbir-success-fg)]" />,
      },
      {
        label: 'فضای ذخیره‌سازی',
        used: usedStorageGb,
        limit: storageLimitGb,
        unit: 'گیگابایت',
        icon: <HardDrive className="w-4 h-4 text-[var(--tadbir-warning-fg)]" />,
      },
    ];
  }, [orgLimits, orgWorkspaces.length, members.length, targetOrg]);

  if (!targetOrg) {
    return (
      <PageSurface>
        <PageHeader
          eyebrow="مدیریت پلتفرم · سازمان‌ها"
          title="سازمان مورد نظر یافت نشد"
          backTo="/platform/organizations"
          backLabel="بازگشت به فهرست سازمان‌ها"
        />
        <OceanPanel className="text-center py-10 space-y-3">
          <p className="text-[14px] text-[var(--tadbir-text-secondary)]">
            سازمانی با این شناسه در پلتفرم ثبت نشده است.
          </p>
          <OceanButton variant="primary" onClick={() => navigate('/platform/organizations')}>
            بازگشت به سازمان‌ها
          </OceanButton>
        </OceanPanel>
      </PageSurface>
    );
  }

  const subPres = getSubscriptionStatusPresentation(
    orgSubscription?.status ?? targetOrg.subscriptionStatus
  );

  const openEditModal = () => {
    setEditForm({
      name: targetOrg.name,
      slug: targetOrg.slug,
      description: targetOrg.description,
      subscriptionPlanCode:
        orgSubscription?.planCode ??
        orgPlans.find((p) => p.name === targetOrg.subscriptionPlanName)?.code ??
        orgPlans[0]?.code ??
        'ORG_FREE',
    });
    setEditErrors({});
    setEditModalOpen(true);
  };

  const handleSaveEdit = () => {
    const errs: Record<string, string> = {};
    if (editForm.name.trim().length < 3) errs.name = 'نام سازمان باید حداقل ۳ کاراکتر باشد.';
    if (!/^[a-z0-9-]{3,40}$/.test(editForm.slug.trim().toLowerCase())) {
      errs.slug = 'شناسه یکتا باید ۳ تا ۴۰ کاراکتر انگلیسی کوچک، عدد یا خط تیره باشد.';
    }
    if (Object.keys(errs).length > 0) {
      setEditErrors(errs);
      return;
    }
    const res = updatePlatformOrganization(targetOrg.id, {
      name: editForm.name,
      slug: editForm.slug,
      description: editForm.description,
      subscriptionPlanCode: editForm.subscriptionPlanCode,
    });
    if (res.ok) setEditModalOpen(false);
  };

  return (
    <PageSurface>
      <PageHeader
        eyebrow="مدیریت پلتفرم · پرونده جامع سازمان"
        title={targetOrg.name}
        subtitle={targetOrg.description || 'مشاهده کامل اعضا، نقش‌ها، فضاهای کاری، اشتراک، منابع مصرفی و تاریخچه پرداخت‌های سازمان.'}
        backTo="/platform/organizations"
        backLabel="بازگشت به سازمان‌های پلتفرم"
        meta={
          <span className="inline-flex items-center gap-2">
            <span dir="ltr" className="font-mono text-[12px]">
              @{targetOrg.slug}
            </span>
            <OceanStatusBadge
              tone={targetOrg.status === 'active' ? 'success' : 'danger'}
              label={targetOrg.status === 'active' ? 'فعال' : 'معلق'}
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
              ویرایش سازمان
            </OceanButton>
            <OceanButton
              variant={targetOrg.status === 'active' ? 'danger' : 'primary'}
              icon={
                targetOrg.status === 'active' ? (
                  <Ban className="w-4 h-4" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )
              }
              onClick={() => setStatusConfirmOpen(true)}
            >
              {targetOrg.status === 'active' ? 'تعلیق سازمان' : 'فعال‌سازی مجدد'}
            </OceanButton>
          </div>
        }
      />

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>اعضای سازمان</span>
            <Users className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(Math.max(members.length, targetOrg.memberCount))} نفر
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            {toPersianDigits(members.filter((m) => m.status === 'active').length)} عضو فعال در فهرست
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>فضاهای کاری</span>
            <Layers className="w-4 h-4 text-[var(--tadbir-info-fg)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(Math.max(orgWorkspaces.length, targetOrg.workspaceCount))} فضا
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            سقف طرح: {toPersianDigits(orgLimits.workspaces)} فضا
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>طرح اشتراک فعلی</span>
            <Building2 className="w-4 h-4 text-[var(--tadbir-warning-fg)]" />
          </div>
          <p className="text-[16px] font-bold text-[var(--tadbir-text-primary)]">
            {targetOrg.subscriptionPlanName}
          </p>
          <div>
            <OceanStatusBadge tone={subPres.tone} label={subPres.label} />
          </div>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>مجموع پرداخت‌ها</span>
            <CreditCard className="w-4 h-4 text-[var(--tadbir-success-fg)]" />
          </div>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {formatToman(totalPaidToman)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            {toPersianDigits(orgOrders.length)} سفارش · {toPersianDigits(orgDocuments.length)} سند
          </p>
        </OceanWidget>
      </div>

      {/* White-Box Capsule Tabs */}
      <div className="flex justify-start">
        <OceanSegmentedTabs
          ariaLabel="بخش‌های جزئیات سازمان"
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as OrgDetailTab)}
          tabs={[
            { id: 'members', label: 'کاربران و نقش‌ها', count: members.length },
            { id: 'workspaces', label: 'فضاهای کاری', count: orgWorkspaces.length },
            { id: 'subscription', label: 'اشتراک و منابع فعلی' },
            { id: 'billing', label: 'تاریخچه پرداخت‌ها', count: orgOrders.length },
          ]}
        />
      </div>

      {/* Tab 1: Organization Members & Roles */}
      {activeTab === 'members' && (
        <OceanPanel
          title="کاربران و نقش‌های سازمانی"
          subtitle="فهرست اعضای سازمان، نقش دسترسی و وضعیت فعالیت هر کاربر"
        >
          {members.length === 0 ? (
            <p className="text-[13px] text-[var(--tadbir-text-muted)] py-8 text-center">
              هنوز عضوی در جدول اعضای این سازمان ثبت نشده است.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-muted)]">
                    <th className="py-2.5 px-3 font-semibold">کاربر</th>
                    <th className="py-2.5 px-3 font-semibold">نقش سازمانی</th>
                    <th className="py-2.5 px-3 font-semibold">فضاهای کاری</th>
                    <th className="py-2.5 px-3 font-semibold">تاریخ عضویت</th>
                    <th className="py-2.5 px-3 font-semibold">وضعیت</th>
                    <th className="py-2.5 px-3 font-semibold">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                  {members.map((m) => {
                    const matchedUser = platformUsers.find(
                      (u) => u.email.toLowerCase() === m.email.toLowerCase()
                    );
                    return (
                      <tr key={m.id} className="hover:bg-[var(--tadbir-surface-hover)]/50">
                        <td className="py-3 px-3">
                          <p className="font-semibold text-[var(--tadbir-text-primary)]">{m.fullName}</p>
                          <p dir="ltr" className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)] text-right">
                            {m.email}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <div className="inline-flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                            <span>{m.roleTitle}</span>
                            {m.isOwner && <OceanStatusBadge tone="info" label="مالک" />}
                          </div>
                        </td>
                        <td className="py-3 px-3 tabular-nums">
                          {toPersianDigits(m.workspaceCount)} فضا
                        </td>
                        <td className="py-3 px-3 tabular-nums text-[var(--tadbir-text-secondary)]">
                          {m.joinedAtJalali}
                        </td>
                        <td className="py-3 px-3">
                          <OceanStatusBadge
                            tone={m.status === 'active' ? 'success' : 'danger'}
                            label={m.status === 'active' ? 'فعال' : 'معلق'}
                          />
                        </td>
                        <td className="py-3 px-3">
                          {matchedUser ? (
                            <OceanButton
                              variant="ghost"
                              size="xs"
                              icon={<ExternalLink className="w-3.5 h-3.5" />}
                              onClick={() => navigate(`/platform/users/${matchedUser.id}`)}
                            >
                              پرونده کاربر
                            </OceanButton>
                          ) : (
                            <span className="text-[11.5px] text-[var(--tadbir-text-muted)]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </OceanPanel>
      )}

      {/* Tab 2: Workspaces */}
      {activeTab === 'workspaces' && (
        <OceanPanel
          title="فضاهای کاری زیرمجموعه سازمان"
          subtitle="نمای فضاهای عملیاتی فعال و ماژول‌های روشن در هر فضا"
        >
          {orgWorkspaces.length === 0 ? (
            <p className="text-[13px] text-[var(--tadbir-text-muted)] py-8 text-center">
              فضای کاری ثبت‌شده‌ای برای این سازمان یافت نشد.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {orgWorkspaces.map((ws) => (
                <div
                  key={ws.id}
                  className="rounded-[16px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/40 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-[14px] text-[var(--tadbir-text-primary)]">
                      {ws.name}
                    </strong>
                    <OceanStatusBadge
                      tone={ws.status === 'active' ? 'success' : 'warning'}
                      label={ws.status === 'active' ? 'فعال' : 'محدودشده'}
                    />
                  </div>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                    {ws.description || 'فضای کاری عملیاتی سازمان'}
                  </p>
                  <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-secondary)] pt-1 border-t border-[var(--tadbir-border-subtle)] tabular-nums">
                    <span>{toPersianDigits(ws.memberCount)} عضو</span>
                    <span>{toPersianDigits(ws.activatedModuleKeys.length)} ماژول فعال</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </OceanPanel>
      )}

      {/* Tab 3: Subscription & Current Resources */}
      {activeTab === 'subscription' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <OceanPanel
            title="مشخصات اشتراک فعلی"
            subtitle="وضعیت قرارداد، دوره صورت‌حساب و زمان تمدید"
          >
            <div className="divide-y divide-[var(--tadbir-border-subtle)] text-[13px]">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">طرح فعال</span>
                <strong>{orgSubscription?.planName ?? targetOrg.subscriptionPlanName}</strong>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">وضعیت اشتراک</span>
                <OceanStatusBadge tone={subPres.tone} label={subPres.label} />
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">دوره صورت‌حساب</span>
                <span>
                  {orgSubscription?.period === 'annual'
                    ? 'سالانه'
                    : orgSubscription?.period === 'quarterly'
                      ? 'فصلی (۳ ماهه)'
                      : 'ماهانه'}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">تاریخ شروع</span>
                <span className="tabular-nums">{orgSubscription?.startsAtJalali ?? targetOrg.createdAtJalali}</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">تاریخ انقضا / تمدید</span>
                <span className="tabular-nums">{orgSubscription?.endsAtJalali ?? 'بدون انقضا'}</span>
              </div>
            </div>
            <div className="pt-4">
              <OceanButton variant="secondary" size="sm" className="w-full" onClick={openEditModal}>
                تغییر طرح اشتراک سازمان
              </OceanButton>
            </div>
          </OceanPanel>

          <OceanPanel
            className="lg:col-span-2"
            title="مصرف منابع و سهمیه‌های فعلی"
            subtitle="مقایسه میزان استفاده فعلی سازمان نسبت به سقف مجاز طرح اشتراک"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {resourceMetrics.map((m) => {
                const pct = m.limit > 0 ? Math.min(100, Math.round((m.used / m.limit) * 100)) : 0;
                const isHigh = pct >= 85;
                return (
                  <div
                    key={m.label}
                    className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/45 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--tadbir-text-primary)]">
                        {m.icon}
                        {m.label}
                      </span>
                      <span
                        className={`text-[12px] font-bold tabular-nums ${
                          isHigh ? 'text-[var(--tadbir-error-fg)]' : 'text-[var(--tadbir-text-secondary)]'
                        }`}
                      >
                        {toPersianDigits(pct)}٪
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--tadbir-border-subtle)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isHigh ? 'bg-[var(--tadbir-error-fg)]' : 'bg-[var(--tadbir-primary)]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
                      مصرف فعلی: <strong>{toPersianDigits(m.used.toLocaleString('en-US'))}</strong> از{' '}
                      {toPersianDigits(m.limit.toLocaleString('en-US'))} {m.unit}
                    </p>
                  </div>
                );
              })}
            </div>
          </OceanPanel>
        </div>
      )}

      {/* Tab 4: Payment & Billing History */}
      {activeTab === 'billing' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <OceanPanel title="تاریخچه سفارش‌ها و پرداخت‌ها">
            {orgOrders.length === 0 ? (
              <p className="text-[13px] text-[var(--tadbir-text-muted)] py-8 text-center">
                سفارش پرداختی برای این سازمان ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2.5">
                {orgOrders.map((ord) => {
                  const st = getOrderStatusPresentation(ord.status);
                  const pay = orgPayments.find((p) => p.orderId === ord.id);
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
                          {ord.createdAtJalali} · {formatToman(ord.finalAmountToman)}
                          {pay ? ` · پیگیری: ${pay.referenceCode}` : ''}
                        </p>
                      </div>
                      <OceanStatusBadge tone={st.tone} label={st.label} />
                    </div>
                  );
                })}
              </div>
            )}
          </OceanPanel>

          <OceanPanel title="اسناد مالی و رسیدهای رسمی">
            {orgDocuments.length === 0 ? (
              <p className="text-[13px] text-[var(--tadbir-text-muted)] py-8 text-center">
                سند مالی صادرشده‌ای وجود ندارد.
              </p>
            ) : (
              <div className="space-y-2.5">
                {orgDocuments.map((doc) => {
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
                          {doc.issuedAtJalali} · مالیات: {formatToman(doc.taxToman)} · جمع:{' '}
                          {formatToman(doc.finalAmountToman)}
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
      )}

      {/* Lightweight Edit Organization Modal */}
      <OceanDialog
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="ویرایش مشخصات سازمان"
        maxWidthClass="max-w-lg"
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
          <OceanField label="نام سازمان" htmlFor="org-edit-name" required error={editErrors.name}>
            <OceanInput
              id="org-edit-name"
              value={editForm.name}
              onChange={(e) => setEditForm((s) => ({ ...s, name: e.target.value }))}
              hasError={Boolean(editErrors.name)}
            />
          </OceanField>
          <OceanField label="شناسه یکتای نشانی" htmlFor="org-edit-slug" required error={editErrors.slug}>
            <OceanInput
              id="org-edit-slug"
              dir="ltr"
              className="text-right font-mono"
              value={editForm.slug}
              onChange={(e) => setEditForm((s) => ({ ...s, slug: e.target.value }))}
              hasError={Boolean(editErrors.slug)}
            />
          </OceanField>
          {orgPlans.length > 0 && (
            <OceanField label="طرح اشتراک سازمان" htmlFor="org-edit-plan">
              <OceanSelect
                id="org-edit-plan"
                value={editForm.subscriptionPlanCode}
                onChange={(e) => setEditForm((s) => ({ ...s, subscriptionPlanCode: e.target.value }))}
                options={orgPlans.map((p) => ({ value: p.code, label: p.name }))}
              />
            </OceanField>
          )}
          <OceanField label="توضیحات سازمان" htmlFor="org-edit-desc">
            <OceanTextarea
              id="org-edit-desc"
              rows={3}
              value={editForm.description}
              onChange={(e) => setEditForm((s) => ({ ...s, description: e.target.value }))}
            />
          </OceanField>
        </div>
      </OceanDialog>

      <OceanConfirmDialog
        open={statusConfirmOpen}
        onClose={() => setStatusConfirmOpen(false)}
        onConfirm={() => togglePlatformOrganizationStatus(targetOrg.id)}
        danger={targetOrg.status === 'active'}
        title={targetOrg.status === 'active' ? 'تعلیق سازمان' : 'فعال‌سازی مجدد سازمان'}
        message={
          targetOrg.status === 'active'
            ? `آیا از تعلیق سازمان «${targetOrg.name}» اطمینان دارید؟ دسترسی تمامی اعضا به فضاهای کاری این سازمان متوقف می‌شود.`
            : `سازمان «${targetOrg.name}» مجدداً فعال شود؟`
        }
        confirmLabel={targetOrg.status === 'active' ? 'تعلیق سازمان' : 'فعال‌سازی مجدد'}
      />
    </PageSurface>
  );
};
