import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Check, Percent, ShoppingCart } from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  formatToman,
  hasVerifiedPermission,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type { BillingOwnerType, BillingPeriod, PlanCatalogItem } from '../../core/types';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanBackendNotice, OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';

export const PlanCatalogPage: React.FC<{ ownerScope: BillingOwnerType }> = ({ ownerScope }) => {
  const { organizationId } = useParams<{ organizationId?: string }>();
  const navigate = useNavigate();
  const {
    user,
    organizations,
    plans,
    subscriptions,
    isBackendConnected,
    runBackendAction,
    changeOwnerSubscriptionPlan,
  } = useTadbir();

  const [selectedPeriod, setSelectedPeriod] = useState<BillingPeriod>('quarterly');
  const [promoCode, setPromoCode] = useState('');

  const org = useMemo(
    () => (ownerScope === 'organization' ? organizations.find((o) => o.id === organizationId) ?? null : null),
    [ownerScope, organizations, organizationId]
  );

  if (ownerScope === 'organization') {
    if (!org) {
      return (
        <PageSurface>
          <OceanForbiddenState title="سازمان در دسترس نیست" />
        </PageSurface>
      );
    }
    const canView = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.billing.view');
    if (!canView) {
      return (
        <PageSurface>
          <OceanForbiddenState
            title="دسترسی به کاتالوگ طرح‌های سازمان مجاز نیست"
            permissionKey="organization.billing.view"
          />
        </PageSurface>
      );
    }
  }

  const canManage =
    ownerScope === 'personal'
      ? true
      : hasVerifiedPermission(org?.myPermissions ?? [], 'organization', 'organization.billing.manage');

  const ownerId = ownerScope === 'organization' ? org!.id : user.id;
  const basePath = ownerScope === 'organization' ? `/organizations/${org!.id}/billing` : '/billing';

  const currentSub = subscriptions.find((s) => s.ownerType === ownerScope && s.ownerId === ownerId);

  // Only published plans matching the selected owner scope are shown in customer catalog
  const scopedPlans = useMemo(
    () => plans.filter((p) => p.targetOwner === ownerScope && p.versionStatus === 'published'),
    [plans, ownerScope]
  );

  const handleRequestQuote = async (plan: PlanCatalogItem) => {
    const isRenewal = currentSub?.planCode === plan.code;
    const res = await runBackendAction({
      method: 'POST',
      endpoint: '/api/v1/billing/quotes',
      body: {
        ownerType: ownerScope,
        ownerId,
        planCode: plan.code,
        period: selectedPeriod,
        promotionCode: promoCode.trim() || null,
        actionType: isRenewal ? 'manual_renewal' : currentSub?.planTier === 'free' ? 'new_purchase' : 'immediate_upgrade',
      },
      operationLabelFa: `استعلام پیش‌فاکتور طرح «${plan.name}» از سرور`,
    });
    if (res.ok) {
      navigate(`${basePath}/checkout`);
    }
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={ownerScope === 'organization' ? `کاتالوگ طرح‌های سازمانی · ${org?.name}` : 'کاتالوگ طرح‌های شخصی'}
        title="انتخاب طرح و مقایسه سهمیه‌ها"
        subtitle="فقط دوره‌های منتشرشده (ماهانه، سه‌ماهه و سالانه) نمایش داده می‌شوند. مبلغ نهایی با اعمال کد تخفیف و مالیات منحصراً توسط سرور به تومان (عدد صحیح) محاسبه می‌شود."
        actions={
          <OceanButton
            variant="secondary"
            size="sm"
            icon={<ArrowRight className="w-3.5 h-3.5" />}
            onClick={() => navigate(basePath)}
          >
            بازگشت به اشتراک
          </OceanButton>
        }
      />

      {!isBackendConnected && <OceanBackendNotice endpoint="GET /api/v1/billing/plans" compact />}

      {/* Period Selector & Promo Input */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-[var(--ocean-ink-secondary)] block">
            دوره صورت‌حساب (فقط دوره‌های منتشرشده)
          </span>
          <OceanSegmentedTabs
            ariaLabel="انتخاب دوره صورت‌حساب"
            activeId={selectedPeriod}
            onChange={(id) => setSelectedPeriod(id as BillingPeriod)}
            tabs={[
              { id: 'monthly', label: 'ماهانه (۱ ماه)' },
              { id: 'quarterly', label: 'سه‌ماهه (۳ ماه)' },
              { id: 'annual', label: 'سالانه (۱۲ ماه)' },
            ]}
          />
        </div>

        <div className="w-full md:w-72">
          <OceanField label="کد تخفیف (اختیاری)" htmlFor="catalog-promo">
            <div className="relative">
              <Percent className="w-3.5 h-3.5 text-[var(--ocean-ink-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
              <OceanInput
                id="catalog-promo"
                dir="ltr"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="TADBIR15"
                className="pr-8 font-mono"
              />
            </div>
          </OceanField>
        </div>
      </div>

      {/* Plan Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {scopedPlans.map((plan) => {
          const isCurrent = currentSub?.planCode === plan.code;
          const periodPrice = plan.prices.find((p) => p.period === selectedPeriod && p.published);

          return (
            <OceanWidget
              key={plan.id}
              className={`flex flex-col justify-between gap-5 ${
                isCurrent ? 'border-[var(--ocean-primary)] ring-1 ring-[var(--ocean-primary)]/20' : ''
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[17px] font-bold text-[var(--ocean-ink)]">{plan.name}</h2>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                      نسخه منتشرشده {toPersianDigits(plan.versionNumber)}
                    </p>
                  </div>
                  {isCurrent && <OceanStatusBadge tone="info" label="طرح فعلی" />}
                </div>

                <p className="text-[12.5px] text-[var(--ocean-ink-secondary)] leading-relaxed">
                  {plan.summary}
                </p>

                {/* Price Display */}
                <OceanPanel className="py-3 px-3.5">
                  {plan.tier === 'free' ? (
                    <div>
                      <p className="text-[20px] font-bold text-[var(--ocean-ink)]">رایگان</p>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">بدون هزینه اشتراک پایه</p>
                    </div>
                  ) : periodPrice ? (
                    <div>
                      <p className="text-[20px] font-bold text-[var(--ocean-ink)] tabular-nums">
                        {formatToman(periodPrice.priceToman)}
                      </p>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        برای دوره {periodPrice.periodLabel} · پیش از محاسبه مالیات و تخفیف سرور
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-[14px] font-semibold text-[var(--ocean-ink-muted)]">
                        دوره انتخاب‌شده منتشر نشده است
                      </p>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        {plan.unavailableReason ?? 'لطفاً دوره دیگری انتخاب کنید.'}
                      </p>
                    </div>
                  )}
                </OceanPanel>

                {/* Resource Quotas */}
                <ul className="space-y-2 text-[12.5px] text-[var(--ocean-ink-secondary)]">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--ocean-primary)] shrink-0" />
                    <span>تا {toPersianDigits(plan.limits.workspaces)} فضای کاری</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--ocean-primary)] shrink-0" />
                    <span>تا {toPersianDigits(plan.limits.members)} عضو مجاز</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--ocean-primary)] shrink-0" />
                    <span>تا {toPersianDigits(plan.limits.activeProjects)} پروژه فعال</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--ocean-primary)] shrink-0" />
                    <span>{toPersianDigits(plan.limits.storageMb)} مگابایت فضای ذخیره‌سازی</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[var(--ocean-primary)] shrink-0" />
                    <span>{toPersianDigits(plan.entitledModuleKeys.length)} ماژول مجاز در اشتراک</span>
                  </li>
                </ul>
              </div>

              <div className="pt-2 border-t border-[var(--ocean-border-subtle)] space-y-2">
                {plan.tier === 'free' ? (
                  !isBackendConnected ? (
                    <OceanButton
                      variant="secondary"
                      className="w-full"
                      disabled={isCurrent || !canManage}
                      onClick={() =>
                        changeOwnerSubscriptionPlan({
                          ownerType: ownerScope,
                          ownerId,
                          planCode: plan.code,
                        })
                      }
                    >
                      {isCurrent ? 'طرح رایگان فعال است' : 'شبیه‌سازی توسعه: تغییر به رایگان'}
                    </OceanButton>
                  ) : (
                    <OceanButton variant="secondary" className="w-full" disabled>
                      {isCurrent ? 'طرح رایگان فعال است' : 'کاهش به رایگان از طریق درخواست پشتیبانی'}
                    </OceanButton>
                  )
                ) : !plan.availableForPurchase || !periodPrice ? (
                  <OceanButton variant="secondary" className="w-full" disabled>
                    غیرقابل خرید آنلاین
                  </OceanButton>
                ) : (
                  <>
                    <OceanButton
                      variant="primary"
                      className="w-full"
                      disabled={!canManage}
                      icon={<ShoppingCart className="w-3.5 h-3.5" />}
                      onClick={() => handleRequestQuote(plan)}
                    >
                      {isCurrent ? 'دریافت پیش‌فاکتور تمدید' : 'صدور پیش‌فاکتور و پرداخت'}
                    </OceanButton>
                    {!isBackendConnected && !isCurrent && (
                      <OceanButton
                        variant="ghost"
                        size="sm"
                        className="w-full"
                        disabled={!canManage}
                        onClick={() =>
                          changeOwnerSubscriptionPlan({
                            ownerType: ownerScope,
                            ownerId,
                            planCode: plan.code,
                          })
                        }
                      >
                        شبیه‌سازی توسعه: اعمال «{plan.name}» (بدون پرداخت)
                      </OceanButton>
                    )}
                  </>
                )}
              </div>
            </OceanWidget>
          );
        })}
      </div>
    </PageSurface>
  );
};
