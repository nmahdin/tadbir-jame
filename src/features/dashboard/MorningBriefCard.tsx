import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Boxes,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  RefreshCw,
  Sparkles,
  Store,
  Sun,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { formatPersianNumber } from '../../domain/formatters';
import { CURRENT_JALALI_TODAY } from '../../domain/jalali';
import {
  buildMorningBriefPayload,
  normalizeMorningBriefResponse,
  type MorningBriefCategory,
  type MorningBriefItem,
  type MorningBriefPriority,
  type MorningBriefResponse,
} from '../../domain/morningBrief';
import { useAdminStore } from '../../services/store';

interface MorningBriefCardProps {
  onQuickPayInvoice?: (invoiceId: string) => void;
}

const PRIORITY_BADGE_STYLES: Record<
  MorningBriefPriority,
  { label: string; className: string }
> = {
  critical: {
    label: 'فوری',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
  high: {
    label: 'اولویت بالا',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  medium: {
    label: 'پیگیری امروز',
    className:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  },
};

const CATEGORY_META: Record<
  MorningBriefCategory,
  { label: string; icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  b2b: {
    label: 'سفارش B2B',
    icon: Store,
    tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
  },
  stock: {
    label: 'انبار و موجودی',
    icon: Boxes,
    tone: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300',
  },
  payment: {
    label: 'مطالبات و پرداخت',
    icon: CreditCard,
    tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
  },
};

export function MorningBriefCard({ onQuickPayInvoice }: MorningBriefCardProps) {
  const navigate = useNavigate();
  const {
    b2bPreOrders,
    products,
    stocks,
    invoices,
    approveB2BPreOrderToInvoice,
    pushToast,
  } = useAdminStore();

  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [brief, setBrief] = useState<MorningBriefResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const hasAutoFetchedRef = useRef(false);

  const payload = useMemo(
    () =>
      buildMorningBriefPayload({
        todayJalali: CURRENT_JALALI_TODAY,
        b2bPreOrders,
        products,
        stocks,
        invoices,
      }),
    [b2bPreOrders, products, stocks, invoices]
  );

  const fetchMorningBrief = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai/morning-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          todayJalali: payload.todayJalali,
          pendingB2BOrders: payload.pendingB2BOrders,
          urgentStockIssues: payload.urgentStockIssues,
          overduePayments: payload.overduePayments,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setBrief(null);
        setErrorMessage(
          (data && typeof data.error === 'string' && data.error) ||
            'دریافت تحلیل هوشمند صبحگاهی با خطا مواجه شد.'
        );
        return;
      }
      const normalized = normalizeMorningBriefResponse(data);
      if (!normalized) {
        setBrief(null);
        setErrorMessage('ساختار پاسخ سرویس هوش مصنوعی معتبر نبود. لطفاً دوباره تلاش کنید.');
        return;
      }
      setBrief(normalized);
    } catch {
      setBrief(null);
      setErrorMessage('امکان برقراری ارتباط با سرور تحلیل هوشمند وجود ندارد.');
    } finally {
      setLoading(false);
    }
  }, [payload]);

  useEffect(() => {
    if (hasAutoFetchedRef.current) return;
    hasAutoFetchedRef.current = true;
    void fetchMorningBrief();
  }, [fetchMorningBrief]);

  const handleItemAction = (item: MorningBriefItem) => {
    if (item.category === 'b2b') {
      const pendingOrder = b2bPreOrders.find(
        (o) => o.id === item.sourceId && o.status === 'pending_approval'
      );
      if (pendingOrder) {
        const res = approveB2BPreOrderToInvoice(pendingOrder.id);
        if (res.ok && res.invoice) {
          pushToast({
            tone: 'success',
            title: 'سفارش B2B تأیید و به فاکتور تبدیل شد',
            description: `سند ${res.invoice.invoiceNumber} برای ${pendingOrder.partnerName} صادر شد.`,
          });
          navigate(`/sales/invoices/${res.invoice.id}`);
          return;
        }
      }
    }
    if (item.category === 'payment' && onQuickPayInvoice) {
      const inv = invoices.find((i) => i.id === item.sourceId && i.remainingAmount > 0);
      if (inv) {
        onQuickPayInvoice(inv.id);
        return;
      }
    }
    navigate(item.route);
  };

  return (
    <section
      aria-label="خلاصه صبحگاهی هوشمند"
      className="woodsy-card relative overflow-hidden"
    >
      {/* Subtle morning ambient wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-l from-[#2563EB]/[0.06] via-[#6366F1]/[0.03] to-amber-400/[0.04] dark:from-blue-500/[0.12] dark:via-indigo-500/[0.06] dark:to-amber-500/[0.05]"
      />

      <div className="relative">
        {/* Card Header */}
        <div className="px-5 py-4 border-b border-[#E6ECF8] dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#2563EB] via-[#4F46E5] to-[#7C3AED] text-white flex items-center justify-center shrink-0">
              <Sun className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15.5px] font-bold text-[#0F172A] dark:text-slate-100">
                  خلاصه صبحگاهی هوشمند
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-300 text-[11px] font-semibold">
                  <Sparkles className="w-3 h-3" />
                  <span>تحلیل هوشمند</span>
                </span>
                <span className="text-[11.5px] text-[#64748B] dark:text-slate-400 tabular-nums">
                  {CURRENT_JALALI_TODAY}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#55627A] dark:text-slate-400 mt-0.5 tabular-nums">
                <span>
                  <strong className="text-sky-700 dark:text-sky-300">
                    {formatPersianNumber(payload.counts.b2b)}
                  </strong>{' '}
                  سفارش B2B معلق
                </span>
                <span aria-hidden="true" className="text-[#CBD5E1] dark:text-slate-700">·</span>
                <span>
                  <strong className="text-teal-700 dark:text-teal-300">
                    {formatPersianNumber(payload.counts.stock)}
                  </strong>{' '}
                  هشدار فوری انبار
                </span>
                <span aria-hidden="true" className="text-[#CBD5E1] dark:text-slate-700">·</span>
                <span>
                  <strong className="text-amber-700 dark:text-amber-300">
                    {formatPersianNumber(payload.counts.payment)}
                  </strong>{' '}
                  مطالبه باز و سررسید
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link to="/notifications">
              <Button variant="ghost" size="sm" icon={<ArrowLeft className="w-3.5 h-3.5" />}>
                صفحه اعلان‌ها
              </Button>
            </Link>
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => void fetchMorningBrief()}
            >
              بروزرسانی تحلیل
            </Button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'باز کردن خلاصه صبحگاهی' : 'جمع کردن خلاصه صبحگاهی'}
              aria-expanded={!collapsed}
              className="w-8 h-8 rounded-xl text-[#64748B] dark:text-slate-400 hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] dark:hover:bg-blue-500/20 dark:hover:text-blue-200 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${collapsed ? '' : 'rotate-180'}`}
              />
            </button>
          </div>
        </div>

        {/* Card Body */}
        {!collapsed && (
          <div className="p-5 space-y-4">
            {loading ? (
              <div className="space-y-3" aria-busy="true">
                <div className="space-y-2">
                  <div className="h-4 w-56 rounded-lg woodsy-skeleton" />
                  <div className="h-3.5 w-full max-w-2xl rounded-lg woodsy-skeleton" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-20 rounded-2xl border border-[var(--tadbir-border-subtle)] p-3.5 flex items-center gap-3"
                    >
                      <div className="w-9 h-9 rounded-xl woodsy-skeleton shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 w-3/4 rounded-md woodsy-skeleton" />
                        <div className="h-3 w-1/2 rounded-md woodsy-skeleton" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : errorMessage ? (
              <div
                role="alert"
                className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/75 dark:bg-amber-500/10 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4.5 h-4.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">
                      تحلیل هوشمند صبحگاهی در دسترس نیست
                    </p>
                    <p className="text-[12px] text-[#55627A] dark:text-slate-300 mt-0.5">
                      {errorMessage}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<RefreshCw className="w-3.5 h-3.5" />}
                    onClick={() => void fetchMorningBrief()}
                  >
                    تلاش مجدد
                  </Button>
                </div>
              </div>
            ) : brief ? (
              <>
                <div className="space-y-1">
                  <p className="text-[14.5px] font-bold text-[#0F172A] dark:text-slate-100">
                    {brief.headline}
                  </p>
                  <p className="text-[12.5px] text-[#475569] dark:text-slate-300 leading-relaxed max-w-4xl">
                    {brief.executiveSummary}
                  </p>
                </div>

                {brief.items.length === 0 ? (
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-500/10 px-4 py-4 flex items-center gap-2.5 text-[13px] text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
                    <span>تمام سفارش‌های B2B، موجودی انبار و سررسیدهای امروز در وضعیت پایدار هستند.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {brief.items.map((item, idx) => {
                      const prio = PRIORITY_BADGE_STYLES[item.priority];
                      const cat = CATEGORY_META[item.category];
                      const CatIcon = cat.icon;

                      return (
                        <div
                          key={`${item.sourceId}-${idx}`}
                          className="rounded-2xl border border-[var(--tadbir-border-subtle)] bg-white/90 dark:bg-[var(--tadbir-glass-surface)] hover:border-[#93C5FD] dark:hover:border-blue-500/40 p-3.5 flex items-start justify-between gap-3 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${cat.tone}`}
                            >
                              <CatIcon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10.5px] font-semibold ${prio.className}`}
                                >
                                  {item.priority === 'critical' && (
                                    <AlertTriangle className="w-3 h-3" />
                                  )}
                                  {prio.label}
                                </span>
                                <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                                  {cat.label}
                                </span>
                                {item.metricBadge && (
                                  <span className="text-[11px] font-semibold text-[#0F172A] dark:text-slate-200 bg-[#F1F5F9] dark:bg-slate-800 px-2 py-0.5 rounded-md tabular-nums">
                                    {item.metricBadge}
                                  </span>
                                )}
                              </div>
                              <p className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 leading-snug">
                                {item.title}
                              </p>
                              {item.reason && (
                                <p className="text-[12px] text-[#55627A] dark:text-slate-400 leading-relaxed">
                                  {item.reason}
                                </p>
                              )}
                            </div>
                          </div>

                          <Button
                            variant="subtle"
                            size="sm"
                            className="shrink-0 self-center"
                            onClick={() => handleItemAction(item)}
                          >
                            {item.actionLabel}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
