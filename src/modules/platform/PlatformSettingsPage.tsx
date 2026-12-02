import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CreditCard,
  RotateCcw,
  Save,
  Shield,
  Sliders,
  UserPlus,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { hasVerifiedPermission, toPersianDigits } from '../../core/logic/platformRules';
import type { PlatformSettings } from '../../core/types';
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
import { OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { validatePlatformSettings } from './platformModel';

type SettingsTab = 'general' | 'security' | 'billing' | 'maintenance';

export const PlatformSettingsPage: React.FC = () => {
  const { user, platformSettings, plans, updatePlatformSettings } = useTadbir();

  const canView =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.overview.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.operations.view');

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [draft, setDraft] = useState<PlatformSettings>(platformSettings);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setDraft(platformSettings);
  }, [platformSettings]);

  const hasChanges = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(platformSettings),
    [draft, platformSettings]
  );

  const personalPlanOptions = useMemo(() => {
    const personalPlans = plans.filter((p) => p.targetOwner === 'personal');
    if (personalPlans.length === 0) {
      return [{ value: 'PERSONAL_FREE', label: 'رایگان شخصی' }];
    }
    const seen = new Set<string>();
    return personalPlans
      .filter((p) => {
        if (seen.has(p.code)) return false;
        seen.add(p.code);
        return true;
      })
      .map((p) => ({ value: p.code, label: p.name }));
  }, [plans]);

  if (!canView) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به تنظیمات پلتفرم مجاز نیست"
          permissionKey="platform.operations.view"
        />
      </PageSurface>
    );
  }

  const updateField = <K extends keyof PlatformSettings>(key: K, value: PlatformSettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSave = () => {
    const validation = validatePlatformSettings(draft);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      if (validation.platformName || validation.supportEmail) {
        setActiveTab('general');
      } else if (validation.stepUpSessionMinutes || validation.sessionIdleTimeoutMinutes) {
        setActiveTab('security');
      } else if (validation.defaultVatPercent || validation.invoicePrefix) {
        setActiveTab('billing');
      } else if (validation.maintenanceMessage) {
        setActiveTab('maintenance');
      }
      return;
    }
    setErrors({});
    updatePlatformSettings({
      ...draft,
      platformName: draft.platformName.trim(),
      supportEmail: draft.supportEmail.trim(),
      supportPhone: draft.supportPhone.trim(),
      invoicePrefix: draft.invoicePrefix.trim().toUpperCase(),
      maintenanceMessage: draft.maintenanceMessage.trim(),
    });
  };

  const handleReset = () => {
    setDraft(platformSettings);
    setErrors({});
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت پلتفرم · پیکربندی سراسری"
        title="تنظیمات و سیاست‌های پلتفرم"
        subtitle="پیکربندی هویت سامانه، سیاست‌های ثبت‌نام، استانداردهای امنیتی مدیران، نرخ پیش‌فرض مالیات و حالت نگهداری سراسری."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {hasChanges && (
              <OceanButton
                variant="secondary"
                size="sm"
                icon={<RotateCcw className="w-4 h-4" />}
                onClick={handleReset}
              >
                بازگردانی تغییرات
              </OceanButton>
            )}
            <OceanButton
              variant="primary"
              icon={<Save className="w-4 h-4" />}
              disabled={!hasChanges}
              onClick={handleSave}
            >
              ذخیره تنظیمات
            </OceanButton>
          </div>
        }
      />

      {/* Quick Policy Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <OceanWidget className="space-y-1.5">
          <span className="text-[12px] text-[var(--tadbir-text-muted)]">ثبت‌نام آزاد کاربران</span>
          <div className="pt-0.5">
            <OceanStatusBadge
              tone={draft.allowSelfSignup ? 'success' : 'neutral'}
              label={draft.allowSelfSignup ? 'فعال' : 'محدود به دعوت‌نامه'}
            />
          </div>
        </OceanWidget>
        <OceanWidget className="space-y-1.5">
          <span className="text-[12px] text-[var(--tadbir-text-muted)]">تأیید دومرحله‌ای مدیران</span>
          <div className="pt-0.5">
            <OceanStatusBadge
              tone={draft.requireAdminMfa ? 'success' : 'warning'}
              label={draft.requireAdminMfa ? 'الزامی' : 'اختیاری'}
            />
          </div>
        </OceanWidget>
        <OceanWidget className="space-y-1.5">
          <span className="text-[12px] text-[var(--tadbir-text-muted)]">مالیات پیش‌فرض / پیشوند</span>
          <p className="text-[15px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(draft.defaultVatPercent)}٪ ·{' '}
            <span dir="ltr" className="font-mono text-[13px]">{draft.invoicePrefix}</span>
          </p>
        </OceanWidget>
        <OceanWidget className="space-y-1.5">
          <span className="text-[12px] text-[var(--tadbir-text-muted)]">حالت نگهداری سراسری</span>
          <div className="pt-0.5">
            <OceanStatusBadge
              tone={draft.maintenanceModeEnabled ? 'danger' : 'success'}
              label={draft.maintenanceModeEnabled ? 'حالت نگهداری فعال' : 'سرویس‌دهی عادی'}
            />
          </div>
        </OceanWidget>
      </div>

      <div className="flex justify-start">
        <OceanSegmentedTabs
          ariaLabel="بخش‌های تنظیمات پلتفرم"
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as SettingsTab)}
          tabs={[
            { id: 'general', label: 'عمومی و ثبت‌نام' },
            { id: 'security', label: 'امنیت و نشست‌ها' },
            { id: 'billing', label: 'مالی و صورت‌حساب' },
            { id: 'maintenance', label: 'حالت نگهداری' },
          ]}
        />
      </div>

      {activeTab === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <OceanPanel
            title="هویت و اطلاعات تماس پلتفرم"
            subtitle="این مشخصات در ایمیل‌های سیستمی، صفحات راهنما و سربرگ اسناد مالی نمایش داده می‌شود."
          >
            <div className="space-y-4">
              <OceanField
                label="نام پلتفرم"
                htmlFor="plat-name"
                required
                error={errors.platformName}
              >
                <OceanInput
                  id="plat-name"
                  value={draft.platformName}
                  onChange={(e) => updateField('platformName', e.target.value)}
                  hasError={Boolean(errors.platformName)}
                />
              </OceanField>

              <OceanField
                label="ایمیل پشتیبانی رسمی"
                htmlFor="plat-support-email"
                required
                error={errors.supportEmail}
              >
                <OceanInput
                  id="plat-support-email"
                  type="email"
                  dir="ltr"
                  className="text-right"
                  value={draft.supportEmail}
                  onChange={(e) => updateField('supportEmail', e.target.value)}
                  hasError={Boolean(errors.supportEmail)}
                />
              </OceanField>

              <OceanField label="تلفن پشتیبانی" htmlFor="plat-support-phone">
                <OceanInput
                  id="plat-support-phone"
                  value={draft.supportPhone}
                  onChange={(e) => updateField('supportPhone', e.target.value)}
                />
              </OceanField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <OceanField label="زبان پیش‌فرض" htmlFor="plat-locale">
                  <OceanSelect
                    id="plat-locale"
                    value={draft.defaultLocale}
                    onChange={(e) =>
                      updateField('defaultLocale', e.target.value as PlatformSettings['defaultLocale'])
                    }
                    options={[
                      { value: 'fa-IR', label: 'فارسی (ایران)' },
                      { value: 'en-US', label: 'انگلیسی (بین‌المللی)' },
                    ]}
                  />
                </OceanField>

                <OceanField label="منطقه زمانی پیش‌فرض" htmlFor="plat-tz">
                  <OceanSelect
                    id="plat-tz"
                    value={draft.defaultTimezone}
                    onChange={(e) => updateField('defaultTimezone', e.target.value)}
                    options={[
                      { value: 'Asia/Tehran', label: 'تهران (UTC+03:30)' },
                      { value: 'UTC', label: 'زمان هماهنگ جهانی (UTC)' },
                      { value: 'Europe/Berlin', label: 'برلین (UTC+01:00)' },
                    ]}
                  />
                </OceanField>
              </div>
            </div>
          </OceanPanel>

          <OceanPanel
            title="سیاست‌های ثبت‌نام و شروع کار"
            subtitle="کنترل نحوه ورود کاربران جدید و طرح اشتراک اولیه حساب‌های شخصی."
          >
            <div className="space-y-5">
              <div className="rounded-[16px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/65 p-4 space-y-4">
                <ToggleSwitch
                  checked={draft.allowSelfSignup}
                  onChange={(next) => updateField('allowSelfSignup', next)}
                  label="امکان ثبت‌نام آزاد کاربران جدید"
                  description="در صورت غیرفعال بودن، فقط کاربران دارای دعوت‌نامه سازمانی یا تعریف‌شده توسط مدیر امکان ورود دارند."
                />
                <div className="h-px bg-[var(--tadbir-border-subtle)]" />
                <ToggleSwitch
                  checked={draft.requireEmailVerification}
                  onChange={(next) => updateField('requireEmailVerification', next)}
                  label="الزام تأیید نشانی ایمیل پیش از فعال‌سازی حساب"
                  description="پیش از تأیید لینک ایمیل، ایجاد سازمان جدید یا ارتقای اشتراک مسدود خواهد بود."
                />
              </div>

              <OceanField
                label="طرح پیش‌فرض حساب‌های شخصی جدید"
                htmlFor="plat-default-plan"
                hint="پس از تکمیل ثبت‌نام، این طرح به‌صورت خودکار به حساب شخصی کاربر اختصاص می‌یابد."
              >
                <OceanSelect
                  id="plat-default-plan"
                  value={draft.defaultPersonalPlanCode}
                  onChange={(e) => updateField('defaultPersonalPlanCode', e.target.value)}
                  options={personalPlanOptions}
                />
              </OceanField>

              <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 flex items-start gap-2.5 text-[12px] text-[var(--tadbir-text-secondary)]">
                <UserPlus className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0 mt-0.5" />
                <span>
                  تغییر طرح پیش‌فرض تنها روی ثبت‌نام‌های جدید اعمال می‌شود و اشتراک فعلی کاربران قبلی را تغییر نمی‌دهد.
                </span>
              </div>
            </div>
          </OceanPanel>
        </div>
      )}

      {activeTab === 'security' && (
        <OceanPanel
          title="سیاست‌های امنیتی، احراز هویت و نشست‌ها"
          subtitle="استانداردهای محافظت از حساب‌های مدیریتی و زمان‌بندی انقضای نشست‌های کاربری."
        >
          <div className="space-y-5 max-w-2xl">
            <div className="rounded-[16px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/65 p-4">
              <ToggleSwitch
                checked={draft.requireAdminMfa}
                onChange={(next) => updateField('requireAdminMfa', next)}
                label="الزام تأیید دومرحله‌ای (MFA) برای تمام مدیران پلتفرم"
                description="ورود به کنسول پلتفرم و انجام عملیات حساس (تعلیق سازمان، بازیابی پشتیبان و تطبیق مالی) منوط به فعال بودن MFA است."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <OceanField
                label="اعتبار احراز هویت مجدد (دقیقه)"
                htmlFor="plat-stepup-min"
                hint="بازه مجاز: ۵ تا ۱۲۰ دقیقه"
                error={errors.stepUpSessionMinutes}
              >
                <OceanInput
                  id="plat-stepup-min"
                  type="number"
                  min={5}
                  max={120}
                  value={draft.stepUpSessionMinutes}
                  onChange={(e) => updateField('stepUpSessionMinutes', Number(e.target.value))}
                  hasError={Boolean(errors.stepUpSessionMinutes)}
                />
              </OceanField>

              <OceanField
                label="انقضای نشست غیرفعال (دقیقه)"
                htmlFor="plat-idle-min"
                hint="بازه مجاز: ۱۵ تا ۱۴۴۰ دقیقه"
                error={errors.sessionIdleTimeoutMinutes}
              >
                <OceanInput
                  id="plat-idle-min"
                  type="number"
                  min={15}
                  max={1440}
                  value={draft.sessionIdleTimeoutMinutes}
                  onChange={(e) => updateField('sessionIdleTimeoutMinutes', Number(e.target.value))}
                  hasError={Boolean(errors.sessionIdleTimeoutMinutes)}
                />
              </OceanField>
            </div>

            <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] p-3.5 flex items-start gap-2.5 text-[12px] text-[var(--tadbir-text-secondary)]">
              <Shield className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0 mt-0.5" />
              <span>
                کلیه تغییرات سیاست‌های امنیتی به‌صورت خودکار در تاریخچه رویدادهای امنیتی ثبت می‌شوند و نشست‌های جدید بر اساس مقادیر جدید صادر خواهند شد.
              </span>
            </div>
          </div>
        </OceanPanel>
      )}

      {activeTab === 'billing' && (
        <OceanPanel
          title="تنظیمات مالی و شماره‌گذاری اسناد"
          subtitle="مقادیر پایه برای محاسبه مالیات بر ارزش افزوده و الگوی شماره‌گذاری صورت‌حساب‌های رسمی."
        >
          <div className="space-y-5 max-w-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <OceanField
                label="نرخ پیش‌فرض مالیات بر ارزش افزوده (٪)"
                htmlFor="plat-vat"
                hint="بازه مجاز: ۰ تا ۵۰ درصد"
                error={errors.defaultVatPercent}
              >
                <OceanInput
                  id="plat-vat"
                  type="number"
                  min={0}
                  max={50}
                  value={draft.defaultVatPercent}
                  onChange={(e) => updateField('defaultVatPercent', Number(e.target.value))}
                  hasError={Boolean(errors.defaultVatPercent)}
                />
              </OceanField>

              <OceanField
                label="پیشوند شماره صورت‌حساب"
                htmlFor="plat-inv-prefix"
                required
                hint="مثلاً INV یا OH-INV"
                error={errors.invoicePrefix}
              >
                <OceanInput
                  id="plat-inv-prefix"
                  dir="ltr"
                  className="text-right font-mono uppercase"
                  value={draft.invoicePrefix}
                  onChange={(e) => updateField('invoicePrefix', e.target.value)}
                  hasError={Boolean(errors.invoicePrefix)}
                />
              </OceanField>
            </div>

            <div className="rounded-[14px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/60 p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0" />
                <span className="text-[12.5px] text-[var(--tadbir-text-secondary)]">
                  پیش‌نمایش الگوی شماره سند بعدی:
                </span>
              </div>
              <span dir="ltr" className="font-mono text-[13px] font-bold text-[var(--tadbir-text-primary)]">
                {(draft.invoicePrefix.trim() || 'INV').toUpperCase()}-1404-0089
              </span>
            </div>
          </div>
        </OceanPanel>
      )}

      {activeTab === 'maintenance' && (
        <OceanPanel
          title="کنترل حالت نگهداری سراسری سامانه"
          subtitle="فعال‌سازی حالت نگهداری، دسترسی کاربران عادی را موقتاً محدود کرده و پیام زیر را نمایش می‌دهد؛ دسترسی مدیران پلتفرم حفظ می‌شود."
        >
          <div className="space-y-5 max-w-2xl">
            <div
              className={`rounded-[16px] border p-4 transition-colors ${
                draft.maintenanceModeEnabled
                  ? 'border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)]/60'
                  : 'border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/65'
              }`}
            >
              <ToggleSwitch
                tone="danger"
                checked={draft.maintenanceModeEnabled}
                onChange={(next) => updateField('maintenanceModeEnabled', next)}
                label="فعال‌سازی حالت نگهداری سراسری"
                description="در این حالت عملیات نوشتن برای کاربران متوقف شده و صفحه اطلاع‌رسانی نگهداری نمایش داده می‌شود."
              />
            </div>

            <OceanField
              label="متن اطلاع‌رسانی به کاربران در زمان نگهداری"
              htmlFor="plat-maint-msg"
              required={draft.maintenanceModeEnabled}
              error={errors.maintenanceMessage}
            >
              <OceanTextarea
                id="plat-maint-msg"
                rows={4}
                value={draft.maintenanceMessage}
                onChange={(e) => updateField('maintenanceMessage', e.target.value)}
                placeholder="سامانه در حال به‌روزرسانی برنامه‌ریزی‌شده است و تا دقایقی دیگر در دسترس خواهد بود."
              />
            </OceanField>

            {draft.maintenanceModeEnabled && (
              <div className="rounded-[14px] border border-[var(--tadbir-warning-border)] bg-[var(--tadbir-warning-bg)] p-3.5 flex items-start gap-2.5 text-[12.5px] text-[var(--tadbir-warning-fg)]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  پیش از ذخیره و فعال‌سازی حالت نگهداری، توصیه می‌شود یک پنجره نگهداری در بخش «عملیات و پشتیبان‌گیری» و یک پیام سراسری اطلاع‌رسانی ثبت کنید.
                </span>
              </div>
            )}
          </div>
        </OceanPanel>
      )}
    </PageSurface>
  );
};
