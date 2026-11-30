import React, { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CreditCard,
  MapPin,
  Phone,
  Save,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { CurrencyInput, Field, Input, Textarea } from '../../components/ui/Input';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import { formatPersianNumber, formatToman } from '../../domain/formatters';
import type { PartyType } from '../../domain/types';
import { useAdminStore } from '../../services/store';

const PARTY_TYPE_OPTIONS: Array<{ value: PartyType; label: string; description: string }> = [
  {
    value: 'retail_customer',
    label: 'مشتری خرده‌فروشی',
    description: 'خریداران نهایی آنلاین و حضوری',
  },
  {
    value: 'partner_store',
    label: 'فروشگاه همکار / خریدار عمده (B2B)',
    description: 'کتاب‌فروشی‌ها، خانه‌های بازی، مهدکودک‌ها و نمایندگان',
  },
  {
    value: 'supplier',
    label: 'تأمین‌کننده / کارگاه تولیدی',
    description: 'فروشندگان چوب، رنگ پایه آب، بسته‌بندی و کارگاه‌های همکار',
  },
];

const DEFAULT_CATEGORY_BY_TYPE: Record<PartyType, string> = {
  retail_customer: 'مشتری آنلاین / حضوری',
  partner_store: 'کتاب‌فروشی و خانه بازی',
  supplier: 'کارگاه تولیدی و تأمین مواد اولیه',
};

const IRAN_PROVINCES = [
  'تهران',
  'اصفهان',
  'خراسان رضوی',
  'فارس',
  'البرز',
  'مازندران',
  'گیلان',
  'آذربایجان شرقی',
  'یزد',
  'قم',
  'خوزستان',
  'کرمان',
];

export function PartyEditorPage() {
  const { id } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { parties, priceLists, saveParty, pushToast } = useAdminStore();

  const existing = useMemo(
    () => (id ? parties.find((p) => p.id === id) ?? null : null),
    [parties, id]
  );

  const initialTypeParam = searchParams.get('type') as PartyType | null;
  const initialType: PartyType =
    existing?.type ??
    (initialTypeParam && ['retail_customer', 'partner_store', 'supplier'].includes(initialTypeParam)
      ? initialTypeParam
      : 'partner_store');

  const [type, setType] = useState<PartyType>(initialType);
  const [name, setName] = useState(existing?.name ?? '');
  const [contactPerson, setContactPerson] = useState(existing?.contactPerson ?? '');
  const [categoryLabel, setCategoryLabel] = useState(
    existing?.categoryLabel ?? DEFAULT_CATEGORY_BY_TYPE[initialType]
  );
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [secondaryPhone, setSecondaryPhone] = useState(existing?.secondaryPhone ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [province, setProvince] = useState(existing?.province ?? 'تهران');
  const [city, setCity] = useState(existing?.city ?? 'تهران');
  const [postalCode, setPostalCode] = useState(existing?.postalCode ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [nationalOrEconomicId, setNationalOrEconomicId] = useState(
    existing?.nationalOrEconomicId ?? ''
  );
  const [priceListId, setPriceListId] = useState<string>(existing?.priceListId ?? 'none');
  const [creditLimitToman, setCreditLimitToman] = useState<number>(
    existing?.creditLimitToman ?? (initialType === 'partner_store' ? 40_000_000 : 0)
  );
  const [paymentTermsDays, setPaymentTermsDays] = useState<number>(
    existing?.paymentTermsDays ?? (initialType === 'partner_store' ? 30 : 0)
  );
  const [consignmentEnabled, setConsignmentEnabled] = useState<boolean>(
    Boolean(existing?.consignmentEnabled)
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');

  const [errors, setErrors] = useState<{ name?: string; phone?: string; city?: string }>({});

  const handleTypeChange = (nextType: PartyType) => {
    setType(nextType);
    if (!existing) {
      setCategoryLabel(DEFAULT_CATEGORY_BY_TYPE[nextType]);
      if (nextType === 'supplier' || nextType === 'retail_customer') {
        setPriceListId('none');
        setConsignmentEnabled(false);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; phone?: string; city?: string } = {};
    if (!name.trim()) nextErrors.name = 'نام شخص یا مجموعه الزامی است.';
    if (!phone.trim()) nextErrors.phone = 'شماره تماس اصلی الزامی است.';
    if (!city.trim()) nextErrors.city = 'نام شهر الزامی است.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      pushToast({
        tone: 'error',
        title: 'اطلاعات طرف حساب ناقص است',
        description: 'لطفاً فیلدهای ستاره‌دار را تکمیل کنید.',
      });
      return;
    }

    setErrors({});
    const saved = saveParty({
      id: existing?.id,
      type,
      name: name.trim(),
      contactPerson: contactPerson.trim() || name.trim(),
      categoryLabel: categoryLabel.trim() || DEFAULT_CATEGORY_BY_TYPE[type],
      phone: phone.trim(),
      secondaryPhone: secondaryPhone.trim() || undefined,
      email: email.trim() || undefined,
      province: province.trim() || undefined,
      city: city.trim(),
      postalCode: postalCode.trim() || undefined,
      address: address.trim(),
      nationalOrEconomicId: nationalOrEconomicId.trim() || undefined,
      priceListId: type === 'partner_store' && priceListId !== 'none' ? priceListId : null,
      creditLimitToman: type === 'supplier' ? 0 : creditLimitToman,
      paymentTermsDays,
      consignmentEnabled: type === 'partner_store' ? consignmentEnabled : false,
      notes: notes.trim() || undefined,
    });

    navigate(`/parties/${saved.id}`);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PageHeader
        title={existing ? `ویرایش طرف حساب: ${existing.name}` : 'ثبت طرف حساب جدید'}
        subtitle="تعریف کامل اطلاعات هویتی، تماس، آدرس پستی، تعرفه اختصاصی، سقف اعتبار و وضعیت فروش امانی."
        meta={existing ? <span className="font-mono">{existing.code}</span> : undefined}
        backTo={existing ? `/parties/${existing.id}` : '/parties'}
        backLabel={existing ? 'انصراف و بازگشت به پروفایل' : 'بازگشت به فهرست طرف‌های حساب'}
        actions={
          <Button type="submit" variant="primary" icon={<Save className="w-4 h-4" />}>
            {existing ? 'ذخیره تغییرات طرف حساب' : 'ثبت نهایی طرف حساب'}
          </Button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Main Form Columns */}
        <div className="xl:col-span-8 space-y-5">
          {/* Identity & Role */}
          <div className="woodsy-card p-5 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--tadbir-border-subtle)]">
              <Building2 className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">اطلاعات هویتی و نقش تجاری</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="نوع طرف حساب" required>
                <CustomSelect
                  value={type}
                  onChange={(v) => handleTypeChange(v as PartyType)}
                  ariaLabel="نوع طرف حساب"
                  options={PARTY_TYPE_OPTIONS}
                />
              </Field>
              <Field label="زیرگروه / عنوان صنفی">
                <Input
                  value={categoryLabel}
                  onChange={(e) => setCategoryLabel(e.target.value)}
                  placeholder="مثلاً: کتاب‌فروشی کودک، خانه بازی، کارگاه چوب"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="نام فروشگاه / شخص حقیقی یا حقوقی" required error={errors.name}>
                <Input
                  value={name}
                  hasError={Boolean(errors.name)}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً: کتاب‌فروشی و خانه بازی رنگین‌کمان"
                />
              </Field>
              <Field label="نام مسئول تماس / رابط">
                <Input
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="مثلاً: خانم مریم سعیدی"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="کد ملی / شناسه اقتصادی (جهت فاکتور رسمی)">
                <Input
                  dir="ltr"
                  value={nationalOrEconomicId}
                  onChange={(e) => setNationalOrEconomicId(e.target.value)}
                  placeholder="411528394012"
                />
              </Field>
              <Field label="ایمیل (اختیاری)">
                <Input
                  dir="ltr"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="partner@example.ir"
                />
              </Field>
            </div>
          </div>

          {/* Contact & Shipping Address */}
          <div className="woodsy-card p-5 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--tadbir-border-subtle)]">
              <MapPin className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              <h2 className="text-[15px] font-semibold text-[var(--tadbir-text-primary)]">راه‌های ارتباطی و نشانی ارسال</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="شماره تماس اصلی" required error={errors.phone}>
                <Input
                  dir="ltr"
                  startIcon={<Phone className="w-4 h-4" />}
                  value={phone}
                  hasError={Boolean(errors.phone)}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09123456789"
                />
              </Field>
              <Field label="تلفن ثابت یا شماره پشتیبان">
                <Input
                  dir="ltr"
                  value={secondaryPhone}
                  onChange={(e) => setSecondaryPhone(e.target.value)}
                  placeholder="021-88451230"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="استان">
                <CustomSelect
                  value={province}
                  onChange={setProvince}
                  ariaLabel="استان"
                  searchable
                  options={IRAN_PROVINCES.map((p) => ({ value: p, label: p }))}
                />
              </Field>
              <Field label="شهر" required error={errors.city}>
                <Input
                  value={city}
                  hasError={Boolean(errors.city)}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="تهران"
                />
              </Field>
              <Field label="کد پستی">
                <Input
                  dir="ltr"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="14155-6481"
                />
              </Field>
            </div>

            <Field label="نشانی کامل پستی و تحویل مرسوله">
              <Textarea
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="خیابان، پلاک، طبقه و توضیحات تحویل باربری یا پیک..."
              />
            </Field>
          </div>

          {/* Internal Notes */}
          <div className="woodsy-card p-5 space-y-3">
            <h2 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">یادداشت‌های داخلی و شرایط همکاری</h2>
            <Textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ترجیحات بسته‌بندی، روزهای تحویل بار، زمان‌های مناسب تماس یا شرایط توافقی..."
            />
          </div>
        </div>

        {/* Side Column: Financial Terms & Pricing Assignment */}
        <div className="xl:col-span-4 space-y-5">
          <div className="woodsy-card p-5 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--tadbir-border-subtle)]">
              <CreditCard className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
              <h2 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">شرایط مالی و تعرفه قیمت</h2>
            </div>

            {type === 'partner_store' ? (
              <Field
                label="لیست قیمت اختصاصی همکار"
                helperText="در زمان صدور فاکتور فروش، قیمت محصولات به‌صورت خودکار بر اساس این لیست محاسبه می‌شود."
              >
                <CustomSelect
                  value={priceListId}
                  onChange={setPriceListId}
                  ariaLabel="لیست قیمت اختصاصی همکار"
                  options={[
                    { value: 'none', label: 'قیمت استاندارد خرده‌فروشی' },
                    ...priceLists.map((pl) => ({
                      value: pl.id,
                      label: pl.name,
                      description: pl.description,
                    })),
                  ]}
                />
              </Field>
            ) : (
              <div className="rounded-xl bg-[#F6F8FC] border border-[var(--tadbir-border-subtle)] p-3.5 text-[12.5px] text-[var(--tadbir-text-secondary)]">
                {type === 'supplier'
                  ? 'برای تأمین‌کنندگان، قیمت‌ها از طریق ثبت خرید و مقایسه نرخ تأمین‌کننده مدیریت می‌شود.'
                  : 'برای مشتریان خرده‌فروشی به‌صورت پیش‌فرض تعرفه استاندارد و کمپین‌ها اعمال می‌شود.'}
              </div>
            )}

            {type !== 'supplier' && (
              <Field
                label="سقف اعتبار خرید نسیه / چکی"
                helperText="در صورت عبور مانده بدهکار از این مبلغ، هشدار کنترل اعتبار نمایش داده می‌شود."
              >
                <CurrencyInput
                  value={creditLimitToman}
                  onChange={setCreditLimitToman}
                  ariaLabel="سقف اعتبار خرید"
                />
              </Field>
            )}

            <Field
              label="مهلت تسویه پیش‌فرض (روز)"
              helperText="تعداد روز پیش‌فرض بین تاریخ صدور و سررسید فاکتور"
            >
              <Input
                type="number"
                min={0}
                max={180}
                dir="ltr"
                value={paymentTermsDays}
                onChange={(e) => setPaymentTermsDays(Math.max(0, Number(e.target.value) || 0))}
              />
            </Field>

            {type === 'partner_store' && (
              <div className="pt-2 border-t border-[var(--tadbir-border-subtle)] flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-medium text-[var(--tadbir-text-primary)]">مجاز به دریافت کالای امانی</p>
                  <p className="text-[11.5px] text-[var(--tadbir-text-muted)]">
                    نمایش این همکار در ماژول حسابداری امانی (Consignment)
                  </p>
                </div>
                <ToggleSwitch
                  checked={consignmentEnabled}
                  onChange={setConsignmentEnabled}
                  ariaLabel="مجاز به دریافت کالای امانی"
                />
              </div>
            )}
          </div>

          {/* Live Summary Card */}
          <div className="woodsy-card p-5 space-y-3 bg-[var(--tadbir-glass-subtle)]">
            <div className="flex items-center gap-2 text-[var(--tadbir-primary-text)]">
              <UserCheck className="w-4 h-4" />
              <h3 className="text-[13.5px] font-semibold">خلاصه پرونده</h3>
            </div>
            <dl className="space-y-2 text-[12.5px]">
              <div className="flex justify-between">
                <dt className="text-[var(--tadbir-text-muted)]">نقش تجاری</dt>
                <dd className="font-medium text-[var(--tadbir-text-primary)]">
                  {PARTY_TYPE_OPTIONS.find((o) => o.value === type)?.label}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--tadbir-text-muted)]">موقعیت</dt>
                <dd className="font-medium text-[var(--tadbir-text-primary)]">
                  {province} / {city || '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--tadbir-text-muted)]">مهلت تسویه</dt>
                <dd className="font-medium text-[var(--tadbir-text-primary)] tabular-nums">
                  {paymentTermsDays > 0 ? `${formatPersianNumber(paymentTermsDays)} روز` : 'نقدی / آنی'}
                </dd>
              </div>
              {type !== 'supplier' && (
                <div className="flex justify-between">
                  <dt className="text-[var(--tadbir-text-muted)]">سقف اعتبار</dt>
                  <dd className="font-semibold text-[var(--tadbir-primary-text)] tabular-nums">
                    {creditLimitToman > 0 ? formatToman(creditLimitToman) : 'بدون اعتبار نسیه'}
                  </dd>
                </div>
              )}
              {existing && (
                <div className="flex justify-between pt-2 border-t border-[var(--tadbir-border-subtle)]">
                  <dt className="text-[var(--tadbir-text-muted)]">مانده فعلی حساب</dt>
                  <dd className="font-semibold text-[var(--tadbir-text-primary)] tabular-nums">
                    {existing.balanceToman === 0 ? 'تسویه' : formatToman(Math.abs(existing.balanceToman))}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>
    </form>
  );
}
