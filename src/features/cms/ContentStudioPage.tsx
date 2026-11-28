import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Copy,
  Edit3,
  Film,
  Globe,
  Hash,
  Image as ImageIcon,
  Instagram,
  Kanban,
  Link2,
  Package,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { Field, Input, Textarea } from '../../components/ui/Input';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Modal } from '../../components/ui/Modal';
import { ProgressiveImage } from '../../components/ui/ProgressiveImage';
import { MediaPickerModal } from '../media/MediaPickerModal';
import { formatPersianNumber, formatToman, toPersianDigits } from '../../domain/formatters';
import { computeProductStockSummary } from '../../domain/invoice';
import {
  CURRENT_JALALI_TODAY,
  getJalaliMonthDays,
  getJalaliMonthFirstWeekday,
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  parseJalaliDate,
} from '../../domain/jalali';
import { buildUtmTrackingUrl } from '../../domain/phase7Engines';
import { PRODUCT_IMAGES } from '../../data/mockData';
import type { ContentChannel, ContentStage, ContentStudioItem } from '../../domain/types';
import { useAdminStore } from '../../services/store';

type StudioTabId = 'pipeline' | 'calendar' | 'asset_kit';

const STAGE_ORDER: ContentStage[] = ['idea', 'drafting', 'review', 'scheduled', 'published'];

const STAGE_META: Record<ContentStage, { label: string; accent: string }> = {
  idea: { label: 'ایده و برنامه‌ریزی', accent: 'bg-[#F3F5FA] text-[#4B566B]' },
  drafting: { label: 'نگارش / عکاسی', accent: 'bg-[#EEF3FC] text-[#2D5B9E]' },
  review: { label: 'بررسی و تأیید', accent: 'bg-[#FDF6E9] text-[#A86B14]' },
  scheduled: { label: 'زمان‌بندی‌شده', accent: 'bg-[#EDF1F9] text-[#354B7C]' },
  published: { label: 'منتشرشده', accent: 'bg-[#ECF7F2] text-[#1D7A56]' },
};

const CHANNEL_META: Record<ContentChannel, { label: string; short: string }> = {
  instagram_post: { label: 'پست اینستاگرام', short: 'اینستاگرام · پست' },
  instagram_reel: { label: 'ریلز اینستاگرام', short: 'اینستاگرام · ریلز' },
  instagram_story: { label: 'استوری اینستاگرام', short: 'اینستاگرام · استوری' },
  telegram: { label: 'کانال تلگرام', short: 'تلگرام' },
  eitaa: { label: 'کانال ایتا', short: 'ایتا' },
  website_blog: { label: 'مقاله وب‌سایت', short: 'وب‌سایت' },
};

const HASHTAG_PRESETS = [
  {
    name: 'مونته‌سوری و آموزشی',
    tags: ['#مونته_سوری', '#اسباب_بازی_چوبی', '#وودزی_تویز', '#مهارت_حرکتی', '#بازی_خلاقانه'],
  },
  {
    name: 'همکاران و فروش عمده',
    tags: ['#فروش_عمده', '#تجهیز_مهدکودک', '#همکار_وودزی', '#اسباب_بازی_کارگاهی'],
  },
  {
    name: 'هدیه و کمپین فصلی',
    tags: ['#هدیه_کودک', '#چوب_طبیعی', '#رنگ_گیاهی', '#ارسال_سراسری'],
  },
];

export function ContentStudioPage() {
  const {
    contentItems,
    products,
    productBundles,
    stocks,
    saveContentItem,
    moveContentItemStage,
    deleteContentItem,
    pushToast,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<StudioTabId>('pipeline');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [selectedKitId, setSelectedKitId] = useState<string>(contentItems[0]?.id ?? '');

  // Calendar month state
  const [calYear, setCalYear] = useState(1404);
  const [calMonth, setCalMonth] = useState(8);

  // Content Editor Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<ContentStudioItem> & { hashtagsText?: string }>({});

  const filteredItems = useMemo(
    () =>
      channelFilter === 'all'
        ? contentItems
        : contentItems.filter((i) => i.channel === channelFilter),
    [contentItems, channelFilter]
  );

  const getLinkedCatalogInfo = (item: Pick<ContentStudioItem, 'linkedProductId' | 'linkedBundleId'>) => {
    if (item.linkedProductId) {
      const prod = products.find((p) => p.id === item.linkedProductId);
      if (!prod) return null;
      const stock = computeProductStockSummary(stocks, prod.id);
      return {
        kind: 'محصول' as const,
        name: prod.name,
        price: prod.pricing.promotionalPrice ?? prod.pricing.retailStandardPrice,
        availableQty: stock.availableQty,
        isLowOrOut: stock.availableQty <= prod.lowStockThreshold,
        isOut: stock.availableQty === 0,
      };
    }
    if (item.linkedBundleId) {
      const bnd = productBundles.find((b) => b.id === item.linkedBundleId);
      if (!bnd) return null;
      const minAvail =
        bnd.components.length === 0
          ? 0
          : Math.min(
              ...bnd.components.map((c) => {
                const s = computeProductStockSummary(stocks, c.productId);
                return Math.floor(s.availableQty / Math.max(1, c.quantity));
              })
            );
      return {
        kind: 'بسته' as const,
        name: bnd.name,
        price: bnd.bundlePrice,
        availableQty: minAvail,
        isLowOrOut: minAvail <= 3,
        isOut: minAvail === 0,
      };
    }
    return null;
  };

  const kpis = useMemo(() => {
    const published = contentItems.filter((c) => c.stage === 'published').length;
    const scheduled = contentItems.filter((c) => c.stage === 'scheduled').length;
    const totalClicks = contentItems.reduce((s, c) => s + c.clicksCount, 0);
    const totalOrders = contentItems.reduce((s, c) => s + c.attributedOrdersCount, 0);
    const totalRevenue = contentItems.reduce((s, c) => s + c.attributedRevenueToman, 0);
    return { published, scheduled, totalClicks, totalOrders, totalRevenue };
  }, [contentItems]);

  const openNewContent = (prefillDate?: string) => {
    setDraft({
      title: '',
      channel: 'instagram_post',
      stage: 'idea',
      scheduledDateJalali: prefillDate || CURRENT_JALALI_TODAY,
      ownerName: 'مریم شریفی',
      linkedProductId: products[0]?.id ?? null,
      linkedBundleId: null,
      mediaUrl: products[0]?.imageUrl ?? PRODUCT_IMAGES.rainbow,
      aspectRatio: '1:1',
      caption: '',
      hashtagsText: '#مونته_سوری #اسباب_بازی_چوبی #وودزی_تویز',
      utmSource: 'instagram',
      utmMedium: 'post',
      utmCampaign: 'aban_campaign_1404',
      targetSlug: '/products',
      clicksCount: 0,
      attributedOrdersCount: 0,
      attributedRevenueToman: 0,
    });
    setEditorOpen(true);
  };

  const openEditContent = (item: ContentStudioItem) => {
    setDraft({ ...item, hashtagsText: item.hashtags.join(' ') });
    setEditorOpen(true);
  };

  const handleSaveContent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title?.trim()) return;
    const hashtags = (draft.hashtagsText ?? '')
      .split(/[\s،,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));

    const saved = saveContentItem({
      id: draft.id,
      code: draft.code,
      title: draft.title.trim(),
      channel: draft.channel ?? 'instagram_post',
      stage: draft.stage ?? 'idea',
      scheduledDateJalali: draft.scheduledDateJalali || CURRENT_JALALI_TODAY,
      ownerName: draft.ownerName?.trim() || 'مریم شریفی',
      linkedProductId: draft.linkedProductId || null,
      linkedBundleId: draft.linkedBundleId || null,
      mediaUrl: draft.mediaUrl || PRODUCT_IMAGES.rainbow,
      aspectRatio: draft.aspectRatio ?? '1:1',
      caption: draft.caption ?? '',
      hashtags,
      utmSource: draft.utmSource?.trim() || 'instagram',
      utmMedium: draft.utmMedium?.trim() || 'social',
      utmCampaign: draft.utmCampaign?.trim() || 'woodsy_1404',
      targetSlug: draft.targetSlug?.trim() || '/',
      clicksCount: draft.clicksCount ?? 0,
      attributedOrdersCount: draft.attributedOrdersCount ?? 0,
      attributedRevenueToman: draft.attributedRevenueToman ?? 0,
      notes: draft.notes,
    });
    setSelectedKitId(saved.id);
    setEditorOpen(false);
  };

  const selectedKitItem = useMemo(
    () => contentItems.find((c) => c.id === selectedKitId) ?? contentItems[0] ?? null,
    [contentItems, selectedKitId]
  );

  const draftCatalogInfo = useMemo(
    () =>
      getLinkedCatalogInfo({
        linkedProductId: draft.linkedProductId,
        linkedBundleId: draft.linkedBundleId,
      }),
    [draft.linkedProductId, draft.linkedBundleId, products, productBundles, stocks]
  );

  // Calendar grid
  const calendarCells = useMemo(() => {
    const firstWd = getJalaliMonthFirstWeekday(calYear, calMonth);
    const totalDays = getJalaliMonthDays(calYear, calMonth);
    const cells: Array<{ day: number | null; items: ContentStudioItem[] }> = [];
    for (let i = 0; i < firstWd; i++) cells.push({ day: null, items: [] });
    for (let d = 1; d <= totalDays; d++) {
      const dayItems = filteredItems.filter((item) => {
        const parsed = parseJalaliDate(item.scheduledDateJalali);
        return parsed && parsed.year === calYear && parsed.month === calMonth && parsed.day === d;
      });
      cells.push({ day: d, items: dayItems });
    }
    return cells;
  }, [calYear, calMonth, filteredItems]);

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    pushToast({ tone: 'info', title: `${label} کپی شد` });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="استودیو و تقویم تولید محتوای چندکاناله"
        subtitle="برنامه‌ریزی هم‌زمان اینستاگرام، کانال‌های تلگرام/ایتا و مقالات سایت — متصل به موجودی زنده کاتالوگ محصولات، Asset Kit و لینک‌ساز UTM."
        meta={`${formatPersianNumber(contentItems.length)} محتوا در تقویم`}
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => openNewContent()}
          >
            برنامه‌ریزی محتوای جدید
          </Button>
        }
      />

      {/* Studio KPI Strip */}
      <section className="woodsy-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E8ECF4]">
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[#6F7A90]">محتوای منتشرشده و زمان‌بندی‌شده</p>
          <p className="text-[19px] font-bold text-[#171F2E] tabular-nums mt-1">
            {formatPersianNumber(kpis.published)} منتشرشده · {formatPersianNumber(kpis.scheduled)} در صف
          </p>
          <p className="text-[12px] text-[#6F7A90] mt-0.5">اینستاگرام، تلگرام، ایتا و سایت</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[#6F7A90]">کلیک‌های ثبت‌شده از لینک UTM</p>
          <p className="text-[19px] font-bold text-[#354B7C] tabular-nums mt-1">
            {formatPersianNumber(kpis.totalClicks)} کلیک
          </p>
          <p className="text-[12px] text-[#6F7A90] mt-0.5">ردیابی کمپین‌های محتوایی</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[#6F7A90]">سفارش‌های منتسب به محتوا</p>
          <p className="text-[19px] font-bold text-[#1D7A56] tabular-nums mt-1">
            {formatPersianNumber(kpis.totalOrders)} سفارش موفق
          </p>
          <p className="text-[12px] text-[#6F7A90] mt-0.5">تبدیل مستقیم از ریلز، کانال و وبلاگ</p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-[12px] text-[#6F7A90]">درآمد منتسب به تولید محتوا</p>
          <p className="text-[19px] font-bold text-[#171F2E] tabular-nums mt-1">
            {formatToman(kpis.totalRevenue)}
          </p>
          <p className="text-[12px] text-[#1D7A56] mt-0.5">اندازه‌گیری‌شده با کد کمپین UTM</p>
        </div>
      </section>

      {/* Tabs + Channel Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <AnimatedTabs<StudioTabId>
          layoutId="content-studio-tabs"
          activeId={activeTab}
          onChange={setActiveTab}
          tabs={[
            {
              id: 'pipeline',
              label: 'بورد گردش‌کار انتشار',
              count: filteredItems.length,
              icon: <Kanban className="w-4 h-4" />,
            },
            {
              id: 'calendar',
              label: 'تقویم محتوایی شمسی',
              icon: <Calendar className="w-4 h-4" />,
            },
            {
              id: 'asset_kit',
              label: 'بسته محتوایی (Asset Kit) و UTM',
              icon: <Sparkles className="w-4 h-4" />,
            },
          ]}
        />

        <div className="w-52">
          <CustomSelect
            size="sm"
            value={channelFilter}
            onChange={setChannelFilter}
            ariaLabel="فیلتر کانال انتشار"
            options={[
              { value: 'all', label: 'همه کانال‌های انتشار' },
              { value: 'instagram_post', label: 'پست اینستاگرام' },
              { value: 'instagram_reel', label: 'ریلز اینستاگرام' },
              { value: 'instagram_story', label: 'استوری اینستاگرام' },
              { value: 'telegram', label: 'کانال تلگرام' },
              { value: 'eitaa', label: 'کانال ایتا' },
              { value: 'website_blog', label: 'مقاله وب‌سایت' },
            ]}
          />
        </div>
      </div>

      <AnimatedTabPanel activeKey={activeTab}>
        {/* VIEW 1: WORKFLOW PIPELINE */}
        {activeTab === 'pipeline' && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
            {STAGE_ORDER.map((stage) => {
              const stageItems = filteredItems.filter((i) => i.stage === stage);
              const meta = STAGE_META[stage];
              const nextStage = STAGE_ORDER[STAGE_ORDER.indexOf(stage) + 1];
              return (
                <section key={stage} className="woodsy-card p-3.5 space-y-3">
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#EDF0F6]">
                    <span className={`px-2.5 py-1 rounded-xl text-[12px] font-semibold ${meta.accent}`}>
                      {meta.label}
                    </span>
                    <span className="text-[12px] text-[#6F7A90] tabular-nums">
                      {formatPersianNumber(stageItems.length)}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {stageItems.length === 0 ? (
                      <p className="text-[12px] text-[#8A94A8] text-center py-6">موردی در این مرحله نیست</p>
                    ) : (
                      stageItems.map((item) => {
                        const linked = getLinkedCatalogInfo(item);
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-[#E5EAF3] bg-[#FAFBFD] p-3 space-y-2.5 hover:border-[#C2CCE0] transition-colors"
                          >
                            <div className="flex items-center gap-2.5">
                              <ProgressiveImage
                                src={item.mediaUrl}
                                alt={item.title}
                                containerClassName="w-12 h-12 rounded-xl border border-[#E3E7F0] shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-medium text-[#354B7C] flex items-center gap-1">
                                  {item.channel.startsWith('instagram') ? (
                                    <Instagram className="w-3 h-3" />
                                  ) : item.channel === 'website_blog' ? (
                                    <Globe className="w-3 h-3" />
                                  ) : (
                                    <Send className="w-3 h-3" />
                                  )}
                                  <span className="truncate">{CHANNEL_META[item.channel].short}</span>
                                </p>
                                <p className="text-[12.5px] font-semibold text-[#171F2E] line-clamp-2 leading-snug mt-0.5">
                                  {item.title}
                                </p>
                              </div>
                            </div>

                            {linked && (
                              <div
                                className={`rounded-lg px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-1 ${
                                  linked.isOut
                                    ? 'bg-[#FDF1F2] text-[#C23B4B] border border-[#F1CDD2]'
                                    : linked.isLowOrOut
                                      ? 'bg-[#FDF6E9] text-[#A86B14] border border-[#EFE0BE]'
                                      : 'bg-white text-[#4B566B] border border-[#E8ECF4]'
                                }`}
                              >
                                <span className="truncate flex items-center gap-1">
                                  {linked.isLowOrOut ? (
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                  ) : (
                                    <Package className="w-3 h-3 shrink-0 text-[#354B7C]" />
                                  )}
                                  {linked.name}
                                </span>
                                <span className="tabular-nums shrink-0 font-semibold">
                                  {linked.isOut
                                    ? 'ناموجود!'
                                    : `${formatPersianNumber(linked.availableQty)} عدد`}
                                </span>
                              </div>
                            )}

                            <div className="flex items-center justify-between text-[11px] text-[#6F7A90]">
                              <span className="tabular-nums">{item.scheduledDateJalali}</span>
                              <span>{item.ownerName}</span>
                            </div>

                            <div className="flex items-center justify-between gap-1 pt-2 border-t border-[#EDF0F6]">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditContent(item)}
                                  className="p-1.5 rounded-lg text-[#5B657A] hover:bg-white cursor-pointer"
                                  title="ویرایش محتوا"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteContentItem(item.id)}
                                  className="p-1.5 rounded-lg text-[#C23B4B] hover:bg-[#FDF1F2] cursor-pointer"
                                  title="حذف"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              {nextStage && (
                                <button
                                  type="button"
                                  onClick={() => moveContentItemStage(item.id, nextStage)}
                                  className="text-[11.5px] font-medium text-[#354B7C] hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <span>مرحله بعد</span>
                                  <ArrowLeft className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* VIEW 2: JALALI MULTI-CHANNEL CONTENT CALENDAR */}
        {activeTab === 'calendar' && (
          <section className="woodsy-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EDF0F6]">
              <div>
                <h2 className="text-[15px] font-semibold text-[#171F2E]">
                  تقویم محتوایی {JALALI_MONTHS[calMonth - 1]} {toPersianDigits(String(calYear))}
                </h2>
                <p className="text-[12px] text-[#6F7A90] mt-0.5">
                  روی هر روز خالی کلیک کنید تا محتوای جدید زمان‌بندی شود یا روی آیتم‌ها برای ویرایش کلیک نمایید.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (calMonth === 1) {
                      setCalMonth(12);
                      setCalYear((y) => y - 1);
                    } else setCalMonth((m) => m - 1);
                  }}
                >
                  ماه قبل
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    if (calMonth === 12) {
                      setCalMonth(1);
                      setCalYear((y) => y + 1);
                    } else setCalMonth((m) => m + 1);
                  }}
                >
                  ماه بعد
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center text-[12px] font-semibold text-[#5B657A]">
              {JALALI_WEEKDAYS_SHORT.map((wd) => (
                <div key={wd} className="py-1.5 bg-[#F7F9FC] rounded-lg">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {calendarCells.map((cell, idx) => {
                if (cell.day === null) {
                  return <div key={`blank-${idx}`} className="min-h-[96px] rounded-xl bg-[#FAFBFD]/50" />;
                }
                const jalaliStr = `${toPersianDigits(String(calYear))}/${toPersianDigits(
                  String(calMonth).padStart(2, '0')
                )}/${toPersianDigits(String(cell.day).padStart(2, '0'))}`;
                const isToday = jalaliStr === CURRENT_JALALI_TODAY;
                return (
                  <div
                    key={cell.day}
                    className={`min-h-[104px] rounded-xl border p-2 flex flex-col gap-1.5 transition-colors ${
                      isToday
                        ? 'border-[#354B7C] bg-[#F4F7FD]'
                        : 'border-[#E6EAF2] bg-white hover:border-[#C5D0E6]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[12px] font-bold tabular-nums ${
                          isToday ? 'text-[#354B7C]' : 'text-[#4B566B]'
                        }`}
                      >
                        {toPersianDigits(String(cell.day))}
                      </span>
                      <button
                        type="button"
                        onClick={() => openNewContent(jalaliStr)}
                        aria-label={`افزودن محتوا در روز ${cell.day}`}
                        className="w-5 h-5 rounded-md text-[#8A94A8] hover:text-[#354B7C] hover:bg-[#EDF1F9] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="space-y-1">
                      {cell.items.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => openEditContent(it)}
                          className={`w-full text-right px-2 py-1 rounded-lg text-[11px] font-medium truncate cursor-pointer ${
                            STAGE_META[it.stage].accent
                          }`}
                          title={`${CHANNEL_META[it.channel].label}: ${it.title}`}
                        >
                          {it.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* VIEW 3: ASSET KIT & UTM GENERATOR */}
        {activeTab === 'asset_kit' && selectedKitItem && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Selector list */}
            <aside className="lg:col-span-4 woodsy-card overflow-hidden">
              <div className="px-4 py-3.5 border-b border-[#EDF0F6] bg-[#FAFBFD]">
                <h3 className="text-[14px] font-semibold text-[#171F2E]">انتخاب بسته محتوایی</h3>
              </div>
              <div className="divide-y divide-[#EDF0F6]">
                {contentItems.map((it) => {
                  const active = it.id === selectedKitItem.id;
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => setSelectedKitId(it.id)}
                      className={`w-full text-right p-3.5 flex items-center gap-3 transition-colors cursor-pointer ${
                        active ? 'bg-[#EDF1F9]' : 'hover:bg-[#F8FAFD]'
                      }`}
                    >
                      <ProgressiveImage
                        src={it.mediaUrl}
                        alt={it.title}
                        containerClassName="w-11 h-11 rounded-xl border border-[#DCE2EE] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-[#171F2E] truncate">{it.title}</p>
                        <p className="text-[11.5px] text-[#6F7A90]">
                          {CHANNEL_META[it.channel].short} · ابعاد {it.aspectRatio}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Live Asset Kit Studio */}
            <section className="lg:col-span-8 woodsy-card p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EDF0F6]">
                <div>
                  <h2 className="text-[15.5px] font-bold text-[#171F2E]">{selectedKitItem.title}</h2>
                  <p className="text-[12px] text-[#6F7A90] mt-0.5">
                    {CHANNEL_META[selectedKitItem.channel].label} · زمان‌بندی {selectedKitItem.scheduledDateJalali}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Edit3 className="w-3.5 h-3.5" />}
                  onClick={() => openEditContent(selectedKitItem)}
                >
                  ویرایش بسته
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                {/* Aspect Ratio Frame Preview */}
                <div className="md:col-span-5 space-y-2.5">
                  <p className="text-[12px] font-semibold text-[#5B657A] flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-[#354B7C]" />
                    <span>پیش‌نمایش کادربندی استاندارد ({selectedKitItem.aspectRatio})</span>
                  </p>
                  <div className="rounded-2xl bg-[#F2F5FA] border border-[#DCE2EE] p-4 flex items-center justify-center">
                    <div
                      className={`overflow-hidden rounded-xl border border-[#CBD4E6] bg-white shadow-xs ${
                        selectedKitItem.aspectRatio === '9:16'
                          ? 'w-40 aspect-[9/16]'
                          : selectedKitItem.aspectRatio === '16:9'
                            ? 'w-full aspect-video'
                            : 'w-56 aspect-square'
                      }`}
                    >
                      <ProgressiveImage
                        src={selectedKitItem.mediaUrl}
                        alt={selectedKitItem.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>

                {/* Caption, Hashtags & Live UTM Link */}
                <div className="md:col-span-7 space-y-4">
                  {/* Live Linked Catalog Check */}
                  {(() => {
                    const linked = getLinkedCatalogInfo(selectedKitItem);
                    if (!linked) return null;
                    return (
                      <div
                        className={`p-3.5 rounded-xl border text-[12.5px] flex items-center justify-between gap-2 ${
                          linked.isOut
                            ? 'bg-[#FDF1F2] border-[#F1CDD2] text-[#C23B4B]'
                            : 'bg-[#F5F8FE] border-[#D4DFEE] text-[#283A63]'
                        }`}
                      >
                        <div>
                          <p className="font-semibold">
                            {linked.kind} متصل: {linked.name}
                          </p>
                          <p className="text-[11.5px] opacity-85 mt-0.5 tabular-nums">
                            قیمت روز: {formatToman(linked.price)} · موجودی قابل فروش:{' '}
                            {formatPersianNumber(linked.availableQty)} عدد
                          </p>
                        </div>
                        {linked.isOut ? (
                          <span className="text-[11.5px] font-bold">هشدار ناموجودی!</span>
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-[#1D7A56] shrink-0" />
                        )}
                      </div>
                    );
                  })()}

                  {/* Caption & Hashtag Bank */}
                  <div className="p-4 rounded-2xl bg-[#FAFBFD] border border-[#E5EAF3] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold text-[#171F2E]">
                        متن کپشن و بانک هشتگ آماده انتشار
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Copy className="w-3.5 h-3.5" />}
                        onClick={() =>
                          copyText(
                            `${selectedKitItem.caption}\n\n${selectedKitItem.hashtags.join(' ')}`,
                            'کپشن و هشتگ‌ها'
                          )
                        }
                      >
                        کپی کامل
                      </Button>
                    </div>
                    <p className="text-[13px] text-[#3A4458] leading-relaxed whitespace-pre-line">
                      {selectedKitItem.caption}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {selectedKitItem.hashtags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[11.5px] text-[#354B7C] bg-[#EDF1F9] px-2 py-0.5 rounded-lg"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* UTM Link Generator */}
                  <div className="p-4 rounded-2xl bg-[#FAFBFD] border border-[#E5EAF3] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold text-[#171F2E] flex items-center gap-1.5">
                        <Link2 className="w-4 h-4 text-[#354B7C]" />
                        <span>لینک ردیابی فروش (UTM Tracking)</span>
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Copy className="w-3.5 h-3.5" />}
                        onClick={() =>
                          copyText(
                            buildUtmTrackingUrl({
                              targetSlug: selectedKitItem.targetSlug,
                              utmSource: selectedKitItem.utmSource,
                              utmMedium: selectedKitItem.utmMedium,
                              utmCampaign: selectedKitItem.utmCampaign,
                            }),
                            'لینک UTM کمپین'
                          )
                        }
                      >
                        کپی لینک
                      </Button>
                    </div>
                    <p
                      dir="ltr"
                      className="text-[11.5px] font-mono text-[#354B7C] bg-white border border-[#DCE2EE] rounded-xl p-2.5 break-all"
                    >
                      {buildUtmTrackingUrl({
                        targetSlug: selectedKitItem.targetSlug,
                        utmSource: selectedKitItem.utmSource,
                        utmMedium: selectedKitItem.utmMedium,
                        utmCampaign: selectedKitItem.utmCampaign,
                      })}
                    </p>
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="rounded-xl bg-white border border-[#E8ECF4] p-2">
                        <p className="text-[11px] text-[#6F7A90]">کلیک</p>
                        <p className="text-[14px] font-bold text-[#171F2E] tabular-nums">
                          {formatPersianNumber(selectedKitItem.clicksCount)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white border border-[#E8ECF4] p-2">
                        <p className="text-[11px] text-[#6F7A90]">سفارش ثبت‌شده</p>
                        <p className="text-[14px] font-bold text-[#1D7A56] tabular-nums">
                          {formatPersianNumber(selectedKitItem.attributedOrdersCount)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white border border-[#E8ECF4] p-2">
                        <p className="text-[11px] text-[#6F7A90]">فروش منتسب</p>
                        <p className="text-[13px] font-bold text-[#354B7C] tabular-nums">
                          {formatToman(selectedKitItem.attributedRevenueToman, { withUnit: false })}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </AnimatedTabPanel>

      {/* CREATE / EDIT CONTENT MODAL */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={draft.id ? 'ویرایش محتوای چندکاناله' : 'برنامه‌ریزی محتوای جدید'}
        subtitle="کانال انتشار، محصول یا بسته متصل، کادربندی تصویر، کپشن و پارامترهای UTM را تنظیم کنید."
        size="xl"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setEditorOpen(false)}>
              انصراف
            </Button>
            <Button variant="primary" size="sm" type="submit" form="content-studio-form">
              ذخیره در تقویم محتوا
            </Button>
          </>
        }
      >
        <form id="content-studio-form" onSubmit={handleSaveContent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="عنوان محتوا / کمپین" required>
              <Input
                value={draft.title ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="مثلاً: ریلز معرفی برج تعادل چوبی"
              />
            </Field>
            <Field label="کانال و فرمت انتشار">
              <CustomSelect
                value={draft.channel ?? 'instagram_post'}
                onChange={(v) => {
                  const ch = v as ContentChannel;
                  setDraft((d) => ({
                    ...d,
                    channel: ch,
                    aspectRatio:
                      ch === 'instagram_reel' || ch === 'instagram_story'
                        ? '9:16'
                        : ch === 'website_blog'
                          ? '16:9'
                          : '1:1',
                    utmSource: ch.startsWith('instagram')
                      ? 'instagram'
                      : ch === 'website_blog'
                        ? 'website'
                        : ch,
                  }));
                }}
                options={[
                  { value: 'instagram_post', label: 'پست اینستاگرام (مربعی ۱:۱)' },
                  { value: 'instagram_reel', label: 'ریلز اینستاگرام (عمودی ۹:۱۶)' },
                  { value: 'instagram_story', label: 'استوری اینستاگرام (عمودی ۹:۱۶)' },
                  { value: 'telegram', label: 'پست کانال تلگرام' },
                  { value: 'eitaa', label: 'پست کانال ایتا' },
                  { value: 'website_blog', label: 'مقاله مجله وب‌سایت (۱۶:۹)' },
                ]}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="مرحله گردش‌کار">
              <CustomSelect
                value={draft.stage ?? 'idea'}
                onChange={(v) => setDraft((d) => ({ ...d, stage: v as ContentStage }))}
                options={STAGE_ORDER.map((s) => ({ value: s, label: STAGE_META[s].label }))}
              />
            </Field>
            <Field label="تاریخ انتشار (شمسی)">
              <JalaliDatePicker
                value={draft.scheduledDateJalali ?? CURRENT_JALALI_TODAY}
                onChange={(v) => setDraft((d) => ({ ...d, scheduledDateJalali: v }))}
              />
            </Field>
            <Field label="مسئول تولید محتوا">
              <Input
                value={draft.ownerName ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, ownerName: e.target.value }))}
              />
            </Field>
          </div>

          {/* Direct Product / Bundle Connection with Live Stock Alert */}
          <div className="p-4 rounded-2xl bg-[#F7F9FC] border border-[#E5EAF3] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="اتصال مستقیم به محصول کاتالوگ">
                <CustomSelect
                  value={draft.linkedProductId ?? ''}
                  onChange={(v) =>
                    setDraft((d) => ({
                      ...d,
                      linkedProductId: v || null,
                      linkedBundleId: v ? null : d.linkedBundleId,
                    }))
                  }
                  options={[
                    { value: '', label: '— بدون اتصال محصول —' },
                    ...products.map((p) => ({
                      value: p.id,
                      label: `${p.name} (${p.sku})`,
                    })),
                  ]}
                />
              </Field>
              <Field label="یا اتصال به بسته محصول (Bundle)">
                <CustomSelect
                  value={draft.linkedBundleId ?? ''}
                  onChange={(v) =>
                    setDraft((d) => ({
                      ...d,
                      linkedBundleId: v || null,
                      linkedProductId: v ? null : d.linkedProductId,
                    }))
                  }
                  options={[
                    { value: '', label: '— بدون اتصال بسته —' },
                    ...productBundles.map((b) => ({
                      value: b.id,
                      label: b.name,
                    })),
                  ]}
                />
              </Field>
            </div>

            {draftCatalogInfo && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-[12px] flex items-center justify-between gap-2 ${
                  draftCatalogInfo.isOut
                    ? 'bg-[#FDF1F2] border border-[#F1CDD2] text-[#C23B4B]'
                    : draftCatalogInfo.isLowOrOut
                      ? 'bg-[#FDF6E9] border border-[#EFE0BE] text-[#A86B14]'
                      : 'bg-white border border-[#DCE2EE] text-[#283A63]'
                }`}
              >
                <span className="font-medium">
                  {draftCatalogInfo.isOut
                    ? `هشدار جدی: «${draftCatalogInfo.name}» در انبار ناموجود است! قبل از انتشار تبلیغ، موجودی را شارژ کنید.`
                    : `قیمت روز: ${formatToman(draftCatalogInfo.price)} · موجودی قابل فروش زنده: ${formatPersianNumber(
                        draftCatalogInfo.availableQty
                      )} عدد`}
                </span>
              </div>
            )}
          </div>

          {/* Media + Aspect Ratio */}
          <div className="flex flex-wrap items-center gap-4 p-3.5 rounded-2xl bg-[#FAFBFD] border border-[#E5EAF3]">
            <ProgressiveImage
              src={draft.mediaUrl}
              alt="تصویر محتوا"
              containerClassName="w-20 h-20 rounded-xl border border-[#DCE2EE] shrink-0"
            />
            <div className="flex-1 min-w-[200px] space-y-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<ImageIcon className="w-3.5 h-3.5" />}
                  onClick={() => setMediaPickerOpen(true)}
                >
                  انتخاب تصویر از کتابخانه
                </Button>
                <div className="w-40">
                  <CustomSelect
                    size="sm"
                    value={draft.aspectRatio ?? '1:1'}
                    onChange={(v) =>
                      setDraft((d) => ({ ...d, aspectRatio: v as ContentStudioItem['aspectRatio'] }))
                    }
                    options={[
                      { value: '1:1', label: 'مربعی (۱:۱)' },
                      { value: '9:16', label: 'عمودی ریلز/استوری (۹:۱۶)' },
                      { value: '16:9', label: 'افقی بنر/سایت (۱۶:۹)' },
                    ]}
                  />
                </div>
              </div>
            </div>
          </div>

          <Field label="کپشن و متن اصلی محتوا">
            <Textarea
              rows={3}
              value={draft.caption ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, caption: e.target.value }))}
              placeholder="متن جذاب برای اینستاگرام، کانال یا خلاصه مقاله..."
            />
          </Field>

          <div className="space-y-2">
            <Field label="هشتگ‌ها (با فاصله جدا کنید)">
              <Input
                value={draft.hashtagsText ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, hashtagsText: e.target.value }))}
              />
            </Field>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11.5px] text-[#6F7A90] flex items-center gap-1">
                <Hash className="w-3 h-3" /> درج گروه هشتگ آماده:
              </span>
              {HASHTAG_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      hashtagsText: `${d.hashtagsText ? `${d.hashtagsText} ` : ''}${preset.tags.join(' ')}`,
                    }))
                  }
                  className="text-[11.5px] px-2.5 py-1 rounded-lg bg-[#EDF1F9] text-[#354B7C] hover:bg-[#DFE8F8] cursor-pointer"
                >
                  + {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* UTM Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-[#EDF0F6]">
            <Field label="مسیر مقصد سایت">
              <Input
                dir="ltr"
                className="text-left font-mono text-[12px]"
                value={draft.targetSlug ?? '/products'}
                onChange={(e) => setDraft((d) => ({ ...d, targetSlug: e.target.value }))}
              />
            </Field>
            <Field label="utm_source">
              <Input
                dir="ltr"
                className="text-left font-mono text-[12px]"
                value={draft.utmSource ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, utmSource: e.target.value }))}
              />
            </Field>
            <Field label="utm_medium">
              <Input
                dir="ltr"
                className="text-left font-mono text-[12px]"
                value={draft.utmMedium ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, utmMedium: e.target.value }))}
              />
            </Field>
            <Field label="utm_campaign">
              <Input
                dir="ltr"
                className="text-left font-mono text-[12px]"
                value={draft.utmCampaign ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, utmCampaign: e.target.value }))}
              />
            </Field>
          </div>
        </form>
      </Modal>

      <MediaPickerModal
        open={mediaPickerOpen}
        onClose={() => setMediaPickerOpen(false)}
        title="انتخاب تصویر محتوا از کتابخانه رسانه"
        onSelect={(asset) => {
          setDraft((d) => ({ ...d, mediaUrl: asset.url }));
          setMediaPickerOpen(false);
        }}
      />
    </div>
  );
}
