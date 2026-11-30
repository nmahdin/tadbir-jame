import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Building2,
  Headphones,
  Package,
  Receipt,
  Server,
  Shield,
  Users,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import { hasVerifiedPermission, toPersianDigits } from '../../core/logic/platformRules';
import type { ApiDependencyRecord } from '../../core/types';
import {
  OceanButton,
  OceanPanel,
  OceanStatusBadge,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../../shared/ocean-ui/OceanPrimitives';
import { OceanBackendNotice, OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';
import { OceanColumn, OceanDataTable } from '../../shared/ocean-ui/OceanDataTable';

export const PlatformOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    platformUsers,
    organizations,
    supportTickets,
    reconciliationFindings,
    opsIncidents,
    opsHealth,
    apiDependencies,
    isBackendConnected,
  } = useTadbir();

  const canView = hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.overview.view');
  if (!canView) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به محیط مدیریت پلتفرم OceanHub مجاز نیست"
          permissionKey="platform.overview.view"
        />
      </PageSurface>
    );
  }

  const openSupportCount = supportTickets.filter(
    (t) => t.status === 'open' || t.status === 'in_progress'
  ).length;
  const openReconCount = reconciliationFindings.filter((r) => r.status !== 'resolved').length;
  const activeIncidentsCount = opsIncidents.filter((i) => i.status !== 'resolved').length;

  const apiColumns: OceanColumn<ApiDependencyRecord>[] = [
    {
      id: 'domain',
      label: 'حوزه عملکردی',
      sortable: true,
      sortValue: (row) => row.domain,
      groupValue: (row) => row.domain,
      render: (row) => <span className="font-semibold text-[var(--tadbir-text-primary)]">{row.domain}</span>,
    },
    {
      id: 'endpoint',
      label: 'اندپوینت بک‌اند Laravel',
      render: (row) => (
        <div dir="ltr" className="text-right font-mono text-[11.5px] text-[var(--tadbir-text-secondary)]">
          <span className="font-bold text-[var(--tadbir-primary-text)] mr-1.5">{row.method}</span>
          {row.endpoint}
        </div>
      ),
    },
    {
      id: 'purpose',
      label: 'کاربرد عملیاتی',
      hideInSimple: true,
      render: (row) => <span className="text-[12px] text-[var(--tadbir-text-muted)]">{row.purpose}</span>,
    },
    {
      id: 'status',
      label: 'وضعیت اتصال فعلی',
      groupValue: (row) => (isBackendConnected ? 'متصل به سرور' : 'وابسته به بک‌اند'),
      render: () =>
        isBackendConnected ? (
          <OceanStatusBadge tone="success" label="متصل به API" />
        ) : (
          <OceanStatusBadge tone="pending" label="در انتظار اتصال بک‌اند" />
        ),
    },
  ];

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="محیط مدیریت پلتفرم OceanHub"
        title="نمای کلی عملیات و راهبری پلتفرم"
        subtitle="این محیط منحصراً در اختیار مدیران مجاز پلتفرم OceanHub است. شاخص‌های زیر مستقیماً از فهرست‌های واقعی صف‌ها و داده‌های مرجع محاسبه می‌شوند و هیچ معیار نمایشی ساختگی وجود ندارد."
      />

      {!isBackendConnected && (
        <OceanBackendNotice endpoint="GET /api/v1/platform/overview" compact />
      )}

      {/* Operational Counters (Strictly Derived from Real/Reference Queues) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <OceanWidget className="space-y-2">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>کاربران و سازمان‌های ثبت‌شده</span>
            <Building2 className="w-4 h-4 text-[var(--tadbir-text-muted)]" />
          </div>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums flex items-center flex-wrap gap-2">
            <span>{toPersianDigits(platformUsers.length)} کاربر</span>
            <span className="text-[var(--tadbir-border-strong)] font-normal">|</span>
            <span>{toPersianDigits(organizations.length)} سازمان</span>
          </p>
          <div className="flex items-center gap-2 pt-1">
            <OceanButton variant="ghost" size="sm" onClick={() => navigate('/platform/users')}>
              کاربران
            </OceanButton>
            <OceanButton variant="ghost" size="sm" onClick={() => navigate('/platform/organizations')}>
              سازمان‌ها
            </OceanButton>
          </div>
        </OceanWidget>

        <OceanWidget className="space-y-2">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>صف پشتیبانی پلتفرم</span>
            <Headphones className="w-4 h-4 text-[var(--tadbir-text-muted)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(openSupportCount)} تیکت باز
          </p>
          <OceanButton variant="secondary" size="sm" onClick={() => navigate('/platform/support')}>
            ورود به صف پشتیبانی
          </OceanButton>
        </OceanWidget>

        <OceanWidget className="space-y-2">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>مغایرت‌های مالی باز</span>
            <Receipt className="w-4 h-4 text-[var(--tadbir-text-muted)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(openReconCount)} مورد بررسی
          </p>
          <OceanButton variant="secondary" size="sm" onClick={() => navigate('/platform/billing')}>
            عملیات مالی و مغایرت
          </OceanButton>
        </OceanWidget>

        <OceanWidget className="space-y-2">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>سلامت و رخدادهای عملیاتی</span>
            <Activity className="w-4 h-4 text-[var(--tadbir-text-muted)]" />
          </div>
          <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums flex items-center flex-wrap gap-2">
            <span>{toPersianDigits(activeIncidentsCount)} رخداد فعال</span>
            <span className="text-[var(--tadbir-border-strong)] font-normal">|</span>
            <span>{toPersianDigits(opsHealth.length)} سرویس</span>
          </p>
          <OceanButton variant="secondary" size="sm" onClick={() => navigate('/platform/operations')}>
            پایش عملیات
          </OceanButton>
        </OceanWidget>
      </div>

      {/* Quick Navigation Links */}
      <OceanPanel className="flex flex-wrap items-center gap-2">
        <OceanButton variant="secondary" size="sm" icon={<Users className="w-3.5 h-3.5" />} onClick={() => navigate('/platform/users')}>
          کاربران پلتفرم
        </OceanButton>
        <OceanButton variant="secondary" size="sm" icon={<Package className="w-3.5 h-3.5" />} onClick={() => navigate('/platform/plans')}>
          طرح‌ها و نسخه‌های قیمت
        </OceanButton>
        <OceanButton variant="secondary" size="sm" icon={<Bell className="w-3.5 h-3.5" />} onClick={() => navigate('/platform/messages')}>
          پیام‌های سیستمی
        </OceanButton>
        <OceanButton variant="secondary" size="sm" icon={<Shield className="w-3.5 h-3.5" />} onClick={() => navigate('/platform/security')}>
          امنیت، احراز دو مرحله‌ای و نشست‌ها
        </OceanButton>
      </OceanPanel>

      {/* Transparent API Dependency Registry */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          <h2 className="text-[15.5px] font-bold text-[var(--tadbir-text-primary)]">
            فهرست قراردادهای API بک‌اند (وابستگی‌های اتصال به سرور Laravel)
          </h2>
        </div>
        <OceanDataTable
          tableId="platform-api-dependencies"
          rows={apiDependencies}
          columns={apiColumns}
          searchPlaceholder="جستجوی اندپوینت یا حوزه..."
          searchPredicate={(row, q) =>
            row.domain.toLowerCase().includes(q) ||
            row.endpoint.toLowerCase().includes(q) ||
            row.purpose.toLowerCase().includes(q)
          }
        />
      </div>
    </PageSurface>
  );
};
