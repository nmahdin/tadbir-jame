/* ==================== TADBIR Comprehensive — Non-Destructive Schema v10 Migration (Projects & Tasks) ==================== */

import type { EngagementRepositoryState } from '../engagement/types';
import {
  createDefaultPmCustomStatuses,
  createDefaultPmSettings,
  createInitialProjectsSeedSlice,
} from './seedData';
import type { PmMigrationReport, PmProject, ProjectsRepositorySlice } from './types';

export const PROJECTS_CURRENT_SCHEMA_VERSION = 10;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Non-destructive, idempotent migration from schemaVersion 1..9 -> 10.
 * - Preserves 100% of existing Engagement, CRM, HRM, Finance, and Workflows records and stable IDs.
 * - Adopts/links existing `financeProjects` so no duplicate project directory is created.
 * - Never downgrades `schemaVersion` (uses Math.max).
 */
export function migrateRepoToProjectsV10(
  input: EngagementRepositoryState
): EngagementRepositoryState {
  const prevVersion = typeof input.schemaVersion === 'number' ? input.schemaVersion : 1;
  const defaults = createInitialProjectsSeedSlice();
  const now = todayIso();
  const notes: string[] = [];

  const existingFinanceProjects = Array.isArray(input.financeProjects)
    ? input.financeProjects
    : [];
  const existingHrmTimesheets = Array.isArray(input.hrmTimesheetEntries)
    ? input.hrmTimesheetEntries
    : [];

  const pmProjects: PmProject[] = Array.isArray(input.pmProjects)
    ? [...input.pmProjects]
    : [...defaults.pmProjects];

  // Backfill any unlinked FinanceProjectRef into pmProjects without altering or duplicating existing records
  const linkedFinanceIds = new Set(
    pmProjects
      .map((p) => p.links?.financeProjectId)
      .filter((id): id is string => Boolean(id))
  );

  let backfilledFromFinance = 0;
  for (const fp of existingFinanceProjects) {
    if (!linkedFinanceIds.has(fp.id)) {
      pmProjects.push({
        id: `prj-fin-${fp.id}`,
        workspaceId: fp.workspaceId,
        portfolioId: null,
        code: fp.code,
        name: fp.name,
        description: `پروژه همگام‌سازی‌شده غیرمخرب از مرجع مالی (${fp.code}).`,
        classification: 'internal',
        priority: 'medium',
        status: fp.status === 'completed' || fp.status === 'archived' ? 'completed' : 'active',
        health: 'on_track',
        visibility: 'workspace_members',
        ownerUserId: 'usr-1001',
        ownerName: fp.managerName || 'سارا رضایی',
        ownerEmployeeId: null,
        plannedStartDate: fp.createdAt || now,
        plannedEndDate: '2026-12-30',
        actualStartDate: fp.createdAt || now,
        actualEndDate: fp.status === 'completed' || fp.status === 'archived' ? now : null,
        progressRule: 'task_completion_weighted',
        manualProgressPercent: fp.status === 'completed' || fp.status === 'archived' ? 100 : 20,
        plannedBudgetToman: fp.estimatedCostToman || 0,
        forecastCostToman: fp.estimatedCostToman || 0,
        plannedEffortHours: 60,
        templateIdUsed: null,
        charter: {
          objectives: [`اجرا و کنترل پروژه ${fp.name}`],
          scopeSummary: 'همگام‌سازی‌شده از ماژول مالی بدون حذف سابقه.',
          outOfScope: '',
          successCriteria: ['کنترل بودجه و تحویل کامل'],
          assumptions: '',
          constraints: '',
          sponsorName: fp.managerName || 'سارا رضایی',
          approvedAt: fp.createdAt || now,
        },
        links: {
          financeProjectId: fp.id,
          financeBudgetId: null,
          costCenterId: fp.costCenterId ?? null,
          linkedCommitmentIds: [],
          linkedExpenseIds: [],
          linkedPurchaseInvoiceIds: [],
          crmCompanyId: null,
          crmOpportunityId: null,
          campaignId: null,
          eventId: null,
          workflowDefinitionId: null,
        },
        tags: ['مهاجرت از مالی'],
        customFieldValues: {},
        createdAt: fp.createdAt || now,
        updatedAt: now,
      });
      linkedFinanceIds.add(fp.id);
      backfilledFromFinance += 1;
      notes.push(`پروژه مالی «${fp.name}» (${fp.id}) بدون تغییر شناسه به فضای مدیریت پروژه متصل شد.`);
    }
  }

  // Ensure every discovered workspace has settings & custom statuses
  const discoveredWorkspaces = Array.from(
    new Set([
      'ws-personal-main',
      'ws-ava-sales',
      ...pmProjects.map((p) => p.workspaceId),
    ].filter(Boolean))
  );

  const pmSettingsConfigs = Array.isArray(input.pmSettingsConfigs)
    ? [...input.pmSettingsConfigs]
    : [...defaults.pmSettingsConfigs];
  const pmCustomStatuses = Array.isArray(input.pmCustomStatuses)
    ? [...input.pmCustomStatuses]
    : [...defaults.pmCustomStatuses];

  for (const wsId of discoveredWorkspaces) {
    if (!pmSettingsConfigs.some((s) => s.workspaceId === wsId)) {
      pmSettingsConfigs.push(createDefaultPmSettings(wsId));
    }
    if (!pmCustomStatuses.some((st) => st.workspaceId === wsId)) {
      pmCustomStatuses.push(...createDefaultPmCustomStatuses(wsId));
    }
  }

  const migrationReport: PmMigrationReport =
    prevVersion >= PROJECTS_CURRENT_SCHEMA_VERSION && input.pmMigrationReport
      ? input.pmMigrationReport
      : {
          migratedAt: now,
          fromSchemaVersion: prevVersion,
          toSchemaVersion: Math.max(prevVersion, PROJECTS_CURRENT_SCHEMA_VERSION),
          preservedFinanceProjectRefs: existingFinanceProjects.length,
          backfilledProjectsFromFinance: backfilledFromFinance,
          preservedHrmTimesheets: existingHrmTimesheets.length,
          notes:
            notes.length > 0
              ? notes
              : ['کلیه مراجع پروژه‌های مالی و تایم‌شیت‌های HRM با شناسه‌های پایدار حفظ و متصل شدند.'],
        };

  const slice: ProjectsRepositorySlice = {
    pmPortfolios: Array.isArray(input.pmPortfolios) ? input.pmPortfolios : defaults.pmPortfolios,
    pmProjects,
    pmProjectDependencies: Array.isArray(input.pmProjectDependencies)
      ? input.pmProjectDependencies
      : defaults.pmProjectDependencies,
    pmPhases: Array.isArray(input.pmPhases) ? input.pmPhases : defaults.pmPhases,
    pmWorkPackages: Array.isArray(input.pmWorkPackages)
      ? input.pmWorkPackages
      : defaults.pmWorkPackages,
    pmMilestones: Array.isArray(input.pmMilestones) ? input.pmMilestones : defaults.pmMilestones,
    pmDeliverables: Array.isArray(input.pmDeliverables)
      ? input.pmDeliverables
      : defaults.pmDeliverables,
    pmBaselines: Array.isArray(input.pmBaselines) ? input.pmBaselines : defaults.pmBaselines,
    pmTasks: Array.isArray(input.pmTasks) ? input.pmTasks : defaults.pmTasks,
    pmTaskDependencies: Array.isArray(input.pmTaskDependencies)
      ? input.pmTaskDependencies
      : defaults.pmTaskDependencies,
    pmProjectMembers: Array.isArray(input.pmProjectMembers)
      ? input.pmProjectMembers
      : defaults.pmProjectMembers,
    pmTimeEntries: Array.isArray(input.pmTimeEntries)
      ? input.pmTimeEntries
      : defaults.pmTimeEntries,
    pmActiveTimers: Array.isArray(input.pmActiveTimers)
      ? input.pmActiveTimers
      : defaults.pmActiveTimers,
    pmRisks: Array.isArray(input.pmRisks) ? input.pmRisks : defaults.pmRisks,
    pmIssues: Array.isArray(input.pmIssues) ? input.pmIssues : defaults.pmIssues,
    pmDecisions: Array.isArray(input.pmDecisions) ? input.pmDecisions : defaults.pmDecisions,
    pmChangeRequests: Array.isArray(input.pmChangeRequests)
      ? input.pmChangeRequests
      : defaults.pmChangeRequests,
    pmComments: Array.isArray(input.pmComments) ? input.pmComments : defaults.pmComments,
    pmMentions: Array.isArray(input.pmMentions) ? input.pmMentions : defaults.pmMentions,
    pmAttachments: Array.isArray(input.pmAttachments)
      ? input.pmAttachments
      : defaults.pmAttachments,
    pmMeetings: Array.isArray(input.pmMeetings) ? input.pmMeetings : defaults.pmMeetings,
    pmActivityLogs: Array.isArray(input.pmActivityLogs)
      ? input.pmActivityLogs
      : defaults.pmActivityLogs,
    pmSavedViews: Array.isArray(input.pmSavedViews) ? input.pmSavedViews : defaults.pmSavedViews,
    pmProjectTemplates: Array.isArray(input.pmProjectTemplates)
      ? input.pmProjectTemplates
      : defaults.pmProjectTemplates,
    pmCustomFields: Array.isArray(input.pmCustomFields)
      ? input.pmCustomFields
      : defaults.pmCustomFields,
    pmCustomStatuses,
    pmSettingsConfigs,
    pmMigrationReport: migrationReport,
  };

  return {
    ...input,
    ...slice,
    schemaVersion: Math.max(prevVersion, PROJECTS_CURRENT_SCHEMA_VERSION),
  };
}

export function createProjectsBackupJson(
  repo: EngagementRepositoryState,
  workspaceId: string
): string {
  const payload = {
    schemaVersion: repo.schemaVersion,
    exportedAt: todayIso(),
    workspaceId,
    notice: 'خروجی پشتیبان داده‌های ماژول مدیریت پروژه و وظایف تدبیر (ایزوله‌شده در فضای کاری)',
    pmPortfolios: repo.pmPortfolios.filter((x) => x.workspaceId === workspaceId),
    pmProjects: repo.pmProjects.filter((x) => x.workspaceId === workspaceId),
    pmPhases: repo.pmPhases.filter((x) => x.workspaceId === workspaceId),
    pmWorkPackages: repo.pmWorkPackages.filter((x) => x.workspaceId === workspaceId),
    pmMilestones: repo.pmMilestones.filter((x) => x.workspaceId === workspaceId),
    pmDeliverables: repo.pmDeliverables.filter((x) => x.workspaceId === workspaceId),
    pmBaselines: repo.pmBaselines.filter((x) => x.workspaceId === workspaceId),
    pmTasks: repo.pmTasks.filter((x) => x.workspaceId === workspaceId),
    pmTaskDependencies: repo.pmTaskDependencies.filter((x) => x.workspaceId === workspaceId),
    pmProjectMembers: repo.pmProjectMembers.filter((x) => x.workspaceId === workspaceId),
    pmTimeEntries: repo.pmTimeEntries.filter((x) => x.workspaceId === workspaceId),
    pmRisks: repo.pmRisks.filter((x) => x.workspaceId === workspaceId),
    pmIssues: repo.pmIssues.filter((x) => x.workspaceId === workspaceId),
    pmDecisions: repo.pmDecisions.filter((x) => x.workspaceId === workspaceId),
    pmChangeRequests: repo.pmChangeRequests.filter((x) => x.workspaceId === workspaceId),
  };
  return JSON.stringify(payload, null, 2);
}
