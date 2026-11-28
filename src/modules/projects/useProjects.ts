/* ==================== TADBIR Comprehensive — Projects & Tasks Unified Hook ==================== */
/* Workspace-isolated state, CPM scheduling, HRM deduplicated timesheet sync, Finance links, Workflows triggers, Access Guard */

import { useCallback, useMemo, useState } from 'react';
import { useTadbir } from '../../core/context/TadbirContext';
import { useEngagement, type MutationOutcome } from '../engagement/EngagementContext';
import { useWorkflows } from '../workflows/useWorkflows';
import {
  addDaysIso,
  canActorPerformProjectAction,
  canCompleteTaskWithDependencies,
  canTransitionProjectStatus,
  compareBaselineWithCurrent,
  computeDeduplicatedProjectTime,
  computeNextRecurrenceDate,
  computePortfolioAnalytics,
  computeProjectFinancialControl,
  computeProjectProgressPercent,
  computeProjectScheduleAndCpm,
  computeResourceWorkloadMatrix,
  createImmutableBaselineSnapshot,
  evaluateProjectCompletionGate,
  hasDuplicateHrmTimesheet,
  instantiateProjectFromTemplate,
  wouldCreateProjectDependencyCycle,
  wouldCreateSubtaskHierarchyCycle,
  wouldCreateTaskDependencyCycle,
  type BaselineComparisonReport,
  type PmActionKey,
  type ProjectFinancialControlSummary,
  type ProjectScheduleReport,
} from './engine';
import { createProjectsBackupJson, migrateRepoToProjectsV10 } from './migration';
import { createDefaultPmSettings } from './seedData';
import type {
  PmActiveTimer,
  PmChangeRequest,
  PmChangeRequestStatus,
  PmCustomFieldDef,
  PmDeliverable,
  PmDeliverableStatus,
  PmDependencyType,
  PmIssue,
  PmIssueSeverity,
  PmIssueStatus,
  PmMilestone,
  PmMilestoneStatus,
  PmPhase,
  PmPortfolio,
  PmProject,
  PmProjectCharter,
  PmProjectMember,
  PmProjectTemplate,
  PmRecurrenceFrequency,
  PmRisk,
  PmRiskImpact,
  PmRiskLikelihood,
  PmRiskStatus,
  PmSavedView,
  PmSettingsConfig,
  PmTask,
  PmTaskPriority,
  PmTaskStatus,
  PmTaskTypeKey,
  PmTimeEntry,
  ProjectClassification,
  ProjectHealthStatus,
  ProjectLifecycleStatus,
  ProjectMemberRole,
  ProjectPriority,
  ProjectProgressRule,
  ProjectVisibility,
} from './types';

const PM_ACTOR_ROLE_STORAGE_KEY = 'tadbir_pm_actor_role_sim_v1';

export type PmSimulatedActorRole =
  | 'workspace_admin'
  | 'project_manager'
  | 'team_lead'
  | 'contributor'
  | 'stakeholder'
  | 'viewer'
  | 'non_member';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useProjects() {
  const { activeWorkspace, user, pushToast: rawPushToast } = useTadbir();
  const pushToast = useCallback(
    (tone: 'info' | 'success' | 'warning' | 'danger', title: string, description?: string) => {
      rawPushToast({ tone, title, description });
    },
    [rawPushToast]
  );
  const { repo, updateRepo } = useEngagement();
  const { emitCrossModuleTrigger } = useWorkflows();
  const workspaceId = activeWorkspace.id;
  const referenceTodayIso = repo.financeDemoClockDate || todayIso();

  // Simulated Project Access Role (persisted in sessionStorage/localStorage for realistic RBAC verification)
  const [simulatedRole, setSimulatedRoleState] = useState<PmSimulatedActorRole>(() => {
    try {
      const saved = window.localStorage.getItem(PM_ACTOR_ROLE_STORAGE_KEY);
      if (
        saved === 'workspace_admin' ||
        saved === 'project_manager' ||
        saved === 'team_lead' ||
        saved === 'contributor' ||
        saved === 'stakeholder' ||
        saved === 'viewer' ||
        saved === 'non_member'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'workspace_admin';
  });

  const setSimulatedRole = useCallback((role: PmSimulatedActorRole) => {
    setSimulatedRoleState(role);
    try {
      window.localStorage.setItem(PM_ACTOR_ROLE_STORAGE_KEY, role);
    } catch {
      // ignore
    }
  }, []);

  // Workspace-isolated slices
  const portfolios = useMemo(
    () => (repo.pmPortfolios ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmPortfolios, workspaceId]
  );
  const projects = useMemo(
    () => (repo.pmProjects ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmProjects, workspaceId]
  );
  const projectDependencies = useMemo(
    () => (repo.pmProjectDependencies ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmProjectDependencies, workspaceId]
  );
  const phases = useMemo(
    () => (repo.pmPhases ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmPhases, workspaceId]
  );
  const workPackages = useMemo(
    () => (repo.pmWorkPackages ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmWorkPackages, workspaceId]
  );
  const milestones = useMemo(
    () => (repo.pmMilestones ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmMilestones, workspaceId]
  );
  const deliverables = useMemo(
    () => (repo.pmDeliverables ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmDeliverables, workspaceId]
  );
  const baselines = useMemo(
    () => (repo.pmBaselines ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmBaselines, workspaceId]
  );
  const tasks = useMemo(
    () => (repo.pmTasks ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmTasks, workspaceId]
  );
  const taskDependencies = useMemo(
    () => (repo.pmTaskDependencies ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmTaskDependencies, workspaceId]
  );
  const projectMembers = useMemo(
    () => (repo.pmProjectMembers ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmProjectMembers, workspaceId]
  );
  const timeEntries = useMemo(
    () => (repo.pmTimeEntries ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmTimeEntries, workspaceId]
  );
  const activeTimers = useMemo(
    () => (repo.pmActiveTimers ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmActiveTimers, workspaceId]
  );
  const risks = useMemo(
    () => (repo.pmRisks ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmRisks, workspaceId]
  );
  const issues = useMemo(
    () => (repo.pmIssues ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmIssues, workspaceId]
  );
  const decisions = useMemo(
    () => (repo.pmDecisions ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmDecisions, workspaceId]
  );
  const changeRequests = useMemo(
    () => (repo.pmChangeRequests ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmChangeRequests, workspaceId]
  );
  const comments = useMemo(
    () => (repo.pmComments ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmComments, workspaceId]
  );
  const mentions = useMemo(
    () => (repo.pmMentions ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmMentions, workspaceId]
  );
  const attachments = useMemo(
    () => (repo.pmAttachments ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmAttachments, workspaceId]
  );
  const meetings = useMemo(
    () => (repo.pmMeetings ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmMeetings, workspaceId]
  );
  const activityLogs = useMemo(
    () => (repo.pmActivityLogs ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmActivityLogs, workspaceId]
  );
  const savedViews = useMemo(
    () => (repo.pmSavedViews ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmSavedViews, workspaceId]
  );
  const templates = useMemo(
    () =>
      (repo.pmProjectTemplates ?? []).filter(
        (t) => t.workspaceId === null || t.workspaceId === workspaceId
      ),
    [repo.pmProjectTemplates, workspaceId]
  );
  const customFields = useMemo(
    () => (repo.pmCustomFields ?? []).filter((x) => x.workspaceId === workspaceId),
    [repo.pmCustomFields, workspaceId]
  );
  const customStatuses = useMemo(
    () =>
      (repo.pmCustomStatuses ?? [])
        .filter((x) => x.workspaceId === workspaceId)
        .sort((a, b) => a.orderIndex - b.orderIndex),
    [repo.pmCustomStatuses, workspaceId]
  );
  const settings = useMemo<PmSettingsConfig>(
    () =>
      (repo.pmSettingsConfigs ?? []).find((s) => s.workspaceId === workspaceId) ??
      createDefaultPmSettings(workspaceId),
    [repo.pmSettingsConfigs, workspaceId]
  );

  // Cross-module workspace entities (real validated references!)
  const wsEmployees = useMemo(
    () => (repo.hrmEmployees ?? []).filter((e) => e.workspaceId === workspaceId),
    [repo.hrmEmployees, workspaceId]
  );
  const wsHrmTimesheets = useMemo(
    () => (repo.hrmTimesheetEntries ?? []).filter((t) => t.workspaceId === workspaceId),
    [repo.hrmTimesheetEntries, workspaceId]
  );
  const wsFinanceProjects = useMemo(
    () => (repo.financeProjects ?? []).filter((p) => p.workspaceId === workspaceId),
    [repo.financeProjects, workspaceId]
  );
  const wsFinanceBudgets = useMemo(
    () => (repo.financeBudgets ?? []).filter((b) => b.workspaceId === workspaceId),
    [repo.financeBudgets, workspaceId]
  );
  const wsFinanceBudgetLines = useMemo(
    () => (repo.financeBudgetLines ?? []).filter((b) => b.workspaceId === workspaceId),
    [repo.financeBudgetLines, workspaceId]
  );
  const wsFinanceCommitments = useMemo(
    () => (repo.financeCommitments ?? []).filter((c) => c.workspaceId === workspaceId),
    [repo.financeCommitments, workspaceId]
  );
  const wsFinanceExpenses = useMemo(
    () => (repo.financeExpenseRecords ?? []).filter((e) => e.workspaceId === workspaceId),
    [repo.financeExpenseRecords, workspaceId]
  );
  const wsFinancePurchaseInvoices = useMemo(
    () => (repo.financePurchaseInvoices ?? []).filter((i) => i.workspaceId === workspaceId),
    [repo.financePurchaseInvoices, workspaceId]
  );
  const wsFinanceSupplierPayments = useMemo(
    () => (repo.financeSupplierPayments ?? []).filter((p) => p.workspaceId === workspaceId),
    [repo.financeSupplierPayments, workspaceId]
  );
  const wsFinanceSalesInvoices = useMemo(
    () => (repo.financeSalesInvoices ?? []).filter((s) => s.workspaceId === workspaceId),
    [repo.financeSalesInvoices, workspaceId]
  );
  const wsFinanceCostCenters = useMemo(
    () => (repo.financeCostCenters ?? []).filter((c) => c.workspaceId === workspaceId),
    [repo.financeCostCenters, workspaceId]
  );
  const wsCrmCompanies = useMemo(
    () => (repo.crmCompanies ?? []).filter((c) => c.workspaceId === workspaceId),
    [repo.crmCompanies, workspaceId]
  );
  const wsCrmOpportunities = useMemo(
    () => (repo.crmOpportunities ?? []).filter((o) => o.workspaceId === workspaceId),
    [repo.crmOpportunities, workspaceId]
  );
  const wsCampaigns = useMemo(
    () => (repo.campaigns ?? []).filter((c) => c.workspaceId === workspaceId),
    [repo.campaigns, workspaceId]
  );
  const wsEvents = useMemo(
    () => (repo.events ?? []).filter((e) => e.workspaceId === workspaceId),
    [repo.events, workspaceId]
  );

  // Computed Maps: Progress, Schedules (CPM), Financials, Time, Workload
  const projectTimeMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeDeduplicatedProjectTime>>();
    for (const p of projects) {
      map.set(
        p.id,
        computeDeduplicatedProjectTime(p.id, p.links.financeProjectId, timeEntries, wsHrmTimesheets)
      );
    }
    return map;
  }, [projects, timeEntries, wsHrmTimesheets]);

  const projectProgressMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of projects) {
      const pTasks = tasks.filter((t) => t.projectId === p.id);
      const pMilestones = milestones.filter((m) => m.projectId === p.id);
      const actualHours = projectTimeMap.get(p.id)?.totalHours ?? 0;
      map.set(p.id, computeProjectProgressPercent(p, pTasks, pMilestones, actualHours));
    }
    return map;
  }, [projects, tasks, milestones, projectTimeMap]);

  const projectScheduleMap = useMemo(() => {
    const map = new Map<string, ProjectScheduleReport>();
    for (const p of projects) {
      const pTasks = tasks.filter((t) => t.projectId === p.id);
      const pDeps = taskDependencies.filter((d) => d.projectId === p.id);
      map.set(p.id, computeProjectScheduleAndCpm(p, pTasks, pDeps, referenceTodayIso));
    }
    return map;
  }, [projects, tasks, taskDependencies, referenceTodayIso]);

  const projectFinancialsMap = useMemo(() => {
    const map = new Map<string, ProjectFinancialControlSummary>();
    for (const p of projects) {
      map.set(
        p.id,
        computeProjectFinancialControl({
          project: p,
          financeBudgets: wsFinanceBudgets,
          financeBudgetLines: wsFinanceBudgetLines,
          financeCommitments: wsFinanceCommitments,
          financeExpenseRecords: wsFinanceExpenses,
          financePurchaseInvoices: wsFinancePurchaseInvoices,
          financeSupplierPayments: wsFinanceSupplierPayments,
          financeSalesInvoices: wsFinanceSalesInvoices,
        })
      );
    }
    return map;
  }, [
    projects,
    wsFinanceBudgets,
    wsFinanceBudgetLines,
    wsFinanceCommitments,
    wsFinanceExpenses,
    wsFinancePurchaseInvoices,
    wsFinanceSupplierPayments,
    wsFinanceSalesInvoices,
  ]);

  const workloadMatrix = useMemo(
    () =>
      computeResourceWorkloadMatrix({
        members: projectMembers,
        tasks,
        timeEntries,
        hrmTimesheets: wsHrmTimesheets,
        overallocationThresholdPercent: settings.overallocationThresholdPercent,
        defaultWeeklyCapacityHours: settings.defaultWeeklyCapacityHours,
      }),
    [projectMembers, tasks, timeEntries, wsHrmTimesheets, settings]
  );

  const portfolioAnalytics = useMemo(
    () =>
      computePortfolioAnalytics({
        projects,
        tasks,
        milestones,
        risks,
        issues,
        changeRequests,
        projectFinancials: Array.from(projectFinancialsMap.values()),
        projectProgressMap,
        workloadMatrix,
        referenceTodayIso,
      }),
    [
      projects,
      tasks,
      milestones,
      risks,
      issues,
      changeRequests,
      projectFinancialsMap,
      projectProgressMap,
      workloadMatrix,
      referenceTodayIso,
    ]
  );

  // Access check helper (prevents unauthorized actions or viewing restricted projects via URL)
  const checkProjectPermission = useCallback(
    (project: PmProject | null | undefined, action: PmActionKey): boolean => {
      if (!project) {
        return simulatedRole === 'workspace_admin' || simulatedRole === 'project_manager' || action === 'view_project';
      }
      return canActorPerformProjectAction({
        actorRole: simulatedRole,
        projectVisibility: project.visibility,
        action,
      });
    },
    [simulatedRole]
  );

  const appendLog = useCallback(
    (
      projectId: string | null,
      entityType:
        | 'project'
        | 'phase'
        | 'milestone'
        | 'deliverable'
        | 'task'
        | 'baseline'
        | 'resource'
        | 'time'
        | 'risk'
        | 'issue'
        | 'decision'
        | 'change_request'
        | 'finance_link'
        | 'admin',
      entityId: string,
      summary: string
    ) => ({
      id: makeId('pmact'),
      workspaceId,
      projectId,
      entityType,
      entityId,
      actorName: user.fullName,
      summary,
      createdAt: todayIso(),
    }),
    [workspaceId, user.fullName]
  );

  /* ==================== Portfolio & Project Mutations ==================== */

  const createPortfolio = useCallback(
    (input: { name: string; description: string; strategicTheme: string; targetBudgetToman: number }): MutationOutcome => {
      if (!input.name.trim()) return { ok: false, message: 'نام پورتفولیو الزامی است.' };
      const id = makeId('pf');
      const now = todayIso();
      const item: PmPortfolio = {
        id,
        workspaceId,
        code: `PF-${String(portfolios.length + 1).padStart(2, '0')}`,
        name: input.name.trim(),
        description: input.description.trim(),
        ownerUserId: user.id,
        ownerName: user.fullName,
        strategicTheme: input.strategicTheme.trim() || 'هم‌راستایی راهبردی',
        targetBudgetToman: Math.max(0, Number(input.targetBudgetToman) || 0),
        status: 'active',
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        pmPortfolios: [item, ...(prev.pmPortfolios ?? [])],
      }));
      pushToast('success', 'پورتفولیو ایجاد شد', item.name);
      return { ok: true, message: 'پورتفولیو ثبت شد.', id };
    },
    [workspaceId, portfolios.length, user, updateRepo, pushToast]
  );

  const createProject = useCallback(
    (input: {
      name: string;
      description: string;
      portfolioId: string | null;
      classification: ProjectClassification;
      priority: ProjectPriority;
      visibility: ProjectVisibility;
      plannedStartDate: string;
      plannedEndDate: string;
      plannedBudgetToman: number;
      plannedEffortHours: number;
      progressRule: ProjectProgressRule;
      ownerEmployeeId: string | null;
      financeProjectId?: string | null;
    }): MutationOutcome => {
      if (!input.name.trim()) return { ok: false, message: 'عنوان پروژه الزامی است.' };
      if (input.plannedEndDate < input.plannedStartDate) {
        return { ok: false, message: 'تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.' };
      }
      const id = makeId('prj');
      const now = todayIso();
      const ownerEmp = wsEmployees.find((e) => e.id === input.ownerEmployeeId);
      const ownerName = ownerEmp ? ownerEmp.fullName : user.fullName;
      const code = `${settings.projectCodePrefix}-${String(settings.nextProjectSequence).padStart(3, '0')}`;

      const newProj: PmProject = {
        id,
        workspaceId,
        portfolioId: input.portfolioId,
        code,
        name: input.name.trim(),
        description: input.description.trim(),
        classification: input.classification,
        priority: input.priority,
        status: 'planned',
        health: 'on_track',
        visibility: input.visibility,
        ownerUserId: user.id,
        ownerName,
        ownerEmployeeId: input.ownerEmployeeId,
        plannedStartDate: input.plannedStartDate,
        plannedEndDate: input.plannedEndDate,
        actualStartDate: null,
        actualEndDate: null,
        progressRule: input.progressRule,
        manualProgressPercent: 0,
        plannedBudgetToman: Math.max(0, Number(input.plannedBudgetToman) || 0),
        forecastCostToman: Math.max(0, Number(input.plannedBudgetToman) || 0),
        plannedEffortHours: Math.max(1, Number(input.plannedEffortHours) || 40),
        templateIdUsed: null,
        charter: {
          objectives: [`تحقق اهداف کلیدی پروژه ${input.name.trim()}`],
          scopeSummary: input.description.trim() || 'تعریف محدوده اولیه پروژه',
          outOfScope: '',
          successCriteria: ['تحویل کامل در زمان و بودجه مصوب'],
          assumptions: '',
          constraints: '',
          sponsorName: ownerName,
          approvedAt: now,
        },
        links: {
          financeProjectId: input.financeProjectId ?? null,
          financeBudgetId: null,
          costCenterId: null,
          linkedCommitmentIds: [],
          linkedExpenseIds: [],
          linkedPurchaseInvoiceIds: [],
          crmCompanyId: null,
          crmOpportunityId: null,
          campaignId: null,
          eventId: null,
          workflowDefinitionId: null,
        },
        tags: [],
        customFieldValues: {},
        createdAt: now,
        updatedAt: now,
      };

      const ownerMember: PmProjectMember = {
        id: makeId('pmem'),
        workspaceId,
        projectId: id,
        employeeId: input.ownerEmployeeId,
        userId: user.id,
        displayName: ownerName,
        jobTitle: 'مدیر پروژه',
        projectRole: 'project_manager',
        allocationPercent: 50,
        capacityHoursPerWeek: settings.defaultWeeklyCapacityHours,
        hourlyCostRateToman: 450_000,
        startDate: input.plannedStartDate,
        endDate: null,
        isActive: true,
        createdAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        pmProjects: [newProj, ...(prev.pmProjects ?? [])],
        pmProjectMembers: [ownerMember, ...(prev.pmProjectMembers ?? [])],
        pmSettingsConfigs: (prev.pmSettingsConfigs ?? []).map((s) =>
          s.workspaceId === workspaceId
            ? { ...s, nextProjectSequence: s.nextProjectSequence + 1, updatedAt: now }
            : s
        ),
        pmActivityLogs: [
          appendLog(id, 'project', id, `ایجاد پروژه جدید «${newProj.name}» با کد ${code}.`),
          ...(prev.pmActivityLogs ?? []),
        ],
      }));
      pushToast('success', 'پروژه جدید ایجاد شد', `${code} — ${newProj.name}`);
      return { ok: true, message: 'پروژه ایجاد شد.', id };
    },
    [workspaceId, wsEmployees, user, settings, updateRepo, appendLog, pushToast]
  );

  const createProjectFromTemplate = useCallback(
    (input: {
      templateId: string;
      name: string;
      portfolioId: string | null;
      startDate: string;
      ownerEmployeeId: string | null;
    }): MutationOutcome => {
      const tpl = templates.find((t) => t.id === input.templateId);
      if (!tpl) return { ok: false, message: 'الگوی انتخاب‌شده یافت نشد.' };
      if (!input.name.trim()) return { ok: false, message: 'نام پروژه الزامی است.' };

      const now = todayIso();
      const projectId = makeId('prj');
      const code = `${settings.projectCodePrefix}-${String(settings.nextProjectSequence).padStart(3, '0')}`;
      const ownerEmp = wsEmployees.find((e) => e.id === input.ownerEmployeeId);
      const ownerName = ownerEmp ? ownerEmp.fullName : user.fullName;

      const built = instantiateProjectFromTemplate({
        template: tpl,
        workspaceId,
        portfolioId: input.portfolioId,
        projectId,
        projectCode: code,
        name: input.name.trim(),
        startDate: input.startDate || now,
        ownerUserId: user.id,
        ownerName,
        ownerEmployeeId: input.ownerEmployeeId,
        taskCodePrefix: settings.taskCodePrefix,
        nextTaskSeqStart: settings.nextTaskSequence,
        nowIso: now,
      });

      updateRepo((prev) => ({
        ...prev,
        pmProjects: [built.project, ...(prev.pmProjects ?? [])],
        pmPhases: [...built.phases, ...(prev.pmPhases ?? [])],
        pmMilestones: [...built.milestones, ...(prev.pmMilestones ?? [])],
        pmDeliverables: [...built.deliverables, ...(prev.pmDeliverables ?? [])],
        pmTasks: [...built.tasks, ...(prev.pmTasks ?? [])],
        pmTaskDependencies: [...built.taskDependencies, ...(prev.pmTaskDependencies ?? [])],
        pmRisks: [...built.risks, ...(prev.pmRisks ?? [])],
        pmProjectMembers: [built.initialMember, ...(prev.pmProjectMembers ?? [])],
        pmSettingsConfigs: (prev.pmSettingsConfigs ?? []).map((s) =>
          s.workspaceId === workspaceId
            ? {
                ...s,
                nextProjectSequence: s.nextProjectSequence + 1,
                nextTaskSequence: s.nextTaskSequence + built.tasks.length,
                updatedAt: now,
              }
            : s
        ),
        pmActivityLogs: [
          appendLog(
            projectId,
            'project',
            projectId,
            `ایجاد پروژه «${built.project.name}» از الگوی «${tpl.name}» شامل ${built.phases.length} فاز و ${built.tasks.length} وظیفه وابسته.`
          ),
          ...(prev.pmActivityLogs ?? []),
        ],
      }));
      pushToast('success', 'پروژه از الگو ساخته شد', `${code} با ${built.tasks.length} وظیفه و ${built.milestones.length} مایلستون`);
      return { ok: true, message: 'پروژه از الگو ایجاد شد.', id: projectId };
    },
    [templates, settings, wsEmployees, user, workspaceId, updateRepo, appendLog, pushToast]
  );

  const transitionProjectStatus = useCallback(
    (projectId: string, nextStatus: ProjectLifecycleStatus): MutationOutcome => {
      const proj = projects.find((p) => p.id === projectId);
      if (!proj) return { ok: false, message: 'پروژه یافت نشد.' };
      if (!checkProjectPermission(proj, 'edit_project')) {
        return { ok: false, message: 'نقش فعلی مجوز تغییر وضعیت پروژه را ندارد.' };
      }
      if (!canTransitionProjectStatus(proj.status, nextStatus)) {
        return { ok: false, message: `انتقال مستقیم از وضعیت «${proj.status}» به «${nextStatus}» مجاز نیست.` };
      }
      if (nextStatus === 'completed') {
        const gate = evaluateProjectCompletionGate({
          project: proj,
          deliverables: deliverables.filter((d) => d.projectId === projectId),
          milestones: milestones.filter((m) => m.projectId === projectId),
          issues: issues.filter((i) => i.projectId === projectId),
          changeRequests: changeRequests.filter((cr) => cr.projectId === projectId),
          requireDeliverableSignOff: settings.requireDeliverableSignOffForClosure,
        });
        if (!gate.canComplete) {
          pushToast('warning', 'موانع اختتام پروژه', gate.blockers[0]);
          return { ok: false, message: gate.blockers.join(' ') };
        }
      }
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        pmProjects: (prev.pmProjects ?? []).map((p) =>
          p.id === projectId
            ? {
                ...p,
                status: nextStatus,
                health: nextStatus === 'completed' ? 'completed' : nextStatus === 'at_risk' ? 'at_risk' : p.health,
                actualStartDate: nextStatus === 'active' && !p.actualStartDate ? now : p.actualStartDate,
                actualEndDate: nextStatus === 'completed' ? now : p.actualEndDate,
                updatedAt: now,
              }
            : p
        ),
        pmActivityLogs: [
          appendLog(projectId, 'project', projectId, `تغییر چرخه حیات پروژه به «${nextStatus}».`),
          ...(prev.pmActivityLogs ?? []),
        ],
      }));
      pushToast('success', 'وضعیت پروژه به‌روزرسانی شد', proj.name);
      return { ok: true, message: 'وضعیت پروژه تغییر یافت.' };
    },
    [projects, checkProjectPermission, deliverables, milestones, issues, changeRequests, settings, updateRepo, appendLog, pushToast]
  );

  const updateProjectDetails = useCallback(
    (
      projectId: string,
      patch: Partial<
        Pick<
          PmProject,
          | 'name'
          | 'description'
          | 'priority'
          | 'health'
          | 'visibility'
          | 'progressRule'
          | 'manualProgressPercent'
          | 'plannedStartDate'
          | 'plannedEndDate'
          | 'plannedBudgetToman'
          | 'forecastCostToman'
          | 'plannedEffortHours'
          | 'customFieldValues'
        >
      > & { charter?: Partial<PmProjectCharter> }
    ): MutationOutcome => {
      const proj = projects.find((p) => p.id === projectId);
      if (!proj) return { ok: false, message: 'پروژه یافت نشد.' };
      if (!checkProjectPermission(proj, 'edit_project')) {
        return { ok: false, message: 'نقش فعلی مجوز ویرایش پروژه را ندارد.' };
      }
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        pmProjects: (prev.pmProjects ?? []).map((p) =>
          p.id === projectId
            ? {
                ...p,
                ...patch,
                charter: patch.charter ? { ...p.charter, ...patch.charter } : p.charter,
                updatedAt: now,
              }
            : p
        ),
        pmActivityLogs: [
          appendLog(projectId, 'project', projectId, `به‌روزرسانی مشخصات یا منشور پروژه «${proj.name}».`),
          ...(prev.pmActivityLogs ?? []),
        ],
      }));
      pushToast('success', 'تغییرات پروژه ذخیره شد', proj.name);
      return { ok: true, message: 'تغییرات ذخیره شد.' };
    },
    [projects, checkProjectPermission, updateRepo, appendLog, pushToast]
  );

  const updateProjectCrossModuleLinks = useCallback(
    (projectId: string, linksPatch: Partial<PmProject['links']>): MutationOutcome => {
      const proj = projects.find((p) => p.id === projectId);
      if (!proj) return { ok: false, message: 'پروژه یافت نشد.' };
      if (!checkProjectPermission(proj, 'manage_finance_links')) {
        return { ok: false, message: 'نقش فعلی مجوز ویرایش پیوندهای مالی و بین‌ماژولی را ندارد.' };
      }
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        pmProjects: (prev.pmProjects ?? []).map((p) =>
          p.id === projectId ? { ...p, links: { ...p.links, ...linksPatch }, updatedAt: now } : p
        ),
        pmActivityLogs: [
          appendLog(projectId, 'finance_link', projectId, 'به‌روزرسانی پیوندهای مالی، تدارکات و بین‌ماژولی پروژه.'),
          ...(prev.pmActivityLogs ?? []),
        ],
      }));
      pushToast('success', 'پیوندهای بین‌ماژولی ذخیره شد', proj.name);
      return { ok: true, message: 'پیوندهای پروژه ذخیره شد.' };
    },
    [projects, checkProjectPermission, updateRepo, appendLog, pushToast]
  );

  const addProjectDependency = useCallback(
    (predecessorProjectId: string, successorProjectId: string, dependencyType: PmDependencyType, lagDays: number, notes: string): MutationOutcome => {
      if (wouldCreateProjectDependencyCycle(projectDependencies, predecessorProjectId, successorProjectId)) {
        pushToast('warning', 'وابستگی چرخه‌ای مسدود شد', 'این ارتباط میان‌پروژه‌ای باعث ایجاد حلقه (Cycle) می‌شود.');
        return { ok: false, message: 'ایجاد وابستگی چرخه‌ای بین پروژه‌ها مجاز نیست.' };
      }
      const id = makeId('pdep');
      updateRepo((prev) => ({
        ...prev,
        pmProjectDependencies: [
          ...(prev.pmProjectDependencies ?? []),
          { id, workspaceId, predecessorProjectId, successorProjectId, dependencyType, lagDays, notes, createdAt: todayIso() },
        ],
      }));
      pushToast('success', 'وابستگی بین‌پروژه‌ای ثبت شد', '');
      return { ok: true, message: 'وابستگی پروژه ثبت شد.', id };
    },
    [projectDependencies, workspaceId, updateRepo, pushToast]
  );

  /* ==================== WBS: Phases, Work Packages, Milestones, Deliverables ==================== */

  const addPhase = useCallback(
    (input: { projectId: string; name: string; plannedStartDate: string; plannedEndDate: string; gateRequired: boolean }): MutationOutcome => {
      const proj = projects.find((p) => p.id === input.projectId);
      if (!proj || !checkProjectPermission(proj, 'edit_project')) {
        return { ok: false, message: 'مجوز افزودن فاز برای این پروژه موجود نیست.' };
      }
      if (!input.name.trim()) return { ok: false, message: 'نام فاز الزامی است.' };
      const existingCount = phases.filter((p) => p.projectId === input.projectId).length;
      const id = makeId('ph');
      const phase: PmPhase = {
        id,
        workspaceId,
        projectId: input.projectId,
        code: `PH-${String(existingCount + 1).padStart(2, '0')}`,
        name: input.name.trim(),
        description: '',
        orderIndex: existingCount + 1,
        plannedStartDate: input.plannedStartDate,
        plannedEndDate: input.plannedEndDate,
        status: 'not_started',
        gateRequired: input.gateRequired,
        gateApproved: false,
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        pmPhases: [...(prev.pmPhases ?? []), phase],
        pmActivityLogs: [appendLog(input.projectId, 'phase', id, `افزودن فاز «${phase.name}».`), ...(prev.pmActivityLogs ?? [])],
      }));
      pushToast('success', 'فاز جدید اضافه شد', phase.name);
      return { ok: true, message: 'فاز اضافه شد.', id };
    },
    [projects, checkProjectPermission, phases, workspaceId, updateRepo, appendLog, pushToast]
  );

  const addWorkPackage = useCallback(
    (input: { projectId: string; phaseId: string; wbsCode: string; title: string; plannedHours: number; plannedCostToman: number }): MutationOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان بسته کاری الزامی است.' };
      const id = makeId('wp');
      updateRepo((prev) => ({
        ...prev,
        pmWorkPackages: [
          ...(prev.pmWorkPackages ?? []),
          {
            id,
            workspaceId,
            projectId: input.projectId,
            phaseId: input.phaseId,
            wbsCode: input.wbsCode.trim() || '1.1',
            title: input.title.trim(),
            description: '',
            ownerEmployeeId: null,
            ownerName: user.fullName,
            plannedHours: Math.max(1, Number(input.plannedHours) || 8),
            plannedCostToman: Math.max(0, Number(input.plannedCostToman) || 0),
            status: 'not_started',
            createdAt: todayIso(),
          },
        ],
      }));
      pushToast('success', 'بسته کاری WBS ثبت شد', input.title);
      return { ok: true, message: 'بسته کاری ثبت شد.', id };
    },
    [workspaceId, user.fullName, updateRepo, pushToast]
  );

  const addMilestone = useCallback(
    (input: { projectId: string; phaseId: string | null; title: string; targetDate: string; isMandatory: boolean }): MutationOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان مایلستون الزامی است.' };
      const id = makeId('ms');
      const ms: PmMilestone = {
        id,
        workspaceId,
        projectId: input.projectId,
        phaseId: input.phaseId,
        title: input.title.trim(),
        description: '',
        targetDate: input.targetDate,
        actualDate: null,
        status: 'upcoming',
        isMandatory: input.isMandatory,
        ownerName: user.fullName,
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        pmMilestones: [...(prev.pmMilestones ?? []), ms],
        pmActivityLogs: [appendLog(input.projectId, 'milestone', id, `تعریف مایلستون «${ms.title}».`), ...(prev.pmActivityLogs ?? [])],
      }));
      pushToast('success', 'مایلستون ثبت شد', ms.title);
      return { ok: true, message: 'مایلستون ثبت شد.', id };
    },
    [workspaceId, user.fullName, updateRepo, appendLog, pushToast]
  );

  const updateMilestoneStatus = useCallback(
    (milestoneId: string, status: PmMilestoneStatus): MutationOutcome => {
      const ms = milestones.find((m) => m.id === milestoneId);
      if (!ms) return { ok: false, message: 'مایلستون یافت نشد.' };
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        pmMilestones: (prev.pmMilestones ?? []).map((m) =>
          m.id === milestoneId ? { ...m, status, actualDate: status === 'achieved' ? now : m.actualDate } : m
        ),
        pmActivityLogs: [appendLog(ms.projectId, 'milestone', milestoneId, `تغییر وضعیت مایلستون «${ms.title}» به ${status}.`), ...(prev.pmActivityLogs ?? [])],
      }));
      pushToast('success', 'وضعیت مایلستون به‌روزرسانی شد', ms.title);
      return { ok: true, message: 'وضعیت مایلستون ثبت شد.' };
    },
    [milestones, updateRepo, appendLog, pushToast]
  );

  const addDeliverable = useCallback(
    (input: { projectId: string; phaseId: string | null; milestoneId: string | null; title: string; dueDate: string; acceptanceCriteria: string; isMandatoryForClosure: boolean }): MutationOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان تحویل‌شدنی الزامی است.' };
      const count = deliverables.filter((d) => d.projectId === input.projectId).length;
      const id = makeId('dlv');
      const item: PmDeliverable = {
        id,
        workspaceId,
        projectId: input.projectId,
        phaseId: input.phaseId,
        milestoneId: input.milestoneId,
        code: `DLV-${String(count + 1).padStart(2, '0')}`,
        title: input.title.trim(),
        acceptanceCriteria: input.acceptanceCriteria.trim() || 'تأیید رسمی مدیر پروژه و ذی‌نفع',
        ownerName: user.fullName,
        dueDate: input.dueDate,
        status: 'draft',
        isMandatoryForClosure: input.isMandatoryForClosure,
        approvedByName: null,
        approvedAt: null,
        attachmentRef: null,
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        pmDeliverables: [...(prev.pmDeliverables ?? []), item],
        pmActivityLogs: [appendLog(input.projectId, 'deliverable', id, `تعریف تحویل‌شدنی «${item.title}».`), ...(prev.pmActivityLogs ?? [])],
      }));
      pushToast('success', 'تحویل‌شدنی ثبت شد', item.title);
      return { ok: true, message: 'تحویل‌شدنی ثبت شد.', id };
    },
    [deliverables, workspaceId, user.fullName, updateRepo, appendLog, pushToast]
  );

  const updateDeliverableStatus = useCallback(
    (deliverableId: string, status: PmDeliverableStatus): MutationOutcome => {
      const dlv = deliverables.find((d) => d.id === deliverableId);
      if (!dlv) return { ok: false, message: 'تحویل‌شدنی یافت نشد.' };
      const proj = projects.find((p) => p.id === dlv.projectId);
      if ((status === 'approved' || status === 'delivered') && !checkProjectPermission(proj, 'approve_deliverable')) {
        return { ok: false, message: 'نقش فعلی مجوز تأیید نهایی تحویل‌شدنی را ندارد.' };
      }
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        pmDeliverables: (prev.pmDeliverables ?? []).map((d) =>
          d.id === deliverableId
            ? {
                ...d,
                status,
                approvedByName: status === 'approved' || status === 'delivered' ? user.fullName : d.approvedByName,
                approvedAt: status === 'approved' || status === 'delivered' ? now : d.approvedAt,
              }
            : d
        ),
        pmActivityLogs: [appendLog(dlv.projectId, 'deliverable', deliverableId, `وضعیت تحویل‌شدنی «${dlv.title}» به «${status}» تغییر یافت.`), ...(prev.pmActivityLogs ?? [])],
      }));
      pushToast('success', 'وضعیت تحویل‌شدنی ثبت شد', dlv.title);
      return { ok: true, message: 'وضعیت تحویل‌شدنی به‌روزرسانی شد.' };
    },
    [deliverables, projects, checkProjectPermission, user.fullName, updateRepo, appendLog, pushToast]
  );

  /* ==================== Advanced Task Management Mutations ==================== */

  const createTask = useCallback(
    (input: {
      projectId: string | null;
      phaseId?: string | null;
      workPackageId?: string | null;
      parentTaskId?: string | null;
      title: string;
      description?: string;
      taskType?: PmTaskTypeKey;
      priority: PmTaskPriority;
      assigneeEmployeeId: string | null;
      startDate: string;
      dueDate: string;
      estimatedHours: number;
      weight?: number;
      recurrence?: PmRecurrenceFrequency;
    }): MutationOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان وظیفه الزامی است.' };
      if (input.dueDate < input.startDate) {
        return { ok: false, message: 'تاریخ سررسید نمی‌تواند قبل از تاریخ شروع باشد.' };
      }
      const proj = input.projectId ? projects.find((p) => p.id === input.projectId) : null;
      if (proj && !checkProjectPermission(proj, 'manage_tasks')) {
        return { ok: false, message: 'نقش فعلی مجوز ایجاد وظیفه در این پروژه را ندارد.' };
      }
      const id = makeId('tsk');
      if (input.parentTaskId && wouldCreateSubtaskHierarchyCycle(tasks, id, input.parentTaskId)) {
        return { ok: false, message: 'ایجاد حلقه در سلسله‌مراتب زیروظایف مجاز نیست.' };
      }
      const emp = wsEmployees.find((e) => e.id === input.assigneeEmployeeId);
      const assigneeName = emp ? emp.fullName : user.fullName;
      const now = todayIso();
      const code = `${settings.taskCodePrefix}-${String(settings.nextTaskSequence).padStart(3, '0')}`;
      const recurrence = input.recurrence ?? 'none';

      const newTask: PmTask = {
        id,
        workspaceId,
        projectId: input.projectId,
        phaseId: input.phaseId ?? null,
        workPackageId: input.workPackageId ?? null,
        parentTaskId: input.parentTaskId ?? null,
        code,
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        taskType: input.taskType ?? 'task',
        status: 'todo',
        priority: input.priority,
        assigneeEmployeeId: input.assigneeEmployeeId,
        assigneeName,
        reporterName: user.fullName,
        startDate: input.startDate,
        dueDate: input.dueDate,
        completedAt: null,
        estimatedHours: Math.max(0.5, Number(input.estimatedHours) || 4),
        loggedHours: 0,
        weight: Math.max(1, Number(input.weight) || 1),
        checklist: [],
        recurrence,
        nextRecurrenceDate: computeNextRecurrenceDate(input.dueDate, recurrence),
        constraintType: 'asap',
        constraintDate: null,
        tags: input.projectId ? [] : ['وظیفه مستقل'],
        customFieldValues: {},
        history: [{ id: makeId('th'), timestamp: now, actorName: user.fullName, action: 'ایجاد وظیفه', toValue: 'در صف انجام' }],
        createdAt: now,
        updatedAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        pmTasks: [newTask, ...(prev.pmTasks ?? [])],
        pmSettingsConfigs: (prev.pmSettingsConfigs ?? []).map((s) =>
          s.workspaceId === workspaceId
            ? { ...s, nextTaskSequence: s.nextTaskSequence + 1, updatedAt: now }
            : s
        ),
        pmActivityLogs: [appendLog(input.projectId, 'task', id, `ایجاد وظیفه ${code}: «${newTask.title}».`), ...(prev.pmActivityLogs ?? [])],
      }));
      pushToast('success', 'وظیفه ایجاد شد', `${code} — ${newTask.title}`);
      return { ok: true, message: 'وظیفه ایجاد شد.', id };
    },
    [projects, checkProjectPermission, tasks, wsEmployees, user.fullName, settings, workspaceId, updateRepo, appendLog, pushToast]
  );

  const updateTaskStatus = useCallback(
    (taskId: string, nextStatus: PmTaskStatus): MutationOutcome => {
      const task = tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, message: 'وظیفه یافت نشد.' };
      const proj = task.projectId ? projects.find((p) => p.id === task.projectId) : null;
      if (proj && !checkProjectPermission(proj, 'manage_tasks')) {
        return { ok: false, message: 'نقش فعلی مجوز تغییر وضعیت وظیفه را ندارد.' };
      }
      if (nextStatus === 'done') {
        const depCheck = canCompleteTaskWithDependencies(task, tasks, taskDependencies);
        if (!depCheck.ok) {
          pushToast('warning', 'وابستگی پیش‌نیاز تکمیل نشده', `ابتدا باید تکمیل شود: ${depCheck.blockingTitles.join('، ')}`);
          return { ok: false, message: `پیش‌نیازهای تکمیل‌نشده: ${depCheck.blockingTitles.join('، ')}` };
        }
      }
      const now = todayIso();
      let spawnedRecurringTask: PmTask | null = null;
      if (nextStatus === 'done' && task.recurrence !== 'none') {
        const nextDue = computeNextRecurrenceDate(task.dueDate, task.recurrence) ?? addDaysIso(now, 7);
        const dur = Math.max(1, Math.round((new Date(task.dueDate).getTime() - new Date(task.startDate).getTime()) / 86_400_000));
        spawnedRecurringTask = {
          ...task,
          id: makeId('tsk'),
          code: `${settings.taskCodePrefix}-${String(settings.nextTaskSequence).padStart(3, '0')}`,
          status: 'todo',
          startDate: addDaysIso(nextDue, -dur),
          dueDate: nextDue,
          completedAt: null,
          loggedHours: 0,
          checklist: task.checklist.map((c) => ({ ...c, id: makeId('chk'), isDone: false })),
          nextRecurrenceDate: computeNextRecurrenceDate(nextDue, task.recurrence),
          history: [{ id: makeId('th'), timestamp: now, actorName: user.fullName, action: 'تولید خودکار دوره بعدی وظیفه تکرارشونده' }],
          createdAt: now,
          updatedAt: now,
        };
      }

      updateRepo((prev) => ({
        ...prev,
        pmTasks: [
          ...(spawnedRecurringTask ? [spawnedRecurringTask] : []),
          ...(prev.pmTasks ?? []).map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  status: nextStatus,
                  completedAt: nextStatus === 'done' ? now : t.completedAt,
                  updatedAt: now,
                  history: [
                    {
                      id: makeId('th'),
                      timestamp: now,
                      actorName: user.fullName,
                      action: 'تغییر وضعیت وظیفه',
                      fromValue: t.status,
                      toValue: nextStatus,
                    },
                    ...t.history,
                  ],
                }
              : t
          ),
        ],
        pmSettingsConfigs: spawnedRecurringTask
          ? (prev.pmSettingsConfigs ?? []).map((s) =>
              s.workspaceId === workspaceId ? { ...s, nextTaskSequence: s.nextTaskSequence + 1 } : s
            )
          : prev.pmSettingsConfigs,
        pmActivityLogs: [
          appendLog(task.projectId, 'task', taskId, `وضعیت وظیفه ${task.code} به «${nextStatus}» تغییر یافت.`),
          ...(prev.pmActivityLogs ?? []),
        ],
      }));
      pushToast(
        'success',
        'وضعیت وظیفه ذخیره شد',
        spawnedRecurringTask ? `دوره بعدی وظیفه تکرارشونده (${spawnedRecurringTask.code}) نیز ایجاد شد.` : task.title
      );
      return { ok: true, message: 'وضعیت وظیفه به‌روزرسانی شد.' };
    },
    [tasks, projects, checkProjectPermission, taskDependencies, settings, user.fullName, workspaceId, updateRepo, appendLog, pushToast]
  );

  const bulkUpdateTasks = useCallback(
    (taskIds: string[], patch: { status?: PmTaskStatus; priority?: PmTaskPriority; assigneeEmployeeId?: string | null }): MutationOutcome => {
      if (taskIds.length === 0) return { ok: false, message: 'هیچ وظیفه‌ای انتخاب نشده است.' };
      const now = todayIso();
      const emp = patch.assigneeEmployeeId ? wsEmployees.find((e) => e.id === patch.assigneeEmployeeId) : null;
      const idSet = new Set(taskIds);

      updateRepo((prev) => ({
        ...prev,
        pmTasks: (prev.pmTasks ?? []).map((t) => {
          if (!idSet.has(t.id)) return t;
          return {
            ...t,
            status: patch.status ?? t.status,
            priority: patch.priority ?? t.priority,
            assigneeEmployeeId: patch.assigneeEmployeeId !== undefined ? patch.assigneeEmployeeId : t.assigneeEmployeeId,
            assigneeName: emp ? emp.fullName : t.assigneeName,
            completedAt: patch.status === 'done' ? now : t.completedAt,
            updatedAt: now,
            history: [
              { id: makeId('th'), timestamp: now, actorName: user.fullName, action: 'ویرایش گروهی وظایف' },
              ...t.history,
            ],
          };
        }),
      }));
      pushToast('success', 'ویرایش گروهی انجام شد', `${taskIds.length} وظیفه به‌روزرسانی شدند.`);
      return { ok: true, message: 'ویرایش گروهی انجام شد.' };
    },
    [wsEmployees, user.fullName, updateRepo, pushToast]
  );

  const toggleTaskChecklistItem = useCallback(
    (taskId: string, itemId: string) => {
      updateRepo((prev) => ({
        ...prev,
        pmTasks: (prev.pmTasks ?? []).map((t) =>
          t.id === taskId
            ? {
                ...t,
                checklist: t.checklist.map((c) => (c.id === itemId ? { ...c, isDone: !c.isDone } : c)),
                updatedAt: todayIso(),
              }
            : t
        ),
      }));
    },
    [updateRepo]
  );

  const addTaskChecklistItem = useCallback(
    (taskId: string, title: string) => {
      if (!title.trim()) return;
      updateRepo((prev) => ({
        ...prev,
        pmTasks: (prev.pmTasks ?? []).map((t) =>
          t.id === taskId
            ? {
                ...t,
                checklist: [...t.checklist, { id: makeId('chk'), title: title.trim(), isDone: false }],
                updatedAt: todayIso(),
              }
            : t
        ),
      }));
    },
    [updateRepo]
  );

  const addTaskDependency = useCallback(
    (input: { projectId: string | null; predecessorTaskId: string; successorTaskId: string; dependencyType: PmDependencyType; lagDays: number }): MutationOutcome => {
      if (wouldCreateTaskDependencyCycle(taskDependencies, input.predecessorTaskId, input.successorTaskId)) {
        pushToast('warning', 'وابستگی چرخه‌ای مسدود شد', 'ایجاد حلقه در وابستگی وظایف غیرمجاز است.');
        return { ok: false, message: 'این وابستگی باعث ایجاد چرخه (Cycle) در زمان‌بندی می‌شود.' };
      }
      const duplicate = taskDependencies.some(
        (d) => d.predecessorTaskId === input.predecessorTaskId && d.successorTaskId === input.successorTaskId
      );
      if (duplicate) return { ok: false, message: 'این وابستگی قبلاً ثبت شده است.' };

      const id = makeId('tdep');
      updateRepo((prev) => ({
        ...prev,
        pmTaskDependencies: [
          ...(prev.pmTaskDependencies ?? []),
          {
            id,
            workspaceId,
            projectId: input.projectId,
            predecessorTaskId: input.predecessorTaskId,
            successorTaskId: input.successorTaskId,
            dependencyType: input.dependencyType,
            lagDays: Number(input.lagDays) || 0,
            createdAt: todayIso(),
          },
        ],
        pmActivityLogs: [
          appendLog(input.projectId, 'task', id, `ثبت وابستگی زمان‌بندی (${input.dependencyType}).`),
          ...(prev.pmActivityLogs ?? []),
        ],
      }));
      pushToast('success', 'وابستگی وظیفه ثبت شد', `نوع ${input.dependencyType}`);
      return { ok: true, message: 'وابستگی ثبت شد.', id };
    },
    [taskDependencies, workspaceId, updateRepo, appendLog, pushToast]
  );

  const removeTaskDependency = useCallback(
    (depId: string) => {
      updateRepo((prev) => ({
        ...prev,
        pmTaskDependencies: (prev.pmTaskDependencies ?? []).filter((d) => d.id !== depId),
      }));
      pushToast('info', 'وابستگی حذف شد', '');
    },
    [updateRepo, pushToast]
  );

  const updateTaskScheduleDates = useCallback(
    (taskId: string, startDate: string, dueDate: string, constraintType?: PmTask['constraintType'], constraintDate?: string | null): MutationOutcome => {
      if (dueDate < startDate) return { ok: false, message: 'تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.' };
      updateRepo((prev) => ({
        ...prev,
        pmTasks: (prev.pmTasks ?? []).map((t) =>
          t.id === taskId
            ? {
                ...t,
                startDate,
                dueDate,
                constraintType: constraintType ?? t.constraintType,
                constraintDate: constraintDate !== undefined ? constraintDate : t.constraintDate,
                updatedAt: todayIso(),
              }
            : t
        ),
      }));
      pushToast('success', 'برنامه زمانی وظیفه به‌روزرسانی شد', '');
      return { ok: true, message: 'زمان‌بندی وظیفه ذخیره شد.' };
    },
    [updateRepo, pushToast]
  );

  /* ==================== Team, Resources & Deduplicated Time Tracking (HRM Sync) ==================== */

  const addProjectMember = useCallback(
    (input: {
      projectId: string;
      employeeId: string | null;
      displayName: string;
      jobTitle: string;
      projectRole: ProjectMemberRole;
      allocationPercent: number;
      capacityHoursPerWeek: number;
      hourlyCostRateToman: number;
    }): MutationOutcome => {
      const proj = projects.find((p) => p.id === input.projectId);
      if (!proj || !checkProjectPermission(proj, 'manage_members')) {
        return { ok: false, message: 'مجوز افزودن عضو به تیم پروژه موجود نیست.' };
      }
      const emp = wsEmployees.find((e) => e.id === input.employeeId);
      const name = emp ? emp.fullName : input.displayName.trim();
      if (!name) return { ok: false, message: 'نام عضو الزامی است.' };
      const id = makeId('pmem');
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        pmProjectMembers: [
          ...(prev.pmProjectMembers ?? []),
          {
            id,
            workspaceId,
            projectId: input.projectId,
            employeeId: input.employeeId,
            userId: emp?.linkedUserId ?? null,
            displayName: name,
            jobTitle: input.jobTitle.trim() || 'عضو پروژه',
            projectRole: input.projectRole,
            allocationPercent: Math.min(100, Math.max(5, Number(input.allocationPercent) || 50)),
            capacityHoursPerWeek: Math.max(4, Number(input.capacityHoursPerWeek) || settings.defaultWeeklyCapacityHours),
            hourlyCostRateToman: Math.max(0, Number(input.hourlyCostRateToman) || 350_000),
            startDate: now,
            endDate: null,
            isActive: true,
            createdAt: now,
          },
        ],
        pmActivityLogs: [appendLog(input.projectId, 'resource', id, `افزودن «${name}» به تیم پروژه با نقش ${input.projectRole}.`), ...(prev.pmActivityLogs ?? [])],
      }));
      pushToast('success', 'عضو تیم اضافه شد', name);
      return { ok: true, message: 'عضو به تیم پروژه اضافه شد.', id };
    },
    [projects, checkProjectPermission, wsEmployees, workspaceId, settings.defaultWeeklyCapacityHours, updateRepo, appendLog, pushToast]
  );

  const logTimeEntry = useCallback(
    (input: {
      projectId: string | null;
      taskId: string | null;
      employeeId: string | null;
      date: string;
      durationMinutes: number;
      billable: boolean;
      description: string;
      source?: 'manual' | 'timer';
      syncToHrm?: boolean;
    }): MutationOutcome => {
      if (!input.durationMinutes || input.durationMinutes <= 0) {
        return { ok: false, message: 'مدت زمان کارکرد باید بزرگ‌تر از صفر دقیقه باشد.' };
      }
      const emp = wsEmployees.find((e) => e.id === input.employeeId) ?? wsEmployees[0] ?? null;
      const memberName = emp ? emp.fullName : user.fullName;
      const now = todayIso();
      const entryId = makeId('pmte');
      const shouldSyncHrm = (input.syncToHrm ?? settings.autoSyncTimeToHrm) && Boolean(emp);
      let linkedHrmId: string | null = null;
      let newHrmTimesheet: typeof repo.hrmTimesheetEntries[number] | null = null;

      if (shouldSyncHrm && emp) {
        const projRef = input.projectId || 'WORKSPACE-STANDALONE';
        const existingDup = hasDuplicateHrmTimesheet(repo.hrmTimesheetEntries ?? [], {
          employeeId: emp.id,
          date: input.date,
          projectRef: projRef,
          taskRef: input.taskId,
          durationMinutes: Math.round(input.durationMinutes),
          summary: input.description || 'ثبت زمان از ماژول پروژه‌ها',
        });
        if (existingDup) {
          linkedHrmId = existingDup.id;
        } else {
          linkedHrmId = makeId('ts-pm');
          newHrmTimesheet = {
            id: linkedHrmId,
            workspaceId,
            employeeId: emp.id,
            date: input.date,
            projectRef: projRef,
            taskRef: input.taskId,
            durationMinutes: Math.round(input.durationMinutes),
            billableFlag: input.billable,
            summary: input.description.trim() || 'ثبت زمان از ماژول مدیریت پروژه',
            status: 'submitted',
            createdAt: now,
            updatedAt: now,
          };
        }
      }

      const entry: PmTimeEntry = {
        id: entryId,
        workspaceId,
        projectId: input.projectId,
        taskId: input.taskId,
        employeeId: emp?.id ?? null,
        memberName,
        date: input.date,
        durationMinutes: Math.round(input.durationMinutes),
        billable: input.billable,
        description: input.description.trim() || 'کار اجرایی روی وظیفه',
        source: input.source ?? 'manual',
        linkedHrmTimesheetEntryId: linkedHrmId,
        createdAt: now,
      };

      const addedHours = Math.round((entry.durationMinutes / 60) * 100) / 100;
      updateRepo((prev) => ({
        ...prev,
        pmTimeEntries: [entry, ...(prev.pmTimeEntries ?? [])],
        hrmTimesheetEntries: newHrmTimesheet
          ? [newHrmTimesheet, ...(prev.hrmTimesheetEntries ?? [])]
          : prev.hrmTimesheetEntries,
        pmTasks: input.taskId
          ? (prev.pmTasks ?? []).map((t) =>
              t.id === input.taskId
                ? { ...t, loggedHours: Math.round((t.loggedHours + addedHours) * 10) / 10, updatedAt: now }
                : t
            )
          : prev.pmTasks,
        pmActivityLogs: [
          appendLog(
            input.projectId,
            'time',
            entryId,
            `ثبت ${entry.durationMinutes} دقیقه کارکرد توسط ${memberName}${newHrmTimesheet ? ' (همگام‌سازی بدون تکرار با HRM)' : ''}.`
          ),
          ...(prev.pmActivityLogs ?? []),
        ],
      }));
      pushToast('success', 'زمان کارکرد ثبت شد', `${entry.durationMinutes} دقیقه${newHrmTimesheet ? ' + همگام با تایم‌شیت HRM' : ''}`);
      return { ok: true, message: 'زمان ثبت شد.', id: entryId };
    },
    [wsEmployees, user.fullName, settings.autoSyncTimeToHrm, repo.hrmTimesheetEntries, workspaceId, updateRepo, appendLog, pushToast]
  );

  const startTimer = useCallback(
    (input: { projectId: string | null; taskId: string | null; taskTitle: string; employeeId?: string | null }) => {
      const emp = wsEmployees.find((e) => e.id === input.employeeId) ?? wsEmployees.find((e) => e.linkedUserId === user.id) ?? wsEmployees[0] ?? null;
      const timer: PmActiveTimer = {
        id: makeId('tmr'),
        workspaceId,
        projectId: input.projectId,
        taskId: input.taskId,
        taskTitle: input.taskTitle,
        employeeId: emp?.id ?? null,
        memberName: emp?.fullName ?? user.fullName,
        startedAtIso: new Date().toISOString(),
        notes: '',
      };
      updateRepo((prev) => ({
        ...prev,
        pmActiveTimers: [timer, ...(prev.pmActiveTimers ?? []).filter((t) => t.workspaceId !== workspaceId)],
      }));
      pushToast('info', 'زمان‌سنج زنده فعال شد', input.taskTitle);
    },
    [wsEmployees, user, workspaceId, updateRepo, pushToast]
  );

  const stopTimerAndLog = useCallback(
    (timerId: string, overrideMinutes?: number) => {
      const timer = activeTimers.find((t) => t.id === timerId);
      if (!timer) return;
      const elapsedMs = Date.now() - new Date(timer.startedAtIso).getTime();
      const minutes = overrideMinutes ?? Math.max(15, Math.round(elapsedMs / 60_000));
      updateRepo((prev) => ({
        ...prev,
        pmActiveTimers: (prev.pmActiveTimers ?? []).filter((t) => t.id !== timerId),
      }));
      logTimeEntry({
        projectId: timer.projectId,
        taskId: timer.taskId,
        employeeId: timer.employeeId,
        date: todayIso(),
        durationMinutes: minutes,
        billable: true,
        description: `ثبت خودکار از زمان‌سنج زنده برای «${timer.taskTitle}»`,
        source: 'timer',
        syncToHrm: settings.autoSyncTimeToHrm,
      });
    },
    [activeTimers, updateRepo, logTimeEntry, settings.autoSyncTimeToHrm]
  );

  /* ==================== Baselines ==================== */

  const captureProjectBaseline = useCallback(
    (projectId: string, name: string, notes: string): MutationOutcome => {
      const proj = projects.find((p) => p.id === projectId);
      if (!proj) return { ok: false, message: 'پروژه یافت نشد.' };
      if (!checkProjectPermission(proj, 'capture_baseline')) {
        return { ok: false, message: 'نقش فعلی مجوز ثبت خط مبنا (Baseline) را ندارد.' };
      }
      const existingCount = baselines.filter((b) => b.projectId === projectId).length;
      const id = makeId('bsl');
      const now = todayIso();
      const snapshot = createImmutableBaselineSnapshot({
        id,
        project: proj,
        tasks: tasks.filter((t) => t.projectId === projectId),
        milestones: milestones.filter((m) => m.projectId === projectId),
        versionNumber: existingCount + 1,
        name: name.trim() || `خط مبنای نسخه ${existingCount + 1}.0`,
        notes: notes.trim(),
        capturedByName: user.fullName,
        capturedAt: now,
        progressPercentAtCapture: projectProgressMap.get(projectId) ?? 0,
      });
      updateRepo((prev) => ({
        ...prev,
        pmBaselines: [snapshot, ...(prev.pmBaselines ?? [])],
        pmActivityLogs: [
          appendLog(projectId, 'baseline', id, `ثبت خط مبنای غیرقابل تغییر «${snapshot.name}».`),
          ...(prev.pmActivityLogs ?? []),
        ],
      }));
      pushToast('success', 'خط مبنای پروژه ثبت شد', snapshot.name);
      return { ok: true, message: 'خط مبنا ثبت شد.', id };
    },
    [projects, checkProjectPermission, baselines, tasks, milestones, user.fullName, projectProgressMap, updateRepo, appendLog, pushToast]
  );

  const getBaselineComparison = useCallback(
    (baselineId: string): BaselineComparisonReport | null => {
      const bsl = baselines.find((b) => b.id === baselineId);
      if (!bsl) return null;
      const proj = projects.find((p) => p.id === bsl.projectId);
      if (!proj) return null;
      const pTasks = tasks.filter((t) => t.projectId === proj.id);
      const currentEffort = pTasks.reduce((s, t) => s + Math.max(t.estimatedHours, t.loggedHours), 0);
      return compareBaselineWithCurrent(bsl, proj, pTasks, currentEffort);
    },
    [baselines, projects, tasks]
  );

  /* ==================== Risks, Issues, Decisions, Change Requests ==================== */

  const addRisk = useCallback(
    (input: {
      projectId: string;
      title: string;
      category: PmRisk['category'];
      likelihood: PmRiskLikelihood;
      impact: PmRiskImpact;
      mitigationPlan: string;
      ownerName?: string;
    }): MutationOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان ریسک الزامی است.' };
      const count = risks.filter((r) => r.projectId === input.projectId).length;
      const id = makeId('rsk');
      const now = todayIso();
      const risk: PmRisk = {
        id,
        workspaceId,
        projectId: input.projectId,
        code: `RSK-${String(count + 1).padStart(2, '0')}`,
        title: input.title.trim(),
        category: input.category,
        likelihood: input.likelihood,
        impact: input.impact,
        score: input.likelihood * input.impact,
        status: 'identified',
        ownerName: input.ownerName?.trim() || user.fullName,
        mitigationPlan: input.mitigationPlan.trim() || 'پایش و برنامه کاهش اثر',
        contingencyPlan: '',
        dueDate: null,
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        pmRisks: [risk, ...(prev.pmRisks ?? [])],
        pmActivityLogs: [appendLog(input.projectId, 'risk', id, `ثبت ریسک ${risk.code} (امتیاز ${risk.score}): ${risk.title}`), ...(prev.pmActivityLogs ?? [])],
      }));
      pushToast('success', 'ریسک جدید ثبت شد', `${risk.code} — امتیاز ${risk.score}`);
      return { ok: true, message: 'ریسک ثبت شد.', id };
    },
    [risks, workspaceId, user.fullName, updateRepo, appendLog, pushToast]
  );

  const updateRiskStatus = useCallback(
    (riskId: string, status: PmRiskStatus) => {
      updateRepo((prev) => ({
        ...prev,
        pmRisks: (prev.pmRisks ?? []).map((r) =>
          r.id === riskId ? { ...r, status, updatedAt: todayIso() } : r
        ),
      }));
      pushToast('success', 'وضعیت ریسک به‌روزرسانی شد', '');
    },
    [updateRepo, pushToast]
  );

  const addIssue = useCallback(
    (input: {
      projectId: string;
      linkedTaskId?: string | null;
      title: string;
      description: string;
      severity: PmIssueSeverity;
      isBlocker: boolean;
    }): MutationOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان مسئله الزامی است.' };
      const count = issues.filter((i) => i.projectId === input.projectId).length;
      const id = makeId('iss');
      const now = todayIso();
      const item: PmIssue = {
        id,
        workspaceId,
        projectId: input.projectId,
        linkedTaskId: input.linkedTaskId ?? null,
        code: `ISS-${String(count + 1).padStart(2, '0')}`,
        title: input.title.trim(),
        description: input.description.trim(),
        severity: input.severity,
        isBlocker: input.isBlocker,
        status: 'open',
        ownerName: user.fullName,
        resolutionNotes: '',
        reportedAt: now,
        resolvedAt: null,
      };
      updateRepo((prev) => ({
        ...prev,
        pmIssues: [item, ...(prev.pmIssues ?? [])],
        pmActivityLogs: [appendLog(input.projectId, 'issue', id, `ثبت مسئله ${item.code}${item.isBlocker ? ' (مانع اجرایی)' : ''}: ${item.title}`), ...(prev.pmActivityLogs ?? [])],
      }));
      pushToast('warning', 'مسئله جدید ثبت شد', item.title);
      return { ok: true, message: 'مسئله ثبت شد.', id };
    },
    [issues, workspaceId, user.fullName, updateRepo, appendLog, pushToast]
  );

  const updateIssueStatus = useCallback(
    (issueId: string, status: PmIssueStatus, resolutionNotes?: string) => {
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        pmIssues: (prev.pmIssues ?? []).map((i) =>
          i.id === issueId
            ? {
                ...i,
                status,
                resolutionNotes: resolutionNotes !== undefined ? resolutionNotes : i.resolutionNotes,
                resolvedAt: status === 'resolved' || status === 'closed' ? now : i.resolvedAt,
              }
            : i
        ),
      }));
      pushToast('success', 'وضعیت مسئله به‌روزرسانی شد', '');
    },
    [updateRepo, pushToast]
  );

  const addDecision = useCallback(
    (input: { projectId: string; title: string; rationale: string; impactSummary: string }): MutationOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان تصمیم الزامی است.' };
      const count = decisions.filter((d) => d.projectId === input.projectId).length;
      const id = makeId('dec');
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        pmDecisions: [
          {
            id,
            workspaceId,
            projectId: input.projectId,
            code: `DEC-${String(count + 1).padStart(2, '0')}`,
            title: input.title.trim(),
            rationale: input.rationale.trim(),
            impactSummary: input.impactSummary.trim(),
            decidedByName: user.fullName,
            status: 'approved',
            decidedAt: now,
          },
          ...(prev.pmDecisions ?? []),
        ],
        pmActivityLogs: [appendLog(input.projectId, 'decision', id, `ثبت تصمیم پروژه: ${input.title.trim()}`), ...(prev.pmActivityLogs ?? [])],
      }));
      pushToast('success', 'تصمیم پروژه ثبت شد', input.title);
      return { ok: true, message: 'تصمیم ثبت شد.', id };
    },
    [decisions, workspaceId, user.fullName, updateRepo, appendLog, pushToast]
  );

  const submitChangeRequest = useCallback(
    (input: {
      projectId: string;
      title: string;
      description: string;
      justification: string;
      scopeImpact: string;
      scheduleImpactDays: number;
      budgetImpactToman: number;
      effortImpactHours: number;
    }): MutationOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان درخواست تغییر الزامی است.' };
      const id = makeId('cr');
      const now = todayIso();
      const code = `${settings.crCodePrefix}-${String(settings.nextCrSequence).padStart(3, '0')}`;
      let wfInstanceId: string | null = null;

      // Real Workflows integration: emit trigger if configured
      if (settings.requireWorkflowForChangeRequests) {
        try {
          const wfRes = emitCrossModuleTrigger({
            sourceModule: 'projects',
            sourceEvent: 'project_change_request_submitted',
            sourceEntityType: 'change_request',
            sourceEntityId: id,
            sourceEntityLabel: `${code} — ${input.title.trim()}`,
            triggerEventId: `pm-cr-${id}`,
            variables: {
              projectId: input.projectId,
              scheduleImpactDays: input.scheduleImpactDays,
              budgetImpactToman: input.budgetImpactToman,
            },
          });
          if (wfRes.ok && wfRes.id) {
            wfInstanceId = wfRes.id;
          }
        } catch {
          // Non-blocking if no active workflow definition listens to this trigger
        }
      }

      const cr: PmChangeRequest = {
        id,
        workspaceId,
        projectId: input.projectId,
        code,
        title: input.title.trim(),
        description: input.description.trim(),
        justification: input.justification.trim(),
        requestedByName: user.fullName,
        scopeImpact: input.scopeImpact.trim(),
        scheduleImpactDays: Number(input.scheduleImpactDays) || 0,
        budgetImpactToman: Number(input.budgetImpactToman) || 0,
        effortImpactHours: Number(input.effortImpactHours) || 0,
        status: 'submitted',
        workflowInstanceId: wfInstanceId,
        reviewedByName: null,
        reviewedAt: null,
        reviewNote: '',
        history: [
          {
            id: makeId('crh'),
            timestamp: now,
            actorName: user.fullName,
            fromStatus: 'draft',
            toStatus: 'submitted',
            comment: 'ثبت رسمی درخواست تغییر و ارسال برای تصمیم‌گیری.',
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        pmChangeRequests: [cr, ...(prev.pmChangeRequests ?? [])],
        pmSettingsConfigs: (prev.pmSettingsConfigs ?? []).map((s) =>
          s.workspaceId === workspaceId ? { ...s, nextCrSequence: s.nextCrSequence + 1 } : s
        ),
        pmActivityLogs: [
          appendLog(input.projectId, 'change_request', id, `ثبت درخواست تغییر ${code}: ${cr.title}`),
          ...(prev.pmActivityLogs ?? []),
        ],
      }));
      pushToast('success', 'درخواست تغییر ثبت شد', `${code} — ${cr.title}`);
      return { ok: true, message: 'درخواست تغییر ثبت شد.', id };
    },
    [settings, emitCrossModuleTrigger, workspaceId, user.fullName, updateRepo, appendLog, pushToast]
  );

  const decideChangeRequest = useCallback(
    (crId: string, decision: 'approved' | 'rejected', reviewNote: string, applyImpactToProject = true): MutationOutcome => {
      const cr = changeRequests.find((c) => c.id === crId);
      if (!cr) return { ok: false, message: 'درخواست تغییر یافت نشد.' };
      const proj = projects.find((p) => p.id === cr.projectId);
      if (!checkProjectPermission(proj, 'approve_change_request')) {
        return { ok: false, message: 'نقش فعلی مجوز تصویب یا رد درخواست تغییر را ندارد.' };
      }
      const now = todayIso();
      const nextStatus: PmChangeRequestStatus = decision === 'approved' && applyImpactToProject ? 'implemented' : decision;

      updateRepo((prev) => ({
        ...prev,
        pmChangeRequests: (prev.pmChangeRequests ?? []).map((c) =>
          c.id === crId
            ? {
                ...c,
                status: nextStatus,
                reviewedByName: user.fullName,
                reviewedAt: now,
                reviewNote: reviewNote.trim(),
                updatedAt: now,
                history: [
                  ...c.history,
                  {
                    id: makeId('crh'),
                    timestamp: now,
                    actorName: user.fullName,
                    fromStatus: c.status,
                    toStatus: nextStatus,
                    comment: reviewNote.trim() || (decision === 'approved' ? 'تأیید و اعمال اثر در برنامه پروژه' : 'رد درخواست تغییر'),
                  },
                ],
              }
            : c
        ),
        pmProjects:
          decision === 'approved' && applyImpactToProject
            ? (prev.pmProjects ?? []).map((p) =>
                p.id === cr.projectId
                  ? {
                      ...p,
                      plannedEndDate:
                        cr.scheduleImpactDays !== 0
                          ? addDaysIso(p.plannedEndDate, cr.scheduleImpactDays)
                          : p.plannedEndDate,
                      forecastCostToman: Math.max(0, p.forecastCostToman + cr.budgetImpactToman),
                      plannedEffortHours: Math.max(1, p.plannedEffortHours + cr.effortImpactHours),
                      updatedAt: now,
                    }
                  : p
              )
            : prev.pmProjects,
        pmActivityLogs: [
          appendLog(
            cr.projectId,
            'change_request',
            crId,
            `${decision === 'approved' ? 'تأیید و اعمال' : 'رد'} درخواست تغییر ${cr.code}${
              decision === 'approved' && applyImpactToProject
                ? ` (اثر زمان: ${cr.scheduleImpactDays}+ روز، اثر پیش‌بینی هزینه: ${cr.budgetImpactToman.toLocaleString()} تومان)`
                : ''
            }.`
          ),
          ...(prev.pmActivityLogs ?? []),
        ],
      }));
      pushToast(decision === 'approved' ? 'success' : 'info', decision === 'approved' ? 'درخواست تغییر تأیید و اعمال شد' : 'درخواست تغییر رد شد', cr.code);
      return { ok: true, message: 'تصمیم درخواست تغییر ثبت شد.' };
    },
    [changeRequests, projects, checkProjectPermission, user.fullName, updateRepo, appendLog, pushToast]
  );

  /* ==================== Collaboration, Views & Administration ==================== */

  const addComment = useCallback(
    (input: { projectId: string | null; taskId: string | null; body: string }): MutationOutcome => {
      if (!input.body.trim()) return { ok: false, message: 'متن دیدگاه خالی است.' };
      const commentId = makeId('pmcmt');
      const now = todayIso();
      // Extract local @mentions (e.g. @نیما or @سارا)
      const mentionedNames = Array.from(
        new Set(
          (input.body.match(/@([\u0600-\u06FFa-zA-Z0-9_]+)/g) ?? []).map((m) => m.slice(1))
        )
      );
      const newMentions = mentionedNames.map((name) => ({
        id: makeId('pmmnt'),
        workspaceId,
        projectId: input.projectId,
        taskId: input.taskId,
        commentId,
        mentionedName: name,
        authorName: user.fullName,
        excerpt: input.body.slice(0, 80),
        isRead: false,
        createdAt: now,
      }));
      updateRepo((prev) => ({
        ...prev,
        pmComments: [
          {
            id: commentId,
            workspaceId,
            projectId: input.projectId,
            taskId: input.taskId,
            authorName: user.fullName,
            body: input.body.trim(),
            mentionedNames,
            createdAt: now,
          },
          ...(prev.pmComments ?? []),
        ],
        pmMentions: [...newMentions, ...(prev.pmMentions ?? [])],
      }));
      pushToast('success', 'دیدگاه ثبت شد', mentionedNames.length > 0 ? `${mentionedNames.length} اشاره محلی (@mention) ثبت شد.` : '');
      return { ok: true, message: 'دیدگاه ثبت شد.', id: commentId };
    },
    [workspaceId, user.fullName, updateRepo, pushToast]
  );

  const addAttachmentMeta = useCallback(
    (input: { projectId: string | null; taskId: string | null; fileName: string; sizeLabel: string; damRefCode: string }): MutationOutcome => {
      if (!input.fileName.trim()) return { ok: false, message: 'نام فایل الزامی است.' };
      const id = makeId('pmatt');
      updateRepo((prev) => ({
        ...prev,
        pmAttachments: [
          {
            id,
            workspaceId,
            projectId: input.projectId,
            taskId: input.taskId,
            fileName: input.fileName.trim(),
            mimeType: 'application/octet-stream',
            sizeLabel: input.sizeLabel.trim() || '1.0 MB',
            damRefCode: input.damRefCode.trim() || `DAM-PM-${Math.floor(100 + Math.random() * 899)}`,
            uploadedByName: user.fullName,
            uploadedAt: todayIso(),
          },
          ...(prev.pmAttachments ?? []),
        ],
      }));
      pushToast('success', 'پیوست DAM متصل شد', input.fileName);
      return { ok: true, message: 'پیوست ثبت شد.', id };
    },
    [workspaceId, user.fullName, updateRepo, pushToast]
  );

  const addMeetingRef = useCallback(
    (input: { projectId: string; title: string; meetingDate: string; attendeesText: string; decisionsSummary: string; notes: string }): MutationOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان جلسه الزامی است.' };
      const id = makeId('pmmtg');
      updateRepo((prev) => ({
        ...prev,
        pmMeetings: [
          {
            id,
            workspaceId,
            projectId: input.projectId,
            title: input.title.trim(),
            meetingDate: input.meetingDate,
            attendees: input.attendeesText.split('،').map((x) => x.trim()).filter(Boolean),
            decisionsSummary: input.decisionsSummary.trim(),
            notes: input.notes.trim(),
            createdAt: todayIso(),
          },
          ...(prev.pmMeetings ?? []),
        ],
      }));
      pushToast('success', 'صورتجلسه پروژه ثبت شد', input.title);
      return { ok: true, message: 'جلسه ثبت شد.', id };
    },
    [workspaceId, updateRepo, pushToast]
  );

  const saveTaskView = useCallback(
    (input: Omit<PmSavedView, 'id' | 'workspaceId' | 'createdByName' | 'createdAt'>): MutationOutcome => {
      if (!input.name.trim()) return { ok: false, message: 'نام نمای ذخیره‌شده الزامی است.' };
      const id = makeId('pmsv');
      updateRepo((prev) => ({
        ...prev,
        pmSavedViews: [
          { ...input, id, workspaceId, createdByName: user.fullName, createdAt: todayIso() },
          ...(prev.pmSavedViews ?? []),
        ],
      }));
      pushToast('success', 'نمای کاری ذخیره شد', input.name);
      return { ok: true, message: 'نمای کاری ذخیره شد.', id };
    },
    [workspaceId, user.fullName, updateRepo, pushToast]
  );

  const deleteSavedView = useCallback(
    (viewId: string) => {
      updateRepo((prev) => ({
        ...prev,
        pmSavedViews: (prev.pmSavedViews ?? []).filter((v) => v.id !== viewId),
      }));
    },
    [updateRepo]
  );

  const addCustomField = useCallback(
    (input: { entityTarget: 'project' | 'task'; key: string; label: string; fieldType: PmCustomFieldDef['fieldType']; optionsText?: string }): MutationOutcome => {
      if (!input.key.trim() || !input.label.trim()) return { ok: false, message: 'کلید و برچسب فیلد الزامی است.' };
      const id = makeId('pmcf');
      updateRepo((prev) => ({
        ...prev,
        pmCustomFields: [
          ...(prev.pmCustomFields ?? []),
          {
            id,
            workspaceId,
            entityTarget: input.entityTarget,
            key: input.key.trim(),
            label: input.label.trim(),
            fieldType: input.fieldType,
            options: input.optionsText ? input.optionsText.split('،').map((x) => x.trim()).filter(Boolean) : undefined,
            required: false,
            isActive: true,
          },
        ],
      }));
      pushToast('success', 'فیلد سفارشی ایجاد شد', input.label);
      return { ok: true, message: 'فیلد سفارشی ثبت شد.', id };
    },
    [workspaceId, updateRepo, pushToast]
  );

  const createProjectTemplate = useCallback(
    (input: { name: string; description: string; classification: ProjectClassification; estimatedDurationDays: number; estimatedBudgetToman: number }): MutationOutcome => {
      if (!input.name.trim()) return { ok: false, message: 'نام الگو الزامی است.' };
      const id = makeId('tpl-pm');
      const tpl: PmProjectTemplate = {
        id,
        workspaceId,
        code: `TPL-${String(templates.length + 1).padStart(2, '0')}`,
        name: input.name.trim(),
        description: input.description.trim() || 'الگوی اختصاصی فضای کاری',
        classification: input.classification,
        defaultProgressRule: 'task_completion_weighted',
        estimatedDurationDays: Math.max(7, Number(input.estimatedDurationDays) || 30),
        estimatedBudgetToman: Math.max(0, Number(input.estimatedBudgetToman) || 20_000_000),
        phases: [
          {
            code: 'PH-01',
            name: 'فاز ۱: آماده‌سازی و برنامه‌ریزی',
            durationDays: 10,
            gateRequired: true,
            milestoneTitle: 'تصویب برنامه اجرایی',
            deliverableTitle: 'سند برنامه پروژه',
            tasks: [
              { title: 'تعریف محدوده و تخصیص تیم', taskType: 'task', priority: 'high', estimatedHours: 10, durationDays: 5 },
              { title: 'تدوین برنامه فازهای اجرا', taskType: 'deliverable_work', priority: 'high', estimatedHours: 12, durationDays: 5, dependsOnPrevTask: true },
            ],
          },
          {
            code: 'PH-02',
            name: 'فاز ۲: اجرا و تحویل نهایی',
            durationDays: 20,
            gateRequired: true,
            milestoneTitle: 'تحویل نهایی پروژه',
            deliverableTitle: 'بسته تحویلی نهایی',
            tasks: [
              { title: 'اجرای بسته کار اصلی', taskType: 'feature', priority: 'urgent', estimatedHours: 32, durationDays: 14, dependsOnPrevTask: true },
              { title: 'بازبینی کیفیت و اختتام', taskType: 'approval_item', priority: 'high', estimatedHours: 8, durationDays: 6, dependsOnPrevTask: true },
            ],
          },
        ],
        defaultRisks: [
          { title: 'ریسک تأخیر در تأمین ورودی‌های کارفرما', category: 'schedule', likelihood: 3, impact: 3, mitigationPlan: 'تعیین ضرب‌الاجل شفاف در جلسه آغازین.' },
        ],
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        pmProjectTemplates: [tpl, ...(prev.pmProjectTemplates ?? [])],
      }));
      pushToast('success', 'الگوی جدید ذخیره شد', tpl.name);
      return { ok: true, message: 'الگوی پروژه ثبت شد.', id };
    },
    [workspaceId, templates.length, updateRepo, pushToast]
  );

  const updateSettings = useCallback(
    (patch: Partial<PmSettingsConfig>) => {
      updateRepo((prev) => ({
        ...prev,
        pmSettingsConfigs: (prev.pmSettingsConfigs ?? []).map((s) =>
          s.workspaceId === workspaceId ? { ...s, ...patch, updatedAt: todayIso() } : s
        ),
      }));
      pushToast('success', 'تنظیمات مدیریت پروژه ذخیره شد', '');
    },
    [workspaceId, updateRepo, pushToast]
  );

  const runNonDestructiveV10Sync = useCallback(() => {
    updateRepo((prev) => migrateRepoToProjectsV10(prev));
    pushToast('success', 'همگام‌سازی و بررسی سلامت مخزن v10 انجام شد', 'کلیه مراجع مالی و تایم‌شیت‌ها بدون حذف حفظ شدند.');
  }, [updateRepo, pushToast]);

  const exportProjectsBackup = useCallback(
    () => createProjectsBackupJson(repo, workspaceId),
    [repo, workspaceId]
  );

  return {
    workspaceId,
    activeWorkspace,
    user,
    schemaVersion: repo.schemaVersion,
    referenceTodayIso,
    simulatedRole,
    setSimulatedRole,
    checkProjectPermission,
    // Collections
    portfolios,
    projects,
    projectDependencies,
    phases,
    workPackages,
    milestones,
    deliverables,
    baselines,
    tasks,
    taskDependencies,
    projectMembers,
    timeEntries,
    activeTimers,
    risks,
    issues,
    decisions,
    changeRequests,
    comments,
    mentions,
    attachments,
    meetings,
    activityLogs,
    savedViews,
    templates,
    customFields,
    customStatuses,
    settings,
    migrationReport: repo.pmMigrationReport ?? null,
    // Cross-module validated datasets
    wsEmployees,
    wsHrmTimesheets,
    wsFinanceProjects,
    wsFinanceBudgets,
    wsFinanceCommitments,
    wsFinanceExpenses,
    wsFinancePurchaseInvoices,
    wsFinanceCostCenters,
    wsCrmCompanies,
    wsCrmOpportunities,
    wsCampaigns,
    wsEvents,
    // Computed engines
    projectTimeMap,
    projectProgressMap,
    projectScheduleMap,
    projectFinancialsMap,
    workloadMatrix,
    portfolioAnalytics,
    // Mutations
    createPortfolio,
    createProject,
    createProjectFromTemplate,
    transitionProjectStatus,
    updateProjectDetails,
    updateProjectCrossModuleLinks,
    addProjectDependency,
    addPhase,
    addWorkPackage,
    addMilestone,
    updateMilestoneStatus,
    addDeliverable,
    updateDeliverableStatus,
    createTask,
    updateTaskStatus,
    bulkUpdateTasks,
    toggleTaskChecklistItem,
    addTaskChecklistItem,
    addTaskDependency,
    removeTaskDependency,
    updateTaskScheduleDates,
    addProjectMember,
    logTimeEntry,
    startTimer,
    stopTimerAndLog,
    captureProjectBaseline,
    getBaselineComparison,
    addRisk,
    updateRiskStatus,
    addIssue,
    updateIssueStatus,
    addDecision,
    submitChangeRequest,
    decideChangeRequest,
    addComment,
    addAttachmentMeta,
    addMeetingRef,
    saveTaskView,
    deleteSavedView,
    addCustomField,
    createProjectTemplate,
    updateSettings,
    runNonDestructiveV10Sync,
    exportProjectsBackup,
  };
}
