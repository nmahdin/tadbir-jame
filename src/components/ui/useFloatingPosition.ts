import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';
import { clampFloatingPanelWidth } from './selectHelpers';

export interface FloatingCoords {
  top?: number;
  bottom?: number;
  left: number;
  width?: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

interface UseFloatingPositionOptions {
  open: boolean;
  triggerRef: RefObject<HTMLElement | null>;
  estimatedHeight?: number;
  panelWidth?: number;
  matchTriggerWidth?: boolean;
  align?: 'right' | 'left';
  gap?: number;
  /** Clamp vertical coordinates inside viewport margins for fixed-height popovers (e.g. date/time pickers) */
  clampVertical?: boolean;
}

export function useFloatingPosition({
  open,
  triggerRef,
  estimatedHeight = 300,
  panelWidth,
  matchTriggerWidth = false,
  align = 'right',
  gap = 6,
  clampVertical = false,
}: UseFloatingPositionOptions): FloatingCoords | null {
  const [coords, setCoords] = useState<FloatingCoords | null>(null);

  const compute = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;

    const rawWidth = matchTriggerWidth
      ? Math.max(rect.width, panelWidth ?? 180)
      : panelWidth ?? rect.width;
    const width = clampFloatingPanelWidth(rawWidth, vw, margin);

    // Horizontal alignment (RTL default aligns right edge with trigger right edge)
    let left = align === 'left' ? rect.left : rect.right - width;
    if (left + width > vw - margin) {
      left = vw - width - margin;
    }
    if (left < margin) {
      left = margin;
    }

    const spaceBelow = vh - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const effectiveHeight = Math.min(estimatedHeight, Math.max(180, vh - margin * 2));

    if (openUpward) {
      const rawBottom = vh - rect.top + gap;
      const maxBottom = Math.max(margin, vh - margin - effectiveHeight);
      const bottom =
        clampVertical && spaceAbove < effectiveHeight
          ? Math.max(margin, Math.min(rawBottom, maxBottom))
          : Math.max(margin, rawBottom);
      setCoords({
        bottom,
        left,
        width: matchTriggerWidth || panelWidth !== undefined ? width : undefined,
        maxHeight: Math.max(150, Math.min(clampVertical ? vh - margin * 2 : 360, clampVertical ? vh - margin * 2 : spaceAbove)),
        placement: 'top',
      });
    } else {
      const rawTop = rect.bottom + gap;
      const maxTop = Math.max(margin, vh - margin - effectiveHeight);
      const top =
        clampVertical && spaceBelow < effectiveHeight
          ? Math.max(margin, Math.min(rawTop, maxTop))
          : Math.max(margin, rawTop);
      setCoords({
        top,
        left,
        width: matchTriggerWidth || panelWidth !== undefined ? width : undefined,
        maxHeight: Math.max(150, Math.min(clampVertical ? vh - margin * 2 : 360, clampVertical ? vh - margin * 2 : spaceBelow)),
        placement: 'bottom',
      });
    }
  }, [align, clampVertical, estimatedHeight, gap, matchTriggerWidth, panelWidth, triggerRef]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    compute();
  }, [open, compute]);

  useEffect(() => {
    if (!open) return;
    const onScrollOrResize = () => compute();
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open, compute]);

  return coords;
}
