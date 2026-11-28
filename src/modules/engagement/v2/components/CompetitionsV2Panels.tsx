/* ==================== Competitions 2.0 Specialist Panels ==================== */
/* Entry Screening, Multi-Round Stages & Advancement, Judge Conflict of Interest Declarations,
   Tie-Breaker Rankings, Immutable Result Snapshots & Appeals Revision Workflow */

import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  FastForward,
  Gavel,
  Scale,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSelect,
  OceanStatusBadge,
} from '../../../../shared/ocean-ui/OceanPrimitives';
import { useEngagement } from '../../EngagementContext';
import { useEngagementV2 } from '../useEngagementV2';
import { toPersianDigits } from '../../../../core/logic/platformRules';
import type { CompetitionRound, CompetitionRoundStage, JudgeConflictDeclaration } from '../types';

export const CompetitionsV2SpecialistPanel: React.FC<{ activeCompetitionId?: string }> = ({
  activeCompetitionId,
}) => {
  const { wsCompetitions, wsEntries, wsEvaluations, repo } = useEngagement();
  const v2 = useEngagementV2();

  const [compId, setCompId] = useState(activeCompetitionId || wsCompetitions[0]?.id || '');
  const comp = useMemo(
    () => wsCompetitions.find((c) => c.id === compId) ?? wsCompetitions[0] ?? null,
    [wsCompetitions, compId]
  );

  // Round creation draft
  const [roundName, setRoundName] = useState('');
  const [roundStage, setRoundStage] = useState<CompetitionRoundStage>('preliminary');
  const [advPolicy, setAdvPolicy] = useState<CompetitionRound['advancementPolicy']>('top_n');
  const [tiePolicy, setTiePolicy] = useState<CompetitionRound['tieBreakerPolicy']>('highest_first_criterion');

  // Judge Conflict draft
  const [coiJudgeId, setCoiJudgeId] = useState(comp?.judges[0]?.id ?? '');
  const [coiEntryId, setCoiEntryId] = useState('');
  const [coiReason, setCoiReason] = useState('');

  // Appeal draft
  const [appealEntryId, setAppealEntryId] = useState('');
  const [appealReason, setAppealReason] = useState('');
  const [appealDecisionNote, setAppealDecisionNote] = useState('');

  const compEntries = useMemo(
    () => (comp ? wsEntries.filter((e) => e.competitionId === comp.id) : []),
    [wsEntries, comp]
  );
  const compRounds = useMemo(
    () => (comp ? v2.wsCompetitionRounds.filter((r) => r.competitionId === comp.id).sort((a, b) => a.order - b.order) : []),
    [v2.wsCompetitionRounds, comp]
  );
  const compConflicts = useMemo(
    () => (comp ? v2.wsJudgeConflicts.filter((c) => c.competitionId === comp.id) : []),
    [v2.wsJudgeConflicts, comp]
  );
  const compSnapshots = useMemo(
    () => (comp ? v2.wsResultSnapshots.filter((s) => s.competitionId === comp.id) : []),
    [v2.wsResultSnapshots, comp]
  );
  const compAppeals = useMemo(
    () => (comp ? v2.wsAppeals.filter((a) => a.competitionId === comp.id) : []),
    [v2.wsAppeals, comp]
  );

  if (!comp) return null;

  const firstCategory = comp.categories[0];

  return (
    <div className="space-y-5">
      {/* Selector & Multi-Round Pipeline */}
      <OceanPanel
        title="مراحل چنددوره‌ای داوری، صعود و انتشار اسنپ‌شات تغییرناپذیر نتایج"
        subtitle="تعریف مراحل مقدماتی/نیمه‌نهایی/نهایی، سیاست شکست تساوی (Tie-Breaker) و انتشار نسخه‌دار نتایج رسمی."
        actions={
          <OceanSelect
            value={comp.id}
            onValueChange={setCompId}
            options={wsCompetitions.map((c) => ({ value: c.id, label: c.title }))}
            className="w-72"
          />
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-2.5 rounded-xl p-3.5 border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-elevated)]">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">ایجاد مرحله جدید داوری</h4>
            <OceanInput value={roundName} onChange={(e) => setRoundName(e.target.value)} placeholder="عنوان مرحله (مثلاً: نیمه‌نهایی)" />
            <div className="grid grid-cols-2 gap-2">
              <OceanSelect
                value={roundStage}
                onValueChange={(v) => setRoundStage(v as CompetitionRoundStage)}
                options={[
                  { value: 'initial_screening', label: 'غربالگری اولیه' },
                  { value: 'preliminary', label: 'مقدماتی' },
                  { value: 'semifinal', label: 'نیمه‌نهایی' },
                  { value: 'final', label: 'نهایی' },
                ]}
              />
              <OceanSelect
                value={advPolicy}
                onValueChange={(v) => setAdvPolicy(v as CompetitionRound['advancementPolicy'])}
                options={[
                  { value: 'top_n', label: 'صعود N اثر برتر' },
                  { value: 'min_score', label: 'حدنصاب امتیاز' },
                  { value: 'manual', label: 'انتخاب دستی' },
                ]}
              />
            </div>
            <OceanField label="سیاست شکست تساوی (Tie-Breaker)">
              <OceanSelect
                value={tiePolicy}
                onValueChange={(v) => setTiePolicy(v as CompetitionRound['tieBreakerPolicy'])}
                options={[
                  { value: 'highest_first_criterion', label: 'امتیاز بالاتر در معیار نخست' },
                  { value: 'most_evaluations', label: 'تعداد ارزیابی بیشتر' },
                  { value: 'shared_rank', label: 'رتبه مشترک (Shared Rank)' },
                ]}
              />
            </OceanField>
            <OceanButton
              size="sm"
              variant="primary"
              className="w-full"
              icon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!roundName.trim()) return;
                v2.createCompetitionRound({
                  competitionId: comp.id,
                  categoryId: firstCategory?.id ?? null,
                  name: roundName.trim(),
                  stage: roundStage,
                  advancementPolicy: advPolicy,
                  advancementTopN: 3,
                  advancementMinScore: 75,
                  tieBreakerPolicy: tiePolicy,
                  minEvaluationsRequired: 1,
                });
                setRoundName('');
              }}
            >
              ثبت مرحله داوری
            </OceanButton>
          </div>

          <div className="lg:col-span-7 space-y-2.5">
            {compRounds.map((rnd, idx) => {
              const nextRound = compRounds[idx + 1];
              const roundEvalIds = new Set(
                v2.wsRoundEvalLinks.filter((l) => l.roundId === rnd.id).map((l) => l.evaluationId)
              );
              const previewRankings = firstCategory
                ? v2.computeRoundRankingsWithTieBreak({
                    competition: comp,
                    category: firstCategory,
                    round: rnd,
                    entries: compEntries,
                    evaluations: wsEvaluations,
                    roundEvaluationIds: roundEvalIds.size > 0 ? roundEvalIds : undefined,
                    declaredConflicts: compConflicts,
                  })
                : [];
              return (
                <div key={rnd.id} className="rounded-xl p-3.5 border border-[var(--ocean-border-subtle)] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">
                        دور {toPersianDigits(rnd.order)}: {rnd.name}
                      </p>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        سیاست صعود: {rnd.advancementPolicy} • شکست تساوی: {rnd.tieBreakerPolicy}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <OceanStatusBadge tone={rnd.status === 'published' ? 'success' : 'info'} label={rnd.status} />
                      {nextRound && (
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          icon={<FastForward className="w-3.5 h-3.5" />}
                          onClick={() => v2.advanceRoundEntries(rnd.id, nextRound.id)}
                        >
                          صعود به {nextRound.name}
                        </OceanButton>
                      )}
                      {firstCategory && (
                        <OceanButton
                          size="sm"
                          variant="primary"
                          icon={<Award className="w-3.5 h-3.5" />}
                          onClick={() => v2.publishImmutableResultSnapshot(comp.id, firstCategory.id, rnd.id)}
                        >
                          انتشار رسمی نتایج
                        </OceanButton>
                      )}
                    </div>
                  </div>
                  {previewRankings.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {previewRankings.map((rk) => (
                        <div key={rk.entryId} className="rounded-lg px-3 py-2 bg-[var(--ocean-surface-elevated)] text-[12px] flex items-center justify-between tabular-nums">
                          <span>
                            <strong>#{toPersianDigits(rk.rank)}</strong> {rk.entryTitle}
                          </span>
                          <span className="font-bold text-[var(--ocean-primary)]">{toPersianDigits(rk.finalScore)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </OceanPanel>

      {/* Screening & Judge Conflict of Interest Blocker */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <OceanPanel title="غربالگری اولیه آثار (Entry Screening)">
          <div className="space-y-2.5">
            {compEntries.map((en) => {
              const lastScreen = v2.wsEntryScreenings.find((s) => s.entryId === en.id);
              return (
                <div key={en.id} className="rounded-xl p-3 border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">{en.title}</p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                      وضعیت: {en.status} {lastScreen ? `• آخرین بررسی: ${lastScreen.decision}` : ''}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <OceanButton
                      size="sm"
                      variant="secondary"
                      icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                      onClick={() => v2.screenCompetitionEntry(comp.id, en.id, 'eligible', 'تأیید صلاحیت در غربالگری اولیه')}
                    >
                      واجد شرایط
                    </OceanButton>
                    <OceanButton
                      size="sm"
                      variant="ghost"
                      onClick={() => v2.screenCompetitionEntry(comp.id, en.id, 'changes_requested', 'نیاز به تکمیل مستندات')}
                    >
                      نقص مدرک
                    </OceanButton>
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        <OceanPanel title="اعلام و مسدودسازی تعارض منافع داوران (COI Blocker)">
          <div className="space-y-2.5 mb-3">
            <div className="grid grid-cols-2 gap-2">
              <OceanSelect
                value={coiJudgeId || comp.judges[0]?.id || ''}
                onValueChange={setCoiJudgeId}
                options={comp.judges.map((j) => ({ value: j.id, label: j.name }))}
              />
              <OceanSelect
                value={coiEntryId || compEntries[0]?.id || ''}
                onValueChange={setCoiEntryId}
                options={compEntries.map((e) => ({ value: e.id, label: e.title }))}
              />
            </div>
            <div className="flex gap-2">
              <OceanInput value={coiReason} onChange={(e) => setCoiReason(e.target.value)} placeholder="دلیل تعارض منافع (همکاری قبلی، عضویت تیم...)" />
              <OceanButton
                size="sm"
                variant="secondary"
                icon={<ShieldAlert className="w-3.5 h-3.5" />}
                onClick={() => {
                  const jid = coiJudgeId || comp.judges[0]?.id;
                  const eid = coiEntryId || compEntries[0]?.id;
                  if (!jid || !eid) return;
                  v2.declareJudgeConflict({
                    competitionId: comp.id,
                    judgeId: jid,
                    entryId: eid,
                    reasonType: 'manual_declared' as JudgeConflictDeclaration['reasonType'],
                    reasonDetail: coiReason.trim() || 'اعلام تعارض منافع توسط مدیر مسابقه',
                  });
                  setCoiReason('');
                }}
              >
                مسدودسازی
              </OceanButton>
            </div>
          </div>
          <div className="space-y-2">
            {compConflicts.map((c) => {
              const j = comp.judges.find((jg) => jg.id === c.judgeId);
              const e = compEntries.find((en) => en.id === c.entryId);
              return (
                <div key={c.id} className="rounded-xl p-2.5 border border-amber-200 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20 text-[12px] flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[var(--ocean-ink)]">
                      داور {j?.name ?? c.judgeId} ⛔ اثر {e?.title ?? c.entryId}
                    </p>
                    <p className="text-[var(--ocean-ink-muted)]">{c.reasonDetail}</p>
                  </div>
                  <OceanStatusBadge tone="danger" label="مسدود فعال" />
                </div>
              );
            })}
          </div>
        </OceanPanel>
      </div>

      {/* Immutable Snapshots & Appeals Revision History */}
      <OceanPanel
        title="تاریخچه اسنپ‌شات‌های تغییرناپذیر نتایج و رسیدگی به اعتراضات (Appeals & Revisions)"
        subtitle="پذیرش اعتراض هرگز نسخه قبلی نتایج را پاک نمی‌کند؛ بلکه نسخه اصلاحی جدید (Revision N+1) با پیوند به نسخه پیشین ثبت می‌شود."
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-2.5">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">ثبت اعتراض جدید شرکت‌کننده</h4>
            <OceanSelect
              value={appealEntryId || compEntries[0]?.id || ''}
              onValueChange={setAppealEntryId}
              options={compEntries.map((e) => ({ value: e.id, label: e.title }))}
            />
            <OceanInput value={appealReason} onChange={(e) => setAppealReason(e.target.value)} placeholder="شرح اعتراض به امتیاز یا رتبه‌بندی..." />
            <OceanButton
              size="sm"
              variant="secondary"
              icon={<Scale className="w-3.5 h-3.5" />}
              onClick={() => {
                const targetEntry = compEntries.find((e) => e.id === (appealEntryId || compEntries[0]?.id));
                if (!targetEntry || !appealReason.trim()) return;
                v2.submitCompetitionAppeal({
                  competitionId: comp.id,
                  categoryId: targetEntry.categoryId,
                  entryId: targetEntry.id,
                  participantId: targetEntry.participantId,
                  challengedSnapshotId: compSnapshots[0]?.id ?? null,
                  reason: appealReason.trim(),
                });
                setAppealReason('');
              }}
            >
              ثبت اعتراض
            </OceanButton>

            {compAppeals.length > 0 && (
              <div className="space-y-2 pt-2">
                <OceanInput
                  value={appealDecisionNote}
                  onChange={(e) => setAppealDecisionNote(e.target.value)}
                  placeholder="یادداشت رای هیئت بازبینی..."
                />
                {compAppeals.map((ap) => (
                  <div key={ap.id} className="rounded-xl p-3 border border-[var(--ocean-border-subtle)] text-[12px] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{ap.reason}</span>
                      <OceanStatusBadge tone={ap.status === 'amended' ? 'success' : ap.status === 'dismissed' ? 'neutral' : 'warning'} label={ap.status} />
                    </div>
                    {ap.status === 'submitted' && (
                      <div className="flex gap-1.5">
                        <OceanButton
                          size="sm"
                          variant="primary"
                          icon={<Gavel className="w-3.5 h-3.5" />}
                          onClick={() =>
                            v2.decideCompetitionAppeal(ap.id, 'amended', appealDecisionNote || 'تعدیل امتیاز پس از بازبینی', 3)
                          }
                        >
                          پذیرش و صدور نسخه اصلاحی
                        </OceanButton>
                        <OceanButton
                          size="sm"
                          variant="ghost"
                          onClick={() => v2.decideCompetitionAppeal(ap.id, 'dismissed', appealDecisionNote || 'رد اعتراض پس از بررسی')}
                        >
                          رد اعتراض
                        </OceanButton>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-2.5">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">
              نسخه‌های رسمی منتشرشده ({toPersianDigits(compSnapshots.length)})
            </h4>
            {compSnapshots.length === 0 ? (
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)] py-4">
                هنوز اسنپ‌شات رسمی منتشر نشده است. از بخش مراحل بالا دکمه «انتشار رسمی نتایج» را بزنید.
              </p>
            ) : (
              compSnapshots.map((snap) => (
                <div key={snap.id} className="rounded-xl p-3.5 border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-elevated)] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-[var(--ocean-ink)]">
                      اسنپ‌شات نسخه {toPersianDigits(snap.revisionNumber)} — {snap.publishedAt}
                    </span>
                    <OceanStatusBadge tone="emerald" label={`تأیید: ${snap.approvedByName}`} />
                  </div>
                  {snap.revisionReason && (
                    <p className="text-[12px] text-amber-700 dark:text-amber-300">{snap.revisionReason}</p>
                  )}
                  <div className="space-y-1">
                    {snap.rankings.map((r) => (
                      <div key={r.entryId} className="flex items-center justify-between text-[12px] tabular-nums">
                        <span>
                          رتبه {toPersianDigits(r.rank)}: {r.entryTitle} {r.awardLabel ? `(${r.awardLabel})` : ''}
                        </span>
                        <span className="font-bold">{toPersianDigits(r.finalScore)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </OceanPanel>
    </div>
  );
};
