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
      className="no-print hidden md:flex flex-col shrink-0 sticky top-3 h-[calc(100vh-24px)] w-[66px] mr-2.5 my-3 z-20"
    >
      <div className="floating-sidebar-rich flex flex-col items-center justify-between h-full rounded-[22px] py-2.5 px-1.5 overflow-hidden">
        {/* Top: Workspace Home Anchor */}
        <div className="w-full flex flex-col items-center gap-1.5 shrink-0">
          <Link
            to={model.homeItem.to}
            aria-label={model.homeItem.label}
            aria-current={model.homeItem.isActive ? 'page' : undefined}
            title={model.homeItem.label}
            className={`group w-full min-h-[50px] px-1 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
              model.homeItem.isActive
                ? 'bg-[#2563EB] text-white shadow-[0_8px_18px_-8px_rgba(37,99,235,0.6)]'
                : 'text-[#475569] dark:text-slate-300 hover:bg-[#EFF4FD] dark:hover:bg-white/10 hover:text-[#1D4ED8] dark:hover:text-blue-300'
            }`}
          >
            <HomeIcon className="w-[18px] h-[18px] shrink-0" />
            <span className="text-[10px] font-semibold leading-none truncate max-w-full">
              خانه
            </span>
          </Link>

          <div className="w-8 border-t border-[#E6ECF8] dark:border-white/10 my-0.5" />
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
                className={`relative w-full min-h-[50px] px-1 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  item.isActive
                    ? 'bg-[#2563EB] text-white shadow-[0_8px_18px_-8px_rgba(37,99,235,0.6)]'
                    : 'text-[#475569] dark:text-slate-300 hover:bg-[#EFF4FD] dark:hover:bg-white/10 hover:text-[#1D4ED8] dark:hover:text-blue-300'
                }`}
              >
                <Icon className="w-[17px] h-[17px] shrink-0" />
                <span className="text-[9.5px] font-medium leading-tight truncate max-w-full">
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
                <div className="w-7 border-t border-[#E6ECF8] dark:border-white/10 my-0.5" />
                <Link
                  to={item.targetPath}
                  aria-label={`${item.titleFa} (ماژول فعال)`}
                  aria-current="page"
                  title={`${item.titleFa} (فعال فعلی)`}
                  data-testid={`rail-module-${item.moduleKey}`}
                  className="relative w-full min-h-[50px] px-1 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 bg-[#2563EB] text-white shadow-[0_8px_18px_-8px_rgba(37,99,235,0.6)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <Icon className="w-[17px] h-[17px] shrink-0" />
                  <span className="text-[9.5px] font-medium leading-tight truncate max-w-full">
                    {item.shortLabelFa}
                  </span>
                </Link>
              </>
            );
          })()}
        </nav>

        {/* Bottom: Shared Action Inbox + Unified All Modules Launcher Trigger */}
        <div className="w-full flex flex-col items-center gap-1.5 pt-1.5 border-t border-[#E6ECF8] dark:border-white/10 shrink-0">
          <Link
            to="/inbox"
            aria-label={
              pendingInboxCount > 0
                ? `صندوق اقدامات (${toPersianDigits(pendingInboxCount)} مورد باز)`
                : 'صندوق اقدامات و دعوت‌ها'
            }
            aria-current={isInboxActive ? 'page' : undefined}
            title="صندوق اقدامات و دعوت‌ها"
            className={`relative w-full min-h-[46px] px-1 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
              isInboxActive
                ? 'bg-[#2563EB] text-white shadow-[0_8px_18px_-8px_rgba(37,99,235,0.55)]'
                : 'text-[#475569] dark:text-slate-300 hover:bg-[#EFF4FD] dark:hover:bg-white/10 hover:text-[#1D4ED8] dark:hover:text-blue-300'
            }`}
          >
            <Inbox className="w-[16px] h-[16px] shrink-0" />
            <span className="text-[9.5px] font-medium leading-none truncate max-w-full">
              اقدامات
            </span>
            {pendingInboxCount > 0 && (
              <span
                aria-hidden="true"
                className={`absolute top-0.5 left-0.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9.5px] font-bold tabular-nums flex items-center justify-center ring-2 ${
                  isInboxActive
                    ? 'bg-white text-[#2563EB] ring-[#2563EB]'
                    : 'bg-[#2563EB] text-white ring-white dark:ring-[#131F3B]'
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
            className={`w-full min-h-[50px] px-1 py-1.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
              launcherOpen
                ? 'bg-[#EFF6FF] dark:bg-blue-500/25 text-[#2563EB] dark:text-blue-200 ring-1 ring-[#BFDBFE] dark:ring-blue-400/40'
                : 'bg-[#F4F7FE] dark:bg-white/8 text-[#334155] dark:text-slate-200 hover:bg-[#EBF2FF] dark:hover:bg-white/14 hover:text-[#1D4ED8] dark:hover:text-blue-300'
            }`}
          >
            <LayoutGrid className="w-[17px] h-[17px] shrink-0" />
            <span className="text-[9.5px] font-semibold leading-none truncate max-w-full">
              ماژول‌ها
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
};
