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
      if (e.key === 'Escape') {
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
            className={`w-full ${SIZE_MAP[size]} bg-white dark:bg-[#151F33] border border-[#DCE2EE] dark:border-slate-700/80 rounded-2xl sm:rounded-3xl shadow-[0_24px_60px_-12px_rgba(23,31,46,0.24)] dark:shadow-[0_28px_70px_-12px_rgba(0,0,0,0.65)] flex flex-col max-h-[92vh] sm:max-h-[90vh] overflow-hidden`}
          >
            <div className="flex items-start justify-between gap-3 sm:gap-4 px-4 py-3.5 sm:px-6 sm:py-5 border-b border-[#EDF0F6] dark:border-slate-800">
              <div className="min-w-0">
                <h2 id={titleId} className="text-[15.5px] sm:text-[16.5px] font-semibold text-[#171F2E] dark:text-slate-100">
                  {title}
                </h2>
                {subtitle && <p className="text-[12px] sm:text-[12.5px] text-[#5B657A] dark:text-slate-400 mt-0.5">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن پنجره"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-[#6F7A90] hover:text-[#171F2E] hover:bg-[#EFF3FA] dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors active:scale-95 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-4 sm:px-6 sm:py-5 overflow-y-auto flex-1">{children}</div>

            {footer && (
              <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#FAFBFD] dark:bg-[#111A2B] border-t border-[#EDF0F6] dark:border-slate-800 flex flex-wrap items-center justify-end gap-2 sm:gap-2.5">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
