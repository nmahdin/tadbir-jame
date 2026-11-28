import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useFloatingPosition } from './useFloatingPosition';

export interface CustomSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface CustomSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  hasError?: boolean;
  searchable?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function CustomSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'انتخاب کنید...',
  ariaLabel,
  disabled = false,
  hasError = false,
  searchable,
  size = 'md',
  className = '',
}: CustomSelectProps) {
  const autoId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);

  const enableSearch = searchable ?? options.length >= 7;

  const coords = useFloatingPosition({
    open: open && !disabled,
    triggerRef: containerRef,
    estimatedHeight: enableSearch ? 290 : 240,
    matchTriggerWidth: true,
    panelWidth: 180,
    align: 'right',
  });

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.description && o.description.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const idx = filtered.findIndex((o) => o.value === value);
    setHighlightIdx(idx >= 0 ? idx : 0);
    if (enableSearch) {
      window.setTimeout(() => searchRef.current?.focus(), 30);
    }
  }, [open, enableSearch]);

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
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleSelect = (opt: CustomSelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (filtered.length > 0) {
        setHighlightIdx((prev) => (prev + 1) % filtered.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (open && filtered.length > 0) {
        setHighlightIdx((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
    } else if (e.key === 'Enter' || (e.key === ' ' && !enableSearch)) {
      if (open && filtered[highlightIdx]) {
        e.preventDefault();
        handleSelect(filtered[highlightIdx]);
      } else if (!open) {
        e.preventDefault();
        setOpen(true);
      }
    }
  };

  const heightCls = size === 'sm' ? 'h-9 text-[12.5px] px-3' : 'h-10 text-[13.5px] px-3.5';

  const portalMenu =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && !disabled && coords && (
              <motion.div
                ref={panelRef}
                id={listboxId}
                role="listbox"
                dir="rtl"
                aria-label={ariaLabel}
                initial={{
                  opacity: 0,
                  y: coords.placement === 'top' ? 6 : -6,
                  scale: 0.99,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: coords.placement === 'top' ? 4 : -4,
                  scale: 0.99,
                }}
                transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: coords.width,
                  zIndex: 9999,
                }}
                className="bg-white dark:bg-[#151F33] border border-[#DCE2EE] dark:border-slate-700/80 rounded-2xl shadow-[0_22px_48px_-12px_rgba(23,31,46,0.18)] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.6)] overflow-hidden"
              >
                {enableSearch && (
                  <div className="p-2 border-b border-[#EDF0F6] dark:border-slate-800 bg-[#F7F9FC] dark:bg-[#111A2B]">
                    <div className="relative flex items-center">
                      <Search className="w-3.5 h-3.5 text-[#7B869B] dark:text-slate-400 absolute right-2.5 pointer-events-none" />
                      <input
                        ref={searchRef}
                        type="text"
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setHighlightIdx(0);
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder="جستجو..."
                        className="w-full h-8 bg-white dark:bg-[#182339] border border-[#D4DFF2] dark:border-slate-700 rounded-lg pr-8 pl-2.5 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-[#8B96AC] dark:placeholder:text-slate-500 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div
                  className="overflow-y-auto p-1.5 space-y-0.5"
                  style={{ maxHeight: Math.min(240, coords.maxHeight - (enableSearch ? 48 : 8)) }}
                >
                  {filtered.length === 0 ? (
                    <div className="px-3 py-5 text-center text-[12.5px] text-[#7B869B] dark:text-slate-400">
                      موردی یافت نشد.
                    </div>
                  ) : (
                    filtered.map((opt, idx) => {
                      const isSelected = opt.value === value;
                      const isHighlighted = idx === highlightIdx;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          disabled={opt.disabled}
                          onMouseEnter={() => setHighlightIdx(idx)}
                          onClick={() => handleSelect(opt)}
                          className={`w-full text-right px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors duration-100 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            isSelected
                              ? 'bg-[#EFF6FF] text-[#1D4ED8] dark:bg-blue-500/20 dark:text-blue-200 font-medium'
                              : isHighlighted
                                ? 'bg-[#F4F7FE] text-[#0F172A] dark:bg-slate-800/80 dark:text-slate-100'
                                : 'text-[#47536A] hover:bg-[#F4F7FE] dark:text-slate-300 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] truncate">{opt.label}</p>
                            {opt.description && (
                              <p className="text-[11.5px] text-[#7B869B] dark:text-slate-400 truncate mt-0.5">
                                {opt.description}
                              </p>
                            )}
                          </div>
                          {isSelected && (
                            <Check className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id ?? autoId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={handleKeyDown}
        className={`w-full ${heightCls} bg-white dark:bg-[#111B31] border rounded-xl pl-9 flex items-center justify-between gap-2 text-right transition-all duration-150 cursor-pointer disabled:bg-[#F3F5F9] dark:disabled:bg-slate-900 disabled:text-[#8B96AC] disabled:cursor-not-allowed ${
          hasError
            ? 'border-[#D95B69] focus:border-[#C23B4B] focus:ring-3 focus:ring-[#C23B4B]/12'
            : open
              ? 'border-[#2563EB] dark:border-[#3B82F6] ring-3 ring-[#2563EB]/14 dark:ring-[#3B82F6]/22'
              : 'border-[#D4DFF2] hover:border-[#A8BCE2] dark:border-slate-700/80 dark:hover:border-slate-600'
        }`}
      >
        <span
          className={`truncate ${
            selectedOption ? 'text-[#0F172A] dark:text-slate-100 font-normal' : 'text-[#8B96AC] dark:text-slate-500'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`w-4 h-4 text-[#7B869B] dark:text-slate-400 absolute left-3 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#2563EB] dark:text-blue-400' : ''
          }`}
        />
      </button>

      {portalMenu}
    </div>
  );
}
