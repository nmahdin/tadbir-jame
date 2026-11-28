import { useCallback, useMemo, useState } from 'react';
import { useEngagement } from '../engagement/EngagementContext';
import { useTadbir } from '../../core/context/TadbirContext';
import type { PmTask } from '../projects/types';
import {
  OPS_DEFAULT_STATUS_DEFINITIONS,
  OPS_DEFAULT_TRANSITIONS,
  type ChatChannelAccessType,
  type ChatConversation,
  type ChatConversationMember,
  type ChatMemberRole,
  type ChatMessage,
  type ChatMessageEntityLink,
  type ChatOpsSettings,
  type ChatPostingPolicy,
  type ChatSourceModule,
  type OperationalAccessPolicy,
  type OperationalAction,
  type OperationalActionStatus,
  type OperationalActionType,
  type OperationalEscalationRule,
  type OperationalFieldDefinition,
  type OperationalFormIntakeMapping,
  type OperationalLinkRelationshipType,
  type OperationalNumberingRule,
  type OperationalRecord,
  type OperationalRecordAuditEvent,
  type OperationalRecordEvidence,
  type OperationalRecordLink,
  type OperationalRecordPriority,
  type OperationalRecordSchemaVersion,
  type OperationalRecordType,
  type OperationalRegistry,
} from './types';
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
  sanitizeChatOpsText,
  searchAuthorizedChatMessages,
  toggleMessageReactionPure,
  validateAndBuildChatMessage,
  validateOperationalFieldValues,
  validateOperationalTransition,
  validateSchemaVersionForPublish,
  wouldCreateOperationalLinkCycle,
} from './engine';

export interface ChatOpsDemoViewer {
  userId: string;
  name: string;
  roleLabel: string;
  isManager: boolean;
}

export const CO_DEMO_VIEWERS: ChatOpsDemoViewer[] = [
  { userId: 'usr-1001', name: 'سارا رضایی', roleLabel: 'مدیر عملیات و حاکمیت', isManager: true },
  { userId: 'usr-2002', name: 'امیرحسین کاظمی', roleLabel: 'کارشناس ارشد و مسئول اجرا', isManager: true },
  { userId: 'usr-3003', name: 'نیلوفر شریفی', roleLabel: 'عضو عادی (بدون دسترسی محرمانه)', isManager: false },
];

const VIEWER_STORAGE_KEY = 'tadbir_co_demo_viewer_v1';

function readStoredViewerId(): string {
  try {
    const val = window.localStorage.getItem(VIEWER_STORAGE_KEY);
    if (val && CO_DEMO_VIEWERS.some((v) => v.userId === val)) return val;
  } catch {
    // ignore
  }
  return 'usr-1001';
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useChatOps() {
  const { repo, updateRepo, activeWorkspaceId } = useEngagement();
  const { pushToast } = useTadbir();

  const [demoViewerId, setDemoViewerIdState] = useState<string>(readStoredViewerId);

  const setDemoViewerUserId = useCallback((userId: string) => {
    setDemoViewerIdState(userId);
    try {
      window.localStorage.setItem(VIEWER_STORAGE_KEY, userId);
    } catch {
      // ignore
    }
  }, []);

  const currentViewer = useMemo(
    () => CO_DEMO_VIEWERS.find((v) => v.userId === demoViewerId) ?? CO_DEMO_VIEWERS[0],
    [demoViewerId]
  );

  const actorUserId = currentViewer.userId;
  const actorName = currentViewer.name;
  const actorIsManager = currentViewer.isManager;

  const settings: ChatOpsSettings = useMemo(() => {
    const existing = repo.coSettingsByWorkspace?.[activeWorkspaceId];
    return (
      existing ?? {
        workspaceId: activeWorkspaceId,
        demoReferenceDate: '2026-11-28',
        allowMessageEditPolicy: 'owner_only',
        enableLocalNotifications: true,
        defaultRetentionPolicyId: null,
      }
    );
  }, [repo.coSettingsByWorkspace, activeWorkspaceId]);

  const referenceDate = settings.demoReferenceDate || '2026-11-28';

  const nowIso = useCallback(() => {
    const t = new Date().toISOString().slice(11);
    return `${referenceDate}T${t}`;
  }, [referenceDate]);

  const updateSettings = useCallback(
    (patch: Partial<ChatOpsSettings>) => {
      updateRepo((prev) => {
        const cur = prev.coSettingsByWorkspace?.[activeWorkspaceId] ?? {
          workspaceId: activeWorkspaceId,
          demoReferenceDate: '2026-11-28',
          allowMessageEditPolicy: 'owner_only',
          enableLocalNotifications: true,
          defaultRetentionPolicyId: null,
        };
        return {
          ...prev,
          coSettingsByWorkspace: {
            ...prev.coSettingsByWorkspace,
            [activeWorkspaceId]: { ...cur, ...patch, workspaceId: activeWorkspaceId },
          },
        };
      });
    },
    [activeWorkspaceId, updateRepo]
  );

  /* ==================== WORKSPACE-SCOPED & AUTHORIZED CHAT SELECTORS ==================== */

  const allWsConversations = useMemo(
    () => (repo.chatConversations ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.chatConversations, activeWorkspaceId]
  );
  const wsChatMembers = useMemo(
    () => (repo.chatMembers ?? []).filter((m) => m.workspaceId === activeWorkspaceId),
    [repo.chatMembers, activeWorkspaceId]
  );
  const wsChannelCategories = useMemo(
    () => (repo.chatChannelCategories ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.chatChannelCategories, activeWorkspaceId]
  );
  const wsRetentionPolicies = useMemo(
    () => (repo.chatRetentionPolicies ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.chatRetentionPolicies, activeWorkspaceId]
  );
  const wsChannelConfigs = useMemo(
    () => (repo.chatChannelConfigs ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.chatChannelConfigs, activeWorkspaceId]
  );

  const authorizedConversations = useMemo(
    () =>
      allWsConversations
        .filter((c) =>
          canAccessConversation({
            conversation: c,
            members: wsChatMembers,
            channelConfigs: wsChannelConfigs,
            viewerUserId: actorUserId,
            workspaceId: activeWorkspaceId,
          })
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [allWsConversations, wsChatMembers, wsChannelConfigs, actorUserId, activeWorkspaceId]
  );

  const authorizedConvIds = useMemo(
    () => new Set(authorizedConversations.map((c) => c.id)),
    [authorizedConversations]
  );

  const authorizedMessages = useMemo(
    () =>
      (repo.chatMessages ?? []).filter(
        (m) => m.workspaceId === activeWorkspaceId && authorizedConvIds.has(m.conversationId)
      ),
    [repo.chatMessages, activeWorkspaceId, authorizedConvIds]
  );

  const wsMessageRevisions = useMemo(
    () => (repo.chatMessageRevisions ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.chatMessageRevisions, activeWorkspaceId]
  );
  const wsMessageReactions = useMemo(
    () => (repo.chatMessageReactions ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.chatMessageReactions, activeWorkspaceId]
  );
  const wsMentions = useMemo(
    () =>
      (repo.chatMentions ?? []).filter(
        (m) => m.workspaceId === activeWorkspaceId && authorizedConvIds.has(m.conversationId)
      ),
    [repo.chatMentions, activeWorkspaceId, authorizedConvIds]
  );
  const wsPinnedMessages = useMemo(
    () =>
      (repo.chatPinnedMessages ?? []).filter(
        (p) => p.workspaceId === activeWorkspaceId && p.unpinnedAt === null && authorizedConvIds.has(p.conversationId)
      ),
    [repo.chatPinnedMessages, activeWorkspaceId, authorizedConvIds]
  );
  const viewerSavedMessages = useMemo(
    () =>
      (repo.chatSavedMessages ?? []).filter(
        (s) =>
          s.workspaceId === activeWorkspaceId &&
          s.userId === actorUserId &&
          authorizedConvIds.has(s.conversationId)
      ),
    [repo.chatSavedMessages, activeWorkspaceId, actorUserId, authorizedConvIds]
  );
  const wsAssetLinks = useMemo(
    () => (repo.chatMessageAssetLinks ?? []).filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.chatMessageAssetLinks, activeWorkspaceId]
  );
  const wsEntityLinks = useMemo(
    () => (repo.chatMessageEntityLinks ?? []).filter((e) => e.workspaceId === activeWorkspaceId),
    [repo.chatMessageEntityLinks, activeWorkspaceId]
  );
  const wsModerationReports = useMemo(
    () =>
      (repo.chatModerationReports ?? []).filter(
        (r) => r.workspaceId === activeWorkspaceId && authorizedConvIds.has(r.conversationId)
      ),
    [repo.chatModerationReports, activeWorkspaceId, authorizedConvIds]
  );
  const wsChatAuditEvents = useMemo(
    () =>
      (repo.chatAuditEvents ?? [])
        .filter((e) => e.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    [repo.chatAuditEvents, activeWorkspaceId]
  );

  const chatUnreadByConvId = useMemo(() => {
    const map: Record<string, ReturnType<typeof computeConversationUnreadState>> = {};
    for (const c of authorizedConversations) {
      map[c.id] = computeConversationUnreadState({
        conversationId: c.id,
        viewerUserId: actorUserId,
        members: wsChatMembers,
        messages: authorizedMessages,
        mentions: wsMentions,
      });
    }
    return map;
  }, [authorizedConversations, actorUserId, wsChatMembers, authorizedMessages, wsMentions]);

  const chatReport = useMemo(
    () =>
      computeChatActivityReport({
        workspaceId: activeWorkspaceId,
        viewerUserId: actorUserId,
        conversations: allWsConversations,
        members: wsChatMembers,
        channelConfigs: wsChannelConfigs,
        messages: repo.chatMessages ?? [],
        mentions: repo.chatMentions ?? [],
        assetLinks: wsAssetLinks,
        entityLinks: wsEntityLinks,
      }),
    [
      activeWorkspaceId,
      actorUserId,
      allWsConversations,
      wsChatMembers,
      wsChannelConfigs,
      repo.chatMessages,
      repo.chatMentions,
      wsAssetLinks,
      wsEntityLinks,
    ]
  );

  /* ==================== WORKSPACE-SCOPED & AUTHORIZED OPERATIONAL RECORDS SELECTORS ==================== */

  const wsNumberingRules = useMemo(
    () => (repo.opsNumberingRules ?? []).filter((n) => n.workspaceId === activeWorkspaceId),
    [repo.opsNumberingRules, activeWorkspaceId]
  );
  const wsRegistries = useMemo(
    () => (repo.opsRegistries ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.opsRegistries, activeWorkspaceId]
  );
  const wsRecordTypes = useMemo(
    () => (repo.opsRecordTypes ?? []).filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.opsRecordTypes, activeWorkspaceId]
  );
  const wsSchemaVersions = useMemo(
    () => (repo.opsSchemaVersions ?? []).filter((s) => s.workspaceId === activeWorkspaceId),
    [repo.opsSchemaVersions, activeWorkspaceId]
  );
  const allWsOpsRecords = useMemo(
    () => (repo.opsRecords ?? []).filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.opsRecords, activeWorkspaceId]
  );

  const authorizedOpsRecords = useMemo(
    () =>
      allWsOpsRecords
        .filter((rec) =>
          canAccessOperationalRecord({
            record: rec,
            registry: wsRegistries.find((rg) => rg.id === rec.registryId),
            viewerUserId: actorUserId,
            viewerIsManager: actorIsManager,
            workspaceId: activeWorkspaceId,
          })
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [allWsOpsRecords, wsRegistries, actorUserId, actorIsManager, activeWorkspaceId]
  );

  const authorizedOpsRecordIds = useMemo(
    () => new Set(authorizedOpsRecords.map((r) => r.id)),
    [authorizedOpsRecords]
  );

  const wsOpsAssignments = useMemo(
    () =>
      (repo.opsAssignments ?? []).filter(
        (a) => a.workspaceId === activeWorkspaceId && authorizedOpsRecordIds.has(a.recordId)
      ),
    [repo.opsAssignments, activeWorkspaceId, authorizedOpsRecordIds]
  );
  const wsOpsActions = useMemo(
    () =>
      (repo.opsActions ?? []).filter(
        (a) => a.workspaceId === activeWorkspaceId && authorizedOpsRecordIds.has(a.recordId)
      ),
    [repo.opsActions, activeWorkspaceId, authorizedOpsRecordIds]
  );
  const wsOpsComments = useMemo(
    () =>
      (repo.opsComments ?? []).filter(
        (c) =>
          c.workspaceId === activeWorkspaceId &&
          authorizedOpsRecordIds.has(c.recordId) &&
          (c.visibility === 'record_team' || actorIsManager || c.authorUserId === actorUserId)
      ),
    [repo.opsComments, activeWorkspaceId, authorizedOpsRecordIds, actorIsManager, actorUserId]
  );
  const wsOpsLinks = useMemo(
    () =>
      (repo.opsLinks ?? []).filter(
        (l) => l.workspaceId === activeWorkspaceId && authorizedOpsRecordIds.has(l.sourceRecordId)
      ),
    [repo.opsLinks, activeWorkspaceId, authorizedOpsRecordIds]
  );
  const wsOpsEvidences = useMemo(
    () =>
      (repo.opsEvidences ?? []).filter(
        (e) => e.workspaceId === activeWorkspaceId && authorizedOpsRecordIds.has(e.recordId)
      ),
    [repo.opsEvidences, activeWorkspaceId, authorizedOpsRecordIds]
  );
  const wsFormIntakeMappings = useMemo(
    () => (repo.opsFormIntakeMappings ?? []).filter((m) => m.workspaceId === activeWorkspaceId),
    [repo.opsFormIntakeMappings, activeWorkspaceId]
  );
  const wsOpsTemplates = useMemo(
    () => (repo.opsTemplates ?? []).filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.opsTemplates, activeWorkspaceId]
  );
  const wsOpsAuditEvents = useMemo(
    () =>
      (repo.opsAuditEvents ?? [])
        .filter((e) => e.workspaceId === activeWorkspaceId && authorizedOpsRecordIds.has(e.recordId))
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    [repo.opsAuditEvents, activeWorkspaceId, authorizedOpsRecordIds]
  );

  const overdueEvaluations = useMemo(
    () =>
      evaluateOverdueRecordsAndEscalations({
        records: authorizedOpsRecords,
        schemas: wsSchemaVersions,
        referenceDate,
      }),
    [authorizedOpsRecords, wsSchemaVersions, referenceDate]
  );

  const opsReport = useMemo(
    () =>
      computeOperationalRecordsReport({
        records: authorizedOpsRecords,
        registries: wsRegistries,
        recordTypes: wsRecordTypes,
        actions: wsOpsActions,
        referenceDate,
      }),
    [authorizedOpsRecords, wsRegistries, wsRecordTypes, wsOpsActions, referenceDate]
  );

  // Cross-module workspace resources for linking (DAM, Forms, Projects, Tasks, Workflows)
  const wsDamAssets = useMemo(
    () => (repo.koAssets ?? []).filter((a) => a.workspaceId === activeWorkspaceId && a.status !== 'archived'),
    [repo.koAssets, activeWorkspaceId]
  );
  const wsProjects = useMemo(
    () => (repo.pmProjects ?? []).filter((p) => p.workspaceId === activeWorkspaceId),
    [repo.pmProjects, activeWorkspaceId]
  );
  const wsTasks = useMemo(
    () => (repo.pmTasks ?? []).filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.pmTasks, activeWorkspaceId]
  );
  const wsForms = useMemo(
    () => (repo.forms ?? []).filter((f) => f.workspaceId === activeWorkspaceId),
    [repo.forms, activeWorkspaceId]
  );
  const wsFormSubmissions = useMemo(
    () => (repo.formSubmissions ?? []).filter((s) => s.workspaceId === activeWorkspaceId && s.status === 'submitted'),
    [repo.formSubmissions, activeWorkspaceId]
  );
  const wsWorkflowInbox = useMemo(
    () => (repo.workflowActionInboxItems ?? []).filter((i) => i.workspaceId === activeWorkspaceId),
    [repo.workflowActionInboxItems, activeWorkspaceId]
  );

  /* ==================== PART I: CHAT MUTATIONS ==================== */

  const startOrOpenDirectConversation = useCallback(
    (targetUserId: string): { ok: boolean; conversationId?: string; error?: string } => {
      if (targetUserId === actorUserId) {
        return { ok: false, error: 'امکان ایجاد گفتگوی مستقیم با خودتان وجود ندارد.' };
      }
      const targetUser = CO_DEMO_VIEWERS.find((v) => v.userId === targetUserId);
      if (!targetUser) return { ok: false, error: 'کاربر مقصد در فضای کاری یافت نشد.' };

      const existing = findExistingDirectConversation({
        conversations: allWsConversations,
        members: wsChatMembers,
        workspaceId: activeWorkspaceId,
        userAId: actorUserId,
        userBId: targetUserId,
      });
      if (existing) {
        return { ok: true, conversationId: existing.id };
      }

      const convId = makeId('cdm');
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        chatConversations: [
          ...prev.chatConversations,
          {
            id: convId,
            workspaceId: activeWorkspaceId,
            conversationType: 'direct',
            name: `گفتگوی مستقیم ${actorName} و ${targetUser.name}`,
            description: null,
            ownerUserId: actorUserId,
            sourceModule: null,
            sourceEntityType: null,
            sourceEntityId: null,
            sourceEntityLabel: null,
            status: 'active',
            createdAt: ts,
            updatedAt: ts,
            archivedAt: null,
          },
        ],
        chatMembers: [
          ...prev.chatMembers,
          {
            id: makeId('cmem'),
            workspaceId: activeWorkspaceId,
            conversationId: convId,
            userId: actorUserId,
            userName: actorName,
            membershipRole: 'owner',
            membershipStatus: 'active',
            joinedAt: ts,
            leftAt: null,
            lastReadSequence: 0,
            notificationPreferences: { muted: false, mentionsOnly: false, pinnedAlerts: true },
          },
          {
            id: makeId('cmem'),
            workspaceId: activeWorkspaceId,
            conversationId: convId,
            userId: targetUser.userId,
            userName: targetUser.name,
            membershipRole: 'member',
            membershipStatus: 'active',
            joinedAt: ts,
            leftAt: null,
            lastReadSequence: 0,
            notificationPreferences: { muted: false, mentionsOnly: false, pinnedAlerts: true },
          },
        ],
        chatAuditEvents: [
          ...prev.chatAuditEvents,
          {
            id: makeId('chaud'),
            workspaceId: activeWorkspaceId,
            conversationId: convId,
            entityType: 'conversation',
            entityId: convId,
            actorUserId,
            actorName,
            action: 'dm_created',
            summary: `گفتگوی مستقیم خصوصی با ${targetUser.name} ایجاد شد.`,
            occurredAt: ts,
          },
        ],
      }));
      pushToast({ title: 'گفتگوی مستقیم ایجاد شد', description: targetUser.name, tone: 'success' });
      return { ok: true, conversationId: convId };
    },
    [actorUserId, actorName, allWsConversations, wsChatMembers, activeWorkspaceId, nowIso, updateRepo, pushToast]
  );

  const createGroupOrChannel = useCallback(
    (input: {
      conversationType: 'group' | 'channel';
      name: string;
      description: string;
      accessType?: ChatChannelAccessType;
      postingPolicy?: ChatPostingPolicy;
      categoryId?: string | null;
      memberUserIds: string[];
      sourceModule?: ChatSourceModule | null;
      sourceEntityId?: string | null;
      sourceEntityLabel?: string | null;
    }): { ok: boolean; conversationId?: string; error?: string } => {
      const cleanName = sanitizeChatOpsText(input.name);
      if (!cleanName) return { ok: false, error: 'نام گروه یا کانال الزامی است.' };
      const convId = makeId(input.conversationType === 'channel' ? 'cch' : 'cgrp');
      const ts = nowIso();
      const uniqueUserIds = Array.from(new Set([actorUserId, ...input.memberUserIds]));
      const membersToAdd: ChatConversationMember[] = [];
      for (const uid of uniqueUserIds) {
        const u = CO_DEMO_VIEWERS.find((v) => v.userId === uid);
        if (!u) continue;
        membersToAdd.push({
          id: makeId('cmem'),
          workspaceId: activeWorkspaceId,
          conversationId: convId,
          userId: u.userId,
          userName: u.name,
          membershipRole: uid === actorUserId ? 'owner' : 'member',
          membershipStatus: 'active',
          joinedAt: ts,
          leftAt: null,
          lastReadSequence: 0,
          notificationPreferences: { muted: false, mentionsOnly: false, pinnedAlerts: true },
        });
      }

      const channelCode = `CH-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      updateRepo((prev) => ({
        ...prev,
        chatConversations: [
          ...prev.chatConversations,
          {
            id: convId,
            workspaceId: activeWorkspaceId,
            conversationType: input.conversationType,
            name: cleanName,
            description: sanitizeChatOpsText(input.description || '') || null,
            ownerUserId: actorUserId,
            sourceModule: input.sourceModule ?? null,
            sourceEntityType: input.sourceModule ? input.sourceModule : null,
            sourceEntityId: input.sourceEntityId ?? null,
            sourceEntityLabel: input.sourceEntityLabel ?? null,
            status: 'active',
            createdAt: ts,
            updatedAt: ts,
            archivedAt: null,
          },
        ],
        chatMembers: [...prev.chatMembers, ...membersToAdd],
        chatChannelConfigs:
          input.conversationType === 'channel'
            ? [
                ...prev.chatChannelConfigs,
                {
                  id: makeId('ccfg'),
                  workspaceId: activeWorkspaceId,
                  conversationId: convId,
                  channelCode,
                  categoryId: input.categoryId ?? wsChannelCategories[0]?.id ?? null,
                  accessType: input.accessType ?? 'workspace_public',
                  postingPolicy: input.postingPolicy ?? 'all_members',
                  membershipPolicy: input.accessType === 'private_membership' ? 'invite_only' : 'open_join',
                  retentionPolicyId: settings.defaultRetentionPolicyId,
                  sourceLinkPolicy: input.sourceModule ? 'project_linked' : 'optional',
                  status: 'active',
                },
              ]
            : prev.chatChannelConfigs,
        chatAuditEvents: [
          ...prev.chatAuditEvents,
          {
            id: makeId('chaud'),
            workspaceId: activeWorkspaceId,
            conversationId: convId,
            entityType: input.conversationType === 'channel' ? 'channel' : 'conversation',
            entityId: convId,
            actorUserId,
            actorName,
            action: `${input.conversationType}_created`,
            summary: `${input.conversationType === 'channel' ? 'کانال' : 'گروه'} «${cleanName}» با ${membersToAdd.length} عضو ایجاد شد.`,
            occurredAt: ts,
          },
        ],
      }));

      pushToast({
        title: input.conversationType === 'channel' ? 'کانال جدید ایجاد شد' : 'گروه جدید ایجاد شد',
        description: cleanName,
        tone: 'success',
      });
      return { ok: true, conversationId: convId };
    },
    [actorUserId, actorName, activeWorkspaceId, nowIso, settings.defaultRetentionPolicyId, wsChannelCategories, updateRepo, pushToast]
  );

  const addConversationMember = useCallback(
    (conversationId: string, targetUserId: string, role: ChatMemberRole = 'member') => {
      const conv = authorizedConversations.find((c) => c.id === conversationId);
      if (!conv || conv.conversationType === 'direct') return;
      const u = CO_DEMO_VIEWERS.find((v) => v.userId === targetUserId);
      if (!u) return;
      const alreadyActive = wsChatMembers.some(
        (m) => m.conversationId === conversationId && m.userId === targetUserId && m.membershipStatus === 'active'
      );
      if (alreadyActive) return;
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        chatMembers: [
          ...prev.chatMembers,
          {
            id: makeId('cmem'),
            workspaceId: activeWorkspaceId,
            conversationId,
            userId: u.userId,
            userName: u.name,
            membershipRole: role,
            membershipStatus: 'active',
            joinedAt: ts,
            leftAt: null,
            lastReadSequence: 0,
            notificationPreferences: { muted: false, mentionsOnly: false, pinnedAlerts: true },
          },
        ],
        chatAuditEvents: [
          ...prev.chatAuditEvents,
          {
            id: makeId('chaud'),
            workspaceId: activeWorkspaceId,
            conversationId,
            entityType: 'member',
            entityId: u.userId,
            actorUserId,
            actorName,
            action: 'member_added',
            summary: `${u.name} به گفتگو اضافه شد.`,
            occurredAt: ts,
          },
        ],
      }));
      pushToast({ title: 'عضو اضافه شد', description: u.name, tone: 'success' });
    },
    [authorizedConversations, wsChatMembers, activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const removeConversationMember = useCallback(
    (conversationId: string, memberId: string) => {
      const target = wsChatMembers.find((m) => m.id === memberId && m.conversationId === conversationId);
      if (!target || target.membershipRole === 'owner') return;
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        chatMembers: prev.chatMembers.map((m) =>
          m.id === memberId ? { ...m, membershipStatus: 'removed', leftAt: ts } : m
        ),
        chatAuditEvents: [
          ...prev.chatAuditEvents,
          {
            id: makeId('chaud'),
            workspaceId: activeWorkspaceId,
            conversationId,
            entityType: 'member',
            entityId: target.userId,
            actorUserId,
            actorName,
            action: 'member_removed',
            summary: `عضویت ${target.userName} پایان یافت (سابقه پیام‌ها حفظ شد).`,
            occurredAt: ts,
          },
        ],
      }));
      pushToast({ title: 'عضویت کاربر پایان یافت', description: target.userName, tone: 'info' });
    },
    [wsChatMembers, activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const updateConversationStatus = useCallback(
    (conversationId: string, status: ChatConversation['status']) => {
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        chatConversations: prev.chatConversations.map((c) =>
          c.id === conversationId
            ? { ...c, status, updatedAt: ts, archivedAt: status === 'archived' ? ts : null }
            : c
        ),
        chatAuditEvents: [
          ...prev.chatAuditEvents,
          {
            id: makeId('chaud'),
            workspaceId: activeWorkspaceId,
            conversationId,
            entityType: 'conversation',
            entityId: conversationId,
            actorUserId,
            actorName,
            action: `status_${status}`,
            summary: `وضعیت گفتگو به «${status}» تغییر یافت (تاریخچه پیام‌ها محفوظ ماند).`,
            occurredAt: ts,
          },
        ],
      }));
      pushToast({ title: 'وضعیت گفتگو به‌روزرسانی شد', tone: 'info' });
    },
    [activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const updateChannelPolicy = useCallback(
    (conversationId: string, patch: Partial<{ postingPolicy: ChatPostingPolicy; accessType: ChatChannelAccessType }>) => {
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        chatChannelConfigs: prev.chatChannelConfigs.map((cfg) =>
          cfg.conversationId === conversationId ? { ...cfg, ...patch } : cfg
        ),
        chatAuditEvents: [
          ...prev.chatAuditEvents,
          {
            id: makeId('chaud'),
            workspaceId: activeWorkspaceId,
            conversationId,
            entityType: 'channel',
            entityId: conversationId,
            actorUserId,
            actorName,
            action: 'channel_policy_updated',
            summary: 'سیاست دسترسی یا ارسال کانال به‌روزرسانی شد.',
            occurredAt: ts,
          },
        ],
      }));
      pushToast({ title: 'تنظیمات کانال ذخیره شد', tone: 'success' });
    },
    [activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const sendMessage = useCallback(
    (input: {
      conversationId: string;
      content: string;
      parentMessageId?: string | null;
      messageType?: ChatMessage['messageType'];
      mentionUserIds?: string[];
      damAssetId?: string | null;
      entityLink?: Omit<ChatMessageEntityLink, 'id' | 'workspaceId' | 'messageId'> | null;
      idempotencyKey?: string;
    }): { ok: boolean; error?: string; message?: ChatMessage } => {
      const conv = authorizedConversations.find((c) => c.id === input.conversationId);
      if (!conv) return { ok: false, error: 'دسترسی به این گفتگو مجاز نیست.' };

      const ts = nowIso();
      const newMsgId = makeId('cmsg');
      const idemKey = input.idempotencyKey || makeId('idem');

      const res = validateAndBuildChatMessage({
        existingMessages: repo.chatMessages ?? [],
        conversation: conv,
        members: wsChatMembers,
        channelConfigs: wsChannelConfigs,
        senderUserId: actorUserId,
        senderName: actorName,
        content: input.content,
        messageType: input.messageType ?? (input.damAssetId ? 'asset_ref' : input.entityLink ? 'entity_ref' : 'text'),
        parentMessageId: input.parentMessageId ?? null,
        idempotencyKey: idemKey,
        newMessageId: newMsgId,
        nowIso: ts,
      });
      if (!res.ok || !res.message) {
        pushToast({ title: 'ارسال ناموفق', description: res.error, tone: 'danger' });
        return { ok: false, error: res.error };
      }
      if (res.deduplicated) return { ok: true, message: res.message };

      const createdMsg = res.message;
      const newMentions = buildEligibleMentions({
        workspaceId: activeWorkspaceId,
        conversation: conv,
        messageId: createdMsg.id,
        targetUserIds: input.mentionUserIds ?? [],
        members: wsChatMembers,
        channelConfigs: wsChannelConfigs,
        existingMentions: repo.chatMentions ?? [],
        userDirectory: CO_DEMO_VIEWERS.map((v) => ({ userId: v.userId, name: v.name })),
        nowIso: ts,
        idFactory: makeId,
      });

      const damAsset = input.damAssetId
        ? wsDamAssets.find((a) => a.id === input.damAssetId)
        : null;

      updateRepo((prev) => ({
        ...prev,
        chatConversations: prev.chatConversations.map((c) =>
          c.id === conv.id ? { ...c, updatedAt: ts } : c
        ),
        chatMembers: prev.chatMembers.map((m) =>
          m.conversationId === conv.id && m.userId === actorUserId && m.membershipStatus === 'active'
            ? { ...m, lastReadSequence: Math.max(m.lastReadSequence, createdMsg.sequenceNumber) }
            : m
        ),
        chatMessages: [...prev.chatMessages, createdMsg],
        chatMentions: [...prev.chatMentions, ...newMentions],
        chatMessageAssetLinks: damAsset
          ? [
              ...prev.chatMessageAssetLinks,
              {
                id: makeId('cmal'),
                workspaceId: activeWorkspaceId,
                messageId: createdMsg.id,
                assetId: damAsset.id,
                assetVersionId: damAsset.currentVersionId ?? null,
                usageType: 'shared_reference',
              },
            ]
          : prev.chatMessageAssetLinks,
        chatMessageEntityLinks: input.entityLink
          ? [
              ...prev.chatMessageEntityLinks,
              {
                id: makeId('cmel'),
                workspaceId: activeWorkspaceId,
                messageId: createdMsg.id,
                ...input.entityLink,
              },
            ]
          : prev.chatMessageEntityLinks,
        activityRecords:
          settings.enableLocalNotifications && newMentions.length > 0
            ? [
                {
                  id: makeId('act'),
                  workspaceId: activeWorkspaceId,
                  module: 'chat',
                  entityId: createdMsg.id,
                  title: `اشاره (@Mention) جدید در ${conv.name || 'گفتگو'}`,
                  detail: `${actorName} به ${newMentions.map((x) => x.mentionedUserName).join('، ')} اشاره کرد.`,
                  actorName,
                  severity: 'info',
                  createdAt: referenceDate,
                },
                ...prev.activityRecords,
              ]
            : prev.activityRecords,
      }));

      return { ok: true, message: createdMsg };
    },
    [
      authorizedConversations,
      repo.chatMessages,
      repo.chatMentions,
      wsChatMembers,
      wsChannelConfigs,
      wsDamAssets,
      actorUserId,
      actorName,
      activeWorkspaceId,
      nowIso,
      referenceDate,
      settings.enableLocalNotifications,
      updateRepo,
      pushToast,
    ]
  );

  const editMessage = useCallback(
    (messageId: string, newContent: string, reason?: string) => {
      const msg = authorizedMessages.find((m) => m.id === messageId);
      if (!msg) return { ok: false, error: 'پیام یافت نشد.' };
      const ts = nowIso();
      const res = buildMessageEditWithRevision({
        message: msg,
        existingRevisions: wsMessageRevisions,
        editorUserId: actorUserId,
        editorName: actorName,
        editorIsModerator: actorIsManager,
        allowModeratorEdit: settings.allowMessageEditPolicy === 'owner_and_moderator',
        newContent,
        reason,
        newRevisionId: makeId('cmrev'),
        nowIso: ts,
      });
      if (!res.ok || !res.updatedMessage || !res.revision) {
        pushToast({ title: 'ویرایش ناموفق', description: res.error, tone: 'danger' });
        return { ok: false, error: res.error };
      }
      updateRepo((prev) => ({
        ...prev,
        chatMessages: prev.chatMessages.map((m) => (m.id === msg.id ? res.updatedMessage! : m)),
        chatMessageRevisions: [...prev.chatMessageRevisions, res.revision!],
      }));
      pushToast({ title: 'پیام ویرایش شد', description: 'نسخه قبلی در تاریخچه ویرایش محفوظ ماند.', tone: 'success' });
      return { ok: true };
    },
    [
      authorizedMessages,
      wsMessageRevisions,
      actorUserId,
      actorName,
      actorIsManager,
      settings.allowMessageEditPolicy,
      nowIso,
      updateRepo,
      pushToast,
    ]
  );

  const deleteMessageTombstone = useCallback(
    (messageId: string, reason?: string) => {
      const msg = authorizedMessages.find((m) => m.id === messageId);
      if (!msg) return;
      if (msg.senderUserId !== actorUserId && !actorIsManager) {
        pushToast({ title: 'عدم دسترسی', description: 'فقط نویسنده یا مدیر مجاز به حذف پیام است.', tone: 'danger' });
        return;
      }
      const ts = nowIso();
      const isMod = msg.senderUserId !== actorUserId;
      updateRepo((prev) => ({
        ...prev,
        chatMessages: prev.chatMessages.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                status: isMod ? 'moderated' : 'deleted',
                deletedAt: ts,
                moderatedReason: reason || (isMod ? 'تعدیل توسط مدیر گفتگو' : null),
              }
            : m
        ),
        chatAuditEvents: [
          ...prev.chatAuditEvents,
          {
            id: makeId('chaud'),
            workspaceId: activeWorkspaceId,
            conversationId: msg.conversationId,
            entityType: 'message',
            entityId: msg.id,
            actorUserId,
            actorName,
            action: isMod ? 'message_moderated' : 'message_deleted_tombstone',
            summary: isMod
              ? `پیام شماره #${msg.sequenceNumber} توسط مدیر تعدیل شد (رشته‌گفتگو محفوظ ماند).`
              : `پیام شماره #${msg.sequenceNumber} با سنگ‌قبر حذف شد (پاسخ‌های رشته‌گفتگو حفظ شدند).`,
            occurredAt: ts,
          },
        ],
      }));
      pushToast({ title: 'پیام با سنگ‌قبر حذف شد', description: 'رشته‌گفتگوی متصل محفوظ ماند.', tone: 'info' });
    },
    [authorizedMessages, actorUserId, actorName, actorIsManager, activeWorkspaceId, nowIso, updateRepo, pushToast]
  );

  const toggleReaction = useCallback(
    (messageId: string, reactionKey: string) => {
      const ts = nowIso();
      updateRepo((prev) => {
        const res = toggleMessageReactionPure({
          reactions: prev.chatMessageReactions,
          workspaceId: activeWorkspaceId,
          messageId,
          userId: actorUserId,
          userName: actorName,
          reactionKey,
          nowIso: ts,
          newId: makeId('creact'),
        });
        return { ...prev, chatMessageReactions: res.nextReactions };
      });
    },
    [activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo]
  );

  const markConversationRead = useCallback(
    (conversationId: string) => {
      const state = chatUnreadByConvId[conversationId];
      if (!state) return;
      updateRepo((prev) => ({
        ...prev,
        chatMembers: prev.chatMembers.map((m) =>
          m.conversationId === conversationId && m.userId === actorUserId && m.membershipStatus === 'active'
            ? { ...m, lastReadSequence: Math.max(m.lastReadSequence, state.latestSequence) }
            : m
        ),
        chatMentions: prev.chatMentions.map((mt) =>
          mt.conversationId === conversationId && mt.mentionedUserId === actorUserId
            ? { ...mt, status: 'read' }
            : mt
        ),
      }));
    },
    [chatUnreadByConvId, actorUserId, updateRepo]
  );

  const togglePinMessage = useCallback(
    (conversationId: string, messageId: string) => {
      const existing = wsPinnedMessages.find((p) => p.conversationId === conversationId && p.messageId === messageId);
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        chatPinnedMessages: existing
          ? prev.chatPinnedMessages.map((p) => (p.id === existing.id ? { ...p, unpinnedAt: ts } : p))
          : [
              ...prev.chatPinnedMessages,
              {
                id: makeId('cpin'),
                workspaceId: activeWorkspaceId,
                conversationId,
                messageId,
                pinnedByUserId: actorUserId,
                pinnedByName: actorName,
                pinnedAt: ts,
                unpinnedAt: null,
              },
            ],
      }));
      pushToast({ title: existing ? 'پین پیام برداشته شد' : 'پیام در گفتگو پین شد', tone: 'info' });
    },
    [wsPinnedMessages, activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const toggleSaveMessage = useCallback(
    (conversationId: string, messageId: string, note = '') => {
      const existing = viewerSavedMessages.find((s) => s.messageId === messageId);
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        chatSavedMessages: existing
          ? prev.chatSavedMessages.filter((s) => s.id !== existing.id)
          : [
              ...prev.chatSavedMessages,
              {
                id: makeId('csav'),
                workspaceId: activeWorkspaceId,
                userId: actorUserId,
                conversationId,
                messageId,
                note: sanitizeChatOpsText(note),
                savedAt: ts,
              },
            ],
      }));
      pushToast({
        title: existing ? 'از پیام‌های ذخیره‌شده شخصی حذف شد' : 'در فهرست شخصی ذخیره شد',
        tone: 'info',
      });
    },
    [viewerSavedMessages, activeWorkspaceId, actorUserId, nowIso, updateRepo, pushToast]
  );

  const convertMessageToTaskIdempotent = useCallback(
    (messageId: string): { ok: boolean; taskId?: string; deduplicated?: boolean } => {
      const msg = authorizedMessages.find((m) => m.id === messageId);
      if (!msg) return { ok: false };
      if (msg.convertedTaskId) {
        pushToast({
          title: 'وظیفه مرتبط قبلاً ایجاد شده است',
          description: `شناسه وظیفه: ${msg.convertedTaskId} (از ایجاد تکراری جلوگیری شد)`,
          tone: 'info',
        });
        return { ok: true, taskId: msg.convertedTaskId, deduplicated: true };
      }

      const conv = authorizedConversations.find((c) => c.id === msg.conversationId);
      const taskId = makeId('pmt');
      const taskCode = `CHT-${String((repo.pmTasks?.length ?? 0) + 1).padStart(3, '0')}`;
      const ts = nowIso();
      const newTask: PmTask = {
        id: taskId,
        workspaceId: activeWorkspaceId,
        projectId: null,
        phaseId: null,
        workPackageId: null,
        parentTaskId: null,
        code: taskCode,
        title: msg.content.slice(0, 72) + (msg.content.length > 72 ? '...' : ''),
        description: `ایجادشده از پیام گفتگو «${conv?.name || msg.conversationId}» (${msg.senderName}):\n${msg.content}`,
        taskType: 'task',
        status: 'todo',
        priority: 'medium',
        assigneeEmployeeId: null,
        assigneeName: actorName,
        reporterName: msg.senderName,
        startDate: referenceDate,
        dueDate: referenceDate,
        completedAt: null,
        estimatedHours: 2,
        loggedHours: 0,
        weight: 1,
        checklist: [],
        recurrence: 'none',
        nextRecurrenceDate: null,
        constraintType: 'asap',
        constraintDate: null,
        tags: ['از-گفتگو'],
        customFieldValues: { sourceChatMessageId: msg.id },
        history: [
          {
            id: makeId('pmth'),
            timestamp: ts,
            actorName,
            action: 'تبدیل از پیام گفتگو به وظیفه مستقل',
          },
        ],
        createdAt: ts,
        updatedAt: ts,
      };

      updateRepo((prev) => ({
        ...prev,
        pmTasks: [newTask, ...prev.pmTasks],
        chatMessages: prev.chatMessages.map((m) =>
          m.id === msg.id ? { ...m, convertedTaskId: taskId } : m
        ),
        chatMessageEntityLinks: [
          ...prev.chatMessageEntityLinks,
          {
            id: makeId('cmel'),
            workspaceId: activeWorkspaceId,
            messageId: msg.id,
            targetModule: 'tasks',
            targetEntityType: 'pm_task',
            targetEntityId: taskId,
            targetLabel: `${taskCode} — ${newTask.title}`,
            relationshipType: 'converted_to',
          },
        ],
      }));
      pushToast({ title: 'پیام به وظیفه تبدیل شد', description: `کد وظیفه: ${taskCode}`, tone: 'success' });
      return { ok: true, taskId, deduplicated: false };
    },
    [authorizedMessages, authorizedConversations, repo.pmTasks, activeWorkspaceId, actorName, referenceDate, nowIso, updateRepo, pushToast]
  );

  const reportMessageForModeration = useCallback(
    (conversationId: string, messageId: string, reason: string) => {
      const clean = sanitizeChatOpsText(reason);
      if (!clean) return;
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        chatModerationReports: [
          {
            id: makeId('cmod'),
            workspaceId: activeWorkspaceId,
            conversationId,
            messageId,
            reportedByUserId: actorUserId,
            reportedByName: actorName,
            reason: clean,
            status: 'open',
            resolvedByName: null,
            resolutionNote: null,
            createdAt: ts,
          },
          ...prev.chatModerationReports,
        ],
      }));
      pushToast({ title: 'گزارش تعدیل ثبت شد', tone: 'info' });
    },
    [activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const resolveModerationReport = useCallback(
    (reportId: string, status: 'resolved' | 'dismissed', note: string) => {
      updateRepo((prev) => ({
        ...prev,
        chatModerationReports: prev.chatModerationReports.map((r) =>
          r.id === reportId
            ? { ...r, status, resolvedByName: actorName, resolutionNote: sanitizeChatOpsText(note) || 'بررسی شد' }
            : r
        ),
      }));
      pushToast({ title: 'وضعیت گزارش تعدیل به‌روزرسانی شد', tone: 'success' });
    },
    [actorName, updateRepo, pushToast]
  );

  const searchAuthorizedMessages = useCallback(
    (params: {
      query: string;
      senderFilter?: string;
      conversationFilter?: string;
      onlyPinned?: boolean;
      onlyMentionsToMe?: boolean;
      dateFrom?: string;
      dateTo?: string;
    }) =>
      searchAuthorizedChatMessages({
        query: params.query,
        workspaceId: activeWorkspaceId,
        viewerUserId: actorUserId,
        conversations: allWsConversations,
        members: wsChatMembers,
        channelConfigs: wsChannelConfigs,
        messages: repo.chatMessages ?? [],
        senderFilter: params.senderFilter,
        conversationFilter: params.conversationFilter,
        onlyPinnedIds: params.onlyPinned ? new Set(wsPinnedMessages.map((p) => p.messageId)) : null,
        onlyMentionedUserId: params.onlyMentionsToMe ? actorUserId : null,
        mentions: wsMentions,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      }),
    [
      activeWorkspaceId,
      actorUserId,
      allWsConversations,
      wsChatMembers,
      wsChannelConfigs,
      repo.chatMessages,
      wsPinnedMessages,
      wsMentions,
    ]
  );

  const exportAuthorizedChatJson = useCallback(() => {
    const payload = {
      exportedAt: nowIso(),
      workspaceId: activeWorkspaceId,
      viewerUserId: actorUserId,
      note: 'خروجی محلی مجاز — صرفاً شامل گفتگوها و پیام‌هایی است که کاربر فعلی به آن‌ها دسترسی دارد.',
      conversations: authorizedConversations,
      messages: authorizedMessages,
      pins: wsPinnedMessages,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tadbir-chat-export-${activeWorkspaceId}-${referenceDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'خروجی JSON گفتگوها دانلود شد', tone: 'success' });
  }, [nowIso, activeWorkspaceId, actorUserId, authorizedConversations, authorizedMessages, wsPinnedMessages, referenceDate, pushToast]);

  /* ==================== PART II: OPERATIONAL RECORDS MUTATIONS ==================== */

  const createRegistryWithTypeAndSchema = useCallback(
    (input: {
      registryCode: string;
      name: string;
      description: string;
      category: string;
      prefix: string;
      accessPolicy: OperationalAccessPolicy;
      typeName: string;
      typeCode: string;
      initialFields?: OperationalFieldDefinition[];
    }): { ok: boolean; registryId?: string; error?: string } => {
      const code = sanitizeChatOpsText(input.registryCode).toUpperCase();
      const name = sanitizeChatOpsText(input.name);
      if (!code || !name) return { ok: false, error: 'کد و نام دفتر ثبت الزامی است.' };
      if (wsRegistries.some((rg) => rg.registryCode.toUpperCase() === code)) {
        return { ok: false, error: `کد دفتر ثبت «${code}» در این فضای کاری تکراری است.` };
      }

      const ts = nowIso();
      const numId = makeId('onum');
      const regId = makeId('oreg');
      const rtId = makeId('ort');
      const schId = makeId('osch');

      const fields: OperationalFieldDefinition[] =
        input.initialFields && input.initialFields.length > 0
          ? input.initialFields
          : [
              {
                key: 'location_or_unit',
                label: 'واحد یا محل عملیاتی',
                fieldType: 'text',
                required: true,
                classification: 'standard',
                displayOrder: 1,
              },
              {
                key: 'severity_grade',
                label: 'درجه اهمیت',
                fieldType: 'single_select',
                required: true,
                options: ['عادی', 'متوسط', 'بالا', 'بحرانی'],
                classification: 'standard',
                displayOrder: 2,
              },
            ];

      const numRule: OperationalNumberingRule = {
        id: numId,
        workspaceId: activeWorkspaceId,
        name: `شماره‌گذاری ${name}`,
        prefix: sanitizeChatOpsText(input.prefix).toUpperCase() || 'OPS',
        includeYear: true,
        padLength: 4,
        nextSequence: 1,
        scope: 'registry',
        allocatedNumbers: [],
      };

      const registry: OperationalRegistry = {
        id: regId,
        workspaceId: activeWorkspaceId,
        registryCode: code,
        name,
        description: sanitizeChatOpsText(input.description),
        category: sanitizeChatOpsText(input.category) || 'عملیات عمومی',
        ownerUserId: actorUserId,
        ownerName: actorName,
        status: 'active',
        defaultRecordTypeId: rtId,
        numberingRuleId: numId,
        accessPolicy: input.accessPolicy,
        createdAt: ts,
        updatedAt: ts,
        archivedAt: null,
      };

      const recordType: OperationalRecordType = {
        id: rtId,
        workspaceId: activeWorkspaceId,
        registryId: regId,
        typeCode: sanitizeChatOpsText(input.typeCode).toUpperCase() || 'CASE',
        name: sanitizeChatOpsText(input.typeName) || name,
        description: sanitizeChatOpsText(input.description),
        status: 'active',
        currentPublishedSchemaVersionId: schId,
        createdAt: ts,
      };

      const schemaV1: OperationalRecordSchemaVersion = {
        id: schId,
        workspaceId: activeWorkspaceId,
        recordTypeId: rtId,
        versionNumber: 1,
        status: 'published',
        fieldDefinitionsSnapshot: fields,
        statusDefinitionsSnapshot: OPS_DEFAULT_STATUS_DEFINITIONS,
        transitionDefinitionsSnapshot: OPS_DEFAULT_TRANSITIONS,
        escalationRulesSnapshot: [
          {
            id: makeId('esc'),
            name: 'تصاعد پس از ۲ روز تأخیر',
            triggerOverdueDays: 2,
            actionType: 'create_followup_action',
            escalateToUserId: 'usr-1001',
            escalateToUserName: 'سارا رضایی',
            enabled: true,
          },
        ],
        workflowPolicySnapshot: {
          workflowDefinitionId: null,
          requireApprovalOnSubmit: false,
          requireApprovalOnClose: false,
        },
        publishedAt: ts,
        createdAt: ts,
      };

      updateRepo((prev) => ({
        ...prev,
        opsNumberingRules: [...prev.opsNumberingRules, numRule],
        opsRegistries: [...prev.opsRegistries, registry],
        opsRecordTypes: [...prev.opsRecordTypes, recordType],
        opsSchemaVersions: [...prev.opsSchemaVersions, schemaV1],
      }));
      pushToast({ title: 'دفتر ثبت و اسکیمای v1 ایجاد شد', description: `${code} — ${name}`, tone: 'success' });
      return { ok: true, registryId: regId };
    },
    [wsRegistries, activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const toggleArchiveRegistry = useCallback(
    (registryId: string) => {
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        opsRegistries: prev.opsRegistries.map((rg) =>
          rg.id === registryId
            ? {
                ...rg,
                status: rg.status === 'active' ? 'archived' : 'active',
                archivedAt: rg.status === 'active' ? ts : null,
                updatedAt: ts,
              }
            : rg
        ),
      }));
      pushToast({ title: 'وضعیت دفتر ثبت تغییر کرد', description: 'پرونده‌های تاریخی محفوظ باقی ماندند.', tone: 'info' });
    },
    [nowIso, updateRepo, pushToast]
  );

  const createDraftSchemaVersion = useCallback(
    (recordTypeId: string): { ok: boolean; schemaId?: string; error?: string } => {
      const rt = wsRecordTypes.find((t) => t.id === recordTypeId);
      if (!rt) return { ok: false, error: 'نوع پرونده یافت نشد.' };
      const existingDraft = wsSchemaVersions.find((s) => s.recordTypeId === recordTypeId && s.status === 'draft');
      if (existingDraft) {
        return { ok: true, schemaId: existingDraft.id };
      }
      const versions = wsSchemaVersions.filter((s) => s.recordTypeId === recordTypeId);
      const latest = [...versions].sort((a, b) => b.versionNumber - a.versionNumber)[0];
      const nextNum = (latest?.versionNumber ?? 0) + 1;
      const newId = makeId('osch');
      const ts = nowIso();

      const draft: OperationalRecordSchemaVersion = {
        id: newId,
        workspaceId: activeWorkspaceId,
        recordTypeId,
        versionNumber: nextNum,
        status: 'draft',
        fieldDefinitionsSnapshot: latest ? latest.fieldDefinitionsSnapshot.map((f) => ({ ...f })) : [],
        statusDefinitionsSnapshot: latest
          ? latest.statusDefinitionsSnapshot.map((s) => ({ ...s }))
          : OPS_DEFAULT_STATUS_DEFINITIONS,
        transitionDefinitionsSnapshot: latest
          ? latest.transitionDefinitionsSnapshot.map((t) => ({ ...t }))
          : OPS_DEFAULT_TRANSITIONS,
        escalationRulesSnapshot: latest ? latest.escalationRulesSnapshot.map((e) => ({ ...e })) : [],
        workflowPolicySnapshot: latest
          ? { ...latest.workflowPolicySnapshot }
          : { workflowDefinitionId: null, requireApprovalOnSubmit: false, requireApprovalOnClose: false },
        publishedAt: null,
        createdAt: ts,
      };

      updateRepo((prev) => ({
        ...prev,
        opsSchemaVersions: [...prev.opsSchemaVersions, draft],
      }));
      pushToast({ title: `نسخه پیش‌نویس اسکیما v${nextNum} ساخته شد`, tone: 'success' });
      return { ok: true, schemaId: newId };
    },
    [wsRecordTypes, wsSchemaVersions, activeWorkspaceId, nowIso, updateRepo, pushToast]
  );

  const updateDraftSchemaVersion = useCallback(
    (
      schemaId: string,
      patch: Partial<
        Pick<
          OperationalRecordSchemaVersion,
          'fieldDefinitionsSnapshot' | 'escalationRulesSnapshot' | 'workflowPolicySnapshot'
        >
      >
    ) => {
      const target = wsSchemaVersions.find((s) => s.id === schemaId);
      if (!target || target.status !== 'draft') {
        pushToast({ title: 'اسکیمای منتشرشده تغییرناپذیر است', description: 'ابتدا نسخه پیش‌نویس جدید ایجاد کنید.', tone: 'danger' });
        return false;
      }
      updateRepo((prev) => ({
        ...prev,
        opsSchemaVersions: prev.opsSchemaVersions.map((s) => (s.id === schemaId ? { ...s, ...patch } : s)),
      }));
      return true;
    },
    [wsSchemaVersions, updateRepo, pushToast]
  );

  const publishSchemaVersion = useCallback(
    (schemaId: string): { ok: boolean; errors?: string[] } => {
      const draft = wsSchemaVersions.find((s) => s.id === schemaId);
      if (!draft) return { ok: false, errors: ['اسکیما یافت نشد.'] };
      const check = validateSchemaVersionForPublish(draft);
      if (!check.ok) {
        pushToast({ title: 'انتشار اسکیما رد شد', description: check.errors[0], tone: 'danger' });
        return { ok: false, errors: check.errors };
      }
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        opsSchemaVersions: prev.opsSchemaVersions.map((s) => {
          if (s.id === draft.id) return { ...s, status: 'published', publishedAt: ts };
          if (s.recordTypeId === draft.recordTypeId && s.status === 'published') {
            return { ...s, status: 'retired' };
          }
          return s;
        }),
        opsRecordTypes: prev.opsRecordTypes.map((t) =>
          t.id === draft.recordTypeId ? { ...t, currentPublishedSchemaVersionId: draft.id } : t
        ),
      }));
      pushToast({
        title: `اسکیما نسخه v${draft.versionNumber} منتشر شد`,
        description: 'پرونده‌های قبلی همچنان به نسخه تاریخی خود متصل باقی می‌مانند.',
        tone: 'success',
      });
      return { ok: true };
    },
    [wsSchemaVersions, nowIso, updateRepo, pushToast]
  );

  const createOperationalRecord = useCallback(
    (input: {
      registryId: string;
      recordTypeId: string;
      title: string;
      description: string;
      priority: OperationalRecordPriority;
      classification: OperationalRecord['classification'];
      assigneeUserId: string | null;
      dueAt: string | null;
      initialStatus?: 'draft' | 'submitted';
      fieldValues: Record<string, unknown>;
    }): { ok: boolean; recordId?: string; errors?: string[] } => {
      const reg = wsRegistries.find((r) => r.id === input.registryId);
      const rt = wsRecordTypes.find((t) => t.id === input.recordTypeId);
      if (!reg || !rt) return { ok: false, errors: ['دفتر ثبت یا نوع پرونده معتبر نیست.'] };
      if (reg.status === 'archived') {
        return { ok: false, errors: ['امکان ایجاد پرونده جدید در دفتر ثبت بایگانی‌شده وجود ندارد.'] };
      }
      const pubSchema = wsSchemaVersions.find((s) => s.id === rt.currentPublishedSchemaVersionId);
      if (!pubSchema) return { ok: false, errors: ['هیچ نسخه اسکیمای منتشرشده‌ای برای این نوع پرونده وجود ندارد.'] };

      const cleanTitle = sanitizeChatOpsText(input.title);
      if (!cleanTitle) return { ok: false, errors: ['عنوان پرونده الزامی است.'] };

      const targetStatus = input.initialStatus ?? 'submitted';
      const fieldCheck = validateOperationalFieldValues({
        schema: pubSchema,
        fieldValues: input.fieldValues,
        enforceRequired: targetStatus !== 'draft',
      });
      if (!fieldCheck.ok) {
        pushToast({ title: 'خطای اعتبارسنجی فیلدها', description: fieldCheck.errors[0], tone: 'danger' });
        return { ok: false, errors: fieldCheck.errors };
      }

      const rule = wsNumberingRules.find((n) => n.id === reg.numberingRuleId) ?? wsNumberingRules[0];
      const alloc = allocateNextRecordNumber({
        rule,
        existingRecordNumbers: allWsOpsRecords.map((r) => r.recordNumber),
        referenceYear: referenceDate.slice(0, 4),
      });

      const assignee = input.assigneeUserId
        ? CO_DEMO_VIEWERS.find((v) => v.userId === input.assigneeUserId) ?? null
        : null;
      const recId = makeId('orec');
      const ts = nowIso();
      const statusDef = pubSchema.statusDefinitionsSnapshot.find((s) => s.key === targetStatus);

      const newRecord: OperationalRecord = {
        id: recId,
        workspaceId: activeWorkspaceId,
        registryId: reg.id,
        recordTypeId: rt.id,
        schemaVersionId: pubSchema.id,
        recordNumber: alloc.recordNumber,
        title: cleanTitle,
        description: sanitizeChatOpsText(input.description),
        priority: input.priority,
        status: targetStatus,
        lifecycleStage: statusDef?.stage ?? (targetStatus === 'draft' ? 'draft' : 'intake'),
        classification: input.classification,
        ownerUserId: actorUserId,
        ownerName: actorName,
        assigneeUserId: assignee?.userId ?? null,
        assigneeName: assignee?.name ?? null,
        reviewerUserId: 'usr-1001',
        reviewerName: 'سارا رضایی',
        departmentId: null,
        projectId: null,
        openedAt: referenceDate,
        dueAt: input.dueAt || null,
        completedAt: null,
        closedAt: null,
        fieldValues: input.fieldValues,
        sourceFormSubmissionId: null,
        linkedChatConversationId: null,
        workflowInstanceId: null,
        workflowApprovedForStatus: null,
        escalationState: 'none',
        lastEscalatedAt: null,
        reopenCount: 0,
        createdByUserId: actorUserId,
        createdByName: actorName,
        createdAt: ts,
        updatedAt: ts,
        archivedAt: null,
      };

      const audit: OperationalRecordAuditEvent = {
        id: makeId('oaud'),
        workspaceId: activeWorkspaceId,
        recordId: recId,
        actorUserId,
        actorName,
        eventType: 'created',
        previousStatus: null,
        newStatus: targetStatus,
        changeSummary: `پرونده ${alloc.recordNumber} بر اساس اسکیمای v${pubSchema.versionNumber} ایجاد شد.`,
        occurredAt: ts,
      };

      updateRepo((prev) => ({
        ...prev,
        opsNumberingRules: prev.opsNumberingRules.map((n) => (n.id === rule.id ? alloc.updatedRule : n)),
        opsRecords: [newRecord, ...prev.opsRecords],
        opsAssignments: assignee
          ? [
              ...prev.opsAssignments,
              {
                id: makeId('oasg'),
                workspaceId: activeWorkspaceId,
                recordId: recId,
                assignedUserId: assignee.userId,
                assignedUserName: assignee.name,
                assignmentRole: 'assignee',
                assignedByUserId: actorUserId,
                assignedByName: actorName,
                assignedAt: ts,
                endedAt: null,
                reason: 'تخصیص اولیه هنگام ثبت پرونده',
              },
            ]
          : prev.opsAssignments,
        opsAuditEvents: [audit, ...prev.opsAuditEvents],
      }));
      pushToast({ title: 'پرونده عملیاتی ثبت شد', description: `${alloc.recordNumber} — ${cleanTitle}`, tone: 'success' });
      return { ok: true, recordId: recId };
    },
    [
      wsRegistries,
      wsRecordTypes,
      wsSchemaVersions,
      wsNumberingRules,
      allWsOpsRecords,
      activeWorkspaceId,
      actorUserId,
      actorName,
      referenceDate,
      nowIso,
      updateRepo,
      pushToast,
    ]
  );

  const updateRecordFieldValues = useCallback(
    (recordId: string, nextValues: Record<string, unknown>, patch?: Partial<Pick<OperationalRecord, 'title' | 'description' | 'priority' | 'dueAt'>>) => {
      const rec = authorizedOpsRecords.find((r) => r.id === recordId);
      if (!rec) return { ok: false, errors: ['پرونده یافت نشد.'] };
      const schema = wsSchemaVersions.find((s) => s.id === rec.schemaVersionId);
      if (!schema) return { ok: false, errors: ['اسکیمای متصل به پرونده یافت نشد.'] };

      const check = validateOperationalFieldValues({
        schema,
        fieldValues: nextValues,
        enforceRequired: rec.lifecycleStage !== 'draft',
      });
      if (!check.ok) {
        pushToast({ title: 'خطای اعتبارسنجی', description: check.errors[0], tone: 'danger' });
        return { ok: false, errors: check.errors };
      }

      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        opsRecords: prev.opsRecords.map((r) =>
          r.id === recordId
            ? {
                ...r,
                ...patch,
                fieldValues: nextValues,
                updatedAt: ts,
              }
            : r
        ),
        opsAuditEvents: [
          {
            id: makeId('oaud'),
            workspaceId: activeWorkspaceId,
            recordId,
            actorUserId,
            actorName,
            eventType: 'reviewed',
            previousStatus: rec.status,
            newStatus: rec.status,
            changeSummary: `مقادیر ساختاریافته پرونده مطابق اسکیمای v${schema.versionNumber} به‌روزرسانی شد.`,
            occurredAt: ts,
          },
          ...prev.opsAuditEvents,
        ],
      }));
      pushToast({ title: 'اطلاعات پرونده ذخیره شد', tone: 'success' });
      return { ok: true };
    },
    [authorizedOpsRecords, wsSchemaVersions, activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const transitionOperationalRecordStatus = useCallback(
    (recordId: string, targetStatus: string, comment: string): { ok: boolean; errors?: string[] } => {
      const rec = authorizedOpsRecords.find((r) => r.id === recordId);
      if (!rec) return { ok: false, errors: ['پرونده یافت نشد.'] };
      const schema = wsSchemaVersions.find((s) => s.id === rec.schemaVersionId);
      if (!schema) return { ok: false, errors: ['اسکیمای پرونده یافت نشد.'] };

      const check = validateOperationalTransition({
        record: rec,
        schema,
        targetStatus,
        actorUserId,
        actorIsManager,
        transitionComment: comment,
        recordEvidences: wsOpsEvidences,
      });
      if (!check.ok) {
        pushToast({ title: 'انتقال وضعیت مجاز نیست', description: check.errors[0], tone: 'danger' });
        return { ok: false, errors: check.errors };
      }

      const statusDef = schema.statusDefinitionsSnapshot.find((s) => s.key === targetStatus);
      const nextStage = statusDef?.stage ?? rec.lifecycleStage;
      const ts = nowIso();
      const isReopen = rec.lifecycleStage === 'closed' && nextStage === 'active';

      updateRepo((prev) => ({
        ...prev,
        opsRecords: prev.opsRecords.map((r) =>
          r.id === recordId
            ? {
                ...r,
                status: targetStatus,
                lifecycleStage: nextStage,
                completedAt: nextStage === 'resolved' ? referenceDate : r.completedAt,
                closedAt: nextStage === 'closed' ? referenceDate : isReopen ? null : r.closedAt,
                archivedAt: nextStage === 'archived' ? ts : r.archivedAt,
                reopenCount: isReopen ? r.reopenCount + 1 : r.reopenCount,
                updatedAt: ts,
              }
            : r
        ),
        opsAuditEvents: [
          {
            id: makeId('oaud'),
            workspaceId: activeWorkspaceId,
            recordId,
            actorUserId,
            actorName,
            eventType: isReopen ? 'reopened' : nextStage === 'closed' ? 'closed' : nextStage === 'resolved' ? 'resolved' : 'status_changed',
            previousStatus: rec.status,
            newStatus: targetStatus,
            changeSummary: `تغییر وضعیت از «${rec.status}» به «${targetStatus}»${comment.trim() ? ` — توضیح: ${sanitizeChatOpsText(comment)}` : ''}`,
            occurredAt: ts,
          },
          ...prev.opsAuditEvents,
        ],
        opsComments: comment.trim()
          ? [
              ...prev.opsComments,
              {
                id: makeId('ocmt'),
                workspaceId: activeWorkspaceId,
                recordId,
                authorUserId: actorUserId,
                authorName: actorName,
                content: `[تغییر وضعیت به ${statusDef?.label || targetStatus}] ${sanitizeChatOpsText(comment)}`,
                visibility: 'record_team',
                parentCommentId: null,
                createdAt: ts,
                updatedAt: ts,
              },
            ]
          : prev.opsComments,
      }));
      pushToast({
        title: 'وضعیت پرونده تغییر یافت',
        description: statusDef?.label || targetStatus,
        tone: 'success',
      });
      return { ok: true };
    },
    [
      authorizedOpsRecords,
      wsSchemaVersions,
      wsOpsEvidences,
      actorUserId,
      actorName,
      actorIsManager,
      activeWorkspaceId,
      referenceDate,
      nowIso,
      updateRepo,
      pushToast,
    ]
  );

  const requestWorkflowApprovalForRecord = useCallback(
    (recordId: string, targetStatus: string) => {
      const rec = authorizedOpsRecords.find((r) => r.id === recordId);
      if (!rec) return;
      const ts = nowIso();
      const inboxId = makeId('wfib');
      updateRepo((prev) => ({
        ...prev,
        workflowActionInboxItems: [
          {
            id: inboxId,
            workspaceId: activeWorkspaceId,
            workflowInstanceId: `wfi-ops-${rec.id}`,
            workflowTaskId: `wft-ops-${targetStatus}`,
            title: `تأیید گردش کار پرونده ${rec.recordNumber} (برای انتقال به ${targetStatus})`,
            detail: `پرونده «${rec.title}» توسط ${actorName} برای تأیید رسمی گردش کار ارسال شد.`,
            assigneeUserId: 'usr-1001',
            status: 'open',
            createdAt: ts,
            resolvedAt: null,
          },
          ...prev.workflowActionInboxItems,
        ],
        opsRecords: prev.opsRecords.map((r) =>
          r.id === rec.id ? { ...r, workflowInstanceId: `wfi-ops-${rec.id}`, updatedAt: ts } : r
        ),
        opsAuditEvents: [
          {
            id: makeId('oaud'),
            workspaceId: activeWorkspaceId,
            recordId: rec.id,
            actorUserId,
            actorName,
            eventType: 'submitted',
            previousStatus: rec.status,
            newStatus: rec.status,
            changeSummary: `درخواست تأیید گردش کار برای انتقال به «${targetStatus}» در کارتابل Workflows ثبت شد.`,
            occurredAt: ts,
          },
          ...prev.opsAuditEvents,
        ],
      }));
      pushToast({ title: 'درخواست تأیید گردش کار ثبت شد', tone: 'info' });
    },
    [authorizedOpsRecords, activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const approveWorkflowForRecord = useCallback(
    (recordId: string, targetStatus: string) => {
      if (!actorIsManager) {
        pushToast({ title: 'عدم دسترسی', description: 'فقط مدیر مجاز به ثبت تأییدیه گردش کار است.', tone: 'danger' });
        return;
      }
      const rec = authorizedOpsRecords.find((r) => r.id === recordId);
      if (!rec) return;
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        opsRecords: prev.opsRecords.map((r) =>
          r.id === recordId ? { ...r, workflowApprovedForStatus: targetStatus, updatedAt: ts } : r
        ),
        workflowActionInboxItems: prev.workflowActionInboxItems.map((i) =>
          i.workflowInstanceId === `wfi-ops-${recordId}` && i.status === 'open'
            ? { ...i, status: 'resolved', resolvedAt: ts }
            : i
        ),
        opsAuditEvents: [
          {
            id: makeId('oaud'),
            workspaceId: activeWorkspaceId,
            recordId,
            actorUserId,
            actorName,
            eventType: 'reviewed',
            previousStatus: rec.status,
            newStatus: rec.status,
            changeSummary: `تأییدیه گردش کار توسط ${actorName} برای انتقال به «${targetStatus}» صادر شد.`,
            occurredAt: ts,
          },
          ...prev.opsAuditEvents,
        ],
      }));
      pushToast({ title: 'تأییدیه گردش کار صادر شد', description: 'اکنون انتقال وضعیت مجاز است.', tone: 'success' });
    },
    [actorIsManager, authorizedOpsRecords, activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const assignOrTransferRecord = useCallback(
    (recordId: string, newAssigneeUserId: string, reason: string) => {
      const rec = authorizedOpsRecords.find((r) => r.id === recordId);
      const user = CO_DEMO_VIEWERS.find((v) => v.userId === newAssigneeUserId);
      if (!rec || !user) return;
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        opsRecords: prev.opsRecords.map((r) =>
          r.id === recordId
            ? { ...r, assigneeUserId: user.userId, assigneeName: user.name, updatedAt: ts }
            : r
        ),
        opsAssignments: [
          ...prev.opsAssignments.map((a) =>
            a.recordId === recordId && a.assignmentRole === 'assignee' && a.endedAt === null
              ? { ...a, endedAt: ts }
              : a
          ),
          {
            id: makeId('oasg'),
            workspaceId: activeWorkspaceId,
            recordId,
            assignedUserId: user.userId,
            assignedUserName: user.name,
            assignmentRole: 'assignee',
            assignedByUserId: actorUserId,
            assignedByName: actorName,
            assignedAt: ts,
            endedAt: null,
            reason: sanitizeChatOpsText(reason) || 'بازتخصیص مسئول اجرا',
          },
        ],
        opsAuditEvents: [
          {
            id: makeId('oaud'),
            workspaceId: activeWorkspaceId,
            recordId,
            actorUserId,
            actorName,
            eventType: rec.assigneeUserId ? 'reassigned' : 'assigned',
            previousStatus: rec.status,
            newStatus: rec.status,
            changeSummary: `مسئول اجرا به ${user.name} تغییر یافت (${sanitizeChatOpsText(reason) || 'بدون توضیح'}).`,
            occurredAt: ts,
          },
          ...prev.opsAuditEvents,
        ],
      }));
      pushToast({ title: 'پرونده ارجاع داده شد', description: user.name, tone: 'success' });
    },
    [authorizedOpsRecords, activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const addOperationalAction = useCallback(
    (input: {
      recordId: string;
      actionType: OperationalActionType;
      title: string;
      description: string;
      responsibleUserId: string | null;
      dueAt: string | null;
    }) => {
      const clean = sanitizeChatOpsText(input.title);
      if (!clean) return;
      const resp = input.responsibleUserId
        ? CO_DEMO_VIEWERS.find((v) => v.userId === input.responsibleUserId) ?? null
        : null;
      const ts = nowIso();
      const action: OperationalAction = {
        id: makeId('oact'),
        workspaceId: activeWorkspaceId,
        recordId: input.recordId,
        actionType: input.actionType,
        title: clean,
        description: sanitizeChatOpsText(input.description),
        responsibleUserId: resp?.userId ?? null,
        responsibleUserName: resp?.name ?? null,
        dueAt: input.dueAt || null,
        status: 'open',
        linkedTaskId: null,
        completedAt: null,
        createdAt: ts,
      };
      updateRepo((prev) => ({
        ...prev,
        opsActions: [...prev.opsActions, action],
      }));
      pushToast({ title: 'اقدام عملیاتی افزوده شد', description: clean, tone: 'success' });
    },
    [activeWorkspaceId, nowIso, updateRepo, pushToast]
  );

  const updateOperationalActionStatus = useCallback(
    (actionId: string, status: OperationalActionStatus) => {
      const target = wsOpsActions.find((a) => a.id === actionId);
      if (!target) return;
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        opsActions: prev.opsActions.map((a) =>
          a.id === actionId
            ? { ...a, status, completedAt: status === 'completed' ? ts : null }
            : a
        ),
        opsAuditEvents:
          status === 'completed'
            ? [
                {
                  id: makeId('oaud'),
                  workspaceId: activeWorkspaceId,
                  recordId: target.recordId,
                  actorUserId,
                  actorName,
                  eventType: 'action_completed',
                  previousStatus: null,
                  newStatus: null,
                  changeSummary: `اقدام عملیاتی «${target.title}» تکمیل شد.`,
                  occurredAt: ts,
                },
                ...prev.opsAuditEvents,
              ]
            : prev.opsAuditEvents,
      }));
    },
    [wsOpsActions, activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo]
  );

  const convertActionToTaskIdempotent = useCallback(
    (actionId: string): { ok: boolean; taskId?: string; deduplicated?: boolean } => {
      const action = wsOpsActions.find((a) => a.id === actionId);
      if (!action) return { ok: false };
      if (action.linkedTaskId) {
        pushToast({
          title: 'وظیفه متصل قبلاً ساخته شده است',
          description: `شناسه وظیفه: ${action.linkedTaskId}`,
          tone: 'info',
        });
        return { ok: true, taskId: action.linkedTaskId, deduplicated: true };
      }
      const rec = authorizedOpsRecords.find((r) => r.id === action.recordId);
      const taskId = makeId('pmt');
      const taskCode = `OPS-${String((repo.pmTasks?.length ?? 0) + 1).padStart(3, '0')}`;
      const ts = nowIso();
      const newTask: PmTask = {
        id: taskId,
        workspaceId: activeWorkspaceId,
        projectId: null,
        phaseId: null,
        workPackageId: null,
        parentTaskId: null,
        code: taskCode,
        title: `[${rec?.recordNumber || 'OPS'}] ${action.title}`,
        description: action.description || `ایجادشده از اقدام عملیاتی پرونده ${rec?.recordNumber || ''}`,
        taskType: 'task',
        status: action.status === 'completed' ? 'done' : action.status === 'in_progress' ? 'in_progress' : 'todo',
        priority: rec?.priority === 'critical' ? 'urgent' : rec?.priority === 'high' ? 'high' : 'medium',
        assigneeEmployeeId: null,
        assigneeName: action.responsibleUserName || actorName,
        reporterName: actorName,
        startDate: referenceDate,
        dueDate: action.dueAt || referenceDate,
        completedAt: action.completedAt,
        estimatedHours: 3,
        loggedHours: 0,
        weight: 1,
        checklist: [],
        recurrence: 'none',
        nextRecurrenceDate: null,
        constraintType: 'asap',
        constraintDate: null,
        tags: ['سوابق-عملیاتی'],
        customFieldValues: { sourceOperationalActionId: action.id, sourceOperationalRecordId: action.recordId },
        history: [
          {
            id: makeId('pmth'),
            timestamp: ts,
            actorName,
            action: `تبدیل از اقدام عملیاتی پرونده ${rec?.recordNumber || ''}`,
          },
        ],
        createdAt: ts,
        updatedAt: ts,
      };
      updateRepo((prev) => ({
        ...prev,
        pmTasks: [newTask, ...prev.pmTasks],
        opsActions: prev.opsActions.map((a) => (a.id === action.id ? { ...a, linkedTaskId: taskId } : a)),
      }));
      pushToast({ title: 'اقدام به وظیفه تبدیل شد', description: `کد وظیفه: ${taskCode}`, tone: 'success' });
      return { ok: true, taskId, deduplicated: false };
    },
    [wsOpsActions, authorizedOpsRecords, repo.pmTasks, activeWorkspaceId, actorName, referenceDate, nowIso, updateRepo, pushToast]
  );

  const addRecordComment = useCallback(
    (recordId: string, content: string, visibility: 'record_team' | 'internal_restricted' = 'record_team') => {
      const clean = sanitizeChatOpsText(content);
      if (!clean) return;
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        opsComments: [
          ...prev.opsComments,
          {
            id: makeId('ocmt'),
            workspaceId: activeWorkspaceId,
            recordId,
            authorUserId: actorUserId,
            authorName: actorName,
            content: clean,
            visibility,
            parentCommentId: null,
            createdAt: ts,
            updatedAt: ts,
          },
        ],
      }));
      pushToast({ title: 'یادداشت پرونده ثبت شد', tone: 'success' });
    },
    [activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const addRecordLink = useCallback(
    (input: {
      sourceRecordId: string;
      targetEntityType: OperationalRecordLink['targetEntityType'];
      targetEntityId: string;
      targetLabel: string;
      relationshipType: OperationalLinkRelationshipType;
    }): { ok: boolean; error?: string } => {
      if (input.targetEntityType === 'operational_record') {
        const createsCycle = wouldCreateOperationalLinkCycle({
          links: wsOpsLinks,
          workspaceId: activeWorkspaceId,
          sourceRecordId: input.sourceRecordId,
          targetRecordId: input.targetEntityId,
          relationshipType: input.relationshipType,
        });
        if (createsCycle) {
          const err = 'ایجاد پیوند چرخه‌ای (Cycle) بین سوابق عملیاتی مجاز نیست.';
          pushToast({ title: 'خطای پیوند چرخه‌ای', description: err, tone: 'danger' });
          return { ok: false, error: err };
        }
      }
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        opsLinks: [
          ...prev.opsLinks,
          {
            id: makeId('olnk'),
            workspaceId: activeWorkspaceId,
            ...input,
            createdAt: ts,
          },
        ],
      }));
      pushToast({ title: 'پیوند پرونده ثبت شد', tone: 'success' });
      return { ok: true };
    },
    [wsOpsLinks, activeWorkspaceId, nowIso, updateRepo, pushToast]
  );

  const addRecordEvidence = useCallback(
    (input: {
      recordId: string;
      evidenceType: OperationalRecordEvidence['evidenceType'];
      sourceModule: OperationalRecordEvidence['sourceModule'];
      sourceEntityType: string;
      sourceEntityId: string;
      sourceLabel: string;
    }) => {
      const ts = nowIso();
      updateRepo((prev) => ({
        ...prev,
        opsEvidences: [
          ...prev.opsEvidences,
          {
            id: makeId('oevd'),
            workspaceId: activeWorkspaceId,
            ...input,
            status: 'attached',
            addedByUserId: actorUserId,
            addedByName: actorName,
            createdAt: ts,
          },
        ],
        opsAuditEvents: [
          {
            id: makeId('oaud'),
            workspaceId: activeWorkspaceId,
            recordId: input.recordId,
            actorUserId,
            actorName,
            eventType: 'evidence_added',
            previousStatus: null,
            newStatus: null,
            changeSummary: `مدرک «${input.sourceLabel}» به پرونده متصل شد.`,
            occurredAt: ts,
          },
          ...prev.opsAuditEvents,
        ],
      }));
      pushToast({ title: 'شاهد / مدرک به پرونده متصل شد', tone: 'success' });
    },
    [activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const createOrOpenLinkedChatForRecord = useCallback(
    (recordId: string): string | null => {
      const rec = authorizedOpsRecords.find((r) => r.id === recordId);
      if (!rec) return null;
      if (rec.linkedChatConversationId) return rec.linkedChatConversationId;

      const convId = makeId('crec');
      const ts = nowIso();
      const memberIds = Array.from(
        new Set([actorUserId, rec.ownerUserId, rec.assigneeUserId].filter((x): x is string => Boolean(x)))
      );
      const members: ChatConversationMember[] = [];
      for (const uid of memberIds) {
        const u = CO_DEMO_VIEWERS.find((v) => v.userId === uid);
        if (!u) continue;
        members.push({
          id: makeId('cmem'),
          workspaceId: activeWorkspaceId,
          conversationId: convId,
          userId: u.userId,
          userName: u.name,
          membershipRole: uid === actorUserId ? 'owner' : 'member',
          membershipStatus: 'active',
          joinedAt: ts,
          leftAt: null,
          lastReadSequence: 1,
          notificationPreferences: { muted: false, mentionsOnly: false, pinnedAlerts: true },
        });
      }

      const sysMsgId = makeId('cmsg');
      updateRepo((prev) => ({
        ...prev,
        chatConversations: [
          ...prev.chatConversations,
          {
            id: convId,
            workspaceId: activeWorkspaceId,
            conversationType: 'source_linked',
            name: `اتاق پیگیری پرونده ${rec.recordNumber}`,
            description: `گفتگوی متصل به پرونده «${rec.title}» (مالکیت چرخه عمر در ماژول سوابق عملیاتی باقی می‌ماند)`,
            ownerUserId: actorUserId,
            sourceModule: 'operational_records',
            sourceEntityType: 'operational_record',
            sourceEntityId: rec.id,
            sourceEntityLabel: `${rec.recordNumber} — ${rec.title}`,
            status: 'active',
            createdAt: ts,
            updatedAt: ts,
            archivedAt: null,
          },
        ],
        chatMembers: [...prev.chatMembers, ...members],
        chatMessages: [
          ...prev.chatMessages,
          {
            id: sysMsgId,
            workspaceId: activeWorkspaceId,
            conversationId: convId,
            senderUserId: actorUserId,
            senderName: actorName,
            sequenceNumber: 1,
            messageType: 'entity_ref',
            content: `اتاق گفتگوی مرتبط با پرونده ${rec.recordNumber} («${rec.title}») ایجاد شد. پیام‌ها در Chat مدیریت می‌شوند و وضعیت پرونده صرفاً در Operational Records تغییر می‌کند.`,
            parentMessageId: null,
            status: 'active',
            createdAt: ts,
            editedAt: null,
            deletedAt: null,
            moderatedReason: null,
            idempotencyKey: `rec-init-${rec.id}`,
            convertedTaskId: null,
          },
        ],
        opsRecords: prev.opsRecords.map((r) =>
          r.id === rec.id ? { ...r, linkedChatConversationId: convId, updatedAt: ts } : r
        ),
      }));
      pushToast({ title: 'اتاق گفتگوی پرونده ایجاد شد', description: rec.recordNumber, tone: 'success' });
      return convId;
    },
    [authorizedOpsRecords, activeWorkspaceId, actorUserId, actorName, nowIso, updateRepo, pushToast]
  );

  const createFormIntakeMapping = useCallback(
    (input: {
      name: string;
      formId: string;
      registryId: string;
      recordTypeId: string;
      titleFieldId: string;
      descriptionFieldId: string | null;
      fieldMappings: Array<{ formFieldId: string; operationalFieldKey: string }>;
    }) => {
      const form = wsForms.find((f) => f.id === input.formId);
      if (!form) return { ok: false, error: 'فرم انتخاب‌شده یافت نشد.' };
      const ts = nowIso();
      const mapping: OperationalFormIntakeMapping = {
        id: makeId('omap'),
        workspaceId: activeWorkspaceId,
        name: sanitizeChatOpsText(input.name) || `ورودی از ${form.title}`,
        formId: form.id,
        formVersionId: form.currentVersionId,
        registryId: input.registryId,
        recordTypeId: input.recordTypeId,
        titleFieldId: input.titleFieldId,
        descriptionFieldId: input.descriptionFieldId,
        fieldMappings: input.fieldMappings,
        duplicatePolicy: 'idempotent_by_submission',
        initialStatus: 'submitted',
        enabled: true,
        createdAt: ts,
      };
      updateRepo((prev) => ({
        ...prev,
        opsFormIntakeMappings: [...prev.opsFormIntakeMappings, mapping],
      }));
      pushToast({ title: 'نگاشت ورودی فرم ایجاد شد', description: mapping.name, tone: 'success' });
      return { ok: true, id: mapping.id };
    },
    [wsForms, activeWorkspaceId, nowIso, updateRepo, pushToast]
  );

  const runFormIntakeConversionIdempotent = useCallback(
    (mappingId: string, submissionId: string) => {
      const mapping = wsFormIntakeMappings.find((m) => m.id === mappingId);
      const sub = wsFormSubmissions.find((s) => s.id === submissionId);
      if (!mapping || !sub) return { ok: false, error: 'نگاشت یا پاسخ فرم یافت نشد.' };
      const reg = wsRegistries.find((r) => r.id === mapping.registryId);
      const rt = wsRecordTypes.find((t) => t.id === mapping.recordTypeId);
      const pubSchema = rt ? wsSchemaVersions.find((s) => s.id === rt.currentPublishedSchemaVersionId) : null;
      const rule = reg ? wsNumberingRules.find((n) => n.id === reg.numberingRuleId) : null;
      if (!reg || !rt || !pubSchema || !rule) {
        return { ok: false, error: 'پیکربندی دفتر ثبت یا اسکیمای منتشرشده ناقص است.' };
      }

      const ts = nowIso();
      const res = buildOperationalRecordFromFormSubmission({
        submission: sub,
        mapping,
        existingRecords: allWsOpsRecords,
        recordType: rt,
        publishedSchema: pubSchema,
        numberingRule: rule,
        actorUserId,
        actorName,
        referenceDate,
        nowIso: ts,
        newRecordId: makeId('orec'),
      });
      if (!res.ok || !res.record) {
        pushToast({ title: 'تبدیل ناموفق', description: res.error, tone: 'danger' });
        return { ok: false, error: res.error };
      }
      if (res.deduplicated) {
        pushToast({
          title: 'پرونده قبلاً تبدیل شده است (Idempotent)',
          description: `شماره پرونده موجود: ${res.record.recordNumber}`,
          tone: 'info',
        });
        return { ok: true, deduplicated: true, recordId: res.record.id };
      }

      const newRec = res.record;
      updateRepo((prev) => ({
        ...prev,
        opsNumberingRules: prev.opsNumberingRules.map((n) =>
          n.id === rule.id && res.updatedNumberingRule ? res.updatedNumberingRule : n
        ),
        opsRecords: [newRec, ...prev.opsRecords],
        opsAuditEvents: [
          {
            id: makeId('oaud'),
            workspaceId: activeWorkspaceId,
            recordId: newRec.id,
            actorUserId,
            actorName,
            eventType: 'form_intake',
            previousStatus: null,
            newStatus: newRec.status,
            changeSummary: `پرونده ${newRec.recordNumber} از پاسخ فرم ${sub.id} به‌صورت یکتا ایجاد شد.`,
            occurredAt: ts,
          },
          ...prev.opsAuditEvents,
        ],
      }));
      pushToast({ title: 'پاسخ فرم به پرونده عملیاتی تبدیل شد', description: newRec.recordNumber, tone: 'success' });
      return { ok: true, deduplicated: false, recordId: newRec.id };
    },
    [
      wsFormIntakeMappings,
      wsFormSubmissions,
      wsRegistries,
      wsRecordTypes,
      wsSchemaVersions,
      wsNumberingRules,
      allWsOpsRecords,
      actorUserId,
      actorName,
      activeWorkspaceId,
      referenceDate,
      nowIso,
      updateRepo,
      pushToast,
    ]
  );

  const runOverdueEscalationCheck = useCallback(() => {
    const evals = evaluateOverdueRecordsAndEscalations({
      records: authorizedOpsRecords,
      schemas: wsSchemaVersions,
      referenceDate,
    });
    if (evals.length === 0) {
      pushToast({
        title: 'پرونده معوقی یافت نشد',
        description: `ارزیابی نسبت به تاریخ مرجع ${referenceDate} انجام شد.`,
        tone: 'info',
      });
      return { escalatedCount: 0 };
    }

    const ts = nowIso();
    let newlyEscalated = 0;

    updateRepo((prev) => {
      const nextRecords = [...prev.opsRecords];
      const nextActions = [...prev.opsActions];
      const nextAudits = [...prev.opsAuditEvents];
      const nextNotifications = [...prev.activityRecords];

      for (const ev of evals) {
        if (ev.triggeredRules.length === 0) continue;
        const idx = nextRecords.findIndex((r) => r.id === ev.recordId);
        if (idx === -1) continue;
        const rec = nextRecords[idx];
        // Never auto-approve or auto-close! Only flag escalated + add follow-up action + notify.
        if (rec.escalationState !== 'escalated') {
          newlyEscalated += 1;
          nextRecords[idx] = {
            ...rec,
            escalationState: 'escalated',
            lastEscalatedAt: ts,
            updatedAt: ts,
          };
          const primaryRule = ev.triggeredRules[0];
          if (primaryRule.actionType === 'create_followup_action') {
            nextActions.push({
              id: makeId('oact'),
              workspaceId: activeWorkspaceId,
              recordId: rec.id,
              actionType: 'escalation',
              title: `[تصاعد تأخیر ${ev.overdueDays} روزه] پیگیری فوری ${rec.recordNumber}`,
              description: `ایجادشده بر اساس قاعده «${primaryRule.ruleName}» نسبت به تاریخ مرجع ${referenceDate}.`,
              responsibleUserId: primaryRule.escalateToUserId,
              responsibleUserName: primaryRule.escalateToUserName,
              dueAt: referenceDate,
              status: 'open',
              linkedTaskId: null,
              completedAt: null,
              createdAt: ts,
            });
          }
          nextAudits.unshift({
            id: makeId('oaud'),
            workspaceId: activeWorkspaceId,
            recordId: rec.id,
            actorUserId,
            actorName,
            eventType: 'escalated',
            previousStatus: rec.status,
            newStatus: rec.status,
            changeSummary: `تأخیر ${ev.overdueDays} روزه شناسایی و قاعده «${primaryRule.ruleName}» اعمال شد (بدون تغییر خودکار وضعیت نهایی).`,
            occurredAt: ts,
          });
          nextNotifications.unshift({
            id: makeId('act'),
            workspaceId: activeWorkspaceId,
            module: 'operational_records',
            entityId: rec.id,
            title: `تصاعد تأخیر پرونده ${rec.recordNumber}`,
            detail: `پرونده «${rec.title}» با ${ev.overdueDays} روز تأخیر نسبت به ${referenceDate} علامت‌گذاری شد.`,
            actorName,
            severity: 'warning',
            createdAt: referenceDate,
          });
        }
      }

      return {
        ...prev,
        opsRecords: nextRecords,
        opsActions: nextActions,
        opsAuditEvents: nextAudits,
        activityRecords: nextNotifications,
      };
    });

    pushToast({
      title: 'ارزیابی تأخیر و تصاعد انجام شد',
      description: `${evals.length} پرونده معوق بررسی و ${newlyEscalated} پرونده جدید تصاعد شد.`,
      tone: newlyEscalated > 0 ? 'warning' : 'info',
    });
    return { escalatedCount: newlyEscalated };
  }, [authorizedOpsRecords, wsSchemaVersions, referenceDate, nowIso, activeWorkspaceId, actorUserId, actorName, updateRepo, pushToast]);

  const exportOperationalRecordsJson = useCallback(() => {
    const payload = {
      schemaVersion: 14,
      exportedAt: nowIso(),
      workspaceId: activeWorkspaceId,
      registries: wsRegistries,
      recordTypes: wsRecordTypes,
      schemaVersions: wsSchemaVersions,
      records: authorizedOpsRecords,
      actions: wsOpsActions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tadbir-operational-records-${activeWorkspaceId}-${referenceDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'خروجی JSON سوابق عملیاتی دانلود شد', tone: 'success' });
  }, [nowIso, activeWorkspaceId, wsRegistries, wsRecordTypes, wsSchemaVersions, authorizedOpsRecords, wsOpsActions, referenceDate, pushToast]);

  const importOperationalRecordsJson = useCallback(
    (rawJson: string): { ok: boolean; importedCount: number; errors: string[] } => {
      try {
        const parsed = JSON.parse(rawJson) as { records?: Partial<OperationalRecord>[] };
        if (!parsed || !Array.isArray(parsed.records)) {
          return { ok: false, importedCount: 0, errors: ['ساختار JSON معتبر نیست (آرایه records یافت نشد).'] };
        }
        const existingNumbers = new Set(allWsOpsRecords.map((r) => r.recordNumber));
        const errors: string[] = [];
        const validNew: OperationalRecord[] = [];
        const ts = nowIso();

        for (let i = 0; i < parsed.records.length; i++) {
          const item = parsed.records[i];
          if (!item.title || !item.registryId || !item.recordTypeId) {
            errors.push(`ردیف ${i + 1}: عنوان، دفتر ثبت یا نوع پرونده نامعتبر است.`);
            continue;
          }
          const rt = wsRecordTypes.find((t) => t.id === item.recordTypeId);
          const schema = rt
            ? wsSchemaVersions.find((s) => s.id === (item.schemaVersionId || rt.currentPublishedSchemaVersionId))
            : null;
          if (!rt || !schema) {
            errors.push(`ردیف ${i + 1}: اسکیمای معتبر در فضای کاری فعلی یافت نشد.`);
            continue;
          }
          const recNum = item.recordNumber && !existingNumbers.has(item.recordNumber)
            ? item.recordNumber
            : `IMP-${referenceDate.slice(0, 4)}-${String(allWsOpsRecords.length + validNew.length + 1).padStart(4, '0')}`;
          existingNumbers.add(recNum);

          const check = validateOperationalFieldValues({
            schema,
            fieldValues: (item.fieldValues as Record<string, unknown>) ?? {},
            enforceRequired: false,
          });
          if (!check.ok) {
            errors.push(`ردیف ${i + 1}: ${check.errors[0]}`);
            continue;
          }

          validNew.push({
            id: makeId('orec'),
            workspaceId: activeWorkspaceId,
            registryId: item.registryId,
            recordTypeId: rt.id,
            schemaVersionId: schema.id,
            recordNumber: recNum,
            title: sanitizeChatOpsText(item.title),
            description: sanitizeChatOpsText(item.description || ''),
            priority: item.priority || 'medium',
            status: 'submitted',
            lifecycleStage: 'intake',
            classification: item.classification || 'standard',
            ownerUserId: actorUserId,
            ownerName: actorName,
            assigneeUserId: null,
            assigneeName: null,
            reviewerUserId: 'usr-1001',
            reviewerName: 'سارا رضایی',
            departmentId: null,
            projectId: null,
            openedAt: referenceDate,
            dueAt: item.dueAt || null,
            completedAt: null,
            closedAt: null,
            fieldValues: (item.fieldValues as Record<string, unknown>) ?? {},
            sourceFormSubmissionId: null,
            linkedChatConversationId: null,
            workflowInstanceId: null,
            workflowApprovedForStatus: null,
            escalationState: 'none',
            lastEscalatedAt: null,
            reopenCount: 0,
            createdByUserId: actorUserId,
            createdByName: actorName,
            createdAt: ts,
            updatedAt: ts,
            archivedAt: null,
          });
        }

        if (validNew.length > 0) {
          updateRepo((prev) => ({
            ...prev,
            opsRecords: [...validNew, ...prev.opsRecords],
          }));
          pushToast({ title: `${validNew.length} پرونده با موفقیت وارد شد`, tone: 'success' });
        }
        return { ok: validNew.length > 0, importedCount: validNew.length, errors };
      } catch {
        return { ok: false, importedCount: 0, errors: ['متن JSON قابل تجزیه نیست.'] };
      }
    },
    [allWsOpsRecords, wsRecordTypes, wsSchemaVersions, activeWorkspaceId, actorUserId, actorName, referenceDate, nowIso, updateRepo, pushToast]
  );

  return {
    activeWorkspaceId,
    actorUserId,
    actorName,
    actorIsManager,
    currentViewer,
    setDemoViewerUserId,
    settings,
    referenceDate,
    updateSettings,

    // Chat selectors
    authorizedConversations,
    wsChatMembers,
    wsChannelCategories,
    wsRetentionPolicies,
    wsChannelConfigs,
    authorizedMessages,
    wsMessageRevisions,
    wsMessageReactions,
    wsMentions,
    wsPinnedMessages,
    viewerSavedMessages,
    wsAssetLinks,
    wsEntityLinks,
    wsModerationReports,
    wsChatAuditEvents,
    chatUnreadByConvId,
    chatReport,

    // Chat mutations
    startOrOpenDirectConversation,
    createGroupOrChannel,
    addConversationMember,
    removeConversationMember,
    updateConversationStatus,
    updateChannelPolicy,
    sendMessage,
    editMessage,
    deleteMessageTombstone,
    toggleReaction,
    markConversationRead,
    togglePinMessage,
    toggleSaveMessage,
    convertMessageToTaskIdempotent,
    reportMessageForModeration,
    resolveModerationReport,
    searchAuthorizedMessages,
    exportAuthorizedChatJson,
    canPostInConversation: (conversationId: string) => {
      const conv = authorizedConversations.find((c) => c.id === conversationId);
      if (!conv) return { allowed: false, reasonFa: 'دسترسی مجاز نیست.' };
      return canPostInConversation({
        conversation: conv,
        members: wsChatMembers,
        channelConfigs: wsChannelConfigs,
        viewerUserId: actorUserId,
        workspaceId: activeWorkspaceId,
      });
    },

    // Operational Records selectors
    wsNumberingRules,
    wsRegistries,
    wsRecordTypes,
    wsSchemaVersions,
    authorizedOpsRecords,
    wsOpsAssignments,
    wsOpsActions,
    wsOpsComments,
    wsOpsLinks,
    wsOpsEvidences,
    wsFormIntakeMappings,
    wsOpsTemplates,
    wsOpsAuditEvents,
    overdueEvaluations,
    opsReport,

    // Cross-module links
    wsDamAssets,
    wsProjects,
    wsTasks,
    wsForms,
    wsFormSubmissions,
    wsWorkflowInbox,
    migrationHistory: repo.coMigrationHistory ?? [],

    // Operational Records mutations
    createRegistryWithTypeAndSchema,
    toggleArchiveRegistry,
    createDraftSchemaVersion,
    updateDraftSchemaVersion,
    publishSchemaVersion,
    createOperationalRecord,
    updateRecordFieldValues,
    transitionOperationalRecordStatus,
    requestWorkflowApprovalForRecord,
    approveWorkflowForRecord,
    assignOrTransferRecord,
    addOperationalAction,
    updateOperationalActionStatus,
    convertActionToTaskIdempotent,
    addRecordComment,
    addRecordLink,
    addRecordEvidence,
    createOrOpenLinkedChatForRecord,
    createFormIntakeMapping,
    runFormIntakeConversionIdempotent,
    runOverdueEscalationCheck,
    exportOperationalRecordsJson,
    importOperationalRecordsJson,
  };
}
