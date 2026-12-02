import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, Flame } from 'lucide-react';

interface GoalsNavHeaderProps {
  title: string;
  subtitle: string;
  demoDate?: string;
  onChangeDemoDate?: (next: string) => void;
  actions?: React.ReactNode;
}

export const GoalsNavHeader: React.FC<GoalsNavHeaderProps> = ({
  title,
  subtitle,
  actions,
}) => {
  return (
    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-[var(--ocean-border-subtle)]">
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2 text-[11.5px] font-semibold text-[var(--ocean-primary)]">
          <Activity className="w-3.5 h-3.5 shrink-0" />
          <span>سامانه مدیریت اهداف و نتایج کلیدی</span>
        </div>
        <h1 className="text-[20px] font-bold tracking-tight text-[var(--ocean-ink)] leading-snug">
          {title}
        </h1>
        <p className="text-[12.5px] text-[var(--ocean-ink-muted)] leading-relaxed max-w-3xl">
          {subtitle}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <Link
          to="/habits"
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[var(--ocean-border)] bg-white dark:bg-[var(--tadbir-surface)] text-[12px] font-semibold text-[var(--ocean-ink-secondary)] hover:text-[var(--ocean-primary)] transition-colors whitespace-nowrap shrink-0"
        >
          <Flame className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>ماژول عادت‌ها</span>
        </Link>
        {actions}
      </div>
    </div>
  );
};
