import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Copy,
  Download,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  ShieldAlert,
  StopCircle,
} from 'lucide-react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { toPersianDigits } from '../../../core/logic/platformRules';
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
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanDialog, OceanEmptyState } from '../../../shared/ocean-ui/OceanOverlays';
import { OceanDataTable, type OceanColumn } from '../../../shared/ocean-ui/OceanDataTable';
import { useEngagement } from '../EngagementContext';
import { computeSurveyAnalytics, sanitizeSurveyExportRows } from '../rules';
import { EngagementToolbar } from '../components/EngagementToolbar';
import { SharedFormRenderer } from '../components/SharedFormRenderer';
import { SurveysV2SpecialistPanel } from '../v2/components/SurveysV2Panels';
import type { SurveyAudienceType, SurveyDefinition, SurveyLifecycleStatus } from '../types';

const SURVEY_STATUS_META: Record<
  SurveyLifecycleStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }
> = {
  draft: { label: 'پیش‌نویس', tone: 'neutral' },
  published: { label: 'منتشرشده', tone: 'success' },
  paused: { label: 'متوقف‌شده', tone: 'warning' },
  closed: { label: 'بسته‌شده', tone: 'danger' },
  archived: { label: 'بایگانی', tone: 'neutral' },
};

const AUDIENCE_LABELS: Record<SurveyAudienceType, string> = {
  all_eligible: 'همه شرکت‌کنندگان واجد شرایط',
  organization_members: 'اعضای سازمان',
  workspace_members: 'اعضای فضای کاری',
  event_attendees: 'حاضران رویداد متصل',
  competition_participants: 'شرکت‌کنندگان مسابقه',
  challenge_participants: 'شرکت‌کنندگان چالش',
  selected_group: 'گروه دعوت‌شده منتخب',
};

function downloadSurveyCsv(filename: string, rows: Array<Record<string, string>>) {
  if (rows.length === 0) return;
  const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [
    headers.map(esc).join(','),
    ...rows.map((r) => headers.map((h) => esc(r[h] ?? '')).join(',')),
  ].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const SurveysModulePage: React.FC = () => {
  const { pushToast } = useTadbir();
  const {
    repo,
    wsSurveys,
    wsSurveyResponses,
    wsEvents,
    canManageRole,
    createSurvey,
    duplicateSurvey,
    updateSurveyStatus,
    submitSurveyResponse,
  } = useEngagement();

  const [selectedSurveyId, setSelectedSurveyId] = useState<string>(wsSurveys[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<string>('analytics');
  const [respondentId, setRespondentId] = useState<string>(repo.participants[0]?.id ?? '');

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [sTitle, setSTitle] = useState('');
  const [sDesc, setSDesc] = useState('');
  const [sAudience, setSAudience] = useState<SurveyAudienceType>('all_eligible');
  const [sAnonymous, setSAnonymous] = useState(true);
  const [sAllowMulti, setSAllowMulti] = useState(false);
  const [sLinkedEventId, setSLinkedEventId] = useState('');

  const selectedSurvey = useMemo(
    () => wsSurveys.find((s) => s.id === selectedSurveyId) ?? wsSurveys[0] ?? null,
    [wsSurveys, selectedSurveyId]
  );

  const surveyFormVersion = useMemo(() => {
    if (!selectedSurvey) return null;
    const f = repo.forms.find((x) => x.id === selectedSurvey.formId);
    return f?.versions.find((v) => v.id === selectedSurvey.formVersionId) ?? f?.versions[0] ?? null;
  }, [selectedSurvey, repo.forms]);

  const surveyResponses = useMemo(
    () => (selectedSurvey ? wsSurveyResponses.filter((r) => r.surveyId === selectedSurvey.id) : []),
    [wsSurveyResponses, selectedSurvey]
  );

  const analytics = useMemo(() => {
    if (!selectedSurvey || !surveyFormVersion) return null;
    return computeSurveyAnalytics({
      survey: selectedSurvey,
      version: surveyFormVersion,
      responses: surveyResponses,
    });
  }, [selectedSurvey, surveyFormVersion, surveyResponses]);

  const handleCreateSurvey = () => {
    const res = createSurvey({
      title: sTitle,
      description: sDesc,
      audienceType: sAudience,
      anonymous: sAnonymous,
      allowMultipleResponses: sAllowMulti,
      allowDraft: true,
      allowWithdrawal: true,
      linkedTargetType: sLinkedEventId ? 'event' : undefined,
      linkedTargetId: sLinkedEventId || undefined,
      invitedParticipantIds: repo.participants.map((p) => p.id),
    });
    if (res.ok && res.id) {
      setSelectedSurveyId(res.id);
      setCreateOpen(false);
      setSTitle('');
      setSDesc('');
    } else if (!res.ok) {
      pushToast({ tone: 'warning', title: 'خطا در ایجاد نظرسنجی', description: res.message });
    }
  };

  const handleExport = () => {
    if (!selectedSurvey || !surveyFormVersion) return;
    const rows = sanitizeSurveyExportRows({
      survey: selectedSurvey,
      version: surveyFormVersion,
      responses: surveyResponses,
      participantNameById: Object.fromEntries(repo.participants.map((p) => [p.id, p.fullName])),
    });
    if (rows.length === 0) {
      pushToast({ tone: 'info', title: 'پاسخی برای خروجی وجود ندارد' });
      return;
    }
    downloadSurveyCsv(`survey-${selectedSurvey.id}-export.csv`, rows);
    pushToast({
      tone: 'success',
      title: selectedSurvey.anonymous
        ? 'خروجی ناشناس CSV دانلود شد (بدون شناسه فردی)'
        : 'خروجی CSV نظرسنجی دانلود شد',
    });
  };

  const surveyColumns: OceanColumn<SurveyDefinition>[] = [
    {
      id: 'title',
      label: 'عنوان نظرسنجی',
      sortable: true,
      sortValue: (s) => s.title,
      render: (s) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">{s.title}</p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] truncate max-w-[260px]">
            {s.description}
          </p>
        </div>
      ),
    },
    {
      id: 'audience',
      label: 'مخاطبان',
      render: (s) => <span className="text-[12.5px]">{AUDIENCE_LABELS[s.audienceType]}</span>,
    },
    {
      id: 'privacy',
      label: 'ناشناسی',
      render: (s) => (
        <OceanStatusBadge
          tone={s.anonymous ? 'info' : 'neutral'}
          label={s.anonymous ? 'ناشناس (Anonymous)' : 'شناسه‌دار'}
        />
      ),
    },
    {
      id: 'responses',
      label: 'پاسخ‌ها',
      render: (s) => (
        <span className="tabular-nums font-semibold">
          {toPersianDigits(
            wsSurveyResponses.filter((r) => r.surveyId === s.id && r.status === 'submitted').length
          )}
        </span>
      ),
    },
    {
      id: 'status',
      label: 'وضعیت',
      render: (s) => (
        <OceanStatusBadge
          tone={SURVEY_STATUS_META[s.status].tone}
          label={SURVEY_STATUS_META[s.status].label}
        />
      ),
    },
    {
      id: 'ops',
      label: 'عملیات',
      align: 'left',
      render: (s) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <OceanButton
            size="sm"
            variant={selectedSurvey?.id === s.id ? 'primary' : 'secondary'}
            onClick={() => setSelectedSurveyId(s.id)}
          >
            تحلیل و اجرا
          </OceanButton>
          {canManageRole && (
            <OceanButton
              size="sm"
              variant="ghost"
              icon={<Copy className="w-3.5 h-3.5" />}
              onClick={() => duplicateSurvey(s.id)}
              title="کپی نظرسنجی"
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow="ماژول نظرسنجی و سنجش رضایت (متصل به موتور فرم‌ساز)"
        title="نظرسنجی‌های تخصصی، کنترل تکرار و تحلیل زنده آمار (NPS، رضایت و توزیع)"
        subtitle="بازاستفاده از موتور فیلدها و نسخه‌بندی فرم‌ساز با پشتیبانی از شاخص‌های NPS، رضایت، لیکرت، ماتریس و رتبه‌بندی، مدیریت حالت ناشناس و محاسبه واقعی تمام آمارها از پاسخ‌های ذخیره‌شده."
        actions={
          <OceanButton
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            disabled={!canManageRole}
            onClick={() => setCreateOpen(true)}
          >
            ایجاد نظرسنجی جدید
          </OceanButton>
        }
      />

      <EngagementToolbar moduleLabel="نظرسنجی" />

      <OceanWidget>
        <OceanDataTable
          tableId="engagement-surveys-list"
          rows={wsSurveys}
          columns={surveyColumns}
          searchPlaceholder="جستجو در عنوان نظرسنجی..."
          searchPredicate={(s, q) => s.title.toLowerCase().includes(q)}
          onRowClick={(s) => setSelectedSurveyId(s.id)}
          enableViewConfig={false}
        />
      </OceanWidget>

      {selectedSurvey && surveyFormVersion && analytics ? (
        <OceanWidget className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[var(--ocean-border-subtle)]">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[16px] font-bold text-[var(--ocean-ink)]">
                  {selectedSurvey.title}
                </h2>
                <OceanStatusBadge
                  tone={SURVEY_STATUS_META[selectedSurvey.status].tone}
                  label={SURVEY_STATUS_META[selectedSurvey.status].label}
                />
                {selectedSurvey.anonymous && <OceanStatusBadge tone="info" label="پاسخ‌دهی ناشناس" />}
              </div>
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)] mt-1">
                مخاطبان: {AUDIENCE_LABELS[selectedSurvey.audienceType]} · تکرار پاسخ:{' '}
                {selectedSurvey.allowMultipleResponses ? 'مجاز' : 'مسدود (یک پاسخ برای هر نفر)'}
              </p>
            </div>

            <div className="flex items-center flex-wrap gap-2">
              {canManageRole && (
                <>
                  {selectedSurvey.status !== 'published' && (
                    <OceanButton
                      size="sm"
                      variant="primary"
                      icon={<PlayCircle className="w-3.5 h-3.5" />}
                      onClick={() => updateSurveyStatus(selectedSurvey.id, 'published')}
                    >
                      انتشار
                    </OceanButton>
                  )}
                  {selectedSurvey.status === 'published' && (
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      icon={<PauseCircle className="w-3.5 h-3.5" />}
                      onClick={() => updateSurveyStatus(selectedSurvey.id, 'paused')}
                    >
                      توقف موقت
                    </OceanButton>
                  )}
                  {selectedSurvey.status !== 'closed' && (
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      icon={<StopCircle className="w-3.5 h-3.5 text-rose-600" />}
                      onClick={() => updateSurveyStatus(selectedSurvey.id, 'closed')}
                    >
                      بستن نظرسنجی
                    </OceanButton>
                  )}
                </>
              )}
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={handleExport}
              >
                خروجی CSV
              </OceanButton>
            </div>
          </div>

          <OceanSegmentedTabs
            activeId={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'analytics', label: 'تحلیل و آمار واقعی', count: analytics.totalSubmitted },
              { id: 'respond', label: 'ثبت پاسخ نظرسنجی' },
              { id: 'responses', label: 'فهرست پاسخ‌ها', count: surveyResponses.length },
              { id: 'v2_specialist', label: 'الگوها، دعوت‌نامه‌ها و حریم خصوصی' },
            ]}
          />

          {/* TAB 1: Real Computed Analytics */}
          {activeTab === 'analytics' && (
            <div className="space-y-4">
              {(() => {
                const npsQuestion = analytics.questions.find((q) => q.nps !== null);
                return (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <OceanPanel>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)]">پاسخ‌های نهایی ثبت‌شده</p>
                      <p className="text-[22px] font-bold text-[var(--ocean-ink)] mt-1 tabular-nums">
                        {toPersianDigits(analytics.totalSubmitted)}
                      </p>
                    </OceanPanel>
                    <OceanPanel>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)]">نرخ تکمیل (Completion Rate)</p>
                      <p className="text-[22px] font-bold text-[var(--ocean-primary)] mt-1 tabular-nums">
                        {analytics.completionRatePercent !== null
                          ? `${toPersianDigits(analytics.completionRatePercent)}٪`
                          : '—'}
                      </p>
                    </OceanPanel>
                    <OceanPanel>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)]">میانگین رضایت کلی</p>
                      <p className="text-[22px] font-bold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                        {analytics.averageSatisfaction !== null
                          ? `${toPersianDigits(analytics.averageSatisfaction)} از ۵`
                          : '—'}
                      </p>
                    </OceanPanel>
                    <OceanPanel>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)]">شاخص خالص مروجان (NPS)</p>
                      <p className="text-[22px] font-bold text-[var(--ocean-ink)] mt-1 tabular-nums">
                        {analytics.overallNps !== null ? toPersianDigits(analytics.overallNps) : '—'}
                      </p>
                      {npsQuestion?.nps && (
                        <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-0.5">
                          مروج: {toPersianDigits(npsQuestion.nps.promoters)} · خنثی:{' '}
                          {toPersianDigits(npsQuestion.nps.passives)} · منتقد:{' '}
                          {toPersianDigits(npsQuestion.nps.detractors)}
                        </p>
                      )}
                    </OceanPanel>
                  </div>
                );
              })()}

              {/* Question-level breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {analytics.questions.map((q) => (
                  <OceanPanel key={q.fieldId} className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[13.5px] font-semibold text-[var(--ocean-ink)]">{q.label}</p>
                        <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                          پاسخ‌داده‌شده: {toPersianDigits(q.answeredCount)}
                          {q.averageRating !== null
                            ? ` · میانگین: ${toPersianDigits(q.averageRating)}`
                            : ''}
                        </p>
                      </div>
                      <BarChart3 className="w-4 h-4 text-[var(--ocean-primary)] shrink-0" />
                    </div>

                    {q.optionDistribution.length > 0 && (
                      <div className="space-y-2">
                        {q.optionDistribution.map((opt) => (
                          <div key={opt.label} className="space-y-1">
                            <div className="flex items-center justify-between text-[12px]">
                              <span>{opt.label}</span>
                              <span className="tabular-nums text-[var(--ocean-ink-muted)]">
                                {toPersianDigits(opt.count)} ({toPersianDigits(opt.percent)}٪)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[var(--ocean-border-subtle)] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[var(--ocean-primary)]"
                                style={{ width: `${opt.percent}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </OceanPanel>
                ))}
              </div>

              {/* Date Trend */}
              {analytics.dailyTrends.length > 0 && (
                <OceanPanel className="space-y-2">
                  <h3 className="text-[13px] font-bold text-[var(--ocean-ink)]">
                    روند ثبت پاسخ‌ها بر اساس تاریخ
                  </h3>
                  <div className="flex items-end gap-3 h-24 pt-2">
                    {analytics.dailyTrends.map((pt) => {
                      const maxVal = Math.max(...analytics.dailyTrends.map((x) => x.count), 1);
                      const heightPct = Math.max(16, Math.round((pt.count / maxVal) * 100));
                      return (
                        <div key={pt.date} className="flex flex-col items-center gap-1 flex-1 max-w-[90px]">
                          <span className="text-[11px] font-semibold tabular-nums">
                            {toPersianDigits(pt.count)}
                          </span>
                          <div
                            className="w-full rounded-t-[8px] bg-[var(--ocean-primary)]/85"
                            style={{ height: `${heightPct}%` }}
                          />
                          <span className="text-[10.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                            {toPersianDigits(pt.date.slice(5))}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </OceanPanel>
              )}
            </div>
          )}

          {/* TAB 2: Live Response Runner */}
          {activeTab === 'respond' && (
            <div className="space-y-4">
              {selectedSurvey.anonymous && (
                <div className="rounded-[14px] border border-sky-200 dark:border-sky-800/60 bg-sky-50/70 dark:bg-sky-950/30 p-3 flex items-start gap-2.5 text-[12.5px] text-sky-900 dark:text-sky-200">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>حالت ناشناس فعال است:</strong> شناسه شرکت‌کننده در رکورد پاسخ و خروجی CSV ذخیره نمی‌شود. کنترل جلوگیری از ثبت تکراری در حالت دمو صرفاً به‌صورت محلی در مرورگر (localStorage) اعمال می‌شود.
                  </div>
                </div>
              )}

              {selectedSurvey.status !== 'published' ? (
                <div className="rounded-[14px] border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-center gap-2 text-[13px] text-amber-800 dark:text-amber-200">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  این نظرسنجی در وضعیت «{SURVEY_STATUS_META[selectedSurvey.status].label}» است و پذیرش پاسخ جدید مسدود می‌باشد.
                </div>
              ) : (
                <>
                  <OceanPanel>
                    <OceanField
                      label="پاسخ‌دهنده فعلی (برای بررسی مجوز مخاطبان و کنترل تکرار)"
                      hint={
                        selectedSurvey.anonymous
                          ? 'در نظرسنجی ناشناس، نام این فرد پس از ثبت در رکورد پاسخ و خروجی ذخیره نخواهد شد.'
                          : 'هویت پاسخ‌دهنده همراه با پاسخ ثبت می‌شود.'
                      }
                    >
                      <OceanSelect
                        value={respondentId}
                        onChange={(e) => setRespondentId(e.target.value)}
                        options={repo.participants.map((p) => ({
                          value: p.id,
                          label: `${p.fullName} (${p.email})`,
                        }))}
                      />
                    </OceanField>
                  </OceanPanel>

                  <SharedFormRenderer
                    key={selectedSurvey.id}
                    version={surveyFormVersion}
                    allowDraft={selectedSurvey.allowDraft}
                    submitLabel="ثبت نهایی پاسخ نظرسنجی"
                    onSubmit={({ answers, status }) =>
                      submitSurveyResponse({
                        surveyId: selectedSurvey.id,
                        participantId: respondentId || null,
                        answers,
                        status,
                      })
                    }
                  />
                </>
              )}
            </div>
          )}

          {/* TAB 3: Responses Log */}
          {activeTab === 'responses' && (
            <div className="space-y-2.5">
              {surveyResponses.length === 0 ? (
                <OceanEmptyState
                  title="پاسخی ثبت نشده است"
                  description="از تب ثبت پاسخ نظرسنجی می‌توانید پاسخ جدید ارسال کنید تا آمار به‌صورت زنده بروزرسانی شود."
                />
              ) : (
                surveyResponses.map((resp) => {
                  const p = resp.participantId
                    ? repo.participants.find((x) => x.id === resp.participantId)
                    : null;
                  return (
                    <OceanPanel key={resp.id} className="space-y-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[13px] text-[var(--ocean-ink)]">
                            {selectedSurvey.anonymous ? 'پاسخ‌دهنده ناشناس (حفظ حریم خصوصی)' : p?.fullName ?? '—'}
                          </span>
                          <OceanStatusBadge
                            tone={resp.status === 'submitted' ? 'success' : 'warning'}
                            label={resp.status === 'submitted' ? 'ثبت نهایی' : 'پیش‌نویس'}
                          />
                        </div>
                        <span className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                          {toPersianDigits(resp.submittedAt)}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[12px]">
                        {surveyFormVersion.fields.map((f) => (
                          <div
                            key={f.id}
                            className="p-2 rounded-[10px] bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]"
                          >
                            <p className="text-[var(--ocean-ink-muted)] truncate">{f.label}</p>
                            <p className="font-medium text-[var(--ocean-ink)] mt-0.5">
                              {Array.isArray(resp.answers[f.id])
                                ? (resp.answers[f.id] as string[]).join('، ')
                                : String(resp.answers[f.id] ?? '—')}
                            </p>
                          </div>
                        ))}
                      </div>
                    </OceanPanel>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 4: Surveys 2.0 Specialist */}
          {activeTab === 'v2_specialist' && <SurveysV2SpecialistPanel />}
        </OceanWidget>
      ) : (
        <OceanEmptyState
          title="نظرسنجی فعالی در این فضای کاری نیست"
          description="یک نظرسنجی جدید بسازید و به رویداد یا مخاطبان هدف متصل کنید."
        />
      )}

      {/* Modal: Create Survey */}
      <OceanDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ایجاد نظرسنجی جدید"
        description="نظرسنجی جدید به‌صورت خودکار روی موتور مشترک فرم‌ساز با سوالات NPS، رضایت و لیکرت ساخته می‌شود."
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setCreateOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateSurvey}>
              ساخت و انتشار نظرسنجی
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="عنوان نظرسنجی" required>
            <OceanInput
              value={sTitle}
              onChange={(e) => setSTitle(e.target.value)}
              placeholder="مثلاً: سنجش رضایت شرکت‌کنندگان رویداد بهاره"
            />
          </OceanField>
          <OceanField label="توضیحات">
            <OceanTextarea rows={2} value={sDesc} onChange={(e) => setSDesc(e.target.value)} />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="گروه مخاطبان هدف">
              <OceanSelect
                value={sAudience}
                onChange={(e) => setSAudience(e.target.value as SurveyAudienceType)}
                options={Object.entries(AUDIENCE_LABELS).map(([value, label]) => ({ value, label }))}
              />
            </OceanField>
            <OceanField label="اتصال به رویداد (اختیاری)">
              <OceanSelect
                value={sLinkedEventId}
                onChange={(e) => setSLinkedEventId(e.target.value)}
                options={[
                  { value: '', label: 'بدون اتصال به رویداد خاص' },
                  ...wsEvents.map((ev) => ({ value: ev.id, label: ev.title })),
                ]}
              />
            </OceanField>
          </div>
          <div className="space-y-2 text-[13px] pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sAnonymous}
                onChange={(e) => setSAnonymous(e.target.checked)}
                className="accent-[var(--ocean-primary)]"
              />
              پاسخ‌دهی ناشناس (حذف شناسه فردی از پاسخ‌ها و خروجی CSV)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={sAllowMulti}
                onChange={(e) => setSAllowMulti(e.target.checked)}
                className="accent-[var(--ocean-primary)]"
              />
              اجازه ثبت بیش از یک پاسخ توسط هر فرد
            </label>
          </div>
        </div>
      </OceanDialog>
    </PageSurface>
  );
};
