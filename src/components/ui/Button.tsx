import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'btn-brand-primary',
  secondary:
    'bg-white/95 text-[#0F172A] hover:bg-[#EBF2FF] hover:text-[#1D4ED8] active:bg-[#DBEAFE] border border-[#D4DFF2] shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:bg-[#17233D]/88 dark:text-slate-100 dark:border-slate-700/75 dark:hover:bg-blue-500/20 dark:hover:text-blue-200',
  subtle:
    'bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] active:bg-[#BFDBFE] border border-[#BFDBFE]/80 dark:bg-blue-500/18 dark:text-blue-300 dark:border-blue-400/28 dark:hover:bg-blue-500/28',
  ghost:
    'bg-transparent text-[#475569] hover:bg-[#EBF2FF] hover:text-[#1D4ED8] border border-transparent dark:text-slate-300 dark:hover:bg-blue-500/15 dark:hover:text-blue-300',
  danger:
    'bg-white/95 text-[#E11D48] hover:bg-[#FFE4E6] active:bg-[#FECDD3] border border-[#FECDD3] dark:bg-rose-950/35 dark:text-rose-300 dark:border-rose-800/60 dark:hover:bg-rose-900/55',
};

export const ButtonSizeScopeContext = React.createContext<ButtonSize | null>(null);

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-[11.5px] gap-1 rounded-lg',
  sm: 'h-8.5 px-3 text-[12.5px] gap-1.5 rounded-xl',
  md: 'h-10 px-4 text-[13.5px] gap-2 rounded-xl',
  lg: 'h-11 px-5 text-[14px] gap-2 rounded-xl',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      loading = false,
      disabled,
      icon,
      children,
      className = '',
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const scopedSize = React.useContext(ButtonSizeScopeContext);
    const effectiveSize = scopedSize ?? size;
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={`inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 transition-[background-color,color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100 select-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[effectiveSize]} ${className}`}
        {...rest}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
        ) : icon ? (
          <span className="shrink-0 flex items-center" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
