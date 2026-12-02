import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  CURRENT_JALALI_TODAY,
  formatJalaliDate,
  getJalaliMonthDays,
  getJalaliMonthFirstWeekday,
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  parseJalaliDate,
} from '../../domain/jalali';
import { toPersianDigits } from '../../domain/formatters';
import { useFloatingPosition } from './useFloatingPosition';
import { getOceanAnchoredPopoverMotion } from './motionPresets';

export interface JalaliDatePickerProps {
  id?: string;
  value: string;
  onChange: (nextJalaliDate: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  clearable?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  align?: 'right' | 'left';
  className?: string;
}

type CalendarViewMode = 'days' | 'months' | 'years';

const JALALI_SIZE_CLASS: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'h-8 text-[12px] rounded-[10px]',
  sm: 'h-9 text-[13px] rounded-[10px]',
  md: 'h-10 text-[14px] rounded-[12px]',
  lg: 'h-11 text-[14px] rounded-[12px]',
};

const ACTIVE_ACCENT_STYLE: React.CSSProperties = {
  backgroundImage: 'linear-gradient(135deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
  boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
};

export function JalaliDatePicker({
  id,
  value,
  onChange,
  placeholder = 'انتخاب تاریخ...',
  ariaLabel = 'انتخاب تاریخ شمسی',
  disabled = false,
  clearable = false,
  size = 'md',
  align = 'right',
  className = '',
}: JalaliDatePickerProps) {
  const autoId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const parsedSelected = useMemo(() => parseJalaliDate(value), [value]);
  const todayParts = useMemo(() => parseJalaliDate(CURRENT_JALALI_TODAY)!, []);

  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<CalendarViewMode>('days');
  const [viewYear, setViewYear] = useState(parsedSelected?.year ?? todayParts.year);
  const [viewMonth, setViewMonth] = useState(parsedSelected?.month ?? todayParts.month);
  const [yearRangeStart, setYearRangeStart] = useState(
    Math.floor((parsedSelected?.year ?? todayParts.year) / 12) * 12
  );

  const coords = useFloatingPosition({
    open: open && !disabled,
    triggerRef: containerRef,
    estimatedHeight: 404,
    panelWidth: 312,
    matchTriggerWidth: false,
    align,
    clampVertical: true,
  });

  useEffect(() => {
    if (parsedSelected) {
      setViewYear(parsedSelected.year);
      setViewMonth(parsedSelected.month);
    }
  }, [parsedSelected]);

  useEffect(() => {
    if (!open) {
      setViewMode('days');
    } else {
      setYearRangeStart(viewYear - 5);
    }
  }, [open, viewYear]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!panelRef.current || !panelRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc, true);
    };
  }, [open]);

  const monthGrid = useMemo(() => {
    const firstWeekday = getJalaliMonthFirstWeekday(viewYear, viewMonth);
    const totalDays = getJalaliMonthDays(viewYear, viewMonth);
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const yearGrid = useMemo(
    () => Array.from({ length: 12 }, (_, idx) => yearRangeStart + idx),
    [yearRangeStart]
  );

  const handlePrevStep = () => {
    if (viewMode === 'years') {
      setYearRangeStart((s) => s - 12);
      return;
    }
    if (viewMode === 'months') {
      setViewYear((y) => y - 1);
      return;
    }
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextStep = () => {
    if (viewMode === 'years') {
      setYearRangeStart((s) => s + 12);
      return;
    }
    if (viewMode === 'months') {
      setViewYear((y) => y + 1);
      return;
    }
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectDay = (day: number) => {
    onChange(formatJalaliDate(viewYear, viewMonth, day));
    setOpen(false);
    triggerRef.current?.focus();
  };

  const selectToday = () => {
    setViewYear(todayParts.year);
    setViewMonth(todayParts.month);
    setViewMode('days');
    onChange(CURRENT_JALALI_TODAY);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const portalCalendar =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && !disabled && coords && (
              <motion.div
                key="jalali-date-picker-modal"
                ref={panelRef}
                role="dialog"
                dir="rtl"
                aria-label="انتخابگر اختصاصی تاریخ"
                data-testid="custom-date-picker-dialog"
                initial={{ opacity: 0, y: coords.placement === 'top' ? 10 : -10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: coords.placement === 'top' ? 8 : -8, scale: 0.96 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: 312,
                  maxHeight: coords.maxHeight,
                  transformOrigin: coords.placement === 'top' ? 'bottom center' : 'top center',
                  zIndex: 9999,
                }}
                className="ocean-glass-overlay rounded-[18px] p-3.5 overflow-y-auto"
              >
                {/* Unified Top Bar matching CustomIsoDatePicker */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="inline-flex items-center p-0.5 rounded-[10px] bg-[var(--tadbir-surface-subtle)]/85 border border-[var(--tadbir-border)]">
                    <span className="px-2.5 py-1 text-[11.5px] font-semibold rounded-[8px] bg-white dark:bg-slate-800 text-[var(--tadbir-text-primary)] shadow-xs">
                      تقویم شمسی
                    </span>
                  </div>
                  {value && (
                    <span
                      dir="ltr"
                      className="text-[11px] font-mono tabular-nums text-[var(--tadbir-text-muted)]"
                    >
                      {toPersianDigits(value)}
                    </span>
                  )}
                </div>

                {/* Month & Year Navigation Header */}
                <div className="flex items-center justify-between gap-1.5 pb-2.5 border-b border-[var(--tadbir-border-subtle)]">
                  <button
                    type="button"
                    aria-label={
                      viewMode === 'years'
                        ? 'بازه سال قبل'
                        : viewMode === 'months'
                          ? 'سال قبل'
                          : 'ماه قبل'
                    }
                    onClick={handlePrevStep}
                    className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[var(--tadbir-text-secondary)] hover:bg-white/80 dark:hover:bg-white/10 hover:text-[var(--tadbir-text-primary)] transition-colors motion-reduce:transition-none cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <div className="flex items-center justify-center gap-1.5 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => setViewMode((m) => (m === 'months' ? 'days' : 'months'))}
                      aria-label="انتخاب مستقیم ماه"
                      style={viewMode === 'months' ? ACTIVE_ACCENT_STYLE : undefined}
                      className={`h-8 px-2.5 rounded-[10px] text-[13px] font-semibold flex items-center gap-1 transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
                        viewMode === 'months'
                          ? 'text-white'
                          : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                      }`}
                    >
                      <span>{JALALI_MONTHS[viewMonth - 1]}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setYearRangeStart(viewYear - 5);
                        setViewMode((m) => (m === 'years' ? 'days' : 'years'));
                      }}
                      aria-label="انتخاب مستقیم سال"
                      style={viewMode === 'years' ? ACTIVE_ACCENT_STYLE : undefined}
                      className={`h-8 px-2.5 rounded-[10px] text-[13px] font-semibold tabular-nums flex items-center gap-1 transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
                        viewMode === 'years'
                          ? 'text-white'
                          : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                      }`}
                    >
                      <span>{toPersianDigits(String(viewYear))}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label={
                      viewMode === 'years'
                        ? 'بازه سال بعد'
                        : viewMode === 'months'
                          ? 'سال بعد'
                          : 'ماه بعد'
                    }
                    onClick={handleNextStep}
                    className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[var(--tadbir-text-secondary)] hover:bg-white/80 dark:hover:bg-white/10 hover:text-[var(--tadbir-text-primary)] transition-colors motion-reduce:transition-none cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {/* View 1: Direct Year Selection Grid */}
                {viewMode === 'years' && (
                  <div className="pt-3 grid grid-cols-3 gap-1.5">
                    {yearGrid.map((yr) => {
                      const isCurrent = yr === viewYear;
                      const isThisYear = yr === todayParts.year;
                      return (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => {
                            setViewYear(yr);
                            setViewMode('months');
                          }}
                          style={isCurrent ? ACTIVE_ACCENT_STYLE : undefined}
                          className={`h-9 rounded-[10px] text-[13px] tabular-nums transition-all motion-reduce:transition-none cursor-pointer ${
                            isCurrent
                              ? 'text-white font-semibold'
                              : isThisYear
                                ? 'bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] font-semibold border border-[var(--tadbir-primary-border)]'
                                : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                          }`}
                        >
                          {toPersianDigits(String(yr))}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* View 2: Direct Month Selection Grid */}
                {viewMode === 'months' && (
                  <div className="pt-3 grid grid-cols-3 gap-1.5">
                    {JALALI_MONTHS.map((mName, idx) => {
                      const mNum = idx + 1;
                      const isCurrent = mNum === viewMonth;
                      const isThisMonth = viewYear === todayParts.year && mNum === todayParts.month;
                      return (
                        <button
                          key={mName}
                          type="button"
                          onClick={() => {
                            setViewMonth(mNum);
                            setViewMode('days');
                          }}
                          style={isCurrent ? ACTIVE_ACCENT_STYLE : undefined}
                          className={`h-9 rounded-[10px] text-[12.5px] transition-all motion-reduce:transition-none cursor-pointer ${
                            isCurrent
                              ? 'text-white font-semibold'
                              : isThisMonth
                                ? 'bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] font-semibold border border-[var(--tadbir-primary-border)]'
                                : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                          }`}
                        >
                          {mName}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* View 3: Standard Days Grid */}
                {viewMode === 'days' && (
                  <>
                    <div className="grid grid-cols-7 gap-1 mt-2.5 mb-1">
                      {JALALI_WEEKDAYS_SHORT.map((wd) => (
                        <div
                          key={wd}
                          className="h-7 flex items-center justify-center text-[11.5px] font-medium text-[var(--tadbir-text-muted)]"
                        >
                          {wd}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {monthGrid.map((day, idx) => {
                        if (day === null) {
                          return <div key={`empty-${idx}`} className="h-8" />;
                        }
                        const isSelected =
                          parsedSelected?.year === viewYear &&
                          parsedSelected?.month === viewMonth &&
                          parsedSelected?.day === day;
                        const isToday =
                          todayParts.year === viewYear &&
                          todayParts.month === viewMonth &&
                          todayParts.day === day;

                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => selectDay(day)}
                            style={isSelected ? ACTIVE_ACCENT_STYLE : undefined}
                            className={`h-8 rounded-[10px] text-[12.5px] tabular-nums transition-all duration-100 motion-reduce:transition-none cursor-pointer flex items-center justify-center ${
                              isSelected
                                ? 'text-white font-semibold'
                                : isToday
                                  ? 'bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] font-semibold border border-[var(--tadbir-primary-border)]'
                                  : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                            }`}
                          >
                            {toPersianDigits(String(day))}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {/* Unified Footer */}
                <div className="flex items-center justify-between pt-3 mt-3 border-t border-[var(--tadbir-border-subtle)]">
                  <button
                    type="button"
                    onClick={selectToday}
                    className="text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
                  >
                    امروز
                  </button>
                  <div className="flex items-center gap-3">
                    {viewMode !== 'days' && (
                      <button
                        type="button"
                        onClick={() => setViewMode('days')}
                        className="text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
                      >
                        بازگشت
                      </button>
                    )}
                    {value && (
                      <button
                        type="button"
                        onClick={() => {
                          onChange('');
                          setOpen(false);
                          triggerRef.current?.focus();
                        }}
                        className="text-[12px] text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-error-fg)] cursor-pointer"
                      >
                        پاک کردن
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        triggerRef.current?.focus();
                      }}
                      className="text-[12px] text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] cursor-pointer"
                    >
                      بستن
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <button
          ref={triggerRef}
          id={id ?? autoId}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="dialog"
          data-picker="custom-date"
          onClick={() => !disabled && setOpen((o) => !o)}
          className={`w-full ${JALALI_SIZE_CLASS[size]} bg-[var(--tadbir-control-bg)] border shadow-[0_1px_2px_rgba(15,23,42,0.025)] dark:shadow-none outline-none ps-9 ${
            clearable && value ? 'pe-8' : 'pe-3'
          } flex items-center justify-between gap-2 transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none cursor-pointer focus:outline-none disabled:bg-[var(--tadbir-surface-disabled)] disabled:text-[var(--tadbir-text-disabled)] disabled:border-[var(--tadbir-border)] disabled:shadow-none disabled:cursor-not-allowed ${
            open
              ? 'border-[var(--tadbir-focus-ring)] ring-[3px] ring-[var(--tadbir-focus-ring)]/16'
              : 'border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] focus-visible:border-[var(--tadbir-focus-ring)] focus-visible:ring-[3px] focus-visible:ring-[var(--tadbir-focus-ring)]/18'
          }`}
        >
          <Calendar
            aria-hidden="true"
            className={`w-4 h-4 absolute start-3 transition-colors ${
              open ? 'text-[var(--tadbir-primary-text)]' : 'text-[var(--tadbir-text-muted)]'
            }`}
          />
          <span
            dir="ltr"
            className={`tabular-nums truncate ${
              value
                ? 'text-[var(--tadbir-text-primary)] font-medium'
                : 'text-[var(--tadbir-text-muted)] font-normal'
            }`}
          >
            {value ? toPersianDigits(value) : placeholder}
          </span>
        </button>

        {clearable && value && !disabled && (
          <button
            type="button"
            aria-label="پاک کردن تاریخ"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
              triggerRef.current?.focus();
            }}
            className="absolute end-2 p-1 rounded-[8px] text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] transition-colors motion-reduce:transition-none cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {portalCalendar}
    </div>
  );
}
