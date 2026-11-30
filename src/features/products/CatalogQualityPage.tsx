import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  History,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Modal } from '../../components/ui/Modal';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import {
  auditCatalogQuality,
  diffProductSnapshots,
  type CatalogQualityIssue,
} from '../../domain/businessIntelligence';
import { formatToman, toPersianDigits } from '../../domain/formatters';
import type { ProductRevision, ProductRevisionSnapshot } from '../../domain/types';
import { useAdminStore } from '../../services/store';

type CatalogTab = 'audit' | 'revisions';

export function CatalogQualityPage({ defaultTab = 'audit' }: { defaultTab?: CatalogTab }) {
  const { products, productRevisions, restoreProductRevision } = useAdminStore();

  const [activeTab, setActiveTab] = useState<CatalogTab>(defaultTab);
  const [issueFilter, setIssueFilter] = useState<'all' | 'has_issues' | CatalogQualityIssue['code']>(
    'all'
  );
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id ?? '');
  const [restoreTarget, setRestoreTarget] = useState<ProductRevision | null>(null);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const auditRows = useMemo(() => auditCatalogQuality(products), [products]);

  const filteredAuditRows = useMemo(() => {
    return auditRows.filter((row) => {
      if (issueFilter === 'all') return true;
      if (issueFilter === 'has_issues') return row.issues.length > 0;
      return row.issues.some((i) => i.code === issueFilter);
    });
  }, [auditRows, issueFilter]);

  const auditStats = useMemo(() => {
    const avgScore =
      auditRows.length > 0
        ? Math.round(auditRows.reduce((s, r) => s + r.score, 0) / auditRows.length)
        : 100;
    const perfectCount = auditRows.filter((r) => r.issues.length === 0).length;
    const errorCount = auditRows.reduce(
      (s, r) => s + r.issues.filter((i) => i.severity === 'error').length,
      0
    );
    const warningCount = auditRows.reduce(
      (s, r) => s + r.issues.filter((i) => i.severity === 'warning').length,
      0
    );
    return { avgScore, perfectCount, errorCount, warningCount };
  }, [auditRows]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0],
    [products, selectedProductId]
  );

  const currentSnapshot: ProductRevisionSnapshot | null = useMemo(() => {
    if (!selectedProduct) return null;
    return {
      name: selectedProduct.name,
      sku: selectedProduct.sku,
      status: selectedProduct.status,
      retailStandardPrice: selectedProduct.pricing.retailStandardPrice,
      promotionalPrice: selectedProduct.pricing.promotionalPrice,
      description: selectedProduct.description,
      imageUrl: selectedProduct.imageUrl,
      attributesCount: selectedProduct.attributes.length,
    };
  }, [selectedProduct]);

  const productRevisionList = useMemo(
    () =>
      productRevisions
        .filter((r) => r.productId === selectedProduct?.id)
        .sort((a, b) => b.versionNumber - a.versionNumber),
    [productRevisions, selectedProduct]
  );

  const handleConfirmRestore = () => {
    if (!restoreTarget) return;
    restoreProductRevision(restoreTarget.id);
    setRestoreTarget(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="کنترل کیفیت کاتالوگ و تاریخچه نسخه‌های محصول"
        subtitle="پایش خودکار کامل‌بودن اطلاعات محصولات قبل از انتشار در سایت و مقایسه یا بازگردانی نسخه‌های قبلی اطلاعات بدون تغییر در اسناد مالی نهایی‌شده."
        icon={<ClipboardCheck className="w-5 h-5" />}
      />

      <AnimatedTabs
        layoutId="catalog-quality-tabs"
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as CatalogTab)}
        tabs={[
          {
            id: 'audit',
            label: 'کنترل کیفیت اطلاعات کاتالوگ',
            icon: <ShieldCheck className="w-4 h-4" />,
            badge: `${toPersianDigits(auditStats.avgScore)}٪`,
          },
          {
            id: 'revisions',
            label: 'تاریخچه و مقایسه نسخه‌های محصول',
            icon: <History className="w-4 h-4" />,
            badge: toPersianDigits(productRevisions.length),
          },
        ]}
      />

      <AnimatedTabPanel tabKey={activeTab}>
        {activeTab === 'audit' ? (
          <div className="space-y-5">
            {/* Quality Score KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="ocean-panel p-4">
                <p className="text-[12px] text-[var(--tadbir-text-muted)]">امتیاز سلامت کل کاتالوگ</p>
                <p className="text-[22px] font-bold text-[var(--tadbir-primary-text)] tabular-nums mt-1">
                  {toPersianDigits(auditStats.avgScore)} از ۱۰۰
                </p>
                <div className="h-1.5 rounded-full bg-[#EDF1F8] overflow-hidden mt-2">
                  <div
                    className="h-full bg-[var(--tadbir-primary)] rounded-full"
                    style={{ width: `${auditStats.avgScore}%` }}
                  />
                </div>
              </div>
              <div className="ocean-panel p-4">
                <p className="text-[12px] text-[var(--tadbir-text-muted)]">محصولات کاملاً آماده انتشار</p>
                <p className="text-[22px] font-bold text-[var(--tadbir-success-fg)] tabular-nums mt-1">
                  {toPersianDigits(auditStats.perfectCount)} از {toPersianDigits(auditRows.length)}
                </p>
                <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">بدون هیچ خطا یا هشدار محتوایی</p>
              </div>
              <div className="ocean-panel p-4">
                <p className="text-[12px] text-[var(--tadbir-text-muted)]">خطاهای بحرانی (مانع انتشار)</p>
                <p className="text-[22px] font-bold text-[var(--tadbir-error-fg)] tabular-nums mt-1">
                  {toPersianDigits(auditStats.errorCount)} مورد
                </p>
                <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">تصویر اصلی، SKU نامعتبر یا قیمت نادرست</p>
              </div>
              <div className="ocean-panel p-4">
                <p className="text-[12px] text-[var(--tadbir-text-muted)]">هشدارهای تکمیل اطلاعات</p>
                <p className="text-[22px] font-bold text-[#C47C1A] tabular-nums mt-1">
                  {toPersianDigits(auditStats.warningCount)} مورد
                </p>
                <p className="text-[11px] text-[var(--tadbir-text-muted)] mt-1">توضیحات کوتاه یا ویژگی‌های فنی ناکافی</p>
              </div>
            </div>

            {/* Filter & Table */}
            <div className="ocean-panel overflow-hidden">
              <div className="p-4 border-b border-[#EEF1F7] flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">
                  گزارش ممیزی خودکار محصولات
                </h2>
                <div className="w-60">
                  <CustomSelect
                    size="sm"
                    value={issueFilter}
                    onChange={(v) => setIssueFilter(v as typeof issueFilter)}
                    options={[
                      { value: 'all', label: 'همه محصولات' },
                      { value: 'has_issues', label: 'فقط محصولات دارای نقص' },
                      { value: 'missing_image', label: 'فاقد تصویر اصلی' },
                      { value: 'short_description', label: 'توضیحات ناکافی' },
                      { value: 'missing_attributes', label: 'ویژگی‌های فنی ناقص' },
                      { value: 'invalid_sku', label: 'کد SKU نامعتبر/تکراری' },
                      { value: 'invalid_price', label: 'قیمت فروش نامعتبر' },
                    ]}
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFD] border-b border-[#EAEEF6] text-[12px] text-[#647087]">
                      <th className="py-3 px-4 font-medium">محصول</th>
                      <th className="py-3 px-3 font-medium">امتیاز کیفیت</th>
                      <th className="py-3 px-3 font-medium">نواقص شناسایی‌شده</th>
                      <th className="py-3 px-4 font-medium text-left">اصلاح سریع</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFF2F8] text-[13px]">
                    {filteredAuditRows.map((row) => (
                      <tr key={row.productId} className="hover:bg-[var(--tadbir-glass-subtle)]">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-[200px]">
                            <ProductThumb src={row.imageUrl} alt={row.name} size="sm" />
                            <div>
                              <Link
                                to={`/products/${row.productId}`}
                                className="font-medium text-[var(--tadbir-text-primary)] hover:text-[var(--tadbir-primary-text)]"
                              >
                                {row.name}
                              </Link>
                              <div className="text-[11px] font-mono text-[var(--tadbir-text-muted)]" dir="ltr">
                                {row.sku}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2 min-w-[110px]">
                            <span
                              className={`font-bold tabular-nums ${
                                row.score === 100
                                  ? 'text-[var(--tadbir-success-fg)]'
                                  : row.score >= 70
                                    ? 'text-[#C47C1A]'
                                    : 'text-[var(--tadbir-error-fg)]'
                              }`}
                            >
                              {toPersianDigits(row.score)}٪
                            </span>
                            <div className="h-1.5 flex-1 rounded-full bg-[#EDF1F8] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  row.score === 100
                                    ? 'bg-[#21825B]'
                                    : row.score >= 70
                                      ? 'bg-[#C47C1A]'
                                      : 'bg-[#C23B4B]'
                                }`}
                                style={{ width: `${row.score}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {row.issues.length === 0 ? (
                            <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--tadbir-success-fg)]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              کامل و آماده انتشار
                            </span>
                          ) : (
                            <div className="flex flex-col gap-1">
                              {row.issues.map((iss) => (
                                <span
                                  key={iss.code}
                                  className={`inline-flex items-center gap-1.5 text-[12px] ${
                                    iss.severity === 'error'
                                      ? 'text-[#B42C3A] font-medium'
                                      : 'text-[#9A6012]'
                                  }`}
                                >
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                  {iss.label}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-left">
                          <Link to={`/products/${row.productId}/edit`}>
                            <Button size="sm" variant="subtle" icon={<Edit3 className="w-3.5 h-3.5" />}>
                              اصلاح محصول
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="ocean-panel p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="w-full sm:w-96">
                <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)] block mb-1">
                  انتخاب محصول برای مشاهده تاریخچه نسخه‌ها
                </label>
                <CustomSelect
                  value={selectedProduct?.id ?? ''}
                  onChange={setSelectedProductId}
                  options={products.map((p) => ({
                    value: p.id,
                    label: p.name,
                    description: `${p.sku} · ${formatToman(p.pricing.retailStandardPrice)}`,
                  }))}
                  searchable
                />
              </div>
              <div className="text-[12px] text-[var(--tadbir-text-secondary)] max-w-md">
                هرگونه ویرایش اطلاعات محصول یا قیمت فروش به‌صورت خودکار یک نسخه جدید ذخیره می‌کند. بازگردانی نسخه قبلی هیچ تغییری در فاکتورهای صادرشده پیشین ایجاد نمی‌کند.
              </div>
            </div>

            {productRevisionList.length === 0 ? (
              <EmptyState
                icon={<History className="w-6 h-6" />}
                title="نسخه تاریخی برای این محصول ثبت نشده است"
                description="پس از اولین ویرایش اطلاعات این محصول، سوابق مقایسه‌ای آن در اینجا نمایش داده می‌شود."
              />
            ) : (
              <div className="space-y-4">
                {productRevisionList.map((rev) => {
                  const diffs = currentSnapshot
                    ? diffProductSnapshots(rev.snapshot, currentSnapshot)
                    : [];
                  return (
                    <div
                      key={rev.id}
                      className="ocean-panel overflow-hidden"
                    >
                      <div className="px-5 py-3.5 bg-[var(--tadbir-glass-subtle)] border-b border-[#EEF1F7] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="px-2.5 py-1 rounded-lg bg-[#EBF0FA] text-[var(--tadbir-primary-text)] text-[12px] font-bold tabular-nums">
                            نسخه {toPersianDigits(rev.versionNumber)}
                          </span>
                          <div>
                            <p className="text-[13.5px] font-semibold text-[var(--tadbir-text-primary)]">
                              {rev.changeSummary}
                            </p>
                            <p className="text-[11.5px] text-[#737E94]">
                              ثبت‌شده در {toPersianDigits(rev.changedAtJalali)} توسط {rev.changedBy}
                            </p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<RotateCcw className="w-3.5 h-3.5" />}
                          disabled={diffs.length === 0}
                          onClick={() => setRestoreTarget(rev)}
                        >
                          بازگردانی این نسخه
                        </Button>
                      </div>

                      <div className="p-5">
                        {diffs.length === 0 ? (
                          <p className="text-[12.5px] text-[var(--tadbir-success-fg)] flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4" />
                            این نسخه دقیقاً منطبق بر وضعیت فعلی محصول است.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">
                              تفاوت‌های این نسخه نسبت به وضعیت زنده فعلی ({toPersianDigits(diffs.length)} فیلد):
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              {diffs.map((d, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-xl border border-[#EAEEF6] bg-[#F9FBFE] p-3 text-[12.5px]"
                                >
                                  <div className="font-semibold text-[var(--tadbir-text-primary)] mb-1.5">
                                    {d.fieldLabel}
                                  </div>
                                  <div className="flex flex-col gap-1 text-[12px]">
                                    <div className="text-[var(--tadbir-text-muted)]">
                                      در نسخه {toPersianDigits(rev.versionNumber)}:{' '}
                                      <span className="text-[var(--tadbir-primary-text)] font-medium">{d.oldValue}</span>
                                    </div>
                                    <div className="text-[var(--tadbir-text-muted)]">
                                      وضعیت فعلی:{' '}
                                      <span className="text-[var(--tadbir-text-primary)] font-medium">{d.newValue}</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </AnimatedTabPanel>

      {/* Restore Confirmation Modal */}
      <Modal
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        title={`بازگردانی به نسخه ${restoreTarget ? toPersianDigits(restoreTarget.versionNumber) : ''}`}
        subtitle="نسخه فعلی پیش از بازگردانی ذخیره می‌شود و هیچ سند مالی نهایی‌شده‌ای تغییر نخواهد کرد."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setRestoreTarget(null)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" onClick={handleConfirmRestore}>
              تأیید و بازگردانی نسخه
            </Button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--tadbir-text-secondary)] leading-relaxed">
          آیا مطمئن هستید که می‌خواهید نام، قیمت، وضعیت انتشار و توضیحات{' '}
          <strong>{selectedProduct?.name}</strong> را به نسخه{' '}
          <strong>{restoreTarget ? toPersianDigits(restoreTarget.versionNumber) : ''}</strong>{' '}
          بازگردانید؟
        </p>
      </Modal>
    </div>
  );
}
