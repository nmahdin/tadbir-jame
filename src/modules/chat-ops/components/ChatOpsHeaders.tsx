import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Bookmark,
  ClipboardList,
  Clock,
  FolderCog,
  Hash,
  Inbox,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { OceanInput } from '../../../shared/ocean-ui/OceanPrimitives';
import { CO_DEMO_VIEWERS, useChatOps } from '../useChatOps';

type DomainMode = 'chat' | 'operational-records';

interface NavTab {
  to: string;
  label: string;
  icon: React.ReactNode;
  exact?: boolean;
}

const TABS_BY_DOMAIN: Record<DomainMode, NavTab[]> = {
  chat: [
    { to: '/chat', label: 'میز کار گفتگوها', icon: <MessageSquare className="w-4 h-4" />, exact: true },
    { to: '/chat/channels', label: 'کانال‌ها، گروه‌ها و اعضا', icon: <Hash className="w-4 h-4" /> },
    { to: '/chat/search', label: 'جستجوی مجاز و ذخیره‌شده‌ها', icon: <Bookmark className="w-4 h-4" /> },
    { to: '/chat/admin', label: 'گزارش‌ها، تعدیل و نگهداری', icon: <ShieldCheck className="w-4 h-4" /> },
  ],
  'operational-records': [
    { to: '/operational-records', label: 'پرونده‌ها و میز کار عملیاتی', icon: <ClipboardList className="w-4 h-4" />, exact: true },
    { to: '/operational-records/registries', label: 'دفاتر ثبت، اسکیما و قالب‌ها', icon: <FolderCog className="w-4 h-4" /> },
    { to: '/operational-records/intake', label: 'ورودی فرم‌ها، تصاعد و گردش کار', icon: <Inbox className="w-4 h-4" /> },
    { to: '/operational-records/reports', label: 'گزارش‌ها، ممیزی و ورود/خروجی', icon: <BarChart3 className="w-4 h-4" /> },
  ],
};

interface ChatOpsHeaderProps {
  domain: DomainMode;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}

export const ChatOpsHeader: React.FC<ChatOpsHeaderProps> = ({ domain, title, subtitle, actions }) => {
  const location = useLocation();
  const co = useChatOps();
  const tabs = TABS_BY_DOMAIN[domain];

  const isTabActive = (tab: NavTab) => {
    if (tab.exact) return location.pathname === tab.to;
    return location.pathname === tab.to || location.pathname.startsWith(`${tab.to}/`);
  };

  return (
    <div className="space-y-4 mb-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="w-60" title="تغییر کاربر شبیه‌ساز جهت بررسی حریم خصوصی و دسترسی‌ها">
            <CustomSelect
              value={co.actorUserId}
              onChange={(val) => co.setDemoViewerUserId(val)}
              options={CO_DEMO_VIEWERS.map((v) => ({
                value: v.userId,
                label: `${v.name} · ${v.roleLabel}`,
              }))}
            />
          </div>

          <div className="w-40" title="تاریخ مرجع ساعت شبیه‌ساز برای ارزیابی تأخیر و تصاعد">
            <OceanInput
              type="date"
              value={co.referenceDate}
              onChange={(e) => co.updateSettings({ demoReferenceDate: e.target.value })}
              aria-label="تاریخ مرجع شبیه‌ساز"
            />
          </div>

          {actions}
        </div>
      </div>

      {/* Honest Local-Only Prototype Boundary Notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2 min-w-0">
          {domain === 'chat' ? (
            <>
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="truncate">
                محیط آزمایشی محلی (مرورگر): پیام‌ها در مخزن نسخه‌بندی‌شده ذخیره می‌شوند · همگام‌سازی زنده چندکاربره، حضور آنلاین و رمزنگاری سرتاسری در این نسخه محلی فعال نیست.
              </span>
            </>
          ) : (
            <>
              <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate">
                مخزن محلی نسخه ۱۴ · ارزیابی تأخیرها و تصاعدها به‌صورت قطعی نسبت به تاریخ مرجع انجام می‌شود و هیچ پرونده‌ای بدون تأیید کاربر خودکار بسته نمی‌شود.
              </span>
            </>
          )}
        </div>
        <span className="tabular-nums font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          کاربر فعال: {co.actorName}
        </span>
      </div>

      {/* Sub-navigation Tabs */}
      <nav
        aria-label={domain === 'chat' ? 'ناوبری بخش گفتگو' : 'ناوبری بخش سوابق عملیاتی'}
        className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800"
      >
        {tabs.map((tab) => {
          const active = isTabActive(tab);
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-t-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                active
                  ? 'border-blue-600 text-blue-700 dark:text-blue-300 bg-blue-50/60 dark:bg-blue-950/30'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
