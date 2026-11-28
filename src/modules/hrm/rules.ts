import type {
  AttendanceRecord,
  AttendanceStatus,
  Candidate,
  ContractStatus,
  Department,
  Employee,
  EmployeeScheduleAssignment,
  EmployeeStatus,
  EmploymentHistoryEvent,
  HolidayRecord,
  HRMAnalyticsReport,
  HRRequest,
  JobApplication,
  JobOpening,
  LeaveBalance,
  LeaveRequest,
  LeaveRequestStatus,
  LeaveType,
  PerformanceReview,
  ReviewCriterion,
  ReviewScoreItem,
  TimesheetEntry,
  WorkSchedule,
} from './types';

export interface RuleCheckResult {
  ok: boolean;
  reason?: string;
}

/* ==================== 1. Employee Code Uniqueness ==================== */

export function normalizeEmployeeCode(code: string): string {
  return code.trim().toUpperCase();
}

export function isEmployeeCodeUniqueInWorkspace(
  employees: Employee[],
  workspaceId: string,
  employeeCode: string,
  excludeEmployeeId?: string
): boolean {
  const normalized = normalizeEmployeeCode(employeeCode);
  if (!normalized) return false;
  return !employees.some(
    (emp) =>
      emp.workspaceId === workspaceId &&
      emp.id !== excludeEmployeeId &&
      normalizeEmployeeCode(emp.employeeCode) === normalized
  );
}

/* ==================== 2. Department Hierarchy & Archive Guard ==================== */

export function validateDepartmentParent(
  departments: Department[],
  workspaceId: string,
  departmentId: string | null,
  proposedParentId: string | null
): RuleCheckResult {
  if (!proposedParentId) return { ok: true };
  if (departmentId && departmentId === proposedParentId) {
    return { ok: false, reason: 'واحد سازمانی نمی‌تواند والد خودش باشد.' };
  }
  const byId = new Map(
    departments.filter((d) => d.workspaceId === workspaceId).map((d) => [d.id, d])
  );
  const parent = byId.get(proposedParentId);
  if (!parent) {
    return { ok: false, reason: 'واحد والد انتخاب‌شده در این فضای کاری یافت نشد.' };
  }
  if (parent.status === 'archived') {
    return { ok: false, reason: 'نمی‌توان واحد بایگانی‌شده را به‌عنوان والد انتخاب کرد.' };
  }
  // Walk ancestors from proposedParentId upward to detect cycles
  const visited = new Set<string>();
  let cursor: string | null = proposedParentId;
  while (cursor) {
    if (departmentId && cursor === departmentId) {
      return { ok: false, reason: 'ساختار واحدها نمی‌تواند دارای حلقه (Cycle) باشد.' };
    }
    if (visited.has(cursor)) {
      return { ok: false, reason: 'حلقه در ساختار سلسله‌مراتبی واحدها شناسایی شد.' };
    }
    visited.add(cursor);
    cursor = byId.get(cursor)?.parentDepartmentId ?? null;
  }
  return { ok: true };
}

export function canArchiveDepartment(params: {
  departmentId: string;
  workspaceId: string;
  departments: Department[];
  employees: Employee[];
  reassignToDepartmentId?: string | null;
}): RuleCheckResult {
  const { departmentId, workspaceId, departments, employees, reassignToDepartmentId } = params;
  const activeChildren = departments.filter(
    (d) => d.workspaceId === workspaceId && d.parentDepartmentId === departmentId && d.status === 'active'
  );
  const activeEmployees = employees.filter(
    (e) =>
      e.workspaceId === workspaceId &&
      e.departmentId === departmentId &&
      e.status !== 'terminated' &&
      e.status !== 'archived'
  );

  if (activeChildren.length === 0 && activeEmployees.length === 0) {
    return { ok: true };
  }

  if (!reassignToDepartmentId) {
    return {
      ok: false,
      reason: `این واحد دارای ${activeEmployees.length} کارمند فعال و ${activeChildren.length} زیرواحد فعال است. برای بایگانی باید واحد جایگزین مشخص شود.`,
    };
  }
  if (reassignToDepartmentId === departmentId) {
    return { ok: false, reason: 'واحد جایگزین نمی‌تواند خود واحد در حال بایگانی باشد.' };
  }
  const target = departments.find(
    (d) => d.workspaceId === workspaceId && d.id === reassignToDepartmentId && d.status === 'active'
  );
  if (!target) {
    return { ok: false, reason: 'واحد جایگزین انتخاب‌شده فعال نیست یا یافت نشد.' };
  }
  // Also make sure target is not a descendant of departmentId
  const cycleCheck = validateDepartmentParent(
    departments,
    workspaceId,
    departmentId,
    reassignToDepartmentId
  );
  if (!cycleCheck.ok) {
    return { ok: false, reason: 'واحد جایگزین نمی‌تواند از زیرمجموعه‌های همین واحد باشد.' };
  }
  return { ok: true };
}

/* ==================== 3. Reporting Manager Cycle Detection ==================== */

export function validateManagerAssignment(
  employees: Employee[],
  workspaceId: string,
  employeeId: string | null,
  proposedManagerId: string | null
): RuleCheckResult {
  if (!proposedManagerId) return { ok: true };
  if (employeeId && employeeId === proposedManagerId) {
    return { ok: false, reason: 'کارمند نمی‌تواند مدیر مستقیم خودش باشد.' };
  }
  const byId = new Map(
    employees.filter((e) => e.workspaceId === workspaceId).map((e) => [e.id, e])
  );
  const manager = byId.get(proposedManagerId);
  if (!manager) {
    return { ok: false, reason: 'مدیر انتخاب‌شده در این فضای کاری وجود ندارد.' };
  }
  if (manager.status === 'terminated' || manager.status === 'archived') {
    return { ok: false, reason: 'کارمند خاتمه‌یافته یا بایگانی‌شده نمی‌تواند به‌عنوان مدیر مستقیم ثبت شود.' };
  }
  const visited = new Set<string>();
  let cursor: string | null = proposedManagerId;
  while (cursor) {
    if (employeeId && cursor === employeeId) {
      return { ok: false, reason: 'زنجیره گزارش‌دهی نمی‌تواند شامل حلقه (Cycle) باشد.' };
    }
    if (visited.has(cursor)) {
      return { ok: false, reason: 'حلقه در ساختار گزارش‌دهی مدیران شناسایی شد.' };
    }
    visited.add(cursor);
    cursor = byId.get(cursor)?.managerEmployeeId ?? null;
  }
  return { ok: true };
}

/* ==================== 4. Status Transitions ==================== */

const VALID_CONTRACT_TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  draft: ['pending_approval', 'active', 'archived'],
  pending_approval: ['draft', 'active', 'terminated', 'archived'],
  active: ['expired', 'terminated', 'archived'],
  expired: ['archived'],
  terminated: ['archived'],
  archived: ['draft'],
};

export function canTransitionContractStatus(from: ContractStatus, to: ContractStatus): boolean {
  if (from === to) return true;
  return VALID_CONTRACT_TRANSITIONS[from]?.includes(to) ?? false;
}

const VALID_EMPLOYEE_TRANSITIONS: Record<EmployeeStatus, EmployeeStatus[]> = {
  candidate: ['preboarding', 'active', 'archived'],
  preboarding: ['active', 'terminated', 'archived'],
  active: ['on_leave', 'suspended', 'terminated', 'archived'],
  on_leave: ['active', 'suspended', 'terminated', 'archived'],
  suspended: ['active', 'terminated', 'archived'],
  terminated: ['archived', 'active'], // active = explicit reinstatement
  archived: ['active', 'terminated'],
};

export function canTransitionEmployeeStatus(from: EmployeeStatus, to: EmployeeStatus): boolean {
  if (from === to) return true;
  return VALID_EMPLOYEE_TRANSITIONS[from]?.includes(to) ?? false;
}

const VALID_LEAVE_TRANSITIONS: Record<LeaveRequestStatus, LeaveRequestStatus[]> = {
  draft: ['submitted', 'cancelled'],
  submitted: ['approved', 'rejected', 'cancelled'],
  approved: ['cancelled'],
  rejected: ['draft'],
  cancelled: [],
};

export function canTransitionLeaveStatus(from: LeaveRequestStatus, to: LeaveRequestStatus): boolean {
  if (from === to) return true;
  return VALID_LEAVE_TRANSITIONS[from]?.includes(to) ?? false;
}

/* ==================== 5. Schedule Overlap Detection ==================== */

export function rangesOverlap(
  startA: string,
  endA: string | null,
  startB: string,
  endB: string | null
): boolean {
  const effectiveEndA = endA ?? '9999-12-31';
  const effectiveEndB = endB ?? '9999-12-31';
  return startA <= effectiveEndB && startB <= effectiveEndA;
}

export function validateScheduleAssignment(params: {
  assignments: EmployeeScheduleAssignment[];
  workspaceId: string;
  employeeId: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  excludeAssignmentId?: string;
}): RuleCheckResult {
  const { assignments, workspaceId, employeeId, effectiveFrom, effectiveTo, excludeAssignmentId } = params;
  if (!effectiveFrom) {
    return { ok: false, reason: 'تاریخ شروع برنامه کاری الزامی است.' };
  }
  if (effectiveTo && effectiveTo < effectiveFrom) {
    return { ok: false, reason: 'تاریخ پایان برنامه کاری نمی‌تواند پیش از تاریخ شروع باشد.' };
  }
  const conflict = assignments.find(
    (a) =>
      a.workspaceId === workspaceId &&
      a.employeeId === employeeId &&
      a.id !== excludeAssignmentId &&
      rangesOverlap(effectiveFrom, effectiveTo, a.effectiveFrom, a.effectiveTo)
  );
  if (conflict) {
    return {
      ok: false,
      reason: `بازه انتخاب‌شده با تخصیص قبلی (${conflict.effectiveFrom} تا ${conflict.effectiveTo ?? 'نامحدود'}) تداخل دارد.`,
    };
  }
  return { ok: true };
}

/* ==================== 6. Attendance Calculations (Overnight & Schedule-Aware) ==================== */

export function parseTimeToMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export interface AttendanceComputation {
  workedMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  status: AttendanceStatus;
  checkOutNextDay: boolean;
}

export function computeAttendanceMetrics(params: {
  checkInTime: string | null;
  checkOutTime: string | null;
  checkOutNextDay?: boolean;
  breakMinutes: number;
  schedule: WorkSchedule | null;
}): AttendanceComputation {
  const { checkInTime, checkOutTime, schedule } = params;
  const safeBreak = Math.max(0, Math.round(params.breakMinutes || 0));
  const inMin = parseTimeToMinutes(checkInTime);
  const outMinRaw = parseTimeToMinutes(checkOutTime);

  if (inMin === null && outMinRaw === null) {
    return {
      workedMinutes: 0,
      lateMinutes: 0,
      earlyDepartureMinutes: 0,
      status: 'absent',
      checkOutNextDay: false,
    };
  }

  let lateMinutes = 0;
  let earlyDepartureMinutes = 0;

  if (inMin !== null && schedule) {
    const schedStart = parseTimeToMinutes(schedule.shiftStartTime);
    if (schedStart !== null) {
      const grace = Math.max(0, schedule.graceLateMinutes || 0);
      if (inMin > schedStart + grace) {
        lateMinutes = inMin - schedStart;
      }
    }
  }

  if (inMin !== null && outMinRaw === null) {
    return {
      workedMinutes: 0,
      lateMinutes,
      earlyDepartureMinutes: 0,
      status: 'missing_checkout',
      checkOutNextDay: false,
    };
  }

  // Handle overnight shifts crossing midnight
  const inferredNextDay =
    Boolean(params.checkOutNextDay) ||
    (inMin !== null && outMinRaw !== null && outMinRaw < inMin) ||
    Boolean(schedule?.isOvernight && outMinRaw !== null && inMin !== null && outMinRaw <= inMin);

  const effectiveOut = outMinRaw !== null ? outMinRaw + (inferredNextDay ? 1440 : 0) : 0;
  const rawDuration = inMin !== null ? Math.max(0, effectiveOut - inMin) : 0;
  const workedMinutes = Math.max(0, rawDuration - safeBreak);

  if (schedule && outMinRaw !== null) {
    const schedStart = parseTimeToMinutes(schedule.shiftStartTime);
    const schedEndRaw = parseTimeToMinutes(schedule.shiftEndTime);
    if (schedStart !== null && schedEndRaw !== null) {
      const schedEnd =
        schedEndRaw + (schedule.isOvernight || schedEndRaw <= schedStart ? 1440 : 0);
      if (effectiveOut < schedEnd) {
        earlyDepartureMinutes = schedEnd - effectiveOut;
      }
    }
  }

  const status: AttendanceStatus = lateMinutes > 0 ? 'late' : 'present';
  return {
    workedMinutes,
    lateMinutes,
    earlyDepartureMinutes,
    status,
    checkOutNextDay: inferredNextDay,
  };
}

/* ==================== 7. Timesheet Validation ==================== */

export function validateTimesheetEntry(input: {
  date: string;
  projectRef: string;
  durationMinutes: number;
  summary: string;
}): RuleCheckResult {
  if (!input.date) return { ok: false, reason: 'تاریخ ثبت کارکرد الزامی است.' };
  if (!input.projectRef.trim()) return { ok: false, reason: 'انتخاب یا ثبت مرجع پروژه الزامی است.' };
  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes <= 0) {
    return { ok: false, reason: 'مدت زمان کارکرد باید عدد مثبت و بزرگ‌تر از صفر باشد.' };
  }
  if (input.durationMinutes > 24 * 60) {
    return { ok: false, reason: 'مدت زمان کارکرد در یک روز نمی‌تواند بیشتر از ۲۴ ساعت باشد.' };
  }
  if (!input.summary.trim()) {
    return { ok: false, reason: 'شرح فعالیت انجام‌شده در تایم‌شیت الزامی است.' };
  }
  return { ok: true };
}

/* ==================== 8. Leave Dates, Holiday Exclusion & Balance Math ==================== */

export function enumerateIsoDates(startDate: string, endDate: string): string[] {
  if (!startDate || !endDate || endDate < startDate) return [];
  const dates: string[] = [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 366) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
  }
  return dates;
}

export function countWorkingLeaveDays(params: {
  startDate: string;
  endDate: string;
  holidays: HolidayRecord[];
  workspaceId: string;
}): { requestedWorkingDays: number; excludedHolidayDates: string[] } {
  const allDates = enumerateIsoDates(params.startDate, params.endDate);
  const holidaySet = new Set(
    params.holidays.filter((h) => h.workspaceId === params.workspaceId).map((h) => h.date)
  );
  const excludedHolidayDates: string[] = [];
  let requestedWorkingDays = 0;
  for (const d of allDates) {
    if (holidaySet.has(d)) {
      excludedHolidayDates.push(d);
    } else {
      requestedWorkingDays += 1;
    }
  }
  return { requestedWorkingDays, excludedHolidayDates };
}

export interface EffectiveLeaveBalance {
  allocatedDays: number;
  carriedOverDays: number;
  adjustmentDays: number;
  approvedUsedDays: number; // Strictly ONLY approved requests consume balance!
  pendingDays: number;
  remainingDays: number;
}

export function computeEffectiveLeaveBalance(params: {
  balance: LeaveBalance | undefined;
  leaveType: LeaveType | undefined;
  requests: LeaveRequest[];
  workspaceId: string;
  employeeId: string;
  leaveTypeId: string;
  year: number;
}): EffectiveLeaveBalance {
  const { balance, leaveType, requests, workspaceId, employeeId, leaveTypeId, year } = params;
  const allocatedDays = balance?.allocatedDays ?? leaveType?.defaultAnnualAllowanceDays ?? 0;
  const carriedOverDays = balance?.carriedOverDays ?? 0;
  const adjustmentDays = balance?.adjustmentDays ?? 0;

  const yearPrefix = `${year}-`;
  const matching = requests.filter(
    (r) =>
      r.workspaceId === workspaceId &&
      r.employeeId === employeeId &&
      r.leaveTypeId === leaveTypeId &&
      r.startDate.startsWith(yearPrefix)
  );

  const approvedUsedDays = matching
    .filter((r) => r.status === 'approved')
    .reduce((sum, r) => sum + r.requestedWorkingDays, 0);

  const pendingDays = matching
    .filter((r) => r.status === 'submitted')
    .reduce((sum, r) => sum + r.requestedWorkingDays, 0);

  const remainingDays = allocatedDays + carriedOverDays + adjustmentDays - approvedUsedDays;

  return {
    allocatedDays,
    carriedOverDays,
    adjustmentDays,
    approvedUsedDays,
    pendingDays,
    remainingDays,
  };
}

export function validateLeaveRequest(params: {
  workspaceId: string;
  employeeId: string;
  leaveType: LeaveType | undefined;
  balance: LeaveBalance | undefined;
  existingRequests: LeaveRequest[];
  holidays: HolidayRecord[];
  startDate: string;
  endDate: string;
  excludeRequestId?: string;
}): RuleCheckResult & { requestedWorkingDays: number; excludedHolidayDates: string[] } {
  const {
    workspaceId,
    employeeId,
    leaveType,
    balance,
    existingRequests,
    holidays,
    startDate,
    endDate,
    excludeRequestId,
  } = params;

  if (!leaveType) {
    return {
      ok: false,
      reason: 'نوع مرخصی معتبر نیست.',
      requestedWorkingDays: 0,
      excludedHolidayDates: [],
    };
  }
  if (!startDate || !endDate || endDate < startDate) {
    return {
      ok: false,
      reason: 'بازه تاریخ مرخصی نامعتبر است (تاریخ پایان نباید پیش از تاریخ شروع باشد).',
      requestedWorkingDays: 0,
      excludedHolidayDates: [],
    };
  }

  const { requestedWorkingDays, excludedHolidayDates } = countWorkingLeaveDays({
    startDate,
    endDate,
    holidays,
    workspaceId,
  });

  if (requestedWorkingDays <= 0) {
    return {
      ok: false,
      reason: 'تمام روزهای انتخاب‌شده تعطیل رسمی/سازمانی هستند و نیازی به ثبت مرخصی نیست.',
      requestedWorkingDays: 0,
      excludedHolidayDates,
    };
  }

  // Overlap detection against submitted or approved requests
  const overlap = existingRequests.find(
    (r) =>
      r.workspaceId === workspaceId &&
      r.employeeId === employeeId &&
      r.id !== excludeRequestId &&
      (r.status === 'submitted' || r.status === 'approved') &&
      rangesOverlap(startDate, endDate, r.startDate, r.endDate)
  );
  if (overlap) {
    return {
      ok: false,
      reason: `بازه مرخصی با درخواست موجود (${overlap.startDate} تا ${overlap.endDate}) هم‌پوشانی دارد.`,
      requestedWorkingDays,
      excludedHolidayDates,
    };
  }

  const year = Number(startDate.slice(0, 4)) || new Date().getFullYear();
  const effective = computeEffectiveLeaveBalance({
    balance,
    leaveType,
    requests: existingRequests.filter((r) => r.id !== excludeRequestId),
    workspaceId,
    employeeId,
    leaveTypeId: leaveType.id,
    year,
  });

  if (!leaveType.allowNegativeBalance && requestedWorkingDays > effective.remainingDays) {
    return {
      ok: false,
      reason: `مانده مرخصی کافی نیست (درخواستی: ${requestedWorkingDays} روز کاری، مانده فعلی: ${effective.remainingDays} روز).`,
      requestedWorkingDays,
      excludedHolidayDates,
    };
  }

  return { ok: true, requestedWorkingDays, excludedHolidayDates };
}

/* ==================== 9. Weighted Performance Review Score ==================== */

export function computeWeightedReviewScore(
  criteria: ReviewCriterion[],
  scores: ReviewScoreItem[]
): number | null {
  if (criteria.length === 0) return null;
  let totalWeightUsed = 0;
  let weightedSum = 0;

  for (const criterion of criteria) {
    if (criterion.weightPercent <= 0 || criterion.maxScore <= 0) continue;
    const item = scores.find((s) => s.criterionId === criterion.id);
    if (!item || item.managerScore === null || item.managerScore === undefined) continue;
    const clamped = Math.min(criterion.maxScore, Math.max(0, item.managerScore));
    const normalizedRatio = clamped / criterion.maxScore; // 0..1
    weightedSum += normalizedRatio * criterion.weightPercent;
    totalWeightUsed += criterion.weightPercent;
  }

  if (totalWeightUsed === 0) return null;
  return Math.round((weightedSum / totalWeightUsed) * 1000) / 10; // percentage with 1 decimal
}

/* ==================== 10. Idempotent Candidate → Employee Conversion ==================== */

export function generateNextEmployeeCode(employees: Employee[], workspaceId: string): string {
  const wsEmps = employees.filter((e) => e.workspaceId === workspaceId);
  let seq = wsEmps.length + 101;
  let candidateCode = `EMP-${seq}`;
  while (!isEmployeeCodeUniqueInWorkspace(employees, workspaceId, candidateCode)) {
    seq += 1;
    candidateCode = `EMP-${seq}`;
  }
  return candidateCode;
}

export interface CandidateConversionOutcome {
  ok: boolean;
  alreadyConverted?: boolean;
  employee?: Employee;
  historyEvent?: EmploymentHistoryEvent;
  reason?: string;
}

export function buildCandidateToEmployeeConversion(params: {
  workspaceId: string;
  candidate: Candidate;
  application: JobApplication;
  opening: JobOpening | undefined;
  existingEmployees: Employee[];
  employeeCode?: string;
  startDate: string;
  actorName: string;
  newEmployeeId: string;
  newHistoryId: string;
  nowIso: string;
}): CandidateConversionOutcome {
  const {
    workspaceId,
    candidate,
    application,
    opening,
    existingEmployees,
    startDate,
    actorName,
    newEmployeeId,
    newHistoryId,
    nowIso,
  } = params;

  if (candidate.workspaceId !== workspaceId || application.workspaceId !== workspaceId) {
    return { ok: false, reason: 'نامزد یا درخواست استخدام متعلق به فضای کاری فعال نیست.' };
  }

  // Idempotency guard: if already converted, return existing employee without creating duplicate
  const existingConvertedId = application.convertedEmployeeId ?? candidate.convertedEmployeeId;
  if (existingConvertedId) {
    const existing = existingEmployees.find(
      (e) => e.workspaceId === workspaceId && e.id === existingConvertedId
    );
    if (existing) {
      return { ok: true, alreadyConverted: true, employee: existing };
    }
  }

  const finalCode = params.employeeCode?.trim()
    ? normalizeEmployeeCode(params.employeeCode)
    : generateNextEmployeeCode(existingEmployees, workspaceId);

  if (!isEmployeeCodeUniqueInWorkspace(existingEmployees, workspaceId, finalCode)) {
    return { ok: false, reason: `کد پرسنلی ${finalCode} در این فضای کاری تکراری است.` };
  }

  const nameParts = candidate.fullName.trim().split(/\s+/);
  const firstName = nameParts[0] ?? candidate.fullName;
  const lastName = nameParts.slice(1).join(' ') || '—';

  // Candidate -> Employee NEVER auto-creates a TADBIR User account (linkedUserId = null)
  const employee: Employee = {
    id: newEmployeeId,
    workspaceId,
    employeeCode: finalCode,
    firstName,
    lastName,
    fullName: candidate.fullName.trim(),
    workEmail: candidate.email.trim(),
    workPhone: candidate.phone.trim(),
    locationLabel: opening?.locationLabel ?? 'تهران',
    workMode: opening?.workMode ?? 'hybrid',
    departmentId: opening?.departmentId ?? null,
    positionId: opening?.positionId ?? null,
    managerEmployeeId: opening?.hiringManagerEmployeeId ?? null,
    employmentType: opening?.employmentType ?? 'full_time',
    status: 'preboarding',
    hireDate: nowIso,
    startDate: startDate || nowIso,
    probationEndDate: null,
    terminationDate: null,
    terminationReason: null,
    linkedUserId: null, // Explicit separation: no auto TADBIR user creation
    sourceCandidateId: candidate.id,
    sourceApplicationId: application.id,
    bioNotes: `تبدیل صریح از فرآیند استخدام (${opening?.title ?? 'موقعیت شغلی'})`,
    tags: ['تبدیل از جذب و استخدام'],
    createdAt: nowIso,
    updatedAt: nowIso,
    archivedAt: null,
  };

  const historyEvent: EmploymentHistoryEvent = {
    id: newHistoryId,
    workspaceId,
    employeeId: employee.id,
    eventType: 'hired',
    effectiveDate: startDate || nowIso,
    summary: `استخدام و تبدیل نامزد «${candidate.fullName}» به پرونده کارمند (${finalCode}) — بدون ایجاد خودکار حساب کاربری تدبیر.`,
    previousValue: 'نامزد جذب (Candidate)',
    newValue: 'پیش از آغاز همکاری (Preboarding)',
    actorName,
    createdAt: nowIso,
  };

  return { ok: true, alreadyConverted: false, employee, historyEvent };
}

/* ==================== 11. Employee Self-Service Scope Guard ==================== */

export function filterSelfServiceEmployee(
  employees: Employee[],
  workspaceId: string,
  currentUserId: string | null | undefined
): Employee | null {
  if (!currentUserId) return null;
  return (
    employees.find(
      (e) =>
        e.workspaceId === workspaceId &&
        e.linkedUserId === currentUserId &&
        e.status !== 'archived'
    ) ?? null
  );
}

/* ==================== 12. HRM Analytics (Accurate Denominators & Zero-Guard) ==================== */

export function computeHrmAnalytics(params: {
  workspaceId: string;
  employees: Employee[];
  departments: Department[];
  jobOpenings: JobOpening[];
  candidates: Candidate[];
  applications: JobApplication[];
  attendanceRecords: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  reviews: PerformanceReview[];
  timesheets: TimesheetEntry[];
  requests: HRRequest[];
}): HRMAnalyticsReport {
  const { workspaceId } = params;
  const wsEmps = params.employees.filter((e) => e.workspaceId === workspaceId);
  const wsDepts = params.departments.filter(
    (d) => d.workspaceId === workspaceId && d.status === 'active'
  );
  const wsOpenings = params.jobOpenings.filter((o) => o.workspaceId === workspaceId);
  const wsCandidates = params.candidates.filter((c) => c.workspaceId === workspaceId);
  const wsApps = params.applications.filter((a) => a.workspaceId === workspaceId);
  const wsAttendance = params.attendanceRecords.filter((r) => r.workspaceId === workspaceId);
  const wsLeaves = params.leaveRequests.filter((r) => r.workspaceId === workspaceId);
  const wsReviews = params.reviews.filter((r) => r.workspaceId === workspaceId);
  const wsTimesheets = params.timesheets.filter((t) => t.workspaceId === workspaceId);
  const wsRequests = params.requests.filter((r) => r.workspaceId === workspaceId);

  // Active headcount strictly excludes terminated, archived, and candidates
  const activeEmployees = wsEmps.filter((e) => e.status === 'active');
  const preboardingCount = wsEmps.filter((e) => e.status === 'preboarding').length;
  const onLeaveCount = wsEmps.filter((e) => e.status === 'on_leave').length;
  const terminatedCount = wsEmps.filter((e) => e.status === 'terminated').length;
  const archivedCount = wsEmps.filter((e) => e.status === 'archived').length;

  const openJobOpeningsCount = wsOpenings.filter((o) => o.status === 'open').length;
  const activeCandidatesCount = wsCandidates.filter((c) => !c.convertedEmployeeId).length;

  const hiredAppsCount = wsApps.filter((a) => a.stage === 'hired').length;
  const hireConversionRatePercent =
    wsApps.length > 0 ? Math.round((hiredAppsCount / wsApps.length) * 1000) / 10 : null;

  const workedAttendance = wsAttendance.filter((a) => a.workedMinutes > 0);
  const averageAttendanceMinutes =
    workedAttendance.length > 0
      ? Math.round(
          workedAttendance.reduce((sum, a) => sum + a.workedMinutes, 0) / workedAttendance.length
        )
      : null;

  const checkedInAttendance = wsAttendance.filter((a) => a.checkInTime !== null);
  const lateAttendanceCount = checkedInAttendance.filter((a) => a.lateMinutes > 0).length;
  const lateArrivalRatePercent =
    checkedInAttendance.length > 0
      ? Math.round((lateAttendanceCount / checkedInAttendance.length) * 1000) / 10
      : null;

  const approvedLeaveDaysTotal = wsLeaves
    .filter((l) => l.status === 'approved')
    .reduce((sum, l) => sum + l.requestedWorkingDays, 0);

  const scoredReviews = wsReviews.filter((r) => r.weightedScorePercent !== null);
  const averagePerformanceScorePercent =
    scoredReviews.length > 0
      ? Math.round(
          (scoredReviews.reduce((sum, r) => sum + (r.weightedScorePercent ?? 0), 0) /
            scoredReviews.length) *
            10
        ) / 10
      : null;

  const approvedTimesheetMinutes = wsTimesheets
    .filter((t) => t.status === 'approved')
    .reduce((sum, t) => sum + t.durationMinutes, 0);
  const totalApprovedTimesheetHours = Math.round((approvedTimesheetMinutes / 60) * 10) / 10;

  const pendingHrRequestsCount = wsRequests.filter(
    (r) => r.status === 'open' || r.status === 'in_review'
  ).length;

  const departmentHeadcounts = wsDepts.map((dept) => ({
    departmentId: dept.id,
    departmentName: dept.name,
    activeCount: activeEmployees.filter((e) => e.departmentId === dept.id).length,
  }));

  return {
    activeEmployeesCount: activeEmployees.length,
    preboardingCount,
    onLeaveCount,
    terminatedCount,
    archivedCount,
    totalDepartmentsCount: wsDepts.length,
    openJobOpeningsCount,
    activeCandidatesCount,
    hireConversionRatePercent,
    averageAttendanceMinutes,
    lateArrivalRatePercent,
    approvedLeaveDaysTotal,
    averagePerformanceScorePercent,
    totalApprovedTimesheetHours,
    pendingHrRequestsCount,
    departmentHeadcounts,
  };
}
