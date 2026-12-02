import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterModuleShellByProfile,
  isRouteAllowedForTier,
} from './moduleTierFilter';
import type { ActiveModuleShellModel } from './moduleShellRegistry';

function makeFinanceShell(activeItemPath = '/finance'): ActiveModuleShellModel {
  return {
    moduleKey: 'finance',
    titleFa: 'مالی عملیاتی',
    shortLabelFa: 'مالی',
    subtitleFa: 'حسابداری، خزانه، دریافتنی و گزارش',
    iconKey: 'wallet',
    rootPath: '/finance',
    shellTier: 'full',
    primaryCta: {
      label: 'ثبت سند حسابداری',
      to: '/finance/journals/new',
      iconKey: 'wallet',
      menuTitle: 'عملیات سریع مالی',
      menuSubtitle: 'ثبت سند یا تراکنش جدید',
    },
    groups: [
      {
        id: 'finance_core',
        label: 'حسابداری و خزانه',
        environment: 'workspace',
        sectionId: 'finance_local',
        sectionLabel: 'مالی',
        iconKey: 'wallet',
        defaultPath: '/finance',
        moduleKey: 'finance',
        items: [
          { label: 'نمای کلی مالی', to: '/finance', end: true },
          { label: 'حسابداری و دفتر کل', to: '/finance/accounting', end: true },
          { label: 'ثبت سند حسابداری جدید', to: '/finance/journals/new', end: true },
          { label: 'خزانه‌داری و بانک', to: '/finance/treasury', end: true },
        ],
      },
      {
        id: 'finance_ar_ap',
        label: 'دریافتنی، پرداختنی و بودجه',
        environment: 'workspace',
        sectionId: 'finance_local',
        sectionLabel: 'مالی',
        iconKey: 'receipt',
        defaultPath: '/finance/receivables',
        moduleKey: 'finance',
        items: [
          { label: 'حساب‌های دریافتنی', to: '/finance/receivables', end: true },
          { label: 'حساب‌های پرداختنی', to: '/finance/payables', end: true },
          { label: 'درآمدها و هزینه‌ها', to: '/finance/income-expenses', end: true },
          { label: 'بودجه و مراکز هزینه', to: '/finance/budgets', end: true },
        ],
      },
      {
        id: 'finance_reports',
        label: 'گزارش و تنظیمات',
        environment: 'workspace',
        sectionId: 'finance_local',
        sectionLabel: 'مالی',
        iconKey: 'barChart',
        defaultPath: '/finance/reports',
        moduleKey: 'finance',
        items: [
          { label: 'گزارش‌های مالی رسمی', to: '/finance/reports', end: true },
          { label: 'حقوق و دستمزد', to: '/finance/payroll', end: true },
          { label: 'تنظیمات مالی و مالیات', to: '/finance/admin', end: true },
        ],
      },
    ],
    quickActions: [],
    crossModuleLinks: [],
    activeItemPath,
    activeItemLabel: 'نمای کلی مالی',
  };
}

test('isRouteAllowedForTier respects simple/standard/advanced progression', () => {
  assert.equal(isRouteAllowedForTier('crm', '/crm/leads', 'simple'), true);
  assert.equal(isRouteAllowedForTier('crm', '/crm/proposals', 'simple'), false);
  assert.equal(isRouteAllowedForTier('crm', '/crm/proposals', 'standard'), true);
  assert.equal(isRouteAllowedForTier('crm', '/crm/marketing', 'standard'), false);
  assert.equal(isRouteAllowedForTier('crm', '/crm/marketing', 'advanced'), true);
  assert.equal(isRouteAllowedForTier('chat', '/chat', 'simple'), true);
  assert.equal(isRouteAllowedForTier('chat', '/chat/admin', 'standard'), false);
  assert.equal(isRouteAllowedForTier('chat', '/chat/admin', 'advanced'), true);
  assert.equal(isRouteAllowedForTier('operational-records', '/operational-records/intake', 'simple'), false);
  assert.equal(isRouteAllowedForTier('operational-records', '/operational-records/intake', 'standard'), true);
});

test('filterModuleShellByProfile simplifies Finance navigation and swaps CTA in simple tier', () => {
  const shell = makeFinanceShell('/finance');
  const filtered = filterModuleShellByProfile(shell, {
    tier: 'simple',
    enabledCapabilities: ['income_expense', 'cashflow'],
  });

  const allPaths = filtered.groups.flatMap((g) => g.items.map((i) => i.to));
  assert.deepEqual(allPaths, [
    '/finance',
    '/finance/treasury',
    '/finance/income-expenses',
    '/finance/reports',
  ]);
  assert.equal(filtered.primaryCta.to, '/finance/income-expenses');
  assert.equal(filtered.hiddenRoutesCount, 7);
});

test('filterModuleShellByProfile keeps active route visible even if above current tier', () => {
  const shell = makeFinanceShell('/finance/accounting');
  const filtered = filterModuleShellByProfile(shell, {
    tier: 'simple',
    enabledCapabilities: ['income_expense'],
  });

  const allPaths = filtered.groups.flatMap((g) => g.items.map((i) => i.to));
  assert.equal(allPaths.includes('/finance/accounting'), true);
});

test('filterModuleShellByProfile preserves all routes in advanced tier', () => {
  const shell = makeFinanceShell('/finance');
  const filtered = filterModuleShellByProfile(shell, {
    tier: 'advanced',
    enabledCapabilities: [],
  });

  assert.equal(filtered.hiddenRoutesCount, 0);
  assert.equal(filtered.groups.flatMap((g) => g.items).length, 11);
  assert.equal(filtered.primaryCta.to, '/finance/journals/new');
});
