/**
 * Unified GPU-composited motion presets for Woodsy Toys Admin.
 * Strictly animates compositor properties (transform, opacity) for silky 60fps transitions.
 */

export const SILK_EASE = [0.22, 1, 0.36, 1] as const;

export const SOFT_SPRING = {
  type: 'spring' as const,
  stiffness: 390,
  damping: 32,
  mass: 0.78,
};

export const TACTILE_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 30,
  mass: 0.65,
};

export const PAGE_TRANSITION = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.21, ease: SILK_EASE },
};

export const POPOVER_TRANSITION = {
  initial: { opacity: 0, y: -6, scale: 0.965 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -4, scale: 0.975 },
  transition: { duration: 0.17, ease: SILK_EASE },
};

export const MODAL_BACKDROP_TRANSITION = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.19, ease: 'easeOut' as const },
};

export const MODAL_PANEL_TRANSITION = {
  initial: { opacity: 0, scale: 0.965, y: 12 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.975, y: 8 },
  transition: { duration: 0.23, ease: SILK_EASE },
};
