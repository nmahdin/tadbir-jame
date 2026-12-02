import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ShieldCheck, X } from 'lucide-react';
import { OceanInput } from '../../../shared/ocean-ui/OceanPrimitives';
import { useKnowledgeOps } from '../useKnowledgeOps';

type DomainKind = 'notes' | 'dam' | 'content';

interface KnowledgeModuleHeaderProps {
  domain: DomainKind;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}

export const KnowledgeModuleHeader: React.FC<KnowledgeModuleHeaderProps> = ({
  title,
  subtitle,
  actions,
}) => {
  const navigate = useNavigate();
  const ko = useKnowledgeOps();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const hits = useMemo(
    () => (searchQuery.trim() ? ko.searchAllAuthorized(searchQuery) : []),
    [ko, searchQuery]
  );

  return (
    <div className="space-y-4 mb-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between pb-4 border-b border-slate-200/80 dark:border-slate-800">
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
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] text-xs font-medium whitespace-nowrap shrink-0 border border-slate-200 dark:border-slate-700 bg-white dark:bg-[var(--tadbir-surface)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>جستجوی یکپارچه</span>
          </button>

          {actions}
        </div>
      </div>

      {/* Authorized Cross-Domain Search Panel */}
      {searchOpen && (
        <div className="rounded-[14px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-[var(--tadbir-surface)] p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>
                جستجوی یکپارچه در یادداشت‌ها، دارایی‌های دیجیتال و محتوا با رعایت حریم خصوصی کاربر جاری (
                <strong>{ko.actorName}</strong>)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <OceanInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در عنوان، کد، برچسب یا متن مجاز یادداشت، دارایی دیجیتال و محتوا..."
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
                    className="w-full text-right flex items-center justify-between gap-3 px-3 py-2 rounded-[10px] hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {h.title}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        {h.entityDomain === 'note'
                          ? 'یادداشت'
                          : h.entityDomain === 'dam_asset'
                            ? 'دارایی دیجیتال'
                            : 'محتوا'}{' '}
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
    </div>
  );
};
