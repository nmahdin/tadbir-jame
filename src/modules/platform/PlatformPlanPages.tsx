import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  CreditCard,
  Edit3,
  ExternalLink,
  HardDrive,
  Layers,
  Save,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { formatToman, toPersianDigits } from '../../core/logic/platformRules';
import type { PlanCatalogItem } from '../../core/types';
import {
  OceanButton,
  OceanCheckbox,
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
  computePlanAnalytics,
  getOrderStatusPresentation,
  getSubscriptionStatusPresentation,
} from './platformModel';

/* ==================== 1. Dedicated Plan Detail Page ==================== */

type PlanDetailTab = 'overview' | 'subscribers' | 'sales';

export const PlatformPlanDetailPage: React.FC = () => {
  const { planId } = useParams<{ planId: string }>();
  const navigate = useNavigate();
  const {
    plans,
    subscriptions,
    orders,
    organizations,
    platformUsers,
    registeredModules,
    publishPlatformPlan,
    clonePlatformPlanDraft,
  } = useTadbir();

  const plan = useMemo(() => plans.find((p) => p.id === planId) ?? null, [plans, planId]);
  const [activeTab, setActiveTab] = useState<PlanDetailTab>('overview');

  const analytics = useMemo(() => {
    if (!plan) return null;
    return computePlanAnalytics({
      plan,
      subscriptions,
      orders,
      organizations,
      platformUsers,
    });
  }, [plan, subscriptions, orders, organizations, platformUsers]);

  const planSubscriptions = useMemo(
    () => (plan ? subscriptions.filter((s) => s.planCode === plan.code) : []),
    [plan, subscriptions]
  );

  const planOrders = useMemo(
    () => (plan ? orders.filter((o) => o.planName === plan.name) : []),
    [plan, orders]
  );

  const personalUsersOnPlan = useMemo(
    () =>
      plan && plan.targetOwner === 'personal'
        ? platformUsers.filter((u) => u.personalPlan === plan.name)
        : [],
    [plan, platformUsers]
  );

  if (!plan || !analytics) {
    return (
      <PageSurface>
        <PageHeader
          eyebrow="مدیریت پلتفرم · طرح‌ها و اشتراک‌ها"
          title="طرح اشتراک یافت نشد"
          backTo="/platform/plans"
          backLabel="بازگشت به فهرست طرح‌ها"
        />
        <OceanPanel className="text-center py-10 space-y-3">
          <p className="text-[14px] text-[var(--tadbir-text-secondary)]">
            طرحی با این شناسه وجود ندارد یا حذف شده است.
          </p>
          <OceanButton variant="primary" onClick={() => navigate('/platform/plans')}>
            بازگشت به کاتالوگ طرح‌ها
          </OceanButton>
        </OceanPanel>
      </PageSurface>
    );
  }

  const handleOpenAdvancedEdit = () => {
    if (plan.versionStatus === 'draft') {
      navigate(`/platform/plans/${plan.id}/edit`);
      return;
    }
    const cloned = clonePlatformPlanDraft(plan.id);
    if (cloned.ok && cloned.createdId) {
      navigate(`/platform/plans/${cloned.createdId}/edit`);
    }
  };

  return (
    <PageSurface>
      <PageHeader
        eyebrow="مدیریت پلتفرم · جزئیات و عملکرد طرح اشتراک"
        title={plan.name}
        subtitle={plan.summary}
        backTo="/platform/plans"
        backLabel="بازگشت به طرح‌ها و قیمت‌گذاری"
        meta={
          <span className="inline-flex items-center gap-2">
            <span dir="ltr" className="font-mono text-[12px]">
              {plan.code} · v{plan.versionNumber}
            </span>
            <OceanStatusBadge
              tone={plan.versionStatus === 'published' ? 'success' : 'warning'}
              label={plan.versionStatus === 'published' ? 'منتشرشده' : 'پیش‌نویس'}
            />
          </span>
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {plan.versionStatus === 'draft' ? (
              <>
                <OceanButton
                  variant="secondary"
                  icon={<Edit3 className="w-4 h-4" />}
                  onClick={() => navigate(`/platform/plans/${plan.id}/edit`)}
                >
                  ویرایش پیشرفته طرح
                </OceanButton>
                <OceanButton
                  variant="primary"
                  icon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => publishPlatformPlan(plan.id)}
                >
                  انتشار نسخه
                </OceanButton>
              </>
            ) : (
              <OceanButton
                variant="primary"
                icon={<Copy className="w-4 h-4" />}
                onClick={handleOpenAdvancedEdit}
              >
                ساخت نسخه جدید و ویرایش پیشرفته
              </OceanButton>
            )}
          </div>
        }
      />

      {/* KPI Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>کاربران فعال روی این طرح</span>
            <Users className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(analytics.activeUsersCount)} کاربر
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            {toPersianDigits(analytics.activeSubscriptionsCount)} اشتراک فعال ({plan.targetOwner === 'organization' ? 'سازمانی' : 'شخصی'})
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>درآمد ماهانه تکرارشونده (MRR)</span>
            <TrendingUp className="w-4 h-4 text-[var(--tadbir-success-fg)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {formatToman(analytics.estimatedMrrToman)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            برآورد از اشتراک‌های جاری طرح
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>مجموع فروش ثبت‌شده</span>
            <CreditCard className="w-4 h-4 text-[var(--tadbir-info-fg)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {formatToman(analytics.totalPaidSalesToman)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            {toPersianDigits(planOrders.filter((o) => o.status === 'paid').length)} سفارش پرداخت‌شده
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>ماژول‌های مشمول طرح</span>
            <Layers className="w-4 h-4 text-[var(--tadbir-warning-fg)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(plan.entitledModuleKeys.length)} ماژول
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            صرفه‌جویی سالانه: {toPersianDigits(analytics.annualDiscountPercent)}٪
          </p>
        </OceanWidget>
      </div>

      {/* White-Box Capsule Tabs */}
      <div className="flex justify-start">
        <OceanSegmentedTabs
          ariaLabel="بخش‌های جزئیات طرح"
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as PlanDetailTab)}
          tabs={[
            { id: 'overview', label: 'تعرفه‌ها، منابع و ماژول‌ها' },
            {
              id: 'subscribers',
              label: 'کاربران و مشترکین فعال',
              count: Math.max(planSubscriptions.length, personalUsersOnPlan.length),
            },
            { id: 'sales', label: 'سفارش‌ها و فروش', count: planOrders.length },
          ]}
        />
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Pricing Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plan.prices.map((pr) => (
              <OceanWidget key={pr.period} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-[var(--tadbir-text-primary)]">
                    {pr.periodLabel}
                  </span>
                  {pr.period === 'annual' && analytics.annualDiscountPercent > 0 && (
                    <OceanStatusBadge
                      tone="success"
                      label={`${toPersianDigits(analytics.annualDiscountPercent)}٪ تخفیف`}
                    />
                  )}
                  {pr.period === 'quarterly' && analytics.quarterlyDiscountPercent > 0 && (
                    <OceanStatusBadge
                      tone="info"
                      label={`${toPersianDigits(analytics.quarterlyDiscountPercent)}٪ تخفیف`}
                    />
                  )}
                </div>
                <p className="text-[20px] font-bold text-[var(--tadbir-primary-text)] tabular-nums">
                  {pr.priceToman === 0 ? 'رایگان' : formatToman(pr.priceToman)}
                </p>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                  {pr.priceToman > 0
                    ? `معادل ماهانه: ${formatToman(Math.round(pr.priceToman / pr.durationMonths))}`
                    : 'بدون هزینه دوره‌ای'}
                </p>
              </OceanWidget>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <OceanPanel title="سهمیه‌ها و محدودیت منابع">
              <div className="grid grid-cols-2 gap-3.5 text-[13px]">
                <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)]/65 p-3.5 space-y-1">
                  <span className="text-[12px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" /> حداکثر فضاهای کاری
                  </span>
                  <strong className="text-[16px] tabular-nums">
                    {toPersianDigits(plan.limits.workspaces)} فضا
                  </strong>
                </div>
                <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)]/65 p-3.5 space-y-1">
                  <span className="text-[12px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> حداکثر اعضا
                  </span>
                  <strong className="text-[16px] tabular-nums">
                    {toPersianDigits(plan.limits.members)} نفر
                  </strong>
                </div>
                <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)]/65 p-3.5 space-y-1">
                  <span className="text-[12px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> حداکثر پروژه‌های فعال
                  </span>
                  <strong className="text-[16px] tabular-nums">
                    {toPersianDigits(plan.limits.activeProjects)} پروژه
                  </strong>
                </div>
                <div className="rounded-[12px] bg-[var(--tadbir-surface-subtle)]/65 p-3.5 space-y-1">
                  <span className="text-[12px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5" /> فضای ذخیره‌سازی
                  </span>
                  <strong className="text-[16px] tabular-nums">
                    {plan.limits.storageMb >= 1024
                      ? `${toPersianDigits(Math.round((plan.limits.storageMb / 1024) * 10) / 10)} گیگابایت`
                      : `${toPersianDigits(plan.limits.storageMb)} مگابایت`}
                  </strong>
                </div>
              </div>
            </OceanPanel>

            <OceanPanel title="ماژول‌های مشمول این طرح">
              <div className="flex flex-wrap gap-2">
                {plan.entitledModuleKeys.map((key) => {
                  const mod = registeredModules.find((m) => m.key === key);
                  return (
                    <span
                      key={key}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] text-[12.5px] font-medium text-[var(--tadbir-text-primary)]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--tadbir-success-fg)]" />
                      {mod?.titleFa ?? key}
                    </span>
                  );
                })}
              </div>
            </OceanPanel>
          </div>
        </div>
      )}

      {activeTab === 'subscribers' && (
        <OceanPanel
          title="مشترکین و کاربران فعال روی این طرح"
          subtitle="سازمان‌ها یا کاربران شخصی که هم‌اکنون از این طرح استفاده می‌کنند"
        >
          {plan.targetOwner === 'organization' ? (
            planSubscriptions.length === 0 ? (
              <p className="text-[13px] text-[var(--tadbir-text-muted)] py-8 text-center">
                هنوز سازمانی روی این طرح فعال نیست.
              </p>
            ) : (
              <div className="space-y-2.5">
                {planSubscriptions.map((sub) => {
                  const st = getSubscriptionStatusPresentation(sub.status);
                  return (
                    <div
                      key={sub.id}
                      className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">
                          {sub.ownerName}
                        </p>
                        <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                          شروع: {sub.startsAtJalali} · انقضا: {sub.endsAtJalali ?? 'بدون انقضا'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <OceanStatusBadge tone={st.tone} label={st.label} />
                        <OceanButton
                          variant="ghost"
                          size="xs"
                          icon={<ExternalLink className="w-3.5 h-3.5" />}
                          onClick={() => navigate(`/platform/organizations/${sub.ownerId}`)}
                        >
                          مشاهده سازمان
                        </OceanButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : personalUsersOnPlan.length === 0 ? (
            <p className="text-[13px] text-[var(--tadbir-text-muted)] py-8 text-center">
              کاربر شخصی فعالی روی این طرح یافت نشد.
            </p>
          ) : (
            <div className="space-y-2.5">
              {personalUsersOnPlan.map((u) => (
                <div
                  key={u.id}
                  className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">
                      {u.fullName}
                    </p>
                    <p dir="ltr" className="text-[12px] font-mono text-[var(--tadbir-text-muted)] text-right">
                      {u.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <OceanStatusBadge
                      tone={u.status === 'active' ? 'success' : 'danger'}
                      label={u.status === 'active' ? 'فعال' : 'معلق'}
                    />
                    <OceanButton
                      variant="ghost"
                      size="xs"
                      icon={<ExternalLink className="w-3.5 h-3.5" />}
                      onClick={() => navigate(`/platform/users/${u.id}`)}
                    >
                      پرونده کاربر
                    </OceanButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </OceanPanel>
      )}

      {activeTab === 'sales' && (
        <OceanPanel title="تاریخچه سفارش‌ها و فروش این طرح">
          {planOrders.length === 0 ? (
            <p className="text-[13px] text-[var(--tadbir-text-muted)] py-8 text-center">
              سفارشی برای این طرح ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-2.5">
              {planOrders.map((ord) => {
                const st = getOrderStatusPresentation(ord.status);
                return (
                  <div
                    key={ord.id}
                    className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">
                        <span dir="ltr" className="font-mono">{ord.orderNumber}</span> · {ord.ownerName}
                      </p>
                      <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                        {ord.createdAtJalali} · مبلغ پرداختی: {formatToman(ord.finalAmountToman)}
                      </p>
                    </div>
                    <OceanStatusBadge tone={st.tone} label={st.label} />
                  </div>
                );
              })}
            </div>
          )}
        </OceanPanel>
      )}
    </PageSurface>
  );
};

/* ==================== 2. Dedicated Advanced Plan Create / Edit Page ==================== */

export const PlatformPlanEditorPage: React.FC = () => {
  const { planId } = useParams<{ planId: string }>();
  const navigate = useNavigate();
  const { plans, registeredModules, createPlatformPlan, updatePlatformPlan } = useTadbir();

  const existingPlan = useMemo(
    () => (planId ? plans.find((p) => p.id === planId) ?? null : null),
    [plans, planId]
  );
  const isEdit = Boolean(planId && existingPlan);

  const [name, setName] = useState(existingPlan?.name ?? '');
  const [code, setCode] = useState(existingPlan?.code ?? '');
  const [targetOwner, setTargetOwner] = useState<'personal' | 'organization'>(
    existingPlan?.targetOwner ?? 'organization'
  );
  const [tier, setTier] = useState<PlanCatalogItem['tier']>(existingPlan?.tier ?? 'growth');
  const [summary, setSummary] = useState(existingPlan?.summary ?? '');

  const [monthlyPriceToman, setMonthlyPriceToman] = useState(
    existingPlan?.prices.find((p) => p.period === 'monthly')?.priceToman ?? 1850000
  );
  const [quarterlyPriceToman, setQuarterlyPriceToman] = useState(
    existingPlan?.prices.find((p) => p.period === 'quarterly')?.priceToman ?? 4990000
  );
  const [annualPriceToman, setAnnualPriceToman] = useState(
    existingPlan?.prices.find((p) => p.period === 'annual')?.priceToman ?? 17900000
  );

  const [workspacesLimit, setWorkspacesLimit] = useState(existingPlan?.limits.workspaces ?? 5);
  const [membersLimit, setMembersLimit] = useState(existingPlan?.limits.members ?? 25);
  const [activeProjectsLimit, setActiveProjectsLimit] = useState(
    existingPlan?.limits.activeProjects ?? 50
  );
  const [storageMb, setStorageMb] = useState(existingPlan?.limits.storageMb ?? 20480);

  const [entitledModuleKeys, setEntitledModuleKeys] = useState<string[]>(
    existingPlan?.entitledModuleKeys ?? [
      'projects',
      'tasks',
      'calendar',
      'crm',
      'sales',
      'finance',
    ]
  );

  const [errors, setErrors] = useState<Record<string, string>>({});

  const quarterlySavings =
    monthlyPriceToman > 0
      ? Math.max(0, Math.round((1 - quarterlyPriceToman / (monthlyPriceToman * 3)) * 100))
      : 0;
  const annualSavings =
    monthlyPriceToman > 0
      ? Math.max(0, Math.round((1 - annualPriceToman / (monthlyPriceToman * 12)) * 100))
      : 0;

  const toggleModule = (key: string) => {
    setEntitledModuleKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSave = () => {
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = 'نام طرح باید حداقل ۲ کاراکتر باشد.';
    if (!isEdit && code.trim().length < 3) errs.code = 'کد یکتای طرح الزامی است (حداقل ۳ کاراکتر).';
    if (monthlyPriceToman < 0 || quarterlyPriceToman < 0 || annualPriceToman < 0) {
      errs.pricing = 'مبالغ قیمت‌گذاری نمی‌تواند منفی باشد.';
    }
    if (workspacesLimit < 1 || membersLimit < 1 || activeProjectsLimit < 1 || storageMb < 128) {
      errs.limits = 'سهمیه فضاها، اعضا و پروژه‌ها باید حداقل ۱ و فضای ذخیره‌سازی حداقل ۱۲۸ مگابایت باشد.';
    }
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const payload = {
      name,
      summary,
      tier,
      limits: {
        workspaces: workspacesLimit,
        members: membersLimit,
        activeProjects: activeProjectsLimit,
        storageMb,
      },
      entitledModuleKeys,
      monthlyPriceToman,
      quarterlyPriceToman,
      annualPriceToman,
    };

    if (isEdit && existingPlan) {
      const res = updatePlatformPlan(existingPlan.id, payload);
      if (res.ok) navigate(`/platform/plans/${existingPlan.id}`);
    } else {
      const res = createPlatformPlan({
        ...payload,
        code,
        targetOwner,
      });
      if (res.ok) {
        navigate(res.createdId ? `/platform/plans/${res.createdId}` : '/platform/plans');
      }
    }
  };

  const isLockedPublished = isEdit && existingPlan?.versionStatus === 'published';

  return (
    <PageSurface>
      <PageHeader
        eyebrow="مدیریت پلتفرم · ویرایشگر پیشرفته طرح اشتراک"
        title={isEdit ? `ویرایش پیشرفته: ${existingPlan?.name}` : 'تعریف طرح اشتراک جدید'}
        subtitle="پیکربندی جداگانه قیمت دوره‌ها، سهمیه‌های پیشرفته منابع و ماژول‌های مجاز در یک صفحه اختصاصی."
        backTo={isEdit && existingPlan ? `/platform/plans/${existingPlan.id}` : '/platform/plans'}
        backLabel={isEdit ? 'بازگشت به جزئیات طرح' : 'بازگشت به طرح‌ها'}
        actions={
          <div className="flex items-center gap-2">
            <OceanButton
              variant="secondary"
              onClick={() =>
                navigate(isEdit && existingPlan ? `/platform/plans/${existingPlan.id}` : '/platform/plans')
              }
            >
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              disabled={isLockedPublished}
              icon={<Save className="w-4 h-4" />}
              onClick={handleSave}
            >
              {isEdit ? 'ذخیره نسخه پیش‌نویس' : 'ثبت پیش‌نویس طرح'}
            </OceanButton>
          </div>
        }
      />

      {isLockedPublished && (
        <div className="rounded-[14px] border border-[var(--tadbir-warning-border)] bg-[var(--tadbir-warning-bg)] px-4 py-3 text-[13px] text-[var(--tadbir-warning-fg)]">
          نسخه منتشرشده قابل ویرایش مستقیم نیست. برای اعمال تغییر، از صفحه جزئیات طرح یک نسخه پیش‌نویس جدید بسازید.
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 space-y-5">
          {/* Section 1: Identity */}
          <OceanPanel title="۱. هویت و مخاطب طرح" subtitle="نام نمایشی، کد فنی و سطح هدف طرح">
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <OceanField label="نام نمایشی طرح" htmlFor="ed-plan-name" required error={errors.name}>
                  <OceanInput
                    id="ed-plan-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثلاً: سازمانی پیشرفته"
                    hasError={Boolean(errors.name)}
                  />
                </OceanField>
                <OceanField label="کد یکتای طرح" htmlFor="ed-plan-code" required error={errors.code}>
                  <OceanInput
                    id="ed-plan-code"
                    dir="ltr"
                    className="text-right font-mono uppercase"
                    disabled={isEdit}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="ORG_ENTERPRISE_PLUS"
                    hasError={Boolean(errors.code)}
                  />
                </OceanField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <OceanField label="مخاطب هدف" htmlFor="ed-plan-owner">
                  <OceanSelect
                    id="ed-plan-owner"
                    disabled={isEdit}
                    value={targetOwner}
                    onChange={(e) => setTargetOwner(e.target.value as 'personal' | 'organization')}
                    options={[
                      { value: 'organization', label: 'سازمان‌ها' },
                      { value: 'personal', label: 'حساب‌های شخصی' },
                    ]}
                  />
                </OceanField>
                <OceanField label="سطح طرح" htmlFor="ed-plan-tier">
                  <OceanSelect
                    id="ed-plan-tier"
                    value={tier}
                    onChange={(e) => setTier(e.target.value as PlanCatalogItem['tier'])}
                    options={[
                      { value: 'free', label: 'رایگان (شروع)' },
                      { value: 'growth', label: 'رشد' },
                      { value: 'business', label: 'تجاری' },
                      { value: 'enterprise', label: 'سازمانی' },
                    ]}
                  />
                </OceanField>
              </div>
              <OceanField label="خلاصه و توضیح طرح" htmlFor="ed-plan-summary">
                <OceanTextarea
                  id="ed-plan-summary"
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="توضیح کوتاه مزایای طرح برای نمایش در کاتالوگ اشتراک‌ها..."
                />
              </OceanField>
            </div>
          </OceanPanel>

          {/* Section 2: Separate Pricing Cards */}
          <OceanPanel
            title="۲. تنظیم جداگانه قیمت دوره‌ها (تومان)"
            subtitle="قیمت ماهانه، سه‌ماهه و سالانه را مستقل تنظیم کنید یا از تخفیف خودکار استفاده نمایید."
            actions={
              <div className="flex items-center gap-2 flex-wrap">
                <OceanButton
                  variant="ghost"
                  size="xs"
                  onClick={() => setQuarterlyPriceToman(Math.round(monthlyPriceToman * 3 * 0.9))}
                >
                  تنظیم فصلی با ۱۰٪ تخفیف
                </OceanButton>
                <OceanButton
                  variant="ghost"
                  size="xs"
                  onClick={() => setAnnualPriceToman(Math.round(monthlyPriceToman * 12 * 0.8))}
                >
                  تنظیم سالانه با ۲۰٪ تخفیف
                </OceanButton>
              </div>
            }
          >
            {errors.pricing && (
              <p className="text-[12px] text-[var(--tadbir-error-fg)] mb-3">{errors.pricing}</p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/45 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <strong className="text-[13px]">دوره ماهانه</strong>
                  <OceanStatusBadge tone="neutral" label="۱ ماهه" />
                </div>
                <OceanField label="مبلغ (تومان)" htmlFor="ed-price-m">
                  <OceanInput
                    id="ed-price-m"
                    type="number"
                    min={0}
                    step={50000}
                    value={monthlyPriceToman}
                    onChange={(e) => setMonthlyPriceToman(Number(e.target.value))}
                  />
                </OceanField>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                  {monthlyPriceToman === 0 ? 'رایگان' : formatToman(monthlyPriceToman)}
                </p>
              </div>

              <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/45 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <strong className="text-[13px]">دوره فصلی</strong>
                  <OceanStatusBadge
                    tone={quarterlySavings > 0 ? 'info' : 'neutral'}
                    label={
                      quarterlySavings > 0
                        ? `${toPersianDigits(quarterlySavings)}٪ صرفه‌جویی`
                        : '۳ ماهه'
                    }
                  />
                </div>
                <OceanField label="مبلغ (تومان)" htmlFor="ed-price-q">
                  <OceanInput
                    id="ed-price-q"
                    type="number"
                    min={0}
                    step={50000}
                    value={quarterlyPriceToman}
                    onChange={(e) => setQuarterlyPriceToman(Number(e.target.value))}
                  />
                </OceanField>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                  معادل ماهانه: {formatToman(Math.round(quarterlyPriceToman / 3))}
                </p>
              </div>

              <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/45 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <strong className="text-[13px]">دوره سالانه</strong>
                  <OceanStatusBadge
                    tone={annualSavings > 0 ? 'success' : 'neutral'}
                    label={
                      annualSavings > 0
                        ? `${toPersianDigits(annualSavings)}٪ صرفه‌جویی`
                        : '۱۲ ماهه'
                    }
                  />
                </div>
                <OceanField label="مبلغ (تومان)" htmlFor="ed-price-a">
                  <OceanInput
                    id="ed-price-a"
                    type="number"
                    min={0}
                    step={100000}
                    value={annualPriceToman}
                    onChange={(e) => setAnnualPriceToman(Number(e.target.value))}
                  />
                </OceanField>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                  معادل ماهانه: {formatToman(Math.round(annualPriceToman / 12))}
                </p>
              </div>
            </div>
          </OceanPanel>

          {/* Section 3: Advanced Resource Quotas */}
          <OceanPanel
            title="۳. تنظیم پیشرفته منابع و سهمیه‌ها"
            subtitle="سقف مجاز فضاهای کاری، تعداد اعضا، پروژه‌های فعال و فضای ذخیره‌سازی"
          >
            {errors.limits && (
              <p className="text-[12px] text-[var(--tadbir-error-fg)] mb-3">{errors.limits}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 space-y-2.5">
                <OceanField label="سقف فضاهای کاری" htmlFor="ed-lim-ws">
                  <OceanInput
                    id="ed-lim-ws"
                    type="number"
                    min={1}
                    value={workspacesLimit}
                    onChange={(e) => setWorkspacesLimit(Number(e.target.value))}
                  />
                </OceanField>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[1, 3, 10, 25, 100].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setWorkspacesLimit(v)}
                      className={`px-2 py-0.5 rounded-[8px] text-[11px] tabular-nums cursor-pointer border ${
                        workspacesLimit === v
                          ? 'bg-[var(--tadbir-primary-subtle)] border-[var(--tadbir-primary-border)] text-[var(--tadbir-primary-text)] font-semibold'
                          : 'border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)]'
                      }`}
                    >
                      {toPersianDigits(v)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 space-y-2.5">
                <OceanField label="سقف اعضای مجاز" htmlFor="ed-lim-mem">
                  <OceanInput
                    id="ed-lim-mem"
                    type="number"
                    min={1}
                    value={membersLimit}
                    onChange={(e) => setMembersLimit(Number(e.target.value))}
                  />
                </OceanField>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[1, 10, 25, 100, 500].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setMembersLimit(v)}
                      className={`px-2 py-0.5 rounded-[8px] text-[11px] tabular-nums cursor-pointer border ${
                        membersLimit === v
                          ? 'bg-[var(--tadbir-primary-subtle)] border-[var(--tadbir-primary-border)] text-[var(--tadbir-primary-text)] font-semibold'
                          : 'border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)]'
                      }`}
                    >
                      {toPersianDigits(v)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 space-y-2.5">
                <OceanField label="سقف پروژه‌های فعال" htmlFor="ed-lim-proj">
                  <OceanInput
                    id="ed-lim-proj"
                    type="number"
                    min={1}
                    value={activeProjectsLimit}
                    onChange={(e) => setActiveProjectsLimit(Number(e.target.value))}
                  />
                </OceanField>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[5, 25, 100, 300, 1000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setActiveProjectsLimit(v)}
                      className={`px-2 py-0.5 rounded-[8px] text-[11px] tabular-nums cursor-pointer border ${
                        activeProjectsLimit === v
                          ? 'bg-[var(--tadbir-primary-subtle)] border-[var(--tadbir-primary-border)] text-[var(--tadbir-primary-text)] font-semibold'
                          : 'border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)]'
                      }`}
                    >
                      {toPersianDigits(v)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 space-y-2.5">
                <OceanField label="فضای ذخیره‌سازی (مگابایت)" htmlFor="ed-lim-st">
                  <OceanInput
                    id="ed-lim-st"
                    type="number"
                    min={128}
                    step={512}
                    value={storageMb}
                    onChange={(e) => setStorageMb(Number(e.target.value))}
                  />
                </OceanField>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { mb: 512, label: '۵۱۲ MB' },
                    { mb: 5120, label: '۵ GB' },
                    { mb: 20480, label: '۲۰ GB' },
                    { mb: 102400, label: '۱۰۰ GB' },
                    { mb: 512000, label: '۵۰۰ GB' },
                  ].map((preset) => (
                    <button
                      key={preset.mb}
                      type="button"
                      onClick={() => setStorageMb(preset.mb)}
                      className={`px-2 py-0.5 rounded-[8px] text-[11px] tabular-nums cursor-pointer border ${
                        storageMb === preset.mb
                          ? 'bg-[var(--tadbir-primary-subtle)] border-[var(--tadbir-primary-border)] text-[var(--tadbir-primary-text)] font-semibold'
                          : 'border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </OceanPanel>

          {/* Section 4: Entitled Modules */}
          <OceanPanel
            title="۴. ماژول‌های مجاز در این طرح"
            subtitle={`${toPersianDigits(entitledModuleKeys.length)} ماژول انتخاب‌شده`}
            actions={
              <div className="flex items-center gap-2">
                <OceanButton
                  variant="ghost"
                  size="xs"
                  onClick={() => setEntitledModuleKeys(registeredModules.map((m) => m.key))}
                >
                  انتخاب همه
                </OceanButton>
                <OceanButton
                  variant="ghost"
                  size="xs"
                  onClick={() => setEntitledModuleKeys([])}
                >
                  حذف انتخاب‌ها
                </OceanButton>
              </div>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {registeredModules.map((mod) => {
                const checked = entitledModuleKeys.includes(mod.key);
                return (
                  <div
                    key={mod.key}
                    className={`rounded-[12px] border p-3 transition-colors ${
                      checked
                        ? 'border-[var(--tadbir-primary-border)] bg-[var(--tadbir-primary-subtle)]/35'
                        : 'border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/35'
                    }`}
                  >
                    <OceanCheckbox
                      checked={checked}
                      onChange={() => toggleModule(mod.key)}
                      label={mod.titleFa}
                      size="sm"
                    />
                  </div>
                );
              })}
            </div>
          </OceanPanel>
        </div>

        {/* Sticky Live Preview Sidebar */}
        <div className="xl:sticky xl:top-20 space-y-4">
          <OceanPanel
            title="پیش‌نمایش کارت طرح"
            subtitle="نمای خلاصه تنظیمات فعلی پیش از ذخیره"
          >
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[16px] font-bold text-[var(--tadbir-text-primary)]">
                    {name.trim() || 'نام طرح جدید'}
                  </h3>
                  <OceanStatusBadge
                    tone={targetOwner === 'organization' ? 'info' : 'neutral'}
                    label={targetOwner === 'organization' ? 'سازمانی' : 'شخصی'}
                  />
                </div>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
                  {summary.trim() || 'خلاصه توضیحات طرح در این بخش نمایش داده می‌شود.'}
                </p>
              </div>

              <div className="rounded-[14px] bg-[var(--tadbir-surface-subtle)]/65 p-3.5 space-y-2 text-[12.5px]">
                <div className="flex justify-between">
                  <span className="text-[var(--tadbir-text-muted)]">ماهانه</span>
                  <strong className="tabular-nums">
                    {monthlyPriceToman === 0 ? 'رایگان' : formatToman(monthlyPriceToman)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--tadbir-text-muted)]">فصلی</span>
                  <strong className="tabular-nums">
                    {quarterlyPriceToman === 0 ? 'رایگان' : formatToman(quarterlyPriceToman)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--tadbir-text-muted)]">سالانه</span>
                  <strong className="tabular-nums">
                    {annualPriceToman === 0 ? 'رایگان' : formatToman(annualPriceToman)}
                  </strong>
                </div>
              </div>

              <div className="space-y-1.5 text-[12.5px] text-[var(--tadbir-text-secondary)]">
                <div className="flex justify-between">
                  <span>فضاهای کاری</span>
                  <strong className="tabular-nums">{toPersianDigits(workspacesLimit)} فضا</strong>
                </div>
                <div className="flex justify-between">
                  <span>سقف اعضا</span>
                  <strong className="tabular-nums">{toPersianDigits(membersLimit)} نفر</strong>
                </div>
                <div className="flex justify-between">
                  <span>پروژه‌های فعال</span>
                  <strong className="tabular-nums">{toPersianDigits(activeProjectsLimit)} پروژه</strong>
                </div>
                <div className="flex justify-between">
                  <span>فضای ذخیره</span>
                  <strong className="tabular-nums">
                    {storageMb >= 1024
                      ? `${toPersianDigits(Math.round((storageMb / 1024) * 10) / 10)} گیگابایت`
                      : `${toPersianDigits(storageMb)} مگابایت`}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>ماژول‌های مجاز</span>
                  <strong className="tabular-nums">{toPersianDigits(entitledModuleKeys.length)} ماژول</strong>
                </div>
              </div>

              <OceanButton
                variant="primary"
                className="w-full"
                disabled={isLockedPublished}
                icon={<Save className="w-4 h-4" />}
                onClick={handleSave}
              >
                {isEdit ? 'ذخیره تغییرات پیش‌نویس' : 'ایجاد پیش‌نویس طرح'}
              </OceanButton>
            </div>
          </OceanPanel>
        </div>
      </div>
    </PageSurface>
  );
};
