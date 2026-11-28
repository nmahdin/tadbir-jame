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
 * Reusable RTL-native animated tab bar with Framer Motion spring indicator (layoutId).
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
  const indicatorId = layoutId ?? `woodsy-tab-indicator-${autoId}`;

  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex items-center gap-1 border-b border-[#DCE4F5] dark:border-slate-800 overflow-x-auto no-scrollbar ${className}`}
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
              className={`relative inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-[color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/25 rounded-t-lg ${
                size === 'sm' ? 'px-3.5 py-2.5 text-[12.5px]' : 'px-4 py-3 text-[13.5px]'
              } ${
                active
                  ? 'font-semibold text-[#0F172A] dark:text-slate-100'
                  : 'font-medium text-[#55627A] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.icon && (
                <span
                  className={
                    active
                      ? 'text-[#2563EB] dark:text-blue-400'
                      : 'text-[#7A87A0] dark:text-slate-500'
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
                      ? 'text-[#2563EB] dark:text-blue-400'
                      : 'text-[#8693AA] dark:text-slate-500'
                  }`}
                >
                  ({tab.badge !== undefined ? tab.badge : formatPersianNumber(tab.count!)})
                </span>
              )}
              {active && (
                <motion.span
                  layoutId={indicatorId}
                  transition={SOFT_SPRING}
                  className="absolute bottom-0 right-0 left-0 h-[2.5px] rounded-full bg-[#2563EB] dark:bg-blue-400"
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
      className={`inline-flex flex-wrap items-center gap-1 p-1 bg-[#E8EEF9]/80 backdrop-blur-sm border border-[#D7E2F6]/80 dark:bg-[#0E172C]/90 dark:border-slate-800 rounded-2xl max-w-full ${className}`}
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
            className={`relative inline-flex items-center gap-1.5 rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-[color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/25 ${
              size === 'sm' ? 'h-8 px-3 text-[12.5px]' : 'h-9 px-3.5 text-[13px]'
            } ${
              active
                ? 'font-semibold text-[#1D4ED8] dark:text-white'
                : 'font-medium text-[#55627A] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {active && (
              <motion.span
                layoutId={indicatorId}
                transition={SOFT_SPRING}
                className="absolute inset-0 rounded-xl bg-white dark:bg-[#2563EB] shadow-[0_2px_8px_rgba(37,99,235,0.14)] dark:shadow-[0_4px_14px_rgba(37,99,235,0.4)]"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {tab.icon && (
                <span
                  className={
                    active
                      ? 'text-[#2563EB] dark:text-white'
                      : 'text-[#7A87A0] dark:text-slate-500'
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
                      ? 'text-[#2563EB] dark:text-blue-100'
                      : 'text-[#8693AA] dark:text-slate-500'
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
