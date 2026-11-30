import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  Compass,
  Layers,
  Search,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { getNavIcon } from './navIcons';
import type {
  ContextualNavigationModel,
  ContextualSearchItem,
} from '../../core/navigation/navigationRegistry';
import { searchContextualDestinations } from '../../core/navigation/navigationRegistry';
import type { AuthUser, Organization, Workspace } from '../../core/types';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  model: ContextualNavigationModel;
  user: AuthUser;
  workspaces: readonly Workspace[];
  organizations: readonly Organization[];
  activeWorkspace: Workspace;
  onSelectItem: (item: ContextualSearchItem) => void;
}

const BADGE_TONE_CLASSES: Record<
  NonNullable<ContextualSearchItem['badgeTone']>,
  string
> = {
  primary: 'bg-[var(--tadbir-info-bg)] text-[var(--tadbir-info-fg)] border border-[var(--tadbir-info-border)]',
  success: 'bg-[var(--tadbir-success-bg)] text-[var(--tadbir-success-fg)] border border-[var(--tadbir-success-border)]',
  warning: 'bg-[var(--tadbir-warning-bg)] text-[var(--tadbir-warning-fg)] border border-[var(--tadbir-warning-border)]',
  neutral: 'bg-[var(--tadbir-neutral-bg)] text-[var(--tadbir-neutral-fg)] border border-[var(--tadbir-neutral-border)]',
};

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  model,
  user,
  workspaces,
  organizations,
  activeWorkspace,
  onSelectItem,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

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

  const flatItems = useMemo<ContextualSearchItem[]>(
    () => [
      ...results.currentEnv,
      ...results.workspaces,
      ...results.organizations,
      ...results.crossEnv,
    ],
    [results]
  );

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      const t = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (flatItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((idx) => (idx + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((idx) => (idx - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = flatItems[activeIndex];
      if (target) {
        onSelectItem(target);
        handleClose();
      }
    }
  };

  const renderSection = (
    title: string,
    icon: React.ReactNode,
    items: ContextualSearchItem[],
    startOffset: number
  ) => {
    if (items.length === 0) return null;
    return (
      <div>
        <p className="text-[12px] font-medium text-[var(--tadbir-text-muted)] mb-1.5 flex items-center gap-1.5">
          {icon}
          <span>{title}</span>
        </p>
        <div
          role="listbox"
          aria-label={title}
          className="divide-y divide-[var(--tadbir-border-subtle)] border border-[var(--tadbir-border)] rounded-2xl overflow-hidden"
        >
          {items.map((item, localIdx) => {
            const flatIdx = startOffset + localIdx;
            const isHighlighted = flatIdx === activeIndex;
            const Icon = getNavIcon(item.iconKey);
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={isHighlighted}
                onMouseEnter={() => setActiveIndex(flatIdx)}
                onClick={() => {
                  onSelectItem(item);
                  handleClose();
                }}
                className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-right transition-colors cursor-pointer ${
                  isHighlighted
                    ? 'bg-[var(--tadbir-surface-selected)]'
                    : 'bg-[var(--tadbir-surface)] hover:bg-[var(--tadbir-surface-hover)]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7.5 h-7.5 rounded-xl bg-[var(--tadbir-primary-subtle)] text-[var(--tadbir-primary-text)] flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                      {item.label}
                    </p>
                    <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {item.badge && (
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-lg whitespace-nowrap ${
                        BADGE_TONE_CLASSES[item.badgeTone ?? 'neutral']
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  <ArrowLeft className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)]" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const wsOffset = results.currentEnv.length;
  const orgOffset = wsOffset + results.workspaces.length;
  const crossOffset = orgOffset + results.organizations.length;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="جستجوی سریع در محیط فعال و فضاهای مجاز"
      subtitle={`نتایج بر اساس محیط فعلی (${model.environmentLabelFa}) و دسترسی‌های تأییدشده نمایش داده می‌شوند.`}
      size="lg"
    >
      <div className="space-y-4" onKeyDown={handleKeyDown}>
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-[var(--tadbir-text-muted)] absolute right-3.5 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="عبارت جستجوی سریع"
            placeholder="مثلاً: پروژه‌ها، وظایف، مخاطبان، فاکتور، تأیید یا اشتراک..."
            className="w-full h-11 bg-[var(--tadbir-control-bg)] border border-[var(--tadbir-control-border)] hover:border-[var(--tadbir-control-border-hover)] rounded-xl pr-10 pl-4 text-[14px] text-[var(--tadbir-text-primary)] placeholder:text-[var(--tadbir-text-muted)] focus:bg-[var(--tadbir-surface)] focus:border-[var(--tadbir-focus-ring)] focus:ring-[3px] focus:ring-[var(--tadbir-focus-ring)]/16 focus:outline-none transition-[border-color,box-shadow,background-color] duration-[140ms] motion-reduce:transition-none"
          />
        </div>

        <div className="space-y-4 max-h-[56vh] overflow-y-auto sidebar-scroll">
          {renderSection(
            `صفحات و ماژول‌های ${model.environmentLabelFa}`,
            <Compass className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />,
            results.currentEnv,
            0
          )}

          {renderSection(
            'فضاهای کاری مجاز',
            <Layers className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />,
            results.workspaces,
            wsOffset
          )}

          {renderSection(
            'سازمان‌های مجاز',
            <Building2 className="w-3.5 h-3.5 text-[var(--tadbir-pending-icon)]" />,
            results.organizations,
            orgOffset
          )}

          {renderSection(
            'انتقال به محیط عملیاتی دیگر',
            <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--tadbir-warning-icon)]" />,
            results.crossEnv,
            crossOffset
          )}

          {results.totalCount === 0 && (
            <div className="text-center py-8 space-y-1.5">
              <p className="text-[13.5px] font-medium text-[var(--tadbir-text-secondary)]">
                نتیجه مجازی برای «{query}» در محیط فعلی یافت نشد.
              </p>
              <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                ماژول‌های غیرفعال یا خارج از اشتراک این فضای کاری در نتایج نمایش داده نمی‌شوند.
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--tadbir-border-subtle)] text-[11px] text-[var(--tadbir-text-muted)]">
          <span>جابه‌جایی با کلیدهای جهت‌دار ↑ ↓ و انتخاب با Enter</span>
          <span className="font-mono">Esc بستن</span>
        </div>
      </div>
    </Modal>
  );
};
