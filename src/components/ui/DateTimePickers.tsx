import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import {
  formatIsoDate,
  formatJalaliDate,
  getGregorianMonthDays,
  getGregorianMonthFirstWeekdaySat0,
  getJalaliMonthDays,
  getJalaliMonthFirstWeekday,
  GREGORIAN_MONTHS_FA,
  gregorianToJalali,
  isoDateToJalali,
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  jalaliPartsToIso,
  parseIsoDate,
} from '../../domain/jalali';
import { toEnglishDigits, toPersianDigits } from '../../domain/formatters';
import { useFloatingPosition } from './useFloatingPosition';
import { getOceanAnchoredPopoverMotion } from './motionPresets';

type CalendarSystem = 'jalali' | 'gregorian';
type PickerViewMode = 'days' | 'months' | 'years';
export type PickerControlSize = 'xs' | 'sm' | 'md' | 'lg';

const PICKER_SIZE_CLASS: Record<PickerControlSize, string> = {
  xs: 'h-8 text-[12px] rounded-[10px]',
  sm: 'h-9 text-[13px] rounded-[10px]',
  md: 'h-10 text-[14px] rounded-[12px]',
  lg: 'h-11 text-[14px] rounded-[12px]',
};

function getTodayIso(): string {
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function parseTimeHm(raw: string | null | undefined): { hour: number; minute: number } | null {
  if (!raw) return null;
  const clean = toEnglishDigits(raw.trim());
  const m = clean.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

function formatTimeHm(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/* ==================== Dedicated Custom ISO Date Picker (Dual Jalali / Gregorian) ==================== */

export interface CustomIsoDatePickerProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (nextIsoDate: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  disabled?: boolean;
  hasError?: boolean;
  required?: boolean;
  clearable?: boolean;
  size?: PickerControlSize;
  align?: 'right' | 'left';
  defaultCalendar?: CalendarSystem;
  className?: string;
}

export function CustomIsoDatePicker({
  id,
  name,
  value,
  onChange,
  placeholder = 'انتخاب تاریخ...',
  ariaLabel = 'انتخاب تاریخ',
  ariaDescribedBy,
  disabled = false,
  hasError = false,
  required = false,
  clearable = false,
  size = 'md',
  align = 'right',
  defaultCalendar = 'jalali',
  className = '',
}: CustomIsoDatePickerProps) {
  const autoId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const todayIso = useMemo(() => getTodayIso(), []);
  const todayGreg = useMemo(() => parseIsoDate(todayIso)!, [todayIso]);
  const todayJalali = useMemo(
    () => gregorianToJalali(todayGreg.year, todayGreg.month, todayGreg.day),
    [todayGreg]
  );

  const selectedGreg = useMemo(() => parseIsoDate(value), [value]);
  const selectedJalali = useMemo(() => isoDateToJalali(value), [value]);

  const [open, setOpen] = useState(false);
  const [calendarMode, setCalendarMode] = useState<CalendarSystem>(defaultCalendar);
  const [viewMode, setViewMode] = useState<PickerViewMode>('days');

  const [jViewYear, setJViewYear] = useState(selectedJalali?.year ?? todayJalali.year);
  const [jViewMonth, setJViewMonth] = useState(selectedJalali?.month ?? todayJalali.month);
  const [gViewYear, setGViewYear] = useState(selectedGreg?.year ?? todayGreg.year);
  const [gViewMonth, setGViewMonth] = useState(selectedGreg?.month ?? todayGreg.month);
  const [yearRangeStart, setYearRangeStart] = useState(
    (selectedJalali?.year ?? todayJalali.year) - 5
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
    if (selectedJalali) {
      setJViewYear(selectedJalali.year);
      setJViewMonth(selectedJalali.month);
    }
    if (selectedGreg) {
      setGViewYear(selectedGreg.year);
      setGViewMonth(selectedGreg.month);
    }
  }, [selectedJalali, selectedGreg]);

  useEffect(() => {
    if (!open) {
      setViewMode('days');
    } else {
      const baseYear = calendarMode === 'jalali' ? jViewYear : gViewYear;
      setYearRangeStart(baseYear - 5);
    }
  }, [open, calendarMode, jViewYear, gViewYear]);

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

  const activeYear = calendarMode === 'jalali' ? jViewYear : gViewYear;
  const activeMonth = calendarMode === 'jalali' ? jViewMonth : gViewMonth;
  const monthNames = calendarMode === 'jalali' ? JALALI_MONTHS : GREGORIAN_MONTHS_FA;

  const monthGrid = useMemo(() => {
    const firstWeekday =
      calendarMode === 'jalali'
        ? getJalaliMonthFirstWeekday(jViewYear, jViewMonth)
        : getGregorianMonthFirstWeekdaySat0(gViewYear, gViewMonth);
    const totalDays =
      calendarMode === 'jalali'
        ? getJalaliMonthDays(jViewYear, jViewMonth)
        : getGregorianMonthDays(gViewYear, gViewMonth);
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    return cells;
  }, [calendarMode, jViewYear, jViewMonth, gViewYear, gViewMonth]);

  const yearGrid = useMemo(
    () => Array.from({ length: 12 }, (_, idx) => yearRangeStart + idx),
    [yearRangeStart]
  );

  const handlePrevStep = () => {
    if (viewMode === 'years') {
      setYearRangeStart((s) => s - 12);
      return;
    }
    if (calendarMode === 'jalali') {
      if (viewMode === 'months') {
        setJViewYear((y) => y - 1);
      } else if (jViewMonth === 1) {
        setJViewMonth(12);
        setJViewYear((y) => y - 1);
      } else {
        setJViewMonth((m) => m - 1);
      }
    } else {
      if (viewMode === 'months') {
        setGViewYear((y) => y - 1);
      } else if (gViewMonth === 1) {
        setGViewMonth(12);
        setGViewYear((y) => y - 1);
      } else {
        setGViewMonth((m) => m - 1);
      }
    }
  };

  const handleNextStep = () => {
    if (viewMode === 'years') {
      setYearRangeStart((s) => s + 12);
      return;
    }
    if (calendarMode === 'jalali') {
      if (viewMode === 'months') {
        setJViewYear((y) => y + 1);
      } else if (jViewMonth === 12) {
        setJViewMonth(1);
        setJViewYear((y) => y + 1);
      } else {
        setJViewMonth((m) => m + 1);
      }
    } else {
      if (viewMode === 'months') {
        setGViewYear((y) => y + 1);
      } else if (gViewMonth === 12) {
        setGViewMonth(1);
        setGViewYear((y) => y + 1);
      } else {
        setGViewMonth((m) => m + 1);
      }
    }
  };

  const handleSelectDay = (day: number) => {
    const nextIso =
      calendarMode === 'jalali'
        ? jalaliPartsToIso(jViewYear, jViewMonth, day)
        : formatIsoDate(gViewYear, gViewMonth, day);
    onChange(nextIso);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleSelectToday = () => {
    setJViewYear(todayJalali.year);
    setJViewMonth(todayJalali.month);
    setGViewYear(todayGreg.year);
    setGViewMonth(todayGreg.month);
    setViewMode('days');
    onChange(todayIso);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const displayLabel = useMemo(() => {
    if (!value) return '';
    if (calendarMode === 'jalali' && selectedJalali) {
      return formatJalaliDate(selectedJalali.year, selectedJalali.month, selectedJalali.day);
    }
    return value;
  }, [value, calendarMode, selectedJalali]);

  const portalPanel =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && !disabled && coords && (
              <motion.div
                key="iso-date-picker-modal"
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
                  width: coords.width,
                  transformOrigin: coords.placement === 'top' ? 'bottom center' : 'top center',
                  zIndex: 9999,
                }}
                className="ocean-glass-overlay rounded-[18px] p-3.5"
              >
                {/* Calendar System Switcher (Shamsi / Gregorian) */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="inline-flex items-center p-0.5 rounded-[10px] bg-[var(--tadbir-surface-subtle)]/85 border border-[var(--tadbir-border)]">
                    <button
                      type="button"
                      onClick={() => {
                        setCalendarMode('jalali');
                        setViewMode('days');
                      }}
                      className={`px-2.5 py-1 text-[11.5px] font-medium rounded-[8px] transition-colors motion-reduce:transition-none cursor-pointer ${
                        calendarMode === 'jalali'
                          ? 'bg-white dark:bg-slate-800 text-[var(--tadbir-text-primary)] font-semibold shadow-xs'
                          : 'text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)]'
                      }`}
                    >
                      شمسی
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCalendarMode('gregorian');
                        setViewMode('days');
                      }}
                      className={`px-2.5 py-1 text-[11.5px] font-medium rounded-[8px] transition-colors motion-reduce:transition-none cursor-pointer ${
                        calendarMode === 'gregorian'
                          ? 'bg-white dark:bg-slate-800 text-[var(--tadbir-text-primary)] font-semibold shadow-xs'
                          : 'text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)]'
                      }`}
                    >
                      میلادی
                    </button>
                  </div>
                  {value && (
                    <span
                      dir="ltr"
                      className="text-[11px] font-mono tabular-nums text-[var(--tadbir-text-muted)]"
                    >
                      {calendarMode === 'jalali' ? toPersianDigits(displayLabel) : value}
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
                      style={
                        viewMode === 'months'
                          ? {
                              backgroundImage:
                                'linear-gradient(135deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                              boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                            }
                          : undefined
                      }
                      className={`h-8 px-2.5 rounded-[10px] text-[13px] font-semibold flex items-center gap-1 transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
                        viewMode === 'months'
                          ? 'text-white'
                          : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                      }`}
                    >
                      <span>{monthNames[activeMonth - 1]}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setYearRangeStart(activeYear - 5);
                        setViewMode((m) => (m === 'years' ? 'days' : 'years'));
                      }}
                      aria-label="انتخاب مستقیم سال"
                      style={
                        viewMode === 'years'
                          ? {
                              backgroundImage:
                                'linear-gradient(135deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                              boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                            }
                          : undefined
                      }
                      className={`h-8 px-2.5 rounded-[10px] text-[13px] font-semibold tabular-nums flex items-center gap-1 transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
                        viewMode === 'years'
                          ? 'text-white'
                          : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                      }`}
                    >
                      <span>
                        {calendarMode === 'jalali' ? toPersianDigits(String(activeYear)) : activeYear}
                      </span>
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

                {/* Years Grid */}
                {viewMode === 'years' && (
                  <div className="pt-3 grid grid-cols-3 gap-1.5">
                    {yearGrid.map((yr) => {
                      const isCurrent = yr === activeYear;
                      return (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => {
                            if (calendarMode === 'jalali') setJViewYear(yr);
                            else setGViewYear(yr);
                            setViewMode('months');
                          }}
                          style={
                            isCurrent
                              ? {
                                  backgroundImage:
                                    'linear-gradient(135deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                                  boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                                }
                              : undefined
                          }
                          className={`h-9 rounded-[10px] text-[13px] tabular-nums transition-all motion-reduce:transition-none cursor-pointer ${
                            isCurrent
                              ? 'text-white font-semibold'
                              : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                          }`}
                        >
                          {calendarMode === 'jalali' ? toPersianDigits(String(yr)) : yr}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Months Grid */}
                {viewMode === 'months' && (
                  <div className="pt-3 grid grid-cols-3 gap-1.5">
                    {monthNames.map((mName, idx) => {
                      const mNum = idx + 1;
                      const isCurrent = mNum === activeMonth;
                      return (
                        <button
                          key={mName}
                          type="button"
                          onClick={() => {
                            if (calendarMode === 'jalali') setJViewMonth(mNum);
                            else setGViewMonth(mNum);
                            setViewMode('days');
                          }}
                          style={
                            isCurrent
                              ? {
                                  backgroundImage:
                                    'linear-gradient(135deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                                  boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                                }
                              : undefined
                          }
                          className={`h-9 rounded-[10px] text-[12.5px] transition-all motion-reduce:transition-none cursor-pointer ${
                            isCurrent
                              ? 'text-white font-semibold'
                              : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                          }`}
                        >
                          {mName}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Days Grid */}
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
                        if (day === null) return <div key={`e-${idx}`} className="h-8" />;
                        const isSelected =
                          calendarMode === 'jalali'
                            ? selectedJalali?.year === jViewYear &&
                              selectedJalali?.month === jViewMonth &&
                              selectedJalali?.day === day
                            : selectedGreg?.year === gViewYear &&
                              selectedGreg?.month === gViewMonth &&
                              selectedGreg?.day === day;
                        const isToday =
                          calendarMode === 'jalali'
                            ? todayJalali.year === jViewYear &&
                              todayJalali.month === jViewMonth &&
                              todayJalali.day === day
                            : todayGreg.year === gViewYear &&
                              todayGreg.month === gViewMonth &&
                              todayGreg.day === day;
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => handleSelectDay(day)}
                            style={
                              isSelected
                                ? {
                                    backgroundImage:
                                      'linear-gradient(135deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                                    boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                                  }
                                : undefined
                            }
                            className={`h-8 rounded-[10px] text-[12.5px] tabular-nums transition-all duration-100 motion-reduce:transition-none cursor-pointer flex items-center justify-center ${
                              isSelected
                                ? 'text-white font-semibold'
                                : isToday
                                  ? 'bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] font-semibold border border-[var(--tadbir-primary-border)]'
                                  : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                            }`}
                          >
                            {calendarMode === 'jalali' ? toPersianDigits(String(day)) : day}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {/* Footer */}
                <div className="flex items-center justify-between pt-3 mt-3 border-t border-[var(--tadbir-border-subtle)]">
                  <button
                    type="button"
                    onClick={handleSelectToday}
                    className="text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
                  >
                    امروز
                  </button>
                  <div className="flex items-center gap-3">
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
      {name && <input type="hidden" name={name} value={value} />}
      <div className="relative flex items-center">
        <button
          ref={triggerRef}
          id={id ?? autoId}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-invalid={hasError || undefined}
          aria-required={required || undefined}
          aria-describedby={ariaDescribedBy}
          data-picker="custom-date"
          onClick={() => !disabled && setOpen((o) => !o)}
          className={`w-full ${PICKER_SIZE_CLASS[size]} bg-[var(--tadbir-control-bg)] border shadow-[0_1px_2px_rgba(15,23,42,0.025)] dark:shadow-none outline-none ps-9 ${
            clearable && value ? 'pe-8' : 'pe-3'
          } flex items-center justify-between gap-2 transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none cursor-pointer focus:outline-none disabled:bg-[var(--tadbir-surface-disabled)] disabled:text-[var(--tadbir-text-disabled)] disabled:border-[var(--tadbir-border)] disabled:shadow-none disabled:cursor-not-allowed ${
            hasError
              ? 'border-[var(--tadbir-control-border-error)] hover:border-[var(--tadbir-control-border-error)] focus-visible:border-[var(--tadbir-control-border-error)] focus-visible:ring-[3px] focus-visible:ring-[var(--tadbir-control-border-error)]/16'
              : open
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
            {displayLabel || placeholder}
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

      {portalPanel}
    </div>
  );
}

/* ==================== Dedicated Custom Time Picker (24-Hour RTL Persian) ==================== */

const QUICK_TIME_PRESETS = ['08:00', '09:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];
const HOURS_24 = Array.from({ length: 24 }, (_, h) => h);
const MINUTES_STEP_5 = Array.from({ length: 12 }, (_, idx) => idx * 5);

export interface CustomTimePickerProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (nextTimeHm: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  disabled?: boolean;
  hasError?: boolean;
  required?: boolean;
  clearable?: boolean;
  size?: PickerControlSize;
  align?: 'right' | 'left';
  className?: string;
}

export function CustomTimePicker({
  id,
  name,
  value,
  onChange,
  placeholder = 'انتخاب ساعت...',
  ariaLabel = 'انتخاب ساعت',
  ariaDescribedBy,
  disabled = false,
  hasError = false,
  required = false,
  clearable = false,
  size = 'md',
  align = 'right',
  className = '',
}: CustomTimePickerProps) {
  const autoId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => parseTimeHm(value), [value]);
  const [open, setOpen] = useState(false);
  const [selHour, setSelHour] = useState(parsed?.hour ?? 9);
  const [selMinute, setSelMinute] = useState(parsed?.minute ?? 0);

  const coords = useFloatingPosition({
    open: open && !disabled,
    triggerRef: containerRef,
    estimatedHeight: 344,
    panelWidth: 288,
    matchTriggerWidth: false,
    align,
    clampVertical: true,
  });

  useEffect(() => {
    if (parsed) {
      setSelHour(parsed.hour);
      setSelMinute(parsed.minute);
    }
  }, [parsed]);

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

  const applyTime = (h: number, m: number, closeAfter = false) => {
    const safeH = ((h % 24) + 24) % 24;
    const safeM = ((m % 60) + 60) % 60;
    setSelHour(safeH);
    setSelMinute(safeM);
    onChange(formatTimeHm(safeH, safeM));
    if (closeAfter) {
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  const selectNow = () => {
    const now = new Date();
    applyTime(now.getHours(), now.getMinutes(), true);
  };

  const portalPanel =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && !disabled && coords && (
              <motion.div
                ref={panelRef}
                role="dialog"
                dir="rtl"
                aria-label="انتخابگر اختصاصی زمان"
                data-testid="custom-time-picker-dialog"
                {...getOceanAnchoredPopoverMotion(coords.placement)}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: coords.width,
                  zIndex: 9999,
                }}
                className="ocean-glass-overlay rounded-[18px] p-3.5"
              >
                {/* Live Readout + 1-min Fine Stepper */}
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[var(--tadbir-border-subtle)]">
                  <span className="text-[12px] font-semibold text-[var(--tadbir-text-secondary)]">
                    ساعت و دقیقه
                  </span>
                  <div dir="ltr" className="flex items-center gap-1.5">
                    <span className="text-[16px] font-bold font-mono tabular-nums text-[var(--tadbir-primary-text)]">
                      {toPersianDigits(formatTimeHm(selHour, selMinute))}
                    </span>
                    <button
                      type="button"
                      aria-label="کاهش ۱ دقیقه"
                      onClick={() => applyTime(selHour, selMinute - 1)}
                      className="w-6 h-6 rounded-[8px] border border-[var(--tadbir-border)] hover:border-[var(--tadbir-control-border-hover)] text-[12px] text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] cursor-pointer"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label="افزایش ۱ دقیقه"
                      onClick={() => applyTime(selHour, selMinute + 1)}
                      className="w-6 h-6 rounded-[8px] border border-[var(--tadbir-border)] hover:border-[var(--tadbir-control-border-hover)] text-[12px] text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="grid grid-cols-4 gap-1 mb-2.5">
                  {QUICK_TIME_PRESETS.map((preset) => {
                    const p = parseTimeHm(preset)!;
                    const active = selHour === p.hour && selMinute === p.minute && Boolean(value);
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => applyTime(p.hour, p.minute, true)}
                        style={
                          active
                            ? {
                                backgroundImage:
                                  'linear-gradient(135deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                                boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                              }
                            : undefined
                        }
                        className={`h-7 rounded-[8px] text-[11.5px] font-mono tabular-nums transition-all motion-reduce:transition-none cursor-pointer ${
                          active
                            ? 'text-white font-semibold'
                            : 'bg-white/65 dark:bg-white/8 text-[var(--tadbir-text-primary)] hover:bg-white dark:hover:bg-white/15'
                        }`}
                      >
                        {toPersianDigits(preset)}
                      </button>
                    );
                  })}
                </div>

                {/* Hour & Minute Columns */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-[var(--tadbir-text-muted)] text-center mb-1">
                      ساعت
                    </p>
                    <div className="max-h-40 overflow-y-auto grid grid-cols-3 gap-1 pe-0.5">
                      {HOURS_24.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => applyTime(h, selMinute)}
                          style={
                            selHour === h
                              ? {
                                  backgroundImage:
                                    'linear-gradient(135deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                                  boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                                }
                              : undefined
                          }
                          className={`h-7 rounded-[8px] text-[12px] tabular-nums transition-all motion-reduce:transition-none cursor-pointer ${
                            selHour === h
                              ? 'text-white font-semibold'
                              : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                          }`}
                        >
                          {toPersianDigits(String(h).padStart(2, '0'))}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-[var(--tadbir-text-muted)] text-center mb-1">
                      دقیقه
                    </p>
                    <div className="max-h-40 overflow-y-auto grid grid-cols-2 gap-1 pe-0.5">
                      {MINUTES_STEP_5.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => applyTime(selHour, m, true)}
                          style={
                            selMinute === m
                              ? {
                                  backgroundImage:
                                    'linear-gradient(135deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                                  boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                                }
                              : undefined
                          }
                          className={`h-7 rounded-[8px] text-[12px] tabular-nums transition-all motion-reduce:transition-none cursor-pointer ${
                            selMinute === m
                              ? 'text-white font-semibold'
                              : 'text-[var(--tadbir-text-primary)] hover:bg-white/80 dark:hover:bg-white/10'
                          }`}
                        >
                          {toPersianDigits(String(m).padStart(2, '0'))}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-[var(--tadbir-border-subtle)]">
                  <button
                    type="button"
                    onClick={selectNow}
                    className="text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
                  >
                    ساعت اکنون
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className="text-[12px] font-medium text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] cursor-pointer"
                  >
                    تأیید و بستن
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <div className="relative flex items-center">
        <button
          ref={triggerRef}
          id={id ?? autoId}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-invalid={hasError || undefined}
          aria-required={required || undefined}
          aria-describedby={ariaDescribedBy}
          data-picker="custom-time"
          onClick={() => !disabled && setOpen((o) => !o)}
          className={`w-full ${PICKER_SIZE_CLASS[size]} bg-[var(--tadbir-control-bg)] border shadow-[0_1px_2px_rgba(15,23,42,0.025)] dark:shadow-none outline-none ps-9 ${
            clearable && value ? 'pe-8' : 'pe-3'
          } flex items-center justify-between gap-2 transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none cursor-pointer focus:outline-none disabled:bg-[var(--tadbir-surface-disabled)] disabled:text-[var(--tadbir-text-disabled)] disabled:border-[var(--tadbir-border)] disabled:shadow-none disabled:cursor-not-allowed ${
            hasError
              ? 'border-[var(--tadbir-control-border-error)] hover:border-[var(--tadbir-control-border-error)] focus-visible:border-[var(--tadbir-control-border-error)] focus-visible:ring-[3px] focus-visible:ring-[var(--tadbir-control-border-error)]/16'
              : open
                ? 'border-[var(--tadbir-focus-ring)] ring-[3px] ring-[var(--tadbir-focus-ring)]/16'
                : 'border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] focus-visible:border-[var(--tadbir-focus-ring)] focus-visible:ring-[3px] focus-visible:ring-[var(--tadbir-focus-ring)]/18'
          }`}
        >
          <Clock
            aria-hidden="true"
            className={`w-4 h-4 absolute start-3 transition-colors ${
              open ? 'text-[var(--tadbir-primary-text)]' : 'text-[var(--tadbir-text-muted)]'
            }`}
          />
          <span
            dir="ltr"
            className={`tabular-nums truncate font-mono ${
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
            aria-label="پاک کردن ساعت"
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

      {portalPanel}
    </div>
  );
}

/* ==================== Combined Custom DateTime Picker (YYYY-MM-DDTHH:MM) ==================== */

export interface CustomDateTimePickerProps {
  id?: string;
  value: string;
  onChange: (nextIsoDateTime: string) => void;
  disabled?: boolean;
  hasError?: boolean;
  size?: PickerControlSize;
  ariaLabel?: string;
  className?: string;
}

export function CustomDateTimePicker({
  id,
  value,
  onChange,
  disabled = false,
  hasError = false,
  size = 'md',
  ariaLabel = 'انتخاب تاریخ و زمان',
  className = '',
}: CustomDateTimePickerProps) {
  const [datePart, timePart] = useMemo(() => {
    if (!value) return ['', '09:00'];
    const sep = value.includes('T') ? 'T' : ' ';
    const [d, t] = value.split(sep);
    return [d?.slice(0, 10) ?? '', t?.slice(0, 5) ?? '09:00'];
  }, [value]);

  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2 ${className}`} aria-label={ariaLabel}>
      <CustomIsoDatePicker
        id={id}
        value={datePart}
        disabled={disabled}
        hasError={hasError}
        size={size}
        ariaLabel={`${ariaLabel} - تاریخ`}
        onChange={(nextDate) => {
          if (!nextDate) onChange('');
          else onChange(`${nextDate}T${timePart || '09:00'}`);
        }}
      />
      <CustomTimePicker
        value={timePart}
        disabled={disabled}
        hasError={hasError}
        size={size}
        ariaLabel={`${ariaLabel} - زمان`}
        onChange={(nextTime) => {
          const baseDate = datePart || getTodayIso();
          onChange(`${baseDate}T${nextTime || '09:00'}`);
        }}
      />
    </div>
  );
}
