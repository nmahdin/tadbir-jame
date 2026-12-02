import { useCallback, useMemo } from 'react';
import { useTadbir } from '../../core/context/TadbirContext';
import { useEngagement, type MutationOutcome } from '../engagement/EngagementContext';
import {
  buildCandidateToEmployeeConversion,
  canArchiveDepartment,
  canTransitionContractStatus,
  canTransitionEmployeeStatus,
  canTransitionLeaveStatus,
  computeAttendanceMetrics,
  computeEffectiveLeaveBalance,
  computeHrmAnalytics,
  computeWeightedReviewScore,
  enumerateIsoDates,
  filterSelfServiceEmployee,
  generateNextEmployeeCode,
  isEmployeeCodeUniqueInWorkspace,
  normalizeEmployeeCode,
  validateDepartmentParent,
  validateLeaveRequest,
  validateManagerAssignment,
  validateScheduleAssignment,
  validateTimesheetEntry,
} from './rules';
import type {
  ApplicationInterviewNote,
  ApplicationStage,
  AttendanceRecord,
  Candidate,
  ContractStatus,
  Department,
  DocumentVisibility,
  Employee,
  EmployeeDocument,
  EmployeeGoal,
  EmployeeScheduleAssignment,
  EmployeeSkillRecord,
  EmployeeStatus,
  EmploymentContract,
  EmploymentHistoryEvent,
  EmploymentHistoryEventType,
  EmploymentType,
  HolidayRecord,
  HRActivityHistory,
  HRRequest,
  HRRequestStatus,
  HRRequestType,
  JobApplication,
  JobOpening,
  JobOpeningStatus,
  LeaveBalance,
  LeaveRequest,
  LeaveType,
  OnboardingProcess,
  OnboardingProcessStep,
  PerformanceReview,
  PerformanceReviewStatus,
  ProcessKind,
  ProficiencyLevel,
  ReviewCycle,
  ReviewScoreItem,
  SkillDefinition,
  TimesheetEntry,
  TimesheetStatus,
  TrainingRecord,
  WorkMode,
  WorkSchedule,
} from './types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useHrm() {
  const { user, activeWorkspace, pushToast } = useTadbir();
  const { repo, updateRepo, activeWorkspaceId, wsForms, wsSubmissions } = useEngagement();

  const actorName = user.fullName || 'مدیر منابع انسانی';

  /* ==================== Workspace-Scoped Views ==================== */

  const departments = useMemo(
    () => repo.hrmDepartments.filter((d) => d.workspaceId === activeWorkspaceId),
    [repo.hrmDepartments, activeWorkspaceId]
  );
  const positions = useMemo(
    () => repo.hrmPositions.filter((p) => p.workspaceId === activeWorkspaceId),
    [repo.hrmPositions, activeWorkspaceId]
  );
  const employees = useMemo(
    () => repo.hrmEmployees.filter((e) => e.workspaceId === activeWorkspaceId),
    [repo.hrmEmployees, activeWorkspaceId]
  );
  const reportingRelationships = useMemo(
    () => repo.hrmReportingRelationships.filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.hrmReportingRelationships, activeWorkspaceId]
  );
  const employmentHistory = useMemo(
    () =>
      repo.hrmEmploymentHistory
        .filter((h) => h.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate)),
    [repo.hrmEmploymentHistory, activeWorkspaceId]
  );
  const jobOpenings = useMemo(
    () => repo.hrmJobOpenings.filter((o) => o.workspaceId === activeWorkspaceId),
    [repo.hrmJobOpenings, activeWorkspaceId]
  );
  const candidates = useMemo(
    () => repo.hrmCandidates.filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.hrmCandidates, activeWorkspaceId]
  );
  const jobApplications = useMemo(
    () => repo.hrmJobApplications.filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.hrmJobApplications, activeWorkspaceId]
  );
  const onboardingTemplates = useMemo(
    () => repo.hrmOnboardingTemplates.filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.hrmOnboardingTemplates, activeWorkspaceId]
  );
  const onboardingProcesses = useMemo(
    () => repo.hrmOnboardingProcesses.filter((p) => p.workspaceId === activeWorkspaceId),
    [repo.hrmOnboardingProcesses, activeWorkspaceId]
  );
  const contracts = useMemo(
    () => repo.hrmContracts.filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.hrmContracts, activeWorkspaceId]
  );
  const workSchedules = useMemo(
    () => repo.hrmWorkSchedules.filter((s) => s.workspaceId === activeWorkspaceId),
    [repo.hrmWorkSchedules, activeWorkspaceId]
  );
  const scheduleAssignments = useMemo(
    () => repo.hrmScheduleAssignments.filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.hrmScheduleAssignments, activeWorkspaceId]
  );
  const attendanceRecords = useMemo(
    () =>
      repo.hrmAttendanceRecords
        .filter((r) => r.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [repo.hrmAttendanceRecords, activeWorkspaceId]
  );
  const timesheetEntries = useMemo(
    () =>
      repo.hrmTimesheetEntries
        .filter((t) => t.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [repo.hrmTimesheetEntries, activeWorkspaceId]
  );
  const leaveTypes = useMemo(
    () => repo.hrmLeaveTypes.filter((lt) => lt.workspaceId === activeWorkspaceId),
    [repo.hrmLeaveTypes, activeWorkspaceId]
  );
  const leaveBalances = useMemo(
    () => repo.hrmLeaveBalances.filter((lb) => lb.workspaceId === activeWorkspaceId),
    [repo.hrmLeaveBalances, activeWorkspaceId]
  );
  const leaveRequests = useMemo(
    () =>
      repo.hrmLeaveRequests
        .filter((lr) => lr.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [repo.hrmLeaveRequests, activeWorkspaceId]
  );
  const holidays = useMemo(
    () =>
      repo.hrmHolidays
        .filter((h) => h.workspaceId === activeWorkspaceId)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [repo.hrmHolidays, activeWorkspaceId]
  );
  const absences = useMemo(
    () => repo.hrmAbsences.filter((a) => a.workspaceId === activeWorkspaceId),
    [repo.hrmAbsences, activeWorkspaceId]
  );
  const reviewCycles = useMemo(
    () => repo.hrmReviewCycles.filter((c) => c.workspaceId === activeWorkspaceId),
    [repo.hrmReviewCycles, activeWorkspaceId]
  );
  const performanceReviews = useMemo(
    () => repo.hrmPerformanceReviews.filter((r) => r.workspaceId === activeWorkspaceId),
    [repo.hrmPerformanceReviews, activeWorkspaceId]
  );
  const employeeGoals = useMemo(
    () => repo.hrmEmployeeGoals.filter((g) => g.workspaceId === activeWorkspaceId),
    [repo.hrmEmployeeGoals, activeWorkspaceId]
  );
  const skills = useMemo(
    () => repo.hrmSkills.filter((s) => s.workspaceId === activeWorkspaceId),
    [repo.hrmSkills, activeWorkspaceId]
  );
  const employeeSkills = useMemo(
    () => repo.hrmEmployeeSkills.filter((es) => es.workspaceId === activeWorkspaceId),
    [repo.hrmEmployeeSkills, activeWorkspaceId]
  );
  const trainings = useMemo(
    () => repo.hrmTrainings.filter((t) => t.workspaceId === activeWorkspaceId),
    [repo.hrmTrainings, activeWorkspaceId]
  );
  const documents = useMemo(
    () => repo.hrmDocuments.filter((d) => d.workspaceId === activeWorkspaceId),
    [repo.hrmDocuments, activeWorkspaceId]
  );
  const hrRequests = useMemo(
    () =>
      repo.hrmRequests
        .filter((r) => r.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [repo.hrmRequests, activeWorkspaceId]
  );
  const activityHistory = useMemo(
    () =>
      repo.hrmActivityHistory
        .filter((h) => h.workspaceId === activeWorkspaceId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [repo.hrmActivityHistory, activeWorkspaceId]
  );

  // Employee Self-Service Scope (strictly scoped to linkedUserId === user.id)
  const selfServiceEmployee = useMemo(
    () => filterSelfServiceEmployee(employees, activeWorkspaceId, user.id),
    [employees, activeWorkspaceId, user.id]
  );

  // Live HRM Analytics
  const analytics = useMemo(
    () =>
      computeHrmAnalytics({
        workspaceId: activeWorkspaceId,
        employees,
        departments,
        jobOpenings,
        candidates,
        applications: jobApplications,
        attendanceRecords,
        leaveRequests,
        reviews: performanceReviews,
        timesheets: timesheetEntries,
        requests: hrRequests,
      }),
    [
      activeWorkspaceId,
      employees,
      departments,
      jobOpenings,
      candidates,
      jobApplications,
      attendanceRecords,
      leaveRequests,
      performanceReviews,
      timesheetEntries,
      hrRequests,
    ]
  );

  /* ==================== Helper: Activity & History Builders ==================== */

  const buildActivity = useCallback(
    (
      entityType: HRActivityHistory['entityType'],
      entityId: string,
      action: string,
      summary: string
    ): HRActivityHistory => ({
      id: makeId('hact'),
      workspaceId: activeWorkspaceId,
      entityType,
      entityId,
      action,
      summary,
      actorName,
      createdAt: todayIso(),
    }),
    [activeWorkspaceId, actorName]
  );

  /* ==================== 1. Employees CRUD & Lifecycle ==================== */

  const createEmployee = useCallback(
    (input: {
      employeeCode?: string;
      firstName: string;
      lastName: string;
      workEmail: string;
      workPhone: string;
      locationLabel: string;
      workMode: WorkMode;
      departmentId: string | null;
      positionId: string | null;
      managerEmployeeId: string | null;
      employmentType: EmploymentType;
      status: EmployeeStatus;
      hireDate: string;
      startDate: string;
      probationEndDate?: string | null;
      linkedUserId?: string | null;
      emergencyContactLabel?: string;
      bioNotes?: string;
      tags?: string[];
      initialScheduleId?: string | null;
      createInitialContract?: boolean;
      fictionalCompensationSummary?: string;
    }): MutationOutcome => {
      if (!input.firstName.trim() || !input.lastName.trim()) {
        return { ok: false, message: 'نام و نام خانوادگی کارمند الزامی است.' };
      }
      const code = input.employeeCode?.trim()
        ? normalizeEmployeeCode(input.employeeCode)
        : generateNextEmployeeCode(repo.hrmEmployees, activeWorkspaceId);

      if (!isEmployeeCodeUniqueInWorkspace(repo.hrmEmployees, activeWorkspaceId, code)) {
        return { ok: false, message: `کد پرسنلی ${code} در این فضای کاری قبلاً ثبت شده است.` };
      }

      const mgrCheck = validateManagerAssignment(
        repo.hrmEmployees,
        activeWorkspaceId,
        null,
        input.managerEmployeeId
      );
      if (!mgrCheck.ok) {
        return { ok: false, message: mgrCheck.reason ?? 'مدیر مستقیم معتبر نیست.' };
      }

      const now = todayIso();
      const id = makeId('emp');
      const fullName = `${input.firstName.trim()} ${input.lastName.trim()}`.trim();

      const employee: Employee = {
        id,
        workspaceId: activeWorkspaceId,
        employeeCode: code,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        fullName,
        workEmail: input.workEmail.trim(),
        workPhone: input.workPhone.trim(),
        locationLabel: input.locationLabel.trim() || 'تهران',
        workMode: input.workMode,
        departmentId: input.departmentId || null,
        positionId: input.positionId || null,
        managerEmployeeId: input.managerEmployeeId || null,
        employmentType: input.employmentType,
        status: input.status,
        hireDate: input.hireDate || now,
        startDate: input.startDate || now,
        probationEndDate: input.probationEndDate || null,
        terminationDate: null,
        terminationReason: null,
        linkedUserId: input.linkedUserId || null,
        emergencyContactLabel: input.emergencyContactLabel?.trim() || undefined,
        bioNotes: input.bioNotes?.trim() || undefined,
        tags: input.tags ?? [],
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      };

      const historyEvent: EmploymentHistoryEvent = {
        id: makeId('hist'),
        workspaceId: activeWorkspaceId,
        employeeId: id,
        eventType: 'hired',
        effectiveDate: employee.startDate,
        summary: `ثبت پرونده کارمند جدید «${fullName}» (${code})`,
        newValue: employee.status,
        actorName,
        createdAt: now,
      };

      const newReporting = employee.managerEmployeeId
        ? [
            {
              id: makeId('rep'),
              workspaceId: activeWorkspaceId,
              employeeId: id,
              managerEmployeeId: employee.managerEmployeeId,
              relationshipType: 'direct' as const,
              effectiveFrom: employee.startDate,
              effectiveTo: null,
              changedByName: actorName,
              reason: 'انتصاب مدیر مستقیم در ثبت اولیه پرونده',
              createdAt: now,
            },
          ]
        : [];

      const newScheduleAssignments: EmployeeScheduleAssignment[] = input.initialScheduleId
        ? [
            {
              id: makeId('scha'),
              workspaceId: activeWorkspaceId,
              employeeId: id,
              scheduleId: input.initialScheduleId,
              effectiveFrom: employee.startDate,
              effectiveTo: null,
              assignedByName: actorName,
              createdAt: now,
            },
          ]
        : [];

      const newContracts: EmploymentContract[] = input.createInitialContract
        ? [
            {
              id: makeId('ctr'),
              workspaceId: activeWorkspaceId,
              employeeId: id,
              contractNumber: `CNT-${code}`,
              title: `قرارداد همکاری ${fullName}`,
              employmentType: employee.employmentType,
              status: 'draft',
              startDate: employee.startDate,
              endDate: null,
              probationDays: 90,
              weeklyHours: employee.employmentType === 'part_time' ? 24 : 40,
              workLocationLabel: employee.locationLabel,
              fictionalCompensationSummary:
                input.fictionalCompensationSummary?.trim() ||
                'خلاصه جبران خدمات نمایشی (فاقد محاسبه حقوق و کسورات قانونی)',
              renewedFromContractId: null,
              acknowledgementNote: 'تأیید نمایشی — امضای الکترونیک رسمی محسوب نمی‌شود.',
              createdAt: now,
              updatedAt: now,
            },
          ]
        : [];

      const defaultAnnualLeave = leaveTypes[0];
      const newBalances: LeaveBalance[] = defaultAnnualLeave
        ? [
            {
              id: makeId('lb'),
              workspaceId: activeWorkspaceId,
              employeeId: id,
              leaveTypeId: defaultAnnualLeave.id,
              year: Number(employee.startDate.slice(0, 4)) || 2026,
              allocatedDays: defaultAnnualLeave.defaultAnnualAllowanceDays,
              carriedOverDays: 0,
              adjustmentDays: 0,
              updatedAt: now,
            },
          ]
        : [];

      updateRepo((prev) => ({
        ...prev,
        hrmEmployees: [employee, ...prev.hrmEmployees],
        hrmEmploymentHistory: [historyEvent, ...prev.hrmEmploymentHistory],
        hrmReportingRelationships: [...newReporting, ...prev.hrmReportingRelationships],
        hrmScheduleAssignments: [...newScheduleAssignments, ...prev.hrmScheduleAssignments],
        hrmContracts: [...newContracts, ...prev.hrmContracts],
        hrmLeaveBalances: [...newBalances, ...prev.hrmLeaveBalances],
        hrmActivityHistory: [
          buildActivity('employee', id, 'employee_created', `پرونده کارمند «${fullName}» (${code}) ایجاد شد.`),
          ...prev.hrmActivityHistory,
        ],
      }));

      pushToast({ title: `پرونده کارمند «${fullName}» با کد ${code} ثبت شد.`, tone: 'success' });
      return { ok: true, message: 'کارمند با موفقیت ثبت شد.', id };
    },
    [repo.hrmEmployees, activeWorkspaceId, actorName, leaveTypes, updateRepo, buildActivity, pushToast]
  );

  const updateEmployee = useCallback(
    (
      employeeId: string,
      patch: Partial<
        Pick<
          Employee,
          | 'employeeCode'
          | 'firstName'
          | 'lastName'
          | 'workEmail'
          | 'workPhone'
          | 'locationLabel'
          | 'workMode'
          | 'departmentId'
          | 'positionId'
          | 'managerEmployeeId'
          | 'employmentType'
          | 'status'
          | 'hireDate'
          | 'startDate'
          | 'probationEndDate'
          | 'linkedUserId'
          | 'emergencyContactLabel'
          | 'bioNotes'
          | 'tags'
        >
      >,
      changeReason?: string
    ): MutationOutcome => {
      const existing = repo.hrmEmployees.find(
        (e) => e.workspaceId === activeWorkspaceId && e.id === employeeId
      );
      if (!existing) return { ok: false, message: 'پرونده کارمند در این فضای کاری یافت نشد.' };

      const nextCode =
        patch.employeeCode !== undefined
          ? normalizeEmployeeCode(patch.employeeCode)
          : existing.employeeCode;
      if (!isEmployeeCodeUniqueInWorkspace(repo.hrmEmployees, activeWorkspaceId, nextCode, employeeId)) {
        return { ok: false, message: `کد پرسنلی ${nextCode} در این فضای کاری تکراری است.` };
      }

      const nextManagerId =
        patch.managerEmployeeId !== undefined ? patch.managerEmployeeId : existing.managerEmployeeId;
      const mgrCheck = validateManagerAssignment(
        repo.hrmEmployees,
        activeWorkspaceId,
        employeeId,
        nextManagerId
      );
      if (!mgrCheck.ok) {
        return { ok: false, message: mgrCheck.reason ?? 'انتساب مدیر مستقیم معتبر نیست.' };
      }

      if (patch.status && !canTransitionEmployeeStatus(existing.status, patch.status)) {
        return { ok: false, message: `تغییر وضعیت از ${existing.status} به ${patch.status} مجاز نیست.` };
      }

      const now = todayIso();
      const firstName = patch.firstName?.trim() ?? existing.firstName;
      const lastName = patch.lastName?.trim() ?? existing.lastName;
      const fullName = `${firstName} ${lastName}`.trim();

      const updated: Employee = {
        ...existing,
        ...patch,
        employeeCode: nextCode,
        firstName,
        lastName,
        fullName,
        updatedAt: now,
        archivedAt:
          patch.status === 'archived'
            ? now
            : patch.status
              ? null
              : existing.archivedAt,
      };

      const historyEvents: EmploymentHistoryEvent[] = [];
      const pushHist = (
        eventType: EmploymentHistoryEventType,
        summary: string,
        previousValue?: string,
        newValue?: string
      ) => {
        historyEvents.push({
          id: makeId('hist'),
          workspaceId: activeWorkspaceId,
          employeeId,
          eventType,
          effectiveDate: now,
          summary,
          previousValue,
          newValue,
          actorName,
          createdAt: now,
        });
      };

      if (patch.departmentId !== undefined && patch.departmentId !== existing.departmentId) {
        const oldName = departments.find((d) => d.id === existing.departmentId)?.name ?? 'بدون واحد';
        const newName = departments.find((d) => d.id === patch.departmentId)?.name ?? 'بدون واحد';
        pushHist('department_transfer', changeReason || `انتقال واحد از ${oldName} به ${newName}`, oldName, newName);
      }
      if (patch.positionId !== undefined && patch.positionId !== existing.positionId) {
        const oldName = positions.find((p) => p.id === existing.positionId)?.title ?? 'بدون سمت';
        const newName = positions.find((p) => p.id === patch.positionId)?.title ?? 'بدون سمت';
        pushHist('position_change', changeReason || `تغییر سمت از ${oldName} به ${newName}`, oldName, newName);
      }
      if (patch.managerEmployeeId !== undefined && patch.managerEmployeeId !== existing.managerEmployeeId) {
        const oldMgr = employees.find((e) => e.id === existing.managerEmployeeId)?.fullName ?? 'ندارد';
        const newMgr = employees.find((e) => e.id === patch.managerEmployeeId)?.fullName ?? 'ندارد';
        pushHist('manager_change', changeReason || `تغییر مدیر مستقیم از ${oldMgr} به ${newMgr}`, oldMgr, newMgr);
      }
      if (patch.employmentType && patch.employmentType !== existing.employmentType) {
        pushHist(
          'employment_type_change',
          changeReason || 'تغییر نوع همکاری کارمند',
          existing.employmentType,
          patch.employmentType
        );
      }
      if (patch.status && patch.status !== existing.status) {
        const evType: EmploymentHistoryEventType =
          patch.status === 'terminated'
            ? 'termination'
            : patch.status === 'archived'
              ? 'archived'
              : patch.status === 'on_leave'
                ? 'leave_of_absence'
                : existing.status === 'archived'
                  ? 'restored'
                  : existing.status === 'terminated' || existing.status === 'on_leave'
                    ? 'reinstatement'
                    : 'position_change';
        pushHist(evType, changeReason || `تغییر وضعیت همکاری به ${patch.status}`, existing.status, patch.status);
      }

      updateRepo((prev) => {
        let nextRelationships = prev.hrmReportingRelationships;
        if (patch.managerEmployeeId !== undefined && patch.managerEmployeeId !== existing.managerEmployeeId) {
          nextRelationships = nextRelationships.map((r) =>
            r.workspaceId === activeWorkspaceId && r.employeeId === employeeId && r.effectiveTo === null
              ? { ...r, effectiveTo: now }
              : r
          );
          if (patch.managerEmployeeId) {
            nextRelationships = [
              {
                id: makeId('rep'),
                workspaceId: activeWorkspaceId,
                employeeId,
                managerEmployeeId: patch.managerEmployeeId,
                relationshipType: 'direct',
                effectiveFrom: now,
                effectiveTo: null,
                changedByName: actorName,
                reason: changeReason || 'به‌روزرسانی ساختار گزارش‌دهی',
                createdAt: now,
              },
              ...nextRelationships,
            ];
          }
        }

        return {
          ...prev,
          hrmEmployees: prev.hrmEmployees.map((e) => (e.id === employeeId ? updated : e)),
          hrmEmploymentHistory: [...historyEvents, ...prev.hrmEmploymentHistory],
          hrmReportingRelationships: nextRelationships,
          hrmActivityHistory: [
            buildActivity('employee', employeeId, 'employee_updated', `پرونده کارمند «${fullName}» ویرایش شد.`),
            ...prev.hrmActivityHistory,
          ],
        };
      });

      pushToast({ title: `تغییرات پرونده «${fullName}» ذخیره شد.`, tone: 'success' });
      return { ok: true, message: 'تغییرات ذخیره شد.', id: employeeId };
    },
    [
      repo.hrmEmployees,
      activeWorkspaceId,
      actorName,
      departments,
      positions,
      employees,
      updateRepo,
      buildActivity,
      pushToast,
    ]
  );

  /* ==================== 2. Departments & Job Positions ==================== */

  const createDepartment = useCallback(
    (input: {
      code: string;
      name: string;
      description: string;
      parentDepartmentId: string | null;
      headEmployeeId: string | null;
      costCenterLabel?: string;
    }): MutationOutcome => {
      if (!input.name.trim()) return { ok: false, message: 'نام واحد سازمانی الزامی است.' };
      const parentCheck = validateDepartmentParent(
        repo.hrmDepartments,
        activeWorkspaceId,
        null,
        input.parentDepartmentId
      );
      if (!parentCheck.ok) return { ok: false, message: parentCheck.reason ?? 'واحد والد نامعتبر است.' };

      const now = todayIso();
      const id = makeId('dept');
      const dept: Department = {
        id,
        workspaceId: activeWorkspaceId,
        code: input.code.trim().toUpperCase() || `DEP-${departments.length + 10}`,
        name: input.name.trim(),
        description: input.description.trim(),
        parentDepartmentId: input.parentDepartmentId || null,
        headEmployeeId: input.headEmployeeId || null,
        costCenterLabel: input.costCenterLabel?.trim() || undefined,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmDepartments: [dept, ...prev.hrmDepartments],
        hrmActivityHistory: [
          buildActivity('department', id, 'department_created', `واحد سازمانی «${dept.name}» ایجاد شد.`),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: `واحد سازمانی «${dept.name}» اضافه شد.`, tone: 'success' });
      return { ok: true, message: 'واحد ایجاد شد.', id };
    },
    [repo.hrmDepartments, activeWorkspaceId, departments.length, updateRepo, buildActivity, pushToast]
  );

  const archiveDepartment = useCallback(
    (departmentId: string, reassignToDepartmentId: string | null): MutationOutcome => {
      const check = canArchiveDepartment({
        departmentId,
        workspaceId: activeWorkspaceId,
        departments: repo.hrmDepartments,
        employees: repo.hrmEmployees,
        reassignToDepartmentId,
      });
      if (!check.ok) {
        pushToast({ title: check.reason ?? 'امکان بایگانی این واحد وجود ندارد.', tone: 'warning' });
        return { ok: false, message: check.reason ?? 'امکان بایگانی وجود ندارد.' };
      }

      const now = todayIso();
      const dept = departments.find((d) => d.id === departmentId);
      updateRepo((prev) => ({
        ...prev,
        hrmDepartments: prev.hrmDepartments.map((d) => {
          if (d.workspaceId !== activeWorkspaceId) return d;
          if (d.id === departmentId) {
            return { ...d, status: 'archived', archivedAt: now, updatedAt: now };
          }
          if (d.parentDepartmentId === departmentId && reassignToDepartmentId) {
            return { ...d, parentDepartmentId: reassignToDepartmentId, updatedAt: now };
          }
          return d;
        }),
        hrmEmployees: prev.hrmEmployees.map((e) => {
          if (
            e.workspaceId === activeWorkspaceId &&
            e.departmentId === departmentId &&
            reassignToDepartmentId &&
            e.status !== 'terminated' &&
            e.status !== 'archived'
          ) {
            return { ...e, departmentId: reassignToDepartmentId, updatedAt: now };
          }
          return e;
        }),
        hrmActivityHistory: [
          buildActivity(
            'department',
            departmentId,
            'department_archived',
            `واحد «${dept?.name ?? departmentId}» بایگانی شد${reassignToDepartmentId ? ' (با انتقال کارکنان و زیرواحدها)' : ''}.`
          ),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: `واحد «${dept?.name ?? ''}» بایگانی شد.`, tone: 'info' });
      return { ok: true, message: 'واحد بایگانی شد.' };
    },
    [repo.hrmDepartments, repo.hrmEmployees, activeWorkspaceId, departments, updateRepo, buildActivity, pushToast]
  );

  const createJobPosition = useCallback(
    (input: {
      code: string;
      title: string;
      departmentId: string;
      gradeLevel: string;
      employmentTypeDefault: EmploymentType;
      summary: string;
      competencies: string[];
    }): MutationOutcome => {
      if (!input.title.trim() || !input.departmentId) {
        return { ok: false, message: 'عنوان سمت شغلی و واحد سازمانی الزامی است.' };
      }
      const now = todayIso();
      const id = makeId('pos');
      updateRepo((prev) => ({
        ...prev,
        hrmPositions: [
          {
            id,
            workspaceId: activeWorkspaceId,
            code: input.code.trim().toUpperCase() || `POS-${positions.length + 10}`,
            title: input.title.trim(),
            departmentId: input.departmentId,
            gradeLevel: input.gradeLevel.trim() || 'L3',
            employmentTypeDefault: input.employmentTypeDefault,
            summary: input.summary.trim(),
            competencies: input.competencies,
            status: 'active',
            createdAt: now,
            updatedAt: now,
          },
          ...prev.hrmPositions,
        ],
        hrmActivityHistory: [
          buildActivity('position', id, 'position_created', `سمت شغلی «${input.title.trim()}» تعریف شد.`),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: `سمت شغلی «${input.title.trim()}» ثبت شد.`, tone: 'success' });
      return { ok: true, message: 'سمت شغلی ثبت شد.', id };
    },
    [activeWorkspaceId, positions.length, updateRepo, buildActivity, pushToast]
  );

  /* ==================== 3. Recruitment & Explicit Idempotent Conversion ==================== */

  const createJobOpening = useCallback(
    (input: {
      title: string;
      departmentId: string;
      positionId: string | null;
      hiringManagerEmployeeId: string | null;
      employmentType: EmploymentType;
      workMode: WorkMode;
      locationLabel: string;
      headcountTarget: number;
      linkedFormId: string | null;
      description: string;
    }): MutationOutcome => {
      if (!input.title.trim() || !input.departmentId) {
        return { ok: false, message: 'عنوان موقعیت شغلی و واحد الزامی است.' };
      }
      const linkedForm = wsForms.find((f) => f.id === input.linkedFormId) ?? null;
      const now = todayIso();
      const id = makeId('job');
      const opening: JobOpening = {
        id,
        workspaceId: activeWorkspaceId,
        code: `JOB-${jobOpenings.length + 101}`,
        title: input.title.trim(),
        departmentId: input.departmentId,
        positionId: input.positionId || null,
        hiringManagerEmployeeId: input.hiringManagerEmployeeId || null,
        employmentType: input.employmentType,
        workMode: input.workMode,
        locationLabel: input.locationLabel.trim() || 'تهران',
        headcountTarget: Math.max(1, input.headcountTarget || 1),
        status: 'open',
        linkedFormId: linkedForm?.id ?? null,
        linkedFormVersion: linkedForm
          ? linkedForm.versions.find((v) => v.id === linkedForm.currentVersionId)?.versionNumber ??
            linkedForm.versions.length
          : null,
        description: input.description.trim(),
        requirements: [],
        openedAt: now,
        closesAt: null,
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmJobOpenings: [opening, ...prev.hrmJobOpenings],
        hrmActivityHistory: [
          buildActivity('recruitment', id, 'job_opening_created', `موقعیت شغلی «${opening.title}» منتشر شد.`),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: `موقعیت شغلی «${opening.title}» ایجاد شد.`, tone: 'success' });
      return { ok: true, message: 'موقعیت شغلی ثبت شد.', id };
    },
    [wsForms, activeWorkspaceId, jobOpenings.length, updateRepo, buildActivity, pushToast]
  );

  const updateJobOpeningStatus = useCallback(
    (openingId: string, status: JobOpeningStatus): MutationOutcome => {
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmJobOpenings: prev.hrmJobOpenings.map((o) =>
          o.id === openingId && o.workspaceId === activeWorkspaceId ? { ...o, status, updatedAt: now } : o
        ),
      }));
      return { ok: true, message: 'وضعیت موقعیت شغلی به‌روز شد.' };
    },
    [activeWorkspaceId, updateRepo]
  );

  const updateJobOpening = useCallback(
    (
      openingId: string,
      patch: Partial<
        Pick<
          JobOpening,
          | 'title'
          | 'departmentId'
          | 'positionId'
          | 'hiringManagerEmployeeId'
          | 'employmentType'
          | 'workMode'
          | 'locationLabel'
          | 'headcountTarget'
          | 'status'
          | 'description'
          | 'requirements'
          | 'closesAt'
        >
      >
    ): MutationOutcome => {
      const existing = jobOpenings.find((o) => o.id === openingId);
      if (!existing) return { ok: false, message: 'موقعیت شغلی یافت نشد.' };
      if (patch.title !== undefined && !patch.title.trim()) {
        return { ok: false, message: 'عنوان موقعیت شغلی الزامی است.' };
      }
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmJobOpenings: prev.hrmJobOpenings.map((o) =>
          o.id === openingId && o.workspaceId === activeWorkspaceId
            ? {
                ...o,
                ...patch,
                title: patch.title !== undefined ? patch.title.trim() : o.title,
                locationLabel:
                  patch.locationLabel !== undefined ? patch.locationLabel.trim() : o.locationLabel,
                description:
                  patch.description !== undefined ? patch.description.trim() : o.description,
                headcountTarget:
                  patch.headcountTarget !== undefined
                    ? Math.max(1, patch.headcountTarget)
                    : o.headcountTarget,
                updatedAt: now,
              }
            : o
        ),
        hrmActivityHistory: [
          buildActivity(
            'recruitment',
            openingId,
            'job_opening_updated',
            `اطلاعات موقعیت شغلی «${patch.title?.trim() || existing.title}» ویرایش شد.`
          ),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: 'تغییرات موقعیت شغلی ذخیره شد.', tone: 'success' });
      return { ok: true, message: 'تغییرات موقعیت شغلی ذخیره شد.', id: openingId };
    },
    [jobOpenings, activeWorkspaceId, updateRepo, buildActivity, pushToast]
  );

  const addCandidateApplication = useCallback(
    (input: {
      jobOpeningId: string;
      fullName: string;
      email: string;
      phone: string;
      sourceLabel: string;
      currentRoleLabel: string;
      skills: string[];
      sourceFormSubmissionId?: string | null;
      notes?: string;
    }): MutationOutcome => {
      if (!input.fullName.trim() || !input.jobOpeningId) {
        return { ok: false, message: 'نام متقاضی و موقعیت شغلی الزامی است.' };
      }
      const now = todayIso();
      const candId = makeId('cand');
      const appId = makeId('app');
      const candidate: Candidate = {
        id: candId,
        workspaceId: activeWorkspaceId,
        fullName: input.fullName.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        sourceLabel: input.sourceLabel.trim() || 'ثبت مستقیم در ATS',
        currentRoleLabel: input.currentRoleLabel.trim() || 'متقاضی',
        skills: input.skills,
        notes: input.notes?.trim() || '',
        convertedEmployeeId: null,
        createdAt: now,
        updatedAt: now,
      };
      const application: JobApplication = {
        id: appId,
        workspaceId: activeWorkspaceId,
        jobOpeningId: input.jobOpeningId,
        candidateId: candId,
        stage: 'applied',
        sourceFormSubmissionId: input.sourceFormSubmissionId || null,
        assessmentScore: null,
        demoOfferStatus: 'none',
        interviews: [],
        convertedEmployeeId: null,
        appliedAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmCandidates: [candidate, ...prev.hrmCandidates],
        hrmJobApplications: [application, ...prev.hrmJobApplications],
        hrmActivityHistory: [
          buildActivity(
            'recruitment',
            appId,
            'application_created',
            `درخواست استخدامی برای «${candidate.fullName}» ثبت شد (جدا از CRM و حساب کاربری).`
          ),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: `متقاضی «${candidate.fullName}» به قیف استخدام اضافه شد.`, tone: 'success' });
      return { ok: true, message: 'متقاضی ثبت شد.', id: appId };
    },
    [activeWorkspaceId, updateRepo, buildActivity, pushToast]
  );

  const updateApplicationStage = useCallback(
    (
      applicationId: string,
      stage: ApplicationStage,
      extra?: {
        assessmentScore?: number | null;
        demoOfferSummary?: string;
        demoOfferStatus?: JobApplication['demoOfferStatus'];
        newInterview?: Omit<ApplicationInterviewNote, 'id'>;
      }
    ): MutationOutcome => {
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmJobApplications: prev.hrmJobApplications.map((a) => {
          if (a.id !== applicationId || a.workspaceId !== activeWorkspaceId) return a;
          return {
            ...a,
            stage,
            assessmentScore:
              extra?.assessmentScore !== undefined ? extra.assessmentScore : a.assessmentScore,
            demoOfferSummary:
              extra?.demoOfferSummary !== undefined ? extra.demoOfferSummary : a.demoOfferSummary,
            demoOfferStatus:
              extra?.demoOfferStatus !== undefined ? extra.demoOfferStatus : a.demoOfferStatus,
            interviews: extra?.newInterview
              ? [...a.interviews, { ...extra.newInterview, id: makeId('int') }]
              : a.interviews,
            updatedAt: now,
          };
        }),
        hrmActivityHistory: [
          buildActivity('recruitment', applicationId, 'application_stage_updated', `مرحله درخواست استخدام به ${stage} تغییر یافت.`),
          ...prev.hrmActivityHistory,
        ],
      }));
      return { ok: true, message: 'مرحله درخواست به‌روزرسانی شد.' };
    },
    [activeWorkspaceId, updateRepo, buildActivity]
  );

  const convertCandidateToEmployee = useCallback(
    (applicationId: string, options?: { employeeCode?: string; startDate?: string }): MutationOutcome => {
      const application = jobApplications.find((a) => a.id === applicationId);
      if (!application) return { ok: false, message: 'درخواست استخدام یافت نشد.' };
      const candidate = candidates.find((c) => c.id === application.candidateId);
      if (!candidate) return { ok: false, message: 'پرونده نامزد یافت نشد.' };
      const opening = jobOpenings.find((o) => o.id === application.jobOpeningId);

      const now = todayIso();
      const outcome = buildCandidateToEmployeeConversion({
        workspaceId: activeWorkspaceId,
        candidate,
        application,
        opening,
        existingEmployees: repo.hrmEmployees,
        employeeCode: options?.employeeCode,
        startDate: options?.startDate ?? now,
        actorName,
        newEmployeeId: makeId('emp'),
        newHistoryId: makeId('hist'),
        nowIso: now,
      });

      if (!outcome.ok || !outcome.employee) {
        pushToast({ title: outcome.reason ?? 'تبدیل نامزد به کارمند ناموفق بود.', tone: 'warning' });
        return { ok: false, message: outcome.reason ?? 'تبدیل ناموفق بود.' };
      }

      if (outcome.alreadyConverted) {
        pushToast({
          title: `این نامزد قبلاً به پرونده ${outcome.employee.employeeCode} تبدیل شده است (بدون ایجاد رکورد تکراری).`,
          tone: 'info',
        });
        return { ok: true, message: 'نامزد قبلاً تبدیل شده بود.', id: outcome.employee.id };
      }

      const newEmployee = outcome.employee;
      const newHist = outcome.historyEvent!;
      const defaultTemplate = onboardingTemplates.find((t) => t.kind === 'onboarding') ?? null;
      const onboardingProc: OnboardingProcess = {
        id: makeId('proc'),
        workspaceId: activeWorkspaceId,
        employeeId: newEmployee.id,
        kind: 'onboarding',
        templateId: defaultTemplate?.id ?? null,
        title: `فرآیند آغاز همکاری ${newEmployee.fullName}`,
        status: 'in_progress',
        startDate: newEmployee.startDate,
        targetEndDate: newEmployee.startDate,
        steps: defaultTemplate
          ? defaultTemplate.steps.map((s) => ({
              id: makeId('ps'),
              title: s.title,
              category: s.category,
              assignedActorName: actorName,
              dueDate: newEmployee.startDate,
              status: 'pending',
              linkedFormId: s.linkedFormId ?? null,
              linkedTaskRef: s.linkedTaskRef ?? null,
            }))
          : [
              {
                id: makeId('ps'),
                title: 'تکمیل اطلاعات اولیه و آشنایی با سیاست‌های فضای کاری (بدون اعطای خودکار نقش)',
                category: 'hr',
                assignedActorName: actorName,
                dueDate: newEmployee.startDate,
                status: 'pending',
              },
            ],
        createdAt: now,
        updatedAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        hrmEmployees: [newEmployee, ...prev.hrmEmployees],
        hrmEmploymentHistory: [newHist, ...prev.hrmEmploymentHistory],
        hrmOnboardingProcesses: [onboardingProc, ...prev.hrmOnboardingProcesses],
        hrmCandidates: prev.hrmCandidates.map((c) =>
          c.id === candidate.id ? { ...c, convertedEmployeeId: newEmployee.id, updatedAt: now } : c
        ),
        hrmJobApplications: prev.hrmJobApplications.map((a) =>
          a.id === application.id
            ? { ...a, stage: 'hired', convertedEmployeeId: newEmployee.id, updatedAt: now }
            : a
        ),
        hrmActivityHistory: [
          buildActivity(
            'recruitment',
            newEmployee.id,
            'candidate_converted',
            `نامزد «${candidate.fullName}» به پرونده کارمند (${newEmployee.employeeCode}) تبدیل شد — بدون ایجاد خودکار حساب کاربری تدبیر.`
          ),
          ...prev.hrmActivityHistory,
        ],
      }));

      pushToast({
        title: `«${candidate.fullName}» با کد ${newEmployee.employeeCode} به کارمند (پیش از شروع) تبدیل شد.`,
        tone: 'success',
      });
      return { ok: true, message: 'تبدیل با موفقیت انجام شد.', id: newEmployee.id };
    },
    [
      jobApplications,
      candidates,
      jobOpenings,
      activeWorkspaceId,
      repo.hrmEmployees,
      actorName,
      onboardingTemplates,
      updateRepo,
      buildActivity,
      pushToast,
    ]
  );

  /* ==================== 4. Onboarding & Offboarding ==================== */

  const startOnboardingOrOffboarding = useCallback(
    (input: {
      employeeId: string;
      kind: ProcessKind;
      templateId: string | null;
      title: string;
      targetEndDate: string;
      exitReason?: string;
    }): MutationOutcome => {
      const emp = employees.find((e) => e.id === input.employeeId);
      if (!emp) return { ok: false, message: 'کارمند انتخاب‌شده یافت نشد.' };
      const tpl = onboardingTemplates.find((t) => t.id === input.templateId) ?? null;
      const now = todayIso();
      const id = makeId('proc');
      const steps: OnboardingProcessStep[] = tpl
        ? tpl.steps.map((s) => ({
            id: makeId('ps'),
            title: s.title,
            category: s.category,
            assignedActorName: actorName,
            dueDate: input.targetEndDate || now,
            status: 'pending',
            linkedFormId: s.linkedFormId ?? null,
            linkedTaskRef: s.linkedTaskRef ?? null,
          }))
        : [
            {
              id: makeId('ps'),
              title:
                input.kind === 'onboarding'
                  ? 'آشنایی با فضای کاری و تکمیل مدارک'
                  : 'تحویل وظایف، عودت تجهیزات و ثبت درخواست لغو دسترسی (بدون حذف حساب کاربری)',
              category: input.kind === 'onboarding' ? 'hr' : 'handover',
              assignedActorName: actorName,
              dueDate: input.targetEndDate || now,
              status: 'pending',
            },
          ];

      const proc: OnboardingProcess = {
        id,
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        kind: input.kind,
        templateId: tpl?.id ?? null,
        title: input.title.trim() || `${input.kind === 'onboarding' ? 'آغاز همکاری' : 'خاتمه همکاری'} ${emp.fullName}`,
        status: 'in_progress',
        startDate: now,
        targetEndDate: input.targetEndDate || now,
        exitReason: input.kind === 'offboarding' ? input.exitReason?.trim() || 'خاتمه همکاری برنامه‌ریزی‌شده' : null,
        accessRevocationRequested: input.kind === 'offboarding',
        assetReturnVerified: false,
        steps,
        createdAt: now,
        updatedAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        hrmOnboardingProcesses: [proc, ...prev.hrmOnboardingProcesses],
        hrmActivityHistory: [
          buildActivity(
            input.kind,
            id,
            `${input.kind}_started`,
            `فرآیند ${input.kind === 'onboarding' ? 'آغاز همکاری' : 'خاتمه همکاری'} برای «${emp.fullName}» آغاز شد.`
          ),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: `فرآیند «${proc.title}» ثبت شد.`, tone: 'success' });
      return { ok: true, message: 'فرآیند آغاز شد.', id };
    },
    [employees, onboardingTemplates, actorName, activeWorkspaceId, updateRepo, buildActivity, pushToast]
  );

  const toggleProcessStep = useCallback(
    (processId: string, stepId: string): MutationOutcome => {
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmOnboardingProcesses: prev.hrmOnboardingProcesses.map((proc) => {
          if (proc.id !== processId || proc.workspaceId !== activeWorkspaceId) return proc;
          const nextSteps = proc.steps.map((s) =>
            s.id === stepId
              ? {
                  ...s,
                  status: (s.status === 'completed' ? 'pending' : 'completed') as OnboardingProcessStep['status'],
                  completedAt: s.status === 'completed' ? null : now,
                }
              : s
          );
          const allDone = nextSteps.length > 0 && nextSteps.every((s) => s.status === 'completed' || s.status === 'skipped');
          return {
            ...proc,
            steps: nextSteps,
            status: allDone ? 'completed' : 'in_progress',
            updatedAt: now,
          };
        }),
      }));
      return { ok: true, message: 'وضعیت گام به‌روز شد.' };
    },
    [activeWorkspaceId, updateRepo]
  );

  const completeOffboardingAndTerminate = useCallback(
    (processId: string): MutationOutcome => {
      const proc = onboardingProcesses.find((p) => p.id === processId && p.kind === 'offboarding');
      if (!proc) return { ok: false, message: 'فرآیند خاتمه همکاری یافت نشد.' };
      const emp = employees.find((e) => e.id === proc.employeeId);
      if (!emp) return { ok: false, message: 'پرونده کارمند یافت نشد.' };

      const now = todayIso();
      const histEvent: EmploymentHistoryEvent = {
        id: makeId('hist'),
        workspaceId: activeWorkspaceId,
        employeeId: emp.id,
        eventType: 'termination',
        effectiveDate: now,
        summary: `خاتمه همکاری تکمیل شد (${proc.exitReason ?? 'پایان همکاری'}) — تاریخچه حفظ و حساب کاربری تدبیر حذف نشد.`,
        previousValue: emp.status,
        newValue: 'terminated',
        actorName,
        createdAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        hrmOnboardingProcesses: prev.hrmOnboardingProcesses.map((p) =>
          p.id === processId
            ? {
                ...p,
                status: 'completed',
                accessRevocationRequested: true,
                assetReturnVerified: true,
                steps: p.steps.map((s) => ({ ...s, status: 'completed', completedAt: s.completedAt ?? now })),
                updatedAt: now,
              }
            : p
        ),
        hrmEmployees: prev.hrmEmployees.map((e) =>
          e.id === emp.id
            ? {
                ...e,
                status: 'terminated',
                terminationDate: now,
                terminationReason: proc.exitReason ?? 'خاتمه همکاری',
                updatedAt: now,
              }
            : e
        ),
        hrmEmploymentHistory: [histEvent, ...prev.hrmEmploymentHistory],
        hrmActivityHistory: [
          buildActivity(
            'offboarding',
            emp.id,
            'employee_terminated',
            `خاتمه همکاری «${emp.fullName}» ثبت شد. سوابق و اسناد محفوظ بوده و حساب کاربری تدبیر حذف نشده است.`
          ),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({
        title: `خاتمه همکاری «${emp.fullName}» ثبت شد (تاریخچه محفوظ و حساب کاربری دست‌نخورده).`,
        tone: 'info',
      });
      return { ok: true, message: 'خاتمه همکاری ثبت شد.' };
    },
    [onboardingProcesses, employees, activeWorkspaceId, actorName, updateRepo, buildActivity, pushToast]
  );

  /* ==================== 5. Contracts ==================== */

  const createOrRenewContract = useCallback(
    (input: {
      employeeId: string;
      title: string;
      employmentType: EmploymentType;
      startDate: string;
      endDate: string | null;
      weeklyHours: number;
      fictionalCompensationSummary: string;
      renewedFromContractId?: string | null;
    }): MutationOutcome => {
      if (!input.employeeId || !input.title.trim()) {
        return { ok: false, message: 'کارمند و عنوان قرارداد الزامی است.' };
      }
      const now = todayIso();
      const id = makeId('ctr');
      const ctr: EmploymentContract = {
        id,
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        contractNumber: `CNT-${contracts.length + 1405}`,
        title: input.title.trim(),
        employmentType: input.employmentType,
        status: 'draft',
        startDate: input.startDate || now,
        endDate: input.endDate || null,
        probationDays: input.renewedFromContractId ? 0 : 90,
        weeklyHours: Math.max(1, input.weeklyHours || 40),
        workLocationLabel: employees.find((e) => e.id === input.employeeId)?.locationLabel ?? 'تهران',
        fictionalCompensationSummary:
          input.fictionalCompensationSummary.trim() ||
          'خلاصه نمایشی جبران خدمات (فاقد محاسبه حقوق، بیمه و مالیات)',
        renewedFromContractId: input.renewedFromContractId ?? null,
        acknowledgementNote: 'سند نمایشی داخلی — امضای الکترونیک دارای اعتبار قانونی نیست.',
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmContracts: [ctr, ...prev.hrmContracts],
        hrmActivityHistory: [
          buildActivity(
            'contract',
            id,
            input.renewedFromContractId ? 'contract_renewed' : 'contract_created',
            `${input.renewedFromContractId ? 'تمدید' : 'ایجاد'} قرارداد «${ctr.title}» (${ctr.contractNumber}).`
          ),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: `قرارداد «${ctr.title}» ثبت شد.`, tone: 'success' });
      return { ok: true, message: 'قرارداد ثبت شد.', id };
    },
    [activeWorkspaceId, contracts.length, employees, updateRepo, buildActivity, pushToast]
  );

  const updateContract = useCallback(
    (
      contractId: string,
      patch: Partial<
        Pick<
          EmploymentContract,
          | 'title'
          | 'employmentType'
          | 'startDate'
          | 'endDate'
          | 'probationDays'
          | 'weeklyHours'
          | 'workLocationLabel'
          | 'fictionalCompensationSummary'
          | 'acknowledgementNote'
        >
      >
    ): MutationOutcome => {
      const existing = contracts.find((c) => c.id === contractId);
      if (!existing) return { ok: false, message: 'قرارداد یافت نشد.' };
      if (patch.title !== undefined && !patch.title.trim()) {
        return { ok: false, message: 'عنوان قرارداد الزامی است.' };
      }
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmContracts: prev.hrmContracts.map((c) =>
          c.id === contractId && c.workspaceId === activeWorkspaceId
            ? {
                ...c,
                ...patch,
                title: patch.title !== undefined ? patch.title.trim() : c.title,
                weeklyHours:
                  patch.weeklyHours !== undefined ? Math.max(1, patch.weeklyHours) : c.weeklyHours,
                probationDays:
                  patch.probationDays !== undefined
                    ? Math.max(0, patch.probationDays)
                    : c.probationDays,
                updatedAt: now,
              }
            : c
        ),
        hrmActivityHistory: [
          buildActivity(
            'contract',
            contractId,
            'contract_updated',
            `مفاد قرارداد ${existing.contractNumber} («${patch.title?.trim() || existing.title}») ویرایش شد.`
          ),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: `قرارداد «${patch.title?.trim() || existing.title}» ذخیره شد.`, tone: 'success' });
      return { ok: true, message: 'تغییرات قرارداد ذخیره شد.', id: contractId };
    },
    [contracts, activeWorkspaceId, updateRepo, buildActivity, pushToast]
  );

  const transitionContractStatus = useCallback(
    (contractId: string, nextStatus: ContractStatus): MutationOutcome => {
      const existing = contracts.find((c) => c.id === contractId);
      if (!existing) return { ok: false, message: 'قرارداد یافت نشد.' };
      if (!canTransitionContractStatus(existing.status, nextStatus)) {
        return { ok: false, message: `انتقال وضعیت قرارداد از ${existing.status} به ${nextStatus} مجاز نیست.` };
      }
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmContracts: prev.hrmContracts.map((c) =>
          c.id === contractId ? { ...c, status: nextStatus, updatedAt: now } : c
        ),
        hrmActivityHistory: [
          buildActivity('contract', contractId, 'contract_status_changed', `وضعیت قرارداد ${existing.contractNumber} به ${nextStatus} تغییر یافت.`),
          ...prev.hrmActivityHistory,
        ],
      }));
      return { ok: true, message: 'وضعیت قرارداد به‌روز شد.' };
    },
    [contracts, updateRepo, buildActivity]
  );

  /* ==================== 6. Work Schedules, Attendance & Timesheets ==================== */

  const assignScheduleToEmployee = useCallback(
    (input: {
      employeeId: string;
      scheduleId: string;
      effectiveFrom: string;
      effectiveTo: string | null;
    }): MutationOutcome => {
      const check = validateScheduleAssignment({
        assignments: repo.hrmScheduleAssignments,
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        effectiveFrom: input.effectiveFrom,
        effectiveTo: input.effectiveTo,
      });
      if (!check.ok) {
        pushToast({ title: check.reason ?? 'تداخل در برنامه کاری وجود دارد.', tone: 'warning' });
        return { ok: false, message: check.reason ?? 'تداخل در برنامه کاری.' };
      }
      const now = todayIso();
      const id = makeId('scha');
      updateRepo((prev) => ({
        ...prev,
        hrmScheduleAssignments: [
          {
            id,
            workspaceId: activeWorkspaceId,
            employeeId: input.employeeId,
            scheduleId: input.scheduleId,
            effectiveFrom: input.effectiveFrom,
            effectiveTo: input.effectiveTo || null,
            assignedByName: actorName,
            createdAt: now,
          },
          ...prev.hrmScheduleAssignments,
        ],
        hrmActivityHistory: [
          buildActivity('schedule', id, 'schedule_assigned', `برنامه کاری جدید از ${input.effectiveFrom} تخصیص یافت.`),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: 'برنامه کاری به کارمند تخصیص یافت.', tone: 'success' });
      return { ok: true, message: 'برنامه کاری تخصیص یافت.', id };
    },
    [repo.hrmScheduleAssignments, activeWorkspaceId, actorName, updateRepo, buildActivity, pushToast]
  );

  const recordAttendance = useCallback(
    (input: {
      employeeId: string;
      date: string;
      checkInTime: string | null;
      checkOutTime: string | null;
      checkOutNextDay?: boolean;
      breakMinutes: number;
      source: AttendanceRecord['source'];
      notes?: string;
    }): MutationOutcome => {
      const activeAssignment = scheduleAssignments.find(
        (a) =>
          a.employeeId === input.employeeId &&
          a.effectiveFrom <= input.date &&
          (a.effectiveTo === null || a.effectiveTo >= input.date)
      );
      const schedule = workSchedules.find((s) => s.id === activeAssignment?.scheduleId) ?? workSchedules[0] ?? null;

      const computed = computeAttendanceMetrics({
        checkInTime: input.checkInTime,
        checkOutTime: input.checkOutTime,
        checkOutNextDay: input.checkOutNextDay,
        breakMinutes: input.breakMinutes,
        schedule,
      });

      const now = todayIso();
      const id = makeId('att');
      const rec: AttendanceRecord = {
        id,
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        date: input.date,
        scheduleId: schedule?.id ?? null,
        checkInTime: input.checkInTime,
        checkOutTime: input.checkOutTime,
        checkOutNextDay: computed.checkOutNextDay,
        breakMinutes: Math.max(0, input.breakMinutes || 0),
        workedMinutes: computed.workedMinutes,
        lateMinutes: computed.lateMinutes,
        earlyDepartureMinutes: computed.earlyDepartureMinutes,
        status: computed.status,
        source: input.source,
        correctionStatus: 'none',
        notes: input.notes?.trim() || undefined,
        updatedAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        hrmAttendanceRecords: [rec, ...prev.hrmAttendanceRecords],
        hrmActivityHistory: [
          buildActivity(
            'attendance',
            id,
            'attendance_recorded',
            `رکورد حضور تاریخ ${input.date} ثبت شد (${computed.workedMinutes} دقیقه کارکرد).`
          ),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: 'رکورد حضور و تردد ثبت شد.', tone: 'success' });
      return { ok: true, message: 'حضور ثبت شد.', id };
    },
    [scheduleAssignments, workSchedules, activeWorkspaceId, updateRepo, buildActivity, pushToast]
  );

  const reviewAttendanceCorrection = useCallback(
    (attendanceId: string, decision: 'approved' | 'rejected'): MutationOutcome => {
      const rec = attendanceRecords.find((a) => a.id === attendanceId);
      if (!rec) return { ok: false, message: 'رکورد حضور یافت نشد.' };
      const schedule = workSchedules.find((s) => s.id === rec.scheduleId) ?? null;
      const now = todayIso();

      updateRepo((prev) => ({
        ...prev,
        hrmAttendanceRecords: prev.hrmAttendanceRecords.map((a) => {
          if (a.id !== attendanceId) return a;
          if (decision === 'rejected') {
            return { ...a, correctionStatus: 'rejected', reviewedByName: actorName, updatedAt: now };
          }
          const nextIn = a.requestedCheckInTime ?? a.checkInTime;
          const nextOut = a.requestedCheckOutTime ?? a.checkOutTime;
          const computed = computeAttendanceMetrics({
            checkInTime: nextIn,
            checkOutTime: nextOut,
            breakMinutes: a.breakMinutes,
            schedule,
          });
          return {
            ...a,
            checkInTime: nextIn,
            checkOutTime: nextOut,
            workedMinutes: computed.workedMinutes,
            lateMinutes: computed.lateMinutes,
            earlyDepartureMinutes: computed.earlyDepartureMinutes,
            status: computed.status,
            checkOutNextDay: computed.checkOutNextDay,
            correctionStatus: 'approved',
            reviewedByName: actorName,
            updatedAt: now,
          };
        }),
        hrmActivityHistory: [
          buildActivity(
            'attendance',
            attendanceId,
            `correction_${decision}`,
            `درخواست اصلاح تردد تاریخ ${rec.date} ${decision === 'approved' ? 'تأیید' : 'رد'} شد.`
          ),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({
        title: `درخواست اصلاح تردد ${decision === 'approved' ? 'تأیید و بازمحاسبه' : 'رد'} شد.`,
        tone: decision === 'approved' ? 'success' : 'info',
      });
      return { ok: true, message: 'نتیجه بررسی ثبت شد.' };
    },
    [attendanceRecords, workSchedules, actorName, updateRepo, buildActivity, pushToast]
  );

  const addTimesheetEntry = useCallback(
    (input: {
      employeeId: string;
      date: string;
      projectRef: string;
      taskRef: string | null;
      durationMinutes: number;
      billableFlag: boolean;
      summary: string;
      status?: TimesheetStatus;
    }): MutationOutcome => {
      const check = validateTimesheetEntry(input);
      if (!check.ok) {
        pushToast({ title: check.reason ?? 'اطلاعات تایم‌شیت معتبر نیست.', tone: 'warning' });
        return { ok: false, message: check.reason ?? 'نامعتبر' };
      }
      const now = todayIso();
      const id = makeId('ts');
      const entry: TimesheetEntry = {
        id,
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        date: input.date,
        projectRef: input.projectRef.trim(),
        taskRef: input.taskRef?.trim() || null,
        durationMinutes: Math.round(input.durationMinutes),
        billableFlag: input.billableFlag,
        summary: input.summary.trim(),
        status: input.status ?? 'submitted',
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmTimesheetEntries: [entry, ...prev.hrmTimesheetEntries],
        hrmActivityHistory: [
          buildActivity('timesheet', id, 'timesheet_added', `تایم‌شیت پروژه «${entry.projectRef}» (${entry.durationMinutes} دقیقه) ثبت شد.`),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: 'رکورد تایم‌شیت ثبت شد.', tone: 'success' });
      return { ok: true, message: 'تایم‌شیت ثبت شد.', id };
    },
    [activeWorkspaceId, updateRepo, buildActivity, pushToast]
  );

  const reviewTimesheetEntry = useCallback(
    (timesheetId: string, status: TimesheetStatus): MutationOutcome => {
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmTimesheetEntries: prev.hrmTimesheetEntries.map((t) =>
          t.id === timesheetId && t.workspaceId === activeWorkspaceId
            ? { ...t, status, reviewerName: actorName, updatedAt: now }
            : t
        ),
      }));
      return { ok: true, message: 'وضعیت تایم‌شیت به‌روز شد.' };
    },
    [activeWorkspaceId, actorName, updateRepo]
  );

  /* ==================== 7. Leave Management & Holidays ==================== */

  const submitLeaveRequest = useCallback(
    (input: {
      employeeId: string;
      leaveTypeId: string;
      startDate: string;
      endDate: string;
      reasonNote: string;
    }): MutationOutcome => {
      const leaveType = leaveTypes.find((lt) => lt.id === input.leaveTypeId);
      const year = Number(input.startDate.slice(0, 4)) || 2026;
      const balance = leaveBalances.find(
        (b) => b.employeeId === input.employeeId && b.leaveTypeId === input.leaveTypeId && b.year === year
      );
      const validation = validateLeaveRequest({
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        leaveType,
        balance,
        existingRequests: repo.hrmLeaveRequests,
        holidays: repo.hrmHolidays,
        startDate: input.startDate,
        endDate: input.endDate,
      });

      if (!validation.ok) {
        pushToast({ title: validation.reason ?? 'درخواست مرخصی معتبر نیست.', tone: 'warning' });
        return { ok: false, message: validation.reason ?? 'درخواست معتبر نیست.' };
      }

      const now = todayIso();
      const id = makeId('lr');
      const req: LeaveRequest = {
        id,
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        leaveTypeId: input.leaveTypeId,
        startDate: input.startDate,
        endDate: input.endDate,
        requestedWorkingDays: validation.requestedWorkingDays,
        excludedHolidayDates: validation.excludedHolidayDates,
        reasonNote: input.reasonNote.trim() || 'درخواست مرخصی',
        status: 'submitted',
        submittedAt: now,
        decidedAt: null,
        createdAt: now,
        updatedAt: now,
      };

      updateRepo((prev) => ({
        ...prev,
        hrmLeaveRequests: [req, ...prev.hrmLeaveRequests],
        hrmActivityHistory: [
          buildActivity(
            'leave',
            id,
            'leave_submitted',
            `درخواست مرخصی (${validation.requestedWorkingDays} روز کاری) ارسال شد؛ تا پیش از تأیید از مانده کسر نمی‌شود.`
          ),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({
        title: `درخواست مرخصی برای ${validation.requestedWorkingDays} روز کاری ارسال شد.`,
        tone: 'success',
      });
      return { ok: true, message: 'درخواست مرخصی ارسال شد.', id };
    },
    [leaveTypes, leaveBalances, activeWorkspaceId, repo.hrmLeaveRequests, repo.hrmHolidays, updateRepo, buildActivity, pushToast]
  );

  const decideLeaveRequest = useCallback(
    (leaveRequestId: string, nextStatus: 'approved' | 'rejected' | 'cancelled', reviewNote?: string): MutationOutcome => {
      const existing = leaveRequests.find((r) => r.id === leaveRequestId);
      if (!existing) return { ok: false, message: 'درخواست مرخصی یافت نشد.' };
      if (!canTransitionLeaveStatus(existing.status, nextStatus)) {
        return { ok: false, message: 'تغییر وضعیت درخواستی برای این مرخصی مجاز نیست.' };
      }

      // Re-validate balance strictly before approving
      if (nextStatus === 'approved') {
        const leaveType = leaveTypes.find((lt) => lt.id === existing.leaveTypeId);
        const year = Number(existing.startDate.slice(0, 4)) || 2026;
        const balance = leaveBalances.find(
          (b) => b.employeeId === existing.employeeId && b.leaveTypeId === existing.leaveTypeId && b.year === year
        );
        const effective = computeEffectiveLeaveBalance({
          balance,
          leaveType,
          requests: repo.hrmLeaveRequests,
          workspaceId: activeWorkspaceId,
          employeeId: existing.employeeId,
          leaveTypeId: existing.leaveTypeId,
          year,
        });
        if (leaveType && !leaveType.allowNegativeBalance && existing.requestedWorkingDays > effective.remainingDays) {
          return { ok: false, message: 'مانده مرخصی در لحظه تأیید کافی نیست.' };
        }
      }

      const now = todayIso();
      updateRepo((prev) => {
        // When approved, reflect approved leave onto attendance expectations & non-medical absences
        let nextAttendance = prev.hrmAttendanceRecords;
        let nextAbsences = prev.hrmAbsences;

        if (nextStatus === 'approved') {
          const holidaySet = new Set(holidays.map((h) => h.date));
          const leaveDates = enumerateIsoDates(existing.startDate, existing.endDate).filter(
            (d) => !holidaySet.has(d)
          );
          const addedAttendance: AttendanceRecord[] = leaveDates
            .filter(
              (d) =>
                !nextAttendance.some(
                  (a) => a.workspaceId === activeWorkspaceId && a.employeeId === existing.employeeId && a.date === d
                )
            )
            .map((d) => ({
              id: makeId('att'),
              workspaceId: activeWorkspaceId,
              employeeId: existing.employeeId,
              date: d,
              scheduleId: null,
              checkInTime: null,
              checkOutTime: null,
              breakMinutes: 0,
              workedMinutes: 0,
              lateMinutes: 0,
              earlyDepartureMinutes: 0,
              status: 'on_leave',
              source: 'leave_sync',
              correctionStatus: 'none',
              notes: 'همگام‌سازی خودکار با مرخصی تأییدشده',
              updatedAt: now,
            }));

          const addedAbsences = leaveDates.map((d) => ({
            id: makeId('abs'),
            workspaceId: activeWorkspaceId,
            employeeId: existing.employeeId,
            date: d,
            category: 'approved_leave' as const,
            linkedLeaveRequestId: existing.id,
            note: 'مرخصی تأییدشده (ثبت غیرپزشکی)',
            createdAt: now,
          }));

          nextAttendance = [...addedAttendance, ...nextAttendance];
          nextAbsences = [...addedAbsences, ...nextAbsences];
        }

        return {
          ...prev,
          hrmLeaveRequests: prev.hrmLeaveRequests.map((r) =>
            r.id === leaveRequestId
              ? {
                  ...r,
                  status: nextStatus,
                  reviewerName: actorName,
                  reviewNote: reviewNote?.trim() || r.reviewNote,
                  decidedAt: now,
                  updatedAt: now,
                }
              : r
          ),
          hrmAttendanceRecords: nextAttendance,
          hrmAbsences: nextAbsences,
          hrmActivityHistory: [
            buildActivity(
              'leave',
              leaveRequestId,
              `leave_${nextStatus}`,
              `درخواست مرخصی (${existing.startDate} تا ${existing.endDate}) ${nextStatus === 'approved' ? 'تأیید و از مانده کسر' : nextStatus === 'rejected' ? 'رد' : 'لغو'} شد.`
            ),
            ...prev.hrmActivityHistory,
          ],
        };
      });

      pushToast({
        title: `درخواست مرخصی ${nextStatus === 'approved' ? 'تأیید' : nextStatus === 'rejected' ? 'رد' : 'لغو'} شد.`,
        tone: nextStatus === 'approved' ? 'success' : 'info',
      });
      return { ok: true, message: 'تصمیم مرخصی ثبت شد.' };
    },
    [
      leaveRequests,
      leaveTypes,
      leaveBalances,
      repo.hrmLeaveRequests,
      activeWorkspaceId,
      holidays,
      actorName,
      updateRepo,
      buildActivity,
      pushToast,
    ]
  );

  const addHoliday = useCallback(
    (input: { date: string; title: string; category: HolidayRecord['category'] }): MutationOutcome => {
      if (!input.date || !input.title.trim()) {
        return { ok: false, message: 'تاریخ و عنوان روز تعطیل الزامی است.' };
      }
      const id = makeId('hol');
      const year = Number(input.date.slice(0, 4)) || 2026;
      updateRepo((prev) => ({
        ...prev,
        hrmHolidays: [
          ...prev.hrmHolidays,
          { id, workspaceId: activeWorkspaceId, date: input.date, title: input.title.trim(), category: input.category, year },
        ],
      }));
      pushToast({ title: `تعطیل «${input.title.trim()}» به تقویم فضای کاری اضافه شد.`, tone: 'success' });
      return { ok: true, message: 'تعطیل ثبت شد.', id };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  /* ==================== 8. Performance Reviews, Goals, Skills & Trainings ==================== */

  const savePerformanceReview = useCallback(
    (input: {
      reviewId?: string;
      cycleId: string;
      employeeId: string;
      scores: ReviewScoreItem[];
      selfSummary: string;
      managerSummary: string;
      developmentPlanNote: string;
      status: PerformanceReviewStatus;
    }): MutationOutcome => {
      const cycle = reviewCycles.find((c) => c.id === input.cycleId);
      if (!cycle) return { ok: false, message: 'چرخه ارزیابی یافت نشد.' };
      const weighted = computeWeightedReviewScore(cycle.criteria, input.scores);
      const now = todayIso();

      const existingReviewId = input.reviewId;
      if (existingReviewId) {
        updateRepo((prev) => ({
          ...prev,
          hrmPerformanceReviews: prev.hrmPerformanceReviews.map((r) =>
            r.id === existingReviewId
              ? {
                  ...r,
                  scores: input.scores,
                  weightedScorePercent: weighted,
                  selfSummary: input.selfSummary,
                  managerSummary: input.managerSummary,
                  developmentPlanNote: input.developmentPlanNote,
                  status: input.status,
                  finalizedAt: input.status === 'finalized' || input.status === 'released' ? r.finalizedAt ?? now : r.finalizedAt,
                  releasedAt: input.status === 'released' ? now : r.releasedAt,
                  updatedAt: now,
                }
              : r
          ),
          hrmActivityHistory: [
            buildActivity(
              'performance',
              existingReviewId,
              `review_${input.status}`,
              `ارزیابی عملکرد به‌روزرسانی شد (امتیاز وزنی: ${weighted ?? '—'}٪).`
            ),
            ...prev.hrmActivityHistory,
          ],
        }));
        pushToast({ title: 'ارزیابی عملکرد ذخیره شد.', tone: 'success' });
        return { ok: true, message: 'ارزیابی ذخیره شد.', id: existingReviewId };
      }

      const id = makeId('rev');
      const review: PerformanceReview = {
        id,
        workspaceId: activeWorkspaceId,
        cycleId: input.cycleId,
        employeeId: input.employeeId,
        reviewerEmployeeId: null,
        reviewerName: actorName,
        status: input.status,
        scores: input.scores,
        weightedScorePercent: weighted,
        selfSummary: input.selfSummary,
        managerSummary: input.managerSummary,
        developmentPlanNote: input.developmentPlanNote,
        finalizedAt: input.status === 'finalized' || input.status === 'released' ? now : null,
        releasedAt: input.status === 'released' ? now : null,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmPerformanceReviews: [review, ...prev.hrmPerformanceReviews],
        hrmActivityHistory: [
          buildActivity('performance', id, 'review_created', `ارزیابی عملکرد جدید ثبت شد (امتیاز وزنی: ${weighted ?? '—'}٪).`),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: 'ارزیابی عملکرد جدید ثبت شد.', tone: 'success' });
      return { ok: true, message: 'ارزیابی ثبت شد.', id };
    },
    [reviewCycles, activeWorkspaceId, actorName, updateRepo, buildActivity, pushToast]
  );

  const addEmployeeGoal = useCallback(
    (input: {
      employeeId: string;
      title: string;
      description: string;
      periodLabel: string;
      progressPercent: number;
      linkedWorkspaceGoalRef: string | null;
      dueDate: string;
    }): MutationOutcome => {
      if (!input.title.trim() || !input.employeeId) {
        return { ok: false, message: 'عنوان هدف و کارمند الزامی است.' };
      }
      const now = todayIso();
      const id = makeId('egoal');
      const pct = Math.min(100, Math.max(0, Math.round(input.progressPercent || 0)));
      const goal: EmployeeGoal = {
        id,
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        title: input.title.trim(),
        description: input.description.trim(),
        periodLabel: input.periodLabel.trim() || 'فصل جاری',
        progressPercent: pct,
        status: pct >= 100 ? 'completed' : pct > 0 ? 'on_track' : 'not_started',
        linkedWorkspaceGoalRef: input.linkedWorkspaceGoalRef?.trim() || null,
        dueDate: input.dueDate || now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmEmployeeGoals: [goal, ...prev.hrmEmployeeGoals],
      }));
      pushToast({ title: `هدف «${goal.title}» ثبت شد.`, tone: 'success' });
      return { ok: true, message: 'هدف ثبت شد.', id };
    },
    [activeWorkspaceId, updateRepo, pushToast]
  );

  const addEmployeeSkillOrTraining = useCallback(
    (
      kind: 'skill' | 'training',
      payload:
        | { employeeId: string; skillName: string; category: string; level: ProficiencyLevel }
        | {
            employeeId: string;
            title: string;
            providerLabel: string;
            completedAt: string | null;
            expiresAt: string | null;
            futureLmsCourseRef?: string | null;
          }
    ): MutationOutcome => {
      const now = todayIso();
      if (kind === 'skill' && 'skillName' in payload) {
        let skill = skills.find(
          (s) => s.name.trim().toLowerCase() === payload.skillName.trim().toLowerCase()
        );
        const newSkills: SkillDefinition[] = [];
        if (!skill) {
          skill = {
            id: makeId('sk'),
            workspaceId: activeWorkspaceId,
            name: payload.skillName.trim(),
            category: payload.category.trim() || 'عمومی',
          };
          newSkills.push(skill);
        }
        const rec: EmployeeSkillRecord = {
          id: makeId('esk'),
          workspaceId: activeWorkspaceId,
          employeeId: payload.employeeId,
          skillId: skill.id,
          level: payload.level,
          verifiedByName: actorName,
          updatedAt: now,
        };
        updateRepo((prev) => ({
          ...prev,
          hrmSkills: [...newSkills, ...prev.hrmSkills],
          hrmEmployeeSkills: [rec, ...prev.hrmEmployeeSkills],
        }));
        pushToast({ title: `مهارت «${skill.name}» به پرونده کارمند افزوده شد.`, tone: 'success' });
        return { ok: true, message: 'مهارت ثبت شد.', id: rec.id };
      }

      if (kind === 'training' && 'title' in payload) {
        const rec: TrainingRecord = {
          id: makeId('trn'),
          workspaceId: activeWorkspaceId,
          employeeId: payload.employeeId,
          title: payload.title.trim(),
          providerLabel: payload.providerLabel.trim() || 'آموزش داخلی',
          completedAt: payload.completedAt || null,
          expiresAt: payload.expiresAt || null,
          status: payload.completedAt ? 'completed' : 'planned',
          futureLmsCourseRef: payload.futureLmsCourseRef?.trim() || null,
        };
        updateRepo((prev) => ({
          ...prev,
          hrmTrainings: [rec, ...prev.hrmTrainings],
        }));
        pushToast({ title: `سابقه آموزش «${rec.title}» ثبت شد.`, tone: 'success' });
        return { ok: true, message: 'آموزش ثبت شد.', id: rec.id };
      }
      return { ok: false, message: 'اطلاعات نامعتبر است.' };
    },
    [skills, activeWorkspaceId, actorName, updateRepo, pushToast]
  );

  /* ==================== 9. Documents & HR Requests ==================== */

  const addEmployeeDocument = useCallback(
    (input: {
      employeeId: string;
      title: string;
      category: EmployeeDocument['category'];
      fileName: string;
      mimeType: string;
      sizeKb: number;
      damAssetRef: string;
      visibility: DocumentVisibility;
      expiresAt: string | null;
    }): MutationOutcome => {
      if (!input.title.trim() || !input.fileName.trim()) {
        return { ok: false, message: 'عنوان سند و نام فایل الزامی است.' };
      }
      const now = todayIso();
      const id = makeId('doc');
      const doc: EmployeeDocument = {
        id,
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        title: input.title.trim(),
        category: input.category,
        fileName: input.fileName.trim(),
        mimeType: input.mimeType || 'application/pdf',
        sizeKb: Math.max(1, Math.round(input.sizeKb || 120)),
        damAssetRef: input.damAssetRef.trim() || `dam://${activeWorkspaceId}/hr/${id}`,
        visibility: input.visibility,
        uploadedByName: actorName,
        uploadedAt: now,
        expiresAt: input.expiresAt || null,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmDocuments: [doc, ...prev.hrmDocuments],
        hrmActivityHistory: [
          buildActivity('document', id, 'document_attached', `متادیتای سند «${doc.title}» (بدون ذخیره باینری در مرورگر) ثبت شد.`),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: `سند «${doc.title}» با مرجع DAM ثبت شد.`, tone: 'success' });
      return { ok: true, message: 'سند ثبت شد.', id };
    },
    [activeWorkspaceId, actorName, updateRepo, buildActivity, pushToast]
  );

  const createHrRequest = useCallback(
    (input: {
      employeeId: string;
      type: HRRequestType;
      title: string;
      details: string;
      priority: HRRequest['priority'];
      linkedFormId?: string | null;
      linkedWorkflowRef?: string | null;
    }): MutationOutcome => {
      if (!input.title.trim() || !input.employeeId) {
        return { ok: false, message: 'کارمند و عنوان درخواست الزامی است.' };
      }
      const now = todayIso();
      const id = makeId('hreq');
      const req: HRRequest = {
        id,
        workspaceId: activeWorkspaceId,
        employeeId: input.employeeId,
        type: input.type,
        title: input.title.trim(),
        details: input.details.trim(),
        status: 'open',
        priority: input.priority,
        linkedFormId: input.linkedFormId || null,
        linkedWorkflowRef: input.linkedWorkflowRef?.trim() || null,
        assignedApproverName: actorName,
        createdAt: now,
        updatedAt: now,
      };
      updateRepo((prev) => ({
        ...prev,
        hrmRequests: [req, ...prev.hrmRequests],
        hrmActivityHistory: [
          buildActivity('request', id, 'request_created', `درخواست منابع انسانی «${req.title}» ثبت شد.`),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: `درخواست «${req.title}» ثبت شد.`, tone: 'success' });
      return { ok: true, message: 'درخواست ثبت شد.', id };
    },
    [activeWorkspaceId, actorName, updateRepo, buildActivity, pushToast]
  );

  const decideHrRequest = useCallback(
    (requestId: string, status: HRRequestStatus, decisionNote?: string): MutationOutcome => {
      const now = todayIso();
      updateRepo((prev) => ({
        ...prev,
        hrmRequests: prev.hrmRequests.map((r) =>
          r.id === requestId && r.workspaceId === activeWorkspaceId
            ? { ...r, status, decisionNote: decisionNote?.trim() || r.decisionNote, updatedAt: now }
            : r
        ),
        hrmActivityHistory: [
          buildActivity('request', requestId, `request_${status}`, `وضعیت درخواست منابع انسانی به ${status} تغییر یافت.`),
          ...prev.hrmActivityHistory,
        ],
      }));
      pushToast({ title: 'وضعیت درخواست به‌روزرسانی شد.', tone: 'info' });
      return { ok: true, message: 'وضعیت درخواست تغییر یافت.' };
    },
    [activeWorkspaceId, updateRepo, buildActivity, pushToast]
  );

  const exportSafeWorkspaceHrmJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      workspaceId: activeWorkspaceId,
      workspaceName: activeWorkspace.name,
      disclaimer: 'Fictional TADBIR HRM prototype export — contains no real identity, payroll, or medical PII.',
      departments,
      positions,
      employees,
      jobOpenings,
      candidates,
      jobApplications,
      contracts,
      workSchedules,
      leaveTypes,
      leaveRequests,
      holidays,
      reviewCycles,
      performanceReviews,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tadbir-hrm-${activeWorkspace.slug}.json`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'خروجی JSON نمایشی منابع انسانی دانلود شد.', tone: 'success' });
  }, [
    activeWorkspaceId,
    activeWorkspace.name,
    activeWorkspace.slug,
    departments,
    positions,
    employees,
    jobOpenings,
    candidates,
    jobApplications,
    contracts,
    workSchedules,
    leaveTypes,
    leaveRequests,
    holidays,
    reviewCycles,
    performanceReviews,
    pushToast,
  ]);

  return {
    activeWorkspace,
    activeWorkspaceId,
    currentUser: user,
    wsForms,
    wsSubmissions,
    // Collections
    departments,
    positions,
    employees,
    reportingRelationships,
    employmentHistory,
    jobOpenings,
    candidates,
    jobApplications,
    onboardingTemplates,
    onboardingProcesses,
    contracts,
    workSchedules,
    scheduleAssignments,
    attendanceRecords,
    timesheetEntries,
    leaveTypes,
    leaveBalances,
    leaveRequests,
    holidays,
    absences,
    reviewCycles,
    performanceReviews,
    employeeGoals,
    skills,
    employeeSkills,
    trainings,
    documents,
    hrRequests,
    activityHistory,
    // Computed
    selfServiceEmployee,
    analytics,
    // Helpers
    getEffectiveLeaveBalance: (employeeId: string, leaveTypeId: string, year = 2026) =>
      computeEffectiveLeaveBalance({
        balance: leaveBalances.find(
          (b) => b.employeeId === employeeId && b.leaveTypeId === leaveTypeId && b.year === year
        ),
        leaveType: leaveTypes.find((lt) => lt.id === leaveTypeId),
        requests: leaveRequests,
        workspaceId: activeWorkspaceId,
        employeeId,
        leaveTypeId,
        year,
      }),
    // Mutations
    createEmployee,
    updateEmployee,
    createDepartment,
    archiveDepartment,
    createJobPosition,
    createJobOpening,
    updateJobOpening,
    updateJobOpeningStatus,
    addCandidateApplication,
    updateApplicationStage,
    convertCandidateToEmployee,
    startOnboardingOrOffboarding,
    toggleProcessStep,
    completeOffboardingAndTerminate,
    createOrRenewContract,
    updateContract,
    transitionContractStatus,
    assignScheduleToEmployee,
    recordAttendance,
    reviewAttendanceCorrection,
    addTimesheetEntry,
    reviewTimesheetEntry,
    submitLeaveRequest,
    decideLeaveRequest,
    addHoliday,
    savePerformanceReview,
    addEmployeeGoal,
    addEmployeeSkillOrTraining,
    addEmployeeDocument,
    createHrRequest,
    decideHrRequest,
    exportSafeWorkspaceHrmJson,
  };
}
