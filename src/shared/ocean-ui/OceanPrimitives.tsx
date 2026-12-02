import React, { useId, useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Ban, CheckCircle2, Clock, Hourglass, Info, ShieldAlert, X } from 'lucide-react';
import { evaluateQuotaMetric, toPersianDigits } from '../../core/logic/platformRules';
import type { ResourceQuotaMetric } from '../../core/types';
import { PageHeader as UnifiedPageHeader } from '../../components/layout/PageHeader';
import { SPRING_NAV_INDICATOR } from '../../components/ui/motionPresets';
import { Button, type ButtonSize, type ButtonVariant } from '../../components/ui/Button';
import {
  CustomSelect,
  type CustomSelectOption,
  type CustomSelectSize,
} from '../../components/ui/CustomSelect';
import {
  CustomDateTimePicker,
  CustomIsoDatePicker,
  CustomTimePicker,
} from '../../components/ui/DateTimePickers';
import { Checkbox, RadioGroup } from '../../components/ui/Checkbox';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import type { ControlSize } from '../../components/ui/Input';

/* ==================== Unified Floating Bento Surfaces ==================== */

export const PageSurface: React.FC<
  React.HTMLAttributes<HTMLElement> & {
    children: React.ReactNode;
    className?: string;
  }
> = ({ children, className = '', ...rest }) => (
  <section className={`ocean-page-surface space-y-5 ${className}`} {...rest}>
    {children}
  </section>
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
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 mb-3 border-b border-[var(--tadbir-border-subtle)]">
        <div className="space-y-0.5 min-w-0">
          {title && (
            <h2 className="text-[14px] font-bold text-[var(--tadbir-text-primary)] leading-snug">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="text-[12px] text-[var(--tadbir-text-muted)] leading-relaxed">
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
  meta?: React.ReactNode;
  icon?: React.ReactNode;
  tabs?: React.ReactNode;
  backTo?: string;
  backLabel?: string;
  onBack?: () => void;
}> = ({ eyebrow, title, subtitle, actions, meta, icon, tabs, backTo, backLabel, onBack }) => (
  <UnifiedPageHeader
    eyebrow={eyebrow}
    title={title}
    subtitle={subtitle}
    actions={actions}
    meta={meta}
    icon={icon}
    tabs={tabs}
    backTo={backTo}
    backLabel={backLabel}
    onBack={onBack}
  />
);

/* ==================== Controls (Unified Custom Button, Input, Select, Choice Controls) ==================== */

export interface OceanButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  iconOnly?: boolean;
  fullWidthMobile?: boolean;
}

export const OceanButton: React.FC<OceanButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon,
  trailingIcon,
  iconOnly = false,
  fullWidthMobile = false,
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
    trailingIcon={trailingIcon}
    iconOnly={iconOnly}
    fullWidthMobile={fullWidthMobile}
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
  errorId?: string;
  hintId?: string;
  required?: boolean;
  optional?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({
  label,
  htmlFor,
  hint,
  error,
  errorId,
  hintId,
  required,
  optional,
  children,
  className = '',
}) => {
  const autoId = useId();
  const resolvedErrorId = errorId ?? (error ? `${htmlFor ?? autoId}-error` : undefined);
  const resolvedHintId = hintId ?? (hint ? `${htmlFor ?? autoId}-hint` : undefined);

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={htmlFor}
        className="flex items-center gap-1 text-[13px] font-medium text-[var(--tadbir-text-primary)]"
      >
        <span>{label}</span>
        {required && (
          <span className="text-[var(--tadbir-error-fg)]" aria-hidden="true">
            *
          </span>
        )}
        {!required && optional && (
          <span className="text-[11.5px] font-normal text-[var(--tadbir-text-muted)]">
            (اختیاری)
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p
          id={resolvedErrorId}
          role="alert"
          className="text-[12px] text-[var(--tadbir-error-fg)] flex items-center gap-1"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={resolvedHintId} className="text-[12px] text-[var(--tadbir-text-muted)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
};

const OCEAN_INPUT_SIZE_CLASS: Record<ControlSize, string> = {
  xs: 'h-8 px-3 text-[12px] rounded-[10px]',
  sm: 'h-9 px-3.5 text-[13px] rounded-[10px]',
  md: 'h-10 px-3.5 text-[14px] rounded-[12px]',
  lg: 'h-11 px-4 text-[14px] rounded-[12px]',
};

export interface OceanInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  controlSize?: ControlSize;
  hasError?: boolean;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  prefix?: string;
  suffix?: string;
  clearable?: boolean;
  onClear?: () => void;
}

export const OceanInput = React.forwardRef<HTMLInputElement, OceanInputProps>(
  (
    {
      className = '',
      controlSize = 'md',
      hasError = false,
      leadingIcon,
      trailingIcon,
      prefix,
      suffix,
      clearable = false,
      onClear,
      type,
      value,
      defaultValue,
      onChange,
      disabled,
      readOnly,
      dir,
      id,
      name,
      placeholder,
      'aria-label': ariaLabel,
      'aria-invalid': ariaInvalid,
      'aria-describedby': ariaDescribedBy,
      ...props
    },
    ref
  ) => {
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
          hasError={hasError}
          size={controlSize}
          clearable={clearable}
          placeholder={placeholder ?? 'انتخاب تاریخ...'}
          ariaLabel={ariaLabel ?? 'انتخاب تاریخ'}
          ariaDescribedBy={ariaDescribedBy}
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
          hasError={hasError}
          size={controlSize}
          clearable={clearable}
          placeholder={placeholder ?? 'انتخاب ساعت...'}
          ariaLabel={ariaLabel ?? 'انتخاب ساعت'}
          ariaDescribedBy={ariaDescribedBy}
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
          hasError={hasError}
          size={controlSize}
          ariaLabel={ariaLabel ?? 'انتخاب تاریخ و زمان'}
          className={className}
        />
      );
    }

    const effectiveDir =
      dir !== undefined
        ? dir
        : type === 'email' || type === 'url' || type === 'tel'
          ? 'ltr'
          : undefined;
    const showClear = clearable && Boolean(stringVal) && !disabled && !readOnly;
    const hasStartAdornment = Boolean(leadingIcon || prefix);
    const hasEndAdornment = Boolean(trailingIcon || suffix || showClear);

    const startPad = leadingIcon ? 'ps-10' : prefix ? 'ps-14' : '';
    const endPad =
      showClear && (trailingIcon || suffix)
        ? 'pe-16'
        : suffix
          ? 'pe-14'
          : trailingIcon || showClear
            ? 'pe-10'
            : '';

    const inputEl = (
      <input
        ref={ref}
        id={id}
        name={name}
        type={type}
        dir={effectiveDir}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        disabled={disabled}
        readOnly={readOnly}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid ?? (hasError || undefined)}
        aria-describedby={ariaDescribedBy}
        className={`w-full ${OCEAN_INPUT_SIZE_CLASS[controlSize]} ${startPad} ${endPad} ${
          effectiveDir === 'ltr' ? 'text-left' : ''
        } bg-[var(--tadbir-control-bg)] border shadow-[0_1px_2px_rgba(15,23,42,0.025)] dark:shadow-none outline-none text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:outline-none transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none read-only:bg-[var(--tadbir-surface-subtle)] read-only:text-[var(--tadbir-text-secondary)] disabled:bg-[var(--tadbir-surface-disabled)] disabled:text-[var(--tadbir-text-disabled)] disabled:border-[var(--tadbir-border)] disabled:shadow-none disabled:cursor-not-allowed ${
          hasError
            ? 'border-[var(--tadbir-control-border-error)] hover:border-[var(--tadbir-control-border-error)] focus:border-[var(--tadbir-control-border-error)] focus:ring-[3px] focus:ring-[var(--tadbir-control-border-error)]/16'
            : 'border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16'
        } ${className}`}
        {...props}
      />
    );

    if (!hasStartAdornment && !hasEndAdornment) {
      return inputEl;
    }

    return (
      <div className="relative flex items-center w-full">
        {leadingIcon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute start-3 text-[var(--tadbir-text-muted)] flex items-center"
          >
            {leadingIcon}
          </span>
        )}
        {!leadingIcon && prefix && (
          <span className="pointer-events-none absolute start-3 text-[12px] font-medium text-[var(--tadbir-text-muted)] select-none">
            {prefix}
          </span>
        )}
        {inputEl}
        <div className="absolute end-2.5 flex items-center gap-1">
          {showClear && (
            <button
              type="button"
              aria-label="پاک کردن مقدار"
              onClick={() => {
                if (onClear) onClear();
                else emitSynthetic('');
              }}
              className="p-1 rounded-[8px] text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] cursor-pointer transition-colors motion-reduce:transition-none"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          {trailingIcon && (
            <span
              aria-hidden="true"
              className="pointer-events-none text-[var(--tadbir-text-muted)] flex items-center pe-0.5"
            >
              {trailingIcon}
            </span>
          )}
          {!trailingIcon && suffix && (
            <span className="pointer-events-none text-[12px] font-medium text-[var(--tadbir-text-muted)] select-none pe-0.5">
              {suffix}
            </span>
          )}
        </div>
      </div>
    );
  }
);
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
  size?: CustomSelectSize;
  hasError?: boolean;
  clearable?: boolean;
  loading?: boolean;
  requiredMessage?: string;
  errorMessage?: string;
  emptyMessage?: string;
  noResultsMessage?: string;
  onValueChange?: (value: string) => void;
  'data-testid'?: string;
}

export const OceanSelect: React.FC<OceanSelectProps> = ({
  options,
  fullWidth = true,
  searchable,
  placeholder = 'انتخاب کنید...',
  size = 'md',
  hasError = false,
  clearable = false,
  loading = false,
  requiredMessage,
  errorMessage,
  emptyMessage,
  noResultsMessage,
  className = '',
  children,
  value,
  defaultValue,
  onChange,
  onValueChange,
  disabled,
  required,
  id,
  name,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  'data-testid': dataTestId,
}) => {
  const resolvedOptions = useMemo<CustomSelectOption[]>(
    () => (options ? options : extractOptionsFromChildren(children)),
    [options, children]
  );

  const controlledValue = value !== undefined && value !== null ? String(value) : undefined;
  const uncontrolledDefault =
    defaultValue !== undefined && defaultValue !== null ? String(defaultValue) : '';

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
      name={name}
      value={controlledValue}
      defaultValue={uncontrolledDefault}
      onChange={handleSelectChange}
      options={resolvedOptions}
      placeholder={placeholder}
      ariaLabel={ariaLabel}
      ariaDescribedBy={ariaDescribedBy}
      disabled={disabled}
      required={required}
      requiredMessage={requiredMessage}
      hasError={hasError}
      clearable={clearable}
      loading={loading}
      errorMessage={errorMessage}
      emptyMessage={emptyMessage}
      noResultsMessage={noResultsMessage}
      searchable={searchable}
      size={size}
      data-testid={dataTestId}
      className={`${fullWidth ? 'w-full' : 'w-auto min-w-[155px]'} ${className}`}
    />
  );
};

export interface OceanTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const OceanTextarea = React.forwardRef<HTMLTextAreaElement, OceanTextareaProps>(
  ({ className = '', hasError = false, 'aria-invalid': ariaInvalid, ...props }, ref) => (
    <textarea
      ref={ref}
      aria-invalid={ariaInvalid ?? (hasError || undefined)}
      className={`w-full px-3.5 py-2.5 min-h-[88px] rounded-[12px] bg-[var(--tadbir-control-bg)] border shadow-[0_1px_2px_rgba(15,23,42,0.025)] dark:shadow-none outline-none text-[14px] leading-relaxed text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:outline-none transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none resize-y read-only:bg-[var(--tadbir-surface-subtle)] read-only:text-[var(--tadbir-text-secondary)] disabled:bg-[var(--tadbir-surface-disabled)] disabled:text-[var(--tadbir-text-disabled)] disabled:border-[var(--tadbir-border)] disabled:shadow-none disabled:cursor-not-allowed ${
        hasError
          ? 'border-[var(--tadbir-control-border-error)] hover:border-[var(--tadbir-control-border-error)] focus:border-[var(--tadbir-control-border-error)] focus:ring-[3px] focus:ring-[var(--tadbir-control-border-error)]/16'
          : 'border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16'
      } ${className}`}
      {...props}
    />
  )
);
OceanTextarea.displayName = 'OceanTextarea';

/* Re-export canonical choice controls cleanly without creating a competing family */
export const OceanCheckbox = Checkbox;
export const OceanRadioGroup = RadioGroup;
export const OceanSwitch = ToggleSwitch;

/* ==================== Spring-Animated Segmented Tabs ==================== */

export const OceanSegmentedTabs: React.FC<{
  tabs: Array<{ id: string; label: string; count?: number; icon?: React.ReactNode }>;
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  wrap?: boolean;
  size?: 'sm' | 'md';
}> = ({ tabs, activeId, onChange, ariaLabel = 'تب‌های بخش', wrap = false, size = 'sm' }) => {
  const autoId = useId();
  const prefersReducedMotion = useReducedMotion();
  const indicatorId = prefersReducedMotion ? undefined : `ocean-seg-tab-${autoId}`;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`${
        wrap ? 'flex flex-wrap w-full' : 'inline-flex overflow-x-auto max-w-full no-scrollbar'
      } items-center gap-1 p-1.5 rounded-full bg-white dark:bg-[var(--tadbir-surface)] border border-[var(--tadbir-border-subtle)] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.07)]`}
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
            className={`relative ${
              size === 'md' ? 'h-9 px-4 text-[13px]' : 'h-8 px-3.5 text-[12.5px]'
            } rounded-full whitespace-nowrap shrink-0 transition-all duration-[150ms] active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] cursor-pointer inline-flex items-center gap-1.5 ${
              active
                ? 'text-[var(--tadbir-primary-fg)] font-semibold'
                : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]/70 font-medium'
            }`}
          >
            {active && (
              <motion.span
                layoutId={indicatorId}
                transition={prefersReducedMotion ? { duration: 0 } : SPRING_NAV_INDICATOR}
                aria-hidden="true"
                className="absolute inset-0 rounded-full"
                style={{
                  backgroundImage: 'linear-gradient(270deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                  boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                }}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {tab.icon ? <span className="shrink-0" aria-hidden="true">{tab.icon}</span> : null}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-full ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'text-[var(--tadbir-text-muted)]'
                  }`}
                >
                  {toPersianDigits(tab.count)}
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
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-semibold whitespace-nowrap ${styles[normalized]} border-0`}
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
                <span className="text-[var(--tadbir-text-muted)] ms-1.5">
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
          className={`h-full rounded-full transition-[width] duration-[220ms] motion-reduce:transition-none ease-[cubic-bezier(0.2,0,0,1)] ${barColor}`}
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
