/* ==================== TADBIR Comprehensive — Unified Finance Navigation Header ==================== */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarClock,
  Landmark,
  LayoutDashboard,
  PieChart,
  Receipt,
  Settings2,
  ShieldCheck,
} from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { FINANCE_ROLE_LABELS } from '../types';
import { useFinance } from '../useFinance';

export type FinanceGroupKey =
  | 'overview'
  | 'accounting'
  | 'receivables'
  | 'payables'
  | 'treasury'
  | 'income_expenses'
  | 'budgets'
  | 'reports'
  | 'admin';

export const FINANCE_GROUP_ITEMS: Array<{
  key: FinanceGroupKey;
  label: string;
  path: string;
  icon: React.ReactNode;
}> = [
  { key: 'overview', label: 'نمای کلی مالی', path: '/finance', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
  { key: 'accounting', label: 'حسابداری و دفاتر', path: '/finance/accounting', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { key: 'receivables', label: 'دریافتنی‌ها (AR)', path: '/finance/receivables', icon: <ArrowDownLeft className="w-3.5 h-3.5" /> },
  { key: 'payables', label: 'پرداختنی‌ها (AP)', path: '/finance/payables', icon: <ArrowUpRight className="w-3.5 h-3.5" /> },
  { key: 'treasury', label: 'خزانه و بانک', path: '/finance/treasury', icon: <Landmark className="w-3.5 h-3.5" /> },
  { key: 'income_expenses', label: 'درآمد و هزینه', path: '/finance/income-expenses', icon: <Receipt className="w-3.5 h-3.5" /> },
  { key: 'budgets', label: 'بودجه و مراکز هزینه', path: '/finance/budgets', icon: <PieChart className="w-3.5 h-3.5" /> },
  { key: 'reports', label: 'گزارش‌های مالی', path: '/finance/reports', icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { key: 'admin', label: 'تنظیمات و ممیزی', path: '/finance/admin', icon: <Settings2 className="w-3.5 h-3.5" /> },
];

export function formatToman(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  const absFormatted = Math.abs(safe).toLocaleString('en-US');
  const sign = safe < 0 ? '−' : '';
  return `${sign}${toPersianDigits(absFormatted)} تومان`;
}

export const FinanceShellHeader: React.FC<{
  activeGroup: FinanceGroupKey;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ activeGroup, title, subtitle, actions }) => {
  const navigate = useNavigate();
  const fin = useFinance();

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="سامانه یکپارچه مدیریت مالی فضای کاری (Workspace Finance)"
        title={title}
        subtitle={
          subtitle ||
          `فضای کاری: ${fin.workspaceName} · نقش فعال: ${FINANCE_ROLE_LABELS[fin.rolePolicy.activeActorRole]} · تاریخ مبنا: ${toPersianDigits(fin.demoClockDate)}`
        }
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--tadbir-border)] bg-[var(--tadbir-surface)] px-3 py-1.5 text-[11.5px] font-medium text-[var(--tadbir-text-secondary)]">
              <CalendarClock className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
              مبنا: {toPersianDigits(fin.demoClockDate)}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/40 px-3 py-1.5 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              {fin.trialBalance.isBalanced ? 'تراز کل متوازن' : 'عدم توازن!'}
            </span>
            {actions}
          </div>
        }
      />

      <nav
        aria-label="ساختار ۹گانه ماژول مدیریت مالی"
        className="no-print woodsy-card px-2.5 py-2 flex flex-wrap items-center gap-1"
      >
        {FINANCE_GROUP_ITEMS.map((item) => {
          const isActive = item.key === activeGroup;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.path)}
              style={
                isActive
                  ? {
                      backgroundImage:
                        'linear-gradient(270deg, var(--tadbir-accent-from), var(--tadbir-accent-to))',
                      boxShadow: '0 2px 8px -2px var(--tadbir-accent-shadow)',
                    }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'text-white font-semibold'
                  : 'text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-primary-subtle)] hover:text-[var(--tadbir-primary-text)]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
