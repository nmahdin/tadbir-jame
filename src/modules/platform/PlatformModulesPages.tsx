import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Boxes,
  Cpu,
  Database,
  Gauge,
  HardDrive,
  Layers,
  Save,
  Settings2,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react';
import { useTadbir } from '../../core/context/TadbirContext';
import type {
  PlatformModuleGovernanceRecord,
  PlatformModulesGlobalConfig,
  PlatformModuleStatus,
  RegisteredModule,
} from '../../core/types';
import { hasVerifiedPermission, toPersianDigits } from '../../core/logic/platformRules';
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
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { OceanFilterBar } from '../../shared/ocean-ui/OceanFilterBar';
import { OceanTable, type OceanColumn } from '../../shared/ocean-ui/OceanTable';
import { OceanForbiddenState } from '../../shared/ocean-ui/OceanOverlays';
import {
  computePlatformModulesSummary,
  filterPlatformModules,
  formatStorageSizeFa,
  getPlatformModuleCategoryLabel,
  getPlatformModuleStatusPresentation,
  getPlatformModuleTierLabel,
  getResourceLoadPresentation,
  mergePlatformModuleCatalog,
  type PlatformModuleCatalogItem,
} from './platformModulesModel';

type ModulesHubTab = 'catalog' | 'resources' | 'global';

function ResourceBar({
  percent,
  tone,
}: {
  percent: number;
  tone: 'normal' | 'elevated' | 'critical';
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const fillClass =
    tone === 'critical'
      ? 'bg-[var(--tadbir-error-fg)]'
      : tone === 'elevated'
        ? 'bg-[var(--tadbir-warning-fg)]'
        : 'bg-[var(--tadbir-primary)]';
  return (
    <div className="h-2 w-full rounded-full bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border-subtle)] overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-300 ${fillClass}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export const PlatformModulesHubPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    registeredModules,
    workspaces,
    platformModuleConfigs,
    platformModulesGlobalConfig,
    togglePlatformModuleStatus,
    updatePlatformModulesGlobalConfig,
  } = useTadbir();

  const canManage =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.overview.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.operations.view');

  const [activeTab, setActiveTab] = useState<ModulesHubTab>('catalog');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | RegisteredModule['category']>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PlatformModuleStatus>('all');
  const [usageFilter, setUsageFilter] = useState<'all' | 'normal' | 'elevated' | 'critical'>('all');

  const [globalDraft, setGlobalDraft] = useState<PlatformModulesGlobalConfig>(() => ({
    ...platformModulesGlobalConfig,
  }));
  const [globalError, setGlobalError] = useState<string | null>(null);

  useEffect(() => {
    setGlobalDraft({ ...platformModulesGlobalConfig });
  }, [platformModulesGlobalConfig]);

  const catalogItems = useMemo(
    () =>
      mergePlatformModuleCatalog(
        registeredModules,
        platformModuleConfigs,
        workspaces,
        platformModulesGlobalConfig.alertThresholdPercent
      ),
    [
      registeredModules,
      platformModuleConfigs,
      workspaces,
      platformModulesGlobalConfig.alertThresholdPercent,
    ]
  );

  const summary = useMemo(() => computePlatformModulesSummary(catalogItems), [catalogItems]);

  const filteredItems = useMemo(
    () =>
      filterPlatformModules(catalogItems, {
        query,
        category: categoryFilter,
        status: statusFilter,
        usage: usageFilter,
      }),
    [catalogItems, query, categoryFilter, statusFilter, usageFilter]
  );

  const activeFilterCount =
    (categoryFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (usageFilter !== 'all' ? 1 : 0);

  const resetFilters = () => {
    setQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setUsageFilter('all');
  };

  if (!canManage) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به مدیریت ماژول‌ها مجاز نیست"
          permissionKey="platform.overview.view"
        />
      </PageSurface>
    );
  }

  const catalogColumns: OceanColumn<PlatformModuleCatalogItem>[] = [
    {
      key: 'module',
      header: 'ماژول و شرح قابلیت',
      render: (item) => (
        <div className="min-w-[200px] space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)]">
              {item.module.titleFa}
            </span>
            {item.config.isBeta && <OceanStatusBadge tone="info" label="آزمایشی" />}
            {item.config.defaultEnabledForNewWorkspaces && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-[8px] bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-text-secondary)] border border-[var(--tadbir-border-subtle)]">
                پیش‌فرض فضای جدید
              </span>
            )}
          </div>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] line-clamp-1">
            {item.module.summary}
          </p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'دسته و سطح طرح',
      render: (item) => (
        <div className="space-y-0.5 text-[12.5px]">
          <p className="font-medium text-[var(--tadbir-text-primary)]">
            {getPlatformModuleCategoryLabel(item.module.category)}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            {getPlatformModuleTierLabel(item.config.minPlanTier)}
          </p>
        </div>
      ),
    },
    {
      key: 'workspaces',
      header: 'فضاهای کاری فعال',
      render: (item) => (
        <div className="text-[12.5px] tabular-nums">
          <span className="font-bold text-[var(--tadbir-text-primary)]">
            {toPersianDigits(item.activeWorkspacesCount)}
          </span>{' '}
          <span className="text-[var(--tadbir-text-muted)]">فضای کاری</span>
        </div>
      ),
    },
    {
      key: 'usage',
      header: 'مصرف فضا و پردازش',
      render: (item) => (
        <div className="min-w-[160px] space-y-1.5">
          <div className="flex items-center justify-between text-[11.5px] tabular-nums">
            <span className="text-[var(--tadbir-text-secondary)]">
              فضا: {toPersianDigits(item.storageUtilizationPercent)}٪
            </span>
            <span className="text-[var(--tadbir-text-muted)]">
              پردازش: {toPersianDigits(item.config.cpuQuotaPercent)}٪
            </span>
          </div>
          <ResourceBar
            percent={Math.max(item.storageUtilizationPercent, item.config.cpuQuotaPercent)}
            tone={item.resourceLoadLevel}
          />
        </div>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت سراسری',
      render: (item) => {
        const st = getPlatformModuleStatusPresentation(item.config.status);
        return (
          <div
            className="flex items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <ToggleSwitch
              checked={item.config.status === 'active'}
              onChange={() => togglePlatformModuleStatus(item.module.key)}
              ariaLabel={`تغییر وضعیت فعال بودن ماژول ${item.module.titleFa}`}
            />
            <OceanStatusBadge tone={st.tone} label={st.label} />
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'مدیریت',
      align: 'end',
      render: (item) => (
        <div
          className="flex items-center justify-end gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <OceanButton
            variant="secondary"
            size="xs"
            icon={<Settings2 className="w-3.5 h-3.5" />}
            onClick={() => navigate(`/platform/modules/${item.module.key}/edit`)}
          >
            تنظیمات و منابع
          </OceanButton>
        </div>
      ),
    },
  ];

  const resourceColumns: OceanColumn<PlatformModuleCatalogItem>[] = [
    {
      key: 'module',
      header: 'ماژول',
      render: (item) => (
        <div className="min-w-[160px]">
          <p className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)]">
            {item.module.titleFa}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
            {toPersianDigits(item.activeWorkspacesCount)} فضای کاری فعال
          </p>
        </div>
      ),
    },
    {
      key: 'storage',
      header: 'مصرف فضای ذخیره‌سازی',
      render: (item) => (
        <div className="min-w-[180px] space-y-1.5">
          <div className="flex items-center justify-between text-[12px] tabular-nums">
            <span className="font-semibold text-[var(--tadbir-text-primary)]">
              {toPersianDigits(formatStorageSizeFa(item.config.usedStorageMb))}
            </span>
            <span className="text-[11px] text-[var(--tadbir-text-muted)]">
              از {toPersianDigits(formatStorageSizeFa(item.totalAllocatedStorageMb))}
            </span>
          </div>
          <ResourceBar
            percent={item.storageUtilizationPercent}
            tone={
              item.storageUtilizationPercent >= platformModulesGlobalConfig.alertThresholdPercent
                ? 'critical'
                : item.storageUtilizationPercent >= 60
                  ? 'elevated'
                  : 'normal'
            }
          />
        </div>
      ),
    },
    {
      key: 'compute',
      header: 'پردازنده و حافظه',
      render: (item) => (
        <div className="space-y-1 text-[12px] tabular-nums">
          <div className="flex items-center gap-1.5 text-[var(--tadbir-text-primary)] font-medium">
            <Cpu className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)]" />
            <span>{toPersianDigits(item.config.cpuQuotaPercent)}٪ بار پردازشی</span>
          </div>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            حافظه: {toPersianDigits(formatStorageSizeFa(item.config.memoryUsageMb))}
          </p>
        </div>
      ),
    },
    {
      key: 'traffic',
      header: 'ترافیک و نرخ مجاز',
      render: (item) => (
        <div className="space-y-0.5 text-[12px] tabular-nums">
          <p className="font-semibold text-[var(--tadbir-text-primary)]">
            {toPersianDigits(item.config.monthlyApiCalls.toLocaleString('en-US'))} درخواست/ماه
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
            سقف: {toPersianDigits(item.config.rateLimitPerMinute)} درخواست در دقیقه
          </p>
        </div>
      ),
    },
    {
      key: 'load',
      header: 'وضعیت بار',
      render: (item) => {
        const load = getResourceLoadPresentation(item.resourceLoadLevel);
        return <OceanStatusBadge tone={load.tone} label={load.label} />;
      },
    },
    {
      key: 'actions',
      header: 'سهمیه',
      align: 'end',
      render: (item) => (
        <OceanButton
          variant="secondary"
          size="xs"
          icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
          onClick={() => navigate(`/platform/modules/${item.module.key}/edit`)}
        >
          تنظیم سهمیه
        </OceanButton>
      ),
    },
  ];

  const handleSaveGlobalConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError(null);
    const res = updatePlatformModulesGlobalConfig(globalDraft);
    if (!res.ok) {
      setGlobalError(res.message);
    }
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="کنسول مدیریت پلتفرم"
        title="مدیریت ماژول‌ها و مصرف منابع"
        subtitle="فهرست یکپارچه ماژول‌های سامانه، کنترل فعال و غیرفعال‌سازی سراسری، تنظیمات پیش‌فرض و پایش زنده مصرف فضا، پردازنده و ترافیک."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OceanButton
              variant="secondary"
              size="sm"
              icon={<Activity className="w-4 h-4" />}
              onClick={() => setActiveTab('resources')}
            >
              پایش مصرف منابع
            </OceanButton>
            <OceanButton
              variant="primary"
              size="sm"
              icon={<Settings2 className="w-4 h-4" />}
              onClick={() => setActiveTab('global')}
            >
              سیاست‌های سراسری
            </OceanButton>
          </div>
        }
      />

      {/* 4-Card Operational KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <OceanWidget className="space-y-2.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>ماژول‌های فعال پلتفرم</span>
            <Boxes className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(summary.activeCount)} از {toPersianDigits(summary.totalModules)} ماژول
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
            {toPersianDigits(summary.maintenanceCount)} در حالت نگهداری ·{' '}
            {toPersianDigits(summary.disabledCount)} غیرفعال
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-2.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>فضای ذخیره‌سازی مصرفی</span>
            <HardDrive className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(formatStorageSizeFa(summary.totalUsedStorageMb))}
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
            از مجموع {toPersianDigits(formatStorageSizeFa(summary.totalAllocatedStorageMb))} سهمیه تخصیصی
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-2.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>ترافیک ماهانه ماژول‌ها</span>
            <Gauge className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(summary.totalMonthlyApiCalls.toLocaleString('en-US'))} درخواست
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
            میانگین بار پردازشی: {toPersianDigits(summary.averageCpuPercent)}٪ · حافظه:{' '}
            {toPersianDigits(formatStorageSizeFa(summary.totalMemoryMb))}
          </p>
        </OceanWidget>

        <OceanWidget className="space-y-2.5">
          <div className="flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
            <span>هشدارهای مصرف و نسخه‌ها</span>
            <AlertTriangle className="w-4 h-4 text-[var(--tadbir-warning-fg)]" />
          </div>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
            {toPersianDigits(summary.highUsageCount)} ماژول پُرمصرف
          </p>
          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
            آستانه هشدار: {toPersianDigits(platformModulesGlobalConfig.alertThresholdPercent)}٪ ·{' '}
            {toPersianDigits(summary.betaCount)} ماژول آزمایشی
          </p>
        </OceanWidget>
      </div>

      {/* White-Boxed Capsule Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[14px] bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] p-1.5 shadow-xs">
          <OceanSegmentedTabs
            activeId={activeTab}
            onChange={(val) => setActiveTab(val as ModulesHubTab)}
            tabs={[
              {
                id: 'catalog',
                label: 'فهرست و وضعیت ماژول‌ها',
                count: summary.totalModules,
              },
              {
                id: 'resources',
                label: 'مصرف منابع و سهمیه‌ها',
                count: summary.highUsageCount,
              },
              {
                id: 'global',
                label: 'تنظیمات سراسری ماژول‌ها',
              },
            ]}
          />
        </div>
      </div>

      {/* Tab 1 & Tab 2: Unified Filter Bar + Table */}
      {(activeTab === 'catalog' || activeTab === 'resources') && (
        <div className="space-y-4">
          <OceanFilterBar
            searchValue={query}
            onSearchChange={setQuery}
            searchPlaceholder="جست‌وجوی نام، کلید یا شرح ماژول..."
            activeFilterCount={activeFilterCount}
            onResetFilters={resetFilters}
            filterColumns={3}
          >
            <OceanField label="دسته‌بندی ماژول">
              <OceanSelect
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as 'all' | RegisteredModule['category'])
                }
              >
                <option value="all">همه دسته‌ها</option>
                <option value="shared">ماژول‌های عمومی</option>
                <option value="specialized">ماژول‌های تخصصی</option>
              </OceanSelect>
            </OceanField>
            <OceanField label="وضعیت سراسری">
              <OceanSelect
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | PlatformModuleStatus)
                }
              >
                <option value="all">همه وضعیت‌ها</option>
                <option value="active">فعال</option>
                <option value="maintenance">حالت نگهداری</option>
                <option value="disabled">غیرفعال</option>
              </OceanSelect>
            </OceanField>
            <OceanField label="سطح مصرف منابع">
              <OceanSelect
                value={usageFilter}
                onChange={(e) =>
                  setUsageFilter(
                    e.target.value as 'all' | 'normal' | 'elevated' | 'critical'
                  )
                }
              >
                <option value="all">همه سطوح مصرف</option>
                <option value="critical">پُرمصرف (بالای آستانه هشدار)</option>
                <option value="elevated">مصرف متوسط</option>
                <option value="normal">مصرف عادی</option>
              </OceanSelect>
            </OceanField>
          </OceanFilterBar>

          <OceanTable
            data={filteredItems}
            columns={activeTab === 'catalog' ? catalogColumns : resourceColumns}
            keyExtractor={(item) => item.module.key}
            onRowClick={(item) => navigate(`/platform/modules/${item.module.key}/edit`)}
            emptyTitle="هیچ ماژولی با فیلترهای انتخابی یافت نشد"
            emptyDescription="عبارت جست‌وجو یا فیلترهای وضعیت و مصرف را تغییر دهید."
          />
        </div>
      )}

      {/* Tab 3: Global Module Policies */}
      {activeTab === 'global' && (
        <form onSubmit={handleSaveGlobalConfig} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <OceanPanel
              title="سیاست‌های فعال‌سازی و دسترسی ماژول‌ها"
              subtitle="قواعد پیش‌فرض سامانه برای فضاهای کاری جدید، نسخه‌های آزمایشی و کنترل سهمیه‌ها."
              className="space-y-4"
            >
              {globalError && (
                <div className="rounded-[12px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-4 py-3 text-[12.5px] text-[var(--tadbir-error-fg)]">
                  {globalError}
                </div>
              )}

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 px-4 py-3.5">
                  <div className="space-y-0.5">
                    <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">
                      فعال‌سازی خودکار ماژول‌های پایه برای فضاهای جدید
                    </p>
                    <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                      ماژول‌های دارای نشان پیش‌فرض هنگام ساخت هر فضای کاری به‌صورت خودکار فعال شوند.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={globalDraft.autoEnableCoreModules}
                    onChange={(v) =>
                      setGlobalDraft((prev) => ({ ...prev, autoEnableCoreModules: v }))
                    }
                    ariaLabel="فعال‌سازی خودکار ماژول‌های پایه"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 px-4 py-3.5">
                  <div className="space-y-0.5">
                    <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">
                      اعمال سخت‌گیرانه سهمیه فضا و نرخ درخواست
                    </p>
                    <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                      در صورت عبور ماژول از سهمیه تعریف‌شده، درخواست‌های اضافی محدود و گزارش شوند.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={globalDraft.enforceResourceQuotas}
                    onChange={(v) =>
                      setGlobalDraft((prev) => ({ ...prev, enforceResourceQuotas: v }))
                    }
                    ariaLabel="اعمال سخت‌گیرانه سهمیه منابع"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 px-4 py-3.5">
                  <div className="space-y-0.5">
                    <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">
                      مجوز استفاده فضاهای کاری از ماژول‌های آزمایشی
                    </p>
                    <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                      امکان فعال‌سازی داوطلبانه ماژول‌های دارای برچسب آزمایشی توسط مدیران سازمان.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={globalDraft.allowBetaOptIn}
                    onChange={(v) => setGlobalDraft((prev) => ({ ...prev, allowBetaOptIn: v }))}
                    ariaLabel="اجازه عضویت در ماژول‌های آزمایشی"
                  />
                </div>
              </div>
            </OceanPanel>

            <OceanPanel
              title="سهمیه‌ها و آستانه‌های پیش‌فرض منابع"
              subtitle="مقادیر پایه برای محاسبه هشدار مصرف و محدودیت نرخ سرویس‌ها."
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <OceanField label="سقف سراسری درخواست (در دقیقه)">
                  <OceanInput
                    type="number"
                    min={60}
                    max={50000}
                    value={globalDraft.globalRateLimitPerMinute}
                    onChange={(e) =>
                      setGlobalDraft((prev) => ({
                        ...prev,
                        globalRateLimitPerMinute: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </OceanField>
                <OceanField label="آستانه هشدار مصرف (درصد)">
                  <OceanInput
                    type="number"
                    min={40}
                    max={99}
                    value={globalDraft.alertThresholdPercent}
                    onChange={(e) =>
                      setGlobalDraft((prev) => ({
                        ...prev,
                        alertThresholdPercent: Number(e.target.value) || 80,
                      }))
                    }
                  />
                </OceanField>
                <OceanField label="فضای پیش‌فرض هر فضای کاری (مگابایت)">
                  <OceanInput
                    type="number"
                    min={128}
                    max={102400}
                    value={globalDraft.defaultMaxStorageMbPerWorkspace}
                    onChange={(e) =>
                      setGlobalDraft((prev) => ({
                        ...prev,
                        defaultMaxStorageMbPerWorkspace: Number(e.target.value) || 1024,
                      }))
                    }
                  />
                </OceanField>
              </div>

              <div className="flex items-center justify-end pt-2">
                <OceanButton type="submit" variant="primary" icon={<Save className="w-4 h-4" />}>
                  ذخیره سیاست‌های سراسری
                </OceanButton>
              </div>
            </OceanPanel>
          </div>

          <div className="space-y-5">
            <OceanPanel title="خلاصه وضعیت منابع سامانه" className="space-y-3">
              <div className="space-y-2.5 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tadbir-text-muted)]">کل ماژول‌های ثبت‌شده</span>
                  <strong className="tabular-nums text-[var(--tadbir-text-primary)]">
                    {toPersianDigits(summary.totalModules)} ماژول
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tadbir-text-muted)]">کل حافظه درگیر</span>
                  <strong className="tabular-nums text-[var(--tadbir-text-primary)]">
                    {toPersianDigits(formatStorageSizeFa(summary.totalMemoryMb))}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tadbir-text-muted)]">آستانه هشدار فعلی</span>
                  <strong className="tabular-nums text-[var(--tadbir-text-primary)]">
                    {toPersianDigits(platformModulesGlobalConfig.alertThresholdPercent)}٪
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--tadbir-text-muted)]">ماژول‌های نیازمند بررسی</span>
                  <OceanStatusBadge
                    tone={summary.highUsageCount > 0 ? 'warning' : 'success'}
                    label={`${toPersianDigits(summary.highUsageCount)} مورد`}
                  />
                </div>
              </div>
            </OceanPanel>
          </div>
        </form>
      )}
    </PageSurface>
  );
};

export const PlatformModuleEditorPage: React.FC = () => {
  const { moduleKey } = useParams<{ moduleKey: string }>();
  const navigate = useNavigate();
  const {
    user,
    registeredModules,
    workspaces,
    platformModuleConfigs,
    platformModulesGlobalConfig,
    updatePlatformModuleConfig,
  } = useTadbir();

  const canManage =
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.overview.view') ||
    hasVerifiedPermission(user.platformPermissions, 'platform', 'platform.operations.view');

  const item = useMemo(() => {
    const items = mergePlatformModuleCatalog(
      registeredModules,
      platformModuleConfigs,
      workspaces,
      platformModulesGlobalConfig.alertThresholdPercent
    );
    return items.find((i) => i.module.key === moduleKey) ?? null;
  }, [
    registeredModules,
    platformModuleConfigs,
    workspaces,
    platformModulesGlobalConfig.alertThresholdPercent,
    moduleKey,
  ]);

  const [status, setStatus] = useState<PlatformModuleStatus>(item?.config.status ?? 'active');
  const [minPlanTier, setMinPlanTier] = useState<PlatformModuleGovernanceRecord['minPlanTier']>(
    item?.config.minPlanTier ?? 'starter'
  );
  const [isBeta, setIsBeta] = useState<boolean>(item?.config.isBeta ?? false);
  const [defaultEnabled, setDefaultEnabled] = useState<boolean>(
    item?.config.defaultEnabledForNewWorkspaces ?? false
  );
  const [maxStorageMb, setMaxStorageMb] = useState<string>(
    String(item?.config.maxStorageMbPerWorkspace ?? 1024)
  );
  const [rateLimit, setRateLimit] = useState<string>(
    String(item?.config.rateLimitPerMinute ?? 360)
  );
  const [maintenanceMessage, setMaintenanceMessage] = useState<string>(
    item?.config.maintenanceMessage ?? ''
  );
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setStatus(item.config.status);
    setMinPlanTier(item.config.minPlanTier);
    setIsBeta(item.config.isBeta);
    setDefaultEnabled(item.config.defaultEnabledForNewWorkspaces);
    setMaxStorageMb(String(item.config.maxStorageMbPerWorkspace));
    setRateLimit(String(item.config.rateLimitPerMinute));
    setMaintenanceMessage(item.config.maintenanceMessage);
  }, [item]);

  if (!canManage) {
    return (
      <PageSurface>
        <OceanForbiddenState
          title="دسترسی به ویرایش تنظیمات ماژول مجاز نیست"
          permissionKey="platform.overview.view"
        />
      </PageSurface>
    );
  }

  if (!item) {
    return (
      <PageSurface className="space-y-4">
        <PageHeader
          title="ماژول مورد نظر یافت نشد"
          backTo="/platform/modules"
          backLabel="بازگشت به مدیریت ماژول‌ها"
        />
        <OceanPanel className="py-10 text-center space-y-3">
          <p className="text-[13.5px] text-[var(--tadbir-text-secondary)]">
            شناسه ماژول درخواستی در فهرست ماژول‌های پلتفرم ثبت نشده است.
          </p>
          <OceanButton onClick={() => navigate('/platform/modules')}>
            بازگشت به فهرست ماژول‌ها
          </OceanButton>
        </OceanPanel>
      </PageSurface>
    );
  }

  const activeWorkspaces = workspaces.filter((ws) =>
    ws.activatedModuleKeys.includes(item.module.key)
  );
  const statusPresentation = getPlatformModuleStatusPresentation(status);
  const loadPresentation = getResourceLoadPresentation(item.resourceLoadLevel);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = updatePlatformModuleConfig(item.module.key, {
      status,
      minPlanTier,
      isBeta,
      defaultEnabledForNewWorkspaces: defaultEnabled,
      maxStorageMbPerWorkspace: Number(maxStorageMb) || 0,
      rateLimitPerMinute: Number(rateLimit) || 0,
      maintenanceMessage,
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    navigate('/platform/modules');
  };

  return (
    <PageSurface className="space-y-6">
      <PageHeader
        eyebrow="مدیریت ماژول‌ها و منابع"
        title={`تنظیمات و منابع ماژول «${item.module.titleFa}»`}
        subtitle={item.module.summary}
        backTo="/platform/modules"
        backLabel="بازگشت به مدیریت ماژول‌ها"
        actions={
          <div className="flex items-center gap-2">
            <OceanStatusBadge tone={statusPresentation.tone} label={statusPresentation.label} />
            <OceanStatusBadge tone={loadPresentation.tone} label={loadPresentation.label} />
          </div>
        }
      />

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {formError && (
            <div className="rounded-[12px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-4 py-3 text-[12.5px] text-[var(--tadbir-error-fg)]">
              {formError}
            </div>
          )}

          <OceanPanel
            title="وضعیت انتشار و دسترسی سراسری"
            subtitle="کنترل فعال‌سازی ماژول در کل سامانه، سطح طرح مجاز و پیام حالت نگهداری."
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <OceanField label="وضعیت اجرایی ماژول">
                <OceanSelect
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PlatformModuleStatus)}
                >
                  <option value="active">فعال و در دسترس</option>
                  <option value="maintenance">حالت نگهداری موقت</option>
                  <option value="disabled">غیرفعال در کل سامانه</option>
                </OceanSelect>
              </OceanField>

              <OceanField label="حداقل سطح اشتراک مجاز">
                <OceanSelect
                  value={minPlanTier}
                  onChange={(e) =>
                    setMinPlanTier(
                      e.target.value as PlatformModuleGovernanceRecord['minPlanTier']
                    )
                  }
                >
                  <option value="free">رایگان و همه طرح‌ها</option>
                  <option value="starter">طرح شروع و بالاتر</option>
                  <option value="growth">طرح رشد و سازمانی</option>
                  <option value="enterprise">ویژه طرح سازمانی</option>
                </OceanSelect>
              </OceanField>
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 px-4 py-3">
                <div className="space-y-0.5">
                  <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">
                    فعال‌سازی پیش‌فرض برای فضاهای کاری جدید
                  </p>
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                    هنگام ایجاد فضای کاری جدید این ماژول به‌صورت خودکار در فهرست فعال قرار گیرد.
                  </p>
                </div>
                <ToggleSwitch
                  checked={defaultEnabled}
                  onChange={setDefaultEnabled}
                  ariaLabel="فعال‌سازی پیش‌فرض برای فضاهای کاری جدید"
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 px-4 py-3">
                <div className="space-y-0.5">
                  <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">
                    نمایش برچسب نسخه آزمایشی
                  </p>
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                    اطلاع‌رسانی به مدیران سازمان درباره آزمایشی بودن قابلیت‌های این ماژول.
                  </p>
                </div>
                <ToggleSwitch
                  checked={isBeta}
                  onChange={setIsBeta}
                  ariaLabel="نمایش برچسب نسخه آزمایشی"
                />
              </div>
            </div>

            <OceanField
              label="پیام اعلان حالت نگهداری"
              hint={
                status === 'maintenance'
                  ? 'در حالت نگهداری وارد کردن این پیام الزامی است.'
                  : 'در صورت تغییر وضعیت به حالت نگهداری به کاربران نمایش داده می‌شود.'
              }
            >
              <OceanTextarea
                rows={3}
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                placeholder="مثال: در حال به‌روزرسانی پایگاه داده و بهینه‌سازی سرعت ماژول تا ساعت ۱۸ هستیم..."
              />
            </OceanField>
          </OceanPanel>

          <OceanPanel
            title="سهمیه‌ها و محدودیت‌های مصرف منابع"
            subtitle="تنظیم سقف فضای ذخیره‌سازی هر فضای کاری و نرخ مجاز درخواست سرویس."
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <OceanField label="سهمیه فضا برای هر فضای کاری (مگابایت)">
                <OceanInput
                  type="number"
                  min={128}
                  max={102400}
                  value={maxStorageMb}
                  onChange={(e) => setMaxStorageMb(e.target.value)}
                />
              </OceanField>

              <OceanField label="محدودیت نرخ درخواست (در دقیقه)">
                <OceanInput
                  type="number"
                  min={30}
                  max={20000}
                  value={rateLimit}
                  onChange={(e) => setRateLimit(e.target.value)}
                />
              </OceanField>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <OceanButton
                type="button"
                variant="secondary"
                onClick={() => navigate('/platform/modules')}
              >
                انصراف
              </OceanButton>
              <OceanButton type="submit" variant="primary" icon={<Save className="w-4 h-4" />}>
                ذخیره تنظیمات ماژول
              </OceanButton>
            </div>
          </OceanPanel>
        </div>

        {/* Right Telemetry & Active Workspaces Sidebar */}
        <div className="space-y-5">
          <OceanPanel title="پایش زنده مصرف منابع" className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12px] tabular-nums">
                <span className="text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  فضای ذخیره‌سازی
                </span>
                <strong className="text-[var(--tadbir-text-primary)]">
                  {toPersianDigits(item.storageUtilizationPercent)}٪
                </strong>
              </div>
              <ResourceBar
                percent={item.storageUtilizationPercent}
                tone={
                  item.storageUtilizationPercent >=
                  platformModulesGlobalConfig.alertThresholdPercent
                    ? 'critical'
                    : item.storageUtilizationPercent >= 60
                      ? 'elevated'
                      : 'normal'
                }
              />
              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums">
                {toPersianDigits(formatStorageSizeFa(item.config.usedStorageMb))} از{' '}
                {toPersianDigits(formatStorageSizeFa(item.totalAllocatedStorageMb))}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12px] tabular-nums">
                <span className="text-[var(--tadbir-text-muted)] flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5" />
                  بار پردازنده
                </span>
                <strong className="text-[var(--tadbir-text-primary)]">
                  {toPersianDigits(item.config.cpuQuotaPercent)}٪
                </strong>
              </div>
              <ResourceBar
                percent={item.config.cpuQuotaPercent}
                tone={
                  item.config.cpuQuotaPercent >= platformModulesGlobalConfig.alertThresholdPercent
                    ? 'critical'
                    : item.config.cpuQuotaPercent >= 60
                      ? 'elevated'
                      : 'normal'
                }
              />
            </div>

            <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] space-y-2 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">حافظه درگیر</span>
                <strong className="tabular-nums text-[var(--tadbir-text-primary)]">
                  {toPersianDigits(formatStorageSizeFa(item.config.memoryUsageMb))}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">درخواست ماهانه</span>
                <strong className="tabular-nums text-[var(--tadbir-text-primary)]">
                  {toPersianDigits(item.config.monthlyApiCalls.toLocaleString('en-US'))}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">شناسه سیستمی</span>
                <code dir="ltr" className="text-[11.5px] font-mono text-[var(--tadbir-text-secondary)]">
                  {item.module.key}
                </code>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--tadbir-text-muted)]">آخرین بروزرسانی</span>
                <span className="text-[12px] text-[var(--tadbir-text-secondary)]">
                  {item.config.updatedAtJalali} · {item.config.updatedBy}
                </span>
              </div>
            </div>
          </OceanPanel>

          <OceanPanel
            title={`فضاهای کاری فعال (${toPersianDigits(activeWorkspaces.length)})`}
            className="space-y-2.5"
          >
            {activeWorkspaces.length === 0 ? (
              <div className="rounded-[12px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/50 p-3.5 text-[12px] text-[var(--tadbir-text-muted)] flex items-center gap-2">
                <Wrench className="w-4 h-4 shrink-0" />
                <span>در حال حاضر هیچ فضای کاری این ماژول را فعال نکرده است.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {activeWorkspaces.map((ws) => (
                  <div
                    key={ws.id}
                    className="rounded-[12px] border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]/55 px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                        {ws.name}
                      </p>
                      <p className="text-[11px] text-[var(--tadbir-text-muted)] truncate">
                        {ws.ownerName}
                      </p>
                    </div>
                    <Layers className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)] shrink-0" />
                  </div>
                ))}
              </div>
            )}
          </OceanPanel>
        </div>
      </form>
    </PageSurface>
  );
};
