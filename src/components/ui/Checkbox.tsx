import React, { useId } from 'react';
import { Check, Minus } from 'lucide-react';

export interface CheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  label?: React.ReactNode;
  description?: string;
  disabled?: boolean;
  hasError?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Accessible custom checkbox aligned with Ocean Semantic Color System and WCAG 1.4.11 control contrast.
 */
export function Checkbox({
  checked,
  indeterminate = false,
  onChange,
  ariaLabel,
  label,
  description,
  disabled = false,
  hasError = false,
  size = 'md',
  className = '',
}: CheckboxProps) {
  const isActive = checked || indeterminate;
  const boxDims = size === 'sm' ? 'w-[18px] h-[18px] rounded-[6px]' : 'w-5 h-5 rounded-[6px]';

  const control = (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={ariaLabel}
      aria-invalid={hasError || undefined}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`inline-flex items-center justify-center shrink-0 border outline-none transition-[background-color,border-color,box-shadow] duration-150 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--tadbir-surface)] ${boxDims} ${
        isActive
          ? hasError
            ? 'bg-[var(--tadbir-error-fg)] border-[var(--tadbir-error-fg)] text-white'
            : 'bg-[var(--tadbir-primary)] border-[var(--tadbir-primary)] text-[var(--tadbir-primary-fg)]'
          : hasError
            ? 'bg-[var(--tadbir-control-bg)] border-[var(--tadbir-control-border-error)] text-transparent hover:bg-[var(--tadbir-error-bg)]'
            : 'bg-[var(--tadbir-control-bg)] border-[var(--tadbir-border-strong)] text-transparent hover:border-[var(--tadbir-primary)] hover:bg-[var(--tadbir-surface-hover)]'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      {indeterminate ? (
        <Minus className="w-3 h-3 stroke-[2.8]" aria-hidden="true" />
      ) : (
        <Check
          className={`w-3 h-3 stroke-[2.8] transition-transform duration-150 motion-reduce:transition-none ${
            checked ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
          }`}
          aria-hidden="true"
        />
      )}
    </button>
  );

  if (!label) {
    return <span className={`inline-flex items-center ${className}`}>{control}</span>;
  }

  return (
    <div
      className={`inline-flex ${description ? 'items-start' : 'items-center'} gap-2.5 select-none ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
      } ${className}`}
      onClick={() => !disabled && onChange(!checked)}
    >
      <span
        className={`inline-flex items-center shrink-0 ${description ? 'mt-[1px]' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        {control}
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-[var(--tadbir-text-primary)] leading-snug">
          {label}
        </span>
        {description && (
          <span className="block text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 leading-relaxed">
            {description}
          </span>
        )}
      </span>
    </div>
  );
}

/* ==================== Ocean Accessible RadioGroup ==================== */

export interface RadioGroupOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps {
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options: RadioGroupOption[];
  ariaLabel?: string;
  orientation?: 'vertical' | 'horizontal';
  disabled?: boolean;
  hasError?: boolean;
  className?: string;
}

export function RadioGroup({
  name,
  value,
  onChange,
  options,
  ariaLabel,
  orientation = 'vertical',
  disabled = false,
  hasError = false,
  className = '',
}: RadioGroupProps) {
  const autoName = useId();
  const groupName = name ?? `tadbir-radio-${autoName}`;

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-invalid={hasError || undefined}
      className={`${
        orientation === 'horizontal' ? 'flex flex-wrap items-center gap-4' : 'flex flex-col gap-2.5'
      } ${className}`}
    >
      {options.map((opt) => {
        const isChecked = value === opt.value;
        const isDisabled = disabled || Boolean(opt.disabled);
        const optionId = `${groupName}-${opt.value}`;
        return (
          <label
            key={opt.value}
            htmlFor={optionId}
            className={`inline-flex ${opt.description ? 'items-start' : 'items-center'} gap-2.5 select-none ${
              isDisabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <span className={`relative ${opt.description ? 'mt-[1px]' : ''} inline-flex items-center justify-center shrink-0`}>
              <input
                id={optionId}
                type="radio"
                name={groupName}
                value={opt.value}
                checked={isChecked}
                disabled={isDisabled}
                onChange={() => !isDisabled && onChange(opt.value)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={`w-5 h-5 rounded-full border flex items-center justify-center transition-[border-color,background-color] duration-150 motion-reduce:transition-none peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--tadbir-focus-ring)] peer-focus-visible:ring-offset-1 peer-focus-visible:ring-offset-[var(--tadbir-surface)] ${
                  isChecked
                    ? hasError
                      ? 'border-[var(--tadbir-error-fg)] bg-[var(--tadbir-control-bg)]'
                      : 'border-[var(--tadbir-primary)] bg-[var(--tadbir-control-bg)]'
                    : hasError
                      ? 'border-[var(--tadbir-control-border-error)] bg-[var(--tadbir-control-bg)]'
                      : 'border-[var(--tadbir-border-strong)] bg-[var(--tadbir-control-bg)] hover:border-[var(--tadbir-primary)]'
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full transition-transform duration-150 motion-reduce:transition-none ${
                    isChecked
                      ? hasError
                        ? 'scale-100 bg-[var(--tadbir-error-fg)]'
                        : 'scale-100 bg-[var(--tadbir-primary)]'
                      : 'scale-0 bg-transparent'
                  }`}
                />
              </span>
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-[var(--tadbir-text-primary)] leading-snug">
                {opt.label}
              </span>
              {opt.description && (
                <span className="block text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 leading-relaxed">
                  {opt.description}
                </span>
              )}
            </span>
          </label>
        );
      })}
    </div>
  );
}
