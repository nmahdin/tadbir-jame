import { useEffect, useRef } from 'react';

/**
 * Module-scoped stack of currently open modal/drawer overlay tokens.
 * Guarantees deterministic nested overlay dismissal (Escape closes innermost first)
 * and ref-counted body scroll locking so closing a child dialog never unlocks
 * scroll while a parent dialog remains open.
 */
export interface OverlayStackController {
  push: (id: symbol) => number;
  remove: (id: symbol) => number;
  isTopmost: (id: symbol) => boolean;
  size: () => number;
}

export function createOverlayStackController(): OverlayStackController {
  const stack: symbol[] = [];
  return {
    push(id: symbol) {
      const idx = stack.indexOf(id);
      if (idx === -1) stack.push(id);
      return stack.length;
    },
    remove(id: symbol) {
      const idx = stack.indexOf(id);
      if (idx !== -1) stack.splice(idx, 1);
      return stack.length;
    },
    isTopmost(id: symbol) {
      return stack.length > 0 && stack[stack.length - 1] === id;
    },
    size() {
      return stack.length;
    },
  };
}

const globalOverlayStack = createOverlayStackController();
let savedBodyOverflow: string | null = null;

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled]):not([tabindex="-1"])',
  'input:not([disabled]):not([type="hidden"]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  });
}

export interface UseDialogFocusOptions {
  open: boolean;
  onClose: () => void;
  containerRef: React.RefObject<HTMLElement | null>;
  /** Optional explicit element to restore focus to on close; defaults to document.activeElement on open. */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  /** Lock document.body vertical scroll while open. Defaults to true. */
  lockScroll?: boolean;
}

/**
 * Canonical accessibility & keyboard lifecycle hook for Dialogs and Drawers:
 * - Innermost-first Escape handling coordinated with capture-phase popovers (CustomSelect, DatePicker, Combobox)
 * - Keyboard focus trap (Tab / Shift+Tab stays inside active overlay)
 * - Immediate focus restoration on dismissal (never delayed by exit animation)
 * - Ref-counted body scroll locking for safe nested overlays and rapid open/close
 */
export function useDialogFocus({
  open,
  onClose,
  containerRef,
  returnFocusRef,
  lockScroll = true,
}: UseDialogFocusOptions): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const previousFocusRef = useRef<HTMLElement | null>(null);
  const overlayTokenRef = useRef<symbol | null>(null);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const token = Symbol('tadbir-overlay');
    overlayTokenRef.current = token;
    const prevSize = globalOverlayStack.size();
    globalOverlayStack.push(token);

    if (lockScroll && prevSize === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // Move focus into the dialog if focus isn't already inside it (e.g. autoFocus input)
    const rafId = window.requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container) return;
      if (container.contains(document.activeElement)) return;
      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0].focus({ preventScroll: true });
      } else {
        container.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!globalOverlayStack.isTopmost(token)) return;

      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab') {
        const container = containerRef.current;
        if (!container) return;
        const focusables = getFocusableElements(container);
        if (focusables.length === 0) {
          e.preventDefault();
          container.focus({ preventScroll: true });
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || !container.contains(active) || active === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (!active || !container.contains(active) || active === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);

      const remaining = globalOverlayStack.remove(token);
      overlayTokenRef.current = null;

      if (lockScroll && remaining === 0 && savedBodyOverflow !== null) {
        document.body.style.overflow = savedBodyOverflow;
        savedBodyOverflow = null;
      }

      // Restore focus immediately so keyboard users never lose context during exit transition
      const targetToRestore = returnFocusRef?.current ?? previousFocusRef.current;
      if (targetToRestore && document.contains(targetToRestore)) {
        window.requestAnimationFrame(() => {
          if (document.contains(targetToRestore)) {
            targetToRestore.focus({ preventScroll: true });
          }
        });
      }
    };
  }, [open, containerRef, returnFocusRef, lockScroll]);
}
