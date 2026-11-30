import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Leading icon (placed at inline-start in RTL). */
  icon?: React.ReactNode;
  /** Trailing icon (placed at inline-end in RTL). */
  trailingIcon?: React.ReactNode;
  /** Square icon-only button; requires accessible label (`aria-label`, `aria-labelledby`, or `title`). */
  iconOnly?: boolean;
  /** Expands to full width on narrow mobile viewports (<640px) while keeping auto width on desktop. */
  fullWidthMobile?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'btn-brand-primary',
  secondary: 'ocean-btn-secondary',
  subtle:
    'bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-surface-selected)] active:bg-[var(--tadbir-surface-selected)] border border-transparent hover:border-[var(--tadbir-primary-border)]',
  ghost:
    'bg-transparent text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-primary-text)] active:bg-[var(--tadbir-surface-selected)] border border-transparent',
  danger:
    'bg-[var(--tadbir-error-bg)] text-[var(--tadbir-error-fg)] hover:border-[var(--tadbir-control-border-error)]/65 active:bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)]',
};

export const ButtonSizeScopeContext = React.createContext<ButtonSize | null>(null);

/**
 * Canonical P04 Button Geometry Baseline:
 * - xs: 32px height, 10px horiz pad, 12px text, 14px icon, 10px radius
 * - sm: 36px height, 12px horiz pad, 13px text, 16px icon, 10px radius
 * - md: 40px height, 14px horiz pad, 14px text, 16px icon, 12px radius (Desktop default)
 * - lg: 44px height, 16px horiz pad, 14px text, 18px icon, 12px radius (Mobile touch baseline)
 */
const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'h-8 px-[10px] text-[12px] leading-none gap-1.5 rounded-[10px]',
  sm: 'h-9 px-3 text-[13px] leading-none gap-1.5 rounded-[10px]',
  md: 'h-10 px-[14px] text-[14px] leading-none gap-2 rounded-[12px]',
  lg: 'h-11 px-4 text-[14px] leading-none gap-2 rounded-[12px]',
};

const ICON_ONLY_SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'h-8 w-8 p-0 text-[12px] rounded-[10px]',
  sm: 'h-9 w-9 p-0 text-[13px] rounded-[10px]',
  md: 'h-10 w-10 p-0 text-[14px] rounded-[12px]',
  lg: 'h-11 w-11 p-0 text-[14px] rounded-[12px]',
};

const SPINNER_SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-4 h-4',
  lg: 'w-[18px] h-[18px]',
};

const ICON_SLOT_CLASSES: Record<ButtonSize, string> = {
  xs: '[&>svg]:w-3.5 [&>svg]:h-3.5',
  sm: '[&>svg]:w-4 [&>svg]:h-4',
  md: '[&>svg]:w-4 [&>svg]:h-4',
  lg: '[&>svg]:w-[18px] [&>svg]:h-[18px]',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      loading = false,
      disabled,
      icon,
      trailingIcon,
      iconOnly = false,
      fullWidthMobile = false,
      children,
      className = '',
      type = 'button',
      onClick,
      ...rest
    },
    ref
  ) => {
    const scopedSize = React.useContext(ButtonSizeScopeContext);
    const effectiveSize = scopedSize ?? size;
    const isDisabled = Boolean(disabled || loading);

    if (
      import.meta.env.DEV &&
      iconOnly &&
      !rest['aria-label'] &&
      !rest['aria-labelledby'] &&
      !rest.title
    ) {
      // Dev-time reminder without breaking production rendering
      console.warn('Ocean Button with iconOnly requires an accessible aria-label, aria-labelledby, or title.');
    }

    const handleClick: React.MouseEventHandler<HTMLButtonElement> = (e) => {
      if (isDisabled) {
        e.preventDefault();
        return;
      }
      onClick?.(e);
    };

    const sizeCls = iconOnly ? ICON_ONLY_SIZE_CLASSES[effectiveSize] : SIZE_CLASSES[effectiveSize];
    const widthCls = fullWidthMobile && !iconOnly ? 'w-full sm:w-auto min-h-[44px] sm:min-h-0' : '';

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        onClick={handleClick}
        className={`relative inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 outline-none transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:active:scale-100 motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--tadbir-surface)] disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100 select-none ${VARIANT_CLASSES[variant]} ${sizeCls} ${widthCls} ${className}`}
        {...rest}
      >
        {/* Content stays mounted (invisible while loading) to guarantee zero horizontal layout shift */}
        <span
          className={`inline-flex items-center justify-center gap-inherit ${
            iconOnly ? '' : 'gap-[inherit]'
          } ${loading ? 'invisible' : ''}`}
          aria-hidden={loading || undefined}
        >
          {icon && (
            <span
              className={`shrink-0 inline-flex items-center justify-center ${ICON_SLOT_CLASSES[effectiveSize]}`}
              aria-hidden="true"
            >
              {icon}
            </span>
          )}
          {!iconOnly && children}
          {iconOnly && !icon && children}
          {trailingIcon && !iconOnly && (
            <span
              className={`shrink-0 inline-flex items-center justify-center ${ICON_SLOT_CLASSES[effectiveSize]}`}
              aria-hidden="true"
            >
              {trailingIcon}
            </span>
          )}
        </span>

        {loading && (
          <span
            className="absolute inset-0 inline-flex items-center justify-center pointer-events-none"
            aria-hidden="true"
          >
            <Loader2
              className={`${SPINNER_SIZE_CLASSES[effectiveSize]} animate-spin motion-reduce:animate-none shrink-0`}
            />
          </span>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
