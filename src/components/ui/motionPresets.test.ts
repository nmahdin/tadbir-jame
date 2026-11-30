import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  flattenOceanMotionTokensToCssVars,
  OCEAN_MOTION_DURATIONS_MS,
  OCEAN_POPOVER_MOTION,
  OCEAN_DIALOG_PANEL_MOTION,
  OCEAN_DRAWER_RTL_END_MOTION,
  PAGE_TRANSITION,
} from './motionPresets';
import { createOverlayStackController } from './useDialogFocus';

function extractRootVars(css: string): Record<string, string> {
  const match = /:root\s*\{([\s\S]*?)\n\}/.exec(css);
  assert.ok(match && match[1], 'Could not locate :root block in src/index.css');
  const vars: Record<string, string> = {};
  const propRegex = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let m: RegExpExecArray | null;
  while ((m = propRegex.exec(match[1])) !== null) {
    vars[m[1]] = m[2].trim();
  }
  return vars;
}

test('Canonical Ocean motion durations stay within calm enterprise timing bounds', () => {
  assert.equal(OCEAN_MOTION_DURATIONS_MS.hover, 120);
  assert.equal(OCEAN_MOTION_DURATIONS_MS.control, 140);
  assert.equal(OCEAN_MOTION_DURATIONS_MS.select, 150);
  assert.equal(OCEAN_MOTION_DURATIONS_MS.tooltip, 120);
  assert.equal(OCEAN_MOTION_DURATIONS_MS.tooltipOpenDelay, 350);
  assert.equal(OCEAN_MOTION_DURATIONS_MS.tooltipCloseDelay, 0);
  assert.equal(OCEAN_MOTION_DURATIONS_MS.tabIndicator, 160);
  assert.equal(OCEAN_MOTION_DURATIONS_MS.toast, 180);
  assert.equal(OCEAN_MOTION_DURATIONS_MS.dialog, 200);
  assert.equal(OCEAN_MOTION_DURATIONS_MS.drawer, 220);
  assert.equal(OCEAN_MOTION_DURATIONS_MS.sidebar, 220);

  // Ordinary route transitions must never block interaction
  assert.equal(PAGE_TRANSITION.initial, false);
  assert.equal(PAGE_TRANSITION.transition.duration, 0);

  // Exit overlays must animate compositor-friendly properties only (no non-animatable pointerEvents stall)
  assert.equal(OCEAN_POPOVER_MOTION.exit.opacity, 0);
  assert.equal('pointerEvents' in OCEAN_POPOVER_MOTION.exit, false);
  assert.equal(OCEAN_DIALOG_PANEL_MOTION.exit.opacity, 0);
  assert.equal('pointerEvents' in OCEAN_DIALOG_PANEL_MOTION.exit, false);
  assert.equal(OCEAN_DRAWER_RTL_END_MOTION.exit.opacity, 0);
  assert.equal('pointerEvents' in OCEAN_DRAWER_RTL_END_MOTION.exit, false);
});

test('flattenOceanMotionTokensToCssVars matches :root motion custom properties in src/index.css 1:1', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const rootVars = extractRootVars(css);
  const expected = flattenOceanMotionTokensToCssVars();

  for (const [token, value] of Object.entries(expected)) {
    assert.equal(
      rootVars[token],
      value,
      `Motion CSS var drift for ${token}: index.css has "${rootVars[token]}", TS contract has "${value}"`
    );
  }
});

test('createOverlayStackController manages nested overlays and innermost-first dismissal cleanly', () => {
  const stack = createOverlayStackController();
  const modalA = Symbol('modal-a');
  const drawerB = Symbol('drawer-b');
  const confirmC = Symbol('confirm-c');

  assert.equal(stack.size(), 0);
  assert.equal(stack.isTopmost(modalA), false);

  assert.equal(stack.push(modalA), 1);
  // Duplicate push is idempotent
  assert.equal(stack.push(modalA), 1);
  assert.equal(stack.isTopmost(modalA), true);

  assert.equal(stack.push(drawerB), 2);
  assert.equal(stack.isTopmost(modalA), false);
  assert.equal(stack.isTopmost(drawerB), true);

  assert.equal(stack.push(confirmC), 3);
  assert.equal(stack.isTopmost(confirmC), true);
  assert.equal(stack.isTopmost(drawerB), false);

  // Removing topmost exposes previous overlay cleanly
  assert.equal(stack.remove(confirmC), 2);
  assert.equal(stack.isTopmost(drawerB), true);
  assert.equal(stack.isTopmost(confirmC), false);

  // Removing out-of-order parent keeps child topmost until child closes
  assert.equal(stack.remove(modalA), 1);
  assert.equal(stack.isTopmost(drawerB), true);

  // Closing last overlay returns stack size to 0
  assert.equal(stack.remove(drawerB), 0);
  assert.equal(stack.size(), 0);
  assert.equal(stack.isTopmost(drawerB), false);
});
