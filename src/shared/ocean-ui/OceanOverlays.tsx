import React, { useId, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, Lock, ServerOff, X } from 'lucide-react';
import { OceanButton } from './OceanPrimitives';
import type { ToastItem } from '../../core/context/TadbirContext';
import {
  OCEAN_DIALOG_BACKDROP_MOTION,
  OCEAN_DIALOG_PANEL_MOTION,
  OCEAN_DRAWER_RTL_END_MOTION,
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

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          {...OCEAN_DIALOG_BACKDROP_MOTION}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#171F2E]/35 dark:bg-black/60 backdrop-blur-[3px]"
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            {...OCEAN_DIALOG_PANEL_MOTION}
            className={`w-full ${maxWidthClass} rounded-[20px] sm:rounded-[24px] ocean-glass-overlay overflow-hidden outline-none`}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--tadbir-border-subtle)]">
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
                className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[var(--tadbir-text-muted)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)] transition-colors duration-[120ms] motion-reduce:transition-none cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-[72vh] overflow-y-auto">{children}</div>
            {footer && (
              <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)]">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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

/* ==================== Animated Slide-Over Record Drawer ==================== */

export const OceanDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, subtitle, children, footer }) => {
  const titleId = useId();
  const drawerRef = useRef<HTMLElement>(null);

  useDialogFocus({
    open,
    onClose,
    containerRef: drawerRef,
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          {...OCEAN_DIALOG_BACKDROP_MOTION}
          className="fixed inset-0 z-50 flex justify-end bg-[#171F2E]/35 dark:bg-black/60 backdrop-blur-[3px]"
        >
          <div className="flex-1" onMouseDown={onClose} aria-hidden="true" />
          <motion.aside
            ref={drawerRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            {...OCEAN_DRAWER_RTL_END_MOTION}
            className="w-full max-w-lg h-full ocean-glass-overlay border-y-0 border-l-0 flex flex-col outline-none"
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--tadbir-border-subtle)] shrink-0">
              <div className="min-w-0">
                <h2 id={titleId} className="text-[16px] font-bold text-[var(--tadbir-text-primary)] truncate">{title}</h2>
                {subtitle && (
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 truncate">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن پنل جزئیات"
                className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[var(--tadbir-text-muted)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)] transition-colors duration-[120ms] motion-reduce:transition-none cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">{children}</div>
            {footer && (
              <div className="px-5 py-3.5 border-t border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] flex items-center justify-end gap-2 shrink-0">
                {footer}
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* ==================== Truthful Backend Notice ==================== */

export const OceanBackendNotice: React.FC<{
  endpoint: string;
  compact?: boolean;
}> = ({ endpoint, compact = false }) => (
  <div
    className={`woodsy-card flex items-start gap-2.5 text-[12px] text-[var(--ocean-ink-secondary)] ${
      compact ? 'px-4 py-3' : 'px-4 py-3.5'
    }`}
  >
    <ServerOff className="w-4 h-4 text-[var(--ocean-primary)] shrink-0 mt-0.5" />
    <div className="min-w-0 flex-1 leading-relaxed">
      <span className="font-semibold text-[var(--ocean-ink)]">
        حالت آداپتور توسعه (عدم اتصال مستقیم به Laravel API):
      </span>{' '}
      ساختار داده‌های مرجع نمایش داده می‌شود؛ ثبت تغییرات، پرداخت‌ها و فعال‌سازی اشتراک فقط پس از اتصال به اندپوینت{' '}
      <code dir="ltr" className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--ocean-panel)] border border-[var(--ocean-border)]">
        {endpoint}
      </code>{' '}
      تأیید می‌شود.
    </div>
  </div>
);

/* ==================== Standard Empty / Forbidden / Skeleton States ==================== */

export const OceanEmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-2xl border border-dashed border-[var(--ocean-border-strong)] bg-[var(--ocean-panel)] px-6 py-10 text-center space-y-2.5">
    <p className="text-[14.5px] font-semibold text-[var(--ocean-ink)]">{title}</p>
    <p className="text-[12.5px] text-[var(--ocean-ink-muted)] max-w-md mx-auto leading-relaxed">
      {description}
    </p>
    {action && <div className="pt-2">{action}</div>}
  </div>
);

export const OceanForbiddenState: React.FC<{
  title?: string;
  permissionKey?: string;
  description?: string;
  action?: React.ReactNode;
}> = ({
  title = 'دسترسی به این بخش برای نقش فعلی مجاز نیست',
  permissionKey,
  description = 'مجوز مورد نیاز توسط سرور بک‌اند برای حساب کاربری شما در این محدوده تأیید نشده است.',
  action,
}) => (
  <div className="rounded-[22px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-6 py-10 text-center space-y-2.5">
    <div className="w-10 h-10 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-error-border)] text-[var(--tadbir-error-icon)] flex items-center justify-center mx-auto">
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
  </div>
);

export const OceanSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-2.5" aria-busy="true" aria-label="در حال بارگذاری">
    {Array.from({ length: rows }).map((_, idx) => (
      <div key={idx} className="h-11 rounded-xl ocean-skeleton" />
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
