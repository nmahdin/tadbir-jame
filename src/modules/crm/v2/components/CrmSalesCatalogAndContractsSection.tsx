import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Tag,
  XCircle,
} from 'lucide-react';
import { formatToman, toPersianDigits } from '../../../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
  OceanWidget,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { OceanDataTable, type OceanColumn } from '../../../../shared/ocean-ui/OceanDataTable';
import { resolveProductPriceToman } from '../extendedEngine';
import {
  CONTRACT_STATUS_META,
  PRODUCT_BILLING_CYCLE_LABELS,
  SALES_ORDER_STATUS_META,
  type CRMCustomerContract,
  type CRMProduct,
  type CRMProductBillingCycle,
  type CRMSalesOrder,
  type CRMSalesOrderStatus,
} from '../types';
import type { UseCrmV2Return } from '../useCrmV2';

/* ==================== 1. Products & Pricebooks Panel ==================== */

export const CrmProductsAndPricebooksPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { ext } = v2;
  const [selectedPricebookId, setSelectedPricebookId] = useState<string>(ext.pricebooks[0]?.id ?? '');

  // New Product form
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('نرم‌افزار و اشتراک');
  const [unit, setUnit] = useState('پکیج');
  const [basePrice, setBasePrice] = useState('25000000');
  const [taxPct, setTaxPct] = useState('10');
  const [cycle, setCycle] = useState<CRMProductBillingCycle>('one_time');
  const [desc, setDesc] = useState('');

  // New Pricebook form
  const [pbName, setPbName] = useState('');
  const [pbTier, setPbTier] = useState('شرکای تجاری');
  const [pbDiscount, setPbDiscount] = useState('10');

  const activePb = useMemo(
    () => ext.pricebooks.find((pb) => pb.id === selectedPricebookId) ?? null,
    [ext.pricebooks, selectedPricebookId]
  );

  const productColumns: OceanColumn<CRMProduct>[] = [
    {
      id: 'name',
      label: 'کد و نام محصول / خدمت',
      mandatory: true,
      sortable: true,
      sortValue: (p) => p.name,
      render: (p) => (
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-[#2563EB]">{p.sku}</span>
            <span className="font-semibold text-[var(--ocean-ink)]">{p.name}</span>
          </div>
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">
            {p.category} · واحد: {p.unit} · {PRODUCT_BILLING_CYCLE_LABELS[p.billingCycle]}
          </p>
        </div>
      ),
    },
    {
      id: 'base',
      label: 'قیمت پایه (تومان)',
      sortable: true,
      sortValue: (p) => p.basePriceToman,
      render: (p) => <span className="tabular-nums font-medium">{formatToman(p.basePriceToman)}</span>,
    },
    {
      id: 'pbPrice',
      label: activePb ? `قیمت با «${activePb.name}»` : 'قیمت نهایی',
      render: (p) => {
        const computed = resolveProductPriceToman({ product: p, pricebook: activePb });
        return (
          <span className="tabular-nums font-bold text-[#2563EB]">
            {formatToman(computed)}
          </span>
        );
      },
    },
    {
      id: 'status',
      label: 'وضعیت',
      render: (p) => (
        <OceanStatusBadge tone={p.active ? 'success' : 'neutral'} label={p.active ? 'فعال' : 'غیرفعال'} />
      ),
    },
    {
      id: 'actions',
      label: 'عملیات',
      align: 'left',
      render: (p) => (
        <OceanButton size="sm" variant="secondary" onClick={() => ext.toggleProductActive(p.id)}>
          {p.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
        </OceanButton>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <OceanPanel className="xl:col-span-7 p-4 space-y-3">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <Package className="w-4 h-4 text-[#2563EB]" />
            <span>افزودن محصول یا خدمت به کاتالوگ CRM</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <OceanField label="کد SKU">
              <OceanInput value={sku} onChange={(e) => setSku(e.target.value)} placeholder="CRM-PRO-10" dir="ltr" />
            </OceanField>
            <OceanField label="نام محصول / خدمت" required>
              <OceanInput value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً بسته پشتیبانی طلایی" />
            </OceanField>
            <OceanField label="دسته‌بندی">
              <OceanInput value={category} onChange={(e) => setCategory(e.target.value)} />
            </OceanField>
            <OceanField label="واحد شمارش">
              <OceanInput value={unit} onChange={(e) => setUnit(e.target.value)} />
            </OceanField>
            <OceanField label="قیمت پایه (تومان)">
              <OceanInput type="number" value={basePrice} onChange={(e) => setBasePrice(e.target.value)} dir="ltr" />
            </OceanField>
            <OceanField label="دوره صورتحساب">
              <OceanSelect
                value={cycle}
                onValueChange={(v) => setCycle(v as CRMProductBillingCycle)}
                options={(Object.keys(PRODUCT_BILLING_CYCLE_LABELS) as CRMProductBillingCycle[]).map((k) => ({
                  value: k,
                  label: PRODUCT_BILLING_CYCLE_LABELS[k],
                }))}
              />
            </OceanField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
            <OceanField label="مالیات پیش‌فرض (٪)">
              <OceanInput type="number" value={taxPct} onChange={(e) => setTaxPct(e.target.value)} dir="ltr" />
            </OceanField>
            <div className="sm:col-span-2">
              <OceanField label="توضیح کوتاه محصول">
                <OceanInput value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="شرح قابلیت‌ها و محدوده ارائه..." />
              </OceanField>
            </div>
          </div>
          <div className="flex justify-end">
            <OceanButton
              size="sm"
              variant="primary"
              disabled={!name.trim()}
              onClick={() => {
                const r = ext.createProduct({
                  sku,
                  name,
                  category,
                  unit,
                  basePriceToman: Number(basePrice) || 0,
                  defaultTaxPercent: Number(taxPct) || 10,
                  billingCycle: cycle,
                  description: desc,
                });
                if (r.ok) {
                  setSku('');
                  setName('');
                  setDesc('');
                }
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>ثبت در کاتالوگ</span>
            </OceanButton>
          </div>
        </OceanPanel>

        <OceanPanel className="xl:col-span-5 p-4 space-y-3">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <Tag className="w-4 h-4 text-[#2563EB]" />
            <span>دفترچه‌های قیمت و تعرفه‌ها (Pricebooks)</span>
          </h3>
          <OceanField label="تعرفه فعال برای محاسبه قیمت">
            <OceanSelect
              value={selectedPricebookId}
              onValueChange={setSelectedPricebookId}
              options={[
                { value: '', label: 'قیمت پایه (بدون تعرفه تخفیف)' },
                ...ext.pricebooks.map((pb) => ({
                  value: pb.id,
                  label: `${pb.name} (${toPersianDigits(pb.defaultDiscountPercent)}٪ تخفیف)`,
                })),
              ]}
            />
          </OceanField>
          <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-2">
            <p className="text-[12px] font-bold text-[var(--ocean-ink)]">ساخت دفترچه قیمت جدید</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <OceanInput value={pbName} onChange={(e) => setPbName(e.target.value)} placeholder="نام تعرفه..." />
              <OceanInput value={pbTier} onChange={(e) => setPbTier(e.target.value)} placeholder="سطح (VIP/B2B)" />
              <OceanInput type="number" value={pbDiscount} onChange={(e) => setPbDiscount(e.target.value)} placeholder="تخفیف ٪" dir="ltr" />
            </div>
            <OceanButton
              size="sm"
              variant="secondary"
              disabled={!pbName.trim()}
              onClick={() => {
                const r = ext.createPricebook({
                  name: pbName,
                  tierLabel: pbTier,
                  defaultDiscountPercent: Number(pbDiscount) || 0,
                  validUntil: '2027-03-20',
                });
                if (r.ok) setPbName('');
              }}
            >
              ثبت تعرفه قیمت
            </OceanButton>
          </div>
        </OceanPanel>
      </div>

      <OceanDataTable<CRMProduct>
        tableId="crm-products-table"
        rows={ext.products}
        columns={productColumns}
        searchPlaceholder="جستجو در نام یا کد SKU محصولات..."
        searchPredicate={(p, q) => `${p.sku} ${p.name} ${p.category}`.toLowerCase().includes(q.toLowerCase())}
        emptyTitle="محصولی در کاتالوگ ثبت نشده است"
        emptyDescription="محصولات و خدمات خود را ثبت کنید تا در پیشنهادهای فروش و سفارش‌ها انتخاب شوند."
      />
    </div>
  );
};

/* ==================== 2. Sales Orders Panel ==================== */

export const CrmSalesOrdersPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const [customerRef, setCustomerRef] = useState('');
  const [selectedProdId, setSelectedProdId] = useState(ext.products[0]?.id ?? '');
  const [qty, setQty] = useState('1');
  const [deliveryDate, setDeliveryDate] = useState('2026-12-15');
  const [notes, setNotes] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState(ext.salesOrders[0]?.id ?? '');

  const selectedProduct = ext.products.find((p) => p.id === selectedProdId);
  const selectedOrder = useMemo(
    () => ext.salesOrders.find((o) => o.id === selectedOrderId) ?? ext.salesOrders[0] ?? null,
    [ext.salesOrders, selectedOrderId]
  );

  const columns: OceanColumn<CRMSalesOrder>[] = [
    {
      id: 'num',
      label: 'شماره سفارش و مشتری',
      mandatory: true,
      sortable: true,
      sortValue: (o) => o.orderNumber,
      render: (o) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">
            <span className="font-mono text-[#2563EB] ml-1.5">{o.orderNumber}</span>
            {o.customerPartyReference}
          </p>
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">
            تاریخ: {o.orderDate} · {toPersianDigits(o.items.length)} ردیف
          </p>
        </div>
      ),
    },
    {
      id: 'total',
      label: 'مبلغ کل',
      sortable: true,
      sortValue: (o) => o.totalToman,
      render: (o) => <span className="tabular-nums font-bold">{formatToman(o.totalToman)}</span>,
    },
    {
      id: 'status',
      label: 'وضعیت',
      render: (o) => (
        <OceanStatusBadge
          tone={SALES_ORDER_STATUS_META[o.status].tone}
          label={SALES_ORDER_STATUS_META[o.status].label}
        />
      ),
    },
    {
      id: 'open',
      label: 'جزئیات',
      align: 'left',
      render: (o) => (
        <OceanButton
          size="sm"
          variant={selectedOrder?.id === o.id ? 'primary' : 'secondary'}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedOrderId(o.id);
          }}
        >
          مدیریت سفارش
        </OceanButton>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <OceanPanel className="p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <ShoppingBag className="w-4 h-4 text-[#2563EB]" />
          <span>ثبت سفارش فروش مستقیم از کاتالوگ محصولات</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <OceanField label="طرف سفارش (مشتری / شرکت)" required>
            <OceanInput value={customerRef} onChange={(e) => setCustomerRef(e.target.value)} placeholder="مثلاً شرکت فناوری صبا" />
          </OceanField>
          <OceanField label="انتخاب از کاتالوگ محصول">
            <OceanSelect
              value={selectedProdId}
              onValueChange={setSelectedProdId}
              options={ext.products.map((p) => ({
                value: p.id,
                label: `${p.name} (${formatToman(p.basePriceToman)})`,
              }))}
            />
          </OceanField>
          <OceanField label="تعداد">
            <OceanInput type="number" value={qty} onChange={(e) => setQty(e.target.value)} dir="ltr" />
          </OceanField>
          <OceanField label="تاریخ تحویل مورد انتظار">
            <OceanInput type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} dir="ltr" />
          </OceanField>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex-1 min-w-[220px]">
            <OceanInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="یادداشت تحویل یا شرایط سفارش..." />
          </div>
          <OceanButton
            size="sm"
            variant="primary"
            disabled={!customerRef.trim() || !selectedProduct}
            onClick={() => {
              if (!selectedProduct) return;
              const q = Math.max(1, Number(qty) || 1);
              const tax = Math.round((selectedProduct.basePriceToman * q * selectedProduct.defaultTaxPercent) / 100);
              const r = ext.createDirectSalesOrder({
                customerPartyReference: customerRef,
                opportunityId: crm.wsOpportunities[0]?.id ?? null,
                productId: selectedProduct.id,
                description: selectedProduct.name,
                quantity: q,
                unit: selectedProduct.unit,
                unitPriceToman: selectedProduct.basePriceToman,
                discountToman: 0,
                taxToman: tax,
                expectedDeliveryDate: deliveryDate,
                notes,
              });
              if (r.ok && r.id) {
                setSelectedOrderId(r.id);
                setCustomerRef('');
                setNotes('');
              }
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ثبت سفارش فروش</span>
          </OceanButton>
        </div>
      </OceanPanel>

      <OceanDataTable<CRMSalesOrder>
        tableId="crm-sales-orders-table"
        rows={ext.salesOrders}
        columns={columns}
        searchPlaceholder="جستجو در شماره سفارش یا مشتری..."
        searchPredicate={(o, q) => `${o.orderNumber} ${o.customerPartyReference}`.toLowerCase().includes(q.toLowerCase())}
        onRowClick={(o) => setSelectedOrderId(o.id)}
        emptyTitle="سفارش فروشی ثبت نشده است"
        emptyDescription="می‌توانید از روی پیشنهادهای فروش یا مستقیماً از کاتالوگ سفارش ثبت کنید."
      />

      {selectedOrder && (
        <OceanPanel className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
            <div>
              <h4 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">
                سفارش <span className="font-mono text-[#2563EB]">{selectedOrder.orderNumber}</span> — {selectedOrder.customerPartyReference}
              </h4>
              <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">{selectedOrder.notes}</p>
            </div>
            <OceanStatusBadge
              tone={SALES_ORDER_STATUS_META[selectedOrder.status].tone}
              label={SALES_ORDER_STATUS_META[selectedOrder.status].label}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(['confirmed', 'in_fulfillment', 'delivered', 'cancelled'] as CRMSalesOrderStatus[]).map((st) => (
              <OceanButton
                key={st}
                size="sm"
                variant={st === 'delivered' ? 'primary' : st === 'cancelled' ? 'danger' : 'secondary'}
                disabled={selectedOrder.status === st}
                onClick={() => ext.transitionSalesOrderStatus(selectedOrder.id, st)}
              >
                {SALES_ORDER_STATUS_META[st].label}
              </OceanButton>
            ))}
            <OceanButton
              size="sm"
              variant="secondary"
              onClick={() =>
                ext.createCustomerContract({
                  title: `قرارداد سفارش ${selectedOrder.orderNumber} — ${selectedOrder.customerPartyReference}`,
                  companyId: selectedOrder.companyId,
                  contactId: selectedOrder.contactId,
                  opportunityId: selectedOrder.opportunityId,
                  proposalId: selectedOrder.proposalId,
                  orderId: selectedOrder.id,
                  startDate: v2.today,
                  endDate: '2027-11-30',
                  contractValueToman: selectedOrder.totalToman,
                  termsSummary: `قرارداد اجرایی صادرشده بر اساس سفارش ${selectedOrder.orderNumber}.`,
                })
              }
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>تبدیل به قرارداد مشتری</span>
            </OceanButton>
          </div>
        </OceanPanel>
      )}
    </div>
  );
};

/* ==================== 3. Customer Contracts Panel ==================== */

export const CrmCustomerContractsPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const [title, setTitle] = useState('');
  const [companyId, setCompanyId] = useState(crm.wsActiveCompanies[0]?.id ?? '');
  const [contactId, setContactId] = useState(crm.wsActiveContacts[0]?.id ?? '');
  const [startDate, setStartDate] = useState(v2.today);
  const [endDate, setEndDate] = useState('2027-11-30');
  const [valueToman, setValueToman] = useState('60000000');
  const [terms, setTerms] = useState('');
  const [selectedContractId, setSelectedContractId] = useState(ext.contracts[0]?.id ?? '');
  const [signerName, setSignerName] = useState('');
  const [renewEnd, setRenewEnd] = useState('2027-12-30');

  const selectedContract = useMemo(
    () => ext.contracts.find((c) => c.id === selectedContractId) ?? ext.contracts[0] ?? null,
    [ext.contracts, selectedContractId]
  );

  const expiringCount = ext.contracts.filter((c) => c.status === 'expiring_soon').length;
  const activeCount = ext.contracts.filter((c) => c.status === 'active' || c.status === 'expiring_soon').length;

  const columns: OceanColumn<CRMCustomerContract>[] = [
    {
      id: 'title',
      label: 'شماره و عنوان قرارداد',
      mandatory: true,
      sortable: true,
      sortValue: (c) => c.contractNumber,
      render: (c) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">
            <span className="font-mono text-[#2563EB] ml-1.5">{c.contractNumber}</span>
            {c.title}
          </p>
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">
            بازه: {c.startDate} تا {c.endDate} · تمدیدها: {toPersianDigits(c.renewalCount)}
          </p>
        </div>
      ),
    },
    {
      id: 'val',
      label: 'ارزش قرارداد',
      sortable: true,
      sortValue: (c) => c.contractValueToman,
      render: (c) => <span className="tabular-nums font-bold">{formatToman(c.contractValueToman)}</span>,
    },
    {
      id: 'status',
      label: 'وضعیت',
      render: (c) => (
        <OceanStatusBadge
          tone={CONTRACT_STATUS_META[c.status].tone}
          label={CONTRACT_STATUS_META[c.status].label}
        />
      ),
    },
    {
      id: 'open',
      label: 'بررسی',
      align: 'left',
      render: (c) => (
        <OceanButton
          size="sm"
          variant={selectedContract?.id === c.id ? 'primary' : 'secondary'}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedContractId(c.id);
          }}
        >
          چرخه قرارداد
        </OceanButton>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <OceanWidget className="p-3 text-center">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">قراردادهای فعال</p>
          <p className="text-[19px] font-bold tabular-nums text-emerald-600">{toPersianDigits(activeCount)}</p>
        </OceanWidget>
        <OceanWidget className="p-3 text-center">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">نزدیک به انقضا (نیازمند تمدید)</p>
          <p className="text-[19px] font-bold tabular-nums text-amber-600">{toPersianDigits(expiringCount)}</p>
        </OceanWidget>
        <OceanWidget className="p-3 text-center">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">مجموع ارزش قراردادهای فعال</p>
          <p className="text-[18px] font-bold tabular-nums text-[#2563EB]">
            {formatToman(
              ext.contracts
                .filter((c) => c.status === 'active' || c.status === 'expiring_soon')
                .reduce((acc, c) => acc + c.contractValueToman, 0)
            )}
          </p>
        </OceanWidget>
      </div>

      <OceanPanel className="p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <FileCheck2 className="w-4 h-4 text-[#2563EB]" />
          <span>ثبت قرارداد جدید مشتری</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <OceanField label="عنوان قرارداد" required>
            <OceanInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً قرارداد پشتیبانی سالانه" />
          </OceanField>
          <OceanField label="شرکت طرف قرارداد">
            <OceanSelect
              value={companyId}
              onValueChange={setCompanyId}
              options={[
                { value: '', label: 'انتخاب شرکت...' },
                ...crm.wsActiveCompanies.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </OceanField>
          <OceanField label="مخاطب امضاکننده">
            <OceanSelect
              value={contactId}
              onValueChange={setContactId}
              options={[
                { value: '', label: 'انتخاب مخاطب...' },
                ...crm.wsActiveContacts.map((c) => ({ value: c.id, label: c.displayName })),
              ]}
            />
          </OceanField>
          <OceanField label="تاریخ شروع">
            <OceanInput type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} dir="ltr" />
          </OceanField>
          <OceanField label="تاریخ پایان">
            <OceanInput type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} dir="ltr" />
          </OceanField>
          <OceanField label="ارزش قرارداد (تومان)">
            <OceanInput type="number" value={valueToman} onChange={(e) => setValueToman(e.target.value)} dir="ltr" />
          </OceanField>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[240px]">
            <OceanInput value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="خلاصه تعهدات، سطح خدمات و شرایط تمدید..." />
          </div>
          <OceanButton
            size="sm"
            variant="primary"
            disabled={!title.trim()}
            onClick={() => {
              const r = ext.createCustomerContract({
                title,
                companyId: companyId || null,
                contactId: contactId || null,
                opportunityId: null,
                proposalId: null,
                orderId: null,
                startDate,
                endDate,
                contractValueToman: Number(valueToman) || 0,
                termsSummary: terms || 'قرارداد استاندارد خدمات و پشتیبانی مشتری.',
              });
              if (r.ok && r.id) {
                setSelectedContractId(r.id);
                setTitle('');
                setTerms('');
              }
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ثبت قرارداد</span>
          </OceanButton>
        </div>
      </OceanPanel>

      <OceanDataTable<CRMCustomerContract>
        tableId="crm-contracts-table"
        rows={ext.contracts}
        columns={columns}
        searchPlaceholder="جستجو در شماره یا عنوان قرارداد..."
        searchPredicate={(c, q) => `${c.contractNumber} ${c.title}`.toLowerCase().includes(q.toLowerCase())}
        onRowClick={(c) => setSelectedContractId(c.id)}
        emptyTitle="قراردادی ثبت نشده است"
        emptyDescription="قراردادهای مشتریان را ثبت کنید تا مهلت انقضا و تمدید آن‌ها پایش شود."
      />

      {selectedContract && (
        <OceanPanel className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--ocean-border-subtle)]">
            <div>
              <h4 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">
                <span className="font-mono text-[#2563EB] ml-1.5">{selectedContract.contractNumber}</span>
                {selectedContract.title}
              </h4>
              <p className="text-[12px] text-[var(--ocean-ink-secondary)] mt-1">{selectedContract.termsSummary}</p>
              <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
                امضاکننده مشتری: {selectedContract.signedByCustomerName ?? 'در انتظار امضا'} · تاریخ امضا: {selectedContract.signedAt ?? '—'}
              </p>
            </div>
            <OceanStatusBadge
              tone={CONTRACT_STATUS_META[selectedContract.status].tone}
              label={CONTRACT_STATUS_META[selectedContract.status].label}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex items-center gap-2">
              <OceanInput
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="نام نماینده امضاکننده مشتری..."
              />
              <OceanButton
                size="sm"
                variant="primary"
                disabled={selectedContract.status === 'active' || selectedContract.status === 'terminated'}
                onClick={() => {
                  ext.activateCustomerContract(selectedContract.id, signerName);
                  setSignerName('');
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>ثبت امضا و فعال‌سازی</span>
              </OceanButton>
            </div>

            <div className="flex items-center gap-2">
              <OceanInput type="date" value={renewEnd} onChange={(e) => setRenewEnd(e.target.value)} dir="ltr" />
              <OceanButton
                size="sm"
                variant="secondary"
                disabled={selectedContract.status === 'terminated' || selectedContract.status === 'renewed'}
                onClick={() => ext.renewCustomerContract(selectedContract.id, renewEnd)}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>تمدید قرارداد</span>
              </OceanButton>
              <OceanButton
                size="sm"
                variant="danger"
                disabled={selectedContract.status === 'terminated'}
                onClick={() => ext.terminateCustomerContract(selectedContract.id, 'خاتمه ثبت‌شده توسط مدیر حساب')}
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>خاتمه</span>
              </OceanButton>
            </div>
          </div>
        </OceanPanel>
      )}
    </div>
  );
};
