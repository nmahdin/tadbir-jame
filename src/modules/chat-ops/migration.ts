/* ==================== TADBIR Comprehensive — Chat & Operational Records 2.0 Migration (v13 -> v14) ==================== */
/* Strictly non-destructive, idempotent upgrade preserving all v1..v13 data without fabricating history */

import type { EngagementRepositoryState } from '../engagement/types';
import { CHAT_OPS_CURRENT_SCHEMA_VERSION, createInitialChatOpsSeedSlice } from './seedData';
import type { ChatOpsMigrationRecord } from './types';

export function migrateRepoToChatOpsV14(rawRepo: EngagementRepositoryState): EngagementRepositoryState {
  const defaults = createInitialChatOpsSeedSlice();
  const prevVersion = typeof rawRepo.schemaVersion === 'number' ? rawRepo.schemaVersion : 13;

  const hasExistingChatOps =
    Array.isArray(rawRepo.chatConversations) &&
    Array.isArray(rawRepo.opsRegistries) &&
    Array.isArray(rawRepo.opsRecords) &&
    prevVersion >= CHAT_OPS_CURRENT_SCHEMA_VERSION;

  const chatConversations = Array.isArray(rawRepo.chatConversations)
    ? rawRepo.chatConversations
    : defaults.chatConversations;
  const chatMembers = Array.isArray(rawRepo.chatMembers) ? rawRepo.chatMembers : defaults.chatMembers;
  const chatChannelCategories = Array.isArray(rawRepo.chatChannelCategories)
    ? rawRepo.chatChannelCategories
    : defaults.chatChannelCategories;
  const chatRetentionPolicies = Array.isArray(rawRepo.chatRetentionPolicies)
    ? rawRepo.chatRetentionPolicies
    : defaults.chatRetentionPolicies;
  const chatChannelConfigs = Array.isArray(rawRepo.chatChannelConfigs)
    ? rawRepo.chatChannelConfigs
    : defaults.chatChannelConfigs;
  const chatMessages = Array.isArray(rawRepo.chatMessages) ? rawRepo.chatMessages : defaults.chatMessages;
  const chatMessageRevisions = Array.isArray(rawRepo.chatMessageRevisions)
    ? rawRepo.chatMessageRevisions
    : defaults.chatMessageRevisions;
  const chatMessageReactions = Array.isArray(rawRepo.chatMessageReactions)
    ? rawRepo.chatMessageReactions
    : defaults.chatMessageReactions;
  const chatMentions = Array.isArray(rawRepo.chatMentions) ? rawRepo.chatMentions : defaults.chatMentions;
  const chatPinnedMessages = Array.isArray(rawRepo.chatPinnedMessages)
    ? rawRepo.chatPinnedMessages
    : defaults.chatPinnedMessages;
  const chatSavedMessages = Array.isArray(rawRepo.chatSavedMessages)
    ? rawRepo.chatSavedMessages
    : defaults.chatSavedMessages;
  const chatMessageAssetLinks = Array.isArray(rawRepo.chatMessageAssetLinks)
    ? rawRepo.chatMessageAssetLinks
    : defaults.chatMessageAssetLinks;
  const chatMessageEntityLinks = Array.isArray(rawRepo.chatMessageEntityLinks)
    ? rawRepo.chatMessageEntityLinks
    : defaults.chatMessageEntityLinks;
  const chatModerationReports = Array.isArray(rawRepo.chatModerationReports)
    ? rawRepo.chatModerationReports
    : defaults.chatModerationReports;
  const chatAuditEvents = Array.isArray(rawRepo.chatAuditEvents)
    ? rawRepo.chatAuditEvents
    : defaults.chatAuditEvents;

  const opsNumberingRules = Array.isArray(rawRepo.opsNumberingRules)
    ? rawRepo.opsNumberingRules
    : defaults.opsNumberingRules;
  const opsRegistries = Array.isArray(rawRepo.opsRegistries) ? rawRepo.opsRegistries : defaults.opsRegistries;
  const opsRecordTypes = Array.isArray(rawRepo.opsRecordTypes)
    ? rawRepo.opsRecordTypes
    : defaults.opsRecordTypes;
  const opsSchemaVersions = Array.isArray(rawRepo.opsSchemaVersions)
    ? rawRepo.opsSchemaVersions
    : defaults.opsSchemaVersions;
  const opsRecords = Array.isArray(rawRepo.opsRecords) ? rawRepo.opsRecords : defaults.opsRecords;
  const opsAssignments = Array.isArray(rawRepo.opsAssignments)
    ? rawRepo.opsAssignments
    : defaults.opsAssignments;
  const opsActions = Array.isArray(rawRepo.opsActions) ? rawRepo.opsActions : defaults.opsActions;
  const opsComments = Array.isArray(rawRepo.opsComments) ? rawRepo.opsComments : defaults.opsComments;
  const opsLinks = Array.isArray(rawRepo.opsLinks) ? rawRepo.opsLinks : defaults.opsLinks;
  const opsEvidences = Array.isArray(rawRepo.opsEvidences) ? rawRepo.opsEvidences : defaults.opsEvidences;
  const opsFormIntakeMappings = Array.isArray(rawRepo.opsFormIntakeMappings)
    ? rawRepo.opsFormIntakeMappings
    : defaults.opsFormIntakeMappings;
  const opsTemplates = Array.isArray(rawRepo.opsTemplates) ? rawRepo.opsTemplates : defaults.opsTemplates;
  const opsAuditEvents = Array.isArray(rawRepo.opsAuditEvents)
    ? rawRepo.opsAuditEvents
    : defaults.opsAuditEvents;

  const coSettingsByWorkspace =
    rawRepo.coSettingsByWorkspace && typeof rawRepo.coSettingsByWorkspace === 'object'
      ? { ...defaults.coSettingsByWorkspace, ...rawRepo.coSettingsByWorkspace }
      : defaults.coSettingsByWorkspace;

  const existingHistory = Array.isArray(rawRepo.coMigrationHistory) ? rawRepo.coMigrationHistory : [];
  const alreadyMigrated = existingHistory.some((m) => m.toVersion === CHAT_OPS_CURRENT_SCHEMA_VERSION);

  const preservedRecordsCount =
    (rawRepo.forms?.length ?? 0) +
    (rawRepo.pmProjects?.length ?? 0) +
    (rawRepo.pmTasks?.length ?? 0) +
    (rawRepo.crmContacts?.length ?? 0) +
    (rawRepo.hrmEmployees?.length ?? 0) +
    (rawRepo.koNotes?.length ?? 0) +
    (rawRepo.koAssets?.length ?? 0) +
    (rawRepo.koContentItems?.length ?? 0);

  const nextHistory: ChatOpsMigrationRecord[] =
    hasExistingChatOps || alreadyMigrated
      ? existingHistory
      : [
          ...existingHistory,
          {
            fromVersion: prevVersion,
            toVersion: CHAT_OPS_CURRENT_SCHEMA_VERSION,
            migratedAt: new Date().toISOString(),
            preservedRecordsCount,
            notes: [
              'ارتقای غیرمخرب مخزن محلی به نسخه ۱۴ (Chat 2.0 + Operational Records 2.0).',
              'همه داده‌های قبلی ماژول‌های CRM، HRM، پروژه‌ها، تقویم، جلسات، اهداف، عادت‌ها، یادداشت‌ها، DAM و محتوا بدون تغییر حفظ شدند.',
              'پیام‌های رسمی سیستمی (/messages) و مرکز عملیات فروشگاه (/operations/*) مستقل و محفوظ باقی ماندند.',
            ],
          },
        ];

  return {
    ...rawRepo,
    schemaVersion: CHAT_OPS_CURRENT_SCHEMA_VERSION,
    chatConversations,
    chatMembers,
    chatChannelCategories,
    chatRetentionPolicies,
    chatChannelConfigs,
    chatMessages,
    chatMessageRevisions,
    chatMessageReactions,
    chatMentions,
    chatPinnedMessages,
    chatSavedMessages,
    chatMessageAssetLinks,
    chatMessageEntityLinks,
    chatModerationReports,
    chatAuditEvents,
    opsNumberingRules,
    opsRegistries,
    opsRecordTypes,
    opsSchemaVersions,
    opsRecords,
    opsAssignments,
    opsActions,
    opsComments,
    opsLinks,
    opsEvidences,
    opsFormIntakeMappings,
    opsTemplates,
    opsAuditEvents,
    coSettingsByWorkspace,
    coMigrationHistory: nextHistory,
  };
}
