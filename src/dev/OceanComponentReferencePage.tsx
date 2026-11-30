import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Filter,
  Mail,
  Moon,
  Phone,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  auditOceanContextualSurfacePairs,
  auditOceanContrast,
  OCEAN_CONTROL_SIZE_SPECS,
  OCEAN_SEMANTIC_TOKENS,
  OCEAN_SPACING_SCALE,
  OCEAN_SURFACE_RADII,
} from '../core/theme/oceanSemanticTokens';
import { Button } from '../components/ui/Button';
import { CurrencyInput, Input } from '../components/ui/Input';
import { CustomSelect, type CustomSelectOption } from '../components/ui/CustomSelect';
import { CustomIsoDatePicker, CustomTimePicker } from '../components/ui/DateTimePickers';
import { Checkbox, RadioGroup } from '../components/ui/Checkbox';
import { ToggleSwitch } from '../components/ui/ToggleSwitch';
import { Modal } from '../components/ui/Modal';
import { Tooltip } from '../components/ui/Tooltip';
import { AnimatedTabPanel, AnimatedTabs } from '../components/ui/AnimatedTabs';
import { OCEAN_MOTION_DURATIONS_MS, OCEAN_TOAST_MOTION } from '../components/ui/motionPresets';
import { AnimatePresence, motion } from 'motion/react';
import { OceanDrawer } from '../shared/ocean-ui/OceanOverlays';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  OceanWidget,
  PageHeader,
  PageSurface,
} from '../shared/ocean-ui/OceanPrimitives';
import { formatToman, toPersianDigits } from '../core/logic/platformRules';
import type { DensityMode } from '../core/types';
import { OceanDataTable, type OceanBulkAction, type OceanColumn } from '../shared/ocean-ui/OceanDataTable';
import {
  OceanKpiStrip,
  OceanRecordCard,
  OceanRowActionsMenu,
} from '../shared/ocean-ui/OceanPresentationPrimitives';
import type { ActiveFilterChip } from '../shared/ocean-ui/tableEngine';

/**
 * Development-Only Ocean Component & Token Reference (/dev/ocean-reference)
 * -------------------------------------------------------------------------
 * - Rendered ONLY when `import.meta.env.DEV` is true; completely excluded from production bundles.
 * - Uses ONLY synthetic placeholder demo data (zero user/workspace/organization records).
 * - Renders ONLY the real shared production components of TADBIR Comprehensive.
 */

interface DemoOrderRow {
  id: string;
  code: string;
  title: string;
  account: string;
  region: 'تهران' | 'اصفهان' | 'شیراز' | 'تبریز';
  status: 'approved' | 'pending' | 'blocked';
  amountToman: number | null;
  dueJalali: string | null;
}

const DEMO_P06_STATUS_META: Record<
  DemoOrderRow['status'],
  { label: string; tone: 'success' | 'warning' | 'danger' }
> = {
  approved: { label: 'تأییدشده', tone: 'success' },
  pending: { label: 'در انتظار بررسی', tone: 'warning' },
  blocked: { label: 'متوقف', tone: 'danger' },
};

const DEMO_P06_REGIONS: DemoOrderRow['region'][] = ['تهران', 'اصفهان', 'شیراز', 'تبریز'];
const DEMO_P06_STATUSES: DemoOrderRow['status'][] = ['approved', 'pending', 'blocked'];

const DEMO_P06_ROWS: DemoOrderRow[] = Array.from({ length: 25 }, (_, i) => {
  const num = 101 + i;
  const region = DEMO_P06_REGIONS[i % DEMO_P06_REGIONS.length];
  const status = DEMO_P06_STATUSES[i % DEMO_P06_STATUSES.length];
  return {
    id: `demo-ord-${num}`,
    code: `ORD-1404-${num}`,
    title:
      i % 5 === 0
        ? `تمدید اشتراک سازمانی بسته‌ی ${toPersianDigits(num)} (Contract Renewal)`
        : `سفارش آزمایشی یکپارچه‌سازی ماژول شماره ${toPersianDigits(num)}`,
    account: `شرکت نمونه ${toPersianDigits((i % 7) + 1)} · ${region}`,
    region,
    status,
    amountToman: i % 9 === 0 ? null : (i + 2) * 8_500_000,
    dueJalali: i % 8 === 0 ? null : `1404/0${(i % 6) + 1}/${String((i % 20) + 10).padStart(2, '0')}`,
  };
});

const DEMO_SELECT_OPTIONS: CustomSelectOption[] = [
  { value: 'opt-1', label: 'فروش سازمانی (پیشنهادی)', description: 'مناسب تیم‌های بیش از ۲۰ نفر' },
  { value: 'opt-2', label: 'کسب‌وکارهای کوچک و متوسط', description: 'راه‌اندازی سریع در کمتر از ۱ روز' },
  { value: 'opt-3', label: 'گزینه غیرفعال آزمایشی', description: 'باید در پیمایش صفحه‌کلید رد شود', disabled: true },
  { value: 'opt-4', label: 'پشتیبانی تخصصی و نگهداری دوره‌ای سامانه یکپارچه تدبیر با برچسب بسیار طولانی برای بررسی برش متن' },
  { value: 'opt-5', label: 'حسابداری و خزانه‌داری' },
  { value: 'opt-6', label: 'مدیریت پروژه و زمان‌بندی' },
  { value: 'opt-7', label: 'منابع انسانی و کارگزینی' },
];

export default function OceanComponentReferencePage() {
  const [darkPreview, setDarkPreview] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  // Button interactive states
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [clickCount, setClickCount] = useState(0);

  // Input interactive states
  const [searchText, setSearchText] = useState('جستجوی نمونه');
  const [emailText, setEmailText] = useState('demo@example.ir');
  const [phoneText, setPhoneText] = useState('09120000000');
  const [currencyAmount, setCurrencyAmount] = useState(14500000);
  const [invalidInput, setInvalidInput] = useState('مقدار نامعتبر');
  const [notesText, setNotesText] = useState('متن نمونه برای بررسی ارتفاع، تراز RTL و تغییر اندازه عمودی.');

  // Selectors interactive states
  const [basicSelect, setBasicSelect] = useState('');
  const [searchableSelect, setSearchableSelect] = useState('opt-1');
  const [formSelectValue, setFormSelectValue] = useState('opt-2');
  const [selectFormResetCount, setSelectFormResetCount] = useState(0);
  const [demoDate, setDemoDate] = useState('2026-06-15');
  const [demoTime, setDemoTime] = useState('10:30');

  // Choice & tabs states
  const [checkOne, setCheckOne] = useState(true);
  const [checkIndeterminate, setCheckIndeterminate] = useState(true);
  const [radioValue, setRadioValue] = useState('standard');
  const [switchPrimary, setSwitchPrimary] = useState(true);
  const [switchDanger, setSwitchDanger] = useState(false);
  const [activeSegTab, setActiveSegTab] = useState('controls');

  // Overlay stacking states
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSelect, setModalSelect] = useState('opt-1');
  const [modalDate, setModalDate] = useState('2026-07-01');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSelect, setDrawerSelect] = useState('opt-5');

  // UI-032 Required Selector Validation Playground states
  const [reqPrimarySelect, setReqPrimarySelect] = useState('');
  const [reqOptionalSelect, setReqOptionalSelect] = useState('');
  const [reqClearableSelect, setReqClearableSelect] = useState('opt-2');
  const [reqSubmitCount, setReqSubmitCount] = useState(0);
  const [reqLastPayload, setReqLastPayload] = useState<string>('');

  // Section 10: Motion & Tooltip Demo states
  const [motionTab, setMotionTab] = useState<'timing' | 'surfaces' | 'skeleton'>('timing');
  const [demoToastVisible, setDemoToastVisible] = useState(false);

  // Section 11: P06 Information Presentation Playground states
  const [p06Density, setP06Density] = useState<DensityMode>('balanced');
  const [p06SimState, setP06SimState] = useState<
    'ready' | 'initial_loading' | 'refreshing' | 'empty_catalog' | 'empty_filtered' | 'error' | 'unavailable' | 'restricted'
  >('ready');
  const [p06CanManageBulk, setP06CanManageBulk] = useState(true);
  const [p06RegionFilter, setP06RegionFilter] = useState<string>('all');
  const [p06StatusFilter, setP06StatusFilter] = useState<string>('all');
  const [p06SelectedIds, setP06SelectedIds] = useState<string[]>([]);
  const [p06BulkFeedback, setP06BulkFeedback] = useState<string | null>(null);

  const p06FilteredRows = useMemo(() => {
    if (p06SimState === 'empty_catalog' || p06SimState === 'empty_filtered') return [];
    return DEMO_P06_ROWS.filter((r) => {
      if (p06RegionFilter !== 'all' && r.region !== p06RegionFilter) return false;
      if (p06StatusFilter !== 'all' && r.status !== p06StatusFilter) return false;
      return true;
    });
  }, [p06SimState, p06RegionFilter, p06StatusFilter]);

  const p06TotalAmount = useMemo(
    () => p06FilteredRows.reduce((acc, r) => acc + (r.amountToman ?? 0), 0),
    [p06FilteredRows]
  );

  const p06FilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (p06RegionFilter !== 'all') {
      chips.push({
        id: 'p06-region',
        label: 'منطقه',
        valueLabel: p06RegionFilter,
        onRemove: () => setP06RegionFilter('all'),
      });
    }
    if (p06StatusFilter !== 'all') {
      chips.push({
        id: 'p06-status',
        label: 'وضعیت',
        valueLabel: DEMO_P06_STATUS_META[p06StatusFilter as DemoOrderRow['status']].label,
        onRemove: () => setP06StatusFilter('all'),
      });
    }
    if (p06SimState === 'empty_filtered') {
      chips.push({
        id: 'p06-sim-filtered',
        label: 'حالت نمایش',
        valueLabel: 'فیلتر بدون نتیجه',
        onRemove: () => setP06SimState('ready'),
      });
    }
    return chips;
  }, [p06RegionFilter, p06StatusFilter, p06SimState]);

  const p06Columns = useMemo<OceanColumn<DemoOrderRow>[]>(
    () => [
      {
        id: 'code',
        label: 'کد پرونده',
        mandatory: true,
        sortable: true,
        sortValue: (r) => r.code,
        csvValue: (r) => r.code,
        render: (r) => (
          <span
            dir="ltr"
            className="font-mono text-[12px] font-semibold text-[var(--tadbir-text-primary)] whitespace-nowrap"
          >
            {r.code}
          </span>
        ),
      },
      {
        id: 'title',
        label: 'عنوان رکورد',
        mandatory: true,
        sortable: true,
        sortValue: (r) => r.title,
        csvValue: (r) => r.title,
        render: (r) => (
          <div className="min-w-0">
            <p className="font-semibold text-[var(--tadbir-text-primary)] truncate max-w-[260px]">
              {r.title}
            </p>
            <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">{r.account}</p>
          </div>
        ),
      },
      {
        id: 'region',
        label: 'منطقه',
        sortable: true,
        sortValue: (r) => r.region,
        groupValue: (r) => r.region,
        hideInSimple: true,
        render: (r) => <span className="text-[var(--tadbir-text-secondary)]">{r.region}</span>,
      },
      {
        id: 'status',
        label: 'وضعیت',
        groupValue: (r) => DEMO_P06_STATUS_META[r.status].label,
        render: (r) => {
          const meta = DEMO_P06_STATUS_META[r.status];
          return <OceanStatusBadge tone={meta.tone} label={meta.label} />;
        },
      },
      {
        id: 'amount',
        label: 'مبلغ (تومان)',
        sortable: true,
        sortValue: (r) => r.amountToman,
        csvValue: (r) => r.amountToman ?? '',
        render: (r) =>
          r.amountToman === null ? (
            <span className="text-[11.5px] text-[var(--tadbir-text-muted)] whitespace-nowrap">
              ثبت‌نشده
            </span>
          ) : (
            <span className="tabular-nums font-medium text-[var(--tadbir-text-primary)] whitespace-nowrap">
              {formatToman(r.amountToman)}
            </span>
          ),
      },
      {
        id: 'due',
        label: 'سررسید',
        sortable: true,
        sortValue: (r) => r.dueJalali,
        hideInSimple: true,
        render: (r) => (
          <span className="tabular-nums text-[var(--tadbir-text-muted)] whitespace-nowrap">
            {r.dueJalali ? toPersianDigits(r.dueJalali) : '—'}
          </span>
        ),
      },
      {
        id: 'actions',
        label: 'اقدام',
        align: 'left',
        render: (r) => (
          <OceanRowActionsMenu
            label={`اقدامات ${r.code}`}
            items={[
              {
                id: 'inspect',
                label: 'مشاهده جزئیات آزمایشی',
                onSelect: () => setP06BulkFeedback(`بازبینی رکورد ${r.code}`),
              },
              {
                id: 'archive',
                label: 'بایگانی آزمایشی',
                danger: true,
                disabled: !p06CanManageBulk,
                onSelect: () => setP06BulkFeedback(`درخواست بایگانی ${r.code} (داده مصنوعی)`),
              },
            ]}
          />
        ),
      },
    ],
    [p06CanManageBulk]
  );

  const p06BulkActions = useMemo<OceanBulkAction<DemoOrderRow>[]>(
    () => [
      {
        id: 'demo-approve',
        label: 'تأیید گروهی آزمایشی',
        variant: 'primary',
        disabled: !p06CanManageBulk,
        onClick: (rows, clearSelection) => {
          setP06BulkFeedback(`تعداد ${toPersianDigits(rows.length)} رکورد مصنوعی تأیید شد.`);
          clearSelection();
        },
      },
      {
        id: 'demo-archive',
        label: 'بایگانی انتخاب‌شده‌ها',
        variant: 'danger',
        hidden: !p06CanManageBulk,
        onClick: (rows, clearSelection) => {
          setP06BulkFeedback(`بایگانی آزمایشی برای ${toPersianDigits(rows.length)} رکورد اجرا شد.`);
          clearSelection();
        },
      },
    ],
    [p06CanManageBulk]
  );

  const toggleThemeMode = () => {
    const next = !darkPreview;
    setDarkPreview(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next);
    }
  };

  const contrastAudit = useMemo(() => {
    const light = auditOceanContrast('light');
    const dark = auditOceanContrast('dark');
    const ctxLight = auditOceanContextualSurfacePairs('light');
    const ctxDark = auditOceanContextualSurfacePairs('dark');
    return {
      lightTotal: light.length,
      lightPass: light.filter((r) => r.passes).length,
      darkTotal: dark.length,
      darkPass: dark.filter((r) => r.passes).length,
      ctxLight,
      ctxDark,
    };
  }, []);

  const tokenMode = darkPreview ? OCEAN_SEMANTIC_TOKENS.dark : OCEAN_SEMANTIC_TOKENS.light;
  const activeContextualPairs = darkPreview ? contrastAudit.ctxDark : contrastAudit.ctxLight;

  return (
    <PageSurface data-testid="ocean-reference-page">
      <PageHeader
        eyebrow="محیط توسعه (DEV ONLY) · سامانه طراحی اقیانوس"
        title="مرجع زنده اجزا و توکن‌های Ocean"
        subtitle="این صفحه صرفاً در محیط توسعه در دسترس است و از داده‌های مصنوعی و اجزای واقعی تولید استفاده می‌کند."
        actions={
          <div className="flex items-center gap-2">
            <OceanButton
              variant="secondary"
              size="sm"
              icon={darkPreview ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              onClick={toggleThemeMode}
              data-testid="ref-theme-toggle"
            >
              {darkPreview ? 'نمای روشن' : 'نمای تیره'}
            </OceanButton>
          </div>
        }
      />

      {/* 1. Semantic Tokens & Contrast Verification */}
      <OceanPanel
        title="۱. توکن‌های رنگی معنایی و مرز کنترل‌های تعاملی (WCAG 1.4.11)"
        subtitle={`ممیزی خودکار توکن‌ها: حالت روشن ${toPersianDigits(contrastAudit.lightPass)}/${toPersianDigits(contrastAudit.lightTotal)} قبول · حالت تیره ${toPersianDigits(contrastAudit.darkPass)}/${toPersianDigits(contrastAudit.darkTotal)} قبول`}
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { name: 'Primary', varName: '--tadbir-primary', hex: tokenMode.brand.primary },
            { name: 'Control Surface', varName: '--tadbir-control-bg', hex: tokenMode.foundations.controlBg },
            { name: 'Control Border', varName: '--tadbir-control-border', hex: tokenMode.foundations.controlBorder },
            { name: 'Secondary Border', varName: '--tadbir-secondary-border', hex: tokenMode.brand.secondaryBorder },
            { name: 'Choice Border (≥3:1)', varName: '--tadbir-border-strong', hex: tokenMode.foundations.borderStrong },
            { name: 'Focus Ring', varName: '--tadbir-focus-ring', hex: tokenMode.brand.focusRing },
          ].map((swatch) => (
            <div
              key={swatch.varName}
              className="rounded-[12px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface)] p-2.5 space-y-2"
            >
              <div
                className="h-9 rounded-[8px] border border-[var(--tadbir-border)]"
                style={{ backgroundColor: `var(${swatch.varName})` }}
              />
              <div className="space-y-0.5">
                <p className="text-[12px] font-semibold text-[var(--tadbir-text-primary)]">
                  {swatch.name}
                </p>
                <p dir="ltr" className="text-[11px] font-mono text-[var(--tadbir-text-muted)]">
                  {swatch.hex}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <OceanStatusBadge tone="success" label="موفقیت (Success)" />
          <OceanStatusBadge tone="warning" label="هشدار (Warning)" />
          <OceanStatusBadge tone="error" label="خطا (Error)" />
          <OceanStatusBadge tone="info" label="اطلاعات (Info)" />
          <OceanStatusBadge tone="neutral" label="خنثی (Neutral)" />
          <OceanStatusBadge tone="pending" label="در انتظار (Pending)" />
          <OceanStatusBadge tone="disabled" label="غیرفعال (Disabled)" />
        </div>

        {/* Honest Contextual Contrast Table (P05) */}
        <div className="mt-5 space-y-2.5">
          <h3 className="text-[13px] font-bold text-[var(--tadbir-text-primary)]">
            ممیزی صادقانه کنتراست بافت‌محور ({darkPreview ? 'حالت تیره' : 'حالت روشن'}) — بدون ادعای پوشش مطلق
          </h3>
          <div className="overflow-x-auto rounded-[12px] border border-[var(--tadbir-border)]">
            <table className="w-full text-[12px] text-right">
              <thead className="bg-[var(--tadbir-glass-subtle)] text-[var(--tadbir-text-secondary)]">
                <tr>
                  <th className="px-3 py-2 font-semibold">کنترل</th>
                  <th className="px-3 py-2 font-semibold">بستر مجاور</th>
                  <th className="px-3 py-2 font-semibold">جفت رنگ</th>
                  <th className="px-3 py-2 font-semibold">نسبت واقعی</th>
                  <th className="px-3 py-2 font-semibold">وضعیت 3:1</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-surface)]">
                {activeContextualPairs.map((pair) => (
                  <tr key={pair.id}>
                    <td className="px-3 py-2 font-medium text-[var(--tadbir-text-primary)]">{pair.control}</td>
                    <td className="px-3 py-2 text-[var(--tadbir-text-secondary)]">{pair.context}</td>
                    <td dir="ltr" className="px-3 py-2 font-mono text-[11px] text-[var(--tadbir-text-muted)]">
                      {pair.fg} / {pair.bg}
                    </td>
                    <td dir="ltr" className="px-3 py-2 font-mono font-semibold tabular-nums text-[var(--tadbir-text-primary)]">
                      {pair.ratio.toFixed(2)}:1
                    </td>
                    <td className="px-3 py-2">
                      <OceanStatusBadge
                        tone={pair.meets3To1Boundary ? 'success' : 'warning'}
                        label={pair.meets3To1Boundary ? '≥ 3.0:1' : 'زیر 3:1 (بافتی/ظریف)'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Ocean Glassmorphism Layer Preview */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="ocean-panel p-3.5 space-y-1">
            <p className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)]">لایه شیشه‌ای تودرتو (Nested Glass)</p>
            <p className="text-[11.5px] text-[var(--tadbir-text-secondary)]">
              کاهش خودکار blur در پنل‌های تودرتو برای شفافیت متن و عملکرد روان.
            </p>
          </div>
          <div className="woodsy-card p-3.5 space-y-1">
            <p className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)]">کارت شیشه‌ای اقیانوس (.woodsy-card)</p>
            <p className="text-[11.5px] text-[var(--tadbir-text-secondary)]">
              همگام با توکن‌های --tadbir-glass-surface و --tadbir-glass-border.
            </p>
          </div>
          <div className="ocean-glass-overlay rounded-[16px] p-3.5 space-y-1">
            <p className="text-[12.5px] font-bold text-[var(--tadbir-text-primary)]">لایه شناور شیشه‌ای (.ocean-glass-overlay)</p>
            <p className="text-[11.5px] text-[var(--tadbir-text-secondary)]">
              مورد استفاده یکپارچه در Modal، Drawer، منوهای بازشو و Toastها.
            </p>
          </div>
        </div>
      </OceanPanel>

      {/* 2. Geometry & 4px Spacing Scale */}
      <OceanPanel
        title="۲. مقیاس هندسی یکپارچه اجزا و شبکه فاصله‌گذاری ۴ پیکسلی"
        subtitle="تمام دکمه‌ها، ورودی‌ها، انتخابگرها و تاریخ‌نگارها روی ارتفاع‌های ۳۲، ۳۶، ۴۰ و ۴۴ پیکسل هم‌تراز می‌شوند."
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="overflow-x-auto rounded-[12px] border border-[var(--tadbir-border)]">
            <table className="w-full text-[12.5px] text-right">
              <thead className="bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-text-secondary)]">
                <tr>
                  <th className="px-3 py-2 font-semibold">سایز</th>
                  <th className="px-3 py-2 font-semibold">ارتفاع</th>
                  <th className="px-3 py-2 font-semibold">حاشیه افقی</th>
                  <th className="px-3 py-2 font-semibold">متن</th>
                  <th className="px-3 py-2 font-semibold">آیکون</th>
                  <th className="px-3 py-2 font-semibold">شعاع گوشه</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--tadbir-border-subtle)] bg-[var(--tadbir-surface)]">
                {(['xs', 'sm', 'md', 'lg'] as const).map((sz) => {
                  const spec = OCEAN_CONTROL_SIZE_SPECS[sz];
                  return (
                    <tr key={sz}>
                      <td className="px-3 py-2 font-mono font-bold uppercase">{sz}</td>
                      <td className="px-3 py-2 tabular-nums">{toPersianDigits(spec.heightPx)}px</td>
                      <td className="px-3 py-2 tabular-nums">{toPersianDigits(spec.paddingXPx)}px</td>
                      <td className="px-3 py-2 tabular-nums">{toPersianDigits(spec.fontSizePx)}px</td>
                      <td className="px-3 py-2 tabular-nums">{toPersianDigits(spec.iconSizePx)}px</td>
                      <td className="px-3 py-2 tabular-nums">{toPersianDigits(spec.radiusPx)}px</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="rounded-[12px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface)] p-3.5 space-y-2.5">
            <p className="text-[12.5px] font-semibold text-[var(--tadbir-text-primary)]">
              توکن‌های شعاع سطوح و فاصله ۴ پیکسلی
            </p>
            <div className="flex flex-wrap gap-2 text-[11.5px] text-[var(--tadbir-text-secondary)]">
              {Object.entries(OCEAN_SURFACE_RADII).map(([key, px]) => (
                <span
                  key={key}
                  className="px-2.5 py-1 rounded-[8px] bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border)] font-mono"
                >
                  {key}: {px}px
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-mono text-[var(--tadbir-text-muted)]">
              {Object.entries(OCEAN_SPACING_SCALE).map(([step, px]) => (
                <span
                  key={step}
                  className="px-2 py-0.5 rounded-[6px] bg-[var(--tadbir-surface-subtle)]"
                >
                  space-{step}={px}px
                </span>
              ))}
            </div>
          </div>
        </div>
      </OceanPanel>

      {/* 3. Button Matrix */}
      <OceanPanel
        title="۳. ماتریس دکمه‌ها (Button / OceanButton)"
        subtitle="۵ نوع بصری × ۴ اندازه استاندارد + آیکون ابتدا/انتها + دکمه تمام‌آیکون + حالت بارگذاری بدون پرش عرض."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="primary" data-testid="ref-btn-primary">اصلی (Primary)</Button>
            <Button variant="secondary" data-testid="ref-btn-secondary">ثانویه (Secondary)</Button>
            <Button variant="subtle" data-testid="ref-btn-subtle">ملایم (Subtle)</Button>
            <Button variant="ghost" data-testid="ref-btn-ghost">شفاف (Ghost)</Button>
            <Button variant="danger" data-testid="ref-btn-danger">حذف / خطا (Danger)</Button>
            <Button variant="primary" disabled>غیرفعال</Button>
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <Button variant="primary" size="xs" data-testid="ref-btn-xs">دکمه XS</Button>
            <Button variant="primary" size="sm" data-testid="ref-btn-sm">دکمه SM</Button>
            <Button variant="primary" size="md" data-testid="ref-btn-md">دکمه MD</Button>
            <Button variant="primary" size="lg" data-testid="ref-btn-lg">دکمه LG</Button>
            <Button variant="secondary" size="md" icon={<Plus className="w-4 h-4" />}>
              آیکون ابتدا
            </Button>
            <Button variant="secondary" size="md" trailingIcon={<ArrowLeft className="w-4 h-4" />}>
              آیکون انتها
            </Button>
            <Button
              variant="secondary"
              size="md"
              iconOnly
              aria-label="تنظیمات نمونه"
              icon={<Settings className="w-4 h-4" />}
              data-testid="ref-btn-icon-only"
            />
            <Button
              variant="danger"
              size="sm"
              iconOnly
              aria-label="حذف نمونه"
              icon={<Trash2 className="w-4 h-4" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--tadbir-border-subtle)]">
            <Button
              variant="primary"
              size="md"
              loading={loadingDemo}
              data-testid="ref-btn-loading-target"
              onClick={() => setClickCount((c) => c + 1)}
            >
              ثبت اطلاعات آزمایشی
            </Button>
            <Button
              variant="secondary"
              size="sm"
              data-testid="ref-btn-toggle-loading"
              onClick={() => setLoadingDemo((v) => !v)}
            >
              {loadingDemo ? 'پایان حالت بارگذاری' : 'فعال‌سازی حالت بارگذاری'}
            </Button>
            <span
              data-testid="ref-btn-click-count"
              className="text-[12.5px] text-[var(--tadbir-text-secondary)] tabular-nums"
            >
              تعداد کلیک ثبت‌شده: {toPersianDigits(clickCount)}
            </span>
          </div>
        </div>
      </OceanPanel>

      {/* 4. Inputs & Form Fields Matrix */}
      <OceanPanel
        title="۴. ورودی‌های متنی، عددی، ایمیل/تلفن (LTR خودکار)، خطا و فقط‌خواندنی"
        subtitle="مرزهای ظریف آبی-خاکستری Ocean در حالت عادی، حلقه فوکوس یکپارچه آبی در حالت فعال، مرز خطای معنایی و پیوند خطا با aria-describedby."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <OceanField label="جستجو با دکمه پاک‌سازی" htmlFor="ref-search">
            <OceanInput
              id="ref-search"
              data-testid="ref-input-md"
              leadingIcon={<Search className="w-4 h-4" />}
              clearable
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="عبارت جستجو..."
            />
          </OceanField>

          <OceanField label="نشانی ایمیل (LTR خودکار)" htmlFor="ref-email">
            <OceanInput
              id="ref-email"
              type="email"
              leadingIcon={<Mail className="w-4 h-4" />}
              value={emailText}
              onChange={(e) => setEmailText(e.target.value)}
              placeholder="name@company.ir"
            />
          </OceanField>

          <OceanField label="شماره تماس (LTR خودکار)" htmlFor="ref-tel">
            <OceanInput
              id="ref-tel"
              type="tel"
              leadingIcon={<Phone className="w-4 h-4" />}
              value={phoneText}
              onChange={(e) => setPhoneText(e.target.value)}
            />
          </OceanField>

          <OceanField label="مبلغ قراردادی (پسوند واحد)" htmlFor="ref-currency">
            <CurrencyInput
              id="ref-currency"
              value={currencyAmount}
              onChange={setCurrencyAmount}
              ariaLabel="مبلغ نمونه"
            />
          </OceanField>

          <OceanField
            label="ورودی دارای خطای اعتبارسنجی"
            htmlFor="ref-error-input"
            error="لطفاً مقدار معتبر وارد کنید."
            errorId="ref-error-input-msg"
            required
          >
            <OceanInput
              id="ref-error-input"
              hasError
              aria-describedby="ref-error-input-msg"
              value={invalidInput}
              onChange={(e) => setInvalidInput(e.target.value)}
            />
          </OceanField>

          <OceanField label="فقط‌خواندنی (ReadOnly) و غیرفعال" htmlFor="ref-readonly">
            <div className="grid grid-cols-2 gap-2">
              <OceanInput id="ref-readonly" readOnly value="کد: DEMO-404" />
              <OceanInput disabled value="غیرفعال" aria-label="ورودی غیرفعال" />
            </div>
          </OceanField>

          <OceanField label="انواع اندازه ورودی (XS / SM / MD / LG)" optional className="md:col-span-2 xl:col-span-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end">
              <Input controlSize="xs" placeholder="XS (32px)" data-testid="ref-input-xs" />
              <Input controlSize="sm" placeholder="SM (36px)" data-testid="ref-input-sm" />
              <Input controlSize="md" placeholder="MD (40px)" />
              <Input controlSize="lg" placeholder="LG (44px)" data-testid="ref-input-lg" />
            </div>
          </OceanField>

          <OceanField label="توضیحات چندخطی (Textarea)" htmlFor="ref-textarea" optional className="md:col-span-2 xl:col-span-3">
            <OceanTextarea
              id="ref-textarea"
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              rows={3}
            />
          </OceanField>
        </div>
      </OceanPanel>

      {/* 5. Selectors, Date & Time Pickers */}
      <OceanPanel
        title="۵. انتخابگرهای سفارشی (CustomSelect / OceanSelect) و انتخابگر تاریخ و زمان"
        subtitle="صفر انتخابگر بومی مرورگر، جستجوی نرمال‌شده فارسی/عربی، رد کردن گزینه‌های غیرفعال با صفحه‌کلید، تفکیک حالت خالی از عدم تطابق جستجو، و بازنشانی فرم."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <OceanField label="انتخابگر پایه (بدون انتخاب خودکار مخفی)" htmlFor="ref-select-basic">
            <CustomSelect
              id="ref-select-basic"
              value={basicSelect}
              onChange={setBasicSelect}
              options={DEMO_SELECT_OPTIONS}
              placeholder="یک مورد انتخاب کنید..."
              clearable
              ariaLabel="انتخابگر پایه آزمایشی"
              data-testid="ref-select-basic"
            />
          </OceanField>

          <OceanField label="انتخابگر قابل جستجو (تست ک/کاف و ی/یای عربی)" htmlFor="ref-select-searchable">
            <CustomSelect
              id="ref-select-searchable"
              value={searchableSelect}
              onChange={setSearchableSelect}
              options={DEMO_SELECT_OPTIONS}
              searchable
              clearable
              ariaLabel="انتخابگر قابل جستجو آزمایشی"
              data-testid="ref-select-searchable"
            />
          </OceanField>

          <OceanField label="حالت لیست خالی (Empty Catalog)" htmlFor="ref-select-empty">
            <CustomSelect
              id="ref-select-empty"
              value=""
              onChange={() => {}}
              options={[]}
              emptyMessage="هیچ گزینه‌ای برای این بخش تعریف نشده است."
              ariaLabel="انتخابگر خالی آزمایشی"
              data-testid="ref-select-empty"
            />
          </OceanField>

          <OceanField label="حالت بارگذاری (Loading)" htmlFor="ref-select-loading">
            <OceanSelect
              id="ref-select-loading"
              value=""
              onValueChange={() => {}}
              options={[]}
              loading
              aria-label="انتخابگر در حال بارگذاری"
            />
          </OceanField>

          <OceanField label="حالت خطای دریافت فهرست (Error)" htmlFor="ref-select-error" error="بارگذاری فهرست ناموفق بود.">
            <OceanSelect
              id="ref-select-error"
              value=""
              onValueChange={() => {}}
              options={[]}
              hasError
              errorMessage="دریافت گزینه‌ها با خطا مواجه شد."
              aria-label="انتخابگر دارای خطا"
            />
          </OceanField>

          <form
            onReset={() => {
              setFormSelectValue('opt-2');
              setSelectFormResetCount((c) => c + 1);
            }}
            className="space-y-1.5"
          >
            <OceanField label="تست بازنشانی فرم (Form Reset)" htmlFor="ref-select-form">
              <div className="flex items-center gap-2">
                <OceanSelect
                  id="ref-select-form"
                  name="demoCategory"
                  value={formSelectValue}
                  onValueChange={setFormSelectValue}
                  options={DEMO_SELECT_OPTIONS}
                  aria-label="انتخابگر فرم آزمایشی"
                />
                <Button type="reset" variant="secondary" size="md" data-testid="ref-form-reset-btn">
                  بازنشانی
                </Button>
              </div>
            </OceanField>
            <p className="text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
              تعداد بازنشانی فرم: {toPersianDigits(selectFormResetCount)}
            </p>
          </form>

          <OceanField label="انتخابگر تاریخ شمسی / میلادی" htmlFor="ref-date">
            <CustomIsoDatePicker
              id="ref-date"
              value={demoDate}
              onChange={setDemoDate}
              clearable
              ariaLabel="تاریخ نمونه"
            />
          </OceanField>

          <OceanField label="انتخابگر ساعت ۲۴ ساعته" htmlFor="ref-time">
            <CustomTimePicker
              id="ref-time"
              value={demoTime}
              onChange={setDemoTime}
              clearable
              ariaLabel="ساعت نمونه"
            />
          </OceanField>
        </div>

        {/* UI-032 Required Selector Native HTML5 Validation Playground */}
        <form
          data-testid="ref-required-select-form"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setReqSubmitCount((c) => c + 1);
            setReqLastPayload(
              `primary=${String(fd.get('reqPrimary') ?? '')} | clearable=${String(fd.get('reqClearable') ?? '')} | uncontrolled=${String(fd.get('reqUncontrolled') ?? '')}`
            );
          }}
          onReset={() => {
            setReqPrimarySelect('');
            setReqOptionalSelect('');
            setReqClearableSelect('opt-2');
          }}
          className="mt-5 pt-5 border-t border-[var(--tadbir-border)] space-y-4"
        >
          <div>
            <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)]">
              آزمون اعتبارسنجی بومی انتخابگر الزامی (UI-032)
            </h3>
            <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-0.5">
              ارسال فرم خالی باید مسدود شود، پیام فارسی خطا نمایش یابد و فوکوس به کنترل نامعتبر منتقل شود.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3.5">
            <OceanField label="انتخابگر الزامی خالی" htmlFor="ref-ui032-required" required>
              <CustomSelect
                id="ref-ui032-required"
                name="reqPrimary"
                required
                value={reqPrimarySelect}
                onChange={setReqPrimarySelect}
                options={DEMO_SELECT_OPTIONS}
                placeholder="انتخاب الزامی..."
                ariaLabel="انتخابگر الزامی خالی"
                data-testid="ref-ui032-required"
              />
            </OceanField>

            <OceanField label="انتخابگر اختیاری" htmlFor="ref-ui032-optional" optional>
              <CustomSelect
                id="ref-ui032-optional"
                name="reqOptional"
                value={reqOptionalSelect}
                onChange={setReqOptionalSelect}
                options={DEMO_SELECT_OPTIONS}
                placeholder="اختیاری..."
                clearable
                ariaLabel="انتخابگر اختیاری"
                data-testid="ref-ui032-optional"
              />
            </OceanField>

            <OceanField label="الزامی قابل پاک‌سازی" htmlFor="ref-ui032-clearable" required>
              <CustomSelect
                id="ref-ui032-clearable"
                name="reqClearable"
                required
                clearable
                value={reqClearableSelect}
                onChange={setReqClearableSelect}
                options={DEMO_SELECT_OPTIONS}
                ariaLabel="انتخابگر الزامی قابل پاک‌سازی"
                data-testid="ref-ui032-clearable"
              />
            </OceanField>

            <OceanField label="الزامی کنترل‌نشده" htmlFor="ref-ui032-uncontrolled" required>
              <CustomSelect
                id="ref-ui032-uncontrolled"
                name="reqUncontrolled"
                required
                defaultValue="opt-1"
                options={DEMO_SELECT_OPTIONS}
                ariaLabel="انتخابگر الزامی کنترل‌نشده"
                data-testid="ref-ui032-uncontrolled"
              />
            </OceanField>

            <OceanField label="الزامی غیرفعال (معاف)" htmlFor="ref-ui032-disabled" required>
              <CustomSelect
                id="ref-ui032-disabled"
                name="reqDisabled"
                required
                disabled
                value=""
                onChange={() => {}}
                options={DEMO_SELECT_OPTIONS}
                placeholder="غیرفعال..."
                ariaLabel="انتخابگر الزامی غیرفعال"
                data-testid="ref-ui032-disabled"
              />
            </OceanField>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="primary" size="md" data-testid="ref-ui032-submit">
              ارسال فرم آزمایشی
            </Button>
            <Button type="reset" variant="secondary" size="md" data-testid="ref-ui032-reset">
              بازنشانی فرم الزامی
            </Button>
            <span
              data-testid="ref-ui032-submit-count"
              className="text-[12.5px] font-semibold text-[var(--tadbir-text-secondary)] tabular-nums"
            >
              تعداد ارسال موفق: {toPersianDigits(reqSubmitCount)}
            </span>
            {reqLastPayload && (
              <span
                dir="ltr"
                data-testid="ref-ui032-payload"
                className="text-[11.5px] font-mono text-[var(--tadbir-text-muted)]"
              >
                {reqLastPayload}
              </span>
            )}
          </div>
        </form>
      </OceanPanel>

      {/* 6. Mixed-Control Aligned Toolbar */}
      <OceanPanel
        title="۶. نوار ابزار هم‌تراز ترکیبی (Button + Input + Select + DatePicker)"
        subtitle="بررسی هم‌ترازی دقیق ارتفاع ۴۰ پیکسل (MD) و ۳۶ پیکسل (SM) در کنار یکدیگر."
      >
        <div className="space-y-3">
          <div
            data-testid="ref-toolbar-md"
            className="flex flex-wrap items-center gap-2 p-3 rounded-[16px] bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border)]"
          >
            <div className="w-52">
              <OceanInput controlSize="md" leadingIcon={<Search className="w-4 h-4" />} placeholder="جستجو MD..." />
            </div>
            <div className="w-48">
              <OceanSelect size="md" value={searchableSelect} onValueChange={setSearchableSelect} options={DEMO_SELECT_OPTIONS} aria-label="فیلتر MD" />
            </div>
            <div className="w-44">
              <CustomIsoDatePicker size="md" value={demoDate} onChange={setDemoDate} ariaLabel="تاریخ MD" />
            </div>
            <OceanButton size="md" variant="primary" icon={<Filter className="w-4 h-4" />}>
              اعمال فیلتر
            </OceanButton>
            <OceanButton size="md" variant="secondary" icon={<Download className="w-4 h-4" />}>
              خروجی
            </OceanButton>
          </div>

          <div
            data-testid="ref-toolbar-sm"
            className="flex flex-wrap items-center gap-2 p-3 rounded-[16px] bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border)]"
          >
            <div className="w-52">
              <OceanInput controlSize="sm" leadingIcon={<Search className="w-4 h-4" />} placeholder="جستجو SM..." />
            </div>
            <div className="w-48">
              <OceanSelect size="sm" value={searchableSelect} onValueChange={setSearchableSelect} options={DEMO_SELECT_OPTIONS} aria-label="فیلتر SM" />
            </div>
            <div className="w-44">
              <CustomIsoDatePicker size="sm" value={demoDate} onChange={setDemoDate} ariaLabel="تاریخ SM" />
            </div>
            <OceanButton size="sm" variant="primary" icon={<SlidersHorizontal className="w-4 h-4" />}>
              فیلتر فشرده
            </OceanButton>
          </div>
        </div>
      </OceanPanel>

      {/* 7. Selection Controls & Segmented Tabs */}
      <OceanPanel
        title="۷. کنترل‌های انتخاب (Checkbox / RadioGroup / ToggleSwitch) و تب‌های تفکیک‌شده"
        subtitle="کنتراست بالای مرز حالت انتخاب‌نشده و حفظ کامل دسترسی صفحه‌کلید."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-3">
            <Checkbox
              checked={checkOne}
              onChange={setCheckOne}
              label="اعلان‌های فوری فضای کاری"
              description="نمایش رویدادهای مهم در صندوق اقدامات."
            />
            <Checkbox
              checked={false}
              indeterminate={checkIndeterminate}
              onChange={() => setCheckIndeterminate((v) => !v)}
              label="حالت نیمه‌انتخاب‌شده (Indeterminate)"
            />
            <Checkbox checked={false} onChange={() => {}} disabled label="گزینه غیرفعال" />
          </div>

          <div>
            <RadioGroup
              ariaLabel="انتخاب چگالی نمایش آزمایشی"
              value={radioValue}
              onChange={setRadioValue}
              options={[
                { value: 'simple', label: 'ساده', description: 'فاصله‌گذاری بازتر برای مرور سریع' },
                { value: 'standard', label: 'متعادل', description: 'حالت پیش‌فرض کاری روزمره' },
                { value: 'compact', label: 'حرفه‌ای (غیرفعال نمونه)', disabled: true },
              ]}
            />
          </div>

          <div className="space-y-3">
            <ToggleSwitch
              checked={switchPrimary}
              onChange={setSwitchPrimary}
              label="تأیید خودکار پیش‌نویس‌ها"
              description="کنترل سوئیچ اصلی با توکن معنایی."
            />
            <ToggleSwitch
              checked={switchDanger}
              onChange={setSwitchDanger}
              tone="danger"
              label="قفل ویرایش رکوردهای بسته"
            />
            <div className="pt-2">
              <OceanSegmentedTabs
                activeId={activeSegTab}
                onChange={setActiveSegTab}
                tabs={[
                  { id: 'controls', label: 'کنترل‌ها', count: 12 },
                  { id: 'surfaces', label: 'سطوح', count: 4 },
                  { id: 'overlays', label: 'پنجره‌ها', count: 2 },
                ]}
              />
            </div>
          </div>
        </div>
      </OceanPanel>

      {/* 8. Surface Geometry & Overlay Stacking Verification */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanWidget>
          <div className="space-y-3">
            <h3 className="text-[14px] font-bold text-[var(--tadbir-text-primary)]">
              ۸. مقایسه سطوح (OceanWidget 22px vs OceanPanel 20px)
            </h3>
            <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">
              این کارت بیرونی یک OceanWidget با شعاع ۲۲ پیکسل است و پنل درونی زیر با شعاع ۱۶ پیکسل قرار گرفته است.
            </p>
            <div className="rounded-[16px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface-subtle)] p-3.5 text-[12.5px] text-[var(--tadbir-text-secondary)] flex items-center gap-2">
              <Check className="w-4 h-4 text-[var(--tadbir-success-fg)] shrink-0" />
              <span>سطح تودرتوی استاندارد (Nested Surface · 16px)</span>
            </div>
          </div>
        </OceanWidget>

        <OceanPanel
          title="۹. آزمون لایه‌بندی پنجره (Modal / Drawer) و کلید Escape"
          subtitle="باز کردن CustomSelect و DatePicker درون Modal و Drawer و بررسی بسته شدن صرفاً منوی بازشو با Escape."
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <OceanButton
              variant="primary"
              size="md"
              onClick={() => setModalOpen(true)}
              data-testid="ref-open-modal-btn"
            >
              باز کردن Modal با Select و تاریخ
            </OceanButton>
            <OceanButton
              variant="secondary"
              size="md"
              onClick={() => setDrawerOpen(true)}
              data-testid="ref-open-drawer-btn"
            >
              باز کردن Drawer با Select
            </OceanButton>
          </div>
        </OceanPanel>
      </div>

      {/* 10. Canonical Ocean Motion System (TADBIR-UX-P05) */}
      <OceanPanel
        title="۱۰. سامانه حرکت و ریزتعامل‌های Ocean (Ocean Motion System)"
        subtitle="زمان‌بندی آرام و قابل پیش‌بینی بدون پرش فنری، پشتیبانی کامل از prefers-reduced-motion، راهنمای ابزار با تأخیر ۳۵۰ms و اعلان شیشه‌ای."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <AnimatedTabs
              activeId={motionTab}
              onChange={setMotionTab}
              ariaLabel="بخش‌های نمایش حرکت"
              tabs={[
                { id: 'timing', label: 'توکن‌های زمان‌بندی' },
                { id: 'surfaces', label: 'Tooltip و Toast شیشه‌ای' },
                { id: 'skeleton', label: 'اسکلت بارگذاری آرام' },
              ]}
            />
            <div className="flex items-center gap-2">
              <Tooltip content="راهنمای ابزار استاندارد با تأخیر ۳۵۰ms و گذار ۱۲۰ms">
                <Button variant="secondary" size="sm" data-testid="ref-tooltip-trigger">
                  راهنمای ابزار (Tooltip)
                </Button>
              </Tooltip>
              <Button
                variant="primary"
                size="sm"
                data-testid="ref-motion-toast-btn"
                onClick={() => setDemoToastVisible((v) => !v)}
              >
                {demoToastVisible ? 'بستن اعلان نمونه' : 'نمایش Toast شیشه‌ای'}
              </Button>
            </div>
          </div>

          <AnimatedTabPanel activeKey={motionTab}>
            {motionTab === 'timing' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {Object.entries(OCEAN_MOTION_DURATIONS_MS).map(([key, ms]) => (
                  <div
                    key={key}
                    className="rounded-[12px] border border-[var(--tadbir-border)] bg-[var(--tadbir-glass-subtle)] px-3 py-2"
                  >
                    <p dir="ltr" className="text-[11px] font-mono text-[var(--tadbir-text-muted)]">
                      {key}
                    </p>
                    <p className="text-[13px] font-bold text-[var(--tadbir-text-primary)] tabular-nums mt-0.5">
                      {toPersianDigits(ms)}ms
                    </p>
                  </div>
                ))}
              </div>
            )}

            {motionTab === 'surfaces' && (
              <div className="rounded-[14px] border border-[var(--tadbir-border)] bg-[var(--tadbir-glass-subtle)] p-4 text-[12.5px] text-[var(--tadbir-text-secondary)]">
                روی دکمه «راهنمای ابزار (Tooltip)» مکث یا فوکوس کنید (تأخیر ۳۵۰ میلی‌ثانیه، گذار ۱۲۰ میلی‌ثانیه) یا دکمه «نمایش Toast شیشه‌ای» را بزنید.
              </div>
            )}

            {motionTab === 'skeleton' && (
              <div className="space-y-2.5 p-4 rounded-[14px] border border-[var(--tadbir-border)] bg-[var(--tadbir-glass-subtle)]">
                <div className="h-3.5 w-1/3 rounded-md bg-[var(--tadbir-border)] animate-pulse" />
                <div className="h-3 w-2/3 rounded-md bg-[var(--tadbir-border-subtle)] animate-pulse" />
                <div className="h-3 w-1/2 rounded-md bg-[var(--tadbir-border-subtle)] animate-pulse" />
              </div>
            )}
          </AnimatedTabPanel>

          <AnimatePresence>
            {demoToastVisible && (
              <motion.div
                role="status"
                aria-live="polite"
                data-testid="ref-demo-toast"
                {...OCEAN_TOAST_MOTION}
                className="ocean-glass-overlay rounded-[14px] px-4 py-3 flex items-center justify-between gap-3 max-w-md"
              >
                <div className="flex items-center gap-2.5 text-[12.5px] font-medium text-[var(--tadbir-text-primary)]">
                  <Check className="w-4 h-4 text-[var(--tadbir-success-fg)] shrink-0" />
                  <span>اعلان شیشه‌ای استاندارد Ocean با انیمیشن ۱۸۰ms</span>
                </div>
                <Button variant="ghost" size="xs" onClick={() => setDemoToastVisible(false)}>
                  بستن
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </OceanPanel>

      {/* 11. P06 Information Presentation, Data Tables, Cards, Filters & View Management */}
      <OceanPanel
        title="۱۱. الگوهای ارائه اطلاعات، جداول، کارت‌ها و فهرست‌ها (TADBIR-UX-P06)"
        subtitle="نمایش تعاملی چگالی ردیف‌ها (۴۴ / ۵۶ / ۶۸ پیکسل)، قفل ستون‌های الزامی، وضعیت‌های بارگذاری/خطا/خالی، مرتب‌سازی nulls-last و تغییر نمای جدول/کارت/فهرست روی داده‌های مصنوعی."
      >
        <div className="space-y-4">
          {/* Interactive P06 Control Strip */}
          <div className="rounded-[14px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface-subtle)] p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <OceanSelect
                size="sm"
                fullWidth={false}
                aria-label="چگالی آزمایشی جدول P06"
                data-testid="ref-p06-density"
                value={p06Density}
                onValueChange={(val) => setP06Density(val as DensityMode)}
                options={[
                  { value: 'professional', label: 'چگالی حرفه‌ای / فشرده (۴۴px)' },
                  { value: 'balanced', label: 'چگالی متعادل (۵۶px)' },
                  { value: 'simple', label: 'چگالی ساده / باز (۶۸px)' },
                ]}
              />
              <OceanSelect
                size="sm"
                fullWidth={false}
                aria-label="شبیه‌ساز وضعیت جدول P06"
                data-testid="ref-p06-state-sim"
                value={p06SimState}
                onValueChange={(val) =>
                  setP06SimState(
                    val as
                      | 'ready'
                      | 'initial_loading'
                      | 'refreshing'
                      | 'empty_catalog'
                      | 'empty_filtered'
                      | 'error'
                      | 'unavailable'
                      | 'restricted'
                  )
                }
                options={[
                  { value: 'ready', label: 'وضعیت: آماده (۲۵ رکورد)' },
                  { value: 'initial_loading', label: 'وضعیت: بارگذاری اولیه (Skeleton)' },
                  { value: 'refreshing', label: 'وضعیت: در حال تازه‌سازی (Refreshing)' },
                  { value: 'empty_catalog', label: 'وضعیت: کاتالوگ خالی' },
                  { value: 'empty_filtered', label: 'وضعیت: فیلتر بدون نتیجه' },
                  { value: 'error', label: 'وضعیت: خطای بازیابی‌پذیر' },
                  { value: 'unavailable', label: 'وضعیت: موقتاً خارج از دسترس' },
                  { value: 'restricted', label: 'وضعیت: عدم دسترسی (۴۰۳)' },
                ]}
              />
            </div>

            <div className="flex items-center gap-3">
              <ToggleSwitch
                checked={p06CanManageBulk}
                onChange={setP06CanManageBulk}
                label="مجوز عملیات گروهی (Bulk)"
              />
            </div>
          </div>

          {p06BulkFeedback && (
            <div
              role="status"
              className="rounded-[12px] border border-[var(--tadbir-primary-border)] bg-[var(--tadbir-primary-subtle)] px-3.5 py-2 text-[12px] text-[var(--tadbir-primary-text)] flex items-center justify-between gap-2"
            >
              <span>{p06BulkFeedback}</span>
              <OceanButton variant="ghost" size="xs" onClick={() => setP06BulkFeedback(null)}>
                بستن
              </OceanButton>
            </div>
          )}

          <OceanKpiStrip
            items={[
              {
                id: 'p06-kpi-count',
                label: 'تعداد پرونده‌های فعال',
                value: p06FilteredRows.length,
                helper: `از مجموع ${toPersianDigits(DEMO_P06_ROWS.length)} رکورد مصنوعی`,
                tone: 'info',
              },
              {
                id: 'p06-kpi-amount',
                label: 'جمع کل ارزش نما',
                value: formatToman(p06TotalAmount),
                helper: 'محاسبه پویا با اعداد هم‌عرض',
                tone: 'success',
              },
              {
                id: 'p06-kpi-pending',
                label: 'در انتظار بررسی',
                value: p06FilteredRows.filter((r) => r.status === 'pending').length,
                tone: 'warning',
              },
              {
                id: 'p06-kpi-blocked',
                label: 'موارد متوقف',
                value: p06FilteredRows.filter((r) => r.status === 'blocked').length,
                tone: 'danger',
              },
            ]}
          />

          <OceanDataTable<DemoOrderRow>
            tableId="dev-p06-reference-table"
            rows={p06FilteredRows}
            totalUnfilteredCount={
              p06SimState === 'empty_catalog' ? 0 : DEMO_P06_ROWS.length
            }
            columns={p06Columns}
            mandatoryColumnIds={['code', 'title']}
            densityOverride={p06Density}
            defaultSort={{ key: 'amount', dir: 'desc' }}
            defaultPageSize={10}
            searchPlaceholder="جستجو با نرمال‌سازی فارسی/عربی (مثلاً ک/ك یا ی/ي) و کد..."
            progressiveFilters={
              <>
                <OceanSelect
                  size="sm"
                  fullWidth={false}
                  aria-label="فیلتر منطقه P06"
                  value={p06RegionFilter}
                  onValueChange={setP06RegionFilter}
                  options={[
                    { value: 'all', label: 'همه مناطق' },
                    ...DEMO_P06_REGIONS.map((r) => ({ value: r, label: r })),
                  ]}
                />
                <OceanSelect
                  size="sm"
                  fullWidth={false}
                  aria-label="فیلتر وضعیت P06"
                  value={p06StatusFilter}
                  onValueChange={setP06StatusFilter}
                  options={[
                    { value: 'all', label: 'همه وضعیت‌ها' },
                    { value: 'approved', label: 'تأییدشده' },
                    { value: 'pending', label: 'در انتظار بررسی' },
                    { value: 'blocked', label: 'متوقف' },
                  ]}
                />
              </>
            }
            activeFilterChips={p06FilterChips}
            onResetFilters={() => {
              setP06RegionFilter('all');
              setP06StatusFilter('all');
              if (p06SimState === 'empty_filtered') setP06SimState('ready');
            }}
            selectable
            selectedIds={p06SelectedIds}
            onSelectedIdsChange={setP06SelectedIds}
            bulkActions={p06BulkActions}
            partialAccessNotice={
              !p06CanManageBulk
                ? 'شما در حالت شبیه‌سازی فقط‌خواندنی هستید؛ برخی اقدامات گروهی غیرفعال شده‌اند.'
                : undefined
            }
            viewModes={['table', 'cards', 'list']}
            renderCard={(row, { selected, onToggleSelect }) => {
              const meta = DEMO_P06_STATUS_META[row.status];
              return (
                <OceanRecordCard
                  title={row.title}
                  subtitle={`${row.code} · ${row.account}`}
                  status={{ tone: meta.tone, label: meta.label }}
                  selected={selected}
                  onSelectChange={() => onToggleSelect()}
                  metadata={[
                    { label: 'منطقه', value: row.region },
                    {
                      label: 'مبلغ',
                      value: row.amountToman !== null ? formatToman(row.amountToman) : 'ثبت‌نشده',
                    },
                    { label: 'سررسید', value: row.dueJalali ? toPersianDigits(row.dueJalali) : '—' },
                  ]}
                  primaryAction={{
                    label: 'بازبینی',
                    onClick: () => setP06BulkFeedback(`بازبینی کارت ${row.code}`),
                  }}
                />
              );
            }}
            renderCompactItem={(row) => {
              const meta = DEMO_P06_STATUS_META[row.status];
              return {
                id: row.id,
                title: row.title,
                subtitle: `${row.code} · ${row.account}`,
                metaText: row.amountToman !== null ? formatToman(row.amountToman) : 'بدون مبلغ',
                status: { tone: meta.tone, label: meta.label },
                primaryAction: {
                  label: 'بازبینی',
                  variant: 'secondary',
                  onClick: () => setP06BulkFeedback(`بازبینی فهرست ${row.code}`),
                },
              };
            }}
            footerSummary={
              <span className="tabular-nums">جمع مبلغ فیلترشده: {formatToman(p06TotalAmount)}</span>
            }
            loading={p06SimState === 'initial_loading'}
            refreshing={p06SimState === 'refreshing'}
            error={p06SimState === 'error'}
            onRetry={() => setP06SimState('ready')}
            unavailable={p06SimState === 'unavailable'}
            restricted={p06SimState === 'restricted'}
            restrictedPermissionKey="demo.p06.read"
            csvFilename="dev-p06-demo.csv"
          />
        </div>
      </OceanPanel>

      {/* Modal Overlay Test */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="پنجره آزمایشی لایه‌بندی (Modal)"
        subtitle="انتخابگر زیر را باز کنید و کلید Escape را بزنید؛ فقط انتخابگر باید بسته شود و پنجره باز بماند."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              بستن
            </Button>
            <Button variant="primary" size="sm" onClick={() => setModalOpen(false)}>
              تأیید
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <OceanField label="انتخابگر داخل Modal" htmlFor="ref-modal-select">
            <CustomSelect
              id="ref-modal-select"
              value={modalSelect}
              onChange={setModalSelect}
              options={DEMO_SELECT_OPTIONS}
              searchable
              ariaLabel="انتخابگر داخل مودال"
              data-testid="ref-modal-select"
            />
          </OceanField>
          <OceanField label="تاریخ‌نگار داخل Modal" htmlFor="ref-modal-date">
            <CustomIsoDatePicker
              id="ref-modal-date"
              value={modalDate}
              onChange={setModalDate}
              ariaLabel="تاریخ داخل مودال"
            />
          </OceanField>
        </div>
      </Modal>

      {/* Drawer Overlay Test */}
      <OceanDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="کشوی آزمایشی لایه‌بندی (Drawer)"
        subtitle="بررسی z-index و ایزوله‌سازی Escape برای انتخابگر درون کشو."
      >
        <div className="space-y-4">
          <OceanField label="انتخابگر داخل Drawer" htmlFor="ref-drawer-select">
            <CustomSelect
              id="ref-drawer-select"
              value={drawerSelect}
              onChange={setDrawerSelect}
              options={DEMO_SELECT_OPTIONS}
              searchable
              ariaLabel="انتخابگر داخل کشو"
              data-testid="ref-drawer-select"
            />
          </OceanField>
          <div className="flex justify-end">
            <OceanButton variant="secondary" size="sm" onClick={() => setDrawerOpen(false)}>
              بستن کشو
            </OceanButton>
          </div>
        </div>
      </OceanDrawer>
    </PageSurface>
  );
}
