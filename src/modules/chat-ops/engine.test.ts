import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialEngagementSeed } from '../engagement/seedData';
import { migrateRepoToChatOpsV14 } from './migration';
import { createInitialChatOpsSeedSlice, CHAT_OPS_CURRENT_SCHEMA_VERSION } from './seedData';
import {
  allocateNextRecordNumber,
  buildEligibleMentions,
  buildMessageEditWithRevision,
  buildOperationalRecordFromFormSubmission,
  canAccessConversation,
  canAccessOperationalRecord,
  canPostInConversation,
  computeChatActivityReport,
  computeConversationUnreadState,
  computeOperationalRecordsReport,
  evaluateOverdueRecordsAndEscalations,
  findExistingDirectConversation,
  searchAuthorizedChatMessages,
  toggleMessageReactionPure,
  validateAndBuildChatMessage,
  validateOperationalFieldValues,
  validateOperationalTransition,
  validateSchemaVersionForPublish,
  wouldCreateOperationalLinkCycle,
} from './engine';
import type { FormSubmission } from '../engagement/types';
import type { OperationalFormIntakeMapping, OperationalRecordSchemaVersion } from './types';

test('Scenario 62: Non-destructive and idempotent v13 -> v14 migration preserves all prior module data', () => {
  const fullV14 = createInitialEngagementSeed();
  // Simulate a v13 repository without Chat & Operational Records slices
  const rawV13 = {
    ...fullV14,
    schemaVersion: 13,
    chatConversations: undefined,
    opsRegistries: undefined,
    opsRecords: undefined,
    coMigrationHistory: undefined,
  } as unknown as ReturnType<typeof createInitialEngagementSeed>;

  const migratedOnce = migrateRepoToChatOpsV14(rawV13);
  assert.equal(migratedOnce.schemaVersion, CHAT_OPS_CURRENT_SCHEMA_VERSION);
  assert.equal(migratedOnce.forms.length, fullV14.forms.length);
  assert.equal(migratedOnce.pmProjects.length, fullV14.pmProjects.length);
  assert.equal(migratedOnce.koNotes.length, fullV14.koNotes.length);
  assert.ok(migratedOnce.chatConversations.length >= 5);
  assert.ok(migratedOnce.opsRecords.length >= 4);
  assert.equal(migratedOnce.coMigrationHistory.length, 1);

  // Re-running migration must be strictly idempotent
  const migratedTwice = migrateRepoToChatOpsV14(migratedOnce);
  assert.equal(migratedTwice.schemaVersion, 14);
  assert.equal(migratedTwice.chatConversations.length, migratedOnce.chatConversations.length);
  assert.equal(migratedTwice.opsRecords.length, migratedOnce.opsRecords.length);
  assert.equal(migratedTwice.coMigrationHistory.length, 1);
});

test('Scenario 63: Direct Messaging deduplication and strict private DM isolation in visibility & search', () => {
  const slice = createInitialChatOpsSeedSlice();
  const dm = slice.chatConversations.find((c) => c.id === 'conv-pers-dm-1001-2002')!;

  // Deduplication prevents duplicate 1-to-1 DMs in same workspace
  const existing = findExistingDirectConversation({
    conversations: slice.chatConversations,
    members: slice.chatMembers,
    workspaceId: 'ws-personal-main',
    userAId: 'usr-2002',
    userBId: 'usr-1001',
  });
  assert.equal(existing?.id, dm.id);

  // No duplicate found in another workspace
  const otherWs = findExistingDirectConversation({
    conversations: slice.chatConversations,
    members: slice.chatMembers,
    workspaceId: 'ws-ava-sales',
    userAId: 'usr-1001',
    userBId: 'usr-2002',
  });
  assert.equal(otherWs, null);

  // Access check: usr-1001 and usr-2002 can access DM; usr-3003 MUST be denied
  assert.equal(
    canAccessConversation({
      conversation: dm,
      members: slice.chatMembers,
      channelConfigs: slice.chatChannelConfigs,
      viewerUserId: 'usr-1001',
      workspaceId: 'ws-personal-main',
    }),
    true
  );
  assert.equal(
    canAccessConversation({
      conversation: dm,
      members: slice.chatMembers,
      channelConfigs: slice.chatChannelConfigs,
      viewerUserId: 'usr-3003',
      workspaceId: 'ws-personal-main',
    }),
    false
  );

  // Authorized search for secret DM token: usr-1001 finds it, usr-3003 gets 0 results
  const saraSearch = searchAuthorizedChatMessages({
    query: 'DM-SECRET-9981',
    workspaceId: 'ws-personal-main',
    viewerUserId: 'usr-1001',
    conversations: slice.chatConversations,
    members: slice.chatMembers,
    channelConfigs: slice.chatChannelConfigs,
    messages: slice.chatMessages,
  });
  assert.equal(saraSearch.length, 1);

  const niloufarSearch = searchAuthorizedChatMessages({
    query: 'DM-SECRET-9981',
    workspaceId: 'ws-personal-main',
    viewerUserId: 'usr-3003',
    conversations: slice.chatConversations,
    members: slice.chatMembers,
    channelConfigs: slice.chatChannelConfigs,
    messages: slice.chatMessages,
  });
  assert.equal(niloufarSearch.length, 0);
});

test('Scenario 64: Private channels & posting policies enforce membership and read-only/admin rules', () => {
  const slice = createInitialChatOpsSeedSlice();
  const privChan = slice.chatConversations.find((c) => c.id === 'conv-pers-private-gov')!;

  // usr-3003 is not a member of private channel
  assert.equal(
    canAccessConversation({
      conversation: privChan,
      members: slice.chatMembers,
      channelConfigs: slice.chatChannelConfigs,
      viewerUserId: 'usr-3003',
      workspaceId: 'ws-personal-main',
    }),
    false
  );

  // Admins-only posting policy blocks regular member usr-2002 while allowing owner usr-1001
  const configsWithAdminsOnly = slice.chatChannelConfigs.map((cfg) =>
    cfg.conversationId === privChan.id ? { ...cfg, postingPolicy: 'admins_only' as const } : cfg
  );
  const memberPost = canPostInConversation({
    conversation: privChan,
    members: slice.chatMembers,
    channelConfigs: configsWithAdminsOnly,
    viewerUserId: 'usr-2002',
    workspaceId: 'ws-personal-main',
  });
  assert.equal(memberPost.allowed, false);

  const ownerPost = canPostInConversation({
    conversation: privChan,
    members: slice.chatMembers,
    channelConfigs: configsWithAdminsOnly,
    viewerUserId: 'usr-1001',
    workspaceId: 'ws-personal-main',
  });
  assert.equal(ownerPost.allowed, true);

  // Archived channel rejects posting while preserving history
  const archivedConv = { ...privChan, status: 'archived' as const };
  const archivedPost = canPostInConversation({
    conversation: archivedConv,
    members: slice.chatMembers,
    channelConfigs: slice.chatChannelConfigs,
    viewerUserId: 'usr-1001',
    workspaceId: 'ws-personal-main',
  });
  assert.equal(archivedPost.allowed, false);
});

test('Scenario 65: Deterministic sequence ordering, idempotency, edits with revisions, eligible-only mentions, reactions & unread math', () => {
  const slice = createInitialChatOpsSeedSlice();
  const gen = slice.chatConversations.find((c) => c.id === 'conv-pers-general')!;
  const privChan = slice.chatConversations.find((c) => c.id === 'conv-pers-private-gov')!;

  // Idempotent message send + XSS script stripping
  const first = validateAndBuildChatMessage({
    existingMessages: slice.chatMessages,
    conversation: gen,
    members: slice.chatMembers,
    channelConfigs: slice.chatChannelConfigs,
    senderUserId: 'usr-2002',
    senderName: 'امیرحسین کاظمی',
    content: 'پیام جدید <script>alert(1)</script> در رشته اول',
    parentMessageId: 'cmsg-1',
    idempotencyKey: 'idem-test-001',
    newMessageId: 'cmsg-new-1',
    nowIso: '2026-11-28T10:00:00.000Z',
  });
  assert.equal(first.ok, true);
  assert.equal(first.deduplicated, false);
  assert.equal(first.message?.sequenceNumber, 4);
  assert.equal(first.message?.content.includes('<script>'), false);

  const allMsgs = [...slice.chatMessages, first.message!];
  const retry = validateAndBuildChatMessage({
    existingMessages: allMsgs,
    conversation: gen,
    members: slice.chatMembers,
    channelConfigs: slice.chatChannelConfigs,
    senderUserId: 'usr-2002',
    senderName: 'امیرحسین کاظمی',
    content: 'تکرار تصادفی',
    parentMessageId: 'cmsg-1',
    idempotencyKey: 'idem-test-001',
    newMessageId: 'cmsg-new-dup',
    nowIso: '2026-11-28T10:00:05.000Z',
  });
  assert.equal(retry.ok, true);
  assert.equal(retry.deduplicated, true);
  assert.equal(retry.message?.id, 'cmsg-new-1');

  // Edit preserves immutable ChatMessageRevision
  const editRes = buildMessageEditWithRevision({
    message: first.message!,
    existingRevisions: slice.chatMessageRevisions,
    editorUserId: 'usr-2002',
    editorName: 'امیرحسین کاظمی',
    editorIsModerator: false,
    allowModeratorEdit: false,
    newContent: 'متن اصلاح‌شده پیام در رشته اول',
    reason: 'تکمیل جزئیات',
    newRevisionId: 'cmrev-new-1',
    nowIso: '2026-11-28T10:05:00.000Z',
  });
  assert.equal(editRes.ok, true);
  assert.equal(editRes.revision?.revisionNumber, 1);
  assert.equal(editRes.revision?.previousContent, first.message!.content);

  // Mentioning unauthorized user usr-3003 in private channel MUST be filtered out (never grants access!)
  const mentions = buildEligibleMentions({
    workspaceId: 'ws-personal-main',
    conversation: privChan,
    messageId: 'cmsg-4',
    targetUserIds: ['usr-2002', 'usr-3003', 'usr-2002'],
    members: slice.chatMembers,
    channelConfigs: slice.chatChannelConfigs,
    existingMentions: slice.chatMentions,
    userDirectory: [
      { userId: 'usr-1001', name: 'سارا رضایی' },
      { userId: 'usr-2002', name: 'امیرحسین کاظمی' },
      { userId: 'usr-3003', name: 'نیلوفر شریفی' },
    ],
    nowIso: '2026-11-28T10:10:00.000Z',
    idFactory: (p) => `${p}-x`,
  });
  assert.equal(mentions.length, 1);
  assert.equal(mentions[0].mentionedUserId, 'usr-2002');

  // Toggle reaction prevents duplicates and toggles off cleanly
  const r1 = toggleMessageReactionPure({
    reactions: slice.chatMessageReactions,
    workspaceId: 'ws-personal-main',
    messageId: 'cmsg-1',
    userId: 'usr-1001',
    userName: 'سارا رضایی',
    reactionKey: '✅',
    nowIso: '2026-11-28T10:12:00.000Z',
    newId: 'creact-new',
  });
  assert.equal(r1.added, true);
  const r2 = toggleMessageReactionPure({
    reactions: r1.nextReactions,
    workspaceId: 'ws-personal-main',
    messageId: 'cmsg-1',
    userId: 'usr-1001',
    userName: 'سارا رضایی',
    reactionKey: '✅',
    nowIso: '2026-11-28T10:13:00.000Z',
    newId: 'creact-new-2',
  });
  assert.equal(r2.added, false);
  assert.equal(r2.nextReactions.length, slice.chatMessageReactions.length);

  // Deterministic unread sequence calculation for usr-1001 (lastReadSequence=2; cmsg-3 is seq=3, cmsg-new-1 is seq=4)
  const unread = computeConversationUnreadState({
    conversationId: gen.id,
    viewerUserId: 'usr-1001',
    members: slice.chatMembers,
    messages: allMsgs,
    mentions: slice.chatMentions,
  });
  assert.equal(unread.unreadTotal, 2);
  assert.equal(unread.unreadThreadReplies, 2);
  assert.equal(unread.unreadMentions, 1);
  assert.equal(unread.latestSequence, 4);
});

test('Scenario 66 & 67: Immutable Schema v1->v2 preservation, unique numbering & field validation', () => {
  const slice = createInitialChatOpsSeedSlice();
  const incV1 = slice.opsSchemaVersions.find((s) => s.id === 'osch-inc-v1')!;
  const incV2 = slice.opsSchemaVersions.find((s) => s.id === 'osch-inc-v2')!;
  const recV1 = slice.opsRecords.find((r) => r.id === 'orec-pers-1')!;
  const recV2 = slice.opsRecords.find((r) => r.id === 'orec-pers-2')!;

  // Historical record remains bound to v1 while newer record uses v2
  assert.equal(recV1.schemaVersionId, 'osch-inc-v1');
  assert.equal(recV2.schemaVersionId, 'osch-inc-v2');
  assert.equal(incV1.fieldDefinitionsSnapshot.length, 4);
  assert.equal(incV2.fieldDefinitionsSnapshot.length, 6);

  // Validating v1 record against its bound v1 schema succeeds even without v2 fields
  const v1Check = validateOperationalFieldValues({
    schema: incV1,
    fieldValues: recV1.fieldValues,
    enforceRequired: true,
  });
  assert.equal(v1Check.ok, true);

  // Publishing an already-published schema is blocked (immutability!)
  const republishCheck = validateSchemaVersionForPublish(incV2);
  assert.equal(republishCheck.ok, false);

  // Validating a new draft v3 succeeds when keys are unique
  const draftV3: OperationalRecordSchemaVersion = {
    ...incV2,
    id: 'osch-inc-v3',
    versionNumber: 3,
    status: 'draft',
    publishedAt: null,
  };
  assert.equal(validateSchemaVersionForPublish(draftV3).ok, true);

  // Numbering allocation is collision-safe and never reuses allocated numbers
  const rule = slice.opsNumberingRules.find((n) => n.id === 'onum-inc')!;
  const alloc = allocateNextRecordNumber({
    rule,
    existingRecordNumbers: slice.opsRecords.map((r) => r.recordNumber),
    referenceYear: '2026',
  });
  assert.equal(alloc.recordNumber, 'INC-2026-0003');
  assert.equal(alloc.updatedRule.nextSequence, 4);
  assert.ok(alloc.updatedRule.allocatedNumbers.includes('INC-2026-0003'));
});

test('Scenario 68: Lifecycle transition guards enforce allowed transitions, roles, comments, evidence & workflow approval', () => {
  const slice = createInitialChatOpsSeedSlice();
  const rec = slice.opsRecords.find((r) => r.id === 'orec-pers-1')!; // status='active'
  const schema = slice.opsSchemaVersions.find((s) => s.id === rec.schemaVersionId)!;

  // Illegal direct jump active -> closed must fail
  const illegalJump = validateOperationalTransition({
    record: rec,
    schema,
    targetStatus: 'closed',
    actorUserId: 'usr-1001',
    actorIsManager: true,
    transitionComment: 'تلاش پرش غیرمجاز',
    recordEvidences: slice.opsEvidences,
  });
  assert.equal(illegalJump.ok, false);

  // active -> resolved requires a comment
  const missingComment = validateOperationalTransition({
    record: rec,
    schema,
    targetStatus: 'resolved',
    actorUserId: 'usr-2002',
    actorIsManager: false,
    transitionComment: '   ',
    recordEvidences: slice.opsEvidences,
  });
  assert.equal(missingComment.ok, false);

  // active -> resolved by assignee with comment succeeds
  const validResolve = validateOperationalTransition({
    record: rec,
    schema,
    targetStatus: 'resolved',
    actorUserId: 'usr-2002',
    actorIsManager: false,
    transitionComment: 'برد تغذیه تعویض و چاپگر تست شد.',
    recordEvidences: slice.opsEvidences,
  });
  assert.equal(validResolve.ok, true);

  // Closing a record whose schema requires workflow approval blocks until approved
  const schemaRequireWf: OperationalRecordSchemaVersion = {
    ...schema,
    workflowPolicySnapshot: {
      workflowDefinitionId: 'wf-ops-close',
      requireApprovalOnSubmit: false,
      requireApprovalOnClose: true,
    },
  };
  const resolvedRec = { ...rec, status: 'resolved', lifecycleStage: 'resolved' as const };
  const blockedClose = validateOperationalTransition({
    record: resolvedRec,
    schema: schemaRequireWf,
    targetStatus: 'closed',
    actorUserId: 'usr-1001',
    actorIsManager: true,
    transitionComment: 'بستن پرونده',
    recordEvidences: slice.opsEvidences,
  });
  assert.equal(blockedClose.ok, false);

  const approvedClose = validateOperationalTransition({
    record: { ...resolvedRec, workflowApprovedForStatus: 'closed' },
    schema: schemaRequireWf,
    targetStatus: 'closed',
    actorUserId: 'usr-1001',
    actorIsManager: true,
    transitionComment: 'بستن پرونده پس از تایید گردش کار',
    recordEvidences: slice.opsEvidences,
  });
  assert.equal(approvedClose.ok, true);

  // Cycle detection blocks parent_of cycles
  const linksWithParent = [
    ...slice.opsLinks,
    {
      id: 'olnk-p1',
      workspaceId: 'ws-personal-main',
      sourceRecordId: 'orec-pers-1',
      targetEntityType: 'operational_record' as const,
      targetEntityId: 'orec-pers-2',
      targetLabel: 'INC-2026-0002',
      relationshipType: 'parent_of' as const,
      createdAt: '2026-11-28T09:00:00.000Z',
    },
  ];
  assert.equal(
    wouldCreateOperationalLinkCycle({
      links: linksWithParent,
      workspaceId: 'ws-personal-main',
      sourceRecordId: 'orec-pers-2',
      targetRecordId: 'orec-pers-1',
      relationshipType: 'parent_of',
    }),
    true
  );
});

test('Scenario 69: Forms Intake conversion is strictly idempotent and preserves sourceFormSubmissionId', () => {
  const slice = createInitialChatOpsSeedSlice();
  const mapping: OperationalFormIntakeMapping = {
    id: 'omap-1',
    workspaceId: 'ws-personal-main',
    name: 'نگاشت فرم ثبت‌نام به پرونده حادثه',
    formId: 'form-pers-reg',
    formVersionId: 'fv-pers-reg-v2',
    registryId: 'oreg-pers-inc',
    recordTypeId: 'ort-pers-inc',
    titleFieldId: 'fld_full_name',
    descriptionFieldId: 'fld_attendance_mode',
    fieldMappings: [{ formFieldId: 'fld_attendance_mode', operationalFieldKey: 'incident_location' }],
    duplicatePolicy: 'idempotent_by_submission',
    initialStatus: 'submitted',
    enabled: true,
    createdAt: '2026-11-28T09:00:00.000Z',
  };
  const submission: FormSubmission = {
    id: 'sub-intake-901',
    formId: 'form-pers-reg',
    formVersionId: 'fv-pers-reg-v2',
    workspaceId: 'ws-personal-main',
    participantId: 'part-102',
    answers: { fld_full_name: 'گزارش ورودی تست آرش محمدی', fld_attendance_mode: 'حضوری' },
    attachments: [],
    status: 'submitted',
    reviewStatus: 'pending',
    consentRecords: [],
    submittedAt: '2026-11-28',
    updatedAt: '2026-11-28',
  };
  const rt = slice.opsRecordTypes.find((t) => t.id === 'ort-pers-inc')!;
  const pubSchema = slice.opsSchemaVersions.find((s) => s.id === rt.currentPublishedSchemaVersionId)!;
  const rule = slice.opsNumberingRules.find((n) => n.id === 'onum-inc')!;

  const res1 = buildOperationalRecordFromFormSubmission({
    submission,
    mapping,
    existingRecords: slice.opsRecords,
    recordType: rt,
    publishedSchema: pubSchema,
    numberingRule: rule,
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    referenceDate: '2026-11-28',
    nowIso: '2026-11-28T12:00:00.000Z',
    newRecordId: 'orec-intake-1',
  });
  assert.equal(res1.ok, true);
  assert.equal(res1.deduplicated, false);
  assert.equal(res1.record?.sourceFormSubmissionId, 'sub-intake-901');
  assert.equal(res1.record?.recordNumber, 'INC-2026-0003');

  // Second run on the exact same submission MUST deduplicate (no duplicate record!)
  const res2 = buildOperationalRecordFromFormSubmission({
    submission,
    mapping,
    existingRecords: [...slice.opsRecords, res1.record!],
    recordType: rt,
    publishedSchema: pubSchema,
    numberingRule: res1.updatedNumberingRule!,
    actorUserId: 'usr-1001',
    actorName: 'سارا رضایی',
    referenceDate: '2026-11-28',
    nowIso: '2026-11-28T12:01:00.000Z',
    newRecordId: 'orec-intake-dup',
  });
  assert.equal(res2.ok, true);
  assert.equal(res2.deduplicated, true);
  assert.equal(res2.record?.id, 'orec-intake-1');
});

test('Scenario 70: Deterministic Overdue & Escalation rules evaluate against demoReferenceDate without auto-closing', () => {
  const slice = createInitialChatOpsSeedSlice();
  const wsRecords = slice.opsRecords.filter((r) => r.workspaceId === 'ws-personal-main');
  const wsSchemas = slice.opsSchemaVersions.filter((s) => s.workspaceId === 'ws-personal-main');

  // On 2026-11-28, INC-2026-0001 (due 2026-11-25) is 3 days overdue -> triggers 2-day rule; INS-2026-0001 is closed so excluded!
  const evals = evaluateOverdueRecordsAndEscalations({
    records: wsRecords,
    schemas: wsSchemas,
    referenceDate: '2026-11-28',
  });
  assert.equal(evals.length, 1);
  assert.equal(evals[0].recordNumber, 'INC-2026-0001');
  assert.equal(evals[0].overdueDays, 3);
  assert.equal(evals[0].triggeredRules.length, 1);
  assert.equal(evals[0].triggeredRules[0].actionType, 'create_followup_action');
});

test('Scenario 71, 72 & 73: Confidential record isolation, Workspace isolation & Grounded Reports exclude private DMs', () => {
  const slice = createInitialChatOpsSeedSlice();

  // Confidential record INC-2026-0002 is hidden from non-manager non-participant usr-3003
  const confRec = slice.opsRecords.find((r) => r.id === 'orec-pers-2')!;
  const regInc = slice.opsRegistries.find((rg) => rg.id === 'oreg-pers-inc')!;
  assert.equal(
    canAccessOperationalRecord({
      record: confRec,
      registry: regInc,
      viewerUserId: 'usr-3003',
      viewerIsManager: false,
      workspaceId: 'ws-personal-main',
    }),
    false
  );
  // Cross-workspace record orec-ava-1 is denied inside ws-personal-main even for managers
  const avaRec = slice.opsRecords.find((r) => r.id === 'orec-ava-1')!;
  assert.equal(
    canAccessOperationalRecord({
      record: avaRec,
      registry: regInc,
      viewerUserId: 'usr-1001',
      viewerIsManager: true,
      workspaceId: 'ws-personal-main',
    }),
    false
  );

  // Chat Activity Report NEVER includes private DMs (conv-pers-dm-1001-2002) and never exposes private channels to usr-3003
  const reportForSara = computeChatActivityReport({
    workspaceId: 'ws-personal-main',
    viewerUserId: 'usr-1001',
    conversations: slice.chatConversations,
    members: slice.chatMembers,
    channelConfigs: slice.chatChannelConfigs,
    messages: slice.chatMessages,
    mentions: slice.chatMentions,
    assetLinks: slice.chatMessageAssetLinks,
    entityLinks: slice.chatMessageEntityLinks,
  });
  assert.equal(
    reportForSara.byChannel.some((c) => c.conversationId === 'conv-pers-dm-1001-2002'),
    false
  );

  const reportForNiloufar = computeChatActivityReport({
    workspaceId: 'ws-personal-main',
    viewerUserId: 'usr-3003',
    conversations: slice.chatConversations,
    members: slice.chatMembers,
    channelConfigs: slice.chatChannelConfigs,
    messages: slice.chatMessages,
    mentions: slice.chatMentions,
    assetLinks: slice.chatMessageAssetLinks,
    entityLinks: slice.chatMessageEntityLinks,
  });
  assert.equal(
    reportForNiloufar.byChannel.some((c) => c.conversationId === 'conv-pers-private-gov'),
    false
  );

  // Operational Records Grounded Report computes exact counts & cycle times
  const wsRecords = slice.opsRecords.filter((r) => r.workspaceId === 'ws-personal-main');
  const opsReport = computeOperationalRecordsReport({
    records: wsRecords,
    registries: slice.opsRegistries,
    recordTypes: slice.opsRecordTypes,
    actions: slice.opsActions,
    referenceDate: '2026-11-28',
  });
  assert.equal(opsReport.totalRecords, 3);
  assert.equal(opsReport.openRecords, 2);
  assert.equal(opsReport.overdueRecords, 1);
  assert.equal(opsReport.closureRatePercent, 33);
  assert.equal(opsReport.averageResolutionDays, 5); // 2026-11-10 -> 2026-11-15
  assert.equal(opsReport.averageClosureDays, 6); // 2026-11-10 -> 2026-11-16
});
