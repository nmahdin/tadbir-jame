import React, { useEffect, useId } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { MODAL_BACKDROP_TRANSITION, MODAL_PANEL_TRANSITION } from './motionPresets';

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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          {...MODAL_BACKDROP_TRANSITION}
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#171F2E]/35 dark:bg-black/60 backdrop-blur-[3px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            {...MODAL_PANEL_TRANSITION}
            className={`w-full ${SIZE_MAP[size]} bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] rounded-[20px] sm:rounded-[24px] shadow-[0_24px_60px_-12px_rgba(23,31,46,0.24)] dark:shadow-[0_28px_70px_-12px_rgba(0,0,0,0.65)] flex flex-col max-h-[92vh] sm:max-h-[90vh] overflow-hidden`}
          >
            <div className="flex items-start justify-between gap-3 sm:gap-4 px-4 py-3.5 sm:px-6 sm:py-5 border-b border-[var(--tadbir-border-subtle)]">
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
                className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] transition-colors active:scale-95 motion-reduce:active:scale-100 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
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
    </AnimatePresence>
  );
}
