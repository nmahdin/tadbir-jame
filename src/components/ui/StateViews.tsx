import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
import { SILK_EASE } from './motionPresets';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_TEXT_STYLES: Record<StatusTone, string> = {
  success: 'text-[#1D7A56] dark:text-emerald-400',
  warning: 'text-[#A86B14] dark:text-amber-400',
  danger: 'text-[#C23B4B] dark:text-rose-400',
  info: 'text-[#2D6CB5] dark:text-sky-400',
  neutral: 'text-[#5B657A] dark:text-slate-400',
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
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          role="progressbar"
          aria-label="در حال بارگذاری صفحه"
          initial={{ scaleX: 0, opacity: 1 }}
          animate={{ scaleX: 0.92, opacity: 1 }}
          exit={{ scaleX: 1, opacity: 0 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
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
      className="inline-flex items-center gap-2 text-[12.5px] text-[#2563EB] dark:text-blue-300 bg-[#EFF6FF] dark:bg-blue-500/15 border border-[#BFDBFE] dark:border-blue-500/30 rounded-xl px-3 py-1.5"
    >
      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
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
      <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 flex items-center justify-center mb-3.5">
        {icon ?? <PackageOpen className="w-5 h-5" />}
      </div>
      <h3 className="text-[14.5px] font-semibold text-[#0F172A] dark:text-slate-100">{title}</h3>
      <p className="text-[13px] text-[#64748B] dark:text-slate-400 mt-1 max-w-md">{description}</p>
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
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="absolute inset-0 z-20 bg-white/75 dark:bg-[#0D1528]/75 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 rounded-2xl"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] dark:bg-blue-500/20 border border-[#BFDBFE] dark:border-blue-500/35 flex items-center justify-center text-[#2563EB] dark:text-blue-400 shadow-xs">
            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          </div>
          <p className="text-[12.5px] font-medium text-[#1D4ED8] dark:text-blue-200">{label}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div aria-busy="true" aria-label="در حال بارگذاری جدول" className="divide-y divide-[#EDF0F6] dark:divide-slate-800">
      <div className="flex items-center gap-4 px-5 h-10 bg-[#F7F9FC] dark:bg-[#0F172A]">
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
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#EDF0F6] dark:border-slate-800">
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
      <div className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E8ECF4] dark:divide-slate-800">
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
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-3 border-t border-[#EDF0F6] dark:border-slate-800">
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
        <div key={i} className="border border-[#E8ECF4] dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-[#131C30]">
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
      className="bg-[#FDF1F2] dark:bg-rose-500/12 border border-[#F1CDD2] dark:border-rose-500/30 rounded-2xl px-4 py-3.5 flex items-start justify-between gap-4"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-[#C23B4B] dark:text-rose-400 mt-0.5 shrink-0" />
        <div>
          <p className="text-[13.5px] font-medium text-[#8C2431] dark:text-rose-200">{title}</p>
          <p className="text-[12.5px] text-[#A83240] dark:text-rose-300/90 mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-[12.5px] font-medium text-[#8C2431] dark:text-rose-300 underline underline-offset-4 hover:text-[#661721] dark:hover:text-rose-200 shrink-0 cursor-pointer"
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
  return (
    <div
      aria-live="polite"
      className="fixed bottom-16 left-3.5 sm:bottom-20 sm:left-5 z-50 flex flex-col gap-2.5 w-[368px] max-w-[calc(100vw-1.75rem)] pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const iconColor =
            toast.tone === 'success'
              ? 'text-[#1D7A56]'
              : toast.tone === 'error'
                ? 'text-[#C23B4B]'
                : toast.tone === 'warning'
                  ? 'text-[#D97706]'
                  : 'text-[#2563EB]';

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 14, scale: 0.965 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.965 }}
              transition={{ duration: 0.22, ease: SILK_EASE }}
              className="pointer-events-auto bg-white dark:bg-[#151F33] border border-[#DCE2EE] dark:border-slate-700/80 rounded-2xl px-4 py-3.5 shadow-[0_14px_34px_-8px_rgba(23,31,46,0.18)] dark:shadow-[0_18px_40px_-8px_rgba(0,0,0,0.6)] flex items-start gap-3"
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
                <p className="text-[13px] font-semibold text-[#171F2E] dark:text-slate-100">{toast.title}</p>
                {toast.description && (
                  <p className="text-[12px] text-[#5B657A] dark:text-slate-400 mt-0.5 leading-relaxed">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="بستن اعلان"
                className="text-[#8A94A8] hover:text-[#171F2E] dark:hover:text-slate-200 p-0.5 rounded-lg hover:bg-[#EFF3FA] dark:hover:bg-slate-800 transition-colors cursor-pointer"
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
