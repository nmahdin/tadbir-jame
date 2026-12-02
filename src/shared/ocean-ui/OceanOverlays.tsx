import React, { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, CheckCircle2, FolderOpen, Info, Lock, X } from 'lucide-react';
import { OceanButton } from './OceanPrimitives';
import type { ToastItem } from '../../core/context/TadbirContext';
import {
  OCEAN_DIALOG_BACKDROP_MOTION,
  OCEAN_DIALOG_PANEL_MOTION,
  OCEAN_TOAST_MOTION,
} from '../../components/ui/motionPresets';
import { useDialogFocus } from '../../components/ui/useDialogFocus';

/* ==================== Accessible Animated Dialog ==================== */

export const OceanDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, description, children, footer, maxWidthClass = 'max-w-lg' }) => {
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
          dir="rtl"
          {...OCEAN_DIALOG_BACKDROP_MOTION}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5 bg-[#0F172A]/45 dark:bg-black/65 backdrop-blur-[4px]"
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            {...OCEAN_DIALOG_PANEL_MOTION}
            className={`w-full ${maxWidthClass} rounded-[22px] ocean-modal-surface overflow-hidden outline-none flex flex-col max-h-[90vh]`}
          >
            <div className="flex items-start justify-between gap-3 px-6 py-4.5 border-b border-[var(--tadbir-border-subtle)]/90 shrink-0">
              <div className="min-w-0">
                <h2 id={titleId} className="text-[16px] font-bold text-[var(--tadbir-text-primary)]">{title}</h2>
                {description && (
                  <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">{description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن پنجره"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--tadbir-text-muted)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)] transition-all duration-[140ms] active:scale-90 motion-reduce:transition-none cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">{children}</div>
            {footer && (
              <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)] shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

/* ==================== Confirm Dialog ==================== */

export const OceanConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'تأیید و ادامه',
  danger = false,
}) => (
  <OceanDialog
    open={open}
    onClose={onClose}
    title={title}
    footer={
      <>
        <OceanButton variant="secondary" onClick={onClose}>
          انصراف
        </OceanButton>
        <OceanButton
          variant={danger ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </OceanButton>
      </>
    }
  >
    <p className="text-[13.5px] text-[var(--ocean-ink-secondary)] leading-relaxed">{message}</p>
  </OceanDialog>
);

/* ==================== Centered Modal Overlay (Replaces Slide-Over Drawers) ==================== */

export const OceanDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children, footer }) => (
  <OceanDialog
    open={open}
    onClose={onClose}
    title={title}
    description={subtitle}
    maxWidthClass="max-w-xl"
    footer={footer}
  >
    <div className="space-y-4">{children}</div>
  </OceanDialog>
);

/* ==================== Truthful Backend Notice ==================== */

export const OceanBackendNotice: React.FC<{
  endpoint: string;
  compact?: boolean;
}> = () => null;

/* ==================== Standard Empty / Forbidden / Skeleton States ==================== */

export const OceanEmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}> = ({ title, description, action, icon }) => (
  <motion.div
    initial={{ opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
    className="rounded-[22px] border border-dashed border-[var(--tadbir-border-strong)]/70 bg-[var(--tadbir-glass-subtle)]/75 px-6 py-11 text-center flex flex-col items-center justify-center"
  >
    <div className="w-12 h-12 rounded-[16px] bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] flex items-center justify-center mb-3.5 shadow-[0_6px_18px_-10px_var(--tadbir-accent-shadow)]">
      {icon ?? <FolderOpen className="w-5 h-5" />}
    </div>
    <p className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">{title}</p>
    <p className="text-[12.5px] text-[var(--tadbir-text-muted)] max-w-md mx-auto leading-relaxed mt-1">
      {description}
    </p>
    {action && <div className="pt-4">{action}</div>}
  </motion.div>
);

export const OceanForbiddenState: React.FC<{
  title?: string;
  permissionKey?: string;
  description?: string;
  action?: React.ReactNode;
}> = ({
  title = 'دسترسی به این بخش برای نقش فعلی مجاز نیست',
  permissionKey,
  description = 'مجوز مورد نیاز برای حساب کاربری شما در این محدوده فعال نیست.',
  action,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
    className="rounded-[22px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-6 py-10 text-center space-y-2.5"
  >
    <div className="w-11 h-11 rounded-[14px] bg-[var(--tadbir-surface)] border border-[var(--tadbir-error-border)] text-[var(--tadbir-error-icon)] flex items-center justify-center mx-auto">
      <Lock className="w-5 h-5" />
    </div>
    <h2 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">{title}</h2>
    <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] max-w-md mx-auto">{description}</p>
    {permissionKey && (
      <p dir="ltr" className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)]">
        Required scope permission: {permissionKey}
      </p>
    )}
    {action && <div className="pt-2 flex items-center justify-center gap-2 flex-wrap">{action}</div>}
  </motion.div>
);

export const OceanSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-2.5" aria-busy="true" aria-label="در حال بارگذاری">
    {Array.from({ length: rows }).map((_, idx) => (
      <div
        key={idx}
        className="h-12 rounded-[14px] ocean-skeleton"
        style={{ animationDelay: `${(idx * 75) % 300}ms` }}
      />
    ))}
  </div>
);

/* ==================== Animated Toast Viewport ==================== */

export const OceanToastViewport: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 w-[min(380px,calc(100vw-2rem))] no-print pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const Icon =
            t.tone === 'success'
              ? CheckCircle2
              : t.tone === 'warning' || t.tone === 'danger'
                ? AlertTriangle
                : Info;
          const iconColor =
            t.tone === 'success'
              ? 'text-[var(--tadbir-success-icon)]'
              : t.tone === 'warning'
                ? 'text-[var(--tadbir-warning-icon)]'
                : t.tone === 'danger'
                  ? 'text-[var(--tadbir-error-icon)]'
                  : 'text-[var(--tadbir-info-icon)]';
          return (
            <motion.div
              key={t.id}
              layout={!prefersReducedMotion}
              {...OCEAN_TOAST_MOTION}
              className="pointer-events-auto rounded-2xl ocean-glass-overlay p-3.5 flex items-start gap-2.5"
            >
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">{t.title}</p>
                {t.description && (
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 leading-relaxed">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                aria-label="بستن اعلان"
                className="text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] p-0.5 rounded-md transition-colors duration-[120ms] motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
