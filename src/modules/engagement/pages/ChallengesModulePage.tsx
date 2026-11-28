import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flag,
  Paperclip,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  UserPlus,
  XCircle,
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
import { computeChallengeProgress } from '../rules';
import { EngagementToolbar } from '../components/EngagementToolbar';
import { ChallengesV2SpecialistPanel } from '../v2/components/ChallengesV2Panels';
import type { ChallengeProgressMode, ChallengeRecord } from '../types';

const PROGRESS_MODE_LABELS: Record<ChallengeProgressMode, string> = {
  milestones: 'مبتنی بر مایلستون‌ها',
  activities: 'تعداد فعالیت‌ها',
  quantitative: 'مقدار عددی هدف',
  approved_evidence: 'مدارک تأییدشده توسط ناظر',
  duration: 'مدت استمرار',
  manual_review: 'ارزیابی دستی ناظر',
};

export const ChallengesModulePage: React.FC = () => {
  const { pushToast } = useTadbir();
  const {
    repo,
    wsChallenges,
    wsParticipations,
    wsProgressRecords,
    wsEvidences,
    wsTeams,
    canManageRole,
    canReviewRole,
    createChallenge,
    joinChallenge,
    recordChallengeProgress,
    submitChallengeEvidence,
    reviewChallengeEvidence,
    withdrawChallengeParticipation,
  } = useEngagement();

  const [selectedChallengeId, setSelectedChallengeId] = useState<string>(wsChallenges[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<string>('overview');

  // Create Challenge modal
  const [createOpen, setCreateOpen] = useState(false);
  const [chTitle, setChTitle] = useState('');
  const [chDesc, setChDesc] = useState('');
  const [chObj, setChObj] = useState('تکمیل ۳ مرحله کلیدی همراه با ارسال مدرک تأییدشده');
  const [chMode, setChMode] = useState<ChallengeProgressMode>('approved_evidence');
  const [chPartMode, setChPartMode] = useState<ChallengeRecord['participationMode']>('both');
  const [chReward, setChReward] = useState('گواهی تکمیل چالش + نشان طلایی');
  const [chRanking, setChRanking] = useState(false);

  // Join Challenge modal
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinParticipantId, setJoinParticipantId] = useState(repo.participants[0]?.id ?? '');
  const [joinTeamId, setJoinTeamId] = useState('');

  // Progress / Evidence forms
  const [activeParticipationId, setActiveParticipationId] = useState('');
  const [progMilestoneId, setProgMilestoneId] = useState('');
  const [progDelta, setProgDelta] = useState('1');
  const [progNote, setProgNote] = useState('');

  const [evMilestoneId, setEvMilestoneId] = useState('');
  const [evSummary, setEvSummary] = useState('');
  const [evFileName, setEvFileName] = useState('evidence-report.pdf');

  const selectedChallenge = useMemo(
    () => wsChallenges.find((c) => c.id === selectedChallengeId) ?? wsChallenges[0] ?? null,
    [wsChallenges, selectedChallengeId]
  );

  const challengeParticipations = useMemo(
    () =>
      selectedChallenge
        ? wsParticipations.filter((p) => p.challengeId === selectedChallenge.id)
        : [],
    [wsParticipations, selectedChallenge]
  );

  const challengeEvidences = useMemo(
    () =>
      selectedChallenge
        ? wsEvidences.filter((e) => e.challengeId === selectedChallenge.id)
        : [],
    [wsEvidences, selectedChallenge]
  );

  const activeParticipation = useMemo(
    () =>
      challengeParticipations.find((p) => p.id === activeParticipationId) ??
      challengeParticipations[0] ??
      null,
    [challengeParticipations, activeParticipationId]
  );

  const computedParticipations = useMemo(() => {
    if (!selectedChallenge) return [];
    return challengeParticipations.map((part) => {
      const calc = computeChallengeProgress({
        challenge: selectedChallenge,
        participation: part,
        progressRecords: wsProgressRecords,
        evidences: wsEvidences,
      });
      return { part, calc };
    });
  }, [selectedChallenge, challengeParticipations, wsProgressRecords, wsEvidences]);

  const handleCreateChallenge = () => {
    const res = createChallenge({
      title: chTitle,
      description: chDesc,
      objectives: chObj,
      startAt: new Date().toISOString().slice(0, 10),
      endAt: '2026-12-30',
      eligibility: 'عموم اعضا و تیم‌های فضای کاری',
      participationMode: chPartMode,
      registrationRequired: false,
      progressMode: chMode,
      targetQuantity: 2,
      quantityUnit: 'مرحله',
      completionThresholdPercent: 100,
      evidenceRequirements: 'ارسال مستند PDF یا گزارش اجرای هر مرحله جهت بررسی ناظر',
      rewardLabel: chReward,
      rankingEnabled: chRanking,
      milestones: [
        {
          title: 'مرحله اول: برنامه‌ریزی و شروع اجرا',
          description: 'تعریف برنامه عملیاتی و ثبت گزارش اولیه',
          order: 1,
          targetValue: 1,
          unit: 'مرحله',
          requiresEvidence: true,
          requiresApproval: true,
        },
        {
          title: 'مرحله دوم: تحویل خروجی نهایی',
          description: 'ارائه مستندات نهایی و بررسی توسط ناظر چالش',
          order: 2,
          targetValue: 1,
          unit: 'مرحله',
          requiresEvidence: true,
          requiresApproval: true,
        },
      ],
    });
    if (res.ok && res.id) {
      setSelectedChallengeId(res.id);
      setCreateOpen(false);
      setChTitle('');
      setChDesc('');
    } else if (!res.ok) {
      pushToast({ tone: 'warning', title: 'خطا در ساخت چالش', description: res.message });
    }
  };

  const challengeColumns: OceanColumn<ChallengeRecord>[] = [
    {
      id: 'title',
      label: 'عنوان چالش',
      sortable: true,
      sortValue: (c) => c.title,
      render: (c) => (
        <div>
          <p className="font-semibold text-[var(--ocean-ink)]">{c.title}</p>
          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] truncate max-w-[260px]">
            {c.objectives}
          </p>
        </div>
      ),
    },
    {
      id: 'mode',
      label: 'معیار پیشرفت',
      render: (c) => <span className="text-[12px]">{PROGRESS_MODE_LABELS[c.progressMode]}</span>,
    },
    {
      id: 'parts',
      label: 'شرکت‌کنندگان',
      render: (c) => (
        <span className="tabular-nums font-semibold">
          {toPersianDigits(wsParticipations.filter((p) => p.challengeId === c.id).length)}
        </span>
      ),
    },
    {
      id: 'ranking',
      label: 'نوع ارزیابی',
      render: (c) => (
        <OceanStatusBadge
          tone={c.rankingEnabled ? 'info' : 'neutral'}
          label={c.rankingEnabled ? 'تکمیل هدف + رتبه‌بندی' : 'مبتنی بر تکمیل هدف (بدون رتبه‌بندی)'}
        />
      ),
    },
    {
      id: 'ops',
      label: 'عملیات',
      align: 'left',
      render: (c) => (
        <OceanButton
          size="sm"
          variant={selectedChallenge?.id === c.id ? 'primary' : 'secondary'}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedChallengeId(c.id);
          }}
        >
          مدیریت
        </OceanButton>
      ),
    },
  ];

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow="ماژول مدیریت چالش‌ها و پایش هدفمند پیشرفت"
        title="چالش‌ها، مایلستون‌ها، ثبت پیشرفت، مدارک و بازبینی ناظر"
        subtitle="پایش مداوم تحقق اهداف در طول زمان بدون تحمیل مدل امتیازدهی مسابقه؛ مدارک بررسی‌نشده یا ردشده هرگز در درصد پیشرفت تأییدشده محاسبه نمی‌شوند."
        actions={
          <OceanButton
            variant="primary"
            icon={<Flag className="w-4 h-4" />}
            disabled={!canManageRole}
            onClick={() => setCreateOpen(true)}
          >
            ایجاد چالش جدید
          </OceanButton>
        }
      />

      <EngagementToolbar moduleLabel="مدیریت چالش‌ها" />

      <OceanWidget>
        <OceanDataTable
          tableId="engagement-challenges-list"
          rows={wsChallenges}
          columns={challengeColumns}
          searchPlaceholder="جستجو در عنوان یا هدف چالش..."
          searchPredicate={(c, q) =>
            c.title.toLowerCase().includes(q) || c.objectives.toLowerCase().includes(q)
          }
          onRowClick={(c) => setSelectedChallengeId(c.id)}
          enableViewConfig={false}
        />
      </OceanWidget>

      {selectedChallenge ? (
        <OceanWidget className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[var(--ocean-border-subtle)]">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[16px] font-bold text-[var(--ocean-ink)]">
                  {selectedChallenge.title}
                </h2>
                <OceanStatusBadge
                  tone="info"
                  label={PROGRESS_MODE_LABELS[selectedChallenge.progressMode]}
                />
                <OceanStatusBadge
                  tone="success"
                  label={`پاداش تکمیل: ${selectedChallenge.rewardLabel}`}
                />
              </div>
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)] mt-1">
                {selectedChallenge.objectives} · آستانه تکمیل:{' '}
                {toPersianDigits(selectedChallenge.completionThresholdPercent)}٪
              </p>
            </div>

            <OceanButton
              size="sm"
              variant="primary"
              icon={<UserPlus className="w-3.5 h-3.5" />}
              onClick={() => setJoinOpen(true)}
            >
              پیوستن به چالش
            </OceanButton>
          </div>

          <OceanSegmentedTabs
            activeId={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'overview', label: 'مایلستون‌ها و مشارکت‌کنندگان', count: challengeParticipations.length },
              { id: 'progress', label: 'ثبت پیشرفت و ارسال مدرک' },
              {
                id: 'review',
                label: 'صف بازبینی مدارک ناظر',
                count: challengeEvidences.filter((e) => e.reviewStatus === 'pending').length,
              },
              { id: 'v2_specialist', label: 'پیش‌نیازها، بازنگری، نشان‌ها و پیوندها' },
            ]}
          />

          {/* TAB 1: Milestones & Live Progress */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {selectedChallenge.milestones.map((ms) => (
                  <OceanPanel key={ms.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[13px] text-[var(--ocean-ink)] flex items-center gap-1.5">
                        <Target className="w-4 h-4 text-[var(--ocean-primary)]" />
                        {ms.title}
                      </span>
                      <span className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums whitespace-nowrap shrink-0">
                        گام {toPersianDigits(ms.order)}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--ocean-ink-secondary)]">{ms.description}</p>
                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                      {ms.requiresEvidence && <OceanStatusBadge tone="info" label="نیازمند مدرک" />}
                      {ms.requiresApproval && <OceanStatusBadge tone="warning" label="نیازمند تأیید ناظر" />}
                    </div>
                  </OceanPanel>
                ))}
              </div>

              <div className="space-y-2.5">
                <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                  وضعیت پیشرفت واقعی شرکت‌کنندگان
                  {selectedChallenge.rankingEnabled ? ' (مرتب‌شده بر اساس درصد پیشرفت)' : ''}
                </h3>

                {computedParticipations.length === 0 ? (
                  <OceanEmptyState
                    title="هنوز کسی به این چالش نپیوسته است"
                    description="با دکمه «پیوستن به چالش» شرکت‌کننده یا تیم جدیدی اضافه کنید."
                  />
                ) : (
                  (selectedChallenge.rankingEnabled
                    ? [...computedParticipations].sort(
                        (a, b) => b.calc.completionPercent - a.calc.completionPercent
                      )
                    : computedParticipations
                  ).map(({ part, calc }, idx) => {
                    const p = repo.participants.find((x) => x.id === part.participantId);
                    const t = part.teamId ? wsTeams.find((x) => x.id === part.teamId) : null;
                    return (
                      <OceanPanel key={part.id} className="space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            {selectedChallenge.rankingEnabled && (
                              <span className="px-2 py-0.5 rounded-[8px] bg-[var(--ocean-primary)]/10 text-[var(--ocean-primary)] font-bold text-[12px] tabular-nums">
                                #{toPersianDigits(idx + 1)}
                              </span>
                            )}
                            <p className="font-bold text-[14px] text-[var(--ocean-ink)]">
                              {t ? `تیم ${t.name} (${p?.fullName})` : p?.fullName ?? part.participantId}
                            </p>
                            <OceanStatusBadge
                              tone={
                                calc.isCompletedByRules
                                  ? 'success'
                                  : part.status === 'withdrawn'
                                    ? 'danger'
                                    : 'info'
                              }
                              label={
                                calc.isCompletedByRules
                                  ? 'تکمیل‌شده (موفق)'
                                  : part.status === 'withdrawn'
                                    ? 'انصراف‌داده'
                                    : 'در حال انجام'
                              }
                            />
                            {calc.pendingEvidenceCount > 0 && (
                              <OceanStatusBadge
                                tone="warning"
                                label={`${toPersianDigits(calc.pendingEvidenceCount)} مدرک در انتظار تأیید ناظر`}
                              />
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-bold text-[var(--ocean-primary)] tabular-nums">
                              {toPersianDigits(calc.completionPercent)}٪
                            </span>
                            {part.status !== 'withdrawn' && (
                              <OceanButton
                                size="sm"
                                variant="ghost"
                                onClick={() => withdrawChallengeParticipation(part.id)}
                              >
                                انصراف
                              </OceanButton>
                            )}
                          </div>
                        </div>

                        <div className="h-2.5 rounded-full bg-[var(--ocean-border-subtle)] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              calc.isCompletedByRules ? 'bg-emerald-500' : 'bg-[var(--ocean-primary)]'
                            }`}
                            style={{ width: `${calc.completionPercent}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between flex-wrap gap-2 text-[12px] text-[var(--ocean-ink-muted)]">
                          <span>
                            مایلستون‌های تأییدشده: {toPersianDigits(calc.completedMilestoneIds.length)} از{' '}
                            {toPersianDigits(selectedChallenge.milestones.length)} · مقدار تأییدشده:{' '}
                            {toPersianDigits(calc.approvedQuantity)} {selectedChallenge.quantityUnit}
                          </span>
                          {part.achievements.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                              <Sparkles className="w-3.5 h-3.5" />
                              دستاورد: {part.achievements.join(' · ')}
                            </span>
                          )}
                        </div>
                      </OceanPanel>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Log Progress & Submit Evidence */}
          {activeTab === 'progress' && (
            <div className="space-y-4">
              {challengeParticipations.length === 0 ? (
                <OceanEmptyState
                  title="مشارکت‌کننده‌ای وجود ندارد"
                  description="ابتدا یک شرکت‌کننده یا تیم را به این چالش اضافه کنید."
                />
              ) : (
                <>
                  <OceanField label="انتخاب مشارکت‌کننده فعال">
                    <OceanSelect
                      value={activeParticipation?.id ?? ''}
                      onChange={(e) => setActiveParticipationId(e.target.value)}
                      options={challengeParticipations.map((part) => {
                        const p = repo.participants.find((x) => x.id === part.participantId);
                        const t = part.teamId ? wsTeams.find((x) => x.id === part.teamId) : null;
                        return {
                          value: part.id,
                          label: t ? `تیم ${t.name} (${p?.fullName})` : p?.fullName ?? part.id,
                        };
                      })}
                    />
                  </OceanField>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Record Quantitative / Activity Progress */}
                    <OceanPanel className="space-y-3">
                      <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4 text-[var(--ocean-primary)]" />
                        ثبت گزارش پیشرفت عددی / فعالیت
                      </h3>
                      <OceanField label="مایلستون مرتبط (اختیاری)">
                        <OceanSelect
                          value={progMilestoneId}
                          onChange={(e) => setProgMilestoneId(e.target.value)}
                          options={[
                            { value: '', label: 'پیشرفت کلی چالش' },
                            ...selectedChallenge.milestones.map((m) => ({
                              value: m.id,
                              label: m.title,
                            })),
                          ]}
                        />
                      </OceanField>
                      <OceanField label={`مقدار افزوده‌شده (${selectedChallenge.quantityUnit})`}>
                        <OceanInput
                          type="number"
                          min={1}
                          value={progDelta}
                          onChange={(e) => setProgDelta(e.target.value)}
                        />
                      </OceanField>
                      <OceanField label="توضیح فعالیت انجام‌شده">
                        <OceanTextarea
                          rows={2}
                          value={progNote}
                          onChange={(e) => setProgNote(e.target.value)}
                          placeholder="خلاصه اقدام انجام‌شده..."
                        />
                      </OceanField>
                      <OceanButton
                        variant="secondary"
                        disabled={!activeParticipation}
                        onClick={() => {
                          if (!activeParticipation) return;
                          const res = recordChallengeProgress({
                            participationId: activeParticipation.id,
                            milestoneId: progMilestoneId || null,
                            valueDelta: Math.max(1, Number(progDelta) || 1),
                            note: progNote.trim() || 'ثبت گام پیشرفت',
                          });
                          if (res.ok) setProgNote('');
                        }}
                      >
                        ثبت پیشرفت
                      </OceanButton>
                    </OceanPanel>

                    {/* Submit Milestone Evidence (Requires Supervisor Review) */}
                    <OceanPanel className="space-y-3">
                      <h3 className="text-[14px] font-bold text-[var(--ocean-ink)] flex items-center gap-1.5">
                        <Paperclip className="w-4 h-4 text-[var(--ocean-primary)]" />
                        ارسال مدرک مایلستون برای بازبینی ناظر
                      </h3>
                      <p className="text-[12px] text-[var(--ocean-ink-muted)]">
                        مدارک ارسالی در وضعیت «در انتظار بررسی» ذخیره می‌شوند و تا قبل از تأیید ناظر، به درصد پیشرفت تأییدشده اضافه نخواهند شد.
                      </p>
                      <OceanField label="مایلستون هدف" required>
                        <OceanSelect
                          value={evMilestoneId || selectedChallenge.milestones[0]?.id || ''}
                          onChange={(e) => setEvMilestoneId(e.target.value)}
                          options={selectedChallenge.milestones.map((m) => ({
                            value: m.id,
                            label: m.title,
                          }))}
                        />
                      </OceanField>
                      <OceanField label="شرح مدرک ارسالی" required>
                        <OceanTextarea
                          rows={2}
                          value={evSummary}
                          onChange={(e) => setEvSummary(e.target.value)}
                          placeholder="توضیح خروجی و شواهد تحقق مایلستون..."
                        />
                      </OceanField>
                      <OceanField label="نام فایل مدرک (متادیتای پیوست)">
                        <OceanInput
                          dir="ltr"
                          value={evFileName}
                          onChange={(e) => setEvFileName(e.target.value)}
                        />
                      </OceanField>
                      <OceanButton
                        variant="primary"
                        disabled={!activeParticipation}
                        onClick={() => {
                          if (!activeParticipation) return;
                          const msId = evMilestoneId || selectedChallenge.milestones[0]?.id;
                          if (!msId) return;
                          const res = submitChallengeEvidence({
                            participationId: activeParticipation.id,
                            milestoneId: msId,
                            summary: evSummary.trim() || 'مستندات تکمیل مایلستون',
                            fileName: evFileName.trim() || 'milestone-proof.pdf',
                            sizeKb: 420,
                          });
                          if (res.ok) setEvSummary('');
                        }}
                      >
                        ارسال مدرک برای بررسی ناظر
                      </OceanButton>
                    </OceanPanel>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: Supervisor Evidence Review Queue */}
          {activeTab === 'review' && (
            <div className="space-y-3">
              {challengeEvidences.length === 0 ? (
                <OceanEmptyState
                  title="مدرکی برای بررسی ارسال نشده است"
                  description="پس از ارسال مدارک مایلستون‌ها توسط شرکت‌کنندگان، صف بازبینی در اینجا نمایش داده می‌شود."
                />
              ) : (
                challengeEvidences.map((ev) => {
                  const part = challengeParticipations.find((p) => p.id === ev.participationId);
                  const person = part
                    ? repo.participants.find((x) => x.id === part.participantId)
                    : null;
                  const ms = selectedChallenge.milestones.find((m) => m.id === ev.milestoneId);
                  return (
                    <OceanPanel key={ev.id} className="space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-[13.5px] text-[var(--ocean-ink)]">
                              {person?.fullName ?? 'شرکت‌کننده'} — {ms?.title ?? 'مایلستون'}
                            </p>
                            <OceanStatusBadge
                              tone={
                                ev.reviewStatus === 'approved'
                                  ? 'success'
                                  : ev.reviewStatus === 'rejected'
                                    ? 'danger'
                                    : 'warning'
                              }
                              label={
                                ev.reviewStatus === 'approved'
                                  ? 'تأییدشده (لحاظ در پیشرفت)'
                                  : ev.reviewStatus === 'rejected'
                                    ? 'ردشده (بدون اثر در پیشرفت)'
                                    : 'در انتظار بازبینی ناظر'
                              }
                            />
                          </div>
                          <p className="text-[12.5px] text-[var(--ocean-ink-secondary)] mt-1">
                            {ev.summary}
                          </p>
                          <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                            پیوست: <span dir="ltr">{ev.attachment.fileName}</span> (
                            {toPersianDigits(ev.attachment.sizeKb)} KB) · تاریخ ارسال:{' '}
                            {toPersianDigits(ev.submittedAt)}
                            {ev.reviewNote ? ` · یادداشت ناظر: ${ev.reviewNote}` : ''}
                          </p>
                        </div>

                        {canReviewRole && ev.reviewStatus === 'pending' && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <OceanButton
                              size="sm"
                              variant="primary"
                              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              onClick={() =>
                                reviewChallengeEvidence(
                                  ev.id,
                                  'approved',
                                  'مدرک بررسی و تأیید شد؛ درصد پیشرفت بروزرسانی گردید.'
                                )
                              }
                            >
                              تأیید مدرک
                            </OceanButton>
                            <OceanButton
                              size="sm"
                              variant="secondary"
                              icon={<XCircle className="w-3.5 h-3.5 text-rose-600" />}
                              onClick={() =>
                                reviewChallengeEvidence(
                                  ev.id,
                                  'rejected',
                                  'مستندات ناقص است و در پیشرفت لحاظ نشد.'
                                )
                              }
                            >
                              رد مدرک
                            </OceanButton>
                          </div>
                        )}
                      </div>
                    </OceanPanel>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 4: Challenges 2.0 Specialist */}
          {activeTab === 'v2_specialist' && (
            <ChallengesV2SpecialistPanel activeChallengeId={selectedChallenge.id} />
          )}
        </OceanWidget>
      ) : (
        <OceanEmptyState
          title="چالشی در این فضای کاری ثبت نشده است"
          description="یک چالش جدید با مایلستون‌ها و قوانین تکمیل تعریف کنید."
        />
      )}

      {/* Modal: Create Challenge */}
      <OceanDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ایجاد چالش جدید"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setCreateOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton variant="primary" onClick={handleCreateChallenge}>
              ایجاد چالش
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="عنوان چالش" required>
            <OceanInput
              value={chTitle}
              onChange={(e) => setChTitle(e.target.value)}
              placeholder="مثلاً: چالش ۳۰ روزه بهینه‌سازی فرآیندهای تیمی"
            />
          </OceanField>
          <OceanField label="توضیحات">
            <OceanTextarea rows={2} value={chDesc} onChange={(e) => setChDesc(e.target.value)} />
          </OceanField>
          <OceanField label="اهداف کلیدی چالش">
            <OceanInput value={chObj} onChange={(e) => setChObj(e.target.value)} />
          </OceanField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <OceanField label="الگوی محاسبه پیشرفت">
              <OceanSelect
                value={chMode}
                onChange={(e) => setChMode(e.target.value as ChallengeProgressMode)}
                options={Object.entries(PROGRESS_MODE_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </OceanField>
            <OceanField label="شیوه مشارکت">
              <OceanSelect
                value={chPartMode}
                onChange={(e) =>
                  setChPartMode(e.target.value as ChallengeRecord['participationMode'])
                }
                options={[
                  { value: 'individual', label: 'فردی' },
                  { value: 'team', label: 'تیمی' },
                  { value: 'both', label: 'فردی و تیمی' },
                ]}
              />
            </OceanField>
          </div>
          <OceanField label="پاداش / گواهی تکمیل">
            <OceanInput value={chReward} onChange={(e) => setChReward(e.target.value)} />
          </OceanField>
          <label className="flex items-center gap-2 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              checked={chRanking}
              onChange={(e) => setChRanking(e.target.checked)}
              className="accent-[var(--ocean-primary)]"
            />
            فعال‌سازی رتبه‌بندی اختیاری (در حالت پیش‌فرض چالش صرفاً هدف‌محور است)
          </label>
        </div>
      </OceanDialog>

      {/* Modal: Join Challenge */}
      <OceanDialog
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="پیوستن شرکت‌کننده یا تیم به چالش"
        footer={
          <>
            <OceanButton variant="secondary" onClick={() => setJoinOpen(false)}>
              انصراف
            </OceanButton>
            <OceanButton
              variant="primary"
              onClick={() => {
                if (!selectedChallenge) return;
                const res = joinChallenge({
                  challengeId: selectedChallenge.id,
                  participantId: joinParticipantId,
                  teamId: joinTeamId || undefined,
                });
                if (res.ok) setJoinOpen(false);
                else pushToast({ tone: 'warning', title: 'خطا در پیوستن', description: res.message });
              }}
            >
              تأیید و پیوستن
            </OceanButton>
          </>
        }
      >
        <div className="space-y-3">
          <OceanField label="شرکت‌کننده" required>
            <OceanSelect
              value={joinParticipantId}
              onChange={(e) => setJoinParticipantId(e.target.value)}
              options={repo.participants.map((p) => ({ value: p.id, label: p.fullName }))}
            />
          </OceanField>
          {selectedChallenge && selectedChallenge.participationMode !== 'individual' && (
            <OceanField label="تیم مرتبط (اختیاری)">
              <OceanSelect
                value={joinTeamId}
                onChange={(e) => setJoinTeamId(e.target.value)}
                options={[
                  { value: '', label: 'مشارکت فردی' },
                  ...wsTeams.map((t) => ({ value: t.id, label: t.name })),
                ]}
              />
            </OceanField>
          )}
        </div>
      </OceanDialog>
    </PageSurface>
  );
};
