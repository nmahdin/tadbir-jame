import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCandidateToEmployeeConversion,
  canArchiveDepartment,
  computeAttendanceMetrics,
  computeEffectiveLeaveBalance,
  computeHrmAnalytics,
  computeWeightedReviewScore,
  countWorkingLeaveDays,
  filterSelfServiceEmployee,
  isEmployeeCodeUniqueInWorkspace,
  validateDepartmentParent,
  validateLeaveRequest,
  validateManagerAssignment,
  validateScheduleAssignment,
  validateTimesheetEntry,
} from './rules';
import { createInitialHrmSeedSlice } from './seedData';

/* ============================================================================
 * TADBIR HRM Module — Deterministic Unit Tests (Acceptance Scenarios A–H + Rules)
 * ============================================================================ */

test('Scenario A: Department hierarchy prevents cycles and blocks archiving with active employees unless reassigned', () => {
  const seed = createInitialHrmSeedSlice();
  const ws = 'ws-ava-sales';

  // Self-parent blocked
  assert.equal(validateDepartmentParent(seed.hrmDepartments, ws, 'dept-ava-exec', 'dept-ava-exec').ok, false);
  // Cycle blocked (exec -> child sales -> exec)
  assert.equal(validateDepartmentParent(seed.hrmDepartments, ws, 'dept-ava-exec', 'dept-ava-sales').ok, false);
  // Valid parent allowed
  assert.equal(validateDepartmentParent(seed.hrmDepartments, ws, null, 'dept-ava-sales').ok, true);

  // Archiving department with active employees blocked without reassignment
  const blocked = canArchiveDepartment({
    departmentId: 'dept-ava-sales',
    workspaceId: ws,
    departments: seed.hrmDepartments,
    employees: seed.hrmEmployees,
    reassignToDepartmentId: null,
  });
  assert.equal(blocked.ok, false);

  // Archiving allowed with explicit valid target department
  const allowed = canArchiveDepartment({
    departmentId: 'dept-ava-sales',
    workspaceId: ws,
    departments: seed.hrmDepartments,
    employees: seed.hrmEmployees,
    reassignToDepartmentId: 'dept-ava-tech',
  });
  assert.equal(allowed.ok, true);
});

test('Scenario A2: Employee code uniqueness is workspace-scoped and manager cycles are rejected', () => {
  const seed = createInitialHrmSeedSlice();

  // Duplicate code in same workspace rejected
  assert.equal(isEmployeeCodeUniqueInWorkspace(seed.hrmEmployees, 'ws-ava-sales', 'ava-101'), false);
  // Same code in different workspace allowed (strict workspace isolation)
  assert.equal(isEmployeeCodeUniqueInWorkspace(seed.hrmEmployees, 'ws-personal-main', 'AVA-101'), true);
  // Self-exclusion during edit allowed
  assert.equal(isEmployeeCodeUniqueInWorkspace(seed.hrmEmployees, 'ws-ava-sales', 'AVA-101', 'emp-ava-1'), true);

  // Self-manager blocked
  assert.equal(validateManagerAssignment(seed.hrmEmployees, 'ws-ava-sales', 'emp-ava-1', 'emp-ava-1').ok, false);
  // Cycle blocked (emp-ava-2 reports to emp-ava-1; making emp-ava-1 report to emp-ava-2 is a cycle)
  assert.equal(validateManagerAssignment(seed.hrmEmployees, 'ws-ava-sales', 'emp-ava-1', 'emp-ava-2').ok, false);
  // Terminated employee cannot be manager
  assert.equal(validateManagerAssignment(seed.hrmEmployees, 'ws-ava-sales', 'emp-ava-3', 'emp-ava-4').ok, false);
});

test('Scenario B: Candidate -> Employee conversion is explicit, idempotent, preserves Candidate, and never auto-creates a TADBIR User', () => {
  const seed = createInitialHrmSeedSlice();
  const ws = 'ws-ava-sales';
  const cand = seed.hrmCandidates.find((c) => c.id === 'cand-ava-1')!;
  const app = seed.hrmJobApplications.find((a) => a.id === 'app-ava-1')!;
  const opening = seed.hrmJobOpenings.find((o) => o.id === app.jobOpeningId)!;

  const first = buildCandidateToEmployeeConversion({
    workspaceId: ws,
    candidate: cand,
    application: app,
    opening,
    existingEmployees: seed.hrmEmployees,
    startDate: '2026-12-01',
    actorName: 'سارا رضایی',
    newEmployeeId: 'emp-new-1',
    newHistoryId: 'hist-new-1',
    nowIso: '2026-11-26',
  });

  assert.equal(first.ok, true);
  assert.equal(first.alreadyConverted, false);
  assert.ok(first.employee);
  assert.equal(first.employee.linkedUserId, null); // Never auto-creates TADBIR User!
  assert.equal(first.employee.sourceCandidateId, cand.id);
  assert.equal(first.employee.status, 'preboarding');

  // Re-running conversion on already-converted application is idempotent (no duplicate created)
  const second = buildCandidateToEmployeeConversion({
    workspaceId: ws,
    candidate: { ...cand, convertedEmployeeId: first.employee.id },
    application: { ...app, convertedEmployeeId: first.employee.id },
    opening,
    existingEmployees: [...seed.hrmEmployees, first.employee],
    startDate: '2026-12-01',
    actorName: 'سارا رضایی',
    newEmployeeId: 'emp-new-dup',
    newHistoryId: 'hist-new-dup',
    nowIso: '2026-11-26',
  });

  assert.equal(second.ok, true);
  assert.equal(second.alreadyConverted, true);
  assert.equal(second.employee?.id, first.employee.id);
});

test('Scenario C: Leave balances deduct ONLY approved requests, exclude holidays, and reject overlaps / insufficient balance', () => {
  const seed = createInitialHrmSeedSlice();
  const ws = 'ws-personal-main';
  const empId = 'emp-pers-1';
  const leaveType = seed.hrmLeaveTypes.find((lt) => lt.id === 'lt-pers-annual')!;
  const balance = seed.hrmLeaveBalances.find((lb) => lb.employeeId === empId && lb.leaveTypeId === leaveType.id)!;

  // Holiday exclusion: 2026-11-10..2026-11-12 has holiday on 2026-11-11 -> 2 working days
  const countRes = countWorkingLeaveDays({
    startDate: '2026-11-10',
    endDate: '2026-11-12',
    holidays: seed.hrmHolidays,
    workspaceId: ws,
  });
  assert.equal(countRes.requestedWorkingDays, 2);
  assert.deepEqual(countRes.excludedHolidayDates, ['2026-11-11']);

  // Effective balance: 26 allocated + 2 carriedOver - 2 approved = 26 remaining
  const effBefore = computeEffectiveLeaveBalance({
    balance,
    leaveType,
    requests: seed.hrmLeaveRequests,
    workspaceId: ws,
    employeeId: empId,
    leaveTypeId: leaveType.id,
    year: 2026,
  });
  assert.equal(effBefore.approvedUsedDays, 2);
  assert.equal(effBefore.remainingDays, 26);

  // Adding a SUBMITTED (pending) request must NOT reduce remainingDays
  const withPending = computeEffectiveLeaveBalance({
    balance,
    leaveType,
    requests: [
      ...seed.hrmLeaveRequests,
      {
        id: 'lr-test-pending',
        workspaceId: ws,
        employeeId: empId,
        leaveTypeId: leaveType.id,
        startDate: '2026-12-01',
        endDate: '2026-12-05',
        requestedWorkingDays: 5,
        excludedHolidayDates: [],
        reasonNote: 'pending',
        status: 'submitted',
        submittedAt: '2026-11-26',
        decidedAt: null,
        createdAt: '2026-11-26',
        updatedAt: '2026-11-26',
      },
    ],
    workspaceId: ws,
    employeeId: empId,
    leaveTypeId: leaveType.id,
    year: 2026,
  });
  assert.equal(withPending.remainingDays, 26);
  assert.equal(withPending.pendingDays, 5);

  // Overlapping leave request rejected
  const overlapCheck = validateLeaveRequest({
    workspaceId: ws,
    employeeId: empId,
    leaveType,
    balance,
    existingRequests: seed.hrmLeaveRequests,
    holidays: seed.hrmHolidays,
    startDate: '2026-11-11',
    endDate: '2026-11-13',
  });
  assert.equal(overlapCheck.ok, false);

  // Exceeding balance rejected when allowNegativeBalance=false
  const excessCheck = validateLeaveRequest({
    workspaceId: ws,
    employeeId: empId,
    leaveType,
    balance: { ...balance, allocatedDays: 3, carriedOverDays: 0 }, // only 1 day remaining after 2 approved
    existingRequests: seed.hrmLeaveRequests,
    holidays: seed.hrmHolidays,
    startDate: '2026-12-01',
    endDate: '2026-12-04',
  });
  assert.equal(excessCheck.ok, false);
});

test('Scenario D: Overnight attendance, missing checkout, schedule overlap, and non-negative timesheet validation', () => {
  const seed = createInitialHrmSeedSlice();
  const nightSchedule = seed.hrmWorkSchedules.find((s) => s.id === 'sch-pers-night')!;

  // Overnight shift 22:00 -> 06:00 next day with 30m break = 450 worked minutes
  const overnight = computeAttendanceMetrics({
    checkInTime: '22:05',
    checkOutTime: '06:00',
    breakMinutes: 30,
    schedule: nightSchedule,
  });
  assert.equal(overnight.checkOutNextDay, true);
  assert.equal(overnight.workedMinutes, 445); // 475 - 30
  assert.equal(overnight.lateMinutes, 0); // within 10m grace
  assert.equal(overnight.status, 'present');

  // Missing checkout detection
  const missingOut = computeAttendanceMetrics({
    checkInTime: '22:25',
    checkOutTime: null,
    breakMinutes: 0,
    schedule: nightSchedule,
  });
  assert.equal(missingOut.status, 'missing_checkout');
  assert.equal(missingOut.lateMinutes, 25);

  // Schedule overlap rejected
  const overlap = validateScheduleAssignment({
    assignments: seed.hrmScheduleAssignments,
    workspaceId: 'ws-personal-main',
    employeeId: 'emp-pers-1',
    effectiveFrom: '2026-06-01',
    effectiveTo: '2026-12-31',
  });
  assert.equal(overlap.ok, false);

  // Timesheet rejects zero or negative durations
  assert.equal(
    validateTimesheetEntry({ date: '2026-11-26', projectRef: 'PRJ-1', durationMinutes: 0, summary: 'test' }).ok,
    false
  );
  assert.equal(
    validateTimesheetEntry({ date: '2026-11-26', projectRef: 'PRJ-1', durationMinutes: -30, summary: 'test' }).ok,
    false
  );
  assert.equal(
    validateTimesheetEntry({ date: '2026-11-26', projectRef: 'PRJ-1', durationMinutes: 120, summary: 'کدنویسی' }).ok,
    true
  );
});

test('Scenario E: Performance Review computes exact weighted score and handles empty criteria safely', () => {
  const seed = createInitialHrmSeedSlice();
  const cycle = seed.hrmReviewCycles.find((c) => c.id === 'cyc-pers-q4')!;
  // Weights: 50%, 30%, 20% (max 5). Manager scores: 5, 4, 3 -> (1*50 + 0.8*30 + 0.6*20) = 50 + 24 + 12 = 86%
  const score = computeWeightedReviewScore(cycle.criteria, [
    { criterionId: 'crit-p1', selfScore: 4, managerScore: 5, comment: '' },
    { criterionId: 'crit-p2', selfScore: 4, managerScore: 4, comment: '' },
    { criterionId: 'crit-p3', selfScore: 3, managerScore: 3, comment: '' },
  ]);
  assert.equal(score, 86);

  // Zero denominator returns null
  assert.equal(computeWeightedReviewScore([], []), null);
});

test('Scenario F & G: Self-Service scope isolates linked user and Analytics excludes terminated/archived & guards zero denominators', () => {
  const seed = createInitialHrmSeedSlice();

  // Linked user usr-1001 sees ONLY their own employee record in ws-ava-sales
  const selfEmp = filterSelfServiceEmployee(seed.hrmEmployees, 'ws-ava-sales', 'usr-1001');
  assert.equal(selfEmp?.id, 'emp-ava-1');
  // Unlinked user sees null (never exposes other employees)
  assert.equal(filterSelfServiceEmployee(seed.hrmEmployees, 'ws-ava-sales', 'usr-unknown'), null);

  // Analytics in ws-ava-sales: 4 total employees, 1 terminated -> activeEmployeesCount MUST be 3
  const report = computeHrmAnalytics({
    workspaceId: 'ws-ava-sales',
    employees: seed.hrmEmployees,
    departments: seed.hrmDepartments,
    jobOpenings: seed.hrmJobOpenings,
    candidates: seed.hrmCandidates,
    applications: seed.hrmJobApplications,
    attendanceRecords: seed.hrmAttendanceRecords,
    leaveRequests: seed.hrmLeaveRequests,
    reviews: seed.hrmPerformanceReviews,
    timesheets: seed.hrmTimesheetEntries,
    requests: seed.hrmRequests,
  });
  assert.equal(report.activeEmployeesCount, 3);
  assert.equal(report.terminatedCount, 1);

  // Scenario H: Empty workspace returns 0 counts and null (never NaN/Infinity) for zero-denominator rates
  const emptyReport = computeHrmAnalytics({
    workspaceId: 'ws-nonexistent',
    employees: seed.hrmEmployees,
    departments: seed.hrmDepartments,
    jobOpenings: seed.hrmJobOpenings,
    candidates: seed.hrmCandidates,
    applications: seed.hrmJobApplications,
    attendanceRecords: seed.hrmAttendanceRecords,
    leaveRequests: seed.hrmLeaveRequests,
    reviews: seed.hrmPerformanceReviews,
    timesheets: seed.hrmTimesheetEntries,
    requests: seed.hrmRequests,
  });
  assert.equal(emptyReport.activeEmployeesCount, 0);
  assert.equal(emptyReport.hireConversionRatePercent, null);
  assert.equal(emptyReport.averageAttendanceMinutes, null);
  assert.equal(emptyReport.lateArrivalRatePercent, null);
  assert.equal(emptyReport.averagePerformanceScorePercent, null);
});
