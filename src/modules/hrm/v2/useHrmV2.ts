/* ============================================================================
 * TADBIR Comprehensive — HRM 2.0 Unified Hook (useHrmV2)
 * Composes useHrm() + shared EngagementRepositoryState (schemaVersion 8)
 * with auditable Leave Ledger, Immutable Snapshots, Offers, Dependencies & HR Admin.
 * ============================================================================ */

import { useCallback, useMemo } from 'react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { useEngagement, type MutationOutcome } from '../../engagement/EngagementContext';
import { useHrm } from '../useHrm';
import { useWorkflows } from '../../workflows/useWorkflows';
import {
  applyApprovedAttendanceCorrection,
  buildApprovedLeaveConsumptionEntry,
  buildImmutableReviewSnapshot,
  buildLeaveCancellationReversalEntry,
  buildRehireEngagement,
  canCompleteOnboardingStep,
  canTransitionOfferStatus,
  computeContractExpiryAlerts,
  computeEmployeeSkillGaps,
  computeHrmV2ComprehensiveReports,
  computeLeaveLedgerBalance,
  createImmutableContractRevision,
  detectPotentialDuplicateEmployees,
  parseFictionalEmployeeImport,
  resolveAuthoritativeReviewScore,
  validateContractOverlap,
  validatePositionAssignment,
  validateShiftSwap,
} from './engine';
import { createHrmRecoveryExportJson, migrateRepoToHrmV8 } from './migration';
import type {
  AccessProvisionRequest,
  AttendanceCorrectionRequest,
  CandidateAssessment,
  CustomEmployeeFieldDef,
  CustomEmployeeFieldValue,
  DevelopmentActionPlan,
  EmployeeEngagement,
  EmployeePositionAssignment,
  EmploymentOffer,
  EmploymentOfferStatus,
  ExitRecord,
  HRAuditEventV2,
  HRSettingsConfig,
  InterviewFeedbackRecord,
  InterviewRecord,
  LeaveBalanceEntry,
  LeavePolicy,
  OrganizationalUnit,
  PeerFeedbackRecord,
  PositionAssignmentType,
  PositionRequiredSkill,
  ReviewTemplate,
  ScheduleException,
  ShiftDefinition,
  ShiftSwapRequest,
  TimesheetPeriod,
  TrainingAssignment,
  TrainingProgram,
} from './types';
import type { EmploymentType, ProficiencyLevel, ReviewCriterion } from '../types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useHrmV2() {
  const hrm = useHrm();
  const workflows = useWorkflows();
  const { user, pushToast: rawPushToast } = useTadbir();
  const { repo, updateRepo, activeWorkspaceId } = useEngagement();

  const pushToast = useCallback(
    (tone: 'success' | 'warning' | 'info' | 'danger', title: string) => {
      rawPushToast({ title, tone });
    },
    [rawPushToast]
  );

  const actorName = user.fullName || 'مدیر منابع انسانی';

  /* ==================== Workspace-Scoped v2 Slices ==================== */
  const engagements = useMemo(
    () => (repo.hrmEngagements ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmEngagements, activeWorkspaceId]
  );
  const orgUnits = useMemo(
    () => (repo.hrmOrganizationalUnits ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmOrganizationalUnits, activeWorkspaceId]
  );
  const jobLevels = useMemo(
    () => (repo.hrmJobLevels ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmJobLevels, activeWorkspaceId]
  );
  const employmentTypeDefs = useMemo(
    () => (repo.hrmEmploymentTypeDefs ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmEmploymentTypeDefs, activeWorkspaceId]
  );
  const positionAssignments = useMemo(
    () =>
      (repo.hrmPositionAssignments ?? [])
        .filter((x) => x.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)),
    [repo.hrmPositionAssignments, activeWorkspaceId]
  );
  const customFieldDefs = useMemo(
    () => (repo.hrmCustomFieldDefs ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmCustomFieldDefs, activeWorkspaceId]
  );
  const customFieldValues = useMemo(
    () => (repo.hrmCustomFieldValues ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmCustomFieldValues, activeWorkspaceId]
  );
  const pipelines = useMemo(
    () => (repo.hrmRecruitmentPipelines ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmRecruitmentPipelines, activeWorkspaceId]
  );
  const recruitmentSources = useMemo(
    () => (repo.hrmRecruitmentSources ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmRecruitmentSources, activeWorkspaceId]
  );
  const interviews = useMemo(
    () => (repo.hrmInterviews ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmInterviews, activeWorkspaceId]
  );
  const interviewFeedbacks = useMemo(
    () => (repo.hrmInterviewFeedbacks ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmInterviewFeedbacks, activeWorkspaceId]
  );
  const candidateAssessments = useMemo(
    () => (repo.hrmCandidateAssessments ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmCandidateAssessments, activeWorkspaceId]
  );
  const offers = useMemo(
    () => (repo.hrmEmploymentOffers ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmEmploymentOffers, activeWorkspaceId]
  );
  const hiringDecisions = useMemo(
    () => (repo.hrmHiringDecisions ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmHiringDecisions, activeWorkspaceId]
  );
  const onboardingDependencies = useMemo(
    () => (repo.hrmOnboardingDependencies ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmOnboardingDependencies, activeWorkspaceId]
  );
  const accessRequests = useMemo(
    () => (repo.hrmAccessRequests ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmAccessRequests, activeWorkspaceId]
  );
  const exitRecords = useMemo(
    () => (repo.hrmExitRecords ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmExitRecords, activeWorkspaceId]
  );
  const contractRevisions = useMemo(
    () => (repo.hrmContractRevisions ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmContractRevisions, activeWorkspaceId]
  );
  const workCalendars = useMemo(
    () => (repo.hrmWorkCalendars ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmWorkCalendars, activeWorkspaceId]
  );
  const shiftDefinitions = useMemo(
    () => (repo.hrmShiftDefinitions ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmShiftDefinitions, activeWorkspaceId]
  );
  const scheduleExceptions = useMemo(
    () => (repo.hrmScheduleExceptions ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmScheduleExceptions, activeWorkspaceId]
  );
  const shiftSwapRequests = useMemo(
    () => (repo.hrmShiftSwapRequests ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmShiftSwapRequests, activeWorkspaceId]
  );
  const attendanceCorrections = useMemo(
    () => (repo.hrmAttendanceCorrections ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmAttendanceCorrections, activeWorkspaceId]
  );
  const timesheetPeriods = useMemo(
    () => (repo.hrmTimesheetPeriods ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmTimesheetPeriods, activeWorkspaceId]
  );
  const leavePolicies = useMemo(
    () => (repo.hrmLeavePolicies ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmLeavePolicies, activeWorkspaceId]
  );
  const leaveAccrualRules = useMemo(
    () => (repo.hrmLeaveAccrualRules ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmLeaveAccrualRules, activeWorkspaceId]
  );
  const leaveBalanceEntries = useMemo(
    () =>
      (repo.hrmLeaveBalanceEntries ?? [])
        .filter((x) => x.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [repo.hrmLeaveBalanceEntries, activeWorkspaceId]
  );
  const reviewTemplates = useMemo(
    () => (repo.hrmReviewTemplates ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmReviewTemplates, activeWorkspaceId]
  );
  const reviewSnapshots = useMemo(
    () => (repo.hrmReviewSnapshots ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmReviewSnapshots, activeWorkspaceId]
  );
  const peerFeedbacks = useMemo(
    () => (repo.hrmPeerFeedbacks ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmPeerFeedbacks, activeWorkspaceId]
  );
  const developmentPlans = useMemo(
    () => (repo.hrmDevelopmentPlans ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmDevelopmentPlans, activeWorkspaceId]
  );
  const positionRequiredSkills = useMemo(
    () => (repo.hrmPositionRequiredSkills ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmPositionRequiredSkills, activeWorkspaceId]
  );
  const trainingPrograms = useMemo(
    () => (repo.hrmTrainingPrograms ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmTrainingPrograms, activeWorkspaceId]
  );
  const trainingAssignments = useMemo(
    () => (repo.hrmTrainingAssignments ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmTrainingAssignments, activeWorkspaceId]
  );
  const permissionRoles = useMemo(
    () => (repo.hrmPermissionRoles ?? []).filter((x) => x.workspaceId === activeWorkspaceId),
    [repo.hrmPermissionRoles, activeWorkspaceId]
  );
  const auditEventsV2 = useMemo(
    () =>
      (repo.hrmAuditEventsV2 ?? [])
        .filter((x) => x.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [repo.hrmAuditEventsV2, activeWorkspaceId]
  );

  const settingsConfig: HRSettingsConfig = useMemo(() => {
    const found = (repo.hrmSettingsConfigs ?? []).find((c) => c.workspaceId === activeWorkspaceId);
    return (
      found ?? {
        workspaceId: activeWorkspaceId,
        employeeCodePrefix: 'EMP',
        employeeCodePadding: 4,
        allowOverlappingPrimaryAssignments: false,
        allowOverlappingActiveContracts: false,
        allowOverlappingTimesheetEntries: false,
        contractExpiryAlertDays: [30, 60, 90],
        documentCategories: ['قرارداد نمایشی', 'حکم/انتصاب', 'مدرک آموزشی', 'ارزیابی عملکرد'],
        activeActorRole: 'hr_admin',
        updatedAt: todayIso(),
      }
    );
  }, [repo.hrmSettingsConfigs, activeWorkspaceId]);

  const activePermission = useMemo(() => {
    const match = permissionRoles.find((r) => r.roleKey === settingsConfig.activeActorRole);
    return (
      match ?? {
        id: 'default-perm',
        workspaceId: activeWorkspaceId,
        roleKey: settingsConfig.activeActorRole,
        labelFa: 'مدیر ارشد منابع انسانی',
        canViewGeneralDirectory: true,
        canViewConfidentialHrData: settingsConfig.activeActorRole === 'hr_admin' || settingsConfig.activeActorRole === 'hr_specialist',
        canManageContracts: settingsConfig.activeActorRole === 'hr_admin' || settingsConfig.activeActorRole === 'hr_specialist',
        canApproveLeave: settingsConfig.activeActorRole !== 'employee_self',
        canFinalizeReviews: settingsConfig.activeActorRole === 'hr_admin' || settingsConfig.activeActorRole === 'manager',
        canConfigureHrAdmin: settingsConfig.activeActorRole === 'hr_admin',
      }
    );
  }, [permissionRoles, settingsConfig.activeActorRole, activeWorkspaceId]);

  const wsWorkflowDefinitions = useMemo(
    () => (repo.workflowDefinitions ?? []).filter((w) => w.workspaceId === activeWorkspaceId),
    [repo.workflowDefinitions, activeWorkspaceId]
  );
  const wsWorkflowInstances = useMemo(
    () => (repo.workflowInstances ?? []).filter((w) => w.workspaceId === activeWorkspaceId),
    [repo.workflowInstances, activeWorkspaceId]
  );
  const wsForms = useMemo(
    () => (repo.forms ?? []).filter((f) => f.workspaceId === activeWorkspaceId),
    [repo.forms, activeWorkspaceId]
  );
  const wsCampaigns = useMemo(
    () => (repo.campaigns ?? []).filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.campaigns, activeWorkspaceId]
  );
  const wsCrmContacts = useMemo(
    () => (repo.crmContacts ?? []).filter((c) => c.workspaceId === activeWorkspaceId && !c.archivedAt),
    [repo.crmContacts, activeWorkspaceId]
  );
  const wsFinanceProjects = useMemo(
    () => (repo.financeProjects ?? []).filter((p) => p.workspaceId === activeWorkspaceId),
    [repo.financeProjects, activeWorkspaceId]
  );

  /* ==================== Derived Analytics & Matrices ==================== */
  const reports = useMemo(
    () =>
      computeHrmV2ComprehensiveReports({
        employees: hrm.employees,
        departments: hrm.departments,
        positions: hrm.positions,
        jobOpenings: hrm.jobOpenings,
        candidates: hrm.candidates,
        jobApplications: hrm.jobApplications,
        offers,
        onboardingProcesses: hrm.onboardingProcesses,
        contracts: hrm.contracts,
        attendanceRecords: hrm.attendanceRecords,
        attendanceCorrections,
        timesheetEntries: hrm.timesheetEntries,
        leaveRequests: hrm.leaveRequests,
        reviewCycles: hrm.reviewCycles,
        performanceReviews: hrm.performanceReviews,
        reviewSnapshots,
        requiredSkills: positionRequiredSkills,
        employeeSkills: hrm.employeeSkills,
        trainings: hrm.trainings,
        trainingAssignments,
        referenceDate: todayIso(),
      }),
    [
      hrm.employees,
      hrm.departments,
      hrm.positions,
      hrm.jobOpenings,
      hrm.candidates,
      hrm.jobApplications,
      offers,
      hrm.onboardingProcesses,
      hrm.contracts,
      hrm.attendanceRecords,
      attendanceCorrections,
      hrm.timesheetEntries,
      hrm.leaveRequests,
      hrm.reviewCycles,
      hrm.performanceReviews,
      reviewSnapshots,
      positionRequiredSkills,
      hrm.employeeSkills,
      hrm.trainings,
      trainingAssignments,
    ]
  );

  const skillGaps = useMemo(
    () =>
      computeEmployeeSkillGaps(
        hrm.employees,
        hrm.positions,
        positionRequiredSkills,
        hrm.employeeSkills
      ),
    [hrm.employees, hrm.positions, positionRequiredSkills, hrm.employeeSkills]
  );

  const contractExpiryAlerts = useMemo(
    () => computeContractExpiryAlerts(hrm.contracts, todayIso()),
    [hrm.contracts]
  );

  const getLeaveLedgerSummary = useCallback(
    (employeeId: string, leaveTypeId: string, year = 2026) =>
      computeLeaveLedgerBalance(
        leaveBalanceEntries,
        employeeId,
        leaveTypeId,
        year,
        hrm.leaveRequests
      ),
    [leaveBalanceEntries, hrm.leaveRequests]
  );

  const getAuthoritativeScore = useCallback(
    (reviewId: string) => {
      const rev = hrm.performanceReviews.find((r) => r.id === reviewId);
      if (!rev) return { scorePercent: null, isFrozenSnapshot: false };
      const cycle = hrm.reviewCycles.find((c) => c.id === rev.cycleId);
      return resolveAuthoritativeReviewScore(rev, cycle, reviewSnapshots);
    },
    [hrm.performanceReviews, hrm.reviewCycles, reviewSnapshots]
  );

  const appendAudit = useCallback(
    (
      entityType: string,
      entityId: string,
      action: string,
      details?: { beforeSummary?: string; afterSummary?: string; reason?: string }
    ): HRAuditEventV2 => ({
      id: makeId('haud'),
      workspaceId: activeWorkspaceId,
      entityType,
      entityId,
      action,
      actorName,
      actorRole: settingsConfig.activeActorRole,
      beforeSummary: details?.beforeSummary,
      afterSummary: details?.afterSummary,
      reason: details?.reason,
      createdAt: todayIso(),
    }),
    [activeWorkspaceId, actorName, settingsConfig.activeActorRole]
  );

  /* ==================== Group B & C Mutations: Org Units, Assignments, Rehire, Import ==================== */
  const createOrganizationalUnit = useCallback(
    (input: {
      code: string;
      name: string;
      unitType: OrganizationalUnit['unitType'];
      departmentId: string | null;
      leadEmployeeId: string | null;
    }): MutationOutcome => {
      if (!input.code.trim() || !input.name.trim()) {
        return { ok: false, message: 'کد و عنوان واحد عملیاتی الزامی است.' };
      }
      const unit: OrganizationalUnit = {
        id: makeId('unit'),
        workspaceId: activeWorkspaceId,
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        unitType: input.unitType,
        parentUnitId: null,
        departmentId: input.departmentId,
        leadEmployeeId: input.leadEmployeeId,
        status: 'active',
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmOrganizationalUnits: [unit, ...(prev.hrmOrganizationalUnits ?? [])],
        hrmAuditEventsV2: [
          appendAudit('organizational_unit', unit.id, 'created', { afterSummary: unit.name }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', 'واحد عملیاتی جدید ثبت شد.');
      return { ok: true, message: 'واحد عملیاتی جدید ثبت شد.', id: unit.id };
    },
    [activeWorkspaceId, updateRepo, appendAudit, pushToast]
  );

  const recordPositionAssignment = useCallback(
    (input: {
      employeeId: string;
      departmentId: string | null;
      positionId: string | null;
      assignmentType: PositionAssignmentType;
      effectiveFrom: string;
      effectiveTo: string | null;
      reason: string;
      closePreviousPrimary?: boolean;
    }): MutationOutcome => {
      const existing = positionAssignments;
      const filteredExisting = input.closePreviousPrimary
        ? existing.map((pa) =>
            pa.employeeId === input.employeeId && pa.assignmentType === 'primary' && pa.effectiveTo === null
              ? { ...pa, effectiveTo: input.effectiveFrom }
              : pa
          )
        : existing;

      const check = validatePositionAssignment(
        input.employeeId,
        input.assignmentType,
        input.effectiveFrom,
        input.effectiveTo,
        filteredExisting,
        settingsConfig.allowOverlappingPrimaryAssignments
      );
      if (!check.ok) {
        pushToast('warning', check.error ?? 'انتصاب سمت نامعتبر است.');
        return { ok: false, message: check.error ?? 'انتصاب سمت نامعتبر است.' };
      }

      const newPa: EmployeePositionAssignment = {
        id: makeId('pa'),
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        departmentId: input.departmentId,
        positionId: input.positionId,
        assignmentType: input.assignmentType,
        effectiveFrom: input.effectiveFrom,
        effectiveTo: input.effectiveTo,
        reason: input.reason.trim() || 'ثبت انتصاب جدید در سابقه شغلی',
        changedByName: actorName,
        createdAt: todayIso(),
      };

      updateRepo((prev) => ({
        ...prev,
        hrmPositionAssignments: [
          newPa,
          ...(prev.hrmPositionAssignments ?? []).map((pa) =>
            input.closePreviousPrimary &&
            pa.workspaceId === activeWorkspaceId &&
            pa.employeeId === input.employeeId &&
            pa.assignmentType === 'primary' &&
            pa.effectiveTo === null
              ? { ...pa, effectiveTo: input.effectiveFrom }
              : pa
          ),
        ],
        hrmEmployees: prev.hrmEmployees.map((e) =>
          e.id === input.employeeId && (input.assignmentType === 'primary' || input.assignmentType === 'promotion' || input.assignmentType === 'transfer')
            ? {
                ...e,
                departmentId: input.departmentId ?? e.departmentId,
                positionId: input.positionId ?? e.positionId,
                updatedAt: todayIso(),
              }
            : e
        ),
        hrmAuditEventsV2: [
          appendAudit('position_assignment', newPa.id, 'recorded', {
            afterSummary: `انتصاب (${input.assignmentType}) از ${input.effectiveFrom}`,
            reason: newPa.reason,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', 'انتصاب شغلی جدید با حفظ کامل تاریخچه قبلی ثبت شد.');
      return { ok: true, message: 'انتصاب شغلی ثبت شد.', id: newPa.id };
    },
    [
      positionAssignments,
      settingsConfig.allowOverlappingPrimaryAssignments,
      activeWorkspaceId,
      actorName,
      updateRepo,
      appendAudit,
      pushToast,
    ]
  );

  const importFictionalEmployees = useCallback(
    (rawText: string) => {
      const parsed = parseFictionalEmployeeImport(rawText, hrm.employees);
      if (parsed.validRows.length === 0) {
        pushToast('warning', 'هیچ ردیف معتبری برای درون‌ریزی یافت نشد.');
        return { ...parsed, importedCount: 0 };
      }
      const now = todayIso();
      const newEmployees = parsed.validRows.map((row) => ({
        id: makeId('emp'),
        workspaceId: activeWorkspaceId,
        employeeCode: row.employeeCode,
        firstName: row.firstName,
        lastName: row.lastName,
        fullName: `${row.firstName} ${row.lastName}`,
        workEmail: row.workEmail,
        workPhone: row.workPhone,
        locationLabel: row.locationLabel,
        workMode: 'hybrid' as const,
        departmentId: hrm.departments[0]?.id ?? null,
        positionId: hrm.positions[0]?.id ?? null,
        managerEmployeeId: null,
        employmentType: 'full_time' as const,
        status: 'preboarding' as const,
        hireDate: now,
        startDate: now,
        linkedUserId: null,
        tags: ['ورودی نمایشی'],
        createdAt: now,
        updatedAt: now,
      }));

      const newEngagements: EmployeeEngagement[] = newEmployees.map((emp) => ({
        id: makeId('eng'),
        workspaceId: activeWorkspaceId,
        employeeId: emp.id,
        employerOrganizationId: activeWorkspaceId === 'ws-ava-sales' ? 'org-ava-pars' : null,
        engagementNumber: 1,
        employmentType: 'full_time',
        startDate: now,
        endDate: null,
        status: 'preboarding',
        notes: 'درون‌ریزی گروهی نمایشی',
        createdAt: now,
      }));

      updateRepo((prev) => ({
        ...prev,
        hrmEmployees: [...newEmployees, ...prev.hrmEmployees],
        hrmEngagements: [...newEngagements, ...(prev.hrmEngagements ?? [])],
        hrmAuditEventsV2: [
          appendAudit('employee_import', makeId('imp'), 'imported_fictional_batch', {
            afterSummary: `${newEmployees.length} پرونده نمایشی ثبت شد (${parsed.rejectedRows.length} ردیف رد شد)`,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', `${newEmployees.length} کارمند نمایشی با موفقیت درون‌ریزی شد.`);
      return { ...parsed, importedCount: newEmployees.length };
    },
    [hrm.employees, hrm.departments, hrm.positions, activeWorkspaceId, updateRepo, appendAudit, pushToast]
  );

  /* ==================== Group D Mutations: Offers, Interviews, Assessments, Hire ==================== */
  const createInterview = useCallback(
    (input: {
      applicationId: string;
      candidateId: string;
      title: string;
      interviewType: InterviewRecord['interviewType'];
      scheduledDate: string;
      scheduledTime: string;
      durationMinutes: number;
    }): MutationOutcome => {
      if (!input.title.trim() || !input.scheduledDate) {
        return { ok: false, message: 'عنوان و تاریخ مصاحبه الزامی است.' };
      }
      const rec: InterviewRecord = {
        id: makeId('intv'),
        workspaceId: activeWorkspaceId,
        applicationId: input.applicationId,
        candidateId: input.candidateId,
        title: input.title.trim(),
        interviewType: input.interviewType,
        scheduledDate: input.scheduledDate,
        scheduledTime: input.scheduledTime || '10:00',
        durationMinutes: Math.max(15, input.durationMinutes || 45),
        interviewerNames: [actorName],
        calendarMeetingRef: `cal-hr-${Date.now().toString(36)}`,
        status: 'scheduled',
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmInterviews: [rec, ...(prev.hrmInterviews ?? [])],
        hrmAuditEventsV2: [
          appendAudit('interview', rec.id, 'scheduled', { afterSummary: rec.title }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', 'جلسه مصاحبه با مرجع تقویم ثبت شد.');
      return { ok: true, message: 'جلسه مصاحبه ثبت شد.', id: rec.id };
    },
    [activeWorkspaceId, actorName, updateRepo, appendAudit, pushToast]
  );

  const submitInterviewFeedback = useCallback(
    (input: {
      interviewId: string;
      applicationId: string;
      rating: number;
      recommendation: InterviewFeedbackRecord['recommendation'];
      strengths: string;
      concerns: string;
    }): MutationOutcome => {
      const fb: InterviewFeedbackRecord = {
        id: makeId('ifb'),
        workspaceId: activeWorkspaceId,
        interviewId: input.interviewId,
        applicationId: input.applicationId,
        reviewerName: actorName,
        rating: Math.min(5, Math.max(1, input.rating)),
        recommendation: input.recommendation,
        strengths: input.strengths.trim() || 'نقاط قوت ثبت شد',
        concerns: input.concerns.trim(),
        submittedAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmInterviewFeedbacks: [fb, ...(prev.hrmInterviewFeedbacks ?? [])],
        hrmInterviews: (prev.hrmInterviews ?? []).map((i) =>
          i.id === input.interviewId ? { ...i, status: 'completed' } : i
        ),
      }));
      pushToast('success', 'بازخورد مصاحبه ثبت و وضعیت مصاحبه تکمیل شد.');
      return { ok: true, message: 'بازخورد ثبت شد.', id: fb.id };
    },
    [activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  const recordCandidateAssessment = useCallback(
    (input: {
      applicationId: string;
      candidateId: string;
      title: string;
      category: CandidateAssessment['category'];
      score: number;
      maxScore: number;
      weightPercent: number;
      summary: string;
    }): MutationOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان آزمون الزامی است.' };
      const asmt: CandidateAssessment = {
        id: makeId('asmt'),
        workspaceId: activeWorkspaceId,
        applicationId: input.applicationId,
        candidateId: input.candidateId,
        title: input.title.trim(),
        category: input.category,
        maxScore: Math.max(1, input.maxScore || 100),
        score: Math.min(Math.max(0, input.score), Math.max(1, input.maxScore || 100)),
        weightPercent: Math.min(100, Math.max(1, input.weightPercent || 50)),
        evaluatorName: actorName,
        summary: input.summary.trim(),
        completedAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmCandidateAssessments: [asmt, ...(prev.hrmCandidateAssessments ?? [])],
      }));
      pushToast('success', 'نتیجه آزمون نامزد ثبت شد.');
      return { ok: true, message: 'نتیجه آزمون ثبت شد.', id: asmt.id };
    },
    [activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  const createEmploymentOffer = useCallback(
    (input: {
      applicationId: string;
      candidateId: string;
      jobOpeningId: string;
      employmentType: EmploymentType;
      proposedStartDate: string;
      expiresAt: string;
      fictionalCompensationBandLabel: string;
    }): MutationOutcome => {
      const opening = hrm.jobOpenings.find((j) => j.id === input.jobOpeningId);
      const offer: EmploymentOffer = {
        id: makeId('ofr'),
        workspaceId: activeWorkspaceId,
        offerCode: `OFR-1405-${String(offers.length + 1).padStart(3, '0')}`,
        applicationId: input.applicationId,
        candidateId: input.candidateId,
        jobOpeningId: input.jobOpeningId,
        positionId: opening?.positionId ?? null,
        departmentId: opening?.departmentId ?? null,
        employmentType: input.employmentType,
        proposedStartDate: input.proposedStartDate || todayIso(),
        expiresAt: input.expiresAt || todayIso(),
        status: 'draft',
        fictionalCompensationBandLabel:
          input.fictionalCompensationBandLabel.trim() || 'رده نمایشی (غیرحقوقی)',
        nonBindingDisclaimer:
          'پیشنهاد همکاری نمایشی جهت شبیه‌سازی فرآیند جذب — فاقد اعتبار قانونی و تعهد حقوقی',
        createdByName: actorName,
        createdAt: todayIso(),
        updatedAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmEmploymentOffers: [offer, ...(prev.hrmEmploymentOffers ?? [])],
        hrmAuditEventsV2: [
          appendAudit('employment_offer', offer.id, 'created', { afterSummary: offer.offerCode }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', `پیش‌نویس پیشنهاد همکاری (${offer.offerCode}) ثبت شد.`);
      return { ok: true, message: 'پیشنهاد همکاری ایجاد شد.', id: offer.id };
    },
    [hrm.jobOpenings, activeWorkspaceId, offers.length, actorName, updateRepo, appendAudit, pushToast]
  );

  const transitionOfferStatus = useCallback(
    (offerId: string, nextStatus: EmploymentOfferStatus, note?: string): MutationOutcome => {
      const offer = offers.find((o) => o.id === offerId);
      if (!offer) return { ok: false, message: 'پیشنهاد همکاری یافت نشد.' };
      if (!canTransitionOfferStatus(offer.status, nextStatus)) {
        const msg = `تغییر وضعیت پیشنهاد از «${offer.status}» به «${nextStatus}» مجاز نیست.`;
        pushToast('warning', msg);
        return { ok: false, message: msg };
      }
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmEmploymentOffers: (prev.hrmEmploymentOffers ?? []).map((o) =>
          o.id === offerId
            ? {
                ...o,
                status: nextStatus,
                issuedAt: nextStatus === 'issued' ? now : o.issuedAt,
                acceptanceRecordedAt: nextStatus === 'accepted' ? now : o.acceptanceRecordedAt,
                decisionNote: note ?? o.decisionNote,
                updatedAt: now,
              }
            : o
        ),
        hrmJobApplications:
          nextStatus === 'issued'
            ? prev.hrmJobApplications.map((a) =>
                a.id === offer.applicationId ? { ...a, stage: 'offer', updatedAt: now } : a
              )
            : prev.hrmJobApplications,
        hrmAuditEventsV2: [
          appendAudit('employment_offer', offerId, `status_${nextStatus}`, {
            beforeSummary: offer.status,
            afterSummary: nextStatus,
            reason: note,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', 'وضعیت پیشنهاد همکاری به‌روزرسانی شد.');
      return { ok: true, message: 'وضعیت پیشنهاد به‌روزرسانی شد.' };
    },
    [offers, updateRepo, appendAudit, pushToast]
  );

  const convertAcceptedOfferToEmployee = useCallback(
    (offerId: string): MutationOutcome => {
      const offer = offers.find((o) => o.id === offerId);
      if (!offer) return { ok: false, message: 'پیشنهاد یافت نشد.' };
      if (offer.status !== 'accepted') {
        const msg = 'ابتدا باید پذیرش پیشنهاد همکاری توسط نامزد ثبت شود.';
        pushToast('warning', msg);
        return { ok: false, message: msg };
      }
      const conv = hrm.convertCandidateToEmployee(offer.applicationId, {
        startDate: offer.proposedStartDate,
      });
      if (!conv.ok || !conv.id) return conv;

      const empId = conv.id;
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmHiringDecisions: [
          {
            id: makeId('hdec'),
            workspaceId: activeWorkspaceId,
            applicationId: offer.applicationId,
            candidateId: offer.candidateId,
            offerId: offer.id,
            decision: 'approve_hire',
            decidedByName: actorName,
            decidedAt: now,
            rationale: `تصمیم استخدام پس از پذیرش پیشنهاد ${offer.offerCode} — حساب کاربری تدبیر به‌صورت خودکار ایجاد نشد.`,
            convertedEmployeeId: empId,
          },
          ...(prev.hrmHiringDecisions ?? []),
        ],
        hrmEngagements: [
          {
            id: makeId('eng'),
            workspaceId: activeWorkspaceId,
            employeeId: empId,
            employerOrganizationId: activeWorkspaceId === 'ws-ava-sales' ? 'org-ava-pars' : null,
            engagementNumber: 1,
            employmentType: offer.employmentType,
            startDate: offer.proposedStartDate,
            endDate: null,
            status: 'preboarding',
            notes: `دوره همکاری حاصل از پیشنهاد ${offer.offerCode}`,
            createdAt: now,
          },
          ...(prev.hrmEngagements ?? []),
        ],
        hrmPositionAssignments: [
          {
            id: makeId('pa'),
            workspaceId: activeWorkspaceId,
            employeeId: empId,
            departmentId: offer.departmentId,
            positionId: offer.positionId,
            assignmentType: 'primary',
            effectiveFrom: offer.proposedStartDate,
            effectiveTo: null,
            reason: `انتصاب اولیه از پیشنهاد ${offer.offerCode}`,
            changedByName: actorName,
            createdAt: now,
          },
          ...(prev.hrmPositionAssignments ?? []),
        ],
        hrmAccessRequests: [
          {
            id: makeId('acc'),
            workspaceId: activeWorkspaceId,
            employeeId: empId,
            processId: null,
            requestKind: 'provision',
            targetSystemLabel: 'درخواست دسترسی اولیه کارمند جدید (بدون ساخت خودکار حساب کاربری)',
            status: 'requested',
            requestedByName: actorName,
            requestedAt: now,
          },
          ...(prev.hrmAccessRequests ?? []),
        ],
      }));
      return conv;
    },
    [offers, hrm, activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  /* ==================== Group E Mutations: Onboarding Dependencies & Offboarding Exit ==================== */
  const toggleOnboardingStepGuarded = useCallback(
    (processId: string, stepId: string): MutationOutcome => {
      const proc = hrm.onboardingProcesses.find((p) => p.id === processId);
      if (!proc) return { ok: false, message: 'فرآیند یافت نشد.' };
      const step = proc.steps.find((s) => s.id === stepId);
      if (!step) return { ok: false, message: 'مرحله یافت نشد.' };

      if (step.status !== 'completed') {
        const depCheck = canCompleteOnboardingStep(proc, stepId, onboardingDependencies);
        if (!depCheck.ok) {
          pushToast('warning', depCheck.error ?? 'پیش‌نیازهای مرحله تکمیل نشده است.');
          return { ok: false, message: depCheck.error ?? 'پیش‌نیازهای مرحله تکمیل نشده است.' };
        }
      }
      return hrm.toggleProcessStep(processId, stepId);
    },
    [hrm, onboardingDependencies, pushToast]
  );

  const createAccessRequest = useCallback(
    (input: {
      employeeId: string;
      requestKind: AccessProvisionRequest['requestKind'];
      targetSystemLabel: string;
      note?: string;
    }): MutationOutcome => {
      if (!input.targetSystemLabel.trim()) {
        return { ok: false, message: 'عنوان سامانه/دسترسی الزامی است.' };
      }
      const req: AccessProvisionRequest = {
        id: makeId('acc'),
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        processId: null,
        requestKind: input.requestKind,
        targetSystemLabel: input.targetSystemLabel.trim(),
        status: 'requested',
        requestedByName: actorName,
        requestedAt: todayIso(),
        note: input.note?.trim(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmAccessRequests: [req, ...(prev.hrmAccessRequests ?? [])],
      }));
      pushToast('success', 'درخواست دسترسی ثبت شد.');
      return { ok: true, message: 'درخواست دسترسی ثبت شد.', id: req.id };
    },
    [activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  const completeAccessRequest = useCallback(
    (requestId: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        hrmAccessRequests: (prev.hrmAccessRequests ?? []).map((r) =>
          r.id === requestId ? { ...r, status: 'completed', completedAt: todayIso() } : r
        ),
      }));
      pushToast('success', 'وضعیت درخواست دسترسی به تکمیل‌شده تغییر یافت.');
      return { ok: true, message: 'تکمیل شد.' };
    },
    [updateRepo, pushToast]
  );

  const recordOffboardingExit = useCallback(
    (input: {
      employeeId: string;
      finalWorkingDate: string;
      exitCategory: ExitRecord['exitCategory'];
      exitReason: string;
      exitInterviewNotes?: string;
    }): MutationOutcome => {
      const emp = hrm.employees.find((e) => e.id === input.employeeId);
      if (!emp) return { ok: false, message: 'کارمند یافت نشد.' };
      const now = todayIso();
      const activeContract = hrm.contracts.find(
        (c) => c.employeeId === emp.id && c.status === 'active'
      );
      const revReqId = makeId('acc');
      const exitRec: ExitRecord = {
        id: makeId('exit'),
        workspaceId: activeWorkspaceId,
        employeeId: emp.id,
        offboardingProcessId:
          hrm.onboardingProcesses.find((p) => p.employeeId === emp.id && p.kind === 'offboarding')
            ?.id ?? null,
        finalWorkingDate: input.finalWorkingDate || now,
        exitCategory: input.exitCategory,
        exitReason: input.exitReason.trim() || 'خاتمه همکاری ثبت‌شده',
        openResponsibilitiesCleared: true,
        equipmentReturned: true,
        contractClosedRefId: activeContract?.id ?? null,
        accessRevocationRefId: revReqId,
        exitInterviewNotes: input.exitInterviewNotes?.trim(),
        completedByName: actorName,
        completedAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        hrmExitRecords: [exitRec, ...(prev.hrmExitRecords ?? [])],
        hrmAccessRequests: [
          {
            id: revReqId,
            workspaceId: activeWorkspaceId,
            employeeId: emp.id,
            processId: exitRec.offboardingProcessId,
            requestKind: 'revoke',
            targetSystemLabel: 'لغو دسترسی‌های عملیاتی پس از خاتمه همکاری (حساب کاربری تدبیر دست‌نخورده می‌ماند)',
            status: 'completed',
            requestedByName: actorName,
            requestedAt: now,
            completedAt: now,
          },
          ...(prev.hrmAccessRequests ?? []),
        ],
        hrmEmployees: prev.hrmEmployees.map((e) =>
          e.id === emp.id
            ? {
                ...e,
                status: 'terminated',
                terminationDate: exitRec.finalWorkingDate,
                terminationReason: exitRec.exitReason,
                updatedAt: now,
              }
            : e
        ),
        hrmEngagements: (prev.hrmEngagements ?? []).map((eng) =>
          eng.employeeId === emp.id && eng.status === 'active'
            ? { ...eng, status: 'ended', endDate: exitRec.finalWorkingDate, endReason: exitRec.exitReason }
            : eng
        ),
        hrmPositionAssignments: (prev.hrmPositionAssignments ?? []).map((pa) =>
          pa.employeeId === emp.id && pa.effectiveTo === null
            ? { ...pa, effectiveTo: exitRec.finalWorkingDate }
            : pa
        ),
        hrmAuditEventsV2: [
          appendAudit('exit_record', exitRec.id, 'offboarding_completed', {
            afterSummary: `خاتمه همکاری ${emp.fullName} — سابقه و قراردادها محفوظ ماندند و حساب کاربری حذف نشد`,
            reason: exitRec.exitReason,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast(
        'success',
        'خاتمه همکاری ثبت شد؛ سوابق و قراردادها حفظ شده و حساب کاربری پلتفرم دست‌نخورده باقی ماند.'
      );
      return { ok: true, message: 'خاتمه همکاری ثبت شد.', id: exitRec.id };
    },
    [hrm.employees, hrm.contracts, hrm.onboardingProcesses, activeWorkspaceId, actorName, updateRepo, appendAudit, pushToast]
  );

  /* ==================== Group F Mutation: Contract Activation Immutable Snapshot ==================== */
  const activateContractWithSnapshot = useCallback(
    (contractId: string): MutationOutcome => {
      const ctr = hrm.contracts.find((c) => c.id === contractId);
      if (!ctr) return { ok: false, message: 'قرارداد یافت نشد.' };

      const overlap = validateContractOverlap(
        ctr.employeeId,
        ctr.startDate,
        ctr.endDate,
        hrm.contracts,
        ctr.id,
        settingsConfig.allowOverlappingActiveContracts
      );
      if (!overlap.ok) {
        pushToast('warning', overlap.error ?? 'تداخل قرارداد فعال وجود دارد.');
        return { ok: false, message: overlap.error ?? 'تداخل قرارداد فعال وجود دارد.' };
      }

      const res = hrm.transitionContractStatus(contractId, 'active');
      if (!res.ok) return res;

      const revision = createImmutableContractRevision(
        { ...ctr, status: 'active' },
        contractRevisions,
        'activated_snapshot',
        actorName,
        todayIso()
      );
      updateRepo((prev) => ({
        ...prev,
        hrmContractRevisions: [revision, ...(prev.hrmContractRevisions ?? [])],
        hrmAuditEventsV2: [
          appendAudit('contract', ctr.id, 'activated_with_immutable_snapshot', {
            afterSummary: `اسنپ‌شات نسخه ${revision.revisionNumber} قرارداد ${ctr.contractNumber}`,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      return res;
    },
    [
      hrm,
      settingsConfig.allowOverlappingActiveContracts,
      contractRevisions,
      actorName,
      updateRepo,
      appendAudit,
      pushToast,
    ]
  );

  /* ==================== Group G Mutations: Shifts, Attendance Corrections, Timesheet Periods ==================== */
  const createShiftDefinition = useCallback(
    (input: {
      code: string;
      name: string;
      startTime: string;
      endTime: string;
      breakMinutes: number;
      isOvernight: boolean;
      graceLateMinutes: number;
      overtimeThresholdMinutes: number;
    }): MutationOutcome => {
      if (!input.code.trim() || !input.name.trim()) {
        return { ok: false, message: 'کد و عنوان شیفت الزامی است.' };
      }
      const shf: ShiftDefinition = {
        id: makeId('shf'),
        workspaceId: activeWorkspaceId,
        calendarId: workCalendars[0]?.id ?? 'wcal-default',
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        startTime: input.startTime || '09:00',
        endTime: input.endTime || '17:30',
        breakMinutes: Math.max(0, input.breakMinutes || 0),
        isOvernight: input.isOvernight,
        graceLateMinutes: Math.max(0, input.graceLateMinutes || 0),
        overtimeThresholdMinutes: Math.max(60, input.overtimeThresholdMinutes || 480),
        active: true,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmShiftDefinitions: [shf, ...(prev.hrmShiftDefinitions ?? [])],
      }));
      pushToast('success', 'تعریف شیفت جدید ثبت شد.');
      return { ok: true, message: 'شیفت ثبت شد.', id: shf.id };
    },
    [activeWorkspaceId, workCalendars, updateRepo, pushToast]
  );

  const decideAttendanceCorrection = useCallback(
    (correctionId: string, decision: 'approved' | 'rejected', note?: string): MutationOutcome => {
      const corr = attendanceCorrections.find((c) => c.id === correctionId);
      if (!corr || corr.status !== 'pending') {
        return { ok: false, message: 'درخواست اصلاح تردد در وضعیت در انتظار نیست.' };
      }
      const now = todayIso();
      const updatedCorr: AttendanceCorrectionRequest = {
        ...corr,
        status: decision,
        decidedByName: actorName,
        decidedAt: now,
        decisionNote: note?.trim(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmAttendanceCorrections: (prev.hrmAttendanceCorrections ?? []).map((c) =>
          c.id === correctionId ? updatedCorr : c
        ),
        hrmAttendanceRecords:
          decision === 'approved'
            ? prev.hrmAttendanceRecords.map((rec) => {
                if (rec.id !== corr.attendanceRecordId) return rec;
                const sch =
                  prev.hrmWorkSchedules.find((s) => s.id === rec.scheduleId) ??
                  shiftDefinitions[0] ??
                  null;
                return applyApprovedAttendanceCorrection(rec, updatedCorr, sch);
              })
            : prev.hrmAttendanceRecords,
        hrmAuditEventsV2: [
          appendAudit('attendance_correction', correctionId, decision, {
            beforeSummary: `${corr.previousCheckIn ?? '—'} تا ${corr.previousCheckOut ?? '—'}`,
            afterSummary: `${corr.requestedCheckIn ?? '—'} تا ${corr.requestedCheckOut ?? '—'}`,
            reason: corr.reason,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast(
        'success',
        decision === 'approved'
          ? 'اصلاح تردد تأیید و با حفظ سابقه قبلی روی رکورد حضور اعمال شد.'
          : 'درخواست اصلاح تردد رد شد.'
      );
      return { ok: true, message: 'تصمیم ثبت شد.' };
    },
    [attendanceCorrections, actorName, shiftDefinitions, updateRepo, appendAudit, pushToast]
  );

  const createTimesheetPeriod = useCallback(
    (input: {
      employeeId: string;
      periodKind: 'weekly' | 'monthly';
      periodStart: string;
      periodEnd: string;
      projectSummaryNote: string;
    }): MutationOutcome => {
      const periodEntries = hrm.timesheetEntries.filter(
        (t) =>
          t.employeeId === input.employeeId &&
          t.date >= input.periodStart &&
          t.date <= input.periodEnd
      );
      const totalHours = Number(
        (periodEntries.reduce((s, e) => s + e.durationMinutes, 0) / 60).toFixed(1)
      );
      const period: TimesheetPeriod = {
        id: makeId('tsp'),
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        periodKind: input.periodKind,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        status: 'submitted',
        totalHours,
        projectSummaryNote: input.projectSummaryNote.trim(),
        submittedAt: todayIso(),
        financeBoundaryNote:
          'ثبت زمان عملیاتی منابع انسانی — هیچ سند هزینه یا حقوق خودکار در ماژول مالی تولید نمی‌شود.',
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmTimesheetPeriods: [period, ...(prev.hrmTimesheetPeriods ?? [])],
      }));
      pushToast('success', 'دوره تایم‌شیت ثبت و ارسال شد.');
      return { ok: true, message: 'دوره تایم‌شیت ثبت شد.', id: period.id };
    },
    [hrm.timesheetEntries, activeWorkspaceId, updateRepo, pushToast]
  );

  /* ==================== Group H Mutations: Auditable Leave Ledger & Exact Reversal ==================== */
  const runLeaveAccrualRule = useCallback(
    (ruleId: string, periodLabel: string): MutationOutcome => {
      const rule = leaveAccrualRules.find((r) => r.id === ruleId);
      if (!rule) return { ok: false, message: 'قانون استحقاق یافت نشد.' };
      if (rule.lastExecutedPeriod === periodLabel) {
        pushToast('warning', `استحقاق برای دوره ${periodLabel} قبلاً اجرا شده است.`);
        return { ok: false, message: 'برای این دوره قبلاً اجرا شده است.' };
      }
      const eligibleEmps = hrm.employees.filter(
        (e) =>
          (e.status === 'active' || e.status === 'on_leave') &&
          rule.eligibleEmploymentTypes.includes(e.employmentType)
      );
      const year = Number(periodLabel.slice(0, 4)) || 2026;
      const now = todayIso();
      const newEntries: LeaveBalanceEntry[] = eligibleEmps.map((e) => ({
        id: makeId('lbe-acc'),
        workspaceId: activeWorkspaceId,
        employeeId: e.id,
        leaveTypeId: rule.leaveTypeId,
        year,
        entryType: 'accrual',
        deltaDays: rule.daysPerCycle,
        referenceAccrualPeriod: periodLabel,
        note: `اجرای خودکار قانون «${rule.name}» برای دوره ${periodLabel}`,
        actorName,
        createdAt: now,
      }));
      updateRepo((prev) => ({
        ...prev,
        hrmLeaveBalanceEntries: [...newEntries, ...(prev.hrmLeaveBalanceEntries ?? [])],
        hrmLeaveAccrualRules: (prev.hrmLeaveAccrualRules ?? []).map((r) =>
          r.id === ruleId ? { ...r, lastExecutedPeriod: periodLabel } : r
        ),
        hrmAuditEventsV2: [
          appendAudit('leave_accrual', ruleId, 'executed', {
            afterSummary: `${newEntries.length} ردیف استحقاق (+${rule.daysPerCycle} روز) برای دوره ${periodLabel}`,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', `استحقاق مرخصی برای ${newEntries.length} کارمند در دفترکل ثبت شد.`);
      return { ok: true, message: 'استحقاق اجرا شد.' };
    },
    [leaveAccrualRules, hrm.employees, activeWorkspaceId, actorName, updateRepo, appendAudit, pushToast]
  );

  const recordManualLeaveAdjustment = useCallback(
    (input: {
      employeeId: string;
      leaveTypeId: string;
      deltaDays: number;
      note: string;
    }): MutationOutcome => {
      if (!Number.isFinite(input.deltaDays) || input.deltaDays === 0) {
        return { ok: false, message: 'مقدار تعدیل باید غیرصفر باشد.' };
      }
      if (!input.note.trim()) {
        return { ok: false, message: 'ثبت دلیل تعدیل دستی در دفترکل الزامی است.' };
      }
      const entry: LeaveBalanceEntry = {
        id: makeId('lbe-adj'),
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        leaveTypeId: input.leaveTypeId,
        year: 2026,
        entryType: 'manual_adjustment',
        deltaDays: input.deltaDays,
        note: input.note.trim(),
        actorName,
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmLeaveBalanceEntries: [entry, ...(prev.hrmLeaveBalanceEntries ?? [])],
        hrmAuditEventsV2: [
          appendAudit('leave_ledger', entry.id, 'manual_adjustment', {
            afterSummary: `${input.deltaDays > 0 ? '+' : ''}${input.deltaDays} روز`,
            reason: input.note.trim(),
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', 'تعدیل دستی با موفقیت در دفترکل مرخصی ثبت شد.');
      return { ok: true, message: 'تعدیل ثبت شد.', id: entry.id };
    },
    [activeWorkspaceId, actorName, updateRepo, appendAudit, pushToast]
  );

  const approveLeaveWithLedger = useCallback(
    (requestId: string): MutationOutcome => {
      const req = hrm.leaveRequests.find((r) => r.id === requestId);
      if (!req) return { ok: false, message: 'درخواست مرخصی یافت نشد.' };
      const leaveType = hrm.leaveTypes.find((t) => t.id === req.leaveTypeId);
      const policy = leavePolicies.find((p) => p.leaveTypeId === req.leaveTypeId);

      const consRes = buildApprovedLeaveConsumptionEntry(
        req,
        leaveBalanceEntries,
        hrm.holidays,
        leaveType,
        actorName,
        todayIso(),
        policy?.allowNegativeBalance ?? false
      );
      if (!consRes.ok || !consRes.entry) {
        pushToast('warning', consRes.error ?? 'خطا در ثبت کسر دفترکل مرخصی.');
        return { ok: false, message: consRes.error ?? 'خطا در کسر مرخصی.' };
      }

      const v1Res = hrm.decideLeaveRequest(requestId, 'approved', 'تأیید و ثبت کسر دقیق در دفترکل مرخصی');
      if (!v1Res.ok) return v1Res;

      updateRepo((prev) => ({
        ...prev,
        hrmLeaveBalanceEntries: [consRes.entry!, ...(prev.hrmLeaveBalanceEntries ?? [])],
        hrmAuditEventsV2: [
          appendAudit('leave_request', requestId, 'approved_with_ledger_consumption', {
            afterSummary: `کسر ${Math.abs(consRes.entry!.deltaDays)} روز کاری در دفترکل`,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      return { ok: true, message: 'مرخصی تأیید و ردیف کسر در دفترکل ثبت شد.' };
    },
    [hrm, leavePolicies, leaveBalanceEntries, actorName, updateRepo, appendAudit, pushToast]
  );

  const cancelApprovedLeaveWithReversal = useCallback(
    (requestId: string): MutationOutcome => {
      const req = hrm.leaveRequests.find((r) => r.id === requestId);
      if (!req) return { ok: false, message: 'درخواست یافت نشد.' };

      const revRes = buildLeaveCancellationReversalEntry(
        req,
        leaveBalanceEntries,
        actorName,
        todayIso()
      );
      const v1Res = hrm.decideLeaveRequest(requestId, 'cancelled', 'لغو مرخصی با برگشت کامل مانده در دفترکل');
      if (!v1Res.ok) return v1Res;

      if (revRes.ok && revRes.entry) {
        updateRepo((prev) => ({
          ...prev,
          hrmLeaveBalanceEntries: [revRes.entry!, ...(prev.hrmLeaveBalanceEntries ?? [])],
          hrmAuditEventsV2: [
            appendAudit('leave_request', requestId, 'cancelled_with_ledger_reversal', {
              afterSummary: `برگشت +${revRes.entry!.deltaDays} روز به مانده دفترکل`,
            }),
            ...(prev.hrmAuditEventsV2 ?? []),
          ],
        }));
      }
      return { ok: true, message: 'مرخصی لغو و مانده در دفترکل برگشت داده شد.' };
    },
    [hrm, leaveBalanceEntries, actorName, updateRepo, appendAudit]
  );

  /* ==================== Group I Mutations: Review Templates & Immutable Finalization ==================== */
  const updateReviewTemplateWeights = useCallback(
    (templateId: string, updatedCriteria: ReviewCriterion[]): MutationOutcome => {
      const sum = updatedCriteria.reduce((s, c) => s + c.weightPercent, 0);
      if (sum !== 100) {
        pushToast('warning', `مجموع اوزان الگو باید دقیقاً ۱۰۰٪ باشد (فعلی: ${sum}٪).`);
        return { ok: false, message: 'جمع اوزان باید ۱۰۰٪ باشد.' };
      }
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmReviewTemplates: (prev.hrmReviewTemplates ?? []).map((t) =>
          t.id === templateId ? { ...t, criteria: updatedCriteria, updatedAt: now } : t
        ),
        // Notice: finalized PerformanceReviewSnapshots are NEVER touched!
        hrmAuditEventsV2: [
          appendAudit('review_template', templateId, 'weights_updated', {
            afterSummary: 'به‌روزرسانی اوزان الگو (نتایج اسنپ‌شات ارزیابی‌های نهایی‌شده بدون تغییر حفظ شد)',
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', 'اوزان الگو به‌روزرسانی شد؛ اسنپ‌شات ارزیابی‌های نهایی‌شده بدون تغییر ماندند.');
      return { ok: true, message: 'الگو به‌روزرسانی شد.' };
    },
    [updateRepo, appendAudit, pushToast]
  );

  const finalizeReviewWithImmutableSnapshot = useCallback(
    (reviewId: string, templateId?: string | null): MutationOutcome => {
      const rev = hrm.performanceReviews.find((r) => r.id === reviewId);
      if (!rev) return { ok: false, message: 'ارزیابی یافت نشد.' };
      const cycle = hrm.reviewCycles.find((c) => c.id === rev.cycleId);
      if (!cycle) return { ok: false, message: 'دوره ارزیابی یافت نشد.' };
      const template = templateId
        ? reviewTemplates.find((t) => t.id === templateId) ?? null
        : reviewTemplates[0] ?? null;

      const snapRes = buildImmutableReviewSnapshot(rev, cycle, template, actorName, todayIso());
      if (!snapRes.ok || !snapRes.snapshot) {
        pushToast('warning', snapRes.error ?? 'امکان نهایی‌سازی ارزیابی نیست.');
        return { ok: false, message: snapRes.error ?? 'خطا در نهایی‌سازی.' };
      }

      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmPerformanceReviews: prev.hrmPerformanceReviews.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                status: 'finalized',
                weightedScorePercent: snapRes.snapshot!.frozenFinalScorePercent,
                finalizedAt: now,
                updatedAt: now,
              }
            : r
        ),
        hrmReviewSnapshots: [
          snapRes.snapshot!,
          ...(prev.hrmReviewSnapshots ?? []).filter((s) => s.reviewId !== reviewId),
        ],
        hrmAuditEventsV2: [
          appendAudit('performance_review', reviewId, 'finalized_immutable_snapshot', {
            afterSummary: `امتیاز نهایی قفل‌شده: ${snapRes.snapshot!.frozenFinalScorePercent}٪`,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast(
        'success',
        `ارزیابی نهایی و با اسنپ‌شات غیرقابل‌تغییر (${snapRes.snapshot.frozenFinalScorePercent}٪) قفل شد.`
      );
      return { ok: true, message: 'اسنپ‌شات غیرقابل‌تغییر ثبت شد.' };
    },
    [hrm.performanceReviews, hrm.reviewCycles, reviewTemplates, actorName, updateRepo, appendAudit, pushToast]
  );

  const addPeerFeedback = useCallback(
    (input: {
      reviewId: string;
      employeeId: string;
      rating: number;
      relationshipLabel: string;
      comment: string;
    }): MutationOutcome => {
      if (!input.comment.trim()) return { ok: false, message: 'متن بازخورد همکار الزامی است.' };
      const fb: PeerFeedbackRecord = {
        id: makeId('pfb'),
        workspaceId: activeWorkspaceId,
        reviewId: input.reviewId,
        employeeId: input.employeeId,
        peerEmployeeId: hrm.selfServiceEmployee?.id ?? hrm.employees[0]?.id ?? '',
        peerName: actorName,
        relationshipLabel: input.relationshipLabel.trim() || 'همکار تیمی',
        rating: Math.min(5, Math.max(1, input.rating)),
        comment: input.comment.trim(),
        submittedAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmPeerFeedbacks: [fb, ...(prev.hrmPeerFeedbacks ?? [])],
      }));
      pushToast('success', 'بازخورد همکار ثبت شد.');
      return { ok: true, message: 'بازخورد ثبت شد.', id: fb.id };
    },
    [activeWorkspaceId, hrm.selfServiceEmployee, hrm.employees, actorName, updateRepo, pushToast]
  );

  const createDevelopmentPlan = useCallback(
    (input: {
      employeeId: string;
      title: string;
      targetDate: string;
      actionSteps: string;
    }): MutationOutcome => {
      if (!input.title.trim()) return { ok: false, message: 'عنوان برنامه توسعه الزامی است.' };
      const plan: DevelopmentActionPlan = {
        id: makeId('devp'),
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        title: input.title.trim(),
        targetDate: input.targetDate || todayIso(),
        status: 'planned',
        actionSteps: input.actionSteps.trim(),
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmDevelopmentPlans: [plan, ...(prev.hrmDevelopmentPlans ?? [])],
      }));
      pushToast('success', 'برنامه توسعه فردی ثبت شد.');
      return { ok: true, message: 'برنامه توسعه ثبت شد.', id: plan.id };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  /* ==================== Group J Mutations: Required Skills, Verification & Training Programs ==================== */
  const addPositionRequiredSkill = useCallback(
    (input: {
      positionId: string;
      skillId: string;
      requiredProficiency: ProficiencyLevel;
      mandatory: boolean;
    }): MutationOutcome => {
      const exists = positionRequiredSkills.some(
        (r) => r.positionId === input.positionId && r.skillId === input.skillId
      );
      if (exists) {
        pushToast('warning', 'این مهارت قبلاً برای سمت انتخاب‌شده ثبت شده است.');
        return { ok: false, message: 'مهارت تکراری است.' };
      }
      const req: PositionRequiredSkill = {
        id: makeId('prs'),
        workspaceId: activeWorkspaceId,
        positionId: input.positionId,
        skillId: input.skillId,
        requiredProficiency: input.requiredProficiency,
        mandatory: input.mandatory,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmPositionRequiredSkills: [req, ...(prev.hrmPositionRequiredSkills ?? [])],
      }));
      pushToast('success', 'الزام مهارتی سمت شغلی ثبت شد.');
      return { ok: true, message: 'الزام مهارتی ثبت شد.', id: req.id };
    },
    [positionRequiredSkills, activeWorkspaceId, updateRepo, pushToast]
  );

  const verifyEmployeeSkillRecord = useCallback(
    (employeeSkillId: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        hrmEmployeeSkills: prev.hrmEmployeeSkills.map((es) =>
          es.id === employeeSkillId
            ? { ...es, verifiedByName: actorName, updatedAt: todayIso() }
            : es
        ),
      }));
      pushToast('success', 'مهارت کارمند توسط منابع انسانی تأیید رسمی شد.');
      return { ok: true, message: 'تأیید شد.' };
    },
    [actorName, updateRepo, pushToast]
  );

  const createTrainingProgram = useCallback(
    (input: {
      code: string;
      title: string;
      category: TrainingProgram['category'];
      providerLabel: string;
      durationHours: number;
      grantsCertification: boolean;
      certificationValidityMonths: number | null;
    }): MutationOutcome => {
      if (!input.code.trim() || !input.title.trim()) {
        return { ok: false, message: 'کد و عنوان دوره آموزشی الزامی است.' };
      }
      const prog: TrainingProgram = {
        id: makeId('tprog'),
        workspaceId: activeWorkspaceId,
        code: input.code.trim().toUpperCase(),
        title: input.title.trim(),
        category: input.category,
        providerLabel: input.providerLabel.trim() || 'آکادمی داخلی تدبیر',
        durationHours: Math.max(1, input.durationHours || 4),
        relatedSkillIds: [],
        grantsCertification: input.grantsCertification,
        certificationValidityMonths: input.grantsCertification
          ? input.certificationValidityMonths ?? 12
          : null,
        active: true,
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmTrainingPrograms: [prog, ...(prev.hrmTrainingPrograms ?? [])],
      }));
      pushToast('success', 'برنامه آموزشی جدید در کاتالوگ ثبت شد.');
      return { ok: true, message: 'برنامه آموزشی ثبت شد.', id: prog.id };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const assignTrainingProgram = useCallback(
    (input: { programId: string; employeeId: string; dueDate: string; mandatory: boolean }): MutationOutcome => {
      const item: TrainingAssignment = {
        id: makeId('tass'),
        workspaceId: activeWorkspaceId,
        programId: input.programId,
        employeeId: input.employeeId,
        assignedByName: actorName,
        assignedAt: todayIso(),
        dueDate: input.dueDate || todayIso(),
        mandatory: input.mandatory,
        status: 'assigned',
      };
      updateRepo((prev) => ({
        ...prev,
        hrmTrainingAssignments: [item, ...(prev.hrmTrainingAssignments ?? [])],
      }));
      pushToast('success', 'دوره آموزشی به کارمند تخصیص داده شد.');
      return { ok: true, message: 'تخصیص انجام شد.', id: item.id };
    },
    [activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  const completeTrainingAssignment = useCallback(
    (assignmentId: string): MutationOutcome => {
      const ass = trainingAssignments.find((a) => a.id === assignmentId);
      if (!ass) return { ok: false, message: 'تخصیص آموزشی یافت نشد.' };
      const prog = trainingPrograms.find((p) => p.id === ass.programId);
      const now = todayIso();
      let certExp: string | null = null;
      if (prog?.grantsCertification && prog.certificationValidityMonths) {
        const dt = new Date(`${now}T00:00:00Z`);
        dt.setUTCMonth(dt.getUTCMonth() + prog.certificationValidityMonths);
        certExp = dt.toISOString().slice(0, 10);
      }
      updateRepo((prev) => ({
        ...prev,
        hrmTrainingAssignments: (prev.hrmTrainingAssignments ?? []).map((a) =>
          a.id === assignmentId
            ? { ...a, status: 'completed', completedAt: now, certificateExpiresAt: certExp }
            : a
        ),
      }));
      pushToast('success', 'تکمیل آموزش و گواهی‌نامه ثبت شد.');
      return { ok: true, message: 'تکمیل شد.' };
    },
    [trainingAssignments, trainingPrograms, updateRepo, pushToast]
  );

  /* ==================== Group M Mutations: Settings, Actor Role, Migration & Backup ==================== */
  const updateHrSettings = useCallback(
    (patch: Partial<HRSettingsConfig>): MutationOutcome => {
      const next: HRSettingsConfig = {
        ...settingsConfig,
        ...patch,
        workspaceId: activeWorkspaceId,
        updatedAt: todayIso(),
      };
      updateRepo((prev) => {
        const list = prev.hrmSettingsConfigs ?? [];
        const exists = list.some((c) => c.workspaceId === activeWorkspaceId);
        return {
          ...prev,
          hrmSettingsConfigs: exists
            ? list.map((c) => (c.workspaceId === activeWorkspaceId ? next : c))
            : [...list, next],
          hrmAuditEventsV2: [
            appendAudit('hr_settings', activeWorkspaceId, 'updated', {
              afterSummary: `نقش فعال: ${next.activeActorRole} | پیشوند کد: ${next.employeeCodePrefix}`,
            }),
            ...(prev.hrmAuditEventsV2 ?? []),
          ],
        };
      });
      pushToast('success', 'تنظیمات منابع انسانی ذخیره شد.');
      return { ok: true, message: 'ذخیره شد.' };
    },
    [settingsConfig, activeWorkspaceId, updateRepo, appendAudit, pushToast]
  );

  const reRunSchemaV8Migration = useCallback((): MutationOutcome => {
    updateRepo((prev) => migrateRepoToHrmV8(prev, { nowIso: todayIso(), explicitReRun: true }));
    pushToast('success', 'بررسی و همگام‌سازی تکرارپذیر نسخه ۸ بدون از دست رفتن داده‌ها انجام شد.');
    return { ok: true, message: 'مهاجرت نسخه ۸ تأیید شد.' };
  }, [updateRepo, pushToast]);

  const exportHrmV2BackupJson = useCallback(() => {
    const json = createHrmRecoveryExportJson(repo, activeWorkspaceId);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tadbir-hrm-v2-${activeWorkspaceId}-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'فایل پشتیبان نمایشی HRM 2.0 (JSON) دریافت شد.');
  }, [repo, activeWorkspaceId, pushToast]);

  /* ==================== Additional HRM 2.0 Complete Lifecycle & Cross-Module Operations ==================== */

  // Rehire Former Employee (Section 10: preserves prior engagements & contracts, creates Engagement #N+1)
  const rehireEmployee = useCallback(
    (input: {
      employeeId: string;
      rehireDate: string;
      employmentType: EmploymentType;
      departmentId: string | null;
      positionId: string | null;
      reason: string;
    }): MutationOutcome => {
      const emp = hrm.employees.find((e) => e.id === input.employeeId);
      if (!emp) return { ok: false, message: 'کارمند یافت نشد.' };
      const now = todayIso();
      const engRes = buildRehireEngagement({
        employee: emp,
        existingEngagements: engagements,
        rehireDate: input.rehireDate || now,
        employmentType: input.employmentType,
        reason: input.reason,
        nowIso: now,
      });
      if (!engRes.ok || !engRes.engagement) {
        pushToast('warning', engRes.error ?? 'امکان استخدام مجدد نیست.');
        return { ok: false, message: engRes.error ?? 'امکان استخدام مجدد نیست.' };
      }

      const newPa: EmployeePositionAssignment = {
        id: makeId('pa-rehire'),
        workspaceId: activeWorkspaceId,
        employeeId: emp.id,
        departmentId: input.departmentId ?? emp.departmentId,
        positionId: input.positionId ?? emp.positionId,
        assignmentType: 'primary',
        effectiveFrom: input.rehireDate || now,
        effectiveTo: null,
        reason: input.reason.trim() || `انتصاب جدید در دوره همکاری شماره ${engRes.engagement.engagementNumber}`,
        changedByName: actorName,
        createdAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        hrmEmployees: prev.hrmEmployees.map((e) =>
          e.id === emp.id
            ? {
                ...e,
                status: 'active',
                employmentType: input.employmentType,
                departmentId: input.departmentId ?? e.departmentId,
                positionId: input.positionId ?? e.positionId,
                startDate: input.rehireDate || now,
                terminationDate: null,
                terminationReason: null,
                updatedAt: now,
              }
            : e
        ),
        hrmEngagements: [engRes.engagement!, ...(prev.hrmEngagements ?? [])],
        hrmPositionAssignments: [newPa, ...(prev.hrmPositionAssignments ?? [])],
        hrmEmploymentHistory: [
          {
            id: makeId('ehist'),
            workspaceId: activeWorkspaceId,
            employeeId: emp.id,
            eventType: 'rehired',
            effectiveDate: input.rehireDate || now,
            summary: `استخدام مجدد (دوره شماره ${engRes.engagement!.engagementNumber}) با حفظ کامل سوابق قبلی`,
            previousValue: emp.status,
            newValue: input.reason.trim() || 'همکاری مجدد سازمانی',
            actorName,
            createdAt: now,
          },
          ...prev.hrmEmploymentHistory,
        ],
        hrmAuditEventsV2: [
          appendAudit('employee', emp.id, 'rehired', {
            beforeSummary: emp.status,
            afterSummary: `active (دوره همکاری #${engRes.engagement!.engagementNumber})`,
            reason: input.reason.trim(),
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', `همکاری مجدد ${emp.fullName} (دوره شماره ${engRes.engagement.engagementNumber}) با حفظ تاریخچه قبلی ثبت شد.`);
      return { ok: true, message: 'همکاری مجدد ثبت شد.', id: engRes.engagement.id };
    },
    [hrm.employees, engagements, activeWorkspaceId, actorName, updateRepo, appendAudit, pushToast]
  );

  // Form-based Recruitment Application (Section 12: references FormVersion, optional Campaign & CRMContact, NEVER auto-creates CRM Lead)
  const submitFormBasedApplication = useCallback(
    (input: {
      jobOpeningId: string;
      fullName: string;
      email: string;
      phone: string;
      sourceFormId: string | null;
      sourceCampaignId: string | null;
      linkedCrmContactId: string | null;
      sourceLabel: string;
    }): MutationOutcome => {
      if (!input.jobOpeningId || !input.fullName.trim()) {
        return { ok: false, message: 'انتخاب فرصت شغلی و نام نامزد الزامی است.' };
      }
      const form = input.sourceFormId ? wsForms.find((f) => f.id === input.sourceFormId) : null;
      const now = todayIso();
      const candId = makeId('cand');
      const appId = makeId('app');

      updateRepo((prev) => ({
        ...prev,
        hrmCandidates: [
          {
            id: candId,
            workspaceId: activeWorkspaceId,
            fullName: input.fullName.trim(),
            email: input.email.trim() || 'candidate.demo@tadbir.ir',
            phone: input.phone.trim() || '۰۹۱۲۰۰۰۰۰۰۰',
            sourceLabel: input.sourceLabel.trim() || (form ? `فرم: ${form.title}` : 'درخواست مستقیم'),
            currentRoleLabel: 'متقاضی جذب (ورودی فرم)',
            skills: [],
            sourceFormId: form?.id ?? null,
            sourceCampaignId: input.sourceCampaignId || null,
            linkedCrmContactId: input.linkedCrmContactId || null,
            notes: form
              ? `درخواست ثبت‌شده از فرم «${form.title}» (بدون ایجاد خودکار سرنخ CRM یا کاربر تدبیر)`
              : 'ثبت مستقیم در قیف جذب',
            convertedEmployeeId: null,
            createdAt: now,
            updatedAt: now,
          },
          ...prev.hrmCandidates,
        ],
        hrmJobApplications: [
          {
            id: appId,
            workspaceId: activeWorkspaceId,
            jobOpeningId: input.jobOpeningId,
            candidateId: candId,
            stage: 'applied',
            sourceFormSubmissionId: form ? `fver:${form.currentVersionId}` : null,
            assessmentScore: null,
            demoOfferStatus: 'none',
            interviews: [],
            convertedEmployeeId: null,
            appliedAt: now,
            updatedAt: now,
          },
          ...prev.hrmJobApplications,
        ],
        hrmAuditEventsV2: [
          appendAudit('job_application', appId, 'form_application_received', {
            afterSummary: `${input.fullName.trim()} ← ${form ? form.title : input.sourceLabel}`,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', `درخواست نامزد «${input.fullName.trim()}» ثبت شد (بدون ایجاد سرنخ CRM).`);
      return { ok: true, message: 'درخواست استخدام ثبت شد.', id: appId };
    },
    [wsForms, activeWorkspaceId, updateRepo, appendAudit, pushToast]
  );

  const updateInterviewStatus = useCallback(
    (interviewId: string, status: InterviewRecord['status'], note?: string): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        hrmInterviews: (prev.hrmInterviews ?? []).map((iv) =>
          iv.id === interviewId ? { ...iv, status, notes: note ?? iv.notes } : iv
        ),
        hrmAuditEventsV2: [
          appendAudit('interview', interviewId, `status_${status}`, { reason: note }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', 'وضعیت جلسه مصاحبه به‌روزرسانی شد.');
      return { ok: true, message: 'به‌روزرسانی شد.' };
    },
    [updateRepo, appendAudit, pushToast]
  );

  // Full Contract Lifecycle (Section 17: Create Draft, Renew with Snapshot, Terminate with Snapshot)
  const createContractDraft = useCallback(
    (input: {
      employeeId: string;
      title: string;
      employmentType: EmploymentType;
      startDate: string;
      endDate: string | null;
      weeklyHours: number;
      fictionalCompensationSummary: string;
    }): MutationOutcome => {
      if (!activePermission.canManageContracts) {
        pushToast('warning', 'نقش فعلی مجوز مدیریت و صدور قرارداد ندارد.');
        return { ok: false, message: 'دسترسی مدیریت قرارداد محدود است.' };
      }
      if (!input.employeeId || !input.title.trim()) {
        return { ok: false, message: 'انتخاب کارمند و عنوان قرارداد الزامی است.' };
      }
      const res = hrm.createOrRenewContract({
        employeeId: input.employeeId,
        title: input.title.trim(),
        employmentType: input.employmentType,
        startDate: input.startDate || todayIso(),
        endDate: input.endDate || null,
        weeklyHours: Math.max(4, input.weeklyHours || 40),
        fictionalCompensationSummary:
          input.fictionalCompensationSummary.trim() ||
          'خلاصه نمایشی جبران خدمات (فاقد ارزش حقوقی و بدون ارتباط با حقوق و دستمزد)',
      });
      if (res.ok) {
        updateRepo((prev) => ({
          ...prev,
          hrmAuditEventsV2: [
            appendAudit('contract', res.id ?? makeId('ctr'), 'draft_created', {
              afterSummary: input.title.trim(),
            }),
            ...(prev.hrmAuditEventsV2 ?? []),
          ],
        }));
      }
      return res;
    },
    [activePermission.canManageContracts, hrm, updateRepo, appendAudit, pushToast]
  );

  const renewContractWithSnapshot = useCallback(
    (contractId: string, newEndDate: string): MutationOutcome => {
      if (!activePermission.canManageContracts) {
        pushToast('warning', 'نقش فعلی مجوز تمدید قرارداد ندارد.');
        return { ok: false, message: 'دسترسی محدود است.' };
      }
      const ctr = hrm.contracts.find((c) => c.id === contractId);
      if (!ctr) return { ok: false, message: 'قرارداد یافت نشد.' };
      if (!newEndDate || (ctr.endDate && newEndDate <= ctr.endDate)) {
        pushToast('warning', 'تاریخ پایان تمدید باید پس از تاریخ پایان فعلی قرارداد باشد.');
        return { ok: false, message: 'تاریخ تمدید نامعتبر است.' };
      }
      const now = todayIso();
      const updatedCtr = { ...ctr, endDate: newEndDate, status: 'active' as const, updatedAt: now };
      const revision = createImmutableContractRevision(
        updatedCtr,
        contractRevisions,
        'renewed_snapshot',
        actorName,
        now
      );
      updateRepo((prev) => ({
        ...prev,
        hrmContracts: prev.hrmContracts.map((c) => (c.id === contractId ? updatedCtr : c)),
        hrmContractRevisions: [revision, ...(prev.hrmContractRevisions ?? [])],
        hrmAuditEventsV2: [
          appendAudit('contract', ctr.id, 'renewed_with_snapshot', {
            beforeSummary: ctr.endDate ?? 'نامحدود',
            afterSummary: `${newEndDate} (اسنپ‌شات نسخه ${revision.revisionNumber})`,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', `قرارداد ${ctr.contractNumber} تا ${newEndDate} تمدید و اسنپ‌شات نسخه ${revision.revisionNumber} قفل شد.`);
      return { ok: true, message: 'قرارداد تمدید شد.' };
    },
    [activePermission.canManageContracts, hrm.contracts, contractRevisions, actorName, updateRepo, appendAudit, pushToast]
  );

  const terminateContractWithSnapshot = useCallback(
    (contractId: string, reason: string): MutationOutcome => {
      if (!activePermission.canManageContracts) {
        pushToast('warning', 'نقش فعلی مجوز خاتمه قرارداد ندارد.');
        return { ok: false, message: 'دسترسی محدود است.' };
      }
      const ctr = hrm.contracts.find((c) => c.id === contractId);
      if (!ctr) return { ok: false, message: 'قرارداد یافت نشد.' };
      const now = todayIso();
      const res = hrm.transitionContractStatus(contractId, 'terminated');
      if (!res.ok) return res;
      const revision = createImmutableContractRevision(
        { ...ctr, status: 'terminated', updatedAt: now },
        contractRevisions,
        'terminated_snapshot',
        actorName,
        now
      );
      updateRepo((prev) => ({
        ...prev,
        hrmContractRevisions: [revision, ...(prev.hrmContractRevisions ?? [])],
        hrmAuditEventsV2: [
          appendAudit('contract', ctr.id, 'terminated_with_snapshot', {
            afterSummary: `خاتمه قرارداد ${ctr.contractNumber}`,
            reason: reason.trim() || 'خاتمه ثبت‌شده قرارداد',
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      return { ok: true, message: 'قرارداد خاتمه یافت و اسنپ‌شات ذخیره شد.' };
    },
    [activePermission.canManageContracts, hrm, contractRevisions, actorName, updateRepo, appendAudit, pushToast]
  );

  // Attendance Correction Submission, Schedule Exceptions, Shift Swaps & Timesheet Period Decision (Sections 18–21)
  const submitAttendanceCorrection = useCallback(
    (input: {
      attendanceRecordId: string;
      requestedCheckIn: string;
      requestedCheckOut: string;
      reason: string;
    }): MutationOutcome => {
      const rec = hrm.attendanceRecords.find((r) => r.id === input.attendanceRecordId);
      if (!rec) return { ok: false, message: 'رکورد حضور و غیاب یافت نشد.' };
      if (!input.reason.trim()) {
        pushToast('warning', 'ثبت دلیل درخواست اصلاح تردد الزامی است.');
        return { ok: false, message: 'دلیل الزامی است.' };
      }
      const corr: AttendanceCorrectionRequest = {
        id: makeId('acorr'),
        workspaceId: activeWorkspaceId,
        attendanceRecordId: rec.id,
        employeeId: rec.employeeId,
        workDate: rec.date,
        previousCheckIn: rec.checkInTime,
        previousCheckOut: rec.checkOutTime,
        requestedCheckIn: input.requestedCheckIn || rec.checkInTime,
        requestedCheckOut: input.requestedCheckOut || rec.checkOutTime,
        reason: input.reason.trim(),
        status: 'pending',
        requestedByName: actorName,
        requestedAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmAttendanceCorrections: [corr, ...(prev.hrmAttendanceCorrections ?? [])],
        hrmAuditEventsV2: [
          appendAudit('attendance_correction', corr.id, 'submitted', {
            beforeSummary: `${rec.checkInTime ?? '—'} تا ${rec.checkOutTime ?? '—'}`,
            afterSummary: `${corr.requestedCheckIn ?? '—'} تا ${corr.requestedCheckOut ?? '—'}`,
            reason: corr.reason,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', 'درخواست اصلاح تردد برای بررسی و تأیید ثبت شد.');
      return { ok: true, message: 'درخواست اصلاح تردد ثبت شد.', id: corr.id };
    },
    [hrm.attendanceRecords, activeWorkspaceId, actorName, updateRepo, appendAudit, pushToast]
  );

  const createScheduleException = useCallback(
    (input: {
      employeeId: string;
      date: string;
      exceptionType: ScheduleException['exceptionType'];
      overrideStartTime?: string;
      overrideEndTime?: string;
      reason: string;
    }): MutationOutcome => {
      if (!input.employeeId || !input.date || !input.reason.trim()) {
        return { ok: false, message: 'کارمند، تاریخ و دلیل استثنای برنامه کاری الزامی است.' };
      }
      const exc: ScheduleException = {
        id: makeId('sexc'),
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        date: input.date,
        exceptionType: input.exceptionType,
        overrideStartTime: input.overrideStartTime || null,
        overrideEndTime: input.overrideEndTime || null,
        reason: input.reason.trim(),
        status: 'approved',
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmScheduleExceptions: [exc, ...(prev.hrmScheduleExceptions ?? [])],
        hrmAuditEventsV2: [
          appendAudit('schedule_exception', exc.id, 'recorded', {
            afterSummary: `${exc.date} (${exc.exceptionType})`,
            reason: exc.reason,
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', 'استثنای برنامه کاری ثبت شد.');
      return { ok: true, message: 'ثبت شد.', id: exc.id };
    },
    [activeWorkspaceId, updateRepo, appendAudit, pushToast]
  );

  const createShiftSwapRequest = useCallback(
    (input: {
      requesterEmployeeId: string;
      targetEmployeeId: string;
      swapDate: string;
      reason: string;
    }): MutationOutcome => {
      const check = validateShiftSwap({
        workspaceId: activeWorkspaceId,
        requesterEmployeeId: input.requesterEmployeeId,
        targetEmployeeId: input.targetEmployeeId,
        swapDate: input.swapDate,
        employees: hrm.employees,
      });
      if (!check.ok) {
        pushToast('warning', check.error ?? 'درخواست جابه‌جایی شیفت نامعتبر است.');
        return { ok: false, message: check.error ?? 'نامعتبر است.' };
      }
      const swap: ShiftSwapRequest = {
        id: makeId('sswp'),
        workspaceId: activeWorkspaceId,
        requesterEmployeeId: input.requesterEmployeeId,
        targetEmployeeId: input.targetEmployeeId,
        swapDate: input.swapDate,
        reason: input.reason.trim() || 'درخواست هماهنگی جابه‌جایی شیفت',
        status: 'pending',
        createdAt: todayIso(),
      };
      updateRepo((prev) => ({
        ...prev,
        hrmShiftSwapRequests: [swap, ...(prev.hrmShiftSwapRequests ?? [])],
      }));
      pushToast('success', 'درخواست جابه‌جایی شیفت ثبت شد.');
      return { ok: true, message: 'ثبت شد.', id: swap.id };
    },
    [activeWorkspaceId, hrm.employees, updateRepo, pushToast]
  );

  const decideShiftSwapRequest = useCallback(
    (swapId: string, decision: 'approved' | 'rejected'): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        hrmShiftSwapRequests: (prev.hrmShiftSwapRequests ?? []).map((s) =>
          s.id === swapId ? { ...s, status: decision, decidedByName: actorName } : s
        ),
        hrmAuditEventsV2: [
          appendAudit('shift_swap', swapId, decision),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', decision === 'approved' ? 'جابه‌جایی شیفت تأیید شد.' : 'درخواست جابه‌جایی شیفت رد شد.');
      return { ok: true, message: 'تصمیم ثبت شد.' };
    },
    [actorName, updateRepo, appendAudit, pushToast]
  );

  const decideTimesheetPeriod = useCallback(
    (periodId: string, decision: 'approved' | 'rejected'): MutationOutcome => {
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmTimesheetPeriods: (prev.hrmTimesheetPeriods ?? []).map((tp) =>
          tp.id === periodId
            ? { ...tp, status: decision, reviewedByName: actorName, reviewedAt: now }
            : tp
        ),
        hrmAuditEventsV2: [
          appendAudit('timesheet_period', periodId, decision, {
            afterSummary:
              decision === 'approved'
                ? 'تأیید تایم‌شیت دوره‌ای (بدون تولید خودکار سند مالی یا حقوق)'
                : 'رد تایم‌شیت دوره‌ای',
          }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast(
        'success',
        decision === 'approved'
          ? 'تایم‌شیت دوره‌ای تأیید شد (هیچ سند مالی/حقوقی به‌صورت خودکار ایجاد نشد).'
          : 'تایم‌شیت دوره‌ای برای بازنگری رد شد.'
      );
      return { ok: true, message: 'وضعیت تایم‌شیت ثبت شد.' };
    },
    [actorName, updateRepo, appendAudit, pushToast]
  );

  // Leave Policy Management & Real Workflows Routing (Sections 22, 24, 33)
  const upsertLeavePolicy = useCallback(
    (input: {
      id?: string;
      leaveTypeId: string;
      name: string;
      annualEntitlementDays: number;
      carryOverCapDays: number;
      allowNegativeBalance: boolean;
      excludeHolidaysFromCount: boolean;
      requiresWorkflowApproval: boolean;
    }): MutationOutcome => {
      if (!activePermission.canConfigureHrAdmin) {
        pushToast('warning', 'نقش فعلی مجوز تغییر سیاست‌های مرخصی ندارد.');
        return { ok: false, message: 'دسترسی محدود است.' };
      }
      if (!input.name.trim()) return { ok: false, message: 'عنوان سیاست مرخصی الزامی است.' };
      const pol: LeavePolicy = {
        id: input.id ?? makeId('lpol'),
        workspaceId: activeWorkspaceId,
        leaveTypeId: input.leaveTypeId,
        name: input.name.trim(),
        annualEntitlementDays: Math.max(0, input.annualEntitlementDays),
        carryOverCapDays: Math.max(0, input.carryOverCapDays),
        allowNegativeBalance: input.allowNegativeBalance,
        excludeHolidaysFromCount: input.excludeHolidaysFromCount,
        requiresWorkflowApproval: input.requiresWorkflowApproval,
        active: true,
      };
      updateRepo((prev) => {
        const list = prev.hrmLeavePolicies ?? [];
        const exists = list.some((p) => p.id === pol.id);
        return {
          ...prev,
          hrmLeavePolicies: exists ? list.map((p) => (p.id === pol.id ? pol : p)) : [pol, ...list],
          hrmAuditEventsV2: [
            appendAudit('leave_policy', pol.id, exists ? 'updated' : 'created', {
              afterSummary: `${pol.name} (${pol.annualEntitlementDays} روز/سال)`,
            }),
            ...(prev.hrmAuditEventsV2 ?? []),
          ],
        };
      });
      pushToast('success', 'سیاست مرخصی ذخیره شد.');
      return { ok: true, message: 'سیاست مرخصی ذخیره شد.', id: pol.id };
    },
    [activePermission.canConfigureHrAdmin, activeWorkspaceId, updateRepo, appendAudit, pushToast]
  );

  const routeLeaveToWorkflow = useCallback(
    (requestId: string): MutationOutcome => {
      const req = hrm.leaveRequests.find((r) => r.id === requestId);
      if (!req) return { ok: false, message: 'درخواست مرخصی یافت نشد.' };
      const emp = hrm.employees.find((e) => e.id === req.employeeId);
      const res = workflows.emitCrossModuleTrigger({
        sourceModule: 'hrm',
        sourceEvent: 'hrm_leave_submitted',
        sourceEntityType: 'leave_request',
        sourceEntityId: req.id,
        sourceEntityLabel: `درخواست مرخصی ${emp?.fullName ?? req.employeeId} (${req.startDate} تا ${req.endDate})`,
        triggerEventId: `hrm-leave-wf-${req.id}`,
        variables: {
          leaveRequestId: req.id,
          employeeId: req.employeeId,
          requestedWorkingDays: req.requestedWorkingDays,
        },
      });
      if (res.ok) {
        updateRepo((prev) => ({
          ...prev,
          hrmAuditEventsV2: [
            appendAudit('leave_request', req.id, 'routed_to_workflows', {
              afterSummary: `ارجاع به گردش کار تأیید (${res.id ?? 'Workflows'})`,
            }),
            ...(prev.hrmAuditEventsV2 ?? []),
          ],
        }));
      }
      return res;
    },
    [hrm.leaveRequests, hrm.employees, workflows, updateRepo, appendAudit]
  );

  // Performance Templates Creation, Dev Plan Progress & Finalized Review Revision (Sections 25–26)
  const createReviewTemplate = useCallback(
    (input: { name: string; description: string; criteria: ReviewCriterion[] }): MutationOutcome => {
      const sum = input.criteria.reduce((s, c) => s + c.weightPercent, 0);
      if (!input.name.trim()) return { ok: false, message: 'عنوان الگو الزامی است.' };
      if (sum !== 100) {
        pushToast('warning', `مجموع اوزان باید ۱۰۰٪ باشد (فعلی: ${sum}٪).`);
        return { ok: false, message: 'مجموع اوزان باید ۱۰۰٪ باشد.' };
      }
      const now = todayIso();
      const tpl: ReviewTemplate = {
        id: makeId('rtpl'),
        workspaceId: activeWorkspaceId,
        name: input.name.trim(),
        description: input.description.trim() || 'الگوی ارزیابی عملکرد قابل استفاده مجدد',
        criteria: input.criteria,
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmReviewTemplates: [tpl, ...(prev.hrmReviewTemplates ?? [])],
      }));
      pushToast('success', 'الگوی ارزیابی عملکرد جدید ایجاد شد.');
      return { ok: true, message: 'ایجاد شد.', id: tpl.id };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const progressDevelopmentPlan = useCallback(
    (planId: string, status: DevelopmentActionPlan['status']): MutationOutcome => {
      updateRepo((prev) => ({
        ...prev,
        hrmDevelopmentPlans: (prev.hrmDevelopmentPlans ?? []).map((dp) =>
          dp.id === planId ? { ...dp, status } : dp
        ),
      }));
      pushToast('success', 'وضعیت برنامه توسعه فردی به‌روزرسانی شد.');
      return { ok: true, message: 'به‌روزرسانی شد.' };
    },
    [updateRepo, pushToast]
  );

  const requestFinalizedReviewRevision = useCallback(
    (reviewId: string, reason: string): MutationOutcome => {
      if (!reason.trim()) {
        pushToast('warning', 'ذکر دلیل صریح برای ثبت درخواست بازنگری ارزیابی نهایی‌شده الزامی است.');
        return { ok: false, message: 'دلیل الزامی است.' };
      }
      const rev = hrm.performanceReviews.find((r) => r.id === reviewId);
      if (!rev) return { ok: false, message: 'ارزیابی یافت نشد.' };
      const res = hrm.createHrRequest({
        employeeId: rev.employeeId,
        type: 'info_change',
        title: `درخواست بازنگری رسمی ارزیابی نهایی‌شده (${reviewId})`,
        details: `دلیل بازنگری: ${reason.trim()} — اسنپ‌شات قفل‌شده قبلی بدون دستکاری در تاریخچه باقی می‌ماند.`,
        priority: 'normal',
      });
      if (res.ok) {
        updateRepo((prev) => ({
          ...prev,
          hrmAuditEventsV2: [
            appendAudit('performance_review', reviewId, 'revision_requested', {
              reason: reason.trim(),
              afterSummary: 'اسنپ‌شات تاریخی بدون تغییر حفظ شد',
            }),
            ...(prev.hrmAuditEventsV2 ?? []),
          ],
        }));
      }
      return res;
    },
    [hrm, updateRepo, appendAudit, pushToast]
  );

  // Custom Employee Fields (Sections 6 & 35)
  const addCustomEmployeeFieldDef = useCallback(
    (input: {
      fieldKey: string;
      label: string;
      fieldType: CustomEmployeeFieldDef['fieldType'];
      confidential: boolean;
    }): MutationOutcome => {
      if (!activePermission.canConfigureHrAdmin) {
        pushToast('warning', 'نقش فعلی مجوز تعریف فیلد سفارشی HR ندارد.');
        return { ok: false, message: 'دسترسی محدود است.' };
      }
      if (!input.fieldKey.trim() || !input.label.trim()) {
        return { ok: false, message: 'کلید و برچسب فیلد سفارشی الزامی است.' };
      }
      const def: CustomEmployeeFieldDef = {
        id: makeId('cfdef'),
        workspaceId: activeWorkspaceId,
        fieldKey: input.fieldKey.trim().toLowerCase().replace(/\s+/g, '_'),
        label: input.label.trim(),
        fieldType: input.fieldType,
        confidential: input.confidential,
        active: true,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmCustomFieldDefs: [def, ...(prev.hrmCustomFieldDefs ?? [])],
        hrmAuditEventsV2: [
          appendAudit('custom_field', def.id, 'created', { afterSummary: def.label }),
          ...(prev.hrmAuditEventsV2 ?? []),
        ],
      }));
      pushToast('success', 'فیلد سفارشی کارمند ثبت شد.');
      return { ok: true, message: 'فیلد سفارشی ثبت شد.', id: def.id };
    },
    [activePermission.canConfigureHrAdmin, activeWorkspaceId, updateRepo, appendAudit, pushToast]
  );

  const setCustomEmployeeFieldValue = useCallback(
    (employeeId: string, fieldDefId: string, value: string): MutationOutcome => {
      const now = todayIso();
      updateRepo((prev) => {
        const list = prev.hrmCustomFieldValues ?? [];
        const existing = list.find(
          (v) => v.workspaceId === activeWorkspaceId && v.employeeId === employeeId && v.fieldDefId === fieldDefId
        );
        if (existing) {
          return {
            ...prev,
            hrmCustomFieldValues: list.map((v) =>
              v.id === existing.id ? { ...v, value: value.trim(), updatedAt: now } : v
            ),
          };
        }
        const newVal: CustomEmployeeFieldValue = {
          id: makeId('cfv'),
          workspaceId: activeWorkspaceId,
          employeeId,
          fieldDefId,
          value: value.trim(),
          updatedAt: now,
        };
        return {
          ...prev,
          hrmCustomFieldValues: [newVal, ...list],
        };
      });
      pushToast('success', 'مقدار فیلد سفارشی کارمند ذخیره شد.');
      return { ok: true, message: 'ذخیره شد.' };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  return {
    hrm,
    schemaVersion: repo.schemaVersion,
    activeWorkspaceId,
    actorName,
    wsWorkflowDefinitions,
    wsWorkflowInstances,
    wsForms,
    wsCampaigns,
    wsCrmContacts,
    wsFinanceProjects,

    // v2 Collections
    engagements,
    orgUnits,
    jobLevels,
    employmentTypeDefs,
    positionAssignments,
    customFieldDefs,
    customFieldValues,
    pipelines,
    recruitmentSources,
    interviews,
    interviewFeedbacks,
    candidateAssessments,
    offers,
    hiringDecisions,
    onboardingDependencies,
    accessRequests,
    exitRecords,
    contractRevisions,
    workCalendars,
    shiftDefinitions,
    scheduleExceptions,
    shiftSwapRequests,
    attendanceCorrections,
    timesheetPeriods,
    leavePolicies,
    leaveAccrualRules,
    leaveBalanceEntries,
    reviewTemplates,
    reviewSnapshots,
    peerFeedbacks,
    developmentPlans,
    positionRequiredSkills,
    trainingPrograms,
    trainingAssignments,
    settingsConfig,
    permissionRoles,
    activePermission,
    auditEventsV2,
    migrationReport: repo.hrmMigrationReport ?? null,

    // Derived Reports & Helpers
    reports,
    skillGaps,
    contractExpiryAlerts,
    getLeaveLedgerSummary,
    getAuthoritativeScore,
    detectDuplicates: (input: { employeeCode?: string; fullName: string; workEmail?: string }) =>
      detectPotentialDuplicateEmployees(input, hrm.employees),

    // Mutations
    createOrganizationalUnit,
    recordPositionAssignment,
    rehireEmployee,
    importFictionalEmployees,
    submitFormBasedApplication,
    createInterview,
    updateInterviewStatus,
    submitInterviewFeedback,
    recordCandidateAssessment,
    createEmploymentOffer,
    transitionOfferStatus,
    convertAcceptedOfferToEmployee,
    toggleOnboardingStepGuarded,
    createAccessRequest,
    completeAccessRequest,
    recordOffboardingExit,
    createContractDraft,
    activateContractWithSnapshot,
    renewContractWithSnapshot,
    terminateContractWithSnapshot,
    createShiftDefinition,
    submitAttendanceCorrection,
    decideAttendanceCorrection,
    createScheduleException,
    createShiftSwapRequest,
    decideShiftSwapRequest,
    createTimesheetPeriod,
    decideTimesheetPeriod,
    upsertLeavePolicy,
    routeLeaveToWorkflow,
    runLeaveAccrualRule,
    recordManualLeaveAdjustment,
    approveLeaveWithLedger,
    cancelApprovedLeaveWithReversal,
    createReviewTemplate,
    updateReviewTemplateWeights,
    finalizeReviewWithImmutableSnapshot,
    requestFinalizedReviewRevision,
    addPeerFeedback,
    createDevelopmentPlan,
    progressDevelopmentPlan,
    addPositionRequiredSkill,
    verifyEmployeeSkillRecord,
    createTrainingProgram,
    assignTrainingProgram,
    completeTrainingAssignment,
    addCustomEmployeeFieldDef,
    setCustomEmployeeFieldValue,
    updateHrSettings,
    reRunSchemaV8Migration,
    exportHrmV2BackupJson,
  };
}

export type UseHrmV2Return = ReturnType<typeof useHrmV2>;
