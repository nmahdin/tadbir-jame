import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  auditOceanContextualSurfacePairs,
  auditOceanContrast,
  contrastRatio,
  flattenOceanGeometryAndSpacingTokensToCssVars,
  flattenOceanSemanticTokensToCssVars,
  LEGACY_TOKEN_COMPATIBILITY_MAP,
  OCEAN_SEMANTIC_TOKENS,
  type SemanticStateName,
} from './oceanSemanticTokens';

function extractCssBlockVars(css: string, selectorRegex: RegExp): Record<string, string> {
  const match = selectorRegex.exec(css);
  assert.ok(match && match[1], `Could not locate CSS block matching ${selectorRegex}`);
  const block = match[1];
  const vars: Record<string, string> = {};
  const propRegex = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let m: RegExpExecArray | null;
  while ((m = propRegex.exec(block)) !== null) {
    vars[m[1]] = m[2].trim();
  }
  return vars;
}

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listSourceFiles(full));
    } else if (/\.(ts|tsx|css)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
      out.push(full);
    }
  }
  return out;
}

test('Ocean identity anchors remain preserved in light and dark modes', () => {
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.brand.primary, '#2563EB');
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.brand.primaryHover, '#1D4ED8');
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.foundations.canvas, '#E9EEF6');
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.foundations.surface, '#FFFFFF');
  assert.equal(OCEAN_SEMANTIC_TOKENS.dark.foundations.canvas, '#0B0F19');
  assert.equal(OCEAN_SEMANTIC_TOKENS.dark.foundations.surface, '#111827');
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
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.semantic.success.fg, '#15803D');
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.semantic.warning.fg, '#B45309');
  assert.equal(OCEAN_SEMANTIC_TOKENS.light.semantic.error.fg, '#B91C1C');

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

test('Every light and dark canonical color pair passes WCAG 2.2 AA & 1.4.11 non-text contrast audit', () => {
  for (const mode of ['light', 'dark'] as const) {
    const results = auditOceanContrast(mode);
    assert.ok(results.length >= 30, `Expected comprehensive audit pairs for ${mode}`);
    const failures = results.filter((r) => !r.passes);
    assert.deepEqual(
      failures,
      [],
      `WCAG AA / 1.4.11 contrast failures in ${mode} mode:\n${failures
        .map((f) => `  - ${f.id}: ${f.fg} on ${f.bg} = ${f.ratio}:1 (min ${f.minRatio}:1)`)
        .join('\n')}`
    );
  }

  // Primary filled buttons rely on their Ocean fill (#2563EB) without a harsh resting outline:
  // verify >= 3.0:1 against canvas & primary surface in both Light and Dark modes.
  for (const mode of ['light', 'dark'] as const) {
    assert.ok(
      contrastRatio(
        OCEAN_SEMANTIC_TOKENS[mode].brand.primary,
        OCEAN_SEMANTIC_TOKENS[mode].foundations.surface
      ) >= 3.0,
      `Primary button fill must pass >= 3.0:1 on ${mode} surface without an outline`
    );
    assert.ok(
      contrastRatio(
        OCEAN_SEMANTIC_TOKENS[mode].brand.primary,
        OCEAN_SEMANTIC_TOKENS[mode].foundations.canvas
      ) >= 3.0,
      `Primary button fill must pass >= 3.0:1 on ${mode} canvas without an outline`
    );
    assert.ok(
      contrastRatio(
        OCEAN_SEMANTIC_TOKENS[mode].foundations.borderStrong,
        OCEAN_SEMANTIC_TOKENS[mode].foundations.surface
      ) >= 3.0,
      `Boundary-dependent choice control borderStrong must pass >= 3.0:1 on ${mode} surface`
    );
  }
});

test('src/index.css :root and .dark declarations are 100% synchronized 1:1 with OCEAN_SEMANTIC_TOKENS & LEGACY_TOKEN_COMPATIBILITY_MAP', () => {
  const indexCssPath = path.resolve(process.cwd(), 'src/index.css');
  const css = fs.readFileSync(indexCssPath, 'utf8');

  const rootVars = extractCssBlockVars(css, /:root\s*\{([\s\S]*?)\n\}/);
  const darkVars = extractCssBlockVars(css, /\.dark\s*\{([\s\S]*?)\n\}/);

  const expectedLight = flattenOceanSemanticTokensToCssVars('light');
  const expectedDark = flattenOceanSemanticTokensToCssVars('dark');

  for (const [token, expectedHex] of Object.entries(expectedLight)) {
    assert.equal(
      rootVars[token]?.toUpperCase(),
      expectedHex.toUpperCase(),
      `Light token drift for ${token}: index.css has "${rootVars[token]}", TS contract has "${expectedHex}"`
    );
  }

  for (const [token, expectedHex] of Object.entries(expectedDark)) {
    assert.equal(
      darkVars[token]?.toUpperCase(),
      expectedHex.toUpperCase(),
      `Dark token drift for ${token}: index.css has "${darkVars[token]}", TS contract has "${expectedHex}"`
    );
  }

  for (const entry of LEGACY_TOKEN_COMPATIBILITY_MAP) {
    assert.equal(
      rootVars[entry.legacyToken],
      `var(${entry.canonicalToken})`,
      `Legacy alias drift for ${entry.legacyToken}: expected var(${entry.canonicalToken}), got ${rootVars[entry.legacyToken]}`
    );
  }

  const expectedGeometry = flattenOceanGeometryAndSpacingTokensToCssVars();
  for (const [token, expectedValue] of Object.entries(expectedGeometry)) {
    assert.equal(
      rootVars[token],
      expectedValue,
      `Geometry/spacing token drift for ${token}: index.css has "${rootVars[token]}", TS contract has "${expectedValue}"`
    );
  }
});

test('Zero undefined --tadbir-*, --app-*, or --ocean-* CSS variables are referenced anywhere in src/', () => {
  const indexCssPath = path.resolve(process.cwd(), 'src/index.css');
  const css = fs.readFileSync(indexCssPath, 'utf8');
  const rootVars = extractCssBlockVars(css, /:root\s*\{([\s\S]*?)\n\}/);
  const definedNames = new Set(Object.keys(rootVars));

  const srcDir = path.resolve(process.cwd(), 'src');
  const undefinedRefs: string[] = [];
  const varRefRegex = /var\((--(?:tadbir|app|ocean)-[a-z0-9-]+)\)/g;

  for (const file of listSourceFiles(srcDir)) {
    const content = fs.readFileSync(file, 'utf8');
    let m: RegExpExecArray | null;
    while ((m = varRefRegex.exec(content)) !== null) {
      if (!definedNames.has(m[1])) {
        undefinedRefs.push(`${path.relative(process.cwd(), file)}: ${m[1]}`);
      }
    }
  }

  assert.deepEqual(
    undefinedRefs,
    [],
    `Found undefined semantic CSS variables:\n${undefinedRefs.join('\n')}`
  );
});

test('No button/link combines bg-[var(--ocean-primary)] with text-white (dark-mode 2.07:1 contrast hazard)', () => {
  const srcDir = path.resolve(process.cwd(), 'src');
  const hazards: string[] = [];
  for (const file of listSourceFiles(srcDir)) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      if (line.includes('bg-[var(--ocean-primary)]') && line.includes('text-white')) {
        hazards.push(`${path.relative(process.cwd(), file)}:${idx + 1}`);
      }
    });
  }
  assert.deepEqual(
    hazards,
    [],
    `Found bg-[var(--ocean-primary)] + text-white dark-mode contrast hazard at:\n${hazards.join('\n')}`
  );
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

test('auditOceanContextualSurfacePairs reports exact honest ratios without false universal WCAG 1.4.11 claims', () => {
  const lightPairs = auditOceanContextualSurfacePairs('light');
  const darkPairs = auditOceanContextualSurfacePairs('dark');

  const byId = new Map([...lightPairs, ...darkPairs].map((p) => [p.id, p]));

  // Exact verified dark primary button fill ratios against dark surfaces (improved on obsidian #111827)
  assert.equal(byId.get('dark-ctx-primary-on-surface')?.ratio, 3.43);
  assert.equal(byId.get('dark-ctx-primary-on-surface')?.meets3To1Boundary, true);

  assert.equal(byId.get('dark-ctx-primary-on-subtle')?.ratio, 3.15);
  assert.equal(byId.get('dark-ctx-primary-on-subtle')?.meets3To1Boundary, true);

  assert.equal(byId.get('dark-ctx-primary-on-elevated')?.ratio, 2.93);
  assert.equal(byId.get('dark-ctx-primary-on-elevated')?.meets3To1Boundary, false);
  assert.equal(
    byId.get('dark-ctx-primary-on-elevated')?.classification,
    'dark-surface-fill-below-3to1-contextual'
  );

  // Exact verified soft resting control border ratios
  assert.ok(
    (byId.get('light-ctx-control-border-resting')?.ratio ?? 0) >= 1.35 &&
      (byId.get('light-ctx-control-border-resting')?.ratio ?? 0) < 3.0,
    'Light resting control border should remain a soft Ocean resting boundary (< 3.0:1)'
  );
  assert.equal(byId.get('light-ctx-control-border-resting')?.meets3To1Boundary, false);
  assert.equal(byId.get('light-ctx-control-border-resting')?.classification, 'soft-ocean-resting-border');

  assert.equal(byId.get('dark-ctx-control-border-resting')?.ratio, 1.53);
  assert.equal(byId.get('dark-ctx-control-border-resting')?.meets3To1Boundary, false);
  assert.equal(byId.get('dark-ctx-control-border-resting')?.classification, 'soft-ocean-resting-border');

  // Every mandatory UI boundary, focus ring, error border, and active indicator must strictly pass >= 3.0:1
  for (const pair of [...lightPairs, ...darkPairs]) {
    if (
      pair.classification === 'mandatory-ui-boundary-pass' ||
      pair.classification === 'mandatory-focus-or-error-pass'
    ) {
      assert.ok(
        pair.meets3To1Boundary && pair.ratio >= 3.0,
        `Mandatory pair ${pair.id} failed >= 3.0:1 (got ${pair.ratio}:1)`
      );
    }
  }
});

test('src/index.css defines complete Ocean glassmorphism token family in both :root and .dark', () => {
  const indexCssPath = path.resolve(process.cwd(), 'src/index.css');
  const css = fs.readFileSync(indexCssPath, 'utf8');

  const rootVars = extractCssBlockVars(css, /:root\s*\{([\s\S]*?)\n\}/);
  const darkVars = extractCssBlockVars(css, /\.dark\s*\{([\s\S]*?)\n\}/);

  const requiredGlassVars = [
    '--tadbir-glass-surface',
    '--tadbir-glass-elevated',
    '--tadbir-glass-subtle',
    '--tadbir-glass-border',
    '--tadbir-glass-highlight',
  ];

  for (const token of requiredGlassVars) {
    assert.ok(rootVars[token], `Missing light glass token ${token} in :root`);
    assert.ok(darkVars[token], `Missing dark glass token ${token} in .dark`);
    assert.notEqual(
      rootVars[token],
      darkVars[token],
      `Glass token ${token} should adapt distinctly between light and dark modes`
    );
  }
});

