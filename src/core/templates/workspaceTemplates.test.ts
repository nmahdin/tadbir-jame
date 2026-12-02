import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultModuleProfile,
  getTierPresentation,
  resolveTemplateEntitledModules,
  WORKSPACE_TEMPLATES,
} from './workspaceTemplates';

test('WORKSPACE_TEMPLATES includes event_program and lean_sales_goals with tailored capability tiers', () => {
  const eventTpl = WORKSPACE_TEMPLATES.find((t) => t.id === 'event_program');
  const leanTpl = WORKSPACE_TEMPLATES.find((t) => t.id === 'lean_sales_goals');

  assert.ok(eventTpl);
  assert.ok(leanTpl);

  assert.ok(eventTpl.moduleKeys.includes('events'));
  assert.ok(eventTpl.moduleKeys.includes('forms'));
  assert.ok(eventTpl.moduleKeys.includes('finance'));
  assert.ok(eventTpl.moduleKeys.includes('procurement'));
  assert.ok(eventTpl.moduleKeys.includes('surveys'));

  assert.equal(leanTpl.moduleProfiles.crm.tier, 'simple');
  assert.equal(leanTpl.moduleProfiles.finance.tier, 'simple');
  assert.ok(leanTpl.moduleKeys.includes('goals'));
});

test('getDefaultModuleProfile scales enabled capabilities deterministically by tier', () => {
  const simpleCrm = getDefaultModuleProfile('crm', 'simple');
  const standardCrm = getDefaultModuleProfile('crm', 'standard');
  const advancedCrm = getDefaultModuleProfile('crm', 'advanced');

  assert.ok(simpleCrm.enabledCapabilities.length < standardCrm.enabledCapabilities.length);
  assert.ok(standardCrm.enabledCapabilities.length < advancedCrm.enabledCapabilities.length);
  assert.equal(getTierPresentation('simple').label, 'ساده و سبک');
});

test('resolveTemplateEntitledModules respects subscription entitlement boundaries', () => {
  const entitled = ['crm', 'finance', 'tasks'];
  const resolved = resolveTemplateEntitledModules('lean_sales_goals', entitled);

  assert.deepEqual(resolved.activatedKeys, ['crm', 'finance', 'tasks']);
  assert.ok(resolved.excludedKeys.includes('goals'));
  assert.equal(resolved.profiles.crm.tier, 'simple');
  assert.equal(resolved.profiles.finance.tier, 'simple');
});
