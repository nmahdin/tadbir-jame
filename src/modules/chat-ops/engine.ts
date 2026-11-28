/* ==================== TADBIR Comprehensive — Chat & Operational Records 2.0 Pure Domain Engine ==================== */
/* Deterministic access guards, message ordering/idempotency, unread sequence math, schema validation,
   lifecycle transition guards, unique numbering, overdue/escalation evaluation, Forms intake & grounded reporting */

import type { FormSubmission } from '../engagement/types';
import type {
  ChatChannelConfiguration,
  ChatConversation,
  ChatConversationMember,
  ChatMention,
  ChatMessage,
  ChatMessageAssetLink,
  ChatMessageEntityLink,
  ChatMessageReaction,
  ChatMessageRevision,
  OperationalAction,
  OperationalFieldDefinition,
  OperationalFormIntakeMapping,
  OperationalNumberingRule,
  OperationalRecord,
  OperationalRecordEvidence,
  OperationalRecordLink,
  OperationalRecordSchemaVersion,
  OperationalRecordType,
  OperationalRegistry,
  OperationalTransitionDefinition,
} from './types';

/* ==================== SHARED UTILITIES ==================== */

export function sanitizeChatOpsText(raw: string): string {
  return raw.replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '').trim();
}

export function diffDaysIso(startIso: string, endIso: string): number {
  const s = Date.parse(`${startIso.slice(0, 10)}T00:00:00Z`);
  const e = Date.parse(`${endIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(s) || Number.isNaN(e)) return 0;
  return Math.round((e - s) / 86_400_000);
}

/* ==================== PART I: CHAT PURE DOMAIN ENGINE ==================== */

/**
 * Enforces Workspace isolation + strict private DM / private Channel / Group membership isolation.
 * A private DM or private Channel is NEVER visible to non-members (even workspace managers).
 */
export function canAccessConversation(params: {
  conversation: ChatConversation;
  members: ChatConversationMember[];
  channelConfigs: ChatChannelConfiguration[];
  viewerUserId: string;
  workspaceId: string;
}): boolean {
  const { conversation, members, channelConfigs, viewerUserId, workspaceId } = params;
  if (conversation.workspaceId !== workspaceId) return false;

  const activeMembership = members.find(
    (m) =>
      m.conversationId === conversation.id &&
      m.userId === viewerUserId &&
      m.membershipStatus === 'active'
  );

  if (conversation.conversationType === 'direct' || conversation.conversationType === 'group') {
    return Boolean(activeMembership);
  }

  // Channel or source_linked
  const cfg = channelConfigs.find((c) => c.conversationId === conversation.id);
  if (cfg) {
    if (cfg.accessType === 'workspace_public') return true;
    return Boolean(activeMembership);
  }

  // Default for source_linked without explicit config: require membership or owner
  return Boolean(activeMembership || conversation.ownerUserId === viewerUserId);
}

/** Validates whether viewer can post a message into a conversation */
export function canPostInConversation(params: {
  conversation: ChatConversation;
  members: ChatConversationMember[];
  channelConfigs: ChatChannelConfiguration[];
  viewerUserId: string;
  workspaceId: string;
}): { allowed: boolean; reasonFa?: string } {
  const { conversation, members, channelConfigs, viewerUserId, workspaceId } = params;
  if (conversation.workspaceId !== workspaceId) {
    return { allowed: false, reasonFa: 'گفتگو متعلق به فضای کاری فعلی نیست.' };
  }
  if (conversation.status === 'archived') {
    return { allowed: false, reasonFa: 'این گفتگو بایگانی شده و امکان ارسال پیام جدید وجود ندارد.' };
  }
  if (conversation.status === 'read_only') {
    return { allowed: false, reasonFa: 'این گفتگو در حالت فقط خواندنی (Read-Only) قرار دارد.' };
  }

  const activeMember = members.find(
    (m) =>
      m.conversationId === conversation.id &&
      m.userId === viewerUserId &&
      m.membershipStatus === 'active'
  );

  const cfg = channelConfigs.find((c) => c.conversationId === conversation.id);
  if (cfg) {
    if (cfg.postingPolicy === 'read_only') {
      return { allowed: false, reasonFa: 'سیاست ارسال این کانال فقط خواندنی است.' };
    }
    if (!activeMember) {
      return { allowed: false, reasonFa: 'برای ارسال پیام ابتدا باید عضو این کانال شوید.' };
    }
    if (
      cfg.postingPolicy === 'admins_only' &&
      activeMember.membershipRole !== 'owner' &&
      activeMember.membershipRole !== 'administrator'
    ) {
      return { allowed: false, reasonFa: 'فقط مدیران کانال مجاز به ارسال پیام در این کانال هستند.' };
    }
    return { allowed: true };
  }

  if (!activeMember) {
    return { allowed: false, reasonFa: 'فقط اعضای فعال گفتگو مجاز به ارسال پیام هستند.' };
  }
  return { allowed: true };
}

/** Prevents duplicate 1-to-1 Direct Conversations for the exact same participant pair within a Workspace */
export function findExistingDirectConversation(params: {
  conversations: ChatConversation[];
  members: ChatConversationMember[];
  workspaceId: string;
  userAId: string;
  userBId: string;
}): ChatConversation | null {
  const { conversations, members, workspaceId, userAId, userBId } = params;
  const targetPair = [userAId, userBId].sort().join('::');
  for (const conv of conversations) {
    if (conv.workspaceId !== workspaceId || conv.conversationType !== 'direct') continue;
    const convUsers = members
      .filter((m) => m.conversationId === conv.id && m.membershipStatus === 'active')
      .map((m) => m.userId)
      .sort();
    if (convUsers.length === 2 && convUsers.join('::') === targetPair) {
      return conv;
    }
  }
  return null;
}

/** Validates parent thread target (same conversation, exists, no self-cycle) and enforces idempotencyKey */
export function validateAndBuildChatMessage(params: {
  existingMessages: ChatMessage[];
  conversation: ChatConversation;
  members: ChatConversationMember[];
  channelConfigs: ChatChannelConfiguration[];
  senderUserId: string;
  senderName: string;
  content: string;
  messageType?: ChatMessage['messageType'];
  parentMessageId?: string | null;
  idempotencyKey: string;
  newMessageId: string;
  nowIso: string;
}): { ok: boolean; error?: string; message?: ChatMessage; deduplicated?: boolean } {
  const {
    existingMessages,
    conversation,
    members,
    channelConfigs,
    senderUserId,
    senderName,
    content,
    messageType = 'text',
    parentMessageId = null,
    idempotencyKey,
    newMessageId,
    nowIso,
  } = params;

  const postCheck = canPostInConversation({
    conversation,
    members,
    channelConfigs,
    viewerUserId: senderUserId,
    workspaceId: conversation.workspaceId,
  });
  if (!postCheck.allowed) {
    return { ok: false, error: postCheck.reasonFa };
  }

  const cleanContent = sanitizeChatOpsText(content);
  if (!cleanContent) {
    return { ok: false, error: 'متن پیام نمی‌تواند خالی باشد.' };
  }

  // Idempotency check
  const duplicate = existingMessages.find(
    (m) => m.conversationId === conversation.id && m.idempotencyKey === idempotencyKey
  );
  if (duplicate) {
    return { ok: true, message: duplicate, deduplicated: true };
  }

  const convMessages = existingMessages.filter((m) => m.conversationId === conversation.id);

  // Thread parent validation (same conversation, no circular parent chain)
  if (parentMessageId) {
    const parent = convMessages.find((m) => m.id === parentMessageId);
    if (!parent) {
      return { ok: false, error: 'پیام والد رشته‌گفتگو در این مکالمه یافت نشد.' };
    }
    if (parent.id === newMessageId) {
      return { ok: false, error: 'ارجاع چرخه‌ای در رشته‌گفتگو مجاز نیست.' };
    }
  }

  const maxSeq = convMessages.reduce((acc, m) => Math.max(acc, m.sequenceNumber), 0);

  const msg: ChatMessage = {
    id: newMessageId,
    workspaceId: conversation.workspaceId,
    conversationId: conversation.id,
    senderUserId,
    senderName,
    sequenceNumber: maxSeq + 1,
    messageType,
    content: cleanContent,
    parentMessageId,
    status: 'active',
    createdAt: nowIso,
    editedAt: null,
    deletedAt: null,
    moderatedReason: null,
    idempotencyKey,
    convertedTaskId: null,
  };

  return { ok: true, message: msg, deduplicated: false };
}

/** Edits a message while preserving an immutable ChatMessageRevision snapshot */
export function buildMessageEditWithRevision(params: {
  message: ChatMessage;
  existingRevisions: ChatMessageRevision[];
  editorUserId: string;
  editorName: string;
  editorIsModerator: boolean;
  allowModeratorEdit: boolean;
  newContent: string;
  reason?: string | null;
  newRevisionId: string;
  nowIso: string;
}): { ok: boolean; error?: string; updatedMessage?: ChatMessage; revision?: ChatMessageRevision } {
  const {
    message,
    existingRevisions,
    editorUserId,
    editorName,
    editorIsModerator,
    allowModeratorEdit,
    newContent,
    reason = null,
    newRevisionId,
    nowIso,
  } = params;

  if (message.status === 'deleted' || message.status === 'moderated') {
    return { ok: false, error: 'پیام حذف یا تعدیل‌شده قابل ویرایش نیست.' };
  }
  const isOwner = message.senderUserId === editorUserId;
  if (!isOwner && !(allowModeratorEdit && editorIsModerator)) {
    return { ok: false, error: 'فقط نویسنده پیام مجاز به ویرایش آن است.' };
  }
  const clean = sanitizeChatOpsText(newContent);
  if (!clean) return { ok: false, error: 'متن جدید پیام نمی‌تواند خالی باشد.' };
  if (clean === message.content) return { ok: false, error: 'تغییری در متن پیام ثبت نشده است.' };

  const msgRevs = existingRevisions.filter((r) => r.messageId === message.id);
  const nextRevNum = msgRevs.reduce((acc, r) => Math.max(acc, r.revisionNumber), 0) + 1;

  const revision: ChatMessageRevision = {
    id: newRevisionId,
    workspaceId: message.workspaceId,
    messageId: message.id,
    revisionNumber: nextRevNum,
    previousContent: message.content,
    changedByUserId: editorUserId,
    changedByName: editorName,
    changedAt: nowIso,
    reason,
  };

  const updatedMessage: ChatMessage = {
    ...message,
    content: clean,
    status: 'edited',
    editedAt: nowIso,
  };

  return { ok: true, updatedMessage, revision };
}

/** Deterministic unread calculation derived strictly from actual sequenceNumbers and member lastReadSequence */
export function computeConversationUnreadState(params: {
  conversationId: string;
  viewerUserId: string;
  members: ChatConversationMember[];
  messages: ChatMessage[];
  mentions: ChatMention[];
}): {
  unreadTotal: number;
  unreadThreadReplies: number;
  unreadMentions: number;
  latestSequence: number;
} {
  const { conversationId, viewerUserId, members, messages, mentions } = params;
  const convMsgs = messages.filter((m) => m.conversationId === conversationId);
  const latestSequence = convMsgs.reduce((acc, m) => Math.max(acc, m.sequenceNumber), 0);
  const membership = members.find(
    (m) => m.conversationId === conversationId && m.userId === viewerUserId && m.membershipStatus === 'active'
  );
  const lastRead = membership?.lastReadSequence ?? 0;

  const unreadMsgs = convMsgs.filter(
    (m) =>
      m.sequenceNumber > lastRead &&
      m.senderUserId !== viewerUserId &&
      m.status !== 'deleted'
  );
  const unreadThreadReplies = unreadMsgs.filter((m) => m.parentMessageId !== null).length;
  const unreadMentions = mentions.filter(
    (mt) =>
      mt.conversationId === conversationId &&
      mt.mentionedUserId === viewerUserId &&
      mt.status === 'unread'
  ).length;

  return {
    unreadTotal: unreadMsgs.length,
    unreadThreadReplies,
    unreadMentions,
    latestSequence,
  };
}

/** Validates and builds deduplicated mentions strictly for eligible active conversation members */
export function buildEligibleMentions(params: {
  workspaceId: string;
  conversation: ChatConversation;
  messageId: string;
  targetUserIds: string[];
  members: ChatConversationMember[];
  channelConfigs: ChatChannelConfiguration[];
  existingMentions: ChatMention[];
  userDirectory: Array<{ userId: string; name: string }>;
  nowIso: string;
  idFactory: (prefix: string) => string;
}): ChatMention[] {
  const {
    workspaceId,
    conversation,
    messageId,
    targetUserIds,
    members,
    channelConfigs,
    existingMentions,
    userDirectory,
    nowIso,
    idFactory,
  } = params;

  const uniqueIds = Array.from(new Set(targetUserIds));
  const created: ChatMention[] = [];

  for (const uid of uniqueIds) {
    // Verify eligibility — mentioning NEVER grants access to private conversations!
    const eligible = canAccessConversation({
      conversation,
      members,
      channelConfigs,
      viewerUserId: uid,
      workspaceId,
    });
    if (!eligible) continue;

    const already = existingMentions.some(
      (m) => m.messageId === messageId && m.mentionedUserId === uid
    );
    if (already) continue;

    const user = userDirectory.find((u) => u.userId === uid);
    if (!user) continue;

    created.push({
      id: idFactory('cmnt'),
      workspaceId,
      conversationId: conversation.id,
      messageId,
      mentionedUserId: uid,
      mentionedUserName: user.name,
      status: 'unread',
      createdAt: nowIso,
    });
  }

  return created;
}

/** Prevents duplicate identical reactions by the same user on the same message */
export function toggleMessageReactionPure(params: {
  reactions: ChatMessageReaction[];
  workspaceId: string;
  messageId: string;
  userId: string;
  userName: string;
  reactionKey: string;
  nowIso: string;
  newId: string;
}): { nextReactions: ChatMessageReaction[]; added: boolean } {
  const { reactions, workspaceId, messageId, userId, userName, reactionKey, nowIso, newId } = params;
  const existing = reactions.find(
    (r) => r.messageId === messageId && r.userId === userId && r.reactionKey === reactionKey
  );
  if (existing) {
    return { nextReactions: reactions.filter((r) => r.id !== existing.id), added: false };
  }
  return {
    nextReactions: [
      ...reactions,
      {
        id: newId,
        workspaceId,
        messageId,
        userId,
        userName,
        reactionKey,
        createdAt: nowIso,
      },
    ],
    added: true,
  };
}

/** Authorized Chat search — strictly filters out inaccessible private DMs & private channels */
export function searchAuthorizedChatMessages(params: {
  query: string;
  workspaceId: string;
  viewerUserId: string;
  conversations: ChatConversation[];
  members: ChatConversationMember[];
  channelConfigs: ChatChannelConfiguration[];
  messages: ChatMessage[];
  senderFilter?: string;
  conversationFilter?: string;
  onlyPinnedIds?: Set<string> | null;
  onlyMentionedUserId?: string | null;
  mentions?: ChatMention[];
  dateFrom?: string;
  dateTo?: string;
}): ChatMessage[] {
  const {
    query,
    workspaceId,
    viewerUserId,
    conversations,
    members,
    channelConfigs,
    messages,
    senderFilter = 'all',
    conversationFilter = 'all',
    onlyPinnedIds = null,
    onlyMentionedUserId = null,
    mentions = [],
    dateFrom = '',
    dateTo = '',
  } = params;

  const authorizedConvIds = new Set(
    conversations
      .filter((c) =>
        canAccessConversation({
          conversation: c,
          members,
          channelConfigs,
          viewerUserId,
          workspaceId,
        })
      )
      .map((c) => c.id)
  );

  const q = query.trim().toLowerCase();
  const mentionedMsgIds = onlyMentionedUserId
    ? new Set(mentions.filter((m) => m.mentionedUserId === onlyMentionedUserId).map((m) => m.messageId))
    : null;

  return messages
    .filter((m) => {
      if (m.workspaceId !== workspaceId) return false;
      if (!authorizedConvIds.has(m.conversationId)) return false;
      if (m.status === 'deleted') return false;
      if (senderFilter !== 'all' && m.senderUserId !== senderFilter) return false;
      if (conversationFilter !== 'all' && m.conversationId !== conversationFilter) return false;
      if (onlyPinnedIds && !onlyPinnedIds.has(m.id)) return false;
      if (mentionedMsgIds && !mentionedMsgIds.has(m.id)) return false;
      const msgDate = m.createdAt.slice(0, 10);
      if (dateFrom && msgDate < dateFrom) return false;
      if (dateTo && msgDate > dateTo) return false;
      if (!q) return true;
      return (
        m.content.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export interface ChatActivityReport {
  activeChannelsCount: number;
  activeGroupsCount: number;
  /** Strictly aggregate channel/group activity — NEVER discloses private DM content or unauthorized private counts */
  publicAndAuthorizedChannelMessagesCount: number;
  threadRepliesCount: number;
  sharedAssetsCount: number;
  sharedBusinessLinksCount: number;
  unreadForViewerTotal: number;
  unreadMentionsForViewer: number;
  byChannel: Array<{
    conversationId: string;
    name: string;
    accessType: string;
    activeMembers: number;
    messagesCount: number;
  }>;
}

export function computeChatActivityReport(params: {
  workspaceId: string;
  viewerUserId: string;
  conversations: ChatConversation[];
  members: ChatConversationMember[];
  channelConfigs: ChatChannelConfiguration[];
  messages: ChatMessage[];
  mentions: ChatMention[];
  assetLinks: ChatMessageAssetLink[];
  entityLinks: ChatMessageEntityLink[];
}): ChatActivityReport {
  const {
    workspaceId,
    viewerUserId,
    conversations,
    members,
    channelConfigs,
    messages,
    mentions,
    assetLinks,
    entityLinks,
  } = params;

  const wsConvs = conversations.filter((c) => c.workspaceId === workspaceId);
  const authorizedNonDirect = wsConvs.filter(
    (c) =>
      c.conversationType !== 'direct' &&
      canAccessConversation({
        conversation: c,
        members,
        channelConfigs,
        viewerUserId,
        workspaceId,
      })
  );
  const nonDirectIds = new Set(authorizedNonDirect.map((c) => c.id));

  const authorizedMessages = messages.filter(
    (m) => m.workspaceId === workspaceId && nonDirectIds.has(m.conversationId) && m.status !== 'deleted'
  );
  const authorizedMsgIds = new Set(authorizedMessages.map((m) => m.id));

  // Unread totals strictly for the current viewer's own accessible conversations
  let unreadForViewerTotal = 0;
  let unreadMentionsForViewer = 0;
  for (const c of wsConvs) {
    if (
      canAccessConversation({
        conversation: c,
        members,
        channelConfigs,
        viewerUserId,
        workspaceId,
      })
    ) {
      const u = computeConversationUnreadState({
        conversationId: c.id,
        viewerUserId,
        members,
        messages,
        mentions,
      });
      unreadForViewerTotal += u.unreadTotal;
      unreadMentionsForViewer += u.unreadMentions;
    }
  }

  return {
    activeChannelsCount: authorizedNonDirect.filter(
      (c) => (c.conversationType === 'channel' || c.conversationType === 'source_linked') && c.status !== 'archived'
    ).length,
    activeGroupsCount: authorizedNonDirect.filter(
      (c) => c.conversationType === 'group' && c.status !== 'archived'
    ).length,
    publicAndAuthorizedChannelMessagesCount: authorizedMessages.length,
    threadRepliesCount: authorizedMessages.filter((m) => m.parentMessageId !== null).length,
    sharedAssetsCount: assetLinks.filter((a) => authorizedMsgIds.has(a.messageId)).length,
    sharedBusinessLinksCount: entityLinks.filter((e) => authorizedMsgIds.has(e.messageId)).length,
    unreadForViewerTotal,
    unreadMentionsForViewer,
    byChannel: authorizedNonDirect.map((c) => {
      const cfg = channelConfigs.find((x) => x.conversationId === c.id);
      return {
        conversationId: c.id,
        name: c.name || 'گفتگو بدون نام',
        accessType: cfg?.accessType ?? c.conversationType,
        activeMembers: members.filter((m) => m.conversationId === c.id && m.membershipStatus === 'active').length,
        messagesCount: authorizedMessages.filter((m) => m.conversationId === c.id).length,
      };
    }),
  };
}

/* ==================== PART II: OPERATIONAL RECORDS PURE DOMAIN ENGINE ==================== */

/** Permission check respecting Workspace isolation, Registry access policy & Record classification */
export function canAccessOperationalRecord(params: {
  record: OperationalRecord;
  registry: OperationalRegistry | undefined;
  viewerUserId: string;
  viewerIsManager: boolean;
  workspaceId: string;
}): boolean {
  const { record, registry, viewerUserId, viewerIsManager, workspaceId } = params;
  if (record.workspaceId !== workspaceId) return false;
  if (viewerIsManager) return true;
  const isParticipant =
    record.ownerUserId === viewerUserId ||
    record.assigneeUserId === viewerUserId ||
    record.reviewerUserId === viewerUserId ||
    record.createdByUserId === viewerUserId;
  if (record.classification === 'confidential') return isParticipant;
  if (registry?.accessPolicy === 'restricted_managers') return isParticipant;
  if (registry?.accessPolicy === 'assigned_and_managers') return isParticipant;
  return true;
}

/** Allocates a collision-free, stable record number honoring prefix/year/padLength without ever reusing archived numbers */
export function allocateNextRecordNumber(params: {
  rule: OperationalNumberingRule;
  existingRecordNumbers: string[];
  referenceYear: string;
}): { recordNumber: string; updatedRule: OperationalNumberingRule } {
  const { rule, existingRecordNumbers, referenceYear } = params;
  const usedSet = new Set([...existingRecordNumbers, ...rule.allocatedNumbers]);
  let seq = Math.max(1, rule.nextSequence);
  let candidate = '';
  const pad = Math.max(3, rule.padLength || 4);

  for (let guard = 0; guard < 5000; guard++) {
    const seqStr = String(seq).padStart(pad, '0');
    candidate = rule.includeYear ? `${rule.prefix}-${referenceYear}-${seqStr}` : `${rule.prefix}-${seqStr}`;
    if (!usedSet.has(candidate)) break;
    seq += 1;
  }

  return {
    recordNumber: candidate,
    updatedRule: {
      ...rule,
      nextSequence: seq + 1,
      allocatedNumbers: [...rule.allocatedNumbers, candidate],
    },
  };
}

/** Validates a Draft SchemaVersion before it can be published immutably */
export function validateSchemaVersionForPublish(schema: OperationalRecordSchemaVersion): {
  ok: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (schema.status === 'published') {
    errors.push('این نسخه اسکیما قبلاً منتشر و تغییرناپذیر شده است.');
  }
  if (!schema.fieldDefinitionsSnapshot || schema.fieldDefinitionsSnapshot.length === 0) {
    errors.push('اسکیما باید حداقل یک فیلد تعریف‌شده داشته باشد.');
  }
  const seenKeys = new Set<string>();
  for (const f of schema.fieldDefinitionsSnapshot) {
    if (!f.key.trim()) errors.push('کلید پایدار (key) همه فیلدها باید پر باشد.');
    if (seenKeys.has(f.key)) errors.push(`کلید فیلد تکراری است: ${f.key}`);
    seenKeys.add(f.key);
    if ((f.fieldType === 'single_select' || f.fieldType === 'multi_select') && (!f.options || f.options.length === 0)) {
      errors.push(`فیلد انتخابی «${f.label}» باید حداقل یک گزینه داشته باشد.`);
    }
  }
  if (!schema.statusDefinitionsSnapshot || schema.statusDefinitionsSnapshot.length < 2) {
    errors.push('اسکیما باید حداقل ۲ وضعیت معتبر چرخه عمر داشته باشد.');
  }
  return { ok: errors.length === 0, errors };
}

/** Validates structured fieldValues against a record's exact bound OperationalRecordSchemaVersion */
export function validateOperationalFieldValues(params: {
  schema: OperationalRecordSchemaVersion;
  fieldValues: Record<string, unknown>;
  enforceRequired: boolean;
}): { ok: boolean; errors: string[] } {
  const { schema, fieldValues, enforceRequired } = params;
  const errors: string[] = [];

  for (const field of schema.fieldDefinitionsSnapshot) {
    // Evaluate declarative visibility condition
    if (field.visibleWhen) {
      const depVal = String(fieldValues[field.visibleWhen.fieldKey] ?? '');
      if (depVal !== field.visibleWhen.equalsValue) continue;
    }

    const val = fieldValues[field.key];
    const isEmpty =
      val === undefined ||
      val === null ||
      (typeof val === 'string' && val.trim() === '') ||
      (Array.isArray(val) && val.length === 0);

    if (enforceRequired && field.required && isEmpty) {
      errors.push(`فیلد الزامی «${field.label}» تکمیل نشده است.`);
      continue;
    }
    if (isEmpty) continue;

    if (field.fieldType === 'integer') {
      const n = Number(val);
      if (!Number.isInteger(n)) errors.push(`فیلد «${field.label}» باید عدد صحیح باشد.`);
      if (typeof field.min === 'number' && n < field.min) {
        errors.push(`مقدار «${field.label}» نمی‌تواند کمتر از ${field.min} باشد.`);
      }
      if (typeof field.max === 'number' && n > field.max) {
        errors.push(`مقدار «${field.label}» نمی‌تواند بیشتر از ${field.max} باشد.`);
      }
    } else if (field.fieldType === 'decimal') {
      const n = Number(val);
      if (!Number.isFinite(n)) errors.push(`فیلد «${field.label}» باید عدد معتبر باشد.`);
    } else if (field.fieldType === 'single_select' && field.options && field.options.length > 0) {
      if (!field.options.includes(String(val))) {
        errors.push(`مقدار انتخاب‌شده برای «${field.label}» در فهرست گزینه‌های مجاز نیست.`);
      }
    } else if (field.fieldType === 'multi_select' && field.options && field.options.length > 0) {
      const arr = Array.isArray(val) ? val.map(String) : [String(val)];
      for (const item of arr) {
        if (!field.options.includes(item)) {
          errors.push(`گزینه «${item}» در فیلد «${field.label}» مجاز نیست.`);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

/** Validates an OperationalRecord lifecycle transition against schema transition rules, required fields, comments, evidence & workflows */
export function validateOperationalTransition(params: {
  record: OperationalRecord;
  schema: OperationalRecordSchemaVersion;
  targetStatus: string;
  actorUserId: string;
  actorIsManager: boolean;
  transitionComment: string;
  recordEvidences: OperationalRecordEvidence[];
}): { ok: boolean; errors: string[]; transition?: OperationalTransitionDefinition } {
  const { record, schema, targetStatus, actorUserId, actorIsManager, transitionComment, recordEvidences } = params;
  const errors: string[] = [];

  const transition = schema.transitionDefinitionsSnapshot.find(
    (t) => t.fromStatus === record.status && t.toStatus === targetStatus
  );
  if (!transition) {
    return {
      ok: false,
      errors: [`انتقال مستقیم از وضعیت «${record.status}» به «${targetStatus}» در تعریف چرخه عمر مجاز نیست.`],
    };
  }

  const isOwnerOrAssignee =
    record.ownerUserId === actorUserId || record.assigneeUserId === actorUserId;
  const isReviewer = record.reviewerUserId === actorUserId;

  if (transition.requiredRole === 'manager_only' && !actorIsManager) {
    errors.push('این انتقال وضعیت فقط توسط مدیر مجاز است.');
  } else if (transition.requiredRole === 'reviewer_or_manager' && !actorIsManager && !isReviewer) {
    errors.push('این انتقال وضعیت نیازمند نقش بازبین یا مدیر است.');
  } else if (transition.requiredRole === 'assignee_or_owner' && !actorIsManager && !isOwnerOrAssignee) {
    errors.push('فقط مالک، مسئول اجرا یا مدیر مجاز به این تغییر وضعیت هستند.');
  }

  // Validate schema required fields when leaving draft
  if (record.status === 'draft' && targetStatus !== 'cancelled') {
    const fCheck = validateOperationalFieldValues({
      schema,
      fieldValues: record.fieldValues,
      enforceRequired: true,
    });
    errors.push(...fCheck.errors);
  }

  // Transition-specific required fields
  for (const fk of transition.requiredFieldKeys) {
    const v = record.fieldValues[fk];
    if (v === undefined || v === null || String(v).trim() === '') {
      const fLabel = schema.fieldDefinitionsSnapshot.find((f) => f.key === fk)?.label ?? fk;
      errors.push(`برای انتقال به «${targetStatus}» تکمیل فیلد «${fLabel}» الزامی است.`);
    }
  }

  if (transition.requireComment && !sanitizeChatOpsText(transitionComment)) {
    errors.push('ثبت توضیح / دلیل برای این تغییر وضعیت الزامی است.');
  }

  if (transition.requireEvidence) {
    const activeEv = recordEvidences.filter((e) => e.recordId === record.id && e.status !== 'rejected');
    if (activeEv.length === 0) {
      errors.push('برای این انتقال وضعیت، پیوست حداقل یک مدرک/شاهد معتبر الزامی است.');
    }
  }

  if (
    (transition.requireWorkflowApproval ||
      (targetStatus === 'closed' && schema.workflowPolicySnapshot.requireApprovalOnClose)) &&
    record.workflowApprovedForStatus !== targetStatus
  ) {
    errors.push('این انتقال نیازمند تأیید گردش کار (Workflow) قبل از اعمال نهایی است.');
  }

  return { ok: errors.length === 0, errors, transition };
}

/** Prevents cycles on hierarchical operational record links (parent_of / child_of / depends_on) */
export function wouldCreateOperationalLinkCycle(params: {
  links: OperationalRecordLink[];
  workspaceId: string;
  sourceRecordId: string;
  targetRecordId: string;
  relationshipType: OperationalRecordLink['relationshipType'];
}): boolean {
  const { links, workspaceId, sourceRecordId, targetRecordId, relationshipType } = params;
  if (sourceRecordId === targetRecordId) return true;
  if (
    relationshipType !== 'parent_of' &&
    relationshipType !== 'child_of' &&
    relationshipType !== 'depends_on'
  ) {
    return false;
  }
  const adj = new Map<string, string[]>();
  for (const l of links) {
    if (
      l.workspaceId === workspaceId &&
      l.targetEntityType === 'operational_record' &&
      l.relationshipType === relationshipType
    ) {
      const arr = adj.get(l.sourceRecordId) ?? [];
      arr.push(l.targetEntityId);
      adj.set(l.sourceRecordId, arr);
    }
  }
  const stack = [targetRecordId];
  const visited = new Set<string>();
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (curr === sourceRecordId) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const next of adj.get(curr) ?? []) stack.push(next);
  }
  return false;
}

export interface OverdueEscalationEvaluation {
  recordId: string;
  recordNumber: string;
  title: string;
  overdueDays: number;
  triggeredRules: Array<{
    ruleId: string;
    ruleName: string;
    actionType: string;
    escalateToUserId: string | null;
    escalateToUserName: string | null;
  }>;
}

/**
 * Deterministic Overdue & Escalation evaluator against referenceDate (demo clock).
 * NEVER automatically approves or closes records.
 */
export function evaluateOverdueRecordsAndEscalations(params: {
  records: OperationalRecord[];
  schemas: OperationalRecordSchemaVersion[];
  referenceDate: string;
}): OverdueEscalationEvaluation[] {
  const { records, schemas, referenceDate } = params;
  const results: OverdueEscalationEvaluation[] = [];

  for (const rec of records) {
    if (
      !rec.dueAt ||
      rec.lifecycleStage === 'closed' ||
      rec.lifecycleStage === 'cancelled' ||
      rec.lifecycleStage === 'archived' ||
      rec.lifecycleStage === 'resolved'
    ) {
      continue;
    }
    const overdueDays = diffDaysIso(rec.dueAt, referenceDate);
    if (overdueDays <= 0) continue;

    const schema = schemas.find((s) => s.id === rec.schemaVersionId);
    const matchedRules = (schema?.escalationRulesSnapshot ?? [])
      .filter((r) => r.enabled && overdueDays >= r.triggerOverdueDays)
      .map((r) => ({
        ruleId: r.id,
        ruleName: r.name,
        actionType: r.actionType,
        escalateToUserId: r.escalateToUserId,
        escalateToUserName: r.escalateToUserName,
      }));

    results.push({
      recordId: rec.id,
      recordNumber: rec.recordNumber,
      title: rec.title,
      overdueDays,
      triggeredRules: matchedRules,
    });
  }

  return results;
}

/** Idempotent conversion of a published FormSubmission into an OperationalRecord (Forms remains authoritative for answers) */
export function buildOperationalRecordFromFormSubmission(params: {
  submission: FormSubmission;
  mapping: OperationalFormIntakeMapping;
  existingRecords: OperationalRecord[];
  recordType: OperationalRecordType;
  publishedSchema: OperationalRecordSchemaVersion;
  numberingRule: OperationalNumberingRule;
  actorUserId: string;
  actorName: string;
  referenceDate: string;
  nowIso: string;
  newRecordId: string;
}): {
  ok: boolean;
  deduplicated?: boolean;
  error?: string;
  record?: OperationalRecord;
  updatedNumberingRule?: OperationalNumberingRule;
} {
  const {
    submission,
    mapping,
    existingRecords,
    recordType,
    publishedSchema,
    numberingRule,
    actorUserId,
    actorName,
    referenceDate,
    nowIso,
    newRecordId,
  } = params;

  if (!mapping.enabled) return { ok: false, error: 'نگاشت ورودی فرم غیرفعال است.' };
  if (submission.formId !== mapping.formId) {
    return { ok: false, error: 'این پاسخ فرم با نگاشت انتخاب‌شده مطابقت ندارد.' };
  }

  // Strictly idempotent check by sourceFormSubmissionId
  const already = existingRecords.find(
    (r) => r.workspaceId === mapping.workspaceId && r.sourceFormSubmissionId === submission.id
  );
  if (already) {
    return {
      ok: true,
      deduplicated: true,
      record: already,
    };
  }

  const mappedValues: Record<string, unknown> = {};
  for (const fm of mapping.fieldMappings) {
    if (submission.answers[fm.formFieldId] !== undefined) {
      mappedValues[fm.operationalFieldKey] = submission.answers[fm.formFieldId];
    }
  }

  const rawTitle = submission.answers[mapping.titleFieldId];
  const title =
    typeof rawTitle === 'string' && rawTitle.trim()
      ? sanitizeChatOpsText(rawTitle)
      : `پرونده ورودی از فرم (${submission.id})`;

  const rawDesc = mapping.descriptionFieldId ? submission.answers[mapping.descriptionFieldId] : '';
  const description =
    typeof rawDesc === 'string' && rawDesc.trim()
      ? sanitizeChatOpsText(rawDesc)
      : `ایجادشده از پاسخ فرم ${submission.id} — پاسخ‌های اصلی در ماژول فرم‌ها نگهداری می‌شوند.`;

  const alloc = allocateNextRecordNumber({
    rule: numberingRule,
    existingRecordNumbers: existingRecords.map((r) => r.recordNumber),
    referenceYear: referenceDate.slice(0, 4),
  });

  const statusDef =
    publishedSchema.statusDefinitionsSnapshot.find((s) => s.key === mapping.initialStatus) ??
    publishedSchema.statusDefinitionsSnapshot[0];

  const record: OperationalRecord = {
    id: newRecordId,
    workspaceId: mapping.workspaceId,
    registryId: mapping.registryId,
    recordTypeId: recordType.id,
    schemaVersionId: publishedSchema.id,
    recordNumber: alloc.recordNumber,
    title,
    description,
    priority: 'medium',
    status: statusDef?.key ?? 'submitted',
    lifecycleStage: statusDef?.stage ?? 'intake',
    classification: 'standard',
    ownerUserId: actorUserId,
    ownerName: actorName,
    assigneeUserId: null,
    assigneeName: null,
    reviewerUserId: null,
    reviewerName: null,
    departmentId: null,
    projectId: null,
    openedAt: referenceDate,
    dueAt: null,
    completedAt: null,
    closedAt: null,
    fieldValues: mappedValues,
    sourceFormSubmissionId: submission.id,
    linkedChatConversationId: null,
    workflowInstanceId: null,
    workflowApprovedForStatus: null,
    escalationState: 'none',
    lastEscalatedAt: null,
    reopenCount: 0,
    createdByUserId: actorUserId,
    createdByName: actorName,
    createdAt: nowIso,
    updatedAt: nowIso,
    archivedAt: null,
  };

  return {
    ok: true,
    deduplicated: false,
    record,
    updatedNumberingRule: alloc.updatedRule,
  };
}

export interface OperationalRecordsReport {
  totalRecords: number;
  openRecords: number;
  overdueRecords: number;
  resolvedOrClosedCount: number;
  reopenedRecordsCount: number;
  escalatedRecordsCount: number;
  /** Closure rate (%) = closed / non-draft total, or null when denominator is 0 */
  closureRatePercent: number | null;
  /** Average days from openedAt -> completedAt (or closedAt), strictly null if none completed */
  averageResolutionDays: number | null;
  averageClosureDays: number | null;
  actionsTotal: number;
  actionsCompleted: number;
  byRegistry: Array<{ registryId: string; name: string; count: number }>;
  byType: Array<{ recordTypeId: string; name: string; count: number }>;
  byStatus: Array<{ status: string; count: number }>;
  byPriority: Array<{ priority: OperationalRecord['priority']; count: number }>;
  byAssignee: Array<{ assigneeName: string; openCount: number; closedCount: number; overdueCount: number }>;
}

/** Grounded Operational Records analytics derived strictly from actual stored records */
export function computeOperationalRecordsReport(params: {
  records: OperationalRecord[];
  registries: OperationalRegistry[];
  recordTypes: OperationalRecordType[];
  actions: OperationalAction[];
  referenceDate: string;
}): OperationalRecordsReport {
  const { records, registries, recordTypes, actions, referenceDate } = params;

  const isClosedLike = (r: OperationalRecord) =>
    r.lifecycleStage === 'closed' || r.lifecycleStage === 'archived' || r.lifecycleStage === 'cancelled';

  const openRecords = records.filter((r) => !isClosedLike(r) && r.lifecycleStage !== 'resolved');
  const overdueList = records.filter(
    (r) =>
      !isClosedLike(r) &&
      r.lifecycleStage !== 'resolved' &&
      r.dueAt !== null &&
      diffDaysIso(r.dueAt, referenceDate) > 0
  );
  const nonDraft = records.filter((r) => r.lifecycleStage !== 'draft' && r.lifecycleStage !== 'cancelled');
  const closedCount = records.filter((r) => r.lifecycleStage === 'closed' || r.lifecycleStage === 'archived').length;

  const resolutionDays: number[] = [];
  const closureDays: number[] = [];
  for (const r of records) {
    if (r.completedAt) {
      resolutionDays.push(Math.max(0, diffDaysIso(r.openedAt, r.completedAt)));
    }
    if (r.closedAt) {
      closureDays.push(Math.max(0, diffDaysIso(r.openedAt, r.closedAt)));
    }
  }

  const regMap = new Map<string, number>();
  const typeMap = new Map<string, number>();
  const statusMap = new Map<string, number>();
  const prioMap = new Map<OperationalRecord['priority'], number>();
  const assigneeMap = new Map<string, { openCount: number; closedCount: number; overdueCount: number }>();

  for (const r of records) {
    regMap.set(r.registryId, (regMap.get(r.registryId) ?? 0) + 1);
    typeMap.set(r.recordTypeId, (typeMap.get(r.recordTypeId) ?? 0) + 1);
    statusMap.set(r.status, (statusMap.get(r.status) ?? 0) + 1);
    prioMap.set(r.priority, (prioMap.get(r.priority) ?? 0) + 1);

    const aName = r.assigneeName || 'تخصیص‌نیافته';
    const cur = assigneeMap.get(aName) ?? { openCount: 0, closedCount: 0, overdueCount: 0 };
    if (isClosedLike(r)) cur.closedCount += 1;
    else {
      cur.openCount += 1;
      if (r.dueAt && r.lifecycleStage !== 'resolved' && diffDaysIso(r.dueAt, referenceDate) > 0) {
        cur.overdueCount += 1;
      }
    }
    assigneeMap.set(aName, cur);
  }

  const recordIds = new Set(records.map((r) => r.id));
  const wsActions = actions.filter((a) => recordIds.has(a.recordId));

  return {
    totalRecords: records.length,
    openRecords: openRecords.length,
    overdueRecords: overdueList.length,
    resolvedOrClosedCount: records.filter(
      (r) => r.lifecycleStage === 'resolved' || r.lifecycleStage === 'closed' || r.lifecycleStage === 'archived'
    ).length,
    reopenedRecordsCount: records.filter((r) => r.reopenCount > 0).length,
    escalatedRecordsCount: records.filter((r) => r.escalationState === 'escalated').length,
    closureRatePercent: nonDraft.length > 0 ? Math.round((closedCount / nonDraft.length) * 100) : null,
    averageResolutionDays:
      resolutionDays.length > 0
        ? Math.round((resolutionDays.reduce((a, b) => a + b, 0) / resolutionDays.length) * 10) / 10
        : null,
    averageClosureDays:
      closureDays.length > 0
        ? Math.round((closureDays.reduce((a, b) => a + b, 0) / closureDays.length) * 10) / 10
        : null,
    actionsTotal: wsActions.length,
    actionsCompleted: wsActions.filter((a) => a.status === 'completed').length,
    byRegistry: Array.from(regMap.entries()).map(([registryId, count]) => ({
      registryId,
      name: registries.find((rg) => rg.id === registryId)?.name ?? 'دفتر ثبت',
      count,
    })),
    byType: Array.from(typeMap.entries()).map(([recordTypeId, count]) => ({
      recordTypeId,
      name: recordTypes.find((rt) => rt.id === recordTypeId)?.name ?? 'نوع پرونده',
      count,
    })),
    byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
    byPriority: Array.from(prioMap.entries()).map(([priority, count]) => ({ priority, count })),
    byAssignee: Array.from(assigneeMap.entries()).map(([assigneeName, stats]) => ({
      assigneeName,
      ...stats,
    })),
  };
}
