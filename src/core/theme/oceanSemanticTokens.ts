/**
 * Canonical Ocean Semantic Color Token Contract (TADBIR-UX-P03)
 * -------------------------------------------------------------
 * Single authoritative source of truth for TADBIR Comprehensive's Ocean
 * semantic color system across Light and Dark modes, plus pure WCAG 2.2 AA
 * relative-luminance and contrast-ratio verification utilities.
 *
 * Legacy `--app-*` and `--ocean-*` CSS variables remain mapped in `src/index.css`
 * as 100% backward-compatible aliases to these canonical `--tadbir-*` tokens.
 */

export type ThemeMode = 'light' | 'dark';

export type SemanticStateName =
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'neutral'
  | 'pending'
  | 'disabled';

export interface SemanticStateColors {
  fg: string;
  bg: string;
  border: string;
  icon: string;
}

export interface OceanThemeTokenSet {
  foundations: {
    canvas: string;
    surface: string;
    surfaceSubtle: string;
    surfaceElevated: string;
    surfaceHover: string;
    surfaceSelected: string;
    border: string;
    borderSubtle: string;
    borderStrong: string;
    controlBg: string;
    controlBorder: string;
    controlBorderHover: string;
    controlBorderError: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    textDisabled: string;
    surfaceDisabled: string;
  };
  brand: {
    primary: string;
    primaryHover: string;
    primaryPressed: string;
    primaryFg: string;
    primarySubtle: string;
    primaryBorder: string;
    primaryControlBorder: string;
    primaryText: string;
    secondaryBg: string;
    secondaryHover: string;
    secondaryBorder: string;
    secondaryFg: string;
    link: string;
    linkHover: string;
    focusRing: string;
    selectionIndicator: string;
  };
  semantic: Record<SemanticStateName, SemanticStateColors>;
}

export const OCEAN_SEMANTIC_TOKENS: Record<ThemeMode, OceanThemeTokenSet> = {
  light: {
    foundations: {
      canvas: '#F4F7FE',
      surface: '#FFFFFF',
      surfaceSubtle: '#F8FAFD',
      surfaceElevated: '#FFFFFF',
      surfaceHover: '#EEF4FC',
      surfaceSelected: '#E8F0FE',
      border: '#DCE5F5',
      borderSubtle: '#E6ECF8',
      // Boundary-dependent choice controls (unchecked checkbox/radio/switch): 3.20:1 on #FFFFFF, 3.06:1 on #F8FAFD
      borderStrong: '#7F91AE',
      // Refined Ocean interactive field surface & restrained blue-gray borders
      controlBg: '#FFFFFF',
      controlBorder: '#C5D2E6',
      controlBorderHover: '#94ABD0',
      controlBorderError: '#DC2626',
      textPrimary: '#0F172A',
      textSecondary: '#334155',
      textMuted: '#52607A',
      textDisabled: '#5E6D86',
      surfaceDisabled: '#F1F5F9',
    },
    brand: {
      primary: '#2563EB',
      primaryHover: '#1D4ED8',
      primaryPressed: '#1E40AF',
      primaryFg: '#FFFFFF',
      primarySubtle: '#EFF5FF',
      primaryBorder: '#BFDBFE',
      primaryControlBorder: '#1D4ED8',
      primaryText: '#1D4ED8',
      secondaryBg: '#F8FAFD',
      secondaryHover: '#EEF4FC',
      secondaryBorder: '#CED9EC',
      secondaryFg: '#1E293B',
      link: '#1D4ED8',
      linkHover: '#1E40AF',
      focusRing: '#2563EB',
      selectionIndicator: '#2563EB',
    },
    semantic: {
      success: {
        fg: '#15803D',
        bg: '#ECFDF3',
        border: '#BBF7D0',
        icon: '#15803D',
      },
      warning: {
        fg: '#B45309',
        bg: '#FFFBEB',
        border: '#FDE68A',
        icon: '#B45309',
      },
      error: {
        fg: '#B91C1C',
        bg: '#FEF2F2',
        border: '#FECACA',
        icon: '#B91C1C',
      },
      info: {
        fg: '#1D4ED8',
        bg: '#EFF6FF',
        border: '#BFDBFE',
        icon: '#1D4ED8',
      },
      neutral: {
        // Candidate #64748B measures 4.34:1 on #F1F5F9 and 4.43:1 on #F4F7FE (fails AA 4.5:1).
        // Deepened to #475569 (6.91:1 on #F1F5F9, 7.58:1 on #FFFFFF).
        fg: '#475569',
        bg: '#F1F5F9',
        border: '#CBD5E1',
        icon: '#475569',
      },
      pending: {
        fg: '#4338CA',
        bg: '#EEF2FF',
        border: '#C7D2FE',
        icon: '#4338CA',
      },
      disabled: {
        fg: '#5E6D86',
        bg: '#F1F5F9',
        border: '#E2E8F0',
        icon: '#64748B',
      },
    },
  },
  dark: {
    foundations: {
      canvas: '#0B1120',
      surface: '#131F3B',
      surfaceSubtle: '#182647',
      surfaceElevated: '#19294B',
      surfaceHover: '#1D2F56',
      surfaceSelected: '#19305C',
      border: '#26385E',
      borderSubtle: '#1E2E50',
      // Boundary-dependent choice controls (unchecked checkbox/radio/switch): 3.58:1 on #131F3B, 3.15:1 on #19294B
      borderStrong: '#5B76A8',
      // Gently recessed dark Ocean field surface + refined cool blue-gray borders
      controlBg: '#0F1A33',
      controlBorder: '#2C416B',
      controlBorderHover: '#46649B',
      controlBorderError: '#F87171',
      textPrimary: '#F1F5F9',
      textSecondary: '#CBD5E1',
      textMuted: '#94A3B8',
      textDisabled: '#8596B0',
      surfaceDisabled: '#16223D',
    },
    brand: {
      primary: '#2563EB',
      primaryHover: '#1D4ED8',
      primaryPressed: '#1E40AF',
      primaryFg: '#FFFFFF',
      primarySubtle: '#172B54',
      primaryBorder: '#2B4F91',
      primaryControlBorder: '#60A5FA',
      primaryText: '#7AB8FF',
      secondaryBg: '#19294C',
      secondaryHover: '#223661',
      secondaryBorder: '#2B4068',
      secondaryFg: '#E2E8F0',
      link: '#7AB8FF',
      linkHover: '#93C5FD',
      focusRing: '#60A5FA',
      selectionIndicator: '#60A5FA',
    },
    semantic: {
      success: {
        fg: '#6EE7B7',
        bg: '#112D27',
        border: '#1E5647',
        icon: '#6EE7B7',
      },
      warning: {
        fg: '#FCD34D',
        bg: '#312512',
        border: '#6B4A16',
        icon: '#FBBF24',
      },
      error: {
        fg: '#FCA5A5',
        bg: '#381822',
        border: '#7A293C',
        icon: '#F87171',
      },
      info: {
        fg: '#93C5FD',
        bg: '#162B52',
        border: '#284C8C',
        icon: '#60A5FA',
      },
      neutral: {
        fg: '#CBD5E1',
        bg: '#1C2A47',
        border: '#334870',
        icon: '#94A3B8',
      },
      pending: {
        fg: '#C4B5FD',
        bg: '#221F4A',
        border: '#433B82',
        icon: '#A78BFA',
      },
      disabled: {
        fg: '#8596B0',
        bg: '#16223D',
        border: '#253454',
        icon: '#7C8DA6',
      },
    },
  },
};

export interface LegacyTokenMappingEntry {
  legacyToken: string;
  canonicalToken: string;
  scope: 'app' | 'ocean';
}

export const LEGACY_TOKEN_COMPATIBILITY_MAP: readonly LegacyTokenMappingEntry[] = [
  // --app-* legacy family (src/index.css)
  { legacyToken: '--app-canvas', canonicalToken: '--tadbir-canvas', scope: 'app' },
  { legacyToken: '--app-surface', canonicalToken: '--tadbir-surface', scope: 'app' },
  { legacyToken: '--app-surface-subtle', canonicalToken: '--tadbir-surface-subtle', scope: 'app' },
  { legacyToken: '--app-border', canonicalToken: '--tadbir-border', scope: 'app' },
  { legacyToken: '--app-border-subtle', canonicalToken: '--tadbir-border-subtle', scope: 'app' },
  { legacyToken: '--app-ink', canonicalToken: '--tadbir-text-primary', scope: 'app' },
  { legacyToken: '--app-ink-secondary', canonicalToken: '--tadbir-text-secondary', scope: 'app' },
  { legacyToken: '--app-ink-muted', canonicalToken: '--tadbir-text-muted', scope: 'app' },
  { legacyToken: '--app-primary', canonicalToken: '--tadbir-primary', scope: 'app' },
  { legacyToken: '--app-primary-hover', canonicalToken: '--tadbir-primary-hover', scope: 'app' },
  { legacyToken: '--app-primary-soft', canonicalToken: '--tadbir-primary-subtle', scope: 'app' },
  // --ocean-* legacy family (src/index.css + existing module usages)
  { legacyToken: '--ocean-canvas', canonicalToken: '--tadbir-canvas', scope: 'ocean' },
  { legacyToken: '--ocean-surface', canonicalToken: '--tadbir-surface', scope: 'ocean' },
  { legacyToken: '--ocean-surface-2', canonicalToken: '--tadbir-surface-subtle', scope: 'ocean' },
  { legacyToken: '--ocean-surface-alt', canonicalToken: '--tadbir-surface-subtle', scope: 'ocean' },
  { legacyToken: '--ocean-surface-muted', canonicalToken: '--tadbir-surface-subtle', scope: 'ocean' },
  { legacyToken: '--ocean-surface-elevated', canonicalToken: '--tadbir-surface-elevated', scope: 'ocean' },
  { legacyToken: '--ocean-surface-hover', canonicalToken: '--tadbir-surface-hover', scope: 'ocean' },
  { legacyToken: '--ocean-panel', canonicalToken: '--tadbir-surface-subtle', scope: 'ocean' },
  { legacyToken: '--ocean-hover', canonicalToken: '--tadbir-surface-hover', scope: 'ocean' },
  { legacyToken: '--ocean-border', canonicalToken: '--tadbir-border', scope: 'ocean' },
  { legacyToken: '--ocean-border-subtle', canonicalToken: '--tadbir-border-subtle', scope: 'ocean' },
  { legacyToken: '--ocean-border-strong', canonicalToken: '--tadbir-border-strong', scope: 'ocean' },
  { legacyToken: '--ocean-ink', canonicalToken: '--tadbir-text-primary', scope: 'ocean' },
  { legacyToken: '--ocean-ink-secondary', canonicalToken: '--tadbir-text-secondary', scope: 'ocean' },
  { legacyToken: '--ocean-ink-muted', canonicalToken: '--tadbir-text-muted', scope: 'ocean' },
  { legacyToken: '--ocean-primary', canonicalToken: '--tadbir-primary-text', scope: 'ocean' },
  { legacyToken: '--ocean-primary-hover', canonicalToken: '--tadbir-primary-hover', scope: 'ocean' },
  { legacyToken: '--ocean-primary-soft', canonicalToken: '--tadbir-primary-subtle', scope: 'ocean' },
];

/**
 * Flattens `OCEAN_SEMANTIC_TOKENS[mode]` into the exact CSS custom-property
 * dictionary expected in `src/index.css` (`:root` for light, `.dark` for dark).
 * Enables automated 1:1 CSS <-> TypeScript sync verification.
 */
export function flattenOceanSemanticTokensToCssVars(mode: ThemeMode): Record<string, string> {
  const { foundations: f, brand: b, semantic: s } = OCEAN_SEMANTIC_TOKENS[mode];
  const vars: Record<string, string> = {
    '--tadbir-canvas': f.canvas,
    '--tadbir-surface': f.surface,
    '--tadbir-surface-subtle': f.surfaceSubtle,
    '--tadbir-surface-elevated': f.surfaceElevated,
    '--tadbir-surface-hover': f.surfaceHover,
    '--tadbir-surface-selected': f.surfaceSelected,
    '--tadbir-border': f.border,
    '--tadbir-border-subtle': f.borderSubtle,
    '--tadbir-border-strong': f.borderStrong,
    '--tadbir-control-bg': f.controlBg,
    '--tadbir-control-border': f.controlBorder,
    '--tadbir-control-border-hover': f.controlBorderHover,
    '--tadbir-control-border-error': f.controlBorderError,
    '--tadbir-text-primary': f.textPrimary,
    '--tadbir-text-secondary': f.textSecondary,
    '--tadbir-text-muted': f.textMuted,
    '--tadbir-text-disabled': f.textDisabled,
    '--tadbir-surface-disabled': f.surfaceDisabled,
    '--tadbir-primary': b.primary,
    '--tadbir-primary-hover': b.primaryHover,
    '--tadbir-primary-pressed': b.primaryPressed,
    '--tadbir-primary-fg': b.primaryFg,
    '--tadbir-primary-subtle': b.primarySubtle,
    '--tadbir-primary-border': b.primaryBorder,
    '--tadbir-primary-control-border': b.primaryControlBorder,
    '--tadbir-primary-text': b.primaryText,
    '--tadbir-secondary-bg': b.secondaryBg,
    '--tadbir-secondary-hover': b.secondaryHover,
    '--tadbir-secondary-border': b.secondaryBorder,
    '--tadbir-secondary-fg': b.secondaryFg,
    '--tadbir-link': b.link,
    '--tadbir-link-hover': b.linkHover,
    '--tadbir-focus-ring': b.focusRing,
    '--tadbir-selection-indicator': b.selectionIndicator,
  };

  const stateNames: SemanticStateName[] = [
    'success',
    'warning',
    'error',
    'info',
    'neutral',
    'pending',
    'disabled',
  ];
  for (const state of stateNames) {
    vars[`--tadbir-${state}-fg`] = s[state].fg;
    vars[`--tadbir-${state}-bg`] = s[state].bg;
    vars[`--tadbir-${state}-border`] = s[state].border;
    vars[`--tadbir-${state}-icon`] = s[state].icon;
  }
  return vars;
}

/* ==================== Canonical P04 Geometry & Spacing Tokens ==================== */

export type OceanControlSize = 'xs' | 'sm' | 'md' | 'lg';

export interface OceanControlSizeSpec {
  heightPx: number;
  paddingXPx: number;
  fontSizePx: number;
  iconSizePx: number;
  radiusPx: number;
}

export const OCEAN_CONTROL_SIZE_SPECS: Record<OceanControlSize, OceanControlSizeSpec> = {
  xs: { heightPx: 32, paddingXPx: 10, fontSizePx: 12, iconSizePx: 14, radiusPx: 10 },
  sm: { heightPx: 36, paddingXPx: 12, fontSizePx: 13, iconSizePx: 16, radiusPx: 10 },
  md: { heightPx: 40, paddingXPx: 14, fontSizePx: 14, iconSizePx: 16, radiusPx: 12 },
  lg: { heightPx: 44, paddingXPx: 16, fontSizePx: 14, iconSizePx: 18, radiusPx: 12 },
};

export const OCEAN_SURFACE_RADII = {
  controlCompact: 10,
  control: 12,
  panelNested: 16,
  panel: 20,
  card: 22,
  modal: 24,
  popover: 16,
} as const;

export const OCEAN_SPACING_SCALE = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const;

export const OCEAN_TOUCH_TARGET_MIN_PX = 44;

export function flattenOceanGeometryAndSpacingTokensToCssVars(): Record<string, string> {
  return {
    '--tadbir-control-h-xs': `${OCEAN_CONTROL_SIZE_SPECS.xs.heightPx}px`,
    '--tadbir-control-px-xs': `${OCEAN_CONTROL_SIZE_SPECS.xs.paddingXPx}px`,
    '--tadbir-control-text-xs': `${OCEAN_CONTROL_SIZE_SPECS.xs.fontSizePx}px`,
    '--tadbir-control-icon-xs': `${OCEAN_CONTROL_SIZE_SPECS.xs.iconSizePx}px`,
    '--tadbir-control-h-sm': `${OCEAN_CONTROL_SIZE_SPECS.sm.heightPx}px`,
    '--tadbir-control-px-sm': `${OCEAN_CONTROL_SIZE_SPECS.sm.paddingXPx}px`,
    '--tadbir-control-text-sm': `${OCEAN_CONTROL_SIZE_SPECS.sm.fontSizePx}px`,
    '--tadbir-control-icon-sm': `${OCEAN_CONTROL_SIZE_SPECS.sm.iconSizePx}px`,
    '--tadbir-control-h-md': `${OCEAN_CONTROL_SIZE_SPECS.md.heightPx}px`,
    '--tadbir-control-px-md': `${OCEAN_CONTROL_SIZE_SPECS.md.paddingXPx}px`,
    '--tadbir-control-text-md': `${OCEAN_CONTROL_SIZE_SPECS.md.fontSizePx}px`,
    '--tadbir-control-icon-md': `${OCEAN_CONTROL_SIZE_SPECS.md.iconSizePx}px`,
    '--tadbir-control-h-lg': `${OCEAN_CONTROL_SIZE_SPECS.lg.heightPx}px`,
    '--tadbir-control-px-lg': `${OCEAN_CONTROL_SIZE_SPECS.lg.paddingXPx}px`,
    '--tadbir-control-text-lg': `${OCEAN_CONTROL_SIZE_SPECS.lg.fontSizePx}px`,
    '--tadbir-control-icon-lg': `${OCEAN_CONTROL_SIZE_SPECS.lg.iconSizePx}px`,
    '--tadbir-touch-target-min': `${OCEAN_TOUCH_TARGET_MIN_PX}px`,
    '--tadbir-radius-control-compact': `${OCEAN_SURFACE_RADII.controlCompact}px`,
    '--tadbir-radius-control': `${OCEAN_SURFACE_RADII.control}px`,
    '--tadbir-radius-panel-nested': `${OCEAN_SURFACE_RADII.panelNested}px`,
    '--tadbir-radius-panel': `${OCEAN_SURFACE_RADII.panel}px`,
    '--tadbir-radius-card': `${OCEAN_SURFACE_RADII.card}px`,
    '--tadbir-radius-modal': `${OCEAN_SURFACE_RADII.modal}px`,
    '--tadbir-radius-popover': `${OCEAN_SURFACE_RADII.popover}px`,
    '--tadbir-space-1': `${OCEAN_SPACING_SCALE[1]}px`,
    '--tadbir-space-2': `${OCEAN_SPACING_SCALE[2]}px`,
    '--tadbir-space-3': `${OCEAN_SPACING_SCALE[3]}px`,
    '--tadbir-space-4': `${OCEAN_SPACING_SCALE[4]}px`,
    '--tadbir-space-5': `${OCEAN_SPACING_SCALE[5]}px`,
    '--tadbir-space-6': `${OCEAN_SPACING_SCALE[6]}px`,
    '--tadbir-space-8': `${OCEAN_SPACING_SCALE[8]}px`,
    '--tadbir-space-10': `${OCEAN_SPACING_SCALE[10]}px`,
    '--tadbir-space-12': `${OCEAN_SPACING_SCALE[12]}px`,
  };
}

/* ==================== WCAG 2.2 AA Contrast Utilities ==================== */

export function parseHexColor(hex: string): { r: number; g: number; b: number } {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid 6-digit hex color: "${hex}"`);
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = parseHexColor(hex);
  const linearize = (channel: number): number => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export interface ContrastAuditPair {
  id: string;
  mode: ThemeMode;
  label: string;
  fg: string;
  bg: string;
  minRatio: number;
  kind: 'normal-text' | 'large-text-or-ui' | 'disabled-legibility';
  ratio: number;
  passes: boolean;
}

export function auditOceanContrast(mode: ThemeMode): ContrastAuditPair[] {
  const t = OCEAN_SEMANTIC_TOKENS[mode];
  const f = t.foundations;
  const b = t.brand;
  const s = t.semantic;

  const checks: Array<Omit<ContrastAuditPair, 'ratio' | 'passes'>> = [
    // Foundations on Surface & Canvas
    { id: `${mode}-text-primary-surface`, mode, label: 'Primary text on surface', fg: f.textPrimary, bg: f.surface, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-text-primary-canvas`, mode, label: 'Primary text on canvas', fg: f.textPrimary, bg: f.canvas, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-text-secondary-surface`, mode, label: 'Secondary text on surface', fg: f.textSecondary, bg: f.surface, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-text-muted-surface`, mode, label: 'Muted text on surface', fg: f.textMuted, bg: f.surface, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-text-muted-canvas`, mode, label: 'Muted text on canvas', fg: f.textMuted, bg: f.canvas, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-text-muted-subtle`, mode, label: 'Muted text on subtle surface', fg: f.textMuted, bg: f.surfaceSubtle, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-border-strong-surface`, mode, label: 'Boundary-dependent choice control border (checkbox/radio/switch) on surface', fg: f.borderStrong, bg: f.surface, minRatio: 3.0, kind: 'large-text-or-ui' },
    { id: `${mode}-border-strong-subtle`, mode, label: 'Boundary-dependent choice control border on subtle surface', fg: f.borderStrong, bg: f.surfaceSubtle, minRatio: 3.0, kind: 'large-text-or-ui' },
    { id: `${mode}-border-strong-elevated`, mode, label: 'Boundary-dependent choice control border on elevated surface', fg: f.borderStrong, bg: f.surfaceElevated, minRatio: 3.0, kind: 'large-text-or-ui' },
    { id: `${mode}-control-border-error-surface`, mode, label: 'Semantic error border on surface', fg: f.controlBorderError, bg: f.surface, minRatio: 3.0, kind: 'large-text-or-ui' },
    { id: `${mode}-control-border-error-control-bg`, mode, label: 'Semantic error border on control surface', fg: f.controlBorderError, bg: f.controlBg, minRatio: 3.0, kind: 'large-text-or-ui' },

    // Brand & Interaction
    { id: `${mode}-primary-button`, mode, label: 'Primary button text on primary fill', fg: b.primaryFg, bg: b.primary, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-primary-button-hover`, mode, label: 'Primary button text on hover fill', fg: b.primaryFg, bg: b.primaryHover, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-primary-button-pressed`, mode, label: 'Primary button text on pressed fill', fg: b.primaryFg, bg: b.primaryPressed, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-primary-fill-on-surface`, mode, label: 'Primary filled button against card surface (no outline required)', fg: b.primary, bg: f.surface, minRatio: 3.0, kind: 'large-text-or-ui' },
    { id: `${mode}-primary-fill-on-canvas`, mode, label: 'Primary filled button against canvas (no outline required)', fg: b.primary, bg: f.canvas, minRatio: 3.0, kind: 'large-text-or-ui' },
    { id: `${mode}-secondary-button`, mode, label: 'Secondary button text on secondary surface', fg: b.secondaryFg, bg: b.secondaryBg, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-control-text-on-control-bg`, mode, label: 'Input/selector text on control surface', fg: f.textPrimary, bg: f.controlBg, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-control-placeholder-on-control-bg`, mode, label: 'Input/selector placeholder on control surface', fg: f.textMuted, bg: f.controlBg, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-link-surface`, mode, label: 'Interactive link on surface', fg: b.link, bg: f.surface, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-link-selected`, mode, label: 'Interactive/selected label on selected surface', fg: b.primaryText, bg: f.surfaceSelected, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-link-subtle`, mode, label: 'Primary text on primary subtle tint', fg: b.primaryText, bg: b.primarySubtle, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-focus-ring-surface`, mode, label: 'Focus ring on surface', fg: b.focusRing, bg: f.surface, minRatio: 3.0, kind: 'large-text-or-ui' },
    { id: `${mode}-focus-ring-canvas`, mode, label: 'Focus ring on canvas', fg: b.focusRing, bg: f.canvas, minRatio: 3.0, kind: 'large-text-or-ui' },
    { id: `${mode}-focus-ring-elevated`, mode, label: 'Focus ring on elevated surface', fg: b.focusRing, bg: f.surfaceElevated, minRatio: 3.0, kind: 'large-text-or-ui' },

    // Semantic States (fg on state bg + fg on neutral surface + icon on state bg)
    { id: `${mode}-success-badge`, mode, label: 'Success text on success surface', fg: s.success.fg, bg: s.success.bg, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-success-surface`, mode, label: 'Success text on card surface', fg: s.success.fg, bg: f.surface, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-warning-badge`, mode, label: 'Warning text on warning surface', fg: s.warning.fg, bg: s.warning.bg, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-warning-surface`, mode, label: 'Warning text on card surface', fg: s.warning.fg, bg: f.surface, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-error-badge`, mode, label: 'Error text on error surface', fg: s.error.fg, bg: s.error.bg, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-error-surface`, mode, label: 'Error text on card surface', fg: s.error.fg, bg: f.surface, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-info-badge`, mode, label: 'Info text on info surface', fg: s.info.fg, bg: s.info.bg, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-info-surface`, mode, label: 'Info text on card surface', fg: s.info.fg, bg: f.surface, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-neutral-badge`, mode, label: 'Neutral text on neutral surface', fg: s.neutral.fg, bg: s.neutral.bg, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-pending-badge`, mode, label: 'Pending text on pending surface', fg: s.pending.fg, bg: s.pending.bg, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-pending-surface`, mode, label: 'Pending text on card surface', fg: s.pending.fg, bg: f.surface, minRatio: 4.5, kind: 'normal-text' },
    { id: `${mode}-disabled-badge`, mode, label: 'Disabled text on disabled surface (WCAG exempt, kept legible)', fg: s.disabled.fg, bg: s.disabled.bg, minRatio: 3.0, kind: 'disabled-legibility' },
  ];

  return checks.map((c) => {
    const ratio = contrastRatio(c.fg, c.bg);
    return {
      ...c,
      ratio,
      passes: ratio >= c.minRatio,
    };
  });
}

export interface ContextualSurfaceAuditPair {
  id: string;
  mode: ThemeMode;
  control: string;
  context: string;
  fg: string;
  bg: string;
  ratio: number;
  meets3To1Boundary: boolean;
  classification:
    | 'mandatory-ui-boundary-pass'
    | 'mandatory-focus-or-error-pass'
    | 'soft-ocean-resting-border'
    | 'dark-surface-fill-below-3to1-contextual';
  rationale: string;
}

/**
 * Honest contextual non-text contrast audit across actual adjacent Ocean rendering surfaces.
 * Explicitly reports pairs below 3.0:1 (such as soft resting input borders and #2563EB on
 * dark subtle/elevated surfaces) instead of claiming universal application WCAG 1.4.11 pass.
 */
export function auditOceanContextualSurfacePairs(mode: ThemeMode): ContextualSurfaceAuditPair[] {
  const t = OCEAN_SEMANTIC_TOKENS[mode];
  const f = t.foundations;
  const b = t.brand;

  const entries: Array<Omit<ContextualSurfaceAuditPair, 'ratio' | 'meets3To1Boundary'>> = [
    {
      id: `${mode}-ctx-primary-on-surface`,
      mode,
      control: 'Primary filled button (#2563EB)',
      context: `Adjacent to ${mode} card surface (${f.surface})`,
      fg: b.primary,
      bg: f.surface,
      classification: 'mandatory-ui-boundary-pass',
      rationale: 'Primary fill achieves >= 3.0:1 against primary card surface without a resting outline.',
    },
    {
      id: `${mode}-ctx-primary-on-subtle`,
      mode,
      control: 'Primary filled button (#2563EB)',
      context: `Adjacent to ${mode} subtle surface (${f.surfaceSubtle})`,
      fg: b.primary,
      bg: f.surfaceSubtle,
      classification:
        mode === 'dark' ? 'dark-surface-fill-below-3to1-contextual' : 'mandatory-ui-boundary-pass',
      rationale:
        mode === 'dark'
          ? 'Measured 2.89:1 against #182647 (< 3.0:1). Do not claim >=3:1 boundary on dark subtle panels; button remains recognizable via Ocean fill, 5.17:1 white label, and subtle top highlight.'
          : 'Primary fill passes >= 3.0:1 against light subtle surface.',
    },
    {
      id: `${mode}-ctx-primary-on-elevated`,
      mode,
      control: 'Primary filled button (#2563EB)',
      context: `Adjacent to ${mode} elevated surface (${f.surfaceElevated})`,
      fg: b.primary,
      bg: f.surfaceElevated,
      classification:
        mode === 'dark' ? 'dark-surface-fill-below-3to1-contextual' : 'mandatory-ui-boundary-pass',
      rationale:
        mode === 'dark'
          ? 'Measured 2.78:1 against #19294B (< 3.0:1). Documented transparently rather than restoring harsh black outlines; white text (5.17:1) and keyboard focus ring (6.42:1) preserve operability.'
          : 'Primary fill passes >= 3.0:1 against light elevated surface.',
    },
    {
      id: `${mode}-ctx-control-border-resting`,
      mode,
      control: 'Resting Input / Select border',
      context: `Adjacent to ${mode} surface (${f.surface})`,
      fg: f.controlBorder,
      bg: f.surface,
      classification: 'soft-ocean-resting-border',
      rationale:
        'Intentional soft Ocean resting boundary per P04-FIX-01 (< 3.0:1); inputs remain identifiable via label, placeholder (>= 4.5:1), chevron/icon cues, hover refinement, and >= 3.0:1 focus/error rings.',
    },
    {
      id: `${mode}-ctx-secondary-border-resting`,
      mode,
      control: 'Resting Secondary button border',
      context: `Adjacent to ${mode} surface (${f.surface})`,
      fg: b.secondaryBorder,
      bg: f.surface,
      classification: 'soft-ocean-resting-border',
      rationale:
        'Intentional soft Ocean secondary button boundary (< 3.0:1); button text passes AA (>= 4.5:1) and keyboard focus ring passes >= 3.0:1.',
    },
    {
      id: `${mode}-ctx-choice-control-unchecked-surface`,
      mode,
      control: 'Unchecked Checkbox / Radio / Switch',
      context: `Adjacent to ${mode} surface (${f.surface})`,
      fg: f.borderStrong,
      bg: f.surface,
      classification: 'mandatory-ui-boundary-pass',
      rationale: 'Boundary-dependent choice controls strictly maintain >= 3.0:1 in resting unchecked state.',
    },
    {
      id: `${mode}-ctx-choice-control-unchecked-subtle`,
      mode,
      control: 'Unchecked Checkbox / Radio / Switch',
      context: `Adjacent to ${mode} subtle surface (${f.surfaceSubtle})`,
      fg: f.borderStrong,
      bg: f.surfaceSubtle,
      classification: 'mandatory-ui-boundary-pass',
      rationale: 'Boundary-dependent choice controls strictly maintain >= 3.0:1 on subtle panels.',
    },
    {
      id: `${mode}-ctx-choice-control-unchecked-elevated`,
      mode,
      control: 'Unchecked Checkbox / Radio / Switch',
      context: `Adjacent to ${mode} elevated surface (${f.surfaceElevated})`,
      fg: f.borderStrong,
      bg: f.surfaceElevated,
      classification: 'mandatory-ui-boundary-pass',
      rationale: 'Boundary-dependent choice controls strictly maintain >= 3.0:1 on elevated panels.',
    },
    {
      id: `${mode}-ctx-focus-ring-surface`,
      mode,
      control: 'Keyboard focus ring',
      context: `Adjacent to ${mode} surface (${f.surface})`,
      fg: b.focusRing,
      bg: f.surface,
      classification: 'mandatory-focus-or-error-pass',
      rationale: 'Keyboard focus indicator strictly maintains >= 3.0:1 across all surfaces.',
    },
    {
      id: `${mode}-ctx-focus-ring-elevated`,
      mode,
      control: 'Keyboard focus ring',
      context: `Adjacent to ${mode} elevated surface (${f.surfaceElevated})`,
      fg: b.focusRing,
      bg: f.surfaceElevated,
      classification: 'mandatory-focus-or-error-pass',
      rationale: 'Keyboard focus indicator strictly maintains >= 3.0:1 on elevated surfaces.',
    },
    {
      id: `${mode}-ctx-error-border-control`,
      mode,
      control: 'Semantic error border',
      context: `Adjacent to ${mode} control surface (${f.controlBg})`,
      fg: f.controlBorderError,
      bg: f.controlBg,
      classification: 'mandatory-focus-or-error-pass',
      rationale: 'Semantic error state strictly maintains >= 3.0:1 paired with inline Persian error text.',
    },
    {
      id: `${mode}-ctx-active-indicator-surface`,
      mode,
      control: 'Active selection & module indicator',
      context: `Adjacent to ${mode} surface (${f.surface})`,
      fg: b.selectionIndicator,
      bg: f.surface,
      classification: 'mandatory-ui-boundary-pass',
      rationale: 'Active navigation and tab indicator strictly maintains >= 3.0:1.',
    },
  ];

  return entries.map((entry) => {
    const ratio = contrastRatio(entry.fg, entry.bg);
    return {
      ...entry,
      ratio,
      meets3To1Boundary: ratio >= 3.0,
    };
  });
}
