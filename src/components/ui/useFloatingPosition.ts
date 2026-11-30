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
}

export function useFloatingPosition({
  open,
  triggerRef,
  estimatedHeight = 300,
  panelWidth,
  matchTriggerWidth = false,
  align = 'right',
  gap = 6,
}: UseFloatingPositionOptions): FloatingCoords | null {
  const [coords, setCoords] = useState<FloatingCoords | null>(null);

  const compute = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 10;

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

    if (openUpward) {
      setCoords({
        bottom: vh - rect.top + gap,
        left,
        width: matchTriggerWidth || panelWidth !== undefined ? width : undefined,
        maxHeight: Math.max(150, Math.min(360, spaceAbove)),
        placement: 'top',
      });
    } else {
      setCoords({
        top: rect.bottom + gap,
        left,
        width: matchTriggerWidth || panelWidth !== undefined ? width : undefined,
        maxHeight: Math.max(150, Math.min(360, spaceBelow)),
        placement: 'bottom',
      });
    }
  }, [align, estimatedHeight, gap, matchTriggerWidth, panelWidth, triggerRef]);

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
