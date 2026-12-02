import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  OCEAN_MOTION_DURATIONS_MS,
  OCEAN_TOOLTIP_MOTION,
} from './motionPresets';

export interface TooltipProps {
  /** Concise Persian/plain text label shown in the tooltip. */
  content: React.ReactNode;
  /** Interactive trigger element (button, link, etc.). */
  children: React.ReactElement;
  /** Preferred side relative to trigger. Automatically flips & clamps inside viewport bounds. */
  side?: 'top' | 'bottom' | 'left' | 'right';
  /** Appearance dwell delay in ms. Default: 240ms. */
  openDelayMs?: number;
  /** Dismissal delay in ms. Default: 0ms. */
  closeDelayMs?: number;
  /** Disables tooltip rendering. */
  disabled?: boolean;
  /** Optional max-width class for rich info tooltips. */
  maxWidthClass?: string;
}

interface TooltipBoxCoords {
  top: number;
  left: number;
  ready: boolean;
}

const VIEWPORT_MARGIN = 12;
const TRIGGER_GAP = 10;

/**
 * Viewport-clamped frosted capsule Tooltip:
 * - Separates fixed positioning wrapper from inner motion.div so Motion's transform
 *   animation NEVER overrides placement coordinates.
 * - Measures real rendered tooltip dimensions in useLayoutEffect and strictly clamps
 *   inside [12px .. innerWidth - 12px] and [12px .. innerHeight - 12px].
 */
export function Tooltip({
  content,
  children,
  side = 'top',
  openDelayMs = Math.min(240, OCEAN_MOTION_DURATIONS_MS.tooltipOpenDelay),
  closeDelayMs = OCEAN_MOTION_DURATIONS_MS.tooltipCloseDelay,
  disabled = false,
  maxWidthClass = 'max-w-[260px]',
}: TooltipProps) {
  const tooltipId = useId();
  const triggerWrapRef = useRef<HTMLSpanElement>(null);
  const tooltipElRef = useRef<HTMLDivElement>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<TooltipBoxCoords>({ top: -9999, left: -9999, ready: false });

  const clearTimers = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const computeCoords = useCallback(() => {
    const triggerEl = triggerWrapRef.current;
    if (!triggerEl || typeof window === 'undefined') return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const tipRect = tooltipElRef.current?.getBoundingClientRect();
    const tipWidth = tipRect && tipRect.width > 0 ? tipRect.width : 150;
    const tipHeight = tipRect && tipRect.height > 0 ? tipRect.height : 34;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let resolvedSide = side;
    if (side === 'left' && triggerRect.left - TRIGGER_GAP - tipWidth < VIEWPORT_MARGIN) {
      resolvedSide = triggerRect.right + TRIGGER_GAP + tipWidth <= vw - VIEWPORT_MARGIN ? 'right' : 'bottom';
    } else if (side === 'right' && triggerRect.right + TRIGGER_GAP + tipWidth > vw - VIEWPORT_MARGIN) {
      resolvedSide = triggerRect.left - TRIGGER_GAP - tipWidth >= VIEWPORT_MARGIN ? 'left' : 'bottom';
    } else if (side === 'top' && triggerRect.top - TRIGGER_GAP - tipHeight < VIEWPORT_MARGIN) {
      resolvedSide = 'bottom';
    } else if (side === 'bottom' && triggerRect.bottom + TRIGGER_GAP + tipHeight > vh - VIEWPORT_MARGIN) {
      resolvedSide = 'top';
    }

    let rawTop = 0;
    let rawLeft = 0;

    if (resolvedSide === 'left') {
      rawLeft = triggerRect.left - TRIGGER_GAP - tipWidth;
      rawTop = triggerRect.top + (triggerRect.height - tipHeight) / 2;
    } else if (resolvedSide === 'right') {
      rawLeft = triggerRect.right + TRIGGER_GAP;
      rawTop = triggerRect.top + (triggerRect.height - tipHeight) / 2;
    } else if (resolvedSide === 'top') {
      rawLeft = triggerRect.left + (triggerRect.width - tipWidth) / 2;
      rawTop = triggerRect.top - TRIGGER_GAP - tipHeight;
    } else {
      rawLeft = triggerRect.left + (triggerRect.width - tipWidth) / 2;
      rawTop = triggerRect.bottom + TRIGGER_GAP;
    }

    const clampedLeft = Math.max(
      VIEWPORT_MARGIN,
      Math.min(vw - tipWidth - VIEWPORT_MARGIN, rawLeft)
    );
    const clampedTop = Math.max(
      VIEWPORT_MARGIN,
      Math.min(vh - tipHeight - VIEWPORT_MARGIN, rawTop)
    );

    setCoords({ top: Math.round(clampedTop), left: Math.round(clampedLeft), ready: true });
  }, [side]);

  const scheduleOpen = useCallback(
    (immediate = false) => {
      if (disabled) return;
      clearTimers();
      if (immediate || openDelayMs <= 0) {
        setOpen(true);
        return;
      }
      openTimerRef.current = window.setTimeout(() => {
        setOpen(true);
      }, openDelayMs);
    },
    [disabled, clearTimers, openDelayMs]
  );

  const scheduleClose = useCallback(() => {
    clearTimers();
    if (closeDelayMs <= 0) {
      setOpen(false);
      return;
    }
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, closeDelayMs);
  }, [clearTimers, closeDelayMs]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    computeCoords();
    const rafId = window.requestAnimationFrame(computeCoords);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, content, computeCoords]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearTimers();
        setOpen(false);
      }
    };
    const onScrollOrResize = () => computeCoords();
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, computeCoords, clearTimers]);

  const childProps = children.props as {
    'aria-describedby'?: string;
  };
  const mergedDescribedBy = open
    ? [childProps['aria-describedby'], tooltipId].filter(Boolean).join(' ')
    : childProps['aria-describedby'];

  const triggerNode = React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
    'aria-describedby': mergedDescribedBy || undefined,
  });

  const portal =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && !disabled && (
              <div
                ref={tooltipElRef}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  zIndex: 10000,
                  visibility: coords.ready ? 'visible' : 'hidden',
                }}
                className="pointer-events-none"
              >
                <motion.div
                  id={tooltipId}
                  role="tooltip"
                  dir="rtl"
                  {...OCEAN_TOOLTIP_MOTION}
                  className={`${maxWidthClass} px-3.5 py-2 rounded-[12px] bg-[#0F172A]/94 dark:bg-[#1E293B]/96 backdrop-blur-xl text-white text-[12px] font-medium leading-relaxed shadow-[0_12px_28px_-8px_rgba(15,23,42,0.45)] whitespace-normal`}
                >
                  {content}
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <span
      ref={triggerWrapRef}
      className="inline-flex"
      onMouseEnter={() => scheduleOpen(false)}
      onMouseLeave={scheduleClose}
      onFocusCapture={() => scheduleOpen(false)}
      onBlurCapture={scheduleClose}
    >
      {triggerNode}
      {portal}
    </span>
  );
}
