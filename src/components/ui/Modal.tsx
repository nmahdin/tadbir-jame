import React, { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import {
  OCEAN_DIALOG_BACKDROP_MOTION,
  OCEAN_DIALOG_PANEL_MOTION,
} from './motionPresets';
import { useDialogFocus } from './useDialogFocus';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const SIZE_MAP: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer,
}: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useDialogFocus({
    open,
    onClose,
    containerRef: panelRef,
  });

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="tadbir-modal-backdrop"
          dir="rtl"
          {...OCEAN_DIALOG_BACKDROP_MOTION}
          className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5 bg-[#0F172A]/45 dark:bg-black/65 backdrop-blur-[4px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            {...OCEAN_DIALOG_PANEL_MOTION}
            className={`w-full ${SIZE_MAP[size]} ocean-modal-surface rounded-[20px] sm:rounded-[22px] flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden outline-none`}
          >
            <div className="flex items-start justify-between gap-3 sm:gap-4 px-5 py-4 sm:px-6 sm:py-5 border-b border-[var(--tadbir-border-subtle)]/90">
              <div className="min-w-0">
                <h2 id={titleId} className="text-[15.5px] sm:text-[16.5px] font-semibold text-[var(--tadbir-text-primary)]">
                  {title}
                </h2>
                {subtitle && <p className="text-[12px] sm:text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن پنجره"
                className="w-8.5 h-8.5 rounded-full flex items-center justify-center text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] transition-all duration-[140ms] active:scale-90 motion-reduce:transition-none shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-4 sm:px-6 sm:py-5 overflow-y-auto flex-1">{children}</div>

            {footer && (
              <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[var(--tadbir-surface-subtle)] border-t border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-end gap-2 sm:gap-2.5">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
