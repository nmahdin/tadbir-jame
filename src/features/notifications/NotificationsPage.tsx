import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Boxes,
  CheckCheck,
  CheckCircle2,
  CreditCard,
  Eye,
  FileCheck2,
  Search,
  Store,
  X,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { EmptyState } from '../../components/ui/StateViews';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { computeProductStockSummary } from '../../domain/invoice';
import { CURRENT_JALALI_TODAY, diffJalaliDays } from '../../domain/jalali';
import { useAdminStore } from '../../services/store';
import { RecordPaymentModal } from '../invoices/InvoiceModals';

type NotificationCategory = 'all' | 'b2b' | 'finance' | 'inventory' | 'proforma';
type NotificationSeverity = 'critical' | 'high' | 'medium';

interface OperationalNotification {
  id: string;
  category: Exclude<NotificationCategory, 'all'>;
  severity: NotificationSeverity;
  title: string;
  description: string;
  metric: string;
  dateLabel: string;
  route: string;
  actionType: 'approve_b2b' | 'pay_invoice' | 'convert_proforma' | 'open_reorder';
  sourceId: string;
}

const READ_STORAGE_KEY = 'woodsy_read_notifications_v1';

const SEVERITY_BADGE: Record<NotificationSeverity, { label: string; className: string }> = {
  critical: {
    label: 'فوری',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
  high: {
    label: 'مهم',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  medium: {
    label: 'اطلاع‌رسانی',
    className:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  },
};

export function NotificationsPage() {
  const navigate = useNavigate();
  const {
    b2bPreOrders,
    invoices,
    products,
    stocks,
    financialAccounts,
    approveB2BPreOrderToInvoice,
    recordInvoicePayment,
    convertProformaToInvoice,
    pushToast,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<NotificationCategory>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | NotificationSeverity>('all');
  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [query, setQuery] = useState('');
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(READ_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const persistReadIds = (next: string[]) => {
    setReadIds(next);
    try {
      window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const notifications = useMemo<OperationalNotification[]>(() => {
    const items: OperationalNotification[] = [];

    for (const order of b2bPreOrders) {
      if (order.status !== 'pending_approval') continue;
      items.push({
        id: `notif-b2b-${order.id}`,
        category: 'b2b',
        severity: 'critical',
        title: `پیش‌سفارش جدید همکار: ${order.partnerName}`,
        description: `شماره سفارش ${order.orderCode} شامل ${formatPersianNumber(order.items.length)} ردیف کالا در انتظار تأیید و صدور فاکتور است.`,
        metric: formatToman(order.totalAmount),
        dateLabel: order.submittedDateJalali,
        route: '/sales/b2b-portal',
        actionType: 'approve_b2b',
        sourceId: order.id,
      });
    }

    for (const inv of invoices) {
      if (inv.status === 'issued' && inv.remainingAmount > 0) {
        const diff = diffJalaliDays(CURRENT_JALALI_TODAY, inv.dueDateJalali);
        const isOverdue = diff < 0;
        items.push({
          id: `notif-fin-${inv.id}`,
          category: 'finance',
          severity: isOverdue ? 'critical' : diff <= 5 ? 'high' : 'medium',
          title: `${isOverdue ? 'سررسید گذشته' : 'مانده باز فاکتور'}: ${inv.partyName}`,
          description: `فاکتور ${inv.invoiceNumber} — سررسید ${inv.dueDateJalali}${isOverdue ? ` (${formatPersianNumber(Math.abs(diff))} روز تأخیر)` : ''}`,
          metric: `مانده ${formatToman(inv.remainingAmount)}`,
          dateLabel: inv.dueDateJalali,
          route: `/sales/invoices/${inv.id}`,
          actionType: 'pay_invoice',
          sourceId: inv.id,
        });
      } else if (inv.status === 'proforma') {
        const daysLeft = inv.proformaValidUntilJalali
          ? diffJalaliDays(CURRENT_JALALI_TODAY, inv.proformaValidUntilJalali)
          : 5;
        items.push({
          id: `notif-prf-${inv.id}`,
          category: 'proforma',
          severity: daysLeft <= 2 ? 'high' : 'medium',
          title: `پیش‌فاکتور رسمی در انتظار تأیید: ${inv.partyName}`,
          description: `سند ${inv.invoiceNumber} — ${daysLeft <= 0 ? 'اعتبار منقضی شده' : `${formatPersianNumber(daysLeft)} روز تا پایان اعتبار`}`,
          metric: formatToman(inv.netTotal),
          dateLabel: inv.proformaValidUntilJalali ?? inv.issueDateJalali,
          route: `/sales/invoices/${inv.id}`,
          actionType: 'convert_proforma',
          sourceId: inv.id,
        });
      }
    }

    for (const p of products) {
      const stock = computeProductStockSummary(stocks, p.id);
      if (stock.availableQty <= p.lowStockThreshold) {
        items.push({
          id: `notif-inv-${p.id}`,
          category: 'inventory',
          severity: stock.availableQty <= Math.max(2, Math.floor(p.lowStockThreshold / 2)) ? 'critical' : 'high',
          title: `کمبود موجودی کالا: ${p.name}`,
          description: `کد ${p.sku} — موجودی قابل فروش به ${formatPersianNumber(stock.availableQty)} عدد رسیده (آستانه هشدار ${formatPersianNumber(p.lowStockThreshold)} عدد).`,
          metric: `${formatPersianNumber(stock.availableQty)} عدد`,
          dateLabel: CURRENT_JALALI_TODAY,
          route: `/products/${p.id}`,
          actionType: 'open_reorder',
          sourceId: p.id,
        });
      }
    }

    const severityRank: Record<NotificationSeverity, number> = {
      critical: 0,
      high: 1,
      medium: 2,
    };
    return items.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
  }, [b2bPreOrders, invoices, products, stocks]);

  const counts = useMemo(
    () => ({
      all: notifications.length,
      b2b: notifications.filter((n) => n.category === 'b2b').length,
      finance: notifications.filter((n) => n.category === 'finance').length,
      proforma: notifications.filter((n) => n.category === 'proforma').length,
      inventory: notifications.filter((n) => n.category === 'inventory').length,
      unread: notifications.filter((n) => !readIds.includes(n.id)).length,
    }),
    [notifications, readIds]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notifications.filter((item) => {
      if (activeTab !== 'all' && item.category !== activeTab) return false;
      if (severityFilter !== 'all' && item.severity !== severityFilter) return false;
      const isRead = readIds.includes(item.id);
      if (readFilter === 'unread' && isRead) return false;
      if (readFilter === 'read' && !isRead) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.metric.toLowerCase().includes(q)
      );
    });
  }, [notifications, activeTab, severityFilter, readFilter, query, readIds]);

  const payInvoice = useMemo(
    () => (payInvoiceId ? invoices.find((i) => i.id === payInvoiceId) ?? null : null),
    [payInvoiceId, invoices]
  );

  const toggleRead = (id: string) => {
    if (readIds.includes(id)) {
      persistReadIds(readIds.filter((x) => x !== id));
    } else {
      persistReadIds([...readIds, id]);
    }
  };

  const markAllRead = () => {
    persistReadIds(Array.from(new Set([...readIds, ...notifications.map((n) => n.id)])));
    pushToast({
      tone: 'success',
      title: 'همه اعلان‌ها خوانده شدند',
    });
  };

  const handleAction = (item: OperationalNotification) => {
    if (!readIds.includes(item.id)) {
      persistReadIds([...readIds, item.id]);
    }
    if (item.actionType === 'approve_b2b') {
      const res = approveB2BPreOrderToInvoice(item.sourceId);
      if (res.ok && res.invoice) {
        pushToast({
          tone: 'success',
          title: 'سفارش B2B تأیید شد',
          description: `فاکتور ${res.invoice.invoiceNumber} صادر گردید.`,
        });
        navigate(`/sales/invoices/${res.invoice.id}`);
      }
      return;
    }
    if (item.actionType === 'pay_invoice') {
      setPayInvoiceId(item.sourceId);
      return;
    }
    if (item.actionType === 'convert_proforma') {
      const res = convertProformaToInvoice(item.sourceId, true);
      if (!res.ok) {
        pushToast({
          tone: 'error',
          title: 'خطا در تبدیل پیش‌فاکتور',
          description: res.error,
        });
      }
      return;
    }
    navigate('/inventory/reorder');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="مرکز اعلان‌ها و هشدارهای عملیاتی"
        subtitle="فهرست یکپارچه سفارش‌های معلق همکاران B2B، سررسیدهای مالی، پیش‌فاکتورها و هشدارهای موجودی انبار با امکان اقدام مستقیم."
        eyebrow="اعلان‌ها و پیگیری فوری"
        icon={<Bell className="w-5 h-5" />}
        meta={
          <span>
            {formatPersianNumber(counts.unread)} خوانده‌نشده از {formatPersianNumber(counts.all)} اعلان فعال
          </span>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<CheckCheck className="w-4 h-4" />}
            disabled={counts.unread === 0}
            onClick={markAllRead}
          >
            خواندن همه اعلان‌ها
          </Button>
        }
        tabs={
          <AnimatedTabs
            variant="underline"
            layoutId="notifications-page-tabs"
            ariaLabel="دسته‌بندی اعلان‌ها"
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as NotificationCategory)}
            tabs={[
              { id: 'all', label: 'همه اعلان‌ها', count: counts.all },
              { id: 'b2b', label: 'سفارش‌های B2B', count: counts.b2b, icon: <Store className="w-3.5 h-3.5" /> },
              { id: 'finance', label: 'مالی و سررسید', count: counts.finance, icon: <CreditCard className="w-3.5 h-3.5" /> },
              { id: 'proforma', label: 'پیش‌فاکتورها', count: counts.proforma, icon: <FileCheck2 className="w-3.5 h-3.5" /> },
              { id: 'inventory', label: 'انبار و موجودی', count: counts.inventory, icon: <Boxes className="w-3.5 h-3.5" /> },
            ]}
          />
        }
      />

      {/* Filters Toolbar */}
      <section className="woodsy-card overflow-hidden">
        <div className="p-4 border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center gap-2.5 bg-[#FCFDFE] dark:bg-[var(--tadbir-glass-surface)]">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در عنوان اعلان، نام مشتری، شماره سند یا محصول..."
              className="w-full h-9 bg-white dark:bg-[#0E1626] border border-[var(--tadbir-control-border)] focus:border-[#2563EB] dark:focus:border-blue-500 rounded-xl pr-9 pl-8 text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="پاک کردن جستجو"
                onClick={() => setQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="w-36">
            <CustomSelect
              size="sm"
              value={severityFilter}
              onChange={(v) => setSeverityFilter(v as typeof severityFilter)}
              ariaLabel="فیلتر اولویت اعلان"
              options={[
                { value: 'all', label: 'همه اولویت‌ها' },
                { value: 'critical', label: 'فقط فوری' },
                { value: 'high', label: 'فقط مهم' },
                { value: 'medium', label: 'اطلاع‌رسانی' },
              ]}
            />
          </div>

          <div className="w-36">
            <CustomSelect
              size="sm"
              value={readFilter}
              onChange={(v) => setReadFilter(v as typeof readFilter)}
              ariaLabel="فیلتر وضعیت خوانده‌شدن"
              options={[
                { value: 'all', label: 'همه وضعیت‌ها' },
                { value: 'unread', label: 'خوانده‌نشده‌ها' },
                { value: 'read', label: 'خوانده‌شده‌ها' },
              ]}
            />
          </div>
        </div>

        {/* Notifications List */}
        {filtered.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="w-5 h-5" />}
            title="اعلانی با این فیلتر یافت نشد"
            description="تمامی موارد این بخش رسیدگی شده‌اند یا فیلترهای جستجو را تغییر دهید."
          />
        ) : (
          <div className="divide-y divide-[#EEF2F7] dark:divide-slate-800/80">
            {filtered.map((item) => {
              const isRead = readIds.includes(item.id);
              const badge = SEVERITY_BADGE[item.severity];
              const categoryIcon =
                item.category === 'b2b' ? (
                  <Store className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                ) : item.category === 'finance' ? (
                  <CreditCard className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                ) : item.category === 'proforma' ? (
                  <FileCheck2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                );

              const actionLabel =
                item.actionType === 'approve_b2b'
                  ? 'تأیید و صدور فاکتور'
                  : item.actionType === 'pay_invoice'
                    ? 'ثبت پرداخت'
                    : item.actionType === 'convert_proforma'
                      ? 'تبدیل به فاکتور'
                      : 'بررسی نقطه سفارش';

              return (
                <div
                  key={item.id}
                  className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    isRead
                      ? 'bg-transparent opacity-75 hover:opacity-100 hover:bg-[var(--tadbir-surface-hover)]'
                      : 'bg-[#F8FBFF] dark:bg-blue-500/[0.06] hover:bg-[#F1F6FE] dark:hover:bg-blue-500/[0.1]'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="relative w-10 h-10 rounded-2xl bg-[var(--tadbir-glass-surface)] border border-[#E2E8F0] dark:border-slate-700/80 flex items-center justify-center shrink-0 mt-0.5">
                      {categoryIcon}
                      {!isRead && (
                        <span
                          aria-label="خوانده‌نشده"
                          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-white dark:ring-[#151F33]"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10.5px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200 bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 px-2 py-0.5 rounded-md tabular-nums">
                          {item.metric}
                        </span>
                        <span className="text-[11.5px] text-[#64748B] dark:text-slate-400 tabular-nums">
                          {item.dateLabel}
                        </span>
                      </div>

                      <p className="text-[13.5px] font-semibold text-[#0F172A] dark:text-slate-100">
                        {item.title}
                      </p>
                      <p className="text-[12.5px] text-[#55627A] dark:text-slate-400 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleRead(item.id)}
                      className="h-8 px-2.5 rounded-xl text-[11.5px] font-medium text-[#64748B] dark:text-slate-400 hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] dark:hover:bg-blue-500/20 dark:hover:text-blue-200 transition-colors cursor-pointer"
                    >
                      {isRead ? 'علامت خوانده‌نشده' : 'خوانده شد'}
                    </button>
                    <Link to={item.route}>
                      <Button variant="secondary" size="sm" icon={<Eye className="w-3.5 h-3.5" />}>
                        جزئیات
                      </Button>
                    </Link>
                    <Button variant="subtle" size="sm" onClick={() => handleAction(item)}>
                      {actionLabel}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <RecordPaymentModal
        open={Boolean(payInvoice)}
        onClose={() => setPayInvoiceId(null)}
        invoice={payInvoice}
        accountOptions={financialAccounts.map((a) => a.name)}
        onSubmitPayment={recordInvoicePayment}
      />
    </div>
  );
}
