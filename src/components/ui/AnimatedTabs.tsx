import React, { useId } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { formatPersianNumber } from '../../domain/formatters';
import { SILK_EASE, SOFT_SPRING } from './motionPresets';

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
 * Reusable RTL-native animated tab bar aligned with Ocean semantic tokens.
 * Compositor-only transform/opacity transitions; respects prefers-reduced-motion.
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
  const indicatorId = layoutId ?? `tadbir-tab-indicator-${autoId}`;

  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex items-center gap-1 border-b border-[var(--tadbir-border)] overflow-x-auto no-scrollbar ${className}`}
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
              className={`relative inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-[color,transform] duration-150 motion-reduce:transition-none active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] rounded-t-[10px] ${
                size === 'sm' ? 'px-3.5 py-2.5 text-[13px]' : 'px-4 py-3 text-[14px]'
              } ${
                active
                  ? 'font-semibold text-[var(--tadbir-text-primary)]'
                  : 'font-medium text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]'
              }`}
            >
              {tab.icon && (
                <span
                  aria-hidden="true"
                  className={
                    active
                      ? 'text-[var(--tadbir-primary-text)]'
                      : 'text-[var(--tadbir-text-muted)]'
                  }
                >
                  {tab.icon}
                </span>
              )}
              <span>{tab.label}</span>
              {(tab.count !== undefined || tab.badge !== undefined) && (
                <span
                  className={`text-[11.5px] tabular-nums ${
                    active
                      ? 'text-[var(--tadbir-primary-text)]'
                      : 'text-[var(--tadbir-text-muted)]'
                  }`}
                >
                  ({tab.badge !== undefined ? tab.badge : formatPersianNumber(tab.count!)})
                </span>
              )}
              {active && (
                <motion.span
                  layoutId={indicatorId}
                  transition={SOFT_SPRING}
                  className="absolute bottom-0 right-0 left-0 h-[2.5px] rounded-full bg-[var(--tadbir-primary)]"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-1 p-1 bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border)] rounded-[14px] max-w-full ${className}`}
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
            className={`relative inline-flex items-center gap-1.5 rounded-[10px] whitespace-nowrap shrink-0 cursor-pointer transition-[color,transform] duration-150 motion-reduce:transition-none active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
              size === 'sm' ? 'h-8 px-3 text-[12.5px]' : 'h-9 px-3.5 text-[13px]'
            } ${
              active
                ? 'font-semibold text-[var(--tadbir-primary-text)] dark:text-white'
                : 'font-medium text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={indicatorId}
                transition={SOFT_SPRING}
                className="absolute inset-0 rounded-[10px] bg-[var(--tadbir-surface)] dark:bg-[var(--tadbir-primary)] border border-[var(--tadbir-border-subtle)] dark:border-transparent shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {tab.icon && (
                <span
                  aria-hidden="true"
                  className={
                    active
                      ? 'text-[var(--tadbir-primary-text)] dark:text-white'
                      : 'text-[var(--tadbir-text-muted)]'
                  }
                >
                  {tab.icon}
                </span>
              )}
              <span>{tab.label}</span>
              {(tab.count !== undefined || tab.badge !== undefined) && (
                <span
                  className={`text-[11.5px] tabular-nums ${
                    active
                      ? 'text-[var(--tadbir-primary-text)] dark:text-blue-100'
                      : 'text-[var(--tadbir-text-muted)]'
                  }`}
                >
                  ({tab.badge !== undefined ? tab.badge : formatPersianNumber(tab.count!)})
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
 * Smooth compositor-only tab content transition wrapper.
 */
export function AnimatedTabPanel({
  activeKey,
  tabKey,
  children,
  className = '',
}: AnimatedTabPanelProps) {
  const keyVal = activeKey ?? tabKey ?? 'panel';
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={keyVal}
        role="tabpanel"
        initial={{ opacity: 0, y: 7 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -5 }}
        transition={{ duration: 0.19, ease: SILK_EASE }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
