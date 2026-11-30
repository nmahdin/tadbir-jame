import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEV_FIXTURE_ORGANIZATIONS,
  DEV_FIXTURE_WORKSPACES,
  REGISTERED_MODULES_CATALOG,
} from '../api/devFixtureAdapter';
import {
  buildModuleLauncherModel,
  buildModuleRailModel,
  CRM_VERIFIED_ROUTES,
  MAX_RAIL_PINNED_MODULES,
  MODULE_SHELL_CATALOG,
  recordValidModuleRoute,
  resolveActiveModuleShell,
  resolveModularBreadcrumbs,
  resolveSafeModuleEntryPath,
  SHARED_PLATFORM_SERVICES,
  togglePinnedModuleKey,
} from './moduleShellRegistry';
import {
  resolveContextualBreadcrumbs,
  resolveTargetPathAfterWorkspaceSwitch,
} from './navigationRegistry';

const wsPersonal = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-personal-main')!;
const wsAvaSales = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-ava-sales')!;
const wsAvaOps = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-ava-ops')!;
const wsRahavard = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-rahavard-core')!;

test('unified modular scope: ALL 30 registered modules have shell descriptors and pilotMigrated enabled; shared services are modeled', () => {
  assert.equal(REGISTERED_MODULES_CATALOG.length, 30);
  const migratedKeys = Object.values(MODULE_SHELL_CATALOG)
    .filter((d) => d.pilotMigrated)
    .map((d) => d.moduleKey);
  assert.equal(migratedKeys.length, REGISTERED_MODULES_CATALOG.length);

  for (const mod of REGISTERED_MODULES_CATALOG) {
    assert.ok(MODULE_SHELL_CATALOG[mod.key], `missing descriptor for ${mod.key}`);
    assert.equal(MODULE_SHELL_CATALOG[mod.key].pilotMigrated, true);
  }
  assert.ok(SHARED_PLATFORM_SERVICES.every((s) => s.shellTier === 'shared_service'));
});

test('Level 3 CRM pilot shell activates ONLY on CRM routes when authorized & active, with zero unrelated modules', () => {
  const shell = resolveActiveModuleShell({
    pathname: '/crm/opportunities',
    activeWorkspace: wsAvaSales,
  });
  assert.ok(shell);
  assert.equal(shell.moduleKey, 'crm');
  assert.equal(shell.activeItemPath, '/crm/opportunities');
  assert.equal(shell.activeItemLabel, 'فرصت‌های فروش');

  const itemPaths = shell.groups.flatMap((g) => g.items.map((i) => i.to));
  assert.equal(itemPaths.length, CRM_VERIFIED_ROUTES.length);
  for (const p of itemPaths) {
    assert.ok(CRM_VERIFIED_ROUTES.includes(p), `unverified route in CRM sidebar: ${p}`);
    assert.ok(p === '/crm' || p.startsWith('/crm/'));
  }

  // Ensure clean Persian labels (P04 Section 11 explicitly allows 'تنظیمات CRM' for /crm/admin)
  const approvedEnglishAllowlist = new Set(['تنظیمات CRM']);
  const labels = [
    ...shell.groups.map((g) => g.label),
    ...shell.groups.flatMap((g) => g.items.map((i) => i.label)),
  ];
  for (const label of labels) {
    if (approvedEnglishAllowlist.has(label)) continue;
    assert.equal(/[A-Za-z]/.test(label), false, `unexpected English text in label: ${label}`);
  }
});

test('workspace-scoped CRM route /workspaces/:id/modules/crm activates CRM shell ONLY when :id matches activeWorkspace', () => {
  const matching = resolveActiveModuleShell({
    pathname: `/workspaces/${wsAvaSales.id}/modules/crm`,
    activeWorkspace: wsAvaSales,
  });
  assert.ok(matching);
  assert.equal(matching.moduleKey, 'crm');

  const invalidWs = resolveActiveModuleShell({
    pathname: '/workspaces/ws-invalid-999/modules/crm',
    activeWorkspace: wsAvaSales,
  });
  assert.equal(invalidWs, null);
});

test('all authorized modules (sales, catalog, inventory, projects, finance) activate their unified local shell while Dashboard/Platform/Org do not', () => {
  const salesShell = resolveActiveModuleShell({ pathname: '/sales/invoices', activeWorkspace: wsAvaSales });
  assert.ok(salesShell);
  assert.equal(salesShell.moduleKey, 'sales');

  const catalogShell = resolveActiveModuleShell({ pathname: '/products', activeWorkspace: wsAvaSales });
  assert.ok(catalogShell);
  assert.equal(catalogShell.moduleKey, 'catalog');

  const inventoryShell = resolveActiveModuleShell({ pathname: '/inventory', activeWorkspace: wsAvaSales });
  assert.ok(inventoryShell);
  assert.equal(inventoryShell.moduleKey, 'inventory');

  const projectsShell = resolveActiveModuleShell({ pathname: '/projects', activeWorkspace: wsAvaSales });
  assert.ok(projectsShell);
  assert.equal(projectsShell.moduleKey, 'projects');

  const financeShell = resolveActiveModuleShell({ pathname: '/finance', activeWorkspace: wsAvaSales });
  assert.ok(financeShell);
  assert.equal(financeShell.moduleKey, 'finance');

  assert.equal(
    resolveActiveModuleShell({ pathname: '/dashboard', activeWorkspace: wsAvaSales }),
    null
  );
  assert.equal(
    resolveActiveModuleShell({ pathname: '/platform', activeWorkspace: wsAvaSales }),
    null
  );
  assert.equal(
    resolveActiveModuleShell({ pathname: '/organizations/org-ava-pars', activeWorkspace: wsAvaSales }),
    null
  );
});

test('restricted, inactive, or unentitled CRM NEVER activates CRM local sidebar', () => {
  // Restricted operational member (ws-ava-ops lacks crm activation & crm.view permission)
  assert.equal(
    resolveActiveModuleShell({ pathname: '/crm', activeWorkspace: wsAvaOps }),
    null
  );
  assert.equal(
    resolveActiveModuleShell({ pathname: '/crm/customers', activeWorkspace: wsAvaOps }),
    null
  );

  // Over-quota Free org workspace where CRM is not entitled
  assert.equal(
    resolveActiveModuleShell({ pathname: '/crm', activeWorkspace: wsRahavard }),
    null
  );

  // Deactivated CRM in a workspace that has entitlement & permission
  const wsCrmInactive = {
    ...wsPersonal,
    activatedModuleKeys: wsPersonal.activatedModuleKeys.filter((k) => k !== 'crm'),
  };
  assert.equal(
    resolveActiveModuleShell({ pathname: '/crm', activeWorkspace: wsCrmInactive }),
    null
  );
});

test('Level 2 Module Rail exists ONLY in Workspace environment, caps pinned modules, and highlights transient active module', () => {
  // Never shown in Platform or Organization operational environments (preserve 3-environment architecture)
  assert.equal(
    buildModuleRailModel({
      pathname: '/platform',
      activeWorkspace: wsAvaSales,
      pinnedModuleKeys: null,
    }),
    null
  );
  assert.equal(
    buildModuleRailModel({
      pathname: '/organizations/org-ava-pars',
      activeWorkspace: wsAvaSales,
      pinnedModuleKeys: null,
    }),
    null
  );

  // In full 30-module workspace, default rail shows focused 6 modules (sales, catalog, inventory, finance, crm, projects)
  const defaultRail = buildModuleRailModel({
    pathname: '/crm',
    activeWorkspace: wsAvaSales,
    pinnedModuleKeys: null,
  });
  assert.ok(defaultRail);
  assert.ok(defaultRail.pinnedModules.length <= MAX_RAIL_PINNED_MODULES);
  assert.equal(defaultRail.pinnedModules.length, 6);
  assert.equal(defaultRail.pinnedModules.find((m) => m.moduleKey === 'crm')?.isActive, true);
  assert.ok(defaultRail.pinnedModules.some((m) => m.moduleKey === 'sales'));
  assert.ok(defaultRail.pinnedModules.some((m) => m.moduleKey === 'catalog'));
  assert.ok(defaultRail.pinnedModules.some((m) => m.moduleKey === 'inventory'));

  // When visiting an unpinned authorized module (e.g. meetings), it appears in transientActiveModule
  const transientRail = buildModuleRailModel({
    pathname: '/meetings',
    activeWorkspace: wsAvaSales,
    pinnedModuleKeys: ['crm', 'projects'],
  });
  assert.ok(transientRail);
  assert.equal(transientRail.pinnedModules.length, 2);
  assert.equal(transientRail.transientActiveModule?.moduleKey, 'meetings');
  assert.equal(transientRail.transientActiveModule?.isActive, true);

  // Restricted workspace rail NEVER exposes unauthorized modules even if pinned in another workspace
  const restrictedRail = buildModuleRailModel({
    pathname: '/projects',
    activeWorkspace: wsAvaOps,
    pinnedModuleKeys: ['crm', 'finance', 'projects', 'tasks'],
  });
  assert.ok(restrictedRail);
  const restrictedKeys = restrictedRail.pinnedModules.map((m) => m.moduleKey);
  assert.deepEqual(restrictedKeys, ['projects', 'tasks']);
  assert.equal(restrictedKeys.includes('crm'), false);
  assert.equal(restrictedKeys.includes('finance'), false);
});

test('All Modules Launcher distinguishes active, inactive_entitled, locked_by_plan, and permission_denied without leaking unauthorized links', () => {
  // Personal Free workspace: has active, inactive_entitled (calendar/goals/habits), and locked_by_plan (finance/hrm/etc.)
  const availableLauncher = buildModuleLauncherModel({
    pathname: '/dashboard',
    query: '',
    filterMode: 'available',
    activeWorkspace: wsPersonal,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    pinnedModuleKeys: null,
  });
  assert.ok(availableLauncher.counts.active > 0);
  assert.ok(availableLauncher.counts.inactiveEntitled > 0);
  assert.ok(availableLauncher.counts.lockedByPlan > 0);

  const visibleInAvailable = availableLauncher.groups.flatMap((g) => g.items);
  assert.ok(
    visibleInAvailable.every((i) => i.lifecycle === 'active' || i.lifecycle === 'inactive_entitled')
  );
  assert.equal(
    visibleInAvailable.some((i) => i.moduleKey === 'finance'),
    false
  );

  // Unavailable tab shows plan-locked modules as non-openable, non-pinnable
  const unavailableLauncher = buildModuleLauncherModel({
    pathname: '/dashboard',
    query: 'مالی',
    filterMode: 'unavailable',
    activeWorkspace: wsPersonal,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    pinnedModuleKeys: null,
  });
  const financeEntry = unavailableLauncher.groups
    .flatMap((g) => g.items)
    .find((i) => i.moduleKey === 'finance');
  assert.ok(financeEntry);
  assert.equal(financeEntry.lifecycle, 'locked_by_plan');
  assert.equal(financeEntry.canOpen, false);
  assert.equal(financeEntry.canPin, false);
  assert.equal(financeEntry.targetPath, null);

  // Restricted operational member (ws-ava-ops): CRM is permission_denied, never openable or pinnable
  const opsAvailable = buildModuleLauncherModel({
    pathname: '/dashboard',
    query: '',
    filterMode: 'available',
    activeWorkspace: wsAvaOps,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    pinnedModuleKeys: null,
  });
  const opsKeys = opsAvailable.groups.flatMap((g) => g.items.map((i) => i.moduleKey));
  assert.equal(opsKeys.includes('crm'), false);

  const opsUnavailable = buildModuleLauncherModel({
    pathname: '/dashboard',
    query: 'CRM',
    filterMode: 'unavailable',
    activeWorkspace: wsAvaOps,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    pinnedModuleKeys: null,
  });
  const crmDenied = opsUnavailable.groups
    .flatMap((g) => g.items)
    .find((i) => i.moduleKey === 'crm');
  assert.ok(crmDenied);
  assert.equal(crmDenied.lifecycle, 'permission_denied');
  assert.equal(crmDenied.canOpen, false);
  assert.equal(crmDenied.targetPath, null);
  assert.equal(crmDenied.actionPath, undefined);
});

test('pinning and unpinning enforces authorization and rail cap', () => {
  // Cannot pin unauthorized module in ws-ava-ops
  const deniedPin = togglePinnedModuleKey({
    moduleKey: 'crm',
    currentPinnedKeys: ['projects'],
    activeWorkspace: wsAvaOps,
  });
  assert.equal(deniedPin.changed, false);

  // Can unpin and pin authorized module in ws-ava-sales
  const unpin = togglePinnedModuleKey({
    moduleKey: 'crm',
    currentPinnedKeys: ['crm', 'projects'],
    activeWorkspace: wsAvaSales,
  });
  assert.equal(unpin.changed, true);
  assert.deepEqual(unpin.nextPinnedKeys, ['projects']);

  // Enforces MAX_RAIL_PINNED_MODULES cap (7)
  const fullPins = ['sales', 'catalog', 'inventory', 'crm', 'projects', 'tasks', 'finance'];
  const overCap = togglePinnedModuleKey({
    moduleKey: 'hrm',
    currentPinnedKeys: fullPins,
    activeWorkspace: wsAvaSales,
  });
  assert.equal(overCap.changed, false);
});

test('last-visited module route memory restores valid route per workspace and NEVER restores unauthorized/invalid routes', () => {
  // Record valid CRM sub-route in ws-ava-sales
  const map1 = recordValidModuleRoute({
    pathname: '/crm/proposals',
    workspace: wsAvaSales,
    currentMap: {},
  });
  assert.equal(
    resolveSafeModuleEntryPath({
      moduleKey: 'crm',
      workspace: wsAvaSales,
      lastVisitedMap: map1,
    }),
    '/crm/proposals'
  );

  // Same memory map in ws-personal-main has separate key -> falls back cleanly to /crm
  assert.equal(
    resolveSafeModuleEntryPath({
      moduleKey: 'crm',
      workspace: wsPersonal,
      lastVisitedMap: map1,
    }),
    '/crm'
  );

  // Even if tampered with a stored CRM route for ws-ava-ops, revalidation blocks it completely
  const tamperedMap = {
    [`${wsAvaOps.id}:crm`]: '/crm/admin',
    [`${wsAvaSales.id}:crm`]: '/crm/non-existent-fake-route',
  };
  assert.equal(
    resolveSafeModuleEntryPath({
      moduleKey: 'crm',
      workspace: wsAvaOps,
      lastVisitedMap: tamperedMap,
    }),
    null
  );
  // Invalid/stale route for authorized workspace safely falls back to /crm root
  assert.equal(
    resolveSafeModuleEntryPath({
      moduleKey: 'crm',
      workspace: wsAvaSales,
      lastVisitedMap: tamperedMap,
    }),
    '/crm'
  );
});

test('switching workspaces while inside CRM safely preserves CRM when authorized or redirects when unavailable', () => {
  const toPersonal = resolveTargetPathAfterWorkspaceSwitch({
    currentPathname: '/crm/opportunities',
    targetWorkspace: wsPersonal,
  });
  assert.equal(toPersonal.targetPath, '/crm/opportunities');

  const toRestricted = resolveTargetPathAfterWorkspaceSwitch({
    currentPathname: '/crm/opportunities',
    targetWorkspace: wsAvaOps,
  });
  assert.equal(toRestricted.targetPath, `/workspaces/${wsAvaOps.id}`);
  assert.ok(toRestricted.fallbackNotice);
});

test('cross-module links inside CRM are strictly permission/activation gated and breadcrumbs show Workspace > Module > Page', () => {
  const salesShell = resolveActiveModuleShell({
    pathname: '/crm/proposals',
    activeWorkspace: wsAvaSales,
  })!;
  // ws-ava-sales has finance, tasks, and campaigns active
  assert.ok(salesShell.crossModuleLinks.some((l) => l.moduleKey === 'finance'));
  assert.ok(salesShell.crossModuleLinks.some((l) => l.moduleKey === 'tasks'));

  const personalShell = resolveActiveModuleShell({
    pathname: '/crm/proposals',
    activeWorkspace: wsPersonal,
  })!;
  // ws-personal-main does NOT have finance -> must NOT show finance cross-link!
  assert.equal(
    personalShell.crossModuleLinks.some((l) => l.moduleKey === 'finance'),
    false
  );
  assert.ok(personalShell.crossModuleLinks.some((l) => l.moduleKey === 'tasks'));

  const fallback = resolveContextualBreadcrumbs({
    pathname: '/crm/proposals',
    activeWorkspace: wsAvaSales,
  });
  const crumbs = resolveModularBreadcrumbs({
    pathname: '/crm/proposals',
    activeWorkspace: wsAvaSales,
    activeModuleShell: salesShell,
    fallbackBreadcrumbs: fallback,
  });
  assert.deepEqual(crumbs, [
    { label: wsAvaSales.name, to: '/dashboard' },
    { label: 'ارتباط با مشتریان', to: '/crm' },
    { label: 'پیشنهادهای فروش' },
  ]);

  // Blocked deep-link inside restricted ws-ava-ops anchors to workspace without leaking /crm/admin title
  const blockedCrumbs = resolveModularBreadcrumbs({
    pathname: '/crm/admin',
    activeWorkspace: wsAvaOps,
    activeModuleShell: null,
    fallbackBreadcrumbs: resolveContextualBreadcrumbs({
      pathname: '/crm/admin',
      activeWorkspace: wsAvaOps,
    }),
  });
  assert.deepEqual(blockedCrumbs, [
    { label: wsAvaOps.name, to: '/dashboard' },
    { label: 'ارتباط با مشتریان' },
  ]);
});

test('P03B/P04 rail terminology: منابع انسانی is never abbreviated and CRM rail uses ارتباط با مشتریان', () => {
  assert.equal(MODULE_SHELL_CATALOG.hrm.shortLabelFa, 'منابع انسانی');
  assert.notEqual(MODULE_SHELL_CATALOG.hrm.shortLabelFa, 'منابع');
  assert.equal(MODULE_SHELL_CATALOG.crm.shortLabelFa, 'ارتباط با مشتریان');
  assert.equal(MODULE_SHELL_CATALOG.dam.shortLabelFa, 'دارایی دیجیتال');
  assert.equal(MODULE_SHELL_CATALOG['operational-records'].shortLabelFa, 'سوابق عملیاتی');
  assert.equal(MODULE_SHELL_CATALOG.notes.shortLabelFa, 'یادداشت‌ها');
  assert.equal(MODULE_SHELL_CATALOG.surveys.shortLabelFa, 'نظرسنجی‌ها');

  // Every module rail shortLabelFa must be pure Persian with no English acronyms
  for (const desc of Object.values(MODULE_SHELL_CATALOG)) {
    assert.equal(
      /[A-Za-z]/.test(desc.shortLabelFa),
      false,
      `Unexpected English text in rail shortLabelFa for ${desc.moduleKey}: ${desc.shortLabelFa}`
    );
  }
});

test('P03B 1:1 CRM label parity across ModuleLocalSidebar, Contextual Navigation/Search, Breadcrumbs, and CrmModulePage', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { buildContextualNavigation, searchContextualDestinations } = await import(
    './navigationRegistry'
  );
  const { DEV_FIXTURE_USER } = await import('../api/devFixtureAdapter');

  const navModel = buildContextualNavigation({
    pathname: '/crm',
    user: DEV_FIXTURE_USER,
    activeWorkspace: wsAvaSales,
    activeOrganizationId: wsAvaSales.ownerId,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
  });

  const crmNavItems = navModel.sections
    .flatMap((s) => s.groups)
    .filter((g) => g.moduleKey === 'crm')
    .flatMap((g) => g.items);

  const crmPageSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/modules/crm/pages/CrmModulePage.tsx'),
    'utf8'
  );

  for (const route of CRM_VERIFIED_ROUTES) {
    const shell = resolveActiveModuleShell({
      pathname: route,
      activeWorkspace: wsAvaSales,
    });
    assert.ok(shell, `Expected CRM shell for ${route}`);

    const registryItem = crmNavItems.find((i) => i.to === route);
    assert.ok(registryItem, `Expected CRM registry item for ${route}`);

    const crumbs = resolveContextualBreadcrumbs({
      pathname: route,
      activeWorkspace: wsAvaSales,
    });
    const leafCrumb = crumbs[crumbs.length - 1]?.label;

    assert.equal(
      shell.activeItemLabel,
      registryItem.label,
      `Sidebar vs Registry label mismatch on ${route}`
    );
    assert.equal(
      leafCrumb,
      shell.activeItemLabel,
      `Breadcrumb vs Sidebar label mismatch on ${route}`
    );
    assert.ok(
      crmPageSource.includes(`title: '${shell.activeItemLabel}'`),
      `CrmModulePage SECTION_META missing exact canonical H1 title '${shell.activeItemLabel}' for ${route}`
    );
  }

  // Verify customer, invoice, and pending approval discoverability via Global Search in ws-ava-sales
  const customerHits = searchContextualDestinations({
    query: 'مشتری',
    model: navModel,
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: wsAvaSales,
  });
  assert.ok(
    customerHits.currentEnv.some((i) => i.to === '/crm/customers'),
    'Global search for مشتری must find /crm/customers'
  );

  const invoiceHits = searchContextualDestinations({
    query: 'فاکتور',
    model: navModel,
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: wsAvaSales,
  });
  assert.ok(
    invoiceHits.currentEnv.some((i) => i.to === '/finance/receivables'),
    'Global search for فاکتور must find /finance/receivables'
  );

  const approvalHits = searchContextualDestinations({
    query: 'تأیید',
    model: navModel,
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: wsAvaSales,
  });
  assert.ok(
    approvalHits.currentEnv.some((i) => i.to === '/workflows') ||
      approvalHits.crossEnv.some((i) => i.to === '/inbox'),
    'Global search for تأیید must find /workflows or /inbox'
  );
});
