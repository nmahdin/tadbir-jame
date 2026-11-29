import React, { useId, useMemo } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, Ban, CheckCircle2, Clock, Hourglass, Info, ShieldAlert } from 'lucide-react';
import { evaluateQuotaMetric, toPersianDigits } from '../../core/logic/platformRules';
import type { ResourceQuotaMetric } from '../../core/types';
import { PageHeader as UnifiedPageHeader } from '../../components/layout/PageHeader';
import { SOFT_SPRING } from '../../components/ui/motionPresets';
import { Button, type ButtonSize, type ButtonVariant } from '../../components/ui/Button';
import { CustomSelect, type CustomSelectOption } from '../../components/ui/CustomSelect';
import {
  CustomDateTimePicker,
  CustomIsoDatePicker,
  CustomTimePicker,
} from '../../components/ui/DateTimePickers';

/* ==================== Unified Floating Bento Surfaces ==================== */

export const PageSurface: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <section className={`ocean-page-surface space-y-5 ${className}`}>{children}</section>
);

export const OceanWidget: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`ocean-widget p-4 sm:p-5 ${className}`}>{children}</div>
);

export const OceanPanel: React.FC<{
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ children, className = '', title, subtitle, actions }) => (
  <div className={`ocean-panel p-4 sm:p-5 ${className}`}>
    {(title || subtitle || actions) && (
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 mb-3 border-b border-[var(--ocean-border-subtle)]">
        <div className="space-y-0.5 min-w-0">
          {title && (
            <h2 className="text-[14px] font-bold text-[var(--ocean-ink)] leading-snug">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="text-[12px] text-[var(--ocean-ink-muted)] leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
    )}
    {children}
  </div>
);

/* ==================== Unified Floating Bento Page Header ==================== */

export const PageHeader: React.FC<{
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ eyebrow, title, subtitle, actions }) => (
  <UnifiedPageHeader
    eyebrow={eyebrow}
    title={title}
    subtitle={subtitle}
    actions={actions}
  />
);

/* ==================== Controls (Unified Custom Button & CustomSelect) ==================== */

export interface OceanButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

export const OceanButton: React.FC<OceanButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  type = 'button',
  ...rest
}) => (
  <Button
    variant={variant}
    size={size}
    loading={loading}
    icon={icon}
    type={type}
    className={className}
    {...rest}
  >
    {children}
  </Button>
);

export const OceanField: React.FC<{
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}> = ({ label, htmlFor, hint, error, required, children }) => (
  <div className="space-y-1.5">
    <label
      htmlFor={htmlFor}
      className="block text-[12.5px] font-medium text-[var(--ocean-ink-secondary)]"
    >
      {label}
      {required && <span className="text-[var(--tadbir-error-fg)] mr-1">*</span>}
    </label>
    {children}
    {error ? (
      <p className="text-[12px] text-[var(--tadbir-error-fg)] flex items-center gap-1">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{error}</span>
      </p>
    ) : hint ? (
      <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">{hint}</p>
    ) : null}
  </div>
);

export const OceanInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className = '', type, value, defaultValue, onChange, disabled, id, name, placeholder, 'aria-label': ariaLabel, ...props }, ref) => {
  const stringVal =
    value !== undefined && value !== null
      ? String(value)
      : defaultValue !== undefined && defaultValue !== null
        ? String(defaultValue)
        : '';

  const emitSynthetic = (nextValue: string) => {
    if (!onChange) return;
    const syntheticEvent = {
      target: { value: nextValue, name: name ?? '', id: id ?? '' },
      currentTarget: { value: nextValue, name: name ?? '', id: id ?? '' },
    } as unknown as React.ChangeEvent<HTMLInputElement>;
    onChange(syntheticEvent);
  };

  if (type === 'date') {
    return (
      <CustomIsoDatePicker
        id={id}
        name={name}
        value={stringVal}
        onChange={emitSynthetic}
        disabled={disabled}
        placeholder={placeholder ?? 'انتخاب تاریخ...'}
        ariaLabel={ariaLabel ?? 'انتخاب تاریخ'}
        className={className}
      />
    );
  }

  if (type === 'time') {
    return (
      <CustomTimePicker
        id={id}
        name={name}
        value={stringVal}
        onChange={emitSynthetic}
        disabled={disabled}
        placeholder={placeholder ?? 'انتخاب ساعت...'}
        ariaLabel={ariaLabel ?? 'انتخاب ساعت'}
        className={className}
      />
    );
  }

  if (type === 'datetime-local') {
    return (
      <CustomDateTimePicker
        id={id}
        value={stringVal}
        onChange={emitSynthetic}
        disabled={disabled}
        ariaLabel={ariaLabel ?? 'انتخاب تاریخ و زمان'}
        className={className}
      />
    );
  }

  return (
    <input
      ref={ref}
      id={id}
      name={name}
      type={type}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      disabled={disabled}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={`w-full h-10 px-3 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-secondary-border)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-focus-ring)] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none transition-[border-color,box-shadow] duration-200 disabled:bg-[var(--tadbir-surface-disabled)] disabled:text-[var(--tadbir-text-disabled)] ${className}`}
      {...props}
    />
  );
});
OceanInput.displayName = 'OceanInput';

function extractNodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return '';
}

function extractOptionsFromChildren(children: React.ReactNode): CustomSelectOption[] {
  const result: CustomSelectOption[] = [];
  const walk = (nodes: React.ReactNode) => {
    React.Children.forEach(nodes, (child) => {
      if (!React.isValidElement(child)) return;
      if (child.type === 'option') {
        const props = child.props as React.OptionHTMLAttributes<HTMLOptionElement>;
        const label = extractNodeText(props.children).trim();
        const val = props.value !== undefined ? String(props.value) : label;
        result.push({
          value: val,
          label: label || val,
          disabled: Boolean(props.disabled),
        });
      } else if (child.type === 'optgroup' || child.type === React.Fragment) {
        const props = child.props as { children?: React.ReactNode };
        walk(props.children);
      }
    });
  };
  walk(children);
  return result;
}

export interface OceanSelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  options?: CustomSelectOption[];
  fullWidth?: boolean;
  searchable?: boolean;
  placeholder?: string;
  size?: 'sm' | 'md';
  hasError?: boolean;
  onValueChange?: (value: string) => void;
}

export const OceanSelect: React.FC<OceanSelectProps> = ({
  options,
  fullWidth = true,
  searchable,
  placeholder = 'انتخاب کنید...',
  size = 'md',
  hasError = false,
  className = '',
  children,
  value,
  defaultValue,
  onChange,
  onValueChange,
  disabled,
  id,
  name,
  'aria-label': ariaLabel,
}) => {
  const resolvedOptions = useMemo<CustomSelectOption[]>(
    () => (options ? options : extractOptionsFromChildren(children)),
    [options, children]
  );

  const normalizedValue =
    value !== undefined && value !== null
      ? String(value)
      : defaultValue !== undefined && defaultValue !== null
        ? String(defaultValue)
        : (resolvedOptions[0]?.value ?? '');

  const handleSelectChange = (nextVal: string) => {
    onValueChange?.(nextVal);
    if (onChange) {
      const syntheticEvent = {
        target: { value: nextVal, name: name ?? '', id: id ?? '' },
        currentTarget: { value: nextVal, name: name ?? '', id: id ?? '' },
      } as unknown as React.ChangeEvent<HTMLSelectElement>;
      onChange(syntheticEvent);
    }
  };

  return (
    <CustomSelect
      id={id}
      value={normalizedValue}
      onChange={handleSelectChange}
      options={resolvedOptions}
      placeholder={placeholder}
      ariaLabel={ariaLabel}
      disabled={disabled}
      hasError={hasError}
      searchable={searchable}
      size={size}
      className={`${fullWidth ? 'w-full' : 'w-auto min-w-[155px]'} ${className}`}
    />
  );
};

export const OceanTextarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({
  className = '',
  ...props
}) => (
  <textarea
    className={`w-full p-3 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-secondary-border)] text-[13px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:border-[var(--tadbir-focus-ring)] focus:ring-2 focus:ring-[#2563EB]/15 focus:outline-none transition-[border-color,box-shadow] duration-200 resize-y ${className}`}
    {...props}
  />
);

/* ==================== Spring-Animated Segmented Tabs ==================== */

export const OceanSegmentedTabs: React.FC<{
  tabs: Array<{ id: string; label: string; count?: number }>;
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  wrap?: boolean;
}> = ({ tabs, activeId, onChange, ariaLabel = 'تب‌های بخش', wrap = false }) => {
  const autoId = useId();
  const indicatorId = `ocean-seg-tab-${autoId}`;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`${
        wrap ? 'flex flex-wrap w-full' : 'inline-flex overflow-x-auto max-w-full no-scrollbar'
      } items-center gap-1 p-1 rounded-2xl bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border)]`}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative h-8 px-3 rounded-xl text-[12.5px] whitespace-nowrap shrink-0 transition-[color,transform] duration-150 active:scale-[0.98] cursor-pointer inline-flex items-center gap-1.5 ${
              active
                ? 'text-[var(--tadbir-primary-text)] dark:text-white font-semibold'
                : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] font-medium'
            }`}
          >
            {active && (
              <motion.span
                layoutId={indicatorId}
                transition={SOFT_SPRING}
                aria-hidden="true"
                className="absolute inset-0 rounded-xl bg-[var(--tadbir-surface)] dark:bg-[var(--tadbir-primary)] border border-[var(--tadbir-border-subtle)] dark:border-transparent shadow-[0_2px_8px_rgba(37,99,235,0.12)] dark:shadow-[0_4px_14px_rgba(37,99,235,0.35)]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`text-[11px] tabular-nums ${
                    active
                      ? 'text-[var(--tadbir-primary-text)] dark:text-blue-100'
                      : 'text-[var(--tadbir-text-muted)]'
                  }`}
                >
                  ({toPersianDigits(tab.count)})
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
};

/* ==================== Unified Semantic Status Indicator ==================== */

export type OceanStatusTone =
  | 'success'
  | 'warning'
  | 'danger'
  | 'error'
  | 'info'
  | 'neutral'
  | 'pending'
  | 'disabled'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'blue'
  | 'slate';

type CanonicalBadgeTone =
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'neutral'
  | 'pending'
  | 'disabled';

const NORMALIZE_STATUS_TONE: Record<OceanStatusTone, CanonicalBadgeTone> = {
  success: 'success',
  emerald: 'success',
  warning: 'warning',
  amber: 'warning',
  danger: 'error',
  error: 'error',
  rose: 'error',
  info: 'info',
  blue: 'info',
  neutral: 'neutral',
  slate: 'neutral',
  pending: 'pending',
  disabled: 'disabled',
};

export const OceanStatusBadge: React.FC<{
  tone: OceanStatusTone;
  label: string;
}> = ({ tone, label }) => {
  const normalized = NORMALIZE_STATUS_TONE[tone] ?? 'neutral';
  const styles: Record<CanonicalBadgeTone, string> = {
    success:
      'text-[var(--tadbir-success-fg)] bg-[var(--tadbir-success-bg)] border-[var(--tadbir-success-border)]',
    warning:
      'text-[var(--tadbir-warning-fg)] bg-[var(--tadbir-warning-bg)] border-[var(--tadbir-warning-border)]',
    error:
      'text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] border-[var(--tadbir-error-border)]',
    info:
      'text-[var(--tadbir-info-fg)] bg-[var(--tadbir-info-bg)] border-[var(--tadbir-info-border)]',
    neutral:
      'text-[var(--tadbir-neutral-fg)] bg-[var(--tadbir-neutral-bg)] border-[var(--tadbir-neutral-border)]',
    pending:
      'text-[var(--tadbir-pending-fg)] bg-[var(--tadbir-pending-bg)] border-[var(--tadbir-pending-border)]',
    disabled:
      'text-[var(--tadbir-disabled-fg)] bg-[var(--tadbir-disabled-bg)] border-[var(--tadbir-disabled-border)]',
  };

  const Icon =
    normalized === 'success'
      ? CheckCircle2
      : normalized === 'warning'
        ? Clock
        : normalized === 'error'
          ? ShieldAlert
          : normalized === 'pending'
            ? Hourglass
            : normalized === 'disabled'
              ? Ban
              : Info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[10px] border text-[11.5px] font-medium whitespace-nowrap ${styles[normalized]}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

/* ==================== Resource Quota Progress Bar ==================== */

export const OceanQuotaBar: React.FC<{
  metric: ResourceQuotaMetric;
}> = ({ metric }) => {
  const evalResult = evaluateQuotaMetric(metric);
  const barColor = !evalResult.known
    ? 'bg-[var(--tadbir-disabled-border)]'
    : evalResult.isOverQuota
      ? 'bg-[var(--tadbir-error-fg)]'
      : evalResult.isAtLimit
        ? 'bg-[var(--tadbir-warning-fg)]'
        : 'bg-[var(--tadbir-primary)]';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[12.5px]">
        <span className="font-medium text-[var(--tadbir-text-primary)]">{metric.label}</span>
        <span className="tabular-nums text-[var(--tadbir-text-secondary)]">
          {evalResult.known ? (
            <>
              <strong
                className={
                  evalResult.isOverQuota
                    ? 'text-[var(--tadbir-error-fg)]'
                    : 'text-[var(--tadbir-text-primary)]'
                }
              >
                {toPersianDigits(evalResult.used ?? 0)}
              </strong>{' '}
              از {toPersianDigits(metric.limit)} {metric.unit}
              {evalResult.remaining !== null && !evalResult.isOverQuota && (
                <span className="text-[var(--tadbir-text-muted)] mr-1.5">
                  (باقیمانده: {toPersianDigits(evalResult.remaining)})
                </span>
              )}
            </>
          ) : (
            <span className="text-[var(--tadbir-text-muted)]">
              مصرف نامشخص (سقف طرح: {toPersianDigits(metric.limit)} {metric.unit})
            </span>
          )}
        </span>
      </div>
      <div className="h-2 rounded-full bg-[var(--tadbir-border-subtle)] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${barColor}`}
          style={{ width: `${evalResult.known ? evalResult.percentUsed : 0}%` }}
        />
      </div>
      {evalResult.isOverQuota && (
        <p className="text-[11.5px] text-[var(--tadbir-error-fg)]">
          مصرف بالاتر از سقف طرح است؛ داده‌های فعلی حفظ می‌شوند اما ایجاد مورد جدید مسدود است.
        </p>
      )}
    </div>
  );
};
