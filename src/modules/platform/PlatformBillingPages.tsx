import React, { useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Percent,
  Plus,
  Receipt,
  Scale,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import {
  evaluatePaymentPresentation,
  formatToman,
  hasVerifiedPermission,
  toPersianDigits,
} from '../../core/logic/platformRules';
import type {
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
  OceanBackendNotice,
  OceanDialog,
  OceanForbiddenState,
} from '../../shared/ocean-ui/OceanOverlays';
import { OceanColumn, OceanDataTable } from '../../shared/ocean-ui/OceanDataTable';

/* ==================== 1. Platform Plans & Versions ==================== */

export const PlatformPlansPage: React.FC = () => {
  const { user, plans, isBackendConnected, runBackendAction } = useTadbir();

  const canView =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');
  const canManage = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');

  const [draftOpen, setDraftOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftOwner, setDraftOwner] = useState<'personal' | 'organization'>('organization');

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
        title="طرح‌های اشتراک، نسخه‌ها و قیمت‌گذاری دوره‌ای"
        subtitle="نسخه‌های منتشرشده (Published) غیرقابل ویرایش (Immutable) هستند؛ هر تغییر قیمت یا سهمیه باید در یک نسخه پیش‌نویس (Draft) جدید تعریف و منتشر شود."
        actions={
          canManage ? (
            <OceanButton
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setDraftOpen(true)}
            >
              ایجاد نسخه پیش‌نویس طرح
            </OceanButton>
          ) : undefined
        }
      />

      {!isBackendConnected && <OceanBackendNotice endpoint="GET /api/v1/platform/plans" compact />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {plans.map((plan: PlanCatalogItem) => (
          <OceanWidget key={plan.id} className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[16px] font-bold text-[var(--ocean-ink)]">{plan.name}</h2>
                  <span dir="ltr" className="text-[11px] font-mono text-[var(--ocean-ink-muted)]">
                    {plan.code} · v{plan.versionNumber}
                  </span>
                </div>
                <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                  مالک هدف: {plan.targetOwner === 'organization' ? 'سازمان' : 'حساب شخصی'}
                </p>
              </div>
              <OceanStatusBadge
                tone={plan.versionStatus === 'published' ? 'success' : 'warning'}
                label={plan.versionStatus === 'published' ? 'منتشرشده (Immutable)' : 'پیش‌نویس (Draft)'}
              />
            </div>

            <OceanPanel className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
              <div>
                <span className="text-[var(--ocean-ink-muted)] block">فضای کاری</span>
                <strong className="tabular-nums">{toPersianDigits(plan.limits.workspaces)}</strong>
              </div>
              <div>
                <span className="text-[var(--ocean-ink-muted)] block">اعضا</span>
                <strong className="tabular-nums">{toPersianDigits(plan.limits.members)}</strong>
              </div>
              <div>
                <span className="text-[var(--ocean-ink-muted)] block">پروژه فعال</span>
                <strong className="tabular-nums">{toPersianDigits(plan.limits.activeProjects)}</strong>
              </div>
              <div>
                <span className="text-[var(--ocean-ink-muted)] block">فضای ذخیره</span>
                <strong className="tabular-nums">{toPersianDigits(plan.limits.storageMb)} MB</strong>
              </div>
            </OceanPanel>

            <div className="space-y-1.5 text-[12.5px]">
              <p className="font-semibold text-[var(--ocean-ink)]">قیمت‌گذاری دوره‌ها (تومان)</p>
              {plan.prices.length === 0 ? (
                <p className="text-[var(--ocean-ink-muted)]">طرح رایگان (بدون قیمت‌گذاری دوره‌ای)</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {plan.prices.map((pr) => (
                    <div
                      key={pr.period}
                      className="rounded-[12px] border border-[var(--ocean-border)] px-3 py-2 bg-[var(--ocean-surface)]"
                    >
                      <span className="text-[11.5px] text-[var(--ocean-ink-muted)] block">
                        {pr.periodLabel} {!pr.published && '(منتشرنشده)'}
                      </span>
                      <strong className="tabular-nums text-[var(--ocean-ink)]">
                        {formatToman(pr.priceToman)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--ocean-border-subtle)]">
              {plan.versionStatus === 'published' ? (
                <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--ocean-ink-muted)]">
                  <Lock className="w-3.5 h-3.5" />
                  نسخه منتشرشده قابل ویرایش مستقیم نیست
                </span>
              ) : (
                <OceanButton
                  variant="primary"
                  size="sm"
                  disabled={!canManage}
                  onClick={() =>
                    runBackendAction({
                      method: 'POST',
                      endpoint: `/api/v1/platform/plans/${plan.id}/publish`,
                      operationLabelFa: `انتشار نسخه v${plan.versionNumber} طرح ${plan.name}`,
                    })
                  }
                >
                  انتشار این نسخه
                </OceanButton>
              )}

              {canManage && plan.versionStatus === 'published' && (
                <OceanButton
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    runBackendAction({
                      method: 'POST',
                      endpoint: `/api/v1/platform/plans/${plan.id}/clone-draft`,
                      operationLabelFa: `ایجاد پیش‌نویس نسخه جدید از ${plan.name}`,
                    })
                  }
                >
                  ساخت نسخه پیش‌نویس جدید
                </OceanButton>
              )}
            </div>
          </OceanWidget>
        ))}
      </div>

      <OceanDialog
        open={draftOpen}
        onClose={() => setDraftOpen(false)}
        title="ایجاد پیش‌نویس طرح جدید"
        description="طرح جدید در وضعیت پیش‌نویس (Draft) ساخته می‌شود و تا پیش از انتشار در کاتالوگ مشتریان دیده نخواهد شد."
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setDraftOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              disabled={!draftName.trim()}
              onClick={async () => {
                await runBackendAction({
                  method: 'POST',
                  endpoint: '/api/v1/platform/plans',
                  body: { name: draftName.trim(), targetOwner: draftOwner },
                  operationLabelFa: `ایجاد پیش‌نویس طرح «${draftName.trim()}»`,
                });
                setDraftOpen(false);
                setDraftName('');
              }}
            >
              ثبت پیش‌نویس در سرور
            </OceanButton>
          </>
        }
      >
        <div className="space-y-4">
          <OceanField label="نام طرح" htmlFor="draft-plan-name" required>
            <OceanInput
              id="draft-plan-name"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="مثلاً: سازمانی پیشرفته"
            />
          </OceanField>
          <OceanField label="نوع مالک هدف" htmlFor="draft-plan-owner">
            <OceanSelect
              id="draft-plan-owner"
              value={draftOwner}
              onChange={(e) => setDraftOwner(e.target.value as 'personal' | 'organization')}
              options={[
                { value: 'organization', label: 'سازمان‌ها' },
                { value: 'personal', label: 'حساب‌های شخصی' },
              ]}
            />
          </OceanField>
        </div>
      </OceanDialog>
    </PageSurface>
  );
};

/* ==================== 2. Platform Tax Rules & Promotions ==================== */

export const PlatformTaxPromotionsPage: React.FC = () => {
  const { user, taxRules, promotions, isBackendConnected, runBackendAction } = useTadbir();

  const canView =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');
  const canManage = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');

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

  const taxColumns: OceanColumn<TaxRule>[] = [
    {
      id: 'title',
      label: 'قانون مالیاتی',
      render: (row) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">{row.title}</p>
          <p dir="ltr" className="text-[11px] font-mono text-[var(--ocean-ink-muted)] text-right">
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
      render: (row) => <span className="text-[12.5px]">{row.effectiveFromJalali}</span>,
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
  ];

  const promoColumns: OceanColumn<PromotionCode>[] = [
    {
      id: 'code',
      label: 'کد تخفیف',
      sortable: true,
      sortValue: (row) => row.code,
      render: (row) => (
        <div>
          <p dir="ltr" className="font-mono font-bold text-[var(--ocean-primary)] text-right">
            {row.code}
          </p>
          <p className="text-[12px] text-[var(--ocean-ink-muted)]">{row.title}</p>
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
      label: 'انقضا',
      hideInSimple: true,
      render: (row) => <span className="text-[12px]">{row.expiresAtJalali}</span>,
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
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · قوانین مالی"
        title="قوانین مالیاتی و کدهای تخفیف"
        subtitle="تمام محاسبات مالیات و اعمال کدهای تخفیف در زمان صدور پیش‌فاکتور (Quote) به‌صورت یکپارچه توسط سرور انجام می‌شود."
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint="GET /api/v1/platform/tax-rules" compact />
      )}

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[15.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[var(--ocean-primary)]" />
            قوانین مالیاتی پلتفرم
          </h2>
          {canManage && (
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() =>
                runBackendAction({
                  method: 'POST',
                  endpoint: '/api/v1/platform/tax-rules',
                  operationLabelFa: 'ایجاد قانون مالیاتی جدید',
                })
              }
            >
              افزودن قانون مالیاتی
            </OceanButton>
          )}
        </div>
        <OceanDataTable tableId="platform-tax-rules" rows={taxRules} columns={taxColumns} enableViewConfig={false} />
      </div>

      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-[15.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
            <Percent className="w-4 h-4 text-[var(--ocean-primary)]" />
            کدهای تخفیف و کمپین‌های تجاری
          </h2>
          {canManage && (
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() =>
                runBackendAction({
                  method: 'POST',
                  endpoint: '/api/v1/platform/promotions',
                  operationLabelFa: 'تعریف کد تخفیف جدید',
                })
              }
            >
              تعریف کد تخفیف
            </OceanButton>
          )}
        </div>
        <OceanDataTable
          tableId="platform-promotions"
          rows={promotions}
          columns={promoColumns}
          searchPlaceholder="جستجوی کد یا عنوان تخفیف..."
          searchPredicate={(row, q) =>
            row.code.toLowerCase().includes(q) || row.title.toLowerCase().includes(q)
          }
        />
      </div>
    </PageSurface>
  );
};

/* ==================== 3. Platform Billing Operations & Reconciliation ==================== */

export const PlatformBillingOpsPage: React.FC = () => {
  const {
    user,
    orders,
    payments,
    subscriptions,
    documents,
    reconciliationFindings,
    isBackendConnected,
    runBackendAction,
  } = useTadbir();

  const canView =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');
  const canManage = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.billing.manage');

  const [tab, setTab] = useState<'reconciliation' | 'orders' | 'payments' | 'subscriptions' | 'documents'>(
    'reconciliation'
  );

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
          <p dir="ltr" className="font-mono text-[12px] font-semibold text-[var(--ocean-ink)] text-right">
            {row.code}
          </p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            سفارش {row.orderNumber} · مرجع {row.paymentReference}
          </p>
        </div>
      ),
    },
    {
      id: 'summary',
      label: 'شرح مغایرت',
      render: (row) => <span className="text-[12.5px]">{row.summary}</span>,
    },
    {
      id: 'severity',
      label: 'شدت',
      groupValue: (row) => row.severity,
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
      groupValue: (row) => row.status,
      render: (row) =>
        row.status === 'resolved' ? (
          <OceanStatusBadge tone="success" label="رفع‌شده" />
        ) : (
          <OceanStatusBadge tone="warning" label="در دست بررسی" />
        ),
    },
    {
      id: 'actions',
      label: 'اقدام مجاز',
      align: 'left',
      render: (row) => (
        <OceanButton
          variant="secondary"
          size="sm"
          disabled={!canManage || row.status === 'resolved'}
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          onClick={() =>
            runBackendAction({
              method: 'POST',
              endpoint: `/api/v1/platform/billing/reconciliation/${row.id}/resolve`,
              operationLabelFa: `اجرای بررسی و تطبیق سرور برای مغایرت ${row.code}`,
            })
          }
        >
          تطبیق و رفع در سرور
        </OceanButton>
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
          <p className="text-[12px] text-[var(--ocean-ink-muted)]">{row.ownerName}</p>
        </div>
      ),
    },
    { id: 'plan', label: 'طرح', render: (row) => <span>{row.planName}</span> },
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
      render: (row) => <OceanStatusBadge tone={row.status === 'paid' ? 'success' : 'info'} label={row.status} />,
    },
  ];

  const paymentColumns: OceanColumn<PaymentAttempt>[] = [
    {
      id: 'ref',
      label: 'مرجع پرداخت',
      render: (row) => (
        <div>
          <p dir="ltr" className="font-mono text-[12px] font-semibold text-right">{row.referenceCode}</p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">{row.ownerName}</p>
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
      label: 'وضعیت تأیید سرور',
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
    { id: 'status', label: 'وضعیت', render: (row) => <OceanStatusBadge tone={row.status === 'active' ? 'success' : 'warning'} label={row.status} /> },
    { id: 'ends', label: 'پایان دوره', render: (row) => <span>{row.endsAtJalali ?? '—'}</span> },
  ];

  const docColumns: OceanColumn<FinancialDocument>[] = [
    { id: 'num', label: 'شماره سند', render: (row) => <span dir="ltr" className="font-mono text-[12px]">{row.documentNumber}</span> },
    { id: 'owner', label: 'مالک', render: (row) => <span>{row.ownerName}</span> },
    { id: 'amount', label: 'مبلغ کل', render: (row) => <span className="tabular-nums">{formatToman(row.finalAmountToman)}</span> },
    { id: 'status', label: 'وضعیت', render: (row) => <OceanStatusBadge tone={row.status === 'issued' ? 'success' : 'warning'} label={row.status} /> },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · عملیات مالی"
        title="سفارش‌ها، پرداخت‌ها، اشتراک‌ها و مغایرت‌گیری مالی"
        subtitle="پایش یکپارچه تمام رکوردهای مالی پلتفرم و رسیدگی به یافته‌های مغایرت مالی صرفاً از طریق رویه‌های مجاز بک‌اند."
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint="GET /api/v1/platform/billing/reconciliation" compact />
      )}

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
        <div className="space-y-3">
          <OceanPanel className="flex items-start gap-2.5 text-[12.5px]">
            <Scale className="w-4 h-4 text-[var(--ocean-primary)] shrink-0 mt-0.5" />
            <p className="text-[var(--ocean-ink-secondary)]">
              هیچ سند مالی یا پرداختی در کلاینت به‌صورت دستی تسویه نمی‌شود؛ اقدام رفع مغایرت صرفاً درخواست بررسی رسمی به موتور تطبیق مالی سرور ارسال می‌کند.
            </p>
          </OceanPanel>
          <OceanDataTable tableId="platform-recon" rows={reconciliationFindings} columns={reconColumns} />
        </div>
      )}
      {tab === 'orders' && <OceanDataTable tableId="platform-orders" rows={orders} columns={orderColumns} />}
      {tab === 'payments' && <OceanDataTable tableId="platform-payments" rows={payments} columns={paymentColumns} />}
      {tab === 'subscriptions' && <OceanDataTable tableId="platform-subs" rows={subscriptions} columns={subColumns} />}
      {tab === 'documents' && <OceanDataTable tableId="platform-docs" rows={documents} columns={docColumns} />}
    </PageSurface>
  );
};
