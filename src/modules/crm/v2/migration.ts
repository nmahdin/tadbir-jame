import type { EngagementRepositoryState } from '../../engagement/types';
import { normalizeEmail, normalizePhone } from '../rules';
import {
  createDefaultCrmPermissionRoles,
  createDefaultQualificationCriteria,
  createInitialCrmV2Slice,
} from './seedData';
import type {
  CRMCompanyProfileExtension,
  CRMContactMethodV2,
  CRMContactProfileExtension,
  CRMLeadExtension,
  CRMMigrationIssue,
  CRMMigrationReport,
  CRMOpportunityExtension,
  CrmV2Slice,
} from './types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Non-destructive, idempotent schema migration from schemaVersion 1..8 -> 9 (CRM 2.0).
 * Preserves 100% of existing CRM & non-CRM records and stable IDs, backfills missing
 * CRM 2.0 extension entities, records any referential anomalies without deleting legacy records.
 */
export function migrateRepoToCrmV9(
  input: EngagementRepositoryState
): EngagementRepositoryState {
  const fromVersion = typeof input.schemaVersion === 'number' ? input.schemaVersion : 1;
  const defaults = createInitialCrmV2Slice();
  const now = todayIso();
  const issues: CRMMigrationIssue[] = [];

  const existingContacts = Array.isArray(input.crmContacts) ? input.crmContacts : [];
  const existingCompanies = Array.isArray(input.crmCompanies) ? input.crmCompanies : [];
  const existingLeads = Array.isArray(input.crmLeads) ? input.crmLeads : [];
  const existingPipelines = Array.isArray(input.crmPipelines) ? input.crmPipelines : [];
  const existingOpps = Array.isArray(input.crmOpportunities) ? input.crmOpportunities : [];
  const existingActivities = Array.isArray(input.crmActivities) ? input.crmActivities : [];
  const existingSegments = Array.isArray(input.crmSegments) ? input.crmSegments : [];
  const existingFormMappings = Array.isArray(input.crmFormMappings) ? input.crmFormMappings : [];

  // Preserve existing v2 arrays if already migrated, otherwise seed cleanly
  const contactProfiles: CRMContactProfileExtension[] = Array.isArray(input.crmContactProfiles)
    ? [...input.crmContactProfiles]
    : [...defaults.crmContactProfiles];
  const contactMethodsV2: CRMContactMethodV2[] = Array.isArray(input.crmContactMethodsV2)
    ? [...input.crmContactMethodsV2]
    : [...defaults.crmContactMethodsV2];
  const companyProfiles: CRMCompanyProfileExtension[] = Array.isArray(input.crmCompanyProfiles)
    ? [...input.crmCompanyProfiles]
    : [...defaults.crmCompanyProfiles];
  const leadExtensions: CRMLeadExtension[] = Array.isArray(input.crmLeadExtensions)
    ? [...input.crmLeadExtensions]
    : [...defaults.crmLeadExtensions];
  const oppExtensions: CRMOpportunityExtension[] = Array.isArray(input.crmOpportunityExtensions)
    ? [...input.crmOpportunityExtensions]
    : [...defaults.crmOpportunityExtensions];

  let backfilledContactProfiles = 0;
  let backfilledMethods = 0;
  let backfilledCompanyProfiles = 0;
  let backfilledLeadExts = 0;
  let backfilledOppExts = 0;

  // 1. Backfill Contact Profiles & Normalized Contact Methods without losing any existing contact
  const existingProfileSet = new Set(contactProfiles.map((p) => p.contactId));
  const existingMethodKeys = new Set(
    contactMethodsV2.map((m) => `${m.ownerEntityType}:${m.ownerEntityId}:${m.methodType}:${m.normalizedValue}`)
  );

  existingContacts.forEach((ct, idx) => {
    if (!ct.workspaceId) {
      issues.push({
        id: `mig-ct-ws-${ct.id}`,
        entityType: 'contact',
        recordId: ct.id,
        severity: 'warning',
        message: `مخاطب ${ct.displayName} فاقد شناسه فضای کاری بود و رکورد اصلی حفظ شد.`,
      });
    }

    if (!existingProfileSet.has(ct.id)) {
      contactProfiles.push({
        contactId: ct.id,
        workspaceId: ct.workspaceId,
        contactCode: `CT-${String(idx + 1).padStart(4, '0')}`,
        lifecycleStatus: ct.contactTypes.includes('customer')
          ? 'customer'
          : ct.status === 'archived' || ct.status === 'merged'
            ? 'inactive'
            : 'lead',
        categoryIds: [],
        groupIds: [],
        preferredLanguage: 'fa',
        timezone: 'Asia/Tehran',
        contactPreferences: {
          preferredChannel: ct.phoneNumbers.length > 0 ? 'mobile' : 'email',
          doNotCall: false,
          doNotEmail: false,
          bestTimeToReach: 'ساعات اداری',
        },
        ownerLocked: false,
        lastInteractionAt: ct.updatedAt,
        nextFollowUpAt: null,
        updatedAt: ct.updatedAt || now,
      });
      existingProfileSet.add(ct.id);
      backfilledContactProfiles += 1;
    }

    for (const em of ct.emailAddresses ?? []) {
      const norm = normalizeEmail(em.value);
      const key = `contact:${ct.id}:email:${norm}`;
      if (norm && !existingMethodKeys.has(key)) {
        contactMethodsV2.push({
          id: `crm-cm2-mig-em-${ct.id}-${em.id}`,
          workspaceId: ct.workspaceId,
          ownerEntityType: 'contact',
          ownerEntityId: ct.id,
          methodType: 'email',
          value: em.value,
          normalizedValue: norm,
          label: em.label || 'ایمیل',
          isPrimary: Boolean(em.isPrimary),
          verificationStatus: 'unverified',
          allowedContactPurpose: 'general',
          createdAt: ct.createdAt || now,
        });
        existingMethodKeys.add(key);
        backfilledMethods += 1;
      }
    }

    for (const ph of ct.phoneNumbers ?? []) {
      const norm = normalizePhone(ph.value);
      const key = `contact:${ct.id}:mobile:${norm}`;
      if (norm && !existingMethodKeys.has(key)) {
        contactMethodsV2.push({
          id: `crm-cm2-mig-ph-${ct.id}-${ph.id}`,
          workspaceId: ct.workspaceId,
          ownerEntityType: 'contact',
          ownerEntityId: ct.id,
          methodType: 'mobile',
          value: ph.value,
          normalizedValue: norm,
          label: ph.label || 'موبایل',
          isPrimary: Boolean(ph.isPrimary),
          verificationStatus: 'unverified',
          allowedContactPurpose: 'general',
          createdAt: ct.createdAt || now,
        });
        existingMethodKeys.add(key);
        backfilledMethods += 1;
      }
    }
  });

  // 2. Backfill Company Profiles
  const existingCoProfileSet = new Set(companyProfiles.map((p) => p.companyId));
  existingCompanies.forEach((co, idx) => {
    if (!existingCoProfileSet.has(co.id)) {
      companyProfiles.push({
        companyId: co.id,
        workspaceId: co.workspaceId,
        accountCode: `ACC-${String(idx + 1).padStart(4, '0')}`,
        classification:
          co.sizeCategory === 'enterprise' || co.sizeCategory === 'large'
            ? 'enterprise'
            : co.companyType === 'partner'
              ? 'partner'
              : 'smb',
        customerStatus: co.companyType === 'customer' ? 'active_customer' : 'prospect',
        categoryIds: [],
        addresses: co.location
          ? [
              {
                id: `addr-mig-${co.id}`,
                label: 'نشانی اصلی',
                city: co.location,
                fullAddress: co.location,
                isPrimary: true,
              },
            ]
          : [],
        financialPartyId: null,
        ownerLocked: false,
        updatedAt: co.updatedAt || now,
      });
      existingCoProfileSet.add(co.id);
      backfilledCompanyProfiles += 1;
    }
  });

  // 3. Backfill Lead Extensions & detect orphaned contact references without deleting leads
  const existingLeadExtSet = new Set(leadExtensions.map((e) => e.leadId));
  const contactIdSet = new Set(existingContacts.map((c) => c.id));
  existingLeads.forEach((ld, idx) => {
    if (ld.contactId && !contactIdSet.has(ld.contactId)) {
      issues.push({
        id: `mig-ld-ct-${ld.id}`,
        entityType: 'lead',
        recordId: ld.id,
        severity: 'warning',
        message: `سرنخ «${ld.title}» به مخاطب ناموجود (${ld.contactId}) ارجاع دارد؛ رکورد سرنخ بدون حذف حفظ شد.`,
      });
    }
    if (!existingLeadExtSet.has(ld.id)) {
      leadExtensions.push({
        leadId: ld.id,
        workspaceId: ld.workspaceId,
        leadCode: `LD-${String(idx + 1).padStart(4, '0')}`,
        extendedStage: ld.status,
        leadSourceId: null,
        registrationId: null,
        expectedDecisionDate: null,
        disqualificationReason: null,
        ownerLocked: false,
        contactAttemptsCount: ld.status === 'new' ? 0 : 1,
        lastContactedAt: ld.status === 'new' ? null : ld.updatedAt,
        updatedAt: ld.updatedAt || now,
      });
      existingLeadExtSet.add(ld.id);
      backfilledLeadExts += 1;
    }
  });

  // 4. Backfill Opportunity Extensions
  const existingOppExtSet = new Set(oppExtensions.map((e) => e.opportunityId));
  existingOpps.forEach((opp, idx) => {
    if (!existingOppExtSet.has(opp.id)) {
      oppExtensions.push({
        opportunityId: opp.id,
        workspaceId: opp.workspaceId,
        opportunityCode: `OPP-${String(idx + 1).padStart(4, '0')}`,
        additionalCompanyIds: [],
        competitors: [],
        acceptedProposalId: null,
        lossReasonId: null,
        reopenCount: 0,
        lastReopenedAt: null,
        lastReopenReason: null,
        financeInvoiceRequestRef: null,
        ownerLocked: false,
        updatedAt: opp.updatedAt || now,
      });
      existingOppExtSet.add(opp.id);
      backfilledOppExts += 1;
    }
  });

  // 5. Ensure every workspace referenced in CRM has permission roles & qualification criteria
  const discoveredWorkspaceIds = Array.from(
    new Set([
      'ws-personal-main',
      'ws-ava-sales',
      ...existingContacts.map((c) => c.workspaceId),
      ...existingCompanies.map((c) => c.workspaceId),
      ...existingLeads.map((l) => l.workspaceId),
    ].filter(Boolean))
  );

  const permissionRoles = Array.isArray(input.crmPermissionRoles)
    ? [...input.crmPermissionRoles]
    : [...defaults.crmPermissionRoles];
  const qualificationCriteria = Array.isArray(input.crmQualificationCriteria)
    ? [...input.crmQualificationCriteria]
    : [...defaults.crmQualificationCriteria];

  for (const wsId of discoveredWorkspaceIds) {
    if (!permissionRoles.some((r) => r.workspaceId === wsId)) {
      permissionRoles.push(...createDefaultCrmPermissionRoles(wsId));
    }
    if (!qualificationCriteria.some((c) => c.workspaceId === wsId)) {
      qualificationCriteria.push(...createDefaultQualificationCriteria(wsId));
    }
  }

  const migrationReport: CRMMigrationReport =
    fromVersion >= 9 && input.crmMigrationReport
      ? input.crmMigrationReport
      : {
          migratedAt: now,
          fromSchemaVersion: fromVersion,
          toSchemaVersion: 9,
          preservedCounts: {
            contacts: existingContacts.length,
            companies: existingCompanies.length,
            leads: existingLeads.length,
            pipelines: existingPipelines.length,
            opportunities: existingOpps.length,
            activities: existingActivities.length,
            segments: existingSegments.length,
            formMappings: existingFormMappings.length,
          },
          backfilledCounts: {
            contactProfiles: backfilledContactProfiles,
            contactMethodsV2: backfilledMethods,
            companyProfiles: backfilledCompanyProfiles,
            leadExtensions: backfilledLeadExts,
            opportunityExtensions: backfilledOppExts,
          },
          issues,
        };

  const v2Slice: CrmV2Slice = {
    crmContactMethodsV2: contactMethodsV2,
    crmContactProfiles: contactProfiles,
    crmCustomerCategories: Array.isArray(input.crmCustomerCategories)
      ? input.crmCustomerCategories
      : defaults.crmCustomerCategories,
    crmContactGroups: Array.isArray(input.crmContactGroups)
      ? input.crmContactGroups
      : defaults.crmContactGroups,
    crmCompanyRelationships: Array.isArray(input.crmCompanyRelationships)
      ? input.crmCompanyRelationships
      : defaults.crmCompanyRelationships,
    crmCompanyProfiles: companyProfiles,
    crmLeadSources: Array.isArray(input.crmLeadSources)
      ? input.crmLeadSources
      : defaults.crmLeadSources,
    crmQualificationCriteria: qualificationCriteria,
    crmLeadQualificationAssessments: Array.isArray(input.crmLeadQualificationAssessments)
      ? input.crmLeadQualificationAssessments
      : defaults.crmLeadQualificationAssessments,
    crmLeadExtensions: leadExtensions,
    crmLossReasons: Array.isArray(input.crmLossReasons)
      ? input.crmLossReasons
      : defaults.crmLossReasons,
    crmOpportunityStakeholders: Array.isArray(input.crmOpportunityStakeholders)
      ? input.crmOpportunityStakeholders
      : defaults.crmOpportunityStakeholders,
    crmOpportunityExtensions: oppExtensions,
    crmSalesProposals: Array.isArray(input.crmSalesProposals)
      ? input.crmSalesProposals
      : defaults.crmSalesProposals,
    crmActivityTypeConfigs: Array.isArray(input.crmActivityTypeConfigs)
      ? input.crmActivityTypeConfigs
      : defaults.crmActivityTypeConfigs,
    crmActivityExtensions: Array.isArray(input.crmActivityExtensions)
      ? input.crmActivityExtensions
      : defaults.crmActivityExtensions,
    crmServiceCases: Array.isArray(input.crmServiceCases)
      ? input.crmServiceCases
      : defaults.crmServiceCases,
    crmServiceCaseEvents: Array.isArray(input.crmServiceCaseEvents)
      ? input.crmServiceCaseEvents
      : defaults.crmServiceCaseEvents,
    crmAssignmentRules: Array.isArray(input.crmAssignmentRules)
      ? input.crmAssignmentRules
      : defaults.crmAssignmentRules,
    crmSalesTargets: Array.isArray(input.crmSalesTargets)
      ? input.crmSalesTargets
      : defaults.crmSalesTargets,
    crmSourceLinks: Array.isArray(input.crmSourceLinks)
      ? input.crmSourceLinks
      : defaults.crmSourceLinks,
    crmPermissionRoles: permissionRoles,
    crmDuplicateRules: Array.isArray(input.crmDuplicateRules)
      ? input.crmDuplicateRules
      : defaults.crmDuplicateRules,
    crmSettingsConfigs: Array.isArray(input.crmSettingsConfigs)
      ? input.crmSettingsConfigs
      : defaults.crmSettingsConfigs,
    crmMigrationReport: migrationReport,
    crmProducts: Array.isArray(input.crmProducts) ? input.crmProducts : defaults.crmProducts,
    crmPricebooks: Array.isArray(input.crmPricebooks) ? input.crmPricebooks : defaults.crmPricebooks,
    crmSalesOrders: Array.isArray(input.crmSalesOrders) ? input.crmSalesOrders : defaults.crmSalesOrders,
    crmCustomerContracts: Array.isArray(input.crmCustomerContracts)
      ? input.crmCustomerContracts
      : defaults.crmCustomerContracts,
    crmLandingPages: Array.isArray(input.crmLandingPages) ? input.crmLandingPages : defaults.crmLandingPages,
    crmBulkDispatches: Array.isArray(input.crmBulkDispatches) ? input.crmBulkDispatches : defaults.crmBulkDispatches,
    crmCustomerJourneys: Array.isArray(input.crmCustomerJourneys)
      ? input.crmCustomerJourneys
      : defaults.crmCustomerJourneys,
    crmSlaPolicies: Array.isArray(input.crmSlaPolicies) ? input.crmSlaPolicies : defaults.crmSlaPolicies,
    crmKnowledgeArticles: Array.isArray(input.crmKnowledgeArticles)
      ? input.crmKnowledgeArticles
      : defaults.crmKnowledgeArticles,
    crmCaseFeedbacks: Array.isArray(input.crmCaseFeedbacks) ? input.crmCaseFeedbacks : defaults.crmCaseFeedbacks,
    crmAttachments: Array.isArray(input.crmAttachments) ? input.crmAttachments : defaults.crmAttachments,
    crmMessengerThreads: Array.isArray(input.crmMessengerThreads)
      ? input.crmMessengerThreads
      : defaults.crmMessengerThreads,
    crmAutomationRules: Array.isArray(input.crmAutomationRules)
      ? input.crmAutomationRules
      : defaults.crmAutomationRules,
    crmAutomationLogs: Array.isArray(input.crmAutomationLogs) ? input.crmAutomationLogs : defaults.crmAutomationLogs,
    crmReminders: Array.isArray(input.crmReminders) ? input.crmReminders : defaults.crmReminders,
    crmSystemNotifications: Array.isArray(input.crmSystemNotifications)
      ? input.crmSystemNotifications
      : defaults.crmSystemNotifications,
    crmWebhookEndpoints: Array.isArray(input.crmWebhookEndpoints)
      ? input.crmWebhookEndpoints
      : defaults.crmWebhookEndpoints,
    crmMessageQueue: Array.isArray(input.crmMessageQueue) ? input.crmMessageQueue : defaults.crmMessageQueue,
    crmApiKeys: Array.isArray(input.crmApiKeys) ? input.crmApiKeys : defaults.crmApiKeys,
    crmCustomReports: Array.isArray(input.crmCustomReports) ? input.crmCustomReports : defaults.crmCustomReports,
    crmSharedReportLinks: Array.isArray(input.crmSharedReportLinks)
      ? input.crmSharedReportLinks
      : defaults.crmSharedReportLinks,
    crmFormLayouts: Array.isArray(input.crmFormLayouts) ? input.crmFormLayouts : defaults.crmFormLayouts,
    crmMessageTemplates: Array.isArray(input.crmMessageTemplates)
      ? input.crmMessageTemplates
      : defaults.crmMessageTemplates,
  };

  return {
    ...input,
    ...v2Slice,
    schemaVersion: Math.max(9, fromVersion),
  };
}

export function createCrmRecoveryExportJson(
  repo: EngagementRepositoryState,
  workspaceId: string
): string {
  const payload = {
    schemaVersion: repo.schemaVersion,
    exportedAt: todayIso(),
    workspaceId,
    notice: 'خروجی پشتیبان داده‌های نمایشی CRM 2.0 (فقط فضای کاری مجاز)',
    crmContacts: repo.crmContacts.filter((x) => x.workspaceId === workspaceId),
    crmContactProfiles: repo.crmContactProfiles.filter((x) => x.workspaceId === workspaceId),
    crmContactMethodsV2: repo.crmContactMethodsV2.filter((x) => x.workspaceId === workspaceId),
    crmCompanies: repo.crmCompanies.filter((x) => x.workspaceId === workspaceId),
    crmCompanyProfiles: repo.crmCompanyProfiles.filter((x) => x.workspaceId === workspaceId),
    crmCompanyRelationships: repo.crmCompanyRelationships.filter((x) => x.workspaceId === workspaceId),
    crmContactCompanyRelations: repo.crmContactCompanyRelations.filter((x) => x.workspaceId === workspaceId),
    crmLeads: repo.crmLeads.filter((x) => x.workspaceId === workspaceId),
    crmLeadExtensions: repo.crmLeadExtensions.filter((x) => x.workspaceId === workspaceId),
    crmLeadQualificationAssessments: repo.crmLeadQualificationAssessments.filter((x) => x.workspaceId === workspaceId),
    crmPipelines: repo.crmPipelines.filter((x) => x.workspaceId === workspaceId),
    crmOpportunities: repo.crmOpportunities.filter((x) => x.workspaceId === workspaceId),
    crmOpportunityStakeholders: repo.crmOpportunityStakeholders.filter((x) => x.workspaceId === workspaceId),
    crmSalesProposals: repo.crmSalesProposals.filter((x) => x.workspaceId === workspaceId),
    crmProducts: (repo.crmProducts ?? []).filter((x) => x.workspaceId === workspaceId),
    crmSalesOrders: (repo.crmSalesOrders ?? []).filter((x) => x.workspaceId === workspaceId),
    crmCustomerContracts: (repo.crmCustomerContracts ?? []).filter((x) => x.workspaceId === workspaceId),
    crmActivities: repo.crmActivities.filter((x) => x.workspaceId === workspaceId),
    crmInteractions: repo.crmInteractions.filter((x) => x.workspaceId === workspaceId),
    crmAttachments: (repo.crmAttachments ?? []).filter((x) => x.workspaceId === workspaceId),
    crmServiceCases: repo.crmServiceCases.filter((x) => x.workspaceId === workspaceId),
    crmServiceCaseEvents: repo.crmServiceCaseEvents.filter((x) => x.workspaceId === workspaceId),
    crmKnowledgeArticles: (repo.crmKnowledgeArticles ?? []).filter((x) => x.workspaceId === workspaceId),
    crmSegments: repo.crmSegments.filter((x) => x.workspaceId === workspaceId),
    crmLandingPages: (repo.crmLandingPages ?? []).filter((x) => x.workspaceId === workspaceId),
    crmCustomerJourneys: (repo.crmCustomerJourneys ?? []).filter((x) => x.workspaceId === workspaceId),
    crmSalesTargets: repo.crmSalesTargets.filter((x) => x.workspaceId === workspaceId),
    crmAssignmentRules: repo.crmAssignmentRules.filter((x) => x.workspaceId === workspaceId),
    crmAutomationRules: (repo.crmAutomationRules ?? []).filter((x) => x.workspaceId === workspaceId),
    crmMessageTemplates: (repo.crmMessageTemplates ?? []).filter((x) => x.workspaceId === workspaceId),
    crmCustomReports: (repo.crmCustomReports ?? []).filter((x) => x.workspaceId === workspaceId),
  };
  return JSON.stringify(payload, null, 2);
}
