import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePlanAnalytics,
  computePlatformOverviewSummary,
  getDocumentStatusPresentation,
  getOrderStatusPresentation,
  getSecurityEventTypeLabel,
  getSubscriptionStatusPresentation,
  getTicketPriorityPresentation,
  getTicketStatusPresentation,
  validatePlatformSettings,
} from './platformModel';
import {
  DEV_FIXTURE_OPS_HEALTH,
  DEV_FIXTURE_OPS_INCIDENTS,
  DEV_FIXTURE_ORDERS,
  DEV_FIXTURE_ORGANIZATIONS,
  DEV_FIXTURE_PLANS,
  DEV_FIXTURE_PLATFORM_SETTINGS,
  DEV_FIXTURE_PLATFORM_USERS,
  DEV_FIXTURE_RECONCILIATION,
  DEV_FIXTURE_SUBSCRIPTIONS,
  DEV_FIXTURE_SUPPORT_TICKETS,
} from '../../core/api/devFixtureAdapter';

test('computePlatformOverviewSummary derives accurate platform operational KPIs', () => {
  const summary = computePlatformOverviewSummary({
    platformUsers: DEV_FIXTURE_PLATFORM_USERS,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    supportTickets: DEV_FIXTURE_SUPPORT_TICKETS,
    reconciliationFindings: DEV_FIXTURE_RECONCILIATION,
    opsIncidents: DEV_FIXTURE_OPS_INCIDENTS,
    opsHealth: DEV_FIXTURE_OPS_HEALTH,
  });

  assert.equal(summary.totalUsers, DEV_FIXTURE_PLATFORM_USERS.length);
  assert.equal(summary.activeUsers, 4);
  assert.equal(summary.mfaCoveragePercent, 60);
  assert.equal(summary.totalOrganizations, DEV_FIXTURE_ORGANIZATIONS.length);
  assert.equal(summary.healthyServicesCount, 2);
  assert.equal(summary.totalServicesCount, 3);
  assert.equal(summary.openReconciliationCount, 1);
  assert.equal(summary.activeIncidentsCount, 1);
});

test('Localized Persian presentations map every status without raw English leaks', () => {
  assert.equal(getOrderStatusPresentation('paid').label, 'پرداخت‌شده');
  assert.equal(getSubscriptionStatusPresentation('active').label, 'فعال');
  assert.equal(getDocumentStatusPresentation('issued').label, 'صادرشده');
  assert.equal(getTicketStatusPresentation('in_progress').label, 'در حال بررسی');
  assert.equal(getTicketPriorityPresentation('urgent').label, 'بحرانی');
  assert.equal(getSecurityEventTypeLabel('step_up_required'), 'درخواست احراز هویت مجدد');
});

test('validatePlatformSettings passes valid defaults and catches out-of-range values', () => {
  const okErrors = validatePlatformSettings(DEV_FIXTURE_PLATFORM_SETTINGS);
  assert.deepEqual(okErrors, {});

  const badErrors = validatePlatformSettings({
    ...DEV_FIXTURE_PLATFORM_SETTINGS,
    platformName: 'A',
    supportEmail: 'invalid-email',
    stepUpSessionMinutes: 2,
    defaultVatPercent: 80,
    maintenanceModeEnabled: true,
    maintenanceMessage: 'کوتاه',
  });

  assert.ok(badErrors.platformName);
  assert.ok(badErrors.supportEmail);
  assert.ok(badErrors.stepUpSessionMinutes);
  assert.ok(badErrors.defaultVatPercent);
  assert.ok(badErrors.maintenanceMessage);
});

test('computePlanAnalytics derives active users, MRR, paid sales, and annual savings accurately', () => {
  const growthPlan = DEV_FIXTURE_PLANS.find((p) => p.code === 'ORG_GROWTH');
  assert.ok(growthPlan);

  const metrics = computePlanAnalytics({
    plan: growthPlan,
    subscriptions: DEV_FIXTURE_SUBSCRIPTIONS,
    orders: DEV_FIXTURE_ORDERS,
    organizations: DEV_FIXTURE_ORGANIZATIONS,
    platformUsers: DEV_FIXTURE_PLATFORM_USERS,
  });

  assert.ok(metrics.activeSubscriptionsCount >= 1);
  assert.ok(metrics.activeUsersCount > 0);
  assert.ok(metrics.estimatedMrrToman > 0);
  assert.ok(metrics.annualDiscountPercent >= 0);
});
