/* ============================================================================
 * TADBIR Comprehensive — HRM Module Domain Types
 * Shared localStorage repository slice (schemaVersion 4)
 * Strictly fictional HR prototype data — no real payroll/tax/identity/medical PII.
 * ============================================================================ */

export type EmployeeStatus =
  | 'candidate'
  | 'preboarding'
  | 'active'
  | 'on_leave'
  | 'suspended'
  | 'terminated'
  | 'archived';

export type EmploymentType =
  | 'full_time'
  | 'part_time'
  | 'contractor'
  | 'intern'
  | 'probation';

export type WorkMode = 'onsite' | 'hybrid' | 'remote';

export type DepartmentStatus = 'active' | 'archived';

export interface Department {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  description: string;
  parentDepartmentId: string | null;
  headEmployeeId: string | null;
  costCenterLabel?: string;
  status: DepartmentStatus;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
}

export interface JobPosition {
  id: string;
  workspaceId: string;
  code: string;
  title: string;
  departmentId: string;
  gradeLevel: string;
  employmentTypeDefault: EmploymentType;
  summary: string;
  competencies: string[];
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface Employee {
  id: string;
  workspaceId: string;
  employeeCode: string; // unique within workspaceId
  firstName: string;
  lastName: string;
  fullName: string;
  displayName?: string;
  workEmail: string;
  workPhone: string;
  locationLabel: string;
  workMode: WorkMode;
  departmentId: string | null;
  positionId: string | null;
  managerEmployeeId: string | null;
  employmentType: EmploymentType;
  status: EmployeeStatus;
  hireDate: string; // YYYY-MM-DD
  startDate: string; // YYYY-MM-DD
  probationEndDate?: string | null;
  terminationDate?: string | null;
  terminationReason?: string | null;
  // Explicit optional link to an existing TADBIR User (Employee != User)
  linkedUserId: string | null;
  // Optional reference if converted from ATS Candidate
  sourceCandidateId?: string | null;
  sourceApplicationId?: string | null;
  emergencyContactLabel?: string; // Fictional demo label only
  bioNotes?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
}

export interface EmployeeReportingRelationship {
  id: string;
  workspaceId: string;
  employeeId: string;
  managerEmployeeId: string;
  relationshipType: 'direct' | 'dotted';
  effectiveFrom: string;
  effectiveTo: string | null;
  changedByName: string;
  reason: string;
  createdAt: string;
}

export type EmploymentHistoryEventType =
  | 'hired'
  | 'department_transfer'
  | 'position_change'
  | 'promotion'
  | 'manager_change'
  | 'employment_type_change'
  | 'leave_of_absence'
  | 'reinstatement'
  | 'termination'
  | 'rehired'
  | 'archived'
  | 'restored';

export interface EmploymentHistoryEvent {
  id: string;
  workspaceId: string;
  employeeId: string;
  eventType: EmploymentHistoryEventType;
  effectiveDate: string;
  summary: string;
  previousValue?: string;
  newValue?: string;
  actorName: string;
  createdAt: string;
}

/* ==================== Recruitment & ATS ==================== */

export type JobOpeningStatus = 'draft' | 'open' | 'paused' | 'filled' | 'closed' | 'archived';

export interface JobOpening {
  id: string;
  workspaceId: string;
  code: string;
  title: string;
  departmentId: string;
  positionId: string | null;
  hiringManagerEmployeeId: string | null;
  employmentType: EmploymentType;
  workMode: WorkMode;
  locationLabel: string;
  headcountTarget: number;
  status: JobOpeningStatus;
  linkedFormId: string | null;
  linkedFormVersion: number | null;
  description: string;
  requirements: string[];
  openedAt: string;
  closesAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Candidate {
  id: string;
  workspaceId: string;
  fullName: string;
  email: string;
  phone: string;
  sourceLabel: string;
  currentRoleLabel: string;
  resumeAttachmentMeta?: {
    fileName: string;
    mimeType: string;
    sizeKb: number;
    damRef?: string;
  } | null;
  skills: string[];
  notes: string;
  // Explicit optional cross-module references (Forms / Campaigns / CRM Contact) — never auto-creates CRM Lead or User
  sourceFormId?: string | null;
  sourceCampaignId?: string | null;
  linkedCrmContactId?: string | null;
  // Explicit linkage if converted; Candidate != Employee != User != CRM Contact
  convertedEmployeeId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStage =
  | 'applied'
  | 'screening'
  | 'interview'
  | 'assessment'
  | 'offer'
  | 'hired'
  | 'rejected'
  | 'withdrawn';

export interface ApplicationInterviewNote {
  id: string;
  stageLabel: string;
  interviewerName: string;
  scheduledAt: string;
  meetingRef?: string;
  scoreOutOf5: number;
  recommendation: 'strong_yes' | 'yes' | 'neutral' | 'no';
  summary: string;
}

export interface JobApplication {
  id: string;
  workspaceId: string;
  jobOpeningId: string;
  candidateId: string;
  stage: ApplicationStage;
  sourceFormSubmissionId?: string | null;
  assessmentScore: number | null; // 0..100
  demoOfferSummary?: string; // Non-binding fictional summary
  demoOfferStatus?: 'none' | 'drafted' | 'sent' | 'accepted' | 'declined';
  interviews: ApplicationInterviewNote[];
  rejectionReason?: string;
  convertedEmployeeId: string | null;
  appliedAt: string;
  updatedAt: string;
}

/* ==================== Onboarding & Offboarding ==================== */

export type ProcessKind = 'onboarding' | 'offboarding';
export type ProcessStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';

export interface OnboardingTemplateStep {
  id: string;
  title: string;
  category: 'hr' | 'it_access' | 'equipment' | 'manager' | 'compliance' | 'handover';
  defaultOwnerRole: string;
  dueOffsetDays: number;
  requiresAcknowledgement?: boolean;
  linkedFormId?: string | null;
  linkedTaskRef?: string | null;
}

export interface OnboardingTemplate {
  id: string;
  workspaceId: string;
  kind: ProcessKind;
  name: string;
  description: string;
  departmentId: string | null;
  steps: OnboardingTemplateStep[];
  createdAt: string;
}

export interface OnboardingProcessStep {
  id: string;
  title: string;
  category: OnboardingTemplateStep['category'];
  assignedActorName: string;
  dueDate: string;
  status: 'pending' | 'in_progress' | 'completed' | 'skipped';
  acknowledgedByEmployee?: boolean;
  linkedFormId?: string | null;
  linkedTaskRef?: string | null;
  completedAt?: string | null;
  notes?: string;
}

export interface OnboardingProcess {
  id: string;
  workspaceId: string;
  employeeId: string;
  kind: ProcessKind;
  templateId: string | null;
  title: string;
  status: ProcessStatus;
  startDate: string;
  targetEndDate: string;
  exitReason?: string | null;
  accessRevocationRequested?: boolean;
  assetReturnVerified?: boolean;
  steps: OnboardingProcessStep[];
  createdAt: string;
  updatedAt: string;
}

/* ==================== Contracts ==================== */

export type ContractStatus =
  | 'draft'
  | 'pending_approval'
  | 'active'
  | 'expired'
  | 'terminated'
  | 'archived';

export interface EmploymentContract {
  id: string;
  workspaceId: string;
  employeeId: string;
  contractNumber: string;
  title: string;
  employmentType: EmploymentType;
  status: ContractStatus;
  startDate: string;
  endDate: string | null;
  probationDays: number;
  weeklyHours: number;
  workLocationLabel: string;
  fictionalCompensationSummary: string; // Fictional summary only — NOT payroll engine
  renewedFromContractId: string | null;
  documentDamRef?: string | null;
  acknowledgementNote?: string; // Explicit disclaimer: not a legally binding e-signature
  createdAt: string;
  updatedAt: string;
}

/* ==================== Work Schedules, Attendance & Timesheets ==================== */

export interface WorkSchedule {
  id: string;
  workspaceId: string;
  name: string;
  timezone: string; // e.g. 'Asia/Tehran'
  workDays: number[]; // 0=Sun..6=Sat (Iran default: 6=Sat, 0=Sun, 1=Mon, 2=Tue, 3=Wed)
  shiftStartTime: string; // HH:mm e.g. '08:30' or '22:00' for overnight
  shiftEndTime: string; // HH:mm e.g. '17:00' or '06:00' for overnight
  expectedBreakMinutes: number;
  graceLateMinutes: number;
  isOvernight: boolean;
  notes?: string;
  createdAt: string;
}

export interface EmployeeScheduleAssignment {
  id: string;
  workspaceId: string;
  employeeId: string;
  scheduleId: string;
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo: string | null; // YYYY-MM-DD or null for open-ended
  assignedByName: string;
  createdAt: string;
}

export type AttendanceStatus =
  | 'present'
  | 'late'
  | 'missing_checkout'
  | 'on_leave'
  | 'holiday'
  | 'absent';

export type CorrectionStatus = 'none' | 'requested' | 'approved' | 'rejected';

export interface AttendanceRecord {
  id: string;
  workspaceId: string;
  employeeId: string;
  date: string; // YYYY-MM-DD (shift start date)
  scheduleId: string | null;
  checkInTime: string | null; // HH:mm
  checkOutTime: string | null; // HH:mm
  checkOutNextDay?: boolean;
  breakMinutes: number;
  workedMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  status: AttendanceStatus;
  source: 'manual_entry' | 'browser_simulation' | 'leave_sync';
  correctionStatus: CorrectionStatus;
  correctionReason?: string;
  requestedCheckInTime?: string | null;
  requestedCheckOutTime?: string | null;
  reviewedByName?: string;
  notes?: string;
  updatedAt: string;
}

export type TimesheetStatus = 'draft' | 'submitted' | 'approved' | 'rejected';

export interface TimesheetEntry {
  id: string;
  workspaceId: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  projectRef: string; // Explicit Workspace Project reference
  taskRef: string | null; // Explicit Workspace Task reference
  durationMinutes: number; // Strictly > 0
  billableFlag: boolean;
  summary: string;
  status: TimesheetStatus;
  reviewerName?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

/* ==================== Leave, Holidays & Absences ==================== */

export interface LeaveType {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  defaultAnnualAllowanceDays: number;
  requiresApproval: boolean;
  allowNegativeBalance: boolean;
  paidLabel: string;
  colorTone: 'blue' | 'teal' | 'amber' | 'violet';
}

export interface LeaveBalance {
  id: string;
  workspaceId: string;
  employeeId: string;
  leaveTypeId: string;
  year: number;
  allocatedDays: number;
  carriedOverDays: number;
  adjustmentDays: number;
  updatedAt: string;
}

export type LeaveRequestStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'cancelled';

export interface LeaveRequest {
  id: string;
  workspaceId: string;
  employeeId: string;
  leaveTypeId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  requestedWorkingDays: number; // Holidays excluded
  excludedHolidayDates: string[];
  reasonNote: string; // Non-medical general note
  status: LeaveRequestStatus;
  reviewerEmployeeId?: string | null;
  reviewerName?: string;
  reviewNote?: string;
  submittedAt: string | null;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HolidayRecord {
  id: string;
  workspaceId: string;
  date: string; // YYYY-MM-DD
  title: string;
  category: 'national' | 'organizational';
  year: number;
}

export interface AbsenceRecord {
  id: string;
  workspaceId: string;
  employeeId: string;
  date: string;
  category: 'approved_leave' | 'unscheduled_absence' | 'mission' | 'training_day'; // Strictly non-medical
  linkedLeaveRequestId?: string | null;
  note: string;
  createdAt: string;
}

/* ==================== Performance, Goals, Skills & Training ==================== */

export interface ReviewCriterion {
  id: string;
  title: string;
  description: string;
  weightPercent: number; // Sum normally 100
  maxScore: number; // e.g. 5
}

export interface ReviewCycle {
  id: string;
  workspaceId: string;
  name: string;
  periodLabel: string;
  startDate: string;
  endDate: string;
  status: 'draft' | 'active' | 'closed';
  criteria: ReviewCriterion[];
  createdAt: string;
}

export interface ReviewScoreItem {
  criterionId: string;
  selfScore: number | null;
  managerScore: number | null;
  comment: string;
}

export type PerformanceReviewStatus =
  | 'draft'
  | 'self_submitted'
  | 'manager_reviewed'
  | 'finalized'
  | 'released';

export interface PerformanceReview {
  id: string;
  workspaceId: string;
  cycleId: string;
  employeeId: string;
  reviewerEmployeeId: string | null;
  reviewerName: string;
  status: PerformanceReviewStatus;
  scores: ReviewScoreItem[];
  weightedScorePercent: number | null; // 0..100 computed deterministically
  selfSummary: string;
  managerSummary: string;
  developmentPlanNote: string;
  finalizedAt: string | null;
  releasedAt: string | null;
  updatedAt: string;
}

export interface EmployeeGoal {
  id: string;
  workspaceId: string;
  employeeId: string;
  title: string;
  description: string;
  periodLabel: string;
  progressPercent: number; // 0..100
  status: 'not_started' | 'on_track' | 'at_risk' | 'completed';
  linkedWorkspaceGoalRef: string | null; // Optional link to Workspace Goal
  dueDate: string;
  updatedAt: string;
}

export interface SkillDefinition {
  id: string;
  workspaceId: string;
  name: string;
  category: string;
}

export type ProficiencyLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export interface EmployeeSkillRecord {
  id: string;
  workspaceId: string;
  employeeId: string;
  skillId: string;
  level: ProficiencyLevel;
  verifiedByName: string | null;
  updatedAt: string;
}

export interface TrainingRecord {
  id: string;
  workspaceId: string;
  employeeId: string;
  title: string;
  providerLabel: string;
  completedAt: string | null;
  certificateCode?: string;
  expiresAt: string | null;
  status: 'planned' | 'in_progress' | 'completed' | 'expired';
  futureLmsCourseRef?: string | null; // Explicit reference hook without building an LMS
}

/* ==================== Documents, HR Requests & Audit History ==================== */

export type DocumentVisibility = 'hr_only' | 'manager_and_hr' | 'employee_self_and_hr';

export interface EmployeeDocument {
  id: string;
  workspaceId: string;
  employeeId: string;
  title: string;
  category: 'contract_copy' | 'onboarding_ack' | 'certificate' | 'policy_ack' | 'general_hr';
  fileName: string;
  mimeType: string;
  sizeKb: number;
  damAssetRef: string; // Lightweight DAM reference only (no binary in localStorage)
  visibility: DocumentVisibility;
  uploadedByName: string;
  uploadedAt: string;
  expiresAt: string | null;
}

export type HRRequestType =
  | 'leave_approval'
  | 'attendance_correction'
  | 'schedule_change'
  | 'info_change'
  | 'onboarding_approval'
  | 'equipment_request'
  | 'contract_approval';

export type HRRequestStatus = 'open' | 'in_review' | 'approved' | 'rejected' | 'cancelled';

export interface HRRequest {
  id: string;
  workspaceId: string;
  employeeId: string;
  type: HRRequestType;
  title: string;
  details: string;
  status: HRRequestStatus;
  priority: 'low' | 'normal' | 'high';
  linkedFormId?: string | null;
  linkedWorkflowRef?: string | null;
  linkedCalendarEventRef?: string | null;
  linkedMeetingRef?: string | null;
  assignedApproverName: string;
  decisionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HRActivityHistory {
  id: string;
  workspaceId: string;
  entityType:
    | 'employee'
    | 'department'
    | 'position'
    | 'recruitment'
    | 'onboarding'
    | 'offboarding'
    | 'contract'
    | 'schedule'
    | 'attendance'
    | 'timesheet'
    | 'leave'
    | 'performance'
    | 'document'
    | 'request';
  entityId: string;
  action: string;
  summary: string;
  actorName: string;
  createdAt: string;
}

export interface HRMAnalyticsReport {
  activeEmployeesCount: number;
  preboardingCount: number;
  onLeaveCount: number;
  terminatedCount: number;
  archivedCount: number;
  totalDepartmentsCount: number;
  openJobOpeningsCount: number;
  activeCandidatesCount: number;
  hireConversionRatePercent: number | null; // null if 0 applications
  averageAttendanceMinutes: number | null; // null if 0 present attendance records
  lateArrivalRatePercent: number | null; // null if 0 checked-in records
  approvedLeaveDaysTotal: number;
  averagePerformanceScorePercent: number | null; // null if 0 scored reviews
  totalApprovedTimesheetHours: number;
  pendingHrRequestsCount: number;
  departmentHeadcounts: Array<{ departmentId: string; departmentName: string; activeCount: number }>;
}

/* ==================== Unified Repository Slice ==================== */

export interface HRMRepositorySlice {
  hrmDepartments: Department[];
  hrmPositions: JobPosition[];
  hrmEmployees: Employee[];
  hrmReportingRelationships: EmployeeReportingRelationship[];
  hrmEmploymentHistory: EmploymentHistoryEvent[];
  hrmJobOpenings: JobOpening[];
  hrmCandidates: Candidate[];
  hrmJobApplications: JobApplication[];
  hrmOnboardingTemplates: OnboardingTemplate[];
  hrmOnboardingProcesses: OnboardingProcess[];
  hrmContracts: EmploymentContract[];
  hrmWorkSchedules: WorkSchedule[];
  hrmScheduleAssignments: EmployeeScheduleAssignment[];
  hrmAttendanceRecords: AttendanceRecord[];
  hrmTimesheetEntries: TimesheetEntry[];
  hrmLeaveTypes: LeaveType[];
  hrmLeaveBalances: LeaveBalance[];
  hrmLeaveRequests: LeaveRequest[];
  hrmHolidays: HolidayRecord[];
  hrmAbsences: AbsenceRecord[];
  hrmReviewCycles: ReviewCycle[];
  hrmPerformanceReviews: PerformanceReview[];
  hrmEmployeeGoals: EmployeeGoal[];
  hrmSkills: SkillDefinition[];
  hrmEmployeeSkills: EmployeeSkillRecord[];
  hrmTrainings: TrainingRecord[];
  hrmDocuments: EmployeeDocument[];
  hrmRequests: HRRequest[];
  hrmActivityHistory: HRActivityHistory[];
}

/* ==================== Persian UI Label Dictionaries ==================== */

export const EMPLOYEE_STATUS_LABELS: Record<EmployeeStatus, string> = {
  candidate: 'نامزد جذب',
  preboarding: 'پیش از آغاز همکاری',
  active: 'فعال',
  on_leave: 'در مرخصی بلندمدت',
  suspended: 'تعلیق موقت',
  terminated: 'خاتمه همکاری',
  archived: 'بایگانی‌شده',
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: 'تمام‌وقت',
  part_time: 'پاره‌وقت',
  contractor: 'پیمانکار / مشاور',
  intern: 'کارآموز',
  probation: 'دوره آزمایشی',
};

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  onsite: 'حضوری',
  hybrid: 'ترکیبی (هیبرید)',
  remote: 'دورکار',
};

export const JOB_OPENING_STATUS_LABELS: Record<JobOpeningStatus, string> = {
  draft: 'پیش‌نویس',
  open: 'باز (در حال جذب)',
  paused: 'متوقف موقت',
  filled: 'تکمیل ظرفیت',
  closed: 'بسته‌شده',
  archived: 'بایگانی‌شده',
};

export const APPLICATION_STAGE_LABELS: Record<ApplicationStage, string> = {
  applied: 'درخواست ثبت‌شده',
  screening: 'غربالگری اولیه',
  interview: 'مصاحبه تخصصی',
  assessment: 'ارزیابی فنی / عملی',
  offer: 'پیشنهاد همکاری (دمو)',
  hired: 'استخدام‌شده',
  rejected: 'رد شده',
  withdrawn: 'انصراف متقاضی',
};

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  draft: 'پیش‌نویس',
  pending_approval: 'در انتظار تأیید',
  active: 'فعال',
  expired: 'منقضی‌شده',
  terminated: 'فسخ / خاتمه‌یافته',
  archived: 'بایگانی‌شده',
};

export const LEAVE_STATUS_LABELS: Record<LeaveRequestStatus, string> = {
  draft: 'پیش‌نویس',
  submitted: 'ارسال‌شده (در انتظار تأیید)',
  approved: 'تأییدشده',
  rejected: 'رد شده',
  cancelled: 'لغوشده',
};

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: 'حاضر',
  late: 'حاضر با تأخیر',
  missing_checkout: 'فاقد ثبت خروج',
  on_leave: 'مرخصی تأییدشده',
  holiday: 'تعطیل رسمی / سازمانی',
  absent: 'غیبت ثبت‌شده',
};

export const TIMESHEET_STATUS_LABELS: Record<TimesheetStatus, string> = {
  draft: 'پیش‌نویس',
  submitted: 'ارسال‌شده',
  approved: 'تأییدشده',
  rejected: 'رد شده',
};

export const REVIEW_STATUS_LABELS: Record<PerformanceReviewStatus, string> = {
  draft: 'پیش‌نویس',
  self_submitted: 'تکمیل خودارزیابی',
  manager_reviewed: 'ارزیابی مدیر',
  finalized: 'نهایی‌شده',
  released: 'منتشرشده برای کارمند',
};

export const HR_REQUEST_TYPE_LABELS: Record<HRRequestType, string> = {
  leave_approval: 'تأیید مرخصی',
  attendance_correction: 'اصلاح تردد و حضور',
  schedule_change: 'تغییر برنامه کاری / شیفت',
  info_change: 'تغییر اطلاعات پرونده',
  onboarding_approval: 'تأیید فرآیند آغاز همکاری',
  equipment_request: 'درخواست تجهیزات کاری',
  contract_approval: 'تأیید قرارداد همکاری',
};

export const HR_REQUEST_STATUS_LABELS: Record<HRRequestStatus, string> = {
  open: 'باز',
  in_review: 'در حال بررسی',
  approved: 'تأییدشده',
  rejected: 'رد شده',
  cancelled: 'لغوشده',
};

export const DOCUMENT_VISIBILITY_LABELS: Record<DocumentVisibility, string> = {
  hr_only: 'فقط منابع انسانی',
  manager_and_hr: 'مدیر مستقیم و منابع انسانی',
  employee_self_and_hr: 'کارمند (سلف‌سرویس) و منابع انسانی',
};

export const PROFICIENCY_LABELS: Record<ProficiencyLevel, string> = {
  beginner: 'مقدماتی',
  intermediate: 'متوسط',
  advanced: 'پیشرفته',
  expert: 'تخصصی / ارشد',
};

export const HISTORY_EVENT_LABELS: Record<EmploymentHistoryEventType, string> = {
  hired: 'شروع همکاری / استخدام',
  department_transfer: 'انتقال واحد سازمانی',
  position_change: 'تغییر سمت شغلی',
  promotion: 'ارتقای شغلی',
  manager_change: 'تغییر مدیر مستقیم',
  employment_type_change: 'تغییر نوع همکاری',
  leave_of_absence: 'مرخصی بلندمدت',
  reinstatement: 'بازگشت به کار',
  termination: 'خاتمه همکاری',
  rehired: 'استخدام مجدد (دوره همکاری جدید)',
  archived: 'بایگانی پرونده',
  restored: 'بازیابی پرونده',
};
