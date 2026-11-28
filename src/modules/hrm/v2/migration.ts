/* ============================================================================
 * TADBIR Comprehensive — Non-Destructive Idempotent Schema v8 Migration (HRM 2.0)
 * Safely upgrades schemaVersion 1..7 repositories to schemaVersion 8:
 * - Preserves 100% of existing IDs & records across ALL modules
 * - Backfills Engagements, PositionAssignments, ContractRevisions, LeaveBalanceEntries,
 *   and PerformanceReviewSnapshots from existing v1 HRM records
 * - Strictly idempotent: repeated runs produce zero duplicates
 * ============================================================================ */

import type { EngagementRepositoryState } from '../../engagement/types';
import { createImmutableContractRevision, buildImmutableReviewSnapshot } from './engine';
import { createInitialHrmV2Slice } from './seedData';
import type {
  ContractRevision,
  EmployeeEngagement,
  EmployeePositionAssignment,
  HrmMigrationReport,
  LeaveBalanceEntry,
  PerformanceReviewSnapshot,
} from './types';

export const HRM_CURRENT_SCHEMA_VERSION = 8;

export function createHrmRecoveryExportJson(
  repo: EngagementRepositoryState,
  workspaceId: string
): string {
  const filterWs = <T extends { workspaceId: string }>(arr: T[] | undefined) =>
    (arr ?? []).filter((item) => item.workspaceId === workspaceId);

  return JSON.stringify(
    {
      exportType: 'tadbir_hrm_v2_fictional_backup',
      disclaimer: 'داده‌های نمایشی منابع انسانی تدبیر — فاقد اطلاعات هویتی واقعی، پزشکی یا فیش حقوقی',
      exportedAt: new Date().toISOString(),
      schemaVersion: repo.schemaVersion,
      workspaceId,
      hrmV1: {
        departments: filterWs(repo.hrmDepartments),
        positions: filterWs(repo.hrmPositions),
        employees: filterWs(repo.hrmEmployees),
        reportingRelationships: filterWs(repo.hrmReportingRelationships),
        employmentHistory: filterWs(repo.hrmEmploymentHistory),
        jobOpenings: filterWs(repo.hrmJobOpenings),
        candidates: filterWs(repo.hrmCandidates),
        jobApplications: filterWs(repo.hrmJobApplications),
        onboardingTemplates: filterWs(repo.hrmOnboardingTemplates),
        onboardingProcesses: filterWs(repo.hrmOnboardingProcesses),
        contracts: filterWs(repo.hrmContracts),
        workSchedules: filterWs(repo.hrmWorkSchedules),
        scheduleAssignments: filterWs(repo.hrmScheduleAssignments),
        attendanceRecords: filterWs(repo.hrmAttendanceRecords),
        timesheetEntries: filterWs(repo.hrmTimesheetEntries),
        leaveTypes: filterWs(repo.hrmLeaveTypes),
        leaveBalances: filterWs(repo.hrmLeaveBalances),
        leaveRequests: filterWs(repo.hrmLeaveRequests),
        holidays: filterWs(repo.hrmHolidays),
        absences: filterWs(repo.hrmAbsences),
        reviewCycles: filterWs(repo.hrmReviewCycles),
        performanceReviews: filterWs(repo.hrmPerformanceReviews),
        employeeGoals: filterWs(repo.hrmEmployeeGoals),
        skills: filterWs(repo.hrmSkills),
        employeeSkills: filterWs(repo.hrmEmployeeSkills),
        trainings: filterWs(repo.hrmTrainings),
        documents: filterWs(repo.hrmDocuments),
        requests: filterWs(repo.hrmRequests),
      },
      hrmV2: {
        engagements: filterWs(repo.hrmEngagements),
        organizationalUnits: filterWs(repo.hrmOrganizationalUnits),
        jobLevels: filterWs(repo.hrmJobLevels),
        employmentTypeDefs: filterWs(repo.hrmEmploymentTypeDefs),
        positionAssignments: filterWs(repo.hrmPositionAssignments),
        recruitmentPipelines: filterWs(repo.hrmRecruitmentPipelines),
        interviews: filterWs(repo.hrmInterviews),
        employmentOffers: filterWs(repo.hrmEmploymentOffers),
        exitRecords: filterWs(repo.hrmExitRecords),
        contractRevisions: filterWs(repo.hrmContractRevisions),
        workCalendars: filterWs(repo.hrmWorkCalendars),
        shiftDefinitions: filterWs(repo.hrmShiftDefinitions),
        attendanceCorrections: filterWs(repo.hrmAttendanceCorrections),
        timesheetPeriods: filterWs(repo.hrmTimesheetPeriods),
        leavePolicies: filterWs(repo.hrmLeavePolicies),
        leaveAccrualRules: filterWs(repo.hrmLeaveAccrualRules),
        leaveBalanceEntries: filterWs(repo.hrmLeaveBalanceEntries),
        reviewTemplates: filterWs(repo.hrmReviewTemplates),
        reviewSnapshots: filterWs(repo.hrmReviewSnapshots),
        positionRequiredSkills: filterWs(repo.hrmPositionRequiredSkills),
        trainingPrograms: filterWs(repo.hrmTrainingPrograms),
        trainingAssignments: filterWs(repo.hrmTrainingAssignments),
      },
    },
    null,
    2
  );
}

export function migrateRepoToHrmV8(
  rawRepo: EngagementRepositoryState,
  options?: { nowIso?: string; explicitReRun?: boolean }
): EngagementRepositoryState {
  const nowIso = options?.nowIso ?? new Date().toISOString().slice(0, 10);
  const defaults = createInitialHrmV2Slice();
  const prevVersion = rawRepo.schemaVersion ?? 7;

  const hrmEngagements: EmployeeEngagement[] = Array.isArray(rawRepo.hrmEngagements)
    ? [...rawRepo.hrmEngagements]
    : [...defaults.hrmEngagements];
  const hrmPositionAssignments: EmployeePositionAssignment[] = Array.isArray(
    rawRepo.hrmPositionAssignments
  )
    ? [...rawRepo.hrmPositionAssignments]
    : [...defaults.hrmPositionAssignments];
  const hrmContractRevisions: ContractRevision[] = Array.isArray(rawRepo.hrmContractRevisions)
    ? [...rawRepo.hrmContractRevisions]
    : [...defaults.hrmContractRevisions];
  const hrmLeaveBalanceEntries: LeaveBalanceEntry[] = Array.isArray(rawRepo.hrmLeaveBalanceEntries)
    ? [...rawRepo.hrmLeaveBalanceEntries]
    : [...defaults.hrmLeaveBalanceEntries];
  const hrmReviewSnapshots: PerformanceReviewSnapshot[] = Array.isArray(rawRepo.hrmReviewSnapshots)
    ? [...rawRepo.hrmReviewSnapshots]
    : [...defaults.hrmReviewSnapshots];

  let backfilledEngagements = 0;
  let backfilledPositionAssignments = 0;
  let backfilledContractRevisions = 0;
  let backfilledLeaveLedgerEntries = 0;
  let backfilledReviewSnapshots = 0;

  // 1. Backfill missing EmployeeEngagement & primary EmployeePositionAssignment for every existing Employee
  const empHasEngagement = new Set(hrmEngagements.map((e) => e.employeeId));
  const empHasAssignment = new Set(hrmPositionAssignments.map((p) => p.employeeId));

  for (const emp of rawRepo.hrmEmployees ?? []) {
    if (!empHasEngagement.has(emp.id)) {
      hrmEngagements.push({
        id: `eng-mig-${emp.id}`,
        workspaceId: emp.workspaceId,
        employeeId: emp.id,
        employerOrganizationId: emp.workspaceId === 'ws-ava-sales' ? 'org-ava-pars' : null,
        engagementNumber: 1,
        employmentType: emp.employmentType,
        startDate: emp.startDate || emp.hireDate || nowIso,
        endDate: emp.terminationDate ?? null,
        status:
          emp.status === 'terminated' || emp.status === 'archived'
            ? 'ended'
            : emp.status === 'preboarding'
              ? 'preboarding'
              : 'active',
        endReason: emp.terminationReason ?? null,
        createdAt: emp.createdAt || nowIso,
      });
      empHasEngagement.add(emp.id);
      backfilledEngagements += 1;
    }

    if (!empHasAssignment.has(emp.id) && (emp.departmentId || emp.positionId)) {
      hrmPositionAssignments.push({
        id: `pa-mig-${emp.id}`,
        workspaceId: emp.workspaceId,
        employeeId: emp.id,
        departmentId: emp.departmentId,
        positionId: emp.positionId,
        assignmentType: 'primary',
        effectiveFrom: emp.startDate || emp.hireDate || nowIso,
        effectiveTo: emp.terminationDate ?? null,
        reason: 'انتقال خودکار از نسخه قبلی HRM',
        changedByName: 'مهاجرت نسخه ۸',
        createdAt: emp.createdAt || nowIso,
      });
      empHasAssignment.add(emp.id);
      backfilledPositionAssignments += 1;
    }
  }

  // 2. Backfill immutable ContractRevision snapshot for active/terminated contracts lacking one
  const contractHasRevision = new Set(hrmContractRevisions.map((r) => r.contractId));
  for (const ctr of rawRepo.hrmContracts ?? []) {
    if (
      (ctr.status === 'active' || ctr.status === 'expired' || ctr.status === 'terminated') &&
      !contractHasRevision.has(ctr.id)
    ) {
      hrmContractRevisions.push(
        createImmutableContractRevision(
          ctr,
          hrmContractRevisions,
          'activated_snapshot',
          'مهاجرت نسخه ۸',
          ctr.updatedAt || nowIso
        )
      );
      contractHasRevision.add(ctr.id);
      backfilledContractRevisions += 1;
    }
  }

  // 3. Backfill auditable LeaveBalanceEntry from v1 LeaveBalance + approved LeaveRequests (idempotently)
  const existingOpeningKeys = new Set(
    hrmLeaveBalanceEntries
      .filter((e) => e.entryType === 'opening_allocation')
      .map((e) => `${e.employeeId}::${e.leaveTypeId}::${e.year}`)
  );
  for (const bal of rawRepo.hrmLeaveBalances ?? []) {
    const key = `${bal.employeeId}::${bal.leaveTypeId}::${bal.year}`;
    if (!existingOpeningKeys.has(key)) {
      const opening = bal.allocatedDays + bal.carriedOverDays + bal.adjustmentDays;
      hrmLeaveBalanceEntries.push({
        id: `lbe-mig-open-${bal.id}`,
        workspaceId: bal.workspaceId,
        employeeId: bal.employeeId,
        leaveTypeId: bal.leaveTypeId,
        year: bal.year,
        entryType: 'opening_allocation',
        deltaDays: opening,
        note: 'انتقال خودکار مانده اولیه از نسخه قبلی HRM',
        actorName: 'مهاجرت نسخه ۸',
        createdAt: nowIso,
      });
      existingOpeningKeys.add(key);
      backfilledLeaveLedgerEntries += 1;
    }
  }

  const existingConsumedReqIds = new Set(
    hrmLeaveBalanceEntries
      .filter((e) => e.entryType === 'approved_consumption' && e.referenceLeaveRequestId)
      .map((e) => e.referenceLeaveRequestId as string)
  );
  for (const req of rawRepo.hrmLeaveRequests ?? []) {
    if (req.status === 'approved' && !existingConsumedReqIds.has(req.id)) {
      const year = Number(req.startDate.slice(0, 4)) || 2026;
      hrmLeaveBalanceEntries.push({
        id: `lbe-cons-${req.id}`,
        workspaceId: req.workspaceId,
        employeeId: req.employeeId,
        leaveTypeId: req.leaveTypeId,
        year,
        entryType: 'approved_consumption',
        deltaDays: -req.requestedWorkingDays,
        referenceLeaveRequestId: req.id,
        note: `ثبت خودکار کسر مرخصی تأییدشده قبلی (${req.startDate} تا ${req.endDate})`,
        actorName: req.reviewerName ?? 'مهاجرت نسخه ۸',
        createdAt: req.decidedAt ?? req.createdAt ?? nowIso,
      });
      existingConsumedReqIds.add(req.id);
      backfilledLeaveLedgerEntries += 1;
    }
  }

  // 4. Backfill immutable PerformanceReviewSnapshot for already finalized/released reviews
  const existingSnapshotReviewIds = new Set(hrmReviewSnapshots.map((s) => s.reviewId));
  const cycleMap = new Map((rawRepo.hrmReviewCycles ?? []).map((c) => [c.id, c]));
  for (const rev of rawRepo.hrmPerformanceReviews ?? []) {
    if (
      (rev.status === 'finalized' || rev.status === 'released') &&
      !existingSnapshotReviewIds.has(rev.id)
    ) {
      const cycle = cycleMap.get(rev.cycleId);
      if (cycle) {
        const res = buildImmutableReviewSnapshot(
          rev,
          cycle,
          null,
          'مهاجرت نسخه ۸',
          rev.finalizedAt ?? rev.updatedAt ?? nowIso
        );
        if (res.ok && res.snapshot) {
          hrmReviewSnapshots.push(res.snapshot);
          existingSnapshotReviewIds.add(rev.id);
          backfilledReviewSnapshots += 1;
        }
      }
    }
  }

  const shouldRecordReport =
    prevVersion < HRM_CURRENT_SCHEMA_VERSION ||
    options?.explicitReRun ||
    !rawRepo.hrmMigrationReport;

  const effectiveTargetVersion = Math.max(prevVersion, HRM_CURRENT_SCHEMA_VERSION);

  const hrmMigrationReport: HrmMigrationReport = shouldRecordReport
    ? {
        migratedAt: nowIso,
        fromSchemaVersion: prevVersion,
        toSchemaVersion: effectiveTargetVersion,
        preservedEmployees: (rawRepo.hrmEmployees ?? []).length,
        preservedDepartments: (rawRepo.hrmDepartments ?? []).length,
        preservedLeaveRequests: (rawRepo.hrmLeaveRequests ?? []).length,
        backfilledEngagements,
        backfilledPositionAssignments,
        backfilledContractRevisions,
        backfilledLeaveLedgerEntries,
        backfilledReviewSnapshots,
        notes: [
          'تمامی شناسه‌ها و رکوردهای قبلی HRM و سایر ماژول‌ها بدون حذف یا بازنویسی مخرب حفظ شدند.',
          'اجرای مجدد مهاجرت کاملاً تکرارپذیر (Idempotent) است و نسخه اسکیماهای بالاتر (مانند CRM v9) را تنزل نمی‌دهد.',
        ],
      }
    : rawRepo.hrmMigrationReport!;

  return {
    ...rawRepo,
    schemaVersion: effectiveTargetVersion,
    hrmEngagements,
    hrmOrganizationalUnits: Array.isArray(rawRepo.hrmOrganizationalUnits)
      ? rawRepo.hrmOrganizationalUnits
      : defaults.hrmOrganizationalUnits,
    hrmJobLevels: Array.isArray(rawRepo.hrmJobLevels) ? rawRepo.hrmJobLevels : defaults.hrmJobLevels,
    hrmEmploymentTypeDefs: Array.isArray(rawRepo.hrmEmploymentTypeDefs)
      ? rawRepo.hrmEmploymentTypeDefs
      : defaults.hrmEmploymentTypeDefs,
    hrmPositionAssignments,
    hrmCustomFieldDefs: Array.isArray(rawRepo.hrmCustomFieldDefs)
      ? rawRepo.hrmCustomFieldDefs
      : defaults.hrmCustomFieldDefs,
    hrmCustomFieldValues: Array.isArray(rawRepo.hrmCustomFieldValues)
      ? rawRepo.hrmCustomFieldValues
      : defaults.hrmCustomFieldValues,

    hrmRecruitmentPipelines: Array.isArray(rawRepo.hrmRecruitmentPipelines)
      ? rawRepo.hrmRecruitmentPipelines
      : defaults.hrmRecruitmentPipelines,
    hrmRecruitmentSources: Array.isArray(rawRepo.hrmRecruitmentSources)
      ? rawRepo.hrmRecruitmentSources
      : defaults.hrmRecruitmentSources,
    hrmInterviews: Array.isArray(rawRepo.hrmInterviews)
      ? rawRepo.hrmInterviews
      : defaults.hrmInterviews,
    hrmInterviewFeedbacks: Array.isArray(rawRepo.hrmInterviewFeedbacks)
      ? rawRepo.hrmInterviewFeedbacks
      : defaults.hrmInterviewFeedbacks,
    hrmCandidateAssessments: Array.isArray(rawRepo.hrmCandidateAssessments)
      ? rawRepo.hrmCandidateAssessments
      : defaults.hrmCandidateAssessments,
    hrmEmploymentOffers: Array.isArray(rawRepo.hrmEmploymentOffers)
      ? rawRepo.hrmEmploymentOffers
      : defaults.hrmEmploymentOffers,
    hrmHiringDecisions: Array.isArray(rawRepo.hrmHiringDecisions)
      ? rawRepo.hrmHiringDecisions
      : defaults.hrmHiringDecisions,

    hrmOnboardingDependencies: Array.isArray(rawRepo.hrmOnboardingDependencies)
      ? rawRepo.hrmOnboardingDependencies
      : defaults.hrmOnboardingDependencies,
    hrmAccessRequests: Array.isArray(rawRepo.hrmAccessRequests)
      ? rawRepo.hrmAccessRequests
      : defaults.hrmAccessRequests,
    hrmExitRecords: Array.isArray(rawRepo.hrmExitRecords)
      ? rawRepo.hrmExitRecords
      : defaults.hrmExitRecords,

    hrmContractRevisions,

    hrmWorkCalendars: Array.isArray(rawRepo.hrmWorkCalendars)
      ? rawRepo.hrmWorkCalendars
      : defaults.hrmWorkCalendars,
    hrmShiftDefinitions: Array.isArray(rawRepo.hrmShiftDefinitions)
      ? rawRepo.hrmShiftDefinitions
      : defaults.hrmShiftDefinitions,
    hrmScheduleExceptions: Array.isArray(rawRepo.hrmScheduleExceptions)
      ? rawRepo.hrmScheduleExceptions
      : defaults.hrmScheduleExceptions,
    hrmShiftSwapRequests: Array.isArray(rawRepo.hrmShiftSwapRequests)
      ? rawRepo.hrmShiftSwapRequests
      : defaults.hrmShiftSwapRequests,
    hrmAttendanceCorrections: Array.isArray(rawRepo.hrmAttendanceCorrections)
      ? rawRepo.hrmAttendanceCorrections
      : defaults.hrmAttendanceCorrections,
    hrmTimesheetPeriods: Array.isArray(rawRepo.hrmTimesheetPeriods)
      ? rawRepo.hrmTimesheetPeriods
      : defaults.hrmTimesheetPeriods,

    hrmLeavePolicies: Array.isArray(rawRepo.hrmLeavePolicies)
      ? rawRepo.hrmLeavePolicies
      : defaults.hrmLeavePolicies,
    hrmLeaveAccrualRules: Array.isArray(rawRepo.hrmLeaveAccrualRules)
      ? rawRepo.hrmLeaveAccrualRules
      : defaults.hrmLeaveAccrualRules,
    hrmLeaveBalanceEntries,

    hrmReviewTemplates: Array.isArray(rawRepo.hrmReviewTemplates)
      ? rawRepo.hrmReviewTemplates
      : defaults.hrmReviewTemplates,
    hrmReviewSnapshots,
    hrmPeerFeedbacks: Array.isArray(rawRepo.hrmPeerFeedbacks)
      ? rawRepo.hrmPeerFeedbacks
      : defaults.hrmPeerFeedbacks,
    hrmDevelopmentPlans: Array.isArray(rawRepo.hrmDevelopmentPlans)
      ? rawRepo.hrmDevelopmentPlans
      : defaults.hrmDevelopmentPlans,

    hrmPositionRequiredSkills: Array.isArray(rawRepo.hrmPositionRequiredSkills)
      ? rawRepo.hrmPositionRequiredSkills
      : defaults.hrmPositionRequiredSkills,
    hrmTrainingPrograms: Array.isArray(rawRepo.hrmTrainingPrograms)
      ? rawRepo.hrmTrainingPrograms
      : defaults.hrmTrainingPrograms,
    hrmTrainingAssignments: Array.isArray(rawRepo.hrmTrainingAssignments)
      ? rawRepo.hrmTrainingAssignments
      : defaults.hrmTrainingAssignments,

    hrmSettingsConfigs: Array.isArray(rawRepo.hrmSettingsConfigs)
      ? rawRepo.hrmSettingsConfigs
      : defaults.hrmSettingsConfigs,
    hrmPermissionRoles: Array.isArray(rawRepo.hrmPermissionRoles)
      ? rawRepo.hrmPermissionRoles
      : defaults.hrmPermissionRoles,
    hrmAuditEventsV2: Array.isArray(rawRepo.hrmAuditEventsV2)
      ? rawRepo.hrmAuditEventsV2
      : defaults.hrmAuditEventsV2,
    hrmMigrationReport,
  };
}
