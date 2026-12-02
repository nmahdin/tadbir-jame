import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultIntegratedPrograms,
  computeProgramKpis,
  createFinanceEntryFromProcurement,
  resolveVisibleProgramSections,
} from './programHubModel';

test('buildDefaultIntegratedPrograms seeds rich programs and computes exact KPIs', () => {
  const programs = buildDefaultIntegratedPrograms('ws-ava-sales');
  assert.equal(programs.length, 2);

  const summit = programs[0];
  const kpis = computeProgramKpis(summit);

  assert.equal(kpis.totalRegistrants, 4);
  assert.equal(kpis.confirmedOrCheckedIn, 3);
  assert.equal(kpis.checkedInCount, 1);
  assert.equal(kpis.tasksTotal, 4);
  assert.equal(kpis.tasksDone, 1);
  assert.equal(kpis.tasksProgressPercent, 25);
  assert.equal(kpis.totalExpensesToman, 56_500_000);
  assert.equal(kpis.totalIncomeToman, 18_900_000);
  assert.equal(kpis.remainingBudgetToman, 28_500_000);
  assert.equal(kpis.surveyAverageRating, 4.5);
  assert.equal(kpis.activeModulesCount, 7);
});

test('resolveVisibleProgramSections hides disabled program modules from sidebar dynamically', () => {
  const programs = buildDefaultIntegratedPrograms('ws-ava-sales');
  const workshop = programs[1]; // procurement disabled by default
  const sections = resolveVisibleProgramSections(workshop);

  assert.ok(sections.includes('overview'));
  assert.ok(sections.includes('form'));
  assert.ok(sections.includes('finance'));
  assert.ok(sections.includes('modules'));
  assert.ok(!sections.includes('procurement'));
});

test('createFinanceEntryFromProcurement links procurement actual/estimated cost into Finance', () => {
  const programs = buildDefaultIntegratedPrograms('ws-ava-sales');
  const item = programs[0].procurementItems[0];
  const entry = createFinanceEntryFromProcurement(item, '۱۴۰۵/۱۰/۰۸');

  assert.equal(entry.kind, 'expense');
  assert.equal(entry.amountToman, 9_200_000);
  assert.equal(entry.status, 'paid');
  assert.equal(entry.linkedProcurementId, item.id);
});
