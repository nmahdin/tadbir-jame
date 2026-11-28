/* ============================================================================
 * TADBIR Comprehensive — HRM 2.0 Pure Domain Engine
 * Deterministic, side-effect-free rules covering Scenarios A–K & Section 34 Reports.
 * ============================================================================ */

import {
  computeAttendanceMetrics,
  computeWeightedReviewScore,
  countWorkingLeaveDays,
} from '../rules';
import type {
  AttendanceRecord,
  Candidate,
  Department,
  Employee,
  EmployeeSkillRecord,
  EmploymentContract,
  EmploymentType,
  HolidayRecord,
  JobApplication,
  JobOpening,
  JobPosition,
  LeaveRequest,
  LeaveType,
  OnboardingProcess,
  PerformanceReview,
  ProficiencyLevel,
  ReviewCycle,
  TimesheetEntry,
  TrainingRecord,
  WorkSchedule,
} from '../types';
import type {
  AttendanceCorrectionRequest,
  ContractRevision,
  EmployeeEngagement,
  EmployeePositionAssignment,
  EmploymentOffer,
  EmploymentOfferStatus,
  LeaveBalanceEntry,
  OnboardingStepDependency,
  PerformanceReviewSnapshot,
  PositionRequiredSkill,
  ReviewTemplate,
  ShiftDefinition,
  TrainingAssignment,
} from './types';

/* ==================== 1. Offer Lifecycle State Machine ==================== */

const OFFER_TRANSITIONS: Record<EmploymentOfferStatus, EmploymentOfferStatus[]> = {
  draft: ['pending_approval', 'issued', 'withdrawn'],
  pending_approval: ['issued', 'draft', 'withdrawn'],
  issued: ['accepted', 'rejected', 'expired', 'withdrawn'],
  accepted: [],
  rejected: [],
  expired: [],
  withdrawn: [],
};

export function canTransitionOfferStatus(
  from: EmploymentOfferStatus,
  to: EmploymentOfferStatus
): boolean {
  if (from === to) return false;
  return OFFER_TRANSITIONS[from].includes(to);
}

/* ==================== 2. Duplicate Employee Detection ==================== */

export interface EmployeeDuplicateMatch {
  existingEmployeeId: string;
  employeeCode: string;
  fullName: string;
  reasons: string[];
}

export function detectPotentialDuplicateEmployees(
  candidateInput: { employeeCode?: string; fullName: string; workEmail?: string },
  existingEmployees: Employee[],
  excludeEmployeeId?: string
): EmployeeDuplicateMatch[] {
  const normCode = (candidateInput.employeeCode ?? '').trim().toUpperCase();
  const normName = candidateInput.fullName.trim().toLowerCase();
  const normEmail = (candidateInput.workEmail ?? '').trim().toLowerCase();

  const matches: EmployeeDuplicateMatch[] = [];
  for (const emp of existingEmployees) {
    if (excludeEmployeeId && emp.id === excludeEmployeeId) continue;
    const reasons: string[] = [];
    if (normCode && emp.employeeCode.trim().toUpperCase() === normCode) {
      reasons.push('کد پرسنلی تکراری');
    }
    if (normEmail && emp.workEmail.trim().toLowerCase() === normEmail) {
      reasons.push('ایمیل سازمانی تکراری');
    }
    if (normName && emp.fullName.trim().toLowerCase() === normName) {
      reasons.push('نام کامل مشابه');
    }
    if (reasons.length > 0) {
      matches.push({
        existingEmployeeId: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        reasons,
      });
    }
  }
  return matches;
}

/* ==================== 3. Position Assignment Overlap Guard ==================== */

function datesOverlap(
  aStart: string,
  aEnd: string | null,
  bStart: string,
  bEnd: string | null
): boolean {
  const effectiveAEnd = aEnd ?? '9999-12-31';
  const effectiveBEnd = bEnd ?? '9999-12-31';
  return aStart <= effectiveBEnd && bStart <= effectiveAEnd;
}

export function validatePositionAssignment(
  employeeId: string,
  assignmentType: EmployeePositionAssignment['assignmentType'],
  effectiveFrom: string,
  effectiveTo: string | null,
  existingAssignments: EmployeePositionAssignment[],
  allowOverlappingPrimary = false
): { ok: boolean; error?: string } {
  if (!effectiveFrom) {
    return { ok: false, error: 'تاریخ شروع انتصاب الزامی است.' };
  }
  if (effectiveTo && effectiveTo < effectiveFrom) {
    return { ok: false, error: 'تاریخ پایان انتصاب نمی‌تواند پیش از تاریخ شروع باشد.' };
  }
  if (assignmentType === 'primary' && !allowOverlappingPrimary) {
    const overlap = existingAssignments.find(
      (a) =>
        a.employeeId === employeeId &&
        a.assignmentType === 'primary' &&
        datesOverlap(effectiveFrom, effectiveTo, a.effectiveFrom, a.effectiveTo)
    );
    if (overlap) {
      return {
        ok: false,
        error: `تداخل با انتصاب اصلی فعال از ${overlap.effectiveFrom} وجود دارد. ابتدا انتصاب قبلی را خاتمه دهید یا انتقال ثبت کنید.`,
      };
    }
  }
  return { ok: true };
}

/* ==================== 4. Onboarding Dependency & Overdue Engine ==================== */

export function getBlockedOnboardingSteps(
  process: OnboardingProcess,
  dependencies: OnboardingStepDependency[]
): Record<string, string[]> {
  const procDeps = dependencies.filter((d) => d.processId === process.id);
  const stepMap = new Map(process.steps.map((s) => [s.id, s]));
  const blockedBy: Record<string, string[]> = {};

  for (const dep of procDeps) {
    const prereq = stepMap.get(dep.dependsOnStepId);
    if (prereq && prereq.status !== 'completed') {
      if (!blockedBy[dep.stepId]) blockedBy[dep.stepId] = [];
      blockedBy[dep.stepId].push(prereq.title);
    }
  }
  return blockedBy;
}

export function canCompleteOnboardingStep(
  process: OnboardingProcess,
  stepId: string,
  dependencies: OnboardingStepDependency[]
): { ok: boolean; blockers: string[]; error?: string } {
  const blockedMap = getBlockedOnboardingSteps(process, dependencies);
  const blockers = blockedMap[stepId] ?? [];
  if (blockers.length > 0) {
    return {
      ok: false,
      blockers,
      error: `این مرحله وابسته به تکمیل پیش‌نیاز(ها) است: ${blockers.join('، ')}`,
    };
  }
  return { ok: true, blockers: [] };
}

export function detectOverdueOnboardingSteps(
  process: OnboardingProcess,
  referenceDate: string
): Array<{ stepId: string; title: string; dueDate: string; ownerRole: string }> {
  if (process.status === 'completed' || process.status === 'cancelled') return [];
  return process.steps
    .filter((s) => s.status !== 'completed' && s.status !== 'skipped' && s.dueDate < referenceDate)
    .map((s) => ({
      stepId: s.id,
      title: s.title,
      dueDate: s.dueDate,
      ownerRole: s.assignedActorName,
    }));
}

/* ==================== 5. Contract Activation Snapshot, Overlap & Expiry ==================== */

export function validateContractOverlap(
  employeeId: string,
  startDate: string,
  endDate: string | null,
  existingContracts: EmploymentContract[],
  excludeContractId?: string,
  allowOverlap = false
): { ok: boolean; error?: string } {
  if (allowOverlap) return { ok: true };
  const conflicting = existingContracts.find(
    (c) =>
      c.employeeId === employeeId &&
      c.id !== excludeContractId &&
      c.status === 'active' &&
      datesOverlap(startDate, endDate, c.startDate, c.endDate)
  );
    if (conflicting) {
    return {
      ok: false,
      error: `قرارداد فعال دیگری (${conflicting.contractNumber}) با بازه زمانی همپوشان وجود دارد. ابتدا قرارداد قبلی را جایگزین یا خاتمه دهید.`,
    };
  }
  return { ok: true };
}

export function createImmutableContractRevision(
  contract: EmploymentContract,
  existingRevisions: ContractRevision[],
  action: ContractRevision['action'],
  actorName: string,
  frozenAt: string
): ContractRevision {
  const prevCount = existingRevisions.filter((r) => r.contractId === contract.id).length;
  return {
    id: `crev-${contract.id}-${prevCount + 1}`,
    workspaceId: contract.workspaceId,
    contractId: contract.id,
    employeeId: contract.employeeId,
    revisionNumber: prevCount + 1,
    action,
    frozenAt,
    frozenByName: actorName,
    termsSnapshot: {
      contractNumber: contract.contractNumber,
      title: contract.title,
      employmentType: contract.employmentType,
      startDate: contract.startDate,
      endDate: contract.endDate,
      weeklyHours: contract.weeklyHours,
      fictionalCompensationSummary: contract.fictionalCompensationSummary,
      nonBindingNotice:
        'سند نمایشی منابع انسانی تدبیر — فاقد امضای حقوقی و محاسبه رسمی حقوق و دستمزد',
    },
  };
}

export interface ContractExpiryAlert {
  contractId: string;
  contractCode: string;
  employeeId: string;
  endDate: string;
  daysRemaining: number;
  bucket: 'expired' | '30d' | '60d' | '90d';
}

function diffIsoDays(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 9999;
  return Math.round((b - a) / 86_400_000);
}

export function computeContractExpiryAlerts(
  contracts: EmploymentContract[],
  referenceDate: string
): ContractExpiryAlert[] {
  const alerts: ContractExpiryAlert[] = [];
  for (const c of contracts) {
    if (c.status !== 'active' || !c.endDate) continue;
    const days = diffIsoDays(referenceDate, c.endDate);
    if (days <= 90) {
      alerts.push({
        contractId: c.id,
        contractCode: c.contractNumber,
        employeeId: c.employeeId,
        endDate: c.endDate,
        daysRemaining: days,
        bucket: days < 0 ? 'expired' : days <= 30 ? '30d' : days <= 60 ? '60d' : '90d',
      });
    }
  }
  return alerts.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

/* ==================== 6. Shift Math, Attendance Correction & Overtime ==================== */

export function computeShiftAttendanceWithOvertime(
  checkInTime: string | null,
  checkOutTime: string | null,
  shift: ShiftDefinition | WorkSchedule | null
): {
  workedMinutes: number;
  lateMinutes: number;
  overtimeMinutes: number;
  isOvernight: boolean;
  status: AttendanceRecord['status'];
} {
  const scheduleObj: WorkSchedule | null = shift
    ? 'shiftStartTime' in shift
      ? shift
      : {
          id: shift.id,
          workspaceId: shift.workspaceId,
          name: shift.name,
          timezone: 'Asia/Tehran',
          workDays: [6, 0, 1, 2, 3],
          shiftStartTime: shift.startTime,
          shiftEndTime: shift.endTime,
          expectedBreakMinutes: shift.breakMinutes,
          graceLateMinutes: shift.graceLateMinutes,
          isOvernight: shift.isOvernight,
          createdAt: '',
        }
    : null;

  const base = computeAttendanceMetrics({
    checkInTime,
    checkOutTime,
    breakMinutes: scheduleObj?.expectedBreakMinutes ?? 0,
    schedule: scheduleObj,
  });
  const overtimeThreshold =
    shift && 'overtimeThresholdMinutes' in shift ? shift.overtimeThresholdMinutes : 480;
  const overtimeMinutes = Math.max(0, base.workedMinutes - overtimeThreshold);
  return {
    workedMinutes: base.workedMinutes,
    lateMinutes: base.lateMinutes,
    overtimeMinutes,
    isOvernight: Boolean(shift?.isOvernight),
    status: base.status,
  };
}

export function applyApprovedAttendanceCorrection(
  record: AttendanceRecord,
  correction: AttendanceCorrectionRequest,
  shift: ShiftDefinition | WorkSchedule | null
): AttendanceRecord {
  const metrics = computeShiftAttendanceWithOvertime(
    correction.requestedCheckIn,
    correction.requestedCheckOut,
    shift
  );
  return {
    ...record,
    checkInTime: correction.requestedCheckIn,
    checkOutTime: correction.requestedCheckOut,
    workedMinutes: metrics.workedMinutes,
    lateMinutes: metrics.lateMinutes,
    status: metrics.status,
    correctionStatus: 'approved',
    correctionReason: correction.reason,
    reviewedByName: correction.decidedByName ?? correction.requestedByName,
    updatedAt: correction.decidedAt ?? record.updatedAt,
  };
}

/* ==================== 7. Auditable Leave Balance Ledger Engine (Scenario E) ==================== */

export interface LeaveLedgerSummary {
  openingDays: number;
  accruedDays: number;
  manualAdjustmentDays: number;
  consumedDays: number; // positive magnitude of approved consumption
  reversedDays: number; // positive magnitude of cancellation reversals
  netConsumedDays: number; // consumedDays - reversedDays
  pendingRequestedDays: number;
  availableDays: number; // opening + accrued + manualAdjustment - consumed + reversed
  projectedAfterPendingDays: number;
  entryCount: number;
}

export function computeLeaveLedgerBalance(
  entries: LeaveBalanceEntry[],
  employeeId: string,
  leaveTypeId: string,
  year: number,
  leaveRequests: LeaveRequest[] = []
): LeaveLedgerSummary {
  const scoped = entries.filter(
    (e) => e.employeeId === employeeId && e.leaveTypeId === leaveTypeId && e.year === year
  );

  let openingDays = 0;
  let accruedDays = 0;
  let manualAdjustmentDays = 0;
  let consumedDays = 0;
  let reversedDays = 0;

  for (const e of scoped) {
    switch (e.entryType) {
      case 'opening_allocation':
        openingDays += e.deltaDays;
        break;
      case 'accrual':
        accruedDays += e.deltaDays;
        break;
      case 'manual_adjustment':
        manualAdjustmentDays += e.deltaDays;
        break;
      case 'approved_consumption':
        consumedDays += Math.abs(e.deltaDays);
        break;
      case 'cancellation_reversal':
        reversedDays += Math.abs(e.deltaDays);
        break;
    }
  }

  const pendingRequestedDays = leaveRequests
    .filter(
      (r) =>
        r.employeeId === employeeId &&
        r.leaveTypeId === leaveTypeId &&
        Number(r.startDate.slice(0, 4)) === year &&
        r.status === 'submitted'
    )
    .reduce((sum, r) => sum + r.requestedWorkingDays, 0);

  const availableDays = Number(
    (openingDays + accruedDays + manualAdjustmentDays - consumedDays + reversedDays).toFixed(2)
  );
  const netConsumedDays = Number(Math.max(0, consumedDays - reversedDays).toFixed(2));
  const projectedAfterPendingDays = Number((availableDays - pendingRequestedDays).toFixed(2));

  return {
    openingDays: Number(openingDays.toFixed(2)),
    accruedDays: Number(accruedDays.toFixed(2)),
    manualAdjustmentDays: Number(manualAdjustmentDays.toFixed(2)),
    consumedDays: Number(consumedDays.toFixed(2)),
    reversedDays: Number(reversedDays.toFixed(2)),
    netConsumedDays,
    pendingRequestedDays: Number(pendingRequestedDays.toFixed(2)),
    availableDays,
    projectedAfterPendingDays,
    entryCount: scoped.length,
  };
}

export function buildApprovedLeaveConsumptionEntry(
  request: LeaveRequest,
  existingEntries: LeaveBalanceEntry[],
  holidays: HolidayRecord[],
  leaveType: LeaveType | undefined,
  actorName: string,
  nowIso: string,
  allowNegative = false
): { ok: boolean; entry?: LeaveBalanceEntry; error?: string } {
  // Idempotency guard: never double-consume the same leave request
  const alreadyConsumed = existingEntries.some(
    (e) => e.entryType === 'approved_consumption' && e.referenceLeaveRequestId === request.id
  );
  if (alreadyConsumed) {
    return { ok: false, error: 'کسر مانده برای این درخواست مرخصی قبلاً در دفترکل ثبت شده است.' };
  }

  const { requestedWorkingDays } = countWorkingLeaveDays({
    startDate: request.startDate,
    endDate: request.endDate,
    holidays,
    workspaceId: request.workspaceId,
  });
  if (requestedWorkingDays <= 0) {
    return {
      ok: false,
      error: 'بازه انتخاب‌شده فقط شامل تعطیلات رسمی/هفتگی است و روز کاری برای کسر وجود ندارد.',
    };
  }

  const year = Number(request.startDate.slice(0, 4)) || 2026;
  const summary = computeLeaveLedgerBalance(
    existingEntries,
    request.employeeId,
    request.leaveTypeId,
    year
  );

  const negativeAllowed = allowNegative || Boolean(leaveType?.allowNegativeBalance);
  if (!negativeAllowed && requestedWorkingDays > summary.availableDays) {
    return {
      ok: false,
      error: `مانده دفترکل مرخصی کافی نیست (موجود: ${summary.availableDays} روز، درخواستی: ${requestedWorkingDays} روز).`,
    };
  }

  return {
    ok: true,
    entry: {
      id: `lbe-cons-${request.id}`,
      workspaceId: request.workspaceId,
      employeeId: request.employeeId,
      leaveTypeId: request.leaveTypeId,
      year,
      entryType: 'approved_consumption',
      deltaDays: -requestedWorkingDays,
      referenceLeaveRequestId: request.id,
      note: `کسر مرخصی تأییدشده (${request.startDate} تا ${request.endDate} — ${requestedWorkingDays} روز کاری)`,
      actorName,
      createdAt: nowIso,
    },
  };
}

export function buildLeaveCancellationReversalEntry(
  request: LeaveRequest,
  existingEntries: LeaveBalanceEntry[],
  actorName: string,
  nowIso: string
): { ok: boolean; entry?: LeaveBalanceEntry; error?: string } {
  const consumption = existingEntries.find(
    (e) => e.entryType === 'approved_consumption' && e.referenceLeaveRequestId === request.id
  );
  if (!consumption) {
    return { ok: false, error: 'ردیف کسر مرخصی برای این درخواست یافت نشد.' };
  }
  const alreadyReversed = existingEntries.some(
    (e) => e.entryType === 'cancellation_reversal' && e.referenceLeaveRequestId === request.id
  );
  if (alreadyReversed) {
    return { ok: false, error: 'برگشت مانده برای این درخواست قبلاً ثبت شده است.' };
  }
  const restoreDays = Math.abs(consumption.deltaDays);
  return {
    ok: true,
    entry: {
      id: `lbe-rev-${request.id}`,
      workspaceId: request.workspaceId,
      employeeId: request.employeeId,
      leaveTypeId: request.leaveTypeId,
      year: consumption.year,
      entryType: 'cancellation_reversal',
      deltaDays: restoreDays,
      referenceLeaveRequestId: request.id,
      note: `برگشت مانده بابت لغو مرخصی تأییدشده (${request.startDate} تا ${request.endDate})`,
      actorName,
      createdAt: nowIso,
    },
  };
}

/* ==================== 8. Immutable Performance Review Finalization (Scenario H) ==================== */

export function buildImmutableReviewSnapshot(
  review: PerformanceReview,
  cycle: ReviewCycle,
  template: ReviewTemplate | null,
  actorName: string,
  nowIso: string
): { ok: boolean; snapshot?: PerformanceReviewSnapshot; error?: string } {
  const activeCriteria = template ? template.criteria : cycle.criteria;
  const computedScore = computeWeightedReviewScore(activeCriteria, review.scores);
  if (computedScore === null) {
    return { ok: false, error: 'برای نهایی‌سازی ارزیابی، حداقل یک معیار با نمره مدیر الزامی است.' };
  }
  const frozenCriteria = activeCriteria.map((c) => ({ ...c }));
  const frozenScores = review.scores.map((s) => ({ ...s }));
  return {
    ok: true,
    snapshot: {
      id: `rsnap-${review.id}`,
      workspaceId: review.workspaceId,
      reviewId: review.id,
      cycleId: review.cycleId,
      employeeId: review.employeeId,
      templateId: template?.id ?? null,
      templateName: template?.name ?? cycle.name,
      frozenCriteria,
      frozenScores,
      frozenFinalScorePercent: computedScore,
      finalizedByName: actorName,
      finalizedAt: nowIso,
    },
  };
}

/**
 * Returns the authoritative score for a review:
 * - If finalized/released and an immutable snapshot exists, ALWAYS returns the frozen snapshot score
 *   regardless of later edits to ReviewTemplate or ReviewCycle criteria/weights!
 */
export function resolveAuthoritativeReviewScore(
  review: PerformanceReview,
  cycle: ReviewCycle | undefined,
  snapshots: PerformanceReviewSnapshot[]
): { scorePercent: number | null; isFrozenSnapshot: boolean; snapshot?: PerformanceReviewSnapshot } {
  const snap = snapshots.find((s) => s.reviewId === review.id);
  if ((review.status === 'finalized' || review.status === 'released') && snap) {
    return {
      scorePercent: snap.frozenFinalScorePercent,
      isFrozenSnapshot: true,
      snapshot: snap,
    };
  }
  if (!cycle) return { scorePercent: review.weightedScorePercent, isFrozenSnapshot: false };
  const computed = computeWeightedReviewScore(cycle.criteria, review.scores);
  return {
    scorePercent: computed ?? review.weightedScorePercent,
    isFrozenSnapshot: false,
  };
}

/* ==================== 9. Position Skill-Gap Engine (Scenario I) ==================== */

const PROFICIENCY_RANK: Record<ProficiencyLevel, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
  expert: 4,
};

export interface EmployeeSkillGapRow {
  employeeId: string;
  employeeName: string;
  positionId: string;
  positionTitle: string;
  skillId: string;
  requiredProficiency: ProficiencyLevel;
  currentProficiency: ProficiencyLevel | null;
  isVerified: boolean;
  status: 'met_verified' | 'unverified_claim' | 'below_target' | 'missing';
}

export function computeEmployeeSkillGaps(
  employees: Employee[],
  positions: JobPosition[],
  requiredSkills: PositionRequiredSkill[],
  employeeSkills: EmployeeSkillRecord[]
): EmployeeSkillGapRow[] {
  const posMap = new Map(positions.map((p) => [p.id, p]));
  const rows: EmployeeSkillGapRow[] = [];

  for (const emp of employees) {
    if (emp.status !== 'active' && emp.status !== 'on_leave' && emp.status !== 'preboarding') continue;
    if (!emp.positionId) continue;
    const pos = posMap.get(emp.positionId);
    if (!pos) continue;

    const reqs = requiredSkills.filter((rs) => rs.positionId === emp.positionId);
    for (const req of reqs) {
      const held = employeeSkills.find(
        (es) => es.employeeId === emp.id && es.skillId === req.skillId
      );
      if (!held) {
        rows.push({
          employeeId: emp.id,
          employeeName: emp.fullName,
          positionId: pos.id,
          positionTitle: pos.title,
          skillId: req.skillId,
          requiredProficiency: req.requiredProficiency,
          currentProficiency: null,
          isVerified: false,
          status: 'missing',
        });
        continue;
      }

      const meetsLevel =
        PROFICIENCY_RANK[held.level] >= PROFICIENCY_RANK[req.requiredProficiency];
      let status: EmployeeSkillGapRow['status'];
      if (!held.verifiedByName) {
        status = 'unverified_claim';
      } else if (meetsLevel) {
        status = 'met_verified';
      } else {
        status = 'below_target';
      }

      rows.push({
        employeeId: emp.id,
        employeeName: emp.fullName,
        positionId: pos.id,
        positionTitle: pos.title,
        skillId: req.skillId,
        requiredProficiency: req.requiredProficiency,
        currentProficiency: held.level,
        isVerified: Boolean(held.verifiedByName),
        status,
      });
    }
  }
  return rows;
}

/* ==================== 10. Comprehensive HR Reports Engine (Section 34) ==================== */

export interface HrmV2ComprehensiveReport {
  activeHeadcount: number;
  preboardingHeadcount: number;
  onLeaveHeadcount: number;
  terminatedCount: number;
  candidatesCount: number; // Strictly excluded from activeHeadcount
  headcountByDepartment: Array<{ departmentId: string; departmentName: string; count: number }>;
  headcountByEmploymentType: Array<{ employmentType: string; count: number }>;
  headcountByWorkMode: Array<{ workMode: string; count: number }>;
  turnoverRatePercent: number | null; // terminated / (active + terminated)
  openVacanciesCount: number;
  recruitmentFunnel: Array<{ stage: string; count: number }>;
  averageTimeToHireDays: number | null;
  offersSummary: { issued: number; accepted: number; rejected: number; acceptanceRatePercent: number | null };
  onboardingCompletionRatePercent: number | null;
  attendanceComplianceRatePercent: number | null;
  pendingAttendanceCorrectionsCount: number;
  timesheetSubmissionRatePercent: number | null;
  approvedTimesheetHoursTotal: number;
  approvedLeaveDaysTotal: number; // Strictly approved only
  unapprovedLeaveDaysExcluded: number;
  expiringContracts30d: number;
  expiringContracts60d: number;
  expiringContracts90d: number;
  reviewCompletionRatePercent: number | null;
  finalizedReviewAvgScorePercent: number | null; // Strictly finalized/released snapshots only
  trainingCompletionRatePercent: number | null;
  verifiedSkillCoveragePercent: number | null;
  unverifiedSkillClaimsCount: number;
}

export function computeHrmV2ComprehensiveReports(input: {
  employees: Employee[];
  departments: Department[];
  positions: JobPosition[];
  jobOpenings: JobOpening[];
  candidates: Candidate[];
  jobApplications: JobApplication[];
  offers: EmploymentOffer[];
  onboardingProcesses: OnboardingProcess[];
  contracts: EmploymentContract[];
  attendanceRecords: AttendanceRecord[];
  attendanceCorrections: AttendanceCorrectionRequest[];
  timesheetEntries: TimesheetEntry[];
  leaveRequests: LeaveRequest[];
  reviewCycles: ReviewCycle[];
  performanceReviews: PerformanceReview[];
  reviewSnapshots: PerformanceReviewSnapshot[];
  requiredSkills: PositionRequiredSkill[];
  employeeSkills: EmployeeSkillRecord[];
  trainings: TrainingRecord[];
  trainingAssignments: TrainingAssignment[];
  referenceDate: string;
}): HrmV2ComprehensiveReport {
  const activeStatuses = new Set(['active', 'on_leave']);
  const activeEmps = input.employees.filter((e) => activeStatuses.has(e.status));
  const preboardingEmps = input.employees.filter((e) => e.status === 'preboarding');
  const onLeaveEmps = input.employees.filter((e) => e.status === 'on_leave');
  const terminatedEmps = input.employees.filter(
    (e) => e.status === 'terminated' || e.status === 'archived'
  );

  // Headcount by department (active + on_leave only)
  const deptMap = new Map(input.departments.map((d) => [d.id, d.name]));
  const deptCounts = new Map<string, number>();
  for (const e of activeEmps) {
    const k = e.departmentId ?? 'unassigned';
    deptCounts.set(k, (deptCounts.get(k) ?? 0) + 1);
  }
  const headcountByDepartment = Array.from(deptCounts.entries()).map(([id, count]) => ({
    departmentId: id,
    departmentName: id === 'unassigned' ? 'بدون واحد' : deptMap.get(id) ?? id,
    count,
  }));

  // Headcount by employmentType
  const empTypeCounts = new Map<string, number>();
  const workModeCounts = new Map<string, number>();
  for (const e of activeEmps) {
    empTypeCounts.set(e.employmentType, (empTypeCounts.get(e.employmentType) ?? 0) + 1);
    workModeCounts.set(e.workMode, (workModeCounts.get(e.workMode) ?? 0) + 1);
  }

  const turnoverDenom = activeEmps.length + terminatedEmps.length;
  const turnoverRatePercent =
    turnoverDenom > 0 ? Math.round((terminatedEmps.length / turnoverDenom) * 100) : null;

  // Recruitment funnel & time-to-hire
  const funnelCounts = new Map<string, number>();
  for (const app of input.jobApplications) {
    funnelCounts.set(app.stage, (funnelCounts.get(app.stage) ?? 0) + 1);
  }
  const hiredApps = input.jobApplications.filter((a) => a.stage === 'hired');
  const hireDurations = hiredApps
    .map((a) => diffIsoDays(a.appliedAt, a.updatedAt))
    .filter((d) => d >= 0 && d < 3650);
  const averageTimeToHireDays =
    hireDurations.length > 0
      ? Math.round(hireDurations.reduce((s, d) => s + d, 0) / hireDurations.length)
      : null;

  const issuedOffers = input.offers.filter((o) =>
    ['issued', 'accepted', 'rejected', 'expired'].includes(o.status)
  ).length;
  const acceptedOffers = input.offers.filter((o) => o.status === 'accepted').length;
  const rejectedOffers = input.offers.filter((o) => o.status === 'rejected').length;
  const offersSummary = {
    issued: issuedOffers,
    accepted: acceptedOffers,
    rejected: rejectedOffers,
    acceptanceRatePercent: issuedOffers > 0 ? Math.round((acceptedOffers / issuedOffers) * 100) : null,
  };

  // Onboarding completion
  const onbProcesses = input.onboardingProcesses.filter((p) => p.kind === 'onboarding');
  const completedOnb = onbProcesses.filter((p) => p.status === 'completed').length;
  const onboardingCompletionRatePercent =
    onbProcesses.length > 0 ? Math.round((completedOnb / onbProcesses.length) * 100) : null;

  // Attendance compliance (explicitly excludes planned shifts; only actual AttendanceRecord)
  const validAtt = input.attendanceRecords.filter((a) => a.status !== 'holiday');
  const compliantAtt = validAtt.filter(
    (a) => a.status === 'present' || a.status === 'late' || a.status === 'on_leave'
  ).length;
  const attendanceComplianceRatePercent =
    validAtt.length > 0 ? Math.round((compliantAtt / validAtt.length) * 100) : null;

  // Timesheets
  const submittedOrApprovedTs = input.timesheetEntries.filter(
    (t) => t.status === 'submitted' || t.status === 'approved'
  ).length;
  const timesheetSubmissionRatePercent =
    input.timesheetEntries.length > 0
      ? Math.round((submittedOrApprovedTs / input.timesheetEntries.length) * 100)
      : null;
  const approvedTimesheetHoursTotal = Number(
    (
      input.timesheetEntries
        .filter((t) => t.status === 'approved')
        .reduce((s, t) => s + t.durationMinutes, 0) / 60
    ).toFixed(1)
  );

  // Leave usage (approved ONLY)
  const approvedLeaveDaysTotal = input.leaveRequests
    .filter((r) => r.status === 'approved')
    .reduce((s, r) => s + r.requestedWorkingDays, 0);
  const unapprovedLeaveDaysExcluded = input.leaveRequests
    .filter((r) => r.status !== 'approved')
    .reduce((s, r) => s + r.requestedWorkingDays, 0);

  // Contract expirations
  const expiryAlerts = computeContractExpiryAlerts(input.contracts, input.referenceDate);
  const expiringContracts30d = expiryAlerts.filter((a) => a.bucket === '30d' || a.bucket === 'expired').length;
  const expiringContracts60d = expiryAlerts.filter((a) => a.bucket === '60d').length;
  const expiringContracts90d = expiryAlerts.filter((a) => a.bucket === '90d').length;

  // Performance reviews (finalized/released ONLY)
  const cycleMap = new Map(input.reviewCycles.map((c) => [c.id, c]));
  const finalizedReviews = input.performanceReviews.filter(
    (r) => r.status === 'finalized' || r.status === 'released'
  );
  const reviewCompletionRatePercent =
    input.performanceReviews.length > 0
      ? Math.round((finalizedReviews.length / input.performanceReviews.length) * 100)
      : null;
  const finalizedScores = finalizedReviews
    .map((r) => resolveAuthoritativeReviewScore(r, cycleMap.get(r.cycleId), input.reviewSnapshots).scorePercent)
    .filter((s): s is number => typeof s === 'number');
  const finalizedReviewAvgScorePercent =
    finalizedScores.length > 0
      ? Math.round(finalizedScores.reduce((s, v) => s + v, 0) / finalizedScores.length)
      : null;

  // Training completion (combines v1 TrainingRecord + v2 TrainingAssignment)
  const totalTrainingItems = input.trainings.length + input.trainingAssignments.length;
  const completedTrainingItems =
    input.trainings.filter((t) => t.status === 'completed').length +
    input.trainingAssignments.filter((t) => t.status === 'completed').length;
  const trainingCompletionRatePercent =
    totalTrainingItems > 0 ? Math.round((completedTrainingItems / totalTrainingItems) * 100) : null;

  // Verified skill coverage
  const skillGapRows = computeEmployeeSkillGaps(
    input.employees,
    input.positions,
    input.requiredSkills,
    input.employeeSkills
  );
  const verifiedSkillCoveragePercent =
    skillGapRows.length > 0
      ? Math.round(
          (skillGapRows.filter((g) => g.status === 'met_verified').length / skillGapRows.length) *
            100
        )
      : null;
  const unverifiedSkillClaimsCount = skillGapRows.filter(
    (g) => g.status === 'unverified_claim'
  ).length;

  return {
    activeHeadcount: activeEmps.length,
    preboardingHeadcount: preboardingEmps.length,
    onLeaveHeadcount: onLeaveEmps.length,
    terminatedCount: terminatedEmps.length,
    candidatesCount: input.candidates.length,
    headcountByDepartment,
    headcountByEmploymentType: Array.from(empTypeCounts.entries()).map(([employmentType, count]) => ({
      employmentType,
      count,
    })),
    headcountByWorkMode: Array.from(workModeCounts.entries()).map(([workMode, count]) => ({
      workMode,
      count,
    })),
    turnoverRatePercent,
    openVacanciesCount: input.jobOpenings
      .filter((j) => j.status === 'open')
      .reduce((s, j) => s + (j.headcountTarget ?? 1), 0),
    recruitmentFunnel: Array.from(funnelCounts.entries()).map(([stage, count]) => ({
      stage,
      count,
    })),
    averageTimeToHireDays,
    offersSummary,
    onboardingCompletionRatePercent,
    attendanceComplianceRatePercent,
    pendingAttendanceCorrectionsCount: input.attendanceCorrections.filter(
      (c) => c.status === 'pending'
    ).length,
    timesheetSubmissionRatePercent,
    approvedTimesheetHoursTotal,
    approvedLeaveDaysTotal,
    unapprovedLeaveDaysExcluded,
    expiringContracts30d,
    expiringContracts60d,
    expiringContracts90d,
    reviewCompletionRatePercent,
    finalizedReviewAvgScorePercent,
    trainingCompletionRatePercent,
    verifiedSkillCoveragePercent,
    unverifiedSkillClaimsCount,
  };
}

/* ==================== 11. Safe Fictional Employee CSV/JSON Import Parser ==================== */

export interface FictionalImportRow {
  employeeCode: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  workPhone: string;
  locationLabel: string;
}

export interface FictionalImportParseResult {
  validRows: FictionalImportRow[];
  rejectedRows: Array<{ line: number; raw: string; reason: string }>;
  duplicateCodes: string[];
}

export function parseFictionalEmployeeImport(
  rawText: string,
  existingEmployees: Employee[]
): FictionalImportParseResult {
  const trimmed = rawText.trim();
  const validRows: FictionalImportRow[] = [];
  const rejectedRows: Array<{ line: number; raw: string; reason: string }> = [];
  const duplicateCodes: string[] = [];
  if (!trimmed) {
    return { validRows, rejectedRows: [{ line: 1, raw: '', reason: 'ورودی خالی است.' }], duplicateCodes };
  }

  const existingCodeSet = new Set(existingEmployees.map((e) => e.employeeCode.trim().toUpperCase()));
  const seenInBatch = new Set<string>();

  const validateCandidateRow = (idx: number, raw: string, obj: Partial<FictionalImportRow>) => {
    const code = (obj.employeeCode ?? '').trim().toUpperCase();
    const firstName = (obj.firstName ?? '').trim();
    const lastName = (obj.lastName ?? '').trim();
    const workEmail = (obj.workEmail ?? '').trim();
    if (!code || !firstName || !lastName) {
      rejectedRows.push({
        line: idx,
        raw,
        reason: 'فیلدهای الزامی (کد پرسنلی، نام، نام خانوادگی) ناقص است.',
      });
      return;
    }
    if (existingCodeSet.has(code) || seenInBatch.has(code)) {
      duplicateCodes.push(code);
      rejectedRows.push({
        line: idx,
        raw,
        reason: `کد پرسنلی تکراری (${code}) — برای جلوگیری از تداخل رد شد.`,
      });
      return;
    }
    seenInBatch.add(code);
    validRows.push({
      employeeCode: code,
      firstName,
      lastName,
      workEmail: workEmail || `${code.toLowerCase()}@demo.tadbir.ir`,
      workPhone: (obj.workPhone ?? '').trim() || '۰۹۱۲۰۰۰۰۰۰۰',
      locationLabel: (obj.locationLabel ?? '').trim() || 'تهران — دفتر نمایشی',
    });
  };

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.employees) ? parsed.employees : null;
      if (!list) {
        rejectedRows.push({ line: 1, raw: trimmed.slice(0, 80), reason: 'ساختار JSON باید آرایه‌ای از کارکنان نمایشی باشد.' });
        return { validRows, rejectedRows, duplicateCodes };
      }
      list.forEach((item: Record<string, unknown>, i: number) => {
        validateCandidateRow(i + 1, JSON.stringify(item).slice(0, 80), {
          employeeCode: String(item.employeeCode ?? ''),
          firstName: String(item.firstName ?? ''),
          lastName: String(item.lastName ?? ''),
          workEmail: String(item.workEmail ?? ''),
          workPhone: String(item.workPhone ?? ''),
          locationLabel: String(item.locationLabel ?? ''),
        });
      });
      return { validRows, rejectedRows, duplicateCodes };
    } catch {
      rejectedRows.push({ line: 1, raw: trimmed.slice(0, 80), reason: 'فرمت JSON نامعتبر است و بدون آسیب به داده‌ها رد شد.' });
      return { validRows, rejectedRows, duplicateCodes };
    }
  }

  // CSV mode: employeeCode,firstName,lastName,workEmail,workPhone,locationLabel
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  lines.forEach((line, i) => {
    if (i === 0 && line.toLowerCase().includes('employeecode')) return;
    const cols = line.split(',').map((c) => c.trim());
    validateCandidateRow(i + 1, line, {
      employeeCode: cols[0],
      firstName: cols[1],
      lastName: cols[2],
      workEmail: cols[3],
      workPhone: cols[4],
      locationLabel: cols[5],
    });
  });

  return { validRows, rejectedRows, duplicateCodes };
}

/* ==================== 13. Rehire Continuity (Section 10) & Shift Swap Validation (Section 19) ==================== */

export function buildRehireEngagement(params: {
  employee: Employee;
  existingEngagements: EmployeeEngagement[];
  rehireDate: string;
  employmentType: EmploymentType;
  reason?: string;
  nowIso: string;
}): { ok: boolean; engagement?: EmployeeEngagement; error?: string } {
  const { employee, existingEngagements, rehireDate, employmentType, reason, nowIso } = params;
  if (employee.status !== 'terminated' && employee.status !== 'archived') {
    return {
      ok: false,
      error: 'استخدام مجدد (Rehire) فقط برای کارکنان پیشین (خاتمه‌یافته یا بایگانی‌شده) مجاز است.',
    };
  }
  const empEngs = existingEngagements.filter(
    (e) => e.workspaceId === employee.workspaceId && e.employeeId === employee.id
  );
  const maxNum = empEngs.reduce((m, e) => Math.max(m, e.engagementNumber), 0);
  const latestEnded = empEngs
    .filter((e) => e.endDate)
    .sort((a, b) => (b.endDate ?? '').localeCompare(a.endDate ?? ''))[0];
  if (latestEnded?.endDate && rehireDate < latestEnded.endDate) {
    return {
      ok: false,
      error: `تاریخ شروع همکاری مجدد (${rehireDate}) نمی‌تواند پیش از تاریخ خاتمه دوره قبلی (${latestEnded.endDate}) باشد.`,
    };
  }

  return {
    ok: true,
    engagement: {
      id: `eng-rehire-${employee.id}-${maxNum + 1}`,
      workspaceId: employee.workspaceId,
      employeeId: employee.id,
      employerOrganizationId: latestEnded?.employerOrganizationId ?? null,
      engagementNumber: maxNum + 1,
      employmentType,
      startDate: rehireDate,
      endDate: null,
      status: 'active',
      notes: reason?.trim() || `همکاری مجدد (دوره شماره ${maxNum + 1}) با حفظ کامل سوابق دوره پیشین`,
      createdAt: nowIso,
    },
  };
}

export function validateShiftSwap(params: {
  workspaceId: string;
  requesterEmployeeId: string;
  targetEmployeeId: string;
  swapDate: string;
  employees: Employee[];
}): { ok: boolean; error?: string } {
  const { workspaceId, requesterEmployeeId, targetEmployeeId, swapDate, employees } = params;
  if (!swapDate.trim()) {
    return { ok: false, error: 'تاریخ جابه‌جایی شیفت الزامی است.' };
  }
  if (requesterEmployeeId === targetEmployeeId) {
    return { ok: false, error: 'کارمند نمی‌تواند شیفت خود را با خودش جابه‌جا کند.' };
  }
  const reqEmp = employees.find((e) => e.id === requesterEmployeeId && e.workspaceId === workspaceId);
  const tgtEmp = employees.find((e) => e.id === targetEmployeeId && e.workspaceId === workspaceId);
  if (!reqEmp || !tgtEmp) {
    return { ok: false, error: 'هر دو کارمند باید متعلق به همین فضای کاری باشند.' };
  }
  if (reqEmp.status === 'terminated' || reqEmp.status === 'archived' || tgtEmp.status === 'terminated' || tgtEmp.status === 'archived') {
    return { ok: false, error: 'جابه‌جایی شیفت فقط بین کارکنان فعال مجاز است.' };
  }
  return { ok: true };
}

