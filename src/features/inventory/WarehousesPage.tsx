import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  Building2,
  Edit3,
  MapPin,
  Plus,
  Star,
  Trash2,
  User,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { FieldLabel, TextArea, TextInput } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { StatusText } from '../../components/ui/StateViews';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import type { Warehouse } from '../../domain/types';
import { useAdminStore } from '../../services/store';

export function WarehousesPage() {
  const {
    warehouses,
    stocks,
    products,
    createWarehouse,
    updateWarehouse,
    setDefaultWarehouse,
    deleteWarehouse,
    pushToast,
  } = useAdminStore();

  const [selectedWhId, setSelectedWhId] = useState<string>(warehouses[0]?.id ?? '');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWh, setEditingWh] = useState<Warehouse | null>(null);

  const [whName, setWhName] = useState('');
  const [whCode, setWhCode] = useState('');
  const [whCity, setWhCity] = useState('تهران');
  const [whManager, setWhManager] = useState('');
  const [whPhone, setWhPhone] = useState('');
  const [whAddress, setWhAddress] = useState('');
  const [whCapacity, setWhCapacity] = useState(500);
  const [whIsDefault, setWhIsDefault] = useState(false);
  const [whNotes, setWhNotes] = useState('');

  const [deletingWh, setDeletingWh] = useState<Warehouse | null>(null);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const warehouseStats = useMemo(() => {
    return warehouses.map((wh) => {
      const whStocks = stocks.filter((s) => s.warehouseId === wh.id);
      const physical = whStocks.reduce((sum, s) => sum + s.physicalQty, 0);
      const reserved = whStocks.reduce((sum, s) => sum + s.reservedQty, 0);
      const available = Math.max(0, physical - reserved);
      const skuCount = whStocks.filter((s) => s.physicalQty > 0).length;
      const valuation = whStocks.reduce((sum, s) => {
        const prod = productMap.get(s.productId);
        return sum + s.physicalQty * (prod?.pricing.averageInventoryValuation ?? 0);
      }, 0);
      const capacity = wh.capacityUnits ?? 350;
      const utilization = capacity > 0 ? Math.min(100, Math.round((physical / capacity) * 100)) : 0;
      return {
        warehouse: wh,
        physical,
        reserved,
        available,
        skuCount,
        valuation,
        capacity,
        utilization,
        stocks: whStocks,
      };
    });
  }, [productMap, stocks, warehouses]);

  const totals = useMemo(() => {
    return warehouseStats.reduce(
      (acc, w) => ({
        physical: acc.physical + w.physical,
        reserved: acc.reserved + w.reserved,
        available: acc.available + w.available,
        valuation: acc.valuation + w.valuation,
      }),
      { physical: 0, reserved: 0, available: 0, valuation: 0 }
    );
  }, [warehouseStats]);

  const activeStat =
    warehouseStats.find((w) => w.warehouse.id === selectedWhId) ?? warehouseStats[0] ?? null;

  const openCreateModal = () => {
    setEditingWh(null);
    setWhName('');
    setWhCode(`WH-0${warehouses.length + 1}`);
    setWhCity('تهران');
    setWhManager('');
    setWhPhone('');
    setWhAddress('');
    setWhCapacity(400);
    setWhIsDefault(false);
    setWhNotes('');
    setModalOpen(true);
  };

  const openEditModal = (wh: Warehouse) => {
    setEditingWh(wh);
    setWhName(wh.name);
    setWhCode(wh.code);
    setWhCity(wh.city);
    setWhManager(wh.managerName);
    setWhPhone(wh.phone ?? '');
    setWhAddress(wh.address);
    setWhCapacity(wh.capacityUnits ?? 400);
    setWhIsDefault(wh.isDefault);
    setWhNotes(wh.notes ?? '');
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!whName.trim() || !whCode.trim()) return;
    if (editingWh) {
      updateWarehouse(editingWh.id, {
        name: whName.trim(),
        code: whCode.trim().toUpperCase(),
        city: whCity.trim() || 'تهران',
        managerName: whManager.trim() || 'مسئول انبار',
        phone: whPhone.trim() || undefined,
        address: whAddress.trim(),
        capacityUnits: Math.max(50, whCapacity),
        isDefault: whIsDefault,
        notes: whNotes.trim() || undefined,
      });
    } else {
      const created = createWarehouse({
        name: whName.trim(),
        code: whCode.trim().toUpperCase(),
        city: whCity.trim() || 'تهران',
        managerName: whManager.trim() || 'مسئول انبار',
        phone: whPhone.trim() || undefined,
        address: whAddress.trim() || 'ثبت‌شده در مدیریت انبارها',
        capacityUnits: Math.max(50, whCapacity),
        isDefault: whIsDefault,
        active: true,
        notes: whNotes.trim() || undefined,
      });
      setSelectedWhId(created.id);
    }
    setModalOpen(false);
  };

  const handleDeleteConfirm = () => {
    if (!deletingWh) return;
    const res = deleteWarehouse(deletingWh.id);
    if (!res.ok && res.error) {
      pushToast({ tone: 'error', title: 'امکان حذف انبار نیست', description: res.error });
    }
    setDeletingWh(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت انبارها و مراکز نگهداری"
        subtitle="تعریف و ویرایش انبارهای مرکزی، شعب و کارگاه‌ها، تعیین انبار پیش‌فرض، کنترل ظرفیت و ارزش‌گذاری موجودی هر انبار"
        meta={`${formatPersianNumber(warehouses.length)} انبار فعال`}
        actions={
          <>
            <Link to="/inventory/transfers">
              <Button variant="secondary" size="sm" icon={<ArrowLeftRight className="w-4 h-4" />}>
                حواله انتقال بین انبارها
              </Button>
            </Link>
            <Button variant="primary" size="sm" icon={<Plus className="w-4 h-4" />} onClick={openCreateModal}>
              افزودن انبار جدید
            </Button>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--tadbir-border-subtle)]">
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">انبارهای فعال سامانه</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] mt-1 tabular-nums">
            {formatPersianNumber(warehouses.length)} مرکز
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">
            پیش‌فرض: {warehouses.find((w) => w.isDefault)?.name ?? '—'}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">کل موجودی فیزیکی</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-text-primary)] mt-1 tabular-nums">
            {formatPersianNumber(totals.physical)} عدد
          </p>
          <p className="text-[12px] text-[var(--tadbir-success-fg)] mt-0.5 tabular-nums">
            {formatPersianNumber(totals.available)} عدد قابل فروش
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">رزرو و قرنطینه کل</p>
          <p className="text-[20px] font-bold text-[var(--tadbir-warning-fg)] mt-1 tabular-nums">
            {formatPersianNumber(totals.reserved)} عدد
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">اختصاص‌یافته به سفارش یا QC</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">ارزش ریالی کل موجودی (WAC)</p>
          <p className="text-[19px] font-bold text-[var(--tadbir-primary-text)] mt-1 tabular-nums">
            {formatToman(totals.valuation)}
          </p>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">بر اساس میانگین بهای تمام‌شده</p>
        </div>
      </div>

      {/* Warehouse Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {warehouseStats.map((stat) => {
          const wh = stat.warehouse;
          const isSelected = activeStat?.warehouse.id === wh.id;
          return (
            <div
              key={wh.id}
              onClick={() => setSelectedWhId(wh.id)}
              className={`woodsy-card p-5 space-y-4 transition-all cursor-pointer ${
                isSelected ? 'ring-2 ring-[var(--tadbir-primary)]/25 border-[var(--tadbir-primary)]' : 'hover:border-[#B6C4E0]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <WarehouseIcon className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0" />
                    <h3 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)] truncate">{wh.name}</h3>
                  </div>
                  <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                    <span className="font-mono" dir="ltr">
                      {wh.code}
                    </span>{' '}
                    · {wh.city}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {wh.isDefault ? (
                    <StatusText tone="success" label="پیش‌فرض" />
                  ) : (
                    <button
                      type="button"
                      title="انتخاب به عنوان انبار پیش‌فرض"
                      onClick={() => setDefaultWarehouse(wh.id)}
                      className="p-1.5 rounded-lg text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-primary-text)] hover:bg-[var(--tadbir-glass-subtle)] cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="ویرایش انبار"
                    onClick={() => openEditModal(wh)}
                    className="p-1.5 rounded-lg text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)] hover:bg-[var(--tadbir-glass-subtle)] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {!wh.isDefault && (
                    <button
                      type="button"
                      title="حذف انبار"
                      onClick={() => setDeletingWh(wh)}
                      className="p-1.5 rounded-lg text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 text-[12.5px] text-[var(--tadbir-text-secondary)]">
                <p className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#7B869B] shrink-0" />
                  <span>مسئول انبار: {wh.managerName}</span>
                </p>
                <p className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#7B869B] shrink-0 mt-0.5" />
                  <span className="line-clamp-1">{wh.address}</span>
                </p>
              </div>

              {/* Capacity utilization bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px] tabular-nums">
                  <span className="text-[var(--tadbir-text-muted)]">اشغال ظرفیت انبار</span>
                  <span className="font-semibold text-[var(--tadbir-text-primary)]">
                    {formatPersianNumber(stat.utilization)}٪ ({formatPersianNumber(stat.physical)} از{' '}
                    {formatPersianNumber(stat.capacity)})
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--tadbir-surface-subtle)] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      stat.utilization >= 85 ? 'bg-[#C23B4B]' : 'bg-[var(--tadbir-primary)]'
                    }`}
                    style={{ width: `${stat.utilization}%` }}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--tadbir-border-subtle)] grid grid-cols-3 gap-2 text-center text-[12px] tabular-nums">
                <div>
                  <span className="text-[var(--tadbir-text-muted)] block">قابل فروش</span>
                  <strong className="text-[var(--tadbir-success-fg)] text-[13.5px]">
                    {formatPersianNumber(stat.available)}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--tadbir-text-muted)] block">تنوع کالا</span>
                  <strong className="text-[var(--tadbir-text-primary)] text-[13.5px]">
                    {formatPersianNumber(stat.skuCount)} SKU
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--tadbir-text-muted)] block">ارزش موجودی</span>
                  <strong className="text-[var(--tadbir-primary-text)] text-[12.5px]">
                    {formatToman(stat.valuation)}
                  </strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Warehouse Stock Breakdown Table */}
      {activeStat && (
        <section className="woodsy-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--tadbir-border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)] flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <span>موجودی کالاها در {activeStat.warehouse.name}</span>
              </h2>
              <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5 tabular-nums">
                ارزش کل موجودی این انبار: {formatToman(activeStat.valuation)}
              </p>
            </div>
            <Link to="/inventory">
              <Button variant="secondary" size="sm">
                مشاهده ماتریس کل انبارها
              </Button>
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] min-w-[680px]">
              <thead className="bg-[var(--tadbir-glass-subtle)] border-b border-[var(--tadbir-border-subtle)] text-[12px] text-[var(--tadbir-text-secondary)]">
                <tr>
                  <th className="py-3 px-4 text-right font-medium">محصول</th>
                  <th className="py-3 px-4 text-center font-medium">فیزیکی</th>
                  <th className="py-3 px-4 text-center font-medium">رزرو / قرنطینه</th>
                  <th className="py-3 px-4 text-center font-medium">قابل فروش</th>
                  <th className="py-3 px-4 text-left font-medium">ارزش موجودی</th>
                  <th className="py-3 px-4 text-left font-medium">مدیریت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
                {products.map((prod) => {
                  const st = activeStat.stocks.find((s) => s.productId === prod.id);
                  const phys = st?.physicalQty ?? 0;
                  const res = st?.reservedQty ?? 0;
                  const avail = Math.max(0, phys - res);
                  return (
                    <tr key={prod.id} className="hover:bg-[var(--tadbir-glass-subtle)]">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <ProductThumb src={prod.imageUrl} alt={prod.name} size="sm" />
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--tadbir-text-primary)] truncate">{prod.name}</p>
                            <p className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)]">{prod.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center tabular-nums font-medium">{formatPersianNumber(phys)}</td>
                      <td className="py-3 px-4 text-center tabular-nums text-[var(--tadbir-warning-fg)]">{formatPersianNumber(res)}</td>
                      <td className="py-3 px-4 text-center">
                        <StatusText
                          tone={avail === 0 ? 'danger' : avail <= 5 ? 'warning' : 'success'}
                          label={`${formatPersianNumber(avail)} عدد`}
                        />
                      </td>
                      <td className="py-3 px-4 text-left tabular-nums text-[var(--tadbir-text-secondary)] whitespace-nowrap">
                        {formatToman(phys * prod.pricing.averageInventoryValuation)}
                      </td>
                      <td className="py-3 px-4 text-left">
                        <Link
                          to={`/products/${prod.id}/edit`}
                          className="text-[12.5px] font-medium text-[var(--tadbir-primary-text)] hover:underline"
                        >
                          تعدیل موجودی
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Create / Edit Warehouse Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingWh ? `ویرایش انبار: ${editingWh.name}` : 'تعریف انبار جدید'}
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={handleSave}>
              {editingWh ? 'ذخیره تغییرات' : 'ایجاد انبار'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>نام انبار</FieldLabel>
              <TextInput
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                placeholder="مثلاً: انبار شرق تهران"
              />
            </div>
            <div>
              <FieldLabel required>کد انبار</FieldLabel>
              <TextInput
                dir="ltr"
                value={whCode}
                onChange={(e) => setWhCode(e.target.value)}
                placeholder="WH-04"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>شهر</FieldLabel>
              <TextInput value={whCity} onChange={(e) => setWhCity(e.target.value)} />
            </div>
            <div>
              <FieldLabel>مسئول انبار</FieldLabel>
              <TextInput
                value={whManager}
                onChange={(e) => setWhManager(e.target.value)}
                placeholder="نام و نام خانوادگی مسئول"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>ظرفیت اسمی (تعداد واحد کالا)</FieldLabel>
              <TextInput
                type="number"
                dir="ltr"
                min={50}
                value={String(whCapacity)}
                onChange={(e) => setWhCapacity(Number(e.target.value) || 100)}
              />
            </div>
            <div>
              <FieldLabel>تلفن تماس (اختیاری)</FieldLabel>
              <TextInput dir="ltr" value={whPhone} onChange={(e) => setWhPhone(e.target.value)} />
            </div>
          </div>
          <div>
            <FieldLabel>نشانی دقیق انبار</FieldLabel>
            <TextInput value={whAddress} onChange={(e) => setWhAddress(e.target.value)} />
          </div>
          <div>
            <FieldLabel>توضیحات</FieldLabel>
            <TextArea rows={2} value={whNotes} onChange={(e) => setWhNotes(e.target.value)} />
          </div>
          <Checkbox
            checked={whIsDefault}
            onChange={setWhIsDefault}
            label="تنظیم به عنوان انبار پیش‌فرض برای فاکتورهای فروش و خرید"
          />
        </div>
      </Modal>

      {/* Delete Warehouse Confirm Modal */}
      <Modal
        open={Boolean(deletingWh)}
        onClose={() => setDeletingWh(null)}
        title="تأیید حذف انبار"
        subtitle="فقط انبارهای غیرپیش‌فرض و بدون موجودی فیزیکی قابل حذف هستند."
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button variant="secondary" size="sm" onClick={() => setDeletingWh(null)}>
              انصراف
            </Button>
            <Button variant="danger" size="sm" onClick={handleDeleteConfirm}>
              حذف انبار
            </Button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--tadbir-text-secondary)]">
          آیا از حذف انبار <strong className="text-[var(--tadbir-text-primary)]">{deletingWh?.name}</strong> مطمئن هستید؟
        </p>
      </Modal>
    </div>
  );
}
