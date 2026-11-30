import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Check, ChevronDown, Loader2, Search, X } from 'lucide-react';
import { useFloatingPosition } from './useFloatingPosition';
import {
  filterSelectOptions,
  getFirstEnabledOptionIndex,
  getLastEnabledOptionIndex,
  getNextEnabledOptionIndex,
  getSelectEmptyState,
} from './selectHelpers';

export interface CustomSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export type CustomSelectSize = 'xs' | 'sm' | 'md' | 'lg';

export interface CustomSelectProps {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  disabled?: boolean;
  required?: boolean;
  hasError?: boolean;
  loading?: boolean;
  errorMessage?: string;
  emptyMessage?: string;
  noResultsMessage?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  clearable?: boolean;
  size?: CustomSelectSize;
  className?: string;
}

const TRIGGER_SIZE_CLASSES: Record<CustomSelectSize, string> = {
  xs: 'h-8 ps-2.5 pe-8 text-[12px] rounded-[10px]',
  sm: 'h-9 ps-3 pe-9 text-[13px] rounded-[10px]',
  md: 'h-10 ps-3.5 pe-9 text-[14px] rounded-[12px]',
  lg: 'h-11 ps-4 pe-10 text-[14px] rounded-[12px]',
};

const TRIGGER_CLEARABLE_PADDING: Record<CustomSelectSize, string> = {
  xs: 'pe-14',
  sm: 'pe-15',
  md: 'pe-15',
  lg: 'pe-16',
};

export function CustomSelect({
  id,
  name,
  value,
  defaultValue = '',
  onChange,
  options,
  placeholder = 'انتخاب کنید...',
  ariaLabel,
  ariaDescribedBy,
  disabled = false,
  required = false,
  hasError = false,
  loading = false,
  errorMessage,
  emptyMessage = 'گزینه‌ای برای انتخاب وجود ندارد.',
  noResultsMessage = 'موردی با این جستجو یافت نشد.',
  searchable,
  searchPlaceholder = 'جستجو در گزینه‌ها...',
  clearable = false,
  size = 'md',
  className = '',
}: CustomSelectProps) {
  const autoId = useId();
  const listboxId = useId();
  const optionIdPrefix = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const hiddenInputRef = useRef<HTMLInputElement>(null);

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(defaultValue);
  const currentValue = isControlled ? value : internalValue;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(-1);

  const enableSearch = searchable ?? options.length >= 7;

  const coords = useFloatingPosition({
    open: open && !disabled,
    triggerRef: containerRef,
    estimatedHeight: enableSearch ? 296 : 244,
    matchTriggerWidth: true,
    panelWidth: 180,
    align: 'right',
  });

  const selectedOption = useMemo(
    () => options.find((o) => o.value === currentValue) ?? null,
    [options, currentValue]
  );

  const filtered = useMemo(
    () => filterSelectOptions(options, query),
    [options, query]
  );

  const emptyState = useMemo(
    () =>
      getSelectEmptyState({
        totalOptionsCount: options.length,
        filteredOptionsCount: filtered.length,
        loading,
        errorMessage,
      }),
    [options.length, filtered.length, loading, errorMessage]
  );

  const commitValue = useCallback(
    (nextVal: string) => {
      if (!isControlled) {
        setInternalValue(nextVal);
      }
      onChange?.(nextVal);
    },
    [isControlled, onChange]
  );

  // Respect native <form> reset for uncontrolled selectors
  useEffect(() => {
    const form = hiddenInputRef.current?.form ?? triggerRef.current?.form;
    if (!form || isControlled) return;
    const handleReset = () => {
      setInternalValue(defaultValue);
      setOpen(false);
    };
    form.addEventListener('reset', handleReset);
    return () => form.removeEventListener('reset', handleReset);
  }, [defaultValue, isControlled]);

  const closeAndRestoreFocus = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setHighlightIdx(-1);
      return;
    }
    const selectedIdx = filtered.findIndex((o) => o.value === currentValue && !o.disabled);
    setHighlightIdx(selectedIdx >= 0 ? selectedIdx : getFirstEnabledOptionIndex(filtered));
    if (enableSearch) {
      window.setTimeout(() => searchRef.current?.focus(), 20);
    }
  }, [open, enableSearch]);

  // Keep highlight valid when search query changes
  useEffect(() => {
    if (!open) return;
    setHighlightIdx((prev) => {
      if (prev >= 0 && prev < filtered.length && !filtered[prev].disabled) return prev;
      return getFirstEnabledOptionIndex(filtered);
    });
  }, [filtered, open]);

  // Close on outside click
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

  // Intercept Escape in capture phase so closing a dropdown inside a Modal/Drawer does NOT dismiss the Modal/Drawer
  useEffect(() => {
    if (!open) return;
    const handleWindowEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeAndRestoreFocus(true);
      }
    };
    window.addEventListener('keydown', handleWindowEscape, true);
    return () => window.removeEventListener('keydown', handleWindowEscape, true);
  }, [open, closeAndRestoreFocus]);

  const handleSelect = (opt: CustomSelectOption) => {
    if (opt.disabled) return;
    commitValue(opt.value);
    closeAndRestoreFocus(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        closeAndRestoreFocus(true);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setHighlightIdx((prev) => getNextEnabledOptionIndex(filtered, prev, 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setHighlightIdx((prev) => getNextEnabledOptionIndex(filtered, prev, -1));
      }
    } else if (e.key === 'Home' && open) {
      e.preventDefault();
      setHighlightIdx(getFirstEnabledOptionIndex(filtered));
    } else if (e.key === 'End' && open) {
      e.preventDefault();
      setHighlightIdx(getLastEnabledOptionIndex(filtered));
    } else if (e.key === 'Enter' || (e.key === ' ' && (!open || !enableSearch))) {
      if (open && highlightIdx >= 0 && filtered[highlightIdx] && !filtered[highlightIdx].disabled) {
        e.preventDefault();
        handleSelect(filtered[highlightIdx]);
      } else if (!open) {
        e.preventDefault();
        setOpen(true);
      }
    } else if (e.key === 'Tab' && open) {
      setOpen(false);
    }
  };

  const activeDescendantId =
    open && highlightIdx >= 0 && filtered[highlightIdx]
      ? `${optionIdPrefix}-opt-${highlightIdx}`
      : undefined;

  const canClear = Boolean(clearable && !disabled && currentValue !== '' && selectedOption);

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
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  bottom: coords.bottom,
                  left: coords.left,
                  width: coords.width,
                  zIndex: 9999,
                }}
                className="bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] rounded-[16px] shadow-[0_22px_48px_-12px_rgba(15,23,42,0.18)] dark:shadow-[0_24px_54px_-12px_rgba(0,0,0,0.68)] overflow-hidden"
              >
                {enableSearch && (
                  <div className="p-2 border-b border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface-subtle)]">
                    <div className="relative flex items-center">
                      <Search
                        aria-hidden="true"
                        className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)] absolute start-2.5 pointer-events-none"
                      />
                      <input
                        ref={searchRef}
                        type="text"
                        value={query}
                        aria-label={searchPlaceholder}
                        aria-activedescendant={activeDescendantId}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={searchPlaceholder}
                        className="w-full h-8 bg-[var(--tadbir-control-bg)] border border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] rounded-[10px] ps-8 pe-7 text-[12.5px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] outline-none focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 focus:outline-none"
                      />
                      {query && (
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="پاک کردن عبارت جستجو"
                          onClick={() => {
                            setQuery('');
                            searchRef.current?.focus();
                          }}
                          className="absolute end-1.5 w-5 h-5 rounded-md flex items-center justify-center text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] cursor-pointer"
                        >
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div
                  className="overflow-y-auto p-1.5 space-y-0.5"
                  style={{ maxHeight: Math.min(248, coords.maxHeight - (enableSearch ? 52 : 8)) }}
                >
                  {emptyState === 'loading' ? (
                    <div className="px-3 py-5 text-center text-[12.5px] text-[var(--tadbir-text-muted)] flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0" aria-hidden="true" />
                      <span>در حال بارگذاری گزینه‌ها...</span>
                    </div>
                  ) : emptyState === 'error' ? (
                    <div
                      role="alert"
                      className="px-3 py-4 text-center text-[12.5px] text-[var(--tadbir-error-fg)] bg-[var(--tadbir-error-bg)] rounded-[10px] flex items-center justify-center gap-1.5"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{errorMessage}</span>
                    </div>
                  ) : emptyState === 'empty-catalog' ? (
                    <div className="px-3 py-5 text-center text-[12.5px] text-[var(--tadbir-text-muted)]">
                      {emptyMessage}
                    </div>
                  ) : emptyState === 'no-matches' ? (
                    <div className="px-3 py-5 text-center text-[12.5px] text-[var(--tadbir-text-muted)]">
                      {noResultsMessage}
                    </div>
                  ) : (
                    filtered.map((opt, idx) => {
                      const isSelected = opt.value === currentValue;
                      const isHighlighted = idx === highlightIdx && !opt.disabled;
                      return (
                        <button
                          key={opt.value}
                          id={`${optionIdPrefix}-opt-${idx}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          aria-disabled={opt.disabled || undefined}
                          disabled={opt.disabled}
                          onMouseEnter={() => {
                            if (!opt.disabled) setHighlightIdx(idx);
                          }}
                          onClick={() => handleSelect(opt)}
                          className={`w-full text-start px-3 py-2 rounded-[10px] flex items-center justify-between gap-2 transition-colors duration-100 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            isSelected
                              ? 'bg-[var(--tadbir-surface-selected)] text-[var(--tadbir-primary-text)] font-medium'
                              : isHighlighted
                                ? 'bg-[var(--tadbir-surface-hover)] text-[var(--tadbir-text-primary)]'
                                : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-text-primary)]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] leading-snug break-words">{opt.label}</p>
                            {opt.description && (
                              <p className="text-[11.5px] text-[var(--tadbir-text-muted)] leading-snug mt-0.5 break-words">
                                {opt.description}
                              </p>
                            )}
                          </div>
                          {isSelected && (
                            <Check
                              className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0"
                              aria-hidden="true"
                            />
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
      {name && (
        <input
          ref={hiddenInputRef}
          type="hidden"
          name={name}
          value={currentValue}
          disabled={disabled}
        />
      )}
      <button
        ref={triggerRef}
        id={id ?? autoId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={activeDescendantId}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={hasError || Boolean(errorMessage) || undefined}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={handleKeyDown}
        className={`w-full ${TRIGGER_SIZE_CLASSES[size]} ${
          canClear ? TRIGGER_CLEARABLE_PADDING[size] : ''
        } bg-[var(--tadbir-control-bg)] border shadow-[0_1px_2px_rgba(15,23,42,0.025)] dark:shadow-none outline-none flex items-center justify-between gap-2 text-start transition-[border-color,box-shadow,background-color] duration-150 motion-reduce:transition-none cursor-pointer focus-visible:outline-none disabled:bg-[var(--tadbir-surface-disabled)] disabled:text-[var(--tadbir-text-disabled)] disabled:border-[var(--tadbir-disabled-border)] disabled:shadow-none disabled:cursor-not-allowed ${
          hasError || errorMessage
            ? 'border-[var(--tadbir-control-border-error)] hover:border-[var(--tadbir-control-border-error)] focus-visible:border-[var(--tadbir-control-border-error)] focus-visible:ring-[3px] focus-visible:ring-[var(--tadbir-control-border-error)]/16'
            : open
              ? 'border-[var(--tadbir-focus-ring)] ring-[3px] ring-[var(--tadbir-focus-ring)]/16'
              : 'border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] focus-visible:border-[var(--tadbir-focus-ring)] focus-visible:ring-[3px] focus-visible:ring-[var(--tadbir-focus-ring)]/18'
        }`}
      >
        <span
          className={`truncate ${
            selectedOption
              ? 'text-[var(--tadbir-text-primary)] font-normal'
              : 'text-[var(--tadbir-text-muted)]'
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
      </button>

      {canClear && (
        <button
          type="button"
          aria-label="پاک کردن انتخاب"
          onClick={(e) => {
            e.stopPropagation();
            commitValue('');
            triggerRef.current?.focus();
          }}
          className="absolute end-8 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md flex items-center justify-center text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}

      <ChevronDown
        aria-hidden="true"
        className={`w-4 h-4 pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${
          open
            ? 'rotate-180 text-[var(--tadbir-primary-text)]'
            : 'text-[var(--tadbir-text-muted)]'
        }`}
      />

      {portalMenu}
    </div>
  );
}
