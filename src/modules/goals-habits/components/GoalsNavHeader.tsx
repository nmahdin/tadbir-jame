import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  CheckSquare,
  Compass,
  Flame,
  Layers,
  Settings,
  Target,
} from 'lucide-react';
import { OceanInput } from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { formatIsoAsJalaliLabel } from '../../../domain/jalali';

interface GoalsNavHeaderProps {
  title: string;
  subtitle: string;
  demoDate: string;
  onChangeDemoDate: (next: string) => void;
  actions?: React.ReactNode;
}

const GOALS_TABS = [
  { to: '/goals', label: 'نمای کلی اهداف', icon: Compass, exact: true },
  { to: '/goals/planning', label: 'برنامه‌ریزی و سلسله‌مراتب', icon: Layers, exact: true },
  { to: '/goals/okrs', label: 'چرخه‌ها و OKR', icon: Target, exact: true },
  { to: '/goals/execution', label: 'چک‌این، ابتکار و بازبینی', icon: CheckSquare, exact: true },
  { to: '/goals/reports', label: 'گزارش‌ها و تحلیل', icon: BarChart3, exact: true },
  { to: '/goals/admin', label: 'تنظیمات و مهاجرت', icon: Settings, exact: true },
];

export const GoalsNavHeader: React.FC<GoalsNavHeaderProps> = ({
  title,
  subtitle,
  demoDate,
  onChangeDemoDate,
  actions,
}) => {
  const { pathname } = useLocation();

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-[var(--ocean-border-subtle)]">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-[11.5px] font-semibold text-[var(--ocean-primary)]">
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>سامانه مدیریت اهداف، هم‌راستایی و OKR</span>
            <span className="text-[var(--ocean-ink-muted)]">·</span>
            <span className="text-[var(--ocean-ink-muted)] tabular-nums">
              {toPersianDigits(formatIsoAsJalaliLabel(demoDate))}
            </span>
          </div>
          <h1 className="text-[20px] font-bold tracking-tight text-[var(--ocean-ink)] leading-snug">
            {title}
          </h1>
          <p className="text-[12.5px] text-[var(--ocean-ink-muted)] leading-relaxed max-w-3xl">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="w-44">
            <OceanInput
              type="date"
              value={demoDate}
              onChange={(e) => onChangeDemoDate(e.target.value)}
              aria-label="تاریخ مرجع محاسبه اهداف"
            />
          </div>
          <Link
            to="/habits"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[var(--ocean-border)] bg-[var(--ocean-surface)] text-[12px] font-semibold text-[var(--ocean-ink-secondary)] hover:text-[var(--ocean-primary)] hover:border-[var(--ocean-primary)] transition-colors whitespace-nowrap shrink-0"
          >
            <Flame className="w-3.5 h-3.5 shrink-0 text-amber-500" />
            <span>ماژول عادت‌ها</span>
          </Link>
          {actions}
        </div>
      </div>

      <nav
        aria-label="ناوبری مدیریت اهداف"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[var(--ocean-border-subtle)]"
      >
        {GOALS_TABS.map((tab) => {
          const active = tab.exact ? pathname === tab.to : pathname.startsWith(tab.to);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-semibold whitespace-nowrap shrink-0 border-b-2 -mb-[5px] transition-colors ${
                active
                  ? 'border-[var(--ocean-primary)] text-[var(--ocean-primary)]'
                  : 'border-transparent text-[var(--ocean-ink-secondary)] hover:text-[var(--ocean-ink)]'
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
