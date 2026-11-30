import React from 'react';
import { Link } from 'react-router-dom';
import { Inbox, LayoutGrid } from 'lucide-react';
import type { ModuleRailModel } from '../../core/navigation/moduleShellRegistry';
import { getNavIcon } from './navIcons';
import { toPersianDigits } from '../../core/logic/platformRules';

interface ModuleRailProps {
  model: ModuleRailModel;
  launcherOpen: boolean;
  onOpenLauncher: () => void;
  launcherTriggerRef: React.RefObject<HTMLButtonElement | null>;
  pendingInboxCount: number;
  isInboxActive: boolean;
}

/**
 * Level 2 — Compact Right-Side (RTL Start) Module Navigation Rail
 * Rendered strictly inside the Workspace operational environment (desktop & tablet).
 * Caps pinned modules cleanly and provides 1-click access to Workspace Home,
 * active/pinned modules, shared action inbox, and the unified All Modules Launcher.
 */
export const ModuleRail: React.FC<ModuleRailProps> = ({
  model,
  launcherOpen,
  onOpenLauncher,
  launcherTriggerRef,
  pendingInboxCount,
  isInboxActive,
}) => {
  const HomeIcon = getNavIcon(model.homeItem.iconKey);

  return (
    <aside
      aria-label="نوار ماژول‌های فضای کاری"
      data-testid="workspace-module-rail"
      className="no-print hidden md:flex flex-col shrink-0 sticky top-3 h-[calc(100vh-24px)] w-[82px] xl:w-[92px] mr-2.5 my-3 z-20"
    >
      <div className="floating-sidebar-rich flex flex-col items-center justify-between h-full rounded-[22px] py-2.5 px-1.5 overflow-hidden">
        {/* Top: Workspace Home Anchor */}
        <div className="w-full flex flex-col items-center gap-1.5 shrink-0">
          <Link
            to={model.homeItem.to}
            aria-label={model.homeItem.label}
            aria-current={model.homeItem.isActive ? 'page' : undefined}
            title={model.homeItem.label}
            className={`group w-full min-h-[54px] px-1 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
              model.homeItem.isActive
                ? 'bg-[var(--tadbir-primary)] text-[var(--tadbir-text-on-primary)] border border-transparent dark:border-[var(--tadbir-primary-control-border)] shadow-[0_8px_18px_-8px_rgba(37,99,235,0.55)]'
                : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-primary-text)]'
            }`}
          >
            <HomeIcon className="w-[18px] h-[18px] shrink-0" />
            <span className="text-[11px] xl:text-[12px] font-semibold leading-[1.3] text-center line-clamp-2 break-words w-full">
              خانه
            </span>
          </Link>

          <div className="w-9 border-t border-[var(--tadbir-border-subtle)] my-0.5" />
        </div>

        {/* Middle: Pinned & Active Authorized Modules */}
        <nav
          aria-label="ماژول‌های سنجاق‌شده و فعال"
          className="sidebar-scroll flex-1 w-full overflow-y-auto flex flex-col items-center gap-1.5 py-1"
        >
          {model.pinnedModules.map((item) => {
            const Icon = getNavIcon(item.iconKey);
            return (
              <Link
                key={item.moduleKey}
                to={item.targetPath}
                aria-label={item.titleFa}
                aria-current={item.isActive ? 'page' : undefined}
                title={item.titleFa}
                data-testid={`rail-module-${item.moduleKey}`}
                className={`relative w-full min-h-[56px] px-1 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
                  item.isActive
                    ? 'bg-[var(--tadbir-primary)] text-[var(--tadbir-text-on-primary)] border border-transparent dark:border-[var(--tadbir-primary-control-border)] shadow-[0_8px_18px_-8px_rgba(37,99,235,0.55)]'
                    : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-primary-text)]'
                }`}
              >
                <Icon className="w-[17px] h-[17px] shrink-0" />
                <span className="text-[11px] xl:text-[12px] font-medium leading-[1.3] text-center line-clamp-2 break-words w-full">
                  {item.shortLabelFa}
                </span>
              </Link>
            );
          })}

          {model.transientActiveModule && (() => {
            const item = model.transientActiveModule;
            const Icon = getNavIcon(item.iconKey);
            return (
              <>
                <div className="w-8 border-t border-[var(--tadbir-border-subtle)] my-0.5" />
                <Link
                  to={item.targetPath}
                  aria-label={`${item.titleFa} (ماژول فعال)`}
                  aria-current="page"
                  title={`${item.titleFa} (فعال فعلی)`}
                  data-testid={`rail-module-${item.moduleKey}`}
                  className="relative w-full min-h-[56px] px-1 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 bg-[var(--tadbir-primary)] text-[var(--tadbir-text-on-primary)] border border-transparent dark:border-[var(--tadbir-primary-control-border)] shadow-[0_8px_18px_-8px_rgba(37,99,235,0.55)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)]"
                >
                  <Icon className="w-[17px] h-[17px] shrink-0" />
                  <span className="text-[11px] xl:text-[12px] font-medium leading-[1.3] text-center line-clamp-2 break-words w-full">
                    {item.shortLabelFa}
                  </span>
                </Link>
              </>
            );
          })()}
        </nav>

        {/* Bottom: Shared Action Inbox + Unified All Modules Launcher Trigger */}
        <div className="w-full flex flex-col items-center gap-1.5 pt-1.5 border-t border-[var(--tadbir-border-subtle)] shrink-0">
          <Link
            to="/inbox"
            aria-label={
              pendingInboxCount > 0
                ? `صندوق اقدامات (${toPersianDigits(pendingInboxCount)} مورد باز)`
                : 'صندوق اقدامات و دعوت‌ها'
            }
            aria-current={isInboxActive ? 'page' : undefined}
            title="صندوق اقدامات و دعوت‌ها"
            className={`relative w-full min-h-[50px] px-1 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
              isInboxActive
                ? 'bg-[var(--tadbir-primary)] text-[var(--tadbir-text-on-primary)] border border-transparent dark:border-[var(--tadbir-primary-control-border)] shadow-[0_8px_18px_-8px_rgba(37,99,235,0.5)]'
                : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-primary-text)]'
            }`}
          >
            <Inbox className="w-[16px] h-[16px] shrink-0" />
            <span className="text-[11px] xl:text-[12px] font-medium leading-[1.3] text-center line-clamp-2 break-words w-full">
              اقدامات
            </span>
            {pendingInboxCount > 0 && (
              <span
                aria-hidden="true"
                className={`absolute top-0.5 left-0.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9.5px] font-bold tabular-nums flex items-center justify-center ring-2 ${
                  isInboxActive
                    ? 'bg-white text-[var(--tadbir-primary)] ring-[var(--tadbir-primary)]'
                    : 'bg-[var(--tadbir-primary)] text-[var(--tadbir-text-on-primary)] ring-[var(--tadbir-surface)]'
                }`}
              >
                {toPersianDigits(pendingInboxCount)}
              </span>
            )}
          </Link>

          <button
            ref={launcherTriggerRef}
            type="button"
            onClick={onOpenLauncher}
            aria-label="همه ماژول‌های فضای کاری"
            aria-haspopup="dialog"
            aria-expanded={launcherOpen}
            title={`همه ماژول‌ها (${toPersianDigits(model.totalActiveModules)} فعال)`}
            data-testid="open-module-launcher-btn"
            className={`w-full min-h-[54px] px-1 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tadbir-focus-ring)] ${
              launcherOpen
                ? 'bg-[var(--tadbir-surface-selected)] text-[var(--tadbir-primary-text)] ring-1 ring-[var(--tadbir-primary-border)]'
                : 'bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-hover)] hover:text-[var(--tadbir-primary-text)]'
            }`}
          >
            <LayoutGrid className="w-[17px] h-[17px] shrink-0" />
            <span className="text-[11px] xl:text-[12px] font-semibold leading-[1.3] text-center line-clamp-2 break-words w-full">
              ماژول‌ها
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
};
