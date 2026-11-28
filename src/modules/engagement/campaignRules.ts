import type {
  Audience,
  AudienceMembership,
  AudienceSegmentCondition,
  Campaign,
  CampaignActivity,
  CampaignActivityDependency,
  CampaignAttribution,
  CampaignBudget,
  CampaignBudgetSummary,
  CampaignDerivedMetricsSummary,
  CampaignExpense,
  CampaignFinalReportSnapshot,
  CampaignGoal,
  CampaignGoalSnapshotItem,
  CampaignMetricObservation,
  CampaignResourceLink,
  CampaignStatus,
  CampaignTemplate,
  ParticipantConsentRecord,
} from './campaignTypes';
import type {
  ChallengeEvidenceSubmission,
  ChallengeParticipation,
  ChallengeProgressRecord,
  ChallengeRecord,
  CompetitionEntry,
  CompetitionRecord,
  EngagementRepositoryState,
  EventAttendanceRecord,
  EventRecord,
  FormSubmission,
  JudgeEvaluation,
  Participant,
  RegistrationProgram,
  RegistrationRecord,
  SurveyDefinition,
  SurveyResponseRecord,
} from './types';
import { computeChallengeProgress, computeSurveyAnalytics } from './rules';

/* ==================== 1. Campaign Lifecycle & Validation ==================== */

const ALLOWED_CAMPAIGN_TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  draft: ['planned', 'active', 'cancelled', 'archived'],
  planned: ['draft', 'active', 'paused', 'cancelled', 'archived'],
  active: ['paused', 'completed', 'cancelled'],
  paused: ['active', 'completed', 'cancelled', 'archived'],
  completed: ['archived'],
  cancelled: ['archived'],
  archived: ['draft'],
};

export function canTransitionCampaignStatus(
  from: CampaignStatus,
  to: CampaignStatus
): { allowed: boolean; reason?: string } {
  if (from === to) return { allowed: true };
  if (ALLOWED_CAMPAIGN_TRANSITIONS[from]?.includes(to)) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: `انتقال وضعیت کمپین از «${from}» به «${to}» طبق چرخه حیات مجاز نیست.`,
  };
}

export function isCampaignCodeUnique(
  campaigns: Campaign[],
  workspaceId: string,
  code: string,
  excludeCampaignId?: string
): boolean {
  const normalized = code.trim().toLowerCase();
  if (!normalized) return false;
  return !campaigns.some(
    (c) =>
      c.workspaceId === workspaceId &&
      c.id !== excludeCampaignId &&
      c.code.trim().toLowerCase() === normalized
  );
}

export function validateCampaignSchedule(startAt: string, endAt: string): { valid: boolean; reason?: string } {
  if (!startAt || !endAt) {
    return { valid: false, reason: 'تاریخ شروع و پایان کمپین الزامی است.' };
  }
  if (endAt <= startAt) {
    return { valid: false, reason: 'تاریخ پایان کمپین باید پس از تاریخ شروع باشد.' };
  }
  return { valid: true };
}

export function validateExpenseAmount(
  amountToman: number,
  isAdjustmentReversal = false
): { valid: boolean; reason?: string } {
  if (!Number.isInteger(amountToman)) {
    return { valid: false, reason: 'مبلغ هزینه باید عدد صحیح (تومان) باشد.' };
  }
  if (amountToman === 0) {
    return { valid: false, reason: 'مبلغ هزینه نمی‌تواند صفر باشد.' };
  }
  if (amountToman < 0 && !isAdjustmentReversal) {
    return {
      valid: false,
      reason: 'ثبت مبلغ منفی مجاز نیست مگر آنکه به عنوان تعدیل یا برگشت هزینه علامت‌گذاری شود.',
    };
  }
  return { valid: true };
}

/* ==================== 2. Activity Dependencies & Cycle Detection ==================== */

export function validateAndDetectCircularDependencies(
  campaignId: string,
  activities: CampaignActivity[],
  dependencies: CampaignActivityDependency[]
): { valid: boolean; cycleActivityIds: string[]; error?: string } {
  const actMap = new Map(activities.filter((a) => a.campaignId === campaignId).map((a) => [a.id, a]));
  const scopedDeps = dependencies.filter((d) => d.campaignId === campaignId);

  for (const dep of scopedDeps) {
    if (!actMap.has(dep.predecessorActivityId) || !actMap.has(dep.successorActivityId)) {
      return {
        valid: false,
        cycleActivityIds: [],
        error: 'هر دو فعالیت وابسته باید متعلق به همین کمپین باشند.',
      };
    }
    if (dep.predecessorActivityId === dep.successorActivityId) {
      return {
        valid: false,
        cycleActivityIds: [dep.predecessorActivityId],
        error: 'یک فعالیت نمی‌تواند به خودش وابسته باشد.',
      };
    }
  }

  const adj = new Map<string, string[]>();
  for (const dep of scopedDeps) {
    const next = adj.get(dep.predecessorActivityId) ?? [];
    next.push(dep.successorActivityId);
    adj.set(dep.predecessorActivityId, next);
  }

  const state = new Map<string, 0 | 1 | 2>();
  const cycleSet = new Set<string>();

  const dfs = (node: string, stack: string[]) => {
    state.set(node, 1);
    for (const neighbor of adj.get(node) ?? []) {
      const st = state.get(neighbor) ?? 0;
      if (st === 1) {
        const idx = stack.indexOf(neighbor);
        const cycleSlice = idx >= 0 ? stack.slice(idx) : [node, neighbor];
        cycleSlice.forEach((id) => cycleSet.add(id));
      } else if (st === 0) {
        dfs(neighbor, [...stack, neighbor]);
      }
    }
    state.set(node, 2);
  };

  for (const actId of actMap.keys()) {
    if ((state.get(actId) ?? 0) === 0) {
      dfs(actId, [actId]);
    }
  }

  if (cycleSet.size > 0) {
    return {
      valid: false,
      cycleActivityIds: Array.from(cycleSet),
      error: 'وابستگی چرخه‌ای بین فعالیت‌های کمپین تشخیص داده شد و مجاز نیست.',
    };
  }

  return { valid: true, cycleActivityIds: [] };
}

export function getActivityBlockingPredecessors(
  activityId: string,
  activities: CampaignActivity[],
  dependencies: CampaignActivityDependency[]
): CampaignActivity[] {
  const actMap = new Map(activities.map((a) => [a.id, a]));
  const blocking: CampaignActivity[] = [];
  for (const dep of dependencies) {
    if (dep.successorActivityId !== activityId) continue;
    const pred = actMap.get(dep.predecessorActivityId);
    if (!pred) continue;
    if (dep.dependencyType === 'finish_to_start' && pred.status !== 'completed') {
      blocking.push(pred);
    } else if (
      dep.dependencyType === 'start_to_start' &&
      pred.status !== 'in_progress' &&
      pred.status !== 'completed'
    ) {
      blocking.push(pred);
    }
  }
  return blocking;
}

/* ==================== 3. Dynamic Audience Segmentation & Consent ==================== */

export function evaluateDynamicAudienceParticipants(params: {
  workspaceId: string;
  segmentLogic: 'AND' | 'OR';
  conditions: AudienceSegmentCondition[];
  requireMarketingConsent?: boolean;
  participants: Participant[];
  registrations: RegistrationRecord[];
  attendances: EventAttendanceRecord[];
  surveyResponses: SurveyResponseRecord[];
  entries: CompetitionEntry[];
  participations: ChallengeParticipation[];
  consents: ParticipantConsentRecord[];
  existingMemberships?: AudienceMembership[];
}): Participant[] {
  const {
    workspaceId,
    segmentLogic,
    conditions,
    requireMarketingConsent,
    participants,
    registrations,
    attendances,
    surveyResponses,
    entries,
    participations,
    consents,
    existingMemberships = [],
  } = params;

  // Strictly scope candidate participants to those with authorized activity in this workspace
  const wsRegs = registrations.filter((r) => r.workspaceId === workspaceId);
  const wsAtt = attendances.filter((a) => a.workspaceId === workspaceId);
  // IMPORTANT: Anonymous survey responses (participantId === null) are NEVER used as identifiable contacts
  const wsIdentifiedSurvey = surveyResponses.filter(
    (s) => s.workspaceId === workspaceId && s.participantId !== null && s.status === 'submitted'
  );
  const wsEntries = entries.filter((e) => e.workspaceId === workspaceId);
  const wsChPart = participations.filter((p) => p.workspaceId === workspaceId);
  const wsConsents = consents.filter((c) => c.workspaceId === workspaceId);

  const authorizedParticipantIds = new Set<string>();
  wsRegs.forEach((r) => authorizedParticipantIds.add(r.participantId));
  wsAtt.forEach((a) => authorizedParticipantIds.add(a.participantId));
  wsIdentifiedSurvey.forEach((s) => {
    if (s.participantId) authorizedParticipantIds.add(s.participantId);
  });
  wsEntries.forEach((e) => authorizedParticipantIds.add(e.participantId));
  wsChPart.forEach((p) => authorizedParticipantIds.add(p.participantId));
  existingMemberships
    .filter((m) => m.workspaceId === workspaceId && !m.removedAt && m.participantId)
    .forEach((m) => authorizedParticipantIds.add(m.participantId!));

  const tagMap = new Map<string, string[]>();
  for (const m of existingMemberships) {
    if (m.participantId && m.tags?.length) {
      tagMap.set(m.participantId, Array.from(new Set([...(tagMap.get(m.participantId) ?? []), ...m.tags])));
    }
  }

  const evalSingleCondition = (p: Participant, cond: AudienceSegmentCondition): boolean => {
    const val = cond.value.trim().toLowerCase();
    let matched = false;
    switch (cond.field) {
      case 'registration_status': {
        const statuses = wsRegs.filter((r) => r.participantId === p.id).map((r) => r.status.toLowerCase());
        matched = statuses.includes(val);
        break;
      }
      case 'event_attendance_status': {
        const statuses = wsAtt.filter((a) => a.participantId === p.id).map((a) => a.status.toLowerCase());
        matched = statuses.includes(val);
        break;
      }
      case 'survey_completed': {
        const hasSurvey = wsIdentifiedSurvey.some((s) => s.participantId === p.id);
        matched = val === 'true' ? hasSurvey : !hasSurvey;
        break;
      }
      case 'competition_category': {
        const cats = wsEntries.filter((e) => e.participantId === p.id).map((e) => e.categoryId.toLowerCase());
        matched = cats.includes(val);
        break;
      }
      case 'challenge_status': {
        const statuses = wsChPart.filter((c) => c.participantId === p.id).map((c) => c.status.toLowerCase());
        matched = statuses.includes(val);
        break;
      }
      case 'participant_tag': {
        const tags = [
          ...(tagMap.get(p.id) ?? []),
          ...(p.organizationLabel ? [p.organizationLabel] : []),
          ...(p.notes ? [p.notes] : []),
        ].map((t) => t.toLowerCase());
        matched = tags.some((t) => t.includes(val));
        break;
      }
      case 'created_after': {
        matched = p.createdAt >= cond.value;
        break;
      }
      case 'created_before': {
        matched = p.createdAt <= cond.value;
        break;
      }
    }
    return cond.operator === 'not_equals' ? !matched : matched;
  };

  return participants.filter((p) => {
    if (!authorizedParticipantIds.has(p.id)) return false;

    // Respect marketing opt-in/opt-out consent strictly
    const marketingConsent = wsConsents.find(
      (c) => c.participantId === p.id && c.purpose === 'marketing'
    );
    if (requireMarketingConsent) {
      if (!marketingConsent || marketingConsent.status !== 'opted_in') return false;
    } else if (marketingConsent?.status === 'opted_out') {
      // Never include explicitly opted-out contacts in marketing-sensitive refresh
      return false;
    }

    if (conditions.length === 0) return true;
    return segmentLogic === 'AND'
      ? conditions.every((c) => evalSingleCondition(p, c))
      : conditions.some((c) => evalSingleCondition(p, c));
  });
}

/* ==================== 4. Derived Metrics & Deduplication ==================== */

export function computeCampaignDerivedMetrics(params: {
  campaign: Campaign;
  repo: Pick<
    EngagementRepositoryState,
    | 'formSubmissions'
    | 'registrationPrograms'
    | 'registrations'
    | 'surveys'
    | 'surveyResponses'
    | 'events'
    | 'eventAttendances'
    | 'competitions'
    | 'competitionEntries'
    | 'judgeEvaluations'
    | 'challenges'
    | 'challengeParticipations'
    | 'challengeProgressRecords'
    | 'challengeEvidences'
    | 'campaignActivities'
    | 'campaignResourceLinks'
    | 'campaignAudiences'
    | 'audienceMemberships'
    | 'campaignAttributions'
  > & {
    forms?: EngagementRepositoryState['forms'];
  };
  todayIso?: string;
}): CampaignDerivedMetricsSummary {
  const { campaign, repo, todayIso = new Date().toISOString().slice(0, 10) } = params;

  const activities = repo.campaignActivities.filter(
    (a) => a.campaignId === campaign.id && a.workspaceId === campaign.workspaceId
  );
  const activeActivities = activities.filter((a) => a.status !== 'cancelled');
  const completedActivities = activeActivities.filter((a) => a.status === 'completed').length;
  const overdueActivities = activeActivities.filter(
    (a) => a.status !== 'completed' && a.scheduledAt && a.scheduledAt < todayIso
  ).length;
  const activityCompletionPercent =
    activeActivities.length > 0
      ? Math.round((completedActivities / activeActivities.length) * 100)
      : 0;

  // Unique audience member count across attached audiences (excluding 'exclusion' audiences)
  const links = repo.campaignResourceLinks.filter(
    (l) => l.campaignId === campaign.id && l.workspaceId === campaign.workspaceId
  );
  const attachedAudiences = repo.campaignAudiences.filter(
    (ca) => ca.campaignId === campaign.id && ca.workspaceId === campaign.workspaceId
  );
  const includedMemberKeys = new Set<string>();
  const excludedMemberKeys = new Set<string>();

  for (const ca of attachedAudiences) {
    const targetSet = ca.associationType === 'exclusion' ? excludedMemberKeys : includedMemberKeys;
    if (ca.associationType === 'snapshot' && ca.snapshotMemberIds) {
      ca.snapshotMemberIds.forEach((id) => targetSet.add(id));
    } else {
      repo.audienceMemberships
        .filter((m) => m.audienceId === ca.audienceId && m.workspaceId === campaign.workspaceId && !m.removedAt)
        .forEach((m) => targetSet.add(m.participantId ?? m.userId ?? m.id));
    }
  }
  excludedMemberKeys.forEach((id) => includedMemberKeys.delete(id));

  // Linked resource IDs by type
  const formIds = new Set(links.filter((l) => l.resourceType === 'form').map((l) => l.resourceId));
  const programIds = new Set(
    links.filter((l) => l.resourceType === 'registrationProgram').map((l) => l.resourceId)
  );
  const surveyIds = new Set(links.filter((l) => l.resourceType === 'survey').map((l) => l.resourceId));
  const eventIds = new Set(links.filter((l) => l.resourceType === 'event').map((l) => l.resourceId));
  const competitionIds = new Set(
    links.filter((l) => l.resourceType === 'competition').map((l) => l.resourceId)
  );
  const challengeIds = new Set(
    links.filter((l) => l.resourceType === 'challenge').map((l) => l.resourceId)
  );

  // Deduplicate registrations across directly linked programs AND programs belonging to linked events/competitions/challenges
  const relevantProgramIds = new Set<string>(programIds);
  for (const prog of repo.registrationPrograms) {
    if (prog.workspaceId !== campaign.workspaceId) continue;
    if (prog.targetType === 'event' && eventIds.has(prog.targetId)) relevantProgramIds.add(prog.id);
    if (prog.targetType === 'competition' && competitionIds.has(prog.targetId)) {
      relevantProgramIds.add(prog.id);
    }
    if (prog.targetType === 'challenge' && challengeIds.has(prog.targetId)) {
      relevantProgramIds.add(prog.id);
    }
  }

  const dedupRegistrations = new Map<string, RegistrationRecord>();
  for (const reg of repo.registrations) {
    if (reg.workspaceId !== campaign.workspaceId) continue;
    if (relevantProgramIds.has(reg.programId)) {
      dedupRegistrations.set(reg.id, reg);
    }
  }
  const uniqueRegs = Array.from(dedupRegistrations.values());
  const registrationCount = uniqueRegs.filter((r) => r.status !== 'draft').length;
  const pendingRegistrationCount = uniqueRegs.filter(
    (r) => r.status === 'submitted' || r.status === 'pending_review'
  ).length;
  const approvedRegistrationCount = uniqueRegs.filter((r) => r.status === 'approved').length;
  const rejectedRegistrationCount = uniqueRegs.filter((r) => r.status === 'rejected').length;
  const waitlistedRegistrationCount = uniqueRegs.filter((r) => r.status === 'waitlisted').length;

  // Forms submissions
  const formSubmissionCount = repo.formSubmissions.filter(
    (s) =>
      s.workspaceId === campaign.workspaceId &&
      formIds.has(s.formId) &&
      s.status !== 'draft' &&
      s.status !== 'withdrawn'
  ).length;

  // Surveys responses & satisfaction (respecting anonymous responses)
  const linkedSurveys = repo.surveys.filter(
    (s) => s.workspaceId === campaign.workspaceId && surveyIds.has(s.id)
  );
  const linkedSurveyResponses = repo.surveyResponses.filter(
    (r) => r.workspaceId === campaign.workspaceId && surveyIds.has(r.surveyId) && r.status === 'submitted'
  );
  const satValues: number[] = [];
  for (const survey of linkedSurveys) {
    const linkedForm = repo.forms?.find((f) => f.id === survey.formId);
    const version =
      linkedForm?.versions.find((v) => v.id === survey.formVersionId) ?? linkedForm?.versions[0];
    if (!version) continue;
    const analytics = computeSurveyAnalytics({
      survey,
      version,
      responses: repo.surveyResponses.filter((r) => r.surveyId === survey.id),
    });
    if (analytics.averageSatisfaction !== null) {
      satValues.push(analytics.averageSatisfaction);
    }
  }
  const surveyAverageSatisfaction =
    satValues.length > 0
      ? Number((satValues.reduce((a, b) => a + b, 0) / satValues.length).toFixed(2))
      : null;

  // Events checked-in unique attendances (deduplicated by participant+event)
  const attendedKeys = new Set<string>();
  for (const att of repo.eventAttendances) {
    if (
      att.workspaceId === campaign.workspaceId &&
      eventIds.has(att.eventId) &&
      att.status === 'checked_in'
    ) {
      attendedKeys.add(`${att.eventId}:${att.participantId}`);
    }
  }

  // Competitions entries, evaluated entries & published results
  const linkedEntries = repo.competitionEntries.filter(
    (e) =>
      e.workspaceId === campaign.workspaceId &&
      competitionIds.has(e.competitionId) &&
      e.status !== 'draft' &&
      e.status !== 'withdrawn'
  );
  const evaluatedEntryIds = new Set(
    repo.judgeEvaluations
      .filter((ev) => ev.workspaceId === campaign.workspaceId && competitionIds.has(ev.competitionId))
      .map((ev) => ev.entryId)
  );
  const publishedCompetitionCount = repo.competitions.filter(
    (c) =>
      c.workspaceId === campaign.workspaceId &&
      competitionIds.has(c.id) &&
      c.publishedResult !== null
  ).length;

  // Challenges participants, completions & approved achievements
  const linkedChallenges = repo.challenges.filter(
    (ch) => ch.workspaceId === campaign.workspaceId && challengeIds.has(ch.id)
  );
  const linkedChParticipations = repo.challengeParticipations.filter(
    (p) => p.workspaceId === campaign.workspaceId && challengeIds.has(p.challengeId) && p.status !== 'withdrawn'
  );
  let challengeCompletionCount = 0;
  let challengeApprovedAchievements = 0;
  for (const part of linkedChParticipations) {
    const ch = linkedChallenges.find((c) => c.id === part.challengeId);
    if (!ch) continue;
    const prog = computeChallengeProgress({
      challenge: ch,
      participation: part,
      progressRecords: repo.challengeProgressRecords,
      evidences: repo.challengeEvidences,
    });
    if (prog.isCompletedByRules || part.status === 'completed') {
      challengeCompletionCount += 1;
    }
    challengeApprovedAchievements += part.achievements.length;
  }

  // Attributions: strictly separate total actions vs unique participants
  const campaignAttributions = repo.campaignAttributions.filter(
    (a) => a.campaignId === campaign.id && a.workspaceId === campaign.workspaceId
  );
  const uniqueParticipantIds = new Set<string>();
  for (const attr of campaignAttributions) {
    if (attr.participantId) {
      uniqueParticipantIds.add(attr.participantId);
    } else {
      uniqueParticipantIds.add(`anon-outcome:${attr.outcomeType}:${attr.outcomeId}`);
    }
  }

  return {
    totalActivities: activeActivities.length,
    completedActivities,
    overdueActivities,
    activityCompletionPercent,
    audienceSize: includedMemberKeys.size,
    formSubmissionCount,
    registrationCount,
    pendingRegistrationCount,
    approvedRegistrationCount,
    rejectedRegistrationCount,
    waitlistedRegistrationCount,
    surveyResponseCount: linkedSurveyResponses.length,
    surveyAverageSatisfaction,
    eventAttendanceCount: attendedKeys.size,
    competitionEntryCount: linkedEntries.length,
    evaluatedEntryCount: linkedEntries.filter((e) => evaluatedEntryIds.has(e.id)).length,
    publishedCompetitionCount,
    challengeParticipantCount: linkedChParticipations.length,
    challengeCompletionCount,
    challengeApprovedAchievements,
    uniqueAttributedParticipants: uniqueParticipantIds.size,
    totalAttributedActions: campaignAttributions.length,
  };
}

/**
 * Consolidated cross-campaign conversion report ensuring one outcome attributed to multiple
 * campaigns is NEVER double-counted as multiple unique conversions.
 */
export function computeConsolidatedAttributionReport(attributions: CampaignAttribution[]): {
  totalCampaignLinks: number;
  uniqueOutcomeConversions: number;
  uniqueParticipants: number;
} {
  const uniqueOutcomes = new Set<string>();
  const uniqueParticipants = new Set<string>();
  for (const a of attributions) {
    uniqueOutcomes.add(`${a.outcomeType}:${a.outcomeId}`);
    if (a.participantId) {
      uniqueParticipants.add(a.participantId);
    }
  }
  return {
    totalCampaignLinks: attributions.length,
    uniqueOutcomeConversions: uniqueOutcomes.size,
    uniqueParticipants: uniqueParticipants.size,
  };
}

/* ==================== 5. Goals & Budget Calculations ==================== */

export function computeGoalActualValue(params: {
  goal: CampaignGoal;
  derivedMetrics: CampaignDerivedMetricsSummary;
  observations: CampaignMetricObservation[];
}): { actualValue: number; completionPercent: number; met: boolean } {
  const { goal, derivedMetrics, observations } = params;

  let actualValue = 0;
  if (goal.measurementSource === 'auto_linked') {
    switch (goal.metricKey) {
      case 'registrations_total':
        actualValue = derivedMetrics.registrationCount;
        break;
      case 'registrations_approved':
        actualValue = derivedMetrics.approvedRegistrationCount;
        break;
      case 'survey_responses':
        actualValue = derivedMetrics.surveyResponseCount;
        break;
      case 'event_attendees':
        actualValue = derivedMetrics.eventAttendanceCount;
        break;
      case 'competition_entries':
        actualValue = derivedMetrics.competitionEntryCount;
        break;
      case 'challenge_participants':
        actualValue = derivedMetrics.challengeParticipantCount;
        break;
      case 'challenge_completions':
        actualValue = derivedMetrics.challengeCompletionCount;
        break;
      case 'form_submissions':
        actualValue = derivedMetrics.formSubmissionCount;
        break;
      case 'activities_completed':
        actualValue = derivedMetrics.completedActivities;
        break;
      default:
        actualValue = 0;
    }
  } else {
    // Manual goals strictly require explicit recorded metric observations
    const matchingObs = observations
      .filter((o) => o.campaignId === goal.campaignId && o.metricKey === goal.metricKey)
      .sort((a, b) => b.observedAt.localeCompare(a.observedAt));
    if (matchingObs.length > 0) {
      actualValue = matchingObs[0].observedValue;
    } else if (goal.history.length > 0) {
      actualValue = goal.history[goal.history.length - 1].value;
    } else {
      actualValue = 0;
    }
  }

  const completionPercent =
    goal.targetValue > 0 ? Math.min(100, Math.round((actualValue / goal.targetValue) * 100)) : 0;

  return {
    actualValue,
    completionPercent,
    met: goal.targetValue > 0 && actualValue >= goal.targetValue,
  };
}

export function computeCampaignBudgetSummary(params: {
  campaignPlannedBudgetToman: number;
  budget: CampaignBudget | undefined;
  expenses: CampaignExpense[];
}): CampaignBudgetSummary {
  const plannedAmountToman = Math.max(
    0,
    Math.round(params.budget?.plannedAmountToman ?? params.campaignPlannedBudgetToman)
  );
  const approvedAmountToman = params.budget?.approvedAmountToman ?? null;
  const recordedExpensesToman = params.expenses
    .filter((e) => e.status !== 'rejected')
    .reduce((sum, e) => sum + Math.round(e.amountToman), 0);

  const remainingPlannedToman = plannedAmountToman - recordedExpensesToman;
  const utilizationPercent =
    plannedAmountToman > 0 ? Math.round((recordedExpensesToman / plannedAmountToman) * 100) : 0;
  const varianceToman = (approvedAmountToman ?? plannedAmountToman) - recordedExpensesToman;

  return {
    plannedAmountToman,
    approvedAmountToman,
    recordedExpensesToman,
    remainingPlannedToman,
    utilizationPercent,
    varianceToman,
  };
}

/* ==================== 6. Completion Snapshot & Template Instantiation ==================== */

export function buildCampaignCompletionSnapshot(params: {
  campaign: Campaign;
  finalStatus: CampaignStatus;
  completionNotes: string;
  capturedAt: string;
  derivedMetrics: CampaignDerivedMetricsSummary;
  budgetSummary: CampaignBudgetSummary;
  goals: CampaignGoal[];
  observations: CampaignMetricObservation[];
}): CampaignFinalReportSnapshot {
  const goalSnapshots: CampaignGoalSnapshotItem[] = params.goals
    .filter((g) => g.status !== 'cancelled')
    .map((goal) => {
      const progress = computeGoalActualValue({
        goal,
        derivedMetrics: params.derivedMetrics,
        observations: params.observations,
      });
      return {
        goalId: goal.id,
        name: goal.name,
        metricKey: goal.metricKey,
        targetValue: goal.targetValue,
        actualValue: progress.actualValue,
        unit: goal.unit,
        completionPercent: progress.completionPercent,
        met: progress.met,
      };
    });

  return {
    capturedAt: params.capturedAt,
    finalStatus: params.finalStatus,
    completionNotes: params.completionNotes,
    derivedMetrics: { ...params.derivedMetrics },
    budgetSummary: { ...params.budgetSummary },
    goalSnapshots,
    unachievedGoalCount: goalSnapshots.filter((g) => !g.met).length,
  };
}

function addDaysToIsoDate(baseIso: string, offsetDays: number): string {
  const dt = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return baseIso;
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  return dt.toISOString().slice(0, 10);
}

export function instantiateCampaignFromTemplate(params: {
  template: CampaignTemplate;
  workspaceId: string;
  name: string;
  code: string;
  ownerUserId: string;
  ownerName: string;
  startAt: string;
  endAt: string;
  plannedBudgetToman: number;
  nowIso: string;
  idFactory: (prefix: string) => string;
}): {
  campaign: Campaign;
  goals: CampaignGoal[];
  activities: CampaignActivity[];
  dependencies: CampaignActivityDependency[];
  budget: CampaignBudget;
} {
  const {
    template,
    workspaceId,
    name,
    code,
    ownerUserId,
    ownerName,
    startAt,
    endAt,
    plannedBudgetToman,
    nowIso,
    idFactory,
  } = params;

  const campaignId = idFactory('cmp');

  const campaign: Campaign = {
    id: campaignId,
    workspaceId,
    name: name.trim(),
    code: code.trim().toUpperCase(),
    description: template.description,
    campaignType: template.campaignType,
    objective: template.objective,
    status: 'draft',
    priority: 'medium',
    ownerUserId,
    ownerName,
    startAt,
    endAt,
    timezone: 'Asia/Tehran',
    targetAudienceId: null,
    plannedBudgetToman: Math.max(0, Math.round(plannedBudgetToman)),
    tags: ['از-قالب'],
    createdByUserId: ownerUserId,
    createdAt: nowIso,
    updatedAt: nowIso,
    archivedAt: null,
    finalReportSnapshot: null,
  };

  const goals: CampaignGoal[] = template.defaultGoals.map((g) => ({
    id: idFactory('cgoal'),
    campaignId,
    workspaceId,
    name: g.name,
    metricKey: g.metricKey,
    targetValue: g.targetValue,
    unit: g.unit,
    measurementSource: g.measurementSource,
    startAt,
    endAt,
    status: 'active',
    history: [],
  }));

  const tempKeyToActivityId = new Map<string, string>();
  const activities: CampaignActivity[] = template.activityDefinitions.map((def) => {
    const actId = idFactory('cact');
    tempKeyToActivityId.set(def.tempKey, actId);
    return {
      id: actId,
      workspaceId,
      campaignId,
      title: def.title,
      description: def.description,
      activityType: def.activityType,
      status: 'planned',
      assignedUserId: ownerUserId,
      assignedUserName: ownerName,
      scheduledAt: addDaysToIsoDate(startAt, def.relativeDayOffset),
      startedAt: null,
      completedAt: null,
      relatedEntityType: null,
      relatedEntityId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  const dependencies: CampaignActivityDependency[] = template.dependencyDefinitions
    .map((dep) => {
      const predId = tempKeyToActivityId.get(dep.predecessorTempKey);
      const succId = tempKeyToActivityId.get(dep.successorTempKey);
      if (!predId || !succId) return null;
      return {
        id: idFactory('cdep'),
        workspaceId,
        campaignId,
        predecessorActivityId: predId,
        successorActivityId: succId,
        dependencyType: dep.dependencyType,
      };
    })
    .filter((d): d is CampaignActivityDependency => d !== null);

  const budget: CampaignBudget = {
    id: idFactory('cbdg'),
    workspaceId,
    campaignId,
    plannedAmountToman: campaign.plannedBudgetToman,
    approvedAmountToman: null,
    status: 'draft',
  };

  return { campaign, goals, activities, dependencies, budget };
}
