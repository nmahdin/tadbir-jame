import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Eye,
  Lock,
  Pencil,
  Plus,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  evaluatePaymentPresentation,
  formatToman,
  hasVerifiedPermission,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type {
  BillingOwnerType,
  FinancialDocument,
  OrderRecord,
  PaymentAttempt,
  PlanCatalogItem,
  PromotionCode,
  ReconciliationFinding,
  SubscriptionRecord,
  TaxRule,
} from '../../core/types';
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
  computePlanAnalytics,
  getDiscrepancyTypeLabel,
  getDocumentStatusPresentation,
  getOrderStatusPresentation,
  getSubscriptionStatusPresentation,
} from './platformModel';

/* ==================== 1. Platform Plans & Versions ==================== */

export const PlatformPlansPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    plans,
    subscriptions,
    orders,
    platformUsers,
    organizations,
    publishPlatformPlan,
    clonePlatformPlanDraft,
    deletePlatformPlanDraft,
  } = useTadbir();

  const canView =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');
  const canManage = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');

  const [searchQuery, setSearchQuery] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'organization' | 'personal'>('all');
  const [versionFilter, setVersionFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [confirmDelete, setConfirmDelete] = useState<PlanCatalogItem | null>(null);
  const [confirmPublish, setConfirmPublish] = useState<PlanCatalogItem | null>(null);

  const activeFilterCount =
    (ownerFilter !== 'all' ? 1 : 0) + (versionFilter !== 'all' ? 1 : 0);

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return plans.filter((p) => {
      if (ownerFilter !== 'all' && p.targetOwner !== ownerFilter) return false;
      if (versionFilter !== 'all' && p.versionStatus !== versionFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.code} ${p.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [plans, searchQuery, ownerFilter, versionFilter]);

  const resetFilters = () => {
    setSearchQuery('');
    setOwnerFilter('all');
    setVersionFilter('all');
  };

  if (!canView) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به مدیریت طرح‌ها و قیمت‌گذاری مجاز نیست"
          permissionKey="platform.billing.view"
        />
      </PageSurface>
    );
  }

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · تجاری و قیمت‌گذاری"
        title="طرح‌های اشتراک، نسخه‌ها و قیمت‌گذاری"
        subtitle="پایش فروش و کاربران فعال هر طرح، تعریف قیمت‌گذاری مجزا برای دوره‌های ماهانه، فصلی و سالانه و تنظیم پیشرفته سهمیه منابع در صفحه مستقل."
        actions={
          canManage ? (
            <OceanButton
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => navigate('/platform/plans/new')}
            >
              ایجاد پیش‌نویس طرح جدید
            </OceanButton>
          ) : undefined
        }
      />

      <PlatformFilterBar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="جستجوی نام طرح، کد یکتا یا توضیحات..."
        activeFilterCount={activeFilterCount}
        onResetFilters={resetFilters}
      >
        <OceanField label="مخاطب هدف" htmlFor="plan-filter-owner">
          <OceanSelect
            id="plan-filter-owner"
            size="sm"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value as typeof ownerFilter)}
            options={[
              { value: 'all', label: 'همه طرح‌ها' },
              { value: 'organization', label: 'سازمان‌ها' },
              { value: 'personal', label: 'حساب‌های شخصی' },
            ]}
          />
        </OceanField>

        <OceanField label="وضعیت نسخه" htmlFor="plan-filter-status">
          <OceanSelect
            id="plan-filter-status"
            size="sm"
            value={versionFilter}
            onChange={(e) => setVersionFilter(e.target.value as typeof versionFilter)}
            options={[
              { value: 'all', label: 'همه وضعیت‌ها' },
              { value: 'published', label: 'منتشرشده' },
              { value: 'draft', label: 'پیش‌نویس' },
            ]}
          />
        </OceanField>
      </PlatformFilterBar>

      {filteredPlans.length === 0 ? (
        <OceanWidget className="text-center py-10 space-y-2">
          <p className="text-[14px] font-semibold text-[var(--tadbir-text-primary)]">
            طرحی با فیلترهای انتخاب‌شده یافت نشد
          </p>
          <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">
            فیلترها را پاک کنید یا یک پیش‌نویس طرح جدید تعریف نمایید.
          </p>
        </OceanWidget>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPlans.map((plan: PlanCatalogItem) => {
            const analytics = computePlanAnalytics({
              plan,
              subscriptions,
              orders,
              platformUsers,
              organizations,
            });
            return (
              <OceanWidget key={plan.id} className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => navigate(`/platform/plans/${plan.id}`)}
                        className="text-[16px] font-bold text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] transition-colors cursor-pointer text-right"
                      >
                        {plan.name}
                      </button>
                      <span dir="ltr" className="text-[11px] font-mono text-[var(--tadbir-text-muted)]">
                        {plan.code} · نسخه {toPersianDigits(plan.versionNumber)}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                      مالک هدف: {plan.targetOwner === 'organization' ? 'سازمان‌ها' : 'حساب شخصی'} ·{' '}
                      {toPersianDigits(plan.entitledModuleKeys.length)} ماژول مجاز
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={plan.versionStatus === 'published' ? 'success' : 'warning'}
                    label={plan.versionStatus === 'published' ? 'منتشرشده' : 'پیش‌نویس'}
                  />
                </div>

                {plan.summary && (
                  <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] leading-relaxed">
                    {plan.summary}
                  </p>
                )}

                {/* Live Subscribers & Revenue Metrics */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-[12px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[11.5px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                      کاربران فعال
                    </span>
                    <strong className="text-[12.5px] text-[var(--tadbir-text-primary)] tabular-nums">
                      {toPersianDigits(analytics.activeUsersCount)} نفر ({toPersianDigits(analytics.activeSubscriptionsCount)} اشتراک)
                    </strong>
                  </div>
                  <div className="rounded-[12px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[11.5px] text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-[var(--tadbir-success-icon)]" />
                      فروش کل
                    </span>
                    <strong className="text-[12.5px] text-[var(--tadbir-text-primary)] tabular-nums">
                      {formatToman(analytics.totalPaidSalesToman)}
                    </strong>
                  </div>
                </div>

                <OceanPanel className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
                  <div>
                    <span className="text-[var(--tadbir-text-muted)] block">فضای کاری</span>
                    <strong className="tabular-nums">{toPersianDigits(plan.limits.workspaces)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--tadbir-text-muted)] block">اعضا</span>
                    <strong className="tabular-nums">{toPersianDigits(plan.limits.members)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--tadbir-text-muted)] block">پروژه فعال</span>
                    <strong className="tabular-nums">{toPersianDigits(plan.limits.activeProjects)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--tadbir-text-muted)] block">فضای ذخیره</span>
                    <strong className="tabular-nums">{toPersianDigits(plan.limits.storageMb)} مگابایت</strong>
                  </div>
                </OceanPanel>

                <div className="space-y-1.5 text-[12.5px]">
                  <p className="font-semibold text-[var(--tadbir-text-primary)]">قیمت‌گذاری دوره‌ها</p>
                  {plan.prices.length === 0 || plan.prices.every((pr) => pr.priceToman === 0) ? (
                    <p className="text-[var(--tadbir-text-muted)]">طرح رایگان (بدون هزینه دوره‌ای)</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {plan.prices.map((pr) => (
                        <div
                          key={pr.period}
                          className="rounded-[12px] border border-[var(--tadbir-border)] px-3 py-2 bg-[var(--tadbir-surface)]"
                        >
                          <span className="text-[11.5px] text-[var(--tadbir-text-muted)] block">
                            {pr.periodLabel} {!pr.published && '(پیش‌نویس)'}
                          </span>
                          <strong className="tabular-nums text-[var(--tadbir-text-primary)]">
                            {formatToman(pr.priceToman)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--tadbir-border-subtle)]">
                  <OceanButton
                    variant="ghost"
                    size="xs"
                    icon={<Eye className="w-3.5 h-3.5" />}
                    onClick={() => navigate(`/platform/plans/${plan.id}`)}
                  >
                    جزئیات و آمار فروش
                  </OceanButton>

                  <div className="flex flex-wrap items-center gap-2">
                    {plan.versionStatus === 'published' ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--tadbir-text-muted)]">
                          <Lock className="w-3.5 h-3.5" />
                          نسخه قفل‌شده
                        </span>
                        {canManage && (
                          <OceanButton
                            variant="secondary"
                            size="xs"
                            icon={<Copy className="w-3.5 h-3.5" />}
                            onClick={() => clonePlatformPlanDraft(plan.id)}
                          >
                            نسخه پیش‌نویس جدید
                          </OceanButton>
                        )}
                      </>
                    ) : (
                      canManage && (
                        <>
                          <OceanButton
                            variant="ghost"
                            size="xs"
                            icon={<Trash2 className="w-3.5 h-3.5" />}
                            onClick={() => setConfirmDelete(plan)}
                          >
                            حذف
                          </OceanButton>
                          <OceanButton
                            variant="secondary"
                            size="xs"
                            icon={<Pencil className="w-3.5 h-3.5" />}
                            onClick={() => navigate(`/platform/plans/${plan.id}/edit`)}
                          >
                            ویرایش پیشرفته
                          </OceanButton>
                          <OceanButton
                            variant="primary"
                            size="xs"
                            onClick={() => setConfirmPublish(plan)}
                          >
                            انتشار نسخه
                          </OceanButton>
                        </>
                      )
                    )}
                  </div>
                </div>
              </OceanWidget>
            );
          })}
        </div>
      )}

      <OceanConfirmDialog
        open={Boolean(confirmPublish)}
        onClose={() => setConfirmPublish(null)}
        onConfirm={() => {
          if (confirmPublish) publishPlatformPlan(confirmPublish.id);
        }}
        title="تأیید انتشار نسخه طرح"
        message={
          confirmPublish
            ? `پس از انتشار نسخه ${toPersianDigits(confirmPublish.versionNumber)} طرح «${confirmPublish.name}»، این نسخه قفل شده و در کاتالوگ مشتریان قابل انتخاب خواهد بود.`
            : ''
        }
        confirmLabel="انتشار رسمی"
      />

      <OceanConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deletePlatformPlanDraft(confirmDelete.id);
        }}
        danger
        title="حذف پیش‌نویس طرح"
        message={
          confirmDelete
            ? `آیا از حذف پیش‌نویس طرح «${confirmDelete.name}» اطمینان دارید؟`
            : ''
        }
        confirmLabel="حذف پیش‌نویس"
      />
    </PageSurface>
  );
};

/* ==================== 2. Platform Tax Rules & Promotions ==================== */

interface TaxFormState {
  code: string;
  title: string;
  ratePercent: number;
  effectiveFromJalali: string;
  isActive: boolean;
}

interface PromoFormState {
  code: string;
  title: string;
  discountType: 'percent' | 'fixed_toman';
  discountValue: number;
  applicableOwner: 'all' | BillingOwnerType;
  maxRedemptions: number;
  expiresAtJalali: string;
  isActive: boolean;
}

export const PlatformTaxPromotionsPage: React.FC = () => {
  const {
    user,
    taxRules,
    promotions,
    createTaxRule,
    updateTaxRule,
    deleteTaxRule,
    createPromotionCode,
    updatePromotionCode,
    deletePromotionCode,
  } = useTadbir();

  const canView =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');
  const canManage = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');

  const [activeTab, setActiveTab] = useState<'tax' | 'promotions'>('promotions');

  // Tax filters
  const [taxSearch, setTaxSearch] = useState('');
  const [taxStatusFilter, setTaxStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Promo filters
  const [promoSearch, setPromoSearch] = useState('');
  const [promoStatusFilter, setPromoStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [promoTypeFilter, setPromoTypeFilter] = useState<'all' | 'percent' | 'fixed_toman'>('all');
  const [promoOwnerFilter, setPromoOwnerFilter] = useState<'all' | 'everyone' | 'organization' | 'personal'>('all');

  // Tax modal state
  const [taxModal, setTaxModal] = useState<{ mode: 'create' | 'edit'; id?: string } | null>(null);
  const [taxForm, setTaxForm] = useState<TaxFormState>({
    code: '',
    title: '',
    ratePercent: 10,
    effectiveFromJalali: '1404/09/05',
    isActive: true,
  });
  const [taxErrors, setTaxErrors] = useState<Record<string, string>>({});
  const [deleteTaxTarget, setDeleteTaxTarget] = useState<TaxRule | null>(null);

  // Promo modal state
  const [promoModal, setPromoModal] = useState<{ mode: 'create' | 'edit'; id?: string } | null>(null);
  const [promoForm, setPromoForm] = useState<PromoFormState>({
    code: '',
    title: '',
    discountType: 'percent',
    discountValue: 15,
    applicableOwner: 'all',
    maxRedemptions: 100,
    expiresAtJalali: '1404/12/29',
    isActive: true,
  });
  const [promoErrors, setPromoErrors] = useState<Record<string, string>>({});
  const [deletePromoTarget, setDeletePromoTarget] = useState<PromotionCode | null>(null);

  const filteredTaxRules = useMemo(() => {
    const q = taxSearch.trim().toLowerCase();
    return taxRules.filter((r) => {
      if (taxStatusFilter === 'active' && !r.isActive) return false;
      if (taxStatusFilter === 'inactive' && r.isActive) return false;
      if (q) {
        const hay = `${r.title} ${r.code}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [taxRules, taxSearch, taxStatusFilter]);

  const filteredPromotions = useMemo(() => {
    const q = promoSearch.trim().toLowerCase();
    return promotions.filter((p) => {
      if (promoStatusFilter === 'active' && !p.isActive) return false;
      if (promoStatusFilter === 'inactive' && p.isActive) return false;
      if (promoTypeFilter !== 'all' && p.discountType !== promoTypeFilter) return false;
      if (promoOwnerFilter === 'everyone' && p.applicableOwner !== 'all') return false;
      if (promoOwnerFilter === 'organization' && p.applicableOwner !== 'organization') return false;
      if (promoOwnerFilter === 'personal' && p.applicableOwner !== 'personal') return false;
      if (q) {
        const hay = `${p.code} ${p.title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [promotions, promoSearch, promoStatusFilter, promoTypeFilter, promoOwnerFilter]);

  const taxActiveFilterCount = taxStatusFilter !== 'all' ? 1 : 0;
  const promoActiveFilterCount =
    (promoStatusFilter !== 'all' ? 1 : 0) +
    (promoTypeFilter !== 'all' ? 1 : 0) +
    (promoOwnerFilter !== 'all' ? 1 : 0);

  if (!canView) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به مالیات و کدهای تخفیف مجاز نیست"
          permissionKey="platform.billing.view"
        />
      </PageSurface>
    );
  }

  const openCreateTax = () => {
    setTaxForm({
      code: '',
      title: '',
      ratePercent: 10,
      effectiveFromJalali: '1404/09/05',
      isActive: true,
    });
    setTaxErrors({});
    setTaxModal({ mode: 'create' });
  };

  const openEditTax = (row: TaxRule) => {
    setTaxForm({
      code: row.code,
      title: row.title,
      ratePercent: row.ratePercent,
      effectiveFromJalali: row.effectiveFromJalali,
      isActive: row.isActive,
    });
    setTaxErrors({});
    setTaxModal({ mode: 'edit', id: row.id });
  };

  const handleSubmitTax = () => {
    const errs: Record<string, string> = {};
    if (taxForm.code.trim().length < 2) errs.code = 'کد قانون مالیاتی الزامی است.';
    if (taxForm.title.trim().length < 2) errs.title = 'عنوان قانون مالیاتی الزامی است.';
    if (taxForm.ratePercent < 0 || taxForm.ratePercent > 50) {
      errs.ratePercent = 'نرخ مالیات باید بین ۰ تا ۵۰ درصد باشد.';
    }
    if (Object.keys(errs).length > 0) {
      setTaxErrors(errs);
      return;
    }
    if (taxModal?.mode === 'create') {
      createTaxRule(taxForm);
    } else if (taxModal?.mode === 'edit' && taxModal.id) {
      updateTaxRule(taxModal.id, {
        code: taxForm.code.trim().toUpperCase(),
        title: taxForm.title.trim(),
        ratePercent: Number(taxForm.ratePercent),
        effectiveFromJalali: taxForm.effectiveFromJalali,
        isActive: taxForm.isActive,
      });
    }
    setTaxModal(null);
  };

  const openCreatePromo = () => {
    setPromoForm({
      code: '',
      title: '',
      discountType: 'percent',
      discountValue: 15,
      applicableOwner: 'all',
      maxRedemptions: 100,
      expiresAtJalali: '1404/12/29',
      isActive: true,
    });
    setPromoErrors({});
    setPromoModal({ mode: 'create' });
  };

  const openEditPromo = (row: PromotionCode) => {
    setPromoForm({
      code: row.code,
      title: row.title,
      discountType: row.discountType,
      discountValue: row.discountValue,
      applicableOwner: row.applicableOwner,
      maxRedemptions: row.maxRedemptions,
      expiresAtJalali: row.expiresAtJalali,
      isActive: row.isActive,
    });
    setPromoErrors({});
    setPromoModal({ mode: 'edit', id: row.id });
  };

  const handleSubmitPromo = () => {
    const errs: Record<string, string> = {};
    if (promoForm.code.trim().length < 3) errs.code = 'کد تخفیف باید حداقل ۳ کاراکتر باشد.';
    if (promoForm.title.trim().length < 2) errs.title = 'عنوان کمپین تخفیف الزامی است.';
    if (promoForm.discountValue <= 0) errs.discountValue = 'مقدار تخفیف باید بزرگ‌تر از صفر باشد.';
    if (promoForm.discountType === 'percent' && promoForm.discountValue > 100) {
      errs.discountValue = 'درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد.';
    }
    if (Object.keys(errs).length > 0) {
      setPromoErrors(errs);
      return;
    }
    if (promoModal?.mode === 'create') {
      createPromotionCode(promoForm);
    } else if (promoModal?.mode === 'edit' && promoModal.id) {
      updatePromotionCode(promoModal.id, {
        code: promoForm.code.trim().toUpperCase(),
        title: promoForm.title.trim(),
        discountType: promoForm.discountType,
        discountValue: Number(promoForm.discountValue),
        applicableOwner: promoForm.applicableOwner,
        maxRedemptions: Number(promoForm.maxRedemptions) || 1,
        expiresAtJalali: promoForm.expiresAtJalali,
        isActive: promoForm.isActive,
      });
    }
    setPromoModal(null);
  };

  const taxColumns: OceanColumn<TaxRule>[] = [
    {
      id: 'title',
      label: 'قانون مالیاتی',
      render: (row) => (
        <div>
          <p className="font-semibold text-[var(--tadbir-text-primary)]">{row.title}</p>
          <p dir="ltr" className="text-[11px] font-mono text-[var(--tadbir-text-muted)] text-right">
            {row.code}
          </p>
        </div>
      ),
    },
    {
      id: 'rate',
      label: 'نرخ مالیات',
      render: (row) => <strong className="tabular-nums">{toPersianDigits(row.ratePercent)}٪</strong>,
    },
    {
      id: 'effective',
      label: 'تاریخ اجرا',
      render: (row) => <span className="text-[12.5px]">{toPersianDigits(row.effectiveFromJalali)}</span>,
    },
    {
      id: 'status',
      label: 'وضعیت',
      render: (row) =>
        row.isActive ? (
          <OceanStatusBadge tone="success" label="فعال" />
        ) : (
          <OceanStatusBadge tone="neutral" label="غیرفعال" />
        ),
    },
    {
      id: 'actions',
      label: 'عملیات',
      align: 'left',
      render: (row) =>
        canManage ? (
          <div className="inline-flex items-center gap-1.5">
            <OceanButton
              variant="secondary"
              size="xs"
              icon={<Pencil className="w-3.5 h-3.5" />}
              onClick={() => openEditTax(row)}
            >
              ویرایش
            </OceanButton>
            <OceanButton
              variant="ghost"
              size="xs"
              icon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={() => setDeleteTaxTarget(row)}
            >
              حذف
            </OceanButton>
          </div>
        ) : null,
    },
  ];

  const promoColumns: OceanColumn<PromotionCode>[] = [
    {
      id: 'code',
      label: 'کد تخفیف',
      sortable: true,
      sortValue: (row) => row.code,
      render: (row) => (
        <div>
          <p dir="ltr" className="font-mono font-bold text-[var(--tadbir-primary-text)] text-right">
            {row.code}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">{row.title}</p>
        </div>
      ),
    },
    {
      id: 'value',
      label: 'مقدار تخفیف',
      render: (row) => (
        <span className="tabular-nums font-medium">
          {row.discountType === 'percent'
            ? `${toPersianDigits(row.discountValue)} درصد`
            : formatToman(row.discountValue)}
        </span>
      ),
    },
    {
      id: 'owner',
      label: 'مخاطب مجاز',
      hideInSimple: true,
      render: (row) => (
        <span className="text-[12px]">
          {row.applicableOwner === 'all'
            ? 'همه حساب‌ها'
            : row.applicableOwner === 'organization'
              ? 'سازمان‌ها'
              : 'حساب‌های شخصی'}
        </span>
      ),
    },
    {
      id: 'usage',
      label: 'مصرف / سقف',
      render: (row) => (
        <span className="tabular-nums text-[12.5px]">
          {toPersianDigits(row.redeemedCount)} از {toPersianDigits(row.maxRedemptions)}
        </span>
      ),
    },
    {
      id: 'expires',
      label: 'تاریخ انقضا',
      hideInSimple: true,
      render: (row) => <span className="text-[12px]">{toPersianDigits(row.expiresAtJalali)}</span>,
    },
    {
      id: 'status',
      label: 'وضعیت',
      render: (row) =>
        row.isActive ? (
          <OceanStatusBadge tone="success" label="فعال" />
        ) : (
          <OceanStatusBadge tone="neutral" label="غیرفعال" />
        ),
    },
    {
      id: 'actions',
      label: 'عملیات',
      align: 'left',
      render: (row) =>
        canManage ? (
          <div className="inline-flex items-center gap-1.5">
            <OceanButton
              variant="secondary"
              size="xs"
              icon={<Pencil className="w-3.5 h-3.5" />}
              onClick={() => openEditPromo(row)}
            >
              ویرایش
            </OceanButton>
            <OceanButton
              variant="ghost"
              size="xs"
              icon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={() => setDeletePromoTarget(row)}
            >
              حذف
            </OceanButton>
          </div>
        ) : null,
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · قوانین مالی"
        title="قوانین مالیاتی و کدهای تخفیف"
        subtitle="تعریف نرخ‌های مالیات بر ارزش افزوده و مدیریت کمپین‌های کد تخفیف برای پیش‌فاکتورها و تمدید اشتراک‌ها."
        actions={
          canManage ? (
            activeTab === 'tax' ? (
              <OceanButton variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreateTax}>
                افزودن قانون مالیاتی
              </OceanButton>
            ) : (
              <OceanButton variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreatePromo}>
                تعریف کد تخفیف جدید
              </OceanButton>
            )
          ) : undefined
        }
      />

      <OceanSegmentedTabs
        ariaLabel="بخش‌های مالیات و تخفیف"
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
        tabs={[
          { id: 'promotions', label: 'کدهای تخفیف و کمپین‌ها', count: promotions.length },
          { id: 'tax', label: 'قوانین مالیاتی', count: taxRules.length },
        ]}
      />

      {activeTab === 'tax' ? (
        <div className="space-y-4">
          <PlatformFilterBar
            searchValue={taxSearch}
            onSearchChange={setTaxSearch}
            searchPlaceholder="جستجوی عنوان یا کد قانون مالیاتی..."
            activeFilterCount={taxActiveFilterCount}
            onResetFilters={() => {
              setTaxSearch('');
              setTaxStatusFilter('all');
            }}
          >
            <OceanField label="وضعیت قانون" htmlFor="tax-filter-status">
              <OceanSelect
                id="tax-filter-status"
                size="sm"
                value={taxStatusFilter}
                onChange={(e) => setTaxStatusFilter(e.target.value as typeof taxStatusFilter)}
                options={[
                  { value: 'all', label: 'همه قوانین' },
                  { value: 'active', label: 'فعال' },
                  { value: 'inactive', label: 'غیرفعال' },
                ]}
              />
            </OceanField>
          </PlatformFilterBar>

          <OceanDataTable
            tableId="platform-tax-rules"
            rows={filteredTaxRules}
            columns={taxColumns}
            totalUnfilteredCount={taxRules.length}
            onResetFilters={() => {
              setTaxSearch('');
              setTaxStatusFilter('all');
            }}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <PlatformFilterBar
            searchValue={promoSearch}
            onSearchChange={setPromoSearch}
            searchPlaceholder="جستجوی کد تخفیف یا عنوان کمپین..."
            activeFilterCount={promoActiveFilterCount}
            onResetFilters={() => {
              setPromoSearch('');
              setPromoStatusFilter('all');
              setPromoTypeFilter('all');
              setPromoOwnerFilter('all');
            }}
          >
            <OceanField label="وضعیت کد تخفیف" htmlFor="promo-filter-status">
              <OceanSelect
                id="promo-filter-status"
                size="sm"
                value={promoStatusFilter}
                onChange={(e) => setPromoStatusFilter(e.target.value as typeof promoStatusFilter)}
                options={[
                  { value: 'all', label: 'همه وضعیت‌ها' },
                  { value: 'active', label: 'فعال' },
                  { value: 'inactive', label: 'غیرفعال' },
                ]}
              />
            </OceanField>

            <OceanField label="نوع تخفیف" htmlFor="promo-filter-type">
              <OceanSelect
                id="promo-filter-type"
                size="sm"
                value={promoTypeFilter}
                onChange={(e) => setPromoTypeFilter(e.target.value as typeof promoTypeFilter)}
                options={[
                  { value: 'all', label: 'همه انواع' },
                  { value: 'percent', label: 'درصدی (٪)' },
                  { value: 'fixed_toman', label: 'مبلغ ثابت (تومان)' },
                ]}
              />
            </OceanField>

            <OceanField label="مخاطب مجاز" htmlFor="promo-filter-owner">
              <OceanSelect
                id="promo-filter-owner"
                size="sm"
                value={promoOwnerFilter}
                onChange={(e) => setPromoOwnerFilter(e.target.value as typeof promoOwnerFilter)}
                options={[
                  { value: 'all', label: 'همه کمپین‌ها' },
                  { value: 'everyone', label: 'همه حساب‌ها' },
                  { value: 'organization', label: 'سازمان‌ها' },
                  { value: 'personal', label: 'حساب‌های شخصی' },
                ]}
              />
            </OceanField>
          </PlatformFilterBar>

          <OceanDataTable
            tableId="platform-promotions"
            rows={filteredPromotions}
            columns={promoColumns}
            totalUnfilteredCount={promotions.length}
            onResetFilters={() => {
              setPromoSearch('');
              setPromoStatusFilter('all');
              setPromoTypeFilter('all');
              setPromoOwnerFilter('all');
            }}
          />
        </div>
      )}

      {/* Tax Rule Modal */}
      <OceanDialog
        open={Boolean(taxModal)}
        onClose={() => setTaxModal(null)}
        title={taxModal?.mode === 'create' ? 'افزودن قانون مالیاتی جدید' : 'ویرایش قانون مالیاتی'}
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setTaxModal(null)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleSubmitTax}>
              {taxModal?.mode === 'create' ? 'ثبت قانون مالیاتی' : 'ذخیره تغییرات'}
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <OceanField label="کد قانون" htmlFor="tax-code" required error={taxErrors.code}>
              <OceanInput
                id="tax-code"
                dir="ltr"
                className="text-right font-mono uppercase"
                value={taxForm.code}
                onChange={(e) => setTaxForm((s) => ({ ...s, code: e.target.value }))}
                placeholder="VAT_IR_1404"
                hasError={Boolean(taxErrors.code)}
              />
            </OceanField>
            <OceanField label="نرخ مالیات (٪)" htmlFor="tax-rate" required error={taxErrors.ratePercent}>
              <OceanInput
                id="tax-rate"
                type="number"
                min={0}
                max={50}
                value={taxForm.ratePercent}
                onChange={(e) => setTaxForm((s) => ({ ...s, ratePercent: Number(e.target.value) }))}
                hasError={Boolean(taxErrors.ratePercent)}
              />
            </OceanField>
          </div>
          <OceanField label="عنوان قانون مالیاتی" htmlFor="tax-title" required error={taxErrors.title}>
            <OceanInput
              id="tax-title"
              value={taxForm.title}
              onChange={(e) => setTaxForm((s) => ({ ...s, title: e.target.value }))}
              placeholder="مالیات بر ارزش افزوده (نرخ استاندارد)"
              hasError={Boolean(taxErrors.title)}
            />
          </OceanField>
          <OceanField label="تاریخ شروع اجرا" htmlFor="tax-effective">
            <JalaliDatePicker
              id="tax-effective"
              value={taxForm.effectiveFromJalali}
              onChange={(next) => setTaxForm((s) => ({ ...s, effectiveFromJalali: next }))}
            />
          </OceanField>
          <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/65 p-3.5">
            <ToggleSwitch
              checked={taxForm.isActive}
              onChange={(next) => setTaxForm((s) => ({ ...s, isActive: next }))}
              label="قانون مالیاتی فعال باشد"
            />
          </div>
        </div>
      </OceanDialog>

      {/* Promotion Code Modal */}
      <OceanDialog
        open={Boolean(promoModal)}
        onClose={() => setPromoModal(null)}
        title={promoModal?.mode === 'create' ? 'تعریف کد تخفیف جدید' : 'ویرایش کد تخفیف'}
        maxWidthClass="max-w-xl"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setPromoModal(null)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleSubmitPromo}>
              {promoModal?.mode === 'create' ? 'ثبت کد تخفیف' : 'ذخیره تغییرات'}
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <OceanField label="کد تخفیف" htmlFor="promo-code" required error={promoErrors.code}>
              <OceanInput
                id="promo-code"
                dir="ltr"
                className="text-right font-mono uppercase"
                value={promoForm.code}
                onChange={(e) => setPromoForm((s) => ({ ...s, code: e.target.value }))}
                placeholder="WINTER20"
                hasError={Boolean(promoErrors.code)}
              />
            </OceanField>
            <OceanField label="عنوان کمپین" htmlFor="promo-title" required error={promoErrors.title}>
              <OceanInput
                id="promo-title"
                value={promoForm.title}
                onChange={(e) => setPromoForm((s) => ({ ...s, title: e.target.value }))}
                placeholder="تخفیف تمدید زمستانه"
                hasError={Boolean(promoErrors.title)}
              />
            </OceanField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <OceanField label="نوع تخفیف" htmlFor="promo-type">
              <OceanSelect
                id="promo-type"
                value={promoForm.discountType}
                onChange={(e) =>
                  setPromoForm((s) => ({ ...s, discountType: e.target.value as 'percent' | 'fixed_toman' }))
                }
                options={[
                  { value: 'percent', label: 'درصدی (٪)' },
                  { value: 'fixed_toman', label: 'مبلغ ثابت (تومان)' },
                ]}
              />
            </OceanField>
            <OceanField
              label={promoForm.discountType === 'percent' ? 'درصد تخفیف' : 'مبلغ تخفیف (تومان)'}
              htmlFor="promo-val"
              required
              error={promoErrors.discountValue}
            >
              <OceanInput
                id="promo-val"
                type="number"
                min={1}
                value={promoForm.discountValue}
                onChange={(e) => setPromoForm((s) => ({ ...s, discountValue: Number(e.target.value) }))}
                hasError={Boolean(promoErrors.discountValue)}
              />
            </OceanField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <OceanField label="مخاطب مجاز" htmlFor="promo-owner">
              <OceanSelect
                id="promo-owner"
                value={promoForm.applicableOwner}
                onChange={(e) =>
                  setPromoForm((s) => ({ ...s, applicableOwner: e.target.value as 'all' | BillingOwnerType }))
                }
                options={[
                  { value: 'all', label: 'همه حساب‌ها' },
                  { value: 'organization', label: 'سازمان‌ها' },
                  { value: 'personal', label: 'حساب‌های شخصی' },
                ]}
              />
            </OceanField>
            <OceanField label="سقف استفاده" htmlFor="promo-max">
              <OceanInput
                id="promo-max"
                type="number"
                min={1}
                value={promoForm.maxRedemptions}
                onChange={(e) => setPromoForm((s) => ({ ...s, maxRedemptions: Number(e.target.value) }))}
              />
            </OceanField>
            <OceanField label="تاریخ انقضا" htmlFor="promo-exp">
              <JalaliDatePicker
                id="promo-exp"
                value={promoForm.expiresAtJalali}
                onChange={(next) => setPromoForm((s) => ({ ...s, expiresAtJalali: next }))}
              />
            </OceanField>
          </div>
          <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/65 p-3.5">
            <ToggleSwitch
              checked={promoForm.isActive}
              onChange={(next) => setPromoForm((s) => ({ ...s, isActive: next }))}
              label="کد تخفیف فعال و قابل استفاده باشد"
            />
          </div>
        </div>
      </OceanDialog>

      <OceanConfirmDialog
        open={Boolean(deleteTaxTarget)}
        onClose={() => setDeleteTaxTarget(null)}
        onConfirm={() => {
          if (deleteTaxTarget) deleteTaxRule(deleteTaxTarget.id);
        }}
        danger
        title="حذف قانون مالیاتی"
        message={deleteTaxTarget ? `آیا از حذف قانون «${deleteTaxTarget.title}» اطمینان دارید؟` : ''}
        confirmLabel="حذف قانون"
      />

      <OceanConfirmDialog
        open={Boolean(deletePromoTarget)}
        onClose={() => setDeletePromoTarget(null)}
        onConfirm={() => {
          if (deletePromoTarget) deletePromotionCode(deletePromoTarget.id);
        }}
        danger
        title="حذف کد تخفیف"
        message={deletePromoTarget ? `آیا از حذف کد تخفیف «${deletePromoTarget.code}» اطمینان دارید؟` : ''}
        confirmLabel="حذف کد"
      />
    </PageSurface>
  );
};

/* ==================== 3. Platform Billing Operations & Reconciliation ==================== */

type BillingDetailItem =
  | { kind: 'recon'; data: ReconciliationFinding }
  | { kind: 'order'; data: OrderRecord }
  | { kind: 'payment'; data: PaymentAttempt }
  | { kind: 'sub'; data: SubscriptionRecord }
  | { kind: 'doc'; data: FinancialDocument };

export const PlatformBillingOpsPage: React.FC = () => {
  const {
    user,
    orders,
    payments,
    subscriptions,
    documents,
    reconciliationFindings,
    resolveReconciliationFinding,
  } = useTadbir();

  const canView =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');
  const canManage = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');

  const [tab, setTab] = useState<'reconciliation' | 'orders' | 'payments' | 'subscriptions' | 'documents'>(
    'reconciliation'
  );
  const [detailItem, setDetailItem] = useState<BillingDetailItem | null>(null);
  const [confirmRecon, setConfirmRecon] = useState<ReconciliationFinding | null>(null);

  if (!canView) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به عملیات مالی و مغایرت‌گیری مجاز نیست"
          permissionKey="platform.billing.view"
        />
      </PageSurface>
    );
  }

  const reconColumns: OceanColumn<ReconciliationFinding>[] = [
    {
      id: 'code',
      label: 'شناسه مغایرت',
      render: (row) => (
        <div>
          <p dir="ltr" className="font-mono text-[12px] font-semibold text-[var(--tadbir-text-primary)] text-right">
            {row.code}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            سفارش {row.orderNumber} · مرجع {row.paymentReference}
          </p>
        </div>
      ),
    },
    {
      id: 'type',
      label: 'نوع مغایرت',
      render: (row) => <span className="font-medium text-[12.5px]">{getDiscrepancyTypeLabel(row.discrepancyType)}</span>,
    },
    {
      id: 'summary',
      label: 'شرح',
      hideInSimple: true,
      render: (row) => <span className="text-[12.5px] text-[var(--tadbir-text-secondary)]">{row.summary}</span>,
    },
    {
      id: 'severity',
      label: 'شدت',
      groupValue: (row) => (row.severity === 'critical' ? 'بحرانی' : 'هشدار'),
      render: (row) =>
        row.severity === 'critical' ? (
          <OceanStatusBadge tone="danger" label="بحرانی" />
        ) : (
          <OceanStatusBadge tone="warning" label="هشدار" />
        ),
    },
    {
      id: 'status',
      label: 'وضعیت',
      groupValue: (row) => (row.status === 'resolved' ? 'رفع‌شده' : 'در دست بررسی'),
      render: (row) =>
        row.status === 'resolved' ? (
          <OceanStatusBadge tone="success" label="رفع‌شده" />
        ) : (
          <OceanStatusBadge tone="warning" label="در دست بررسی" />
        ),
    },
    {
      id: 'actions',
      label: 'اقدام',
      align: 'left',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <OceanButton
            variant="ghost"
            size="xs"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => setDetailItem({ kind: 'recon', data: row })}
          >
            جزئیات
          </OceanButton>
          {canManage && row.status !== 'resolved' && (
            <OceanButton
              variant="primary"
              size="xs"
              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
              onClick={() => setConfirmRecon(row)}
            >
              تطبیق و رفع
            </OceanButton>
          )}
        </div>
      ),
    },
  ];

  const orderColumns: OceanColumn<OrderRecord>[] = [
    {
      id: 'order',
      label: 'سفارش / مالک',
      render: (row) => (
        <div>
          <p dir="ltr" className="font-mono text-[12px] font-semibold text-right">{row.orderNumber}</p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">{row.ownerName}</p>
        </div>
      ),
    },
    { id: 'plan', label: 'طرح اشتراک', render: (row) => <span>{row.planName}</span> },
    {
      id: 'amount',
      label: 'مبلغ نهایی',
      sortable: true,
      sortValue: (row) => row.finalAmountToman,
      render: (row) => <span className="tabular-nums font-medium">{formatToman(row.finalAmountToman)}</span>,
    },
    {
      id: 'status',
      label: 'وضعیت',
      render: (row) => {
        const st = getOrderStatusPresentation(row.status);
        return <OceanStatusBadge tone={st.tone} label={st.label} />;
      },
    },
    {
      id: 'date',
      label: 'تاریخ ثبت',
      hideInSimple: true,
      render: (row) => <span className="text-[12px] text-[var(--tadbir-text-muted)]">{row.createdAtJalali}</span>,
    },
  ];

  const paymentColumns: OceanColumn<PaymentAttempt>[] = [
    {
      id: 'ref',
      label: 'مرجع پرداخت',
      render: (row) => (
        <div>
          <p dir="ltr" className="font-mono text-[12px] font-semibold text-right">{row.referenceCode}</p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">{row.ownerName}</p>
        </div>
      ),
    },
    {
      id: 'amount',
      label: 'مبلغ',
      render: (row) => <span className="tabular-nums font-medium">{formatToman(row.amountToman)}</span>,
    },
    {
      id: 'state',
      label: 'وضعیت پرداخت',
      render: (row) => {
        const p = evaluatePaymentPresentation(row);
        return <OceanStatusBadge tone={p.tone} label={p.labelFa} />;
      },
    },
    { id: 'date', label: 'تاریخ ثبت', render: (row) => <span className="text-[12px]">{row.createdAtJalali}</span> },
  ];

  const subColumns: OceanColumn<SubscriptionRecord>[] = [
    { id: 'owner', label: 'مالک اشتراک', render: (row) => <span className="font-semibold">{row.ownerName}</span> },
    { id: 'plan', label: 'طرح فعال', render: (row) => <span>{row.planName}</span> },
    {
      id: 'status',
      label: 'وضعیت',
      render: (row) => {
        const st = getSubscriptionStatusPresentation(row.status);
        return <OceanStatusBadge tone={st.tone} label={st.label} />;
      },
    },
    { id: 'ends', label: 'پایان دوره', render: (row) => <span>{row.endsAtJalali ?? 'بدون انقضا'}</span> },
  ];

  const docColumns: OceanColumn<FinancialDocument>[] = [
    { id: 'num', label: 'شماره سند', render: (row) => <span dir="ltr" className="font-mono text-[12px] font-semibold">{row.documentNumber}</span> },
    { id: 'owner', label: 'مالک', render: (row) => <span>{row.ownerName}</span> },
    { id: 'amount', label: 'مبلغ کل', render: (row) => <span className="tabular-nums font-medium">{formatToman(row.finalAmountToman)}</span> },
    {
      id: 'status',
      label: 'وضعیت',
      render: (row) => {
        const st = getDocumentStatusPresentation(row.status);
        return <OceanStatusBadge tone={st.tone} label={st.label} />;
      },
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · عملیات مالی"
        title="عملیات مالی، سفارش‌ها، پرداخت‌ها و مغایرت‌ها"
        subtitle="پایش یکپارچه تمام رکوردهای مالی پلتفرم، بررسی جزئیات اسناد و رسیدگی به مغایرت‌های پرداخت."
      />

      <OceanSegmentedTabs
        ariaLabel="بخش‌های عملیات مالی پلتفرم"
        activeId={tab}
        onChange={(id) => setTab(id as typeof tab)}
        tabs={[
          { id: 'reconciliation', label: 'مغایرت‌گیری مالی', count: reconciliationFindings.length },
          { id: 'orders', label: 'سفارش‌ها', count: orders.length },
          { id: 'payments', label: 'پرداخت‌ها', count: payments.length },
          { id: 'subscriptions', label: 'اشتراک‌ها', count: subscriptions.length },
          { id: 'documents', label: 'اسناد مالی', count: documents.length },
        ]}
      />

      {tab === 'reconciliation' && (
        <OceanDataTable
          tableId="platform-recon"
          rows={reconciliationFindings}
          columns={reconColumns}
          searchPlaceholder="جستجوی شناسه مغایرت، شماره سفارش یا مرجع پرداخت..."
          searchPredicate={(r, q) =>
            r.code.toLowerCase().includes(q) ||
            r.orderNumber.toLowerCase().includes(q) ||
            r.summary.toLowerCase().includes(q)
          }
          onRowClick={(row) => setDetailItem({ kind: 'recon', data: row })}
        />
      )}
      {tab === 'orders' && (
        <OceanDataTable
          tableId="platform-orders"
          rows={orders}
          columns={orderColumns}
          searchPlaceholder="جستجوی شماره سفارش یا مالک..."
          searchPredicate={(r, q) =>
            r.orderNumber.toLowerCase().includes(q) || r.ownerName.toLowerCase().includes(q)
          }
          onRowClick={(row) => setDetailItem({ kind: 'order', data: row })}
        />
      )}
      {tab === 'payments' && (
        <OceanDataTable
          tableId="platform-payments"
          rows={payments}
          columns={paymentColumns}
          searchPlaceholder="جستجوی مرجع پرداخت یا مالک..."
          searchPredicate={(r, q) =>
            r.referenceCode.toLowerCase().includes(q) || r.ownerName.toLowerCase().includes(q)
          }
          onRowClick={(row) => setDetailItem({ kind: 'payment', data: row })}
        />
      )}
      {tab === 'subscriptions' && (
        <OceanDataTable
          tableId="platform-subs"
          rows={subscriptions}
          columns={subColumns}
          searchPlaceholder="جستجوی مالک یا طرح اشتراک..."
          searchPredicate={(r, q) =>
            r.ownerName.toLowerCase().includes(q) || r.planName.toLowerCase().includes(q)
          }
          onRowClick={(row) => setDetailItem({ kind: 'sub', data: row })}
        />
      )}
      {tab === 'documents' && (
        <OceanDataTable
          tableId="platform-docs"
          rows={documents}
          columns={docColumns}
          searchPlaceholder="جستجوی شماره سند یا مالک..."
          searchPredicate={(r, q) =>
            r.documentNumber.toLowerCase().includes(q) || r.ownerName.toLowerCase().includes(q)
          }
          onRowClick={(row) => setDetailItem({ kind: 'doc', data: row })}
        />
      )}

      {/* Centered Financial Record Detail Modal */}
      <OceanDialog
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={
          detailItem?.kind === 'recon'
            ? `جزئیات مغایرت ${detailItem.data.code}`
            : detailItem?.kind === 'order'
              ? `جزئیات سفارش ${detailItem.data.orderNumber}`
              : detailItem?.kind === 'payment'
                ? `جزئیات پرداخت ${detailItem.data.referenceCode}`
                : detailItem?.kind === 'sub'
                  ? `جزئیات اشتراک ${detailItem.data.ownerName}`
                  : detailItem?.kind === 'doc'
                    ? `جزئیات سند مالی ${detailItem.data.documentNumber}`
                    : ''
        }
        maxWidthClass="max-w-xl"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setDetailItem(null)}>
              بستن
            </OceanButton>
            {detailItem?.kind === 'recon' && canManage && detailItem.data.status !== 'resolved' && (
              <OceanButton
                variant="primary"
                icon={<CheckCircle2 className="w-4 h-4" />}
                onClick={() => {
                  const target = detailItem.data;
                  setDetailItem(null);
                  setConfirmRecon(target);
                }}
              >
                تطبیق و رفع مغایرت
              </OceanButton>
            )}
          </>
        }
      >
        {detailItem?.kind === 'recon' && (
          <OceanPanel className="space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">نوع مغایرت</span>
              <strong>{getDiscrepancyTypeLabel(detailItem.data.discrepancyType)}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">شماره سفارش</span>
              <span dir="ltr" className="font-mono">{detailItem.data.orderNumber}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">مرجع پرداخت</span>
              <span dir="ltr" className="font-mono">{detailItem.data.paymentReference}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">زمان شناسایی</span>
              <span>{detailItem.data.detectedAtJalali}</span>
            </div>
            <p className="pt-2 border-t border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-secondary)] leading-relaxed">
              {detailItem.data.summary}
            </p>
          </OceanPanel>
        )}

        {detailItem?.kind === 'order' && (
          <OceanPanel className="space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">مالک سفارش</span>
              <strong>{detailItem.data.ownerName}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">طرح اشتراک</span>
              <span>{detailItem.data.planName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">جمع پایه</span>
              <span className="tabular-nums">{formatToman(detailItem.data.subtotalToman)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">تخفیف</span>
              <span className="tabular-nums">{formatToman(detailItem.data.discountToman)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">مالیات</span>
              <span className="tabular-nums">{formatToman(detailItem.data.taxToman)}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[var(--tadbir-border-subtle)]">
              <span className="font-semibold">مبلغ نهایی</span>
              <strong className="tabular-nums text-[var(--tadbir-primary-text)]">
                {formatToman(detailItem.data.finalAmountToman)}
              </strong>
            </div>
          </OceanPanel>
        )}

        {detailItem?.kind === 'payment' && (
          <OceanPanel className="space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">مالک</span>
              <strong>{detailItem.data.ownerName}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">شماره سفارش</span>
              <span dir="ltr" className="font-mono">{detailItem.data.orderNumber}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">مبلغ</span>
              <strong className="tabular-nums">{formatToman(detailItem.data.amountToman)}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">تاریخ ثبت</span>
              <span>{detailItem.data.createdAtJalali}</span>
            </div>
            {detailItem.data.verifiedAtJalali && (
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">تاریخ تأیید</span>
                <span>{detailItem.data.verifiedAtJalali}</span>
              </div>
            )}
            {detailItem.data.failureReason && (
              <p className="pt-2 border-t border-[var(--tadbir-border-subtle)] text-[var(--tadbir-error-fg)]">
                علت خطا: {detailItem.data.failureReason}
              </p>
            )}
          </OceanPanel>
        )}

        {detailItem?.kind === 'sub' && (
          <OceanPanel className="space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">مالک اشتراک</span>
              <strong>{detailItem.data.ownerName}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">طرح فعال</span>
              <strong>{detailItem.data.planName}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">تاریخ شروع</span>
              <span>{detailItem.data.startsAtJalali}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">تاریخ پایان دوره</span>
              <span>{detailItem.data.endsAtJalali ?? 'بدون انقضا'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--tadbir-text-muted)]">وضعیت سهمیه</span>
              <OceanStatusBadge
                tone={detailItem.data.isOverQuota ? 'danger' : 'success'}
                label={detailItem.data.isOverQuota ? 'عبور از سهمیه' : 'در محدوده مجاز'}
              />
            </div>
          </OceanPanel>
        )}

        {detailItem?.kind === 'doc' && (
          <div className="space-y-3 text-[13px]">
            <OceanPanel className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">نوع سند</span>
                <strong>{detailItem.data.documentType === 'invoice' ? 'صورت‌حساب رسمی' : 'رسید پرداخت'}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">مالک</span>
                <strong>{detailItem.data.ownerName}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">تاریخ صدور</span>
                <span>{detailItem.data.issuedAtJalali}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-muted)]">مبلغ کل</span>
                <strong className="tabular-nums">{formatToman(detailItem.data.finalAmountToman)}</strong>
              </div>
            </OceanPanel>
            {detailItem.data.lineItems.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[12px] font-semibold text-[var(--tadbir-text-secondary)]">اقلام سند</p>
                {detailItem.data.lineItems.map((li, idx) => (
                  <div
                    key={idx}
                    className="rounded-[12px] border border-[var(--tadbir-border-subtle)] p-3 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <div>
                      <p className="font-medium text-[var(--tadbir-text-primary)]">{li.title}</p>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)]">{li.periodLabel}</p>
                    </div>
                    <strong className="tabular-nums shrink-0">{formatToman(li.totalToman)}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </OceanDialog>

      <OceanConfirmDialog
        open={Boolean(confirmRecon)}
        onClose={() => setConfirmRecon(null)}
        onConfirm={() => {
          if (confirmRecon) resolveReconciliationFinding(confirmRecon.id);
        }}
        title="تأیید تطبیق و رفع مغایرت مالی"
        message={
          confirmRecon
            ? `با تأیید این عملیات، مغایرت ${confirmRecon.code} مربوط به سفارش ${confirmRecon.orderNumber} تطبیق داده شده و پرداخت مرتبط در وضعیت تأییدشده ثبت می‌شود.`
            : ''
        }
        confirmLabel="تطبیق و رفع مغایرت"
      />
    </PageSurface>
  );
};
