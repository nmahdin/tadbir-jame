import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Clock,
  Plus,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import { Checkbox } from '../../../../components/ui/Checkbox';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import {
  evaluateServiceCaseSla,
  matchKnowledgeArticlesForCase,
} from '../extendedEngine';
import {
  KB_CATEGORY_LABELS,
  type CRMKnowledgeArticle,
  type CRMServiceCase,
  type CRMServiceCasePriority,
  type CRMServiceCaseType,
} from '../types';
import type { UseCrmV2Return } from '../useCrmV2';

const SLA_STATUS_META = {
  met: { label: 'SLA رعایت‌شده', tone: 'success' as const },
  on_track: { label: 'در محدوده SLA', tone: 'info' as const },
  at_risk: { label: 'نزدیک به نقض SLA', tone: 'warning' as const },
  breached: { label: 'نقض مهلت SLA', tone: 'danger' as const },
  no_policy: { label: 'بدون سیاست SLA', tone: 'neutral' as const },
};

/* ==================== 1. Contextual SLA, KB Matcher & CSAT Box inside Selected Service Case ==================== */

export const CrmCaseSlaKbAndCsatBox: React.FC<{
  v2: UseCrmV2Return;
  selectedCase: CRMServiceCase;
}> = ({ v2, selectedCase }) => {
  const { ext, today } = v2;
  const [csat, setCsat] = useState('5');
  const [nps, setNps] = useState('9');
  const [csatComment, setCsatComment] = useState('');

  const slaEval = useMemo(
    () =>
      evaluateServiceCaseSla({
        serviceCase: selectedCase,
        policies: ext.slaPolicies,
        referenceDateIso: today,
      }),
    [selectedCase, ext.slaPolicies, today]
  );

  const matchedArticles = useMemo(
    () =>
      matchKnowledgeArticlesForCase({
        serviceCase: selectedCase,
        articles: ext.knowledgeArticles,
      }),
    [selectedCase, ext.knowledgeArticles]
  );

  const existingFeedback = ext.caseFeedbacks.find((f) => f.caseId === selectedCase.id);
  const slaBadge = SLA_STATUS_META[slaEval.status];

  return (
    <div className="space-y-3 pt-3 border-t border-[var(--ocean-border-subtle)]">
      {/* Live SLA Tracker */}
      <div className="rounded-xl bg-[var(--ocean-surface-muted)] p-3 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>پایش سطح خدمات (SLA)</span>
          </span>
          <OceanStatusBadge tone={slaBadge.tone} label={slaBadge.label} />
        </div>
        {slaEval.policyName ? (
          <p className="text-[11.5px] text-[var(--ocean-ink-secondary)] tabular-nums">
            سیاست: {slaEval.policyName} · مهلت اولین پاسخ: {slaEval.firstResponseDueDate} · مهلت حل: {slaEval.resolutionDueDate} · سپری‌شده:{' '}
            {toPersianDigits(slaEval.elapsedHours)} ساعت
          </p>
        ) : (
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
            برای این اولویت سیاست SLA تعریف نشده است؛ از تب «سیاست‌های SLA» اضافه کنید.
          </p>
        )}
      </div>

      {/* Matched Knowledge Base Articles */}
      <div className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 space-y-2">
        <p className="text-[12px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>مقالات پیشنهادی پایگاه دانش برای این پرونده</span>
        </p>
        {matchedArticles.length === 0 ? (
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">مقاله مرتبطی یافت نشد.</p>
        ) : (
          <div className="space-y-1.5">
            {matchedArticles.slice(0, 3).map((art) => (
              <div
                key={art.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--ocean-surface-muted)] px-2.5 py-2 text-[11.5px]"
              >
                <div>
                  <p className="font-semibold text-[var(--ocean-ink)]">
                    <span className="font-mono text-[#2563EB] ml-1">[{art.code}]</span>
                    {art.title}
                  </p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)]">{art.summary}</p>
                </div>
                <OceanButton
                  size="sm"
                  variant="secondary"
                  onClick={() => ext.attachKbArticleToServiceCase(selectedCase.id, art.id)}
                >
                  ارسال مقاله به پرونده
                </OceanButton>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CSAT / NPS Feedback */}
      <div className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 space-y-2">
        <p className="text-[12px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <Star className="w-3.5 h-3.5 text-amber-500" />
          <span>نظرسنجی رضایت مشتری پس از خدمات (CSAT & NPS)</span>
        </p>
        {existingFeedback ? (
          <p className="text-[12px] text-[var(--ocean-ink-secondary)] tabular-nums">
            امتیاز ثبت‌شده: CSAT <strong>{toPersianDigits(existingFeedback.csatScore)}/۵</strong> · NPS{' '}
            <strong>{toPersianDigits(existingFeedback.npsScore)}/۱۰</strong> — «{existingFeedback.comment}»
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
            <OceanField label="CSAT (۱ تا ۵)">
              <OceanSelect
                value={csat}
                onValueChange={setCsat}
                options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${toPersianDigits(n)} از ۵` }))}
              />
            </OceanField>
            <OceanField label="NPS (۰ تا ۱۰)">
              <OceanInput type="number" value={nps} onChange={(e) => setNps(e.target.value)} dir="ltr" />
            </OceanField>
            <OceanField label="نظر مشتری">
              <OceanInput value={csatComment} onChange={(e) => setCsatComment(e.target.value)} placeholder="نظر مشتری..." />
            </OceanField>
            <OceanButton
              size="sm"
              variant="primary"
              onClick={() => {
                const r = ext.submitCaseSatisfactionFeedback({
                  caseId: selectedCase.id,
                  csatScore: Number(csat) || 5,
                  npsScore: Number(nps) || 9,
                  comment: csatComment,
                });
                if (r.ok) setCsatComment('');
              }}
            >
              ثبت رضایت
            </OceanButton>
          </div>
        )}
      </div>
    </div>
  );
};

/* ==================== 2. SLA Policies Management Panel ==================== */

export const CrmSlaPoliciesPanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { ext } = v2;
  const [name, setName] = useState('');
  const [priority, setPriority] = useState<CRMServiceCasePriority>('high');
  const [firstRespHrs, setFirstRespHrs] = useState('8');
  const [resolveHrs, setResolveHrs] = useState('48');
  const [autoEscalate, setAutoEscalate] = useState(true);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <OceanPanel className="xl:col-span-5 p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
          <span>تعریف سیاست سطح خدمات (SLA Policy)</span>
        </h3>
        <OceanField label="عنوان سیاست" required>
          <OceanInput value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً SLA مشتریان سازمانی VIP" />
        </OceanField>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <OceanField label="اولویت هدف">
            <OceanSelect
              value={priority}
              onValueChange={(v) => setPriority(v as CRMServiceCasePriority)}
              options={[
                { value: 'urgent', label: 'فوری' },
                { value: 'high', label: 'زیاد' },
                { value: 'medium', label: 'متوسط' },
                { value: 'low', label: 'کم' },
              ]}
            />
          </OceanField>
          <OceanField label="پاسخ اول (ساعت)">
            <OceanInput type="number" value={firstRespHrs} onChange={(e) => setFirstRespHrs(e.target.value)} dir="ltr" />
          </OceanField>
          <OceanField label="حل نهایی (ساعت)">
            <OceanInput type="number" value={resolveHrs} onChange={(e) => setResolveHrs(e.target.value)} dir="ltr" />
          </OceanField>
        </div>
        <Checkbox size="sm" label="تشدید خودکار پرونده هنگام نقض مهلت SLA" checked={autoEscalate} onChange={setAutoEscalate} />
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!name.trim()}
          onClick={() => {
            const r = ext.createSlaPolicy({
              name,
              priority,
              firstResponseTargetHours: Number(firstRespHrs) || 8,
              resolutionTargetHours: Number(resolveHrs) || 48,
              autoEscalateOnBreach: autoEscalate,
            });
            if (r.ok) setName('');
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>ذخیره سیاست SLA</span>
        </OceanButton>
      </OceanPanel>

      <OceanPanel className="xl:col-span-7 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">سیاست‌های فعال SLA فضای کاری</h3>
          <OceanButton size="sm" variant="danger" onClick={() => ext.runSlaBreachCheck()}>
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>پایش و تشدید خودکار نقض SLA</span>
          </OceanButton>
        </div>
        <div className="space-y-2">
          {ext.slaPolicies.map((pol) => (
            <div
              key={pol.id}
              className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]"
            >
              <div>
                <p className="font-bold text-[var(--ocean-ink)]">{pol.name}</p>
                <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                  اولویت: {pol.priority} · مهلت اولین پاسخ: {toPersianDigits(pol.firstResponseTargetHours)} ساعت · مهلت حل:{' '}
                  {toPersianDigits(pol.resolutionTargetHours)} ساعت
                </p>
              </div>
              <OceanStatusBadge
                tone={pol.autoEscalateOnBreach ? 'warning' : 'neutral'}
                label={pol.autoEscalateOnBreach ? 'تشدید خودکار فعال' : 'پایش عادی'}
              />
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};

/* ==================== 3. Knowledge Base Panel ==================== */

export const CrmKnowledgeBasePanel: React.FC<{ v2: UseCrmV2Return }> = ({ v2 }) => {
  const { ext } = v2;
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CRMKnowledgeArticle['category']>('onboarding');
  const [caseType, setCaseType] = useState<CRMServiceCaseType>('onboarding_help');
  const [tagsCsv, setTagsCsv] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [search, setSearch] = useState('');

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ext.knowledgeArticles;
    return ext.knowledgeArticles.filter((a) =>
      `${a.code} ${a.title} ${a.summary} ${a.tags.join(' ')}`.toLowerCase().includes(q)
    );
  }, [ext.knowledgeArticles, search]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <OceanPanel className="xl:col-span-5 p-4 space-y-3">
        <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
          <BookOpen className="w-4 h-4 text-[#2563EB]" />
          <span>انتشار مقاله جدید در پایگاه دانش خدمات مشتری</span>
        </h3>
        <OceanField label="عنوان مقاله" required>
          <OceanInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً راهنمای تنظیم دسترسی تیم..." />
        </OceanField>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <OceanField label="دسته‌بندی">
            <OceanSelect
              value={category}
              onValueChange={(v) => setCategory(v as CRMKnowledgeArticle['category'])}
              options={(Object.keys(KB_CATEGORY_LABELS) as Array<CRMKnowledgeArticle['category']>).map((k) => ({
                value: k,
                label: KB_CATEGORY_LABELS[k],
              }))}
            />
          </OceanField>
          <OceanField label="نوع پرونده مرتبط">
            <OceanSelect
              value={caseType}
              onValueChange={(v) => setCaseType(v as CRMServiceCaseType)}
              options={[
                { value: 'onboarding_help', label: 'پشتیبانی راه‌اندازی' },
                { value: 'technical_issue', label: 'مسئله فنی' },
                { value: 'billing_question', label: 'سوال مالی' },
                { value: 'inquiry', label: 'پرسش و استعلام' },
              ]}
            />
          </OceanField>
        </div>
        <OceanInput value={tagsCsv} onChange={(e) => setTagsCsv(e.target.value)} placeholder="برچسب‌ها (با ویرگول جدا کنید)..." />
        <OceanInput value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="خلاصه یک‌خطی برای نمایش به کارشناس..." />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={4}
          placeholder="متن کامل راهنما یا پاسخ استاندارد..."
          className="w-full rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 text-[12.5px] text-[var(--ocean-ink)] focus:outline-none focus:border-[#2563EB]"
        />
        <OceanButton
          size="sm"
          variant="primary"
          disabled={!title.trim() || !content.trim()}
          onClick={() => {
            const r = ext.createKnowledgeArticle({
              title,
              category,
              summary,
              content,
              tagsCsv,
              relatedCaseTypes: [caseType],
            });
            if (r.ok) {
              setTitle('');
              setSummary('');
              setContent('');
              setTagsCsv('');
            }
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>انتشار مقاله</span>
        </OceanButton>
      </OceanPanel>

      <OceanPanel className="xl:col-span-7 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">فهرست مقالات پایگاه دانش ({toPersianDigits(filteredArticles.length)})</h3>
          <div className="w-60">
            <OceanInput
              controlSize="sm"
              clearable
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در پایگاه دانش..."
            />
          </div>
        </div>
        <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
          {filteredArticles.map((art) => (
            <div
              key={art.id}
              className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--tadbir-glass-surface)] p-3 space-y-1.5 text-[12px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-[var(--ocean-ink)]">
                  <span className="font-mono text-[#2563EB] ml-1.5">{art.code}</span>
                  {art.title}
                </p>
                <OceanStatusBadge tone="info" label={KB_CATEGORY_LABELS[art.category]} />
              </div>
              <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">{art.summary}</p>
              <p className="text-[11px] text-[var(--ocean-ink-muted)] whitespace-pre-line">{art.content}</p>
              <p className="text-[10.5px] text-[var(--ocean-ink-muted)] tabular-nums pt-1">
                استفاده در پرونده‌ها: {toPersianDigits(art.usedInCasesCount)} بار · مفیدبودن: {toPersianDigits(art.helpfulCount)} · نویسنده: {art.authorName}
              </p>
            </div>
          ))}
        </div>
      </OceanPanel>
    </div>
  );
};
