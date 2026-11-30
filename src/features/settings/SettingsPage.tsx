import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  PlugZap,
  Save,
  ShieldCheck,
  Truck,
  Users,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Field, Input, Textarea } from '../../components/ui/Input';
import { StatusText } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { ADMIN_API_CONFIG } from '../../services/apiConfig';
import { useAdminStore } from '../../services/store';
import { formatPersianNumber } from '../../domain/formatters';
import type { AdminPermissions, BusinessSettings } from '../../domain/types';

type SettingsTabId = 'brand' | 'billing' | 'inventory' | 'notifications' | 'integrations';

const ALL_SHIPPING_METHODS = [
  'پیک اختصاصی تهران',
  'باربری چاپار',
  'تیپاکس اکسپرس',
  'باربری عمده شهرستان',
  'تحویل حضوری شعبه شهرک غرب',
];

export function SettingsPage({ section }: { section: 'roles' | 'business' }) {
  const {
    permissions,
    togglePermission,
    staffUsers,
    warehouses,
    businessSettings,
    updateBusinessSettings,
    products,
    invoices,
    purchaseInvoices,
    parties,
    pushToast,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<SettingsTabId>('brand');
  const [draft, setDraft] = useState<BusinessSettings>(businessSettings);
  const [testingApi, setTestingApi] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<string | null>(null);

  const patchDraft = <K extends keyof BusinessSettings>(key: K, value: BusinessSettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveSettings = () => {
    updateBusinessSettings(draft);
  };

  const handleTestConnection = () => {
    setTestingApi(true);
    setApiTestResult(null);
    window.setTimeout(() => {
      setTestingApi(false);
      setApiTestResult(
        'اتصال شبیه‌سازی‌شده به Laravel REST API برقرار است (پاسخ 200 OK · تاخیر ۴۲ میلی‌ثانیه).'
      );
      pushToast({
        tone: 'success',
        title: 'تست اتصال API موفق بود',
        description: ADMIN_API_CONFIG.baseUrl,
      });
    }, 550);
  };

  const handleExportSnapshot = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      brand: draft.brandNameEn,
      counts: {
        products: products.length,
        parties: parties.length,
        salesInvoices: invoices.length,
        purchaseInvoices: purchaseInvoices.length,
        staffUsers: staffUsers.length,
      },
      businessSettings: draft,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'woodsy-admin-config-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      tone: 'success',
      title: 'فایل پشتیبان پیکربندی دانلود شد',
      description: 'woodsy-admin-config-backup.json',
    });
  };

  if (section === 'roles') {
    const roleSummary = [
      {
        id: 'super_admin',
        name: 'مدیر کل و عملیات فروش',
        desc: 'دسترسی کامل به فروش، انبار، قیمت‌گذاری، خزانه‌داری و مدیریت کاربران.',
      },
      {
        id: 'sales_manager',
        name: 'مدیر فروش و همکاران عمده',
        desc: 'مدیریت فاکتورها، قیمت‌گذاری ویژه همکاران و پیگیری مطالبات.',
      },
      {
        id: 'store_supervisor',
        name: 'سرپرست فروشگاه حضوری',
        desc: 'صدور فاکتور خرده‌فروشی، کنترل موجودی شعبه و ثبت انتقال انبار.',
      },
      {
        id: 'accountant',
        name: 'کارشناس مالی و خزانه‌داری',
        desc: 'مدیریت حساب‌های بانکی، تسویه چندمرحله‌ای و مغایرت‌گیری روزانه.',
      },
      {
        id: 'warehouse_lead',
        name: 'مسئول انبار و لجستیک',
        desc: 'ثبت ورود خرید کارگاه‌ها، کنترل موجودی قابل فروش و حواله انتقال.',
      },
    ];

    const permissionList: Array<{
      key: keyof Omit<AdminPermissions, 'roleName'>;
      title: string;
      desc: string;
    }> = [
      {
        key: 'canOverrideInvoicePrice',
        title: 'اجازه ویرایش دستی قیمت واحد در صدور فاکتور',
        desc: 'در صورت غیرفعال بودن، قیمت واحد فقط از موتور قیمت‌گذاری خودکار خوانده می‌شود.',
      },
      {
        key: 'canEditPriceLists',
        title: 'اجازه ویرایش ماتریس قیمت‌گذاری و لیست‌های قیمت',
        desc: 'کاربر می‌تواند قیمت‌های پایه، فروش ویژه و تعرفه همکاران را به‌روزرسانی کند.',
      },
      {
        key: 'canIssueInvoice',
        title: 'اجازه صدور نهایی فاکتور فروش',
        desc: 'تبدیل پیش‌نویس فاکتور به فاکتور صادرشده با قفل قیمت تاریخی.',
      },
      {
        key: 'canTransferStock',
        title: 'اجازه ثبت انتقال کالا بین انبارها',
        desc: 'صدور حواله انتقال از موجودی قابل فروش بین انبار مرکزی، غرب و کارگاه.',
      },
      {
        key: 'canManageFinance',
        title: 'اجازه مدیریت حساب‌های مالی و انتقال بین‌حسابی',
        desc: 'تأیید تراکنش‌های در انتظار، انتقال خزانه و ثبت پرداخت مراحل خرید.',
      },
      {
        key: 'canManageUsers',
        title: 'اجازه مدیریت کاربران و پیکربندی سامانه',
        desc: 'تعریف اعضای جدید تیم، تنظیم سیاست‌های فاکتور و تغییر حالت نگهداری.',
      },
    ];

    return (
      <div className="space-y-6">
        <PageHeader
          title="نقش‌ها و کنترل دسترسی‌ها"
          subtitle="تعریف نقش‌های سازمانی و تست زنده مجوزهای نشست فعال در پنل وودزی تویز."
          actions={
            <Link to="/settings/staff">
              <Button variant="secondary" size="sm" icon={<Users className="w-4 h-4" />}>
                مدیریت کاربران ({formatPersianNumber(staffUsers.length)})
              </Button>
            </Link>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roleSummary.map((r) => {
            const count = staffUsers.filter((u) => u.roleId === r.id).length;
            return (
              <div key={r.id} className="woodsy-card p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">{r.name}</h3>
                  <span className="text-[12px] font-medium text-[var(--tadbir-primary-text)] tabular-nums">
                    {formatPersianNumber(count)} عضو
                  </span>
                </div>
                <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] leading-relaxed">{r.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="woodsy-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                ماتریس مجوزهای نشست فعال ({permissions.roleName})
              </h2>
              <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                برای مشاهده اثر واقعی مجوزها (مانند قفل ویرایش قیمت در فاکتور)، کلیدهای زیر را تغییر دهید.
              </p>
            </div>
          </div>

          <div className="divide-y divide-[var(--tadbir-border-subtle)]">
            {permissionList.map((item) => (
              <div
                key={item.key}
                className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--tadbir-glass-subtle)] transition-colors"
              >
                <div>
                  <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">{item.title}</p>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">{item.desc}</p>
                </div>
                <ToggleSwitch
                  checked={Boolean(permissions[item.key])}
                  onChange={() => togglePermission(item.key)}
                  ariaLabel={item.title}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="تنظیمات کسب‌وکار و پیکربندی سامانه"
        subtitle="کنترل متمرکز هویت برند، سیاست‌های فاکتور و تسویه چندمرحله‌ای، انبار، اعلان‌ها و اتصال Laravel API."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={handleExportSnapshot}
            >
              بکاپ JSON
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Save className="w-4 h-4" />}
              onClick={handleSaveSettings}
            >
              ذخیره تنظیمات
            </Button>
          </div>
        }
      />

      <AnimatedTabs
        layoutId="enterprise-settings-tabs"
        variant="underline"
        activeId={activeTab}
        onChange={(v) => setActiveTab(v as SettingsTabId)}
        tabs={[
          { id: 'brand', label: 'هویت کسب‌وکار', icon: <Building2 className="w-4 h-4" /> },
          {
            id: 'billing',
            label: 'فاکتور و تسویه چندمرحله‌ای',
            icon: <FileSpreadsheet className="w-4 h-4" />,
          },
          { id: 'inventory', label: 'انبار و ارسال', icon: <Truck className="w-4 h-4" /> },
          { id: 'notifications', label: 'اعلان‌ها و هشدارها', icon: <Bell className="w-4 h-4" /> },
          {
            id: 'integrations',
            label: 'اتصال API و زیرساخت',
            icon: <PlugZap className="w-4 h-4" />,
          },
        ]}
      />

      <AnimatedTabPanel tabKey={activeTab}>
        {activeTab === 'brand' && (
          <div className="woodsy-card p-6 space-y-5">
            <div>
              <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">اطلاعات حقوقی و برند</h2>
              <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                این مشخصات در سربرگ فاکتورهای چاپی، رسیدها و فروشگاه عمومی woodsytoys.ir نمایش داده می‌شوند.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="نام برند (فارسی)">
                <Input
                  value={draft.brandNameFa}
                  onChange={(e) => patchDraft('brandNameFa', e.target.value)}
                />
              </Field>
              <Field label="نام برند (انگلیسی)">
                <Input
                  dir="ltr"
                  className="text-left"
                  value={draft.brandNameEn}
                  onChange={(e) => patchDraft('brandNameEn', e.target.value)}
                />
              </Field>
              <Field label="نام حقوقی شرکت / مجموعه">
                <Input
                  value={draft.legalEntityName}
                  onChange={(e) => patchDraft('legalEntityName', e.target.value)}
                />
              </Field>
              <Field label="کد اقتصادی / شناسه ملی">
                <Input
                  dir="ltr"
                  className="text-left font-mono"
                  value={draft.economicCode}
                  onChange={(e) => patchDraft('economicCode', e.target.value)}
                />
              </Field>
              <Field label="تلفن پشتیبانی و فروش">
                <Input
                  dir="ltr"
                  className="text-left tabular-nums"
                  value={draft.supportPhone}
                  onChange={(e) => patchDraft('supportPhone', e.target.value)}
                />
              </Field>
              <Field label="ایمیل رسمی">
                <Input
                  dir="ltr"
                  className="text-left"
                  value={draft.supportEmail}
                  onChange={(e) => patchDraft('supportEmail', e.target.value)}
                />
              </Field>
            </div>

            <Field label="نشانی دفتر مرکزی">
              <Input
                value={draft.headquartersAddress}
                onChange={(e) => patchDraft('headquartersAddress', e.target.value)}
              />
            </Field>

            <Field label="ساعات پاسخگویی">
              <Input
                value={draft.workingHours}
                onChange={(e) => patchDraft('workingHours', e.target.value)}
              />
            </Field>

            <Field label="پاورقی استاندارد فاکتورها و ضمانت کیفیت">
              <Textarea
                value={draft.invoiceFooterNote}
                onChange={(e) => patchDraft('invoiceFooterNote', e.target.value)}
                className="min-h-[80px]"
              />
            </Field>
          </div>
        )}

        {activeTab === 'billing' && (
          <div className="woodsy-card p-6 space-y-5">
            <div>
              <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                سیاست صدور فاکتور، واحد پول و تسویه چندمرحله‌ای
              </h2>
              <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                پیش‌فرض‌های شماره‌گذاری اسناد، سررسید تسویه و قوانین قفل قیمت هنگام صدور.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Field label="پیشوند فاکتور فروش">
                <Input
                  dir="ltr"
                  className="text-left font-mono"
                  value={draft.salesInvoicePrefix}
                  onChange={(e) => patchDraft('salesInvoicePrefix', e.target.value)}
                />
              </Field>
              <Field label="پیشوند سند خرید">
                <Input
                  dir="ltr"
                  className="text-left font-mono"
                  value={draft.purchaseInvoicePrefix}
                  onChange={(e) => patchDraft('purchaseInvoicePrefix', e.target.value)}
                />
              </Field>
              <Field label="سررسید پیش‌فرض (روز)">
                <CustomSelect
                  value={String(draft.defaultDueDays)}
                  onChange={(v) => patchDraft('defaultDueDays', Number(v))}
                  options={[
                    { value: '7', label: '۷ روز پس از صدور' },
                    { value: '15', label: '۱۵ روز پس از صدور' },
                    { value: '30', label: '۳۰ روز پس از صدور' },
                    { value: '45', label: '۴۵ روز پس از صدور' },
                  ]}
                />
              </Field>
              <Field label="تعداد مراحل تسویه پیش‌فرض عمده">
                <CustomSelect
                  value={String(draft.defaultWholesaleStages)}
                  onChange={(v) => patchDraft('defaultWholesaleStages', Number(v))}
                  options={[
                    { value: '2', label: '۲ مرحله‌ای (پیش‌پرداخت + تسویه)' },
                    { value: '3', label: '۳ مرحله‌ای (پیش + تحویل + نهایی)' },
                    { value: '4', label: '۴ مرحله‌ای (اقساطی همکاران)' },
                  ]}
                />
              </Field>
            </div>

            <div className="p-4 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] text-[13px] text-[var(--tadbir-text-secondary)] leading-relaxed">
              سیاست ارزی یکپارچه: تمامی محاسبات و نمایش‌ها با عدد صحیح بر مبنای{' '}
              <strong className="text-[var(--tadbir-text-primary)]">تومان (IRT)</strong> انجام می‌شود تا هیچ خطای گردکردن یا اختلاط ریال و تومان رخ ندهد.
            </div>

            <div className="divide-y divide-[var(--tadbir-border-subtle)] border-t border-[var(--tadbir-border-subtle)]">
              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">
                    قفل خودکار اسنپ‌شات قیمت‌ها پس از صدور فاکتور
                  </p>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                    تغییر آینده قیمت محصولات هرگز بر فاکتورهای صادرشده قبلی اثر نمی‌گذارد.
                  </p>
                </div>
                <ToggleSwitch
                  checked={draft.lockPriceSnapshotOnIssue}
                  onChange={(v) => patchDraft('lockPriceSnapshotOnIssue', v)}
                  ariaLabel="قفل خودکار اسنپ‌شات قیمت‌ها"
                />
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">
                    رزرو خودکار موجودی انبار هنگام صدور فاکتور فروش
                  </p>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                    گزینه پیش‌فرض رزرو انبار در فرم بازبینی صدور فاکتور فعال باشد.
                  </p>
                </div>
                <ToggleSwitch
                  checked={draft.autoDeductStockOnIssue}
                  onChange={(v) => patchDraft('autoDeductStockOnIssue', v)}
                  ariaLabel="رزرو خودکار موجودی انبار"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'inventory' && (
          <div className="woodsy-card p-6 space-y-5">
            <div>
              <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                پیکربندی انبارداری، آستانه کمبود و روش‌های ارسال
              </h2>
              <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                انتخاب انبار پیش‌فرض سفارش‌های آنلاین و فعال‌سازی سرویس‌های ارسال قابل انتخاب در فروشگاه.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="انبار پیش‌فرض سفارش‌های آنلاین">
                <CustomSelect
                  value={draft.defaultOnlineWarehouseId}
                  onChange={(v) => patchDraft('defaultOnlineWarehouseId', v)}
                  options={warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.city})` }))}
                />
              </Field>
              <Field label="آستانه پیش‌فرض هشدار کمبود موجودی (عدد)">
                <CustomSelect
                  value={String(draft.defaultLowStockThreshold)}
                  onChange={(v) => patchDraft('defaultLowStockThreshold', Number(v))}
                  options={[
                    { value: '5', label: '۵ عدد' },
                    { value: '10', label: '۱۰ عدد' },
                    { value: '15', label: '۱۵ عدد' },
                    { value: '20', label: '۲۰ عدد' },
                  ]}
                />
              </Field>
            </div>

            <div className="space-y-2.5 pt-2">
              <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">روش‌های ارسال فعال</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ALL_SHIPPING_METHODS.map((method) => {
                  const enabled = draft.enabledShippingMethods.includes(method);
                  return (
                    <div
                      key={method}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                        enabled
                          ? 'bg-[#EEF3FB] border-[#C5D3EE] text-[var(--tadbir-text-primary)]'
                          : 'bg-[var(--tadbir-surface)] border-[var(--tadbir-border-subtle)] text-[var(--tadbir-text-secondary)]'
                      }`}
                    >
                      <span className="text-[13px] font-medium">{method}</span>
                      <ToggleSwitch
                        checked={enabled}
                        onChange={() => {
                          const next = enabled
                            ? draft.enabledShippingMethods.filter((m) => m !== method)
                            : [...draft.enabledShippingMethods, method];
                          patchDraft('enabledShippingMethods', next);
                        }}
                        ariaLabel={method}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)]">
              <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                اعلان‌های هوشمند و یادآورهای عملیاتی
              </h2>
              <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                کنترل هشدارهای خودکار تیم فروش، انبار و واحد خزانه‌داری.
              </p>
            </div>
            <div className="divide-y divide-[var(--tadbir-border-subtle)]">
              {[
                {
                  key: 'notifyLowStock' as const,
                  title: 'هشدار رسیدن موجودی کالا به آستانه کمبود',
                  desc: 'ارسال اعلان به مسئول انبار هنگام افت موجودی قابل فروش زیر حد تعریف‌شده.',
                },
                {
                  key: 'notifyDueInstallments' as const,
                  title: 'یادآور سررسید مراحل تسویه فاکتورهای خرید و فروش',
                  desc: 'هشدار ۴۸ ساعت پیش از سررسید هر مرحله تسویه برای پیگیری واحد مالی.',
                },
                {
                  key: 'notifyBankReconciliation' as const,
                  title: 'گزارش روزانه تراکنش‌های در انتظار مغایرت‌گیری',
                  desc: 'نمایش خلاصه تراکنش‌های تأییدنشده در ابتدای روز کاری.',
                },
                {
                  key: 'sendCustomerInvoiceSms' as const,
                  title: 'ارسال پیامک خودکار صدور فاکتور و ثبت دریافتی به مشتری',
                  desc: 'اطلاع‌رسانی شماره فاکتور و لینک رسید به خریداران خرده‌فروشی و همکاران.',
                },
              ].map((item) => (
                <div
                  key={item.key}
                  className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[var(--tadbir-glass-subtle)] transition-colors"
                >
                  <div>
                    <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">{item.title}</p>
                    <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">{item.desc}</p>
                  </div>
                  <ToggleSwitch
                    checked={draft[item.key]}
                    onChange={(v) => patchDraft(item.key, v)}
                    ariaLabel={item.title}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'integrations' && (
          <div className="space-y-5">
            <div className="woodsy-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--tadbir-border-subtle)]">
                <div>
                  <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                    اتصال به بک‌اند Laravel Modular Monolith
                  </h2>
                  <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                    آماده برای اتصال مستقیم به سرویس REST API دامنه اصلی وودزی تویز
                  </p>
                </div>
                <StatusText tone="success" label="آماده یکپارچه‌سازی" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                <div className="p-4 bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] rounded-xl">
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">دامنه فروشگاه عمومی</p>
                  <p className="font-mono font-semibold text-[var(--tadbir-text-primary)] mt-1">woodsytoys.ir</p>
                </div>
                <div className="p-4 bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] rounded-xl">
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">آدرس پایه Admin API</p>
                  <p className="font-mono font-semibold text-[var(--tadbir-primary-text)] mt-1" dir="ltr">
                    {ADMIN_API_CONFIG.baseUrl}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                <div className="sm:col-span-9">
                  <Field label="آدرس Webhook همگام‌سازی سفارش و موجودی">
                    <Input
                      dir="ltr"
                      className="text-left font-mono"
                      value={draft.webhookUrl}
                      onChange={(e) => patchDraft('webhookUrl', e.target.value)}
                    />
                  </Field>
                </div>
                <div className="sm:col-span-3">
                  <Button
                    variant="secondary"
                    className="w-full"
                    loading={testingApi}
                    icon={<PlugZap className="w-4 h-4" />}
                    onClick={handleTestConnection}
                  >
                    تست اتصال API
                  </Button>
                </div>
              </div>

              {apiTestResult && (
                <div className="rounded-xl bg-[#EEF8F3] border border-[#CBE7D8] px-4 py-3 text-[12.5px] text-[var(--tadbir-success-fg)] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{apiTestResult}</span>
                </div>
              )}

              <div className="divide-y divide-[var(--tadbir-border-subtle)] pt-2 border-t border-[var(--tadbir-border-subtle)]">
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)]">
                      فعال‌سازی Webhook لحظه‌ای برای تغییرات موجودی
                    </p>
                    <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                      ارسال رویداد به فروشگاه عمومی بلافاصله پس از ثبت خرید یا انتقال انبار.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={draft.webhookEnabled}
                    onChange={(v) => patchDraft('webhookEnabled', v)}
                    ariaLabel="فعال‌سازی Webhook لحظه‌ای"
                  />
                </div>

                <div className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[13.5px] font-medium text-[var(--tadbir-error-fg)]">
                      حالت نگهداری موقت فروشگاه عمومی (Maintenance Mode)
                    </p>
                    <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                      نمایش صفحه «در حال به‌روزرسانی» برای مشتریان فروشگاه در زمان انبارگردانی.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={draft.storefrontMaintenanceMode}
                    onChange={(v) => patchDraft('storefrontMaintenanceMode', v)}
                    tone="danger"
                    ariaLabel="حالت نگهداری موقت فروشگاه عمومی"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </AnimatedTabPanel>
    </div>
  );
}
