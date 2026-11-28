import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Boxes,
  History,
  ReceiptText,
  Search,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { formatPersianNumber } from '../../domain/formatters';
import type { AuditAction, AuditChangeCategory } from '../../domain/types';

type AuditFilterTab = 'all' | 'invoice' | 'pricing' | 'inventory';

function resolveCategory(act: AuditAction): AuditChangeCategory {
  if (act.changeCategory) return act.changeCategory;
  if (act.module === 'pricing') return 'pricing';
  if (act.module === 'inventory') return 'inventory';
  if (act.module === 'sales' || act.module === 'finance') return 'invoice';
  return 'general';
}

const CATEGORY_META: Record<
  AuditChangeCategory,
  { label: string; icon: React.ComponentType<{ className?: string }>; toneClass: string }
> = {
  invoice: {
    label: 'فاکتور و فروش',
    icon: ReceiptText,
    toneClass: 'text-[#354B7C] dark:text-[#8FB0F0] bg-[#EDF1F9] dark:bg-[#4663A2]/25',
  },
  pricing: {
    label: 'تغییر قیمت',
    icon: Tag,
    toneClass: 'text-[#A86B14] dark:text-amber-300 bg-[#FDF6E8] dark:bg-amber-500/15',
  },
  inventory: {
    label: 'موجودی انبار',
    icon: Boxes,
    toneClass: 'text-[#1D7A56] dark:text-emerald-300 bg-[#EAF6F0] dark:bg-emerald-500/15',
  },
  general: {
    label: 'عملیات سیستم',
    icon: ShieldCheck,
    toneClass: 'text-[#535E73] dark:text-slate-300 bg-[#F1F4F9] dark:bg-slate-800',
  },
};

export function AuditTrailCard({ auditActions }: { auditActions: AuditAction[] }) {
  const [activeTab, setActiveTab] = useState<AuditFilterTab>('all');
  const [query, setQuery] = useState('');
  const [actorFilter, setActorFilter] = useState<string>('all');
  const [showAll, setShowAll] = useState(false);

  const actorOptions = useMemo(() => {
    const unique = Array.from(new Set(auditActions.map((a) => a.actorName)));
    return [
      { value: 'all', label: 'همه کاربران' },
      ...unique.map((name) => ({ value: name, label: name })),
    ];
  }, [auditActions]);

  const counts = useMemo(() => {
    let invoice = 0;
    let pricing = 0;
    let inventory = 0;
    for (const act of auditActions) {
      const cat = resolveCategory(act);
      if (cat === 'invoice') invoice++;
      else if (cat === 'pricing') pricing++;
      else if (cat === 'inventory') inventory++;
    }
    return { all: auditActions.length, invoice, pricing, inventory };
  }, [auditActions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditActions.filter((act) => {
      const cat = resolveCategory(act);
      if (activeTab !== 'all' && cat !== activeTab) return false;
      if (actorFilter !== 'all' && act.actorName !== actorFilter) return false;
      if (!q) return true;
      return (
        act.actionTitle.toLowerCase().includes(q) ||
        act.entityRef.toLowerCase().includes(q) ||
        act.actorName.toLowerCase().includes(q) ||
        (act.beforeSummary?.toLowerCase().includes(q) ?? false) ||
        (act.afterSummary?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [auditActions, activeTab, actorFilter, query]);

  const visibleRows = showAll ? filtered.slice(0, 20) : filtered.slice(0, 6);

  return (
    <section
      aria-label="گزارش وقایع و ممیزی سیستم"
      className="woodsy-card overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#EDF0F6] dark:border-slate-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#354B7C] dark:text-[#8FB0F0]" aria-hidden="true" />
            <h2 className="text-[15.5px] font-semibold text-[#171F2E] dark:text-slate-100">
              گزارش ممیزی و تاریخچه تغییرات سیستم (Audit Trail)
            </h2>
          </div>
          <p className="text-[12.5px] text-[#6F7A90] dark:text-slate-400 mt-0.5">
            ردیابی دقیق تغییرات فاکتورها، قیمت محصولات و موجودی انبارها با ثبت زمان و نام کاربر
          </p>
        </div>

        <AnimatedTabs
          layoutId="dashboard-audit-trail-tabs"
          size="sm"
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as AuditFilterTab)}
          tabs={[
            { id: 'all', label: 'همه وقایع', count: counts.all },
            { id: 'invoice', label: 'تغییرات فاکتور', count: counts.invoice },
            { id: 'pricing', label: 'تغییرات قیمت', count: counts.pricing },
            { id: 'inventory', label: 'موجودی انبار', count: counts.inventory },
          ]}
        />
      </div>

      {/* Filter Toolbar */}
      <div className="px-5 py-3 bg-[#F8FAFD] dark:bg-[#111A2B]/80 border-b border-[#EDF0F6] dark:border-slate-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-[#7A859C] dark:text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو در شرح تغییر، شماره فاکتور، کد SKU یا نام کاربر..."
            className="w-full h-9 pr-9 pl-3 rounded-xl bg-white dark:bg-[#0F172A] border border-[#DCE2EE] dark:border-slate-700/80 text-[12.5px] text-[#171F2E] dark:text-slate-100 placeholder:text-[#8A94A8] dark:placeholder:text-slate-500 focus:border-[#354B7C] dark:focus:border-[#6B8BD6] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-44">
            <CustomSelect
              size="sm"
              value={actorFilter}
              onChange={setActorFilter}
              ariaLabel="فیلتر کاربر"
              options={actorOptions}
            />
          </div>
          <span className="text-[12px] text-[#6F7A90] dark:text-slate-400 tabular-nums whitespace-nowrap">
            {formatPersianNumber(filtered.length)} رویداد
          </span>
        </div>
      </div>

      {/* Audit Log Rows */}
      {visibleRows.length === 0 ? (
        <div className="px-5 py-10 text-center text-[13px] text-[#6F7A90] dark:text-slate-400">
          رویدادی مطابق با فیلتر انتخاب‌شده یافت نشد.
        </div>
      ) : (
        <div className="divide-y divide-[#EDF0F6] dark:divide-slate-800/70">
          {visibleRows.map((act) => {
            const cat = resolveCategory(act);
            const meta = CATEGORY_META[cat];
            const Icon = meta.icon;
            const initials = act.actorName
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0])
              .join('‌');

            return (
              <div
                key={act.id}
                className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#F8FAFD] dark:hover:bg-slate-800/35 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.toneClass}`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13.5px] font-medium text-[#171F2E] dark:text-slate-100">
                        {act.actionTitle}
                      </span>
                      {act.entityPath ? (
                        <Link
                          to={act.entityPath}
                          className="font-mono text-[11.5px] font-medium text-[#354B7C] dark:text-[#8FB0F0] hover:underline"
                          dir="ltr"
                        >
                          {act.entityRef}
                        </Link>
                      ) : (
                        <span className="font-mono text-[11.5px] text-[#5B657A] dark:text-slate-400" dir="ltr">
                          {act.entityRef}
                        </span>
                      )}
                    </div>

                    {(act.beforeSummary || act.afterSummary) && (
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] tabular-nums">
                        {act.beforeSummary && (
                          <span className="text-[#6F7A90] dark:text-slate-400">{act.beforeSummary}</span>
                        )}
                        {act.beforeSummary && act.afterSummary && (
                          <ArrowLeft className="w-3 h-3 text-[#98A2B8] dark:text-slate-500 shrink-0" />
                        )}
                        {act.afterSummary && (
                          <span className="font-medium text-[#171F2E] dark:text-slate-200">{act.afterSummary}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right-aligned Attribution & Timestamp */}
                <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 text-[12px]">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-[#EDF1F9] dark:bg-[#4663A2]/25 text-[#354B7C] dark:text-blue-200 text-[10.5px] font-semibold flex items-center justify-center shrink-0">
                      {initials}
                    </span>
                    <div className="text-right">
                      <p className="font-medium text-[#171F2E] dark:text-slate-200 leading-tight">{act.actorName}</p>
                      <p className="text-[11px] text-[#7A859C] dark:text-slate-400 leading-tight">
                        {act.actorRole ?? meta.label}
                      </p>
                    </div>
                  </div>
                  <div className="text-left border-r border-[#E8ECF4] dark:border-slate-800 pr-3 min-w-[110px]">
                    <p className="text-[#374258] dark:text-slate-200 font-medium tabular-nums whitespace-nowrap">
                      {act.timestampJalali}
                    </p>
                    <p className="text-[11px] text-[#7A859C] dark:text-slate-400">{meta.label}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filtered.length > 6 && (
        <div className="px-5 py-2.5 bg-[#FAFBFD] dark:bg-[#111A2B]/80 border-t border-[#EDF0F6] dark:border-slate-800/80 flex items-center justify-center">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-[12.5px] font-medium text-[#354B7C] dark:text-[#8FB0F0] hover:underline cursor-pointer"
          >
            {showAll
              ? 'نمایش فشرده (۶ مورد اخیر)'
              : `نمایش تمام ${formatPersianNumber(Math.min(20, filtered.length))} رویداد اخیر`}
          </button>
        </div>
      )}
    </section>
  );
}
