import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FREE_PLAN_LIMITS,
  canRemoveOrganizationMember,
  computeOwnerUsageSummary,
  computeWorkspaceModuleBreakdown,
  evaluateContextSwitch,
  evaluatePaymentPresentation,
  evaluateQuotaMetric,
  evaluateSubscriptionPolicyNotices,
  evaluateSupportAgentActions,
  formatToman,
  getMinimumPlanForModule,
  getPlanLimitsForSubscription,
  getSystemMessageReceiptState,
  hasVerifiedPermission,
  isOrderActionable,
  resolveModuleLifecycleState,
  resolveShellFromRoute,
  validateOrganizationInvitation,
} from './platformRules';
import {
  DEV_FIXTURE_ORG_MEMBERS,
  DEV_FIXTURE_PLANS,
  DEV_FIXTURE_SUBSCRIPTIONS,
  DEV_FIXTURE_WORKSPACES,
  REGISTERED_MODULES_CATALOG,
} from '../api/devFixtureAdapter';
import type {
  OrderRecord,
  Organization,
  OrganizationMember,
  PaymentAttempt,
  RegisteredModule,
  SubscriptionRecord,
  SupportTicket,
  SystemMessage,
  Workspace,
} from '../types';

test('resolveShellFromRoute selects exact three operational shells and keeps personal accounts in workspace shell', () => {
  assert.equal(resolveShellFromRoute('/'), 'workspace');
  assert.equal(resolveShellFromRoute('/account/profile'), 'workspace');
  assert.equal(resolveShellFromRoute('/workspaces/ws-personal'), 'workspace');
  assert.equal(resolveShellFromRoute('/billing'), 'workspace');
  assert.equal(resolveShellFromRoute('/organizations'), 'organization');
  assert.equal(resolveShellFromRoute('/organizations/org-1/members'), 'organization');
  assert.equal(resolveShellFromRoute('/platform'), 'platform');
  assert.equal(resolveShellFromRoute('/platform/billing'), 'platform');
});

test('hasVerifiedPermission enforces strict scope isolation between platform, organization, and workspace', () => {
  const orgPerms = ['organization.billing.manage', 'organization.members.view'];
  assert.equal(hasVerifiedPermission(orgPerms, 'organization', 'organization.billing.manage'), true);
  assert.equal(hasVerifiedPermission(orgPerms, 'platform', 'organization.billing.manage'), false);
  assert.equal(hasVerifiedPermission(orgPerms, 'platform', 'platform.billing.manage'), false);
});

test('evaluateContextSwitch invalidates owner caches and blocks unauthorized platform or revoked organization switches', () => {
  const orgs: Organization[] = [
    {
      id: 'org-1',
      name: 'آوا پارس',
      slug: 'ava-pars',
      description: '',
      status: 'active',
      memberCount: 3,
      workspaceCount: 1,
      myRoleKey: 'org_admin',
      myRoleTitle: 'مدیر سازمان',
      myPermissions: ['organization.view'],
      subscriptionPlanName: 'رایگان سازمانی',
      subscriptionStatus: 'free',
      createdAtJalali: '۱۴۰۴/۰۱/۱۰',
    },
  ];
  const workspaces: Workspace[] = [
    {
      id: 'ws-1',
      name: 'فضای شخصی',
      slug: 'personal',
      description: '',
      ownerType: 'personal',
      ownerId: 'u-1',
      ownerName: 'شخصی',
      status: 'active',
      memberCount: 1,
      activeProjectsCount: 2,
      storageUsedMb: 40,
      iconKey: 'layers',
      myWorkspaceRoleTitle: 'مالک',
      myWorkspacePermissions: ['workspace.view'],
      activatedModuleKeys: ['projects'],
      entitledModuleKeys: ['projects'],
      createdAtJalali: '۱۴۰۴/۰۱/۱۰',
      lastActivityJalali: '۱۴۰۴/۰۸/۲۰',
    },
  ];

  const deniedPlatform = evaluateContextSwitch({
    targetShell: 'platform',
    organizations: orgs,
    workspaces,
    platformPermissions: [],
  });
  assert.equal(deniedPlatform.allowed, false);
  assert.equal(deniedPlatform.redirectPath, '/');

  const revokedOrg = evaluateContextSwitch({
    targetShell: 'organization',
    targetOrganizationId: 'org-removed',
    organizations: orgs,
    workspaces,
    platformPermissions: [],
  });
  assert.equal(revokedOrg.allowed, false);
  assert.equal(revokedOrg.invalidateOwnerCaches, true);
  assert.equal(revokedOrg.redirectPath, '/organizations');

  const validOrg = evaluateContextSwitch({
    targetShell: 'organization',
    targetOrganizationId: 'org-1',
    organizations: orgs,
    workspaces,
    platformPermissions: [],
  });
  assert.equal(validOrg.allowed, true);
  assert.equal(validOrg.invalidateOwnerCaches, true);
  assert.equal(validOrg.redirectPath, '/organizations/org-1');
});

test('Free plan resource limits match approved product rules and evaluateQuotaMetric handles unknown and over-quota states', () => {
  assert.deepEqual(FREE_PLAN_LIMITS.personal, {
    workspaces: 1,
    members: 1,
    activeProjects: 3,
    storageMb: 100,
  });
  assert.deepEqual(FREE_PLAN_LIMITS.organization, {
    workspaces: 1,
    members: 3,
    activeProjects: 5,
    storageMb: 100,
  });

  const unknownEval = evaluateQuotaMetric({
    key: 'storage_mb',
    label: 'فضای ذخیره‌سازی',
    unit: 'مگابایت',
    used: null,
    limit: 100,
  });
  assert.equal(unknownEval.known, false);
  assert.equal(unknownEval.used, null);
  assert.equal(unknownEval.canAllocateMore, false);

  const overEval = evaluateQuotaMetric({
    key: 'active_projects',
    label: 'پروژه‌های فعال',
    unit: 'پروژه',
    used: 7,
    limit: 5,
  });
  assert.equal(overEval.isOverQuota, true);
  assert.equal(overEval.canAllocateMore, false);
  assert.equal(overEval.remaining, 0);
});

test('resolveModuleLifecycleState separates activated, entitled, not_entitled, not_available, and permission_denied', () => {
  const baseWs: Workspace = {
    id: 'ws-org',
    name: 'فروش',
    slug: 'sales',
    description: '',
    ownerType: 'organization',
    ownerId: 'org-1',
    ownerName: 'پارس',
    status: 'active',
    memberCount: 3,
    activeProjectsCount: 2,
    storageUsedMb: 20,
    iconKey: 'briefcase',
    myWorkspaceRoleTitle: 'عضو',
    myWorkspacePermissions: ['workspace.projects.view'],
    activatedModuleKeys: ['projects'],
    entitledModuleKeys: ['projects', 'crm'],
    createdAtJalali: '۱۴۰۴/۰۱/۱۰',
    lastActivityJalali: '۱۴۰۴/۰۸/۲۰',
  };

  const modProjects: RegisteredModule = {
    key: 'projects',
    titleFa: 'پروژه‌ها',
    titleEn: 'Projects',
    category: 'shared',
    summary: '',
    routeSlug: 'projects',
    requiredPermission: 'workspace.projects.view',
    backendActivationSupported: true,
  };
  const modCrm: RegisteredModule = {
    key: 'crm',
    titleFa: 'ارتباط با مشتریان',
    titleEn: 'CRM',
    category: 'shared',
    summary: '',
    routeSlug: 'crm',
    requiredPermission: 'workspace.crm.view',
    backendActivationSupported: true,
  };
  const modEvents: RegisteredModule = {
    key: 'events',
    titleFa: 'رویدادها',
    titleEn: 'Events',
    category: 'specialized',
    summary: '',
    routeSlug: 'events',
    requiredPermission: 'workspace.events.view',
    backendActivationSupported: false,
  };

  assert.equal(
    resolveModuleLifecycleState({ module: modProjects, workspace: baseWs, canManageModules: true }).state,
    'activated'
  );
  assert.equal(
    resolveModuleLifecycleState({ module: modCrm, workspace: baseWs, canManageModules: false }).state,
    'permission_denied'
  );
  assert.equal(
    resolveModuleLifecycleState({ module: modCrm, workspace: baseWs, canManageModules: true }).state,
    'entitled'
  );
  assert.equal(
    resolveModuleLifecycleState({ module: modEvents, workspace: baseWs, canManageModules: true }).state,
    'not_available'
  );
});

test('validateOrganizationInvitation catches invalid email, existing member, duplicate pending, unauthorized, and quota exceeded', () => {
  const members: OrganizationMember[] = [
    {
      id: 'm1',
      userId: 'u1',
      organizationId: 'org-1',
      fullName: 'سارا رضایی',
      email: 'sara@tadbir.ir',
      roleKey: 'owner',
      roleTitle: 'مالک سازمان',
      isOwner: true,
      status: 'active',
      joinedAtJalali: '۱۴۰۴/۰۱/۰۱',
      lastActiveJalali: '۱۴۰۴/۰۸/۲۰',
      workspaceCount: 1,
    },
  ];
  const pendingInvites = [
    {
      id: 'inv-1',
      organizationId: 'org-1',
      email: 'ali@tadbir.ir',
      roleKey: 'member',
      roleTitle: 'عضو',
      invitedByName: 'سارا رضایی',
      status: 'pending' as const,
      sentAtJalali: '۱۴۰۴/۰۸/۱۸',
      expiresAtJalali: '۱۴۰۴/۰۸/۲۵',
      tokenPreview: 'tok_123',
    },
  ];

  assert.equal(
    validateOrganizationInvitation({
      email: 'new@tadbir.ir',
      canInvite: false,
      members,
      invitations: pendingInvites,
      memberLimit: 3,
    }).code,
    'UNAUTHORIZED'
  );
  assert.equal(
    validateOrganizationInvitation({
      email: 'not-an-email',
      canInvite: true,
      members,
      invitations: pendingInvites,
      memberLimit: 3,
    }).code,
    'INVALID_EMAIL'
  );
  assert.equal(
    validateOrganizationInvitation({
      email: 'sara@tadbir.ir',
      canInvite: true,
      members,
      invitations: pendingInvites,
      memberLimit: 3,
    }).code,
    'EXISTING_MEMBER'
  );
  assert.equal(
    validateOrganizationInvitation({
      email: 'ali@tadbir.ir',
      canInvite: true,
      members,
      invitations: pendingInvites,
      memberLimit: 3,
    }).code,
    'DUPLICATE_PENDING'
  );
  assert.equal(
    validateOrganizationInvitation({
      email: 'new@tadbir.ir',
      canInvite: true,
      members,
      invitations: pendingInvites,
      memberLimit: 2,
    }).code,
    'QUOTA_EXCEEDED'
  );
  assert.equal(
    validateOrganizationInvitation({
      email: 'new@tadbir.ir',
      canInvite: true,
      members,
      invitations: pendingInvites,
      memberLimit: 3,
    }).valid,
    true
  );
});

test('canRemoveOrganizationMember protects sole eligible organization owner', () => {
  const owner: OrganizationMember = {
    id: 'm1',
    userId: 'u1',
    organizationId: 'org-1',
    fullName: 'مالک',
    email: 'owner@tadbir.ir',
    roleKey: 'owner',
    roleTitle: 'مالک',
    isOwner: true,
    status: 'active',
    joinedAtJalali: '۱۴۰۴/۰۱/۰۱',
    lastActiveJalali: '۱۴۰۴/۰۸/۲۰',
    workspaceCount: 1,
  };
  assert.equal(canRemoveOrganizationMember(owner, [owner]).allowed, false);
  const secondOwner = { ...owner, id: 'm2', userId: 'u2', email: 'owner2@tadbir.ir' };
  assert.equal(canRemoveOrganizationMember(owner, [owner, secondOwner]).allowed, true);
});

test('evaluatePaymentPresentation never marks payment confirmed unless backendVerified is true', () => {
  const baseAttempt: PaymentAttempt = {
    id: 'pay-1',
    referenceCode: 'PAY-1404-01',
    orderId: 'ord-1',
    orderNumber: 'ORD-1404-01',
    ownerName: 'سازمان نمونه',
    amountToman: 4800000,
    gatewayMode: 'sandbox',
    status: 'verified_success',
    backendVerified: false,
    providerRedirectUrl: null,
    createdAtJalali: '۱۴۰۴/۰۸/۲۰',
    verifiedAtJalali: null,
    retryAllowed: true,
  };
  assert.equal(evaluatePaymentPresentation(baseAttempt).isPaidConfirmed, false);
  assert.equal(
    evaluatePaymentPresentation({ ...baseAttempt, backendVerified: true }).isPaidConfirmed,
    true
  );
  assert.equal(
    evaluatePaymentPresentation({ ...baseAttempt, status: 'pending' }).tone,
    'warning'
  );
  assert.equal(
    evaluatePaymentPresentation({ ...baseAttempt, status: 'failed' }).tone,
    'danger'
  );
});

test('subscription lifecycle notices, order expiry, SYS-MSG read vs ack, and SUP agent authorization work accurately', () => {
  const sub: SubscriptionRecord = {
    id: 'sub-1',
    ownerType: 'organization',
    ownerId: 'org-1',
    ownerName: 'آوا پارس',
    planCode: 'ORG_GROWTH',
    planName: 'رشد سازمانی',
    planTier: 'growth',
    period: 'quarterly',
    status: 'grace_period',
    startsAtJalali: '۱۴۰۴/۰۵/۲۰',
    endsAtJalali: '۱۴۰۴/۰۸/۲۰',
    graceEndsAtJalali: '۱۴۰۴/۰۸/۲۷',
    graceDaysRemaining: 5,
    manualRenewalEligible: true,
    earlyRenewalAvailable: true,
    scheduledDowngradePlanName: 'رایگان سازمانی',
    scheduledDowngradeEffectiveJalali: '۱۴۰۴/۰۸/۲۰',
    isOverQuota: true,
    overQuotaMetrics: ['پروژه‌های فعال'],
  };
  const notices = evaluateSubscriptionPolicyNotices(sub);
  assert.ok(notices.some((n) => n.includes('تمدید خودکار فعال نیست')));
  assert.ok(notices.some((n) => n.includes('۷ روزه')));
  assert.ok(notices.some((n) => n.includes('داده‌های موجود شما حفظ')));

  const expiredOrder: OrderRecord = {
    id: 'ord-1',
    orderNumber: 'ORD-1404-99',
    quoteId: 'q-1',
    ownerType: 'personal',
    ownerId: 'u-1',
    ownerName: 'کاربر',
    planName: 'حرفه‌ای شخصی',
    period: 'monthly',
    actionType: 'new_purchase',
    subtotalToman: 490000,
    discountToman: 0,
    taxToman: 49000,
    finalAmountToman: 539000,
    status: 'ready_for_payment',
    reviewExpiresAtIso: '2025-01-01T00:00:00Z',
    reviewExpiresAtLabel: 'منقضی‌شده',
    createdAtJalali: '۱۴۰۳/۱۰/۰۱',
    canCancel: true,
    paymentInitiationEndpoint: '/api/v1/billing/orders/ord-1/payments',
  };
  assert.equal(isOrderActionable(expiredOrder, Date.parse('2026-01-01T00:00:00Z')).expired, true);
  assert.equal(isOrderActionable(expiredOrder, Date.parse('2026-01-01T00:00:00Z')).canPay, false);

  const sysMsg: SystemMessage = {
    id: 'msg-1',
    code: 'SYS-101',
    title: 'تغییر پنجره نگهداری',
    body: 'جزئیات نگهداری',
    severity: 'warning',
    recipientScope: 'all_users',
    status: 'published',
    requiresAcknowledgment: true,
    publishedAtJalali: '۱۴۰۴/۰۸/۱۹',
    readAtJalali: '۱۴۰۴/۰۸/۲۰',
    acknowledgedAtJalali: null,
  };
  assert.equal(getSystemMessageReceiptState(sysMsg).state, 'read_only');
  assert.equal(
    getSystemMessageReceiptState({ ...sysMsg, acknowledgedAtJalali: '۱۴۰۴/۰۸/۲۰' }).state,
    'acknowledged'
  );

  const ticket: SupportTicket = {
    id: 't-1',
    ticketNumber: 'SUP-404-12',
    subject: 'بررسی فاکتور',
    requesterName: 'کاربر',
    requesterEmail: 'u@tadbir.ir',
    organizationName: 'آوا پارس',
    category: 'billing',
    priority: 'high',
    status: 'open',
    assignedAgentId: null,
    assignedAgentName: null,
    createdAtJalali: '۱۴۰۴/۰۸/۲۰',
    updatedAtJalali: '۱۴۰۴/۰۸/۲۰',
    messages: [],
  };
  const agentActions = evaluateSupportAgentActions(ticket, ['platform.support.manage']);
  assert.equal(agentActions.canClaimUnassigned, true);
  assert.equal(agentActions.canManagerReassign, false);
  assert.equal(agentActions.canAddStaffNote, true);

  const managerActions = evaluateSupportAgentActions(ticket, [
    'platform.support.manage',
    'platform.support.reassign',
  ]);
  assert.equal(managerActions.canManagerReassign, true);

  assert.equal(formatToman(1450000), '۱٬۴۵۰٬۰۰۰ تومان');
});

test('computeOwnerUsageSummary enforces workspace limits and detects over-quota states accurately', () => {
  const personalSub = DEV_FIXTURE_SUBSCRIPTIONS.find((s) => s.ownerType === 'personal');
  const personalUsage = computeOwnerUsageSummary({
    ownerType: 'personal',
    ownerId: 'usr-1001',
    workspaces: DEV_FIXTURE_WORKSPACES,
    orgMembers: DEV_FIXTURE_ORG_MEMBERS,
    subscription: personalSub,
    plans: DEV_FIXTURE_PLANS,
  });
  assert.equal(personalUsage.workspacesUsed, 1);
  assert.equal(personalUsage.limits.workspaces, 1);
  assert.equal(personalUsage.canCreateWorkspace, false);
  assert.equal(personalUsage.isAnyOverQuota, false);

  const avaSub = DEV_FIXTURE_SUBSCRIPTIONS.find((s) => s.ownerId === 'org-ava-pars');
  const avaUsage = computeOwnerUsageSummary({
    ownerType: 'organization',
    ownerId: 'org-ava-pars',
    workspaces: DEV_FIXTURE_WORKSPACES,
    orgMembers: DEV_FIXTURE_ORG_MEMBERS,
    subscription: avaSub,
    plans: DEV_FIXTURE_PLANS,
  });
  assert.equal(avaUsage.workspacesUsed, 2);
  assert.equal(avaUsage.limits.workspaces, 5);
  assert.equal(avaUsage.canCreateWorkspace, true);
  assert.equal(avaUsage.projectsUsed, 10);

  const rahavardSub = DEV_FIXTURE_SUBSCRIPTIONS.find((s) => s.ownerId === 'org-rahavard');
  const rahavardUsage = computeOwnerUsageSummary({
    ownerType: 'organization',
    ownerId: 'org-rahavard',
    workspaces: DEV_FIXTURE_WORKSPACES,
    orgMembers: DEV_FIXTURE_ORG_MEMBERS,
    subscription: rahavardSub,
    plans: DEV_FIXTURE_PLANS,
  });
  assert.equal(rahavardUsage.isAnyOverQuota, true);
  assert.equal(rahavardUsage.canCreateWorkspace, false);

  const proLimits = getPlanLimitsForSubscription(
    { ...personalSub!, planCode: 'PERSONAL_PRO', planTier: 'growth' },
    'personal',
    DEV_FIXTURE_PLANS
  );
  assert.equal(proLimits.workspaces, 3);
  assert.equal(proLimits.storageMb, 2048);
});

test('getMinimumPlanForModule and computeWorkspaceModuleBreakdown classify unlocked and locked modules accurately', () => {
  const minForCrmOrg = getMinimumPlanForModule('crm', 'organization', DEV_FIXTURE_PLANS);
  assert.equal(minForCrmOrg?.planCode, 'ORG_GROWTH');

  const minForFinancePersonal = getMinimumPlanForModule('finance', 'personal', DEV_FIXTURE_PLANS);
  assert.equal(minForFinancePersonal?.planCode, 'PERSONAL_PRO');

  const minForHrmOrg = getMinimumPlanForModule('hrm', 'organization', DEV_FIXTURE_PLANS);
  assert.equal(minForHrmOrg?.planCode, 'ORG_BUSINESS');

  const personalWs = DEV_FIXTURE_WORKSPACES.find((w) => w.id === 'ws-personal-main')!;
  const breakdown = computeWorkspaceModuleBreakdown(personalWs, REGISTERED_MODULES_CATALOG, true);
  assert.equal(breakdown.activated.length, personalWs.activatedModuleKeys.length);
  assert.equal(
    breakdown.entitledInactive.length,
    personalWs.entitledModuleKeys.length - personalWs.activatedModuleKeys.length
  );
  assert.ok(breakdown.lockedByPlan.some((m) => m.key === 'finance'));
  assert.equal(breakdown.unavailable.length, 0);

  const syntheticCatalog: RegisteredModule[] = [
    ...REGISTERED_MODULES_CATALOG,
    {
      key: 'experimental_beta',
      titleFa: 'ماژول آزمایشی',
      titleEn: 'Experimental',
      category: 'specialized',
      summary: 'در حال آماده‌سازی',
      routeSlug: 'experimental',
      requiredPermission: 'workspace.experimental.view',
      backendActivationSupported: false,
    },
  ];
  const breakdownWithUnavailable = computeWorkspaceModuleBreakdown(personalWs, syntheticCatalog, true);
  assert.ok(breakdownWithUnavailable.unavailable.some((m) => m.key === 'experimental_beta'));
});
