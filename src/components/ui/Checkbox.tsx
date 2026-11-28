import React from 'react';
import { Check, Minus } from 'lucide-react';

interface CheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  label?: React.ReactNode;
  description?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Softly rounded, accessible custom checkbox consistent with Woodsy Toys Indigo-Slate UI.
 */
export function Checkbox({
  checked,
  indeterminate = false,
  onChange,
  ariaLabel,
  label,
  description,
  disabled = false,
  size = 'md',
  className = '',
}: CheckboxProps) {
  const isActive = checked || indeterminate;
  const boxDims = size === 'sm' ? 'w-[18px] h-[18px] rounded-[6px]' : 'w-5 h-5 rounded-[7px]';

  const control = (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`inline-flex items-center justify-center shrink-0 border transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/35 ${boxDims} ${
        isActive
          ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-[0_2px_6px_rgba(37,99,235,0.35)]'
          : 'bg-white dark:bg-[#111B31] border-[#CBD5E7] dark:border-slate-600 text-transparent hover:border-[#2563EB]/75 hover:bg-[#EFF6FF] dark:hover:bg-blue-500/15'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      {indeterminate ? (
        <Minus className="w-3 h-3 stroke-[2.8]" aria-hidden="true" />
      ) : (
        <Check
          className={`w-3 h-3 stroke-[2.8] transition-transform duration-150 ${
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
      className={`inline-flex items-start gap-2.5 select-none ${
        disabled ? 'opacity-60' : 'cursor-pointer'
      } ${className}`}
      onClick={() => !disabled && onChange(!checked)}
    >
      <span
        className="mt-0.5"
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        {control}
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-[#0F172A] dark:text-slate-100 leading-snug">
          {label}
        </span>
        {description && (
          <span className="block text-[11.5px] text-[#64748B] dark:text-slate-400 mt-0.5 leading-relaxed">
            {description}
          </span>
        )}
      </span>
    </div>
  );
}
