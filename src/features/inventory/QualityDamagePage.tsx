import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  PackageX,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Modal } from '../../components/ui/Modal';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { MediaPickerModal } from '../media/MediaPickerModal';
import { formatPersianNumber, toPersianDigits } from '../../domain/formatters';
import type {
  DamageDisposition,
  DamageInspectionStatus,
  QualityDamageRecord,
} from '../../domain/types';
import { useAdminStore } from '../../services/store';

const CATEGORY_LABELS: Record<QualityDamageRecord['category'], string> = {
  shipping_damage: 'آسیب حمل‌ونقل',
  packaging_incomplete: 'بسته‌بندی ناقص / مخدوش',
  manufacturing_defect: 'نقص ساخت کارگاه',
  customer_return: 'مرجوعی آسیب‌دیده مشتری',
};

const STATUS_META: Record<
  DamageInspectionStatus,
  { label: string; tone: 'warning' | 'info' | 'success' }
> = {
  reported: { label: 'ثبت‌شده در قرنطینه', tone: 'warning' },
  inspecting: { label: 'در حال کارشناسی', tone: 'info' },
  resolved: { label: 'تعیین‌تکلیف‌شده', tone: 'success' },
};

const DISPOSITION_LABELS: Record<DamageDisposition, string> = {
  pending: 'در انتظار تصمیم نهایی',
  repair: 'تعمیر و بازگردانی به انبار',
  discount_outlet: 'فروش با تخفیف ویژه (آوت‌لت)',
  return_supplier: 'عودت به تأمین‌کننده',
  write_off: 'حذف ضایعات انبار',
};

export function QualityDamagePage() {
  const {
    qualityDamages,
    products,
    warehouses,
    reportQualityDamage,
    updateQualityDamage,
  } = useAdminStore();

  const [statusFilter, setStatusFilter] = useState<'all' | DamageInspectionStatus>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);

  // Create form state
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [category, setCategory] =
    useState<QualityDamageRecord['category']>('packaging_incomplete');
  const [reason, setReason] = useState('');
  const [photoUrl, setPhotoUrl] = useState(products[0]?.imageUrl ?? '');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Edit disposition modal
  const [activeRecord, setActiveRecord] = useState<QualityDamageRecord | null>(null);
  const [editStatus, setEditStatus] = useState<DamageInspectionStatus>('inspecting');
  const [editDisposition, setEditDisposition] = useState<DamageDisposition>('pending');
  const [editNotes, setEditNotes] = useState('');

  const filteredRecords = useMemo(
    () =>
      qualityDamages.filter((r) =>
        statusFilter === 'all' ? true : r.status === statusFilter
      ),
    [qualityDamages, statusFilter]
  );

  const summary = useMemo(() => {
    const totalQuarantinedUnits = qualityDamages
      .filter((r) => r.status !== 'resolved')
      .reduce((s, r) => s + r.quantity, 0);
    const inspectingCount = qualityDamages.filter((r) => r.status === 'inspecting').length;
    const resolvedCount = qualityDamages.filter((r) => r.status === 'resolved').length;
    return {
      totalRecords: qualityDamages.length,
      totalQuarantinedUnits,
      inspectingCount,
      resolvedCount,
    };
  }, [qualityDamages]);

  const handleOpenCreate = () => {
    setProductId(products[0]?.id ?? '');
    setWarehouseId(warehouses[0]?.id ?? '');
    setQuantity(1);
    setCategory('packaging_incomplete');
    setReason('');
    setPhotoUrl(products[0]?.imageUrl ?? '');
    setNotes('');
    setFormError(null);
    setCreateOpen(true);
  };

  const handleSubmitCreate = () => {
    if (!reason.trim()) {
      setFormError('لطفاً علت آسیب‌دیدگی یا نقص بسته‌بندی را شرح دهید.');
      return;
    }
    const res = reportQualityDamage({
      productId,
      warehouseId,
      quantity,
      category,
      reason: reason.trim(),
      photoUrl: photoUrl || products.find((p) => p.id === productId)?.imageUrl || '',
      status: 'reported',
      disposition: 'pending',
      notes: notes.trim() || undefined,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'ثبت مورد قرنطینه ممکن نشد.');
      return;
    }
    setCreateOpen(false);
  };

  const openManageRecord = (rec: QualityDamageRecord) => {
    setActiveRecord(rec);
    setEditStatus(rec.status);
    setEditDisposition(rec.disposition);
    setEditNotes(rec.notes ?? '');
  };

  const handleSaveRecordUpdate = () => {
    if (!activeRecord) return;
    updateQualityDamage(activeRecord.id, {
      status: editStatus,
      disposition: editDisposition,
      notes: editNotes.trim() || undefined,
    });
    setActiveRecord(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت کیفیت، قرنطینه و آسیب‌دیدگی کالا"
        subtitle="کالاهای آسیب‌دیده، دارای بسته‌بندی ناقص یا غیرقابل فروش از موجودی قابل فروش انبار جدا می‌شوند تا با ثبت مستندات تصویری و کارشناسی، تصمیم نهایی درباره آن‌ها گرفته شود."
        icon={<ShieldAlert className="w-5 h-5" />}
        actions={
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={handleOpenCreate}>
            ثبت کالای آسیب‌دیده / قرنطینه
          </Button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">تعداد واحدهای در قرنطینه فعال</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-error-fg)] tabular-nums mt-1">
            {formatPersianNumber(summary.totalQuarantinedUnits)} عدد
          </p>
          <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">جداشده از موجودی قابل فروش انبارها</p>
        </div>
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">کل پرونده‌های کنترل کیفیت</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-1">
            {formatPersianNumber(summary.totalRecords)} پرونده
          </p>
          <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">ثبت‌شده در انبارهای سامانه</p>
        </div>
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">در حال بررسی کارشناسی</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
            {formatPersianNumber(summary.inspectingCount)} پرونده
          </p>
          <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">منتظر تصمیم تعمیر، تخفیف یا عودت</p>
        </div>
        <div className="ocean-panel p-4">
          <p className="text-[12px] text-[var(--tadbir-text-muted)]">تعیین‌تکلیف‌شده</p>
          <p className="text-[22px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1">
            {formatPersianNumber(summary.resolvedCount)} پرونده
          </p>
          <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">تصمیم نهایی اجرا و ثبت شده است</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              { id: 'all', label: 'همه پرونده‌ها' },
              { id: 'reported', label: 'ثبت‌شده در قرنطینه' },
              { id: 'inspecting', label: 'در حال کارشناسی' },
              { id: 'resolved', label: 'تعیین‌تکلیف‌شده' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-xl text-[12.5px] font-medium transition-colors cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-[var(--tadbir-primary)] text-white'
                  : 'bg-[var(--tadbir-surface)] border border-[var(--tadbir-control-border)] text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-glass-subtle)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-[12px] text-[var(--tadbir-text-muted)]">
          نمایش {toPersianDigits(filteredRecords.length)} پرونده کنترل کیفیت
        </span>
      </div>

      {filteredRecords.length === 0 ? (
        <EmptyState
          icon={<PackageX className="w-6 h-6" />}
          title="پرونده‌ای در این وضعیت وجود ندارد"
          description="تمامی کالاهای انبار در وضعیت سالم و قابل فروش هستند."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredRecords.map((rec) => {
            const stMeta = STATUS_META[rec.status];
            return (
              <div
                key={rec.id}
                className="ocean-panel overflow-hidden flex flex-col justify-between"
              >
                <div className="p-4 flex gap-4">
                  <div className="w-24 h-24 rounded-xl overflow-hidden border border-[#E5E9F2] bg-[var(--tadbir-glass-subtle)] shrink-0">
                    <ProgressiveImage
                      src={rec.photoUrl}
                      alt={rec.productName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-[#737E94]" dir="ltr">
                        {rec.code} · {rec.sku}
                      </span>
                      <StatusText tone={stMeta.tone} label={stMeta.label} />
                    </div>
                    <h3 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)] truncate">
                      {rec.productName}
                    </h3>
                    <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] leading-relaxed">{rec.reason}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[var(--tadbir-text-muted)] pt-1">
                      <span>
                        انبار: <strong className="text-[var(--tadbir-text-secondary)]">{rec.warehouseName}</strong>
                      </span>
                      <span>·</span>
                      <span>
                        تعداد قرنطینه:{' '}
                        <strong className="text-[var(--tadbir-error-fg)] tabular-nums">
                          {formatPersianNumber(rec.quantity)} عدد
                        </strong>
                      </span>
                      <span>·</span>
                      <span>نوع: {CATEGORY_LABELS[rec.category]}</span>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 bg-[var(--tadbir-glass-subtle)] border-t border-[#EEF1F7] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[12px] text-[var(--tadbir-text-secondary)]">
                    <span className="text-[var(--tadbir-text-muted)]">تصمیم نهایی: </span>
                    <strong className="text-[var(--tadbir-text-primary)]">
                      {DISPOSITION_LABELS[rec.disposition]}
                    </strong>
                    <span className="text-[var(--tadbir-text-muted)] mr-2">
                      ({toPersianDigits(rec.reportedAtJalali)} · {rec.reportedBy})
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="subtle"
                    icon={<ClipboardCheck className="w-3.5 h-3.5" />}
                    onClick={() => openManageRecord(rec)}
                  >
                    بررسی و تعیین تکلیف
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Report New Damage Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ثبت کالای آسیب‌دیده / انتقال به قرنطینه"
        subtitle="تعداد ثبت‌شده فوراً از موجودی قابل فروش انبار انتخابی جدا و رزرو قرنطینه می‌شود."
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={handleSubmitCreate}>
              ثبت در قرنطینه کیفیت
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-[#FFF5F5] border border-[#F4C7CC] px-3.5 py-2.5 text-[12.5px] text-[#A62836] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">محصول</label>
              <CustomSelect
                value={productId}
                onChange={(val) => {
                  setProductId(val);
                  const found = products.find((p) => p.id === val);
                  if (found) setPhotoUrl(found.imageUrl);
                }}
                options={products.map((p) => ({
                  value: p.id,
                  label: p.name,
                  description: p.sku,
                }))}
                searchable
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">انبار محل وقوع</label>
              <CustomSelect
                value={warehouseId}
                onChange={setWarehouseId}
                options={warehouses.map((w) => ({
                  value: w.id,
                  label: w.name,
                  description: w.city,
                }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">نوع آسیب یا نقص</label>
              <CustomSelect
                value={category}
                onChange={(v) => setCategory(v as QualityDamageRecord['category'])}
                options={[
                  { value: 'shipping_damage', label: 'آسیب حمل‌ونقل' },
                  { value: 'packaging_incomplete', label: 'بسته‌بندی ناقص / مخدوش' },
                  { value: 'manufacturing_defect', label: 'نقص ساخت کارگاه' },
                  { value: 'customer_return', label: 'مرجوعی آسیب‌دیده مشتری' },
                ]}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">تعداد آسیب‌دیده (عدد)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] tabular-nums focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">شرح دلیل آسیب یا نقص</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="مثلاً: شکستگی گوشه جعبه چوبی هنگام تخلیه بار"
              className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-xl overflow-hidden border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] shrink-0">
              {photoUrl && (
                <ProgressiveImage src={photoUrl} alt="تصویر آسیب" className="w-full h-full object-cover" />
              )}
            </div>
            <div className="space-y-1">
              <Button
                variant="subtle"
                size="sm"
                icon={<Camera className="w-4 h-4" />}
                onClick={() => setMediaOpen(true)}
              >
                انتخاب یا آپلود عکس مستند آسیب
              </Button>
              <p className="text-[11px] text-[var(--tadbir-text-muted)]">
                پیوست عکس برای پیگیری عودت به تأمین‌کننده یا ثبت خسارت الزامی است.
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">یادداشت تکمیلی (اختیاری)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] p-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>
        </div>
      </Modal>

      {/* Update Status & Disposition Modal */}
      <Modal
        open={Boolean(activeRecord)}
        onClose={() => setActiveRecord(null)}
        title={`بررسی پرونده ${activeRecord?.code ?? ''}`}
        subtitle={activeRecord ? `${activeRecord.productName} · ${activeRecord.warehouseName}` : ''}
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setActiveRecord(null)}>
              بستن
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<CheckCircle2 className="w-4 h-4" />}
              onClick={handleSaveRecordUpdate}
            >
              ذخیره وضعیت و تصمیم نهایی
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">وضعیت بررسی</label>
            <CustomSelect
              value={editStatus}
              onChange={(v) => setEditStatus(v as DamageInspectionStatus)}
              options={[
                { value: 'reported', label: 'ثبت‌شده در قرنطینه' },
                { value: 'inspecting', label: 'در حال کارشناسی' },
                { value: 'resolved', label: 'تعیین‌تکلیف‌شده (بستن پرونده)' },
              ]}
            />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">تصمیم نهایی</label>
            <CustomSelect
              value={editDisposition}
              onChange={(v) => setEditDisposition(v as DamageDisposition)}
              options={[
                { value: 'pending', label: 'در انتظار تصمیم نهایی' },
                { value: 'repair', label: 'تعمیر و بازگردانی به انبار' },
                { value: 'discount_outlet', label: 'فروش با تخفیف ویژه (آوت‌لت)' },
                { value: 'return_supplier', label: 'عودت به تأمین‌کننده' },
                { value: 'write_off', label: 'حذف ضایعات انبار' },
              ]}
            />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">گزارش کارشناس</label>
            <textarea
              rows={3}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="نتیجه بررسی فنی یا شماره پیگیری عودت..."
              className="w-full rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] p-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>
        </div>
      </Modal>

      <MediaPickerModal
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        selectedUrl={photoUrl}
        onSelect={(asset) => setPhotoUrl(asset.url)}
        title="انتخاب عکس مستند کنترل کیفیت"
      />
    </div>
  );
}
