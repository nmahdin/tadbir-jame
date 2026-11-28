/* ==================== Challenges 2.0 Specialist Panels ==================== */
/* Milestone Prerequisites (Cycle-Guarded) & Weights, Evidence Revision Resubmission,
   Idempotent Achievement Awards, Optional Leaderboard & Cross-Module Link Registry */

import React, { useMemo, useState } from 'react';
import { Award, GitCommitVertical, Link2, Lock, Plus, RefreshCcw, Trophy } from 'lucide-react';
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
import type { DomainModuleName } from '../types';

export const ChallengesV2SpecialistPanel: React.FC<{ activeChallengeId?: string }> = ({
  activeChallengeId,
}) => {
  const { wsChallenges, wsParticipations, wsProgressRecords, wsEvidences, wsEvents, wsForms, repo } =
    useEngagement();
  const v2 = useEngagementV2();

  const [challengeId, setChallengeId] = useState(activeChallengeId || wsChallenges[0]?.id || '');
  const challenge = useMemo(
    () => wsChallenges.find((c) => c.id === challengeId) ?? wsChallenges[0] ?? null,
    [wsChallenges, challengeId]
  );

  // Evidence resubmission draft
  const [resubmitSummary, setResubmitSummary] = useState('');
  const [resubmitFile, setResubmitFile] = useState('revised-evidence-v2.pdf');

  // New achievement def draft
  const [achTitle, setAchTitle] = useState('');
  const [achCode, setAchCode] = useState('');

  // Cross-module DomainEntityLink draft
  const [linkTargetModule, setLinkTargetModule] = useState<DomainModuleName>('events');
  const [linkTargetId, setLinkTargetId] = useState(wsEvents[0]?.id ?? wsForms[0]?.id ?? '');
  const [linkRelType, setLinkRelType] = useState('linked_challenge_program');

  const milestoneExts = useMemo(
    () => (challenge ? v2.wsMilestoneExtensions.filter((m) => m.challengeId === challenge.id) : []),
    [v2.wsMilestoneExtensions, challenge]
  );
  const policy = useMemo(
    () => (challenge ? v2.wsChallengePolicies.find((p) => p.challengeId === challenge.id) : undefined),
    [v2.wsChallengePolicies, challenge]
  );
  const chalParticipations = useMemo(
    () => (challenge ? wsParticipations.filter((p) => p.challengeId === challenge.id) : []),
    [wsParticipations, challenge]
  );
  const chalEvidences = useMemo(
    () => (challenge ? wsEvidences.filter((e) => e.challengeId === challenge.id) : []),
    [wsEvidences, challenge]
  );
  const chalAchDefs = useMemo(
    () => (challenge ? v2.wsAchievementDefs.filter((d) => d.challengeId === challenge.id) : []),
    [v2.wsAchievementDefs, challenge]
  );
  const chalAwards = useMemo(
    () => (challenge ? v2.wsAchievementAwards.filter((a) => a.challengeId === challenge.id) : []),
    [v2.wsAchievementAwards, challenge]
  );

  const leaderboard = useMemo(
    () =>
      challenge
        ? v2.computeOptionalChallengeLeaderboard({
            challenge,
            participations: chalParticipations,
            progressRecords: wsProgressRecords,
            evidences: wsEvidences,
            milestoneExtensions: milestoneExts,
            policy,
          })
        : { enabled: false, rows: [] },
    [challenge, chalParticipations, wsProgressRecords, wsEvidences, milestoneExts, policy, v2]
  );

  if (!challenge) return null;

  return (
    <div className="space-y-5">
      {/* 1. Milestone Prerequisites (Cycle Guard) & Weighted Progress */}
      <OceanPanel
        title="پیش‌نیازهای مایلستون (با گارد چرخه)، وزن‌دهی و پیشرفت واقعی ۲.۰"
        subtitle="تکمیل هر مایلستون وابسته به احراز پیش‌نیازهای آن است؛ رکوردهای پیشرفت هرگز دوبارشماری نمی‌شوند."
        actions={
          <OceanSelect
            value={challenge.id}
            onValueChange={setChallengeId}
            options={wsChallenges.map((c) => ({ value: c.id, label: c.title }))}
            className="w-72"
          />
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">تنظیم وزن و پیش‌نیاز مایلستون‌ها</h4>
            {challenge.milestones.map((ms) => {
              const ext = milestoneExts.find((m) => m.milestoneId === ms.id);
              const otherMilestones = challenge.milestones.filter((m) => m.id !== ms.id);
              return (
                <div
                  key={ms.id}
                  className="rounded-xl p-3 border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-elevated)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                      <GitCommitVertical className="w-3.5 h-3.5 text-[var(--ocean-primary)]" />
                      {ms.title}
                    </span>
                    <OceanStatusBadge tone="info" label={`وزن ${toPersianDigits(ext?.weightPercent ?? 0)}٪`} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <OceanSelect
                      value={ext?.prerequisiteMilestoneIds[0] ?? ''}
                      onValueChange={(preId) =>
                        v2.updateMilestoneExtension({
                          milestoneId: ms.id,
                          challengeId: challenge.id,
                          prerequisiteMilestoneIds: preId ? [preId] : [],
                          weightPercent: ext?.weightPercent ?? 30,
                          verificationPolicy: ext?.verificationPolicy ?? 'supervisor_review',
                        })
                      }
                      options={[
                        { value: '', label: 'بدون پیش‌نیاز' },
                        ...otherMilestones.map((om) => ({ value: om.id, label: `پیش‌نیاز: ${om.title}` })),
                      ]}
                    />
                    <OceanSelect
                      value={String(ext?.weightPercent ?? 30)}
                      onValueChange={(w) =>
                        v2.updateMilestoneExtension({
                          milestoneId: ms.id,
                          challengeId: challenge.id,
                          prerequisiteMilestoneIds: ext?.prerequisiteMilestoneIds ?? [],
                          weightPercent: Number(w),
                          verificationPolicy: ext?.verificationPolicy ?? 'supervisor_review',
                        })
                      }
                      options={[
                        { value: '20', label: 'وزن ۲۰٪' },
                        { value: '30', label: 'وزن ۳۰٪' },
                        { value: '40', label: 'وزن ۴۰٪' },
                        { value: '50', label: 'وزن ۵۰٪' },
                      ]}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2.5">
            <h4 className="text-[13px] font-bold text-[var(--ocean-ink)]">محاسبه دقیق پیشرفت وزنی شرکت‌کنندگان</h4>
            {chalParticipations.map((part) => {
              const person = repo.participants.find((p) => p.id === part.participantId);
              const prog = v2.computeChallengeProgressV2({
                challenge,
                participation: part,
                progressRecords: wsProgressRecords,
                evidences: wsEvidences,
                milestoneExtensions: milestoneExts,
                policy,
              });
              return (
                <div key={part.id} className="rounded-xl p-3.5 border border-[var(--ocean-border-subtle)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-[var(--ocean-ink)]">
                      {person?.fullName ?? part.participantId}
                    </span>
                    <OceanStatusBadge
                      tone={prog.isCompletedByRules ? 'success' : 'info'}
                      label={`${toPersianDigits(prog.displayCompletionPercent)}٪ تکمیل`}
                    />
                  </div>
                  <div className="h-2 rounded-full bg-[var(--ocean-border-subtle)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--ocean-primary)]"
                      style={{ width: `${Math.min(100, prog.displayCompletionPercent)}%` }}
                    />
                  </div>
                  <p className="text-[11.5px] text-[var(--ocean-ink-muted)] tabular-nums">
                    مایلستون‌های تکمیل‌شده: {toPersianDigits(prog.completedMilestoneIds.length)} از {toPersianDigits(challenge.milestones.length)} •
                    مدارک تأییدشده: {toPersianDigits(prog.approvedEvidenceCount)}
                    {prog.blockedByPrerequisiteMilestoneIds.length > 0 &&
                      ` • در انتظار پیش‌نیاز: ${toPersianDigits(prog.blockedByPrerequisiteMilestoneIds.length)}`}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </OceanPanel>

      {/* 2. Evidence Revision & Resubmission + Idempotent Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <OceanPanel title="تاریخچه بازنگری مدارک و ارسال مجدد (Reject → Resubmit)">
          <div className="grid grid-cols-2 gap-2 mb-3">
            <OceanInput value={resubmitSummary} onChange={(e) => setResubmitSummary(e.target.value)} placeholder="توضیح نسخه اصلاح‌شده مدرک..." />
            <OceanInput dir="ltr" value={resubmitFile} onChange={(e) => setResubmitFile(e.target.value)} placeholder="file-v2.pdf" />
          </div>
          <div className="space-y-2.5">
            {chalEvidences.map((ev) => {
              const revs = v2.wsEvidenceRevisions.filter((r) => r.evidenceId === ev.id);
              return (
                <div key={ev.id} className="rounded-xl p-3 border border-[var(--ocean-border-subtle)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-semibold text-[var(--ocean-ink)]">{ev.summary}</p>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                        فایل: {ev.attachment.fileName} • تعداد بازنگری: {toPersianDigits(Math.max(1, revs.length))}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <OceanStatusBadge
                        tone={ev.reviewStatus === 'approved' ? 'success' : ev.reviewStatus === 'rejected' ? 'danger' : 'warning'}
                        label={ev.reviewStatus}
                      />
                      {ev.reviewStatus !== 'approved' && (
                        <OceanButton
                          size="sm"
                          variant="secondary"
                          icon={<RefreshCcw className="w-3.5 h-3.5" />}
                          onClick={() =>
                            v2.resubmitChallengeEvidence(ev.id, resubmitSummary || 'نسخه اصلاح‌شده طبق نظر ناظر', resubmitFile)
                          }
                        >
                          ارسال مجدد
                        </OceanButton>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </OceanPanel>

        <OceanPanel title="نشان‌ها، گواهی‌های متادیتا و اعطای یکتا (Idempotent Awards)">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
            <OceanInput value={achTitle} onChange={(e) => setAchTitle(e.target.value)} placeholder="عنوان نشان جدید..." />
            <OceanInput dir="ltr" value={achCode} onChange={(e) => setAchCode(e.target.value)} placeholder="ACH-CODE" />
            <OceanButton
              size="sm"
              variant="secondary"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!achTitle.trim()) return;
                v2.createChallengeAchievementDef({
                  challengeId: challenge.id,
                  code: achCode.trim() || `ACH-${Math.floor(100 + Math.random() * 899)}`,
                  title: achTitle.trim(),
                  description: 'نشان افتخار چالش تدبیر',
                  triggerType: 'manual_award',
                });
                setAchTitle('');
                setAchCode('');
              }}
            >
              تعریف نشان
            </OceanButton>
          </div>

          <div className="space-y-2.5">
            {chalAchDefs.map((def) => {
              const firstPart = chalParticipations[0];
              return (
                <div key={def.id} className="rounded-xl p-3 border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-bold text-[var(--ocean-ink)] inline-flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-amber-500" />
                      {def.title}
                    </p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)] font-mono">{def.code}</p>
                  </div>
                  {firstPart && (
                    <OceanButton
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        v2.awardChallengeAchievementIdempotently(def.id, firstPart.id, `${def.triggerType}:${def.id}:${firstPart.id}`)
                      }
                    >
                      اعطای یکتا
                    </OceanButton>
                  )}
                </div>
              );
            })}
            {chalAwards.length > 0 && (
              <div className="border-t border-[var(--ocean-border-subtle)] pt-2 space-y-1 text-[12px]">
                <p className="font-semibold text-[var(--ocean-ink)]">گواهی‌های صادرشده:</p>
                {chalAwards.map((aw) => (
                  <p key={aw.id} className="text-[var(--ocean-ink-secondary)] font-mono">
                    {aw.certificateMetaCode} — شرکت‌کننده {aw.participantId} ({aw.awardedAt})
                  </p>
                ))}
              </div>
            )}
          </div>
        </OceanPanel>
      </div>

      {/* 3. Optional Leaderboard (Strictly Gated by rankingEnabled) + Cross-Module Link Registry */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <OceanPanel title="جدول رتبه‌بندی اختیاری (Leaderboard)">
          {!leaderboard.enabled ? (
            <div className="rounded-xl p-4 border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-elevated)] text-[12.5px] text-[var(--ocean-ink-secondary)] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[var(--ocean-ink-muted)] shrink-0" />
              رتبه‌بندی برای این چالش غیرفعال است (چالش‌های غیررقابتی بدون جدول امتیاز مسابقه‌ای اجرا می‌شوند). برای مشاهده جدول رتبه‌بندی، یک چالش با گزینه رتبه‌بندی فعال (مانند چالش آوا پارس) انتخاب کنید.
            </div>
          ) : (
            <div className="space-y-2">
              {leaderboard.rows.map((row) => {
                const p = repo.participants.find((pt) => pt.id === row.participantId);
                return (
                  <div key={row.participationId} className="rounded-xl p-3 border border-[var(--ocean-border-subtle)] flex items-center justify-between text-[12.5px] tabular-nums">
                    <span className="font-bold inline-flex items-center gap-1.5">
                      <Trophy className="w-4 h-4 text-amber-500" />
                      #{toPersianDigits(row.rank)} {p?.fullName ?? row.participantId}
                    </span>
                    <OceanStatusBadge tone="emerald" label={`${toPersianDigits(row.completionPercent)}٪`} />
                  </div>
                );
              })}
            </div>
          )}
        </OceanPanel>

        <OceanPanel title="دفتر پیوندهای بین‌ماژولی (Cross-Module Link Registry)">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
            <OceanSelect
              value={linkTargetModule}
              onValueChange={(v) => setLinkTargetModule(v as DomainModuleName)}
              options={[
                { value: 'events', label: 'رویدادها (Events)' },
                { value: 'forms', label: 'فرم‌ساز (Forms)' },
                { value: 'campaigns', label: 'کمپین‌ها (Campaigns)' },
                { value: 'surveys', label: 'نظرسنجی‌ها (Surveys)' },
              ]}
            />
            <OceanInput dir="ltr" value={linkTargetId} onChange={(e) => setLinkTargetId(e.target.value)} placeholder="شناسه موجودیت هدف..." />
            <OceanButton
              size="sm"
              variant="secondary"
              icon={<Link2 className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!linkTargetId.trim()) return;
                v2.createDomainLink({
                  sourceModule: 'challenges',
                  sourceEntityType: 'challenge',
                  sourceEntityId: challenge.id,
                  targetModule: linkTargetModule,
                  targetEntityType: linkTargetModule.slice(0, -1),
                  targetEntityId: linkTargetId.trim(),
                  relationshipType: linkRelType,
                });
              }}
            >
              ثبت پیوند
            </OceanButton>
          </div>
          <div className="space-y-1.5">
            {v2.wsDomainLinks.map((lnk) => (
              <div key={lnk.id} className="rounded-xl px-3 py-2 border border-[var(--ocean-border-subtle)] text-[12px] flex items-center justify-between gap-2">
                <span>
                  <strong className="font-mono">{lnk.sourceModule}:{lnk.sourceEntityId}</strong> →{' '}
                  <strong className="font-mono">{lnk.targetModule}:{lnk.targetEntityId}</strong> ({lnk.relationshipType})
                </span>
                <OceanButton size="sm" variant="ghost" onClick={() => v2.removeDomainLink(lnk.id)}>
                  حذف
                </OceanButton>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>
    </div>
  );
};
