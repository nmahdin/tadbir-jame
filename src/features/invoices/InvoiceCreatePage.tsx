import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  Info,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  UserPlus,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Combobox } from '../../components/ui/Combobox';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { CurrencyInput, Field, Textarea } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { useAdminStore } from '../../services/store';
import { resolvePriceByMode } from '../../domain/phase8Engines';
import {
  calculateInvoiceTotals,
  calculateLineItem,
  computeProductStockSummary,
} from '../../domain/invoice';
import { formatPersianNumber, formatToman, parseIntegerInput } from '../../domain/formatters';
import { addJalaliDays } from '../../domain/jalali';
import {
  applyVariantPriceDelta,
  findMatchingInvoiceLineIndex,
  formatVariantDisplayLabel,
  getActiveProductVariants,
  pickNextUnusedVariant,
  resolveLineAvailableStock,
} from '../../domain/productVariants';
import { SILK_EASE } from '../../components/ui/motionPresets';
import type {
  DiscountMode,
  InvoiceLineItem,
  InvoicePricingMode,
  Party,
  Product,
  ProductVariant,
  SalesChannel,
} from '../../domain/types';
import {
  InvoiceReviewModal,
  QuickCreateCustomerModal,
  RecordPaymentModal,
} from './InvoiceModals';

export function InvoiceCreatePage() {
  const { id: routeInvoiceId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const draftIdParam = searchParams.get('draft');

  const {
    products,
    parties,
    priceLists,
    warehouses,
    stocks,
    invoices,
    permissions,
    saveDraftInvoice,
    saveProformaInvoice,
    issueInvoice,
    updateIssuedInvoice,
    recordInvoicePayment,
    quickCreateParty,
  } = useAdminStore();

  const editingIssuedInvoice = useMemo(
    () =>
      routeInvoiceId
        ? invoices.find((inv) => inv.id === routeInvoiceId && inv.status === 'issued') ?? null
        : null,
    [routeInvoiceId, invoices]
  );

  const existingDraft = useMemo(() => {
    const targetId = draftIdParam ?? routeInvoiceId;
    return targetId
      ? invoices.find(
          (inv) => inv.id === targetId && (inv.status === 'draft' || inv.status === 'proforma')
        ) ?? null
      : null;
  }, [draftIdParam, routeInvoiceId, invoices]);

  const initialSource = editingIssuedInvoice ?? existingDraft;
  const isEditingIssued = Boolean(editingIssuedInvoice);

  const [editingId, setEditingId] = useState<string | undefined>(initialSource?.id);
  const [salesChannel, setSalesChannel] = useState<SalesChannel>(
    initialSource?.salesChannel ?? 'wholesale'
  );
  const [selectedPartyId, setSelectedPartyId] = useState<string | null>(
    initialSource?.partyId ?? null
  );
  const [defaultWarehouseId, setDefaultWarehouseId] = useState<string>(
    initialSource?.warehouseId ?? warehouses[0]?.id ?? 'wh-central'
  );
  const [issueDateJalali, setIssueDateJalali] = useState<string>(
    initialSource?.issueDateJalali ?? '۱۴۰۴/۰۸/۲۱'
  );
  const [dueDateJalali, setDueDateJalali] = useState<string>(
    initialSource?.dueDateJalali ?? '۱۴۰۴/۰۹/۰۵'
  );
  const [proformaValidUntilJalali, setProformaValidUntilJalali] = useState<string>(
    initialSource?.proformaValidUntilJalali ?? addJalaliDays(initialSource?.issueDateJalali ?? '۱۴۰۴/۰۸/۲۱', 7)
  );
  const [items, setItems] = useState<InvoiceLineItem[]>(initialSource?.items ?? []);
  const [invoiceDiscountMode, setInvoiceDiscountMode] = useState<DiscountMode>(
    initialSource?.invoiceDiscountMode ?? 'amount'
  );
  const [invoiceDiscountValue, setInvoiceDiscountValue] = useState<number>(
    initialSource?.invoiceDiscountValue ?? 0
  );
  const [notes, setNotes] = useState<string>(initialSource?.notes ?? '');
  const [deductStockOnIssue, setDeductStockOnIssue] = useState<boolean>(
    initialSource?.stockDeducted ?? true
  );
  const [defaultPricingMode, setDefaultPricingMode] = useState<InvoicePricingMode>('auto');

  const pricingModeOptions = useMemo(
    () => [
      { value: 'auto', label: 'خودکار (هوشمند بر اساس مشتری و تعداد)' },
      { value: 'retail_standard', label: 'قیمت استاندارد خرده‌فروشی' },
      { value: 'promotional', label: 'قیمت فروش ویژه / کمپین' },
      { value: 'quantity_tier', label: 'قیمت پلکانی تیراژی' },
      { value: 'customer_negotiated', label: 'قیمت توافقی اختصاصی مشتری' },
      ...priceLists
        .filter((pl) => pl.active && pl.id !== 'pl-retail-std')
        .map((pl) => ({
          value: `pricelist:${pl.id}`,
          label: `لیست قیمت: ${pl.name}`,
        })),
      { value: 'manual', label: 'قیمت دستی سفارشی' },
    ],
    [priceLists]
  );

  const [validationError, setValidationError] = useState<string | null>(null);
  const [quickCustomerOpen, setQuickCustomerOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [issuedInvoiceId, setIssuedInvoiceId] = useState<string | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);

  // Sync if user navigates directly to an edit or draft link
  useEffect(() => {
    const source = editingIssuedInvoice ?? existingDraft;
    if (source && source.id !== editingId) {
      setEditingId(source.id);
      setSalesChannel(source.salesChannel);
      setSelectedPartyId(source.partyId);
      setDefaultWarehouseId(source.warehouseId);
      setIssueDateJalali(source.issueDateJalali);
      setDueDateJalali(source.dueDateJalali);
      setProformaValidUntilJalali(
        source.proformaValidUntilJalali ?? addJalaliDays(source.issueDateJalali, 7)
      );
      setItems(source.items);
      setInvoiceDiscountMode(source.invoiceDiscountMode);
      setInvoiceDiscountValue(source.invoiceDiscountValue);
      setNotes(source.notes);
      setDeductStockOnIssue(source.stockDeducted);
      setIssuedInvoiceId(null);
      setValidationError(null);
    }
  }, [editingIssuedInvoice, existingDraft, editingId]);

  const issuedInvoice = useMemo(
    () => (issuedInvoiceId ? invoices.find((i) => i.id === issuedInvoiceId) ?? null : null),
    [issuedInvoiceId, invoices]
  );

  const isLockedIssued = Boolean(issuedInvoice);

  const selectableParties = useMemo(() => {
    const nonSuppliers = parties.filter((p) => p.type !== 'supplier');
    // Prioritize parties matching selected channel while keeping all customers searchable
    return [...nonSuppliers].sort((a, b) => {
      const aMatch =
        (salesChannel === 'wholesale' && a.type === 'partner_store') ||
        (salesChannel === 'retail' && a.type === 'retail_customer');
      const bMatch =
        (salesChannel === 'wholesale' && b.type === 'partner_store') ||
        (salesChannel === 'retail' && b.type === 'retail_customer');
      return Number(bMatch) - Number(aMatch);
    });
  }, [parties, salesChannel]);

  const selectedParty = useMemo(
    () => parties.find((p) => p.id === selectedPartyId) ?? null,
    [parties, selectedPartyId]
  );

  const defaultWarehouse = useMemo(
    () => warehouses.find((w) => w.id === defaultWarehouseId) ?? warehouses[0],
    [warehouses, defaultWarehouseId]
  );

  const resolveLineVariant = (
    product: Product | undefined,
    variantId?: string
  ): ProductVariant | null => {
    if (!product || !variantId) return null;
    return product.variants.find((v) => v.id === variantId) ?? null;
  };

  // Recalculate prices whenever salesChannel, selectedParty, or defaultPricingMode changes
  const recalculateLines = (
    currentItems: InvoiceLineItem[],
    nextChannel: SalesChannel,
    nextParty: Party | null,
    overrideAllWithMode?: InvoicePricingMode
  ): InvoiceLineItem[] => {
    return currentItems.map((line) => {
      const prod = products.find((p) => p.id === line.productId);
      if (!prod) return line;
      const activeVar = resolveLineVariant(prod, line.variantId);
      const effectiveMode: InvoicePricingMode =
        overrideAllWithMode ?? line.pricingMode ?? defaultPricingMode;
      const resolved = resolvePriceByMode({
        mode: effectiveMode,
        product: prod,
        salesChannel: nextChannel,
        quantity: line.quantity,
        party: nextParty,
        priceLists,
        manualPrice: line.unitPrice,
      });
      const finalAutoPrice = applyVariantPriceDelta(resolved.unitPrice, activeVar);
      if (effectiveMode === 'manual' || (line.isPriceOverridden && !overrideAllWithMode)) {
        return {
          ...line,
          pricingMode: effectiveMode,
          autoResolvedPrice: finalAutoPrice,
        };
      }
      return {
        ...line,
        pricingMode: effectiveMode,
        unitPrice: finalAutoPrice,
        autoResolvedPrice: finalAutoPrice,
        isPriceOverridden: false,
        priceSource: resolved.source,
        priceSourceLabel: resolved.sourceLabel,
        priceExplanation: resolved.explanation,
      };
    });
  };

  const handleDefaultPricingModeChange = (nextMode: InvoicePricingMode) => {
    if (isLockedIssued) return;
    setDefaultPricingMode(nextMode);
    setItems((prev) => recalculateLines(prev, salesChannel, selectedParty, nextMode));
  };

  const handleUpdateLinePricingMode = (lineId: string, nextMode: InvoicePricingMode) => {
    if (isLockedIssued) return;
    setItems((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const prod = products.find((p) => p.id === line.productId);
        if (!prod) return { ...line, pricingMode: nextMode };
        const activeVar = resolveLineVariant(prod, line.variantId);
        const resolved = resolvePriceByMode({
          mode: nextMode,
          product: prod,
          salesChannel,
          quantity: line.quantity,
          party: selectedParty,
          priceLists,
          manualPrice: line.unitPrice,
        });
        const finalAutoPrice = applyVariantPriceDelta(resolved.unitPrice, activeVar);
        return {
          ...line,
          pricingMode: nextMode,
          unitPrice: nextMode === 'manual' ? line.unitPrice : finalAutoPrice,
          autoResolvedPrice: finalAutoPrice,
          isPriceOverridden: nextMode === 'manual',
          priceSource: resolved.source,
          priceSourceLabel: resolved.sourceLabel,
          priceExplanation: resolved.explanation,
        };
      })
    );
  };

  const handleChannelChange = (nextChannel: SalesChannel) => {
    if (isLockedIssued || nextChannel === salesChannel) return;
    setSalesChannel(nextChannel);
    setItems((prev) => recalculateLines(prev, nextChannel, selectedParty));
    setValidationError(null);
  };

  const handleSelectParty = (party: Party) => {
    if (isLockedIssued) return;
    setSelectedPartyId(party.id);
    const nextChannel =
      items.length === 0 && party.type === 'partner_store'
        ? 'wholesale'
        : items.length === 0 && party.type === 'retail_customer'
          ? 'retail'
          : salesChannel;
    if (nextChannel !== salesChannel) {
      setSalesChannel(nextChannel);
    }
    setItems((prev) => recalculateLines(prev, nextChannel, party));
    setValidationError(null);
  };

  const handleAddProduct = (product: Product, explicitVariantId?: string) => {
    if (isLockedIssued) return;
    setValidationError(null);
    setItems((prev) => {
      const activeVariants = getActiveProductVariants(product);
      const chosenVariant = explicitVariantId
        ? activeVariants.find((v) => v.id === explicitVariantId) ?? null
        : pickNextUnusedVariant(product, prev, defaultWarehouseId);

      const existingIdx = findMatchingInvoiceLineIndex(
        prev,
        product.id,
        defaultWarehouseId,
        chosenVariant?.id
      );

      if (existingIdx >= 0) {
        const current = prev[existingIdx];
        const nextQty = current.quantity + 1;
        const mode = current.pricingMode ?? defaultPricingMode;
        const resolved = resolvePriceByMode({
          mode,
          product,
          salesChannel,
          quantity: nextQty,
          party: selectedParty,
          priceLists,
          manualPrice: current.unitPrice,
        });
        const finalAutoPrice = applyVariantPriceDelta(resolved.unitPrice, chosenVariant);
        const updated: InvoiceLineItem = {
          ...current,
          quantity: nextQty,
          autoResolvedPrice: finalAutoPrice,
          ...(current.isPriceOverridden || mode === 'manual'
            ? {}
            : {
                unitPrice: finalAutoPrice,
                priceSource: resolved.source,
                priceSourceLabel: resolved.sourceLabel,
                priceExplanation: resolved.explanation,
              }),
        };
        return prev.map((li, idx) => (idx === existingIdx ? updated : li));
      }

      const initialQty = salesChannel === 'wholesale' ? 5 : 1;
      const resolved = resolvePriceByMode({
        mode: defaultPricingMode,
        product,
        salesChannel,
        quantity: initialQty,
        party: selectedParty,
        priceLists,
      });
      const finalUnitPrice = applyVariantPriceDelta(resolved.unitPrice, chosenVariant);

      const newLine: InvoiceLineItem = {
        id: `line-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        productId: product.id,
        sku: chosenVariant?.sku ?? product.sku,
        productName: product.name,
        imageUrl: product.imageUrl,
        variantId: chosenVariant?.id,
        variantTitle: chosenVariant?.title,
        variantColorName: chosenVariant?.colorName,
        variantColorHex: chosenVariant?.colorHex,
        variantSizeLabel: chosenVariant?.sizeLabel,
        variantPriceDelta: chosenVariant?.priceDelta,
        warehouseId: defaultWarehouseId,
        quantity: initialQty,
        unitPrice: finalUnitPrice,
        autoResolvedPrice: finalUnitPrice,
        pricingMode: defaultPricingMode,
        priceSource: resolved.source,
        priceSourceLabel: resolved.sourceLabel,
        priceExplanation: resolved.explanation,
        isPriceOverridden: defaultPricingMode === 'manual',
        discountMode: 'amount',
        discountValue: 0,
      };
      return [...prev, newLine];
    });
  };

  const handleUpdateLineVariant = (lineId: string, nextVariantId: string) => {
    if (isLockedIssued) return;
    setItems((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const product = products.find((p) => p.id === line.productId);
        if (!product) return line;
        const nextVar = product.variants.find((v) => v.id === nextVariantId) ?? null;
        const mode = line.pricingMode ?? defaultPricingMode;
        const resolved = resolvePriceByMode({
          mode,
          product,
          salesChannel,
          quantity: line.quantity,
          party: selectedParty,
          priceLists,
          manualPrice: line.unitPrice,
        });
        const finalAutoPrice = applyVariantPriceDelta(resolved.unitPrice, nextVar);
        return {
          ...line,
          sku: nextVar?.sku ?? product.sku,
          variantId: nextVar?.id,
          variantTitle: nextVar?.title,
          variantColorName: nextVar?.colorName,
          variantColorHex: nextVar?.colorHex,
          variantSizeLabel: nextVar?.sizeLabel,
          variantPriceDelta: nextVar?.priceDelta,
          autoResolvedPrice: finalAutoPrice,
          ...(line.isPriceOverridden || mode === 'manual'
            ? {}
            : {
                unitPrice: finalAutoPrice,
                priceSource: resolved.source,
                priceSourceLabel: resolved.sourceLabel,
                priceExplanation: resolved.explanation,
              }),
        };
      })
    );
  };

  const handleUpdateQuantity = (lineId: string, nextQtyRaw: number) => {
    if (isLockedIssued) return;
    const nextQty = Math.max(1, Math.floor(nextQtyRaw));
    setItems((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const product = products.find((p) => p.id === line.productId);
        if (!product) return { ...line, quantity: nextQty };
        const activeVar = resolveLineVariant(product, line.variantId);
        const mode = line.pricingMode ?? defaultPricingMode;
        const resolved = resolvePriceByMode({
          mode,
          product,
          salesChannel,
          quantity: nextQty,
          party: selectedParty,
          priceLists,
          manualPrice: line.unitPrice,
        });
        const finalAutoPrice = applyVariantPriceDelta(resolved.unitPrice, activeVar);
        if (line.isPriceOverridden || mode === 'manual') {
          return {
            ...line,
            quantity: nextQty,
            autoResolvedPrice: finalAutoPrice,
          };
        }
        return {
          ...line,
          quantity: nextQty,
          unitPrice: finalAutoPrice,
          autoResolvedPrice: finalAutoPrice,
          priceSource: resolved.source,
          priceSourceLabel: resolved.sourceLabel,
          priceExplanation: resolved.explanation,
        };
      })
    );
  };

  const handleOverrideUnitPrice = (lineId: string, nextPrice: number) => {
    if (isLockedIssued || !permissions.canOverrideInvoicePrice) return;
    setItems((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const isManual = nextPrice !== line.autoResolvedPrice;
        return {
          ...line,
          unitPrice: nextPrice,
          pricingMode: isManual ? 'manual' : line.pricingMode,
          isPriceOverridden: isManual,
          priceSource: isManual ? 'manual_override' : line.priceSource,
          priceSourceLabel: isManual ? 'ویرایش دستی قیمت' : line.priceSourceLabel,
          priceExplanation: isManual
            ? `تغییر دستی توسط کاربر (قیمت محاسبه‌شده: ${formatToman(line.autoResolvedPrice)})`
            : line.priceExplanation,
        };
      })
    );
  };

  const handleResetUnitPrice = (lineId: string) => {
    if (isLockedIssued) return;
    setItems((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const product = products.find((p) => p.id === line.productId);
        if (!product) return line;
        const activeVar = resolveLineVariant(product, line.variantId);
        const resetMode = defaultPricingMode === 'manual' ? 'auto' : defaultPricingMode;
        const resolved = resolvePriceByMode({
          mode: resetMode,
          product,
          salesChannel,
          quantity: line.quantity,
          party: selectedParty,
          priceLists,
        });
        const finalAutoPrice = applyVariantPriceDelta(resolved.unitPrice, activeVar);
        return {
          ...line,
          pricingMode: resetMode,
          unitPrice: finalAutoPrice,
          autoResolvedPrice: finalAutoPrice,
          isPriceOverridden: false,
          priceSource: resolved.source,
          priceSourceLabel: resolved.sourceLabel,
          priceExplanation: resolved.explanation,
        };
      })
    );
  };

  const handleUpdateLineDiscount = (
    lineId: string,
    discountMode: DiscountMode,
    discountValue: number
  ) => {
    if (isLockedIssued) return;
    const clamped =
      discountMode === 'percent' ? Math.min(100, Math.max(0, discountValue)) : Math.max(0, discountValue);
    setItems((prev) =>
      prev.map((line) =>
        line.id === lineId ? { ...line, discountMode, discountValue: clamped } : line
      )
    );
  };

  const handleUpdateLineWarehouse = (lineId: string, warehouseId: string) => {
    if (isLockedIssued) return;
    setItems((prev) =>
      prev.map((line) => (line.id === lineId ? { ...line, warehouseId } : line))
    );
  };

  const handleRemoveLine = (lineId: string) => {
    if (isLockedIssued) return;
    setItems((prev) => prev.filter((line) => line.id !== lineId));
  };

  const totals = useMemo(
    () => calculateInvoiceTotals(items, invoiceDiscountMode, invoiceDiscountValue),
    [items, invoiceDiscountMode, invoiceDiscountValue]
  );

  const stockShortageItems = useMemo(() => {
    return items.filter((li) => {
      const prod = products.find((p) => p.id === li.productId);
      const activeVar = resolveLineVariant(prod, li.variantId);
      const st = computeProductStockSummary(stocks, li.productId, li.warehouseId);
      const available = resolveLineAvailableStock(st.availableQty, activeVar);
      return li.quantity > available;
    });
  }, [items, stocks, products]);

  const validateBeforeAction = (): boolean => {
    if (!selectedPartyId) {
      setValidationError('ابتدا مشتری یا فروشگاه همکار را انتخاب کنید.');
      return false;
    }
    if (items.length === 0) {
      setValidationError('حداقل یک کالا به فهرست اقلام فاکتور اضافه کنید.');
      return false;
    }
    const invalidLine = items.find((i) => i.quantity <= 0 || i.unitPrice <= 0);
    if (invalidLine) {
      setValidationError(`تعداد یا قیمت واحد ردیف «${invalidLine.productName}» معتبر نیست.`);
      return false;
    }
    setValidationError(null);
    return true;
  };

  const handleSaveDraft = () => {
    if (!validateBeforeAction() || !selectedPartyId) return;
    const saved = saveDraftInvoice({
      id: editingId,
      salesChannel,
      partyId: selectedPartyId,
      warehouseId: defaultWarehouseId,
      issueDateJalali,
      dueDateJalali,
      items,
      invoiceDiscountMode,
      invoiceDiscountValue,
      notes,
    });
    setEditingId(saved.id);
  };

  const handleSaveProforma = () => {
    if (!validateBeforeAction() || !selectedPartyId) return;
    const saved = saveProformaInvoice(
      {
        id: editingId,
        salesChannel,
        partyId: selectedPartyId,
        warehouseId: defaultWarehouseId,
        issueDateJalali,
        dueDateJalali,
        items,
        invoiceDiscountMode,
        invoiceDiscountValue,
        notes,
      },
      proformaValidUntilJalali
    );
    navigate(`/sales/invoices/${saved.id}`);
  };

  const handleOpenReview = () => {
    if (!validateBeforeAction()) return;
    setReviewOpen(true);
  };

  const handleConfirmIssue = () => {
    if (!selectedPartyId) return;
    const issued = issueInvoice({
      id: editingId,
      salesChannel,
      partyId: selectedPartyId,
      warehouseId: defaultWarehouseId,
      issueDateJalali,
      dueDateJalali,
      items,
      invoiceDiscountMode,
      invoiceDiscountValue,
      notes,
      deductStockOnIssue,
    });
    setReviewOpen(false);
    setIssuedInvoiceId(issued.id);
    if (draftIdParam) {
      setSearchParams({});
    }
  };

  const handleSaveIssuedEdit = () => {
    if (!editingIssuedInvoice || !validateBeforeAction() || !selectedPartyId) return;
    const res = updateIssuedInvoice({
      id: editingIssuedInvoice.id,
      salesChannel,
      partyId: selectedPartyId,
      warehouseId: defaultWarehouseId,
      issueDateJalali,
      dueDateJalali,
      items,
      invoiceDiscountMode,
      invoiceDiscountValue,
      notes,
      deductStockOnIssue,
    });
    if (!res.ok) {
      setValidationError(res.error ?? 'خطا در ذخیره تغییرات فاکتور.');
      return;
    }
    navigate(`/sales/invoices/${editingIssuedInvoice.id}`);
  };

  const handleStartNewInvoice = () => {
    setEditingId(undefined);
    setIssuedInvoiceId(null);
    setSelectedPartyId(null);
    setItems([]);
    setInvoiceDiscountMode('amount');
    setInvoiceDiscountValue(0);
    setNotes('');
    setValidationError(null);
    if (draftIdParam) {
      setSearchParams({});
    }
  };

  if (routeInvoiceId && !editingIssuedInvoice && !existingDraft) {
    return (
      <div className="woodsy-card">
        <EmptyState
          title="فاکتور موردنظر برای ویرایش یافت نشد"
          description="ممکن است شناسه سند نادرست باشد یا این فاکتور حذف شده باشد."
          action={
            <Button variant="primary" onClick={() => navigate('/sales/invoices')}>
              بازگشت به فهرست فاکتورها
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          issuedInvoice
            ? `فاکتور صادرشده ${issuedInvoice.invoiceNumber}`
            : editingIssuedInvoice
              ? `ویرایش فاکتور ${editingIssuedInvoice.invoiceNumber}`
              : existingDraft
                ? `ویرایش پیش‌نویس ${existingDraft.invoiceNumber}`
                : 'صدور فاکتور فروش'
        }
        subtitle={
          issuedInvoice
            ? 'قیمت اقلام این فاکتور ثبت شده است. می‌توانید پرداخت جزئی یا کامل را ثبت کنید.'
            : editingIssuedInvoice
              ? 'ویرایش اقلام، تخفیف‌ها، تاریخ و توضیحات فاکتور صادرشده با تعدیل خودکار موجودی انبار و مانده حساب مشتری.'
              : 'ثبت فاکتور خرده‌فروشی و عمده‌فروشی با محاسبه خودکار قیمت بر اساس لیست قیمت، پله تعدادی و توافق مشتری.'
        }
        meta={
          issuedInvoice ? (
            <StatusText
              tone={
                issuedInvoice.paymentStatus === 'paid'
                  ? 'success'
                  : issuedInvoice.paymentStatus === 'partial'
                    ? 'warning'
                    : 'info'
              }
              label={
                issuedInvoice.paymentStatus === 'paid'
                  ? 'صادر شده · تسویه کامل'
                  : issuedInvoice.paymentStatus === 'partial'
                    ? 'صادر شده · پرداخت جزئی'
                    : 'صادر شده · پرداخت‌نشده'
              }
            />
          ) : editingIssuedInvoice ? (
            <StatusText
              tone="warning"
              label={`حالت ویرایش سند صادرشده · دریافتی ثبت‌شده: ${formatToman(editingIssuedInvoice.paidAmount)}`}
            />
          ) : (
            <span>پیش‌نویس کاری · بدون تغییر در موجودی انبار تا زمان صدور</span>
          )
        }
        backTo={
          editingIssuedInvoice
            ? `/sales/invoices/${editingIssuedInvoice.id}`
            : '/sales/invoices'
        }
        backLabel={
          editingIssuedInvoice
            ? 'انصراف و بازگشت به جزئیات فاکتور'
            : 'بازگشت به فهرست فاکتورها'
        }
        actions={
          issuedInvoice ? (
            <>
              <Button variant="secondary" onClick={handleStartNewInvoice} icon={<Plus className="w-4 h-4" />}>
                ایجاد فاکتور جدید
              </Button>
              {issuedInvoice.remainingAmount > 0 && (
                <Button
                  variant="primary"
                  icon={<CreditCard className="w-4 h-4" />}
                  onClick={() => setPaymentModalOpen(true)}
                >
                  ثبت دریافت وجه
                </Button>
              )}
            </>
          ) : editingIssuedInvoice ? (
            <Button
              variant="primary"
              icon={<Save className="w-4 h-4" />}
              onClick={handleSaveIssuedEdit}
            >
              ذخیره تغییرات فاکتور
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                icon={<Save className="w-4 h-4" />}
                onClick={handleSaveDraft}
              >
                ذخیره پیش‌نویس
              </Button>
              <Button
                variant="subtle"
                icon={<FileSpreadsheet className="w-4 h-4" />}
                onClick={handleSaveProforma}
              >
                صدور پیش‌فاکتور رسمی
              </Button>
              <Button
                variant="primary"
                icon={<FileCheck2 className="w-4 h-4" />}
                onClick={handleOpenReview}
              >
                بازبینی و صدور فاکتور
              </Button>
            </>
          )
        }
      />

      {/* Issued Edit Mode Guidance Strip */}
      {editingIssuedInvoice && (
        <div className="woodsy-card border-[#D6DFEE] bg-[var(--tadbir-glass-subtle)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[var(--tadbir-primary-text)] mt-0.5 shrink-0" />
            <div className="text-[12.5px] text-[var(--tadbir-text-secondary)] leading-relaxed">
              <strong className="text-[var(--tadbir-text-primary)]">
                تعدیل هوشمند انبار و حسابداری فعال است:
              </strong>{' '}
              مابه‌التفاوت تعداد کالاها در انبار و تغییر مانده حساب{' '}
              <strong className="text-[var(--tadbir-text-primary)]">{editingIssuedInvoice.partyName}</strong> به‌صورت خودکار ثبت می‌شود و{' '}
              <strong className="tabular-nums text-[var(--tadbir-success-fg)]">
                {formatToman(editingIssuedInvoice.paidAmount)}
              </strong>{' '}
              دریافتی قبلی این فاکتور حفظ خواهد شد.
            </div>
          </div>
          <span className="text-[11.5px] font-mono text-[var(--tadbir-primary-text)] shrink-0">
            {editingIssuedInvoice.invoiceNumber}
          </span>
        </div>
      )}

      {/* Issued Banner with Post-Issuance Payment Flow */}
      {issuedInvoice && (
        <div className="woodsy-card border-[#C4E2D5] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[var(--tadbir-success-fg)] mt-0.5 shrink-0" />
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">
                فاکتور {issuedInvoice.invoiceNumber} با موفقیت صادر شد (حالت شبیه‌سازی)
              </h2>
              <p className="text-[13px] text-[var(--tadbir-text-secondary)] mt-0.5">
                جمع کل: <strong className="tabular-nums text-[var(--tadbir-text-primary)]">{formatToman(issuedInvoice.netTotal)}</strong>
                {' · '}
                پرداخت‌شده: <strong className="tabular-nums text-[var(--tadbir-success-fg)]">{formatToman(issuedInvoice.paidAmount)}</strong>
                {' · '}
                مانده: <strong className="tabular-nums text-[var(--tadbir-warning-fg)]">{formatToman(issuedInvoice.remainingAmount)}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {issuedInvoice.remainingAmount > 0 ? (
              <Button
                variant="primary"
                size="sm"
                icon={<CreditCard className="w-4 h-4" />}
                onClick={() => setPaymentModalOpen(true)}
              >
                ثبت پرداخت جزئی / کامل
              </Button>
            ) : (
              <StatusText tone="success" label="تسویه کامل انجام شده است" />
            )}
            <Link to={`/sales/invoices/${issuedInvoice.id}`}>
              <Button variant="secondary" size="sm">
                مشاهده صفحه جزئیات فاکتور
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Validation Alert */}
      {validationError && (
        <div
          role="alert"
          className="bg-[#FDF2F3] border border-[#F2C6CC] text-[#A22938] rounded-xl px-4 py-3 text-[13px] flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Two-Column Desktop Workspace (~70% Main / ~30% Sticky Summary) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        {/* MAIN WORKSPACE COLUMN */}
        <div className="space-y-5 min-w-0">
          {/* Section 1: Channel, Customer & Logistics Header */}
          <section className="woodsy-card p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--tadbir-border-subtle)]">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                  مشخصات فروش و طرف حساب
                </h2>
                <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                  تغییر نوع فروش یا مشتری، قیمت‌های خودکار اقلام را به‌روزرسانی می‌کند.
                </p>
              </div>

              {/* Retail / Wholesale Segmented Switch */}
              <div
                role="radiogroup"
                aria-label="نوع فروش"
                className="inline-flex p-1 bg-[#EEF2F8] rounded-xl border border-[var(--tadbir-control-border)] shrink-0 self-start sm:self-auto"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={salesChannel === 'retail'}
                  disabled={isLockedIssued}
                  onClick={() => handleChannelChange('retail')}
                  className={`relative h-8 px-3.5 rounded-lg text-[13px] font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                    salesChannel === 'retail'
                      ? 'text-[var(--tadbir-text-primary)]'
                      : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]'
                  }`}
                >
                  {salesChannel === 'retail' && (
                    <motion.span
                      layoutId="salesChannelIndicator"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 bg-[var(--tadbir-surface)] rounded-lg shadow-[0_1px_3px_rgba(23,31,46,0.08)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">خرده‌فروشی</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={salesChannel === 'wholesale'}
                  disabled={isLockedIssued}
                  onClick={() => handleChannelChange('wholesale')}
                  className={`relative h-8 px-3.5 rounded-lg text-[13px] font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                    salesChannel === 'wholesale'
                      ? 'text-[var(--tadbir-text-primary)]'
                      : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]'
                  }`}
                >
                  {salesChannel === 'wholesale' && (
                    <motion.span
                      layoutId="salesChannelIndicator"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 bg-[var(--tadbir-surface)] rounded-lg shadow-[0_1px_3px_rgba(23,31,46,0.08)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">عمده‌فروشی / همکار</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Customer Combobox */}
              <div className="md:col-span-7 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">
                    مشتری / فروشگاه همکار <span className="text-[var(--tadbir-error-fg)]">*</span>
                  </label>
                  {!isLockedIssued && (
                    <button
                      type="button"
                      onClick={() => setQuickCustomerOpen(true)}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:text-[var(--tadbir-text-primary)] hover:underline cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>افزودن سریع مشتری</span>
                    </button>
                  )}
                </div>

                <Combobox<Party>
                  items={selectableParties}
                  selectedId={selectedPartyId}
                  onSelect={handleSelectParty}
                  getId={(p) => p.id}
                  getLabel={(p) => `${p.name} — ${p.city}`}
                  filterItem={(p, q) => {
                    const lower = q.toLowerCase();
                    return (
                      p.name.toLowerCase().includes(lower) ||
                      p.contactPerson.toLowerCase().includes(lower) ||
                      p.phone.includes(q) ||
                      p.city.includes(q) ||
                      p.code.toLowerCase().includes(lower)
                    );
                  }}
                  placeholder="جستجو بر اساس نام مشتری، فروشگاه، شهر یا شماره تماس..."
                  emptyText="مشتری یا فروشگاه همکاری با این مشخصات یافت نشد."
                  ariaLabel="انتخاب مشتری یا فروشگاه همکار"
                  disabled={isLockedIssued}
                  footerAction={{
                    label: 'ایجاد سریع مشتری یا فروشگاه همکار جدید',
                    icon: <UserPlus className="w-3.5 h-3.5" />,
                    onClick: () => setQuickCustomerOpen(true),
                  }}
                  renderOption={(party) => (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)] truncate">
                          {party.name}
                        </p>
                        <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 truncate">
                          {party.categoryLabel} · {party.city} · {party.priceListName}
                        </p>
                      </div>
                      <div className="text-left shrink-0">
                        <p className="text-[12px] text-[var(--tadbir-text-secondary)] tabular-nums">{party.phone}</p>
                        {party.balanceToman > 0 && (
                          <p className="text-[11.5px] text-[var(--tadbir-warning-fg)] tabular-nums">
                            مانده: {formatToman(party.balanceToman)}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                />
              </div>

              {/* Warehouse Select */}
              <div className="md:col-span-5">
                <Field label="انبار مبدأ پیش‌فرض" htmlFor="inv-warehouse">
                  <CustomSelect
                    id="inv-warehouse"
                    disabled={isLockedIssued}
                    value={defaultWarehouseId}
                    onChange={setDefaultWarehouseId}
                    ariaLabel="انتخاب انبار مبدأ پیش‌فرض"
                    options={warehouses.map((wh) => ({
                      value: wh.id,
                      label: `${wh.name} (${wh.city})`,
                    }))}
                  />
                </Field>
              </div>
            </div>

            {/* Dates + Default Pricing Mode Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[var(--tadbir-border-subtle)]">
              <Field label="نوع قیمت‌گذاری پیش‌فرض فاکتور" htmlFor="inv-pricing-mode">
                <CustomSelect
                  value={defaultPricingMode}
                  onChange={(v) => handleDefaultPricingModeChange(v as InvoicePricingMode)}
                  disabled={isLockedIssued}
                  ariaLabel="انتخاب نوع قیمت‌گذاری پیش‌فرض فاکتور"
                  options={pricingModeOptions}
                />
              </Field>
              <Field label="تاریخ صدور فاکتور (شمسی)" htmlFor="inv-issue-date">
                <JalaliDatePicker
                  id="inv-issue-date"
                  value={issueDateJalali}
                  onChange={setIssueDateJalali}
                  disabled={isLockedIssued}
                  ariaLabel="انتخاب تاریخ صدور فاکتور"
                />
              </Field>
              <Field label="تاریخ سررسید تسویه (شمسی)" htmlFor="inv-due-date">
                <JalaliDatePicker
                  id="inv-due-date"
                  value={dueDateJalali}
                  onChange={setDueDateJalali}
                  disabled={isLockedIssued}
                  ariaLabel="انتخاب تاریخ سررسید فاکتور"
                />
              </Field>
            </div>

            {/* Selected Customer Context Strip (Clean Flat Bar — No Nested Cards) */}
            {selectedParty && (
              <div className="pt-3.5 border-t border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[12.5px] text-[var(--tadbir-text-secondary)]">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    لیست قیمت:{' '}
                    <strong className="font-medium text-[var(--tadbir-text-primary)]">{selectedParty.priceListName}</strong>
                  </span>
                  <span className="text-[var(--tadbir-text-disabled)]">·</span>
                  <span>
                    تلفن: <span className="tabular-nums text-[var(--tadbir-text-primary)]">{selectedParty.phone}</span>
                  </span>
                  <span className="text-[var(--tadbir-text-disabled)]">·</span>
                  <span>
                    مانده حساب فعلی:{' '}
                    <strong
                      className={`tabular-nums font-medium ${
                        selectedParty.balanceToman > 0 ? 'text-[var(--tadbir-warning-fg)]' : 'text-[var(--tadbir-success-fg)]'
                      }`}
                    >
                      {selectedParty.balanceToman > 0
                        ? `${formatToman(selectedParty.balanceToman)} بدهکار`
                        : 'تسویه (۰ تومان)'}
                    </strong>
                  </span>
                </div>
                <Link
                  to={`/parties/${selectedParty.id}`}
                  className="text-[12px] font-medium text-[var(--tadbir-primary-text)] hover:underline"
                >
                  مشاهده پروفایل و گردش حساب مشتری
                </Link>
              </div>
            )}
          </section>

          {/* Section 2: Product Autocomplete & Line Items Table */}
          <section className="woodsy-card overflow-hidden">
            <div className="p-5 border-b border-[var(--tadbir-border-subtle)] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">اقلام فاکتور</h2>
                  <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                    جستجو با نام کالا یا کد SKU — قیمت هر ردیف به صورت خودکار و شفاف محاسبه می‌شود.
                  </p>
                </div>
                {!permissions.canOverrideInvoicePrice && !isLockedIssued && (
                  <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--tadbir-text-muted)]">
                    <Lock className="w-3.5 h-3.5" />
                    <span>ویرایش دستی قیمت برای نقش فعلی غیرفعال است</span>
                  </span>
                )}
              </div>

              {!isLockedIssued && (
                <Combobox<Product>
                  items={products.filter((p) => p.status !== 'archived')}
                  onSelect={handleAddProduct}
                  getId={(p) => p.id}
                  getLabel={(p) => p.name}
                  clearAfterSelect
                  filterItem={(p, q) => {
                    const lower = q.toLowerCase();
                    return (
                      p.name.toLowerCase().includes(lower) ||
                      p.sku.toLowerCase().includes(lower) ||
                      p.categoryName.toLowerCase().includes(lower)
                    );
                  }}
                  placeholder="افزودن کالا با جستجوی نام یا کد SKU (مثلاً: رنگین‌کمان، WT-101، چرتکه)..."
                  emptyText="محصولی با این نام یا کد SKU پیدا نشد."
                  ariaLabel="جستجو و افزودن کالا به فاکتور"
                  renderOption={(product) => {
                    const previewQty = salesChannel === 'wholesale' ? 5 : 1;
                    const resolved = resolvePriceByMode({
                      mode: defaultPricingMode,
                      product,
                      salesChannel,
                      quantity: previewQty,
                      party: selectedParty,
                      priceLists,
                    });
                    const whStock = computeProductStockSummary(
                      stocks,
                      product.id,
                      defaultWarehouseId
                    );
                    const totalStock = computeProductStockSummary(stocks, product.id);
                    const activeVariants = getActiveProductVariants(product);
                    return (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <ProductThumb src={product.imageUrl} alt={product.name} size="sm" />
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)] truncate">
                              {product.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                              <span className="font-mono">{product.sku}</span>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#2563EB] font-medium">
                                {activeVariants.length > 0
                                  ? `${formatPersianNumber(activeVariants.length)} تنوع رنگ/اندازه`
                                  : 'تک‌مدل'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  whStock.availableQty <= product.lowStockThreshold
                                    ? 'text-[var(--tadbir-warning-fg)]'
                                    : ''
                                }
                              >
                                قابل فروش در {defaultWarehouse?.name}:{' '}
                                <span className="tabular-nums font-medium">
                                  {formatPersianNumber(whStock.availableQty)}
                                </span>{' '}
                                (کل: {formatPersianNumber(totalStock.availableQty)})
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="text-left shrink-0">
                          <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                            {formatToman(resolved.unitPrice)}
                          </p>
                          <p className="text-[11.5px] text-[var(--tadbir-primary-text)] mt-0.5">
                            {resolved.sourceLabel}
                          </p>
                        </div>
                      </div>
                    );
                  }}
                />
              )}
            </div>

            {/* Line Items Content */}
            {items.length === 0 ? (
              <EmptyState
                title="هنوز کالایی به فاکتور اضافه نشده است"
                description="از کادر جستجوی بالا، اسباب‌بازی‌های چوبی را با نام یا کد SKU انتخاب کنید تا قیمت متناسب با نوع فروش و مشتری به صورت خودکار اعمال شود."
                action={
                  !isLockedIssued && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {products.slice(0, 3).map((p) => (
                        <Button
                          key={p.id}
                          variant="secondary"
                          size="sm"
                          icon={<Plus className="w-3.5 h-3.5" />}
                          onClick={() => handleAddProduct(p)}
                        >
                          {p.name.split(' ').slice(0, 3).join(' ')}
                        </Button>
                      ))}
                    </div>
                  )
                }
              />
            ) : (
              <div className="divide-y divide-[var(--tadbir-border-subtle)]">
                {/* Desktop Column Header */}
                <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_104px_118px_132px_104px] gap-3 px-5 py-2.5 bg-[var(--tadbir-glass-subtle)] text-[12px] font-medium text-[var(--tadbir-text-secondary)]">
                  <div>کالا و توضیح قیمت اعمال‌شده</div>
                  <div className="text-center">تعداد</div>
                  <div className="text-left">قیمت واحد</div>
                  <div className="text-left">تخفیف ردیف</div>
                  <div className="text-left">جمع (تومان)</div>
                </div>

                <AnimatePresence initial={false}>
                {items.map((line) => {
                  const calc = calculateLineItem(line);
                  const product = products.find((p) => p.id === line.productId);
                  const activeVariants = product ? getActiveProductVariants(product) : [];
                  const activeVar = resolveLineVariant(product, line.variantId);
                  const whStock = computeProductStockSummary(stocks, line.productId, line.warehouseId);
                  const effectiveAvailableQty = resolveLineAvailableStock(
                    whStock.availableQty,
                    activeVar
                  );
                  const isShortage = line.quantity > effectiveAvailableQty;
                  const canEditPrice = !isLockedIssued && permissions.canOverrideInvoicePrice;

                  return (
                    <motion.div
                      key={line.id}
                      layout="position"
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6, transition: { duration: 0.14 } }}
                      transition={{ duration: 0.22, ease: SILK_EASE }}
                      className="px-4 sm:px-5 py-4 space-y-3 hover:bg-[var(--tadbir-glass-subtle)] transition-colors"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_104px_118px_132px_104px] gap-3 items-start">
                        {/* Product Info + Variant + Price Explanation */}
                        <div className="flex items-start gap-3 min-w-0">
                          <ProductThumb src={line.imageUrl} alt={line.productName} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)] leading-snug">
                                {line.productName}
                              </p>
                              {!isLockedIssued && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLine(line.id)}
                                  aria-label={`حذف ${line.productName}`}
                                  className="md:hidden text-[#8B96AC] hover:text-[var(--tadbir-error-fg)] p-1 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--tadbir-text-muted)] mt-1">
                              <span className="font-mono">{line.sku}</span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  isShortage ? 'text-[var(--tadbir-error-fg)] font-medium' : 'text-[var(--tadbir-success-fg)]'
                                }
                              >
                                قابل فروش: {formatPersianNumber(effectiveAvailableQty)} عدد
                              </span>
                            </div>

                            {/* Variant Color & Size Selector */}
                            {(activeVariants.length > 0 || line.variantId) && (
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                {!isLockedIssued && activeVariants.length > 0 ? (
                                  <>
                                    <div className="flex items-center gap-2 w-full sm:w-auto sm:flex-1 sm:min-w-[190px] sm:max-w-[280px]">
                                      {line.variantColorHex && (
                                        <span
                                          className="w-4 h-4 rounded-full border border-black/15 shrink-0 shadow-xs"
                                          style={{ backgroundColor: line.variantColorHex }}
                                          title={line.variantColorName ?? 'رنگ تنوع'}
                                        />
                                      )}
                                      <div className="flex-1 min-w-0">
                                        <CustomSelect
                                          size="sm"
                                          value={line.variantId ?? activeVariants[0].id}
                                          onChange={(variantId) =>
                                            handleUpdateLineVariant(line.id, variantId)
                                          }
                                          ariaLabel={`انتخاب تنوع برای ${line.productName}`}
                                          options={activeVariants.map((v) => ({
                                            value: v.id,
                                            label: `${formatVariantDisplayLabel(v)}${
                                              v.priceDelta
                                                ? ` (${v.priceDelta > 0 ? '+' : '−'}${formatToman(Math.abs(v.priceDelta))})`
                                                : ''
                                            }`,
                                          }))}
                                        />
                                      </div>
                                    </div>
                                    {activeVariants.length > 1 && product && (
                                      <Button
                                        variant="secondary"
                                        size="sm"
                                        icon={<Plus className="w-3.5 h-3.5" />}
                                        onClick={() => handleAddProduct(product)}
                                      >
                                        تنوع دیگر
                                      </Button>
                                    )}
                                  </>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--tadbir-text-primary)]">
                                    {line.variantColorHex && (
                                      <span
                                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                                        style={{ backgroundColor: line.variantColorHex }}
                                        title={line.variantColorName ?? 'رنگ تنوع'}
                                      />
                                    )}
                                    <span>
                                      تنوع:{' '}
                                      {[line.variantColorName, line.variantSizeLabel]
                                        .filter(Boolean)
                                        .join(' · ') || line.variantTitle}
                                    </span>
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Per-Line Pricing Type Selector + Applied Explanation */}
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              {!isLockedIssued && (
                                <div className="w-full sm:w-56">
                                  <CustomSelect
                                    size="sm"
                                    value={line.pricingMode ?? defaultPricingMode}
                                    onChange={(v) =>
                                      handleUpdateLinePricingMode(line.id, v as InvoicePricingMode)
                                    }
                                    ariaLabel={`نوع قیمت‌گذاری برای ${line.productName}`}
                                    options={pricingModeOptions}
                                  />
                                </div>
                              )}
                              <div className="flex items-start gap-1.5 text-[11.5px] text-[var(--tadbir-text-primary)]">
                                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                                <span className="leading-relaxed">
                                  <span className="font-medium">{line.priceSourceLabel}:</span>{' '}
                                  <span className="text-[var(--tadbir-text-secondary)]">{line.priceExplanation}</span>
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Quantity Control */}
                        <div className="flex md:justify-center items-center gap-1.5">
                          <span className="md:hidden text-[12px] text-[var(--tadbir-text-muted)] ml-auto">تعداد:</span>
                          <div className="inline-flex items-center border border-[var(--tadbir-control-border)] rounded-lg bg-[var(--tadbir-surface)] overflow-hidden">
                            <button
                              type="button"
                              disabled={isLockedIssued || line.quantity <= 1}
                              aria-label={`کاهش تعداد ${line.productName}`}
                              onClick={() => handleUpdateQuantity(line.id, line.quantity - 1)}
                              className="w-7 h-9 flex items-center justify-center text-[#33405A] hover:bg-[var(--tadbir-glass-subtle)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              dir="ltr"
                              disabled={isLockedIssued}
                              aria-label={`تعداد ${line.productName}`}
                              value={formatPersianNumber(line.quantity)}
                              onChange={(e) => {
                                const parsed = parseIntegerInput(e.target.value);
                                if (parsed >= 1) handleUpdateQuantity(line.id, parsed);
                              }}
                              className="w-10 h-9 text-center text-[13px] font-medium tabular-nums text-[var(--tadbir-text-primary)] border-x border-[var(--tadbir-border-subtle)] focus:outline-none focus:bg-[var(--tadbir-glass-subtle)] disabled:bg-[var(--tadbir-glass-subtle)]"
                            />
                            <button
                              type="button"
                              disabled={isLockedIssued}
                              aria-label={`افزایش تعداد ${line.productName}`}
                              onClick={() => handleUpdateQuantity(line.id, line.quantity + 1)}
                              className="w-7 h-9 flex items-center justify-center text-[#33405A] hover:bg-[var(--tadbir-glass-subtle)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Unit Price (Permission-Aware) */}
                        <div className="space-y-1">
                          <span className="md:hidden text-[12px] text-[var(--tadbir-text-muted)] block">قیمت واحد:</span>
                          <CurrencyInput
                            value={line.unitPrice}
                            onChange={(val) => handleOverrideUnitPrice(line.id, val)}
                            disabled={!canEditPrice}
                            suffix=""
                            ariaLabel={`قیمت واحد ${line.productName}`}
                            className="h-9 text-[13px] px-2.5"
                          />
                          {line.isPriceOverridden && !isLockedIssued && (
                            <button
                              type="button"
                              onClick={() => handleResetUnitPrice(line.id)}
                              className="inline-flex items-center gap-1 text-[11.5px] text-[var(--tadbir-primary-text)] hover:underline cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>بازگشت به خودکار</span>
                            </button>
                          )}
                        </div>

                        {/* Item-Level Discount */}
                        <div className="space-y-1">
                          <span className="md:hidden text-[12px] text-[var(--tadbir-text-muted)] block">تخفیف ردیف:</span>
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              inputMode="numeric"
                              dir="ltr"
                              disabled={isLockedIssued}
                              aria-label={`تخفیف ردیف ${line.productName}`}
                              value={
                                line.discountValue > 0
                                  ? formatPersianNumber(line.discountValue)
                                  : ''
                              }
                              placeholder="۰"
                              onChange={(e) =>
                                handleUpdateLineDiscount(
                                  line.id,
                                  line.discountMode,
                                  parseIntegerInput(e.target.value)
                                )
                              }
                              className="w-full min-w-0 h-9 px-2 text-left tabular-nums text-[13px] bg-[var(--tadbir-surface)] border border-[var(--tadbir-control-border)] rounded-lg focus:border-[var(--tadbir-primary)] focus:outline-none disabled:bg-[var(--tadbir-glass-subtle)]"
                            />
                            <button
                              type="button"
                              disabled={isLockedIssued}
                              title="تغییر نوع تخفیف ردیف (مبلغ یا درصد)"
                              onClick={() =>
                                handleUpdateLineDiscount(
                                  line.id,
                                  line.discountMode === 'amount' ? 'percent' : 'amount',
                                  0
                                )
                              }
                              className="h-9 px-2 rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] hover:bg-[var(--tadbir-surface-subtle)] text-[11.5px] font-medium text-[#33405A] shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              {line.discountMode === 'percent' ? '٪' : 'تومان'}
                            </button>
                          </div>
                          {calc.discountAmount > 0 && (
                            <p className="text-[11px] text-[var(--tadbir-warning-fg)] text-left tabular-nums">
                              − {formatToman(calc.discountAmount)}
                            </p>
                          )}
                        </div>

                        {/* Line Net Total + Remove */}
                        <div className="flex md:flex-col items-center md:items-end justify-between gap-1.5 pt-1">
                          <span className="md:hidden text-[12px] text-[var(--tadbir-text-muted)]">جمع ردیف:</span>
                          <span className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums whitespace-nowrap">
                            {formatToman(calc.netTotal, { withUnit: false })}
                          </span>
                          {!isLockedIssued && (
                            <button
                              type="button"
                              onClick={() => handleRemoveLine(line.id)}
                              aria-label={`حذف ${line.productName}`}
                              className="hidden md:inline-flex text-[#8B96AC] hover:text-[var(--tadbir-error-fg)] p-1 rounded transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Subtle Per-Line Warehouse Selector & Shortage Notice */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 text-[12px] text-[var(--tadbir-text-muted)]">
                        <div className="flex flex-wrap items-center gap-2 min-w-0 w-full sm:w-auto">
                          <WarehouseIcon className="w-3.5 h-3.5 text-[var(--tadbir-text-muted)] shrink-0" />
                          <span className="shrink-0">انبار ارسال ردیف:</span>
                          <div className="w-full sm:w-56">
                            <CustomSelect
                              size="sm"
                              disabled={isLockedIssued}
                              ariaLabel={`انتخاب انبار برای ${line.productName}`}
                              value={line.warehouseId}
                              onChange={(whId) => handleUpdateLineWarehouse(line.id, whId)}
                              options={warehouses.map((wh) => {
                                const st = computeProductStockSummary(stocks, line.productId, wh.id);
                                return {
                                  value: wh.id,
                                  label: `${wh.name} (${formatPersianNumber(st.availableQty)} قابل فروش)`,
                                };
                              })}
                            />
                          </div>
                        </div>

                        {isShortage && (
                          <span className="inline-flex items-center gap-1 text-[var(--tadbir-error-fg)] font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>
                              کسری {formatPersianNumber(line.quantity - effectiveAvailableQty)} عدد
                              در این انبار
                            </span>
                          </span>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
                </AnimatePresence>
              </div>
            )}
          </section>

          {/* Section 3: Order Notes */}
          <section className="woodsy-card p-5">
            <Field
              label="یادداشت سفارش و توضیحات بسته‌بندی / ارسال"
              htmlFor="invoice-notes"
              helperText="این یادداشت روی نسخه چاپی فاکتور و حواله انبار نمایش داده می‌شود."
            >
              <Textarea
                id="invoice-notes"
                disabled={isLockedIssued}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="مثلاً: بسته‌بندی هدیه، ارسال با باربری چاپار، یا توضیحات تسویه عمده..."
              />
            </Field>
          </section>

          {/* Issued Payments History (visible after issuance) */}
          {issuedInvoice && (
            <section className="woodsy-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">سوابق پرداخت این فاکتور</h2>
                {issuedInvoice.remainingAmount > 0 && (
                  <Button
                    variant="subtle"
                    size="sm"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => setPaymentModalOpen(true)}
                  >
                    ثبت دریافتی جدید
                  </Button>
                )}
              </div>

              {issuedInvoice.payments.length === 0 ? (
                <p className="text-[13px] text-[var(--tadbir-text-muted)] py-2">
                  هنوز دریافتی برای این فاکتور ثبت نشده است. فاکتور می‌تواند به صورت نسیه یا پرداخت‌نشده باقی بماند.
                </p>
              ) : (
                <div className="divide-y divide-[var(--tadbir-border-subtle)] border border-[var(--tadbir-border-subtle)] rounded-lg">
                  {issuedInvoice.payments.map((pay) => (
                    <div
                      key={pay.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[13px]"
                    >
                      <div>
                        <p className="font-medium text-[var(--tadbir-text-primary)]">
                          {pay.methodLabel} · {pay.accountName}
                        </p>
                        <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                          {pay.dateJalali} · کد پیگیری: <span className="font-mono">{pay.referenceNumber}</span>
                        </p>
                      </div>
                      <span className="font-semibold text-[var(--tadbir-success-fg)] tabular-nums">
                        {formatToman(pay.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* STICKY SUMMARY SIDEBAR (~30%) */}
        <aside className="lg:sticky lg:top-[84px] space-y-4">
          <div className="woodsy-card p-5 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--tadbir-border-subtle)]">
              <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">خلاصه مالی فاکتور</h2>
              <span className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
                {formatPersianNumber(items.length)} ردیف · {formatPersianNumber(totals.totalQuantity)} عدد
              </span>
            </div>

            {/* Invoice-Level Discount Input */}
            <div className="space-y-1.5">
              <label
                htmlFor="invoice-level-discount"
                className="text-[12.5px] font-medium text-[#33405A] block"
              >
                تخفیف کلی فاکتور
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="invoice-level-discount"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  disabled={isLockedIssued}
                  value={invoiceDiscountValue > 0 ? formatPersianNumber(invoiceDiscountValue) : ''}
                  placeholder="۰"
                  onChange={(e) => {
                    const raw = parseIntegerInput(e.target.value);
                    setInvoiceDiscountValue(
                      invoiceDiscountMode === 'percent' ? Math.min(100, raw) : raw
                    );
                  }}
                  className="w-full h-9 px-3 text-left tabular-nums text-[13.5px] bg-[var(--tadbir-surface)] border border-[var(--tadbir-control-border)] rounded-lg focus:border-[var(--tadbir-primary)] focus:outline-none disabled:bg-[var(--tadbir-glass-subtle)]"
                />
                <div className="inline-flex border border-[var(--tadbir-control-border)] rounded-xl overflow-hidden shrink-0">
                  <button
                    type="button"
                    disabled={isLockedIssued}
                    onClick={() => {
                      setInvoiceDiscountMode('amount');
                      setInvoiceDiscountValue(0);
                    }}
                    className={`h-9 px-2.5 text-[12px] font-medium cursor-pointer disabled:cursor-not-allowed ${
                      invoiceDiscountMode === 'amount'
                        ? 'bg-[var(--tadbir-primary)] text-white'
                        : 'bg-[var(--tadbir-glass-subtle)] text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-subtle)]'
                    }`}
                  >
                    تومان
                  </button>
                  <button
                    type="button"
                    disabled={isLockedIssued}
                    onClick={() => {
                      setInvoiceDiscountMode('percent');
                      setInvoiceDiscountValue(0);
                    }}
                    className={`h-9 px-2.5 text-[12px] font-medium cursor-pointer disabled:cursor-not-allowed ${
                      invoiceDiscountMode === 'percent'
                        ? 'bg-[var(--tadbir-primary)] text-white'
                        : 'bg-[var(--tadbir-glass-subtle)] text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-subtle)]'
                    }`}
                  >
                    ٪
                  </button>
                </div>
              </div>
            </div>

            {/* Totals Breakdown */}
            <div className="space-y-2.5 text-[13.5px] pt-1">
              <div className="flex items-center justify-between text-[var(--tadbir-text-secondary)]">
                <span>جمع ناخالص اقلام</span>
                <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                  {formatToman(totals.subtotal)}
                </span>
              </div>

              <div className="flex items-center justify-between text-[var(--tadbir-text-secondary)]">
                <span>تخفیف ردیف‌ها</span>
                <span
                  className={`tabular-nums ${
                    totals.itemDiscountsTotal > 0 ? 'text-[var(--tadbir-warning-fg)]' : 'text-[var(--tadbir-text-muted)]'
                  }`}
                >
                  {totals.itemDiscountsTotal > 0
                    ? `− ${formatToman(totals.itemDiscountsTotal)}`
                    : '۰ تومان'}
                </span>
              </div>

              <div className="flex items-center justify-between text-[var(--tadbir-text-secondary)]">
                <span>تخفیف کلی فاکتور</span>
                <span
                  className={`tabular-nums ${
                    totals.invoiceDiscountAmount > 0 ? 'text-[var(--tadbir-warning-fg)]' : 'text-[var(--tadbir-text-muted)]'
                  }`}
                >
                  {totals.invoiceDiscountAmount > 0
                    ? `− ${formatToman(totals.invoiceDiscountAmount)}`
                    : '۰ تومان'}
                </span>
              </div>

              <div className="pt-3 mt-1 border-t border-[var(--tadbir-border-subtle)] flex items-baseline justify-between">
                <span className="text-[14px] font-semibold text-[var(--tadbir-text-primary)]">مبلغ قابل پرداخت</span>
                <span className="text-[19px] font-bold text-[var(--tadbir-primary-text)] tabular-nums">
                  {formatToman(totals.netTotal)}
                </span>
              </div>

              {(issuedInvoice || editingIssuedInvoice) && (
                <div className="pt-2.5 border-t border-[var(--tadbir-border-subtle)] space-y-1.5 text-[13px]">
                  <div className="flex justify-between text-[var(--tadbir-success-fg)]">
                    <span>مبلغ دریافت‌شده</span>
                    <span className="tabular-nums font-medium">
                      {formatToman((issuedInvoice ?? editingIssuedInvoice)!.paidAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--tadbir-warning-fg)] font-medium">
                    <span>مانده قابل تسویه (پس از ذخیره)</span>
                    <span className="tabular-nums">
                      {formatToman(
                        Math.max(
                          0,
                          totals.netTotal - (issuedInvoice ?? editingIssuedInvoice)!.paidAmount
                        )
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Formal Proforma Validity Date Setting */}
            {!isEditingIssued && !issuedInvoice && (
              <div className="rounded-xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--tadbir-text-primary)]">
                    <Clock className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
                    تاریخ اعتبار پیش‌فاکتور رسمی
                  </span>
                  <div className="flex items-center gap-1">
                    {[7, 14, 30].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setProformaValidUntilJalali(addJalaliDays(issueDateJalali, d))}
                        className="px-1.5 py-0.5 rounded-md text-[11px] font-medium bg-[var(--tadbir-surface)] border border-[var(--tadbir-control-border)] text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-surface-selected)] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                      >
                        {formatPersianNumber(d)} روز
                      </button>
                    ))}
                  </div>
                </div>
                <JalaliDatePicker
                  size="sm"
                  value={proformaValidUntilJalali}
                  onChange={setProformaValidUntilJalali}
                  ariaLabel="تاریخ اعتبار پیش‌فاکتور رسمی"
                />
              </div>
            )}

            {/* Contextual Operational Alerts */}
            {stockShortageItems.length > 0 && !isLockedIssued && (
              <div className="bg-[#FDF8EE] border border-[#EEDCB8] rounded-lg px-3.5 py-2.5 text-[12.5px] text-[#8E5A10] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {formatPersianNumber(stockShortageItems.length)} ردیف بیش از موجودی قابل فروش انبار
                  انتخاب‌شده است.
                </span>
              </div>
            )}

            {/* Primary Actions */}
            {isEditingIssued && editingIssuedInvoice ? (
              <div className="space-y-2.5 pt-1">
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  icon={<Save className="w-4 h-4" />}
                  onClick={handleSaveIssuedEdit}
                >
                  ذخیره تغییرات فاکتور
                </Button>
                <Link to={`/sales/invoices/${editingIssuedInvoice.id}`} className="block">
                  <Button variant="secondary" size="md" className="w-full">
                    انصراف و بازگشت به جزئیات
                  </Button>
                </Link>
              </div>
            ) : !issuedInvoice ? (
              <div className="space-y-2.5 pt-1">
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  icon={<FileCheck2 className="w-4 h-4" />}
                  onClick={handleOpenReview}
                >
                  بازبینی و صدور فاکتور
                </Button>
                <Button
                  variant="subtle"
                  size="md"
                  className="w-full"
                  icon={<FileSpreadsheet className="w-4 h-4" />}
                  onClick={handleSaveProforma}
                >
                  صدور پیش‌فاکتور رسمی ({proformaValidUntilJalali})
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  className="w-full"
                  icon={<Save className="w-4 h-4" />}
                  onClick={handleSaveDraft}
                >
                  ذخیره به عنوان پیش‌نویس
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                {issuedInvoice.remainingAmount > 0 && (
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    icon={<CreditCard className="w-4 h-4" />}
                    onClick={() => setPaymentModalOpen(true)}
                  >
                    ثبت دریافت وجه
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="md"
                  className="w-full"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={handleStartNewInvoice}
                >
                  شروع فاکتور فروش جدید
                </Button>
              </div>
            )}
          </div>

          {/* Business Rules Transparency Note */}
          <div className="px-4 py-3 text-[12px] text-[var(--tadbir-text-secondary)] leading-relaxed border border-[var(--tadbir-border-subtle)] rounded-xl bg-[var(--tadbir-glass-subtle)]">
            <p className="font-medium text-[var(--tadbir-text-primary)] mb-1">قواعد عملیاتی فاکتور</p>
            <p>
              ذخیره پیش‌نویس تغییری در موجودی انبار ایجاد نمی‌کند. پس از صدور، قیمت‌های این فاکتور
              ثابت می‌ماند و ثبت پرداخت (جزئی یا کامل) به صورت مستقل انجام می‌شود.
            </p>
          </div>
        </aside>
      </div>

      {/* Modals */}
      <QuickCreateCustomerModal
        open={quickCustomerOpen}
        onClose={() => setQuickCustomerOpen(false)}
        defaultChannel={salesChannel}
        priceLists={priceLists}
        onCreate={(payload) => {
          const created = quickCreateParty(payload);
          handleSelectParty(created);
        }}
      />

      <InvoiceReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        salesChannel={salesChannel}
        party={selectedParty}
        warehouseName={defaultWarehouse?.name ?? 'انبار مرکزی تهران'}
        issueDateJalali={issueDateJalali}
        dueDateJalali={dueDateJalali}
        items={items}
        totals={totals}
        notes={notes}
        hasStockShortage={stockShortageItems.length > 0}
        deductStockOnIssue={deductStockOnIssue}
        onChangeDeductStock={setDeductStockOnIssue}
        onConfirmIssue={handleConfirmIssue}
      />

      <RecordPaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        invoice={issuedInvoice}
        onSubmitPayment={recordInvoicePayment}
      />
    </div>
  );
}
