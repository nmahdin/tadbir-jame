import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  CalendarCheck2,
  Flame,
  ListChecks,
  Lock,
  Settings,
  Sparkles,
  Target,
} from 'lucide-react';
import { OceanInput } from '../../../shared/ocean-ui/OceanPrimitives';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { DEMO_VIEWERS } from '../useGoalsHabits';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { formatIsoAsJalaliLabel } from '../../../domain/jalali';

interface HabitsNavHeaderProps {
  title: string;
  subtitle: string;
  demoDate: string;
  demoTime: string;
  onChangeDemoClock: (nextDate: string, nextTime?: string) => void;
  currentUserId: string;
  onChangeViewer: (userId: string | null) => void;
  hiddenPrivateCount: number;
  actions?: React.ReactNode;
}

const HABITS_TABS = [
  { to: '/habits', label: 'میز امروز و چک‌این', icon: Flame, exact: true },
  { to: '/habits/directory', label: 'فهرست، برنامه و الگوها', icon: ListChecks, exact: true },
  { to: '/habits/tracking', label: 'شبکه پیگیری، استثنا و ژورنال', icon: CalendarCheck2, exact: true },
  { to: '/habits/programs', label: 'روتین، دستاورد و حریم خصوصی', icon: Sparkles, exact: true },
  { to: '/habits/reports', label: 'گزارش ثبات و رشته‌ها', icon: BarChart3, exact: true },
  { to: '/habits/admin', label: 'تنظیمات و ممیزی عادت‌ها', icon: Settings, exact: true },
];

export const HabitsNavHeader: React.FC<HabitsNavHeaderProps> = ({
  title,
  subtitle,
  demoDate,
  demoTime,
  onChangeDemoClock,
  currentUserId,
  onChangeViewer,
  hiddenPrivateCount,
  actions,
}) => {
  const { pathname } = useLocation();

  return (
    <div className="space-y-4">
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4 pb-4 border-b border-[var(--ocean-border-subtle)]">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-semibold text-amber-600 dark:text-amber-400">
            <Flame className="w-3.5 h-3.5 shrink-0" />
            <span>سامانه ساخت عادت، رشته‌های پایدار و بهره‌وری فردی</span>
            <span className="text-[var(--ocean-ink-muted)]">·</span>
            <span className="text-[var(--ocean-ink-muted)] tabular-nums">
              {toPersianDigits(formatIsoAsJalaliLabel(demoDate))} · ساعت {toPersianDigits(demoTime)}
            </span>
          </div>
          <h1 className="text-[20px] font-bold tracking-tight text-[var(--ocean-ink)] leading-snug">
            {title}
          </h1>
          <p className="text-[12.5px] text-[var(--ocean-ink-muted)] leading-relaxed max-w-3xl">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="w-48" data-testid="habits-viewer-switcher">
            <CustomSelect
              value={currentUserId}
              onChange={(val) => onChangeViewer(val === 'usr-1001' ? null : val)}
              options={DEMO_VIEWERS.map((v) => ({
                value: v.userId,
                label: `${v.name} (${v.roleLabel})`,
              }))}
              placeholder="مشاهده‌گر فعال (آزمون حریم خصوصی)"
            />
          </div>
          <div className="w-40">
            <OceanInput
              type="date"
              value={demoDate}
              onChange={(e) => onChangeDemoClock(e.target.value, demoTime)}
              aria-label="تاریخ مرجع عادت‌ها"
            />
          </div>
          <div className="w-28">
            <OceanInput
              type="time"
              value={demoTime}
              onChange={(e) => onChangeDemoClock(demoDate, e.target.value)}
              aria-label="ساعت مرجع یادآور عادت‌ها"
            />
          </div>
          <Link
            to="/goals"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[var(--ocean-border)] bg-[var(--ocean-surface)] text-[12px] font-semibold text-[var(--ocean-ink-secondary)] hover:text-[var(--ocean-primary)] hover:border-[var(--ocean-primary)] transition-colors whitespace-nowrap shrink-0"
          >
            <Target className="w-3.5 h-3.5 shrink-0 text-[var(--ocean-primary)]" />
            <span>ماژول اهداف</span>
          </Link>
          {actions}
        </div>
      </div>

      {hiddenPrivateCount > 0 && (
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 border border-[var(--ocean-border)] text-[12px] text-[var(--ocean-ink-secondary)]">
          <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            محافظت حریم خصوصی فعال است:{' '}
            <strong className="text-[var(--ocean-ink)] tabular-nums">
              {toPersianDigits(hiddenPrivateCount)} عادت خصوصی
            </strong>{' '}
            متعلق به سایر اعضای این فضا برای مشاهده‌گر فعلی مخفی نگه داشته شده‌اند (حتی برای مدیران سازمان و منابع انسانی).
          </span>
        </div>
      )}

      <nav
        aria-label="ناوبری مدیریت عادت‌ها"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[var(--ocean-border-subtle)]"
      >
        {HABITS_TABS.map((tab) => {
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
