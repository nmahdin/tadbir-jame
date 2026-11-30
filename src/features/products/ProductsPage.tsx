import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  CheckCircle2,
  Edit3,
  Eye,
  FileEdit,
  PackagePlus,
  Plus,
  RefreshCw,
  Tag,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { AdvancedDataTable, type DataTableColumn } from '../../components/ui/DataTable';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { StatusText } from '../../components/ui/StateViews';
import { useAdminStore } from '../../services/store';
import { computeProductStockSummary } from '../../domain/invoice';
import {
  findVariableAttributeValue,
  getActiveProductVariants,
  getProductVariableAttributes,
} from '../../domain/productVariants';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import type { Product, ProductStatus } from '../../domain/types';
import { QuickPurchaseModal } from '../purchasing/QuickPurchaseModal';

export function ProductsPage() {
  const navigate = useNavigate();
  const { products, categories, stocks, bulkUpdateProductsStatus } = useAdminStore();

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProductStatus>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'healthy'>('all');
  const [loading, setLoading] = useState(false);
  const [purchaseProduct, setPurchaseProduct] = useState<Product | null>(null);

  const enriched = useMemo(() => {
    return products.map((product) => ({
      product,
      stock: computeProductStockSummary(stocks, product.id),
    }));
  }, [products, stocks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter(({ product, stock }) => {
      if (categoryFilter !== 'all' && product.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'all' && product.status !== statusFilter) return false;
      if (stockFilter === 'low' && stock.availableQty > product.lowStockThreshold) return false;
      if (stockFilter === 'healthy' && stock.availableQty <= product.lowStockThreshold) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        product.englishName.toLowerCase().includes(q)
      );
    });
  }, [enriched, categoryFilter, statusFilter, stockFilter, query]);

  const handleRefresh = () => {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 420);
  };

  const columns = useMemo<DataTableColumn<(typeof enriched)[number]>[]>(
    () => [
      {
        id: 'product',
        header: 'محصول',
        sortable: true,
        sortValue: (row) => row.product.name,
        csvValue: (row) => row.product.name,
        render: ({ product }) => {
          const ageRange = findVariableAttributeValue(product, ['رده سنی']);
          const attrCount = getProductVariableAttributes(product).length;
          const activeVarCount = getActiveProductVariants(product).length;
          return (
            <div className="flex items-center gap-3 min-w-[220px]">
              <ProductThumb src={product.imageUrl} alt={product.name} size="md" />
              <div className="min-w-0">
                <Link
                  to={`/products/${product.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="font-medium text-[var(--tadbir-text-primary)] hover:text-[#2563EB] dark:hover:text-blue-400 block truncate"
                >
                  {product.name}
                </Link>
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                  {ageRange ? `${ageRange} · ` : ''}
                  {activeVarCount > 0
                    ? `${formatPersianNumber(activeVarCount)} تنوع`
                    : 'تک‌مدل'}{' '}
                  · {formatPersianNumber(attrCount)} ویژگی
                </p>
              </div>
            </div>
          );
        },
      },
      {
        id: 'sku',
        header: 'کد SKU',
        sortable: true,
        sortValue: (row) => row.product.sku,
        csvValue: (row) => row.product.sku,
        render: ({ product }) => (
          <span className="font-mono text-[12.5px] text-[var(--tadbir-text-secondary)] whitespace-nowrap">
            {product.sku}
          </span>
        ),
      },
      {
        id: 'category',
        header: 'دسته‌بندی',
        sortable: true,
        sortValue: (row) => row.product.categoryName,
        csvValue: (row) => row.product.categoryName,
        render: ({ product }) => (
          <span className="text-[var(--tadbir-text-secondary)] whitespace-nowrap">{product.categoryName}</span>
        ),
      },
      {
        id: 'price',
        header: 'قیمت فروش پایه',
        align: 'left',
        sortable: true,
        sortValue: (row) => row.product.pricing.retailStandardPrice,
        csvValue: (row) => row.product.pricing.retailStandardPrice,
        render: ({ product }) => (
          <div className="tabular-nums whitespace-nowrap">
            <p className="font-semibold text-[var(--tadbir-text-primary)]">
              {formatToman(product.pricing.retailStandardPrice)}
            </p>
            {product.pricing.promotionalPrice && (
              <p className="text-[11.5px] text-[var(--tadbir-success-fg)]">
                ویژه: {formatToman(product.pricing.promotionalPrice)}
              </p>
            )}
          </div>
        ),
      },
      {
        id: 'lastCost',
        header: 'آخرین خرید',
        align: 'left',
        defaultHidden: true,
        sortable: true,
        sortValue: (row) => row.product.pricing.lastPurchasePrice,
        csvValue: (row) => row.product.pricing.lastPurchasePrice,
        render: ({ product }) => (
          <span className="tabular-nums text-[var(--tadbir-text-secondary)] whitespace-nowrap">
            {formatToman(product.pricing.lastPurchasePrice)}
          </span>
        ),
      },
      {
        id: 'stock',
        header: 'موجودی قابل فروش',
        align: 'center',
        sortable: true,
        sortValue: (row) => row.stock.availableQty,
        csvValue: (row) => row.stock.availableQty,
        render: ({ product, stock }) => {
          const isLow = stock.availableQty <= product.lowStockThreshold;
          return (
            <div className="tabular-nums whitespace-nowrap">
              <p className={`font-semibold ${isLow ? 'text-[var(--tadbir-warning-fg)]' : 'text-[var(--tadbir-text-primary)]'}`}>
                {formatPersianNumber(stock.availableQty)} عدد
              </p>
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                فیزیکی {formatPersianNumber(stock.physicalQty)} · رزرو{' '}
                {formatPersianNumber(stock.reservedQty)}
              </p>
            </div>
          );
        },
      },
      {
        id: 'status',
        header: 'وضعیت',
        sortable: true,
        sortValue: (row) => row.product.status,
        csvValue: (row) =>
          row.product.status === 'published'
            ? 'منتشرشده'
            : row.product.status === 'draft'
              ? 'پیش‌نویس'
              : 'بایگانی',
        render: ({ product }) =>
          product.status === 'published' ? (
            <StatusText tone="success" label="منتشرشده" />
          ) : product.status === 'draft' ? (
            <StatusText tone="neutral" label="پیش‌نویس" />
          ) : (
            <StatusText tone="warning" label="بایگانی" />
          ),
      },
      {
        id: 'actions',
        header: 'عملیات',
        align: 'left',
        render: ({ product }) => (
          <div
            className="inline-flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="subtle"
              size="sm"
              icon={<PackagePlus className="w-3.5 h-3.5" />}
              onClick={() => setPurchaseProduct(product)}
            >
              خرید
            </Button>
            <Link to={`/products/${product.id}`}>
              <Button variant="ghost" size="sm" icon={<Eye className="w-3.5 h-3.5" />}>
                جزئیات
              </Button>
            </Link>
            <Link to={`/products/${product.id}/edit`}>
              <Button variant="ghost" size="sm" icon={<Edit3 className="w-3.5 h-3.5" />}>
                ویرایش
              </Button>
            </Link>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت محصولات"
        subtitle="فهرست اسباب‌بازی‌های چوبی وودزی تویز با امکان مشاهده جزئیات، ویرایش ویژگی‌های پویا و ثبت خرید مستقیم."
        meta={<span>{formatPersianNumber(products.length)} محصول ثبت‌شده</span>}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={handleRefresh}
            >
              بروزرسانی
            </Button>
            <Link to="/pricing">
              <Button variant="secondary" icon={<Tag className="w-4 h-4" />}>
                لیست‌های قیمت
              </Button>
            </Link>
            <Link to="/products/new">
              <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
                افزودن محصول جدید
              </Button>
            </Link>
          </>
        }
      />

      <AdvancedDataTable
        data={filtered}
        columns={columns}
        getRowId={(r) => r.product.id}
        loading={loading}
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="جستجو بر اساس نام کالا یا کد SKU..."
        csvFilename="woodsy-products.csv"
        defaultSort={{ columnId: 'stock', dir: 'asc' }}
        onRowClick={({ product }) => navigate(`/products/${product.id}`)}
        bulkActions={[
          {
            id: 'publish',
            label: 'انتشار گروهی',
            variant: 'subtle',
            icon: <CheckCircle2 className="w-3.5 h-3.5" />,
            onClick: (rows, clear) => {
              bulkUpdateProductsStatus(
                rows.map((r) => r.product.id),
                'published'
              );
              clear();
            },
          },
          {
            id: 'draft',
            label: 'تبدیل به پیش‌نویس',
            variant: 'secondary',
            icon: <FileEdit className="w-3.5 h-3.5" />,
            onClick: (rows, clear) => {
              bulkUpdateProductsStatus(
                rows.map((r) => r.product.id),
                'draft'
              );
              clear();
            },
          },
          {
            id: 'archive',
            label: 'بایگانی',
            variant: 'danger',
            icon: <Archive className="w-3.5 h-3.5" />,
            onClick: (rows, clear) => {
              bulkUpdateProductsStatus(
                rows.map((r) => r.product.id),
                'archived'
              );
              clear();
            },
          },
        ]}
        toolbarFilters={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48">
              <CustomSelect
                size="sm"
                value={categoryFilter}
                onChange={setCategoryFilter}
                ariaLabel="فیلتر دسته‌بندی"
                options={[
                  { value: 'all', label: 'همه دسته‌بندی‌ها' },
                  ...categories.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>

            <div className="w-40">
              <CustomSelect
                size="sm"
                value={stockFilter}
                onChange={(v) => setStockFilter(v as typeof stockFilter)}
                ariaLabel="فیلتر وضعیت موجودی"
                options={[
                  { value: 'all', label: 'همه موجودی‌ها' },
                  { value: 'low', label: 'کمبود موجودی' },
                  { value: 'healthy', label: 'موجودی مطلوب' },
                ]}
              />
            </div>

            <AnimatedTabs
              layoutId="products-status-tabs"
              size="sm"
              activeId={statusFilter}
              onChange={(v) => setStatusFilter(v as typeof statusFilter)}
              tabs={[
                { id: 'all', label: 'همه' },
                { id: 'published', label: 'منتشرشده' },
                { id: 'draft', label: 'پیش‌نویس' },
              ]}
            />
          </div>
        }
      />

      <QuickPurchaseModal
        open={Boolean(purchaseProduct)}
        onClose={() => setPurchaseProduct(null)}
        product={purchaseProduct}
      />
    </div>
  );
}
