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

export interface JalaliDatePickerProps {
  id?: string;
  value: string;
  onChange: (nextJalaliDate: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  clearable?: boolean;
  size?: 'sm' | 'md';
  align?: 'right' | 'left';
  className?: string;
}

type CalendarViewMode = 'days' | 'months' | 'years';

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
    estimatedHeight: 332,
    panelWidth: 300,
    matchTriggerWidth: false,
    align,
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
  }, [open]);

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
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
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

  const yearGrid = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => yearRangeStart + idx);
  }, [yearRangeStart]);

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
  };

  const selectToday = () => {
    setViewYear(todayParts.year);
    setViewMonth(todayParts.month);
    setViewMode('days');
    onChange(CURRENT_JALALI_TODAY);
    setOpen(false);
  };

  const heightCls = size === 'sm' ? 'h-9 text-[12.5px] px-3' : 'h-10 text-[13.5px] px-3.5';

  const portalCalendar =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && !disabled && coords && (
              <motion.div
                ref={panelRef}
                role="dialog"
                dir="rtl"
                aria-label="تقویم شمسی"
                initial={{
                  opacity: 0,
                  y: coords.placement === 'top' ? 6 : -6,
                  scale: 0.98,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: coords.placement === 'top' ? 4 : -4,
                  scale: 0.98,
                }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: 300,
                  zIndex: 9999,
                }}
                className="bg-white dark:bg-[#131F3B] border border-[#D4DFF2] dark:border-slate-700/80 rounded-2xl shadow-[0_24px_52px_-12px_rgba(30,58,138,0.24)] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.65)] p-3.5"
              >
                {/* Header Month / Year Interactive Controls */}
                <div className="flex items-center justify-between gap-1.5 pb-3 border-b border-[#EDF0F6] dark:border-slate-800">
                  <button
                    type="button"
                    aria-label={viewMode === 'years' ? 'بازه سال قبل' : viewMode === 'months' ? 'سال قبل' : 'ماه قبل'}
                    onClick={handlePrevStep}
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-[#4B566B] dark:text-slate-300 hover:bg-[#EFF4FD] dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer shrink-0"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  <div className="flex items-center justify-center gap-1.5 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => setViewMode((m) => (m === 'months' ? 'days' : 'months'))}
                      aria-label="انتخاب مستقیم ماه"
                      className={`h-8 px-2.5 rounded-xl text-[13px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                        viewMode === 'months'
                          ? 'bg-[#2563EB] text-white'
                          : 'text-[#0F172A] dark:text-slate-100 hover:bg-[#EFF4FD] dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{JALALI_MONTHS[viewMonth - 1]}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setYearRangeStart(viewYear - 5);
                        setViewMode((m) => (m === 'years' ? 'days' : 'years'));
                      }}
                      aria-label="انتخاب مستقیم سال"
                      className={`h-8 px-2.5 rounded-xl text-[13px] font-semibold tabular-nums flex items-center gap-1 transition-colors cursor-pointer ${
                        viewMode === 'years'
                          ? 'bg-[#2563EB] text-white'
                          : 'text-[#0F172A] dark:text-slate-100 hover:bg-[#EFF4FD] dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{toPersianDigits(String(viewYear))}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label={viewMode === 'years' ? 'بازه سال بعد' : viewMode === 'months' ? 'سال بعد' : 'ماه بعد'}
                    onClick={handleNextStep}
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-[#4B566B] dark:text-slate-300 hover:bg-[#EFF4FD] dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                {/* View 1: Direct Year Selection Grid */}
                {viewMode === 'years' && (
                  <div className="pt-3">
                    <p className="text-[11.5px] text-[#6F7A90] text-center mb-2.5 tabular-nums">
                      انتخاب سال ({toPersianDigits(String(yearGrid[0]))} تا{' '}
                      {toPersianDigits(String(yearGrid[yearGrid.length - 1]))})
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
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
                            className={`h-9 rounded-xl text-[13px] tabular-nums transition-all cursor-pointer ${
                              isCurrent
                                ? 'bg-[#2563EB] text-white font-semibold shadow-xs'
                                : isThisYear
                                  ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-200 font-semibold border border-[#BFDBFE] dark:border-blue-500/40'
                                  : 'text-[#1F293B] dark:text-slate-200 hover:bg-[#F3F6FB] dark:hover:bg-slate-800'
                            }`}
                          >
                            {toPersianDigits(String(yr))}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* View 2: Direct Month Selection Grid */}
                {viewMode === 'months' && (
                  <div className="pt-3">
                    <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 text-center mb-2.5">
                      انتخاب ماه سال {toPersianDigits(String(viewYear))}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {JALALI_MONTHS.map((mName, idx) => {
                        const mNum = idx + 1;
                        const isCurrent = mNum === viewMonth;
                        const isThisMonth =
                          viewYear === todayParts.year && mNum === todayParts.month;
                        return (
                          <button
                            key={mName}
                            type="button"
                            onClick={() => {
                              setViewMonth(mNum);
                              setViewMode('days');
                            }}
                            className={`h-9 rounded-xl text-[12.5px] transition-all cursor-pointer ${
                              isCurrent
                                ? 'bg-[#2563EB] text-white font-semibold shadow-xs'
                                : isThisMonth
                                  ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-200 font-semibold border border-[#BFDBFE] dark:border-blue-500/40'
                                  : 'text-[#1F293B] dark:text-slate-200 hover:bg-[#F3F6FB] dark:hover:bg-slate-800'
                            }`}
                          >
                            {mName}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* View 3: Standard Days Grid */}
                {viewMode === 'days' && (
                  <>
                    <div className="grid grid-cols-7 gap-1 mt-2.5 mb-1">
                      {JALALI_WEEKDAYS_SHORT.map((wd) => (
                        <div
                          key={wd}
                          className="h-7 flex items-center justify-center text-[11.5px] font-medium text-[#7A8499] dark:text-slate-400"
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
                            className={`h-8 rounded-xl text-[12.5px] tabular-nums transition-all duration-100 cursor-pointer flex items-center justify-center ${
                              isSelected
                                ? 'bg-[#2563EB] text-white font-semibold shadow-xs'
                                : isToday
                                  ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-200 font-semibold border border-[#BFDBFE] dark:border-blue-500/40'
                                  : 'text-[#1F293B] dark:text-slate-200 hover:bg-[#F3F6FB] dark:hover:bg-slate-800'
                            }`}
                          >
                            {toPersianDigits(String(day))}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {/* Footer Shortcuts */}
                <div className="flex items-center justify-between pt-3 mt-3 border-t border-[#EDF0F6] dark:border-slate-800">
                  <button
                    type="button"
                    onClick={selectToday}
                    className="text-[12px] font-medium text-[#2563EB] dark:text-blue-400 hover:text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    امروز ({CURRENT_JALALI_TODAY})
                  </button>
                  <div className="flex items-center gap-3">
                    {viewMode !== 'days' && (
                      <button
                        type="button"
                        onClick={() => setViewMode('days')}
                        className="text-[12px] font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        بازگشت به روزها
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="text-[12px] text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200 cursor-pointer"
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
          id={id ?? autoId}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={open}
          onClick={() => !disabled && setOpen((o) => !o)}
          className={`w-full ${heightCls} bg-white dark:bg-[#111B31] border rounded-xl pr-9 ${
            clearable && value ? 'pl-8' : 'pl-3'
          } flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer disabled:bg-[#F3F5FA] dark:disabled:bg-slate-900 disabled:text-[#8A94A8] disabled:cursor-not-allowed ${
            open
              ? 'border-[#2563EB] dark:border-[#3B82F6] ring-3 ring-[#2563EB]/14 dark:ring-[#3B82F6]/22'
              : 'border-[#D4DFF2] hover:border-[#A8BCE2] dark:border-slate-700/80 dark:hover:border-slate-600'
          }`}
        >
          <Calendar
            aria-hidden="true"
            className={`w-4 h-4 absolute right-3 transition-colors ${
              open ? 'text-[#2563EB] dark:text-blue-400' : 'text-[#7B869B] dark:text-slate-400'
            }`}
          />
          <span
            dir="ltr"
            className={`tabular-nums truncate ${
              value ? 'text-[#0F172A] dark:text-slate-100 font-medium' : 'text-[#8D97AB] dark:text-slate-500 font-normal'
            }`}
          >
            {value || placeholder}
          </span>
        </button>

        {clearable && value && !disabled && (
          <button
            type="button"
            aria-label="پاک کردن تاریخ"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="absolute left-2 p-1 rounded-lg text-[#8A94A8] hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-[#EFF4FD] dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {portalCalendar}
    </div>
  );
}
