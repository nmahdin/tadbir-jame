import React, { useMemo, useState } from 'react';
import {
  Award,
  Copy,
  FileCheck2,
  Gavel,
  Medal,
  Paperclip,
  Plus,
  Send,
  Sliders,
  Trophy,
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
import {
  canJudgeScoreEntry,
  computeCategoryRankings,
  computeWeightedEvaluationScore,
} from '../rules';
import { EngagementToolbar } from '../components/EngagementToolbar';
import { CompetitionsV2SpecialistPanel } from '../v2/components/CompetitionsV2Panels';
import type { CompetitionEntry, CompetitionLifecycleStatus, CompetitionRecord } from '../types';

const COMP_STATUS_META: Record<
  CompetitionLifecycleStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }
> = {
  draft: { label: 'پیش‌نویس', tone: 'neutral' },
  published: { label: 'منتشرشده', tone: 'info' },
  registration_open: { label: 'ثبت‌نام باز', tone: 'info' },
  registration_closed: { label: 'ثبت‌نام بسته', tone: 'neutral' },
  submission_open: { label: 'ارسال اثر باز', tone: 'success' },
  submission_closed: { label: 'ارسال اثر بسته', tone: 'warning' },
  judging: { label: 'در حال داوری', tone: 'warning' },
  results_pending: { label: 'در انتظار انتشار نتایج', tone: 'info' },
  results_published: { label: 'نتایج منتشرشده', tone: 'success' },
  completed: { label: 'خاتمه‌یافته', tone: 'neutral' },
  cancelled: { label: 'لغوشده', tone: 'danger' },
  archived: { label: 'بایگانی', tone: 'neutral' },
};

export const CompetitionsModulePage: React.FC = () => {
  const { pushToast } = useTadbir();
  const {
    repo,
    wsCompetitions,
    wsEntries,
    wsEvaluations,
    wsPrograms,
    wsRegistrations,
    wsTeams,
    canManageRole,
    canJudgeRole,
    createCompetition,
    duplicateCompetition,
    updateCompetitionStatus,
    addCompetitionCategory,
    addCompetitionJudge,
    assignEntriesToJudge,
    submitCompetitionEntry,
    withdrawCompetitionEntry,
    recordJudgeEvaluation,
    adjustEntryScore,
    publishCompetitionResults,
  } = useEngagement();

  const [selectedCompId, setSelectedCompId] = useState<string>(wsCompetitions[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<string>('judging');

  // Create Competition modal
  const [createOpen, setCreateOpen] = useState(false);
  const [cTitle, setCTitle] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cCatName, setCCatName] = useState('محصول نرم‌افزاری برتر');
  const [cPartType, setCPartType] = useState<CompetitionRecord['participationType']>('mixed');

  // Add Category modal
  const [catOpen, setCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Submit Entry modal
  const [entryOpen, setEntryOpen] = useState(false);
  const [eRegId, setERegId] = useState('');
  const [eCatId, setECatId] = useState('');
  const [eTitle, setETitle] = useState('');
  const [eSummary, setESummary] = useState('');
  const [eFileName, setEFileName] = useState('pitch-deck-v1.pdf');

  // Judge Desk state
  const [activeJudgeId, setActiveJudgeId] = useState<string>('');
  const [scoringEntryId, setScoringEntryId] = useState<string>('');
  const [criterionScores, setCriterionScores] = useState<Record<string, number>>({});
  const [judgeFeedback, setJudgeFeedback] = useState('');

  // Add Judge modal
  const [judgeModalOpen, setJudgeModalOpen] = useState(false);
  const [jName, setJName] = useState('');
  const [jEmail, setJEmail] = useState('');
  const [jResp, setJResp] = useState('داور فنی و تجربه کاربری');

  // Manual Adjustment modal
  const [adjustEntry, setAdjustEntry] = useState<CompetitionEntry | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('0');
  const [adjustReason, setAdjustReason] = useState('');

  const selectedComp = useMemo(
    () => wsCompetitions.find((c) => c.id === selectedCompId) ?? wsCompetitions[0] ?? null,
    [wsCompetitions, selectedCompId]
  );

  const compEntries = useMemo(
    () => (selectedComp ? wsEntries.filter((e) => e.competitionId === selectedComp.id) : []),
    [wsEntries, selectedComp]
  );

  const compEvaluations = useMemo(
    () => (selectedComp ? wsEvaluations.filter((e) => e.competitionId === selectedComp.id) : []),
    [wsEvaluations, selectedComp]
  );

  const compProgram = useMemo(
    () =>
      selectedComp
        ? wsPrograms.find((p) => p.targetType === 'competition' && p.targetId === selectedComp.id) ??
          null
        : null,
    [wsPrograms, selectedComp]
  );

  const approvedCompRegs = useMemo(
    () =>
      compProgram
        ? wsRegistrations.filter((r) => r.programId === compProgram.id && r.status === 'approved')
        : [],
    [wsRegistrations, compProgram]
  );

  const currentJudge = useMemo(() => {
    if (!selectedComp) return null;
    return (
      selectedComp.judges.find((j) => j.id === activeJudgeId) ?? selectedComp.judges[0] ?? null
    );
  }, [selectedComp, activeJudgeId]);

  const scoringEntry = useMemo(
    () => compEntries.find((e) => e.id === scoringEntryId) ?? null,
    [compEntries, scoringEntryId]
  );

  const scoringCategory = useMemo(() => {
    if (!selectedComp || !scoringEntry) return null;
    return selectedComp.categories.find((c) => c.id === scoringEntry.categoryId) ?? null;
  }, [selectedComp, scoringEntry]);

  const liveWeightedPreview = useMemo(() => {
    if (!scoringCategory) return 0;
    return computeWeightedEvaluationScore(scoringCategory.criteria, criterionScores);
  }, [scoringCategory, criterionScores]);

  const handleCreateComp = () => {
    const res = createCompetition({
      title: cTitle,
      description: cDesc,
      eligibilityCriteria: 'تیم‌ها و شرکت‌کنندگان تأییدشده',
      participationType: cPartType,
      rulesText: 'ارزیابی بر اساس معیارهای وزن‌دار توسط هیئت داوران انجام می‌شود.',
      submissionOpenAt: new Date().toISOString().slice(0, 10),
      submissionCloseAt: '2026-12-25',
      judgingOpenAt: '2026-12-26',
      judgingCloseAt: '2027-01-05',
      allowMultiCategory: true,
      categoryName: cCatName,
    });
    if (res.ok && res.id) {
      setSelectedCompId(res.id);
      setCreateOpen(false);
      setCTitle('');
      setCDesc('');
    }
  };

  const handleOpenScoring = (entry: CompetitionEntry) => {
    if (!currentJudge || !selectedComp) return;
    const allowed = canJudgeScoreEntry(selectedComp, currentJudge.id, entry.id);
    if (!allowed) {
      pushToast({
        tone: 'warning',
        title: 'عدم دسترسی داور',
        description: 'این اثر به داور انتخاب‌شده تخصیص داده نشده است.',
      });
      return;
    }
    const existing = compEvaluations.find(
      (ev) => ev.entryId === entry.id && ev.judgeId === currentJudge.id
    );
    const cat = selectedComp.categories.find((c) => c.id === entry.categoryId);
    const defaults: Record<string, number> = {};
    for (const cr of cat?.criteria ?? []) {
      defaults[cr.id] = existing?.scoresByCriterion[cr.id] ?? Math.round(cr.maxScore * 0.8);
    }
    setScoringEntryId(entry.id);
    setCriterionScores(defaults);
    setJudgeFeedback(existing?.writtenFeedback ?? '');
  };

  const handleSubmitEntry = () => {
    if (!selectedComp) return;
    const regId = eRegId || approvedCompRegs[0]?.id || '';
    const catId = eCatId || selectedComp.categories[0]?.id || '';
    const res = submitCompetitionEntry({
      competitionId: selectedComp.id,
      categoryId: catId,
      registrationId: regId,
      title: eTitle,
      summary: eSummary,
      attachments: eFileName.trim()
        ? [
            {
              id: `att-${Date.now().toString(36)}`,
              fileName: eFileName.trim(),
              mimeType: 'application/pdf',
              sizeKb: 640,
              referenceUrl: `local-ref://${eFileName.trim()}`,
              uploadedAt: new Date().toISOString().slice(0, 10),
            },
          ]
        : [],
      status: 'submitted',
    });
    if (res.ok) {
      setEntryOpen(false);
      setETitle('');
      setESummary('');
    } else {
      pushToast({ tone: 'warning', title: 'خطا در ثبت اثر', description: res.message });
    }
  };

  const compColumns: OceanColumn<CompetitionRecord>[] = [
    {
      id: 'title',
      label: 'عنوان مسابقه',
      sortable: true,
      sortValue: (c) => c.title,
      render: (c) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">{c.title}</p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] truncate max-w-[260px]">
            {c.description}
          </p>
        </div>
      ),
    },
    {
      id: 'cats',
      label: 'رشته‌ها / داوران',
      render: (c) => (
        <span className="text-[12px] tabular-nums">
          {toPersianDigits(c.categories.length)} رشته · {toPersianDigits(c.judges.length)} داور
        </span>
      ),
    },
    {
      id: 'entries',
      label: 'آثار ثبت‌شده',
      render: (c) => (
        <span className="font-semibold tabular-nums">
          {toPersianDigits(wsEntries.filter((e) => e.competitionId === c.id).length)}
        </span>
      ),
    },
    {
      id: 'status',
      label: 'مرحله چرخه حیات',
      render: (c) => (
        <OceanStatusBadge
          tone={COMP_STATUS_META[c.status].tone}
          label={COMP_STATUS_META[c.status].label}
        />
      ),
    },
    {
      id: 'ops',
      label: 'عملیات',
      align: 'left',
      render: (c) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <OceanButton
            size="sm"
            variant={selectedComp?.id === c.id ? 'primary' : 'secondary'}
            onClick={() => setSelectedCompId(c.id)}
          >
            مدیریت
          </OceanButton>
          {canManageRole && (
            <OceanButton
              size="sm"
              variant="ghost"
              icon={<Copy className="w-3.5 h-3.5" />}
              onClick={() => duplicateCompetition(c.id)}
              title="کپی مسابقه"
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow="ماژول مدیریت مسابقات و داوری تخصصی"
        title="مسابقات، رشته‌ها، ارسال اثر، داوری وزن‌دار و انتشار نتایج"
        subtitle="پشتیبانی از ۱۲ مرحله چرخه حیات مسابقه، ارسال اثر فردی و تیمی همراه با متادیتای پیوست، محدودسازی دسترسی هر داور صرفاً به آثار تخصیص‌یافته، محاسبه رتبه‌بندی با مدیریت تساوی و انتشار صریح نتایج نهایی."
        actions={
          <OceanButton
            variant="primary"
            icon={<Trophy className="w-4 h-4" />}
            disabled={!canManageRole}
            onClick={() => setCreateOpen(true)}
          >
            ایجاد مسابقه جدید
          </OceanButton>
        }
      />

      <EngagementToolbar moduleLabel="مدیریت مسابقات" />

      <OceanWidget>
        <OceanDataTable
          tableId="engagement-competitions-list"
          rows={wsCompetitions}
          columns={compColumns}
          searchPlaceholder="جستجو در عنوان مسابقه..."
          searchPredicate={(c, q) => c.title.toLowerCase().includes(q)}
          onRowClick={(c) => setSelectedCompId(c.id)}
          enableViewConfig={false}
        />
      </OceanWidget>

      {selectedComp ? (
        <OceanWidget className="space-y-4">
          <div className="flex flex-col gap-3 pb-3 border-b border-[var(--ocean-border-subtle)]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[16px] font-bold text-[var(--ocean-ink)]">
                    {selectedComp.title}
                  </h2>
                  <OceanStatusBadge
                    tone={COMP_STATUS_META[selectedComp.status].tone}
                    label={COMP_STATUS_META[selectedComp.status].label}
                  />
                  {selectedComp.publishedResult && (
                    <OceanStatusBadge tone="success" label="نتایج نهایی منتشر شده" />
                  )}
                </div>
                <p className="text-[12.5px] text-[var(--ocean-ink-muted)] mt-1">
                  {selectedComp.description}
                </p>
              </div>

              {canManageRole && (
                <div className="flex items-center flex-wrap gap-2">
                  <OceanSelect
                    aria-label="تغییر مرحله چرخه حیات مسابقه"
                    fullWidth={false}
                    className="h-8 text-[12px]"
                    value={selectedComp.status}
                    onChange={(e) =>
                      updateCompetitionStatus(
                        selectedComp.id,
                        e.target.value as CompetitionLifecycleStatus
                      )
                    }
                    options={Object.entries(COMP_STATUS_META).map(([value, meta]) => ({
                      value,
                      label: `مرحله: ${meta.label}`,
                    }))}
                  />
                </div>
              )}
            </div>

            <div className="self-start">
              <OceanSegmentedTabs
                activeId={activeTab}
                onChange={setActiveTab}
                tabs={[
                  { id: 'categories', label: 'رشته‌ها و معیارها', count: selectedComp.categories.length },
                  { id: 'entries', label: 'آثار ارسال‌شده', count: compEntries.length },
                  { id: 'judging', label: 'داوران و میز داوری', count: selectedComp.judges.length },
                  { id: 'rankings', label: 'رتبه‌بندی و انتشار نتایج' },
                  { id: 'v2_specialist', label: 'مراحل، تعارض منافع و اعتراضات' },
                ]}
              />
            </div>
          </div>

          {/* TAB 1: Categories & Criteria */}
          {activeTab === 'categories' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                  رشته‌ها و معیارهای وزن‌دار داوری
                </h3>
                {canManageRole && (
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => setCatOpen(true)}
                  >
                    افزودن رشته
                  </OceanButton>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {selectedComp.categories.map((cat) => (
                  <OceanPanel key={cat.id} className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-[14px] text-[var(--ocean-ink)]">{cat.name}</h4>
                        <p className="text-[12px] text-[var(--ocean-ink-muted)]">{cat.description}</p>
                      </div>
                      <OceanStatusBadge
                        tone="info"
                        label={`ظرفیت: ${toPersianDigits(cat.capacity)}`}
                      />
                    </div>
                    <div className="space-y-1.5 pt-1">
                      {cat.criteria.map((cr) => (
                        <div
                          key={cr.id}
                          className="flex items-center justify-between text-[12px] px-2.5 py-1.5 rounded-[10px] bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]"
                        >
                          <span>{cr.title}</span>
                          <span className="tabular-nums text-[var(--ocean-primary)] font-semibold">
                            سقف {toPersianDigits(cr.maxScore)} · وزن {toPersianDigits(cr.weightPercent)}٪
                          </span>
                        </div>
                      ))}
                    </div>
                  </OceanPanel>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: Entries */}
          {activeTab === 'entries' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">
                  فقط شرکت‌کنندگان دارای ثبت‌نام تأییدشده در این مسابقه مجاز به ارسال اثر هستند.
                </p>
                <OceanButton
                  size="sm"
                  variant="primary"
                  icon={<Send className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setERegId(approvedCompRegs[0]?.id ?? '');
                    setECatId(selectedComp.categories[0]?.id ?? '');
                    setEntryOpen(true);
                  }}
                >
                  ارسال اثر جدید
                </OceanButton>
              </div>

              {compEntries.length === 0 ? (
                <OceanEmptyState
                  title="اثری ثبت نشده است"
                  description="برای شروع داوری، اثر یکی از شرکت‌کنندگان یا تیم‌های تأییدشده را ثبت کنید."
                />
              ) : (
                <div className="space-y-2.5">
                  {compEntries.map((entry) => {
                    const p = repo.participants.find((x) => x.id === entry.participantId);
                    const t = entry.teamId ? wsTeams.find((x) => x.id === entry.teamId) : null;
                    const cat = selectedComp.categories.find((c) => c.id === entry.categoryId);
                    const evalCount = compEvaluations.filter(
                      (ev) => ev.entryId === entry.id && ev.submittedFinal
                    ).length;
                    return (
                      <OceanPanel key={entry.id} className="space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-bold text-[14px] text-[var(--ocean-ink)]">
                                {entry.title}
                              </p>
                              <OceanStatusBadge
                                tone={
                                  entry.status === 'submitted' || entry.status === 'qualified'
                                    ? 'success'
                                    : entry.status === 'withdrawn' || entry.status === 'disqualified'
                                      ? 'danger'
                                      : 'warning'
                                }
                                label={entry.status}
                              />
                              <OceanStatusBadge tone="info" label={cat?.name ?? 'رشته'} />
                            </div>
                            <p className="text-[12px] text-[var(--ocean-ink-secondary)] mt-1">
                              ارسال‌کننده: {t ? `تیم ${t.name} (نماینده: ${p?.fullName})` : p?.fullName} · داوری‌های نهایی:{' '}
                              {toPersianDigits(evalCount)}
                            </p>
                            <p className="text-[12px] text-[var(--ocean-ink-muted)] mt-0.5">
                              {entry.summary}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {entry.status !== 'withdrawn' && (
                              <OceanButton
                                size="sm"
                                variant="ghost"
                                onClick={() => withdrawCompetitionEntry(entry.id)}
                              >
                                بازپس‌گیری اثر
                              </OceanButton>
                            )}
                          </div>
                        </div>

                        {entry.attachments.length > 0 && (
                          <div className="flex items-center flex-wrap gap-2 pt-1">
                            {entry.attachments.map((att) => (
                              <span
                                key={att.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[10px] bg-[var(--ocean-surface)] border border-[var(--ocean-border)] text-[11.5px]"
                              >
                                <Paperclip className="w-3 h-3 text-[var(--ocean-primary)]" />
                                <span dir="ltr">{att.fileName}</span>
                                <span className="text-[var(--ocean-ink-muted)]">
                                  ({toPersianDigits(att.sizeKb)} KB)
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </OceanPanel>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Judges & Scoped Scoring Desk */}
          {activeTab === 'judging' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[13px] font-semibold text-[var(--ocean-ink)]">
                    انتخاب داور فعال برای میز داوری:
                  </span>
                  <OceanSelect
                    aria-label="انتخاب داور فعال"
                    fullWidth={false}
                    className="h-9 text-[12.5px]"
                    value={currentJudge?.id ?? ''}
                    onChange={(e) => {
                      setActiveJudgeId(e.target.value);
                      setScoringEntryId('');
                    }}
                    options={selectedComp.judges.map((j) => ({
                      value: j.id,
                      label: `${j.name} (${toPersianDigits(j.assignedEntryIds.length)} اثر تخصیص‌یافته)`,
                    }))}
                  />
                </div>
                {canManageRole && (
                  <OceanButton
                    size="sm"
                    variant="secondary"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => setJudgeModalOpen(true)}
                  >
                    افزودن داور
                  </OceanButton>
                )}
              </div>

              {currentJudge ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Left: Assigned vs Unassigned Entries (Strict Scope Enforcement) */}
                  <OceanPanel className="space-y-3">
                    <div>
                      <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                        آثار تخصیص‌یافته به {currentJudge.name}
                      </h3>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        هر داور صرفاً مجاز به امتیازدهی به آثار تخصیص‌یافته به خودش است.
                      </p>
                    </div>

                    <div className="space-y-2">
                      {compEntries.map((entry) => {
                        const isAssigned = currentJudge.assignedEntryIds.includes(entry.id);
                        const existingEval = compEvaluations.find(
                          (ev) => ev.entryId === entry.id && ev.judgeId === currentJudge.id
                        );
                        return (
                          <div
                            key={entry.id}
                            className="rounded-[12px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[13px] text-[var(--ocean-ink)] truncate">
                                {entry.title}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                <OceanStatusBadge
                                  tone={isAssigned ? 'success' : 'neutral'}
                                  label={isAssigned ? 'تخصیص‌یافته به این داور' : 'خارج از محدوده داور'}
                                />
                                {existingEval && (
                                  <OceanStatusBadge
                                    tone="info"
                                    label={`امتیاز ثبت‌شده: ${toPersianDigits(existingEval.weightedTotal)}`}
                                  />
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {canManageRole && (
                                <OceanButton
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    const nextIds = isAssigned
                                      ? currentJudge.assignedEntryIds.filter((id) => id !== entry.id)
                                      : [...currentJudge.assignedEntryIds, entry.id];
                                    assignEntriesToJudge(selectedComp.id, currentJudge.id, nextIds);
                                  }}
                                >
                                  {isAssigned ? 'لغو تخصیص' : 'تخصیص'}
                                </OceanButton>
                              )}
                              <OceanButton
                                size="sm"
                                variant={scoringEntryId === entry.id ? 'primary' : 'secondary'}
                                disabled={!isAssigned || !canJudgeRole}
                                icon={<Gavel className="w-3.5 h-3.5" />}
                                onClick={() => handleOpenScoring(entry)}
                              >
                                امتیازدهی
                              </OceanButton>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </OceanPanel>

                  {/* Right: Live Weighted Scoring Form */}
                  <OceanPanel className="space-y-3">
                    {scoringEntry && scoringCategory ? (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                              فرم داوری اثر: {scoringEntry.title}
                            </h3>
                            <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                              رشته: {scoringCategory.name} · داور: {currentJudge.name}
                            </p>
                          </div>
                          <OceanStatusBadge
                            tone="info"
                            label={`نمره وزن‌دار زنده: ${toPersianDigits(liveWeightedPreview)}`}
                          />
                        </div>

                        <div className="space-y-3">
                          {scoringCategory.criteria.map((cr) => (
                            <div
                              key={cr.id}
                              className="p-3 rounded-[12px] bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)] space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-[12.5px]">
                                <span className="font-semibold text-[var(--ocean-ink)]">
                                  {cr.title} (وزن {toPersianDigits(cr.weightPercent)}٪)
                                </span>
                                <span className="tabular-nums font-bold text-[var(--ocean-primary)]">
                                  {toPersianDigits(criterionScores[cr.id] ?? 0)} از{' '}
                                  {toPersianDigits(cr.maxScore)}
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={cr.maxScore}
                                step={1}
                                value={criterionScores[cr.id] ?? 0}
                                onChange={(e) =>
                                  setCriterionScores((prev) => ({
                                    ...prev,
                                    [cr.id]: Number(e.target.value),
                                  }))
                                }
                                className="w-full accent-[var(--ocean-primary)] cursor-pointer"
                              />
                            </div>
                          ))}
                        </div>

                        <OceanField label="بازخورد تشریحی داور">
                          <OceanTextarea
                            rows={2}
                            value={judgeFeedback}
                            onChange={(e) => setJudgeFeedback(e.target.value)}
                            placeholder="نقاط قوت و پیشنهادهای بهبود اثر..."
                          />
                        </OceanField>

                        <div className="flex items-center justify-end gap-2">
                          <OceanButton
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              recordJudgeEvaluation({
                                competitionId: selectedComp.id,
                                entryId: scoringEntry.id,
                                judgeId: currentJudge.id,
                                scoresByCriterion: criterionScores,
                                writtenFeedback: judgeFeedback,
                                submittedFinal: false,
                              })
                            }
                          >
                            ذخیره پیش‌نویس
                          </OceanButton>
                          <OceanButton
                            size="sm"
                            variant="primary"
                            icon={<FileCheck2 className="w-3.5 h-3.5" />}
                            onClick={() =>
                              recordJudgeEvaluation({
                                competitionId: selectedComp.id,
                                entryId: scoringEntry.id,
                                judgeId: currentJudge.id,
                                scoresByCriterion: criterionScores,
                                writtenFeedback: judgeFeedback,
                                submittedFinal: true,
                              })
                            }
                          >
                            ثبت نهایی داوری
                          </OceanButton>
                        </div>
                      </>
                    ) : (
                      <OceanEmptyState
                        title="اثری برای امتیازدهی انتخاب نشده است"
                        description="از ستون سمت راست روی دکمه «امتیازدهی» یکی از آثار تخصیص‌یافته کلیک کنید."
                      />
                    )}
                  </OceanPanel>
                </div>
              ) : (
                <OceanEmptyState
                  title="داوری تعریف نشده است"
                  description="ابتدا حداقل یک داور به این مسابقه اضافه کنید."
                />
              )}
            </div>
          )}

          {/* TAB 4: Rankings, Manual Adjustments & Explicit Final Result Publication */}
          {activeTab === 'rankings' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                    جدول رتبه‌بندی محاسبه‌شده (با پشتیبانی تساوی و تعدیل مجاز)
                  </h3>
                  <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                    نتایج تا زمان اجرای اقدام صریح «انتشار رسمی نتایج» به‌صورت موقت محاسبه می‌شوند و پس از انتشار اسنپ‌شات نهایی حفظ می‌گردد.
                  </p>
                </div>
                {canManageRole && (
                  <OceanButton
                    variant="primary"
                    icon={<Award className="w-4 h-4" />}
                    onClick={() => publishCompetitionResults(selectedComp.id)}
                  >
                    {selectedComp.publishedResult
                      ? 'بروزرسانی انتشار رسمی نتایج'
                      : 'انتشار رسمی نتایج نهایی'}
                  </OceanButton>
                )}
              </div>

              {selectedComp.publishedResult && (
                <div className="rounded-[14px] border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/25 p-3 text-[12.5px] text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <Medal className="w-4 h-4 shrink-0" />
                  نتایج نهایی در تاریخ {toPersianDigits(selectedComp.publishedResult.publishedAt)} توسط{' '}
                  <strong>{selectedComp.publishedResult.publishedBy}</strong> به‌صورت رسمی منتشر و ثبت شده است.
                </div>
              )}

              {selectedComp.categories.map((cat) => {
                const liveRankings = computeCategoryRankings({
                  competition: selectedComp,
                  category: cat,
                  entries: compEntries,
                  evaluations: compEvaluations,
                });
                return (
                  <OceanPanel key={cat.id} className="space-y-3">
                    <h4 className="font-bold text-[14px] text-[var(--ocean-ink)]">
                      رتبه‌بندی رشته: {cat.name}
                    </h4>
                    {liveRankings.length === 0 ? (
                      <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">
                        اثر واجد شرایطی در این رشته برای رتبه‌بندی ثبت نشده است.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {liveRankings.map((row) => {
                          const entry = compEntries.find((e) => e.id === row.entryId);
                          const p = repo.participants.find((x) => x.id === row.participantId);
                          return (
                            <div
                              key={row.entryId}
                              className="rounded-[12px] border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-[10px] bg-[var(--ocean-primary)]/10 text-[var(--ocean-primary)] font-bold flex items-center justify-center tabular-nums">
                                  #{toPersianDigits(row.rank)}
                                </div>
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-bold text-[13.5px] text-[var(--ocean-ink)]">
                                      {row.entryTitle}
                                    </p>
                                    {row.isTied && (
                                      <OceanStatusBadge tone="warning" label="رتبه مشترک (Tie)" />
                                    )}
                                    {row.awardLabel && (
                                      <OceanStatusBadge tone="success" label={row.awardLabel} />
                                    )}
                                  </div>
                                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                                    {p?.fullName} · میانگین داوران:{' '}
                                    {toPersianDigits(row.averageJudgeScore)} ({toPersianDigits(row.evaluationCount)} داور)
                                    {row.manualAdjustment !== 0
                                      ? ` · تعدیل مجاز: ${row.manualAdjustment > 0 ? '+' : ''}${toPersianDigits(row.manualAdjustment)}`
                                      : ''}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[16px] font-bold text-[var(--ocean-primary)] tabular-nums">
                                  {toPersianDigits(row.finalScore)}
                                </span>
                                {canManageRole && entry && (
                                  <OceanButton
                                    size="sm"
                                    variant="secondary"
                                    icon={<Sliders className="w-3.5 h-3.5" />}
                                    onClick={() => {
                                      setAdjustEntry(entry);
                                      setAdjustDelta(String(entry.manualAdjustment));
                                      setAdjustReason(entry.manualAdjustmentReason ?? '');
                                    }}
                                  >
                                    تعدیل امتیاز
                                  </OceanButton>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </OceanPanel>
                );
              })}
            </div>
          )}

          {/* TAB 5: Competitions 2.0 Specialist */}
          {activeTab === 'v2_specialist' && (
            <CompetitionsV2SpecialistPanel activeCompetitionId={selectedComp.id} />
          )}
        </OceanWidget>
      ) : (
        <OceanEmptyState
          title="مسابقه‌ای در این فضای کاری ثبت نشده است"
          description="یک مسابقه جدید ایجاد کنید تا رشته‌ها، ارسال اثر و میز داوری فعال شود."
        />
      )}

      {/* Modal: Create Competition */}
      <OceanDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ایجاد مسابقه جدید"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setCreateOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateComp}>
              ساخت مسابقه
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="عنوان مسابقه" required>
            <OceanInput value={cTitle} onChange={(e) => setCTitle(e.target.value)} placeholder="مثلاً: مسابقه طراحی رابط کاربری ۱۴۰۵" />
          </OceanField>
          <OceanField label="توضیحات">
            <OceanTextarea rows={2} value={cDesc} onChange={(e) => setCDesc(e.target.value)} />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="نام رشته اولیه">
              <OceanInput value={cCatName} onChange={(e) => setCCatName(e.target.value)} />
            </OceanField>
            <OceanField label="نوع مشارکت">
              <OceanSelect
                value={cPartType}
                onChange={(e) =>
                  setCPartType(e.target.value as CompetitionRecord['participationType'])
                }
                options={[
                  { value: 'individual', label: 'فردی' },
                  { value: 'team', label: 'تیمی' },
                  { value: 'organization', label: 'سازمانی' },
                  { value: 'mixed', label: 'ترکیبی (فردی و تیمی)' },
                ]}
              />
            </OceanField>
          </div>
        </div>
      </OceanDialog>

      {/* Modal: Add Category */}
      <OceanDialog
        open={catOpen}
        onClose={() => setCatOpen(false)}
        title="افزودن رشته جدید به مسابقه"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setCatOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              onClick={() => {
                if (!selectedComp || !newCatName.trim()) return;
                addCompetitionCategory(selectedComp.id, {
                  name: newCatName.trim(),
                  description: newCatDesc.trim() || 'رشته تخصصی مسابقه',
                  eligibility: 'شرکت‌کنندگان تأییدشده',
                  capacity: 25,
                  maxEntriesPerParticipant: 1,
                  submissionRequirements: 'ارسال مستندات فنی و خلاصه طرح',
                  rankingRule: 'weighted_average',
                  criteria: [
                    { id: `cr_${Date.now()}_1`, title: 'نوآوری و اصالت ایده', description: '', maxScore: 100, weightPercent: 50 },
                    { id: `cr_${Date.now()}_2`, title: 'کیفیت اجرا و مستندسازی', description: '', maxScore: 100, weightPercent: 50 },
                  ],
                });
                setCatOpen(false);
                setNewCatName('');
                setNewCatDesc('');
              }}
            >
              افزودن رشته
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="نام رشته" required>
            <OceanInput value={newCatName} onChange={(e) => setNewCatName(e.target.value)} />
          </OceanField>
          <OceanField label="توضیحات رشته">
            <OceanTextarea rows={2} value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} />
          </OceanField>
        </div>
      </OceanDialog>

      {/* Modal: Submit Entry */}
      <OceanDialog
        open={entryOpen}
        onClose={() => setEntryOpen(false)}
        title="ارسال اثر مسابقه"
        description="اثر به یک ثبت‌نام تأییدشده متصل می‌شود و پیوست‌ها به‌صورت متادیتای امن ثبت می‌گردند."
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setEntryOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleSubmitEntry}>
              ثبت نهایی اثر
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="ثبت‌نام تأییدشده مرجع" required>
            <OceanSelect
              value={eRegId}
              onChange={(e) => setERegId(e.target.value)}
              options={
                approvedCompRegs.length > 0
                  ? approvedCompRegs.map((r) => {
                      const p = repo.participants.find((x) => x.id === r.participantId);
                      const t = r.teamId ? wsTeams.find((x) => x.id === r.teamId) : null;
                      return {
                        value: r.id,
                        label: t ? `تیم ${t.name} (${p?.fullName})` : p?.fullName ?? r.id,
                      };
                    })
                  : [{ value: '', label: 'ابتدا در ماژول ثبت‌نام یک شرکت‌کننده را تأیید کنید' }]
              }
            />
          </OceanField>
          <OceanField label="رشته مسابقه" required>
            <OceanSelect
              value={eCatId}
              onChange={(e) => setECatId(e.target.value)}
              options={(selectedComp?.categories ?? []).map((c) => ({ value: c.id, label: c.name }))}
            />
          </OceanField>
          <OceanField label="عنوان اثر" required>
            <OceanInput value={eTitle} onChange={(e) => setETitle(e.target.value)} placeholder="مثلاً: سامانه هوشمند مدیریت انرژی" />
          </OceanField>
          <OceanField label="خلاصه اثر">
            <OceanTextarea rows={2} value={eSummary} onChange={(e) => setESummary(e.target.value)} />
          </OceanField>
          <OceanField label="نام فایل پیوست (ذخیره‌سازی متادیتا)">
            <OceanInput dir="ltr" value={eFileName} onChange={(e) => setEFileName(e.target.value)} />
          </OceanField>
        </div>
      </OceanDialog>

      {/* Modal: Add Judge */}
      <OceanDialog
        open={judgeModalOpen}
        onClose={() => setJudgeModalOpen(false)}
        title="افزودن داور جدید"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setJudgeModalOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              onClick={() => {
                if (!selectedComp || !jName.trim()) return;
                addCompetitionJudge(selectedComp.id, {
                  name: jName.trim(),
                  email: jEmail.trim() || 'judge@tadbir.ir',
                  responsibility: jResp.trim(),
                  assignedCategoryIds: selectedComp.categories.map((c) => c.id),
                  assignedEntryIds: compEntries.slice(0, 1).map((e) => e.id),
                });
                setJudgeModalOpen(false);
                setJName('');
                setJEmail('');
              }}
            >
              ثبت داور
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="نام داور" required>
            <OceanInput value={jName} onChange={(e) => setJName(e.target.value)} />
          </OceanField>
          <OceanField label="ایمیل">
            <OceanInput dir="ltr" value={jEmail} onChange={(e) => setJEmail(e.target.value)} />
          </OceanField>
          <OceanField label="حوزه مسئولیت">
            <OceanInput value={jResp} onChange={(e) => setJResp(e.target.value)} />
          </OceanField>
        </div>
      </OceanDialog>

      {/* Modal: Authorized Manual Score Adjustment */}
      <OceanDialog
        open={Boolean(adjustEntry)}
        onClose={() => setAdjustEntry(null)}
        title="تعدیل مجاز امتیاز با ثبت دلیل مکتوب"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setAdjustEntry(null)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              disabled={!adjustReason.trim()}
              onClick={() => {
                if (!adjustEntry) return;
                const res = adjustEntryScore(adjustEntry.id, Number(adjustDelta) || 0, adjustReason);
                if (res.ok) setAdjustEntry(null);
              }}
            >
              ذخیره تعدیل
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="مقدار تعدیل (مثبت یا منفی)">
            <OceanInput type="number" step="0.5" value={adjustDelta} onChange={(e) => setAdjustDelta(e.target.value)} />
          </OceanField>
          <OceanField label="دلیل رسمی تعدیل (الزامی)" required>
            <OceanTextarea
              rows={2}
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              placeholder="مثلاً: امتیاز تشویقی ارائه دموی زنده یا کسر جریمه تأخیر ارسال"
            />
          </OceanField>
        </div>
      </OceanDialog>
    </PageSurface>
  );
};
