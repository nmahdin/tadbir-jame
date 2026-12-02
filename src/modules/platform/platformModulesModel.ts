import type {
  PlatformModuleGovernanceRecord,
  PlatformModulesGlobalConfig,
  PlatformModuleStatus,
  RegisteredModule,
  Workspace,
} from '../../core/types';

export interface PlatformModuleCatalogItem {
  module: RegisteredModule;
  config: PlatformModuleGovernanceRecord;
  activeWorkspacesCount: number;
  totalAllocatedStorageMb: number;
  storageUtilizationPercent: number;
  resourceLoadLevel: 'normal' | 'elevated' | 'critical';
}

export interface PlatformModulesSummary {
  totalModules: number;
  activeCount: number;
  maintenanceCount: number;
  disabledCount: number;
  betaCount: number;
  totalUsedStorageMb: number;
  totalAllocatedStorageMb: number;
  totalMonthlyApiCalls: number;
  averageCpuPercent: number;
  totalMemoryMb: number;
  highUsageCount: number;
}

export interface PlatformModuleFilters {
  query: string;
  category: 'all' | RegisteredModule['category'];
  status: 'all' | PlatformModuleStatus;
  usage: 'all' | 'normal' | 'elevated' | 'critical';
}

export const DEFAULT_PLATFORM_MODULES_GLOBAL_CONFIG: PlatformModulesGlobalConfig = {
  autoEnableCoreModules: true,
  enforceResourceQuotas: true,
  allowBetaOptIn: true,
  globalRateLimitPerMinute: 1200,
  alertThresholdPercent: 80,
  defaultMaxStorageMbPerWorkspace: 2048,
};

function deterministicHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

const CORE_DEFAULT_ENABLED_KEYS = new Set([
  'projects',
  'tasks',
  'calendar',
  'notes',
  'crm',
  'hrm',
  'finance',
  'sales',
  'catalog',
  'inventory',
  'parties',
]);

const BETA_MODULE_KEYS = new Set(['challenges', 'competitions', 'reports-bi', 'workflows']);
const MAINTENANCE_MODULE_KEYS = new Set(['store-cms']);
const DISABLED_MODULE_KEYS = new Set(['competitions']);

export function buildDefaultPlatformModuleConfigs(
  catalog: RegisteredModule[],
  workspaces: Workspace[]
): PlatformModuleGovernanceRecord[] {
  return catalog.map((mod) => {
    const seed = deterministicHash(mod.key);
    const activeWsCount = workspaces.filter((ws) =>
      ws.activatedModuleKeys.includes(mod.key)
    ).length;

    const status: PlatformModuleStatus = DISABLED_MODULE_KEYS.has(mod.key)
      ? 'disabled'
      : MAINTENANCE_MODULE_KEYS.has(mod.key)
        ? 'maintenance'
        : 'active';

    const maxStorageMbPerWorkspace =
      mod.key === 'dam' || mod.key === 'store-cms'
        ? 4096
        : mod.key === 'hrm' || mod.key === 'crm' || mod.key === 'finance' || mod.key === 'sales'
          ? 2048
          : 1024;

    const effectiveWs = Math.max(1, activeWsCount);
    const baseStorageRatio =
      mod.key === 'dam'
        ? 0.86
        : mod.key === 'crm' || mod.key === 'hrm'
          ? 0.68
          : status === 'disabled'
            ? 0.08
            : 0.22 + (seed % 52) / 100;

    const usedStorageMb = Math.round(maxStorageMbPerWorkspace * effectiveWs * baseStorageRatio);
    const monthlyApiCalls =
      status === 'disabled'
        ? 420 + (seed % 380)
        : (activeWsCount * 14500 + 8500) + (seed % 28000);
    const cpuQuotaPercent =
      status === 'disabled'
        ? 3
        : mod.key === 'dam' || mod.key === 'reports-bi'
          ? 74 + (seed % 14)
          : 18 + (seed % 54);
    const memoryUsageMb =
      status === 'disabled'
        ? 64
        : 240 + (seed % 780) + activeWsCount * 95;

    const minPlanTier: PlatformModuleGovernanceRecord['minPlanTier'] =
      mod.key === 'procurement' || mod.key === 'reports-bi' || mod.key === 'workflows'
        ? 'enterprise'
        : mod.category === 'specialized'
          ? 'growth'
          : CORE_DEFAULT_ENABLED_KEYS.has(mod.key)
            ? 'free'
            : 'starter';

    return {
      moduleKey: mod.key,
      status,
      isBeta: BETA_MODULE_KEYS.has(mod.key),
      defaultEnabledForNewWorkspaces: CORE_DEFAULT_ENABLED_KEYS.has(mod.key),
      minPlanTier,
      maxStorageMbPerWorkspace,
      rateLimitPerMinute: mod.category === 'shared' ? 600 : 360,
      usedStorageMb,
      monthlyApiCalls,
      cpuQuotaPercent: Math.min(96, cpuQuotaPercent),
      memoryUsageMb,
      maintenanceMessage:
        status === 'maintenance'
          ? 'در حال بهینه‌سازی کش رسانه و به‌روزرسانی زیرساخت ذخیره‌سازی ماژول.'
          : '',
      updatedAtJalali: '۱۴۰۴/۰۹/۰۵',
      updatedBy: 'سارا رضایی',
    };
  });
}

export function mergePlatformModuleCatalog(
  catalog: RegisteredModule[],
  configs: PlatformModuleGovernanceRecord[],
  workspaces: Workspace[],
  alertThresholdPercent = 80
): PlatformModuleCatalogItem[] {
  const byKey = new Map(configs.map((c) => [c.moduleKey, c]));
  const defaults = buildDefaultPlatformModuleConfigs(catalog, workspaces);
  const defaultByKey = new Map(defaults.map((c) => [c.moduleKey, c]));

  return catalog.map((module) => {
    const config = byKey.get(module.key) ?? defaultByKey.get(module.key)!;
    const activeWorkspacesCount = workspaces.filter((ws) =>
      ws.activatedModuleKeys.includes(module.key)
    ).length;
    const totalAllocatedStorageMb =
      Math.max(1, activeWorkspacesCount) * Math.max(128, config.maxStorageMbPerWorkspace);
    const storageUtilizationPercent = Math.min(
      100,
      Math.round((config.usedStorageMb / totalAllocatedStorageMb) * 100)
    );
    const peakMetric = Math.max(storageUtilizationPercent, config.cpuQuotaPercent);
    const resourceLoadLevel: PlatformModuleCatalogItem['resourceLoadLevel'] =
      peakMetric >= alertThresholdPercent
        ? 'critical'
        : peakMetric >= Math.max(55, alertThresholdPercent - 20)
          ? 'elevated'
          : 'normal';

    return {
      module,
      config,
      activeWorkspacesCount,
      totalAllocatedStorageMb,
      storageUtilizationPercent,
      resourceLoadLevel,
    };
  });
}

export function computePlatformModulesSummary(
  items: PlatformModuleCatalogItem[]
): PlatformModulesSummary {
  const totalModules = items.length;
  let activeCount = 0;
  let maintenanceCount = 0;
  let disabledCount = 0;
  let betaCount = 0;
  let totalUsedStorageMb = 0;
  let totalAllocatedStorageMb = 0;
  let totalMonthlyApiCalls = 0;
  let cpuSum = 0;
  let totalMemoryMb = 0;
  let highUsageCount = 0;

  for (const item of items) {
    if (item.config.status === 'active') activeCount += 1;
    else if (item.config.status === 'maintenance') maintenanceCount += 1;
    else disabledCount += 1;

    if (item.config.isBeta) betaCount += 1;
    totalUsedStorageMb += item.config.usedStorageMb;
    totalAllocatedStorageMb += item.totalAllocatedStorageMb;
    totalMonthlyApiCalls += item.config.monthlyApiCalls;
    cpuSum += item.config.cpuQuotaPercent;
    totalMemoryMb += item.config.memoryUsageMb;
    if (item.resourceLoadLevel === 'critical') highUsageCount += 1;
  }

  return {
    totalModules,
    activeCount,
    maintenanceCount,
    disabledCount,
    betaCount,
    totalUsedStorageMb,
    totalAllocatedStorageMb,
    totalMonthlyApiCalls,
    averageCpuPercent: totalModules > 0 ? Math.round(cpuSum / totalModules) : 0,
    totalMemoryMb,
    highUsageCount,
  };
}

export function filterPlatformModules(
  items: PlatformModuleCatalogItem[],
  filters: PlatformModuleFilters
): PlatformModuleCatalogItem[] {
  const q = filters.query.trim().toLowerCase();
  return items.filter((item) => {
    if (filters.category !== 'all' && item.module.category !== filters.category) {
      return false;
    }
    if (filters.status !== 'all' && item.config.status !== filters.status) {
      return false;
    }
    if (filters.usage !== 'all' && item.resourceLoadLevel !== filters.usage) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      item.module.titleFa,
      item.module.titleEn,
      item.module.key,
      item.module.summary,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function getPlatformModuleStatusPresentation(status: PlatformModuleStatus): {
  label: string;
  tone: 'success' | 'warning' | 'danger';
} {
  if (status === 'active') return { label: 'فعال', tone: 'success' };
  if (status === 'maintenance') return { label: 'حالت نگهداری', tone: 'warning' };
  return { label: 'غیرفعال', tone: 'danger' };
}

export function getPlatformModuleCategoryLabel(
  category: RegisteredModule['category']
): string {
  return category === 'shared' ? 'ماژول عمومی' : 'ماژول تخصصی';
}

export function getPlatformModuleTierLabel(
  tier: PlatformModuleGovernanceRecord['minPlanTier']
): string {
  switch (tier) {
    case 'free':
      return 'رایگان و همه طرح‌ها';
    case 'starter':
      return 'شروع و بالاتر';
    case 'growth':
      return 'رشد و سازمانی';
    case 'enterprise':
      return 'ویژه سازمانی';
  }
}

export function getResourceLoadPresentation(
  level: PlatformModuleCatalogItem['resourceLoadLevel']
): { label: string; tone: 'success' | 'warning' | 'danger' } {
  if (level === 'critical') return { label: 'مصرف بالا', tone: 'danger' };
  if (level === 'elevated') return { label: 'مصرف متوسط', tone: 'warning' };
  return { label: 'عادی', tone: 'success' };
}

export function formatStorageSizeFa(mb: number): string {
  if (mb >= 1024) {
    const gb = (mb / 1024).toFixed(1).replace(/\.0$/, '');
    return `${gb} گیگابایت`;
  }
  return `${Math.round(mb)} مگابایت`;
}

export function validatePlatformModuleConfigPatch(patch: {
  maxStorageMbPerWorkspace?: number;
  rateLimitPerMinute?: number;
  status?: PlatformModuleStatus;
  maintenanceMessage?: string;
}): string | null {
  if (
    patch.maxStorageMbPerWorkspace !== undefined &&
    (!Number.isFinite(patch.maxStorageMbPerWorkspace) || patch.maxStorageMbPerWorkspace < 128)
  ) {
    return 'حداقل سهمیه فضای ذخیره‌سازی هر فضای کاری باید ۱۲۸ مگابایت باشد.';
  }
  if (
    patch.rateLimitPerMinute !== undefined &&
    (!Number.isFinite(patch.rateLimitPerMinute) || patch.rateLimitPerMinute < 30)
  ) {
    return 'محدودیت نرخ درخواست باید حداقل ۳۰ درخواست در دقیقه باشد.';
  }
  if (
    patch.status === 'maintenance' &&
    patch.maintenanceMessage !== undefined &&
    patch.maintenanceMessage.trim().length < 5
  ) {
    return 'هنگام فعال‌سازی حالت نگهداری، وارد کردن پیام راهنمای کاربران الزامی است.';
  }
  return null;
}
