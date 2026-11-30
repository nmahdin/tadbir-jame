import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEV_FIXTURE_ORGANIZATIONS,
  DEV_FIXTURE_USER,
  DEV_FIXTURE_WORKSPACES,
  REGISTERED_MODULES_CATALOG,
} from '../api/devFixtureAdapter';
import {
  buildContextualNavigation,
  isCommerceSuiteEnabledForWorkspace,
  isModuleAvailableInWorkspace,
  normalizeSearchText,
  resolveContextualBreadcrumbs,
  resolveOperationalEnvironment,
  resolveTargetPathAfterWorkspaceSwitch,
  resolveValidPinnedDestinations,
  resolveWorkspaceById,
  searchContextualDestinations,
} from './navigationRegistry';

const personalWs = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-personal-main')!;
const salesWs = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-ava-sales')!;
const opsWs = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-ava-ops')!;
const overQuotaWs = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-rahavard-core')!;

test('resolveOperationalEnvironment separates all three operational shells cleanly', () => {
  assert.equal(resolveOperationalEnvironment('/'), 'workspace');
  assert.equal(resolveOperationalEnvironment('/projects'), 'workspace');
  assert.equal(resolveOperationalEnvironment('/workspaces/ws-personal-main'), 'workspace');
  assert.equal(resolveOperationalEnvironment('/personal'), 'workspace');
  assert.equal(resolveOperationalEnvironment('/organizations'), 'organization');
  assert.equal(resolveOperationalEnvironment('/organizations/org-ava-pars/members'), 'organization');
  assert.equal(resolveOperationalEnvironment('/invitations/tok-123'), 'organization');
  assert.equal(resolveOperationalEnvironment('/platform'), 'platform');
  assert.equal(resolveOperationalEnvironment('/platform/integrity'), 'platform');
});

test('Personal workspace excludes platform admin, org admin, commerce ERP, inactive and locked modules', () => {
  const model = buildContextualNavigation({
    pathname: '/',
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: personalWs,
    activeOrganizationId: 'org-ava-pars',
    registeredModules: REGISTERED_MODULES_CATALOG,
  });

  assert.equal(model.environment, 'workspace');
  assert.equal(model.commerceEnabledInWorkspace, false);

  const allPaths = model.groups.flatMap((g) => g.items.map((i) => i.to));
  // Active personal modules are included
  assert.ok(allPaths.includes('/projects'));
  assert.ok(allPaths.includes('/tasks'));
  assert.ok(allPaths.includes('/notes'));
  assert.ok(allPaths.includes('/crm'));
  assert.ok(allPaths.includes('/billing'));
  // Inactive entitled modules (calendar, goals, habits) are hidden until activated
  assert.ok(!allPaths.includes('/calendar'));
  assert.ok(!allPaths.includes('/goals'));
  assert.ok(!allPaths.includes('/habits'));
  // Locked modules (finance, hrm, workflows, meetings, dam, content, procurement) are hidden
  assert.ok(!allPaths.includes('/finance'));
  assert.ok(!allPaths.includes('/hrm'));
  assert.ok(!allPaths.includes('/workflows'));
  assert.ok(!allPaths.includes('/meetings'));
  assert.ok(!allPaths.includes('/dam'));
  assert.ok(!allPaths.includes('/content'));
  assert.ok(!allPaths.includes('/procurement'));
  // Commerce ERP, Org Management, and Platform Admin are strictly excluded
  assert.ok(!allPaths.includes('/sales/invoices/new'));
  assert.ok(!allPaths.includes('/store-overview'));
  assert.ok(!allPaths.includes('/organizations'));
  assert.ok(!allPaths.includes('/platform'));
  // Quick actions never leak sales invoice in personal workspace
  assert.ok(!model.quickActions.some((qa) => qa.to === '/sales/invoices/new'));
  // Discoverability counts remain accurate across all 30 registered modules
  assert.equal(model.inactiveEntitledCount, 3);
  assert.equal(model.lockedByPlanCount, 15);
});

test('Restricted workspace (ws-ava-ops) shows only permitted active modules and hides module management CTA', () => {
  const model = buildContextualNavigation({
    pathname: '/projects',
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: opsWs,
    activeOrganizationId: 'org-ava-pars',
    registeredModules: REGISTERED_MODULES_CATALOG,
  });

  assert.equal(model.canManageWorkspaceModules, false);
  assert.equal(model.commerceEnabledInWorkspace, false);
  assert.notEqual(model.primaryCta.label, 'مدیریت ماژول‌های فضا');

  const allPaths = model.groups.flatMap((g) => g.items.map((i) => i.to));
  assert.ok(allPaths.includes('/projects'));
  assert.ok(allPaths.includes('/tasks'));
  assert.ok(allPaths.includes('/workflows'));
  assert.ok(allPaths.includes('/operational-records'));
  // Entitled-but-inactive & unpermitted modules must NOT appear
  assert.ok(!allPaths.includes('/crm'));
  assert.ok(!allPaths.includes('/finance'));
  assert.ok(!allPaths.includes('/notes'));
  assert.ok(!allPaths.includes('/sales/invoices/new'));
  assert.ok(!allPaths.includes('/platform'));
  assert.ok(!model.quickActions.some((qa) => qa.to === '/sales/invoices/new'));
});

test('Full organization workspace (ws-ava-sales) enables entitled active modules & commerce without platform/org leakage', () => {
  const model = buildContextualNavigation({
    pathname: '/',
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: salesWs,
    activeOrganizationId: 'org-ava-pars',
    registeredModules: REGISTERED_MODULES_CATALOG,
  });

  assert.equal(model.commerceEnabledInWorkspace, true);
  assert.equal(isCommerceSuiteEnabledForWorkspace({ workspace: salesWs }), true);

  const allPaths = model.groups.flatMap((g) => g.items.map((i) => i.to));
  assert.ok(allPaths.includes('/crm'));
  assert.ok(allPaths.includes('/hrm'));
  assert.ok(allPaths.includes('/finance'));
  assert.ok(allPaths.includes('/procurement'));
  assert.ok(allPaths.includes('/sales/invoices/new'));
  assert.ok(allPaths.includes('/products'));
  assert.ok(allPaths.includes('/inventory'));
  assert.ok(allPaths.includes('/purchasing/orders'));
  assert.ok(allPaths.includes('/parties'));
  // Still never leaks platform admin or org member management into workspace sidebar
  assert.ok(!allPaths.includes('/platform'));
  assert.ok(!allPaths.includes('/organizations/org-ava-pars/members'));
  assert.ok(model.quickActions.some((qa) => qa.to === '/sales/invoices/new'));
});

test('Over-quota workspace (ws-rahavard-core) suppresses creation quick actions and guides to quota/plan resolution', () => {
  const model = buildContextualNavigation({
    pathname: '/',
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: overQuotaWs,
    activeOrganizationId: 'org-rahavard',
    registeredModules: REGISTERED_MODULES_CATALOG,
  });

  assert.equal(model.primaryCta.to, '/organizations/org-rahavard/billing/plans');
  assert.ok(!model.quickActions.some((qa) => qa.to === '/sales/invoices/new'));
  assert.ok(!model.quickActions.some((qa) => qa.to === '/tasks'));
});

test('Organization Management environment isolates org governance and hides workspace modules & platform admin', () => {
  const model = buildContextualNavigation({
    pathname: '/organizations/org-ava-pars',
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: personalWs,
    activeOrganizationId: 'org-ava-pars',
    registeredModules: REGISTERED_MODULES_CATALOG,
  });

  assert.equal(model.environment, 'organization');
  assert.equal(model.activeOrganization?.id, 'org-ava-pars');

  const allPaths = model.groups.flatMap((g) => g.items.map((i) => i.to));
  assert.ok(allPaths.includes('/organizations'));
  assert.ok(allPaths.includes('/organizations/org-ava-pars'));
  assert.ok(allPaths.includes('/organizations/org-ava-pars/members'));
  assert.ok(allPaths.includes('/organizations/org-ava-pars/invitations'));
  assert.ok(allPaths.includes('/organizations/org-ava-pars/roles'));
  assert.ok(allPaths.includes('/organizations/org-ava-pars/billing'));
  assert.ok(allPaths.includes('/organizations/org-ava-pars/settings'));
  // Workspace modules & platform admin excluded
  assert.ok(!allPaths.includes('/crm'));
  assert.ok(!allPaths.includes('/hrm'));
  assert.ok(!allPaths.includes('/sales/invoices/new'));
  assert.ok(!allPaths.includes('/platform'));
  assert.ok(!model.quickActions.some((qa) => qa.to === '/sales/invoices/new'));
});

test('Organization Management respects per-organization permissions (org-rahavard lacks settings.manage)', () => {
  const model = buildContextualNavigation({
    pathname: '/organizations/org-rahavard',
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: personalWs,
    activeOrganizationId: 'org-rahavard',
    registeredModules: REGISTERED_MODULES_CATALOG,
  });

  const allPaths = model.groups.flatMap((g) => g.items.map((i) => i.to));
  assert.ok(allPaths.includes('/organizations/org-rahavard/members'));
  assert.ok(!allPaths.includes('/organizations/org-rahavard/settings'));
});

test('Platform Management environment renders only permitted platform destinations and zero workspace clutter', () => {
  const model = buildContextualNavigation({
    pathname: '/platform',
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: personalWs,
    activeOrganizationId: 'org-ava-pars',
    registeredModules: REGISTERED_MODULES_CATALOG,
  });

  assert.equal(model.environment, 'platform');
  const allPaths = model.groups.flatMap((g) => g.items.map((i) => i.to));
  assert.ok(allPaths.includes('/platform'));
  assert.ok(allPaths.includes('/platform/users'));
  assert.ok(allPaths.includes('/platform/integrity'));
  assert.ok(!allPaths.includes('/crm'));
  assert.ok(!allPaths.includes('/projects'));
  assert.ok(!allPaths.includes('/sales/invoices/new'));
  assert.ok(!model.quickActions.some((qa) => qa.to === '/sales/invoices/new'));
});

test('Global search hides platform destinations for users without platform permissions and normalizes Persian/English synonyms', () => {
  const nonAdminUser = { ...DEV_FIXTURE_USER, platformPermissions: [] };
  const model = buildContextualNavigation({
    pathname: '/',
    user: nonAdminUser,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: personalWs,
    activeOrganizationId: 'org-ava-pars',
    registeredModules: REGISTERED_MODULES_CATALOG,
  });

  const platformSearch = searchContextualDestinations({
    query: 'پلتفرم',
    model,
    user: nonAdminUser,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: personalWs,
  });
  assert.equal(platformSearch.crossEnv.length, 0);
  assert.ok(!platformSearch.currentEnv.some((item) => item.to.startsWith('/platform')));

  // English acronym synonym 'CRM' still matches Persian navigation label 'ارتباط با مشتریان'
  const crmSearch = searchContextualDestinations({
    query: 'CRM',
    model,
    user: nonAdminUser,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: personalWs,
  });
  assert.ok(crmSearch.currentEnv.some((item) => item.to === '/crm'));

  // Arabic ي / ك normalization works
  assert.equal(normalizeSearchText('فروش و مشتريان كليدي'), 'فروش و مشتریان کلیدی');
});

test('Pinned shortcuts filter contextually without discarding pins belonging to other environments', () => {
  const storedPins = ['/workspaces', '/platform/users', '/organizations/org-ava-pars/members', '/crm'];

  const wsModel = buildContextualNavigation({
    pathname: '/',
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: personalWs,
    activeOrganizationId: 'org-ava-pars',
  });
  const wsPins = resolveValidPinnedDestinations(storedPins, wsModel.groups);
  assert.deepEqual(
    wsPins.visible.map((p) => p.to),
    ['/workspaces', '/crm']
  );
  assert.equal(wsPins.hiddenCount, 2);

  const platModel = buildContextualNavigation({
    pathname: '/platform',
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: personalWs,
    activeOrganizationId: 'org-ava-pars',
  });
  const platPins = resolveValidPinnedDestinations(storedPins, platModel.groups);
  assert.deepEqual(
    platPins.visible.map((p) => p.to),
    ['/platform/users']
  );
  assert.equal(platPins.hiddenCount, 3);
});

test('Invalid workspace identifier never falls back silently to workspaces[0]', () => {
  assert.equal(resolveWorkspaceById(DEV_FIXTURE_WORKSPACES, 'invalid-ws-999'), null);
  assert.equal(resolveWorkspaceById(DEV_FIXTURE_WORKSPACES, undefined), null);
  assert.equal(resolveWorkspaceById(DEV_FIXTURE_WORKSPACES, 'ws-ava-ops')?.id, 'ws-ava-ops');

  const crumbs = resolveContextualBreadcrumbs({
    pathname: '/workspaces/invalid-ws-999',
    workspaces: DEV_FIXTURE_WORKSPACES,
    activeWorkspace: personalWs,
  });
  assert.equal(crumbs[crumbs.length - 1]?.label, 'فضای کاری یافت نشد');
});

test('Workspace switching redirects safely when target workspace lacks the current module', () => {
  const fromFinanceToPersonal = resolveTargetPathAfterWorkspaceSwitch({
    currentPathname: '/finance/accounting',
    targetWorkspace: personalWs,
  });
  assert.equal(fromFinanceToPersonal.targetPath, '/workspaces/ws-personal-main');
  assert.ok(fromFinanceToPersonal.fallbackNotice);

  const fromProjectsToOps = resolveTargetPathAfterWorkspaceSwitch({
    currentPathname: '/projects',
    targetWorkspace: opsWs,
  });
  assert.equal(fromProjectsToOps.targetPath, '/projects');
  assert.equal(fromProjectsToOps.fallbackNotice, undefined);

  const fromPlatformToSales = resolveTargetPathAfterWorkspaceSwitch({
    currentPathname: '/platform/users',
    targetWorkspace: salesWs,
  });
  assert.equal(fromPlatformToSales.targetPath, '/dashboard');

  const fromDashboardToOps = resolveTargetPathAfterWorkspaceSwitch({
    currentPathname: '/dashboard',
    targetWorkspace: opsWs,
  });
  assert.equal(fromDashboardToOps.targetPath, '/dashboard');
  assert.equal(fromDashboardToOps.fallbackNotice, undefined);
});

test('Phase 02 exposes /dashboard as primary daily-work destination while preserving /', () => {
  assert.equal(resolveOperationalEnvironment('/dashboard'), 'workspace');
  const model = buildContextualNavigation({
    pathname: '/dashboard',
    user: DEV_FIXTURE_USER,
    workspaces: DEV_FIXTURE_WORKSPACES,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    activeWorkspace: personalWs,
    activeOrganizationId: 'org-ava-pars',
    registeredModules: REGISTERED_MODULES_CATALOG,
  });
  const homeSection = model.sections.find((s) => s.id === 'ws_home');
  assert.ok(homeSection);
  assert.equal(homeSection.groups[0]?.defaultPath, '/dashboard');
  assert.equal(homeSection.groups[1]?.defaultPath, '/');

  const dashCrumbs = resolveContextualBreadcrumbs({
    pathname: '/dashboard',
    activeWorkspace: personalWs,
  });
  assert.equal(dashCrumbs[dashCrumbs.length - 1]?.label, 'خانه فضای کاری');
});

test('Visible navigation labels contain zero noisy English parenthetical acronyms', () => {
  const models = [
    buildContextualNavigation({
      pathname: '/',
      user: DEV_FIXTURE_USER,
      workspaces: DEV_FIXTURE_WORKSPACES,
      organizations: DEV_FIXTURE_ORGANIZATIONS,
      activeWorkspace: salesWs,
      activeOrganizationId: 'org-ava-pars',
    }),
    buildContextualNavigation({
      pathname: '/organizations/org-ava-pars',
      user: DEV_FIXTURE_USER,
      workspaces: DEV_FIXTURE_WORKSPACES,
      organizations: DEV_FIXTURE_ORGANIZATIONS,
      activeWorkspace: salesWs,
      activeOrganizationId: 'org-ava-pars',
    }),
    buildContextualNavigation({
      pathname: '/platform',
      user: DEV_FIXTURE_USER,
      workspaces: DEV_FIXTURE_WORKSPACES,
      organizations: DEV_FIXTURE_ORGANIZATIONS,
      activeWorkspace: salesWs,
      activeOrganizationId: 'org-ava-pars',
    }),
  ];

  const forbiddenAcronymPattern = /\((PM|Calendar|Meetings|Goals|Habits|CRM|HRM|Workflows|Chat|Records|Finance|Notes|DAM|Content|Procurement|CORE-REQ|SYS-MSG|SUP|ATS|AR|AP|P2P)\)/;
  for (const m of models) {
    for (const g of m.groups) {
      assert.ok(!forbiddenAcronymPattern.test(g.label), `Group label has English acronym: ${g.label}`);
      for (const item of g.items) {
        assert.ok(!forbiddenAcronymPattern.test(item.label), `Item label has English acronym: ${item.label}`);
      }
    }
  }
});

test('isModuleAvailableInWorkspace requires entitlement, activation, and verified permission', () => {
  assert.equal(isModuleAvailableInWorkspace({ moduleKey: 'projects', workspace: personalWs }), true);
  assert.equal(isModuleAvailableInWorkspace({ moduleKey: 'calendar', workspace: personalWs }), false);
  assert.equal(isModuleAvailableInWorkspace({ moduleKey: 'finance', workspace: personalWs }), false);
  assert.equal(isModuleAvailableInWorkspace({ moduleKey: 'finance', workspace: salesWs }), true);
  assert.equal(isModuleAvailableInWorkspace({ moduleKey: 'crm', workspace: opsWs }), false);
});
