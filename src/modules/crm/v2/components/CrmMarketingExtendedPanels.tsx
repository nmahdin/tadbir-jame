import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  GitBranch,
  Globe,
  Megaphone,
  Play,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { computeJourneyFunnelMetrics, filterBulkDispatchRecipients } from '../extendedEngine';
import type { CRMBulkDispatchChannel, CRMCustomerJourneyStep } from '../types';
import type { UseCrmV2Return } from '../useCrmV2';

/* ==================== 1. Landing Pages Builder & Live Capture Preview ==================== */

export const CrmLandingPagesPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [headline, setHeadline] = useState('');
  const [subheadline, setSubheadline] = useState('');
  const [ctaLabel, setCtaLabel] = useState('درخواست مشاوره و دمو');
  const [campaignId, setCampaignId] = useState(crm.wsCampaigns[0]?.id ?? '');

  // Live preview visitor submission state
  const [previewLpId, setPreviewLpId] = useState(ext.landingPages[0]?.id ?? '');
  const [visName, setVisName] = useState('');
  const [visEmail, setVisEmail] = useState('');
  const [visPhone, setVisPhone] = useState('');
  const [visCompany, setVisCompany] = useState('');
  const [visNote, setVisNote] = useState('');

  const activePreviewLp = useMemo(
    () => ext.landingPages.find((l) => l.id === previewLpId) ?? ext.landingPages[0] ?? null,
    [ext.landingPages, previewLpId]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <OceanPanel className="xl:col-span-6 p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <Globe className="w-4 h-4 text-[#2563EB]" />
          <span>ساخت و مدیریت صفحات فرود (Landing Pages)</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <OceanField label="عنوان صفحه فرود" required>
            <OceanInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً لندینگ کمپین زمستانی" />
          </OceanField>
          <OceanField label="نشانی (Slug)" required>
            <OceanInput value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="winter-campaign" dir="ltr" />
          </OceanField>
          <OceanField label="تیتر اصلی صفحه (Headline)" required>
            <OceanInput value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="تیتر جذاب ارزش پیشنهادی..." />
          </OceanField>
          <OceanField label="متن دکمه اقدام (CTA)">
            <OceanInput value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} />
          </OceanField>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <OceanField label="توضیح زیرتیتر">
            <OceanInput value={subheadline} onChange={(e) => setSubheadline(e.target.value)} placeholder="توضیح کوتاه برای متقاعدسازی..." />
          </OceanField>
          <OceanField label="کمپین انتساب سرنخ">
            <OceanSelect
              value={campaignId}
              onValueChange={setCampaignId}
              options={[
                { value: '', label: 'بدون کمپین' },
                ...crm.wsCampaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </OceanField>
        </div>
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!title.trim() || !headline.trim()}
          onClick={() => {
            const r = ext.createLandingPage({
              title,
              slug,
              headline,
              subheadline,
              ctaLabel,
              linkedCampaignId: campaignId || null,
            });
            if (r.ok && r.id) {
              setPreviewLpId(r.id);
              setTitle('');
              setSlug('');
              setHeadline('');
              setSubheadline('');
            }
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>انتشار لندینگ جدید</span>
        </OceanButton>

        <div className="space-y-2 pt-2 border-t border-[var(--ocean-border-subtle)]">
          {ext.landingPages.map((lp) => {
            const cr = lp.viewsCount > 0 ? Math.round((lp.conversionsCount / lp.viewsCount) * 100) : 0;
            return (
              <div
                key={lp.id}
                className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-[var(--ocean-ink)]">{lp.title}</p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)] font-mono" dir="ltr">
                    /lp/{lp.slug}
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-secondary)] tabular-nums">
                    بازدید: {toPersianDigits(lp.viewsCount)} · تبدیل سرنخ: {toPersianDigits(lp.conversionsCount)} ({toPersianDigits(cr)}٪)
                  </p>
                </div>
                <OceanButton
                  size="sm"
                  variant={activePreviewLp?.id === lp.id ? 'primary' : 'secondary'}
                  onClick={() => setPreviewLpId(lp.id)}
                >
                  پیش‌نمایش و تست جذب
                </OceanButton>
              </div>
            );
          })}
        </div>
      </OceanPanel>

      {/* Live Visitor Capture Simulator */}
      <OceanPanel className="xl:col-span-6 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">پیش‌نمایش زنده لندینگ و جذب مستقیم سرنخ</h3>
          {activePreviewLp && <OceanStatusBadge tone="success" label="منتشرشده" />}
        </div>
        {activePreviewLp ? (
          <div className="rounded-2xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-[11px] font-mono text-[#2563EB]" dir="ltr">/lp/{activePreviewLp.slug}</p>
              <h4 className="text-[16px] font-bold text-[var(--ocean-ink)]">{activePreviewLp.headline}</h4>
              <p className="text-[12px] text-[var(--ocean-ink-secondary)]">{activePreviewLp.subheadline}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              <OceanInput value={visName} onChange={(e) => setVisName(e.target.value)} placeholder="نام و نام خانوادگی *" />
              <OceanInput value={visCompany} onChange={(e) => setVisCompany(e.target.value)} placeholder="نام شرکت" />
              <OceanInput value={visEmail} onChange={(e) => setVisEmail(e.target.value)} placeholder="ایمیل کاری" dir="ltr" />
              <OceanInput value={visPhone} onChange={(e) => setVisPhone(e.target.value)} placeholder="شماره موبایل" dir="ltr" />
            </div>
            <OceanInput value={visNote} onChange={(e) => setVisNote(e.target.value)} placeholder="نیاز یا پیام بازدیدکننده..." />
            <OceanButton
              size="sm"
              variant="primary"
              disabled={!visName.trim()}
              onClick={() => {
                const r = ext.submitLandingPageLead({
                  landingPageId: activePreviewLp.id,
                  fullName: visName,
                  email: visEmail,
                  phone: visPhone,
                  companyName: visCompany,
                  notes: visNote,
                });
                if (r.ok) {
                  setVisName('');
                  setVisEmail('');
                  setVisPhone('');
                  setVisCompany('');
                  setVisNote('');
                }
              }}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{activePreviewLp.ctaLabel}</span>
            </OceanButton>
          </div>
        ) : (
          <p className="text-[12px] text-[var(--ocean-ink-muted)]">لندینگی برای پیش‌نمایش انتخاب نشده است.</p>
        )}
      </OceanPanel>
    </div>
  );
};

/* ==================== 2. Bulk Campaign Dispatch Panel ==================== */

export const CrmBulkDispatchPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const [title, setTitle] = useState('');
  const [segmentId, setSegmentId] = useState(crm.wsSegments[0]?.id ?? '');
  const [campaignId, setCampaignId] = useState(crm.wsCampaigns[0]?.id ?? '');
  const [channel, setChannel] = useState<CRMBulkDispatchChannel>('email');
  const [templateId, setTemplateId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const previewCounts = useMemo(() => {
    const seg = crm.wsSegments.find((s) => s.id === segmentId);
    if (!seg) return { total: 0, eligible: 0, skipped: 0 };
    const matched = crm.evaluateSegment(seg);
    const res = filterBulkDispatchRecipients({
      contacts: matched,
      profiles: v2.contactProfiles,
      channel,
    });
    return {
      total: matched.length,
      eligible: res.eligible.length,
      skipped: res.skippedOptOut.length,
    };
  }, [crm, segmentId, v2.contactProfiles, channel]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <OceanPanel className="xl:col-span-6 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <Megaphone className="w-4 h-4 text-[#2563EB]" />
            <span>ارسال گروهی کمپین به سگمنت مخاطبان</span>
          </h3>
          <OceanStatusBadge tone="warning" label="شبیه‌سازی صف پیام (بدون درگاه SMTP/پیامک)" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <OceanField label="عنوان ارسال گروهی" required>
            <OceanInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً اطلاع‌رسانی وبینار پاییز" />
          </OceanField>
          <OceanField label="سگمنت هدف">
            <OceanSelect
              value={segmentId}
              onValueChange={setSegmentId}
              options={crm.wsSegments.map((s) => ({ value: s.id, label: s.name }))}
            />
          </OceanField>
          <OceanField label="کانال ارسال">
            <OceanSelect
              value={channel}
              onValueChange={(v) => setChannel(v as CRMBulkDispatchChannel)}
              options={[
                { value: 'email', label: 'ایمیل گروهی (رعایت DoNotEmail)' },
                { value: 'sms', label: 'پیامک گروهی (رعایت DoNotCall)' },
                { value: 'in_app_message', label: 'پیام درون‌برنامه‌ای' },
              ]}
            />
          </OceanField>
          <OceanField label="بارگذاری از قالب پیام (اختیاری)">
            <OceanSelect
              value={templateId}
              onValueChange={(id) => {
                setTemplateId(id);
                const tpl = ext.messageTemplates.find((t) => t.id === id);
                if (tpl) {
                  setSubject(tpl.subject);
                  setBody(tpl.body);
                }
              }}
              options={[
                { value: '', label: 'انتخاب قالب...' },
                ...ext.messageTemplates.map((t) => ({ value: t.id, label: t.name })),
              ]}
            />
          </OceanField>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <OceanField label="کمپین مرتبط">
            <OceanSelect
              value={campaignId}
              onValueChange={setCampaignId}
              options={[
                { value: '', label: 'بدون کمپین' },
                ...crm.wsCampaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </OceanField>
          <OceanField label="موضوع پیام">
            <OceanInput value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="موضوع ایمیل یا سرصفحه..." />
          </OceanField>
        </div>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          placeholder="متن پیام با متغیرهای {{contactName}} و {{ownerName}}..."
          className="w-full rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 text-[12.5px] text-[var(--ocean-ink)] focus:outline-none focus:border-[#2563EB]"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--ocean-surface-muted)] px-3 py-2 text-[12px]">
          <span className="tabular-nums">
            اعضای سگمنت: <strong>{toPersianDigits(previewCounts.total)}</strong> · مجاز به دریافت:{' '}
            <strong className="text-emerald-600">{toPersianDigits(previewCounts.eligible)}</strong> · حذف‌شده (Opt-out):{' '}
            <strong className="text-amber-600">{toPersianDigits(previewCounts.skipped)}</strong>
          </span>
          <OceanButton
            size="sm"
            variant="primary"
            disabled={!title.trim() || !body.trim() || !segmentId}
            onClick={() => {
              const r = ext.executeBulkCampaignDispatch({
                title,
                segmentId,
                campaignId: campaignId || null,
                templateId: templateId || null,
                channel,
                subject,
                body,
              });
              if (r.ok) {
                setTitle('');
                setBody('');
              }
            }}
          >
            <Send className="w-3.5 h-3.5" />
            <span>اجرای ارسال گروهی</span>
          </OceanButton>
        </div>
      </OceanPanel>

      <OceanPanel className="xl:col-span-6 p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">تاریخچه ارسال‌های گروهی ثبت‌شده</h3>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {ext.bulkDispatches.map((bd) => (
            <div
              key={bd.id}
              className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 space-y-1 text-[12px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[var(--ocean-ink)]">{bd.title}</span>
                <OceanStatusBadge tone="success" label={`${toPersianDigits(bd.eligibleCount)} گیرنده در صف`} />
              </div>
              <p className="text-[11px] text-[var(--ocean-ink-muted)]">
                کانال: {bd.channel} · تاریخ: {bd.executedAt} · مجری: {bd.executedByName} · انصراف (Opt-out): {toPersianDigits(bd.skippedOptOutCount)}
              </p>
              <p className="text-[11.5px] text-[var(--ocean-ink-secondary)] line-clamp-2">{bd.bodySnapshot}</p>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};

/* ==================== 3. Customer Journey Builder & Conversion Funnel ==================== */

export const CrmCustomerJourneyPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { crm, ext } = v2;
  const [name, setName] = useState('');
  const [triggerLabel, setTriggerLabel] = useState('ثبت‌نام در لندینگ یا فرم وب');
  const [step1Title, setStep1Title] = useState('ارسال پیام خوش‌آمد از قالب');
  const [step2Title, setStep2Title] = useState('تماس پیگیری کارشناس ظرف ۲۴ ساعت');
  const [step3Title, setStep3Title] = useState('ارزیابی صلاحیت و ایجاد فرصت فروش');

  return (
    <div className="space-y-4">
      <OceanPanel className="p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <GitBranch className="w-4 h-4 text-[#2563EB]" />
          <span>ساخت نقشه سفر مشتری (Customer Journey Builder)</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <OceanField label="نام سفر مشتری" required>
            <OceanInput value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً سفر تبدیل متقاضیان دمو" />
          </OceanField>
          <OceanField label="رویداد آغازگر (Trigger)">
            <OceanInput value={triggerLabel} onChange={(e) => setTriggerLabel(e.target.value)} />
          </OceanField>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <OceanField label="گام ۱ (ارتباط اولیه)">
            <OceanInput value={step1Title} onChange={(e) => setStep1Title(e.target.value)} />
          </OceanField>
          <OceanField label="گام ۲ (پیگیری فروش)">
            <OceanInput value={step2Title} onChange={(e) => setStep2Title(e.target.value)} />
          </OceanField>
          <OceanField label="گام ۳ (تبدیل و معامله)">
            <OceanInput value={step3Title} onChange={(e) => setStep3Title(e.target.value)} />
          </OceanField>
        </div>
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!name.trim()}
          onClick={() => {
            const steps: CRMCustomerJourneyStep[] = [
              { id: 'js-1', order: 1, kind: 'entry_trigger', title: triggerLabel, configSummary: 'شروع خودکار' },
              { id: 'js-2', order: 2, kind: 'send_template', title: step1Title, configSummary: 'ارسال پیام قالبی' },
              { id: 'js-3', order: 3, kind: 'create_activity', title: step2Title, configSummary: 'ساخت تماس پیگیری', waitDays: 1 },
              { id: 'js-4', order: 4, kind: 'score_check', title: step3Title, configSummary: 'تبدیل به فرصت' },
            ];
            const r = ext.createCustomerJourney({
              name,
              description: `سفر خودکار ۴ مرحله‌ای با آغازگر ${triggerLabel}`,
              entryTriggerLabel: triggerLabel,
              linkedCampaignId: crm.wsCampaigns[0]?.id ?? null,
              steps,
            });
            if (r.ok) setName('');
          }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>ایجاد سفر مشتری</span>
        </OceanButton>
      </OceanPanel>

      <div className="space-y-3">
        {ext.customerJourneys.map((j) => {
          const metrics = computeJourneyFunnelMetrics(j);
          return (
            <OceanPanel key={j.id} className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-[14.5px] font-bold text-[var(--ocean-ink)]">{j.name}</h4>
                    <OceanStatusBadge
                      tone={j.status === 'active' ? 'success' : 'warning'}
                      label={j.status === 'active' ? 'فعال' : 'متوقف'}
                    />
                  </div>
                  <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                    آغازگر: {j.entryTriggerLabel} · ورودی: {toPersianDigits(j.enrolledContactsCount)} مخاطب · تکمیل سفر:{' '}
                    {metrics.completionRatePercent !== null ? `${toPersianDigits(metrics.completionRatePercent)}٪` : '—'} · تبدیل به معامله:{' '}
                    <strong className="text-emerald-600 tabular-nums">
                      {metrics.dealConversionRatePercent !== null ? `${toPersianDigits(metrics.dealConversionRatePercent)}٪` : '—'}
                    </strong>
                  </p>
                </div>
                <OceanButton size="sm" variant="secondary" onClick={() => ext.toggleCustomerJourneyStatus(j.id)}>
                  <Play className="w-3.5 h-3.5" />
                  <span>{j.status === 'active' ? 'توقف موقت' : 'فعال‌سازی'}</span>
                </OceanButton>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {j.steps.map((st, idx) => (
                  <React.Fragment key={st.id}>
                    <div className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)] px-3 py-2 min-w-[180px] flex-1">
                      <p className="text-[11px] font-bold text-[#2563EB]">گام {toPersianDigits(st.order)}</p>
                      <p className="text-[12px] font-semibold text-[var(--ocean-ink)] mt-0.5">{st.title}</p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">{st.configSummary}</p>
                    </div>
                    {idx < j.steps.length - 1 && (
                      <ArrowLeft className="w-4 h-4 text-[var(--ocean-ink-muted)] shrink-0 hidden md:block" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </OceanPanel>
          );
        })}
      </div>
    </div>
  );
};
