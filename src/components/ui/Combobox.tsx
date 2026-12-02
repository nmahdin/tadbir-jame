import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Search, X } from 'lucide-react';
import { useFloatingPosition } from './useFloatingPosition';
import { getOceanAnchoredPopoverMotion } from './motionPresets';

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
  hasError?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  footerAction?: {
    label: string;
    onClick: () => void;
    icon?: React.ReactNode;
  };
  className?: string;
}

const COMBOBOX_SIZE_CLASS = {
  xs: 'h-8 text-[12px] rounded-[10px]',
  sm: 'h-9 text-[13px] rounded-[10px]',
  md: 'h-10 text-[14px] rounded-[12px]',
  lg: 'h-11 text-[14px] rounded-[12px]',
} as const;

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
  hasError = false,
  size = 'md',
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
    const handleGlobalEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        setQuery('');
        inputRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleGlobalEsc, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleGlobalEsc, true);
    };
  }, [open]);

  const handleChoose = (item: T) => {
    onSelect(item);
    setOpen(false);
    setQuery(clearAfterSelect ? '' : '');
    inputRef.current?.focus();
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
    } else if (e.key === 'Home' && open && filtered.length > 0) {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End' && open && filtered.length > 0) {
      e.preventDefault();
      setActiveIndex(filtered.length - 1);
    } else if (e.key === 'Enter') {
      if (open && filtered[activeIndex]) {
        e.preventDefault();
        handleChoose(filtered[activeIndex]);
      }
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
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

  const activeDescendantId =
    open && filtered[activeIndex] ? `${listboxId}-opt-${activeIndex}` : undefined;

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
                {...getOceanAnchoredPopoverMotion(coords.placement)}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: coords.width,
                  zIndex: 9999,
                }}
                className="ocean-glass-overlay rounded-[16px] overflow-hidden"
              >
                <div
                  className="overflow-y-auto divide-y divide-[var(--tadbir-border-subtle)] p-1.5 space-y-0.5"
                  style={{ maxHeight: Math.min(288, coords.maxHeight - (footerAction ? 52 : 8)) }}
                >
                  {filtered.length === 0 ? (
                    <div className="px-4 py-6 text-center text-[13px] text-[var(--tadbir-text-muted)]">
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
                          id={`${listboxId}-opt-${idx}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleChoose(item);
                          }}
                          style={
                            isSelected
                              ? {
                                  backgroundImage:
                                    'linear-gradient(270deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                                  boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                                }
                              : undefined
                          }
                          className={`w-full text-right px-3 py-2 rounded-[10px] transition-all duration-120 motion-reduce:transition-none cursor-pointer block border-none ${
                            isSelected
                              ? 'text-white [&_*]:!text-white font-semibold'
                              : isHighlighted
                                ? 'bg-[var(--tadbir-accent-wash)]'
                                : 'bg-transparent hover:bg-[var(--tadbir-accent-wash)]'
                          }`}
                        >
                          {renderOption(item, isHighlighted, isSelected)}
                        </button>
                      );
                    })
                  )}
                </div>

                {footerAction && (
                  <div className="border-t border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] p-2">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setOpen(false);
                        footerAction.onClick();
                      }}
                      className="w-full flex items-center justify-center gap-1.5 h-9 rounded-[10px] text-[13px] font-medium text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-surface-selected)] transition-colors motion-reduce:transition-none cursor-pointer"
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
        <Search
          aria-hidden="true"
          className="w-4 h-4 text-[var(--tadbir-text-muted)] pointer-events-none absolute start-3"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-activedescendant={activeDescendantId}
          aria-autocomplete="list"
          aria-label={ariaLabel}
          aria-invalid={hasError || undefined}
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
          className={`w-full ${COMBOBOX_SIZE_CLASS[size]} bg-[var(--tadbir-control-bg)] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] border shadow-[0_1px_2px_rgba(15,23,42,0.025)] dark:shadow-none outline-none ps-10 pe-9 transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none focus:outline-none disabled:bg-[var(--tadbir-surface-disabled)] disabled:text-[var(--tadbir-text-disabled)] disabled:border-[var(--tadbir-border)] disabled:shadow-none disabled:cursor-not-allowed ${
            hasError
              ? 'border-[var(--tadbir-control-border-error)] hover:border-[var(--tadbir-control-border-error)] focus:border-[var(--tadbir-control-border-error)] focus:ring-[3px] focus:ring-[var(--tadbir-control-border-error)]/16'
              : 'border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16'
          }`}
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
            className="absolute end-2.5 text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] p-1 rounded-[8px] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : (
          <ChevronDown
            aria-hidden="true"
            className={`w-4 h-4 text-[var(--tadbir-text-muted)] pointer-events-none absolute end-3 transition-transform duration-200 motion-reduce:transition-none ${
              open ? 'rotate-180 text-[var(--tadbir-primary-text)]' : ''
            }`}
          />
        )}
      </div>

      {portalPanel}
    </div>
  );
}
