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
  primary: 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-300',
  success: 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
  warning: 'bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300',
  neutral: 'bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-300',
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
        <p className="text-[12px] font-medium text-[#64748B] dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
          {icon}
          <span>{title}</span>
        </p>
        <div
          role="listbox"
          aria-label={title}
          className="divide-y divide-[#EDF0F6] dark:divide-slate-800/80 border border-[#E3E7F0] dark:border-slate-800 rounded-2xl overflow-hidden"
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
                    ? 'bg-[#EFF6FF] dark:bg-blue-500/18'
                    : 'bg-white dark:bg-[#151F33] hover:bg-[#F4F7FE] dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7.5 h-7.5 rounded-xl bg-[#EFF6FF] dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                      {item.label}
                    </p>
                    <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 truncate">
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
                  <ArrowLeft className="w-3.5 h-3.5 text-[#8A94A8]" />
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
          <Search className="w-4 h-4 text-[#7A859C] dark:text-slate-400 absolute right-3.5 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="عبارت جستجوی سریع"
            placeholder="مثلاً: پروژه‌ها، وظایف، یادداشت، مشتریان، آوا پارس یا اشتراک..."
            className="w-full h-11 bg-[#F4F7FE] dark:bg-[#0F172A] border border-[#D4DFF2] dark:border-slate-700/80 rounded-xl pr-10 pl-4 text-[14px] text-[#0F172A] dark:text-slate-100 placeholder:text-[#8A94A8] dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#111B31] focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none transition-colors"
          />
        </div>

        <div className="space-y-4 max-h-[56vh] overflow-y-auto sidebar-scroll">
          {renderSection(
            `صفحات و ماژول‌های ${model.environmentLabelFa}`,
            <Compass className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />,
            results.currentEnv,
            0
          )}

          {renderSection(
            'فضاهای کاری مجاز',
            <Layers className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />,
            results.workspaces,
            wsOffset
          )}

          {renderSection(
            'سازمان‌های مجاز',
            <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />,
            results.organizations,
            orgOffset
          )}

          {renderSection(
            'انتقال به محیط عملیاتی دیگر',
            <ArrowLeftRight className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />,
            results.crossEnv,
            crossOffset
          )}

          {results.totalCount === 0 && (
            <div className="text-center py-8 space-y-1.5">
              <p className="text-[13.5px] font-medium text-[#334155] dark:text-slate-200">
                نتیجه مجازی برای «{query}» در محیط فعلی یافت نشد.
              </p>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400">
                ماژول‌های غیرفعال یا خارج از اشتراک این فضای کاری در نتایج نمایش داده نمی‌شوند.
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E6ECF8] dark:border-slate-800 text-[11px] text-[#64748B] dark:text-slate-400">
          <span>جابه‌جایی با کلیدهای جهت‌دار ↑ ↓ و انتخاب با Enter</span>
          <span className="font-mono">Esc بستن</span>
        </div>
      </div>
    </Modal>
  );
};
