import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Search, X } from 'lucide-react';
import { useFloatingPosition } from './useFloatingPosition';

export interface ComboboxProps<T> {
  items: T[];
  selectedId?: string | null;
  onSelect: (item: T) => void;
  getId: (item: T) => string;
  getLabel: (item: T) => string;
  filterItem: (item: T, query: string) => boolean;
  renderOption: (item: T, isHighlighted: boolean, isSelected: boolean) => React.ReactNode;
  placeholder: string;
  emptyText?: string;
  ariaLabel: string;
  keepQueryOnSelect?: boolean;
  clearAfterSelect?: boolean;
  disabled?: boolean;
  footerAction?: {
    label: string;
    onClick: () => void;
    icon?: React.ReactNode;
  };
  className?: string;
}

export function Combobox<T>({
  items,
  selectedId,
  onSelect,
  getId,
  getLabel,
  filterItem,
  renderOption,
  placeholder,
  emptyText = 'موردی با این جستجو یافت نشد.',
  ariaLabel,
  clearAfterSelect = false,
  disabled = false,
  footerAction,
  className = '',
}: ComboboxProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selectedItem = useMemo(
    () => (selectedId ? items.find((i) => getId(i) === selectedId) ?? null : null),
    [items, selectedId, getId]
  );

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const coords = useFloatingPosition({
    open: open && !disabled,
    triggerRef: containerRef,
    estimatedHeight: 300,
    matchTriggerWidth: true,
    panelWidth: 220,
    align: 'right',
  });

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return items;
    return items.filter((item) => filterItem(item, q));
  }, [items, query, filterItem]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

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

  const handleChoose = (item: T) => {
    onSelect(item);
    setOpen(false);
    setQuery(clearAfterSelect ? '' : '');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (open && filtered.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
    } else if (e.key === 'Enter') {
      if (open && filtered[activeIndex]) {
        e.preventDefault();
        handleChoose(filtered[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
    }
  };

  const displayValue = open
    ? query
    : clearAfterSelect
      ? query
      : selectedItem
        ? getLabel(selectedItem)
        : query;

  const portalPanel =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && !disabled && coords && (
              <motion.div
                ref={panelRef}
                id={listboxId}
                role="listbox"
                dir="rtl"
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
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: coords.width,
                  zIndex: 9999,
                }}
                className="bg-white dark:bg-[#131F3B] border border-[#D4DFF2] dark:border-slate-700/80 rounded-2xl shadow-[0_22px_48px_-12px_rgba(30,58,138,0.22)] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.65)] overflow-hidden"
              >
                <div
                  className="overflow-y-auto divide-y divide-[#F0F3F8] dark:divide-slate-800/80 p-1.5 space-y-0.5"
                  style={{ maxHeight: Math.min(288, coords.maxHeight - (footerAction ? 52 : 8)) }}
                >
                  {filtered.length === 0 ? (
                    <div className="px-4 py-6 text-center text-[13px] text-[#64748B] dark:text-slate-400">
                      {emptyText}
                    </div>
                  ) : (
                    filtered.map((item, idx) => {
                      const id = getId(item);
                      const isSelected = selectedId === id;
                      const isHighlighted = idx === activeIndex;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleChoose(item);
                          }}
                          className={`w-full text-right px-3 py-2.5 rounded-xl transition-colors duration-100 cursor-pointer block border-none ${
                            isHighlighted
                              ? 'bg-[#EFF6FF] dark:bg-blue-500/20'
                              : isSelected
                                ? 'bg-[#F4F7FE] dark:bg-slate-800/70'
                                : 'bg-white dark:bg-transparent hover:bg-[#F4F7FE] dark:hover:bg-slate-800/60'
                          }`}
                        >
                          {renderOption(item, isHighlighted, isSelected)}
                        </button>
                      );
                    })
                  )}
                </div>

                {footerAction && (
                  <div className="border-t border-[#E6ECF8] dark:border-slate-800 bg-[#F8FAFE] dark:bg-[#0E172C] p-2">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setOpen(false);
                        footerAction.onClick();
                      }}
                      className="w-full flex items-center justify-center gap-1.5 h-9 rounded-xl text-[13px] font-medium text-[#2563EB] dark:text-blue-400 hover:bg-[#EFF6FF] dark:hover:bg-blue-500/15 transition-colors cursor-pointer"
                    >
                      {footerAction.icon}
                      <span>{footerAction.label}</span>
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-[#7B869B] pointer-events-none absolute right-3.5" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-label={ariaLabel}
          disabled={disabled}
          value={displayValue}
          placeholder={placeholder}
          onFocus={() => {
            if (!disabled) {
              setOpen(true);
            }
          }}
          onClick={() => {
            if (!disabled && !open) {
              setOpen(true);
            }
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="w-full h-10 bg-white dark:bg-[#111B31] text-[#0F172A] dark:text-slate-100 placeholder:text-[#96A0B5] dark:placeholder:text-slate-500 border border-[#D4DFF2] dark:border-slate-700/80 rounded-xl pr-10 pl-9 text-[13.5px] transition-all duration-150 hover:border-[#A8BCE2] dark:hover:border-slate-600 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:ring-3 focus:ring-[#2563EB]/14 dark:focus:ring-[#3B82F6]/22 focus:outline-none disabled:bg-[#F3F5FA] dark:disabled:bg-slate-900 disabled:cursor-not-allowed"
        />
        {query && open ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label="پاک کردن جستجو"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="absolute left-2.5 text-[#7B869B] hover:text-[#0F172A] dark:hover:text-slate-200 p-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <ChevronDown
            className={`w-4 h-4 text-[#7B869B] pointer-events-none absolute left-3 transition-transform duration-200 ${
              open ? 'rotate-180 text-[#2563EB] dark:text-blue-400' : ''
            }`}
          />
        )}
      </div>

      {portalPanel}
    </div>
  );
}
