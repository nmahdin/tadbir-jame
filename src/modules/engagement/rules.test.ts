import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVersionAwareExportRows,
  canJudgeScoreEntry,
  canPromoteWaitlistedRegistration,
  canTransitionCompetitionStatus,
  canTransitionEventStatus,
  canTransitionRegistrationStatus,
  computeCategoryRankings,
  computeChallengeProgress,
  computeProgramCapacity,
  computeSurveyAnalytics,
  computeWeightedEvaluationScore,
  detectCircularFieldDependencies,
  isFieldVisible,
  sanitizeSurveyExportRows,
  validateFormSubmission,
} from './rules';
import type {
  ChallengeEvidenceSubmission,
  ChallengeParticipation,
  ChallengeProgressRecord,
  ChallengeRecord,
  CompetitionEntry,
  CompetitionRecord,
  FormSubmission,
  FormVersion,
  JudgeEvaluation,
  RegistrationProgram,
  RegistrationRecord,
  SurveyDefinition,
  SurveyResponseRecord,
} from './types';

test('1. Forms conditional visibility, conditional required, circular dependency detection & cross-field rules', () => {
  const version: FormVersion = {
    id: 'fv-1',
    formId: 'f-1',
    versionNumber: 1,
    status: 'published',
    publishedAt: '2026-11-01',
    changeNote: 'Initial',
    fields: [
      {
        id: 'fld_mode',
        label: 'نوع حضور',
        type: 'single_choice',
        required: true,
        options: ['حضوری', 'آنلاین'],
        order: 1,
        includeInExport: true,
      },
      {
        id: 'fld_diet',
        label: 'رژیم غذایی',
        type: 'short_text',
        required: false,
        visibilityConditions: [{ sourceFieldId: 'fld_mode', operator: 'equals', value: 'حضوری' }],
        conditionalRequiredRules: [{ sourceFieldId: 'fld_mode', operator: 'equals', value: 'حضوری' }],
        order: 2,
        includeInExport: true,
      },
      {
        id: 'fld_consent',
        label: 'تأیید قوانین',
        type: 'consent',
        required: true,
        order: 3,
        includeInExport: false,
      },
    ],
    crossFieldRules: [
      {
        id: 'cr-1',
        descriptionFa: 'محدودیت ترکیب نامعتبر',
        fieldAId: 'fld_mode',
        operatorA: 'equals',
        valueA: 'حضوری',
        fieldBId: 'fld_diet',
        operatorB: 'equals',
        valueB: 'نامعتبر',
        errorMessageFa: 'ترکیب انتخاب‌شده مجاز نیست.',
      },
    ],
  };

  assert.equal(isFieldVisible(version.fields[1], version.fields, { fld_mode: 'آنلاین' }), false);
  assert.equal(isFieldVisible(version.fields[1], version.fields, { fld_mode: 'حضوری' }), true);

  const onlineValid = validateFormSubmission({
    version,
    answers: { fld_mode: 'آنلاین', fld_consent: true },
  });
  assert.equal(onlineValid.valid, true);

  const inPersonMissingDiet = validateFormSubmission({
    version,
    answers: { fld_mode: 'حضوری', fld_consent: true },
  });
  assert.equal(inPersonMissingDiet.valid, false);
  assert.ok(inPersonMissingDiet.fieldErrors.fld_diet);

  const crossFail = validateFormSubmission({
    version,
    answers: { fld_mode: 'حضوری', fld_diet: 'نامعتبر', fld_consent: true },
  });
  assert.equal(crossFail.valid, false);
  assert.equal(crossFail.crossFieldErrors.length, 1);

  const circular = detectCircularFieldDependencies([
    {
      id: 'a',
      label: 'A',
      type: 'short_text',
      required: false,
      visibilityConditions: [{ sourceFieldId: 'b', operator: 'equals', value: 'x' }],
      order: 1,
      includeInExport: true,
    },
    {
      id: 'b',
      label: 'B',
      type: 'short_text',
      required: false,
      visibilityConditions: [{ sourceFieldId: 'a', operator: 'equals', value: 'y' }],
      order: 2,
      includeInExport: true,
    },
  ]);
  assert.deepEqual(circular.sort(), ['a', 'b']);
});

test('2. Reusable Form versioning preserves historical submissions across versions', () => {
  const v1: FormVersion = {
    id: 'fv-1',
    formId: 'f-1',
    versionNumber: 1,
    status: 'superseded',
    publishedAt: '2026-10-01',
    changeNote: 'v1',
    fields: [
      { id: 'fld_name', label: 'نام کامل', type: 'short_text', required: true, order: 1, includeInExport: true },
    ],
    crossFieldRules: [],
  };
  const v2: FormVersion = {
    id: 'fv-2',
    formId: 'f-1',
    versionNumber: 2,
    status: 'published',
    publishedAt: '2026-11-01',
    changeNote: 'v2 added city',
    fields: [
      { id: 'fld_name', label: 'نام کامل', type: 'short_text', required: true, order: 1, includeInExport: true },
      { id: 'fld_city', label: 'شهر', type: 'short_text', required: true, order: 2, includeInExport: true },
    ],
    crossFieldRules: [],
  };
  const subs: FormSubmission[] = [
    {
      id: 'sub-1',
      formId: 'f-1',
      formVersionId: 'fv-1',
      workspaceId: 'ws-ava-sales',
      participantId: 'p-1',
      answers: { fld_name: 'علی رضایی' },
      attachments: [],
      status: 'submitted',
      reviewStatus: 'approved',
      consentRecords: [],
      submittedAt: '2026-10-05',
      updatedAt: '2026-10-05',
    },
    {
      id: 'sub-2',
      formId: 'f-1',
      formVersionId: 'fv-2',
      workspaceId: 'ws-ava-sales',
      participantId: 'p-2',
      answers: { fld_name: 'مریم شریفی', fld_city: 'اصفهان' },
      attachments: [],
      status: 'submitted',
      reviewStatus: 'pending',
      consentRecords: [],
      submittedAt: '2026-11-05',
      updatedAt: '2026-11-05',
    },
  ];

  const exported = buildVersionAwareExportRows({ versions: [v1, v2], submissions: subs });
  assert.equal(exported.rows.length, 2);
  assert.equal(exported.rows[0]['نسخه فرم'], 'v1');
  assert.equal(exported.rows[0]['نام کامل'], 'علی رضایی');
  assert.equal(exported.rows[1]['نسخه فرم'], 'v2');
  assert.equal(exported.rows[1]['شهر'], 'اصفهان');
});

test('3. Registration lifecycle transitions, capacity calculation & explicit waitlist promotion', () => {
  // Rejected cannot directly become approved without explicit reconsideration
  assert.equal(
    canTransitionRegistrationStatus({ from: 'rejected', to: 'approved' }).allowed,
    false
  );
  assert.equal(
    canTransitionRegistrationStatus({
      from: 'rejected',
      to: 'approved',
      explicitReconsideration: true,
    }).allowed,
    true
  );

  const program: RegistrationProgram = {
    id: 'rp-1',
    workspaceId: 'ws-ava-sales',
    targetType: 'event',
    targetId: 'ev-1',
    title: 'ثبت‌نام همایش',
    openAt: '2026-11-01',
    closeAt: '2026-12-01',
    eligibilityCriteria: 'عموم علاقه‌مندان',
    participantMode: 'individual',
    capacity: 2,
    capacityConsumingStatuses: ['approved'],
    waitlistEnabled: true,
    requiredInfoNote: '',
    formId: 'f-1',
    formVersionId: 'fv-1',
    approvalPolicy: 'manual',
    cancellationAllowed: true,
    maxRegistrationsPerParticipant: 1,
    minTeamSize: 1,
    maxTeamSize: 1,
    isOpen: true,
  };

  const regs: RegistrationRecord[] = [
    {
      id: 'r-1',
      workspaceId: 'ws-ava-sales',
      programId: 'rp-1',
      targetType: 'event',
      targetId: 'ev-1',
      participantId: 'p-1',
      status: 'approved',
      statusHistory: [],
      createdAt: '2026-11-02',
      updatedAt: '2026-11-02',
    },
    {
      id: 'r-2',
      workspaceId: 'ws-ava-sales',
      programId: 'rp-1',
      targetType: 'event',
      targetId: 'ev-1',
      participantId: 'p-2',
      status: 'approved',
      statusHistory: [],
      createdAt: '2026-11-03',
      updatedAt: '2026-11-03',
    },
    {
      id: 'r-3',
      workspaceId: 'ws-ava-sales',
      programId: 'rp-1',
      targetType: 'event',
      targetId: 'ev-1',
      participantId: 'p-3',
      status: 'waitlisted',
      statusHistory: [],
      createdAt: '2026-11-04',
      updatedAt: '2026-11-04',
    },
  ];

  const capFull = computeProgramCapacity(program, regs);
  assert.equal(capFull.isFull, true);
  assert.equal(capFull.remainingCapacity, 0);
  assert.equal(canPromoteWaitlistedRegistration(program, regs, 'r-3').allowed, false);

  // Cancel r-2 -> promotion becomes allowed
  const regsAfterCancel = regs.map((r) => (r.id === 'r-2' ? { ...r, status: 'cancelled' as const } : r));
  const capOpen = computeProgramCapacity(program, regsAfterCancel);
  assert.equal(capOpen.remainingCapacity, 1);
  assert.equal(canPromoteWaitlistedRegistration(program, regsAfterCancel, 'r-3').allowed, true);
});

test('4. Survey analytics computes real NPS, satisfaction average, completion rate & strips anonymous identity', () => {
  const version: FormVersion = {
    id: 'sv-1',
    formId: 'sf-1',
    versionNumber: 1,
    status: 'published',
    publishedAt: '2026-11-01',
    changeNote: 'init',
    fields: [
      { id: 'q_sat', label: 'رضایت کلی', type: 'satisfaction', required: true, min: 1, max: 5, order: 1, includeInExport: true },
      { id: 'q_nps', label: 'پیشنهاد به دیگران', type: 'nps', required: true, min: 0, max: 10, order: 2, includeInExport: true },
    ],
    crossFieldRules: [],
  };
  const survey: SurveyDefinition = {
    id: 'sur-1',
    workspaceId: 'ws-ava-sales',
    title: 'نظرسنجی ناشناس',
    description: '',
    ownerName: 'سارا رضایی',
    status: 'published',
    formId: 'sf-1',
    formVersionId: 'sv-1',
    audienceType: 'event_attendees',
    invitedParticipantIds: ['p-1', 'p-2', 'p-3', 'p-4'],
    openAt: '2026-11-01',
    closeAt: '2026-12-01',
    anonymous: true,
    allowMultipleResponses: false,
    allowDraft: false,
    allowWithdrawal: false,
    maxResponses: 100,
    createdAt: '2026-11-01',
  };
  const responses: SurveyResponseRecord[] = [
    {
      id: 'sr-1',
      workspaceId: 'ws-ava-sales',
      surveyId: 'sur-1',
      surveyVersionId: 'sv-1',
      participantId: null,
      answers: { q_sat: 5, q_nps: 10 },
      status: 'submitted',
      submittedAt: '2026-11-10',
    },
    {
      id: 'sr-2',
      workspaceId: 'ws-ava-sales',
      surveyId: 'sur-1',
      surveyVersionId: 'sv-1',
      participantId: null,
      answers: { q_sat: 3, q_nps: 5 },
      status: 'submitted',
      submittedAt: '2026-11-10',
    },
  ];

  const analytics = computeSurveyAnalytics({ survey, version, responses });
  assert.equal(analytics.totalSubmitted, 2);
  assert.equal(analytics.completionRatePercent, 50);
  assert.equal(analytics.averageSatisfaction, 4);
  // 1 promoter (10), 1 detractor (5) => (1-1)/2 = 0 NPS
  assert.equal(analytics.overallNps, 0);

  const exportRows = sanitizeSurveyExportRows({
    survey,
    version,
    responses,
    participantNameById: { 'p-1': 'علی' },
  });
  assert.equal(exportRows[0]['شرکت‌کننده'], undefined);
});

test('5. Competition judge scoping, weighted scoring, tie handling & valid lifecycle transitions', () => {
  assert.equal(canTransitionEventStatus('published', 'registration_open'), true);
  assert.equal(canTransitionCompetitionStatus('judging', 'results_pending'), true);
  assert.equal(canTransitionCompetitionStatus('draft', 'results_published'), false);

  const comp: CompetitionRecord = {
    id: 'comp-1',
    workspaceId: 'ws-ava-sales',
    title: 'مسابقه طراحی محصول',
    description: '',
    organizerName: 'سارا رضایی',
    eligibilityCriteria: '',
    participationType: 'mixed',
    rulesText: '',
    submissionOpenAt: '2026-11-01',
    submissionCloseAt: '2026-11-20',
    judgingOpenAt: '2026-11-21',
    judgingCloseAt: '2026-11-28',
    allowMultiCategory: true,
    status: 'judging',
    categories: [
      {
        id: 'cat-1',
        name: 'طراحی رابط کاربری',
        description: '',
        eligibility: '',
        capacity: 20,
        maxEntriesPerParticipant: 1,
        submissionRequirements: '',
        rankingRule: 'weighted_average',
        criteria: [
          { id: 'c1', title: 'نوآوری', description: '', maxScore: 10, weightPercent: 60 },
          { id: 'c2', title: 'اجرا', description: '', maxScore: 10, weightPercent: 40 },
        ],
      },
    ],
    judges: [
      {
        id: 'j-1',
        name: 'داور ۱',
        email: 'j1@test.ir',
        responsibility: 'طراحی',
        assignedCategoryIds: ['cat-1'],
        assignedEntryIds: ['e-1', 'e-2'],
      },
    ],
    publishedResult: null,
    createdAt: '2026-11-01',
  };

  assert.equal(canJudgeScoreEntry(comp, 'j-1', 'e-1'), true);
  assert.equal(canJudgeScoreEntry(comp, 'j-1', 'e-999'), false);

  const score = computeWeightedEvaluationScore(comp.categories[0].criteria, { c1: 8, c2: 10 });
  // (80 * 0.6) + (100 * 0.4) = 48 + 40 = 88
  assert.equal(score, 88);

  const entries: CompetitionEntry[] = [
    {
      id: 'e-1',
      workspaceId: 'ws-ava-sales',
      competitionId: 'comp-1',
      categoryId: 'cat-1',
      registrationId: 'r-1',
      participantId: 'p-1',
      title: 'طرح اول',
      summary: '',
      attachments: [],
      status: 'submitted',
      submittedAt: '2026-11-12',
      manualAdjustment: 0,
      createdAt: '2026-11-12',
    },
    {
      id: 'e-2',
      workspaceId: 'ws-ava-sales',
      competitionId: 'comp-1',
      categoryId: 'cat-1',
      registrationId: 'r-2',
      participantId: 'p-2',
      title: 'طرح دوم',
      summary: '',
      attachments: [],
      status: 'submitted',
      submittedAt: '2026-11-12',
      manualAdjustment: 0,
      createdAt: '2026-11-12',
    },
  ];
  const evals: JudgeEvaluation[] = [
    {
      id: 'ev-1',
      workspaceId: 'ws-ava-sales',
      competitionId: 'comp-1',
      entryId: 'e-1',
      judgeId: 'j-1',
      scoresByCriterion: { c1: 8, c2: 10 },
      weightedTotal: 88,
      writtenFeedback: 'عالی',
      submittedFinal: true,
      updatedAt: '2026-11-22',
    },
    {
      id: 'ev-2',
      workspaceId: 'ws-ava-sales',
      competitionId: 'comp-1',
      entryId: 'e-2',
      judgeId: 'j-1',
      scoresByCriterion: { c1: 8, c2: 10 },
      weightedTotal: 88,
      writtenFeedback: 'عالی',
      submittedFinal: true,
      updatedAt: '2026-11-22',
    },
  ];

  const rankings = computeCategoryRankings({
    competition: comp,
    category: comp.categories[0],
    entries,
    evaluations: evals,
  });
  assert.equal(rankings[0].rank, 1);
  assert.equal(rankings[1].rank, 1);
  assert.equal(rankings[0].isTied, true);
  assert.equal(rankings[1].isTied, true);
});

test('6. Challenge progress strictly excludes unreviewed evidence when approval is required', () => {
  const challenge: ChallengeRecord = {
    id: 'ch-1',
    workspaceId: 'ws-ava-sales',
    title: 'چالش ۲۱ روز بهره‌وری',
    description: '',
    objectives: '',
    startAt: '2026-11-01',
    endAt: '2026-11-21',
    eligibility: '',
    participationMode: 'both',
    registrationRequired: true,
    progressMode: 'milestones',
    targetQuantity: 2,
    quantityUnit: 'مرحله',
    completionThresholdPercent: 100,
    evidenceRequirements: 'ارائه گزارش مستند',
    supervisors: ['سارا رضایی'],
    rewardLabel: 'نشان طلایی بهره‌وری',
    rankingEnabled: false,
    status: 'active',
    milestones: [
      {
        id: 'ms-1',
        title: 'مرحله ۱',
        description: '',
        order: 1,
        targetValue: 1,
        unit: 'گام',
        requiresEvidence: true,
        requiresApproval: true,
      },
      {
        id: 'ms-2',
        title: 'مرحله ۲',
        description: '',
        order: 2,
        targetValue: 1,
        unit: 'گام',
        requiresEvidence: false,
        requiresApproval: false,
      },
    ],
    createdAt: '2026-11-01',
  };

  const participation: ChallengeParticipation = {
    id: 'cp-1',
    workspaceId: 'ws-ava-sales',
    challengeId: 'ch-1',
    participantId: 'p-1',
    status: 'in_progress',
    joinedAt: '2026-11-02',
    completedAt: null,
    achievements: [],
  };

  const progressRecords: ChallengeProgressRecord[] = [
    {
      id: 'pr-1',
      workspaceId: 'ws-ava-sales',
      challengeId: 'ch-1',
      participationId: 'cp-1',
      milestoneId: 'ms-1',
      valueDelta: 1,
      note: 'انجام شد',
      recordedAt: '2026-11-05',
      reviewStatus: 'approved',
    },
    {
      id: 'pr-2',
      workspaceId: 'ws-ava-sales',
      challengeId: 'ch-1',
      participationId: 'cp-1',
      milestoneId: 'ms-2',
      valueDelta: 1,
      note: 'انجام شد',
      recordedAt: '2026-11-06',
      reviewStatus: 'auto_approved',
    },
  ];

  // Evidence for ms-1 is still PENDING -> ms-1 MUST NOT count as completed yet!
  const pendingEv: ChallengeEvidenceSubmission[] = [
    {
      id: 'ce-1',
      workspaceId: 'ws-ava-sales',
      challengeId: 'ch-1',
      participationId: 'cp-1',
      milestoneId: 'ms-1',
      summary: 'مدرک مرحله ۱',
      attachment: {
        id: 'att-1',
        fileName: 'proof.pdf',
        mimeType: 'application/pdf',
        sizeKb: 120,
        referenceUrl: 'local://proof.pdf',
        uploadedAt: '2026-11-05',
      },
      reviewStatus: 'pending',
      submittedAt: '2026-11-05',
    },
  ];

  const beforeApproval = computeChallengeProgress({
    challenge,
    participation,
    progressRecords,
    evidences: pendingEv,
  });
  assert.equal(beforeApproval.completionPercent, 50);
  assert.equal(beforeApproval.isCompletedByRules, false);

  // After reviewer approves evidence -> 100% completed!
  const approvedEv = pendingEv.map((e) => ({ ...e, reviewStatus: 'approved' as const }));
  const afterApproval = computeChallengeProgress({
    challenge,
    participation,
    progressRecords,
    evidences: approvedEv,
  });
  assert.equal(afterApproval.completionPercent, 100);
  assert.equal(afterApproval.isCompletedByRules, true);
});
