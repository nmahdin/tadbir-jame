import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Eye,
  FileCheck2,
  Filter,
  KeyRound,
  Link2,
  Minus,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  Store,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Modal } from '../../components/ui/Modal';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { useAdminStore } from '../../services/store';
import {
  buildPartnerOrderSheetCatalog,
  checkPreOrderStockAvailability,
  validateB2BPreOrderSubmission,
} from '../../domain/b2bPortalEngine';
import { addJalaliDays, CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import type { B2BPreOrder, B2BPreOrderStatus } from '../../domain/types';

type PortalTab = 'inbox' | 'links' | 'sheet';

const STATUS_META: Record<B2BPreOrderStatus, { label: string; tone: 'warning' | 'success' | 'danger' }> = {
  pending_approval: { label: 'در انتظار تأیید و صدور فاکتور', tone: 'warning' },
  approved_invoiced: { label: 'تأیید و تبدیل‌شده به فاکتور', tone: 'success' },
  rejected: { label: 'رد / نیازمند اصلاح', tone: 'danger' },
};

export function B2BOrderPortalPage() {
  const {
    products,
    stocks,
    parties,
    priceLists,
    warehouses,
    b2bPortalLinks,
    b2bPreOrders,
    createB2BPortalLink,
    toggleB2BPortalLink,
    regenerateB2BPortalToken,
    submitB2BPreOrder,
    approveB2BPreOrderToInvoice,
    rejectB2BPreOrder,
    pushToast,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<PortalTab>('inbox');

  // Inbox collapsible filters (hidden by default per design rule)
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | B2BPreOrderStatus>('all');
  const [partnerFilter, setPartnerFilter] = useState<string>('all');

  // Inspect / Reject Modals
  const [inspectOrderId, setInspectOrderId] = useState<string | null>(null);
  const [rejectOrderId, setRejectOrderId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Create New Portal Link Modal
  const [createLinkOpen, setCreateLinkOpen] = useState(false);
  const [newPartnerId, setNewPartnerId] = useState<string>(() => {
    const firstPartner = parties.find((p) => p.type === 'partner_store');
    return firstPartner?.id ?? '';
  });
  const [newPriceListId, setNewPriceListId] = useState<string>('pl-wholesale-gold');
  const [newWarehouseId, setNewWarehouseId] = useState<string>(warehouses[0]?.id ?? 'wh-central');
  const [newMinOrder, setNewMinOrder] = useState<string>('5000000');
  const [newExpiresAt, setNewExpiresAt] = useState<string>('۱۴۰۴/۱۲/۲۹');
  const [newLinkNote, setNewLinkNote] = useState<string>('');
  const [createLinkError, setCreateLinkError] = useState<string | null>(null);

  // Live Order Sheet Simulator State
  const [selectedLinkId, setSelectedLinkId] = useState<string>(b2bPortalLinks[0]?.id ?? '');
  const [sheetSearch, setSheetSearch] = useState('');
  const [sheetQuantities, setSheetQuantities] = useState<Record<string, number>>({});
  const [sheetDeliveryDate, setSheetDeliveryDate] = useState<string>(() =>
    addJalaliDays(CURRENT_JALALI_TODAY, 3)
  );
  const [sheetNote, setSheetNote] = useState<string>('');
  const [sheetError, setSheetError] = useState<string | null>(null);

  const partnerParties = useMemo(
    () => parties.filter((p) => p.type === 'partner_store'),
    [parties]
  );

  const pendingCount = useMemo(
    () => b2bPreOrders.filter((o) => o.status === 'pending_approval').length,
    [b2bPreOrders]
  );

  const activeLinksCount = useMemo(
    () => b2bPortalLinks.filter((l) => l.active).length,
    [b2bPortalLinks]
  );

  const pendingTotalAmount = useMemo(
    () =>
      b2bPreOrders
        .filter((o) => o.status === 'pending_approval')
        .reduce((s, o) => s + o.totalAmount, 0),
    [b2bPreOrders]
  );

  const convertedCount = useMemo(
    () => b2bPreOrders.filter((o) => o.status === 'approved_invoiced').length,
    [b2bPreOrders]
  );

  const filteredPreOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return b2bPreOrders.filter((ord) => {
      if (statusFilter !== 'all' && ord.status !== statusFilter) return false;
      if (partnerFilter !== 'all' && ord.partnerId !== partnerFilter) return false;
      if (q) {
        const hit =
          ord.orderCode.toLowerCase().includes(q) ||
          ord.partnerName.toLowerCase().includes(q) ||
          ord.priceListName.toLowerCase().includes(q) ||
          ord.items.some((it) => it.productName.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [b2bPreOrders, partnerFilter, searchQuery, statusFilter]);

  const activeFilterCount =
    (searchQuery.trim() ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (partnerFilter !== 'all' ? 1 : 0);

  const activeSimLink = useMemo(
    () => b2bPortalLinks.find((l) => l.id === selectedLinkId) ?? b2bPortalLinks[0] ?? null,
    [b2bPortalLinks, selectedLinkId]
  );

  const activeSimParty = useMemo(
    () => (activeSimLink ? parties.find((p) => p.id === activeSimLink.partnerId) ?? null : null),
    [activeSimLink, parties]
  );

  const orderSheetCatalog = useMemo(() => {
    if (!activeSimLink) return [];
    return buildPartnerOrderSheetCatalog(
      products,
      stocks,
      activeSimParty,
      priceLists,
      activeSimLink
    );
  }, [activeSimLink, activeSimParty, priceLists, products, stocks]);

  const filteredSheetRows = useMemo(() => {
    const q = sheetSearch.trim().toLowerCase();
    if (!q) return orderSheetCatalog;
    return orderSheetCatalog.filter(
      (r) => r.product.name.toLowerCase().includes(q) || r.product.sku.toLowerCase().includes(q)
    );
  }, [orderSheetCatalog, sheetSearch]);

  const sheetSummary = useMemo(() => {
    let totalQty = 0;
    let totalAmount = 0;
    let totalRetail = 0;
    let lineCount = 0;
    for (const row of orderSheetCatalog) {
      const qty = Math.max(0, Math.floor(sheetQuantities[row.product.id] ?? 0));
      if (qty > 0) {
        lineCount += 1;
        totalQty += qty;
        totalAmount += qty * row.unitPrice;
        totalRetail += qty * row.retailReferencePrice;
      }
    }
    return {
      lineCount,
      totalQty,
      totalAmount,
      totalSavings: Math.max(0, totalRetail - totalAmount),
    };
  }, [orderSheetCatalog, sheetQuantities]);

  const inspectOrder: B2BPreOrder | null = useMemo(
    () => (inspectOrderId ? b2bPreOrders.find((o) => o.id === inspectOrderId) ?? null : null),
    [b2bPreOrders, inspectOrderId]
  );

  const handleCopyLink = (token: string, partnerName: string) => {
    const fullUrl = `https://b2b.woodsytoys.ir/order/${token}`;
    try {
      void navigator.clipboard?.writeText(fullUrl);
    } catch {
      // clipboard unavailable in restricted iframe
    }
    pushToast({
      tone: 'success',
      title: 'لینک اختصاصی همکار کپی شد',
      description: `${partnerName} — ${fullUrl}`,
    });
  };

  const handleOpenSimulatorForLink = (linkId: string) => {
    setSelectedLinkId(linkId);
    setSheetQuantities({});
    setSheetError(null);
    setActiveTab('sheet');
  };

  const handleCreatePortalLink = () => {
    setCreateLinkError(null);
    const minAmount = Number(newMinOrder) || 0;
    const res = createB2BPortalLink({
      partnerId: newPartnerId,
      priceListId: newPriceListId,
      warehouseId: newWarehouseId,
      minOrderAmountToman: minAmount,
      expiresAtJalali: newExpiresAt,
      note: newLinkNote,
    });
    if (!res.ok) {
      setCreateLinkError(res.error ?? 'خطا در ایجاد لینک اختصاصی.');
      return;
    }
    setCreateLinkOpen(false);
    setNewLinkNote('');
    if (res.link) {
      setSelectedLinkId(res.link.id);
    }
  };

  const handleApprovePreOrder = (preOrderId: string) => {
    const res = approveB2BPreOrderToInvoice(preOrderId);
    if (!res.ok) {
      pushToast({
        tone: 'error',
        title: 'امکان صدور فاکتور وجود ندارد',
        description: res.error,
      });
    } else if (inspectOrderId === preOrderId) {
      setInspectOrderId(null);
    }
  };

  const handleConfirmReject = () => {
    if (!rejectOrderId) return;
    rejectB2BPreOrder(rejectOrderId, rejectReason);
    setRejectOrderId(null);
    setRejectReason('');
  };

  const updateSheetQty = (productId: string, nextQty: number, maxAvailable: number) => {
    setSheetError(null);
    const clamped = Math.max(0, Math.min(maxAvailable, Math.floor(nextQty)));
    setSheetQuantities((prev) => ({ ...prev, [productId]: clamped }));
  };

  const handleSubmitOrderSheet = () => {
    if (!activeSimLink) return;
    setSheetError(null);
    const validation = validateB2BPreOrderSubmission(
      activeSimLink,
      sheetQuantities,
      orderSheetCatalog
    );
    if (!validation.valid) {
      setSheetError(validation.error ?? 'اطلاعات پیش‌سفارش معتبر نیست.');
      return;
    }

    const res = submitB2BPreOrder({
      portalLinkId: activeSimLink.id,
      items: validation.lines,
      requestedDeliveryJalali: sheetDeliveryDate,
      partnerNote: sheetNote,
    });
    if (!res.ok) {
      setSheetError(res.error ?? 'خطا در ثبت پیش‌سفارش.');
      return;
    }

    setSheetQuantities({});
    setSheetNote('');
    setActiveTab('inbox');
  };

  const handlePartnerSelectionInCreate = (partnerId: string) => {
    setNewPartnerId(partnerId);
    const p = parties.find((x) => x.id === partnerId);
    if (p?.priceListId) {
      setNewPriceListId(p.priceListId);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="پورتال ثبت سفارش خودخدمت همکاران عمده (B2B Order Sheet)"
        subtitle="مدیریت لینک‌های اختصاصی فروشگاه‌های همکار با قیمت سطح اختصاصی (طلایی/نقره‌ای) و موجودی لحظه‌ای، بررسی پیش‌سفارش‌ها و تبدیل مستقیم به فاکتور فروش."
        meta={`${formatPersianNumber(pendingCount)} پیش‌سفارش در انتظار تأیید`}
        icon={<Store className="w-5 h-5" />}
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Eye className="w-4 h-4" />}
              onClick={() => setActiveTab('sheet')}
            >
              پیش‌نمایش برگه سفارش
            </Button>
            <Button
              variant="primary"
              icon={<Link2 className="w-4 h-4" />}
              onClick={() => {
                setCreateLinkError(null);
                setCreateLinkOpen(true);
              }}
            >
              ایجاد لینک اختصاصی همکار
            </Button>
          </>
        }
      />

      {/* 4-Column KPI Summary Strip */}
      <section
        aria-label="شاخص‌های پورتال سفارش همکاران"
        className="woodsy-card overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]"
      >
        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">پیش‌سفارش‌های در انتظار تأیید</p>
          <p className="text-[21px] font-bold text-[var(--tadbir-warning-fg)] tabular-nums mt-1.5">
            {formatPersianNumber(pendingCount)} سفارش
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
            ارزش صف تأیید: {formatToman(pendingTotalAmount)}
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">لینک‌های اختصاصی فعال همکاران</p>
          <p className="text-[21px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
            {formatPersianNumber(activeLinksCount)} از {formatPersianNumber(b2bPortalLinks.length)} لینک
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
            متصل به لیست قیمت طلایی، نقره‌ای و مهدکودک‌ها
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">تبدیل‌شده به فاکتور فروش رسمی</p>
          <p className="text-[21px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1.5">
            {formatPersianNumber(convertedCount)} فاکتور
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
            با کسر خودکار موجودی انبار و ثبت سند مشتری
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">همگام‌سازی موجودی لحظه‌ای</p>
          <p className="text-[21px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1.5">
            {formatPersianNumber(products.filter((p) => p.status === 'published').length)} کالا
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
            کنترل خودکار سقف موجودی قابل فروش هنگام ثبت
          </p>
        </div>
      </section>

      {/* Primary Section Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <AnimatedTabs
          layoutId="b2b-portal-main-tabs"
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as PortalTab)}
          tabs={[
            {
              id: 'inbox',
              label: 'پیش‌سفارش‌های همکاران (صف تأیید)',
              count: pendingCount > 0 ? pendingCount : undefined,
              icon: <ClipboardCheck className="w-4 h-4" />,
            },
            {
              id: 'links',
              label: 'مدیریت لینک‌های اختصاصی',
              count: b2bPortalLinks.length,
              icon: <Link2 className="w-4 h-4" />,
            },
            {
              id: 'sheet',
              label: 'پیش‌نمایش و ثبت در برگه سفارش همکار',
              icon: <ShoppingBag className="w-4 h-4" />,
            },
          ]}
        />
      </div>

      {/* ==================== TAB 1: PRE-ORDERS INBOX & 1-CLICK INVOICE CONVERSION ==================== */}
      {activeTab === 'inbox' && (
        <section className="woodsy-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECE7DE] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                صف بررسی و تأیید پیش‌سفارش‌های خودخدمت همکاران
              </h2>
              <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                با تأیید هر پیش‌سفارش، فاکتور فروش رسمی با قیمت سطح همکار صادر و موجودی انبار کسر می‌شود.
              </p>
            </div>
            <Button
              variant={filtersOpen || activeFilterCount > 0 ? 'subtle' : 'secondary'}
              size="sm"
              icon={<Filter className="w-3.5 h-3.5" />}
              onClick={() => setFiltersOpen((v) => !v)}
            >
              فیلترها{activeFilterCount > 0 ? ` (${formatPersianNumber(activeFilterCount)})` : ''}
            </Button>
          </div>

          {filtersOpen && (
            <div className="px-5 py-3.5 bg-[#FAF8F4] border-b border-[#ECE7DE] grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[12px] text-[var(--tadbir-text-secondary)] mb-1">جستجو</label>
                <div className="relative flex items-center">
                  <Search className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)] absolute right-3 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="کد سفارش، نام همکار یا کالا..."
                    className="w-full h-9 bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-control-border)] rounded-xl pr-8 pl-3 text-[13px] focus:border-[var(--tadbir-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] text-[var(--tadbir-text-secondary)] mb-1">وضعیت بررسی</label>
                <CustomSelect
                  size="sm"
                  ariaLabel="وضعیت بررسی"
                  value={statusFilter}
                  onChange={(v) => setStatusFilter(v as 'all' | B2BPreOrderStatus)}
                  options={[
                    { value: 'all', label: 'همه وضعیت‌ها' },
                    { value: 'pending_approval', label: 'در انتظار تأیید' },
                    { value: 'approved_invoiced', label: 'تبدیل‌شده به فاکتور' },
                    { value: 'rejected', label: 'رد / نیازمند اصلاح' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-[12px] text-[var(--tadbir-text-secondary)] mb-1">فروشگاه همکار</label>
                <CustomSelect
                  size="sm"
                  ariaLabel="فروشگاه همکار"
                  value={partnerFilter}
                  onChange={setPartnerFilter}
                  options={[
                    { value: 'all', label: 'همه همکاران' },
                    ...partnerParties.map((p) => ({ value: p.id, label: p.name })),
                  ]}
                />
              </div>

              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setPartnerFilter('all');
                  }}
                >
                  پاک‌سازی فیلترها
                </Button>
              </div>
            </div>
          )}

          {filteredPreOrders.length === 0 ? (
            <EmptyState
              title="پیش‌سفارشی با این فیلتر یافت نشد"
              description="می‌توانید فیلترها را بازنشانی کنید یا از تب «برگه سفارش همکار» یک پیش‌سفارش آزمایشی ثبت نمایید."
              action={
                <Button variant="secondary" size="sm" onClick={() => setActiveTab('sheet')}>
                  باز کردن برگه سفارش همکار
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-[#EFEBE3]">
              {filteredPreOrders.map((order) => {
                const stockCheck = checkPreOrderStockAvailability(order, stocks);
                const statusInfo = STATUS_META[order.status];
                const totalUnits = order.items.reduce((s, it) => s + it.quantity, 0);

                return (
                  <div
                    key={order.id}
                    className="p-5 hover:bg-[#FCFBF8] transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="font-mono text-[13.5px] font-semibold text-[var(--tadbir-primary-text)]">
                          {order.orderCode}
                        </span>
                        <span className="text-[#D2C7B8]">·</span>
                        <Link
                          to={`/parties/${order.partnerId}`}
                          className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)]"
                        >
                          {order.partnerName}
                        </Link>
                        <span className="text-[#D2C7B8]">·</span>
                        <span className="text-[12.5px] text-[#7A4D25] font-medium">
                          {order.priceListName}
                        </span>
                        <span className="text-[#D2C7B8]">·</span>
                        <StatusText tone={statusInfo.tone} label={statusInfo.label} />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[var(--tadbir-text-secondary)] tabular-nums">
                        <span>
                          {formatPersianNumber(order.items.length)} ردیف کالا ({formatPersianNumber(totalUnits)} عدد)
                        </span>
                        <span className="text-[#D2C7B8]">·</span>
                        <span>انبار: {order.warehouseName}</span>
                        <span className="text-[#D2C7B8]">·</span>
                        <span>ثبت: {order.submittedDateJalali}</span>
                        <span className="text-[#D2C7B8]">·</span>
                        <span>تحویل درخواستی: {order.requestedDeliveryJalali}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                        {order.status === 'pending_approval' && (
                          <span
                            className={
                              stockCheck.allSufficient
                                ? 'text-[var(--tadbir-success-fg)] font-medium inline-flex items-center gap-1'
                                : 'text-[var(--tadbir-error-fg)] font-medium inline-flex items-center gap-1'
                            }
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                            {stockCheck.allSufficient
                              ? 'موجودی لحظه‌ای تمام اقلام در انبار تأیید شد'
                              : `کمبود موجودی لحظه‌ای در ${formatPersianNumber(stockCheck.shortages.length)} قلم کالا`}
                          </span>
                        )}

                        {order.convertedInvoiceId && order.convertedInvoiceNumber && (
                          <Link
                            to={`/sales/invoices/${order.convertedInvoiceId}`}
                            className="inline-flex items-center gap-1 font-medium text-[var(--tadbir-primary-text)] hover:underline"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            <span>مشاهده فاکتور صادرشده ({order.convertedInvoiceNumber})</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        )}
                      </div>

                      {order.partnerNote && (
                        <p className="text-[12px] text-[var(--tadbir-text-muted)] leading-relaxed">
                          یادداشت همکار: {order.partnerNote}
                        </p>
                      )}
                      {order.adminNote && order.status === 'rejected' && (
                        <p className="text-[12px] text-[var(--tadbir-error-fg)]">
                          علت عدم تأیید: {order.adminNote}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-3 shrink-0">
                      <div className="text-left pl-2">
                        <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">مبلغ کل پیش‌سفارش</p>
                        <p className="text-[16px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
                          {formatToman(order.totalAmount)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<Eye className="w-3.5 h-3.5" />}
                          aria-label={`جزئیات پیش‌سفارش ${order.orderCode}`}
                          onClick={() => setInspectOrderId(order.id)}
                        >
                          اقلام
                        </Button>

                        {order.status === 'pending_approval' && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`رد پیش‌سفارش ${order.orderCode}`}
                              icon={<XCircle className="w-3.5 h-3.5 text-[var(--tadbir-error-fg)]" />}
                              onClick={() => {
                                setRejectOrderId(order.id);
                                setRejectReason('');
                              }}
                            >
                              رد
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              aria-label={`تأیید و صدور فاکتور ${order.orderCode}`}
                              onClick={() => handleApprovePreOrder(order.id)}
                            >
                              تأیید و صدور فاکتور
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================== TAB 2: DEDICATED PARTNER PORTAL LINKS ==================== */}
      {activeTab === 'links' && (
        <section className="woodsy-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECE7DE] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                لینک‌های اختصاصی ثبت سفارش همکاران عمده
              </h2>
              <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                هر همکار با لینک اختصاصی خود تنها قیمت سطح تعرفه‌اش (طلایی، نقره‌ای یا مراکز آموزشی) و موجودی لحظه‌ای را می‌بیند.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                setCreateLinkError(null);
                setCreateLinkOpen(true);
              }}
            >
              لینک جدید
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[#FAF8F4] border-b border-[#ECE7DE] text-[12px] text-[var(--tadbir-text-secondary)]">
                <tr>
                  <th className="py-3 px-4 text-right font-medium">فروشگاه همکار</th>
                  <th className="py-3 px-3 text-right font-medium">تعرفه قیمت‌گذاری</th>
                  <th className="py-3 px-3 text-right font-medium">آدرس لینک اختصاصی</th>
                  <th className="py-3 px-3 text-left font-medium">حداقل سفارش</th>
                  <th className="py-3 px-3 text-right font-medium">اعتبار / آمار</th>
                  <th className="py-3 px-3 text-center font-medium">فعال</th>
                  <th className="py-3 px-4 text-left font-medium">اقدامات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBE3]">
                {b2bPortalLinks.map((lnk) => (
                  <tr key={lnk.id} className="hover:bg-[#FCFBF8] transition-colors">
                    <td className="py-3.5 px-4">
                      <Link
                        to={`/parties/${lnk.partnerId}`}
                        className="font-semibold text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] block"
                      >
                        {lnk.partnerName}
                      </Link>
                      <span className="text-[11.5px] text-[var(--tadbir-text-muted)]">انبار: {lnk.warehouseName}</span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="font-medium text-[#7A4D25]">{lnk.priceListName}</span>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <code
                          dir="ltr"
                          className="text-[12px] font-mono text-[var(--tadbir-primary-text)] bg-[#F4F6FB] border border-[#E2E8F3] rounded-lg px-2 py-1"
                        >
                          b2b.woodsytoys.ir/order/{lnk.token}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(lnk.token, lnk.partnerName)}
                          aria-label={`کپی لینک ${lnk.partnerName}`}
                          title="کپی لینک اختصاصی"
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-glass-subtle)] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-left tabular-nums font-medium text-[var(--tadbir-text-primary)] whitespace-nowrap">
                      {formatToman(lnk.minOrderAmountToman)}
                    </td>
                    <td className="py-3.5 px-3 text-[12px] text-[var(--tadbir-text-secondary)] tabular-nums whitespace-nowrap">
                      <div>انقضا: {lnk.expiresAtJalali}</div>
                      <div className="text-[var(--tadbir-text-muted)]">
                        {formatPersianNumber(lnk.ordersSubmittedCount)} سفارش · آخرین بازدید: {lnk.lastVisitJalali}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <ToggleSwitch
                        checked={lnk.active}
                        onChange={() => toggleB2BPortalLink(lnk.id)}
                        ariaLabel={`تغییر وضعیت لینک ${lnk.partnerName}`}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-left whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="subtle"
                          size="sm"
                          icon={<Eye className="w-3.5 h-3.5" />}
                          aria-label={`پیش‌نمایش برگه سفارش ${lnk.partnerName}`}
                          onClick={() => handleOpenSimulatorForLink(lnk.id)}
                        >
                          برگه سفارش
                        </Button>
                        <button
                          type="button"
                          onClick={() => regenerateB2BPortalToken(lnk.id)}
                          title="بازسازی توکن امنیتی جدید"
                          aria-label={`بازسازی توکن ${lnk.partnerName}`}
                          className="w-8 h-8 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-surface)] hover:bg-[var(--tadbir-surface-hover)] text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] inline-flex items-center justify-center cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================== TAB 3: LIVE B2B PARTNER ORDER SHEET SIMULATOR ==================== */}
      {activeTab === 'sheet' && (
        <div className="space-y-5">
          {/* Partner Link Selector Toolbar */}
          <div className="woodsy-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
              <div className="w-full sm:w-80">
                <label className="block text-[12px] font-medium text-[var(--tadbir-text-secondary)] mb-1">
                  مشاهده برگه سفارش با دسترسی کدام همکار؟
                </label>
                <CustomSelect
                  size="sm"
                  ariaLabel="مشاهده برگه سفارش با دسترسی کدام همکار"
                  value={activeSimLink?.id ?? ''}
                  onChange={(id) => {
                    setSelectedLinkId(id);
                    setSheetQuantities({});
                    setSheetError(null);
                  }}
                  options={b2bPortalLinks.map((l) => ({
                    value: l.id,
                    label: `${l.partnerName} (${l.priceListName})`,
                    description: `حداقل سفارش: ${formatToman(l.minOrderAmountToman)} · ${l.active ? 'فعال' : 'غیرفعال'}`,
                  }))}
                />
              </div>

              <div className="w-full sm:w-52">
                <label className="block text-[12px] font-medium text-[var(--tadbir-text-secondary)] mb-1">
                  تاریخ تحویل درخواستی همکار
                </label>
                <JalaliDatePicker
                  ariaLabel="تاریخ تحویل درخواستی همکار"
                  value={sheetDeliveryDate}
                  onChange={setSheetDeliveryDate}
                />
              </div>
            </div>

            {activeSimLink && (
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Copy className="w-3.5 h-3.5" />}
                  onClick={() => handleCopyLink(activeSimLink.token, activeSimLink.partnerName)}
                >
                  کپی لینک همکار
                </Button>
              </div>
            )}
          </div>

          {activeSimLink ? (
            <>
              {/* Artisanal Wood-Textured Partner Showcase Header */}
              <div className="app-banner-showcase rounded-2xl p-5 sm:p-6 text-white">
                <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#F1DEC4]">
                      <span>برگه ثبت سفارش اختصاصی همکاران وودزی تویز</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono" dir="ltr">
                        /order/{activeSimLink.token}
                      </span>
                    </div>
                    <h2 className="text-[20px] font-bold tracking-tight text-white">
                      {activeSimLink.partnerName}
                    </h2>
                    <p className="text-[13px] text-[#EDE3D5]">
                      سطح تعرفه اختصاصی: <strong className="text-white">{activeSimLink.priceListName}</strong>
                      {' · '}
                      انبار تأمین: <strong className="text-white">{activeSimLink.warehouseName}</strong>
                      {' · '}
                      حداقل مبلغ سفارش:{' '}
                      <strong className="text-white tabular-nums">
                        {formatToman(activeSimLink.minOrderAmountToman)}
                      </strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-6 shrink-0 bg-black/25 backdrop-blur-xs border border-white/15 rounded-2xl px-4 py-3">
                    <div>
                      <p className="text-[11.5px] text-[#E8D9C5]">سقف اعتبار همکار</p>
                      <p className="text-[15px] font-semibold tabular-nums text-white mt-0.5">
                        {formatToman(activeSimParty?.creditLimitToman ?? 0)}
                      </p>
                    </div>
                    <div className="h-8 w-px bg-white/15" />
                    <div>
                      <p className="text-[11.5px] text-[#E8D9C5]">وضعیت لینک</p>
                      <p className="text-[13.5px] font-semibold text-[#C8F3DC] mt-0.5">
                        {activeSimLink.active ? 'فعال و متصل به انبار' : 'غیرفعال'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Order Sheet Product Grid + Summary Bar */}
              <div className="woodsy-card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#ECE7DE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex items-center w-full sm:w-80">
                    <Search className="w-4 h-4 text-[var(--tadbir-text-muted)] absolute right-3 pointer-events-none" />
                    <input
                      type="text"
                      value={sheetSearch}
                      onChange={(e) => setSheetSearch(e.target.value)}
                      placeholder="جستجوی محصول یا کد SKU در برگه سفارش..."
                      className="w-full h-9 bg-[#FAF8F4] border border-[#E2DACB] rounded-xl pr-9 pl-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
                    />
                  </div>
                  <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] tabular-nums">
                    قیمت‌ها به‌صورت خودکار بر اساس تعرفه{' '}
                    <strong className="text-[#7A4D25]">{activeSimLink.priceListName}</strong> محاسبه شده‌اند.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead className="bg-[#FAF8F4] border-b border-[#ECE7DE] text-[12px] text-[var(--tadbir-text-secondary)]">
                      <tr>
                        <th className="py-3 px-4 text-right font-medium">محصول</th>
                        <th className="py-3 px-3 text-left font-medium">قیمت خرده‌فروشی</th>
                        <th className="py-3 px-3 text-left font-medium">قیمت اختصاصی همکار</th>
                        <th className="py-3 px-3 text-center font-medium">موجودی لحظه‌ای</th>
                        <th className="py-3 px-3 text-center font-medium">تعداد سفارش</th>
                        <th className="py-3 px-4 text-left font-medium">جمع ردیف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEBE3]">
                      {filteredSheetRows.map((row) => {
                        const qty = sheetQuantities[row.product.id] ?? 0;
                        const lineTotal = qty * row.unitPrice;
                        return (
                          <tr
                            key={row.product.id}
                            className={`transition-colors ${
                              qty > 0 ? 'bg-[#FBF8F1]' : 'hover:bg-[#FCFBF8]'
                            }`}
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <ProductThumb
                                  src={row.product.imageUrl}
                                  alt={row.product.name}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="font-medium text-[var(--tadbir-text-primary)] truncate max-w-[260px]">
                                    {row.product.name}
                                  </p>
                                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)] font-mono">
                                    {row.product.sku}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-left tabular-nums text-[var(--tadbir-text-muted)] line-through whitespace-nowrap">
                              {formatToman(row.retailReferencePrice)}
                            </td>
                            <td className="py-3 px-3 text-left whitespace-nowrap">
                              <span className="font-bold text-[var(--tadbir-text-primary)] tabular-nums">
                                {formatToman(row.unitPrice)}
                              </span>
                              {row.discountPercent > 0 && (
                                <span className="block text-[11px] text-[var(--tadbir-success-fg)] tabular-nums">
                                  {formatPersianNumber(row.discountPercent)}٪ حاشیه همکار
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap tabular-nums">
                              {row.inStock ? (
                                <span
                                  className={`text-[12.5px] font-medium ${
                                    row.availableQty <= row.product.lowStockThreshold
                                      ? 'text-[var(--tadbir-warning-fg)]'
                                      : 'text-[var(--tadbir-success-fg)]'
                                  }`}
                                >
                                  {formatPersianNumber(row.availableQty)} عدد موجود
                                </span>
                              ) : (
                                <span className="text-[12.5px] text-[var(--tadbir-error-fg)] font-medium">
                                  ناموجود
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5 bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-control-border)] rounded-xl p-1">
                                <button
                                  type="button"
                                  disabled={!row.inStock || qty <= 0}
                                  aria-label={`کاهش تعداد ${row.product.name}`}
                                  onClick={() =>
                                    updateSheetQty(row.product.id, qty - 1, row.availableQty)
                                  }
                                  className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-glass-subtle)] disabled:opacity-35 cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  max={row.availableQty}
                                  disabled={!row.inStock}
                                  aria-label={`تعداد سفارش ${row.product.name}`}
                                  value={qty}
                                  onChange={(e) =>
                                    updateSheetQty(
                                      row.product.id,
                                      Number(e.target.value),
                                      row.availableQty
                                    )
                                  }
                                  className="w-12 text-center text-[13px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums focus:outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={!row.inStock || qty >= row.availableQty}
                                  aria-label={`افزایش تعداد ${row.product.name}`}
                                  onClick={() =>
                                    updateSheetQty(row.product.id, qty + 1, row.availableQty)
                                  }
                                  className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-glass-subtle)] disabled:opacity-35 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-left tabular-nums font-semibold text-[var(--tadbir-text-primary)] whitespace-nowrap">
                              {lineTotal > 0 ? formatToman(lineTotal) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Order Submission Footer */}
                <div className="p-5 bg-[#FAF8F4] border-t border-[#ECE7DE] space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                    <div className="lg:col-span-6">
                      <label className="block text-[12px] font-medium text-[var(--tadbir-text-secondary)] mb-1">
                        توضیحات یا دستورالعمل ارسال از طرف همکار (اختیاری)
                      </label>
                      <input
                        type="text"
                        value={sheetNote}
                        onChange={(e) => setSheetNote(e.target.value)}
                        placeholder="مثلاً: ارسال با باربری چاپار و درج بروشور مونته‌سوری..."
                        className="w-full h-10 bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-control-border)] rounded-xl px-3.5 text-[13px] focus:border-[var(--tadbir-primary)] focus:outline-none"
                      />
                    </div>

                    <div className="lg:col-span-6 flex flex-wrap items-center justify-between lg:justify-end gap-4">
                      <div className="text-right sm:text-left">
                        <p className="text-[12px] text-[var(--tadbir-text-secondary)] tabular-nums">
                          {formatPersianNumber(sheetSummary.lineCount)} ردیف ·{' '}
                          {formatPersianNumber(sheetSummary.totalQty)} عدد
                          {sheetSummary.totalSavings > 0 && (
                            <>
                              {' · '}
                              <span className="text-[var(--tadbir-success-fg)]">
                                سود همکار: {formatToman(sheetSummary.totalSavings)}
                              </span>
                            </>
                          )}
                        </p>
                        <p className="text-[19px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-0.5">
                          {formatToman(sheetSummary.totalAmount)}
                        </p>
                      </div>

                      <Button
                        variant="primary"
                        size="md"
                        icon={<Send className="w-4 h-4" />}
                        onClick={handleSubmitOrderSheet}
                      >
                        ثبت پیش‌سفارش و ارسال به صف تأیید
                      </Button>
                    </div>
                  </div>

                  {sheetError && (
                    <p className="text-[12.5px] font-medium text-[var(--tadbir-error-fg)] bg-[#FDF2F3] border border-[#F5D0D5] rounded-xl px-3.5 py-2">
                      {sheetError}
                    </p>
                  )}
                </div>
              </div>
            </>
          ) : (
            <EmptyState
              title="هنوز لینک اختصاصی همکاری تعریف نشده است"
              description="ابتدا یک لینک اختصاصی برای یکی از فروشگاه‌های همکار ایجاد کنید."
            />
          )}
        </div>
      )}

      {/* ==================== MODAL: INSPECT PRE-ORDER LINE ITEMS ==================== */}
      <Modal
        open={Boolean(inspectOrder)}
        onClose={() => setInspectOrderId(null)}
        title={inspectOrder ? `جزئیات پیش‌سفارش ${inspectOrder.orderCode}` : ''}
        subtitle={
          inspectOrder
            ? `${inspectOrder.partnerName} · ${inspectOrder.priceListName} · انبار ${inspectOrder.warehouseName}`
            : ''
        }
        size="lg"
        footer={
          inspectOrder && (
            <div className="flex items-center justify-between gap-3 w-full">
              <div className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] tabular-nums">
                جمع کل: {formatToman(inspectOrder.totalAmount)}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setInspectOrderId(null)}>
                  بستن
                </Button>
                {inspectOrder.status === 'pending_approval' && (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<CheckCircle2 className="w-4 h-4" />}
                    onClick={() => handleApprovePreOrder(inspectOrder.id)}
                  >
                    تأیید و صدور فاکتور فروش
                  </Button>
                )}
              </div>
            </div>
          )
        }
      >
        {inspectOrder && (
          <div className="space-y-4">
            <div className="overflow-x-auto border border-[#E6E0D6] rounded-xl">
              <table className="w-full text-[13px]">
                <thead className="bg-[#FAF8F4] border-b border-[#ECE7DE] text-[12px] text-[var(--tadbir-text-secondary)]">
                  <tr>
                    <th className="py-2.5 px-3 text-right font-medium">محصول</th>
                    <th className="py-2.5 px-3 text-center font-medium">تعداد</th>
                    <th className="py-2.5 px-3 text-left font-medium">قیمت واحد (همکار)</th>
                    <th className="py-2.5 px-3 text-left font-medium">جمع</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEBE3]">
                  {inspectOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <ProductThumb src={item.imageUrl} alt={item.productName} size="sm" />
                          <div>
                            <p className="font-medium text-[var(--tadbir-text-primary)]">{item.productName}</p>
                            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] font-mono">{item.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center tabular-nums font-medium">
                        {formatPersianNumber(item.quantity)} عدد
                      </td>
                      <td className="py-2.5 px-3 text-left tabular-nums">
                        {formatToman(item.unitPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-left tabular-nums font-semibold">
                        {formatToman(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {inspectOrder.partnerNote && (
              <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] bg-[#FAF8F4] border border-[#ECE7DE] rounded-xl p-3">
                <strong>یادداشت همکار:</strong> {inspectOrder.partnerNote}
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* ==================== MODAL: REJECT PRE-ORDER ==================== */}
      <Modal
        open={Boolean(rejectOrderId)}
        onClose={() => setRejectOrderId(null)}
        title="رد / درخواست اصلاح پیش‌سفارش همکار"
        subtitle="علت عدم تأیید یا اصلاحات مورد نیاز را ثبت کنید تا در سابقه پیش‌سفارش نگهداری شود."
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setRejectOrderId(null)}>
              انصراف
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmReject}>
              ثبت عدم تأیید
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <label className="block text-[12.5px] font-medium text-[var(--tadbir-text-primary)]">
            توضیحات برای همکار
          </label>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="مثلاً: موجودی چوب راش برای سری جدید هفته آینده آماده می‌شود؛ لطفاً تعداد ردیف اول اصلاح شود."
            className="w-full bg-[#FAF8F4] border border-[var(--tadbir-control-border)] rounded-xl p-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
          />
        </div>
      </Modal>

      {/* ==================== MODAL: CREATE NEW PARTNER PORTAL LINK ==================== */}
      <Modal
        open={createLinkOpen}
        onClose={() => setCreateLinkOpen(false)}
        title="ایجاد لینک اختصاصی پورتال سفارش همکار (B2B)"
        subtitle="لینک امن اختصاصی با قیمت سطح همکار و اتصال لحظه‌ای به موجودی انبار بسازید."
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateLinkOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<KeyRound className="w-3.5 h-3.5" />}
              onClick={handleCreatePortalLink}
            >
              ساخت لینک اختصاصی
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-[12.5px] font-medium text-[var(--tadbir-text-primary)] mb-1">
              فروشگاه همکار
            </label>
            <CustomSelect
              ariaLabel="فروشگاه همکار"
              value={newPartnerId}
              onChange={handlePartnerSelectionInCreate}
              options={partnerParties.map((p) => ({
                value: p.id,
                label: p.name,
                description: `${p.city} · ${p.categoryLabel}`,
              }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12.5px] font-medium text-[var(--tadbir-text-primary)] mb-1">
                لیست قیمت (سطح همکار)
              </label>
              <CustomSelect
                ariaLabel="لیست قیمت (سطح همکار)"
                value={newPriceListId}
                onChange={setNewPriceListId}
                options={priceLists
                  .filter((pl) => pl.active)
                  .map((pl) => ({
                    value: pl.id,
                    label: pl.name,
                    description: pl.code,
                  }))}
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-[var(--tadbir-text-primary)] mb-1">
                انبار بررسی موجودی لحظه‌ای
              </label>
              <CustomSelect
                ariaLabel="انبار بررسی موجودی لحظه‌ای"
                value={newWarehouseId}
                onChange={setNewWarehouseId}
                options={warehouses.map((w) => ({
                  value: w.id,
                  label: w.name,
                  description: w.city,
                }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12.5px] font-medium text-[var(--tadbir-text-primary)] mb-1">
                حداقل مبلغ ثبت سفارش (تومان)
              </label>
              <input
                type="number"
                min={0}
                step={500000}
                value={newMinOrder}
                onChange={(e) => setNewMinOrder(e.target.value)}
                className="w-full h-10 bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-control-border)] rounded-xl px-3 text-[13.5px] tabular-nums focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-[var(--tadbir-text-primary)] mb-1">
                تاریخ انقضای لینک
              </label>
              <JalaliDatePicker
                ariaLabel="تاریخ انقضای لینک"
                value={newExpiresAt}
                onChange={setNewExpiresAt}
              />
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-medium text-[var(--tadbir-text-primary)] mb-1">
              یادداشت داخلی (اختیاری)
            </label>
            <input
              type="text"
              value={newLinkNote}
              onChange={(e) => setNewLinkNote(e.target.value)}
              placeholder="مثلاً: ویژه سفارش‌های فصلی پاییز و زمستان..."
              className="w-full h-10 bg-[var(--tadbir-glass-surface)] border border-[var(--tadbir-control-border)] rounded-xl px-3 text-[13px] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>

          {createLinkError && (
            <p className="text-[12.5px] text-[var(--tadbir-error-fg)] bg-[#FDF2F3] border border-[#F5D0D5] rounded-xl px-3 py-2">
              {createLinkError}
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
