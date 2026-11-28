import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  CreditCard,
  FileCheck2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  evaluatePaymentPresentation,
  formatToman,
  hasVerifiedPermission,
  isOrderActionable,
  ORDER_REVIEW_EXPIRY_DAYS,
  QUOTE_DEFAULT_EXPIRY_MINUTES,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type { BillingOwnerType } from '../../core/types';
import {
  OceanButton,
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import {
  OceanBackendNotice,
  OceanConfirmDialog,
  OceanEmptyState,
  OceanForbiddenState,
} from '../../shared/ocean-ui/OceanOverlays';

export const QuoteOrderCheckoutPage: React.FC<{ ownerScope: BillingOwnerType }> = ({ ownerScope }) => {
  const { organizationId } = useParams<{ organizationId?: string }>();
  const navigate = useNavigate();
  const {
    user,
    organizations,
    quotes,
    orders,
    payments,
    isBackendConnected,
    runBackendAction,
  } = useTadbir();

  const [stepTab, setStepTab] = useState<'quote' | 'order' | 'payment'>('quote');
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);

  const org = useMemo(
    () => (ownerScope === 'organization' ? organizations.find((o) => o.id === organizationId) ?? null : null),
    [ownerScope, organizations, organizationId]
  );

  if (ownerScope === 'organization') {
    if (!org) {
      return (
        <PageSurface>
          <OceanForbiddenState title="سازمان یافت نشد" />
        </PageSurface>
      );
    }
    const canView = hasVerifiedPermission(org.myPermissions, 'organization', 'organization.billing.view');
    if (!canView) {
      return (
        <PageSurface>
          <OceanForbiddenState
            title="دسترسی به فرآیند خرید سازمان مجاز نیست"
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

  const ownerQuotes = quotes.filter((q) => q.ownerType === ownerScope && q.ownerId === ownerId);
  const ownerOrders = orders.filter((o) => o.ownerType === ownerScope && o.ownerId === ownerId);
  const ownerOrderIds = new Set(ownerOrders.map((o) => o.id));
  const ownerPayments = payments.filter((p) => ownerOrderIds.has(p.orderId));

  const nowMs = Date.now();

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow={ownerScope === 'organization' ? `تسویه و پرداخت سازمانی · ${org?.name}` : 'تسویه و پرداخت شخصی'}
        title="پیش‌فاکتور، بررسی سفارش و پرداخت آزمایشی (Sandbox)"
        subtitle="مبالغ، تخفیف و مالیات صرفاً توسط سرور محاسبه می‌شوند. موفقیت پرداخت هرگز از پارامترهای بازگشت مرورگر استنتاج نمی‌شود و صرفاً پس از تأیید رسمی سرور معتبر است."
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

      {!isBackendConnected && (
        <OceanBackendNotice endpoint="POST /api/v1/billing/orders/:id/payments/initiate" compact />
      )}

      <OceanSegmentedTabs
        ariaLabel="مراحل تسویه حساب"
        activeId={stepTab}
        onChange={(id) => setStepTab(id as 'quote' | 'order' | 'payment')}
        tabs={[
          { id: 'quote', label: '۱. پیش‌فاکتور (Quote)', count: ownerQuotes.length },
          { id: 'order', label: '۲. بررسی سفارش (Order)', count: ownerOrders.length },
          { id: 'payment', label: '۳. پرداخت آزمایشی و استعلام سرور', count: ownerPayments.length },
        ]}
      />

      {/* Step 1: Quote Review */}
      {stepTab === 'quote' && (
        <div className="space-y-4">
          {ownerQuotes.length === 0 ? (
            <OceanEmptyState
              title="پیش‌فاکتور فعالی برای این مالک وجود ندارد"
              description="از کاتالوگ طرح‌ها، طرح و دوره مورد نظر را انتخاب کنید تا پیش‌فاکتور با اعتبار ۳۰ دقیقه توسط سرور صادر شود."
              action={
                <OceanButton variant="primary" size="sm" onClick={() => navigate(`${basePath}/plans`)}>
                  رفتن به کاتالوگ طرح‌ها
                </OceanButton>
              }
            />
          ) : (
            ownerQuotes.map((quote) => (
              <OceanWidget key={quote.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p dir="ltr" className="text-[12px] font-mono text-[var(--ocean-primary)] text-right">
                      {quote.quoteNumber}
                    </p>
                    <h2 className="text-[16px] font-bold text-[var(--ocean-ink)] mt-0.5">
                      {quote.planName} ·{' '}
                      {quote.period === 'monthly' ? 'ماهانه' : quote.period === 'quarterly' ? 'سه‌ماهه' : 'سالانه'}
                    </h2>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                      مالک صورت‌حساب: {quote.ownerName} · مهلت اعتبار پیش‌فاکتور: {toPersianDigits(QUOTE_DEFAULT_EXPIRY_MINUTES)} دقیقه ({quote.expiresAtLabel})
                    </p>
                  </div>
                  <OceanStatusBadge
                    tone={quote.status === 'active' ? 'info' : quote.status === 'converted' ? 'success' : 'neutral'}
                    label={
                      quote.status === 'active'
                        ? 'معتبر برای ثبت سفارش'
                        : quote.status === 'converted'
                          ? 'تبدیل‌شده به سفارش'
                          : 'منقضی‌شده'
                    }
                  />
                </div>

                <OceanPanel className="space-y-2 text-[13px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--ocean-ink-muted)]">جمع پایه (تومان)</span>
                    <span className="tabular-nums font-medium">{formatToman(quote.subtotalToman)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--ocean-ink-muted)]">
                      تخفیف {quote.promotionCode ? `(${quote.promotionCode})` : ''}
                    </span>
                    <span className="tabular-nums text-[#146C4C] dark:text-emerald-300">
                      {quote.discountToman > 0 ? `− ${formatToman(quote.discountToman)}` : formatToman(0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--ocean-ink-muted)]">
                      مالیات ({toPersianDigits(quote.taxRatePercent)}٪ — محاسبه‌شده توسط سرور)
                    </span>
                    <span className="tabular-nums">{formatToman(quote.taxToman)}</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--ocean-border)] text-[14.5px] font-bold text-[var(--ocean-ink)]">
                    <span>مبلغ نهایی قابل پرداخت</span>
                    <span className="tabular-nums text-[var(--ocean-primary)]">
                      {formatToman(quote.finalAmountToman)}
                    </span>
                  </div>
                </OceanPanel>

                <div className="flex items-center flex-wrap gap-2">
                  <OceanButton
                    variant="primary"
                    size="sm"
                    disabled={!canManage || quote.status !== 'active'}
                    icon={<FileCheck2 className="w-4 h-4" />}
                    onClick={() =>
                      runBackendAction({
                        method: 'POST',
                        endpoint: `/api/v1/billing/quotes/${quote.id}/convert-to-order`,
                        operationLabelFa: `تبدیل پیش‌فاکتور ${quote.quoteNumber} به سفارش`,
                      })
                    }
                  >
                    تبدیل پیش‌فاکتور به سفارش رسمی
                  </OceanButton>
                  <OceanButton variant="secondary" size="sm" onClick={() => setStepTab('order')}>
                    مشاهده سفارش‌ها
                  </OceanButton>
                </div>
              </OceanWidget>
            ))
          )}
        </div>
      )}

      {/* Step 2: Order Review */}
      {stepTab === 'order' && (
        <div className="space-y-4">
          {ownerOrders.length === 0 ? (
            <OceanEmptyState
              title="سفارشی در جریان نیست"
              description="پس از تبدیل پیش‌فاکتور به سفارش، جزئیات سفارش با مهلت ۷ روزه بررسی در اینجا نمایش داده می‌شود."
            />
          ) : (
            ownerOrders.map((order) => {
              const check = isOrderActionable(order, nowMs);
              return (
                <OceanWidget key={order.id} className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p dir="ltr" className="text-[12px] font-mono text-[var(--ocean-primary)] text-right">
                        {order.orderNumber}
                      </p>
                      <h2 className="text-[16px] font-bold text-[var(--ocean-ink)] mt-0.5">
                        {order.planName}
                      </h2>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          مهلت بررسی سفارش ({toPersianDigits(ORDER_REVIEW_EXPIRY_DAYS)} روز): {order.reviewExpiresAtLabel}
                        </span>
                      </p>
                    </div>
                    <OceanStatusBadge
                      tone={
                        order.status === 'paid'
                          ? 'success'
                          : order.status === 'ready_for_payment'
                            ? 'info'
                            : order.status === 'cancelled' || order.status === 'expired'
                              ? 'danger'
                              : 'warning'
                      }
                      label={
                        order.status === 'paid'
                          ? 'پرداخت‌شده'
                          : order.status === 'ready_for_payment'
                            ? 'آماده پرداخت آزمایشی'
                            : order.status === 'pending_review'
                              ? 'در انتظار بررسی'
                              : order.status === 'cancelled'
                                ? 'لغوشده'
                                : 'منقضی‌شده'
                      }
                    />
                  </div>

                  <OceanPanel className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12.5px]">
                    <div>
                      <span className="text-[var(--ocean-ink-muted)] block">جمع پایه</span>
                      <strong className="tabular-nums">{formatToman(order.subtotalToman)}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--ocean-ink-muted)] block">تخفیف</span>
                      <strong className="tabular-nums">{formatToman(order.discountToman)}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--ocean-ink-muted)] block">مالیات</span>
                      <strong className="tabular-nums">{formatToman(order.taxToman)}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--ocean-ink-muted)] block">مبلغ نهایی</span>
                      <strong className="tabular-nums text-[var(--ocean-primary)]">
                        {formatToman(order.finalAmountToman)}
                      </strong>
                    </div>
                  </OceanPanel>

                  <div className="flex items-center flex-wrap gap-2">
                    <OceanButton
                      variant="primary"
                      size="sm"
                      disabled={!canManage || !check.canPay}
                      icon={<CreditCard className="w-4 h-4" />}
                      onClick={() =>
                        runBackendAction({
                          method: 'POST',
                          endpoint: order.paymentInitiationEndpoint,
                          body: { gatewayMode: 'sandbox' },
                          operationLabelFa: `شروع پرداخت آزمایشی (Sandbox) برای سفارش ${order.orderNumber}`,
                        })
                      }
                    >
                      شروع پرداخت آزمایشی (Sandbox)
                    </OceanButton>
                    {check.canCancel && canManage && (
                      <OceanButton
                        variant="ghost"
                        size="sm"
                        icon={<XCircle className="w-4 h-4 text-[#C03546]" />}
                        onClick={() => setCancelOrderId(order.id)}
                      >
                        لغو سفارش
                      </OceanButton>
                    )}
                  </div>
                </OceanWidget>
              );
            })
          )}
        </div>
      )}

      {/* Step 3: Sandbox Payment & Backend Verification */}
      {stepTab === 'payment' && (
        <div className="space-y-4">
          <OceanPanel className="flex items-start gap-2.5 text-[12.5px]">
            <ShieldCheck className="w-4 h-4 text-[var(--ocean-primary)] shrink-0 mt-0.5" />
            <p className="text-[var(--ocean-ink-secondary)] leading-relaxed">
              این رابط تنها با درگاه آزمایشی (Sandbox) کار می‌کند و درگاه بانکی واقعی (PSP) فعال نیست. وضعیت نهایی پرداخت فقط پس از پاسخ رسمی اندپوینت استعلام سرور معتبر است.
            </p>
          </OceanPanel>

          {ownerPayments.length === 0 ? (
            <OceanEmptyState
              title="تلاش پرداختی ثبت نشده است"
              description="پس از شروع پرداخت از بخش «بررسی سفارش»، وضعیت تأیید سرور در اینجا قابل پیگیری است."
            />
          ) : (
            ownerPayments.map((attempt) => {
              const presentation = evaluatePaymentPresentation(attempt);
              return (
                <OceanWidget key={attempt.id} className="space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p dir="ltr" className="text-[12px] font-mono text-[var(--ocean-primary)] text-right">
                        {attempt.referenceCode} · Order {attempt.orderNumber}
                      </p>
                      <p className="text-[16px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
                        {formatToman(attempt.amountToman)}
                      </p>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                        حالت درگاه: Sandbox · ثبت در {attempt.createdAtJalali}
                        {attempt.verifiedAtJalali ? ` · تأیید سرور: ${attempt.verifiedAtJalali}` : ''}
                      </p>
                    </div>
                    <OceanStatusBadge tone={presentation.tone} label={presentation.labelFa} />
                  </div>

                  <p className="text-[12.5px] text-[var(--ocean-ink-secondary)] leading-relaxed">
                    {presentation.explanationFa}
                  </p>

                  <div className="flex items-center flex-wrap gap-2">
                    <OceanButton
                      variant="secondary"
                      size="sm"
                      icon={<RefreshCw className="w-3.5 h-3.5" />}
                      onClick={() =>
                        runBackendAction({
                          method: 'GET',
                          endpoint: `/api/v1/billing/payments/${attempt.id}/verify`,
                          operationLabelFa: `استعلام رسمی وضعیت پرداخت ${attempt.referenceCode} از سرور`,
                        })
                      }
                    >
                      استعلام وضعیت از سرور
                    </OceanButton>
                    {presentation.canRetry && canManage && (
                      <OceanButton
                        variant="primary"
                        size="sm"
                        icon={<CreditCard className="w-3.5 h-3.5" />}
                        onClick={() =>
                          runBackendAction({
                            method: 'POST',
                            endpoint: `/api/v1/billing/orders/${attempt.orderId}/payments/initiate`,
                            body: { gatewayMode: 'sandbox', retryFromAttemptId: attempt.id },
                            operationLabelFa: `تلاش مجدد پرداخت آزمایشی برای سفارش ${attempt.orderNumber}`,
                          })
                        }
                      >
                        تلاش مجدد پرداخت (Sandbox)
                      </OceanButton>
                    )}
                  </div>
                </OceanWidget>
              );
            })
          )}
        </div>
      )}

      <OceanConfirmDialog
        open={Boolean(cancelOrderId)}
        onClose={() => setCancelOrderId(null)}
        onConfirm={() => {
          if (!cancelOrderId) return;
          runBackendAction({
            method: 'POST',
            endpoint: `/api/v1/billing/orders/${cancelOrderId}/cancel`,
            operationLabelFa: 'لغو سفارش انتخاب‌شده',
          });
        }}
        danger
        title="تأیید لغو سفارش"
        message="آیا از لغو این سفارش اطمینان دارید؟ پس از لغو، برای خرید باید پیش‌فاکتور جدید دریافت کنید."
        confirmLabel="لغو سفارش"
      />
    </PageSurface>
  );
};
