import type {
  ChallengeEvidenceSubmission,
  ChallengeParticipation,
  ChallengeProgressRecord,
  ChallengeRecord,
  CompetitionCategory,
  CompetitionEntry,
  CompetitionLifecycleStatus,
  CompetitionRecord,
  ComputedEntryRanking,
  ConditionOperator,
  CrossFieldValidationRule,
  EventLifecycleStatus,
  FieldCondition,
  FormField,
  FormSubmission,
  FormVersion,
  JudgeEvaluation,
  JudgingCriterion,
  RegistrationProgram,
  RegistrationRecord,
  RegistrationStatus,
  SurveyDefinition,
  SurveyResponseRecord,
} from './types';

/* ==================== 1. Forms Conditional Logic & Validation ==================== */

export function evaluateCondition(
  condition: FieldCondition,
  answers: Record<string, unknown>
): boolean {
  const actual = answers[condition.sourceFieldId];
  const expected = condition.value;

  switch (condition.operator) {
    case 'equals':
      return String(actual ?? '') === String(expected ?? '');
    case 'not_equals':
      return String(actual ?? '') !== String(expected ?? '');
    case 'includes':
      if (Array.isArray(actual)) {
        return actual.map(String).includes(String(expected));
      }
      return String(actual ?? '').includes(String(expected));
    case 'gt':
      return Number(actual) > Number(expected);
    case 'lt':
      return Number(actual) < Number(expected);
    case 'is_truthy':
      return Boolean(actual) && actual !== 'false' && actual !== 'no';
    default:
      return false;
  }
}

export function detectCircularFieldDependencies(fields: FormField[]): string[] {
  const adj = new Map<string, string[]>();
  for (const field of fields) {
    const deps = new Set<string>();
    for (const c of field.visibilityConditions ?? []) deps.add(c.sourceFieldId);
    for (const c of field.conditionalRequiredRules ?? []) deps.add(c.sourceFieldId);
    adj.set(field.id, Array.from(deps));
  }

  const visited = new Set<string>();
  const stack = new Set<string>();
  const circularIds = new Set<string>();

  const dfs = (id: string) => {
    visited.add(id);
    stack.add(id);
    for (const dep of adj.get(id) ?? []) {
      if (!adj.has(dep)) continue;
      if (!visited.has(dep)) {
        dfs(dep);
      } else if (stack.has(dep)) {
        circularIds.add(id);
        circularIds.add(dep);
      }
    }
    stack.delete(id);
  };

  for (const f of fields) {
    if (!visited.has(f.id)) dfs(f.id);
  }
  return Array.from(circularIds);
}

export function isFieldVisible(
  field: FormField,
  allFields: FormField[],
  answers: Record<string, unknown>
): boolean {
  // If field belongs to a section that is hidden, field is also hidden
  if (field.sectionId) {
    const section = allFields.find((f) => f.id === field.sectionId);
    if (section && !isFieldVisible(section, allFields, answers)) {
      return false;
    }
  }
  if (!field.visibilityConditions || field.visibilityConditions.length === 0) {
    return true;
  }
  return field.visibilityConditions.every((cond) => evaluateCondition(cond, answers));
}

export function isFieldEffectivelyRequired(
  field: FormField,
  allFields: FormField[],
  answers: Record<string, unknown>
): boolean {
  if (!isFieldVisible(field, allFields, answers)) return false;
  if (field.required) return true;
  if (!field.conditionalRequiredRules || field.conditionalRequiredRules.length === 0) {
    return false;
  }
  return field.conditionalRequiredRules.some((cond) => evaluateCondition(cond, answers));
}

export interface SubmissionValidationResult {
  valid: boolean;
  fieldErrors: Record<string, string>;
  crossFieldErrors: string[];
}

export function validateFormSubmission(params: {
  version: FormVersion;
  answers: Record<string, unknown>;
}): SubmissionValidationResult {
  const { version, answers } = params;
  const fieldErrors: Record<string, string> = {};
  const crossFieldErrors: string[] = [];

  for (const field of version.fields) {
    if (
      field.type === 'section_heading' ||
      field.type === 'info_text' ||
      field.type === 'hidden'
    ) {
      continue;
    }
    if (!isFieldVisible(field, version.fields, answers)) continue;

    const val = answers[field.id];
    const req = isFieldEffectivelyRequired(field, version.fields, answers);

    const isEmpty =
      val === undefined ||
      val === null ||
      val === '' ||
      (Array.isArray(val) && val.length === 0) ||
      (field.type === 'consent' && val !== true);

    if (req && isEmpty) {
      fieldErrors[field.id] =
        field.type === 'consent'
          ? `تأیید «${field.label}» الزامی است.`
          : `تکمیل فیلد «${field.label}» الزامی است.`;
      continue;
    }

    if (isEmpty) continue;

    if (
      (field.type === 'short_text' || field.type === 'long_text' || field.type === 'address') &&
      typeof val === 'string'
    ) {
      if (typeof field.minLength === 'number' && val.trim().length < field.minLength) {
        fieldErrors[field.id] = `حداقل طول مجاز ${field.minLength} کاراکتر است.`;
      }
      if (typeof field.maxLength === 'number' && val.trim().length > field.maxLength) {
        fieldErrors[field.id] = `حداکثر طول مجاز ${field.maxLength} کاراکتر است.`;
      }
    }

    if (field.type === 'email' && typeof val === 'string') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) {
        fieldErrors[field.id] = 'قالب ایمیل معتبر نیست.';
      }
    }

    if (field.type === 'url' && typeof val === 'string') {
      if (!/^https?:\/\/.+/i.test(val.trim())) {
        fieldErrors[field.id] = 'نشانی وب باید با http:// یا https:// شروع شود.';
      }
    }

    if (
      field.type === 'number' ||
      field.type === 'rating' ||
      field.type === 'scale' ||
      field.type === 'satisfaction' ||
      field.type === 'nps' ||
      field.type === 'opinion_rating'
    ) {
      const num = Number(val);
      if (Number.isNaN(num)) {
        fieldErrors[field.id] = 'مقدار باید عددی باشد.';
      } else {
        const minLimit = field.type === 'nps' ? 0 : field.min;
        const maxLimit = field.type === 'nps' ? 10 : field.max;
        if (typeof minLimit === 'number' && num < minLimit) {
          fieldErrors[field.id] = `مقدار نمی‌تواند کمتر از ${minLimit} باشد.`;
        }
        if (typeof maxLimit === 'number' && num > maxLimit) {
          fieldErrors[field.id] = `مقدار نمی‌تواند بیشتر از ${maxLimit} باشد.`;
        }
      }
    }

    if (field.type === 'multiple_choice' && Array.isArray(val)) {
      if (typeof field.maxSelections === 'number' && val.length > field.maxSelections) {
        fieldErrors[field.id] = `حداکثر ${field.maxSelections} گزینه قابل انتخاب است.`;
      }
    }
  }

  for (const rule of version.crossFieldRules ?? []) {
    const condA: FieldCondition = {
      sourceFieldId: rule.fieldAId,
      operator: rule.operatorA,
      value: rule.valueA,
    };
    const condB: FieldCondition = {
      sourceFieldId: rule.fieldBId,
      operator: rule.operatorB,
      value: rule.valueB,
    };
    if (evaluateCondition(condA, answers) && evaluateCondition(condB, answers)) {
      crossFieldErrors.push(rule.errorMessageFa);
    }
  }

  return {
    valid: Object.keys(fieldErrors).length === 0 && crossFieldErrors.length === 0,
    fieldErrors,
    crossFieldErrors,
  };
}

export function buildVersionAwareExportRows(params: {
  versions: FormVersion[];
  submissions: FormSubmission[];
}): { headers: string[]; rows: Array<Record<string, string>> } {
  const versionMap = new Map(params.versions.map((v) => [v.id, v]));
  const exportableFieldLabels = new Map<string, string>();

  for (const version of params.versions) {
    for (const f of version.fields) {
      if (f.includeInExport && f.type !== 'section_heading' && f.type !== 'info_text') {
        exportableFieldLabels.set(f.id, f.label);
      }
    }
  }

  const fieldEntries = Array.from(exportableFieldLabels.entries());
  const headers = ['شناسه ارسال', 'نسخه فرم', 'وضعیت', 'وضعیت بررسی', 'تاریخ ارسال', ...fieldEntries.map(([, l]) => l)];

  const rows = params.submissions.map((sub) => {
    const ver = versionMap.get(sub.formVersionId);
    const row: Record<string, string> = {
      'شناسه ارسال': sub.id,
      'نسخه فرم': ver ? `v${ver.versionNumber}` : sub.formVersionId,
      'وضعیت': sub.status,
      'وضعیت بررسی': sub.reviewStatus,
      'تاریخ ارسال': sub.submittedAt,
    };
    for (const [fid, label] of fieldEntries) {
      const raw = sub.answers[fid];
      row[label] = Array.isArray(raw)
        ? raw.join('، ')
        : typeof raw === 'object' && raw !== null
          ? JSON.stringify(raw)
          : String(raw ?? '');
    }
    return row;
  });

  return { headers, rows };
}

/* ==================== 2. Registration Lifecycle & Capacity ==================== */

const VALID_REGISTRATION_TRANSITIONS: Record<RegistrationStatus, RegistrationStatus[]> = {
  draft: ['submitted', 'cancelled', 'withdrawn'],
  submitted: ['pending_review', 'approved', 'rejected', 'waitlisted', 'cancelled', 'withdrawn'],
  pending_review: ['approved', 'rejected', 'waitlisted', 'cancelled', 'withdrawn'],
  approved: ['cancelled', 'withdrawn'],
  rejected: ['pending_review'], // Direct rejected -> approved requires explicit authorized reconsideration
  waitlisted: ['approved', 'pending_review', 'cancelled', 'withdrawn', 'rejected'],
  cancelled: [],
  withdrawn: [],
};

export function canTransitionRegistrationStatus(params: {
  from: RegistrationStatus;
  to: RegistrationStatus;
  explicitReconsideration?: boolean;
}): { allowed: boolean; reason?: string } {
  if (params.from === params.to) {
    return { allowed: false, reason: 'وضعیت جدید با وضعیت فعلی یکسان است.' };
  }
  if (params.from === 'rejected' && params.to === 'approved') {
    if (params.explicitReconsideration) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'ثبت‌نام ردشده بدون ثبت بازبینی مجاز و ذکر دلیل قابل تأیید مستقیم نیست.',
    };
  }
  const allowedTargets = VALID_REGISTRATION_TRANSITIONS[params.from] ?? [];
  if (!allowedTargets.includes(params.to)) {
    return {
      allowed: false,
      reason: `تغییر وضعیت از «${params.from}» به «${params.to}» در چرخه ثبت‌نام مجاز نیست.`,
    };
  }
  return { allowed: true };
}

export interface ProgramCapacitySummary {
  capacity: number;
  submittedCount: number;
  approvedCount: number;
  waitlistedCount: number;
  cancelledCount: number;
  consumedCapacity: number;
  remainingCapacity: number;
  isFull: boolean;
}

export function computeProgramCapacity(
  program: RegistrationProgram,
  registrations: RegistrationRecord[]
): ProgramCapacitySummary {
  const scoped = registrations.filter((r) => r.programId === program.id);
  const submittedCount = scoped.filter((r) => r.status === 'submitted' || r.status === 'pending_review').length;
  const approvedCount = scoped.filter((r) => r.status === 'approved').length;
  const waitlistedCount = scoped.filter((r) => r.status === 'waitlisted').length;
  const cancelledCount = scoped.filter((r) => r.status === 'cancelled' || r.status === 'withdrawn').length;

  const consumingSet = new Set(program.capacityConsumingStatuses);
  const consumedCapacity = scoped.filter((r) => consumingSet.has(r.status)).length;
  const remainingCapacity = Math.max(0, program.capacity - consumedCapacity);

  return {
    capacity: program.capacity,
    submittedCount,
    approvedCount,
    waitlistedCount,
    cancelledCount,
    consumedCapacity,
    remainingCapacity,
    isFull: consumedCapacity >= program.capacity,
  };
}

export function canPromoteWaitlistedRegistration(
  program: RegistrationProgram,
  registrations: RegistrationRecord[],
  registrationId: string
): { allowed: boolean; reason?: string } {
  const reg = registrations.find((r) => r.id === registrationId && r.programId === program.id);
  if (!reg) return { allowed: false, reason: 'رکورد ثبت‌نام یافت نشد.' };
  if (reg.status !== 'waitlisted') {
    return { allowed: false, reason: 'فقط ثبت‌نام‌های موجود در فهرست انتظار قابل ارتقا هستند.' };
  }
  const cap = computeProgramCapacity(program, registrations);
  if (cap.remainingCapacity <= 0) {
    return { allowed: false, reason: 'ظرفیت برنامه تکمیل است و ارتقا از فهرست انتظار باعث عبور از ظرفیت می‌شود.' };
  }
  return { allowed: true };
}

/* ==================== 3. Surveys Analytics (Actual Stored Responses) ==================== */

export interface SurveyQuestionAnalytics {
  fieldId: string;
  label: string;
  type: FormField['type'];
  answeredCount: number;
  averageRating: number | null;
  optionDistribution: Array<{ label: string; count: number; percent: number }>;
  nps: {
    score: number;
    promoters: number;
    passives: number;
    detractors: number;
  } | null;
}

export interface ComputedSurveyAnalytics {
  totalSubmitted: number;
  draftCount: number;
  withdrawnCount: number;
  invitedCount: number | null;
  completionRatePercent: number | null;
  averageSatisfaction: number | null;
  overallNps: number | null;
  dailyTrends: Array<{ date: string; count: number }>;
  questions: SurveyQuestionAnalytics[];
}

export function computeSurveyAnalytics(params: {
  survey: SurveyDefinition;
  version: FormVersion;
  responses: SurveyResponseRecord[];
}): ComputedSurveyAnalytics {
  const scoped = params.responses.filter((r) => r.surveyId === params.survey.id);
  const submitted = scoped.filter((r) => r.status === 'submitted');
  const draftCount = scoped.filter((r) => r.status === 'draft').length;
  const withdrawnCount = scoped.filter((r) => r.status === 'withdrawn').length;

  const invitedCount =
    params.survey.invitedParticipantIds.length > 0 ? params.survey.invitedParticipantIds.length : null;
  const completionRatePercent =
    invitedCount && invitedCount > 0
      ? Math.min(100, Math.round((submitted.length / invitedCount) * 100))
      : null;

  const dateCounts = new Map<string, number>();
  for (const r of submitted) {
    const day = r.submittedAt.slice(0, 10);
    dateCounts.set(day, (dateCounts.get(day) ?? 0) + 1);
  }
  const dailyTrends = Array.from(dateCounts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  let satisfactionSum = 0;
  let satisfactionCount = 0;
  let overallNps: number | null = null;

  const questions: SurveyQuestionAnalytics[] = params.version.fields
    .filter((f) => f.type !== 'section_heading' && f.type !== 'info_text' && f.type !== 'hidden')
    .map((field) => {
      const values = submitted
        .map((r) => r.answers[field.id])
        .filter((v) => v !== undefined && v !== null && v !== '');

      let averageRating: number | null = null;
      let nps: SurveyQuestionAnalytics['nps'] = null;
      const distMap = new Map<string, number>();

      if (
        field.type === 'rating' ||
        field.type === 'scale' ||
        field.type === 'satisfaction' ||
        field.type === 'opinion_rating' ||
        field.type === 'nps'
      ) {
        const nums = values.map(Number).filter((n) => !Number.isNaN(n));
        if (nums.length > 0) {
          averageRating = Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
          if (field.type === 'satisfaction' || field.type === 'rating') {
            satisfactionSum += nums.reduce((a, b) => a + b, 0);
            satisfactionCount += nums.length;
          }
          if (field.type === 'nps') {
            const promoters = nums.filter((n) => n >= 9).length;
            const passives = nums.filter((n) => n >= 7 && n <= 8).length;
            const detractors = nums.filter((n) => n <= 6).length;
            const score = Math.round(((promoters - detractors) / nums.length) * 100);
            nps = { score, promoters, passives, detractors };
            overallNps = score;
          }
          for (const n of nums) {
            const key = String(n);
            distMap.set(key, (distMap.get(key) ?? 0) + 1);
          }
        }
      } else if (field.type === 'multiple_choice' || field.type === 'ranking') {
        for (const v of values) {
          const items = Array.isArray(v) ? v.map(String) : [String(v)];
          for (const item of items) {
            distMap.set(item, (distMap.get(item) ?? 0) + 1);
          }
        }
      } else if (
        field.type === 'single_choice' ||
        field.type === 'dropdown' ||
        field.type === 'yes_no' ||
        field.type === 'likert'
      ) {
        for (const v of values) {
          const key = String(v);
          distMap.set(key, (distMap.get(key) ?? 0) + 1);
        }
      }

      const denom = values.length || 1;
      const optionDistribution = Array.from(distMap.entries()).map(([label, count]) => ({
        label,
        count,
        percent: Math.round((count / denom) * 100),
      }));

      return {
        fieldId: field.id,
        label: field.label,
        type: field.type,
        answeredCount: values.length,
        averageRating,
        optionDistribution,
        nps,
      };
    });

  return {
    totalSubmitted: submitted.length,
    draftCount,
    withdrawnCount,
    invitedCount,
    completionRatePercent,
    averageSatisfaction:
      satisfactionCount > 0 ? Number((satisfactionSum / satisfactionCount).toFixed(2)) : null,
    overallNps,
    dailyTrends,
    questions,
  };
}

export function sanitizeSurveyExportRows(params: {
  survey: SurveyDefinition;
  version: FormVersion;
  responses: SurveyResponseRecord[];
  participantNameById: Record<string, string>;
}): Array<Record<string, string>> {
  return params.responses
    .filter((r) => r.surveyId === params.survey.id && r.status === 'submitted')
    .map((r, idx) => {
      const base: Record<string, string> = {
        'ردیف': String(idx + 1),
        'تاریخ ثبت': r.submittedAt,
      };
      if (!params.survey.anonymous) {
        base['شرکت‌کننده'] = r.participantId
          ? participantNameByIdSafe(params.participantNameById, r.participantId)
          : 'ثبت‌نشده';
      }
      for (const f of params.version.fields) {
        if (!f.includeInExport || f.type === 'section_heading' || f.type === 'info_text') continue;
        const val = r.answers[f.id];
        base[f.label] = Array.isArray(val) ? val.join('، ') : String(val ?? '');
      }
      return base;
    });
}

function participantNameByIdSafe(map: Record<string, string>, id: string): string {
  return map[id] ?? id;
}

/* ==================== 4. Events & Competitions Lifecycles ==================== */

const VALID_EVENT_TRANSITIONS: Record<EventLifecycleStatus, EventLifecycleStatus[]> = {
  draft: ['scheduled', 'published', 'cancelled', 'archived'],
  scheduled: ['published', 'registration_open', 'cancelled', 'archived'],
  published: ['registration_open', 'registration_closed', 'in_progress', 'cancelled', 'archived'],
  registration_open: ['registration_closed', 'in_progress', 'cancelled', 'archived'],
  registration_closed: ['registration_open', 'in_progress', 'completed', 'cancelled', 'archived'],
  in_progress: ['completed', 'cancelled'],
  completed: ['archived'],
  cancelled: ['archived'],
  archived: ['draft'],
};

export function canTransitionEventStatus(from: EventLifecycleStatus, to: EventLifecycleStatus): boolean {
  return (VALID_EVENT_TRANSITIONS[from] ?? []).includes(to);
}

const VALID_COMPETITION_TRANSITIONS: Record<CompetitionLifecycleStatus, CompetitionLifecycleStatus[]> = {
  draft: ['published', 'cancelled', 'archived'],
  published: ['registration_open', 'cancelled', 'archived'],
  registration_open: ['registration_closed', 'submission_open', 'cancelled'],
  registration_closed: ['submission_open', 'cancelled'],
  submission_open: ['submission_closed', 'cancelled'],
  submission_closed: ['judging', 'cancelled'],
  judging: ['results_pending', 'cancelled'],
  results_pending: ['results_published', 'judging'],
  results_published: ['completed', 'archived'],
  completed: ['archived'],
  cancelled: ['archived'],
  archived: ['draft'],
};

export function canTransitionCompetitionStatus(
  from: CompetitionLifecycleStatus,
  to: CompetitionLifecycleStatus
): boolean {
  return (VALID_COMPETITION_TRANSITIONS[from] ?? []).includes(to);
}

/* ==================== 5. Competition Scoring & Ranking ==================== */

export function computeWeightedEvaluationScore(
  criteria: JudgingCriterion[],
  scoresByCriterion: Record<string, number>
): number {
  if (criteria.length === 0) return 0;
  let totalWeight = criteria.reduce((sum, c) => sum + c.weightPercent, 0);
  if (totalWeight <= 0) totalWeight = 100;

  const weighted = criteria.reduce((sum, criterion) => {
    const raw = Math.max(0, Math.min(criterion.maxScore, Number(scoresByCriterion[criterion.id] ?? 0)));
    const normalized100 = criterion.maxScore > 0 ? (raw / criterion.maxScore) * 100 : 0;
    return sum + normalized100 * (criterion.weightPercent / totalWeight);
  }, 0);

  return Number(weighted.toFixed(2));
}

export function canJudgeScoreEntry(
  competition: CompetitionRecord,
  judgeId: string,
  entryId: string
): boolean {
  const judge = competition.judges.find((j) => j.id === judgeId);
  if (!judge) return false;
  return judge.assignedEntryIds.includes(entryId);
}

export function computeCategoryRankings(params: {
  competition: CompetitionRecord;
  category: CompetitionCategory;
  entries: CompetitionEntry[];
  evaluations: JudgeEvaluation[];
}): ComputedEntryRanking[] {
  const categoryEntries = params.entries.filter(
    (e) =>
      e.competitionId === params.competition.id &&
      e.categoryId === params.category.id &&
      e.status !== 'draft' &&
      e.status !== 'withdrawn' &&
      e.status !== 'disqualified'
  );

  const rawRows = categoryEntries.map((entry) => {
    const validEvals = params.evaluations.filter(
      (ev) =>
        ev.competitionId === params.competition.id &&
        ev.entryId === entry.id &&
        ev.submittedFinal &&
        canJudgeScoreEntry(params.competition, ev.judgeId, entry.id)
    );

    const avgScore =
      validEvals.length > 0
        ? Number(
            (validEvals.reduce((sum, ev) => sum + ev.weightedTotal, 0) / validEvals.length).toFixed(2)
          )
        : 0;

    const finalScore = Number(Math.max(0, avgScore + (entry.manualAdjustment ?? 0)).toFixed(2));

    return {
      entryId: entry.id,
      categoryId: entry.categoryId,
      participantId: entry.participantId,
      teamId: entry.teamId,
      entryTitle: entry.title,
      rank: 0,
      isTied: false,
      averageJudgeScore: avgScore,
      manualAdjustment: entry.manualAdjustment ?? 0,
      finalScore,
      evaluationCount: validEvals.length,
    };
  });

  rawRows.sort((a, b) => b.finalScore - a.finalScore || b.evaluationCount - a.evaluationCount);

  // Standard competition ranking (1, 1, 3 on ties)
  for (let i = 0; i < rawRows.length; i++) {
    if (i > 0 && rawRows[i].finalScore === rawRows[i - 1].finalScore) {
      rawRows[i].rank = rawRows[i - 1].rank;
      rawRows[i].isTied = true;
      rawRows[i - 1].isTied = true;
    } else {
      rawRows[i].rank = i + 1;
    }
  }

  return rawRows.map((row) => ({
    ...row,
    awardLabel:
      row.rank === 1 && row.finalScore > 0
        ? 'رتبه اول (طلا)'
        : row.rank === 2 && row.finalScore > 0
          ? 'رتبه دوم (نقره)'
          : row.rank === 3 && row.finalScore > 0
            ? 'رتبه سوم (برنز)'
            : undefined,
  }));
}

/* ==================== 6. Challenge Progress & Completion ==================== */

export interface ComputedChallengeProgress {
  completedMilestoneIds: string[];
  approvedEvidenceCount: number;
  pendingEvidenceCount: number;
  approvedQuantity: number;
  completionPercent: number;
  isCompletedByRules: boolean;
}

export function computeChallengeProgress(params: {
  challenge: ChallengeRecord;
  participation: ChallengeParticipation;
  progressRecords: ChallengeProgressRecord[];
  evidences: ChallengeEvidenceSubmission[];
}): ComputedChallengeProgress {
  const myProgress = params.progressRecords.filter(
    (p) => p.participationId === params.participation.id && p.challengeId === params.challenge.id
  );
  const myEvidences = params.evidences.filter(
    (e) => e.participationId === params.participation.id && e.challengeId === params.challenge.id
  );

  // Strictly only count approved / auto_approved progress
  const approvedProgress = myProgress.filter(
    (p) => p.reviewStatus === 'approved' || p.reviewStatus === 'auto_approved'
  );
  const approvedEvidences = myEvidences.filter((e) => e.reviewStatus === 'approved');
  const pendingEvidences = myEvidences.filter((e) => e.reviewStatus === 'pending');

  const completedMilestoneIds: string[] = [];

  for (const ms of params.challenge.milestones) {
    const msApprovedDelta = approvedProgress
      .filter((p) => p.milestoneId === ms.id)
      .reduce((sum, p) => sum + p.valueDelta, 0);
    const msHasApprovedEvidence = approvedEvidences.some((e) => e.milestoneId === ms.id);

    const quantitySatisfied = ms.targetValue <= 0 || msApprovedDelta >= ms.targetValue;
    const evidenceSatisfied = !ms.requiresEvidence || msHasApprovedEvidence;

    if (quantitySatisfied && evidenceSatisfied) {
      completedMilestoneIds.push(ms.id);
    }
  }

  const approvedQuantity = approvedProgress.reduce((sum, p) => sum + p.valueDelta, 0);

  let completionPercent = 0;
  if (
    (params.challenge.progressMode === 'milestones' ||
      params.challenge.progressMode === 'approved_evidence') &&
    params.challenge.milestones.length > 0
  ) {
    completionPercent = Math.round(
      (completedMilestoneIds.length / params.challenge.milestones.length) * 100
    );
  } else if (params.challenge.targetQuantity > 0) {
    completionPercent = Math.min(
      100,
      Math.round((approvedQuantity / params.challenge.targetQuantity) * 100)
    );
  }

  const isCompletedByRules = completionPercent >= params.challenge.completionThresholdPercent;

  return {
    completedMilestoneIds,
    approvedEvidenceCount: approvedEvidences.length,
    pendingEvidenceCount: pendingEvidences.length,
    approvedQuantity,
    completionPercent,
    isCompletedByRules,
  };
}
