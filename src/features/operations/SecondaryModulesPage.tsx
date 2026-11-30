import React from 'react';
import { Link } from 'react-router-dom';
import { FileDown, Plus, ShieldCheck, ShoppingBag } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { StatusText } from '../../components/ui/StateViews';
import { useAdminStore } from '../../services/store';
import { ADMIN_API_CONFIG } from '../../services/apiConfig';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { reconcileSettlementStages } from '../../domain/settlement';
import { triggerReportPdfPrint } from '../../shared/utils/printReport';

export function CategoriesPage() {
  const { categories, products } = useAdminStore();
  return (
    <div className="space-y-5">
      <PageHeader
        title="دسته‌بندی محصولات"
        subtitle="ساختار دسته‌بندی اسباب‌بازی‌های چوبی و آموزشی فروشگاه وودزی تویز."
        actions={
          <Link to="/products">
            <Button variant="secondary">مشاهده محصولات</Button>
          </Link>
        }
      />
      <div className="woodsy-card divide-y divide-[var(--tadbir-border-subtle)]">
        {categories.map((cat) => {
          const count = products.filter((p) => p.categoryId === cat.id).length;
          return (
            <div
              key={cat.id}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--tadbir-glass-subtle)] transition-colors"
            >
              <div>
                <p className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">{cat.name}</p>
                <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] mt-0.5">{cat.description}</p>
              </div>
              <div className="text-left text-[12.5px] text-[var(--tadbir-text-secondary)] tabular-nums shrink-0">
                <p className="font-medium text-[var(--tadbir-text-primary)]">{formatPersianNumber(count)} محصول</p>
                <p className="text-[var(--tadbir-text-muted)]">رده سنی: {cat.ageRange}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PurchasingPage({ mode }: { mode: 'orders' | 'invoices' }) {
  const { purchaseInvoices } = useAdminStore();

  const totalPurchaseAmount = purchaseInvoices.reduce((s, p) => s + p.totalAmount, 0);
  const totalPaid = purchaseInvoices.reduce((s, p) => s + p.paidAmount, 0);
  const totalUnits = purchaseInvoices.reduce(
    (s, p) => s + p.items.reduce((acc, i) => acc + i.quantity, 0),
    0
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title={mode === 'orders' ? 'سفارش‌های خرید از کارگاه‌ها' : 'فاکتورهای خرید و تأمین'}
        subtitle="پیگیری محموله‌های خرید اسباب‌بازی چوبی، ورود مستقیم به انبار و سوابق بهای تمام‌شده."
        actions={
          <Link to="/purchasing/new">
            <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
              ثبت خرید جدید
            </Button>
          </Link>
        }
      />

      {/* Summary Strip */}
      <div className="woodsy-card grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">مجموع فاکتورهای خرید ثبت‌شده</p>
          <p className="text-[19px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
            {formatToman(totalPurchaseAmount)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">جمع پرداخت‌شده به تأمین‌کنندگان</p>
          <p className="text-[19px] font-semibold text-[var(--tadbir-success-fg)] tabular-nums mt-1">
            {formatToman(totalPaid)}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">کل اقلام خریداری‌شده</p>
          <p className="text-[19px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
            {formatPersianNumber(totalUnits)} عدد ({formatPersianNumber(purchaseInvoices.length)} سند)
          </p>
        </div>
      </div>

      {/* Purchase Invoices Table */}
      <div className="woodsy-card overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
            <tr>
              <th className="py-3 px-4 text-right font-medium">شماره سند</th>
              <th className="py-3 px-4 text-right font-medium">تأمین‌کننده</th>
              <th className="py-3 px-4 text-right font-medium">اقلام خرید</th>
              <th className="py-3 px-4 text-right font-medium">انبار مقصد</th>
              <th className="py-3 px-4 text-right font-medium">تاریخ</th>
              <th className="py-3 px-4 text-right font-medium">وضعیت تسویه</th>
              <th className="py-3 px-4 text-left font-medium">جمع سند</th>
              <th className="py-3 px-4 text-left font-medium">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
            {purchaseInvoices.map((inv) => {
              const totalQty = inv.items.reduce((s, i) => s + i.quantity, 0);
              const stageCount = inv.settlementPlan?.length ?? 0;
              const settledStagesCount =
                stageCount > 0 && inv.settlementPlan
                  ? reconcileSettlementStages({
                      stages: inv.settlementPlan,
                      totalDocumentAmount: inv.totalAmount,
                      totalPaidAmount: inv.paidAmount,
                    }).stages.filter((s) => s.status === 'paid').length
                  : 0;
              const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
              return (
                <tr key={inv.id} className="h-[58px] hover:bg-[var(--tadbir-glass-subtle)] transition-colors">
                  <td className="px-4 whitespace-nowrap">
                    <Link
                      to={`/purchasing/invoices/${inv.id}`}
                      className="font-mono font-semibold text-[var(--tadbir-primary-text)] hover:underline"
                    >
                      {inv.purchaseNumber}
                    </Link>
                    {stageCount > 0 && (
                      <p className="text-[11px] text-[var(--tadbir-primary-text)] tabular-nums mt-0.5">
                        تسویه {formatPersianNumber(settledStagesCount)} از {formatPersianNumber(stageCount)} مرحله
                      </p>
                    )}
                  </td>
                  <td className="px-4">
                    <Link
                      to={`/parties/${inv.supplierId}`}
                      className="font-medium text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] hover:underline"
                    >
                      {inv.supplierName}
                    </Link>
                  </td>
                  <td className="px-4 text-[var(--tadbir-text-secondary)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {inv.items.slice(0, 2).map((item, idx) => (
                        <Link
                          key={`${item.productId}-${idx}`}
                          to={`/products/${item.productId}`}
                          className="hover:text-[var(--tadbir-primary-text)] hover:underline"
                        >
                          {item.productName} ({formatPersianNumber(item.quantity)})
                          {idx < Math.min(inv.items.length, 2) - 1 ? '، ' : ''}
                        </Link>
                      ))}
                      {inv.items.length > 2 && (
                        <span className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                          +{formatPersianNumber(inv.items.length - 2)} قلم دیگر
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 text-[var(--tadbir-text-secondary)] whitespace-nowrap">{inv.warehouseName}</td>
                  <td className="px-4 tabular-nums text-[var(--tadbir-text-secondary)] whitespace-nowrap">
                    {inv.dateJalali}
                  </td>
                  <td className="px-4 whitespace-nowrap">
                    <StatusText
                      tone={
                        inv.paymentStatus === 'paid'
                          ? 'success'
                          : inv.paymentStatus === 'partial'
                            ? 'warning'
                            : 'danger'
                      }
                      label={
                        inv.paymentStatus === 'paid'
                          ? 'تسویه کامل'
                          : inv.paymentStatus === 'partial'
                            ? 'پرداخت مرحله‌ای'
                            : 'نسیه / پرداخت‌نشده'
                      }
                    />
                    {remaining > 0 && (
                      <p className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums mt-0.5">
                        مانده: {formatToman(remaining)}
                      </p>
                    )}
                  </td>
                  <td className="px-4 text-left whitespace-nowrap">
                    <div className="font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                      {formatToman(inv.totalAmount)}
                    </div>
                    <div className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                      {formatPersianNumber(totalQty)} عدد
                    </div>
                  </td>
                  <td className="px-4 text-left whitespace-nowrap">
                    <Link to={`/purchasing/invoices/${inv.id}`}>
                      <Button variant="subtle" size="sm">
                        جزئیات و تسویه
                      </Button>
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="woodsy-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-[var(--tadbir-text-secondary)]">
        <div className="flex items-center gap-2.5">
          <ShoppingBag className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0" />
          <span>
            با ثبت خرید جدید، موجودی فیزیکی انبار مقصد، میانگین موزون ارزش کالا و مانده حساب تأمین‌کننده به‌صورت خودکار به‌روزرسانی می‌شود.
          </span>
        </div>
        <Link to="/purchasing/new" className="shrink-0">
          <Button variant="subtle" size="sm">
            ورود به فرم ثبت خرید
          </Button>
        </Link>
      </div>
    </div>
  );
}

export function ReportsPage({ section }: { section: 'sales' | 'inventory' | 'finance' }) {
  const { invoices, products, stocks, transactions } = useAdminStore();

  const issued = invoices.filter((i) => i.status === 'issued');
  const wholesaleSum = issued
    .filter((i) => i.salesChannel === 'wholesale')
    .reduce((a, b) => a + b.netTotal, 0);
  const retailSum = issued
    .filter((i) => i.salesChannel === 'retail')
    .reduce((a, b) => a + b.netTotal, 0);

  const inventoryValuation = products.reduce((sum, p) => {
    const physical = stocks
      .filter((s) => s.productId === p.id)
      .reduce((acc, s) => acc + s.physicalQty, 0);
    return sum + physical * p.pricing.averageInventoryValuation;
  }, 0);

  const totalReceipts = transactions
    .filter((t) => t.type === 'receipt')
    .reduce((a, b) => a + b.amount, 0);
  const totalOutflows = transactions
    .filter((t) => t.type !== 'receipt')
    .reduce((a, b) => a + b.amount, 0);

  const reportTitle =
    section === 'sales'
      ? 'گزارش تحلیلی فروش'
      : section === 'inventory'
        ? 'گزارش ارزش و گردش انبار'
        : 'گزارش خلاصه مالی';

  return (
    <div className="space-y-5">
      <div className="print-only border-b-2 border-slate-900 pb-3 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[18px] font-bold text-slate-900">{reportTitle}</h1>
            <p className="text-[11px] text-slate-600 mt-0.5">
              ارقام مستخرج از اسناد ثبت‌شده در تدبیر جامع
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-800">خروجی رسمی PDF</span>
        </div>
      </div>

      <PageHeader
        title={reportTitle}
        subtitle="ارقام خلاصه‌شده و مستخرج از اسناد ثبت‌شده در محیط شبیه‌سازی وودزی تویز."
        actions={
          <div className="no-print">
            <Button
              variant="primary"
              size="sm"
              icon={<FileDown className="w-4 h-4" />}
              onClick={() => triggerReportPdfPrint(`گزارش-${section}-تدبیر`)}
            >
              دانلود PDF
            </Button>
          </div>
        }
      />

      <div className="woodsy-card grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">فروش عمده صادرشده</p>
          <p className="text-[20px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
            {formatToman(wholesaleSum)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">فروش خرده‌فروشی صادرشده</p>
          <p className="text-[20px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
            {formatToman(retailSum)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">ارزش تقریبی موجودی انبارها (بهای میانگین)</p>
          <p className="text-[20px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums mt-1.5">
            {formatToman(inventoryValuation)}
          </p>
        </div>
      </div>

      <div className="woodsy-card p-5 space-y-3 text-[13.5px]">
        <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">خلاصه جریان نقدی دوره</h2>
        <div className="flex flex-wrap gap-8 text-[var(--tadbir-text-secondary)] tabular-nums">
          <span>
            مجموع ورودی نقدی: <strong className="text-[var(--tadbir-success-fg)]">{formatToman(totalReceipts)}</strong>
          </span>
          <span>
            مجموع پرداخت و هزینه‌ها:{' '}
            <strong className="text-[var(--tadbir-text-primary)]">{formatToman(totalOutflows)}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}

export function SettingsPage({ section }: { section: 'staff' | 'roles' | 'business' }) {
  const { permissions, togglePermission } = useAdminStore();

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          section === 'staff'
            ? 'کارکنان پنل مدیریت'
            : section === 'roles'
              ? 'نقش‌ها و کنترل دسترسی‌ها'
              : 'تنظیمات کسب‌وکار و اتصال API'
        }
        subtitle="مدیریت سطوح دسترسی عملیاتی، سیاست ارزی (تومان) و تنظیمات اتصال به بک‌اند Laravel."
      />

      {section === 'roles' ? (
        <div className="woodsy-card p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[var(--tadbir-border-subtle)]">
            <ShieldCheck className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
            <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
              شبیه‌سازی مجوزهای نقش فعال ({permissions.roleName})
            </h2>
          </div>

          <div className="divide-y divide-[var(--tadbir-border-subtle)]">
            {[
              {
                key: 'canOverrideInvoicePrice' as const,
                title: 'اجازه ویرایش دستی قیمت واحد در صدور فاکتور',
                desc: 'در صورت غیرفعال بودن، قیمت واحد فقط از موتور قیمت‌گذاری خودکار خوانده می‌شود.',
              },
              {
                key: 'canEditPriceLists' as const,
                title: 'اجازه ویرایش ماتریس قیمت‌گذاری و لیست‌های قیمت',
                desc: 'کاربر می‌تواند قیمت‌های پایه، فروش ویژه و تعرفه همکاران را به‌روزرسانی کند.',
              },
              {
                key: 'canIssueInvoice' as const,
                title: 'اجازه صدور نهایی فاکتور فروش',
                desc: 'تبدیل پیش‌نویس فاکتور به فاکتور صادرشده با قفل قیمت تاریخی.',
              },
              {
                key: 'canTransferStock' as const,
                title: 'اجازه ثبت انتقال کالا بین انبارها',
                desc: 'صدور حواله انتقال از موجودی قابل فروش بین انبار مرکزی، غرب و کارگاه.',
              },
            ].map((item) => (
              <div
                key={item.key}
                onClick={() => togglePermission(item.key)}
                className="py-3.5 flex items-center justify-between gap-4 cursor-pointer"
              >
                <div>
                  <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">{item.title}</p>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">{item.desc}</p>
                </div>
                <span onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={permissions[item.key]}
                    onChange={() => togglePermission(item.key)}
                    ariaLabel={item.title}
                  />
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : section === 'staff' ? (
        <div className="woodsy-card divide-y divide-[var(--tadbir-border-subtle)]">
          {[
            { name: 'سعید محمدی', role: 'مدیر عملیات و فروش', branch: 'دفتر مرکزی تهران', active: true },
            { name: 'مهسا شریفی', role: 'سرپرست فروشگاه غرب', branch: 'شعبه شهرک غرب', active: true },
            { name: 'حسین طاهری', role: 'مسئول انبار مرکزی', branch: 'انبار مرکزی فتح', active: true },
            { name: 'رضا بیات', role: 'مسئول تولید و کنترل کیفیت', branch: 'کارگاه کرج', active: true },
          ].map((st) => (
            <div key={st.name} className="px-5 py-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">{st.name}</p>
                <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                  {st.role} · {st.branch}
                </p>
              </div>
              <StatusText tone="success" label="فعال" />
            </div>
          ))}
        </div>
      ) : (
        <div className="woodsy-card p-5 space-y-4 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] rounded-xl">
              <p className="text-[12px] text-[var(--tadbir-text-muted)]">دامنه فروشگاه عمومی</p>
              <p className="font-mono font-medium text-[var(--tadbir-text-primary)] mt-1">woodsytoys.ir</p>
            </div>
            <div className="p-4 bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] rounded-xl">
              <p className="text-[12px] text-[var(--tadbir-text-muted)]">آدرس پایه API آینده (Laravel Modular Monolith)</p>
              <p className="font-mono font-medium text-[var(--tadbir-primary-text)] mt-1" dir="ltr">
                {ADMIN_API_CONFIG.baseUrl}
              </p>
            </div>
          </div>
          <p className="text-[var(--tadbir-text-secondary)] leading-relaxed">
            سیاست ارزی فعلی: نمایش و محاسبه یکپارچه با عدد صحیح بر مبنای{' '}
            <strong>تومان (IRT)</strong> و قابل تبدیل از طریق لایه سیاست ارزی برای ذخیره‌سازی آتی
            بک‌اند بدون ترکیب ریال و تومان در محاسبات.
          </p>
        </div>
      )}
    </div>
  );
}
