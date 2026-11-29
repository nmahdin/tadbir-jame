import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEV_FIXTURE_ACTION_INBOX,
  DEV_FIXTURE_ORGANIZATIONS,
  DEV_FIXTURE_PLANS,
  DEV_FIXTURE_SUBSCRIPTIONS,
  DEV_FIXTURE_SYSTEM_MESSAGES,
  DEV_FIXTURE_USER,
  DEV_FIXTURE_WORKSPACES,
  REGISTERED_MODULES_CATALOG,
} from '../api/devFixtureAdapter';
import type { Organization, Workspace } from '../types';
import {
  applyDevFixturePlanSimulation,
  buildOwnerFilterOptions,
  buildWorkspaceHomeModel,
  canAccessOwnerBilling,
  computeStrictOwnerUsage,
  filterAndSearchWorkspaces,
  filterOwnerOptions,
  resolveStrictOwnerSubscription,
  resolveStrictWorkspace,
  type WorkspaceHomeWorkSnapshot,
} from './workspaceHomeModel';

const personalWs = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-personal-main')!;
const salesWs = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-ava-sales')!;
const opsWs = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-ava-ops')!;
const overQuotaWs = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-rahavard-core')!;

const SAMPLE_SNAPSHOT: WorkspaceHomeWorkSnapshot = {
  projects: [
    { id: 'p-1', workspaceId: 'ws-personal-main', name: 'پروژه شخصی طراحی محصول', status: 'active' },
    { id: 'p-2', workspaceId: 'ws-ava-sales', name: 'توسعه کانال فروش B2B', status: 'active' },
    { id: 'p-3', workspaceId: 'ws-ava-ops', name: 'بهینه‌سازی انبار مرکزی', status: 'active' },
  ],
  tasks: [
    {
      id: 't-1',
      workspaceId: 'ws-personal-main',
      title: 'تکمیل چک‌لیست کارگاه محصول',
      status: 'in_progress',
      priority: 'high',
      dueDate: '2026-11-20',
      assigneeName: 'سارا رضایی',
    },
    {
      id: 't-2',
      workspaceId: 'ws-ava-sales',
      title: 'پیگیری پیشنهاد فروش شرکت آلفا',
      status: 'todo',
      priority: 'urgent',
      dueDate: '2026-11-25',
      assigneeName: 'سارا رضایی',
    },
    {
      id: 't-3',
      workspaceId: 'ws-ava-ops',
      title: 'بازبینی گزارش عملیات شیفت صبح',
      status: 'in_progress',
      priority: 'normal',
      dueDate: '2026-12-01',
      assigneeName: 'مهدی کریمی',
    },
  ],
  workflowTasks: [
    {
      id: 'wf-1',
      workspaceId: 'ws-ava-ops',
      title: 'تأیید درخواست خروج کالا از انبار',
      stepType: 'approval',
      status: 'pending',
      dueAt: '2026-11-29T10:00:00Z',
      createdAt: '2026-11-27T08:00:00Z',
    },
    {
      id: 'wf-2',
      workspaceId: 'ws-ava-sales',
      title: 'تأیید تخفیف قرارداد سازمانی',
      stepType: 'approval',
      status: 'pending',
      dueAt: '2026-11-30T10:00:00Z',
      createdAt: '2026-11-27T09:00:00Z',
    },
  ],
  calendarEntries: [
    {
      id: 'cal-1',
      workspaceId: 'ws-ava-sales',
      title: 'جلسه مرور فصل پاییز',
      startAt: '2026-11-30T09:00:00Z',
      status: 'confirmed',
    },
  ],
  meetings: [
    {
      id: 'mtg-1',
      workspaceId: 'ws-ava-sales',
      title: 'کمیته راهبری فروش',
      scheduledStartAt: '2026-11-30T14:00:00Z',
      status: 'scheduled',
    },
  ],
  operationalRecords: [
    {
      id: 'ops-1',
      workspaceId: 'ws-ava-ops',
      code: 'OPS-1404-019',
      title: 'گزارش مغایرت موجودی انبار ۲',
      status: 'open',
      priority: 'high',
    },
  ],
  recentActivities: [
    {
      id: 'act-1',
      workspaceId: 'ws-personal-main',
      module: 'campaigns',
      title: 'ثبت هدف جدید کمپین کارگاه',
      detail: 'هدف ثبت‌نام کارگاه به‌روزرسانی شد',
      createdAt: '۱۴۰۴/۰۹/۰۵',
    },
    {
      id: 'act-2',
      workspaceId: 'ws-ava-sales',
      module: 'crm',
      title: 'ثبت فرصت فروش سازمانی',
      detail: 'فرصت فروش برای شرکت آلفا ثبت شد',
      createdAt: '۱۴۰۴/۰۹/۰۵',
    },
    {
      id: 'act-3',
      workspaceId: 'ws-ava-ops',
      module: 'workflows',
      title: 'ارجاع فرم تحویل کالا',
      detail: 'مرحله تأیید انباردار فعال شد',
      createdAt: '۱۴۰۴/۰۹/۰۵',
    },
  ],
  campaignsCount: 2,
  activeCampaignsCount: 1,
};

/* ---- 1. Individual / Personal Free Workspace ---- */
test('Personal Free workspace builds calm individual dashboard with active campaigns and zero cross-org leakage', () => {
  const model = buildWorkspaceHomeModel({
    workspace: personalWs,
    user: DEV_FIXTURE_USER,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    plans: DEV_FIXTURE_PLANS,
    registeredModules: REGISTERED_MODULES_CATALOG,
    actionInbox: DEV_FIXTURE_ACTION_INBOX,
    systemMessages: DEV_FIXTURE_SYSTEM_MESSAGES,
    pinnedPaths: ['/notes'],
    isBackendConnected: false,
    workSnapshot: SAMPLE_SNAPSHOT,
    todayIso: '2026-11-28',
  });

  assert.equal(model.status, 'ready');
  assert.equal(model.profileMode, 'individual');
  assert.equal(model.primaryAction?.to, '/tasks');
  // Campaigns module is active and permitted in ws-personal-main
  assert.equal(
    model.optionalWidgets.find((w) => w.id === 'campaigns_summary')?.eligible,
    true
  );
  // Zero cross-workspace tasks or activities leak into personal dashboard
  assert.ok(!model.pendingItems.some((p) => p.title.includes('شرکت آلفا')));
  assert.ok(!model.pendingItems.some((p) => p.title.includes('انبار')));
  // Org billing inbox items (org-ava-pars, org-rahavard) do NOT leak into personal workspace
  assert.ok(!model.pendingItems.some((p) => p.to.includes('/organizations/')));
  assert.ok(model.recentActivity.every((a) => a.title !== 'ثبت فرصت فروش سازمانی'));
  // Dev fixture notice is truthful when disconnected
  assert.ok(model.alerts.some((a) => a.kind === 'dev_fixture_notice'));
});

/* ---- 2. Small Organizational Workspace (Restricted User) ---- */
test('Small restricted organizational workspace (ws-ava-ops) hides campaigns, hides module manage CTA, and shows only active permitted work', () => {
  const model = buildWorkspaceHomeModel({
    workspace: opsWs,
    user: DEV_FIXTURE_USER,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    plans: DEV_FIXTURE_PLANS,
    registeredModules: REGISTERED_MODULES_CATALOG,
    actionInbox: DEV_FIXTURE_ACTION_INBOX,
    systemMessages: DEV_FIXTURE_SYSTEM_MESSAGES,
    pinnedPaths: [],
    isBackendConnected: false,
    workSnapshot: SAMPLE_SNAPSHOT,
    todayIso: '2026-11-28',
  });

  assert.equal(model.status, 'ready');
  assert.equal(model.profileMode, 'team');
  assert.equal(model.canManageModules, false);
  // Campaigns is NOT active/permitted in ws-ava-ops
  assert.equal(
    model.optionalWidgets.find((w) => w.id === 'campaigns_summary')?.eligible,
    false
  );
  // Quick access includes ONLY permitted active modules (projects, tasks, workflows, operational_records)
  const qaKeys = model.quickAccess.map((q) => q.moduleKey);
  assert.ok(qaKeys.includes('projects'));
  assert.ok(qaKeys.includes('tasks'));
  assert.ok(qaKeys.includes('workflows'));
  assert.ok(qaKeys.includes('operational_records'));
  assert.ok(!qaKeys.includes('crm'));
  assert.ok(!qaKeys.includes('campaigns'));
  assert.ok(!qaKeys.includes('finance'));
  // Workflow approval & operational record scoped to ws-ava-ops appear
  assert.ok(model.pendingItems.some((p) => p.title.includes('خروج کالا')));
  assert.ok(model.pendingItems.some((p) => p.title.includes('مغایرت موجودی')));
});

/* ---- 3. Full Organizational Workspace ---- */
test('Full organizational workspace (ws-ava-sales) surfaces org work, active campaigns, and authorized modules cleanly', () => {
  const model = buildWorkspaceHomeModel({
    workspace: salesWs,
    user: DEV_FIXTURE_USER,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    plans: DEV_FIXTURE_PLANS,
    registeredModules: REGISTERED_MODULES_CATALOG,
    actionInbox: DEV_FIXTURE_ACTION_INBOX,
    systemMessages: DEV_FIXTURE_SYSTEM_MESSAGES,
    pinnedPaths: ['/crm'],
    isBackendConnected: false,
    workSnapshot: SAMPLE_SNAPSHOT,
    todayIso: '2026-11-28',
  });

  assert.equal(model.status, 'ready');
  assert.equal(model.profileMode, 'organization');
  assert.equal(model.canManageModules, true);
  assert.equal(
    model.optionalWidgets.find((w) => w.id === 'campaigns_summary')?.eligible,
    true
  );
  assert.equal(model.quickAccess[0]?.moduleKey, 'crm');
  assert.equal(model.quickAccess[0]?.isPinned, true);
  assert.ok(model.pendingItems.some((p) => p.title.includes('شرکت آلفا')));
  assert.ok(model.pendingItems.some((p) => p.title.includes('کمیته راهبری')));
});

/* ---- 4. Read-Only Over-Quota Workspace ---- */
test('Over-quota read-only workspace surfaces non-suppressible alert and directs billing-authorized user to plans', () => {
  const model = buildWorkspaceHomeModel({
    workspace: overQuotaWs,
    user: DEV_FIXTURE_USER,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    plans: DEV_FIXTURE_PLANS,
    registeredModules: REGISTERED_MODULES_CATALOG,
    actionInbox: DEV_FIXTURE_ACTION_INBOX,
    systemMessages: DEV_FIXTURE_SYSTEM_MESSAGES,
    pinnedPaths: [],
    isBackendConnected: false,
    workSnapshot: SAMPLE_SNAPSHOT,
    todayIso: '2026-11-28',
  });

  assert.equal(model.isReadOnlyOverQuota, true);
  assert.ok(
    model.alerts.some(
      (a) => a.kind === 'over_quota_read_only' && a.nonSuppressible
    )
  );
  assert.equal(model.primaryAction?.to, '/organizations/org-rahavard/billing/plans');
  assert.equal(
    model.optionalWidgets.find((w) => w.id === 'campaigns_summary')?.eligible,
    false
  );
});

/* ---- 5. Missing Subscription (No Fallback to subscriptions[0] or Hard-Coded Limits) ---- */
test('Missing subscription never falls back to subscriptions[0] or hard-coded plan quotas', () => {
  const sub = resolveStrictOwnerSubscription(
    DEV_FIXTURE_SUBSCRIPTIONS,
    'organization',
    'org-missing-999'
  );
  assert.equal(sub, null);

  const usage = computeStrictOwnerUsage({
    ownerType: 'organization',
    ownerId: 'org-missing-999',
    workspaces: DEV_FIXTURE_WORKSPACES,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    plans: DEV_FIXTURE_PLANS,
  });

  assert.equal(usage.subscriptionStatus, 'missing');
  assert.equal(usage.subscription, null);
  assert.equal(usage.limits, null);
  assert.equal(usage.canCreateWorkspace, false);
  assert.ok(usage.unavailableReasonFa);
});

/* ---- 6. Invalid Workspace Context (No Fallback to workspaces[0]) ---- */
test('Invalid workspace context returns invalid_workspace state and never falls back to workspaces[0]', () => {
  assert.equal(
    resolveStrictWorkspace(DEV_FIXTURE_WORKSPACES, 'non-existent-ws'),
    null
  );
  assert.equal(resolveStrictWorkspace(DEV_FIXTURE_WORKSPACES, ''), null);

  const model = buildWorkspaceHomeModel({
    workspace: null,
    user: DEV_FIXTURE_USER,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    plans: DEV_FIXTURE_PLANS,
    registeredModules: REGISTERED_MODULES_CATALOG,
    actionInbox: DEV_FIXTURE_ACTION_INBOX,
    systemMessages: DEV_FIXTURE_SYSTEM_MESSAGES,
    pinnedPaths: [],
    isBackendConnected: false,
    workSnapshot: SAMPLE_SNAPSHOT,
  });

  assert.equal(model.status, 'invalid_workspace');
  assert.equal(model.workspace, null);
  assert.equal(model.primaryAction?.to, '/');
});

/* ---- 7. Missing/Unknown Quota Data Never Fabricates Zero ---- */
test('Null activeProjectsCount and storageUsedMb remain null instead of fabricating zero', () => {
  const unknownQuotaWs: Workspace = {
    ...personalWs,
    id: 'ws-unknown-quota',
    activeProjectsCount: null,
    storageUsedMb: null,
  };

  const usage = computeStrictOwnerUsage({
    ownerType: 'personal',
    ownerId: DEV_FIXTURE_USER.id,
    workspaces: [unknownQuotaWs],
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    plans: DEV_FIXTURE_PLANS,
  });

  assert.equal(usage.subscriptionStatus, 'matched');
  assert.equal(usage.activeProjectsUsed, null);
  assert.equal(usage.storageUsedMb, null);
  assert.equal(usage.hasUnknownQuotaMetrics, true);

  const home = buildWorkspaceHomeModel({
    workspace: unknownQuotaWs,
    user: DEV_FIXTURE_USER,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    plans: DEV_FIXTURE_PLANS,
    registeredModules: REGISTERED_MODULES_CATALOG,
    actionInbox: [],
    systemMessages: [],
    pinnedPaths: [],
    isBackendConnected: true,
    workSnapshot: { ...SAMPLE_SNAPSHOT, projects: [] },
  });

  const projIndicator = home.indicators.find(
    (i) => i.id === 'ind-active-projects'
  );
  assert.equal(projIndicator?.value, null);
  assert.equal(projIndicator?.valueDisplay, 'نامشخص');
  // Connected backend mode hides dev fixture alert
  assert.ok(!home.alerts.some((a) => a.kind === 'dev_fixture_notice'));
});

/* ---- 8. Plan-Management Actions Without Billing Permission ---- */
test('User without organization.billing.view/manage receives explicit billing denial and no billing route leakage', () => {
  const noBillingOrg: Organization = {
    ...DEV_FIXTURE_ORGANIZATIONS[0],
    id: 'org-restricted-member',
    name: 'سازمان بدون مجوز مالی',
    myPermissions: ['organization.members.view'],
  };

  const access = canAccessOwnerBilling({
    ownerType: 'organization',
    ownerId: noBillingOrg.id,
    user: DEV_FIXTURE_USER,
    organizations: [noBillingOrg],
  });

  assert.equal(access.canViewBilling, false);
  assert.equal(access.canManageBilling, false);
  assert.equal(access.billingPath, null);
  assert.equal(access.plansPath, null);
  assert.ok(access.deniedReasonFa);

  const overQuotaRestrictedWs: Workspace = {
    ...overQuotaWs,
    id: 'ws-restricted-overquota',
    ownerId: noBillingOrg.id,
    ownerName: noBillingOrg.name,
  };

  const model = buildWorkspaceHomeModel({
    workspace: overQuotaRestrictedWs,
    user: DEV_FIXTURE_USER,
    organizations: [noBillingOrg],
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    plans: DEV_FIXTURE_PLANS,
    registeredModules: REGISTERED_MODULES_CATALOG,
    actionInbox: DEV_FIXTURE_ACTION_INBOX,
    systemMessages: [],
    pinnedPaths: [],
    isBackendConnected: false,
    workSnapshot: SAMPLE_SNAPSHOT,
  });

  const oqAlert = model.alerts.find((a) => a.kind === 'over_quota_read_only');
  assert.ok(oqAlert);
  assert.equal(oqAlert.actionTo, undefined);
  assert.ok(!model.primaryAction?.to.includes('/billing'));
});

/* ---- 9. CRITICAL RBAC INVARIANT: Dev Fixture Plan Simulation NEVER Grants RBAC Permissions ---- */
test('applyDevFixturePlanSimulation NEVER expands myWorkspacePermissions and blocks when backend is connected', () => {
  // Blocked when backend is connected
  const connectedAttempt = applyDevFixturePlanSimulation({
    workspaces: DEV_FIXTURE_WORKSPACES,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    plans: DEV_FIXTURE_PLANS,
    ownerType: 'organization',
    ownerId: 'org-ava-pars',
    planCode: 'ORG_BUSINESS',
    isBackendConnected: true,
  });
  assert.equal(connectedAttempt.ok, false);
  assert.equal(connectedAttempt.code, 'FORBIDDEN');

  // Allowed in dev fixture mode, but NEVER grants RBAC permissions to restricted ws-ava-ops
  const originalOpsPermissions = [...opsWs.myWorkspacePermissions];
  const simResult = applyDevFixturePlanSimulation({
    workspaces: DEV_FIXTURE_WORKSPACES,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    plans: DEV_FIXTURE_PLANS,
    ownerType: 'organization',
    ownerId: 'org-ava-pars',
    planCode: 'ORG_BUSINESS',
    isBackendConnected: false,
  });

  assert.equal(simResult.ok, true);
  const updatedOps = simResult.workspaces!.find((w) => w.id === 'ws-ava-ops')!;
  assert.deepEqual(updatedOps.myWorkspacePermissions, originalOpsPermissions);
  assert.ok(!updatedOps.myWorkspacePermissions.includes('crm.view'));
  assert.ok(!updatedOps.myWorkspacePermissions.includes('finance.view'));
  assert.ok(
    !updatedOps.myWorkspacePermissions.includes('workspace.modules.manage')
  );
});

/* ---- 10. Long Organization & Workspace Collections (Scalability) ---- */
test('Scalable owner selector and workspace directory filter 30 organizations and 60 workspaces cleanly', () => {
  const manyOrgs: Organization[] = Array.from({ length: 30 }, (_, idx) => ({
    ...DEV_FIXTURE_ORGANIZATIONS[0],
    id: `org-scale-${idx + 1}`,
    name: `شرکت نمونه شماره ${idx + 1}`,
    slug: `sample-org-${idx + 1}`,
  }));

  const manyWorkspaces: Workspace[] = Array.from({ length: 60 }, (_, idx) => ({
    ...salesWs,
    id: `ws-scale-${idx + 1}`,
    name: idx === 42 ? 'فضای کاری تحقیق و توسعه سپهر' : `فضای عملیاتی ${idx + 1}`,
    ownerId: `org-scale-${(idx % 30) + 1}`,
    ownerName: `شرکت نمونه شماره ${(idx % 30) + 1}`,
  }));

  const ownerOptions = buildOwnerFilterOptions({
    user: DEV_FIXTURE_USER,
    organizations: manyOrgs,
    workspaces: manyWorkspaces,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
  });
  assert.equal(ownerOptions.length, 32); // all + personal + 30 orgs

  const matchedOwners = filterOwnerOptions(ownerOptions, 'شماره 25');
  assert.equal(matchedOwners.length, 1);
  assert.equal(matchedOwners[0].ownerId, 'org-scale-25');

  const searchedWs = filterAndSearchWorkspaces({
    workspaces: manyWorkspaces,
    ownerFilter: 'all',
    searchQuery: 'سپهر',
  });
  assert.equal(searchedWs.length, 1);
  assert.equal(searchedWs[0].id, 'ws-scale-43');

  const orgFilteredWs = filterAndSearchWorkspaces({
    workspaces: manyWorkspaces,
    ownerFilter: 'org:org-scale-5',
    searchQuery: '',
  });
  assert.equal(orgFilteredWs.length, 2);
});

/* ---- 11. Switching Between Two Workspaces With Different Permissions Leaves Zero Stale Data ---- */
test('Switching between ws-ava-sales and ws-ava-ops recomputes isolated models with zero stale overlap', () => {
  const salesModel = buildWorkspaceHomeModel({
    workspace: salesWs,
    user: DEV_FIXTURE_USER,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    plans: DEV_FIXTURE_PLANS,
    registeredModules: REGISTERED_MODULES_CATALOG,
    actionInbox: DEV_FIXTURE_ACTION_INBOX,
    systemMessages: DEV_FIXTURE_SYSTEM_MESSAGES,
    pinnedPaths: [],
    isBackendConnected: false,
    workSnapshot: SAMPLE_SNAPSHOT,
    todayIso: '2026-11-28',
  });

  const opsModel = buildWorkspaceHomeModel({
    workspace: opsWs,
    user: DEV_FIXTURE_USER,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    plans: DEV_FIXTURE_PLANS,
    registeredModules: REGISTERED_MODULES_CATALOG,
    actionInbox: DEV_FIXTURE_ACTION_INBOX,
    systemMessages: DEV_FIXTURE_SYSTEM_MESSAGES,
    pinnedPaths: [],
    isBackendConnected: false,
    workSnapshot: SAMPLE_SNAPSHOT,
    todayIso: '2026-11-28',
  });

  assert.equal(salesModel.canManageModules, true);
  assert.equal(opsModel.canManageModules, false);
  assert.equal(
    salesModel.optionalWidgets.find((w) => w.id === 'campaigns_summary')?.eligible,
    true
  );
  assert.equal(
    opsModel.optionalWidgets.find((w) => w.id === 'campaigns_summary')?.eligible,
    false
  );
  assert.ok(salesModel.pendingItems.some((p) => p.title.includes('آلفا')));
  assert.ok(!opsModel.pendingItems.some((p) => p.title.includes('آلفا')));
  assert.ok(opsModel.pendingItems.some((p) => p.title.includes('خروج کالا')));
  assert.ok(!salesModel.pendingItems.some((p) => p.title.includes('خروج کالا')));
});
