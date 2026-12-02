import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEV_FIXTURE_WORKSPACES,
  REGISTERED_MODULES_CATALOG,
} from '../../core/api/devFixtureAdapter';
import {
  buildDefaultPlatformModuleConfigs,
  computePlatformModulesSummary,
  filterPlatformModules,
  formatStorageSizeFa,
  mergePlatformModuleCatalog,
  validatePlatformModuleConfigPatch,
} from './platformModulesModel';

test('buildDefaultPlatformModuleConfigs generates one deterministic record per registered module', () => {
  const configs = buildDefaultPlatformModuleConfigs(
    REGISTERED_MODULES_CATALOG,
    DEV_FIXTURE_WORKSPACES
  );
  assert.equal(configs.length, REGISTERED_MODULES_CATALOG.length);
  assert.equal(configs.length, 30);

  const hrm = configs.find((c) => c.moduleKey === 'hrm');
  assert.ok(hrm);
  assert.equal(hrm.status, 'active');
  assert.ok(hrm.maxStorageMbPerWorkspace >= 1024);
  assert.ok(hrm.monthlyApiCalls > 0);
});

test('mergePlatformModuleCatalog and computePlatformModulesSummary aggregate live usage accurately', () => {
  const configs = buildDefaultPlatformModuleConfigs(
    REGISTERED_MODULES_CATALOG,
    DEV_FIXTURE_WORKSPACES
  );
  const items = mergePlatformModuleCatalog(
    REGISTERED_MODULES_CATALOG,
    configs,
    DEV_FIXTURE_WORKSPACES,
    80
  );
  const summary = computePlatformModulesSummary(items);

  assert.equal(summary.totalModules, 30);
  assert.equal(
    summary.activeCount + summary.maintenanceCount + summary.disabledCount,
    30
  );
  assert.ok(summary.totalUsedStorageMb > 0);
  assert.ok(summary.totalMonthlyApiCalls > 0);
  assert.ok(summary.averageCpuPercent > 0 && summary.averageCpuPercent <= 100);
});

test('filterPlatformModules filters by query, category, status, and resource load', () => {
  const configs = buildDefaultPlatformModuleConfigs(
    REGISTERED_MODULES_CATALOG,
    DEV_FIXTURE_WORKSPACES
  );
  const items = mergePlatformModuleCatalog(
    REGISTERED_MODULES_CATALOG,
    configs,
    DEV_FIXTURE_WORKSPACES,
    80
  );

  const hrmMatch = filterPlatformModules(items, {
    query: 'منابع انسانی',
    category: 'all',
    status: 'all',
    usage: 'all',
  });
  assert.equal(hrmMatch.length, 1);
  assert.equal(hrmMatch[0].module.key, 'hrm');

  const disabledOnly = filterPlatformModules(items, {
    query: '',
    category: 'all',
    status: 'disabled',
    usage: 'all',
  });
  assert.ok(disabledOnly.length >= 1);
  assert.ok(disabledOnly.every((i) => i.config.status === 'disabled'));

  const specializedOnly = filterPlatformModules(items, {
    query: '',
    category: 'specialized',
    status: 'all',
    usage: 'all',
  });
  assert.ok(specializedOnly.length > 0);
  assert.ok(specializedOnly.every((i) => i.module.category === 'specialized'));
});

test('validatePlatformModuleConfigPatch enforces quota and maintenance message rules', () => {
  assert.ok(validatePlatformModuleConfigPatch({ maxStorageMbPerWorkspace: 64 }));
  assert.ok(validatePlatformModuleConfigPatch({ rateLimitPerMinute: 10 }));
  assert.ok(
    validatePlatformModuleConfigPatch({
      status: 'maintenance',
      maintenanceMessage: 'کم',
    })
  );
  assert.equal(
    validatePlatformModuleConfigPatch({
      status: 'maintenance',
      maintenanceMessage: 'به‌روزرسانی زیرساخت ماژول تا ساعت ۱۸',
      maxStorageMbPerWorkspace: 2048,
      rateLimitPerMinute: 450,
    }),
    null
  );
  assert.equal(formatStorageSizeFa(512), '512 مگابایت');
  assert.equal(formatStorageSizeFa(2048), '2 گیگابایت');
});
