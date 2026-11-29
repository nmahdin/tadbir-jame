import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auditOceanContrast,
  contrastRatio,
  LEGACY_TOKEN_COMPATIBILITY_MAP,
  OCEAN_SEMANTIC_TOKENS,
  type SemanticStateName,
} from './oceanSemanticTokens';

test('Ocean identity anchors remain preserved in light and dark modes', () => {
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.brand.primary, '#2563EB');
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.brand.primaryHover, '#1D4ED8');
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.foundations.canvas, '#F4F7FE');
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.foundations.surface, '#FFFFFF');
  assert.equal(OCEAN_SEMANTIC_TOKENS.dark.foundations.canvas, '#0B1120');
  assert.equal(OCEAN_SEMANTIC_TOKENS.dark.foundations.surface, '#131F3B');
});

test('All 7 semantic states define complete fg/bg/border/icon roles in light and dark modes', () => {
  const states: SemanticStateName[] = [
    'success',
    'warning',
    'error',
    'info',
    'neutral',
    'pending',
    'disabled',
  ];
  for (const mode of ['light', 'dark'] as const) {
    for (const st of states) {
      const entry = OCEAN_SEMANTIC_TOKENS[mode].semantic[st];
      assert.ok(entry, `Missing semantic state "${st}" in ${mode} mode`);
      assert.match(entry.fg, /^#[0-9A-Fa-f]{6}$/);
      assert.match(entry.bg, /^#[0-9A-Fa-f]{6}$/);
      assert.match(entry.border, /^#[0-9A-Fa-f]{6}$/);
      assert.match(entry.icon, /^#[0-9A-Fa-f]{6}$/);
    }
  }
});

test('Light mode candidate semantic colors meet WCAG 2.2 AA and neutral #64748B deviation is documented & verified', () => {
  // Candidates that pass AA on subtle light surfaces
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.semantic.success.fg, '#15803D');
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.semantic.warning.fg, '#B45309');
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.semantic.error.fg, '#B91C1C');

  // Verify why candidate #64748B was adjusted for neutral badges & canvas
  assert.ok(
    contrastRatio('#64748B', '#F1F5F9') < 4.5,
    'Candidate #64748B fails AA 4.5:1 on subtle neutral surface #F1F5F9'
  );
  assert.ok(
    contrastRatio('#64748B', '#F4F7FE') < 4.5,
    'Candidate #64748B fails AA 4.5:1 on Ocean canvas #F4F7FE'
  );
  assert.ok(
    contrastRatio(
      OCEAN_SEMANTIC_TOKENS.light.semantic.neutral.fg,
      OCEAN_SEMANTIC_TOKENS.light.semantic.neutral.bg
    ) >= 4.5,
    'Adjusted neutral foreground must pass AA 4.5:1 on neutral badge surface'
  );
});

test('Every light and dark canonical color pair passes WCAG 2.2 AA contrast audit', () => {
  for (const mode of ['light', 'dark'] as const) {
    const results = auditOceanContrast(mode);
    assert.ok(results.length >= 25, `Expected comprehensive audit pairs for ${mode}`);
    const failures = results.filter((r) => !r.passes);
    assert.deepEqual(
      failures,
      [],
      `WCAG AA contrast failures in ${mode} mode:\n${failures
        .map((f) => `  - ${f.id}: ${f.fg} on ${f.bg} = ${f.ratio}:1 (min ${f.minRatio}:1)`)
        .join('\n')}`
    );
  }
});

test('Legacy --app-* and --ocean-* token compatibility map covers all existing families', () => {
  const legacyNames = new Set(LEGACY_TOKEN_COMPATIBILITY_MAP.map((m) => m.legacyToken));
  for (const required of [
    '--app-canvas',
    '--app-surface',
    '--app-surface-subtle',
    '--app-border',
    '--app-ink',
    '--app-primary',
    '--ocean-canvas',
    '--ocean-surface',
    '--ocean-surface-muted',
    '--ocean-panel',
    '--ocean-hover',
    '--ocean-border',
    '--ocean-ink',
    '--ocean-ink-muted',
    '--ocean-primary',
  ]) {
    assert.ok(legacyNames.has(required), `Missing compatibility mapping for ${required}`);
  }
});
