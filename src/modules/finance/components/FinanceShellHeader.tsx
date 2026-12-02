/* ==================== TADBIR Comprehensive — Unified Finance Navigation Header ==================== */

import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Landmark,
  LayoutDashboard,
  PieChart,
  Receipt,
  Settings2,
  ShieldCheck,
} from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { toPersianDigits } from '../../../core/logic/platformRules';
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
  { key: 'receivables', label: 'حساب‌های دریافتنی', path: '/finance/receivables', icon: <ArrowDownLeft className="w-3.5 h-3.5" /> },
  { key: 'payables', label: 'حساب‌های پرداختنی', path: '/finance/payables', icon: <ArrowUpRight className="w-3.5 h-3.5" /> },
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
  activeGroup?: FinanceGroupKey;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => {
  const fin = useFinance();

  return (
    <PageHeader
      eyebrow="سامانه یکپارچه مدیریت مالی فضای کاری"
      title={title}
      subtitle={subtitle || `فضای کاری: ${fin.workspaceName}`}
      actions={
        <div className="no-print flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/40 px-3 py-1.5 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            {fin.trialBalance.isBalanced ? 'تراز کل متوازن' : 'عدم توازن!'}
          </span>
          {actions}
        </div>
      }
    />
  );
};
