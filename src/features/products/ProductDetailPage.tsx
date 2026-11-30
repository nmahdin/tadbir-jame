import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Edit3,
  Layers,
  PackagePlus,
  ShoppingBag,
  Tag,
  Warehouse,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { useAdminStore } from '../../services/store';
import { computeProductStockSummary } from '../../domain/invoice';
import {
  formatVariantDisplayLabel,
  getActiveProductVariants,
  getProductVariableAttributes,
} from '../../domain/productVariants';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import { QuickPurchaseModal } from '../purchasing/QuickPurchaseModal';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { products, stocks, warehouses, priceLists, stockMovements } = useAdminStore();

  const product = useMemo(() => products.find((p) => p.id === id) ?? null, [products, id]);

  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);

  const totalStock = useMemo(
    () => (product ? computeProductStockSummary(stocks, product.id) : null),
    [product, stocks]
  );

  const warehouseStocks = useMemo(() => {
    if (!product) return [];
    return warehouses.map((wh) => ({
      warehouse: wh,
      stock: computeProductStockSummary(stocks, product.id, wh.id),
    }));
  }, [product, stocks, warehouses]);

  const productMovements = useMemo(
    () => (product ? stockMovements.filter((m) => m.productId === product.id).slice(0, 6) : []),
    [product, stockMovements]
  );

  const variableAttributes = useMemo(
    () => (product ? getProductVariableAttributes(product) : []),
    [product]
  );

  const activeVariants = useMemo(
    () => (product ? getActiveProductVariants(product) : []),
    [product]
  );

  const groupedAttributes = useMemo(() => {
    if (!product) return [];
    const map = new Map<string, typeof variableAttributes>();
    for (const attr of variableAttributes) {
      const grp = attr.group || 'مشخصات عمومی';
      const arr = map.get(grp) ?? [];
      arr.push(attr);
      map.set(grp, arr);
    }
    return Array.from(map.entries());
  }, [product, variableAttributes]);

  if (!product || !totalStock) {
    return (
      <div className="woodsy-card">
        <EmptyState
          title="محصول موردنظر یافت نشد"
          description="ممکن است شناسه کالا تغییر کرده یا از فهرست حذف شده باشد."
          action={
            <Button variant="primary" onClick={() => navigate('/products')}>
              بازگشت به فهرست محصولات
            </Button>
          }
        />
      </div>
    );
  }

  const gallery = product.gallery?.length ? product.gallery : [product.imageUrl];
  const activeImg = selectedImage && gallery.includes(selectedImage) ? selectedImage : product.imageUrl;
  const grossMarginPercent =
    product.pricing.retailStandardPrice > 0
      ? Math.round(
          ((product.pricing.retailStandardPrice - product.pricing.averageInventoryValuation) /
            product.pricing.retailStandardPrice) *
            100
        )
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={product.name}
        subtitle={`${product.englishName} · دسته‌بندی: ${product.categoryName}`}
        meta={
          <span className="inline-flex items-center gap-2">
            <span className="font-mono text-[var(--tadbir-text-primary)] font-medium">{product.sku}</span>
            <span aria-hidden="true">·</span>
            <StatusText
              tone={
                product.status === 'published'
                  ? 'success'
                  : product.status === 'draft'
                    ? 'neutral'
                    : 'warning'
              }
              label={
                product.status === 'published'
                  ? 'منتشرشده در فروشگاه'
                  : product.status === 'draft'
                    ? 'پیش‌نویس'
                    : 'بایگانی‌شده'
              }
            />
            <span aria-hidden="true">·</span>
            <span>آخرین بروزرسانی: {product.updatedAtJalali}</span>
          </span>
        }
        backTo="/products"
        backLabel="بازگشت به فهرست محصولات"
        actions={
          <>
            <Button
              variant="subtle"
              icon={<PackagePlus className="w-4 h-4" />}
              onClick={() => setPurchaseModalOpen(true)}
            >
              ثبت خرید جدید برای این کالا
            </Button>
            <Link to={`/products/${product.id}/edit`}>
              <Button variant="primary" icon={<Edit3 className="w-4 h-4" />}>
                ویرایش اطلاعات محصول
              </Button>
            </Link>
          </>
        }
      />

      {/* Top Operational Summary Strip */}
      <section className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">قیمت فروش خرده‌فروشی</p>
          <p className="text-[20px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
            {formatToman(product.pricing.retailStandardPrice)}
          </p>
          <p className="text-[12px] text-[var(--tadbir-success-fg)] mt-1 tabular-nums">
            {product.pricing.promotionalPrice
              ? `قیمت جشنواره: ${formatToman(product.pricing.promotionalPrice)}`
              : `حاشیه سود ناخالص: ${formatPersianNumber(grossMarginPercent)}٪`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">موجودی قابل فروش کل</p>
          <p
            className={`text-[20px] font-semibold tabular-nums mt-1.5 ${
              totalStock.availableQty <= product.lowStockThreshold
                ? 'text-[var(--tadbir-warning-fg)]'
                : 'text-[var(--tadbir-text-primary)]'
            }`}
          >
            {formatPersianNumber(totalStock.availableQty)} عدد
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
            فیزیکی {formatPersianNumber(totalStock.physicalQty)} · رزرو{' '}
            {formatPersianNumber(totalStock.reservedQty)} · آستانه{' '}
            {formatPersianNumber(product.lowStockThreshold)}
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">آخرین قیمت خرید</p>
          <p className="text-[20px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums mt-1.5">
            {formatToman(product.pricing.lastPurchasePrice)}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
            میانگین موزون انبار: {formatToman(product.pricing.averageInventoryValuation)}
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">تنوع‌ها و ویژگی‌های متغیر</p>
          <p className="text-[20px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums mt-1.5">
            {formatPersianNumber(variableAttributes.length)} ویژگی متغیر
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-1 tabular-nums">
            {activeVariants.length > 0
              ? `${formatPersianNumber(activeVariants.length)} تنوع رنگ و اندازه`
              : 'محصول تک‌مدل (بدون تنوع)'}{' '}
            · {formatPersianNumber(product.pricing.purchaseHistory.length)} سابقه خرید
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Column: Overview, Dynamic Attributes, Purchase History */}
        <div className="lg:col-span-8 space-y-6">
          {/* Gallery + Description */}
          <section className="woodsy-card p-5 grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-5 space-y-3">
              <div className="aspect-square rounded-2xl overflow-hidden border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)]">
                <ProgressiveImage
                  src={activeImg}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              </div>
              {gallery.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto">
                  {gallery.map((img, i) => (
                    <button
                      key={`${img}-${i}`}
                      type="button"
                      onClick={() => setSelectedImage(img)}
                      className={`w-14 h-14 rounded-xl overflow-hidden border shrink-0 cursor-pointer transition-all ${
                        activeImg === img
                          ? 'border-[var(--tadbir-primary)] ring-2 ring-[var(--tadbir-primary)]/20'
                          : 'border-[var(--tadbir-border-subtle)] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <ProgressiveImage
                        src={img}
                        alt={`تصویر ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="md:col-span-7 space-y-4">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                  معرفی و مشخصات پایه
                </h2>
                <p className="text-[13.5px] text-[var(--tadbir-text-secondary)] mt-2 leading-relaxed">
                  {product.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--tadbir-border-subtle)] text-[13px]">
                <div>
                  <span className="text-[var(--tadbir-text-muted)] text-[12px] block">
                    دسته‌بندی محصول
                  </span>
                  <span className="font-medium text-[var(--tadbir-text-primary)]">
                    {product.categoryName}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[var(--tadbir-text-muted)] text-[12px] block">
                    نشانی فروشگاه (Slug)
                  </span>
                  <span
                    className="font-mono text-[12px] text-[#2563EB] dark:text-blue-400 block truncate text-left"
                    dir="ltr"
                    title={`/${product.seo.slug}`}
                  >
                    /{product.seo.slug}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--tadbir-border-subtle)]">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <p className="text-[12.5px] font-semibold text-[#334155] dark:text-slate-200">
                    تنوع‌های رنگ و اندازه
                  </p>
                  <Link
                    to={`/products/${product.id}/edit#variants`}
                    className="text-[11.5px] font-medium text-[#2563EB] dark:text-blue-400 hover:underline"
                  >
                    مدیریت تنوع‌ها
                  </Link>
                </div>

                {activeVariants.length === 0 ? (
                  <div className="py-3 px-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-dashed border-[var(--tadbir-control-border)] text-[12.5px] text-[var(--tadbir-text-secondary)]">
                    این کالا به صورت <strong className="text-[var(--tadbir-text-primary)]">تک‌مدل (بدون تنوع رنگ و اندازه)</strong> عرضه می‌شود و مستقیم با کد SKU اصلی در فاکتور ثبت می‌گردد.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeVariants.map((v) => (
                      <div
                        key={v.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] py-2 px-3 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {v.colorHex && (
                            <span
                              aria-hidden="true"
                              className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 shrink-0 shadow-xs"
                              style={{ backgroundColor: v.colorHex }}
                              title={v.colorName ?? v.title}
                            />
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--tadbir-text-primary)] truncate">
                              {v.title}
                            </p>
                            <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                              <span>{formatVariantDisplayLabel(v)}</span>
                              {typeof v.stockQty === 'number' && (
                                <span className="tabular-nums">
                                  · موجودی تنوع: {formatPersianNumber(v.stockQty)} عدد
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          {v.priceDelta !== 0 && (
                            <span
                              dir="ltr"
                              className={`text-[11.5px] font-semibold tabular-nums px-2 py-0.5 rounded-lg ${
                                v.priceDelta > 0
                                  ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-300'
                                  : 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {v.priceDelta > 0 ? `+${formatToman(v.priceDelta)}` : formatToman(v.priceDelta)}
                            </span>
                          )}
                          <span className="font-mono text-[11.5px] text-[var(--tadbir-text-secondary)]">
                            {v.sku}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Dynamic Attributes Section */}
          <section className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                  ویژگی‌های فنی و پویا محصول
                </h2>
              </div>
              <Link
                to={`/products/${product.id}/edit#attributes`}
                className="text-[12.5px] font-medium text-[var(--tadbir-primary-text)] hover:underline"
              >
                افزودن یا ویرایش ویژگی‌ها
              </Link>
            </div>

            {groupedAttributes.length === 0 ? (
              <div className="px-5 py-8 text-center text-[13px] text-[var(--tadbir-text-muted)]">
                ویژگی پویایی برای این محصول ثبت نشده است. از بخش ویرایش محصول می‌توانید ویژگی دلخواه اضافه کنید.
              </div>
            ) : (
              <div className="divide-y divide-[var(--tadbir-border-subtle)]">
                {groupedAttributes.map(([groupName, attrs]) => (
                  <div key={groupName} className="p-5 space-y-3">
                    <h3 className="text-[12.5px] font-semibold text-[var(--tadbir-primary-text)]">{groupName}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {attrs.map((attr) => (
                        <div
                          key={attr.id}
                          className="p-3 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] flex items-start justify-between gap-2"
                        >
                          <div>
                            <p className="text-[12px] text-[var(--tadbir-text-muted)]">{attr.label}</p>
                            <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)] mt-0.5">
                              {attr.value}
                            </p>
                          </div>
                          <span className="text-[11px] text-[var(--tadbir-text-muted)] shrink-0">
                            {attr.showOnStorefront ? 'عمومی' : 'داخلی'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Purchase History Table + Quick Restock CTA */}
          <section className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <div>
                  <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">
                    تاریخچه خریدها و تأمین این محصول
                  </h2>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)]">
                    ثبت خرید جدید بلافاصله موجودی انبار و بهای تمام‌شده را به‌روزرسانی می‌کند.
                  </p>
                </div>
              </div>
              <Button
                variant="subtle"
                size="sm"
                icon={<PackagePlus className="w-3.5 h-3.5" />}
                onClick={() => setPurchaseModalOpen(true)}
              >
                ثبت خرید جدید
              </Button>
            </div>

            {product.pricing.purchaseHistory.length === 0 ? (
              <div className="px-5 py-8 text-center text-[13px] text-[var(--tadbir-text-muted)]">
                هنوز سابقه خریدی برای این محصول ثبت نشده است.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
                    <tr>
                      <th className="py-2.5 px-4 text-right font-medium">سند خرید</th>
                      <th className="py-2.5 px-4 text-right font-medium">تأمین‌کننده</th>
                      <th className="py-2.5 px-4 text-right font-medium">تاریخ</th>
                      <th className="py-2.5 px-4 text-center font-medium">تعداد</th>
                      <th className="py-2.5 px-4 text-left font-medium">قیمت واحد خرید</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                    {product.pricing.purchaseHistory.map((rec) => (
                      <tr key={rec.id} className="h-[48px] hover:bg-[var(--tadbir-surface-hover)]">
                        <td className="px-4 font-mono text-[var(--tadbir-primary-text)] font-medium">{rec.invoiceRef}</td>
                        <td className="px-4">
                          <Link
                            to={`/parties/${rec.supplierId}`}
                            className="text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)] font-medium"
                          >
                            {rec.supplierName}
                          </Link>
                        </td>
                        <td className="px-4 tabular-nums text-[var(--tadbir-text-secondary)]">{rec.dateJalali}</td>
                        <td className="px-4 text-center tabular-nums font-medium">
                          {formatPersianNumber(rec.quantityPurchased)} عدد
                        </td>
                        <td className="px-4 text-left tabular-nums font-semibold text-[var(--tadbir-text-primary)]">
                          {formatToman(rec.unitCost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Left Column: Multi-Warehouse Stock, Multi-Tier Pricing, Recent Stock Movements */}
        <div className="lg:col-span-4 space-y-6">
          {/* Warehouse Breakdown */}
          <section className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Warehouse className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">موجودی به تفکیک انبار</h2>
              </div>
              <Link to="/inventory" className="text-[12px] text-[var(--tadbir-primary-text)] hover:underline">
                انتقال انبار
              </Link>
            </div>
            <div className="divide-y divide-[var(--tadbir-border-subtle)]">
              {warehouseStocks.map(({ warehouse, stock }) => (
                <div key={warehouse.id} className="px-5 py-3.5 flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">{warehouse.name}</p>
                    <p className="text-[11.5px] text-[var(--tadbir-text-muted)] tabular-nums mt-0.5">
                      فیزیکی: {formatPersianNumber(stock.physicalQty)} · رزرو:{' '}
                      {formatPersianNumber(stock.reservedQty)}
                    </p>
                  </div>
                  <span className="text-[14px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums">
                    {formatPersianNumber(stock.availableQty)} قابل فروش
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Pricing Matrix Snapshot */}
          <section className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">ساختار قیمت‌گذاری</h2>
              </div>
              <Link to="/pricing" className="text-[12px] text-[var(--tadbir-primary-text)] hover:underline">
                شبیه‌ساز قیمت
              </Link>
            </div>
            <div className="p-5 space-y-3 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--tadbir-text-secondary)]">خرده‌فروشی استاندارد</span>
                <span className="font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                  {formatToman(product.pricing.retailStandardPrice)}
                </span>
              </div>
              {priceLists
                .filter((pl) => pl.channel === 'wholesale')
                .map((pl) => (
                  <div key={pl.id} className="flex items-center justify-between">
                    <span className="text-[var(--tadbir-text-secondary)]">{pl.name}</span>
                    <span className="font-medium text-[var(--tadbir-text-primary)] tabular-nums">
                      {product.pricing.wholesalePartnerPrices[pl.id]
                        ? formatToman(product.pricing.wholesalePartnerPrices[pl.id])
                        : '—'}
                    </span>
                  </div>
                ))}

              {product.pricing.quantityTiers.length > 0 && (
                <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-1.5">
                  <p className="text-[12px] font-medium text-[var(--tadbir-primary-text)]">پله‌های تعدادی</p>
                  {product.pricing.quantityTiers.map((tier, idx) => (
                    <div key={idx} className="flex items-center justify-between text-[12.5px]">
                      <span className="text-[var(--tadbir-text-secondary)]">{tier.label}</span>
                      <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)]">
                        {formatToman(tier.unitPrice)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {product.pricing.customerNegotiatedPrices.length > 0 && (
                <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] space-y-1.5">
                  <p className="text-[12px] font-medium text-[var(--tadbir-primary-text)]">قیمت‌های توافقی مشتریان</p>
                  {product.pricing.customerNegotiatedPrices.map((np) => (
                    <div key={np.partyId} className="flex items-center justify-between text-[12.5px]">
                      <Link
                        to={`/parties/${np.partyId}`}
                        className="text-[var(--tadbir-primary-text)] hover:underline truncate"
                      >
                        {np.partyName}
                      </Link>
                      <span className="tabular-nums font-semibold text-[var(--tadbir-success-fg)] shrink-0">
                        {formatToman(np.unitPrice)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Recent Stock Movements */}
          <section className="woodsy-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)]">
              <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">آخرین گردش‌های انبار</h2>
            </div>
            <div className="divide-y divide-[var(--tadbir-border-subtle)]">
              {productMovements.length === 0 ? (
                <p className="px-5 py-5 text-[12.5px] text-[var(--tadbir-text-muted)]">گردشی ثبت نشده است.</p>
              ) : (
                productMovements.map((mv) => (
                  <div key={mv.id} className="px-5 py-3 flex items-center justify-between gap-2 text-[12.5px]">
                    <div className="min-w-0">
                      <p className="text-[var(--tadbir-text-primary)] font-medium truncate">{mv.note}</p>
                      <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                        {mv.warehouseName} · {mv.dateJalali}
                      </p>
                    </div>
                    <span
                      dir="ltr"
                      className={`font-semibold tabular-nums shrink-0 ${
                        mv.quantityDelta > 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'
                      }`}
                    >
                      {mv.quantityDelta > 0 ? `+${formatPersianNumber(mv.quantityDelta)}` : formatPersianNumber(mv.quantityDelta)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <QuickPurchaseModal
        open={purchaseModalOpen}
        onClose={() => setPurchaseModalOpen(false)}
        product={product}
      />
    </div>
  );
}
