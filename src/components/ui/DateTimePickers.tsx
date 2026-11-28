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

type CalendarSystem = 'jalali' | 'gregorian';
type PickerViewMode = 'days' | 'months' | 'years';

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
  disabled?: boolean;
  clearable?: boolean;
  size?: 'sm' | 'md';
  align?: 'right' | 'left';
  defaultCalendar?: CalendarSystem;
  className?: string;
}

export function CustomIsoDatePicker({
  id,
  value,
  onChange,
  placeholder = 'انتخاب تاریخ...',
  ariaLabel = 'انتخاب تاریخ',
  disabled = false,
  clearable = false,
  size = 'md',
  align = 'right',
  defaultCalendar = 'jalali',
  className = '',
}: CustomIsoDatePickerProps) {
  const autoId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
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
  const [yearRangeStart, setYearRangeStart] = useState((selectedJalali?.year ?? todayJalali.year) - 5);

  const coords = useFloatingPosition({
    open: open && !disabled,
    triggerRef: containerRef,
    estimatedHeight: 368,
    panelWidth: 312,
    matchTriggerWidth: false,
    align,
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
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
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
  };

  const handleSelectToday = () => {
    setJViewYear(todayJalali.year);
    setJViewMonth(todayJalali.month);
    setGViewYear(todayGreg.year);
    setGViewMonth(todayGreg.month);
    setViewMode('days');
    onChange(todayIso);
    setOpen(false);
  };

  const displayLabel = useMemo(() => {
    if (!value) return '';
    if (calendarMode === 'jalali' && selectedJalali) {
      return formatJalaliDate(selectedJalali.year, selectedJalali.month, selectedJalali.day);
    }
    return value;
  }, [value, calendarMode, selectedJalali]);

  const heightCls = size === 'sm' ? 'h-9 text-[12.5px] px-3' : 'h-10 text-[13px] px-3';

  const portalPanel =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && !disabled && coords && (
              <motion.div
                ref={panelRef}
                role="dialog"
                dir="rtl"
                aria-label="انتخابگر اختصاصی تاریخ"
                data-testid="custom-date-picker-dialog"
                initial={{ opacity: 0, y: coords.placement === 'top' ? 6 : -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: coords.placement === 'top' ? 4 : -4, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: 312,
                  zIndex: 9999,
                }}
                className="bg-white dark:bg-[#131F3B] border border-[#D4DFF2] dark:border-slate-700/80 rounded-2xl shadow-[0_24px_52px_-12px_rgba(30,58,138,0.24)] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.65)] p-3.5"
              >
                {/* Calendar System Switcher (Shamsi / Gregorian) */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F1F5FA] dark:bg-slate-800/90 border border-[#E2E8F0] dark:border-slate-700/70">
                    <button
                      type="button"
                      onClick={() => {
                        setCalendarMode('jalali');
                        setViewMode('days');
                      }}
                      className={`px-2.5 py-1 text-[11.5px] font-medium rounded-md transition-colors cursor-pointer ${
                        calendarMode === 'jalali'
                          ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                          : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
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
                      className={`px-2.5 py-1 text-[11.5px] font-medium rounded-md transition-colors cursor-pointer ${
                        calendarMode === 'gregorian'
                          ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                          : 'text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                      }`}
                    >
                      میلادی
                    </button>
                  </div>
                  {value && (
                    <span dir="ltr" className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                      {value}
                    </span>
                  )}
                </div>

                {/* Month & Year Navigation Header */}
                <div className="flex items-center justify-between gap-1.5 pb-2.5 border-b border-[#EDF0F6] dark:border-slate-800">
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
                      <span>{monthNames[activeMonth - 1]}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setYearRangeStart(activeYear - 5);
                        setViewMode((m) => (m === 'years' ? 'days' : 'years'));
                      }}
                      aria-label="انتخاب مستقیم سال"
                      className={`h-8 px-2.5 rounded-xl text-[13px] font-semibold tabular-nums flex items-center gap-1 transition-colors cursor-pointer ${
                        viewMode === 'years'
                          ? 'bg-[#2563EB] text-white'
                          : 'text-[#0F172A] dark:text-slate-100 hover:bg-[#EFF4FD] dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{calendarMode === 'jalali' ? toPersianDigits(String(activeYear)) : activeYear}</span>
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
                          className={`h-9 rounded-xl text-[13px] tabular-nums transition-all cursor-pointer ${
                            isCurrent
                              ? 'bg-[#2563EB] text-white font-semibold'
                              : 'text-[#1F293B] dark:text-slate-200 hover:bg-[#F3F6FB] dark:hover:bg-slate-800'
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
                          className={`h-9 rounded-xl text-[12.5px] transition-all cursor-pointer ${
                            isCurrent
                              ? 'bg-[#2563EB] text-white font-semibold'
                              : 'text-[#1F293B] dark:text-slate-200 hover:bg-[#F3F6FB] dark:hover:bg-slate-800'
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
                          className="h-7 flex items-center justify-center text-[11.5px] font-medium text-[#7A8499] dark:text-slate-400"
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
                            className={`h-8 rounded-xl text-[12.5px] tabular-nums transition-all duration-100 cursor-pointer flex items-center justify-center ${
                              isSelected
                                ? 'bg-[#2563EB] text-white font-semibold'
                                : isToday
                                  ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-200 font-semibold border border-[#BFDBFE] dark:border-blue-500/40'
                                  : 'text-[#1F293B] dark:text-slate-200 hover:bg-[#F3F6FB] dark:hover:bg-slate-800'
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
                <div className="flex items-center justify-between pt-3 mt-3 border-t border-[#EDF0F6] dark:border-slate-800">
                  <button
                    type="button"
                    onClick={handleSelectToday}
                    className="text-[12px] font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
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
                        }}
                        className="text-[12px] text-[#64748B] dark:text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        پاک کردن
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
          data-picker="custom-date"
          onClick={() => !disabled && setOpen((o) => !o)}
          className={`w-full ${heightCls} bg-[var(--ocean-surface,#ffffff)] dark:bg-[#111B31] border rounded-xl pr-9 ${
            clearable && value ? 'pl-8' : 'pl-3'
          } flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
            open
              ? 'border-[#2563EB] dark:border-[#3B82F6] ring-2 ring-[#2563EB]/15'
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
            className={`tabular-nums truncate text-[13px] ${
              value
                ? 'text-[var(--ocean-ink,#0F172A)] dark:text-slate-100 font-medium'
                : 'text-[var(--ocean-ink-muted,#8D97AB)] dark:text-slate-500 font-normal'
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
            }}
            className="absolute left-2 p-1 rounded-lg text-[#8A94A8] hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-[#EFF4FD] dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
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
  disabled?: boolean;
  clearable?: boolean;
  size?: 'sm' | 'md';
  align?: 'right' | 'left';
  className?: string;
}

export function CustomTimePicker({
  id,
  value,
  onChange,
  placeholder = 'انتخاب ساعت...',
  ariaLabel = 'انتخاب ساعت',
  disabled = false,
  clearable = false,
  size = 'md',
  align = 'right',
  className = '',
}: CustomTimePickerProps) {
  const autoId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => parseTimeHm(value), [value]);
  const [open, setOpen] = useState(false);
  const [selHour, setSelHour] = useState(parsed?.hour ?? 9);
  const [selMinute, setSelMinute] = useState(parsed?.minute ?? 0);

  const coords = useFloatingPosition({
    open: open && !disabled,
    triggerRef: containerRef,
    estimatedHeight: 330,
    panelWidth: 288,
    matchTriggerWidth: false,
    align,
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
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const applyTime = (h: number, m: number, closeAfter = false) => {
    const safeH = ((h % 24) + 24) % 24;
    const safeM = ((m % 60) + 60) % 60;
    setSelHour(safeH);
    setSelMinute(safeM);
    onChange(formatTimeHm(safeH, safeM));
    if (closeAfter) setOpen(false);
  };

  const selectNow = () => {
    const now = new Date();
    applyTime(now.getHours(), now.getMinutes(), true);
  };

  const heightCls = size === 'sm' ? 'h-9 text-[12.5px] px-3' : 'h-10 text-[13px] px-3';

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
                initial={{ opacity: 0, y: coords.placement === 'top' ? 6 : -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: coords.placement === 'top' ? 4 : -4, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: 288,
                  zIndex: 9999,
                }}
                className="bg-white dark:bg-[#131F3B] border border-[#D4DFF2] dark:border-slate-700/80 rounded-2xl shadow-[0_24px_52px_-12px_rgba(30,58,138,0.24)] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.65)] p-3.5"
              >
                {/* Live Readout + 1-min Fine Stepper */}
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#EDF0F6] dark:border-slate-800">
                  <span className="text-[12px] font-semibold text-[#475569] dark:text-slate-300">
                    ساعت و دقیقه
                  </span>
                  <div dir="ltr" className="flex items-center gap-1.5">
                    <span className="text-[16px] font-bold font-mono tabular-nums text-[#2563EB] dark:text-blue-400">
                      {toPersianDigits(formatTimeHm(selHour, selMinute))}
                    </span>
                    <button
                      type="button"
                      aria-label="کاهش ۱ دقیقه"
                      onClick={() => applyTime(selHour, selMinute - 1)}
                      className="w-6 h-6 rounded-lg border border-[#D4DFF2] dark:border-slate-700 text-[12px] text-[#475569] dark:text-slate-300 hover:bg-[#EFF4FD] dark:hover:bg-slate-800 cursor-pointer"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label="افزایش ۱ دقیقه"
                      onClick={() => applyTime(selHour, selMinute + 1)}
                      className="w-6 h-6 rounded-lg border border-[#D4DFF2] dark:border-slate-700 text-[12px] text-[#475569] dark:text-slate-300 hover:bg-[#EFF4FD] dark:hover:bg-slate-800 cursor-pointer"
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
                        className={`h-7 rounded-lg text-[11.5px] font-mono tabular-nums transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2563EB] text-white font-semibold'
                            : 'bg-[#F8FAFC] dark:bg-slate-800/80 text-[#334155] dark:text-slate-200 hover:bg-[#EFF6FF] dark:hover:bg-slate-700'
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
                    <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 text-center mb-1">
                      ساعت
                    </p>
                    <div className="max-h-40 overflow-y-auto grid grid-cols-3 gap-1 pr-0.5">
                      {HOURS_24.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => applyTime(h, selMinute)}
                          className={`h-7 rounded-lg text-[12px] tabular-nums transition-colors cursor-pointer ${
                            selHour === h
                              ? 'bg-[#2563EB] text-white font-semibold'
                              : 'text-[#1E293B] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800'
                          }`}
                        >
                          {toPersianDigits(String(h).padStart(2, '0'))}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 text-center mb-1">
                      دقیقه
                    </p>
                    <div className="max-h-40 overflow-y-auto grid grid-cols-2 gap-1 pr-0.5">
                      {MINUTES_STEP_5.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => applyTime(selHour, m, true)}
                          className={`h-7 rounded-lg text-[12px] tabular-nums transition-colors cursor-pointer ${
                            selMinute === m
                              ? 'bg-[#2563EB] text-white font-semibold'
                              : 'text-[#1E293B] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-slate-800'
                          }`}
                        >
                          {toPersianDigits(String(m).padStart(2, '0'))}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-[#EDF0F6] dark:border-slate-800">
                  <button
                    type="button"
                    onClick={selectNow}
                    className="text-[12px] font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    ساعت اکنون
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="text-[12px] font-medium text-[#0F172A] dark:text-slate-200 hover:text-[#2563EB] cursor-pointer"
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
      <div className="relative flex items-center">
        <button
          id={id ?? autoId}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={open}
          data-picker="custom-time"
          onClick={() => !disabled && setOpen((o) => !o)}
          className={`w-full ${heightCls} bg-[var(--ocean-surface,#ffffff)] dark:bg-[#111B31] border rounded-xl pr-9 ${
            clearable && value ? 'pl-8' : 'pl-3'
          } flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
            open
              ? 'border-[#2563EB] dark:border-[#3B82F6] ring-2 ring-[#2563EB]/15'
              : 'border-[#D4DFF2] hover:border-[#A8BCE2] dark:border-slate-700/80 dark:hover:border-slate-600'
          }`}
        >
          <Clock
            aria-hidden="true"
            className={`w-4 h-4 absolute right-3 transition-colors ${
              open ? 'text-[#2563EB] dark:text-blue-400' : 'text-[#7B869B] dark:text-slate-400'
            }`}
          />
          <span
            dir="ltr"
            className={`tabular-nums truncate font-mono text-[13px] ${
              value
                ? 'text-[var(--ocean-ink,#0F172A)] dark:text-slate-100 font-medium'
                : 'text-[var(--ocean-ink-muted,#8D97AB)] dark:text-slate-500 font-normal'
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
            }}
            className="absolute left-2 p-1 rounded-lg text-[#8A94A8] hover:text-[#0F172A] dark:hover:text-slate-200 hover:bg-[#EFF4FD] dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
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
  ariaLabel?: string;
  className?: string;
}

export function CustomDateTimePicker({
  id,
  value,
  onChange,
  disabled = false,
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
        ariaLabel={`${ariaLabel} - تاریخ`}
        onChange={(nextDate) => {
          if (!nextDate) onChange('');
          else onChange(`${nextDate}T${timePart || '09:00'}`);
        }}
      />
      <CustomTimePicker
        value={timePart}
        disabled={disabled}
        ariaLabel={`${ariaLabel} - زمان`}
        onChange={(nextTime) => {
          const baseDate = datePart || getTodayIso();
          onChange(`${baseDate}T${nextTime || '09:00'}`);
        }}
      />
    </div>
  );
}
