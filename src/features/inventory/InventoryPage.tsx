import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, Search, Warehouse as WarehouseIcon } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { Field, Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { useAdminStore } from '../../services/store';
import { computeProductStockSummary } from '../../domain/invoice';
import { formatPersianNumber } from '../../domain/formatters';
import type { StockMovementType } from '../../domain/types';

const MOVEMENT_LABELS: Record<StockMovementType, string> = {
  purchase_in: 'ورود خرید',
  sales_out: 'خروج فروش',
  transfer_out: 'انتقال خروجی',
  transfer_in: 'انتقال ورودی',
  reservation: 'رزرو فاکتور',
  adjustment: 'تعدیل انبارگردانی',
};

export function InventoryPage({
  defaultTab = 'stocks',
}: {
  defaultTab?: 'stocks' | 'movements' | 'transfers';
}) {
  const { products, warehouses, stocks, stockMovements, createStockTransfer } = useAdminStore();

  const [viewTab, setViewTab] = useState<'stocks' | 'movements'>(
    defaultTab === 'movements' ? 'movements' : 'stocks'
  );
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(defaultTab === 'transfers');

  useEffect(() => {
    setViewTab(defaultTab === 'movements' ? 'movements' : 'stocks');
    if (defaultTab === 'transfers') setTransferModalOpen(true);
  }, [defaultTab]);

  // Transfer form state
  const [trProductId, setTrProductId] = useState(products[0]?.id ?? '');
  const [trFromWh, setTrFromWh] = useState(warehouses[0]?.id ?? 'wh-central');
  const [trToWh, setTrToWh] = useState(warehouses[1]?.id ?? 'wh-west');
  const [trQty, setTrQty] = useState(2);
  const [trNote, setTrNote] = useState('');
  const [trError, setTrError] = useState<string | null>(null);

  const sourceAvailable = useMemo(
    () => computeProductStockSummary(stocks, trProductId, trFromWh).availableQty,
    [stocks, trFromWh, trProductId]
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .map((product) => {
        const activeSummary = computeProductStockSummary(
          stocks,
          product.id,
          selectedWarehouseId === 'all' ? undefined : selectedWarehouseId
        );
        const perWarehouse = warehouses.map((wh) => ({
          warehouse: wh,
          ...computeProductStockSummary(stocks, product.id, wh.id),
        }));
        const isLow = activeSummary.availableQty <= product.lowStockThreshold;
        return { product, activeSummary, perWarehouse, isLow };
      })
      .filter(({ product, isLow }) => {
        if (onlyLowStock && !isLow) return false;
        if (!q) return true;
        return (
          product.name.toLowerCase().includes(q) ||
          product.sku.toLowerCase().includes(q)
        );
      });
  }, [onlyLowStock, products, search, selectedWarehouseId, stocks, warehouses]);

  const handleOpenTransfer = (productId?: string) => {
    if (productId) setTrProductId(productId);
    setTrError(null);
    setTrQty(1);
    setTrNote('');
    setTransferModalOpen(true);
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createStockTransfer({
      productId: trProductId,
      fromWarehouseId: trFromWh,
      toWarehouseId: trToWh,
      quantity: trQty,
      note: trNote,
    });
    if (!res.ok) {
      setTrError(res.error ?? 'خطا در ثبت انتقال.');
      return;
    }
    setTransferModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          defaultTab === 'movements'
            ? 'تاریخچه گردش کالا در انبارها'
            : 'مدیریت موجودی و انبارها'
        }
        subtitle="تفکیک دقیق موجودی فیزیکی، موجودی رزروشده و موجودی قابل فروش در انبارهای وودزی تویز."
        actions={
          <Button
            variant="primary"
            icon={<ArrowLeftRight className="w-4 h-4" />}
            onClick={() => handleOpenTransfer()}
          >
            ثبت انتقال بین انبارها
          </Button>
        }
      />

      {/* Warehouses Strip */}
      <section className="woodsy-card grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        {warehouses.map((wh) => {
          const whStocks = stocks.filter((s) => s.warehouseId === wh.id);
          const physical = whStocks.reduce((a, b) => a + b.physicalQty, 0);
          const reserved = whStocks.reduce((a, b) => a + b.reservedQty, 0);
          const available = Math.max(0, physical - reserved);
          const isSelected = selectedWarehouseId === wh.id;

          return (
            <button
              key={wh.id}
              type="button"
              onClick={() => setSelectedWarehouseId(isSelected ? 'all' : wh.id)}
              className={`p-5 text-right transition-colors cursor-pointer ${
                isSelected ? 'bg-[var(--tadbir-glass-subtle)]' : 'hover:bg-[var(--tadbir-glass-subtle)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-semibold text-[14.5px] text-[var(--tadbir-text-primary)]">
                  <WarehouseIcon className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                  <span>{wh.name}</span>
                </span>
                <span className="font-mono text-[11.5px] text-[var(--tadbir-text-muted)]">{wh.code}</span>
              </div>
              <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1">
                {wh.city} · مسئول: {wh.managerName}
              </p>
              <div className="mt-3 pt-3 border-t border-[var(--tadbir-border-subtle)] flex items-center justify-between text-[12.5px] tabular-nums">
                <span className="text-[var(--tadbir-text-secondary)]">
                  فیزیکی: <strong className="text-[var(--tadbir-text-primary)]">{formatPersianNumber(physical)}</strong>
                </span>
                <span className="text-[var(--tadbir-warning-fg)]">
                  رزرو: <strong>{formatPersianNumber(reserved)}</strong>
                </span>
                <span className="text-[var(--tadbir-success-fg)]">
                  قابل فروش: <strong>{formatPersianNumber(available)}</strong>
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Animated Section Switcher */}
      <AnimatedTabs
        layoutId="inventory-view-tabs"
        variant="underline"
        activeId={viewTab}
        onChange={(v) => setViewTab(v as 'stocks' | 'movements')}
        tabs={[
          { id: 'stocks', label: 'ماتریس موجودی انبارها', count: products.length },
          { id: 'movements', label: 'تاریخچه گردش کالا و انتقال‌ها', count: stockMovements.length },
        ]}
      />

      <AnimatedTabPanel tabKey={viewTab}>
      {/* Multi-Warehouse Stock Matrix */}
      {viewTab === 'stocks' && (
        <section className="woodsy-card overflow-hidden">
          <div className="p-4 border-b border-[var(--tadbir-border-subtle)] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-full sm:w-72">
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جستجوی محصول یا کد SKU..."
                  startIcon={<Search className="w-4 h-4" />}
                />
              </div>

              <div className="w-full sm:w-52">
                <Select
                  aria-label="فیلتر انبار"
                  value={selectedWarehouseId}
                  onChange={(e) => setSelectedWarehouseId(e.target.value)}
                >
                  <option value="all">همه انبارها (تجمیعی)</option>
                  {warehouses.map((wh) => (
                    <option key={wh.id} value={wh.id}>
                      {wh.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <Checkbox
              checked={onlyLowStock}
              onChange={setOnlyLowStock}
              label="فقط کالاهای دارای هشدار کمبود موجودی"
            />
          </div>

          {rows.length === 0 ? (
            <EmptyState
              title="کالایی با این شرایط یافت نشد"
              description="فیلتر انبار یا عبارت جستجو را تغییر دهید."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
                  <tr>
                    <th className="py-3 px-4 text-right font-medium">محصول</th>
                    <th className="py-3 px-4 text-center font-medium">فیزیکی</th>
                    <th className="py-3 px-4 text-center font-medium">رزروشده</th>
                    <th className="py-3 px-4 text-center font-medium">قابل فروش</th>
                    <th className="py-3 px-4 text-right font-medium">توزیع در انبارها</th>
                    <th className="py-3 px-4 text-right font-medium">وضعیت</th>
                    <th className="py-3 px-4 text-left font-medium">اقدام</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                  {rows.map(({ product, activeSummary, perWarehouse, isLow }) => (
                    <tr key={product.id} className="h-[60px] hover:bg-[var(--tadbir-glass-subtle)]">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <ProductThumb src={product.imageUrl} alt={product.name} size="sm" />
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--tadbir-text-primary)] truncate max-w-[220px]">
                              {product.name}
                            </p>
                            <p className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)]">{product.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 text-center tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                        {formatPersianNumber(activeSummary.physicalQty)}
                      </td>
                      <td className="px-4 text-center tabular-nums text-[var(--tadbir-warning-fg)]">
                        {formatPersianNumber(activeSummary.reservedQty)}
                      </td>
                      <td className="px-4 text-center tabular-nums font-semibold text-[var(--tadbir-success-fg)]">
                        {formatPersianNumber(activeSummary.availableQty)}
                      </td>
                      <td className="px-4 text-[12px] text-[var(--tadbir-text-secondary)] tabular-nums">
                        {perWarehouse.map((pw, idx) => (
                          <span key={pw.warehouse.id}>
                            {idx > 0 && ' · '}
                            {pw.warehouse.name.replace('انبار ', '')}:{' '}
                            <strong className="text-[var(--tadbir-text-primary)]">
                              {formatPersianNumber(pw.availableQty)}
                            </strong>
                          </span>
                        ))}
                      </td>
                      <td className="px-4 whitespace-nowrap">
                        {isLow ? (
                          <StatusText
                            tone="warning"
                            label={`کمبود (آستانه ${formatPersianNumber(product.lowStockThreshold)})`}
                          />
                        ) : (
                          <StatusText tone="success" label="موجودی مناسب" />
                        )}
                      </td>
                      <td className="px-4 text-left whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<ArrowLeftRight className="w-3.5 h-3.5" />}
                          onClick={() => handleOpenTransfer(product.id)}
                        >
                          انتقال
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Stock Movement History */}
      {viewTab === 'movements' && (
      <section className="woodsy-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between">
          <div>
            <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
              تاریخچه گردش کالا و انتقال‌ها
            </h2>
            <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
              ثبت دقیق ورود، خروج فروش، رزرو فاکتور و حواله‌های انتقال بین انبارها
            </p>
          </div>
          <span className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
            {formatPersianNumber(stockMovements.length)} سند ثبت‌شده
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
              <tr>
                <th className="py-2.5 px-4 text-right font-medium">تاریخ</th>
                <th className="py-2.5 px-4 text-right font-medium">کالا</th>
                <th className="py-2.5 px-4 text-right font-medium">انبار</th>
                <th className="py-2.5 px-4 text-right font-medium">نوع عملیات</th>
                <th className="py-2.5 px-4 text-center font-medium">تغییر تعداد</th>
                <th className="py-2.5 px-4 text-right font-medium">مرجع و شرح</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
              {stockMovements.map((mv) => (
                <tr key={mv.id} className="h-[52px] hover:bg-[var(--tadbir-glass-subtle)]">
                  <td className="px-4 tabular-nums text-[var(--tadbir-text-secondary)] whitespace-nowrap">
                    {mv.dateJalali}
                  </td>
                  <td className="px-4">
                    <p className="font-medium text-[var(--tadbir-text-primary)]">{mv.productName}</p>
                    <p className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)]">{mv.sku}</p>
                  </td>
                  <td className="px-4 text-[var(--tadbir-text-secondary)] whitespace-nowrap">{mv.warehouseName}</td>
                  <td className="px-4 text-[var(--tadbir-text-primary)] whitespace-nowrap">
                    {MOVEMENT_LABELS[mv.type]}
                  </td>
                  <td
                    className={`px-4 text-center font-semibold tabular-nums whitespace-nowrap ${
                      mv.quantityDelta > 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-warning-fg)]'
                    }`}
                  >
                    {mv.quantityDelta > 0
                      ? `+${formatPersianNumber(mv.quantityDelta)}`
                      : formatPersianNumber(mv.quantityDelta)}
                  </td>
                  <td className="px-4 text-[12.5px] text-[var(--tadbir-text-secondary)]">
                    <span className="font-mono text-[var(--tadbir-text-primary)]">{mv.referenceCode}</span> · {mv.note}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      )}
      </AnimatedTabPanel>

      {/* Stock Transfer Modal */}
      <Modal
        open={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        title="ثبت حواله انتقال کالا بین انبارها"
        subtitle="انتقال صرفاً از محل موجودی قابل فروش (غیررزرو) انبار مبدأ مجاز است."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTransferModalOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="stock-transfer-form"
              icon={<ArrowLeftRight className="w-4 h-4" />}
            >
              تأیید و ثبت انتقال (شبیه‌سازی)
            </Button>
          </>
        }
      >
        <form id="stock-transfer-form" onSubmit={handleTransferSubmit} className="space-y-4">
          {trError && (
            <div
              role="alert"
              className="bg-[#FDF2F3] border border-[#F2C6CC] text-[#A22938] rounded-lg px-3.5 py-2.5 text-[12.5px] flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{trError}</span>
            </div>
          )}

          <Field label="انتخاب کالا" htmlFor="tr-prod" required>
            <Select
              id="tr-prod"
              value={trProductId}
              onChange={(e) => {
                setTrProductId(e.target.value);
                setTrError(null);
              }}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="انبار مبدأ" htmlFor="tr-from" required>
              <Select
                id="tr-from"
                value={trFromWh}
                onChange={(e) => {
                  setTrFromWh(e.target.value);
                  setTrError(null);
                }}
              >
                {warehouses.map((wh) => (
                  <option key={wh.id} value={wh.id}>
                    {wh.name}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="انبار مقصد" htmlFor="tr-to" required>
              <Select
                id="tr-to"
                value={trToWh}
                onChange={(e) => {
                  setTrToWh(e.target.value);
                  setTrError(null);
                }}
              >
                {warehouses.map((wh) => (
                  <option key={wh.id} value={wh.id}>
                    {wh.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] rounded-lg px-3.5 py-2.5 text-[12.5px] flex items-center justify-between">
            <span className="text-[var(--tadbir-text-secondary)]">حداکثر موجودی قابل انتقال در انبار مبدأ:</span>
            <strong className="tabular-nums text-[var(--tadbir-text-primary)]">
              {formatPersianNumber(sourceAvailable)} عدد
            </strong>
          </div>

          <Field label="تعداد انتقال" htmlFor="tr-qty" required>
            <Input
              id="tr-qty"
              type="number"
              min={1}
              value={trQty}
              onChange={(e) => {
                setTrQty(Number(e.target.value) || 0);
                setTrError(null);
              }}
            />
          </Field>

          <Field label="توضیحات حواله (اختیاری)" htmlFor="tr-note">
            <Textarea
              id="tr-note"
              value={trNote}
              onChange={(e) => setTrNote(e.target.value)}
              placeholder="مثلاً: تأمین موجودی شعبه غرب برای فروش آخر هفته..."
              className="min-h-[70px]"
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
