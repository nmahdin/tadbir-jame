/* ==================== TADBIR Comprehensive — Projects & Tasks Specialist Top Bar ==================== */

import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  CheckSquare,
  Clock,
  FolderKanban,
  GanttChart,
  Settings,
  Shield,
  Square,
  Users,
  Wallet,
} from 'lucide-react';
import { OceanButton, OceanSelect, OceanStatusBadge } from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import type { PmActiveTimer } from '../types';
import type { PmSimulatedActorRole } from '../useProjects';

interface ProjectsNavigationBarProps {
  activeTimers: PmActiveTimer[];
  onStopTimer: (timerId: string) => void;
  simulatedRole: PmSimulatedActorRole;
  onChangeRole: (role: PmSimulatedActorRole) => void;
  workspaceName: string;
  schemaVersion: number;
}

const PM_NAV_TABS = [
  { to: '/projects', label: 'پورتفولیو و نمای کلی', icon: FolderKanban, exact: true },
  { to: '/projects/list', label: 'پروژه‌ها و الگوها', icon: Briefcase, exact: true },
  { to: '/tasks', label: 'کارتابل وظایف', icon: CheckSquare, exact: true },
  { to: '/projects/planning', label: 'برنامه‌ریزی و گانت', icon: GanttChart, exact: true },
  { to: '/projects/resources', label: 'منابع و بار کاری', icon: Users, exact: true },
  { to: '/projects/financials', label: 'کنترل مالی و تدارکات', icon: Wallet, exact: true },
  { to: '/projects/risks', label: 'ریسک و تغییرات (CR)', icon: AlertTriangle, exact: true },
  { to: '/projects/reports', label: 'گزارش‌ها و پیش‌بینی', icon: BarChart3, exact: true },
  { to: '/projects/admin', label: 'مدیریت و تنظیمات PM', icon: Settings, exact: true },
];

export const ProjectsNavigationBar: React.FC<ProjectsNavigationBarProps> = ({
  activeTimers,
  onStopTimer,
  simulatedRole,
  onChangeRole,
  workspaceName,
  schemaVersion,
}) => {
  const { pathname } = useLocation();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (activeTimers.length === 0) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTimers.length]);

  const activeTimer = activeTimers[0] ?? null;
  const elapsedSec = activeTimer
    ? Math.max(0, Math.floor((nowMs - new Date(activeTimer.startedAtIso).getTime()) / 1000))
    : 0;
  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="space-y-3">
      {/* Context & Role Bar */}
      <div className="ocean-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <OceanStatusBadge tone="info" label={`فضای کاری: ${workspaceName}`} />
          <OceanStatusBadge tone="neutral" label={`مخزن یکپارچه v${toPersianDigits(schemaVersion)}`} />
          <span className="text-[var(--ocean-ink-muted)] hidden sm:inline">
            متصل به مالی، تدارکات، منابع انسانی و گردش کار
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-[12px] text-[var(--ocean-ink-secondary)]">
            <Shield className="w-3.5 h-3.5 text-[var(--ocean-primary)]" />
            <span>نقش دسترسی پروژه:</span>
          </div>
          <div className="w-52">
            <OceanSelect
              value={simulatedRole}
              onChange={(e) => onChangeRole(e.target.value as PmSimulatedActorRole)}
              aria-label="نقش دسترسی پروژه"
            >
              <option value="workspace_admin">مدیر فضای کاری (دسترسی کامل)</option>
              <option value="project_manager">مدیر پروژه (PM)</option>
              <option value="team_lead">سرپرست تیم</option>
              <option value="contributor">عضو اجرایی</option>
              <option value="stakeholder">ذی‌نفع / تأییدکننده تحویل</option>
              <option value="viewer">بازدیدکننده (فقط خواندنی)</option>
              <option value="non_member">کاربر غیرعضو پروژه (محدود)</option>
            </OceanSelect>
          </div>
        </div>
      </div>

      {/* Live Timer Banner (when active) */}
      {activeTimer && (
        <div className="rounded-2xl border border-emerald-300/70 dark:border-emerald-700/60 bg-emerald-50/90 dark:bg-emerald-950/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[12.5px] text-emerald-900 dark:text-emerald-200">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <Clock className="w-4 h-4 shrink-0" />
            <span className="font-semibold">زمان‌سنج زنده فعال:</span>
            <span>{activeTimer.taskTitle}</span>
            <span className="font-mono font-bold bg-white/80 dark:bg-emerald-900/60 px-2 py-0.5 rounded-lg" dir="ltr">
              {mm}:{ss}
            </span>
          </div>
          <OceanButton
            size="sm"
            variant="danger"
            icon={<Square className="w-3.5 h-3.5" />}
            onClick={() => onStopTimer(activeTimer.id)}
          >
            توقف و ثبت زمان (همگام با HRM)
          </OceanButton>
        </div>
      )}

      {/* Specialist Horizontal Sub-Navigation */}
      <nav
        aria-label="ناوبری تخصصی مدیریت پروژه و وظایف"
        className="flex flex-wrap items-center gap-1.5 pb-1"
      >
        {PM_NAV_TABS.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.to
            : pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              style={
                isActive
                  ? {
                      backgroundImage:
                        'linear-gradient(270deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                      boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                    }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12.5px] font-semibold transition-all border ${
                isActive
                  ? 'text-white border-transparent'
                  : 'bg-[var(--ocean-surface)] text-[var(--ocean-ink-secondary)] border-[var(--ocean-border-subtle)] hover:border-[var(--tadbir-primary-border)] hover:text-[var(--tadbir-primary-text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
