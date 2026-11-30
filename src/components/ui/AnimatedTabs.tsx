import React, { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { formatPersianNumber } from '../../domain/formatters';
import { OCEAN_EASE_STANDARD, SPRING_NAV_INDICATOR } from './motionPresets';

export interface AnimatedTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  badge?: string | number;
  icon?: React.ReactNode;
}

interface AnimatedTabsProps<T extends string> {
  tabs: AnimatedTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  variant?: 'segmented' | 'underline';
  size?: 'sm' | 'md';
  layoutId?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Reusable RTL-native frosted capsule tab bar with filled primary active state
 * and silky spring indicator glide.
 */
export function AnimatedTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  variant = 'segmented',
  size = 'md',
  layoutId,
  ariaLabel = 'تب‌های بخش',
  className = '',
}: AnimatedTabsProps<T>) {
  const autoId = useId();
  const prefersReducedMotion = useReducedMotion();
  const indicatorId = prefersReducedMotion ? undefined : (layoutId ?? `tadbir-tab-indicator-${autoId}`);

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-1 p-1.5 bg-[var(--tadbir-glass-subtle)] backdrop-blur-md rounded-full max-w-full shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)] ${
        variant === 'underline' ? '' : ''
      } ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative inline-flex items-center gap-1.5 rounded-full whitespace-nowrap shrink-0 cursor-pointer transition-all duration-[150ms] active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
              size === 'sm' ? 'h-8 px-3.5 text-[12.5px]' : 'h-9 px-4 text-[13px]'
            } ${
              active
                ? 'font-semibold text-[var(--tadbir-primary-fg)]'
                : 'font-medium text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]/70'
            }`}
          >
            {active && (
              <motion.span
                layoutId={indicatorId}
                transition={prefersReducedMotion ? { duration: 0 } : SPRING_NAV_INDICATOR}
                className="absolute inset-0 rounded-full"
                style={{
                  backgroundImage: 'linear-gradient(270deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                  boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                }}
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {tab.icon && (
                <span
                  aria-hidden="true"
                  className={
                    active
                      ? 'text-white/95'
                      : 'text-[var(--tadbir-text-muted)]'
                  }
                >
                  {tab.icon}
                </span>
              )}
              <span>{tab.label}</span>
              {(tab.count !== undefined || tab.badge !== undefined) && (
                <span
                  className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-full ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'text-[var(--tadbir-text-muted)]'
                  }`}
                >
                  {tab.badge !== undefined ? tab.badge : formatPersianNumber(tab.count!)}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface AnimatedTabPanelProps {
  activeKey?: string;
  tabKey?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Non-blocking tab content wrapper: switches immediately without exit-wait lag
 * so rapid tab switches always accept user input immediately.
 */
export function AnimatedTabPanel({
  activeKey,
  tabKey,
  children,
  className = '',
}: AnimatedTabPanelProps) {
  const prefersReducedMotion = useReducedMotion();
  const keyVal = activeKey ?? tabKey ?? 'panel';

  return (
    <motion.div
      key={keyVal}
      role="tabpanel"
      initial={prefersReducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.14, ease: OCEAN_EASE_STANDARD }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
