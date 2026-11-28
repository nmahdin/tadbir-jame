import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  CreditCard,
  Globe,
  Laptop,
  Layers,
  Lock,
  Sliders,
  User,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import type { DensityMode } from '../../core/types';
import { toPersianDigits } from '../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanBackendNotice } from '../../shared/ocean-ui/OceanOverlays';

type AccountSectionId =
  | 'profile'
  | 'preferences'
  | 'security'
  | 'sessions'
  | 'organizations'
  | 'workspaces'
  | 'billing';

const SECTIONS: Array<{ id: AccountSectionId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'profile', label: 'پروفایل کاربری', icon: User },
  { id: 'preferences', label: 'تنظیمات نمایش و زبان', icon: Sliders },
  { id: 'security', label: 'امنیت و MFA', icon: Lock },
  { id: 'sessions', label: 'نشست‌های فعال', icon: Laptop },
  { id: 'organizations', label: 'سازمان‌های متصل', icon: Building2 },
  { id: 'workspaces', label: 'فضاهای کاری', icon: Layers },
  { id: 'billing', label: 'اشتراک و مالی شخصی', icon: CreditCard },
];

export const AccountSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    isBackendConnected,
    user,
    sessions,
    organizations,
    workspaces,
    subscriptions,
    density,
    setDensity,
    theme,
    toggleTheme,
    runBackendAction,
    switchEnvironment,
  } = useTadbir();

  const [section, setSection] = useState<AccountSectionId>('profile');
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone);
  const [jobTitle, setJobTitle] = useState(user.jobTitle);
  const [locale, setLocale] = useState<string>(user.locale);
  const [timezone, setTimezone] = useState(user.timezone);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [securityError, setSecurityError] = useState<string | null>(null);

  const personalSub = subscriptions.find((s) => s.ownerType === 'personal');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || fullName.trim().length < 3) {
      setProfileError('نام و نام خانوادگی باید حداقل ۳ کاراکتر باشد.');
      return;
    }
    setProfileError(null);
    await runBackendAction({
      method: 'PATCH',
      endpoint: '/api/v1/account/profile',
      body: { fullName: fullName.trim(), phone: phone.trim(), jobTitle: jobTitle.trim(), locale, timezone },
      operationLabelFa: 'ذخیره اطلاعات پروفایل کاربری',
    });
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 10) {
      setSecurityError('رمز عبور فعلی الزامی و رمز عبور جدید باید حداقل ۱۰ کاراکتر باشد.');
      return;
    }
    setSecurityError(null);
    await runBackendAction({
      method: 'POST',
      endpoint: '/api/v1/account/security/password',
      body: { currentPassword, newPassword },
      operationLabelFa: 'تغییر رمز عبور حساب',
    });
    setCurrentPassword('');
    setNewPassword('');
  };

  return (
    <div className="space-y-5">
      {!isBackendConnected && <OceanBackendNotice endpoint="/api/v1/account/profile" compact />}

      <PageSurface className="space-y-6">
        <PageHeader
          eyebrow="حساب شخصی"
          title="تنظیمات حساب، امنیت و محیط‌های متصل"
          subtitle="مدیریت مشخصات کاربری، ترجیحات نمایش Ocean، نشست‌های فعال، سازمان‌ها و اشتراک شخصی."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Stable Settings Sidebar Navigation */}
          <nav aria-label="بخش‌های تنظیمات حساب" className="lg:col-span-3 space-y-1">
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full text-right px-3 py-2.5 rounded-[12px] text-[13px] flex items-center gap-2.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--ocean-primary-soft)] text-[var(--ocean-primary)] font-semibold'
                      : 'text-[var(--ocean-ink-secondary)] hover:bg-[var(--ocean-hover)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Settings Content */}
          <div className="lg:col-span-9 space-y-5">
            {section === 'profile' && (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <OceanPanel className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <span className="w-14 h-14 rounded-[16px] bg-[#39677C] text-white text-[18px] font-bold flex items-center justify-center shrink-0">
                      {user.avatarInitials}
                    </span>
                    <div>
                      <p className="text-[15px] font-bold text-[var(--ocean-ink)]">{user.fullName}</p>
                      <p dir="ltr" className="text-[12px] font-mono text-[var(--ocean-ink-muted)] text-right">
                        {user.email}
                      </p>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                        عضویت از {user.createdAtJalali} · ایمیل {user.emailVerified ? 'تأییدشده' : 'تأییدنشده'}
                      </p>
                    </div>
                  </div>
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      runBackendAction({
                        method: 'POST',
                        endpoint: '/api/v1/account/avatar',
                        operationLabelFa: 'بارگذاری تصویر پروفایل',
                      })
                    }
                  >
                    تغییر تصویر پروفایل
                  </OceanButton>
                </OceanPanel>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <OceanField label="نام و نام خانوادگی" htmlFor="acc-name" required error={profileError ?? undefined}>
                    <OceanInput
                      id="acc-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </OceanField>
                  <OceanField label="نشانی ایمیل (تحت مدیریت احراز هویت)" htmlFor="acc-email">
                    <OceanInput id="acc-email" dir="ltr" value={user.email} disabled />
                  </OceanField>
                  <OceanField label="شماره تماس" htmlFor="acc-phone">
                    <OceanInput
                      id="acc-phone"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </OceanField>
                  <OceanField label="عنوان شغلی / سمت نمایشی" htmlFor="acc-job">
                    <OceanInput
                      id="acc-job"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                    />
                  </OceanField>
                  <OceanField label="زبان و فرمت منطقه‌ای" htmlFor="acc-locale">
                    <OceanSelect
                      id="acc-locale"
                      value={locale}
                      onChange={(e) => setLocale(e.target.value)}
                      options={[
                        { value: 'fa-IR', label: 'فارسی (ایران · تقویم جلالی)' },
                        { value: 'en-US', label: 'English (LTR)' },
                      ]}
                    />
                  </OceanField>
                  <OceanField label="منطقه زمانی" htmlFor="acc-tz">
                    <OceanSelect
                      id="acc-tz"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      options={[
                        { value: 'Asia/Tehran', label: 'تهران (UTC+03:30)' },
                        { value: 'UTC', label: 'ساعت هماهنگ جهانی (UTC)' },
                      ]}
                    />
                  </OceanField>
                </div>

                <div className="pt-2 flex justify-end">
                  <OceanButton type="submit" variant="primary">
                    ذخیره تغییرات پروفایل
                  </OceanButton>
                </div>
              </form>
            )}

            {section === 'preferences' && (
              <div className="space-y-4">
                <OceanPanel className="space-y-3">
                  <div className="flex items-center gap-2 text-[14px] font-bold text-[var(--ocean-ink)]">
                    <Globe className="w-4 h-4 text-[var(--ocean-primary)]" />
                    <span>چگالی نمایش تطبیقی Ocean (تنظیمات رابط کاربری)</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">
                    این تنظیم روی تمامی فهرست‌ها، جداول سازمان‌ها، اعضا، اشتراک‌ها و مدیریت پلتفرم اعمال می‌شود و هیچ تأثیری بر سطح مجوزهای سرور ندارد.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    {(
                      [
                        { id: 'simple', title: 'ساده (Simple)', desc: 'ستون‌های ضروری و فضای تنفس بیشتر برای تمرکز روزمره' },
                        { id: 'balanced', title: 'متعادل (Balanced)', desc: 'توازن استاندارد میان جزئیات و خوانایی در جداول' },
                        { id: 'professional', title: 'حرفه‌ای (Professional)', desc: 'تراکم بالا برای بررسی سریع رکوردهای متعدد' },
                      ] as Array<{ id: DensityMode; title: string; desc: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDensity(opt.id)}
                        className={`text-right p-3.5 rounded-[12px] border transition-colors cursor-pointer ${
                          density === opt.id
                            ? 'border-[var(--ocean-primary)] bg-[var(--ocean-primary-soft)]'
                            : 'border-[var(--ocean-border)] bg-[var(--ocean-surface)] hover:bg-[var(--ocean-hover)]'
                        }`}
                      >
                        <p className="text-[13px] font-bold text-[var(--ocean-ink)]">{opt.title}</p>
                        <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-1">{opt.desc}</p>
                      </button>
                    ))}
                  </div>
                </OceanPanel>

                <OceanPanel className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">پوسته ظاهری سیستم</p>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                      حالت فعلی: {theme === 'light' ? 'روشن (Ocean Light)' : 'تاریک (Ocean Dark)'}
                    </p>
                  </div>
                  <OceanButton variant="secondary" onClick={toggleTheme}>
                    تغییر به حالت {theme === 'light' ? 'تاریک' : 'روشن'}
                  </OceanButton>
                </OceanPanel>
              </div>
            )}

            {section === 'security' && (
              <div className="space-y-4">
                <OceanPanel className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-bold text-[var(--ocean-ink)]">
                      احراز هویت دومرحله‌ای (MFA)
                    </p>
                    <p className="text-[12.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                      وضعیت ثبت‌شده توسط سرور احراز هویت: {user.mfaEnabled ? 'فعال' : 'غیرفعال'}. تغییر وضعیت MFA فقط از طریق تأیید مستقیم سرور انجام می‌شود.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <OceanStatusBadge
                      tone={user.mfaEnabled ? 'success' : 'warning'}
                      label={user.mfaEnabled ? 'MFA فعال' : 'MFA غیرفعال'}
                    />
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        runBackendAction({
                          method: 'POST',
                          endpoint: '/api/v1/account/security/mfa/manage',
                          operationLabelFa: 'مدیریت احراز هویت دومرحله‌ای',
                        })
                      }
                    >
                      پیکربندی MFA
                    </OceanButton>
                  </div>
                </OceanPanel>

                <form onSubmit={handlePasswordSubmit} className="ocean-panel p-4 space-y-3.5">
                  <p className="text-[14px] font-bold text-[var(--ocean-ink)]">تغییر رمز عبور</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <OceanField label="رمز عبور فعلی" htmlFor="sec-cur" required>
                      <OceanInput
                        id="sec-cur"
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                      />
                    </OceanField>
                    <OceanField
                      label="رمز عبور جدید (حداقل ۱۰ کاراکتر)"
                      htmlFor="sec-new"
                      required
                      error={securityError ?? undefined}
                    >
                      <OceanInput
                        id="sec-new"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </OceanField>
                  </div>
                  <div className="flex justify-end">
                    <OceanButton type="submit" variant="primary">
                      ارسال درخواست تغییر رمز عبور
                    </OceanButton>
                  </div>
                </form>
              </div>
            )}

            {section === 'sessions' && (
              <div className="space-y-3">
                {sessions.map((ses) => (
                  <OceanPanel key={ses.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="text-[13.5px] font-semibold text-[var(--ocean-ink)]">{ses.device}</p>
                        {ses.isCurrent && <OceanStatusBadge tone="success" label="نشست فعلی" />}
                      </div>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                        {ses.location} · IP:{' '}
                        <span dir="ltr" className="font-mono">
                          {ses.ipAddress}
                        </span>{' '}
                        · آخرین فعالیت: {ses.lastActiveJalali}
                      </p>
                    </div>
                    {!ses.isCurrent && (
                      <OceanButton
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          runBackendAction({
                            method: 'DELETE',
                            endpoint: `/api/v1/account/sessions/${ses.id}`,
                            operationLabelFa: 'لغو نشست فعال',
                          })
                        }
                      >
                        خاتمه نشست
                      </OceanButton>
                    )}
                  </OceanPanel>
                ))}
              </div>
            )}

            {section === 'organizations' && (
              <div className="space-y-3">
                {organizations.map((org) => (
                  <OceanPanel key={org.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-bold text-[var(--ocean-ink)]">{org.name}</p>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                        نقش شما: {org.myRoleTitle} · {toPersianDigits(org.memberCount)} عضو ·{' '}
                        {toPersianDigits(org.workspaceCount)} فضای کاری
                      </p>
                    </div>
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const res = switchEnvironment({
                          targetShell: 'organization',
                          targetOrganizationId: org.id,
                        });
                        navigate(res.redirectPath);
                      }}
                    >
                      باز کردن مدیریت سازمان
                    </OceanButton>
                  </OceanPanel>
                ))}
              </div>
            )}

            {section === 'workspaces' && (
              <div className="space-y-3">
                {workspaces.map((ws) => (
                  <OceanPanel key={ws.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-bold text-[var(--ocean-ink)]">{ws.name}</p>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                        مالک: {ws.ownerName} · نقش: {ws.myWorkspaceRoleTitle} ·{' '}
                        {toPersianDigits(ws.activatedModuleKeys.length)} ماژول فعال
                      </p>
                    </div>
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const res = switchEnvironment({
                          targetShell: 'workspace',
                          targetWorkspaceId: ws.id,
                        });
                        navigate(res.redirectPath);
                      }}
                    >
                      ورود به فضای کاری
                    </OceanButton>
                  </OceanPanel>
                ))}
              </div>
            )}

            {section === 'billing' && (
              <OceanPanel className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-bold text-[var(--ocean-ink)]">
                      اشتراک حساب شخصی: {personalSub?.planName ?? 'رایگان شخصی'}
                    </p>
                    <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                      سهمیه طرح رایگان شخصی: ۱ فضای کاری · ۱ عضو · ۳ پروژه فعال · ۱۰۰ مگابایت فضا
                    </p>
                  </div>
                  <OceanStatusBadge tone="info" label="مالک: حساب شخصی" />
                </div>
                <div className="flex items-center flex-wrap gap-2 pt-1">
                  <OceanButton variant="primary" size="sm" onClick={() => navigate('/billing')}>
                    مدیریت اشتراک شخصی
                  </OceanButton>
                  <OceanButton variant="secondary" size="sm" onClick={() => navigate('/billing/plans')}>
                    مشاهده طرح‌ها و دوره‌های خرید
                  </OceanButton>
                  <OceanButton variant="secondary" size="sm" onClick={() => navigate('/billing/history')}>
                    تاریخچه سفارش و اسناد مالی
                  </OceanButton>
                </div>
              </OceanPanel>
            )}
          </div>
        </div>
      </PageSurface>
    </div>
  );
};
