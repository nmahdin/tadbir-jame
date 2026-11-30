import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AlertCircle, ChevronDown, Info } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { OceanButton } from './OceanPrimitives';
import { OceanConfirmDialog, OceanDialog, OceanDrawer } from './OceanOverlays';
import { OCEAN_ACCORDION_MOTION } from '../../components/ui/motionPresets';
import type { FormValidationIssue } from './formEngine';

/* ==================== Focus-First-Invalid Helper ==================== */

export function focusFormField(fieldId: string | null | undefined): void {
  if (!fieldId || typeof document === 'undefined') return;
  const attempt = () => {
    const el = document.getElementById(fieldId);
    if (!el) return false;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'center',
    });
    if (typeof (el as HTMLElement).focus === 'function') {
      (el as HTMLElement).focus({ preventScroll: true });
      return true;
    }
    const focusable = el.querySelector<HTMLElement>(
      'input, textarea, select, button, [tabindex]:not([tabindex="-1"])'
    );
    focusable?.focus({ preventScroll: true });
    return Boolean(focusable);
  };

  if (!attempt()) {
    window.requestAnimationFrame(() => {
      window.setTimeout(attempt, 30);
    });
  }
}

/* ==================== Unsaved Changes Guard Hook ==================== */

export function useUnsavedChangesGuard(params: {
  dirty: boolean;
  scopeKey?: string;
  message?: string;
  onScopeChangeReset?: () => void;
}) {
  const {
    dirty,
    scopeKey,
    message = 'تغییرات ذخیره‌نشده در این فرم وجود دارد. در صورت خروج، تغییرات اخیر از بین می‌روند. ادامه می‌دهید؟',
    onScopeChangeReset,
  } = params;

  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const prevScopeRef = useRef<string | undefined>(scopeKey);

  useEffect(() => {
    if (!dirty || typeof window === 'undefined') return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (scopeKey !== undefined && prevScopeRef.current !== scopeKey) {
      prevScopeRef.current = scopeKey;
      setPendingAction(null);
      onScopeChangeReset?.();
    }
  }, [scopeKey, onScopeChangeReset]);

  const guardAction = useCallback(
    (proceed: () => void) => {
      if (!dirty) {
        proceed();
        return;
      }
      setPendingAction(() => proceed);
    },
    [dirty]
  );

  const confirmDiscard = useCallback(() => {
    const fn = pendingAction;
    setPendingAction(null);
    fn?.();
  }, [pendingAction]);

  const cancelDiscard = useCallback(() => {
    setPendingAction(null);
  }, []);

  return {
    pendingConfirmOpen: pendingAction !== null,
    confirmMessage: message,
    guardAction,
    confirmDiscard,
    cancelDiscard,
  };
}

/* ==================== Validation Summary Banner ==================== */

export const OceanFormValidationSummary: React.FC<{
  issues: readonly FormValidationIssue[];
  submitError?: string | null;
  title?: string;
  onIssueClick?: (issue: FormValidationIssue) => void;
}> = ({
  issues,
  submitError,
  title = 'لطفاً خطاهای زیر را پیش از ثبت برطرف کنید:',
  onIssueClick,
}) => {
  const summaryRef = useRef<HTMLDivElement>(null);

  if (issues.length === 0 && !submitError) return null;

  return (
    <div
      ref={summaryRef}
      role="alert"
      aria-live="assertive"
      className="rounded-[14px] border border-[var(--tadbir-error-border)] bg-[var(--tadbir-error-bg)] px-4 py-3 space-y-2"
    >
      <div className="flex items-start gap-2 text-[13px] font-semibold text-[var(--tadbir-error-fg)]">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <span>{submitError && issues.length === 0 ? submitError : title}</span>
      </div>

      {submitError && issues.length > 0 && (
        <p className="text-[12.5px] text-[var(--tadbir-error-fg)] ps-6">{submitError}</p>
      )}

      {issues.length > 0 && (
        <ul className="space-y-1 ps-6 list-disc text-[12.5px] text-[var(--tadbir-error-fg)]">
          {issues.map((issue) => (
            <li key={`${issue.field}-${issue.fieldId}`}>
              <button
                type="button"
                onClick={() => {
                  onIssueClick?.(issue);
                  focusFormField(issue.fieldId);
                }}
                className="text-right underline underline-offset-4 hover:opacity-85 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] rounded"
              >
                <span className="font-semibold">{issue.label}:</span> {issue.message}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/* ==================== Canonical Form Section (Progressive Disclosure Ready) ==================== */

export const OceanFormSection: React.FC<{
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  hasError?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({
  title,
  subtitle,
  badge,
  collapsible = false,
  defaultExpanded = true,
  expanded: controlledExpanded,
  onExpandedChange,
  hasError = false,
  children,
  className = '',
}) => {
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const contentId = useId();
  const prefersReducedMotion = useReducedMotion();

  const isControlled = controlledExpanded !== undefined;
  const isExpanded = (isControlled ? controlledExpanded : internalExpanded) || hasError;

  useEffect(() => {
    if (hasError && !isControlled && !internalExpanded) {
      setInternalExpanded(true);
    }
  }, [hasError, isControlled, internalExpanded]);

  const toggle = () => {
    const next = !isExpanded;
    if (isControlled) onExpandedChange?.(next);
    else setInternalExpanded(next);
  };

  return (
    <section
      className={`rounded-[16px] border ${
        hasError ? 'border-[var(--tadbir-error-border)]' : 'border-[var(--ocean-border)]'
      } bg-[var(--ocean-surface)] p-4 sm:p-5 space-y-4 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] leading-snug">
              {title}
            </h3>
            {badge}
            {hasError && (
              <span className="text-[11px] font-semibold text-[var(--tadbir-error-fg)]">
                (دارای خطای اعتبارسنجی)
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[12px] text-[var(--tadbir-text-muted)] leading-relaxed">{subtitle}</p>
          )}
        </div>

        {collapsible && (
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-controls={contentId}
            onClick={toggle}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-surface-hover)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
          >
            <span>{isExpanded ? 'بستن جزئیات' : 'نمایش گزینه‌های تکمیلی'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                isExpanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {!collapsible ? (
        <div id={contentId}>{children}</div>
      ) : (
        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              id={contentId}
              {...(prefersReducedMotion ? {} : OCEAN_ACCORDION_MOTION)}
              className="overflow-hidden"
            >
              <div className="pt-1">{children}</div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </section>
  );
};

/* ==================== Canonical Form Field Grid (16-20px Rhythm, 1-col Mobile) ==================== */

export const OceanFormGrid: React.FC<{
  columns?: 1 | 2;
  children: React.ReactNode;
  className?: string;
}> = ({ columns = 2, children, className = '' }) => (
  <div
    className={`grid grid-cols-1 ${
      columns === 2 ? 'sm:grid-cols-2' : ''
    } gap-4 sm:gap-5 ${className}`}
  >
    {children}
  </div>
);

/* ==================== Shared Ocean Form (24px Section Rhythm + Validation + Lock) ==================== */

export interface OceanFormProps {
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void | Promise<void>;
  issues?: readonly FormValidationIssue[];
  submitError?: string | null;
  onIssueClick?: (issue: FormValidationIssue) => void;
  submitLabel?: string;
  cancelLabel?: string;
  onCancel?: () => void;
  submitting?: boolean;
  disabled?: boolean;
  dirty?: boolean;
  stickyFooter?: boolean;
  secondaryActions?: React.ReactNode;
  readOnlyNotice?: string;
  children: React.ReactNode;
  className?: string;
}

export const OceanForm: React.FC<OceanFormProps> = ({
  onSubmit,
  issues = [],
  submitError,
  onIssueClick,
  submitLabel = 'ذخیره اطلاعات',
  cancelLabel = 'انصراف',
  onCancel,
  submitting = false,
  disabled = false,
  dirty = false,
  stickyFooter = false,
  secondaryActions,
  readOnlyNotice,
  children,
  className = '',
}) => {
  const localLockRef = useRef(false);

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting || disabled || localLockRef.current) return;
    localLockRef.current = true;
    try {
      await onSubmit(e);
    } finally {
      localLockRef.current = false;
    }
  };

  return (
    <form noValidate onSubmit={handleFormSubmit} className={`space-y-6 ${className}`}>
      {readOnlyNotice && (
        <div className="rounded-[14px] border border-[var(--tadbir-info-border)] bg-[var(--tadbir-info-bg)] px-4 py-3 text-[12.5px] text-[var(--tadbir-info-fg)] flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{readOnlyNotice}</span>
        </div>
      )}

      <OceanFormValidationSummary
        issues={issues}
        submitError={submitError}
        onIssueClick={onIssueClick}
      />

      <div className="space-y-6">{children}</div>

      <div
        className={`flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--tadbir-border-subtle)] ${
          stickyFooter
            ? 'sticky bottom-0 z-20 -mx-4 px-4 py-3.5 sm:-mx-5 sm:px-5 bg-[var(--ocean-surface)]/95 backdrop-blur-md rounded-b-[16px]'
            : ''
        }`}
      >
        <div className="flex items-center gap-2 text-[12px] text-[var(--tadbir-text-muted)]">
          {dirty && (
            <span className="inline-flex items-center gap-1.5 text-[var(--tadbir-warning-fg)] font-medium">
              <span className="w-2 h-2 rounded-full bg-[var(--tadbir-warning-fg)]" aria-hidden="true" />
              تغییرات ذخیره‌نشده دارید
            </span>
          )}
          {secondaryActions}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onCancel && (
            <OceanButton
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={onCancel}
            >
              {cancelLabel}
            </OceanButton>
          )}
          <OceanButton
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={disabled || submitting}
          >
            {submitLabel}
          </OceanButton>
        </div>
      </div>
    </form>
  );
};

/* ==================== Ocean Form Drawer (Contextual Create / Edit with Dirty Guard) ==================== */

export interface OceanFormDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  onSubmit: () => boolean | void | Promise<boolean | void>;
  submitLabel?: string;
  cancelLabel?: string;
  submitting?: boolean;
  disabled?: boolean;
  dirty?: boolean;
  dirtyConfirmMessage?: string;
  issues?: readonly FormValidationIssue[];
  submitError?: string | null;
  onIssueClick?: (issue: FormValidationIssue) => void;
  scopeKey?: string;
  extraFooter?: React.ReactNode;
  children: React.ReactNode;
}

export const OceanFormDrawer: React.FC<OceanFormDrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  onSubmit,
  submitLabel = 'ثبت و ذخیره',
  cancelLabel = 'انصراف',
  submitting = false,
  disabled = false,
  dirty = false,
  dirtyConfirmMessage,
  issues = [],
  submitError,
  onIssueClick,
  scopeKey,
  extraFooter,
  children,
}) => {
  const formId = useId();
  const lockRef = useRef(false);

  const guard = useUnsavedChangesGuard({
    dirty: open && dirty,
    scopeKey,
    message: dirtyConfirmMessage,
    onScopeChangeReset: open ? onClose : undefined,
  });

  const requestClose = useCallback(() => {
    if (submitting) return;
    guard.guardAction(onClose);
  }, [submitting, guard, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || disabled || lockRef.current) return;
    lockRef.current = true;
    try {
      await onSubmit();
    } finally {
      lockRef.current = false;
    }
  };

  return (
    <>
      <OceanDrawer
        open={open}
        onClose={requestClose}
        title={title}
        subtitle={subtitle}
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-[11.5px] text-[var(--tadbir-text-muted)]">
              {dirty && (
                <span className="inline-flex items-center gap-1.5 text-[var(--tadbir-warning-fg)] font-medium">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[var(--tadbir-warning-fg)]"
                    aria-hidden="true"
                  />
                  ویرایش ذخیره‌نشده
                </span>
              )}
              {extraFooter}
            </div>
            <div className="flex items-center gap-2">
              <OceanButton
                type="button"
                variant="secondary"
                disabled={submitting}
                onClick={requestClose}
              >
                {cancelLabel}
              </OceanButton>
              <OceanButton
                type="submit"
                form={formId}
                variant="primary"
                loading={submitting}
                disabled={disabled || submitting}
              >
                {submitLabel}
              </OceanButton>
            </div>
          </div>
        }
      >
        <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-5">
          <OceanFormValidationSummary
            issues={issues}
            submitError={submitError}
            onIssueClick={onIssueClick}
          />
          {children}
        </form>
      </OceanDrawer>

      <OceanConfirmDialog
        open={guard.pendingConfirmOpen}
        onClose={guard.cancelDiscard}
        onConfirm={guard.confirmDiscard}
        title="خروج بدون ذخیره تغییرات"
        message={guard.confirmMessage}
        confirmLabel="خروج و صرف‌نظر از تغییرات"
        danger
      />
    </>
  );
};

/* ==================== Ocean Form Dialog (Focused Short Form with Dirty Guard) ==================== */

export interface OceanFormDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidthClass?: string;
  onSubmit: () => boolean | void | Promise<boolean | void>;
  submitLabel?: string;
  cancelLabel?: string;
  submitting?: boolean;
  disabled?: boolean;
  dirty?: boolean;
  dirtyConfirmMessage?: string;
  issues?: readonly FormValidationIssue[];
  submitError?: string | null;
  onIssueClick?: (issue: FormValidationIssue) => void;
  scopeKey?: string;
  children: React.ReactNode;
}

export const OceanFormDialog: React.FC<OceanFormDialogProps> = ({
  open,
  onClose,
  title,
  description,
  maxWidthClass = 'max-w-lg',
  onSubmit,
  submitLabel = 'ثبت',
  cancelLabel = 'انصراف',
  submitting = false,
  disabled = false,
  dirty = false,
  dirtyConfirmMessage,
  issues = [],
  submitError,
  onIssueClick,
  scopeKey,
  children,
}) => {
  const formId = useId();
  const lockRef = useRef(false);

  const guard = useUnsavedChangesGuard({
    dirty: open && dirty,
    scopeKey,
    message: dirtyConfirmMessage,
    onScopeChangeReset: open ? onClose : undefined,
  });

  const requestClose = useCallback(() => {
    if (submitting) return;
    guard.guardAction(onClose);
  }, [submitting, guard, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || disabled || lockRef.current) return;
    lockRef.current = true;
    try {
      await onSubmit();
    } finally {
      lockRef.current = false;
    }
  };

  return (
    <>
      <OceanDialog
        open={open}
        onClose={requestClose}
        title={title}
        description={description}
        maxWidthClass={maxWidthClass}
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div>
              {dirty && (
                <span className="text-[11.5px] text-[var(--tadbir-warning-fg)] font-medium">
                  تغییرات ذخیره‌نشده
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <OceanButton
                type="button"
                variant="secondary"
                disabled={submitting}
                onClick={requestClose}
              >
                {cancelLabel}
              </OceanButton>
              <OceanButton
                type="submit"
                form={formId}
                variant="primary"
                loading={submitting}
                disabled={disabled || submitting}
              >
                {submitLabel}
              </OceanButton>
            </div>
          </div>
        }
      >
        <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-4">
          <OceanFormValidationSummary
            issues={issues}
            submitError={submitError}
            onIssueClick={onIssueClick}
          />
          {children}
        </form>
      </OceanDialog>

      <OceanConfirmDialog
        open={guard.pendingConfirmOpen}
        onClose={guard.cancelDiscard}
        onConfirm={guard.confirmDiscard}
        title="خروج بدون ذخیره تغییرات"
        message={guard.confirmMessage}
        confirmLabel="خروج و صرف‌نظر از تغییرات"
        danger
      />
    </>
  );
};

/* ==================== Helper Hook for Auto-Expanding Collapsed Sections on Error ==================== */

export function useFormSectionExpansion(initialExpanded: Record<string, boolean> = {}) {
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>(initialExpanded);

  const isSectionExpanded = useCallback(
    (sectionId: string, fallback = false) => expandedMap[sectionId] ?? fallback,
    [expandedMap]
  );

  const setSectionExpanded = useCallback((sectionId: string, expanded: boolean) => {
    setExpandedMap((prev) => ({ ...prev, [sectionId]: expanded }));
  }, []);

  const expandSections = useCallback((sectionIds: readonly string[]) => {
    if (sectionIds.length === 0) return;
    setExpandedMap((prev) => {
      const next = { ...prev };
      for (const id of sectionIds) next[id] = true;
      return next;
    });
  }, []);

  return useMemo(
    () => ({
      isSectionExpanded,
      setSectionExpanded,
      expandSections,
    }),
    [isSectionExpanded, setSectionExpanded, expandSections]
  );
}
