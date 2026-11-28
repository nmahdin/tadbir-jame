import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAmendedResultSnapshotFromAppeal,
  buildRegistrationConfirmation,
  canLinkSurveyResponseToCrm,
  computeChallengeProgressV2,
  computeFormAnalytics,
  computeOptionalChallengeLeaderboard,
  computeRoundRankingsWithTieBreak,
  computeSurveyAdvancedAnalytics,
  detectChallengeMilestoneCycles,
  detectEventScheduleConflicts,
  detectFormRuleCycles,
  detectJudgeEntryConflict,
  evaluateAchievementAwardIdempotency,
  evaluateCalculatedFields,
  evaluateIdempotentRegistrationApproval,
  evaluateRegistrationEligibility,
  getVisiblePagesForAnswers,
  instantiateFormFromTemplate,
  selectAdvancingEntriesForRound,
  validateAdvancedFormSubmission,
  validateDomainEntityLink,
  validateEventCheckIn,
  validateEventSessionEnrollment,
  validateFormStructureBeforePublish,
} from './engine';
import { createRecoveryExportJson, migrateEngagementRepoToV7 } from './migration';
import { createSystemFormTemplates } from './seedData';
import { createInitialEngagementSeed } from '../seedData';
import { computeProgramCapacity, canPromoteWaitlistedRegistration } from '../rules';
import type {
  ChallengeEvidenceSubmission,
  ChallengeParticipation,
  ChallengeProgressRecord,
  ChallengeRecord,
  CompetitionCategory,
  CompetitionEntry,
  CompetitionRecord,
  EventAttendanceRecord,
  EventRecord,
  FormVersion,
  JudgeEvaluation,
  Participant,
  RegistrationProgram,
  RegistrationRecord,
  SurveyDefinition,
  SurveyResponseRecord,
  Team,
} from '../types';
import type {
  ChallengeAchievementAward,
  ChallengeAchievementDef,
  ChallengeMilestoneExtension,
  CompetitionAppeal,
  CompetitionResultSnapshot,
  CompetitionRound,
  EventSessionEnrollment,
  EventSessionExtension,
  FormCalculationRule,
  FormConditionalRule,
  FormFieldMetadataExtension,
  FormPage,
  FormSection,
  JudgeConflictDeclaration,
  SurveyInvitation,
} from './types';

/* ==================== Scenario 63: Advanced Multi-Page Form, Matrix, Repeating, Calc, Cross-Field, Versioning & Cycle Guard ==================== */
describe('Scenario 63 — Advanced Form 2.0 Engine', () => {
  const version1: FormVersion = {
    id: 'fv-adv-1',
    formId: 'form-adv',
    versionNumber: 1,
    status: 'published',
    publishedAt: '2026-11-01',
    changeNote: 'نسخه اولیه تست پیشرفته',
    fields: [
      { id: 'f_name', label: 'نام کامل', type: 'short_text', required: true, minLength: 3, order: 1, includeInExport: true },
      { id: 'f_mode', label: 'نوع شرکت', type: 'single_choice', required: true, options: ['فردی', 'تیمی'], order: 2, includeInExport: true },
      { id: 'f_qty', label: 'تعداد بلیت', type: 'number', required: true, min: 1, max: 10, order: 3, includeInExport: true },
      { id: 'f_price', label: 'بهای هر بلیت (تومان)', type: 'number', required: true, min: 0, order: 4, includeInExport: true },
      { id: 'f_total', label: 'جمع کل (تومان)', type: 'number', required: false, order: 5, includeInExport: true },
      {
        id: 'f_matrix',
        label: 'ماتریس ارزیابی مهارت',
        type: 'matrix',
        required: true,
        matrixRows: ['طراحی', 'مهندسی'],
        matrixCols: ['پایه', 'پیشرفته'],
        order: 6,
        includeInExport: true,
      },
      {
        id: 'f_team_members',
        label: 'اعضای تیم',
        type: 'repeating_group',
        required: false,
        repeatingSubFields: [
          { id: 'name', label: 'نام' },
          { id: 'email', label: 'ایمیل' },
        ],
        order: 7,
        includeInExport: true,
      },
    ],
    crossFieldRules: [
      {
        id: 'cf-1',
        descriptionFa: 'محدودیت تعداد بلیت در حالت فردی',
        fieldAId: 'f_mode',
        operatorA: 'equals',
        valueA: 'فردی',
        fieldBId: 'f_qty',
        operatorB: 'gt',
        valueB: 1,
        errorMessageFa: 'در حالت فردی امکان خرید بیش از ۱ بلیت وجود ندارد.',
      },
    ],
  };

  const pages: FormPage[] = [
    { id: 'pg-1', formId: 'form-adv', formVersionId: 'fv-adv-1', title: 'صفحه ۱', order: 1, required: true },
    { id: 'pg-2', formId: 'form-adv', formVersionId: 'fv-adv-1', title: 'صفحه ۲ (تیم)', order: 2, required: false },
  ];

  const sections: FormSection[] = [
    { id: 'sec-1', formId: 'form-adv', formVersionId: 'fv-adv-1', pageId: 'pg-1', title: 'پایه', order: 1 },
    { id: 'sec-2', formId: 'form-adv', formVersionId: 'fv-adv-1', pageId: 'pg-2', title: 'تیم و مهارت', order: 1 },
  ];

  const fieldExtensions: FormFieldMetadataExtension[] = [
    { fieldId: 'f_name', formVersionId: 'fv-adv-1', pageId: 'pg-1', sectionRefId: 'sec-1' },
    { fieldId: 'f_mode', formVersionId: 'fv-adv-1', pageId: 'pg-1', sectionRefId: 'sec-1' },
    { fieldId: 'f_qty', formVersionId: 'fv-adv-1', pageId: 'pg-1', sectionRefId: 'sec-1' },
    { fieldId: 'f_price', formVersionId: 'fv-adv-1', pageId: 'pg-1', sectionRefId: 'sec-1', extendedType: 'currency_toman' },
    { fieldId: 'f_total', formVersionId: 'fv-adv-1', pageId: 'pg-1', sectionRefId: 'sec-1', extendedType: 'calculated', readOnly: true },
    { fieldId: 'f_matrix', formVersionId: 'fv-adv-1', pageId: 'pg-1', sectionRefId: 'sec-1' },
    { fieldId: 'f_team_members', formVersionId: 'fv-adv-1', pageId: 'pg-2', sectionRefId: 'sec-2', minItems: 2, maxItems: 4, noDuplicateItems: true },
  ];

  const conditionalRules: FormConditionalRule[] = [
    {
      id: 'cr-skip-team-page',
      formId: 'form-adv',
      formVersionId: 'fv-adv-1',
      name: 'رد کردن صفحه تیم برای شرکت فردی',
      conditionGroup: { logic: 'AND', clauses: [{ sourceFieldId: 'f_mode', operator: 'equals', value: 'فردی' }] },
      actionType: 'skip_page',
      targetId: 'pg-2',
    },
    {
      id: 'cr-req-members',
      formId: 'form-adv',
      formVersionId: 'fv-adv-1',
      name: 'الزام اعضای تیم برای حالت تیمی',
      conditionGroup: { logic: 'AND', clauses: [{ sourceFieldId: 'f_mode', operator: 'equals', value: 'تیمی' }] },
      actionType: 'require_field',
      targetId: 'f_team_members',
    },
  ];

  const calculationRules: FormCalculationRule[] = [
    {
      id: 'calc-total',
      formId: 'form-adv',
      formVersionId: 'fv-adv-1',
      targetFieldId: 'f_total',
      label: 'مبلغ کل',
      operation: 'multiply',
      operandFieldIds: ['f_qty', 'f_price'],
      isCurrencyToman: true,
    },
  ];

  it('computes integer Toman calculated fields, skips team page for individual, and rejects cross-field violations', () => {
    const calc = evaluateCalculatedFields({
      calculationRules,
      answers: { f_qty: 3, f_price: 250000 },
    });
    assert.equal(calc.f_total, 750000);

    // Individual mode skips pg-2
    const visibleForIndiv = getVisiblePagesForAnswers({
      pages,
      conditionalRules,
      answers: { f_mode: 'فردی' },
    });
    assert.deepEqual(
      visibleForIndiv.map((p) => p.id),
      ['pg-1']
    );

    // Cross-field violation: فردی with qty = 2
    const invalidCross = validateAdvancedFormSubmission({
      version: version1,
      pages,
      sections,
      fieldExtensions,
      conditionalRules,
      calculationRules,
      answers: {
        f_name: 'سارا رضایی',
        f_mode: 'فردی',
        f_qty: 2,
        f_price: 100000,
        f_matrix: { طراحی: 'پیشرفته', مهندسی: 'پایه' },
      },
    });
    assert.equal(invalidCross.valid, false);
    assert.equal(invalidCross.crossFieldErrors.length, 1);

    // Team mode requires >=2 non-duplicate repeating group items
    const invalidTeamMin = validateAdvancedFormSubmission({
      version: version1,
      pages,
      sections,
      fieldExtensions,
      conditionalRules,
      calculationRules,
      answers: {
        f_name: 'تیم آوا',
        f_mode: 'تیمی',
        f_qty: 2,
        f_price: 150000,
        f_matrix: { طراحی: 'پیشرفته', مهندسی: 'پیشرفته' },
        f_team_members: [{ name: 'نفر اول', email: 'a@b.ir' }],
      },
    });
    assert.equal(invalidTeamMin.valid, false);
    assert.ok(invalidTeamMin.fieldErrors.f_team_members);

    // Valid team submission passes cleanly and computes total = 300000
    const validTeam = validateAdvancedFormSubmission({
      version: version1,
      pages,
      sections,
      fieldExtensions,
      conditionalRules,
      calculationRules,
      answers: {
        f_name: 'تیم آوا',
        f_mode: 'تیمی',
        f_qty: 2,
        f_price: 150000,
        f_matrix: { طراحی: 'پیشرفته', مهندسی: 'پیشرفته' },
        f_team_members: [
          { name: 'آرش', email: 'arash@b.ir' },
          { name: 'الهام', email: 'elham@b.ir' },
        ],
      },
    });
    assert.equal(validTeam.valid, true);
    assert.equal(validTeam.computedAnswers.f_total, 300000);
  });

  it('detects circular conditional/calculation dependencies and blocks duplicate formCode before publish', () => {
    const cycle = detectFormRuleCycles({
      fields: version1.fields,
      conditionalRules: [],
      calculationRules: [
        { id: 'c1', formId: 'f', formVersionId: 'v', targetFieldId: 'f_qty', label: 'A', operation: 'sum', operandFieldIds: ['f_price'] },
        { id: 'c2', formId: 'f', formVersionId: 'v', targetFieldId: 'f_price', label: 'B', operation: 'sum', operandFieldIds: ['f_qty'] },
      ],
    });
    assert.ok(cycle.circularFieldIds.includes('f_qty'));
    assert.ok(cycle.circularFieldIds.includes('f_price'));

    const pubCheck = validateFormStructureBeforePublish({
      formCode: 'FRM-DUP',
      existingFormCodesInWorkspace: ['FRM-DUP'],
      version: version1,
      pages,
      sections,
      conditionalRules,
      calculationRules,
    });
    assert.equal(pubCheck.valid, false);
  });

  it('instantiates a form from system template with remapped IDs & calculates real analytics', () => {
    const templates = createSystemFormTemplates();
    assert.ok(templates.length >= 10);
    const purchaseTpl = templates.find((t) => t.id === 'ftpl-purchase-req')!;
    const inst = instantiateFormFromTemplate({
      template: purchaseTpl,
      workspaceId: 'ws-personal-main',
      ownerName: 'سارا رضایی',
      nowIso: '2026-11-27',
    });
    assert.equal(inst.form.workspaceId, 'ws-personal-main');
    assert.equal(inst.calculationRules.length, 1);
    assert.ok(inst.form.versions[0].fields.some((f) => f.id === inst.calculationRules[0].targetFieldId));

    const analytics = computeFormAnalytics({
      form: inst.form,
      submissions: [],
    });
    assert.equal(analytics.totalSubmissions, 0);
  });
});

/* ==================== Scenario 64: Registration Capacity 2, Waitlist Promotion & Idempotent Re-Approval ==================== */
describe('Scenario 64 — Registration Capacity, Waitlist & Idempotency', () => {
  const program: RegistrationProgram = {
    id: 'rp-test',
    workspaceId: 'ws-personal-main',
    targetType: 'event',
    targetId: 'ev-test',
    title: 'برنامه ظرفیت ۲ نفر',
    openAt: '2026-11-01',
    closeAt: '2026-12-30',
    eligibilityCriteria: 'عمومی',
    participantMode: 'individual',
    capacity: 2,
    capacityConsumingStatuses: ['approved'],
    waitlistEnabled: true,
    requiredInfoNote: '',
    formId: 'form-pers-reg',
    formVersionId: 'fv-pers-reg-v2',
    approvalPolicy: 'manual',
    cancellationAllowed: true,
    maxRegistrationsPerParticipant: 1,
    minTeamSize: 1,
    maxTeamSize: 1,
    isOpen: true,
  };

  it('enforces capacity 2, promotes C after A cancels, and makes repeated C approval strictly idempotent', () => {
    const regs: RegistrationRecord[] = [
      { id: 'rA', workspaceId: 'ws-personal-main', programId: 'rp-test', targetType: 'event', targetId: 'ev-test', participantId: 'pA', status: 'approved', statusHistory: [], createdAt: '2026-11-01', updatedAt: '2026-11-01' },
      { id: 'rB', workspaceId: 'ws-personal-main', programId: 'rp-test', targetType: 'event', targetId: 'ev-test', participantId: 'pB', status: 'approved', statusHistory: [], createdAt: '2026-11-02', updatedAt: '2026-11-02' },
      { id: 'rC', workspaceId: 'ws-personal-main', programId: 'rp-test', targetType: 'event', targetId: 'ev-test', participantId: 'pC', status: 'waitlisted', statusHistory: [], createdAt: '2026-11-03', updatedAt: '2026-11-03' },
    ];

    // Full at 2/2 -> cannot promote C yet
    assert.equal(canPromoteWaitlistedRegistration(program, regs, 'rC').allowed, false);
    const fullCheck = evaluateIdempotentRegistrationApproval({ program, registrations: regs, registrationId: 'rC' });
    assert.equal(fullCheck.canApprove, false);

    // Cancel A -> capacity opens (1/2) -> C can be promoted
    regs[0] = { ...regs[0], status: 'cancelled' };
    assert.equal(canPromoteWaitlistedRegistration(program, regs, 'rC').allowed, true);
    const promoteCheck = evaluateIdempotentRegistrationApproval({ program, registrations: regs, registrationId: 'rC' });
    assert.equal(promoteCheck.canApprove, true);

    // Approve C + build confirmation
    regs[2] = { ...regs[2], status: 'approved' };
    const conf = buildRegistrationConfirmation({
      workspaceId: 'ws-personal-main',
      registration: regs[2],
      nowIso: '2026-11-27',
    });
    assert.equal(conf.checkInEligible, true);

    // Repeated approval on C MUST be idempotent and NOT consume additional capacity
    const repeatCheck = evaluateIdempotentRegistrationApproval({ program, registrations: regs, registrationId: 'rC' });
    assert.equal(repeatCheck.canApprove, false);
    assert.equal(repeatCheck.idempotentAlreadyApproved, true);
    assert.equal(computeProgramCapacity(program, regs).consumedCapacity, 2);
  });

  it('enforces eligibility rules (participant type & required consent)', () => {
    const p: Participant = { id: 'pX', tadbirUserId: null, type: 'individual', fullName: 'تست', email: 'x@y.ir', phone: '09120000000', createdAt: '2026-11-01' };
    const res = evaluateRegistrationEligibility({
      program,
      participant: p,
      existingRegistrations: [],
      rules: [{ id: 'er1', programId: 'rp-test', ruleType: 'required_consent', descriptionFa: 'رضایت لازم است', fieldId: 'fld_consent', expectedValue: true }],
      submissionAnswers: { fld_consent: false },
      nowIsoDate: '2026-11-15',
    });
    assert.equal(res.eligible, false);
  });
});

/* ==================== Scenario 65: Anonymous Survey Isolation, Matrix/Ranking & Suppression ==================== */
describe('Scenario 65 — Anonymous Survey & CRM Isolation', () => {
  const anonSurvey: SurveyDefinition = {
    id: 'sur-anon-test',
    workspaceId: 'ws-personal-main',
    title: 'نظرسنجی ناشناس تست',
    description: '',
    ownerName: 'سارا رضایی',
    status: 'published',
    formId: 'f-sur',
    formVersionId: 'fv-sur',
    audienceType: 'event_attendees',
    invitedParticipantIds: ['part-102', 'part-104', 'part-105'],
    openAt: '2026-11-01',
    closeAt: '2026-12-30',
    anonymous: true,
    allowMultipleResponses: false,
    allowDraft: false,
    allowWithdrawal: false,
    maxResponses: 50,
    createdAt: '2026-11-01',
  };

  const surVersion: FormVersion = {
    id: 'fv-sur',
    formId: 'f-sur',
    versionNumber: 1,
    status: 'published',
    publishedAt: '2026-11-01',
    changeNote: 'نسخه اولیه تست',
    fields: [
      { id: 'q_nps', label: 'NPS', type: 'nps', required: true, min: 0, max: 10, order: 1, includeInExport: true },
      { id: 'q_mat', label: 'کیفیت', type: 'matrix', required: true, matrixRows: ['محتوا'], matrixCols: ['خوب', 'عالی'], order: 2, includeInExport: true },
      { id: 'q_rank', label: 'اولویت', type: 'ranking', required: false, options: ['عملی', 'تئوری'], order: 3, includeInExport: true },
    ],
    crossFieldRules: [],
  };

  it('strictly blocks CRM linking for anonymous surveys and respects small-group suppression threshold', () => {
    const crmCheck = canLinkSurveyResponseToCrm(anonSurvey);
    assert.equal(crmCheck.allowed, false);

    const responses: SurveyResponseRecord[] = [
      {
        id: 'sr-1',
        workspaceId: 'ws-personal-main',
        surveyId: 'sur-anon-test',
        surveyVersionId: 'fv-sur',
        participantId: null,
        anonymousDedupeKey: 'anon_hash_1',
        answers: { q_nps: 10, q_mat: { محتوا: 'عالی' }, q_rank: ['عملی', 'تئوری'] },
        status: 'submitted',
        submittedAt: '2026-11-15',
      },
      {
        id: 'sr-2',
        workspaceId: 'ws-personal-main',
        surveyId: 'sur-anon-test',
        surveyVersionId: 'fv-sur',
        participantId: null,
        anonymousDedupeKey: 'anon_hash_2',
        answers: { q_nps: 9, q_mat: { محتوا: 'خوب' }, q_rank: ['عملی', 'تئوری'] },
        status: 'submitted',
        submittedAt: '2026-11-16',
      },
    ];
    assert.ok(responses.every((r) => r.participantId === null));

    const invitations: SurveyInvitation[] = [
      { id: 'i1', workspaceId: 'ws-personal-main', surveyId: 'sur-anon-test', participantId: 'part-102', invitationCode: 'C1', status: 'responded', invitedAt: '2026-11-10', respondedAt: '2026-11-15' },
      { id: 'i2', workspaceId: 'ws-personal-main', surveyId: 'sur-anon-test', participantId: 'part-104', invitationCode: 'C2', status: 'responded', invitedAt: '2026-11-10', respondedAt: '2026-11-16' },
      { id: 'i3', workspaceId: 'ws-personal-main', surveyId: 'sur-anon-test', participantId: 'part-105', invitationCode: 'C3', status: 'invited', invitedAt: '2026-11-10', respondedAt: null },
    ];

    // With threshold 3 and 2 responses -> matrix & ranking breakdown suppressed
    const suppressed = computeSurveyAdvancedAnalytics({
      survey: anonSurvey,
      version: surVersion,
      responses,
      invitations,
      suppressionThreshold: 3,
    });
    assert.equal(suppressed.suppressedByPrivacyThreshold, true);
    assert.equal(suppressed.matrixSummaries[0].rows[0].total, 0);

    // With threshold 0 -> matrix & ranking computed accurately
    const unsuppressed = computeSurveyAdvancedAnalytics({
      survey: anonSurvey,
      version: surVersion,
      responses,
      invitations,
      suppressionThreshold: 0,
    });
    assert.equal(unsuppressed.matrixSummaries[0].rows[0].colCounts['عالی'], 1);
    assert.equal(unsuppressed.rankingSummaries[0].items[0].option, 'عملی');
    assert.equal(unsuppressed.nonResponseCount, 1);
  });
});

/* ==================== Scenario 66: Professional Event — Conflicts, Session Capacity & Duplicate Check-In Guard ==================== */
describe('Scenario 66 — Events 2.0 Schedule Conflicts, Session Capacity & Check-In', () => {
  const ev: EventRecord = {
    id: 'ev-pro',
    workspaceId: 'ws-personal-main',
    title: 'همایش تخصصی',
    description: '',
    category: 'همایش',
    ownerName: 'سارا',
    organizingTeam: ['سارا'],
    format: 'hybrid',
    location: 'تهران',
    startAt: '2026-12-10 09:00',
    endAt: '2026-12-10 15:00',
    timezone: 'Asia/Tehran',
    capacity: 20,
    participationRequirements: '',
    status: 'registration_open',
    registrationState: 'open',
    sessions: [
      { id: 's1', eventId: 'ev-pro', title: 'نشست ۱', description: '', startAt: '2026-12-10 09:30', endAt: '2026-12-10 11:00', location: 'سالن الف', presenter: 'سارا', capacity: 1, eligibilityNote: '' },
      { id: 's2', eventId: 'ev-pro', title: 'نشست ۲ (هم‌زمان)', description: '', startAt: '2026-12-10 10:00', endAt: '2026-12-10 11:30', location: 'سالن الف', presenter: 'سارا', capacity: 5, eligibilityNote: '' },
    ],
    linkedSurveyIds: [],
    attachments: [],
    createdAt: '2026-11-01',
  };

  const sessExts: EventSessionExtension[] = [
    { sessionId: 's1', eventId: 'ev-pro', trackId: null, venueId: 'ven-1', speakerIds: ['spk-1'], sessionStatus: 'scheduled', waitlistEnabled: true, requiresEventRegistration: true },
    { sessionId: 's2', eventId: 'ev-pro', trackId: null, venueId: 'ven-1', speakerIds: ['spk-1'], sessionStatus: 'scheduled', waitlistEnabled: false, requiresEventRegistration: true },
  ];

  it('detects both venue and speaker overlapping schedule conflicts', () => {
    const conflicts = detectEventScheduleConflicts({ sessions: ev.sessions, sessionExtensions: sessExts });
    assert.ok(conflicts.some((c) => c.type === 'venue_conflict'));
    assert.ok(conflicts.some((c) => c.type === 'speaker_conflict'));
  });

  it('enforces independent session capacity & waitlist and blocks duplicate check-in', () => {
    const regs: RegistrationRecord[] = [
      { id: 'rg1', workspaceId: 'ws-personal-main', programId: 'rp', targetType: 'event', targetId: 'ev-pro', participantId: 'p1', status: 'approved', statusHistory: [], createdAt: '2026-11-01', updatedAt: '2026-11-01' },
      { id: 'rg2', workspaceId: 'ws-personal-main', programId: 'rp', targetType: 'event', targetId: 'ev-pro', participantId: 'p2', status: 'approved', statusHistory: [], createdAt: '2026-11-01', updatedAt: '2026-11-01' },
    ];
    const enrollments: EventSessionEnrollment[] = [
      { id: 'e1', workspaceId: 'ws-personal-main', eventId: 'ev-pro', sessionId: 's1', participantId: 'p1', registrationId: 'rg1', status: 'enrolled', enrolledAt: '2026-11-10', updatedAt: '2026-11-10' },
    ];
    // Session s1 has capacity 1 and waitlistEnabled true -> p2 goes to waitlisted
    const enrP2 = validateEventSessionEnrollment({
      event: ev,
      session: ev.sessions[0],
      sessionExtension: sessExts[0],
      participantId: 'p2',
      eventRegistrations: regs,
      existingEnrollments: enrollments,
    });
    assert.equal(enrP2.ok, true);
    assert.equal(enrP2.targetStatus, 'waitlisted');

    // Duplicate check-in is blocked
    const attendances: EventAttendanceRecord[] = [
      { id: 'a1', workspaceId: 'ws-personal-main', eventId: 'ev-pro', sessionId: 's1', participantId: 'p1', registrationId: 'rg1', registrationValidAtCheckIn: true, status: 'checked_in', checkedInAt: '2026-12-10 09:20' },
    ];
    const dupCheckIn = validateEventCheckIn({
      eventId: 'ev-pro',
      sessionId: 's1',
      participantId: 'p1',
      existingAttendances: attendances,
      status: 'checked_in',
    });
    assert.equal(dupCheckIn.ok, false);
  });
});

/* ==================== Scenario 67: Multi-Round Competition, Judge Conflict, Tie-Break, Publish & Appeal Revision ==================== */
describe('Scenario 67 — Competitions 2.0 Conflicts, Multi-Round, Tie-Break & Appeals', () => {
  const cat: CompetitionCategory = {
    id: 'cat-1',
    name: 'رشته اصلی',
    description: '',
    eligibility: '',
    capacity: 10,
    maxEntriesPerParticipant: 1,
    submissionRequirements: '',
    rankingRule: 'weighted_average',
    criteria: [
      { id: 'c1', title: 'نوآوری', description: '', maxScore: 10, weightPercent: 60 },
      { id: 'c2', title: 'اجرا', description: '', maxScore: 10, weightPercent: 40 },
    ],
  };

  const comp: CompetitionRecord = {
    id: 'comp-t',
    workspaceId: 'ws-personal-main',
    title: 'مسابقه دو مرحله‌ای',
    description: '',
    organizerName: 'سارا',
    eligibilityCriteria: '',
    participationType: 'mixed',
    rulesText: '',
    submissionOpenAt: '2026-11-01',
    submissionCloseAt: '2026-11-15',
    judgingOpenAt: '2026-11-16',
    judgingCloseAt: '2026-11-30',
    allowMultiCategory: false,
    status: 'judging',
    categories: [cat],
    judges: [
      { id: 'j1', name: 'داور ۱', email: 'judge1@t.ir', responsibility: '', assignedCategoryIds: ['cat-1'], assignedEntryIds: ['e1', 'e2'] },
      { id: 'j2', name: 'داور ۲ (تعارض)', email: 'p1@t.ir', responsibility: '', assignedCategoryIds: ['cat-1'], assignedEntryIds: ['e1', 'e2'] },
    ],
    publishedResult: null,
    createdAt: '2026-11-01',
  };

  const participants: Participant[] = [
    { id: 'p1', tadbirUserId: null, type: 'individual', fullName: 'شرکت‌کننده ۱', email: 'p1@t.ir', phone: '09120000001', createdAt: '2026-11-01' },
    { id: 'p2', tadbirUserId: null, type: 'individual', fullName: 'شرکت‌کننده ۲', email: 'p2@t.ir', phone: '09120000002', createdAt: '2026-11-01' },
  ];

  const entries: CompetitionEntry[] = [
    { id: 'e1', workspaceId: 'ws-personal-main', competitionId: 'comp-t', categoryId: 'cat-1', registrationId: 'r1', participantId: 'p1', title: 'اثر اول', summary: '', attachments: [], status: 'qualified', submittedAt: '2026-11-05', manualAdjustment: 0, createdAt: '2026-11-05' },
    { id: 'e2', workspaceId: 'ws-personal-main', competitionId: 'comp-t', categoryId: 'cat-1', registrationId: 'r2', participantId: 'p2', title: 'اثر دوم', summary: '', attachments: [], status: 'qualified', submittedAt: '2026-11-05', manualAdjustment: 0, createdAt: '2026-11-05' },
  ];

  it('auto-detects judge/participant conflict, resolves tie-break via highest first criterion, advances top N, and creates revision 2 on appeal preserving revision 1', () => {
    const autoConflict = detectJudgeEntryConflict({
      competition: comp,
      judgeId: 'j2',
      entry: entries[0],
      participants,
      teams: [] as Team[],
      declaredConflicts: [],
    });
    assert.equal(autoConflict.hasConflict, true);

    const declaredConflicts: JudgeConflictDeclaration[] = [
      { id: 'coi-1', workspaceId: 'ws-personal-main', competitionId: 'comp-t', judgeId: 'j2', entryId: 'e1', reasonType: 'judge_is_participant', reasonDetail: 'خود داور است', status: 'active_block', declaredAt: '2026-11-16' },
    ];

    const prelimRound: CompetitionRound = {
      id: 'rnd-1',
      workspaceId: 'ws-personal-main',
      competitionId: 'comp-t',
      categoryId: 'cat-1',
      name: 'مقدماتی',
      stage: 'preliminary',
      order: 1,
      status: 'judging',
      startAt: '2026-11-16',
      endAt: '2026-11-20',
      advancementPolicy: 'top_n',
      advancementTopN: 1,
      minEvaluationsRequired: 1,
      tieBreakerPolicy: 'highest_first_criterion',
      eligibleEntryIds: ['e1', 'e2'],
      advancedEntryIds: [],
      createdAt: '2026-11-01',
    };

    // Both e1 and e2 have weightedTotal 80, but e2 has higher first criterion (9 vs 8) -> e2 wins tie-break!
    // j2's blocked evaluation on e1 (100) MUST be ignored!
    const evaluations: JudgeEvaluation[] = [
      { id: 'ev1', workspaceId: 'ws-personal-main', competitionId: 'comp-t', entryId: 'e1', judgeId: 'j1', scoresByCriterion: { c1: 8, c2: 8 }, weightedTotal: 80, writtenFeedback: '', submittedFinal: true, updatedAt: '2026-11-17' },
      { id: 'ev1_blocked', workspaceId: 'ws-personal-main', competitionId: 'comp-t', entryId: 'e1', judgeId: 'j2', scoresByCriterion: { c1: 10, c2: 10 }, weightedTotal: 100, writtenFeedback: '', submittedFinal: true, updatedAt: '2026-11-17' },
      { id: 'ev2', workspaceId: 'ws-personal-main', competitionId: 'comp-t', entryId: 'e2', judgeId: 'j1', scoresByCriterion: { c1: 9, c2: 6.5 }, weightedTotal: 80, writtenFeedback: '', submittedFinal: true, updatedAt: '2026-11-17' },
    ];

    const rankings = computeRoundRankingsWithTieBreak({
      competition: comp,
      category: cat,
      round: prelimRound,
      entries,
      evaluations,
      declaredConflicts,
    });
    assert.equal(rankings[0].entryId, 'e2');
    assert.equal(rankings[0].rank, 1);
    assert.equal(rankings[1].entryId, 'e1');
    assert.equal(rankings[1].finalScore, 80); // Blocked j2 score was NOT counted

    const advanced = selectAdvancingEntriesForRound({ round: prelimRound, rankings });
    assert.deepEqual(advanced, ['e2']);

    // Immutable snapshot v1 -> Appeal -> revision 2 preserving revision 1
    const snap1: CompetitionResultSnapshot = {
      id: 'snap-1',
      workspaceId: 'ws-personal-main',
      competitionId: 'comp-t',
      categoryId: 'cat-1',
      roundId: 'rnd-1',
      revisionNumber: 1,
      scoringConfigSummary: 'weighted_average',
      tieBreakerApplied: 'highest_first_criterion',
      rankings: rankings.map((r) => ({ ...r })),
      approvedByName: 'سارا رضایی',
      publishedAt: '2026-11-21',
      supersedesSnapshotId: null,
    };
    const appeal: CompetitionAppeal = {
      id: 'app-1',
      workspaceId: 'ws-personal-main',
      competitionId: 'comp-t',
      categoryId: 'cat-1',
      entryId: 'e1',
      participantId: 'p1',
      challengedSnapshotId: 'snap-1',
      reason: 'بازبینی جمع امتیاز معیار دوم',
      status: 'amended',
      assignedReviewerName: 'سارا رضایی',
      submittedAt: '2026-11-22',
      decidedAt: '2026-11-23',
    };
    const snap2 = buildAmendedResultSnapshotFromAppeal({
      previousSnapshot: snap1,
      appeal,
      updatedRankings: [...snap1.rankings].reverse().map((r, i) => ({ ...r, rank: i + 1 })),
      approvedByName: 'سارا رضایی',
      revisionReason: 'تعدیل امتیاز پس از بازبینی',
      nowIso: '2026-11-23',
    });
    assert.equal(snap2.revisionNumber, 2);
    assert.equal(snap2.supersedesSnapshotId, 'snap-1');
    assert.equal(snap1.revisionNumber, 1); // Snapshot 1 remains untouched & immutable
  });
});

/* ==================== Scenario 68: Challenge Prerequisites, Weighted Progress, Idempotent Awards & Optional Leaderboard ==================== */
describe('Scenario 68 — Challenges 2.0 Prerequisites, Anti-Double-Count, Idempotent Awards & Leaderboard', () => {
  const challenge: ChallengeRecord = {
    id: 'chal-t',
    workspaceId: 'ws-personal-main',
    title: 'چالش تیمی دومرحله‌ای',
    description: '',
    objectives: '',
    startAt: '2026-11-01',
    endAt: '2026-12-30',
    eligibility: '',
    participationMode: 'team',
    registrationRequired: false,
    progressMode: 'milestones',
    targetQuantity: 2,
    quantityUnit: 'مرحله',
    completionThresholdPercent: 100,
    evidenceRequirements: '',
    supervisors: ['سارا'],
    rewardLabel: 'نشان قهرمان',
    rankingEnabled: false,
    status: 'active',
    milestones: [
      { id: 'm1', title: 'مرحله ۱', description: '', order: 1, targetValue: 1, unit: 'گام', requiresEvidence: true, requiresApproval: true },
      { id: 'm2', title: 'مرحله ۲', description: '', order: 2, targetValue: 1, unit: 'گام', requiresEvidence: true, requiresApproval: true },
    ],
    createdAt: '2026-11-01',
  };

  it('detects circular prerequisites, blocks m2 until m1 completes, prevents double counting, awards idempotently, and hides leaderboard when rankingEnabled=false', () => {
    const cycle = detectChallengeMilestoneCycles([
      { milestoneId: 'm1', challengeId: 'chal-t', prerequisiteMilestoneIds: ['m2'], weightPercent: 50, verificationPolicy: 'supervisor_review' },
      { milestoneId: 'm2', challengeId: 'chal-t', prerequisiteMilestoneIds: ['m1'], weightPercent: 50, verificationPolicy: 'supervisor_review' },
    ]);
    assert.equal(cycle.length, 2);

    const exts: ChallengeMilestoneExtension[] = [
      { milestoneId: 'm1', challengeId: 'chal-t', prerequisiteMilestoneIds: [], weightPercent: 40, verificationPolicy: 'supervisor_review' },
      { milestoneId: 'm2', challengeId: 'chal-t', prerequisiteMilestoneIds: ['m1'], weightPercent: 60, verificationPolicy: 'supervisor_review' },
    ];
    const part: ChallengeParticipation = {
      id: 'cp1',
      workspaceId: 'ws-personal-main',
      challengeId: 'chal-t',
      participantId: 'part-103',
      teamId: 'team-201',
      status: 'in_progress',
      joinedAt: '2026-11-01',
      completedAt: null,
      achievements: [],
    };
    const progress: ChallengeProgressRecord[] = [
      { id: 'pr1', workspaceId: 'ws-personal-main', challengeId: 'chal-t', participationId: 'cp1', milestoneId: 'm2', valueDelta: 1, note: '', recordedAt: '2026-11-02', reviewStatus: 'approved' },
      // Duplicate record ID to verify anti-double-count
      { id: 'pr1', workspaceId: 'ws-personal-main', challengeId: 'chal-t', participationId: 'cp1', milestoneId: 'm2', valueDelta: 1, note: '', recordedAt: '2026-11-02', reviewStatus: 'approved' },
    ];
    const evidences: ChallengeEvidenceSubmission[] = [
      { id: 'ev_m1_rej', workspaceId: 'ws-personal-main', challengeId: 'chal-t', participationId: 'cp1', milestoneId: 'm1', summary: 'نسخه ۱', attachment: { id: 'a1', fileName: 'v1.pdf', mimeType: 'application/pdf', sizeKb: 10, referenceUrl: 'local://v1.pdf', uploadedAt: '2026-11-02' }, reviewStatus: 'rejected', submittedAt: '2026-11-02' },
      { id: 'ev_m2_ok', workspaceId: 'ws-personal-main', challengeId: 'chal-t', participationId: 'cp1', milestoneId: 'm2', summary: 'مدرک ۲', attachment: { id: 'a2', fileName: 'v2.pdf', mimeType: 'application/pdf', sizeKb: 10, referenceUrl: 'local://v2.pdf', uploadedAt: '2026-11-02' }, reviewStatus: 'approved', submittedAt: '2026-11-02' },
    ];

    // m2 is satisfied raw, but m1 was rejected -> m2 is blocked by prerequisite!
    const pBlocked = computeChallengeProgressV2({
      challenge,
      participation: part,
      progressRecords: progress,
      evidences,
      milestoneExtensions: exts,
    });
    assert.deepEqual(pBlocked.completedMilestoneIds, []);
    assert.deepEqual(pBlocked.blockedByPrerequisiteMilestoneIds, ['m2']);
    assert.equal(pBlocked.approvedQuantity, 1); // Zero double-counting

    // Resubmit & approve m1 -> both m1 (40%) and m2 (60%) complete = 100%!
    const pComplete = computeChallengeProgressV2({
      challenge,
      participation: part,
      progressRecords: [
        ...progress,
        { id: 'pr_m1', workspaceId: 'ws-personal-main', challengeId: 'chal-t', participationId: 'cp1', milestoneId: 'm1', valueDelta: 1, note: '', recordedAt: '2026-11-03', reviewStatus: 'approved' },
      ],
      evidences: [
        ...evidences,
        { id: 'ev_m1_ok', workspaceId: 'ws-personal-main', challengeId: 'chal-t', participationId: 'cp1', milestoneId: 'm1', summary: 'نسخه ۲ اصلاح‌شده', attachment: { id: 'a3', fileName: 'v2.pdf', mimeType: 'application/pdf', sizeKb: 12, referenceUrl: 'local://v2-ok.pdf', uploadedAt: '2026-11-03' }, reviewStatus: 'approved', submittedAt: '2026-11-03' },
      ],
      milestoneExtensions: exts,
    });
    assert.deepEqual(pComplete.completedMilestoneIds, ['m1', 'm2']);
    assert.equal(pComplete.displayCompletionPercent, 100);
    assert.equal(pComplete.isCompletedByRules, true);

    // Achievement award idempotency
    const achDef: ChallengeAchievementDef = {
      id: 'ach-1',
      workspaceId: 'ws-personal-main',
      challengeId: 'chal-t',
      code: 'FIN',
      title: 'اتمام',
      description: '',
      triggerType: 'challenge_complete',
    };
    const existingAwards: ChallengeAchievementAward[] = [
      { id: 'aw-1', workspaceId: 'ws-personal-main', challengeId: 'chal-t', achievementDefId: 'ach-1', participationId: 'cp1', participantId: 'part-103', qualifyingEventKey: 'complete:chal-t:cp1', certificateMetaCode: 'CERT-1', awardedAt: '2026-11-03', awardedByName: 'سارا' },
    ];
    assert.equal(
      evaluateAchievementAwardIdempotency({
        existingAwards,
        achievementDef: achDef,
        participationId: 'cp1',
        qualifyingEventKey: 'complete:chal-t:cp1',
      }).canAward,
      false
    );

    // Leaderboard disabled when rankingEnabled === false
    const lbOff = computeOptionalChallengeLeaderboard({
      challenge,
      participations: [part],
      progressRecords: progress,
      evidences,
      milestoneExtensions: exts,
    });
    assert.equal(lbOff.enabled, false);
    assert.equal(lbOff.rows.length, 0);
  });
});

/* ==================== Scenario 69: Cross-Module DomainEntityLink Workspace Isolation ==================== */
describe('Scenario 69 — Cross-Module Links & Workspace Boundary Enforcement', () => {
  it('allows valid same-workspace links and blocks cross-workspace or duplicate links', () => {
    const ok = validateDomainEntityLink({
      candidate: {
        workspaceId: 'ws-personal-main',
        sourceModule: 'campaigns',
        sourceEntityType: 'campaign',
        sourceEntityId: 'camp-1',
        targetModule: 'events',
        targetEntityType: 'event',
        targetEntityId: 'ev-pers-1',
        relationshipType: 'promotes_event',
        createdByUserId: 'usr-1001',
        createdByName: 'سارا رضایی',
      },
      existingLinks: [],
      sourceWorkspaceId: 'ws-personal-main',
      targetWorkspaceId: 'ws-personal-main',
    });
    assert.equal(ok.ok, true);

    const crossWs = validateDomainEntityLink({
      candidate: {
        workspaceId: 'ws-personal-main',
        sourceModule: 'events',
        sourceEntityType: 'event',
        sourceEntityId: 'ev-pers-1',
        targetModule: 'crm',
        targetEntityType: 'lead',
        targetEntityId: 'lead-ava-1',
        relationshipType: 'generated_lead',
        createdByUserId: 'usr-1001',
        createdByName: 'سارا رضایی',
      },
      existingLinks: [],
      sourceWorkspaceId: 'ws-personal-main',
      targetWorkspaceId: 'ws-ava-sales',
    });
    assert.equal(crossWs.ok, false);
  });
});

/* ==================== Scenario 70: Non-Destructive & Idempotent v6 -> v7 Migration ==================== */
describe('Scenario 70 — Non-Destructive Idempotent Schema v7 Migration', () => {
  it('upgrades a v6 repository preserving 100% of legacy IDs/records and is strictly idempotent on repeated runs', () => {
    const freshV7 = createInitialEngagementSeed();
    // Simulate a legacy v6 payload stripped of all v2 fields
    const legacyV6 = {
      ...freshV7,
      schemaVersion: 6,
      formPages: undefined,
      formSections: undefined,
      formAccessPolicies: undefined,
      registrationConfirmations: undefined,
      competitionRounds: undefined,
      engagementMigrationReport: undefined,
    } as unknown as Parameters<typeof migrateEngagementRepoToV7>[0];

    const migratedOnce = migrateEngagementRepoToV7(legacyV6, { nowIso: '2026-11-27' });
    assert.equal(migratedOnce.schemaVersion, 7);
    assert.equal(migratedOnce.forms.length, freshV7.forms.length);
    assert.equal(migratedOnce.registrations.length, freshV7.registrations.length);
    assert.equal(migratedOnce.events.length, freshV7.events.length);
    assert.equal(migratedOnce.competitions.length, freshV7.competitions.length);
    assert.equal(migratedOnce.challenges.length, freshV7.challenges.length);
    assert.ok(migratedOnce.formTemplates.length >= 12);
    assert.ok(migratedOnce.engagementMigrationReport !== null);

    // Run migration a SECOND time — counts must remain 100% identical (zero duplicates!)
    const migratedTwice = migrateEngagementRepoToV7(migratedOnce, { nowIso: '2026-11-27' });
    assert.equal(migratedTwice.formPages.length, migratedOnce.formPages.length);
    assert.equal(migratedTwice.formAccessPolicies.length, migratedOnce.formAccessPolicies.length);
    assert.equal(migratedTwice.registrationConfirmations.length, migratedOnce.registrationConfirmations.length);
    assert.equal(migratedTwice.competitionRounds.length, migratedOnce.competitionRounds.length);
    assert.equal(migratedTwice.formTemplates.length, migratedOnce.formTemplates.length);

    // Recovery snapshot export produces valid JSON containing repository
    const recovery = JSON.parse(createRecoveryExportJson(migratedTwice));
    assert.equal(recovery.schemaVersion, 7);
    assert.equal(recovery.repository.forms.length, freshV7.forms.length);
  });
});
