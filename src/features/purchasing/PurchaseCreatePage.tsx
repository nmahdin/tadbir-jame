import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Layers, PackagePlus, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Combobox } from '../../components/ui/Combobox';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { CurrencyInput, Field, Input, Textarea } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { ProductThumb } from '../../components/ui/ProductThumb';
import { EmptyState } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { useAdminStore } from '../../services/store';
import { addJalaliDays, CURRENT_JALALI_TODAY } from '../../domain/jalali';
import { formatPersianNumber, formatToman, parseIntegerInput } from '../../domain/formatters';
import { buildEvenSettlementPlan } from '../../domain/settlement';
import type { PaymentStage, Product } from '../../domain/types';

interface DraftPurchaseRow {
  productId: string;
  productName: string;
  sku: string;
  imageUrl: string;
  quantity: number;
  unitCost: number;
}

export function PurchaseCreatePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const presetSupplierId = searchParams.get('supplier');
  const presetProductId = searchParams.get('product');

  const { products, parties, warehouses, financialAccounts, recordProductPurchase } =
    useAdminStore();

  const suppliers = useMemo(() => parties.filter((p) => p.type === 'supplier'), [parties]);

  const [supplierId, setSupplierId] = useState(presetSupplierId || suppliers[0]?.id || '');
  const [warehouseId, setWarehouseId] = useState(
    warehouses.find((w) => w.isDefault)?.id || warehouses[0]?.id || ''
  );
  const [dateJalali, setDateJalali] = useState(CURRENT_JALALI_TODAY);
  const [paidAmount, setPaidAmount] = useState(0);
  const [accountName, setAccountName] = useState(financialAccounts[0]?.name || '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Multi-stage purchase payment plan state
  const [enableStagedPlan, setEnableStagedPlan] = useState(false);
  const [planStages, setPlanStages] = useState<PaymentStage[]>([]);

  const [rows, setRows] = useState<DraftPurchaseRow[]>(() => {
    if (!presetProductId) return [];
    const found = products.find((p) => p.id === presetProductId);
    if (!found) return [];
    return [
      {
        productId: found.id,
        productName: found.name,
        sku: found.sku,
        imageUrl: found.imageUrl,
        quantity: 15,
        unitCost: found.pricing.lastPurchasePrice,
      },
    ];
  });

  const handleAddProduct = (prod: Product) => {
    setError(null);
    setRows((prev) => {
      const existing = prev.find((r) => r.productId === prod.id);
      if (existing) {
        return prev.map((r) =>
          r.productId === prod.id ? { ...r, quantity: r.quantity + 5 } : r
        );
      }
      const supMatch = prod.pricing.supplierPrices.find((sp) => sp.supplierId === supplierId);
      return [
        ...prev,
        {
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          imageUrl: prod.imageUrl,
          quantity: 10,
          unitCost: supMatch?.unitCost ?? prod.pricing.lastPurchasePrice,
        },
      ];
    });
  };

  const totalAmount = useMemo(
    () => rows.reduce((sum, r) => sum + Math.max(0, r.quantity) * Math.max(0, r.unitCost), 0),
    [rows]
  );

  const stagedSum = useMemo(
    () => planStages.reduce((sum, s) => sum + Math.max(0, s.plannedAmount), 0),
    [planStages]
  );
  const stagedDiff = totalAmount - stagedSum;

  const applySplitPreset = (count: number) => {
    setEnableStagedPlan(true);
    setPlanStages(
      buildEvenSettlementPlan({
        totalAmount,
        stagesCount: count,
        startDateJalali: dateJalali,
        intervalDays: 15,
      })
    );
  };

  const toggleStagedPlan = (next: boolean) => {
    setEnableStagedPlan(next);
    if (next && planStages.length === 0) {
      setPlanStages(
        buildEvenSettlementPlan({
          totalAmount,
          stagesCount: 2,
          startDateJalali: dateJalali,
          intervalDays: 15,
        })
      );
    }
  };

  const handleAutoBalanceLastStage = () => {
    if (planStages.length === 0) return;
    const prevSum = planStages.slice(0, -1).reduce((s, st) => s + st.plannedAmount, 0);
    const lastVal = Math.max(0, totalAmount - prevSum);
    setPlanStages((prev) =>
      prev.map((st, idx) => (idx === prev.length - 1 ? { ...st, plannedAmount: lastVal } : st))
    );
  };

  const handleSubmit = () => {
    if (!supplierId) {
      setError('انتخاب تأمین‌کننده الزامی است.');
      return;
    }
    if (rows.length === 0) {
      setError('حداقل یک محصول ثبت‌شده را به فهرست خرید اضافه کنید.');
      return;
    }
    if (enableStagedPlan && planStages.length > 0 && stagedDiff !== 0) {
      setError(
        `جمع مبالغ مراحل پرداخت (${formatToman(stagedSum)}) باید دقیقاً برابر با جمع کل فاکتور خرید (${formatToman(totalAmount)}) باشد.`
      );
      return;
    }
    setSubmitting(true);
    window.setTimeout(() => {
      const res = recordProductPurchase({
        supplierId,
        warehouseId,
        dateJalali,
        items: rows.map((r) => ({
          productId: r.productId,
          quantity: r.quantity,
          unitCost: r.unitCost,
        })),
        paidAmount: Math.min(totalAmount, paidAmount),
        accountName,
        settlementPlan: enableStagedPlan && planStages.length > 0 ? planStages : undefined,
        notes,
      });
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error ?? 'خطا در ثبت فاکتور خرید');
        return;
      }
      navigate(res.purchase ? `/purchasing/invoices/${res.purchase.id}` : '/purchasing/invoices');
    }, 350);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="ثبت فاکتور خرید جدید"
        subtitle="خرید محموله جدید برای محصولات ثبت‌شده با افزایش خودکار موجودی انبار و بروزرسانی میانگین بهای تمام‌شده."
        backTo="/purchasing/invoices"
        backLabel="بازگشت به فاکتورهای خرید"
        actions={
          <Button
            variant="primary"
            loading={submitting}
            icon={<PackagePlus className="w-4 h-4" />}
            onClick={handleSubmit}
          >
            ثبت نهایی خرید و ورود به انبار
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="bg-[var(--tadbir-error-bg)] border border-[var(--tadbir-error-border)] text-[var(--tadbir-error-fg)] rounded-2xl px-4 py-3 text-[13px]"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <section className="woodsy-card p-5 space-y-4">
            <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)] pb-3 border-b border-[var(--tadbir-border-subtle)]">
              مشخصات تأمین‌کننده و انبار ورود
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="تأمین‌کننده" required>
                <CustomSelect
                  value={supplierId}
                  onChange={setSupplierId}
                  ariaLabel="انتخاب تأمین‌کننده"
                  options={suppliers.map((s) => ({
                    value: s.id,
                    label: s.name,
                    description: s.city,
                  }))}
                />
              </Field>

              <Field label="انبار مقصد" required>
                <CustomSelect
                  value={warehouseId}
                  onChange={setWarehouseId}
                  ariaLabel="انتخاب انبار مقصد"
                  options={warehouses.map((w) => ({
                    value: w.id,
                    label: w.name,
                    description: w.city,
                  }))}
                />
              </Field>

              <Field label="تاریخ فاکتور خرید" required>
                <JalaliDatePicker
                  value={dateJalali}
                  onChange={setDateJalali}
                  ariaLabel="تاریخ فاکتور خرید"
                />
              </Field>
            </div>
          </section>

          <section className="woodsy-card overflow-hidden">
            <div className="p-5 border-b border-[var(--tadbir-border-subtle)] space-y-3">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)]">اقلام خریداری‌شده</h2>
                <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                  کالاهای ثبت‌شده در سیستم را جستجو و به این فاکتور خرید اضافه کنید.
                </p>
              </div>

              <Combobox
                items={products}
                onSelect={handleAddProduct}
                getId={(p) => p.id}
                getLabel={(p) => p.name}
                filterItem={(p, q) =>
                  p.name.toLowerCase().includes(q.toLowerCase()) ||
                  p.sku.toLowerCase().includes(q.toLowerCase())
                }
                clearAfterSelect
                ariaLabel="افزودن محصول ثبت‌شده به خرید"
                placeholder="جستجوی محصول ثبت‌شده با نام یا کد SKU..."
                renderOption={(p) => (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ProductThumb src={p.imageUrl} alt={p.name} size="sm" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)] truncate">{p.name}</p>
                        <p className="text-[11.5px] text-[var(--tadbir-text-muted)] font-mono">{p.sku}</p>
                      </div>
                    </div>
                    <span className="text-[12px] text-[var(--tadbir-primary-text)] tabular-nums shrink-0">
                      آخرین خرید: {formatToman(p.pricing.lastPurchasePrice)}
                    </span>
                  </div>
                )}
              />
            </div>

            {rows.length === 0 ? (
              <EmptyState
                title="هنوز کالایی برای خرید انتخاب نشده است"
                description="از کادر بالا یک یا چند محصول ثبت‌شده انتخاب کنید یا روی پیشنهادهای سریع کلیک کنید."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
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
                }
              />
            ) : (
              <div className="divide-y divide-[var(--tadbir-border-subtle)]">
                <AnimatePresence initial={false}>
                  {rows.map((row) => (
                    <motion.div
                      key={row.productId}
                      layout="position"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--tadbir-surface-hover)]"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <ProductThumb src={row.imageUrl} alt={row.productName} size="sm" />
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-medium text-[var(--tadbir-text-primary)] truncate">
                            {row.productName}
                          </p>
                          <p className="text-[11.5px] text-[var(--tadbir-text-muted)] font-mono">{row.sku}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="w-24">
                          <Input
                            type="text"
                            inputMode="numeric"
                            dir="ltr"
                            aria-label={`تعداد خرید ${row.productName}`}
                            value={row.quantity > 0 ? formatPersianNumber(row.quantity) : ''}
                            onChange={(e) => {
                              const next = parseIntegerInput(e.target.value);
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.productId === row.productId ? { ...r, quantity: next } : r
                                )
                              );
                            }}
                            className="h-9 text-center tabular-nums"
                          />
                        </div>

                        <div className="w-40">
                          <CurrencyInput
                            value={row.unitCost}
                            onChange={(val) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.productId === row.productId ? { ...r, unitCost: val } : r
                                )
                              )
                            }
                            ariaLabel={`قیمت واحد خرید ${row.productName}`}
                            className="h-9 text-[13px]"
                          />
                        </div>

                        <span className="w-28 text-left text-[13.5px] font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                          {formatToman(row.quantity * row.unitCost)}
                        </span>

                        <button
                          type="button"
                          aria-label={`حذف ${row.productName}`}
                          onClick={() =>
                            setRows((prev) => prev.filter((r) => r.productId !== row.productId))
                          }
                          className="p-1.5 rounded-lg text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </section>

          {/* Multi-Stage Purchase Settlement Plan Builder */}
          <section className="woodsy-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--tadbir-border-subtle)]">
              <div>
                <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                  <span>برنامه پرداخت مرحله‌ای به تأمین‌کننده</span>
                </h2>
                <p className="text-[12.5px] text-[var(--tadbir-text-muted)] mt-0.5">
                  مبلغ فاکتور خرید را به ۲، ۳ یا ۴ قسط با سررسید شمسی مشخص تقسیم کنید تا در جزئیات خرید قابل پیگیری و تسویه باشد.
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-[12.5px] font-medium text-[#33405A]">
                  {enableStagedPlan ? 'پرداخت مرحله‌ای فعال' : 'تسویه یکجا'}
                </span>
                <ToggleSwitch
                  checked={enableStagedPlan}
                  onChange={toggleStagedPlan}
                  ariaLabel="فعال‌سازی پرداخت مرحله‌ای برای خرید"
                />
              </div>
            </div>

            {enableStagedPlan && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[12px] text-[var(--tadbir-text-muted)] ml-1">تقسیم خودکار:</span>
                    {[2, 3, 4].map((n) => (
                      <Button
                        key={n}
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={totalAmount <= 0}
                        onClick={() => applySplitPreset(n)}
                      >
                        {formatPersianNumber(n)} مرحله‌ای
                      </Button>
                    ))}
                  </div>
                  <Button
                    type="button"
                    variant="subtle"
                    size="sm"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() =>
                      setPlanStages((prev) => [
                        ...prev,
                        {
                          id: `stg-po-${Date.now().toString(36)}`,
                          title: `مرحله ${formatPersianNumber(prev.length + 1)} پرداخت`,
                          dueDateJalali: addJalaliDays(dateJalali, (prev.length + 1) * 15),
                          plannedAmount: Math.max(0, stagedDiff),
                        },
                      ])
                    }
                  >
                    افزودن مرحله
                  </Button>
                </div>

                {planStages.length > 0 && (
                  <div className="space-y-2.5">
                    {planStages.map((stg, idx) => (
                      <div
                        key={stg.id}
                        className="p-3 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                      >
                        <div className="sm:col-span-4">
                          <Input
                            aria-label={`عنوان مرحله ${idx + 1}`}
                            value={stg.title}
                            onChange={(e) =>
                              setPlanStages((prev) =>
                                prev.map((s) =>
                                  s.id === stg.id ? { ...s, title: e.target.value } : s
                                )
                              )
                            }
                            className="h-9 text-[12.5px]"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <JalaliDatePicker
                            size="sm"
                            ariaLabel={`سررسید مرحله ${idx + 1}`}
                            value={stg.dueDateJalali}
                            onChange={(d) =>
                              setPlanStages((prev) =>
                                prev.map((s) => (s.id === stg.id ? { ...s, dueDateJalali: d } : s))
                              )
                            }
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <CurrencyInput
                            ariaLabel={`مبلغ مرحله ${idx + 1}`}
                            value={stg.plannedAmount}
                            onChange={(val) =>
                              setPlanStages((prev) =>
                                prev.map((s) =>
                                  s.id === stg.id ? { ...s, plannedAmount: val } : s
                                )
                              )
                            }
                            className="h-9 text-[12.5px]"
                          />
                        </div>
                        <div className="sm:col-span-1 text-left">
                          {planStages.length > 1 && (
                            <button
                              type="button"
                              aria-label={`حذف ${stg.title}`}
                              onClick={() =>
                                setPlanStages((prev) => prev.filter((s) => s.id !== stg.id))
                              }
                              className="p-1.5 rounded-lg text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-error-fg)] hover:bg-[var(--tadbir-error-bg)] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--tadbir-border-subtle)] text-[12.5px]">
                  <span className="tabular-nums text-[var(--tadbir-text-secondary)]">
                    جمع مراحل تعریف‌شده:{' '}
                    <strong className={stagedDiff === 0 ? 'text-[var(--tadbir-success-fg)]' : 'text-[var(--tadbir-error-fg)]'}>
                      {formatToman(stagedSum)}
                    </strong>{' '}
                    از {formatToman(totalAmount)}
                  </span>
                  {stagedDiff !== 0 && totalAmount > 0 && (
                    <button
                      type="button"
                      onClick={handleAutoBalanceLastStage}
                      className="text-[var(--tadbir-primary-text)] font-medium hover:underline cursor-pointer"
                    >
                      تطبیق خودکار مرحله آخر ({formatToman(Math.abs(stagedDiff))} اختلاف)
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="woodsy-card p-5">
            <Field label="یادداشت فاکتور خرید">
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="توضیحات تحویل، کیفیت محموله یا شرایط تسویه با تأمین‌کننده..."
              />
            </Field>
          </section>
        </div>

        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
          <section className="woodsy-card p-5 space-y-4">
            <h2 className="text-[15.5px] font-semibold text-[var(--tadbir-text-primary)] pb-3 border-b border-[var(--tadbir-border-subtle)]">
              خلاصه و تسویه خرید
            </h2>

            <div className="space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between text-[var(--tadbir-text-secondary)]">
                <span>تعداد اقلام</span>
                <span className="tabular-nums">
                  {formatPersianNumber(rows.length)} کالا ·{' '}
                  {formatPersianNumber(rows.reduce((s, r) => s + r.quantity, 0))} عدد
                </span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--tadbir-border-subtle)]">
                <span className="font-semibold text-[var(--tadbir-text-primary)]">جمع کل فاکتور خرید</span>
                <span className="text-[17px] font-bold text-[var(--tadbir-primary-text)] tabular-nums">
                  {formatToman(totalAmount)}
                </span>
              </div>
            </div>

            <Field label="مبلغ پرداختی هم‌اکنون (تومان)">
              <CurrencyInput
                value={paidAmount}
                onChange={(val) => setPaidAmount(Math.min(totalAmount, val))}
                ariaLabel="مبلغ پرداخت‌شده"
              />
            </Field>

            {paidAmount > 0 && (
              <Field label="حساب پرداخت">
                <CustomSelect
                  value={accountName}
                  onChange={setAccountName}
                  ariaLabel="حساب پرداخت"
                  options={financialAccounts.map((acc) => ({
                    value: acc.name,
                    label: acc.name,
                  }))}
                />
              </Field>
            )}

            <div className="flex items-center justify-between text-[13px] pt-2 border-t border-[var(--tadbir-border-subtle)]">
              <span className="text-[var(--tadbir-text-secondary)]">مانده بستانکاری تأمین‌کننده</span>
              <span className="font-semibold text-[var(--tadbir-warning-fg)] tabular-nums">
                {formatToman(Math.max(0, totalAmount - paidAmount))}
              </span>
            </div>

            <Button
              variant="primary"
              className="w-full"
              loading={submitting}
              icon={<PackagePlus className="w-4 h-4" />}
              onClick={handleSubmit}
            >
              ثبت نهایی خرید
            </Button>
          </section>
        </aside>
      </div>
    </div>
  );
}
