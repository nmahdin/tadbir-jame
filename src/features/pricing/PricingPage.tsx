import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Edit2,
  Info,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { CurrencyInput, Field, Input, Select, Textarea } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Modal } from '../../components/ui/Modal';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { PricingMatrixSkeleton, StatusText } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { useAdminStore } from '../../services/store';
import { resolveUnitPrice } from '../../domain/pricing';
import {
  buildAutoTierLadder,
  computeTierUnitPrice,
  validateQuantityTiers,
} from '../../domain/pricingTiers';
import { formatPersianNumber, formatToman, parseIntegerInput } from '../../domain/formatters';
import type {
  PriceList,
  PriceListStrategy,
  Product,
  QuantityPriceTier,
  SalesChannel,
  TierPricingMode,
} from '../../domain/types';

type PricingTab = 'selling' | 'tiers' | 'lists' | 'purchase';

const STRATEGY_LABELS: Record<PriceListStrategy, string> = {
  fixed_matrix: 'ماتریس قیمت ثابت برای هر کالا',
  percent_off_retail: 'درصد تخفیف خودکار از خرده‌فروشی',
  cost_plus_margin: 'بهای تمام‌شده + حاشیه سود درصدی',
};

export function PricingPage() {
  const {
    products,
    priceLists,
    parties,
    invoices,
    permissions,
    togglePermission,
    updateProductPricing,
    createPriceList,
    updatePriceList,
    deletePriceList,
    pushToast,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<PricingTab>('selling');
  const [refreshing, setRefreshing] = useState(false);

  // Edit product selling prices modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editRetail, setEditRetail] = useState(0);
  const [editPromo, setEditPromo] = useState(0);
  const [editListMap, setEditListMap] = useState<Record<string, number>>({});

  // Inline click-to-edit cell state when permissions.canEditPriceLists is open
  const [inlineCell, setInlineCell] = useState<{
    productId: string;
    field: 'retail' | 'promo' | string;
    draft: string;
  } | null>(null);

  const startInlineEdit = (productId: string, field: 'retail' | 'promo' | string, currentAmount: number) => {
    if (!permissions.canEditPriceLists) return;
    setInlineCell({
      productId,
      field,
      draft: currentAmount > 0 ? String(currentAmount) : '',
    });
  };

  const commitInlineEdit = () => {
    if (!inlineCell || !permissions.canEditPriceLists) {
      setInlineCell(null);
      return;
    }
    const parsed = parseIntegerInput(inlineCell.draft);
    const { productId, field } = inlineCell;
    setInlineCell(null);

    updateProductPricing(productId, (prev) => {
      if (field === 'retail') {
        if (parsed <= 0) return prev;
        return {
          ...prev,
          retailStandardPrice: parsed,
          promotionalPrice:
            prev.promotionalPrice && prev.promotionalPrice >= parsed ? null : prev.promotionalPrice,
        };
      }
      if (field === 'promo') {
        return {
          ...prev,
          promotionalPrice: parsed > 0 && parsed < prev.retailStandardPrice ? parsed : null,
        };
      }
      if (parsed <= 0) return prev;
      return {
        ...prev,
        wholesalePartnerPrices: {
          ...prev.wholesalePartnerPrices,
          [field]: parsed,
        },
      };
    });
  };

  // Interactive Price Source Simulator
  const [simProductId, setSimProductId] = useState(products[0]?.id ?? '');
  const [simChannel, setSimChannel] = useState<SalesChannel>('wholesale');
  const [simPartyId, setSimPartyId] = useState<string>('party-sepehr');
  const [simQty, setSimQty] = useState<number>(10);

  // Advanced Tiered Pricing Editor state
  const [tierProductId, setTierProductId] = useState(products[0]?.id ?? '');
  const tierProduct = useMemo(
    () => products.find((p) => p.id === tierProductId) ?? products[0] ?? null,
    [products, tierProductId]
  );
  const [draftTiers, setDraftTiers] = useState<QuantityPriceTier[]>(
    () => products[0]?.pricing.quantityTiers ?? []
  );

  const handleSelectTierProduct = (nextProdId: string) => {
    setTierProductId(nextProdId);
    const found = products.find((p) => p.id === nextProdId);
    setDraftTiers(found ? found.pricing.quantityTiers.map((t) => ({ ...t })) : []);
  };

  // Price List (Pricing Type) CRUD modal
  const [listModalOpen, setListModalOpen] = useState(false);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [plName, setPlName] = useState('');
  const [plCode, setPlCode] = useState('');
  const [plChannel, setPlChannel] = useState<SalesChannel>('wholesale');
  const [plStrategy, setPlStrategy] = useState<PriceListStrategy>('percent_off_retail');
  const [plDiscountPct, setPlDiscountPct] = useState(15);
  const [plMarkupPct, setPlMarkupPct] = useState(35);
  const [plPriority, setPlPriority] = useState(2);
  const [plDesc, setPlDesc] = useState('');

  const activeExtraPriceLists = useMemo(
    () => priceLists.filter((pl) => pl.id !== 'pl-retail-std' && pl.active),
    [priceLists]
  );

  const simResult = useMemo(() => {
    const product = products.find((p) => p.id === simProductId);
    if (!product) return null;
    const party = parties.find((p) => p.id === simPartyId) ?? null;
    return resolveUnitPrice({
      product,
      salesChannel: simChannel,
      quantity: simQty,
      party,
      priceLists,
    });
  }, [parties, priceLists, products, simChannel, simPartyId, simProductId, simQty]);

  const tierIssues = useMemo(
    () =>
      tierProduct
        ? validateQuantityTiers(draftTiers, tierProduct.pricing.retailStandardPrice)
        : [],
    [draftTiers, tierProduct]
  );

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setEditRetail(product.pricing.retailStandardPrice);
    setEditPromo(product.pricing.promotionalPrice ?? 0);
    const map: Record<string, number> = {};
    for (const pl of activeExtraPriceLists) {
      map[pl.id] = product.pricing.wholesalePartnerPrices[pl.id] ?? 0;
    }
    setEditListMap(map);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !permissions.canEditPriceLists) return;
    updateProductPricing(editingProduct.id, (prev) => ({
      ...prev,
      retailStandardPrice: editRetail > 0 ? editRetail : prev.retailStandardPrice,
      promotionalPrice: editPromo > 0 && editPromo < editRetail ? editPromo : null,
      wholesalePartnerPrices: {
        ...prev.wholesalePartnerPrices,
        ...editListMap,
      },
    }));
    setEditingProduct(null);
  };

  const handleSaveTiers = () => {
    if (!tierProduct || !permissions.canEditPriceLists) return;
    if (tierIssues.length > 0) {
      pushToast({
        tone: 'error',
        title: 'خطا در اعتبارسنجی پله‌های قیمت',
        description: tierIssues[0].message,
      });
      return;
    }
    const base = tierProduct.pricing.retailStandardPrice;
    const normalized = draftTiers.map((t) => ({
      ...t,
      unitPrice: computeTierUnitPrice(t, base),
    }));
    updateProductPricing(tierProduct.id, (prev) => ({
      ...prev,
      quantityTiers: normalized,
    }));
  };

  const openCreateListModal = () => {
    setEditingListId(null);
    setPlName('');
    setPlCode(`PL-CUSTOM-${priceLists.length + 1}`);
    setPlChannel('wholesale');
    setPlStrategy('percent_off_retail');
    setPlDiscountPct(15);
    setPlMarkupPct(35);
    setPlPriority(priceLists.length + 1);
    setPlDesc('');
    setListModalOpen(true);
  };

  const openEditListModal = (pl: PriceList) => {
    setEditingListId(pl.id);
    setPlName(pl.name);
    setPlCode(pl.code);
    setPlChannel(pl.channel);
    setPlStrategy(pl.strategy ?? 'fixed_matrix');
    setPlDiscountPct(pl.defaultDiscountPercent);
    setPlMarkupPct(pl.defaultMarkupPercent ?? 35);
    setPlPriority(pl.priority ?? 2);
    setPlDesc(pl.description);
    setListModalOpen(true);
  };

  const handleSavePriceList = () => {
    if (!plName.trim() || !plCode.trim()) return;
    if (editingListId) {
      updatePriceList(editingListId, {
        name: plName.trim(),
        code: plCode.trim().toUpperCase(),
        channel: plChannel,
        strategy: plStrategy,
        defaultDiscountPercent: plDiscountPct,
        defaultMarkupPercent: plMarkupPct,
        priority: plPriority,
        description: plDesc.trim(),
      });
    } else {
      createPriceList({
        name: plName.trim(),
        code: plCode.trim().toUpperCase(),
        channel: plChannel,
        strategy: plStrategy,
        defaultDiscountPercent: plDiscountPct,
        defaultMarkupPercent: plMarkupPct,
        priority: plPriority,
        description: plDesc.trim() || 'لیست قیمت سفارشی تعریف‌شده توسط مدیر قیمت‌گذاری',
        active: true,
      });
    }
    setListModalOpen(false);
  };

  const historicalIssuedSample = useMemo(
    () => invoices.find((inv) => inv.status === 'issued'),
    [invoices]
  );

  const triggerRefresh = () => {
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 380);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت قیمت‌گذاری چندسطحی و پلکانی"
        subtitle="تعریف انواع قیمت‌گذاری (ماتریس ثابت، تخفیف درصدی، بهای تمام‌شده + سود) و پیکربندی پیشرفته قیمت‌های پلکانی با کنترل همپوشانی"
        meta={`${formatPersianNumber(priceLists.length)} نوع قیمت‌گذاری · ${formatPersianNumber(
          products.reduce((s, p) => s + p.pricing.quantityTiers.length, 0)
        )} پله فعال`}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              loading={refreshing}
              icon={<RefreshCw className="w-4 h-4" />}
              onClick={triggerRefresh}
            >
              بروزرسانی ماتریس
            </Button>
            <Button
              variant={permissions.canEditPriceLists ? 'subtle' : 'secondary'}
              size="sm"
              icon={
                permissions.canEditPriceLists ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <Lock className="w-4 h-4" />
                )
              }
              onClick={() => togglePermission('canEditPriceLists')}
            >
              {permissions.canEditPriceLists ? 'ویرایش قیمت: باز' : 'ویرایش قیمت: قفل'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!permissions.canEditPriceLists}
              icon={<Plus className="w-4 h-4" />}
              onClick={openCreateListModal}
            >
              نوع قیمت‌گذاری جدید
            </Button>
          </>
        }
      />

      {/* Interactive Price Source Explainer / Simulator */}
      <section className="woodsy-card p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-[var(--tadbir-border-subtle)]">
          <Calculator className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
          <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
            پیش‌نمایش منطق تشخیص خودکار قیمت
          </h2>
          <span className="text-[12px] text-[var(--tadbir-text-muted)]">
            اولویت: توافق مشتری ← پله تعدادی ← لیست همکار ← فروش ویژه ← خرده‌فروشی استاندارد
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-3">
            <Field label="محصول" htmlFor="sim-prod">
              <Select id="sim-prod" value={simProductId} onChange={(e) => setSimProductId(e.target.value)}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="lg:col-span-2">
            <Field label="کانال فروش" htmlFor="sim-channel">
              <Select
                id="sim-channel"
                value={simChannel}
                onChange={(e) => setSimChannel(e.target.value as SalesChannel)}
              >
                <option value="retail">خرده‌فروشی</option>
                <option value="wholesale">عمده‌فروشی</option>
              </Select>
            </Field>
          </div>
          <div className="lg:col-span-3">
            <Field label="مشتری / فروشگاه" htmlFor="sim-party">
              <Select id="sim-party" value={simPartyId} onChange={(e) => setSimPartyId(e.target.value)}>
                <option value="">مشتری عمومی (بدون قرارداد)</option>
                {parties
                  .filter((p) => p.type !== 'supplier')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.priceListName})
                    </option>
                  ))}
              </Select>
            </Field>
          </div>
          <div className="lg:col-span-1">
            <Field label="تعداد" htmlFor="sim-qty">
              <Input
                id="sim-qty"
                type="number"
                min={1}
                value={simQty}
                onChange={(e) => setSimQty(Math.max(1, Number(e.target.value) || 1))}
              />
            </Field>
          </div>
          <div className="lg:col-span-3 bg-[var(--tadbir-glass-subtle)] border border-[#D4DFEE] rounded-xl px-3.5 py-2.5">
            {simResult && (
              <div>
                <p className="text-[11.5px] text-[var(--tadbir-text-primary)] font-medium">{simResult.sourceLabel}</p>
                <p className="text-[16px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-0.5">
                  {formatToman(simResult.unitPrice)}
                </p>
                <p className="text-[11.5px] text-[var(--tadbir-text-secondary)] mt-0.5 truncate" title={simResult.explanation}>
                  {simResult.explanation}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Pricing Tabs Container */}
      <div className="woodsy-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <AnimatedTabs<PricingTab>
            layoutId="pricing-matrix-tabs"
            activeId={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'selling', label: 'ماتریس قیمت‌های فروش' },
              {
                id: 'tiers',
                label: 'قیمت‌گذاری پلکانی پیشرفته',
                icon: <Layers className="w-3.5 h-3.5" />,
              },
              {
                id: 'lists',
                label: 'انواع قیمت‌گذاری و لیست‌ها',
                count: priceLists.length,
                icon: <Tag className="w-3.5 h-3.5" />,
              },
              { id: 'purchase', label: 'قیمت خرید و بهای انبار' },
            ]}
          />

          {historicalIssuedSample && (
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--tadbir-text-secondary)]">
              <Info className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)] shrink-0" />
              <span>
                فاکتورهای صادرشده (مانند{' '}
                <span className="font-mono text-[var(--tadbir-text-primary)]">{historicalIssuedSample.invoiceNumber}</span>)
                قفل قیمت دارند.
              </span>
            </div>
          )}
        </div>

        {refreshing ? (
          <PricingMatrixSkeleton />
        ) : (
          <AnimatedTabPanel tabKey={activeTab}>
            {/* TAB 1: Selling Matrix */}
            {activeTab === 'selling' && (
              <div>
                {permissions.canEditPriceLists && (
                  <div className="px-4 py-2.5 bg-[var(--tadbir-glass-subtle)] border-b border-[#E3E9F5] flex items-center justify-between gap-2 text-[12px] text-[var(--tadbir-primary-text)]">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Edit2 className="w-3.5 h-3.5" />
                      حالت ویرایش قیمت باز است — روی هر مبلغ کلیک کنید تا مستقیماً آن را ویرایش کرده و با Enter ذخیره نمایید.
                    </span>
                    <span className="text-[var(--tadbir-text-muted)] hidden sm:inline">Esc برای انصراف</span>
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-[12.5px]">
                    <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[11.5px] text-[var(--tadbir-text-secondary)]">
                      <tr>
                        <th className="py-3 px-3 text-right font-medium">محصول</th>
                        <th className="py-3 px-2.5 text-left font-medium whitespace-nowrap">خرده‌فروشی</th>
                        <th className="py-3 px-2.5 text-left font-medium whitespace-nowrap">فروش ویژه</th>
                        {activeExtraPriceLists.slice(0, 3).map((pl) => (
                          <th key={pl.id} className="py-3 px-2.5 text-left font-medium whitespace-nowrap">
                            {pl.name}
                          </th>
                        ))}
                        <th className="py-3 px-2.5 text-right font-medium whitespace-nowrap">پله تعدادی</th>
                        <th className="py-3 px-3 text-left font-medium whitespace-nowrap">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                      {products.map((product) => {
                        const isEditingRetail =
                          inlineCell?.productId === product.id && inlineCell.field === 'retail';
                        const isEditingPromo =
                          inlineCell?.productId === product.id && inlineCell.field === 'promo';

                        return (
                          <tr key={product.id} className="h-[58px] hover:bg-[var(--tadbir-glass-subtle)]">
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-2.5 min-w-[168px]">
                                <ProductThumb src={product.imageUrl} alt={product.name} size="sm" />
                                <div className="min-w-0">
                                  <p className="font-medium text-[var(--tadbir-text-primary)] truncate max-w-[175px]">
                                    {product.name}
                                  </p>
                                  <p className="text-[11px] font-mono text-[var(--tadbir-text-muted)]">{product.sku}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-2.5 text-left tabular-nums font-medium text-[var(--tadbir-text-primary)] whitespace-nowrap">
                              {isEditingRetail ? (
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  dir="ltr"
                                  autoFocus
                                  aria-label={`ویرایش سریع قیمت خرده‌فروشی ${product.name}`}
                                  value={inlineCell.draft}
                                  onChange={(e) =>
                                    setInlineCell((prev) => (prev ? { ...prev, draft: e.target.value } : null))
                                  }
                                  onBlur={commitInlineEdit}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      commitInlineEdit();
                                    } else if (e.key === 'Escape') {
                                      setInlineCell(null);
                                    }
                                  }}
                                  className="w-28 h-8 px-2 rounded-lg border-2 border-[var(--tadbir-primary)] bg-[var(--tadbir-surface)] text-left text-[12.5px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums focus:outline-none"
                                />
                              ) : permissions.canEditPriceLists ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    startInlineEdit(product.id, 'retail', product.pricing.retailStandardPrice)
                                  }
                                  title="کلیک برای ویرایش مستقیم قیمت"
                                  aria-label={`ویرایش قیمت خرده‌فروشی ${product.name}`}
                                  className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg hover:bg-[#EEF2FA] hover:text-[var(--tadbir-primary-text)] border border-transparent hover:border-[#D4DFEE] transition-colors cursor-pointer"
                                >
                                  <span>{formatToman(product.pricing.retailStandardPrice)}</span>
                                </button>
                              ) : (
                                formatToman(product.pricing.retailStandardPrice)
                              )}
                            </td>
                            <td className="px-2.5 text-left tabular-nums whitespace-nowrap">
                              {isEditingPromo ? (
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  dir="ltr"
                                  autoFocus
                                  placeholder="۰ = حذف"
                                  aria-label={`ویرایش سریع قیمت فروش ویژه ${product.name}`}
                                  value={inlineCell.draft}
                                  onChange={(e) =>
                                    setInlineCell((prev) => (prev ? { ...prev, draft: e.target.value } : null))
                                  }
                                  onBlur={commitInlineEdit}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      commitInlineEdit();
                                    } else if (e.key === 'Escape') {
                                      setInlineCell(null);
                                    }
                                  }}
                                  className="w-28 h-8 px-2 rounded-lg border-2 border-[#1D7A56] bg-[var(--tadbir-surface)] text-left text-[12.5px] font-semibold text-[var(--tadbir-success-fg)] tabular-nums focus:outline-none"
                                />
                              ) : permissions.canEditPriceLists ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    startInlineEdit(product.id, 'promo', product.pricing.promotionalPrice ?? 0)
                                  }
                                  title="کلیک برای ویرایش قیمت فروش ویژه"
                                  aria-label={`ویرایش قیمت فروش ویژه ${product.name}`}
                                  className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg hover:bg-[#ECF7F2] border border-transparent hover:border-[#C2E4D4] transition-colors cursor-pointer"
                                >
                                  {product.pricing.promotionalPrice ? (
                                    <span className="text-[var(--tadbir-success-fg)] font-medium">
                                      {formatToman(product.pricing.promotionalPrice)}
                                    </span>
                                  ) : (
                                    <span className="text-[#9AA3B5] text-[11.5px]">+ تعیین</span>
                                  )}
                                </button>
                              ) : product.pricing.promotionalPrice ? (
                                <span className="text-[var(--tadbir-success-fg)] font-medium">
                                  {formatToman(product.pricing.promotionalPrice)}
                                </span>
                              ) : (
                                <span className="text-[#9AA3B5]">—</span>
                              )}
                            </td>
                            {activeExtraPriceLists.slice(0, 3).map((pl) => {
                              const explicit = product.pricing.wholesalePartnerPrices[pl.id];
                              const computed =
                                explicit ??
                                (pl.strategy === 'cost_plus_margin'
                                  ? Math.round(
                                      product.pricing.averageInventoryValuation *
                                        (1 + (pl.defaultMarkupPercent ?? 30) / 100)
                                    )
                                  : Math.round(
                                      product.pricing.retailStandardPrice *
                                        (1 - (pl.defaultDiscountPercent ?? 10) / 100)
                                    ));
                              const isEditingList =
                                inlineCell?.productId === product.id && inlineCell.field === pl.id;

                              return (
                                <td
                                  key={pl.id}
                                  className="px-2.5 text-left tabular-nums text-[var(--tadbir-text-secondary)] whitespace-nowrap"
                                >
                                  {isEditingList ? (
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      dir="ltr"
                                      autoFocus
                                      aria-label={`ویرایش قیمت ${pl.name} برای ${product.name}`}
                                      value={inlineCell.draft}
                                      onChange={(e) =>
                                        setInlineCell((prev) =>
                                          prev ? { ...prev, draft: e.target.value } : null
                                        )
                                      }
                                      onBlur={commitInlineEdit}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          commitInlineEdit();
                                        } else if (e.key === 'Escape') {
                                          setInlineCell(null);
                                        }
                                      }}
                                      className="w-28 h-8 px-2 rounded-lg border-2 border-[var(--tadbir-primary)] bg-[var(--tadbir-surface)] text-left text-[12.5px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums focus:outline-none"
                                    />
                                  ) : permissions.canEditPriceLists ? (
                                    <button
                                      type="button"
                                      onClick={() => startInlineEdit(product.id, pl.id, computed)}
                                      title={`کلیک برای ویرایش قیمت ${pl.name}`}
                                      aria-label={`ویرایش قیمت ${pl.name} برای ${product.name}`}
                                      className="inline-flex items-center px-1.5 py-1 rounded-lg hover:bg-[#EEF2FA] hover:text-[var(--tadbir-primary-text)] border border-transparent hover:border-[#D4DFEE] transition-colors cursor-pointer"
                                    >
                                      {formatToman(computed)}
                                    </button>
                                  ) : (
                                    formatToman(computed)
                                  )}
                                </td>
                              );
                            })}
                        <td className="px-2.5 text-[11.5px] text-[var(--tadbir-text-secondary)] whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectTierProduct(product.id);
                              setActiveTab('tiers');
                            }}
                            className="text-[var(--tadbir-primary-text)] hover:underline cursor-pointer tabular-nums"
                          >
                            {product.pricing.quantityTiers.length > 0
                              ? `${formatPersianNumber(product.pricing.quantityTiers.length)} پله`
                              : '+ پله'}
                          </button>
                        </td>
                        <td className="px-3 text-left whitespace-nowrap">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={!permissions.canEditPriceLists}
                            icon={
                              permissions.canEditPriceLists ? (
                                <Edit2 className="w-3.5 h-3.5" />
                              ) : (
                                <Lock className="w-3.5 h-3.5" />
                              )
                            }
                            onClick={() => openEditModal(product)}
                          >
                            ویرایش
                          </Button>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 2: Advanced Tiered Pricing Engine */}
            {activeTab === 'tiers' && tierProduct && (
              <div className="p-5 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[var(--tadbir-border-subtle)]">
                  <div className="flex flex-col sm:flex-row sm:items-end gap-3 flex-1">
                    <div className="sm:w-80">
                      <Field label="انتخاب محصول برای تنظیم پله‌های قیمت">
                        <CustomSelect
                          value={tierProduct.id}
                          onChange={handleSelectTierProduct}
                          options={products.map((p) => ({
                            value: p.id,
                            label: p.name,
                            description: `${p.sku} · خرده‌فروشی ${formatToman(
                              p.pricing.retailStandardPrice
                            )}`,
                          }))}
                        />
                      </Field>
                    </div>
                    <div className="text-[12.5px] text-[var(--tadbir-text-secondary)] pb-2 tabular-nums">
                      قیمت پایه:{' '}
                      <strong className="text-[var(--tadbir-text-primary)]">
                        {formatToman(tierProduct.pricing.retailStandardPrice)}
                      </strong>{' '}
                      · بهای تمام‌شده:{' '}
                      <strong className="text-[var(--tadbir-primary-text)]">
                        {formatToman(tierProduct.pricing.averageInventoryValuation)}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!permissions.canEditPriceLists}
                      icon={<Sparkles className="w-3.5 h-3.5" />}
                      onClick={() =>
                        setDraftTiers(
                          buildAutoTierLadder(
                            tierProduct.pricing.retailStandardPrice,
                            'wholesale'
                          )
                        )
                      }
                    >
                      ساخت خودکار ۳ پله عمده
                    </Button>
                    <Button
                      variant="subtle"
                      size="sm"
                      disabled={!permissions.canEditPriceLists}
                      icon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() => {
                        const lastMax = draftTiers.reduce(
                          (m, t) => Math.max(m, t.maxQty ?? t.minQty + 4),
                          1
                        );
                        const nextMin = Math.max(2, lastMax + 1);
                        setDraftTiers((prev) => [
                          ...prev,
                          {
                            id: `tier-${Date.now().toString(36)}`,
                            minQty: nextMin,
                            maxQty: nextMin + 9,
                            pricingMode: 'percent_discount',
                            value: 12,
                            unitPrice: computeTierUnitPrice(
                              { pricingMode: 'percent_discount', value: 12, unitPrice: 0 },
                              tierProduct.pricing.retailStandardPrice
                            ),
                            channel: 'wholesale',
                            priceListId: null,
                            active: true,
                            label: `سفارش ${formatPersianNumber(nextMin)} تا ${formatPersianNumber(
                              nextMin + 9
                            )} عدد`,
                          },
                        ]);
                      }}
                    >
                      افزودن پله جدید
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!permissions.canEditPriceLists || tierIssues.length > 0}
                      onClick={handleSaveTiers}
                    >
                      ذخیره پله‌های محصول
                    </Button>
                  </div>
                </div>

                {tierIssues.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] space-y-1">
                    {tierIssues.map((iss, idx) => (
                      <p
                        key={idx}
                        className="text-[12.5px] text-[var(--tadbir-error-fg)] flex items-center gap-2"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{iss.message}</span>
                      </p>
                    ))}
                  </div>
                )}

                {draftTiers.length === 0 ? (
                  <div className="py-10 text-center text-[13px] text-[var(--tadbir-text-muted)]">
                    هیچ پله قیمت تعدادی برای این محصول ثبت نشده است. از دکمه «ساخت خودکار ۳ پله عمده» یا «افزودن پله جدید» استفاده کنید.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {draftTiers.map((tier, idx) => {
                      const mode: TierPricingMode = tier.pricingMode ?? 'fixed_price';
                      const effectivePrice = computeTierUnitPrice(
                        tier,
                        tierProduct.pricing.retailStandardPrice
                      );
                      const marginPct =
                        effectivePrice > 0
                          ? Math.round(
                              ((effectivePrice - tierProduct.pricing.averageInventoryValuation) /
                                effectivePrice) *
                                100
                            )
                          : 0;
                      return (
                        <div
                          key={tier.id ?? idx}
                          className={`p-4 rounded-2xl border transition-colors ${
                            tier.active === false
                              ? 'bg-[var(--tadbir-glass-subtle)] border-[var(--tadbir-border-subtle)] opacity-70'
                              : 'bg-[var(--tadbir-surface)] border-[var(--tadbir-control-border)]'
                          }`}
                        >
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                            <div className="md:col-span-2">
                              <Field label="حداقل تعداد">
                                <Input
                                  type="number"
                                  dir="ltr"
                                  min={2}
                                  value={tier.minQty}
                                  onChange={(e) => {
                                    const v = Math.max(2, Number(e.target.value) || 2);
                                    setDraftTiers((prev) =>
                                      prev.map((t, i) => (i === idx ? { ...t, minQty: v } : t))
                                    );
                                  }}
                                />
                              </Field>
                            </div>
                            <div className="md:col-span-2">
                              <Field label="حداکثر (خالی=نامحدود)">
                                <Input
                                  type="number"
                                  dir="ltr"
                                  placeholder="نامحدود"
                                  value={tier.maxQty ?? ''}
                                  onChange={(e) => {
                                    const raw = e.target.value.trim();
                                    const v = raw === '' ? null : Math.max(2, Number(raw) || 2);
                                    setDraftTiers((prev) =>
                                      prev.map((t, i) => (i === idx ? { ...t, maxQty: v } : t))
                                    );
                                  }}
                                />
                              </Field>
                            </div>
                            <div className="md:col-span-3">
                              <Field label="نحوه محاسبه پله">
                                <CustomSelect
                                  size="sm"
                                  value={mode}
                                  onChange={(nextMode) =>
                                    setDraftTiers((prev) =>
                                      prev.map((t, i) =>
                                        i === idx
                                          ? {
                                              ...t,
                                              pricingMode: nextMode as TierPricingMode,
                                              value:
                                                nextMode === 'percent_discount'
                                                  ? 15
                                                  : nextMode === 'amount_discount'
                                                    ? 100_000
                                                    : effectivePrice,
                                            }
                                          : t
                                      )
                                    )
                                  }
                                  options={[
                                    { value: 'fixed_price', label: 'قیمت ثابت واحد (تومان)' },
                                    { value: 'percent_discount', label: 'درصد تخفیف از پایه (٪)' },
                                    { value: 'amount_discount', label: 'کسر مبلغ ثابت (تومان)' },
                                  ]}
                                />
                              </Field>
                            </div>
                            <div className="md:col-span-2">
                              <Field
                                label={
                                  mode === 'percent_discount' ? 'درصد تخفیف' : 'مقدار (تومان)'
                                }
                              >
                                {mode === 'percent_discount' ? (
                                  <Input
                                    type="number"
                                    dir="ltr"
                                    min={1}
                                    max={90}
                                    value={tier.value ?? 10}
                                    onChange={(e) => {
                                      const val = Math.min(90, Math.max(0, Number(e.target.value) || 0));
                                      setDraftTiers((prev) =>
                                        prev.map((t, i) => (i === idx ? { ...t, value: val } : t))
                                      );
                                    }}
                                  />
                                ) : (
                                  <CurrencyInput
                                    value={tier.value ?? tier.unitPrice}
                                    onChange={(val) =>
                                      setDraftTiers((prev) =>
                                        prev.map((t, i) =>
                                          i === idx ? { ...t, value: val, unitPrice: val } : t
                                        )
                                      )
                                    }
                                  />
                                )}
                              </Field>
                            </div>
                            <div className="md:col-span-3">
                              <Field label="کانال هدف">
                                <CustomSelect
                                  size="sm"
                                  value={tier.channel}
                                  onChange={(ch) =>
                                    setDraftTiers((prev) =>
                                      prev.map((t, i) =>
                                        i === idx
                                          ? { ...t, channel: ch as QuantityPriceTier['channel'] }
                                          : t
                                      )
                                    )
                                  }
                                  options={[
                                    { value: 'wholesale', label: 'عمده‌فروشی / همکاران' },
                                    { value: 'retail', label: 'خرده‌فروشی' },
                                    { value: 'all', label: 'همه کانال‌ها' },
                                  ]}
                                />
                              </Field>
                            </div>
                          </div>

                          <div className="mt-3 pt-3 border-t border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-3">
                              <Input
                                aria-label="برچسب نمایشی پله"
                                value={tier.label}
                                onChange={(e) =>
                                  setDraftTiers((prev) =>
                                    prev.map((t, i) =>
                                      i === idx ? { ...t, label: e.target.value } : t
                                    )
                                  )
                                }
                                placeholder="عنوان پله..."
                                className="h-8 w-52 text-[12px]"
                              />
                              <JalaliDatePicker
                                size="sm"
                                clearable
                                placeholder="اعتبار تا تاریخ..."
                                value={tier.validUntilJalali ?? ''}
                                onChange={(d) =>
                                  setDraftTiers((prev) =>
                                    prev.map((t, i) =>
                                      i === idx ? { ...t, validUntilJalali: d || undefined } : t
                                    )
                                  )
                                }
                                className="w-44"
                              />
                            </div>

                            <div className="flex items-center gap-4">
                              <div className="text-left text-[12.5px] tabular-nums">
                                <span className="text-[var(--tadbir-text-muted)]">قیمت نهایی واحد: </span>
                                <strong className="text-[var(--tadbir-text-primary)]">
                                  {formatToman(effectivePrice)}
                                </strong>
                                <span
                                  className={`mr-2 font-semibold ${
                                    marginPct >= 20 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
                                  }`}
                                >
                                  (حاشیه سود {formatPersianNumber(marginPct)}٪)
                                </span>
                              </div>
                              <ToggleSwitch
                                checked={tier.active !== false}
                                ariaLabel={`فعال‌سازی پله ${idx + 1}`}
                                onChange={(checked) =>
                                  setDraftTiers((prev) =>
                                    prev.map((t, i) => (i === idx ? { ...t, active: checked } : t))
                                  )
                                }
                              />
                              <button
                                type="button"
                                aria-label="حذف پله"
                                onClick={() =>
                                  setDraftTiers((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="p-1.5 rounded-lg text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Pricing Types & Price Lists CRUD */}
            {activeTab === 'lists' && (
              <div className="divide-y divide-[var(--tadbir-border-subtle)]">
                {priceLists.map((pl) => {
                  const isBase = [
                    'pl-retail-std',
                    'pl-wholesale-gold',
                    'pl-wholesale-silver',
                  ].includes(pl.id);
                  return (
                    <div
                      key={pl.id}
                      className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--tadbir-glass-subtle)]"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[14.5px] text-[var(--tadbir-text-primary)]">
                            {pl.name}
                          </span>
                          <span className="text-[var(--tadbir-text-disabled)]">·</span>
                          <span className="font-mono text-[12px] text-[var(--tadbir-text-muted)]">{pl.code}</span>
                          <span className="text-[var(--tadbir-text-disabled)]">·</span>
                          <span className="text-[12.5px] text-[var(--tadbir-primary-text)] font-medium">
                            {STRATEGY_LABELS[pl.strategy ?? 'fixed_matrix']}
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] mt-1">{pl.description}</p>
                        <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
                          کانال: {pl.channel === 'wholesale' ? 'عمده‌فروشی' : 'خرده‌فروشی'} ·
                          {pl.strategy === 'cost_plus_margin'
                            ? ` سود پایه: ${formatPersianNumber(pl.defaultMarkupPercent ?? 30)}٪ روی بهای تمام‌شده`
                            : ` تخفیف پایه: ${formatPersianNumber(pl.defaultDiscountPercent)}٪`}{' '}
                          · {formatPersianNumber(pl.assignedPartiesCount)} طرف حساب متصل
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <StatusText
                          tone={pl.active ? 'success' : 'neutral'}
                          label={pl.active ? 'فعال' : 'غیرفعال'}
                        />
                        <ToggleSwitch
                          checked={pl.active}
                          disabled={!permissions.canEditPriceLists}
                          ariaLabel={`تغییر وضعیت ${pl.name}`}
                          onChange={(checked) => updatePriceList(pl.id, { active: checked })}
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={!permissions.canEditPriceLists}
                          icon={<Edit2 className="w-3.5 h-3.5" />}
                          onClick={() => openEditListModal(pl)}
                        >
                          ویرایش
                        </Button>
                        {!isBase && (
                          <button
                            type="button"
                            disabled={!permissions.canEditPriceLists}
                            aria-label={`حذف ${pl.name}`}
                            onClick={() => {
                              const res = deletePriceList(pl.id);
                              if (!res.ok && res.error) {
                                pushToast({ tone: 'error', title: res.error });
                              }
                            }}
                            className="p-1.5 rounded-lg text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB 4: Purchase-Side & Inventory Valuation */}
            {activeTab === 'purchase' && (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
                    <tr>
                      <th className="py-3 px-4 text-right font-medium">محصول</th>
                      <th className="py-3 px-4 text-left font-medium">آخرین قیمت خرید</th>
                      <th className="py-3 px-4 text-left font-medium">میانگین ارزیابی انبار</th>
                      <th className="py-3 px-4 text-right font-medium">تأمین‌کنندگان ثبت‌شده</th>
                      <th className="py-3 px-4 text-left font-medium">حاشیه سود خرده‌فروشی</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                    {products.map((product) => {
                      const retail = product.pricing.retailStandardPrice;
                      const cost = product.pricing.averageInventoryValuation;
                      const marginPct = retail > 0 ? Math.round(((retail - cost) / retail) * 100) : 0;
                      return (
                        <tr key={product.id} className="h-[60px] hover:bg-[var(--tadbir-glass-subtle)]">
                          <td className="px-4">
                            <p className="font-medium text-[var(--tadbir-text-primary)]">{product.name}</p>
                            <p className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)]">{product.sku}</p>
                          </td>
                          <td className="px-4 text-left tabular-nums font-medium text-[var(--tadbir-text-primary)] whitespace-nowrap">
                            {formatToman(product.pricing.lastPurchasePrice)}
                          </td>
                          <td className="px-4 text-left tabular-nums text-[var(--tadbir-text-secondary)] whitespace-nowrap">
                            {formatToman(product.pricing.averageInventoryValuation)}
                          </td>
                          <td className="px-4 text-[12.5px] text-[var(--tadbir-text-secondary)]">
                            {product.pricing.supplierPrices.map((sp) => (
                              <div key={sp.supplierId} className="tabular-nums">
                                {sp.supplierName}: <strong>{formatToman(sp.unitCost)}</strong> (تحویل{' '}
                                {formatPersianNumber(sp.leadTimeDays)} روز)
                              </div>
                            ))}
                          </td>
                          <td className="px-4 text-left tabular-nums font-semibold text-[var(--tadbir-success-fg)] whitespace-nowrap">
                            {formatPersianNumber(marginPct)}٪
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </AnimatedTabPanel>
        )}
      </div>

      {/* Edit Product Selling Price Modal */}
      <Modal
        open={Boolean(editingProduct)}
        onClose={() => setEditingProduct(null)}
        title={editingProduct ? `ویرایش قیمت‌های ${editingProduct.name}` : ''}
        subtitle="ذخیره تغییرات صرفاً برای فاکتورهای آتی اعمال می‌شود و قیمت فاکتورهای صادرشده قبلی ثابت می‌ماند."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingProduct(null)}>
              انصراف
            </Button>
            <Button variant="primary" type="submit" form="edit-pricing-form">
              ذخیره قیمت‌های جدید
            </Button>
          </>
        }
      >
        <form id="edit-pricing-form" onSubmit={handleSaveEdit} className="space-y-4">
          <Field label="قیمت خرده‌فروشی استاندارد" htmlFor="ep-retail" required>
            <CurrencyInput id="ep-retail" value={editRetail} onChange={setEditRetail} />
          </Field>
          <Field
            label="قیمت فروش ویژه (اختیاری)"
            htmlFor="ep-promo"
            helperText="برای غیرفعال کردن فروش ویژه، مقدار را خالی یا صفر بگذارید."
          >
            <CurrencyInput id="ep-promo" value={editPromo} onChange={setEditPromo} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {activeExtraPriceLists.map((pl) => (
              <Field key={pl.id} label={pl.name} htmlFor={`ep-${pl.id}`}>
                <CurrencyInput
                  id={`ep-${pl.id}`}
                  value={editListMap[pl.id] ?? 0}
                  onChange={(v) => setEditListMap((prev) => ({ ...prev, [pl.id]: v }))}
                />
              </Field>
            ))}
          </div>
        </form>
      </Modal>

      {/* Create / Edit Pricing Type (Price List) Modal */}
      <Modal
        open={listModalOpen}
        onClose={() => setListModalOpen(false)}
        title={editingListId ? 'ویرایش نوع قیمت‌گذاری' : 'تعریف نوع قیمت‌گذاری جدید'}
        subtitle="می‌توانید لیست قیمت ثابت، تخفیف درصدی از خرده‌فروشی یا قیمت‌گذاری مبتنی بر بهای تمام‌شده + حاشیه سود تعریف کنید."
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" size="sm" onClick={() => setListModalOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={handleSavePriceList}>
              {editingListId ? 'ذخیره تغییرات' : 'ایجاد نوع قیمت‌گذاری'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="عنوان نوع قیمت‌گذاری" required>
              <Input
                value={plName}
                onChange={(e) => setPlName(e.target.value)}
                placeholder="مثلاً: تعرفه مهدکودک‌ها و مدارس"
              />
            </Field>
            <Field label="کد یکتا (انگلیسی)" required>
              <Input
                dir="ltr"
                value={plCode}
                onChange={(e) => setPlCode(e.target.value)}
                placeholder="PL-SCHOOL"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="کانال فروش">
              <CustomSelect
                value={plChannel}
                onChange={(v) => setPlChannel(v as SalesChannel)}
                options={[
                  { value: 'wholesale', label: 'عمده‌فروشی / همکاران' },
                  { value: 'retail', label: 'خرده‌فروشی' },
                ]}
              />
            </Field>
            <Field label="الگوی محاسبه قیمت">
              <CustomSelect
                value={plStrategy}
                onChange={(v) => setPlStrategy(v as PriceListStrategy)}
                options={[
                  { value: 'fixed_matrix', label: 'ماتریس قیمت ثابت' },
                  { value: 'percent_off_retail', label: 'درصد تخفیف از خرده‌فروشی' },
                  { value: 'cost_plus_margin', label: 'بهای تمام‌شده + درصد سود' },
                ]}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {plStrategy === 'cost_plus_margin' ? (
              <Field label="درصد سود روی بهای تمام‌شده (٪)">
                <Input
                  type="number"
                  dir="ltr"
                  min={5}
                  max={200}
                  value={plMarkupPct}
                  onChange={(e) => setPlMarkupPct(Number(e.target.value) || 0)}
                />
              </Field>
            ) : (
              <Field label="درصد تخفیف پایه نسبت به خرده‌فروشی (٪)">
                <Input
                  type="number"
                  dir="ltr"
                  min={0}
                  max={80}
                  value={plDiscountPct}
                  onChange={(e) => setPlDiscountPct(Number(e.target.value) || 0)}
                />
              </Field>
            )}
            <Field label="اولویت اعمال (۱ = بالاترین)">
              <Input
                type="number"
                dir="ltr"
                min={1}
                max={10}
                value={plPriority}
                onChange={(e) => setPlPriority(Number(e.target.value) || 1)}
              />
            </Field>
          </div>

          <Field label="توضیحات و شرایط اعمال">
            <Textarea
              value={plDesc}
              onChange={(e) => setPlDesc(e.target.value)}
              placeholder="شرح مشتریان واجد شرایط برای این نوع قیمت‌گذاری..."
              className="min-h-[70px]"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
