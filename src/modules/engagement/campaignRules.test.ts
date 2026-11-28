import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCampaignCompletionSnapshot,
  canTransitionCampaignStatus,
  computeCampaignBudgetSummary,
  computeCampaignDerivedMetrics,
  computeConsolidatedAttributionReport,
  computeGoalActualValue,
  evaluateDynamicAudienceParticipants,
  getActivityBlockingPredecessors,
  instantiateCampaignFromTemplate,
  isCampaignCodeUnique,
  validateAndDetectCircularDependencies,
  validateCampaignSchedule,
  validateExpenseAmount,
} from './campaignRules';
import type {
  Campaign,
  CampaignActivity,
  CampaignActivityDependency,
  CampaignAttribution,
  CampaignBudget,
  CampaignExpense,
  CampaignGoal,
  CampaignTemplate,
  ParticipantConsentRecord,
} from './campaignTypes';
import type { Participant } from './types';

const BASE_CAMPAIGN: Campaign = {
  id: 'cmp-1',
  workspaceId: 'ws-1',
  name: 'کمپین ترویج رویداد',
  code: 'EVT-2026',
  description: 'تست',
  campaignType: 'event_promotion',
  objective: 'جذب ثبت‌نام',
  status: 'active',
  priority: 'high',
  ownerUserId: 'usr-1',
  ownerName: 'سارا رضایی',
  startAt: '2026-11-01',
  endAt: '2026-12-15',
  timezone: 'Asia/Tehran',
  targetAudienceId: null,
  plannedBudgetToman: 10_000_000,
  tags: [],
  createdByUserId: 'usr-1',
  createdAt: '2026-11-01',
  updatedAt: '2026-11-01',
  archivedAt: null,
  finalReportSnapshot: null,
};

test('1. Campaign lifecycle transitions, unique workspace codes & schedule validation', () => {
  assert.equal(canTransitionCampaignStatus('draft', 'planned').allowed, true);
  assert.equal(canTransitionCampaignStatus('active', 'completed').allowed, true);
  assert.equal(canTransitionCampaignStatus('completed', 'active').allowed, false);
  assert.equal(canTransitionCampaignStatus('cancelled', 'active').allowed, false);

  assert.equal(isCampaignCodeUnique([BASE_CAMPAIGN], 'ws-1', 'evt-2026'), false);
  assert.equal(isCampaignCodeUnique([BASE_CAMPAIGN], 'ws-2', 'evt-2026'), true);
  assert.equal(isCampaignCodeUnique([BASE_CAMPAIGN], 'ws-1', 'evt-2026', 'cmp-1'), true);

  assert.equal(validateCampaignSchedule('2026-12-10', '2026-12-01').valid, false);
  assert.equal(validateCampaignSchedule('2026-12-01', '2026-12-10').valid, true);
});

test('2. Activity dependency cycle detection, self-dependency prevention & blocking rules', () => {
  const activities: CampaignActivity[] = [
    {
      id: 'a1',
      workspaceId: 'ws-1',
      campaignId: 'cmp-1',
      title: 'انتشار فرم',
      description: '',
      activityType: 'content_preparation',
      status: 'planned',
      assignedUserId: 'usr-1',
      assignedUserName: 'سارا',
      scheduledAt: '2026-11-05',
      startedAt: null,
      completedAt: null,
      relatedEntityType: null,
      relatedEntityId: null,
      createdAt: '2026-11-01',
      updatedAt: '2026-11-01',
    },
    {
      id: 'a2',
      workspaceId: 'ws-1',
      campaignId: 'cmp-1',
      title: 'بازگشایی ثبت‌نام',
      description: '',
      activityType: 'open_registration',
      status: 'planned',
      assignedUserId: 'usr-1',
      assignedUserName: 'سارا',
      scheduledAt: '2026-11-06',
      startedAt: null,
      completedAt: null,
      relatedEntityType: null,
      relatedEntityId: null,
      createdAt: '2026-11-01',
      updatedAt: '2026-11-01',
    },
  ];

  const validDep: CampaignActivityDependency[] = [
    {
      id: 'd1',
      workspaceId: 'ws-1',
      campaignId: 'cmp-1',
      predecessorActivityId: 'a1',
      successorActivityId: 'a2',
      dependencyType: 'finish_to_start',
    },
  ];

  assert.equal(validateAndDetectCircularDependencies('cmp-1', activities, validDep).valid, true);
  assert.equal(getActivityBlockingPredecessors('a2', activities, validDep).length, 1);

  // Self-dependency rejected
  assert.equal(
    validateAndDetectCircularDependencies('cmp-1', activities, [
      { ...validDep[0], predecessorActivityId: 'a1', successorActivityId: 'a1' },
    ]).valid,
    false
  );

  // Circular dependency A1 -> A2 -> A1 rejected
  const cycleRes = validateAndDetectCircularDependencies('cmp-1', activities, [
    ...validDep,
    {
      id: 'd2',
      workspaceId: 'ws-1',
      campaignId: 'cmp-1',
      predecessorActivityId: 'a2',
      successorActivityId: 'a1',
      dependencyType: 'finish_to_start',
    },
  ]);
  assert.equal(cycleRes.valid, false);
  assert.equal(cycleRes.cycleActivityIds.includes('a1'), true);
});

test('3. Dynamic segmentation respects marketing consent & excludes anonymous survey responses', () => {
  const participants: Participant[] = [
    { id: 'p1', tadbirUserId: null, type: 'individual', fullName: 'نفر اول', email: 'a@test.ir', phone: '09120000001', createdAt: '2026-10-01' },
    { id: 'p2', tadbirUserId: null, type: 'individual', fullName: 'نفر دوم', email: 'b@test.ir', phone: '09120000002', createdAt: '2026-10-02' },
    { id: 'p3', tadbirUserId: null, type: 'individual', fullName: 'نفر سوم (فضای دیگر)', email: 'c@test.ir', phone: '09120000003', createdAt: '2026-10-03' },
  ];

  const consents: ParticipantConsentRecord[] = [
    {
      id: 'con-1',
      workspaceId: 'ws-1',
      participantId: 'p1',
      purpose: 'marketing',
      status: 'opted_in',
      channelPreferences: ['email'],
      consentedAt: '2026-10-10',
      withdrawnAt: null,
    },
    {
      id: 'con-2',
      workspaceId: 'ws-1',
      participantId: 'p2',
      purpose: 'marketing',
      status: 'opted_out',
      channelPreferences: [],
      consentedAt: '2026-10-10',
      withdrawnAt: '2026-10-12',
    },
  ];

  const matched = evaluateDynamicAudienceParticipants({
    workspaceId: 'ws-1',
    segmentLogic: 'AND',
    conditions: [{ id: 'c1', field: 'registration_status', operator: 'equals', value: 'approved' }],
    requireMarketingConsent: true,
    participants,
    registrations: [
      { id: 'r1', workspaceId: 'ws-1', programId: 'prog-1', targetType: 'event', targetId: 'ev-1', participantId: 'p1', status: 'approved', statusHistory: [], createdAt: '2026-10-05', updatedAt: '2026-10-05' },
      { id: 'r2', workspaceId: 'ws-1', programId: 'prog-1', targetType: 'event', targetId: 'ev-1', participantId: 'p2', status: 'approved', statusHistory: [], createdAt: '2026-10-05', updatedAt: '2026-10-05' },
      { id: 'r3', workspaceId: 'ws-other', programId: 'prog-other', targetType: 'event', targetId: 'ev-other', participantId: 'p3', status: 'approved', statusHistory: [], createdAt: '2026-10-05', updatedAt: '2026-10-05' },
    ],
    attendances: [],
    surveyResponses: [
      { id: 'sr-anon', workspaceId: 'ws-1', surveyId: 's1', surveyVersionId: 'fv-s1', participantId: null, answers: {}, status: 'submitted', submittedAt: '2026-10-15' },
    ],
    entries: [],
    participations: [],
    consents,
  });

  // Only p1 qualifies (p2 opted out, p3 belongs to another workspace, anonymous survey response ignored)
  assert.deepEqual(matched.map((m) => m.id), ['p1']);
});

test('4. Scenarios A–D: Derived metrics deduplicate registrations across Event + RegistrationProgram links & separate unique participants from actions', () => {
  const derived = computeCampaignDerivedMetrics({
    campaign: BASE_CAMPAIGN,
    todayIso: '2026-11-20',
    repo: {
      forms: [
        {
          id: 'f-sur-1',
          workspaceId: 'ws-1',
          title: 'فرم نظرسنجی',
          description: '',
          category: 'نظرسنجی',
          ownerName: 'سارا',
          purpose: 'survey',
          status: 'published',
          openAt: '2026-11-01',
          closeAt: null,
          submissionsEnabled: true,
          preventDuplicateByParticipant: true,
          allowSubmissionEdit: false,
          allowWithdrawal: false,
          currentVersionId: 'fv-sur-1',
          createdAt: '2026-11-01',
          updatedAt: '2026-11-01',
          versions: [
            {
              id: 'fv-sur-1',
              formId: 'f-sur-1',
              versionNumber: 1,
              status: 'published',
              fields: [
                { id: 'q_sat', label: 'رضایت کلی', type: 'satisfaction', required: true, min: 1, max: 5, order: 1, includeInExport: true },
              ],
              crossFieldRules: [],
              publishedAt: '2026-11-01',
              changeNote: 'v1',
            },
          ],
        },
      ],
      formSubmissions: [],
      registrationPrograms: [
        {
          id: 'prog-ev-1',
          workspaceId: 'ws-1',
          title: 'ثبت‌نام رویداد',
          targetType: 'event',
          targetId: 'ev-1',
          formId: 'f1',
          formVersionId: 'fv-1',
          eligibilityCriteria: 'عموم',
          participantMode: 'individual',
          capacity: 50,
          capacityConsumingStatuses: ['approved'],
          waitlistEnabled: true,
          requiredInfoNote: '',
          approvalPolicy: 'manual',
          cancellationAllowed: true,
          maxRegistrationsPerParticipant: 1,
          minTeamSize: 1,
          maxTeamSize: 1,
          isOpen: true,
          openAt: '2026-11-01',
          closeAt: '2026-12-01',
        },
      ],
      registrations: [
        { id: 'reg-1', workspaceId: 'ws-1', programId: 'prog-ev-1', targetType: 'event', targetId: 'ev-1', participantId: 'p1', status: 'approved', statusHistory: [], createdAt: '2026-11-05', updatedAt: '2026-11-05' },
        { id: 'reg-2', workspaceId: 'ws-1', programId: 'prog-ev-1', targetType: 'event', targetId: 'ev-1', participantId: 'p2', status: 'waitlisted', statusHistory: [], createdAt: '2026-11-06', updatedAt: '2026-11-06' },
      ],
      surveys: [
        {
          id: 'sur-1',
          workspaceId: 'ws-1',
          title: 'نظرسنجی رویداد',
          description: '',
          ownerName: 'سارا',
          status: 'published',
          formId: 'f-sur-1',
          formVersionId: 'fv-sur-1',
          audienceType: 'event_attendees',
          invitedParticipantIds: [],
          openAt: '2026-11-01',
          closeAt: '2026-12-01',
          anonymous: true,
          allowMultipleResponses: false,
          allowDraft: false,
          allowWithdrawal: false,
          maxResponses: 100,
          createdAt: '2026-11-01',
        },
      ],
      surveyResponses: [
        { id: 'sr-1', workspaceId: 'ws-1', surveyId: 'sur-1', surveyVersionId: 'fv-sur-1', participantId: null, answers: { q_sat: 5 }, status: 'submitted', submittedAt: '2026-11-10' },
      ],
      events: [],
      eventAttendances: [
        { id: 'att-1', workspaceId: 'ws-1', eventId: 'ev-1', sessionId: 's1', participantId: 'p1', registrationId: 'reg-1', registrationValidAtCheckIn: true, status: 'checked_in', checkedInAt: '2026-11-12' },
      ],
      competitions: [],
      competitionEntries: [],
      judgeEvaluations: [],
      challenges: [],
      challengeParticipations: [],
      challengeProgressRecords: [],
      challengeEvidences: [],
      campaignActivities: [],
      campaignResourceLinks: [
        { id: 'l1', workspaceId: 'ws-1', campaignId: 'cmp-1', resourceType: 'event', resourceId: 'ev-1', resourceTitleSnapshot: 'رویداد ۱', relationshipType: 'promotion', attachedAt: '2026-11-01', attachedByUserId: 'usr-1' },
        { id: 'l2', workspaceId: 'ws-1', campaignId: 'cmp-1', resourceType: 'registrationProgram', resourceId: 'prog-ev-1', resourceTitleSnapshot: 'برنامه ثبت‌نام', relationshipType: 'primary_target', attachedAt: '2026-11-01', attachedByUserId: 'usr-1' },
        { id: 'l3', workspaceId: 'ws-1', campaignId: 'cmp-1', resourceType: 'survey', resourceId: 'sur-1', resourceTitleSnapshot: 'نظرسنجی ۱', relationshipType: 'feedback_collection', attachedAt: '2026-11-01', attachedByUserId: 'usr-1' },
      ],
      campaignAudiences: [],
      audienceMemberships: [],
      campaignAttributions: [
        { id: 'at1', workspaceId: 'ws-1', campaignId: 'cmp-1', outcomeType: 'registration', outcomeId: 'reg-1', participantId: 'p1', attributionSource: 'direct_reference', attributionRule: 'direct', createdAt: '2026-11-05' },
        { id: 'at2', workspaceId: 'ws-1', campaignId: 'cmp-1', outcomeType: 'event_attendance', outcomeId: 'att-1', participantId: 'p1', attributionSource: 'direct_reference', attributionRule: 'direct', createdAt: '2026-11-12' },
      ],
    },
  });

  // Linking BOTH event AND its registrationProgram must count 2 registrations, NOT 4!
  assert.equal(derived.registrationCount, 2);
  assert.equal(derived.approvedRegistrationCount, 1);
  assert.equal(derived.waitlistedRegistrationCount, 1);
  assert.equal(derived.eventAttendanceCount, 1);
  assert.equal(derived.surveyResponseCount, 1);
  // Same participant p1 did 2 actions -> 1 unique participant, 2 total actions
  assert.equal(derived.uniqueAttributedParticipants, 1);
  assert.equal(derived.totalAttributedActions, 2);

  // Consolidated report across two campaigns referencing the SAME outcome must not double-count
  const crossAttrs: CampaignAttribution[] = [
    { id: 'x1', workspaceId: 'ws-1', campaignId: 'cmp-1', outcomeType: 'registration', outcomeId: 'reg-1', participantId: 'p1', attributionSource: 'direct_reference', attributionRule: 'direct', createdAt: '2026-11-05' },
    { id: 'x2', workspaceId: 'ws-1', campaignId: 'cmp-2', outcomeType: 'registration', outcomeId: 'reg-1', participantId: 'p1', attributionSource: 'manual', attributionRule: 'manual', createdAt: '2026-11-06' },
  ];
  const consolidated = computeConsolidatedAttributionReport(crossAttrs);
  assert.equal(consolidated.totalCampaignLinks, 2);
  assert.equal(consolidated.uniqueOutcomeConversions, 1);
});

test('5. Scenario E: Integer Toman budget calculations, negative expense guard & immutable completion snapshot', () => {
  assert.equal(validateExpenseAmount(-50000, false).valid, false);
  assert.equal(validateExpenseAmount(-50000, true).valid, true);
  assert.equal(validateExpenseAmount(150.5, false).valid, false);

  const budget: CampaignBudget = {
    id: 'b1',
    workspaceId: 'ws-1',
    campaignId: 'cmp-1',
    plannedAmountToman: 10_000_000,
    approvedAmountToman: 9_000_000,
    status: 'approved',
  };
  const expenses: CampaignExpense[] = [
    { id: 'e1', workspaceId: 'ws-1', campaignId: 'cmp-1', category: 'محتوا', description: 'طراحی بنر', amountToman: 2_500_000, incurredAt: '2026-11-05', status: 'approved', relatedActivityId: null, createdByUserId: 'usr-1', createdByName: 'سارا' },
    { id: 'e2', workspaceId: 'ws-1', campaignId: 'cmp-1', category: 'اجرا', description: 'ردشده', amountToman: 1_000_000, incurredAt: '2026-11-06', status: 'rejected', relatedActivityId: null, createdByUserId: 'usr-1', createdByName: 'سارا' },
  ];
  const summary = computeCampaignBudgetSummary({
    campaignPlannedBudgetToman: 10_000_000,
    budget,
    expenses,
  });
  assert.equal(summary.recordedExpensesToman, 2_500_000);
  assert.equal(summary.remainingPlannedToman, 7_500_000);
  assert.equal(summary.utilizationPercent, 25);
  assert.equal(summary.varianceToman, 6_500_000);

  const goal: CampaignGoal = {
    id: 'g1',
    campaignId: 'cmp-1',
    workspaceId: 'ws-1',
    name: '۵۰ ثبت‌نام',
    metricKey: 'registrations_total',
    targetValue: 50,
    unit: 'ثبت‌نام',
    measurementSource: 'auto_linked',
    startAt: '2026-11-01',
    endAt: '2026-12-01',
    status: 'active',
    history: [],
  };
  const derived = {
    totalActivities: 2,
    completedActivities: 2,
    overdueActivities: 0,
    activityCompletionPercent: 100,
    audienceSize: 10,
    formSubmissionCount: 0,
    registrationCount: 25,
    pendingRegistrationCount: 0,
    approvedRegistrationCount: 20,
    rejectedRegistrationCount: 0,
    waitlistedRegistrationCount: 0,
    surveyResponseCount: 0,
    surveyAverageSatisfaction: null,
    eventAttendanceCount: 0,
    competitionEntryCount: 0,
    evaluatedEntryCount: 0,
    publishedCompetitionCount: 0,
    challengeParticipantCount: 0,
    challengeCompletionCount: 0,
    challengeApprovedAchievements: 0,
    uniqueAttributedParticipants: 20,
    totalAttributedActions: 25,
  };
  const progress = computeGoalActualValue({ goal, derivedMetrics: derived, observations: [] });
  assert.equal(progress.actualValue, 25);
  assert.equal(progress.completionPercent, 50);
  assert.equal(progress.met, false);

  const snap = buildCampaignCompletionSnapshot({
    campaign: BASE_CAMPAIGN,
    finalStatus: 'completed',
    completionNotes: 'تکمیل با نیمی از هدف ثبت‌نام',
    capturedAt: '2026-12-16',
    derivedMetrics: derived,
    budgetSummary: summary,
    goals: [goal],
    observations: [],
  });
  assert.equal(snap.unachievedGoalCount, 1);
  assert.equal(snap.goalSnapshots[0].actualValue, 25);
});

test('6. Scenario F: Template instantiation creates new Campaign & Activity IDs and remaps internal dependencies cleanly', () => {
  const template: CampaignTemplate = {
    id: 'tpl-1',
    workspaceId: 'ws-1',
    name: 'قالب رویداد',
    campaignType: 'event_promotion',
    description: 'توضیح قالب',
    objective: 'افزایش ثبت‌نام',
    defaultGoals: [
      { name: 'هدف ثبت‌نام', metricKey: 'registrations_total', targetValue: 100, unit: 'نفر', measurementSource: 'auto_linked' },
    ],
    activityDefinitions: [
      { tempKey: 'k1', title: 'آماده‌سازی فرم', description: '', activityType: 'content_preparation', relativeDayOffset: 0 },
      { tempKey: 'k2', title: 'انتشار اطلاعیه', description: '', activityType: 'announcement', relativeDayOffset: 3 },
    ],
    dependencyDefinitions: [
      { predecessorTempKey: 'k1', successorTempKey: 'k2', dependencyType: 'finish_to_start' },
    ],
    suggestedResourceTypes: ['event', 'registrationProgram'],
    archived: false,
    createdAt: '2026-11-01',
  };

  let seq = 0;
  const inst = instantiateCampaignFromTemplate({
    template,
    workspaceId: 'ws-1',
    name: 'کمپین جدید از قالب',
    code: 'NEW-01',
    ownerUserId: 'usr-1',
    ownerName: 'سارا',
    startAt: '2026-12-01',
    endAt: '2026-12-20',
    plannedBudgetToman: 5_000_000,
    nowIso: '2026-11-26',
    idFactory: (p) => `${p}-${++seq}`,
  });

  assert.equal(inst.activities.length, 2);
  assert.equal(inst.dependencies.length, 1);
  assert.equal(inst.dependencies[0].campaignId, inst.campaign.id);
  assert.equal(inst.dependencies[0].predecessorActivityId, inst.activities[0].id);
  assert.equal(inst.dependencies[0].successorActivityId, inst.activities[1].id);
  assert.equal(inst.activities[1].scheduledAt, '2026-12-04');
  assert.equal(inst.goals[0].campaignId, inst.campaign.id);
});
