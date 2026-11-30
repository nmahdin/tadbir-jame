import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, CornerDownLeft, Search, X } from 'lucide-react';
import type { AuthUser, Organization, Workspace } from '../../core/types';
import {
  searchContextualDestinations,
  type ContextualNavigationModel,
  type ContextualSearchItem,
} from '../../core/navigation/navigationRegistry';
import { renderNavIcon } from './navIcons';
import {
  COMMAND_PANEL_MOTION,
  OCEAN_DIALOG_BACKDROP_MOTION,
} from '../ui/motionPresets';
import { useDialogFocus } from '../ui/useDialogFocus';
import { toPersianDigits } from '../../core/logic/platformRules';

export interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  model: ContextualNavigationModel;
  user: AuthUser;
  workspaces: readonly Workspace[];
  organizations: readonly Organization[];
  activeWorkspace: Workspace;
  onSelect: (item: ContextualSearchItem) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  model,
  user,
  workspaces,
  organizations,
  activeWorkspace,
  onSelect,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useDialogFocus({
    open,
    containerRef: dialogRef,
    onClose,
  });

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const results = useMemo(
    () =>
      searchContextualDestinations({
        query,
        model,
        user,
        workspaces,
        organizations,
        activeWorkspace,
      }),
    [query, model, user, workspaces, organizations, activeWorkspace]
  );

  const filteredCrossEnv = useMemo(() => {
    if (model.environment === 'platform') return [];
    if (model.environment === 'workspace') {
      return results.crossEnv.filter((item) => !item.to.startsWith('/platform'));
    }
    return results.crossEnv;
  }, [model.environment, results.crossEnv]);

  const filteredWorkspaces = model.environment === 'platform' ? [] : results.workspaces;
  const filteredOrganizations = model.environment === 'platform' ? [] : results.organizations;

  const flatItems = useMemo(
    () => [
      ...results.currentEnv,
      ...filteredWorkspaces,
      ...filteredOrganizations,
      ...filteredCrossEnv,
    ],
    [results.currentEnv, filteredWorkspaces, filteredOrganizations, filteredCrossEnv]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const activeEl = itemRefs.current[activeIndex];
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length > 0) setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length > 0) setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Enter' && flatItems[activeIndex]) {
      e.preventDefault();
      onSelect(flatItems[activeIndex]);
      onClose();
    }
  };

  if (typeof document === 'undefined') return null;

  const currentSectionTitle =
    model.environment === 'platform'
      ? 'بخش‌های کنسول مستقل پلتفرم'
      : model.environment === 'organization'
        ? `بخش‌های ${model.environmentLabelFa}`
        : `صفحات و ماژول‌های ${activeWorkspace.name}`;

  const sections: Array<{ id: string; title: string; items: ContextualSearchItem[] }> = [
    { id: 'current', title: currentSectionTitle, items: results.currentEnv },
    { id: 'ws', title: 'فضاهای کاری', items: filteredWorkspaces },
    { id: 'org', title: 'سازمان‌ها', items: filteredOrganizations },
    { id: 'cross', title: 'سایر محیط‌ها', items: filteredCrossEnv },
  ].filter((s) => s.items.length > 0);

  let runningIdx = 0;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[85] flex items-start justify-center p-4 sm:p-6 pt-[9vh] sm:pt-[11vh]"
          onKeyDown={handleKeyDown}
        >
          <motion.div
            {...OCEAN_DIALOG_BACKDROP_MOTION}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[4px]"
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="جستجوی سریع"
            {...COMMAND_PANEL_MOTION}
            className="relative z-10 w-full max-w-[660px] rounded-[22px] ocean-modal-surface overflow-hidden flex flex-col max-h-[76vh]"
          >
            {/* Spacious Search Input Header */}
            <div className="flex items-center gap-3 px-5 sm:px-6 py-4 border-b border-[var(--tadbir-border-subtle)]/90">
              <span className="w-9 h-9 rounded-full bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-primary-text)] flex items-center justify-center shrink-0">
                <Search className="w-[18px] h-[18px]" />
              </span>
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجو در فاکتورها، محصولات، انبار، مشتریان، مالی، پروژه‌ها..."
                className="flex-1 min-w-0 bg-transparent text-[14.5px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:outline-none"
              />
              <div className="flex items-center gap-2 shrink-0">
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="پاک کردن"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <kbd className="hidden sm:inline-flex items-center px-2.5 py-1 text-[10.5px] font-mono rounded-full bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-text-muted)] border border-[var(--tadbir-border-subtle)]">
                  ESC
                </kbd>
              </div>
            </div>

            {/* Balanced Results Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-5 sidebar-scroll">
              {sections.length === 0 ? (
                <div className="py-14 px-6 text-center space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-full bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-text-muted)] flex items-center justify-center">
                    <Search className="w-5 h-5" />
                  </div>
                  <p className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">
                    نتیجه‌ای برای «{query}» یافت نشد
                  </p>
                  <p className="text-[12.5px] text-[var(--tadbir-text-muted)] max-w-sm mx-auto leading-relaxed">
                    عبارت دیگری مانند «فاکتور»، «محصولات»، «انبار»، «مالی» یا نام یک فضای کاری را جستجو کنید.
                  </p>
                </div>
              ) : (
                sections.map((section) => (
                  <section key={section.id} className="space-y-2">
                    <div className="px-3 flex items-center justify-between gap-2">
                      <h3 className="text-[11.5px] font-bold text-[var(--tadbir-text-muted)]">
                        {section.title}
                      </h3>
                      <span className="text-[11px] tabular-nums text-[var(--tadbir-text-muted)]">
                        {toPersianDigits(section.items.length)} مورد
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {section.items.map((item) => {
                        const idx = runningIdx++;
                        const isSelected = idx === activeIndex;
                        return (
                          <button
                            key={item.id}
                            ref={(el) => {
                              itemRefs.current[idx] = el;
                            }}
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => {
                              onSelect(item);
                              onClose();
                            }}
                            className={`w-full flex items-center justify-between gap-4 px-3.5 py-3 rounded-[14px] text-right transition-all duration-150 cursor-pointer ${
                              isSelected
                                ? 'bg-gradient-to-l from-[#2563EB] to-[#3B82F6] text-white shadow-[0_2px_7px_-2px_rgba(37,99,235,0.28)]'
                                : 'text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-surface-hover)]/80'
                            }`}
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <span
                                className={`w-9.5 h-9.5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected
                                    ? 'bg-white/20 text-white'
                                    : 'bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-primary-text)]'
                                }`}
                              >
                                {renderNavIcon(item.iconKey, 'w-4 h-4')}
                              </span>
                              <div className="min-w-0 space-y-0.5">
                                <div className="text-[13.5px] font-semibold truncate leading-snug">
                                  {item.label}
                                </div>
                                <div
                                  className={`text-[12px] truncate leading-snug ${
                                    isSelected ? 'text-white/80' : 'text-[var(--tadbir-text-muted)]'
                                  }`}
                                >
                                  {item.subtitle}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              {item.badge && (
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                                    isSelected
                                      ? 'bg-white/20 text-white'
                                      : 'bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-text-secondary)]'
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                              {isSelected ? (
                                <CornerDownLeft className="w-4 h-4 text-white/95" />
                              ) : (
                                <ArrowLeft className="w-4 h-4 text-[var(--tadbir-text-muted)] opacity-45" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>

            {/* Clean Well-Spaced Keyboard Footer */}
            <div className="px-5 sm:px-6 py-3.5 border-t border-[var(--tadbir-border-subtle)]/90 bg-[var(--tadbir-surface-subtle)]/80 flex items-center justify-between gap-4 text-[11.5px] text-[var(--tadbir-text-muted)]">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 rounded-md bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] font-mono text-[10px]">
                    ↑↓
                  </kbd>
                  <span>جابه‌جایی</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 rounded-md bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] font-mono text-[10px]">
                    Enter
                  </kbd>
                  <span>ورود</span>
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 rounded-md bg-[var(--tadbir-surface)] border border-[var(--tadbir-border)] font-mono text-[10px]">
                    Esc
                  </kbd>
                  <span>بستن</span>
                </span>
              </div>
              <span className="font-medium tabular-nums">
                {toPersianDigits(flatItems.length)} نتیجه
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
