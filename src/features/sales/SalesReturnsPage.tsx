import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  PackageCheck,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { useAdminStore } from '../../services/store';
import { SalesReturnModal } from './SalesReturnModal';

export function SalesReturnsPage({ embeddedInHub = false }: { embeddedInHub?: boolean }) {
  const { salesReturns } = useAdminStore();
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return salesReturns;
    return salesReturns.filter(
      (r) =>
        r.returnNumber.toLowerCase().includes(q) ||
        r.invoiceNumber.toLowerCase().includes(q) ||
        r.partyName.toLowerCase().includes(q) ||
        r.items.some((i) => i.productName.toLowerCase().includes(q))
    );
  }, [salesReturns, query]);

  const totals = useMemo(
    () =>
      salesReturns.reduce(
        (acc, r) => ({
          credit: acc.credit + r.totalCreditToman,
          healthy: acc.healthy + r.healthyUnitsCount,
          damaged: acc.damaged + r.damagedUnitsCount,
        }),
        { credit: 0, healthy: 0, damaged: 0 }
      ),
    [salesReturns]
  );

  return (
    <div className="space-y-6">
      {!embeddedInHub && (
        <PageHeader
          title="برگشت از فروش و مدیریت مرجوعی‌ها"
          subtitle="ثبت رسمی مرجوعی اقلام فاکتورها با تفکیک کالای سالم (بازگشت به انبار فروش) و آسیب‌دیده (انتقال خودکار به قرنطینه و کیفیت) و کسر دقیق از بدهی مشتری."
          icon={<RotateCcw className="w-5 h-5" />}
          eyebrow="فروش و کنترل کیفیت مرجوعی"
          meta={<span>{formatPersianNumber(salesReturns.length)} سند برگشت از فروش</span>}
          actions={
            <div className="flex items-center gap-2">
              <Link to="/inventory/quality">
                <Button variant="secondary" icon={<ShieldAlert className="w-4 h-4" />}>
                  بخش قرنطینه و کیفیت
                </Button>
              </Link>
              <Button
                variant="primary"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setModalOpen(true)}
              >
                ثبت برگشت از فروش
              </Button>
            </div>
          }
        />
      )}

      {/* 4-Column Summary Strip */}
      <section className="woodsy-card overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">تعداد اسناد برگشت از فروش</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
            {formatPersianNumber(salesReturns.length)} سند
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">متصل به کاردکس انبار و قرنطینه</p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">مجموع کسرشده از بدهی مشتریان</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1.5">
            {formatToman(totals.credit)}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">تعدیل خودکار مانده حساب طرف‌ها</p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">اقلام سالم (بازگشت به انبار)</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1.5">
            {formatPersianNumber(totals.healthy)} عدد
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">مجدداً قابل فروش در انبارها</p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">اقلام آسیب‌دیده (در قرنطینه)</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-error-fg)] tabular-nums mt-1.5">
            {formatPersianNumber(totals.damaged)} عدد
          </p>
          <Link
            to="/inventory/quality"
            className="text-[12px] text-[var(--tadbir-primary-text)] hover:underline inline-flex items-center gap-1 mt-1"
          >
            <span>بررسی در قرنطینه کیفیت</span>
            <ArrowLeft className="w-3 h-3" />
          </Link>
        </div>
      </section>

      {/* Search Bar & Embedded Actions */}
      <div className="woodsy-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-[var(--tadbir-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو با شماره سند برگشت، شماره فاکتور، نام خریدار یا کالا..."
            className="w-full h-9 pr-9 pl-3 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-control-border)] text-[13px] text-[var(--tadbir-text-primary)] focus:bg-[var(--tadbir-control-bg)] dark:focus:bg-[#142036] focus:border-[var(--tadbir-primary)] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
            {formatPersianNumber(filtered.length)} سند
          </span>
          {embeddedInHub && (
            <>
              <Link to="/inventory/quality">
                <Button variant="secondary" size="sm" icon={<ShieldAlert className="w-3.5 h-3.5" />}>
                  قرنطینه کیفیت
                </Button>
              </Link>
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setModalOpen(true)}
              >
                ثبت برگشت از فروش
              </Button>
            </>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="woodsy-card">
          <EmptyState
            icon={<RotateCcw className="w-6 h-6" />}
            title="سند برگشت از فروشی یافت نشد"
            description="برای ثبت مرجوعی جدید از دکمه «ثبت برگشت از فروش» استفاده کنید."
            action={
              <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
                ثبت اولین برگشت از فروش
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((ret) => (
            <article key={ret.id} className="woodsy-card overflow-hidden">
              <div className="px-5 py-4 bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-[13.5px]">
                    <span className="font-mono font-bold text-[var(--tadbir-primary-text)]" dir="ltr">
                      {ret.returnNumber}
                    </span>
                    <span className="text-[var(--tadbir-text-disabled)]">·</span>
                    <Link
                      to={`/sales/invoices/${ret.invoiceId}`}
                      className="font-mono text-[12.5px] text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-primary-text)] hover:underline"
                      dir="ltr"
                    >
                      فاکتور {ret.invoiceNumber}
                    </Link>
                    <span className="text-[var(--tadbir-text-disabled)]">·</span>
                    <Link
                      to={`/parties/${ret.partyId}`}
                      className="font-semibold text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)]"
                    >
                      {ret.partyName}
                    </Link>
                  </div>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
                    تاریخ ثبت: {ret.returnDateJalali} · انبار: {ret.warehouseName} · ثبت‌کننده:{' '}
                    {ret.createdBy}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-left tabular-nums">
                    <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">مبلغ کسر از بدهی</p>
                    <p className="text-[15px] font-bold text-[var(--tadbir-success-fg)]">
                      − {formatToman(ret.totalCreditToman)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-[var(--tadbir-border-subtle)]">
                {ret.items.map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductThumb src={item.imageUrl} alt={item.productName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)] truncate">
                          {item.productName}
                        </p>
                        <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                          علت: {item.reason}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-[12.5px] shrink-0">
                      <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                        {formatPersianNumber(item.quantity)} عدد
                      </span>

                      {item.condition === 'healthy' ? (
                        <span className="inline-flex items-center gap-1.5 text-[var(--tadbir-success-fg)] font-medium">
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>سالم · بازگشت به انبار فروش</span>
                        </span>
                      ) : (
                        <Link
                          to="/inventory/quality"
                          className="inline-flex items-center gap-1.5 text-[var(--tadbir-error-fg)] font-medium hover:underline"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>
                            آسیب‌دیده · انتقال به قرنطینه
                            {item.quarantineRecordCode ? ` (${item.quarantineRecordCode})` : ''}
                          </span>
                        </Link>
                      )}

                      <span className="tabular-nums font-semibold text-[var(--tadbir-text-primary)] min-w-[110px] text-left">
                        {formatToman(item.lineCreditTotal)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {ret.note && (
                <div className="px-5 py-2.5 bg-[var(--tadbir-glass-subtle)] border-t border-[var(--tadbir-border-subtle)] flex items-center justify-between text-[12px] text-[var(--tadbir-text-secondary)]">
                  <span>یادداشت: {ret.note}</span>
                  <StatusText
                    tone={ret.damagedUnitsCount > 0 ? 'warning' : 'success'}
                    label={
                      ret.damagedUnitsCount > 0
                        ? `${formatPersianNumber(ret.healthyUnitsCount)} سالم · ${formatPersianNumber(ret.damagedUnitsCount)} قرنطینه`
                        : `${formatPersianNumber(ret.healthyUnitsCount)} سالم بازگشتی`
                    }
                  />
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <SalesReturnModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
