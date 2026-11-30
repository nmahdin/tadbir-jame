import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Calendar as CalendarIcon,
  CheckSquare,
  ClipboardList,
  LayoutDashboard,
  Settings,
} from 'lucide-react';
import { OceanSelect, PageHeader } from '../../../shared/ocean-ui/OceanPrimitives';
import type { CalMtgSimulatedRole } from '../engine';
import { CAL_MTG_ROLE_LABELS } from '../useCalendarMeetings';

const MEETINGS_TABS = [
  { path: '/meetings', label: 'میز کار جلسات', icon: LayoutDashboard },
  { path: '/meetings/list', label: 'فهرست و سری جلسات', icon: ClipboardList },
  { path: '/meetings/decisions', label: 'مصوبات و اقدامات پیگیری', icon: CheckSquare },
  { path: '/meetings/reports', label: 'گزارش اثربخشی جلسات', icon: BarChart3 },
  { path: '/meetings/admin', label: 'انواع، حدنصاب و الگوها', icon: Settings },
];

export const MeetingsNavHeader: React.FC<{
  title: string;
  subtitle: string;
  simulatedRole: CalMtgSimulatedRole;
  onChangeRole: (role: CalMtgSimulatedRole) => void;
  actions?: React.ReactNode;
}> = ({ title, subtitle, simulatedRole, onChangeRole, actions }) => {
  const { pathname } = useLocation();

  return (
    <div className="space-y-3 no-print">
      <PageHeader
        eyebrow="سامانه تخصصی مدیریت جلسات و مصوبات ۲.۰"
        title={title}
        subtitle={subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-[225px]">
              <OceanSelect
                size="sm"
                aria-label="نقش کاربری جلسات"
                value={simulatedRole}
                onValueChange={(v) => onChangeRole(v as CalMtgSimulatedRole)}
                options={Object.entries(CAL_MTG_ROLE_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </div>
            <Link
              to="/calendar"
              className="h-9 px-3 rounded-xl border border-[#D4DFF2] dark:border-slate-700 bg-[var(--ocean-surface)] text-[12.5px] font-medium text-[var(--ocean-ink-secondary)] hover:text-[#2563EB] inline-flex items-center gap-1.5 transition-colors"
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>تقویم و منابع</span>
            </Link>
            {actions}
          </div>
        }
      />

      <nav
        aria-label="ناوبری بخش جلسات"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]"
      >
        {MEETINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.path === '/meetings'
              ? pathname === '/meetings' || pathname === '/meetings/'
              : pathname.startsWith(tab.path);
          return (
            <Link
              key={tab.path}
              to={tab.path}
              style={
                active
                  ? {
                      backgroundImage:
                        'linear-gradient(270deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                      boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                    }
                  : undefined
              }
              className={`h-8 px-3.5 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-all ${
                active
                  ? 'text-white font-semibold'
                  : 'text-[var(--ocean-ink-secondary)] hover:bg-[var(--tadbir-primary-subtle)] hover:text-[var(--tadbir-primary-text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
