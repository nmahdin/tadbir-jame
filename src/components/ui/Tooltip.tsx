import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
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
  /** Preferred side relative to trigger. Automatically flips when near viewport edges. */
  side?: 'top' | 'bottom';
  /** Appearance dwell delay in ms (distinct from 120ms fade transition duration). Default: 350ms. */
  openDelayMs?: number;
  /** Dismissal delay in ms. Default: 0ms. */
  closeDelayMs?: number;
  /** Disables tooltip rendering. */
  disabled?: boolean;
}

interface TooltipCoords {
  top: number;
  left: number;
  placement: 'top' | 'bottom';
}

/**
 * Canonical Ocean Tooltip (TADBIR-UX-P05):
 * - Separates appearance dwell delay (default 350ms) from transition duration (120ms).
 * - Supports both pointer hover and keyboard focus.
 * - Dismisses immediately on Escape without dismissing parent dialogs.
 * - Renders via portal with `pointer-events-none` so it can never block clicks.
 */
export function Tooltip({
  content,
  children,
  side = 'top',
  openDelayMs = OCEAN_MOTION_DURATIONS_MS.tooltipOpenDelay,
  closeDelayMs = OCEAN_MOTION_DURATIONS_MS.tooltipCloseDelay,
  disabled = false,
}: TooltipProps) {
  const tooltipId = useId();
  const triggerWrapRef = useRef<HTMLSpanElement>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);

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

  const updatePosition = useCallback(() => {
    const el = triggerWrapRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const gap = 8;
    const estHeight = 34;
    const preferTop = side === 'top';
    const placement: 'top' | 'bottom' =
      preferTop && rect.top >= estHeight + gap + 8
        ? 'top'
        : !preferTop && window.innerHeight - rect.bottom >= estHeight + gap + 8
          ? 'bottom'
          : rect.top >= window.innerHeight - rect.bottom
            ? 'top'
            : 'bottom';

    const centerX = rect.left + rect.width / 2;
    const clampedLeft = Math.max(16, Math.min(window.innerWidth - 16, centerX));
    const top = placement === 'top' ? rect.top - gap : rect.bottom + gap;
    setCoords({ top, left: clampedLeft, placement });
  }, [side]);

  const scheduleOpen = useCallback(
    (immediate = false) => {
      if (disabled) return;
      clearTimers();
      if (immediate || openDelayMs <= 0) {
        updatePosition();
        setOpen(true);
        return;
      }
      openTimerRef.current = window.setTimeout(() => {
        updatePosition();
        setOpen(true);
      }, openDelayMs);
    },
    [disabled, clearTimers, openDelayMs, updatePosition]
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

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearTimers();
        setOpen(false);
      }
    };
    const onScrollOrResize = () => updatePosition();
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, updatePosition, clearTimers]);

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
            {open && !disabled && coords && (
              <motion.div
                id={tooltipId}
                role="tooltip"
                dir="rtl"
                {...OCEAN_TOOLTIP_MOTION}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  transform:
                    coords.placement === 'top'
                      ? 'translate(-50%, -100%)'
                      : 'translate(-50%, 0%)',
                  zIndex: 10000,
                }}
                className="pointer-events-none max-w-[260px] px-2.5 py-1.5 rounded-[10px] bg-[#0F172A] dark:bg-[#1E293B] text-white text-[12px] font-medium leading-snug border border-white/10 shadow-[0_10px_24px_-8px_rgba(15,23,42,0.45)]"
              >
                {content}
              </motion.div>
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
