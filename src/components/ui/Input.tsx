import React, { useId, useMemo } from 'react';
import { X } from 'lucide-react';
import { formatPersianNumber, parseIntegerInput } from '../../domain/formatters';
import { CustomSelect, type CustomSelectOption, type CustomSelectSize } from './CustomSelect';
import {
  CustomDateTimePicker,
  CustomIsoDatePicker,
  CustomTimePicker,
} from './DateTimePickers';

export type ControlSize = 'xs' | 'sm' | 'md' | 'lg';

const CONTROL_SIZE_CLASS: Record<ControlSize, string> = {
  xs: 'h-8 px-2.5 text-[12px] rounded-[10px]',
  sm: 'h-9 px-3 text-[13px] rounded-[12px]',
  md: 'h-10 px-3.5 text-[14px] rounded-[14px]',
  lg: 'h-11 px-4 text-[14px] rounded-[14px]',
};

const BASE_CONTROL_STYLE =
  'w-full bg-[var(--tadbir-control-bg)] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] border border-[var(--tadbir-control-border)] shadow-[0_1px_2px_rgba(15,23,42,0.025)] dark:shadow-none outline-none transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none hover:border-[var(--tadbir-control-border-hover)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 focus:outline-none read-only:bg-[var(--tadbir-surface-subtle)] read-only:text-[var(--tadbir-text-secondary)] disabled:bg-[var(--tadbir-surface-disabled)] disabled:text-[var(--tadbir-text-disabled)] disabled:border-[var(--tadbir-border)] disabled:shadow-none disabled:cursor-not-allowed';

const ERROR_CONTROL_STYLE =
  'border-[var(--tadbir-control-border-error)] hover:border-[var(--tadbir-control-border-error)] focus:border-[var(--tadbir-control-border-error)] focus:ring-[3px] focus:ring-[var(--tadbir-control-border-error)]/16';

function resolveAutoDir(
  type: React.HTMLInputTypeAttribute | undefined,
  explicitDir: string | undefined
): string | undefined {
  if (explicitDir !== undefined) return explicitDir;
  if (type === 'email' || type === 'url' || type === 'tel') return 'ltr';
  return undefined;
}

interface FieldWrapperProps {
  label?: string;
  htmlFor?: string;
  required?: boolean;
  optional?: boolean;
  helperText?: string;
  error?: string;
  errorId?: string;
  helperId?: string;
  children: React.ReactNode;
  className?: string;
}

export function Field({
  label,
  htmlFor,
  required,
  optional,
  helperText,
  error,
  errorId,
  helperId,
  children,
  className = '',
}: FieldWrapperProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="text-[13px] font-medium text-[var(--tadbir-text-primary)] flex items-center gap-1"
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
      )}
      {children}
      {error ? (
        <p id={errorId} role="alert" className="text-[12px] text-[var(--tadbir-error-fg)]">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-[12px] text-[var(--tadbir-text-muted)]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  controlSize?: ControlSize;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
  prefix?: string;
  suffix?: string;
  clearable?: boolean;
  onClear?: () => void;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      hasError = false,
      controlSize = 'md',
      startIcon,
      endIcon,
      prefix,
      suffix,
      clearable = false,
      onClear,
      className = '',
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
      ...rest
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

    const effectiveDir = resolveAutoDir(type, dir);
    const showClear = clearable && Boolean(stringVal) && !disabled && !readOnly;
    const hasStartAdornment = Boolean(startIcon || prefix);
    const hasEndAdornment = Boolean(endIcon || suffix || showClear);

    const handleClear = () => {
      if (onClear) {
        onClear();
      } else {
        emitSynthetic('');
      }
    };

    const startPad = startIcon ? 'ps-10' : prefix ? 'ps-14' : '';
    const endPad = showClear && (endIcon || suffix) ? 'pe-16' : suffix ? 'pe-14' : endIcon || showClear ? 'pe-10' : '';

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
        className={`${BASE_CONTROL_STYLE} ${CONTROL_SIZE_CLASS[controlSize]} ${startPad} ${endPad} ${
          effectiveDir === 'ltr' ? 'text-left' : ''
        } ${hasError ? ERROR_CONTROL_STYLE : ''} ${className}`}
        {...rest}
      />
    );

    if (!hasStartAdornment && !hasEndAdornment) {
      return inputEl;
    }

    return (
      <div className="relative flex items-center w-full">
        {startIcon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute start-3 text-[var(--tadbir-text-muted)] flex items-center"
          >
            {startIcon}
          </span>
        )}
        {!startIcon && prefix && (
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
              onClick={handleClear}
              className="p-1 rounded-[8px] text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] cursor-pointer transition-colors motion-reduce:transition-none"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          {endIcon && (
            <span
              aria-hidden="true"
              className="pointer-events-none text-[var(--tadbir-text-muted)] flex items-center pe-0.5"
            >
              {endIcon}
            </span>
          )}
          {!endIcon && suffix && (
            <span className="pointer-events-none text-[12px] font-medium text-[var(--tadbir-text-muted)] select-none pe-0.5">
              {suffix}
            </span>
          )}
        </div>
      </div>
    );
  }
);
Input.displayName = 'Input';

export interface CurrencyInputProps {
  id?: string;
  value: number;
  onChange: (nextInteger: number) => void;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  suffix?: string;
  controlSize?: ControlSize;
  className?: string;
  hasError?: boolean;
}

export function CurrencyInput({
  id,
  value,
  onChange,
  disabled = false,
  readOnly = false,
  placeholder = '۰',
  ariaLabel,
  ariaDescribedBy,
  suffix = 'تومان',
  controlSize = 'md',
  className = '',
  hasError = false,
}: CurrencyInputProps) {
  const autoId = useId();
  const display = value > 0 ? formatPersianNumber(value) : '';

  return (
    <div className="relative flex items-center w-full">
      <input
        id={id ?? autoId}
        type="text"
        inputMode="numeric"
        dir="ltr"
        aria-label={ariaLabel}
        aria-invalid={hasError || undefined}
        aria-describedby={ariaDescribedBy}
        disabled={disabled}
        readOnly={readOnly}
        value={display}
        placeholder={placeholder}
        onChange={(e) => onChange(parseIntegerInput(e.target.value))}
        className={`${BASE_CONTROL_STYLE} ${CONTROL_SIZE_CLASS[controlSize]} text-left tabular-nums ${
          suffix ? 'pl-14' : ''
        } ${hasError ? ERROR_CONTROL_STYLE : ''} ${className}`}
      />
      {suffix && (
        <span className="pointer-events-none absolute left-3 text-[12px] font-medium text-[var(--tadbir-text-muted)] select-none">
          {suffix}
        </span>
      )}
    </div>
  );
}

/**
 * Custom animated Select wrapper that accepts standard <option> children or explicit options prop
 * and renders our CustomSelect (zero native browser <select> menus anywhere in the app).
 */
export interface SelectProps {
  id?: string;
  name?: string;
  value?: string | number | readonly string[];
  defaultValue?: string | number;
  onChange?: (e: { target: { value: string } }) => void;
  onValueChange?: (value: string) => void;
  options?: CustomSelectOption[];
  children?: React.ReactNode;
  placeholder?: string;
  disabled?: boolean;
  hasError?: boolean;
  required?: boolean;
  requiredMessage?: string;
  loading?: boolean;
  clearable?: boolean;
  errorMessage?: string;
  emptyMessage?: string;
  noResultsMessage?: string;
  className?: string;
  size?: CustomSelectSize;
  searchable?: boolean;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'data-testid'?: string;
}

export function Select({
  id,
  name,
  value,
  defaultValue,
  onChange,
  onValueChange,
  options,
  children,
  placeholder,
  disabled = false,
  hasError = false,
  required = false,
  requiredMessage,
  loading = false,
  clearable = false,
  errorMessage,
  emptyMessage,
  noResultsMessage,
  className = '',
  size = 'md',
  searchable,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  'data-testid': dataTestId,
}: SelectProps) {
  const parsedOptions = useMemo<CustomSelectOption[]>(() => {
    if (options) return options;
    const list: CustomSelectOption[] = [];
    React.Children.forEach(children, (child) => {
      if (!React.isValidElement(child)) return;
      if (child.type === 'option') {
        const props = child.props as {
          value?: string | number;
          disabled?: boolean;
          children?: React.ReactNode;
        };
        const label =
          typeof props.children === 'string' || typeof props.children === 'number'
            ? String(props.children)
            : Array.isArray(props.children)
              ? props.children.join('')
              : '';
        list.push({
          value: String(props.value ?? label),
          label,
          disabled: Boolean(props.disabled),
        });
      }
    });
    return list;
  }, [children, options]);

  const controlledVal = value !== undefined && value !== null ? String(value) : undefined;
  const uncontrolledDefault =
    defaultValue !== undefined && defaultValue !== null ? String(defaultValue) : '';

  return (
    <CustomSelect
      id={id}
      name={name}
      value={controlledVal}
      defaultValue={uncontrolledDefault}
      options={parsedOptions}
      placeholder={placeholder}
      disabled={disabled}
      hasError={hasError}
      required={required}
      requiredMessage={requiredMessage}
      loading={loading}
      clearable={clearable}
      errorMessage={errorMessage}
      emptyMessage={emptyMessage}
      noResultsMessage={noResultsMessage}
      className={className}
      size={size}
      searchable={searchable}
      ariaLabel={ariaLabel}
      ariaDescribedBy={ariaDescribedBy}
      data-testid={dataTestId}
      onChange={(next) => {
        onValueChange?.(next);
        onChange?.({ target: { value: next } });
      }}
    />
  );
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ hasError = false, className = '', 'aria-invalid': ariaInvalid, ...rest }, ref) => (
    <textarea
      ref={ref}
      aria-invalid={ariaInvalid ?? (hasError || undefined)}
      className={`${BASE_CONTROL_STYLE} px-3.5 py-2.5 text-[14px] rounded-[14px] min-h-[88px] resize-y leading-relaxed ${
        hasError ? ERROR_CONTROL_STYLE : ''
      } ${className}`}
      {...rest}
    />
  )
);
Textarea.displayName = 'Textarea';

export interface FieldLabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
  optional?: boolean;
}

export function FieldLabel({
  required,
  optional,
  children,
  className = '',
  ...rest
}: FieldLabelProps) {
  return (
    <label
      className={`text-[13px] font-medium text-[var(--tadbir-text-primary)] flex items-center gap-1 mb-1.5 ${className}`}
      {...rest}
    >
      <span>{children}</span>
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
  );
}

export const TextInput = Input;
export const TextArea = Textarea;
