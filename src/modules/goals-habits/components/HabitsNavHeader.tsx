import React from 'react';
import { Link } from 'react-router-dom';
import { Flame, Lock, Target } from 'lucide-react';
import { toPersianDigits } from '../../../core/logic/platformRules';

interface HabitsNavHeaderProps {
  title: string;
  subtitle: string;
  demoDate?: string;
  demoTime?: string;
  onChangeDemoClock?: (nextDate: string, nextTime?: string) => void;
  currentUserId?: string;
  onChangeViewer?: (userId: string | null) => void;
  hiddenPrivateCount: number;
  actions?: React.ReactNode;
}

export const HabitsNavHeader: React.FC<HabitsNavHeaderProps> = ({
  title,
  subtitle,
  hiddenPrivateCount,
  actions,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4 pb-4 border-b border-[var(--ocean-border-subtle)]">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-semibold text-amber-600 dark:text-amber-400">
            <Flame className="w-3.5 h-3.5 shrink-0" />
            <span>سامانه ساخت عادت، رشته‌های پایدار و بهره‌وری فردی</span>
          </div>
          <h1 className="text-[20px] font-bold tracking-tight text-[var(--ocean-ink)] leading-snug">
            {title}
          </h1>
          <p className="text-[12.5px] text-[var(--ocean-ink-muted)] leading-relaxed max-w-3xl">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/goals"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[var(--ocean-border)] bg-white dark:bg-[var(--tadbir-surface)] text-[12px] font-semibold text-[var(--ocean-ink-secondary)] hover:text-[var(--ocean-primary)] transition-colors whitespace-nowrap shrink-0"
          >
            <Target className="w-3.5 h-3.5 shrink-0 text-[var(--ocean-primary)]" />
            <span>ماژول اهداف</span>
          </Link>
          {actions}
        </div>
      </div>

      {hiddenPrivateCount > 0 && (
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[12px] bg-slate-100/80 dark:bg-slate-800/60 border border-[var(--ocean-border)] text-[12px] text-[var(--ocean-ink-secondary)]">
          <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            محافظت حریم خصوصی فعال است:{' '}
            <strong className="text-[var(--ocean-ink)] tabular-nums">
              {toPersianDigits(hiddenPrivateCount)} عادت خصوصی
            </strong>{' '}
            متعلق به سایر اعضای این فضا مخفی نگه داشته شده‌اند.
          </span>
        </div>
      )}
    </div>
  );
};
