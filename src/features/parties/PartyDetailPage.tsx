import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Edit3,
  Eye,
  MapPin,
  PackagePlus,
  Phone,
  Plus,
  Save,
  User,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Input';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { useAdminStore } from '../../services/store';
import { formatPersianNumber, formatToman } from '../../domain/formatters';

type DetailTab = 'documents' | 'ledger' | 'products' | 'pricing_notes';

export function PartyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    parties,
    invoices,
    purchaseInvoices,
    transactions,
    products,
    updatePartyNotes,
  } = useAdminStore();

  const party = useMemo(() => parties.find((p) => p.id === id) ?? null, [parties, id]);
  const [activeTab, setActiveTab] = useState<DetailTab>('documents');
  const [notesDraft, setNotesDraft] = useState(party?.notes ?? '');
  const [savingNotes, setSavingNotes] = useState(false);

  const isSupplier = party?.type === 'supplier';

  const partySalesInvoices = useMemo(
    () => (party ? invoices.filter((inv) => inv.partyId === party.id) : []),
    [invoices, party]
  );

  const partyPurchases = useMemo(
    () => (party ? purchaseInvoices.filter((po) => po.supplierId === party.id) : []),
    [purchaseInvoices, party]
  );

  const partyTransactions = useMemo(
    () => (party ? transactions.filter((tr) => tr.partyName === party.name) : []),
    [transactions, party]
  );

  const purchasedProductsSummary = useMemo(() => {
    if (!party) return [];
    if (isSupplier) {
      return products
        .filter((p) =>
          p.pricing.supplierPrices.some((sp) => sp.supplierId === party.id) ||
          p.pricing.purchaseHistory.some((ph) => ph.supplierId === party.id)
        )
        .map((p) => {
          const sp = p.pricing.supplierPrices.find((s) => s.supplierId === party.id);
          const totalPurchasedQty = p.pricing.purchaseHistory
            .filter((ph) => ph.supplierId === party.id)
            .reduce((s, ph) => s + ph.quantityPurchased, 0);
          return {
            product: p,
            qty: totalPurchasedQty,
            amount: sp?.unitCost ?? p.pricing.lastPurchasePrice,
            meta: sp ? `زمان تحویل: ${formatPersianNumber(sp.leadTimeDays)} روز` : 'تأمین‌شده در سوابق',
          };
        });
    }

    const map = new Map<string, { qty: number; amount: number }>();
    for (const inv of partySalesInvoices) {
      for (const item of inv.items) {
        const cur = map.get(item.productId) ?? { qty: 0, amount: 0 };
        cur.qty += item.quantity;
        cur.amount += item.quantity * item.unitPrice;
        map.set(item.productId, cur);
      }
    }
    return Array.from(map.entries())
      .map(([productId, stats]) => {
        const product = products.find((p) => p.id === productId);
        if (!product) return null;
        return {
          product,
          qty: stats.qty,
          amount: stats.amount,
          meta: `میانگین واحد: ${formatToman(Math.round(stats.amount / Math.max(1, stats.qty)))}`,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.amount - a.amount);
  }, [isSupplier, party, partySalesInvoices, products]);

  const negotiatedPrices = useMemo(() => {
    if (!party) return [];
    return products
      .map((p) => {
        const match = p.pricing.customerNegotiatedPrices.find((np) => np.partyId === party.id);
        if (!match) return null;
        return { product: p, negotiated: match };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [party, products]);

  if (!party) {
    return (
      <div className="woodsy-card">
        <EmptyState
          title="طرف حساب موردنظر یافت نشد"
          description="اطلاعات این مشتری، فروشگاه همکار یا تأمین‌کننده در سامانه موجود نیست."
          action={
            <Button variant="primary" onClick={() => navigate('/parties')}>
              بازگشت به فهرست طرف‌های حساب
            </Button>
          }
        />
      </div>
    );
  }

  const totalVolume = isSupplier
    ? partyPurchases.reduce((s, p) => s + p.totalAmount, 0)
    : partySalesInvoices
        .filter((i) => i.status === 'issued')
        .reduce((s, i) => s + i.netTotal, 0);

  const docCount = isSupplier ? partyPurchases.length : partySalesInvoices.length;
  const avgDocValue = docCount > 0 ? Math.round(totalVolume / docCount) : 0;

  const creditUsagePercent =
    !isSupplier && party.creditLimitToman > 0
      ? Math.min(100, Math.round((Math.max(0, party.balanceToman) / party.creditLimitToman) * 100))
      : 0;

  const handleSaveNotes = () => {
    setSavingNotes(true);
    window.setTimeout(() => {
      updatePartyNotes(party.id, notesDraft);
      setSavingNotes(false);
    }, 250);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={party.name}
        subtitle={`${party.categoryLabel} · مسئول تماس: ${party.contactPerson} · لیست قیمت: ${party.priceListName}`}
        meta={
          <span className="inline-flex items-center gap-2">
            <span className="font-mono text-[#171F2E] font-medium">{party.code}</span>
            <span aria-hidden="true">·</span>
            <span>{party.city}</span>
          </span>
        }
        backTo={
          party.type === 'supplier'
            ? '/parties/suppliers'
            : party.type === 'partner_store'
              ? '/parties/partners'
              : '/parties/customers'
        }
        backLabel="بازگشت به فهرست طرف‌های حساب"
        actions={
          <>
            <Link to={`/parties/${party.id}/edit`}>
              <Button variant="secondary" icon={<Edit3 className="w-4 h-4" />}>
                ویرایش اطلاعات
              </Button>
            </Link>
            {isSupplier ? (
              <Link to={`/purchasing/new?supplier=${party.id}`}>
                <Button variant="primary" icon={<PackagePlus className="w-4 h-4" />}>
                  ثبت خرید جدید از این تأمین‌کننده
                </Button>
              </Link>
            ) : (
              <Link to="/sales/invoices/new">
                <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
                  صدور فاکتور فروش جدید
                </Button>
              </Link>
            )}
          </>
        }
      />

      {/* KPI Strip */}
      <section className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E8ECF4]">
        <div className="p-5">
          <p className="text-[12.5px] text-[#5B657A]">
            {isSupplier ? 'مجموع خرید ثبت‌شده' : 'مجموع فروش صادرشده'}
          </p>
          <p className="text-[20px] font-semibold text-[#171F2E] tabular-nums mt-1.5">
            {formatToman(totalVolume)}
          </p>
          <p className="text-[12px] text-[#6F7A90] mt-1 tabular-nums">
            {formatPersianNumber(docCount)} سند ثبت‌شده
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[#5B657A]">میانگین مبلغ هر سند</p>
          <p className="text-[20px] font-semibold text-[#354B7C] tabular-nums mt-1.5">
            {formatToman(avgDocValue)}
          </p>
          <p className="text-[12px] text-[#6F7A90] mt-1 tabular-nums">
            {formatPersianNumber(purchasedProductsSummary.length)} کالای مرتبط
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[#5B657A]">مانده حساب فعلی</p>
          <p
            className={`text-[20px] font-semibold tabular-nums mt-1.5 ${
              party.balanceToman > 0
                ? 'text-[#A86B14]'
                : party.balanceToman < 0
                  ? 'text-[#C23B4B]'
                  : 'text-[#1D7A56]'
            }`}
          >
            {party.balanceToman === 0
              ? 'تسویه (۰ تومان)'
              : formatToman(Math.abs(party.balanceToman))}
          </p>
          <p className="text-[12px] text-[#6F7A90] mt-1">
            {party.balanceToman > 0
              ? 'بدهکار به وودزی تویز'
              : party.balanceToman < 0
                ? 'بستانکار از وودزی تویز'
                : 'بدون مانده باز'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[#5B657A]">
            {isSupplier ? 'وضعیت همکاری تأمین' : 'سقف اعتبار مجاز'}
          </p>
          {isSupplier ? (
            <>
              <p className="text-[18px] font-semibold text-[#171F2E] mt-1.5">تأمین‌کننده فعال</p>
              <p className="text-[12px] text-[#6F7A90] mt-1">
                {formatPersianNumber(partyTransactions.length)} تراکنش پرداخت ثبت‌شده
              </p>
            </>
          ) : (
            <>
              <p className="text-[18px] font-semibold text-[#171F2E] tabular-nums mt-1.5">
                {party.creditLimitToman > 0 ? formatToman(party.creditLimitToman) : 'نقدی / بدون اعتبار'}
              </p>
              {party.creditLimitToman > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="w-full h-1.5 bg-[#EDF0F6] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        creditUsagePercent > 80 ? 'bg-[#C23B4B]' : 'bg-[#354B7C]'
                      }`}
                      style={{ width: `${creditUsagePercent}%` }}
                    />
                  </div>
                  <p className="text-[11.5px] text-[#6F7A90] tabular-nums">
                    {formatPersianNumber(creditUsagePercent)}٪ از سقف اعتبار مصرف شده
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Contact Info Sidebar */}
        <aside className="lg:col-span-4 space-y-4">
          <section className="woodsy-card p-5 space-y-4">
            <h2 className="text-[15px] font-semibold text-[#171F2E] pb-3 border-b border-[#EDF0F6]">
              اطلاعات تماس و هویتی
            </h2>
            <div className="space-y-3 text-[13px]">
              <div className="flex items-start gap-2.5">
                <User className="w-4 h-4 text-[#354B7C] mt-0.5 shrink-0" />
                <div>
                  <span className="text-[11.5px] text-[#6F7A90] block">مسئول ارتباط</span>
                  <span className="font-medium text-[#171F2E]">{party.contactPerson}</span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#354B7C] mt-0.5 shrink-0" />
                <div>
                  <span className="text-[11.5px] text-[#6F7A90] block">شماره تماس</span>
                  <span className="font-medium text-[#171F2E] tabular-nums" dir="ltr">
                    {party.phone}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#354B7C] mt-0.5 shrink-0" />
                <div>
                  <span className="text-[11.5px] text-[#6F7A90] block">نشانی ({party.city})</span>
                  <span className="text-[#171F2E] leading-relaxed">{party.address}</span>
                </div>
              </div>
              {party.nationalOrEconomicId && (
                <div className="flex items-start gap-2.5">
                  <Building2 className="w-4 h-4 text-[#354B7C] mt-0.5 shrink-0" />
                  <div>
                    <span className="text-[11.5px] text-[#6F7A90] block">کد اقتصادی / شناسه ملی</span>
                    <span className="font-mono text-[#171F2E]">{party.nationalOrEconomicId}</span>
                  </div>
                </div>
              )}
            </div>
          </section>
        </aside>

        {/* Main Tabbed Details */}
        <div className="lg:col-span-8 space-y-4">
          <AnimatedTabs
            layoutId="party-detail-tabs"
            activeId={activeTab}
            onChange={(v) => setActiveTab(v as DetailTab)}
            tabs={[
              {
                id: 'documents',
                label: isSupplier ? 'فاکتورهای خرید' : 'فاکتورها و سفارش‌ها',
                count: docCount,
              },
              {
                id: 'ledger',
                label: 'گردش مالی و پرداخت‌ها',
                count: partyTransactions.length,
              },
              {
                id: 'products',
                label: isSupplier ? 'کالاهای تأمینی' : 'کالاهای خریداری‌شده',
                count: purchasedProductsSummary.length,
              },
              { id: 'pricing_notes', label: 'توافقات قیمتی و یادداشت‌ها' },
            ]}
          />

          <AnimatedTabPanel tabKey={activeTab}>
          {activeTab === 'documents' && (
            <section className="woodsy-card overflow-hidden">
              {isSupplier ? (
                partyPurchases.length === 0 ? (
                  <EmptyState
                    title="سند خریدی ثبت نشده است"
                    description="هنوز فاکتور خریدی از این تأمین‌کننده ثبت نشده است."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-[13px]">
                      <thead className="bg-[#F7F9FC] border-b border-[#E3E7F0] text-[12px] text-[#5B657A]">
                        <tr>
                          <th className="py-3 px-4 text-right font-medium">شماره خرید</th>
                          <th className="py-3 px-4 text-right font-medium">تاریخ</th>
                          <th className="py-3 px-4 text-right font-medium">انبار ورود</th>
                          <th className="py-3 px-4 text-left font-medium">جمع کل</th>
                          <th className="py-3 px-4 text-right font-medium">وضعیت تسویه</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF0F6]">
                        {partyPurchases.map((po) => (
                          <tr key={po.id} className="h-[52px] hover:bg-[#F8FAFD]">
                            <td className="px-4 font-mono font-medium text-[#354B7C]">
                              <Link to={`/purchasing/invoices/${po.id}`} className="hover:underline">
                                {po.purchaseNumber}
                              </Link>
                            </td>
                            <td className="px-4 tabular-nums text-[#5B657A]">{po.dateJalali}</td>
                            <td className="px-4 text-[#171F2E]">{po.warehouseName}</td>
                            <td className="px-4 text-left tabular-nums font-semibold text-[#171F2E]">
                              {formatToman(po.totalAmount)}
                            </td>
                            <td className="px-4">
                              <StatusText
                                tone={
                                  po.paymentStatus === 'paid'
                                    ? 'success'
                                    : po.paymentStatus === 'partial'
                                      ? 'warning'
                                      : 'danger'
                                }
                                label={
                                  po.paymentStatus === 'paid'
                                    ? 'تسویه کامل'
                                    : po.paymentStatus === 'partial'
                                      ? 'پرداخت جزئی'
                                      : 'پرداخت‌نشده'
                                }
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : partySalesInvoices.length === 0 ? (
                <EmptyState
                  title="فاکتور فروشی ثبت نشده است"
                  description="هنوز سفارشی برای این طرف حساب صادر نشده است."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead className="bg-[#F7F9FC] border-b border-[#E3E7F0] text-[12px] text-[#5B657A]">
                      <tr>
                        <th className="py-3 px-4 text-right font-medium">شماره فاکتور</th>
                        <th className="py-3 px-4 text-right font-medium">تاریخ صدور</th>
                        <th className="py-3 px-4 text-left font-medium">مبلغ کل</th>
                        <th className="py-3 px-4 text-left font-medium">مانده</th>
                        <th className="py-3 px-4 text-right font-medium">وضعیت</th>
                        <th className="py-3 px-4 text-left font-medium">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF0F6]">
                      {partySalesInvoices.map((inv) => (
                        <tr key={inv.id} className="h-[52px] hover:bg-[#F8FAFD]">
                          <td className="px-4 font-mono font-medium text-[#354B7C]">
                            <Link to={`/sales/invoices/${inv.id}`} className="hover:underline">
                              {inv.invoiceNumber}
                            </Link>
                          </td>
                          <td className="px-4 tabular-nums text-[#5B657A]">{inv.issueDateJalali}</td>
                          <td className="px-4 text-left tabular-nums font-semibold text-[#171F2E]">
                            {formatToman(inv.netTotal)}
                          </td>
                          <td className="px-4 text-left tabular-nums text-[#A86B14]">
                            {inv.remainingAmount > 0 ? formatToman(inv.remainingAmount) : '۰'}
                          </td>
                          <td className="px-4">
                            {inv.status === 'draft' ? (
                              <StatusText tone="neutral" label="پیش‌نویس" />
                            ) : inv.paymentStatus === 'paid' ? (
                              <StatusText tone="success" label="تسویه کامل" />
                            ) : inv.paymentStatus === 'partial' ? (
                              <StatusText tone="warning" label="پرداخت جزئی" />
                            ) : (
                              <StatusText tone="danger" label="پرداخت‌نشده" />
                            )}
                          </td>
                          <td className="px-4 text-left">
                            <Link
                              to={`/sales/invoices/${inv.id}`}
                              className="inline-flex items-center gap-1 text-[#354B7C] hover:underline font-medium"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>جزئیات</span>
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeTab === 'ledger' && (
            <section className="woodsy-card overflow-hidden">
              {partyTransactions.length === 0 ? (
                <EmptyState
                  title="تراکنش مالی ثبت نشده است"
                  description="هنوز دریافت یا پرداختی برای این طرف حساب در دفتر مالی ثبت نشده است."
                />
              ) : (
                <div className="divide-y divide-[#EDF0F6]">
                  {partyTransactions.map((tr) => (
                    <div
                      key={tr.id}
                      className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#F8FAFD]"
                    >
                      <div>
                        <p className="text-[13.5px] font-medium text-[#171F2E]">{tr.title}</p>
                        <p className="text-[12px] text-[#6F7A90] mt-0.5 tabular-nums">
                          {tr.dateJalali} · {tr.accountName} · کد پیگیری: {tr.referenceCode}
                        </p>
                      </div>
                      <span
                        className={`text-[14px] font-semibold tabular-nums whitespace-nowrap ${
                          tr.type === 'receipt' ? 'text-[#1D7A56]' : 'text-[#354B7C]'
                        }`}
                      >
                        {tr.type === 'receipt' ? '+' : '−'} {formatToman(tr.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'products' && (
            <section className="woodsy-card overflow-hidden">
              {purchasedProductsSummary.length === 0 ? (
                <EmptyState
                  title="کالایی ثبت نشده است"
                  description="هنوز سابقه‌ای از کالاهای مرتبط با این طرف حساب وجود ندارد."
                />
              ) : (
                <div className="divide-y divide-[#EDF0F6]">
                  {purchasedProductsSummary.map(({ product, qty, amount, meta }) => (
                    <div
                      key={product.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8FAFD]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ProductThumb src={product.imageUrl} alt={product.name} size="sm" />
                        <div className="min-w-0">
                          <Link
                            to={`/products/${product.id}`}
                            className="text-[13.5px] font-medium text-[#171F2E] hover:text-[#354B7C] truncate block"
                          >
                            {product.name}
                          </Link>
                          <p className="text-[12px] text-[#6F7A90] mt-0.5">{meta}</p>
                        </div>
                      </div>
                      <div className="text-left shrink-0 tabular-nums">
                        <p className="text-[13.5px] font-semibold text-[#171F2E]">
                          {formatToman(amount)}
                        </p>
                        <p className="text-[12px] text-[#6F7A90]">
                          {formatPersianNumber(qty)} عدد
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'pricing_notes' && (
            <div className="space-y-4">
              {!isSupplier && (
                <section className="woodsy-card p-5 space-y-3">
                  <h3 className="text-[14.5px] font-semibold text-[#171F2E]">
                    قیمت‌های توافقی اختصاصی این مشتری
                  </h3>
                  {negotiatedPrices.length === 0 ? (
                    <p className="text-[13px] text-[#6F7A90]">
                      قیمت توافقی اختصاصی ثبت نشده و تعرفه لیست قیمت «{party.priceListName}» اعمال می‌شود.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EDF0F6] border border-[#E3E7F0] rounded-xl overflow-hidden">
                      {negotiatedPrices.map(({ product, negotiated }) => (
                        <div
                          key={product.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 bg-white"
                        >
                          <div>
                            <Link
                              to={`/products/${product.id}`}
                              className="text-[13px] font-medium text-[#171F2E] hover:text-[#354B7C]"
                            >
                              {product.name}
                            </Link>
                            <p className="text-[11.5px] text-[#6F7A90]">
                              {negotiated.note || 'توافق ویژه'} · اعتبار تا{' '}
                              {negotiated.validUntilJalali || 'نامحدود'}
                            </p>
                          </div>
                          <span className="text-[13.5px] font-semibold text-[#1D7A56] tabular-nums">
                            {formatToman(negotiated.unitPrice)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              <section className="woodsy-card p-5 space-y-3">
                <h3 className="text-[14.5px] font-semibold text-[#171F2E]">
                  یادداشت‌های داخلی و سوابق ارتباطی
                </h3>
                <Textarea
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="شرایط ارسال، نحوه تسویه توافقی، زمان پاسخگویی یا نکات کلیدی..."
                />
                <div className="flex justify-end">
                  <Button
                    variant="primary"
                    size="sm"
                    loading={savingNotes}
                    icon={<Save className="w-3.5 h-3.5" />}
                    onClick={handleSaveNotes}
                  >
                    ذخیره یادداشت
                  </Button>
                </div>
              </section>
            </div>
          )}
          </AnimatedTabPanel>
        </div>
      </div>
    </div>
  );
}
