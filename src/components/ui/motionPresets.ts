/**
 * TADBIR Comprehensive — Canonical Ocean Motion System (TADBIR-UX-P05)
 *
 * Single authoritative timing, easing, and component transition contract for
 * both `motion/react` components and CSS custom properties in `src/index.css`.
 *
 * Design discipline:
 * - Calm, restrained, enterprise-grade feedback — zero spring bounce or decorative flourish.
 * - Compositor-friendly `opacity` and `transform` transitions wherever possible.
 * - Ordinary route transitions do NOT block interaction or animate full page mounts.
 * - `prefers-reduced-motion: reduce` is enforced globally via `<MotionConfig reducedMotion="user">`
 *   plus component-level `useReducedMotion()` guards and CSS media rules.
 */

export const OCEAN_MOTION_DURATIONS_MS = {
  /** Subtle pointer hover feedback on controls & rows */
  hover: 120,
  /** Button press/state and control focus/border feedback */
  control: 140,
  /** Select, combobox, date/time picker, and anchored popover panels */
  select: 150,
  /** Tooltip enter/exit transition duration (distinct from tooltipOpenDelay) */
  tooltip: 120,
  /** Pointer/focus dwell delay before showing a tooltip (NOT a transition duration) */
  tooltipOpenDelay: 350,
  /** Immediate tooltip dismissal delay */
  tooltipCloseDelay: 0,
  /** Active tab indicator glide */
  tabIndicator: 160,
  /** Toast notification enter/exit */
  toast: 180,
  /** Modal/drawer backdrop fade */
  dialogBackdrop: 180,
  /** Dialog panel enter/exit */
  dialog: 200,
  /** Slide-over drawer and mobile navigation drawer */
  drawer: 220,
  /** Desktop sidebar collapse/expand width transition */
  sidebar: 220,
  /** Sidebar nested group expand/collapse */
  accordion: 180,
} as const;

export type OceanMotionDurationKey = keyof typeof OCEAN_MOTION_DURATIONS_MS;

/** Canonical cubic-bezier curves (calm deceleration, zero overshoot). */
export const OCEAN_EASE_STANDARD = [0.2, 0, 0, 1] as const;
export const OCEAN_EASE_ENTER = [0.16, 1, 0.3, 1] as const;
export const OCEAN_EASE_EXIT = [0.4, 0, 1, 1] as const;

export const OCEAN_EASE_CSS = {
  standard: 'cubic-bezier(0.2, 0, 0, 1)',
  enter: 'cubic-bezier(0.16, 1, 0.3, 1)',
  exit: 'cubic-bezier(0.4, 0, 1, 1)',
} as const;

/**
 * Flattens canonical motion tokens into the exact CSS custom-property map
 * declared in `src/index.css` (`:root`) for automated 1:1 sync tests.
 */
export function flattenOceanMotionTokensToCssVars(): Record<string, string> {
  return {
    '--tadbir-motion-hover': `${OCEAN_MOTION_DURATIONS_MS.hover}ms`,
    '--tadbir-motion-control': `${OCEAN_MOTION_DURATIONS_MS.control}ms`,
    '--tadbir-motion-select': `${OCEAN_MOTION_DURATIONS_MS.select}ms`,
    '--tadbir-motion-tooltip': `${OCEAN_MOTION_DURATIONS_MS.tooltip}ms`,
    '--tadbir-motion-tab': `${OCEAN_MOTION_DURATIONS_MS.tabIndicator}ms`,
    '--tadbir-motion-toast': `${OCEAN_MOTION_DURATIONS_MS.toast}ms`,
    '--tadbir-motion-dialog': `${OCEAN_MOTION_DURATIONS_MS.dialog}ms`,
    '--tadbir-motion-drawer': `${OCEAN_MOTION_DURATIONS_MS.drawer}ms`,
    '--tadbir-motion-sidebar': `${OCEAN_MOTION_DURATIONS_MS.sidebar}ms`,
    '--tadbir-ease-standard': OCEAN_EASE_CSS.standard,
    '--tadbir-ease-enter': OCEAN_EASE_CSS.enter,
    '--tadbir-ease-exit': OCEAN_EASE_CSS.exit,
  };
}

const sec = (ms: number) => ms / 1000;

/* ==================== Canonical Component Motion Presets ==================== */

/** Standard floating menu / popover transition (150ms, no harsh scaling). */
export const OCEAN_POPOVER_MOTION = {
  initial: { opacity: 0, y: -4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -3 },
  transition: { duration: sec(OCEAN_MOTION_DURATIONS_MS.select), ease: OCEAN_EASE_ENTER },
};

/** Placement-aware anchored dropdown transition for Select, Combobox, Date/Time Pickers (150ms). */
export function getOceanAnchoredPopoverMotion(placement: 'top' | 'bottom' = 'bottom') {
  const offset = placement === 'top' ? 4 : -4;
  return {
    initial: { opacity: 0, y: offset },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: placement === 'top' ? 2 : -2 },
    transition: { duration: sec(OCEAN_MOTION_DURATIONS_MS.select), ease: OCEAN_EASE_ENTER },
  };
}

/** Tooltip transition (120ms, distinct from 350ms hover/focus appearance delay). */
export const OCEAN_TOOLTIP_MOTION = {
  initial: { opacity: 0, y: 2 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 1 },
  transition: { duration: sec(OCEAN_MOTION_DURATIONS_MS.tooltip), ease: OCEAN_EASE_STANDARD },
};

/** Active tab / sidebar pill indicator transition (160ms eased — zero spring bounce). */
export const OCEAN_TAB_INDICATOR_TRANSITION = {
  duration: sec(OCEAN_MOTION_DURATIONS_MS.tabIndicator),
  ease: OCEAN_EASE_STANDARD,
} as const;

/** Dialog & drawer backdrop scrim fade (180ms). */
export const OCEAN_DIALOG_BACKDROP_MOTION = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: sec(OCEAN_MOTION_DURATIONS_MS.dialogBackdrop), ease: OCEAN_EASE_STANDARD },
};

/** Dialog panel entrance/exit (200ms, subtle 8px lift + 0.985 scale — no dramatic zoom). */
export const OCEAN_DIALOG_PANEL_MOTION = {
  initial: { opacity: 0, y: 8, scale: 0.985 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 4, scale: 0.99 },
  transition: { duration: sec(OCEAN_MOTION_DURATIONS_MS.dialog), ease: OCEAN_EASE_ENTER },
};

/** RTL inline-end (left-edge) record detail drawer transition (220ms). */
export const OCEAN_DRAWER_RTL_END_MOTION = {
  initial: { opacity: 0, x: -28 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -20 },
  transition: { duration: sec(OCEAN_MOTION_DURATIONS_MS.drawer), ease: OCEAN_EASE_ENTER },
};

/** RTL inline-start (right-edge) mobile navigation drawer transition (220ms). */
export const OCEAN_DRAWER_RTL_START_MOTION = {
  initial: { x: 280 },
  animate: { x: 0 },
  exit: { x: 280 },
  transition: { duration: sec(OCEAN_MOTION_DURATIONS_MS.drawer), ease: OCEAN_EASE_ENTER },
};

/** Toast notification entrance/exit (180ms). */
export const OCEAN_TOAST_MOTION = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 4 },
  transition: { duration: sec(OCEAN_MOTION_DURATIONS_MS.toast), ease: OCEAN_EASE_ENTER },
};

/** Sidebar accordion expand/collapse transition (180ms). */
export const OCEAN_ACCORDION_MOTION = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: 'auto' },
  exit: { opacity: 0, height: 0 },
  transition: { duration: sec(OCEAN_MOTION_DURATIONS_MS.accordion), ease: OCEAN_EASE_STANDARD },
};

/** Collapsed sidebar flyout menu entering from inline-start in RTL (150ms). */
export const OCEAN_FLYOUT_RTL_MOTION = {
  initial: { opacity: 0, x: 8 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 6 },
  transition: { duration: sec(OCEAN_MOTION_DURATIONS_MS.select), ease: OCEAN_EASE_ENTER },
};

/* ==================== Backward-Compatible Aliases ==================== */

export const SILK_EASE = OCEAN_EASE_STANDARD;
export const POPOVER_TRANSITION = OCEAN_POPOVER_MOTION;
export const MODAL_BACKDROP_TRANSITION = OCEAN_DIALOG_BACKDROP_MOTION;
export const MODAL_PANEL_TRANSITION = OCEAN_DIALOG_PANEL_MOTION;
export const SOFT_SPRING = OCEAN_TAB_INDICATOR_TRANSITION;
export const TACTILE_SPRING = {
  duration: sec(OCEAN_MOTION_DURATIONS_MS.control),
  ease: OCEAN_EASE_STANDARD,
} as const;

/**
 * Deprecated for ordinary route transitions: routes render immediately without
 * blocking exit/enter choreography. Preserved as a zero-delay alias only for
 * backward import compatibility.
 */
export const PAGE_TRANSITION = {
  initial: false as const,
  animate: { opacity: 1 },
  exit: { opacity: 1 },
  transition: { duration: 0 },
};

/* ==================== Refined Signature Motion Presets (Compositor-Only) ==================== */

/** Silky shared-element spring for active Rail, Sidebar, Tab, and Domain pills (zero overshoot wobble). */
export const SPRING_NAV_INDICATOR = {
  type: 'spring' as const,
  stiffness: 480,
  damping: 38,
  mass: 0.72,
};

/** Non-blocking subtle entrance reveal for route content stages (compositor-only opacity + y). */
export const ROUTE_STAGE_MOTION = {
  initial: { opacity: 0, y: 7 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.2, ease: OCEAN_EASE_ENTER },
};

/** Fluid cascading container for Home cockpit, Launcher grid, and overview decks. */
export const STAGGER_CONTAINER_MOTION = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.032,
      delayChildren: 0.02,
    },
  },
};

/** Individual staggered card item (crisp 8px glide + opacity fade). */
export const STAGGER_ITEM_MOTION = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: OCEAN_EASE_ENTER },
  },
};

/** Subtle tactile micro-interaction for clickable cards and module tiles. */
export const TACTILE_CARD_MOTION = {
  whileHover: { y: -2, transition: { duration: 0.14, ease: OCEAN_EASE_STANDARD } },
  whileTap: { scale: 0.988, transition: { duration: 0.1, ease: OCEAN_EASE_STANDARD } },
};

/** Command palette & module launcher dialog entrance. */
export const COMMAND_PANEL_MOTION = {
  initial: { opacity: 0, y: 12, scale: 0.975 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 6, scale: 0.985 },
  transition: { duration: 0.2, ease: OCEAN_EASE_ENTER },
};

