import React from 'react';

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  tone?: 'primary' | 'danger';
  ariaLabel?: string;
  label?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function ToggleSwitch({
  checked,
  onChange,
  tone = 'primary',
  ariaLabel,
  label,
  description,
  disabled = false,
  className = '',
}: ToggleSwitchProps) {
  const activeTrack =
    tone === 'danger'
      ? 'bg-[var(--tadbir-error-fg)] border-[var(--tadbir-error-fg)]'
      : 'bg-[var(--tadbir-primary)] border-[var(--tadbir-primary)]';

  const switchBtn = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel ?? label}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      dir="ltr"
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border outline-none p-0.5 transition-[background-color,border-color] duration-200 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--tadbir-surface)] ${
        checked
          ? activeTrack
          : 'bg-[var(--tadbir-surface-subtle)] border-[var(--tadbir-border-strong)] hover:border-[var(--tadbir-primary)]'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-4.5 w-4.5 rounded-full shadow-xs transition-transform duration-200 motion-reduce:transition-none ${
          checked
            ? 'translate-x-5 bg-white'
            : 'translate-x-0 bg-[var(--tadbir-text-secondary)] dark:bg-slate-200'
        }`}
      />
    </button>
  );

  if (!label) {
    return <span className={`inline-flex items-center ${className}`}>{switchBtn}</span>;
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
        {switchBtn}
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
