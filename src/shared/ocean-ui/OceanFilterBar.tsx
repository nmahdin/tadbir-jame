import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { toPersianDigits } from '../../core/logic/platformRules';
import { OceanButton, OceanInput } from './OceanPrimitives';

export interface OceanFilterBarProps {
  searchValue: string;
  onSearchChange: (next: string) => void;
  searchPlaceholder?: string;
  activeFilterCount: number;
  onResetFilters: () => void;
  children?: React.ReactNode;
  defaultExpanded?: boolean;
  extraActions?: React.ReactNode;
  filterColumns?: 2 | 3 | 4;
  className?: string;
}

/**
 * Unified Search + Expandable Filter Drawer Panel across Platform, Organization, HRM, and CRM modules.
 * Places a clean search box alongside a "فیلترها" toggle button that smoothly reveals
 * structured filters underneath without cluttering the page header.
 */
export const OceanFilterBar: React.FC<OceanFilterBarProps> = ({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'جستجو...',
  activeFilterCount,
  onResetFilters,
  children,
  defaultExpanded = false,
  extraActions,
  filterColumns = 4,
  className = '',
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const hasFilters = Boolean(children);

  const gridClass =
    filterColumns === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : filterColumns === 3
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div
      className={`rounded-[18px] bg-white dark:bg-[var(--tadbir-surface)] border border-[var(--tadbir-border-subtle)] shadow-[var(--tadbir-shadow-card)] p-3.5 sm:p-4 space-y-3 ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="flex-1 min-w-0">
          <OceanInput
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            leadingIcon={<Search className="w-4 h-4" />}
            clearable
            onClear={() => onSearchChange('')}
            aria-label={searchPlaceholder}
          />
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {hasFilters && (
            <OceanButton
              variant={expanded || activeFilterCount > 0 ? 'primary' : 'secondary'}
              size="md"
              icon={<Filter className="w-4 h-4" />}
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
            >
              <span>فیلترها</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-white/25 text-white text-[11px] font-bold tabular-nums">
                  {toPersianDigits(activeFilterCount)}
                </span>
              )}
            </OceanButton>
          )}

          {activeFilterCount > 0 && (
            <OceanButton
              variant="ghost"
              size="md"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={onResetFilters}
            >
              پاک‌سازی
            </OceanButton>
          )}

          {extraActions}
        </div>
      </div>

      {hasFilters && (
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              key="ocean-filter-panel"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className={`pt-3 border-t border-[var(--tadbir-border-subtle)] grid ${gridClass} gap-3`}>
                {children}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
};
