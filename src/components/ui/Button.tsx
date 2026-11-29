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
  secondary: 'ocean-btn-secondary',
  subtle:
    'bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-surface-selected)] border border-[var(--tadbir-info-border)]',
  ghost:
    'bg-transparent text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-primary-text)] border border-transparent',
  danger:
    'bg-[var(--tadbir-surface)] text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)]',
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
