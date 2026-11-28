import React, { useId, useMemo } from 'react';
import { formatPersianNumber, parseIntegerInput } from '../../domain/formatters';
import { CustomSelect, type CustomSelectOption } from './CustomSelect';
import {
  CustomDateTimePicker,
  CustomIsoDatePicker,
  CustomTimePicker,
} from './DateTimePickers';

interface FieldWrapperProps {
  label?: string;
  htmlFor?: string;
  required?: boolean;
  helperText?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export function Field({
  label,
  htmlFor,
  required,
  helperText,
  error,
  children,
  className = '',
}: FieldWrapperProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-[#171F2E] dark:text-slate-200 flex items-center gap-1">
          <span>{label}</span>
          {required && <span className="text-[#C23B4B] dark:text-rose-400" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p role="alert" className="text-[12px] text-[#C23B4B] dark:text-rose-400">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-[12px] text-[#6F7A90] dark:text-slate-400">{helperText}</p>
      ) : null}
    </div>
  );
}

const BASE_CONTROL_STYLE =
  'w-full bg-white text-[#0F172A] placeholder:text-[#8B96AC] border border-[#D4DFF2] rounded-xl px-3.5 text-[13.5px] transition-all duration-150 hover:border-[#A8BCE2] focus:border-[#2563EB] focus:ring-3 focus:ring-[#2563EB]/14 focus:outline-none disabled:bg-[#F3F5F9] disabled:text-[#8B96AC] disabled:cursor-not-allowed dark:bg-[#111B31] dark:text-slate-100 dark:placeholder:text-slate-500 dark:border-slate-700/80 dark:hover:border-slate-600 dark:focus:border-[#3B82F6] dark:focus:ring-[#3B82F6]/22 dark:disabled:bg-slate-900 dark:disabled:text-slate-500';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  startIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ hasError = false, startIcon, className = '', type, value, defaultValue, onChange, disabled, id, name, placeholder, 'aria-label': ariaLabel, ...rest }, ref) => {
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

    if (startIcon) {
      return (
        <div className="relative flex items-center">
          <span className="pointer-events-none absolute right-3.5 text-[#7B869B] flex items-center">
            {startIcon}
          </span>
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
            className={`${BASE_CONTROL_STYLE} h-10 pr-10 ${
              hasError ? 'border-[#D95B69] focus:border-[#C23B4B] focus:ring-[#C23B4B]/15' : ''
            } ${className}`}
            {...rest}
          />
        </div>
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
        className={`${BASE_CONTROL_STYLE} h-10 ${
          hasError ? 'border-[#D95B69] focus:border-[#C23B4B] focus:ring-[#C23B4B]/15' : ''
        } ${className}`}
        {...rest}
      />
    );
  }
);
Input.displayName = 'Input';

export interface CurrencyInputProps {
  id?: string;
  value: number;
  onChange: (nextInteger: number) => void;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  suffix?: string;
  className?: string;
  hasError?: boolean;
}

export function CurrencyInput({
  id,
  value,
  onChange,
  disabled = false,
  placeholder = '۰',
  ariaLabel,
  suffix = 'تومان',
  className = '',
  hasError = false,
}: CurrencyInputProps) {
  const autoId = useId();
  const display = value > 0 ? formatPersianNumber(value) : '';

  return (
    <div className="relative flex items-center">
      <input
        id={id ?? autoId}
        type="text"
        inputMode="numeric"
        dir="ltr"
        aria-label={ariaLabel}
        disabled={disabled}
        value={display}
        placeholder={placeholder}
        onChange={(e) => onChange(parseIntegerInput(e.target.value))}
        className={`${BASE_CONTROL_STYLE} h-10 text-left tabular-nums ${suffix ? 'pl-14' : ''} ${
          hasError ? 'border-[#D95B69]' : ''
        } ${className}`}
      />
      {suffix && (
        <span className="pointer-events-none absolute left-3.5 text-[12px] text-[#7B869B] select-none">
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
  value?: string | number | readonly string[];
  onChange?: (e: { target: { value: string } }) => void;
  onValueChange?: (value: string) => void;
  options?: CustomSelectOption[];
  children?: React.ReactNode;
  disabled?: boolean;
  hasError?: boolean;
  className?: string;
  size?: 'sm' | 'md';
  searchable?: boolean;
  'aria-label'?: string;
}

export function Select({
  id,
  value,
  onChange,
  onValueChange,
  options,
  children,
  disabled = false,
  hasError = false,
  className = '',
  size = 'md',
  searchable,
  'aria-label': ariaLabel,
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

  const stringVal = value === undefined || value === null ? '' : String(value);

  return (
    <CustomSelect
      id={id}
      value={stringVal}
      options={parsedOptions}
      disabled={disabled}
      hasError={hasError}
      className={className}
      size={size}
      searchable={searchable}
      ariaLabel={ariaLabel}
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
  ({ hasError = false, className = '', ...rest }, ref) => (
    <textarea
      ref={ref}
      className={`${BASE_CONTROL_STYLE} py-2.5 min-h-[88px] resize-y leading-relaxed ${
        hasError ? 'border-[#D95B69]' : ''
      } ${className}`}
      {...rest}
    />
  )
);
Textarea.displayName = 'Textarea';

export interface FieldLabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
}

export function FieldLabel({
  required,
  children,
  className = '',
  ...rest
}: FieldLabelProps) {
  return (
    <label
      className={`text-[12.5px] font-medium text-[#2E3A50] dark:text-slate-200 flex items-center gap-1 mb-1.5 ${className}`}
      {...rest}
    >
      <span>{children}</span>
      {required && (
        <span className="text-[#C23B4B]" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

export const TextInput = Input;
export const TextArea = Textarea;

