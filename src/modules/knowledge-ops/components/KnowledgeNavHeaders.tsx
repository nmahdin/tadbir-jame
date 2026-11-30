import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarDays,
  FileImage,
  FileText,
  FolderTree,
  GitBranch,
  Layers,
  Network,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  BarChart3,
  X,
} from 'lucide-react';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { OceanInput } from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { KO_DEMO_VIEWERS, useKnowledgeOps } from '../useKnowledgeOps';

type DomainKind = 'notes' | 'dam' | 'content';

interface NavTab {
  to: string;
  label: string;
  icon: React.ReactNode;
  exact?: boolean;
}

const DOMAIN_TABS: Record<DomainKind, NavTab[]> = {
  notes: [
    { to: '/notes', label: 'میز کار یادداشت‌ها', icon: <BookOpen className="w-4 h-4" />, exact: true },
    { to: '/notes/notebooks', label: 'دفترچه‌ها، مجموعه‌ها و برچسب‌ها', icon: <FolderTree className="w-4 h-4" /> },
    { to: '/notes/discovery', label: 'شبکه پیوندها و یادداشت‌های ایزوله', icon: <Network className="w-4 h-4" /> },
    { to: '/notes/templates', label: 'قالب‌ها و بازبینی دانش', icon: <Sparkles className="w-4 h-4" /> },
    { to: '/notes/reports', label: 'گزارش‌ها و ورود/خروجی', icon: <BarChart3 className="w-4 h-4" /> },
  ],
  dam: [
    { to: '/dam', label: 'کتابخانه دارایی‌ها', icon: <FileImage className="w-4 h-4" />, exact: true },
    { to: '/dam/organize', label: 'پوشه‌ها، مجموعه‌های هوشمند و تکراری‌ها', icon: <Layers className="w-4 h-4" /> },
    { to: '/dam/governance', label: 'حقوق مصرف، مجوزها و صف بازبینی', icon: <Scale className="w-4 h-4" /> },
    { to: '/dam/usage', label: 'نقشه مصرف در ماژول‌ها', icon: <Network className="w-4 h-4" /> },
    { to: '/dam/reports', label: 'گزارش‌ها، فراداده و ممیزی', icon: <BarChart3 className="w-4 h-4" /> },
  ],
  content: [
    { to: '/content', label: 'داشبورد عملیات محتوا', icon: <FileText className="w-4 h-4" />, exact: true },
    { to: '/content/ideas', label: 'ایده‌ها، بریف‌ها و قالب‌ها', icon: <Sparkles className="w-4 h-4" /> },
    { to: '/content/workflow', label: 'جریان تحریریه و دروازه کیفیت', icon: <GitBranch className="w-4 h-4" /> },
    { to: '/content/calendar', label: 'تقویم تحریریه و کانال‌ها', icon: <CalendarDays className="w-4 h-4" /> },
    { to: '/content/publications', label: 'انتشارها و شاخص‌های عملکرد', icon: <Send className="w-4 h-4" /> },
    { to: '/content/reports', label: 'گزارش‌ها و تنظیمات تحریریه', icon: <BarChart3 className="w-4 h-4" /> },
  ],
};

interface KnowledgeModuleHeaderProps {
  domain: DomainKind;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}

export const KnowledgeModuleHeader: React.FC<KnowledgeModuleHeaderProps> = ({
  domain,
  title,
  subtitle,
  actions,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const ko = useKnowledgeOps();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const hits = useMemo(
    () => (searchQuery.trim() ? ko.searchAllAuthorized(searchQuery) : []),
    [ko, searchQuery]
  );

  const tabs = DOMAIN_TABS[domain];

  const isTabActive = (tab: NavTab) => {
    if (tab.exact) return location.pathname === tab.to;
    return location.pathname === tab.to || location.pathname.startsWith(`${tab.to}/`);
  };

  return (
    <div className="space-y-4 mb-6">
      {/* Top Bar: Title + Actions + Viewer/Date Governance Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border border-slate-200 dark:border-slate-700 bg-[var(--tadbir-glass-surface)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>جستجوی یکپارچه مجاز</span>
          </button>

          <div className="w-56">
            <CustomSelect
              value={ko.actorUserId}
              onChange={(val) => ko.setDemoViewerUserId(val)}
              options={KO_DEMO_VIEWERS.map((v) => ({
                value: v.userId,
                label: `${v.name} · ${v.roleLabel}`,
              }))}
            />
          </div>

          <div className="w-40">
            <OceanInput
              type="date"
              value={ko.nowDate}
              onChange={(e) => ko.updateSettings({ demoReferenceDate: e.target.value })}
              aria-label="تاریخ مرجع ارزیابی مجوز و تقویم"
            />
          </div>

          {actions}
        </div>
      </div>

      {/* Authorized Cross-Domain Search Panel */}
      {searchOpen && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[var(--tadbir-glass-surface)] p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>
                جستجوی یکپارچه در یادداشت‌ها، دارایی‌های DAM و محتوا با رعایت حریم خصوصی کاربر جاری (
                <strong>{ko.actorName}</strong>)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <OceanInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در عنوان، کد، برچسب یا متن مجاز یادداشت، دارایی DAM و محتوا..."
            autoFocus
          />
          {searchQuery.trim() && (
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {hits.length === 0 ? (
                <div className="text-xs text-slate-500 py-3 text-center">
                  موردی در محدوده دسترسی کاربر «{ko.actorName}» یافت نشد.
                </div>
              ) : (
                hits.map((h) => (
                  <button
                    key={`${h.entityDomain}-${h.entityId}`}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(h.route);
                    }}
                    className="w-full text-right flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {h.title}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        {h.entityDomain === 'note'
                          ? 'یادداشت (Notes)'
                          : h.entityDomain === 'dam_asset'
                            ? 'دارایی دیجیتال (DAM)'
                            : 'محتوا (Content)'}{' '}
                        · {h.code} · {h.snippet || '—'}
                      </div>
                    </div>
                    <span className="text-xs text-blue-600 dark:text-blue-400 shrink-0">باز کردن</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Specialist Sub-Navigation Tabs (single-line, zero-pill, scrollable on narrow viewports) */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {tabs.map((tab) => {
          const active = isTabActive(tab);
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                active
                  ? 'border-blue-600 text-blue-700 dark:text-blue-400 dark:border-blue-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <div className="mr-auto hidden xl:flex items-center gap-2 text-[11px] text-slate-500 shrink-0 pl-1">
          <UserCheck className="w-3.5 h-3.5" />
          <span>
            نمای فعال: {ko.actorName} · تاریخ مرجع: {toPersianDigits(ko.nowDate)}
          </span>
        </div>
      </div>
    </div>
  );
};
