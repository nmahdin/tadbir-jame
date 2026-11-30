import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  PackageOpen,
  X,
} from 'lucide-react';
import type { ToastItem } from '../../services/store';
import {
  OCEAN_EASE_STANDARD,
  OCEAN_TOAST_MOTION,
} from './motionPresets';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_TEXT_STYLES: Record<StatusTone, string> = {
  success: 'text-[var(--tadbir-success-fg)]',
  warning: 'text-[var(--tadbir-warning-fg)]',
  danger: 'text-[var(--tadbir-error-fg)]',
  info: 'text-[var(--tadbir-info-fg)]',
  neutral: 'text-[var(--tadbir-neutral-fg)]',
};

/**
 * Clean, zero-pill semantic status indicator combining restrained color + explicit icon + text label.
 */
export function StatusText({
  tone,
  label,
  className = '',
}: {
  tone: StatusTone;
  label: string;
  className?: string;
}) {
  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? AlertTriangle
        : tone === 'danger'
          ? AlertCircle
          : tone === 'info'
            ? Clock
            : Info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium whitespace-nowrap ${TONE_TEXT_STYLES[tone]} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

/**
 * Slim animated top progress bar shown during route transitions or async refreshes.
 */
export function TopProgressBar({ active }: { active: boolean }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          role="progressbar"
          aria-label="در حال بارگذاری صفحه"
          initial={prefersReducedMotion ? { opacity: 0 } : { scaleX: 0, opacity: 1 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { scaleX: 0.92, opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { scaleX: 1, opacity: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0.08 }
              : { duration: 0.18, ease: OCEAN_EASE_STANDARD }
          }
          style={{ transformOrigin: 'right center' }}
          className="fixed top-0 inset-x-0 h-[3px] bg-gradient-to-l from-[#2563EB] via-[#3B82F6] to-[#60A5FA] z-50 pointer-events-none"
        />
      )}
    </AnimatePresence>
  );
}

export function InlineLoadingBar({ label = 'در حال همگام‌سازی داده‌ها...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 text-[12.5px] text-[var(--tadbir-info-fg)] bg-[var(--tadbir-info-bg)] border border-[var(--tadbir-info-border)] rounded-xl px-3 py-1.5"
    >
      <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-2xl bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] flex items-center justify-center mb-3.5">
        {icon ?? <PackageOpen className="w-5 h-5" />}
      </div>
      <h3 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">{title}</h3>
      <p className="text-[13px] text-[var(--tadbir-text-muted)] mt-1 max-w-md">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ContentLoadingOverlay({
  active,
  label = 'در حال بارگذاری و همگام‌سازی...',
}: {
  active: boolean;
  label?: string;
}) {
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={{ duration: 0.15, ease: OCEAN_EASE_STANDARD }}
          className="absolute inset-0 z-20 bg-[var(--tadbir-glass-surface)] backdrop-blur-md flex flex-col items-center justify-center gap-3 rounded-2xl"
        >
          <div className="w-11 h-11 rounded-2xl bg-[var(--tadbir-info-bg)] border border-[var(--tadbir-info-border)] flex items-center justify-center text-[var(--tadbir-info-icon)] shadow-xs">
            <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          </div>
          <p className="text-[12.5px] font-medium text-[var(--tadbir-info-fg)]">{label}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div aria-busy="true" aria-label="در حال بارگذاری جدول" className="divide-y divide-[var(--tadbir-border-subtle)]">
      <div className="flex items-center gap-4 px-5 h-10 bg-[var(--tadbir-glass-subtle)]">
        {Array.from({ length: columns }).map((_, idx) => (
          <div
            key={idx}
            className="h-2.5 rounded-md woodsy-skeleton flex-1"
            style={{ maxWidth: idx === 0 ? '140px' : '84px' }}
          />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="flex items-center gap-4 px-5 h-[56px]">
          <div className="w-8 h-8 rounded-xl woodsy-skeleton shrink-0" />
          {Array.from({ length: columns }).map((__, cIdx) => (
            <div
              key={cIdx}
              className="h-3.5 rounded-lg woodsy-skeleton flex-1"
              style={{
                maxWidth: cIdx === 0 ? '210px' : '116px',
                animationDelay: `${(rIdx * 60 + cIdx * 30) % 300}ms`,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function RoleMatrixSkeleton() {
  return (
    <div aria-busy="true" aria-label="در حال بارگذاری ماتریس مجوزها" className="woodsy-card p-5 space-y-4">
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--tadbir-border-subtle)]">
        <div className="space-y-2">
          <div className="h-4 w-48 rounded-lg woodsy-skeleton" />
          <div className="h-3 w-72 rounded-md woodsy-skeleton" />
        </div>
        <div className="h-9 w-36 rounded-xl woodsy-skeleton" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-3 items-center py-2">
            <div className="col-span-5 space-y-1.5">
              <div className="h-3.5 w-44 rounded woodsy-skeleton" />
              <div className="h-2.5 w-60 rounded woodsy-skeleton" />
            </div>
            {Array.from({ length: 5 }).map((__, c) => (
              <div key={c} className="col-span-1 flex justify-center">
                <div className="w-5 h-5 rounded-[7px] woodsy-skeleton" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CmsSectionSkeleton() {
  return (
    <div aria-busy="true" aria-label="در حال بارگذاری محتوای CMS" className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="woodsy-card p-4 flex items-center gap-4">
            <div className="w-24 h-20 rounded-xl woodsy-skeleton shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 rounded-lg woodsy-skeleton" />
              <div className="h-3 w-full rounded woodsy-skeleton" />
              <div className="h-3 w-1/2 rounded woodsy-skeleton" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PricingMatrixSkeleton() {
  return (
    <div aria-busy="true" aria-label="در حال بارگذاری ماتریس قیمت‌گذاری" className="woodsy-card overflow-hidden">
      <TableSkeleton rows={6} columns={6} />
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div aria-busy="true" aria-label="در حال بارگذاری نمودار" className="p-5 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-4 w-44 rounded-lg woodsy-skeleton" />
          <div className="h-3 w-64 rounded-lg woodsy-skeleton" />
        </div>
        <div className="h-9 w-40 rounded-xl woodsy-skeleton" />
      </div>
      <div className="h-[240px] rounded-xl woodsy-skeleton" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="در حال بارگذاری داشبورد" className="space-y-6">
      <div className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="p-5 space-y-2.5">
            <div className="h-3 w-28 rounded-md woodsy-skeleton" />
            <div className="h-6 w-36 rounded-lg woodsy-skeleton" />
            <div className="h-3 w-24 rounded-md woodsy-skeleton" />
          </div>
        ))}
      </div>
      <div className="woodsy-card">
        <ChartSkeleton />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 woodsy-card overflow-hidden">
          <TableSkeleton rows={4} columns={4} />
        </div>
        <div className="lg:col-span-5 woodsy-card overflow-hidden">
          <TableSkeleton rows={4} columns={2} />
        </div>
      </div>
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="در حال بارگذاری جزئیات" className="space-y-6">
      <div className="woodsy-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2.5">
            <div className="h-5 w-52 rounded-lg woodsy-skeleton" />
            <div className="h-3.5 w-80 rounded-lg woodsy-skeleton" />
          </div>
          <div className="h-10 w-32 rounded-xl woodsy-skeleton" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-3 border-t border-[var(--tadbir-border-subtle)]">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-20 rounded woodsy-skeleton" />
              <div className="h-5 w-28 rounded woodsy-skeleton" />
            </div>
          ))}
        </div>
      </div>
      <div className="woodsy-card overflow-hidden">
        <TableSkeleton rows={5} columns={4} />
      </div>
    </div>
  );
}

export function MediaGridSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="در حال بارگذاری کتابخانه فایل‌ها"
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 p-5"
    >
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="border border-[var(--tadbir-border-subtle)] rounded-2xl overflow-hidden bg-[var(--tadbir-glass-surface)]">
          <div className="aspect-square woodsy-skeleton" />
          <div className="p-3 space-y-2">
            <div className="h-3.5 w-3/4 rounded woodsy-skeleton" />
            <div className="h-3 w-1/2 rounded woodsy-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorBanner({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] rounded-2xl px-4 py-3.5 flex items-start justify-between gap-4"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-[var(--tadbir-error-icon)] mt-0.5 shrink-0" />
        <div>
          <p className="text-[13.5px] font-medium text-[var(--tadbir-error-fg)]">{title}</p>
          <p className="text-[12.5px] text-[var(--tadbir-error-fg)]/90 mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-[12.5px] font-medium text-[var(--tadbir-error-fg)] underline underline-offset-4 hover:opacity-80 shrink-0 cursor-pointer"
        >
          تلاش مجدد
        </button>
      )}
    </div>
  );
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-live="polite"
      className="fixed bottom-16 left-3.5 sm:bottom-20 sm:left-5 z-50 flex flex-col gap-2.5 w-[368px] max-w-[calc(100vw-1.75rem)] pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const iconColor =
            toast.tone === 'success'
              ? 'text-[var(--tadbir-success-icon)]'
              : toast.tone === 'error'
                ? 'text-[var(--tadbir-error-icon)]'
                : toast.tone === 'warning'
                  ? 'text-[var(--tadbir-warning-icon)]'
                  : 'text-[var(--tadbir-info-icon)]';

          return (
            <motion.div
              key={toast.id}
              layout={!prefersReducedMotion}
              {...OCEAN_TOAST_MOTION}
              className="pointer-events-auto ocean-glass-overlay rounded-2xl px-4 py-3.5 flex items-start gap-3"
            >
              <span className={`mt-0.5 shrink-0 ${iconColor}`}>
                {toast.tone === 'success' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : toast.tone === 'error' ? (
                  <AlertCircle className="w-4 h-4" />
                ) : toast.tone === 'warning' ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : (
                  <Info className="w-4 h-4" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)]">{toast.title}</p>
                {toast.description && (
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 leading-relaxed">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="بستن اعلان"
                className="text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] p-0.5 rounded-lg hover:bg-[var(--tadbir-surface-hover)] transition-colors duration-[120ms] motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
